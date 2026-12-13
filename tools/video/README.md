# Короткие ролики про сайт

Вертикальные ролики 1080×1920 для TikTok / Shorts / VK Клипов: запись экрана сайта (телефон 390 px),
озвучка Silero, субтитры, крючок в начале и заставка «sechenia.ru» в конце. Музыки нет — её добавляют при публикации.

## Один раз — поставить
```
cd tools/video
npm install
npx playwright install chromium
python -m venv .venv
.venv/Scripts/python -m pip install torch --index-url https://download.pytorch.org/whl/cpu
.venv/Scripts/python -m pip install numpy soundfile omegaconf
```
Модель голоса (`models/v4_ru.pt`, 40 МБ) скачивается сама при первом запуске.

## Собрать ролик
Из корня репозитория запустить сайт: `python -m http.server 8790 --bind 127.0.0.1`, потом:
```
cd tools/video
node make.js 01                 # сценарий scenes/01-*.js
node make.js 01 --voice baya    # другой голос (xenia, baya, kseniya, eugene, aidar)
node make.js 01 --speed 1.05    # темп речи
```
Готовый файл — `design/videos/` главного репозитория (в git не идёт). Черновики — `tools/video/out/`.

## Как устроено
- `scenes/NN-*.js` — сценарий: фразы (`say` — для голоса, с `<break time="200ms"/>` и ударениями `+`;
  `sub` — для субтитров), действия на странице (`act`), крючок (`hook`), высота субтитров (`subY`).
  Время действий считается от длины озвучки: фраза идёт, пока звучит голос (но не меньше `min` секунд).
- `tts.py` — озвучка фраз (Silero v4, локально). `record.js` — запись кадров (без знакомства и без баннера
  статистики: в localStorage ставится «Только необходимые»). `make.js` — всё вместе и сборка ffmpeg.
- `outro.html` — заставка в конце.
