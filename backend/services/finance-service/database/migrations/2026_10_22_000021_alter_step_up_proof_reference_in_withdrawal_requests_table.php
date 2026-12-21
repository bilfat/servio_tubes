<?php
declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (Schema::hasTable('withdrawal_requests') && Schema::hasColumn('withdrawal_requests', 'step_up_proof_reference')) {
            $table = DB::getTablePrefix().'withdrawal_requests';
            DB::statement("ALTER TABLE `{$table}` MODIFY `step_up_proof_reference` VARCHAR(512) NULL");
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('withdrawal_requests') && Schema::hasColumn('withdrawal_requests', 'step_up_proof_reference')) {
            $table = DB::getTablePrefix().'withdrawal_requests';
            DB::statement("ALTER TABLE `{$table}` MODIFY `step_up_proof_reference` VARCHAR(100) NULL");
        }
    }
};
