<?php
declare(strict_types=1);

require __DIR__.'/servio-db-guard.php';
$root = dirname(__DIR__);
$service = $argv[1] ?? '';
$command = $argv[2] ?? '';
$prefixes = [
    'identity-service' => 'id_', 'category-service' => 'cat_', 'product-service' => 'prod_',
    'service-service' => 'svc_', 'order-barang-service' => 'ob_', 'finance-service' => 'fin_',
    'order-jasa-service' => 'oj_', 'after-sales-service' => 'as_', 'chat-service' => 'chat_',
    'notification-service' => 'notif_',
];
if (!isset($prefixes[$service]) || !in_array($command, ['migrate', 'migrate:status', 'db:seed', 'seed-masters'], true)
    || ($command === 'seed-masters' && $service !== 'category-service')) {
    throw new RuntimeException('Unsupported service or command.');
}
$schema = trim(file_get_contents(__DIR__.'/servio-test-schema.txt'));
if (!preg_match('/^servio_unified_test_20261217_[a-f0-9]{8}$/D', $schema)) {
    throw new RuntimeException('Invalid test schema.');
}
$servicePath = $root.'/backend/services/'.$service;
foreach ([
    'APP_ENV' => 'testing', 'APP_CONFIG_CACHE' => $servicePath.'/bootstrap/cache/servio-test-nonexistent-config.php',
    'DB_CONNECTION' => 'mysql', 'DB_DATABASE' => $schema, 'DB_URL' => '',
    'DB_HOST' => '127.0.0.1', 'DB_PORT' => '3306', 'DB_SOCKET' => '',
    'DB_TABLE_PREFIX' => $prefixes[$service],
] as $key => $value) {
    putenv($key.'='.$value);
    $_ENV[$key] = $_SERVER[$key] = $value;
}
require $servicePath.'/vendor/autoload.php';
$app = require $servicePath.'/bootstrap/app.php';
$app->bootstrapWith([
    Illuminate\Foundation\Bootstrap\LoadEnvironmentVariables::class,
    Illuminate\Foundation\Bootstrap\LoadConfiguration::class,
]);
$config = $app['config'];
$connections = $config->get('database.connections');
$active = $connections['mysql'] ?? [];
assertServioDatabaseAllowed(['mysql' => $active], [$schema]);
if (($active['prefix'] ?? '') !== $prefixes[$service]) {
    throw new RuntimeException('Prefix configuration not active.');
}
$config->set('database.connections', ['mysql' => $active]);
$config->set('database.default', 'mysql');
$app->bootstrapWith([
    Illuminate\Foundation\Bootstrap\HandleExceptions::class,
    Illuminate\Foundation\Bootstrap\RegisterFacades::class,
    Illuminate\Foundation\Bootstrap\SetRequestForConsole::class,
    Illuminate\Foundation\Bootstrap\RegisterProviders::class,
    Illuminate\Foundation\Bootstrap\BootProviders::class,
]);
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$args = $command === 'seed-masters'
    ? ['command' => 'db:seed', '--class' => 'CategoryMasterSeeder', '--force' => true]
    : ['command' => $command, '--force' => true];
$input = new Symfony\Component\Console\Input\ArrayInput($args);
$status = $kernel->handle($input, new Symfony\Component\Console\Output\ConsoleOutput);
$kernel->terminate($input, $status);
exit($status);
