<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Events\ConversationInitiated;
use App\Events\MessageSent;
use App\Events\MessageStatusUpdated;
use App\Models\ConversationParticipant;
use App\Models\Message;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ChatProductionFixesTest extends TestCase
{
    use RefreshDatabase;

    private function fakeActors(array $actorsByToken): void
    {
        Http::fake([
            '*/internal/v1/auth/sessions/introspect' => function ($request) use ($actorsByToken) {
                $token = (string) ($request['session_reference'] ?? '');
                if (isset($actorsByToken[$token])) {
                    $actor = $actorsByToken[$token];
                    return Http::response([
                        'success' => true,
                        'code' => 'IDENTITY_SESSION_ACTIVE',
                        'data' => [
                            'active' => true,
                            'user_id' => $actor['user_id'],
                            'name' => $actor['name'],
                            'role_code' => $actor['role_code'] ?? 'CUSTOMER',
                            'role_assignment_id' => 'ra-' . $actor['user_id'],
                            'organization_id' => $actor['organization_id'] ?? null,
                            'authz_version' => 1,
                        ],
                    ], 200);
                }

                return Http::response([
                    'success' => true,
                    'code' => 'IDENTITY_SESSION_INACTIVE',
                    'data' => ['active' => false],
                ], 200);
            },
            '*/internal/v1/notifications*' => Http::response(['success' => true], 200),
        ]);
    }

    public function test_initiate_handles_table_prefix_idempotently_and_normalizes_worker_role(): void
    {
        $this->fakeActors([
            'tok_cust_1' => [
                'user_id' => 'cust-prefixed-01',
                'name' => 'Pelanggan Uji',
                'role_code' => 'CUSTOMER',
            ],
        ]);

        $first = $this->postJson('/api/v1/chat/conversations/initiate', [
            'target_user_id' => 'worker-prefixed-01',
            'target_entity_type' => 'WORKER_TECHNICIAN',
            'target_entity_id' => 'worker-prefixed-01',
            'target_display_name' => 'Teknisi Uji',
            'my_entity_type' => 'CUSTOMER',
        ], [
            'Authorization' => 'Bearer tok_cust_1',
            'Accept' => 'application/json',
        ]);

        $first->assertStatus(201)
            ->assertJsonPath('data.is_new', true);

        $convId = $first->json('data.conversation.id');
        $this->assertNotEmpty($convId);

        // Second initiate between the exact same pair exercises p1.id != p2.id under DB_TABLE_PREFIX=chat_
        $second = $this->postJson('/api/v1/chat/conversations/initiate', [
            'target_user_id' => 'worker-prefixed-01',
            'target_entity_type' => 'technician',
            'target_entity_id' => 'worker-prefixed-01',
            'target_display_name' => 'Teknisi Uji',
        ], [
            'Authorization' => 'Bearer tok_cust_1',
            'Accept' => 'application/json',
        ]);

        $second->assertStatus(200)
            ->assertJsonPath('data.is_new', false)
            ->assertJsonPath('data.conversation.id', $convId);
    }

    public function test_unreachable_reverb_never_causes_500_and_client_msg_id_prevents_duplicates(): void
    {
        // Force Reverb broadcast against a closed local port so broadcast() throws unless caught by safeBroadcast()
        config([
            'broadcasting.default' => 'reverb',
            'broadcasting.connections.reverb.options.host' => '127.0.0.1',
            'broadcasting.connections.reverb.options.port' => 19999,
            'broadcasting.connections.reverb.options.scheme' => 'http',
            'broadcasting.connections.reverb.options.useTLS' => false,
        ]);

        $this->fakeActors([
            'tok_cust_send' => [
                'user_id' => 'cust-send-01',
                'name' => 'Pengirim Uji',
                'role_code' => 'CUSTOMER',
            ],
            'tok_mrc_read' => [
                'user_id' => 'mrc-send-01',
                'name' => 'Toko Uji',
                'role_code' => 'MERCHANT',
            ],
        ]);

        $initRes = $this->postJson('/api/v1/chat/conversations/initiate', [
            'target_user_id' => 'mrc-send-01',
            'target_entity_type' => 'merchant',
            'target_entity_id' => 'org-mrc-01',
            'target_display_name' => 'Toko Uji',
        ], [
            'Authorization' => 'Bearer tok_cust_send',
            'Accept' => 'application/json',
        ]);

        $initRes->assertStatus(201);
        $convId = $initRes->json('data.conversation.id');

        // First send persists and returns 201 despite unreachable Reverb daemon
        $clientMsgId = 'web-msg-dedup-001';
        $send1 = $this->postJson("/api/v1/chat/conversations/{$convId}/messages", [
            'client_msg_id' => $clientMsgId,
            'type' => 'text',
            'body' => 'Halo toko, barang ready?',
        ], [
            'Authorization' => 'Bearer tok_cust_send',
            'Accept' => 'application/json',
        ]);

        $send1->assertStatus(201)
            ->assertJsonPath('data.message.status', 'sent')
            ->assertJsonPath('data.message.client_msg_id', $clientMsgId);

        $msgId = $send1->json('data.message.id');

        // Retry with same client_msg_id returns 200 deduplicated without double message or double unread_count
        $send2 = $this->postJson("/api/v1/chat/conversations/{$convId}/messages", [
            'client_msg_id' => $clientMsgId,
            'type' => 'text',
            'body' => 'Halo toko, barang ready?',
        ], [
            'Authorization' => 'Bearer tok_cust_send',
            'Accept' => 'application/json',
        ]);

        $send2->assertStatus(200)
            ->assertJsonPath('data.deduplicated', true)
            ->assertJsonPath('data.message.id', $msgId);

        $this->assertSame(1, Message::where('conversation_id', $convId)->count());
        $recipientUnread = ConversationParticipant::where('conversation_id', $convId)
            ->where('user_id', 'mrc-send-01')
            ->value('unread_count');
        $this->assertSame(1, (int) $recipientUnread);

        // Partner authenticates and marks message read without 500 even while Reverb is offline
        $readRes = $this->patchJson("/api/v1/chat/conversations/{$convId}/status", [
            'status' => 'read',
            'message_ids' => [$msgId],
        ], [
            'Authorization' => 'Bearer tok_mrc_read',
            'Accept' => 'application/json',
        ]);

        $readRes->assertStatus(200)
            ->assertJsonPath('data.status', 'read');
    }

    public function test_servio_token_cookie_takes_priority_over_stale_servio_session_cookie(): void
    {
        $this->fakeActors([
            'fresh_servio_token' => [
                'user_id' => 'cust-priority-01',
                'name' => 'Prioritas Cookie',
                'role_code' => 'CUSTOMER',
            ],
        ]);

        $response = $this->withCredentials()
            ->withUnencryptedCookies([
                'servio_session' => 'stale_laravel_session_id',
                'servio_token' => 'fresh_servio_token',
            ])
            ->getJson('/api/v1/chat/conversations', [
                'Accept' => 'application/json',
            ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true);

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/internal/v1/auth/sessions/introspect')
                && ($request['session_reference'] ?? null) === 'fresh_servio_token';
        });
    }

    public function test_api_never_returns_html_error_pages_even_without_accept_json_header(): void
    {
        $unauth = $this->get('/api/v1/chat/conversations');
        $unauth->assertStatus(401)
            ->assertHeader('content-type', 'application/json');
        $this->assertFalse(str_starts_with(trim((string) $unauth->getContent()), '<'));

        $notFound = $this->get('/api/v1/chat/route-yang-tidak-ada');
        $notFound->assertStatus(404)
            ->assertHeader('content-type', 'application/json');
        $this->assertFalse(str_starts_with(trim((string) $notFound->getContent()), '<'));
    }

    public function test_chat_events_broadcast_to_both_conversation_and_recipient_user_channels(): void
    {
        Event::fake([
            ConversationInitiated::class,
            MessageSent::class,
            MessageStatusUpdated::class,
        ]);

        $this->fakeActors([
            'tok_cust_bcast' => [
                'user_id' => 'cust-bcast-01',
                'name' => 'Pengirim Broadcast',
                'role_code' => 'CUSTOMER',
            ],
            'tok_mrc_bcast' => [
                'user_id' => 'mrc-bcast-01',
                'name' => 'Toko Broadcast',
                'role_code' => 'MERCHANT',
            ],
        ]);

        $initRes = $this->postJson('/api/v1/chat/conversations/initiate', [
            'target_user_id' => 'mrc-bcast-01',
            'target_entity_type' => 'merchant',
            'target_entity_id' => 'org-mrc-bcast',
            'target_display_name' => 'Toko Broadcast',
            'my_entity_type' => 'customer',
        ], [
            'Authorization' => 'Bearer tok_cust_bcast',
            'Accept' => 'application/json',
        ]);

        $initRes->assertStatus(201);
        $convId = (string) $initRes->json('data.conversation.id');

        Event::assertDispatched(ConversationInitiated::class, function (ConversationInitiated $event) use ($convId) {
            $channels = array_map(fn ($ch) => $ch->name, $event->broadcastOn());
            return (string) $event->conversation->id === $convId
                && in_array('chat.user.mrc-bcast-01', $channels, true);
        });

        $sendRes = $this->postJson("/api/v1/chat/conversations/{$convId}/messages", [
            'client_msg_id' => 'client-bcast-01',
            'type' => 'text',
            'body' => 'Pesan realtime lintas akun',
        ], [
            'Authorization' => 'Bearer tok_cust_bcast',
            'Accept' => 'application/json',
        ]);

        $sendRes->assertStatus(201);
        $msgId = (string) $sendRes->json('data.message.id');

        Event::assertDispatched(MessageSent::class, function (MessageSent $event) use ($convId) {
            $channels = array_map(fn ($ch) => $ch->name, $event->broadcastOn());
            return in_array("chat.{$convId}", $channels, true)
                && in_array('chat.user.mrc-bcast-01', $channels, true)
                && !in_array('chat.user.cust-bcast-01', $channels, true);
        });

        $readRes = $this->patchJson("/api/v1/chat/conversations/{$convId}/status", [
            'status' => 'read',
            'message_ids' => [$msgId],
        ], [
            'Authorization' => 'Bearer tok_mrc_bcast',
            'Accept' => 'application/json',
        ]);

        $readRes->assertStatus(200);

        Event::assertDispatched(MessageStatusUpdated::class, function (MessageStatusUpdated $event) use ($convId) {
            $channels = array_map(fn ($ch) => $ch->name, $event->broadcastOn());
            return $event->status === 'read'
                && in_array("chat.{$convId}", $channels, true)
                && in_array('chat.user.cust-bcast-01', $channels, true);
        });
    }
}
