#!/bin/sh
# Builds Laravel's config/route/view caches from this container's environment, then runs the command.
set -e
cd /var/www/backend
if [ "${APP_ENV:-production}" = "production" ] && [ "${APP_DEBUG:-false}" = "true" ]; then
  echo "Refusing to start: APP_DEBUG=true in production would show error details to users." >&2
  exit 1
fi
php artisan optimize >/dev/null
exec "$@"
