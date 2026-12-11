#!/bin/sh
set -eu
umask 077

backup_dir="${BACKUP_DIR:-/opt/rased/backups}"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
install -d -m 700 "$backup_dir"
docker compose exec -T db pg_dump -U rased -d rased -Fc > "$backup_dir/rased-$stamp.dump"
chmod 600 "$backup_dir/rased-$stamp.dump"
find "$backup_dir" -type f -name 'rased-*.dump' -mtime +14 -delete
