// Знакомство с сайтом при первом заходе — в три такта:
// 1) обложка: огромное слово «СЕЧЕНИЯ», светящаяся плоскость проходит сквозь буквы и разрезает их пополам;
// 2) проба: настоящий чертёж сайта и очень простая задача — человек сам строит первое сечение (app.js: SECH_TRY);
// 3) коротко о сайте: крупные строки проявляются по ходу прокрутки — и три вопроса.
const WELCOME=(()=>{

  const qs=new URLSearchParams(location.search),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),win=(v,a,b)=>clamp((v-a)/(b-a),0,1),smooth=t=>t*t*(3-2*t);
  let el=null,done=null;
  const LOGO='<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,14 17.1,33 17.1,71 50,90 82.9,71 82.9,33" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round"/><polygon points="50,14 82.9,33 50,52" fill="#f26b3a"/><path d="M17.1,33 50,52 50,90" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round"/></svg>';
  function scrolly(root,onP){const sc=root.querySelector('.w-scroll'),f=()=>{const m=sc.scrollHeight-sc.clientHeight;onP(m>0?clamp(sc.scrollTop/m,0,1):1);};sc.addEventListener('scroll',f,{passive:true});addEventListener('resize',f);f();if(reduce)onP(1);}
  // 1) the cover
  function cover(){
    el=document.createElement('div');el.className='welcome w-cover';el.setAttribute('role','dialog');el.setAttribute('aria-label','Знакомство с сайтом');
    el.innerHTML=`<div class="w-scroll"><div class="w-stage">
      <button class="w-skip">Пропустить</button>
      <p class="w-kick"><span class="w-logo">${LOGO}</span>Тренажёр по стереометрии</p>
      <div class="w-word" aria-label="Сечения"><span class="w-half w-top">СЕЧЕНИЯ</span><span class="w-half w-bot">СЕЧЕНИЯ</span><i class="w-cut"></i><i class="w-plane"></i></div>
      <div class="w-lead"><h2>Сечение — это след плоскости внутри фигуры</h2><p>Сайт научит строить любые сечения — шаг за шагом, с объяснением каждого хода. Смотри, как это выглядит</p>
        <button class="btn primary w-try">Показать</button></div>
      <p class="w-hint">Листай вниз<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></p>
    </div><div class="w-track"></div></div>`;
    document.body.appendChild(el);
    el.querySelector('.w-skip').onclick=finish;
    el.querySelector('.w-try').onclick=plane;
    const top=el.querySelector('.w-top'),bot=el.querySelector('.w-bot'),cut=el.querySelector('.w-cut'),pl=el.querySelector('.w-plane'),lead=el.querySelector('.w-lead'),hint=el.querySelector('.w-hint'),kick=el.querySelector('.w-kick');
    // the cut line and the edge of the halves are the same line: compute it from the real size of the word
    const ANG=8,fit=()=>{const w=el.querySelector('.w-word'),W=w.clientWidth*1.2,H=w.clientHeight,pc=Math.min(48,W*Math.tan(ANG*Math.PI/180)/H*50);
      el.style.setProperty('--c1',(50+pc)+'%');el.style.setProperty('--c2',(50-pc)+'%');};fit();addEventListener('resize',fit);
    scrolly(el,p=>{
      // the plane sweeps across the word, then the halves part along it
      const sw=smooth(win(p,.04,.4)),sp=smooth(win(p,.36,.66)),ld=smooth(win(p,.6,.86));
      pl.style.transform=`translateX(${(-60+sw*120).toFixed(1)}vw) rotate(-8deg)`;pl.style.opacity=(Math.sin(Math.PI*sw)).toFixed(3);
      cut.style.transform=`rotate(-8deg) scaleX(${sw.toFixed(3)})`;cut.style.opacity=(sw>0?1:0)*(1-sp*.2);
      top.style.transform=`translate(${(-sp*8).toFixed(1)}px,${(-sp*22).toFixed(1)}px) rotate(${(-sp*2).toFixed(2)}deg)`;
      bot.style.transform=`translate(${(sp*8).toFixed(1)}px,${(sp*22).toFixed(1)}px) rotate(${(sp*2).toFixed(2)}deg)`;
      el.style.setProperty('--gap',(sp*1).toFixed(3));
      lead.style.opacity=ld.toFixed(3);lead.style.transform=`translateY(${((1-ld)*24).toFixed(1)}px)`;lead.classList.toggle('on',ld>.6);
      hint.style.opacity=(1-win(p,0,.06)).toFixed(3);kick.style.opacity=(1-sp*.3).toFixed(3);
    });
  }
  // 2) the plane: a real 3D cube, the scroll moves a plane through it and the section changes — then the cut and our drawing
  async function plane(){const e=el;el=null;
    if(typeof WELCOME3D==='undefined'){e.remove();demo();return;}
    const me=document.createElement('div');me.className='welcome w-3d';me.setAttribute('role','dialog');me.setAttribute('aria-label','Как плоскость режет куб');
    me.innerHTML=`<div class="w-scroll"><div class="w-stage"><button class="w-skip">Пропустить</button></div><div class="w-track"></div></div>`;
    document.body.appendChild(me);
    const ctl=await WELCOME3D.create(me.querySelector('.w-stage'));
    e.classList.add('out');setTimeout(()=>e.remove(),300);
    if(!ctl){me.remove();demo();return;}
    el=me;
    const close=()=>{ctl.dispose();};
    me.querySelector('.w-skip').onclick=()=>{close();finish();};
    ctl.go.onclick=()=>{const x=el;el=null;close();x.classList.add('out');setTimeout(()=>x.remove(),300);demo();};
    scrolly(me,p=>ctl.set(p));
  }
  // 3) the demo: the real «разбор по шагам» of a task by the trace method; the scroll turns the steps
  function demo(){const e=el;el=null;e.classList.add('out');setTimeout(()=>e.remove(),300);
    const n=window.SECH_DEMO?window.SECH_DEMO.start():0;if(!n){tryIt();return;}
    el=document.createElement('div');el.className='welcome w-demo';el.setAttribute('aria-label','Как строится сечение');
    el.innerHTML=`<div class="w-scroll"><div class="w-stage">
      <button class="w-skip">Пропустить</button>
      <div class="w-tag"><b>Так сайт объясняет построение</b><span>Листай — каждый шаг появляется с объяснением</span></div>
      <div class="w-next"><button class="btn primary w-try">Теперь попробуй сам</button></div>
    </div><div class="w-track" style="height:${(n+1)*55}vh"></div></div>`;
    document.body.appendChild(el);
    el.querySelector('.w-skip').onclick=()=>{window.SECH_DEMO.stop();finish();};
    el.querySelector('.w-try').onclick=()=>{window.SECH_DEMO.stop();tryIt();};
    const tag=el.querySelector('.w-tag'),nx=el.querySelector('.w-next');let last=-1;
    scrolly(el,p=>{const k=Math.min(n,Math.floor(p*(n+.999)));if(k!==last){last=k;window.SECH_DEMO.go(k);}
      tag.style.opacity=(1-smooth(win(p,.04,.12))).toFixed(3);const e2=smooth(win(p,.9,.98));nx.style.opacity=e2.toFixed(3);nx.classList.toggle('on',e2>.6);});
  }
  // 3) the try-out on the real drawing
  function tryIt(){if(el){const e=el;el=null;e.classList.add('out');setTimeout(()=>e.remove(),300);}
    if(window.SECH_TRY)window.SECH_TRY(story);else story();}
  // 3) what else the site does — big lines that appear with the scroll
  const LINES=[
    ['Курс с нуля','13 тем и 125 коротких уроков: от «что такое ребро» до задания 14 профильного ЕГЭ','steps'],
    ['Подсказка, когда застрял','Сайт видит, на каком ты шаге, и подсказывает именно следующий ход — а не готовый ответ','hint'],
    ['Застрял на домашке?','Сфотографируй задачу из учебника — сайт найдёт фигуру и покажет такой же разбор по шагам','cam'],
    ['6000 задач','15 фигур, 7 ступеней: от одной параллельной до внутреннего проектирования','stack'],
    ['Задание 14 и задание 3','Доказательство, площадь сечения, углы и расстояния — с новыми числами в каждой задаче','exam'],
    ['Ничего не забудешь','Задачи с ошибками вернутся через 1, 3 и 7 дней, пройденные темы — на повторение','redo'],
    ['Каждый день понемногу','Цель дня, серия, альбом найденных сечений и город, который растёт вместе с тобой','city'],
  ];
  const ICON={steps:'<path d="M4 20h4v-4h4v-4h4V8h4"/><path d="M4 20V8"/>',cam:'<rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="12" cy="13.5" r="3.6"/><path d="M8.5 7l1.6-2.5h3.8L15.5 7"/>',
    hint:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',exam:'<path d="M6 3h9l3 3v15H6z"/><path d="M9 12l2 2 4-4M9 17h6"/>',redo:'<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>',
    stack:'<path d="M12 3l8 4.5-8 4.5-8-4.5z"/><path d="M4 12l8 4.5 8-4.5"/><path d="M4 16.5l8 4.5 8-4.5"/>',city:'<path d="M3 21h18"/><path d="M5 21V10l4-3v14"/><path d="M11 21V5h5v16"/><path d="M18 21v-8l2 1.5V21"/>'};
  function story(){
    el=document.createElement('div');el.className='welcome w-story';el.setAttribute('role','dialog');el.setAttribute('aria-label','Что умеет сайт');
    el.innerHTML=`<div class="w-scroll"><div class="w-stage">
      <button class="w-skip">Пропустить</button>
      <div class="w-lines">${LINES.map(([h,t,ic])=>`<div class="w-line"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[ic]}</svg><h2>${h}</h2><p>${t}</p></div>`).join('')}</div>
      <div class="w-end"><h2>Бесплатно. Начнём?</h2><p>Три коротких вопроса — и подберём, с чего начать</p><button class="btn primary w-go">Начать</button></div>
      <p class="w-hint">Листай вниз<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></p>
    </div><div class="w-track"></div></div>`;
    document.body.appendChild(el);
    el.querySelector('.w-skip').onclick=finish;el.querySelector('.w-go').onclick=finish;
    const lines=[...el.querySelectorAll('.w-line')],end=el.querySelector('.w-end'),hint=el.querySelector('.w-hint');
    scrolly(el,p=>{
      lines.forEach((n,i)=>{const a=i*.118,fi=smooth(win(p,a,a+.05)),fo=1-smooth(win(p,a+.1,a+.13)),o=Math.min(fi,fo);
        n.style.opacity=o.toFixed(3);n.style.transform=`translateY(${((1-fi)*40-(1-fo)*40).toFixed(1)}px) scale(${(.96+.04*fi).toFixed(3)})`;});
      const e=smooth(win(p,.86,.94));end.style.opacity=e.toFixed(3);end.style.transform=`translateY(${((1-e)*30).toFixed(1)}px)`;end.classList.toggle('on',e>.6);
      hint.style.opacity=(1-win(p,0,.05)).toFixed(3);
    });
  }
  function finish(){try{localStorage.setItem('sech-intro','1');}catch(e){}
    if(el){const e=el;el=null;e.classList.add('out');setTimeout(()=>e.remove(),300);}if(done)done();done=null;}
  const should=()=>{try{return !localStorage.getItem('sech-intro');}catch(e){return false;}};
  return {show:cb=>{done=cb;cover();},should};
})();
