// Задачи учебника из js/calc.js: ответ каждой задачи считаем ещё раз другим способом — координатами или численно —
// и проверяем, что фигура с такими размерами существует. Данные задачи генератор отдаёт в поле chk.
// Запуск: node tests/calc.test.js [сколько задач каждого вида]
const {CALC}=require('../js/calc.js');
const {PICS,LESSONS,QUIZ}=require('../js/lessons.js');
const N=+process.argv[2]||400,R=Math.random;
let fails=0;const shown={},fail=(f,m)=>{fails++;if((shown[f]=(shown[f]||0)+1)<=3)console.log('  ✗',f,m);};
// ---------- векторы ----------
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len=a=>Math.sqrt(dot(a,a));
const cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dist=(a,b)=>len(sub(a,b)),lerp=(a,b,t)=>add(a,mul(sub(b,a),t));
const need=(c,m)=>{if(!c)throw new Error(m);};
const per=(...p)=>p.reduce((s,x,i)=>s+dist(x,p[(i+1)%p.length]),0);
const rnd3=()=>[R()*2-1,R()*2-1,R()*2-1];
// прямая через P с направлением d и плоскость z = c
const hitZ=(P,d,c)=>{const t=(c-P[2])/d[2];return add(P,mul(d,t));};
// треугольник со сторонами AB=c, BC=a, CA=b в плоскости z=z0
const tri=(c,a,b,z0=0)=>{need(a+b>c&&b+c>a&&c+a>b,'нет такого треугольника');const x=(b*b+c*c-a*a)/(2*c);return [[0,0,z0],[c,0,z0],[x,Math.sqrt(b*b-x*x),z0]];};
const RD=Math.PI/180,norm=(a,b,c)=>cr(sub(b,a),sub(c,a));
// угол между плоскостями (по трём точкам), между прямой и плоскостью с нормалью n; расстояние до прямой; площадь плоского многоугольника
const angP=(p,q)=>{const n=norm(...p),m=norm(...q);return Math.acos(Math.min(1,Math.abs(dot(n,m))/len(n)/len(m)));};
const angLP=(a,b,n)=>{const u=sub(b,a);return Math.asin(Math.min(1,Math.abs(dot(u,n))/len(u)/len(n)));};
const toLine=(p,a,b)=>len(cr(sub(p,a),sub(b,a)))/dist(a,b);
const area=p=>len(p.slice(1,-1).reduce((s,x,i)=>add(s,cr(sub(x,p[0]),sub(p[i+2],p[0]))),[0,0,0]))/2;
// правильный n-угольник со стороной a, центр в начале координат
const ngon=(n,a,z=0)=>{const r=a/2/Math.sin(Math.PI/n);return Array.from({length:n},(_,k)=>[r*Math.cos(2*Math.PI*k/n),r*Math.sin(2*Math.PI*k/n),z]);};
// призма: основание B и вектор бокового ребра; пирамида: основание и вершина. Объём — суммой тетраэдров от центра
const prism=(B,e)=>{const U=B.map(p=>add(p,e)),n=B.length,lat=B.reduce((s,p,i)=>s+area([p,B[(i+1)%n],U[(i+1)%n],U[i]]),0);return {lat,base:area(B),V:Math.abs(dot(B.slice(1,-1).reduce((s,x,i)=>add(s,cr(sub(x,B[0]),sub(B[i+2],B[0]))),[0,0,0]),e))/2};};
// правильная пирамида: боковое ребро, апофема, площади
const reg=(n,a,h)=>{const B=ngon(n,a),S=[0,0,h];return {b:dist(S,B[0]),m:toLine(S,B[0],B[1]),lat:B.reduce((s,p,i)=>s+area([S,p,B[(i+1)%n]]),0),base:area(B)};};
// тело вращения радиуса f(z) от a до b: объём и боковая поверхность численно; round — у сферы шаг берём по углу
const spin=(f,a,b,round)=>{const n=4000;let V=0,S=0;const Rr=round?Math.max(Math.abs(a),Math.abs(b)):0,z=k=>round?-Rr*Math.cos(Math.acos(-a/Rr)+(Math.acos(Math.max(-1,-b/Rr))-Math.acos(-a/Rr))*k/n):a+(b-a)*k/n;
  for(let k=0;k<n;k++){const p=z(k),q=z(k+1),x=f(p),y=f(q),m=f((p+q)/2);V+=Math.PI*(q-p)*(x*x+4*m*m+y*y)/6;S+=Math.PI*(x+y)*Math.hypot(q-p,y-x);}return {V,S};};
// корень функции на отрезке (деление пополам)
const root=(f,a,b)=>{let fa=f(a);need(fa*f(b)<=0,'нет корня');for(let i=0;i<200;i++){const m=(a+b)/2,fm=f(m);if(fa*fm<=0)b=m;else{a=m;fa=fm;}}return (a+b)/2;};

const CHECK={
  // ---------- параллельность ----------
  parSegm(c){
    const a=c.t==='side'?root(x=>4*x+2*c.d-c.P,0,c.P):c.a,b=c.t==='side'?a+c.d:c.b,h=2; // высота между плоскостями меньше отрезка
    if(c.t==='tri'){const [A,B,C]=tri(...c.s),d=[R(),R(),1.5];return per(...[A,B,C].map(P=>hitZ(P,d,3)));}
    const g=Math.asin(Math.min(1,h/b)),d=[Math.cos(g),0,Math.sin(g)],A=[0,0,0],f=R()*6,B=[a*Math.cos(f),a*Math.sin(f),0],A1=hitZ(A,d,h),B1=hitZ(B,d,h);
    need(Math.abs(dist(A,A1)-b)<1e-9,'палка не той длины');return c.t==='side'?dist(A,A1):per(A,B,B1,A1);},
  triPlane(c){
    const f=.4+R()*1.8; // угол при C любой
    if(c.t==='cut'){const g=x=>{const k=x/c.CA;return k*c.AB-c.A1B1;};return c.CA-root(g,0,c.CA);}
    const CA=c.CA1+c.A1A,C=[0,0,0],A=[CA,0,0],cut=k=>k; // C — начало, луч CB под углом f
    const len2=(ab)=>{const p=CA*Math.cos(f),D=ab*ab-(CA*Math.sin(f))**2;return D>=0?p+Math.sqrt(D):NaN;};
    const get=(ab)=>{const F=Math.asin(Math.min(1,.9*ab/CA)),cb=CA*Math.cos(Math.min(f,F))+Math.sqrt(ab*ab-(CA*Math.sin(Math.min(f,F)))**2),q=Math.min(f,F),B=[cb*Math.cos(q),cb*Math.sin(q),0];need(Math.abs(dist(A,B)-ab)<1e-9,'AB');
      const A1=lerp(C,A,c.CA1/CA),dir=sub(B,A);/* A₁B₁ ∥ AB до пересечения с CB */const t=-(cr(A1,B)[2])/cr(dir,B)[2];return dist(A1,add(A1,mul(dir,t)));};
    return c.t==='small'?get(c.len):root(x=>get(x)-c.len,c.len,c.len*50);},
  midQuad(c){
    const make=(ac,bd)=>{const A=rnd3(),u=rnd3(),C=add(A,mul(u,ac/len(u))),B=mul(rnd3(),5),v=rnd3(),D=add(B,mul(v,bd/len(v))),m=(p,q)=>lerp(p,q,.5);return [m(A,B),m(B,C),m(C,D),m(D,A)];};
    if(c.t==='per')return per(...make(c.AC,c.BD));if(c.t==='diag')return root(x=>per(...make(c.AC,x))-c.P,1e-6,200);
    const x=root(x=>per(...make(x,x))-c.P,1e-6,200),q=make(x,x);need(Math.abs(dist(q[0],q[1])-dist(q[1],q[2]))<1e-9,'не ромб');return x;},
  trapSeg(c){
    const d=[R(),R(),1],u=mul(d,1/len(d)),go=(a,b,k)=>{const A=mul(u,a),B=add([5,2,0],mul(u,b)),C=lerp(A,B,k);return dist(C,hitZ(C,d,0));};
    if(c.t==='end')return root(x=>go(c.a,x,.5)-c.c,0,500);need(c.a!==c.b||c.m===c.n,'горизонтальный');return go(c.a,c.b,c.m/(c.m+c.n));},
  trapCrs(c){const d=[R(),R(),1],u=mul(d,1/len(d)),A=mul(u,c.a),B=add([6,1,0],mul(u,-c.b)),C=lerp(A,B,.5);return dist(C,hitZ(C,d,0));},
  twoPlanes(c){
    // O — начало; α: z = 1 (в условных единицах), лучи под случайными наклонами
    const ray=()=>{const d=[R()*2-1,R()*2-1,1];return d;};
    if(c.t==='leg'){need(c.A1B1>c.AB,'α ближе к O');return root(x=>c.AB*(c.OA+x)/c.OA-c.A1B1,0,500);}
    const k=c.t==='out'?(c.OA+c.AA1)/c.OA:-(c.whole?c.AA1-c.OA:c.OA1)/c.OA; // во сколько раз z второй плоскости больше
    const d1=ray(),d2=ray(),A=hitZ([0,0,0],d1,1),B=hitZ([0,0,0],d2,1),A1=hitZ([0,0,0],d1,k),B1=hitZ([0,0,0],d2,k);
    const r=dist(A1,B1)/dist(A,B);return c.far?c.len*r:c.len/r;},
  tetraPer(c){
    // тетраэдр с нужными AB и SC, сечение — настоящей плоскостью
    const A=[0,0,0],B=[c.AB,0,0],C=mul([R(),1+R(),0],4),v=rnd3().map((x,i)=>i===2?1+Math.abs(x):x),S=add(C,mul(v,c.SC/len(v))),K=lerp(A,S,c.m/(c.m+c.n)),n=cr(sub(B,A),sub(S,C));
    const cut=(P,Q)=>{const a=dot(sub(P,K),n),b=dot(sub(Q,K),n);need(a*b<0,'плоскость не пересекла ребро');return lerp(P,Q,a/(a-b));};
    return per(cut(A,S),cut(B,S),cut(B,C),cut(A,C));},
  tetraTopP(c){const [A,B,C]=tri(...c.b),S=[2+R(),1+R(),5+R()],k=c.m/(c.m+c.n);const z=S[2]*(1-k);return per(...[A,B,C].map(P=>hitZ(S,sub(P,S),z)));},
  // ---------- двугранный угол: точки в координатах, угол между плоскостями — через нормали ----------
  dihPoint(c){
    // ребро — ось y, грани z=0 и плоскость под углом f; M — точка второй грани на расстоянии k от ребра
    const M=(f,k)=>[k*Math.cos(f),R()*5,k*Math.sin(f)],toEdge=P=>Math.hypot(P[0],P[2]),toFace=P=>Math.abs(P[2]);
    if(c.t==='h')return toFace(M(c.f*RD,c.MK));if(c.t==='p'){const m=M(c.f*RD,c.MK);return toEdge([m[0],m[1],0]);}
    if(c.t==='k')return root(k=>toFace(M(c.f*RD,k))-c.MH,0,1e4);
    return root(f=>toFace([Math.cos(f)*c.MK,0,Math.sin(f)*c.MK])-c.MH,0,Math.PI/2)/RD;},
  dihTri(c){
    const [B,C,A]=tri(c.bc,c.s,c.s),S=h=>[A[0],A[1],h],ang=h=>angP([S(h),B,C],[A,B,C]);
    if(c.t==='ang')return ang(c.SA)/RD;if(c.t==='tg')return Math.tan(ang(c.SA));
    return toLine(S(root(h=>ang(h)-c.f*RD,1e-6,1e4)),B,C);},
  pyrDih(c){
    const P=ngon(c.n,c.a),S=h=>[0,0,h],ang=h=>angP([S(h),P[0],P[1]],P.slice(0,3)),h=c.t==='ang'?c.SO:root(x=>ang(x)-c.f*RD,1e-6,1e4);
    return c.t==='ang'?ang(h)/RD:c.t==='so'?h:toLine(S(h),P[0],P[1]);},
  perpPts(c){const f=x=>dist([c.ac,0,0],[0,c.cd,x]);return c.t?f(c.last):root(x=>f(x)-c.last,0,1e3);},
  boxDim(c){return root(x=>dist([0,0,0],[c.a,c.b,x])-c.d,0,1e3);},
  boxAng(c){const ang=h=>angLP([0,0,0],[c.a,c.b,h],[0,0,1]);if(c.t==='ang')return ang(c.c)/RD;const h=root(x=>ang(x)-c.f*RD,1e-9,1e5);return c.t==='c'?h:dist([0,0,0],[c.a,c.b,h]);},
  boxPl(c){const ang=h=>angP([[0,0,0],[0,c.ad,0],[c.a,0,h]],[[0,0,0],[0,c.ad,0],[c.a,0,0]]);if(c.t==='ang')return ang(c.h)/RD;if(c.t==='tg')return Math.tan(ang(c.h));
    const h=root(x=>ang(x)-c.f*RD,1e-9,1e5);return area([[0,0,0],[c.a,0,h],[c.a,c.ad,h],[0,c.ad,0]]);},
  // ---------- призма: строим вершины, площадь и объём считаем по граням ----------
  prismS(c){const B=[[0,0,0],[c.a,0,0],[0,c.b,0]],f=h=>prism(B,[0,0,h]);if(c.t==='h')return root(h=>f(h).lat-c.S,1e-6,1e4);const p=f(c.h);return c.t==='lat'?p.lat:p.lat+2*p.base;},
  regPrism(c){const f=(a,h)=>prism(ngon(c.n,a),[0,0,h]);if(c.t==='v')return f(c.a,c.h).V;
    if(c.t==='a')return root(a=>f(a,c.h).lat-c.S,1e-6,1e4);const h=root(h=>{const B=ngon(c.n,c.a);return dist(B[0],add(B[1],[0,0,h]))-c.d;},1e-6,1e4);return f(c.a,h).lat;},
  rhombPr(c){const B=[[-c.p,0,0],[0,-c.q,0],[c.p,0,0],[0,c.q,0]],p=prism(B,[0,0,c.h]);return c.t==='lat'?p.lat:c.t==='v'?p.V:dist(B[0],add(B[2],[0,0,c.h]));},
  oblPr(c){const d=R()*6,f=c.f*RD,edge=l=>[l*Math.cos(f)*Math.cos(d),l*Math.cos(f)*Math.sin(d),l*Math.sin(f)];
    if(c.t==='h')return edge(c.l)[2];if(c.t==='l')return root(l=>edge(l)[2]-c.h,1e-6,1e4);
    const k=Math.sqrt(2*c.S/12);return prism([[0,0,0],[3*k,0,0],[k,4*k,0]].map(p=>mul(p,Math.SQRT2/Math.SQRT2)),edge(c.l)).V;},
  perpSec(c){
    // строим перпендикулярное сечение, а основание режем наклонной плоскостью: площадь и объём — по граням самой призмы
    const T0=tri(...c.s),n=[R()-.5,R()-.5,1],low=P=>[P[0],P[1],-(n[0]*P[0]+n[1]*P[1])/n[2]],B=T0.map(low),f=l=>prism(B,[0,0,l]);
    return c.t==='lat'?f(c.l).lat:c.t==='v'?f(c.l).V:root(l=>f(l).lat-c.S,1e-6,1e4);},
  // ---------- пирамида: вершины в координатах, грани считаем как треугольники ----------
  pyrEl4(c){const f=h=>reg(4,c.a,h);if(c.t==='m')return f(c.h).m;if(c.t==='edge')return f(c.h).b;if(c.t==='h')return root(h=>f(h).m-c.m,1e-6,1e4);return f(root(h=>f(h).b-c.b,1e-6,1e4)).m;},
  polyR(c){const f=a=>{const P=ngon(c.n,a);return {R:len(P[0]),r:toLine([0,0,0],P[0],P[1])};};return c.t==='a'?root(a=>f(a).R-c.R,1e-6,1e4):f(c.a)[c.t];},
  pyrEl36(c){const f=h=>reg(c.n,c.a,h);return c.t==='b'?f(c.h).b:c.t==='m'?f(c.h).m:root(h=>f(h).b-c.b,1e-6,1e4);},
  pyrS(c){const f=h=>reg(c.n,c.a,h);if(c.t==='full'){const p=f(c.h);return p.lat+p.base;}return f(root(h=>c.t==='lat'?f(h).m-c.m:f(h).b-c.b,1e-6,1e4)).lat;},
  pyrEqE(c){const C=[0,0,0],A=[c.p,0,0],B=[0,c.q,0],O=lerp(A,B,.5),S=h=>[O[0],O[1],h],l=h=>{const s=S(h),d=[A,B,C].map(P=>dist(s,P));need(Math.max(...d)-Math.min(...d)<1e-9,'рёбра не равны');return d[0];};return c.t==='l'?l(c.h):root(h=>l(h)-c.l,1e-6,1e4);},
  pyrEqA(c){
    // центр вписанной окружности — по расстояниям до сторон; наклон всех трёх граней проверяем
    const C=[0,0,0],A=[c.p,0,0],B=[0,c.q,0],r=root(r=>toLine([r,r,0],A,B)-r,1e-6,Math.min(c.p,c.q)/2),S=h=>[r,r,h],E=[[A,B],[B,C],[C,A]],ang=h=>angP([S(h),A,B],[A,B,C]),h=root(h=>ang(h)-c.f*RD,1e-9,1e4);
    for(const [X,Y] of E)need(Math.abs(angP([S(h),X,Y],[A,B,C])-c.f*RD)<1e-7,'грани наклонены по-разному');
    return c.t==='h'?h:c.t==='m'?toLine(S(h),A,B):E.reduce((s,[X,Y])=>s+area([S(h),X,Y]),0);},
  frust4(c){
    const f=h=>{const L=ngon(4,c.a),U=ngon(4,c.b,h),m=dist(lerp(L[0],L[1],.5),lerp(U[0],U[1],.5));return {m,lat:4*area([L[0],L[1],U[1],U[0]])};};need(c.a>c.b,'верх больше низа');
    if(c.t==='m')return f(c.h).m;if(c.t==='lat')return f(c.h).lat;if(c.t==='h')return root(h=>f(h).m-c.m,1e-6,1e4);
    // объём — суммой тонких слоёв (Симпсон точен для квадратичной функции)
    const s=z=>(c.a+(c.b-c.a)*z/c.h)**2;return c.h/6*(s(0)+4*s(c.h/2)+s(c.h));},
  // ---------- тела вращения: длины — по теореме Пифагора на координатах, площади и объёмы — численным интегралом ----------
  cylNet(c){const r=c.t==='h'?c.r:c.c/2;if(c.t==='h')return root(h=>spin(z=>r,0,h).S/Math.PI-c.S,1e-6,1e3);const b=spin(z=>r,0,c.h);return c.t==='v'?b.V/Math.PI:b.S/Math.PI+2*r*r;},
  coneNet(c){
    // длина дуги сектора = длина окружности основания
    const arc=(l,a)=>l*a*RD;if(c.t==='ang')return root(a=>arc(c.l,a)-2*Math.PI*c.r,0,360);const r=root(r=>2*Math.PI*r-arc(c.l,c.a),0,c.l);
    return c.t==='r'?r:spin(z=>r*z/Math.sqrt(c.l**2-r*r),0,Math.sqrt(c.l**2-r*r)).S/Math.PI;},
  coneFr(c){need(c.R>c.r,'радиусы');const l=h=>dist([c.R,0,0],[c.r,0,h]);if(c.t==='l')return l(c.h);if(c.t==='h')return root(h=>l(h)-c.l,0,1e3);const b=spin(z=>c.R+(c.r-c.R)*z/c.h,0,c.h);return (c.t==='lat'?b.S:b.V)/Math.PI;},
  cylPar(c){const ab=d=>{const y=root(y=>Math.hypot(d,y)-c.R,0,c.R);return dist([d,y,0],[d,-y,0]);};return c.t==='s'?ab(c.d)*c.h:c.t==='h'?c.S/ab(c.d):root(d=>ab(d)*c.h-c.S,0,c.R*(1-1e-12));},
  coneCut(c){const rad=x=>{const A=[c.R,0,0],S=[0,0,c.H];return hitZ(S,sub(A,S),c.H-x)[0];};if(c.t==='x')return root(x=>rad(x)-c.r,0,c.H);const r=rad(c.x!=null?c.x:c.H-c.low);need(r<c.R,'сечение вне конуса');return c.t==='r'?r:r*r;},
  sphSec(c){const r=(R,d)=>root(x=>dist([0,0,0],[x,0,d])-R,0,R);if(c.t==='s')return r(c.R,c.d)**2;if(c.t==='d')return root(d=>r(c.R,d)**2-c.S,0,c.R);
    const R=dist([0,0,0],[Math.sqrt(c.S),0,c.d]);return spin(z=>Math.sqrt(Math.max(0,R*R-z*z)),-R,R,true).S/Math.PI;},
  sphTan(c){const O=[0,0,c.R],a=R()*6,M=x=>[x*Math.cos(a),x*Math.sin(a),0];if(c.t==='am')return root(x=>dist(O,M(x))-c.m,0,1e3);if(c.t==='om')return dist(O,M(c.a));
    // ближайшая точка — перебором точек сферы в плоскости OAM
    let best=1e9,f0=0,w=Math.PI;for(let s=0;s<40;s++){let bf=f0;for(let k=-20;k<=20;k++){const f=f0+w*k/20,d=Math.hypot(c.R*Math.sin(f)-c.a,c.R-c.R*Math.cos(f));if(d<best){best=d;bf=f;}}f0=bf;w/=5;if(w<1e-9)break;}return best;},
  cylObl(c){const V=l=>c.r*c.r*l*Math.sin(c.f*RD);return c.t==='v'?V(c.l):root(l=>V(l)-c.V,0,1e4);},
  sphSeg(c){const h=c.h!=null?c.h:c.R-c.d;need(h>0&&h<c.R,'не меньший сегмент');const b=spin(z=>Math.sqrt(Math.max(0,c.R*c.R-z*z)),c.R-h,c.R,true);return (c.t==='s'?b.S:b.V)/Math.PI;}
};

// подсказки-ступени: 2–3 разных, ответа в них нет
function hintOk(f,g){
  if(!Array.isArray(g.hints)||g.hints.length<2||g.hints.length>3||g.hints.some(h=>!h||h.length<5||/undefined|NaN/.test(h)))return fail(f,'подсказки: '+JSON.stringify(g.hints));
  const last=g.hints[g.hints.length-1];if(g.ans&&(last+' ').split('= ').slice(1).some(x=>x.startsWith(g.ans+' (')||x.trim()===g.ans||x.trim()===g.ans+'.'))fail(f,'в подсказке ответ '+g.ans+': '+last);
}
// и у старых видов: задание 3, метод координат, векторы
for(const f of [...Object.keys(CALC.P3),...Object.keys(CALC.GEO),'vecSum'])for(let i=0;i<60;i++){const g=CALC.make(f);if(!g)fail(f,'нет задачи');else hintOk(f,g);}
const groups=Object.entries(CALC.P3G).filter(([k])=>/10$|11$/.test(k)&&k!=='perp10'),fams=[...new Set(groups.flatMap(([,v])=>v))];
let total=0;
for(const f of fams){
  if(!CHECK[f]){fail(f,'нет независимой проверки');continue;}
  const seen=new Set();
  for(let i=0;i<N;i++){
    const g=CALC.make(f);total++;seen.add(g.q);
    if(!(g.value>0&&isFinite(g.value))||!CALC.exact(g.value)){fail(f,'ответ '+g.value+': '+g.q);continue;}
    let v;try{v=CHECK[f](g.chk,g);}catch(e){fail(f,e.message+': '+g.q);continue;}
    if(!(Math.abs(v-g.value)<1e-6*Math.max(1,g.value)))fail(f,`в задаче ${g.value}, проверка ${v}: ${g.q}`);
    if(!PICS[g.pic])fail(f,'нет рисунка '+g.pic);
    hintOk(f,g);
    const all=[g.q,g.hint,...g.sol].join(' ');if(/undefined|NaN|null|\d\.\d|Infinity/.test(all))fail(f,'мусор в тексте: '+all);
    if(!g.sol[g.sol.length-1].startsWith('! Ответ'))fail(f,'нет ответа в разборе');
    // буквы из условия должны быть на рисунке
    const lab=new Set([...PICS[g.pic].matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m=>m[1])),pts=new Set((g.q.match(/[A-Z]₁?/g)||[]));
    for(const p of pts)if(!lab.has(p)&&!lab.has(p.replace('₁',''))&&!(g.skip||'').includes(p))fail(f,`точки ${p} нет на рисунке ${g.pic}: ${g.q}`);
  }
  if(seen.size<12)fail(f,'мало разных задач: '+seen.size);
}
// рисунки: каждый упомянутый существует
for(const l of LESSONS)for(const x of l.steps)if(x.pic&&!PICS[x.pic])fail(l.title,'нет рисунка '+x.pic);
for(const k in QUIZ)for(const q of QUIZ[k])if(q.pic&&!PICS[q.pic])fail('вопрос темы '+k,'нет рисунка '+q.pic);
console.log(fails?`\nОшибок: ${fails}`:`Всё в порядке: ${fams.length} видов задач, ${total} задач пересчитано другим способом`);
process.exit(fails?1:0);
