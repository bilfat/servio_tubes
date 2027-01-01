<?php
declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (Schema::hasTable('withdrawal_requests') && Schema::hasColumn('withdrawal_requests', 'step_up_proof_reference')) {
            if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
                $table = DB::getTablePrefix().'withdrawal_requests';
                DB::statement("ALTER TABLE `{$table}` MODIFY `step_up_proof_reference` VARCHAR(512) NULL");
                return;
            }

            Schema::table('withdrawal_requests', function (Blueprint $table) {
                $table->string('step_up_proof_reference', 512)->nullable()->change();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('withdrawal_requests') && Schema::hasColumn('withdrawal_requests', 'step_up_proof_reference')) {
            if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
                $table = DB::getTablePrefix().'withdrawal_requests';
                DB::statement("ALTER TABLE `{$table}` MODIFY `step_up_proof_reference` VARCHAR(100) NULL");
                return;
            }

            Schema::table('withdrawal_requests', function (Blueprint $table) {
                $table->string('step_up_proof_reference', 100)->nullable()->change();
            });
        }
    }
};
