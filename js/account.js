// Аккаунт: вход (код на почту, Яндекс, VK), синхронизация прогресса (js/sync.js), классы и задания учителя.
// Сайт полностью работает без входа. Вход нужен для: прогресса на всех устройствах и класса.
// Сервер — server/ (PocketBase). Адрес сервера — одна строка API ниже.
// Подключается до app.js: при запуске кладёт пришедший с сервера прогресс в localStorage, пока app.js его не прочитал.
const SECH_ACC = (() => {
  // адрес сервера: на sechenia.ru — свой домен, на github.io и localhost — временный sslip. Если основной не отвечает — запасной.
  const API_DOMAIN = 'https://api.sechenia.ru', API_SSLIP = 'https://193-42-126-122.sslip.io';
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

  // ---------- вход ----------
  const ACC = 'sech-acc', REV = 'sech-sync-rev', LAST = 'sech-sync-at', HWQ = 'sech-hw-queue', HWSRV = 'sech-hw-srv';
  let acc = J(lsGet(ACC, ''), null); // {token, id, email, name}
  let cfg = J(sessionStorage.getItem('sech-acc-cfg') || '', null);
  let me = null; // {teach:[], learn:[]} — классы
  const on = () => !!(acc && acc.token);
  const saveAcc = () => lsSet(ACC, acc ? JSON.stringify(acc) : null);

  async function api(method, path, body) {
    const go = () => fetch(API + path, {
      method, headers: { 'Content-Type': 'application/json', ...(acc && acc.token ? { Authorization: acc.token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let r;
    try { r = await go(); }
    catch (e) { if (API === API_SSLIP || !navigator.onLine) throw e; API = API_SSLIP; r = await go(); } // домен ещё не заработал

    const data = await r.json().catch(() => null);
    if (r.status === 401 && acc) { signOut(true); }
    if (!r.ok) { const e = new Error((data && data.message) || 'Сервер не ответил'); e.status = r.status; e.data = data; throw e; }
    return data;
  }
  const netErr = (e) => !e || !e.status; // нет сети / сервер недоступен
  const errText = (e) => (netErr(e) ? 'Нет связи с сервером. Проверь интернет и попробуй ещё раз.' : e.message);

  async function loadCfg() {
    if (cfg) return cfg;
    try { cfg = await api('GET', '/api/sech/config'); sessionStorage.setItem('sech-acc-cfg', JSON.stringify(cfg)); } catch (e) { cfg = null; }
    return cfg;
  }
  // вход показываем, только когда сервер умеет отправлять письма (или есть Яндекс/VK); для проверки — флаг в localStorage
  const loginReady = () => !!cfg && (cfg.yandex || cfg.vk || (cfg.mail && (!cfg.dev || lsGet('sech-dev-login', '') === '1')));

  function signedIn(o) {
    acc = { token: o.token, id: o.record.id, email: o.record.email, name: o.record.name || '' };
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
    cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.75 4.75 0 0 0 7 18.5z"/><path d="M9.5 13.5l2 2 3.5-3.5"/>',
    user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M4.8 20c.8-3.8 3.6-5.6 7.2-5.6s6.4 1.8 7.2 5.6"/>',
    class: '<path d="M3.5 9.5L12 5l8.5 4.5L12 14z"/><path d="M7 11.5v4.2c1.4 1.3 3 1.9 5 1.9s3.6-.6 5-1.9v-4.2"/><path d="M20.5 9.5v5"/>',
    mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4 7l8 6 8-6"/>',
    check: '<path d="M5 12.5l4.2 4.2L19 7"/>', eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', chev: '<path d="M9 6l6 6-6 6"/>', copy: '<rect x="8" y="8" width="11.5" height="11.5" rx="2.5"/><path d="M15.5 8V6a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
    trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12.5h8L17 7"/>', back: '<path d="M15 6l-6 6 6 6"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  };
  const ic = (k, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;

  // ---------- окно входа ----------
  let dlg = null, step = 'email', email = '', otpId = '', busyDlg = false, joinAfter = '';
  function openLogin(reason) {
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.className = 'acc-dlg'; dlg.setAttribute('aria-labelledby', 'acc-h');
      document.body.appendChild(dlg);
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    }
    step = 'email'; dlg.dataset.reason = reason || '';
    renderDlg(); dlg.showModal();
    setTimeout(() => { const i = dlg.querySelector('input[type=email]'); if (i) i.focus(); }, 50);
  }
  function renderDlg(msg) {
    const prov = cfg && (cfg.yandex || cfg.vk);
    const why = dlg.dataset.reason || 'Прогресс будет на всех твоих устройствах, а учитель увидит задания класса.';
    if (step === 'email') dlg.innerHTML = `<form method="dialog" class="acc-box" novalidate>
      <button class="acc-x" value="x" aria-label="Закрыть">${'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'}</button>
      <span class="acc-badge">${ic('user')}</span>
      <h2 id="acc-h">Вход</h2>
      <p class="acc-sub">${esc(why)} Без пароля: пришлём код на почту.</p>
      ${cfg && cfg.mail ? `<label class="hw-field"><span>Почта</span><input type="email" id="acc-email" autocomplete="email" inputmode="email" placeholder="name@mail.ru" value="${esc(email)}" required></label>
      <label class="acc-consent"><input type="checkbox" id="acc-consent"><span>Согласен(на) на обработку персональных данных по <a href="privacy.html" target="_blank" rel="noopener">политике</a>. Если мне нет 14 лет — родители согласны.</span></label>
      <button class="btn primary acc-go" id="acc-send" value="">Получить код</button>` : ''}
      ${prov ? `${cfg.mail ? '<p class="acc-or"><span>или</span></p>' : ''}<div class="acc-oauth">${cfg.yandex ? '<button class="btn" data-oauth="yandex" value=""><b class="acc-ya">Я</b>Войти с Яндекс ID</button>' : ''}${cfg.vk ? '<button class="btn" data-oauth="vk" value=""><b class="acc-vk">VK</b>Войти через VK ID</button>' : ''}</div>` : ''}
      <p class="acc-msg" id="acc-msg" role="alert">${esc(msg || '')}</p>
    </form>`;
    else dlg.innerHTML = `<form method="dialog" class="acc-box" novalidate>
      <button class="acc-x" value="x" aria-label="Закрыть"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <span class="acc-badge">${ic('mail')}</span>
      <h2 id="acc-h">Код из письма</h2>
      <p class="acc-sub">Отправили на <b>${esc(email)}</b>. Письмо может прийти через минуту — загляни и в «Спам».</p>
      <label class="hw-field"><span>Код</span><input id="acc-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" placeholder="000000" class="acc-code"></label>
      <button class="btn primary acc-go" id="acc-ok" value="">Войти</button>
      <div class="acc-row"><button class="textbtn" id="acc-back" value="">Другая почта</button><button class="textbtn" id="acc-resend" value="">Прислать ещё раз</button></div>
      <p class="acc-msg" id="acc-msg" role="alert">${esc(msg || '')}</p>
    </form>`;
    wireDlg();
  }
  function wireDlg() {
    const f = dlg.querySelector('form'), m = $('acc-msg');
    const say = (t) => { m.textContent = t; };
    const send = async () => {
      if (busyDlg) return;
      const e = ($('acc-email') ? $('acc-email').value : email).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) { say('Проверь почту — в ней ошибка.'); $('acc-email') && $('acc-email').focus(); return; }
      if ($('acc-consent') && !$('acc-consent').checked) { say('Отметь согласие на обработку данных — без него аккаунт не создать.'); return; }
      busyDlg = true; say('Отправляем…');
      try {
        const r = await api('POST', '/api/collections/users/request-otp', { email: e, consent: true });
        email = e; otpId = r.otpId; step = 'code'; renderDlg();
        setTimeout(() => $('acc-code') && $('acc-code').focus(), 50);
      } catch (err) { say(err.status === 429 ? 'Слишком много попыток. Подожди пару минут.' : errText(err)); }
      finally { busyDlg = false; }
    };
    const check = async () => {
      if (busyDlg) return;
      const c = $('acc-code').value.replace(/\D/g, '');
      if (c.length !== 6) { say('В коде 6 цифр.'); return; }
      busyDlg = true; say('Проверяем…');
      try { const r = await api('POST', '/api/collections/users/auth-with-otp', { otpId, password: c }); dlg.close(); signedIn(r); }
      catch (err) { say(err.status === 400 ? 'Код не подошёл или устарел. Проверь цифры или пришли новый.' : errText(err)); }
      finally { busyDlg = false; }
    };
    f.addEventListener('submit', (ev) => { if (ev.submitter && ev.submitter.value === 'x') return; ev.preventDefault(); step === 'email' ? send() : check(); });
    if ($('acc-back')) $('acc-back').onclick = (ev) => { ev.preventDefault(); step = 'email'; renderDlg(); };
    if ($('acc-resend')) $('acc-resend').onclick = (ev) => { ev.preventDefault(); send(); };
    if ($('acc-code')) $('acc-code').addEventListener('input', (ev) => { ev.target.value = ev.target.value.replace(/\D/g, '').slice(0, 6); if (ev.target.value.length === 6) check(); });
    dlg.querySelectorAll('[data-oauth]').forEach((b) => (b.onclick = (ev) => { ev.preventDefault(); oauth(b.dataset.oauth, say); }));
  }

  // Яндекс / VK: уходим на их страницу, они возвращают на сайт с ?code=…&state=…
  const redirectURL = () => location.origin + location.pathname;
  async function oauth(name, say) {
    if ($('acc-consent') && !$('acc-consent').checked) { say('Отметь согласие на обработку данных — без него аккаунт не создать.'); return; }
    try {
      const m = await api('GET', '/api/collections/users/auth-methods');
      const p = ((m.oauth2 && m.oauth2.providers) || []).find((x) => x.name === name);
      if (!p) { say('Этот способ входа пока не настроен.'); return; }
      sessionStorage.setItem('sech-oauth', JSON.stringify({ name, state: p.state, verifier: p.codeVerifier, back: location.hash }));
      location.href = p.authURL + encodeURIComponent(redirectURL());
    } catch (e) { say(errText(e)); }
  }
  async function oauthReturn() {
    const q = new URLSearchParams(location.search), code = q.get('code'), st = q.get('state');
    if (!code || !st) return;
    const o = J(sessionStorage.getItem('sech-oauth') || '', null);
    sessionStorage.removeItem('sech-oauth');
    history.replaceState(null, '', location.pathname + ((o && o.back) || '#learn'));
    if (!o || o.state !== st) return;
    try {
      const r = await api('POST', '/api/collections/users/auth-with-oauth2', { provider: o.name, code, codeVerifier: o.verifier, redirectURL: redirectURL(), createData: { consent_ver: CONSENT_VER } });
      signedIn(r);
    } catch (e) { toast('Не получилось войти', errText(e)); }
  }

  // ---------- настройки: блок «Аккаунт» ----------
  function renderStatus() {
    const s = $('acc-sync'); if (!s) return;
    const at = +lsGet(LAST, '0');
    s.textContent = state === 'busy' ? 'Синхронизация…' : state === 'offline' ? 'Нет связи — синхронизируем, когда появится интернет'
      : state === 'error' ? lastErr : at ? 'Синхронизировано ' + when(at) : 'Ещё не синхронизировано';
    s.classList.toggle('bad', state === 'error');
  }
  const when = (ms) => { const d = new Date(ms), now = new Date(); const hm = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === now.toDateString() ? 'в ' + hm : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) + ' в ' + hm; };
  function renderSettings() {
    const box = $('set-acc'); if (!box) return;
    if (!on()) {
      box.hidden = !loginReady();
      box.innerHTML = `<h3>Аккаунт</h3><div class="acc-card"><p>Войди — и прогресс будет на всех устройствах, а ещё можно вступить в класс. Без входа всё работает как прежде.</p><button class="btn primary" id="acc-login">Войти</button></div>`;
      $('acc-login').onclick = () => { closeSettings(); openLogin(); };
      return;
    }
    box.hidden = false;
    box.innerHTML = `<h3>Аккаунт</h3><div class="acc-card">
      <div class="acc-me">${ic('user')}<span><b>${esc(acc.email)}</b><small id="acc-sync" aria-live="polite"></small></span></div>
      <div class="acc-btns"><button class="btn" id="acc-now">Синхронизировать</button><button class="btn" id="acc-cls">${ic('class')}Класс</button><button class="btn ghost" id="acc-out">Выйти</button></div>
      <button class="textbtn acc-del" id="acc-del">Удалить аккаунт</button>
      <div class="set-confirm" id="acc-del-confirm" hidden><p>Удалятся аккаунт, прогресс на сервере, твои классы и итоги заданий. На этом устройстве прогресс останется. Отменить нельзя.</p><div class="row"><button class="btn" id="acc-del-no">Оставить</button><button class="btn danger" id="acc-del-yes">Удалить навсегда</button></div></div>
      <p class="acc-legal"><a href="privacy.html" target="_blank" rel="noopener">Политика обработки персональных данных</a></p></div>`;
    renderStatus();
    $('acc-now').onclick = () => sync();
    $('acc-cls').onclick = () => { closeSettings(); location.hash = 'class'; };
    $('acc-out').onclick = () => { signOut(); toast('Ты вышел', 'Прогресс на этом устройстве остался'); };
    $('acc-del').onclick = () => { $('acc-del-confirm').hidden = false; };
    $('acc-del-no').onclick = () => { $('acc-del-confirm').hidden = true; };
    $('acc-del-yes').onclick = async () => {
      try { await api('DELETE', '/api/sech/me'); signOut(); toast('Аккаунт удалён', 'Данные стёрты с сервера'); }
      catch (e) { $('acc-del-confirm').querySelector('p').textContent = errText(e); }
    };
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
      me = { teach: m.teach, learn: w.classes, work: w.assignments };
      if (m.name !== acc.name) { acc.name = m.name; saveAcc(); }
      const map = J(lsGet(HWSRV, ''), {});
      for (const a of w.assignments) map[a.set] = a.id;
      lsSet(HWSRV, JSON.stringify(map));
      lsSet('sech-acc-me', JSON.stringify(me));
    } catch (e) { if (!me) me = J(lsGet('sech-acc-me', ''), null); }
    renderHome();
    if (location.hash.startsWith('#class')) route(location.hash);
  }
  function renderHome() {
    const box = $('cls-home'); if (!box) return;
    if (!on()) { box.hidden = true; return; }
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
      try { const c = await api('POST', '/api/sech/classes', { name }); await loadMe(); location.hash = 'class=' + c.id; }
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
  function renderAll() { renderSettings(); renderHome(); resetNote(); const v = V(); if (v && !v.hidden) route(location.hash); if (dlg && dlg.open && on()) dlg.close(); }
  async function start() {
    recordActs();
    const msg = sessionStorage.getItem('sech-acc-msg');
    if (msg) { sessionStorage.removeItem('sech-acc-msg'); setTimeout(() => toast(msg, 'Прогресс на всех устройствах одинаковый'), 600); }
    await loadCfg();
    await oauthReturn();
    renderAll();
    if (on()) {
      // токен живёт 90 дней — продлеваем раз в неделю
      if (Date.now() - (+lsGet('sech-acc-refresh', '0')) > 7 * 864e5 && navigator.onLine)
        api('POST', '/api/collections/users/auth-refresh').then((r) => { acc.token = r.token; saveAcc(); lsSet('sech-acc-refresh', String(Date.now())); }).catch(() => {});
      sync(); loadMe(); flushQueue();
    }
    if (joinAfter && on()) { const c = joinAfter; joinAfter = ''; location.hash = 'join=' + c; }
  }
  addEventListener('online', () => { state = 'idle'; sync(); flushQueue(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !on()) return;
    if (Date.now() - (+lsGet(LAST, '0')) > 60000) sync();
  });
  setInterval(() => { if (!document.hidden && on()) sync(); }, 5 * 60000);
  // настройки открываются — показываем свежий статус
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#btn-settings')) setTimeout(() => { renderSettings(); resetNote(); }, 0); }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  return { route, openLogin, sync, api, get on() { return on(); }, synced };
})();
