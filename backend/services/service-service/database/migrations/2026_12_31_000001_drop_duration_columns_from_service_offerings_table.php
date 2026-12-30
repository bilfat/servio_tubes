<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('service_offerings')) {
            return;
        }

        $columnsToDrop = array_values(array_filter(
            ['duration_min', 'duration_max', 'duration_unit'],
            fn (string $column): bool => Schema::hasColumn('service_offerings', $column)
        ));

        if ($columnsToDrop !== []) {
            Schema::table('service_offerings', function (Blueprint $table) use ($columnsToDrop) {
                $table->dropColumn($columnsToDrop);
            });
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('service_offerings')) {
            return;
        }

        Schema::table('service_offerings', function (Blueprint $table) {
            if (! Schema::hasColumn('service_offerings', 'duration_min')) {
                $table->unsignedInteger('duration_min')->nullable()->after('survey_fee_idr');
            }
            if (! Schema::hasColumn('service_offerings', 'duration_max')) {
                $table->unsignedInteger('duration_max')->nullable()->after('duration_min');
            }
            if (! Schema::hasColumn('service_offerings', 'duration_unit')) {
                $table->string('duration_unit', 12)->nullable()->after('duration_max');
            }
        });
    }
};
