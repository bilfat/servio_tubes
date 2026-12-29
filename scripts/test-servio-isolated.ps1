param([switch]$Payments, [switch]$Lifecycle, [switch]$Suite, [string[]]$OnlyServices)
$ErrorActionPreference='Stop'
$schema=(Get-Content (Join-Path $PSScriptRoot 'servio-test-schema.txt') -Raw).Trim()
if($schema -ne 'servio_unified_test_20261217_9af5ccb1'){throw 'Refusing to reset unknown schema'}
$mysql='C:\xampp\mysql\bin\mysql.exe'
$services=@('identity','category','product','service','order-barang','finance','order-jasa','after-sales','chat','notification')
if($Payments){$services=@('finance','order-barang','order-jasa')}
if($Lifecycle){$services=@('order-jasa')}
if($OnlyServices){
    foreach($name in $OnlyServices){if($name -notin $services){throw "Unknown or unselected service $name"}}
    $services=$OnlyServices
}
$failed=0
try {
foreach($service in $services){
    & $mysql --no-defaults --host=127.0.0.1 --port=3306 --user=root --execute="DROP DATABASE IF EXISTS $schema; CREATE DATABASE $schema CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
    if($LASTEXITCODE -ne 0){throw 'Test schema reset failed'}
    & php (Join-Path $PSScriptRoot 'servio-test-artisan.php') "$service-service" migrate *> (Join-Path $PSScriptRoot "../scratch/unified-logs/$service-isolated-migrate.log")
    if($LASTEXITCODE -ne 0){throw "Migration failed $service"}
    if($service -in @('identity','category')){
        $seedCommand=if($service -eq 'category'){'seed-masters'}else{'db:seed'}
        & php (Join-Path $PSScriptRoot 'servio-test-artisan.php') "$service-service" $seedCommand *> (Join-Path $PSScriptRoot "../scratch/unified-logs/$service-seed.log")
        if($LASTEXITCODE -ne 0){throw "Seed failed $service"}
    }
    $env:SERVIO_ISOLATED_TEST_SERVICE=$service
    try { & (Join-Path $PSScriptRoot 'test-servio-regression.ps1') -Services @($service) -Payments:$Payments -Lifecycle:$Lifecycle -Suite:$Suite } finally { Remove-Item Env:SERVIO_ISOLATED_TEST_SERVICE -ErrorAction SilentlyContinue }
    if($LASTEXITCODE -ne 0){$failed++}
}
} finally {
    & $mysql --no-defaults --host=127.0.0.1 --port=3306 --user=root --execute="DROP DATABASE IF EXISTS $schema;" | Out-Null
}
if($failed -gt 0){exit 1}
