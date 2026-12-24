// Прогон курса без браузера: каждый сценарный шаг выполним, каждое построение решается.
// Запуск: node tests/lessons.test.js
const C=require('../js/core.js');
// «Нет урока» и «Урок вне курса» печатает сам lessons.js — здесь это ошибка (часто повтор названия)
const lost=[];{const e=console.error;console.error=(...x)=>{lost.push(x.join(' '));e(...x);};}
const {LESSONS,LEVELS,PLACEMENT,PICS,QUIZ,COURSE}=require('../js/lessons.js');
// упражнения-вопросы из js/drills.js: в браузере они видят core.js как общие глобальные имена, здесь — через vm
const vm=require('vm'),fs=require('fs'),path=require('path');
const {CALC}=require('../js/calc.js');
const {JUSTIFY}=require('../js/justify.js');
const DR=(()=>{const ctx={structuredClone,console,Math};vm.createContext(ctx);
  vm.runInContext(['core.js','drills.js'].map(f=>fs.readFileSync(path.join(__dirname,'../js',f),'utf8')).join(';\n')+';this.R={DRILLS};',ctx);return ctx.R.DRILLS;})();
let fails=0;
const fail=(l,msg)=>{fails++;console.log('  ✗',l,msg);};
const edgeOk=(S,n)=>S.edges.some(e=>e.a+e.b===n||e.b+e.a===n);
function load(solidKey,given){const S=C.SOLIDS[solidKey];return C.newState(S,given.map(g=>C.givenOf(S,g)));}
const ptIdx=(st,n)=>st.points.findIndex(q=>q.name===n);
const edgeIdx=(st,n)=>st.lines.findIndex(l=>l.kind==='edge'&&(()=>{const e=st.solid.edges[l.edge];return e.a+e.b===n||e.b+e.a===n;})());
const lineIdx=(st,spec)=>typeof spec==='string'?edgeIdx(st,spec):C.findLine(st,st.points[ptIdx(st,spec[0])].p,st.points[ptIdx(st,spec[1])].p);
function solveAll(st){for(let n=0;n<70;n++){const a=C.nextAction(st);if(!a)return false;if(a.type==='done')return true;if(!C.runAction(st,a).ok)return false;}return false;}
function sides(st){
  const n=st.truth.length;
  for(let k=0;k<n;k++){const a=C.findPoint(st,st.truth[k]),b=C.findPoint(st,st.truth[(k+1)%n]);
    if(a<0||b<0)return false;
    if(C.findLine(st,st.points[a].p,st.points[b].p)<0&&!C.addLine(st,a,b).ok)return false;}
  return true;
}
function run(def,name){
  let solid=def.solid,st=load(solid,def.given);
  if(!st)return fail(name,'исходная задача некорректна');
  def.steps.forEach((x,k)=>{
    const where=`${name} / шаг ${k+1} (${x.type})`;
    if(x.gen){const t=C.makeSkillTask(x.gen);if(!t)return fail(where,'генератор не нашёл задачу');solid=t.solid;st=C.newState(C.SOLIDS[solid],t.given);}
    else if(x.given){solid=x.solid||def.solid;st=load(solid,x.given);if(!st)return fail(where,'задача шага некорректна');}
    if(x.type==='justify'){
      if(!C.isSolved(st))solveAll(st);
      const qs=JUSTIFY.steps(st);if(!qs.length)fail(where,'нет вопросов обоснования');
      for(const q of qs)if(!(q.correct>=0&&q.correct<q.options.length)||new Set(q.options.map(o=>o.t)).size!==q.options.length)fail(where,'плохой вопрос: '+q.text);
      return;
    }
    if(x.calc){
      for(let t=0;t<30;t++){const names=[].concat(x.calc),g=CALC.make(names[t%names.length],Math.random,x.kinds);
        if(!g){fail(where,'генератор задачи не сработал: '+names[t%names.length]);break;}
        if(g.options){if(!(g.correct>=0&&g.correct<g.options.length)||new Set(g.options.map(o=>o.t)).size!==g.options.length)fail(where,'плохой вопрос');}
        else if(!isFinite(g.value)||!g.sol||!g.sol.length||!g.q)fail(where,'плохая задача');}
      return;
    }
    if(DR[x.type]){
      let d=null;
      for(let t=0;t<12&&!d;t++){d=DR[x.type](st,Math.random,x);if(!d&&x.gen){const g=C.makeSkillTask(x.gen);if(g){solid=g.solid;st=C.newState(C.SOLIDS[solid],g.given);}}else if(!d)break;}
      if(!d)return fail(where,'не собрался вопрос');
      if(!(d.correct>=0&&d.correct<d.options.length))fail(where,'неверный индекс ответа');
      if(new Set(d.options.map(o=>o.t)).size!==d.options.length)fail(where,'повтор варианта: '+d.options.map(o=>o.t).join(' | '));
      return;
    }
    const S=st.solid;
    for(const e of (x.hl&&x.hl.edges)||[])if(!edgeOk(S,e))fail(where,'нет ребра для подсветки '+e);
    for(const p of (x.hl&&x.hl.points)||[])if(ptIdx(st,p)<0)fail(where,'нет точки '+p);
    if(x.pic&&!PICS[x.pic])fail(where,'нет картинки '+x.pic);
    switch(x.type){
      case 'vertex':if(!(x.name in S.V))fail(where,'нет вершины '+x.name);break;
      case 'edge':if(!edgeOk(S,x.name))fail(where,'нет ребра '+x.name);break;
      case 'choice':if(!(x.correct>=0&&x.correct<x.options.length))fail(where,'неверный индекс ответа');break;
      case 'line':{const r=C.addLine(st,ptIdx(st,x.pts[0]),ptIdx(st,x.pts[1]));if(!r.ok)fail(where,r.msg);break;}
      case 'reject':break;
      case 'ext':{const r=C.extendEdge(st,edgeIdx(st,x.edge));if(!r.ok)fail(where,r.msg);break;}
      case 'cross':{const i=lineIdx(st,x.a),j=lineIdx(st,x.b);if(i<0||j<0){fail(where,'нет прямой для пересечения');break;}const r=C.addCross(st,i,j);if(!r.ok)fail(where,r.msg);break;}
      case 'par':{const j=lineIdx(st,x.to);if(j<0){fail(where,'нет прямой '+x.to);break;}const r=C.addPar(st,ptIdx(st,x.through),j);if(!r.ok)fail(where,r.msg);break;}
      case 'sides':if(!sides(st))fail(where,'стороны сечения не проводятся');break;
      case 'solve':case 'demo':if(!solveAll(st))fail(where,'решатель не достроил сечение');break;
      case 'number':{const v=x.value!=null?x.value:C.sectionValue(st,x);
        if(!isFinite(v))fail(where,'не считается ответ');
        if(x.check!=null&&Math.abs(v-x.check)>1e-6)fail(where,`ответ ${v}, а в тексте ${x.check}`);
        console.log(`     ${name}: ответ ${v.toFixed(3)}`);break;}
    }
  });
}
for(const x of lost)fail('порядок курса',x);
{const t=LESSONS.map(l=>l.title);for(const x of new Set(t.filter((v,i)=>t.indexOf(v)!==i)))fail(x,'название урока повторяется');}
// theory question banks
for(const lv in QUIZ)QUIZ[lv].forEach((q,k)=>{if(!(q.correct>=0&&q.correct<q.options.length))fail(`вопрос ${lv}.${k}`,'неверный индекс');if(new Set(q.options.map(o=>o.t)).size!==q.options.length)fail(`вопрос ${lv}.${k}`,'повтор варианта');});
// ответ ручной задачи совпадает с последним числом в её «Решении»
{const num=t=>{t=t.replace(/[°\s]/g,'').replace(/,/g,'.').replace(/·/g,'*').replace(/−/g,'-');if(!/^[-0-9.√/*()]+$/.test(t))return NaN;try{return Function('return '+t.replace(/(\d)√/g,'$1*√').replace(/√(\d+)/g,'Math.sqrt($1)'))();}catch(e){return NaN;}};let n=0,skip=[];
  for(const l of LESSONS)l.steps.forEach((x,k)=>{const y=l.steps[k+1];if(x.type!=='number'||x.value==null||!y||y.title!=='Решение')return;
    const all=y.text.join(' ').split(/[=≈;]|, |: |\. | это | угол | по | равен /).map(q=>num(q.replace(/[а-яё]+/gi,'').trim().replace(/[.,]$/,''))).filter(v=>!isNaN(v));
    if(all.some(v=>Math.abs(v-x.value)<=.006*Math.max(1,Math.abs(x.value))))n++;else skip.push(l.title+': '+x.cond+' → '+x.value+' | '+y.text.join(' '));});
  for(const q of skip)fail('решение не даёт ответа',q);console.log(`Ручные задачи: ${n} решений сверено с ответом`);}
// верный вариант не выдаёт себя длиной
{let n=0;const look=(w,o,c)=>{const L=o.map(x=>String(x.t).length),m=Math.max(...L.filter((_,i)=>i!==c));if(L[c]>30&&L[c]>1.7*m){n++;if(process.argv.includes('-v'))console.log('  длинный верный вариант:',w,'|',o[c].t);}};
  for(const l of LESSONS)for(const x of l.steps)if(x.type==='choice')look(l.title,x.options,x.correct);for(const k in QUIZ)for(const q of QUIZ[k])look('тест '+k,q.options,q.correct);console.log('Верных вариантов заметно длиннее остальных:',n);}
LESSONS.forEach((l,i)=>{
  if(!LEVELS[l.level])fail(l.title,'нет темы '+l.level);
  if(l.quiz){if(l.quiz.levels.some(v=>!QUIZ[v]||QUIZ[v].length<l.quiz.count&&l.quiz.levels.length===1))fail(l.title,'мало вопросов');console.log(`${i+1}. [тема ${l.level+1}] ${l.title}: тест, ${l.quiz.count} вопросов`);return;}
  run(l,`${i+1}. ${l.title}`);
  console.log(`${i+1}. [тема ${l.level+1}] ${l.title}: ${l.steps.length} шагов`);
});
run(PLACEMENT,'Входной тест');
// расчётные задачи: каждый вид на каждой фигуре даёт задачу с точным ответом и разбором
{let n=0;
  for(const t of Object.keys(CALC.GEO))for(const k of CALC.KINDS)for(let i=0;i<25;i++){const g=CALC.make(t,Math.random,[k]);n++;
    if(!g){fail(`расчёт ${t}/${k}`,'нет задачи');break;}
    if(!isFinite(g.value)||!CALC.exact(g.value)||!g.sol.some(x=>x.startsWith('! Ответ')))fail(`расчёт ${t}/${k}`,g.q);}
  for(const f of Object.keys(CALC.P3))for(let i=0;i<40;i++){const g=CALC.make(f);n++;if(!g||!isFinite(g.value)||g.value<=0)fail('задание 3: '+f,g&&g.q);}
  for(let i=0;i<40;i++){const g=CALC.make('vecSum');n++;if(!g||g.correct!==0||new Set(g.options.map(o=>o.t)).size!==3)fail('векторы',g&&g.text);}
  console.log(`Расчётные задачи: ${n} проверено`);}
// режим ЕГЭ: задача решается, обоснование собирается, у пункта б есть ответ
{let n=0;for(let i=0;i<150;i++){const e=JUSTIFY.exam();if(!e){fail('режим ЕГЭ','нет задачи');break;}n++;
  const st=C.newState(C.SOLIDS[e.solid],e.given);if(!st||!solveAll(st)){fail('режим ЕГЭ','не решается');continue;}
  const qs=JUSTIFY.steps(st);if(qs.length<2||qs.some(q=>!(q.correct>=0)||new Set(q.options.map(o=>o.t)).size!==q.options.length))fail('режим ЕГЭ','обоснование: '+e.title);
  if(!(e.value>0&&isFinite(e.value)))fail('режим ЕГЭ','ответ б');}
 console.log(`Режим ЕГЭ: ${n} задач проверено`);}
// банк Практики: каждая задача строится и решается до конца 
{const {BANK}=require('../js/bank.js');let bad=0;
  BANK.forEach((r,i)=>{const S=C.SOLIDS[r[0]];if(!S){bad++;return fail('банк '+i,'нет фигуры '+r[0]);}
    const given=r[3].split(' ').map((s,k)=>s[0]==='v'?{vertex:s.slice(1),name:s.slice(1)}:s[0]==='f'?(([f,u,v])=>({face:+f,uv:[u,v].map(x=>eval(x)),name:'KLM'[k]}))(s.slice(1).split(':')):(([e,t])=>({edge:+e,t:t.split('/').map(Number),name:'KLM'[k]}))(s.slice(1).split(':')));
    const st=C.newState(S,given);if(!st||!solveAll(st)){bad++;fail('банк '+i,r.join(' / '));}
    if(!(r[1]>=1&&r[1]<=7))fail('банк '+i,'ступень вне 1–7');});
  console.log(`Банк Практики: ${BANK.length} задач, ${new Set(BANK.map(r=>r[0])).size} фигур${bad?', ошибок '+bad:''}`);}
console.log(fails?`\nОшибок: ${fails}`:`\nВсё в порядке: ${LESSONS.length} уроков, ${LESSONS.reduce((s,l)=>s+l.steps.length,0)} шагов`);
process.exit(fails?1:0);
