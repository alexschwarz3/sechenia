/// <reference path="../pb_data/types.d.ts" />
// Схема базы тренажёра. Все таблицы, кроме users, закрыты правилами (null = только сервер):
// сайт работает с ними через маршруты /api/sech/* в pb_hooks/main.pb.js — там проверки и подсчёт.
// Храним минимум: почта (для входа), имя (по желанию), дата согласия, прогресс, классы и итоги заданий.
migrate((app) => {
  // поля добавляются по одному: массив полей в конструкторе Collection PocketBase 0.40 молча пропускает
  const make = (name, fields, indexes) => {
    const c = new Collection({ type: "base", name: name });
    for (const f of fields) c.fields.add(f);
    app.save(c);
    c.indexes = indexes;
    app.save(c);
    return c;
  };

  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new TextField({ name: "name", max: 60 }));
  users.fields.add(new DateField({ name: "consent_at" }));
  users.fields.add(new TextField({ name: "consent_ver", max: 20 }));
  // вход без пароля: код на почту или Яндекс/VK. Пароль у записи есть только случайный — им никто не входит.
  users.passwordAuth.enabled = false;
  users.otp.enabled = true;
  users.otp.length = 6;
  users.otp.duration = 600;
  users.authToken.duration = 60 * 60 * 24 * 90; // 90 дней: школьник не должен входить заново каждую неделю
  users.listRule = null;
  users.viewRule = "id = @request.auth.id";
  users.createRule = ""; // создание — только через вход (хук пускает лишь OAuth2 и OTP-регистрацию)
  users.updateRule = null;
  users.deleteRule = null;
  app.save(users);

  make("progress", [
    new RelationField({ name: "user", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true }),
    new JSONField({ name: "data", maxSize: 6 * 1024 * 1024 }),
    new NumberField({ name: "rev", onlyInt: true, min: 0 }),
    new AutodateField({ name: "updated", onCreate: true, onUpdate: true }),
  ], ["CREATE UNIQUE INDEX idx_progress_user ON progress (user)"]);

  const classes = make("classes", [
    new TextField({ name: "name", required: true, max: 60 }),
    new TextField({ name: "code", required: true, min: 6, max: 6 }),
    new RelationField({ name: "teacher", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true }),
    new AutodateField({ name: "created", onCreate: true }),
  ], ["CREATE UNIQUE INDEX idx_classes_code ON classes (code)", "CREATE INDEX idx_classes_teacher ON classes (teacher)"]);

  make("members", [
    new RelationField({ name: "class", collectionId: classes.id, required: true, maxSelect: 1, cascadeDelete: true }),
    new RelationField({ name: "user", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true }),
    new TextField({ name: "name", required: true, max: 40 }),
    new AutodateField({ name: "created", onCreate: true }),
  ], ["CREATE UNIQUE INDEX idx_members ON members (class, user)", "CREATE INDEX idx_members_user ON members (user)"]);

  const assignments = make("assignments", [
    new RelationField({ name: "class", collectionId: classes.id, required: true, maxSelect: 1, cascadeDelete: true }),
    new TextField({ name: "title", max: 80 }),
    new TextField({ name: "set", required: true, max: 4000 }), // код набора, как в ссылке #hw= (js/homework.js)
    new NumberField({ name: "n", onlyInt: true, min: 1, max: 10 }),
    new AutodateField({ name: "created", onCreate: true }),
  ], ["CREATE INDEX idx_assign_class ON assignments (class)"]);

  // одна строка = один ученик × одна задача задания. Пишет только сервер.
  make("attempts", [
    new RelationField({ name: "assignment", collectionId: assignments.id, required: true, maxSelect: 1, cascadeDelete: true }),
    new RelationField({ name: "user", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true }),
    new NumberField({ name: "task", onlyInt: true, min: 0, max: 9 }),
    new NumberField({ name: "status", onlyInt: true, min: 0, max: 2 }), // 0 не решена · 1 решена · 2 смотрел ответ
    new TextField({ name: "mode", max: 5 }),
    new NumberField({ name: "sec", onlyInt: true, min: 0 }),
    new NumberField({ name: "err", onlyInt: true, min: 0 }),
    new NumberField({ name: "hints", onlyInt: true, min: 0 }),
    new NumberField({ name: "steps", onlyInt: true, min: 0 }),
    new NumberField({ name: "auto", onlyInt: true, min: 0 }),
    new JSONField({ name: "acts", maxSize: 64 * 1024 }), // построение — сервер повторил его и проверил
    new DateField({ name: "started" }),
    new DateField({ name: "finished" }),
  ], ["CREATE UNIQUE INDEX idx_attempt ON attempts (assignment, user, task)", "CREATE INDEX idx_attempt_user ON attempts (user)"]);
}, (app) => {
  for (const n of ["attempts", "assignments", "members", "classes", "progress"]) {
    try { app.delete(app.findCollectionByNameOrId(n)); } catch (e) {}
  }
});
