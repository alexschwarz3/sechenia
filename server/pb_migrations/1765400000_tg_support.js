/// <reference path="../pb_data/types.d.ts" />
// Поддержка через бота: вопросы людей бот пересылает админу, ответ админа (reply) уходит обратно человеку.
// kind = "admin" — чат админа (одна строка); kind = "map" — какое сообщение у админа от какого человека.
// Пишет только сервер (правила null).
migrate((app) => {
  const c = new Collection({ type: "base", name: "tg_support" });
  c.fields.add(new TextField({ name: "kind", required: true, max: 10 }));
  c.fields.add(new TextField({ name: "chat", required: true, max: 32 }));   // чат человека (map) или админа (admin)
  c.fields.add(new NumberField({ name: "admin_msg", onlyInt: true }));      // id сообщения в чате админа (map)
  c.fields.add(new AutodateField({ name: "created", onCreate: true }));
  app.save(c);
  c.indexes = ["CREATE INDEX idx_tgsup ON tg_support (kind, admin_msg)"];
  app.save(c);
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("tg_support")); } catch (e) {}
});
