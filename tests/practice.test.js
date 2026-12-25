// «Практика» по темам: у каждого пути есть задачи, каждый вид собирается, у числа есть ответ и решение, виды не повторяются подряд.
const fs=require('fs'),vm=require('vm'),L=require('../js/lessons.js');for(const f of ['plan1','plan2','plan3'])require('../js/'+f+'.js');
const {CALC}=require('../js/calc.js'),c={LEVELS:L.LEVELS,LESSONS:L.LESSONS,QUIZ:L.QUIZ};vm.createContext(c);
for(const f of ['courses','practice'])vm.runInContext(fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8'),c);
const {COURSES:C,PRACTICE:P}=vm.runInContext('({COURSES,PRACTICE})',c);let bad=0,n=0;const fail=m=>{if(bad++<30)console.log('✗',m);};
const NONE=['Как устроена геометрия на ОГЭ','Перпендикулярность, углы, расстояния','Задание 14 ЕГЭ'];
for(const t of C.TRACKS){const lv=P.levels(t);if(!lv.length)fail('нет задач: '+t.title);
  t.L.forEach(k=>{if(!P.has(k)&&!NONE.includes(L.LEVELS[k].title)&&!(t.id==='g10'&&k<7))fail('тема без задач: '+L.LEVELS[k].title);});
  let prev='';for(let i=0;i<200;i++){const x=P.pick(lv),id=x.level+JSON.stringify([x.calc,x.kinds,x.text]);if(id===prev)fail('подряд одно и то же: '+t.title);prev=id;}}
L.LEVELS.forEach((v,k)=>P.kinds(k).forEach(x=>{for(let i=0;i<25;i++){n++;if(x.type==='choice'){if(!x.options[x.correct])fail(v.title+': нет верного ответа');continue;}
  const g=CALC.make([].concat(x.calc)[0],Math.random,x.kinds);if(!g){fail(v.title+': не собралась '+x.calc);continue;}
  if(g.options){if(!g.options[g.correct])fail(v.title+': нет верного варианта '+x.calc);continue;}
  if(!isFinite(g.value)||!g.q)fail(v.title+': нет условия или ответа '+x.calc);if(!g.sol||!g.sol.length)fail(v.title+': нет решения '+x.calc);}}));
console.log(bad?'ошибок: '+bad:'Практика в порядке: '+n+' задач');process.exit(bad?1:0);
