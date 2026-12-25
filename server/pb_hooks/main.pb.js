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
  s.meta.appURL = env("SITE_URL") || "https://sechenia.ru/";
  s.meta.senderName = "Сечения";
  s.meta.senderAddress = env("SMTP_FROM") || env("SMTP_USER") || "no-reply@sechenia.ru"; // Яндекс отправляет только от имени самого ящика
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
    { label: "POST /api/collections/users/auth-with-password", maxRequests: 10, duration: 60, audience: "" },
    { label: "POST /api/sech/register", maxRequests: 5, duration: 600, audience: "" },
    { label: "POST /api/sech/email", maxRequests: 5, duration: 300, audience: "" },
    { label: "POST /api/sech/tg/start", maxRequests: 10, duration: 300, audience: "" },
    { label: "POST /api/sech/pay", maxRequests: 10, duration: 600, audience: "" },
    { label: "*:auth", maxRequests: 20, duration: 60, audience: "" },
    { label: "POST /api/sech/join", maxRequests: 10, duration: 60, audience: "" },
    { label: "POST /api/sech/ev", maxRequests: 30, duration: 60, audience: "" },
    { label: "/api/sech/", maxRequests: 240, duration: 60, audience: "" },
    { label: "/api/", maxRequests: 300, duration: 10, audience: "" },
  ];
  s.logs.maxDays = 7; // журнал запросов (с IP) храним неделю — для защиты от взлома, не дольше
  $app.save(s);

  const users = $app.findCollectionByNameOrId("users");
  const prov = [];
  if (env("GOOGLE_ID")) prov.push({ name: "google", clientId: env("GOOGLE_ID"), clientSecret: env("GOOGLE_SECRET") });
  users.oauth2.providers = prov;
  users.oauth2.enabled = prov.length > 0;
  // создание записи users напрямую через API закрыто. Пускаем только первый вход через Google: хук ниже кладёт в createData
  // секрет OAUTH_GATE (он есть только на сервере, в .env), и правило создания требует именно его.
  users.createRule = env("OAUTH_GATE") ? '@request.body.sech_gate = "' + env("OAUTH_GATE") + '"' : null;
  users.otp.emailTemplate.subject = "Код для входа: {OTP}";
  users.otp.emailTemplate.body =
    '<p>Здравствуйте!</p><p>Код для входа в тренажёр «Сечения»:</p>' +
    '<p style="font-size:28px;font-weight:700;letter-spacing:4px">{OTP}</p>' +
    "<p>Код действует 10 минут. Если вы не входили на сайт — просто удалите это письмо.</p>";
  $app.save(users);

  // Telegram: узнаём имя бота и говорим Telegram, куда слать нажатия «Старт» (вебхук на этот сервер)
  $app.store().set("tgBot", "");
  const S = require(`${__hooks}/lib/sech.js`);
  if (S.tgToken()) {
    try {
      const api = "https://api.telegram.org/bot" + S.tgToken();
      const me = $http.send({ url: api + "/getMe", timeout: 15 });
      if (me.statusCode === 200 && me.json.ok) {
        $app.store().set("tgBot", me.json.result.username);
        const hook = (env("API_URL") || "https://api.sechenia.ru") + "/api/sech/tg/hook";
        const r = $http.send({ url: api + "/setWebhook", method: "POST", headers: { "Content-Type": "application/json" }, timeout: 15,
          body: JSON.stringify(Object.assign({ url: hook, secret_token: S.tgSecret(), allowed_updates: ["message", "callback_query"], drop_pending_updates: true },
          // IP сервера явно: после переезда Telegram иначе ещё долго шлёт по старому адресу из своего DNS-кэша
          env("PUBLIC_IP") ? { ip_address: env("PUBLIC_IP") } : {})) });
        console.log("telegram webhook", r.statusCode, hook);
      } else console.log("telegram: токен не подошёл", me.statusCode);
    } catch (err) { console.log("telegram недоступен", err); }
  }
  // проверка без настоящего бота: TG_TEST_BOT=имя — сайт показывает кнопку, а «нажатие Старт» присылается вручную с секретом от пустого токена
  else if (env("TG_TEST_BOT")) $app.store().set("tgBot", env("TG_TEST_BOT"));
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
// Напрямую создавать пользователей нельзя: правило createRule (onBootstrap) пускает только первый вход
// через Google — с секретом OAUTH_GATE, который подставляет сервер. Остальные пути — свои маршруты: /api/sech/register,
// код на почту (хук ниже), Telegram (/api/sech/tg/check).

// код на почту: новый адрес = новый аккаунт, но только с согласием на обработку данных
onRecordRequestOTPRequest((e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  S.mailLimit(String(body.email || "").trim().toLowerCase());
  if (!e.record && body.reset === true) return e.next(); // «забыл пароль»: аккаунта нет — отвечаем как обычно, письма не будет
  if (!e.record) {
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
    e.createData.sech_gate = ($os.getenv("OAUTH_GATE") || "").trim();
  }
  e.next();
}, "users");

// неподтверждённые аккаунты (код запросили, но не ввели) удаляются через сутки
// напоминания в Telegram: раз в 15 минут — кому пора
cronAdd("sech-remind", "*/15 * * * *", () => {
  try { const S = require(`${__hooks}/lib/sech.js`); S.remindTick(); } catch (e) { console.log("remind", e); }
});

// напоминания: включить/выключить с сайта (только если Telegram привязан к аккаунту)
routerAdd("POST", "/api/sech/remind", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const u = $app.findRecordById("users", e.auth.id);
  if (!u.getString("tg_id")) throw new BadRequestError("Сначала привяжи Telegram в «Способах входа».");
  return e.json(200, { remind_at: S.remindSet(u, body.at) });
}, $apis.requireAuth("users"));

// ручной запуск напоминаний для проверки (только с сервера: секрет вебхука бота в заголовке)
routerAdd("POST", "/api/sech/remind/run", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  if (!$security.equal(e.request.header.get("X-Sech-Admin"), S.tgSecret() || "-")) throw new ForbiddenError();
  const body = e.requestInfo().body || {};
  if (body.user) { const u = $app.findRecordById("users", String(body.user)); return e.json(200, { sent: S.remindOne(u, Date.now(), !!body.force), remind_at: $app.findRecordById("users", u.id).getInt("remind_at") }); }
  return e.json(200, { sent: S.remindTick() });
});

cronAdd("sech-cleanup", "17 4 * * *", () => {
  const old = new Date(Date.now() - 864e5).toISOString().replace("T", " ");
  const list = $app.findRecordsByFilter("users", "verified = false && has_pw = false && tg_id = '' && created < {:t}", "", 500, 0, { t: old });
  for (const r of list) $app.delete(r);
});

// ---------- что умеет сервер (сайт показывает только то, что работает) ----------
routerAdd("GET", "/api/sech/config", (e) => {
  const users = $app.findCollectionByNameOrId("users");
  const has = (n) => users.oauth2.enabled && users.oauth2.providers.some((p) => p.name === n);
  return e.json(200, { mail: $app.settings().smtp.enabled || $os.getenv("DEV_MAIL") === "1", dev: $os.getenv("DEV_MAIL") === "1",
    password: true, google: has("google"), tg: $app.store().get("tgBot") || "", payments: require(`${__hooks}/lib/sech.js`).payMode() });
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

// ---------- логин и пароль ----------
// защита от перебора: 8 неверных паролей к одному логину — пауза 15 минут (плюс лимит запросов с одного адреса)
onRecordAuthWithPasswordRequest((e) => {
  const st = $app.store(), k = "pw:" + String(e.identity || "").trim().toLowerCase();
  let f = { n: 0, until: 0 }; try { f = JSON.parse(st.get(k) || '{"n":0,"until":0}'); } catch (err) {}
  if (f.until > Date.now()) throw new TooManyRequestsError("Слишком много неверных попыток. Подожди 15 минут или войди по коду на почту.");
  try { e.next(); st.remove(k); }
  catch (err) {
    f.n++; if (f.n >= 8) { f = { n: 0, until: Date.now() + 15 * 60e3 }; }
    st.set(k, JSON.stringify(f));
    throw new BadRequestError("Неверный логин или пароль.");
  }
}, "users");

// регистрация: логин, пароль и согласие. Почту можно привязать сразу после — по коду.
routerAdd("POST", "/api/sech/register", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const login = String(body.username || "").trim().toLowerCase();
  if (body.consent !== true) throw new BadRequestError("Нужно согласие на обработку персональных данных.");
  if (!S.LOGIN_RE.test(login)) throw new BadRequestError("Логин: от 3 до 30 латинских букв или цифр (можно . _ -), начинается с буквы или цифры.");
  const bad = S.weakPassword(body.password, login); if (bad) throw new BadRequestError(bad);
  if (S.loginTaken(login)) throw new BadRequestError("Такой логин уже занят — придумай другой.");
  const u = new Record($app.findCollectionByNameOrId("users"));
  u.set("username", login);
  u.setPassword(String(body.password));
  u.set("has_pw", true);
  u.set("consent_at", new Date().toISOString());
  u.set("consent_ver", S.CONSENT_VER);
  $app.save(u);
  return $apis.recordAuthResponse(e, u, "password");
});

// задать или сменить пароль (уже вошедшему; без логина и почты нужен логин)
routerAdd("POST", "/api/sech/password", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const u = $app.findRecordById("users", e.auth.id);
  let login = u.getString("username");
  if (body.username != null && String(body.username).trim()) {
    const l = String(body.username).trim().toLowerCase();
    if (!S.LOGIN_RE.test(l)) throw new BadRequestError("Логин: от 3 до 30 латинских букв или цифр (можно . _ -).");
    if (S.loginTaken(l, u.id)) throw new BadRequestError("Такой логин уже занят — придумай другой.");
    login = l;
  }
  if (!login && !u.email()) throw new BadRequestError("Придумай логин — по нему ты будешь входить.");
  const bad = S.weakPassword(body.password, login || u.email()); if (bad) throw new BadRequestError(bad);
  const first = !u.getBool("has_pw"), tk = u.tokenKey();
  u.set("username", login);
  u.setPassword(String(body.password));
  u.set("has_pw", true);
  $app.save(u);
  // PocketBase при новом пароле выкидывает все устройства. Первый пароль — другие устройства остаются в аккаунте
  // (ключ сессий возвращаем вторым сохранением); смена пароля — выходят везде (на случай, если пароль утёк)
  if (first) { u.setTokenKey(tk); $app.save(u); }
  return $apis.recordAuthResponse(e, u, "password");
}, $apis.requireAuth("users"));

// ---------- привязать почту по коду ----------
routerAdd("POST", "/api/sech/email", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const email = String(body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new BadRequestError("Проверь почту — в ней ошибка.");
  const o = $app.findRecordsByFilter("users", "email = {:e}", "", 1, 0, { e: email })[0];
  if (o && o.id !== e.auth.id) throw new BadRequestError("Эта почта уже привязана к другому аккаунту. Войди с ней по коду.");
  S.mailLimit(email);
  const code = $security.randomStringWithAlphabet(6, "0123456789");
  $app.store().set("mailcode:" + e.auth.id, JSON.stringify({ email, code: $security.sha256(code), until: Date.now() + 600e3, tries: 0 }));
  if ($os.getenv("DEV_MAIL") === "1") console.log("DEV_MAIL LINK", email, code);
  else S.sendMail(email, "Код: " + code, S.codeMail(code, "Чтобы привязать почту к аккаунту в тренажёре «Сечения»"));
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/sech/email/confirm", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const st = $app.store(), k = "mailcode:" + e.auth.id;
  let c = null; try { c = JSON.parse(st.get(k) || "null"); } catch (err) {}
  if (!c || c.until < Date.now()) throw new BadRequestError("Код устарел — попроси новый.");
  if (!$security.equal(c.code, $security.sha256(String(body.code || "").replace(/\D/g, "")))) {
    c.tries++; if (c.tries >= 5) st.remove(k); else st.set(k, JSON.stringify(c));
    throw new BadRequestError("Код не подошёл.");
  }
  st.remove(k);
  const u = $app.findRecordById("users", e.auth.id), tk = u.tokenKey();
  u.setEmail(c.email);
  u.setVerified(true);
  $app.save(u);
  u.setTokenKey(tk); $app.save(u); // новая почта — не повод выкидывать человека с других устройств
  return e.json(200, S.me(u));
}, $apis.requireAuth("users"));

// ---------- Telegram: вход через бота ----------
// 1) сайт берёт одноразовый код и открывает t.me/бот?start=код; 2) человек жмёт «Старт» — Telegram присылает это сюда;
// 3) сайт спрашивает /check, пока вход не подтвердится. Так не нужен ни домен, ни виджет — работает с github.io и localhost.
routerAdd("POST", "/api/sech/tg/start", (e) => {
  const bot = $app.store().get("tgBot");
  if (!bot) throw new BadRequestError("Вход через Telegram пока не настроен.");
  const body = e.requestInfo().body || {};
  const r = new Record($app.findCollectionByNameOrId("tglogin"));
  const code = $security.randomString(24);
  r.set("code", code);
  if (e.auth && e.auth.collection().name === "users") r.set("user", e.auth.id);
  r.set("consent", body.consent === true);
  $app.save(r);
  return e.json(200, { code, link: "https://t.me/" + bot + "?start=" + code, bot });
});

routerAdd("POST", "/api/sech/tg/hook", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  if (!$app.store().get("tgBot") || !$security.equal(e.request.header.get("X-Telegram-Bot-Api-Secret-Token"), S.tgSecret())) throw new ForbiddenError();
  const body = e.requestInfo().body || {};
  if (body.callback_query) { S.tgCallback(body.callback_query); return e.json(200, {}); } // кнопки меню поддержки
  const m = body.message;
  if (!m || !m.from || !m.chat || m.chat.type !== "private") return e.json(200, {});
  const tg = String(m.from.id), text = String(m.text || "");
  const mm = text.match(/^\/start\s+([A-Za-z0-9]{24})$/);
  const r = mm ? S.tgRow(mm[1]) : null;
  if (mm && !r) { S.tgSend(m.chat.id, "Ссылка для входа устарела. Нажми «Войти через Telegram» на сайте ещё раз."); return e.json(200, {}); }
  if (!r) { S.tgSupport(m); return e.json(200, {}); } // не вход — вопрос в поддержку (или команда админа)
  if (r.getString("user")) {
    const other = $app.findRecordsByFilter("users", "tg_id = {:t}", "", 1, 0, { t: tg });
    if (other.length && other[0].id !== r.getString("user")) { $app.delete(r); S.tgSend(m.chat.id, "Этот Telegram уже привязан к другому аккаунту на сайте."); return e.json(200, {}); }
  }
  r.set("tg", tg);
  $app.save(r);
  S.tgSend(m.chat.id, r.getString("user") ? "Готово: Telegram привязан. Вернись на сайт." : "Готово! Вернись на сайт — вход выполнен.");
  return e.json(200, {});
});

routerAdd("POST", "/api/sech/tg/check", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const r = S.tgRow(String(body.code || ""));
  if (!r) throw new NotFoundError("Ссылка устарела — начни вход заново.");
  const tg = r.getString("tg");
  if (!tg) return e.json(200, { wait: true });
  if (r.getString("user")) { // привязка к уже вошедшему
    if (!e.auth || e.auth.id !== r.getString("user")) throw new ForbiddenError();
    const u = $app.findRecordById("users", e.auth.id);
    u.set("tg_id", tg); $app.save(u); $app.delete(r);
    return e.json(200, { linked: true, me: S.me(u) });
  }
  let u = $app.findRecordsByFilter("users", "tg_id = {:t}", "", 1, 0, { t: tg })[0] || null;
  if (!u) {
    if (!r.getBool("consent") && body.consent !== true) return e.json(200, { need: "consent" }); // сайт попросит отметить согласие
    u = new Record($app.findCollectionByNameOrId("users"));
    u.setRandomPassword();
    u.set("tg_id", tg);
    u.set("consent_at", new Date().toISOString());
    u.set("consent_ver", S.CONSENT_VER);
    $app.save(u);
  }
  $app.delete(r);
  return $apis.recordAuthResponse(e, u, "telegram");
});

// ---------- оплата через ЮKassa: полный доступ ----------
// что открыто человеку: срок полного доступа, лимиты бесплатной части, включена ли оплата
routerAdd("GET", "/api/sech/access", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const u = e.auth && e.auth.collection().name === "users" ? $app.findRecordById("users", e.auth.id) : null;
  const out = S.accessOut(u);
  const day = String(e.request.url.query().get("day") || "");
  if (u && /^\d{4}-\d{2}-\d{2}$/.test(day)) out.today = { task: S.usageHit(u.id, day, "task", true), photo: S.usageHit(u.id, day, "photo", true) };
  return e.json(200, out);
});

// создать платёж: только вошедшим; ЮKassa вернёт адрес страницы оплаты
routerAdd("POST", "/api/sech/pay", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  if (S.payMode() === "off") throw new BadRequestError("Оплата пока не работает.");
  const body = e.requestInfo().body || {};
  const plan = S.PLANS[String(body.plan || "")];
  if (!plan) throw new BadRequestError("Нет такого тарифа.");
  const amount = S.priceOf(plan);
  const u = $app.findRecordById("users", e.auth.id);
  const email = String(body.email || u.email() || "").trim().toLowerCase();
  const receipt = ($os.getenv("YK_RECEIPT") || "") === "1";
  if (receipt && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new BadRequestError("Укажи почту — на неё придёт чек.");
  const row = new Record($app.findCollectionByNameOrId("payments"));
  row.set("user", u.id); row.set("plan", body.plan); row.set("amount", amount); row.set("status", "pending"); row.set("test", S.payMode() === "test");
  $app.save(row);
  const site = ($os.getenv("SITE_URL") || "https://sechenia.ru/").replace(/\/?$/, "/");
  const req = {
    amount: { value: amount.toFixed(2), currency: "RUB" }, capture: true,
    confirmation: { type: "redirect", return_url: site + "#paid=" + row.id },
    description: plan.receipt, metadata: { pay: row.id, plan: body.plan },
  };
  if (receipt) req.receipt = { customer: { email: email }, items: [{ description: plan.receipt, quantity: "1.00", amount: { value: amount.toFixed(2), currency: "RUB" }, vat_code: 1, payment_mode: "full_payment", payment_subject: "service" }] };
  let p;
  try { p = S.yk("POST", "/payments", req, row.id); }
  catch (err) { row.set("status", "canceled"); $app.save(row); throw err; }
  row.set("yk_id", p.id); $app.save(row);
  return e.json(200, { id: row.id, url: p.confirmation && p.confirmation.confirmation_url });
}, $apis.requireAuth("users"));

// после возврата с оплаты сайт спрашивает, чем кончилось (сервер сам перепроверяет у ЮKassa)
routerAdd("POST", "/api/sech/pay/check", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  let row;
  try { row = $app.findRecordById("payments", String(body.id || "")); } catch (err) { throw new NotFoundError("Платёж не найден."); }
  if (row.getString("user") !== e.auth.id) throw new NotFoundError("Платёж не найден.");
  if (row.getString("yk_id") && row.getString("status") === "pending") row = S.applyPayment(row);
  const u = $app.findRecordById("users", e.auth.id);
  return e.json(200, { status: row.getString("status"), plan: row.getString("plan"), amount: row.getFloat("amount"), access: S.accessOut(u) });
}, $apis.requireAuth("users"));

// уведомления ЮKassa: телу не верим — берём id и спрашиваем платёж у ЮKassa сами
routerAdd("POST", "/api/sech/yk/hook", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const id = body && body.object && String(body.object.id || "");
  if (!id || !/^[A-Za-z0-9-]{10,64}$/.test(id)) return e.json(200, {});
  const row = $app.findRecordsByFilter("payments", "yk_id = {:i}", "", 1, 0, { i: id })[0];
  if (!row) return e.json(200, {}); // чужой или неизвестный платёж
  S.applyPayment(row);
  return e.json(200, {});
});

// дневные лимиты бесплатной части: задача в практике (5) и разбор по фото (1); с полным доступом — без счёта
routerAdd("POST", "/api/sech/usage", (e) => {
  const S = require(`${__hooks}/lib/sech.js`);
  const body = e.requestInfo().body || {};
  const u = $app.findRecordById("users", e.auth.id), acc = S.accessOut(u);
  if (acc.full || acc.payments === "off") return e.json(200, { ok: true, full: acc.full });
  const kind = String(body.kind || ""), day = String(body.day || "");
  const before = S.usageHit(u.id, day, kind, true);
  if (before >= S.LIMITS[kind]) return e.json(200, { ok: false, n: before, limit: S.LIMITS[kind] });
  const n = S.usageHit(u.id, day, kind, false);
  return e.json(200, { ok: true, n: n, limit: S.LIMITS[kind] });
}, $apis.requireAuth("users"));

// ---------- анонимный счётчик шагов (без согласия: ни id, ни IP, ни адреса не сохраняются) ----------
// сайт шлёт название шага не чаще раза в день с устройства; сервер прибавляет 1 к счётчику «день по Москве + шаг».
// Смотреть: sqlite3 data.db "select * from sech_ev order by day desc, n desc"
routerAdd("POST", "/api/sech/ev", (e) => {
  const NAMES = ["open", "seo_open", "intro_done", "task_solved", "lesson_done", "signup", "paywall", "pw_topic", "pw_task", "pw_photo",
    "pw_exam", "pw_justify", "pw_redo", "pw_buy", "tarify_open", "buy_click", "checkout_start", "purchase"];
  const body = e.requestInfo().body || {};
  const name = String(body.e || "");
  if (NAMES.indexOf(name) < 0) return e.json(200, {});
  const day = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // Москва, UTC+3
  $app.db().newQuery("INSERT INTO sech_ev (day, name, n) VALUES ({:d}, {:n}, 1) ON CONFLICT(day, name) DO UPDATE SET n = n + 1")
    .bind({ d: day, n: name }).execute();
  return e.json(200, {});
});
