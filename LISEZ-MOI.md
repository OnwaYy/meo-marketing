# MEO Studio Marketing

L'app est un site : pas d'installation, pas de compilation. Tout ce qui est dans ce dossier est **public** sur GitHub.
N'y mets jamais de mot de passe, de clé secrète ni de chiffres du studio.

## Publier une mise à jour
Dans PowerShell, depuis ce dossier :

    powershell -ExecutionPolicy Bypass -File .\publier.ps1 "Ce qui change"

Le script récupère le travail des autres, augmente la version et envoie. Les apps ouvertes affichent un bouton « Mettre à jour ».

## Première installation (une seule fois)
1. Accepte l'invitation GitHub reçue par e-mail.
2. Installe les outils, puis ferme et rouvre PowerShell :

       winget install -e --id Git.Git; winget install -e --id GitHub.cli

3. Connecte-toi et récupère le dossier :

       gh auth login --web --git-protocol https; gh auth setup-git; gh repo clone OnwaYy/meo-marketing "$HOME\meo-marketing"; cd "$HOME\meo-marketing"; git config user.name (gh api user -q .login); git config user.email "$(gh api user -q .id)+$(gh api user -q .login)@users.noreply.github.com"

## Voir l'app avant de publier
Ouvre `index.html` d'un double-clic. **Attention : c'est la vraie base**, ce que tu modifies est modifié pour tout le monde.

## Les fichiers
| Fichier | Rôle |
|---|---|
| `index.html` | Toute l'interface |
| `connexion.js` | Portail de connexion, base de données, images, mises à jour |
| `robot/roblox.mjs` | Lit les chiffres publics de Roblox, lancé par GitHub (`.github/workflows/roblox.yml`), sans utiliser Supabase |
| `relais/relais.js` | Petit serveur gratuit (Cloudflare Workers) qui transmet les demandes du site aux services de publication et de statistiques. Aucune clé dedans |
| `icone.png` | Icône de l'app installée, coins arrondis |
| `supabase.js` | Bibliothèque Supabase 2.121.0, ne pas modifier |
| `base-de-donnees/schema.sql` | Structure de la base en place |
| `version.txt` | Géré par `publier.ps1`, ne pas modifier |

## Les chiffres Roblox
Un robot GitHub gratuit lit Roblox toutes les 5 minutes (GitHub le lance parfois en retard) et écrit `roblox.json` sur la branche `donnees`.
L'app lit ce fichier : aucune requête Supabase. Pour le voir ou le lancer à la main : onglet **Actions** du dépôt, « Chiffres Roblox ».
GitHub coupe ces robots après 60 jours sans mise à jour du dépôt : il suffit alors de le réactiver au même endroit.

## Publier des vidéos et lire les statistiques
Onglet **Comptes** du site, partie **Connexions** : chacun clique sur « Connecter », une fois par appareil. Les accès restent dans son navigateur.
- **Publication** : TikTok et Instagram partent tout seuls.
- **YouTube** : le site envoie la vidéo directement sur la chaîne, en privé, et YouTube la publie lui-même à l'heure prévue. Gratuit, 100 vidéos par jour. Toujours en Short (vidéo verticale, 3 minutes maximum). Google redemande environ une fois par heure d'utilisation : choisis toujours « MEO Studio », pas l'adresse mail. Seuls les comptes Google ajoutés dans le projet Google Cloud « MEO Studio Marketing » (Google Auth Platform, « Audience », « Utilisateurs tests ») peuvent se connecter.
- **Changer le jour ou l'heure** : dans le calendrier, ouvre le jour puis la vidéo, change la date ou l'heure et clique sur « Déplacer ». Les 3 réseaux suivent, ou aucun.
- **Statistiques** : chiffres des 3 réseaux. « Synchroniser » récupère aussi les images des vidéos TikTok et Instagram, une seule fois et en tout petit.
- **IA** : l'analyse des vidéos, les idées et le bilan utilisent l'IA gratuite de Cloudflare (liaison « AI » du serveur), sans clé et sans Supabase. Quota du jour dépassé : elle s'arrête jusqu'au lendemain, rien n'est facturé.

`relais/relais.js` ne se publie pas avec `publier.ps1` : après une modification, il faut coller son contenu dans Cloudflare (Workers, `noisy-resonance-5aaf`, « Edit code ») et cliquer sur « Deploy ».

## Ce que ce dossier ne permet pas
Changer la structure de la base (nouvelle table, nouveau champ) ou les fonctions serveur se fait dans Supabase, avec le compte d'Irvyn.
Un champ ajouté dans l'app sans être ajouté dans la base est refusé à l'enregistrement.
