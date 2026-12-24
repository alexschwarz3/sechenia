// Планиметрия (7–9 класс): общий набор для тем js/plan1.js и js/plan2.js.
// FIG — чертёж по координатам (y вверх): сам подбирает масштаб, ставит буквы снаружи фигуры, рисует углы, засечки и клетку.
// PLAN.theme — тема в конец курса: LEVELS (course:'plan'), LESSONS, QUIZ и тест темы. Задачи с новыми числами — PLAN.P3 / PLAN.P3G (js/calc.js).
const PLAN=(()=>{
  const node=typeof module!=='undefined'&&typeof require!=='undefined';
  const B=node?require('./lessons.js'):{LESSONS,LEVELS,QUIZ,PICS,TH,QQ,CALCN,N,MIX},C=node?require('./calc.js').CALC:CALC;
  const r1=n=>Math.round(n*10)/10,esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  // линии: ink основная · hid пунктир · hot то, о чём речь · giv данное · soft тонкая · sec малиновая
  const ST={ink:['var(--ink)',1.8],soft:['var(--muted)',1.3],hid:['var(--muted)',1.5,'5 4'],hot:['var(--accent)',3],hotd:['var(--accent)',2.6,'6 4'],giv:['var(--given)',2.8],givd:['var(--given)',2.4,'6 4'],sec:['var(--section)',2.8]};
  const FILL={hot:'rgba(242,109,60,.16)',giv:'rgba(47,158,68,.14)',blue:'rgba(110,140,220,.13)',sec:'rgba(214,51,108,.13)',none:'none'};
  const line=(st)=>{const s=ST[st]||ST.ink;return `stroke="${s[0]}" stroke-width="${s[1]}"${s[2]?` stroke-dasharray="${s[2]}"`:''} stroke-linecap="round" stroke-linejoin="round"`;};
  // FIG({A:[0,0],B:[4,0],C:[1,3]}, k=>[k.poly('ABC'),k.seg('CH','hot'),k.ang('ABC','60°')], {circ:[['O',3]],grid:1,w:320,h:200,off:{A:[-8,4]},hide:'XY',dots:false})
  function FIG(P,items,o={}){
    const W=o.w||320,H=o.h||200,pad=o.pad||28,all=Object.values(P).concat((o.circ||[]).flatMap(([c,r])=>[[P[c][0]-r,P[c][1]-r],[P[c][0]+r,P[c][1]+r]]),o.box||[]);
    const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const s=o.scale||Math.min((W-2*pad)/Math.max(x1-x0,.01),(H-2*pad)/Math.max(y1-y0,.01)),cx=W/2-s*(x0+x1)/2,cy=H/2+s*(y0+y1)/2;
    const g=v=>{const p=Array.isArray(v)?v:P[v];if(!p)throw new Error('FIG: нет точки '+v);return [r1(cx+s*p[0]),r1(cy-s*p[1])];};
    const ids=t=>Array.isArray(t)?t:(t.match(/[A-ZА-Я][₀-₉′0-9]*/g)||[]),names=Object.keys(P).filter(n=>!(o.hide||'').includes(n));
    const mid=names.length?names.map(g).reduce((a,p)=>[a[0]+p[0]/names.length,a[1]+p[1]/names.length],[0,0]):[W/2,H/2];
    const txt=(x,y,t,c,sz=14,b=700)=>`<text x="${r1(x)}" y="${r1(y+sz*.36)}" text-anchor="middle" pointer-events="none" fill="${c||'var(--ink)'}" font-weight="${b}" font-size="${sz}" stroke="var(--paper)" stroke-width="3" paint-order="stroke" stroke-linejoin="round">${esc(t)}</text>`;
    const hit=(tap,d)=>tap?`<path data-tap="${tap}" d="${d}" fill="none" stroke="transparent" stroke-width="26" stroke-linecap="round" pointer-events="stroke"/>`:'';
    const dir=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l];};
    const k={g,s,
      // отрезок (или ломаная): k.seg('AB','hot',{tap:1})
      seg:(t,st='ink',q={})=>{const p=ids(t).map(g),d='M'+p.map(v=>v.join(' ')).join('L');return `<path${q.tap?` data-line="${q.tap===1?t:q.tap}"`:''} d="${d}" fill="none" ${line(st)}/>`+hit(q.tap&&(q.tap===1?t:q.tap),d);},
      // прямая: продолжена за концы на e клеток (единиц)
      ln:(t,st='ink',e=1,q={})=>{const [a,b]=ids(t).map(v=>P[v]),l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/l*e,(b[1]-a[1])/l*e],A=g([a[0]-u[0],a[1]-u[1]]),Z=g([b[0]+u[0],b[1]+u[1]]),d=`M${A.join(' ')}L${Z.join(' ')}`;return `<path${q.tap?` data-line="${q.tap===1?t:q.tap}"`:''} d="${d}" fill="none" ${line(st)}/>`+hit(q.tap&&(q.tap===1?t:q.tap),d);},
      poly:(t,st='ink',fill='blue',q={})=>`<path${q.tap?` data-line="${q.tap===1?t:q.tap}" data-tap="${q.tap===1?t:q.tap}" pointer-events="all"`:''} d="M${ids(t).map(g).map(v=>v.join(' ')).join('L')}Z" fill="${FILL[fill]||fill}" ${st==='no'?'stroke="none"':line(st)}/>`,
      circ:(c,r,st='ink',fill='none')=>{const p=g(c);return `<circle cx="${p[0]}" cy="${p[1]}" r="${r1(r*s)}" fill="${FILL[fill]||fill}" ${line(st)}/>`;},
      // дуга окружности с центром O от A к B против часовой стрелки
      arc:(c,a,b,st='hot',q={})=>{const O=P[c],A=P[a],Z=P[b],r=Math.hypot(A[0]-O[0],A[1]-O[1]),t0=Math.atan2(A[1]-O[1],A[0]-O[0]);let dt=Math.atan2(Z[1]-O[1],Z[0]-O[0])-t0;while(dt<=0)dt+=2*Math.PI;const d=`M${g(A).join(' ')}A${r1(r*s)} ${r1(r*s)} 0 ${dt>Math.PI?1:0} 0 ${g(Z).join(' ')}`;
        const m=[O[0]+(r+15/s)*Math.cos(t0+dt/2),O[1]+(r+15/s)*Math.sin(t0+dt/2)];return `<path d="${d}" fill="none" ${line(st)}/>`+hit(q.tap&&(q.tap===1?'⌒'+a+b:q.tap),d)+(q.label?txt(...g(m),q.label,(ST[st]||ST.ink)[0]):'');},
      // угол ABC с вершиной B: дуга (n дуг), подпись; больше 180° не бывает
      ang:(t,label='',st='hot',q={})=>{const [a,b,c]=ids(t).map(g),r=q.r||20,u=dir(b,a),v=dir(b,c),cr=u[0]*v[1]-u[1]*v[0];let out='';
        for(let i=0;i<(q.n||1);i++){const R=r+i*4;out+=`<path d="M${r1(b[0]+u[0]*R)} ${r1(b[1]+u[1]*R)}A${R} ${R} 0 0 ${cr>0?1:0} ${r1(b[0]+v[0]*R)} ${r1(b[1]+v[1]*R)}" fill="none" ${line(st)} stroke-width="1.8"/>`;}
        out=`<path${q.tap?` data-line="${q.tap===1?t:q.tap}"`:''} d="M${b.join(' ')}L${r1(b[0]+u[0]*r)} ${r1(b[1]+u[1]*r)}A${r} ${r} 0 0 ${cr>0?1:0} ${r1(b[0]+v[0]*r)} ${r1(b[1]+v[1]*r)}Z" fill="${FILL[st]||FILL.hot}" stroke="none"/>`+out;
        let m=[u[0]+v[0],u[1]+v[1]],l=Math.hypot(...m);if(l<.05){m=[-u[1],u[0]];l=1;if(m[1]>0)m=[-m[0],-m[1]];}m=[m[0]/l,m[1]/l];
        const half=Math.acos(Math.max(-1,Math.min(1,u[0]*v[0]+u[1]*v[1])))/2,R=q.lr||Math.max(r+((q.n||1)-1)*4+13,12/Math.max(.25,Math.sin(half)));
        if(label)out+=txt(b[0]+m[0]*R,b[1]+m[1]*R,label,(ST[st]||ST.ink)[0],13);
        // место для пальца — сам угол, но подальше от вершины: соседние углы при одной вершине не перекрываются
        if(q.tap){const T=r+20;out+=`<path data-tap="${q.tap===1?t:q.tap}" d="M${b.join(' ')}L${r1(b[0]+u[0]*T)} ${r1(b[1]+u[1]*T)}A${T} ${T} 0 0 ${cr>0?1:0} ${r1(b[0]+v[0]*T)} ${r1(b[1]+v[1]*T)}Z" fill="transparent" stroke="transparent" stroke-width="6" pointer-events="all"/>`;}return out;},
      right:(t,st='ink')=>{const [a,b,c]=ids(t).map(g),u=dir(b,a),v=dir(b,c),r=10;return `<path d="M${r1(b[0]+u[0]*r)} ${r1(b[1]+u[1]*r)}L${r1(b[0]+(u[0]+v[0])*r)} ${r1(b[1]+(u[1]+v[1])*r)}L${r1(b[0]+v[0]*r)} ${r1(b[1]+v[1]*r)}" fill="none" ${line(st)} stroke-width="1.5"/>`;},
      // равные отрезки — n засечек; параллельные — n стрелочек
      tick:(t,n=1,st='ink')=>{const [a,b]=ids(t).map(g),u=dir(a,b),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];let d='';for(let i=0;i<n;i++){const z=(i-(n-1)/2)*5,p=[m[0]+u[0]*z,m[1]+u[1]*z];d+=`M${r1(p[0]-u[1]*6)} ${r1(p[1]+u[0]*6)}L${r1(p[0]+u[1]*6)} ${r1(p[1]-u[0]*6)}`;}return `<path d="${d}" fill="none" ${line(st)} stroke-width="1.8"/>`;},
      par:(t,n=1,st='ink')=>{const [a,b]=ids(t).map(g),u=dir(a,b),m=[a[0]+(b[0]-a[0])*.62,a[1]+(b[1]-a[1])*.62];let d='';for(let i=0;i<n;i++){const p=[m[0]+u[0]*i*6,m[1]+u[1]*i*6];d+=`M${r1(p[0]-u[0]*6-u[1]*5)} ${r1(p[1]-u[1]*6+u[0]*5)}L${p.map(r1).join(' ')}L${r1(p[0]-u[0]*6+u[1]*5)} ${r1(p[1]-u[1]*6-u[0]*5)}`;}return `<path d="${d}" fill="none" ${line(st)} stroke-width="1.8"/>`;},
      vec:(t,st='hot',label)=>{const [a,b]=ids(t).map(g),u=dir(a,b),e=[b[0]-u[0]*7,b[1]-u[1]*7],c=(ST[st]||ST.ink)[0];return `<path d="M${a.join(' ')}L${e.map(r1).join(' ')}" fill="none" ${line(st)}/><path d="M${b.join(' ')}L${r1(b[0]-u[0]*12-u[1]*5)} ${r1(b[1]-u[1]*12+u[0]*5)}L${r1(b[0]-u[0]*12+u[1]*5)} ${r1(b[1]-u[1]*12-u[0]*5)}Z" fill="${c}"/>`+(label?k.len(t,label,st):'');},
      // подпись отрезка снаружи фигуры; q.in — с другой стороны
      len:(t,label,st='ink',q={})=>{const [a,b]=ids(t).map(g),u=dir(a,b),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];let n=[-u[1],u[0]];if((n[0]*(m[0]-mid[0])+n[1]*(m[1]-mid[1])<0)!==!!q.in)n=[-n[0],-n[1]];const w=8+Math.abs(n[0])*String(label).length*3.6;return txt(m[0]+n[0]*(w+3),m[1]+n[1]*(w+3),label,(ST[st]||ST.ink)[0],14);},
      dot:(t,c='var(--ink)',q={})=>ids(t).map(v=>{const p=g(v);return `<circle${q.tap?` data-line="${v}"`:''} cx="${p[0]}" cy="${p[1]}" r="3.6" fill="${c}" pointer-events="none"/>`+(q.tap?`<circle data-tap="${v}" cx="${p[0]}" cy="${p[1]}" r="18" fill="transparent"/>`:'');}).join(''),
      // свободная надпись в координатах чертежа
      note:(x,y,t,c)=>txt(...g([x,y]),t,c||'var(--muted)',12.5,500)};
    let grid='';if(o.grid){const u=o.grid===true||o.grid===1?1:o.grid;let d='';for(let x=Math.floor((0-cx)/s/u)*u;x*s+cx<=W;x+=u)d+=`M${r1(x*s+cx)} 0V${H}`;for(let y=Math.floor((cy-H)/s/u)*u;cy-y*s>=0;y+=u)d+=`M0 ${r1(cy-y*s)}H${W}`;grid=`<rect width="${W}" height="${H}" fill="var(--paper)"/><path d="${d}" stroke="var(--line)" stroke-opacity=".45" stroke-width="1" fill="none"/>`/* фон закрывает клетку карточки: видна только клетка задачи */;}
    const body=[].concat(items(k)).filter(Boolean).join('');
    const label=names.map(n=>{const p=g(n),d=(o.off||{})[n];let u=dir(mid,p);if(Math.hypot(p[0]-mid[0],p[1]-mid[1])<3)u=[.7,-.7];const q=d?[p[0]+d[0],p[1]+d[1]]:[p[0]+u[0]*15,p[1]+u[1]*14];return (o.dots===false?'':`<circle cx="${p[0]}" cy="${p[1]}" r="2.8" fill="var(--ink)" pointer-events="none"/>`)+txt(q[0],q[1],n.replace(/1/g,'₁'),'var(--ink)',15);}).join('');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" font-family="PT Serif, Georgia, serif" font-style="italic">${grid}${body}${label}</svg>`;
  }
  const CUBE=[['A','A1',[1,2],'K'],['B','B1',[1,2],'L'],['C','C1',[1,2],'M']]; // чертёж куба под слайдом ученик не видит
  // урок: LES(название, подзаголовок, вступление, шаги, вывод)
  const LES=(title,sub,intro,steps,outro)=>({title,sub,solid:'cube',hideGivens:true,given:CUBE,intro:[].concat(intro),steps:steps.flat(),outro});
  // «нажми на рисунок»: right — id или список id (data-tap), why — {id: почему нет}, no — ответ на остальные места
  const TAP=(text,pic,right,ok,why={},no)=>({type:'tap',text,pic,right:[].concat(right),ok,why,no});
  // вопрос теста: первый вариант верный
  const Q=(text,pic,right,...wrong)=>({text,pic:pic||undefined,options:[{t:right},...wrong.map(([t,why])=>({t,why}))],correct:0});
  function theme(lv,lessons,quiz){
    const level=B.LEVELS.length;B.LEVELS.push({course:'plan',...lv});
    lessons.forEach(l=>{l.level=level;B.LESSONS.push(l);});
    B.QUIZ[level]=quiz;
    B.LESSONS.push({...LES('Тест: '+lv.title,'Вопросы по теории темы, порог — 80%',['Короткая проверка темы. Можно пройти её и до уроков — если всё знаешь.'],[],'Тест сдан.'),level,quiz:{levels:[level],count:Math.min(7,quiz.length),pass:.8}});
    return level;
  }
  return {FIG,LES,TAP,Q,theme,TH:B.TH,QQ:B.QQ,CALCN:B.CALCN,N:B.N,MIX:B.MIX,PICS:B.PICS,LESSONS:B.LESSONS,LEVELS:B.LEVELS,QUIZ:B.QUIZ,CALC:C,P3:C.P3,P3G:C.P3G};
})();
if(typeof module!=='undefined')module.exports={PLAN};
