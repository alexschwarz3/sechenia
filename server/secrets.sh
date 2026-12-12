#!/bin/bash
# Ввод ключей на сервере (их видит только сервер): почта для кодов входа, Яндекс, VK.
# Запуск с компьютера:  ssh -t -i ~/.ssh/sechenia_vps sech@193.42.126.122 sudo sechenia-secrets
# Пустой ответ = оставить как было. Ключи пишутся в /opt/pocketbase/.env (права 600), потом сервер перезапускается.
set -euo pipefail
F=/opt/pocketbase/.env
touch $F; chmod 600 $F; chown pocketbase:pocketbase $F
get(){ grep -E "^$1=" $F | head -1 | cut -d= -f2- || true; }
put(){ local k=$1 v=$2; grep -vE "^$k=" $F > $F.tmp || true; [ -n "$v" ] && echo "$k=$v" >> $F.tmp; mv $F.tmp $F; chmod 600 $F; chown pocketbase:pocketbase $F; }
ask(){ local k=$1 q=$2 secret=${3:-}; local cur; cur=$(get $k); local show=$cur; [ -n "$secret" ] && [ -n "$cur" ] && show="(задан)"
  if [ -n "$secret" ]; then read -r -s -p "$q [$show]: " v; echo; else read -r -p "$q [$show]: " v; fi
  [ "$v" = "-" ] && put $k "" && return; [ -n "$v" ] && put $k "$v"; return 0; }
echo "Пустой ответ — оставить как есть, «-» — стереть."
echo "== Почта для кодов входа (SMTP) =="
ask SMTP_HOST "Сервер SMTP (например smtp.yandex.ru)"
ask SMTP_PORT "Порт (465)"
ask SMTP_USER "Логин"
ask SMTP_PASS "Пароль приложения" secret
ask SMTP_FROM "Адрес отправителя (например no-reply@sechenia.ru)"
echo "== Вход через Яндекс =="
ask YANDEX_ID "ClientID"
ask YANDEX_SECRET "Client secret" secret
echo "== Вход через VK ID =="
ask VK_ID "ID приложения"
ask VK_SECRET "Защищённый ключ" secret
# как только почта настроена, проверочный режим (коды в журнале) выключается
[ -n "$(get SMTP_HOST)" ] && put DEV_MAIL ""
systemctl restart pocketbase
sleep 2; curl -s http://127.0.0.1:8090/api/sech/config; echo
