<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Events\ConversationInitiated;
use App\Events\MessageStatusUpdated;
use App\Models\Conversation;
use App\Models\ConversationParticipant;
use App\Models\Message;
use App\Models\UserPresence;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ConversationController extends Controller
{
    /**
     * Resolve current user context from standard gateway headers.
     */
    protected function getAuthUser(Request $request): array
    {
        $actor = $request->attributes->get('actor');
        if (is_array($actor) && !empty($actor['id'])) {
            return $actor;
        }

        return [
            'id' => $request->header('X-Actor-User-Id') ?: $request->header('X-User-Id') ?: 'user-guest-001',
            'role' => strtoupper($request->header('X-Actor-Role') ?: $request->header('X-User-Role') ?: 'CUSTOMER'),
            'name' => $request->header('X-Actor-Name') ?: 'User',
            'avatar' => $request->header('X-Actor-Avatar') ?: null,
        ];
    }

    private function normalizeEntityType(?string $raw): string
    {
        $norm = strtolower(trim((string) $raw));
        return match ($norm) {
            'worker', 'technician', 'worker_technician' => 'worker',
            'provider', 'service_provider' => 'provider',
            'merchant', 'store', 'seller' => 'merchant',
            'support', 'customer_support', 'admin', 'admin_operations', 'cs' => 'support',
            default => 'customer',
        };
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

    /**
     * Initiate or find existing continuous conversation (Shopee/Tokopedia style).
     */
    public function initiate(Request $request): JsonResponse
    {
        $request->merge([
            'target_entity_type' => $this->normalizeEntityType($request->input('target_entity_type')),
            'my_entity_type' => $request->filled('my_entity_type')
                ? $this->normalizeEntityType($request->input('my_entity_type'))
                : null,
        ]);

        $validated = $request->validate([
            'target_user_id' => 'required|string',
            'target_entity_type' => 'required|string|in:customer,merchant,worker,provider,support',
            'target_entity_id' => 'required|string',
            'target_display_name' => 'required|string',
            'target_avatar_url' => 'nullable|string',
            'my_entity_type' => 'nullable|string|in:customer,merchant,worker,provider,support',
            'my_entity_id' => 'nullable|string',
            'my_display_name' => 'nullable|string',
            'my_avatar_url' => 'nullable|string',
        ]);

        $me = $this->getAuthUser($request);
        $myUserId = (string) $me['id'];
        $myEntityType = $validated['my_entity_type'] ?? $this->normalizeEntityType($me['role'] ?? 'CUSTOMER');
        $myEntityId = $validated['my_entity_id'] ?? $myUserId;
        $myDisplayName = $validated['my_display_name'] ?? $me['name'];
        $myAvatarUrl = $validated['my_avatar_url'] ?? $me['avatar'];

        $targetUserId = (string) $validated['target_user_id'];
        $targetEntityType = $validated['target_entity_type'];
        $targetEntityId = (string) $validated['target_entity_id'];
        $targetDisplayName = $validated['target_display_name'];
        $targetAvatarUrl = $validated['target_avatar_url'] ?? null;

        // If frontend passed an organization_id as target_user_id for provider/merchant,
        // resolve it to the active member's user_id in id_memberships (or via Identity S2S) so the partner sees it in their inbox.
        if (in_array($targetEntityType, ['provider', 'merchant'], true)) {
            $resolvedOwnerId = null;
            try {
                $default = DB::connection();
                if ($default->getDriverName() === 'mysql') {
                    $unprefixed = new \Illuminate\Database\MySqlConnection(
                        $default->getPdo(),
                        $default->getDatabaseName(),
                        '',
                        array_merge($default->getConfig(), ['prefix' => ''])
                    );
                    $resolvedOwnerId = $unprefixed->table('id_memberships')
                        ->where('organization_id', $targetUserId)
                        ->where('status', 'ACTIVE')
                        ->orderByRaw("CASE WHEN kind = 'OWNER' THEN 0 ELSE 1 END")
                        ->value('user_id');
                }
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::debug('Chat initiate id_memberships lookup fallback: ' . $e->getMessage());
            }

            if ($resolvedOwnerId) {
                $targetEntityId = $targetUserId;
                $targetUserId = (string) $resolvedOwnerId;
            }
        }

        // Check if there is an existing direct conversation explicitly between me and the target user
        $existingConvId = DB::table('conversation_participants as p1')
            ->join('conversation_participants as p2', 'p1.conversation_id', '=', 'p2.conversation_id')
            ->join('conversations as c', 'c.id', '=', 'p1.conversation_id')
            ->where('c.type', 'direct')
            ->where('p1.user_id', $myUserId)
            ->where('p2.user_id', $targetUserId)
            ->whereColumn('p1.id', '!=', 'p2.id')
            ->value('c.id');

        if ($existingConvId) {
            $conversation = Conversation::with(['participants', 'lastMessage'])->find($existingConvId);
            return ApiResponse::success([
                'conversation' => $conversation,
                'is_new' => false,
            ], 200, ['message' => 'Percakapan berhasil ditemukan.']);
        }

        // Create new continuous conversation
        $conversation = DB::transaction(function () use (
            $myUserId,
            $myEntityType,
            $myEntityId,
            $myDisplayName,
            $myAvatarUrl,
            $targetUserId,
            $targetEntityType,
            $targetEntityId,
            $targetDisplayName,
            $targetAvatarUrl
        ) {
            $conv = Conversation::create([
                'id' => (string) Str::uuid(),
                'type' => 'direct',
            ]);

            // Add Current User participant
            ConversationParticipant::create([
                'id' => (string) Str::uuid(),
                'conversation_id' => $conv->id,
                'user_id' => $myUserId,
                'entity_type' => $myEntityType,
                'entity_id' => $myEntityId,
                'display_name' => $myDisplayName,
                'avatar_url' => $myAvatarUrl,
                'unread_count' => 0,
            ]);

            // Add Target participant
            ConversationParticipant::create([
                'id' => (string) Str::uuid(),
                'conversation_id' => $conv->id,
                'user_id' => $targetUserId,
                'entity_type' => $targetEntityType,
                'entity_id' => $targetEntityId,
                'display_name' => $targetDisplayName,
                'avatar_url' => $targetAvatarUrl,
                'unread_count' => 0,
            ]);

            return $conv->load('participants');
        });

        if ($targetUserId !== $myUserId && class_exists(ConversationInitiated::class)) {
            $this->safeBroadcast(new ConversationInitiated($conversation, [$targetUserId]));
        }

        return ApiResponse::success([
            'conversation' => $conversation,
            'is_new' => true,
        ], 201, ['message' => 'Percakapan baru berhasil dibuat.']);
    }

    /**
     * List user's conversations (Inbox).
     */
    public function index(Request $request): JsonResponse
    {
        $me = $this->getAuthUser($request);
        $myUserId = (string) $me['id'];

        $participants = ConversationParticipant::where('user_id', $myUserId)
            ->with(['conversation.participants', 'conversation.lastMessage'])
            ->orderBy('updated_at', 'desc')
            ->get();

        $inbox = $participants->map(function ($myPart) use ($myUserId) {
            $conv = $myPart->conversation;
            if (!$conv) return null;

            // Only mark 'sent' messages as 'delivered' for an explicit participant of this conversation
            if ((string) $myPart->user_id === $myUserId) {
                $undeliveredIds = Message::where('conversation_id', $conv->id)
                    ->where('sender_id', '!=', $myUserId)
                    ->where('status', 'sent')
                    ->pluck('id')
                    ->all();

                if (!empty($undeliveredIds)) {
                    Message::whereIn('id', $undeliveredIds)->update(['status' => 'delivered']);
                    if (class_exists(MessageStatusUpdated::class)) {
                        $otherUserIds = $conv->participants
                            ->where('user_id', '!=', $myUserId)
                            ->pluck('user_id')
                            ->map(fn ($id) => (string) $id)
                            ->all();
                        $this->safeBroadcast(new MessageStatusUpdated($conv->id, 'delivered', $undeliveredIds, $otherUserIds));
                    }
                }
            }

            $partner = $conv->participants->firstWhere('user_id', '!=', $myUserId)
                ?? $conv->participants->first();

            // Presence check (fresh within 60s)
            $presence = $partner ? UserPresence::find($partner->user_id) : null;
            $isPartnerOnline = (bool) ($presence?->is_online ?? false)
                && $presence?->last_seen_at !== null
                && $presence->last_seen_at->gt(now()->subSeconds(60));

            return [
                'conversation_id' => $conv->id,
                'type' => $conv->type,
                'partner' => [
                    'user_id' => $partner?->user_id,
                    'entity_type' => $partner?->entity_type,
                    'entity_id' => $partner?->entity_id,
                    'display_name' => $partner?->display_name ?? 'Lawan Bicara',
                    'avatar_url' => $partner?->avatar_url,
                    'is_online' => $isPartnerOnline,
                    'last_seen_at' => $presence?->last_seen_at?->toIso8601String(),
                ],
                'unread_count' => $myPart->unread_count,
                'last_message' => $conv->lastMessage ? (function ($lm) use ($myUserId) {
                    $deletedFor = is_array($lm->deleted_for_user_ids) ? array_map('strval', $lm->deleted_for_user_ids) : [];
                    $isDeletedForMe = in_array($myUserId, $deletedFor, true);
                    $isDeletedForEveryone = $lm->deleted_for_everyone_at !== null;
                    if ($isDeletedForMe) {
                        return null;
                    }
                    return [
                        'id' => $lm->id,
                        'body' => $isDeletedForEveryone ? 'Pesan ini telah dihapus' : $lm->body,
                        'type' => $lm->type,
                        'status' => $lm->status,
                        'is_deleted_for_everyone' => $isDeletedForEveryone,
                        'created_at' => $lm->created_at->toIso8601String(),
                        'is_me' => $lm->sender_id === $myUserId,
                    ];
                })($conv->lastMessage) : null,
                'updated_at' => $conv->updated_at->toIso8601String(),
            ];
        })->filter()->values();

        return ApiResponse::success([
            'total_unread' => $inbox->sum('unread_count'),
            'conversations' => $inbox,
        ]);
    }

    /**
     * Get single conversation details.
     */
    public function show(Request $request, string $id): JsonResponse
    {
        $me = $this->getAuthUser($request);
        $conv = Conversation::with(['participants'])->find($id);

        if (!$conv) {
            return ApiResponse::error('CONVERSATION_NOT_FOUND', 'Percakapan tidak ditemukan.', 404);
        }

        $myUserId = (string) $me['id'];
        $isParticipant = $conv->participants->contains(fn ($p) => (string) $p->user_id === $myUserId);
        if (!$isParticipant) {
            return ApiResponse::error('FORBIDDEN', 'Anda bukan peserta dalam percakapan ini.', 403);
        }

        $partner = $conv->participants->firstWhere('user_id', '!=', $myUserId)
            ?? $conv->participants->first();

        $presence = $partner ? UserPresence::find($partner->user_id) : null;
        $isPartnerOnline = (bool) ($presence?->is_online ?? false)
            && $presence?->last_seen_at !== null
            && $presence->last_seen_at->gt(now()->subSeconds(60));

        return ApiResponse::success([
            'conversation' => $conv,
            'partner' => [
                'user_id' => $partner?->user_id,
                'entity_type' => $partner?->entity_type,
                'entity_id' => $partner?->entity_id,
                'display_name' => $partner?->display_name,
                'avatar_url' => $partner?->avatar_url,
                'is_online' => $isPartnerOnline,
                'last_seen_at' => $presence?->last_seen_at?->toIso8601String(),
            ],
        ]);
    }
}
