// Подготовка к ОГЭ (js/plan3.js): числа условия и ответ каждой задачи измеряются заново — по координатам чертежа.
// Запуск: node tests/plan3.test.js
const {PLAN:PL}=require('../js/plan.js');
// запоминаем точки каждого чертежа
let LAST=null;const fig0=PL.FIG;PL.FIG=(P,items,o)=>{LAST={P,o:o||{}};return fig0(P,items,o);};
const first=PL.LEVELS.length,firstL=PL.LESSONS.length;
require('../js/plan3.js');
const {CALC}=require('../js/calc.js');
let fails=0;const fail=(...m)=>{if(fails++<15)console.log('  ✗',...m);};
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e*Math.max(1,Math.abs(b));
const N=300;
// ---- измерения ----
const d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const ang=(a,b,c)=>{const u=[a[0]-b[0],a[1]-b[1]],v=[c[0]-b[0],c[1]-b[1]];return Math.abs(Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]))*180/Math.PI;};
const S=(...p)=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0];},0))/2;
const toLine=(p,a,b)=>2*S(p,a,b)/d(a,b),mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const sin=x=>Math.sin(x*Math.PI/180),cos=x=>Math.cos(x*Math.PI/180);
const nums=q=>[...q.matchAll(/(\d+(?:,\d+)?)?√(\d+)|(\d+(?:,\d+)?)(?:\/(\d+))?/g)].map(m=>m[2]?(m[1]?+m[1].replace(',','.'):1)*Math.sqrt(+m[2]):+m[3].replace(',','.')/(m[4]?+m[4]:1));
const par=(a,b,c,e)=>Math.abs((b[0]-a[0])*(e[1]-c[1])-(b[1]-a[1])*(e[0]-c[0]))<1e-6*d(a,b)*d(c,e);
const onC=(P,t,r=d(P.O,P[t[0]]))=>[...t].every(x=>near(d(P.O,P[x]),r));
const tg=(P,o,ss)=>ss.every(x=>near(toLine(P.O,P[x[0]],P[x[1]]),o.circ[0][1],1e-5));
const convex=(...p)=>{const s=p.map((a,i)=>{const b=p[(i+1)%p.length],c=p[(i+2)%p.length];return Math.sign((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]));});return s.every(x=>x===s[0]&&x!==0);};
const PGR=P=>convex(P.A,P.B,P.C,P.D)&&par(P.A,P.B,P.C,P.D)&&par(P.B,P.C,P.A,P.D),TRP=P=>convex(P.A,P.B,P.C,P.D)&&par(P.B,P.C,P.A,P.D)&&!par(P.A,P.B,P.C,P.D);
const MN=P=>near(d(P.M,mid(P.A,P.B))+1,1)&&near(d(P.N,mid(P.C,P.D))+1,1);
const NOD=(P,t)=>[...t].every(x=>P[x].every((v,i)=>Number.isInteger(v)&&v>=0&&v<=(i?6:11)));
// вид → (числа условия, точки, условие, запись чертежа) → {g:[[измерено, дано],…], a: ответ по чертежу, ok: прочие условия}
const M={
 '15sum':(n,{A,B,C})=>({g:[[ang(B,A,C),n[0]],[ang(A,B,C),n[1]]],a:ang(A,C,B)}),
 '15ext':(n,{A,B,C,D})=>({g:[[ang(B,A,C),n[0]],[ang(B,C,D),n[1]]],a:ang(A,B,C),ok:par(A,C,C,D)}),
 '15iso':(n,{A,B,C})=>({g:[[ang(A,C,B),n[0]],[d(A,C),d(B,C)]],a:ang(B,A,C)}),
 '15isoE':(n,{A,B,C,D})=>({g:[[ang(C,B,D),n[0]],[d(A,C),d(B,C)]],a:ang(A,C,B)}),
 '15med':(n,{A,B,C,M})=>({g:[[d(A,C),n[0]],[d(B,M),n[1]],[d(A,M),d(M,C)]],a:d(A,M)}),
 '15bis':(n,{A,B,C,D})=>({g:[[ang(B,A,C),n[0]],[ang(B,A,D),ang(D,A,C)]],a:ang(B,A,D),ok:par(B,D,D,C)}),
 '15bisL':(n,{A,B,C,L})=>({g:[[ang(A,L,C),n[0]],[ang(A,B,C),n[1]],[ang(B,A,L),ang(L,A,C)]],a:ang(A,C,B),ok:par(B,L,L,C)}),
 '15medH':(n,{A,B,C,K})=>({g:[[ang(A,C,B),n[0]],[d(A,C),n[1]],[d(B,C),n[2]],[d(A,K),d(K,B)]],a:d(C,K)}),
 '15medAlt':(n,{A,B,C,M,H})=>({g:[[d(A,C),n[0]],[d(B,C),d(B,M)],[d(A,M),d(M,C)],[ang(B,H,C),90]],a:d(A,H)}),
 '15hyp':(n,{A,B,C})=>({g:[[ang(A,C,B),n[0]],[d(A,C),n[1]],[d(B,C),n[2]]],a:d(A,B)}),
 '15leg':(n,{A,B,C})=>({g:[[ang(A,C,B),n[0]],[d(A,C),n[1]],[d(A,B),n[2]]],a:d(B,C)}),
 '15isoAlt':(n,{A,B,C,H})=>({g:[[d(A,B),n[0]],[d(B,C),n[0]],[d(A,C),n[1]],[ang(B,H,C),90]],a:d(B,H)}),
 '15eq':(n,{A,B,C,H})=>({g:[[d(A,B),n[0]],[d(B,C),n[0]],[d(A,C),n[0]]],a:d(B,H),ok:near(ang(B,H,C),90)}),
 '15eqB':(n,{A,B,C,H})=>({g:[[d(B,H),n[0]],[d(A,B),d(A,C)],[d(B,C),d(A,C)]],a:d(A,B),ok:near(ang(B,H,C),90)}),
 '15sin':(n,{A,B,C})=>({g:[[ang(A,C,B),90],[sin(ang(A,B,C)),n[1]],[d(A,B),n[2]]],a:d(A,C)}),
 '15cos':(n,{A,B,C})=>({g:[[ang(A,C,B),90],[cos(ang(A,B,C)),n[1]],[d(A,B),n[2]]],a:d(B,C)}),
 '15tan':(n,{A,B,C})=>({g:[[ang(A,C,B),90],[sin(ang(A,B,C))/cos(ang(A,B,C)),n[1]],[d(B,C),n[2]]],a:d(A,C)}),
 '15tgV':(n,{A,B,C})=>({g:[[ang(A,C,B),90],[d(A,C),n[1]],[d(B,C),n[2]]],a:sin(ang(A,B,C))/cos(ang(A,B,C))}),
 '15sinV':(n,{A,B,C})=>({g:[[ang(A,C,B),90],[d(A,C),n[1]],[d(A,B),n[2]]],a:sin(ang(A,B,C))}),
 '15arH':(n,{A,B,C,H})=>({g:[[d(A,C),n[0]],[d(B,H),n[1]],[ang(B,H,C),90]],a:S(A,B,C)}),
 '15arR':(n,{A,B,C})=>({g:[[ang(A,C,B),90],[d(A,C),n[1]],[d(A,B),n[2]]],a:S(A,B,C)}),
 '15arS':(n,{A,B,C})=>({g:[[d(A,B),n[0]],[d(A,C),n[1]],[sin(ang(B,A,C)),n[2]]],a:S(A,B,C)}),
 '15mid':(n,{A,B,C,M,N})=>({g:[[d(A,B),n[0]],[d(B,C),n[1]],[d(A,C),n[2]],[d(A,M),d(M,B)],[d(B,N),d(N,C)]],a:d(M,N)}),
 '15midAr':(n,{A,B,C,M,N},q)=>({g:[[d(A,M),d(M,B)],[d(B,N),d(N,C)]],a:n[0]*(q.includes('трапеции')?S(A,M,N,C):S(M,B,N))/S(A,B,C),ok:par(M,N,A,C)}),
 '15sinT':(n,{A,B,C})=>({g:[[ang(B,A,C),n[0]],[ang(A,B,C),n[1]],[d(B,C),n[2]]],a:d(A,C)}),
 '15cosT':(n,{A,B,C})=>({g:[[d(A,C),n[0]],[d(B,C),n[1]],[ang(A,C,B),n[2]]],a:d(A,B)}),
 '15cosV':(n,{A,B,C})=>({g:[[d(A,B),n[0]],[d(B,C),n[1]],[d(A,C),n[2]]],a:cos(ang(A,B,C))}),
// окружность: O и радиус r из чертежа, onC — точка на окружности
 '16cen':(n,P,q)=>({g:[[q.startsWith('Точки')&&q.includes('Центральный')?ang(P.A,P.O,P.B):ang(P.A,P.C,P.B),n[0]]],a:q.includes('Найди центральный')?ang(P.A,P.O,P.B):ang(P.A,P.C,P.B),ok:onC(P,'ABC')}),
 '16dd':(n,P)=>({g:[[ang(P.A,P.C,P.B),n[0]]],a:ang(P.A,P.O,P.D),ok:onC(P,'ABCD')&&near(ang(P.A,P.O,P.C),180)&&near(ang(P.B,P.O,P.D),180)}),
 '16dia':(n,P)=>({g:[[ang(P.N,P.B,P.A),n[0]]],a:ang(P.N,P.M,P.B),ok:onC(P,'ABMN')&&P.N[1]*P.M[1]<0&&near(ang(P.A,P.O,P.B),180)}),
 '16tan':(n,P)=>({g:[[ang(P.A,P.P,P.B),n[0]],[ang(P.O,P.A,P.P),90],[ang(P.O,P.B,P.P),90]],a:ang(P.A,P.B,P.O),ok:onC(P,'AB')}),
 '16tanL':(n,P,q)=>q.includes('Найди радиус')?{g:[[d(P.A,P.O),n[0]],[d(P.A,P.B),n[1]],[ang(P.O,P.B,P.A),90]],a:d(P.O,P.B),ok:onC(P,'B')}:{g:[[d(P.O,P.B),n[0]],[d(P.A,P.O),n[1]],[ang(P.O,P.B,P.A),90]],a:d(P.A,P.B),ok:onC(P,'B')},
 '16tanK':(n,P)=>({g:[[ang(P.B,P.K,P.M),n[0]],[ang(P.O,P.K,P.A),90]],a:ang(P.O,P.M,P.K),ok:onC(P,'KM')}),
 '16half':(n,P)=>({g:[[d(P.O,P.A),n[0]],[d(P.B,P.C),n[1]]],a:d(P.A,P.C),ok:onC(P,'ABC')&&near(ang(P.A,P.O,P.B),180)}),
 '16Rs':(n,P)=>({g:[[d(P.A,P.B),n[0]],[ang(P.A,P.C,P.B),n[1]]],a:d(P.O,P.A),ok:onC(P,'ABC')}),
 '16Req':(n,P,q)=>({g:[[q.startsWith('Радиус')?d(P.O,P.A):d(P.A,P.C),n[0]],[d(P.A,P.B),d(P.A,P.C)],[d(P.B,P.C),d(P.A,P.C)]],a:q.startsWith('Радиус')?d(P.A,P.C):d(P.O,P.A),ok:onC(P,'ABC')}),
 '16sqR':(n,P,q)=>({g:[[q.startsWith('Радиус')?d(P.O,P.A):d(P.A,P.D),n[0]],[ang(P.A,P.B,P.C),90],[d(P.A,P.B),d(P.B,P.C)]],a:q.startsWith('Радиус')?d(P.A,P.D):d(P.O,P.A),ok:onC(P,'ABCD')}),
 '16req':(n,P,q,o)=>({g:[[q.startsWith('Радиус')?o.circ[0][1]:d(P.A,P.C),n[0]],[d(P.A,P.B),d(P.A,P.C)],[d(P.B,P.C),d(P.A,P.C)]],a:q.startsWith('Радиус')?d(P.A,P.C):o.circ[0][1],ok:tg(P,o,['AB','BC','AC'])}),
 '16sq':(n,P,q,o)=>({g:[[d(P.A,P.D),n[0]],[ang(P.A,P.B,P.C),90],[d(P.A,P.B),d(P.B,P.C)]],a:o.circ[0][1],ok:tg(P,o,['AB','BC','CD','AD'])}),
 '16spr':(n,P,q,o)=>({g:[[d(P.A,P.B)+d(P.B,P.C)+d(P.A,P.C),n[0]],[o.circ[0][1],n[1]]],a:S(P.A,P.B,P.C),ok:tg(P,o,['AB','BC','AC'])}),
 '16q':(n,P)=>({g:[[ang(P.B,P.A,P.D),n[0]]],a:ang(P.B,P.C,P.D),ok:onC(P,'ABCD')&&convex(P.A,P.B,P.C,P.D)}),
 '16qd':(n,P)=>({g:[[ang(P.A,P.B,P.C),n[0]],[ang(P.C,P.A,P.D),n[1]]],a:ang(P.A,P.B,P.D),ok:onC(P,'ABCD')&&convex(P.A,P.B,P.C,P.D)}),
 '16des':(n,P,q,o)=>({g:[[d(P.A,P.B),n[0]],[d(P.B,P.C),n[1]],[d(P.C,P.D),n[2]]],a:d(P.A,P.D),ok:tg(P,o,['AB','BC','CD','AD'])&&convex(P.A,P.B,P.C,P.D)}),
 '16trh':(n,P,q,o)=>({g:[[o.circ[0][1],n[0]]],a:toLine(P.B,P.A,P.D),ok:tg(P,o,['AB','BC','CD','AD'])&&par(P.B,P.C,P.A,P.D)}),
 '16chD':(n,P)=>({g:[[d(P.A,P.B),n[0]],[toLine(P.O,P.A,P.B),n[1]]],a:2*d(P.O,P.A),ok:onC(P,'AB')}),
 '16chX':(n,P)=>({g:[[d(P.A,P.M),n[0]],[d(P.M,P.B),n[1]],[d(P.C,P.M),n[2]]],a:d(P.M,P.D),ok:onC(P,'ABCD')&&near(ang(P.A,P.M,P.B),180)&&near(ang(P.C,P.M,P.D),180)}),
 '16sec':(n,P)=>({g:[[d(P.A,P.B),n[0]],[d(P.B,P.C),n[1]],[ang(P.O,P.K,P.A),90]],a:d(P.A,P.K),ok:onC(P,'BCK')&&near(ang(P.A,P.B,P.C),180)}),
// четырёхугольники
 '17par':(n,P,q)=>({g:[[q.includes('угол A равен')?ang(P.B,P.A,P.D):ang(P.A,P.B,P.C),n[0]]],a:q.includes('угол A равен')?ang(P.A,P.B,P.C):ang(P.B,P.A,P.D),ok:PGR(P)}),
 '17parD':(n,P)=>({g:[[ang(P.B,P.A,P.C),n[0]],[ang(P.C,P.A,P.D),n[1]]],a:Math.max(ang(P.B,P.A,P.D),ang(P.A,P.B,P.C)),ok:PGR(P)}),
 '17parB':(n,P)=>({g:[[ang(P.B,P.K,P.A),n[0]],[ang(P.B,P.A,P.K),ang(P.K,P.A,P.D)]],a:Math.min(ang(P.B,P.A,P.D),ang(P.A,P.B,P.C)),ok:PGR(P)&&near(ang(P.B,P.K,P.C),180)}),
 '17rhA':(n,P)=>({g:[[ang(P.A,P.B,P.C),n[0]]],a:ang(P.A,P.C,P.D),ok:PGR(P)&&near(d(P.A,P.B),d(P.B,P.C))}),
 '17recA':(n,P)=>({g:[[ang(P.A,P.B,P.O),n[0]],[ang(P.B,P.A,P.D),90]],a:ang(P.A,P.O,P.D),ok:PGR(P)&&near(ang(P.A,P.O,P.C),180)&&near(ang(P.B,P.O,P.D),180)}),
 '17rhS':(n,P)=>({g:[[d(P.B,P.D),n[0]],[d(P.A,P.C),n[1]]],a:d(P.C,P.D),ok:PGR(P)&&near(d(P.A,P.B),d(P.B,P.C))}),
 '17recS':(n,P)=>({g:[[d(P.A,P.B),n[0]],[d(P.A,P.C),n[1]],[ang(P.B,P.A,P.D),90]],a:S(P.A,P.B,P.C,P.D),ok:PGR(P)}),
 '17trA':(n,P)=>({g:[[ang(P.B,P.A,P.D)+ang(P.A,P.D,P.C),n[0]]],a:ang(P.A,P.B,P.C),ok:TRP(P)&&near(d(P.A,P.B),d(P.C,P.D))&&n[0]!==180}),
 '17trD':(n,P)=>({g:[[ang(P.B,P.D,P.A),n[0]],[ang(P.B,P.D,P.C),n[1]],[d(P.A,P.B),d(P.C,P.D)]],a:ang(P.A,P.B,P.D),ok:TRP(P)}),
 '17mid':(n,P,q)=>q.startsWith('Средняя')?{g:[[d(P.M,P.N),n[0]],[d(P.B,P.C),n[1]]],a:d(P.A,P.D),ok:TRP(P)&&MN(P)}:{g:[[d(P.B,P.C),n[0]],[d(P.A,P.D),n[1]]],a:d(P.M,P.N),ok:TRP(P)&&MN(P)},
 '17midD':(n,P)=>({g:[[d(P.B,P.C),n[0]],[d(P.A,P.D),n[1]]],a:Math.max(d(P.M,P.K),d(P.K,P.N)),ok:TRP(P)&&MN(P)&&near(S(P.A,P.K,P.C)+1,1)&&near(S(P.M,P.K,P.N)+1,1)}),
 '17trH':(n,P)=>({g:[[d(P.A,P.H),n[0]],[d(P.H,P.D),n[1]],[ang(P.C,P.H,P.A),90],[d(P.A,P.B),d(P.C,P.D)]],a:d(P.B,P.C),ok:TRP(P)}),
 '17d45':(n,P)=>({g:[[ang(P.C,P.A,P.D),n[0]],[d(P.B,P.C),n[1]],[d(P.A,P.D),n[2]],[d(P.A,P.B),d(P.C,P.D)]],a:toLine(P.C,P.A,P.D),ok:TRP(P)}),
 '17arP':(n,P)=>({g:[[d(P.A,P.D),n[0]],[d(P.B,P.H),n[1]],[ang(P.B,P.H,P.D),90]],a:S(P.A,P.B,P.C,P.D),ok:PGR(P)}),
 '17arPs':(n,P)=>({g:[[d(P.A,P.B),n[0]],[d(P.A,P.D),n[1]],[sin(ang(P.B,P.A,P.D)),n[2]]],a:S(P.A,P.B,P.C,P.D),ok:PGR(P)}),
 '17arRh':(n,P)=>({g:[[d(P.B,P.D),n[0]],[d(P.A,P.C),n[1]]],a:S(P.A,P.B,P.C,P.D),ok:PGR(P)&&near(d(P.A,P.B),d(P.B,P.C))}),
 '17rhP':(n,P)=>({g:[[d(P.A,P.D),n[0]],[d(P.A,P.B),n[0]],[toLine(P.O,P.A,P.D),n[1]]],a:S(P.A,P.B,P.C,P.D),ok:PGR(P)&&near(ang(P.A,P.O,P.C),180)&&near(ang(P.B,P.O,P.D),180)}),
 '17arE':(n,P)=>({g:[[d(P.A,P.E),d(P.E,P.B)]],a:n[0]*S(P.A,P.E,P.C,P.D)/S(P.A,P.B,P.C,P.D),ok:PGR(P)}),
 '17arT':(n,P)=>({g:[[d(P.B,P.C),n[0]],[d(P.A,P.D),n[1]],[toLine(P.B,P.A,P.D),n[2]]],a:S(P.A,P.B,P.C,P.D),ok:TRP(P)}),
 '17arTi':(n,P)=>({g:[[d(P.B,P.C),n[0]],[d(P.A,P.D),n[1]],[d(P.A,P.B),n[2]],[d(P.C,P.D),n[2]]],a:S(P.A,P.B,P.C,P.D),ok:TRP(P)}),
 '17arTs':(n,P)=>({g:[[d(P.A,P.D),n[0]],[d(P.B,P.C),n[1]],[d(P.A,P.B),n[2]],[ang(P.B,P.A,P.D),n[3]]],a:S(P.A,P.B,P.C,P.D),ok:TRP(P)}),
// клетка: чертёж и есть условие; все вершины — в узлах и в поле рисунка
 '18leg':(n,P,q)=>({g:[[ang(P.A,P.C,P.B),90]],a:Math[q.includes('большего')?'max':'min'](d(P.A,P.C),d(P.B,P.C)),ok:NOD(P,'ABC')}),
 '18hyp':(n,P)=>({g:[],a:d(P.A,P.B),ok:NOD(P,'AB')}),
 '18mid':(n,P)=>({g:[],a:d(mid(P.A,P.B),mid(P.B,P.C)),ok:NOD(P,'ABC')&&P.A[1]===P.C[1]}),
 '18midT':(n,P)=>({g:[],a:d(mid(P.A,P.B),mid(P.C,P.D)),ok:NOD(P,'ABCD')&&TRP(P)}),
 '18dist':(n,P)=>({g:[],a:toLine(P.A,P.B,P.C),ok:NOD(P,'ABC')}),
 '18distM':(n,P)=>({g:[],a:d(P.A,mid(P.B,P.C)),ok:NOD(P,'ABCM')}),
 '18arT':(n,P)=>({g:[],a:S(P.A,P.B,P.C),ok:NOD(P,'ABC')}),
 '18arP':(n,P)=>({g:[],a:S(P.A,P.B,P.C,P.D),ok:NOD(P,'ABCD')&&PGR(P)}),
 '18arTr':(n,P)=>({g:[],a:S(P.A,P.B,P.C,P.D),ok:NOD(P,'ABCD')&&TRP(P)}),
 '18arRh':(n,P)=>({g:[],a:S(P.A,P.B,P.C,P.D),ok:NOD(P,'ABCD')&&PGR(P)&&near(d(P.A,P.B),d(P.B,P.C))}),
 '18arX':(n,P)=>({g:[],a:S(P.A,P.B,P.C),ok:NOD(P,'ABC')}),
 '18tg':(n,P)=>({g:[],a:Math.tan(ang(P.A,P.O,P.B)*Math.PI/180),ok:NOD(P,'OB')&&ang(P.A,P.O,P.B)<89}),
 '18tgO':(n,P)=>({g:[[ang(P.O,P.A,P.B),90]],a:Math.tan(ang(P.A,P.O,P.B)*Math.PI/180),ok:NOD(P,'OAB')}),
 '18ins':(n,P,q,o)=>({g:[],a:ang(P.A,P.C,P.B),ok:onC(P,'ABC')&&NOD(P,'O')&&d(P.A,P.C)>1&&d(P.B,P.C)>1&&[P.A,P.B].every(p=>{const x=Math.abs(p[0]-P.O[0]),y=Math.abs(p[1]-P.O[1]);return x<1e-9||y<1e-9||near(x,y);})}),
 '18cir':(n,P,q,o)=>({g:[[o.circ[0][1],d(P.A,P.M)],[o.circ[1][1],d(P.B,P.N)]],a:(o.circ[1][1]/o.circ[0][1])**2,ok:NOD(P,'ABMN')&&d(P.A,P.B)>o.circ[0][1]+o.circ[1][1]&&o.circ.every(([c,r])=>P[c][1]-r>=0&&P[c][1]+r<=6&&P[c][0]-r>=0&&P[c][0]+r<=11)}),
//KINDS
};
const kinds=Object.keys(PL.P3).filter(k=>k.startsWith('pc_')).map(k=>k.slice(3));
const part1=k=>/^1[5-8]/.test(k);
let cnt=0;
for(const k of kinds){
  if(M[k]===null)continue;
  if(!M[k]){fail('нет проверки вида',k);continue;}
  const seen=new Set();
  for(let i=0;i<N;i++){
    LAST=null;const r=PL.P3['pc_'+k](Math.random);cnt++;seen.add(r.q+r.pic);
    if(!LAST){fail(k,'нет чертежа');break;}
    const P=LAST.P;let m;try{m=M[k](nums(r.q),P,r.q,LAST.o);}catch(e){fail(k,e.message,r.q);break;}
    for(const p of Object.values(P))if(!p.every(Number.isFinite)){fail(k,'фигуры не существует',r.q);break;}
    m.g.forEach(([x,y],j)=>{if(!near(x,y,1e-5))fail(k,'дано №'+(j+1)+' на чертеже '+x+', в условии '+y,r.q);});
    if(m.ok===false)fail(k,'нарушено условие',r.q);
    if(!near(m.a,r.value,1e-5))fail(k,'ответ '+r.value+', измерено '+m.a,r.q);
    if(!(r.value>0))fail(k,'ответ не положителен',r.q);
    if(part1(k)&&!near(r.value*1000,Math.round(r.value*1000),1e-9))fail(k,'ответ не конечная дробь',r.value,r.q);
    // последняя строка решения кончается ответом, подсказки ответа не выдают
    const last=r.sol[r.sol.length-1].replace(/[°.]+$/,'');if(last.split(/[= ]/).pop()!==r.ans)fail(k,'решение не приводит к ответу',r.ans,'|',last);
    for(const h of r.hints)if(!h.startsWith('Помни')&&h.replace(/\.$/,'').split('= ').pop()===r.ans)fail(k,'подсказка выдаёт ответ',h);
    if(r.sol.some(x=>/NaN|undefined|Infinity|\d\.\d/.test(x))||/\d\.\d/.test(r.q+r.hints)||/NaN|undefined/.test(r.q+r.pic)||/>[^<]*\d\.\d+[^<]*</.test(r.pic))fail(k,'мусор в тексте',r.q);
  }
  if(seen.size<6)fail(k,'мало разных задач',seen.size);
}
console.log(`Задачи: ${kinds.length} видов, ${cnt} наборов измерено по чертежам`);
//EXTRA
// ---- уроки и вопросы ----
let st=0;const L=PL.LESSONS.slice(firstL);
const okQ=(w,o,c)=>{if(!(c>=0&&c<o.length)||o.length<2)fail(w,'нет верного ответа');if(new Set(o.map(x=>x.t)).size!==o.length)fail(w,'повтор варианта');o.forEach((x,i)=>{if(i!==c&&!x.why)fail(w,'нет объяснения к «'+x.t+'»');});
  const m=Math.max(...o.filter((_,i)=>i!==c).map(x=>x.t.length));if(o[c].t.length>30&&o[c].t.length>1.7*m)fail(w,'верный вариант выдаёт длина: '+o[c].t);};
const okP=(w,p)=>{if(p&&p[0]!=='<'&&!PL.PICS[p])fail(w,'нет рисунка '+p);if(p&&/NaN|undefined/.test(p))fail(w,'мусор в рисунке');};
for(const l of L){
  if(l.quiz){if(PL.QUIZ[l.level].length<14)fail(l.title,'мало вопросов');continue;}
  if(!l.steps.length||!l.outro||!l.intro.length)fail(l.title,'пустой урок');
  l.steps.forEach((x,i)=>{const w=l.title+' / шаг '+(i+1);st++;okP(w,x.pic);
    if(x.type==='choice')okQ(w,x.options,x.correct);
    else if(x.type==='tap'){const ids=new Set([...x.pic.matchAll(/data-tap="([^"]+)"/g)].map(m=>m[1]));
      for(const r of [...x.right,...Object.keys(x.why)])if(!ids.has(r))fail(w,'нет места '+r);
      for(const r of ids)if(!x.right.includes(r)&&!x.why[r]&&!x.no)fail(w,'нет объяснения для '+r);
      for(const r of x.right)if(x.why[r])fail(w,'верное место объяснено как ошибка: '+r);if(ids.size<=x.right.length)fail(w,'все места верные');}
    else if(x.type==='number'){if(x.calc){for(const c of [].concat(x.calc))for(let t=0;t<5;t++){const g=CALC.make(c);if(!g||(!g.options&&(!g.hints.length||!g.sol.length)))fail(w,'генератор '+c);if(g.options)okQ(w,g.options,g.correct);}}
      else{if(!isFinite(x.value)||!x.cond||!x.hints.length)fail(w,'плохой пример');}}
    else if(x.type!=='theory'||!x.text.length)fail(w,'непонятный шаг '+x.type);
    if(x.type==='theory'&&x.text.length>6)fail(w,'длинный слайд');
  });
}
for(let v=first;v<PL.LEVELS.length;v++){PL.QUIZ[v].forEach((q,i)=>{const w=PL.LEVELS[v].title+' / вопрос '+(i+1);okP(w,q.pic);okQ(w,q.options,q.correct);});if(PL.LEVELS[v].course!=='oge')fail(PL.LEVELS[v].title,'не тот курс');}
{const t=PL.LESSONS.map(l=>l.title);for(const x of new Set(t.filter((v,i)=>t.indexOf(v)!==i)))fail('название повторяется',x);}
console.log(`Темы: ${PL.LEVELS.length-first}, уроки: ${L.filter(l=>!l.quiz).length}, шагов: ${st}, вопросов в тестах: ${PL.LEVELS.slice(first).reduce((s,_,i)=>s+PL.QUIZ[first+i].length,0)}`);
console.log(fails?`\nОшибок: ${fails}`:'\nВсё в порядке');process.exit(fails?1:0);
