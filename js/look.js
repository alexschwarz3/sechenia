// Фирменный вид: любой прогресс — красное сечение, которое поднимается внутри фигуры темы.
// SOLIDLOOK.svg — маленькая неподвижная фигура (темы, цель дня); SOLIDLOOK.spin — живая фигура, которую крутят пальцем.
const SOLIDLOOK=(()=>{
  // у каждой темы своя фигура: по ней видно, где ты в курсе
  const THEME_SOLID=['cube','tetra','prism','box','pyr4','prism6','pyr3','cube','pyr4','prism4','slant','pyr6','frustum','prism5','tetra','trap','pyr5','pyrSA','box'];
  const themeSolid=k=>THEME_SOLID[k]||'cube';
  const YAW=-0.55,PITCH=0.42;
  function rot(p,yaw,pitch){
    const cy=Math.cos(yaw),sy=Math.sin(yaw),x1=cy*p[0]+sy*p[2],z1=-sy*p[0]+cy*p[2];
    const cp=Math.cos(pitch),sp=Math.sin(pitch);return [x1,cp*p[1]-sp*z1,sp*p[1]+cp*z1];
  }
  // сечение горизонтальной плоскостью на высоте t (0 — дно, 1 — верх)
  function sectionAt(S,t){
    const ys=Object.values(S.V).map(v=>v[1]),y0=Math.min(...ys),y1=Math.max(...ys),yl=y0+t*(y1-y0),pts=[];
    for(const e of S.edges){const A=S.V[e.a],B=S.V[e.b],da=A[1]-yl,db=B[1]-yl;
      if(da*db<0){const k=da/(da-db);pts.push([A[0]+(B[0]-A[0])*k,yl,A[2]+(B[2]-A[2])*k]);}}
    if(pts.length<3)return [];
    const c=pts.reduce((s,p)=>[s[0]+p[0]/pts.length,0,s[2]+p[2]/pts.length],[0,0,0]);
    return pts.sort((a,b)=>Math.atan2(a[2]-c[2],a[0]-c[0])-Math.atan2(b[2]-c[2],b[0]-c[0]));
  }
  // всё, что нужно нарисовать: видимые и невидимые рёбра, сечение, видимые грани
  function scene(key,t,yaw,pitch,size,pad){
    const S=SOLIDS[key],c=S.center,P={},R=Math.max(...Object.values(S.V).map(v=>Math.hypot(v[0]-c[0],v[1]-c[1],v[2]-c[2])));
    const k=(size/2-pad)/R,tp=p=>{const r=rot([p[0]-c[0],p[1]-c[1],p[2]-c[2]],yaw,pitch);return [size/2+r[0]*k,size/2-r[1]*k];};
    for(const n in S.V)P[n]=tp(S.V[n]);
    const vis=S.faces.map(f=>rot(f.n,yaw,pitch)[2]>1e-6);
    const edges=S.edges.map(e=>({a:P[e.a],b:P[e.b],vis:e.faces.some(fi=>vis[fi])}));
    const tt=t>0&&t<1?Math.min(0.96,Math.max(0.05,t)):t;
    return {P,c:tp(c),edges,faces:S.faces.map((f,i)=>vis[i]?f.names.map(n=>P[n]):null).filter(Boolean),sec:tt>0&&tt<1?sectionAt(S,tt).map(tp):[],full:t>=1};
  }
  const f1=v=>v.toFixed(1),pts=a=>a.map(p=>f1(p[0])+','+f1(p[1])).join(' ');
  function svg(key,t,size=44,yaw=YAW,pitch=PITCH){
    const sc=scene(key,t,yaw,pitch,100,8);
    let s=`<svg class="look-solid" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">`;
    if(sc.full)s+=sc.faces.map(f=>`<polygon points="${pts(f)}" fill="var(--section-fill)"/>`).join('');
    s+=`<g fill="none" stroke="var(--hidden)" stroke-width="2.4" stroke-dasharray="5 4">${sc.edges.filter(e=>!e.vis).map(e=>`<path d="M${pts([e.a])}L${pts([e.b])}"/>`).join('')}</g>`;
    if(sc.sec.length)s+=`<polygon points="${pts(sc.sec)}" fill="var(--section-fill)" stroke="var(--section)" stroke-width="3.6" stroke-linejoin="round"/>`;
    s+=`<g fill="none" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${sc.edges.filter(e=>e.vis).map(e=>`<path d="M${pts([e.a])}L${pts([e.b])}"/>`).join('')}</g></svg>`;
    return s;
  }
  // живая фигура: тянешь — крутится, отпускаешь — докручивается и останавливается; сечение поднимается от from до t
  function spin(host,key,t,o={}){
    const old=host.querySelector('canvas.look-spin');if(old&&old._stop)old._stop();
    host.querySelectorAll('canvas.look-spin').forEach(c=>c.remove());
    const cv=document.createElement('canvas');cv.className='look-spin';cv.setAttribute('aria-hidden','true');host.prepend(cv);
    const ctx=cv.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let yaw=YAW-(reduce?0:0.9),vel=reduce?0:0.0021,pitch=PITCH,drag=null,trail=[],prev=0,raf=0,stopped=false,born=performance.now();
    const from=o.from==null?0:o.from,dur=reduce?0:1300;
    // цвета темы спрашиваем раз за кадр, а не на каждую линию
    let cs=null;const memo={},col=n=>memo[n]||(memo[n]=cs.getPropertyValue(n).trim());
    function frame(now){
      raf=0;if(stopped)return;
      const W=cv.clientWidth,H=cv.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);if(!W||!H){raf=requestAnimationFrame(frame);return;}
      if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
      const e=dur?Math.min(1,(now-born)/dur):1,ease=1-Math.pow(1-e,3),tt=from+(t-from)*ease;
      cs=getComputedStyle(cv);for(const k in memo)delete memo[k];
      const dt=prev&&now-prev<120?now-prev:16.7;prev=now; // скорость — в рад/мс: одинаково при любой частоте кадров
      if(!drag){const f=Math.exp(-dt/270);yaw+=vel*270*(1-f);vel*=f;if(Math.abs(vel)<2.4e-5)vel=0;}
      const size=Math.min(W,H),sc=scene(key,tt,yaw,pitch,size,o.pad||14);
      ctx.setTransform(dpr,0,0,dpr,(W-size)/2*dpr,(H-size)/2*dpr);ctx.clearRect(-W,-H,3*W,3*H);
      ctx.lineJoin='round';ctx.lineCap='round';
      if(sc.full){ctx.fillStyle=col('--section-fill');for(const f of sc.faces){ctx.beginPath();f.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fill();}}
      ctx.strokeStyle=col('--hidden');ctx.lineWidth=1.4;ctx.setLineDash([5,4]);
      for(const s of sc.edges)if(!s.vis){ctx.beginPath();ctx.moveTo(...s.a);ctx.lineTo(...s.b);ctx.stroke();}
      ctx.setLineDash([]);
      if(sc.sec.length){ctx.beginPath();sc.sec.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();
        ctx.fillStyle=col('--section-fill');ctx.fill();ctx.strokeStyle=col('--section');ctx.lineWidth=2.4;ctx.stroke();}
      ctx.strokeStyle=col('--ink');ctx.lineWidth=1.8;
      for(const s of sc.edges)if(s.vis){ctx.beginPath();ctx.moveTo(...s.a);ctx.lineTo(...s.b);ctx.stroke();}
      // vertex names, pushed a little outward from the middle of the figure
      if(o.labels){ctx.font='italic 600 15px "Times New Roman",Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=col('--ink');
        for(const n in sc.P){const p=sc.P[n],dx=p[0]-sc.c[0],dy=p[1]-sc.c[1],d=Math.hypot(dx,dy)||1;
          ctx.beginPath();ctx.arc(p[0],p[1],2.2,0,Math.PI*2);ctx.fill();
          ctx.fillText(n.replace(/1/g,'₁'),p[0]+dx/d*13,p[1]+dy/d*13);}}
      if(drag||vel||e<1)raf=requestAnimationFrame(frame);
    }
    const kick=()=>{if(!raf)raf=requestAnimationFrame(frame);};
    cv.addEventListener('pointerdown',ev=>{drag={x:ev.clientX,y:ev.clientY,t:performance.now()};vel=0;trail=[];cv.setPointerCapture(ev.pointerId);kick();
      if(o.onSpin)o.onSpin();});
    cv.addEventListener('pointermove',ev=>{if(!drag)return;const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;
      yaw+=dx*0.012;const t=performance.now();trail=trail.filter(m=>t-m.t<100);trail.push({t,y:yaw});if(ev.pointerType==='mouse')pitch=Math.max(-0.2,Math.min(1.2,pitch+dy*0.008));
      drag.x=ev.clientX;drag.y=ev.clientY;kick();});
    const up=()=>{if(!drag)return;drag=null;const a=trail[0],b=trail[trail.length-1];
      vel=a&&a!==b&&performance.now()-b.t<60&&b.t-a.t>=12?Math.max(-0.015,Math.min(0.015,(b.y-a.y)/(b.t-a.t))):0;kick();};
    cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
    cv._stop=()=>{stopped=true;if(raf)cancelAnimationFrame(raf);};
    cv._redraw=kick;
    kick();return cv;
  }
  return {svg,spin,themeSolid,sectionAt};
})();
