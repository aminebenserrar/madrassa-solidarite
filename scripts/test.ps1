# Docker écrit sa progression sur stderr, même en cas de succès (PowerShell 5.1).
# Le code de sortie natif fait foi ; ne pas traiter la progression comme une exception.
$ErrorActionPreference = 'Continue'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    docker compose -p madrassa-recette --profile test up -d --build api --wait
    if ($LASTEXITCODE -ne 0) { throw 'Démarrage de la recette impossible.' }
    docker compose -p madrassa-recette --profile test run --rm tests
    if ($LASTEXITCODE -ne 0) { throw 'La recette a échoué.' }
} finally { Pop-Location }
