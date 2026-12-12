// Подбор задач для страниц: перебираем случайные условия (с постоянным зерном — страницы не меняются
// от запуска к запуску), решаем решателем и берём самые показательные для приёма.
const {solve,C}=require('./solve.js');

function rng(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
const hash=s=>{let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const pick=(r,a)=>a[Math.floor(r()*a.length)];
const FR=[[1,4],[1,3],[2,3],[3,4],[1,2]];
const FR_NOMID=[[1,4],[1,3],[2,3],[3,4]];

// условие в виде, который понимают и генератор, и тренажёр (givenOf в js/core.js):
// ['A','A1',[p,q],'K'] — точка на ребре, AK : AA1 = p : q · {vertex:'A',name:'A'} · {f:'ABCD',u,v,n} · {par,pts}
const specKey=(key,spec)=>key+':'+JSON.stringify(spec);
function toGiven(S,spec){return spec.map(g=>C.givenOf(S,g));}

// ребро пишем как в учебнике: от S, потом от нижней вершины к верхней, по алфавиту (AB, AD, AA1, SA)
const rank=v=>v==='S'?0:(/1$/.test(v)?20:1)+'ABCDEF'.indexOf(v[0]);
const orient=e=>rank(e[0])<=rank(e[1])?[e[0],e[1]]:[e[1],e[0]];
function edgesOf(S){return S.edges.map(e=>orient([e.a,e.b]));}
const lateral=(S,e)=>/1$/.test(e[1])!==/1$/.test(e[0])||e[0]==='S'||e[1]==='S';

// кандидаты по типу задачи
function candidate(type,S,r){
  const E=edgesOf(S),V=Object.keys(S.V),names='KLM';
  const distinctEdges=n=>{const out=[];let k=0;while(out.length<n&&k++<50){const e=pick(r,E);if(!out.includes(e))out.push(e);}return out;};
  const onEdge=(e,fr,n)=>[e[0],e[1],fr,n];
  if(type==='tri'){return distinctEdges(3).map((e,i)=>onEdge(e,pick(r,FR_NOMID),names[i]));}
  if(type==='mid'){return distinctEdges(3).map((e,i)=>[e[0],e[1],[1,2],names[i]]);}
  if(type==='edge'){const e=pick(r,E),m=pick(r,E.filter(x=>!x.includes(e[0])&&!x.includes(e[1])));if(!m)return null;
    return [{vertex:e[0],name:e[0]},{vertex:e[1],name:e[1]},onEdge(m,pick(r,FR),'M')];}
  if(type==='parl'){const [e1,e2,d]=distinctEdges(3);return [onEdge(e1,pick(r,FR),'K'),onEdge(e2,pick(r,FR),'L'),{par:'line',pts:[d[0],d[1]]}];}
  if(type==='parp'){const base=S.faces[0].names,lat=E.filter(e=>lateral(S,e));const e=pick(r,lat);
    return [onEdge(e,pick(r,FR_NOMID),'K'),{par:'plane',pts:base.slice()}];}
  if(type==='vert'){const v=pick(r,V);const es=E.filter(e=>!e.includes(v));const a=pick(r,es),b=pick(r,es.filter(x=>x!==a));
    return [{vertex:v,name:v},onEdge(a,pick(r,FR),'K'),onEdge(b,pick(r,FR),'L')];}
  if(type==='face'){const fi=1+Math.floor(r()*(S.faces.length-1)),f=S.faces[fi].names,[e1,e2]=distinctEdges(2);
    return [onEdge(e1,pick(r,FR),'K'),onEdge(e2,pick(r,FR),'L'),{f:f.join(''),u:f.length===3?1/3:.5,v:f.length===3?1/3:.5,n:'M'}];}
  if(type==='ext'){const [e1,e2,e3]=distinctEdges(3);const [a,b]=e3;
    return [onEdge(e1,pick(r,FR),'K'),onEdge(e2,pick(r,FR),'L'),[a,b,pick(r,[[-1,2],[3,2],[-1,1]]),'M']];}
  return null;
}

// оценка: чем выше, тем лучше пример для приёма; null — не годится
function score(type,S,res,fam){
  const n=res.n,k=res.steps.length,tr=res.steps.some(x=>x.trace),par=res.steps.filter(x=>x.par).length;
  if(k<2||k>12)return null;
  const far=Math.max(...res.pts.map(q=>Math.hypot(...q.p.map((x,i)=>x-S.center[i]))));
  if(far>3.6)return null;
  let s=-Math.abs(k-6)*.25;
  if(type==='tri'){s+=(tr?3:0)+(n>=5?2:n===4?1.2:0);if(fam==='pyr'&&!tr)return null;}
  else if(type==='mid'){s+=n>=4?2:0;s+=n===6?1.5:0;}
  else if(type==='edge'){s+=n>=4?1.5:.5;}
  else if(type==='parl'){if(!par)return null;s+=n>=4?1.5:0;}
  else if(type==='parp'){if(!par)return null;s+=n>=4?1:0;}
  else if(type==='vert'){s+=(n>=4?1.5:0)+(tr?1:0);}
  else if(type==='face'){s+=tr?1:0;}
  else if(type==='ext'){s+=tr?1:0;}
  return s;
}

const used=new Set();
// лучшие задачи данного типа для фигуры: [пример, задача для самостоятельной работы]
function findTasks(key,type,opts={}){
  const S=C.SOLIDS[key],fam=(C.SOLID_DEFS[key].type==='pyramid')?'pyr':'prism',r=rng(hash(key+'/'+type+'/'+(opts.salt||'')));
  const found=[];
  for(let i=0;i<(opts.tries||700);i++){
    const spec=candidate(type,S,r);if(!spec)continue;
    const k=specKey(key,spec);if(used.has(k)||found.some(f=>f.key===k))continue;
    let given;try{given=toGiven(S,spec);}catch(e){continue;}
    if(given.some(g=>!g||g.edge===-1))continue;
    const st=C.newState(S,given);if(!st)continue;
    if(opts.n&&st.truth.length!==opts.n)continue;
    if(opts.minN&&st.truth.length<opts.minN)continue;
    if(C.solveProfile(S,given)==null)continue;
    const res=solve(S,given);if(!res)continue;
    if(opts.inner&&!res.steps.some(x=>x.inner))continue;
    // без вырожденных случаев: каждая данная точка — вершина сечения, лишних вершин многогранника в сечении нет
    const names=res.st.truth.map(p=>res.st.points[C.findPoint(res.st,p)].name);
    const givenNames=spec.filter(g=>!g.par).map(g=>Array.isArray(g)?g[3]:g.vertex||g.n);
    if(type!=='face'&&type!=='ext'&&givenNames.some(n=>!names.includes(n)))continue;
    if(names.some(n=>S.V[n]&&!givenNames.includes(n)))continue;
    const sc=score(type,S,res,fam);if(sc==null)continue;
    found.push({key:k,spec,res,score:sc+r()*.3});
  }
  found.sort((a,b)=>b.score-a.score);
  const main=found[0];if(!main)return [];
  // задача для самостоятельной работы — другой формы сечения, если есть
  const second=found.find(f=>f!==main&&f.res.n!==main.res.n)||found[1];
  [main,second].forEach(f=>f&&used.add(f.key));
  return [main,second].filter(Boolean);
}
module.exports={findTasks,toGiven,rng,hash};
