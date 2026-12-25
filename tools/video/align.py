"""Готовая озвучка (например, из Fish Audio) → по файлу на фразу сценария.

python align.py lines.json out_dir file1.mp3 [file2.mp3 ...]
lines.json: [{"id": "a", "text": "..."}] — фразы в том же порядке, что в озвучке.
Whisper (faster-whisper, локально) даёт время каждого слова; слова сопоставляются с текстом
фраз, и каждая фраза вырезается в out_dir/<id>.wav. Пишет out_dir/durations.json.
"""
import difflib
import json
import os
import re
import subprocess
import sys

from faster_whisper import WhisperModel

FFMPEG = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
norm = lambda w: re.sub(r'[^а-яёa-z0-9]', '', w.lower().replace('ё', 'е'))


def main():
    lines = json.load(open(sys.argv[1], encoding='utf-8'))
    out, files = sys.argv[2], sys.argv[3:]
    os.makedirs(out, exist_ok=True)
    # все части подряд в один wav
    full = os.path.join(out, 'full.wav')
    inputs = sum([['-i', f] for f in files], [])
    subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y', *inputs, '-filter_complex',
                    ''.join(f'[{i}:a]' for i in range(len(files))) + f'concat=n={len(files)}:v=0:a=1,aresample=48000[a]',
                    '-map', '[a]', '-ac', '1', full], check=True)

    # Whisper ждёт 16 кГц; читаем сами (av из faster-whisper бывает несовместим)
    import soundfile as sf
    f16 = os.path.join(out, 'full16.wav')
    subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y', '-i', full, '-ar', '16000', '-ac', '1', f16], check=True)
    audio16, _ = sf.read(f16, dtype='float32')
    model = WhisperModel('small', device='cpu', compute_type='int8')
    segs, _ = model.transcribe(audio16, language='ru', word_timestamps=True, vad_filter=False,
                               initial_prompt=' '.join(l['text'] for l in lines))
    heard = [(norm(w.word), w.start, w.end) for s in segs for w in s.words if norm(w.word)]
    print('услышано:', ' '.join(h[0] for h in heard))

    want, owner = [], []
    for i, l in enumerate(lines):
        for w in re.sub(r'\[[^\]]*\]', ' ', l['text']).split():
            if norm(w):
                want.append(norm(w)); owner.append(i)
    sm = difflib.SequenceMatcher(a=want, b=[h[0] for h in heard], autojunk=False)
    span = {}
    for a, b, n in sm.get_matching_blocks():
        for k in range(n):
            i = owner[a + k]
            st, en = heard[b + k][1], heard[b + k][2]
            s0, e0 = span.get(i, (st, en))
            span[i] = (min(s0, st), max(e0, en))
    total = heard[-1][2] if heard else 0
    durs = {}
    for i, l in enumerate(lines):
        if i not in span:
            raise SystemExit(f'фраза не найдена в озвучке: {l["text"]}')
        st, en = span[i]
        # граница — середина паузы до соседней фразы (не режем вдох и хвост слова)
        prev_end = span[i - 1][1] if i > 0 and i - 1 in span else 0
        next_st = span[i + 1][0] if i + 1 in span else total + 0.3
        a = max(prev_end, st - 0.12) if i else max(0, st - 0.12)
        b = min(next_st, en + 0.18)
        dst = os.path.join(out, l['id'] + '.wav')
        subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y', '-i', full, '-ss', f'{a:.3f}', '-to', f'{b:.3f}',
                        '-af', 'afade=t=in:d=0.02,areverse,afade=t=in:d=0.04,areverse', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', dst], check=True)
        durs[l['id']] = b - a
        print(l['id'], f'{a:.2f}–{b:.2f}', l['text'][:40])
    json.dump(durs, open(os.path.join(out, 'durations.json'), 'w', encoding='utf-8'), indent=1)


if __name__ == '__main__':
    main()
