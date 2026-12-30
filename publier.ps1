# Publie la nouvelle version de l'app. A lancer depuis PowerShell :
#   powershell -ExecutionPolicy Bypass -File .\publier.ps1 "Ce qui change"
param([string]$Message = "Mise a jour")
Set-Location $PSScriptRoot
function Stop-Tout($t) { Write-Host $t -ForegroundColor Red; exit 1 }
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Stop-Tout "Git n'est pas installe. Voir LISEZ-MOI.md, premiere installation." }
if (-not (Test-Path .git)) { Stop-Tout "Ce dossier n'est pas relie a GitHub. Voir LISEZ-MOI.md, premiere installation." }

# 1. Enregistre ton travail, puis recupere celui des autres
git add -A
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) {
  git commit -q -m $Message
  if ($LASTEXITCODE -ne 0) { Stop-Tout "Enregistrement impossible. Lis le message au-dessus." }
}
git pull -q --rebase origin main
if ($LASTEXITCODE -ne 0) {
  git rebase --abort
  Stop-Tout "Quelqu'un a modifie les memes lignes que toi. Rien n'est publie et ton travail est garde. Demande a Claude de regler le conflit."
}
if ((git rev-list --count origin/main..HEAD) -eq "0") { Write-Host "Rien de nouveau a publier. Ton dossier est a jour." -ForegroundColor Yellow; exit 0 }

# 2. Augmente le numero de version (les apps ouvertes le voient et proposent la mise a jour)
$utf8 = New-Object System.Text.UTF8Encoding($false)
$v = [int]([IO.File]::ReadAllText("$PSScriptRoot/version.txt").Trim()) + 1
$h = [IO.File]::ReadAllText("$PSScriptRoot/index.html", $utf8)
$h = $h -replace '(<meta name="version" content=")\d+', "`${1}$v" -replace '(src="(?:supabase|connexion)\.js\?v=)\d+', "`${1}$v"
[IO.File]::WriteAllText("$PSScriptRoot/index.html", $h, $utf8)
[IO.File]::WriteAllText("$PSScriptRoot/version.txt", "$v", $utf8)
git commit -q -a -m "Version $v : $Message"

# 3. Envoie
git push -q origin HEAD:main
if ($LASTEXITCODE -ne 0) { git reset -q --hard HEAD~1; Stop-Tout "Envoi refuse. Relance la meme commande. Si ca recommence, verifie ta connexion et ton acces GitHub." }
Write-Host "Version $v publiee. Elle arrive chez tout le monde dans 1 a 2 minutes." -ForegroundColor Green
