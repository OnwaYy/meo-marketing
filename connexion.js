/* Connexion Supabase + portail. Remplace window.claude.use(...) : l'app ne connait l'exterieur que par ces espaces.
   La cle ci-dessous est la cle PUBLIQUE : elle ne donne acces a rien sans compte de l'equipe. */
(() => {
  const URL_SB = 'https://hyckjouwpdyuxgozudsz.supabase.co', CLE = 'sb_publishable_E9M3NpccNDb1n4dMFHQMyg_8rTmrG9Z';
  /* Retour d'un service apres « Connecter » : on range le code et on nettoie l'adresse avant toute autre chose. */
  let retour = null;
  { const q = new URLSearchParams(location.search); if (q.get('state') && (q.get('code') || q.get('error'))) {
      let d = null; try { d = JSON.parse(localStorage.getItem('meo-relier')); localStorage.removeItem('meo-relier'); } catch {}
      if (d && d.etat === q.get('state') && Date.now() - d.t < 18e5) retour = { ...d, code: q.get('code'), refus: q.get('error'), iss: q.get('iss') };
      history.replaceState(null, '', location.pathname + (d?.h || '#comptes')); } }
  const sb = supabase.createClient(URL_SB, CLE), $ = i => document.getElementById(i);

  /* Images : celles d'origine sont dans le dossier images/, les nouvelles (s-...) dans Supabase. */
  window.imgUrl = id => String(id).startsWith('s-') ? `${URL_SB}/storage/v1/object/public/images/${id}` : `images/${id}.jpg`;

  /* ---------- portail ---------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
#porte{position:fixed;inset:0;z-index:19;display:grid;place-items:center;padding:24px 16px;overflow-y:auto;background:var(--bg)}
#porte form{width:min(100%,400px);display:grid;gap:16px;background:var(--cell);color:var(--ink);padding:36px 28px 24px;border-radius:28px;box-shadow:0 0 0 .5px var(--line),0 20px 60px #0000001a;animation:rise .5s var(--e) both}
#porte .ent{display:grid;gap:16px;justify-items:center;text-align:center;margin-bottom:4px}#porte .app-ic{width:72px;height:72px;border-radius:18px}#porte .app-ic svg{width:44px;height:52px}#porte h1{font-size:26px}
#pgo{min-height:50px;font-size:17px}#porte .lien{background:none;color:var(--link);font-weight:500}#porte .lien:hover{text-decoration:underline}
#porte .err{color:var(--red);font-weight:500;font-size:14px}#porte .err:empty{display:none}</style>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="porte" hidden><form id="fporte" novalidate>
<div class="ent"><span class="app-ic"><svg aria-hidden="true"><use href="#meo"/></svg></span><h1 id="pt">Se connecter</h1></div>
<label id="pnl" hidden>Prénom ou pseudo<input id="pn" maxlength="40" autocomplete="nickname"></label>
<label>E-mail<input id="pe" type="email" autocomplete="email"></label>
<label>Mot de passe<input id="pm" type="password" autocomplete="current-password" maxlength="72"></label>
<p class="err" id="perr" role="alert"></p><button id="pgo">Se connecter</button><button type="button" class="lien" id="psw">Créer un compte</button></form></div>`);
  let creer = false;
  const mode = c => { creer = c; $('pt').textContent = $('pgo').textContent = c ? 'Créer un compte' : 'Se connecter'; $('psw').textContent = c ? "J'ai déjà un compte" : 'Créer un compte'; $('pnl').hidden = !c; $('pm').autocomplete = c ? 'new-password' : 'current-password'; $('perr').textContent = ''; $(c ? 'pn' : 'pe').focus(); };
  const ouvrir = m => { $('porte').hidden = false; document.querySelector('.app').inert = true; mode(false); if (m) $('perr').textContent = m; };
  const HORS = 'Pas de réponse du serveur. Vérifie ta connexion internet.';
  const ERR = { complet: "Les 4 comptes de l'équipe existent déjà. Les inscriptions sont fermées.", existe: 'Un compte existe déjà avec cet e-mail. Connecte-toi.', faible: 'Mot de passe trop simple. Choisis-en un autre.', champs: 'Vérifie le nom, l’e-mail et le mot de passe.' };
  let entrer; const connecte = new Promise(r => entrer = r); let moi = null;

  $('psw').onclick = () => mode(!creer);
  $('fporte').onsubmit = async e => {
    e.preventDefault();
    const nom = $('pn').value.trim(), email = $('pe').value.trim(), mdp = $('pm').value, er = $('perr'), b = $('pgo');
    er.textContent = creer && !nom ? 'Écris ton prénom ou ton pseudo.' : !/^\S+@\S+\.\S+$/.test(email) ? 'Écris une adresse e-mail valide.' : !mdp ? 'Écris ton mot de passe.' : creer && mdp.length < 8 ? 'Mot de passe : 8 caractères minimum.' : '';
    if (er.textContent) return;
    b.disabled = true;
    try {
      if (creer) {
        const r = await fetch(URL_SB + '/functions/v1/inscription', { method: 'POST', headers: { 'content-type': 'application/json', apikey: CLE }, body: JSON.stringify({ nom, email, mdp }) });
        if (!r.ok) { const j = await r.json().catch(() => ({})); er.textContent = ERR[j.erreur] || 'Création impossible pour le moment. Réessaie.'; return; }
      }
      const { data, error } = await sb.auth.signInWithPassword({ email, password: mdp });
      if (error) { er.textContent = error.code === 'invalid_credentials' ? 'E-mail ou mot de passe incorrect.' : error.status ? 'Connexion impossible pour le moment. Réessaie.' : HORS; return; }
      await accueillir(data.session);
    } catch { er.textContent = HORS; } finally { b.disabled = false; }
  };
  async function accueillir(s) {
    const { data, error } = await sb.from('equipe').select('nom').eq('id', s.user.id).maybeSingle();
    if (!error && !data) { await sb.auth.signOut({ scope: 'local' }); ouvrir("Ce compte n'a pas accès à l'app."); return; }
    moi = data?.nom || s.user.email;
    $('porte').hidden = true; document.querySelector('.app').inert = false; $('pm').value = '';
    /* Compte : en bas du menu sur ordinateur, dans « Plus » sur téléphone. */
    for (const f of document.querySelectorAll('.foot')) if (!f.firstChild) {
      const p = document.createElement('p'), b = document.createElement('button');
      p.textContent = 'Connecté : ' + moi; b.className = 'q'; b.type = 'button'; b.textContent = 'Se déconnecter';
      b.onclick = () => { for (const n in SVC) localStorage.removeItem('meo-svc-' + n); sb.auth.signOut({ scope: 'local' }); }; f.append(p, b);
    }
    entrer();
  }
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && moi) location.reload(); });
  sb.auth.getSession().then(({ data }) => data.session ? accueillir(data.session) : ouvrir(), () => ouvrir());

  /* ---------- donnees ---------- */
  /* Economie de quota : une table entiere n'est lue qu'a l'ouverture, apres une coupure, ou au retour sur l'app si la
     derniere lecture a plus de 10 minutes. Le reste du temps, chaque changement arrive avec sa ligne et s'applique ici. */
  const subs = new Map(), vus = new Map(), tours = new Map(), encours = new Set(); let lu = 0;
  const net = r => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null));
  async function charger(c) {
    const l = subs.get(c); if (!l) return;
    const n = (tours.get(c) || 0) + 1; tours.set(c, n); encours.add(c);
    try {
      const rows = [];
      for (let i = 0; ; i += 1000) {
        const { data, error } = await sb.from(c).select('*').order('id').range(i, i + 999);
        if (error) throw error;
        rows.push(...data.map(net)); if (data.length < 1000) break;
      }
      if (tours.get(c) !== n) return; // une lecture plus recente est partie
      vus.set(c, new Map(rows.map(r => [r.id, r]))); lu = Date.now();
      montrer(c);
    } catch (e) { if (tours.get(c) === n) for (const [, ko] of l) ko?.(e); }
    finally { if (tours.get(c) === n) encours.delete(c); }
  }
  function montrer(c) {
    const rows = [...vus.get(c).values()].sort((a, b) => a.id < b.id ? -1 : 1);
    const s = { docs: rows.map(({ id, ...d }) => ({ id, exists: true, data: () => d })), metadata: { fromCache: false } };
    for (const [ok] of subs.get(c) || []) ok(s);
  }
  const att = new Map(), bientot = c => { clearTimeout(att.get(c)); att.set(c, setTimeout(charger, 150, c)); };
  const tout = () => { for (const c of subs.keys()) bientot(c); };
  const aff = new Map(), afficher = c => { clearTimeout(aff.get(c)); aff.set(c, setTimeout(montrer, 60, c)); };
  const egal = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  /* Un changement recu en direct : on l'applique sans relire la table. Au moindre doute, on relit. */
  function appliquer(m) {
    const c = m.table; if (!subs.has(c)) return;
    const t = vus.get(c), sup = m.eventType === 'DELETE', id = (sup ? m.old : m.new)?.id;
    if (!t || encours.has(c) || id == null || m.errors?.length) return bientot(c);
    if (sup) { if (t.delete(id)) afficher(c); return; }
    const av = t.get(id);
    if (!av && m.eventType === 'UPDATE') return bientot(c);
    const ap = net({ ...av, ...m.new }); // un long texte inchange peut manquer dans le message : on garde celui qu'on a
    if (!egal(av, ap)) { t.set(id, ap); afficher(c); }
  }
  /* Apres sa propre ecriture : meme principe. */
  const noter = (c, id, d) => { const t = vus.get(c); if (!t || encours.has(c)) return bientot(c); d ? t.set(id, net({ ...d, id })) : t.delete(id); afficher(c); };
  /* N'envoie que les champs modifies : deux personnes peuvent changer la meme fiche sans s'ecraser. */
  async function ecrire(c, id, d) {
    d = JSON.parse(JSON.stringify(d));
    const av = vus.get(c)?.get(id);
    if (av) {
      const ch = {};
      for (const k of new Set([...Object.keys(av), ...Object.keys(d)])) if (k !== 'id' && !egal(av[k], d[k])) ch[k] = d[k] ?? null;
      if (!Object.keys(ch).length) return;
      const { data, error } = await sb.from(c).update(ch).eq('id', id).select('id');
      if (error) throw error;
      if (data.length) { noter(c, id, { ...vus.get(c).get(id), ...ch }); return; }
    }
    const { error } = await sb.from(c).upsert({ ...d, id });
    if (error) throw error;
    noter(c, id, d);
  }
  const db = {
    collection: c => ({ onSnapshot(ok, ko) { if (!subs.has(c)) subs.set(c, new Set()); const p = [ok, ko]; subs.get(c).add(p); charger(c); return () => subs.get(c).delete(p); } }),
    doc: ch => { const i = ch.indexOf('/'), c = ch.slice(0, i), id = ch.slice(i + 1); return {
      set: d => ecrire(c, id, d),
      delete: async () => { const { error } = await sb.from(c).delete().eq('id', id); if (error) throw error; noter(c, id, null); } }; }
  };
  /* Direct : chaque changement d'un collegue s'applique tout de suite. SUBSCRIBED revient apres une coupure : la, on relit tout. */
  connecte.then(() => {
    sb.channel('equipe').on('postgres_changes', { event: '*', schema: 'public' }, appliquer).subscribe(s => { if (s === 'SUBSCRIBED') tout(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lu > 6e5) tout(); });
  });

  const assets = {
    async upload(b) {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(b.type)) throw { code: 'unsupported_type' };
      if (b.size > 33554432) throw { code: 'too_large' };
      const id = 's-' + crypto.randomUUID().replace(/-/g, ''), { error } = await sb.storage.from('images').upload(id, b, { contentType: b.type, cacheControl: '31536000' });
      if (error) throw error;
      return { id };
    },
    /* Miniature d'une video deja publiee : une seule copie, toute petite (environ 25 Ko), lue par le relais. null si impossible. */
    async miniature(url) {
      try {
        const r = await relais('/image?u=' + encodeURIComponent(url), { signal: AbortSignal.timeout(15000) }); if (!r.ok) return null;
        const i = await createImageBitmap(await r.blob()), z = Math.min(1, 400 / i.width), c = document.createElement('canvas');
        c.width = Math.round(i.width * z); c.height = Math.round(i.height * z); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); i.close();
        return (await assets.upload(await new Promise(y => c.toBlob(y, 'image/jpeg', .72)))).id;
      } catch { return null; }
    },
    async delete(id) { if (String(id).startsWith('s-')) await sb.storage.from('images').remove([id]); }
  };
  /* ---------- services ---------- */
  /* Statistiques et publication refusent de parler directement a un site : tout passe par le relais (relais/relais.js,
     installe sur Cloudflare, sans aucune cle). Chacun se connecte avec un bouton ; les acces restent dans son navigateur. */
  const RELAIS = 'https://noisy-resonance-5aaf.meostudiooff.workers.dev', ICI = 'https://onwayy.github.io/meo-marketing/';
  const SVC = {
    /* id : le site est declare une fois pour toutes dans les reglages du service (App Clients). Cet identifiant est public. */
    Buffer: { titre: 'Publication', detail: 'Envoie et programme tes vidéos sur TikTok et Instagram.', id: '9Q2_q6qFlL4jtrHOqmQ0Sv3WupyPZxnt_GDGVoz6RWj', iss: 'https://auth.buffer.com', auth: 'https://auth.buffer.com/auth', jeton: ['tiktokauth', '/token'], scope: 'account:read posts:read posts:write assets:read assets:write offline_access', plus: { prompt: 'consent' } },
    YouTube: { titre: 'YouTube', detail: 'Envoie tes Shorts sur ta chaîne, à l’heure prévue.', direct: true },
    'Windsor.ai': { titre: 'Statistiques', detail: 'Lit les chiffres de TikTok, Instagram et YouTube.', r: 'windsor', ch: '/', res: 'https://mcp.windsor.ai/', iss: 'https://mcp.windsor.ai/', auth: 'https://mcp.windsor.ai/authorize', jeton: ['windsor', '/token'], inscr: ['windsor', '/register'], scope: 'offline_access' }
  };
  const acc = n => { try { return JSON.parse(localStorage.getItem('meo-svc-' + n)) || {}; } catch { return {}; } }, ranger = (n, v) => { localStorage.setItem('meo-svc-' + n, JSON.stringify(v)); dispatchEvent(new Event('meo-services')); };
  const b64 = o => btoa(String.fromCharCode(...new Uint8Array(o))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), hasard = n => b64(crypto.getRandomValues(new Uint8Array(n)));
  const pause = ms => new Promise(y => setTimeout(y, ms)), PANNE = { message: 'le serveur du site ne répond pas, réessaie dans un instant' };
  async function relais(adresse, o = {}) {
    if (!RELAIS) throw { code: 'server_not_connected' };
    const { data } = await sb.auth.getSession(); let r;
    try { r = await fetch(RELAIS + adresse, { ...o, headers: { ...o.headers, 'x-equipe-token': data.session?.access_token || '' } }); } catch { throw PANNE; }
    if (r.status === 502) throw PANNE;
    if (r.status === 403 && /"erreur":"(equipe|origine)"/.test(await r.clone().text())) throw { message: 'ta session a expiré, déconnecte-toi puis reconnecte-toi' };
    return r;
  }
  const versJeton = async (n, d) => { const s = SVC[n], r = await relais('/r/' + s.jeton.join(''), { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: new URLSearchParams({ client_id: s.id || acc(n).id, ...(s.res ? { resource: s.res } : {}), ...d }).toString() }); return [r.status, await r.json().catch(() => ({}))]; };
  const gagner = (n, j) => ranger(n, { ...acc(n), a: j.access_token, r: j.refresh_token || acc(n).r, e: Date.now() + (j.expires_in || 3600) * 1000 });
  async function relier(n) {
    const s = SVC[n]; if (s.direct) { await ytAcces(true); return true; } let g = s.id ? { id: s.id } : acc(n);
    if (!g.id) {
      const r = await relais('/r/' + s.inscr.join(''), { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ client_name: 'MEO Studio Marketing', redirect_uris: [ICI], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: s.scope }) }), j = await r.json().catch(() => ({}));
      if (!j.client_id) throw { message: 'le service a refusé la connexion' + (j.error_description ? ' : ' + String(j.error_description).slice(0, 120) : '') };
      ranger(n, g = { id: j.client_id });
    }
    const v = hasard(48), etat = hasard(18);
    localStorage.setItem('meo-relier', JSON.stringify({ n, v, etat, t: Date.now(), h: location.hash }));
    location.href = s.auth + '?' + new URLSearchParams({ response_type: 'code', client_id: g.id, redirect_uri: ICI, scope: s.scope, state: etat, code_challenge: b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))), code_challenge_method: 'S256', ...(s.res ? { resource: s.res } : {}), ...s.plus });
  }
  const revenu = (async () => {
    if (!retour) return null; await connecte; const { n, v, code, refus, iss } = retour, s = SVC[n];
    if (!s) return null; if (refus || !code) return { n, erreur: 'connexion annulée' };
    if (iss && iss !== s.iss) return { n, erreur: 'réponse inattendue du service' };
    try { const [st, j] = await versJeton(n, { grant_type: 'authorization_code', code, redirect_uri: ICI, code_verifier: v }); if (!j.access_token) { ranger(n, {}); return { n, erreur: 'connexion refusée (' + (j.error || st) + ')' }; } gagner(n, j); return { n }; } catch (e) { return { n, erreur: e?.message || 'connexion impossible' }; }
  })();
  /* Un acces dure environ une heure. Le renouvellement ne sert qu'une fois : un seul onglet a la fois le fait. */
  const seul = (n, f) => navigator.locks ? navigator.locks.request('meo-' + n, f) : f();
  async function acces(n, rate) {
    const g = acc(n); if (!g.a) throw { code: 'server_not_connected' };
    if (g.a !== rate && g.e > Date.now() + 6e4) return g.a;
    return seul(n, async () => {
      const h = acc(n); if (h.a && h.a !== g.a) return h.a;
      if (!h.r) { ranger(n, { id: h.id }); throw { code: 'needs_reauth' }; }
      const [st, j] = await versJeton(n, { grant_type: 'refresh_token', refresh_token: h.r });
      if (!j.access_token) { if (st >= 500 || st === 429) throw PANNE; ranger(n, { id: h.id }); throw { code: 'needs_reauth' }; }
      gagner(n, j); return j.access_token;
    });
  }
  /* Statistiques (MCP) : une session, puis des outils. */
  const ses = {}; let num = 0;
  async function dire(n, method, params, o = {}) {
    const s = SVC[n], a = await acces(n, o.rate), q = ses[n] || {}, id = o.avis ? undefined : ++num;
    const r = await relais('/r/' + s.r + s.ch, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: 'Bearer ' + a, ...(q.id ? { 'mcp-session-id': q.id } : {}), ...(q.v ? { 'mcp-protocol-version': q.v } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) });
    if (r.status === 401) { if (o.rate) { ranger(n, { id: acc(n).id }); throw { code: 'needs_reauth' }; } return dire(n, method, params, { ...o, rate: a }); }
    if (r.status === 404 && q.id && !o.neuf) { delete ses[n]; await session(n); return dire(n, method, params, { ...o, neuf: 1 }); }
    if (o.avis) return null;
    const t = await r.text(); let m = null;
    if (/event-stream/.test(r.headers.get('content-type') || '')) { for (const b of t.split(/\r?\n\r?\n/)) { const d = b.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join('\n'); if (d) try { const j = JSON.parse(d); if (j.id === id) m = j; } catch {} } }
    else try { m = JSON.parse(t); } catch {}
    if (!m || m.error || !('result' in m)) throw { code: r.status === 429 ? 'rate_limited' : 'rpc', message: String(m?.error?.message || (r.status === 429 ? 'trop de demandes, réessaie dans quelques minutes' : 'pas de réponse (' + r.status + ')')).slice(0, 220) };
    if (method === 'initialize') ses[n] = { ...ses[n], id: r.headers.get('mcp-session-id') || '', v: m.result.protocolVersion };
    return m.result;
  }
  const debut = {}, session = n => ses[n] ? null : debut[n] ??= (async () => { try { await dire(n, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'MEO Studio Marketing', version: '1' } }); await dire(n, 'notifications/initialized', undefined, { avis: 1 }).catch(() => {}); } finally { delete debut[n]; } })();
  const mcp = {
    describeTool: async () => ({}),
    async callTool(n, outil, args = {}) {
      if (!RELAIS || !SVC[n] || !acc(n).a) throw { code: 'server_not_connected' };
      await session(n);
      const r = await dire(n, 'tools/call', { name: outil, arguments: args }), textes = (r.content || []).filter(c => c.type === 'text').map(c => c.text), js = t => { try { return JSON.parse(t); } catch { return undefined; } };
      if (r.isError) throw { code: 'tool_error', message: String(js(textes[0])?.message || textes[0] || 'demande refusée').slice(0, 300) };
      let payload = r.structuredContent; if (payload && Object.keys(payload).length === 1 && 'result' in payload) payload = payload.result;
      if (typeof payload === 'string') payload = js(payload) ?? payload;
      if (payload == null) payload = textes.map(js).find(x => x !== undefined) ?? textes.join('\n');
      return { content: r.content || [], payload };
    }
  };
  const services = { pret: !!RELAIS, liste: () => Object.entries(SVC).map(([n, s]) => ({ n, titre: s.titre, detail: s.detail, relie: !!acc(n).a })), relier, oublier(n) { const { a } = acc(n); if (SVC[n].direct && a) gis().then(g => g.revoke(a)).catch(() => {}); delete ses[n]; ranger(n, { id: acc(n).id }); }, revenu };

  /* ---------- YouTube ---------- */
  /* En direct, par l'API officielle et gratuite de Google (100 envois par jour), sans service entre les deux. La video part tout de
     suite en prive avec son heure de sortie, et YouTube la rend publique lui-meme. La fenetre de Google donne un acces d'une heure,
     garde dans ce navigateur : ni cle ni mot de passe. L'identifiant du site et celui de la chaine sont publics. */
  const YT = { id: '462018588292-q78c55kos4sppaie20k2jpa19v0u74s9.apps.googleusercontent.com', chaine: 'UCzppn7WefF-eS53yJ-bp83w', droit: 'https://www.googleapis.com/auth/youtube.force-ssl', api: 'https://www.googleapis.com' };
  const YTRELIE = { code: 'yt_relier' }, YTMUET = { message: 'YouTube ne répond pas, vérifie ta connexion internet' };
  let gsi = null, ytf = null;
  const gis = () => gsi ??= new Promise((y, x) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = () => y(window.google.accounts.oauth2); s.onerror = () => { gsi = null; s.remove(); x({ message: 'la fenêtre de Google ne se charge pas, désactive ton bloqueur de publicités pour ce site' }); }; document.head.append(s); });
  /* La bibliotheque est chargee avant le clic : une fenetre ne s'ouvre que juste apres un clic. */
  const ytPret = () => { if (RELAIS && location.origin === new URL(ICI).origin && /^#(programmer|comptes|calendrier)/.test(location.hash)) gis().catch(() => {}); };
  connecte.then(ytPret); addEventListener('hashchange', ytPret);
  /* La chaine est un compte de marque : sans choix affiche, Google prend l'adresse mail, qui n'a pas de chaine. On demande donc
     toujours de choisir, et l'autorisation complete apres un mauvais choix. */
  let ytRate = false;
  const ytFenetre = () => ytf ??= (async () => {
    if (location.origin !== new URL(ICI).origin) throw { message: 'YouTube se connecte seulement depuis le site en ligne' };
    const g = await gis(), j = await new Promise((y, x) => g.initTokenClient({ client_id: YT.id, scope: YT.droit, callback: r => r.access_token ? y(r) : x({ message: r.error === 'access_denied' ? 'connexion à YouTube annulée' : 'Google a refusé la connexion (' + (r.error || 'inconnu') + ')' }), error_callback: e => x({ message: e?.type === 'popup_failed_to_open' ? (navigator.standalone ? 'la fenêtre de Google ne s’ouvre pas depuis l’icône de l’écran d’accueil. Ouvre le site dans Safari' : matchMedia('(pointer:coarse)').matches ? 'ton téléphone a bloqué la fenêtre de Google. Touche encore une fois le bouton' : 'la fenêtre de Google a été bloquée, autorise les fenêtres de ce site puis réessaie') : 'connexion à YouTube annulée' }) }).requestAccessToken({ prompt: ytRate ? 'select_account consent' : 'select_account' }));
    if (!g.hasGrantedAllScopes(j, YT.droit)) throw { message: 'Google n’a pas donné l’autorisation YouTube, recommence et coche la case' };
    ytRate = true;
    const { items } = await yt('/youtube/v3/channels?part=snippet&mine=true', { jeton: j.access_token }), c = items?.[0];
    ytRate = c?.id !== YT.chaine;
    if (!c) throw { message: 'tu as choisi l’adresse mail, qui n’a pas de chaîne. Réessaie et choisis « MEO Studio » dans la fenêtre de Google' };
    if (c.id !== YT.chaine) { g.revoke(j.access_token); throw { message: `tu as choisi la chaîne « ${c.snippet.title} ». Réessaie et choisis « MEO Studio » dans la fenêtre de Google` }; }
    ranger('YouTube', { a: j.access_token, e: Date.now() + (+j.expires_in || 3600) * 1000, nom: c.snippet.title }); return j.access_token;
  })().finally(() => { ytf = null; });
  const ytValable = () => { const g = acc('YouTube'); return !!g.a && g.e > Date.now() + 3e5; };
  async function ytAcces(choix) {
    if (!choix && ytValable()) return acc('YouTube').a;
    if (navigator.userActivation && !navigator.userActivation.isActive) throw YTRELIE;
    return ytFenetre();
  }
  const YTERR = { quotaExceeded: 'la limite gratuite de YouTube est atteinte pour aujourd’hui, réessaie demain', rateLimitExceeded: 'trop de demandes à YouTube, réessaie dans quelques minutes', uploadLimitExceeded: 'la chaîne a atteint sa limite de vidéos pour aujourd’hui, réessaie demain', youtubeSignupRequired: 'tu as choisi l’adresse mail, qui n’a pas de chaîne. Réessaie et choisis « MEO Studio » dans la fenêtre de Google', invalidTitle: 'YouTube refuse ce titre', invalidDescription: 'YouTube refuse cette description', invalidPublishAt: 'YouTube refuse cette heure de sortie' };
  const ytRefus = (st, j) => { const e = j?.error, k = e?.errors?.[0]?.reason; return st === 429 ? { message: YTERR.rateLimitExceeded } : { message: YTERR[k] || 'YouTube a refusé (' + (k || st) + (e?.message ? ' : ' + String(e.message).replace(/<[^>]*>/g, '').slice(0, 140) : '') + ')' }; };
  async function yt(chemin, o = {}) {
    const a = o.jeton || await ytAcces(); let r;
    try { r = await fetch(YT.api + chemin, { method: o.methode || 'GET', headers: { authorization: 'Bearer ' + a, ...(o.corps ? { 'content-type': 'application/json; charset=UTF-8' } : {}), ...o.entetes }, body: o.corps ? JSON.stringify(o.corps) : undefined, signal: AbortSignal.timeout(30000) }); } catch { throw YTMUET; }
    if (r.status === 401) { if (!o.jeton) ranger('YouTube', { ...acc('YouTube'), e: 0 }); throw YTRELIE; }
    if (r.ok && o.brut) return r;
    const j = await r.json().catch(() => null); if (!r.ok) throw ytRefus(r.status, j); return j;
  }
  /* Un envoi : le statut arrive par XHR car lui seul donne l'avancement. */
  const pousser = (lien, corps, plage, avance) => new Promise((y, x) => { const q = new XMLHttpRequest(); let tout = !corps; q.open('PUT', lien); q.setRequestHeader('content-range', plage); q.upload.onprogress = e => avance?.(e.loaded); q.upload.onload = () => { tout = true; }; q.onload = () => y({ st: q.status, plage: q.getResponseHeader('range'), j: (() => { try { return JSON.parse(q.responseText); } catch { return null; } })() }); q.onerror = q.onabort = () => x({ coupe: 1, tout }); q.send(corps); });
  async function ytEnvoyer(o) {
    const f = o.fichier, N = f?.size; if (!N) throw { message: 'choisis à nouveau la vidéo, elle n’est plus en mémoire' };
    const corps = { snippet: { title: o.titre, description: o.texte.replace(/[<>]/g, ''), categoryId: '20' }, status: { privacyStatus: 'private', publishAt: new Date(o.at).toISOString(), ...(o.ia ? { containsSyntheticMedia: true } : {}) } };
    const ouvrir = async () => {
      const r = await insiste(() => yt('/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', { methode: 'POST', brut: 1, corps, entetes: { 'x-upload-content-length': String(N), 'x-upload-content-type': /\.mov$/i.test(f.name) ? 'video/quicktime' : 'video/mp4' } }), YTMUET), l = r.headers.get('location');
      if (!l || !new URL(l).hostname.endsWith('.googleapis.com')) throw { message: 'YouTube n’a pas ouvert l’envoi, réessaie' }; return l;
    };
    const DOUTE = { doute: 1, message: 'pas de réponse de YouTube : vérifie sur la chaîne avant de recommencer' };
    let lien = await ouvrir(), de = 0, rate = 0, tout = false, neuf = false;
    for (;;) {
      let r;
      try {
        if (rate) { r = await pousser(lien, null, 'bytes */' + N); if (r.st === 308) { de = r.plage ? +r.plage.split('-')[1] + 1 : 0; tout = false; r = null; } }
        r ??= await pousser(lien, f.slice(de), `bytes ${de}-${N - 1}/${N}`, n => o.avance?.(Math.min(1, (de + n) / N)));
        if (r.st >= 500 || r.st === 408 || r.st === 429 || r.st === 308) throw { coupe: 1 };
      } catch (e) {
        if (!e?.coupe) throw e; tout ||= !!e.tout;
        if ((rate = document.hidden ? 1 : rate + 1) > 6) throw tout ? DOUTE : { message: 'l’envoi vers YouTube a été coupé. Vérifie ta connexion et recommence' };
        await pause(1500 * Math.min(rate, 6)); continue;
      }
      if (r.st === 200 || r.st === 201) { if (!r.j?.id) throw DOUTE; o.avance?.(1); return ytVoir(r.j); }
      if ((r.st === 404 || r.st === 410) && !neuf) { if (tout) throw DOUTE; neuf = true; rate = de = 0; lien = await ouvrir(); continue; }
      throw ytRefus(r.st, r.j);
    }
  }
  const YTKO = { codec: 'format vidéo refusé', conversion: 'conversion impossible', invalidFile: 'fichier illisible', emptyFile: 'fichier vide', tooSmall: 'fichier trop petit', uploadAborted: 'envoi interrompu', copyright: 'droits d’auteur', duplicate: 'vidéo déjà présente sur la chaîne', inappropriate: 'contenu refusé', length: 'vidéo trop longue', termsOfUse: 'règles de YouTube' };
  const ytVoir = v => { const s = v.status || {}, o = (status, why) => ({ id: 'yt-' + v.id, status, url: status === 'sent' ? 'https://www.youtube.com/shorts/' + v.id : '', why: why || '' }); return s.uploadStatus === 'failed' || s.uploadStatus === 'rejected' ? o('error', 'YouTube a refusé la vidéo : ' + (YTKO[s.failureReason || s.rejectionReason] || s.failureReason || s.rejectionReason || 'raison inconnue') + '.') : s.privacyStatus === 'public' ? o('sent') : s.publishAt ? o('scheduled') : o('draft', 'La vidéo est sur la chaîne, mais en privé et sans heure de sortie. Programme-la dans YouTube Studio.'); };
  const ytLire = async id => (await yt('/youtube/v3/videos?part=status&id=' + encodeURIComponent(id))).items?.[0];
  /* Relire l'etat, sans jamais ouvrir la fenetre de Google. Sans acces, on demande a YouTube si tout le monde voit la video :
     c'est public, gratuit et sans quota. Rend null si on ne sait pas. */
  async function ytEtat(id) {
    const absent = { id: 'yt-' + id, status: 'error', url: '', why: 'La vidéo n’est plus sur la chaîne.' };
    if (ytValable()) try { const v = await ytLire(id); return v ? ytVoir(v) : absent; } catch { /* on continue sans acces */ }
    const { etat } = await relais('/youtube?v=' + id).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    return etat === 'public' ? { id: 'yt-' + id, status: 'sent', url: 'https://www.youtube.com/shorts/' + id, why: '' } : etat === 'absent' ? absent : etat === 'prive' ? { id: 'yt-' + id, status: 'scheduled', url: '', why: '', prive: true } : null;
  }
  /* Changer l'heure de sortie. Les autres reglages sont renvoyes tels quels : YouTube remet a zero ceux qu'on oublie. */
  async function ytDeplacer(id, at) {
    const v = await ytLire(id); if (!v) throw { message: 'la vidéo n’est plus sur la chaîne' }; if (v.status.privacyStatus !== 'private') throw { message: 'elle est déjà publiée' };
    const { embeddable, license, publicStatsViewable, selfDeclaredMadeForKids } = v.status, bon = s => s?.privacyStatus === 'private' && Math.abs(new Date(s.publishAt) - at) < 6e4;
    let s;
    try { s = (await yt('/youtube/v3/videos?part=status', { methode: 'PUT', corps: { id, status: { privacyStatus: 'private', publishAt: new Date(at).toISOString(), embeddable, license, publicStatsViewable, selfDeclaredMadeForKids } } }))?.status; }
    catch (e) { if (e !== YTMUET) throw e; await pause(2500); }
    if (!bon(s) && !bon((await ytLire(id))?.status)) throw { message: 'la nouvelle heure n’a pas été confirmée, réessaie' };
  }
  async function ytAnnuler(id) {
    const v = await ytLire(id); if (!v) return; if (v.status.privacyStatus === 'public') throw { message: 'elle est déjà publiée, supprime-la dans YouTube Studio' };
    const { embeddable, license, publicStatsViewable, selfDeclaredMadeForKids } = v.status, r = await yt('/youtube/v3/videos?part=status', { methode: 'PUT', corps: { id, status: { privacyStatus: 'private', embeddable, license, publicStatsViewable, selfDeclaredMadeForKids } } });
    if (r?.status?.privacyStatus !== 'private' || r.status.publishAt) throw { message: 'annulation non confirmée par YouTube, vérifie sur la chaîne' };
  }

  /* ---------- publication ---------- */
  /* TikTok et Instagram (Reel), par l'API officielle du service, a travers le relais. YouTube a son propre chemin, ci-dessus. */
  const P = 'Buffer', TROP = { code: 'rate_limited', message: 'trop de demandes, réessaie dans quelques minutes' };
  const perdu = rate => { if (rate) { ranger(P, {}); throw { code: 'needs_reauth' }; } };
  async function gql(query, variables, rate) {
    const a = await acces(P, rate), r = await relais('/r/pub/', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', authorization: 'Bearer ' + a }, body: JSON.stringify({ query, variables }) });
    const j = await r.json().catch(() => ({})), e = j.errors?.[0], code = e?.extensions?.code;
    if (r.status === 401 || code === 'UNAUTHORIZED') { perdu(rate); return gql(query, variables, a); }
    if (r.status === 429 || code === 'RATE_LIMIT_EXCEEDED') throw TROP;
    if (r.status >= 500 || code === 'UNEXPECTED') throw PANNE;
    if (e || !j.data) throw { message: String(e?.message || 'pas de réponse (' + r.status + ')').slice(0, 220) };
    return j.data;
  }
  let cpt = null, cptT = 0;
  const avecYT = m => { const { a, nom } = acc('YouTube'); return a ? { ...m, youtube: { nom: nom || 'MEO Studio', bloc: '' } } : m; };
  async function comptes(neuf) { return avecYT(await comptesB(neuf)); }
  async function comptesB(neuf) {
    if (!neuf && cpt && Date.now() - cptT < 6e4) return cpt;
    const { account } = await gql('query{account{organizations{id}}}'); let mieux = null, bon = true;
    for (const o of account.organizations) {
      const { channels } = await gql('query($i:ChannelsInput!){channels(input:$i){id service type name displayName isDisconnected isLocked isQueuePaused}}', { i: { organizationId: o.id } }), c = { org: o.id, n: 0 };
      for (const k of ['tiktok', 'instagram']) {
        const l = channels.filter(x => x.service === k), x = l.find(x => /meo/i.test(x.name + (x.displayName || ''))) || l[0]; if (!x) continue;
        c.n++; c[k] = { id: x.id, nom: x.displayName || x.name, bloc: x.isDisconnected || x.isLocked ? 'Ce compte doit être reconnecté à la publication.' : x.isQueuePaused ? 'Les publications de ce compte sont en pause.' : k === 'instagram' && x.type === 'profile' ? 'Ce compte Instagram est personnel. Passe-le en compte professionnel (gratuit, dans Instagram), puis reconnecte-le.' : '' };
        if (c[k].bloc) bon = false;
      }
      if (!mieux || c.n > mieux.n) mieux = c;
    }
    if (!mieux) throw { message: "aucun compte n'est relié à la publication" };
    if (bon && mieux.n === 2) { cpt = mieux; cptT = Date.now(); }
    return mieux;
  }
  /* Envoi par morceaux (protocole tus). Une coupure reprend la ou elle en etait. */
  const insiste = async (faire, muet) => { for (let n = 0; ;) try { return await faire(); } catch (e) { if (e !== muet || (n = document.hidden ? 1 : n + 1) > 3) throw e; await pause(1500 * n); } };
  async function envoyer(f, avance, encore) {
    const { org } = await insiste(() => comptes(), PANNE), t64 = x => btoa(String.fromCharCode(...new TextEncoder().encode(x))), HOTE = 'https://uploads.buffer.com';
    const go = async (chemin, o, rate) => {
      const a = await acces(P, rate), r = await relais('/envoi' + chemin, { ...o, headers: { 'tus-resumable': '1.0.0', ...o.headers, authorization: 'Bearer ' + a } });
      if (r.status === 401) { perdu(rate); return go(chemin, o, a); }
      if (r.status >= 500 || r.status === 429) throw PANNE; return r;
    };
    const refus = async r => { const t = await r.text().catch(() => ''); let m = t; try { const j = JSON.parse(t); m = j.error || j.message || t; } catch {} return { stop: 1, message: r.status === 413 ? 'fichier trop lourd, 1 Go maximum' : r.status === 415 ? 'ce format de vidéo est refusé, choisis un MP4 ou un MOV' : r.status === 403 && /scope/.test(t) ? "l'autorisation d'envoyer des vidéos manque : déconnecte puis reconnecte « Publication » dans Comptes" : "l'envoi a été refusé (" + r.status + (m ? ' : ' + String(m).slice(0, 160) : '') + ')' }; };
    const d = await insiste(() => go('/uploads', { method: 'POST', headers: { 'upload-length': String(f.size), 'upload-metadata': `filename ${t64('video.' + f.name.split('.').pop().toLowerCase())},organizationId ${t64(org)}` } }), PANNE);
    if (d.status !== 201 || !d.headers.get('location')) throw await refus(d);
    const lien = new URL(d.headers.get('location'), HOTE + '/uploads'); if (lien.origin !== HOTE) throw { message: "l'adresse d'envoi est inattendue" };
    const ici = lien.pathname + lien.search, M = f.size > 4e7 ? 8388608 : 5242880;
    for (let o = 0, rate = 0; ;) {
      try {
        if (rate) { const h = await go(ici, { method: 'HEAD' }); if (!h.ok) throw { neuf: 1 }; o = +h.headers.get('upload-offset') || 0; if (o >= f.size) throw { neuf: 1 }; }
        const r = await go(ici, { method: 'PATCH', headers: { 'content-type': 'application/offset+octet-stream', 'upload-offset': String(o) }, body: f.slice(o, Math.min(o + M, f.size)) });
        if (r.status === 200) { const j = await r.json(); if (!j.id) throw PANNE; if (j.status === 'failed') throw { stop: 1, message: 'la vidéo est illisible, réexporte-la en MP4' }; avance(1); return j; }
        if (r.status === 409) { rate++; continue; }
        if (r.status !== 204) throw await refus(r);
        o = +r.headers.get('upload-offset') || o + M; rate = 0; avance(o / f.size);
      } catch (e) {
        if (e?.stop || e?.code) throw e;
        if (e?.neuf && !encore) return envoyer(f, avance, 1);
        if (e?.neuf || (rate = document.hidden ? 1 : rate + 1) > 5) throw { message: "l'envoi a été coupé. Vérifie ta connexion et recommence" };
        await pause(1500 * Math.min(rate, 6));
      }
    }
  }
  const voir = p => ({ id: p.id, status: p.status, url: p.externalLink || '', why: p.error?.message || '' });
  const publier = {
    comptes, envoyer,
    /* A appeler juste apres le clic : ouvre la fenetre de Google si l'acces a YouTube manque ou a expire. */
    youtube: () => ytAcces(), youtubeOk: ytValable,
    async programmer(o) {
      if (o.reseau === 'youtube') return ytEnvoyer(o);
      const T = await comptes(), c = T[o.reseau], ia = o.ia ? { isAiGenerated: true } : {}; if (!c) throw { message: "ce compte n'est pas relié à la publication" };
      const metadata = o.reseau === 'instagram' ? { instagram: { type: 'reel', shouldShareToFeed: true, ...ia } } : { tiktok: ia };
      try {
        const { createPost: r } = await gql('mutation($i:CreatePostInput!){createPost(input:$i){__typename ...on PostActionSuccess{post{id status}}...on MutationError{message}}}', { i: { channelId: c.id, schedulingType: 'automatic', mode: 'customScheduled', dueAt: new Date(o.at).toISOString(), text: o.texte, assets: [{ video: { id: o.video } }], metadata } });
        if (!r?.post?.id) throw { message: r?.__typename === 'LimitReachedError' ? 'la limite de vidéos programmées est atteinte sur ce réseau (10 à la fois en gratuit). Attends qu’une vidéo soit partie' : r?.message || 'demande refusée' }; return voir(r.post);
      } catch (e) {
        if (e !== PANNE) throw e;
        /* Reponse perdue : la publication est peut-etre deja enregistree. On verifie avant de la declarer ratee, pour ne jamais la mettre en double. */
        await pause(2500);
        try { const { posts } = await gql('query($i:PostsInput!){posts(first:20,input:$i){edges{node{id text status}}}}', { i: { organizationId: T.org, filter: { channelIds: [c.id], status: ['scheduled'], dueAt: { start: new Date(o.at - 6e4).toISOString(), end: new Date(o.at + 6e4).toISOString() } } } }), x = posts.edges.map(q => q.node).find(q => (q.text || '').trim() === o.texte); if (x) return voir(x); } catch { throw { doute: 1, message: "pas de réponse : vérifie sur le compte avant de recommencer" }; }
        throw e;
      }
    },
    /* Limites du jour, avant de programmer : { tiktok: { limite, plein } }. Sans reponse, on n'empeche rien. */
    async places(noms, at) {
      noms = noms.filter(k => k !== 'youtube'); if (!noms.length) return {}; const T = await comptes(), l = noms.map(k => T[k]).filter(Boolean), o = {}; if (!l.length) return o;
      try { const { dailyPostingLimits: d } = await gql('query($i:DailyPostingLimitsInput!){dailyPostingLimits(input:$i){channelId isAtLimit limit}}', { i: { channelIds: l.map(c => c.id), date: new Date(at).toISOString() } }); for (const k of noms) { const x = d.find(x => x.channelId === T[k]?.id); if (x) o[k] = { limite: x.limit, plein: x.isAtLimit }; } } catch (e) { if (e?.code) throw e; }
      return o;
    },
    /* Changer l'heure sans renvoyer la video. Le service peut repondre « ok » sans rien bouger : on relit toujours l'heure obtenue. */
    async deplacer(id, at) {
      if (id.startsWith('yt-')) return ytDeplacer(id.slice(3), at);
      let pb = '';
      try { const { editPost: r } = await gql('mutation($i:EditPostInput!){editPost(input:$i){__typename ...on PostActionSuccess{post{id}}...on MutationError{message}}}', { i: { id, mode: 'customScheduled', dueAt: new Date(at).toISOString() } }); if (!r?.post?.id) pb = r?.message || 'demande refusée'; }
      catch (e) { if (e !== PANNE) throw e; await pause(2500); }
      const { post: p } = await gql('query($i:PostInput!){post(input:$i){id status dueAt}}', { i: { id } });
      if (p?.status === 'scheduled' && Math.abs(new Date(p.dueAt) - at) < 6e4) return;
      throw { message: p?.status === 'sent' || p?.status === 'sending' ? 'elle est déjà partie' : pb || 'l’heure n’a pas bougé, réessaie' };
    },
    async annuler(id) { if (id.startsWith('yt-')) return ytAnnuler(id.slice(3)); const { deletePost: r } = await gql('mutation($i:DeletePostInput!){deletePost(input:$i){...on DeletePostSuccess{id}...on MutationError{message}}}', { i: { id } }); if (!r?.id) throw { message: r?.message || 'annulation non confirmée' }; },
    async etat(id) { if (id.startsWith('yt-')) return ytEtat(id.slice(3)); return voir((await gql('query($i:PostInput!){post(input:$i){id status externalLink error{message}}}', { i: { id } })).post); }
  };

  /* IA : modele gratuit de Cloudflare, par le relais (liaison « AI » du serveur). Aucune cle, reservee a l'equipe, quota par jour. */
  async function reduire(b, cote) {
    const i = await createImageBitmap(b), z = Math.min(1, cote / Math.max(i.width, i.height)), c = document.createElement('canvas');
    c.width = Math.round(i.width * z); c.height = Math.round(i.height * z); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); i.close();
    return c.toDataURL('image/jpeg', .75);
  }
  async function sample(prompt, o = {}) {
    const l = (o.images || []).slice(0, 5), images = await Promise.all(l.map(b => reduire(b, l.length > 1 ? 640 : 1400)));
    const r = await relais('/ia', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, images }) }), j = await r.json().catch(() => ({}));
    if (r.status === 429) throw { code: 'rate_limited', reason: j.erreur === 'quota' ? 'usage_limit' : '' };
    if (!r.ok) throw { code: j.erreur === 'ia_absente' ? 'sampling_disabled' : 'ia_' + r.status, message: j.detail || '' };
    if (!j.texte) throw { code: 'empty_completion' };
    o.onText?.({ text: j.texte }); return { text: j.texte, truncated: !!j.coupe };
  }
  sample.limits = async () => ({ images: { maxCount: 5 } });
  sample.json = async (prompt, o) => {
    const { text } = await sample(prompt, o), a = text.search(/[\[{]/), z = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
    try { return JSON.parse(text.slice(a, z + 1)); } catch { throw { code: 'invalid_json' }; }
  };

  /* Chiffres Roblox : en direct par le relais (une minute), et l'historique dans le fichier public du robot GitHub
     (robot/roblox.mjs). Aucune requete Supabase. Si le relais manque, le fichier suffit. */
  const DEPOT = 'OnwaYy/meo-marketing'; let hist = null, histT = 0;
  const roblox = { rythme: RELAIS ? 6e4 : 18e4, async lire() {
    if (Date.now() - histT > (RELAIS ? 6e5 : 0)) for (const [u, headers] of [[`https://api.github.com/repos/${DEPOT}/contents/roblox.json?ref=donnees`, { accept: 'application/vnd.github.raw+json' }], [`https://raw.githubusercontent.com/${DEPOT}/donnees/roblox.json`, {}]])
      try { const r = await fetch(u, { headers, signal: AbortSignal.timeout(10000) }); if (r.ok) { hist = await r.json(); histT = Date.now(); break; } } catch {}
    if (!RELAIS) return hist;
    try {
      const r = await fetch(RELAIS + '/roblox', { signal: AbortSignal.timeout(15000) }), d = r.ok ? await r.json() : null; if (!d?.jeux || !(d.at > (hist?.at || 0))) return hist;
      return { ...hist, at: d.at, membres: { ...hist?.membres, ...d.membres }, jeux: { ...hist?.jeux, ...Object.fromEntries(Object.entries(d.jeux).map(([k, v]) => [k, { ...hist?.jeux?.[k], ...v }])) }, proches: { ...hist?.proches, ...d.proches } };
    } catch { return hist; }
  } };
  /* Mise a jour : publier.ps1 augmente version.txt ; les apps ouvertes proposent alors de se recharger. */
  const V = document.querySelector('meta[name=version]').content;
  async function maj() {
    if (location.protocol === 'file:' || $('maj')) return;
    try {
      const r = await fetch('version.txt', { cache: 'no-store' }), v = (await r.text()).trim();
      if (!r.ok || !/^\d+$/.test(v) || +v <= +V) return;
      const b = document.createElement('button'); b.id = 'maj'; b.type = 'button'; b.textContent = 'Mettre à jour';
      b.onclick = async () => { b.disabled = true; await fetch(location.pathname, { cache: 'reload' }).catch(() => {}); location.reload(); };
      $('mot').before(b);
    } catch {}
  }
  maj(); setInterval(maj, 300000); document.addEventListener('visibilitychange', () => { if (!document.hidden) maj(); });

  const espaces = { db, assets, mcp, roblox, services, publier: RELAIS ? publier : null, sample: RELAIS ? sample : null, desktop: null };
  window.claude = { use: async n => { await connecte; return espaces[n] ?? null; } };
})();
