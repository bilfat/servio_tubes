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
            $table->string('availability_status', 16)->default('AVAILABLE');
            $table->datetime('availability_updated_at')->nullable();
            $table->decimal('last_gps_lat', 10, 7)->nullable();
            $table->decimal('last_gps_lng', 10, 7)->nullable();
            $table->integer('last_gps_accuracy_m')->nullable();
            $table->string('last_gps_address')->nullable();
            $table->boolean('is_gps_tracking')->default(false);
            $table->datetime('last_gps_updated_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('memberships', function (Blueprint $table) {
            $table->dropColumn('availability_status');
            $table->dropColumn('availability_updated_at');
            $table->dropColumn('last_gps_lat');
            $table->dropColumn('last_gps_lng');
            $table->dropColumn('last_gps_accuracy_m');
            $table->dropColumn('last_gps_address');
            $table->dropColumn('is_gps_tracking');
            $table->dropColumn('last_gps_updated_at');
        });
    }
};