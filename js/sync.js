// Синхронизация прогресса: что переносится между устройствами и как сливаются две версии без потерь.
// Снимок = {v:1, k:{ключ: строка из localStorage}, t:{ключ: когда менялся}, del:{список:{id: когда удалён}}, resetAt}.
// Слияние: числа — больше, флаги — «хоть где-то да», достижения/альбом/дни — объединение,
// настройки (цель дня, выходные…) — что поменяли позже, «Мои задачи» и «ошибки на повтор» — по id, удалённое не воскресает.
// Сброс прогресса курса (кнопка в настройках) убирает с других устройств то, что не менялось после сброса.
// Сеть и вход — в js/account.js. Тест: node tests/sync.test.js
const SYNC = (() => {
  const J = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } };
  // ключи по алфавиту: одинаковые данные — одинаковая строка, с какого бы устройства ни пришли
  const sorted = (v) => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => (o[k] = sorted(v[k]), o), {}) : v;
  const S = (v) => JSON.stringify(sorted(v));
  const num = (s) => +s || 0;
  const maxN = (a, b) => String(Math.max(num(a), num(b)));
  const flag = (a, b) => (a === '1' || b === '1' ? '1' : a || b);
  const maxStr = (a, b) => (String(a) > String(b) ? a : b);
  const perKey = (f) => (a, b) => {
    const x = J(a, {}), y = J(b, {}), out = {};
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) out[k] = k in x && k in y ? f(x[k], y[k]) : k in x ? x[k] : y[k];
    return S(out);
  };
  // урок: пройден/протестирован — если хоть где-то; повторение — по более продвинутой коробке
  const lesson = (a, b) => {
    const [hi, lo] = (b.box || 0) > (a.box || 0) || ((b.box || 0) === (a.box || 0) && (b.due || 0) > (a.due || 0)) ? [b, a] : [a, b];
    const o = { ...lo, ...hi };
    if (a.done || b.done) o.done = true;
    if (a.tested || b.tested) o.tested = true;
    return o;
  };
  const day = (a, b) => { const o = { ...a, ...b, n: Math.max(a.n || 0, b.n || 0) }; if (a.met || b.met) o.met = 1; else delete o.met; return o; };
  const earlier = (a, b) => (String(a) <= String(b) ? a : b);
  const firstAt = (a, b) => ((a && a.at || 0) <= (b && b.at || 0) ? a : b);
  const guess = (a, b) => {
    const x = J(a, {}), y = J(b, {});
    return S({ ...x, ...y, n: Math.max(x.n || 0, y.n || 0), ok: Math.max(x.ok || 0, y.ok || 0), keys: { ...(x.keys || {}), ...(y.keys || {}) } });
  };
  const union = (a, b) => S([...new Set([...J(a, []), ...J(b, [])])].sort());
  // списки с id: одна задача на двух устройствах — берём более «живую» версию
  const redoItem = (a, b) => ((b.box || 0) > (a.box || 0) || ((b.box || 0) === (a.box || 0) && (b.due || 0) > (a.due || 0)) ? b : a);
  const mineItem = (a, b) => { const [n, o] = (b.at || 0) > (a.at || 0) ? [b, a] : [a, b]; return { ...n, done: !!(a.done || b.done), photo: n.photo || o.photo || null }; };
  const LISTS = { 'sech-redo': { item: redoItem, max: 20 }, 'sech-mine': { item: mineItem, max: 30 } };

  // Не синхронизируются счётчики устройства, которые app.js меняет при каждом запуске (sech-guess-n — «каждая третья
  // задача — угадай форму», sech-city-n — сколько домов города уже показано): иначе устройства перезагружали бы друг друга.
  // что синхронизируется. lww — «кто позже поменял»; reset — стирается кнопкой «Сбросить прогресс курса» (app.js)
  const KEYS = {
    'sech-prog2': { m: perKey(lesson), reset: 1 },
    'sech-days': { m: perKey(day), reset: 1 },
    'sech-badges': { m: perKey(earlier), reset: 1 },
    'sech-solved': { m: maxN, reset: 1 },
    'sech-test-done': { m: flag, reset: 1 },
    'sech-tour-done': { m: flag, reset: 1 },
    'sech-visited': { m: flag, reset: 1 },
    'sech-drill': { m: perKey((a, b) => Math.max(a || 0, b || 0)), reset: 1 },
    'sech-daily-done': { m: maxStr, reset: 1 },
    'sech-own-done': { m: flag, reset: 1 },
    'sech-onb': { m: flag },
    'sech-intro': { m: flag },
    'sech-album': { m: perKey(firstAt) },
    'sech-guess': { m: guess },
    'sech-bank-done': { m: union },
    'sech-bank-streak': { m: perKey((a, b) => Math.max(a || 0, b || 0)) },
    'sech-redo': { list: 1 },
    'sech-mine': { list: 1 },
    'sech-goal': { lww: 1 }, 'sech-aim': { lww: 1 }, 'sech-self': { lww: 1 }, 'sech-rest': { lww: 1 }, 'sech-freeze': { lww: 1 },
    'sech-level': { lww: 1 }, 'sech-stage': { lww: 1 }, 'sech-hw-name': { lww: 1 },
  };
  const ids = (s) => J(s, []).filter((x) => x && x.id != null).map((x) => String(x.id));

  function mergeList(key, a, b, del) {
    const L = LISTS[key], gone = del || {}, by = new Map();
    for (const x of [...J(a, []), ...J(b, [])]) {
      if (!x || x.id == null || gone[x.id]) continue;
      const id = String(x.id);
      by.set(id, by.has(id) ? L.item(by.get(id), x) : x);
    }
    return S([...by.values()].sort((p, q) => (q.at || 0) - (p.at || 0)).slice(0, L.max));
  }

  const empty = () => ({ v: 1, k: {}, t: {}, del: {}, resetAt: 0 });
  function norm(x) {
    const o = empty();
    if (!x || typeof x !== 'object') return o;
    for (const k in x.k || {}) if (KEYS[k] && typeof x.k[k] === 'string') o.k[k] = x.k[k];
    for (const k in x.t || {}) if (KEYS[k]) o.t[k] = +x.t[k] || 0;
    for (const k in x.del || {}) if (LISTS[k]) o.del[k] = { ...x.del[k] };
    o.resetAt = +x.resetAt || 0;
    return o;
  }

  // слить две версии (порядок не важен, кроме ничьей в lww — тогда побеждает первая)
  function merge(A, B) {
    A = norm(A); B = norm(B);
    const C = empty();
    C.resetAt = Math.max(A.resetAt, B.resetAt);
    for (const k in LISTS) {
      const d = { ...(A.del[k] || {}) };
      for (const id in B.del[k] || {}) d[id] = Math.max(d[id] || 0, B.del[k][id]);
      if (Object.keys(d).length) C.del[k] = d;
    }
    const keys = new Set([...Object.keys(A.k), ...Object.keys(B.k)]);
    for (const k of keys) {
      const spec = KEYS[k];
      // после сброса на другом устройстве: то, что здесь не менялось позже сброса, — стирается
      const live = (X, Y) => k in X.k && !(spec.reset && (X.t[k] || 0) < Y.resetAt);
      const a = live(A, B) ? A.k[k] : null, b = live(B, A) ? B.k[k] : null;
      const ta = A.t[k] || 0, tb = B.t[k] || 0;
      let v;
      if (a == null) v = b; else if (b == null) v = a;
      else if (a === b) v = a;
      else if (spec.lww) v = tb > ta ? b : a;
      else if (spec.list) v = mergeList(k, a, b, C.del[k]);
      else v = spec.m(a, b);
      if (v != null && spec.list && (a == null || b == null)) v = mergeList(k, v, '[]', C.del[k]);
      if (v == null) continue;
      C.k[k] = v;
      const t = Math.max(a != null ? ta : 0, b != null ? tb : 0);
      if (t) C.t[k] = t;
    }
    return C;
  }

  // одинаковые ли две версии (без учёта порядка ключей)
  const canon = (x) => { x = norm(x); const o = {}; for (const f of ['k', 't', 'del']) { o[f] = {}; for (const k of Object.keys(x[f]).sort()) o[f][k] = f === 'k' ? J(x.k[k], x.k[k]) : x[f][k]; } o.resetAt = x.resetAt; return S(o); };
  const same = (a, b) => canon(a) === canon(b);

  // ---------- localStorage этого устройства ----------
  const META = 'sech-sync-meta', INBOX = 'sech-sync-inbox';
  let ls = null, quiet = 0, onChange = null;
  const get = (k) => { try { return ls.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { quiet++; try { v == null ? ls.removeItem(k) : ls.setItem(k, v); } catch (e) {} finally { quiet--; } };
  const meta = () => { const m = J(get(META), {}); return { t: m.t || {}, del: m.del || {}, resetAt: +m.resetAt || 0 }; };
  const saveMeta = (m) => put(META, S(m));

  function local() {
    const m = meta(), o = empty();
    for (const k in KEYS) { const v = get(k); if (v != null) { o.k[k] = v; if (m.t[k]) o.t[k] = m.t[k]; } }
    o.del = m.del; o.resetAt = m.resetAt;
    return norm(o);
  }
  // записать слитую версию на это устройство (страницу после этого перезагружают: app.js читает всё при старте)
  function apply(X) {
    X = norm(X);
    for (const k in KEYS) { const v = X.k[k]; if (get(k) !== (v == null ? null : v)) put(k, v == null ? null : v); }
    saveMeta({ t: X.t, del: X.del, resetAt: X.resetAt });
  }
  // следим за изменениями: когда что поменялось, что удалено из списков, был ли сброс
  function watch(storage, cb) {
    ls = storage; onChange = cb;
    const P = Object.getPrototypeOf(storage), set0 = P.setItem, rm0 = P.removeItem;
    const note = (st, k, v) => {
      if (st !== ls || quiet || !KEYS[k]) return;
      const m = meta(), now = Date.now();
      if (LISTS[k]) { const keep = new Set(ids(v)); for (const id of ids(get(k))) if (!keep.has(id)) (m.del[k] = m.del[k] || {})[id] = now; }
      m.t[k] = now;
      saveMeta(m);
    };
    // запись того же значения (app.js так делает, например, с «sech-visited» при каждом запуске) — не изменение
    P.setItem = function (k, v) {
      const was = this === ls && KEYS[k] && !quiet ? get(k) : undefined, changed = was !== undefined && was !== String(v);
      if (changed) note(this, k, String(v));
      set0.call(this, k, v);
      if (changed && onChange) onChange(k);
    };
    P.removeItem = function (k) {
      if (this === ls && !quiet && KEYS[k]) {
        const m = meta(); if (KEYS[k].reset) m.resetAt = Date.now(); m.t[k] = Date.now(); saveMeta(m);
        rm0.call(this, k); if (onChange) onChange(k); return;
      }
      rm0.call(this, k);
    };
  }
  // при запуске страницы (до app.js): то, что пришло с сервера в прошлый раз, ложится в localStorage
  function boot(storage) {
    ls = storage;
    const inbox = get(INBOX);
    if (inbox) { apply(merge(J(inbox, null), local())); put(INBOX, null); return true; }
    return false;
  }
  const stash = (X) => put(INBOX, S(X));
  return { KEYS, merge, same, norm, local, apply, watch, boot, stash, empty };
})();
if (typeof module !== 'undefined') module.exports = SYNC;
