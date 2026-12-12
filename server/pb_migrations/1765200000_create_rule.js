/// <reference path="../pb_data/types.d.ts" />
// Правило дальше заменяет onBootstrap в main.pb.js (секрет OAUTH_GATE) — этот вариант не пускал Google: PocketBase кладёт в запрос пароль.
// Первый вход через Google PocketBase оформляет как создание записи users с данными createData от сайта.
// Пускаем только такое создание: согласие на обработку данных есть, пароля в запросе нет
// (а без пароля запись с паролем не создать — значит, прямой регистрации через API в обход сайта нет).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.createRule = '@request.body.consent_ver = "2026-12" && @request.body.password:isset = false';
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.createRule = "";
  app.save(users);
});
