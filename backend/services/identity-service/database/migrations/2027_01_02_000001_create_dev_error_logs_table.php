<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Shared unprefixed table `dev_error_logs` used by all 10 backend microservices
     * and the Next.js Developer Portal (/dev) so production errors from both Vercel
     * and EthioDeploy are readable in one place.
     */
    public function up(): void
    {
        $driver = DB::getDriverName();

        if ($driver === 'sqlite') {
            DB::statement(<<<'SQL'
                CREATE TABLE IF NOT EXISTS dev_error_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    event_uid VARCHAR(64) NOT NULL UNIQUE,
                    source VARCHAR(24) NOT NULL,
                    service_id VARCHAR(48) NOT NULL,
                    service_name VARCHAR(64) NOT NULL,
                    level VARCHAR(16) NOT NULL DEFAULT 'ERROR',
                    kind VARCHAR(32) NOT NULL DEFAULT 'EXCEPTION',
                    http_status INTEGER NULL,
                    error_code VARCHAR(100) NULL,
                    request_id VARCHAR(100) NULL,
                    correlation_id VARCHAR(100) NULL,
                    method VARCHAR(16) NULL,
                    endpoint VARCHAR(500) NULL,
                    page_route VARCHAR(255) NULL,
                    actor_id VARCHAR(64) NULL,
                    actor_role VARCHAR(64) NULL,
                    file_location VARCHAR(500) NULL,
                    message TEXT NOT NULL,
                    stack_trace TEXT NULL,
                    context_json TEXT NULL,
                    duration_ms INTEGER NULL,
                    resolved INTEGER NOT NULL DEFAULT 0,
                    resolved_at DATETIME NULL,
                    environment VARCHAR(32) NOT NULL DEFAULT 'production',
                    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
            SQL);

            DB::statement('CREATE INDEX IF NOT EXISTS idx_dev_error_logs_created_at ON dev_error_logs (created_at)');
            DB::statement('CREATE INDEX IF NOT EXISTS idx_dev_error_logs_source ON dev_error_logs (source)');
            DB::statement('CREATE INDEX IF NOT EXISTS idx_dev_error_logs_service_id ON dev_error_logs (service_id)');
            DB::statement('CREATE INDEX IF NOT EXISTS idx_dev_error_logs_level ON dev_error_logs (level)');
            DB::statement('CREATE INDEX IF NOT EXISTS idx_dev_error_logs_resolved ON dev_error_logs (resolved)');
            DB::statement('CREATE INDEX IF NOT EXISTS idx_dev_error_logs_request_id ON dev_error_logs (request_id)');
            return;
        }

        DB::statement(<<<'SQL'
            CREATE TABLE IF NOT EXISTS dev_error_logs (
                id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                event_uid VARCHAR(64) NOT NULL,
                source VARCHAR(24) NOT NULL,
                service_id VARCHAR(48) NOT NULL,
                service_name VARCHAR(64) NOT NULL,
                level VARCHAR(16) NOT NULL DEFAULT 'ERROR',
                kind VARCHAR(32) NOT NULL DEFAULT 'EXCEPTION',
                http_status SMALLINT UNSIGNED NULL,
                error_code VARCHAR(100) NULL,
                request_id VARCHAR(100) NULL,
                correlation_id VARCHAR(100) NULL,
                method VARCHAR(16) NULL,
                endpoint VARCHAR(500) NULL,
                page_route VARCHAR(255) NULL,
                actor_id VARCHAR(64) NULL,
                actor_role VARCHAR(64) NULL,
                file_location VARCHAR(500) NULL,
                message TEXT NOT NULL,
                stack_trace MEDIUMTEXT NULL,
                context_json LONGTEXT NULL,
                duration_ms INT UNSIGNED NULL,
                resolved TINYINT(1) NOT NULL DEFAULT 0,
                resolved_at TIMESTAMP NULL DEFAULT NULL,
                environment VARCHAR(32) NOT NULL DEFAULT 'production',
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                UNIQUE KEY uk_dev_error_logs_event_uid (event_uid),
                KEY idx_dev_error_logs_created_at (created_at),
                KEY idx_dev_error_logs_source (source),
                KEY idx_dev_error_logs_service_id (service_id),
                KEY idx_dev_error_logs_level (level),
                KEY idx_dev_error_logs_resolved (resolved),
                KEY idx_dev_error_logs_request_id (request_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        SQL);
    }

    public function down(): void
    {
        DB::statement('DROP TABLE IF EXISTS dev_error_logs');
    }
};
