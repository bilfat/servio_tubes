<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Message extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'id',
        'conversation_id',
        'sender_id',
        'sender_entity_type',
        'client_msg_id',
        'type',
        'body',
        'media_url',
        'context_metadata',
        'reply_to_message_id',
        'reply_to_snapshot',
        'status',
        'read_at',
        'edited_at',
        'deleted_for_everyone_at',
        'deleted_for_user_ids',
    ];

    protected $casts = [
        'context_metadata' => 'array',
        'reply_to_snapshot' => 'array',
        'deleted_for_user_ids' => 'array',
        'read_at' => 'datetime',
        'edited_at' => 'datetime',
        'deleted_for_everyone_at' => 'datetime',
    ];

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }
}
