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
    V:{A:[-1.3,-1.1,0.9],B:[1.3,-1.1,0.9],C:[-0.4,-1.1,-1.3],A1:[-1.3,1.1,0.9],B1:[1.3,1.1,0.9],C1:[-0.4,1.1,-1.3]},
    F:[['A','B','C'],['A1','B1','C1'],['A','B','B1','A1'],['B','C','C1','B1'],['C','A','A1','C1']]},
  pyr4:{title:'Пирамида SABCD',
    V:{A:[-1.15,-1,1.15],B:[1.15,-1,1.15],C:[1.15,-1,-1.15],D:[-1.15,-1,-1.15],S:[0,1.5,0]},
    F:[['A','B','C','D'],['S','A','B'],['S','B','C'],['S','C','D'],['S','D','A']]},
  tetra:{title:'Тетраэдр SABC',
    V:{A:[-1.35,-1,0.95],B:[1.35,-1,0.95],C:[-0.4,-1,-1.35],S:[0,1.5,0]},
    F:[['A','B','C'],['S','A','B'],['S','B','C'],['S','C','A']]}
};
// новые фигуры: вершины основания по кругу, грань 0 — нижнее основание (на это опирается внутреннее проектирование)
const NAMES6=['A','B','C','D','E','F'];
// правильный n-угольник в плоскости y: ребро AB спереди (z>0), обход против часовой при взгляде сверху
const ngon=(n,R,y,rot=0)=>Array.from({length:n},(_,k)=>{const t=Math.PI*(2*k-1)/n+rot;return [R*Math.sin(t),y,R*Math.cos(t)];}); // без округления: иначе плоскость «почти» проходит через вершину
function prismDef(title,base,h,shift=[0,0]){
  const n=base.length,N=NAMES6.slice(0,n),V={};
  base.forEach((p,k)=>{V[N[k]]=[p[0],-h/2,p[2]];V[N[k]+'1']=[p[0]+shift[0],h/2,p[2]+shift[1]];});
  return {type:'prism',title,V,F:[N,N.map(x=>x+'1'),...N.map((x,k)=>[x,N[(k+1)%n],N[(k+1)%n]+'1',x+'1'])]};
}
function pyrDef(title,base,apex){
  const n=base.length,N=NAMES6.slice(0,n),V={};base.forEach((p,k)=>V[N[k]]=p);V.S=apex;
  return {type:'pyramid',title,V,F:[N,...N.map((x,k)=>['S',x,N[(k+1)%n]])]};
}
const box=(a,b)=>[[-a,0,b],[a,0,b],[a,0,-b],[-a,0,-b]];
Object.assign(SOLID_DEFS,{
  box:prismDef('Прямоугольный параллелепипед ABCDA1B1C1D1',box(1.5,0.85),1.7),
  slant:prismDef('Наклонный параллелепипед ABCDA1B1C1D1',box(1.15,0.8),1.9,[0.7,-0.45]),
  prism4:prismDef('Правильная четырёхугольная призма ABCDA1B1C1D1',box(0.85,0.85),2.6),
  trap:prismDef('Прямая призма ABCDA1B1C1D1',[[-1.45,0,0.85],[1.45,0,0.85],[0.75,0,-0.85],[-0.75,0,-0.85]],1.7),
  prism5:prismDef('Правильная пятиугольная призма ABCDEA1B1C1D1E1',ngon(5,1.25,0),1.9),
  prism6:prismDef('Правильная шестиугольная призма ABCDEFA1B1C1D1E1F1',ngon(6,1.3,0),1.8),
  pyr3:pyrDef('Правильная треугольная пирамида SABC',ngon(3,1.45,-1,Math.PI/6),[0,1.5,0]), // C сзади слева, чтобы на рисунке не наезжала на B
  pyr5:pyrDef('Правильная пятиугольная пирамида SABCDE',ngon(5,1.35,-1),[0,1.5,0]),
  pyr6:pyrDef('Правильная шестиугольная пирамида SABCDEF',ngon(6,1.4,-1),[0,1.5,0]),
  pyrSA:pyrDef('Пирамида SABCD, SA ⊥ (ABC)',box(1.1,1.1).map(p=>[p[0],-1,p[2]]),[-1.1,1.4,1.1]),
  frustum:(()=>{const N=['A','B','C','D'],V={};box(1.3,1.3).forEach((p,k)=>{V[N[k]]=[p[0],-1,p[2]];V[N[k]+'1']=[p[0]*0.5,1,p[2]*0.5];});
    return {type:'frustum',title:'Усечённая пирамида ABCDA1B1C1D1',V,F:[N,N.map(x=>x+'1'),...N.map((x,k)=>[x,N[(k+1)%4],N[(k+1)%4]+'1',x+'1'])]};})()
});
Object.assign(SOLID_DEFS.cube,{type:'prism'});Object.assign(SOLID_DEFS.prism,{type:'prism'});
Object.assign(SOLID_DEFS.pyr4,{type:'pyramid'});Object.assign(SOLID_DEFS.tetra,{type:'pyramid'});
// короткие названия фигур для интерфейса
const SOLID_NAMES={cube:'Куб',prism:'Треугольная призма',pyr4:'Пирамида',tetra:'Тетраэдр',box:'Параллелепипед',slant:'Наклонный параллелепипед',
  prism4:'Четырёхугольная призма',trap:'Призма с трапецией',prism5:'Пятиугольная призма',prism6:'Шестиугольная призма',
  pyr3:'Правильная треугольная пирамида',pyr5:'Пятиугольная пирамида',pyr6:'Шестиугольная пирамида',pyrSA:'Пирамида с ребром ⊥ основанию',frustum:'Усечённая пирамида'};

function buildSolid(key,def=SOLID_DEFS[key],canon){
  const V=def.V, names=Object.keys(V);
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
  return {key,def,V,faces,edges,faceEdges,center,canon:canon||null};
}
const SOLIDS={};for(const k in SOLID_DEFS)SOLIDS[k]=buildSolid(k);
// symmetries of a solid: permutations of its vertices that keep every edge an edge (identity first)
const SYM={};
function symmetries(key){
  if(SYM[key])return SYM[key];
  const S=SOLIDS[key],keys=Object.keys(S.V),n=keys.length,idx=Object.fromEntries(keys.map((k,i)=>[k,i]));
  const E=new Set(S.edges.map(e=>[idx[e.a],idx[e.b]].sort((x,y)=>x-y).join(',')));
  const out=[],perm=[],used=Array(n).fill(false);
  (function go(i){
    if(i===n){out.push(perm.slice());return;}
    for(let v=0;v<n;v++){if(used[v])continue;
      // every edge between already placed vertices must stay an edge
      let ok=true;for(let j=0;j<i&&ok;j++)if(E.has([j,i].sort((x,y)=>x-y).join(','))!==E.has([perm[j],v].sort((x,y)=>x-y).join(',')))ok=false;
      if(!ok)continue;used[v]=true;perm[i]=v;go(i+1);used[v]=false;}
  })(0);
  return SYM[key]=out;
}
// the same solid with the task's own vertex letters: labels go in the order of SOLID_DEFS[key].V
function relabeledSolid(key,labels){
  const def=SOLID_DEFS[key],keys=Object.keys(def.V);
  if(!labels||labels.length!==keys.length||labels.every((l,i)=>l===keys[i]))return SOLIDS[key];
  const m={};keys.forEach((k,i)=>m[k]=labels[i]);
  const V={};keys.forEach(k=>V[m[k]]=def.V[k]);
  const head=def.title.split(' ').slice(0,-1).join(' ');
  return buildSolid(key,{title:head+' '+labels.join(''),V,F:def.F.map(f=>f.map(n=>m[n]))},m);
}

const faceName=f=>fmt(f.names.join(''));
// a given that is not a point: the line or plane the cutting plane is parallel to
const isSpec=g=>!!(g&&g.par);
// «плоскостью KLM» · «плоскостью через K и L, параллельной прямой AC» · «плоскостью через K, параллельной плоскости A₁BD»
function planePhrase(given){
  const pts=given.filter(g=>!isSpec(g)).map(g=>fmt(g.name)),sp=given.find(isSpec);
  if(!sp)return 'плоскостью '+pts.join('');
  const via=pts.length>1?pts.slice(0,-1).join(', ')+' и '+pts[pts.length-1]:pts[0];
  return `плоскостью через ${via}, параллельной ${sp.par==='line'?'прямой':'плоскости'} ${fmt(sp.pts.join(''))}`;
}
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
  // never repeat a vertex or a given point (own tasks may call their points N, P, …)
  const taken=new Set([...Object.keys(st.solid.V),...st.given.map(g=>g.name)]);
  const pool=NAME_POOL.filter(c=>!taken.has(c));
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
  const st={solid,given,points:[],lines:[],log:[],nameIdx:0,parIdx:0,ext:[],parDirs:[]};
  const spec=given.find(isSpec);given=given.filter(g=>!isSpec(g));
  for(const n in solid.V) st.points.push({name:n,p:solid.V[n],kind:'vertex'});
  solid.edges.forEach((e,i)=>{
    const A=solid.V[e.a],B=solid.V[e.b];
    st.lines.push({kind:'edge',name:e.a+e.b,p:A,d:norm(sub(B,A)),L:len(sub(B,A)),edge:i});
  });
  // a given point lies on an edge ({edge, t}) or inside a face ({face, uv}: P = P0 + u·(P1−P0) + v·(Pn−P0))
  const gp=given.map(g=>{
    if(g.vertex!=null)return solid.V[g.vertex];
    if(g.face!=null){const f=solid.faces[g.face],P0=f.pts[0];
      return add(P0,add(mul(sub(f.pts[1],P0),g.uv[0]),mul(sub(f.pts[f.pts.length-1],P0),g.uv[1])));}
    const e=solid.edges[g.edge],A=solid.V[e.a],B=solid.V[e.b];
    return add(A,mul(sub(B,A),g.t[0]/g.t[1]));
  });
  // a plane through a vertex: the vertex itself becomes a given point
  given.forEach((g,i)=>{
    if(g.vertex!=null){const v=st.points.find(q=>q.kind==='vertex'&&q.name===g.vertex);if(v)v.kind='given';return;}
    st.points.push({name:g.name,p:gp[i],kind:'given'});
  });
  // a point on the extension of an edge: the edge is drawn extended from the start
  given.forEach(g=>{if(g.edge!=null&&g.face==null&&g.vertex==null){const t=g.t[0]/g.t[1];if((t<-EPS||t>1+EPS)&&!st.ext.includes(g.edge))st.ext.push(g.edge);}});
  // plane: three points, or points plus a line / plane it is parallel to
  let c;
  if(spec){
    const V=solid.V;if(spec.pts.some(k=>!V[k]))return null;
    // the given line or the sides of the given plane: drawn from the start, edges are already there
    const dirLine=(a,b)=>{let k=st.lines.findIndex(l=>l.kind==='edge'&&onLine(l,V[a])&&onLine(l,V[b]));
      if(k<0){st.lines.push({kind:'given',name:a+b,p:V[a],d:norm(sub(V[b],V[a]))});k=st.lines.length-1;}return k;};
    if(spec.par==='line'){
      if(gp.length!==2)return null;
      st.parDirs=[dirLine(spec.pts[0],spec.pts[1])];
      c=cross(sub(gp[1],gp[0]),sub(V[spec.pts[1]],V[spec.pts[0]]));
    }else{
      if(gp.length!==1)return null;const [a,b,e]=spec.pts,m=spec.pts.length;
      // a triangle of vertices or a whole face: its sides give the directions
      st.parDirs=spec.pts.map((x,k)=>dirLine(x,spec.pts[(k+1)%m]));
      c=cross(sub(V[b],V[a]),sub(V[e],V[a]));
      if(len(c)>1e-4&&Math.abs(dot(norm(c),sub(gp[0],V[a])))<1e-4)return null; // the point lies in that plane
    }
    st.spec=spec;
  }else c=cross(sub(gp[1],gp[0]),sub(gp[2],gp[0]));
  if(len(c)<1e-4) return null;
  const n=norm(c), d=dot(n,gp[0]);
  st.plane={n,d};
  if(spec&&spec.par==='line'&&Math.abs(dot(n,solid.V[spec.pts[0]])-d)<EPS)return null; // the line lies in the plane itself
  for(const f of solid.faces){
    if(gp.length===3&&gp.every(p=>inFacePlane(f,p))) return null;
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
  if(i===j) return {ok:false,dup:true,msg:'Выбери две разные точки.'};
  const P=st.points[i].p,Q=st.points[j].p;
  const k=findLine(st,P,Q);
  if(k>=0) return {ok:false,dup:true,msg:`Через ${pname(st,i)} и ${pname(st,j)} уже проходит прямая ${lname(st.lines[k])}.`};
  st.lines.push({kind:'user',name:st.points[i].name+st.points[j].name,p:P,d:norm(sub(Q,P))});
  st.log.push(`Прямая ${pname(st,i)}${pname(st,j)}`);
  return {ok:true,msg:`Проведена прямая ${pname(st,i)}${pname(st,j)}.`};
}
const FAR=30;
function addCross(st,a,b){
  if(a===b) return {ok:false,dup:true,msg:'Выбери две разные прямые.'};
  const l1=st.lines[a],l2=st.lines[b],r=lineInter(l1,l2);
  const nm=`${lname(l1)} и ${lname(l2)}`;
  if(r.type==='same') return {ok:false,dup:true,msg:`${nm} — это одна и та же прямая.`};
  if(r.type==='parallel') return {ok:false,msg:`Прямые ${nm} параллельны: точки пересечения нет.`};
  if(r.type==='skew') return {ok:false,msg:`Прямые ${nm} скрещиваются: они не лежат в одной плоскости. На рисунке они пересекаются, а в пространстве нет.`};
  if(len(r.p)>FAR) return {ok:false,dup:true,msg:`Прямые ${nm} пересекаются очень далеко от чертежа — так строить неудобно. Поищи другой путь.`};
  const ex=findPoint(st,r.p);
  if(ex>=0) return {ok:false,dup:true,msg:`Это точка ${pname(st,ex)}, она уже есть.`};
  const name=nextName(st);
  st.points.push({name,p:r.p,kind:'built'});
  for(const l of [l1,l2]) if(l.kind==='edge'){const t=dot(sub(r.p,l.p),l.d);if((t<-EPS||t>l.L+EPS)&&!st.ext.includes(l.edge))st.ext.push(l.edge);}
  st.log.push(`${lname(l1)} ∩ ${lname(l2)} = ${fmt(name)}`);
  return {ok:true,msg:`Найдена точка ${fmt(name)} = ${lname(l1)} ∩ ${lname(l2)}.`+(len(r.p)>6?' Она далеко от фигуры: уменьши масштаб кнопкой «−», чтобы её увидеть.':'')};
}
function addPar(st,i,li){
  const P=st.points[i].p,l=st.lines[li];
  if(onLine(l,P)) return {ok:false,dup:true,msg:`Точка ${pname(st,i)} уже лежит на прямой ${lname(l)}.`};
  const k=findLine(st,P,add(P,l.d));
  if(k>=0) return {ok:false,dup:true,msg:`Такая прямая уже есть: ${lname(st.lines[k])}.`};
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
    if(f) return {type:'line',goal:`Соедини точки ${pname(st,i)} и ${pname(st,j)}: они в одной грани`,args:[i,j],why:`Точки ${pname(st,i)} и ${pname(st,j)} лежат в одной грани ${faceName(f)}. Соедини их: это сторона сечения.`,hl:{points:[i,j],lines:[]}};
  }
  // 2. section line in a face plane meets an edge of that face
  for(const li of alphaLines)for(const fi of lineFaces(li))for(const ei of S.faceEdges[fi]){
    if(ei===li) continue;
    const r=lineInter(st.lines[li],st.lines[ei]);
    if(r.type==='point'&&inSeg(ei,r.p)&&findPoint(st,r.p)<0)
      return {type:'cross',goal:`Отметь, где прямая ${lname(st.lines[li])} пересекает ребро ${lname(st.lines[ei])}`,args:[li,ei],why:`Прямая ${lname(st.lines[li])} лежит в плоскости грани ${faceName(S.faces[fi])} и пересекает ребро ${lname(st.lines[ei])}. Нажми точно туда, где они пересекаются: это вершина сечения.`,hl:{points:[],lines:[li,ei]}};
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
      if(hit) return {type:'line',goal:`Проведи прямую через точки ${pname(st,i)} и ${pname(st,j)}`,args:[i,j],why:`Точки ${pname(st,i)} и ${pname(st,j)} лежат и в плоскости сечения, и в плоскости грани ${faceName(f)}. Проведи прямую ${pname(st,i)}${pname(st,j)}: она пересечёт рёбра этой грани.`,hl:{points:[i,j],lines:[]}};
    }
  }
  // 3b. the plane is parallel to a given line (or plane): in a face parallel to that line the section
  // runs parallel to it (a plane through a line parallel to α meets α along a parallel line)
  for(const di of st.parDirs||[]){
    const D=st.lines[di];
    for(const i of surf){
      const P=st.points[i].p;
      for(const f of S.faces){
        if(!insideFace(f,P)||Math.abs(dot(f.n,D.d))>EPS) continue;
        if(findLine(st,P,add(P,D.d))>=0) continue;
        if(alphaLines.some(k=>onLine(st.lines[k],P)&&inFacePlane(f,st.lines[k].p)&&inFacePlane(f,add(st.lines[k].p,st.lines[k].d)))) continue;
        const own=inFacePlane(f,D.p)&&inFacePlane(f,add(D.p,D.d));
        const why=st.spec.par==='line'
          ?`Плоскость сечения параллельна прямой ${lname(D)}. Грань ${faceName(f)} ${own?'содержит':'параллельна'} ${lname(D)}, поэтому пересекает плоскость сечения по прямой, параллельной ${lname(D)}. Через ${pname(st,i)} проведи прямую, параллельную ${lname(D)}.`
          :`Плоскость сечения параллельна плоскости ${fmt(st.spec.pts.join(''))}. ${own?`Грань ${faceName(f)} пересекает плоскость ${fmt(st.spec.pts.join(''))} по прямой ${lname(D)}`:`Прямая ${lname(D)} лежит в плоскости ${fmt(st.spec.pts.join(''))} и параллельна грани ${faceName(f)}`} — значит, и сечение идёт по грани параллельно ${lname(D)}. Через ${pname(st,i)} проведи прямую, параллельную ${lname(D)}.`;
        return {type:'par',parGiven:true,goal:`Через ${pname(st,i)} проведи прямую, параллельную ${lname(D)}`,args:[i,di],why,hl:{points:[i],lines:[di]}};
      }
    }
  }
  // 4. parallel faces
  for(const li of alphaLines)for(const fi of lineFaces(li)){
    const F=S.faces[fi];
    for(const G of S.faces){
      if(len(cross(F.n,G.n))>EPS||Math.abs(dot(F.n,G.pts[0])-F.d)<EPS) continue;
      // any plane point inside the parallel face works, a point inside the face (not on an edge) too
      for(const i of alpha){
        const P=st.points[i].p;
        if(!insideFace(G,P)) continue;
        if(alphaLines.some(k=>onLine(st.lines[k],P)&&inFacePlane(G,add(st.lines[k].p,st.lines[k].d))&&inFacePlane(G,st.lines[k].p))) continue;
        if(findLine(st,P,add(P,st.lines[li].d))>=0) continue;
        return {type:'par',goal:`Через ${pname(st,i)} проведи прямую, параллельную ${lname(st.lines[li])}`,args:[i,li],why:`Грани ${faceName(F)} и ${faceName(G)} параллельны, а плоскость пересекает параллельные плоскости по параллельным прямым. Через ${pname(st,i)} проведи прямую, параллельную ${lname(st.lines[li])}.`,hl:{points:[i],lines:[li]}};
      }
    }
  }
  // 4b. a section line parallel to an edge: in a face with that edge, the section runs parallel to it
  // (a line of the plane ∥ an edge ⇒ the plane meets every plane through that edge along a parallel)
  for(const li of alphaLines){
    const l=st.lines[li];
    for(let ei=0;ei<st.lines.length;ei++){
      const e=st.lines[ei];
      if(e.kind!=='edge'||len(cross(l.d,e.d))>EPS||onPlane(st,e.p)) continue;
      for(const fi of S.edges[e.edge].faces){
        const G=S.faces[fi];
        for(const i of alpha){
          const P=st.points[i].p;
          if(!insideFace(G,P)) continue;
          if(alphaLines.some(k=>onLine(st.lines[k],P)&&inFacePlane(G,st.lines[k].p)&&inFacePlane(G,add(st.lines[k].p,st.lines[k].d)))) continue;
          if(findLine(st,P,add(P,e.d))>=0) continue;
          return {type:'par',goal:`Через ${pname(st,i)} проведи прямую, параллельную ребру ${lname(e)}`,args:[i,ei],why:`Прямая ${lname(l)} лежит в плоскости сечения и параллельна ребру ${lname(e)}, а ребро ${lname(e)} лежит в грани ${faceName(G)}. Поэтому сечение пересекает грань ${faceName(G)} по прямой, параллельной ${lname(e)}. Через ${pname(st,i)} проведи такую прямую.`,hl:{points:[i],lines:[li,ei]}};
        }
      }
    }
  }
  // 5. trace: section line meets the extension of an edge in the same face plane
  // near traces first; a far one (the section line almost parallel to the edge) only when nothing else is left
  let best=null;
  for(const lim of [7,11]){if(best)break;
  for(const li of alphaLines)for(const fi of lineFaces(li))for(const ei of S.faceEdges[fi]){
    if(ei===li) continue;
    const r=lineInter(st.lines[li],st.lines[ei]);
    if(r.type!=='point'||inSeg(ei,r.p)||len(r.p)>lim||findPoint(st,r.p)>=0) continue;
    const other=S.edges[st.lines[ei].edge].faces.find(g=>g!==fi);
    const G=S.faces[other];
    const score=alpha.some(k=>inFacePlane(G,st.points[k].p))?1:0;
    if(!best||score>best.score) best={score,li,ei,fi,G};
  }}
  if(best){
    const X=lname(st.lines[best.li]),E=lname(st.lines[best.ei]),F=faceName(S.faces[best.fi]);
    // the trace takes two moves, like on paper: first extend the edge, then mark the crossing
    if(!st.ext.includes(st.lines[best.ei].edge))
      return {type:'ext',goal:`Продли ребро ${E}, чтобы оно встретило прямую ${X}`,args:[best.ei],why:`Прямая ${X} лежит в плоскости грани ${F}. В этой же плоскости лежит ребро ${E}, и они не параллельны, но встречаются за пределами грани. Продли ребро ${E}: нажми на него.`,hl:{points:[],lines:[best.li,best.ei]}};
    return {type:'cross',trace:true,goal:`Отметь, где продолжение ребра ${E} встречает прямую ${X}`,args:[best.li,best.ei],why:`Продолжение ребра ${E} и прямая ${X} лежат в одной плоскости ${F}, значит, пересекаются. Нажми туда, где они встречаются. Эта точка лежит и в плоскости грани ${faceName(best.G)}, через неё можно перейти в соседнюю грань.`,hl:{points:[],lines:[best.li,best.ei]}};
  }
  return innerProjection(st);
}

// ---------- method of inner projection: used only when rules and traces give nothing ----------
// Section points are projected onto the base (from the apex S of a pyramid, along the lateral edges
// of a prism). In the base the projections give an auxiliary point O′; lifted back, it gives O on PQ,
// and the line RO meets the lateral edge at the wanted vertex T. Every move is a line through two
// points, a parallel or an intersection of two coplanar lines — all available to the student.
function interLines(p1,d1,p2,d2){const r=lineInter({p:p1,d:norm(d1)},{p:p2,d:norm(d2)});return r.type==='point'?r.p:null;}
// у призмы и усечённой пирамиды два основания: проектируем на нижнее, а если точек не хватает — на верхнее
function innerProjection(st){
  return innerOn(st,0)||((SOLID_DEFS[st.solid.key]||{}).type==='pyramid'?null:innerOn(st,1));
}
function innerOn(st,bi){
  const S=st.solid,V=S.V,base=S.faces[bi],kind=(SOLID_DEFS[S.key]||{}).type;
  const cut=kind==='frustum';
  if(kind!=='prism'&&kind!=='pyramid'&&!cut)return null;
  const pyr=kind==='pyramid'||cut;
  // roles by the original letters, so that a solid with the task's own letters works the same
  // у усечённой пирамиды проектируют из точки, где сходятся продолжения боковых рёбер
  const R=k=>(S.canon&&S.canon[k])||k,AP=cut?interLines(V[R('A')],sub(V[R('A1')],V[R('A')]),V[R('B')],sub(V[R('B1')],V[R('B')])):V[R('S')];
  if(!AP&&pyr)return null;
  const corners=cut&&['A','A1','B','B1'].map(R);
  const top=new Set(Object.keys(SOLID_DEFS[S.key].V).filter(k=>k.endsWith('1')).map(R));
  const lateral=S.faces.filter((f,fi)=>fi>0&&(pyr&&!cut||(f.names.some(n=>top.has(n))&&f.names.some(n=>!top.has(n)))));
  const latEdge=pyr?-1:st.lines.findIndex(l=>l.kind==='edge'&&len(cross(l.d,norm(sub(V[R('A1')],V[R('A')]))))<EPS);
  const latDir=pyr?null:norm(sub(V[R('A1')],V[R('A')]));
  const inBase=p=>inFacePlane(base,p),cap=kind==='pyramid'?null:S.faces[1-bi],inCap=p=>!!cap&&insideFace(cap,p);
  const latFace=p=>lateral.find(f=>inFacePlane(f,p));
  const projDir=p=>pyr?sub(p,AP):latDir;
  const baseEdgeOf=f=>{for(let k=0;k<f.names.length;k++){const a=f.names[k],b=f.names[(k+1)%f.names.length];if(inBase(V[a])&&inBase(V[b]))return [a,b];}return null;};
  const proj=p=>{if(inBase(p))return p;const f=latFace(p);
    if(!f){if(!inCap(p))return null;const d=projDir(p),k=dot(base.n,d);return Math.abs(k)<EPS?null:add(p,mul(d,(base.d-dot(base.n,p))/k));}
    const be=baseEdgeOf(f);return be?interLines(p,projDir(p),V[be[0]],sub(V[be[1]],V[be[0]])):null;};
  const far=p=>!p||len(p)>9;
  const alpha=st.points.map((q,i)=>i).filter(i=>{const p=st.points[i].p;return onPlane(st,p)&&(inBase(p)||latFace(p)||inCap(p))&&!(pyr&&len(sub(p,AP))<EPS);}).slice(0,7);
  // lateral edges that should carry a section vertex which is not built yet
  const targets=[];
  S.edges.forEach((e,ei)=>{
    const A=V[e.a],B=V[e.b],bA=inBase(A),bB=inBase(B);if(bA===bB)return;
    const X=bA?A:B,Y=bA?B:A,Xn=bA?e.a:e.b;
    for(const t of st.truth)if(findPoint(st,t)<0&&len(cross(sub(t,X),sub(Y,X)))<1e-6)targets.push({t,X,Y,Xn,ei});
  });
  // вершин на самих боковых рёбрах нет: берём точку, где плоскость сечения встречает продолжение бокового ребра
  S.edges.forEach((e,ei)=>{
    const A=V[e.a],B=V[e.b],bA=inBase(A),bB=inBase(B);if(bA===bB)return;
    const X=bA?A:B,Y=bA?B:A,Xn=bA?e.a:e.b,r=sub(Y,X),k=dot(st.plane.n,r);if(Math.abs(k)<EPS)return;
    const u=(st.plane.d-dot(st.plane.n,X))/k,t=add(X,mul(r,u));
    if(u>-EPS&&u<1+EPS||len(t)>11||findPoint(st,t)>=0)return;
    targets.push({t,X,Y,Xn,ei,out:true});
  });
  for(const tg of targets)for(const P of alpha)for(const Q of alpha)for(const R of alpha){
    if(P>=Q||R===P||R===Q)continue;
    const pP=st.points[P].p,pQ=st.points[Q].p,pR=st.points[R].p;
    const P1=proj(pP),Q1=proj(pQ),R1=proj(pR);
    if(far(P1)||far(Q1)||far(R1)||len(sub(P1,Q1))<1e-4||len(sub(R1,tg.X))<1e-4)continue;
    const O1=interLines(P1,sub(Q1,P1),tg.X,sub(R1,tg.X));if(far(O1))continue;
    const O=pyr?interLines(AP,sub(O1,AP),pP,sub(pQ,pP)):interLines(O1,latDir,pP,sub(pQ,pP));if(far(O)||len(sub(O,pR))<1e-4)continue;
    const T=interLines(pR,sub(O,pR),tg.X,sub(tg.Y,tg.X));if(!T||len(sub(T,tg.t))>1e-5)continue;
    return innerStep(st,{pyr,AP,cut:corners,latDir,latEdge,P,Q,R,P1,Q1,R1,O1,O,tg,baseEdgeOf,latFace,inBase,cap});
  }
  return null;
}
// the first construction of the chain that is not on the drawing yet
function innerStep(st,c){
  const apex=c.pyr?findPoint(st,c.AP):-1,AN=c.pyr&&apex>=0?st.points[apex].name:'S',V={...st.solid.V,S:c.AP},pt=p=>findPoint(st,p),nm=i=>pname(st,i);
  const mk=(type,args,goal,why,lines,points)=>({type,inner:true,args,goal,why,hl:{lines:lines||[],points:points||[]}});
  const lineIdx=(p,q)=>findLine(st,p,q);
  if(c.cut&&apex<0){
    const E=[[0,1],[2,3]].map(([a,b])=>st.lines.findIndex(l=>l.kind==='edge'&&onLine(l,V[c.cut[a]])&&onLine(l,V[c.cut[b]])));
    for(const e of E)if(!st.ext.includes(st.lines[e].edge))return mk('ext',[e],'Продли боковое ребро','Продолжения боковых рёбер усечённой пирамиды сходятся в одной точке — вершине полной пирамиды. Из неё и будем проектировать на основание.',[e]);
    return mk('cross',E,'Отметь вершину полной пирамиды',`Продолжения рёбер ${lname(st.lines[E[0]])} и ${lname(st.lines[E[1]])} лежат в одной боковой грани. Их общая точка — вершина полной пирамиды.`,E);
  }
  // a line that projects point p onto the base: through the apex, or parallel to the lateral edges
  const projLine=p=>c.pyr?lineIdx(V.S,p):findLine(st,p,add(p,c.latDir));
  const needProjLine=(i,label)=>{
    const p=st.points[i].p;
    if(projLine(p)>=0)return null;
    if(c.pyr)return mk('line',[pt(V.S),i],'Спроецируй точку на основание',`Проведи прямую ${fmt(AN)}${nm(i)}. ${c.latFace(p)?'Она лежит в боковой грани вместе с ребром основания и пересечёт его':'Она пересечёт плоскость другого основания'} — так получится проекция ${label} на основание.`,[],[pt(V.S),i]);
    return mk('par',[i,c.latEdge],'Спроецируй точку на основание',`Через ${nm(i)} проведи прямую, параллельную боковым рёбрам. ${c.latFace(p)?'Она лежит в боковой грани и пересечёт ребро основания':'Она пересечёт плоскость другого основания'} — это будет проекция ${label} на основание.`,[c.latEdge],[i]);
  };
  // the projection point: crossing of the projecting line with the base edge of the lateral face
  const needProjPoint=(i,P1,label)=>{
    if(pt(P1)>=0||c.inBase(st.points[i].p))return null;
    if(!c.latFace(st.points[i].p)){
      // точка внутри другого основания: в плоскости через неё и боковое ребро XY основания дают параллельные прямые
      const p=st.points[i].p,e=st.solid.edges.find(e=>c.inBase(V[e.a])!==c.inBase(V[e.b])&&len(sub(V[c.inBase(V[e.a])?e.b:e.a],p))>1e-4),X=c.inBase(V[e.a])?e.a:e.b,Y=X===e.a?e.b:e.a;
      const top=lineIdx(V[Y],p),lat=fmt(X+Y);
      if(top<0)return mk('line',[pt(V[Y]),i],'Проведи вспомогательную прямую в другом основании',`Соедини ${fmt(Y)} и ${nm(i)}. Плоскость через эту прямую и ребро ${lat} поможет найти проекцию ${label}.`,[],[pt(V[Y]),i]);
      const d=st.lines[top].d,low=findLine(st,V[X],add(V[X],d));
      if(low<0)return mk('par',[pt(V[X]),top],'Проведи параллельную прямую в основании',`Основания параллельны, поэтому плоскость через ребро ${lat} и ${nm(i)} пересекает их по параллельным прямым. Через ${fmt(X)} проведи прямую, параллельную ${lname(st.lines[top])}.`,[top],[pt(V[X])]);
      return mk('cross',[projLine(p),low],'Отметь проекцию точки на основание',`Проектирующая прямая и ${lname(st.lines[low])} лежат в одной плоскости. Их пересечение — проекция ${label}.`,[projLine(p),low]);
    }
    const be=c.baseEdgeOf(c.latFace(st.points[i].p)),ei=st.lines.findIndex(l=>l.kind==='edge'&&onLine(l,V[be[0]])&&onLine(l,V[be[1]]));
    const l=st.lines[ei],t=dot(sub(P1,l.p),l.d);
    if((t<-EPS||t>l.L+EPS)&&!st.ext.includes(l.edge))return mk('ext',[ei],'Продли ребро основания',`Проекция ${label} попадает на продолжение ребра ${lname(l)}. Продли его.`,[ei]);
    return mk('cross',[projLine(st.points[i].p),ei],'Отметь проекцию точки на основание',`Проектирующая прямая и ребро ${lname(l)} лежат в одной боковой грани. Их пересечение — проекция ${label}.`,[projLine(st.points[i].p),ei]);
  };
  for(const [i,P1] of [[c.P,c.P1],[c.Q,c.Q1],[c.R,c.R1]]){
    if(c.inBase(st.points[i].p))continue;
    const a=needProjLine(i,'точки '+nm(i))||needProjPoint(i,P1,'точки '+nm(i));if(a)return a;
  }
  const iP1=pt(c.P1),iQ1=pt(c.Q1),iR1=pt(c.R1),iX=pt(c.tg.X);
  if(lineIdx(c.P1,c.Q1)<0)return mk('line',[iP1,iQ1],'Соедини проекции в основании',`Проекции ${nm(iP1)} и ${nm(iQ1)} лежат в плоскости основания — соедини их.`,[],[iP1,iQ1]);
  if(lineIdx(c.tg.X,c.R1)<0)return mk('line',[iX,iR1],'Проведи вспомогательную прямую в основании',`Соедини ${nm(iX)} с проекцией ${nm(iR1)}. Плоскость, проходящая через эту прямую и боковое ребро, содержит и точку ${nm(c.R)} — в ней и найдём вершину.`,[],[iX,iR1]);
  if(pt(c.O1)<0)return mk('cross',[lineIdx(c.P1,c.Q1),lineIdx(c.tg.X,c.R1)],'Найди вспомогательную точку в основании',`Прямые ${lname(st.lines[lineIdx(c.P1,c.Q1)])} и ${lname(st.lines[lineIdx(c.tg.X,c.R1)])} лежат в плоскости основания — отметь, где они пересекаются.`,[lineIdx(c.P1,c.Q1),lineIdx(c.tg.X,c.R1)]);
  const iO1=pt(c.O1);
  if(projLine(c.O1)<0){
    if(c.pyr)return mk('line',[pt(V.S),iO1],'Перенеси вспомогательную точку в плоскость сечения',`Проведи прямую ${fmt(AN)}${nm(iO1)}. Она лежит в одной плоскости с прямой ${nm(c.P)}${nm(c.Q)}.`,[],[pt(V.S),iO1]);
    return mk('par',[iO1,c.latEdge],'Перенеси вспомогательную точку в плоскость сечения',`Через ${nm(iO1)} проведи прямую, параллельную боковым рёбрам. Она лежит в одной плоскости с прямой ${nm(c.P)}${nm(c.Q)}.`,[c.latEdge],[iO1]);
  }
  const pq=st.points[c.P].p,qq=st.points[c.Q].p;
  if(lineIdx(pq,qq)<0)return mk('line',[c.P,c.Q],'Проведи прямую через две точки сечения',`Прямая ${nm(c.P)}${nm(c.Q)} лежит в плоскости сечения (не обязательно в грани): через неё найдём точку сечения внутри фигуры.`,[],[c.P,c.Q]);
  if(pt(c.O)<0)return mk('cross',[projLine(c.O1),lineIdx(pq,qq)],'Найди точку сечения внутри фигуры',`Поднятая прямая и ${nm(c.P)}${nm(c.Q)} лежат в одной плоскости — их пересечение лежит в плоскости сечения.`,[projLine(c.O1),lineIdx(pq,qq)]);
  const iO=pt(c.O),rr=st.points[c.R].p;
  if(lineIdx(rr,c.O)<0)return mk('line',[c.R,iO],'Проведи прямую к боковому ребру',`Прямая ${nm(c.R)}${nm(iO)} лежит в плоскости сечения и в одной плоскости с боковым ребром — она его пересечёт.`,[],[c.R,iO]);
  const ei=c.tg.ei;
  if(c.tg.out){
    const el=st.lines[ei];
    if(!st.ext.includes(el.edge))return mk('ext',[ei],'Продли боковое ребро',`Прямая ${nm(c.R)}${nm(iO)} встретит ребро ${lname(el)} за пределами фигуры. Продли его.`,[ei]);
    return mk('cross',[lineIdx(rr,c.O),ei],'Найди точку на продолжении бокового ребра',`Отметь, где ${nm(c.R)}${nm(iO)} пересекает продолжение ребра ${lname(el)}. Это точка плоскости сечения, и она лежит в плоскостях двух боковых граней — через неё найдём вершины.`,[lineIdx(rr,c.O),ei]);
  }
  return mk('cross',[lineIdx(rr,c.O),ei],'Найди вершину сечения на боковом ребре',`Отметь, где ${nm(c.R)}${nm(iO)} пересекает ребро ${lname(st.lines[ei])}: это вершина сечения.`,[lineIdx(rr,c.O),ei]);
}
function extendEdge(st,li){
  const l=st.lines[li];
  if(!l||l.kind!=='edge') return {ok:false,msg:'Продлевать нужно рёбра. Построенные прямые и так бесконечные.'};
  if(st.ext.includes(l.edge)) return {ok:false,dup:true,msg:`Ребро ${lname(l)} уже продлено.`};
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
  const c={steps:0,tr:0,par:0,n:st.truth.length,clean:cleanSection(st)};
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
// a random task should not be a borderline one: the plane misses every vertex of the solid
// and no side of the section is so short that its two ends merge on the drawing
function cleanSection(st){
  const S=st.solid,T=st.truth;
  if(Object.values(S.V).some(p=>Math.abs(dot(st.plane.n,p)-st.plane.d)<1e-6))return false;
  return T.every((p,i)=>len(sub(T[(i+1)%T.length],p))>=0.15);
}
// difficulty: traces weigh most, then parallels, then polygon size.
// The cuts depend on the solid: a tetrahedron never gets more than a quadrilateral with one trace,
// so for it «easy» is the parallel, «hard» the trace and «medium» a mix of both.
// A solid without its own entry is matched by shape: a triangular pyramid is like the tetrahedron,
// a triangular prism like the prism, everything bigger like the cube.
const LEVEL_CUTS={cube:[3,5],pyr4:[3,5],prism:[2,4],tetra:[2,2]};
function levelCuts(key){
  if(LEVEL_CUTS[key])return LEVEL_CUTS[key];
  const S=SOLIDS[key];if(!S)return [3,5];
  const m=S.faces[0].pts.length,pyr=S.def.type?S.def.type==='pyramid':S.faces.length===m+1;
  return m>3?[3,5]:pyr?[2,2]:[2,4];
}
function levelOf(c,key){const sc=2*c.tr+c.par+(c.n-3),k=levelCuts(key);return sc<=k[0]?0:sc<=k[1]?1:2;}
// a random task never takes more moves than this
const MAX_TASK_STEPS=24;
function makeTask(key,level,rnd=Math.random){
  const S=SOLIDS[key]; let best=null;
  for(let tries=0;tries<600;tries++){
    const ids=[];while(ids.length<3){const e=Math.floor(rnd()*S.edges.length);if(!ids.includes(e))ids.push(e);}
    const given=ids.map((e,i)=>({edge:e,t:TS[Math.floor(rnd()*TS.length)],name:'KLM'[i]}));
    const c=solveProfile(S,given);
    if(!c||c.steps<1||c.steps>MAX_TASK_STEPS||!c.clean) continue;
    const diff=Math.abs(levelOf(c,key)-level);
    if(diff===0) return given;
    if(!best||diff<best.diff) best={given,diff};
  }
  return best&&best.given;
}
// a random task whose solution needs (need) and does not need (avoid) given techniques: 'par', 'ext'
// a random point strictly inside face fi (for triangles u+v stays below 1)
const UV=[1/4,1/3,1/2,2/3,3/4];
function randFaceGiven(S,fi,name,rnd){
  const tri=S.faces[fi].pts.length===3;let u,v;
  do{u=UV[Math.floor(rnd()*5)];v=UV[Math.floor(rnd()*5)];}while(tri&&u+v>0.8);
  return {face:fi,uv:[u,v],name};
}
// g.faces — how many of the three points lie inside faces (default 0)
// g.extPt — one point lies on the extension of an edge; g.parLine / g.parPlane — the plane goes through
// two points parallel to a line through two vertices / through one point parallel to a plane of three vertices
const EXT_TS=[[-1,2],[3,2],[-1,1],[2,1]];
function randSpec(S,kind,rnd){
  const V=Object.keys(S.V),pick=()=>V[Math.floor(rnd()*V.length)];
  // lines and planes the way textbooks give them: an edge, a face diagonal, a face, a triangle of vertices
  const inFace=(...ks)=>S.faces.some(f=>ks.every(k=>f.names.includes(k)));
  for(let k=0;k<50;k++){
    if(kind==='line'){const a=pick(),b=pick();if(a!==b&&inFace(a,b))return {par:'line',pts:[a,b],name:''};}
    else if(rnd()<0.4){const f=S.faces[Math.floor(rnd()*S.faces.length)];return {par:'plane',pts:f.names.slice(),name:''};}
    else{const a=pick(),b=pick(),c=pick();if(a!==b&&b!==c&&a!==c&&inFace(a,b)&&inFace(b,c)&&inFace(a,c)&&!inFace(a,b,c))return {par:'plane',pts:[a,b,c],name:''};}
  }
  return null;
}
function makeSkillTask(g,rnd=Math.random){
  for(let tries=0;tries<2500;tries++){
    const key=g.solids[Math.floor(rnd()*g.solids.length)],S=SOLIDS[key];
    const np=g.parPlane?1:g.parLine?2:3;
    const ids=[];while(ids.length<np){const e=Math.floor(rnd()*S.edges.length);if(!ids.includes(e))ids.push(e);}
    const nf=g.faces||0,fids=[];while(fids.length<nf){const f=Math.floor(rnd()*S.faces.length);if(!fids.includes(f))fids.push(f);}
    const given=ids.map((e,i)=>i<nf?randFaceGiven(S,fids[i],'KLM'[i],rnd):({edge:e,t:(g.extPt&&i===np-1?EXT_TS:TS)[Math.floor(rnd()*(g.extPt&&i===np-1?EXT_TS:TS).length)],name:'KLM'[i]}));
    if(g.parLine||g.parPlane){const sp=randSpec(S,g.parLine?'line':'plane',rnd);if(!sp)continue;given.push(sp);}
    const st=newState(S,given);if(!st||!cleanSection(st))continue;
    if(g.extPt&&st.given.some(x=>x.edge!=null&&len(st.points.find(q=>q.name===x.name).p)>3.2))continue; // the point stays near the drawing
    const types=[];let ok=false;
    for(let n=0;n<60;n++){const a=nextAction(st);if(!a)break;if(a.type==='done'){ok=true;break;}types.push(a.type);if(a.inner)types.push('inner');if(a.parGiven)types.push('pg');if(!runAction(st,a).ok)break;}
    if((g.parLine||g.parPlane)&&!types.includes('pg'))continue;
    if(!ok||types.length<2)continue;
    if(g.need.every(x=>types.includes(x))&&!(g.avoid||[]).some(x=>types.includes(x)))return {solid:key,given};
  }
  return null;
}
// a point inside a face, the face named by its vertices ('ABB1A1'): uv as in newState
function faceGiven(solid,faceName,u,v,name){
  const fi=solid.faces.findIndex(f=>f.names.join('')===faceName);
  return {face:fi,uv:[u,v],name,faceName};
}
// a given from a lesson spec: [a, b, [p,q], name] on an edge or {f, u, v, n} inside a face
// {par:'line'|'plane', pts:[вершины]} — плоскость параллельна прямой или плоскости через эти вершины
// уже готовая точка задачи ({edge,t} / {face,uv} / {vertex}) идёт как есть
const givenOf=(solid,g)=>Array.isArray(g)?edgeGiven(solid,...g):g.par?{name:'',...g}:(g.edge!=null&&g.t||g.uv||g.vertex!=null)?g:faceGiven(solid,g.f,g.u,g.v,g.n);
function edgeGiven(solid,a,b,t,name){
  const E=solid.edges,i=E.findIndex(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a));
  return {edge:i,t:E[i].a===a?t:[t[1]-t[0],t[1]],name,from:a,to:b,r:t};
}
const PRESETS={
  theory:{solid:'cube',title:'Пример из теории',
    given:()=>[edgeGiven(SOLIDS.cube,'A','A1',[2,3],'K'),edgeGiven(SOLIDS.cube,'B','B1',[1,4],'L'),edgeGiven(SOLIDS.cube,'C','D',[1,2],'M')]}
};

// exact values a lesson step can ask about; the model cube has edge 2, a lesson states its own edge length
// ratio: in what ratio the section divides edge x.of, counted from its first letter
function sectionValue(st,x){
  const k=(x.edge||2)/2,T=st.truth,n=T.length;
  if(x.ask==='area'){let c=[0,0,0];for(let i=0;i<n;i++)c=add(c,cross(T[i],T[(i+1)%n]));return len(c)/2*k*k;}
  if(x.ask==='perimeter'){let p=0;for(let i=0;i<n;i++)p+=len(sub(T[i],T[(i+1)%n]));return p*k;}
  if(x.ask==='sides')return n;
  if(x.ask==='ratio'){const V=st.solid.V,m=x.of.match(/^([A-Z]1?)([A-Z]1?)$/);if(!m)return NaN;const A=V[m[1]],B=V[m[2]],L=len(sub(B,A));
    const t=T.map(p=>dot(sub(p,A),sub(B,A))/L/L).find((t,i)=>t>EPS&&t<1-EPS&&len(cross(sub(T[i],A),sub(B,A)))<1e-6);return t==null?NaN:t/(1-t);}
  return NaN;
}
function cloneState(st){const s=structuredClone({...st,solid:null});s.solid=st.solid;return s;}
function remainingSteps(st){
  const s=cloneState(st);
  for(let n=0;n<60;n++){const a=nextAction(s);if(!a)return -1;if(a.type==='done')return n;const r=runAction(s,a);if(!r.ok)return -1;}
  return -1;
}
const isSolved=st=>st.truth.every(t=>findPoint(st,t)>=0);
const sharedPlanes=(st,P,Q)=>st.solid.faces.filter(f=>inFacePlane(f,P)&&inFacePlane(f,Q));
// Оценка верного построения (snap — сколько точек и прямых было до него). Любое верное построение — не ошибка:
// good — оно лежит в плоскости сечения или прямо ведёт к её точке; остальное — вспомогательное, просто пояснение.
function judgeBuild(st,snap){
  const inPl=l=>onPlane(st,l.p)&&onPlane(st,add(l.p,l.d));
  const newP=st.points.slice(snap.np),newL=st.lines.slice(snap.nl);
  const ext=st.ext.filter(e=>!snap.ext.includes(e)).map(e=>st.lines.find(l=>l.kind==='edge'&&l.edge===e));
  if(newP.some(q=>onPlane(st,q.p)))return {good:true,note:''};
  const own=newL.find(inPl);
  if(own){const inner=!sharedPlanes(st,own.p,add(own.p,own.d)).length;return {good:true,inner,note:inner?' Она лежит в плоскости сечения, но идёт внутри фигуры: стороной сечения не будет, а как вспомогательная пригодится — её можно пересекать с другими прямыми.':''};}
  if(newP.length)return {good:false,note:' Это вспомогательная точка: в плоскости сечения она не лежит, но через неё можно найти нужную.'};
  const sec=st.lines.slice(0,snap.nl).filter(inPl);
  for(const l of [...newL,...ext]){
    const q=sec.find(q=>{const r=lineInter(l,q);return r.type==='point'&&len(r.p)<=FAR&&findPoint(st,r.p)<0;}); // уже отмеченное пересечение нового не даст
    if(q)return {good:true,note:` ${l.kind==='edge'?'Ребро':'Прямая'} ${lname(l)} лежит в одной плоскости с прямой ${lname(q)} — их можно пересечь.`};
  }
  if(newL.length)return {good:false,note:' Это вспомогательная прямая: в плоскости сечения она не лежит. Её можно пересекать с прямыми, которые лежат с ней в одной плоскости.'};
  if(ext.some(l=>sec.some(q=>{const r=lineInter(l,q);return r.type==='point'&&findPoint(st,r.p)>=0;})))return {good:false,note:' Его пересечение с прямой сечения уже отмечено. Новую точку даст другая прямая.'};
  return {good:false,note:' Пересечь его пока не с чем: пригодится прямая сечения в той же плоскости.'};
}
const POLY_NAMES=['','','','треугольник','четырёхугольник','пятиугольник','шестиугольник','семиугольник','восьмиугольник'];
const sectionName=st=>{
  const n=st.truth.map(t=>{const i=findPoint(st,t);return i>=0?fmt(st.points[i].name):'?';});
  // start from the first point of the task, so it reads «KLMN…» rather than «XKTL…»
  const g=st.given.filter(x=>!isSpec(x)).map(x=>fmt(x.name)),k=n.findIndex(x=>x===g[0]);
  return (k>0?[...n.slice(k),...n.slice(0,k)]:n).join('');
};
if(typeof module!=='undefined')module.exports={judgeBuild,innerProjection,cleanSection,checkSelection,sectionValue,isSpec,planePhrase,SOLID_NAMES,cloneState,insideFace,add,fmt,symmetries,relabeledSolid,buildSolid,faceGiven,givenOf,makeSkillTask,edgeGiven,extendEdge,SOLIDS,SOLID_DEFS,PRESETS,newState,nextAction,runAction,makeTask,solveProfile,levelOf,remainingSteps,isSolved,addLine,addCross,addPar,findPoint,findLine,lineInter,sectionName};
