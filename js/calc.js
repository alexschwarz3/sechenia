// Расчётные задачи с новыми числами при каждом запуске: углы и расстояния методом координат,
// задание 3 ЕГЭ (многогранники и тела вращения), векторы. Без DOM: работает и в браузере, и в node.
// CALC.make(name, rnd, kinds) → {q, value, ans, ask, sol:[абзацы], model, draw, pic}  или  {text, options, correct} (вопрос-выбор).
const CALC=(()=>{
const SOL=typeof SOLIDS!=='undefined'?SOLIDS:require('./core.js').SOLIDS;
const sub3=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add3=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cr3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],ln3=a=>Math.hypot(a[0],a[1],a[2]),sc3=(a,k)=>a.map(x=>x*k);
const F=s=>String(s).replace(/1/g,'₁');
const pick=(a,rnd)=>a[Math.floor(rnd()*a.length)];
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b];}return a;},lcm=(a,b)=>a/gcd(a,b)*b;

// ---------- точные числа вида p/q·√r ----------
const SQF=[1,2,3,5,6,7,10,11,13,14,15,17,19,21,22,23,26,29,30,31,33,34,35,37,38,39,41,42,43,46,47,51,53,55,57,58,59,61,62,65,66,67,69,70,71,73,74,77,78,79,82,83,85,86,87,89,91,93,94,95,97,101,102,105,106,107,109,110,111,113,114,115,118,119,122,123,129,130,131,133,134,137,138,139,141,142,143,145,146,149,154,155,161,165,170,174,177,178,182,186,190,195,210,221,231,238,246,255,266,273,285,290,330,357,374,390,399,429,455,462];
function exact(v){
  if(!isFinite(v))return null;
  if(Math.abs(v)<1e-9)return {p:0,q:1,r:1};
  for(const r of SQF)for(let q=1;q<=60;q++){const p=v*q/Math.sqrt(r),pr=Math.round(p);if(pr!==0&&Math.abs(p-pr)<1e-7*Math.max(1,Math.abs(p)))return {p:pr,q,r};}
  return null;
}
const dec=v=>String(Math.round(v*1000)/1000).replace('.',',').replace('-','−');
function ex(v){
  const e=exact(v);if(!e)return dec(v);
  let {p,q,r}=e;const neg=p<0;p=Math.abs(p);
  let s=r===1?String(p):(p===1?'':p)+'√'+r;
  if(q!==1)s=(r===1?s:s)+'/'+q;
  return (neg?'−':'')+s;
}
// ответ: точный вид и десятичное приближение
const exd=v=>{const e=exact(v);return e&&(e.r!==1||e.q!==1)?`${ex(v)} ≈ ${dec(v)}`:ex(v);};
const vec=a=>`(${a.map(ex).join('; ')})`;
// ответы как в ЕГЭ: небольшие корни и знаменатели
const niceOk=v=>{const e=exact(v);return !!e&&e.q<=30&&e.r<=70&&Math.abs(e.p)<=500;};

// ---------- фигуры с настоящими размерами (рисунок — модель из core.js с теми же буквами) ----------
const KINDS=['cube','box','prism4','prism3','prism6','pyr4','pyr3','tetra','pyr6'];
// чаще — фигуры, которые чаще бывают в ЕГЭ
const KW={cube:4,pyr4:3,prism3:3,box:2,prism4:2,tetra:2,pyr3:2,prism6:1,pyr6:1};
const pickKind=(ks,rnd)=>{const tot=ks.reduce((s,k)=>s+KW[k],0);let r=rnd()*tot;for(const k of ks){r-=KW[k];if(r<0)return k;}return ks[0];};
// ребро по-школьному: S первой, без индекса раньше, чем с индексом (AA₁, A₁B₁, SA)
const edgeName=(a,b)=>{if(b==='S'||(a!=='S'&&(a.length>b.length||(a.length===b.length&&a>b))))[a,b]=[b,a];return F(a)+F(b);};
function solidR(kind,rnd){
  const V={};let title,axes,model;
  const S3=Math.sqrt(3);
  const hexBase=(a,z,top)=>{const pts=[[-a/2,-a*S3/2],[a/2,-a*S3/2],[a,0],[a/2,a*S3/2],[-a/2,a*S3/2],[-a,0]];'ABCDEF'.split('').forEach((n,k)=>V[n+(top?'1':'')]=[pts[k][0],pts[k][1],z]);};
  if(kind==='cube'||kind==='box'||kind==='prism4'){
    let a,b,c;
    if(kind==='cube'){a=b=c=pick([1,2,3,4,6],rnd);title=`Куб ABCDA₁B₁C₁D₁ с ребром ${a}`;}
    else if(kind==='box'){[a,b,c]=pick([[2,3,4],[3,4,2],[2,2,3],[4,3,6],[1,2,2],[3,3,4],[6,3,2],[2,4,4]],rnd);title=`Прямоугольный параллелепипед ABCDA₁B₁C₁D₁: AB = ${a}, AD = ${b}, AA₁ = ${c}`;}
    else{a=b=pick([2,4,6],rnd);c=pick([1,3,4,5,8],rnd);title=`Правильная четырёхугольная призма ABCDA₁B₁C₁D₁: сторона основания ${a}, боковое ребро ${c}`;}
    Object.assign(V,{A:[0,0,0],B:[a,0,0],C:[a,b,0],D:[0,b,0],A1:[0,0,c],B1:[a,0,c],C1:[a,b,c],D1:[0,b,c]});
    model=kind;axes='Начало координат — в точке A, ось Ox — по AB, Oy — по AD, Oz — по AA₁.';
  }else if(kind==='prism3'){
    const a=pick([2,4,6],rnd),h=pick([1,2,3,4,6],rnd);
    Object.assign(V,{A:[0,0,0],B:[a,0,0],C:[a/2,a*S3/2,0],A1:[0,0,h],B1:[a,0,h],C1:[a/2,a*S3/2,h]});
    model='prism';title=`Правильная треугольная призма ABCA₁B₁C₁: сторона основания ${a}, боковое ребро ${h}`;
    axes='Начало координат — в точке A, ось Ox — по AB, Oy — в плоскости основания перпендикулярно AB (в сторону C), Oz — по AA₁.';
  }else if(kind==='prism6'){
    const a=pick([1,2,4],rnd),h=pick([1,2,3,4],rnd);hexBase(a,0,false);hexBase(a,h,true);
    model='prism6';title=`Правильная шестиугольная призма ABCDEFA₁B₁C₁D₁E₁F₁: сторона основания ${a}, боковое ребро ${h}`;
    axes='Начало координат — в центре O нижнего основания, ось Ox параллельна AB, Oy — перпендикулярно AB (в сторону D), Oz — вверх, вдоль бокового ребра.';
  }else if(kind==='pyr4'){
    const a=pick([2,4,6],rnd),eq=rnd()<0.35,h=eq?a/Math.SQRT2:pick([1,2,3,4,6],rnd);
    Object.assign(V,{A:[0,0,0],B:[a,0,0],C:[a,a,0],D:[0,a,0],S:[a/2,a/2,h]});
    model='pyr4';title=eq?`Правильная четырёхугольная пирамида SABCD, все рёбра которой равны ${a}`:`Правильная четырёхугольная пирамида SABCD: сторона основания ${a}, высота ${h}`;
    axes=`Начало координат — в точке A, ось Ox — по AB, Oy — по AD, Oz — вверх, параллельно высоте SO.${eq?` Высота: SO = √(SA² − AO²) = ${ex(h)}.`:''}`;
  }else if(kind==='pyr3'||kind==='tetra'){
    const a=pick(kind==='tetra'?[2,3,6]:[6,12,3],rnd),h=kind==='tetra'?a*Math.sqrt(2/3):pick([2,3,4,6],rnd);
    Object.assign(V,{A:[0,0,0],B:[a,0,0],C:[a/2,a*S3/2,0],S:[a/2,a*S3/6,h]});
    model=kind;title=kind==='tetra'?`Правильный тетраэдр SABC с ребром ${a}`:`Правильная треугольная пирамида SABC: сторона основания ${a}, высота ${h}`;
    axes=`Начало координат — в точке A, ось Ox — по AB, Oy — в плоскости основания перпендикулярно AB (в сторону C), Oz — вверх. Вершина S проектируется в центр основания (${ex(a/2)}; ${ex(a*S3/6)}; 0)${kind==='tetra'?`, высота ${ex(h)}`:''}.`;
  }else{ // pyr6
    const a=pick([1,2,4],rnd),h=pick([2,3,4,6],rnd);hexBase(a,0,false);V.S=[0,0,h];
    model='pyr6';title=`Правильная шестиугольная пирамида SABCDEF: сторона основания ${a}, высота ${h}`;
    axes='Начало координат — в центре O основания, ось Ox параллельна AB, Oy — перпендикулярно AB (в сторону D), Oz — по высоте SO.';
  }
  return {kind,V,title,axes,model};
}
// точки задачи: вершины, середины рёбер, центр основания
function pool(R){
  const S=SOL[R.model],P=[];
  for(const k in R.V)P.push({key:k,w:{[k]:1},vertex:true});
  for(const e of S.edges)P.push({key:'m'+e.a+e.b,w:{[e.a]:.5,[e.b]:.5},desc:`середина ${edgeName(e.a,e.b)}`,edge:[e.a,e.b]});
  const b=S.faces[0].names;P.push({key:'O',w:Object.fromEntries(b.map(n=>[n,1/b.length])),desc:`центр основания ${F(b.join(''))}`,center:true});
  return P;
}
const posOf=(V,w)=>Object.entries(w).reduce((s,[k,t])=>add3(s,sc3(V[k],t)),[0,0,0]);
// задача на фигуре: выбранные точки получают имена, условие перечисляет новые точки
function scene(R,rnd){
  const pl=pool(R),S=SOL[R.model],used=[],extra='MNKPQT'.split('');
  const isEdge=(a,b)=>a.vertex&&b.vertex&&S.edges.some(e=>(e.a===a.key&&e.b===b.key)||(e.a===b.key&&e.b===a.key));
  const take=()=>{const r=rnd();const c=r<0.66?pl.filter(p=>p.vertex):r<0.95?pl.filter(p=>p.edge):pl.filter(p=>p.center);return pick(c,rnd);};
  const name=p=>{let u=used.find(x=>x.key===p.key);if(!u){u={...p,name:p.vertex?p.key:p.center?'O':extra[used.filter(x=>!x.vertex&&!x.center).length],real:posOf(R.V,p.w),mod:posOf(S.V,p.w)};used.push(u);}return u;};
  return {pl,S,used,take,name,isEdge,desc:()=>used.filter(u=>!u.vertex).map(u=>`${F(u.name)} — ${u.desc}`).join(', '),
    coords:()=>'Координаты точек: '+used.map(u=>`${F(u.name)}${vec(u.real)}`).join(', ')+'.'};
}
// нормаль плоскости — к «красивому» виду: наименьшая по модулю координата 1, без дробей
function nice(n){
  const nz=n.filter(x=>Math.abs(x)>1e-9);if(!nz.length)return n;
  const m=Math.min(...nz.map(Math.abs));let w=n.map(x=>x/m);
  const es=w.map(exact);if(es.some(e=>!e))return n;
  let L=1;for(const e of es)L=lcm(L,e.q);w=w.map(x=>x*L);
  const es2=w.map(exact);if(es2.every(e=>e.r===1)){let g=0;for(const e of es2)g=gcd(g,e.p);if(g>1)w=w.map(x=>x/g);}
  const f=w.find(x=>Math.abs(x)>1e-9);if(f<0)w=w.map(x=>-x);
  return w.map(x=>Math.abs(x)<1e-9?0:x);
}
function term(c,v,first){
  if(Math.abs(c)<1e-9)return '';
  const s=ex(Math.abs(c)),neg=c<0,body=v?(s==='1'?v:s.includes('√')||s.includes('/')?`${s}·${v}`:s+v):s;
  return first?(neg?'−':'')+body:(neg?' − ':' + ')+body;
}
const eqStr=(n,D)=>{let s='';['x','y','z'].forEach((v,i)=>{const t=term(n[i],v,!s);s+=t;});s+=term(D,'',!s);return s+' = 0';};
function planeOf(sc,ps){
  const [a,b,c]=ps.map(p=>p.real),u=sub3(b,a),v=sub3(c,a),n0=cr3(u,v);if(ln3(n0)<1e-6)return null;
  const n=nice(n0),D=-dot3(n,a),nm=ps.map(p=>F(p.name)).join('');
  return {n,D,nm,text:[`Нормаль n плоскости ${nm} перпендикулярна векторам ${F(ps[0].name)}${F(ps[1].name)}${vec(u)} и ${F(ps[0].name)}${F(ps[2].name)}${vec(v)}: из системы n·${F(ps[0].name)}${F(ps[1].name)} = 0, n·${F(ps[0].name)}${F(ps[2].name)} = 0 подходит n${vec(n)}.`,
    `Уравнение плоскости ${nm}: ${eqStr(n,D)} (свободный член нашли, подставив точку ${F(ps[0].name)}).`]};
}
const NICE_DEG=[30,45,60,90];
const degOf=c=>{const d=Math.acos(Math.min(1,Math.max(-1,c)))*180/Math.PI;return NICE_DEG.find(x=>Math.abs(d-x)<1e-6);};
const drawOf=(sc,segs,tris)=>({segs:segs.map(([a,b])=>[a.mod,b.mod]),tris:(tris||[]).map(t=>t.map(p=>p.mod)),pts:sc.used.filter(u=>!u.vertex).map(u=>({p:u.mod,name:u.name}))});

// ---------- углы и расстояния ----------
const GEO={
  // длина отрезка между точками
  d2(R,sc,rnd){
    const a=sc.take(),b=sc.take();if(a.key===b.key||(a.vertex&&b.vertex))return null;
    const A=sc.name(a),B=sc.name(b),v=ln3(sub3(B.real,A.real));if(!niceOk(v))return null;
    return {q:`${R.title}. ${sc.desc()}. Найдите длину отрезка ${F(A.name)}${F(B.name)}.`,value:v,ask:'длина',
      sol:[R.axes,sc.coords(),`${F(A.name)}${F(B.name)} = √(Δx² + Δy² + Δz²) = ${ex(v)}.`],draw:drawOf(sc,[[A,B]])};
  },
  angL(R,sc,rnd){
    const p=[sc.take(),sc.take(),sc.take(),sc.take()];
    if(p[0].key===p[1].key||p[2].key===p[3].key)return null;
    if(sc.isEdge(p[0],p[1])&&sc.isEdge(p[2],p[3]))return null;
    const [A,B,C,D]=p.map(sc.name);const u=sub3(B.real,A.real),v=sub3(D.real,C.real);
    const c=Math.abs(dot3(u,v))/ln3(u)/ln3(v);if(c>1-1e-9||!niceOk(c))return null;
    const deg=degOf(c),l1=F(A.name)+F(B.name),l2=F(C.name)+F(D.name);
    return {q:`${R.title}. ${sc.desc()?sc.desc()+'. ':''}Найдите ${deg?'угол (в градусах)':'косинус угла'} между прямыми ${l1} и ${l2}.`,value:deg||c,ask:deg?'угол, °':'cos угла',
      sol:[R.axes,sc.coords(),`Направляющие векторы: ${l1}${vec(u)}, ${l2}${vec(v)}.`,`cos φ = |${l1}·${l2}| / (|${l1}|·|${l2}|) = ${ex(Math.abs(dot3(u,v)))} / (${ex(ln3(u))} · ${ex(ln3(v))}) = ${ex(c)}.`+(deg?` Значит, φ = ${deg}°.`:'')],
      draw:drawOf(sc,[[A,B],[C,D]])};
  },
  angLP(R,sc,rnd){
    const p=[sc.take(),sc.take(),sc.take(),sc.take(),sc.take()];if(new Set(p.map(x=>x.key)).size<5)return null;
    const [A,B,P1,P2,P3]=p.map(sc.name),pl=planeOf(sc,[P1,P2,P3]);if(!pl)return null;
    const u=sub3(B.real,A.real),s=Math.abs(dot3(u,pl.n))/ln3(u)/ln3(pl.n);if(s<1e-6||!niceOk(s))return null;
    const deg=degOf(Math.sqrt(1-s*s)),l=F(A.name)+F(B.name);
    return {q:`${R.title}. ${sc.desc()?sc.desc()+'. ':''}Найдите ${deg?'угол (в градусах)':'синус угла'} между прямой ${l} и плоскостью ${pl.nm}.`,value:deg||s,ask:deg?'угол, °':'sin угла',
      sol:[R.axes,sc.coords(),...pl.text,`Направляющий вектор прямой: ${l}${vec(u)}.`,`sin φ = |${l}·n| / (|${l}|·|n|) = ${ex(Math.abs(dot3(u,pl.n)))} / (${ex(ln3(u))} · ${ex(ln3(pl.n))}) = ${ex(s)}.`+(deg?` Значит, φ = ${deg}°.`:'')],
      draw:drawOf(sc,[[A,B]],[[P1,P2,P3]])};
  },
  angPP(R,sc,rnd){
    const p=Array.from({length:6},()=>sc.take());if(new Set(p.slice(0,3).map(x=>x.key)).size<3||new Set(p.slice(3).map(x=>x.key)).size<3)return null;
    const Q=p.map(sc.name),a=planeOf(sc,Q.slice(0,3)),b=planeOf(sc,Q.slice(3));if(!a||!b)return null;
    const c=Math.abs(dot3(a.n,b.n))/ln3(a.n)/ln3(b.n);if(c>1-1e-9||!niceOk(c))return null;
    const deg=degOf(c);
    return {q:`${R.title}. ${sc.desc()?sc.desc()+'. ':''}Найдите ${deg?'угол (в градусах)':'косинус угла'} между плоскостями ${a.nm} и ${b.nm}.`,value:deg||c,ask:deg?'угол, °':'cos угла',
      sol:[R.axes,sc.coords(),...a.text,...b.text.map(t=>t.replace('Нормаль n','Нормаль m').replace(/n·/g,'m·').replace(/подходит n/,'подходит m')),`cos φ = |n·m| / (|n|·|m|) = ${ex(Math.abs(dot3(a.n,b.n)))} / (${ex(ln3(a.n))} · ${ex(ln3(b.n))}) = ${ex(c)}.`+(deg?` Значит, φ = ${deg}°.`:'')],
      draw:drawOf(sc,[],[Q.slice(0,3),Q.slice(3)])};
  },
  dPP(R,sc,rnd){
    const p=[sc.take(),sc.take(),sc.take(),sc.take()];if(new Set(p.map(x=>x.key)).size<4)return null;
    const [M,P1,P2,P3]=p.map(sc.name),pl=planeOf(sc,[P1,P2,P3]);if(!pl)return null;
    const num=dot3(pl.n,M.real)+pl.D,d=Math.abs(num)/ln3(pl.n);if(d<1e-6||!niceOk(d))return null;
    return {flat:pl.n.filter(x=>Math.abs(x)>1e-9).length===1,q:`${R.title}. ${sc.desc()?sc.desc()+'. ':''}Найдите расстояние от точки ${F(M.name)} до плоскости ${pl.nm}.`,value:d,ask:'расстояние',
      sol:[R.axes,sc.coords(),...pl.text,`Подставим ${F(M.name)}${vec(M.real)} в левую часть уравнения: получится ${ex(num)}.`,`d = |${ex(num)}| / |n| = ${ex(Math.abs(num))} / √(${pl.n.map(x=>ex(x)+'²').join(' + ')}) = ${ex(Math.abs(num))} / ${ex(ln3(pl.n))} = ${ex(d)}.`],
      draw:drawOf(sc,[],[[P1,P2,P3]])};
  },
  dPL(R,sc,rnd){
    const p=[sc.take(),sc.take(),sc.take()];if(new Set(p.map(x=>x.key)).size<3)return null;
    const [M,A,B]=p.map(sc.name),u=sub3(B.real,A.real),w=sub3(M.real,A.real),pr=dot3(w,u)/ln3(u),d2=dot3(w,w)-pr*pr;
    if(d2<1e-9)return null;const d=Math.sqrt(d2);if(!niceOk(d)||!niceOk(pr))return null;
    if(Math.abs(pr)<1e-9&&rnd()<0.7)return null; // перпендикуляр падает прямо в точку прямой — слишком просто
    const l=F(A.name)+F(B.name),am=F(A.name)+F(M.name);
    return {q:`${R.title}. ${sc.desc()?sc.desc()+'. ':''}Найдите расстояние от точки ${F(M.name)} до прямой ${l}.`,value:d,ask:'расстояние',
      sol:[R.axes,sc.coords(),`Векторы: ${l}${vec(u)}, ${am}${vec(w)}.`,`Проекция ${am} на прямую ${l}: ${am}·${l} / |${l}| = ${ex(dot3(w,u))} / ${ex(ln3(u))} = ${ex(pr)}.`,`По теореме Пифагора d = √(|${am}|² − проекция²) = √(${ex(dot3(w,w))} − ${ex(pr*pr)}) = ${ex(d)}.`],
      draw:drawOf(sc,[[A,B],[A,M]])};
  },
  dSkew(R,sc,rnd){
    const p=[sc.take(),sc.take(),sc.take(),sc.take()];if(new Set(p.map(x=>x.key)).size<4)return null;
    if(sc.isEdge(p[0],p[1])&&sc.isEdge(p[2],p[3])&&rnd()<0.5)return null;
    const [A,B,C,D]=p.map(sc.name),u=sub3(B.real,A.real),v=sub3(D.real,C.real),n0=cr3(u,v);if(ln3(n0)<1e-6)return null;
    const w=sub3(C.real,A.real);if(Math.abs(dot3(w,n0))/ln3(n0)<1e-6)return null; // пересекаются
    const n=nice(n0),d=Math.abs(dot3(w,n))/ln3(n);if(!niceOk(d))return null;
    const l1=F(A.name)+F(B.name),l2=F(C.name)+F(D.name);
    return {q:`${R.title}. ${sc.desc()?sc.desc()+'. ':''}Найдите расстояние между прямыми ${l1} и ${l2}.`,value:d,ask:'расстояние',
      sol:[R.axes,sc.coords(),`Направляющие векторы: ${l1}${vec(u)}, ${l2}${vec(v)}. Прямые скрещиваются.`,`Вектор n, перпендикулярный обеим прямым: n·${l1} = 0, n·${l2} = 0 — подходит n${vec(n)}.`,
        `Расстояние — длина проекции вектора ${F(A.name)}${F(C.name)}${vec(w)} на n: d = |${F(A.name)}${F(C.name)}·n| / |n| = ${ex(Math.abs(dot3(w,n)))} / ${ex(ln3(n))} = ${ex(d)}.`],
      draw:drawOf(sc,[[A,B],[C,D]])};
  }
};
function geo(type,rnd,kinds){
  for(let t=0;t<4000;t++){
    const R=solidR(pickKind(kinds||KINDS,rnd),rnd),sc=scene(R,rnd),r=GEO[type](R,sc,rnd);
    // не больше двух новых точек; прямой угол и плоскость, параллельная координатной, — реже: это слишком просто
    if(r&&sc.used.filter(u=>!u.vertex).length>2)continue;
    if(r&&r.value===90&&rnd()<0.75)continue;
    if(r&&r.flat&&rnd()<0.8)continue;
    if(r){delete r.flat;r.model=R.model;r.ans=r.ask.startsWith('угол')?r.value+'°':exd(r.value);r.sol.push(`! Ответ: ${r.ans}.`);return r;}
  }
  return null;
}

// ---------- задание 3: многогранники и тела вращения ----------
const NUM=n=>String(n).replace('.',',');
// тройки для задач 10 класса: AE, EB, ED, EC — целые; d и две проекции с целыми наклонными
const TTP_RECT=[];for(let e=3;e<=12;e++)for(let b=e+1;b<=30;b++)for(let d=b+1;d<=30;d++){const c=Math.sqrt(b*b+d*d-e*e);if(Number.isInteger(c)&&c<=40)TTP_RECT.push([e,b,d,c]);}
const INCL=[];for(const d of [6,8,12,15,20,24]){const ps=[];for(let p=1;p<=40;p++)if(Number.isInteger(Math.hypot(d,p)))ps.push(p);for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++)INCL.push([d,ps[i],ps[j]]);}
const P3={
  cubeScale(rnd){const k=pick([2,3,4,5],rnd),vol=rnd()<0.5;return {q:`Каждое ребро куба увеличили в ${k} раза. Во сколько раз увеличится ${vol?'объём':'площадь поверхности'} куба?`,value:vol?k**3:k*k,model:'cube',
    sol:[vol?'Объём куба V = a³. Если a увеличить в k раз, объём вырастет в k³ раз.':'Площадь поверхности S = 6a². Если a увеличить в k раз, площадь вырастет в k² раз.',`${k}${vol?'³':'²'} = ${vol?k**3:k*k}.`]};},
  cubeDiag(rnd){const k=pick([1,2,3,4,5],rnd);return {q:`Диагональ куба равна √${3*k*k}. Найдите объём куба.`,value:k**3,model:'cube',sol:['Диагональ куба с ребром a равна a√3.',`a√3 = √${3*k*k}, значит, a = ${k}.`,`V = a³ = ${k**3}.`]};},
  boxDiag(rnd){const [a,b,c,d]=pick([[1,2,2,3],[2,3,6,7],[1,4,8,9],[2,6,9,11],[4,4,7,9],[6,6,7,11],[3,4,12,13],[2,10,11,15]],rnd);
    return {q:`Измерения прямоугольного параллелепипеда равны ${a}, ${b} и ${c}. Найдите его диагональ.`,value:d,model:'box',sol:['Квадрат диагонали прямоугольного параллелепипеда равен сумме квадратов трёх его измерений: d² = a² + b² + c².',`d² = ${a*a} + ${b*b} + ${c*c} = ${d*d}, d = ${d}.`]};},
  boxArea(rnd){const a=pick([2,3,4,5],rnd),b=pick([3,4,6],rnd),c=pick([1,2,5,7],rnd),vol=rnd()<0.4,v=vol?a*b*c:2*(a*b+b*c+a*c);
    return {q:`Измерения прямоугольного параллелепипеда равны ${a}, ${b} и ${c}. Найдите ${vol?'его объём':'площадь его поверхности'}.`,value:v,model:'box',sol:[vol?`V = abc = ${a}·${b}·${c} = ${v}.`:`S = 2(ab + bc + ac) = 2(${a*b} + ${b*c} + ${a*c}) = ${v}.`]};},
  prismV(rnd){const [a,b]=pick([[3,4],[6,8],[5,12],[2,6],[4,5]],rnd),h=pick([2,3,5,10],rnd),v=a*b/2*h;
    return {q:`В основании прямой призмы лежит прямоугольный треугольник с катетами ${a} и ${b}. Боковое ребро равно ${h}. Найдите объём призмы.`,value:v,model:'prism',sol:[`Площадь основания: ${a}·${b}/2 = ${a*b/2}.`,`V = S·h = ${NUM(a*b/2)}·${h} = ${NUM(v)}.`]};},
  pyrV(rnd){const a=pick([3,6,4,9],rnd),h=pick(a%3?[3,6,9]:[2,4,5,7],rnd),v=a*a*h/3;
    return {q:`Сторона основания правильной четырёхугольной пирамиды равна ${a}, высота равна ${h}. Найдите объём пирамиды.`,value:v,model:'pyr4',sol:[`Основание — квадрат: S = ${a}² = ${a*a}.`,`V = S·h/3 = ${a*a}·${h}/3 = ${v}.`]};},
  pyrInCube(rnd){const v=pick([6,12,18,24,30,36],rnd);return {q:`Объём куба ABCDA₁B₁C₁D₁ равен ${v}. Найдите объём треугольной пирамиды ABDA₁.`,value:v/6,model:'cube',
    draw:{segs:[['A1','B'],['A1','D'],['B','D']]},sol:['Основание пирамиды — треугольник ABD, половина грани куба: S = a²/2. Высота — ребро AA₁ = a.','V = (a²/2)·a/3 = a³/6 — шестая часть объёма куба.',`${v}/6 = ${v/6}.`]};},
  prismCut(rnd){const v=pick([3,5,6,8,12],rnd),big=rnd()<0.5;return {q:big?`Через среднюю линию основания треугольной призмы проведена плоскость, параллельная боковому ребру. Объём отсечённой треугольной призмы равен ${v}. Найдите объём исходной призмы.`:`Через среднюю линию основания треугольной призмы, объём которой равен ${4*v}, проведена плоскость, параллельная боковому ребру. Найдите объём отсечённой треугольной призмы.`,
    value:big?4*v:v,model:'prism',sol:['Средняя линия отсекает от треугольника подобный с коэффициентом 1/2, его площадь в 4 раза меньше.','Высота у призм общая, значит, и объём отсечённой призмы в 4 раза меньше.',big?`${v}·4 = ${4*v}.`:`${4*v}/4 = ${v}.`]};},
  pyrMid(rnd){const v=pick([8,16,24,40,56],rnd),area=rnd()<0.4,S=pick([12,20,36,48],rnd);
    return area?{q:`Площадь основания пирамиды равна ${S}. Плоскость, параллельная основанию, проходит через середину высоты. Найдите площадь сечения.`,value:S/4,model:'pyr4',sol:['Сечение подобно основанию с коэффициентом 1/2.','Площади подобных фигур относятся как квадрат коэффициента: S сеч = S/4.',`${S}/4 = ${S/4}.`]}
      :{q:`Объём пирамиды равен ${v}. Плоскость, параллельная основанию, проходит через середину высоты. Найдите объём отсечённой верхней пирамиды.`,value:v/8,model:'pyr4',sol:['Верхняя пирамида подобна исходной с коэффициентом 1/2.','Объёмы подобных тел относятся как куб коэффициента: V = V₀/8.',`${v}/8 = ${v/8}.`]};},
  cutCorner(rnd){const a=pick([4,5,6],rnd),b=pick([3,4,5],rnd),c=pick([3,4,6],rnd),p=pick([1,2],rnd),q=pick([1,2],rnd),r=pick([1,2],rnd),vol=rnd()<0.5;
    return {q:`Из прямоугольного параллелепипеда с измерениями ${a}, ${b}, ${c} вырезали у одной вершины прямоугольный параллелепипед ${p}×${q}×${r}. Найдите ${vol?'объём':'площадь поверхности'} получившегося многогранника.`,value:vol?a*b*c-p*q*r:2*(a*b+b*c+a*c),model:'box',
      sol:vol?[`Объём: ${a}·${b}·${c} − ${p}·${q}·${r} = ${a*b*c-p*q*r}.`]:['Вырез у вершины ничего не меняет в площади: три убранных прямоугольника заменились тремя такими же внутри выреза.',`S = 2(ab + bc + ac) = 2(${a*b} + ${b*c} + ${a*c}) = ${2*(a*b+b*c+a*c)}.`]};},
  surfPyr(rnd){const [h2,h,ap]=pick([[3,4,5],[4,3,5],[8,6,10],[5,12,13],[12,5,13],[6,8,10]],rnd),a=2*h2,lat=rnd()<0.4,v=lat?2*a*ap:a*a+2*a*ap;
    return {q:`Сторона основания правильной четырёхугольной пирамиды равна ${a}, высота равна ${h}. Найдите площадь ${lat?'боковой ':''}поверхности пирамиды.`,value:v,model:'pyr4',
      sol:[`Апофема (высота боковой грани) — гипотенуза треугольника с катетами h = ${h} и a/2 = ${h2}: √(${h*h} + ${h2*h2}) = ${ap}.`,`Боковая поверхность: 4 · (${a}·${ap}/2) = ${2*a*ap}.`,...(lat?[]:[`Плюс основание ${a}² = ${a*a}: S = ${v}.`])]};},
  surfPrism(rnd){const a=pick([3,4,5,6],rnd),h=pick([2,5,7,10],rnd),n=pick([3,4,6],rnd);
    return {q:`Сторона основания правильной ${n===3?'треугольной':n===4?'четырёхугольной':'шестиугольной'} призмы равна ${a}, боковое ребро равно ${h}. Найдите площадь боковой поверхности призмы.`,value:n*a*h,model:n===3?'prism':n===4?'prism4':'prism6',sol:[`Боковые грани — ${n} прямоугольника ${a}×${h}.`,`S бок = ${n}·${a}·${h} = ${n*a*h}.`]};},
  cyl(rnd){const r=pick([2,3,4,5],rnd),h=pick([3,4,6,10],rnd),t=pick(['v','s','full'],rnd);
    const v=t==='v'?r*r*h:t==='s'?2*r*h:2*r*h+2*r*r;
    return {q:`Радиус основания цилиндра равен ${r}, высота равна ${h}. Найдите ${t==='v'?'объём цилиндра':t==='s'?'площадь боковой поверхности цилиндра':'площадь полной поверхности цилиндра'}, делённую на π.`,value:v,pic:'cyl',
      sol:[t==='v'?`V = πr²h = π·${r*r}·${h} = ${v}π.`:t==='s'?`S бок = 2πrh = 2π·${r}·${h} = ${v}π.`:`S = 2πrh + 2πr² = ${2*r*h}π + ${2*r*r}π = ${v}π.`,`Ответ, делённый на π: ${v}.`]};},
  cone(rnd){const [r,h,l]=pick([[3,4,5],[6,8,10],[5,12,13],[8,6,10],[12,5,13],[9,12,15]],rnd),t=pick(['v','s','l'],rnd);
    const v=t==='v'?r*r*h/3:t==='s'?r*l:l;
    return {q:`Радиус основания конуса равен ${r}, высота равна ${h}. Найдите ${t==='v'?'объём конуса, делённый на π':t==='s'?'площадь боковой поверхности конуса, делённую на π':'образующую конуса'}.`,value:v,pic:'cone',
      sol:[`Образующая — гипотенуза: l = √(r² + h²) = √(${r*r} + ${h*h}) = ${l}.`,t==='v'?`V = πr²h/3 = π·${r*r}·${h}/3 = ${NUM(v)}π.`:t==='s'?`S бок = πrl = π·${r}·${l} = ${v}π.`:`Ответ: l = ${l}.`]};},
  sphere(rnd){const t=pick(['s','v','k'],rnd),R=pick([3,6],rnd),k=pick([2,3],rnd);
    if(t==='k'){const vol=rnd()<0.5;return {q:`Радиус шара увеличили в ${k} раза. Во сколько раз увеличится ${vol?'объём шара':'площадь его поверхности'}?`,value:vol?k**3:k*k,pic:'sphere',sol:[vol?'V = 4πR³/3 — объём растёт как куб радиуса.':'S = 4πR² — площадь растёт как квадрат радиуса.',`${k}${vol?'³':'²'} = ${vol?k**3:k*k}.`]};}
    const v=t==='s'?4*R*R:4*R**3/3;
    return {q:`Радиус шара равен ${R}. Найдите ${t==='s'?'площадь его поверхности':'его объём'}, делённую на π.`,value:v,pic:'sphere',sol:[t==='s'?`S = 4πR² = 4π·${R*R} = ${v}π.`:`V = 4πR³/3 = 4π·${R**3}/3 = ${v}π.`,`Ответ, делённый на π: ${v}.`]};},
  sphCut(rnd){const [d,r,R]=pick([[3,4,5],[6,8,10],[5,12,13],[8,6,10],[12,5,13]],rnd);
    return {q:`Шар радиуса ${R} пересечён плоскостью на расстоянии ${d} от центра. Найдите радиус сечения.`,value:r,pic:'sphere',sol:['Центр шара, центр сечения и точка на окружности сечения образуют прямоугольный треугольник.',`r = √(R² − d²) = √(${R*R} − ${d*d}) = ${r}.`]};},
  inscr(rnd){const t=pick(['ballCube','coneCyl','cylCube','cubeBall'],rnd);
    if(t==='ballCube'){const a=pick([6,12],rnd);return {q:`Шар вписан в куб с ребром ${a}. Найдите объём шара, делённый на π.`,value:a**3/6,pic:'sphcube',sol:[`Радиус вписанного шара — половина ребра: R = ${a/2}.`,`V = 4πR³/3 = 4π·${(a/2)**3}/3 = ${a**3/6}π.`]};}
    if(t==='coneCyl'){const v=pick([9,12,24,30,45],rnd),up=rnd()<0.5;return {q:up?`Цилиндр и конус имеют общие основание и высоту. Объём конуса равен ${v}. Найдите объём цилиндра.`:`Цилиндр и конус имеют общие основание и высоту. Объём цилиндра равен ${v}. Найдите объём конуса.`,value:up?3*v:v/3,pic:'conecyl',sol:['V конуса = πr²h/3, V цилиндра = πr²h: конус в 3 раза меньше.',up?`${v}·3 = ${3*v}.`:`${v}/3 = ${NUM(v/3)}.`]};}
    if(t==='cylCube'){const a=pick([2,4,6],rnd);return {q:`Цилиндр вписан в куб с ребром ${a} (основания цилиндра вписаны в грани куба). Найдите объём цилиндра, делённый на π.`,value:a**3/4,pic:'cyl',sol:[`Радиус основания — половина ребра: r = ${a/2}, высота равна ребру: h = ${a}.`,`V = πr²h = π·${(a/2)**2}·${a} = ${a**3/4}π.`]};}
    const k=pick([1,2,3],rnd);return {q:`Куб вписан в шар радиуса ${k===1?'':k}√3. Найдите ребро куба.`,value:2*k,pic:'sphcube',sol:['Диаметр шара равен диагонали куба: 2R = a√3.',`a = 2R/√3 = 2·${k===1?'':k}√3/√3 = ${2*k}.`]};
  },
  liquid(rnd){const t=pick(['cone','cyl'],rnd);
    if(t==='cone'){const v=pick([10,15,20,25,40],rnd);return {q:`В сосуде в форме конуса (вершиной вниз) уровень жидкости достигает половины высоты. Объём жидкости ${v} мл. Сколько миллилитров нужно долить, чтобы наполнить сосуд доверху?`,value:7*v,pic:'cone',
      sol:['Жидкость — конус, подобный сосуду с коэффициентом 1/2. Её объём в 2³ = 8 раз меньше объёма сосуда.',`Сосуд: ${v}·8 = ${8*v} мл. Долить: ${8*v} − ${v} = ${7*v}.`]};}
    const k=pick([2,3],rnd),h=pick([12,18,36,72],rnd)*(k===3?1:1);const hh=k===3?pick([18,27,36,45],rnd):h;
    return {q:`Вода в цилиндрическом сосуде стоит на уровне ${hh} см. Её перелили в цилиндр, радиус основания которого в ${k} раза больше. На каком уровне будет вода?`,value:hh/(k*k),pic:'cyl',sol:[`Объём воды не меняется. Площадь основания второго сосуда больше в ${k}² = ${k*k} раз.`,`Уровень меньше в ${k*k} раз: ${hh}/${k*k} = ${NUM(hh/(k*k))}.`]};},
  axial(rnd){const t=pick(['cyl','cone'],rnd);
    if(t==='cyl'){const r=pick([2,3,5],rnd),h=pick([4,6,7],rnd);return {q:`Радиус основания цилиндра ${r}, высота ${h}. Найдите площадь осевого сечения.`,value:2*r*h,pic:'cyl',sol:['Осевое сечение цилиндра — прямоугольник со сторонами 2r и h.',`S = ${2*r}·${h} = ${2*r*h}.`]};}
    const [r,h,l]=pick([[3,4,5],[6,8,10],[5,12,13]],rnd);return {q:`Радиус основания конуса ${r}, образующая ${l}. Найдите площадь осевого сечения.`,value:r*h,pic:'cone',sol:['Осевое сечение конуса — равнобедренный треугольник с основанием 2r и высотой, равной высоте конуса.',`h = √(${l*l} − ${r*r}) = ${h}. S = 2r·h/2 = ${r}·${h} = ${r*h}.`]};}
  ,// ---------- 10 класс: перпендикуляр и наклонные (задачи как в учебнике) ----------
  // отрезок MH пересекает α в K, HP ⊥ α, ME ⊥ α: подобные прямоугольные треугольники
  perpSeg(rnd){const [a,b,c]=pick([[3,4,5],[5,12,13],[6,8,10],[8,15,17],[9,12,15],[7,24,25]],rnd),sw=rnd()<0.5,HP=sw?b:a,PK=sw?a:b,HK=c,k=pick([2,3,4],rnd),ME=HP*k,EK=PK*k,askPE=rnd()<0.6;
    return {q:`Отрезок MH пересекает плоскость α в точке K. Через концы отрезка проведены прямые, перпендикулярные плоскости α и пересекающие её в точках P и E (HP ⊥ α, ME ⊥ α). Найдите ${askPE?'PE':'длину отрезка MH'}, если HP = ${HP} см, HK = ${HK} см, ME = ${ME} см.`,value:askPE?PK+EK:HK*(1+k),pic:'perpSeg',
      sol:['Прямые HP и ME перпендикулярны одной плоскости, значит, они параллельны. Через них проходит плоскость, она пересекает α по прямой PE, и K лежит на PE.','Треугольники HPK и MEK прямоугольные (∠P = ∠E = 90°), углы при вершине K вертикальные. Значит, треугольники подобны.',`Из треугольника HPK: PK = √(HK² − HP²) = √(${HK*HK} − ${HP*HP}) = ${PK}.`,`Коэффициент подобия: ME : HP = ${ME} : ${HP} = ${k}.`,
        ...(askPE?[`EK = PK · ${k} = ${EK}, PE = PK + KE = ${PK} + ${EK} = ${PK+EK} (см).`]:[`MK = HK · ${k} = ${HK*k}, MH = HK + KM = ${HK} + ${HK*k} = ${HK*(1+k)} (см).`])]};},
  // точка, равноудалённая от вершин правильного треугольника (квадрата), проектируется в центр
  equiPt(rnd){const tri=rnd()<0.6,a=tri?pick([3,6,9,12],rnd):pick([2,4,6,8],rnd),R2=tri?a*a/3:a*a/2,R=Math.sqrt(R2),findMA=rnd()<0.6;
    const h=findMA?pick([1,2,3,4,5],rnd):0,MA=findMA?Math.sqrt(R2+h*h):Math.ceil(R)+pick([1,2,3],rnd),MO=findMA?h:Math.sqrt(MA*MA-R2);
    const fig=tri?'Треугольник ABC правильный':'ABCD — квадрат',eq=tri?'MA = MB = MC':'MA = MB = MC = MD';
    return {q:`${fig}, точка O — его центр. Прямая OM перпендикулярна плоскости ${tri?'ABC':'ABCD'}, ${eq}. Найдите ${findMA?'MA':'MO'}, если AB = ${a} см, ${findMA?`MO = ${h} см`:`MA = ${MA} см`}.`,value:findMA?MA:MO,pic:tri?'equiTri':'equiSq',
      sol:['OM ⊥ плоскости, поэтому OM ⊥ OA: треугольник MOA прямоугольный с прямым углом O.',tri?`OA — радиус описанной окружности правильного треугольника: R = a/√3 = a√3/3 = ${ex(R)}, R² = ${ex(R2)}.`:`OA — половина диагонали квадрата: OA = a√2/2 = ${ex(R)}, OA² = ${ex(R2)}.`,
        findMA?`MA = √(MO² + OA²) = √(${h*h} + ${ex(R2)}) = ${ex(MA)} (см).`:`MO = √(MA² − OA²) = √(${MA*MA} − ${ex(R2)}) = ${ex(MO)} (см).`]};},
  // прямоугольник ABCD, AE ⊥ (ABC): по теореме о трёх перпендикулярах EDC прямоугольный
  ttpRect(rnd){const [e,EB,ED,EC]=pick(TTP_RECT,rnd),askAE=rnd()<0.7,CD2=EC*EC-ED*ED;
    return {q:`ABCD — прямоугольник. Отрезок AE перпендикулярен плоскости ABC, EB = ${EB}, EC = ${EC}, ED = ${ED}. Докажите, что треугольник EDC прямоугольный, и найдите ${askAE?'AE':'CD'}.`,value:askAE?e:Math.sqrt(CD2),pic:'ttpRect',
      sol:['CD ⊥ AD (стороны прямоугольника). AD — проекция наклонной ED на плоскость ABC, потому что AE ⊥ (ABC).','По теореме о трёх перпендикулярах CD ⊥ ED: треугольник EDC прямоугольный, ∠D = 90°.',`CD² = EC² − ED² = ${EC*EC} − ${ED*ED} = ${CD2}${askAE?'':`, CD = ${ex(Math.sqrt(CD2))}`}.`,
        ...(askAE?[`AB = CD, а треугольник EAB прямоугольный (AE ⊥ AB): AE² = EB² − AB² = ${EB*EB} − ${CD2} = ${e*e}, AE = ${e}.`]:[])]};},
  // точка A на окружности, AK ⊥ плоскости, AB — диаметр, BC — хорда
  circlePerp(rnd){const r=pick([1,2,3,4],rnd),AK=pick([1,2,3,4,5],rnd),phi=pick([30,45,60],rnd),AC2=phi===30?r*r:phi===45?2*r*r:3*r*r,KC=Math.sqrt(AK*AK+AC2);
    return {q:`Точка A принадлежит окружности, AK — перпендикуляр к её плоскости, AK = ${AK} см, AB — диаметр, BC — хорда окружности, составляющая с AB угол ${phi}°. Радиус окружности равен ${r} см. Докажите, что треугольник KCB прямоугольный, и найдите KC.`,value:KC,pic:'circlePerp',
      sol:['AB — диаметр, поэтому вписанный угол ACB прямой: BC ⊥ AC.','AC — проекция наклонной KC на плоскость окружности. По теореме о трёх перпендикулярах BC ⊥ KC: треугольник KCB прямоугольный.',`Из треугольника ACB: AC = AB · sin ${phi}° = ${2*r} · ${phi===30?'1/2':phi===45?'√2/2':'√3/2'} = ${ex(Math.sqrt(AC2))}.`,`KC = √(AK² + AC²) = √(${AK*AK} + ${AC2}) = ${ex(KC)} (см).`]};},
  // две наклонные из одной точки
  inclProj(rnd){const [d,p1,p2]=pick(INCL,rnd),l1=Math.hypot(d,p1),l2=Math.hypot(d,p2),t=pick(['diff','ratio','one'],rnd);
    if(t==='one'){const askP=rnd()<0.5;return {q:`Из точки к плоскости проведены перпендикуляр и наклонная. ${askP?`Перпендикуляр равен ${d} см, наклонная — ${l2} см. Найдите проекцию наклонной.`:`Наклонная равна ${l2} см, её проекция — ${p2} см. Найдите расстояние от точки до плоскости.`}`,value:askP?p2:d,pic:'incl1',
      sol:['Перпендикуляр, наклонная и её проекция образуют прямоугольный треугольник, наклонная — гипотенуза.',askP?`Проекция = √(${l2}² − ${d}²) = √(${l2*l2-d*d}) = ${p2} (см).`:`Расстояние = √(${l2}² − ${p2}²) = √(${l2*l2-p2*p2}) = ${d} (см).`]};}
    const g=gcd(p1,p2),m=p1/g,n=p2/g;
    return {q:`Из точки к плоскости проведены две наклонные длиной ${l1} см и ${l2} см. ${t==='diff'?`Разность их проекций равна ${p2-p1} см`:`Их проекции относятся как ${m} : ${n}`}. Найдите расстояние от точки до плоскости.`,value:d,pic:'incl2',
      sol:['Пусть d — расстояние до плоскости. Для каждой наклонной: d² = (наклонная)² − (проекция)². Большей наклонной соответствует большая проекция.',
        t==='diff'?`Пусть проекции x и x + ${p2-p1}: ${l1*l1} − x² = ${l2*l2} − (x + ${p2-p1})². Отсюда ${2*(p2-p1)}x = ${l2*l2-l1*l1-(p2-p1)**2}, x = ${p1}.`:`Пусть проекции ${m}x и ${n}x: ${l1*l1} − ${m*m}x² = ${l2*l2} − ${n*n}x². Отсюда ${n*n-m*m}x² = ${l2*l2-l1*l1}, x = ${g}.`,
        `Проекции ${p1} и ${p2}. d = √(${l1*l1} − ${p1*p1}) = ${d} (см).`]};},
  // наклонная и угол с плоскостью
  inclAngle(rnd){const l=pick([4,6,8,10,12],rnd),phi=pick([30,45,60],rnd),s=Math.sin(phi*Math.PI/180),c=Math.cos(phi*Math.PI/180),t=pick(['d','p','l'],rnd);
    if(t==='l'){const d=pick([2,3,4,5,6],rnd),L=d/s;return {q:`Точка удалена от плоскости на ${d} см. Из неё проведена наклонная, которая образует с плоскостью угол ${phi}°. Найдите длину наклонной.`,value:L,pic:'inclAngle',sol:['Угол между наклонной и плоскостью — это угол между наклонной и её проекцией. Перпендикуляр лежит против этого угла.',`d = l · sin ${phi}°, поэтому l = d : sin ${phi}° = ${d} : ${phi===30?'1/2':phi===45?'√2/2':'√3/2'} = ${ex(L)} (см).`]};}
    return {q:`Наклонная длиной ${l} см образует с плоскостью угол ${phi}°. Найдите ${t==='d'?'расстояние от её конца до плоскости (длину перпендикуляра)':'проекцию наклонной на плоскость'}.`,value:t==='d'?l*s:l*c,pic:'inclAngle',
      sol:['Угол между наклонной и плоскостью — это угол между наклонной и её проекцией.',t==='d'?`Перпендикуляр лежит против угла ${phi}°: d = l · sin ${phi}° = ${l} · ${phi===30?'1/2':phi===45?'√2/2':'√3/2'} = ${ex(l*s)} (см).`:`Проекция прилежит к углу ${phi}°: p = l · cos ${phi}° = ${l} · ${phi===60?'1/2':phi===45?'√2/2':'√3/2'} = ${ex(l*c)} (см).`]};},
  // перпендикуляр из вершины квадрата: расстояния до прямых
  distSq(rnd){const a=pick([2,3,4,5,6,8],rnd),h=pick([1,2,3,4,5,6],rnd),t=pick(['BC','BD','CD'],rnd),v=t==='BD'?Math.sqrt(h*h+a*a/2):Math.sqrt(h*h+a*a);
    return {q:`Через вершину A квадрата ABCD со стороной ${a} см проведён перпендикуляр AM к его плоскости, AM = ${h} см. Найдите расстояние от точки M до прямой ${t}.`,value:v,pic:'distSq',
      sol:t==='BD'?['Пусть O — центр квадрата. AO ⊥ BD (диагонали квадрата перпендикулярны), AO — проекция MO.','По теореме о трёх перпендикулярах MO ⊥ BD, значит, расстояние до BD — это MO.',`AO = a√2/2 = ${ex(a/Math.SQRT2)}. MO = √(AM² + AO²) = √(${h*h} + ${ex(a*a/2)}) = ${ex(v)} (см).`]
        :(f=>[`A${f} ⊥ ${t} (стороны квадрата), A${f} — проекция наклонной M${f}.`,`По теореме о трёх перпендикулярах M${f} ⊥ ${t}, значит, расстояние до ${t} — это M${f}.`,`M${f} = √(AM² + A${f}²) = √(${h*h} + ${a*a}) = ${ex(v)} (см).`])(t==='BC'?'B':'D')};}
};
// ---------- 10–11 класс, задачи учебника. chk — данные задачи: по ним tests/calc.test.js считает ответ другим способом ----------
// тройки Пифагора [катет, катет, гипотенуза]
const TRI=[[3,4,5],[4,3,5],[6,8,10],[8,6,10],[5,12,13],[12,5,13],[8,15,17],[15,8,17],[9,12,15],[12,9,15]];
const RATIO=[[1,1],[1,2],[2,1],[1,3],[3,1],[2,3],[3,2],[1,4],[3,4],[4,1]];
const sinT=f=>f===30?'1/2':f===45?'√2/2':'√3/2',cosT=f=>f===60?'1/2':f===45?'√2/2':'√3/2',tgT=f=>f===30?'√3/3':f===45?'1':'√3',RAD=Math.PI/180;
Object.assign(P3,{
  // ----- параллельность в задачах -----
  parSegm(rnd){const t=pick(['per','side','tri'],rnd),a=3+Math.floor(rnd()*8),d=1+Math.floor(rnd()*6),b=a+d;
    if(t==='tri'){const s=pick([[5,6,7],[4,5,6],[7,8,9],[6,8,10],[5,7,9],[8,9,12]],rnd),p=s[0]+s[1]+s[2];
      return {q:`Плоскости α и β параллельны. Через вершины треугольника ABC, который лежит в плоскости α, провели параллельные прямые. Они пересекли плоскость β в точках A₁, B₁, C₁. AB = ${s[0]} см, BC = ${s[1]} см, CA = ${s[2]} см. Найдите периметр треугольника A₁B₁C₁.`,value:p,pic:'parTri',chk:{t,s},
        hint:'Сравни стороны AB и A₁B₁: в какой фигуре они лежат друг напротив друга?',
        sol:['AA₁ ∥ BB₁ и α ∥ β, поэтому ABB₁A₁ — параллелограмм: A₁B₁ = AB.','Точно так же B₁C₁ = BC и C₁A₁ = CA. Треугольники равны по трём сторонам.',`Периметр: ${s.join(' + ')} = ${p} (см).`]};}
    const q0='Плоскости α и β параллельны. Точки A и B лежат в плоскости α. Через них провели параллельные прямые, которые пересекли β в точках A₁ и B₁.';
    return t==='per'?{q:`${q0} AB = ${a} см, AA₁ = ${b} см. Найдите периметр четырёхугольника ABB₁A₁.`,value:2*(a+b),pic:'parSegQ',chk:{t,a,b},hint:'Какой четырёхугольник ABB₁A₁? Вспомни, чему равны его противоположные стороны.',
        sol:['AA₁ ∥ BB₁ по условию, AB ∥ A₁B₁ — плоскость пересекает параллельные плоскости по параллельным прямым. Значит, ABB₁A₁ — параллелограмм.',`Противоположные стороны равны: A₁B₁ = ${a}, BB₁ = ${b}.`,`Периметр: 2 · (${a} + ${b}) = ${2*(a+b)} (см).`]}
      :{q:`${q0} Периметр четырёхугольника ABB₁A₁ равен ${2*(a+b)} см, а отрезок AA₁ на ${d} см длиннее AB. Найдите AA₁.`,value:b,pic:'parSegQ',chk:{t,P:2*(a+b),d},hint:'ABB₁A₁ — параллелограмм. Сумма двух соседних сторон — половина периметра.',
        sol:['ABB₁A₁ — параллелограмм: стороны попарно параллельны.',`Сумма соседних сторон — половина периметра: AB + AA₁ = ${a+b}.`,`Пусть AB = x, тогда AA₁ = x + ${d}. 2x + ${d} = ${a+b}, x = ${a}.`,`AA₁ = ${a} + ${d} = ${b} (см).`]};},
  triPlane(rnd){const [m,n]=pick(RATIO,rnd),u=pick([2,3,4],rnd),w=pick([2,3,4,5],rnd),s=m+n,t=pick(['small','big','cut'],rnd),rel=rnd()<.5;
    const q0='Плоскость α параллельна стороне AB треугольника ABC и пересекает стороны CA и CB в точках A₁ и B₁.',ab=s*w,ab1=m*w,ca=s*u,ca1=m*u;
    if(t==='cut')return {q:`${q0} AB = ${ab} см, A₁B₁ = ${ab1} см, CA = ${ca} см. Найдите отрезок A₁A.`,value:n*u,pic:'triCut',chk:{t,AB:ab,A1B1:ab1,CA:ca},hint:'Сначала найди CA₁ из подобия, потом вычти его из CA.',
      sol:['α ∥ AB, поэтому A₁B₁ ∥ AB и треугольники A₁B₁C и ABC подобны.',`CA₁ : CA = A₁B₁ : AB = ${ab1} : ${ab} = ${m} : ${s}.`,`CA₁ = ${ca} · ${m} : ${s} = ${ca1}.`,`A₁A = CA − CA₁ = ${ca} − ${ca1} = ${n*u} (см).`]};
    const given=rel?`CA₁ : A₁A = ${m} : ${n}`:`CA₁ = ${ca1} см, A₁A = ${n*u} см`;
    return {q:`${q0} ${given}, ${t==='small'?`AB = ${ab} см. Найдите A₁B₁`:`A₁B₁ = ${ab1} см. Найдите AB`}.`,value:t==='small'?ab1:ab,pic:'triCut',chk:{t,CA1:rel?m:ca1,A1A:rel?n:n*u,len:t==='small'?ab:ab1},hint:'Сначала вся сторона: CA = CA₁ + A₁A. Потом отношение CA₁ : CA.',
      sol:['α ∥ AB, поэтому A₁B₁ ∥ AB и треугольники A₁B₁C и ABC подобны.',rel?`Пусть CA₁ = ${m===1?'':m}x, A₁A = ${n===1?'':n}x. Тогда вся сторона CA = ${s}x. Значит, A₁B₁ : AB = CA₁ : CA = ${m} : ${s}.`:`CA = ${ca1} + ${n*u} = ${ca}. A₁B₁ : AB = CA₁ : CA = ${ca1} : ${ca}${u*gcd(m,s)>1?` = ${m/gcd(m,s)} : ${s/gcd(m,s)}`:''}.`,
        t==='small'?`A₁B₁ = ${ab} · ${m} : ${s} = ${ab1} (см).`:`AB = ${ab1} · ${s} : ${m} = ${ab} (см).`]};},
  midQuad(rnd){const a=6+2*Math.floor(rnd()*8),b=a+pick([2,4,6],rnd),t=pick(['per','diag','side'],rnd);
    const q0='Точки A, B, C, D не лежат в одной плоскости. M, N, K, L — середины отрезков AB, BC, CD и DA.';
    if(t==='per')return {q:`${q0} AC = ${a} см, BD = ${b} см. Найдите периметр четырёхугольника MNKL.`,value:a+b,pic:'spaceQuad',chk:{t,AC:a,BD:b},hint:'Каждая сторона MNKL — средняя линия. Найди для неё треугольник и третью сторону.',
      sol:[`MN и LK — средние линии треугольников ABC и ADC: MN = LK = AC : 2 = ${a/2}.`,`NK и ML — средние линии треугольников BCD и ABD: NK = ML = BD : 2 = ${b/2}.`,`Периметр: 2 · (${a/2} + ${b/2}) = ${a+b} (см).`]};
    if(t==='diag')return {q:`${q0} Периметр четырёхугольника MNKL равен ${a+b} см, AC = ${a} см. Найдите BD.`,value:b,pic:'spaceQuad',chk:{t,P:a+b,AC:a},hint:'Вырази периметр через диагонали: каждая сторона — половина AC или BD.',
      sol:['MN = LK = AC : 2 и NK = ML = BD : 2 — средние линии.','Периметр: 2 · (AC : 2 + BD : 2) = AC + BD.',`BD = ${a+b} − ${a} = ${b} (см).`]};
    return {q:`${q0} MNKL — ромб, его периметр равен ${2*a} см. Найдите AC.`,value:a,pic:'spaceQuad',chk:{t,P:2*a},hint:'У ромба все стороны равны. Найди одну сторону, а потом вспомни, какую часть AC она составляет.',
      sol:[`У ромба четыре равные стороны: MN = ${2*a} : 4 = ${NUM(a/2)}.`,'MN — средняя линия треугольника ABC, она вдвое короче AC.',`AC = 2 · ${NUM(a/2)} = ${a} (см).`]};},
  trapSeg(rnd){const t=pick(['mid','end','ratio','ratio'],rnd),q0='Отрезок AB не пересекает плоскость α. Через концы A, B и точку C отрезка провели параллельные прямые, которые пересекли α в точках A₁, B₁ и C₁.';
    if(t==='ratio'){const [m,n]=pick(RATIO.filter(r=>r[0]!==r[1]),rnd),s=m+n,a=2+Math.floor(rnd()*7),k=pick([1,2,3],rnd),b=a+s*k,v=a+m*k;
      return {q:`${q0} AA₁ = ${a} см, BB₁ = ${b} см, AC : CB = ${m} : ${n}. Найдите CC₁.`,value:v,pic:'trapRatio',chk:{t,a,b,m,n},hint:'Проведи AE ∥ A₁B₁. Отрезок CC₁ складывается из AA₁ и куска CF в треугольнике ABE.',
        sol:['Проведём AE ∥ A₁B₁. Она отрезает от BB₁ и CC₁ куски, равные AA₁.',`BE = BB₁ − AA₁ = ${b} − ${a} = ${b-a}.`,`Треугольники ACF и ABE подобны: CF : BE = AC : AB = ${m} : ${s}, поэтому CF = ${b-a} · ${m} : ${s} = ${m*k}.`,`CC₁ = AA₁ + CF = ${a} + ${m*k} = ${v} (см).`]};}
    const c=5+Math.floor(rnd()*9),d=1+Math.floor(rnd()*4),a=c-d,b=c+d;
    return t==='mid'?{q:`${q0} C — середина AB, AA₁ = ${a} см, BB₁ = ${b} см. Найдите CC₁.`,value:c,pic:'trapMid',chk:{t:'ratio',a,b,m:1,n:1},hint:'AA₁B₁B — трапеция, CC₁ — её средняя линия.',
        sol:['AA₁ ∥ BB₁, поэтому AA₁B₁B — трапеция. CC₁ — её средняя линия: C — середина AB и CC₁ параллелен основаниям.',`CC₁ = (AA₁ + BB₁) : 2 = (${a} + ${b}) : 2 = ${c} (см).`]}
      :{q:`${q0} C — середина AB, AA₁ = ${a} см, CC₁ = ${c} см. Найдите BB₁.`,value:b,pic:'trapMid',chk:{t:'end',a,c},hint:'CC₁ = (AA₁ + BB₁) : 2. Значит, AA₁ + BB₁ = 2 · CC₁.',
        sol:['CC₁ — средняя линия трапеции AA₁B₁B: CC₁ = (AA₁ + BB₁) : 2.',`AA₁ + BB₁ = 2 · ${c} = ${2*c}.`,`BB₁ = ${2*c} − ${a} = ${b} (см).`]};},
  trapCrs(rnd){const v=1+Math.floor(rnd()*5),b=2+Math.floor(rnd()*6),a=b+2*v;
    return {q:`Отрезок AB пересекает плоскость α, C — его середина. Через A, B и C провели параллельные прямые, которые пересекли α в точках A₁, B₁ и C₁. AA₁ = ${a} см, BB₁ = ${b} см. Найдите CC₁.`,value:v,pic:'trapCross',chk:{a,b},hint:'Точки A и B по разные стороны плоскости. Проведи AB₁ и найди две средние линии.',
      sol:['Пусть M — середина AB₁. В треугольнике AA₁B₁ отрезок MC₁ — средняя линия, в треугольнике ABB₁ — отрезок MC.',`MC₁ = AA₁ : 2 = ${NUM(a/2)}, MC = BB₁ : 2 = ${NUM(b/2)}.`,`Точки M, C и C₁ лежат на одной прямой, C — между M и C₁: CC₁ = ${NUM(a/2)} − ${NUM(b/2)} = ${v} (см).`]};},
  twoPlanes(rnd){const out=rnd()<.5,u=pick([2,3,4],rnd),w=pick([2,3,4],rnd),t=pick(['far','near'],rnd);
    if(out){const [m,n]=pick(RATIO,rnd),s=m+n,oa=m*u,aa=n*u,ab=m*w,a1=s*w,leg=rnd()<.35;
      const q0='Плоскости α и β параллельны. Из точки O, которая не лежит между плоскостями, проведены два луча. Первый пересекает α и β в точках A и A₁, второй — в точках B и B₁.',why='AB ∥ A₁B₁: плоскость OA₁B₁ пересекает параллельные плоскости по параллельным прямым. Треугольники OAB и OA₁B₁ подобны.';
      if(leg)return {q:`${q0} AB = ${ab} см, A₁B₁ = ${a1} см, OA = ${oa} см. Найдите AA₁.`,value:aa,pic:'lamp',chk:{t:'leg',OA:oa,AB:ab,A1B1:a1},hint:'Сначала найди OA₁ из подобия. Потом вычти OA.',
        sol:[why,`OA₁ : OA = A₁B₁ : AB = ${a1} : ${ab}, OA₁ = ${oa} · ${a1} : ${ab} = ${oa+aa}.`,`AA₁ = OA₁ − OA = ${oa+aa} − ${oa} = ${aa} (см).`]};
      return {q:`${q0} OA = ${oa} см, AA₁ = ${aa} см, ${t==='far'?`AB = ${ab} см. Найдите A₁B₁`:`A₁B₁ = ${a1} см. Найдите AB`}.`,value:t==='far'?a1:ab,pic:'lamp',chk:{t:'out',far:t==='far',OA:oa,AA1:aa,len:t==='far'?ab:a1},hint:'Обе стороны меряй от O: в большом треугольнике это OA₁ = OA + AA₁.',
        sol:[why,`OA₁ = ${oa} + ${aa} = ${oa+aa}.`,t==='far'?`A₁B₁ = AB · OA₁ : OA = ${ab} · ${oa+aa} : ${oa} = ${a1} (см).`:`AB = A₁B₁ · OA : OA₁ = ${a1} · ${oa} : ${oa+aa} = ${ab} (см).`]};}
    const [m,n]=pick(RATIO.filter(r=>r[0]!==r[1]),rnd),oa=m*u,o1=n*u,ab=m*w,a1=n*w,q0='Плоскости α и β параллельны, точка O лежит между ними. Через O проведены две прямые. Первая пересекает α и β в точках A и A₁, вторая — в точках B и B₁.';
    const whole=rnd()<.4;
    return {q:`${q0} ${whole?`AA₁ = ${oa+o1} см, OA = ${oa} см`:`OA = ${oa} см, OA₁ = ${o1} см`}, ${t==='far'?`AB = ${ab} см. Найдите A₁B₁`:`A₁B₁ = ${a1} см. Найдите AB`}.`,value:t==='far'?a1:ab,pic:'hourglass',chk:{t:'in',far:t==='far',OA:oa,OA1:o1,AA1:oa+o1,whole,len:t==='far'?ab:a1},hint:'O между плоскостями. Стороны треугольников — OA и OA₁, по разные стороны от O.',
      sol:['AB ∥ A₁B₁, углы при вершине O вертикальные. Треугольники OAB и OA₁B₁ подобны.',...(whole?[`OA₁ = AA₁ − OA = ${oa+o1} − ${oa} = ${o1}.`]:[]),t==='far'?`A₁B₁ = AB · OA₁ : OA = ${ab} · ${o1} : ${oa} = ${a1} (см).`:`AB = A₁B₁ · OA : OA₁ = ${a1} · ${oa} : ${o1} = ${ab} (см).`]};},
  tetraPer(rnd){const [m,n]=pick(RATIO,rnd),s=m+n,p=pick([2,3,4,5],rnd),q=pick([2,3,4,5,6],rnd),ab=s*p,sc=s*q,kl=n*p,kn=m*q;
    return {q:`Дан тетраэдр SABC, AB = ${ab} см, SC = ${sc} см. На ребре SA взята точка K, AK : KS = ${m} : ${n}. Через K проведена плоскость, параллельная рёбрам AB и SC. Найдите периметр сечения.`,value:2*(kl+kn),pic:'tetraSec',chk:{AB:ab,SC:sc,m,n},hint:'Сечение — параллелограмм KLMN. KL ищи в грани SAB (от вершины S), KN — в грани SAC (от вершины A).',
      sol:['KL ∥ AB и NM ∥ AB, KN ∥ SC и LM ∥ SC. Сечение KLMN — параллелограмм.',`Грань SAB: KL : AB = SK : SA = ${n} : ${s}, KL = ${ab} · ${n} : ${s} = ${kl}.`,`Грань SAC: KN : SC = AK : SA = ${m} : ${s}, KN = ${sc} · ${m} : ${s} = ${kn}.`,`Периметр: 2 · (${kl} + ${kn}) = ${2*(kl+kn)} (см).`]};},
  tetraTopP(rnd){const [m,n]=pick(RATIO,rnd),s=m+n,b=pick([[3,4,5],[4,5,6],[5,6,7],[5,5,6],[4,4,4],[6,7,8]],rnd).map(x=>x*s),P=b[0]+b[1]+b[2],v=P*m/s;
    return {q:`В тетраэдре SABC стороны основания AB = ${b[0]} см, BC = ${b[1]} см, CA = ${b[2]} см. Точка K лежит на ребре SA, SK : KA = ${m} : ${n}. Через K проведена плоскость, параллельная плоскости ABC. Найдите периметр сечения.`,value:v,pic:'tetraTop',chk:{b,m,n},hint:'Все стороны сечения меньше сторон основания в одно и то же число раз: k = SK : SA.',
      sol:['Плоскости параллельны, поэтому KL ∥ AB, LM ∥ BC, MK ∥ CA. Треугольник KLM подобен треугольнику ABC.',`k = SK : SA = ${m} : (${m} + ${n}) = ${m} : ${s}.`,`Периметр основания: ${b.join(' + ')} = ${P}.`,`Периметр сечения: ${P} · ${m} : ${s} = ${v} (см).`]};}
});
const P3G={poly:['cubeScale','cubeDiag','boxDiag','boxArea','prismV','pyrV','pyrInCube','cutCorner','surfPyr','surfPrism'],scale:['cubeScale','pyrMid','prismCut','sphere','pyrInCube'],
  bodies:['cyl','cone','sphere','sphCut','inscr','axial'],parts:['pyrMid','prismCut','pyrInCube','cutCorner','liquid'],surface:['surfPyr','surfPrism','boxArea'],
  cyl:['cyl','axial'],cone:['cone','axial'],sphere:['sphere','sphCut'],inscr:['inscr','liquid'],
  incl:['inclProj','inclAngle'],ttp:['ttpRect','circlePerp','distSq'],perp10:['perpSeg','equiPt','ttpRect','circlePerp','inclProj','inclAngle','distSq'],
  par10:['parSegm','triPlane','midQuad','trapSeg','trapCrs','twoPlanes','tetraPer','tetraTopP']};
// в пробном задании 3 — только его виды, без задач учебника
P3G.all=[...new Set(Object.entries(P3G).filter(([k])=>!['incl','ttp','perp10','par10'].includes(k)).flatMap(([,v])=>v))];

// ---------- векторы в кубе: какому вектору равна сумма ----------
function vecSum(rnd){
  const C={A:[0,0,0],B:[1,0,0],C:[1,1,0],D:[0,1,0],A1:[0,0,1],B1:[1,0,1],C1:[1,1,1],D1:[0,1,1]},names=Object.keys(C);
  const at=p=>names.find(n=>C[n].every((x,i)=>x===p[i])),dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  for(let t=0;t<200;t++){
    const X0=pick(names,rnd);let cur=C[X0];const steps=[];const n=2+Math.floor(rnd()*2);
    for(let k=0;k<n;k++){const d=pick(dirs,rnd),nx=add3(cur,d);if(!at(nx)||steps.some(q=>dot3(q,d)!==0))break;steps.push(d);cur=nx;}
    if(steps.length<n)continue;const end=at(cur);if(end===X0)continue;
    // каждое слагаемое (кроме первого) записываем другим равным вектором
    const terms=steps.map((d,k)=>{if(k===0)return X0+at(add3(C[X0],d));const starts=names.filter(s=>at(add3(C[s],d)));const s=pick(starts,rnd);return s+at(add3(C[s],d));});
    const wrong=names.filter(n2=>n2!==X0&&n2!==end);const opts=[X0+end,...[pick(wrong,rnd)].map(w=>X0+w)];
    let w2;do{w2=X0+pick(wrong,rnd);}while(opts.includes(w2));opts.push(w2);
    return {text:`Куб ABCDA₁B₁C₁D₁. Какому вектору равна сумма векторов ${terms.map(F).join(' + ')}?`,options:opts.map((o,k)=>({t:'вектор '+F(o),why:k?'Замени каждое слагаемое равным вектором так, чтобы начало следующего совпало с концом предыдущего (правило треугольника).':undefined})),correct:0,
      ok:`Верно: ${terms.map(F).join(' + ')} = ${F(X0+end)}. Равные векторы можно переносить, чтобы они шли «цепочкой».`};
  }
  return null;
}

function make(name,rnd=Math.random,kinds){
  if(name==='vecSum')return vecSum(rnd);
  if(GEO[name])return geo(name,rnd,kinds);
  const fam=P3G[name]?pick(P3G[name],rnd):name;
  if(!P3[fam])return null;
  const r=P3[fam](rnd);r.ans=exd(r.value);r.ask='ответ';r.sol=[...r.sol,`! Ответ: ${NUM(r.ans)}.`];
  // «12 см» не разрывается переносом строки
  const nb=t=>t.replace(/([0-9]) (?=см)/g,'$1\u00a0');r.q=nb(r.q);r.sol=r.sol.map(nb);return r;
}
return {make,exact,ex,GEO,P3,P3G,KINDS,solidR};
})();
if(typeof module!=='undefined')module.exports={CALC};
