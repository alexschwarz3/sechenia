#!/bin/bash
# Установка бэкенда (от root или через sudo): PocketBase в /opt/pocketbase как служба, Caddy спереди (HTTPS).
# Повторный запуск обновляет PocketBase до версии PB_VER и конфиги из этой папки.
set -euo pipefail
PB_VER=${PB_VER:-0.40.6}
HERE=$(cd "$(dirname "$0")" && pwd)
id pocketbase >/dev/null 2>&1 || useradd --system --home /opt/pocketbase --shell /usr/sbin/nologin pocketbase
install -d -o pocketbase -g pocketbase /opt/pocketbase /opt/pocketbase/pb_data /var/backups/pocketbase
if [ ! -x /opt/pocketbase/pocketbase ] || ! /opt/pocketbase/pocketbase --version | grep -q "$PB_VER"; then
  tmp=$(mktemp -d); curl -fsSL -o $tmp/pb.zip "https://github.com/pocketbase/pocketbase/releases/download/v$PB_VER/pocketbase_${PB_VER}_linux_amd64.zip"
  unzip -o -q $tmp/pb.zip pocketbase -d $tmp && install -m 755 $tmp/pocketbase /opt/pocketbase/pocketbase && rm -rf $tmp
fi
# хуки и миграции — из репозитория (сервер на это время остановлен: он следит за pb_hooks и перезапускается посреди копирования)
systemctl stop pocketbase 2>/dev/null || true
rm -rf /opt/pocketbase/pb_hooks /opt/pocketbase/pb_migrations
cp -r "$HERE/pb_hooks" "$HERE/pb_migrations" /opt/pocketbase/
# сервер проверяет решения той же геометрией, что и сайт
for f in core parse homework; do cp "$HERE/../js/$f.js" /opt/pocketbase/pb_hooks/lib/; done
chown -R pocketbase:pocketbase /opt/pocketbase
# секреты (.env) живут только на сервере
[ -f /opt/pocketbase/.env ] || { install -m 600 -o pocketbase -g pocketbase /dev/null /opt/pocketbase/.env; }
# секрет, по которому сервер отличает первый вход через Google от попытки создать аккаунт напрямую через API
# публичный IP сервера — для вебхука Telegram (main.pb.js)
IP4=$(ip -4 route get 1.1.1.1 | grep -o "src [0-9.]*" | cut -d" " -f2)
sed -i "/^PUBLIC_IP=/d" /opt/pocketbase/.env; [ -n "$IP4" ] && echo "PUBLIC_IP=$IP4" >> /opt/pocketbase/.env
grep -q '^OAUTH_GATE=' /opt/pocketbase/.env || echo "OAUTH_GATE=$(openssl rand -hex 24)" >> /opt/pocketbase/.env
install -m 644 "$HERE/pocketbase.service" /etc/systemd/system/pocketbase.service

# Caddy из официального репозитория
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q && DEBIAN_FRONTEND=noninteractive apt-get install -yq caddy
fi
install -m 644 "$HERE/Caddyfile" /etc/caddy/Caddyfile
install -d -o caddy -g caddy /var/log/caddy

# ночные копии базы и проверка места
install -m 755 "$HERE/backup.sh" /usr/local/bin/sechenia-backup
install -m 755 "$HERE/health.sh" /usr/local/bin/sechenia-health
install -m 755 "$HERE/secrets.sh" /usr/local/bin/sechenia-secrets
install -m 755 "$HERE/domain.sh" /usr/local/bin/sechenia-domain
install -m 755 "$HERE/support-admin.sh" /usr/local/bin/sechenia-support-admin
install -m 644 "$HERE/sechenia.cron" /etc/cron.d/sechenia

systemctl daemon-reload
systemctl enable pocketbase caddy
systemctl restart pocketbase
caddy validate --config /etc/caddy/Caddyfile >/dev/null
chown -R caddy:caddy /var/log/caddy   # validate от root создаёт журнал от root — Caddy потом не может в него писать
systemctl reload caddy 2>/dev/null || systemctl restart caddy
/usr/local/bin/sechenia-domain || true   # api.sechenia.ru — если домен уже указывает сюда
echo OK
