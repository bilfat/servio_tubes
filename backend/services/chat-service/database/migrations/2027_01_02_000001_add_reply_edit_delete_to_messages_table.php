<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('messages', function (Blueprint $table) {
            if (!Schema::hasColumn('messages', 'reply_to_message_id')) {
                $table->uuid('reply_to_message_id')->nullable()->after('context_metadata');
                $table->index('reply_to_message_id');
            }
            if (!Schema::hasColumn('messages', 'reply_to_snapshot')) {
                $table->json('reply_to_snapshot')->nullable()->after('reply_to_message_id');
            }
            if (!Schema::hasColumn('messages', 'edited_at')) {
                $table->timestamp('edited_at')->nullable()->after('read_at');
            }
            if (!Schema::hasColumn('messages', 'deleted_for_everyone_at')) {
                $table->timestamp('deleted_for_everyone_at')->nullable()->after('edited_at');
            }
            if (!Schema::hasColumn('messages', 'deleted_for_user_ids')) {
                $table->json('deleted_for_user_ids')->nullable()->after('deleted_for_everyone_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('messages', function (Blueprint $table) {
            if (Schema::hasColumn('messages', 'reply_to_message_id')) {
                $table->dropIndex(['reply_to_message_id']);
                $table->dropColumn('reply_to_message_id');
            }
            $dropCols = [];
            foreach (['reply_to_snapshot', 'edited_at', 'deleted_for_everyone_at', 'deleted_for_user_ids'] as $col) {
                if (Schema::hasColumn('messages', $col)) {
                    $dropCols[] = $col;
                }
            }
            if (!empty($dropCols)) {
                $table->dropColumn($dropCols);
            }
        });
    }
};
