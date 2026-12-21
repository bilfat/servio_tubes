param(
    [Parameter(Mandatory=$true)][string]$Service,
    [ValidateSet('migrate','migrate:status')][string]$Command = 'migrate:status'
)
$ErrorActionPreference = 'Stop'
& php (Join-Path $PSScriptRoot 'servio-test-artisan.php') $Service $Command
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
