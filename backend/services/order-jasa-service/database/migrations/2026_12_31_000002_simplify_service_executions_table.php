<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('service_executions')) {
            return;
        }

        Schema::table('service_executions', function (Blueprint $table) {
            if (!Schema::hasColumn('service_executions', 'notes')) {
                $table->text('notes')->nullable()->after('summary');
            }
        });

        Schema::table('service_executions', function (Blueprint $table) {
            $dropCols = [];
            if (Schema::hasColumn('service_executions', 'test_result')) {
                $dropCols[] = 'test_result';
            }
            if (Schema::hasColumn('service_executions', 'actual_part_usage_json')) {
                $dropCols[] = 'actual_part_usage_json';
            }
            if (!empty($dropCols)) {
                $table->dropColumn($dropCols);
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('service_executions')) {
            return;
        }

        Schema::table('service_executions', function (Blueprint $table) {
            if (!Schema::hasColumn('service_executions', 'test_result')) {
                $table->text('test_result')->nullable()->after('summary');
            }
            if (!Schema::hasColumn('service_executions', 'actual_part_usage_json')) {
                $table->json('actual_part_usage_json')->nullable()->after('test_result');
            }
        });

        Schema::table('service_executions', function (Blueprint $table) {
            if (Schema::hasColumn('service_executions', 'notes')) {
                $table->dropColumn('notes');
            }
        });
    }
};
