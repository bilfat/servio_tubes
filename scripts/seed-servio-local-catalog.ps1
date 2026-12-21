$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'start-servio-unified.ps1')
if ($LASTEXITCODE -ne 0) { throw 'Could not start unified services' }
try {
    & node (Join-Path $PSScriptRoot 'seed-servio-local-catalog.mjs') --local-unified
    if ($LASTEXITCODE -ne 0) { throw 'Catalog seeding failed' }
} finally {
    & (Join-Path $PSScriptRoot 'stop-servio-unified.ps1')
}
