<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('worker_check_ins', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->string('organization_id', 36)->index();
            $table->string('membership_id', 36)->index();
            $table->string('worker_user_id', 36)->index();
            $table->date('work_date');
            $table->timestamp('checked_in_at');
            $table->string('expected_time', 5);
            $table->integer('grace_minutes');
            $table->string('status', 16);
            $table->integer('late_minutes')->default(0);
            $table->decimal('latitude', 10, 7);
            $table->decimal('longitude', 10, 7);
            $table->integer('accuracy_m')->nullable();
            $table->string('location_label', 255)->nullable();
            $table->string('notes', 500)->nullable();
            $table->timestamps();

            $table->unique(['worker_user_id', 'work_date']);
            $table->index(['organization_id', 'work_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('worker_check_ins');
    }
};
