// Город из многогранников на главной: каждая тема курса — здание.
// Небо идёт по часам устройства (рассвет, день, закат, ночь), здания — по прогрессу.
// Мелочи: новое здание вырастает, текущее строится по урокам, ночью горят окна
// только в построенных домах, нажатие на здание рассказывает о теме.
const CITY=(()=>{
  // форма каждого здания: тип, ширина, высота (в условных единицах)
  const SHAPES=[['box',30,46],['house',34,40],['tower',22,92],['pyr',34,46],['slab',40,64],['tetra',30,40],['tower',24,118],['house',30,54],['step',36,76],['pyr',28,58],['tower',20,100],['cyl',30,70],['box',36,52]];
  // небо по часу: верх, середина, низ
  const SKY=[[0,'#12102e','#241c63','#3d2a7a'],[4.8,'#12102e','#241c63','#3d2a7a'],[6.3,'#ffc59c','#ff9c8b','#ff7f98'],[8.5,'#4ea8f5','#7cc3fa','#b7defc'],[16.5,'#4ea8f5','#7cc3fa','#b7defc'],[18.6,'#ff9b45','#ff5f6d','#a8326e'],[20.4,'#3b2a8a','#5a3a9a','#b8557c'],[21.8,'#12102e','#241c63','#3d2a7a'],[24,'#12102e','#241c63','#3d2a7a']];
  // the site's accent follows the same sky: coral at dawn, blue by day, raspberry at sunset, violet at night
  const ACC=[[0,'#7a5cff'],[5.4,'#7a5cff'],[5.9,'#ff6a55'],[7.9,'#ff6a55'],[8.4,'#0a84ff'],[17.3,'#0a84ff'],[17.8,'#e8336f'],[19.9,'#e8336f'],[20.4,'#7a5cff'],[24,'#7a5cff']];
  const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
  const rgb=(c,a=1)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`;
  function skyAt(h){
    let i=0;while(i<SKY.length-2&&h>=SKY[i+1][0])i++;
    const A=SKY[i],B=SKY[i+1],t=Math.max(0,Math.min(1,(h-A[0])/((B[0]-A[0])||1)));
    const c=[1,2,3].map(k=>mix(hex(A[k]),hex(B[k]),t));
    // how much night it is: stars, moon, lit windows
    const night=h<4.8||h>=21.8?1:h<6.3?1-(h-4.8)/1.5:h>=20.4?(h-20.4)/1.4:0;
    return {c,night};
  }
  const hourNow=()=>{const q=+new URLSearchParams(location.search).get('hour');if(q||q===0&&location.search.includes('hour='))return q;const d=new Date();return d.getHours()+d.getMinutes()/60;};
  // the New Year town: from 1 December to 14 January (?ny=1 shows it any day)
  const qs=new URLSearchParams(location.search);
  // switched off: the user did not like it (2026-12-09); ?ny=1 still shows it
  const winter=()=>qs.get('ny')==='1';
  // New Year's night: fireworks from 23:00 on 31 December till 3:00 on 1 January
  const nyNight=()=>qs.get('ny')==='fire';
  // the festive season (1 December — 14 January): glass polyhedra hang in the sky of the town
  const festive=()=>{const q=qs.get('ny');if(q==='0')return false;if(q==='toys')return true;const d=new Date(),m=d.getMonth(),day=d.getDate();return m===11||(m===0&&day<=14);};
  // glass ornaments: unit polyhedra, faces counter-clockwise from outside
  const ORN=(()=>{const r=Math.sqrt(1/3);
    const cube={V:[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(v=>v.map(c=>c*.62)),F:[[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]]};
    const oct={V:[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],F:[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]]};
    const tet={V:[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(v=>v.map(c=>c*.72)),F:[[0,2,1],[0,1,3],[0,3,2],[1,2,3]]};
    const hex=(()=>{const V=[],F=[];for(let i=0;i<6;i++){const a=i*Math.PI/3;V.push([.78*Math.cos(a),.62,.78*Math.sin(a)]);}for(let i=0;i<6;i++){const a=i*Math.PI/3;V.push([.78*Math.cos(a),-.62,.78*Math.sin(a)]);}
      F.push([5,4,3,2,1,0]);F.push([6,7,8,9,10,11]);for(let i=0;i<6;i++){const j=(i+1)%6;F.push([i,j,j+6,i+6]);}return {V,F};})();
    const ico=(()=>{const t=(1+Math.sqrt(5))/2,V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(v=>{const l=Math.hypot(...v);return v.map(c=>c/l*.95);});
      const F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];return {V,F};})();
    return [oct,cube,ico,tet,hex];})();
  const TINT=[[242,107,58],[255,196,77],[120,190,255],[110,214,170],[255,138,190]];
  const GARL=['#ff5a4f','#ffd166','#7ee0b5','#ff8fd1','#8fc8ff'];
  const ease=t=>t<0?0:t>1?1:1-Math.pow(1-t,3);
  const easeBack=t=>{if(t<=0)return 0;if(t>=1)return 1;const c=1.5;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2);};
  // a stable pseudo-random number for building i, window k
  const rnd=(i,k)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x);};

  function mount(host,opt){
    host.innerHTML='';
    const cv=document.createElement('canvas');cv.className='city-cv';host.appendChild(cv);
    const ctx=cv.getContext('2d');
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let st={built:[],cur:-1,curFrac:0,grow:-1,growAt:0},boxes=[],toys=[],spin=[0,0,0,0,0,0,0],raf=0,t0=performance.now(),visible=true,lastBg='';
    const N=SHAPES.length;
    function set(o){st={...st,...o};}
    function size(){const d=Math.min(2,devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;if(cv.width!==Math.round(W*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d);}return {W,H,d};}
    function draw(now){
      raf=0;const {W,H,d}=size();if(!W)return;
      const t=(now-t0)/1000,h=hourNow(),sky=skyAt(h),[c0,c1,c2]=sky.c,nt=sky.night;
      ctx.setTransform(d,0,0,d,0,0);
      const g=ctx.createLinearGradient(0,0,W*.3,H);g.addColorStop(0,rgb(c0));g.addColorStop(.6,rgb(c1));g.addColorStop(1,rgb(c2));
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
      // the card below the picture continues the sky
      const cb=mix(mix(c1,c2,.5),[20,20,40],.28),bg=`linear-gradient(180deg,${rgb(cb)} 0,${rgb(mix(cb,[0,0,0],.3))} 100%)`;
      if(bg!==lastBg){lastBg=bg;const card=host.closest('.cont-card');if(card)card.style.background=bg;}
      const wn=winter(),G=wn?H-38:H-30; // ground line; in winter a wider band of snow in front holds the small firs
      // stars twinkle, a shooting star now and then
      if(nt>0){for(let i=0;i<48;i++){const x=rnd(i,1)*W,y=rnd(i,2)*(G-50),tw=reduce?1:.55+.45*Math.sin(t*(1+rnd(i,3)*2)+i);ctx.globalAlpha=nt*tw*(i%4?.55:.95);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,i%9?.8:1.4,0,7);ctx.fill();}
        const sp=(t%11)/1.1;if(!reduce&&sp<1){const x=W*(.15+.5*sp),y=20+30*sp;ctx.globalAlpha=nt*(1-sp);ctx.strokeStyle='#fff';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-26,y-12);ctx.stroke();}
        ctx.globalAlpha=1;}
      // the sun walks from left (morning) to right (evening); the moon at night
      const day=(h-6)/13;
      if(nt<1&&day>-.1&&day<1.1){const sx=W*(.1+.8*day),sy=G-30-Math.sin(Math.max(0,Math.min(1,day))*Math.PI)*(G-60),a=1-nt;
        const sg=ctx.createRadialGradient(sx,sy,0,sx,sy,60);sg.addColorStop(0,`rgba(255,255,255,${.95*a})`);sg.addColorStop(.28,`rgba(255,248,225,${.7*a})`);sg.addColorStop(1,'rgba(255,255,255,0)');
        ctx.fillStyle=sg;ctx.beginPath();ctx.arc(sx,sy,60,0,7);ctx.fill();}
      if(nt>0){ctx.globalAlpha=nt;ctx.fillStyle='#fff6d6';ctx.beginPath();ctx.arc(W*.82,38,13,0,7);ctx.fill();ctx.fillStyle=rgb(c0);ctx.beginPath();ctx.arc(W*.82+6,34,11.5,0,7);ctx.fill();ctx.globalAlpha=1;}
      // clouds drift by day
      if(nt<.5){for(let i=0;i<3;i++){const x=((i*170+(reduce?0:t)*(6+i*2.5))%(W+140))-70,y=26+i*24;ctx.fillStyle=`rgba(255,255,255,${(.5-i*.1)*Math.max(0,1-nt*2)})`;
        for(const [dx,dy,r] of [[0,0,13],[15,-5,17],[32,0,12],[16,5,11]]){ctx.beginPath();ctx.arc(x+dx,y+dy,r,0,7);ctx.fill();}}}
      // buildings
      const DX=9,DY=-5,gap=3;let tot=0;for(const s of SHAPES)tot+=s[1]+DX+gap;
      // in winter the big tree gets its own place on the left, the houses move over
      const lp=wn?Math.min(80,W*.2):0;
      const k=Math.min((W-24-lp)/tot,1.6),hk=Math.min(k*2.4,(G-46)/118);
      let x=12+lp+(W-24-lp-tot*k)/2;boxes=[];
      let animating=!reduce;
      for(let i=0;i<N;i++){
        const [type,w0,h0]=SHAPES[i],w=w0*k,hh=h0*hk,dx=DX*k,dy=DY*k;
        const built=!!st.built[i],cur=i===st.cur;
        let f=1; // height share: grows for a new building, by lessons for the current one
        if(built&&i===st.grow){const e=(now-st.growAt)/1400;f=easeBack(e);if(e>=1.6)st.grow=-1;}
        drawBuilding(type,x,G,w,hh,dx,dy,{built,cur,frac:st.curFrac,f,i,nt,c1,t,now});
        boxes.push({i,x0:x-2,x1:x+w+dx+2,y0:G-hh-24,y1:G+4});
        x+=(w0+DX+gap)*k;
      }
      // ground
      if(wn){
        // snowdrifts
        ctx.fillStyle=`rgba(255,255,255,${.92-nt*.15})`;ctx.beginPath();ctx.moveTo(0,H);ctx.lineTo(0,G+2);
        for(let xx=0;xx<=W;xx+=6)ctx.lineTo(xx,G+1-3*Math.sin(xx*.045)-2*Math.sin(xx*.13+1));
        ctx.lineTo(W,H);ctx.closePath();ctx.fill();
        // small firs between the houses
        for(const [fx,fh] of [[.33,22],[.5,19],[.67,23],[.84,20],[.97,18]])fir(fx*W,H-3,fh,nt,false,0);
        // the big tree: one bauble per finished topic, the star lights up when today's goal is met
        fir(12+lp/2,G+4,Math.min(lp*1.45,G*.66),nt,true,st.built.filter(Boolean).length,t);
      }else{
        ctx.fillStyle='rgba(0,0,0,.10)';ctx.fillRect(0,G,W,H-G);
        ctx.strokeStyle='rgba(255,255,255,.65)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,G+.5);ctx.lineTo(W,G+.5);ctx.stroke();
      }
      if(wn&&!reduce){for(let i=0;i<70;i++){const sp=12+rnd(i,7)*22,x=(rnd(i,5)*W+Math.sin(t*.8+i)*10+W)%W,y=(rnd(i,6)*H+t*sp)%H,r=.8+rnd(i,8)*1.6;
        ctx.globalAlpha=.55+rnd(i,9)*.4;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();}ctx.globalAlpha=1;}
      if(nyNight()&&!reduce)fireworks(W,G,t);
      if(festive())ornaments(W,G,t,nt);
      if(animating&&visible)raf=requestAnimationFrame(draw);
    }
    function drawBuilding(type,x,G,w,h,dx,dy,o){
      const {built,cur,f,i,nt}=o;
      const P=pts=>{ctx.beginPath();pts.forEach(([a,b],j)=>j?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();};
      const shapes=[];const y=G-h*(built?f:1);
      if(type==='box'||type==='tower'||type==='slab'||type==='house'||type==='step'||type==='cyl'){
        if(type==='step'){const lv=[[0,1,.34],[.18,.64,.33],[.34,.32,.33]];let yb=G;for(const [o0,ww,hs] of lv){const xx=x+w*o0,wi=w*ww,hi=h*hs*(built?f:1);
            shapes.push(['f',[[xx,yb],[xx+wi,yb],[xx+wi,yb-hi],[xx,yb-hi]],.96],['s',[[xx+wi,yb],[xx+wi+dx,yb+dy],[xx+wi+dx,yb-hi+dy],[xx+wi,yb-hi]],.7],['t',[[xx,yb-hi],[xx+wi,yb-hi],[xx+wi+dx,yb-hi+dy],[xx+dx,yb-hi+dy]],.84]);yb-=hi;}}
        else{
          shapes.push(['f',[[x,G],[x+w,G],[x+w,y],[x,y]],.96],['s',[[x+w,G],[x+w+dx,G+dy],[x+w+dx,y+dy],[x+w,y]],.7]);
          if(type==='house'){const r=h*.3*(built?f:1);shapes.push(['t',[[x,y],[x+w,y],[x+w/2,y-r]],.88],['s',[[x+w,y],[x+w+dx,y+dy],[x+w/2+dx,y-r+dy],[x+w/2,y-r]],.62]);}
          else if(type==='tower'){const r=h*.18*(built?f:1);shapes.push(['t',[[x,y],[x+w,y],[x+w/2+dx/2,y-r+dy/2]],.9],['s',[[x+w,y],[x+w+dx,y+dy],[x+w/2+dx/2,y-r+dy/2]],.66]);}
          else if(type==='cyl'){shapes.length=0;const rx=w/2,ry=Math.abs(dy)*.9,cx=x+rx+dx/2;
            shapes.push(['cyl',{cx,rx,ry,G,y}]);}
          else shapes.push(['t',[[x,y],[x+w,y],[x+w+dx,y+dy],[x+dx,y+dy]],.84]);
        }
      }else if(type==='pyr'){const a=[x+w/2+dx/2,G-h*(built?f:1)+dy/2];shapes.push(['f',[[x,G],[x+w,G],a],.95],['s',[[x+w,G],[x+w+dx,G+dy],a],.66]);}
      else{const a=[x+w*.42,G-h*(built?f:1)];shapes.push(['f',[[x,G],[x+w,G],a],.92],['s',[[x+w,G],[x+w*.7+dx,G+dy],a],.62]);}
      for(const s of shapes){
        if(s[0]==='cyl'){const {cx,rx,ry,G:g0,y:yt}=s[1];
          const body=()=>{ctx.beginPath();ctx.moveTo(cx-rx,g0);ctx.ellipse(cx,g0,rx,ry,0,Math.PI,0,true);ctx.lineTo(cx+rx,yt);ctx.ellipse(cx,yt,rx,ry,0,0,Math.PI,true);ctx.closePath();};
          if(built){body();const lg=ctx.createLinearGradient(cx-rx,0,cx+rx,0);lg.addColorStop(0,'rgba(255,255,255,.98)');lg.addColorStop(1,'rgba(255,255,255,.66)');ctx.fillStyle=lg;ctx.fill();
            ctx.beginPath();ctx.ellipse(cx,yt,rx,ry,0,0,7);ctx.fillStyle='rgba(255,255,255,.9)';ctx.fill();
            ctx.beginPath();ctx.ellipse(cx,yt-h*.12,rx*.55,ry*.55,0,0,7);}
          else{ctx.setLineDash([3,3]);ctx.strokeStyle=`rgba(255,255,255,${cur?.95:.5})`;ctx.lineWidth=cur?1.4:1;body();ctx.stroke();ctx.beginPath();ctx.ellipse(cx,yt,rx,ry,0,0,7);ctx.stroke();ctx.setLineDash([]);}
          continue;}
        P(s[1]);
        if(built){ctx.fillStyle=`rgba(255,255,255,${s[2]})`;ctx.fill();ctx.strokeStyle=`rgba(40,40,80,${.10*(1-nt)})`;ctx.lineWidth=.6;ctx.stroke();}
        else{ctx.setLineDash([3,3]);ctx.strokeStyle=`rgba(255,255,255,${cur?.95:.45})`;ctx.lineWidth=cur?1.4:1;ctx.stroke();ctx.setLineDash([]);}
      }
      // the building under construction fills up from the ground lesson by lesson
      if(cur&&o.frac>0){ctx.save();ctx.beginPath();ctx.rect(x-1,G-h*o.frac,w+dx+2,h*o.frac+1);ctx.clip();
        for(const s of shapes){if(s[0]==='cyl')continue;P(s[1]);ctx.fillStyle=`rgba(255,255,255,${s[2]*.8})`;ctx.fill();}ctx.restore();}
      if(cur){ctx.font='600 10px -apple-system,Inter,system-ui,sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText('строим',x+w/2+dx/2,G-h-(type==='house'?h*.3:type==='tower'?h*.18:0)-10);}
      // windows: by day a soft tint, at night some light up (all of them once the course is done)
      if(built&&f>.85&&(type==='box'||type==='tower'||type==='slab'||type==='house'||type==='cyl')){
        const ww=Math.max(2.5,w*.11),wh=ww*1.4,cols=Math.max(1,Math.floor((w-6)/(ww*2.1))),rows=Math.max(1,Math.floor((h-10)/(wh*2)));
        const ox=x+(w-cols*ww*2.1+ww*1.1)/2,all=st.built.filter(Boolean).length>=N;
        for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
          const wx=ox+c*ww*2.1,wy=G-h+8+r*wh*2;if(wy+wh>G-4)continue;
          const on=nt>.3&&(all||rnd(i,r*7+c)<.55);
          if(on){ctx.fillStyle=`rgba(255,214,106,${Math.min(1,nt*1.3)})`;ctx.shadowColor='rgba(255,200,80,.9)';ctx.shadowBlur=6;}
          else ctx.fillStyle=rgb(o.c1,.32+nt*.3);
          ctx.fillRect(wx,wy,ww,wh);ctx.shadowBlur=0;
        }
      }
      if(built&&f>.85&&winter()&&type!=='pyr'&&type!=='tetra'){
        const yt=G-h+(type==='house'||type==='tower'?2:3),n=Math.max(3,Math.round(w/6));
        ctx.strokeStyle=`rgba(60,60,80,${.35-nt*.15})`;ctx.lineWidth=.7;ctx.beginPath();
        for(let j=0;j<=n;j++){const u=j/n,xx=x+u*w,yy=yt+3.2*Math.sin(u*Math.PI*2)**2;j?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);}ctx.stroke();
        for(let j=0;j<=n;j++){const u=j/n,xx=x+u*w,yy=yt+3.2*Math.sin(u*Math.PI*2)**2,col=GARL[(i+j)%GARL.length],tw=.5+.5*Math.sin(o.t*3+j*1.7+i);
          ctx.globalAlpha=.55+.45*tw;ctx.fillStyle=col;if(nt>.2){ctx.shadowColor=col;ctx.shadowBlur=6*tw;}ctx.beginPath();ctx.arc(xx,yy+1.2,1.6,0,7);ctx.fill();ctx.shadowBlur=0;}
        ctx.globalAlpha=1;}
      if(built&&i===st.grow&&f<1.2){const e=(o.now-st.growAt)/1400;if(e>.6&&e<1.6){ctx.globalAlpha=Math.max(0,1-(e-.6));ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x+w/2,G-h-8,6+(e-.6)*28,0,7);ctx.stroke();ctx.globalAlpha=1;}}
    }
    // a fir made of three stacked triangles (a pyramid seen from the side)
    function fir(cx,base,h,nt,big,balls,t){
      const g1=nt>.5?'#1f5c45':'#2e8b5f',g2=nt>.5?'#184a38':'#24734e',w=h*.62;
      ctx.fillStyle='#7a5636';ctx.fillRect(cx-h*.05,base-h*.12,h*.1,h*.12);
      const tiers=[[0,1,.36],[.28,.78,.33],[.52,.54,.3]];const pts=[];
      for(const [o0,ww,hh] of tiers){const y0=base-h*.1-h*o0,ty=y0-h*hh-h*.08,hw=w*ww/2;
        ctx.fillStyle=g1;ctx.beginPath();ctx.moveTo(cx-hw,y0);ctx.lineTo(cx,ty);ctx.lineTo(cx+hw,y0);ctx.closePath();ctx.fill();
        ctx.fillStyle=g2;ctx.beginPath();ctx.moveTo(cx,ty);ctx.lineTo(cx+hw,y0);ctx.lineTo(cx,y0);ctx.closePath();ctx.fill();
        // snow on the branches
        ctx.fillStyle='rgba(255,255,255,.9)';ctx.beginPath();ctx.moveTo(cx-hw*.35,ty+(y0-ty)*.38);ctx.lineTo(cx,ty);ctx.lineTo(cx+hw*.35,ty+(y0-ty)*.38);ctx.quadraticCurveTo(cx,ty+(y0-ty)*.5,cx-hw*.35,ty+(y0-ty)*.38);ctx.fill();
        pts.push([cx,y0,hw,ty]);}
      if(!big)return;
      // baubles: one for each finished topic, in a fixed order over the tiers
      for(let b=0;b<Math.min(balls,N);b++){const tier=pts[b%3],[px,y0,hw,ty]=tier,u=(rnd(b,11)-.5)*1.4,v=.45+rnd(b,12)*.45;
        const bx=px+u*hw*v,by=ty+(y0-ty)*v,col=GARL[b%GARL.length];
        ctx.fillStyle=col;if(nt>.2){ctx.shadowColor=col;ctx.shadowBlur=5;}ctx.beginPath();ctx.arc(bx,by,h*.035+1,0,7);ctx.fill();ctx.shadowBlur=0;}
      // the star: lit when today's goal is met
      const top=pts[2][3],R=h*.075+2,on=!!st.goalMet;
      ctx.beginPath();for(let k2=0;k2<10;k2++){const a=-Math.PI/2+k2*Math.PI/5,r=k2%2?R*.45:R;ctx.lineTo(cx+r*Math.cos(a),top-2+r*Math.sin(a));}ctx.closePath();
      if(on){ctx.fillStyle='#ffd166';ctx.shadowColor='#ffd166';ctx.shadowBlur=10+4*Math.sin((t||0)*3);ctx.fill();ctx.shadowBlur=0;}
      else{ctx.strokeStyle='rgba(255,230,160,.9)';ctx.lineWidth=1.3;ctx.stroke();}
    }
    // glass ornaments on threads: as many as finished topics (at least three, at most seven)
    function ornaments(W,G,t,nt){
      const n=Math.max(3,Math.min(7,st.built.filter(Boolean).length));toys=[];
      for(let i=0;i<n;i++){
        const ax=W*(i+.5)/n+(rnd(i,21)-.5)*W/n*.35,len=14+rnd(i,22)*46,r=12+rnd(i,23)*5;
        spin[i]=(spin[i]||0)*.97;
        const sw=reduce?0:Math.sin(t*(.9+rnd(i,24)*.5)+i*1.9)*.06+spin[i]*.02,bx=ax+Math.sin(sw)*len,by=Math.cos(sw)*len;
        // thread and cap
        ctx.strokeStyle=`rgba(255,255,255,${.55-nt*.15})`;ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(ax,0);ctx.lineTo(bx,by);ctx.stroke();
        const cg=ctx.createLinearGradient(bx-3.5,0,bx+3.5,0);cg.addColorStop(0,'#c9a24a');cg.addColorStop(.5,'#fff1c2');cg.addColorStop(1,'#a67c2e');
        ctx.fillStyle=cg;ctx.beginPath();ctx.roundRect?ctx.roundRect(bx-3.5,by,7,4.5,1.5):ctx.rect(bx-3.5,by,7,4.5);ctx.fill();
        const cy=by+4+r*.92;toys.push({i,x:bx,y:cy,r});
        glass(bx,cy,r,ORN[i%ORN.length],(reduce?.6:t*.5)+i*1.3+(spinA[i]=(spinA[i]||0)+spin[i]*.05),.42+Math.sin(t*.3+i)*.08,TINT[i%TINT.length],nt);
      }
    }
    const spinA=[];
    function glass(cx,cy,r,S,ay,ax,c,nt){
      const ca=Math.cos(ay),sa=Math.sin(ay),cb=Math.cos(ax),sb=Math.sin(ax);
      const V=S.V.map(v=>{const x=v[0]*ca+v[2]*sa,z=-v[0]*sa+v[2]*ca,y=v[1];return [x,y*cb-z*sb,y*sb+z*cb];});
      const F=S.F.map(f=>{const p=f.map(i=>V[i]),u=[p[1][0]-p[0][0],p[1][1]-p[0][1],p[1][2]-p[0][2]],w=[p[2][0]-p[0][0],p[2][1]-p[0][1],p[2][2]-p[0][2]];
        let n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=Math.hypot(...n)||1;n=n.map(q=>q/l);
        return {p,n,z:p.reduce((a,q)=>a+q[2],0)/p.length};}).sort((a,b)=>a.z-b.z);
      const L=[-.45,-.65,-.6],path=f=>{ctx.beginPath();f.p.forEach((q,k)=>{const X=cx+q[0]*r,Y=cy+q[1]*r;k?ctx.lineTo(X,Y):ctx.moveTo(X,Y);});ctx.closePath();};
      // a soft glow behind the glass
      const gl=ctx.createRadialGradient(cx,cy,0,cx,cy,r*1.8);gl.addColorStop(0,`rgba(${c[0]},${c[1]},${c[2]},${.22+nt*.2})`);gl.addColorStop(1,`rgba(${c[0]},${c[1]},${c[2]},0)`);
      ctx.fillStyle=gl;ctx.beginPath();ctx.arc(cx,cy,r*1.8,0,7);ctx.fill();
      for(const f of F){const front=f.n[2]<0,lam=Math.max(0,f.n[0]*L[0]+f.n[1]*L[1]+f.n[2]*L[2]);
        path(f);
        if(!front){ctx.fillStyle=`rgba(${c[0]},${c[1]},${c[2]},.16)`;ctx.fill();ctx.strokeStyle='rgba(255,255,255,.28)';ctx.lineWidth=.6;ctx.stroke();continue;}
        const k=.55+.45*lam,col=c.map(q=>Math.min(255,Math.round(q*k+60*lam)));
        ctx.fillStyle=`rgba(${col[0]},${col[1]},${col[2]},.82)`;ctx.fill();
        ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=.8;ctx.stroke();
        if(lam>.8){ctx.fillStyle=`rgba(255,255,255,${(lam-.8)*2.2})`;ctx.fill();}}
      // a specular glint
      ctx.fillStyle='rgba(255,255,255,.85)';ctx.beginPath();ctx.ellipse(cx-r*.32,cy-r*.38,r*.13,r*.07,-.6,0,7);ctx.fill();
    }
    function fireworks(W,G,t){
      for(let b=0;b<3;b++){const per=2.2,ph=(t+b*.73)%per/per,id=Math.floor((t+b*.73)/per)*3+b;
        const cx=W*(.18+.64*rnd(id,1)),cy=18+(G*.45)*rnd(id,2),col=GARL[id%GARL.length],R=18+22*rnd(id,3);
        if(ph<.18){ctx.fillStyle='#fff';ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(cx,G-(G-cy)*(ph/.18),1.6,0,7);ctx.fill();}
        else{const e=(ph-.18)/.82;ctx.globalAlpha=Math.max(0,1-e);ctx.fillStyle=col;
          for(let k2=0;k2<22;k2++){const a=k2/22*Math.PI*2,r=R*Math.sqrt(e);ctx.beginPath();ctx.arc(cx+r*Math.cos(a),cy+r*Math.sin(a)+e*e*10,1.5,0,7);ctx.fill();}}
        ctx.globalAlpha=1;}
    }
    function kick(){if(!raf)raf=requestAnimationFrame(draw);}
    cv.addEventListener('click',e=>{const r=cv.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;
      const ty=toys.find(o=>Math.hypot(px-o.x,py-o.y)<o.r+8);if(ty){spin[ty.i]=(spin[ty.i]||0)+18;kick();return;}
      const b=boxes.find(b=>px>=b.x0&&px<=b.x1&&py>=b.y0&&py<=b.y1);if(b&&opt.onTap)opt.onTap(b.i);});
    new ResizeObserver(kick).observe(cv);
    if('IntersectionObserver' in window)new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible)kick();}).observe(cv);
    document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(visible)kick();});
    // with motion off the sky still follows the clock
    setInterval(kick,60000);
    return {update(o){set(o);kick();},grow(i){st.grow=i;st.growAt=performance.now();kick();}};
  }
  function accentAt(h){let i=0;while(i<ACC.length-2&&h>=ACC[i+1][0])i++;const A=ACC[i],B=ACC[i+1],t=Math.max(0,Math.min(1,(h-A[0])/((B[0]-A[0])||1)));return mix(hex(A[1]),hex(B[1]),t);}
  function applyAccent(){const c=accentAt(hourNow()),r=document.documentElement.style;r.setProperty('--accent',rgb(c));r.setProperty('--accent-ink','#fff');r.setProperty('--accent-soft',rgb(c,.12));}
  // one calm colour for the whole site; ?acc=#hex lets a preview try another
  {const q=new URLSearchParams(location.search).get('acc');if(q){const r=document.documentElement.style;r.setProperty('--accent','#'+q.replace('#',''));r.setProperty('--accent-ink','#fff');}}
  // quiet snow over the whole site in the festive season: few soft flakes, two depths
  function snow(){
    if(!festive()||document.querySelector('.site-snow'))return;
    const c=document.createElement('canvas');c.className='site-snow';c.setAttribute('aria-hidden','true');document.body.appendChild(c);
    const x=c.getContext('2d'),red=matchMedia('(prefers-reduced-motion: reduce)').matches;let W=0,H=0;
    const fit=()=>{const d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;c.width=W*d;c.height=H*d;x.setTransform(d,0,0,d,0,0);};fit();addEventListener('resize',fit);
    const t0=performance.now();
    const fr=now=>{const t=(now-t0)/1000;x.clearRect(0,0,W,H);const dk=getComputedStyle(document.documentElement).colorScheme==='dark';
      for(let i=0;i<26;i++){const far=i%3===0,sp=(far?7:14)+rnd(i,2)*9,px=(rnd(i,1)*W+Math.sin(t*.45+i)*14+W)%W,py=(rnd(i,3)*H+t*sp)%H,r=far?1.1:1.8+rnd(i,4)*1.5;
        x.globalAlpha=far?.45:.8;x.fillStyle=dk?'#ffffff':'#c3d1e8';x.beginPath();x.arc(px,py,r,0,7);x.fill();}
      x.globalAlpha=1;if(!red&&!document.hidden)requestAnimationFrame(fr);};
    requestAnimationFrame(fr);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!red)requestAnimationFrame(fr);});
  }
  // «До Нового года N дней» / «С Новым годом!» for the home screen, or '' outside the season
  function seasonLine(){if(!festive())return '';const d=new Date();if(d.getMonth()===0)return 'С Новым годом!';
    const ny=new Date(d.getFullYear()+1,0,1),n=Math.ceil((ny-d)/864e5),w=n%10===1&&n%100!==11?'день':n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'дня':'дней';return `До Нового года ${n} ${w}`;}
  return {mount,count:SHAPES.length,snow,seasonLine};
})();
