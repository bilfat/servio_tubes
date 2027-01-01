<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payment_intents', function (Blueprint $table) {
            if (!Schema::hasColumn('payment_intents', 'provider_transaction_id')) {
                $table->string('provider_transaction_id', 100)->nullable()->index('pi_provider_tx_id_idx')->after('provider_reference');
            }
            if (!Schema::hasColumn('payment_intents', 'checkout_url')) {
                $table->text('checkout_url')->nullable()->after('provider_transaction_id');
            }
            if (!Schema::hasColumn('payment_intents', 'fee_bearer')) {
                $table->string('fee_bearer', 16)->nullable()->after('gateway_fee_idr');
            }
            if (!Schema::hasColumn('payment_intents', 'net_settlement_idr')) {
                $table->bigInteger('net_settlement_idr')->nullable()->after('fee_bearer');
            }
        });
    }

    public function down(): void
    {
        Schema::table('payment_intents', function (Blueprint $table) {
            $cols = array_filter([
                'provider_transaction_id',
                'checkout_url',
                'fee_bearer',
                'net_settlement_idr',
            ], fn (string $col) => Schema::hasColumn('payment_intents', $col));

            if (Schema::hasColumn('payment_intents', 'provider_transaction_id')) {
                $table->dropIndex('pi_provider_tx_id_idx');
            }
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
