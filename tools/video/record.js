// Запись экрана сайта: телефон 390 css-px шириной, кадр 9:16 (1080×1920).
// Кадры берутся через CDP screencast (чётче, чем recordVideo) с отметками времени.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const W = 390, H = 693, DSF = 1080 / W;

// без знакомства и без баннера статистики («Только необходимые» = 'no')
function quiet() {
  for (const k of ['sech-intro', 'sech-onb', 'sech-tour-done', 'sech-visited']) localStorage.setItem(k, '1');
  localStorage.setItem('sech-stats', 'no');
}

async function openPage(url) {
  // без этого флага screencast отдаёт кадры в css-пикселях (390×693)
  const browser = await chromium.launch({ args: ['--force-device-scale-factor=' + DSF.toFixed(4)] });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, isMobile: true, hasTouch: true, locale: 'ru-RU' });
  await ctx.addInitScript(quiet);
  const page = await ctx.newPage();
  await page.goto(url);
  await page.waitForTimeout(1200);
  return { browser, ctx, page };
}

// Пишет кадры в dir, возвращает функцию stop() → [{file, t}] (t — секунды от t0)
async function screencast(page, dir) {
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, f));
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  let n = 0, t0 = null;
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = path.join(dir, String(n++).padStart(5, '0') + '.jpg');
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, ts: metadata.timestamp });
    try { await cdp.send('Page.screencastFrameAck', { sessionId }); } catch (e) {}
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 });
  return {
    start() { t0 = Date.now() / 1000; return t0; },
    async stop() {
      await cdp.send('Page.stopScreencast');
      await new Promise(r => setTimeout(r, 300));
      return frames.map(f => ({ file: f.file, t: f.ts - t0 }));
    },
  };
}

// Проигрывает сегменты сценария по плану времени.
// plan: [{start, dur, act}] — act(page, seg) вызывается в момент start (секунды от начала)
async function play(page, plan, total) {
  const T0 = Date.now();
  const until = s => new Promise(r => setTimeout(r, Math.max(0, T0 + s * 1000 - Date.now())));
  const log = [];
  const jobs = [];
  for (const seg of plan) {
    await until(seg.start);
    log.push({ id: seg.id, planned: seg.start, real: (Date.now() - T0) / 1000 });
    if (seg.act) {
      const ctx = { dur: seg.dur, at: s => until(seg.start + s) };
      jobs.push(seg.act(page, ctx).catch(e => console.error('act', seg.id, e.message)));
    }
  }
  await until(total);
  await Promise.all(jobs);
  return log;
}

module.exports = { openPage, screencast, play, W, H };
