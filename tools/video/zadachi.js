// Задачи из роликов: sechenia.ru/<номер ролика> сразу открывает фигуру из ролика. node tools/video/zadachi.js
// Новый ролик про сечение — добавить строку сюда, запустить, выложить. Точки должны совпадать с роликом (engine/vNN.js).
// g — условие как в givenOf (js/core.js), sides — сколько сторон должно получиться (проверка решателем);
// to — вместо задачи раздел сайта (ролик не про сечение).
const fs=require('fs'),path=require('path'),C=require('../../js/core.js'),{solve}=require('../seo/solve.js');
const ROOT=path.join(__dirname,'..','..');
const base={s:'cube',g:[['A','A1',[1,2],'K'],['B','B1',[1,5],'L'],['C','C1',[1,2],'M']],sides:4};
const V={
  23:{...base,t:'Проверь сечение за 3 секунды'},
  26:{...base,t:'Потерянная сторона'},
  27:{s:'cube',g:[['A','A1',[1,3],'K'],['B','B1',[1,2],'L'],['C','C1',[5,6],'M']],sides:4,t:'Где четвёртая точка?'},
  28:{s:'cube',g:[['A','A1',[1,2],'K'],['B','B1',[1,5],'L'],{f:'BCC1B1',u:.5,v:.35,n:'M'}],sides:4,t:'Три точки = треугольник?'},
  29:{...base,t:'Найди ошибку за 3 секунды'},
  30:{...base,t:'Пунктир или сплошная?'},
  33:{s:'prism',g:[['B','A',[3,4],'K'],['B','C',[3,5],'L'],['B1','A1',[2,5],'M']],sides:4,t:'Призма: где ошибка?'},
  34:{s:'pyr4',g:[['A','B',[11,20],'K'],['A','D',[11,20],'L'],['S','C',[2,7],'M']],sides:5,t:'Пятиугольник в пирамиде'},
  39:{s:'cube',g:[['A1','B1',[9,20],'K'],['D1','C1',[29,40],'L'],{par:'line',pts:['A','A1']}],sides:4,t:'Плоскость параллельна ребру'},
  40:{s:'prism',g:[['A','B',[21,50],'K'],['B','B1',[2,5],'L'],['C','C1',[4,5],'M']],sides:4,t:'Какая линия лишняя?'},
  41:{s:'tetra',g:[['A','S',[11,20],'K'],['B','S',[1,3],'L'],['B','C',[1,3],'M']],sides:4,t:'Ошибка в тетраэдре'},
};
for(const [n,t] of Object.entries({24:'Эта точка — обман',31:'Тут 90 градусов?',32:'Диагональ куба за 3 секунды',35:'Угол с плоскостью',36:'Три пирамиды в кубе',37:'Ребро вдвое больше. А объём?',38:'Муравей на кубе',42:'Это квадрат?',43:'Муравей и тоннель',44:'Почему табуретка не качается?'}))V[n]={to:'#stereometria',t};
V[45]={to:'#planimetria',t:'Есть такой треугольник?'};
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let bad=0;
for(const [n,v] of Object.entries(V)){
  const S=!v.to&&C.SOLIDS[v.s],r=v.to?null:solve(S,v.g.map(x=>C.givenOf(S,x)));
  if(!v.to)if(!r||r.n!==v.sides){console.log(n,'ОШИБКА: решатель даёт',r&&r.n,'сторон, в ролике',v.sides);bad++;continue;}
  const hash=v.to||'#task='+Buffer.from(JSON.stringify({s:v.s,g:v.g,t:v.t}),'utf8').toString('base64url');
  const url=`/?utm_source=tiktok&utm_medium=social&utm_campaign=rolik-${n}${hash}`,h=esc(url);
  fs.mkdirSync(path.join(ROOT,n),{recursive:true});
  fs.writeFileSync(path.join(ROOT,n,'index.html'),`<!doctype html>
<html lang="ru"><head><meta charset="utf-8">
<meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width">
<title>${esc(v.t)} — sechenia.ru</title>
<meta property="og:title" content="${esc(v.t)}">
<meta property="og:description" content="${v.to?'Углы, объёмы и сечения: короткие уроки и задачи.':'Фигура из ролика: крути, смотри построение по шагам и решай сам.'}">
<link rel="canonical" href="https://sechenia.ru/">
<meta http-equiv="refresh" content="0;url=${h}">
<script>location.replace(${JSON.stringify(url)});</script>
</head><body><a href="${h}">Открыть задачу из ролика</a></body></html>
`);
  console.log(n,v.t,'—',r?r.sectionName+', шагов '+r.steps.length:v.to);
}
process.exit(bad?1:0);
