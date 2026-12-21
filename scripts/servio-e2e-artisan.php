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
if (!isset($prefixes[$service]) || !in_array($command, ['migrate', 'migrate:status', 'db:seed', 'sandbox-smoke', 'seed-permissions', 'seed-catalog', 'seed-sandbox-policies'], true)
    || ($command === 'seed-catalog' && !in_array($service, ['category-service', 'service-service'], true))
    || ($command === 'seed-permissions' && $service !== 'identity-service')
    || ($command === 'seed-sandbox-policies' && $service !== 'finance-service')) {
    throw new RuntimeException('Unsupported service or command.');
}
$schema = trim(file_get_contents(__DIR__.'/servio-e2e-schema.txt'));
if (!preg_match('/^servio_e2e_20261218_[a-f0-9]{8}$/D', $schema)) {
    throw new RuntimeException('Invalid test schema.');
}
$databasePort = getenv('SERVIO_ISOLATED_DB_PORT') ?: '3306';
if (!in_array($databasePort, ['3306', '3307'], true)) {
    throw new RuntimeException('Invalid isolated database port.');
}
$servicePath = $root.'/backend/services/'.$service;
foreach ([
    'APP_ENV' => 'local', 'APP_CONFIG_CACHE' => $servicePath.'/bootstrap/cache/servio-e2e-nonexistent-config.php',
    'DB_CONNECTION' => 'mysql', 'DB_DATABASE' => $schema, 'DB_URL' => '',
    'DB_HOST' => '127.0.0.1', 'DB_PORT' => $databasePort, 'DB_SOCKET' => '',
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
if ($command === 'sandbox-smoke') {
    if ($service !== 'finance-service' || ($argv[3] ?? '') !== '--confirm-sandbox') {
        throw new RuntimeException('Explicit sandbox confirmation required.');
    }
    require __DIR__.'/servio-sandbox-smoke.php';
    exit;
}
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$args = match ($command) {
    'seed-catalog' => ['command' => 'db:seed', '--force' => true],
    'seed-permissions' => ['command' => 'db:seed', '--class' => 'DomainPermissionsSeeder', '--force' => true],
    'seed-sandbox-policies' => ['command' => 'db:seed', '--class' => 'LocalSandboxFeePolicySeeder', '--force' => true],
    default => ['command' => $command, '--force' => true],
};
$input = new Symfony\Component\Console\Input\ArrayInput($args);
$status = $kernel->handle($input, new Symfony\Component\Console\Output\ConsoleOutput);
$kernel->terminate($input, $status);
exit($status);
