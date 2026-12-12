/// <reference path="../pb_data/types.d.ts" />
// Сервер тренажёра: настройки из .env, вход по коду, маршруты /api/sech/*.
// Каждый обработчик PocketBase выполняется отдельно, поэтому общий код — в lib/sech.js (require внутри обработчика).
// Геометрия для проверки решений — те же файлы, что на сайте: lib/core.js, lib/parse.js, lib/homework.js
// (install.sh копирует их из js/).

// ---------- настройки из /opt/pocketbase/.env (секреты только на сервере) ----------
onBootstrap((e) => {
  e.next();
  const env = (k) => ($os.getenv(k) || "").trim();
  const s = $app.settings();
  s.meta.appName = "Сечения";
  s.meta.appURL = env("SITE_URL") || "https://alexschwarz3.github.io/sechenia/";
  s.meta.senderName = "Сечения";
  s.meta.senderAddress = env("SMTP_FROM") || "no-reply@sechenia.ru";
  s.meta.hideControls = true;
  if (env("SMTP_HOST")) {
    s.smtp.enabled = true;
    s.smtp.host = env("SMTP_HOST");
    s.smtp.port = +env("SMTP_PORT") || 465;
    s.smtp.username = env("SMTP_USER");
    s.smtp.password = env("SMTP_PASS");
    s.smtp.tls = s.smtp.port === 465;
  } else s.smtp.enabled = false;
  // за Caddy: настоящий адрес клиента — в X-Real-IP
  s.trustedProxy.headers = ["X-Real-IP"];
  s.rateLimits.enabled = true;
  s.rateLimits.rules = [
    { label: "POST /api/collections/users/request-otp", maxRequests: 5, duration: 300, audience: "" },
    { label: "*:auth", maxRequests: 20, duration: 60, audience: "" },
    { label: "POST /api/sech/join", maxRequests: 10, duration: 60, audience: "" },
    { label: "/api/sech/", maxRequests: 240, duration: 60, audience: "" },
    { label: "/api/", maxRequests: 300, duration: 10, audience: "" },
  ];
  s.logs.maxDays = 7; // журнал запросов (с IP) храним неделю — для защиты от взлома, не дольше
  $app.save(s);

  const users = $app.findCollectionByNameOrId("users");
  const prov = [];
  if (env("YANDEX_ID")) prov.push({ name: "yandex", clientId: env("YANDEX_ID"), clientSecret: env("YANDEX_SECRET") });
  if (env("VK_ID")) prov.push({ name: "vk", clientId: env("VK_ID"), clientSecret: env("VK_SECRET") });
  users.oauth2.providers = prov;
  users.oauth2.enabled = prov.length > 0;
  users.otp.emailTemplate.subject = "Код для входа: {OTP}";
  users.otp.emailTemplate.body =
    '<p>Здравствуйте!</p><p>Код для входа в тренажёр «Сечения»:</p>' +
    '<p style="font-size:28px;font-weight:700;letter-spacing:4px">{OTP}</p>' +
    "<p>Код действует 10 минут. Если вы не входили на сайт — просто удалите это письмо.</p>";
  $app.save(users);
});

// пока почта не настроена (DEV_MAIL=1) — код не отправляется, а пишется в журнал сервера: только для проверки
onMailerRecordOTPSend((e) => {
  if ($os.getenv("DEV_MAIL") === "1") {
    console.log("DEV_MAIL OTP", e.record.email(), e.meta.password);
    return;
  }
  e.next();
}, "users");

// ---------- регистрация ----------
// напрямую создавать пользователей нельзя: только через вход (код на почту или Яндекс/VK)
onRecordCreateRequest((e) => {
  throw new ForbiddenError("Регистрация — через вход по коду.");
}, "users");

// код на почту: новый адрес = новый аккаунт, но только с согласием на обработку данных
onRecordRequestOTPRequest((e) => {
  if (!e.record) {
    const S = require(`${__hooks}/lib/sech.js`);
    const body = e.requestInfo().body || {};
    if (body.consent !== true) throw new BadRequestError("Нужно согласие на обработку персональных данных.");
    const email = String(body.email || "").trim().toLowerCase();
    const rec = new Record(e.collection);
    rec.setEmail(email);
    rec.setRandomPassword();
    rec.set("consent_at", new Date().toISOString());
    rec.set("consent_ver", S.CONSENT_VER);
    e.app.save(rec);
    e.record = rec;
  }
  e.next();
}, "users");

// Яндекс и VK: новый аккаунт — только с согласием (сайт передаёт createData.consent_ver)
onRecordAuthWithOAuth2Request((e) => {
  if (e.isNewRecord) {
    const S = require(`${__hooks}/lib/sech.js`);
    if (!e.createData || e.createData.consent_ver !== S.CONSENT_VER)
      throw new BadRequestError("Нужно согласие на обработку персональных данных.");
    e.createData.consent_at = new Date().toISOString();
  }
  e.next();
}, "users");

// неподтверждённые аккаунты (код запросили, но не ввели) удаляются через сутки
cronAdd("sech-cleanup", "17 4 * * *", () => {
  const old = new Date(Date.now() - 864e5).toISOString().replace("T", " ");
  const list = $app.findRecordsByFilter("users", "verified = false && created < {:t}", "", 500, 0, { t: old });
  for (const r of list) $app.delete(r);
});

// ---------- что умеет сервер (сайт показывает только то, что работает) ----------
routerAdd("GET", "/api/sech/config", (e) => {
  const users = $app.findCollectionByNameOrId("users");
  const has = (n) => users.oauth2.enabled && users.oauth2.providers.some((p) => p.name === n);
  return e.json(200, { mail: $app.settings().smtp.enabled || $os.getenv("DEV_MAIL") === "1", dev: $os.getenv("DEV_MAIL") === "1", yandex: has("yandex"), vk: has("vk") });
});

// ---------- аккаунт ----------
routerAdd("GET", "/api/sech/me", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  return e.json(200, S.me(e.auth));
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/sech/me", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const u = $app.findRecordById("users", e.auth.id);
  if (body.name != null) u.set("name", S.clip(body.name, 60));
  $app.save(u);
  return e.json(200, S.me(u));
}, $apis.requireAuth("users"));

// удалить аккаунт: всё каскадом — прогресс, классы учителя, участие в классах, итоги
routerAdd("DELETE", "/api/sech/me", (e) => {
  const u = $app.findRecordById("users", e.auth.id);
  $app.delete(u);
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

// ---------- прогресс: один документ на человека; rev — защита от одновременной записи двух устройств ----------
routerAdd("GET", "/api/sech/progress", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const r = S.progressOf(e.auth.id);
  return e.json(200, r ? { rev: r.getInt("rev"), data: S.jsonOf(r, "data") } : { rev: 0, data: null });
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/sech/progress", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  if (!body.data || typeof body.data !== "object") throw new BadRequestError("Нет данных.");
  let out = null;
  $app.runInTransaction((tx) => {
    let r = S.progressOf(e.auth.id, tx);
    const rev = r ? r.getInt("rev") : 0;
    if ((body.rev | 0) !== rev) { out = { status: 409, body: { rev, data: r ? S.jsonOf(r, "data") : null } }; return; }
    if (!r) { r = new Record(tx.findCollectionByNameOrId("progress")); r.set("user", e.auth.id); }
    r.set("data", body.data);
    r.set("rev", rev + 1);
    tx.save(r);
    out = { status: 200, body: { rev: rev + 1 } };
  });
  return e.json(out.status, out.body);
}, $apis.requireAuth("users"));

// ---------- классы ----------
routerAdd("POST", "/api/sech/classes", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const name = S.clip(body.name, 60);
  if (!name) throw new BadRequestError("Назови класс.");
  if ($app.countRecords("classes", $dbx.hashExp({ teacher: e.auth.id })) >= 30) throw new BadRequestError("Не больше 30 классов.");
  const c = new Record($app.findCollectionByNameOrId("classes"));
  c.set("name", name);
  c.set("teacher", e.auth.id);
  for (let k = 0; k < 20; k++) {
    c.set("code", $security.randomStringWithAlphabet(6, S.CODE_ABC));
    try { $app.save(c); break; } catch (err) { if (k === 19) throw err; }
  }
  return e.json(200, S.classOut(c));
}, $apis.requireAuth("users"));

routerAdd("DELETE", "/api/sech/classes/{id}", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const c = S.myClass(e.auth.id, e.request.pathValue("id"));
  $app.delete(c);
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

// таблица класса для учителя: ученики, задания, итоги
routerAdd("GET", "/api/sech/classes/{id}", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const c = S.myClass(e.auth.id, e.request.pathValue("id"));
  return e.json(200, S.classTable(c));
}, $apis.requireAuth("users"));

// убрать ученика из класса (его итоги в этом классе тоже удаляются)
routerAdd("DELETE", "/api/sech/classes/{id}/members/{mid}", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const c = S.myClass(e.auth.id, e.request.pathValue("id"));
  const m = $app.findRecordById("members", e.request.pathValue("mid"));
  if (m.getString("class") !== c.id) throw new NotFoundError();
  S.dropMember(m);
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

// ученик: вступить по коду / выйти
routerAdd("POST", "/api/sech/join", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const code = String(body.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const name = S.clip(body.name, 40);
  let c;
  try { c = $app.findFirstRecordByData("classes", "code", code); } catch (err) { throw new NotFoundError("Класса с таким кодом нет."); }
  if (!name) return e.json(200, { class: S.classOut(c, true), need: "name" }); // сначала показать, куда вступаешь
  if (c.getString("teacher") === e.auth.id) throw new BadRequestError("Это твой класс — ты в нём учитель.");
  let m = S.memberOf(c.id, e.auth.id);
  if (!m) {
    if ($app.countRecords("members", $dbx.hashExp({ class: c.id })) >= 60) throw new BadRequestError("В классе уже 60 учеников.");
    m = new Record($app.findCollectionByNameOrId("members"));
    m.set("class", c.id);
    m.set("user", e.auth.id);
  }
  m.set("name", name);
  $app.save(m);
  return e.json(200, { class: S.classOut(c, true) });
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/sech/leave", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const m = S.memberOf(String(body.class || ""), e.auth.id);
  if (m) S.dropMember(m);
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

// ---------- задания ----------
routerAdd("POST", "/api/sech/assign", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const c = S.myClass(e.auth.id, String(body.class || ""));
  const set = S.readSet(String(body.set || ""));
  const a = new Record($app.findCollectionByNameOrId("assignments"));
  a.set("class", c.id);
  a.set("title", set.title);
  a.set("set", String(body.set).trim());
  a.set("n", set.tasks.length);
  $app.save(a);
  return e.json(200, S.assignOut(a));
}, $apis.requireAuth("users"));

routerAdd("DELETE", "/api/sech/assign/{id}", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const a = $app.findRecordById("assignments", e.request.pathValue("id"));
  S.myClass(e.auth.id, a.getString("class"));
  $app.delete(a);
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

// ученик: мои классы и задания с моими итогами
routerAdd("GET", "/api/sech/my", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  return e.json(200, S.myWork(e.auth.id));
}, $apis.requireAuth("users"));

// начал задачу — время начала ставит сервер
routerAdd("POST", "/api/sech/hw/start", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const { a } = S.myAssignment(e.auth.id, String(body.assignment || ""));
  const t = body.task | 0;
  if (t < 0 || t >= a.getInt("n")) throw new BadRequestError("Нет такой задачи.");
  const r = S.attemptOf(a.id, e.auth.id, t, true);
  if (!r.getString("started")) { r.set("started", new Date().toISOString()); $app.save(r); }
  return e.json(200, S.attemptOut(r));
}, $apis.requireAuth("users"));

// решил — сервер сам повторяет построение и проверяет, что сечение действительно построено
routerAdd("POST", "/api/sech/hw/finish", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const { a } = S.myAssignment(e.auth.id, String(body.assignment || ""));
  return e.json(200, S.finish(a, e.auth.id, body));
}, $apis.requireAuth("users"));
