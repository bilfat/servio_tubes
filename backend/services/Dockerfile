FROM php:8.3-fpm-alpine

ENV COMPOSER_ALLOW_SUPERUSER=1 \
    COMPOSER_MEMORY_LIMIT=-1

# Runtime dependencies + PHP extensions for Laravel 12 + MySQL 8 + Nginx
RUN apk add --no-cache \
        nginx \
        gettext \
        curl \
        unzip \
        git \
        libzip \
        oniguruma \
        libxml2 \
    && apk add --no-cache --virtual .build-deps \
        $PHPIZE_DEPS \
        libzip-dev \
        oniguruma-dev \
        libxml2-dev \
        curl-dev \
    && for ext in mbstring xml curl; do \
        php -m | grep -qi "^${ext}$" || docker-php-ext-install -j"$(nproc)" "$ext"; \
    done \
    && docker-php-ext-install -j"$(nproc)" \
        pdo_mysql \
        bcmath \
        zip \
        opcache \
        pcntl \
    && apk del .build-deps \
    && rm -rf /var/cache/apk/* /tmp/*

# Install Composer 2
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# PHP & OPcache production tuning for low-RAM containers (256MB-512MB)
RUN { \
        echo "memory_limit = 96M"; \
        echo "upload_max_filesize = 10M"; \
        echo "post_max_size = 12M"; \
        echo "expose_php = Off"; \
        echo "realpath_cache_size = 4096K"; \
        echo "realpath_cache_ttl = 600"; \
        echo "opcache.enable = 1"; \
        echo "opcache.memory_consumption = 96"; \
        echo "opcache.interned_strings_buffer = 12"; \
        echo "opcache.max_accelerated_files = 65407"; \
        echo "opcache.validate_timestamps = 0"; \
        echo "opcache.save_comments = 1"; \
        echo "opcache.fast_shutdown = 1"; \
    } > /usr/local/etc/php/conf.d/99-servio.ini

# PHP-FPM pool tuning: isolate identity-service (:9001) and finance-service (:9002)
# onto dedicated ondemand pools so S2S calls from order/product/chat workers in [www] (:9000) can never deadlock.
RUN { \
        echo "[www]"; \
        echo "user = www-data"; \
        echo "group = www-data"; \
        echo "listen = 127.0.0.1:9000"; \
        echo "clear_env = no"; \
        echo "pm = ondemand"; \
        echo "pm.max_children = 5"; \
        echo "pm.process_idle_timeout = 45s"; \
        echo "pm.max_requests = 300"; \
        echo "request_terminate_timeout = 40s"; \
        echo "access.log = /dev/null"; \
        echo "catch_workers_output = yes"; \
        echo "decorate_workers_output = no"; \
        echo "php_admin_flag[log_errors] = on"; \
        echo "php_admin_value[error_log] = /proc/self/fd/2"; \
        echo ""; \
        echo "[identity]"; \
        echo "user = www-data"; \
        echo "group = www-data"; \
        echo "listen = 127.0.0.1:9001"; \
        echo "clear_env = no"; \
        echo "pm = ondemand"; \
        echo "pm.max_children = 3"; \
        echo "pm.process_idle_timeout = 45s"; \
        echo "pm.max_requests = 300"; \
        echo "request_terminate_timeout = 20s"; \
        echo "access.log = /dev/null"; \
        echo "catch_workers_output = yes"; \
        echo "decorate_workers_output = no"; \
        echo "php_admin_flag[log_errors] = on"; \
        echo "php_admin_value[error_log] = /proc/self/fd/2"; \
        echo ""; \
        echo "[finance]"; \
        echo "user = www-data"; \
        echo "group = www-data"; \
        echo "listen = 127.0.0.1:9002"; \
        echo "clear_env = no"; \
        echo "pm = ondemand"; \
        echo "pm.max_children = 3"; \
        echo "pm.process_idle_timeout = 45s"; \
        echo "pm.max_requests = 300"; \
        echo "request_terminate_timeout = 35s"; \
        echo "access.log = /dev/null"; \
        echo "catch_workers_output = yes"; \
        echo "decorate_workers_output = no"; \
        echo "php_admin_flag[log_errors] = on"; \
        echo "php_admin_value[error_log] = /proc/self/fd/2"; \
    } > /usr/local/etc/php-fpm.d/zz-servio.conf \
    && if [ -f /usr/local/etc/php-fpm.d/www.conf ]; then \
        sed -i -E 's/^[;[:space:]]*clear_env[[:space:]]*=.*/clear_env = no/' /usr/local/etc/php-fpm.d/www.conf; \
    fi

WORKDIR /var/www

# Copy all microservices & root config files
COPY . /var/www/

# Place Nginx template and startup script outside webroot
RUN mv /var/www/nginx.conf /etc/nginx/nginx.conf.template \
    && mv /var/www/start.sh /usr/local/bin/start.sh \
    && rm -f /var/www/Dockerfile /var/www/.env.example \
    && sed -i 's/\r$//' /etc/nginx/nginx.conf.template /usr/local/bin/start.sh \
    && chmod +x /usr/local/bin/start.sh \
    && mkdir -p /run/nginx /var/log/nginx /var/lib/nginx/tmp \
    && chown -R www-data:www-data /run/nginx /var/log/nginx /var/lib/nginx

# Install production Composer dependencies and fix permissions for every Laravel service
RUN for dir in /var/www/*/; do \
        if [ -f "${dir}composer.json" ]; then \
            echo "=== Installing Composer packages for ${dir} ==="; \
            rm -rf "${dir}bootstrap/cache/"*.php "${dir}public/storage"; \
            mkdir -p \
                "${dir}storage/app/public" \
                "${dir}storage/app/private" \
                "${dir}storage/framework/cache/data" \
                "${dir}storage/framework/sessions" \
                "${dir}storage/framework/views" \
                "${dir}storage/logs" \
                "${dir}bootstrap/cache"; \
            composer install \
                --working-dir="${dir}" \
                --no-dev \
                --optimize-autoloader \
                --no-interaction \
                --prefer-dist; \
            ln -sfn ../storage/app/public "${dir}public/storage"; \
            chown -R www-data:www-data "${dir}storage" "${dir}bootstrap/cache"; \
            chmod -R 775 "${dir}storage" "${dir}bootstrap/cache"; \
        fi; \
    done \
    && rm -rf /root/.composer/cache /tmp/*

EXPOSE 8080

CMD ["/usr/local/bin/start.sh"]
