<?php
require __DIR__.'/../servio-db-guard.php';
$valid = ['mysql' => ['driver' => 'mysql', 'host' => '127.0.0.1', 'database' => 'servio_unified_test_20261217', 'url' => null]];
assertServioDatabaseAllowed($valid, ['servio_unified_test_20261217']);
foreach ([
    ['database' => 'servio_identity_db'],
    ['url' => 'mysql://localhost/servio_identity_db'],
    ['database' => ''],
    ['host' => 'remote.example'],
] as $change) {
    $bad = $valid;
    $bad['mysql'] = array_merge($bad['mysql'], $change);
    try {
        assertServioDatabaseAllowed($bad, ['servio_unified_test_20261217']);
    } catch (RuntimeException $e) {
        continue;
    }
    throw new RuntimeException('Unsafe connection accepted');
}
echo "Guard tests passed.\n";
