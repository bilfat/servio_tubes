<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $table = DB::getTablePrefix().'execution_evidence';
        DB::statement("ALTER TABLE `{$table}` MODIFY media_reference LONGTEXT NOT NULL");
    }

    public function down(): void
    {
        $table = DB::getTablePrefix().'execution_evidence';
        DB::statement("ALTER TABLE `{$table}` MODIFY media_reference VARCHAR(255) NOT NULL");
    }
};
