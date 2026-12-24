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
  pb_quadOut:c=>c.t==='side'?c.a+c.c-c.b:c.t==='per'?2*(c.a+c.c):c.P*c.r/2,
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
for(const k of kinds){
  const f=CHK[k];if(!f){fail(k,'нет проверки');continue;}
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
      if(TEXT[k])need(TEXT[k](r.q,r.chk),'уравнение в тексте не то: '+r.q);
      need(!/\d\.\d/.test(r.q+r.sol.join(' ')+(r.pic||'').replace(/<[^>]*>/g,' ')),'точка вместо запятой: '+r.q+r.sol.join(' '));
      if(r.pic){need(r.pic[0]==='<'||PICS[r.pic],'нет рисунка');need(!/NaN|undefined/.test(r.pic),'рисунок с NaN');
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

// ---------- уроки ----------
const mine=LESSONS.slice(before.S),used=new Set(),titles={};
LESSONS.forEach(l=>{titles[l.title]=(titles[l.title]||0)+1;});
Object.entries(titles).forEach(([t,n])=>{if(n>1)fail('название',`«${t}» — ${n} раза`);});
const okPic=(w,p)=>{if(p&&p[0]!=='<'&&!PICS[p])fail(w,'нет рисунка '+p);if(p&&/NaN|undefined/.test(p))fail(w,'NaN в рисунке');};
const junk=(w,t)=>{if(/undefined|NaN|\d\.\d/.test(t))fail(w,'мусор: '+t);if(/\p{Extended_Pictographic}/u.test(t))fail(w,'эмодзи: '+t);};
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
      else{cnt.number++;if(!isFinite(x.value)||!x.cond||!x.hints.length)fail(w,'число');const n=l.steps[i+1];if(!n||n.title!=='Решение')fail(w,'нет решения');
        // последнее число решения — ответ
        const t=n.text.join(' ').replace(/\u00a0/g,' '),a=CALC.ex(x.value),dec=String(Math.round(x.value*1000)/1000).replace('.',',').replace('-','−');if(!t.includes(a)&&!t.includes(dec))fail(w,'в решении нет ответа '+a);
        if(x.hints.some(h=>new RegExp('= '+a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\d,/√])').test(h)))fail(w,'подсказка выдаёт ответ');}}
    else if(x.type==='theory')cnt.theory++;else fail(w,'шаг '+x.type);
  });
});
kinds.forEach(k=>{if(!used.has(k))fail(k,'вид нигде не используется');});
for(let i=before.L;i<LEVELS.length;i++){const q=QUIZ[i];okPic('тема',LEVELS[i].pic);if(!q||q.length<14)fail(LEVELS[i].title,'вопросов теста '+(q||[]).length);q.forEach((x,j)=>{const w=`${LEVELS[i].title}: вопрос ${j+1}`;opts(w,x);okPic(w,x.pic);junk(w,x.text);});if(new Set(q.map(x=>x.text)).size!==q.length)fail(LEVELS[i].title,'повтор вопроса');}
console.log(`Тем ${LEVELS.length-before.L}, уроков ${mine.length}, видов задач ${kinds.length} по ${NN}; шаги: ${JSON.stringify(cnt)}`);
if(fails){console.log('Ошибок:',fails);process.exit(1);}
console.log('Всё сходится.');
