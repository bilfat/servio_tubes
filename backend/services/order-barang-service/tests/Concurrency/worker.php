<?php

declare(strict_types=1);

$testSchema = getenv('SERVIO_UNIFIED_TEST_SCHEMA') ?: (getenv('DB_DATABASE') ?: '');
if (!preg_match('/^servio_unified_test_20261217_[a-f0-9]{8}$/D', $testSchema)) {
    fwrite(STDERR, "FATAL: SERVIO_UNIFIED_TEST_SCHEMA must be set to isolated test schema, got '{$testSchema}'\n");
    exit(1);
}
$prefix = getenv('DB_TABLE_PREFIX') ?: 'ob_';
putenv('APP_ENV=testing');
putenv("DB_DATABASE={$testSchema}");
putenv("SERVIO_UNIFIED_TEST_SCHEMA={$testSchema}");
putenv("DB_TABLE_PREFIX={$prefix}");
$_ENV['APP_ENV'] = 'testing';
$_ENV['DB_DATABASE'] = $testSchema;
$_ENV['SERVIO_UNIFIED_TEST_SCHEMA'] = $testSchema;
$_ENV['DB_TABLE_PREFIX'] = $prefix;

// Worker script for two-process concurrency test
require __DIR__ . '/../../vendor/autoload.php';

$app = require_once __DIR__ . '/../../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

// Verify test db safety
$db = Illuminate\Support\Facades\DB::connection()->getDatabaseName();
if ($db !== $testSchema) {
    fwrite(STDERR, "FATAL: Worker running on non-test db: {$db}\n");
    exit(1);
}

$workerId = $argv[1] ?? 'worker_unknown';
$dispatcher = $app->make(App\Domain\Integration\OutboxDispatcherService::class);

$claimed = $dispatcher->claimEligibleEvents($workerId, 10, 60);

$claimedIds = $claimed->pluck('id')->toArray();
echo json_encode([
    'worker' => $workerId,
    'claimed_count' => count($claimedIds),
    'claimed_ids' => $claimedIds,
]) . PHP_EOL;

exit(0);
