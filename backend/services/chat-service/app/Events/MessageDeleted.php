<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class MessageDeleted implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public string $conversationId;
    public string $messageId;
    public string $scope;
    public string $deletedAt;

    /** @var string[] */
    public array $recipientUserIds;

    public function __construct(
        string $conversationId,
        string $messageId,
        string $scope,
        string $deletedAt,
        array $recipientUserIds = []
    ) {
        $this->conversationId = $conversationId;
        $this->messageId = $messageId;
        $this->scope = $scope;
        $this->deletedAt = $deletedAt;
        $this->recipientUserIds = array_values(array_unique(array_filter(array_map('strval', $recipientUserIds))));
    }

    public function broadcastOn(): array
    {
        $channels = [
            new Channel('chat.' . $this->conversationId),
        ];

        foreach ($this->recipientUserIds as $userId) {
            $channels[] = new Channel('chat.user.' . $userId);
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'message.deleted';
    }

    public function broadcastWith(): array
    {
        return [
            'conversation_id' => $this->conversationId,
            'id' => $this->messageId,
            'message_id' => $this->messageId,
            'scope' => $this->scope,
            'is_deleted_for_everyone' => $this->scope === 'everyone',
            'deleted_for_everyone_at' => $this->scope === 'everyone' ? $this->deletedAt : null,
        ];
    }
}
