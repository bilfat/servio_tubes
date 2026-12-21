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
if (!isset($prefixes[$service]) || !in_array($command, ['migrate', 'migrate:status', 'db:seed', 'seed-permissions', 'seed-sandbox-policies', 'seed-catalog'], true)
    || ($command === 'seed-catalog' && !in_array($service, ['category-service', 'service-service'], true))
    || ($command === 'seed-sandbox-policies' && $service !== 'finance-service')
    || ($command === 'seed-permissions' && $service !== 'identity-service')
    || ($command === 'db:seed' && !in_array($service, ['identity-service', 'category-service'], true))) {
    throw new RuntimeException('Unsupported command.');
}
$servicePath = $root.'/backend/services/'.$service;
foreach ([
    'APP_ENV' => 'local', 'APP_CONFIG_CACHE' => $servicePath.'/bootstrap/cache/servio-unified-nonexistent-config.php',
    'DB_CONNECTION' => 'mysql', 'DB_DATABASE' => 'servio_db', 'DB_URL' => '',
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
$active = $config->get('database.connections.mysql', []);
assertServioDatabaseAllowed(['mysql' => $active], ['servio_db']);
if (($active['prefix'] ?? '') !== $prefixes[$service]) {
    throw new RuntimeException('Prefix mismatch.');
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
$args = ['command' => $command];
if ($command === 'seed-permissions') { $args = ['command' => 'db:seed', '--class' => 'DomainPermissionsSeeder']; }
if ($command === 'seed-sandbox-policies') { $args = ['command' => 'db:seed', '--class' => 'LocalSandboxFeePolicySeeder']; }
if ($command === 'seed-catalog') { $args = ['command' => 'db:seed']; }
if ($command !== 'migrate:status') { $args['--force'] = true; }
$input = new Symfony\Component\Console\Input\ArrayInput($args);
$status = $kernel->handle($input, new Symfony\Component\Console\Output\ConsoleOutput);
$kernel->terminate($input, $status);
exit($status);
