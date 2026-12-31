/* Relais MEO Studio (Cloudflare Workers). Le site ne peut pas parler directement aux services de publication et de
   statistiques : ce relais transmet ses demandes. Il ne garde rien : aucune clé et aucun mot de passe.
   Seul un membre de l'équipe connecté au site peut s'en servir, et seulement vers les adresses de la liste ci-dessous. */
const SITE = 'https://onwayy.github.io';
const SB = 'https://hyckjouwpdyuxgozudsz.supabase.co', CLE = 'sb_publishable_E9M3NpccNDb1n4dMFHQMyg_8rTmrG9Z'; // clé publique du site
const VERS = { windsor: 'https://mcp.windsor.ai', pub: 'https://api.buffer.com', tiktokauth: 'https://auth.buffer.com' }, FICHIERS = 'https://uploads.buffer.com';
const IMAGES = /(^|\.)(cdninstagram\.com|fbcdn\.net|tiktokcdn(-[a-z]+)?\.com)$/; // seuls hôtes de miniatures acceptés
const GROUPE = 514631520;
const PROCHES = { 'Snipe For Baddies': 10780590016, 'Break and Steal a Baddie': 10775968209, 'Throw Food For Baddies': 10773616048, 'Jump To Steal Baddies': 10771288526 };

const CORS = { 'access-control-allow-origin': SITE, 'access-control-allow-methods': 'GET, HEAD, POST, PATCH, DELETE', 'access-control-max-age': '86400', vary: 'origin',
  'access-control-allow-headers': 'authorization, content-type, accept, mcp-session-id, mcp-protocol-version, x-equipe-token, tus-resumable, upload-length, upload-metadata, upload-offset',
  'access-control-expose-headers': 'mcp-session-id, www-authenticate, location, upload-offset, retry-after, x-relais' };
const rep = (statut, corps, plus) => new Response(typeof corps === 'string' ? corps : JSON.stringify(corps), { status: statut, headers: { ...CORS, 'content-type': 'application/json', 'x-relais': '1', ...plus } });

/* Membre de l'équipe : la base ne montre la table « equipe » qu'à ses membres. Réponse gardée 10 minutes en mémoire. */
const membres = new Map();
async function membre(jeton) {
  if (!jeton || jeton.length > 4000) return false;
  if ((membres.get(jeton) || 0) > Date.now()) return true;
  const r = await fetch(`${SB}/rest/v1/equipe?select=id&limit=1`, { headers: { apikey: CLE, authorization: 'Bearer ' + jeton } });
  if (!r.ok || !(await r.json()).length) return false;
  if (membres.size > 50) membres.clear();
  membres.set(jeton, Date.now() + 6e5);
  return true;
}
const garder = (de, noms) => { const h = new Headers({ 'accept-encoding': 'identity' }); for (const n of noms) { const v = de.get(n); if (v) h.set(n, v); } return h; };

/* Chiffres publics de Roblox, relus au plus une fois par minute. */
let RB = null, RBt = 0;
async function roblox() {
  if (RB && Date.now() - RBt < 55000) return RB;
  const lire = async u => { const r = await fetch(u, { headers: { accept: 'application/json' } }); if (!r.ok) throw Error('roblox ' + r.status); return r.json(); };
  const nb = x => Number.isFinite(x) ? x : null;
  const [g, l] = await Promise.all([lire(`https://groups.roblox.com/v1/groups/${GROUPE}`), lire(`https://games.roblox.com/v2/groups/${GROUPE}/gamesV2?accessFilter=2&limit=50&sortOrder=Asc`)]);
  const nous = l.data.map(x => x.id), ids = [...nous, ...Object.values(PROCHES)].join();
  const [f, v] = await Promise.all([lire(`https://games.roblox.com/v1/games?universeIds=${ids}`), lire(`https://games.roblox.com/v1/games/votes?universeIds=${ids}`)]);
  const F = new Map(f.data.map(x => [x.id, x])), V = new Map(v.data.map(x => [x.id, x])), at = Date.now();
  const c = id => ({ playing: nb(F.get(id)?.playing), visits: nb(F.get(id)?.visits), fav: nb(F.get(id)?.favoritedCount), up: nb(V.get(id)?.upVotes), down: nb(V.get(id)?.downVotes) });
  RB = { at, membres: { n: nb(g.memberCount), at }, jeux: Object.fromEntries(nous.filter(i => F.has(i)).map(i => [i, { nom: F.get(i).name, place: F.get(i).rootPlaceId, at, ...c(i) }])), proches: Object.fromEntries(Object.entries(PROCHES).filter(([, i]) => F.has(i)).map(([n, i]) => [n, c(i)])) };
  RBt = at;
  return RB;
}

/* IA gratuite de Cloudflare (liaison « AI » du serveur). Quota du jour dépassé : elle s'arrête jusqu'au lendemain, rien n'est facturé. */
const MODELES = [['@cf/google/gemma-4-26b-a4b-it', { max_completion_tokens: 3000, chat_template_kwargs: { enable_thinking: false } }], ['@cf/mistralai/mistral-small-3.1-24b-instruct', { max_tokens: 3000 }]];
async function ia(req, env) {
  if (!env?.AI) return rep(503, { erreur: 'ia_absente' });
  if ((+req.headers.get('content-length') || 0) > 4e6) return rep(413, { erreur: 'trop_gros' });
  const d = await req.json(), texte = String(d.prompt || '').slice(0, 60000), images = (Array.isArray(d.images) ? d.images : []).slice(0, 5).filter(x => typeof x === 'string' && x.startsWith('data:image/'));
  const messages = [{ role: 'user', content: images.length ? [...images.map(url => ({ type: 'image_url', image_url: { url } })), { type: 'text', text: texte }] : texte }];
  let pb = '';
  for (const [modele, options] of MODELES) {
    try {
      const r = await env.AI.run(modele, { messages, ...options }), c = r?.choices?.[0], t = c?.message?.content ?? r?.response;
      if (t) return rep(200, { texte: typeof t === 'string' ? t : JSON.stringify(t), coupe: c?.finish_reason === 'length' });
    } catch (e) { pb = String(e?.message || e); if (/3036|daily free/i.test(pb)) return rep(429, { erreur: 'quota' }); }
  }
  return rep(503, { erreur: 'ia', detail: pb.slice(0, 160) });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), chemin = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (chemin === '/') return rep(200, { relais: 'MEO Studio', etat: 'ok', version: 5, ia: !!env?.AI });
    if (req.headers.get('origin') !== SITE) return rep(403, { erreur: 'origine' });
    try {
      if (chemin === '/roblox') return rep(200, await roblox());
      if (!await membre(req.headers.get('x-equipe-token'))) return rep(403, { erreur: 'equipe' });

      if (chemin === '/ia' && req.method === 'POST') return await ia(req, env);

      /* Une vidéo YouTube est-elle sortie ? Question publique, sans compte ni quota : 200 = visible par tout le monde. */
      if (chemin === '/youtube') {
        const v = url.searchParams.get('v') || '';
        if (!/^[\w-]{11}$/.test(v)) return rep(403, { erreur: 'adresse' });
        const { status } = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + v));
        return rep(200, { etat: status === 200 ? 'public' : status === 401 || status === 403 ? 'prive' : status === 400 || status === 404 ? 'absent' : 'inconnu', code: status });
      }

      /* Miniature d'une vidéo du studio : TikTok et Instagram interdisent aux autres sites d'afficher leurs images. */
      if (chemin === '/image') {
        const u = new URL(url.searchParams.get('u') || 'x:');
        if (req.method !== 'GET' || u.protocol !== 'https:' || !IMAGES.test(u.hostname)) return rep(403, { erreur: 'adresse' });
        const r = await fetch(u.href, { redirect: 'manual' }), type = r.headers.get('content-type') || '';
        if (r.status !== 200 || !/^image\/(jpeg|png|webp)/.test(type)) return rep(404, { erreur: 'image' });
        return new Response(r.body, { headers: { ...CORS, 'content-type': type, 'x-relais': '1', 'cache-control': 'no-store' } });
      }

      /* Envoi d'une vidéo, par morceaux, vers le service de publication : /envoi/uploads... */
      if (chemin.startsWith('/envoi/')) {
        const suite = chemin.slice(6), corps = +req.headers.get('content-length') || 0;
        if (!/^\/uploads(\/|$)/.test(suite) || !['POST', 'PATCH', 'HEAD'].includes(req.method)) return rep(403, { erreur: 'adresse' });
        const r = await fetch(FICHIERS + suite + url.search, { method: req.method, headers: garder(req.headers, ['authorization', 'content-type', 'tus-resumable', 'upload-length', 'upload-metadata', 'upload-offset']), redirect: 'manual',
          body: !corps ? null : typeof FixedLengthStream === 'function' ? req.body.pipeThrough(new FixedLengthStream(corps)) : await req.arrayBuffer() });
        const h = new Headers({ ...CORS, 'x-relais': '1', 'cache-control': 'no-store' });
        for (const k of ['content-type', 'location', 'upload-offset', 'retry-after']) if (r.headers.get(k)) h.set(k, r.headers.get(k));
        return new Response(r.status === 204 || req.method === 'HEAD' ? null : r.body, { status: r.status, headers: h });
      }

      /* Demandes aux services : /r/<service>/<chemin> */
      const m = chemin.match(/^\/r\/([a-z]+)(\/.*)$/);
      if (!m || !VERS[m[1]] || !['GET', 'POST', 'DELETE'].includes(req.method)) return rep(404, { erreur: 'adresse' });
      const r = await fetch(VERS[m[1]] + m[2] + url.search, { method: req.method, headers: garder(req.headers, ['authorization', 'content-type', 'accept', 'mcp-session-id', 'mcp-protocol-version']), body: req.method === 'POST' ? req.body : null, redirect: 'manual', ...(req.method === 'POST' ? { duplex: 'half' } : {}) });
      const h = new Headers({ ...CORS, 'x-relais': '1', 'cache-control': 'no-store' });
      for (const k of ['content-type', 'mcp-session-id', 'www-authenticate']) if (r.headers.get(k)) h.set(k, r.headers.get(k));
      return new Response(r.body, { status: r.status, headers: h });
    } catch (e) { return rep(502, { erreur: 'reseau', detail: String(e?.message || '').slice(0, 120) }); }
  }
};
