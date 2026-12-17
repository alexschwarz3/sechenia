/// <reference path="../pb_data/types.d.ts" />
// Оплата через ЮKassa: полный доступ до даты (users.access_until), платежи и дневные счётчики бесплатной части.
// Пишет только сервер (правила null): сайт работает через маршруты /api/sech/pay*, /api/sech/access, /api/sech/usage.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new DateField({ name: "access_until" }));     // полный доступ до этого момента (UTC)
  users.fields.add(new TextField({ name: "access_plan", max: 10 })); // последний оплаченный тариф: month | exam
  app.save(users);

  const pay = new Collection({ type: "base", name: "payments" });
  // при удалении аккаунта платёж остаётся (учёт денег), ссылка на человека просто обнуляется
  pay.fields.add(new RelationField({ name: "user", collectionId: users.id, required: false, maxSelect: 1, cascadeDelete: false }));
  pay.fields.add(new TextField({ name: "plan", required: true, max: 10 }));
  pay.fields.add(new NumberField({ name: "amount", min: 0 }));            // рубли
  pay.fields.add(new TextField({ name: "yk_id", max: 64 }));              // id платежа в ЮKassa
  pay.fields.add(new TextField({ name: "status", max: 20 }));             // pending | succeeded | canceled
  pay.fields.add(new BoolField({ name: "applied" }));                     // доступ уже выдан — повтор вебхука ничего не меняет
  pay.fields.add(new BoolField({ name: "test" }));                        // платёж тестового магазина
  pay.fields.add(new DateField({ name: "until_before" }));
  pay.fields.add(new DateField({ name: "until_after" }));
  pay.fields.add(new DateField({ name: "paid_at" }));
  pay.fields.add(new AutodateField({ name: "created", onCreate: true }));
  app.save(pay);
  pay.indexes = ["CREATE UNIQUE INDEX idx_pay_yk ON payments (yk_id) WHERE yk_id != ''", "CREATE INDEX idx_pay_user ON payments (user)"];
  app.save(pay);

  const usage = new Collection({ type: "base", name: "usage" });
  usage.fields.add(new RelationField({ name: "user", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true }));
  usage.fields.add(new TextField({ name: "day", required: true, max: 10 }));  // день по часам человека: 2026-12-17
  usage.fields.add(new TextField({ name: "kind", required: true, max: 10 })); // task | photo
  usage.fields.add(new NumberField({ name: "n", onlyInt: true, min: 0 }));
  app.save(usage);
  usage.indexes = ["CREATE UNIQUE INDEX idx_usage ON usage (user, day, kind)"];
  app.save(usage);
}, (app) => {
  for (const n of ["usage", "payments"]) { try { app.delete(app.findCollectionByNameOrId(n)); } catch (e) {} }
});
