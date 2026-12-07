// Геометрия, генерация задач и пошаговый решатель. Без DOM: работает и в браузере, и в node.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(a[0],a[1],a[2]);
const norm=a=>mul(a,1/len(a));
const EPS=1e-6;
const fmt=s=>String(s).replace(/1/g,'₁');

const SOLID_DEFS={
  cube:{title:'Куб ABCDA1B1C1D1',
    V:{A:[-1,-1,1],B:[1,-1,1],C:[1,-1,-1],D:[-1,-1,-1],A1:[-1,1,1],B1:[1,1,1],C1:[1,1,-1],D1:[-1,1,-1]},
    F:[['A','B','C','D'],['A1','B1','C1','D1'],['A','B','B1','A1'],['B','C','C1','B1'],['C','D','D1','C1'],['D','A','A1','D1']]},
  prism:{title:'Треугольная призма ABCA1B1C1',
    V:{A:[-1.3,-1.1,0.9],B:[1.3,-1.1,0.9],C:[0.25,-1.1,-1.3],A1:[-1.3,1.1,0.9],B1:[1.3,1.1,0.9],C1:[0.25,1.1,-1.3]},
    F:[['A','B','C'],['A1','B1','C1'],['A','B','B1','A1'],['B','C','C1','B1'],['C','A','A1','C1']]},
  pyr4:{title:'Пирамида SABCD',
    V:{A:[-1.15,-1,1.15],B:[1.15,-1,1.15],C:[1.15,-1,-1.15],D:[-1.15,-1,-1.15],S:[0,1.5,0]},
    F:[['A','B','C','D'],['S','A','B'],['S','B','C'],['S','C','D'],['S','D','A']]},
  tetra:{title:'Тетраэдр SABC',
    V:{A:[-1.35,-1,0.95],B:[1.35,-1,0.95],C:[0.2,-1,-1.35],S:[0,1.5,0]},
    F:[['A','B','C'],['S','A','B'],['S','B','C'],['S','C','A']]}
};

function buildSolid(key){
  const def=SOLID_DEFS[key], V=def.V, names=Object.keys(V);
  const center=mul(names.reduce((s,n)=>add(s,V[n]),[0,0,0]),1/names.length);
  const faces=def.F.map(fn=>{
    const pts=fn.map(n=>V[n]);
    let n=norm(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])));
    let orient=1;
    const fc=mul(pts.reduce((s,p)=>add(s,p),[0,0,0]),1/pts.length);
    if(dot(n,sub(fc,center))<0){n=mul(n,-1);orient=-1;}
    return {names:fn,pts,n,d:dot(n,pts[0]),orient};
  });
  const emap=new Map(), edges=[];
  faces.forEach((f,fi)=>f.names.forEach((a,i)=>{
    const b=f.names[(i+1)%f.names.length];
    const k=[a,b].sort().join('|');
    if(!emap.has(k)){emap.set(k,edges.length);edges.push({a,b,faces:[]});}
    edges[emap.get(k)].faces.push(fi);
  }));
  const faceEdges=faces.map(f=>edges.map((e,i)=>i).filter(i=>f.names.includes(edges[i].a)&&f.names.includes(edges[i].b)));
  return {key,def,V,faces,edges,faceEdges,center};
}
const SOLIDS={};for(const k in SOLID_DEFS)SOLIDS[k]=buildSolid(k);

const faceName=f=>fmt(f.names.join(''));
const inFacePlane=(f,p)=>Math.abs(dot(f.n,p)-f.d)<EPS;
function insideFace(f,p){
  if(!inFacePlane(f,p))return false;
  const m=f.pts.length;
  for(let i=0;i<m;i++){
    const a=f.pts[i],b=f.pts[(i+1)%m];
    if(dot(cross(sub(b,a),sub(p,a)),f.n)*f.orient< -1e-7)return false;
  }
  return true;
}
const onLine=(l,p)=>len(cross(sub(p,l.p),l.d))<EPS;
const lname=l=>l.kind==='par'?l.name:fmt(l.name);

const NAME_POOL='NPQRTXYZEFGHUVWOIJ'.split('');
function nextName(st){
  const pool=NAME_POOL.filter(c=>!(c in st.solid.V));
  const i=st.nameIdx++;
  return pool[i%pool.length]+'′'.repeat(Math.floor(i/pool.length));
}

function lineInter(l1,l2){
  const w=sub(l2.p,l1.p), c=cross(l1.d,l2.d), cc=dot(c,c);
  if(cc<1e-10) return len(cross(w,l1.d))<EPS?{type:'same'}:{type:'parallel'};
  if(Math.abs(dot(w,c))/Math.sqrt(cc)>EPS) return {type:'skew'};
  const s=dot(cross(w,l2.d),c)/cc;
  return {type:'point',p:add(l1.p,mul(l1.d,s))};
}

// given: [{edge, t:[num,den], name}]
function newState(solid,given){
  const st={solid,given,points:[],lines:[],log:[],nameIdx:0,parIdx:0,ext:[]};
  for(const n in solid.V) st.points.push({name:n,p:solid.V[n],kind:'vertex'});
  solid.edges.forEach((e,i)=>{
    const A=solid.V[e.a],B=solid.V[e.b];
    st.lines.push({kind:'edge',name:e.a+e.b,p:A,d:norm(sub(B,A)),L:len(sub(B,A)),edge:i});
  });
  const gp=given.map(g=>{
    const e=solid.edges[g.edge],A=solid.V[e.a],B=solid.V[e.b];
    return add(A,mul(sub(B,A),g.t[0]/g.t[1]));
  });
  given.forEach((g,i)=>st.points.push({name:g.name,p:gp[i],kind:'given'}));
  // plane
  const c=cross(sub(gp[1],gp[0]),sub(gp[2],gp[0]));
  if(len(c)<1e-4) return null;
  const n=norm(c), d=dot(n,gp[0]);
  st.plane={n,d};
  for(const f of solid.faces){
    if(gp.every(p=>inFacePlane(f,p))) return null;
    if(f.pts.filter(p=>Math.abs(dot(n,p)-d)<EPS).length>=3) return null;
  }
  // true section polygon
  const raw=[];
  for(const e of solid.edges){
    const A=solid.V[e.a],B=solid.V[e.b],da=dot(n,A)-d,db=dot(n,B)-d;
    if(Math.abs(da)<EPS) raw.push(A);
    if(Math.abs(db)<EPS) raw.push(B);
    if(da*db<0 && Math.abs(da)>=EPS && Math.abs(db)>=EPS) raw.push(add(A,mul(sub(B,A),da/(da-db))));
  }
  const pts=[];for(const p of raw) if(!pts.some(q=>len(sub(p,q))<1e-5)) pts.push(p);
  if(pts.length<3) return null;
  const cen=mul(pts.reduce((s,p)=>add(s,p),[0,0,0]),1/pts.length);
  const u=norm(sub(pts[0],cen)), v=cross(n,u);
  pts.sort((a,b)=>Math.atan2(dot(sub(a,cen),v),dot(sub(a,cen),u))-Math.atan2(dot(sub(b,cen),v),dot(sub(b,cen),u)));
  st.truth=pts;
  return st;
}

const findPoint=(st,p)=>st.points.findIndex(q=>len(sub(q.p,p))<1e-5);
const findLine=(st,p,q)=>st.lines.findIndex(l=>onLine(l,p)&&onLine(l,q));
const onPlane=(st,p)=>Math.abs(dot(st.plane.n,p)-st.plane.d)<EPS;
function onSurface(st,p){
  return st.lines.some(l=>l.kind==='edge'&&onLine(l,p)&&(()=>{const t=dot(sub(p,l.p),l.d);return t>-EPS&&t<l.L+EPS;})());
}
const pname=(st,i)=>fmt(st.points[i].name);

function addLine(st,i,j){
  if(i===j) return {ok:false,msg:'Выбери две разные точки.'};
  const P=st.points[i].p,Q=st.points[j].p;
  const k=findLine(st,P,Q);
  if(k>=0) return {ok:false,msg:`Через ${pname(st,i)} и ${pname(st,j)} уже проходит прямая ${lname(st.lines[k])}.`};
  st.lines.push({kind:'user',name:st.points[i].name+st.points[j].name,p:P,d:norm(sub(Q,P))});
  st.log.push(`Прямая ${pname(st,i)}${pname(st,j)}`);
  return {ok:true,msg:`Проведена прямая ${pname(st,i)}${pname(st,j)}.`};
}
function addCross(st,a,b){
  if(a===b) return {ok:false,msg:'Выбери две разные прямые.'};
  const l1=st.lines[a],l2=st.lines[b],r=lineInter(l1,l2);
  const nm=`${lname(l1)} и ${lname(l2)}`;
  if(r.type==='same') return {ok:false,msg:`${nm} — это одна и та же прямая.`};
  if(r.type==='parallel') return {ok:false,msg:`Прямые ${nm} параллельны: точки пересечения нет.`};
  if(r.type==='skew') return {ok:false,msg:`Прямые ${nm} скрещиваются: они не лежат в одной плоскости. На рисунке они пересекаются, а в пространстве нет.`};
  if(len(r.p)>12) return {ok:false,msg:`Прямые ${nm} пересекаются слишком далеко от чертежа. Поищи другой путь.`};
  const ex=findPoint(st,r.p);
  if(ex>=0) return {ok:false,msg:`Это точка ${pname(st,ex)}, она уже есть.`};
  const name=nextName(st);
  st.points.push({name,p:r.p,kind:'built'});
  for(const l of [l1,l2]) if(l.kind==='edge'){const t=dot(sub(r.p,l.p),l.d);if((t<-EPS||t>l.L+EPS)&&!st.ext.includes(l.edge))st.ext.push(l.edge);}
  st.log.push(`${lname(l1)} ∩ ${lname(l2)} = ${fmt(name)}`);
  return {ok:true,msg:`Найдена точка ${fmt(name)} = ${lname(l1)} ∩ ${lname(l2)}.`};
}
function addPar(st,i,li){
  const P=st.points[i].p,l=st.lines[li];
  if(onLine(l,P)) return {ok:false,msg:`Точка ${pname(st,i)} уже лежит на прямой ${lname(l)}.`};
  const k=findLine(st,P,add(P,l.d));
  if(k>=0) return {ok:false,msg:`Такая прямая уже есть: ${lname(st.lines[k])}.`};
  const name='abcdefghkmn'[st.parIdx++%11];
  st.lines.push({kind:'par',name,p:P,d:l.d});
  st.log.push(`${name} ∋ ${pname(st,i)}, ${name} ∥ ${lname(l)}`);
  return {ok:true,msg:`Через ${pname(st,i)} проведена прямая ${name} ∥ ${lname(l)}.`};
}

function checkSelection(st,sel){
  if(sel.length<3) return {ok:false,msg:'Отметь хотя бы три вершины сечения (инструмент «Сечение»).'};
  for(const i of sel){
    const p=st.points[i].p;
    if(!onPlane(st,p)) return {ok:false,msg:`Точка ${pname(st,i)} не лежит в плоскости сечения.`};
    if(!onSurface(st,p)) return {ok:false,msg:`Точка ${pname(st,i)} лежит на продолжении ребра, вне многогранника. Вершины сечения лежат на самих рёбрах.`};
  }
  const miss=st.truth.filter(t=>!sel.some(i=>len(sub(st.points[i].p,t))<1e-5)).length;
  if(miss>0) return {ok:false,msg:'Отмечены не все вершины: плоскость пересекает ещё какие-то рёбра. Проверь каждую грань, через которую проходит сечение.'};
  return {ok:true,msg:`Верно! Сечение — ${['','','','треугольник','четырёхугольник','пятиугольник','шестиугольник'][st.truth.length]||'многоугольник'}.`};
}

// ---------- solver: suggests the next construction step ----------
function nextAction(st){
  const S=st.solid;
  if(st.truth.every(t=>findPoint(st,t)>=0)) return {type:'done',goal:'Все вершины сечения найдены',why:'Все вершины сечения построены. Нажми «Проверить».',hl:{points:st.truth.map(t=>findPoint(st,t)),lines:[]}};
  const alpha=st.points.map((q,i)=>i).filter(i=>onPlane(st,st.points[i].p));
  const surf=alpha.filter(i=>onSurface(st,st.points[i].p));
  const alphaLines=st.lines.map((l,i)=>i).filter(i=>onPlane(st,st.lines[i].p)&&onPlane(st,add(st.lines[i].p,st.lines[i].d)));
  const lineFaces=li=>{const l=st.lines[li];return S.faces.map((f,fi)=>fi).filter(fi=>inFacePlane(S.faces[fi],l.p)&&inFacePlane(S.faces[fi],add(l.p,l.d)));};
  const edgeT=(ei,p)=>dot(sub(p,st.lines[ei].p),st.lines[ei].d);
  const inSeg=(ei,p)=>{const t=edgeT(ei,p);return t>-EPS&&t<st.lines[ei].L+EPS;};
  // 1. two section points in one face
  for(let a=0;a<surf.length;a++)for(let b=a+1;b<surf.length;b++){
    const i=surf[a],j=surf[b],P=st.points[i].p,Q=st.points[j].p;
    if(findLine(st,P,Q)>=0) continue;
    const f=S.faces.find(f=>insideFace(f,P)&&insideFace(f,Q));
    if(f) return {type:'line',goal:'Соедини две точки сечения в одной грани',args:[i,j],why:`Точки ${pname(st,i)} и ${pname(st,j)} лежат в одной грани ${faceName(f)}. Соедини их: это сторона сечения.`,hl:{points:[i,j],lines:[]}};
  }
  // 2. section line in a face plane meets an edge of that face
  for(const li of alphaLines)for(const fi of lineFaces(li))for(const ei of S.faceEdges[fi]){
    if(ei===li) continue;
    const r=lineInter(st.lines[li],st.lines[ei]);
    if(r.type==='point'&&inSeg(ei,r.p)&&findPoint(st,r.p)<0)
      return {type:'cross',goal:'Найди, где прямая сечения пересекает ребро',args:[li,ei],why:`Прямая ${lname(st.lines[li])} лежит в плоскости грани ${faceName(S.faces[fi])} и пересекает ребро ${lname(st.lines[ei])}. Нажми точно туда, где они пересекаются: это вершина сечения.`,hl:{points:[],lines:[li,ei]}};
  }
  // 3. two plane points in one face plane, the line through them hits an edge of that face
  for(let a=0;a<alpha.length;a++)for(let b=a+1;b<alpha.length;b++){
    const i=alpha[a],j=alpha[b],P=st.points[i].p,Q=st.points[j].p;
    if(findLine(st,P,Q)>=0) continue;
    for(let fi=0;fi<S.faces.length;fi++){
      const f=S.faces[fi];
      if(!inFacePlane(f,P)||!inFacePlane(f,Q)) continue;
      const tmp={p:P,d:norm(sub(Q,P))};
      const hit=S.faceEdges[fi].some(ei=>{const r=lineInter(tmp,st.lines[ei]);return r.type==='point'&&inSeg(ei,r.p)&&findPoint(st,r.p)<0;});
      if(hit) return {type:'line',goal:'Проведи прямую через две точки одной плоскости',args:[i,j],why:`Точки ${pname(st,i)} и ${pname(st,j)} лежат и в плоскости сечения, и в плоскости грани ${faceName(f)}. Проведи прямую ${pname(st,i)}${pname(st,j)}: она пересечёт рёбра этой грани.`,hl:{points:[i,j],lines:[]}};
    }
  }
  // 4. parallel faces
  for(const li of alphaLines)for(const fi of lineFaces(li)){
    const F=S.faces[fi];
    for(const G of S.faces){
      if(len(cross(F.n,G.n))>EPS||Math.abs(dot(F.n,G.pts[0])-F.d)<EPS) continue;
      for(const i of surf){
        const P=st.points[i].p;
        if(!insideFace(G,P)) continue;
        if(alphaLines.some(k=>onLine(st.lines[k],P)&&inFacePlane(G,add(st.lines[k].p,st.lines[k].d))&&inFacePlane(G,st.lines[k].p))) continue;
        if(findLine(st,P,add(P,st.lines[li].d))>=0) continue;
        return {type:'par',goal:'Проведи параллельную в параллельной грани',args:[i,li],why:`Грани ${faceName(F)} и ${faceName(G)} параллельны, а плоскость пересекает параллельные плоскости по параллельным прямым. Через ${pname(st,i)} проведи прямую, параллельную ${lname(st.lines[li])}.`,hl:{points:[i],lines:[li]}};
      }
    }
  }
  // 5. trace: section line meets the extension of an edge in the same face plane
  let best=null;
  for(const li of alphaLines)for(const fi of lineFaces(li))for(const ei of S.faceEdges[fi]){
    if(ei===li) continue;
    const r=lineInter(st.lines[li],st.lines[ei]);
    if(r.type!=='point'||inSeg(ei,r.p)||len(r.p)>7||findPoint(st,r.p)>=0) continue;
    const other=S.edges[st.lines[ei].edge].faces.find(g=>g!==fi);
    const G=S.faces[other];
    const score=alpha.some(k=>inFacePlane(G,st.points[k].p))?1:0;
    if(!best||score>best.score) best={score,li,ei,fi,G};
  }
  if(best){
    const X=lname(st.lines[best.li]),E=lname(st.lines[best.ei]),F=faceName(S.faces[best.fi]);
    // the trace takes two moves, like on paper: first extend the edge, then mark the crossing
    if(!st.ext.includes(st.lines[best.ei].edge))
      return {type:'ext',goal:'Продли ребро из плоскости прямой сечения',args:[best.ei],why:`Прямая ${X} лежит в плоскости грани ${F}. В этой же плоскости лежит ребро ${E}, и они не параллельны, но встречаются за пределами грани. Продли ребро ${E}: нажми на него.`,hl:{points:[],lines:[best.li,best.ei]}};
    return {type:'cross',trace:true,goal:'Найди, где продолжение ребра встречает прямую',args:[best.li,best.ei],why:`Продолжение ребра ${E} и прямая ${X} лежат в одной плоскости ${F}, значит, пересекаются. Нажми туда, где они встречаются. Эта точка лежит и в плоскости грани ${faceName(best.G)}, через неё можно перейти в соседнюю грань.`,hl:{points:[],lines:[best.li,best.ei]}};
  }
  return null;
}
function extendEdge(st,li){
  const l=st.lines[li];
  if(!l||l.kind!=='edge') return {ok:false,msg:'Продлевать нужно рёбра. Построенные прямые и так бесконечные.'};
  if(st.ext.includes(l.edge)) return {ok:false,msg:`Ребро ${lname(l)} уже продлено.`};
  st.ext.push(l.edge);
  st.log.push(`Продлено ребро ${lname(l)}`);
  return {ok:true,msg:`Ребро ${lname(l)} продлено.`};
}
function runAction(st,a){
  if(a.type==='ext') return extendEdge(st,...a.args);
  if(a.type==='line') return addLine(st,...a.args);
  if(a.type==='cross') return addCross(st,...a.args);
  if(a.type==='par') return addPar(st,...a.args);
}
function solveProfile(solid,given){
  const st=newState(solid,given); if(!st) return null;
  const c={steps:0,tr:0,par:0,n:st.truth.length};
  for(let n=0;n<40;n++){
    const a=nextAction(st);
    if(!a) return null;
    if(a.type==='done') return c;
    c.steps++; if(a.type==='par')c.par++; if(a.trace)c.tr++;
    const r=runAction(st,a); if(!r.ok) return null;
  }
  return null;
}
const TS=[[1,4],[1,3],[1,2],[2,3],[3,4]];
// difficulty: traces weigh most, then parallels, then polygon size
function levelOf(c){const sc=2*c.tr+c.par+(c.n-3);return sc<=3?0:sc<=5?1:2;}
function makeTask(key,level,rnd=Math.random){
  const S=SOLIDS[key]; let best=null;
  for(let tries=0;tries<600;tries++){
    const ids=[];while(ids.length<3){const e=Math.floor(rnd()*S.edges.length);if(!ids.includes(e))ids.push(e);}
    const given=ids.map((e,i)=>({edge:e,t:TS[Math.floor(rnd()*TS.length)],name:'KLM'[i]}));
    const c=solveProfile(S,given);
    if(!c||c.steps<1) continue;
    const diff=Math.abs(levelOf(c)-level);
    if(diff===0) return given;
    if(!best||diff<best.diff) best={given,diff};
  }
  return best&&best.given;
}
// a random task whose solution needs (need) and does not need (avoid) given techniques: 'par', 'ext'
function makeSkillTask(g,rnd=Math.random){
  for(let tries=0;tries<1500;tries++){
    const key=g.solids[Math.floor(rnd()*g.solids.length)],S=SOLIDS[key];
    const ids=[];while(ids.length<3){const e=Math.floor(rnd()*S.edges.length);if(!ids.includes(e))ids.push(e);}
    const given=ids.map((e,i)=>({edge:e,t:TS[Math.floor(rnd()*TS.length)],name:'KLM'[i]}));
    const st=newState(S,given);if(!st)continue;
    const types=[];let ok=false;
    for(let n=0;n<40;n++){const a=nextAction(st);if(!a)break;if(a.type==='done'){ok=true;break;}types.push(a.type);if(!runAction(st,a).ok)break;}
    if(!ok||types.length<2)continue;
    if(g.need.every(x=>types.includes(x))&&!(g.avoid||[]).some(x=>types.includes(x)))return {solid:key,given};
  }
  return null;
}
function edgeGiven(solid,a,b,t,name){
  const E=solid.edges,i=E.findIndex(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a));
  return {edge:i,t:E[i].a===a?t:[t[1]-t[0],t[1]],name,from:a,to:b,r:t};
}
const PRESETS={
  theory:{solid:'cube',title:'Пример из теории',
    given:()=>[edgeGiven(SOLIDS.cube,'A','A1',[2,3],'K'),edgeGiven(SOLIDS.cube,'B','B1',[1,4],'L'),edgeGiven(SOLIDS.cube,'C','D',[1,2],'M')]}
};

function cloneState(st){const s=structuredClone({...st,solid:null});s.solid=st.solid;return s;}
function remainingSteps(st){
  const s=cloneState(st);
  for(let n=0;n<40;n++){const a=nextAction(s);if(!a)return -1;if(a.type==='done')return n;const r=runAction(s,a);if(!r.ok)return -1;}
  return -1;
}
const isSolved=st=>st.truth.every(t=>findPoint(st,t)>=0);
const sharedPlanes=(st,P,Q)=>st.solid.faces.filter(f=>inFacePlane(f,P)&&inFacePlane(f,Q));
const POLY_NAMES=['','','','треугольник','четырёхугольник','пятиугольник','шестиугольник'];
const sectionName=st=>st.truth.map(t=>{const i=findPoint(st,t);return i>=0?fmt(st.points[i].name):'?';}).join('');
if(typeof module!=='undefined')module.exports={makeSkillTask,edgeGiven,extendEdge,SOLIDS,SOLID_DEFS,PRESETS,newState,nextAction,runAction,makeTask,solveProfile,levelOf,remainingSteps,isSolved,addLine,addCross,addPar,findPoint,findLine,lineInter,sectionName};
