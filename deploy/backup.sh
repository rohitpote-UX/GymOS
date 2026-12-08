#!/usr/bin/env bash
# Gym Business OS - nightly encrypted backup with 14-day rotation.
#
# What it saves (one folder per night in $BACKUP_DIR):
#   db.sql.gz.enc      full MySQL dump (consistent, no table locks), gzip, AES-256 encrypted
#   files.tar.gz.enc   uploaded photos/receipts/videos (public_files volume), encrypted
#   SHA256SUMS         checksums of the two files above
#
# Setup on the server (once):
#   openssl rand -base64 32 > /root/.gymos-backup-pass && chmod 600 /root/.gymos-backup-pass
#   Keep a copy of that passphrase somewhere safe OFF the server. Without it backups cannot be read.
#   crontab -e  ->  30 2 * * * /srv/gymos/deploy/backup.sh >> /var/log/gymos-backup.log 2>&1
#
# Copy $BACKUP_DIR to another place every day (rsync/rclone to object storage). A backup that
# lives only on the same server is lost together with it.
#
# Restore: see deploy/restore.sh (it reverses every step here).
#
# Modes:
#   BACKUP_MODE=docker (default) dumps through `docker compose exec mysql` (MySQL has no public port).
#   BACKUP_MODE=direct uses mysqldump on PATH with DB_HOST/DB_PORT (for non-Docker installs and tests).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
[ -f "$HERE/.env" ] && set -a && . "$HERE/.env" && set +a

BACKUP_DIR="${BACKUP_DIR:-/var/backups/gymos}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
PASS_FILE="${BACKUP_PASSPHRASE_FILE:-/root/.gymos-backup-pass}"
MODE="${BACKUP_MODE:-docker}"
DB_NAME="${DB_DATABASE:-gym_business_os}"
COMPOSE="docker compose -f $HERE/docker-compose.yml"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }
fail() { log "ERROR: $*"; exit 1; }

[ -r "$PASS_FILE" ] || fail "passphrase file $PASS_FILE not readable"
command -v openssl >/dev/null || fail "openssl not installed"

STAMP="$(date +%Y%m%d_%H%M%S)"
OUT="$BACKUP_DIR/$STAMP"
umask 077
mkdir -p "$OUT"

encrypt() { openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass "file:$PASS_FILE" -out "$1"; }

DUMP_ARGS=(--single-transaction --quick --routines --triggers --no-tablespaces --default-character-set=utf8mb4)

log "Dumping database $DB_NAME ($MODE)"
if [ "$MODE" = "docker" ]; then
  $COMPOSE exec -T mysql sh -c 'exec mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" "$@"' sh "${DUMP_ARGS[@]}" "$DB_NAME" \
    | gzip -9 | encrypt "$OUT/db.sql.gz.enc"
else
  MYSQL_PWD="${DB_PASSWORD:-}" "${MYSQLDUMP:-mysqldump}" -h "${DB_HOST:-127.0.0.1}" -P "${DB_PORT:-3306}" \
    -u "${DB_USERNAME:-gym_user}" "${DUMP_ARGS[@]}" "$DB_NAME" | gzip -9 | encrypt "$OUT/db.sql.gz.enc"
fi

# Uploaded files: only in Docker mode (the volume), or from FILES_DIR if given.
if [ "$MODE" = "docker" ]; then
  log "Saving uploaded files"
  docker run --rm -v gymos_public_files:/data:ro alpine tar -C /data -czf - . | encrypt "$OUT/files.tar.gz.enc"
elif [ -n "${FILES_DIR:-}" ] && [ -d "$FILES_DIR" ]; then
  log "Saving uploaded files from $FILES_DIR"
  tar -C "$FILES_DIR" -czf - . | encrypt "$OUT/files.tar.gz.enc"
fi

(cd "$OUT" && sha256sum ./*.enc > SHA256SUMS)

# A dump that is suspiciously small usually means mysqldump failed halfway.
SIZE=$(wc -c < "$OUT/db.sql.gz.enc")
[ "$SIZE" -gt 1024 ] || fail "database backup is only $SIZE bytes - check mysqldump output"
log "Backup done: $OUT ($(du -sh "$OUT" | cut -f1))"

log "Removing backups older than $KEEP_DAYS days"
find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -name '20*_*' -mtime +"$KEEP_DAYS" -print -exec rm -rf {} +
log "Rotation done"
