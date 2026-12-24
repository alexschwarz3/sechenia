// Планиметрия, часть 2 (js/plan2.js). Ответ каждой задачи считаем ещё раз другим способом — координатами, численно
// или другой формулой по данным из поля chk — и сверяем данные с текстом условия и подписями рисунка.
// Плюс проверка самих уроков: верные ответы, места для нажатия, рисунки, неповторимость названий.
// Запуск: node tests/plan2.test.js [сколько задач каждого вида]
const {PLAN}=require('../js/plan.js');
const before={L:PLAN.LEVELS.length,S:PLAN.LESSONS.length,P:new Set(Object.keys(PLAN.P3))};
require('../js/plan2.js');
const {CALC,P3,P3G,LESSONS,LEVELS,QUIZ,PICS}=PLAN,NN=+process.argv[2]||400;
let fails=0;const shown={},fail=(f,m)=>{fails++;if((shown[f]=(shown[f]||0)+1)<=3)console.log('  ✗',f,m);};
const need=(c,m)=>{if(!c)throw new Error(m);};
const RD=Math.PI/180,add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,k)=>[a[0]*k,a[1]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cr=(a,b)=>a[0]*b[1]-a[1]*b[0],len=a=>Math.hypot(...a),d=(a,b)=>len(sub(a,b)),lerp=(a,b,t)=>add(a,mul(sub(b,a),t)),pol=(r,t)=>[r*Math.cos(t*RD),r*Math.sin(t*RD)];
const meet=(a,b,c,e)=>{const r=sub(b,a),s=sub(e,c),z=cr(r,s);need(Math.abs(z)>1e-9,'прямые параллельны');return add(a,mul(r,cr(sub(c,a),s)/z));};
const area=p=>Math.abs(p.reduce((s,x,i)=>s+cr(x,p[(i+1)%p.length]),0))/2;
const ang=(a,b,c)=>Math.acos(Math.max(-1,Math.min(1,dot(sub(a,b),sub(c,b))/d(a,b)/d(c,b))))/RD;
const toLine=(p,a,b)=>Math.abs(cr(sub(b,a),sub(p,a)))/d(a,b);
// треугольник A, B, C по сторонам: AB = c, BC = a, AC = b
const tri=(a,b,c)=>{need(a+b>c+1e-9&&b+c>a+1e-9&&a+c>b+1e-9,`нет треугольника ${a}, ${b}, ${c}`);const x=(b*b+c*c-a*a)/(2*c);return [[0,0],[c,0],[x,Math.sqrt(b*b-x*x)]];};
// корень возрастающей или убывающей функции делением пополам
const root=(f,lo,hi)=>{const up=f(hi)>f(lo);for(let i=0;i<200;i++){const m=(lo+hi)/2;if((f(m)>0)===up)hi=m;else lo=m;}return (lo+hi)/2;};
const inc=(A,B,C)=>{const a=d(B,C),b=d(A,C),c=d(A,B),s=a+b+c;return [(a*A[0]+b*B[0]+c*C[0])/s,(a*A[1]+b*B[1]+c*C[1])/s];};
const circ=(A,B,C)=>{const m=lerp(A,B,.5),n=lerp(A,C,.5),p=sub(B,A),q=sub(C,A);return meet(m,add(m,[-p[1],p[0]]),n,add(n,[-q[1],q[0]]));};

// длина дуги и площадь сектора, делённые на π: сумма миллиона хорд и треугольников
const LEN=(r,w)=>1e6*2*r*Math.sin(w*RD/2e6)/Math.PI,SEC=(r,w)=>1e6*r*r*Math.sin(w*RD/1e6)/2/Math.PI;
// остроугольный треугольник с углом f и высотами BE, CF
const FEET=f=>{const A=[0,0],C=[5,0],B=pol(5.4,f),E=meet(A,C,B,add(B,[0,1])),F=meet(A,B,C,add(C,[B[1],-B[0]]));need(Math.abs(ang(B,E,C)-90)<1e-6&&Math.abs(ang(C,F,B)-90)<1e-6,'высоты');need(ang(A,B,C)<90&&ang(A,C,B)<90,'не остроугольный');return {A,B,C,E,F,ef:d(E,F),bc:d(B,C),s:area([A,E,F]),S:area([A,B,C]),R:d(circ(A,B,C),A)};};
// трапеция: из A и B проведены биссектрисы, они сходятся в K; прямая CD проходит через K, BC = s · AB
const BTR=(u,v,s)=>{const ab=Math.hypot(u,v),al=2*Math.atan2(v,u)/RD,A=[0,0],B=pol(ab,al),C=[B[0]+s*ab,B[1]],K=meet(A,pol(1,al/2),B,add(B,pol(1,(al-180)/2))),D=meet(C,K,A,[1,0]);need(Math.abs(d(A,K)-u)<1e-6&&Math.abs(d(B,K)-v)<1e-6,'биссектрисы');need(D[0]>0&&K[1]>0&&K[1]<B[1],'трапеции нет');return {A,B,C,D,K};};
// описанный четырёхугольник: x — отрезки касательных из вершин, центр окружности в (0; 0)
const TANQ=x=>{const r=root(r=>x.reduce((s,t)=>s+Math.atan(t/r),0)-Math.PI,.001,1e3);let t=0;return x.map(v=>{const h=Math.atan(v/r)/RD;t+=h;const p=pol(Math.hypot(v,r),t);t+=h;return p;});};
// векторы прямо с рисунка: начало линии и остриё стрелки, единица — по засечке на оси
const ARROWS=p=>{const ax=p.match(/M([-\d.]+) ([-\d.]+)V[-\d.]+M([-\d.]+) ([-\d.]+)H[-\d.]+" fill="none" stroke="var\(--muted\)"/).slice(1).map(Number),O=[ax[2]+3,ax[1]+3],u=ax[0]-O[0];
  return ['--accent','--given'].map(c=>{const m=p.match(new RegExp(`<path d="M([-\\d.]+) ([-\\d.]+)L[^"]*" fill="none" stroke="var\\(${c}\\)"[^>]*/><path d="M([-\\d.]+) ([-\\d.]+)L[^"]*Z" fill="var\\(${c}\\)"`)).slice(1).map(Number);return [(m[2]-m[0])/u,(m[1]-m[3])/u];});};
// все подписи целиком внутри рисунка
const inside=p=>{if(!p||p[0]!=='<')return '';const [x0,y0,w,h]=p.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);for(const m of p.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"[^>]*?font-size="([\d.]+)"[^>]*>([^<]*)</g)){const [x,y,s]=m.slice(1,4).map(Number),q=m[4].length*s*.31;if(x-q<x0-.5||x+q>x0+w+.5||y-s*.8<y0-.5||y+s*.25>y0+h+.5)return `подпись «${m[4]}» обрезана`;}return '';};
const CHK={
  // ---------- подобие ----------
  pb_prop:c=>c.t==='f'?c.x*c.a1/c.a:c.x*c.a/c.a1,
  pb_simSide:c=>{const T=tri(...c.s),U=tri(...c.s.map(x=>x*c.k)),S=(P)=>[d(P[1],P[2]),d(P[0],P[2]),d(P[0],P[1])];need(Math.abs(S(T)[c.i]-c.x)<1e-9&&Math.abs(S(U)[c.i]-c.x1)<1e-9,'данные');need(Math.abs((c.t==='b'?S(U):S(T))[c.j]-c.y)<1e-9,'данные 2');return (c.t==='b'?S(T):S(U))[c.j];},
  pb_simPar:c=>{const B=[0,0],al=50*RD,dir=[Math.cos(al),Math.sin(al)];
    const km=(p,q,ac)=>{const A=mul([1,0],p+q),C=lerp(A,[A[0]-ac*.6,A[1]+ac*.8],1),K=[p,0],M=meet(B,C,K,add(K,sub(C,A)));return d(K,M);};
    if(c.t==='km')return km(c.p,c.q,c.a);if(c.t==='ac')return root(x=>km(c.p,c.q,x)-c.m,.01,1000);return root(q=>km(c.p,q,c.a)-c.m,.001,1000);},
  pb_shadow:c=>c.T*Math.tan(Math.atan2(c.s,c.t)),
  pb_simSSS:c=>{const s=[...c.s].sort((a,b)=>a-b),l=[...c.l].sort((a,b)=>a-b);tri(...s);need(Math.abs(l[0]/s[0]-l[1]/s[1])<1e-9&&Math.abs(l[0]/s[0]-l[2]/s[2])<1e-9,'не подобны');return l.reduce((x,y)=>x+y)/s.reduce((x,y)=>x+y);},
  pb_simSAS:c=>{const [O,A,C]=tri(c.ac,c.oc,c.oa);return d(mul(A,-c.ob/c.oa),mul(C,-c.od/c.oc));},
  pb_trap:c=>{const A=[0,0],D=[c.a,0],B=[1.3,3],C=[1.3+c.b,3],O=meet(A,C,B,D),k=d(A,O)/d(A,C);return c.t==='oc'?c.ao/k*(1-k):c.t==='ao'?c.oc/(1-k)*k:c.ac*k;},
  pb_areaK:c=>{const T=(m)=>area([[0,0],[m,0],[m*.3,m*.7]]);return c.t==='k'?root(x=>T(x)/T(c.c)-c.S1/c.S,.01,1000):c.t==='up'?c.S*T(c.c1)/T(c.c):c.S*T(c.c)/T(c.c1);},
  pb_areaPar:c=>{const A=[0,0],B=[2,5],C=[7,0],K=lerp(B,A,c.m/(c.m+c.n)),M=meet(B,C,K,add(K,[1,0])),S=area([A,B,C]),s=area([K,B,M]);return c.t==='s'?c.S*s/S:c.t==='q'?c.S*area([A,K,M,C])/S:c.s*S/s;},
  pb_bis:c=>{const f=(ab,bc,ac)=>{const [A,C,B]=tri(bc,ab,ac),u=mul(sub(A,B),1/d(A,B)),v=mul(sub(C,B),1/d(C,B)),L=meet(B,add(B,add(u,v)),A,C);return [d(A,L),d(L,C)];};
    if(c.t==='bc'){const ac=c.al+c.lc,lo=Math.abs(c.ab-ac)+1e-6;return root(x=>f(c.ab,x,ac)[0]-c.al,lo,c.ab+ac-1e-6);}return f(c.ab,c.bc,c.ac)[c.t==='al'?0:1];},
  pb_med:c=>{const T=(A,B,C)=>{const N=lerp(B,C,.5),M=lerp(A,C,.5);return {A,B,C,N,M,O:meet(A,N,B,M)};};
    if(c.t==='perp'){const A=[0,0],q=T([0,0],[3,7],[8,1]);const rA=d(q.A,q.O)/d(q.A,q.N),rB=d(q.B,q.O)/d(q.B,q.M);return Math.hypot(c.an*rA,c.bm*rB);}
    const q=T([0,0],[3,7],[8,1]),bm=d(q.B,q.M);return c.t==='bo'?c.x*d(q.B,q.O)/bm:c.t==='om'?c.x*d(q.O,q.M)/d(q.B,q.O):c.x*bm/d(q.O,q.M);},
  pb_alt:c=>{const cy=(p,q)=>root(h=>ang([0,0],[p,h],[p+q,0])-90,1000,1e-6);if(c.t==='h')return cy(c.a,c.b);if(c.t==='hb')return root(q=>cy(c.a,q)-c.h,.001,1000);return Math.hypot(c.a,cy(c.a,c.c-c.a));},
  // ---------- синус, косинус, тангенс ----------
  pb_sinFind:c=>{const C=[0,0],A=[c.b,0],B=[0,c.a];need(Math.abs(d(A,B)-c.c)<1e-9,'не прямоугольный');return Math[c.t](ang(...(c.V==='A'?[B,A,C]:[A,B,C]))*RD);},
  pb_sinPif:c=>{const a=c.a||Math.sqrt(c.c**2-c.b**2),b=c.b||Math.sqrt(c.c**2-c.a**2);return Math[c.t](ang([0,a],[b,0],[0,0])*RD);},
  pb_tgFind:c=>c.c?Math.tan(Math.acos(c.g/c.c)):Math.tan(ang(...(c.V==='A'?[[0,c.a],[c.b,0],[0,0]]:[[c.b,0],[0,c.a],[0,0]]))*RD),
  pb_spec:c=>{const T={AB:1,BC:Math.sin(c.f*RD),AC:Math.cos(c.f*RD)};return c.v*T[c.s]/T[c.g];},
  pb_sideTrig:c=>{const v=c.fr[0]/c.fr[1],f=c.t==='sin'?Math.asin(v):c.t==='cos'?Math.acos(v):Math.atan(v),T={sin:Math.sin(f),cos:Math.cos(f),tg:Math.tan(f)}[c.t];return c.mul?c.g*T:c.g/T;},
  pb_ident:c=>{const v=Math.sqrt(c.u/c.w),f=c.t==='sin'?Math.asin(v):Math.acos(v);return c.ask==='tg'?Math.tan(f):Math[c.ask](f);},
  pb_grid:c=>{const f=ang(c.A,[0,0],c.B)*RD;need(f<Math.PI/2,'угол не острый');return c.ask==='tg'?Math.tan(f):Math[c.ask](f);},
  pb_altTrig:c=>{const f=Math.asin(c.x/c.z);need(Math.abs(Math.cos(f)-c.y/c.z)<1e-9,'данные');const AB=c.ab||c.ac/Math.cos(f),A=[0,0],B=[AB,0],C=pol(AB*Math.cos(f),f/RD),h=toLine(C,A,B);return c.t==='ch'?h:c.t==='ah'?Math.sqrt(d(A,C)**2-h*h):Math.sqrt(d(B,C)**2-h*h);},
  // ---------- окружность ----------
  pb_tanLen:c=>{const r=c.t==='r'?Math.sin(Math.acos(c.a/c.m))*c.m:c.r,m=c.m||Math.hypot(r,c.a),M=[m,0];
    // точка касания: у прямой MA расстояние до центра равно радиусу
    const f=root(t=>toLine([0,0],M,add(M,pol(1,180-t)))-r,0,90),am=dot(sub([0,0],M),pol(1,180-f));if(c.a)need(Math.abs(am-c.a)<1e-6,'касательная');return c.t==='am'?am:c.t==='om'?m:c.t==='near'?m-r:r;},
  pb_tanTwo:c=>{const g=c.t==='om'?60:c.t==='amb'?root(x=>180-x-c.g,0,180):c.g,R=c.R||1,M=[R/Math.sin(g/2*RD),0],A=pol(R,90-g/2),B=pol(R,g/2-90),O=[0,0];need(Math.abs(ang(O,A,M)-90)<1e-6&&Math.abs(ang(A,M,B)-g)<1e-6,'касание');if(c.t==='amb')need(Math.abs(ang(A,O,B)-c.g)<1e-6,'угол');return c.t==='om'?(c.x?d(O,M):d(M,A)):c.t==='aob'?ang(A,O,B):c.t==='amb'?g:ang(M,A,B);},
  pb_chord:c=>{const ch=(R,x)=>{const f=Math.acos(x/R)/RD;return d(pol(R,f),pol(R,-f));};return c.t==='ab'?ch(c.R,c.d):c.t==='d'?root(x=>ch(c.R,x)-c.ab,0,c.R):root(R=>ch(R,c.d)-c.ab,c.d,1000);},
  pb_insc:c=>{const f=w=>ang(pol(1,-90-w/2),pol(1,c.c),pol(1,-90+w/2)),O=[0,0];if(c.t==='in')return f(c.w);if(c.t==='cen')return root(w=>f(w)-c.a,1,179);if(c.t==='iso')return f(root(w=>ang(O,pol(1,-90-w/2),pol(1,-90+w/2))-c.o,1,179));return f(root(w=>f(w)+w-c.s,1,179));},
  pb_diam:c=>{if(c.t==='r')return d(circ([0,0],[c.b,0],[0,c.a]),[0,0]);if(c.t==='bc'){const A=[-c.R,0],f=root(t=>d(A,pol(c.R,t))-c.b,0,180);return d(pol(c.R,f),[c.R,0]);}const A=[-1,0],B=[1,0];if(c.t==='ang')return ang(A,B,pol(1,root(t=>ang(B,A,pol(1,t))-c.g,.01,179.9)));const C=pol(1,root(t=>ang(A,B,pol(1,t))-c.g,.01,179.9));return ang(B,pol(1,-110),C);},
  pb_tanChord:c=>{const A=[0,-1],T=[1,-1],f=w=>ang(pol(1,-90+w),A,T);if(c.t==='w')return f(c.w);const w=root(x=>f(x)-c.a,1,179);return c.t==='oab'?ang([0,0],A,pol(1,-90+w)):ang(A,pol(1,-90+w+(360-w)*.6),pol(1,-90+w));},
  pb_chords:c=>{const u=pol(1,47),O=circ([-c.a,0],[c.b,0],mul(u,-c.c)),R=d(O,[c.b,0]);return root(t=>d(mul(u,t),O)-R,dot(u,O),1000);},
  pb_secant:c=>{if(c.t==='md'){const O=circ([c.a,0],[c.b,0],pol(c.c,31)),R=d(O,[c.a,0]),u=pol(1,31),p=dot(u,O);return 2*p-c.c;}
    const a=c.a,f=b=>{const O=[(a+b)/2,2.3],R=d(O,[a,0]);return Math.sqrt(dot(O,O)-R*R);};return c.t==='mk'?f(a+c.ab):root(b=>f(b)-c.k,a,1000);},
  pb_inR:c=>{if(c.t==='r')return toLine(inc([0,0],[c.a,0],[0,c.b]),[0,0],[1,0]);if(c.t==='R')return d(circ([0,0],[c.a,0],[0,c.b]),[0,0]);return c.t==='S'?c.P*c.r/2:2*c.S/c.P;},
  pb_quadIn:c=>{if(c.t==='two'){need(c.A+c.B!==180,'сумма 180');return Math.max(180-c.A,180-c.B);}const w=2*c.g,B=[1,0],D=pol(1,w);return ang(B,pol(1,w/2),D);},
  pb_quadOut:c=>{const S=q=>q.map((v,i)=>d(v,q[(i+1)%4]));if(c.t==='s'){const x=[2,3,4,1],q=TANQ(x),P=S(q).reduce((a,b)=>a+b),r=toLine([0,0],q[0],q[1]);return area(q)*c.P*c.r/(P*r);}
    const y=.4*Math.min(c.a,c.b||c.a),z=(c.b||c.a*.9)-y,s=S(TANQ([c.a-y,y,z,c.c-z]));need(Math.abs(s[0]-c.a)+Math.abs(s[2]-c.c)<1e-6,'данные');return c.t==='side'?s[3]:s.reduce((a,b)=>a+b);},
  // ---------- теоремы синусов и косинусов ----------
  pb_obt:c=>{if(c.t==='tab')return c.w==='sin'?pol(1,c.f)[1]:pol(1,c.f)[0];if(c.t==='cos')return pol(1,root(f=>-pol(1,f)[1]+c.x/c.z,90,180))[0];const f=ang([-5,0],[0,0],[c.b,c.a]);return pol(1,f)[c.w==='cos'?0:1];},
  pb_areaSin:c=>{const S=(b,k)=>area([[0,0],[k,0],pol(b,c.f)]);return c.t==='S'?S(c.b,c.c):c.t==='par'?area([[0,0],[c.c,0],add([c.c,0],pol(c.b,c.f)),pol(c.b,c.f)]):root(b=>S(b,c.c)-c.S,.01,1e4);},
  pb_sinLaw:c=>{const B=c.B||180-c.A-c.C,X=[1,0],Y=meet([0,0],pol(1,c.A),X,add(X,pol(1,180-B)));return c.a*d([0,0],Y)/d(X,Y);},
  pb_2R:c=>{const f=R=>d(pol(R,0),pol(R,2*c.A));return c.t==='a'?f(c.R):root(R=>f(R)-c.a,.01,1e4);},
  pb_cosLaw:c=>{const A=c.t==='d'?c.A:Math.acos(c.cos)/RD;return d([c.c,0],pol(c.b,A));},
  pb_cosAng:c=>{const [A,B,C]=tri(c.a,c.b,c.c),f=ang(B,A,C);return c.t==='d'?f:Math.cos(f*RD);},
  pb_parDiag:c=>{if(c.t==='d'){const [A,D,B]=tri(c.g,c.a,c.b);return d(A,add(B,D));}const O=[0,0],A=[c.x/2,0],[P,Q,T]=tri(c.a,c.y/2,c.x/2);return d(mul(Q,-1),T);},
  pb_areaR:c=>{const T=tri(c.a,c.b,c.c),S=area(T);if(c.S)need(Math.abs(S-c.S)<1e-6,'площадь');const R=d(circ(...T),T[0]);if(c.R)need(Math.abs(R-c.R)<1e-6,'радиус');return c.t==='R'?R:S;},
  // ---------- правильные многоугольники и круг (дуги и площади — ломаной из миллиона звеньев) ----------
  pb_polyAng:c=>{const f=n=>ang(pol(1,-360/n),pol(1,0),pol(1,360/n));if(c.t==='in')return f(c.n);if(c.t==='cen')return ang(pol(1,0),[0,0],pol(1,360/c.n));for(let n=3;n<100;n++)if(Math.abs(f(n)-(c.t==='n'?c.A:180-c.e))<1e-6)return n;},
  pb_polyR:c=>{const s=d(pol(1,0),pol(1,360/c.n)),r=toLine([0,0],pol(1,0),pol(1,360/c.n));return c.t==='R'?c.a/s:c.t==='r'?c.a*r/s:c.t==='aR'?c.R*s:c.r*s/r;},
  pb_len:c=>c.t==='C'?LEN(c.r,360):c.t==='r'?root(r=>LEN(r,360)-c.C,0,1e3):c.t==='sq'?LEN(d([0,0],[c.r,c.r])/2,360):LEN(c.r,360),
  pb_arc:c=>c.t==='l'?LEN(c.r,c.w):c.t==='w'?root(w=>LEN(c.r,w)-c.l,0,360):root(r=>LEN(r,c.w)-c.l,0,1e3),
  pb_disk:c=>c.t==='S'?SEC(c.d/2,360):c.t==='C'?SEC(root(r=>LEN(r,360)-c.C,0,1e3),360):c.t==='ring'?SEC(c.R,360)-SEC(c.r,360):SEC(c.a/2,360),
  pb_sector:c=>c.t==='S'?SEC(c.r,c.w):c.t==='w'?root(w=>SEC(c.r,w)-c.S,0,360):SEC(c.r,360)-SEC(c.r,c.w),
  pb_shade:c=>{if(c.t==='two')return SEC(Math.hypot(c.a,c.a)/2,360)-SEC(c.a/2,360);if(c.t==='tri'){const T=tri(c.a,c.a,c.a);return SEC(c.big?d(circ(...T),T[0]):toLine(inc(...T),T[0],T[1]),360);}const H=x=>SEC(x/2,180);return c.t==='half'?H(c.a)+H(c.b):c.a*c.b/2+(H(c.a)+H(c.b)-H(Math.hypot(c.a,c.b)))*Math.PI;},
  // ---------- векторы и координаты ----------
  pb_vCoord:c=>{if(c.t==='end'){const B=add(c.A,c.v);return B[0]+B[1];}const v=sub(c.B,c.A);return c.t==='x'?v[0]:c.t==='y'?v[1]:v[0]+v[1];},
  pb_vSum:c=>{if(c.t==='rect'){const A=[0,0],B=[c.b,0],v=[0,c.a];return len(c.mi?sub(B,v):add(B,v));}return len(add(mul(c.a,c.k),mul(c.b,c.m)));},
  pb_vLen:c=>{if(c.t==='d')return d(c.A,c.B);if(c.t==='mid')return lerp(c.A,c.B,.5)[c.w];const [a,b,m]=[d(c.B,c.C),d(c.A,c.C),d(c.A,c.B)];return Math.sqrt(2*b*b+2*m*m-a*a)/2;},
  pb_dot:c=>c.t==='c'?(len(add(c.a,c.b))**2-len(c.a)**2-len(c.b)**2)/2:c.t==='la'?dot(pol(c.x,20),pol(c.y,20+c.f)):root(y=>ang(c.a,[0,0],[c.x,y])-90,-500,500),
  pb_vGrid:(c,r)=>{const [a,b]=ARROWS(r.pic);need(d(a,c.a)<.05&&d(b,c.b)<.05,`на рисунке ${a} и ${b}, в данных ${c.a} и ${c.b}`);const q=a.map(Math.round),w=b.map(Math.round);return c.t==='dot'?dot(q,w):c.t==='len'?len(add(q,w)):w[0]+w[1];},
  pb_vAng:c=>{const f=ang(c.a,[0,0],c.b);return c.deg?f:Math.cos(f*RD);},
  pb_line:c=>{const P=(k,b)=>[[0,b],[1,k+b]];if(c.t==='on')return meet(...P(c.k,c.b),[c.x,0],[c.x,1])[1];if(c.t==='cross')return meet(...P(c.k1,c.b1),...P(c.k2,c.b2))[c.w?0:1];if(c.t==='k'){const p=meet(c.A,c.B,[0,0],[0,1]),q=meet(c.A,c.B,[1,0],[1,1]);return q[1]-p[1];}return meet(c.M,add(c.M,[1,c.k]),[0,0],[0,1])[1];},
  pb_circEq:c=>c.t==='r'?root(R=>R*R-c.R2,0,1e3):c.t==='cen'?c.a+c.b:c.t==='thr'?d(c.C,c.A):(()=>{const f=x=>(x-c.a)**2+c.b**2-25;return root(f,c.a,c.a+50)-root(x=>f(x),c.a-50,c.a);})(),
  pb_move:c=>{const [x,y]=c.A,B=c.t==='v'?add(c.A,c.v):c.t==='rot'?pol(len(c.A),Math.atan2(y,x)/RD+90):c.t==='o'?pol(len(c.A),Math.atan2(y,x)/RD+180):c.t==='ox'?[x,-y]:[-x,y];return B[c.w];},
  // ---------- задание 1 ЕГЭ ----------
  pb_zExt:c=>{if(c.t==='ext'){const B=[1,0],C=meet([0,0],pol(1,c.A),B,add(B,pol(1,c.e)));need(C[1]>0,'треугольника нет');return ang([0,0],C,B);}if(c.t==='iso'){const C=[0,0],A=[1,0],B=pol(1,c.g);return ang(C,B,add(B,sub(B,A)));}const B=[1,0],C=add(B,pol(3,c.e)),A=[2*C[0]-1,0];return ang(A,C,B);},
  pb_zAltBis:c=>{const F=f=>{const C=[0,0],A=[Math.cos(f*RD),0],B=[0,Math.sin(f*RD)],H=mul([B[1],A[0]],A[0]*B[1]);need(Math.abs(ang(A,B,H))<1e-4&&Math.abs(ang(A,H,C)-90)<1e-6,'высота');return {C,H,M:lerp(A,B,.5),L:meet(C,[1,1],A,B)};};const g=(f,a,b)=>{const q=F(f);return ang(q[a],q.C,q[b]);};return c.t==='hb'?g(c.f,'H','L'):c.t==='hm'?g(c.f,'H','M'):c.t==='mb'?g(c.f,'M','L'):root(f=>g(f,'H','L')-c.d,.01,44.99);},
  pb_zPara:c=>{if(c.t==='bis'){const f=70,k=ab=>{const B=pol(ab,f),K=meet([0,0],pol(1,f/2),B,add(B,[1,0]));return d(B,K);},ab=root(x=>k(x)-c.b,.01,1e3);return 2*(ab+c.b+c.c);}if(c.t==='h'){const B=pol(c.b,Math.asin(c.h1/c.b)/RD);return toLine([c.a,0],[0,0],B);}return root(x=>x-(180-x)-c.u,90,180);},
  pb_zTrap:c=>{if(c.t==='S'||c.t==='ang'){const x=(c.a-c.b)/2,h=root(h=>Math.hypot(x,h)-c.c,0,1e3),q=[[0,0],[x,h],[x+c.b,h],[c.a,0]];if(c.t==='S')return area(q);const f=ang(q[1],q[0],q[3])*RD;return c.s?Math.sin(f):Math.cos(f);}const G=(a,b)=>{const q=[[0,0],[1,4],[1+b,4],[a,0]];return {K:lerp(q[0],q[1],.5),M:lerp(q[2],q[3],.5),q};};if(c.t==='mid')return root(a=>d(G(a,c.b).K,G(a,c.b).M)-c.m,c.b,1e3);const g=G(c.a,c.b),E=meet(g.K,g.M,g.q[0],g.q[2]);return Math.max(d(g.K,E),d(E,g.M));},
  pb_zRhomb:c=>{if(c.t==='S30')return area([[0,0],[c.a,0],add([c.a,0],pol(c.a,30)),pol(c.a,30)]);const A=[-c.p,0],B=[0,c.q],D=[0,-c.q];return c.t==='s'?d(A,B):toLine(D,A,B);},
  pb_zArcs:c=>{const O=(p,q)=>{const A=pol(1,180-q/2),D=pol(1,180+q/2),B=pol(1,p/2),C=pol(1,-p/2);return ang(B,meet(A,B,D,C),C);};if(c.t==='out')return O(c.p,c.q);if(c.t==='arc')return root(q=>O(c.p,q)-c.m,.01,c.p-.01);const s=(360-c.p-c.q)/2+7,B=pol(1,0),C=pol(1,c.p),D=pol(1,c.p+s),A=pol(1,c.p+s+c.q);return ang(B,meet(A,C,B,D),C);},
  pb_zQuad:c=>{const A=pol(1,0),B=pol(1,c.ab),C=pol(1,c.ab+c.bc),D=pol(1,c.ab+c.bc+c.cd),e=(x,y)=>x===undefined||Math.abs(x-y)<1e-6;need(e(c.B,ang(A,B,C))&&e(c.CAD,ang(C,A,D))&&e(c.D,ang(A,D,C))&&e(c.CBD,ang(C,B,D)),'данные');return ang(A,B,D);},
  pb_zGridS:c=>{let I=0,B=0;const p=c.p,n=p.length;for(let x=0;x<8;x++)for(let y=0;y<6;y++){const s=p.map((a,i)=>cr(sub(p[(i+1)%n],a),sub([x,y],a)));if(s.every(v=>v>0)||s.every(v=>v<0))I++;else if(s.every(v=>v>=0)||s.every(v=>v<=0))B++;}return I+B/2-1;},
  pb_zGridL:c=>c.t==='mid'?d(lerp(c.A,c.C,.5),lerp(c.B,c.C,.5)):c.t==='med'?d(c.C,lerp(c.A,c.B,.5)):toLine(c.C,c.A,c.B),
  pb_zMid:c=>{const A=[0,0],B=[2,5],C=[7,1];if(c.t==='par'){const D=add(A,sub(C,B)),K=lerp(B,C,.5),S=area([A,B,C,D]);return c.S*area(c.w?[A,B,K]:[A,K,C,D])/S;}const k=area([lerp(A,B,.5),B,lerp(B,C,.5)])/area([A,B,C]);return c.t==='S'?c.s/k:c.t==='s'?c.S*k:c.S*(1-k);},
  pb_zIso:c=>{const ab=c.ab||root(x=>{const [A,B,C]=tri(c.c,c.c,x);return Math.cos(ang(B,A,C)*RD)-c.cos;},.01,2*c.c-.01),[A,B,C]=tri(c.c,c.c,ab);return c.t==='ab'?ab:c.t==='h'?toLine(C,A,B):Math[c.t](ang(B,A,C)*RD);},
  // ---------- задание 17 ЕГЭ ----------
  pb_dblMed:c=>{if(c.t==='m'){const [B,C,A]=tri(c.b,c.c,c.a);return d(A,lerp(B,C,.5));}
    // угол A, при котором медиана равна m
    const f=root(t=>d([0,0],lerp([c.c,0],pol(c.b,t),.5))-c.m,.001,179.999);return area([[0,0],[c.c,0],pol(c.b,f)]);},
  pb_feet:c=>{const q=FEET(Math.acos(c.x/c.q)/RD);return c.t==='ef'?c.bc*q.ef/q.bc:c.t==='bc'?c.ef*q.bc/q.ef:c.S*q.s/q.S;},
  pb_ceva:c=>{const A=[0,0],B=[2,6],C=[8,1],K=lerp(A,B,c.m/(c.m+c.n)),M=lerp(B,C,c.p/(c.p+c.q)),O=meet(A,M,C,K),N=meet(B,O,A,C);return d(C,N)/d(N,A);},
  pb_menel2:c=>{const A=[0,0],B=[2,6],C=[8,1],K=lerp(A,B,c.m/(c.m+c.n)),M=lerp(B,C,c.p/(c.p+c.q)),O=meet(A,M,C,K);return d(A,O)/d(O,M);},
  pb_areaCev:c=>{const A=[0,0],B=[2,6],C=[8,1],M=lerp(B,C,c.p/(c.p+c.q)),S=area([A,B,C]);if(c.t==='abm')return c.S*area([A,B,M])/S;const K=lerp(A,B,c.m/(c.m+c.n));return c.S*(c.t==='kbm'?area([K,B,M]):area([A,K,M,C]))/S;},
  pb_power:c=>{const [A,C,B]=tri(c.bc,c.ab,c.ac),K=lerp(A,B,c.ak/c.ab),O=circ(B,C,K),x=2*O[0]-c.ac,M=[x,0];need(x>0&&x<c.ac,'M не на стороне');need(Math.abs(d(O,M)-d(O,B))<1e-6,'окружность');return c.t==='am'?x:d(K,M);},
  pb_touch:c=>{const T=(R,r)=>root(x=>d([0,R],[x,r])-R-r,0,1e3);if(c.t==='ab')return T(c.R,c.r);if(c.t==='r')return root(r=>T(c.R,r)-c.l,.01,1e3);const l=T(c.R,c.r);return lerp([0,c.R],[l,c.r],c.R/(c.R+c.r))[1];},
  pb_f1:c=>{const q=FEET(Math.acos(c.x/c.z)/RD),k=c.ef/q.ef;return c.t==='bc'?k*q.bc:k*q.R;},
  pb_f2:c=>{const s=c.t==='AD'?c.bc/c.w:c.s,q=BTR(c.a,c.b,s);return c.t==='S'?area([q.A,q.B,q.C,q.D]):c.t==='AB'?d(q.B,q.C)+d(q.A,q.D):(need(Math.abs(d(q.A,q.B)-c.w)<1e-6&&Math.abs(d(q.B,q.C)-c.bc)<1e-6,'данные'),d(q.A,q.D));},
  pb_f3:c=>{const l=root(x=>d([0,c.R],[x,c.r])-c.R-c.r,0,1e3),K=lerp([0,c.R],[l,c.r],c.R/(c.R+c.r));return c.t==='S'?area([[0,0],[l,0],K]):d([0,0],K);},
  pb_f4:c=>{const A=[0,0],B=[2,6],C=[8,1],K=lerp(A,B,c.m/(c.m+c.n)),M=lerp(A,C,.5),O=meet(B,M,C,K),S=area([A,B,C]);return c.t==='bo'?d(B,O)/d(O,M):c.S*(c.t==='S'?area([K,B,O]):area([A,K,O,M]))/S;},
//CHK//
};

// уравнения в условии задач на прямые и окружности читаем из текста и сверяем с данными
const num=s=>+s.replace(/\s/g,'').replace('−','-').replace(',','.');
const TEXT={
  pb_circEq:(q,c)=>{const m=q.match(/уравнением (?:\(x ([−+] \d+)\)²|x²) \+ (?:\(y ([−+] \d+)\)²|y²) = (\d+)/);if(!m)return c.t==='thr';const a=m[1]?-num(m[1]):0,b=m[2]?-num(m[2]):0,R=Math.sqrt(+m[3]);return c.t==='r'?+m[3]===c.R2:c.a===a&&c.b===b&&(c.t==='cen'?R===c.R:R===5);},
  pb_line:(q,c)=>{const L=[...q.matchAll(/y = (−?[\d,]*)x(?: ([−+] \d+))?/g)].map(m=>[m[1]===''?1:m[1]==='−'?-1:num(m[1]),m[2]?num(m[2]):0]);return c.t==='on'?L[0][0]===c.k&&L[0][1]===c.b:c.t==='cross'?L[0][0]===c.k1&&L[0][1]===c.b1&&L[1][0]===c.k2&&L[1][1]===c.b2:c.t==='par'?L[0][0]===c.k:!L.length;}
};
// ---------- задачи с новыми числами ----------
const kinds=Object.keys(P3).filter(k=>!before.P.has(k));
const nums=s=>(String(s).replace(/√?\([^)]*\)/g,' $& ').match(/\d+(?:,\d+)?/g)||[]);
// ответ красивый: p/q·√r с маленькими числами
const nice=v=>{const e=CALC.exact(v);return !!e&&e.q<=30&&Math.abs(e.p)<=3000&&e.r<=70;};
const seen={};
// язык: деление на дробь — в скобках, «3 части», «2 раза», обращение на «ты» (кроме заданий ЕГЭ)
const lang=t=>{const s=t.replace(/\u00a0/g,' ');let m=s.match(/[\d)°²π] : \d*√?\d+\/\d+/);if(m)return 'деление на дробь без скобок: '+m[0];
  if(m=s.match(/(?<![\d,/])([2-4]|[2-9][2-4]) (частей|равных частей|раз|сторон|градусов|клеток|узлов|точек|шагов|баллов)(?![а-яё])/))return 'склонение: '+m[0];
  if(m=s.match(/(?<![\d,/])(\d*[05-9]|1\d) (части|раза|стороны|клетки|балла|узла)(?![а-яё])/))return 'склонение: '+m[0];return '';};
for(const k of kinds){
  const f=CHK[k]||CHK[k.replace('pb_eg_','pb_')];if(!f){fail(k,'нет проверки');continue;}
  let leak=0;const vals=new Set();
  for(let i=0;i<NN;i++){
    let r;try{r=CALC.make(k);}catch(e){fail(k,'генератор: '+e.message);continue;}
    try{
      need(r&&r.q&&r.sol.length>1&&r.chk,'пустая задача');
      need(!/undefined|NaN|null|\d{6,}|\d\.\d{3,}/.test(r.q+r.sol.join(' ')+r.hints.join(' ')),'мусор в тексте: '+r.q);
      need(nice(r.value),'некрасивый ответ '+r.value);
      // задание 1 ЕГЭ: ответ — целое число или конечная десятичная дробь
      if(P3G.pb_ege1.includes(k))need(Math.abs(r.value*1000-Math.round(r.value*1000))<1e-9,'не для бланка: '+r.value);
      const v=f(r.chk,r);need(Number.isFinite(v),'проверка не посчиталась');need(Math.abs(v-r.value)<=1e-6*Math.max(1,Math.abs(v)),`ответ ${r.value}, проверка ${v}: ${r.q}`);
      const LT=lang([r.q,...r.sol,...r.hints].join(' '));need(!LT,LT);need(!P3G.pb_ege1.includes(k)||!/Найди /.test(r.q),'в ЕГЭ — «Найдите»');
      if(TEXT[k])need(TEXT[k](r.q,r.chk),'уравнение в тексте не то: '+r.q);
      need(!/\d\.\d/.test(r.q+r.sol.join(' ')+(r.pic||'').replace(/<[^>]*>/g,' ')),'точка вместо запятой: '+r.q+r.sol.join(' '));
      need(r.pic,'задача без рисунка');{need(r.pic[0]==='<'||PICS[r.pic],'нет рисунка');need(!/NaN|undefined/.test(r.pic),'рисунок с NaN');need(!inside(r.pic),inside(r.pic));
        // каждое число с рисунка есть в условии
        const Q=nums(r.q.replace(/\u00a0/g,' '));for(const m of r.pic.matchAll(/<text[^>]*>([^<]*)<\/text>/g)){if(/^[A-Z][₀-₉\d]*$/.test(m[1])||(r.free&&r.free.test(m[1])))continue;for(const n of nums(m[1]))need(Q.includes(n),`на рисунке ${m[1]}, в условии нет: ${r.q}`);}}
      const a=CALC.ex(r.value),re=new RegExp('= '+a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\d,/√])');if(r.hints.some(h=>re.test(h)))leak++;
      vals.add(r.q+(r.pic||''));
    }catch(e){fail(k,e.message);}
  }
  if(leak>NN*.35)fail(k,`подсказка выдаёт ответ (${leak} из ${NN})`);
  seen[k]=vals.size;if(vals.size<8)fail(k,'мало разных задач: '+vals.size);
}
for(const k of Object.keys(CHK))if(!P3[k])fail(k,'проверка есть, задачи нет');

// ---------- разобранные примеры: числа из условия (сверяем с текстом) и ответ, посчитанный заново ----------
const EX={
  'Похожие фигуры и коэффициент':['4 10 6',()=>CHK.pb_prop({t:'f',a:4,a1:10,x:6})],
  'Соответственные стороны':['6 9 4',()=>{const T=tri(5,4,6),U=T.map(p=>mul(p,9/6));return d(U[0],U[2]);}],
  'Признак подобия по двум углам':['6 3 12',()=>CHK.pb_simPar({t:'km',p:6,q:3,a:12})],
  'Ещё два признака подобия':['4 8 3 6 5',()=>CHK.pb_simSAS({oa:4,ob:8,oc:3,od:6,ac:5})],
  'Подобие в трапеции':['12 8 15',()=>CHK.pb_trap({t:'full',a:12,b:8,ac:15})],
  'Площади подобных фигур':['2 1 45',()=>CHK.pb_areaPar({t:'s',m:2,n:1,S:45})],
  'Свойство биссектрисы треугольника':['6 9 10',()=>CHK.pb_bis({t:'al',ab:6,bc:9,ac:10})],
  'Точка пересечения медиан':['18',()=>CHK.pb_med({t:'bo',x:18})],
  'Высота к гипотенузе':['2 8',()=>CHK.pb_alt({t:'h',a:2,b:8})],
  'Синус и косинус острого угла':['20 21 29',()=>CHK.pb_sinFind({t:'cos',V:'B',a:20,b:21,c:29})],
  'Тангенс: крутизна подъёма':['3 4',()=>CHK.pb_tgFind({V:'B',a:3,b:4})],
  'Углы 30°, 45° и 60°':['60 12',()=>CHK.pb_spec({f:60,g:'AB',s:'AC',v:12})],
  'Найти сторону через угол':['2 5 15',()=>CHK.pb_sideTrig({t:'sin',fr:[2,5],g:15,mul:true})],
  'Основное тригонометрическое тождество':['12 13',()=>CHK.pb_ident({t:'cos',u:144,w:169,ask:'tg'})],
  'Углы на клетчатой бумаге':['',()=>CHK.pb_grid({A:[5,0],B:[3,4],ask:'sin'})],
  'Высота и угол в прямоугольном треугольнике':['50 4 5',()=>CHK.pb_altTrig({t:'ah',x:3,y:4,z:5,ab:50})],
  'Касательная и радиус':['5 12',()=>CHK.pb_tanLen({t:'om',r:5,a:12})],
  'Отрезки касательных из одной точки':['50',()=>CHK.pb_tanTwo({t:'aob',g:50})],
  'Хорда, радиус и диаметр':['10 6',()=>CHK.pb_chord({t:'ab',R:10,d:6})],
  'Центральный и вписанный угол':['84',()=>CHK.pb_insc({t:'in',w:84,c:80})],
  'Угол, опирающийся на диаметр':['6 8',()=>CHK.pb_diam({t:'r',a:8,b:6})],
  'Угол между касательной и хордой':['76',()=>CHK.pb_tanChord({t:'w',w:76})],
  'Хорды и секущие: произведения':['6 4 3',()=>CHK.pb_chords({a:6,b:4,c:3})],
  'Вписанная и описанная окружность треугольника':['13 14 15 84',()=>{const T=tri(13,14,15);need(Math.abs(area(T)-84)<1e-9,'площадь');return toLine(inc(...T),T[0],T[1]);}],
  'Четырёхугольник и окружность':['7 8 11',()=>{const q=TANQ([4,3,5,6]);need(Math.abs(d(q[0],q[1])-7)+Math.abs(d(q[1],q[2])-8)+Math.abs(d(q[2],q[3])-11)<1e-6,'данные');return d(q[3],q[0]);}],
  'Синус и косинус тупого угла':['0,6',()=>CHK.pb_obt({t:'cos',x:3,z:5})],
  'Площадь через две стороны и угол':['6 7 30',()=>CHK.pb_areaSin({t:'S',b:6,c:7,f:30})],
  'Теорема синусов':['30 45 6',()=>CHK.pb_sinLaw({A:30,B:45,a:6})],
  'Синусы и описанная окружность':['8 30',()=>CHK.pb_2R({t:'R',A:30,a:8})],
  'Теорема косинусов':['3 8 60',()=>CHK.pb_cosLaw({t:'d',b:8,c:3,A:60})],
  'Угол по трём сторонам':['5 7 8',()=>CHK.pb_cosAng({t:'c',a:8,b:7,c:5})],
  'Какую теорему выбрать':['3 4 2 5',()=>CHK.pb_parDiag({t:'d',a:3,b:4*Math.SQRT2,g:5})],
  'Площадь через три стороны, r и R':['5 5 8',()=>area(tri(5,5,8))],
  'Углы правильного многоугольника':['165',()=>CHK.pb_polyAng({t:'n',A:165})],
  'Радиусы правильного многоугольника':['14',()=>CHK.pb_polyR({t:'r',n:6,a:14})],
  'Длина окружности':['60',()=>LEN(30,360)],'Длина дуги':['24 30',()=>LEN(24,30)],'Площадь круга и сектора':['6 50',()=>SEC(6,50)],
  'Кольца, луночки и закрашенные фигуры':['7 24',()=>CHK.pb_shade({t:'lune',a:7,b:24})],
  'Вектор на плоскости':['2 4 3 1',()=>CHK.pb_vCoord({t:'sum',A:[-2,4],B:[3,1]})],
  'Сложение векторов на плоскости':['1 2 2 1 2',()=>CHK.pb_vSum({t:'lenk',a:[1,2],b:[2,-1],k:2,m:1})],
  'Расстояние между точками и середина отрезка':['1 3 4 9',()=>d([-1,3],[4,-9])],
  'Скалярное произведение на плоскости':['3 2 4 5',()=>CHK.pb_dot({t:'c',a:[3,-2],b:[4,5]})],
  'Уравнение прямой на плоскости':['2 1 5',()=>CHK.pb_line({t:'cross',k1:2,b1:-1,k2:-1,b2:5})],
  'Уравнение окружности':['1 2 7 6',()=>d([1,-2],[7,6])],
  'Движения: симметрия, поворот, перенос':['2 5 6 3',()=>{const B=add([-2,5],[6,-3]);return B[0]+B[1];}],
  'Как решать задание 1 ЕГЭ':['13',()=>CHK.pb_zMid({t:'S',s:13})],
  'Задание 1: высота, биссектриса, медиана':['20 70',()=>CHK.pb_zAltBis({t:'hm',f:20})],
  'Задание 1: четырёхугольники':['6 8',()=>CHK.pb_zRhomb({t:'h',p:3,q:4})],
  'Задание 1: углы и дуги':['96 48',()=>CHK.pb_zArcs({t:'in',p:96,q:48})],
  'Задание 1: клетчатая бумага':['1 1',()=>CHK.pb_zGridS({p:[[0,1],[4,0],[6,3],[2,4]]})],
  'Задание 1: равнобедренный треугольник':['13 10',()=>{const [A,B,C]=tri(13,13,10);return Math.tan(ang(B,A,C)*RD);}],
  'Удвоение медианы':['13 15 7',()=>CHK.pb_dblMed({t:'S',c:13,b:15,m:7})],
  'Вспомогательная окружность':['24',()=>{const q=FEET(66);need(Math.abs(ang(q.A,q.B,q.E)-24)<1e-6,'угол ABE');return ang(q.A,q.C,q.F);}],
  'Подобие и отношение площадей':['1 4 3 2 50',()=>CHK.pb_areaCev({t:'kbm',m:1,n:4,p:3,q:2,S:50})],
  'Менелай и Чева на плоскости':['3 2',()=>CHK.pb_menel2({m:3,n:2,p:1,q:1})],
  'Степень точки':['6 12 10',()=>CHK.pb_power({t:'km',ak:6,ac:12,bc:10,ab:8})],
  'Две касающиеся окружности':['4 9',()=>CHK.pb_touch({t:'ab',R:9,r:4})],
  'Задача 17: высоты и подобие':['12 3 5',()=>CHK.pb_f1({t:'R',x:3,z:5,ef:12})],
  'Задача 17: биссектрисы в трапеции':['8 7',()=>CHK.pb_f2({t:'S',a:8,b:7,s:.3})],
  'Задача 17: касание окружностей':['8 2',()=>CHK.pb_f3({t:'S',R:8,r:2})],
  'Задача 17: отношения и площадь':['90',()=>CHK.pb_f4({t:'quad',m:1,n:2,S:90})]
};
{const done=new Set();LESSONS.slice(before.S).forEach(l=>l.steps.forEach(x=>{if(x.type!=='number'||x.calc)return;const e=EX[l.title];if(!e||done.has(l.title))return fail(l.title,'пример не проверен: '+x.cond);done.add(l.title);
  const got=(x.cond.match(/(?<![₀-₉A-Za-z])\d+(,\d+)?/g)||[]).join(' ');if(got!==e[0])fail(l.title,`числа примера «${got}», в проверке «${e[0]}»`);
  try{const v=e[1]();if(!(Math.abs(v-x.value)<1e-6*Math.max(1,Math.abs(v))))fail(l.title,`пример: ответ ${x.value}, проверка ${v}`);}catch(err){fail(l.title,'пример: '+err.message);}}));
  Object.keys(EX).forEach(t=>{if(!done.has(t))fail(t,'проверка есть, примера нет');});}

// ---------- все правила уроков и шаги доказательств — на случайных фигурах ----------
const R1=(a,b)=>a+Math.random()*(b-a),rT=()=>{for(;;){const T=[[0,0],[R1(3,9),0],[R1(-1,9),R1(2,8)]];if([0,1,2].every(i=>{const f=ang(T[(i+1)%3],T[i],T[(i+2)%3]);return f>18&&f<140;}))return T;}},acute=()=>{for(;;){const T=rT();if([0,1,2].every(i=>ang(T[(i+1)%3],T[i],T[(i+2)%3])<84))return T;}};
const S3=T=>[d(T[1],T[2]),d(T[0],T[2]),d(T[0],T[1])],sinD=f=>Math.sin(f*RD),cosD=f=>Math.cos(f*RD),on=(p,a,b)=>toLine(p,a,b)<1e-7,ft=(p,a,b)=>lerp(a,b,dot(sub(p,a),sub(b,a))/dot(sub(b,a),sub(b,a)));
const RULE={
  'k² для площадей':()=>{const T=rT(),k=R1(.3,3);return [area(T.map(p=>mul(p,k)))/area(T),k*k];},
  'биссектриса: AL/LC = AB/BC, BE = BC':()=>{const [A,C,B]=rT(),u=add(mul(sub(A,B),1/d(A,B)),mul(sub(C,B),1/d(C,B))),L=meet(B,add(B,u),A,C),E=meet(C,add(C,u),A,B);return [d(A,L)/d(L,C),d(A,B)/d(B,C),d(B,E),d(B,C)];},
  'медианы 2 : 1 и средняя линия':()=>{const [A,B,C]=rT(),N=lerp(B,C,.5),M=lerp(A,C,.5),O=meet(A,N,B,M);need(on(O,C,lerp(A,B,.5)),'третья медиана');return [d(B,O),2*d(O,M),d(A,O),2*d(O,N),d(M,N),d(A,B)/2];},
  'высота к гипотенузе':()=>{const f=R1(10,80),A=[0,0],B=[7,0],C=pol(7*cosD(f),f),H=[C[0],0];return [d(C,H)**2,d(A,H)*d(H,B),d(A,C)**2,d(A,B)*d(A,H),ang(H,C,B),f,ang(A,C,H),90-f];},
  'трапеция: подобие при диагоналях':()=>{const a=R1(4,9),b=R1(1,3.9),A=[0,0],D=[a,0],B=[R1(-1,3),4],C=add(B,[b,0]),O=meet(A,C,B,D);return [d(A,O)/d(O,C),a/b,d(D,O)/d(O,B),a/b];},
  'тригонометрия: тождество, дополнение, смежные':()=>{const f=R1(1,89);return [sinD(f)**2+cosD(f)**2,1,sinD(f)/cosD(f),Math.tan(f*RD),sinD(f),cosD(90-f),pol(1,180-f)[1],pol(1,f)[1],pol(1,180-f)[0],-pol(1,f)[0]];},
  'таблица 30, 45, 60':()=>[sinD(30),1/2,cosD(30),Math.sqrt(3)/2,Math.tan(30*RD),Math.sqrt(3)/3,sinD(45),Math.SQRT2/2,cosD(45),Math.SQRT2/2,Math.tan(45*RD),1,sinD(60),Math.sqrt(3)/2,cosD(60),1/2,Math.tan(60*RD),Math.sqrt(3)],
  'касательные из точки':()=>{const r=R1(1,3),m=r+R1(.5,6),M=[m,0],f=Math.acos(r/m)/RD,A=pol(r,f),B=pol(r,-f);need(Math.abs(toLine([0,0],M,A)-r)<1e-9,'касание');return [d(M,A),d(M,B),ang(M,A,[0,0]),90,ang(A,M,[0,0]),ang(B,M,[0,0]),ang(A,M,B)+ang(A,[0,0],B),180];},
  'хорда: перпендикуляр пополам':()=>{const a=R1(0,360),w=R1(20,170),A=pol(3,a),B=pol(3,a+w),H=ft([0,0],A,B);return [d(A,H),d(H,B),d(H,B)**2,9-len(H)**2];},
  'вписанный угол, диаметр, касательная и хорда':()=>{const w=R1(20,170),A=pol(3,-90),B=pol(3,-90+w),C=pol(3,-90+w+R1(5,355-w)),T=[1,-3];return [ang(A,C,B),w/2,ang(A,[0,0],B),w,ang(B,A,T),w/2,ang(pol(3,0),pol(3,R1(5,175)),pol(3,180)),90];},
  'хорды и секущие':()=>{const c=t=>pol(3,t),q=[R1(0,60),R1(80,160),R1(180,250),R1(270,340)].map(c),E=meet(q[0],q[2],q[1],q[3]),h=R1(40,80),A=c(180-h/2),D=c(180+h/2),B=c(R1(5,30)),C=c(-R1(5,30)),M=meet(A,B,D,C),k=Math.sqrt(len(M)**2-9);return [d(q[0],E)*d(E,q[2]),d(q[1],E)*d(E,q[3]),d(M,A)*d(M,B),d(M,D)*d(M,C),k*k,d(M,A)*d(M,B)];},
  'вписанная и описанная окружности':()=>{const T=rT(),[a,b,c]=S3(T),I=inc(...T),r=toLine(I,T[0],T[1]),O=circ(...T),R=d(O,T[0]),p=(a+b+c)/2,S=area(T);need(Math.abs(d(O,T[1])-R)+Math.abs(d(O,T[2])-R)<1e-7&&Math.abs(toLine(I,T[1],T[2])-r)+Math.abs(toLine(I,T[0],T[2])-r)<1e-7,'центры');return [S,p*r,S,a*b*c/4/R,S,Math.sqrt(p*(p-a)*(p-b)*(p-c)),a/sinD(ang(T[1],T[0],T[2])),2*R,b/sinD(ang(T[0],T[1],T[2])),2*R,a*a,b*b+c*c-2*b*c*cosD(ang(T[1],T[0],T[2])),S,a*b*sinD(ang(T[0],T[2],T[1]))/2];},
  'прямоугольный треугольник: r и R':()=>{const a=R1(1,9),b=R1(1,9),T=[[0,0],[a,0],[0,b]],c=Math.hypot(a,b);return [toLine(inc(...T),T[0],T[1]),(a+b-c)/2,d(circ(...T),T[0]),c/2];},
  'вписанный и описанный четырёхугольник':()=>{const s=[R1(5,80),R1(95,170),R1(185,260),R1(275,350)].map(t=>pol(2,t)),x=[R1(1,5),R1(1,5),R1(1,5),R1(1,5)],q=TANQ(x),P=q.map((v,i)=>d(v,q[(i+1)%4])),r=toLine([0,0],q[0],q[1]);need(q.every((v,i)=>Math.abs(toLine([0,0],v,q[(i+1)%4])-r)<1e-6),'касание');return [ang(s[3],s[0],s[1])+ang(s[1],s[2],s[3]),180,P[0]+P[2],P[1]+P[3],area(q),r*(P[0]+P[2])];},
  'ортоцентр':()=>{const [A,B,C]=acute(),K=ft(A,B,C),L=ft(B,A,C),M=ft(C,A,B),H=meet(A,K,B,L);need(on(H,C,M),'третья высота');return [ang(M,H,L),180-ang(B,A,C)];},
  'параллелограмм: диагонали':()=>{const B=pol(R1(2,6),R1(20,160)),D=[R1(3,8),0],C=add(B,D);return [d([0,0],C)**2+d(B,D)**2,2*(len(B)**2+len(D)**2)];},
  'правильные многоугольники':()=>{const o=[];for(const [n,R,r] of [[3,1/Math.sqrt(3),Math.sqrt(3)/6],[4,1/Math.SQRT2,.5],[6,1,Math.sqrt(3)/2]]){const s=d(pol(1,0),pol(1,360/n));o.push(1/s,R,toLine([0,0],pol(1,0),pol(1,360/n))/s,r);}return o;},
  'луночки равны треугольнику':()=>{const a=R1(1,9),b=R1(1,9);return [(SEC(a/2,180)+SEC(b/2,180))*Math.PI+a*b/2-SEC(Math.hypot(a,b)/2,180)*Math.PI,a*b/2];},
  'векторы, прямая, окружность':()=>{const a=[R1(-5,5),R1(-5,5)],b=[R1(-5,5),R1(-5,5)],k=R1(-3,3),A=[R1(-5,5),0];return [dot(a,b),len(a)*len(b)*cosD(ang(a,[0,0],b)),dot(add(a,b),add(a,b)),dot(a,a)+2*dot(a,b)+dot(b,b),dot([k,-1],[1,k]),0,ang(a,[0,0],[-a[1],a[0]]),90];},
  'прямой угол: высота, биссектриса, медиана':()=>{const f=R1(5,44),A=[0,0],B=[7,0],C=pol(7*cosD(f),f),M=[3.5,0],H=[C[0],0],L=meet(C,add(C,add(mul(C,-1/len(C)),mul(sub(B,C),1/d(B,C)))),A,B);need(M[0]<L[0]&&L[0]<H[0],'порядок точек');return [d(C,M),3.5,ang(A,C,M),f,ang(H,C,B),f,ang(L,C,H),45-f,ang(M,C,H),90-2*f];},
  'углы между хордами и секущими':()=>{const p=R1(60,110),q=R1(20,50);return [CHK.pb_zArcs({t:'in',p,q}),(p+q)/2,CHK.pb_zArcs({t:'out',p,q}),(p-q)/2];},
  'удвоение медианы':()=>{const [A,B,C]=rT(),M=lerp(B,C,.5),D=lerp(A,M,2);return [d(B,D),d(A,C),d(C,D),d(A,B),area([A,B,C]),area([A,B,D])];},
  'высоты BE и CF':()=>{const [A,B,C]=acute(),E=ft(B,A,C),F=ft(C,A,B),O=lerp(B,C,.5),R=d(B,C)/2;return [d(O,E),R,d(O,F),R,ang(F,B,C)+ang(F,E,C),180,ang(A,E,F),ang(A,B,C),ang(A,F,E),ang(A,C,B),d(E,F)/d(B,C),cosD(ang(B,A,C)),d(A,E)/d(A,B),cosD(ang(B,A,C)),ang(F,B,E),ang(F,C,E)];},
  'Чева и Менелай':()=>{const [A,B,C]=rT(),K=lerp(A,B,R1(.1,.9)),M=lerp(B,C,R1(.1,.9)),O=meet(A,M,C,K),N=meet(B,O,A,C);return [d(A,K)/d(K,B)*d(B,M)/d(M,C)*d(C,N)/d(N,A),1,d(A,K)/d(K,B)*d(B,C)/d(C,M)*d(M,O)/d(O,A),1,area([K,B,M])/area([A,B,C]),d(B,K)/d(B,A)*d(B,M)/d(B,C),area([A,B,M])/area([A,M,C]),d(B,M)/d(M,C)];},
  'степень точки':()=>{for(;;){const [A,B,C]=acute(),K=lerp(A,B,R1(.3,.8)),t=d(A,K)*d(A,B)/d(A,C)**2;if(t<.15||t>.9)continue;const M=lerp(A,C,t),O=circ(B,C,K);return [d(O,M),d(O,B),ang(A,K,M),ang(A,C,B),d(K,M)/d(C,B),d(A,K)/d(A,C),d(A,M)/d(A,B),d(A,K)/d(A,C)];}},
  'касание двух окружностей':()=>{const R=R1(2,9),r=R1(.5,R),l=2*Math.sqrt(R*r),A=[0,0],B=[l,0],O=[0,R],P=[l,r],K=lerp(O,P,R/(R+r)),N=lerp(A,B,.5);return [d(O,P),R+r,d(K,P),r,ang(A,K,B),90,ang(N,K,O),90,d(N,K),l/2,K[1],2*R*r/(R+r),K[1],r+(R-r)*r/(R+r),K[0]/l,R/(R+r),d(A,K)**2,l*K[0]];},
  'биссектрисы трапеции':()=>{const q=BTR(R1(3,8),R1(3,8),R1(.15,.45)),M=meet(q.B,q.K,q.A,q.D),T=[q.A,q.B,q.C,q.D];return [d(q.A,q.D)+d(q.B,q.C),d(q.A,q.B),ang(q.A,q.K,q.B),90,d(q.A,M),d(q.A,q.B),d(q.B,q.K),d(q.K,M),d(q.B,q.C),d(q.D,M),d(q.C,q.K),d(q.K,q.D),area(T),area([q.A,q.B,M]),area(T),d(q.A,q.K)*d(q.B,q.K)];},
  'медиана и чевиана':()=>{const [A,B,C]=rT(),m=R1(1,4),n=R1(1,4),K=lerp(A,B,m/(m+n)),M=lerp(A,C,.5),O=meet(B,M,C,K);return [d(B,O)/d(O,M),2*n/m,area([K,B,O])/area([A,B,M]),n/(m+n)*2*n/(2*n+m)];}
};
let rules=0;for(const [n,f] of Object.entries(RULE)){rules++;for(let i=0;i<200;i++){try{const v=f();for(let j=0;j<v.length;j+=2)need(Math.abs(v[j]-v[j+1])<=1e-5*Math.max(1,Math.abs(v[j])),`пара ${j/2+1}: ${v[j]} и ${v[j+1]}`);}catch(e){fail('правило «'+n+'»',e.message);}}}

// ---------- уроки ----------
const mine=LESSONS.slice(before.S),used=new Set(),titles={};
LESSONS.forEach(l=>{titles[l.title]=(titles[l.title]||0)+1;});
Object.entries(titles).forEach(([t,n])=>{if(n>1)fail('название',`«${t}» — ${n} раза`);});
const okPic=(w,p)=>{if(p&&p[0]!=='<'&&!PICS[p])fail(w,'нет рисунка '+p);if(p&&/NaN|undefined/.test(p))fail(w,'NaN в рисунке');if(inside(p))fail(w,inside(p));};
const junk=(w,t)=>{const L=lang(t);if(L)fail(w,L);if(/Найдите|Докажите/.test(t)&&!/^(Задач|Задани|Как устроено задание)/.test(w))fail(w,'на «ты»: '+t);if(/undefined|NaN|\d\.\d/.test(t))fail(w,'мусор: '+t);if(/\p{Extended_Pictographic}/u.test(t))fail(w,'эмодзи: '+t);};
const opts=(w,x)=>{const o=x.options;if(!o||o.length<2||!o[x.correct])return fail(w,'нет вариантов');if(new Set(o.map(q=>q.t)).size!==o.length)fail(w,'повтор вариантов');o.forEach((q,i)=>{junk(w,q.t+(q.why||''));if(i!==x.correct&&!q.why)fail(w,'нет объяснения: '+q.t);});};
let cnt={theory:0,choice:0,tap:0,number:0,calc:0};
mine.forEach(l=>{
  if(l.quiz)return;
  l.steps.forEach((x,i)=>{const w=`${l.title} · ${i+1}`;okPic(w,x.pic);junk(w,[].concat(x.text||'',x.cond||'',x.hints||[],x.ok||'').join(' '));
    if(x.type==='choice'){cnt.choice++;opts(w,x);if(!x.ok)fail(w,'нет пояснения');}
    else if(x.type==='tap'){cnt.tap++;const T=new Set([...x.pic.matchAll(/data-tap="([^"]+)"/g)].map(m=>m[1]));
      if(!x.right.length||!x.ok)fail(w,'tap без ответа');x.right.concat(Object.keys(x.why)).forEach(id=>{if(!T.has(id))fail(w,`нет места «${id}»`);});
      T.forEach(id=>{if(!x.right.includes(id)&&!x.why[id]&&!x.no)fail(w,`нет ответа на «${id}»`);});x.right.forEach(id=>{if(x.why[id])fail(w,'верный ответ объяснён как ошибка');});}
    else if(x.type==='number'){
      if(x.calc){cnt.calc++;const list=P3G[x.calc]||[x.calc];list.forEach(k=>{if(!P3[k])fail(w,'нет вида '+k);used.add(k);});}
      else{cnt.number++;if(!x.pic)fail(w,'задача без рисунка');if(!isFinite(x.value)||!x.cond||!x.hints.length)fail(w,'число');const n=l.steps[i+1];if(!n||n.title!=='Решение')fail(w,'нет решения');
        // последнее число решения — ответ
        const t=n.text.join(' ').replace(/\u00a0/g,' '),a=CALC.ex(x.value),dec=String(Math.round(x.value*1000)/1000).replace('.',',').replace('-','−');if(!t.includes(a)&&!t.includes(dec))fail(w,'в решении нет ответа '+a);
        if(x.hints.some(h=>new RegExp('= '+a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\d,/√])').test(h)))fail(w,'подсказка выдаёт ответ');}}
    else if(x.type==='theory')cnt.theory++;else fail(w,'шаг '+x.type);
  });
});
// урок без таблицы sin, cos, tg: в нём нет тригонометрии — ни в тексте, ни в задачах
mine.filter(l=>l.noTrig).forEach(l=>l.steps.forEach((x,i)=>{let t=[].concat(x.text||'',x.cond||'',x.hints||[],x.ok||'').join(' ');if(x.calc)for(const k of P3G[x.calc]||[x.calc])for(let j=0;j<30;j++){const r=CALC.make(k);t+=r.q+r.sol.join(' ')+r.hints.join(' ');}
  if(/(?<![a-z])(sin|cos|tg)(?![a-z])/.test(t))fail(l.title,'noTrig, но есть тригонометрия, шаг '+(i+1));}));
// пример не повторяется следом в задачах; в теме «Задание 1 ЕГЭ» ответы годятся для бланка
{const nm=s=>(s.replace(/\u00a0/g,' ').match(/(?<![₀-₉A-Za-z])\d+(,\d+)?(√\d+)?/g)||[]).sort().join(' ');mine.forEach(l=>{const E=l.steps.filter(x=>x.type==='number'&&!x.calc),K=new Set(l.steps.filter(x=>x.calc).flatMap(x=>P3G[x.calc]||[x.calc])),z=LEVELS[l.level].title==='Задание 1 ЕГЭ';for(const k of K)for(let j=0;j<120;j++){const r=P3[k](Math.random);if(E.some(e=>Math.abs(e.value-r.value)<1e-9&&nm(e.cond)===nm(r.q))){fail(l.title,'задача повторяет пример: '+r.q);break;}if(z&&Math.abs(r.value*1000-Math.round(r.value*1000))>1e-9){fail(l.title,k+': не для бланка '+r.value);break;}}});}
kinds.forEach(k=>{if(!/pb_eg_/.test(k)&&!used.has(k))fail(k,'вид нигде не используется');});
for(let i=before.L;i<LEVELS.length;i++){const q=QUIZ[i];okPic('тема',LEVELS[i].pic);if(!q||q.length<14)fail(LEVELS[i].title,'вопросов теста '+(q||[]).length);q.forEach((x,j)=>{const w=`${LEVELS[i].title}: вопрос ${j+1}`;opts(w,x);okPic(w,x.pic);junk(w,x.text);});if(new Set(q.map(x=>x.text)).size!==q.length)fail(LEVELS[i].title,'повтор вопроса');}
console.log(`Тем ${LEVELS.length-before.L}, уроков ${mine.length}, видов задач ${kinds.length} по ${NN}; примеров ${Object.keys(EX).length}, правил ${rules} по 200 случайных фигур; шаги: ${JSON.stringify(cnt)}`);
if(fails){console.log('Ошибок:',fails);process.exit(1);}
console.log('Всё сходится.');
