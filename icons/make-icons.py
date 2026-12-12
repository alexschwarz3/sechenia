# Делает PNG-иконки и заставки для телефона из логотипа icons/icon.svg и icons/icon-full.svg.
# Запуск из корня: python icons/make-icons.py   (нужны Pillow и Google Chrome)
# После правки списка заставок — обновить теги <link rel="apple-touch-startup-image"> в index.html
# (скрипт печатает их в конце).
import os, subprocess, tempfile
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
LIGHT, DARK = (242, 242, 247), (0, 0, 0)  # фон страницы: #f2f2f7 / #000
# iPhone в портрете: ширина и высота в точках, плотность
PHONES = [(440, 956, 3), (430, 932, 3), (428, 926, 3), (420, 912, 3), (414, 896, 3), (414, 896, 2),
          (414, 736, 3), (402, 874, 3), (393, 852, 3), (390, 844, 3), (375, 812, 3), (375, 667, 2),
          (360, 780, 3), (320, 568, 2)]

def render(svg, size):
    out = os.path.join(tempfile.mkdtemp(), 'r.png')
    url = 'file:///' + os.path.join(HERE, svg).replace('\\', '/')
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars',
                    '--user-data-dir=' + os.path.dirname(out), '--default-background-color=00000000',
                    f'--window-size={size},{size}', '--screenshot=' + out, url],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return Image.open(out).convert('RGBA')

full = render('icon-full.svg', 1024)   # квадрат без скругления: iOS и Android скругляют сами
rnd = render('icon.svg', 1024)         # со скруглением, прозрачные углы — для заставки

def save(im, name):
    im.save(os.path.join(HERE, name), optimize=True)

save(full.convert('RGB').resize((192, 192), Image.LANCZOS), 'icon-192.png')
# maskable: Android обрезает до круга — уменьшаем логотип и добавляем поле тем же цветом
mask = Image.new('RGB', (512, 512), full.getpixel((2, 2))[:3])
inner = full.convert('RGB').resize((410, 410), Image.LANCZOS)
mask.paste(inner, (51, 51))
save(mask, 'icon-maskable-512.png')

os.makedirs(os.path.join(HERE, 'splash'), exist_ok=True)
tags = []
for w, h, d in PHONES:
    for theme, bg in (('light', LIGHT), ('dark', DARK)):
        W, H = w * d, h * d
        im = Image.new('RGB', (W, H), bg)
        s = round(W * 0.26)
        logo = rnd.resize((s, s), Image.LANCZOS)
        im.paste(logo, ((W - s) // 2, round(H * 0.44 - s / 2)), logo)
        name = f'splash/{theme}-{W}x{H}.png'
        im.quantize(64).save(os.path.join(HERE, name), optimize=True)
        tags.append(f'<link rel="apple-touch-startup-image" href="icons/{name}" media="(device-width: {w}px) and '
                    f'(device-height: {h}px) and (-webkit-device-pixel-ratio: {d}) and (orientation: portrait) '
                    f'and (prefers-color-scheme: {theme})">')
print('\n'.join(tags))
