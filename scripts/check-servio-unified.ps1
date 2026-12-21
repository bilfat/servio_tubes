param([switch]$E2E, [switch]$Health, [ValidateSet(3306,3307)][int]$DbPort=3306)
$ErrorActionPreference = 'Stop'
$priorIsolatedPort = [Environment]::GetEnvironmentVariable('SERVIO_ISOLATED_DB_PORT', 'Process')
if ($E2E) { $env:SERVIO_ISOLATED_DB_PORT = [string]$DbPort }
$ports = [ordered]@{
    'identity-service'=8001; 'category-service'=8002; 'product-service'=8003
    'service-service'=8004; 'order-barang-service'=8005; 'finance-service'=8006
    'order-jasa-service'=8007; 'after-sales-service'=8008; 'chat-service'=8009
    'notification-service'=8010
}
try { foreach ($service in $ports.Keys) {
    $arguments = @((Join-Path $PSScriptRoot 'check-servio-unified.php'), $service)
    if ($E2E) { $arguments += '--e2e' }
    & php @arguments
    if ($LASTEXITCODE -ne 0) { throw "Configuration failed: $service" }
    if ($Health) {
        $response = Invoke-WebRequest -Uri "http://127.0.0.1:$($ports[$service])/up" -TimeoutSec 10 -UseBasicParsing
        if ($response.StatusCode -ne 200) { throw "Health failed: $service" }
        "$service health OK"
    }
} } finally {
    if ([string]::IsNullOrEmpty($priorIsolatedPort)) { Remove-Item Env:SERVIO_ISOLATED_DB_PORT -ErrorAction SilentlyContinue }
    else { $env:SERVIO_ISOLATED_DB_PORT = $priorIsolatedPort }
}
