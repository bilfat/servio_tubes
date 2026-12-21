<?php
declare(strict_types=1);
require __DIR__.'/servio-db-guard.php';
$prefixes = [
    'identity-service' => 'id_', 'category-service' => 'cat_', 'product-service' => 'prod_',
    'service-service' => 'svc_', 'order-barang-service' => 'ob_', 'finance-service' => 'fin_',
    'order-jasa-service' => 'oj_', 'after-sales-service' => 'as_', 'chat-service' => 'chat_',
    'notification-service' => 'notif_',
];
$service = $argv[1] ?? '';
if (!isset($prefixes[$service])) { throw new RuntimeException('Unknown service.'); }
$path = dirname(__DIR__).'/backend/services/'.$service;
$e2e = in_array('--e2e', $argv, true);
$schema = $e2e ? trim(file_get_contents(__DIR__.'/servio-e2e-schema.txt')) : 'servio_db';
if ($e2e) {
    if (!preg_match('/^servio_e2e_20261218_[a-f0-9]{8}$/D', $schema)) {
        throw new RuntimeException('Invalid E2E schema.');
    }
    $databasePort = getenv('SERVIO_ISOLATED_DB_PORT') ?: '3306';
    if (!in_array($databasePort, ['3306', '3307'], true)) {
        throw new RuntimeException('Invalid isolated database port.');
    }
    foreach ([
        'APP_ENV' => 'local', 'APP_CONFIG_CACHE' => $path.'/bootstrap/cache/servio-e2e-nonexistent-config.php',
        'DB_CONNECTION' => 'mysql', 'DB_DATABASE' => $schema, 'DB_URL' => '',
        'DB_HOST' => '127.0.0.1', 'DB_PORT' => $databasePort, 'DB_SOCKET' => '',
        'DB_TABLE_PREFIX' => $prefixes[$service],
    ] as $key => $value) {
        putenv($key.'='.$value);
        $_ENV[$key] = $_SERVER[$key] = $value;
    }
}
require $path.'/vendor/autoload.php';
$app = require $path.'/bootstrap/app.php';
$app->bootstrapWith([
    Illuminate\Foundation\Bootstrap\LoadEnvironmentVariables::class,
    Illuminate\Foundation\Bootstrap\LoadConfiguration::class,
]);
$config = $app['config'];
if ($config->get('database.default') !== 'mysql') { throw new RuntimeException('Unexpected default connection.'); }
$connection = $config->get('database.connections.mysql', []);
assertServioDatabaseAllowed(['mysql' => $connection], [$schema]);
if (($connection['prefix'] ?? '') !== $prefixes[$service]) { throw new RuntimeException('Prefix mismatch.'); }
echo $service." config OK\n";
if (($argv[2] ?? '') === '--midtrans-probe') {
    if ($service !== 'finance-service'
        || $config->get('finance.payment_driver') !== 'midtrans'
        || $config->get('finance.midtrans.env') !== 'sandbox'
        || $config->get('finance.midtrans.base_url') !== 'https://api.sandbox.midtrans.com'
        || $config->get('finance.mock_payment_enabled')) {
        throw new RuntimeException('Unsafe payment configuration.');
    }
    $app->bootstrapWith([
        Illuminate\Foundation\Bootstrap\HandleExceptions::class,
        Illuminate\Foundation\Bootstrap\RegisterFacades::class,
        Illuminate\Foundation\Bootstrap\SetRequestForConsole::class,
        Illuminate\Foundation\Bootstrap\RegisterProviders::class,
        Illuminate\Foundation\Bootstrap\BootProviders::class,
    ]);
    $result = $app->make(App\Domain\Finance\Payments\MidtransCoreApiClient::class)->probeConnection();
    echo json_encode(['sandbox_probe' => $result['status'] ?? null, 'message' => $result['message'] ?? null])."\n";
}
