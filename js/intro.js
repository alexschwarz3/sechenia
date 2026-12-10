// Вступление при первом заходе — история на прокрутке, всё рисуется живьём:
// куб проявляется в перспективе → на рёбрах встают точки → плоскость въезжает и режет куб по шестиугольнику →
// половинки расходятся, видно сечение → «разбор по фото»: рамка камеры, вспышка, шаги решения →
// камера отъезжает: куб — одно из зданий города из фигур, в окнах загорается свет (как на главной).
const INTRO=(()=>{
  const qs=new URLSearchParams(location.search);
  const forced=qs.get('intro');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STEPS=[
    {at:0,  h:'Сечения',t:'Тренажёр, где сечения многогранников строишь сам — прямо на экране'},
    {at:.15,h:'Три точки',t:'Как в задаче из учебника: на рёбрах отмечены точки'},
    {at:.31,h:'Плоскость режет фигуру',t:'Ты проводишь прямые и находишь сечение, сайт проверяет каждый шаг'},
    {at:.5, h:'Видно, что внутри',t:'Разрежь фигуру и посмотри на сечение с любой стороны'},
    {at:.65,h:'Разбор по фото',t:'Сфотографируй задачу из учебника — получишь решение по шагам'},
    {at:.81,h:'Город из фигур',t:'Каждая тема курса — новое здание. От нуля до задания 14 ЕГЭ'},
  ];
  // geometry
  const V={A:[-1,-1,1],B:[1,-1,1],C:[1,-1,-1],D:[-1,-1,-1],A1:[-1,1,1],B1:[1,1,1],C1:[1,1,-1],D1:[-1,1,-1]};
  const EDGES=[['A','B'],['B','C'],['C','D'],['D','A'],['A1','B1'],['B1','C1'],['C1','D1'],['D1','A1'],['A','A1'],['B','B1'],['C','C1'],['D','D1']];
  const FACES=[['A','B','C','D'],['A1','D1','C1','B1'],['A','A1','B1','B'],['B','B1','C1','C'],['C','C1','D1','D'],['D','D1','A1','A']];
  const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,k)=>a.map(v=>v*k);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/Math.hypot(...a));
  // midpoints of three skew edges: the plane through them cuts the cube in a regular hexagon
  const PTS=[{n:'K',p:lerp(V.A,V.B,.5)},{n:'L',p:lerp(V.C,V.C1,.5)},{n:'M',p:lerp(V.D1,V.A1,.5)}];
  const N=norm(cross(sub(PTS[1].p,PTS[0].p),sub(PTS[2].p,PTS[0].p))),D0=dot(N,PTS[0].p);
  const side=p=>dot(N,p)-D0;
  const clip=(poly,sg)=>{const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],sa=side(a)*sg,sb=side(b)*sg;
    if(sa>=-1e-9)out.push(a);if((sa>1e-9&&sb<-1e-9)||(sa<-1e-9&&sb>1e-9))out.push(lerp(a,b,sa/(sa-sb)));}return out;};
  // the section polygon, ordered round its centre
  const HEX=(()=>{const r=[];for(const [a,b] of EDGES){const sa=side(V[a]),sb=side(V[b]);if(sa*sb<0)r.push(lerp(V[a],V[b],sa/(sa-sb)));}
    const c=mul(r.reduce(add,[0,0,0]),1/r.length),u=norm(sub(r[0],c)),w=cross(N,u);return r.sort((p,q)=>Math.atan2(dot(sub(p,c),w),dot(sub(p,c),u))-Math.atan2(dot(sub(q,c),w),dot(sub(q,c),u)));})();
  const PU=norm(sub(HEX[0],mul(HEX.reduce(add,[0,0,0]),1/6))),PW=cross(N,PU);
  // the town that appears at the end: shapes around the cube (x, z, type, width, height)
  const TOWN=[[-3.4,-1.2,'box',1.1,1.8],[-5.2,-2.6,'tower',.8,3.4],[-2.2,-3.6,'box',1.5,2.6],[3.2,-1,'pyr',1.3,2],[4.8,-2.8,'tower',.8,3.8],[2.2,-3.8,'box',1.4,2.2],[0,-5.6,'box',2,3],[-6.6,-.4,'pyr',1,1.4],[6.6,-.6,'box',1,1.4],[-4.6,1.2,'pyr',.9,1],[4.6,1.2,'box',.9,.9],[-7.4,-3.8,'box',1.2,2]];
  const ease=t=>t<=0?0:t>=1?1:1-Math.pow(1-t,3),inout=t=>t<=0?0:t>=1?1:t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  const seg=(p,a,b)=>ease((p-a)/(b-a)),win=(p,a,b)=>Math.max(0,Math.min(1,(p-a)/(b-a))),rnd=(i,k)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x);};
  let el=null,cv,ctx,scroller,p=0,raf=0,done=null,look='b',t0=performance.now();

  function frame(now){
    raf=0;const W=cv.clientWidth,H=cv.clientHeight,d=Math.min(2,devicePixelRatio||1);if(!W)return;
    if(cv.width!==Math.round(W*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d);}
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,W,H);
    const dark=look!=='a',time=(now-t0)/1000;
    const C=dark?{ink:'#f5f5f7',hid:'rgba(255,255,255,.26)',face:'255,255,255',sec:'#ff4d6d',secA:'255,77,109',given:'#30d158',acc:'#ff8050',ground:'rgba(255,255,255,.06)',win:'255,200,110'}
                :{ink:'#1c1c1e',hid:'rgba(28,28,30,.28)',face:'28,28,30',sec:'#d81e3c',secA:'216,30,60',given:'#248a3d',acc:'#f26b3a',ground:'rgba(28,28,30,.06)',win:'242,107,58'};
    // camera: turns slowly with the scroll, at the end pulls back and looks down on the town
    const back=inout(win(p,.8,.97)),idle=reduce?0:Math.sin(time*.4)*.04;
    const swing=inout(win(p,.47,.62)),yaw=-.62+p*.9+swing*2.45+idle,pitch=-(.38+swing*.22+back*.1),dist=7+back*12,f=Math.min(W,H*.62)*1.45,cx=W/2,cy=H*(.36+back*.02);
    const cY=Math.cos(yaw),sY=Math.sin(yaw),cP=Math.cos(pitch),sP=Math.sin(pitch);
    const cam=v=>{const x=cY*v[0]+sY*v[2],z=-sY*v[0]+cY*v[2],y=cP*v[1]-sP*z,zz=sP*v[1]+cP*z+dist;return [cx+f*x/zz,cy-f*y/zz,zz];};
    const path=pts=>{ctx.beginPath();pts.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();};
    const line=(a,b,c,w,dash)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.setLineDash(dash||[]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();ctx.setLineDash([]);};
    const camW=[sY*cP*dist,-sP*dist,-cY*cP*dist];
    // a face looks at us when its outward normal (away from the body's centre) points to the camera
    const facing=(q,ctr)=>{const c=mul(q.reduce(add,[0,0,0]),1/q.length);let n=cross(sub(q[1],q[0]),sub(q[2],q[0]));if(dot(n,sub(c,ctr))<0)n=mul(n,-1);return dot(n,sub(camW,c))>0;};
    const outN=(q,ctr)=>{const c=mul(q.reduce(add,[0,0,0]),1/q.length);let n=norm(cross(sub(q[1],q[0]),sub(q[2],q[0])));return dot(n,sub(c,ctr))<0?mul(n,-1):n;};
    const O=[0,0,0];
    const L=norm([-.5,.8,.6]);
    ctx.lineCap='round';ctx.lineJoin='round';
    // ground: a soft shadow under the cube, a floor grid that appears with the town
    {const s=cam([0,-1.05,0]),r=f*1.6/s[2];const g=ctx.createRadialGradient(s[0],s[1],0,s[0],s[1],r);g.addColorStop(0,dark?'rgba(0,0,0,.45)':'rgba(0,0,0,.12)');g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(s[0],s[1],r,r*.32,0,0,7);ctx.fill();}
    const town=seg(p,.84,.97);
    if(town>0){ctx.globalAlpha=town;ctx.strokeStyle=C.ground;ctx.lineWidth=1;
      for(let i=-9;i<=9;i++){line(cam([i,-1,-9]),cam([i,-1,6]),C.ground,1);line(cam([-9,-1,i*.8-3]),cam([9,-1,i*.8-3]),C.ground,1);}ctx.globalAlpha=1;}
    // the town rises around the cube; windows light up
    if(town>0){const B=[];
      TOWN.forEach(([x,z0,type,w,h],i)=>{const z=-z0;const g=seg(town,i*.04,i*.04+.5);if(g<=0)return;const hh=h*g,y0=-1;
        const pts=type==='pyr'?{base:[[x-w/2,y0,z-w/2],[x+w/2,y0,z-w/2],[x+w/2,y0,z+w/2],[x-w/2,y0,z+w/2]],top:[[x,y0+hh,z]]}:{base:[[x-w/2,y0,z-w/2],[x+w/2,y0,z-w/2],[x+w/2,y0,z+w/2],[x-w/2,y0,z+w/2]],top:[[x-w/2,y0+hh,z-w/2],[x+w/2,y0+hh,z-w/2],[x+w/2,y0+hh,z+w/2],[x-w/2,y0+hh,z+w/2]]};
        B.push({i,type,pts,x,z,w,hh,y0,depth:cam([x,0,z])[2]});});
      B.sort((a,b)=>b.depth-a.depth);
      for(const b of B){const q=b.pts,fs=[];
        if(b.type==='pyr'){for(let k=0;k<4;k++)fs.push([q.base[k],q.base[(k+1)%4],q.top[0]]);}
        else{for(let k=0;k<4;k++)fs.push([q.base[k],q.base[(k+1)%4],q.top[(k+1)%4],q.top[k]]);fs.push([q.top[0],q.top[3],q.top[2],q.top[1]]);}
        const bc=[b.x,b.y0+b.hh*.35,b.z];
        for(const fc of fs){if(!facing(fc,bc))continue;const sh=Math.max(0,dot(outN(fc,bc),L));
          path(fc.map(cam));ctx.fillStyle=dark?`rgba(${Math.round(70+60*sh)},${Math.round(72+60*sh)},${Math.round(120+50*sh)},1)`:`rgba(255,255,255,${.75+.25*sh})`;ctx.fill();ctx.strokeStyle=C.hid;ctx.lineWidth=1;ctx.stroke();}
        // windows on the box faces that look at us, lit one after another
        if(b.type!=='pyr'&&b.hh>1){const lit=seg(p,.9,1);for(let r=0;r<Math.floor(b.hh/.45);r++)for(let c=0;c<2;c++){const on=rnd(b.i,r*3+c)<lit*.9;if(!on)continue;
          const y=b.y0+.35+r*.45,xx=b.x-b.w/4+c*b.w/2,zf=b.z+b.w/2+.01,s=cam([xx,y,zf]);if(!facing([[b.x-b.w/2,0,zf],[b.x+b.w/2,0,zf],[b.x,1,zf]],[b.x,0,b.z]))continue;
          const sz=f*.07/s[2];ctx.fillStyle=`rgba(${C.win},${dark?.95:.8})`;if(dark){ctx.shadowColor=`rgba(${C.win},.9)`;ctx.shadowBlur=6;}ctx.fillRect(s[0]-sz/2,s[1]-sz*.7,sz,sz*1.4);ctx.shadowBlur=0;}}
      }}
    // the cube: drawn edge by edge, then shaded once it is cut
    const draw=seg(p,.01,.14),pin=seg(p,.15,.26),plane=seg(p,.31,.46),open=seg(p,.5,.62),solid=seg(p,.48,.56);
    if(open<=0){
      if(draw<1){ctx.globalAlpha=.14*(1-draw);EDGES.forEach(([a,b])=>line(cam(V[a]),cam(V[b]),C.ink,1.2,[4,6]));ctx.globalAlpha=1;}
      // faces fill softly before the cut
      if(solid>0)FACES.forEach(fc=>{const q=fc.map(n=>V[n]);if(!facing(q,O))return;const sh=Math.max(0,dot(outN(q,O),L));path(q.map(cam));ctx.fillStyle=`rgba(${C.face},${(.05+.08*sh)*solid})`;ctx.fill();});
      EDGES.forEach(([a,b],i)=>{const e=win(draw,i/12*.7,i/12*.7+.3);if(e<=0)return;const A=cam(V[a]),Bp=cam(V[b]);
        const front=FACES.some(fc=>fc.includes(a)&&fc.includes(b)&&facing(fc.map(n=>V[n]),O));line(A,lerp(A,Bp,e),front?C.ink:C.hid,front?2:1.3,front?null:[5,5]);});
    }else{
      // two halves part along the plane's normal; the cut faces are the hexagon
      // the half nearer to us slides aside, the far half stays and shows its hexagon face
      const halves=[1,-1].map(sg=>{const off=sg<0?mul(N,-open*.12):add(mul(PU,open*1.5),[0,open*.9,0]);const parts=[];
        FACES.forEach(fc=>{const q=clip(fc.map(n=>V[n]),sg);if(q.length>=3)parts.push({q:q.map(v=>add(v,off)),cap:false});});
        parts.push({q:HEX.map(v=>add(v,off)),cap:true});
        const ctr=add(mul(N,sg*.45),off);return {parts,ctr,sg,z:cam(ctr)[2]};}).sort((a,b)=>b.z-a.z);
      for(const h of halves)for(const pt of h.parts){ctx.globalAlpha=h.sg>0?Math.max(0,1-open*1.15):1;if(!facing(pt.q,h.ctr))continue;const sh=Math.max(0,dot(outN(pt.q,h.ctr),L));
        path(pt.q.map(cam));
        if(pt.cap){ctx.fillStyle=`rgba(${C.secA},${.85})`;ctx.fill();ctx.strokeStyle=C.sec;ctx.lineWidth=2;ctx.stroke();}
        else{ctx.fillStyle=dark?`rgba(${Math.round(40+70*sh)},${Math.round(40+70*sh)},${Math.round(70+70*sh)},.96)`:`rgba(${Math.round(225+30*sh)},${Math.round(225+30*sh)},${Math.round(230+25*sh)},.97)`;ctx.fill();ctx.strokeStyle=C.ink;ctx.lineWidth=1.6;ctx.stroke();}}
    }
    // the three given points: they land on the edges one by one
    if(pin>0&&open<=0)PTS.forEach((t,i)=>{const e=win(pin,i*.25,i*.25+.5);if(e<=0)return;const q=cam(add(t.p,[0,(1-ease(e))*.6,0]));
      ctx.globalAlpha=Math.min(1,e*2);ctx.fillStyle=C.given;ctx.beginPath();ctx.arc(q[0],q[1],5,0,7);ctx.fill();
      ctx.font='italic 600 17px "Times New Roman",Georgia,serif';ctx.fillText(t.n,q[0]+9,q[1]-9);ctx.globalAlpha=1;});
    // the cutting plane slides in from the side; where it has already passed, the hexagon is drawn
    if(plane>0&&open<=0){const lead=-2.6+plane*5.2,cen=mul(N,D0),corner=(a,b)=>add(cen,add(mul(PU,a),mul(PW,b)));
      const out=1-win(p,.46,.5),qd=[corner(lead-3.6,-1.8),corner(lead,-1.8),corner(lead,1.8),corner(lead-3.6,1.8)];
      ctx.globalAlpha=.9*out;path(qd.map(cam));ctx.fillStyle=`rgba(${C.secA},.08)`;ctx.fill();ctx.strokeStyle=`rgba(${C.secA},.55)`;ctx.lineWidth=1.2;ctx.stroke();
      for(let g=-1.5;g<=1.5;g+=.75){line(cam(corner(lead-3.6,g)),cam(corner(lead,g)),`rgba(${C.secA},.16)`,1);}ctx.globalAlpha=1;
      // the part of the hexagon on the passed side
      const shown=[];for(let i=0;i<6;i++){const a=HEX[i],b=HEX[(i+1)%6],ua=dot(sub(a,cen),PU),ub=dot(sub(b,cen),PU);
        if(ua<=lead&&ub<=lead)shown.push([a,b]);else if(ua<=lead||ub<=lead){const tt=(lead-ua)/(ub-ua);shown.push(ua<=lead?[a,lerp(a,b,tt)]:[lerp(a,b,tt),b]);}}
      shown.forEach(([a,b])=>line(cam(a),cam(b),C.sec,2.8));
      if(plane>=1){path(HEX.map(cam));ctx.fillStyle=`rgba(${C.secA},${.22*win(p,.46,.5)})`;ctx.fill();}}
    // photo: a phone frame rises round the scene, a shutter, a flash, then the steps of the solution
    const ph=win(p,.64,.8);
    if(ph>0&&ph<1){const o=Math.min(1,ph*5,(1-ph)*5),fw=Math.min(W*.78,300),fh=fw*1.25,fx=cx-fw/2,fy=cy-fh*.52+(1-ease(Math.min(1,ph*3)))*80;
      ctx.globalAlpha=o;ctx.strokeStyle=C.ink;ctx.lineWidth=2.5;ctx.beginPath();ctx.roundRect?ctx.roundRect(fx,fy,fw,fh,26):ctx.rect(fx,fy,fw,fh);ctx.stroke();
      ctx.beginPath();ctx.arc(cx,fy+fh-26,13,0,7);ctx.stroke();ctx.beginPath();ctx.arc(cx,fy+fh-26,9,0,7);ctx.fillStyle=C.ink;ctx.fill();
      if(ph>.3&&ph<.38){ctx.globalAlpha=(1-Math.abs((ph-.34)/.04))*.7;ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);}
      ctx.globalAlpha=1;
      // numbered steps of the solution appear along the hexagon's sides (they really are a sequence)
      if(ph>.4){const k=Math.min(3,Math.floor((ph-.4)/.12)+1);for(let i=0;i<k;i++){const a=cam(HEX[i*2]),b=cam(HEX[i*2+1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
        ctx.fillStyle=C.acc;ctx.beginPath();ctx.arc(m[0],m[1],11,0,7);ctx.fill();ctx.fillStyle='#fff';ctx.font='700 13px -apple-system,system-ui,sans-serif';ctx.textAlign='center';ctx.fillText(String(i+1),m[0],m[1]+4.5);ctx.textAlign='left';}}}
  }
  function onScroll(){
    const max=scroller.scrollHeight-scroller.clientHeight;p=max>0?Math.min(1,Math.max(0,scroller.scrollTop/max)):1;
    let k=0;STEPS.forEach((s,i)=>{if(p>=s.at)k=i;});
    el.querySelectorAll('.intro-step').forEach((n,i)=>n.classList.toggle('on',i===k));
    el.querySelector('.intro-dots').innerHTML=STEPS.map((s,i)=>`<i class="${i===k?'on':''}"></i>`).join('');
    el.classList.toggle('at-end',p>.93);el.classList.toggle('at-start',p<.03);
    kick();
  }
  // a quiet idle sway keeps the picture alive even when nobody scrolls
  function kick(){if(!raf&&el)raf=requestAnimationFrame(t=>{frame(t);if(!reduce&&el)kick();});}
  function close(){if(!el)return;try{localStorage.setItem('sech-intro','1');}catch(e){}
    const e=el;el=null;e.classList.add('out');setTimeout(()=>e.remove(),reduce?0:300);if(done)done();}
  function show(cb,variant){
    done=cb;look=variant||forced||'b';
    el=document.createElement('div');el.className='intro intro-'+(look==='a'?'a':'b');el.setAttribute('role','dialog');el.setAttribute('aria-label','О сайте');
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
    if(reduce){el.classList.add('still');p=1;}
    onScroll();
  }
  const should=()=>{if(forced)return true;try{return !localStorage.getItem('sech-intro');}catch(e){return false;}};
  return {show,should,set:v=>{if(el){scroller.scrollTop=v*(scroller.scrollHeight-scroller.clientHeight);onScroll();}}};
})();
