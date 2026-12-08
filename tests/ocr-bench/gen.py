# -*- coding: utf-8 -*-
"""Synthetic phone photos of Russian geometry textbook pages for the OCR benchmark.

python tests/ocr-bench/gen.py [count] [seed] [dir]
Writes tests/ocr-bench/out/pNN.jpg and tests/ocr-bench/out/truth.json (or into dir, e.g. out/holdout).
Deterministic for a given seed. Needs Pillow and numpy only.
"""
import json, math, os, random, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tasks as BANK

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
FONTS = 'C:/Windows/Fonts/'
FAMILIES = {
    'times': ('times.ttf', 'timesi.ttf', 'timesbd.ttf', 'timesbi.ttf'),
    'georgia': ('georgia.ttf', 'georgiai.ttf', 'georgiab.ttf', 'georgiaz.ttf'),
    'bookman': ('BOOKOS.TTF', 'BOOKOSI.TTF', 'BOOKOSB.TTF', 'BOOKOSBI.TTF'),
    'cambria': ('cambria.ttc', 'cambriai.ttf', 'cambriab.ttf', 'cambriaz.ttf'),
}
PW, PH = 1400, 2030          # page in page pixels (≈ 14 × 20 cm at 254 dpi)
PHOTO = (3000, 4000)

_fcache = {}
def font(name, size):
    k = (name, int(size))
    if k not in _fcache:
        _fcache[k] = ImageFont.truetype(FONTS + name, int(size))
    return _fcache[k]

def has_glyph(f, ch):
    m = f.getmask(ch).getbbox()
    return m is not None and m != f.getmask('\u0378').getbbox()

class Style:
    def __init__(self, fam, size, subs):
        r, i, b, bi = FAMILIES[fam]
        self.size, self.subs = size, subs
        self.r, self.i, self.b, self.bi = font(r, size), font(i, size), font(b, size), font(bi, size)
        self.sub = font(r, size * .64)
        self.small = font(r, size * .84)
        self.smalli = font(i, size * .84)
        self.math = font('cambria.ttc', size)          # ∈, α, √ … when the text font has none

# ---------- words as runs of glyphs ----------
def runs_of(word, st, bold=False, base=None):
    """[(text, font, dy)] for one word: latin letters italic, a digit right after a letter is an index."""
    base = base or (st.b if bold else st.r)
    ital = st.bi if bold else st.i
    out, prev = [], ''
    for k, ch in enumerate(word):
        if re.match(r'[A-Za-z]', ch):
            f, dy = ital, 0
        elif ch.isdigit() and (re.match(r'[A-Z]', prev) or (prev.isdigit() and out and out[-1][2] > 0)) and not bold:
            f, dy = (st.sub, st.size * .22) if st.subs else (base, 0)
        else:
            f, dy = base, 0
            if not has_glyph(f, ch):
                f = st.math
        if out and out[-1][1] is f and out[-1][2] == dy:
            out[-1] = (out[-1][0] + ch, f, dy)
        else:
            out.append((ch, f, dy))
        prev = ch
    return out

def width(runs):
    return sum(f.getlength(t) for t, f, _ in runs)

VOW = 'аеёиоуыэюяАЕЁИОУЫЭЮЯ'
def hyph_split(word, room, st):
    """Split a long Russian word at a syllable so that the head + '-' fits in room."""
    m = re.match(r'^([«(]?)([а-яё]+)([»),.:;]?)$', word)
    if not m or len(m.group(2)) < 7:
        return None
    w = m.group(2)
    best = None
    for k in range(3, len(w) - 2):
        if w[k - 1] in VOW and w[k] not in 'ьъй':
            head = m.group(1) + w[:k] + '-'
            if st.r.getlength(head) <= room:
                best = (head, w[k:] + m.group(3))
    return best

def layout(text, st, colw, indent, number=None, star_word=None, hyph=True, base_font=None):
    """Break text into lines: [[(runs, x)], ...] justified; returns lines and the plain truth text."""
    words = text.split(' ')
    items = []
    if number:
        items.append(('num', number))
    for k, w in enumerate(words):
        items.append(('w', w + ('*' if star_word == k else '')))
    sp = st.r.getlength(' ')
    lines, cur, curw = [], [], indent
    def wr(item):
        kind, w = item
        if kind == 'num':
            return runs_of(w, st, bold=True)
        rr = runs_of(w.replace('*', ''), st, base=base_font)
        if '*' in w:
            rr.append(('*', st.sub, -st.size * .35))
        return rr
    queue = list(items)
    while queue:
        it = queue.pop(0)
        rr = wr(it)
        need = width(rr) + (sp if cur else 0)
        if curw + need <= colw or not cur:
            cur.append(rr); curw += need
            continue
        sp_room = colw - curw - sp
        sp_split = hyph and it[0] == 'w' and hyph_split(it[1], sp_room, st)
        if sp_split:
            cur.append(runs_of(sp_split[0], st, base=base_font))
            queue.insert(0, ('w', sp_split[1]))
        else:
            queue.insert(0, it)
        lines.append(cur); cur, curw = [], 0
    if cur:
        lines.append(cur)
    placed = []
    for li, ws in enumerate(lines):
        x0 = indent if li == 0 else 0
        total = sum(width(r) for r in ws)
        gaps = len(ws) - 1
        last = li == len(lines) - 1
        g = sp if last or gaps == 0 else max(sp * .7, (colw - x0 - total) / gaps)
        if g > sp * 2.2:
            g = sp
        x, row = x0, []
        for r in ws:
            row.append((r, x)); x += width(r) + g
        placed.append(row)
    return placed

def draw_runs(d, row, ox, base_y, color):
    for runs, x in row:
        xx = ox + x
        for t, f, dy in runs:
            d.text((xx, base_y + dy), t, font=f, fill=color, anchor='ls')
            xx += f.getlength(t)

# ---------- a figure: a solid with its letters ----------
def draw_figure(d, box, st, kind, color, rnd):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    if kind == 'cube':
        a = min(w * .55, h * .62)
        ox, oy = x0 + (w - a * 1.45) / 2, y1 - h * .12
        dx, dy = a * .45, -a * .35
        P = {'A': (0, 0), 'B': (dx, dy), 'C': (dx + a, dy), 'D': (a, 0)}
        P.update({k + '1': (x, y - a) for k, (x, y) in list(P.items())})
        E = [('A', 'D'), ('D', 'C'), ('A', 'A1'), ('D', 'D1'), ('C', 'C1'), ('A1', 'B1'), ('B1', 'C1'), ('C1', 'D1'), ('D1', 'A1')]
        H = [('A', 'B'), ('B', 'C'), ('B', 'B1')]
    else:
        a = min(w * .6, h * .7)
        ox, oy = x0 + (w - a) / 2, y1 - h * .12
        P = {'A': (0, 0), 'B': (a * .35, -a * .28), 'C': (a, 0), 'S': (a * .45, -a * 1.05)}
        E = [('A', 'C'), ('S', 'A'), ('S', 'C'), ('S', 'B'), ('A', 'B'), ('B', 'C')]
        H = [('A', 'B'), ('B', 'C')][:rnd.randint(0, 2)]
        E = [e for e in E if e not in H]
    pt = {k: (ox + x, oy + y) for k, (x, y) in P.items()}
    lw = max(2, int(st.size / 14))
    for a_, b_ in E:
        d.line([pt[a_], pt[b_]], fill=color, width=lw)
    for a_, b_ in H:
        (xa, ya), (xb, yb) = pt[a_], pt[b_]
        n = 14
        for k in range(0, n, 2):
            d.line([(xa + (xb - xa) * k / n, ya + (yb - ya) * k / n), (xa + (xb - xa) * (k + 1) / n, ya + (yb - ya) * (k + 1) / n)], fill=color, width=lw)
    cx = sum(p[0] for p in pt.values()) / len(pt); cy = sum(p[1] for p in pt.values()) / len(pt)
    for k, (x, y) in pt.items():
        vx, vy = x - cx, y - cy; n = math.hypot(vx, vy) or 1
        lx, ly = x + vx / n * st.size * .7, y + vy / n * st.size * .7 + st.size * .35
        rr = runs_of(k, st)
        xx = lx - width(rr) / 2
        for t, f, dyy in rr:
            d.text((xx, ly + dyy), t, font=f, fill=color, anchor='ls'); xx += f.getlength(t)

# ---------- a page ----------
def render_page(rnd, st, content, page_no, two_col, ink, paper):
    """content: list of blocks (dict kind=heading|theory|task|figure). Returns image and task boxes."""
    img = Image.new('RGB', (PW, PH), paper)
    d = ImageDraw.Draw(img)
    ml = rnd.randint(110, 150); mr = rnd.randint(110, 150); mt = rnd.randint(100, 130)
    cw = PW - ml - mr
    lh = st.size * rnd.uniform(1.18, 1.3)
    # running head with the page number at the outer corner
    head_y = mt
    rh = rnd.choice(BANK.RUNNING)
    num_top = rnd.random() < .5
    if num_top:
        d.text((PW - mr if page_no % 2 else ml, head_y), str(page_no), font=st.small, fill=ink, anchor='rs' if page_no % 2 else 'ls')
    d.text((PW / 2, head_y), rh, font=st.smalli, fill=ink, anchor='ms')
    d.line([(ml, head_y + st.size * .35), (PW - mr, head_y + st.size * .35)], fill=ink, width=2)
    top = head_y + st.size * 1.6
    bottom_limit = PH - 120 - (0 if num_top else st.size * 1.5)
    gap = st.size * .9
    cols = [(ml, cw)] if not two_col else [(ml, (cw - 50) / 2), (ml + (cw - 50) / 2 + 50, (cw - 50) / 2)]
    ci, y = 0, top
    boxes = []
    foot = [b for b in content if b['kind'] == 'foot']
    foot_h = 0
    foot_lines = None
    # footnote text is laid out in the small size of the same family
    if foot:
        fst = Style(st.fam, st.size * .84, st.subs); fst.fam = st.fam
        foot_lines = layout(foot[0]['text'], fst, cw, st.size * 1.2, number=None)
        foot_h = len(foot_lines) * fst.size * 1.22 + st.size * 1.2
        bottom_limit -= foot_h
    for b in content:
        if b['kind'] == 'foot':
            continue
        x0, colw = cols[ci]
        if b['kind'] == 'heading':
            if y > top: y += gap * .6
            y += st.size
            d.text((x0 + colw / 2, y), b['text'], font=st.b, fill=ink, anchor='ms')
            y += gap; continue
        if b['kind'] == 'figure':
            fh = st.size * 6
            if y + fh > bottom_limit and two_col and ci == 0:
                ci, y = 1, top; x0, colw = cols[1]
            if y + fh > bottom_limit: continue
            fw = colw * (0.55 if not two_col else .9)
            fx = x0 + (colw - fw) / 2
            draw_figure(d, (fx, y, fx + fw, y + fh - st.size), st, b['solid'], ink, rnd)
            d.text((fx + fw / 2, y + fh - st.size * .1), 'Рис. %d' % rnd.randint(12, 90), font=st.small, fill=ink, anchor='ms')
            y += fh + gap * .5
            continue
        number = (str(b['num']) + ('*' if b.get('hard') else '') + '.') if b['kind'] == 'task' else None
        indent = st.size * (1.2 if b['kind'] == 'theory' or rnd.random() < .6 else 0)
        lines = layout(b['text'], st, colw, indent, number=number, star_word=b.get('star'), hyph=st.hyph)
        need = len(lines) * lh
        if y + need > bottom_limit and two_col and ci == 0:
            ci, y = 1, top; x0, colw = cols[1]
        if y + need > bottom_limit:
            b['dropped'] = True
            continue
        by0 = y
        for row in lines:
            y += lh
            draw_runs(d, row, x0, y - lh * .22, ink)
        boxes.append(dict(block=b, box=(x0, by0 + st.size * .2, x0 + colw, y)))
        y += gap * rnd.uniform(.25, .8)
    if foot_lines:
        fy = bottom_limit + st.size * .5
        d.line([(ml, fy), (ml + cw * .3, fy)], fill=ink, width=2)
        fy += st.size * .4
        for k, row in enumerate(foot_lines):
            fy += fst.size * 1.22
            if k == 0:
                d.text((ml + st.size * .5, fy - fst.size * .2), '*', font=fst.r, fill=ink, anchor='ls')
            draw_runs(d, row, ml, fy - fst.size * .2, ink)
    if not num_top:
        d.text((PW / 2, PH - 110), str(page_no), font=st.small, fill=ink, anchor='ms')
    free = bottom_limit - y + ((bottom_limit - top) if two_col and ci == 0 else 0)
    if any(b.get('dropped') for b in content):
        free = -1
    return img, boxes, free

# ---------- the photo ----------
def homography(src, dst):
    A, B = [], []
    for (x, y), (u, v) in zip(src, dst):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); B.append(v)
    h = np.linalg.solve(np.array(A, float), np.array(B, float))
    return np.append(h, 1).reshape(3, 3)

def apply_h(H, x, y):
    w = H[2, 0] * x + H[2, 1] * y + H[2, 2]
    return (H[0, 0] * x + H[0, 1] * y + H[0, 2]) / w, (H[1, 0] * x + H[1, 1] * y + H[1, 2]) / w

def smooth_noise(rnd, w, h, cell, amp=1.0):
    g = np.random.default_rng(rnd.randint(0, 1 << 30)).random((max(2, h // cell + 2), max(2, w // cell + 2)))
    im = Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    return (np.asarray(im, float) / 255 - .5) * amp

def background(rnd, kind):
    W, H = PHOTO
    if kind == 'wood':
        y = np.arange(H)[:, None]; x = np.arange(W)[None, :]
        warp = smooth_noise(rnd, W, H, 400, 60) + smooth_noise(rnd, W, H, 60, 6)
        rings = np.sin((x + warp * 3) / rnd.uniform(9, 16) + np.sin(y / 700.0) * 2)
        t = .5 + .25 * rings + smooth_noise(rnd, W, H, 300, .5)
        base = np.array(rnd.choice([(150, 100, 60), (175, 125, 75), (120, 80, 50), (190, 150, 105)]), float)
        img = base[None, None, :] * (.75 + .4 * t[..., None])
    elif kind == 'cloth':
        base = np.array(rnd.choice([(35, 35, 40), (25, 30, 45), (50, 40, 40), (20, 20, 22)]), float)
        rng = np.random.default_rng(rnd.randint(0, 1 << 30))
        weave = (np.sin(np.arange(W)[None, :] * 1.3) * np.sin(np.arange(H)[:, None] * 1.3)) * 6
        img = base[None, None, :] + weave[..., None] + rng.normal(0, 6, (H, W, 1)) + smooth_noise(rnd, W, H, 500, 30)[..., None]
    else:  # a light desk
        base = np.array((205, 200, 190), float)
        img = base[None, None, :] + smooth_noise(rnd, W, H, 600, 30)[..., None]
    return np.clip(img, 0, 255)

def make_photo(rnd, spread, spine_x, page_rect, params):
    """spread: the page (maybe with a strip of the facing page) as an image.
    page_rect: the main page inside the spread; the page is placed and warped into the photo."""
    W, H = PHOTO
    sw, sh = spread.size
    px0, py0, px1, py1 = page_rect
    # page size in the photo: the page takes area fraction f of the photo
    f = params['area']
    s = math.sqrt(f * W * H / ((px1 - px0) * (py1 - py0)))
    cx, cy = W / 2 + rnd.uniform(-.06, .06) * W, H / 2 + rnd.uniform(-.05, .05) * H
    ang = math.radians(params['rot'])
    hw, hh = (px1 - px0) * s / 2, (py1 - py0) * s / 2
    corners = [(-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh)]
    k = params['keystone']        # top narrower than bottom (camera tilted)
    corners = [(x * (1 - k if y < 0 else 1 + k * .3), y) for x, y in corners]
    j = params['jitter']
    corners = [(x + rnd.uniform(-j, j) * hw, y + rnd.uniform(-j, j) * hh) for x, y in corners]
    dst = [(cx + x * math.cos(ang) - y * math.sin(ang), cy + x * math.sin(ang) + y * math.cos(ang)) for x, y in corners]
    src = [(px0, py0), (px1, py0), (px1, py1), (px0, py1)]
    Hm = homography(src, dst)           # spread → photo
    Hi = np.linalg.inv(Hm)              # photo → flat spread
    pw = px1 - px0
    A, B, C = params['curve']

    def g_of(x):
        if spine_x is None: return 0.0
        dd = abs(x - spine_x) / (.35 * pw)
        return max(0.0, 1 - dd) ** 2
    def to_src(xf, yf):        # flat (as photographed) → printed page: the curl near the spine
        g = g_of(xf)
        ys = yf + g * (A * sh + B * sh * (yf - sh / 2) / (sh / 2))
        xs = xf if spine_x is None else spine_x + (xf - spine_x) * (1 + C * g)
        return xs, ys
    def from_src(xs, ys):      # printed page → photo (for the true boxes)
        xf, yf = xs, ys
        for _ in range(30):
            a, b = to_src(xf, yf)
            xf, yf = xf - (a - xs) * .7, yf - (b - ys) * .7
        return apply_h(Hm, xf, yf)

    cell = 40
    mesh = []
    for Y in range(0, H, cell):
        for X in range(0, W, cell):
            q = []
            for (u, v) in [(X, Y), (X, Y + cell), (X + cell, Y + cell), (X + cell, Y)]:
                xf, yf = apply_h(Hi, u, v)
                q += list(to_src(xf, yf))
            mesh.append(((X, Y, X + cell, Y + cell), q))
    warped = spread.transform((W, H), Image.MESH, mesh, Image.BILINEAR)
    mask = Image.new('L', spread.size, 255).transform((W, H), Image.MESH, mesh, Image.BILINEAR)
    bg = background(rnd, params['bg'])
    m = np.asarray(mask, float)[..., None] / 255
    # the page casts a soft shadow on the desk
    sh_m = np.asarray(mask.filter(ImageFilter.GaussianBlur(25)), float)[..., None] / 255
    sh_m = np.roll(sh_m, (14, 10), (0, 1))
    bg = bg * (1 - .45 * sh_m)
    img = bg * (1 - m) + np.asarray(warped, float) * m
    # light: a slope over the photo, a vignette, maybe the shadow of the phone/hand
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    lx, ly = params['light']
    L = 1 + lx * (xx / W - .5) + ly * (yy / H - .5)
    L *= 1 - .25 * (((xx / W - .5) ** 2 + (yy / H - .5) ** 2) * 2)
    if params['shadow']:
        sx, sy, sr, sa = params['shadow']
        dsq = ((xx - sx * W) / (sr * W)) ** 2 + ((yy - sy * H) / (sr * H * 1.3)) ** 2
        L *= 1 - sa / (1 + np.exp((dsq - 1) * 6))
    img = img * L[..., None] * np.array(params['tint'])[None, None, :]
    out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    if params['blur'] > 0:
        out = out.filter(ImageFilter.GaussianBlur(params['blur']))
    a = np.asarray(out, float) + np.random.default_rng(rnd.randint(0, 1 << 30)).normal(0, params['noise'], (H, W, 1))
    out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    return out, from_src

def page_content(rnd, n_tasks, n_section, used_sec, theory, heading, figure, foot_on):
    sec = []
    for _ in range(n_section):
        pool = [i for i in range(len(BANK.SECTION)) if i not in used_sec] or list(range(len(BANK.SECTION)))
        i = rnd.choice(pool); used_sec.add(i); sec.append(i)
    others = rnd.sample(range(len(BANK.OTHER)), n_tasks - n_section)
    order = [('s', i) for i in sec] + [('o', i) for i in others]
    rnd.shuffle(order)
    num = rnd.randint(8, 420)
    blocks = []
    if heading:
        blocks.append(dict(kind='heading', text=rnd.choice(BANK.HEADINGS)))
    if theory:
        blocks.append(dict(kind='theory', text=rnd.choice(BANK.THEORY)))
    star_task = rnd.randrange(len(order)) if foot_on else None
    for k, (t, i) in enumerate(order):
        b = dict(kind='task', num=num + k, hard=rnd.random() < .12)
        if t == 's':
            b.update(text=BANK.SECTION[i]['text'], section=i)
        else:
            b.update(text=BANK.OTHER[i])
        if k == star_task:
            ws = b['text'].split(' ')
            cand = [j for j, w in enumerate(ws) if re.match(r'^[а-яё]{5,}$', w)]
            if cand: b['star'] = rnd.choice(cand)
        blocks.append(b)
        if figure and k == 0:
            blocks.append(dict(kind='figure', solid='cube' if rnd.random() < .6 else 'pyr'))
    if foot_on:
        blocks.append(dict(kind='foot', text=rnd.choice(BANK.FOOTNOTES)))
    return blocks

def truth_text(t):
    return re.sub(r'\s+', ' ', t).strip()

def generate(n, seed):
    os.makedirs(OUT, exist_ok=True)
    R = random.Random(seed)
    used = set()
    truth = []
    for idx in range(n):
        rnd = random.Random(R.randint(0, 1 << 30))
        fam = ['times', 'georgia', 'bookman', 'cambria'][idx % 4] if idx % 7 else 'times'
        size = rnd.uniform(30, 38)
        st = Style(fam, size, subs=(idx % 5 != 3)); st.fam = fam; st.hyph = rnd.random() < .7
        two_col = idx % 6 == 4
        n_tasks = rnd.choice([1, 2, 2, 3, 3, 4]) + (3 if two_col else 0)
        n_sec = 0 if idx in (11, 22) else (2 if idx in (7, 18) and n_tasks >= 2 else 1)
        n_tasks = max(n_tasks, n_sec)
        content = page_content(rnd, n_tasks, n_sec, used, theory=rnd.random() < .35, heading=rnd.random() < .5,
                               figure=rnd.random() < .3, foot_on=rnd.random() < .4)
        r0 = rnd.uniform(230, 250); g0 = r0 - rnd.uniform(0, 8)
        paper = (int(r0), int(g0), int(g0 - rnd.uniform(4, 22)))
        ink = tuple([int(rnd.uniform(20, 55))] * 3)
        page_no = rnd.randint(20, 240)
        lseed = rnd.random()
        # a real page is full: add theory before the tasks (or more tasks in a two-column problem book)
        th = [t for t in rnd.sample(BANK.THEORY, len(BANK.THEORY)) if t not in [b.get('text') for b in content]]; oth = [t for t in rnd.sample(BANK.OTHER, len(BANK.OTHER)) if t not in [b.get('text') for b in content]]
        for _ in range(8):
            _, _, free = render_page(random.Random(lseed), st, content, 0, two_col, ink, paper)
            trial = list(content)
            if two_col and oth:
                last = max(b['num'] for b in content if b['kind'] == 'task')
                trial.insert(len([b for b in trial if b['kind'] != 'foot']), dict(kind='task', num=last + 1, text=oth.pop()))
            elif th and not two_col:
                trial.insert(0, dict(kind='theory', text=th.pop()))
            else:
                break
            for b in content: b.pop('dropped', None)
            _, _, free2 = render_page(random.Random(lseed), st, trial, 0, two_col, ink, paper)
            for b in trial: b.pop('dropped', None)
            if free2 < st.size * 1.5:
                break
            content = trial
        page, boxes, _ = render_page(random.Random(lseed), st, content, page_no, two_col, ink, paper)
        # paper grain + the gutter shadow
        a = np.asarray(page, float)
        a = a + smooth_noise(rnd, PW, PH, 8, 10)[..., None] + smooth_noise(rnd, PW, PH, 300, 14)[..., None]
        right_page = page_no % 2 == 1
        spine_on = rnd.random() < .75
        strip = rnd.choice([0, 0, .12, .2, .3]) if spine_on else 0
        xs = np.arange(PW)[None, :]
        if spine_on:
            dsp = xs if right_page else PW - 1 - xs
            a = a * (1 - .35 * np.exp(-dsp / (.05 * PW)))[..., None]
        page = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
        # a strip of the facing page across the spine
        sw = int(PW * strip)
        if sw:
            other_st = Style(fam, size, st.subs); other_st.fam = fam; other_st.hyph = st.hyph
            oc = page_content(random.Random(rnd.random()), 3, 0, set(), theory=True, heading=False, figure=False, foot_on=False)
            op, _, _ = render_page(random.Random(rnd.random()), other_st, oc, page_no - 1 if right_page else page_no + 1, False, ink, paper)
            oa = np.asarray(op, float)
            dsp = PW - 1 - xs if right_page else xs
            oa = oa * (1 - .4 * np.exp(-dsp / (.05 * PW)))[..., None]
            op = Image.fromarray(np.clip(oa, 0, 255).astype(np.uint8))
            spread = Image.new('RGB', (PW + sw, PH))
            if right_page:
                spread.paste(op.crop((PW - sw, 0, PW, PH)), (0, 0)); spread.paste(page, (sw, 0))
                rect, spine = (sw, 0, sw + PW, PH), sw
            else:
                spread.paste(page, (0, 0)); spread.paste(op.crop((0, 0, sw, PH)), (PW, 0))
                rect, spine = (0, 0, PW, PH), PW
        else:
            spread, rect = page, (0, 0, PW, PH)
            spine = (0 if right_page else PW) if spine_on else None
        params = dict(
            area=rnd.uniform(.3, .7), rot=rnd.uniform(-4, 4), keystone=rnd.uniform(0, .08), jitter=rnd.uniform(0, .03),
            curve=(rnd.uniform(-.025, .025), rnd.uniform(-.03, .03), rnd.uniform(0, .2)) if spine is not None else (0, 0, 0),
            bg=rnd.choice(['wood', 'wood', 'cloth', 'desk']), light=(rnd.uniform(-.35, .35), rnd.uniform(-.35, .35)),
            shadow=(rnd.uniform(0, 1), rnd.uniform(0, 1), rnd.uniform(.2, .45), rnd.uniform(.15, .45)) if rnd.random() < .4 else None,
            tint=(1, rnd.uniform(.95, 1), rnd.uniform(.85, 1)), blur=rnd.choice([0, .6, .9, 1.2, 1.6]), noise=rnd.uniform(2, 7),
            jpeg=rnd.randint(55, 92))
        # the task the student wants is always fully on the photo (the page itself may be cut)
        for attempt in range(5):
            photo, fwd = make_photo(rnd, spread, spine, rect, params)
            ok = True
            for bx in boxes:
                if 'section' not in bx['block']: continue
                x0, y0, x1, y1 = bx['box']
                for u, v in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
                    X, Y = fwd(rect[0] + u, v)
                    ok = ok and 0.01 * PHOTO[0] < X < .99 * PHOTO[0] and 0.01 * PHOTO[1] < Y < .99 * PHOTO[1]
            if ok: break
            params['area'] *= .85
        name = 'p%02d.jpg' % idx
        photo.save(os.path.join(OUT, name), quality=params['jpeg'])
        W, H = PHOTO
        tlist = []
        for bx in boxes:
            b = bx['block']
            if b['kind'] != 'task' and b['kind'] != 'theory':
                continue
            x0, y0, x1, y1 = bx['box']
            ox = rect[0]
            pts = [fwd(ox + x0 + (x1 - x0) * u, y0 + (y1 - y0) * v) for u in (0, .5, 1) for v in (0, .5, 1)]
            X = [p[0] / W for p in pts]; Y = [p[1] / H for p in pts]
            e = dict(kind=b['kind'], text=truth_text(b['text']), box=dict(x=min(X), y=min(Y), w=max(X) - min(X), h=max(Y) - min(Y)))
            if b['kind'] == 'task':
                e['num'] = b['num']
            if 'section' in b:
                s = BANK.SECTION[b['section']]
                e.update(section=True, expected=dict(solid=s['solid'], labels=s['labels'], points=s['points']))
            tlist.append(e)
        truth.append(dict(file=name, font=fam, size=round(size, 1), subscripts=st.subs, two_columns=two_col,
                          facing_strip=strip, spine=spine is not None, hyphenation=st.hyph,
                          params={k: (list(v) if isinstance(v, tuple) else v) for k, v in params.items()}, blocks=tlist))
        print(name, fam, 'sec=%d' % sum(1 for t in tlist if t.get('section')), 'tasks=%d' % sum(1 for t in tlist if t['kind'] == 'task'))
    with open(os.path.join(OUT, 'truth.json'), 'w', encoding='utf-8') as f:
        json.dump(truth, f, ensure_ascii=False, indent=1)

if __name__ == '__main__':
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 25
    seed = int(sys.argv[2]) if len(sys.argv) > 2 else 7
    if len(sys.argv) > 3:
        OUT = os.path.abspath(sys.argv[3])
    generate(n, seed)
