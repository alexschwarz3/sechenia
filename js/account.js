// Аккаунт: вход (логин и пароль, код на почту, Telegram, Google), синхронизация прогресса (js/sync.js), классы и задания учителя.
// Сайт полностью работает без входа. Вход нужен для: прогресса на всех устройствах и класса.
// Сервер — server/ (PocketBase). Адрес сервера — одна строка API ниже.
// Подключается до app.js: при запуске кладёт пришедший с сервера прогресс в localStorage, пока app.js его не прочитал.
const SECH_ACC = (() => {
  // адрес сервера: на sechenia.ru — свой домен, на github.io и localhost — временный sslip. Если основной не отвечает — запасной.
  // проверка «сервер недоступен»: localStorage['sech-dev-noapi']='1' — оба адреса ведут в никуда
  const NOAPI = (() => { try { return localStorage.getItem('sech-dev-noapi') === '1'; } catch (e) { return false; } })();
  // проверка на тестовом сервере: localStorage['sech-dev-api']='https://…' — все запросы туда
  const DEVAPI = (() => { try { return localStorage.getItem('sech-dev-api') || ''; } catch (e) { return ''; } })();
  const API_DOMAIN = DEVAPI || (NOAPI ? 'https://127.0.0.1:9' : 'https://api.sechenia.ru');
  const API_SSLIP = DEVAPI || (NOAPI ? 'https://127.0.0.1:10' : 'https://45-90-35-203.sslip.io');
  let API = /(^|\.)sechenia\.ru$/.test(location.hostname) ? API_DOMAIN : API_SSLIP;
  const CONSENT_VER = '2026-12';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const J = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } };
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };

  // ---------- прогресс с сервера — в localStorage до запуска app.js ----------
  let synced = false;
  try { synced = SYNC.boot(localStorage); } catch (e) {}

  // возврат от Google (?code=…&state=…): адрес чистим сразу, до app.js — иначе app.js по адресу без раздела откроет «Практику»,
  // а подмена адреса потом не переключит экран (и кнопка «Главная» не сработает: адрес уже #learn)
  let oauthBack = null;
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('code') && q.get('state')) {
      oauthBack = { code: q.get('code'), state: q.get('state'), o: JSON.parse(sessionStorage.getItem('sech-oauth') || 'null') };
      sessionStorage.removeItem('sech-oauth');
      const back = oauthBack.o && oauthBack.o.back && oauthBack.o.back !== '#' ? oauthBack.o.back : '#learn';
      history.replaceState(null, '', location.pathname + back);
    }
  } catch (e) {}

  // ---------- вход ----------
  const ACC = 'sech-acc', REV = 'sech-sync-rev', LAST = 'sech-sync-at', HWQ = 'sech-hw-queue', HWSRV = 'sech-hw-srv';
  let acc = J(lsGet(ACC, ''), null); // {token, id, email, name}
  let cfg = NOAPI ? null : J(sessionStorage.getItem('sech-acc-cfg') || '', null);
  let me = null; // {teach:[], learn:[]} — классы
  const on = () => !!(acc && acc.token);
  const saveAcc = () => lsSet(ACC, acc ? JSON.stringify(acc) : null);

  // запрос с ограничением по времени: сервер не ответил за ms — считаем, что связи нет (не висим по 30 секунд)
  function fetchT(url, opt, ms) {
    const c = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = c ? setTimeout(() => c.abort(), ms) : 0;
    return fetch(url, Object.assign({}, opt, c ? { signal: c.signal } : {})).finally(() => clearTimeout(t));
  }
  // что упало, коротко и без личных данных: d — домен, s — запасной sslip; timeout / net / http500 …
  const failKind = (e) => (e && e.name === 'AbortError' ? 'timeout' : 'net');
  async function api(method, path, body, ms) {
    const go = (base) => fetchT(base + path, {
      method, headers: { 'Content-Type': 'application/json', ...(acc && acc.token ? { Authorization: acc.token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    }, ms || 15000);
    let r;
    try { r = await go(API); }
    catch (e) { // основной адрес недоступен — пробуем запасной
      if (API === API_SSLIP) throw e;
      try { r = await go(API_SSLIP); API = API_SSLIP; } catch (e2) { throw e2; }
    }

    const data = await r.json().catch(() => null);
    if (r.status === 401 && acc) { signOut(true); }
    if (!r.ok) { const e = new Error((data && data.message) || 'Сервер не ответил'); e.status = r.status; e.data = data; throw e; }
    return data;
  }
  const netErr = (e) => !e || !e.status; // нет сети / сервер недоступен
  const errText = (e) => (netErr(e) ? 'Нет связи с сервером. Проверь интернет и попробуй ещё раз.' : e.message);

  // что умеет сервер. Каждый адрес пробуем отдельно, с коротким таймаутом; если не вышло — запоминаем код причины
  // (показываем мелко в окне входа, чтобы по скриншоту понять, что мешает: сеть, таймаут, ответ сервера)
  let cfgErr = '', cfgBusy = null;
  async function loadCfg(force) {
    if (cfg && !force) { fixCfg(); return cfg; }
    if (cfgBusy) return cfgBusy;
    cfgBusy = (async () => {
      const bases = API === API_SSLIP ? [API_SSLIP] : [API, API_SSLIP], fails = [];
      for (const base of bases) {
        try {
          const r = await fetchT(base + '/api/sech/config', {}, 7000);
          if (!r.ok) { fails.push((base === API_SSLIP ? 's' : 'd') + ':http' + r.status); continue; }
          cfg = await r.json(); API = base; cfgErr = '';
          sessionStorage.setItem('sech-acc-cfg', JSON.stringify(cfg)); sessionStorage.removeItem('sech-acc-diag');
          fixCfg(); return cfg;
        } catch (e) { fails.push((base === API_SSLIP ? 's' : 'd') + ':' + failKind(e)); }
      }
      cfgErr = fails.join(' ') + (navigator.onLine ? '' : ' off') + ' v' + (((document.querySelector('script[src*="account.js"]') || {}).src || '').split('v=')[1] || '?');
      try { sessionStorage.setItem('sech-acc-diag', cfgErr); } catch (e) {}
      return null;
    })();
    try { return await cfgBusy; } finally { cfgBusy = null; }
  }
  // кнопка «Войти» видна всегда. Если сервер входа недоступен — окно скажет об этом и предложит «Повторить».
  // Код на почту: пока на сервере нет SMTP (dev), кнопку не показываем — для проверки localStorage['sech-dev-login']='1'
  const loginReady = () => true;
  const fixCfg = () => { if (cfg && cfg.dev && lsGet('sech-dev-login', '') !== '1') cfg.mail = false; };

  function signedIn(o, keepDlg) {
    lsSet(NUDGE, '1'); // вошёл — объявление о входе больше не нужно
    // новый аккаунт (создан меньше минуты назад) — цель «регистрация» в Метрике, без данных о человеке
    try { if (Date.now() - new Date(String(o.record.created).replace(' ', 'T')).getTime() < 60e3 && window.SECH_GOAL) SECH_GOAL('signup'); } catch (e) {}
    acc = { token: o.token, id: o.record.id, email: o.record.email || '', username: o.record.username || '', name: o.record.name || '' };
    if (dlg && dlg.open && !keepDlg) dlg.close();
    saveAcc(); lsSet(REV, '0');
    renderAll();
    sync({ first: true });
    loadMe();
    // вошёл с приглашением в класс — сразу туда
    if (joinAfter) { const c = joinAfter; joinAfter = ''; setTimeout(() => { location.hash = 'join=' + c; }, 300); }
  }
  function signOut(expired) {
    acc = null; me = null; saveAcc(); lsSet(REV, null); lsSet(LAST, null);
    renderAll();
    if (expired) toast('Вход устарел', 'Войди заново — прогресс на этом устройстве сохранён');
  }

  // Выход: прогресс аккаунта уже на сервере — с устройства его стираем, чтобы после выхода было чистое гостевое
  // состояние (без серии, уроков, доступа). Остаются настройки устройства: тема, звук, Метрика, «знакомство видел».
  const KEEP_ON_OUT = ['sech-onb', 'sech-intro', 'sech-tour-done', 'sech-visited']; // «уже был на сайте, знакомство видел»
  const WIPE_EXTRA = ['sech-progress', 'sech-access', 'sech-usage', 'sech-city-n', 'sech-guess-n', 'sech-pay-after', 'sech-pay-wait', 'sech-sync-meta', 'sech-sync-inbox', 'sech-acc-me'];
  function wipeProgress() {
    const keys = Object.keys(SYNC.KEYS).filter((k) => !KEEP_ON_OUT.includes(k)).concat(WIPE_EXTRA);
    for (const k of keys) { try { localStorage.removeItem(k); } catch (e) {} }
    try { localStorage.removeItem('sech-sync-meta'); sessionStorage.removeItem('sech-acc-cfg'); } catch (e) {} // отметки об удалении, которые наделал removeItem
  }
  async function logOut(msg, sub) {
    if (acc) {
      // перед стиранием — последняя отправка на сервер; если не вышло, спрашиваем
      const t0 = Date.now();
      try { await Promise.race([sync(), new Promise((r) => setTimeout(r, 6000))]); } catch (e) {}
      while (busy && Date.now() - t0 < 6000) await new Promise((r) => setTimeout(r, 200)); // синхронизация уже шла — ждём её
      if (state !== 'ok' && !confirm('Нет связи с сервером — последние изменения могут не сохраниться в аккаунте. Всё равно выйти?')) return;
    }
    signOut(); wipeProgress();
    sessionStorage.setItem('sech-acc-out', JSON.stringify([msg, sub]));
    location.reload();
  }

  // ---------- синхронизация ----------
  let busy = false, again = false, timer = 0, state = 'idle', lastErr = '';
  async function sync(opt) {
    opt = opt || {};
    if (!on()) return;
    if (busy) { again = true; return; }
    if (!navigator.onLine) { state = 'offline'; renderStatus(); return; }
    busy = true; state = 'busy'; renderStatus();
    try {
      let srv = await api('GET', '/api/sech/progress');
      const local = SYNC.local();
      let merged = SYNC.merge(local, srv.data);
      for (let k = 0; k < 4; k++) {
        if (srv.data && SYNC.same(merged, srv.data)) break;
        try { const r = await api('POST', '/api/sech/progress', { rev: srv.rev, data: merged }); srv = { rev: r.rev, data: merged }; break; }
        catch (e) { if (e.status !== 409) throw e; srv = e.data; merged = SYNC.merge(SYNC.local(), srv.data); } // другое устройство успело раньше
      }
      lsSet(REV, String(srv.rev)); lsSet(LAST, String(Date.now()));
      state = 'ok'; lastErr = '';
      if (!SYNC.same(merged, SYNC.local())) { SYNC.stash(merged); reloadSoon(opt.first ? 'Прогресс объединён' : 'Прогресс с другого устройства'); }
      else if (opt.first) toast('Прогресс сохранён в аккаунте', 'Теперь он есть на всех твоих устройствах');
    } catch (e) {
      state = netErr(e) ? 'offline' : 'error'; lastErr = errText(e);
    } finally {
      busy = false; renderStatus();
      if (again) { again = false; setTimeout(sync, 500); }
    }
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(sync, 2500); };
  try { SYNC.watch(localStorage, () => { if (on()) later(); }); } catch (e) {}

  // app.js читает прогресс при запуске — новую версию показываем перезагрузкой, но не посреди задачи:
  // сразу, если ещё ничего не нажато или открыта главная; иначе — при возврате на главную
  let touched = false, pendingMsg = '';
  addEventListener('pointerdown', () => { touched = true; }, { capture: true, once: true });
  addEventListener('keydown', () => { touched = true; }, { capture: true, once: true });
  const safe = () => (!touched || location.hash === '#learn') && !document.querySelector('dialog[open]');
  // страховка: не чаще раза в 30 секунд сама по себе — иначе ждём перехода на главную
  const recent = () => Date.now() - (+sessionStorage.getItem('sech-acc-reload') || 0) < 30000;
  function reloadSoon(msg) { pendingMsg = msg; if (safe() && !recent()) doReload(); }
  function doReload() { sessionStorage.setItem('sech-acc-msg', pendingMsg); sessionStorage.setItem('sech-acc-reload', String(Date.now())); location.reload(); }
  addEventListener('hashchange', () => { if (pendingMsg && safe()) doReload(); });

  // ---------- маленькое сообщение внизу (тот же #toast, что у app.js) ----------
  let toastT = 0;
  function toast(t, s) {
    const el = $('toast'); if (!el) return;
    el.innerHTML = `<span class="toast-ic">${ic('cloud')}</span><span><b>${esc(t)}</b><small>${esc(s || '')}</small></span>`;
    el.hidden = false; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => { el.classList.remove('show'); setTimeout(() => (el.hidden = true), 300); }, 2800);
  }
  const IC = {
    cloudOff: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.75 4.75 0 0 0 7 18.5z"/><path d="M4 4l16 16"/>',
    cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.75 4.75 0 0 0 7 18.5z"/><path d="M9.5 13.5l2 2 3.5-3.5"/>',
    user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M4.8 20c.8-3.8 3.6-5.6 7.2-5.6s6.4 1.8 7.2 5.6"/>',
    // регистрация: человек и плюс — «новый аккаунт», отличается от «Вход»
    userAdd: '<circle cx="10" cy="8.5" r="3.6"/><path d="M3 20c.8-3.8 3.5-5.6 7-5.6 1.5 0 2.9.3 4 .9"/><path d="M18.5 13.5v6M15.5 16.5h6"/>',
    class: '<path d="M3.5 9.5L12 5l8.5 4.5L12 14z"/><path d="M7 11.5v4.2c1.4 1.3 3 1.9 5 1.9s3.6-.6 5-1.9v-4.2"/><path d="M20.5 9.5v5"/>',
    mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4 7l8 6 8-6"/>',
    check: '<path d="M5 12.5l4.2 4.2L19 7"/>', eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', chev: '<path d="M9 6l6 6-6 6"/>', copy: '<rect x="8" y="8" width="11.5" height="11.5" rx="2.5"/><path d="M15.5 8V6a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
    trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12.5h8L17 7"/>', back: '<path d="M15 6l-6 6 6 6"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  };
  const ic = (k, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;

  // ---------- окно входа ----------
  // Способы: логин и пароль (работает всегда), код на почту, Telegram (через бота), Google. Один аккаунт — несколько способов.
  // Экраны: main (пароль + другие способы) · reg · mail (почта → code) · reset (забыл пароль → code → newpw) · tg · google · link (привязать почту)
  let dlg = null, step = 'main', email = '', otpId = '', busyDlg = false, joinAfter = '', mode = '', tgCode = '', tgLink = '', tgTimer = 0;
  const X_BTN = '<button type="button" class="acc-x" aria-label="Закрыть"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  // согласие без галочки: строка мелким текстом под кнопкой; нажатие кнопки = согласие (сервер всё равно записывает дату и версию)
  const CONSENT = (btn) => `<p class="acc-legal-note">${btn ? `Нажимая «${btn}», ты` : 'Входя впервые, ты'} соглашаешься с <a href="privacy.html" target="_blank" rel="noopener">политикой обработки персональных данных</a>. Если тебе нет 14 лет — нужно согласие родителей.</p>`;
  const consentOk = () => true;
  const NEED_CONSENT = 'Отметь согласие на обработку данных — без него аккаунт не создать.';
  // фирменные логотипы — как есть, не перекрашиваем: Telegram — голубой круг с белым самолётиком,
  // Google — стандартная 4-цветная «G» на белой плашке (так требуют правила бренда, в тёмной теме тоже)
  const tgIc = '<svg class="acc-brand acc-tg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#26A5E4"/><path fill="#fff" d="M16.906 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>';
  const gIc = '<span class="acc-g" aria-hidden="true"><svg class="acc-brand" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg></span>';
  function openLogin(reason, at) {
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.className = 'acc-dlg'; dlg.setAttribute('aria-labelledby', 'acc-h');
      document.body.appendChild(dlg);
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
      dlg.addEventListener('close', () => { clearTimeout(tgTimer); tgCode = ''; });
    }
    dlg.dataset.reason = reason || '';
    if (!cfg) { // конфиг ещё не загрузился (плохая сеть) — пробуем сейчас, в окне видно ожидание
      go('wait'); if (!dlg.open) dlg.showModal();
      loadCfg(true).then((c) => { if (!dlg.open || step !== 'wait') return; if (c) { go(at || 'main'); renderAll(); } else go('neterr'); });
      return;
    }
    go(at || 'main');
    if (!dlg.open) dlg.showModal();
  }
  function go(s, msg) {
    step = s; clearTimeout(tgTimer);
    renderDlg(msg);
    setTimeout(() => { const i = dlg.querySelector('input:not([type=checkbox])'); if (i && !matchMedia('(pointer:coarse)').matches) i.focus(); }, 50);
  }
  const box = (badge, title, sub, body, msg) => `<form method="dialog" class="acc-box" novalidate>${X_BTN}
      <span class="acc-badge">${badge}</span><h2 id="acc-h">${title}</h2>${sub ? `<p class="acc-sub">${sub}</p>` : ''}${body}
      <p class="acc-msg" id="acc-msg" role="alert">${esc(msg || '')}</p></form>`;
  const field = (id, label, attrs, hint) => `<label class="hw-field"><span>${label}</span><input id="${id}" ${attrs}>${hint ? `<small class="acc-hint">${hint}</small>` : ''}</label>`;
  const pwField = (id, label, hint, auto) => `<label class="hw-field acc-pw"><span>${label}</span><span class="acc-pwrow"><input id="${id}" type="password" autocomplete="${auto}" minlength="8" maxlength="72"><button type="button" class="acc-show" data-show="${id}" aria-label="Показать пароль">Показать</button></span>${hint ? `<small class="acc-hint">${hint}</small>` : ''}</label>`;
  function renderDlg(msg) {
    const c = cfg || {}, why = dlg.dataset.reason || 'Прогресс будет на всех твоих устройствах, а учитель увидит задания класса.';
    const others = [c.mail && `<button class="btn" data-go="mail" value="">${ic('mail')}Код на почту</button>`, c.tg && `<button class="btn" data-go="tg" value="">${tgIc}Telegram</button>`,
      c.google && `<button class="btn" data-go="google" value="">${gIc}Google</button>`].filter(Boolean);
    let h = '';
    if (step === 'wait') h = box(ic('user'), 'Вход', '', '<p class="acc-wait" aria-live="polite">Подключаемся к серверу входа…</p>', msg);
    else if (step === 'neterr') h = box(ic('cloudOff'), 'Сервер входа недоступен', 'Не получается связаться с сервером входа. Попробуй другой интернет (Wi-Fi или мобильный) и нажми «Повторить». Прогресс на этом устройстве никуда не пропадёт.',
      `<button class="btn primary acc-go" id="acc-retry" value="">Повторить</button><p class="acc-diag">Код: ${esc(cfgErr || '—')}</p>`, msg);
    else if (step === 'main') h = box(ic('user'), 'Вход', esc(why), `
      ${field('acc-login', 'Логин или почта', 'autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="80"')}
      ${pwField('acc-pass', 'Пароль', '', 'current-password')}
      <button class="btn primary acc-go" id="acc-pwgo" value="">Войти</button>
      <div class="acc-row"><button class="textbtn" data-go="reg" value="">Создать аккаунт</button>${c.mail ? '<button class="textbtn" data-go="reset" value="">Забыл пароль</button>' : ''}</div>
      ${others.length ? `<p class="acc-or"><span>или</span></p><div class="acc-oauth">${others.join('')}</div>${CONSENT('')}` : ''}`, msg);
    else if (step === 'reg') h = box(ic('userAdd'), 'Новый аккаунт', 'Без почты и телефона: только логин и пароль.', `
      ${field('acc-login', 'Логин', 'autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30" placeholder="например, petya.ivanov"', 'Латинские буквы, цифры, точка, _ и -. От 3 знаков.')}
      ${pwField('acc-pass', 'Пароль', 'От 8 знаков. Не 12345678 и не совпадает с логином.', 'new-password')}
      ${c.mail ? field('acc-email', 'Почта — по желанию', 'type="email" autocomplete="email" inputmode="email" placeholder="name@mail.ru"', 'Нужна, чтобы восстановить пароль. Без почты забытый пароль не вернуть — придётся заводить новый аккаунт.') : '<p class="acc-warn">Запиши пароль: восстановить его без почты нельзя.</p>'}
      <button class="btn primary acc-go" id="acc-reg" value="">Создать аккаунт</button>
      ${CONSENT('Создать аккаунт')}
      <div class="acc-row"><button class="textbtn" data-go="main" value="">У меня уже есть аккаунт</button></div>
      ${others.length ? `<p class="acc-or"><span>или без пароля</span></p><div class="acc-oauth">${others.join('')}</div><p class="acc-hint acc-or-note">Первый вход любым из этих способов сам создаёт аккаунт.</p>` : ''}`, msg);
    else if (step === 'mail' || step === 'reset' || step === 'link') h = box(ic('mail'), step === 'reset' ? 'Забыл пароль' : step === 'link' ? 'Привязать почту' : 'Код на почту',
      step === 'reset' ? 'Пришлём код на почту, привязанную к аккаунту. Войдёшь по коду — и сразу задашь новый пароль.' : step === 'link' ? 'Пришлём код — после этого входить можно будет и по почте, а пароль — восстановить.' : 'Без пароля: пришлём код, входишь по нему.', `
      ${field('acc-email', 'Почта', `type="email" autocomplete="email" inputmode="email" placeholder="name@mail.ru" value="${esc(email)}"`)}
      <button class="btn primary acc-go" id="acc-send" value="">Получить код</button>
      ${step === 'mail' ? CONSENT('Получить код') : ''}
      ${step !== 'link' ? '<div class="acc-row"><button class="textbtn" data-go="main" value="">Назад</button></div>' : ''}`, msg);
    else if (step === 'code') h = box(ic('mail'), 'Код из письма', `Отправили на <b>${esc(email)}</b>. Письмо может прийти через минуту — загляни и в «Спам».`, `
      <label class="hw-field"><span>Код</span><input id="acc-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" placeholder="000000" class="acc-code"></label>
      <button class="btn primary acc-go" id="acc-ok" value="">${mode === 'link' ? 'Привязать' : 'Войти'}</button>
      <div class="acc-row"><button class="textbtn" data-go="${mode || 'mail'}" value="">Другая почта</button><button class="textbtn" id="acc-resend" value="" disabled>Прислать ещё раз</button></div>`, msg);
    else if (step === 'newpw') h = box(ic('user'), mode === 'reset' ? 'Новый пароль' : me && me.methods && me.methods.password ? 'Сменить пароль' : 'Задать пароль',
      mode === 'reset' ? 'Ты вошёл по коду. Придумай новый пароль — на других устройствах нужно будет войти заново.' : 'Чтобы входить по логину и паролю.', `
      ${me && me.methods && !me.methods.username && !me.methods.email ? field('acc-login', 'Логин', 'autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30"', 'Латинские буквы, цифры, точка, _ и -.') : me && me.methods && me.methods.username ? `<p class="acc-sub">Логин: <b>${esc(me.methods.username)}</b></p>` : ''}
      ${pwField('acc-pass', 'Пароль', 'От 8 знаков.', 'new-password')}
      <button class="btn primary acc-go" id="acc-setpw" value="">Сохранить пароль</button>`, msg);
    else if (step === 'tg') h = box(tgIc, mode === 'link' ? 'Привязать Telegram' : 'Вход через Telegram', 'Откроется бот. Нажми в нём «Старт» и вернись сюда — вход случится сам.', `
      <a class="btn acc-go acc-brandbtn" id="acc-tgopen" href="${esc(tgLink || '#')}" target="_blank" rel="noopener" ${tgLink ? '' : 'aria-disabled="true"'}>${tgIc}Открыть Telegram</a>
      <p class="acc-wait" id="acc-wait" aria-live="polite">${tgLink ? 'Ждём, когда нажмёшь «Старт»…' : 'Готовим ссылку…'}</p>
      ${mode === 'link' ? '' : CONSENT('Открыть Telegram')}
      ${mode === 'link' ? '' : '<div class="acc-row"><button class="textbtn" data-go="main" value="">Другой способ</button></div>'}`, msg);
    else if (step === 'google') h = box(gIc, mode === 'link' ? 'Привязать Google' : 'Вход через Google', 'Откроется страница Google, потом вернёшься сюда. Из России Google иногда не открывается — тогда войди другим способом.', `
      <button class="btn acc-go acc-brandbtn" id="acc-ggo" value="">${gIc}Продолжить с Google</button>
      ${mode === 'link' ? '' : CONSENT('Продолжить с Google')}
      ${mode === 'link' ? '' : '<div class="acc-row"><button class="textbtn" data-go="main" value="">Другой способ</button></div>'}`, msg);
    dlg.innerHTML = h;
    wireDlg();
  }
  function wireDlg() {
    const f = dlg.querySelector('form'), m = $('acc-msg'), val = (id) => ($(id) ? $(id).value.trim() : '');
    const say = (t) => { m.textContent = t; };
    const run = async (fn) => { if (busyDlg) return; busyDlg = true; try { await fn(); } catch (err) { say(err.status === 429 ? (err.message || 'Слишком много попыток. Подожди пару минут.') : errText(err)); } finally { busyDlg = false; } };
    const okMail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
    const actions = {
      neterr: () => { go('wait'); loadCfg(true).then((c) => { if (!dlg.open) return; if (c) { go('main'); renderAll(); } else go('neterr'); }); },
      main: () => run(async () => {
        const login = val('acc-login').toLowerCase(), pw = $('acc-pass').value;
        if (!login || !pw) { say('Впиши логин (или почту) и пароль.'); return; }
        say('Входим…');
        try { const r = await api('POST', '/api/collections/users/auth-with-password', { identity: login, password: pw }); dlg.close(); signedIn(r); }
        catch (err) { if (err.status === 400) { say('Неверный логин или пароль.'); return; } throw err; }
      }),
      reg: () => run(async () => {
        const login = val('acc-login').toLowerCase(), pw = $('acc-pass').value, mail = val('acc-email').toLowerCase();
        if (!/^[a-z0-9][a-z0-9_.-]{2,29}$/.test(login)) { say('Логин: от 3 до 30 латинских букв или цифр (можно . _ -).'); $('acc-login').focus(); return; }
        if (pw.length < 8) { say('Пароль — не короче 8 знаков.'); $('acc-pass').focus(); return; }
        if (mail && !okMail(mail)) { say('Проверь почту — в ней ошибка. Или оставь поле пустым.'); return; }
        say('Создаём…');
        const r = await api('POST', '/api/sech/register', { username: login, password: pw, consent: true });
        signedIn(r, true);
        if (mail) { email = mail; mode = 'link'; try { await api('POST', '/api/sech/email', { email: mail }); go('code', ''); } catch (err) { dlg.close(); toast('Аккаунт создан', 'Почту привяжешь в настройках: ' + errText(err)); } }
        else dlg.close();
      }),
      mail: () => sendCode('mail'), reset: () => sendCode('reset'), link: () => sendCode('link'),
      code: () => run(async () => {
        const c = val('acc-code').replace(/\D/g, '');
        if (c.length !== 6) { say('В коде 6 цифр.'); return; }
        say('Проверяем…');
        if (mode === 'link') {
          const r = await api('POST', '/api/sech/email/confirm', { code: c });
          me = Object.assign(me || {}, { methods: r.methods }); acc.email = r.email; saveAcc(); dlg.close(); renderSettings(); toast('Почта привязана', r.email); return;
        }
        try { const r = await api('POST', '/api/collections/users/auth-with-otp', { otpId, password: c }); signedIn(r, true); if (mode === 'reset') { await loadMe(); go('newpw'); } else dlg.close(); }
        catch (err) { if (err.status === 400) { say('Код не подошёл или устарел. Проверь цифры или пришли новый.'); return; } throw err; }
      }),
      newpw: () => run(async () => {
        const pw = $('acc-pass').value, login = val('acc-login').toLowerCase();
        if (pw.length < 8) { say('Пароль — не короче 8 знаков.'); return; }
        const r = await api('POST', '/api/sech/password', { password: pw, username: login || undefined });
        acc.token = r.token; saveAcc(); dlg.close(); loadMe(); toast('Пароль сохранён', 'Теперь можно входить по логину и паролю');
      }),
      google: () => oauth('google', say, mode === 'link' || consentOk()),
      tg: () => {},
    };
    async function sendCode(kind) {
      await run(async () => {
        const e = val('acc-email').toLowerCase();
        if (!okMail(e)) { say('Проверь почту — в ней ошибка.'); $('acc-email').focus(); return; }
        say('Отправляем…');
        if (kind === 'link') await api('POST', '/api/sech/email', { email: e });
        else {
          if (kind === 'mail' && !consentOk()) { // согласие нужно только новому аккаунту — сервер скажет
            try { const r = await api('POST', '/api/collections/users/request-otp', { email: e, consent: false }); otpId = r.otpId; }
            catch (err) { if (err.status === 400) { say('Аккаунта с этой почтой ещё нет. ' + NEED_CONSENT); return; } throw err; }
          } else { const r = await api('POST', '/api/collections/users/request-otp', kind === 'reset' ? { email: e, reset: true } : { email: e, consent: true }); otpId = r.otpId; }
        }
        email = e; mode = kind; go('code');
      });
    }
    // Enter в поле = главная кнопка экрана (крестик — type=button, иначе Enter закрывал бы окно)
    f.addEventListener('submit', (ev) => { ev.preventDefault(); (actions[step] || (() => {}))(); });
    dlg.querySelector('.acc-x').onclick = () => dlg.close();
    dlg.querySelectorAll('[data-go]').forEach((b) => (b.onclick = (ev) => {
      ev.preventDefault(); const t = b.dataset.go;
      if (t === 'tg' || t === 'google' || t === 'main' || t === 'reg') mode = ''; else if (t === 'mail' || t === 'reset') mode = t;
      if (t === 'tg') startTg(); else go(t);
    }));
    dlg.querySelectorAll('[data-show]').forEach((b) => (b.onclick = () => { const i = $(b.dataset.show), show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? 'Скрыть' : 'Показать'; b.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль'); }));
    if ($('acc-code')) $('acc-code').addEventListener('input', (ev) => { ev.target.value = ev.target.value.replace(/\D/g, '').slice(0, 6); if (ev.target.value.length === 6) actions.code(); });
    // «прислать ещё раз» — через минуту (столько же ждёт и сервер)
    if ($('acc-resend')) { const b = $('acc-resend'); let n = 60; const t = setInterval(() => { if (!b.isConnected) return clearInterval(t); n--; b.textContent = n > 0 ? `Ещё раз через ${n} с` : 'Прислать ещё раз'; if (n <= 0) { b.disabled = false; clearInterval(t); } }, 1000);
      b.textContent = 'Ещё раз через 60 с'; b.onclick = (ev) => { ev.preventDefault(); if (mode === 'link') go('link'); else sendCode(mode || 'mail'); }; }
    if ($('acc-tgopen')) $('acc-tgopen').onclick = (ev) => { if (!tgLink) ev.preventDefault(); };
  }

  // Telegram: одноразовый код → бот → сайт спрашивает сервер, пока вход не подтвердится (10 минут)
  async function startTg(link) {
    mode = link ? 'link' : ''; tgLink = ''; tgCode = '';
    go('tg');
    try { const r = await api('POST', '/api/sech/tg/start', {}); tgCode = r.code; tgLink = r.link; }
    catch (e) { go('tg', errText(e)); return; }
    const a = $('acc-tgopen'); if (a) { a.href = tgLink; a.removeAttribute('aria-disabled'); }
    const w = $('acc-wait'); if (w) w.textContent = 'Ждём, когда нажмёшь «Старт»…';
    const t0 = Date.now(), code = tgCode;
    const poll = async () => {
      if (!dlg.open || tgCode !== code || step !== 'tg') return;
      if (Date.now() - t0 > 600e3) { go('tg', 'Ссылка устарела. Нажми «Другой способ» и начни заново.'); return; }
      try {
        const r = await api('POST', '/api/sech/tg/check', { code, consent: true });
        if (r.wait) { tgTimer = setTimeout(poll, document.hidden ? 4000 : 2000); return; }
        if (r.need) { const mm = $('acc-msg'); if (mm) mm.textContent = 'Аккаунта с этим Telegram ещё нет. ' + NEED_CONSENT; tgTimer = setTimeout(poll, 2000); return; }
        tgCode = '';
        if (r.linked) { me = Object.assign(me || {}, { methods: r.me.methods }); dlg.close(); renderSettings(); toast('Telegram привязан', 'Теперь можно входить через него'); return; }
        dlg.close(); signedIn(r);
      } catch (e) { if (netErr(e)) { tgTimer = setTimeout(poll, 4000); return; } const mm = $('acc-msg'); if (mm) mm.textContent = errText(e); }
    };
    tgTimer = setTimeout(poll, 2000);
  }

  // Google: уходим на их страницу, они возвращают на сайт с ?code=…&state=…
  const redirectURL = () => location.origin + location.pathname;
  async function oauth(name, say, consent) {
    try {
      const m = await api('GET', '/api/collections/users/auth-methods');
      const p = ((m.oauth2 && m.oauth2.providers) || []).find((x) => x.name === name);
      if (!p) { say('Этот способ входа пока не настроен.'); return; }
      sessionStorage.setItem('sech-oauth', JSON.stringify({ name, state: p.state, verifier: p.codeVerifier, back: location.hash, consent: !!consent }));
      location.href = p.authURL + encodeURIComponent(redirectURL());
    } catch (e) { say(errText(e)); }
  }
  async function oauthReturn() {
    if (!oauthBack) return;
    const { code, state: st, o } = oauthBack; oauthBack = null;
    if (!o || o.state !== st) return;
    const linking = on();
    try {
      // уже вошёл — PocketBase привязывает Google к этому аккаунту (запрос идёт с его токеном)
      const r = await api('POST', '/api/collections/users/auth-with-oauth2', { provider: o.name, code, codeVerifier: o.verifier, redirectURL: redirectURL(), createData: o.consent ? { consent_ver: CONSENT_VER } : {} });
      if (linking) { acc.token = r.token; saveAcc(); loadMe(); toast('Google привязан', 'Теперь можно входить через него'); }
      else signedIn(r);
    } catch (e) { toast('Не получилось войти через Google', e.status === 400 && !o.consent ? 'Аккаунта ещё нет — отметь согласие на обработку данных' : errText(e)); }
  }

  // ---------- настройки: блок «Аккаунт» и «Способы входа» ----------
  function renderStatus() {
    const s = $('acc-sync'); if (!s) return;
    const at = +lsGet(LAST, '0');
    s.textContent = state === 'busy' ? 'Синхронизация…' : state === 'offline' ? 'Нет связи — синхронизируем, когда появится интернет'
      : state === 'error' ? lastErr : at ? 'Синхронизировано ' + when(at) : 'Ещё не синхронизировано';
    s.classList.toggle('bad', state === 'error');
  }
  const when = (ms) => { const d = new Date(ms), now = new Date(); const hm = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === now.toDateString() ? 'в ' + hm : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) + ' в ' + hm; };
  const whoAmI = () => { const mt = (me && me.methods) || {}; return acc.email || mt.email || mt.username || acc.username || (mt.tg ? 'Вход через Telegram' : 'Аккаунт'); };
  function renderSettings() {
    const box = $('set-acc'); if (!box) return;
    if (!on()) {
      box.hidden = false;
      box.innerHTML = `<h3>Аккаунт</h3><div class="acc-card"><p><b class="acc-local">Прогресс хранится только на этом устройстве.</b> Войди — и он будет на всех устройствах, а ещё можно вступить в класс. Без входа всё работает как прежде.</p><button class="btn primary" id="acc-signin">Войти</button><div id="acc-pay" hidden></div></div>`;
      if (typeof SECH_PAY !== 'undefined') SECH_PAY.slot($('acc-pay'));
      $('acc-signin').onclick = () => { closeSettings(); openLogin(); };
      return;
    }
    const mt = (me && me.methods) || null, c = cfg || {};
    const row = (k, title, has, sub, act) => `<li class="acc-m"><span class="acc-m-ic${has ? ' on' : ''}">${has ? ic('check') : ''}</span><span class="acc-m-t"><b>${title}</b><small>${esc(sub)}</small></span>${act ? `<button class="btn" data-link="${k}">${act}</button>` : ''}</li>`;
    box.hidden = false;
    box.innerHTML = `<h3>Аккаунт</h3><div class="acc-card">
      <div class="acc-me">${ic('user')}<span><b>${esc(whoAmI())}</b><small id="acc-sync" aria-live="polite"></small></span></div>
      <div id="acc-pay" hidden></div>
      <div class="acc-btns"><button class="btn" id="acc-now">Синхронизировать</button><button class="btn" id="acc-cls">${ic('class')}Класс</button><button class="btn ghost" id="acc-out">Выйти</button></div></div>
      ${mt ? `<h3>Способы входа</h3><ul class="acc-card acc-methods">
        ${row('pw', 'Логин и пароль', mt.password, mt.password ? (mt.username ? 'Логин: ' + mt.username : 'Логин — твоя почта') : 'Не задан', mt.password ? 'Сменить' : 'Задать')}
        ${c.mail || mt.email ? row('mail', 'Почта', !!mt.email, mt.email || (mt.password ? 'Без почты забытый пароль не восстановить' : 'Не привязана'), mt.email ? '' : 'Привязать') : ''}
        ${c.tg || mt.tg ? row('tg', tgIc + 'Telegram', mt.tg, mt.tg ? 'Привязан' : 'Не привязан', mt.tg ? '' : 'Привязать') : ''}
        ${c.google || mt.google ? row('google', gIc + 'Google', mt.google, mt.google ? 'Привязан' : 'Не привязан', mt.google ? '' : 'Привязать') : ''}
      </ul>` : ''}
      ${mt && mt.tg ? `<div class="acc-card acc-remind"><label for="acc-remind"><b>Напоминать в Telegram</b><small>Если цель дня ещё не выполнена — раз в день. Выключить можно и в боте: /stop</small></label>
        <select id="acc-remind" class="acc-remind-sel">${[[0, 'Выкл'], [17, '17:00'], [19, '19:00'], [21, '21:00']].map(([v, t]) => `<option value="${v}"${(+(me && me.remind_at) || 0) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></div>` : ''}
      <div class="acc-card acc-foot"><button class="textbtn acc-del" id="acc-del">Удалить аккаунт</button>
      <div class="set-confirm" id="acc-del-confirm" hidden><p>Удалятся аккаунт, прогресс на сервере и на этом устройстве, твои классы и итоги заданий. Отменить нельзя.</p><div class="row"><button class="btn" id="acc-del-no">Оставить</button><button class="btn danger" id="acc-del-yes">Удалить навсегда</button></div></div>
      <p class="acc-legal"><a href="privacy.html" target="_blank" rel="noopener">Политика обработки персональных данных</a></p></div>`;
    renderStatus();
    if (typeof SECH_PAY !== 'undefined') SECH_PAY.slot($('acc-pay'));
    $('acc-now').onclick = () => sync();
    $('acc-cls').onclick = () => { closeSettings(); location.hash = 'class'; };
    $('acc-out').onclick = () => logOut('Ты вышел', 'Прогресс сохранён в аккаунте — войди, и он вернётся');
    $('acc-del').onclick = () => { $('acc-del-confirm').hidden = false; };
    $('acc-del-no').onclick = () => { $('acc-del-confirm').hidden = true; };
    $('acc-del-yes').onclick = async () => {
      try { await api('DELETE', '/api/sech/me'); acc = null; logOut('Аккаунт удалён', 'Данные стёрты с сервера и с этого устройства'); }
      catch (e) { $('acc-del-confirm').querySelector('p').textContent = errText(e); }
    };
    // напоминания в Telegram (время по Москве); сервер знает, привязан ли Telegram
    if ($('acc-remind')) $('acc-remind').onchange = async (ev) => {
      const sel = ev.target, was = String((me && me.remind_at) || 0);
      try { const r = await api('POST', '/api/sech/remind', { at: +sel.value }); if (me) me.remind_at = r.remind_at; toast(r.remind_at ? 'Напомню в ' + r.remind_at + ':00' : 'Напоминания выключены', r.remind_at ? 'по Москве, если цель дня ещё не выполнена' : ''); }
      catch (e) { sel.value = was; toast('Не получилось', errText(e)); }
    };
    box.querySelectorAll('[data-link]').forEach((b) => (b.onclick = () => {
      const k = b.dataset.link; closeSettings();
      if (k === 'pw') { mode = ''; openLogin('', 'newpw'); }
      else if (k === 'mail') { mode = 'link'; email = ''; openLogin('', 'link'); }
      else if (k === 'tg') { openLogin(''); startTg(true); }
      else if (k === 'google') { mode = 'link'; openLogin('', 'google'); }
    }));
  }
  const closeSettings = () => { const s = $('settings'); if (s && !s.hidden) { const b = $('set-close'); if (b) b.click(); else s.hidden = true; } };
  // сброс курса при входе стирает прогресс и на других устройствах — скажем об этом честно
  function resetNote() {
    const p = document.querySelector('#set-reset-confirm p'); if (!p) return;
    p.textContent = on() ? 'Пройденные уроки, повторения и результаты тестов удалятся на всех твоих устройствах. Отменить нельзя.'
      : 'Пройденные уроки, повторения и результаты тестов удалятся с этого устройства. Отменить нельзя.';
  }

  // ---------- главная: класс ----------
  async function loadMe() {
    if (!on()) return;
    try {
      const [m, w] = await Promise.all([api('GET', '/api/sech/me'), api('GET', '/api/sech/my')]);
      me = { teach: m.teach, learn: w.classes, work: w.assignments, methods: m.methods, remind_at: m.remind_at || 0 };
      if ((m.email || '') !== acc.email) { acc.email = m.email || ''; saveAcc(); }
      if (m.name !== acc.name) { acc.name = m.name; saveAcc(); }
      const map = J(lsGet(HWSRV, ''), {});
      for (const a of w.assignments) map[a.set] = a.id;
      lsSet(HWSRV, JSON.stringify(map));
      lsSet('sech-acc-me', JSON.stringify(me));
    } catch (e) { if (!me) me = J(lsGet('sech-acc-me', ''), null); }
    renderHome(); renderSettings();
    if (location.hash.startsWith('#class')) route(location.hash);
  }
  // главная, справа сверху рядом с серией: «Войти» (человек с плюсом) или кружок аккаунта
  function renderHomeAcc() {
    const top = document.querySelector('#view-learn .home-top'); if (!top) return;
    let b = $('home-acc');
    if (!b) {
      const pill = $('streak-pill'), wrap = document.createElement('div'); wrap.className = 'home-top-r';
      b = document.createElement('button'); b.id = 'home-acc'; b.type = 'button';
      if (pill) { pill.replaceWith(wrap); wrap.append(b, pill); } else { wrap.append(b); top.append(wrap); }
      b.onclick = (e) => {
        if (!on()) { openLogin(); return; }
        e.stopPropagation(); const sb = $('btn-settings'); if (sb) sb.click();
        setTimeout(() => { const a = $('set-acc'); if (a) a.scrollIntoView({ block: 'start' }); }, 60);
      };
    }
    if (on()) { b.className = 'home-acc in'; b.innerHTML = ic('user'); b.setAttribute('aria-label', 'Аккаунт: ' + whoAmI()); b.title = whoAmI(); b.hidden = false; }
    else { b.className = 'home-acc'; b.innerHTML = ic('userAdd') + '<span>Войти</span>'; b.setAttribute('aria-label', 'Войти или создать аккаунт'); b.title = 'Войти или создать аккаунт'; b.hidden = !loginReady(); }
  }
  // Разовое объявление для тех, кто уже пользовался сайтом без входа: «Теперь можно войти».
  // Показываем один раз — только гостю, после знакомства, и только если на устройстве уже есть прогресс
  // (урок, решённая задача, день с занятиями, достижение). Новым посетителям без прогресса — нет.
  // После «Войти», «Понятно» или входа любым способом — больше никогда (флаг sech-login-news).
  const NUDGE = 'sech-login-news';
  function nudgeWorth() {
    const prog = J(lsGet('sech-prog2', ''), {}), days = J(lsGet('sech-days', ''), {}), badges = J(lsGet('sech-badges', ''), {});
    return Object.values(prog).some((x) => x && (x.done || x.tested)) || (+lsGet('sech-solved', '0') || 0) >= 1
      || Object.values(days).some((x) => x && x.n > 0) || Object.keys(badges).length > 0 || !!lsGet('sech-test-done', '');
  }
  const nudgeOk = () => !on() && !!lsGet('sech-intro', '') && !lsGet(NUDGE, '') && nudgeWorth();
  function renderNudge(box) {
    if (!nudgeOk()) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = `<div class="acc-nudge" role="region" aria-label="Новое: вход в аккаунт">
      <span class="acc-nudge-ic">${ic('cloud')}</span>
      <div class="acc-nudge-t"><b>Теперь можно войти</b><small>Создай аккаунт — и прогресс сохранится. Его можно будет открыть на любом устройстве.</small>
      <div class="acc-nudge-b"><button class="btn primary" id="nudge-go" type="button">Войти</button><button class="btn ghost" id="nudge-no" type="button">Понятно</button></div></div></div>`;
    const done = () => lsSet(NUDGE, '1');
    $('nudge-go').onclick = () => { done(); if (window.SECH_GOAL) SECH_GOAL('signup_prompt'); box.hidden = true; box.innerHTML = ''; openLogin('Прогресс будет на любом твоём устройстве и не пропадёт, если сменишь телефон.'); };
    $('nudge-no').onclick = () => {
      done();
      const card = box.querySelector('.acc-nudge'); if (card) card.classList.add('gone');
      setTimeout(() => { box.hidden = true; box.innerHTML = ''; }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220);
    };
  }
  // главная показывается заново (возврат из урока) — напоминание тоже пересчитываем
  addEventListener('hashchange', () => { if (location.hash === '#learn' && !on()) setTimeout(() => { const b = $('cls-home'); if (b) renderNudge(b); }, 50); });
  function renderHome() {
    renderHomeAcc();
    const box = $('cls-home'); if (!box) return;
    if (!on()) { renderNudge(box); return; }
    const m = me || J(lsGet('sech-acc-me', ''), null);
    const work = (m && m.work) || [];
    const open = work.filter((a) => a.res.filter((x) => x.status).length < a.n);
    box.hidden = false;
    box.innerHTML = `<h2 class="sec-title">Класс</h2>
      ${work.length ? `<ul class="hw-run cls-list">${work.slice(0, 4).map((a) => assignRow(a)).join('')}</ul>` : ''}
      <button class="hw-entry cls-entry" id="cls-open"><span class="hw-entry-ic">${ic('class')}</span>
        <span><b>${m && (m.learn.length || m.teach.length) ? 'Мои классы' : 'Вступить в класс'}</b><small>${m && m.learn.length ? esc(m.learn.map((c) => c.name).join(', ')) + (open.length ? ' · ' + open.length + ' ' + nw(open.length, 'задание', 'задания', 'заданий') + ' ждут' : ' · всё решено') : m && m.teach.length ? 'Учитель: ' + m.teach.length + ' ' + nw(m.teach.length, 'класс', 'класса', 'классов') : 'По коду от учителя. Или создай свой класс, если ты учитель'}</small></span>
        ${ic('chev', 'hw-chev')}</button>`;
    $('cls-open').onclick = () => { location.hash = 'class'; };
    box.querySelectorAll('[data-set]').forEach((b) => (b.onclick = () => openAssign(b.dataset.set)));
  }
  const nw = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c);
  function assignRow(a) {
    const done = a.res.filter((x) => x.status).length, all = done >= a.n;
    return `<li><button class="hw-open" data-set="${esc(a.set)}"><span class="hw-txt"><b>${esc(a.title || 'Задание')}</b><small>${esc(a.className)} · ${all ? 'всё решено' : `решено ${done} из ${a.n}`}</small></span>
      <span class="hw-state${all ? ' ok' : ''}">${all ? ic('check') : ''}</span></button></li>`;
  }
  function openAssign(set) { location.hash = 'hw=' + set; }

  // ---------- экраны класса: #class (мои классы), #class=ID (таблица учителя), #join=КОД ----------
  let poll = 0, view = null;
  const V = () => $('view-class');
  function route(h) {
    clearInterval(poll); view = null;
    const v = V(); if (!v) return;
    window.scrollTo(0, 0);
    if (h.startsWith('#join')) return joinPage(decodeURIComponent(h.slice(6)).toUpperCase());
    if (!on()) return needLogin(v, 'Войди, чтобы вступить в класс или создать свой.');
    const m = h.match(/^#class=(\w+)$/);
    if (m) return classPage(m[1]);
    return classesPage();
  }
  function needLogin(v, why) {
    v.innerHTML = `<div class="hw-head"><p class="hw-kicker">Класс</p><h1 class="hw-title">Сначала войди</h1><p class="hw-sub">${esc(why)}</p></div>
      ${loginReady() || lsGet('sech-dev-login', '') ? `<button class="btn primary hw-go" id="cls-login">Войти</button>` : `<p class="hw-sub">Вход скоро заработает.</p>`}`;
    if ($('cls-login')) $('cls-login').onclick = () => openLogin(why);
  }
  function classesPage() {
    const v = V(), m = me || { teach: [], learn: [], work: [] };
    v.innerHTML = `<div class="hw-head"><p class="hw-kicker">Класс</p><h1 class="hw-title">Мои классы</h1></div>
      <div class="hw-card"><h2>Вступить по коду</h2>
        <form class="cls-join" id="cls-join"><label class="hw-field"><span>Код от учителя</span><input id="cls-code" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="K7P2QX" class="cls-codein"></label><button class="btn primary">Дальше</button></form>
        <p class="hw-status" id="cls-join-msg" aria-live="polite"></p></div>
      ${m.learn.length ? `<div class="hw-list-h"><b>Я учусь</b></div><ul class="hw-run">${m.learn.map((c) => `<li><div class="hw-open"><span class="hw-txt"><b>${esc(c.name)}</b><small>${c.teacher ? 'Учитель: ' + esc(c.teacher) + ' · ' : ''}ты записан как «${esc(c.me)}»</small></span><button class="hw-mini del" data-leave="${c.id}" aria-label="Выйти из класса" title="Выйти из класса">${ic('trash')}</button></div></li>`).join('')}</ul>` : ''}
      ${m.work.length ? `<div class="hw-list-h"><b>Задания</b></div><ul class="hw-run">${m.work.map(assignRow).join('')}</ul>` : ''}
      <div class="hw-list-h"><b>Я учитель</b></div>
      ${m.teach.length ? `<ul class="hw-run">${m.teach.map((c) => `<li><button class="hw-open" data-cls="${c.id}"><span class="hw-txt"><b>${esc(c.name)}</b><small>Код ${esc(c.code)}</small></span>${ic('chev', 'hw-chev')}</button></li>`).join('')}</ul>` : ''}
      <div class="hw-card">${m.teach.length ? '' : '<p class="cls-lead">Создай класс — ученики вступят по коду, а итоги заданий придут сами.</p>'}<form class="cls-join" id="cls-new"><label class="hw-field"><span>${m.teach.length ? 'Ещё один класс' : 'Название класса'}</span><input id="cls-name" maxlength="60" placeholder="Например: 10 «Б», профиль" autocomplete="off"></label><button class="btn">Создать</button></form>
        <p class="hw-status" id="cls-new-msg" aria-live="polite"></p></div>`;
    $('cls-join').onsubmit = (e) => { e.preventDefault(); const c = $('cls-code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) { $('cls-join-msg').textContent = 'В коде 6 знаков.'; return; } location.hash = 'join=' + c; };
    $('cls-new').onsubmit = async (e) => {
      e.preventDefault(); const name = $('cls-name').value.trim();
      if (!name) { $('cls-name').focus(); return; }
      try { const c = await api('POST', '/api/sech/classes', { name }); if (window.SECH_GOAL) SECH_GOAL('class_created'); await loadMe(); location.hash = 'class=' + c.id; }
      catch (err) { $('cls-new-msg').textContent = errText(err); }
    };
    v.querySelectorAll('[data-cls]').forEach((b) => (b.onclick = () => { location.hash = 'class=' + b.dataset.cls; }));
    v.querySelectorAll('[data-set]').forEach((b) => (b.onclick = () => openAssign(b.dataset.set)));
    v.querySelectorAll('[data-leave]').forEach((b) => (b.onclick = async () => {
      if (!confirm('Выйти из класса? Твои итоги в этом классе удалятся.')) return;
      try { await api('POST', '/api/sech/leave', { class: b.dataset.leave }); await loadMe(); classesPage(); } catch (e) { toast('Не получилось', errText(e)); }
    }));
  }

  async function joinPage(code) {
    const v = V();
    if (!on()) {
      joinAfter = code;
      v.innerHTML = `<div class="hw-head"><p class="hw-kicker">Приглашение в класс</p><h1 class="hw-title">Код ${esc(code)}</h1><p class="hw-sub">Войди, чтобы вступить: учитель будет видеть, как ты решаешь его задания, — отправлять ничего не придётся.</p></div>
        <button class="btn primary hw-go" id="cls-login">Войти и вступить</button>`;
      await loadCfg();
      $('cls-login').onclick = () => openLogin('Вход нужен, чтобы вступить в класс.');
      return;
    }
    v.innerHTML = `<div class="hw-head"><p class="hw-kicker">Приглашение в класс</p><h1 class="hw-title">…</h1></div>`;
    let c;
    try { c = (await api('POST', '/api/sech/join', { code })).class; }
    catch (e) { v.innerHTML = `<div class="hw-head"><p class="hw-kicker">Приглашение в класс</p><h1 class="hw-title">Не нашли класс</h1><p class="hw-sub">${esc(e.status === 404 ? 'Проверь код: класса с кодом ' + code + ' нет.' : errText(e))}</p></div><button class="btn hw-go" id="cls-back">К моим классам</button>`; $('cls-back').onclick = () => { location.hash = 'class'; }; return; }
    const mine = me && me.learn.find((x) => x.id === c.id);
    v.innerHTML = `<div class="hw-head"><p class="hw-kicker">Приглашение в класс</p><h1 class="hw-title">${esc(c.name)}</h1><p class="hw-sub">${c.teacher ? 'Учитель: ' + esc(c.teacher) + '. ' : ''}Учитель увидит твоё имя и итоги заданий этого класса: время, ошибки и подсказки. Почту учитель не видит.</p></div>
      <form class="hw-card" id="cls-me"><label class="hw-field"><span>Как тебя записать</span><input id="cls-myname" maxlength="40" autocomplete="name" placeholder="Имя и фамилия" value="${esc(mine ? mine.me : lsGet('sech-hw-name', ''))}"></label>
      <button class="btn primary hw-go">${mine ? 'Сохранить' : 'Вступить'}</button><p class="hw-status" id="cls-me-msg" aria-live="polite"></p></form>`;
    $('cls-me').onsubmit = async (e) => {
      e.preventDefault(); const name = $('cls-myname').value.trim();
      if (!name) { $('cls-myname').focus(); $('cls-me-msg').textContent = 'Впиши имя — так учитель узнает тебя в списке.'; return; }
      try { await api('POST', '/api/sech/join', { code, name }); lsSet('sech-hw-name', name); await loadMe(); toast('Ты в классе', c.name); location.hash = 'class'; }
      catch (err) { $('cls-me-msg').textContent = errText(err); }
    };
  }

  // таблица учителя: ученики × задания; цифры — с сервера, обновляются сами
  async function classPage(id, quiet) {
    const v = V(); view = id;
    let t;
    try { t = await api('GET', '/api/sech/classes/' + id); }
    catch (e) { if (!quiet) v.innerHTML = `<div class="hw-head"><p class="hw-kicker">Класс</p><h1 class="hw-title">Не открылся</h1><p class="hw-sub">${esc(errText(e))}</p></div>`; return; }
    if (view !== id || location.hash !== '#class=' + id) return;
    const joinUrl = location.origin + location.pathname + '#join=' + t.class.code;
    const open = {}; v.querySelectorAll('details[open]').forEach((d) => (open[d.dataset.a] = 1));
    const firstLoad = !v.querySelector('.cls-code');
    v.innerHTML = `<button class="textbtn cls-back" id="cls-back">${ic('back')}Мои классы</button>
      <div class="hw-head"><p class="hw-kicker">Класс · ${t.members.length} ${nw(t.members.length, 'ученик', 'ученика', 'учеников')}</p><h1 class="hw-title">${esc(t.class.name)}</h1></div>
      <div class="hw-card cls-invite"><div><small>Код для вступления</small><b class="cls-code">${esc(t.class.code)}</b></div>
        <div class="solve-row"><button class="btn primary" id="cls-copy">${ic('copy')}Скопировать ссылку</button>${navigator.share ? '<button class="btn" id="cls-share">Поделиться</button>' : ''}</div>
        <p class="hw-status" id="cls-inv-msg" aria-live="polite"></p></div>
      <div class="hw-list-h"><b>Задания</b><small>${t.assignments.length || ''}</small></div>
      ${t.assignments.length ? t.assignments.map((a) => assignTable(a, t.members, open[a.id] || (firstLoad && a === t.assignments[0]))).join('') :
        `<div class="hw-card"><p class="hw-sub">Заданий пока нет. Составь задание в «Разборе» → «Задание для класса» и нажми «Задать классу».</p><button class="btn hw-go" id="cls-make">Составить задание</button></div>`}
      <div class="hw-list-h"><b>Ученики</b></div>
      ${t.members.length ? `<ul class="hw-run">${t.members.map((m) => `<li><div class="hw-open"><span class="hw-txt"><b>${esc(m.name)}</b><small>в классе с ${new Date(m.joined).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</small></span><button class="hw-mini del" data-kick="${m.id}" aria-label="Убрать из класса" title="Убрать из класса">${ic('trash')}</button></div></li>`).join('')}</ul>`
        : '<div class="hw-card"><p class="hw-sub">Пока никого. Отправь ученикам ссылку или продиктуй код — они вступят за минуту.</p></div>'}
      <button class="textbtn acc-del" id="cls-del">Удалить класс</button>`;
    $('cls-back').onclick = () => { location.hash = 'class'; };
    $('cls-copy').onclick = async () => { const ok = await copy(joinUrl); $('cls-inv-msg').textContent = ok ? 'Ссылка скопирована. Ученик откроет её, войдёт и окажется в классе.' : joinUrl; };
    if ($('cls-share')) $('cls-share').onclick = () => navigator.share({ title: t.class.name, text: 'Вступай в класс «' + t.class.name + '» в тренажёре сечений', url: joinUrl }).catch(() => {});
    if ($('cls-make')) $('cls-make').onclick = () => { location.hash = 'hw-new'; };
    $('cls-del').onclick = async () => {
      if (!confirm('Удалить класс «' + t.class.name + '»? Задания и итоги учеников удалятся. Отменить нельзя.')) return;
      try { await api('DELETE', '/api/sech/classes/' + id); await loadMe(); location.hash = 'class'; } catch (e) { toast('Не получилось', errText(e)); }
    };
    v.querySelectorAll('[data-kick]').forEach((b) => (b.onclick = async () => {
      if (!confirm('Убрать ученика из класса? Его итоги в этом классе удалятся.')) return;
      try { await api('DELETE', '/api/sech/classes/' + id + '/members/' + b.dataset.kick); classPage(id, true); } catch (e) { toast('Не получилось', errText(e)); }
    }));
    v.querySelectorAll('[data-unassign]').forEach((b) => (b.onclick = async () => {
      if (!confirm('Удалить задание? Итоги учеников по нему тоже удалятся.')) return;
      try { await api('DELETE', '/api/sech/assign/' + b.dataset.unassign); classPage(id, true); } catch (e) { toast('Не получилось', errText(e)); }
    }));
    v.querySelectorAll('[data-hwr]').forEach((b) => (b.onclick = () => { location.hash = 'hwr=' + b.dataset.hwr; }));
    clearInterval(poll); poll = setInterval(() => { if (!document.hidden && view === id) classPage(id, true); }, 20000);
  }
  const fmtT = (s) => { s = Math.round(s || 0); const m = Math.floor(s / 60); return m ? `${m} мин ${String(s % 60).padStart(2, '0')} с` : `${s} с`; };
  function assignTable(a, members, isOpen) {
    const def = (k) => (typeof SOLID_DEFS !== 'undefined' && SOLID_DEFS[k] ? Object.keys(SOLID_DEFS[k].V) : null);
    const d = typeof HW !== 'undefined' ? HW.decodeSet(a.set, def) : {};
    const set = d.set;
    const byM = {}; for (const r of a.res) (byM[r.member] = byM[r.member] || {})[r.task] = r;
    const solvedAll = members.filter((m) => byM[m.id] && Object.values(byM[m.id]).filter((r) => r.status).length >= a.n).length;
    const rows = members.map((m) => {
      const res = Array.from({ length: a.n }, (_, i) => (byM[m.id] || {})[i] || { status: 0, mode: 'guide', sec: 0, err: 0, hints: 0, steps: 0, auto: 0 });
      const started = res.some((r) => r.started), sum = res.reduce((o, r) => ({ sec: o.sec + r.sec, err: o.err + r.err, help: o.help + r.hints + r.auto }), { sec: 0, err: 0, help: 0 });
      let hwr = '';
      if (set && started) try { hwr = HW.encodeResult({ name: m.name, title: set.title, tasks: set.tasks, res, at: Date.now(), opts: set.opts }, def); } catch (e) {}
      const cells = res.map((r, i) => `<i class="cls-cell${r.status === 1 ? ' ok' : r.status === 2 ? ' seen' : r.started ? ' go' : ''}" title="Задача ${i + 1}: ${r.status === 1 ? 'решена' : r.status === 2 ? 'смотрел ответ' : r.started ? 'начал' : 'не открывал'}">${r.status === 1 ? ic('check') : r.status === 2 ? ic('eye') : i + 1}</i>`).join('');
      return `<li><${hwr ? `button class="hw-open cls-row" data-hwr="${esc(hwr)}"` : 'div class="hw-open cls-row"'}><span class="hw-txt"><b>${esc(m.name)}</b>
        <small>${started ? `${fmtT(sum.sec)} · ошибок ${sum.err}${set && (set.opts.hints || set.opts.auto) ? ` · помощь ${sum.help}` : ''}` : 'ещё не начинал'}</small><span class="cls-cells">${cells}</span></span>${hwr ? ic('chev', 'hw-chev') : ''}</${hwr ? 'button' : 'div'}></li>`;
    }).join('');
    return `<details class="hw-card cls-assign" data-a="${a.id}"${isOpen ? ' open' : ''}><summary><span class="hw-txt"><b>${esc(a.title || 'Задание')}</b><small>${new Date(a.created).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })} · ${a.n} ${nw(a.n, 'задача', 'задачи', 'задач')} · решили все задачи: ${solvedAll} из ${members.length}</small></span>${ic('chev', 'hw-chev cls-chev')}</summary>
      ${members.length ? `<ul class="hw-run cls-rows">${rows}</ul>` : '<p class="hw-sub">В классе пока нет учеников.</p>'}
      <div class="solve-row"><button class="btn" data-hwr-set="${esc(a.set)}" onclick="location.hash='hw='+this.dataset.hwrSet">Открыть задание</button><button class="btn ghost" data-unassign="${a.id}">Удалить задание</button></div></details>`;
  }
  async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; } }

  // ---------- задания учителя: «Задать классу» в конструкторе, итоги ученика — на сервер ----------
  function hwLink(code) {
    const box = $('hw-class'); if (!box) return;
    if (!on() || !me || !me.teach.length) {
      box.innerHTML = on() ? `<p class="hw-sub cls-hint">Хочешь, чтобы итоги приходили сами? <a href="#class">Создай класс</a> — и задавай задания прямо ему.</p>` : '';
      return;
    }
    box.innerHTML = `<div class="cls-give"><label class="hw-field"><span>Или задать классу — итоги придут сами</span><select id="cls-pick">${me.teach.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
      <button class="btn primary" id="cls-give">Задать классу</button></div><p class="hw-status" id="cls-give-msg" aria-live="polite"></p>`;
    $('cls-give').onclick = async () => {
      const cid = $('cls-pick').value;
      try { await api('POST', '/api/sech/assign', { class: cid, set: code }); $('cls-give-msg').innerHTML = `Задано. Итоги — в <a href="#class=${cid}">таблице класса</a>.`; }
      catch (e) { $('cls-give-msg').textContent = errText(e); }
    };
  }
  const srvId = (code) => J(lsGet(HWSRV, ''), {})[code];
  function hwPage(code) {
    const id = srvId(code); if (!id || !on()) return;
    const v = $('view-hw'); if (!v) return;
    const a = me && me.work.find((x) => x.id === id);
    const name = v.querySelector('.hw-name'); if (name) name.hidden = true;
    const k = v.querySelector('.hw-kicker'); if (k && a) k.textContent = 'Задание класса «' + a.className + '» · ' + a.n + ' ' + nw(a.n, 'задача', 'задачи', 'задач');
    const sum = v.querySelector('.hw-sum');
    if (sum) {
      sum.querySelectorAll('.solve-row,.solve-note').forEach((x) => (x.hidden = true));
      const p = document.createElement('p'); p.className = 'hw-sub cls-auto';
      const done = a ? a.res.filter((x) => x.status).length : 0;
      p.innerHTML = `${ic('cloud')}<span>Отправлять ничего не нужно: учитель видит итоги сам.${a ? ` Записано на сервере: ${done} из ${a.n}.` : ''}</span>`;
      sum.appendChild(p);
    }
    const sub = v.querySelector('.hw-sub'); if (sub) sub.textContent = sub.textContent.replace('Отправь итог учителю.', 'Учитель уже видит итог.').replace(' — прогресс сохраняется на этом устройстве', '');
  }
  async function hwSend(item) {
    try { const r = await api('POST', '/api/sech/hw/' + item.kind, item.body); return { ok: true, r }; }
    catch (e) { return { ok: false, net: netErr(e), e }; }
  }
  async function flushQueue() {
    if (!on() || !navigator.onLine) return;
    const q = J(lsGet(HWQ, ''), []); if (!q.length) return;
    const left = [];
    for (const it of q) { const r = await hwSend(it); if (!r.ok && r.net) left.push(it); }
    lsSet(HWQ, left.length ? JSON.stringify(left) : null);
    if (left.length < q.length) loadMe();
  }
  async function hwEvent(d) {
    if (d.type === 'link') return hwLink(d.code);
    if (d.type === 'page') return hwPage(d.code);
    const id = srvId(d.code); if (!id || !on()) return;
    if (d.type === 'start') { hwSend({ kind: 'start', body: { assignment: id, task: d.i } }); return; }
    if (d.type === 'done') {
      const st = d.st, n = st && st.log ? st.log.length : 0;
      const acts = d.res.status === 1 ? ((st && st.acts) || []).filter((x) => x.n < n).map((x) => x.a) : null;
      const item = { kind: 'finish', body: { assignment: id, task: d.i, status: d.res.status, mode: d.res.mode, sec: Math.round(d.res.sec), err: d.res.err, hints: d.res.hints, steps: d.res.steps, auto: d.res.auto || 0, acts } };
      const r = await hwSend(item);
      if (r.ok) { toast('Учитель видит решение', 'Итог записан на сервере'); loadMe(); }
      else if (r.net) { const q = J(lsGet(HWQ, ''), []); q.push(item); lsSet(HWQ, JSON.stringify(q)); toast('Итог сохранён', 'Учитель увидит его, когда появится интернет'); }
      else toast('Сервер не принял итог', r.e.message);
    }
  }
  addEventListener('sech:hw', (e) => hwEvent(e.detail));

  // запись построения ученика: сервер повторит его и проверит, что сечение действительно построено.
  // Обёртки над функциями core.js; запись лежит в самом состоянии задачи (st.acts), отменённые шаги отбрасываются по длине журнала st.log
  function recordActs() {
    for (const [name, type] of [['addLine', 'line'], ['addCross', 'cross'], ['addPar', 'par'], ['extendEdge', 'ext']]) {
      const f = window[name]; if (typeof f !== 'function' || f.sechRec) continue;
      const w = function (st, ...args) {
        const n = st && st.log ? st.log.length : 0, r = f.call(this, st, ...args);
        if (r && r.ok && st && st.log) { st.acts = (st.acts || []).filter((x) => x.n < n); st.acts.push({ n, a: [type, ...args] }); }
        return r;
      };
      w.sechRec = true; window[name] = w;
    }
  }

  // ---------- всё вместе ----------
  function renderAll() { renderSettings(); renderHome(); resetNote(); const v = V(); if (v && !v.hidden) route(location.hash); try { dispatchEvent(new Event('sech:acc')); } catch (e) {} }
  async function start() {
    recordActs();
    const out = sessionStorage.getItem('sech-acc-out');
    if (out) { sessionStorage.removeItem('sech-acc-out'); try { const [a, b] = JSON.parse(out); setTimeout(() => toast(a, b), 600); } catch (e) {} }
    const msg = sessionStorage.getItem('sech-acc-msg');
    if (msg) { sessionStorage.removeItem('sech-acc-msg'); setTimeout(() => toast(msg, 'Прогресс на всех устройствах одинаковый'), 600); }
    // кнопка «Войти» и блок в настройках — сразу, не дожидаясь сервера (на медленной сети ответ идёт секундами)
    try { renderAll(); } catch (e) {}
    await loadCfg();
    await oauthReturn();
    renderAll();
    if (on()) {
      // токен живёт 90 дней — продлеваем раз в неделю
      if (Date.now() - (+lsGet('sech-acc-refresh', '0')) > 7 * 864e5 && navigator.onLine)
        api('POST', '/api/collections/users/auth-refresh').then((r) => { if (!r || !r.token || !acc) return; acc.token = r.token; saveAcc(); lsSet('sech-acc-refresh', String(Date.now())); }).catch(() => {});
      sync(); loadMe(); flushQueue();
    }
    if (joinAfter && on()) { const c = joinAfter; joinAfter = ''; location.hash = 'join=' + c; }
  }
  addEventListener('online', () => { state = 'idle'; if (!cfg) loadCfg(true).then((c) => c && renderAll()); sync(); flushQueue(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !cfg) loadCfg(true).then((c) => c && renderAll()); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !on()) return;
    if (Date.now() - (+lsGet(LAST, '0')) > 60000) sync();
  });
  setInterval(() => { if (!document.hidden && on()) sync(); }, 5 * 60000);
  // настройки открываются — показываем свежий статус
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#btn-settings')) setTimeout(() => { renderSettings(); resetNote(); }, 0); }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  return { route, openLogin, sync, api, get on() { return on(); }, get cfg() { return cfg; }, synced };
})();
