// Подготовка к ОГЭ (js/plan3.js): числа условия и ответ каждой задачи измеряются заново — по координатам чертежа.
// Запуск: node tests/plan3.test.js
const {PLAN:PL}=require('../js/plan.js');
// запоминаем точки каждого чертежа
let LAST=null;const SVG=new Map(),fig0=PL.FIG;PL.FIG=(P,items,o)=>{LAST={P,o:o||{}};const s=fig0(P,items,o);SVG.set(s,(SVG.get(s)||[]).slice(0,40).concat(LAST));/* подобные фигуры без подписей рисуются одинаково */return s;};
for(const f of ['plan1','plan2'])require('../js/'+f+'.js');// названия уроков не повторяются и с планиметрией
const first=PL.LEVELS.length,firstL=PL.LESSONS.length;
require('../js/plan3.js');
const {CALC}=require('../js/calc.js');
let fails=0;const fail=(...m)=>{if(fails++<40)console.log('  ✗',...m);};
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e*Math.max(1,Math.abs(b));
const N=300;
const okQ=(w,o,c)=>{if(!(c>=0&&c<o.length)||o.length<2)fail(w,'нет верного ответа');if(new Set(o.map(x=>x.t)).size!==o.length)fail(w,'повтор варианта');o.forEach((x,i)=>{if(i!==c&&!x.why)fail(w,'нет объяснения к «'+x.t+'»');});
  const m=Math.max(...o.filter((_,i)=>i!==c).map(x=>x.t.length));if(o[c].t.length>30&&o[c].t.length>1.7*m)fail(w,'верный вариант выдаёт длина: '+o[c].t);};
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
 '18hyp':(n,P)=>({g:[],a:n[0]*d(P.A,P.B),ok:NOD(P,'AB')}),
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
// вторая часть
 '23tw':(n,P)=>({g:[[d(P.A,P.B),n[0]],[d(P.D,P.C),n[1]],[d(P.A,P.C),n[2]]],a:d(P.M,P.C),ok:par(P.A,P.B,P.D,P.C)&&near(ang(P.A,P.M,P.C),180)&&near(ang(P.B,P.M,P.D),180)}),
 '23par':(n,P)=>({g:[[d(P.M,P.N),n[0]],[d(P.A,P.C),n[1]],[d(P.N,P.C),n[2]]],a:d(P.B,P.N),ok:par(P.M,P.N,P.A,P.C)&&near(ang(P.A,P.M,P.B),180)&&near(ang(P.B,P.N,P.C),180)}),
 '23bisP':(n,P)=>({g:[[d(P.B,P.K),n[0]],[d(P.K,P.C),n[1]],[ang(P.B,P.A,P.K),ang(P.K,P.A,P.D)]],a:d(P.A,P.B)+d(P.B,P.C)+d(P.C,P.D)+d(P.A,P.D),ok:PGR(P)&&near(ang(P.B,P.K,P.C),180)}),
 '23bisT':(n,P)=>({g:[[d(P.A,P.F),n[0]],[d(P.B,P.F),n[1]],[ang(P.B,P.A,P.F),ang(P.F,P.A,P.D)],[ang(P.A,P.B,P.F),ang(P.F,P.B,P.C)]],a:d(P.A,P.B),ok:TRP(P)}),
 '23alt':(n,P)=>({g:[[ang(P.A,P.C,P.B),90],[d(P.A,P.C),n[0]],[d(P.A,P.B),n[1]]],a:toLine(P.C,P.A,P.B)}),
 '23altS':(n,P)=>({g:[[ang(P.A,P.C,P.B),90],[ang(P.C,P.H,P.A),90],[d(P.A,P.H),n[0]],[d(P.H,P.B),n[1]]],a:d(P.A,P.C)}),
 '23rhH':(n,P)=>({g:[[d(P.D,P.H),n[0]],[d(P.C,P.H),n[1]],[d(P.A,P.B),d(P.B,P.C)]],a:toLine(P.A,P.C,P.D),ok:PGR(P)&&near(ang(P.A,P.H,P.C),90)}),
 '23cir':(n,P,q,o)=>({g:[[d(P.A,P.B),n[0]],[d(P.A,P.C),n[1]],[ang(P.O,P.B,P.A),90]],a:2*o.circ[0][1],ok:onC(P,'BC')&&near(ang(P.A,P.O,P.C),180)}),
 '23ch':(n,P)=>({g:[[d(P.A,P.B),n[0]],[d(P.C,P.D),n[1]],[toLine(P.O,P.A,P.B),n[2]]],a:toLine(P.O,P.C,P.D),ok:onC(P,'ABCD')}),
 '23kp':(n,P)=>({g:[[d(P.A,P.K),n[0]],[d(P.A,P.C),n[1]],[d(P.B,P.C),n[2]]],a:d(P.K,P.P),ok:onC(P,'BCKP')&&near(ang(P.A,P.K,P.B),180)&&near(ang(P.A,P.P,P.C),180)}),
 '25tch':(n,P,q,o)=>({g:[[o.circ[0][1],n[0]],[o.circ[1][1],n[1]],[d(P.O,P.Q),n[0]+n[1]],[d(P.O,P.A),n[0]],[d(P.Q,P.C),n[1]],[ang(P.O,P.A,P.C),90],[ang(P.Q,P.C,P.A),90]],a:d(P.A,P.C)}),
 '25cir2':(n,P)=>({g:[[d(P.O,P.Q),n[0]+n[1]],[d(P.O,P.A),n[0]],[d(P.O,P.B),n[0]],[d(P.Q,P.C),n[1]],[d(P.Q,P.D),n[1]],[ang(P.O,P.A,P.C),90],[ang(P.Q,P.C,P.A),90],[ang(P.O,P.B,P.D),90],[ang(P.Q,P.D,P.B),90]],a:toLine(P.C,P.A,P.B),ok:par(P.A,P.B,P.C,P.D)}),
 '25trap':(n,P,q)=>({g:[[ang(P.B,P.A,P.D),n[0]],[ang(P.A,P.D,P.C),n[1]],[d(mid(P.A,P.B),mid(P.C,P.D)),n[2]],[d(mid(P.B,P.C),mid(P.A,P.D)),n[3]]],a:Math[q.includes('большее')?'max':'min'](d(P.A,P.D),d(P.B,P.C)),ok:TRP(P)}),
 '25trD':(n,P)=>({g:[[d(P.A,P.C),n[0]],[d(P.B,P.D),n[1]],[d(mid(P.A,P.B),mid(P.C,P.D)),n[2]]],a:S(P.A,P.B,P.C,P.D),ok:TRP(P)}),
 '25ins':(n,P,q,o)=>({g:[[d(P.A,P.C),n[0]],[d(P.A,P.B),d(P.B,P.C)],[toLine(P.J,P.A,P.B),n[1]],[toLine(P.J,P.C,P.B),n[1]],[d(P.J,mid(P.A,P.C)),n[1]]],a:2*S(P.A,P.B,P.C)/(d(P.A,P.B)+d(P.B,P.C)+d(P.A,P.C)),ok:P.J[1]<0}),
 '25par':(n,P)=>({g:[[d(P.O,P.A),n[0]],[toLine(P.O,P.A,P.D),n[1]],[toLine(P.O,P.A,P.C),n[2]],[toLine(P.O,P.A,P.B),n[2]],[toLine(P.O,P.B,P.C),n[2]]],a:S(P.A,P.B,P.C,P.D),ok:PGR(P)}),
 '25bis':(n,P)=>({g:[[d(P.A,P.M),n[0]],[d(P.M,P.B),n[1]],[ang(P.A,P.C,P.M),ang(P.M,P.C,P.B)],[ang(P.O,P.C,P.D),90]],a:d(P.C,P.D),ok:onC(P,'ABC')&&near(ang(P.D,P.A,P.B),180)}),
};
// подписи рисунка: каждое число есть в условии, каждая буква условия и решения есть на рисунке
const labels=p=>[...String(p||'').matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m=>m[1]),numOf=t=>[...String(t).matchAll(/\d+(?:,\d+)?(?:√\d+)?|√\d+/g)].map(m=>m[0]);
const signs=(w,pic,text,sol='')=>{if(!/^<(svg|div)/.test(pic||''))return;const L=labels(pic);if(L.filter(x=>/^\d+$/.test(x)).length>=20)return;/* карта номеров */
  const T=numOf(text);for(const x of L.flatMap(numOf))if(!T.includes(x))fail(w,'на рисунке число '+x+', которого нет в условии',text);
  const seen=L.join(' '),need=new Set([...(text+' '+sol).replace(/[А-Яа-яЁё]+/g,' ').replace(/\bS(?= ?[=²])|\bP(?= ?=)|\d?R\b/g,' ').matchAll(/[A-Z]/g)].map(m=>m[0]));for(const c of need)if(!seen.includes(c))fail(w,'буквы '+c+' нет на рисунке',text);};
const kinds=Object.keys(PL.P3).filter(k=>k.startsWith('pc_')&&!k.startsWith('pc_19')&&k!=='pc_24').map(k=>k.slice(3));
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
    if(i<60)signs(k,r.pic,r.q,r.sol.join(' '));
    // последняя строка решения кончается ответом, подсказки ответа не выдают
    const last=r.sol[r.sol.length-1].replace(/[°.]+$/,'');if(last.split(/[= ]/).pop()!==r.ans)fail(k,'решение не приводит к ответу',r.ans,'|',last);
    for(const h of r.hints)if(!h.startsWith('Помни')&&h.replace(/\.$/,'').split('= ').pop()===r.ans)fail(k,'подсказка выдаёт ответ',h);
    if(r.sol.some(x=>/NaN|undefined|Infinity|\d\.\d/.test(x))||/\d\.\d/.test(r.q+r.hints)||/NaN|undefined/.test(r.q+r.pic)||/>[^<]*\d\.\d+[^<]*</.test(r.pic))fail(k,'мусор в тексте',r.q);
  }
  if(seen.size<6)fail(k,'мало разных задач',seen.size);
}
console.log(`Задачи: ${kinds.length} видов, ${cnt} наборов измерено по чертежам`);
// ---- № 19: каждое утверждение проверяется случайными фигурами; неверному нужен найденный контрпример ----
{
const U=(a,b)=>a+Math.random()*(b-a),pt=()=>[U(-9,9),U(-9,9)],E=1e-7,eq=(a,b)=>near(a,b,1e-7);
const tri=()=>{for(;;){const t=[pt(),pt(),pt()];if(Math.min(...A3(t))>4)return t;}},A3=([a,b,c])=>[ang(b,a,c),ang(a,b,c),ang(a,c,b)],Ls=([a,b,c])=>[d(b,c),d(a,c),d(a,b)];
const at=(g,r=1,o=[0,0])=>[o[0]+r*cos(g),o[1]+r*sin(g)],byAng=(a,b,k=1)=>{const x=k*sin(b)/sin(a+b);return [[0,0],[k,0],at(a,x)];};// углы a и b при стороне k
const rt=()=>{const a=U(1,9),b=U(1,9);return {a,b,c:Math.hypot(a,b),t:[[0,0],[a,0],[0,b]],al:ang([a,0],[0,b],[0,0])};};// катеты a, b; al — угол против катета a
const iso=()=>{const w=U(1,9),h=U(1,9);return [[-w,0],[w,0],[0,h]];};// равные стороны выходят из третьей вершины
const inter=(a,b,c,e)=>{const r=[b[0]-a[0],b[1]-a[1]],q=[e[0]-c[0],e[1]-c[1]],k=((c[0]-a[0])*q[1]-(c[1]-a[1])*q[0])/(r[0]*q[1]-r[1]*q[0]);return [a[0]+k*r[0],a[1]+k*r[1]];};
const ft=(p,a,b)=>{const u=[b[0]-a[0],b[1]-a[1]],k=((p[0]-a[0])*u[0]+(p[1]-a[1])*u[1])/(u[0]**2+u[1]**2);return [a[0]+k*u[0],a[1]+k*u[1]];};
const bis=(b,a,c)=>{const k=d(a,b)/(d(a,b)+d(b,c));return [a[0]+k*(c[0]-a[0]),a[1]+k*(c[1]-a[1])];};// точка биссектрисы из b на стороне ac
const inside=(p,[a,b,c])=>S(p,a,b)>E&&S(p,b,c)>E&&S(p,a,c)>E&&eq(S(p,a,b)+S(p,b,c)+S(p,a,c),S(a,b,c));
const circ=([a,b,c])=>{const m=mid(a,b),n=mid(b,c);return inter(m,[m[0]-(b[1]-a[1]),m[1]+b[0]-a[0]],n,[n[0]-(c[1]-b[1]),n[1]+c[0]-b[0]]);};
const orto=t=>inter(t[0],ft(t[0],t[1],t[2]),t[1],ft(t[1],t[0],t[2])),inc=t=>inter(t[0],bis(t[0],t[1],t[2]),t[1],bis(t[1],t[0],t[2]));
const pgr=(a=U(1,9),b=U(1,9),g=U(20,160))=>{const q=at(g,b);return [[0,0],q,[q[0]+a,q[1]],[a,0]];},rec=()=>pgr(U(1,9),U(1,9),90),rh=()=>{const a=U(1,9);return pgr(a,a);};
const trap=()=>{const b=U(1,5),a=b+U(1,5),h=U(1,6),x=U(-1,a-b+1);return [[0,0],[x,h],[x+b,h],[a,0]];},isoTr=()=>{const b=U(1,5),x=U(.5,3),h=U(1,6);return [[0,0],[x,h],[x+b,h],[b+2*x,0]];};
const quad=()=>{for(;;){const q=[pt(),pt(),pt(),pt()];if(convex(...q))return q;}},diag=q=>[d(q[0],q[2]),d(q[1],q[3])],perp=q=>eq(ang(q[0],inter(q[0],q[2],q[1],q[3]),q[1]),90);
const sd=q=>q.map((p,i)=>d(p,q[(i+1)%4])),isRec=q=>q.every((p,i)=>eq(ang(q[(i+3)%4],p,q[(i+1)%4]),90)),isRh=q=>sd(q).every(x=>eq(x,sd(q)[0]));
const cyc=q=>{const o=circ(q.slice(0,3));return eq(d(o,q[3]),d(o,q[0]));},half=q=>{const o=inter(q[0],q[2],q[1],q[3]);return eq(d(q[0],o),d(o,q[2]))&&eq(d(q[1],o),d(o,q[3]));};
const crossA=()=>{const a=U(5,175);return [a,180-a,a,180-a];};// две пересекающиеся прямые: углы по кругу
const zig=()=>{const g=U(20,160),K=[0,0],m=at(g,5);return {alt:[ang([1,0],K,m),ang([m[0]-1,m[1]],m,K)],one:[ang([1,0],K,m),ang([m[0]+1,m[1]],m,K)]};};
const pc=g=>at(g,3),cAng=(a,b)=>{const x=Math.abs(a-b)%360;return x>180?360-x:x;};
const V={
 adj180:()=>{const a=U(1,179),P=at(a);return eq(ang([1,0],[0,0],P)+ang([-1,0],[0,0],P),180);},adjEq:()=>{const P=at(U(1,179));return eq(ang([1,0],[0,0],P),ang([-1,0],[0,0],P));},
 vert:()=>{const P=at(U(1,179));return eq(ang([1,0],[0,0],P),ang([-1,0],[0,0],[-P[0],-P[1]]));},vert180:()=>{const P=at(108);return eq(ang([-1,0],[0,0],[-P[0],-P[1]]),72);},
 acuteAdj:()=>ang([-1,0],[0,0],at(U(1,89)))>90,
 // прямая через точку (0, h) с наклоном k параллельна оси x, только если k = 0
 parEx:()=>{const h=U(1,5);return par([0,h],[1,h],[0,0],[1,0])&&h>0;},parTwo:()=>{const h=U(1,5),k=U(-2,2)||1;return par([0,h],[1,h+k],[0,0],[1,0]);},
 perpOne:()=>{const p=pt(),f=[p[0],0],g=U(1,179);return near(g,90,1e-9)||!eq(ang([p[0]+cos(g),p[1]+sin(g)],p,[p[0]+1,p[1]]),90);},
 perpPar:()=>{const x=U(1,9);return par([0,0],[0,1],[x,0],[x,1]);},perpPerp:()=>{const x=U(1,9);return !par([0,0],[0,1],[x,0],[x,1]);},
 corr:()=>{const z=zig().alt;return eq(z[0],z[1]);},oneSide:()=>{const z=zig().one;return eq(z[0],z[1]);},
 sum180:()=>eq(A3(tri()).reduce((a,b)=>a+b),180),sum360:()=>A3(tri()).reduce((a,b)=>a+b)>180+1e-6,rtAcute:()=>{const a=A3(rt().t);return eq(a[1]+a[2],90);},min60:()=>Math.min(...A3(tri()))<=60+E,
 ext3:()=>{const a=A3(tri());return eq(180-a[0],a[0]+a[1]+a[2]);},extBig:()=>{const a=A3(tri());return 180-a[0]>a[1]&&180-a[0]>a[2];},extAdj:()=>{const a=A3(tri());return a.every(x=>180-x>x);},
 ineq:()=>{const l=Ls(tri());return l.every((x,i)=>x<l[(i+1)%3]+l[(i+2)%3]);},t124:()=>1+2>4,
 bigSide:()=>{const t=tri(),a=A3(t),l=Ls(t);return a.indexOf(Math.max(...a))===l.indexOf(Math.max(...l));},aaa:()=>{const a=U(20,80),b=U(20,80);return eq(d(...byAng(a,b,2).slice(1)),d(...byAng(a,b,U(3,5)).slice(1)));},
 sas:()=>{const b=U(1,9),c=U(1,9),g=U(5,175),o=pt(),t=U(0,360);return eq(d([c,0],at(g,b)),d(at(t,c,o),at(t+g,b,o)));},
 // стороны a = 5, c = 7 и угол 30° против стороны a: третья сторона бывает двух длин
 ssa:()=>{const c=7,a=U(4,6),h=c*sin(30),k=Math.sqrt(a*a-h*h);return eq(c*cos(30)+k,c*cos(30)-k);},
 isoBase:()=>{const t=iso(),p=bis(t[2],t[0],t[1]);return eq(d(p,t[0]),d(p,t[1]));},isoAll:()=>{const t=iso(),p=bis(t[0],t[1],t[2]);return eq(d(p,t[1]),d(p,t[2]));},
 medPerp:()=>{const [a,b,c]=tri();return eq(ang(b,mid(b,c),a),90);},med21:()=>{const [a,b,c]=tri(),g=inter(a,mid(b,c),b,mid(a,c));return near(d(a,g),2*d(g,mid(b,c)),1e-6);},altIn:()=>{const t=tri();return inside(orto(t),t);},
 hypLess:()=>{const r=rt();return r.c<r.a+r.b;},hypSum:()=>{const r=rt();return eq(r.c,r.a+r.b);},cath30:()=>{const c=U(1,9);return eq(c*sin(30),c*cos(30)/2);},
 obtTwo:()=>{const a=U(100,150),b=U(5,20);return b>90;},
 s360:()=>{const q=quad();return eq(q.reduce((s,p,i)=>s+ang(q[(i+3)%4],p,q[(i+1)%4]),0),360);},recDiag:()=>eq(...diag(rec())),recPerp:()=>perp(rec()),rhPerp:()=>perp(rh()),rhEq:()=>eq(...diag(rh())),
 parHalf:()=>half(pgr()),trHalf:()=>half(trap()),parEqRh:()=>isRh(rec()),
 // параллелограмм с равными диагоналями: угол подбираем, чтобы диагонали сравнялись, — выходит 90°
 parEqRec:()=>{const a=U(1,9),b=U(1,9);let l=5,h=175;for(let i=0;i<60;i++){const m=(l+h)/2,[x,y]=diag(pgr(a,b,m));x>y?l=m:h=m;}return near(l,90,1e-6);},
 perpRh:()=>{const x=U(1,5),y=U(1,5),z=U(1,5);const q=[[-x,0],[0,y],[z,0],[0,-y]];return perp(q)&&isRh(q);},eqRec:()=>{const q=isoTr();return eq(...diag(q))&&isRec(q);},adjRh:()=>{const a=U(1,9);return isRh(pgr(a,a));},
 sqRh:()=>{const a=U(1,9);return isRh(pgr(a,a,90));},recSq:()=>isRh(rec()),rhSq:()=>isRec(rh()),trLegs:()=>{const q=trap();return eq(d(q[0],q[1]),d(q[2],q[3]));},trBase:()=>{const q=isoTr();return eq(ang(q[1],q[0],q[3]),ang(q[0],q[3],q[2]));},
 trMid:()=>{const q=trap();return eq(d(mid(q[0],q[1]),mid(q[2],q[3])),d(q[1],q[2])+d(q[0],q[3]));},trMidP:()=>{const q=trap();return par(mid(q[0],q[1]),mid(q[2],q[3]),q[0],q[3]);},ssss:()=>eq(S(...pgr(3,3,U(20,80))),S(...pgr(3,3,90))),
 parAng:()=>{const q=pgr();return eq(ang(q[3],q[0],q[1])+ang(q[1],q[2],q[3]),180);},
 inSame:()=>{const a=U(5,170);return eq(ang(pc(0),pc(U(a+5,355)),pc(a)),ang(pc(0),pc(U(a+5,355)),pc(a)));},inHalf:()=>{const a=U(5,170);return eq(ang(pc(0),pc(U(a+5,355)),pc(a)),ang(pc(0),[0,0],pc(a)));},
 inDiam:()=>eq(ang(pc(0),pc(U(5,175)),pc(180)),90),inChord:()=>{const a=U(20,170);return eq(ang(pc(0),pc(a/2),pc(a)),ang(pc(0),pc(a+60),pc(a)));},
 // касательная через точку окружности: других общих точек нет, только если она перпендикулярна радиусу
 tanPerp:()=>{const g=U(5,175),K=[3,0],dir=at(g),k=-2*(K[0]*dir[0]);return Math.abs(k)<1e-6===near(g,90,1e-9);},tanPar:()=>Math.abs(-2*3*cos(0))<1e-6,
 rad:()=>eq(d(pc(U(0,360)),[0,0]),3),diaBig:()=>d(pc(U(0,360)),pc(U(0,360)))<=6+E,three:()=>{const p=pt(),q=pt(),k=U(.2,.8),t=[p,q,[p[0]+k*(q[0]-p[0]),p[1]+k*(q[1]-p[1])]];return d(circ(t),p)<1e6;},
 threeOk:()=>{const t=tri(),o=circ(t);return near(d(o,t[0]),d(o,t[1]),1e-6)&&near(d(o,t[1]),d(o,t[2]),1e-6);},cirTri:()=>{const t=tri(),o=circ(t);return near(d(o,t[0]),d(o,t[2]),1e-6);},cirRh:()=>cyc(rh()),
 inRh:()=>{const q=rh(),o=mid(q[0],q[2]);return q.every((p,i)=>near(toLine(o,p,q[(i+1)%4]),toLine(o,q[0],q[1]),1e-6));},inRec:()=>{const l=sd(rec());return eq(l[0]+l[2],l[1]+l[3]);},cenIn:()=>{const t=tri();return inside(circ(t),t);},
 cenHyp:()=>{const {t}=rt();return near(d(circ(t),mid(t[1],t[2]))+1,1);},inBis:()=>{const t=tri(),o=inc(t);return near(toLine(o,t[0],t[1]),toLine(o,t[1],t[2]),1e-6)&&near(toLine(o,t[1],t[2]),toLine(o,t[0],t[2]),1e-6);},inAlt:()=>{const t=tri(),o=orto(t);return near(toLine(o,t[0],t[1]),toLine(o,t[1],t[2]),1e-6);},
 touch:()=>{const r=U(1,5),q=U(1,5),p=[r,0];return !(eq(d(p,[0,0]),r)&&eq(d(p,[r+q,0]),q));},lineD:()=>U(0,6)<=3,lineR:()=>{const h=U(3.001,9),x=U(-9,9);return Math.hypot(x,h)>3;},
 rhS:()=>{const q=rh();return eq(S(...q),diag(q)[0]*diag(q)[1]);},rhS2:()=>{const q=rh();return eq(S(...q),diag(q)[0]*diag(q)[1]/2);},parS:()=>{const q=pgr(),l=sd(q);return eq(S(...q),l[0]*l[1]);},parS2:()=>{const q=pgr();return eq(S(...q),d(q[0],q[3])*toLine(q[1],q[0],q[3]));},
 trS:()=>{const q=trap();return eq(S(...q),(d(q[0],q[3])+d(q[1],q[2]))*toLine(q[1],q[0],q[3]));},rtS:()=>{const r=rt();return eq(S(...r.t),r.a*r.b/2);},triLess:()=>{const t=tri(),l=Ls(t);return S(...t)<l[0]*l[1]&&S(...t)<l[1]*l[2]&&S(...t)<l[0]*l[2];},
 eqFig:()=>{const a=U(1,5),k=U(1.2,2);return eq(a*(6/a),a*k*(6/(a*k)))&&eq(Math.hypot(a,6/a),Math.hypot(a*k,6/(a*k)));},figEq:()=>{const a=U(1,9),b=U(1,9),g=U(5,175),o=pt(),t=U(0,360);return eq(S([0,0],[a,0],at(g,b)),S(o,at(t,a,o),at(t+g,b,o)));},
 medS:()=>{const [a,b,c]=tri(),m=mid(b,c);return near(S(a,b,m),S(a,m,c),1e-6);},bisS:()=>{const [a,b,c]=tri(),m=bis(a,b,c);return near(S(a,b,m),S(a,m,c),1e-6);},simEq:()=>{const k=U(1,9);return A3(byAng(60,60,k)).every(x=>eq(x,60));},simIso:()=>eq(A3(iso())[2],A3(iso())[2]),simRt:()=>eq(rt().al,rt().al),
 simK:()=>{const t=tri();return eq(S(...t.map(p=>[2*p[0],2*p[1]])),2*S(...t));},simK2:()=>{const t=tri(),k=U(.3,5);return near(S(...t.map(p=>[k*p[0],k*p[1]])),k*k*S(...t),1e-6);},
 sinDef:()=>{const r=rt();return eq(sin(r.al),r.b/r.c);},cosDef:()=>{const r=rt();return eq(cos(r.al),r.b/r.c);},tg1:()=>{const r=rt();return r.a/r.b<1;},sin1:()=>sin(U(.5,89.5))<1
};
for(const x of PL.S19){if(!V[x.id]){fail('№ 19: нет проверки',x.id);continue;}let ok=true;for(let i=0;i<400&&ok;i++)ok=!!V[x.id]();if(ok!==x.ok)fail('№ 19: на самом деле '+(ok?'верно':'неверно'),x.t);}
if(new Set(PL.S19.map(x=>x.t)).size!==PL.S19.length||new Set(PL.S19.map(x=>x.id)).size!==PL.S19.length)fail('№ 19: повтор');
const by=Object.fromEntries(PL.S19.map(x=>[x.t.replace(/\.$/,''),x]));
for(const k of Object.keys(PL.P3).filter(k=>k.startsWith('pc_19')))for(let i=0;i<N;i++){const r=PL.P3[k](Math.random);
  if(r.options){okQ(k,r.options,r.correct);r.options.forEach((o,j)=>{if(!by[o.t]||by[o.t].ok!==(j===0))fail(k,'вариант',o.t);});}
  else{const v=r.st.map((id,j)=>PL.S19.find(x=>x.id===id).ok?j+1:'').join('');if(+v!==r.value||!v||v==='123')fail(k,'ответ',r.q);}}
for(const l of PL.LESSONS.slice(firstL))for(const x of l.steps)if(x.type==='choice'&&/Верно ли это\?$/.test(x.text)){const s=by[x.text.replace(/\. Верно ли это\?$/,'')];if(!s||x.options[0].t!==(s.ok?'Верно':'Неверно'))fail(l.title,x.text);}
console.log(`№ 19: ${PL.S19.length} утверждений, верных ${PL.S19.filter(x=>x.ok).length}`);
}
// ---- № 24: шаги доказательств верны на самом чертеже и на 60 случайных фигурах того же вида ----
{
const T=(id,...ok)=>ok.forEach((v,i)=>{if(!v)fail('№ 24',id,'проверка '+(i+1));}),X=PL.PRF,e=near,U=(a,b)=>a+Math.random()*(b-a);
const cross=(a,b,c,q)=>{const r=[b[0]-a[0],b[1]-a[1]],s=[q[0]-c[0],q[1]-c[1]],k=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/(r[0]*s[1]-r[1]*s[0]);return [a[0]+k*r[0],a[1]+k*r[1]];};
const foot=(p,a,b)=>{const u=[b[0]-a[0],b[1]-a[1]],k=((p[0]-a[0])*u[0]+(p[1]-a[1])*u[1])/(u[0]**2+u[1]**2);return [a[0]+k*u[0],a[1]+k*u[1]];};
const trap=()=>{const b=U(1,4),a=b+U(1,5),h=U(2,5),x=U(-1,3);return {A:[0,0],B:[x,h],C:[x+b,h],D:[a,0]};};
for(let i=0;i<=60;i++){const own=i===0;let P;
 P=X.line.P;if(!own){const a=U(4,9),x=U(-1,3),h=U(2,5);P={A:[0,0],B:[x,h],C:[x+a,h],D:[a,0]};P.O=mid(P.A,P.C);P.K=[x+U(.1,.9)*a,h];P.M=cross(P.K,P.O,P.A,P.D);}
 T('line',e(d(P.B,P.O),d(P.O,P.D)),e(ang(P.B,P.O,P.K),ang(P.D,P.O,P.M)),e(ang(P.O,P.B,P.K),ang(P.O,P.D,P.M)),e(d(P.B,P.K),d(P.D,P.M)));
 P=X.rect.P;T('rect',e(d(P.E,P.C),d(P.E,P.D)),e(d(P.A,P.E),d(P.E,P.B)),e(ang(P.D,P.A,P.B),90));{const a=U(3,8),b=U(2,6),g=U(20,160),B=[b*cos(g),b*sin(g)],E=mid([0,0],B);T('rect: EC = ED только у прямоугольника',e(d(E,[B[0]+a,B[1]]),d(E,[a,0]))===e(g,90));}
 P=X.bis.P;if(!own){const b=U(2,5),g=U(30,150);P={A:[0,0],B:[b*cos(g),b*sin(g)],D:[2*b,0]};P.C=[P.B[0]+2*b,P.B[1]];P.K=mid(P.B,P.C);}
 T('bis',e(ang(P.B,P.A,P.K),ang(P.K,P.A,P.D),2e-3),e(ang(P.A,P.D,P.K),ang(P.K,P.D,P.C),2e-3),e(ang(P.B,P.K,P.A),ang(P.K,P.A,P.D)),e(d(P.A,P.B),d(P.B,P.K),2e-3),e(d(P.C,P.D),d(P.C,P.K),2e-3),e(d(P.B,P.K),d(P.K,P.C)));
 P=X.cir.P;T('cir',e(d(P.E,P.C),d(P.E,P.D)),e(d(P.F,P.C),d(P.F,P.D)),Math.abs((P.F[0]-P.E[0])*(P.D[0]-P.C[0])+(P.F[1]-P.E[1])*(P.D[1]-P.C[1]))<1e-9,e(d(P.E,P.C),3.0017,1e-3),e(d(P.F,P.C),2.3431,1e-3));
 P=X.mid.P;if(!own){P=trap();P.M=mid(P.A,P.B);P.N=mid(P.C,P.D);const k=U(0,1);P.E=[P.M[0]+k*(P.N[0]-P.M[0]),P.M[1]];}
 T('mid',e(S(P.B,P.E,P.C)+S(P.A,P.E,P.D),S(P.A,P.B,P.C,P.D)/2),e(toLine(P.E,P.B,P.C),toLine(P.E,P.A,P.D)));
 P=X.diag.P;if(!own){P=trap();P.O=cross(P.A,P.C,P.B,P.D);}
 T('diag',e(S(P.A,P.B,P.D),S(P.A,P.C,P.D)),e(S(P.A,P.O,P.B),S(P.C,P.O,P.D)),e(ang(P.B,P.O,P.D),180),e(ang(P.A,P.O,P.C),180));
 P=X.alt.P;if(!own){let t;do t=[[0,0],[U(4,8),0],[U(1,6),U(2,7)]];while(Math.max(ang(t[1],t[0],t[2]),ang(t[0],t[1],t[2]),ang(t[0],t[2],t[1]))>88);P={A:t[0],B:t[1],C:t[2]};P.K=foot(P.A,P.B,P.C);P.M=foot(P.B,P.A,P.C);}
 T('alt',e(ang(P.A,P.K,P.B),90),e(ang(P.A,P.M,P.B),90),e(ang(P.A,P.K,P.M),ang(P.A,P.B,P.M)),ang(P.A,P.C,P.B)<90);
 P=X.obt.P;if(!own){P={A:[0,0],C:[U(5,9),0]};P.B=[U(.35,.65)*P.C[0],U(.5,1.6)];P.K=foot(P.A,P.B,P.C);P.M=foot(P.C,P.A,P.B);}
 T('obt',ang(P.A,P.B,P.C)>90,e(ang(P.A,P.B,P.K),ang(P.C,P.B,P.M)),e(d(P.B,P.K)/d(P.B,P.M),d(P.A,P.B)/d(P.C,P.B)),e(ang(P.K,P.B,P.M),ang(P.A,P.B,P.C)),e(d(P.K,P.M)/d(P.A,P.C),d(P.B,P.K)/d(P.A,P.B)));
 P=X.inq.P;if(!own){const c=g=>[3*cos(g),3*sin(g)];P={A:c(U(190,230)),B:c(U(300,340)),C:c(U(20,80)),D:c(U(95,170))};}
 T('inq',e(ang(P.A,P.C,P.B),ang(P.A,P.D,P.B)),e(ang(P.A,P.B,P.D),ang(P.A,P.C,P.D)),convex(P.A,P.B,P.C,P.D));
}
for(let i=0;i<N;i++){const g=PL.P3.pc_24(Math.random);okQ('pc_24',g.options,g.correct);if(!g.text||!g.pic)fail('pc_24','пусто');}
console.log(`№ 24: ${Object.keys(X).length} доказательств, ${Object.values(X).reduce((s,x)=>s+x.s.length,0)} шагов`);
}
// ---- уроки и вопросы ----
let st=0;const L=PL.LESSONS.slice(firstL);
const okP=(w,p)=>{if(p&&p[0]!=='<'&&!PL.PICS[p])fail(w,'нет рисунка '+p);if(p&&/NaN|undefined/.test(p))fail(w,'мусор в рисунке');};
for(const l of L){
  if(l.quiz){if(PL.QUIZ[l.level].length<14)fail(l.title,'мало вопросов');continue;}
  if(/^Вариант/.test(l.title)&&!l.noRule)fail(l.title,'кнопка «Правило» в варианте');
  if(!l.steps.length||!l.outro||!l.intro.length)fail(l.title,'пустой урок');
  l.steps.forEach((x,i)=>{const w=l.title+' / шаг '+(i+1);st++;okP(w,x.pic);
    if(x.type==='choice'){okQ(w,x.options,x.correct);signs(w,x.pic,x.text,x.options[x.correct].t);}
    else if(x.type==='tap'){const ids=new Set([...x.pic.matchAll(/data-tap="([^"]+)"/g)].map(m=>m[1]));
      for(const r of [...x.right,...Object.keys(x.why)])if(!ids.has(r))fail(w,'нет места '+r);
      for(const r of ids)if(!x.right.includes(r)&&!x.why[r]&&!x.no)fail(w,'нет объяснения для '+r);
      for(const r of x.right)if(x.why[r])fail(w,'верное место объяснено как ошибка: '+r);if(ids.size<=x.right.length)fail(w,'все места верные');}
    else if(x.type==='number'){if(x.calc){for(const c of [].concat(x.calc))for(let t=0;t<5;t++){const g=CALC.make(c);if(!g||(!g.options&&(!g.hints.length||!g.sol.length)))fail(w,'генератор '+c);if(g.options)okQ(w,g.options,g.correct);}}
      else{if(!isFinite(x.value)||!x.cond||!x.hints.length)fail(w,'плохой пример');signs(w,x.pic,x.cond,l.steps[i+1].text.join(' '));
        // разобранный пример меряем так же, как задачи
        const k=x.kind,F0=SVG.get(x.pic);if(!M[k]||!F0)fail(w,'пример без проверки '+k);else{if(!F0.some(({P,o})=>{const m=M[k](nums(x.cond),P,x.cond,o);return m.g.every(([a,b])=>near(a,b,1e-5))&&m.ok!==false&&near(m.a,x.value,1e-5);}))fail(w,'пример неверен',x.cond);if(part1(k)&&!near(x.value*1000,Math.round(x.value*1000),1e-9))fail(w,'ответ не конечная дробь',x.value);}}
      // строка под полем — как в бланке
      const c=String(x.calc||''),t=PL.LEVELS[l.level].title,first1=/Задание 1[5-8]/.test(t)||/pc_1[5-8]/.test(c);if(first1&&!/целое число или десятичную/.test(x.help))fail(w,'нет строки под полем');if(/pc_19n/.test(c)&&!(x.anyOrder&&/без пробелов/.test(x.help)))fail(w,'№ 19 без anyOrder');
      if(/^Вариант/.test(l.title)&&!/^№ (1[5-9]|2[35])$/.test(x.head||''))fail(w,'нет номера задания');}
    else if(x.type!=='theory'||!x.text.length)fail(w,'непонятный шаг '+x.type);
    if(x.type==='theory'&&x.text.length>(x.title==='Как это записать'?8:6))fail(w,'длинный слайд');
  });
}
for(let v=first;v<PL.LEVELS.length;v++){PL.QUIZ[v].forEach((q,i)=>{const w=PL.LEVELS[v].title+' / вопрос '+(i+1);okP(w,q.pic);okQ(w,q.options,q.correct);signs(w,q.pic,q.text,q.options[q.correct].t);});if(PL.LEVELS[v].course!=='oge')fail(PL.LEVELS[v].title,'не тот курс');}
{const t=PL.LESSONS.map(l=>l.title);for(const x of new Set(t.filter((v,i)=>t.indexOf(v)!==i)))fail('название повторяется',x);}
console.log(`Темы: ${PL.LEVELS.length-first}, уроки: ${L.filter(l=>!l.quiz).length}, шагов: ${st}, вопросов в тестах: ${PL.LEVELS.slice(first).reduce((s,_,i)=>s+PL.QUIZ[first+i].length,0)}`);
console.log(fails?`\nОшибок: ${fails}`:'\nВсё в порядке');process.exit(fails?1:0);
