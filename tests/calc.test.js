// Задачи учебника из js/calc.js: ответ каждой задачи считаем ещё раз другим способом — координатами или численно —
// и проверяем, что фигура с такими размерами существует. Данные задачи генератор отдаёт в поле chk.
// Запуск: node tests/calc.test.js [сколько задач каждого вида]
const {CALC}=require('../js/calc.js');
const {PICS,LESSONS,QUIZ}=require('../js/lessons.js');
const N=+process.argv[2]||400,R=Math.random;
let fails=0;const fail=(f,m)=>{if(++fails<30)console.log('  ✗',f,m);};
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
  tetraTopP(c){const [A,B,C]=tri(...c.b),S=[2+R(),1+R(),5+R()],k=c.m/(c.m+c.n);const z=S[2]*(1-k);return per(...[A,B,C].map(P=>hitZ(S,sub(P,S),z)));}
};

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
    if(!g.hint)fail(f,'нет подсказки');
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
