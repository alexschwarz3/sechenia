// Собирает банк задач для «Практики»: перебирает задачи по фигурам, убирает повторы с точностью до симметрии,
// решает каждую решателем и раскладывает по 7 ступеням. Запуск: node tools/build-bank.js  → js/bank.js
const fs=require('fs'),path=require('path');
const C=require('../js/core.js');

const TS=[[1,4],[1,3],[1,2],[2,3],[3,4]];
const UV=[1/4,1/3,1/2,2/3];
const PER=80;
const MAX_STEPS=24;     // как MAX_TASK_STEPS в решателе: длиннее — утомительно
const FAR=4.2;          // самая далёкая точка построения от центра фигуры (размер фигуры ~1.5–2)           // сколько задач на (фигуру, ступень) — максимум
const SOLIDS=Object.keys(C.SOLIDS);

// Ступени: каждая — новый приём, поэтому граница понятна ученику
const STAGE=p=>{
  if(p.inner) return 7;                       // внутреннее проектирование
  if(p.face) return 6;                        // точка внутри грани
  if(p.tr>=2&&!p.par) return 5;               // несколько следов
  if(p.tr&&p.par) return 4;                   // след и параллельность вместе
  if(p.tr) return 3;                          // один след
  if(p.par>=2) return 2;                      // несколько параллельных
  return 1;                                   // одна параллельная
};

// любую данную точку записываем как веса вершин: так её легко переставлять симметриями
function weights(S,g){
  if(g.vertex!=null) return {[g.vertex]:1};
  if(g.face!=null){const f=S.faces[g.face],n=f.names,[u,v]=g.uv;return {[n[0]]:1-u-v,[n[1]]:u,[n[n.length-1]]:v};}
  const e=S.edges[g.edge],t=g.t[0]/g.t[1];return {[e.a]:1-t,[e.b]:t};
}
// только настоящие симметрии фигуры: перестановка должна сохранять все расстояния между вершинами
// (у параллелепипеда длинное ребро не равно короткому — задачи на них разные)
const GS={};
function geoSym(key){
  if(GS[key])return GS[key];
  const S=C.SOLIDS[key],n=Object.keys(S.V),P=n.map(x=>S.V[x]),d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  return GS[key]=C.symmetries(key).filter(pm=>P.every((a,i)=>P.every((b,j)=>Math.abs(d(a,b)-d(P[pm[i]],P[pm[j]]))<1e-6)));
}
function canonKey(key,S,given){
  const names=Object.keys(S.V),W=given.map(g=>weights(S,g));
  let best=null;
  for(const perm of geoSym(key)){
    const pts=W.map(w=>Object.entries(w).filter(([,x])=>x>1e-9).map(([v,x])=>names[perm[names.indexOf(v)]]+':'+x.toFixed(4)).sort().join(',')).sort().join(' ');
    if(best===null||pts<best)best=pts;
  }
  return best;
}
function profile(S,given){
  const st=C.newState(S,given);if(!st)return null;
  // без пограничных случаев: плоскость не задевает вершину (кроме данной), стороны сечения не крошечные
  const own=new Set(given.filter(g=>g.vertex!=null).map(g=>g.vertex));
  if(Object.entries(S.V).some(([k,v])=>!own.has(k)&&Math.abs(v[0]*st.plane.n[0]+v[1]*st.plane.n[1]+v[2]*st.plane.n[2]-st.plane.d)<1e-3))return null;
  if(st.truth.some((p,i)=>{const q=st.truth[(i+1)%st.truth.length];return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<0.15;}))return null;
  const p={steps:0,tr:0,par:0,inner:0,n:st.truth.length,face:given.some(g=>g.face!=null)?1:0};
  for(let k=0;k<70;k++){
    const a=C.nextAction(st);if(!a)return null;
    if(a.type==='done'){
      // вспомогательные точки слишком далеко — чертёж пришлось бы сильно уменьшать, на телефоне не разглядеть
      p.far=Math.max(...st.points.map(q=>Math.hypot(...q.p)));
      return p.far>FAR||p.steps>MAX_STEPS?null:p;
    }
    p.steps++;if(a.type==='par')p.par++;if(a.trace)p.tr++;if(a.inner)p.inner++;
    if(!C.runAction(st,a).ok)return null;
  }
  return null;
}
// псевдослучайность с зерном — банк один и тот же при каждой сборке
let seed=20261209;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
const frac=x=>({0.25:'1/4',[1/3]:'1/3',0.5:'1/2',[2/3]:'2/3'})[x]; // доли в грани — точно, без округления
const pick=a=>a[Math.floor(rnd()*a.length)];

const out=[],stats={};
for(const key of SOLIDS){
  const S=C.SOLIDS[key],E=S.edges.length,seen=new Set(),byStage={};
  const tryTask=given=>{
    const k=canonKey(key,S,given);if(seen.has(k))return;seen.add(k);
    const p=profile(S,given);if(!p||p.steps<1)return;
    const s=STAGE(p);(byStage[s]=byStage[s]||[]).push({given,p});
  };
  // 1) три точки на рёбрах — полный перебор
  for(let a=0;a<E;a++)for(let b=a+1;b<E;b++)for(let c=b+1;c<E;c++)
    for(const ta of TS)for(const tb of TS)for(const tc of TS)
      tryTask([{edge:a,t:ta},{edge:b,t:tb},{edge:c,t:tc}]);
  // 2) вершина и две точки на рёбрах
  for(const v of Object.keys(S.V))for(let a=0;a<E;a++)for(let b=a+1;b<E;b++){
    const ea=S.edges[a],eb=S.edges[b];if([ea.a,ea.b,eb.a,eb.b].includes(v))continue;
    for(const ta of TS)for(const tb of TS)tryTask([{vertex:v},{edge:a,t:ta},{edge:b,t:tb}]);
  }
  // 3) одна или две точки внутри граней — выборка
  for(let i=0;i<25000;i++){
    const nf=rnd()<0.75?1:2,fs=[];while(fs.length<nf){const f=Math.floor(rnd()*S.faces.length);if(!fs.includes(f))fs.push(f);}
    const es=[];while(es.length<3-nf){const e=Math.floor(rnd()*E);if(!es.includes(e))es.push(e);}
    const tri=f=>S.faces[f].pts.length===3;
    const fg=fs.map(f=>{let u,v;do{u=pick(UV);v=pick(UV);}while(tri(f)&&u+v>0.8);return {face:f,uv:[u,v]};});
    tryTask([...fg,...es.map(e=>({edge:e,t:pick(TS)}))]);
  }
  stats[key]={};
  for(const s in byStage){
    // внутри ступени — от коротких решений к длинным, с разбросом по длине
    const arr=byStage[s].sort((x,y)=>x.p.steps-y.p.steps||rnd()-0.5);
    const take=[];const step=Math.max(1,arr.length/PER);
    for(let i=0;i<arr.length&&take.length<PER;i+=step)take.push(arr[Math.floor(i)]);
    stats[key][s]=`${take.length}/${arr.length}`;
    take.forEach(({given,p})=>out.push([key,+s,p.steps,given.map(g=>g.vertex!=null?'v'+g.vertex:g.face!=null?`f${g.face}:${frac(g.uv[0])}:${frac(g.uv[1])}`:`e${g.edge}:${g.t[0]}/${g.t[1]}`).join(' ')]));
  }
}
console.log('Ступени (взято/всего различных):');console.table(stats);
console.log('Всего задач в банке:',out.length);
const body=out.map(r=>JSON.stringify(r)).join(',\n');
fs.writeFileSync(path.join(__dirname,'../js/bank.js'),
`// Банк задач «Практики». Собран скриптом tools/build-bank.js — руками не править.
// [фигура, ступень 1–7, шагов решения, точки: e<ребро>:<доля> | f<грань>:<u>:<v> | v<вершина>]
const BANK=[\n${body}\n];
if(typeof module!=='undefined')module.exports={BANK};
`);
