// Яндекс Метрика — только с согласия. До «Принять» к mc.yandex.ru нет ни одного запроса.
// Выбор: localStorage 'sech-stats' = 'yes' | 'no' (на этом устройстве; поменять — «Настройки» → «Статистика»).
// Сайт одностраничный: просмотр (hit) отправляется при смене раздела. В адрес попадает только название раздела
// (#learn, #lesson-3, #hw…) — без кодов заданий, имён и текста задач. Цели: SECH_GOAL('task_solved') и т. п., без параметров.
// Подключается и на главной (до app.js), и на SEO-страницах — сам рисует баннер, свои стили, обе темы.
(function () {
  const ID = 115049243, KEY = 'sech-stats';
  const GOALS = ['intro_done', 'trial_done', 'lesson_done', 'task_solved', 'photo_solved', 'signup', 'class_created', 'homework_link', 'share', 'signup_prompt', 'paywall_shown', 'checkout_start', 'purchase', 'feedback_open'];
  // свой анонимный счётчик шагов — работает и без согласия: на сервер уходит только название шага (раз в день с устройства),
  // ни id, ни адреса страницы, ни cookie. Нужен, чтобы видеть путь к оплате у всех, а не только у нажавших «Принять».
  const EV_API = (() => { try { return localStorage.getItem('sech-dev-api') || (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) || localStorage.getItem('sech-dev-noapi') === '1' ? '' : 'https://api.sechenia.ru'); } catch (e) { return ''; } })();
  const EVMAP = { intro_done: 'intro_done', task_solved: 'task_solved', lesson_done: 'lesson_done', signup: 'signup', paywall_shown: 'paywall', checkout_start: 'checkout_start', purchase: 'purchase' };
  window.SECH_EV = (name) => {
    if (!EV_API || !name) return;
    try {
      const d = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
      let s = JSON.parse(localStorage.getItem('sech-ev') || '{}');
      if (s.d !== d || !Array.isArray(s.e)) s = { d, e: [] };
      if (s.e.indexOf(name) >= 0) return;
      s.e.push(name); localStorage.setItem('sech-ev', JSON.stringify(s));
      fetch(EV_API + '/api/sech/ev', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ e: name }), keepalive: true, credentials: 'omit' }).catch(() => {});
    } catch (e) {}
  };
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const set = (v) => { try { localStorage.setItem(KEY, v); } catch (e) {} };
  let loaded = false, lastUrl = '';

  // адрес для отчёта: раздел без «хвоста» (#hw=КОД → #hw, #join=КОД → #join, #solve-text=… → #solve-text)
  const cleanUrl = () => {
    const h = location.hash.split(/[=&?]/)[0];
    return location.origin + location.pathname + (h && h !== '#' ? h : '');
  };
  function hit() {
    if (!loaded) return;
    const u = cleanUrl();
    if (u === lastUrl) return;
    const ref = lastUrl || document.referrer;
    lastUrl = u;
    window.ym(ID, 'hit', u, { referer: ref, title: document.title });
  }
  function load() {
    if (loaded) return;
    loaded = true;
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
    })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js?id=' + ID, 'ym');
    // defer: первый просмотр отправляем сами, с очищенным адресом
    window.ym(ID, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false, defer: true });
    hit();
  }
  addEventListener('hashchange', () => setTimeout(hit, 0));

  // цели — только названия, никаких данных о человеке
  window.SECH_GOAL = (name, params) => { if (EVMAP[name]) window.SECH_EV(EVMAP[name]); if (loaded && GOALS.indexOf(name) >= 0) try { window.ym(ID, 'reachGoal', name, params || undefined); } catch (e) {} };
  // ссылка на задание: событие конструктора (app.js → hwEmit), одна цель на один набор
  const links = new Set();
  // ссылки обратной связи (data-fb="idea|help") — цель с типом, без данных о человеке
  addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('[data-fb]'); if (a) window.SECH_GOAL('feedback_open', { type: a.getAttribute('data-fb') }); }, true);
  addEventListener('sech:hw', (e) => { const d = e.detail || {}; if (d.type === 'link' && d.code && !links.has(d.code)) { links.add(d.code); window.SECH_GOAL('homework_link'); } });

  // ---------- баннер ----------
  const CSS = `.stats-ban{position:fixed;z-index:150;left:max(12px,env(safe-area-inset-left,0px));right:max(12px,env(safe-area-inset-right,0px));bottom:calc(12px + env(safe-area-inset-bottom,0px));
    max-width:420px;margin:0 auto;background:var(--panel,#fff);color:var(--ink,#1c1c1e);border-radius:18px;padding:14px 14px 12px;box-shadow:0 10px 34px rgba(0,0,0,.22);
    font:14px/1.4 -apple-system,BlinkMacSystemFont,'SF Pro Text','Inter',system-ui,sans-serif;display:flex;flex-direction:column;gap:10px;animation:stats-in .35s cubic-bezier(.2,1.1,.3,1)}
  .stats-ban p{margin:0}.stats-ban a{color:var(--accent,#f26b3a)}
  .stats-ban .row{display:flex;gap:8px}.stats-ban button{flex:1;font:inherit;font-weight:600;border:0;border-radius:12px;min-height:40px;padding:8px 10px;cursor:pointer;background:var(--chip,rgba(118,118,128,.12));color:inherit}
  .stats-ban button.yes{background:var(--accent,#f26b3a);color:var(--accent-ink,#fff)}
  .stats-ban button:focus-visible{outline:2px solid var(--accent,#f26b3a);outline-offset:2px}
  body.has-tabbar .stats-ban{bottom:calc(84px + env(safe-area-inset-bottom,0px))}
  @media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .stats-ban{background:var(--panel,#1c1c1e);color:var(--ink,#fff)}}
  :root[data-theme="dark"] .stats-ban{background:var(--panel,#1c1c1e);color:var(--ink,#fff)}
  @keyframes stats-in{from{opacity:0;transform:translateY(16px)}}
  @media (prefers-reduced-motion: reduce){.stats-ban{animation:none}}`;
  const privacy = () => (document.querySelector('script[src*="metrika.js"]').getAttribute('src').startsWith('../') ? '../' : '') + 'privacy.html#metrika';
  let ban = null;
  // в задаче, уроке и на заставке баннер не мешает: показываем, когда человек на главной или в «Разборе» (или на SEO-странице)
  const busy = () => {
    const b = document.body, c = b.classList;
    if (c.contains('in-train') || c.contains('focus') || c.contains('try-mode') || c.contains('demo-mode') || c.contains('in-hw')) return true;
    const w = document.querySelector('.welcome'), o = document.getElementById('onb');
    return !!(w && w.isConnected) || !!(o && !o.hidden);
  };
  function showBanner() {
    if (ban || get()) return;
    if (busy()) return;
    if (!document.getElementById('stats-css')) { const s = document.createElement('style'); s.id = 'stats-css'; s.textContent = CSS; document.head.appendChild(s); }
    // на главной снизу на телефоне — панель вкладок: баннер поднимаем над ней
    const tabs = document.getElementById('nav-seg');
    document.body.classList.toggle('has-tabbar', !!(tabs && getComputedStyle(tabs).position === 'fixed'));
    ban = document.createElement('div');
    ban.className = 'stats-ban'; ban.setAttribute('role', 'region'); ban.setAttribute('aria-label', 'Статистика посещений');
    ban.innerHTML = `<p>Считаем посещения через Яндекс Метрику — чтобы понимать, что на сайте удобно, а что нет. Запись экрана выключена. <a href="${privacy()}">Подробнее</a></p>
      <div class="row"><button type="button" class="no">Только необходимые</button><button type="button" class="yes">Принять</button></div>`;
    document.body.appendChild(ban);
    ban.querySelector('.yes').onclick = () => choose('yes');
    ban.querySelector('.no').onclick = () => choose('no');
  }
  function hideBanner() { if (ban) { ban.remove(); ban = null; } }
  function choose(v) {
    set(v); hideBanner(); syncSetting();
    if (v === 'yes') load();
    else if (loaded) location.reload(); // Метрика уже загружена — выключаем её перезагрузкой
  }

  // ---------- «Настройки» → «Статистика» (есть только на главной) ----------
  function syncSetting() { const t = document.getElementById('set-stats'); if (t) t.checked = get() === 'yes'; }
  function wireSetting() {
    const t = document.getElementById('set-stats'); if (!t) return;
    syncSetting();
    t.onchange = () => choose(t.checked ? 'yes' : 'no');
  }

  function start() {
    wireSetting();
    // шаг «зашёл»: главная (open), страница тарифов (tarify_open) или другая страница для поиска (seo_open)
    const seo = (document.querySelector('script[src*="metrika.js"]').getAttribute('src') || '').startsWith('../');
    window.SECH_EV(/\/tarify\/?$/.test(location.pathname) ? 'tarify_open' : seo ? 'seo_open' : 'open');
    if (get() === 'yes') load();
    else if (!get()) { setTimeout(showBanner, 1500); const sync = () => setTimeout(() => { if (busy()) hideBanner(); else showBanner(); }, 300); addEventListener('hashchange', sync);
      new MutationObserver(() => { if (ban && busy()) hideBanner(); else if (!ban && !busy()) sync(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] }); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
