<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('media_blobs')) {
            Schema::create('media_blobs', function (Blueprint $table) {
                $table->string('storage_key', 255)->primary();
                $table->string('mime_type', 128)->default('application/octet-stream');
                $table->unsignedBigInteger('size_bytes')->default(0);
                $table->longText('content_base64');
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('media_blobs');
    }
};
