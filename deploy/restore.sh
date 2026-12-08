#!/usr/bin/env bash
# Gym Business OS - restore a backup made by deploy/backup.sh.
#
#   deploy/restore.sh /var/backups/gymos/20261208_023000            # into the live DB (asks first)
#   RESTORE_DB=gymos_check deploy/restore.sh <folder>                # into a separate DB to test a backup
#
# Steps it runs:
#   1. checks SHA256SUMS
#   2. decrypts db.sql.gz.enc with the same passphrase file and loads it into $RESTORE_DB
#   3. if files.tar.gz.enc exists and RESTORE_FILES=1, unpacks it into the uploads volume
# Practise a test restore every month: a backup you never restored is only a hope.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
[ -f "$HERE/.env" ] && set -a && . "$HERE/.env" && set +a

SRC="${1:?usage: restore.sh <backup folder>}"
PASS_FILE="${BACKUP_PASSPHRASE_FILE:-/root/.gymos-backup-pass}"
MODE="${BACKUP_MODE:-docker}"
TARGET="${RESTORE_DB:-${DB_DATABASE:-gym_business_os}}"
COMPOSE="docker compose -f $HERE/docker-compose.yml"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

(cd "$SRC" && sha256sum -c SHA256SUMS)

if [ "$TARGET" = "${DB_DATABASE:-gym_business_os}" ] && [ "${YES:-}" != "1" ]; then
  read -r -p "This REPLACES the live database '$TARGET'. Stop the app first. Type RESTORE to go on: " ok
  [ "$ok" = "RESTORE" ] || { echo "Stopped."; exit 1; }
fi

decrypt() { openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass "file:$PASS_FILE" -in "$1"; }

log "Loading database into '$TARGET'"
if [ "$MODE" = "docker" ]; then
  $COMPOSE exec -T mysql sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" -e "CREATE DATABASE IF NOT EXISTS \`$0\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"' "$TARGET"
  decrypt "$SRC/db.sql.gz.enc" | gunzip | $COMPOSE exec -T mysql sh -c 'exec mysql -u root -p"$MYSQL_ROOT_PASSWORD" "$0"' "$TARGET"
else
  M=("${MYSQL:-mysql}" -h "${DB_HOST:-127.0.0.1}" -P "${DB_PORT:-3306}" -u "${DB_USERNAME:-gym_user}")
  MYSQL_PWD="${DB_PASSWORD:-}" "${M[@]}" -e "CREATE DATABASE IF NOT EXISTS \`$TARGET\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
  decrypt "$SRC/db.sql.gz.enc" | gunzip | MYSQL_PWD="${DB_PASSWORD:-}" "${M[@]}" "$TARGET"
fi

if [ -f "$SRC/files.tar.gz.enc" ] && [ "${RESTORE_FILES:-0}" = "1" ]; then
  log "Restoring uploaded files"
  if [ "$MODE" = "docker" ]; then
    decrypt "$SRC/files.tar.gz.enc" | docker run --rm -i -v gymos_public_files:/data alpine tar -C /data -xzf -
  else
    mkdir -p "${FILES_DIR:?set FILES_DIR}" && decrypt "$SRC/files.tar.gz.enc" | tar -C "$FILES_DIR" -xzf -
  fi
fi

log "Restore finished into '$TARGET'. Then run: php artisan migrate --force (in case the backup is older than the code)."
