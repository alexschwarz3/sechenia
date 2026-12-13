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
  intro: { file: 'design/videos/src/bumaga.mp4', dur: 3.4,
    hooks: [{ text: ['СЕЧЕНИЯ НА БУМАГЕ', 'Ничего не понятно'], t: 0, dur: 3.4, band: false }] },
  async setup(p) {
    await p.click('#sv-tab-text');
    await p.fill('#solve-text', '');
    await p.evaluate(() => { document.activeElement && document.activeElement.blur(); scrollTo(0, 0); });
    await p.waitForTimeout(600);
  },
  hooks: [{ text: ['А НА САЙТЕ', 'Всё по шагам'], t: 0, dur: 2.4 }],
  subY: 1130,
  lead: 0,
  lines: [
    { id: 'a', dur: 2.6, sub: 'Вставляешь условие',
      act: async (p, s) => { await s.at(0.5); await p.fill('#solve-text', TASK); } },
    { id: 'b', dur: 2.4, sub: 'Сайт сам рисует фигуру',
      act: async p => { await p.click('#solve-read'); } },
    { id: 'c', dur: 4.2, sub: 'Каждый шаг — с объяснением', act: steps(3) },
    { id: 'd', dur: 3.4, sub: 'Не понял? Покрути фигуру',
      act: async (p, s) => {
        await s.at(0.3);
        await p.mouse.move(120, 330); await p.mouse.down();
        for (let i = 1; i <= 40; i++) { await p.mouse.move(120 + i * 5, 330 - i); await p.waitForTimeout(20); }
        await p.mouse.up();
        await p.mouse.move(385, 600); // курсор с фигуры, иначе всплывает подсказка
        await s.at(2.4);
        await p.click('#btn-view'); // вид обратно: дальше кадр как без поворота
      } },
    { id: 'e', dur: 5.0, sub: 'Шаг за шагом — до ответа', act: steps(9, 0, 0.92) },
    { id: 'f', dur: 4.6, sub: 'Готово! Сечение — шестиугольник',
      act: async (p, s) => {
        await next(p);
        await s.at(0.25);
        await p.mouse.move(45, 160);
        for (let i = 0; i < 9; i++) { await p.mouse.wheel(0, -45); await p.waitForTimeout(30); }
        await p.mouse.move(385, 600);
        await s.at(0.9);
        await next(p); // последний шаг: сайт сам разрезает фигуру
      } },
  ],
  tail: 0.3,
  outro: { sub: 'Сечения — понятно и бесплатно', pill: 'Ссылка в профиле' },
};
