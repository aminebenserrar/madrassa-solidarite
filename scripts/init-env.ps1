$ErrorActionPreference = 'Stop'
$target = Join-Path $PSScriptRoot '../.env'
if (Test-Path -LiteralPath $target) { Write-Host '.env existe déjà : conservé.'; exit 0 }
function New-Secret { 'Ms!9' + [Guid]::NewGuid().ToString('N') }
$content = @"
SQL_PASSWORD=$(New-Secret)
ADMIN_EMAIL=admin@madrassa.local
ADMIN_PASSWORD=$(New-Secret)
DEMO_PASSWORD=$(New-Secret)
DEMO_ENABLED=true
WEB_PORT=8080
"@
[IO.File]::WriteAllText([IO.Path]::GetFullPath($target), $content)
Write-Host 'Secrets générés dans .env (ignoré par Git). Consultez ce fichier pour les connexions.'
