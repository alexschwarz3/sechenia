// Быстрая проверка решателя (пара секунд): случайные задачи с фиксированным seed + бывшие тупики.
// Запуск: node tests/solver.test.js   (большой прогон: node tests/solver.stress.js 1000)
const C=require('../js/core.js'),{run,checkTask}=require('./solver.stress.js');
let fails=0;
const t0=Date.now();
const r=run(25,12345,{quiet:true});
for(const [k,v] of r.problems){fails+=v.length;console.log('  ✗',k,v.length,v[0].solid,'ур.'+v[0].lv,JSON.stringify(v[0].given));}
// уровни различаются: средняя задача длиннее лёгкой, сложная — длиннее средней (у тетраэдра средняя — смесь)
for(const solid of Object.keys(C.SOLIDS)){
  const avg=lv=>{const s=r.stats.find(x=>x.solid===solid&&x.lv===lv).steps;return s.reduce((a,b)=>a+b,0)/s.length;};
  if(!(avg(0)<avg(2)))fails++,console.log('  ✗',solid,'сложная не сложнее лёгкой');
}
// тупики, найденные стресс-тестом: прямая сечения почти параллельна ребру, след далеко
const E=(S,a,b,t,n)=>C.edgeGiven(S,a,b,t,n);
const T=C.SOLIDS.tetra,P=C.SOLIDS.prism;
for(const [S,g] of [
  [T,[E(T,'A','B',[1,4],'K'),E(T,'B','S',[2,3],'L'),E(T,'C','S',[3,4],'M')]],
  [P,[E(P,'A','B',[1,4],'K'),E(P,'A1','B1',[1,3],'L'),E(P,'C','C1',[1,4],'M')]],
]){const x=checkTask(S,g,{allowVertex:true});if(x.bad.length)fails++,console.log('  ✗',S.key,x.bad.join('; '));}
console.log(fails?`\nОшибок: ${fails}`:`Решатель в порядке: ${r.total} случайных задач + 2 старых тупика, ${Date.now()-t0} мс`);
process.exit(fails?1:0);
