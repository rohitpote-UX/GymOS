# Gym Business OS - Laravel API image (php-fpm). Used by app, queue and scheduler.
# Build from the repo root:  docker compose -f deploy/docker-compose.yml build
FROM composer:2 AS vendor
WORKDIR /app
COPY backend/composer.json backend/composer.lock ./
RUN composer install --no-dev --no-interaction --no-scripts --no-autoloader --prefer-dist
COPY backend/ ./
RUN composer dump-autoload --no-dev --optimize --classmap-authoritative

FROM php:8.2-fpm-alpine
# Extensions the app needs: MySQL, bcmath (money), intl, gd (photos), zip, opcache, pcntl (queue signals).
RUN apk add --no-cache icu-libs libzip libpng libjpeg-turbo freetype \
    && apk add --no-cache --virtual .build $PHPIZE_DEPS icu-dev libzip-dev libpng-dev libjpeg-turbo-dev freetype-dev \
    && docker-php-ext-configure gd --with-jpeg --with-freetype \
    && docker-php-ext-install -j"$(nproc)" pdo_mysql bcmath intl gd zip opcache pcntl \
    && apk del .build

COPY deploy/php/opcache.ini /usr/local/etc/php/conf.d/zz-opcache.ini
COPY deploy/php/app.ini /usr/local/etc/php/conf.d/zz-app.ini

WORKDIR /var/www/backend
COPY --from=vendor --chown=www-data:www-data /app /var/www/backend
COPY deploy/php/entrypoint.sh /usr/local/bin/gymos-entrypoint
RUN chmod 755 /usr/local/bin/gymos-entrypoint \
    && mkdir -p storage/app/public storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache

# Never run as root.
USER www-data
EXPOSE 9000
ENTRYPOINT ["gymos-entrypoint"]
CMD ["php-fpm"]
