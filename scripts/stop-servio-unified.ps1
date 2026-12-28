param([switch]$E2E)
$ErrorActionPreference = 'Stop'
$mode = if ($E2E) { 'e2e' } else { 'unified' }
$statePath = Join-Path $PSScriptRoot "../scratch/servio-$mode-processes.json"
if (!(Test-Path -LiteralPath $statePath)) { throw "No owned process state: $statePath" }
$parsed = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
$records = if ($parsed -is [System.Array]) { $parsed } elseif ($null -ne $parsed) { @($parsed) } else { @() }
$remaining = @()
foreach ($record in $records) {
    $process = Get-Process -Id $record.Id -ErrorAction SilentlyContinue
    if (!$process) { continue }
    if ($process.StartTime.ToUniversalTime().Ticks.ToString() -ne $record.StartTicks -or $process.ProcessName -ne 'php') {
        Write-Warning "Process identity changed for PID $($record.Id); skipped."
        $remaining += $record
        continue
    }
    # Scheduler processes can have children. Only terminate a verified owned tree.
    & taskkill.exe /PID $record.Id /T /F | Out-Null
    if ($LASTEXITCODE -ne 0) { $remaining += $record; Write-Warning "Could not stop PID $($record.Id)" }
}
if ($remaining.Count) {
    ConvertTo-Json -InputObject @($remaining) -Depth 4 | Set-Content -LiteralPath $statePath -Encoding UTF8
    throw 'Some owned processes could not be stopped.'
}
Remove-Item -LiteralPath $statePath
