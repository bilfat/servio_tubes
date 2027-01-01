<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Events\MessageDeleted;
use App\Events\MessageSent;
use App\Events\MessageStatusUpdated;
use App\Events\MessageUpdated;
use App\Events\TypingIndicator;
use App\Infrastructure\Notifications\NotificationClient;
use App\Models\Conversation;
use App\Models\ConversationParticipant;
use App\Models\Message;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class MessageController extends Controller
{
    private const TYPING_TTL_SECONDS = 5;

    protected function getAuthUser(Request $request): array
    {
        $actor = $request->attributes->get('actor');
        if (is_array($actor) && !empty($actor['id'])) {
            return $actor;
        }

        return [
            'id' => $request->header('X-Actor-User-Id') ?: $request->header('X-User-Id') ?: 'user-guest-001',
            'role' => strtoupper($request->header('X-Actor-Role') ?: $request->header('X-User-Role') ?: 'CUSTOMER'),
            'name' => $request->header('X-Actor-Name') ?: null,
        ];
    }

    private function isParticipant(Conversation $conversation, string $userId): bool
    {
        return $conversation->participants->contains(fn ($p) => (string) $p->user_id === $userId);
    }

    private function typingCacheKey(string $conversationId, string $userId): string
    {
        return "chat:typing:{$conversationId}:{$userId}";
    }

    private function getRecipientUserIds(Conversation $conversation, string $myUserId): array
    {
        return $conversation->participants
            ->where('user_id', '!=', $myUserId)
            ->pluck('user_id')
            ->map(fn ($id) => (string) $id)
            ->values()
            ->all();
    }

    private function safeBroadcast(object $event): void
    {
        try {
            broadcast($event)->toOthers();
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('Chat broadcast skipped: ' . $e->getMessage(), [
                'event' => get_class($event),
            ]);
        }
    }

    private function formatMessagePayload(Message $msg, string $myUserId): array
    {
        $isDeletedForEveryone = $msg->deleted_for_everyone_at !== null;

        return [
            'id' => $msg->id,
            'client_msg_id' => $msg->client_msg_id,
            'conversation_id' => $msg->conversation_id,
            'sender_id' => $msg->sender_id,
            'sender_entity_type' => $msg->sender_entity_type,
            'is_me' => (string) $msg->sender_id === $myUserId,
            'type' => $msg->type,
            'body' => $isDeletedForEveryone ? null : $msg->body,
            'media_url' => $isDeletedForEveryone ? null : $msg->media_url,
            'context_metadata' => $isDeletedForEveryone ? null : $msg->context_metadata,
            'reply_to_message_id' => $isDeletedForEveryone ? null : $msg->reply_to_message_id,
            'reply_to' => $isDeletedForEveryone ? null : $msg->reply_to_snapshot,
            'status' => $msg->status, // pending, sent, delivered, read
            'read_at' => $msg->read_at?->toIso8601String(),
            'edited_at' => $isDeletedForEveryone ? null : $msg->edited_at?->toIso8601String(),
            'is_deleted_for_everyone' => $isDeletedForEveryone,
            'deleted_for_everyone_at' => $msg->deleted_for_everyone_at?->toIso8601String(),
            'created_at' => $msg->created_at?->toIso8601String() ?? now()->toIso8601String(),
        ];
    }

    /**
     * Get paginated messages for a conversation.
     */
    public function index(Request $request, string $conversationId): JsonResponse
    {
        $me = $this->getAuthUser($request);
        $myUserId = (string) $me['id'];

        $conversation = Conversation::with('participants')->find($conversationId);
        if (!$conversation) {
            return ApiResponse::error('CONVERSATION_NOT_FOUND', 'Percakapan tidak ditemukan.', 404);
        }

        if (!$this->isParticipant($conversation, $myUserId)) {
            return ApiResponse::error('FORBIDDEN', 'Anda bukan peserta dalam percakapan ini.', 403);
        }

        $limit = min((int) $request->query('limit', 100), 200);
        $before = $request->query('before'); // cursor ISO timestamp

        // Automatically upgrade incoming 'sent' messages to 'delivered' on fetch so sender gets reliable ✓✓.
        $undeliveredIds = Message::where('conversation_id', $conversationId)
            ->where('sender_id', '!=', $myUserId)
            ->where('status', 'sent')
            ->pluck('id')
            ->all();

        if (!empty($undeliveredIds)) {
            Message::whereIn('id', $undeliveredIds)->update(['status' => 'delivered']);
            if (class_exists(MessageStatusUpdated::class)) {
                $this->safeBroadcast(new MessageStatusUpdated(
                    $conversationId,
                    'delivered',
                    $undeliveredIds,
                    $this->getRecipientUserIds($conversation, $myUserId)
                ));
            }
        }

        $query = Message::where('conversation_id', $conversationId)
            ->orderBy('created_at', 'asc');

        if ($before) {
            $query->where('created_at', '<', $before);
        }

        $messages = $query->take($limit)->get()
            ->filter(function (Message $msg) use ($myUserId) {
                $deletedFor = is_array($msg->deleted_for_user_ids) ? $msg->deleted_for_user_ids : [];
                return !in_array($myUserId, array_map('strval', $deletedFor), true);
            })
            ->values();

        // Ephemeral typing state for polling fallback when WS drops.
        $typingUserIds = [];
        foreach ($this->getRecipientUserIds($conversation, $myUserId) as $otherId) {
            if (Cache::get($this->typingCacheKey($conversationId, $otherId))) {
                $typingUserIds[] = $otherId;
            }
        }

        return ApiResponse::success([
            'conversation_id' => $conversationId,
            'partner_is_typing' => !empty($typingUserIds),
            'typing_user_ids' => $typingUserIds,
            'messages' => $messages->map(fn ($msg) => $this->formatMessagePayload($msg, $myUserId)),
        ]);
    }

    /**
     * Send a new message (text, media, or contextual card), optionally replying to another message.
     */
    public function store(Request $request, string $conversationId): JsonResponse
    {
        $validated = $request->validate([
            'client_msg_id' => 'nullable|string|max:100',
            'type' => 'required|string|in:text,image,context_catalog,context_order,context_warranty',
            'body' => 'nullable|string|max:5000',
            'media_url' => 'nullable|string|max:500',
            'context_metadata' => 'nullable|array',
            'reply_to_message_id' => 'nullable|string|max:64',
        ]);

        $me = $this->getAuthUser($request);
        $myUserId = (string) $me['id'];
        $myRole = strtolower((string) ($me['role'] ?? 'customer'));

        $conversation = Conversation::with('participants')->find($conversationId);
        if (!$conversation) {
            return ApiResponse::error('CONVERSATION_NOT_FOUND', 'Percakapan tidak ditemukan.', 404);
        }

        if (!$this->isParticipant($conversation, $myUserId)) {
            return ApiResponse::error('FORBIDDEN', 'Anda bukan peserta dalam percakapan ini.', 403);
        }

        $bodyText = isset($validated['body']) ? trim($validated['body']) : null;
        $mediaUrl = isset($validated['media_url']) ? trim($validated['media_url']) : null;
        $contextMeta = $validated['context_metadata'] ?? null;

        if (($bodyText === null || $bodyText === '') && ($mediaUrl === null || $mediaUrl === '') && empty($contextMeta)) {
            return ApiResponse::error('CHAT_EMPTY_MESSAGE', 'Pesan teks, lampiran, atau kartu konteks tidak boleh kosong.', 422);
        }

        $clientMsgId = !empty($validated['client_msg_id']) ? trim((string) $validated['client_msg_id']) : null;
        if ($clientMsgId !== null) {
            $existing = Message::where('conversation_id', $conversation->id)
                ->where('sender_id', $myUserId)
                ->where('client_msg_id', $clientMsgId)
                ->first();

            if ($existing) {
                return ApiResponse::success([
                    'message' => $this->formatMessagePayload($existing, $myUserId),
                    'deduplicated' => true,
                ], 200, ['message' => 'Pesan sudah tersimpan sebelumnya.']);
            }
        }

        $replyToId = !empty($validated['reply_to_message_id']) ? trim((string) $validated['reply_to_message_id']) : null;
        $replySnapshot = null;
        if ($replyToId !== null) {
            $target = Message::where('conversation_id', $conversation->id)
                ->where('id', $replyToId)
                ->first();
            if ($target) {
                $targetParticipant = $conversation->participants->firstWhere('user_id', (string) $target->sender_id);
                $targetDeleted = $target->deleted_for_everyone_at !== null;
                $replySnapshot = [
                    'id' => (string) $target->id,
                    'sender_id' => (string) $target->sender_id,
                    'sender_name' => (string) ($targetParticipant?->display_name ?? 'Pengguna'),
                    'type' => (string) $target->type,
                    'body' => $targetDeleted ? 'Pesan ini telah dihapus' : ($target->body ? Str::limit((string) $target->body, 180) : null),
                    'media_url' => $targetDeleted ? null : $target->media_url,
                ];
            } else {
                $replyToId = null;
            }
        }

        $msgId = (string) Str::uuid();

        $message = DB::transaction(function () use (
            $msgId,
            $conversation,
            $myUserId,
            $myRole,
            $validated,
            $clientMsgId,
            $bodyText,
            $mediaUrl,
            $contextMeta,
            $replyToId,
            $replySnapshot
        ) {
            $msg = Message::create([
                'id' => $msgId,
                'conversation_id' => $conversation->id,
                'sender_id' => $myUserId,
                'sender_entity_type' => $myRole,
                'client_msg_id' => $clientMsgId,
                'type' => $validated['type'],
                'body' => $bodyText !== '' ? $bodyText : null,
                'media_url' => $mediaUrl !== '' ? $mediaUrl : null,
                'context_metadata' => $contextMeta,
                'reply_to_message_id' => $replyToId,
                'reply_to_snapshot' => $replySnapshot,
                'status' => 'sent', // Ack status: centang 1 (✓)
            ]);

            // Update conversation last message pointer
            $conversation->update([
                'last_message_id' => $msg->id,
                'last_message_at' => $msg->created_at,
            ]);

            // Increment unread count for other participants
            ConversationParticipant::where('conversation_id', $conversation->id)
                ->where('user_id', '!=', $myUserId)
                ->increment('unread_count');

            return $msg;
        });

        // Clear sender typing indicator immediately once message is sent.
        Cache::forget($this->typingCacheKey($conversation->id, $myUserId));
        $recipientUserIds = $this->getRecipientUserIds($conversation, $myUserId);
        if (class_exists(TypingIndicator::class)) {
            $this->safeBroadcast(new TypingIndicator($conversation->id, $myUserId, false, $recipientUserIds));
        }

        if (class_exists(MessageSent::class)) {
            $this->safeBroadcast(new MessageSent($message, $recipientUserIds));
        }

        $this->dispatchNewMessageNotifications($conversation, $message, $me);

        return ApiResponse::success([
            'message' => $this->formatMessagePayload($message, $myUserId),
        ], 201, ['message' => 'Pesan berhasil dikirim.']);
    }

    /**
     * Edit an existing message sent by current user.
     */
    public function update(Request $request, string $conversationId, string $messageId): JsonResponse
    {
        $validated = $request->validate([
            'body' => 'required|string|max:5000',
        ]);

        $me = $this->getAuthUser($request);
        $myUserId = (string) $me['id'];

        $conversation = Conversation::with('participants')->find($conversationId);
        if (!$conversation) {
            return ApiResponse::error('CONVERSATION_NOT_FOUND', 'Percakapan tidak ditemukan.', 404);
        }

        if (!$this->isParticipant($conversation, $myUserId)) {
            return ApiResponse::error('FORBIDDEN', 'Anda bukan peserta dalam percakapan ini.', 403);
        }

        $message = Message::where('conversation_id', $conversationId)->where('id', $messageId)->first();
        if (!$message) {
            return ApiResponse::error('MESSAGE_NOT_FOUND', 'Pesan tidak ditemukan.', 404);
        }

        if ((string) $message->sender_id !== $myUserId) {
            return ApiResponse::error('FORBIDDEN', 'Anda hanya dapat mengedit pesan Anda sendiri.', 403);
        }

        if ($message->deleted_for_everyone_at !== null) {
            return ApiResponse::error('MESSAGE_DELETED', 'Pesan yang sudah dihapus tidak dapat diedit.', 422);
        }

        $nextBody = trim($validated['body']);
        if ($nextBody === '') {
            return ApiResponse::error('CHAT_EMPTY_MESSAGE', 'Isi pesan tidak boleh kosong.', 422);
        }

        $message->update([
            'body' => $nextBody,
            'edited_at' => now(),
        ]);

        $recipientUserIds = $this->getRecipientUserIds($conversation, $myUserId);
        if (class_exists(MessageUpdated::class)) {
            $this->safeBroadcast(new MessageUpdated($message, $recipientUserIds));
        }

        return ApiResponse::success([
            'message' => $this->formatMessagePayload($message->fresh(), $myUserId),
        ], 200, ['message' => 'Pesan berhasil diperbarui.']);
    }

    /**
     * Delete a message for current user only (`scope=me`) or for everyone (`scope=everyone`).
     */
    public function destroy(Request $request, string $conversationId, string $messageId): JsonResponse
    {
        $scope = strtolower(trim((string) ($request->input('scope') ?? $request->query('scope', 'me'))));
        if (!in_array($scope, ['me', 'everyone'], true)) {
            return ApiResponse::error('INVALID_SCOPE', 'Opsi hapus tidak valid. Gunakan "me" atau "everyone".', 422);
        }

        $me = $this->getAuthUser($request);
        $myUserId = (string) $me['id'];

        $conversation = Conversation::with('participants')->find($conversationId);
        if (!$conversation) {
            return ApiResponse::error('CONVERSATION_NOT_FOUND', 'Percakapan tidak ditemukan.', 404);
        }

        if (!$this->isParticipant($conversation, $myUserId)) {
            return ApiResponse::error('FORBIDDEN', 'Anda bukan peserta dalam percakapan ini.', 403);
        }

        $message = Message::where('conversation_id', $conversationId)->where('id', $messageId)->first();
        if (!$message) {
            return ApiResponse::error('MESSAGE_NOT_FOUND', 'Pesan tidak ditemukan.', 404);
        }

        if ($scope === 'everyone') {
            if ((string) $message->sender_id !== $myUserId) {
                return ApiResponse::error('FORBIDDEN', 'Anda hanya dapat menghapus pesan Anda sendiri untuk semua orang.', 403);
            }

            if ($message->deleted_for_everyone_at === null) {
                $deletedAt = now();
                $message->update([
                    'body' => null,
                    'media_url' => null,
                    'context_metadata' => null,
                    'reply_to_message_id' => null,
                    'reply_to_snapshot' => null,
                    'deleted_for_everyone_at' => $deletedAt,
                ]);

                $recipientUserIds = $this->getRecipientUserIds($conversation, $myUserId);
                if (class_exists(MessageDeleted::class)) {
                    $this->safeBroadcast(new MessageDeleted(
                        $conversationId,
                        $message->id,
                        'everyone',
                        $deletedAt->toIso8601String(),
                        $recipientUserIds
                    ));
                }
            }

            return ApiResponse::success([
                'message_id' => $message->id,
                'scope' => 'everyone',
                'is_deleted_for_everyone' => true,
            ], 200, ['message' => 'Pesan dihapus untuk semua orang.']);
        }

        // Scope: 'me'
        $deletedFor = is_array($message->deleted_for_user_ids)
            ? array_map('strval', $message->deleted_for_user_ids)
            : [];
        if (!in_array($myUserId, $deletedFor, true)) {
            $deletedFor[] = $myUserId;
            $message->update(['deleted_for_user_ids' => array_values($deletedFor)]);
        }

        return ApiResponse::success([
            'message_id' => $message->id,
            'scope' => 'me',
        ], 200, ['message' => 'Pesan dihapus untuk Anda.']);
    }

    /**
     * Broadcast ephemeral typing indicator (`is_typing: true|false`) with Cache TTL fallback.
     */
    public function typing(Request $request, string $conversationId): JsonResponse
    {
        $validated = $request->validate([
            'is_typing' => 'required|boolean',
        ]);

        $me = $this->getAuthUser($request);
        $myUserId = (string) $me['id'];

        $conversation = Conversation::with('participants')->find($conversationId);
        if (!$conversation) {
            return ApiResponse::error('CONVERSATION_NOT_FOUND', 'Percakapan tidak ditemukan.', 404);
        }

        if (!$this->isParticipant($conversation, $myUserId)) {
            return ApiResponse::error('FORBIDDEN', 'Anda bukan peserta dalam percakapan ini.', 403);
        }

        $isTyping = (bool) $validated['is_typing'];
        $key = $this->typingCacheKey($conversationId, $myUserId);
        if ($isTyping) {
            Cache::put($key, true, now()->addSeconds(self::TYPING_TTL_SECONDS));
        } else {
            Cache::forget($key);
        }

        $recipientUserIds = $this->getRecipientUserIds($conversation, $myUserId);
        if (class_exists(TypingIndicator::class)) {
            $this->safeBroadcast(new TypingIndicator($conversationId, $myUserId, $isTyping, $recipientUserIds));
        }

        return ApiResponse::success([
            'conversation_id' => $conversationId,
            'is_typing' => $isTyping,
        ]);
    }

    /**
     * Update delivery status (WhatsApp-style: delivered / read).
     */
    public function updateStatus(Request $request, string $conversationId): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'required|string|in:delivered,read',
            'message_ids' => 'nullable|array',
            'message_ids.*' => 'string',
        ]);

        $me = $this->getAuthUser($request);
        $myUserId = (string) $me['id'];
        $status = $validated['status'];
        $messageIds = $validated['message_ids'] ?? [];

        $conversation = Conversation::with('participants')->find($conversationId);
        if (!$conversation) {
            return ApiResponse::error('CONVERSATION_NOT_FOUND', 'Percakapan tidak ditemukan.', 404);
        }

        if (!$this->isParticipant($conversation, $myUserId)) {
            return ApiResponse::error('FORBIDDEN', 'Anda bukan peserta dalam percakapan ini.', 403);
        }

        $query = Message::where('conversation_id', $conversationId)
            ->where('sender_id', '!=', $myUserId);

        if ($status === 'delivered') {
            $query->where('status', 'sent');
        } else {
            $query->where('status', '!=', 'read');
        }

        if (!empty($messageIds)) {
            $query->whereIn('id', $messageIds);
        }

        $targetIds = (clone $query)->pluck('id')->all();

        $updatePayload = ['status' => $status];
        if ($status === 'read') {
            $updatePayload['read_at'] = now();

            // Reset unread count for current user
            ConversationParticipant::where('conversation_id', $conversationId)
                ->where('user_id', $myUserId)
                ->update(['unread_count' => 0, 'last_read_at' => now()]);
        }

        $updatedCount = !empty($targetIds)
            ? Message::whereIn('id', $targetIds)->update($updatePayload)
            : 0;

        // Broadcast status update event to sender only for actually updated messages
        if (class_exists(MessageStatusUpdated::class) && $updatedCount > 0 && !empty($targetIds)) {
            $this->safeBroadcast(new MessageStatusUpdated(
                $conversationId,
                $status,
                $targetIds,
                $this->getRecipientUserIds($conversation, $myUserId)
            ));
        }

        return ApiResponse::success([
            'status' => $status,
            'updated_count' => $updatedCount,
            'updated_ids' => $targetIds,
        ], 200, ['message' => 'Status pesan berhasil diperbarui.']);
    }

    private function dispatchNewMessageNotifications(Conversation $conversation, Message $message, array $actor): void
    {
        $myUserId = (string) ($actor['id'] ?? $message->sender_id);
        $senderParticipant = $conversation->participants->firstWhere('user_id', $myUserId);
        $senderName = trim((string) ($actor['name'] ?? $senderParticipant?->display_name ?? ''));
        if ($senderName === '' || $senderName === 'User') {
            $senderName = trim((string) ($senderParticipant?->display_name ?? '')) ?: 'Pengguna SERVIO';
        }

        $bodyText = trim((string) ($message->body ?? ''));
        $summary = $bodyText !== '' ? Str::limit($bodyText, 100) : 'Mengirim lampiran foto/file';
        $recipients = $conversation->participants->where('user_id', '!=', $myUserId)->values();

        if ($recipients->isEmpty()) {
            return;
        }

        $dispatch = function () use ($recipients, $conversation, $message, $senderName, $summary, $myUserId): void {
            $client = app(NotificationClient::class);
            foreach ($recipients as $participant) {
                $recipientRole = match (strtolower((string) ($participant->entity_type ?? ''))) {
                    'worker', 'worker_technician', 'technician' => 'WORKER_TECHNICIAN',
                    'provider', 'service_provider' => 'PROVIDER',
                    'merchant' => 'MERCHANT',
                    default => 'CUSTOMER',
                };

                $client->dispatch([
                    'recipient_user_id' => (string) $participant->user_id,
                    'recipient_role' => $recipientRole,
                    'category' => 'CHAT',
                    'event_type' => 'CHAT_MESSAGE_RECEIVED',
                    'source_service' => 'chat-service',
                    'dedup_key' => substr("chat:{$message->id}:{$participant->user_id}", 0, 160),
                    'title' => Str::limit("Pesan Baru dari {$senderName}", 200, ''),
                    'summary' => $summary,
                    'target_route' => "/chat/{$conversation->id}",
                    'badge_label' => null,
                    'metadata' => [
                        'conversation_id' => (string) $conversation->id,
                        'message_id' => (string) $message->id,
                        'sender_id' => $myUserId,
                        'message_type' => (string) $message->type,
                    ],
                ]);
            }
        };

        $maxSafeLevel = app()->runningUnitTests() ? 1 : 0;
        if (DB::transactionLevel() <= $maxSafeLevel) {
            $dispatch();
        } else {
            DB::afterCommit($dispatch);
        }
    }
}
