#!/bin/bash
# Включает api.sechenia.ru в Caddy, как только домен начнёт указывать на этот сервер (cron раз в 10 минут, и после install.sh).
# До этого Caddy работает только на 193-42-126-122.sslip.io: сертификат на неработающий домен не запрашиваем (у Let's Encrypt лимиты на ошибки).
# sslip-адрес остаётся и после — старые версии сайта и github.io продолжают работать.
set -euo pipefail
D=api.sechenia.ru; IP=193.42.126.122; F=/etc/caddy/Caddyfile
grep -q "^$D" $F && exit 0
[ "$(dig +short @8.8.8.8 $D A | tail -1)" = "$IP" ] || exit 0
[ "$(dig +short @77.88.8.8 $D A | tail -1)" = "$IP" ] || exit 0
sed -i "s/^193-42-126-122\.sslip\.io {/$D, 193-42-126-122.sslip.io {/" $F
caddy validate --config $F >/dev/null 2>&1 && chown -R caddy:caddy /var/log/caddy && systemctl reload caddy
logger -t sechenia-domain "включён $D"
echo "$(date '+%F %T') включён $D" >> /var/log/sechenia-alert.log
