<?php
declare(strict_types=1);

function assertServioDatabaseAllowed(array $connections, array $allowedSchemas): void
{
    if ($connections === [] || $allowedSchemas === []) {
        throw new RuntimeException('Missing connection or allowlist.');
    }
    foreach ($connections as $name => $connection) {
        if (!is_array($connection)
            || !in_array($connection['driver'] ?? null, ['mysql', 'mariadb'], true)
            || !in_array($connection['host'] ?? null, ['127.0.0.1', 'localhost', '::1'], true)
            || !in_array($connection['database'] ?? null, $allowedSchemas, true)
            || !empty($connection['url'])
            || !empty($connection['unix_socket'])
            || isset($connection['read'])
            || isset($connection['write'])) {
            throw new RuntimeException('Unsafe database connection: '.(string) $name);
        }
    }
}
