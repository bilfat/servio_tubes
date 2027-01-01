<?php

declare(strict_types=1);

namespace App\Events;

use App\Models\Message;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class MessageUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public Message $message;

    /** @var string[] */
    public array $recipientUserIds;

    public function __construct(Message $message, array $recipientUserIds = [])
    {
        $this->message = $message;
        $this->recipientUserIds = array_values(array_unique(array_filter(array_map('strval', $recipientUserIds))));
    }

    public function broadcastOn(): array
    {
        $channels = [
            new Channel('chat.' . $this->message->conversation_id),
        ];

        foreach ($this->recipientUserIds as $userId) {
            $channels[] = new Channel('chat.user.' . $userId);
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'message.updated';
    }

    public function broadcastWith(): array
    {
        return [
            'id' => $this->message->id,
            'client_msg_id' => $this->message->client_msg_id,
            'conversation_id' => $this->message->conversation_id,
            'sender_id' => $this->message->sender_id,
            'body' => $this->message->body,
            'edited_at' => $this->message->edited_at?->toIso8601String(),
            'updated_at' => now()->toIso8601String(),
        ];
    }
}
