<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('payment_intents')) {
            return;
        }

        $driver = DB::getDriverName();
        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            $tableName = DB::getTablePrefix() . 'payment_intents';
            DB::statement("ALTER TABLE `{$tableName}` MODIFY COLUMN `method` VARCHAR(32) NOT NULL");
            return;
        }

        Schema::table('payment_intents', function (Blueprint $table) {
            $table->string('method', 32)->change();
        });
    }

    public function down(): void
    {
        // Safe non-destructive no-op
    }
};
