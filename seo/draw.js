// Чертёж сечения в SVG — общий для генератора страниц (node, картинка без JS) и живого чертежа на странице.
// Проекция та же, что в тренажёре: фронтальная диметрия (глубина вверх-вправо под 45°, вдвое короче),
// плюс поворот фигуры пальцем (yaw, pitch).
(function(root){
  const OB=0.5*Math.SQRT1_2;
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  function rotor(yaw,pitch){
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    return p=>{const x=cy*p[0]+sy*p[2],z=-sy*p[0]+cy*p[2];return [x,cp*p[1]-sp*z,sp*p[1]+cp*z];};
  }
  const ob=r=>[r[0]-OB*r[2],r[1]-OB*r[2]];
  const VIEW=[OB,OB,1];
  const f1=x=>Math.round(x*10)/10;
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const sub1=s=>esc(s).replace(/1/g,'₁');
  // d: {V:{A:[x,y,z]}, E:[[a,b,[грани]]], N:[нормали граней], C:[центр], lines, pts, truth, side:[грань каждой стороны], n}
  // o: {yaw, pitch, step (сколько шагов показать; n — всё, с сечением), w, h, sc (масштаб; иначе по размеру), label}
  function frame(d,o){
    const R=rotor(o.yaw||0,o.pitch||0),C=d.C;
    const all=Object.values(d.V).concat(d.pts.map(q=>q.p),d.lines.flatMap(l=>[l.a,l.b]));
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(const p of all){const r=ob(R([p[0]-C[0],p[1]-C[1],p[2]-C[2]]));x0=Math.min(x0,r[0]);x1=Math.max(x1,r[0]);y0=Math.min(y0,r[1]);y1=Math.max(y1,r[1]);}
    const pad=30,sc=Math.min((o.w-2*pad)/(x1-x0||1),(o.h-2*pad)/(y1-y0||1));
    return {sc,mx:(x0+x1)/2,my:(y0+y1)/2};
  }
  function svg(d,o){
    const w=o.w||360,h=o.h||300,step=o.step==null?d.n:o.step,R=rotor(o.yaw||0,o.pitch||0),C=d.C;
    const fr=o.fr||frame(d,{...o,w,h});
    const P=p=>{const r=ob(R([p[0]-C[0],p[1]-C[1],p[2]-C[2]]));return [f1(w/2+(r[0]-fr.mx)*fr.sc),f1(h/2-(r[1]-fr.my)*fr.sc)];};
    const vis=d.N.map(n=>dot(R(n),VIEW)>0);
    let out='';
    const ln=(a,b,cls)=>{const p=P(a),q=P(b);return `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" class="${cls}"/>`;};
    // сечение — заливка под рёбрами
    const done=step>=d.n;
    if(done&&d.truth.length)out+=`<polygon class="sf" points="${d.truth.map(P).map(p=>p.join(',')).join(' ')}"/>`;
    for(const e of d.E){const v=e[2].some(fi=>vis[fi]);out+=ln(d.V[e[0]],d.V[e[1]],v?'e':'e h');}
    for(const l of d.lines){if(l.s>step)continue;const cls=l.k==='ext'?'x':l.k==='given'?'g':'a';out+=ln(l.a,l.b,cls+(l.s===step&&step>0&&!done?' now':''));}
    if(done)d.truth.forEach((p,i)=>{const q=d.truth[(i+1)%d.truth.length],fi=d.side[i];out+=ln(p,q,'s'+(fi>=0&&!vis[fi]?' h':''));});
    // буквы вершин — от центра фигуры наружу
    const c=P(C);
    if(o.label!==false)for(const [n,v] of Object.entries(d.V)){const a=P(v);let dx=a[0]-c[0],dy=a[1]-c[1];const L=Math.hypot(dx,dy)||1;
      out+=`<text x="${f1(a[0]+dx/L*14)}" y="${f1(a[1]+dy/L*14+5)}" class="vl">${sub1(n)}</text>`;}
    for(const q of d.pts){if(q.s>step)continue;const a=P(q.p),cls=q.k==='given'?'pg':'pb';
      out+=`<circle cx="${a[0]}" cy="${a[1]}" r="${q.s===step&&step>0&&!done?4.6:3.6}" class="${cls}${q.s===step&&step>0&&!done?' now':''}"/>`;
      if(o.label!==false&&!q.v)out+=`<text x="${f1(a[0]+7)}" y="${f1(a[1]-7)}" class="pl ${cls}">${sub1(q.n)}</text>`;}
    return out;
  }
  const api={svg,frame};
  if(typeof module!=='undefined')module.exports=api;else root.SECH_DRAW=api;
})(this);
