#!/bin/bash
# Ночная копия базы PocketBase (в дополнение к бэкапам Beget). Хранится 7 дней.
# sqlite3 .backup делает целую копию даже пока сервер пишет в базу.
set -euo pipefail
D=/var/backups/pocketbase; mkdir -p $D
stamp=$(date +%F)
for db in data auxiliary; do
  [ -f /opt/pocketbase/pb_data/$db.db ] || continue
  sqlite3 /opt/pocketbase/pb_data/$db.db ".backup '$D/$db-$stamp.db'"
  gzip -f "$D/$db-$stamp.db"
done
find $D -name '*.db.gz' -mtime +7 -delete
echo "$(date '+%F %T') backup ok: $(ls $D | wc -l) files"
