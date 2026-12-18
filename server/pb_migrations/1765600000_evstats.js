/// <reference path="../pb_data/types.d.ts" />
// Анонимный счётчик шагов (без согласия, потому что о человеке ничего нет): день по Москве, название шага, сколько раз.
// Ни id, ни IP, ни адреса — только «сегодня 7 устройств дошли до экрана оплаты». Обычная таблица, не коллекция: через API её не видно.
migrate((app) => {
  app.db().newQuery("CREATE TABLE IF NOT EXISTS sech_ev (day TEXT NOT NULL, name TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, name))").execute();
}, (app) => {
  app.db().newQuery("DROP TABLE IF EXISTS sech_ev").execute();
});
