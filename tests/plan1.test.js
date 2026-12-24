// Планиметрия, темы 1–6 (js/plan1.js): каждая задача пересчитана другим способом по числам из её условия, шаги и рисунки — целые.
// Запуск: node tests/plan1.test.js
const {PLAN}=require('../js/plan.js');
const L0=PLAN.LEVELS.length,old=PLAN.LESSONS.map(l=>l.title);
PLAN.figLog=[]; // подписи чертежей вместе с настоящими размерами
require('../js/plan1.js');
const {P3,P3G,LESSONS,LEVELS,QUIZ,PICS,CALC}=PLAN;
let fails=0;const seen={};const fail=(w,m)=>{fails++;if((seen[w]=(seen[w]||0)+1)<=3)console.log('  ✗',w,'—',m);};
const rad=d=>d*Math.PI/180,near=(a,b,e=1e-6)=>Math.abs(a-b)<=e*Math.max(1,Math.abs(b));
// числа условия по порядку: 12 · 4√3 · 9/2 · 2,5
const nums=q=>[...q.replace(/[₀-₉]/g,'').matchAll(/(\d+(?:,\d+)?)?(√(\d+))?(?:\/(\d+))?/g)].filter(m=>m[1]||m[2]).map(m=>(m[1]?+m[1].replace(',','.'):1)*(m[3]?Math.sqrt(+m[3]):1)/(m[4]?+m[4]:1));
const has=(q,s)=>q.includes(s);
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],len=a=>Math.hypot(a[0],a[1]),dist=(a,b)=>len(sub(a,b));
const angle=(a,b,c)=>{const u=sub(a,b),v=sub(c,b);return Math.atan2(Math.abs(cross(u,v)),u[0]*v[0]+u[1]*v[1])*180/Math.PI;};
const pol=(r,d,o=[0,0])=>[o[0]+r*Math.cos(rad(d)),o[1]+r*Math.sin(rad(d))];
const area=(...p)=>Math.abs(p.reduce((s,a,i)=>s+cross(a,p[(i+1)%p.length]),0))/2;
const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],at=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const toLine=(m,a,b)=>Math.abs(cross(sub(b,a),sub(m,a)))/dist(a,b);
// треугольник по двум углам (A, C) и по трём сторонам: null, если такого нет
const triA=(a,c,w=1)=>{if(!(a>0&&c>0&&a+c<180))return null;const h=w/(1/Math.tan(rad(a))+1/Math.tan(rad(c)));return {A:[0,0],B:[h/Math.tan(rad(a)),h],C:[w,0]};};
const triS=(ab,bc,ac)=>{if(!(ab+bc>ac&&ab+ac>bc&&ac+bc>ab))return null;const x=(ab*ab+ac*ac-bc*bc)/(2*ac);return {A:[0,0],B:[x,Math.sqrt(ab*ab-x*x)],C:[ac,0]};};
// корень возрастающей или убывающей функции на отрезке
const solve=(f,a,b)=>{let fa=f(a);for(let i=0;i<200;i++){const m=(a+b)/2,v=f(m);if((v>0)===(fa>0)){a=m;fa=v;}else b=m;}return (a+b)/2;};
// восемь углов при параллельных y = 1 и y = 0: угол i равен v, найти угол j
const eight=(i,v,j)=>{const f=i%2?v:180-v,M=[1/Math.tan(rad(f)),1],N=[0,0],T=pol(999,f),S=pol(999,f+180),R1=[99,1],L1=[-99,1],R2=[99,0],L2=[-99,0];
  const a={1:[R1,M,T],2:[L1,M,T],3:[L1,M,N],4:[R1,M,N],5:[R2,N,M],6:[L2,N,M],7:[L2,N,S],8:[R2,N,S]};return near(angle(...a[i]),v)?angle(...a[j]):null;};
// K.вид = (числа условия, текст) → ответ другим способом
const K={
  // 1. Углы и прямые: ставим точки на ось и лучи на окружность
  segSum:(n,q)=>has(q,'длину отрезка AB')?n[0]+n[1]:solve(x=>x+n[1]-n[0],0,100),
  segMid:([a,b],q)=>{const A=0,C=a,B=a+b,M=(A+C)/2;return has(q,'K —')?Math.abs((C+B)/2-M):B-M;},
  segRatio:([s,k],q)=>solve(x=>(has(q,' на ')?x+k:k*x)+x-s,0,s),
  angSum:([a,b],q)=>has(q,'∠COB =')?angle(pol(1,0),[0,0],pol(1,a+b)):angle(pol(1,b),[0,0],pol(1,a)),
  angBis:(n,q)=>has(q,'MOK')?angle(pol(1,n[0]/2),[0,0],pol(1,n[0]+n[1]/2)):has(q,'весь угол')?solve(x=>x/2-n[0],0,360):angle([1,0],[0,0],mid([1,0],pol(1,n[0]))),
  angAdj:([f])=>angle([-1,0],[0,0],pol(1,f)),
  angAdjK:([k],q)=>solve(x=>180-x-(has(q,' на ')?x+k:k*x),0,90),
  angVert:([x],q)=>has(q,'трёх')?360-x:has(q,'Сумма')?angle([-1,0],[0,0],pol(1,x/2)):angle([-1,0],[0,0],pol(1,x+180)),
  angPerp:([x],q)=>angle(pol(1,90-x),[0,0],has(q,'угол DOB')?[1,0]:[-1,0]),
  angBisAdj:([a])=>angle([-1,0],[0,0],pol(1,(180-a)/2)),
  // 2. Треугольник: строим его по сторонам или углам
  perim:(n,q)=>{const t=/Периметр треугольника/.test(q)?triS(n[1],n[2],n[0]-n[1]-n[2]):triS(n[0],n[1],has(q,'больше')?n[0]+n[2]:has(q,'меньше')?n[0]-n[2]:n[2]);return t&&(/Периметр треугольника/.test(q)?dist(t.A,t.C):dist(t.A,t.B)+dist(t.B,t.C)+dist(t.A,t.C));},
  triMed:(n,q)=>{if(n.length===1)return dist([0,0],mid([0,0],[n[0],0]));const t=triS(n[0],n[1],2*n[2]);return t&&near(dist(t.A,mid(t.A,t.C)),n[2])?dist(t.A,t.B)+dist(t.B,t.C)+dist(t.A,t.C):null;},
  triMedP:([a,b,p],q,r)=>{const t=triS(a,b,r.chk.ac),M=t&&mid(t.A,t.C);return t&&near(a+dist(t.B,M)+dist(t.A,M),p)?dist(t.B,t.C)+dist(t.B,M)+dist(M,t.C):null;},
  triBis:([a],q)=>has(q,'угол ABL')?angle([1,0],[0,0],mid([1,0],pol(1,a))):solve(x=>angle([1,0],[0,0],mid([1,0],pol(1,x)))-a,1,179),
  eqTri:(n,q)=>{const t=has(q,'∠A')?triS(n[0],n[1],n[2]):triS(n[1],n[2],n[0]-n[1]-n[2]);return t&&(has(q,'∠A')?dist(t.B,t.C):dist(t.A,t.C));},
  eqCross:(n,q)=>{if(n.length===1)return n[0];const t=triS(n[0],n[1],n[2]);if(!t)return null;const s=p=>[2*t.B[0]-p[0],2*t.B[1]-p[1]];return dist(t.A,t.B)+dist(t.C,t.B)+dist(s(t.A),s(t.C));},
  eqKite:([a],q)=>{const f=has(q,'∠BAC =')?a:a/2,B=pol(1,f),D=[B[0],-B[1]];return f<90?(has(q,'∠BAC =')?angle(B,[0,0],D):angle(B,[0,0],[1,0])):null;},
  isoP:(n,q)=>{const t=has(q,'Найди периметр')?triS(n[1],n[1],n[0]):has(q,'Найди основание')?triS(n[1],n[1],n[0]-2*n[1]):triS((n[1]-n[0])/2,(n[1]-n[0])/2,n[0]);return t&&(has(q,'Найди периметр')?2*dist(t.A,t.B)+dist(t.A,t.C):has(q,'Найди основание')?dist(t.A,t.C):dist(t.C,t.B));},
  isoEq:([p,d],q)=>{const s=has(q,'больше')?1:-1,x=solve(x=>x+x+x+s*d-p,0,p);return triS(x,x,x+s*d)?x:null;},
  isoAdj:([a],q)=>{const f=has(q,'Найди угол A.')?solve(x=>{const t=triA(x,x);return angle([2,0],t.C,t.B)-a;},1,89):a,t=triA(f,f);return has(q,'Найди угол A.')?f:angle([2,0],t.C,t.B);},
  isoMed:(n,q)=>{if(has(q,'Найди AM'))return n[1]/2;if(has(q,'высота'))return 2*n[0];const t=triA(90-n[0],90-n[0]);return near(angle(t.A,t.B,mid(t.A,t.C)),n[0])?angle(t.A,t.B,t.C):null;},
  equi:(n)=>n.length===1?n[0]/3/2:(t=>t&&dist(t.A,t.B))(triS((n[1]-n[0]/3)/2,(n[1]-n[0]/3)/2,n[0]/3)),
  // 3. Параллельные прямые: чертёж по координатам, угол — между векторами
  parAng:(n,q,r)=>eight(r.chk.i,r.chk.v,r.chk.j),
  parWhen:(n,q,r)=>eight(r.chk.i,r.chk.v,r.chk.j),
  parOneK:([k],q)=>solve(x=>180-x-(has(q,' на ')?x+k:k*x),0,90),
  parSum:([s],q)=>has(q,'каждый')?eight(5,s/2,1):eight(5,s/2,6),
  parTri:([a],q)=>{const A=has(q,'DEC')?50:a,c=has(q,'DEC')?solve(x=>{const t=triA(50,x);return angle(mid(t.A,t.B),mid(t.B,t.C),t.C)-a;},1,129):50,t=triA(A,Math.min(c,170-A)),D=mid(t.A,t.B),E=mid(t.B,t.C);return has(q,'BDE')?angle(t.B,D,E):has(q,'ADE')?angle(t.A,D,E):angle(t.A,t.C,t.B);},
  parBis:([a],q)=>{const C=f=>{const B=pol(1,-f),h=B[1];return {B,C:[h/Math.tan(rad(-f/2)),h]};};if(has(q,'AB =')){const p=C(50);return a*dist(p.B,p.C)/dist(p.B,[0,0]);}if(has(q,'∠BAD =')){const p=C(a);return angle([0,0],p.C,p.B);}return solve(f=>{const p=C(f);return angle([0,0],p.C,p.B)-a;},1,179);},
  parZig:(n,q)=>{const Z=(a,b)=>angle([-1/Math.tan(rad(a)),1],[0,0],[-1/Math.tan(rad(b)),-1]);return has(q,'Найди угол ACB')?Z(n[0],n[1]):solve(b=>Z(n[1],b)-n[0],.1,89.9);},
  parBisTri:([a],q)=>{const f=has(q,'LK =')?70:a,t=triA((180-f)*.45,(180-f)*.55,5),ab=dist(t.A,t.B),bc=dist(t.B,t.C),r=ab/(ab+bc),L=at(t.A,t.C,r),K=at(t.B,t.C,r);return near(cross(sub(K,L),sub(t.B,t.A)),0,1e-9)?has(q,'LK =')?a*dist(t.B,K)/dist(L,K):angle(t.B,L,K):null;},
  // 4. Сумма углов и прямоугольный треугольник
  triAng:([x,y],q)=>{const t=has(q,'∠C =')?triA(x,y):triA(x,solve(c=>{const z=triA(x,c);return angle(z.A,z.B,z.C)-y;},.1,179.9-x));return has(q,'∠C =')?angle(t.A,t.B,t.C):angle(t.A,t.C,t.B);},
  triAngK:([x,y,z],q)=>{const u=solve(u=>{const t=triA(x*u,z*u);return angle(t.A,t.B,t.C)-y*u;},.01,179.9/(x+z)),L=[x*u,y*u,z*u];return has(q,'больший')?Math.max(...L):Math.min(...L);},
  isoAng:([a],q)=>{const ap=f=>{const t=triA(f,f);return angle(t.A,t.B,t.C);};return has(q,'Найди угол A')?solve(f=>ap(f)-a,.1,89.9):ap(a);},
  extAng:([x,y],q)=>{const e=(a,b)=>{const t=triA(a,180-a-b);return angle(t.B,t.C,[2*t.C[0],0]);};return has(q,'Найди угол BCD')?e(x,y):solve(v=>e(v,y)-x,.1,179.9-y);},
  extIso:([a])=>solve(f=>{const t=triA(f,f);return angle(at(t.A,t.B,2),t.B,t.C)-a;},.1,89.9),
  triIneq:([a,b])=>{const v=[[a,a,b],[a,b,b]].filter(s=>triS(...s));return v.length===1?v[0].reduce((x,y)=>x+y):null;},
  triMax:([a,b],q)=>{const v=[];for(let c=1;c<a+b+5;c++)if(triS(a,b,c))v.push(c);return has(q,'наибольшую')?v[v.length-1]:v[0];},
  rtAng:([a],q)=>has(q,'Найди угол B')?angle([Math.cos(rad(a)),0],[0,Math.sin(rad(a))],[0,0]):solve(x=>{const B=[0,Math.tan(rad(x))];return angle([1,0],B,[0,0])-angle([0,0],[1,0],B)-a;},.1,89.9),
  rtH:([a],q)=>{const C=pol(Math.cos(rad(a)),a),H=[C[0],0];return angle(has(q,'BCH')?[1,0]:[0,0],C,H);},
  rt30:([f,x],q)=>{const c=1,ac=Math.cos(rad(f)),bc=Math.sin(rad(f));return has(q,'Найди катет BC')?x*bc:has(q,'Найди гипотенузу')?x/bc:x*ac;},
  rt30h:([f,x],q)=>{const C=pol(Math.cos(rad(f)),f),bh=1-C[0];return has(q,'Найди BH')?x*bh:x/bh;},
  rtMed:([x],q)=>{const r=dist(pol(Math.cos(rad(33)),33),[.5,0]);return has(q,'Найди CM')?x*r:x/r;},
  rtMedAng:([a],q)=>{const C=pol(Math.cos(rad(a)),a),M=[.5,0];return has(q,'угол CMB')?angle(C,M,[1,0]):has(q,'угол MCB')?angle(M,C,[1,0]):angle(M,C,[C[0],0]);},
  distBis:([x,y],q)=>{const h=has(q,'AL =')?Math.asin(x/y):.6,B=[0,Math.tan(h)],A=[1,0],l=B[1]/(B[1]+dist(A,B)),L=[l,0];return near(angle(A,B,L),angle(L,B,[0,0]))?has(q,'AL =')?y/dist(A,L):x*toLine(L,A,B)/l:null;},
  distLine:(n,q)=>{const d=toLine(pol(1,30),[0,0],[1,0]);return has(q,'Найди расстояние')?n[1]*d:n[0]/d;},
  // 5. Четырёхугольники
  polyAng:(n,q)=>{const S=k=>{const v=Array.from({length:k},(_,i)=>pol(1,360*i/k));return v.reduce((s,p,i)=>s+angle(v[(i+k-1)%k],p,v[(i+1)%k]),0);},w={'пяти':5,'шести':6,'семи':7,'восьми':8,'девяти':9,'десяти':10,'двенадцати':12},k=w[(q.match(/(двенадцати|пяти|шести|семи|восьми|девяти|десяти)угольник/)||[])[1]];return has(q,'сумму')?S(k):has(q,'один угол')?S(k)/k:[...Array(20).keys()].slice(3).find(m=>near(S(m),n[0]));},
  quadAng:([a,b,d])=>{const B=pol(4,a),e=pol(1,a+b-180),f=pol(1,180-d),k=cross(sub([6,0],B),f)/cross(e,f),C=[B[0]+e[0]*k,B[1]+e[1]*k];return k>0&&C[1]>0?angle(B,C,[6,0]):null;},
  parP:(n,q)=>has(q,'Найди периметр')?(()=>{const B=pol(n[0],50);return 2*dist([0,0],B)+dist(B,[B[0]+n[1],B[1]])+n[1];})():solve(x=>has(q,'Сторона AD')?x+x+(x+n[1])*2-n[0]:2*x+2*n[1]-n[0],0,n[0]),
  parAngS:([a],q)=>{const B=f=>{const b=pol(3,f);return angle([0,0],b,[b[0]+5,b[1]]);};return has(q,'Сумма')?B(a/2):has(q,'больше')?solve(f=>B(f)-f-a,1,90):B(a);},
  parDiag:([ac,bd,ab])=>{const t=triS(ac/2,bd/2,ab);return t&&dist(t.A,t.B)+dist(t.B,t.C)+dist(t.A,t.C);},
  parBisK:([x,y],q)=>{const per=has(q,'KC ='),f=50,ab=x,B=pol(ab,f),k=B[1]/Math.tan(rad(f/2)),K=[k,B[1]],bk=dist(B,K);return per?(near(bk,x)?2*(ab+bk+y):null):y-bk;},
  rectDiag:(n,q)=>{const R=f=>({A:[0,0],B:[0,Math.sin(rad(f))],D:[Math.cos(rad(f)),0],C:[Math.cos(rad(f)),Math.sin(rad(f))],O:[Math.cos(rad(f))/2,Math.sin(rad(f))/2]});if(has(q,'∠CAD')){const r=R(n[0]);return angle(r.A,r.O,r.B);}if(has(q,'∠AOB')){const r=R(solve(f=>{const z=R(f);return angle(z.A,z.O,z.B)-60;},1,89));return n[1]*dist(r.A,r.B);}const r=R(37);return n[0]*dist(r.B,r.O);},
  rhAng:([a,x],q)=>{const P=f=>({A:[-Math.cos(rad(f)),0],B:[0,Math.sin(rad(f))],C:[Math.cos(rad(f)),0],D:[0,-Math.sin(rad(f))]});if(has(q,'периметр')){const r=P(a/2);return 4*x*dist(r.A,r.B)/dist(r.B,r.D);}if(has(q,'угол BAC')){return solve(f=>{const r=P(f);return angle(r.B,r.A,r.D)-a;},1,89);}const r=P(a);return angle(r.A,r.B,r.C);},
  midTri:(n,q)=>{if(n.length===1){const d=dist(mid([0,0],[2,5]),mid([2,5],[1,0]));return has(q,'Найди MN')?n[0]*d:n[0]/d;}const t=triS(...n);if(!t)return null;const a=mid(t.A,t.B),b=mid(t.B,t.C),c=mid(t.A,t.C);return dist(a,b)+dist(b,c)+dist(a,c);},
  thales:(n,q)=>{const N=has(q,'отложены 3')?3:4,B1=has(q,'Найди OB₁')?n[1]/N:n[1],A1=pol(1,40),u=sub([B1,0],A1),An=pol(N,40),Bn=An[0]-An[1]*u[0]/u[1];return has(q,'Найди OB₁')?(near(Bn,n[1])?B1:null):Bn-B1;},
  trapAng:(n,q)=>{if(has(q,'равнобедренная')){const f=n[0],h=1,B=[h/Math.tan(rad(f)),h],C=[9-h/Math.tan(rad(f)),h];return angle(B,C,[9,0]);}return solve(d=>{const C=[99-1/Math.tan(rad(d)),1];return angle([1/Math.tan(rad(n[0])),1],C,[99,0])-n[1];},1,179);},
  trapMid:([x,y],q)=>{const m=(b,a)=>dist(mid([0,0],[1,3]),mid([1+b,3],[a,0]));return has(q,'Найди среднюю')?m(x,y):has(q,'меньшее основание.')?solve(b=>m(b,y)-x,0,99):solve(a=>m(y,a)-x,0,99);},
  trapIso:([x,y],q)=>{const B=(a,b)=>solve(t=>dist([0,0],[t,3])-dist([t+b,3],[a,0]),-5,a);return has(q,'Найди AH')?B(x,y):solve(b=>B(x+y,b)-x,0,x+y);},
  trapMidD:([x,y],q)=>{const a=has(q,'Основания')?y:null,f=(b,a)=>{const A=[0,0],B=[1,3],C=[1+b,3],D=[a,0],M=mid(A,B),N=mid(C,D),K=at(A,C,.5);return [dist(M,K),dist(K,N)];};if(a!==null)return Math.max(...f(x,y));return solve(v=>f(2*x,v)[1]-y,0,99);},
  // 6. Площади и теорема Пифагора
  areaRect:([x,y],q)=>has(q,'Стороны')?area([0,0],[x,0],[x,y],[0,y]):solve(b=>has(q,'Периметр')?2*(b+y)-x:area([0,0],[y,0],[y,b],[0,b])-x,0,999)*(has(q,'Периметр')?y:1),
  areaSq:([x],q)=>{const a=solve(a=>(has(q,'Периметр')?4*a:area([0,0],[a,0],[a,a],[0,a]))-x,0,999);return has(q,'Периметр')?a*a:4*a;},
  areaPar:([x,y],q)=>{const S=(a,h)=>area([0,0],[2,h],[2+a,h],[a,0]);return has(q,'Найди площадь')?S(x,y):solve(h=>S(y,h)-x,0,999);},
  areaPar2:([a,b,h])=>{if(h>b)return null;const x=Math.sqrt(b*b-h*h);return toLine([x,h],[a,0],[a+x,h]);},
  areaTri:([x,y],q)=>{const S=(c,h)=>area([0,0],[1,h],[c,0]);return has(q,'Найди площадь')?S(x,y):solve(h=>S(y,h)-x,0,999);},
  areaRt:([x,y],q)=>{const S=(c,h)=>area([0,0],[0,h],[c,0]);return has(q,'Найди площадь')?S(x,y):solve(h=>S(y,h)-x,0,999);},
  areaTriH:([c,b,h])=>h>b?null:toLine([0,0],[c-Math.sqrt(b*b-h*h),h],[c,0]),
  areaTrap:(n,q)=>{const S=(b,a,h)=>area([0,0],[1,h],[1+b,h],[a,0]);return has(q,'Найди площадь')?S(...n):solve(h=>S(n[1],n[2],h)-n[0],0,999);},
  areaRh:([x,y],q)=>{const S=(p,r)=>area([-p/2,0],[0,r/2],[p/2,0],[0,-r/2]);return has(q,'Найди его')?S(x,y):solve(v=>S(y,v)-x,0,999);},
  // формула Пика: внутренние узлы + половина граничных − 1
  areaGrid:(n,q,r)=>{const p=r.chk.pts,g=(a,b)=>b?g(b,a%b):a;let B=0,I=0;p.forEach((a,i)=>{const b=p[(i+1)%p.length];B+=g(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]));});
    for(let x=0;x<20;x++)for(let y=0;y<20;y++){const s=p.map((a,i)=>cross(sub(p[(i+1)%p.length],a),sub([x,y],a)));if(s.every(v=>v>0)||s.every(v=>v<0))I++;}
    // в рисунке те же клетки: стороны многоугольника кратны шагу сетки
    const d=[...r.pic.matchAll(/<path d="(M[^"]*Z)"/g)].map(m=>m[1])[0],v=[...d.matchAll(/([\d.]+) ([\d.]+)/g)].map(m=>[+m[1],+m[2]]),k=dist(v[0],v[1])/dist(p[0],p[1]);if(!v.every((a,i)=>near(dist(a,v[(i+1)%v.length])/k,dist(p[i],p[(i+1)%p.length]),.01)))return null;return I+B/2-1;},
  areaRatio:(n,q)=>{if(has(q,'медиана')){const t={A:[0,0],B:[1,3],C:[4,0]},K=mid(t.B,mid(t.A,t.C));return n[0]*area(t.A,t.B,K)/area(t.A,t.B,t.C);}const [m,k,S]=n,A=[0,0],B=[1,3],C=[4,0],M=at(A,C,m/(m+k));return has(q,'площадь треугольника ABM.')?S*area(A,B,M)/area(A,B,C):S*area(C,B,M)/area(A,B,M);},
  pyt:([x,y],q)=>has(q,'Катеты')?dist([x,0],[0,y]):solve(b=>dist([y,0],[0,b])-x,0,x),
  pytRoot:([x,y],q)=>has(q,'Катеты')?dist([x,0],[0,y]):solve(b=>dist([y,0],[0,b])-x,0,x),
  pytLife:([x,y],q)=>has(q,'Лестница')?solve(b=>dist([y,0],[0,b])-x,0,x):dist([x,0],[0,y]),
  pytIso:([s,b],q)=>{const t=triS(s,s,b);return t&&(has(q,'площадь')?area(t.A,t.B,t.C):toLine(t.B,t.A,t.C));},
  pytRh:([x,y],q)=>has(q,'Диагонали')?dist([x/2,0],[0,y/2]):solve(d=>dist([y/2,0],[0,d/2])-x,0,2*x),
  pytTrap:([b,a,c],q)=>{const h=solve(h=>dist([0,0],[(a-b)/2,h])-c,0,c),x=(a-b)/2;return has(q,'площадь')?area([0,0],[x,h],[x+b,h],[a,0]):h;},
  pytInv:n=>{const t=triS(...n);return t&&area(t.A,t.B,t.C);},
  hypH:([a,b])=>toLine([0,0],[a,0],[0,b]),
  heron:n=>{const t=triS(...n);return t&&area(t.A,t.B,t.C);},
  heronH:n=>{const t=triS(...n);return t&&toLine(t.B,t.A,t.C);},
};
// верно ли равенство в тексте: 12 − 5 = 7
let eqs=0;const sums=(w,t)=>{for(const m of t.replace(/°/g,'').matchAll(/(?<![\w√.,·:/+−(²] ?)((?:\d+(?:,\d+)?|[+−·:()√² ])+)= (\d+(?:,\d+)?)(?!\d|,\d|[²√/x]| ?[·:+−√])/g)){
  const e=m[1].replace(/^[\s:+·)]+/,'').trim();if(!/[+−·:√²]/.test(e)||(e.match(/\(/g)||[]).length!==(e.match(/\)/g)||[]).length)continue;let c;
  try{c=Function('return '+e.replace(/,/g,'.').replace(/−/g,'-').replace(/:/g,'/').replace(/·/g,'*').replace(/(\d)√/g,'$1*√').replace(/√\(/g,'Math.sqrt(').replace(/√([\d.]+)/g,'Math.sqrt($1)').replace(/²/g,'**2'))();}catch(z){fail(w,'не разобрал равенство: '+m[0]);continue;}
  eqs++;if(!near(c,+m[2].replace(',','.'),1e-3))fail(w,'неверное равенство: '+m[0]+' | '+t);}};
// подписи на чертеже против самого чертежа: углы — до градуса, отрезки — в одном масштабе
const scaleOk=(w,log)=>{let figs=[];for(const x of log)x[0]==='fig'?figs.push([]):figs[figs.length-1].push(x);let n=0;
  for(const F of figs){const S=[];for(const [k,l,r,t] of F){if(k==='ang'&&/^\d+°$/.test(l)){n++;if(Math.abs(parseInt(l)-r)>1.2)fail(w,`угол ${t} подписан ${l}, а нарисован ${r.toFixed(1)}°`);}
      if(k==='len'&&/^√?[\d,]+( см)?$/.test(l))S.push([l[0]==='√'?Math.sqrt(+l.slice(1)):parseFloat(l.replace(',','.')),r,t]);}
    for(const a of S)for(const b of S){n++;if(Math.abs(a[0]*b[1]/(a[1]*b[0])-1)>.05)fail(w,`масштаб: ${a[2]} = ${a[0]}, ${b[2]} = ${b[0]}, а нарисованы ${a[1].toFixed(2)} и ${b[1].toFixed(2)}`);}}
  return n;};
let marks=scaleOk('рисунки уроков',PLAN.figLog.slice());
// 1) задачи
const t0=Date.now(),kinds=Object.keys(P3).filter(k=>k.startsWith('pa_'));let total=0;
for(const k of kinds){const chk=K[k.slice(3)];if(!chk){fail(k,'нет независимой проверки');continue;}
  const vals=new Set();let labels=0,leak=0,lk='';
  for(let i=0;i<300;i++){PLAN.G.bad='';PLAN.figLog.length=0;const r=P3[k](Math.random),bad=PLAN.G.bad;total++;marks+=scaleOk(k,PLAN.figLog);if(bad)labels++;
    let v=null;try{v=chk(nums(r.q),r.q,r);}catch(e){fail(k,'проверка упала: '+e.message+' | '+r.q);continue;}
    if(v===null||!isFinite(v))fail(k,'фигуры не существует: '+r.q);else if(!near(v,r.value))fail(k,`ответ ${r.value}, а должно быть ${v}: ${r.q}`);
    const e=CALC.exact(r.value);if(!(r.value>0)||!e||e.q>12)fail(k,'некрасивый ответ '+r.value+': '+r.q);
    const txt=[r.q,...r.sol,...(r.hints||[r.hint])].join(' ');if(/NaN|undefined|Infinity|\d\.\d{2,}/.test(txt+r.pic))if(/NaN|undefined|Infinity/.test(txt+r.pic)||/\d\.\d/.test(txt))fail(k,'мусор в тексте или рисунке: '+txt);
    if(/\d\.\d/.test(txt))fail(k,'точка вместо запятой: '+txt);
    if(/areaPar2|areaTriH/.test(k)){const [a,b,h]=nums(r.q),x=Math.sqrt(b*b-h*h)/a;if(x<.17||x>.83||Math.abs(a*x*a/b-b)<.12*b)fail(k,'точки слипаются: '+r.q);}
    if(!r.pic||r.pic[0]!=='<')fail(k,'нет рисунка');
    if(!(r.hint||r.hints))fail(k,'нет подсказки');
    // последняя строка решения приходит к ответу
    const last=nums(r.sol[r.sol.length-1]);if(!last.some(x=>near(x,r.value,1e-3)))fail(k,'решение не заканчивается ответом: '+r.sol.join(' / ')+' → '+r.value);
    // «корень» верных арифметических равенств: 12 − 5 = 7
    for(const s of r.sol)sums(k,s);
    const g=CALC.make(k);if(!g)fail(k,'не собирается');else{vals.add(g.q+(k==='pa_areaGrid'?g.pic:''));const own=new RegExp('= '+String(g.ans).split(' ')[0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(°|\\s*\\(см|\\.$)');g.hints.forEach(h=>{if(own.test(h)&&!g.q.includes(String(g.ans))){leak++;lk=h+' | '+g.q;}});}
  }
  if(leak>60)fail(k,'подсказка выдаёт ответ: '+lk); // редкие совпадения чисел — не беда
  if(vals.size<8)fail(k,'мало разных задач: '+vals.size);
  if(labels>45)fail(k,`подписи задевают линии в ${Math.round(labels/3)}% рисунков`);
}
// 2) шаги уроков, рисунки, «нажми»
const mine=LESSONS.filter(l=>l.level>=L0),names=new Set(old);let steps=0,taps=0;
const picOk=(w,p)=>{if(!p)return;if(p[0]!=='<'){if(!PICS[p])fail(w,'нет картинки '+p);return;}if(/NaN|undefined/.test(p))fail(w,'битый рисунок');};
// без рисунка вопрос показывается одним текстом, только если в нём нет слов и цифр про чертёж (см. plainQ в js/app.js)
const plain=(w,x)=>{if(!x.pic&&/куб|₁|1\b|тетраэдр|на чертеже|на рисунке/i.test(x.text+' '+x.options.map(o=>o.t).join(' ')))fail(w,'вопрос без рисунка покажет куб: '+x.text);};
const opts=(w,x)=>{if(!(x.correct>=0&&x.correct<x.options.length)||new Set(x.options.map(o=>o.t)).size!==x.options.length)fail(w,'варианты: '+x.text);x.options.forEach((o,i)=>{if(i!==x.correct&&!o.why)fail(w,'нет объяснения ошибки: '+o.t);});
  const n=x.options.map(o=>o.t.length),m=Math.max(...n.filter((_,i)=>i!==x.correct));if(n[x.correct]>26&&n[x.correct]>1.6*m)fail(w,'верный вариант выдаёт длина: '+x.options[x.correct].t);};
for(const l of mine){if(names.has(l.title))fail(l.title,'название повторяется');names.add(l.title);
  if(l.quiz){if(QUIZ[l.level].length<14)fail(l.title,'мало вопросов');continue;}
  if(!l.steps.length)fail(l.title,'пустой урок');
  l.steps.forEach((x,i)=>{const w=`${l.title}, шаг ${i+1}`;steps++;picOk(w,x.pic);for(const t of [...[].concat(x.text||[],x.ok||[],x.hints||[]),...Object.values(x.why||{}),...(x.options||[]).flatMap(o=>[o.t,o.why||''])])sums(w,t);
    if(x.type==='theory'){if(!x.text.length||x.text.some(t=>typeof t!=='string'||!t))fail(w,'пустой текст');}
    else if(x.type==='choice'){opts(w,x);plain(w,x);}
    else if(x.type==='tap'){taps++;const ids=new Set([...x.pic.matchAll(/data-tap="([^"]+)"/g)].map(m=>m[1]));if(!x.right.length)fail(w,'нет верного места');
      for(const t of [...x.right,...Object.keys(x.why)])if(!ids.has(t))fail(w,'на рисунке нет места '+t);
      for(const t of ids)if(!x.right.includes(t)&&!x.why[t]&&!x.no)fail(w,'нет объяснения для '+t);
      if(ids.size<=x.right.length)fail(w,'нечего перепутать');}
    else if(x.type==='number'&&x.calc){for(const c of [].concat(x.calc))for(const f of P3G[c]||c.split('+'))if(!P3[f]&&!P3G[f])fail(w,'нет вида '+f);}
    else if(x.type==='number'){if(!isFinite(x.value))fail(w,'нет ответа');if(!x.pic)fail(w,'нет рисунка');const s=l.steps[i+1];if(!s||s.title!=='Решение')fail(w,'нет решения');
      else if(!nums(s.text[s.text.length-1]).some(v=>near(v,x.value,1e-3)))fail(w,'решение не приходит к ответу');}
    else fail(w,'неизвестный шаг '+x.type);});}
for(let lv=L0;lv<LEVELS.length;lv++)QUIZ[lv].forEach((q,i)=>{const w=`тест «${LEVELS[lv].title}», вопрос ${i+1}`;opts(w,q);plain(w,q);{const lab=[...(q.pic||'').matchAll(/<text[^>]*>([^<]*)/g)].map(m=>m[1].replace(/\D/g,'')).filter(Boolean),v=(q.options[0].t.match(/^√?(\d+)( ?см²?|°)?$/)||[])[1];if(v&&lab.includes(v)&&!q.text.includes(v))fail(w,'на рисунке подписан ответ: '+q.text);}q.options.forEach(o=>o.why&&sums(w,o.why));picOk(w,q.pic);});
for(const g in P3G)if(g.startsWith('pa_'))for(const f of P3G[g])if(!P3[f])fail(g,'нет вида '+f);
// 3) разобранные примеры уроков — другим способом, по координатам
const EX={
  'Измеряем отрезки':[()=>16-mid([0,0],[10,0])[0],()=>solve(x=>3*x+x-24,0,24)],
  'Биссектриса угла':[()=>angle(pol(1,40),[0,0],pol(1,110))],'Смежные углы':[()=>solve(x=>180-x-3*x,0,90)],
  'Вертикальные углы':[()=>angle([-1,0],[0,0],pol(1,50))],'Перпендикулярные прямые':[()=>angle([-1,0],[0,0],pol(1,40))],
  'Медиана, биссектриса, высота':[()=>{const f=ac=>{const t=triS(6,9,ac);return dist(t.B,mid(t.A,t.C))+ac/2-10;},t=triS(6,9,solve(f,10.5,14.99));return 9+dist(t.B,mid(t.A,t.C))+dist(t.C,mid(t.A,t.C));}],
  'Второй и третий признаки равенства':[()=>angle(pol(5,40),[0,0],[1,0])],
  'Равнобедренный треугольник':[()=>{const t=triA(58,58);return near(angle(t.A,t.B,t.C),64)?angle(t.A,t.B,mid(t.A,t.C)):null;}],
  'Периметр равнобедренного треугольника':[()=>{const x=solve(x=>x+x+x-4-26,0,26);return triS(x,x,x-4)?x:null;}],
  'Свойства параллельных прямых':[()=>eight(2,110,7)],'Односторонние углы: уравнение':[()=>solve(x=>eight(5,x,4)-x-30,1,89)],
  'Точка между параллельными':[()=>solve(b=>angle([-1/Math.tan(rad(40)),1],[0,0],[-1/Math.tan(rad(b)),-1])-90,1,89)],
  'Сумма углов треугольника':[()=>6*solve(u=>{const t=triA(u,6*u);return angle(t.A,t.B,t.C)-2*u;},1,25)],
  'Больше угол — больше сторона':[()=>!triS(4,4,9)&&triS(9,9,4)&&22],
  'Катет против угла 30°':[()=>solve(c=>dist([c*Math.cos(rad(60)),0],[0,0])-7,0,99)],
  'Медиана к гипотенузе':[()=>angle(pol(Math.cos(rad(25)),25),[.5,0],[1,0])],
  'Сумма углов многоугольника':[()=>angle(pol(1,72),[1,0],pol(1,-72))],
  'Биссектриса в параллелограмме':[()=>{const B=pol(5,50),K=[B[1]/Math.tan(rad(25)),B[1]];return near(dist(B,K),5)?2*(5+5+3):null;}],
  'Прямоугольник, ромб, квадрат':[()=>solve(f=>{const C=pol(1,f);return angle([0,0],mid([0,0],C),[0,C[1]])-50;},1,60)],
  'Средняя линия трапеции':[()=>Math.max(...[2,5].map(v=>solve(b=>dist(mid([0,0],[1,3]),mid([0,0],[1+b,3]))-v,0,99)))],
  'Площадь параллелограмма':[()=>toLine([4,3],[10,0],[14,3])],'Площадь треугольника':[()=>toLine([0,0],[15-Math.sqrt(18*18-144),12],[15,0])],
  'Общая высота':[()=>35*area([0,0],[1,3],[2,0])/area([0,0],[1,3],[7,0])],'Теорема Пифагора':[()=>dist([6,0],[0,8])],
  'Пифагор внутри фигур':[()=>solve(h=>dist([0,0],[6,h])-10,0,10)],'Формула Герона':[()=>area(...Object.values(triS(5,5,6)))]};
let done=0;for(const l of mine)if(!l.quiz){const v=l.steps.filter(x=>x.type==='number'&&!x.calc),e=EX[l.title]||[];if(v.length!==e.length)fail(l.title,'разобранный пример без проверки');v.forEach((x,i)=>{done++;if(e[i]&&!near(e[i](),x.value))fail(l.title,`пример: ${x.value}, а по координатам ${e[i]()}`);});}
// 4) утверждения теории на случайных фигурах; «не обязательно» — контрпримером
// задача после примера не повторяет его числа
for(const l of mine)if(!l.quiz){const ex=[],nk=(q,v)=>(q.match(/\d+/g)||[]).sort().join(' ')+'>'+v;for(const x of l.steps){if(x.type==='number'&&!x.calc)ex.push(nk(x.cond,x.value));if(x.calc&&ex.length&&!/: сам/.test(l.title))for(let i=0;i<60;i++){const g=CALC.make(x.calc);if(ex.includes(nk(g.q,g.value)))fail(l.title,'задача повторяет пример: '+g.q);}}}
let claims=0;const U=(a,b)=>a+Math.random()*(b-a),pt=()=>[U(-5,5),U(-5,5)],all=(name,f,n=400)=>{claims++;for(let i=0;i<n;i++){const v=f();if(v===undefined){i-=.5;continue;}if(!v){fail('утверждение',name);return;}}},some=(name,f)=>{claims++;for(let i=0;i<4000;i++)if(f())return;fail('утверждение: нет контрпримера',name);};
const tri=()=>{for(;;){const t=[pt(),pt(),pt()];if(area(...t)>1.5&&Math.min(angle(t[1],t[0],t[2]),angle(t[0],t[1],t[2]),angle(t[0],t[2],t[1]))>6)return t;}},ang3=([a,b,c])=>[angle(b,a,c),angle(a,b,c),angle(a,c,b)],sd=([a,b,c])=>[dist(b,c),dist(a,c),dist(a,b)];
const pr=(m,a,b)=>{const u=sub(b,a),k=((m[0]-a[0])*u[0]+(m[1]-a[1])*u[1])/(u[0]*u[0]+u[1]*u[1]);return at(a,b,k);},frac=(m,a,b)=>{const u=sub(b,a);return ((m[0]-a[0])*u[0]+(m[1]-a[1])*u[1])/(u[0]*u[0]+u[1]*u[1]);};
const bisF=([a,b,c])=>at(a,c,dist(a,b)/(dist(a,b)+dist(b,c)));
const par=()=>{const a=pt(),b=pt(),d=pt(),c=[b[0]+d[0]-a[0],b[1]+d[1]-a[1]];return area(a,b,c,d)<1?par():[a,b,c,d];},rot=(p,f)=>[p[0]*Math.cos(f)-p[1]*Math.sin(f),p[0]*Math.sin(f)+p[1]*Math.cos(f)];
const iso=()=>{const w=U(1,5),h=U(1,6),f=U(0,6);return [[-w,0],[0,h],[w,0]].map(p=>rot(p,f));},rt=()=>{const f=U(0,6);return [[U(1,6),0],[0,U(1,6)],[0,0]].map(p=>rot(p,f));},rh=()=>{const x=U(1,5),y=U(1,5),f=U(0,6);return [[-x,0],[0,y],[x,0],[0,-y]].map(p=>rot(p,f));},rec=()=>{const x=U(1,5),y=U(1,5),f=U(0,6);return [[-x,-y],[-x,y],[x,y],[x,-y]].map(p=>rot(p,f));},trap=()=>{const a=U(4,9),b=U(1,a-1),h=U(1,5),x=U(-2,5);return [[0,0],[x,h],[x+b,h],[a,0]];};
const eq=(a,b)=>near(a,b,1e-7),two=(a,b)=>eq(a+b,180);
all('вертикальные равны, смежные вместе 180°',()=>{const o=pt(),a=pt(),c=pt(),b=at(o,a,-1),d=at(o,c,-1);if(dist(o,a)<.3||dist(o,c)<.3)return;return eq(angle(a,o,c),angle(b,o,d))&&two(angle(a,o,c),angle(b,o,c));});
all('перпендикуляр короче любой наклонной',()=>{const m=pt(),a=pt(),b=pt();if(dist(a,b)<.5)return;const h=pr(m,a,b),x=at(a,b,U(-3,3));return dist(m,h)<=dist(m,x)+1e-9;});
all('медиана и биссектриса внутри, медиана проходит через центр тяжести',()=>{const t=tri(),f=frac(bisF(t),t[0],t[2]),g=[0,1].map(i=>(t[0][i]+t[1][i]+t[2][i])/3);return f>0&&f<1&&Math.abs(cross(sub(mid(t[0],t[2]),t[1]),sub(g,t[1])))<1e-9;});
all('в тупоугольном ровно две высоты падают снаружи',()=>{const t=tri(),A=ang3(t);if(Math.max(...A)<91)return;let out=0;for(let i=0;i<3;i++){const [p,q]=[0,1,2].filter(j=>j!==i),f=frac(t[i],t[p],t[q]);if(f<0||f>1)out++;}return out===2;});
all('сумма углов 180°, внешний угол — сумма двух дальних',()=>{const t=tri(),A=ang3(t);return two(A[0]+A[1],A[2])&&eq(angle(t[1],t[2],at(t[0],t[2],2)),A[0]+A[1]);});
all('против большей стороны больший угол; сторона меньше суммы двух других',()=>{const t=tri(),A=ang3(t),S=sd(t);return [0,1,2].every(i=>[0,1,2].every(j=>i===j||(S[i]>S[j])===(A[i]>A[j])))&&S[0]<S[1]+S[2]&&S[1]<S[0]+S[2]&&S[2]<S[0]+S[1];});
some('две стороны и угол не между ними не дают равенства',()=>{const b=6,c=4,f=rad(U(10,40)),d=b*Math.cos(f),r=c*c-(b*Math.sin(f))**2;return r>.1&&d-Math.sqrt(r)>.1;}); // ∠C, AC, AB: два разных BC
some('по трём углам треугольники не обязаны быть равны',()=>{const t=tri(),u=t.map(p=>[2*p[0],2*p[1]]);return ang3(t).every((a,i)=>eq(a,ang3(u)[i]))&&!eq(sd(t)[0],sd(u)[0]);});
all('первый признак: третья сторона определена',()=>{const a=U(1,6),b=U(1,6),f=U(10,170),o=pt(),g=U(0,360);return eq(dist(pol(a,0),pol(b,f)),dist(pol(a,g,o),pol(b,g+f,o)));});
all('второй и третий признаки: по стороне и двум углам, по трём сторонам треугольник один',()=>{const t=tri(),A=ang3(t),S=sd(t),z=triS(S[2],S[0],S[1]),y=triA(A[0],A[2],S[1]);return eq(area(...t),area(z.A,z.B,z.C))&&eq(dist(y.A,y.B),S[2])&&eq(dist(y.B,y.C),S[0]);});
all('равнобедренный: углы при основании, медиана = биссектриса = высота',()=>{const t=iso(),A=ang3(t),m=mid(t[0],t[2]);return eq(A[0],A[2])&&dist(m,bisF(t))<1e-9&&dist(m,pr(t[1],t[0],t[2]))<1e-9;});
all('к боковой стороне медиана, биссектриса и высота разные, если не равносторонний',()=>{const [a,b,c]=iso();if(Math.abs(dist(a,b)-dist(a,c))<.3)return;const m=mid(b,c),h=pr(a,b,c),l=bisF([b,a,c]);return dist(m,h)>1e-6&&dist(m,l)>1e-6&&dist(h,l)>1e-6;});
all('восемь углов при параллельных: равны или вместе 180°; накрест и соответственные равны, односторонние 180°',()=>{const v=U(5,175),e=(i,j)=>eight(i,v,j);return [[1,5],[2,6],[3,7],[4,8],[3,5],[4,6]].every(([i,j])=>eq(e(i,j),v))&&[[4,5],[3,6]].every(([i,j])=>two(e(i,j),v))&&[1,2,3,4].every(i=>[5,6,7,8].every(j=>eq(e(i,j),v)||two(e(i,j),v)));});
all('прямая, параллельная стороне, даёт те же углы; биссектриса и параллельная — равнобедренный',()=>{const t=tri(),k=U(.1,.9),D=at(t[1],t[0],k),E=at(t[1],t[2],k),A=ang3(t),L=bisF(t),r=dist(t[1],t[0])/(dist(t[1],t[0])+dist(t[1],t[2])),K=at(t[1],t[2],r);return eq(angle(t[1],D,E),A[0])&&eq(angle(t[1],E,D),A[2])&&Math.abs(cross(sub(K,L),sub(t[0],t[1])))<1e-8&&eq(dist(K,L),dist(K,t[1]));});
all('прямоугольный: острые 90°, медиана — половина гипотенузы, h = ab/c, c² = a² + b²',()=>{const t=rt(),A=ang3(t),S=sd(t),c=S[2];return eq(A[0]+A[1],90)&&eq(dist(t[2],mid(t[0],t[1])),c/2)&&eq(toLine(t[2],t[0],t[1]),S[0]*S[1]/c)&&eq(c*c,S[0]**2+S[1]**2)&&eq(angle(pr(t[2],t[0],t[1]),t[2],t[1]),A[0]);});
all('катет против угла a равен половине гипотенузы только при a = 30°',()=>{const a=U(1,89),leg=Math.sin(rad(a));return eq(Math.sin(rad(30)),.5)&&(Math.abs(a-30)<.01||Math.abs(leg-.5)>1e-5);});
all('обратная теорема Пифагора: равенство квадратов ⇔ прямой угол',()=>{const t=tri(),S=sd(t),d=S[2]**2-S[0]**2-S[1]**2;return (Math.abs(ang3(t)[2]-90)<.01)===(Math.abs(d)<.0004*S[0]*S[1])||Math.abs(ang3(t)[2]-90)<.05;});
all('точка биссектрисы одинаково удалена от сторон, серединного перпендикуляра — от концов',()=>{const t=tri(),L=bisF(t),m=mid(t[0],t[2]),u=sub(t[2],t[0]),k=U(-2,2),p=[m[0]-u[1]*k,m[1]+u[0]*k];return eq(toLine(L,t[1],t[0]),toLine(L,t[1],t[2]))&&eq(dist(p,t[0]),dist(p,t[2]));});
all('параллелограмм: стороны, углы, диагонали пополам, AB = BK',()=>{const [a,b,c,d]=par(),o=mid(a,c),f=angle(b,a,d);return eq(dist(a,b),dist(c,d))&&eq(f,angle(b,c,d))&&two(f,angle(a,b,c))&&dist(o,mid(b,d))<1e-9&&eq(area(a,b,c,d),dist(a,d)*toLine(b,a,d))&&(()=>{const e=[(b[0]-a[0])/dist(a,b)+(d[0]-a[0])/dist(a,d),(b[1]-a[1])/dist(a,b)+(d[1]-a[1])/dist(a,d)],v=sub(c,b),k=cross(sub(b,a),e)/cross(e,v);return eq(Math.abs(k)*dist(b,c),dist(a,b));})();});
all('признаки параллелограмма: равные и параллельные стороны; диагонали пополам',()=>{const a=pt(),b=pt(),v=pt(),d=[a[0]+v[0],a[1]+v[1]],c=[b[0]+v[0],b[1]+v[1]];if(area(a,b,c,d)<.5)return;const o=pt(),p=pt(),q=pt(),r=at(p,o,2),s=at(q,o,2);return Math.abs(cross(sub(b,a),sub(c,d)))<1e-9&&Math.abs(cross(sub(q,p),sub(s,r)))<1e-9&&Math.abs(cross(sub(s,p),sub(r,q)))<1e-9;});
all('диагонали: прямоугольник — равны, ромб — перпендикулярны и пополам углы',()=>{const r=rec(),h=rh(),o=[0,0],[a,b,c,d]=h;return eq(dist(r[0],r[2]),dist(r[1],r[3]))&&eq(angle(a,o,b),90)&&eq(angle(b,a,c),angle(c,a,d))&&eq(area(...h),dist(a,c)*dist(b,d)/2)&&eq(dist(a,b),dist(b,c));});
all('среди параллелограммов диагонали равны только у прямоугольника, перпендикулярны только у ромба',()=>{const [a,b,c,d]=par(),f=angle(b,a,d),e=dist(a,c)-dist(b,d),g=(c[0]-a[0])*(d[0]-b[0])+(c[1]-a[1])*(d[1]-b[1]);return (Math.abs(f-90)<.5||Math.abs(e)>1e-6)&&(Math.abs(dist(a,b)-dist(a,d))<.05||Math.abs(g)>1e-4);});
some('BC ∥ AD и AB = CD — не обязательно параллелограмм',()=>{const a=9,b=U(2,5);return Math.abs(a-b)>1&&eq(dist([0,0],[(a-b)/2,3]),dist([a,0],[(a+b)/2,3]));});
some('перпендикулярные диагонали — не обязательно параллелограмм',()=>{const [x,y,z,w]=[U(1,5),U(1,5),U(1,5),U(1,5)];return Math.abs(x-z)>1&&eq(angle([-x,0],[0,0],[0,y]),90);});
all('многоугольник: (n − 2) · 180°',()=>{const n=3+Math.floor(U(0,9)),t=Array.from({length:n},()=>U(0,360)).sort((x,y)=>x-y);if(t.some((x,i)=>(t[(i+1)%n]-x+360)%360<4))return;const v=t.map(x=>pol(3,x));return near(v.reduce((s,p,i)=>s+angle(v[(i+n-1)%n],p,v[(i+1)%n]),0),(n-2)*180,1e-5);});
all('средняя линия треугольника и трапеции, части средней линии, площадь трапеции',()=>{const t=tri(),m=mid(t[0],t[1]),n=mid(t[1],t[2]),[a,b,c,d]=trap(),M=mid(a,b),N=mid(c,d),K=mid(a,c);return eq(dist(m,n),dist(t[0],t[2])/2)&&Math.abs(cross(sub(n,m),sub(t[2],t[0])))<1e-9&&eq(dist(M,N),(dist(a,d)+dist(b,c))/2)&&eq(dist(M,K),dist(b,c)/2)&&eq(dist(K,N),dist(a,d)/2)&&eq(area(a,b,c,d),dist(M,N)*b[1])&&two(angle(b,a,d),angle(a,b,c));});
all('равнобедренная трапеция: углы, диагонали, AH = (AD − BC)/2',()=>{const a=U(4,9),b=U(1,a-1),h=U(1,6),A=[0,0],B=[(a-b)/2,h],C=[(a+b)/2,h],D=[a,0];return eq(dist(A,B),dist(C,D))&&eq(angle(B,A,D),angle(A,D,C))&&eq(angle(A,B,C),angle(B,C,D))&&eq(dist(A,C),dist(B,D))&&eq(pr(B,A,D)[0],(a-b)/2);});
all('Фалес: равные отрезки и на второй стороне',()=>{const f=U(20,150),n=2+Math.floor(U(0,4)),g=U(f+10,f+160-0),u=pol(1,g),x=Array.from({length:n},(_,i)=>{const A=pol(i+1,f);return Math.abs(u[1])<.05?NaN:A[0]-A[1]*u[0]/u[1];});if(x.some(v=>!isFinite(v)||v<=0))return;return x.every((v,i)=>eq(v,x[0]*(i+1)));});
all('площадь: ah/2, ab/2, медиана пополам, общая высота, Герон',()=>{const t=tri(),S=sd(t),s=area(...t),p=(S[0]+S[1]+S[2])/2,k=U(.1,.9),M=at(t[0],t[2],k);return eq(s,S[1]*toLine(t[1],t[0],t[2])/2)&&eq(area(t[0],t[1],mid(t[0],t[2])),s/2)&&eq(area(t[0],t[1],M)/s,k)&&eq(Math.sqrt(p*(p-S[0])*(p-S[1])*(p-S[2])),s);});
all('вершину двигают параллельно основанию — площадь та же; толкнули рамку — площадь меньше',()=>{const w=U(1,6),h=U(1,5),x=U(-9,9),f=U(5,85);return eq(area([0,0],[x,h],[w,0]),w*h/2)&&area([0,0],pol(h,f),[pol(h,f)[0]+w,pol(h,f)[1]],[w,0])<w*h;});
all('прямоугольные: гипотенуза и угол, гипотенуза и катет, катет и прилежащий, катет и противолежащий угол задают один треугольник',()=>{const t=rt(),S=sd(t),A=ang3(t),[a,b,c]=S;return eq(c*Math.sin(rad(A[0])),a)&&eq(Math.sqrt(c*c-a*a),b)&&eq(a/Math.tan(rad(A[1]))*Math.tan(rad(A[1]))**2,b)&&eq(a/Math.tan(rad(A[0])),b);});
some('катет и какой-нибудь острый угол — мало: 3 против 30° и 3 рядом с 30°',()=>!eq(3/Math.sin(rad(30)),3/Math.cos(rad(30))));
all('сторона больше разности двух других',()=>{const S=sd(tri());return S[0]>Math.abs(S[1]-S[2])&&S[1]>Math.abs(S[0]-S[2])&&S[2]>Math.abs(S[0]-S[1]);});
all('в тупоугольном высота из тупого угла внутри',()=>{const t=tri(),A=ang3(t),i=A.findIndex(x=>x>91);if(i<0)return;const [p,q]=[0,1,2].filter(j=>j!==i),f=frac(t[i],t[p],t[q]);return f>0&&f<1;});
all('параллелограмм с равными диагоналями — прямоугольник',()=>{const m=U(1,5),f=U(5,175),a=pol(m,0),b=pol(m,f);return eq(angle(b,a,[-b[0],-b[1]]),90);});
// оси симметрии: сколько прямых через центр переводят фигуру в себя; центр — поворот на 180°
{const same=(a,b)=>a.every(p=>b.some(q=>dist(p,q)<1e-6)),cen=v=>[v.reduce((s,p)=>s+p[0],0)/v.length,v.reduce((s,p)=>s+p[1],0)/v.length],axes=v=>{const c=cen(v),w=v.map(p=>sub(p,c));let n=0;for(let d=0;d<180;d+=.5){const f=2*rad(d);if(same(w.map(p=>[p[0]*Math.cos(f)+p[1]*Math.sin(f),p[0]*Math.sin(f)-p[1]*Math.cos(f)]),w))n++;}return n;},half=v=>{const c=cen(v),w=v.map(p=>sub(p,c));return same(w.map(p=>[-p[0],-p[1]]),w);};
  const F={квадрат:[[0,0],[0,2],[2,2],[2,0]],прямоугольник:[[0,0],[0,2],[5,2],[5,0]],правильный:[pol(1,90),pol(1,210),pol(1,330)],параллелограмм:[[0,0],[1,2],[5,2],[4,0]],трапеция:[[0,0],[1,2],[3,2],[4,0]],разносторонний:[[0,0],[.6,2],[3,0]]};
  for(const [n,a,h] of [['квадрат',4,true],['прямоугольник',2,true],['правильный',3,false],['параллелограмм',0,true],['трапеция',1,false],['разносторонний',0,false]]){claims++;if(axes(F[n])!==a||half(F[n])!==h)fail('симметрия',`${n}: осей ${axes(F[n])}, центр ${half(F[n])}`);}}
console.log(`Подписей на чертежах сверено: ${marks}, равенств в текстах: ${eqs}, утверждений теории: ${claims}, разобранных примеров: ${done}`);
console.log(`Видов задач: ${kinds.length}, проверено задач: ${total}. Уроков: ${mine.filter(l=>!l.quiz).length}, шагов: ${steps}, «нажми»: ${taps}, вопросов в тестах: ${Object.keys(QUIZ).filter(k=>k>=L0).reduce((s,k)=>s+QUIZ[k].length,0)}. ${((Date.now()-t0)/1000).toFixed(1)} с`);
console.log(fails?`\nОшибок: ${fails}`:'\nВсё в порядке');process.exit(fails?1:0);
