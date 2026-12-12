// Service worker: сайт открывается без интернета и не застревает на старой версии.
// Страница (index.html) — сначала из сети (свежая версия), без сети — из кэша.
// Файлы с ?v=N — из кэша: под одним адресом они не меняются; новая версия = новый адрес.
// Старые версии файла удаляются, когда кэшируется новая. Список файлов берётся из самой страницы,
// поэтому этот файл при обычной выкладке менять не нужно.
// Модели PaddleOCR лежат в своём кэше 'paddle-ocr-*' (js/ocr-paddle.js) — здесь их не трогаем.
const SHELL = 'shell-v1', FONTS = 'fonts-v1';
const NET_WAIT = 4000; // столько ждём сеть, потом показываем сохранённую страницу
const INDEX = new URL('./', self.registration.scope).href;

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(fetchPage().catch(() => {}));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys())
      if ((k.startsWith('shell-') && k !== SHELL) || (k.startsWith('fonts-') && k !== FONTS)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (!url.href.startsWith(self.registration.scope) || url.searchParams.has('check')) return; // ?check — проверка новой версии (js/pwa.js), мимо кэша
    if (req.mode === 'navigate' && isAppPage(url)) e.respondWith(page(e));
    else if (url.searchParams.has('v')) e.respondWith(versioned(req, url));
    else if (url.pathname.endsWith('/sw.js')) return;
    else e.respondWith(fresh(req, e));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(font(req, e));
  }
  // остальное (Tesseract, PaddleOCR с CDN) — как обычно, через сеть
});

function isAppPage(url) {
  const rest = url.pathname.slice(new URL(INDEX).pathname.length);
  return rest === '' || rest === 'index.html';
}

// Свежая страница из сети + докачать в кэш всё, что она подключает.
async function fetchPage() {
  const res = await fetch(INDEX, { cache: 'no-cache', credentials: 'same-origin' });
  if (!res.ok) throw new Error('page ' + res.status);
  const html = await res.clone().text();
  const cache = await caches.open(SHELL);
  await cache.put(INDEX, res.clone());
  await saveAssets(html, cache);
  return res;
}

async function page(e) {
  const net = fetchPage();
  e.waitUntil(net.catch(() => {}));
  const cached = await caches.match(INDEX, { cacheName: SHELL });
  if (!cached) return net.catch(() => fetch(e.request));
  const timer = new Promise(r => setTimeout(r, NET_WAIT, null));
  try { return (await Promise.race([net, timer])) || cached; } catch (_) { return cached; }
}

async function saveAssets(html, cache) {
  const urls = new Set(['manifest.webmanifest']);
  for (const m of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) urls.add(m[1]);
  await Promise.all([...urls].map(async u => {
    const url = new URL(u, INDEX);
    if (url.origin !== location.origin || url.pathname.endsWith('/') || url.pathname.includes('/splash/')) return; // заставки нужны только при установке
    if (await cache.match(url.href)) return;
    try { const r = await fetch(url.href); if (r.ok) await putVersion(cache, url, r); } catch (_) {}
  }));
}

// Кладёт файл и убирает его прошлые версии (тот же путь, другой ?v=).
async function putVersion(cache, url, res) {
  await cache.put(url.href, res);
  for (const k of await cache.keys()) {
    const ku = new URL(k.url);
    if (ku.pathname === url.pathname && ku.search !== url.search) await cache.delete(k);
  }
}

async function versioned(req, url) {
  const cache = await caches.open(SHELL);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) putVersion(cache, url, res.clone()).catch(() => {});
  return res;
}

// Иконки, манифест и прочее без ?v=: сначала сеть, без сети — кэш.
async function fresh(req, e) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(req);
    if (res.ok) e.waitUntil(cache.put(req, res.clone()));
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

// Шрифты Google: файлы шрифтов не меняются, CSS обновляем в фоне.
async function font(req, e) {
  const cache = await caches.open(FONTS);
  const hit = await cache.match(req);
  if (hit && new URL(req.url).hostname === 'fonts.gstatic.com') return hit;
  const net = fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') return cache.put(req, res.clone()).then(() => res);
    return res;
  });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  return net;
}
