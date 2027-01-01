<?php

namespace App\Events;

use App\Models\Message;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class MessageSent implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public Message $message;

    /** @var string[] */
    public array $recipientUserIds;

    /**
     * Create a new event instance.
     */
    public function __construct(Message $message, array $recipientUserIds = [])
    {
        $this->message = $message;
        $this->recipientUserIds = array_values(array_unique(array_filter(array_map('strval', $recipientUserIds))));
    }

    /**
     * Get the channels the event should broadcast on.
     * Broadcasts to the active conversation channel AND each recipient's user inbox channel
     * so accounts sitting on their inbox or another room receive incoming messages immediately.
     */
    public function broadcastOn(): array
    {
        $channels = [
            new Channel('chat.' . $this->message->conversation_id),
        ];

        $recipients = $this->recipientUserIds;
        if (empty($recipients) && $this->message->conversation) {
            $recipients = $this->message->conversation->participants()
                ->where('user_id', '!=', (string) $this->message->sender_id)
                ->pluck('user_id')
                ->map(fn ($id) => (string) $id)
                ->all();
        }

        foreach (array_unique(array_filter($recipients)) as $recipientId) {
            $channels[] = new Channel('chat.user.' . $recipientId);
        }

        return $channels;
    }

    /**
     * Broadcast as custom event name.
     */
    public function broadcastAs(): string
    {
        return 'message.new';
    }

    /**
     * Payload for the event.
     */
    public function broadcastWith(): array
    {
        return [
            'id' => $this->message->id,
            'client_msg_id' => $this->message->client_msg_id,
            'conversation_id' => $this->message->conversation_id,
            'sender_id' => $this->message->sender_id,
            'sender_entity_type' => $this->message->sender_entity_type,
            'type' => $this->message->type,
            'body' => $this->message->body,
            'media_url' => $this->message->media_url,
            'context_metadata' => $this->message->context_metadata,
            'reply_to_message_id' => $this->message->reply_to_message_id,
            'reply_to' => $this->message->reply_to_snapshot,
            'status' => $this->message->status,
            'edited_at' => $this->message->edited_at?->toIso8601String(),
            'is_deleted_for_everyone' => $this->message->deleted_for_everyone_at !== null,
            'deleted_for_everyone_at' => $this->message->deleted_for_everyone_at?->toIso8601String(),
            'created_at' => $this->message->created_at->toIso8601String(),
        ];
    }
}
