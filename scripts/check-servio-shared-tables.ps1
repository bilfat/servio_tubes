$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$prefixes = @{
    identity='id_'; category='cat_'; product='prod_'; service='svc_'
    order_barang='ob_'; order_jasa='oj_'; finance='fin_'; after_sales='as_'
    chat='chat_'; notification='notif_'
}
$tables = @()
foreach ($service in Get-ChildItem (Join-Path $root 'backend/services') -Directory) {
    foreach ($file in Get-ChildItem (Join-Path $service.FullName 'app') -Recurse -Filter '*.php') {
        $content = Get-Content -LiteralPath $file.FullName -Raw
        if ($content -match "servio_[a-z_]+_db\.[a-z_]+") { throw "Legacy database reference: $($file.FullName)" }
        foreach ($match in [regex]::Matches($content, "UnifiedTables::table\('([a-z_]+)', '([a-z_]+)")) {
            $owner = $match.Groups[1].Value
            if (!$prefixes.ContainsKey($owner)) { throw "Unknown table owner: $owner" }
            $tables += $prefixes[$owner] + $match.Groups[2].Value
        }
    }
}
$tables = @($tables | Sort-Object -Unique)
$actual = @(& 'C:\xampp\mysql\bin\mysql.exe' --no-defaults --host=127.0.0.1 --port=3306 --user=root --batch --skip-column-names servio_db --execute='SHOW TABLES')
if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect servio_db' }
$missing = @($tables | Where-Object { $_ -notin $actual })
if ($missing.Count) { throw "Missing tables: $($missing -join ', ')" }
"Unified cross-service references OK ($($tables.Count) tables)."
