<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class MediaUploadController extends Controller
{
    private const ALLOWED_EXTENSIONS = [
        'image/jpeg' => 'jpg',
        'image/jpg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];

    /**
     * Upload chat media (photos from gallery or camera).
     */
    public function upload(Request $request): JsonResponse
    {
        $request->validate([
            'file' => 'required|file|image|mimes:jpeg,png,jpg,webp,gif|max:10240',
        ]);

        $file = $request->file('file');
        if (!$file || !$file->isValid()) {
            return ApiResponse::error('INVALID_FILE', 'File gambar tidak valid.', 400);
        }

        $detectedMime = strtolower((string) ($file->getMimeType() ?: ''));
        $extension = self::ALLOWED_EXTENSIONS[$detectedMime]
            ?? match (strtolower((string) $file->guessExtension())) {
                'jpeg', 'jpg' => 'jpg',
                'png' => 'png',
                'webp' => 'webp',
                'gif' => 'gif',
                default => null,
            };

        if ($extension === null) {
            return ApiResponse::error('UNSUPPORTED_MEDIA_TYPE', 'Format gambar tidak didukung.', 422);
        }

        $filename = 'chat_' . date('Ymd_His') . '_' . Str::random(10) . '.' . $extension;

        // Store to public disk
        $path = $file->storeAs('chat-media', $filename, 'public');
        if ($path === false) {
            return ApiResponse::error('MEDIA_STORE_FAILED', 'Gagal menyimpan foto chat.', 500);
        }

        // Expose CORS-safe streaming URL (works on Flutter Web CanvasKit & mobile)
        $url = '/api/v1/chat/media/' . $filename;

        return ApiResponse::success([
            'url' => $url,
            'storage_url' => asset('storage/' . $path),
            'path' => $path,
            'filename' => $filename,
            'size' => $file->getSize(),
            'mime_type' => $detectedMime !== '' ? $detectedMime : $file->getMimeType(),
        ], 201, [], 'Foto berhasil diunggah.');
    }

    /**
     * Serves uploaded chat images with CORS headers for Web & mobile clients.
     */
    public function show(string $filename): BinaryFileResponse|JsonResponse
    {
        if (!preg_match('/^[A-Za-z0-9._-]{1,128}$/', $filename) || str_contains($filename, '..')) {
            return ApiResponse::error('MEDIA_FILENAME_INVALID', 'Nama file tidak valid.', 400);
        }

        $baseDir = realpath(Storage::disk('public')->path('chat-media'));
        $fullPath = realpath(Storage::disk('public')->path("chat-media/{$filename}"));
        if (
            $baseDir === false
            || $fullPath === false
            || !str_starts_with($fullPath, $baseDir . DIRECTORY_SEPARATOR)
            || !is_file($fullPath)
        ) {
            return ApiResponse::error('MEDIA_NOT_FOUND', 'Foto chat tidak ditemukan.', 404);
        }

        $mime = mime_content_type($fullPath) ?: 'application/octet-stream';

        return response()->file($fullPath, [
            'Content-Type' => $mime,
            'Access-Control-Allow-Origin' => '*',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'public, max-age=86400',
        ]);
    }
}
