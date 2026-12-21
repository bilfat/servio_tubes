param([switch]$E2E, [switch]$Workers, [ValidateSet(3306,3307)][int]$DbPort=3306)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$mode = if ($E2E) { 'e2e' } else { 'unified' }
$statePath = Join-Path $root "scratch/servio-$mode-processes.json"
$logDir = Join-Path $root "scratch/servio-$mode-runtime"
if (Test-Path -LiteralPath $statePath) { throw "Process state exists. Run stop-servio-unified.ps1 for this mode first." }
$ports = [ordered]@{
    'identity-service'=8001; 'category-service'=8002; 'product-service'=8003
    'service-service'=8004; 'order-barang-service'=8005; 'finance-service'=8006
    'order-jasa-service'=8007; 'after-sales-service'=8008; 'chat-service'=8009
    'notification-service'=8010
}
$prefixes = @('id_','cat_','prod_','svc_','ob_','fin_','oj_','as_','chat_','notif_')
$checkArgs = @{}
if ($E2E) { $checkArgs.E2E = $true; $checkArgs.DbPort = $DbPort }
& (Join-Path $PSScriptRoot 'check-servio-unified.ps1') @checkArgs
$requiredPorts = @($ports.Values)
if ($Workers) { $requiredPorts += 8089 }
$listeners = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
foreach ($port in $requiredPorts) {
    if ($listeners.Port -contains $port) { throw "Port $port is already in use; no processes were stopped." }
}
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$php = (Get-Command php -ErrorAction Stop).Source
$keys = @('APP_ENV','APP_CONFIG_CACHE','DB_CONNECTION','DB_DATABASE','DB_URL','DB_HOST','DB_PORT','DB_SOCKET','DB_TABLE_PREFIX')
$saved = @{}
foreach ($key in $keys) { $saved[$key] = [Environment]::GetEnvironmentVariable($key, 'Process') }
$records = @()
function Start-ServioOwnedProcess([string]$Label, [string]$Directory, [string[]]$Arguments) {
    $process = Start-Process -FilePath $php -ArgumentList $Arguments -WorkingDirectory $Directory -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDir "$Label.out.log") -RedirectStandardError (Join-Path $logDir "$Label.err.log") -PassThru
    $script:records += @{ Id=$process.Id; StartTicks=$process.StartTime.ToUniversalTime().Ticks.ToString(); Label=$Label }
    ConvertTo-Json -InputObject @($script:records) -Depth 4 | Set-Content -LiteralPath $statePath -Encoding UTF8
}
try {
    $index = 0
    foreach ($service in $ports.Keys) {
        $dir = Join-Path $root "backend/services/$service"
        if ($E2E) {
            $env:APP_ENV = 'local'
            $env:APP_CONFIG_CACHE = Join-Path $dir 'bootstrap/cache/servio-e2e-nonexistent-config.php'
            $env:DB_CONNECTION = 'mysql'
            $env:DB_DATABASE = (Get-Content (Join-Path $PSScriptRoot 'servio-e2e-schema.txt') -Raw).Trim()
            $env:DB_URL = ''
            $env:DB_HOST = '127.0.0.1'
            $env:DB_PORT = [string]$DbPort
            $env:DB_SOCKET = ''
            $env:DB_TABLE_PREFIX = $prefixes[$index]
        }
        $router = Join-Path $dir 'vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php'
        $opcacheArgs = @(
            '-d', 'zend_extension=opcache',
            '-d', 'opcache.enable=1',
            '-d', 'opcache.enable_cli=1',
            '-d', 'opcache.memory_consumption=128',
            '-d', 'opcache.max_accelerated_files=10000',
            '-d', 'opcache.validate_timestamps=1',
            '-d', 'opcache.revalidate_freq=2'
        )
        Start-ServioOwnedProcess $service (Join-Path $dir 'public') ($opcacheArgs + @('-S', "127.0.0.1:$($ports[$service])", ('"' + $router + '"')))
        if ($Workers -and $service -in @('identity-service','finance-service','order-barang-service','after-sales-service')) {
            Start-ServioOwnedProcess "$service-scheduler" $dir @('artisan','schedule:work')
        }
        if ($Workers -and $service -eq 'chat-service') {
            Start-ServioOwnedProcess 'chat-service-reverb' $dir @('artisan','reverb:start','--host=127.0.0.1','--port=8089')
        }
        $index++
    }
    $deadline = (Get-Date).AddSeconds(180)
    foreach ($service in $ports.Keys) {
        $ready = $false
        while ((Get-Date) -lt $deadline -and !$ready) {
            try { $response = Invoke-WebRequest "http://127.0.0.1:$($ports[$service])/up" -TimeoutSec 15 -UseBasicParsing; $ready = $response.StatusCode -eq 200 }
            catch { Start-Sleep -Milliseconds 500 }
        }
        if (!$ready) { throw "Health check failed: $service. See $logDir" }
    }
    "SERVIO $mode services ready. State: $statePath"
} catch {
    if (Test-Path -LiteralPath $statePath) { & (Join-Path $PSScriptRoot 'stop-servio-unified.ps1') @checkArgs }
    throw
} finally {
    foreach ($key in $keys) {
        if ([string]::IsNullOrEmpty($saved[$key])) {
            Remove-Item -LiteralPath "Env:$key" -ErrorAction SilentlyContinue
        } else {
            [Environment]::SetEnvironmentVariable($key, $saved[$key], 'Process')
        }
    }
}
