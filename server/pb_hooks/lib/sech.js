// Общий код маршрутов /api/sech/* (main.pb.js). Выполняется внутри PocketBase (goja), есть $app, $dbx и ошибки API.
const CONSENT_VER = "2026-12";
const CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // без 0/O и 1/I — код читают с доски
const clip = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const jsonOf = (r, f) => { const s = r.getString(f); try { return s ? JSON.parse(s) : null; } catch (e) { return null; } };
const one = (col, filter, params) => { const l = $app.findRecordsByFilter(col, filter, "", 1, 0, params); return l.length ? l[0] : null; };
const all = (col, filter, sort, params) => $app.findRecordsByFilter(col, filter, sort, 2000, 0, params);
const iso = (r, f) => { const s = r.getString(f); return s ? s.replace(" ", "T") : ""; };

function me(u) {
  return { id: u.id, email: u.email(), name: u.getString("name"), consent_at: iso(u, "consent_at"), methods: methods(u),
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
module.exports.methods = methods;
