#!/bin/bash
# Ввод ключей на сервере (их видит только сервер): почта для кодов, бот Telegram, Google.
# Запуск с компьютера:  ssh -t -i ~/.ssh/sechenia_vps sech@45.90.35.203 sudo sechenia-secrets
# Пустой ответ — оставить как было, «-» — стереть. Ключи пишутся в /opt/pocketbase/.env (права 600), потом сервер перезапускается.
# Только один раздел: sudo sechenia-secrets mail | tg | google | yookassa
set -euo pipefail
ONLY=${1:-}
want(){ [ -z "$ONLY" ] || [ "$ONLY" = "$1" ]; }
F=/opt/pocketbase/.env
touch $F; chmod 600 $F; chown pocketbase:pocketbase $F
get(){ grep -E "^$1=" $F | head -1 | cut -d= -f2- || true; }
put(){ local k=$1 v=$2; grep -vE "^$k=" $F > $F.tmp || true; [ -n "$v" ] && echo "$k=$v" >> $F.tmp; mv $F.tmp $F; chmod 600 $F; chown pocketbase:pocketbase $F; }
# ключ, вставленный несколько раз подряд (правая кнопка нажата дважды) — оставить одну копию
once(){ local v=$1 n=${#1} d; for d in 8 7 6 5 4 3 2; do [ $((n % d)) -eq 0 ] || continue; local p=${v:0:$((n / d))} r=""; for _ in $(seq $d); do r+=$p; done
  if [ "$r" = "$v" ] && [ ${#p} -ge 8 ]; then echo "  (ключ вставился $d раза — оставлена одна копия)" >&2; printf "%s" "$p"; return; fi; done; printf "%s" "$v"; }
ask(){ local k=$1 q=$2 secret=${3:-}; local cur; cur=$(get $k); local show=$cur; [ -n "$secret" ] && [ -n "$cur" ] && show="(задан)"
  if [ -n "$secret" ]; then read -r -s -p "$q [$show]: " v; echo; else read -r -p "$q [$show]: " v; fi
  v=$(printf "%s" "$v" | tr -d "[:space:]\"'"); v=$(once "$v"); [ "$v" = "-" ] && put $k "" && return; [ -n "$v" ] && put $k "$v"; return 0; }
echo "Пустой ответ — оставить как есть, «-» — стереть. Пароли при вводе не видны — это нормально."
echo
if want mail; then
echo "== 1. Почта для кодов входа (Яндекс.Почта) =="
[ -z "$(get SMTP_HOST)" ] && put SMTP_HOST smtp.yandex.ru && put SMTP_PORT 465
ask SMTP_USER "Адрес ящика (например sechenia.site@yandex.ru)"
ask SMTP_PASS "Пароль приложения из Яндекс ID (16 букв)" secret
echo
fi
if want tg; then
echo "== 2. Telegram =="
ask TG_TOKEN "Токен бота от @BotFather (вставь правой кнопкой мыши и нажми Enter)" secret
echo
fi
if want google; then
echo "== 3. Google =="
ask GOOGLE_ID "Client ID (…apps.googleusercontent.com)"
ask GOOGLE_SECRET "Client secret (GOCSPX-…)" secret
fi
if want yookassa; then
echo
echo "== 4. ЮKassa (оплата) =="
echo "Сначала — ключи ТЕСТОВОГО магазина, потом боевые. Режим: off — оплаты нет; test — видна только для проверки; on — всем."
ask YK_SHOP_ID "shopId (число из раздела «Интеграция — Ключи API»)"
ask YK_SECRET "Секретный ключ (test_… или live_…)" secret
ask YK_RECEIPT "Передавать чек в платёж? 1 — да (если ЮKassa просит данные для чека), 0 — нет (чек формирует «Мой налог»)"
ask PAYMENTS "Режим оплаты: off / test / on"
ask OWNER_USER "Id твоего аккаунта на сайте: после каждой оплаты бот пишет в привязанный к нему Telegram данные для чека"
fi
# настоящая почта и бот — проверочные режимы выключаются
[ -n "$(get SMTP_USER)" ] && [ -n "$(get SMTP_PASS)" ] && put DEV_MAIL ""
[ -n "$(get TG_TOKEN)" ] && put TG_TEST_BOT ""
[ -z "$(get SMTP_USER)" ] && put SMTP_HOST "" && put SMTP_PORT ""
T=$(get TG_TOKEN); if [ -n "$T" ] && ! [[ "$T" =~ ^[0-9]{6,12}:[A-Za-z0-9_-]{30,40}$ ]]; then echo "!!! Токен бота не похож на настоящий (вставился дважды?). Запусти ещё раз: sudo sechenia-secrets tg"; fi
systemctl restart pocketbase
sleep 4
echo
echo "Что работает (mail — почта, tg — имя бота, google, payments — оплата):"
curl -s http://127.0.0.1:8090/api/sech/config; echo
journalctl -u pocketbase --since "-20s" --no-pager | grep -iE "telegram" | tail -2 || true
