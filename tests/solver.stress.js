// Стресс-тест решателя: тысячи случайных задач makeTask / makeSkillTask для каждой фигуры и уровня.
// Для каждой: задача решается до конца, сечение совпадает с честным пересечением плоскости и фигуры
// (считается отдельно, обрезкой граней плоскостью), нет вырожденных случаев, шагов разумно.
// Запуск: node tests/solver.stress.js [задач_на_ячейку=300] [seed=1]
// Быстрый вариант с фиксированным seed входит в постоянный набор: node tests/solver.test.js
const C=require('../js/core.js');

const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(...a);

function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}

// честное сечение: каждую грань режем плоскостью, берём концы отрезков
function honestSection(S,plane){
  const pts=[],push=p=>{if(!pts.some(q=>len(sub(p,q))<1e-6))pts.push(p);};
  for(const f of S.faces){
    const m=f.pts.length,ds=f.pts.map(p=>dot(plane.n,p)-plane.d);
    for(let i=0;i<m;i++){const a=f.pts[i],b=f.pts[(i+1)%m],da=ds[i],db=ds[(i+1)%m];
      if(Math.abs(da)<1e-9)push(a);
      if((da>1e-9&&db<-1e-9)||(da<-1e-9&&db>1e-9)){const t=da/(da-db);push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]);}
    }
  }
  return pts;
}
function polyArea(T){let c=[0,0,0];for(let i=0;i<T.length;i++){const v=cross(T[i],T[(i+1)%T.length]);c=[c[0]+v[0],c[1]+v[1],c[2]+v[2]];}return len(c)/2;}

// проверки одной задачи; возвращает список проблем (пустой — всё хорошо)
function checkTask(S,given,opts={}){
  const bad=[],st=C.newState(S,given);
  if(!st)return ['newState вернул null для выданной задачи'];
  const T=st.truth,n=T.length;
  // 1. честное сечение
  const H=honestSection(S,st.plane);
  if(H.length!==n||H.some(h=>!T.some(t=>len(sub(h,t))<1e-5)))bad.push(`сечение не совпадает с честным: ${n} против ${H.length} вершин`);
  // 2. многоугольник выпуклый и обходится по порядку
  for(let i=0;i<n;i++){const a=T[i],b=T[(i+1)%n],c=T[(i+2)%n];
    if(dot(cross(sub(b,a),sub(c,b)),st.plane.n)<=1e-9){bad.push('вершины сечения не по порядку или три на одной прямой');break;}}
  // 3. вырожденности
  const gp=st.points.filter(q=>q.kind==='given').map(q=>q.p);
  for(let i=0;i<gp.length;i++)for(let j=i+1;j<gp.length;j++)if(len(sub(gp[i],gp[j]))<0.15)bad.push('данные точки почти совпадают');
  let minSide=Infinity;for(let i=0;i<n;i++)minSide=Math.min(minSide,len(sub(T[i],T[(i+1)%n])));
  if(minSide<0.12)bad.push(`сторона сечения слишком короткая (${minSide.toFixed(3)})`);
  const onPl=p=>Math.abs(dot(st.plane.n,p)-st.plane.d)<1e-6;
  const vOn=Object.keys(S.V).filter(k=>onPl(S.V[k]));
  if(S.edges.some(e=>onPl(S.V[e.a])&&onPl(S.V[e.b])))bad.push('плоскость проходит через ребро');
  else if(vOn.length&&!opts.allowVertex)bad.push('плоскость проходит через вершину '+vOn.join(','));
  if(polyArea(T)<0.05)bad.push('сечение почти нулевой площади');
  // 4. решатель доходит до конца; каждый шаг проходит; найденные вершины — на самих рёбрах
  let steps=0,ok=false,msg='';
  for(;steps<60;steps++){
    const a=C.nextAction(st);
    if(!a){msg='решатель не знает, что делать';break;}
    if(a.type==='done'){ok=true;break;}
    const r=C.runAction(st,a);if(!r.ok){msg='шаг решателя отклонён: '+r.msg;break;}
  }
  if(!ok)bad.push(msg||'решатель не закончил за 60 шагов');
  else{
    if(steps>(opts.maxSteps||25))bad.push(`слишком много шагов: ${steps}`);
    if(!C.isSolved(st))bad.push('done, но сечение не построено');
    const sel=T.map(t=>C.findPoint(st,t));
    const r=C.checkSelection(st,sel);if(!r.ok)bad.push('проверка не принимает верный ответ: '+r.msg);
    // ответ без одной вершины не принимается
    if(n>3&&C.checkSelection(st,sel.slice(1)).ok)bad.push('проверка принимает неполный ответ');
  }
  return {bad,steps:ok?steps:-1,n};
}

function key(g){return JSON.stringify(g);}
const LEVELS=[0,1,2];
function run(N,seed,{quiet}={}){
  const rnd=rng(seed),problems=new Map(),stats=[];
  let total=0,nul=0;
  for(const solid of Object.keys(C.SOLIDS))for(const lv of LEVELS){
    const S=C.SOLIDS[solid],st={solid,lv,steps:[],sizes:{},lvHit:0};
    for(let k=0;k<N;k++){
      const given=C.makeTask(solid,lv,rnd);total++;
      if(!given){nul++;(problems.get('makeTask вернул null')||problems.set('makeTask вернул null',[]).get('makeTask вернул null')).push({solid,lv});continue;}
      const r=checkTask(S,given);
      for(const b of (r.bad||[r])){const kk=b.replace(/\(.*\)|: \d+.*$/,'');if(!problems.has(kk))problems.set(kk,[]);problems.get(kk).push({solid,lv,given,b});}
      if(r.steps>=0){st.steps.push(r.steps);st.sizes[r.n]=(st.sizes[r.n]||0)+1;
        const p=C.solveProfile(S,given);if(p&&C.levelOf(p,solid)===lv)st.lvHit++;}
    }
    stats.push(st);
  }
  if(!quiet){
    console.log('фигура  ур.  шаги(мин/сред/макс)  попадание в уровень  размеры сечений');
    for(const s of stats){const a=s.steps;if(!a.length){console.log(s.solid,s.lv,'нет решённых');continue;}
      console.log(`${s.solid.padEnd(6)}  ${s.lv}    ${Math.min(...a)}/${(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1)}/${Math.max(...a)}`.padEnd(32)+`${(100*s.lvHit/N).toFixed(0)}%`.padEnd(21)+JSON.stringify(s.sizes));}
    console.log(`\nВсего задач: ${total}`);
    for(const [k,v] of problems){console.log(`\n✗ ${k}: ${v.length}`);for(const x of v.slice(0,3))console.log('   ',x.solid,'ур.'+x.lv,x.b||'',x.given?JSON.stringify(x.given.map(g=>[C.SOLIDS[x.solid].edges[g.edge].a+C.SOLIDS[x.solid].edges[g.edge].b,g.t.join('/')])):'');}
  }
  return {problems,stats,total};
}
module.exports={run,checkTask,honestSection,rng};
if(require.main===module){
  const N=+process.argv[2]||300,seed=+process.argv[3]||1;
  const r=run(N,seed);process.exit(r.problems.size?1:0);
}
