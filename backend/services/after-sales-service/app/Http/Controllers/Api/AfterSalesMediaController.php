<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Support\ApiResponse;
use App\Support\PersistentMediaStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\Response;

class AfterSalesMediaController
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

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'file' => 'required|file|mimes:jpg,jpeg,png,webp,gif,mp4,mov,webm|max:10240',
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
        $binary = $file->getRealPath() ? @file_get_contents($file->getRealPath()) : false;
        $storedPath = $file->storeAs('after_sales_media', $filename, 'public');
        if ($storedPath === false) {
            return ApiResponse::error('MEDIA_STORE_FAILED', 'Gagal menyimpan berkas bukti.', 500);
        }
        $contentType = $detectedMime !== '' ? $detectedMime : ($ext === 'mp4' ? 'video/mp4' : 'image/jpeg');
        if (is_string($binary) && $binary !== '') {
            PersistentMediaStore::put((string) $storedPath, $binary, $contentType);
        }

        return ApiResponse::success([
            'url' => "/api/v1/after-sales/media/{$filename}",
            'storage_url' => '/storage/' . ltrim((string) $storedPath, '/'),
            'path' => $storedPath,
            'filename' => $filename,
            'content_type' => $contentType,
            'size_bytes' => (int) ($file->getSize() ?: 0),
        ], 201, ['message' => 'Berkas bukti berhasil diunggah.']);
    }

    public function show(string $filename): Response
    {
        if (!preg_match('/^[A-Za-z0-9._-]{1,128}$/', $filename) || str_contains($filename, '..')) {
            return ApiResponse::error('MEDIA_FILENAME_INVALID', 'Nama file tidak valid.', 400);
        }

        $storageKey = "after_sales_media/{$filename}";
        $baseDir = realpath(Storage::disk('public')->path('after_sales_media'));
        $fullPath = realpath(Storage::disk('public')->path($storageKey));
        if (
            $baseDir !== false
            && $fullPath !== false
            && str_starts_with($fullPath, $baseDir . DIRECTORY_SEPARATOR)
            && is_file($fullPath)
        ) {
            $mime = mime_content_type($fullPath) ?: 'application/octet-stream';

            return response()->file($fullPath, [
                'Content-Type' => $mime,
                'Access-Control-Allow-Origin' => '*',
                'X-Content-Type-Options' => 'nosniff',
                'Cache-Control' => 'public, max-age=86400',
                'Accept-Ranges' => 'bytes',
            ]);
        }

        $blob = PersistentMediaStore::restoreToDisk('public', $storageKey, $storageKey);
        if ($blob === null) {
            return ApiResponse::error('MEDIA_NOT_FOUND', 'Berkas media tidak ditemukan.', 404);
        }

        return response($blob['content'], 200, [
            'Content-Type' => $blob['mime_type'],
            'Access-Control-Allow-Origin' => '*',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'public, max-age=86400',
            'Accept-Ranges' => 'bytes',
        ]);
    }
}
