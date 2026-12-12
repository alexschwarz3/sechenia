// Задания учителя по ссылке (без сервера): набор задач и результат ученика целиком лежат в адресе.
// #hw=<код>   — набор от учителя: название и задачи
// #hwr=<код>  — результат ученика: имя, набор и как решена каждая задача
// Помощь ученику (учитель выбирает): подсказки, «шаг за меня», «показать ответ», режим. Всё включено = как в старых ссылках;
// если что-то выключено, ссылка получает версию 2 — старый сайт не откроет её молча с подсказками, а попросит обновиться.
// Код = base64url(JSON) + «.» + 4 знака проверки (обрезанную в мессенджере ссылку видно сразу).
// Задача хранится так же, как форма «Проверить и поправить»: фигура, буквы вершин, три точки.
const HW=(()=>{
  const VER=2,MAX_TASKS=10;
  const OPTS0={hints:true,auto:true,answer:true,mode:'any'};
  // настройки в ссылке: 0 = всё как обычно, иначе строка: h — без подсказок, a — без «шага за меня», r — без ответа, g|f — только этот режим
  function packOpts(o){
    o=normOpts(o);let k='';if(!o.hints)k+='h';if(!o.auto)k+='a';if(!o.answer)k+='r';if(o.mode!=='any')k+=o.mode==='guide'?'g':'f';
    return k;
  }
  function unpackOpts(k){
    if(k==null||k===0||k==='')return {...OPTS0};
    if(typeof k!=='string'||!/^[hargf]*$/.test(k))return null;
    return {hints:!k.includes('h'),auto:!k.includes('a'),answer:!k.includes('r'),mode:k.includes('g')?'guide':k.includes('f')?'free':'any'};
  }
  function normOpts(o){o=o||{};return {hints:o.hints!==false,auto:o.auto!==false,answer:o.answer!==false,mode:o.mode==='guide'||o.mode==='free'?o.mode:'any'};}
  const enc=typeof TextEncoder!=='undefined'?new TextEncoder():null,dec=typeof TextDecoder!=='undefined'?new TextDecoder():null;
  function b64(str){
    if(typeof Buffer!=='undefined'&&!enc)return Buffer.from(str,'utf8').toString('base64url');
    const bytes=enc.encode(str);let bin='';bytes.forEach(b=>bin+=String.fromCharCode(b));
    return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function unb64(s){
    if(!/^[A-Za-z0-9_-]*$/.test(s))throw new Error('chars');
    if(typeof Buffer!=='undefined'&&!dec)return Buffer.from(s,'base64url').toString('utf8');
    const bin=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4));
    const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  }
  // FNV-1a → 4 знака base36: не защита, а проверка, что ссылка дошла целиком
  function check(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return ((h>>>0)%1679616).toString(36).padStart(4,'0');}
  const pack=data=>{const p=b64(JSON.stringify(data));return p+'.'+check(p);};
  function unpack(code){
    code=String(code||'').trim().replace(/[\s​]+/g,'');
    const m=code.match(/^([A-Za-z0-9_-]+)\.([0-9a-z]{4})$/);
    if(!m)return {error:'broken'};
    if(check(m[1])!==m[2])return {error:'broken'};
    try{return {data:JSON.parse(unb64(m[1]))};}catch(e){return {error:'broken'};}
  }
  // ---- одна задача: [фигура, буквы или 0 (как обычно), точки] ----
  // точка на ребре [K,a,b,p,q] · центр грани [K,[буквы грани]] · вершина [A1]
  const num=x=>Math.round(x*1000)/1000;
  function packTask(t,defLabels){
    const same=defLabels&&t.labels.length===defLabels.length&&t.labels.every((l,i)=>l===defLabels[i]);
    return [t.solid,same?0:t.labels.join(','),t.points.map(p=>p.kind==='edge'?[p.name,p.a,p.b,num(p.p),num(p.q)]:p.kind==='center'?[p.name,p.face.slice()]:[p.name])];
  }
  function unpackTask(a,defLabelsOf){
    if(!Array.isArray(a)||typeof a[0]!=='string'||!Array.isArray(a[2]))return null;
    const def=defLabelsOf(a[0]);if(!def)return null;
    const labels=a[1]?String(a[1]).split(','):def.slice();
    if(labels.length!==def.length)return null;
    const points=a[2].map(p=>{
      if(!Array.isArray(p)||typeof p[0]!=='string')return null;
      if(p.length===5)return {name:p[0],kind:'edge',a:String(p[1]),b:String(p[2]),p:+p[3],q:+p[4]};
      if(p.length===2&&Array.isArray(p[1]))return {name:p[0],kind:'center',face:p[1].map(String),p:1,q:1};
      if(p.length===1)return {name:p[0],kind:'vertex',p:1,q:1};
      return null;
    });
    if(points.some(p=>!p))return null;
    return {solid:a[0],labels,points};
  }
  const clip=(s,n)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n);
  // ---- набор ----
  function encodeSet(set,defLabelsOf){
    const k=packOpts(set.opts),d=['S',k?2:1,clip(set.title,80),set.tasks.slice(0,MAX_TASKS).map(t=>packTask(t,defLabelsOf(t.solid)))];
    if(k)d.push(k);
    return pack(d);
  }
  function readTasks(arr,defLabelsOf){
    if(!Array.isArray(arr)||!arr.length||arr.length>MAX_TASKS)return null;
    const tasks=arr.map(a=>unpackTask(a,defLabelsOf));
    return tasks.some(t=>!t)?null:tasks;
  }
  function decodeSet(code,defLabelsOf){
    const u=unpack(code);if(u.error)return u;
    const d=u.data;
    if(!Array.isArray(d)||d[0]!=='S')return {error:'broken'};
    if(d[1]>VER)return {error:'new'};
    const tasks=readTasks(d[3],defLabelsOf),opts=unpackOpts(d[4]);if(!tasks||!opts)return {error:'broken'};
    return {set:{title:clip(d[2],80),tasks,opts}};
  }
  // ---- результат: по каждой задаче [итог 0 не решена · 1 решена · 2 смотрел ответ, режим g|f, секунды, ошибки, подсказки, шаги, шаги «за меня»] ----
  function encodeResult(r,defLabelsOf){
    const k=packOpts(r.opts),d=['R',k?2:1,clip(r.name,40),clip(r.title,80),r.tasks.map(t=>packTask(t,defLabelsOf(t.solid))),
      r.res.map(x=>[x.status|0,x.mode==='free'?'f':'g',Math.round(x.sec||0),x.err|0,x.hints|0,x.steps|0,x.auto|0]),Math.round((r.at||Date.now())/1000)];
    if(k)d.push(k);
    return pack(d);
  }
  function decodeResult(code,defLabelsOf){
    const u=unpack(code);if(u.error)return u;
    const d=u.data;
    if(!Array.isArray(d)||d[0]!=='R')return {error:'broken'};
    if(d[1]>VER)return {error:'new'};
    const tasks=readTasks(d[4],defLabelsOf),opts=unpackOpts(d[7]);
    if(!tasks||!opts||!Array.isArray(d[5])||d[5].length!==tasks.length)return {error:'broken'};
    const res=d[5].map(x=>Array.isArray(x)?{status:[0,1,2].includes(x[0])?x[0]:0,mode:x[1]==='f'?'free':'guide',sec:Math.max(0,+x[2]||0),err:Math.max(0,x[3]|0),hints:Math.max(0,x[4]|0),steps:Math.max(0,x[5]|0),auto:Math.max(0,x[6]|0)}:null);
    if(res.some(x=>!x))return {error:'broken'};
    return {result:{name:clip(d[2],40),title:clip(d[3],80),tasks,res,at:(+d[6]||0)*1000,opts}};
  }
  // одинаковые задачи в наборе не нужны
  const taskKey=t=>JSON.stringify(packTask(t,null));
  return {normOpts,OPTS0,encodeSet,decodeSet,encodeResult,decodeResult,taskKey,MAX_TASKS,check};
})();
if(typeof module!=='undefined')module.exports=HW;
