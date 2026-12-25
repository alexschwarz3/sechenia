// Страницы для поиска: node tools/seo/build.js
// Строит статические страницы /<адрес>/index.html, sitemap.xml и robots.txt в корне сайта.
// Задачи и шаги берёт у решателя (js/core.js), картинки рисует seo/draw.js — тем же кодом, что живой чертёж.
const fs=require('fs'),path=require('path');
const CFG=require('./config.js');
const {solve,drawData,C}=require('./solve.js');
const {findTasks,toGiven}=require('./tasks.js');
const {SOL,SOLID_ORDER,TYPES,TYPE_ALIAS,POLY,POLY_GEN}=require('./content.js');
const {sq,frac,gcd,areaSteps}=require('./mathx.js');
const DRAW=require('../../seo/draw.js');
const ROOT=path.join(__dirname,'..','..');
const fmt=s=>String(s).replace(/1/g,'₁');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const cap=s=>s[0].toUpperCase()+s.slice(1);
const m=s=>`<span class="m">${esc(fmt(s))}</span>`; // обозначение курсивом

// ---------- условие задачи словами ----------
function ratioWords(g){
  const [a,b,[p,q],n]=g;
  if(p<0)return `${m(n)} лежит на продолжении ребра ${m(a+b)} за точку ${m(a)}, ${m(a+n)} : ${m(a+b)} = ${-p} : ${q}`;
  if(p>q)return `${m(n)} лежит на продолжении ребра ${m(a+b)} за точку ${m(b)}, ${m(b+n)} : ${m(a+b)} = ${p-q} : ${q}`;
  if(2*p===q)return `${m(n)} — середина ребра ${m(a+b)}`;
  return `${m(n)} лежит на ребре ${m(a+b)}, ${m(a+n)} : ${m(n+b)} = ${p} : ${q-p}`;
}
function condText(key,spec,tail,noTask){
  const pts=spec.filter(g=>Array.isArray(g)||g.f);
  const verts=spec.filter(g=>g.vertex);
  const par=spec.find(g=>g.par);
  const parts=pts.map(g=>Array.isArray(g)?ratioWords(g):`${m(g.n)} — центр грани ${m(g.f)}`);
  const via=[...verts.map(g=>g.vertex),...pts.map(g=>Array.isArray(g)?g[3]:g.n)];
  let plane;
  if(par)plane=`плоскостью, проходящей через ${via.length>1?'точки':'точку'} ${via.map(m).join(' и ')} параллельно ${par.par==='line'?'прямой':'плоскости'} ${m(par.pts.join(''))}`;
  else if(verts.length===2){const e=verts.map(g=>g.vertex).join('');plane=`плоскостью, проходящей через ребро ${m(e)} и точку ${m(via[2])}`;}
  else if(verts.length===1)plane=`плоскостью, проходящей через вершину ${m(verts[0].vertex)} и точки ${via.slice(1).map(m).join(' и ')}`;
  else plane=`плоскостью ${m(via.join(''))}`;
  const s=SOL[key];
  const intro=`${esc(fmt(s.cond))} ${parts.length?'Точка '+parts.join('; точка ')+'.':''}`;
  if(noTask)return {intro,plane};
  return `${intro} Постройте сечение ${s.gen} ${plane}${tail||''}.`;
}
const planeShort=spec=>{const par=spec.find(g=>g.par),via=spec.filter(g=>!g.par).map(g=>Array.isArray(g)?g[3]:g.vertex||g.n);
  return par?`через ${via.map(fmt).join(', ')} ∥ ${fmt(par.pts.join(''))}`:`${fmt(via.join(''))}`;};

// ---------- ссылка «открыть этот разбор в тренажёре» (#task= в js/app.js) ----------
const taskLink=(key,spec,title)=>'../#task='+Buffer.from(JSON.stringify({s:key,g:spec,t:title}),'utf8').toString('base64url');

// ---------- чертёж ----------
let figN=0;
function figure(d,opts={}){
  const id='fig'+(++figN),w=360,h=300;
  const fr=DRAW.frame(d,{w,h});fr.sc*=.92; // как у живого чертежа в seo/seo.js
  const svg=DRAW.svg(d,{w,h,fr});
  return `<figure class="fig" data-fig="${id}">
<div class="paper"><svg viewBox="0 0 ${w} ${h}" class="draw" role="img" aria-label="${esc(opts.alt||'Чертёж сечения')}">${svg}</svg></div>
<div class="figbar" hidden><button class="fb-prev" type="button" aria-label="Шаг назад"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><span class="fb-step"></span><button class="fb-next" type="button" aria-label="Шаг вперёд"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button><span class="fb-tip">Крути фигуру пальцем</span></div>
${opts.caption?`<figcaption>${opts.caption}</figcaption>`:''}
<script type="application/json" id="${id}">${JSON.stringify(d)}</script>
</figure>`;
}
function thumb(d){return `<svg viewBox="0 0 120 100" aria-hidden="true" class="draw th">${DRAW.svg(d,{w:120,h:100,label:false})}</svg>`;}

// ---------- шаги решения ----------
function stepsHtml(res,figId){
  return `<ol class="steps" data-for="${figId}">${res.steps.map((s,i)=>`<li data-s="${i+1}"><b>${esc(s.goal)}.</b> ${esc(s.why)}${s.res&&!s.side?` <span class="res">${esc(s.res)}</span>`:''}</li>`).join('')}</ol>`;
}
const answer=res=>`сечение — ${POLY[res.n]||'многоугольник'} ${fmt(res.sectionName)}.`;

// ---------- страница ----------
const pages=[]; // {slug,title,h1,desc,crumbs,body,ld,kind,thumb,group}
const bySlug=new Map();
function addPage(p){if(bySlug.has(p.slug))throw new Error('slug twice '+p.slug);bySlug.set(p.slug,p);pages.push(p);return p;}

function head(p){
  const url=CFG.BASE+p.slug+'/';
  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:locale" content="ru_RU">
<meta property="og:site_name" content="${CFG.SITE}">
<meta property="og:title" content="${esc(p.h1)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${CFG.BASE}icons/icon-512.png">
<meta name="theme-color" content="#f2f2f7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">
<link rel="icon" href="../icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="../icons/apple-touch-icon.png">
<link rel="stylesheet" href="../seo/seo.css?v=${CFG.ASSET_V}">
<script>try{var t=JSON.parse(localStorage.getItem('sech-cfg')||'{}').theme;if(t&&t!=='system')document.documentElement.setAttribute('data-theme',t)}catch(e){}</script>
<script type="application/ld+json">${JSON.stringify(p.ld).replace(/</g,'\\u003c')}</script>
</head>`;
}
const LOGO=`<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" rx="22" fill="#1c1c1e"/><g transform="translate(10 9) scale(.8)"><polygon points="50,14 17.1,33 17.1,71 50,90 82.9,71 82.9,33" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><path d="M50 52L50 14M50 52L17.1 71M50 52L82.9 71" stroke="#fff" stroke-width="7" stroke-linecap="round"/><polygon points="50,31.1 31.9,62.45 68.1,62.45" fill="#f26b3a" stroke="#f26b3a" stroke-width="4" stroke-linejoin="round"/></g></svg>`;
const NAV=[['postroenie-secheniy','Все сечения'],['sechenie-kuba','Куб'],['sechenie-piramidy','Пирамида'],['sechenie-prizmy','Призма'],['zadanie-14-ege','ЕГЭ 14'],['geometriya-oge','ОГЭ']];
// подвал с документами — на всех страницах (в приложении и privacy.html — та же строка руками).
// ФИО и ИНН — только на /kontakty/ и в оферте, в подвал их не ставить (просьба пользователя)
const FOOT_LEGAL=`<p class="foot-links foot-legal"><a href="../tarify/">Тарифы</a> · <a href="../oferta/">Оферта</a> · <a href="../kontakty/">Контакты</a> · <a href="../privacy.html">Политика конфиденциальности</a></p>`;
function page(p){
  const crumbs=p.crumbs.map(([s,t])=>`<a href="../${s}/">${esc(t)}</a>`).join('<span aria-hidden="true">›</span>');
  return `${head(p)}
<body>
<header class="top"><a class="brand" href="../">${LOGO}<span>Сечения</span></a>
<nav class="nav" aria-label="Разделы">${NAV.map(([s,t])=>`<a href="../${s}/"${s===p.slug?' aria-current="page"':''}>${t}</a>`).join('')}</nav>
<a class="btn small" href="../">Тренажёр</a></header>
<main class="wrap">
<nav class="crumbs" aria-label="Путь"><a href="../">Главная</a>${crumbs?'<span aria-hidden="true">›</span>'+crumbs:''}</nav>
<h1>${esc(p.h1)}</h1>
${p.body}
</main>
<footer class="foot"><div class="wrap">
<p class="foot-links">${[...NAV.slice(1),['sechenie-parallelepipeda','Параллелепипед'],['sechenie-tetraedra','Тетраэдр'],['metod-sledov','Метод следов']].map(([s,t])=>`<a href="../${s}/">${t}</a>`).join(' · ')}</p>
<p>«Сечения» — тренажёр по геометрии: темы 7–11 класса, сечения, ОГЭ и ЕГЭ. Решаешь сам, сайт проверяет и показывает решение. Начать можно бесплатно и без регистрации.</p>
${FOOT_LEGAL}
</div></footer>
${p.legal?'':`<script src="../seo/draw.js?v=${CFG.ASSET_V}" defer></script>
<script src="../seo/seo.js?v=${CFG.ASSET_V}" defer></script>`}
<script src="../js/metrika.js?v=${CFG.ASSET_V}" defer></script>
</body>
</html>
`;
}
const crumbLD=p=>({'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Сечения',item:CFG.BASE},...p.crumbs.map(([s,t],i)=>({'@type':'ListItem',position:i+2,name:t,item:CFG.BASE+s+'/'}))]});
function articleLD(p,res,cond){
  const g=[{'@type':'LearningResource',name:p.h1,description:p.desc,inLanguage:'ru',url:CFG.BASE+p.slug+'/',learningResourceType:'Разобранный пример',
    educationalLevel:'10–11 класс',teaches:p.teaches||'Построение сечений многогранников',isAccessibleForFree:true,
    provider:{'@type':'Organization',name:CFG.SITE,url:CFG.BASE}},crumbLD(p)];
  if(res)g.push({'@type':'HowTo',name:p.h1+': пример',description:cond.replace(/<[^>]+>/g,''),inLanguage:'ru',
    step:res.steps.map((s,i)=>({'@type':'HowToStep',position:i+1,name:s.goal,text:s.why}))});
  return {'@context':'https://schema.org','@graph':g};
}

// блоки страницы
const cta=cond=>`<section class="cta" id="svoya">
<h2>Вставь свою задачу — построим</h2>
<p>Скопируй условие из учебника или домашки. Тренажёр построит сечение по шагам и объяснит каждый, а потом даст построить самому.</p>
<form class="solve" action="../" data-solve>
<label class="vh" for="t-${figN}">Условие задачи</label>
<textarea id="t-${figN}" name="t" rows="3" placeholder="${esc(cond.replace(/<[^>]+>/g,''))}"></textarea>
<div class="row"><button class="btn" type="submit">Построить сечение</button><a class="btn ghost" href="../#practice">Потренироваться</a></div>
</form>
</section>`;
const listLinks=(items,short)=>`<ul class="links">${items.map(x=>`<li><a href="../${x.slug}/"${short&&x.label?` title="${esc(x.h1)}"`:''}>${x.thumb||''}<span>${esc(short&&x.label||x.h1)}</span></a></li>`).join('')}</ul>`;
function practiceBlock(key,t){
  if(!t)return '';
  const cond=condText(key,t.spec);
  return `<section><h2>Попробуй сам</h2>
<p class="task">${cond}</p>
<details><summary>Ответ</summary><p>${esc(cap(answer(t.res)))} Построение — ${t.res.steps.length} ${stepsWord(t.res.steps.length)}${t.res.steps.some(s=>s.trace)?', понадобится след':''}${t.res.steps.some(s=>s.par)?', понадобится параллельная прямая':''}.</p>
<p><a class="btn ghost" href="${taskLink(key,t.spec,'Попробуй сам')}">Разобрать в тренажёре</a></p></details>
</section>`;
}
const stepsWord=n=>n%10===1&&n%100!==11?'шаг':n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'шага':'шагов';
function exampleBlock(key,t,opts={}){
  const S=t.res.st.solid,d=drawData(t.res),cond=opts.cond||condText(key,t.spec);
  const fig=figure(d,{alt:`${cap(SOL[key]?SOL[key].name:'фигура')}, сечение — ${POLY[t.res.n]} ${fmt(t.res.sectionName)}`,caption:`Сечение ${fmt(t.res.sectionName)} — ${POLY[t.res.n]}. Нажми на шаг решения, чтобы увидеть, как оно строилось.`});
  const id='fig'+figN;
  return {cond,html:`<section><h2>${opts.title||'Разберём пример'}</h2>
<p class="task">${cond}</p>
${fig}
<h3>Решение</h3>
${stepsHtml(t.res,id)}
<p class="ans"><b>Ответ:</b> ${esc(answer(t.res))}</p>
${opts.extra||''}
<p><a class="btn" href="${taskLink(key,t.spec,opts.linkTitle||'Пример')}">Открыть разбор в тренажёре</a> <span class="note">там можно крутить фигуру и построить самому</span></p>
</section>`,d};
}

// ---------- 1. фигура × тип ----------
const typeOf=(key,ty)=>({...TYPES[ty],...((TYPE_ALIAS[key]||{})[ty]||{})});
const HUBS={'sechenie-kuba':'Сечения куба','sechenie-parallelepipeda':'Сечения параллелепипеда','sechenie-tetraedra':'Сечения тетраэдра','sechenie-piramidy':'Сечения пирамиды','sechenie-prizmy':'Сечения призмы'};
const MAIN=['postroenie-secheniy','Построение сечений'];
const TYPE_ORDER=['tri','mid','edge','parl','parp','vert'];
const solidPages={};
for(const key of SOLID_ORDER){
  const s=SOL[key];solidPages[key]=[];
  for(const ty of TYPE_ORDER){
    const T=typeOf(key,ty),tasks=findTasks(key,ty);
    if(!tasks.length){console.warn('нет задачи',key,ty);continue;}
    const [t1,t2]=tasks,slug=`sechenie-${s.slug}-${T.slug}`;
    const h1=`Сечение ${s.genH||s.gen} ${T.h}`;
    const ex=exampleBlock(key,t1,{linkTitle:h1});
    const n=t1.res.n,k=t1.res.steps.length;
    const p={slug,kind:'article',solid:key,type:ty,h1,group:s.hub,
      title:`${cap(T.short.toLowerCase()==='через три точки'?`Сечение ${s.gen} через три точки`:`Сечение ${s.gen} ${T.h}`)}: построение по шагам`,
      desc:`Как построить сечение ${s.gen} ${T.h}: правило, разобранный пример (${POLY[n]}, ${k} ${stepsWord(k)}) с чертежом и задача для самопроверки. Вставь свою задачу — построим.`,
      crumbs:[MAIN,[s.hub,HUBS[s.hub]],[slug,cap(T.h)]],teaches:`Построение сечения ${s.gen} ${T.h}`};
    p.thumb=thumb(ex.d);p.label=cap(T.h);
    p.body=`<p class="lead">${esc(T.lead)}</p>
<section><h2>Как строить</h2>
<ol class="method">${T.method.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
<p>${esc(s.fam==='pyr'?T.pyr:T.prism)}</p>
</section>
${ex.html}
${cta(ex.cond)}
${practiceBlock(key,t2)}
<section><h2>Частые ошибки</h2><ul>${T.mistakes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>
<section><h2>Про ${s.name.split(' ').pop()==='куб'?'куб':esc(s.name)}</h2><p>${esc(s.facts)}</p></section>
<!--related-->`;
    p.ld=articleLD(p,t1.res,ex.cond);
    addPage(p);solidPages[key].push(p);
  }
}

// ---------- 2. площадь сечения: настоящие размеры, решение с формулами ----------
const NG=(n,R,y,rot=0)=>Array.from({length:n},(_,k)=>{const t=Math.PI*(2*k-1)/n+rot;return [R*Math.sin(t),y,R*Math.cos(t)];});
const L6=['A','B','C','D','E','F'];
function prismSolid(key,base,h){const V={};base.forEach((p,k)=>{V[L6[k]]=[p[0],0,p[2]];V[L6[k]+'1']=[p[0],h,p[2]];});return C.buildSolid(key,{title:C.SOLID_DEFS[key].title,V,F:C.SOLID_DEFS[key].F,type:'prism'});}
function pyrSolid(key,base,apex){const V={};base.forEach((p,k)=>V[L6[k]]=p);V.S=apex;return C.buildSolid(key,{title:C.SOLID_DEFS[key].title,V,F:C.SOLID_DEFS[key].F,type:'pyramid'});}
const reg=(n,a)=>a/(2*Math.sin(Math.PI/n));
const AREA=[
  {slug:'ploshchad-secheniya-kuba',key:'cube',h1:'Площадь сечения куба',solid:()=>prismSolid('cube',NG(4,reg(4,4),0),4),
    spec:[{vertex:'A',name:'A'},{vertex:'C',name:'C'},['B1','C1',[1,2],'M']],
    cond:`Ребро куба ${m('ABCDA1B1C1D1')} равно 4, ${m('M')} — середина ребра ${m('B1C1')}. Постройте сечение куба плоскостью ${m('ACM')} и найдите его площадь.`,
    lens:['{AC} — диагональ квадрата ABCD со стороной 4: AC = 4√2.','{NM} — средняя линия треугольника A₁B₁C₁: NM = ½·A₁C₁ = 2√2.','{AN}, {CM} — гипотенузы прямоугольных треугольников AA₁N и CC₁M: AN = √(AA₁² + A₁N²) = √(16 + 4) = 2√5, CM — так же.']},
  {slug:'ploshchad-secheniya-parallelepipeda',key:'box',h1:'Площадь сечения параллелепипеда',solid:()=>prismSolid('box',[[-3,0,4],[3,0,4],[3,0,-4],[-3,0,-4]],5),
    spec:[{vertex:'A',name:'A'},{vertex:'C',name:'C'},{vertex:'C1',name:'C1'}],
    cond:`В прямоугольном параллелепипеде ${m('ABCDA1B1C1D1')} ${m('AB')} = 6, ${m('AD')} = 8, ${m('AA1')} = 5. Постройте сечение плоскостью ${m('ACC1')} и найдите его площадь.`,
    lens:['{AC} — диагональ прямоугольника ABCD: AC = √(AB² + BC²) = √(36 + 64) = 10.','{CC1} — боковое ребро: CC₁ = AA₁ = 5. Боковое ребро перпендикулярно основанию, поэтому угол ACC₁ прямой.']},
  {slug:'ploshchad-secheniya-tetraedra',key:'tetra',h1:'Площадь сечения тетраэдра',solid:()=>pyrSolid('tetra',NG(3,reg(3,6),0,Math.PI/6),[0,6*Math.sqrt(2/3),0]),
    spec:[{vertex:'A',name:'A'},{vertex:'B',name:'B'},['S','C',[1,2],'M']],
    cond:`Все рёбра тетраэдра ${m('SABC')} равны 6, ${m('M')} — середина ребра ${m('SC')}. Постройте сечение плоскостью ${m('ABM')} и найдите его площадь.`,
    lens:['{AB} = 6 — ребро тетраэдра.','{AM}, {BM} — медианы правильных треугольников SAC и SBC со стороной 6, а медиана правильного треугольника равна его высоте: AM = BM = 6·√3/2 = 3√3.']},
  {slug:'ploshchad-secheniya-piramidy',key:'pyr4',h1:'Площадь сечения пирамиды',solid:()=>pyrSolid('pyr4',NG(4,reg(4,8),0),[0,6,0]),
    spec:[['S','A',[1,2],'K'],{par:'plane',pts:['A','B','C','D']}],
    cond:`В правильной четырёхугольной пирамиде ${m('SABCD')} сторона основания равна 8. Через середину ${m('K')} ребра ${m('SA')} проведена плоскость, параллельная основанию. Постройте сечение и найдите его площадь.`,
    lens:['Плоскость параллельна основанию, поэтому в каждой боковой грани сторона сечения параллельна стороне основания. K — середина SA, значит, стороны сечения — средние линии боковых граней.','Каждая сторона сечения равна половине стороны основания: 8 : 2 = 4. Сечение подобно основанию с коэффициентом k = SK : SA = ½, поэтому S = S(ABCD)·k² = 64·¼ — проверим по формуле.']},
  {slug:'ploshchad-secheniya-pravilnoy-treugolnoy-piramidy',key:'pyr3',h1:'Площадь сечения правильной треугольной пирамиды',solid:()=>pyrSolid('pyr3',NG(3,reg(3,6),0,Math.PI/6),[0,2,0]),
    spec:[{vertex:'A',name:'A'},{vertex:'B',name:'B'},['S','C',[1,2],'M']],
    cond:`В правильной треугольной пирамиде ${m('SABC')} сторона основания равна 6, а боковое ребро равно 4. ${m('M')} — середина ребра ${m('SC')}. Постройте сечение пирамиды плоскостью ${m('ABM')} и найдите его площадь.`,
    lens:['{AB} = 6 — сторона основания.','{AM} — медиана треугольника SAC (SA = SC = 4, AC = 6). По формуле медианы: AM² = (2·SA² + 2·AC² − SC²)/4 = (32 + 72 − 16)/4 = 22, AM = √22. Так же BM = √22.']},
  {slug:'ploshchad-secheniya-prizmy',key:'prism',h1:'Площадь сечения призмы',solid:()=>prismSolid('prism',NG(3,reg(3,4),0,Math.PI/6),3),
    spec:[{vertex:'A',name:'A'},{vertex:'B',name:'B'},{vertex:'C1',name:'C1'}],
    cond:`В правильной треугольной призме ${m('ABCA1B1C1')} сторона основания равна 4, боковое ребро равно 3. Постройте сечение плоскостью ${m('ABC1')} и найдите его площадь.`,
    lens:['{AB} = 4 — сторона основания.','{AC1}, {BC1} — диагонали боковых граней-прямоугольников 4 × 3: AC₁ = BC₁ = √(16 + 9) = 5.']},
  {slug:'ploshchad-secheniya-chetyrehugolnoy-prizmy',key:'prism4',h1:'Площадь сечения правильной четырёхугольной призмы',solid:()=>prismSolid('prism4',NG(4,reg(4,4),0),6),
    spec:[{vertex:'B',name:'B'},{vertex:'D',name:'D'},{vertex:'A1',name:'A1'}],
    cond:`В правильной четырёхугольной призме ${m('ABCDA1B1C1D1')} сторона основания равна 4, боковое ребро равно 6. Постройте сечение плоскостью ${m('A1BD')} и найдите его площадь.`,
    lens:['{BD} — диагональ квадрата ABCD: BD = 4√2.','{A1B}, {A1D} — диагонали боковых граней 4 × 6: A₁B = A₁D = √(16 + 36) = 2√13.']},
  {slug:'ploshchad-secheniya-shestiugolnoy-prizmy',key:'prism6',h1:'Площадь сечения правильной шестиугольной призмы',solid:()=>prismSolid('prism6',NG(6,2,0),5),
    spec:[{vertex:'A',name:'A'},{vertex:'D',name:'D'},{vertex:'D1',name:'D1'}],
    cond:`В правильной шестиугольной призме ${m('ABCDEFA1B1C1D1E1F1')} сторона основания равна 2, боковое ребро равно 5. Постройте сечение плоскостью ${m('ADD1')} и найдите его площадь.`,
    lens:['{AD} — большая диагональ правильного шестиугольника, она равна двум его сторонам: AD = 4.','{DD1} — боковое ребро: DD₁ = 5, оно перпендикулярно основанию.']},
  {slug:'sechenie-kuba-cherez-diagonal',key:'cube',h1:'Сечение куба через диагональ',solid:()=>prismSolid('cube',NG(4,reg(4,4),0),4),
    spec:[{vertex:'B',name:'B'},{vertex:'D1',name:'D1'},['A','A1',[1,2],'K']],
    cond:`Ребро куба ${m('ABCDA1B1C1D1')} равно 4, ${m('K')} — середина ребра ${m('AA1')}. Постройте сечение куба плоскостью, проходящей через диагональ ${m('BD1')} и точку ${m('K')}, и найдите его площадь.`,
    lens:['Сечение пересекает противоположные грани по параллельным прямым, поэтому четвёртая вершина — середина ребра CC₁, а все стороны равны √(4² + 2²) = 2√5.','{BD1} — диагональ куба: BD₁ = 4√3.','{KN} — вторая диагональ сечения, она равна диагонали грани: KN = 4√2.'],
    intro:'Диагональ куба соединяет противоположные вершины, например B и D₁. Плоскость через диагональ и середину бокового ребра режет куб по ромбу — это классика ЕГЭ.'}
];
const areaPages=[];
for(const A of AREA){
  const S=A.solid(),given=toGiven(S,A.spec),res=solve(S,given);
  if(!res)throw new Error('не решается '+A.slug);
  const st=res.st,P=n=>{const q=st.points.find(q=>q.name===n);if(!q)throw new Error(A.slug+': нет точки '+n);return q.p;};
  const dist=(a,b)=>Math.hypot(...[0,1,2].map(i=>P(a)[i]-P(b)[i]));
  // {AC} — длина отрезка с проверкой: число в тексте должно совпасть с геометрией
  // {AC} — отрезок: в тексте должна стоять его настоящая длина (проверяем по геометрии)
  const lens=A.lens.map(x=>x.replace(/\{([A-Z]1?)([A-Z]1?)\}/g,(_,a,b)=>{const v=sq(dist(a,b));if(!x.includes(v))throw new Error(A.slug+': '+a+b+' = '+v+', а в тексте: '+x);return fmt(a+b);}));
  const nm=st.truth.map(t=>fmt(st.points[C.findPoint(st,t)].name));
  const k0=nm.indexOf(fmt(A.spec.find(g=>!g.par).name||A.spec[0][3])),T=k0>0?[...st.truth.slice(k0),...st.truth.slice(0,k0)]:st.truth,N=k0>0?[...nm.slice(k0),...nm.slice(0,k0)]:nm;
  const ar=areaSteps(T,N);if(!ar)throw new Error('нет формулы площади '+A.slug);
  const d=drawData(res);
  const key=A.key,s=SOL[key];
  const fig=figure(d,{alt:`${cap(s.name)}: сечение ${N.join('')} — ${ar.shape}`,caption:`Сечение ${N.join('')} — ${ar.shape}.`});const id='fig'+figN;
  const p={slug:A.slug,kind:'article',solid:key,type:'area',h1:A.h1,group:s.hub,
    title:`${A.h1}: пример с решением`,
    desc:`${A.h1}: строим сечение по шагам и считаем площадь по формуле (${ar.shape}). Ответ ${sq(ar.S)}. Разбор с чертежом и тренажёр для своей задачи.`,
    crumbs:[MAIN,[s.hub,HUBS[s.hub]],[A.slug,A.h1]],teaches:'Площадь сечения многогранника'};
  p.thumb=thumb(d);
  p.body=`<p class="lead">${esc(A.intro||'Площадь сечения находят в два шага: сначала строят сечение и понимают, какая это фигура, потом считают её стороны из прямоугольных треугольников на гранях и берут формулу площади.')}</p>
<section><h2>Задача</h2><p class="task">${A.cond}</p>${fig}</section>
<section><h2>Построение</h2>${stepsHtml(res,id)}</section>
<section><h2>Площадь</h2>
<ol class="method">${lens.map(x=>`<li>${esc(x)}</li>`).join('')}${ar.lines.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
<p class="ans"><b>Ответ:</b> ${sq(ar.S)}.</p>
<p><a class="btn" href="${taskLink(key,A.spec,A.h1)}">Построить в тренажёре</a></p>
</section>
<section><h2>Как считать площадь сечения</h2><ul>
<li>Сначала определи форму: стороны в параллельных гранях параллельны — ищи трапецию, параллелограмм, прямоугольник.</li>
<li>Длины сторон бери из прямоугольных треугольников на гранях: ребро + отрезок ребра → гипотенуза.</li>
<li>Если сечение параллельно основанию пирамиды, площадь равна площади основания, умноженной на k², где k — коэффициент подобия.</li>
<li>Для неудобных фигур есть общий путь: S(сечения) = S(проекции) / cos φ, где φ — угол между плоскостью сечения и плоскостью проекции.</li></ul></section>
${cta(A.cond)}
<!--related-->`;
  p.ld=articleLD(p,res,A.cond);
  addPage(p);areaPages.push(p);
}

// ---------- 3. формы сечения куба ----------
const SHAPES=[
  {n:3,slug:'sechenie-kuba-treugolnik',h1:'Сечение куба — треугольник',lead:'Сечение куба — треугольник, когда плоскость отсекает от куба один угол: она пересекает три ребра, выходящие из одной вершины (или проходит через вершины). Самый частый случай — плоскость через три точки на рёбрах при одной вершине.',
    more:'Треугольник в сечении куба всегда остроугольный: прямого и тупого угла в нём не бывает. Если отрезки на рёбрах от вершины равны, треугольник правильный.'},
  {n:4,slug:'sechenie-kuba-chetyrehugolnik',h1:'Сечение куба — четырёхугольник',lead:'Сечение куба — четырёхугольник, когда плоскость пересекает четыре грани. Две из них часто параллельны, тогда две стороны сечения параллельны и получается трапеция или параллелограмм (прямоугольник, ромб, квадрат).',
    more:'Квадрат получается, если плоскость параллельна грани. Прямоугольник — если плоскость параллельна ребру. Ромб — сечение через диагональ куба и середины противоположных рёбер.'},
  {n:5,slug:'sechenie-kuba-pyatiugolnik',h1:'Сечение куба — пятиугольник',lead:'Сечение куба — пятиугольник, когда плоскость пересекает пять граней из шести. В пятиугольнике две пары сторон лежат в параллельных гранях, поэтому они попарно параллельны.',
    more:'Правильного пятиугольника в сечении куба не бывает: у него нет параллельных сторон, а у сечения куба они обязательно есть.'},
  {n:6,slug:'sechenie-kuba-shestiugolnik',h1:'Сечение куба — шестиугольник',lead:'Сечение куба — шестиугольник, когда плоскость пересекает все шесть граней. Его противоположные стороны лежат в параллельных гранях и потому параллельны.',
    more:'Самый известный случай — плоскость через середины шести рёбер: получается правильный шестиугольник. Его сторона равна a√2/2, площадь — 3√3·a²/4.'}
];
const shapePages=[];
for(const sh of SHAPES){
  let t;
  if(sh.n===6){const spec=[['A','B',[1,2],'K'],['B','C',[1,2],'L'],['C','C1',[1,2],'M']];t={spec,res:solve(C.SOLIDS.cube,toGiven(C.SOLIDS.cube,spec))};}
  else t=findTasks('cube','tri',{n:sh.n,salt:'shape'})[0]||findTasks('cube','mid',{n:sh.n,salt:'shape'})[0];
  if(!t)throw new Error('нет задачи '+sh.slug);
  const ex=exampleBlock('cube',t,{linkTitle:sh.h1});
  const p={slug:sh.slug,kind:'article',solid:'cube',type:'shape',h1:sh.h1,group:'sechenie-kuba',
    title:`${sh.h1}: когда получается и как построить`,
    desc:`Когда сечение куба — ${POLY[sh.n]}, как его построить и чем он особенный. Разобранный пример по шагам с чертежом. Вставь свою задачу — построим.`,
    crumbs:[MAIN,['sechenie-kuba','Сечения куба'],[sh.slug,cap(POLY[sh.n])]],teaches:'Сечения куба'};
  p.thumb=thumb(ex.d);
  p.body=`<p class="lead">${esc(sh.lead)}</p>
${ex.html}
<section><h2>Что ещё важно</h2><p>${esc(sh.more)}</p><p>Больше шести сторон у сечения куба не бывает: у куба шесть граней, а в каждой грани лежит не больше одной стороны сечения.</p></section>
${cta(ex.cond)}
<!--related-->`;
  p.ld=articleLD(p,t.res,ex.cond);
  addPage(p);shapePages.push(p);
}

// ---------- 4. приёмы и особые случаи ----------
const SPECIAL=[
  {slug:'metod-sledov',key:'pyr4',type:'tri',salt:'sled',h1:'Метод следов: построение сечений',crumb:'Метод следов',
    lead:'След — это прямая, по которой плоскость сечения пересекает плоскость грани (чаще всего основания). На чертеже его находят по точкам: продлевают сторону сечения и ребро, лежащие в одной плоскости, до пересечения. Через след плоскость сечения «переходит» в грань, где своих точек ещё нет.',
    method:['Возьми две точки сечения, лежащие в плоскости одной грани, и проведи через них прямую.','Продли ребро этой грани, которое лежит в той же плоскости, до пересечения с прямой: получилась точка следа.','Точка следа лежит и в соседней грани. Соедини её с точкой сечения в этой грани — получишь новую сторону.','Найди пересечения с рёбрами и замкни сечение.'],
    more:'Метод следов работает в любом многограннике. В призме его часто сокращают параллельные грани, в пирамиде без следа обычно не обойтись.'},
  {slug:'metod-vnutrennego-proektirovaniya',key:'pyr4',type:'face',salt:'inner',opts:{inner:true},h1:'Метод внутреннего проектирования',crumb:'Внутреннее проектирование',
    lead:'Когда точки сечения лежат на боковых рёбрах или гранях и след построить неудобно, помогает внутреннее проектирование: точки проецируют на основание (из вершины пирамиды или параллельно боковым рёбрам призмы), находят вспомогательную точку в основании и «поднимают» её обратно в плоскость сечения.',
    method:['Спроецируй точки сечения на основание: в пирамиде — прямыми из вершины S, в призме — параллельно боковым рёбрам.','В основании соедини проекции и найди точку пересечения вспомогательных прямых.','Подними найденную точку обратно: она лежит на прямой между двумя точками сечения.','Через неё проведи прямую к третьей точке до бокового ребра — получишь недостающую вершину сечения.'],
    more:'Этот метод длиннее метода следов, зато все построения идут внутри фигуры и точки не улетают далеко за чертёж.'},
  {slug:'sechenie-kuba-tochka-v-grani',key:'cube',type:'face',salt:'grani',h1:'Сечение куба через точку в грани',crumb:'Точка в грани',
    lead:'Точка может лежать не на ребре, а внутри грани. Тогда её соединяют только с точками той же грани, а чтобы выйти к рёбрам, проводят прямую через неё и другую точку сечения в плоскости этой грани.',
    method:['Найди, в какой грани лежит точка, и какие ещё точки сечения есть в этой грани или её плоскости.','Проведи через них прямую и отметь, где она пересекает рёбра грани.','Используй параллельные грани: в противоположной грани сторона сечения параллельна построенной.','Замкни сечение.'],
    more:'Чаще всего точку в грани задают как центр грани — точку пересечения её диагоналей.'},
  {slug:'sechenie-kuba-tochka-na-prodolzhenii-rebra',key:'cube',type:'ext',salt:'prod',h1:'Сечение куба: точка на продолжении ребра',crumb:'Точка на продолжении ребра',
    lead:'Иногда одна из точек лежит вне куба — на продолжении ребра. Это почти готовый след: точка лежит в плоскостях обеих граней, которые содержат это ребро, поэтому её сразу можно соединять с точками сечения в этих гранях.',
    method:['Отметь точку на продолжении ребра: она лежит в плоскостях двух граней с этим ребром.','Соедини её с точкой сечения в одной из этих граней и найди пересечения с рёбрами.','Дальше строй как обычно: параллельные грани и следы.','Сама точка вне куба вершиной сечения не будет — вершины лежат только на рёбрах.'],
    more:'Частая ошибка — считать точку на продолжении вершиной сечения. Сечение — часть плоскости внутри многогранника.'}
];
const specialPages=[];
for(const X of SPECIAL){
  const t=findTasks(X.key,X.type,{salt:X.salt,...(X.opts||{}),tries:X.opts&&X.opts.inner?3000:900})[0];
  if(!t){console.warn('нет задачи',X.slug);continue;}
  const ex=exampleBlock(X.key,t,{linkTitle:X.h1});
  const hub=X.slug.startsWith('metod')?MAIN:['sechenie-kuba','Сечения куба'];
  const p={slug:X.slug,kind:'article',solid:X.key,type:X.type,h1:X.h1,group:hub[0],
    title:`${X.h1} — правило и пример по шагам`,
    desc:`${X.h1}: правило простыми словами и разобранный пример (${POLY[t.res.n]}, ${t.res.steps.length} ${stepsWord(t.res.steps.length)}) с чертежом. Вставь свою задачу — построим.`,
    crumbs:hub===MAIN?[MAIN,[X.slug,X.crumb]]:[MAIN,hub,[X.slug,X.crumb]],teaches:X.h1};
  p.thumb=thumb(ex.d);
  p.body=`<p class="lead">${esc(X.lead)}</p>
<section><h2>Как строить</h2><ol class="method">${X.method.map(x=>`<li>${esc(x)}</li>`).join('')}</ol><p>${esc(X.more)}</p></section>
${ex.html}
${cta(ex.cond)}
<!--related-->`;
  p.ld=articleLD(p,t.res,ex.cond);
  addPage(p);specialPages.push(p);
}

// ---------- 5. задание 14 ЕГЭ: а) построить, б) отношение — методом координат ----------
const EGE=[
  {slug:'zadanie-14-ege-sechenie-kuba',key:'cube',h1:'Задание 14 ЕГЭ: сечение куба',crumb:'Сечение куба',size:'Пусть ребро куба равно 12',
    coords:{A:[0,0,0],B:[12,0,0],C:[12,12,0],D:[0,12,0],A1:[0,0,12],B1:[12,0,12],C1:[12,12,12],D1:[0,12,12]}},
  {slug:'zadanie-14-ege-sechenie-parallelepipeda',key:'box',h1:'Задание 14 ЕГЭ: сечение параллелепипеда',crumb:'Сечение параллелепипеда',size:'Пусть AB = 12, AD = 8, AA₁ = 6',
    coords:{A:[0,0,0],B:[12,0,0],C:[12,8,0],D:[0,8,0],A1:[0,0,6],B1:[12,0,6],C1:[12,8,6],D1:[0,8,6]}},
  {slug:'zadanie-14-ege-sechenie-prizmy',key:'prism4',h1:'Задание 14 ЕГЭ: сечение призмы',crumb:'Сечение призмы',size:'Пусть сторона основания равна 12, боковое ребро — 24',
    coords:{A:[0,0,0],B:[12,0,0],C:[12,12,0],D:[0,12,0],A1:[0,0,24],B1:[12,0,24],C1:[12,12,24],D1:[0,12,24]}},
  {slug:'zadanie-14-ege-sechenie-piramidy',key:'pyr4',h1:'Задание 14 ЕГЭ: сечение пирамиды',crumb:'Сечение пирамиды',size:'Пусть сторона основания равна 12, высота — 6',fr:[[1,3],[1,2],[2,3]],
    coords:{A:[0,0,0],B:[12,0,0],C:[12,12,0],D:[0,12,0],S:[6,6,6]}}
];
const vec=(a,b)=>[b[0]-a[0],b[1]-a[1],b[2]-a[2]];
const crossI=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dotI=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const num=x=>{const f=frac(x);if(!f)return String(x);return f[1]===1?String(f[0]).replace('-','−'):`${f[0]<0?'−':''}${Math.abs(f[0])}/${f[1]}`;};
const planeEq=(n,d)=>{let o='';['x','y','z'].forEach((v,i)=>{const c=n[i];if(!c)return;const a=Math.abs(c);o+=(o?(c<0?' − ':' + '):(c<0?'−':''))+(a===1?'':a)+v;});return o+' = '+String(d).replace('-','−');};
const pt=v=>`(${v.map(num).join('; ')})`;
const egePages=[];
for(const X of EGE){
  // задача: три точки, решение со следом; б) спрашивает про ребро, на котором вершину сечения строили
  const S=C.SOLIDS[X.key];let pick=null;
  for(const t of findTasks(X.key,'tri',{salt:'ege',tries:1500}).concat(findTasks(X.key,'tri',{salt:'ege2',tries:1500}))){
    if(X.fr&&t.spec.some(g=>!X.fr.some(f=>f[0]*g[2][1]===f[1]*g[2][0])))continue;
    const st=t.res.st,given=new Set(t.spec.map(g=>g[3]));
    const built=st.truth.map(p=>st.points[C.findPoint(st,p)]).filter(q=>!given.has(q.name)&&q.kind==='built');
    for(const q of built){const e=S.edges.find(e=>{const A=S.V[e.a],B=S.V[e.b],AB=vec(A,B),AQ=vec(A,q.p);return Math.hypot(...crossI(AB,AQ))<1e-6;});
      if(e){pick={t,q,e};break;}}
    if(pick)break;
  }
  if(!pick){console.warn('нет задачи',X.slug);continue;}
  const {t,q,e}=pick,co=X.coords,[ea,eb]=[e.a,e.b].sort((a,b)=>(a==='S'?-1:b==='S'?1:a.length-b.length||a.localeCompare(b)));
  const P=g=>{const [a,b,[p,qq]]=g;return co[a].map((x,i)=>x+(co[b][i]-x)*p/qq);};
  const [K,L,M]=t.spec.map(P),nm=t.spec.map(g=>g[3]);
  let n=crossI(vec(K,L),vec(K,M));const fr=n.map(x=>frac(x)),den=fr.reduce((a,f)=>a*f[1]/gcd(a,f[1]),1);n=n.map(x=>Math.round(x*den));
  let g=n.reduce((a,x)=>gcd(a,x),0);n=n.map(x=>x/g);if(n.find(x=>x!==0)<0)n=n.map(x=>-x);
  const d=dotI(n,K),X0=co[ea],dir=vec(co[ea],co[eb]),tt=(d-dotI(n,X0))/dotI(n,dir);
  const rf=frac(tt),r1=rf[0],r2=rf[1]-rf[0],rg=gcd(r1,r2);
  const ratio=`${r1/rg} : ${r2/rg}`;
  // проверка: координатный ответ совпадает с решателем
  const sv=C.sectionValue(t.res.st,{ask:'ratio',of:ea+eb});if(Math.abs(sv-tt/(1-tt))>1e-6)throw new Error('ЕГЭ: отношение не сходится '+X.slug+' '+sv+' '+tt);
  const Q=fmt(q.name),ct=condText(X.key,t.spec,'',true),cond=condText(X.key,t.spec);
  const condFull=`${ct.intro}</p><p class="task">а) Постройте сечение пирамиды ${ct.plane}.<br>б) В каком отношении эта плоскость делит ребро ${m(ea+eb)}?`.replace('пирамиды',X.key==='pyr4'?'пирамиды':X.key==='cube'?'куба':X.key==='box'?'параллелепипеда':'призмы');
  const ex=exampleBlock(X.key,t,{cond:condFull,title:'Задача',linkTitle:X.h1,extra:`<h3>б) Отношение — методом координат</h3>
<ol class="method">
<li>${esc(X.size)} — отношение от размеров не зависит. Начало координат в ${m('A')}, ось x вдоль ${m('AB')}, y вдоль ${m('AD')}, z ${X.key==='pyr4'?'вверх':'вдоль '+m('AA1')}.</li>
<li>Координаты: ${nm.map((x,i)=>`${m(x)}${pt([K,L,M][i])}`).join(', ')}.</li>
<li>Векторы: ${m(nm[0]+nm[1])} = ${pt(vec(K,L))}, ${m(nm[0]+nm[2])} = ${pt(vec(K,M))}. Нормаль к плоскости — их векторное произведение, после сокращения n = ${pt(n)}.</li>
<li>Уравнение плоскости: ${planeEq(n,d)} (подставили ${m(nm[0])}).</li>
<li>Точка ребра ${m(ea+eb)}: ${m(ea)} + t·${m(ea+eb)} = ${pt(X0)} + t·${pt(dir)}. Подставляем в уравнение: t = ${num(tt)}.</li>
<li>Значит, ${m(ea+Q)} : ${m(Q+eb)} = ${num(tt)} : ${num(1-tt)} = ${ratio}.</li>
</ol>
<p class="ans"><b>Ответ:</b> б) ${ratio}, считая от вершины ${m(ea)}.</p>`});
  const p={slug:X.slug,kind:'article',solid:X.key,type:'ege',h1:X.h1,group:'zadanie-14-ege',
    title:`${X.h1} — полное решение`,
    desc:`${X.h1}: а) строим сечение по шагам с обоснованием, б) находим отношение методом координат. Полное решение с чертежом и ответом ${ratio}.`,
    crumbs:[MAIN,['zadanie-14-ege','Задание 14 ЕГЭ'],[X.slug,X.crumb]],teaches:'Задание 14 ЕГЭ по профильной математике'};
  p.thumb=thumb(ex.d);
  p.body=`<p class="lead">Задание 14 профильного ЕГЭ — стереометрия на 3 балла: пункт а — построить сечение или доказать факт, пункт б — посчитать. Пункт а оценивают, только если построение обосновано: на каждом шаге говори, почему две точки лежат в одной плоскости.</p>
${ex.html}
<section><h2>Как оформить пункт а</h2><ul>
<li>Каждую прямую проводи через две точки одной грани — и пиши, какой.</li>
<li>Для следа: «прямая сечения и ребро лежат в плоскости одной грани и не параллельны, значит, пересекаются; точка пересечения лежит и в плоскости соседней грани».</li>
<li>Для параллельных: «плоскость пересекает параллельные грани по параллельным прямым».</li>
<li>В конце назови многоугольник и перечисли его вершины.</li></ul></section>
${cta(ex.cond)}
<!--related-->`;
  p.ld=articleLD(p,t.res,cond);
  addPage(p);egePages.push(p);
}

// ---------- 6. хабы ----------
const HUB_TEXT={
  'sechenie-kuba':{keys:['cube'],h1:'Сечение куба',extra:()=>[...shapePages,...areaPages.filter(p=>p.solid==='cube'),...specialPages.filter(p=>p.solid==='cube'),...egePages.filter(p=>p.solid==='cube')],
    lead:'Сечение куба — многоугольник, по которому плоскость пересекает куб. У куба шесть граней, попарно параллельных, поэтому сечение бывает треугольником, четырёхугольником, пятиугольником или шестиугольником, а его стороны в противоположных гранях параллельны.'},
  'sechenie-parallelepipeda':{keys:['box'],h1:'Сечение параллелепипеда',extra:()=>[...areaPages.filter(p=>p.solid==='box'),...egePages.filter(p=>p.solid==='box')],
    lead:'Сечение параллелепипеда строят так же, как сечение куба: грани попарно параллельны, поэтому стороны сечения в противоположных гранях параллельны. Сечение — от треугольника до шестиугольника.'},
  'sechenie-tetraedra':{keys:['tetra'],h1:'Сечение тетраэдра',extra:()=>areaPages.filter(p=>p.solid==='tetra'),
    lead:'Сечение тетраэдра — треугольник или четырёхугольник: у тетраэдра всего четыре грани. Параллельных граней нет, поэтому главный приём — след на плоскости грани.'},
  'sechenie-piramidy':{keys:['pyr3','pyr4','pyr6'],h1:'Сечение пирамиды',extra:()=>[...areaPages.filter(p=>/pyr/.test(p.solid)),...specialPages.filter(p=>p.solid==='pyr4'),...egePages.filter(p=>p.solid==='pyr4')],
    lead:'Сечение пирамиды строят по граням: соединяют точки одной грани, а чтобы перейти в соседнюю грань, ищут след на плоскости основания. Сечение, параллельное основанию, подобно основанию, а его площадь равна площади основания, умноженной на k².'},
  'sechenie-prizmy':{keys:['prism','prism4','prism6'],h1:'Сечение призмы',extra:()=>[...areaPages.filter(p=>/prism/.test(p.solid)),...egePages.filter(p=>p.solid==='prism4')],
    lead:'Сечение призмы строят, опираясь на две вещи: основания параллельны (стороны сечения в них параллельны), а боковые рёбра параллельны друг другу. Где этого мало — помогает след.'}
};
const RULES=`<section><h2>Три правила построения сечений</h2><ol class="method">
<li>Соединять можно только две точки, лежащие в одной грани: отрезок между ними — сторона сечения.</li>
<li>Если плоскость сечения пересекает две параллельные грани, то по параллельным прямым.</li>
<li>Если прямая сечения и ребро лежат в плоскости одной грани и не параллельны, их можно продлить до пересечения. Полученная точка — след — лежит и в соседней грани.</li></ol>
<p>Из этих правил складывается любое построение. На каждой странице ниже они разобраны на настоящих задачах — с чертежом и объяснением каждого шага.</p></section>`;
const hubPages=[];
for(const [slug,H] of Object.entries(HUB_TEXT)){
  const kids=H.keys.flatMap(k=>solidPages[k]),extra=H.extra();
  const groups=H.keys.map(k=>`<h3>${cap(SOL[k].name)}</h3>${listLinks(solidPages[k],true)}`).join('');
  const feat=kids[0];
  const p={slug,kind:'hub',h1:H.h1,group:slug,title:`${H.h1}: как построить, примеры с решением`,
    desc:`${H.h1}: правила построения, разобранные примеры по шагам с чертежами — через три точки, через ребро, параллельно ребру и основанию, площадь. Тренажёр для своей задачи.`,
    crumbs:[MAIN,[slug,HUBS[slug]]]};
  p.body=`<p class="lead">${esc(H.lead)}</p>
${RULES}
<section><h2>Что надо знать</h2>${H.keys.map(k=>`<p>${esc(SOL[k].facts)}</p>`).join('')}</section>
<section><h2>Разобранные задачи</h2>${groups}${extra.length?`<h3>Ещё по теме</h3>${listLinks(extra)}`:''}</section>
${cta(feat?condText(feat.solid,[]).replace(/Постройте.*$/,'Точки K, L, M лежат на рёбрах… Постройте сечение.'):'')}
<!--related-->`;
  p.ld={'@context':'https://schema.org','@graph':[{'@type':'CollectionPage',name:H.h1,description:p.desc,inLanguage:'ru',url:CFG.BASE+slug+'/',
    hasPart:[...kids,...extra].map(k=>({'@type':'LearningResource',name:k.h1,url:CFG.BASE+k.slug+'/'}))},crumbLD(p)]};
  addPage(p);hubPages.push(p);
}
{ // задание 14
  const slug='zadanie-14-ege';
  const p={slug,kind:'hub',h1:'Задание 14 ЕГЭ: стереометрия и сечения',group:slug,title:'Задание 14 ЕГЭ по математике: сечения, решения и разбор',
    desc:'Задание 14 профильного ЕГЭ: как построить сечение и обосновать пункт а, как считать пункт б методом координат. Разобранные задачи про куб, призму, пирамиду.',
    crumbs:[[slug,'Задание 14 ЕГЭ']]};
  p.body=`<p class="lead">Задание 14 профильного ЕГЭ по математике — стереометрия, 3 балла. Почти всегда в нём есть сечение: в пункте а его строят или доказывают его свойство, в пункте б считают площадь, расстояние, угол или отношение отрезков.</p>
<section><h2>Как получить баллы</h2><ul>
<li><b>Пункт а</b> — 1 балл. Построение засчитывают с обоснованием: почему точки лежат в одной грани, почему прямые параллельны или пересекаются.</li>
<li><b>Пункт б</b> — 2 балла. Метод координат надёжен почти всегда: введи оси, найди координаты точек и уравнение плоскости.</li>
<li>Пункт б можно решать, даже если не доказан пункт а: его результат разрешено использовать.</li></ul></section>
<section><h2>Разобранные задачи</h2>${listLinks(egePages)}<h3>Площадь сечения</h3>${listLinks(areaPages)}</section>
<section><h2>Что спрашивают в пункте б</h2><ul>
<li><b>Отношение</b>, в котором плоскость делит ребро, — координаты или подобие треугольников через след.</li>
<li><b>Площадь сечения</b> — по форме многоугольника или через проекцию: S = S(проекции) / cos φ.</li>
<li><b>Угол</b> между плоскостью сечения и гранью — через нормали: cos φ = |n₁·n₂| / (|n₁|·|n₂|).</li>
<li><b>Расстояние</b> от точки до плоскости сечения — формула |ax₀ + by₀ + cz₀ − d| / √(a² + b² + c²).</li></ul></section>
<section><h2>Тренировка в формате ЕГЭ</h2><p>В тренажёре есть режим ЕГЭ: задача 14 с таймером, без подсказок, с баллами за пункты а и б.</p><p><a class="btn" href="../#learn">Открыть тренажёр</a></p></section>
<!--related-->`;
  p.ld={'@context':'https://schema.org','@graph':[{'@type':'CollectionPage',name:p.h1,description:p.desc,inLanguage:'ru',url:CFG.BASE+slug+'/',
    hasPart:[...egePages,...areaPages].map(k=>({'@type':'LearningResource',name:k.h1,url:CFG.BASE+k.slug+'/'}))},crumbLD(p)]};
  addPage(p);hubPages.push(p);
}
{ // главный хаб
  const slug=MAIN[0];
  const ex=exampleBlock('cube',{spec:[['A','A1',[2,3],'K'],['B','B1',[1,4],'L'],['C','D',[1,2],'M']],res:solve(C.SOLIDS.cube,toGiven(C.SOLIDS.cube,[['A','A1',[2,3],'K'],['B','B1',[1,4],'L'],['C','D',[1,2],'M']]))},{linkTitle:'Построение сечений'});
  const p={slug,kind:'hub',h1:'Построение сечений многогранников',group:slug,title:'Построение сечений многогранников: правила, методы, примеры',
    desc:'Как строить сечения куба, призмы, пирамиды и тетраэдра: три правила, метод следов, разобранные задачи по шагам с чертежами. Вставь свою задачу — построим.',
    crumbs:[]};
  p.body=`<p class="lead">Сечение многогранника — это многоугольник, по которому плоскость пересекает многогранник. Его вершины лежат на рёбрах, а стороны — в гранях. Чтобы построить сечение, надо найти, где плоскость пересекает каждую грань.</p>
${RULES}
${ex.html}
<section><h2>По фигурам</h2>${listLinks(hubPages.filter(h=>h.slug!=='zadanie-14-ege'))}</section>
<section><h2>Приёмы</h2>${listLinks(specialPages.filter(p=>p.slug.startsWith('metod')))}</section>
<section><h2>Экзамен</h2>${listLinks(hubPages.filter(h=>h.slug==='zadanie-14-ege'))}</section>
${cta(ex.cond)}`;
  p.ld={'@context':'https://schema.org','@graph':[{'@type':'CollectionPage',name:p.h1,description:p.desc,inLanguage:'ru',url:CFG.BASE+slug+'/'},
    {'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Сечения',item:CFG.BASE},{'@type':'ListItem',position:2,name:p.h1,item:CFG.BASE+slug+'/'}]}]};
  addPage(p);
}

// ---------- 7. задания ОГЭ ----------
require('./oge.js')({esc,CFG,addPage,crumbLD,cap});

// ---------- похожие страницы ----------
for(const p of pages){
  if(!p.body.includes('<!--related-->'))continue;
  let rel=[];
  if(p.kind==='article'){
    const same=pages.filter(q=>q!==p&&q.kind==='article'&&q.solid===p.solid&&q.type!==p.type&&TYPE_ORDER.includes(q.type));
    const sameType=pages.filter(q=>q!==p&&q.kind==='article'&&q.type===p.type&&q.solid!==p.solid);
    rel=[...same.slice(0,5),...sameType.slice(0,4)];
    if(p.type==='area')rel=[...areaPages.filter(q=>q!==p).slice(0,4),...rel.slice(0,5)];
    if(p.type==='ege')rel=[...egePages.filter(q=>q!==p),...rel.slice(0,5)];
  }else rel=hubPages.filter(q=>q!==p);
  const hub=bySlug.get(p.group);
  const tail=[hub&&hub!==p?hub:null,bySlug.get(MAIN[0])!==p?bySlug.get(MAIN[0]):null].filter(Boolean);
  const all=[...new Set([...rel,...tail])];
  p.body=p.body.replace('<!--related-->',`<section class="rel"><h2>Похожие страницы</h2>${listLinks(all)}</section>`);
}

// ---------- запись ----------
const written=[];
for(const p of pages){
  const dir=path.join(ROOT,p.slug);fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'index.html'),page(p));written.push(p.slug);
}
// список адресов — чтобы при следующей сборке убрать старые папки и не трогать чужие
const LIST=path.join(__dirname,'pages.json');
try{for(const s of JSON.parse(fs.readFileSync(LIST,'utf8')))if(!written.includes(s)){fs.rmSync(path.join(ROOT,s),{recursive:true,force:true});console.log('убрана',s);}}catch(e){}
fs.writeFileSync(LIST,JSON.stringify(written,null,1)+'\n');
// тарифы, оферта, контакты — тот же шаблон, свой список (в pages.json не идут: у них нет чертежа)
const LEGAL=require('./legal.js')(CFG,esc).map(p=>Object.assign(p,{legal:true,crumbs:[]}));
for(const p of LEGAL){
  const dir=path.join(ROOT,p.slug);fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'index.html'),page(p));
}
const urls=['',...written.map(s=>s+'/'),...LEGAL.map(p=>p.slug+'/')];
fs.writeFileSync(path.join(ROOT,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u=>`<url><loc>${CFG.BASE}${u}</loc><lastmod>${CFG.LASTMOD}</lastmod></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(ROOT,'robots.txt'),`User-agent: *
Allow: /
Disallow: /tests/
Disallow: /server/
Disallow: /tools/

Sitemap: ${CFG.BASE}sitemap.xml
`);
console.log('страниц:',written.length,'+ документы:',LEGAL.map(p=>p.slug).join(', '));
if(/КОНТАКТ_EMAIL/.test(CFG.EMAIL))console.log('! почта не задана: EMAIL в tools/seo/config.js — заглушка');
