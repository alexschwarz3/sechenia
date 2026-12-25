// Обоснование (пункт а): каждая «верная» фраза действительно верна — параллельность граней, рёбер и плоскости сечения
// сверяем по координатам. Ещё: ступени банка совпадают с решателем, тупиков на простых задачах нет.
const C=require('../js/core.js'),{JUSTIFY}=require('../js/justify.js'),{BANK}=require('../js/bank.js'),{profile,stage}=require('../tools/bank-stages.js');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a);
let bad=0,n=0,par=0;const fail=(m,x)=>{if(bad++<20)console.log('✗',m,x);};
const un=s=>s.replace(/₁/g,'1');
let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648,pick=a=>a[Math.floor(rnd()*a.length)];
function check(S,st,where){
  const nm=un,face=t=>S.faces.find(f=>nm(C.fmt(f.names.join('')))===un(t)),pt=x=>(st.points.find(q=>un(C.fmt(q.name))===un(x))||{}).p||S.V[un(x)];
  const dir=t=>{const m=t.match(/[A-ZА-Я]₁?′?\d*/g)||[];if(m.length===2&&pt(m[0])&&pt(m[1]))return sub(pt(m[1]),pt(m[0]));const l=st.lines.find(l=>C.fmt(l.name)===t);return l&&l.d;};
  const para=(d,g)=>len(crs(d,g))<1e-6*Math.max(1,len(d)*len(g));
  for(const q of JUSTIFY.steps(st,rnd)){
    n++;const r=q.options[q.correct].t;let m;
    if(new Set(q.options.map(o=>o.t)).size!==q.options.length)fail('одинаковые варианты',where);
    if(m=r.match(/^Грани (\S+) и (\S+) параллельны/)){par++;const a=face(m[1]),b=face(m[2]);if(!a||!b||!para(a.n,b.n))fail('грани не параллельны: '+m[0],where);}
    if(m=r.match(/плоскость сечения ∥ ([^;,\s]+)/)){par++;const d=dir(m[1]);if(!d||Math.abs(dot(st.plane.n,d))>1e-6)fail('сечение не ∥ '+m[1],where);}
    if(m=r.match(/^(\S+) ∥ (\S+), значит/)){const a=dir(m[1]),b=dir(m[2]);if(!a||!b||!para(a,b))fail('не параллельны '+m[0],where);}
    if(m=r.match(/грань (\S+) проходит через ([^;,\s]+)/)){const f=face(m[1]),e=[...un(m[2]).matchAll(/[A-Z]1?/g)].map(x=>x[0]);if(!f||!e.every(v=>f.names.includes(v)))fail('ребро не в грани: '+m[0],where);}
    for(const o of q.options)if(o.why&&/не параллельны, они пересекаются/.test(o.why)){m=o.t.match(/^Грани (\S+) и (\S+) параллельны/);const a=face(m[1]),b=face(m[2]);if(para(a.n,b.n))fail('неверный вариант на деле верен: '+m[0],where);}
  }
}
const T=[[1,4],[1,3],[1,2],[2,3],[3,4]];
for(const key of Object.keys(C.SOLIDS)){
  const S=C.SOLIDS[key];
  for(let i=0;i<130;i++){
    const es=[];while(es.length<3){const e=Math.floor(rnd()*S.edges.length);if(!es.includes(e))es.push(e);}
    const given=es.map((e,k)=>({edge:e,t:pick(T),name:'KLM'[k]})),st=C.newState(S,given);if(!st||!C.cleanSection(st))continue;
    let ok=false;for(let k=0;k<60;k++){const a=C.nextAction(st);if(!a)break;if(a.type==='done'){ok=true;break;}if(!C.runAction(st,a).ok)break;}
    if(!ok){fail('решатель не дошёл до конца',key+' '+JSON.stringify(given));continue;}
    check(S,st,key+' '+JSON.stringify(given));
  }
}
for(const g of ['parLine','parPlane'])for(let i=0;i<120;i++){const t=C.makeSkillTask({solids:['cube','prism','pyr4','tetra'],[g]:true,need:[]},rnd);if(!t)continue;
  const S=C.SOLIDS[t.solid],st=C.newState(S,t.given);for(let k=0;k<60;k++){const a=C.nextAction(st);if(!a||a.type==='done')break;C.runAction(st,a);}check(S,st,g+' '+t.solid+' '+JSON.stringify(t.given));}
BANK.forEach(r=>{const p=profile(r);if(!p)fail('банк: не решается',r.join(' '));else if(stage(p)!==r[1]||p.steps!==r[2])fail('банк: ступень или шаги устарели (node tools/bank-stages.js)',r.join(' '));});
console.log(bad?`ошибок: ${bad}`:`Обоснования в порядке: ${n} вопросов, ${par} про параллельность; ступени банка верны`);process.exit(bad?1:0);
