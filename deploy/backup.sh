#!/bin/sh
# Copia de seguridad de la BD del VPS → deploy/backups/AAAA-MM-DD_HHMM.sql.gz (conserva 14 días).
# Programar a diario (crontab -e):  0 3 * * * cd /opt/AMINO-ONE && sh deploy/backup.sh
set -e
cd "$(dirname "$0")/.."
mkdir -p deploy/backups
FILE="deploy/backups/$(date +%F_%H%M).sql.gz"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner' | gzip > "$FILE"
find deploy/backups -name '*.sql.gz' -mtime +14 -delete
echo "Respaldo: $FILE"
