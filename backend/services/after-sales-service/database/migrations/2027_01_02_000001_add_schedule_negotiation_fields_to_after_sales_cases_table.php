<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('after_sales_cases', function (Blueprint $table) {
            $table->string('requested_schedule', 120)->nullable()->after('description');
            $table->string('agreed_schedule', 120)->nullable()->after('requested_schedule');
            $table->json('suggested_schedules')->nullable()->after('agreed_schedule');
            $table->string('schedule_status', 32)->nullable()->after('suggested_schedules');
            $table->text('schedule_revision_note')->nullable()->after('schedule_status');
        });
    }

    public function down(): void
    {
        Schema::table('after_sales_cases', function (Blueprint $table) {
            $table->dropColumn([
                'requested_schedule',
                'agreed_schedule',
                'suggested_schedules',
                'schedule_status',
                'schedule_revision_note',
            ]);
        });
    }
};
