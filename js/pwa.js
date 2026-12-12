// Сайт как приложение: подключает sw.js и сам подтягивает новую версию сайта.
// Версия = число в js/app.js?v=N. Свежую index.html проверяем при запуске и при возврате в приложение.
// Если вышла новая версия — перезагружаемся, но не посреди задачи или урока:
// сразу — если человек на главной или ещё ничего не нажал после запуска; иначе — когда вернётся на главную.
(function(){
  if(!('serviceWorker' in navigator)||location.protocol==='file:')return;
  addEventListener('load',()=>{navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});});

  const verOf=s=>((s||'').match(/js\/app\.js\?v=(\d+)/)||[])[1];
  const app=document.querySelector('script[src*="js/app.js"]');
  const mine=verOf(app&&app.getAttribute('src'));
  if(!mine)return;
  let ready=false,busy=false,lastCheck=0,hiddenAt=0,touched=false;
  addEventListener('pointerdown',()=>{touched=true;},{capture:true,once:true});
  addEventListener('keydown',()=>{touched=true;},{capture:true,once:true});

  const atHome=()=>location.hash==='#learn';
  const safeNow=()=>!touched||atHome(); // ещё ничего не нажимал или на главной
  function reloadIfSafe(force){if(ready&&(force||safeNow()))location.reload();}

  async function check(force){
    if(busy||ready||Date.now()-lastCheck<15000)return;
    busy=true;
    try{
      const r=await fetch('index.html?check='+Date.now(),{cache:'no-store'});
      if(r.ok){lastCheck=Date.now();const v=verOf(await r.text());if(v&&v!==mine)ready=true;}
    }catch(e){}finally{busy=false;}
    reloadIfSafe(force);
  }

  check(false);
  addEventListener('hashchange',()=>reloadIfSafe(false));
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){hiddenAt=Date.now();return;}
    // долго не заходил (час и больше) — обновляем сразу, задача всё равно уже «остыла»
    const long=hiddenAt&&Date.now()-hiddenAt>3600e3;
    if(ready)reloadIfSafe(long);else check(long);
  });
  addEventListener('online',()=>check(false));
})();
