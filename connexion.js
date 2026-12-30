/* Connexion Supabase + portail. Remplace window.claude.use(...) : l'app ne connait l'exterieur que par ces espaces.
   La cle ci-dessous est la cle PUBLIQUE : elle ne donne acces a rien sans compte de l'equipe. */
(() => {
  const URL_SB = 'https://hyckjouwpdyuxgozudsz.supabase.co', CLE = 'sb_publishable_E9M3NpccNDb1n4dMFHQMyg_8rTmrG9Z';
  const sb = supabase.createClient(URL_SB, CLE), $ = i => document.getElementById(i);

  /* Images : celles d'origine sont dans le dossier images/, les nouvelles (s-...) dans Supabase. */
  window.imgUrl = id => String(id).startsWith('s-') ? `${URL_SB}/storage/v1/object/public/images/${id}` : `images/${id}.jpg`;

  /* ---------- portail ---------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
#porte{position:fixed;inset:0;z-index:19;display:grid;place-items:center;padding:24px 16px;overflow-y:auto;background:var(--pg)}
#porte form{width:min(100%,420px);display:grid;gap:16px;background:var(--bg);color:var(--ink);padding:32px 28px;clip-path:polygon(0 0,calc(100% - 44px) 0,100% 25px,100% 100%,0 100%)}
#porte .ent{display:flex;gap:14px;align-items:center}#porte .ent svg{width:46px;height:54px;flex:none;fill:var(--instagram)}#porte h1{font-size:28px}
#porte input{font-size:16px}#porte .lien{background:none;color:var(--ink);box-shadow:none;text-decoration:underline;text-underline-offset:3px;font-weight:500}
#porte .err{color:var(--youtube);font-weight:600;font-size:14px}#porte .err:empty{display:none}#qui{overflow-wrap:anywhere}</style>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="porte" hidden><form id="fporte" novalidate>
<div class="ent"><svg viewBox="114 78 552 646" aria-hidden="true"><use href="#meo" x="114" y="78" width="552" height="646"/></svg><h1 id="pt">Se connecter</h1></div>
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
    if (!$('sortir')) {
      const p = document.createElement('p'), b = document.createElement('button');
      p.id = 'qui'; p.textContent = 'Connecté : ' + moi; b.id = 'sortir'; b.className = 'q'; b.type = 'button'; b.textContent = 'Se déconnecter';
      b.onclick = () => sb.auth.signOut({ scope: 'local' }); document.querySelector('.foot').append(p, b);
    }
    entrer();
  }
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && moi) location.reload(); });
  sb.auth.getSession().then(({ data }) => data.session ? accueillir(data.session) : ouvrir(), () => ouvrir());

  /* ---------- donnees ---------- */
  const subs = new Map(), vus = new Map(), tours = new Map();
  const net = r => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null));
  async function charger(c) {
    const l = subs.get(c); if (!l) return;
    const n = (tours.get(c) || 0) + 1; tours.set(c, n);
    try {
      const rows = [];
      for (let i = 0; ; i += 1000) {
        const { data, error } = await sb.from(c).select('*').order('id').range(i, i + 999);
        if (error) throw error;
        rows.push(...data.map(net)); if (data.length < 1000) break;
      }
      if (tours.get(c) !== n) return; // une lecture plus recente est partie
      vus.set(c, new Map(rows.map(r => [r.id, r])));
      const s = { docs: rows.map(({ id, ...d }) => ({ id, exists: true, data: () => d })), metadata: { fromCache: false } };
      for (const [ok] of l) ok(s);
    } catch (e) { if (tours.get(c) === n) for (const [, ko] of l) ko?.(e); }
  }
  const att = new Map(), bientot = c => { clearTimeout(att.get(c)); att.set(c, setTimeout(charger, 150, c)); };
  const tout = () => { for (const c of subs.keys()) bientot(c); };
  const egal = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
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
      if (data.length) { vus.get(c).set(id, net({ ...av, ...ch })); bientot(c); return; }
    }
    const { error } = await sb.from(c).upsert({ ...d, id });
    if (error) throw error;
    bientot(c);
  }
  const db = {
    collection: c => ({ onSnapshot(ok, ko) { if (!subs.has(c)) subs.set(c, new Set()); const p = [ok, ko]; subs.get(c).add(p); charger(c); return () => subs.get(c).delete(p); } }),
    doc: ch => { const i = ch.indexOf('/'), c = ch.slice(0, i), id = ch.slice(i + 1); return {
      set: d => ecrire(c, id, d),
      delete: async () => { const { error } = await sb.from(c).delete().eq('id', id); if (error) throw error; vus.get(c)?.delete(id); bientot(c); } }; }
  };
  /* Direct : chaque changement d'un collegue recharge la liste concernee. Au retour sur l'app, on relit tout. */
  connecte.then(() => {
    sb.channel('equipe').on('postgres_changes', { event: '*', schema: 'public' }, m => { if (subs.has(m.table)) bientot(m.table); }).subscribe(s => { if (s === 'SUBSCRIBED') tout(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tout(); });
  });

  const assets = {
    async upload(b) {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(b.type)) throw { code: 'unsupported_type' };
      if (b.size > 33554432) throw { code: 'too_large' };
      const id = 's-' + crypto.randomUUID().replace(/-/g, ''), { error } = await sb.storage.from('images').upload(id, b, { contentType: b.type, cacheControl: '31536000' });
      if (error) throw error;
      return { id };
    },
    async delete(id) { if (String(id).startsWith('s-')) await sb.storage.from('images').remove([id]); }
  };
  /* PAS ENCORE BRANCHE : statistiques (Windsor), publication (vidIQ, Buffer), mails (Gmail), IA. A faire passer par des
     fonctions serveur Supabase qui gardent les cles. Voir DOCUMENTATION.md, partie 5. */
  const mcp = { describeTool: async () => ({}), callTool: async () => { throw { code: 'server_not_connected' }; } };
  /* Mise a jour : publier.ps1 augmente version.txt ; les apps ouvertes proposent alors de se recharger. */
  const V = document.querySelector('meta[name=version]').content;
  async function maj() {
    if (location.protocol === 'file:' || $('maj')) return;
    try {
      const r = await fetch('version.txt', { cache: 'no-store' }), v = (await r.text()).trim();
      if (!r.ok || !/^\d+$/.test(v) || +v <= +V) return;
      const b = document.createElement('button'); b.id = 'maj'; b.type = 'button'; b.textContent = 'Mettre à jour';
      b.onclick = async () => { b.disabled = true; await fetch(location.pathname, { cache: 'reload' }).catch(() => {}); location.reload(); };
      document.querySelector('.foot').prepend(b);
    } catch {}
  }
  maj(); setInterval(maj, 300000); document.addEventListener('visibilitychange', () => { if (!document.hidden) maj(); });

  const espaces = { db, assets, mcp, sample: null, desktop: null };
  window.claude = { use: async n => { await connecte; return espaces[n] ?? null; } };
})();
