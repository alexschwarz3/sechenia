"""Озвучка фраз голосом Silero TTS v4 (локально, бесплатно).

python tts.py lines.json out_dir [speaker]
lines.json: [{"id": "01", "text": "..."}]  — текст можно с SSML-паузами
<break time="200ms"/> и ударениями через «+» перед гласной.
Пишет out_dir/<id>.wav (48 кГц, моно) и out_dir/durations.json.
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
import torch

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL = os.path.join(HERE, 'models', 'v4_ru.pt')
RATE = 48000


def load():
    if not os.path.exists(MODEL):
        import urllib.request
        os.makedirs(os.path.dirname(MODEL), exist_ok=True)
        urllib.request.urlretrieve('https://models.silero.ai/models/tts/ru/v4_ru.pt', MODEL)
    torch.set_num_threads(4)
    model = torch.package.PackageImporter(MODEL).load_pickle('tts_models', 'model')
    model.to(torch.device('cpu'))
    return model


def say(model, text, speaker, rate='medium'):
    ssml = text if text.startswith('<speak>') else f'<speak><prosody rate="{rate}">{text}</prosody></speak>'
    audio = model.apply_tts(ssml_text=ssml, speaker=speaker, sample_rate=RATE,
                            put_accent=True, put_yo=True)
    a = audio.numpy().astype(np.float32)
    # обрезать тишину по краям, оставить 40 мс
    thr = 0.01
    idx = np.where(np.abs(a) > thr)[0]
    if len(idx):
        pad = int(0.04 * RATE)
        a = a[max(0, idx[0] - pad): idx[-1] + pad]
    return a


def main():
    lines = json.load(open(sys.argv[1], encoding='utf-8'))
    out = sys.argv[2]
    speaker = sys.argv[3] if len(sys.argv) > 3 else 'xenia'
    os.makedirs(out, exist_ok=True)
    model = load()
    durs = {}
    for ln in lines:
        a = say(model, ln['text'], ln.get('speaker', speaker), ln.get('rate', 'medium'))
        # чуть громче и без клиппинга
        peak = np.max(np.abs(a)) or 1
        a = a / peak * 0.9
        path = os.path.join(out, ln['id'] + '.wav')
        sf.write(path, a, RATE)
        durs[ln['id']] = len(a) / RATE
        print(ln['id'], round(durs[ln['id']], 2))
    json.dump(durs, open(os.path.join(out, 'durations.json'), 'w', encoding='utf-8'), indent=1)


if __name__ == '__main__':
    main()
