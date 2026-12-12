#!/bin/bash
# Простое наблюдение: место на диске, память, живы ли службы. Пишет в журнал (journalctl -t sechenia-health)
# и, если что-то не так, кладёт предупреждение в /var/log/sechenia-alert.log и в motd (видно при входе по SSH).
used=$(df --output=pcent / | tail -1 | tr -dc 0-9)
msg=""
[ "$used" -ge 85 ] && msg+="диск занят на ${used}% "
for s in pocketbase caddy; do systemctl is-active -q $s || msg+="служба $s не работает "; done
curl -fsS -m 5 http://127.0.0.1:8090/api/health >/dev/null || msg+="API не отвечает "
last=$(ls -t /var/backups/pocketbase/data-*.db.gz 2>/dev/null | head -1)
[ -n "$last" ] && [ $(( ($(date +%s) - $(stat -c %Y "$last")) / 3600 )) -gt 30 ] && msg+="копия базы старше суток "
if [ -n "$msg" ]; then
  logger -t sechenia-health "ВНИМАНИЕ: $msg"
  echo "$(date '+%F %T') $msg" >> /var/log/sechenia-alert.log
  echo "sechenia: ВНИМАНИЕ: $msg (подробно: /var/log/sechenia-alert.log)" > /etc/motd
else
  logger -t sechenia-health "ok: диск ${used}%"
  : > /etc/motd
fi
