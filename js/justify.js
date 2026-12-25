// Обоснование построения (пункт а задания 14) и задача в режиме ЕГЭ. Без DOM: работает и в браузере, и в node.
// JUSTIFY.steps(st) — по построению ученика: на каждую прямую и точку вопрос «почему так можно» из готовых фраз,
//   среди вариантов есть фразы с ошибкой. Верная фраза каждого шага (phrase) складывается в запись решения.
// JUSTIFY.exam(rnd) — задача как на экзамене: а) построить и обосновать, б) в каком отношении сечение делит ребро.
const JUSTIFY=(()=>{
  const C=typeof newState!=='undefined'?{newState,fmt,SOLIDS,sectionValue,add,sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]}:(()=>{const c=require('./core.js');return {...c,sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]};})();
  const EPS=1e-6,dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a),crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const F=s=>C.fmt(s);
  const inPl=(f,p)=>Math.abs(dot(f.n,p)-f.d)<EPS;
  const onAlpha=(st,p)=>Math.abs(dot(st.plane.n,p)-st.plane.d)<EPS;
  const lineIn=(f,l)=>inPl(f,l.p)&&inPl(f,C.add(l.p,l.d));
  const lineInAlpha=(st,l)=>onAlpha(st,l.p)&&onAlpha(st,C.add(l.p,l.d));
  const onL=(l,p)=>len(crs(C.sub(p,l.p),l.d))<EPS;
  const fname=f=>F(f.names.join(''));
  // имя прямой: две её точки с чертежа (у ребра — его концы)
  function lname(st,l){
    if(l.kind==='edge'||l.kind==='user'||l.kind==='given')return F(l.name);
    const pts=st.points.filter(q=>onL(l,q.p)&&q.kind!=='vertex').concat(st.points.filter(q=>onL(l,q.p)&&q.kind==='vertex'));
    return pts.length>=2?F(pts[0].name+pts[1].name):'прямая '+l.name;
  }
  const shuffle=(a,rnd)=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  function ask(text,right,wrongs,hl,rnd){
    const opts=shuffle([{t:right,ok:true},...wrongs.slice(0,2).map(w=>({t:w.t,why:w.why}))],rnd);
    return {type:'choice',justify:true,text,options:opts.map(o=>({t:o.t,why:o.why})),correct:opts.findIndex(o=>o.ok),hl,phrase:right,
      ok:'Верно. Так это и записывают в решении.'};
  }
  const GENERIC_LINE={t:'Так видно на рисунке: прямая проходит по грани',why:'Рисунок — не довод. Нужно назвать плоскость, в которой лежат обе точки.'};
  const GENERIC_CROSS={t:'Прямые пересекаются на рисунке — значит, у них есть общая точка',why:'На рисунке пересекаются и скрещивающиеся прямые. Нужно показать, что прямые лежат в одной плоскости.'};
  function lineStep(st,l,rnd){
    const S=st.solid;
    // концы прямой ученика: она проведена через две точки, её имя — их имена подряд
    const A=st.points.find(q=>len(C.sub(q.p,l.p))<1e-5&&l.name.startsWith(q.name)),B=A&&st.points.find(q=>q!==A&&onL(l,q.p)&&l.name===A.name+q.name);
    if(!A||!B)return null;
    const nm=F(A.name),nb=F(B.name),ln=nm+nb,inA=lineInAlpha(st,l);
    const face=S.faces.find(f=>lineIn(f,l)),wrongF=S.faces.find(f=>!lineIn(f,l)&&(inPl(f,A.p)!==inPl(f,B.p)));
    let right,w1;
    if(face&&inA){
      right=`${nm} и ${nb} лежат и в плоскости сечения, и в плоскости грани ${fname(face)} — значит, ${ln} — прямая пересечения этих плоскостей`;
      w1=wrongF&&{t:`${nm} и ${nb} лежат и в плоскости сечения, и в плоскости грани ${fname(wrongF)} — значит, ${ln} — прямая пересечения этих плоскостей`,why:`В плоскости грани ${fname(wrongF)} лежит только одна из этих точек.`};
    }else if(face){
      right=`${nm} и ${nb} лежат в плоскости ${fname(face)} — значит, и вся прямая ${ln} лежит в этой плоскости`;
      w1=wrongF&&{t:`${nm} и ${nb} лежат в плоскости ${fname(wrongF)} — значит, и вся прямая ${ln} лежит в этой плоскости`,why:`В плоскости ${fname(wrongF)} лежит только одна из точек.`};
    }else if(inA){
      right=`${nm} и ${nb} лежат в плоскости сечения — значит, и вся прямая ${ln} лежит в ней (вспомогательная прямая)`;
      w1={t:`${nm} и ${nb} лежат в одной грани — значит, ${ln} — сторона сечения`,why:`${nm} и ${nb} не лежат в одной грани: ${ln} проходит внутри фигуры. Но обе точки — в плоскости сечения.`};
    }else{
      const plane=st.points.filter(q=>q!==A&&q!==B).find(q=>len(crs(C.sub(A.p,q.p),C.sub(B.p,q.p)))>1e-4);
      right=`Через две точки ${nm} и ${nb} проходит прямая, и притом только одна (аксиома)`;
      w1={t:`${nm} и ${nb} лежат в плоскости сечения — значит, ${ln} — сторона сечения`,why:'Это вспомогательная прямая, она не лежит в плоскости сечения.'};
    }
    const w2=l.kind==='user'&&!face?{t:`${ln} ∥ одному из рёбер, поэтому её можно провести`,why:'Параллельность тут ни при чём: прямую задают две её точки.'}:GENERIC_LINE;
    return ask(`Почему можно провести прямую ${ln}?`,right,[w1||GENERIC_LINE,w2===w1?GENERIC_LINE:w2,GENERIC_LINE].filter((x,i,a)=>x&&a.indexOf(x)===i),{points:[A.name,B.name]},rnd);
  }
  function parStep(st,l,rnd){
    const S=st.solid,P=st.points.find(q=>onL(l,q.p)&&q.kind!=='vertex')||st.points.find(q=>onL(l,q.p));if(!P)return null;
    // прямая, которой она параллельна: сначала в плоскости сечения, потом ребро или данная прямая
    const cand=st.lines.filter(m=>m!==l&&len(crs(m.d,l.d))<EPS&&!onL(m,P.p));
    // в задаче «плоскость ∥ прямой (плоскости)» довод — сама данная прямая
    const spec=st.spec&&cand.find(m=>m.kind==='given'||st.parDirs&&st.parDirs.some(i=>st.lines[i]===m));
    const base=spec||cand.find(m=>lineInAlpha(st,m)&&m.kind!=='edge')||cand.find(m=>m.kind==='given')||cand.find(m=>m.kind==='edge')||cand[0];if(!base)return null;
    const nm=F(P.name),bn=lname(st,base),G=S.faces.find(f=>lineIn(f,l));
    let right,w1;
    const par=(f,g)=>len(crs(f.n,g.n))<EPS,inA=lineInAlpha(st,l),onF=S.faces.filter(f=>lineIn(f,base));
    // параллельными называем только грани, которые и правда параллельны
    const Fp=G&&onF.find(f=>f!==G&&par(f,G)),Fb=Fp||onF[0];
    // ребро грани G, параллельное прямой: через него и объясняют, если параллельной грани нет
    const eG=G&&st.lines.find(m=>m.kind==='edge'&&m!==base&&lineIn(G,m)&&!lineInAlpha(st,m)&&len(crs(m.d,l.d))<EPS);
    if(st.spec&&base.kind==='given'||st.spec&&base.kind==='edge'&&!lineInAlpha(st,base)&&st.parDirs&&st.parDirs.some(i=>st.lines[i]===base)){
      right=`Плоскость сечения параллельна ${st.spec.par==='line'?'прямой':'плоскости'} ${F(st.spec.pts.join(''))}, ${G?`поэтому плоскость грани ${fname(G)} пересекает её по прямой, параллельной ${bn}`:`поэтому прямая через ${nm}, параллельная ${bn}, лежит в плоскости сечения`}`;
      w1={t:`Грани${G?' '+fname(G):''} и ${Fb?fname(Fb):'данной плоскости'} пересекаются, поэтому прямые параллельны`,why:'Пересекающиеся плоскости не дают параллельных прямых.'};
    }else if(lineInAlpha(st,base)&&Fp){
      right=`Грани ${fname(Fb)} и ${fname(G)} параллельны, а секущая плоскость пересекает параллельные плоскости по параллельным прямым — поэтому через ${nm} проводим прямую, параллельную ${bn}`;
      const H=S.faces.find(f=>f!==G&&f!==Fb&&!par(f,Fb));
      w1={t:`Грани ${fname(Fb)} и ${fname(H)} параллельны, а секущая плоскость пересекает параллельные плоскости по параллельным прямым — поэтому через ${nm} проводим прямую, параллельную ${bn}`,why:'Плоскости этих граней не параллельны, они пересекаются.'};
    }else if(lineInAlpha(st,base)&&eG){
      const en=F(eG.name);
      right=`${bn} ∥ ${en}, значит, плоскость сечения ∥ ${en}; грань ${fname(G)} проходит через ${en} и пересекает плоскость сечения по прямой, параллельной ${en}, а значит, и ${bn}`;
      const H=S.faces.find(f=>f!==G&&!par(f,G)&&lineIn(f,base))||S.faces.find(f=>f!==G&&!par(f,G));
      w1={t:`Грани ${fname(H)} и ${fname(G)} параллельны, а секущая плоскость пересекает параллельные плоскости по параллельным прямым — поэтому через ${nm} проводим прямую, параллельную ${bn}`,why:'Плоскости этих граней не параллельны, они пересекаются.'};
    }else if(base.kind==='edge'&&!lineInAlpha(st,base)&&inA&&G&&lineIn(G,base)){
      right=`В плоскости сечения есть прямая, параллельная ребру ${bn}, значит, плоскость сечения ∥ ${bn}; грань ${fname(G)} проходит через ${bn} и пересекает сечение по прямой, параллельной ${bn}`;
      w1={t:`Ребро ${bn} лежит в плоскости сечения, поэтому прямая через ${nm} ему параллельна`,why:`Ребро ${bn} не лежит в плоскости сечения — оно ей параллельно.`};
    }else if(base.kind==='edge'){
      right=`Через точку ${nm} вне прямой ${bn} проходит единственная прямая, параллельная ${bn}: проектируем ${nm} вдоль этого ребра${G?`, прямая лежит в грани ${fname(G)}`:''}`;
      w1={t:`Прямая через ${nm} и ребро ${bn} скрещиваются, поэтому параллельны`,why:'Скрещивающиеся прямые не параллельны.'};
    }else{
      right=`Через точку ${nm} вне прямой ${bn} проходит одна прямая, параллельная ${bn}${!inA?'':lineInAlpha(st,base)?`; она лежит в плоскости сечения, так как в этой плоскости лежат и ${bn}, и ${nm}`:`; она лежит в плоскости сечения, так как ${bn} ∥ этой плоскости`}`;
      w1={t:`${nm} лежит на ${bn}, поэтому прямая через ${nm} ей параллельна`,why:`${nm} не лежит на ${bn}.`};
    }
    return ask(`Почему через ${nm} прямая идёт параллельно ${bn}?`,right,[w1,{t:'Так короче: параллельную провести проще, чем соединять точки',why:'Это не обоснование. Нужна теорема о параллельных плоскостях или о прямой, параллельной плоскости.'}],{points:[P.name]},rnd);
  }
  function crossStep(st,X,rnd){
    const S=st.solid,ls=st.lines.filter(l=>onL(l,X.p));if(ls.length<2)return null;
    // две прямые, которые её задали: хотя бы одна построена учеником
    const a=ls.find(l=>l.kind!=='edge')||ls[0],b=ls.find(l=>l!==a);
    const an=lname(st,a),bn=lname(st,b),nx=F(X.name);
    const face=S.faces.find(f=>lineIn(f,a)&&lineIn(f,b));
    const where=face?`в плоскости грани ${fname(face)}`:lineInAlpha(st,a)&&lineInAlpha(st,b)?'в плоскости сечения':'в одной плоскости';
    const edge=[a,b].find(l=>l.kind==='edge');
    let tail='';
    if(edge){const t=dot(C.sub(X.p,edge.p),edge.d);if(t<-EPS||t>edge.L+EPS){const other=S.faces.find(f=>lineIn(f,edge)&&f!==face);tail=other?`. ${nx} лежит на прямой ${F(edge.name)}, то есть и в плоскости грани ${fname(other)}`:'';}}
    const right=`${an} и ${bn} лежат ${where} и не параллельны — значит, пересекаются в точке ${nx}${tail}`;
    const wrongF=S.faces.find(f=>!(lineIn(f,a)&&lineIn(f,b))&&(lineIn(f,a)||lineIn(f,b)));
    const w1=wrongF?{t:`${an} и ${bn} лежат в плоскости грани ${fname(wrongF)} и не параллельны — значит, пересекаются в точке ${nx}`,why:`В плоскости ${fname(wrongF)} лежит только одна из этих прямых.`}
      :{t:`${an} и ${bn} скрещиваются, значит, у них есть общая точка ${nx}`,why:'У скрещивающихся прямых общих точек нет.'};
    return ask(`Почему ${an} и ${bn} пересекаются в точке ${nx}?`,right,[w1,GENERIC_CROSS],{points:[X.name]},rnd);
  }
  // вопросы по порядку построения: прямая, затем точки, которые на ней появились
  function steps(st,rnd=Math.random){
    if(!st||!st.plane)return [];
    const out=[],done=new Set(),built=st.points.filter(q=>q.kind==='built');
    const pointReady=q=>st.lines.filter(l=>onL(l,q.p)&&(l.kind==='edge'||done.has(l))).length>=2;
    const emitPoints=()=>{for(const q of built)if(!done.has(q)&&pointReady(q)){done.add(q);const s=crossStep(st,q,rnd);if(s)out.push(s);}};
    for(const l of st.lines){
      if(l.kind==='edge'||l.kind==='given')continue;
      done.add(l);const s=l.kind==='par'?parStep(st,l,rnd):lineStep(st,l,rnd);if(s)out.push(s);
      emitPoints();
    }
    emitPoints();
    for(const q of built)if(!done.has(q)){done.add(q);const s=crossStep(st,q,rnd);if(s)out.push(s);}
    if(out.length){
      const n=st.truth.length,names=['','','','треугольник','четырёхугольник','пятиугольник','шестиугольник'];
      out.push(ask('Чем закончить пункт а?',`Все вершины сечения лежат на рёбрах и найдены, соседние соединены отрезками в гранях — искомое сечение ${names[n]||'многоугольник'}`,
        [{t:'Сечение построено, потому что так получилось на рисунке',why:'Нужен вывод: какие вершины найдены и почему соседние соединены.'},{t:`Сечение — ${names[n===3?4:3]}`,why:`Вершин у сечения ${n}.`}],null,rnd));
    }
    return out;
  }
  // ---------- задача в режиме ЕГЭ ----------
  const EXAM_SOLIDS=['cube','cube','prism','pyr4','tetra','box'];
  function exam(rnd=Math.random){
    const BK=typeof BANK!=='undefined'?BANK:(()=>{try{return require('./bank.js').BANK;}catch(e){return [];}})();
    for(let t=0;t<400;t++){
      const pool=BK.filter(r=>EXAM_SOLIDS.includes(r[0])&&r[1]>=2&&r[1]<=5&&!/[fv]/.test(r[3]));if(!pool.length)return null;
      const r=pool[Math.floor(rnd()*pool.length)],solid=r[0];
      const given=r[3].split(' ').map((s,k)=>{const [e,q]=s.slice(1).split(':');return {edge:+e,t:q.split('/').map(Number),name:'KLM'[k]};});
      const S=C.SOLIDS[solid],st=C.newState(S,given);if(!st)continue;
      // ребро для пункта б: на нём вершина сечения, которой нет среди данных точек и которая не вершина фигуры
      const cand=S.edges.filter(e=>{const A=S.V[e.a],B=S.V[e.b];return st.truth.some(p=>{const v=C.sub(B,A),w=C.sub(p,A),tt=dot(w,v)/dot(v,v);
        return tt>0.02&&tt<0.98&&len(crs(w,v))<1e-6&&!given.some(g=>S.edges[g.edge]===e);});});
      if(!cand.length)continue;
      const e=cand[Math.floor(rnd()*cand.length)];
      // имя ребра по-школьному: без индекса — первым, S — первой
      let [a,b]=[e.a,e.b];if(b==='S'||(a!=='S'&&(a.length>b.length||(a.length===b.length&&a>b))))[a,b]=[b,a];
      const value=C.sectionValue(st,{ask:'ratio',of:a+b});if(!isFinite(value)||value<=0)continue;
      return {solid,given,edge:a+b,from:a,value,title:S.def.title};
    }
    return null;
  }
  return {steps,exam};
})();
if(typeof module!=='undefined')module.exports={JUSTIFY};
