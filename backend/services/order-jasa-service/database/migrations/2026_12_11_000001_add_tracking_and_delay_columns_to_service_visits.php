<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('service_visits', function (Blueprint $table) {
            if (!Schema::hasColumn('service_visits', 'last_worker_lat')) {
                $table->decimal('last_worker_lat', 10, 7)->nullable()->after('visit_close_reason');
            }
            if (!Schema::hasColumn('service_visits', 'last_worker_lng')) {
                $table->decimal('last_worker_lng', 10, 7)->nullable()->after('last_worker_lat');
            }
            if (!Schema::hasColumn('service_visits', 'last_location_at')) {
                $table->timestamp('last_location_at')->nullable()->after('last_worker_lng');
            }
            if (!Schema::hasColumn('service_visits', 'eta_minutes')) {
                $table->integer('eta_minutes')->nullable()->after('last_location_at');
            }
            if (!Schema::hasColumn('service_visits', 'distance_km')) {
                $table->decimal('distance_km', 8, 2)->nullable()->after('eta_minutes');
            }
            if (!Schema::hasColumn('service_visits', 'delay_minutes')) {
                $table->integer('delay_minutes')->nullable()->after('distance_km');
            }
            if (!Schema::hasColumn('service_visits', 'delay_reason')) {
                $table->string('delay_reason', 500)->nullable()->after('delay_minutes');
            }
            if (!Schema::hasColumn('service_visits', 'delayed_at')) {
                $table->timestamp('delayed_at')->nullable()->after('delay_reason');
            }
        });
    }

    public function down(): void
    {
        Schema::table('service_visits', function (Blueprint $table) {
            $columns = [
                'last_worker_lat',
                'last_worker_lng',
                'last_location_at',
                'eta_minutes',
                'distance_km',
                'delay_minutes',
                'delay_reason',
                'delayed_at',
            ];
            $existing = array_values(array_filter($columns, fn (string $col) => Schema::hasColumn('service_visits', $col)));
            if (!empty($existing)) {
                $table->dropColumn($existing);
            }
        });
    }
};
