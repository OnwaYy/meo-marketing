# Consignes pour Claude
- Lis `LISEZ-MOI.md`. App en une page, sans compilation : `index.html` et `connexion.js`. Interface en français.
- Le dépôt est public : jamais de clé secrète, de mot de passe ou de données du studio.
- `index.html` ne parle à l'extérieur que par `window.claude.use(...)`, défini dans `connexion.js`. Garder cette séparation.
- Déclarer les variables utilisées au démarrage avant `route()`, sinon écran blanc. Garder l'échappement `esc()`.
- Nouveau champ ou nouvelle table : donner le SQL à faire passer par Irvyn AVANT de publier, et mettre à jour `base-de-donnees/schema.sql`.
- Pas encore branchés : statistiques, publication, mails, IA. Ils doivent passer par des fonctions serveur Supabase qui gardent les clés.
- Ne pas modifier `version.txt` ni les numéros `?v=` : `publier.ps1` s'en charge.
- À la fin d'un changement, donner la ligne à coller : `powershell -ExecutionPolicy Bypass -File .\publier.ps1 "..."`
