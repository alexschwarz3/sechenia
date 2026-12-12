/// <reference path="../pb_data/types.d.ts" />
// Способы входа: почта (код), логин и пароль, Telegram, Google. Один аккаунт — несколько способов.
// Почта теперь необязательна (аккаунт по логину или через Telegram), логин — уникальный, пароль хранится только хешем (bcrypt PocketBase).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.getByName("email").required = false;
  users.fields.add(new TextField({ name: "username", max: 30, pattern: "^[a-z0-9][a-z0-9_.-]{2,29}$" }));
  users.fields.add(new BoolField({ name: "has_pw" }));       // пароль задан самим человеком (иначе в записи только случайный)
  users.fields.add(new TextField({ name: "tg_id", max: 20 })); // id в Telegram — только число, без имени и фото
  app.save(users);
  users.indexes = users.indexes.concat([
    "CREATE UNIQUE INDEX idx_users_username ON users (username) WHERE username != ''",
    "CREATE UNIQUE INDEX idx_users_tg ON users (tg_id) WHERE tg_id != ''",
  ]);
  users.passwordAuth.enabled = true;
  users.passwordAuth.identityFields = ["username", "email"];
  users.authAlert.enabled = false; // письма «вход с нового места» не шлём: бережём лимит почты
  users.oauth2.mappedFields.name = "";
  users.oauth2.mappedFields.avatarURL = ""; // имя и фото из Google не сохраняем
  app.save(users);

  // вход через бота: сайт получает одноразовый код, человек жмёт «Старт» в боте, сайт ждёт подтверждения
  const tg = new Collection({ type: "base", name: "tglogin" });
  tg.fields.add(new TextField({ name: "code", required: true, min: 24, max: 24 }));
  tg.fields.add(new RelationField({ name: "user", collectionId: users.id, maxSelect: 1, cascadeDelete: true })); // привязка к уже вошедшему
  tg.fields.add(new TextField({ name: "tg", max: 20 }));
  tg.fields.add(new BoolField({ name: "consent" }));
  tg.fields.add(new AutodateField({ name: "created", onCreate: true }));
  app.save(tg);
  tg.indexes = ["CREATE UNIQUE INDEX idx_tglogin_code ON tglogin (code)"];
  app.save(tg);
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("tglogin")); } catch (e) {}
});
