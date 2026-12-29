<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\AfterSalesCase;
use App\Models\CaseResolution;
use App\Support\UnifiedTables;
use Illuminate\Database\MySqlConnection;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class ReplacementShipmentUnifiedTableTest extends TestCase
{
    private bool $createdTempReplacementTable = false;
    private ?\PDO $cleanupPdo = null;

    private function unprefixedConnection(): MySqlConnection
    {
        $default = DB::connection();
        return new MySqlConnection(
            $default->getPdo(),
            $default->getDatabaseName(),
            '',
            array_merge($default->getConfig(), ['prefix' => ''])
        );
    }

    protected function setUpTraits(): array
    {
        $conn = $this->unprefixedConnection();
        $schema = $conn->getSchemaBuilder();
        if (!$schema->hasTable('ob_order_replacements')) {
            $schema->create('ob_order_replacements', function (Blueprint $table) {
                $table->ulid('id')->primary();
                $table->string('case_id')->unique();
                $table->string('source_order_id')->index();
                $table->string('merchant_org_id')->index();
                $table->string('customer_id')->index();
                $table->json('items_json');
                $table->string('status', 32)->default('PREPARING');
                $table->string('waybill_number')->nullable();
                $table->string('courier_name')->nullable();
                $table->text('proof_of_delivery')->nullable();
                $table->timestamp('shipped_at')->nullable();
                $table->timestamp('delivered_at')->nullable();
                $table->timestamps();
            });
            $this->createdTempReplacementTable = true;
            $this->cleanupPdo = $conn->getPdo();
        }

        return parent::setUpTraits();
    }

    protected function tearDown(): void
    {
        $drop = $this->createdTempReplacementTable;
        $pdo = $this->cleanupPdo;
        $this->createdTempReplacementTable = false;
        $this->cleanupPdo = null;

        parent::tearDown();

        if ($drop && $pdo instanceof \PDO) {
            $pdo->exec('DROP TABLE IF EXISTS `ob_order_replacements`');
        }
    }

    public function test_ship_replacement_updates_ob_order_replacements_in_unified_database(): void
    {
        $case = AfterSalesCase::create([
            'case_type' => 'GOODS_RETURN',
            'customer_id' => 'cust-rep-ship-1',
            'owner_org_id' => 'org-merch-rep-1',
            'owner_org_type' => 'MERCHANT',
            'source_order_kind' => 'GOODS',
            'source_order_id' => (string) Str::uuid(),
            'initial_solution' => 'REPLACEMENT',
            'agreed_solution' => 'REPLACEMENT',
            'reason_code' => 'DEFECTIVE',
            'description' => 'Barang rusak perlu unit pengganti.',
            'main_status' => 'IN_RESOLUTION',
            'response_state' => 'RESPONDED',
            'version' => 1,
        ]);

        CaseResolution::create([
            'case_id' => $case->id,
            'solution_code' => 'REPLACEMENT',
            'status' => 'NOT_STARTED',
        ]);

        $replacementId = (string) Str::ulid();
        UnifiedTables::table('order_barang', 'order_replacements')->insert([
            'id' => $replacementId,
            'case_id' => $case->id,
            'source_order_id' => $case->source_order_id,
            'merchant_org_id' => 'org-merch-rep-1',
            'customer_id' => 'cust-rep-ship-1',
            'items_json' => json_encode([['sku' => 'SKU-1', 'qty' => 1]]),
            'status' => 'PREPARING',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $merchHeaders = $this->merchantHeaders('merch-rep-1', 'org-merch-rep-1');

        $resp = $this->postJson("/api/v1/after-sales/business/cases/{$case->id}/replacement-shipment", [
            'shipping_method' => 'KURIR_TOKO',
            'courier_name' => 'Kurir Toko Cepat',
            'tracking_number' => 'TRK-UNIFIED-001',
        ], $merchHeaders);

        $resp->assertStatus(200);

        $updated = UnifiedTables::table('order_barang', 'order_replacements')
            ->where('case_id', $case->id)
            ->first();

        $this->assertNotNull($updated);
        $this->assertSame('SHIPPED', $updated->status);
        $this->assertSame('Kurir Toko Cepat', $updated->courier_name);
        $this->assertSame('TRK-UNIFIED-001', $updated->waybill_number);
        $this->assertNotNull($updated->shipped_at);
    }
}
