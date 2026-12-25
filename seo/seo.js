// Живой чертёж на страницах для поиска: картинка из HTML (видна и без JS) становится объёмной —
// фигуру крутят пальцем, шаги решения показываются по одному. Плюс «вставь свою задачу» → Разбор тренажёра.
(function(){
  const D=window.SECH_DRAW;
  if(D)document.querySelectorAll('figure[data-fig]').forEach(fig=>{
    const id=fig.dataset.fig,data=JSON.parse(document.getElementById(id).textContent);
    const svg=fig.querySelector('svg.draw'),bar=fig.querySelector('.figbar'),list=document.querySelector(`.steps[data-for="${id}"]`);
    const w=360,h=300,n=data.n;
    const v={yaw:0,pitch:0,step:n};
    const fr=D.frame(data,{w,h,yaw:0,pitch:0});fr.sc*=.92; // масштаб с запасом: при повороте фигура не прыгает
    const items=list?[...list.children]:[];
    function draw(){
      svg.innerHTML=D.svg(data,{w,h,yaw:v.yaw,pitch:v.pitch,step:v.step,fr});
      if(bar){bar.querySelector('.fb-step').textContent=v.step>=n?'Готово':v.step===0?'Условие':`Шаг ${v.step} из ${n}`;
        bar.querySelector('.fb-prev').disabled=v.step<=0;bar.querySelector('.fb-next').disabled=v.step>=n;}
      items.forEach((li,i)=>li.classList.toggle('on',v.step<n&&i+1===v.step));
    }
    fig.classList.add('live');if(bar&&n)bar.hidden=false;if(list)list.classList.add('live');
    draw();
    const go=s=>{v.step=Math.max(0,Math.min(n,s));draw();};
    if(bar){bar.querySelector('.fb-prev').onclick=()=>go(v.step>=n?n-1:v.step-1);bar.querySelector('.fb-next').onclick=()=>go(v.step+1);}
    items.forEach((li,i)=>li.addEventListener('click',()=>{go(i+1);if(fig.getBoundingClientRect().bottom<60||fig.getBoundingClientRect().top>innerHeight-100)fig.scrollIntoView({behavior:'smooth',block:'center'});}));
    // поворот пальцем: только по горизонтали страница не скроллится (touch-action: pan-y)
    const paper=fig.querySelector('.paper');let drag=null;
    paper.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,yaw:v.yaw,pitch:v.pitch};paper.setPointerCapture(e.pointerId);});
    paper.addEventListener('pointermove',e=>{if(!drag)return;
      v.yaw=drag.yaw+(e.clientX-drag.x)*.012;v.pitch=Math.max(-.9,Math.min(.9,drag.pitch+(e.clientY-drag.y)*(e.pointerType==='mouse'?.01:0)));draw();});
    const up=()=>{drag=null;};paper.addEventListener('pointerup',up);paper.addEventListener('pointercancel',up);
    paper.addEventListener('dblclick',()=>{v.yaw=0;v.pitch=0;draw();});
  });
  // своя задача → «Разбор» в тренажёре: текст идёт только в адрес после #, на сервер не уходит
  document.querySelectorAll('form[data-solve]').forEach(f=>f.addEventListener('submit',e=>{
    e.preventDefault();const t=f.querySelector('textarea').value.trim();
    location.href=f.getAttribute('action')+(t?'#solve-text='+encodeURIComponent(t):'#solve');
  }));
})();

// Цена запуска на /tarify/: после 23:59 по Москве даты data-until показываем обычную цену (страницу пересоберут позже).
(function(){
  document.querySelectorAll('[data-until]').forEach(el=>{
    if(Date.now()<=Date.parse(el.dataset.until+'T23:59:59+03:00'))return;
    if(el.classList.contains('launch-note')){el.hidden=true;return;}
    const lp=el.querySelector('.lp'),rp=el.querySelector('.rp');if(lp&&rp){lp.hidden=true;rp.hidden=false;}
  });
})();
