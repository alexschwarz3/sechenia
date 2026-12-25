// Полный доступ и бесплатная часть (оплата через ЮKassa, сервер — server/pb_hooks, маршруты /api/sech/pay*, /access, /usage).
// Пока сервер не включил оплату (config.payments = 'off'), ничего не закрыто — сайт полностью бесплатный, как раньше.
// payments = 'test' — оплата и замки только у того, кто включил проверку: localStorage['sech-dev-pay']='1'.
// Бесплатно: темы 1–3, 5 задач в день в практике, 1 разбор по фото в день; разбор по тексту, песочница, задания
// учителя, классы, аккаунт — всегда. Полный доступ: все темы, без лимитов, режим ЕГЭ, обоснование, работа над ошибками.
// Связь с app.js: SECH_PAY.lesson(i, done), .task(), .photo(), .feature(k), .decorate(list, isDone) — возвращают false и показывают
// экран полного доступа, если нельзя. Подключается после account.js и до app.js.
const SECH_PAY = (() => {
  const FREE_TOPICS = 3, LIMITS = { task: 5, photo: 1 };
  const $ = (id) => document.getElementById(id);
  const J = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } };
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const goal = (n, p) => { try { if (window.SECH_GOAL) SECH_GOAL(n, p); } catch (e) {} };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  // ---------- состояние ----------
  let acc = J(lsGet('sech-access', ''), null); // {full, until, plan} — последнее, что сказал сервер (для работы без сети)
  const cfg = () => (typeof SECH_ACC !== 'undefined' && SECH_ACC.cfg) || J(sessionStorage.getItem('sech-acc-cfg') || '', null);
  const signed = () => typeof SECH_ACC !== 'undefined' && SECH_ACC.on;
  function enabled() {
    const m = cfg() && cfg().payments;
    return m === 'on' || (m === 'test' && lsGet('sech-dev-pay', '') === '1');
  }
  const full = () => !!(signed() && acc && acc.until && Date.parse(acc.until) > Date.now());
  const untilText = () => acc && acc.until ? new Date(acc.until).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  async function refresh() {
    if (!signed() || typeof SECH_ACC === 'undefined') { acc = null; lsSet('sech-access', null); return; }
    try {
      const r = await SECH_ACC.api('GET', '/api/sech/access?day=' + today());
      acc = { full: r.full, until: r.until, plan: r.plan }; lsSet('sech-access', JSON.stringify(acc));
      if (r.today) { const u = usage(); u.task = Math.max(u.task, r.today.task); u.photo = Math.max(u.photo, r.today.photo); saveUsage(u); }
    } catch (e) {}
    renderSlots();
  }

  // ---------- дневные лимиты: локально (гость и без сети), у вошедшего — ещё и на сервере ----------
  function usage() { const u = J(lsGet('sech-usage', ''), {}); return u.day === today() ? u : { day: today(), task: 0, photo: 0 }; }
  const saveUsage = (u) => lsSet('sech-usage', JSON.stringify(u));
  function spend(kind) {
    const u = usage();
    if (u[kind] >= LIMITS[kind]) return false;
    u[kind]++; saveUsage(u);
    if (signed()) SECH_ACC.api('POST', '/api/sech/usage', { kind, day: today() }).then((r) => {
      if (r && r.ok === false) { const v = usage(); v[kind] = Math.max(v[kind], r.n); saveUsage(v); } // другое устройство уже потратило лимит
    }).catch(() => {});
    return true;
  }

  // ---------- проверки для app.js ----------
  // бесплатны первые три темы планиметрии, стереометрии и ОГЭ и первая тема каждого класса и экзамена (COURSES.free)
  const isFree = (k) => (typeof COURSES !== 'undefined' ? COURSES.free(k) : k < FREE_TOPICS);
  const free = () => !enabled() || full();
  function lesson(i, done) {
    if (free() || done) return true; // пройденные уроки открыты всегда
    const l = typeof LESSONS !== 'undefined' && LESSONS[i];
    if (!l || isFree(l.level)) return true;
    paywall('topic', { title: (typeof LEVELS !== 'undefined' && LEVELS[l.level] || {}).title });
    return false;
  }
  function task() { if (free() || spend('task')) return true; paywall('task'); return false; }
  function photo() { if (free() || spend('photo')) return true; paywall('photo'); return false; }
  function feature(k) { if (free()) return true; paywall(k); return false; }
  const locked = (i, done) => enabled() && !full() && !done && typeof LESSONS !== 'undefined' && LESSONS[i] && !isFree(LESSONS[i].level);
  const LOCK = '<svg class="ic pay-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';
  // замки на уроках закрытых тем (список на главной)
  function decorate(list, isDone) {
    if (!list) return;
    list.querySelectorAll('[data-lesson]').forEach((b) => {
      const i = +b.dataset.lesson, lock = locked(i, isDone(i));
      b.classList.toggle('is-locked', lock);
      const has = b.querySelector('.pay-lock');
      if (lock && !has) b.insertAdjacentHTML('beforeend', LOCK); else if (!lock && has) has.remove();
    });
  }

  // ---------- экран «Открыть полный доступ» ----------
  const WHY = {
    topic: (o) => ['Эта тема — в полном доступе', `Бесплатно открыта первая тема каждого класса и экзамена. «${o.title || 'Эта тема'}» и все остальные откроются с полным доступом.`],
    task: () => ['5 задач на сегодня решены', 'Бесплатно — 5 задач в день. Завтра будут новые, а с полным доступом — без лимита.'],
    photo: () => ['Разбор по фото — 1 в день', 'Сегодняшний бесплатный разбор уже был. Завтра — снова, а с полным доступом — без лимита. Условие можно вписать текстом — это всегда бесплатно.'],
    exam: () => ['Режим ЕГЭ — в полном доступе', 'Задание 14 на время, с баллами за пункты а и б.'],
    justify: () => ['Обоснование — в полном доступе', 'Запись пункта а задания 14 из готовых фраз.'],
    redo: () => ['Работа над ошибками — в полном доступе', 'Задачи с ошибками возвращаются через 1, 3 и 7 дней, пока не решишь без ошибок.'],
    buy: () => ['Полный доступ', 'Планиметрия, стереометрия и ОГЭ целиком, задачи и фото без лимита, режим ЕГЭ.'],
  };
  const INCL = ['Планиметрия, стереометрия и ОГЭ: 43 темы, больше 340 уроков', 'Задачи в практике и разбор по фото — без лимита', 'Режим ЕГЭ: задание 14 на время', 'Обоснование построения и работа над ошибками'];
  const CHECK = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
  let dlg = null, busy = false;
  function ensureDlg() {
    if (dlg) return dlg;
    dlg = document.createElement('dialog'); dlg.className = 'acc-dlg pay-dlg'; dlg.setAttribute('aria-labelledby', 'pay-h');
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    return dlg;
  }
  const X = '<button type="button" class="acc-x" aria-label="Закрыть"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
  // цены: [обычная, запуска]; цена запуска — до 23:59 по Москве 31.01.2027 (как на сервере и в оферте)
  const PRICE = { month: [249, 149], exam: [590, 390] }, LAUNCH_END = Date.parse('2027-01-31T20:59:59Z');
  const launch = () => Date.now() <= LAUNCH_END;
  function plusFrom() { const el = document.getElementById('plus-from'); if (el) el.textContent = `от ${PRICE.month[launch() ? 1 : 0]} ₽`; }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', plusFrom); else plusFrom();
  function paywall(reason, o) {
    if (!enabled()) return;
    const [h, sub] = (WHY[reason] || WHY.buy)(o || {});
    try { if (window.SECH_EV) SECH_EV('pw_' + (WHY[reason] ? reason : 'buy')); } catch (e) {}
    ensureDlg();
    const L = launch(), pr = (id) => (L ? `${PRICE[id][1]} ₽ <s>${PRICE[id][0]} ₽</s>` : `${PRICE[id][0]} ₽`);
    const plans = [['month', 'Месяц', pr('month'), '30 дней с момента оплаты'], ['exam', 'До экзамена', pr('exam'), 'до 30 июня 2027 года']];
    dlg.innerHTML = `<div class="acc-box pay-box">${X}
      <span class="acc-badge pay-badge">${LOCK}</span>
      <h2 id="pay-h">${esc(h)}</h2><p class="acc-sub">${esc(sub)}</p>
      <ul class="pay-incl">${INCL.map((t) => `<li>${CHECK}<span>${esc(t)}</span></li>`).join('')}</ul>
      ${L ? '<p class="pay-launch">Цена запуска — до 31 января</p>' : ''}<div class="pay-plans">${plans.map(([id, t, p, n]) => `<button type="button" class="pay-plan" data-plan="${id}">${id === 'exam' ? '<span class="pay-tag">Выгоднее</span>' : ''}<b>${t}</b><span class="pay-price">${p}</span><small>${n}</small></button>`).join('')}</div>
      <p class="acc-legal-note">Платёж один раз, без автосписаний — карта не сохраняется. Оплата картой или через СБП, принимает ЮKassa. <a href="oferta/" target="_blank" rel="noopener">Оферта</a> · <a href="tarify/" target="_blank" rel="noopener">Тарифы</a></p>
      <div class="pay-mail" hidden><label class="hw-field"><span>Почта для чека</span><input type="email" id="pay-email" autocomplete="email" inputmode="email" placeholder="name@mail.ru"></label></div>
      <p class="acc-msg" id="pay-msg" role="alert"></p>
      ${signed() ? '' : '<p class="pay-guest">Доступ привязывается к аккаунту — сначала войди или создай его.</p>'}
    </div>`;
    dlg.querySelector('.acc-x').onclick = () => dlg.close();
    dlg.querySelectorAll('[data-plan]').forEach((b) => (b.onclick = () => buy(b.dataset.plan)));
    if (!dlg.open) dlg.showModal();
    goal('paywall_shown');
  }
  async function buy(plan) {
    // ход оплаты — спокойным серым, ошибки — красным; нажатый тариф подсвечивается
    const say = (t, info) => { const m = $('pay-msg'); if (m) { m.textContent = t; m.classList.toggle('is-info', !!info); } };
    const pick = (on) => dlg.querySelectorAll('[data-plan]').forEach((b) => b.classList.toggle('is-picked', on && b.dataset.plan === plan));
    try { if (window.SECH_EV) SECH_EV('buy_click'); } catch (e) {}
    if (!signed()) { dlg.close(); SECH_ACC.openLogin('Полный доступ привязывается к аккаунту и работает на всех твоих устройствах.'); lsSet('sech-pay-after', plan); return; }
    if (busy) return; busy = true; pick(true); say('Готовим оплату…', true);
    goal('checkout_start');
    const mail = $('pay-email');
    try {
      const r = await SECH_ACC.api('POST', '/api/sech/pay', { plan, email: mail && mail.value.trim() || undefined });
      if (!r.url) throw new Error('Платёжный сервис не ответил. Попробуй ещё раз через минуту.');
      lsSet('sech-pay-wait', JSON.stringify({ id: r.id, plan, at: Date.now() }));
      say('Переходим к оплате…', true);
      location.href = r.url; // busy не сбрасываем: второе нажатие, пока открывается ЮKassa, создало бы второй платёж
      setTimeout(() => { busy = false; }, 15000);
    } catch (e) {
      busy = false; pick(false);
      if (/почту/i.test(e.message || '')) { const w = dlg.querySelector('.pay-mail'); if (w) { w.hidden = false; $('pay-email').focus(); } }
      say(e.status ? e.message : 'Нет связи с сервером. Проверь интернет и попробуй ещё раз.');
    }
  }

  // ---------- возврат со страницы оплаты: #paid=<id> — ждём подтверждения от сервера ----------
  let paidId = '';
  // адрес чистим сразу (до app.js, который иначе откроет по неизвестному адресу «Практику»)
  function paidLink() {
    try {
      if (!location.hash.startsWith('#paid=')) return false;
      paidId = location.hash.slice(6).replace(/[^a-z0-9]/gi, ''); history.replaceState(null, '', location.pathname + '#learn');
      return true;
    } catch (e) { return false; }
  }
  paidLink();
  // возврат без перезагрузки страницы (тот же адрес, сменилась только часть после #)
  addEventListener('hashchange', () => { if (paidLink()) setTimeout(afterPay, 0); });
  async function afterPay() {
    if (!paidId || !signed()) return;
    const id = paidId; paidId = ''; lsSet('sech-pay-wait', null);
    ensureDlg();
    const show = (badge, h, sub, btn) => {
      dlg.innerHTML = `<div class="acc-box pay-box">${X}<span class="acc-badge pay-badge">${badge}</span><h2 id="pay-h">${esc(h)}</h2><p class="acc-sub">${sub}</p>${btn || ''}</div>`;
      dlg.querySelector('.acc-x').onclick = () => dlg.close();
      const b = dlg.querySelector('[data-close]'); if (b) b.onclick = () => dlg.close();
      if (!dlg.open) dlg.showModal();
    };
    show(LOCK, 'Проверяем оплату…', '<span class="acc-wait">Обычно это пара секунд.</span>');
    for (let k = 0; k < 30; k++) {
      let r = null;
      try { r = await SECH_ACC.api('POST', '/api/sech/pay/check', { id }); } catch (e) { if (e.status === 404) break; }
      if (r && r.status === 'succeeded') {
        acc = { full: r.access.full, until: r.access.until, plan: r.access.plan }; lsSet('sech-access', JSON.stringify(acc));
        goal('purchase', { order_price: r.amount, currency: 'RUB' });
        show(CHECK, 'Готово, доступ открыт', `Полный доступ до <b>${esc(untilText())}</b> — на всех устройствах, где ты вошёл. Чек придёт на почту.`, '<button type="button" class="btn primary acc-go" data-close>Заниматься</button>');
        renderSlots(); try { dispatchEvent(new Event('sech:access')); } catch (e) {}
        return;
      }
      if (r && r.status === 'canceled') {
        show(LOCK, 'Оплата не прошла', 'Деньги не списаны. Можно попробовать ещё раз — другой картой или через СБП.', '<button type="button" class="btn primary acc-go" id="pay-again">Попробовать ещё раз</button>');
        $('pay-again').onclick = () => paywall('buy');
        return;
      }
      await new Promise((res) => setTimeout(res, 2000));
    }
    show(LOCK, 'Оплата ещё обрабатывается', 'Обычно это минута-две. Доступ откроется сам — загляни в настройки чуть позже. Если за час не открылся, напиши на sechenia.help@yandex.ru — разберёмся.', '<button type="button" class="btn primary acc-go" data-close>Понятно</button>');
  }

  // ---------- «Настройки» → «Аккаунт»: строка о доступе ----------
  function slot(el) {
    if (!el) return;
    if (!enabled()) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = full()
      ? `<div class="pay-slot"><span><b>Полный доступ до ${esc(untilText())}</b><small>Без автосписаний. Продлить можно в любой момент — дни сложатся.</small></span><button class="btn" type="button" data-buy>Продлить</button></div>`
      : `<div class="pay-slot"><span><b>Бесплатный тариф</b><small>Начало каждого класса, ОГЭ и ЕГЭ, 5 задач и 1 фото в день.</small></span><button class="btn primary" type="button" data-buy>Полный доступ</button></div>`;
    el.querySelector('[data-buy]').onclick = () => { const s = $('settings'); if (s && !s.hidden) { const c = $('set-close'); if (c) c.click(); } paywall('buy'); };
  }
  // карточка «Полный доступ» на главной (index.html, #plus-card) — не нужна тому, у кого он уже есть
  function renderSlots() { slot($('acc-pay')); const pc = $('plus-card'); if (pc) pc.hidden = full(); }

  // вошёл — подтянуть доступ; если до входа выбрал тариф — сразу к оплате
  addEventListener('sech:acc', () => {
    renderSlots();
    refresh().then(() => {
      afterPay();
      const p = lsGet('sech-pay-after', ''); if (p && signed()) { lsSet('sech-pay-after', null); if (!full()) { paywall('buy'); } }
    });
  });
  // ссылка с /tarify/: #buy=month | #buy=exam
  function buyLink() {
    const m = location.hash.match(/^#buy(?:=(month|exam))?$/); if (!m) return;
    history.replaceState(null, '', location.pathname + '#learn');
    setTimeout(() => { if (enabled()) paywall('buy'); }, 600);
  }
  buyLink();
  addEventListener('hashchange', buyLink);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && signed()) refresh(); });

  return { lesson, task, photo, feature, decorate, locked, paywall, refresh, slot, get enabled() { return enabled(); }, get full() { return full(); } };
})();
