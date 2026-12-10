// Вступление при первом заходе: листаешь — куб рисуется линиями, на рёбрах появляются точки,
// строится сечение, угол отрезается и улетает, а куб поворачивается и становится логотипом сайта.
// Всё рисуется живьём на canvas, кадр зависит только от того, насколько пролистано (без роликов).
const INTRO=(()=>{
  const qs=new URLSearchParams(location.search);
  const forced=qs.get('intro');                // ?intro=a|b — показать вариант (для просмотра)
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STEPS=[
    {at:0,   h:'Сечения',t:'Тренажёр по стереометрии: строишь сечения многогранников прямо на экране'},
    {at:.2,  h:'Как в задаче',t:'Отмечены точки на рёбрах — нужно найти, как плоскость режет фигуру'},
    {at:.4,  h:'Строишь сам',t:'Проводишь прямые, продлеваешь рёбра. Сайт проверяет каждый шаг и подсказывает'},
    {at:.62, h:'Разбор по фото',t:'Застрял на домашке — сфотографируй условие, и сайт разберёт его по шагам'},
    {at:.82, h:'От нуля до ЕГЭ',t:'Курс по шагам: от «что такое ребро» до задания 14 профильного ЕГЭ'},
  ];
  // the cube and the corner that will be cut off: vertex V and the points on its three edges
  const V3={A:[-1,-1,1],B:[1,-1,1],C:[1,-1,-1],D:[-1,-1,-1],A1:[-1,1,1],B1:[1,1,1],C1:[1,1,-1],D1:[-1,1,-1]};
  const EDGES=[['A','B'],['B','C'],['C','D'],['D','A'],['A1','B1'],['B1','C1'],['C1','D1'],['D1','A1'],['A','A1'],['B','B1'],['C','C1'],['D','D1']];
  const FACES=[['A','B','C','D'],['A1','D1','C1','B1'],['A','A1','B1','B'],['B','B1','C1','C'],['C','C1','D1','D'],['D','D1','A1','A']];
  const CUT='B1',T=.52;  // the corner B1, the points K, L, M at 52% of its edges
  const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,k)=>a.map(v=>v*k);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=Math.hypot(...a);return mul(a,1/l);};
  const PTS=[['K','A1'],['L','C1'],['M','B']].map(([n,o])=>({n,p:lerp(V3[CUT],V3[o],T)}));
  const PN=norm(cross(sub(PTS[1].p,PTS[0].p),sub(PTS[2].p,PTS[0].p))),PD=dot(PN,PTS[0].p),VS=Math.sign(dot(PN,V3[CUT])-PD);
  const clip=(poly,keepV)=>{const out=[],s=p=>(dot(PN,p)-PD)*VS*(keepV?1:-1);
    for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],sa=s(a),sb=s(b);if(sa>=-1e-9)out.push(a);if((sa>1e-9&&sb<-1e-9)||(sa<-1e-9&&sb>1e-9))out.push(lerp(a,b,sa/(sa-sb)));}return out;};
  const ease=t=>t<=0?0:t>=1?1:1-Math.pow(1-t,3),seg=(p,a,b)=>ease((p-a)/(b-a)),win=(p,a,b)=>Math.max(0,Math.min(1,(p-a)/(b-a)));
  let el=null,cv,ctx,scroller,p=0,raf=0,done=null,look='a';

  function frame(){
    raf=0;const W=cv.clientWidth,H=cv.clientHeight,d=Math.min(2,devicePixelRatio||1);if(!W)return;
    if(cv.width!==Math.round(W*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d);}
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,W,H);
    const dark=look==='b',ink=dark?'#f5f5f7':'#1c1c1e',hid=dark?'rgba(255,255,255,.28)':'rgba(28,28,30,.28)',sec=dark?'#ff4d6d':'#d81e3c',given=dark?'#30d158':'#248a3d',acc=dark?'#ff8050':'#f26b3a';
    // turning: from a 3/4 view to the isometric view where the cube reads as the hexagon of the logo
    const k=seg(p,.0,.95),yaw=-.35+(Math.PI/4+.35)*k,pitch=.32+(Math.atan(1/Math.SQRT2)-.32)*k;
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const rot=v=>{const x=cy*v[0]+sy*v[2],z=-sy*v[0]+cy*v[2];return [x,cp*v[1]-sp*z,sp*v[1]+cp*z];};
    const S=Math.min(W*.27,H*.2),cx=W/2,cyS=H*.36;
    const P=v=>{const r=rot(v);return [cx+r[0]*S,cyS-r[1]*S,r[2]];};
    const line=(a,b,c,w,dash)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.setLineDash(dash||[]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();ctx.setLineDash([]);};
    const poly=(pts,fill,stroke,w)=>{ctx.beginPath();pts.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w||2;ctx.lineJoin='round';ctx.stroke();}};
    const faceVis=f=>{const n=cross(sub(V3[f[1]],V3[f[0]]),sub(V3[f[2]],V3[f[0]]));return rot(n)[2]<0;};
    ctx.lineCap='round';
    const draw=seg(p,.02,.18),pts=seg(p,.2,.3),secL=seg(p,.4,.5),secF=seg(p,.5,.58),cut=seg(p,.64,.8),gone=win(p,.72,.84),solid=seg(p,.6,.72);
    // 1) edges are drawn one after another, like with a pencil
    if(cut<=0){
      if(draw<1){ctx.globalAlpha=.12*(1-draw);EDGES.forEach(([a,b])=>line(P(V3[a]),P(V3[b]),ink,1.2,[4,6]));ctx.globalAlpha=1;}
      EDGES.forEach(([a,b],i)=>{const e=win(draw,i/EDGES.length*.7,i/EDGES.length*.7+.3);if(e<=0)return;
        const A=P(V3[a]),B=P(V3[b]),vis=FACES.some(f=>f.includes(a)&&f.includes(b)&&faceVis(f));
        line(A,lerp(A,B,e),vis?ink:hid,vis?2:1.4,vis?null:[5,5]);});
    }else{
      // 2) after the cut: the solid without its corner, faces shaded; the corner piece flies away
      const L=norm([-.4,.7,.6]),faces=[];
      FACES.forEach(f=>{const q=clip(f.map(n=>V3[n]),false);if(q.length>=3)faces.push({q,n:norm(cross(sub(V3[f[1]],V3[f[0]]),sub(V3[f[2]],V3[f[0]]))),cap:false});});
      faces.push({q:PTS.map(t=>t.p),n:mul(PN,-VS),cap:true});
      for(const f of faces){const r=rot(f.n);if(r[2]>=0)continue;const sh=Math.max(0,dot(f.n,L));
        const pp=f.q.map(P);
        if(f.cap)poly(pp,sec,null);else poly(pp,dark?`rgba(255,255,255,${.06+.1*sh*solid})`:`rgba(28,28,30,${.04+.1*(1-sh)*solid})`,null);
        poly(pp,null,f.cap?sec:ink,2);}
      // the corner tetrahedron leaves along the normal and fades
      if(gone<1){const off=mul(PN,VS*cut*1.6),V=add(V3[CUT],off),K=PTS.map(t=>add(t.p,off));
        ctx.globalAlpha=1-gone;
        [[V,K[0],K[1]],[V,K[1],K[2]],[V,K[2],K[0]]].forEach(tri=>poly(tri.map(P),dark?'rgba(255,255,255,.08)':'rgba(28,28,30,.05)',ink,2));
        poly(K.map(P),sec,sec,2);ctx.globalAlpha=1;}
    }
    // 3) the given points on the three edges
    if(pts>0&&gone<1){ctx.globalAlpha=1-gone;
      PTS.forEach((t,i)=>{const e=win(pts,i*.25,i*.25+.5);if(e<=0)return;const q=P(cut>0?add(t.p,mul(PN,VS*cut*1.6)):t.p),r=4.5*(e<1?.6+.4*e:1);
        ctx.fillStyle=given;ctx.beginPath();ctx.arc(q[0],q[1],r,0,7);ctx.fill();
        ctx.font='italic 600 17px "Times New Roman",Georgia,serif';ctx.fillText(t.n,q[0]+8,q[1]-8);});
      ctx.globalAlpha=1;}
    // 4) the section: its sides are drawn, then it fills
    if(secL>0&&cut<=0){const q=PTS.map(t=>P(t.p));
      if(secF>0)poly(q,dark?`rgba(255,77,109,${.28*secF})`:`rgba(216,30,60,${.16*secF})`,null);
      for(let i=0;i<3;i++){const e=win(secL,i/3,(i+1)/3);if(e>0)line(q[i],lerp(q[i],q[(i+1)%3],e),sec,2.6);}
      // a quiet check mark of approval when the section closes
      if(secF>0&&secF<1){}}
    // 5) «photo»: a camera frame closes round the cube, a scan line runs, a short flash
    const cam=win(p,.6,.8);
    if(cam>0&&cam<1){const R=S*1.75,o=1-Math.abs(cam*2-1),g=R*(1+.25*(1-ease(Math.min(1,cam*2.2)))),c=dark?'rgba(255,255,255,.85)':'rgba(28,28,30,.8)',L2=R*.32;
      ctx.globalAlpha=Math.min(1,o*2.2);ctx.strokeStyle=c;ctx.lineWidth=2.4;
      for(const [sx,sy2] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const x=cx+sx*g,y=cyS+sy2*g;ctx.beginPath();ctx.moveTo(x,y-sy2*-L2*0+0);ctx.moveTo(x-sx*0,y);ctx.lineTo(x-sx*L2,y);ctx.moveTo(x,y);ctx.lineTo(x,y-sy2*L2);ctx.stroke();}
      if(cam>.35&&cam<.75){const u=(cam-.35)/.4,y=cyS-g+2*g*u;ctx.strokeStyle=acc;ctx.lineWidth=2;ctx.globalAlpha=.8*o;ctx.beginPath();ctx.moveTo(cx-g+8,y);ctx.lineTo(cx+g-8,y);ctx.stroke();}
      if(cam>.78&&cam<.86){ctx.globalAlpha=(1-Math.abs((cam-.82)/.04))*.5;ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);}
      ctx.globalAlpha=1;}
  }
  function onScroll(){
    const max=scroller.scrollHeight-scroller.clientHeight;p=max>0?Math.min(1,Math.max(0,scroller.scrollTop/max)):1;
    // the caption of the current step
    let k=0;STEPS.forEach((s,i)=>{if(p>=s.at)k=i;});
    el.querySelectorAll('.intro-step').forEach((n,i)=>n.classList.toggle('on',i===k));
    el.querySelector('.intro-dots').innerHTML=STEPS.map((s,i)=>`<i class="${i===k?'on':''}"></i>`).join('');
    el.classList.toggle('at-end',p>.9);el.classList.toggle('at-start',p<.03);
    if(!raf)raf=requestAnimationFrame(frame);
  }
  function close(){if(!el)return;try{localStorage.setItem('sech-intro','1');}catch(e){}
    el.classList.add('out');setTimeout(()=>{el.remove();el=null;},reduce?0:300);if(done)done();}
  function show(cb,variant){
    done=cb;look=variant||forced||'a';
    el=document.createElement('div');el.className='intro intro-'+look;el.setAttribute('role','dialog');el.setAttribute('aria-label','О сайте');
    el.innerHTML=`<div class="intro-scroll"><div class="intro-stage">
      <canvas class="intro-cv" aria-hidden="true"></canvas>
      <button class="intro-skip">Пропустить</button>
      <div class="intro-text">${STEPS.map((s,i)=>`<div class="intro-step${i?'':' on'}"><h2>${s.h}</h2><p>${s.t}</p></div>`).join('')}</div>
      <div class="intro-foot"><div class="intro-dots"></div><p class="intro-hint">Листай вниз<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></p>
      <button class="btn primary intro-go">Начать</button></div>
    </div><div class="intro-track"></div></div>`;
    document.body.appendChild(el);
    cv=el.querySelector('.intro-cv');ctx=cv.getContext('2d');scroller=el.querySelector('.intro-scroll');
    scroller.addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);
    el.querySelector('.intro-skip').onclick=close;el.querySelector('.intro-go').onclick=close;
    // with reduced motion: no scrolling story, the finished picture and every line at once
    if(reduce){el.classList.add('still');p=1;}
    onScroll();
  }
  const should=()=>{if(forced)return true;try{return !localStorage.getItem('sech-intro');}catch(e){return false;}};
  return {show,should,set:v=>{p=v;if(el){scroller.scrollTop=v*(scroller.scrollHeight-scroller.clientHeight);onScroll();}}};
})();
