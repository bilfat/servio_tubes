#!/bin/sh
set -eu

export PORT="${PORT:-8080}"

# Bridge EthioDeploy's DATABASE_URL into Laravel 12's DB_URL and default MySQL driver
if [ -z "${DB_URL:-}" ] && [ -n "${DATABASE_URL:-}" ]; then
    export DB_URL="$DATABASE_URL"
fi

if [ -z "${DB_CONNECTION:-}" ] && [ -n "${DB_URL:-}" ]; then
    case "$DB_URL" in
        mysql:*|mysql2:*)        export DB_CONNECTION="mysql" ;;
        mariadb:*)               export DB_CONNECTION="mariadb" ;;
        postgres:*|postgresql:*) export DB_CONNECTION="pgsql" ;;
    esac
fi

# Prevent 8 services without sessions/cache tables from defaulting to 'database' driver
export SESSION_DRIVER="${SESSION_DRIVER:-file}"
export CACHE_STORE="${CACHE_STORE:-file}"

# Route internal service-to-service HTTP calls through local Nginx prefix routes unless explicitly overridden
export IDENTITY_INTERNAL_BASE_URL="${IDENTITY_INTERNAL_BASE_URL:-http://127.0.0.1:${PORT}/identity-service}"
export CATEGORY_INTERNAL_BASE_URL="${CATEGORY_INTERNAL_BASE_URL:-http://127.0.0.1:${PORT}/category-service}"
export PRODUCT_INTERNAL_BASE_URL="${PRODUCT_INTERNAL_BASE_URL:-http://127.0.0.1:${PORT}/product-service}"
export SERVICE_INTERNAL_BASE_URL="${SERVICE_INTERNAL_BASE_URL:-http://127.0.0.1:${PORT}/service-service}"
export ORDER_BARANG_INTERNAL_BASE_URL="${ORDER_BARANG_INTERNAL_BASE_URL:-http://127.0.0.1:${PORT}/order-barang-service}"
export ORDER_INTERNAL_BASE_URL="${ORDER_INTERNAL_BASE_URL:-http://127.0.0.1:${PORT}/order-barang-service}"
export FINANCE_INTERNAL_BASE_URL="${FINANCE_INTERNAL_BASE_URL:-http://127.0.0.1:${PORT}/finance-service}"
export ORDER_JASA_INTERNAL_BASE_URL="${ORDER_JASA_INTERNAL_BASE_URL:-http://127.0.0.1:${PORT}/order-jasa-service}"
export DISPUTE_INTERNAL_BASE_URL="${DISPUTE_INTERNAL_BASE_URL:-http://127.0.0.1:${PORT}/order-jasa-service}"
export AFTER_SALES_INTERNAL_BASE_URL="${AFTER_SALES_INTERNAL_BASE_URL:-http://127.0.0.1:${PORT}/after-sales-service}"
export SUPPORT_INTERNAL_BASE_URL="${SUPPORT_INTERNAL_BASE_URL:-http://127.0.0.1:${PORT}/chat-service}"
export NOTIFICATION_INTERNAL_BASE_URL="${NOTIFICATION_INTERNAL_BASE_URL:-http://127.0.0.1:${PORT}/notification-service}"

# Ensure PHP-FPM receives system environment variables (DATABASE_URL, DB_URL, APP_KEY, etc.)
WWW_CONF="/usr/local/etc/php-fpm.d/www.conf"
if [ -f "$WWW_CONF" ]; then
    if grep -qE '^[;[:space:]]*clear_env[[:space:]]*=' "$WWW_CONF"; then
        sed -i -E 's/^[;[:space:]]*clear_env[[:space:]]*=.*/clear_env = no/' "$WWW_CONF"
    else
        echo "clear_env = no" >> "$WWW_CONF"
    fi
fi

SERVICES_ORDER="identity-service category-service product-service service-service order-barang-service finance-service order-jasa-service after-sales-service chat-service notification-service"

get_table_prefix() {
    case "$1" in
        after-sales-service) echo "as_" ;;
        category-service) echo "cat_" ;;
        chat-service) echo "chat_" ;;
        finance-service) echo "fin_" ;;
        identity-service) echo "id_" ;;
        notification-service) echo "notif_" ;;
        order-barang-service) echo "ob_" ;;
        order-jasa-service) echo "oj_" ;;
        product-service) echo "prod_" ;;
        service-service) echo "svc_" ;;
        *) echo "" ;;
    esac
}

run_in_service() {
    svc_dir="$1"
    svc_name="$(basename "$svc_dir")"
    svc_prefix="$(get_table_prefix "$svc_name")"
    shift

    (
        cd "$svc_dir"
        if [ -n "$svc_prefix" ] && [ -z "${DB_TABLE_PREFIX:-}" ]; then
            if [ ! -f "${svc_dir}/.env" ] || ! grep -qE '^DB_TABLE_PREFIX=.+' "${svc_dir}/.env"; then
                export DB_TABLE_PREFIX="$svc_prefix"
            fi
        fi
        "$@"
    )
}

# 1. Warm up Laravel config/route caches safely per service
for svc_name in $SERVICES_ORDER; do
    dir="/var/www/${svc_name}"
    if [ -f "${dir}/artisan" ]; then
        rm -f "${dir}/bootstrap/cache/config.php" "${dir}/bootstrap/cache/routes-"*.php

        if [ -f "${dir}/.env" ] || [ -n "${APP_KEY:-}" ]; then
            run_in_service "$dir" php artisan config:cache || echo "[start.sh] WARN: config:cache skipped for ${svc_name}"
            run_in_service "$dir" php artisan route:cache 2>/dev/null || echo "[start.sh] INFO: route:cache skipped for ${svc_name} (closure routes present)"
        else
            echo "[start.sh] WARN: Skipping config:cache for ${svc_name} (.env missing and APP_KEY not set)"
        fi
    fi
done

# 2. Optional safe sequential auto-migrations when RUN_MIGRATIONS="true"
if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
    echo "[start.sh] RUN_MIGRATIONS=true, running database migrations sequentially..."
    for svc_name in $SERVICES_ORDER; do
        dir="/var/www/${svc_name}"
        if [ -f "${dir}/artisan" ]; then
            svc_prefix="$(get_table_prefix "$svc_name")"
            echo "[start.sh] Migrating ${svc_name} (prefix=${svc_prefix})..."
            if ! run_in_service "$dir" php artisan migrate --force --no-interaction; then
                echo "[start.sh] ERROR: Migration failed for ${svc_name}; continuing startup so container remains available." >&2
            fi
        fi
    done
fi

# Re-apply ownership after root-executed artisan cache/migration steps
for svc_name in $SERVICES_ORDER; do
    dir="/var/www/${svc_name}"
    if [ -f "${dir}/artisan" ]; then
        chown -R www-data:www-data "${dir}/storage" "${dir}/bootstrap/cache"
    fi
done

# 3. Render Nginx configuration with runtime PORT and validate
mkdir -p /run/nginx /var/log/nginx /var/lib/nginx/tmp
chown -R www-data:www-data /run/nginx /var/log/nginx /var/lib/nginx
envsubst '${PORT}' < /etc/nginx/nginx.conf.template > /etc/nginx/nginx.conf
nginx -t

# 4. Start PHP-FPM in background and Nginx in foreground
echo "[start.sh] Starting PHP-FPM..."
php-fpm -t
php-fpm -D

echo "[start.sh] Starting Nginx on port ${PORT}..."
exec nginx -g "daemon off;"
