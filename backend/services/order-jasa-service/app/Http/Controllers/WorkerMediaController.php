<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Support\ApiResponse;
use App\Support\AuthenticatedActor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class WorkerMediaController
{
    private const ALLOWED_EXTENSIONS = [
        'image/jpeg' => 'jpg',
        'image/jpg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
        'video/mp4' => 'mp4',
        'video/quicktime' => 'mov',
        'video/webm' => 'webm',
    ];

    private const ALLOWED_FOLDERS = ['customer_media', 'worker_media'];

    public function store(Request $request): JsonResponse
    {
        return $this->handleUpload($request, defaultFolder: 'worker_media', allowVideo: true);
    }

    public function storeShared(Request $request): JsonResponse
    {
        /** @var AuthenticatedActor|null $actor */
        $actor = $request->attributes->get('actor');
        $role = strtoupper((string) ($actor?->role ?? ''));
        $folder = in_array($role, ['WORKER', 'TECHNICIAN', 'WORKER_TECHNICIAN'], true)
            ? 'worker_media'
            : 'customer_media';

        return $this->handleUpload($request, defaultFolder: $folder, allowVideo: true);
    }

    public function show(string $folder, string $filename): BinaryFileResponse|JsonResponse
    {
        if (!in_array($folder, self::ALLOWED_FOLDERS, true)) {
            return ApiResponse::error('MEDIA_FOLDER_NOT_ALLOWED', 'Folder media tidak valid.', 404);
        }

        if (!preg_match('/^[A-Za-z0-9._-]{1,128}$/', $filename) || str_contains($filename, '..')) {
            return ApiResponse::error('MEDIA_FILENAME_INVALID', 'Nama file media tidak valid.', 400);
        }

        $baseDir = realpath(Storage::disk('public')->path($folder));
        $fullPath = realpath(Storage::disk('public')->path("{$folder}/{$filename}"));
        if (
            $baseDir === false
            || $fullPath === false
            || !str_starts_with($fullPath, $baseDir . DIRECTORY_SEPARATOR)
            || !is_file($fullPath)
        ) {
            return ApiResponse::error('MEDIA_NOT_FOUND', 'Berkas media tidak ditemukan.', 404);
        }

        $mime = mime_content_type($fullPath) ?: 'application/octet-stream';

        return response()->file($fullPath, [
            'Content-Type' => $mime,
            'Access-Control-Allow-Origin' => '*',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'public, max-age=86400',
            'Accept-Ranges' => 'bytes',
        ]);
    }

    private function handleUpload(
        Request $request,
        string $defaultFolder,
        bool $allowVideo,
    ): JsonResponse {
        $mimes = $allowVideo
            ? 'jpg,jpeg,png,webp,gif,mp4,mov,webm'
            : 'jpg,jpeg,png,webp';
        $maxKb = $allowVideo ? 10240 : 5120;

        $validated = $request->validate([
            'file' => "required|file|mimes:{$mimes}|max:{$maxKb}",
            'purpose' => 'nullable|string|in:DIAGNOSIS,BEFORE,AFTER,WARRANTY,ISSUE,COMPLAINT',
        ]);

        $file = $request->file('file');
        if (!$file || !$file->isValid()) {
            return ApiResponse::error('INVALID_FILE', 'Berkas media tidak valid.', 400);
        }

        $detectedMime = strtolower((string) ($file->getMimeType() ?: ''));
        $ext = self::ALLOWED_EXTENSIONS[$detectedMime]
            ?? match (strtolower((string) $file->guessExtension())) {
                'jpeg', 'jpg' => 'jpg',
                'png' => 'png',
                'webp' => 'webp',
                'gif' => 'gif',
                'mp4' => 'mp4',
                'mov', 'qt' => 'mov',
                'webm' => 'webm',
                default => null,
            };

        if ($ext === null) {
            return ApiResponse::error('UNSUPPORTED_MEDIA_TYPE', 'Format foto/video tidak didukung.', 422);
        }

        $filename = (string) Str::ulid() . '.' . $ext;
        $storedPath = $file->storeAs($defaultFolder, $filename, 'public');
        if ($storedPath === false) {
            return ApiResponse::error('MEDIA_STORE_FAILED', 'Gagal menyimpan berkas media ke server.', 500);
        }

        return ApiResponse::success([
            'url' => "/api/v1/order-jasa/media/{$defaultFolder}/{$filename}",
            'storage_url' => '/storage/' . ltrim((string) $storedPath, '/'),
            'path' => $storedPath,
            'filename' => $filename,
            'content_type' => $detectedMime !== '' ? $detectedMime : ($ext === 'mp4' ? 'video/mp4' : 'image/jpeg'),
            'size_bytes' => (int) ($file->getSize() ?: 0),
            'purpose' => $validated['purpose'] ?? null,
        ], 201);
    }
}
