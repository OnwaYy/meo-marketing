/* Connexion Supabase + portail. Remplace window.claude.use(...) : l'app ne connait l'exterieur que par ces espaces.
   La cle ci-dessous est la cle PUBLIQUE : elle ne donne acces a rien sans compte de l'equipe. */
(() => {
  const URL_SB = 'https://hyckjouwpdyuxgozudsz.supabase.co', CLE = 'sb_publishable_E9M3NpccNDb1n4dMFHQMyg_8rTmrG9Z';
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
      b.onclick = () => sb.auth.signOut({ scope: 'local' }); f.append(p, b);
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
    async delete(id) { if (String(id).startsWith('s-')) await sb.storage.from('images').remove([id]); }
  };
  /* Chiffres Roblox (joueurs, visites, favoris, votes, badges, membres) : fichier public ecrit par le robot GitHub, voir
     robot/roblox.mjs. Aucune requete Supabase. L'API de GitHub est plus fraiche mais limitee : si elle refuse, l'autre adresse. */
  const DEPOT = 'OnwaYy/meo-marketing';
  const roblox = { async lire() {
    for (const [u, headers] of [[`https://api.github.com/repos/${DEPOT}/contents/roblox.json?ref=donnees`, { accept: 'application/vnd.github.raw+json' }], [`https://raw.githubusercontent.com/${DEPOT}/donnees/roblox.json`, {}]])
      try { const r = await fetch(u, { headers, signal: AbortSignal.timeout(10000) }); if (r.ok) return await r.json(); } catch {}
    return null;
  } };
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
      $('mot').before(b);
    } catch {}
  }
  maj(); setInterval(maj, 300000); document.addEventListener('visibilitychange', () => { if (!document.hidden) maj(); });

  const espaces = { db, assets, mcp, roblox, sample: null, desktop: null };
  window.claude = { use: async n => { await connecte; return espaces[n] ?? null; } };
})();
