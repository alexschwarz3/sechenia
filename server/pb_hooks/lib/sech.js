// Общий код маршрутов /api/sech/* (main.pb.js). Выполняется внутри PocketBase (goja), есть $app, $dbx и ошибки API.
const CONSENT_VER = "2026-12";
const CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // без 0/O и 1/I — код читают с доски
const clip = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const jsonOf = (r, f) => { const s = r.getString(f); try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
const one = (col, filter, params) => { const l = $app.findRecordsByFilter(col, filter, "", 1, 0, params); return l.length ? l[0] : null; };
const all = (col, filter, sort, params) => $app.findRecordsByFilter(col, filter, sort, 2000, 0, params);
const iso = (r, f) => { const s = r.getString(f); return s ? s.replace(" ", "T") : ""; };

function me(u) {
  return { id: u.id, email: u.email(), name: u.getString("name"), consent_at: iso(u, "consent_at"), methods: methods(u), access: accessOut(u), remind_at: u.getInt("remind_at"),
    teach: all("classes", "teacher = {:u}", "created", { u: u.id }).map((c) => classOut(c)),
    learn: myClasses(u.id) };
}
function progressOf(uid, app) {
  const l = (app || $app).findRecordsByFilter("progress", "user = {:u}", "", 1, 0, { u: uid });
  return l.length ? l[0] : null;
}
function classOut(c, forStudent) {
  const o = { id: c.id, name: c.getString("name"), code: c.getString("code") };
  if (forStudent) { try { const t = $app.findRecordById("users", c.getString("teacher")); o.teacher = t.getString("name"); } catch (e) {} }
  return o;
}
function myClass(uid, id) {
  let c;
  try { c = $app.findRecordById("classes", id); } catch (e) { throw new NotFoundError("Класс не найден."); }
  if (c.getString("teacher") !== uid) throw new NotFoundError("Класс не найден.");
  return c;
}
const memberOf = (cid, uid) => one("members", "class = {:c} && user = {:u}", { c: cid, u: uid });
function myClasses(uid) {
  return all("members", "user = {:u}", "created", { u: uid }).map((m) => {
    const c = $app.findRecordById("classes", m.getString("class"));
    return Object.assign(classOut(c, true), { me: m.getString("name") });
  });
}
function dropMember(m) {
  // итоги ученика по заданиям этого класса уходят вместе с ним
  for (const a of all("assignments", "class = {:c}", "", { c: m.getString("class") }))
    for (const r of all("attempts", "assignment = {:a} && user = {:u}", "", { a: a.id, u: m.getString("user") })) $app.delete(r);
  $app.delete(m);
}
function assignOut(a) {
  return { id: a.id, title: a.getString("title"), set: a.getString("set"), n: a.getInt("n"), created: iso(a, "created"), class: a.getString("class") };
}
function attemptOut(r) {
  return { task: r.getInt("task"), status: r.getInt("status"), mode: r.getString("mode") || "guide", sec: r.getInt("sec"), err: r.getInt("err"),
    hints: r.getInt("hints"), steps: r.getInt("steps"), auto: r.getInt("auto"), started: iso(r, "started"), finished: iso(r, "finished") };
}

// ---------- геометрия: те же файлы, что на сайте ----------
// в goja нет atob и TextDecoder, а homework.js читает код задания через них
function polyfill() {
  const G = typeof globalThis !== "undefined" ? globalThis : this;
  if (typeof G.atob !== "function") {
    const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    G.atob = (s) => {
      s = String(s).replace(/=+$/, "");
      let out = "", buf = 0, bits = 0;
      for (const ch of s) {
        const v = ABC.indexOf(ch);
        if (v < 0) throw new Error("base64");
        buf = (buf << 6) | v; bits += 6;
        if (bits >= 8) { bits -= 8; out += String.fromCharCode((buf >> bits) & 255); }
      }
      return out;
    };
  }
  // core.js копирует состояние построения (числа, строки, массивы) — хватает простого глубокого копирования
  if (typeof G.structuredClone !== "function") {
    const copy = (v) => Array.isArray(v) ? v.map(copy) : v && typeof v === "object" ? Object.keys(v).reduce((o, k) => (o[k] = copy(v[k]), o), {}) : v;
    G.structuredClone = copy;
  }
  if (typeof G.TextDecoder !== "function") {
    G.TextDecoder = function () {};
    G.TextDecoder.prototype.decode = (bytes) => { let bin = ""; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]); return decodeURIComponent(escape(bin)); };
  }
}
function geo() {
  polyfill();
  const core = require(`${__hooks}/lib/core.js`);
  const parse = require(`${__hooks}/lib/parse.js`);
  const HW = require(`${__hooks}/lib/homework.js`);
  const defLabelsOf = (k) => (core.SOLID_DEFS[k] ? Object.keys(core.SOLID_DEFS[k].V) : null);
  return { core, parse, HW, defLabelsOf };
}
function readSet(code) {
  const g = geo();
  const d = g.HW.decodeSet(code, g.defLabelsOf);
  if (d.error) throw new BadRequestError(d.error === "new" ? "Обнови страницу: задание из новой версии сайта." : "Код задания испорчен.");
  for (const t of d.set.tasks) {
    const b = g.parse.buildTask(t);
    if (b.error || !b.st || !b.solvable) throw new BadRequestError("В задании есть задача, которую сайт не умеет решать.");
  }
  return d.set;
}
// Повторить построение ученика: [['line',i,j] | ['cross',a,b] | ['par',i,li] | ['ext',li], ...] → построено ли сечение
function replay(task, acts) {
  const g = geo();
  const b = g.parse.buildTask(task);
  if (b.error || !b.st) return false;
  const st = g.core.newState(b.solid, b.st.given);
  if (!Array.isArray(acts) || acts.length > 300) return false;
  const fn = { line: g.core.addLine, cross: g.core.addCross, par: g.core.addPar, ext: g.core.extendEdge };
  for (const a of acts) {
    if (!Array.isArray(a) || !fn[a[0]] || a.length > 3) return false;
    const args = a.slice(1).map((x) => x | 0);
    if (args.some((x) => x < 0 || x > 500)) return false;
    let r;
    try { r = fn[a[0]].apply(null, [st].concat(args)); } catch (e) { return false; }
    if (!r || !r.ok) return false;
  }
  return g.core.isSolved(st);
}

// ---------- задания ученика ----------
function myAssignment(uid, id) {
  let a;
  try { a = $app.findRecordById("assignments", id); } catch (e) { throw new NotFoundError("Задание не найдено."); }
  if (!memberOf(a.getString("class"), uid)) throw new ForbiddenError("Ты не в этом классе.");
  return { a };
}
function attemptOf(aid, uid, t, make) {
  let r = one("attempts", "assignment = {:a} && user = {:u} && task = {:t}", { a: aid, u: uid, t: t });
  if (!r && make) {
    r = new Record($app.findCollectionByNameOrId("attempts"));
    r.set("assignment", aid); r.set("user", uid); r.set("task", t); r.set("status", 0);
  }
  return r;
}
function finish(a, uid, body) {
  const t = body.task | 0;
  if (t < 0 || t >= a.getInt("n")) throw new BadRequestError("Нет такой задачи.");
  const g = geo();
  const set = g.HW.decodeSet(a.getString("set"), g.defLabelsOf).set;
  const opts = set.opts;
  const r = attemptOf(a.id, uid, t, true);
  if (r.getInt("status") > 0) return attemptOut(r); // итог уже записан — не меняется
  const status = body.status === 2 ? 2 : 1;
  if (status === 2 && !opts.answer) throw new BadRequestError("Учитель выключил «Показать ответ».");
  if (status === 1 && !replay(set.tasks[t], body.acts)) throw new BadRequestError("Сервер не смог повторить построение: сечение не построено.");
  const mode = opts.mode !== "any" ? opts.mode : body.mode === "free" ? "free" : "guide";
  const now = Date.now();
  if (!r.getString("started")) r.set("started", new Date(now - 1000 * Math.min(7200, Math.max(0, +body.sec || 0))).toISOString());
  // время: не больше, чем прошло на сервере с начала задачи
  const real = (now - new Date(iso(r, "started")).getTime()) / 1000;
  const n = (x, max) => Math.max(0, Math.min(max, Math.round(+x || 0)));
  r.set("status", status);
  r.set("mode", mode);
  r.set("sec", Math.min(n(body.sec, 86400), Math.ceil(real)));
  r.set("err", n(body.err, 999));
  r.set("hints", opts.hints ? n(body.hints, 999) : 0);
  r.set("auto", opts.auto ? n(body.auto, 999) : 0);
  r.set("steps", n(body.steps, 999));
  r.set("acts", status === 1 ? body.acts : null);
  r.set("finished", new Date(now).toISOString());
  $app.save(r);
  return attemptOut(r);
}
function myWork(uid) {
  const classes = myClasses(uid);
  const out = [];
  for (const c of classes) {
    for (const a of all("assignments", "class = {:c}", "-created", { c: c.id })) {
      const res = all("attempts", "assignment = {:a} && user = {:u}", "task", { a: a.id, u: uid }).map(attemptOut);
      out.push(Object.assign(assignOut(a), { className: c.name, res }));
    }
  }
  return { classes, assignments: out };
}
function classTable(c) {
  const members = all("members", "class = {:c}", "name", { c: c.id });
  const assigns = all("assignments", "class = {:c}", "-created", { c: c.id });
  const ids = {};
  members.forEach((m) => (ids[m.getString("user")] = m.id));
  return {
    class: classOut(c),
    members: members.map((m) => ({ id: m.id, name: m.getString("name"), joined: iso(m, "created") })),
    assignments: assigns.map((a) => Object.assign(assignOut(a), {
      res: all("attempts", "assignment = {:a}", "task", { a: a.id })
        .filter((r) => ids[r.getString("user")])
        .map((r) => Object.assign(attemptOut(r), { member: ids[r.getString("user")] })),
    })),
  };
}

module.exports = { CONSENT_VER, CODE_ABC, clip, jsonOf, me, progressOf, classOut, myClass, memberOf, dropMember, assignOut, attemptOut,
  readSet, replay, myAssignment, attemptOf, finish, myWork, classTable };

// ---------- способы входа: лимиты, письма, пароль, Telegram ----------
// Счётчики — в памяти сервера ($app.store): после перезапуска обнуляются, этого достаточно против перебора и спама.
function hit(key, rules) {
  const st = $app.store(), now = Date.now(), k = "lim:" + key;
  let a = []; try { a = JSON.parse(st.get(k) || "[]"); } catch (e) {}
  const span = Math.max.apply(null, rules.map((r) => r[0]));
  a = a.filter((t) => now - t < span);
  for (const r of rules) if (a.filter((t) => now - t < r[0]).length >= r[1]) throw new TooManyRequestsError(r[2]);
  a.push(now); st.set(k, JSON.stringify(a));
}
// письма с кодом: Яндекс.Почта пускает около 500 писем в сутки — держим запас и не даём засыпать один адрес
function mailLimit(email) {
  hit("mail:" + email, [[60e3, 1, "Код уже отправлен. Новый можно попросить через минуту."], [3600e3, 5, "Слишком много кодов на эту почту. Попробуй через час."]]);
  hit("mail:all", [[864e5, 400, "Почта сайта на сегодня перегружена. Войди по паролю или через Telegram."]]);
}
function sendMail(to, subject, html) {
  if ($os.getenv("DEV_MAIL") === "1") { console.log("DEV_MAIL", to, subject); return; }
  const s = $app.settings();
  $app.newMailClient().send(new MailerMessage({ from: { address: s.meta.senderAddress, name: s.meta.senderName }, to: [{ address: to }], subject: subject, html: html }));
}
const codeMail = (code, what) =>
  '<p>Здравствуйте!</p><p>' + what + ' — код:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">' + code + "</p>" +
  "<p>Код действует 10 минут. Если это были не вы — просто удалите письмо.</p><p>Тренажёр «Сечения»</p>";

const LOGIN_RE = /^[a-z0-9][a-z0-9_.-]{2,29}$/;
const WEAK = ["12345678", "123456789", "1234567890", "password", "password1", "qwerty123", "qwertyui", "11111111", "00000000", "87654321", "йцукенгш", "iloveyou", "abcd1234", "1q2w3e4r", "qwerty12", "asdfghjk"];
// требования к паролю: от 8 знаков, не один и тот же знак, не из списка самых частых, не равен логину или почте
function weakPassword(pw, login) {
  pw = String(pw || "");
  if (pw.length < 8) return "Пароль — не короче 8 знаков.";
  if (pw.length > 72) return "Пароль — не длиннее 72 знаков.";
  if (/^(.)\1+$/.test(pw) || WEAK.indexOf(pw.toLowerCase()) >= 0) return "Этот пароль слишком простой — его подберут за секунды.";
  if (login && pw.toLowerCase() === String(login).toLowerCase()) return "Пароль не должен совпадать с логином.";
  return "";
}
function loginTaken(login, uid) {
  const r = one("users", "username = {:u}", { u: login });
  return r && r.id !== uid;
}

// Telegram: бот, его имя и секрет вебхука (секрет выводится из токена — отдельно хранить не нужно)
const tgToken = () => ($os.getenv("TG_TOKEN") || "").trim();
const tgSecret = () => $security.sha256("sechenia-hook:" + tgToken()).slice(0, 40);
function tgSend(chat, text) {
  if (!tgToken()) return;
  try { $http.send({ url: "https://api.telegram.org/bot" + tgToken() + "/sendMessage", method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: chat, text: text }), timeout: 10 }); } catch (e) {}
}
// вход по коду Telegram живёт 10 минут
function tgRow(code) {
  if (!/^[A-Za-z0-9]{24}$/.test(String(code || ""))) return null;
  const r = one("tglogin", "code = {:c}", { c: code });
  if (!r) return null;
  if (Date.now() - new Date(iso(r, "created")).getTime() > 600e3) { $app.delete(r); return null; }
  return r;
}
// кто вошёл: что привязано к аккаунту
function methods(u) {
  let google = false;
  try { google = $app.findAllExternalAuthsByRecord(u).some((x) => x.provider() === "google"); } catch (e) {}
  return { email: u.email(), username: u.getString("username"), password: u.getBool("has_pw"), tg: !!u.getString("tg_id"), google: google };
}

module.exports.hit = hit;
module.exports.mailLimit = mailLimit;
module.exports.sendMail = sendMail;
module.exports.codeMail = codeMail;
module.exports.LOGIN_RE = LOGIN_RE;
module.exports.weakPassword = weakPassword;
module.exports.loginTaken = loginTaken;
module.exports.tgToken = tgToken;
module.exports.tgSecret = tgSecret;
module.exports.tgSend = tgSend;
module.exports.tgRow = tgRow;
// ---------- поддержка через бота ----------
// Меню с кнопками: вопрос / идея / ошибка / как войти / сайт. Сообщение человека уходит админу с меткой темы,
// ответ админа (кнопка «Ответить» или reply) приходит человеку как «💬 Ответ поддержки». Админ: sudo sechenia-support-admin → /admin КОД.
// Режим «что сейчас пишет человек» живёт в памяти сервера (store) час; без него сообщение считается вопросом.
const KINDS = {
  q: { btn: "❓ Задать вопрос", tag: "❓ Вопрос", ask: "Напиши свой вопрос одним сообщением. Можно приложить скриншот — просто отправь фото." },
  idea: { btn: "💡 Предложить идею", tag: "💡 Идея", ask: "Что улучшить или добавить на сайт? Пиши как есть — читаем каждое сообщение." },
  bug: { btn: "🐞 Сообщить об ошибке", tag: "🐞 Ошибка", ask: "Опиши, что случилось: что нажал и что увидел. Можно приложить скриншот — просто отправь фото." },
};
const SUP_HELLO = "Привет! Это бот сайта «Сечения» — тренажёра по стереометрии.\nЧто хочешь сделать?";
const SUP_LOGIN = "Как войти на сайт через Telegram:\n1. Открой sechenia.ru и нажми «Войти» → «Через Telegram».\n2. Тебя перебросит сюда — нажми «Старт».\n3. Вернись на сайт: вход уже выполнен.\n\nПароль не нужен.";
const SUP_HELP = SUP_HELLO;
const kb = (rows) => ({ inline_keyboard: rows });
const MENU = kb([
  [{ text: KINDS.q.btn, callback_data: "k:q" }], [{ text: KINDS.idea.btn, callback_data: "k:idea" }], [{ text: KINDS.bug.btn, callback_data: "k:bug" }],
  [{ text: "🔑 Как войти на сайт", callback_data: "login" }], [{ text: "🌐 Открыть сайт", url: "https://sechenia.ru/tg" }],
]);
const BACK = kb([[{ text: "← Назад в меню", callback_data: "m" }]]);
function tgApi(method, body) {
  if (!tgToken()) return null;
  try {
    const r = $http.send({ url: "https://api.telegram.org/bot" + tgToken() + "/" + method, method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), timeout: 10 });
    const j = r.json || {}; return j.ok ? j.result : null;
  } catch (e) { return null; }
}
const say = (chat, text, markup) => tgApi("sendMessage", Object.assign({ chat_id: chat, text: text }, markup ? { reply_markup: markup } : {}));
function supAdmin() { const r = one("tg_support", "kind = 'admin'", {}); return r ? r.getString("chat") : ""; }
function supRemember(adminMsg, chat) {
  if (!adminMsg) return;
  const r = new Record($app.findCollectionByNameOrId("tg_support"));
  r.set("kind", "map"); r.set("chat", String(chat)); r.set("admin_msg", adminMsg); $app.save(r);
}
const modeGet = (chat) => { const v = $app.store().get("supkind:" + chat); return v && Date.now() - v.t < 3600e3 ? v.k : ""; };
const modeSet = (chat, k) => $app.store().set("supkind:" + chat, { k: k, t: Date.now() });
// не больше 5 сообщений в минуту и 30 в час от одного человека
function supRate(tg) {
  const k = "sup:" + tg, now = Date.now(), v = $app.store().get(k) || { m: now, n: 0, h: now, hn: 0 };
  if (now - v.m > 60e3) { v.m = now; v.n = 0; }
  if (now - v.h > 3600e3) { v.h = now; v.hn = 0; }
  v.n++; v.hn++; $app.store().set(k, v);
  return v.n <= 5 && v.hn <= 30;
}
function askKind(chat, k) { modeSet(chat, k); say(chat, KINDS[k].ask, BACK); }
// ответ админа человеку: текст — «💬 Ответ поддержки» + кнопка «Ответить»; фото/файл — копия с той же подписью
function supDeliver(adminChat, m, to, k) {
  const reply = kb([[{ text: "✍️ Ответить", callback_data: "k:" + (KINDS[k] ? k : "q") }], [{ text: "В меню", callback_data: "m" }]]);
  const head = "💬 Ответ поддержки:\n\n";
  const ok = m.text ? say(to, head + String(m.text).slice(0, 3900), reply)
    : tgApi("copyMessage", { chat_id: to, from_chat_id: adminChat, message_id: m.message_id, caption: (head + String(m.caption || "")).slice(0, 1000), reply_markup: reply });
  say(adminChat, ok ? "✓ Отправлено" : "Не получилось отправить — возможно, человек заблокировал бота.");
}
function tgSupport(m) {
  const chat = String(m.chat.id), text = String(m.text || "").trim(), admin = supAdmin();
  // назначение админа одноразовым кодом с сервера
  const am = text.match(/^\/admin\s+([A-Z2-9]{8})$/);
  if (am) {
    let ok = false;
    try {
      const f = $app.dataDir() + "/.admin-code", raw = toString($os.readFile(f)).trim().split(/\s+/);
      if (raw[0] && $security.equal(raw[0], am[1]) && Date.now() / 1000 < +raw[1]) {
        ok = true; $os.remove(f);
        for (const old of $app.findRecordsByFilter("tg_support", "kind = 'admin'", "", 0, 0)) $app.delete(old);
        const r = new Record($app.findCollectionByNameOrId("tg_support")); r.set("kind", "admin"); r.set("chat", chat); $app.save(r);
      }
    } catch (e) {}
    say(chat, ok ? "Готово: этот чат — поддержка. Вопросы людей будут приходить сюда. Чтобы ответить, нажми «Ответить» под сообщением человека или сделай reply." : "Код не подошёл или устарел. Получи новый на сервере: sudo sechenia-support-admin");
    return;
  }
  // админ: ответ — после кнопки «Ответить» или reply на пересланное
  // команды бота работают и у админа; остальное — ответ человеку
  if (admin && chat === admin && !/^\/(stats|remind|stop|start|help|menu)\b/.test(text)) {
    let to = null, k = "q";
    const mp = m.reply_to_message ? one("tg_support", "kind = 'map' && admin_msg = {:id}", { id: m.reply_to_message.message_id }) : null;
    if (mp) to = mp.getString("chat");
    else { const w = $app.store().get("supans:" + chat); if (w && Date.now() - w.t < 3600e3) { to = w.to; k = w.k; } }
    if (!to) { say(chat, "Кому ответить? Нажми «Ответить» под сообщением человека (или сделай reply на него)."); return; }
    $app.store().remove("supans:" + chat);
    supDeliver(chat, m, to, k);
    return;
  }
  // ссылки с сайта: ?start=idea | ?start=help — сразу нужный режим
  const st = text.match(/^\/start\s+(idea|help|bug)$/);
  if (st) { askKind(chat, st[1] === "help" ? "q" : st[1]); return; }
  if (/^\/stats\b/.test(text)) { supStats(chat, (m.from || {}).id); return; }
  if (/^\/remind\b/.test(text)) { remindMenu(chat, (m.from || {}).id); return; }
  if (/^\/stop\b/.test(text)) {
    const u = one("users", "tg_id = {:t}", { t: String((m.from || {}).id) });
    if (u && u.getInt("remind_at")) remindSet(u, 0);
    say(chat, "Напоминания выключены. Включить можно в меню.", kb([[{ text: "В меню", callback_data: "m" }]]));
    return;
  }
  if (/^\/(start|menu|help)\b/.test(text)) {
    modeSet(chat, "");
    if (admin && chat === admin) say(chat, "Ты админ поддержки: под каждым сообщением человека есть кнопка «Ответить» (reply тоже работает).");
    say(chat, SUP_HELLO, menuFor((m.from || {}).id)); return;
  }
  if (!supRate(chat)) { say(chat, "Слишком много сообщений подряд — подожди немного, мы всё прочитаем."); return; }
  const k = modeGet(chat) || "q", first = !modeGet(chat);
  if (!admin) { say(chat, "Спасибо! Поддержка пока не подключена — напиши, пожалуйста, на почту sechenia.help@yandex.ru", menuFor((m.from || {}).id)); return; }
  // кто пишет: имя в Telegram и аккаунт на сайте, если Telegram к нему привязан
  const f = m.from || {}, name = [f.first_name, f.last_name].filter(Boolean).join(" ").slice(0, 60);
  const u = one("users", "tg_id = {:t}", { t: String(f.id) });
  const site = u ? "вошёл на сайт: " + (u.getString("email") || u.getString("username") || u.id) : "на сайт через Telegram не входил";
  const head = tgApi("sendMessage", { chat_id: admin, text: KINDS[k].tag + " — " + (name || "без имени") + (f.username ? " (@" + f.username + ")" : "") + "\nid " + f.id + " · " + site,
    reply_markup: kb([[{ text: "✍️ Ответить", callback_data: "ar:" + chat + ":" + k }]]) });
  const fw = tgApi("forwardMessage", { chat_id: admin, from_chat_id: chat, message_id: m.message_id });
  if (head) supRemember(head.message_id, chat);
  if (fw) supRemember(fw.message_id, chat);
  if (!fw) { say(chat, "Не получилось передать сообщение — попробуй ещё раз чуть позже."); return; }
  modeSet(chat, k);
  say(chat, "Готово, сообщение получено ✅\nОтветим здесь же, обычно в течение дня.", kb([[{ text: "Написать ещё", callback_data: "k:" + k }], [{ text: "В меню", callback_data: "m" }]]));
  if (first) say(chat, "Кстати, вот что ещё умеет бот:", menuFor(f.id)); // написал сразу, без меню — показываем, что есть
}
// «📊 Моя статистика»: карточка из прогресса на сервере — только того, чей Telegram привязан к аккаунту (по tg_id пишущего)
const MSK = 3 * 3600e3; // дни считаем по Москве
const dKey = (t) => { const d = new Date(t + MSK); return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0"); };
const jp = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } };
function statsText(u) {
  const C = JSON.parse(toString($os.readFile(`${__hooks}/lib/course.json`)));
  const pr = progressOf(u.id), data = pr ? jsonOf(pr, "data") : null, k = (data && data.k) || {};
  const prog = jp(k["sech-prog2"], {}), days = jp(k["sech-days"], {}), album = jp(k["sech-album"], {}), badges = jp(k["sech-badges"], {});
  const doneT = (t) => prog[t] && (prog[t].done || prog[t].tested);
  const done = C.lessons.filter((l) => doneT(l[0])).length;
  const solved = +k["sech-solved"] || 0;
  if (!done && !solved && !Object.keys(days).length) return null;
  const topicDone = C.topics.map((_, i) => { const ls = C.lessons.filter((l) => l[1] === i); return ls.length > 0 && ls.every((l) => doneT(l[0])); });
  const next = C.lessons.find((l) => !doneT(l[0]));
  const now = Date.now(), di = dayInfo(k, now), goal = di.goal, today = di.today, n = di.streak;
  let week = 0; for (let i = 0; i < 7; i++) week += (days[dKey(now - i * 864e5)] || {}).n || 0;
  const until = untilOf(u), full = until > now;
  const dt = (x) => { const d = new Date(x + MSK); return d.getUTCDate() + " " + ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"][d.getUTCMonth()] + " " + d.getUTCFullYear(); };
  return "📊 Твоя статистика\n\n" +
    "📚 Уроки: " + done + " из " + C.lessons.length + (next ? "\n     сейчас: тема " + (next[1] + 1) + " «" + C.topics[next[1]] + "»" : "\n     весь курс пройден 🎉") + "\n" +
    "🧩 Задач решено: " + solved + "\n" +
    "📅 Занятий за 7 дней: " + week + "\n" +
    "🔥 Серия: " + n + " " + (n % 10 === 1 && n % 100 !== 11 ? "день" : [2, 3, 4].indexOf(n % 10) >= 0 && [12, 13, 14].indexOf(n % 100) < 0 ? "дня" : "дней") + "\n" +
    "🎯 Цель дня: " + Math.min(today.n || 0, goal) + " из " + goal + (today.met ? " ✅" : "") + "\n" +
    "🏙 Город: " + topicDone.filter(Boolean).length + " из " + C.topics.length + " домов\n" +
    "🔷 Альбом: " + C.album.filter((x) => album[x]).length + " из " + C.album.length + " форм\n" +
    "🏅 Достижения: " + C.badges.filter((x) => badges[x]).length + " из " + C.badges.length + "\n" +
    "💳 " + (full ? "Полный доступ до " + dt(until) : "Бесплатный тариф");
}
function supStats(chat, tgId) {
  const u = one("users", "tg_id = {:t}", { t: String(tgId) });
  if (!u) { say(chat, "Статистика есть у тех, кто вошёл на сайт через Telegram.\nПривяжи его к аккаунту: на сайте «Настройки» → «Способы входа» → Telegram.", kb([[{ text: "🌐 Открыть сайт", url: "https://sechenia.ru/tg" }], [{ text: "В меню", callback_data: "m" }]])); return; }
  const txt = statsText(u);
  if (!txt) { say(chat, "Пока пусто — начни первый урок, и здесь появится твой прогресс.", kb([[{ text: "▶ Начать первый урок", url: "https://sechenia.ru/#learn" }], [{ text: "В меню", callback_data: "m" }]])); return; }
  say(chat, txt, kb([[{ text: "▶ Продолжить урок", url: "https://sechenia.ru/#learn" }], [{ text: "В меню", callback_data: "m" }]]));
}
// меню: «📊 Моя статистика» — только тем, у кого есть аккаунт с этим Telegram
function menuFor(tgId) {
  const rows = MENU.inline_keyboard.slice();
  if (tgId && one("users", "tg_id = {:t}", { t: String(tgId) })) rows.unshift([{ text: "📊 Моя статистика", callback_data: "stats" }, { text: "🔔 Напоминания", callback_data: "rm" }]);
  return kb(rows);
}
// серия и цель дня из синхронизированного прогресса — как на сайте (выходные пропускаются, один пропуск в неделю прощается)
function dayInfo(k, now) {
  const days = jp(k["sech-days"], {}), goal = +k["sech-goal"] || 3, rest = jp(k["sech-rest"], []), freeze = (k["sech-freeze"] || "1") === "1";
  const today = days[dKey(now)] || { n: 0 };
  const wd = (t) => (new Date(t + MSK).getUTCDay() + 6) % 7, wk = (t) => dKey(t - wd(t) * 864e5);
  let n = 0, t = today.met ? now : now - 864e5; const used = {};
  for (let g = 0; g < 2000; g++, t -= 864e5) {
    const q = days[dKey(t)];
    if (q && q.met) { n++; continue; }
    if (rest.indexOf(wd(t)) >= 0) continue;
    if (freeze && !used[wk(t)]) { used[wk(t)] = 1; continue; }
    break;
  }
  return { days, goal, today, streak: n };
}
const progKeys = (u) => { const pr = progressOf(u.id), data = pr ? jsonOf(pr, "data") : null; return (data && data.k) || {}; };

// ---------- напоминания в Telegram ----------
// По умолчанию выключены. Час по Москве: 17 | 19 | 21. Раз в день, только если цель дня не выполнена;
// после 7 напоминаний подряд без занятий — раз в 3 дня. Бот заблокирован (403) — напоминания выключаются.
const REMIND_HOURS = [17, 19, 21];
const remindKb = (at) => kb([REMIND_HOURS.map((h) => ({ text: (at === h ? "✓ " : "") + h + ":00", callback_data: "rm:" + h })),
  [{ text: (at ? "" : "✓ ") + "🔕 Выключить", callback_data: "rm:0" }], [{ text: "В меню", callback_data: "m" }]]);
function remindMenu(chat, tgId) {
  const u = one("users", "tg_id = {:t}", { t: String(tgId) });
  if (!u) { say(chat, "Напоминания есть у тех, кто вошёл на сайт через Telegram.\nПривяжи его: на сайте «Настройки» → «Способы входа» → Telegram.", kb([[{ text: "🌐 Открыть сайт", url: "https://sechenia.ru/tg" }], [{ text: "В меню", callback_data: "m" }]])); return; }
  const at = u.getInt("remind_at");
  say(chat, "🔔 Напоминания\n" + (at ? "Сейчас: каждый день в " + at + ":00 по Москве, если цель дня ещё не выполнена." : "Сейчас выключены.") + "\n\nВо сколько напоминать?", remindKb(at));
}
function remindSet(u, at) {
  at = REMIND_HOURS.indexOf(+at) >= 0 ? +at : 0;
  u.set("remind_at", at); u.set("remind_ignored", 0); $app.save(u);
  return at;
}
// одно напоминание: true — отправлено
function remindOne(u, now, force) {
  const tg = u.getString("tg_id"), today = dKey(now), last = u.getString("remind_last");
  if (!tg || (!force && (last === today || u.getString("remind_skip") === today))) return false;
  const k = progKeys(u), di = dayInfo(k, now);
  if (di.today.met && !force) return false;
  // игнорирует: были ли занятия с прошлого напоминания
  let ign = u.getInt("remind_ignored");
  if (last) { let act = false; for (let t = Date.parse(last + "T12:00:00Z"); dKey(t) <= today && !act; t += 864e5) if ((di.days[dKey(t)] || {}).n > 0) act = true; ign = act ? 0 : ign; }
  if (!force && ign >= 7 && last && (Date.parse(today) - Date.parse(last)) / 864e5 < 3) return false;
  const left = Math.max(1, di.goal - (di.today.n || 0));
  const txt = di.streak > 0
    ? "🔥 Серия " + di.streak + " " + (di.streak % 10 === 1 && di.streak % 100 !== 11 ? "день" : [2, 3, 4].indexOf(di.streak % 10) >= 0 && [12, 13, 14].indexOf(di.streak % 100) < 0 ? "дня" : "дней") + " — не дай ей сгореть! " + (left === 1 ? "Одна задача — и готово." : "До цели дня: " + left + ".")
    : (di.today.n ? "Цель дня ещё не выполнена — осталось " + left + ". 5 минут?" : "Сегодня ещё ни одной задачи. 5 минут?");
  const r = tgApiRaw("sendMessage", { chat_id: tg, text: txt, reply_markup: kb([[{ text: "▶ Решить задачу", url: "https://sechenia.ru/#practice" }],
    [{ text: "🔕 Не сегодня", callback_data: "rskip" }, { text: "Выключить", callback_data: "rm:0" }]]) });
  if (r.code === 403 || r.code === 400 && /chat not found|blocked|deactivated/i.test(r.desc)) { u.set("remind_at", 0); $app.save(u); return false; } // бот заблокирован — тихо выключаем
  if (!r.ok) return false;
  u.set("remind_last", today); u.set("remind_ignored", ign + 1); $app.save(u);
  return true;
}
// раз в 15 минут: кому пора (час напоминания наступил, до 23:00)
function remindTick() {
  const now = Date.now(), h = new Date(now + MSK).getUTCHours();
  if (h >= 23) return 0;
  let sent = 0;
  for (const u of $app.findRecordsByFilter("users", "remind_at > 0 && remind_at <= {:h} && tg_id != ''", "", 500, 0, { h: h })) {
    try { if (remindOne(u, now)) sent++; } catch (e) { console.log("remind", u.id, e); }
  }
  return sent;
}
function tgApiRaw(method, body) {
  if (!tgToken()) return { ok: false, code: 0, desc: "" };
  try {
    const r = $http.send({ url: "https://api.telegram.org/bot" + tgToken() + "/" + method, method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), timeout: 10 });
    const j = r.json || {}; return { ok: !!j.ok, code: r.statusCode, desc: String(j.description || "") };
  } catch (e) { return { ok: false, code: 0, desc: String(e) }; }
}
module.exports.remindTick = remindTick;
module.exports.remindOne = remindOne;
module.exports.remindSet = remindSet;
module.exports.REMIND_HOURS = REMIND_HOURS;
// нажатия кнопок
function tgCallback(cq) {
  const chat = cq.message && cq.message.chat ? String(cq.message.chat.id) : "", d = String(cq.data || "");
  tgApi("answerCallbackQuery", { callback_query_id: cq.id });
  if (!chat || !cq.message || cq.message.chat.type !== "private") return;
  const admin = supAdmin();
  const ar = d.match(/^ar:(-?\d+):(q|idea|bug)$/);
  if (ar && admin && chat === admin) { $app.store().set("supans:" + chat, { to: ar[1], k: ar[2], t: Date.now() }); say(chat, "Напиши ответ одним сообщением (можно с фото) — отправлю человеку."); return; }
  if (d === "m") { modeSet(chat, ""); say(chat, SUP_HELLO, menuFor((cq.from || {}).id)); return; }
  if (d === "stats") { supStats(chat, (cq.from || {}).id); return; }
  if (d === "rm") { remindMenu(chat, (cq.from || {}).id); return; }
  const rm = d.match(/^rm:(0|17|19|21)$/);
  if (rm) {
    const u = one("users", "tg_id = {:t}", { t: String((cq.from || {}).id) });
    if (!u) { remindMenu(chat, (cq.from || {}).id); return; }
    const at = remindSet(u, rm[1]);
    say(chat, at ? "🔔 Готово: напомню в " + at + ":00 по Москве, если цель дня ещё не выполнена. Выключить — /stop." : "Напоминания выключены. Включить можно в меню.", kb([[{ text: "В меню", callback_data: "m" }]]));
    return;
  }
  if (d === "rskip") {
    const u = one("users", "tg_id = {:t}", { t: String((cq.from || {}).id) });
    if (u) { u.set("remind_skip", dKey(Date.now())); $app.save(u); }
    say(chat, "Хорошо, сегодня больше не напомню 👌");
    return;
  }
  if (d === "login") { say(chat, SUP_LOGIN, kb([[{ text: "🌐 Открыть сайт", url: "https://sechenia.ru/tg" }], [{ text: "← Назад в меню", callback_data: "m" }]])); return; }
  const k = d.match(/^k:(q|idea|bug)$/);
  if (k) askKind(chat, k[1]);
}
module.exports.tgSupport = tgSupport;
module.exports.tgCallback = tgCallback;
module.exports.tgApi = tgApi;
module.exports.SUP_HELP = SUP_HELP;

module.exports.methods = methods;

// ---------- оплата через ЮKassa ----------
// Настройки (.env): PAYMENTS=off|test|on, YK_SHOP_ID, YK_SECRET, YK_RECEIPT=1 (передавать чек в платёж), YK_API (для проверки — свой адрес).
// test — оплата видна только тем, у кого на сайте включён флаг проверки; on — всем.
// Цена запуска (launch) — до 23:59 по Москве 31 января 2027, потом обычная (amount). Как в оферте и на /tarify/.
const LAUNCH_END = Date.parse("2027-01-31T20:59:59Z");
const PLANS = {
  month: { amount: 249, launch: 149, title: "Месяц", receipt: "Доступ к тренажёру «Сечения», 30 дней" },
  exam: { amount: 590, launch: 390, title: "До экзамена", receipt: "Доступ к тренажёру «Сечения» до 30 июня 2027 года" },
};
const priceOf = (plan, now) => ((now || Date.now()) <= LAUNCH_END && plan.launch ? plan.launch : plan.amount);
const EXAM_END = Date.parse("2027-06-30T20:59:59Z"); // 23:59:59 по Москве
const LIMITS = { task: 5, photo: 1 };
const payMode = () => {
  const m = ($os.getenv("PAYMENTS") || "off").trim();
  if (!($os.getenv("YK_SHOP_ID") || "").trim() || !($os.getenv("YK_SECRET") || "").trim()) return "off";
  return m === "on" || m === "test" ? m : "off";
};
const ykBase = () => ($os.getenv("YK_API") || "https://api.yookassa.ru/v3").trim().replace(/\/$/, "");
function b64(str) { // ASCII → base64 (в goja нет btoa)
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "", i = 0;
  while (i < str.length) {
    const a = str.charCodeAt(i++), b = str.charCodeAt(i++), c = str.charCodeAt(i++);
    const n = (a << 16) | ((b || 0) << 8) | (c || 0);
    out += A[(n >> 18) & 63] + A[(n >> 12) & 63] + (isNaN(b) ? "=" : A[(n >> 6) & 63]) + (isNaN(c) ? "=" : A[n & 63]);
  }
  return out;
}
function yk(method, path, body, key) {
  const auth = "Basic " + b64(($os.getenv("YK_SHOP_ID") || "").trim() + ":" + ($os.getenv("YK_SECRET") || "").trim());
  const h = { Authorization: auth, "Content-Type": "application/json" };
  if (key) h["Idempotence-Key"] = key;
  const r = $http.send({ url: ykBase() + path, method: method, headers: h, body: body ? JSON.stringify(body) : "", timeout: 20 });
  if (r.statusCode < 200 || r.statusCode >= 300) {
    console.log("yookassa", method, path, r.statusCode, String((r.json && (r.json.description || r.json.code)) || "").slice(0, 200));
    throw new BadRequestError("Платёжный сервис не ответил. Попробуй ещё раз через минуту.");
  }
  return r.json;
}
const untilOf = (u) => { const s = u.getString("access_until"); return s ? Date.parse(s.replace(" ", "T")) : 0; };
// новый срок по оферте (п. 3.2): «Месяц» — +30 дней к оставшемуся сроку; «До экзамена» — до 30.06.2027,
// а неиспользованные дни уже оплаченного доступа добавляются после этой даты
function newUntil(plan, cur, now) {
  const left = Math.max(0, cur - now);
  if (plan === "month") return Math.max(cur, now) + 30 * 864e5;
  return Math.max(EXAM_END, now) + left;
}
function accessOut(u) {
  const until = u ? untilOf(u) : 0;
  return { payments: payMode(), full: until > Date.now(), until: until ? new Date(until).toISOString() : "", plan: u ? u.getString("access_plan") : "",
    limits: LIMITS, plans: Object.keys(PLANS).map((k) => ({ id: k, title: PLANS[k].title, amount: priceOf(PLANS[k]), full: PLANS[k].amount })), launch_end: new Date(LAUNCH_END).toISOString(), exam_end: new Date(EXAM_END).toISOString() };
}
// выдать доступ по платежу: только если ЮKassa сама подтвердила (повторный GET), один раз
function applyPayment(row) {
  if (row.getBool("applied")) return row;
  const p = yk("GET", "/payments/" + encodeURIComponent(row.getString("yk_id")));
  const plan = PLANS[row.getString("plan")];
  if (!p || p.id !== row.getString("yk_id")) return row;
  if (p.status === "canceled") { row.set("status", "canceled"); $app.save(row); return row; }
  if (p.status !== "succeeded" || p.paid !== true) return row;
  if (!plan || !p.amount || Math.abs(parseFloat(p.amount.value) - (row.getFloat("amount") || plan.amount)) > 0.001 || p.amount.currency !== "RUB" || !p.metadata || p.metadata.pay !== row.id) {
    console.log("yookassa: платёж не совпал с заказом", row.id);
    return row;
  }
  let fresh = false;
  $app.runInTransaction((tx) => {
    const r = tx.findRecordById("payments", row.id);
    if (r.getBool("applied")) return;
    fresh = true;
    const uid = r.getString("user");
    r.set("status", "succeeded"); r.set("applied", true); r.set("paid_at", new Date().toISOString());
    if (uid) {
      const u = tx.findRecordById("users", uid), now = Date.now(), cur = untilOf(u), nu = newUntil(r.getString("plan"), cur, now);
      r.set("until_before", cur ? new Date(cur).toISOString() : ""); r.set("until_after", new Date(nu).toISOString());
      u.set("access_until", new Date(nu).toISOString()); u.set("access_plan", r.getString("plan"));
      tx.save(u);
    }
    tx.save(r);
  });
  const done = $app.findRecordById("payments", row.id);
  if (fresh) receiptHint(done, p);
  return done;
}
// ЮKassa не делает чеки самозанятым (с 29.12.2025) — чек вручную в «Мой налог».
// После каждой оплаты бот присылает владельцу всё, что нужно для чека: в Telegram, привязанный
// к аккаунту владельца на сайте (OWNER_USER — id аккаунта), или прямо в чат OWNER_TG.
function ownerChat() {
  const id = ($os.getenv("OWNER_USER") || "").trim();
  if (id) { try { const t = $app.findRecordById("users", id).getString("tg_id"); if (t) return t; } catch (e) {} }
  return ($os.getenv("OWNER_TG") || "").trim();
}
function receiptHint(r, p) {
  const chat = ownerChat();
  if (!chat) return;
  try {
    const plan = PLANS[r.getString("plan")] || {};
    let mail = "";
    const uid = r.getString("user");
    if (uid) { try { mail = $app.findRecordById("users", uid).getString("email"); } catch (e) {} }
    const t = new Date(Date.now() + 3 * 3600e3).toISOString(); // Москва, UTC+3
    const when = t.slice(8, 10) + "." + t.slice(5, 7) + "." + t.slice(0, 4) + " " + t.slice(11, 16);
    const test = (p && p.test) ? "ТЕСТОВЫЙ платёж — чек не нужен.\n\n" : "";
    tgSend(chat, test + "Оплата " + (r.getFloat("amount") || plan.amount) + " ₽ — «" + plan.title + "»\n" + when + " по Москве\n\n" +
      "Чек в «Мой налог» → «Новая продажа»:\n" +
      "• Услуга: " + plan.receipt + "\n• Сумма: " + (r.getFloat("amount") || plan.amount) + " ₽\n• Покупатель: физическое лицо\n" +
      "• Отправить чек: " + (mail || "почты нет — чек просто сохрани") + "\n\nПлатёж ЮKassa: " + r.getString("yk_id"));
  } catch (e) { console.log("receiptHint", e); }
}
// дневные счётчики бесплатной части (день — по часам человека, сайт присылает дату)
function usageHit(uid, day, kind, dry) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !LIMITS[kind]) throw new BadRequestError("bad usage");
  let r = one("usage", "user = {:u} && day = {:d} && kind = {:k}", { u: uid, d: day, k: kind });
  const n = r ? r.getInt("n") : 0;
  if (dry || n >= LIMITS[kind]) return n;
  if (!r) { r = new Record($app.findCollectionByNameOrId("usage")); r.set("user", uid); r.set("day", day); r.set("kind", kind); }
  r.set("n", n + 1); $app.save(r);
  return n + 1;
}
module.exports.PLANS = PLANS;
module.exports.priceOf = priceOf;
module.exports.payMode = payMode;
module.exports.yk = yk;
module.exports.accessOut = accessOut;
module.exports.applyPayment = applyPayment;
module.exports.usageHit = usageHit;
module.exports.newUntil = newUntil;
module.exports.LIMITS = LIMITS;
