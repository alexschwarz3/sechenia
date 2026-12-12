// Решение задачи для страницы: настоящие шаги решателя (как «Разбор» в js/app.js → walkActions)
// и данные чертежа по шагам — для картинки SVG и живого чертежа на странице.
const C=require('../../js/core.js');
const {add,sub,mul,fmt}=Object.assign({},C,{sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,k)=>[a[0]*k,a[1]*k,a[2]*k]});
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(...a);
const EPS=1e-6;
const onLine=(l,p)=>len(cross(sub(p,l.p),l.d))<EPS;
const inFacePlane=(f,p)=>Math.abs(dot(f.n,p)-f.d)<EPS;

// подсказки решателя обращаются к тому, кто строит («нажми…»); на странице строим мы — убираем
function narrate(t){
  return String(t||'').split(/(?<=[.!?])\s+/).filter(x=>!/^Нажми/.test(x)).join(' ')
    .replace(/:\s*нажми на него\.?/i,'.').replace(/\s*Нажми[^.]*\./g,'').trim();
}
function runWalkAct(s,a){if(a.ni!=null){s.nameIdx=a.ni;s.parIdx=a.pi;}return C.runAction(s,a);}
// тот же отбор шагов, что в «Разборе»: только шаги, от которых зависит сечение, плюс недостающие стороны
function walkActions(st0){
  const s=C.cloneState(st0),log=[];
  for(let n=0;n<60;n++){
    const a=C.nextAction(s);if(!a)return null;
    if(a.type==='done')break;
    const rec={a,ni:s.nameIdx,pi:s.parIdx,np:s.points.length,nl:s.lines.length,ext:[...s.ext]};
    if(!C.runAction(s,a).ok)return null;
    rec.newP=s.points.slice(rec.np).map((q,i)=>rec.np+i);rec.newL=s.lines.slice(rec.nl).map((l,i)=>rec.nl+i);
    rec.newE=s.ext.filter(e=>!rec.ext.includes(e));
    log.push(rec);
  }
  if(!C.isSolved(s))return null;
  const needP=new Set(s.truth.map(t=>C.findPoint(s,t))),needL=new Set(),needE=new Set();
  const keep=log.map(()=>false);
  for(let k=log.length-1;k>=0;k--){
    const r=log[k],a=r.a;
    if(!(r.newP.some(i=>needP.has(i))||r.newL.some(i=>needL.has(i))||r.newE.some(e=>needE.has(e))))continue;
    keep[k]=true;
    if(a.type==='line'){needP.add(a.args[0]);needP.add(a.args[1]);}
    if(a.type==='par'){needP.add(a.args[0]);needL.add(a.args[1]);}
    if(a.type==='cross')for(const li of a.args){needL.add(li);const l=s.lines[li];if(l.kind==='edge')needE.add(l.edge);}
  }
  const t=C.cloneState(st0),acts=[];
  const mapP=i=>C.findPoint(t,s.points[i].p),mapL=i=>{const l=s.lines[i];return C.findLine(t,l.p,add(l.p,l.d));};
  for(let k=0;k<log.length;k++){
    if(!keep[k])continue;
    const r=log[k],a=r.a;
    const args=a.type==='line'?[mapP(a.args[0]),mapP(a.args[1])]:a.type==='par'?[mapP(a.args[0]),mapL(a.args[1])]:a.args.map(mapL);
    if(args.some(x=>x<0))return null;
    const b={...a,args,ni:r.ni,pi:r.pi};
    if(!runWalkAct(t,b).ok)return null;
    acts.push(b);
  }
  const T=t.truth.map(p=>C.findPoint(t,p));
  T.forEach((i,k)=>{
    const j=T[(k+1)%T.length],P=t.points[i].p,Q=t.points[j].p;
    if(C.findLine(t,P,Q)>=0)return;
    const f=t.solid.faces.find(f=>C.insideFace(f,P)&&C.insideFace(f,Q));
    const a={type:'line',args:[i,j],side:true,goal:'Соедини соседние вершины сечения',why:`Точки ${fmt(t.points[i].name)} и ${fmt(t.points[j].name)} лежат в одной грани${f?' '+fmt(f.names.join('')):''} — отрезок ${fmt(t.points[i].name)}${fmt(t.points[j].name)} является стороной сечения.`};
    if(C.runAction(t,a).ok)acts.push(a);
  });
  return acts;
}

const r3=a=>a.map(x=>Math.round(x*1000)/1000);
// Решает задачу: шаги с объяснениями и чертёж (что появляется на каждом шаге)
function solve(solid,given){
  const st0=C.newState(solid,given);if(!st0)return null;
  const acts=walkActions(st0);if(!acts)return null;
  const s=C.newState(solid,given);
  const born={p:new Map(),l:new Map(),e:new Map()};
  s.points.forEach((q,i)=>{if(q.kind==='given')born.p.set(i,0);});
  s.lines.forEach((l,i)=>{if(l.kind==='given')born.l.set(i,0);});
  s.ext.forEach(e=>born.e.set(e,0));
  const steps=[];
  acts.forEach((a,k)=>{
    const np=s.points.length,nl=s.lines.length,ne=[...s.ext],nlog=s.log.length;
    const r=runWalkAct(s,a);if(!r.ok)throw new Error('replay '+r.msg);
    for(let i=np;i<s.points.length;i++)born.p.set(i,k+1);
    for(let i=nl;i<s.lines.length;i++)born.l.set(i,k+1);
    s.ext.filter(e=>!ne.includes(e)).forEach(e=>born.e.set(e,k+1));
    steps.push({type:a.type,goal:a.goal,why:narrate(a.why),res:s.log.slice(nlog).join('; '),trace:!!a.trace,par:a.type==='par',side:!!a.side,inner:!!a.inner});
  });
  // отрезки для рисования: прямая тянется через все свои точки (и края грани, если точка одна)
  const ptsOn=l=>s.points.map(q=>q.p).concat(s.truth).filter(p=>onLine(l,p));
  const span=(l,extra=[])=>{
    let ts=ptsOn(l).concat(extra).map(p=>dot(sub(p,l.p),l.d));
    if(ts.length<2){ // параллельная через одну точку: до краёв грани, в которой лежит
      for(const f of s.solid.faces){if(!inFacePlane(f,l.p)||!inFacePlane(f,add(l.p,l.d)))continue;
        for(const e of s.solid.edges){const A=s.solid.V[e.a],B=s.solid.V[e.b];
          const r=C.lineInter(l,{p:A,d:mul(sub(B,A),1/len(sub(B,A)))});if(r.type==='point'){const u=dot(sub(r.p,A),sub(B,A))/dot(sub(B,A),sub(B,A));if(u>-EPS&&u<1+EPS)ts.push(dot(sub(r.p,l.p),l.d));}}}
    }
    if(!ts.length)ts=[0];
    let a=Math.min(...ts),b=Math.max(...ts);const pad=Math.max(.18,(b-a)*.08);
    return [r3(add(l.p,mul(l.d,a-pad))),r3(add(l.p,mul(l.d,b+pad)))];
  };
  const lines=[];
  s.lines.forEach((l,i)=>{
    if(l.kind==='edge'){
      if(!born.e.has(l.edge))return;
      const e=s.solid.edges[l.edge],A=s.solid.V[e.a],B=s.solid.V[e.b];
      const [p,q]=span(l,[A,B]);lines.push({k:'ext',a:p,b:q,s:born.e.get(l.edge)});return;
    }
    const [p,q]=span(l);lines.push({k:l.kind==='par'?'par':l.kind==='given'?'given':'aux',a:p,b:q,s:born.l.get(i)||0,n:l.kind==='par'?l.name:''});
  });
  const pts=s.points.map((q,i)=>q.kind==='vertex'?null:{n:fmt(q.name),p:r3(q.p),k:q.kind,s:born.p.get(i)||0,...(solid.V[q.name]?{v:1}:{})}).filter(Boolean);
  const truthNames=s.truth.map(t=>fmt(s.points[C.findPoint(s,t)].name));
  return {st:s,steps,lines,pts,truth:s.truth.map(r3),truthNames,sectionName:C.sectionName(s),n:s.truth.length};
}
module.exports={solve,walkActions,narrate,C,r3};

// данные для чертежа (seo/draw.js): вершины, рёбра с гранями, нормали граней, по шагам — прямые и точки
function drawData(r){
  const S=r.st.solid;
  const side=r.st.truth.map((p,i)=>{const q=r.st.truth[(i+1)%r.st.truth.length];return S.faces.findIndex(f=>C.insideFace(f,p)&&C.insideFace(f,q));});
  return {V:Object.fromEntries(Object.entries(S.V).map(([k,v])=>[k,r3(v)])),E:S.edges.map(e=>[e.a,e.b,e.faces]),N:S.faces.map(f=>r3(f.n)),C:r3(S.center),
    lines:r.lines,pts:r.pts,truth:r.truth,side,n:r.steps.length};
}
module.exports.drawData=drawData;
