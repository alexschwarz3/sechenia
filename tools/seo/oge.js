// Страницы «Задание N ОГЭ» и общая «Геометрия на ОГЭ». Тексты — oge-data.js; задачи, рисунки и решения — те же, что в тренажёре
// (js/plan3.js): вид задачи собираем с нужными числами (OGE_BUILD), утверждения — S19, доказательства — PRF.
const P=require('../../js/plan.js').PLAN;for(const f of ['plan1','plan2','plan3'])require('../../js/'+f+'.js');
const BUILD=P.OGE_BUILD,T=require('./oge-data.js'),HUB='geometriya-oge';
// «AC = 10» и «sin B» не рвём переносом строки
const nb=s=>String(s).replace(/ ([=:·×]) (?=[\dA-Z½√])/g,'\u00a0$1\u00a0').replace(/(sin|cos|tg) (?=[A-Z])/g,'$1\u00a0');
module.exports=({esc:esc0,CFG,addPage,crumbLD,cap})=>{
  const esc=s=>esc0(nb(s)),pt=n=>n<20?'1 балл':'до 2 баллов',name=t=>`Задание ${t.no} ОГЭ: ${t.name}`;
  const svg=(pic,alt)=>`<figure class="fig"><div class="paper">${pic.replace(/<svg viewBox="([^"]+)" role="img"/,(_,v)=>`<svg viewBox="${v}" class="draw" style="max-height:270px" role="img" aria-label="${esc(alt)}"`)}</div></figure>`;
  const ol=a=>`<ol class="steps">${a.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>`,task=(q,i)=>`<p class="task"${i?' style="margin-top:18px"':''}>${q}</p>`;
  const links=a=>`<ul class="links">${a.map(([u,t])=>`<li><a href="../${u}"><span>${esc(t)}</span></a></li>`).join('')}</ul>`;
  const LD=(p,edu,teaches)=>({'@context':'https://schema.org','@graph':[{'@type':'LearningResource',name:p.h1,description:p.desc,inLanguage:'ru',url:CFG.BASE+p.slug+'/',learningResourceType:edu,educationalLevel:'9 класс',
    teaches,isAccessibleForFree:true,provider:{'@type':'Organization',name:CFG.SITE,url:CFG.BASE}},crumbLD(p)]});
  const NOTE='<p class="note">Номера, типы заданий и баллы — по демоварианту ОГЭ 2026 года на сайте ФИПИ. В 2027 году изменений в математике нет.</p>';
  for(const t of T){
    const k=P.LEVELS.findIndex(l=>l.title.startsWith(`Задание ${t.no}:`)),go=`#tasks=${t.no}`;
    const lessons=P.LESSONS.map((l,i)=>[l,i]).filter(([l])=>l.level===k&&!l.quiz&&/^№ \d+\. /.test(l.title));
    if(k<0||!lessons.length)throw new Error('ОГЭ: нет темы '+t.no);
    const numbers=([id,...a])=>{const r=BUILD[id](...a);return {q:esc(r.q),pic:svg(r.pic,'Рисунок к задаче: '+r.q),sol:ol(r.sol),ans:`<p class="ans"><b>Ответ:</b> ${esc(r.ans)}${/градусах/.test(r.q)?'°':''}</p>`,go:`${go}-${id}`,btn:'Решить такую же'};};
    const state=ids=>{const L=ids.map(id=>{const x=P.S19.find(x=>x.id===id);if(!x)throw new Error('нет утверждения '+id);return x;});
      return {q:`Какие утверждения верны?</p><ol class="method">${L.map(x=>`<li>${esc(x.t)}</li>`).join('')}</ol><p hidden>`,pic:'',sol:ol(L.map(x=>`${x.ok?'Верно':'Неверно'}. ${x.why}`)),ans:`<p class="ans"><b>Ответ:</b> ${L.map((x,i)=>x.ok?i+1:'').join('')}</p>`,go,btn:'Решать такие же'};};
    const proof=id=>{const x=P.PRF[id];return {h:x.t,q:`${esc(x.giv)} Докажи: ${esc(x.pr)}.`,pic:svg(x.pic,'Рисунок к доказательству: '+x.t),sol:ol(x.s.map(s=>`${s[0]}. ${s[1]}.`)),ans:'<p class="ans">Что и требовалось доказать.</p>',go,btn:'Потренироваться на доказательствах'};};
    const ex=t.sets?t.sets.map((s,i)=>({h:'Три утверждения',...state(s)})):t.proofs?t.proofs.map(proof):t.ex.map(([h,...a])=>({h,...numbers(a)}));
    const self=t.selfSets?t.selfSets.map(state):t.selfProofs?t.selfProofs.map(proof):t.self.map(numbers);
    const p={slug:t.slug,kind:'oge',h1:name(t),title:`Задание ${t.no} ОГЭ по математике: ${t.name}, ${t.proofs?'примеры и разбор':'решение и разбор'}`,desc:t.desc,crumbs:[[HUB,'Геометрия на ОГЭ'],[t.slug,`Задание ${t.no}`]]};
    p.body=`<p class="lead">${esc(t.lead)}</p>
<p><a class="btn" href="../${go}">Решать задание ${t.no}</a></p>
<section><h2>Как решать</h2><ol class="method">${t.how.map(x=>`<li>${esc(x)}</li>`).join('')}</ol></section>
${t.rules?`<section><h2>${t.no<23?'Какое правило выбрать':'Какой приём выбрать'}</h2><dl class="req">${t.rules.map(([a,b])=>`<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
${t.no<19?'<p class="note" style="margin:14px 0 0">Часть этих формул есть в справочных материалах: их выдают на экзамене вместе с вариантом.</p>':''}</section>`:''}
${t.traps?`<section><h2>Частые ловушки</h2><p>Все эти утверждения неверные, хотя звучат убедительно.</p><dl class="req" style="grid-template-columns:1fr;gap:2px">${t.traps.map(id=>P.S19.find(x=>x.id===id)).map(x=>{if(!x||x.ok)throw new Error('ловушка');return `<dt style="color:inherit;font-weight:600">${esc(x.t)}</dt><dd style="margin-bottom:12px">${esc(x.why)}</dd>`;}).join('')}</dl></section>`:''}
${t.part2?`<section><h2>За что дают баллы</h2><ul>${t.part2.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`:''}
${ex.map((x,i)=>`<section><h2>${t.proofs?'Доказательство':t.sets?'Пример':'Задача'} ${i+1}${t.sets?'':'. '+esc(x.h)}</h2>
${task(x.q)}
${x.pic}
<h3>${t.proofs?'Доказательство по шагам':'Решение'}</h3>
${x.sol}
${x.ans}
<p style="margin:0"><a class="btn ghost" href="../${x.go}">${x.btn}</a></p>
</section>`).join('\n').replace(/<p hidden><\/p>/g,'')}
<section><h2>Попробуй сам</h2>
${self.map((x,i)=>`${task(x.q,i)}
<details><summary>${t.proofs?'Доказательство':'Решение и ответ'}</summary>${x.pic}${x.sol}${x.ans}</details>`).join('\n').replace(/<p hidden><\/p>/g,'')}
</section>
<section><h2>Частые ошибки</h2><ul>${t.mistakes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>
<section class="cta"><h2>${t.proofs?'Потренируйся на других доказательствах':t.sets?'Потренируйся на других утверждениях':'Потренируйся на новых числах'}</h2>
<p>${t.proofs?'Тренажёр показывает шаг доказательства, а ты выбираешь верную причину. Если ошибся, он объяснит почему.':t.sets?'В тренажёре больше 90 утверждений. После ответа видно, почему каждое верно или неверно.':`В тренажёре задачи на задание ${t.no} не кончаются: числа каждый раз новые, а после ошибки есть подсказка и полное решение.`} Пять задач в день бесплатно.</p>
<div class="row"><a class="btn" href="../${go}">Решать задание ${t.no}</a></div></section>
<section><h2>Уроки по заданию ${t.no}</h2><p>Если правило забылось, начни с короткого урока.${t.paid?' Эти уроки входят в полный доступ.':' Они бесплатные.'}</p>
${links(lessons.map(([l,i])=>[`#lesson-${i+1}`,cap(l.title.replace(/^№ \d+\. /,''))]))}</section>
<section class="rel"><h2>Другие задания по геометрии</h2>${links([[HUB+'/','Вся геометрия на ОГЭ'],...T.filter(x=>x!==t).map(x=>[x.slug+'/',name(x)])])}</section>
${NOTE}`;
    p.ld=LD(p,'Разобранный пример',`Задание ${t.no} ОГЭ по математике`);addPage(p);
  }
  const p={slug:HUB,kind:'oge',h1:'Геометрия на ОГЭ по математике',title:'Геометрия на ОГЭ по математике: задания 15–19 и 23–25 с разбором',
    desc:'Вся геометрия ОГЭ по математике: какие задания, сколько баллов, с чего начать. Разбор каждого номера с рисунками, решениями и тренажёром.',crumbs:[[HUB,'Геометрия на ОГЭ']]};
  p.body=`<p class="lead">Геометрия на ОГЭ — это восемь заданий: пять в первой части и три во второй. Вместе они дают 11 баллов из 31.</p>
<p><a class="btn" href="../#oge">Начать подготовку</a></p>
<section><h2>Какие это задания</h2><dl class="req">${T.map(t=>`<dt>Задание ${t.no}</dt><dd><a href="../${t.slug}/">${cap(t.name)}</a>, ${pt(t.no)}</dd>`).join('')}</dl></section>
<section><h2>Без геометрии не сдать</h2><p>По рекомендациям ФИПИ на 2026 год для тройки нужно не меньше 8 баллов, и хотя бы 2 из них — за геометрию. Если решить только алгебру, этого условия не выполнить.</p><p>Два балла — это, например, два любых номера из 15–19. Готовь с запасом: четыре или пять номеров. Порог на 2027 год уточни у учителя.</p></section>
<section><h2>С чего начать</h2><ol class="method"><li>Задания 15 и 19: треугольники и верные утверждения. Решения короткие, а правила пригодятся дальше.</li><li>Задания 16, 17 и 18: окружность, четырёхугольники и фигуры на клетке.</li><li>Задание 23: первая задача с полным решением.</li><li>Задания 24 и 25: доказательство и сложная задача, когда остальное уже получается.</li></ol></section>
<section><h2>Разбор каждого задания</h2>${links(T.map(t=>[t.slug+'/',name(t)]))}</section>
<section><h2>Чем первая часть отличается от второй</h2><p>В заданиях 15–19 проверяют только ответ: целое число, десятичную дробь или номера утверждений. Рассуждать можно на черновике.</p><p>В заданиях 23–25 нужно записать решение: чертёж, шаги с причинами и ответ. Если ход верный, но есть небольшой недочёт, дают 1 балл из 2.</p></section>
<section class="cta"><h2>Тренажёр по геометрии</h2><p>Выбери ОГЭ и решай по номерам. Числа каждый раз новые, после ошибки есть подсказка и решение. Регистрация не нужна, пять задач в день бесплатно.</p><div class="row"><a class="btn" href="../#oge">Открыть тренажёр</a></div></section>
${NOTE}`;
  p.ld=LD(p,'Подборка заданий','Геометрия на ОГЭ по математике');addPage(p);
};
