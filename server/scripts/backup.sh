#!/bin/sh
set -eu
umask 077

backup_dir="${BACKUP_DIR:-/opt/omanbus/backups}"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
install -d -m 700 "$backup_dir"
docker compose exec -T db pg_dump -U omanbus -d omanbus -Fc > "$backup_dir/omanbus-$stamp.dump"
chmod 600 "$backup_dir/omanbus-$stamp.dump"
find "$backup_dir" -type f -name 'omanbus-*.dump' -mtime +14 -delete
