<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('memberships', function (Blueprint $table) {
            if (!Schema::hasColumn('memberships', 'availability_status')) {
                $table->string('availability_status', 24)->default('AVAILABLE')->after('status');
            }
            if (!Schema::hasColumn('memberships', 'availability_updated_at')) {
                $table->timestamp('availability_updated_at')->nullable()->after('availability_status');
            }
            if (!Schema::hasColumn('memberships', 'is_gps_tracking')) {
                $table->boolean('is_gps_tracking')->default(false)->after('availability_updated_at');
            }
            if (!Schema::hasColumn('memberships', 'last_gps_lat')) {
                $table->decimal('last_gps_lat', 10, 7)->nullable()->after('is_gps_tracking');
            }
            if (!Schema::hasColumn('memberships', 'last_gps_lng')) {
                $table->decimal('last_gps_lng', 10, 7)->nullable()->after('last_gps_lat');
            }
            if (!Schema::hasColumn('memberships', 'last_gps_accuracy_m')) {
                $table->integer('last_gps_accuracy_m')->nullable()->after('last_gps_lng');
            }
            if (!Schema::hasColumn('memberships', 'last_gps_address')) {
                $table->string('last_gps_address', 255)->nullable()->after('last_gps_accuracy_m');
            }
            if (!Schema::hasColumn('memberships', 'last_gps_updated_at')) {
                $table->timestamp('last_gps_updated_at')->nullable()->after('last_gps_address');
            }
        });

        Schema::table('organization_profiles', function (Blueprint $table) {
            if (!Schema::hasColumn('organization_profiles', 'worker_checkin_time')) {
                $table->string('worker_checkin_time', 5)->default('08:30')->after('competencies_json');
            }
            if (!Schema::hasColumn('organization_profiles', 'worker_checkin_grace_minutes')) {
                $table->integer('worker_checkin_grace_minutes')->default(15)->after('worker_checkin_time');
            }
            if (!Schema::hasColumn('organization_profiles', 'worker_checkin_timezone')) {
                $table->string('worker_checkin_timezone', 64)->default('Asia/Jakarta')->after('worker_checkin_grace_minutes');
            }
        });
    }

    public function down(): void
    {
        Schema::table('organization_profiles', function (Blueprint $table) {
            $cols = array_filter([
                Schema::hasColumn('organization_profiles', 'worker_checkin_time') ? 'worker_checkin_time' : null,
                Schema::hasColumn('organization_profiles', 'worker_checkin_grace_minutes') ? 'worker_checkin_grace_minutes' : null,
                Schema::hasColumn('organization_profiles', 'worker_checkin_timezone') ? 'worker_checkin_timezone' : null,
            ]);
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('memberships', function (Blueprint $table) {
            $cols = array_filter([
                Schema::hasColumn('memberships', 'availability_status') ? 'availability_status' : null,
                Schema::hasColumn('memberships', 'availability_updated_at') ? 'availability_updated_at' : null,
                Schema::hasColumn('memberships', 'is_gps_tracking') ? 'is_gps_tracking' : null,
                Schema::hasColumn('memberships', 'last_gps_lat') ? 'last_gps_lat' : null,
                Schema::hasColumn('memberships', 'last_gps_lng') ? 'last_gps_lng' : null,
                Schema::hasColumn('memberships', 'last_gps_accuracy_m') ? 'last_gps_accuracy_m' : null,
                Schema::hasColumn('memberships', 'last_gps_address') ? 'last_gps_address' : null,
                Schema::hasColumn('memberships', 'last_gps_updated_at') ? 'last_gps_updated_at' : null,
            ]);
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });
    }
};
