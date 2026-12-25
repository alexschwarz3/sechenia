/// <reference path="../pb_data/types.d.ts" />
// Напоминания в Telegram (по умолчанию выключены): час по Москве, когда напоминать, и учёт отправок.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new NumberField({ name: "remind_at", onlyInt: true, min: 0, max: 23 })); // 0 — выкл; 17 | 19 | 21
  users.fields.add(new TextField({ name: "remind_last", max: 10 }));   // день (МСК) последнего напоминания
  users.fields.add(new TextField({ name: "remind_skip", max: 10 }));   // «Не сегодня» — день
  users.fields.add(new NumberField({ name: "remind_ignored", onlyInt: true, min: 0 })); // напоминаний подряд без занятий
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  for (const n of ["remind_at", "remind_last", "remind_skip", "remind_ignored"]) { const f = users.fields.getByName(n); if (f) users.fields.removeById(f.id); }
  app.save(users);
});
