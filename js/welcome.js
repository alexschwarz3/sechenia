// Знакомство с сайтом при первом заходе — в три такта:
// 1) обложка: огромное слово «СЕЧЕНИЯ», светящаяся плоскость проходит сквозь буквы и разрезает их пополам;
// 2) проба: настоящий чертёж сайта и очень простая задача — человек сам строит первое сечение (app.js: SECH_TRY);
// 3) коротко о сайте: крупные строки проявляются по ходу прокрутки — и три вопроса.
const WELCOME=(()=>{

  const qs=new URLSearchParams(location.search),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),win=(v,a,b)=>clamp((v-a)/(b-a),0,1),smooth=t=>t*t*(3-2*t);
  const sm=t=>t*t*(3-2*t);
  let el=null,done=null;
  const LOGO='<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,14 17.1,33 17.1,71 50,90 82.9,71 82.9,33" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round"/><polygon points="50,14 82.9,33 50,52" fill="#f26b3a"/><path d="M17.1,33 50,52 50,90" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round"/></svg>';
  // the scroll of a layer drives its scene; with reduced motion a layer without «keep» simply shows its end state and needs no scrolling
  function scrolly(root,onP,keep){const sc=root.querySelector('.w-scroll');
    if(reduce&&!keep){root.classList.add('w-still');onP(1);return;}
    const f=()=>{if(!root.isConnected){removeEventListener('resize',f);return;}const m=sc.scrollHeight-sc.clientHeight;onP(m>0?clamp(sc.scrollTop/m,0,1):1);};
    sc.addEventListener('scroll',f,{passive:true});addEventListener('resize',f);f();}
  // a layer leaves: fades out, then goes away
  const drop=(x,ms)=>{if(!x)return;x.classList.add('out');setTimeout(()=>x.remove(),ms||320);};
  // 1) the cover
  // Safari paints the strip under its toolbar with the page colour: on the light screens of the intro make it light too
  const metas=[...document.querySelectorAll('meta[name="theme-color"]')].map(m=>[m,m.content]);
  function tone(light){document.documentElement.classList.toggle('w-light',!!light);metas.forEach(([m,c])=>m.content=light?'#f5f5f7':c);}
  function cover(){tone(true);
    el=document.createElement('div');el.className='welcome w-cover';el.setAttribute('role','dialog');el.setAttribute('aria-label','Знакомство с сайтом');
    el.innerHTML=`<div class="w-scroll"><div class="w-stage">
      <button class="w-skip">Пропустить</button>
      <p class="w-kick"><span class="w-logo">${LOGO}</span><span class="w-kt">Тренажёр по геометрии, 7–11 класс</span></p>
      <div class="w-word" aria-label="Сечения"><span class="w-half w-top">СЕЧЕНИЯ</span><span class="w-half w-bot">СЕЧЕНИЯ</span><i class="w-cut"></i><i class="w-plane"></i></div>
      <div class="w-lead"><h2>Геометрия по шагам: от углов до сечений</h2><p>Планиметрия, стереометрия и подготовка к ОГЭ и ЕГЭ — с объяснением каждого хода. Смотри, как это выглядит</p>
        <button class="btn primary w-try">Показать</button></div>
      <p class="w-hint">Листай вниз<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></p>
    </div><div class="w-track"></div></div>`;
    document.body.appendChild(el);
    el.querySelector('.w-skip').onclick=finish;
    el.querySelector('.w-try').onclick=plane;
    // three.js comes from the network: start loading it now, while the cover is read
    if(typeof WELCOME3D!=='undefined'&&WELCOME3D.preload)WELCOME3D.preload();
    const top=el.querySelector('.w-top'),bot=el.querySelector('.w-bot'),cut=el.querySelector('.w-cut'),pl=el.querySelector('.w-plane'),lead=el.querySelector('.w-lead'),hint=el.querySelector('.w-hint'),kick=el.querySelector('.w-kick');
    // the cut line and the edge of the halves are the same line: compute it from the real size of the word
    // the red line turns about the centre of the word box: the halves are cut exactly along it
    const me=el,word=me.querySelector('.w-word'),TAN=Math.tan(8*Math.PI/180);
    const fit=()=>{if(!me.isConnected){removeEventListener('resize',fit);return;}
      const W=word.clientWidth,H=word.clientHeight,x0=W/2,y0=H/2,hx=top.offsetLeft,hy=top.offsetTop,hw=top.offsetWidth||1,hh=top.offsetHeight||1;
      const yAt=x=>y0-(x-x0)*TAN,pct=y=>((y-hy)/hh*100).toFixed(2)+'%';
      me.style.setProperty('--c1',pct(yAt(hx-.1*hw)));me.style.setProperty('--c2',pct(yAt(hx+1.1*hw)));};
    fit();addEventListener('resize',fit);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);
    scrolly(el,p=>{
      // the plane sweeps across the word, then the halves part along it
      const sw=smooth(win(p,.04,.4)),sp=smooth(win(p,.36,.66)),ld=smooth(win(p,.6,.86));
      pl.style.transform=`translateX(${(-60+sw*120).toFixed(1)}vw) rotate(-8deg)`;pl.style.opacity=(Math.sin(Math.PI*sw)).toFixed(3);
      cut.style.transform=`rotate(-8deg) translateX(-50%) scaleX(${sw.toFixed(3)}) translateX(50%)`;cut.style.opacity=(sw>0?1:0)*(1-sp*.2);
      top.style.transform=`translate(${(-sp*8).toFixed(1)}px,${(-sp*22).toFixed(1)}px) rotate(${(-sp*2).toFixed(2)}deg)`;
      bot.style.transform=`translate(${(sp*8).toFixed(1)}px,${(sp*22).toFixed(1)}px) rotate(${(sp*2).toFixed(2)}deg)`;
      el.style.setProperty('--gap',(sp*1).toFixed(3));
      lead.style.opacity=ld.toFixed(3);lead.style.transform=`translateY(${((1-ld)*24).toFixed(1)}px)`;lead.classList.toggle('on',ld>.6);
      hint.style.opacity=(1-win(p,0,.06)).toFixed(3);kick.style.opacity=(1-sp*.3).toFixed(3);
    });
  }
  // 2) the plane: a real 3D cube, the scroll moves a plane through it and the section changes — then the cut and our drawing
  let busy=false;
  async function plane(){if(busy||!el)return;busy=true;const e=el;tone(true);
    if(typeof WELCOME3D==='undefined'){busy=false;demo();return;}
    const btn=e.querySelector('.w-try');btn.classList.add('busy');btn.setAttribute('aria-busy','true');
    // the new layer waits invisible until its first frame is drawn, then the two cross-fade (no blank sheet in between)
    const me=document.createElement('div');me.className='welcome w-3d w-pre';me.setAttribute('role','dialog');me.setAttribute('aria-label','Как плоскость режет куб');
    me.innerHTML=`<div class="w-scroll"><div class="w-stage"><button class="w-skip">Пропустить</button></div><div class="w-track"></div></div>`;
    document.body.appendChild(me);
    const ctl=await WELCOME3D.create(me.querySelector('.w-stage'));
    busy=false;
    if(el!==e){if(ctl)ctl.dispose();me.remove();return;}
    if(!ctl){me.remove();demo();return;}
    el=me;
    scrolly(me,p=>ctl.set(p),true);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{me.classList.remove('w-pre');setTimeout(()=>e.remove(),520);}));
    // the context is dropped only after the layer has faded and left the page (else Chrome draws a «sad face» in the fading canvas)
    const close=()=>{setTimeout(()=>ctl.dispose(),400);};
    me.querySelector('.w-skip').onclick=()=>{close();finish();};
    ctl.go.onclick=()=>{if(el!==me)return;close();demo();};
  }
  // 3) the demo: the real «разбор по шагам» of a task by the trace method; the scroll turns the steps
  function demo(){const e=el;el=null;drop(e);tone(false);
    const n=window.SECH_DEMO?window.SECH_DEMO.start():0;if(!n){tryIt();return;}
    el=document.createElement('div');el.className='welcome w-demo';el.setAttribute('aria-label','Как строится сечение');
    el.innerHTML=`<div class="w-scroll"><div class="w-stage">
      <button class="w-skip">Пропустить</button>
      <div class="w-tag"><b>Так сайт объясняет построение</b><span>Листай — каждый шаг появляется с объяснением</span></div>
      <div class="w-next"><button class="btn primary w-try">Теперь попробуй сам</button></div>
    </div><div class="w-track" style="height:${(n+1)*55}vh"></div></div>`;
    document.body.appendChild(el);
    const me=el;
    me.querySelector('.w-skip').onclick=()=>{window.SECH_DEMO.stop();finish();};
    me.querySelector('.w-try').onclick=()=>{if(el!==me)return;window.SECH_DEMO.stop();tryIt();};
    const tag=el.querySelector('.w-tag'),nx=el.querySelector('.w-next');let last=-1,e2=0;
    // the button sits on the panel's own buttons row, never on its text: the panel text changes height after a step, so keep following it
    const place=()=>{const ga=document.querySelector('.goal-actions'),r=ga&&ga.getBoundingClientRect();
      const tx=document.querySelector('.goalbar .goal-main'),tr=tx&&tx.getBoundingClientRect();
      if(r&&r.height){let top=r.top+r.height/2-26;if(tr&&tr.height&&top<tr.bottom+8)top=tr.bottom+8;top=Math.min(top,innerHeight-60);nx.style.top=top.toFixed(0)+'px';nx.style.bottom='auto';}};
    const follow=()=>{if(!me.isConnected)return;if(e2>0)place();requestAnimationFrame(follow);};requestAnimationFrame(follow);
    scrolly(el,p=>{const k=Math.min(n,Math.floor(p*(n+.999)));if(k!==last){last=k;window.SECH_DEMO.go(k);}
      tag.style.opacity=(1-smooth(win(p,.04,.12))).toFixed(3);e2=smooth(win(p,.9,.98));if(e2>0)place();nx.style.opacity=e2.toFixed(3);nx.classList.toggle('on',e2>.6);},true);
  }
  // 3) the try-out on the real drawing
  function tryIt(){const e=el;el=null;drop(e);tone(false);
    if(window.SECH_TRY)window.SECH_TRY(story);else story();}
  // 4) what the site does — chapters; each has a small live scene drawn by the site itself (no screenshots), driven by the scroll
  const svgOf=(key,t,size)=>typeof SOLIDLOOK!=='undefined'?SOLIDLOOK.svg(key,t,size):'';
  const solidOf=k=>typeof SOLIDLOOK!=='undefined'?SOLIDLOOK.themeSolid(k):'cube';
  const MT=s=>typeof MATHTEXT!=='undefined'?MATHTEXT.html(s):s;
  // a cube drawn as on the site (front face straight, the depth at an angle)
  const CUBE={A:[40,196],B:[168,196],C:[222,146],D:[94,146],A1:[40,68],B1:[168,68],C1:[222,18],D1:[94,18]};
  const seg=(a,b,cls)=>`<path class="${cls||''}" d="M${CUBE[a]}L${CUBE[b]}"/>`;
  const cubeSvg=extra=>`<svg class="wc-cube" viewBox="0 0 262 226" aria-hidden="true"><g class="wc-hid">${seg('A','D')+seg('D','C')+seg('D','D1')}</g>
    <g class="wc-ink">${['AB','BC','AA1','BB1','CC1','A1B1','B1C1','C1D1','D1A1'].map(e=>{const m=e.match(/[A-D]1?/g);return seg(m[0],m[1]);}).join('')}</g>${extra||''}
    <g class="wc-lab">${Object.entries(CUBE).map(([k,[x,y]])=>`<text x="${x+(x<100?-14:10)}" y="${y+(y>150?18:-6)}">${k[0]}${k[1]?'<tspan dy="4" font-size="10">1</tspan>':''}</text>`).join('')}</g></svg>`;
  const lerp2=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const CH=[
    {k:'Курс',h:'Геометрия с 7 по 11 класс',t:'43 темы и больше 340 коротких уроков: планиметрия, стереометрия, ОГЭ. Каждая тема — своя фигура, пройденное закрашивается',
     build(v){const L=typeof LEVELS!=='undefined'?LEVELS:[];
       v.innerHTML=`<div class="wc-course">${[0,1,2,3,4].map(k=>`<div class="wc-row"><span class="wc-fig" data-k="${k}"></span><span class="wc-tt"><b>Тема ${k+1}</b>${(L[k]||{}).title||''}</span><i class="wc-bar"><i></i></i></div>`).join('')}<p class="wc-more">и ещё 38 тем</p></div>`;
       const figs=[...v.querySelectorAll('.wc-fig')],bars=[...v.querySelectorAll('.wc-bar i')],last=[];
       return a=>figs.forEach((f,k)=>{const t=Math.round(clamp(a*5.4-k,0,1)*25)/25;if(last[k]!==t){last[k]=t;f.innerHTML=svgOf(solidOf(k),t,52);bars[k].style.width=(t*100)+'%';f.parentNode.classList.toggle('wc-done',t>=1);}});}},
    {k:'Урок',h:'Строишь сам, а сайт подсказывает',t:'Нажимаешь на точки — проводишь прямые. Застрял — подсказка ровно про твой шаг, а не готовый ответ',
     build(v){const K=lerp2(CUBE.A,CUBE.A1,.5),L=lerp2(CUBE.A,CUBE.B,.5),M=lerp2(CUBE.B,CUBE.B1,.5);
       v.innerHTML=`<div class="wc-lesson">${cubeSvg(`<path class="wc-sec wc-kl" d="M${K}L${L}"/><path class="wc-sec wc-lm" d="M${L}L${M}"/><path class="wc-sec wc-mk" d="M${M}L${K}"/>
         <polygon class="wc-fill" points="${K} ${L} ${M}"/><circle class="wc-tap" r="14"/>${[['K',K],['L',L],['M',M]].map(([n,p])=>`<circle class="wc-pt" cx="${p[0]}" cy="${p[1]}" r="5"/><text class="wc-pn" x="${p[0]+(n==='K'?-18:8)}" y="${p[1]+(n==='L'?20:-8)}">${n}</text>`).join('')}`)}
         <div class="wc-hint"><b>Подсказка</b>K и L лежат в одной грани — передней. Соедини их</div><div class="wc-ok">Верно! Это первая сторона</div></div>`;
       const kl=v.querySelector('.wc-kl'),lm=v.querySelector('.wc-lm'),mk=v.querySelector('.wc-mk'),fill=v.querySelector('.wc-fill'),tap=v.querySelector('.wc-tap'),hint=v.querySelector('.wc-hint'),ok=v.querySelector('.wc-ok');
       [kl,lm,mk].forEach(p=>{const n=p.getTotalLength?p.getTotalLength()||200:200;p.style.strokeDasharray=n;p._n=n;});
       return a=>{const h=sm(win(a,.08,.2))*(1-sm(win(a,.5,.58))),d1=sm(win(a,.3,.45)),d2=sm(win(a,.6,.7)),d3=sm(win(a,.72,.82));
         hint.style.opacity=h;hint.style.transform=`translateY(${(1-h)*14}px)`;
         kl.style.strokeDashoffset=kl._n*(1-d1);lm.style.strokeDashoffset=lm._n*(1-d2);mk.style.strokeDashoffset=mk._n*(1-d3);
         fill.style.opacity=sm(win(a,.82,.92))*.9;const o=win(a,.42,.48)*(1-win(a,.6,.66));ok.style.opacity=o;
         const tp=a<.3?K:a<.6?L:M,ta=(a<.3?win(a,.22,.3):a<.6?win(a,.52,.6):win(a,.64,.72));tap.setAttribute('cx',tp[0]);tap.setAttribute('cy',tp[1]);tap.style.opacity=(Math.sin(Math.PI*ta)).toFixed(2);};}},
    {k:'Фото',h:'Задача из учебника? Сфотографируй',t:'Сайт сам прочитает условие, найдёт фигуру и точки и покажет разбор по шагам. Без интернета и платного ИИ',
     build(v){const W=['В','кубе','ABCDA₁B₁C₁D₁','точка','K','—','середина','ребра','AA₁,','точка','L','—','середина','ребра','AB,','точка','M','лежит','на','ребре','B₁C₁.','Постройте','сечение','куба','плоскостью','KLM.'];
       const key=new Set([1,2,4,6,7,8,10,12,15,16,20,25]);
       v.innerHTML=`<div class="wc-photo"><div class="wc-paper"><span class="wc-num">412.</span>${W.map((w,i)=>`<span class="wc-w${key.has(i)?' key':''}">${w}</span>`).join(' ')}<i class="wc-scan"></i><i class="wc-cn c1"></i><i class="wc-cn c2"></i><i class="wc-cn c3"></i><i class="wc-cn c4"></i></div>
         <div class="wc-chips"><span>Куб</span><span>K — середина AA₁</span><span>L — середина AB</span><span>M на B₁C₁</span></div><div class="wc-ready">Разбор готов · 6 шагов</div></div>`;
       const sc=v.querySelector('.wc-scan'),ws=[...v.querySelectorAll('.wc-w')],paper=v.querySelector('.wc-paper'),chips=[...v.querySelectorAll('.wc-chips span')],ready=v.querySelector('.wc-ready');
       return a=>{const s=win(a,.1,.5);sc.style.top=(s*100)+'%';sc.style.opacity=(s>0&&s<1?1:0);
         const H=paper.clientHeight||1;ws.forEach(w=>w.classList.toggle('seen',w.offsetTop/H<s));
         chips.forEach((c,i)=>{const o=sm(win(a,.52+i*.06,.6+i*.06));c.style.opacity=o;c.style.transform=`translateY(${(1-o)*10}px)`;});
         const r=sm(win(a,.8,.88));ready.style.opacity=r;ready.style.transform=`scale(${.9+.1*r})`;};}},
    {k:'Практика',h:'6000 задач на 15 фигурах',t:'Куб, призмы, пирамиды, тетраэдр, усечённая пирамида. Каждый раз новые точки — выучить ответы не получится',
     build(v){const S=typeof SOLIDS!=='undefined'?Object.keys(SOLIDS):[];
       v.innerHTML=`<div class="wc-bank"><b class="wc-count">0</b><div class="wc-grid">${S.map(k=>`<span>${svgOf(k,.5,56)}</span>`).join('')}</div></div>`;
       const c=v.querySelector('.wc-count'),cells=[...v.querySelectorAll('.wc-grid span')];
       return a=>{c.textContent=Math.round(sm(win(a,.05,.6))*6000).toLocaleString('ru-RU');
         cells.forEach((e,i)=>{const o=sm(win(a,.1+i*.035,.2+i*.035));e.style.opacity=o;e.style.transform=`scale(${.6+.4*o})`;});};}},
    {k:'Ступени',h:'7 ступеней — от простого к сложному',t:'Сначала одна параллельная, в конце — внутреннее проектирование. Сайт сам поднимает тебя, когда готов',
     build(v){const S=((window.SECH_DATA||{}).STAGES||[]).slice(1);
       v.innerHTML=`<div class="wc-steps"><p class="wc-stcap"><b>Ступень 1</b><span>${(S[0]||{}).t||''}</span></p><div class="wc-stairs">${S.map((s,i)=>`<div class="wc-st"><i style="height:${18+i*12}%"></i><b>${i+1}</b></div>`).join('')}</div></div>`;
       const st=[...v.querySelectorAll('.wc-st')],cb=v.querySelector('.wc-stcap b'),ct=v.querySelector('.wc-stcap span');let lastC=-1;
       return a=>{const k=a*8.2-1,c=clamp(Math.floor(k),0,S.length-1);st.forEach((e,i)=>{const o=sm(clamp(k-i+1,0,1));e.style.opacity=.25+.75*o;e.querySelector('i').style.transform=`scaleY(${o})`;e.classList.toggle('cur',i===c);});
         if(c!==lastC&&S[c]){lastC=c;cb.textContent=`Ступень ${c+1}`;ct.textContent=S[c].t;}};}},
    {k:'ЕГЭ',h:'Задание 14 и задание 3',t:'Доказать, найти площадь сечения, угол или расстояние. Числа каждый раз новые, а разбор — готовый и по шагам',
     build(v){v.innerHTML=`<div class="wc-exam"><div class="wc-card"><span class="wc-tag">Задание 14</span><p>В кубе с ребром <b class="wc-a">6</b> через середины рёбер провели сечение.</p><p>а) Докажите, что это правильный шестиугольник.</p><p>б) Найдите его площадь.</p>
         <div class="wc-ans">Ответ: <span class="wc-s"></span></div></div><div class="wc-card sm"><span class="wc-tag">Задание 3</span><p>Угол между прямыми <b>AB₁</b> и <b>BC₁</b> — методом координат</p><div class="wc-ans">${MT('φ = 60°')}</div></div></div>`;
       const A=[2,4,6,8,10,12],av=v.querySelector('.wc-a'),sv=v.querySelector('.wc-s'),cards=[...v.querySelectorAll('.wc-card')];let last=-1;
       return a=>{const i=Math.min(A.length-1,Math.floor(win(a,.1,.85)*A.length));if(i!==last){last=i;const x=A[i],k=3*x*x/4;av.textContent=x;sv.innerHTML=MT(`S = ${k%1?k*4+'√3/4':k+'√3'}`);av.classList.remove('roll');void av.offsetWidth;av.classList.add('roll');}
         cards.forEach((c,j)=>{const o=sm(win(a,j*.25,j*.25+.12));c.style.opacity=o;c.style.transform=`translateY(${(1-o)*16}px)`;});};}},
    {k:'Повтор',h:'Ошибки не теряются',t:'Задача, где ошибся, сама вернётся завтра, через 3 дня и через неделю — пока не запомнится',
     build(v){const POS=[0,30,58,100];v.innerHTML=`<div class="wc-rep"><div class="wc-line"><i class="wc-prog"></i>${['Сегодня','Завтра','Через 3 дня','Через неделю'].map((d,i)=>`<span class="wc-node" style="left:${POS[i]}%"><i></i><em>${d}</em></span>`).join('')}</div>
         <div class="wc-task"><span>${svgOf('pyr4',.45,44)}</span><b>Задача с ошибкой</b><em class="wc-state">Ошибка в шаге 3</em></div></div>`;
       const pr=v.querySelector('.wc-prog'),nodes=[...v.querySelectorAll('.wc-node')],task=v.querySelector('.wc-task'),state=v.querySelector('.wc-state');
       return a=>{const x=sm(win(a,.1,.8));pr.style.width=(x*100)+'%';task.style.transform=`translateX(${(x*Math.max(0,task.parentNode.clientWidth-task.offsetWidth)).toFixed(1)}px)`;nodes.forEach((n,i)=>n.classList.toggle('on',x*100>=POS[i]-1));
         const t=x>=.99?'Запомнилось':x>=.3?'Повтор: верно':'Ошибка в шаге 3';if(state.textContent!==t)state.textContent=t;task.classList.toggle('good',x>=.3);};}},
    {k:'Альбом',h:'Альбом найденных сечений',t:'Каждая новая форма сечения попадает в альбом. Три формы секретные — их ещё нужно найти',
     build(v){const AL=(window.SECH_DATA||{}).ALBUM||[];
       v.innerHTML=`<div class="wc-album"><b class="wc-got">0 из ${AL.length}</b><div class="wc-tiles">${AL.map(s=>`<span class="${s.secret?'sec':''}"><svg viewBox="-4 -4 108 108" aria-hidden="true"><polygon points="${s.s.map(p=>p.join(',')).join(' ')}"/></svg><em>${s.secret?'?':s.t.replace('­','')}</em></span>`).join('')}</div></div>`;
       const tiles=[...v.querySelectorAll('.wc-tiles span')],got=v.querySelector('.wc-got');
       return a=>{const n=Math.round(sm(win(a,.08,.85))*tiles.length);tiles.forEach((e,i)=>{e.classList.toggle('on',i<n);if(e.classList.contains('sec'))e.querySelector('em').textContent=i<n?AL[i].t:'?';});got.textContent=`${n} из ${tiles.length}`;};}},
    {k:'Каждый день',h:'Цель дня и серия',t:'Пара задач в день — и серия растёт. Пропустил день? Есть заморозка, серия не сгорит',
     build(v){v.innerHTML=`<div class="wc-day"><svg class="wc-ring" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50"/><circle class="wc-arc" cx="60" cy="60" r="50"/></svg><div class="wc-in"><b class="wc-pct">0</b><span>из 3 задач</span></div>
         <div class="wc-week">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>`<span><i></i>${d}</span>`).join('')}</div><p class="wc-streak"><b>0</b> дней подряд</p></div>`;
       const arc=v.querySelector('.wc-arc'),pct=v.querySelector('.wc-pct'),days=[...v.querySelectorAll('.wc-week span')],sk=v.querySelector('.wc-streak b');const C=2*Math.PI*50;arc.style.strokeDasharray=C;
       return a=>{const g=sm(win(a,.05,.45));arc.style.strokeDashoffset=C*(1-g);pct.textContent=Math.floor(g*3+.001);
         const w=win(a,.45,.9);days.forEach((d,i)=>d.classList.toggle('on',w*7>i));sk.textContent=Math.round(5+w*7);};}},
    {k:'Город',h:'И город, который растёт',t:'Каждая пройденная тема — новый дом. Город живёт по времени суток, а в праздники наряжается',
     build(v){v.innerHTML=`<div class="wc-city"></div>`;const host=v.querySelector('.wc-city');let city=null,last=-1;
       return a=>{if(!city&&a>0&&typeof CITY!=='undefined'){try{city=CITY.mount(host,{onTap:()=>{}});}catch(e){city=null;}}
         const n=Math.round(sm(win(a,.05,.85))*13);if(city&&n!==last){last=n;city.update({built:Array.from({length:13},(_,k)=>k<n),cur:n<13?n:-1,curFrac:.5,goalMet:n>=13});if(n>0)city.grow&&city.grow(n-1);}};}},
  ];
  function story(){tone(true);
    const N=CH.length;
    el=document.createElement('div');el.className='welcome w-story w-pre';el.setAttribute('role','dialog');el.setAttribute('aria-label','Что умеет сайт');
    el.innerHTML=`<div class="w-scroll"><div class="w-stage">
      <button class="w-skip">Пропустить</button>
      <div class="wc-dots">${CH.map(()=>'<i></i>').join('')}</div>
      ${CH.map((c,i)=>`<section class="wc-ch" data-i="${i}"><div class="wc-vis"></div><div class="wc-txt"><span class="wc-k">${c.k}</span><h2>${c.h}</h2><p>${c.t}</p>${i===N-1?'<button class="btn primary w-go">Начать</button>':''}</div></section>`).join('')}
      <p class="w-hint">Листай вниз<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></p>
    </div><div class="w-track" style="height:${N*95+140}vh"></div></div>`;
    document.body.appendChild(el);
    const me=el,sc=me.querySelector('.w-scroll'),stage=me.querySelector('.w-stage');requestAnimationFrame(()=>requestAnimationFrame(()=>me.classList.remove('w-pre')));
    me.querySelector('.w-skip').onclick=finish;
    const secs=[...me.querySelectorAll('.wc-ch')],dots=[...me.querySelectorAll('.wc-dots i')],dotsEl=me.querySelector('.wc-dots'),hint=me.querySelector('.w-hint');
    const ups=secs.map((s,i)=>CH[i].build(s.querySelector('.wc-vis')));
    const last=secs[N-1],go=last.querySelector('.w-go'),txt=last.querySelector('.wc-txt'),vis=last.querySelector('.wc-vis'),city=last.querySelector('.wc-city');
    // the chapters take the scroll up to END; after it the city of the last chapter grows to the whole screen and turns into the home page
    const SPAN=.84/N,END=.86,skip=me.querySelector('.w-skip');let r0=null,left=false,homeReady=false;
    // the home page is drawn under the intro while the city grows — so the flight itself starts without a hitch
    const prepHome=()=>{if(homeReady)return;homeReady=true;if(window.SECH_HOME)window.SECH_HOME();};
    // the end: the camera flies out of the city — the city shrinks into its place on the home page, the home page comes up around it
    const leave=()=>{if(left)return;left=true;try{if(!localStorage.getItem('sech-intro')&&window.SECH_GOAL)SECH_GOAL('intro_done');localStorage.setItem('sech-intro','1');}catch(e){}
      const end=()=>{tone(false);el=null;const d=done;done=null;if(d)d();};
      prepHome();
      const hero=document.getElementById('hero-pic'),view=document.getElementById('view-learn'),head=document.querySelector('header.top');
      if(reduce||!city){me.classList.add('w-leave');setTimeout(()=>{me.remove();end();},reduce?160:700);return;}
      requestAnimationFrame(()=>{const hr=hero&&hero.getBoundingClientRect(),cr=city.getBoundingClientRect();
        if(!hr||!hr.width||!view){me.classList.add('w-leave');setTimeout(()=>{me.remove();end();},700);return;}
        // the city goes on top of everything; the rest of the intro fades away under it
        document.body.appendChild(city);
        Object.assign(city.style,{position:'fixed',left:cr.left+'px',top:cr.top+'px',width:cr.width+'px',height:cr.height+'px',zIndex:720,margin:'0',maxHeight:'none',borderRadius:'0px',pointerEvents:'none'});
        me.classList.add('w-leave','w-fast');
        const R0=parseFloat(getComputedStyle(hero).borderTopLeftRadius)||16,ox=hr.left+hr.width/2,oy=hr.top+hr.height/2;
        view.style.transformOrigin=`${ox}px ${oy}px`;view.style.willChange='transform,opacity';if(head)head.style.opacity='0';
        const D=1500,t0=performance.now(),E=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
        const f=n=>{const u=Math.min(1,(n-t0)/D),e=E(u),push=Math.sin(Math.PI*Math.min(1,u/.3))*.05*(1-u);
          // a short push in, then the long pull back to the card on the home page
          const L=(a,b)=>a+(b-a)*e,w=L(cr.width,hr.width)*(1+push),h=L(cr.height,hr.height)*(1+push),cx=L(cr.left+cr.width/2,ox),cy=L(cr.top+cr.height/2,oy);
          Object.assign(city.style,{left:(cx-w/2).toFixed(1)+'px',top:(cy-h/2).toFixed(1)+'px',width:w.toFixed(1)+'px',height:h.toFixed(1)+'px',borderRadius:(R0*e).toFixed(1)+'px'});
          // the home page around comes from close up — as if the camera moves back
          const k=1+(Math.sqrt(cr.width/hr.width*cr.height/hr.height)-1)*(1-e);view.style.transform=`scale(${k.toFixed(4)})`;view.style.opacity=Math.min(1,e*1.6).toFixed(3);if(head)head.style.opacity=win(e,.35,.9).toFixed(3);
          if(u<1){requestAnimationFrame(f);return;}
          view.style.transform=view.style.transformOrigin=view.style.opacity=view.style.willChange='';if(head)head.style.opacity='';
          // the built city of the intro melts into the user's own (still empty) city on the card
          city.style.transition='opacity .5s ease';city.style.opacity='0';setTimeout(()=>{city.remove();me.remove();},560);setTimeout(end,1600);};
        requestAnimationFrame(f);});};
    go.onclick=()=>{if(reduce){leave();return;}
      const a=sc.scrollTop,b=sc.scrollHeight-sc.clientHeight,t0=performance.now(),D=Math.max(1100,Math.min(1600,600+(b-a)/3));
      const f=n=>{if(left)return;const u=Math.min(1,(n-t0)/D);sc.scrollTop=a+(b-a)*(u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2);if(u<1)requestAnimationFrame(f);else leave();};requestAnimationFrame(f);};
    scrolly(me,p=>{if(left)return;
      secs.forEach((s,i)=>{const a0=i*SPAN,q=win(p,a0,a0+SPAN),fi=i===0?1:sm(win(q,0,.14)),fo=i===N-1?1:1-sm(win(q,.88,1)),o=Math.min(fi,fo);
        s.style.opacity=o.toFixed(3);s.style.visibility=o>0.001?'visible':'hidden';s.style.transform=reduce?'none':`translateY(${((1-fi)*36-(1-fo)*36).toFixed(1)}px)`;
        if(o>0.001)ups[i](win(q,.08,.86));dots[i].classList.toggle('on',p>=a0&&p<a0+SPAN||(i===N-1&&p>=a0));});
      // the button comes once the city is built
      const gq=sm(win(p,(N-1)*SPAN+SPAN*.55,(N-1)*SPAN+SPAN*.8));go.style.opacity=gq.toFixed(3);go.classList.toggle('on',gq>.5);
      // the city grows from its card to the whole screen; the words step back
      const e=sm(win(p,END+.01,.99));if(e>0)prepHome();
      if(city){if(e>0&&!r0){const sr=stage.getBoundingClientRect(),cr=city.getBoundingClientRect(),vr=vis.getBoundingClientRect();r0={x:cr.left-vr.left,y:cr.top-vr.top,w:cr.width,h:cr.height,vx:sr.left-vr.left,vy:sr.top-vr.top,W:sr.width,H:sr.height};}
        if(r0&&!reduce){const L=(a,b)=>(a+(b-a)*e).toFixed(1)+'px';Object.assign(city.style,{position:'absolute',left:L(r0.x,r0.vx),top:L(r0.y,r0.vy),width:L(r0.w,r0.W),height:L(r0.h,r0.H),maxHeight:'none',borderRadius:L(22,0),zIndex:3});}
        if(e<=0&&r0){r0=null;['position','left','top','width','height','maxHeight','borderRadius','zIndex'].forEach(k=>city.style[k]='');}}
      txt.style.opacity=(1-Math.min(1,e*2.2)).toFixed(3);skip.style.opacity=(1-Math.min(1,e*3)).toFixed(3);skip.style.visibility=e>.34?'hidden':'';dotsEl.style.opacity=(1-Math.min(1,e*3)).toFixed(3);hint.style.opacity=(1-win(p,0,.03)).toFixed(3);
      if(reduce)city&&(city.style.opacity=(1-e).toFixed(3));
      if(p>=.995)leave();
    },true);
  }
  function finish(){tone(false);try{if(!localStorage.getItem('sech-intro')&&window.SECH_GOAL)SECH_GOAL('intro_done');localStorage.setItem('sech-intro','1');}catch(e){}
    const e=el;el=null;drop(e);if(done)done();done=null;}
  const should=()=>{try{return !localStorage.getItem('sech-intro');}catch(e){return false;}};
  return {show:cb=>{done=cb;cover();},should,story:cb=>{if(cb)done=cb;story();}};
})();
