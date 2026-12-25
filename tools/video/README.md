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

## Ролик без голоса и своё видео в начале
- Фраза без `say`, но с `dur` — только надпись на `dur` секунд (целиком, не по словам). Если голоса нет совсем,
  звук — тишина (музыку добавляют при публикации).
- `intro: { file, dur, hooks }` — своё видео перед записью сайта (путь от корня главного репозитория,
  например `design/videos/src/bumaga.mp4`). Видео с iPhone (HDR) сначала перевести в обычное:
  `ffmpeg -i IMG.mov -an -vf "zscale=tin=arib-std-b67:min=bt2020nc:pin=bt2020:t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,scale=1080:1920,fps=30" -c:v libx264 -crf 17 bumaga.mp4`
- `hooks: [{ text: [верх, низ], t, dur, band }]` — крупные надписи-крючки (можно несколько).

## Готовая озвучка (Fish Audio и т. п.)
`voiceFiles: ['design/videos/src/voice06/p1.mp3', ...]` в сценарии — файлы озвучки по порядку (лимит Fish — 500 символов,
поэтому частями). У фраз сценария `say` — тот же текст, что в озвучке. `align.py` (faster-whisper, локально) находит
время каждого слова и режет озвучку по фразам; дальше всё как с Silero. Фраза под своим видео в начале — `intro.say`
(видео чуть замедлится, если фраза длиннее). Поставить: `.venv/Scripts/python -m pip install faster-whisper`.

## Переозвучить готовый ролик по его .srt
`node dub.js ролик.mp4 ролик.srt выход.mp4 озвучка1.mp3 [озвучка2.mp3] [--say say.json]` — каждая фраза встаёт на время своего субтитра;
длинная фраза ускоряется не больше чем в 1,15 раза, остальное берётся из паузы перед следующей. `--say` — тексты, как они читаются вслух.
