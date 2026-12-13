// Ролик 6. «На бумаге не понятно → на сайте понятно». Без голоса: надписи, музыку добавляют при публикации.
// Вставка в начале — своё видео тетради: design/videos/src/bumaga.mp4 (в git не идёт; HDR с iPhone
// перевести в обычное: zscale…tonemap, см. README).
const TASK = 'В кубе ABCDA1B1C1D1 точка K — середина ребра AA1, точка L лежит на ребре BC, BL : LC = 1 : 2, M — середина ребра C1D1. Постройте сечение куба плоскостью KLM.';
const next = p => p.click('#btn-wnext');
const steps = (n, from = 0, to = 0.85) => async (p, s) => {
  for (let i = 0; i < n; i++) { await s.at(s.dur * (from + (to - from) * i / Math.max(1, n - 1))); await next(p); }
};

module.exports = {
  file: '06-na-bumage-vs-na-saite.mp4',
  url: 'http://127.0.0.1:8790/#solve',
  // озвучка Fish Audio (голос «Инциденты 2.0»), две части подряд; Whisper режет её по фразам ниже
  voiceFiles: ['design/videos/src/voice06/p1.mp3', 'design/videos/src/voice06/p2.mp3'],
  intro: { file: 'design/videos/src/bumaga.mp4', dur: 3.4,
    say: 'Сечения на бумаге… вообще ничего не понятно.',
    hooks: [{ text: ['СЕЧЕНИЯ НА БУМАГЕ', 'Ничего не понятно'], t: 0, dur: 4.5, band: false }] },
  async setup(p) {
    await p.click('#sv-tab-text');
    await p.fill('#solve-text', '');
    await p.evaluate(() => { document.activeElement && document.activeElement.blur(); scrollTo(0, 0); });
    await p.waitForTimeout(600);
  },
  hooks: [{ text: ['А НА САЙТЕ', 'Всё по шагам'], t: 0, dur: 2.2 }],
  subY: 1130,
  lead: 0.1,
  lines: [
    { id: 'a', say: 'А теперь смотри. Вставляешь условие — и сайт сам рисует фигуру.',
      act: async (p, s) => { await s.at(1.2); await p.fill('#solve-text', TASK); await s.at(2.9); await p.click('#solve-read'); } },
    { id: 'c', say: 'Каждый шаг — с объяснением, простыми словами.', min: 3.6, act: steps(3) },
    { id: 'd', say: 'Не понял? Покрути фигуру и посмотри с другой стороны.', min: 3.8,
      act: async (p, s) => {
        await s.at(0.5);
        await p.mouse.move(120, 330); await p.mouse.down();
        for (let i = 1; i <= 40; i++) { await p.mouse.move(120 + i * 5, 330 - i); await p.waitForTimeout(20); }
        await p.mouse.up();
        await p.mouse.move(385, 600); // курсор с фигуры, иначе всплывает подсказка
        await s.at(s.dur - 0.5);
        await p.click('#btn-view'); // вид обратно: дальше кадр как без поворота
      } },
    { id: 'e', say: 'Дальше — шаг за шагом, до самого ответа.', min: 4.2, act: steps(10, 0, 0.93) },
    { id: 'f', say: 'Готово! Сечение — шестиугольник. И теперь понятно, почему.',
      act: async (p, s) => {
        await p.mouse.move(45, 160);
        for (let i = 0; i < 9; i++) { await p.mouse.wheel(0, -45); await p.waitForTimeout(25); }
        await p.mouse.move(385, 600);
        await next(p); // последний шаг: сайт сам разрезает фигуру
      } },
    { id: 'g', say: 'Сечения — это просто. Сайт сечения точка ру, ссылка в профиле.',
      sub: 'Сечения — это просто. sechenia.ru — ссылка в профиле.' },
  ],
  tail: 0.3,
  outro: { sub: 'Сечения — понятно и бесплатно', pill: 'Ссылка в профиле' },
};
