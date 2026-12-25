// Сборка ролика одной командой:  node make.js 01 [--voice xenia] [--speed 1.08]
// Нужен локальный сервер сайта:  python -m http.server 8790 --bind 127.0.0.1  (из корня репозитория)
// Результат — design/videos/<file> (папка design/ в git не идёт).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const crypto = require('crypto');
const ffmpeg = require('ffmpeg-static');
const { openPage, screencast, play } = require('./record');

const HERE = __dirname;
const REPO = path.resolve(HERE, '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const id = process.argv[2] || '01';
const VOICE = arg('--voice', 'xenia');
const SPEED = +arg('--speed', '1.08');
// design/videos главного репозитория (и из worktree тоже)
const MAIN = (() => { try { return path.dirname(path.resolve(REPO, execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: REPO }).toString().trim())); } catch (e) { return REPO; } })();
const OUT_DIR = arg('--out', process.env.SECH_VIDEO_OUT || path.join(MAIN, 'design', 'videos'));
const sceneFile = fs.readdirSync(path.join(HERE, 'scenes')).find(f => f.startsWith(id));
const scene = require(path.join(HERE, 'scenes', sceneFile));
const work = path.join(HERE, 'out', id);
fs.mkdirSync(work, { recursive: true });

const ff = (args, opts = {}) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit', ...opts });
const wavDur = f => { const b = fs.readFileSync(f); const i = b.indexOf('data'); return b.readUInt32LE(i + 4) / (b.readUInt32LE(28)); };

// ---------- 1. голос ----------
// готовая озвучка (scene.voiceFiles, например из Fish Audio): Whisper режет её по фразам
function alignVoice() {
  const vdir = path.join(work, 'voice-ext');
  fs.mkdirSync(vdir, { recursive: true });
  const files = scene.voiceFiles.map(f => path.isAbsolute(f) ? f : path.join(MAIN, f));
  const lines = [...(scene.intro && scene.intro.say ? [{ id: 'intro', text: scene.intro.say }] : []),
    ...scene.lines.filter(l => l.say).map(l => ({ id: l.id, text: l.say }))];
  const hash = crypto.createHash('md5').update(JSON.stringify([lines, files.map(f => fs.statSync(f).size)])).digest('hex');
  const hf = path.join(vdir, 'hash');
  if (!fs.existsSync(hf) || fs.readFileSync(hf, 'utf8') !== hash) {
    fs.writeFileSync(path.join(vdir, 'lines.json'), JSON.stringify(lines));
    const py = path.join(HERE, '.venv', 'Scripts', 'python.exe');
    execFileSync(fs.existsSync(py) ? py : 'python', [path.join(HERE, 'align.py'), path.join(vdir, 'lines.json'), vdir, ...files],
      { stdio: 'inherit', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    fs.writeFileSync(hf, hash);
  }
  const d = {};
  for (const l of lines) { const f = path.join(vdir, l.id + '.wav'); d[l.id] = { file: f, dur: wavDur(f) }; }
  return d;
}
function voice() {
  if (scene.voiceFiles) return alignVoice();
  const vdir = path.join(work, 'voice-' + VOICE);
  fs.mkdirSync(vdir, { recursive: true });
  const lines = scene.lines.filter(l => l.say).map(l => ({ id: l.id, text: l.say }));
  if (!lines.length) return {}; // ролик без голоса: только надписи
  const hash = crypto.createHash('md5').update(JSON.stringify(lines)).digest('hex');
  const hf = path.join(vdir, 'hash');
  if (!fs.existsSync(hf) || fs.readFileSync(hf, 'utf8') !== hash) {
    fs.writeFileSync(path.join(vdir, 'lines.json'), JSON.stringify(lines));
    const py = path.join(HERE, '.venv', 'Scripts', 'python.exe');
    execFileSync(fs.existsSync(py) ? py : 'python', [path.join(HERE, 'tts.py'), path.join(vdir, 'lines.json'), vdir, VOICE], { stdio: 'inherit' });
    fs.writeFileSync(hf, hash);
  }
  const d = {};
  for (const l of scene.lines.filter(l => l.say)) {
    const f = path.join(vdir, `${l.id}.s${SPEED}.wav`);
    if (!fs.existsSync(f) || fs.statSync(f).mtimeMs < fs.statSync(path.join(vdir, l.id + '.wav')).mtimeMs)
      ff(['-i', path.join(vdir, l.id + '.wav'), '-af', `atempo=${SPEED}`, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', f]);
    d[l.id] = { file: f, dur: wavDur(f) };
  }
  return d;
}

// ---------- 2. план времени ----------
function makePlan(vd) {
  let t = scene.lead ?? 0.3;
  const plan = [];
  for (const l of scene.lines) {
    const v = vd[l.id], start = t + (l.pre || 0);
    // без голоса фраза длится l.dur, надпись висит почти всё это время
    const dur = v ? Math.max(v.dur + (l.gap ?? 0.25), l.min || 0) : l.dur;
    const vdur = v ? v.dur : dur - 0.2;
    plan.push({ id: l.id, start, dur, vdur, act: l.act, sub: l.sub ?? (l.say && l.say.replace(/<[^>]+>|\[[^\]]*\]|\+/g, '').replace(/\s+/g, ' ').trim()), file: v && v.file });
    t = start + dur;
  }
  return { plan, total: t + (scene.tail ?? 0.5) };
}

// ---------- 3. субтитры (ASS) ----------
const ts = s => { s = Math.max(0, s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = (s % 60).toFixed(2).padStart(5, '0'); return `${h}:${String(m).padStart(2, '0')}:${x}`; };
function chunks(text) {
  const words = text.split(/\s+/).filter(Boolean), out = [];
  let cur = [];
  const flush = () => { if (cur.length) out.push(cur.join(' ')); cur = []; };
  for (const w of words) {
    if (w === '—' || w === '-') { cur.push(w); continue; }
    cur.push(w);
    const len = cur.join(' ').length, end = /[.,!?:]$/.test(w);
    if (cur.length >= 4 || len >= 17 || (end && cur.length >= 2) || (/[.!?]$/.test(w))) {
      // не обрывать на предлоге/союзе и тире: «Каждый шаг — с» → перенести их в следующую надпись
      const tail = [];
      while (!end && cur.length > 1 && /^(—|-|[а-яё]{1,2}|за|до|по|на|из|от|без|для|про|при)$/i.test(cur[cur.length - 1])) tail.unshift(cur.pop());
      flush(); cur = tail;
    }
  }
  flush();
  // одиночное короткое слово в конце — прилепить к предыдущему
  if (out.length > 1 && out[out.length - 1].split(' ').length === 1 && out[out.length - 1].length < 8 && out[out.length - 2].split(' ').length < 4) out.splice(-2, 2, out[out.length - 2] + ' ' + out[out.length - 1]);
  return out;
}
function ass(plan, hooks) {
  const Y = scene.subY || 1150;
  const head = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 1
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Segoe UI Black,82,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,0,0,0,0,100,100,2,0,1,5,2,5,70,70,0,204
Style: HookTop,Segoe UI Black,58,&H00FFFFFF,&H00FFFFFF,&H001E1C1C,&H00000000,0,0,0,0,100,100,1,0,3,22,0,5,60,60,0,204
Style: Hook,Segoe UI Black,92,&H00FFFFFF,&H00FFFFFF,&H003A6BF2,&H00000000,0,0,0,0,100,100,0,0,3,26,0,5,60,60,0,204

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const ev = [];
  for (const h of hooks) {
    const [a, b] = h.text, t0 = h.t || 0, t1 = t0 + h.dur;
    // тёмная полоса под крючком, чтобы он не смешивался с текстом страницы
    if (h.band !== false) ev.push(`Dialogue: 0,${ts(t0)},${ts(t1)},HookTop,,0,0,0,,{\\an7\\pos(0,175)\\p1\\bord0\\shad0\\1c&H101010&\\1a&H22&\\fad(120,250)}m 0 0 l 1080 0 l 1080 440 l 0 440{\\p0}`);
    ev.push(`Dialogue: 2,${ts(t0)},${ts(t1)},HookTop,,0,0,0,,{\\an5\\pos(540,330)\\fad(120,250)\\fscx80\\fscy80\\t(0,160,\\fscx100\\fscy100)}${a}`);
    ev.push(`Dialogue: 2,${ts(t0 + 0.15)},${ts(t1)},Hook,,0,0,0,,{\\an5\\pos(540,470)\\fad(120,250)\\fscx70\\fscy70\\t(0,200,\\fscx106\\fscy106)\\t(200,320,\\fscx100\\fscy100)}${b}`);
  }
  for (const s of plan) {
    if (!s.sub) continue;
    // без голоса надпись целиком: её читают, а не слушают
    const cs = s.file ? chunks(s.sub) : [s.sub], w = cs.map(c => c.length + (/[.,!?—]$/.test(c) ? 5 : 0) + 3);
    const sum = w.reduce((a, b) => a + b, 0);
    let t = s.start;
    cs.forEach((c, i) => {
      const d = s.vdur * w[i] / sum, end = i === cs.length - 1 ? s.start + s.vdur + 0.15 : t + d;
      // во время крючка субтитры ниже не мешают ему
      ev.push(`Dialogue: 1,${ts(t)},${ts(end)},Sub,,0,0,0,,{\\an5\\pos(540,${Y})\\fscx88\\fscy88\\t(0,90,\\fscx100\\fscy100)}${c}`);
      t += d;
    });
  }
  return head + ev.join('\n') + '\n';
}

// ---------- 4. запись ----------
async function recordMain(plan, total) {
  const { browser, page } = await openPage(scene.url);
  if (scene.setup) await scene.setup(page);
  const sc = await screencast(page, path.join(work, 'frames'));
  await page.waitForTimeout(400);
  sc.start();
  const log = await play(page, plan, total);
  const frames = await sc.stop();
  await browser.close();
  const late = log.map(l => +(l.real - l.planned).toFixed(3));
  console.log('опоздание действий, с:', late.join(' '));
  return frames;
}
async function recordOutro(dur) {
  const q = new URLSearchParams(scene.outro || {}).toString();
  const { browser, page } = await openPage('file:///' + path.join(HERE, 'outro.html').replace(/\\/g, '/') + '#');
  const sc = await screencast(page, path.join(work, 'outro'));
  sc.start();
  await page.goto('file:///' + path.join(HERE, 'outro.html').replace(/\\/g, '/') + '?' + q);
  await page.waitForTimeout(dur * 1000 + 200);
  const frames = await sc.stop();
  await browser.close();
  return frames;
}

// кадры с отметками → список concat для ffmpeg
function concatList(seq, total) {
  // seq: [{file, t}] по возрастанию; до первого кадра держим его же
  const pts = seq.filter(f => f.t < total).sort((a, b) => a.t - b.t);
  const firstIdx = Math.max(0, pts.findIndex(f => f.t > 0) - 1);
  const use = pts.slice(firstIdx).map((f, i) => ({ file: f.file, t: i === 0 ? 0 : f.t }));
  let s = '';
  use.forEach((f, i) => {
    const end = i + 1 < use.length ? use[i + 1].t : total;
    s += `file '${f.file.replace(/\\/g, '/')}'\nduration ${Math.max(0.001, end - f.t).toFixed(4)}\n`;
  });
  s += `file '${use[use.length - 1].file.replace(/\\/g, '/')}'\n`;
  return s;
}

(async () => {
  const vd = voice();
  const { plan, total } = makePlan(vd);
  console.log(plan.map(p => `${p.id} ${p.start.toFixed(2)}+${p.dur.toFixed(2)} (голос ${p.vdur.toFixed(2)})`).join('\n'), '\nвсего', total.toFixed(2));
  const OUTRO = scene.outroDur || 2.6;
  const main = await recordMain(plan, total);
  const outro = await recordOutro(OUTRO);
  fs.writeFileSync(path.join(work, 'main.txt'), concatList(main, total));
  fs.writeFileSync(path.join(work, 'outro.txt'), concatList(outro, OUTRO));
  const hooks = scene.hooks || (scene.hook ? [{ text: scene.hook, t: 0, dur: scene.hookDur || 2.8 }] : []);
  fs.writeFileSync(path.join(work, 'subs.ass'), ass(plan, hooks));
  // шрифт для субтитров: системный Segoe UI Black
  fs.mkdirSync(path.join(work, 'fonts'), { recursive: true });
  for (const f of ['seguibl.ttf']) { const s = path.join(process.env.WINDIR || 'C:/Windows', 'Fonts', f); if (fs.existsSync(s)) fs.copyFileSync(s, path.join(work, 'fonts', f)); }

  // видео: запись + заставка
  ff(['-f', 'concat', '-safe', '0', '-i', 'main.txt', '-vf', 'fps=30,scale=1080:1920:flags=lanczos,setsar=1,ass=subs.ass:fontsdir=fonts', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', 'main.mp4'], { cwd: work });
  ff(['-f', 'concat', '-safe', '0', '-i', 'outro.txt', '-vf', 'fps=30,scale=1080:1920:flags=lanczos,setsar=1', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', 'outro.mp4'], { cwd: work });

  // вставка в начале (своё видео, например тетрадь): своё время, свои надписи
  let INTRO = 0, introVoice = [];
  if (scene.intro) {
    const src = path.isAbsolute(scene.intro.file) ? scene.intro.file : path.join(MAIN, scene.intro.file);
    // голос на вставке: если фраза длиннее видео, видео чуть замедляется
    const iv = vd.intro, IV0 = 0.15;
    INTRO = iv ? Math.max(scene.intro.dur, IV0 + iv.dur + 0.3) : scene.intro.dur;
    const k = INTRO / scene.intro.dur;
    introVoice = iv ? [{ id: 'intro', start: IV0, vdur: iv.dur, file: iv.file, sub: scene.intro.sub || scene.intro.say.replace(/\[[^\]]*\]\s*/g, '') }] : [];
    fs.writeFileSync(path.join(work, 'intro.ass'), ass(introVoice, scene.intro.hooks || []));
    ff(['-i', src, '-an', '-vf', `setpts=PTS*${k.toFixed(4)},trim=duration=${INTRO.toFixed(3)},fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,ass=intro.ass:fontsdir=fonts`, '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', 'intro.mp4'], { cwd: work });
  }
  const full = INTRO + total + OUTRO;

  // звук: фразы по своим местам (без голоса — тишина, музыку добавят при публикации)
  const voiced = [...introVoice.map(p => ({ ...p, at: p.start })), ...plan.filter(p => p.file).map(p => ({ ...p, at: INTRO + p.start }))];
  if (voiced.length) {
    const inputs = [], filt = [];
    voiced.forEach((p, i) => { inputs.push('-i', p.file); const ms = Math.round(p.at * 1000); filt.push(`[${i}:a]adelay=${ms}|${ms}[a${i}]`); });
    filt.push(`${voiced.map((_, i) => `[a${i}]`).join('')}amix=inputs=${voiced.length}:normalize=0,apad,atrim=0:${full.toFixed(3)},loudnorm=I=-14:TP=-1.5:LRA=11[out]`);
    ff([...inputs, '-filter_complex', filt.join(';'), '-map', '[out]', '-ar', '48000', '-ac', '2', path.join(work, 'voice.wav')]);
  } else {
    ff(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', full.toFixed(3), path.join(work, 'voice.wav')]);
  }

  fs.writeFileSync(path.join(work, 'parts.txt'), (INTRO ? "file 'intro.mp4'\n" : '') + "file 'main.mp4'\nfile 'outro.mp4'\n");
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const dst = path.join(OUT_DIR, scene.file);
  ff(['-f', 'concat', '-safe', '0', '-i', 'parts.txt', '-i', 'voice.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', dst], { cwd: work });
  console.log('готово:', dst, '≈', full.toFixed(1), 'с');
})().catch(e => { console.error(e); process.exit(1); });
