<?php
declare(strict_types=1);

use Illuminate\Database\Capsule\Manager as Capsule;
use Illuminate\Database\Migrations\DatabaseMigrationRepository;
use Illuminate\Database\Schema\Blueprint;

require __DIR__.'/servio-db-guard.php';
require __DIR__.'/../backend/services/identity-service/vendor/autoload.php';

$schema = trim(file_get_contents(__DIR__.'/servio-test-schema.txt'));
if (!preg_match('/^servio_unified_test_20261217_[a-f0-9]{8}$/D', $schema)) {
    throw new RuntimeException('Invalid test schema.');
}
$base = ['driver' => 'mysql', 'host' => '127.0.0.1', 'port' => 3306,
    'database' => $schema, 'username' => 'root', 'password' => '',
    'charset' => 'utf8mb4', 'collation' => 'utf8mb4_unicode_ci', 'prefix_indexes' => true];
assertServioDatabaseAllowed(['identity' => $base], [$schema]);
$db = new Capsule;
$db->addConnection($base + ['prefix' => 'id_'], 'identity');
$db->addConnection($base + ['prefix' => 'cat_'], 'category');
$db->setAsGlobal();
foreach (['identity' => 'id_', 'category' => 'cat_'] as $connection => $prefix) {
    $conn = $db->getConnection($connection);
    $builder = $conn->getSchemaBuilder();
    if ($builder->hasTable('users') || $builder->hasTable('children') || $builder->hasTable('migrations')) {
        throw new RuntimeException('Test tables already exist. Use a fresh test schema.');
    }
    $builder->create('users', function (Blueprint $table) { $table->id(); $table->string('name'); });
    $builder->create('children', function (Blueprint $table) {
        $table->id();
        $table->unsignedBigInteger('user_id');
        $table->foreign('user_id')->references('id')->on('users');
    });
    $conn->table('users')->insert(['id' => 1, 'name' => $prefix]);
    $conn->table('children')->insert(['user_id' => 1]);
    $repo = new DatabaseMigrationRepository($db->getDatabaseManager(), 'migrations');
    $repo->setSource($connection);
    $repo->createRepository();
    $repo->log('2026_12_17_test_'.$connection, 1);
    if ($conn->table('users')->value('name') !== $prefix || count($repo->getRan()) !== 1) {
        throw new RuntimeException('Prefix isolation failed.');
    }
}
foreach (['identity', 'category'] as $connection) {
    $builder = $db->getConnection($connection)->getSchemaBuilder();
    $builder->drop('children');
    $builder->drop('users');
    $builder->drop('migrations');
}
echo "Prefix, foreign keys and migration repositories passed.\n";
