<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Membership;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class WorkerAttendanceController extends Controller
{
    public function getAvailability(): JsonResponse
    {
        $membership = Membership::where('user_id', auth()->id())
            ->where('kind', 'WORKER')
            ->where('status', 'ACTIVE')
            ->firstOrFail();

        return ApiResponse::success([
            'status' => $membership->availability_status ?? 'AVAILABLE',
            'updated_at' => $membership->availability_updated_at?->toISO8601String(),
            'organization_id' => $membership->organization_id,
            'organization_name' => $membership->organization?->display_name,
        ], 200);
    }

    public function updateAvailability(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'required|string|in:AVAILABLE,UNAVAILABLE',
        ]);

        $membership = Membership::where('user_id', auth()->id())
            ->where('kind', 'WORKER')
            ->where('status', 'ACTIVE')
            ->firstOrFail();

        $membership->availability_status = $validated['status'];
        $membership->availability_updated_at = now();
        $membership->save();

        // Best-effort: dispatch notification to provider owner
        try {
            $org = $membership->organization;
            if ($org && $org->type === 'PROVIDER' && $org->status === 'ACTIVE') {
                $ownerMembership = $org->memberships()
                    ->where('kind', 'OWNER')
                    ->where('status', 'ACTIVE')
                    ->first();

                if ($ownerMembership) {
                    $dedupKey = "worker-availability:{$membership->id}:" . now()->format('YmdHis');

                    $payload = [
                        'recipient_user_id' => substr($ownerMembership->user_id, 0, 36),
                        'recipient_role' => 'OWNER',
                        'category' => 'OPERATIONAL',
                        'event_type' => 'worker.availability.changed',
                        'source_service' => 'identity-service',
                        'dedup_key' => $dedupKey,
                        'title' => $membership->user?->name ?? 'Teknisi',
                        'summary' => $membership->user?->name ?? 'Teknisi' . ' ' . ($validated['status'] === 'AVAILABLE' ? 'sudah Siap Bertugas' : 'sudah Istirahat'),
                        'target_route' => '/provider/workers',
                        'metadata' => [
                            'membership_id' => $membership->id,
                            'availability_status' => $validated['status'],
                        ],
                    ];

                    // Post to notification service internal endpoint
                    $baseUrl = config('services.notification.base_url', 'http://127.0.0.1:8010');
                    $internalKey = config('services.notification.internal_key', '');

                    Http::withHeaders([
                        'X-Internal-Service-Key' => $internalKey,
                        'X-Source-Service' => 'identity-service',
                        'Accept' => 'application/json',
                    ])
                        ->timeout(2)
                        ->post("$baseUrl/internal/v1/notifications", $payload);
                }
            }
        } catch (\Throwable $e) {
            // Best-effort: log and continue, never throw
            \Log::warning('WorkerAttendanceController: notification dispatch failed', [
                'error' => $e->getMessage(),
            ]);
        }

        return ApiResponse::success([
            'status' => $membership->availability_status,
            'updated_at' => $membership->availability_updated_at?->toISO8601String(),
        ], 200);
    }

    public function storeLocation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'is_tracking' => 'required|boolean',
            'latitude' => 'required|numeric',
            'longitude' => 'required|numeric',
            'accuracy_m' => 'nullable|integer',
            'address' => 'nullable|string',
        ]);

        $membership = Membership::where('user_id', auth()->id())
            ->where('kind', 'WORKER')
            ->where('status', 'ACTIVE')
            ->firstOrFail();

        $membership->last_gps_lat = $validated['latitude'];
        $membership->last_gps_lng = $validated['longitude'];
        $membership->last_gps_accuracy_m = $validated['accuracy_m'] ?? null;
        $membership->last_gps_address = $validated['address'] ?? null;
        $membership->is_gps_tracking = $validated['is_tracking'];
        $membership->last_gps_updated_at = now();
        $membership->save();

        return ApiResponse::success([
            'is_tracking' => $membership->is_gps_tracking,
            'latitude' => $membership->last_gps_lat,
            'longitude' => $membership->last_gps_lng,
            'accuracy_m' => $membership->last_gps_accuracy_m,
            'address' => $membership->last_gps_address,
            'updated_at' => $membership->last_gps_updated_at?->toISO8601String(),
        ], 200);
    }

    public function showLocation(): JsonResponse
    {
        $membership = Membership::where('user_id', auth()->id())
            ->where('kind', 'WORKER')
            ->where('status', 'ACTIVE')
            ->firstOrFail();

        return ApiResponse::success([
            'is_tracking' => $membership->is_gps_tracking,
            'latitude' => $membership->last_gps_lat,
            'longitude' => $membership->last_gps_lng,
            'accuracy_m' => $membership->last_gps_accuracy_m,
            'address' => $membership->last_gps_address,
            'updated_at' => $membership->last_gps_updated_at?->toISO8601String(),
        ], 200);
    }
}