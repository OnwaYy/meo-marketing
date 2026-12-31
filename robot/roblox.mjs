/* Robot des chiffres Roblox. Lancé par .github/workflows/roblox.yml, il lit des chiffres que Roblox affiche déjà à tout le
   monde et les range dans roblox.json, sur la branche « donnees ». Aucune clé, aucun compte, aucune requête Supabase.
   Ne jamais y ajouter autre chose que des chiffres publics de Roblox : ce fichier est lisible par tous. */
import { readFileSync, writeFileSync } from 'node:fs';

const GROUPE = 514631520;
/* Jeux proches : le nom doit être le même que dans la fiche du jeu. Le numéro est l'« universe id » de Roblox. */
const PROCHES = { 'Snipe For Baddies': 10780590016, 'Break and Steal a Baddie': 10775968209, 'Throw Food For Baddies': 10773616048, 'Jump To Steal Baddies': 10771288526 };

const fichier = process.argv[2], attendre = ms => new Promise(r => setTimeout(r, ms));
let av = {}; try { av = JSON.parse(readFileSync(fichier, 'utf8')); } catch {}
const maintenant = Date.now(), t = Math.round(maintenant / 1000);

async function lire(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
      if (!r.ok) throw Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) {
      if (i === 2) { console.log('Pas de réponse :', url, e.message); return null; }
      await attendre(4000 * (i + 1));
    }
  }
}
const nb = x => Number.isFinite(x) && x >= 0 ? x : null;
/* Historique : un point par heure sur 7 jours, puis un par jour (le dernier), 500 points au plus. */
function historique(h = [], point) {
  if (!h.length || Math.floor(h.at(-1)[0] / 3600) !== Math.floor(point[0] / 3600)) h = [...h, point];
  const jour = p => Math.floor(p[0] / 86400);
  return h.filter((p, i) => p[0] > t - 7 * 86400 || !h[i + 1] || jour(h[i + 1]) !== jour(p)).slice(-500);
}

const [groupe, liste] = await Promise.all([lire(`https://groups.roblox.com/v1/groups/${GROUPE}`), lire(`https://games.roblox.com/v2/groups/${GROUPE}/gamesV2?accessFilter=2&limit=50&sortOrder=Asc`)]);
const nous = liste?.data?.map(g => g.id) || Object.keys(av.jeux || {}).map(Number), ids = [...nous, ...Object.values(PROCHES)].join();
const [fiches, votes] = await Promise.all([lire(`https://games.roblox.com/v1/games?universeIds=${ids}`), lire(`https://games.roblox.com/v1/games/votes?universeIds=${ids}`)]);
if (nb(groupe?.memberCount) == null && !fiches?.data?.length) { console.log('Roblox ne répond pas : rien ne change.'); process.exit(0); }

const F = new Map((fiches?.data || []).map(f => [f.id, f])), O = new Map((votes?.data || []).map(v => [v.id, v]));
const chiffres = (id, a = {}) => { const f = F.get(id), v = O.get(id); return { playing: nb(f?.playing) ?? a.playing, visits: nb(f?.visits) ?? a.visits, fav: nb(f?.favoritedCount) ?? a.fav, up: nb(v?.upVotes) ?? a.up, down: nb(v?.downVotes) ?? a.down }; };

const jeux = {};
for (const id of nous) {
  const a = av.jeux?.[id] || {}, f = F.get(id);
  if (!f) { if (a.at) jeux[id] = a; continue; }
  const c = chiffres(id, a), b = await lire(`https://badges.roblox.com/v1/universes/${id}/badges?limit=100&sortOrder=Asc`);
  jeux[id] = { nom: f.name, place: f.rootPlaceId, at: maintenant, ...c,
    badges: b?.data ? Object.fromEntries(b.data.map(x => [x.name, nb(x.statistics?.pastDayAwardedCount) ?? 0])) : a.badges || {},
    h: historique(a.h, [t, c.playing, c.visits, c.fav, c.up, c.down]) };
}
const proches = {};
for (const [nom, id] of Object.entries(PROCHES)) { const c = F.has(id) ? chiffres(id, av.proches?.[nom]) : av.proches?.[nom]; if (c) proches[nom] = c; }
const m = nb(groupe?.memberCount), membres = m == null ? av.membres : { n: m, at: maintenant, h: historique(av.membres?.h, [t, m]) };

writeFileSync(fichier, JSON.stringify({ at: maintenant, membres, jeux, proches }));
console.log(`Membres : ${membres?.n}. Jeux : ${Object.keys(jeux).length}. Jeux proches : ${Object.keys(proches).length}.`);
