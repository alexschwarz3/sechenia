// Упражнения-вопросы, которые собираются из решения задачи (решатель из core.js):
//   next    — «Что сделать дальше?»: часть построения уже сделана, выбрать следующий шаг;
//   mistake — «Найди ошибку»: ход решения ученика, один шаг неверный;
//   count   — «Сколько сторон будет у сечения?» до построения;
//   method  — «Какой приём понадобится?» до построения.
// Каждый генератор получает загруженную задачу st и возвращает поля вопроса-choice
// ({text, options, correct, ok}) или null, если из этой задачи вопрос не собрать.
// Неверные варианты проверяются геометрией: точки без общей грани, скрещивающиеся прямые,
// параллельная прямая, которая не лежит ни в одной грани с точкой.

const DR_P=(s,i)=>fmt(s.points[i].name);
const DR_L=(s,k)=>lname(s.lines[k]);
const DR_EDGE=(s,k)=>s.lines[k].kind==='edge';
const drShuffle=(a,rnd)=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
// убрать из объяснения решателя указания для мыши («Нажми на него.»)
const drWhy=t=>String(t||'').split(/(?<=[.!])\s+/).filter(x=>!/Нажми|нажми/.test(x)).join(' ');

// ход решения: действия решателя и состояние перед каждым из них
function drSolution(st){
  const s=cloneState(st),out=[];
  for(let n=0;n<60;n++){
    const a=nextAction(s);if(!a)return null;
    if(a.type==='done')return out;
    out.push({a,before:cloneState(s)});
    if(!runAction(s,a).ok)return null;
  }
  return null;
}
function drSay(s,a){
  const [x,y]=a.args;
  if(a.type==='line'){
    const P=s.points[x].p,Q=s.points[y].p;
    return s.solid.faces.some(f=>insideFace(f,P)&&insideFace(f,Q))?`Соединить ${DR_P(s,x)} и ${DR_P(s,y)}`:`Провести прямую ${DR_P(s,x)}${DR_P(s,y)}`;
  }
  if(a.type==='ext')return `Продлить ребро ${DR_L(s,x)}`;
  if(a.type==='par'){const l=s.lines[y];return `Через ${DR_P(s,x)} провести прямую, параллельную ${l.kind==='edge'?'ребру ':l.kind==='par'?'прямой ':''}${DR_L(s,y)}`;}
  if(a.type==='cross')return a.trace?`Отметить, где ${DR_L(s,x)} встречает продолжение ребра ${DR_L(s,y)}`:`Отметить, где ${DR_L(s,x)} пересекает ${DR_EDGE(s,y)?'ребро ':'прямую '}${DR_L(s,y)}`;
  return '';
}
// неверные шаги в состоянии s; strict — только настоящие ошибки (без «лишних» продлений)
function drWrongs(s,strict){
  const S=s.solid,out=[];
  const alpha=s.points.map((q,i)=>i).filter(i=>onPlane(s,s.points[i].p));
  const surf=alpha.filter(i=>onSurface(s,s.points[i].p));
  const aLines=s.lines.map((l,i)=>i).filter(i=>s.lines[i].kind!=='edge'&&onPlane(s,s.lines[i].p)&&onPlane(s,add(s.lines[i].p,s.lines[i].d)));
  const edges=s.lines.map((l,i)=>i).filter(i=>s.lines[i].kind==='edge');
  // точки без общей грани
  for(let a=0;a<surf.length;a++)for(let b=a+1;b<surf.length;b++){
    const i=surf[a],j=surf[b],P=s.points[i].p,Q=s.points[j].p;
    if(findLine(s,P,Q)>=0||S.faces.some(f=>inFacePlane(f,P)&&inFacePlane(f,Q)))continue;
    out.push({kind:'line',text:`Соединить ${DR_P(s,i)} и ${DR_P(s,j)}`,why:`${DR_P(s,i)} и ${DR_P(s,j)} не лежат в одной грани: отрезок прошёл бы внутри фигуры, стороной сечения он не будет.`});
  }
  // параллельная, которая уходит из всех граней точки
  for(const i of surf)for(const li of aLines){
    const P=s.points[i].p,l=s.lines[li];
    if(onLine(l,P)||findLine(s,P,add(P,l.d))>=0)continue;
    const fs=S.faces.filter(f=>insideFace(f,P));
    if(!fs.length||fs.some(f=>Math.abs(dot(f.n,l.d))<EPS))continue;
    out.push({kind:'par',text:`Через ${DR_P(s,i)} провести прямую, параллельную ${l.kind==='par'?'прямой ':''}${DR_L(s,li)}`,why:`Грани с точкой ${DR_P(s,i)} не параллельны прямой ${DR_L(s,li)}: такая прямая вышла бы из грани и не стала бы стороной сечения.`});
  }
  // «пересечение» скрещивающихся прямых
  for(const li of aLines)for(const ei of edges){
    if(lineInter(s.lines[li],s.lines[ei]).type!=='skew')continue;
    out.push({kind:'cross',text:`Отметить, где ${DR_L(s,li)} пересекает ребро ${DR_L(s,ei)}`,why:`${DR_L(s,li)} и ${DR_L(s,ei)} скрещиваются: они не лежат в одной плоскости, общей точки у них нет.`});
  }
  // продление, которое сейчас ничего не даёт
  if(!strict)for(const ei of edges){
    const e=s.lines[ei];
    if(s.ext.includes(e.edge)||onPlane(s,e.p)&&onPlane(s,add(e.p,e.d)))continue;
    if(aLines.some(li=>lineInter(s.lines[li],e).type==='point'))continue;
    const pl=aLines.find(li=>lineInter(s.lines[li],e).type==='parallel');
    out.push({kind:'ext',text:`Продлить ребро ${DR_L(s,ei)}`,why:pl!=null?`${DR_L(s,pl)} ∥ ${DR_L(s,ei)}: параллельные прямые не пересекутся, следа на этом ребре не будет.`:`Ни одна построенная прямая сечения не лежит в одной плоскости с ребром ${DR_L(s,ei)}: его продолжение пока ничего не даст.`});
  }
  return out;
}
// n неверных вариантов разных видов, вид верного шага — в последнюю очередь
function drPick(list,n,avoidKind,rnd){
  const byKind={};for(const w of drShuffle(list.slice(),rnd))(byKind[w.kind]=byKind[w.kind]||[]).push(w);
  const kinds=drShuffle(Object.keys(byKind),rnd).sort((a,b)=>(a===avoidKind)-(b===avoidKind));
  const out=[],seen=new Set();
  for(let round=0;out.length<n&&round<4;round++)for(const k of kinds){
    const w=byKind[k][round];if(w&&!seen.has(w.text)&&out.length<n){seen.add(w.text);out.push(w);}
  }
  return out;
}
const drGrani=n=>n%10>=2&&n%10<=4&&(n<10||n>20)?'грани':'граней';

const DRILLS={
  next(st,rnd,x){
    const sol=drSolution(st);if(!sol||sol.length<2)return null;
    let js=sol.map((_,j)=>j).filter(j=>j>=1);
    if(x.prefer){const pr=js.filter(j=>sol[j].a.type===x.prefer||x.prefer==='trace'&&sol[j].a.trace);if(pr.length)js=pr;}
    for(const j of drShuffle(js,rnd)){
      const {a,before}=sol[j],right=drSay(before,a);
      const wr=drPick(drWrongs(before,!!x.strict),2,a.type,rnd).filter(w=>w.text!==right);
      if(wr.length<2)continue;
      for(let k=0;k<j;k++)runAction(st,sol[k].a);
      const opts=drShuffle([{t:right,ok:1},...wr.map(w=>({t:w.text,why:w.why}))],rnd);
      return {text:x.text||'Что сделать дальше?',options:opts.map(o=>({t:o.t,why:o.why})),correct:opts.findIndex(o=>o.ok),ok:drWhy(a.why)};
    }
    return null;
  },
  mistake(st,rnd,x){
    const sol=drSolution(st);if(!sol||sol.length<3)return null;
    const lim=Math.min(sol.length,6);
    for(const j of drShuffle(Array.from({length:lim-1},(_,k)=>k+1),rnd)){
      const {a,before}=sol[j];
      const w=drPick(drWrongs(before,true),1,'',rnd)[0];if(!w)continue;
      const m=Math.min(lim,j+3),steps=sol.slice(0,m).map(q=>drSay(q.before,q.a));
      steps[j]=w.text;
      return {text:x.text||'Ученик строил сечение так. Какой шаг неверный?',
        options:steps.map((t,k)=>({t:`${k+1}. ${t}`,why:k===j?'':`Шаг ${k+1} верный. Проверь, лежат ли точки в одной грани и пересекаются ли прямые на самом деле.`})),
        correct:j,ok:`Шаг ${j+1} неверный: ${w.why} Правильно было бы: ${(t=>t[0].toLowerCase()+t.slice(1))(drSay(before,a))}.`};
    }
    return null;
  },
  count(st,rnd,x){
    const n=st.truth.length,max=Math.min(st.solid.faces.length,8);
    let lo=Math.max(3,n-1);if(lo+3>max)lo=Math.max(3,max-3);
    const vals=[];for(let v=lo;v<=Math.min(max,lo+3);v++)vals.push(v);
    if(vals.length<2)return null;
    return {text:x.text||'Сколько сторон будет у сечения? Подумай, через какие грани пройдёт плоскость.',
      options:vals.map(v=>({t:String(v),why:v<n?'Сторон больше: плоскость пересечёт ещё грани.':'Сторон меньше: не все грани пересекаются.'})),
      correct:vals.indexOf(n),ok:`Плоскость пересечёт ${n} ${drGrani(n)} — получится ${POLY_NAMES[n]}. Проверим построением.`};
  },
  method(st,rnd,x){
    const sol=drSolution(st);if(!sol)return null;
    const inner=sol.some(q=>q.a.inner),tr=sol.some(q=>q.a.trace),par=sol.some(q=>q.a.type==='par');
    const faces=st.given.some(g=>g.face!=null);
    if(inner&&tr)return null; // нужны оба приёма — однозначного ответа нет
    const opts=[{t:'Хватит соединять точки и проводить параллельные',why:'Одной параллельности здесь не хватит: в какой-то грани не будет готовой параллельной стороны.'},
      {t:'Понадобится след — продолжение ребра',why:inner?'Одних следов мало: в нужной грани нет прямой сечения, точку придётся проектировать.':par?'Здесь всё строится без следа: в каждой нужной грани найдётся параллельная.':'Без следа: хватает соединять точки в гранях.'}];
    if(faces)opts.push({t:'Понадобится внутреннее проектирование',why:'Здесь хватает следов и параллельности.'});
    const correct=inner?2:tr?1:0;
    if(correct===2&&!faces)return null;
    const ok=inner?'Следы не дают прямой в нужной грани, поэтому точку проектируют на основание.':tr?(par?'Часть сторон даёт параллельность, но для одной грани понадобится след.':'Параллельных граней с готовыми сторонами нет — нужен след.'):par?'В каждой нужной грани найдётся параллельная уже построенной стороне.':'В каждой нужной грани уже есть две точки сечения — хватает их соединить.';
    return {text:x.text||'Какой приём понадобится для этого сечения?',options:opts,correct,ok};
  }
};
const DRILL_TYPES=Object.keys(DRILLS);
if(typeof module!=='undefined')module.exports={DRILLS,DRILL_TYPES,drSolution,drWrongs,drSay};
