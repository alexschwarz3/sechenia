// Плашка «Поставь Сечения как приложение» на главной и кнопка в настройках.
// Android и Chrome/Edge на компьютере: событие beforeinstallprompt — кнопка открывает настоящее окно установки браузера.
// iPhone: Apple не даёт сайтам кнопку установки (баннер App Store — только для приложений оттуда), поэтому показываем шаги.
// Встроенный браузер TikTok, Telegram, VK на iPhone ставить не умеет — предлагаем открыть сайт в Safari.
// «Закрыть» прячет плашку на 14 дней, после третьего раза — насовсем. Память: localStorage 'sech-app-no' (только это устройство).
(function(){
  const KEY='sech-app-no',PAUSE=14*864e5,MAX=3,ua=navigator.userAgent;
  const ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  const inApp=ios&&(!/Safari\//.test(ua)||/Instagram|FBA[NV]|musical_ly|Bytedance|TikTok|VKClient|VKAndroidApp|Telegram|GSA\//i.test(ua));
  const otherIos=/CriOS|FxiOS|EdgiOS|YaBrowser|OPiOS|OPT\//.test(ua);
  const installed=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
  const get=k=>{try{return localStorage.getItem(k);}catch(e){return null;}};
  const refused=()=>{try{return JSON.parse(get(KEY))||{n:0,at:0};}catch(e){return {n:0,at:0};}};
  const refuse=n=>{try{localStorage.setItem(KEY,JSON.stringify({n,at:Date.now()}));}catch(e){}};
  const row=document.getElementById('set-app'),rowBtn=document.getElementById('set-app-go');
  let prompt=null,ban=null,box=null,done=installed();

  const svg=(d,c)=>`<svg class="ic ${c||''}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const SHARE='<path d="M12 15V3.5M8 7l4-3.8L16 7M8 10.5H5.5V21h13V10.5H16"/>';
  const PLUS='<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>';
  const CHECK='<path d="M5 12.5l4.5 4.5L19 7.5"/>',COMPASS='<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',DOTS='<path d="M12 5.5v.01M12 12v.01M12 18.5v.01" stroke-width="3"/>';

  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;done=false;if(row)row.hidden=false;});
  window.addEventListener('appinstalled',()=>{done=true;prompt=null;hide();close();if(row)row.hidden=true;});
  if(row){row.hidden=done;rowBtn.onclick=()=>{document.getElementById('set-close').click();install();};}

  async function install(){
    hide();
    if(!prompt){steps();return;}
    const p=prompt;prompt=null; // одно событие — одно окно
    try{await p.prompt();const r=await p.userChoice;if(r.outcome==='dismissed')refuse(refused().n+1);}catch(e){steps();}
  }

  // ---------- плашка ----------
  function may(){
    if(done||ban||box||!(prompt||ios)||installed())return false;
    const r=refused();return r.n<MAX&&Date.now()-r.at>(r.n?PAUSE:0);
  }
  // только на спокойной главной: не поверх знакомства, окон и баннера статистики
  const calm=()=>location.hash==='#learn'&&!document.getElementById('view-learn').hidden&&!!get('sech-stats')
    &&!document.querySelector('.stats-ban,.welcome,.intro')&&![...document.querySelectorAll('[role=dialog]')].some(d=>d.getClientRects().length);
  function show(){
    ban=document.createElement('div');ban.className='app-ban';ban.setAttribute('role','region');ban.setAttribute('aria-label','Установка приложения');
    ban.innerHTML=`<button type="button" class="app-x" aria-label="Закрыть">${svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button><img src="icons/icon.svg" alt="" width="46" height="46">
      <p><b>Сечения</b><span>Приложение без интернета</span></p><button type="button" class="app-go">${prompt?'Установить':'Как поставить'}</button>`;
    document.body.appendChild(ban);
    ban.querySelector('.app-x').onclick=()=>{refuse(refused().n+1);hide();};
    ban.querySelector('.app-go').onclick=install;
  }
  function hide(){if(ban){ban.remove();ban=null;}}
  setInterval(()=>{if(document.hidden)return;if(ban){if(!calm())hide();}else if(may()&&calm())show();},1500);
  window.addEventListener('hashchange',()=>{if(location.hash!=='#learn')hide();});

  // ---------- шаги ----------
  const HOME='На экран „Домой“';
  function list(){
    if(inApp)return [[DOTS,'Открой меню этой страницы','Обычно это три точки или значок в углу экрана.'],[COMPASS,'Выбери «Открыть в Safari»','Или скопируй ссылку и вставь её в Safari.'],[SHARE,`Там нажми «Поделиться», потом «${HOME}»`,'']];
    if(ios)return [[SHARE,'Нажми «Поделиться»',otherIos?'Кнопка в адресной строке или в меню браузера.':'Не видно кнопки? Сначала нажми три точки рядом с адресом.'],
      [PLUS,`Выбери «${HOME}»`,otherIos?'Нет такого пункта? Открой сайт в Safari.':'Нужно пролистать список вниз.'],[CHECK,'Нажми «Добавить»','Значок появится рядом с другими приложениями.']];
    if(/Android/.test(ua))return [[DOTS,'Открой меню браузера','Три точки в углу экрана.'],[PLUS,'Выбери «Установить приложение»','Или «Добавить на главный экран».'],[CHECK,'Подтверди установку','']];
    return [[DOTS,'Открой меню браузера','В Safari на Mac это меню «Файл».'],[PLUS,'Выбери установку приложения','В Safari — «Добавить в Dock». В Firefox такой функции может не быть.']];
  }
  function note(){ // у приложения на iPhone своя память: прогресс переносит только аккаунт
    if(!ios||typeof SECH_ACC==='undefined')return '';
    if(SECH_ACC.on)return '<p class="app-note">В приложении войди в свой аккаунт, и прогресс появится там.</p>';
    if(+get('sech-solved')||(get('sech-prog2')||'{}')!=='{}')return '<p class="app-note">Прогресс из браузера сам в приложение не перейдёт. Создай аккаунт здесь и войди в него в приложении. <button type="button" class="app-acc">Создать аккаунт</button></p>';
    return '';
  }
  function steps(){
    close();const back=document.activeElement;
    box=document.createElement('dialog');box.className='app-steps';box.setAttribute('aria-labelledby','app-steps-t');
    box.innerHTML=`<div class="app-steps-in"><h2 id="app-steps-t">Сечения как приложение</h2><ol>${list().map(([i,t,s])=>`<li>${svg(i)}<p><b>${t}</b>${s?`<span>${s}</span>`:''}</p></li>`).join('')}</ol>${note()}
      ${inApp?'<button type="button" class="btn app-copy">Скопировать ссылку</button>':''}<button type="button" class="btn primary app-ok">Понятно</button></div>`;
    document.body.appendChild(box);
    box.onclick=e=>{if(e.target===box)box.close();};
    box.onclose=()=>{const b=box;box=null;if(b)b.remove();refuse(Math.max(1,refused().n));if(back&&back.isConnected)back.focus();};
    box.querySelector('.app-ok').onclick=()=>box.close();
    const a=box.querySelector('.app-acc');if(a)a.onclick=()=>{box.close();SECH_ACC.openLogin();};
    const c=box.querySelector('.app-copy');if(c)c.onclick=async()=>{const u=location.origin+location.pathname;try{await navigator.clipboard.writeText(u);c.textContent='Ссылка скопирована';}catch(e){c.textContent=u;}};
    box.showModal();
  }
  function close(){if(box)box.close();}
})();
