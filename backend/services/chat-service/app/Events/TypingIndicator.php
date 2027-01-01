<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class TypingIndicator implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public string $conversationId;
    public string $userId;
    public bool $isTyping;

    /** @var string[] */
    public array $recipientUserIds;

    public function __construct(
        string $conversationId,
        string $userId,
        bool $isTyping,
        array $recipientUserIds = []
    ) {
        $this->conversationId = $conversationId;
        $this->userId = $userId;
        $this->isTyping = $isTyping;
        $this->recipientUserIds = array_values(array_unique(array_filter(array_map('strval', $recipientUserIds))));
    }

    public function broadcastOn(): array
    {
        $channels = [
            new Channel('chat.' . $this->conversationId),
        ];

        foreach ($this->recipientUserIds as $uid) {
            $channels[] = new Channel('chat.user.' . $uid);
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'message.typing';
    }

    public function broadcastWith(): array
    {
        return [
            'conversation_id' => $this->conversationId,
            'user_id' => $this->userId,
            'is_typing' => $this->isTyping,
            'timestamp' => now()->toIso8601String(),
        ];
    }
}
