// Ролик 1. «Сечение куба за 30 секунд»: условие в «Разбор» → шаги → разрез.
const TASK = 'В кубе ABCDA1B1C1D1 точка K — середина ребра AA1, точка L лежит на ребре BC, BL : LC = 1 : 2, M — середина ребра C1D1. Постройте сечение куба плоскостью KLM.';

const next = p => p.click('#btn-wnext');
// n нажатий «Дальше», равномерно по длине фразы
const steps = (n, from = 0, to = 0.85) => async (p, s) => {
  for (let i = 0; i < n; i++) { await s.at(s.dur * (from + (to - from) * i / Math.max(1, n - 1))); await next(p); }
};

module.exports = {
  file: '01-sechenie-kuba-za-30-sekund.mp4',
  url: 'http://127.0.0.1:8790/#solve',
  async setup(p) {
    await p.click('#sv-tab-text');
    await p.fill('#solve-text', '');
    await p.evaluate(() => { document.activeElement && document.activeElement.blur(); scrollTo(0, 0); });
    await p.waitForTimeout(600);
  },
  hook: ['ЗАДАНИЕ 14 ЕГЭ', 'Строим за 30 секунд'],
  subY: 1130,
  lines: [
    { id: '01', say: 'Задание четырнадцать из ег+э. <break time="250ms"/> Строим сечение куба за тридцать секунд.',
      sub: 'Задание 14 из ЕГЭ. Строим сечение куба за 30 секунд.',
      act: async (p, s) => { await s.at(0.9); await p.fill('#solve-text', TASK); } },
    { id: '02', say: 'Вставляем условие, <break time="150ms"/> и сайт сам рисует куб с точками.',
      sub: 'Вставляем условие, и сайт сам рисует куб с точками.',
      act: async (p, s) => { await p.click('#solve-read'); } },
    { id: '03', say: 'Проецируем точки на основание. <break time="150ms"/> Продлеваем до пересечения.',
      sub: 'Проецируем точки на основание. Продлеваем до пересечения.', min: 4.2,
      act: steps(3) },
    { id: '04', say: 'Поднимаем точку в плоскость сечения.', sub: 'Поднимаем точку в плоскость сечения.', min: 3.0,
      act: steps(2, 0, 0.6) },
    { id: '05', say: 'Соединяем точки, которые лежат в одной гр+ани.', sub: 'Соединяем точки, которые лежат в одной грани.', min: 3.6,
      act: steps(3) },
    { id: '06', say: 'В параллельных гр+анях — <break time="100ms"/> параллельные отрезки.', sub: 'В параллельных гранях — параллельные отрезки.', min: 4.4,
      act: steps(4, 0, 0.9) },
    { id: '07', say: 'Замыкаем. <break time="200ms"/> И вот он — шестиуг+ольник!', sub: 'Замыкаем. И вот он — шестиугольник!', min: 3.4,
      act: async (p, s) => {
        await next(p);
        // плавно приблизить куб: вспомогательные прямые раздвинули кадр
        await s.at(0.25);
        await p.mouse.move(45, 160);
        for (let i = 0; i < 10; i++) { await p.mouse.wheel(0, -45); await p.waitForTimeout(30); }
        await s.at(1.0);
        await next(p); // последний шаг: сайт сам разрезает фигуру по сечению
      } },
    { id: '08', pre: 0.4, say: 'Хочешь так же? <break time="150ms"/> Ссылка в профиле.', sub: 'Хочешь так же? Ссылка в профиле.', min: 3.6 },
  ],
  tail: 0.4,
  outro: { sub: 'Тренажёр сечений для ЕГЭ', pill: 'Ссылка в профиле' },
};
