/* Relais MEO Studio (Cloudflare Workers). Le site ne peut pas parler directement aux services de publication et de
   statistiques : ce relais transmet ses demandes. Il ne garde rien : aucune clé et aucun mot de passe.
   Seul un membre de l'équipe connecté au site peut s'en servir, et seulement vers les adresses de la liste ci-dessous. */
const SITE = 'https://onwayy.github.io';
const SB = 'https://hyckjouwpdyuxgozudsz.supabase.co', CLE = 'sb_publishable_E9M3NpccNDb1n4dMFHQMyg_8rTmrG9Z'; // clé publique du site
const VERS = { vidiq: 'https://mcp.vidiq.com', windsor: 'https://mcp.windsor.ai', tiktok: 'https://mcp.buffer.com', tiktokauth: 'https://auth.buffer.com' };
const GROUPE = 514631520;
const PROCHES = { 'Snipe For Baddies': 10780590016, 'Break and Steal a Baddie': 10775968209, 'Throw Food For Baddies': 10773616048, 'Jump To Steal Baddies': 10771288526 };

const CORS = { 'access-control-allow-origin': SITE, 'access-control-allow-methods': 'GET, POST, PUT, DELETE', 'access-control-max-age': '86400', vary: 'origin',
  'access-control-allow-headers': 'authorization, content-type, accept, content-range, mcp-session-id, mcp-protocol-version, x-equipe-token, x-goog-resumable, x-upload-content-type, x-upload-content-length',
  'access-control-expose-headers': 'mcp-session-id, www-authenticate, location, range, x-relais' };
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

export default {
  async fetch(req) {
    const url = new URL(req.url), chemin = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (chemin === '/') return rep(200, { relais: 'MEO Studio', etat: 'ok' });
    if (req.headers.get('origin') !== SITE) return rep(403, { erreur: 'origine' });
    try {
      if (chemin === '/roblox') return rep(200, await roblox());
      if (!await membre(req.headers.get('x-equipe-token'))) return rep(403, { erreur: 'equipe' });

      /* Envoi d'une vidéo, par morceaux, vers l'espace de stockage donné par le service de publication. */
      if (chemin === '/envoi') {
        const u = new URL(url.searchParams.get('u') || '');
        if (u.protocol !== 'https:' || u.hostname !== 'storage.googleapis.com' || !u.pathname.startsWith('/vidiq-user-videos/') || !['POST', 'PUT'].includes(req.method)) return rep(403, { erreur: 'adresse' });
        const h = garder(req.headers, ['content-type', 'content-range', 'x-goog-resumable', 'x-upload-content-type', 'x-upload-content-length']), n = +req.headers.get('content-length') || 0;
        let corps = null;
        if (n) corps = typeof FixedLengthStream === 'function' ? req.body.pipeThrough(new FixedLengthStream(n)) : await req.arrayBuffer();
        const r = await fetch(u, { method: req.method, headers: h, body: corps, redirect: 'manual' }), plus = {};
        for (const k of ['location', 'range']) if (r.headers.get(k)) plus[k] = r.headers.get(k);
        /* 308 veut dire « continue » : le navigateur le prendrait pour une redirection, on le donne donc dans la réponse. */
        return rep(200, { statut: r.status, range: plus.range || '', location: plus.location || '', detail: r.status >= 400 ? (await r.text()).slice(0, 300) : '' });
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
