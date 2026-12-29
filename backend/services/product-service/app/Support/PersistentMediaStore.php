<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

/**
 * Persists uploaded media binaries in the service database so assets survive
 * ephemeral container restarts and redeploys across EthioDeploy.
 */
class PersistentMediaStore
{
    private static array $ensuredTables = [];

    public static function ensureTable(): bool
    {
        $conn = DB::connection();
        $prefix = $conn->getTablePrefix();
        $physicalTable = $prefix . 'media_blobs';
        $cacheKey = $conn->getName() . ':' . $physicalTable;

        if (!app()->runningUnitTests() && (self::$ensuredTables[$cacheKey] ?? false)) {
            return true;
        }

        try {
            if (Schema::hasTable('media_blobs')) {
                self::$ensuredTables[$cacheKey] = true;
                return true;
            }

            if ($conn->transactionLevel() > 0) {
                return false;
            }

            $driver = $conn->getDriverName();
            if ($driver === 'sqlite') {
                $conn->statement(
                    "CREATE TABLE IF NOT EXISTS {$physicalTable} ("
                    . "storage_key TEXT PRIMARY KEY, "
                    . "mime_type TEXT NOT NULL DEFAULT 'application/octet-stream', "
                    . "size_bytes INTEGER NOT NULL DEFAULT 0, "
                    . "content_base64 TEXT NOT NULL, "
                    . "created_at DATETIME NULL, "
                    . "updated_at DATETIME NULL"
                    . ")"
                );
            } else {
                $conn->statement(
                    "CREATE TABLE IF NOT EXISTS `{$physicalTable}` ("
                    . "`storage_key` VARCHAR(255) NOT NULL PRIMARY KEY, "
                    . "`mime_type` VARCHAR(128) NOT NULL DEFAULT 'application/octet-stream', "
                    . "`size_bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0, "
                    . "`content_base64` LONGTEXT NOT NULL, "
                    . "`created_at` TIMESTAMP NULL DEFAULT NULL, "
                    . "`updated_at` TIMESTAMP NULL DEFAULT NULL"
                    . ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
                );
            }

            self::$ensuredTables[$cacheKey] = true;
            return true;
        } catch (\Throwable $e) {
            Log::warning('PersistentMediaStore ensureTable failed: ' . $e->getMessage());
            return false;
        }
    }

    public static function put(string $storageKey, string $binaryContent, string $mimeType = 'application/octet-stream'): bool
    {
        $normalizedKey = ltrim($storageKey, '/');
        if ($normalizedKey === '' || $binaryContent === '') {
            return false;
        }

        if (!self::ensureTable()) {
            return false;
        }

        try {
            $now = now()->format('Y-m-d H:i:s');
            DB::table('media_blobs')->updateOrInsert(
                ['storage_key' => $normalizedKey],
                [
                    'mime_type' => $mimeType !== '' ? $mimeType : 'application/octet-stream',
                    'size_bytes' => strlen($binaryContent),
                    'content_base64' => base64_encode($binaryContent),
                    'created_at' => $now,
                    'updated_at' => $now,
                ]
            );
            return true;
        } catch (\Throwable $e) {
            Log::warning('PersistentMediaStore put failed: ' . $e->getMessage(), [
                'storage_key' => $normalizedKey,
            ]);
            return false;
        }
    }

    /**
     * @return array{content: string, mime_type: string, size_bytes: int}|null
     */
    public static function get(string $storageKey): ?array
    {
        $normalizedKey = ltrim($storageKey, '/');
        if ($normalizedKey === '' || !self::ensureTable()) {
            return null;
        }

        try {
            $row = DB::table('media_blobs')->where('storage_key', $normalizedKey)->first();
            if (!$row || empty($row->content_base64)) {
                return null;
            }

            $decoded = base64_decode((string) $row->content_base64, true);
            if ($decoded === false) {
                return null;
            }

            return [
                'content' => $decoded,
                'mime_type' => (string) ($row->mime_type ?: 'application/octet-stream'),
                'size_bytes' => (int) ($row->size_bytes ?: strlen($decoded)),
            ];
        } catch (\Throwable $e) {
            Log::warning('PersistentMediaStore get failed: ' . $e->getMessage(), [
                'storage_key' => $normalizedKey,
            ]);
            return null;
        }
    }

    /**
     * Fetches media from database and restores it onto the local disk cache if possible.
     *
     * @return array{content: string, mime_type: string, size_bytes: int}|null
     */
    public static function restoreToDisk(string $disk, string $diskPath, string $storageKey): ?array
    {
        $blob = self::get($storageKey);
        if ($blob === null) {
            return null;
        }

        try {
            Storage::disk($disk)->put(ltrim($diskPath, '/'), $blob['content']);
        } catch (\Throwable) {
            // Non-fatal: caller can stream $blob['content'] directly
        }

        return $blob;
    }

    public static function delete(string $storageKey): void
    {
        $normalizedKey = ltrim($storageKey, '/');
        if ($normalizedKey === '' || !self::ensureTable()) {
            return;
        }

        try {
            DB::table('media_blobs')->where('storage_key', $normalizedKey)->delete();
        } catch (\Throwable $e) {
            Log::warning('PersistentMediaStore delete failed: ' . $e->getMessage());
        }
    }
}
