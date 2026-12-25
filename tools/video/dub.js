// Переозвучка готового ролика по его субтитрам (.srt): каждая фраза встаёт на своё время.
// node dub.js ролик.mp4 ролик.srt выход.mp4 озвучка1.mp3 [озвучка2.mp3 ...] [--say say.json]
// Озвучка — те же фразы по порядку (например, из Fish Audio, частями). Whisper (align.py) режет её по фразам.
// Если фраза длиннее своего места — чуть ускоряется (не больше чем в 1,15 раза), остальное — за счёт паузы перед следующей.
// --say: JSON-массив текстов, если вслух читается иначе, чем в субтитрах (например «сечения точка ру»).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const ffmpeg = require('ffmpeg-static');

const args = process.argv.slice(2);
const sayIdx = args.indexOf('--say');
const sayOverride = sayIdx >= 0 ? JSON.parse(fs.readFileSync(args.splice(sayIdx, 2)[1], 'utf8')) : null;
const [video, srt, out, ...voices] = args;
const work = path.join(__dirname, 'out', 'dub-' + path.basename(video, path.extname(video)));
fs.mkdirSync(work, { recursive: true });
const ff = a => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...a], { stdio: 'inherit' });
const wavDur = f => { const b = fs.readFileSync(f); const i = b.indexOf('data'); return b.readUInt32LE(i + 4) / b.readUInt32LE(28); };
const t = s => { const [h, m, x] = s.trim().replace(',', '.').split(':'); return +h * 3600 + +m * 60 + +x; };

const cues = fs.readFileSync(srt, 'utf8').replace(/\r/g, '').trim().split(/\n\n+/).map(b => {
  const l = b.split('\n'), [a, z] = l[1].split('-->');
  return { start: t(a), end: t(z), text: l.slice(2).join(' ') };
});
let total;
try { execFileSync(ffmpeg, ['-hide_banner', '-i', video], { stdio: 'pipe' }); } catch (e) {
  const m = String(e.stderr).match(/Duration: (\d+):(\d+):([\d.]+)/); total = +m[1] * 3600 + +m[2] * 60 + +m[3];
}
const lines = cues.map((c, i) => ({ id: 'n' + String(i + 1).padStart(2, '0'), text: sayOverride ? sayOverride[i] : c.text }));
fs.writeFileSync(path.join(work, 'lines.json'), JSON.stringify(lines));
const py = path.join(__dirname, '.venv', 'Scripts', 'python.exe');
execFileSync(fs.existsSync(py) ? py : 'python', [path.join(__dirname, 'align.py'), path.join(work, 'lines.json'), work, ...voices],
  { stdio: 'inherit', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });

const inputs = [], filt = [];
let free = 0; // когда кончилась прошлая фраза
cues.forEach((c, i) => {
  const f = path.join(work, lines[i].id + '.wav'), d = wavDur(f);
  // фраза может начаться чуть позже своего места, если прошлая не успела (сдвиг гасится на коротких фразах)
  const start = Math.max(c.start, free + 0.06);
  const slot = (i + 1 < cues.length ? cues[i + 1].start : total - 0.15) - start - 0.04;
  const k = Math.min(1.15, Math.max(1, d / slot));
  free = start + d / k;
  console.log(lines[i].id, `${start.toFixed(2)}с (по субтитрам ${c.start.toFixed(2)}) место ${slot.toFixed(2)} голос ${d.toFixed(2)}` + (k > 1 ? ` ускорение ×${k.toFixed(2)}` : ''));
  inputs.push('-i', f);
  const ms = Math.round(start * 1000);
  filt.push(`[${i}:a]${k > 1 ? `atempo=${k.toFixed(3)},` : ''}adelay=${ms}|${ms}[a${i}]`);
});
filt.push(`${cues.map((_, i) => `[a${i}]`).join('')}amix=inputs=${cues.length}:normalize=0,apad,atrim=0:${total.toFixed(3)},loudnorm=I=-14:TP=-1.5:LRA=11[out]`);
const wav = path.join(work, 'voice.wav');
ff([...inputs, '-filter_complex', filt.join(';'), '-map', '[out]', '-ar', '48000', '-ac', '2', wav]);
ff(['-i', video, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out]);
console.log('готово:', out);
