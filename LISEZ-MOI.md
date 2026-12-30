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
| `supabase.js` | Bibliothèque Supabase 2.121.0, ne pas modifier |
| `base-de-donnees/schema.sql` | Structure de la base en place |
| `version.txt` | Géré par `publier.ps1`, ne pas modifier |

## Ce que ce dossier ne permet pas
Changer la structure de la base (nouvelle table, nouveau champ) ou les fonctions serveur se fait dans Supabase, avec le compte d'Irvyn.
Un champ ajouté dans l'app sans être ajouté dans la base est refusé à l'enregistrement.
