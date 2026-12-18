// Список уроков по темам для сервера (статистика в боте): node server/make-course.js → server/pb_hooks/lib/course.json
// Запускается в deploy.sh перед выкладкой, чтобы список не отставал от js/lessons.js.
const fs = require('fs'), path = require('path');
const { LESSONS, LEVELS } = require('../js/lessons.js');
const app = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
const block = (name) => app.slice(app.indexOf('const ' + name + '=['), app.indexOf('];', app.indexOf('const ' + name + '=[')));
const out = {
  topics: LEVELS.map((l) => l.title),
  lessons: LESSONS.map((l) => [l.title, l.level]),
  album: [...block('ALBUM').matchAll(/k:'([^']+)'/g)].map((m) => m[1]),
  badges: [...block('BADGES').matchAll(/id:'([^']+)'/g)].map((m) => m[1]),
};
fs.writeFileSync(path.join(__dirname, 'pb_hooks/lib/course.json'), JSON.stringify(out));
console.log('course.json:', out.lessons.length, 'уроков,', out.topics.length, 'тем,', out.album.length, 'форм,', out.badges.length, 'достижений');
