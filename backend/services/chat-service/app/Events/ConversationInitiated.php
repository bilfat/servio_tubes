<?php

declare(strict_types=1);

namespace App\Events;

use App\Models\Conversation;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class ConversationInitiated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public Conversation $conversation;

    /** @var string[] */
    public array $recipientUserIds;

    public function __construct(Conversation $conversation, array $recipientUserIds = [])
    {
        $this->conversation = $conversation;
        $this->recipientUserIds = array_values(array_unique(array_filter(array_map('strval', $recipientUserIds))));
    }

    public function broadcastOn(): array
    {
        return array_map(
            fn (string $userId) => new Channel('chat.user.' . $userId),
            $this->recipientUserIds
        );
    }

    public function broadcastAs(): string
    {
        return 'conversation.initiated';
    }

    public function broadcastWith(): array
    {
        return [
            'conversation_id' => (string) $this->conversation->id,
            'type' => $this->conversation->type,
            'updated_at' => $this->conversation->updated_at?->toIso8601String() ?? now()->toIso8601String(),
        ];
    }
}
