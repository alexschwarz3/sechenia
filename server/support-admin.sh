#!/bin/bash
# Назначить админа поддержки в боте: выводит одноразовый код на 15 минут.
# Запуск с компьютера:  ssh -t -i ~/.ssh/sechenia_vps sech@45.90.35.203 sudo sechenia-support-admin
# Потом в Telegram написать боту:  /admin КОД  — этот чат станет чатом поддержки (прежний админ заменяется).
set -euo pipefail
F=/opt/pocketbase/pb_data/.admin-code
code=$(head -c 200 /dev/urandom | tr -dc 'A-Z2-9' | head -c 8 || true)
[ ${#code} -eq 8 ] || code=$(openssl rand -hex 16 | tr 'a-f01' 'A-FGH' | head -c 8)
echo "$code $(( $(date +%s) + 900 ))" > $F
chmod 600 $F; chown pocketbase:pocketbase $F
echo
echo "Код: $code   (действует 15 минут, один раз)"
echo "Напиши боту @sechenia_vhod_bot в Telegram:  /admin $code"
echo
