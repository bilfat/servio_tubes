<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Database\MySqlConnection;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/** Resolve existing cross-service lookups inside the current unified schema. */
final class UnifiedTables
{
    private const PREFIXES = [
        'identity' => 'id_', 'category' => 'cat_', 'product' => 'prod_',
        'service' => 'svc_', 'order_barang' => 'ob_', 'order_jasa' => 'oj_',
        'finance' => 'fin_', 'after_sales' => 'as_', 'chat' => 'chat_', 'notification' => 'notif_',
    ];

    public static function table(string $owner, string $table): Builder
    {
        if (!isset(self::PREFIXES[$owner]) || !preg_match('/^[a-z][a-z0-9_]*(?: as [a-z][a-z0-9_]*)?$/D', $table)) {
            throw new \InvalidArgumentException('Invalid unified table reference.');
        }
        $parts = explode(' as ', $table, 2);
        $physical = self::PREFIXES[$owner].$parts[0].(isset($parts[1]) ? ' as '.$parts[1] : '');
        $default = DB::connection();
        $connection = new MySqlConnection(
            $default->getPdo(), $default->getDatabaseName(), '',
            array_merge($default->getConfig(), ['prefix' => ''])
        );
        return $connection->table($physical);
    }
}
