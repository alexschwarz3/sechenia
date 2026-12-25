// node tests/sync.test.js — слияние прогресса двух устройств (js/sync.js): ничего не теряется,
// удалённое не воскресает, сброс курса доходит до другого устройства, порядок слияния не важен.
const SYNC = require('../js/sync.js');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const J = JSON.stringify, P = JSON.parse;
const snap = (k, t = {}, extra = {}) => ({ v: 1, k, t, del: {}, resetAt: 0, ...extra });

// два устройства прошли разные уроки и решали задачи в разные дни
const A = snap({
  'sech-prog2': J({ 'Урок 1': { done: true, box: 2, due: 100 }, 'Урок 2': { done: true } }),
  'sech-days': J({ '2026-12-10': { n: 3, met: 1 }, '2026-12-11': { n: 1 } }),
  'sech-badges': J({ first: '2026-12-10' }),
  'sech-drill': J({ 'Треугольник': 4, 'Подобие': 1 }),
  'sech-solved': '7', 'sech-test-done': '1', 'sech-goal': '3',
  'sech-album': J({ tri: { at: 5 } }),
  'sech-guess': J({ n: 4, ok: 2, keys: { tri: 1 } }),
  'sech-bank-done': J(['a', 'b']),
  'sech-redo': J([{ id: 'r1', box: 0, due: 10, at: 1 }]),
  'sech-mine': J([{ id: 'm1', at: 1, done: false, photo: 'data:x' }]),
}, { 'sech-goal': 50 });
const B = snap({
  'sech-prog2': J({ 'Урок 1': { done: true, box: 1, due: 50 }, 'Урок 3': { tested: true } }),
  'sech-days': J({ '2026-12-11': { n: 4, met: 1 }, '2026-12-12': { n: 2 } }),
  'sech-badges': J({ first: '2026-12-11', streak3: '2026-12-12' }),
  'sech-drill': J({ 'Треугольник': 2, 'Окружность': 3 }),
  'sech-solved': '5', 'sech-goal': '5',
  'sech-album': J({ tri: { at: 9 }, hex: { at: 7 } }),
  'sech-guess': J({ n: 6, ok: 1, keys: { hex: 1 } }),
  'sech-bank-done': J(['b', 'c']),
  'sech-redo': J([{ id: 'r1', box: 1, due: 20, at: 1 }, { id: 'r2', box: 0, due: 5, at: 3 }]),
  'sech-mine': J([{ id: 'm1', at: 2, done: true, photo: null }]),
}, { 'sech-goal': 90 });

const C = SYNC.merge(A, B), k = C.k;
const prog = P(k['sech-prog2']);
ok(prog['Урок 1'].box === 2 && prog['Урок 1'].due === 100 && prog['Урок 2'].done && prog['Урок 3'].tested, 'уроки объединились, повторение — по старшей коробке');
const days = P(k['sech-days']);
ok(days['2026-12-10'].met && days['2026-12-11'].n === 4 && days['2026-12-11'].met && days['2026-12-12'].n === 2, 'дни объединились — серия не рвётся');
const badges = P(k['sech-badges']);
ok(badges.first === '2026-12-10' && badges.streak3, 'достижения объединились, дата — самая ранняя');
ok(k['sech-solved'] === '7' && k['sech-test-done'] === '1', 'число — большее, флаг — если хоть где-то');
ok(P(k['sech-drill'])['Треугольник'] === 4 && P(k['sech-drill'])['Подобие'] === 1 && P(k['sech-drill'])['Окружность'] === 3, 'счётчики практики — большее по каждой теме');
ok(k['sech-goal'] === '5', 'цель дня — поменянная позже');
ok(P(k['sech-album']).tri.at === 5 && P(k['sech-album']).hex, 'альбом объединился');
const g = P(k['sech-guess']);
ok(g.n === 6 && g.ok === 2 && g.keys.tri && g.keys.hex, '«угадай форму» объединилось');
ok(J(P(k['sech-bank-done']).sort()) === J(['a', 'b', 'c']), 'решённые задачи банка объединились');
const redo = P(k['sech-redo']);
ok(redo.length === 2 && redo.find((x) => x.id === 'r1').box === 1, 'ошибки на повтор: по id, более продвинутая');
const mine = P(k['sech-mine']);
ok(mine.length === 1 && mine[0].done && mine[0].photo === 'data:x', '«Мои задачи»: решена, картинка не потерялась');
ok(SYNC.same(SYNC.merge(A, B), SYNC.merge(B, A)), 'порядок слияния не важен');
ok(SYNC.same(SYNC.merge(C, A), C) && SYNC.same(SYNC.merge(C, C), C), 'повторное слияние ничего не меняет');
ok(SYNC.same(SYNC.merge(A, null), SYNC.norm(A)), 'пустой сервер — берётся устройство');

// удалённая на одном устройстве задача не возвращается с другого
const B2 = { ...B, k: { ...B.k, 'sech-mine': '[]' }, del: { 'sech-mine': { m1: 100 } } };
ok(P(SYNC.merge(A, B2).k['sech-mine']).length === 0, 'удалённая «моя задача» не воскресает');

// сброс курса на B: на A пропадает всё старое, но остаётся то, что сделано после сброса
const R = snap({ 'sech-goal': '5' }, { 'sech-goal': 90 }, { resetAt: 200 });
const A2 = { ...A, t: { ...A.t, 'sech-solved': 300 } };
const M = SYNC.merge(A2, R);
ok(!M.k['sech-prog2'] && !M.k['sech-days'] && !M.k['sech-test-done'], 'сброс курса дошёл до другого устройства');
ok(M.k['sech-solved'] === '7', 'сделанное после сброса осталось');
ok(M.k['sech-album'], 'альбом сбросом курса не стирается');

// чужие ключи и мусор отбрасываются
const X = SYNC.merge(snap({ 'evil': 'x', 'sech-solved': 3 }), null);
ok(!('evil' in X.k) && !('sech-solved' in X.k), 'лишнее и не-строки не попадают в снимок');

// localStorage: наблюдение за изменениями, удаление из списка, запись с сервера при запуске
class Store { constructor() { this.m = {}; } getItem(k) { return k in this.m ? this.m[k] : null; } setItem(k, v) { this.m[k] = String(v); } removeItem(k) { delete this.m[k]; } }
const ls = new Store(); let changed = [];
ls.setItem('sech-mine', J([{ id: 'a', at: 1 }, { id: 'b', at: 2 }]));
SYNC.watch(ls, (key) => changed.push(key));
ls.setItem('sech-mine', J([{ id: 'b', at: 2 }]));
ls.setItem('sech-visited', '1'); ls.setItem('sech-visited', '1');
ls.setItem('sech-cfg', '{}');
const L = SYNC.local();
ok(L.del['sech-mine'] && L.del['sech-mine'].a, 'удаление из «Моих задач» замечено');
ok(J(changed) === J(['sech-mine', 'sech-visited']), 'замечены только изменения синхронизируемого: ' + J(changed));
ok(L.t['sech-visited'] > 0 && !L.k['sech-cfg'], 'время изменения записано; настройки устройства не уходят');
ls.removeItem('sech-solved');
ok(SYNC.local().resetAt > 0, 'сброс курса записан');
SYNC.stash(SYNC.merge(SYNC.local(), { ...B, t: { ...B.t, 'sech-solved': Date.now() + 1000 } })); // решено на другом устройстве уже после сброса
ok(SYNC.boot(ls) && ls.getItem('sech-solved') === '5' && !ls.getItem('sech-sync-inbox'), 'при запуске версия с сервера ложится в localStorage');
changed = []; SYNC.apply(SYNC.local());
ok(!changed.length, 'запись с сервера не считается изменением');

console.log(fail ? `${fail} FAIL` : 'sync: всё ок');
process.exit(fail ? 1 : 0);
