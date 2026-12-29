param([string[]]$Services = @('identity','category','product','service','order-barang','finance','order-jasa','after-sales','chat','notification'), [switch]$Payments, [switch]$Lifecycle, [switch]$Suite)
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$schema=(Get-Content (Join-Path $PSScriptRoot 'servio-test-schema.txt') -Raw).Trim()
if($schema -notmatch '^servio_unified_test_20261217_[a-f0-9]{8}$'){throw 'Invalid schema'}
if($schema -ne 'servio_unified_test_20261217_9af5ccb1' -or
   $Services.Count -ne 1 -or $env:SERVIO_ISOLATED_TEST_SERVICE -ne $Services[0]){
    throw 'Use test-servio-isolated.ps1; direct shared-schema testing is disabled.'
}
$cases=@{
    identity=@('id_','AuthenticationSessionFeatureTest.php')
    category=@('cat_','CategoryCrudFeatureTest.php')
    product=@('prod_','ProductVariantAndStockFeatureTest.php')
    service=@('svc_','ServiceCatalogTest.php')
    'order-barang'=@('ob_','CartAndCheckoutTest.php')
    finance=@('fin_','MidtransCoreApiIntegrationTest.php')
    'order-jasa'=@('oj_','HealthAndEnvelopeTest.php')
    'after-sales'=@('as_','CaseSubmissionAndValidationTest.php')
    chat=@('chat_','BearerAuthIntrospectionTest.php')
    notification=@('notif_','InternalNotificationIngestTest.php')
}
if($Payments){
    $cases['finance']=@('fin_','Feature/MidtransCoreApiIntegrationTest.php','Feature/MidtransWebhookLifecycleTest.php','Feature/PaymentIntentAndVerificationTest.php','Feature/InternalCheckoutPricingTest.php')
    $cases['order-barang']=@('ob_','Feature/CompletionAndFinanceIntegrationTest.php','Feature/CartAndCheckoutTest.php')
    $cases['order-jasa']=@('oj_','Feature/FinanceIntegrationAndDeduplicationTest.php','Feature/OrderJasaEndToEndLifecycleTest.php')
}
if($Lifecycle){$cases['order-jasa']=@('oj_','Feature/OrderJasaEndToEndLifecycleTest.php')}
$failed=0
foreach($service in $Services){
    if(!$cases.ContainsKey($service)){throw 'Unknown service'}
    $dir=Join-Path $root "backend/services/$service-service"
    $tmp=Join-Path $dir '.servio-phpunit.xml'
    if(Test-Path $tmp){throw 'Temporary configuration already exists'}
    [xml]$xml=Get-Content (Join-Path $dir 'phpunit.xml') -Raw
    $php=$xml.phpunit.php
    $values=@{DB_DATABASE=$schema; DB_CONNECTION='mysql'; DB_HOST='127.0.0.1'; DB_PORT='3306'; DB_URL=''; DB_SOCKET=''; DB_USERNAME='root'; DB_PASSWORD=''; DB_TABLE_PREFIX=$cases[$service][0]; SERVIO_UNIFIED_TEST_SCHEMA=$schema; APP_CONFIG_CACHE=(Join-Path $dir 'bootstrap/cache/servio-test-nonexistent-config.php')}
    foreach($key in $values.Keys){
        $node=$php.SelectSingleNode("env[@name='$key']")
        if(!$node){$node=$xml.CreateElement('env'); $node.SetAttribute('name',$key); $php.AppendChild($node) | Out-Null}
        $node.SetAttribute('value',[string]$values[$key]); $node.SetAttribute('force','true')
    }
    if($Suite){
        $suiteNode=$xml.SelectSingleNode('/phpunit/testsuites')
        $suiteNode.RemoveAll()
        $suiteElement=$xml.CreateElement('testsuite')
        $suiteElement.SetAttribute('name','isolated-reviewed')
        $suiteNode.AppendChild($suiteElement) | Out-Null
        $excluded=@()
        foreach($file in Get-ChildItem (Join-Path $dir 'tests') -Recurse -Filter '*Test.php'){
            $contents=Get-Content -LiteralPath $file.FullName -Raw
            if($file.Name -match 'Live.*(Integration|E2E)|Real.*(Integration|E2E|Concurrency)|TrueParallel|Concurrency' -or
                $contents -match 'servio_[a-z_]+_db|new\s+\\?PDO|DB::connection\(|FORCE_REAL_MICROSERVICES|LIVE_INTERNAL|DROP\s+DATABASE|migrate:fresh'){
                $excluded += $file.FullName
                continue
            }
            $node=$xml.CreateElement('file')
            $node.InnerText=$file.FullName
            $suiteElement.AppendChild($node) | Out-Null
        }
        [System.IO.File]::WriteAllLines((Join-Path $root "scratch/unified-logs/$service-suite-excluded.txt"), [string[]]$excluded, [System.Text.UTF8Encoding]::new($false))
        $phpenv=@{APP_ENV='testing'; MAIL_MAILER='array'; BREVO_API_KEY=''; FINANCE_PAYMENT_DRIVER='mock'; FINANCE_MOCK_PAYMENT_ENABLED='true'}
        foreach($key in $phpenv.Keys){
            $node=$php.SelectSingleNode("env[@name='$key']")
            if(!$node){$node=$xml.CreateElement('env'); $node.SetAttribute('name',$key); $php.AppendChild($node) | Out-Null}
            $node.SetAttribute('value',[string]$phpenv[$key]); $node.SetAttribute('force','true')
        }
    }
    $xml.Save($tmp)
    Push-Location $dir
    try {
        $targets=@($cases[$service] | Select-Object -Skip 1 | ForEach-Object { if($_ -like 'Feature/*'){"tests/$_"}else{"tests/Feature/$_"} })
        if($Suite){
            & php vendor/bin/phpunit --configuration .servio-phpunit.xml *> (Join-Path $root "scratch/unified-logs/$service-suite.log")
            $code=$LASTEXITCODE
        } elseif($Payments -or $Lifecycle){
            $failedTargets=0
            foreach($target in $targets){
                $log=Join-Path $root ("scratch/unified-logs/"+$service+'-payment-'+[IO.Path]::GetFileNameWithoutExtension($target)+'.log')
                & php vendor/bin/phpunit --configuration .servio-phpunit.xml $target *> $log
                if($LASTEXITCODE -ne 0){$failedTargets++; Get-Content $log -Tail 12}
            }
            $code=if($failedTargets){1}else{0}
        } else {
            & php vendor/bin/phpunit --configuration .servio-phpunit.xml $targets *> (Join-Path $root "scratch/unified-logs/$service-tests.log")
            $code=$LASTEXITCODE
        }
    } finally {Pop-Location; Remove-Item -LiteralPath $tmp}
    "$service tests exit=$code"
    if($code -ne 0){$failed++; if($Suite){Get-Content (Join-Path $root "scratch/unified-logs/$service-suite.log") -Tail 12} elseif(!($Payments -or $Lifecycle)){Get-Content (Join-Path $root "scratch/unified-logs/$service-tests.log") -Tail 9}}
}
if($failed -gt 0){exit 1}
