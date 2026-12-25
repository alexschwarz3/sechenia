// Интерфейс тренажёра. Геометрия и решатель — в core.js.
{
const cv=document.getElementById('cv'),ctx0=cv.getContext('2d');let ctx=ctx0;
const $=id=>document.getElementById(id);
const store={get(k,d){try{const v=localStorage.getItem(k);return v===null?d:v;}catch(e){return d;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};

const ICON_ARROW='<svg class="ic ic-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M14 7l5 5-5 5"/></svg>';
const ICON_CHECK='<svg class="ic ic-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
// вид в покое — объёмный: фигура стоит к ученику углом (morph=1), как живой предмет, а не плоский чертёж
// вид в покое: «как в тетради» (учебная проекция, morph 0) или «объёмный» (фигура стоит углом, morph 1) — выбор в настройках
const LINE_R=4.5,VIEW0={yaw:0,pitch:0};
const restMorph=()=>typeof cfg!=='undefined'&&cfg.view==='book'?0:1;
let solidKey=store.get('sech-solid','cube'),level=+store.get('sech-level','1'),presetKey='',presetTitle='';
let mode=store.get('sech-mode','guide');
let st=null,sel=null,undo=[],stepsDone=0,totalSteps=0,expected=null,hintHL=null,solved=false,revealed=false;
let yaw=VIEW0.yaw,pitch=VIEW0.pitch,zoom=1,hover=null,mouse=null,panX=0,panY=0,panO=[0,0];
// Motion: while held, the drawing sticks to the finger; after a flick it keeps turning and slows down.
// Everything is counted in milliseconds, not in frames: the same feel at 30, 60 and 120 frames a second.
// morph: 0 = the textbook view at rest, 1 = a plain 3D view once the student turns the solid.
let tYaw=yaw,tPitch=pitch,vYaw=0,vPitch=0,morph=0,morphT=0,lift=1,liftT=1,lastMv=null;
const YO=-0.5,PO=0.36;
// угол обзора в покое подбирается под фигуру: вершины не наезжают друг на друга и на рёбра
// (у куба — стоит углом, у призмы и пирамиды — поворот, где все вершины разнесены)
const VIEW_CACHE={};
function bestView(S){
  if(!S)return {yaw:-0.22,pitch:0.1};
  const key=S.key+'|'+Object.keys(S.V).join('');if(VIEW_CACHE[key])return VIEW_CACHE[key];
  const P0=0.5,c=S.center,R=Math.max(...Object.values(S.V).map(v=>len(sub(v,c))));let best=null;
  for(let Y=-1.4;Y<=1.4;Y+=0.04){
    const cy=Math.cos(Y),sy=Math.sin(Y),cp=Math.cos(P0),sp=Math.sin(P0);
    const pr=Object.values(S.V).map(v=>{const d=sub(v,c),x1=cy*d[0]+sy*d[2],z1=-sy*d[0]+cy*d[2];return [x1/R,(cp*d[1]-sp*z1)/R];});
    let m=Infinity;for(let i=0;i<pr.length;i++)for(let j=i+1;j<pr.length;j++)m=Math.min(m,Math.hypot(pr[i][0]-pr[j][0],pr[i][1]-pr[j][1]));
    // вершина не должна лежать на чужом ребре
    for(const e of S.edges){const a=pr[Object.keys(S.V).indexOf(e.a)],b=pr[Object.keys(S.V).indexOf(e.b)];
      pr.forEach((q,k)=>{const n=Object.keys(S.V)[k];if(n===e.a||n===e.b)return;const ab=[b[0]-a[0],b[1]-a[1]],t=Math.max(0,Math.min(1,((q[0]-a[0])*ab[0]+(q[1]-a[1])*ab[1])/(ab[0]**2+ab[1]**2||1)));
        m=Math.min(m,1.4*Math.hypot(q[0]-a[0]-t*ab[0],q[1]-a[1]-t*ab[1]));});}
    const score=m-0.04*Math.abs(Y+0.7); // при равных — ближе к привычному виду «углом слева»
    if(!best||score>best.s)best={s:score,Y};
  }
  return VIEW_CACHE[key]={yaw:best.Y-YO,pitch:P0-PO};
}
function setView0(){Object.assign(VIEW0,restMorph()&&typeof st!=='undefined'&&st&&st.solid?bestView(st.solid):{yaw:0,pitch:0});cutCam=null;yaw=tYaw=VIEW0.yaw;pitch=tPitch=VIEW0.pitch;vYaw=vPitch=0;morph=morphT=restMorph();lift=liftT=1;panX=panY=0;cutStart=liftStart=-1e9;}
// the camera of the cut moves along a smooth curve (slow start, slow stop) — no jerk when the cut begins
let cutCam=null;
let cutHand=-1,liftCut=0; // ученик взял фигуру рукой: камера разреза больше не вмешивается, показ сечения сразу убирается
function takeOver(){cutCam=null;cutView=null;cutHand=cutStart;const n=performance.now(),t=n-liftStart;if(t>=0&&t<2400&&liftCut<liftStart)liftCut=n;else if(t<0)liftStart=-1e9;}
let frameAt=0,frameDt=16.7; // сколько прошло с прошлого кадра
const tickFrame=()=>{const n=performance.now(),d=n-frameAt;frameAt=n;frameDt=d>120?16.7:Math.min(50,Math.max(1,d));};
const damp=k=>1-Math.pow(1-k,frameDt/16.7); // доля пути за этот кадр, если за кадр в 1/60 с проходим k
const V_STOP=2e-5,V_MAX=0.012; // скорость докрутки, рад/мс
function stepMotion(){
  if(cutCam&&MOTION){const u=(performance.now()-cutCam.t0)/cutCam.dur;
    if(u<1&&!(down&&down.moved)){const e=easeIO(u);yaw=cutCam.y0+(cutCam.y1-cutCam.y0)*e;pitch=cutCam.p0+(cutCam.p1-cutCam.p0)*e;morph=cutCam.m0+(cutCam.m1-cutCam.m0)*e;return true;}
    cutCam=null;}
  const held=down&&down.moved;
  if(!held){
    if(Math.abs(vYaw)+Math.abs(vPitch)>V_STOP){const f=Math.exp(-frameDt/260),w=260*(1-f); // путь за кадр при затухании exp(−t/260 мс)
      yaw+=vYaw*w;tYaw+=vYaw*w;const np=Math.max(-1.3,Math.min(1.3,tPitch+vPitch*w));pitch+=np-tPitch;tPitch=np;vYaw*=f;vPitch*=f;}
    else vYaw=vPitch=0;}
  const tc=performance.now()-cutStart,k=MOTION?damp(tc>=0&&tc<CUT_END+800?0.05:0.28):1;let moving=false;
  const go=(v,t,e)=>{const d=t-v;if(Math.abs(d)>e){moving=true;return v+d*k;}return t;};
  if(held){yaw=tYaw;pitch=tPitch;}else{yaw=go(yaw,tYaw,1e-4);pitch=go(pitch,tPitch,1e-4);}
  morph=go(morph,morphT,2e-3);lift=go(lift,liftT,1e-3);
  return moving||Math.abs(vYaw)+Math.abs(vPitch)>V_STOP;
}
let screenLines=[],screenPts=[],hoverCross=null,screenCands=[],cands=[];
let fitSc=null,fitCy=0,fitW=0,fitH=0,fitAnim=false,fitAx=0,fitAy=0;
// construction animations: lines draw themselves, points pop, the section fills in
const MOTION=!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DUR_LINE=200,DUR_PT=150,DUR_SEC=650;
let extBorn={},secShown=false,secBorn=0,cutStart=-1e9,cutView=null,liftStart=-1e9,liftSnap=null;
let cutUp={at:null,v:1};
// the cut, in calm steps (ms): the section glows, the construction lines fade, the upper piece
// lifts off along the plane and shows the cut face, floats, settles back, the lines return
const CUT_GLOW=650,CUT_FADE=450,CUT_OUT=1300,CUT_HOLD=1600,CUT_IN=1100;
const CUT_END=CUT_GLOW+CUT_FADE+CUT_OUT+CUT_HOLD+CUT_IN+CUT_FADE;
const easeIO=t=>{t=Math.min(1,Math.max(0,t));return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;};
// how far the piece is lifted, 0..1
const cutAmount=now=>{let t=now-cutStart-CUT_GLOW-CUT_FADE;if(t<0||t>CUT_OUT+CUT_HOLD+CUT_IN)return 0;
  return t<CUT_OUT?easeIO(t/CUT_OUT):t<CUT_OUT+CUT_HOLD?1:1-easeIO((t-CUT_OUT-CUT_HOLD)/CUT_IN);};
// 0 = the usual drawing, 1 = the solid alone (no construction lines); in between both are blended
const cutMix=now=>{const t=now-cutStart;if(t<CUT_GLOW||t>CUT_END)return 0;
  if(t<CUT_GLOW+CUT_FADE)return easeIO((t-CUT_GLOW)/CUT_FADE);
  if(t>CUT_END-CUT_FADE)return easeIO((CUT_END-t)/CUT_FADE);return 1;};
// the section «breathes» once before the cut
const cutGlow=now=>{const t=now-cutStart;return t>=0&&t<CUT_GLOW+CUT_FADE?Math.sin(Math.PI*Math.min(1,t/(CUT_GLOW+CUT_FADE*0.5))):0;};
let layerA=null,layerB=null,scenePass=0;
const layer=c=>{c=c||document.createElement('canvas');if(c.width!==cv.width||c.height!==cv.height){c.width=cv.width;c.height=cv.height;}return c;};
let hatchCache={};
function hatch(color){
  if(hatchCache[color])return hatchCache[color];
  const c=document.createElement('canvas');c.width=c.height=9;const g=c.getContext('2d');
  g.strokeStyle=color;g.lineWidth=1.1;g.globalAlpha=.75;g.beginPath();
  g.moveTo(0,9);g.lineTo(9,0);g.moveTo(-1,1);g.lineTo(1,-1);g.moveTo(8,10);g.lineTo(10,8);g.stroke();
  return hatchCache[color]=ctx.createPattern(c,'repeat');
}
const ease=t=>1-Math.pow(1-Math.min(1,Math.max(0,t)),3);
let labels={},labAnim=false; // remembered label spots per point
let solvedCount=+store.get('sech-solved','0')||0;
// user settings (gear in the header); defaults keep the learning-first behaviour
const CFG0={autoPts:false,autoExt:false,sens:1,invY:false,theme:'system',bigLabels:false,grid:true,view:'3d'};
let cfg=(()=>{try{return Object.assign({},CFG0,JSON.parse(store.get('sech-cfg','{}')));}catch(e){return {...CFG0};}})();
const saveCfg=()=>store.set('sech-cfg',JSON.stringify(cfg));
function applyTheme(){if(cfg.theme==='system')document.documentElement.removeAttribute('data-theme');else document.documentElement.setAttribute('data-theme',cfg.theme);}
applyTheme();
// the squared paper behind the drawing can be switched off
const applyGrid=()=>document.documentElement.toggleAttribute('data-nogrid',!cfg.grid);applyGrid();
// helpers are off in the entrance test: it measures what the student can do alone
const helpersOn=()=>!(lesson&&lesson.placement);
// песочница (блок «песочница» ниже): объявлено здесь, его читают renderAll, loadTask и drawScene
let sbx=null,sbxStale=false,sbDrag=null,sbProj=null,sbVis=null,sbRaf=0,sbPend=null;
let lesson=null; // {i, def, step, finished, placement?, review?, results?, secDone, tried}
let stepHelp=false; // the student used a hint or "do it for me" on the current step
const DAY=864e5;
// progress: {lessonIndex: {done, tested, box, due}} — box/due drive spaced review (REVIEW_DAYS)
// progress is stored by lesson title, so lessons can be added and reordered; the old format was by position
let progByTitle=(()=>{
  const read=k=>{try{return JSON.parse(store.get(k,'null'));}catch(e){return null;}};
  const v2=read('sech-prog2');if(v2)return v2;
  const old=read('sech-progress')||{},out={};
  for(const i in old)if(OLD_LESSON_ORDER[i])out[OLD_LESSON_ORDER[i]]=old[i];
  return out;
})();
let prog={};LESSONS.forEach((l,i)=>{if(progByTitle[l.title])prog[i]=progByTitle[l.title];});
const saveProg=()=>{for(const i in prog)if(LESSONS[i])progByTitle[LESSONS[i].title]=prog[i];store.set('sech-prog2',JSON.stringify(progByTitle));};
const lessonsDone=()=>Object.keys(prog).filter(i=>prog[i].done||prog[i].tested).map(Number);
// ---------- goals: a daily goal (lessons + tasks), a streak of days with the goal met, achievements ----------
const dayKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const jget=(k,d)=>{try{return JSON.parse(store.get(k,''))||d;}catch(e){return d;}};
let days=jget('sech-days',{});            // {'2026-12-08': {n: done today, met: 1 when the goal was reached}}
let goal=+store.get('sech-goal','3')||3;
let badges=jget('sech-badges',{});        // {id: date earned}
const today=()=>days[dayKey()]||{n:0};
// rest days (0 = Mon … 6 = Sun) need no goal; the freeze forgives one missed day a week
let restDays=jget('sech-rest',[]),freezeOn=store.get('sech-freeze','1')==='1';
const wdOf=d=>(d.getDay()+6)%7,isRest=d=>restDays.includes(wdOf(d));
const weekOf=d=>{const m=new Date(d);m.setDate(m.getDate()-wdOf(m));return dayKey(m);};
function streakInfo(){
  // today counts once its goal is met; an unfinished today does not break the streak yet.
  // Walking back: a met day counts, a rest day is skipped, one other missed day per week is
  // frozen — but only between met days, never before the streak began.
  let n=0;const frozen=new Set(),used=new Set();let pend=[];
  const d=new Date();if(!today().met)d.setDate(d.getDate()-1);
  for(let g=0;g<2000;g++,d.setDate(d.getDate()-1)){
    const q=days[dayKey(d)];
    if(q&&q.met){n++;pend.forEach(k=>frozen.add(k));pend=[];continue;}
    if(isRest(d))continue;
    const w=weekOf(d);
    if(freezeOn&&!used.has(w)){used.add(w);pend.push(dayKey(d));continue;}
    break;
  }
  return {n,frozen};
}
const streakNow=()=>streakInfo().n;
function addActivity(kind){
  const k=dayKey(),q=days[k]||(days[k]={n:0});q.n++;
  const justMet=!q.met&&q.n>=goal;if(justMet)q.met=1;
  store.set('sech-days',JSON.stringify(days));
  if(kind==='daily')store.set('sech-daily-done',k);
  if(kind==='own')store.set('sech-own-done','1');
  const fresh=checkBadges();
  // the goal first, then each new achievement, one after another
  const msgs=[];
  if(justMet){const s=streakNow();msgs.push({ic:'flame',t:'Цель дня выполнена!',s:s>1?`Серия: ${s} ${daysWord(s)} подряд`:'Серия началась — заходи завтра'});}
  for(const b of fresh)msgs.push({ic:'medal',t:'Новое достижение',s:b.title});
  msgs.forEach((m,i)=>setTimeout(()=>showToast(m),1300+i*2600));
}
const daysWord=n=>n%10===1&&n%100!==11?'день':n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'дня':'дней';
const topicDone=k=>{const ids=LESSONS.map((l,i)=>i).filter(i=>LESSONS[i].level===k),d=lessonsDone();return ids.length&&ids.every(i=>d.includes(i));};
const BADGES=[
  {id:'first',title:'Первый шаг',sub:'Пройди урок или реши задачу',ic:'cube',got:()=>solvedCount>=1||lessonsDone().length>=1},
  {id:'goal',title:'Цель дня',sub:'Выполни цель дня',ic:'target',got:()=>Object.values(days).some(q=>q.met)},
  {id:'s3',title:'3 дня подряд',sub:'Серия 3 дня',ic:'flame',n:3,got:()=>streakNow()>=3},
  {id:'s7',title:'Неделя подряд',sub:'Серия 7 дней',ic:'flame',n:7,got:()=>streakNow()>=7},
  {id:'t10',title:'10 задач',sub:'Реши 10 задач',ic:'cube',n:10,got:()=>solvedCount>=10},
  {id:'daily',title:'Задача дня',sub:'Реши задачу дня',ic:'star',got:()=>!!store.get('sech-daily-done','')},
  {id:'topic',title:'Первая тема',sub:'Пройди целую тему',ic:'check',got:()=>LEVELS.some((_,k)=>topicDone(k))},
  {id:'photo',title:'Своя задача',sub:'Реши задачу с фото',ic:'cam',got:()=>store.get('sech-own-done','')==='1'},
  {id:'trace',title:'Метод следов',sub:'Пройди тему «Метод следов»',ic:'trace',got:()=>topicDone(4)},
  {id:'t50',title:'50 задач',sub:'Реши 50 задач',ic:'cube',n:50,got:()=>solvedCount>=50},
  {id:'s30',title:'Месяц подряд',sub:'Серия 30 дней',ic:'flame',n:30,got:()=>streakNow()>=30},
  {id:'course',title:'Курс пройден',sub:'Все темы одного раздела',ic:'cup',got:()=>{const d=new Set(lessonsDone());return COURSES.list().some(c=>COURSES.lessons(c.id).every(i=>d.has(i)));}},
];
function checkBadges(){
  const fresh=[];
  for(const b of BADGES)if(!badges[b.id]&&b.got()){badges[b.id]=dayKey();fresh.push(b);}
  if(fresh.length)store.set('sech-badges',JSON.stringify(badges));
  return fresh;
}
const BADGE_IC={
  cube:'<path d="M5 8l7-4 7 4v8l-7 4-7-4z"/><path d="M5 8l7 4 7-4M12 12v8"/>',
  flame:'<path d="M12 21c-4 0-6.5-2.6-6.5-6 0-3.6 3-5.5 3.5-9 2 1.3 3 3 3 4.8 1-.6 1.6-1.6 1.8-2.8 2 1.6 4.7 4 4.7 7 0 3.4-2.5 6-6.5 6z"/>',
  target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8"/>',
  star:'<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  check:'<path d="M5 12.5l4.2 4.2L19 7"/>',
  poly:'<path d="M12 3.5l8 5.8-3 9.7H7L4 9.3z"/>',
  cam:'<rect x="3" y="6" width="18" height="13" rx="3"/><circle cx="12" cy="12.5" r="3.5"/><path d="M9 6l1.5-2h3L15 6"/>',
  trace:'<path d="M4 18h11M15 18l5-1"/><path d="M4 9l16 9" /><circle cx="17.5" cy="17.5" r="1.6"/>',
  cup:'<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 3.5M17 6h2.5a2.5 2.5 0 0 1-2.6 3.5M12 14v3M8.5 20h7l-1-3h-5z"/>',
  snow:'<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>',
  medal:'<circle cx="12" cy="14" r="5.5"/><path d="M8.5 9.5L6 3.5h4l2 4 2-4h4l-2.5 6"/>',
};
const badgeSvg=(ic,cls='')=>`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${BADGE_IC[ic]||''}</svg>`;
let toastT=0;
function showToast(m){
  const t=$('toast');t.innerHTML=`<span class="toast-ic">${badgeSvg(m.ic)}</span><span><b>${esc(m.t)}</b><small>${esc(m.s||'')}</small></span>`;
  t.hidden=false;t.classList.remove('show');void t.offsetWidth;t.classList.add('show');
  clearTimeout(toastT);toastT=setTimeout(()=>{t.classList.remove('show');setTimeout(()=>t.hidden=true,300);},2400);
}
// the task of the day: the same for everyone on that date
function seeded(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19;}
  return ()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);h^=h>>>16;return (h>>>0)/4294967296;};}
const DAILY_SOLIDS=['cube','prism','pyr4','tetra'];
// новичку задача дня посильная: до 4 шагов. Уровень на сегодня запоминаем, чтобы задача не сменилась посреди дня
function dailyEasy(){
  const k='sech-daily-easy',sv=store.get(k,'').split('|');if(sv[0]===dayKey())return sv[1]==='1';
  const self=store.get('sech-self',''),n=lessonsDone().length,easy=self==='new'?n<17&&solvedCount<15:!self&&n<3&&solvedCount<5;
  if(store.get('sech-onb','')==='1')store.set(k,dayKey()+'|'+(easy?1:0));return easy; // пока идёт знакомство, ответ ещё может поменяться
}
function dailyTask(){
  const r=seeded('sech-'+dayKey()),key=DAILY_SOLIDS[Math.floor(r()*4)],lv0=1+Math.floor(r()*2);
  if(dailyEasy())for(let t=0;t<30;t++){const given=makeTask(key,0,r),s=given&&newState(SOLIDS[key],given),n=s?remainingSteps(s):-1;if(n>0&&n<=4)return {key,lv:0,given};}
  const lv=store.get('sech-aim','')==='exam'?2:lv0;return {key,lv,given:makeTask(key,lv,r)};
}
let dailyOn=null;

// ---------- отклик: короткая вибрация на верный шаг, двойная — на ошибку ----------
// Android: navigator.vibrate; iPhone (Safari 18+) его не знает, но «щёлкает» на переключателе <input switch>
// the click must happen right inside the tap (not in a timer), else iOS stays silent
function iosTick(){
  const l=document.createElement('label');l.setAttribute('aria-hidden','true');l.style.display='none';
  const i=document.createElement('input');i.type='checkbox';i.setAttribute('switch','');l.appendChild(i);
  document.head.appendChild(l);try{l.click();}catch(e){}l.remove();
}
function haptic(kind){
  if(store.get('sech-haptic','1')!=='1')return;
  if(navigator.vibrate){try{navigator.vibrate({ok:12,err:[30,60,30],done:[15,50,15,50,40]}[kind]);}catch(e){}return;}
  const n=kind==='ok'?1:kind==='err'?2:3;
  iosTick();
  for(let k=1;k<n;k++)setTimeout(iosTick,k*110);
}

// ---------- звук карандаша: шорох линии, щелчок точки, аккорд в конце; всё рисует Web Audio, файлов нет ----------
// iPhone: сессия «ambient» — в беззвучном режиме сайт молчит и не глушит музыку
let actx=null,noiseBuf=null;
const soundOn=()=>store.get('sech-sound','1')==='1';
function audio(){
  if(!soundOn())return null;
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
  if(!actx){
    try{if(navigator.audioSession)navigator.audioSession.type='ambient';}catch(e){}
    try{actx=new AC();}catch(e){return null;}
    // a little paper grain: white noise with a touch of low rumble
    const n=actx.sampleRate*0.8|0;noiseBuf=actx.createBuffer(1,n,actx.sampleRate);const d=noiseBuf.getChannelData(0);
    let b=0;for(let i=0;i<n;i++){const w=Math.random()*2-1;b=0.7*b+0.3*w;d[i]=0.65*w+0.35*b;}
  }
  if(actx.state==='suspended')actx.resume().catch(()=>{});
  return actx;
}
// iOS starts audio only inside a touch: wake it on the first one
['pointerdown','touchend','keydown'].forEach(ev=>addEventListener(ev,function un(){if(!soundOn())return;audio();removeEventListener(ev,un,true);},true));
function sfx(kind){
  let a;try{a=audio();}catch(e){return;}if(!a||a.state!=='running'&&a.state!=='suspended')return;
  const t=a.currentTime+0.01,out=a.destination;
  try{
    if(kind==='line'){ // pencil on paper: filtered noise with an uneven hand
      const D=0.26+Math.random()*0.1,src=a.createBufferSource();src.buffer=noiseBuf;src.playbackRate.value=0.85+Math.random()*0.3;
      const hp=a.createBiquadFilter();hp.type='highpass';hp.frequency.value=900;
      const bp=a.createBiquadFilter();bp.type='bandpass';bp.Q.value=0.7;bp.frequency.setValueAtTime(2300,t);bp.frequency.linearRampToValueAtTime(3400,t+D);
      const g=a.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(0.07,t+0.025);
      for(let k=1;k<6;k++)g.gain.linearRampToValueAtTime(0.045+Math.random()*0.04,t+D*k/6);
      g.gain.linearRampToValueAtTime(0,t+D);
      src.connect(hp);hp.connect(bp);bp.connect(g);g.connect(out);src.start(t,Math.random()*0.3);src.stop(t+D+0.05);
    }else if(kind==='tick'){ // soft click: a tiny wooden knock
      const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.setValueAtTime(1400,t);o.frequency.exponentialRampToValueAtTime(620,t+0.05);
      g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.09,t+0.004);g.gain.exponentialRampToValueAtTime(0.0001,t+0.075);
      o.connect(g);g.connect(out);o.start(t);o.stop(t+0.09);
    }else if(kind==='chord'){ // quiet major chord, note after note, like a small bell
      [523.25,659.25,783.99,1046.5].forEach((f,i)=>{const ti=t+i*0.075,o=a.createOscillator(),o2=a.createOscillator(),g=a.createGain(),g2=a.createGain();
        o.type='sine';o.frequency.value=f;o2.type='sine';o2.frequency.value=f*3;g2.gain.value=0.12;
        g.gain.setValueAtTime(0.0001,ti);g.gain.exponentialRampToValueAtTime(0.05,ti+0.02);g.gain.exponentialRampToValueAtTime(0.0001,ti+1.5);
        o.connect(g);o2.connect(g2);g2.connect(g);g.connect(out);o.start(ti);o2.start(ti);o.stop(ti+1.6);o2.stop(ti+1.6);});
    }
  }catch(e){}
}

// ---------- работа над ошибками: задача с ошибкой возвращается через 1, 3 и 7 дней ----------
const REDO_DAYS=[1,3,7];
let taskErr=false,redoOn=null,redoRun=false;
const redoAll=()=>loadJSON('sech-redo',[]);
const redoSet=a=>store.set('sech-redo',JSON.stringify(a.slice(0,20)));
const dueRedo=()=>redoAll().filter(t=>t.due<=Date.now());
function redoAfter(clean){
  if(lesson||walk||ownTask||customSolid)return;
  const a=redoAll(),now=Date.now();
  if(redoOn){
    const t=a.find(x=>x.id===redoOn);redoOn=null;
    if(!t)return;
    if(clean){t.box++;
      if(t.box>=REDO_DAYS.length){redoSet(a.filter(x=>x!==t));showToast({ic:'check',t:'Ошибка побеждена',s:'Эта задача трижды решена без ошибок'});return;}
      t.due=now+REDO_DAYS[t.box]*DAY;showToast({ic:'check',t:'Без ошибок!',s:`Задача вернётся через ${REDO_DAYS[t.box]} ${daysWord(REDO_DAYS[t.box])} — для закрепления`});}
    else{t.box=0;t.due=now+DAY;}
    redoSet(a);return;
  }
  if(clean)return;
  const key=solidKey+JSON.stringify(st.given);
  if(a.some(x=>x.key===key))return;
  redoSet([{id:now.toString(36),key,solid:solidKey,given:st.given,box:0,due:now+DAY,at:now},...a]);
}
function startRedo(){
  if(typeof SECH_PAY!=='undefined'&&!SECH_PAY.feature('redo'))return;
  const t=dueRedo()[0];if(!t)return goLearn();
  $('lcard').hidden=true;lesson=null;walk=null;ownTask=null;customSolid=null;presetKey='';dailyOn=null;bankCur=null;
  history.replaceState(null,'',location.pathname+location.search);
  solidKey=t.solid;loadTask(t.given);redoOn=t.id;redoRun=true;presetTitle='Работа над ошибками';
  setFeedback('hint','Здесь в прошлый раз была ошибка. Реши без подсказок — и задача вернётся реже.');
  showView('train');renderAll();
}
function renderRedo(){
  const box=$('learn-redo'),a=redoAll(),due=a.filter(t=>t.due<=Date.now());
  box.hidden=!a.length;if(!a.length)return;
  const n=due.length;
  if(n){$('redo-text').innerHTML=`<b>Работа над ошибками</b>${n} ${n%10===1&&n%100!==11?'задача':n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'задачи':'задач'}, где была ошибка. Решишь чисто — вернётся через 3 дня, потом через неделю.`;}
  else{const d=Math.max(1,Math.ceil((Math.min(...a.map(t=>t.due))-Date.now())/DAY));$('redo-text').innerHTML=`<b>Работа над ошибками</b>Следующая задача с ошибкой вернётся через ${d} ${daysWord(d)}.`;}
  $('redo-go').hidden=!n;$('redo-go').onclick=startRedo;
}

// ---------- альбом сечений: каждая новая форма сечения ложится в коллекцию ----------
const ALBUM=[
  {k:'tri',t:'Треугольник',s:[[50,10],[90,85],[10,85]]},
  {k:'quad',t:'Четырёх­угольник',s:[[20,15],[85,30],[75,85],[10,70]]},
  {k:'trap',t:'Трапеция',s:[[30,20],[70,20],[92,80],[8,80]]},
  {k:'par',t:'Параллелограмм',s:[[30,20],[95,20],[70,80],[5,80]]},
  {k:'rect',t:'Прямоугольник',s:[[5,25],[95,25],[95,75],[5,75]]},
  {k:'rhomb',t:'Ромб',s:[[50,5],[88,50],[50,95],[12,50]]},
  {k:'pent',t:'Пятиугольник',s:[[50,8],[92,40],[76,90],[24,90],[8,40]]},
  {k:'hex',t:'Шестиугольник',s:[[28,12],[78,18],[95,52],[72,88],[22,82],[5,48]]},
  {k:'tri-eq',t:'Правильный треугольник',s:[[50,8],[93,83],[7,83]],secret:1},
  {k:'square',t:'Квадрат',s:[[15,15],[85,15],[85,85],[15,85]],secret:1},
  {k:'hex-reg',t:'Правильный шестиугольник',s:[[27,10],[73,10],[96,50],[73,90],[27,90],[4,50]],secret:1},
];
function sectionKind(P){
  const n=P.length,E=(i)=>sub(P[(i+1)%n],P[i]),L=P.map((p,i)=>len(E(i))),eq=(a,b)=>Math.abs(a-b)<1e-4*Math.max(1,a,b);
  const par=(i,j)=>len(cross(norm(E(i)),norm(E(j))))<1e-4,allEq=L.every(l=>eq(l,L[0]));
  if(n===3)return allEq?'tri-eq':'tri';
  if(n===4){const a=par(0,2),b=par(1,3);
    if(a&&b){const right=Math.abs(dot(norm(E(0)),norm(E(1))))<1e-4;return right&&allEq?'square':right?'rect':allEq?'rhomb':'par';}
    return a||b?'trap':'quad';}
  if(n===5)return 'pent';
  if(n===6)return allEq&&eq(len(sub(P[0],P[3])),2*L[0])&&eq(len(sub(P[1],P[4])),2*L[0])?'hex-reg':'hex';
  return null;
}
// the real shape, flat: in the plane of the section, fitted into 100×100
function sectionFlat(P){
  const c=mul(P.reduce((s,p)=>add(s,p),[0,0,0]),1/P.length),n=norm(cross(sub(P[1],P[0]),sub(P[2],P[0]))),u=norm(sub(P[0],c)),v=cross(n,u);
  const q=P.map(p=>[dot(sub(p,c),u),dot(sub(p,c),v)]),xs=q.map(p=>p[0]),ys=q.map(p=>p[1]);
  const x0=Math.min(...xs),y0=Math.min(...ys),k=86/Math.max(Math.max(...xs)-x0,Math.max(...ys)-y0,1e-9);
  const ox=(100-(Math.max(...xs)-x0)*k)/2,oy=(100-(Math.max(...ys)-y0)*k)/2;
  return q.map(p=>[Math.round(ox+(p[0]-x0)*k),Math.round(oy+(p[1]-y0)*k)]);
}
function albumAdd(quiet){
  if(lesson&&lesson.intro)return;   // the try-out of the welcome does not count
  const k=sectionKind(st.truth);if(!k)return;
  const al=loadJSON('sech-album',{});if(al[k])return;
  al[k]={s:sectionFlat(st.truth),solid:st.solid.key||solidKey,at:Date.now()};store.set('sech-album',JSON.stringify(al));
  const it=ALBUM.find(x=>x.k===k);
  if(quiet)return {t:it.t,got:Object.keys(al).length};
  setTimeout(()=>showToast({ic:'poly',t:`Новое в альбоме: ${it.t.toLowerCase()}`,s:`${Object.keys(al).length} из ${ALBUM.length} форм сечений собрано`}),900);
}
function renderAlbum(){
  const al=loadJSON('sech-album',{}),got=ALBUM.filter(x=>al[x.k]).length,gs=loadJSON('sech-guess',{keys:{}}),gk=gs.keys||{},gd=ALBUM.filter(x=>al[x.k]&&gk[x.k]).length;
  $('album-count').textContent=`${got} из ${ALBUM.length}`+(gd?` · угадано заранее ${gd}`:'');
  const pts=s=>s.map(p=>p.join(',')).join(' ');
  $('album').innerHTML=[...ALBUM.filter(x=>al[x.k]),...ALBUM.filter(x=>!al[x.k])].map(x=>{const g=al[x.k];
    const gu=g&&gk[x.k];
    return `<div class="alb${g?' got':''}${gu?' guessed':''}${x.secret&&!g?' secret':''}"${gu?' title="Форму угадали до построения"':''}><svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="${pts(g?g.s:x.s)}"/>${x.secret&&!g?'<text x="50" y="62">?</text>':''}</svg>${gu?'<i class="alb-guess" aria-label="угадано заранее"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/></svg></i>':''}<b>${x.secret&&!g?'Секрет':x.t}</b><small>${g?(SOLID_NAMES[g.solid]||'найдено')+(gu?' · угадано':''):x.secret?'редкое сечение':'ещё не найдено'}</small></div>`;}).join('');
}
// ---------- «Угадай форму»: до построения — сколько сторон будет у сечения ----------
let guess=null,errN=0,tRun={acc:0,t0:0},solveSec=0,shareBlob=null;
const sidesWord=n=>n%10===1&&n%100!==11?'сторона':n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'стороны':'сторон';
const guessable=()=>!lesson&&!walk&&!hwRun&&!revealed&&st&&st.truth&&st.truth.length>=3&&st.truth.length<=6;
function renderGuess(){
  const ch=$('goal-choices');
  if(!(guess&&guess.ask&&!solved&&!lesson&&!walk)){if(ch.classList.contains('guess')){ch.classList.remove('guess');ch.hidden=true;ch.innerHTML='';}return;}
  ch.hidden=false;ch.classList.remove('long-opts');ch.classList.add('guess');
  if(ch.querySelector('[data-guess]'))return;
  ch.innerHTML=`<p class="guess-q"><b>Сколько сторон будет у сечения?</b>Угадай, а потом построй и проверь.</p>`
    +[3,4,5,6].map(n=>`<button class="choice-btn guess-n" data-guess="${n}"><b>${n}</b><small>${sidesWord(n)}</small></button>`).join('')
    +`<button class="linkbtn guess-skip" data-guess="0">Не угадывать</button>`;
  ch.querySelectorAll('[data-guess]').forEach(b=>b.onclick=()=>pickGuess(+b.dataset.guess));
}
function pickGuess(n){
  if(!n){guess=null;setFeedback('','');renderAll();return;}
  guess={pick:n};sfx('tick');
  setFeedback('',`Твой прогноз — ${n} ${sidesWord(n)}. Строй — в конце проверим.`);renderAll();
}
function guessVerdict(){
  const r=guess&&guess.res;if(!r)return '';
  return r.ok?` Прогноз верный: ${r.n} ${sidesWord(r.n)}.`:` Прогноз был ${r.pick}, а сторон ${r.n}.`;
}
$('btn-guess').onclick=()=>{closeMore();if(!guessable()||solved)return;guess={ask:true};setFeedback('','');renderAll();};
// the moment a practice task is solved: time, the guess, the picture to share
function onSolvedNow(){
  if(tRun.t0)tRun.acc+=Date.now()-tRun.t0;tRun.t0=0;solveSec=Math.round(tRun.acc/1000);
  if(guess&&guess.ask)guess=null;
  if(guess&&guess.pick&&!revealed){
    const n=st.truth.length,ok=n===guess.pick,k=sectionKind(st.truth),gs=loadJSON('sech-guess',{n:0,ok:0,keys:{}});
    gs.n=(gs.n||0)+1;if(ok){gs.ok=(gs.ok||0)+1;gs.keys=gs.keys||{};if(k)gs.keys[k]=1;}
    store.set('sech-guess',JSON.stringify(gs));guess.res={ok,pick:guess.pick,n};
  }
  if(!revealed&&!hwRun){const tok=st;setTimeout(()=>{if(st===tok&&solved&&!revealed&&!shareBlob)shareImage().then(b=>{if(st===tok)shareBlob=b;}).catch(()=>{});},MOTION?CUT_END+300:400);}
}
document.addEventListener('visibilitychange',()=>{if(solved||!st)return;if(document.hidden){if(tRun.t0){tRun.acc+=Date.now()-tRun.t0;tRun.t0=0;}}else if(!tRun.t0)tRun.t0=Date.now();});
const mmss=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
const SITE_URL='https://sechenia.ru/';
// ---------- карточка решения: картинка «тетрадь в клетку», чтобы отправить другу ----------
const LIGHT_COL={ink:'#1c1c1e',hidden:'#b9b9bf',given:'#248a3d',built:'#f26b3a',line:'#8e8e93',section:'#d81e3c',sfill:'rgba(216,30,60,.13)',hint:'#f26b3a',paper:'#ffffff',muted:'#8a8a8e',accent:'#f26b3a',err:'#ff3b30',ok:'#34c759',grid:'rgba(0,0,0,0)',face:'#3a3a3c'};
const plainName=t=>String(t).replace(/<[^>]+>/g,'').replace(/([A-Za-z])(\d+)/g,(m,a,d)=>a+d.replace(/\d/g,c=>'₀₁₂₃₄₅₆₇₈₉'[c]));
function drawingImage(){
  // the drawing as the student sees it now, but always in light colours
  const off=document.createElement('canvas');off.width=cv.width;off.height=cv.height;
  const keepC=COL,keepX=ctx,keepS=sel,keepH=hintHL;
  try{COL=LIGHT_COL;ctx=off.getContext('2d');scenePass=0;sel=null;hintHL=null;drawScene();}finally{ctx=keepX;COL=keepC;sel=keepS;hintHL=keepH;}
  // crop to what is drawn
  const g=off.getContext('2d'),d=g.getImageData(0,0,off.width,off.height).data;let x0=off.width,y0=off.height,x1=0,y1=0;
  for(let y=0;y<off.height;y+=2)for(let x=0;x<off.width;x+=2)if(d[(y*off.width+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
  if(x1<=x0)return {c:off,x:0,y:0,w:off.width,h:off.height};
  return {c:off,x:x0,y:y0,w:x1-x0+2,h:y1-y0+2};
}
function loadImg(src){return new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src;});}
async function shareImage(){
  const pic=drawingImage(),logo=await loadImg('icons/icon.svg');
  const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  const F=(w,s)=>`${w} ${s}px -apple-system, "SF Pro Display", "Segoe UI", Roboto, "Golos Text", system-ui, sans-serif`;
  const fit=(t,max,font)=>{g.font=font;if(g.measureText(t).width<=max)return t;while(t.length>1&&g.measureText(t+'…').width>max)t=t.slice(0,-1);return t+'…';};
  const rr=(x,y,w,h,r)=>{g.beginPath();g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h);};
  // squared paper
  g.fillStyle='#fbfaf6';g.fillRect(0,0,W,H);
  g.strokeStyle='#e9e4d8';g.lineWidth=2;for(let x=0;x<=W;x+=45){g.beginPath();g.moveTo(x+.5,0);g.lineTo(x+.5,H);g.stroke();}for(let y=0;y<=H;y+=45){g.beginPath();g.moveTo(0,y+.5);g.lineTo(W,y+.5);g.stroke();}
  // header: logo + name
  if(logo)g.drawImage(logo,72,64,76,76);
  g.fillStyle='#1c1c1e';g.font=F(700,40);g.fillText('Сечения',172,116);
  g.fillStyle='#8a8a8e';g.font=F(500,28);g.textAlign='right';g.fillText(new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'long'}),W-72,114);g.textAlign='left';
  // what was built
  const k=sectionKind(st.truth),it=ALBUM.find(x=>x.k===k),kind=it?it.t.replace('­',''):(POLY_NAMES[st.truth.length]||'Сечение');
  const thru=st.given.filter(x=>x&&x.name&&!x.par).map(x=>plainName(x.name)).join(', ');
  g.fillStyle='#f26b3a';g.font=F(700,30);g.fillText('СЕЧЕНИЕ ПОСТРОЕНО',72,226);
  g.fillStyle='#1c1c1e';g.fillText(fit(kind.replace(/^./,ch=>ch.toUpperCase()),W-144,F(800,84)),72,312);
  g.fillStyle='#6e6e73';g.fillText(fit(plainName(st.solid.def.title).replace(/^./,ch=>ch.toUpperCase())+(thru?` · через ${thru}`:''),W-144,F(500,34)),72,366);
  // the drawing on a white sheet
  const bx=60,by=410,bw=W-120,bh=640;
  g.save();g.shadowColor='rgba(40,30,10,.10)';g.shadowBlur=30;g.shadowOffsetY=8;g.fillStyle='#ffffff';rr(bx,by,bw,bh,36);g.fill();g.restore();
  const pad=48,sc=Math.min((bw-2*pad)/pic.w,(bh-2*pad)/pic.h),dw=pic.w*sc,dh=pic.h*sc;
  g.imageSmoothingQuality='high';g.drawImage(pic.c,pic.x,pic.y,pic.w,pic.h,bx+(bw-dw)/2,by+(bh-dh)/2,dw,dh);
  // numbers
  const r=guess&&guess.res,cells=[[mmss(solveSec),'время'],[errN?String(errN):'0',errN?(errN%10===1&&errN%100!==11?'ошибка':errN%10>=2&&errN%10<=4&&(errN%100<10||errN%100>=20)?'ошибки':'ошибок'):'ошибок'],[String(st.truth.length),sidesWord(st.truth.length)]];
  const cy=1100,cw=(W-144-2*24)/3;
  cells.forEach(([v,l],i)=>{const x=72+i*(cw+24);g.fillStyle='#ffffff';rr(x,cy,cw,124,26);g.fill();
    g.fillStyle=i===1&&!errN?'#248a3d':'#1c1c1e';g.font=F(800,52);g.fillText(v,x+28,cy+66);g.fillStyle='#8a8a8e';g.font=F(500,26);g.fillText(l,x+28,cy+104);});
  if(r&&r.ok){g.fillStyle='#f26b3a';g.font=F(600,28);g.textAlign='right';g.fillText('форма угадана заранее',W-72,226);g.textAlign='left';}
  // footer: where to try
  g.fillStyle='#1c1c1e';g.font=F(600,32);g.fillText('Попробуй сам:',72,1290);
  const w0=g.measureText('Попробуй сам: ').width;g.fillStyle='#f26b3a';g.font=F(700,32);g.fillText(SITE_URL.replace(/^https:\/\//,'').replace(/\/$/,''),72+w0,1290);
  return await new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('blob')),'image/png'));
}
function shareText(){return `Сечение построено за ${mmss(solveSec)}${errN?'':', без ошибок'}. Попробуй сам: ${SITE_URL}`;}
$('btn-share').onclick=async()=>{
  const b=$('btn-share');if(b.disabled||!solved)return;b.disabled=true;
  try{
    const blob=shareBlob||(shareBlob=await shareImage());
    const file=new File([blob],'sechenie.png',{type:'image/png'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],text:shareText()});window.SECH_GOAL&&SECH_GOAL('share');return;}catch(e){if(e&&e.name==='AbortError')return;}}
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    window.SECH_GOAL&&SECH_GOAL('share');showToast({ic:'poly',t:'Картинка сохранена',s:'Отправь её другу — пусть тоже попробует'});
  }catch(e){showToast({ic:'poly',t:'Не получилось сделать картинку',s:'Попробуй ещё раз'});}
  finally{b.disabled=false;}
};
// ---------- task lifecycle ----------
function loadTask(given){
  if(sbx)sbxLeave();sbxStale=false;
  st=newState(customSolid||SOLIDS[solidKey],given);if(st&&lesson)st.borrowed=true; // фигура урока: в практику её не несём
  sel=null;undo=[];stepsDone=0;hintHL=null;solved=false;revealed=false;bankHelp=false;taskErr=false;
  errN=0;guess=null;shareBlob=null;solveSec=0;tRun={acc:0,t0:document.hidden?0:Date.now()};
  setView0();zoom=1;fitSc=null;labels={};extBorn={};secShown=false;
  setFeedback('',mode==='guide'?'':'Строй сечение сам. Когда найдёшь все вершины, оно закрасится.');
  recompute();renderAll();
}
// ---------- банк задач «Практики»: 7 ступеней, у каждой — свой новый приём ----------
const STAGES=[null,
  {t:'Одна параллельная',d:'Самые простые: соединить точки и один раз провести параллельную.',th:3},
  {t:'Несколько параллельных',d:'Параллельную нужно провести два-три раза.',th:3},
  {t:'Один след',d:'Нужно один раз продлить ребро и найти след.',th:4},
  {t:'След и параллельность',d:'Нужны оба приёма: и след, и параллельная.',th:5},
  {t:'Несколько следов',d:'Следов понадобится два и больше.',th:4},
  {t:'Точка в грани',d:'Одна-две точки лежат внутри граней, а не на рёбрах.',th:6},
  {t:'Внутреннее проектирование',d:'Самые трудные: следы не помогают, нужна проекция на основание.',th:6}];
const BANK_LIST=typeof BANK!=='undefined'?BANK:[];
const bankKey=r=>r[0]+' '+r[3];
const loadJSON=(k,d)=>{try{return JSON.parse(store.get(k,''))||d;}catch(e){return d;}};
let bankSolid=store.get('sech-bsolid',solidKey),stage=+store.get('sech-stage',String({0:1,1:3,2:4}[level]||1));
let bankDone=new Set(loadJSON('sech-bank-done',[])),bankStreak=loadJSON('sech-bank-streak',{}),bankCur=null;
const bankList=(sol,stg)=>BANK_LIST.filter(r=>(sol==='any'||r[0]===sol)&&r[1]===stg);
const bankCount=(sol,stg)=>{const l=bankList(sol,stg);return {all:l.length,done:l.filter(r=>bankDone.has(bankKey(r))).length};};
function bankDecode(r){
  let k=0;
  return r[3].split(' ').map(s=>{
    if(s[0]==='v')return {vertex:s.slice(1),name:s.slice(1)};
    const name='KLM'[k++];
    if(s[0]==='f'){const q=x=>{const [a,b]=x.split('/').map(Number);return a/b;},[f,u,v]=s.slice(1).split(':');return {face:+f,uv:[q(u),q(v)],name};}
    const [e,t]=s.slice(1).split(':'),[a,b]=t.split('/').map(Number),E=SOLIDS[r[0]].edges[+e];
    // ребро называем как в учебнике: от вершины S, иначе по алфавиту (AB, а не BA; CC₁, а не C₁C)
    const swap=E.b==='S'||E.a!=='S'&&E.b<E.a;
    return {edge:+e,t:[a,b],name,from:swap?E.b:E.a,to:swap?E.a:E.b,r:swap?[b-a,b]:[a,b]};
  });
}
// следующая задача: из нерешённых, ближе к началу ступени (там решения короче), но не всегда одна и та же
function bankPick(){
  // у фигуры нет задач этой ступени — берём ближайшую ступень, где они есть
  if(!bankList(bankSolid,stage).length){const k=[1,2,3,4,5,6,7].filter(k=>bankList(bankSolid,k).length).sort((x,y)=>Math.abs(x-stage)-Math.abs(y-stage)||x-y)[0];if(k)stage=k;}
  const l=bankList(bankSolid,stage);if(!l.length)return null;
  const cur=bankCur&&bankKey(bankCur),fresh=l.filter(r=>!bankDone.has(bankKey(r))&&bankKey(r)!==cur);
  const pool=fresh.length?fresh.slice(0,6):l.filter(r=>bankKey(r)!==cur);
  return pool[Math.floor(Math.random()*pool.length)]||l[0];
}
function bankSolved(){
  if(!bankCur)return;
  const clean=!revealed&&!bankHelp;
  if(!revealed){bankDone.add(bankKey(bankCur));store.set('sech-bank-done',JSON.stringify([...bankDone]));}
  bankStreak[stage]=clean?(bankStreak[stage]||0)+1:0;store.set('sech-bank-streak',JSON.stringify(bankStreak));
}
let bankHelp=false;
function newTask(){
  hwOff();redoOn=null;redoRun=false;dailyOn=null;customSolid=null;ownTask=null;presetKey='';presetTitle='';
  const r=bankPick();
  if(r){bankCur=r;solidKey=r[0];loadTask(bankDecode(r));}
  else{bankCur=null;if(bankSolid!=='any')solidKey=bankSolid;loadTask(makeTask(solidKey,Math.min(2,Math.floor((stage-1)/2))));}
  const gn=+store.get('sech-guess-n','0')+1;store.set('sech-guess-n',gn);
  if(gn%3===0&&guessable()){guess={ask:true};renderAll();}
}
function loadPreset(key){
  redoOn=null;redoRun=false;
  const pr=PRESETS[key];if(!pr)return newTask();
  bankCur=null;
  presetKey=key;presetTitle=pr.title;solidKey=pr.solid;customSolid=null;
  loadTask(pr.given());
}
// the step counter needs a full solver run: keep the old estimate on screen and refresh it right after
let stepCountTimer=0;
function countStepsLater(){
  if(totalSteps<=stepsDone)totalSteps=stepsDone+1;
  clearTimeout(stepCountTimer);
  const s0=st,d0=stepsDone;
  stepCountTimer=setTimeout(()=>{
    if(st!==s0||stepsDone!==d0||!expected)return;
    const rem=remainingSteps(st);totalSteps=stepsDone+(rem>0?rem:1);renderPanel();
  },30);
}
// with automatic extension on, «extend the edge» steps are done by the trainer itself
function autoExtendExpected(){
  for(let n=0;n<6&&expected&&expected.type==='ext'&&cfg.autoExt&&helpersOn();n++){
    if(!extendEdge(st,expected.args[0]).ok)break;
    st.log.pop();expected=nextAction(st);
  }
}
function recompute(){
  if(lesson){
    const s=curStep();
    expected=s&&(s.type==='solve'||s.type==='demo')&&!isSolved(st)?nextAction(st):null;
    if(s&&s.type==='solve')autoExtendExpected();
    if(expected)countStepsLater();
    solved=lesson.finished;return;
  }
  if(isSolved(st)){
    expected=null;totalSteps=stepsDone;
    if(!solved){solved=true;onSolvedNow();bankSolved();if(!revealed){solvedCount++;store.set('sech-solved',solvedCount);addActivity(dailyOn===dayKey()?'daily':ownTask?'own':'task');window.SECH_GOAL&&SECH_GOAL('task_solved');if(ownTask)window.SECH_GOAL&&SECH_GOAL('photo_solved');}if(ownTask&&ownTask.ownId)mineDone(ownTask.ownId);if(hwRun)hwSolvedNow();redoAfter(!revealed&&!bankHelp&&!taskErr);}
  }else{
    expected=nextAction(st);
    autoExtendExpected();
    countStepsLater();
  }
}

// ---------- building with feedback ----------
let fb={kind:'',text:''};
function setFeedback(kind,text){fb={kind,text};if((kind==='err'||kind==='warn')&&!lesson){taskErr=true;if(!solved)errN++;if(hwRun)hwNote('err');}if(kind==='err'||kind==='warn')fxStart('err');else if(kind==='ok')fxStart('ok');}
// feedback right where the student builds: a green tick pops at the new point or line,
// a wrong line flashes red, shivers and melts away (nothing flashes over the whole drawing)
let fx=null,lastTap=null,errSeg=null;
function fxStart(k){const now=performance.now(),tap=lastTap&&now-lastTap.t<1500?lastTap:null;
  fx={k,at:now,tap,seg:k==='err'?errSeg:null};errSeg=null;
  haptic(k==='err'?'err':solved?'done':'ok');
  if(typeof draw==='function')draw();}
// a short coloured flash over the drawing: green for a right step, red for a mistake
function flash(){}
// «по шагам»: the face we work in now is lit, the rest of the solid steps back
let gfCache={e:null,fi:-1};
function guideFace(){
  const x=lesson&&curStep();
  const on=st&&expected&&expected.hl&&!solved&&!(guess&&guess.ask)&&expected.type!=='done'&&(lesson?!!(x&&x.type==='solve'&&!x.free):mode==='guide');
  if(!on)return -1;
  if(gfCache.e===expected)return gfCache.fi;
  const S=st.solid,hl=expected.hl,pts=hl.points.map(i=>st.points[i].p),lns=hl.lines.map(i=>st.lines[i]);
  let best=-1,bs=0;
  S.faces.forEach((f,fi)=>{let sc=0;
    for(const p of pts)if(inFacePlane(f,p))sc+=2;
    for(const l of lns){if(inFacePlane(f,l.p)&&inFacePlane(f,add(l.p,l.d)))sc+=2;else if(Math.abs(dot(f.n,l.d))<1e-6)sc+=0.5;}
    if(sc>bs){bs=sc;best=fi;}});
  gfCache={e:expected,fi:bs>=2?best:-1};return gfCache.fi;
}
function snapshot(){return {np:st.points.length,nl:st.lines.length,nlog:st.log.length,ni:st.nameIdx,pi:st.parIdx,ext:[...st.ext],sd:stepsDone};}
function targetMet(a){
  if(!a)return false;
  const P=st.points,L=st.lines;
  if(a.type==='line')return findLine(st,P[a.args[0]].p,P[a.args[1]].p)>=0;
  if(a.type==='par'){const p=P[a.args[0]].p;return findLine(st,p,add(p,L[a.args[1]].d))>=0;}
  if(a.type==='cross'){const r=lineInter(L[a.args[0]],L[a.args[1]]);return r.type==='point'&&findPoint(st,r.p)>=0;}
  if(a.type==='ext')return st.ext.includes(L[a.args[0]].edge);
  return false;
}
function build(fn,byMe){
  // практика: задача считается начатой с первого шага (5 в день без полного доступа). Уроки, задача дня, свои задачи, задания учителя, песочница — без счёта
  if(typeof SECH_PAY!=='undefined'&&st&&!st.paidSeen&&!lesson&&!walk&&!ownTask&&!hwRun&&!sbx&&!redoRun&&dailyOn!==dayKey()){if(!SECH_PAY.task())return false;st.paidSeen=1;}
  const snap=snapshot(),before=expected;
  const res=fn();
  if(!res.ok){setFeedback(res.dup?'':'err',res.msg);renderAll();return false;}
  undo.push(snap);hintHL=null;hover=null;hoverCross=null;
  {const now=performance.now();st.points.slice(snap.np).forEach(q=>q.born=now);st.lines.slice(snap.nl).forEach(l=>l.born=now);
   st.ext.filter(e=>!snap.ext.includes(e)).forEach(e=>extBorn[e]=now);}
  const newPts=st.points.slice(snap.np),newLines=st.lines.slice(snap.nl),j=judgeBuild(st,snap);
  if(byMe){stepsDone++;setFeedback('ok','Сделано за тебя. '+res.msg);}
  else if(j.good||targetMet(before)){stepsDone++;if(j.inner&&!targetMet(before))setFeedback('',res.msg+j.note);else setFeedback('ok','Верно! '+res.msg+(targetMet(before)?'':j.note));}
  else setFeedback('',res.msg+j.note); // вспомогательное построение — не ошибка
  const wasSolved=solved;
  if(newLines.length)sfx('line');else if(newPts.length)sfx('tick');
  recompute();
  if(!lesson&&!wasSolved&&solved&&!revealed)setTimeout(()=>sfx('chord'),newLines.length?260:120);
  if(!revealed&&!walk&&isSolved(st))albumAdd();
  if(lesson&&lessonCheck('build'))return true;
  if(solved&&!lesson)setFeedback('ok',`Сечение — ${polyTitle()}.`+(wasSolved?'':guessVerdict()));
  renderAll();return true;
}
const isExpected=(type,a,b)=>!!(expected&&expected.type===type&&(type==='par'?expected.args[0]===a&&expected.args[1]===b
  :(expected.args[0]===a&&expected.args[1]===b)||(expected.args[0]===b&&expected.args[1]===a)));
function tryLine(i,j){
  const P=st.points[i],Q=st.points[j],cur=lesson&&!lesson.pending&&curStep();
  // урок «попробуй соединить точки разных граней»: здесь тренажёр нарочно показывает, что сторона сечения так не проходит
  if(cur&&cur.type==='reject'&&!isExpected('line',i,j)&&[P,Q].every(X=>onPlane(st,X.p))&&!sharedPlanes(st,P.p,Q.p).length){
    errSeg=[P.p,Q.p];setFeedback('err',`${fmt(P.name)} и ${fmt(Q.name)} не лежат в одной грани. Прямая ${fmt(P.name)}${fmt(Q.name)} прошла бы внутри фигуры, по граням её не провести.`);
    if(lessonCheck('reject'))return;
    return renderAll();
  }
  // любая прямая через две точки — верное построение: вспомогательные прямые (диагональ основания, прямая внутри фигуры) тоже нужны
  build(()=>addLine(st,i,j));
}
function tryPar(i,li){build(()=>addPar(st,i,li));}
function doUndo(){
  const s=undo.pop();if(!s){setFeedback('','Отменять нечего.');return renderAll();}
  st.points.length=s.np;st.lines.length=s.nl;st.log.length=s.nlog;st.nameIdx=s.ni;st.parIdx=s.pi;st.ext=s.ext;stepsDone=s.sd;
  sel=null;solved=false;hintHL=null;recompute();setFeedback('','Последнее построение отменено.');renderAll();
}

// ---------- taps ----------
// where two drawn lines cross on the screen (whether or not they meet in space)
// skew: шаг «где рёбра только кажутся пересекающимися» — тогда нужны как раз такие пары рёбер
function crossingAt(x,y,radius,skew){
  let best=null,bd=radius,want=null,real=null;
  const ex=guideOn()&&expected.type==='cross'?expected.args:null;
  for(let a=0;a<screenLines.length;a++)for(let b=a+1;b<screenLines.length;b++){
    const p=screenLines[a],q=screenLines[b];
    const r=[p.b[0]-p.a[0],p.b[1]-p.a[1]],u=[q.b[0]-q.a[0],q.b[1]-q.a[1]],den=r[0]*u[1]-r[1]*u[0];
    if(Math.abs(den)<1e-9)continue;
    const w=[q.a[0]-p.a[0],q.a[1]-p.a[1]],t=(w[0]*u[1]-w[1]*u[0])/den,v=(w[0]*r[1]-w[1]*r[0])/den;
    if(t<0||t>1||v<0||v>1)continue;
    // two edges that only seem to cross (hidden edge behind a visible one) are never a construction
    const fake=lineInter(st.lines[p.i],st.lines[q.i]).type!=='point';
    if(skew?!fake:st.lines[p.i].kind==='edge'&&st.lines[q.i].kind==='edge'&&fake)continue;
    const cx=p.a[0]+r[0]*t,cy=p.a[1]+r[1]*t,d=Math.hypot(cx-x,cy-y);
    // crossings that sit on an existing point are just that point
    if(d<bd&&!screenPts.some(s=>Math.hypot(s.x-cx,s.y-cy)<6)){bd=d;best={pair:[p.i,q.i],x:cx,y:cy,d};}
    if(!fake&&d<radius&&(!real||d<real.d)&&!screenPts.some(s=>Math.hypot(s.x-cx,s.y-cy)<6))real={pair:[p.i,q.i],x:cx,y:cy,d};
    // «по шагам»: the crossing the hint rings wins a near tie with a crossing next to it
    if(ex&&d<radius&&((ex[0]===p.i&&ex[1]===q.i)||(ex[0]===q.i&&ex[1]===p.i)))want={pair:[p.i,q.i],x:cx,y:cy,d};
  }
  if(want&&best&&want.d<=best.d+8)return want;
  // рядом два пересечения, одно только кажущееся: ученик почти наверняка целился в настоящее
  if(!skew&&real&&best&&real.d<=best.d+7)return real;
  return best;
}
function tapCrossing(cr){
  const [i,j]=cr.pair,r=lineInter(st.lines[i],st.lines[j]);
  const nm=`${lname(st.lines[i])} и ${lname(st.lines[j])}`;
  if(r.type==='skew'){
    setFeedback('err',`${nm} здесь только кажутся пересекающимися. В пространстве они скрещиваются: лежат в разных плоскостях, точки пересечения нет. Пересекаются только прямые одной плоскости.`);
    if(lessonCheck('skew'))return;
    return renderAll();
  }
  sel=null;build(()=>addCross(st,i,j));
}
function toggleExt(li){
  const l=st.lines[li],k=st.ext.indexOf(l.edge);
  if(k<0)return build(()=>extendEdge(st,li));
  // taking an extension away is allowed only while nothing is built on it
  const tsOut=st.points.some(q=>{if(!onLine(l,q.p))return false;const t=dot(sub(q.p,l.p),l.d);return t<-EPS||t>l.L+EPS;});
  if(tsOut){setFeedback('','На продолжении этого ребра уже есть точка, поэтому оно остаётся.');return renderAll();}
  const snap=snapshot();st.ext.splice(k,1);undo.push(snap);
  setFeedback('',`Продолжение ребра ${lname(l)} убрано.`);recompute();renderAll();
}
function onTap(hit,x,y,touch){
  lastTap={x,y,t:performance.now()};
  hover=null;hoverCross=null;
  if(walk)return; // a walkthrough is watched, not built
  if(guess&&guess.ask&&!lesson){setFeedback('','Сначала ответь на вопрос — или нажми «Не угадывать».');return renderAll();}
  // in a lesson, steps without construction do not build anything on the drawing
  const ls=curStep();
  if(lesson&&(lesson.finished||lesson.pending||(ls&&['choice','theory','look','rotate','number'].includes(ls.type)))){
    if(ls&&ls.type==='choice'){setFeedback('','Выбери ответ на панели внизу.');renderAll();}
    return;
  }
  if(ls&&(ls.type==='vertex'||ls.type==='edge')){
    if(!hit)return;
  }else if(ls&&ls.type==='skew'){
    const c=crossingAt(x,y,touch?18:11,true);
    if(c)return tapCrossing(c);
    setFeedback('','Нажми туда, где две линии на рисунке пересекаются.');return renderAll();
  }
  const cr=ls&&(ls.type==='vertex'||ls.type==='edge')||(hit&&(hit.t==='c'||hit.g))?null:crossingAt(x,y,touch?18:11);
  if(cr){
    const pd=hit&&hit.t==='p'?Math.hypot(screenPts[hit.i].x-x,screenPts[hit.i].y-y):Infinity;
    if(cr.d<pd*0.75)return tapCrossing(cr);
  }
  if(hit&&hit.t==='c'){const c=cands[hit.k];sel=null;return build(()=>addCross(st,c.a,c.b));}
  if(!hit){if(sel)setFeedback('','Выбор снят.');sel=null;renderAll();return;}
  if(hit.t==='p'){
    const s0=curStep();
    if(s0&&s0.type==='vertex'){
      const nm=st.points[hit.i].name;sel=null;
      if(lessonCheck('vertex',nm))return;
      setFeedback('err',`Это ${fmt(nm)}, а нужна ${fmt(s0.name)}. Покрути фигуру, если не видно.`);return renderAll();
    }
    if(!sel){sel=hit;sfx('tick');setFeedback('',`Выбрана точка ${fmt(st.points[hit.i].name)}. Нажми вторую точку, чтобы провести прямую, или прямую, чтобы провести через ${fmt(st.points[hit.i].name)} параллельную.`);return renderAll();}
    const a=sel.i;sel=null;
    if(a===hit.i){setFeedback('','Выбор снят.');return renderAll();}
    return tryLine(a,hit.i);
  }
  if(hit.t==='l'){
    const s1=curStep();
    if(s1&&s1.type==='edge'&&st.lines[hit.i].kind==='edge'){
      if(lessonCheck('edge',edgeName(hit.i)))return;
      setFeedback('err',`Это ребро ${lname(st.lines[hit.i])}, а нужно ${fmt(s1.name)}.`);return renderAll();
    }
    if(sel){const keep=sel;sel=null;const r=tryPar(keep.i,hit.i);if(fb.kind==='err'){sel=keep;renderAll();}return r;}
    const l=st.lines[hit.i];
    if(l.kind==='edge')return toggleExt(hit.i);
    setFeedback('',`Прямая ${lname(l)}. Чтобы отметить её пересечение с ребром или другой прямой, нажми точно туда, где они пересекаются. Если ребро кончается раньше, сначала продли его: нажми на ребро.`);
    renderAll();
  }
}

// ---------- panel ----------
function ratioText(g){
  const S=st?st.solid:SOLIDS[solidKey];
  if(g.par)return `плоскость ∥ ${g.par==='line'?'прямой':'плоскости'} ${fmt(g.pts.join(''))}`;
  if(g.vertex!=null)return '— вершина';
  if(g.face!=null){const f=S.faces[g.face],u=g.uv[0],v=g.uv[1];const c=Math.abs(u-v)<1e-9&&Math.abs(u-(f.names.length===3?1/3:.5))<1e-9;return `— ${c?'центр':'внутри'} грани ${fmt(f.names.join(''))}`;}
  const e=S.edges[g.edge];
  const [a,b,[p,q]]=g.from?[g.from,g.to,g.r]:[e.a,e.b,g.t];
  // on the extension of the edge: how far beyond its end, in edge lengths
  if(p<0||p>q){const [end,k]=p<0?[a,-p]:[b,p-q];return `на продолжении ${fmt(a)}${fmt(b)} за ${fmt(end)}, ${fmt(end)}${g.name} : ${fmt(a)}${fmt(b)} = ${k} : ${q}`;}
  return `∈ ${fmt(a)}${fmt(b)}, ${fmt(a)}${g.name} : ${g.name}${fmt(b)} = ${p} : ${q-p}`;
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// text with formulas set as in a textbook (fractions, roots, powers)
const mt=s=>typeof MATHTEXT!=='undefined'?MATHTEXT.html(esc(s)):esc(s);
function polyTitle(){
  const kind=POLY_NAMES[st.truth.length]||'многоугольник',nm=sectionName(st);
  return nm.includes('?')?kind:`${kind} ${nm}`;
}
function renderPanel(){
  // вопрос «угадай форму» из практики не должен оставить свой вид уроку, тесту и разбору: он прячет строку с заданием
  if(lesson||walk)$('goal-choices').classList.remove('guess');
  if(walk)return renderWalkPanel();
  ['btn-wprev','btn-wnext','btn-wedit'].forEach(id=>$(id).hidden=true);
  $('goal-actions').closest('.goalbar').classList.remove('walking');
  if(lesson)return renderLessonPanel();
  $('task-plane').hidden=false;$('btn-cond').hidden=false;
  $('goal-choices').hidden=true;$('btn-demo').hidden=$('btn-skip').hidden=$('btn-continue').hidden=true;$('btn-step').hidden=false;$('goal-actions').classList.remove('idle');$('goal-actions').closest('.goalbar').classList.remove('compact');renderSlide(null);
  $('eyebrow-task').textContent=ownTask?'Своя задача':'Задача';$('btn-next').textContent=ownTask?'Другая задача':'Следующая задача';
  $('solid-title').textContent=(presetTitle?presetTitle+' · ':'')+fmt(st.solid.def.title);
  $('givens').innerHTML=st.given.map(g=>`<span class="math"><b>${g.name}</b> ${esc(ratioText(g))}</span>`).join('');
  const guide=mode==='guide';
  $('stepper-wrap').hidden=!guide||solved;
  if(guide&&!solved){
    $('stepper').innerHTML=Array.from({length:totalSteps},(_,k)=>`<i class="${k<stepsDone?'on':k===stepsDone?'now':''}"></i>`).join('');
  }
  // the current goal and the answer to the last action sit right above the drawing
  // the condition is always in sight: what the plane goes through, then where we are
  const thru=st.given.filter(g=>g&&g.name&&!g.par).map(g=>fmt(g.name)).join(', ');
  $('goal-step').textContent=(presetTitle?presetTitle+': ':'')+(thru?`через ${thru}`:'сечение').replace(/^./,c=>presetTitle?c:c.toUpperCase())+(solved?(revealed?' · ответ':' · готово'):guide?` · шаг ${Math.min(stepsDone+1,totalSteps)} из ${totalSteps}`:'');
  $('cond').innerHTML=$('givens').innerHTML;
  $('stamp-title').textContent=SOLID_NAMES[solidKey]+' '+fmt(SOLID_DEFS[solidKey].title.split(' ').filter(w=>/^[A-Z]/.test(w)).pop()||'');$('stamp-kind').textContent=bankCur?'Ступень '+stage:'Задача';
  $('task-plane').innerHTML=`Построй сечение ${esc(planePhrase(st.given))}.`;$('stamp-sheet').textContent=solved?'готово':`шаг ${Math.min(stepsDone+1,totalSteps)}/${totalSteps}`;
  $('goal-text').textContent=solved?(revealed?'Ответ показан':'Сечение построено!')
    :guide?(expected?expected.goal:'Попробуй вспомогательную прямую или посмотри ответ'):'Построй сечение '+planePhrase(st.given);
  // with nothing to report, the space says how to do the current step
  const TIP={line:'Нажми одну точку, потом другую.',cross:'Нажми туда, где линии пересекаются.',ext:'Нажми на нужное ребро.',par:'Нажми точку, потом прямую, которой новая будет параллельна.'};
  const tip=guess&&guess.ask&&!solved?'Сначала угадай форму.':!fb.text&&!solved&&guide&&expected&&TIP[expected.type];
  const f=$('goal-fb');f.className='goal-fb'+(tip?' tip':fb.kind?' '+fb.kind:'');f.innerHTML=mt(tip||fb.text);
  $('btn-hint').hidden=$('btn-undo').hidden=solved;$('btn-next').hidden=!solved;$('btn-justify').hidden=!solved||revealed||typeof JUSTIFY==='undefined';$('btn-next').classList.toggle('go',solved);if(solved)$('btn-next').textContent='Продолжить';$('btn-cut').hidden=!solved||!MOTION;
  $('btn-share').hidden=!solved||revealed||!!hwRun;$('btn-guess').hidden=solved||!!guess||stepsDone>0||!guessable();
  renderGuess();
  $('done').hidden=!solved;
  if(solved){
    $('done-title').textContent=revealed?'Ответ показан':'Сечение построено!';
    $('done-text').textContent=`${polyTitle().replace(/^./,c=>c.toUpperCase())}.${guessVerdict()} Решено задач: ${solvedCount}.`;
    if(bankCur){const c=bankCount(bankSolid,stage),nx=stage<7&&bankList(bankSolid,stage+1).length?stage+1:0;
      $('done-text').textContent+=` Ступень ${stage}: ${c.done} из ${c.all}.`;
      if(nx&&(bankStreak[stage]||0)>=3)$('done-text').textContent+=` Три задачи подряд без подсказок — можно переходить на ступень ${nx} «${STAGES[nx].t}» (меню «Задачи»).`;}
  }
  $('log').innerHTML=st.log.map(s=>`<li>${esc(s)}</li>`).join('');
  $('log-wrap').hidden=!st.log.length;
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
  document.querySelectorAll('[data-solid]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.solid===bankSolid&&!presetKey));
  renderStages();
  document.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.preset===presetKey));
  if(hwRun)hwPanel();
}
const TIP={line:'Нажми одну точку, потом другую.',cross:'Нажми туда, где линии пересекаются.',ext:'Нажми на нужное ребро.',par:'Нажми точку, потом прямую, которой новая будет параллельна.'};
// вопрос не про фигуру на чертеже (темы с расчётами): куб рядом только сбивает, поэтому показываем один текст
function plainQ(x){
  if(!x||x.type!=='choice'||x.pic||x.hl||x.given||x.gen||x.drill||x.justify||!lesson||lesson.placement||lesson.review||lesson.def.exam||!(lesson.def.quiz||lesson.def.hideGivens))return false;
  const lv=lesson.def.quiz?x.level:lesson.def.level;
  if((LEVELS[lv]||{}).course)return true; // в планиметрии куба под вопросом не бывает
  return lv>=7&&!/куб|₁|1\b|тетраэдр|на чертеже|на рисунке/i.test(x.text+' '+x.options.map(o=>o.t).join(' '));
}
// после задачи с числом идёт слайд «Решение», после вопроса из calc — нет: от этого зависит число шагов урока
const calcSol={};
function calcHasSol(c){
  const n=[].concat(c)[0];if(calcSol[n]!=null)return calcSol[n];
  try{const k=(CALC.P3G[n]||[n])[0],g=CALC.P3[k]&&CALC.P3[k](Math.random);return calcSol[n]=!(g&&g.options)&&n!=='vecSum';}catch(e){return calcSol[n]=true;}
}
function renderLessonPanel(){
  const d=lesson.def,n=d.steps.length,x=curStep(),hideG=givensHidden();
  const kind=lesson.drill?'drill':lesson.placement?'test':lesson.review?'review':d.exam?'exam':d.justifyRun?'justify':'lesson';
  $('eyebrow-task').textContent=lesson.intro?'Попробуй сам':kind==='drill'?(lesson.drill.daily?'Задача дня':'Практика'):kind==='exam'?'Режим ЕГЭ':kind==='justify'?'Обоснование':kind==='test'?'Определяем уровень':kind==='review'?'Повторение с перерывами':(([a,b])=>(a?a.split(',')[0]+' · ':'')+b)(COURSES.label(d.level,COURSES.trackOf(d.level,curTrack().id)));
  $('solid-title').textContent=kind==='lesson'?`Урок ${COURSES.lessonNo(lesson.i)+1}. ${d.title}`:d.title;
  $('givens').innerHTML=hideG?'':st.given.map(g=>`<span class="math"><b>${g.name}</b> ${esc(ratioText(g))}</span>`).join('');
  $('task-plane').hidden=hideG;$('task-plane').textContent='Построй сечение '+planePhrase(st.given)+'.';
  $('cond').innerHTML=$('givens').innerHTML;$('btn-cond').hidden=hideG||(x&&x.type==='choice');
  $('stamp-title').textContent=kind==='lesson'?`Урок ${COURSES.lessonNo(lesson.i)+1}`:d.title;$('stamp-kind').textContent='Лист';$('stamp-sheet').textContent=`${Math.min(lesson.step+1,n)}/${n}`;
  $('stepper-wrap').hidden=false;
  // a guided "build the section" step counts the solver's steps, everything else counts the lesson's own
  const guided=x&&x.type==='solve'&&!x.free;
  const cnt=guided?totalSteps:n+d.steps.filter(q=>q.calc&&q.type==='number'&&calcHasSol(q.calc)).length,cur=guided?stepsDone:lesson.step;
  $('stepper').innerHTML=Array.from({length:cnt},(_,k)=>`<i class="${k<cur||lesson.finished?'on':k===cur?'now':''}"></i>`).join('');
  const where=lesson.intro?'Проба · шаг':kind==='drill'?'':kind==='exam'?'Задание 14 · шаг':kind==='justify'?'Обоснование · шаг':kind==='test'?'Входной тест · задание':kind==='review'?'Повторение · задача':d.quiz?'Тест по теории · вопрос':`Урок ${COURSES.lessonNo(lesson.i)+1} · шаг`;
  $('goal-step').textContent=lesson.finished?(d.quiz&&kind==='lesson'?(lesson.quizPassed?'Тест сдан':'Тест не сдан'):kind==='lesson'&&!lesson.intro?`Урок ${COURSES.lessonNo(lesson.i)+1} пройден`:'Готово'):`${where} ${Math.min(cur+1,cnt)} из ${cnt}`;
  if(kind==='drill'){$('goal-step').textContent=(lesson.drill.daily?'Задача дня':'Задача '+lesson.drill.n)+' · '+COURSES.label(d.level,COURSES.trackOf(d.level,curTrack().id))[1];$('stepper').innerHTML='';}
  if(kind==='exam'&&!lesson.finished&&lesson.examStart)$('goal-step').innerHTML=`<span id="exam-clock">${examClock()}</span> · ${esc($('goal-step').textContent)}`;
  $('goal-text').innerHTML=mt(lesson.finished?'Готово!':lesson.pending?'Сейчас будет новая задача…':x&&x.type==='theory'?x.title:guided?(expected?expected.goal:x.text):x.text);
  let tip='';
  if(!fb.text&&x){
    if(guided&&expected)tip=TIP[expected.type]||'';
    else if(x.type==='choice')tip='Выбери ответ на панели внизу.';
    else if(x.type==='theory')tip='Прочитай слайд и нажми «Дальше».';
    else if(x.type==='demo')tip='Нажимай «Показать шаг» и читай, почему так.';
    else if(x.type==='solve'&&kind==='test')tip='Строй сам. Не получается — нажми «Не знаю».';
    else if(x.type==='solve'&&kind==='exam')tip='Как на экзамене: подсказок нет. Построй сечение до конца.';
    else if(x.type==='number'&&kind==='exam')tip='Одна попытка — как на экзамене.';
    else if(x.type==='solve'&&x.free)tip='Целей шагов нет. Подсказка есть, но тогда задача засчитается как решённая с помощью.';
  }
  const f=$('goal-fb');f.className='goal-fb'+(tip?' tip':fb.kind?' '+fb.kind:'');f.innerHTML=mt(tip||fb.text);
  // a "look" step explains what is highlighted on the drawing
  if(x&&x.type==='look'&&fb.kind!=='err'&&!lesson.pending){f.className='goal-fb look';f.textContent=x.body||'';}
  const peeking=lesson.peek!=null&&!lesson.finished;
  renderSlide(peeking?d.steps[lesson.peek]:x&&(x.type==='theory'||x.type==='tap'||((x.type==='number'||x.type==='choice')&&x.pic)||plainQ(x))&&!lesson.pending?x:null);
  // answer options for questions
  const ch=$('goal-choices'),toTheory=theoryBefore(lesson.step)>=0;
  if(peeking){ch.hidden=true;}
  else if(x&&x.type==='choice'){
    ch.hidden=false;
    // long answers (justification phrases) read better in one column
    ch.classList.toggle('long-opts',x.options.some(o=>String(o.t).length>60));
    // both verdicts are shown above the options; the bar keeps one fixed line, so nothing moves
    const why=(fb.kind==='err'||fb.kind==='ok'&&lesson.answered)&&fb.text?`<p class="choice-why${fb.kind==='ok'?' ok':''}">${mt(fb.text)}</p>`:'';
    const ans=lesson.answered;
    ch.innerHTML=why+x.options.map((o,k)=>{
      const cls=ans?(k===x.correct?' is-right':k===ans.k?' is-wrong':' is-other'):'';
      return `<button class="choice-btn${cls}" data-k="${k}"${ans||(lesson.tried||[]).includes(k)?' disabled':''}>${mt(o.t)}</button>`;}).join('')
      // «Дальше» lives in the answer panel, so the bar above the drawing keeps its height
      +(ans?'<button class="btn primary choice-next" id="choice-next">Дальше'+ICON_ARROW+'</button>':toTheory?'<button class="textbtn to-theory" type="button">Посмотреть правило</button>':'');
    {const b=ch.querySelector('.to-theory');if(b)b.onclick=peekTheory;}
    f.className='goal-fb tip';f.textContent=lesson.answered?'Нажми «Дальше», когда прочитаешь.':'Выбери ответ на панели внизу.';
    ch.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>handleChoice(+b.dataset.k));
    const nx=ch.querySelector('#choice-next');if(nx)nx.onclick=()=>advanceStep(true);
  }else if(x&&x.type==='tap'&&!lesson.pending){
    ch.hidden=false;ch.classList.remove('long-opts');
    const got=(lesson.tapped||[]).length,n=x.right.length,ans=lesson.answered;
    ch.innerHTML=(fb.text?`<p class="choice-why${fb.kind==='ok'?' ok':''}">${mt(fb.text)}</p>`:`<p class="tap-note">${n>1?`Нажми ${n} места. Найдено: ${got}`:'Нажми нужное место на рисунке'}</p>`)
      +(ans?'<button class="btn primary choice-next" id="choice-next">Дальше'+ICON_ARROW+'</button>':(toTheory?'<button class="textbtn to-theory" type="button">Посмотреть правило</button>':'')+((lesson.tried||[]).length>1?'<button class="textbtn tap-show" type="button">Показать ответ</button>':''));
    {const b=ch.querySelector('.to-theory');if(b)b.onclick=peekTheory;const sh=ch.querySelector('.tap-show');if(sh)sh.onclick=()=>{stepHelp=true;x.right.forEach(tapOk);tapDone();};}
    const nx=ch.querySelector('#choice-next');if(nx)nx.onclick=()=>advanceStep(true);
    f.className='goal-fb';f.textContent='';
  }else if(x&&x.type==='number'&&!lesson.pending){
    ch.hidden=false;
    if(!ch.querySelector('form')){
      ch.innerHTML=`<form class="num-form" autocomplete="off"><label for="num-in">${esc(x.label||'Ответ')}</label><input id="num-in" inputmode="text" placeholder="Число"><button class="btn primary" type="submit">Проверить</button><p class="num-fb" aria-live="polite" hidden></p><p class="num-help"></p><div class="num-more"><button class="textbtn" type="button" data-num="hint">Подсказка</button><button class="textbtn" type="button" data-num="sol">Показать решение</button><button class="textbtn" type="button" data-num="rule">Правило</button><button class="textbtn" type="button" data-num="tab" aria-expanded="false">Таблица</button><button class="textbtn" type="button" data-num="skip" hidden>Другая задача</button></div><div class="num-tab" hidden>${trigTable()}</div></form>`;
      ch.querySelector('[data-num="skip"]').onclick=()=>drillNext();
      ch.querySelector('[data-num="tab"]').onclick=e=>{const t=ch.querySelector('.num-tab');t.hidden=!t.hidden;e.currentTarget.setAttribute('aria-expanded',!t.hidden);fitSlide();};
      // клавиши √ на телефоне нет — ставим её сами
      ch.querySelector('.num-help').innerHTML='<span></span>';ch.querySelector('#num-in').insertAdjacentHTML('afterend','<button class="num-key" type="button" data-num="root" aria-label="Вставить корень">√</button>');
      {const inp=ch.querySelector('input'),k=ch.querySelector('[data-num="root"]');k.onpointerdown=e=>e.preventDefault();
       k.onclick=()=>{const a=inp.selectionStart??inp.value.length,b=inp.selectionEnd??a;inp.value=inp.value.slice(0,a)+'√'+inp.value.slice(b);inp.focus();inp.setSelectionRange(a+1,a+1);};
       inp.onfocus=()=>setTimeout(showCond,350);}
      ch.querySelector('[data-num="hint"]').onclick=numHint;ch.querySelector('[data-num="sol"]').onclick=()=>numSolution(false);ch.querySelector('[data-num="rule"]').onclick=peekTheory;
      ch.querySelector('form').onsubmit=e=>{e.preventDefault();checkNumber(ch.querySelector('input').value);};
    }
    {const root=hasRoots(x);ch.querySelector('[data-num="root"]').hidden=!root;ch.querySelector('.num-help span').textContent=x.help!=null?x.help:root?'Можно дробь 9/2, корень √3 или округлить до сотых.':'Можно дробь 9/2 или 4,5.';}
    // the form stays between number steps: its label is this step's condition, the old answer goes away
    const lb=ch.querySelector('label');if(lb.textContent!==(x.label||'Ответ')){lb.textContent=x.label||'Ответ';}
    if(lesson.numAt!==lesson.step){lesson.numAt=lesson.step;ch.querySelector('input').value='';}
    // ответ тренажёра — прямо под полем: слайд с задачей закрывает строку над чертежом
    const nf=ch.querySelector('.num-fb');nf.hidden=!fb.text||fb.kind==='ok';nf.className='num-fb '+(fb.kind||'');nf.innerHTML=nf.hidden?'':mt(fb.text);
    if(!nf.hidden){f.className='goal-fb';f.textContent='';}
    const ex=!!d.exam;
    ch.querySelector('[data-num="hint"]').hidden=ex||numHints(x).length<=(lesson.hintN||0);
    {const b=ch.querySelector('[data-num="sol"]'),has=hasSolution(),t=(lesson.tried||[]).length;b.textContent=has?'Показать решение':'Показать ответ';b.hidden=ex||(has?!(t||lesson.hintN):t<2);}
    ch.querySelector('[data-num="rule"]').hidden=!toTheory;ch.querySelector('[data-num="skip"]').hidden=!lesson.drill||!!lesson.drill.daily;
    // таблица sin, cos, tg — там, где в задаче или её решении есть углы
    {const n=d.steps[lesson.step+1],w=[x.cond,x.label,x.text,x.hint,...(x.hints||[]),...(hasSolution()?n.text:[])].join(' '),on=!ex&&!d.noTrig&&(/sin|cos|tg/.test(w)||/(^|[^0-9])(30|45|60)°/.test(w)&&/√/.test(w));
    ch.querySelector('[data-num="tab"]').hidden=!on;if(!on)ch.querySelector('.num-tab').hidden=true;}
  }else{ch.hidden=true;ch.innerHTML='';}
  fitSlide();
  const busy=!lesson.finished&&!lesson.pending;
  const watching=x&&x.type==='demo';
  const reading=x&&(x.type==='theory'||x.type==='look');
  $('btn-hint').hidden=!busy||kind==='test'||kind==='exam'||!x||['choice','number','tap'].includes(x.type)||watching||reading;
  $('btn-undo').hidden=!busy||!x||['choice','rotate','vertex','edge','skew','number','tap'].includes(x.type)||watching||reading;
  $('btn-continue').hidden=!(busy&&x&&x.type==='look');
  // on a question the buttons row keeps its place but is not shown
  $('goal-actions').classList.toggle('idle',!!(busy&&x&&x.type==='choice'));
  // nothing gets built on these steps, so the bar may follow its text instead of a fixed height
  $('goal-actions').closest('.goalbar').classList.toggle('compact',!!(x&&['choice','theory','look','rotate','vertex','edge','skew','number','tap'].includes(x.type))||lesson.finished);
  $('btn-demo').hidden=!(busy&&x&&x.type==='demo');
  $('btn-skip').hidden=!(busy&&(kind==='test'||kind==='exam'&&x&&x.type!=='choice'));
  $('btn-skip').textContent=kind==='exam'?'Пропустить':'Не знаю';
  $('btn-step').hidden=kind==='test'||kind==='exam';$('btn-share').hidden=$('btn-guess').hidden=true;
  if($('btn-justify'))$('btn-justify').hidden=true;
  $('btn-next').hidden=!(lesson.finished&&kind==='lesson'&&!lesson.intro);
  $('btn-next').textContent=lesson.i>=0&&nextAfter(lesson.i)>=0?'Продолжить':'К практике';$('btn-next').classList.toggle('go',!!lesson.finished);
  $('done').hidden=!(lesson.finished&&(kind==='lesson'||kind==='review'));
  if(lesson.finished&&(kind==='lesson'||kind==='review')){$('done-title').textContent=kind==='review'?'Повторение закончено':'Урок пройден!';$('done-text').textContent=kind==='review'?'Темы вернутся по расписанию.':d.outro;}
  $('log').innerHTML=st.log.map(t=>`<li>${esc(t)}</li>`).join('');
  $('log-wrap').hidden=!st.log.length;
}
function renderAll(){
  if(!st)return; // задача ещё не готова (первые мгновения на главной)
  if(sbx){draw();return;} // песочница: своя панель, задачи нет
  const g=$('goal-text'),before=g.textContent;
  // после построения начинать заново нечего: в режиме ЕГЭ и в обосновании кнопки нет
  $('btn-reset').hidden=!!lesson&&(!!lesson.def.justifyRun||!!lesson.def.exam&&(curStep()||{}).type!=='solve');
  // урок планиметрии закончен: куб под слайдами ученику не показываем
  document.body.classList.toggle('flat-end',!!(lesson&&lesson.finished&&!lesson.intro&&lesson.def.level!=null&&COURSES.of(lesson.def.level)!=='stereo'));
  renderPanel();
  // the step bar above the drawing repeats the panel's stepper
  // only in a lesson: in a practice task the step number is already in the card
  $('pbar').innerHTML=!lesson||$('stepper-wrap').hidden?'':$('stepper').innerHTML;
  if(MOTION&&g.textContent!==before){g.classList.remove('anim-rise');void g.offsetWidth;g.classList.add('anim-rise');}
  draw();
}

// ---------- drawing ----------
function rot(p){
  const Y=yaw+morph*YO,Pt=pitch+morph*PO;
  const cy=Math.cos(Y),sy=Math.sin(Y),cp=Math.cos(Pt),sp=Math.sin(Pt);
  const x1=cy*p[0]+sy*p[2],z1=-sy*p[0]+cy*p[2];
  return [x1,cp*p[1]-sp*z1,sp*p[1]+cp*z1];
}
const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();
let COL=null;
const colors=()=>COL||(COL={ink:css('--ink'),hidden:css('--hidden'),given:css('--given'),built:css('--built'),line:css('--line'),section:css('--section'),sfill:css('--section-fill'),hint:css('--hint'),paper:css('--paper'),muted:css('--muted'),accent:css('--accent'),err:css('--err'),ok:css('--ok'),grid:css('--grid'),face:css('--face')||css('--ink')});
const themeChanged=()=>{COL=null;hatchCache={};draw();};
const labelW=new Map();
function drawLabel(text,x,y,color,bg){
  const m=text.match(/^([^\d′]+)(\d*)(′*)$/)||[0,text,'',''];
  const fs=cfg.bigLabels?20:16,big=`italic 600 ${fs}px "PT Serif", Georgia, serif`,small=`italic 600 ${Math.round(fs*0.69)}px "PT Serif", Georgia, serif`;
  let w=labelW.get(fs+text);if(!w){ctx.font=big;const a=ctx.measureText(m[1]).width;ctx.font=small;w=[a,ctx.measureText(m[2]+m[3]).width];labelW.set(fs+text,w);}
  const [w1,w2]=w;
  const x0=x-(w1+w2)/2;
  const pass=stroke=>{
    ctx.font=big;stroke?ctx.strokeText(m[1],x0,y+5):ctx.fillText(m[1],x0,y+5);
    ctx.font=small;stroke?ctx.strokeText(m[2]+m[3],x0+w1,y+9):ctx.fillText(m[2]+m[3],x0+w1,y+9);
  };
  ctx.lineWidth=4;ctx.strokeStyle=bg;ctx.lineJoin='round';pass(true);ctx.fillStyle=color;pass(false);
}
// how far from the centre the solver's own solution reaches (traces lie outside the solid)
function solutionRadius(s0){
  const c=s0.solid.center,dist=q=>len(sub(q.p,c));
  try{
    const s=cloneState(s0);
    for(let n=0;n<40;n++){const a=nextAction(s);if(!a||a.type==='done')break;if(!runAction(s,a).ok)break;}
    return Math.max(...s.points.map(dist));
  }catch(e){return Math.max(...s0.points.map(dist));}
}
function sphereRange(l,R){const b=dot(l.p,l.d),c=dot(l.p,l.p)-R*R,D=b*b-c;if(D<=0)return[0,0];const q=Math.sqrt(D);return[-b-q,-b+q];}
function lineRange(l){
  const ts=st.points.filter(q=>onLine(l,q.p)).map(q=>dot(sub(q.p,l.p),l.d));
  // an edge is a segment until the student extends it by tapping
  // a given line (the plane is parallel to it): a little past its two vertices
  if(l.kind==='given')return [Math.min(...ts)-0.35,Math.max(...ts)+0.35];
  if(l.kind==='edge'&&!st.ext.includes(l.edge)){
    if(cfg.autoExt&&helpersOn())for(const o of st.lines){
      if(o.kind==='edge')continue;const r=lineInter(l,o);
      if(r.type==='point'&&len(r.p)<LINE_R)ts.push(dot(sub(r.p,l.p),l.d));
    }
    const a=Math.min(0,...ts),b=Math.max(l.L,...ts);
    return [a<-EPS?a-0.25:0,b>l.L+EPS?b+0.25:l.L];
  }
  // построенная прямая дорисовывается до пересечений с другими построенными прямыми и продлёнными рёбрами, даже далёких:
  // так далёкую точку можно найти, уменьшив масштаб
  for(const o of st.lines){
    if(o===l||(o.kind==='edge'&&!st.ext.includes(o.edge)))continue;const r=lineInter(l,o);
    if(r.type==='point'&&len(r.p)>=LINE_R&&len(r.p)<=30)ts.push(dot(sub(r.p,l.p),l.d));
  }
  const [a,b]=sphereRange(l,LINE_R);
  return [Math.min(a,0,...ts.map(t=>t-0.3)),Math.max(b,l.kind==='edge'?l.L:b,...ts.map(t=>t+0.3))];
}
let drawQueued=false,pulseTimer=0;
function draw(){if(drawQueued)return;drawQueued=true;requestAnimationFrame(()=>{drawQueued=false;drawNow();});}
function drawNow(){
  if(!st||$('view-train').hidden)return; // раздел скрыт — рисовать нечего и размеры не спрашиваем
  tickFrame();
  const now0=performance.now(),mix=MOTION&&st.plane&&st.truth&&st.truth.length>=3?cutMix(now0):0;
  if(mix<=0||mix>=1){scenePass=mix>=1?2:0;drawScene();return;}
  // blend: the usual drawing fades out while the bare solid fades in (or back)
  if(!cv.width)drawScene();
  layerA=layer(layerA);layerB=layer(layerB);
  try{
    ctx=layerA.getContext('2d');scenePass=0;drawScene();
    ctx=layerB.getContext('2d');scenePass=3;drawScene();
  }finally{ctx=ctx0;scenePass=0;}
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);
  ctx.globalAlpha=1-mix;ctx.drawImage(layerA,0,0);ctx.globalAlpha=mix;ctx.drawImage(layerB,0,0);ctx.globalAlpha=1;
  draw();
}
// The panel under the drawing grows when its message gets longer. The drawing is planned for the
// tallest panel (3 lines of feedback, 2 of the goal), estimated once per layout, so a longer message
// shrinks only the empty margin and never moves the solid between two taps.
let gbFit={key:'',max:0};
function panelReserve(){
  const gb=document.querySelector('.goalbar'),t=$('goal-text'),f=$('goal-fb');if(!gb||!t||!f)return 0;
  const g=gb.getBoundingClientRect(),c=cv.getBoundingClientRect();if(g.top<c.bottom-2)return 0; // panel is not under the canvas
  const now=gb.offsetHeight,key=Math.round(c.width)+'x'+Math.round(c.height+now);
  if(gbFit.key!==key){const lh=el=>{const cs=getComputedStyle(el),v=parseFloat(cs.lineHeight);return isNaN(v)?parseFloat(cs.fontSize)*1.3:v;};
    gbFit={key,max:now-f.offsetHeight-t.offsetHeight+3*lh(f)+2*lh(t)};}
  return Math.max(0,gbFit.max-now);
}
function drawScene(){
  const dpr=Math.min(window.devicePixelRatio||1,2),W=cv.clientWidth,H=cv.clientHeight;
  if(!W||!H)return;
  if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
  const C=colors();
  const S=st.solid;
  // Fit depends only on distances from the solid's centre, never on the current rotation,
  // so the drawing does not jump or resize while it is being turned.
  // 1.75·r: a bounding sphere is loose, a solid's outline never spans its full diameter.
  // the answer panel of a question covers the bottom of the sheet: keep the figure above it
  const chp=$('goal-choices'),chH=chp.hidden||getComputedStyle(chp).position==='static'?0:chp.offsetHeight+16;
  // в уроке справа сверху кнопка «Вернуть вид»: буква верхней вершины не должна уходить под неё
  const narrow=W<600,padX=narrow?8:36,padTop=sbx?(narrow?112:104):narrow?(document.body.classList.contains('in-train')&&!document.body.classList.contains('focus')&&!lesson?60:lesson&&!$('btn-view').closest('[hidden]')?46:18):26,padBot=Math.max(narrow?18:44,chH)+panelReserve();
  const box=Math.min(W-2*padX,H-padTop-padBot);
  const rad=Math.max(...Object.values(S.V).map(v=>len(sub(v,S.center))));
  // the camera is fixed for the whole task: it already makes room for the far points
  // of the expected solution (traces), and never moves when the student builds something
  if(st.fitRad==null){
    st.fitRad=solutionRadius(st);
    // scripted lesson steps may ask for a trace the solver would not build
    if(lesson)for(const x of lesson.def.steps)if(x.type==='cross'&&!x.gen&&!x.given){
      try{const r=lineInter(lineOf(x.a),lineOf(x.b));if(r.type==='point')st.fitRad=Math.max(st.fitRad,len(sub(r.p,S.center)));}catch(e){}
    }
  }
  // The solid fills the sheet in its textbook view. Whatever is built outside it (traces) is fitted
  // as it appears: the view glides out just enough, instead of starting small «in case».
  // Measured in the resting view, so turning the solid never resizes it.
  const OB0=0.5*Math.SQRT1_2;
  // the frame is the box around everything drawn, centred on that box: a trace far on one side
  // takes room only on its side, the solid does not shrink on both sides for it
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  const xtra=[];if(expected&&expected.type==='cross'){const r=lineInter(st.lines[expected.args[0]],st.lines[expected.args[1]]);if(r.type==='point')xtra.push(r.p);}
  // урок «отметь, где KL встречает продолжение AB»: эта точка тоже должна попасть на экран, иначе её не нажать
  {const cs=lesson&&curStep();if(cs&&cs.type==='cross'){try{const r=lineInter(lineOf(cs.a),lineOf(cs.b));if(r.type==='point')xtra.push(r.p);}catch(e){}}}
  // как точка выглядит в виде покоя (тот же поворот, что у rot при yaw/pitch из VIEW0)
  const RM=restMorph(),Yr=VIEW0.yaw+RM*YO,Pr=VIEW0.pitch+RM*PO,OBr=OB0*(1-RM);
  const restP=d=>{const x1=Math.cos(Yr)*d[0]+Math.sin(Yr)*d[2],z1=-Math.sin(Yr)*d[0]+Math.cos(Yr)*d[2],y2=Math.cos(Pr)*d[1]-Math.sin(Pr)*z1,z2=Math.sin(Pr)*d[1]+Math.cos(Pr)*z1;return [x1-OBr*z2,y2-OBr*z2];};
  for(const q of [...Object.values(S.V),...st.points.map(q=>q.p),...xtra]){const [px,py]=restP(sub(q,S.center));
    x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);}
  const ex=(x1-x0)/2,ey=(y1-y0)/2,axT=(x1+x0)/2,ayT=(y1+y0)/2;
  const lab=narrow?19:22; // room for the letters around the outermost points
  // при любом повороте фигура с буквами помещается по ширине: шире этого радиуса она не бывает
  const wide=RM?Math.max(...Object.values(S.V).map(v=>Math.hypot(v[0]-S.center[0],v[2]-S.center[2]))):0;
  const target=Math.max(4,Math.min((W/2-padX-lab)/ex,((H-padTop-padBot)/2-lab)/ey,wide?(W/2-lab-5)/wide:Infinity));
  // scale and vertical centre glide to their targets instead of jumping
  const cyT=padTop+(H-padTop-padBot)/2;
  if(fitSc===null||fitW!==W||fitH!==H){fitSc=target;fitCy=cyT;fitW=W;fitH=H;fitAx=axT;fitAy=ayT;}
  else{
    let moving=false;const g=damp(0.15);
    if(Math.abs(fitAx-axT)+Math.abs(fitAy-ayT)>0.004){fitAx+=(axT-fitAx)*g;fitAy+=(ayT-fitAy)*g;moving=true;}else{fitAx=axT;fitAy=ayT;}
    if(Math.abs(fitSc-target)>0.3){fitSc+=(target-fitSc)*g;moving=true;}else fitSc=target;
    if(Math.abs(fitCy-cyT)>0.5){fitCy+=(cyT-fitCy)*g;moving=true;}else fitCy=cyT;
    if(moving)draw();
  }
  const motionOn=scenePass===3?false:stepMotion();
  const sc=fitSc*zoom*lift;
  // the textbook projection (фронтальная диметрия): the front face is drawn true, depth goes up and
  // to the right at 45° and is halved. It is parallel, so parallel edges stay parallel.
  const OB=0.5*Math.SQRT1_2*(1-morph),ob=r=>[r[0]-OB*r[2],r[1]-OB*r[2]];
  // the frame's centre is a point at the solid's depth, so turning the solid carries it along
  const c0=add(ob(rot(S.center)),[fitAx,fitAy]),mx=c0[0],my=c0[1],cyS=fitCy;
  panO=[W/2,cyS];
  const P=p=>{const r=ob(rot(p));return [W/2+panX+(r[0]-mx)*sc,cyS+panY-(r[1]-my)*sc];};
  const seg=(a,b)=>{ctx.beginPath();ctx.moveTo(...P(a));ctx.lineTo(...P(b));ctx.stroke();};
  // after the cut the section comes out and turns to face the student: its true shape, with its letters
  const drawLift=now=>{if(scenePass!==3&&st.truth&&(solved||revealed)){const t=now-liftStart,T1=500,T2=1900,T3=2400;
    if(t<0&&t>-8000)requestAnimationFrame(()=>draw());
    if(t>=0&&t<T3){requestAnimationFrame(()=>draw());
      const eo=x=>1-Math.pow(1-Math.min(1,Math.max(0,x)),3),ei=x=>Math.pow(Math.min(1,Math.max(0,x)),3);
      const gone=liftCut>=liftStart?Math.min(1,(now-liftCut)/180):0;if(gone>=1){liftStart=-1e9;return;}
      const k=(t<T1?eo(t/T1):t<T2?1:1-ei((t-T2)/(T3-T2)))*(1-gone);
      if(gone)liftSnap=null;
      if(!liftSnap||liftSnap.at!==liftStart)liftSnap={at:liftStart,A:st.truth.map(P)};
      const A=liftSnap.A,ca=A.reduce((m,p)=>[m[0]+p[0]/A.length,m[1]+p[1]/A.length],[0,0]);
      // the true shape, in the same scale as the drawing, turned to start where the drawn one starts
      const Q=st.truth,c3=mul(Q.reduce((m,p)=>add(m,p),[0,0,0]),1/Q.length),n3=norm(cross(sub(Q[1],Q[0]),sub(Q[2],Q[0]))),u=norm(sub(Q[0],c3)),v=cross(n3,u);
      let F=Q.map(p=>[dot(sub(p,c3),u)*sc,-dot(sub(p,c3),v)*sc]);
      const area=pp=>pp.reduce((m,p,i)=>{const q=pp[(i+1)%pp.length];return m+p[0]*q[1]-q[0]*p[1];},0);
      if(Math.sign(area(F))!==Math.sign(area(A.map(p=>[p[0]-ca[0],p[1]-ca[1]]))))F=F.map(p=>[p[0],-p[1]]);
      const a0=Math.atan2(A[0][1]-ca[1],A[0][0]-ca[0]),f0=Math.atan2(F[0][1],F[0][0]),r=a0-f0;
      F=F.map(p=>[p[0]*Math.cos(r)-p[1]*Math.sin(r),p[0]*Math.sin(r)+p[1]*Math.cos(r)]);
      const fx0=Math.min(...F.map(p=>p[0])),fx1=Math.max(...F.map(p=>p[0])),fy0=Math.min(...F.map(p=>p[1])),fy1=Math.max(...F.map(p=>p[1]));
      const fit=Math.min(1,W*0.7/(fx1-fx0),H*0.5/(fy1-fy0));
      const tc=[W/2,H*0.42];
      const B=F.map(p=>[tc[0]+p[0]*fit,tc[1]+p[1]*fit]);
      // lift 2 first rises keeping its drawn look, then lies flat; lift 1 turns straight to you
      const flat=k;
      const up=0;
      const cur=A.map((p,i)=>{const q=[p[0],p[1]+up];return [q[0]+(B[i][0]-q[0])*flat,q[1]+(B[i][1]-q[1])*flat];});
      ctx.save();
      ctx.globalAlpha=k;ctx.fillStyle=C.paper;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;
      ctx.shadowColor='rgba(0,0,0,.18)';ctx.shadowBlur=24*k;ctx.shadowOffsetY=10*k;
      ctx.beginPath();cur.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();
      ctx.fillStyle=C.paper;ctx.fill();ctx.shadowColor='transparent';ctx.fillStyle=C.sfill;ctx.fill();ctx.strokeStyle=C.section;ctx.lineWidth=2.6;ctx.lineJoin='round';ctx.stroke();
      // names of its vertices ride along
      const names=Q.map(q=>{const i=findPoint(st,q);return i>=0?fmt(st.points[i].name):'';});
      ctx.font='italic 600 15px "Times New Roman",Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=C.section;
      const cc=cur.reduce((m,p)=>[m[0]+p[0]/cur.length,m[1]+p[1]/cur.length],[0,0]);
      cur.forEach((p,i)=>{const dx=p[0]-cc[0],dy=p[1]-cc[1],d=Math.hypot(dx,dy)||1;ctx.fillText(names[i],p[0]+dx/d*15,p[1]+dy/d*15);});
      ctx.restore();}}};
  const poly=(pts,fill,stroke,lw)=>{ctx.beginPath();pts.forEach((p,i)=>{const q=P(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();}};
  const faceVis=S.faces.map(f=>{const n=rot(f.n);return n[0]*OB+n[1]*OB+n[2]>0;});
  const edgeVis=S.edges.map(e=>e.faces.some(fi=>faceVis[fi]));
  // Видимость точки внутри или на поверхности выпуклого тела (полупространства n·x ≤ d):
  // луч от точки к зрителю проходит сквозь тело — точка закрыта. Точка на видимой грани видна.
  const VD=[OB,OB,1];
  const covered=(hs,p)=>{const q=rot(p);let t0=1e-6,t1=Infinity;
    for(const h of hs){const n=rot(h.n),a=n[0]*VD[0]+n[1]*VD[1]+n[2]*VD[2],b=h.d-(n[0]*q[0]+n[1]*q[1]+n[2]*q[2]);
      if(Math.abs(a)<1e-12){if(b<-1e-7)return false;continue;}
      if(a>0)t1=Math.min(t1,b/a);else t0=Math.max(t0,b/a);if(t1-t0<=1e-4)return false;}
    return t1-t0>1e-4;};
  const solidHS=S.faces.map(f=>({n:f.n,d:f.d}));
  // a section side: solid where it is seen, dashed where the solid covers it (как невидимые рёбра)
  const secSeg=(a,b,seen,proj,lw)=>{const A=proj(a),B=proj(b);ctx.beginPath();ctx.moveTo(...A);ctx.lineTo(...B);
    if(seen){ctx.setLineDash([]);ctx.lineWidth=lw;ctx.stroke();}
    else{const ga=ctx.globalAlpha;ctx.setLineDash([6,5]);ctx.lineWidth=Math.max(1.4,lw*0.62);ctx.globalAlpha=ga*0.8;ctx.stroke();ctx.globalAlpha=ga;ctx.setLineDash([]);}};
  // a side split into runs by visibility (after the cut a piece may cover only part of a side)
  const secSide=(a,b,hs,proj,lw)=>{const N=24;let k0=0,v0=!covered(hs,add(a,mul(sub(b,a),0.5/N)));
    for(let k=1;k<=N;k++){const v=k<N?!covered(hs,add(a,mul(sub(b,a),(k+0.5)/N))):!v0;
      if(v!==v0||k===N){secSeg(add(a,mul(sub(b,a),k0/N)),add(a,mul(sub(b,a),k/N)),v0,proj,lw);k0=k;v0=v;}}};
  const sideSeen=(a,b)=>!covered(solidHS,mul(add(a,b),0.5));
  if(sbx&&scenePass!==3){sbProj=P;sbVis=faceVis;} // песочница тянет точки по тому, что видно на экране
  ctx.lineCap='round';
  // a soft shadow under the solid: it stands on something
  {const pv=Object.values(S.V).map(P),xs=pv.map(q=>q[0]),ys=pv.map(q=>q[1]);
   const x0=Math.min(...xs),x1=Math.max(...xs),yb=Math.max(...ys),rx=(x1-x0)*0.45,ry=Math.max(6,rx*0.12);
   const g=ctx.createRadialGradient((x0+x1)/2,yb+ry*0.9,0,(x0+x1)/2,yb+ry*0.9,rx);g.addColorStop(0,'rgba(0,0,0,.13)');g.addColorStop(1,'rgba(0,0,0,0)');
   ctx.save();ctx.translate((x0+x1)/2,yb+ry*0.9);ctx.scale(1,ry/rx);ctx.translate(-(x0+x1)/2,-(yb+ry*0.9));
   ctx.fillStyle=g;ctx.beginPath();ctx.arc((x0+x1)/2,yb+ry*0.9,rx,0,Math.PI*2);ctx.fill();ctx.restore();}
  // ---- the cut: the solid falls apart along the section, the cut face shows ----
  // the camera turns halfway towards the cut face for the time of the cut, then comes back
  {const t=performance.now()-cutStart;
   // «как в тетради» камера не поворачивается и при разрезе: чертёж остаётся тем же рисунком
   if(t>=CUT_GLOW&&t<CUT_GLOW+CUT_FADE+CUT_OUT+CUT_HOLD&&!cutView&&cutHand!==cutStart&&st.plane&&MOTION&&cfg.view!=='book'){
     cutView={y:tYaw,p:tPitch,m:morphT};
     let n=st.plane.n;const r=rot(n);if(r[0]*OB+r[1]*OB+r[2]<0)n=mul(n,-1);
     const yf=Math.atan2(-n[0],n[2]),z1=-Math.sin(yf)*n[0]+Math.cos(yf)*n[2],pf=Math.atan2(n[1],z1);
     const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),cy0=tYaw+YO,cp0=tPitch+PO;
     tYaw=cy0+0.3*wrap(yf-cy0)-YO;tPitch=Math.max(-1.3,Math.min(1.3,cp0+0.3*(pf-cp0)-PO));morphT=1;vYaw=vPitch=0;
     cutCam={t0:performance.now(),dur:CUT_FADE+CUT_OUT,y0:yaw,p0:pitch,m0:morph,y1:tYaw,p1:tPitch,m1:1};
   }else if(cutView&&(t<0||t>=CUT_GLOW+CUT_FADE+CUT_OUT+CUT_HOLD)){tYaw=cutView.y;tPitch=cutView.p;morphT=cutView.m;cutCam={t0:performance.now(),dur:CUT_IN+CUT_FADE,y0:yaw,p0:pitch,m0:morph,y1:tYaw,p1:tPitch,m1:morphT};cutView=null;}}
  {const nowc=performance.now(),ca=cutAmount(nowc);
   if(scenePass>=2&&st.truth&&st.truth.length>=3){
    const {n,d}=st.plane,EPSc=1e-7;
    // a slow float while it hangs in the air
    const tH=nowc-cutStart-CUT_GLOW-CUT_FADE-CUT_OUT,bob=tH>0&&tH<CUT_HOLD?0.04*Math.sin(Math.PI*tH/CUT_HOLD):0;
    const delta=rad*((lesson&&lesson.intro?1.2:0.75)*ca+bob);
    // the piece that goes: the one above the plane (towards the screen's top), as a lid comes off
    // which piece lifts is chosen once, when the cut starts: turning the solid later must not swap them
    if(cutUp.at!==cutStart){const nr=rot(n);cutUp={at:cutStart,v:-(nr[1]-OB*nr[2])>=0?1:-1};}
    const up=cutUp.v;
    // the camera steps back while the halves part, so both stay on screen
    const cen0=P(add(S.center,mul(n,up*delta/2))),ext0=Math.max(...Object.values(S.V).map(v=>{const q=P(v);return Math.max(Math.abs(q[0]-cen0[0]),Math.abs(q[1]-cen0[1]));})),kz=1-0.24*ca,scr0=P(S.center),P2=p=>{const q=P(p);return [scr0[0]+(q[0]-cen0[0])*kz,scr0[1]+(q[1]-cen0[1])*kz];};
    const poly=(pts,fill,stroke,lw)=>{ctx.beginPath();pts.forEach((p,i)=>{const q=P2(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();}};
    const clip=(pts,sg)=>{const out=[];for(let k=0;k<pts.length;k++){const a=pts[k],b=pts[(k+1)%pts.length],sa=sg*(dot(n,a)-d),sb=sg*(dot(n,b)-d);
      if(sa>=-EPSc)out.push(a);if((sa>EPSc&&sb<-EPSc)||(sa<-EPSc&&sb>EPSc))out.push(add(a,mul(sub(b,a),sa/(sa-sb))));}return out;};
    const Lt=[-0.45,0.62,0.64];
    const halves=[1,-1].map(sg=>{const off=mul(n,sg===up?sg*delta:0),mv=p=>add(p,off);
      const parts=S.faces.map(f=>({n:f.n,pts:clip(f.pts,sg).map(mv)})).filter(q=>q.pts.length>=3);
      parts.push({n:mul(n,-sg),pts:st.truth.map(mv),cap:true});
      const c=mv(S.center);return {parts,sg,z:rot(c)[2]};}).sort((a,b)=>a.z-b.z);
    halves.forEach(h=>{h.hs=h.parts.map(x=>({n:x.n,d:dot(x.n,x.pts[0])}));
      const sp=h.parts.flatMap(x=>x.pts).map(P2).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
      const lo=[],hi=[];for(const p of sp){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p);}
      for(const p of sp.slice().reverse()){while(hi.length>1&&cr(hi[hi.length-2],hi[hi.length-1],p)<=0)hi.pop();hi.push(p);}
      h.hull=lo.slice(0,-1).concat(hi.slice(0,-1));});
    const hullPath=hl=>hl.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));
    const capLines=[];
    // while lifted the pieces are solid: matte paper, shaded by the light, the cut face opaque red
    const solidK=Math.min(1,ca*1.6);
    const vis=nn=>{const r=rot(nn);return r[0]*OB+r[1]*OB+r[2]>0;};
    for(const h of halves){
      const order=h.parts.map(q=>({q,z:q.pts.reduce((a,p)=>a+rot(p)[2],0)/q.pts.length})).sort((a,b)=>a.z-b.z).map(o=>o.q);
      const other=halves.find(o=>o!==h);
      for(const q of order)if(!vis(q.n)){
        // the cut face turned away: seen only through the glass of its own piece, pale; its outline dashed
        if(q.cap){capLines.push({pts:q.pts,hs:h.hs});if(solidK<1){ctx.globalAlpha=0.7*(1-solidK);poly(q.pts,C.sfill);ctx.globalAlpha=1;}continue;}
        if(solidK<1){ctx.globalAlpha=0.05*(1-solidK);poly(q.pts,C.face);ctx.globalAlpha=1-solidK;ctx.setLineDash([5,5]);poly(q.pts,null,C.hidden,1.1);ctx.setLineDash([]);ctx.globalAlpha=1;}}
      for(const q of order)if(vis(q.n)){
        const r=rot(q.n),sh=Math.max(0,r[0]*Lt[0]+r[1]*Lt[1]+r[2]*Lt[2]);
        ctx.globalAlpha=solidK;poly(q.pts,C.paper);
        if(q.cap){
          // the cut face is bright only where the other piece does not cover it; under the other piece it is pale
          ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);hullPath(other.hull);ctx.closePath();ctx.clip('evenodd');
          ctx.globalAlpha=0.55+0.3*solidK;poly(q.pts,C.section);ctx.restore();
          ctx.save();ctx.beginPath();hullPath(other.hull);ctx.closePath();ctx.clip();ctx.globalAlpha=0.7;poly(q.pts,C.sfill);ctx.restore();
          ctx.globalAlpha=1;capLines.push({pts:q.pts,hs:other.hs,seen:true});}
        else{ctx.globalAlpha=0.1+0.25*(1-sh)+0.12*solidK;poly(q.pts,C.face);ctx.globalAlpha=1;poly(q.pts,null,C.ink,1.6);}
        ctx.globalAlpha=1;
      }
    }
    // outlines of the cut faces go last, over both pieces: solid where seen, dashed where a piece covers them
    ctx.strokeStyle=C.section;ctx.lineCap='round';
    for(const c of capLines.sort((a,b)=>(a.seen?1:0)-(b.seen?1:0))){const T=c.pts;
      for(let k=0;k<T.length;k++){const a=T[k],b=T[(k+1)%T.length];
        if(c.seen)secSide(a,b,c.hs,P2,2.6);else{ctx.globalAlpha=1-0.5*solidK;secSeg(a,b,false,P2,2.6);ctx.globalAlpha=1;}}}
    // the cut face shines a little at its highest
    if(ca>0.05){const top=halves.flatMap(h=>h.parts.filter(q=>q.cap&&vis(q.n)));
      for(const q of top){ctx.globalAlpha=0.18*ca;poly(q.pts,'#fff');ctx.globalAlpha=1;}}
    screenLines=[];screenPts=[];screenCands=[];cands=[];
    drawLift(performance.now());
    if(scenePass===2)draw();return;
   }}
  // glass faces: every face lit by its own angle to the light, far faces first. The back ones show
  // through faintly, the front ones lie over the hidden edges like tinted glass.
  const LIGHT=[-0.45,0.62,0.64];
  const faceOrder=S.faces.map((f,fi)=>({fi,z:f.pts.reduce((a,q)=>a+rot(q)[2],0)/f.pts.length})).sort((a,b)=>a.z-b.z);
  const shade=fi=>{const n=rot(S.faces[fi].n);return Math.max(0,n[0]*LIGHT[0]+n[1]*LIGHT[1]+n[2]*LIGHT[2]);};
  ctx.fillStyle=C.face;
  for(const {fi} of faceOrder)if(!faceVis[fi]){ctx.globalAlpha=0.035;poly(S.faces[fi].pts,C.face);}
  ctx.globalAlpha=1;
  ctx.setLineDash([5,5]);ctx.strokeStyle=C.hidden;ctx.lineWidth=1.2;
  S.edges.forEach((e,i)=>{if(!edgeVis[i])seg(S.V[e.a],S.V[e.b]);});
  ctx.setLineDash([]);
  for(const {fi} of faceOrder)if(faceVis[fi]){ctx.globalAlpha=0.05+0.26*(1-shade(fi));poly(S.faces[fi].pts,C.face);}
  ctx.globalAlpha=1;
  // in lessons that are not about the section itself (rotating, single lines) nothing is filled
  const secLesson=isSectionLesson();
  const showSec=sbx?true:lesson?!!lesson.secDone&&isSolved(st):(solved||revealed);
  const now=performance.now();let animating=false,pulsing=false;
  const wf=scenePass===3?-1:guideFace(),pl=MOTION?0.5+0.5*Math.sin(now/430):0.6;
  if(wf>=0){if(MOTION)pulsing=true;
    const F=S.faces[wf].pts;
    ctx.globalAlpha=0.10+0.06*pl;poly(F,C.accent);ctx.globalAlpha=1;}
  const inWF=ei=>S.edges[ei].faces.includes(wf);
  if(showSec&&!secShown){secShown=true;secBorn=now;if(secLesson&&MOTION&&!document.body.classList.contains('demo-mode')&&!(lesson&&(lesson.def.exam||lesson.def.justifyRun))){cutStart=now+DUR_SEC+250;liftStart=cutStart+CUT_END+1200;}}
  // the cut and the lift are planned ahead: keep the frames coming while they wait, or the drawing falls asleep until the next touch
  if(MOTION&&(now<cutStart+CUT_END+100||(now>cutStart&&now<liftStart+2600)))animating=true;
  if(!showSec)secShown=false;
  if(showSec){
    const e=MOTION?ease((now-secBorn)/DUR_SEC):1;if(e<1)animating=true;
    // a section is hatched at 45°, as on a technical drawing
    ctx.globalAlpha=e;poly(st.truth,C.sfill,null,0);ctx.globalAlpha=1;
    const gl=MOTION?cutGlow(now):0;
    if(gl>0){animating=true;ctx.globalAlpha=0.35*gl;poly(st.truth,C.section,null,0);ctx.globalAlpha=1;
      ctx.save();ctx.shadowColor=C.section;ctx.shadowBlur=18*gl;ctx.strokeStyle=C.section;
      st.truth.forEach((p,i)=>{const q=st.truth[(i+1)%st.truth.length],v=sideSeen(p,q);if(!v)ctx.shadowBlur=0;secSeg(p,q,v,P,2.6+2*gl);ctx.shadowBlur=18*gl;});ctx.restore();}
    // the outline is traced around the polygon
    const T=st.truth,n=T.length,lens=T.map((p,k)=>len(sub(T[(k+1)%n],p))),tot=lens.reduce((a,b)=>a+b,0);
    let left=tot*e;ctx.strokeStyle=C.section;
    for(let k=0;k<n&&left>0;k++){const f=Math.min(1,left/lens[k]),b=T[(k+1)%n];secSeg(T[k],add(T[k],mul(sub(b,T[k]),f)),sideSeen(T[k],b),P,2.6);left-=lens[k];}
  }
  screenLines=[];
  const ranges=st.lines.map(lineRange);
  const isSel=(t,i)=>sel&&sel.t===t&&sel.i===i;
  const HLx=wf>=0?expected.hl:hintHL;
  const isHint=(t,i)=>HLx&&(t==='l'?HLx.lines:HLx.points).includes(i);
  const isHover=(t,i)=>hover&&hover.t===t&&hover.i===i;
  st.lines.forEach((l,i)=>{
    const [tmin,tmax]=ranges[i];
    const emph=isHint('l',i)?C.accent:null,wide=(isHover('l',i)?1.4:0)+(emph?pl*1.2:0);
    const a=add(l.p,mul(l.d,tmin)),b=add(l.p,mul(l.d,tmax));
    if(l.kind==='edge'){
      const A=l.p,B=add(l.p,mul(l.d,l.L));
      ctx.setLineDash([6,4]);ctx.strokeStyle=emph||C.muted;ctx.lineWidth=1.5+wide;
      // a fresh extension grows out of the edge's end
      const ee=MOTION&&extBorn[l.edge]?ease((now-extBorn[l.edge])/(walk?420:DUR_LINE)):1;if(ee<1)animating=true;
      if(tmin<-EPS)seg(add(l.p,mul(l.d,tmin*ee)),A);
      if(tmax>l.L+EPS)seg(B,add(l.p,mul(l.d,l.L+(tmax-l.L)*ee)));
      ctx.setLineDash(edgeVis[l.edge]?[]:[6,5]);
      const own=wf>=0&&inWF(l.edge);
      ctx.strokeStyle=emph||(edgeVis[l.edge]?C.ink:C.hidden);ctx.lineWidth=(edgeVis[l.edge]?1.7:1.3)+wide+(emph?1.3:0)+(own?0.9:0);
      if(wf>=0&&!own&&!emph)ctx.globalAlpha=0.32;
      seg(A,B);ctx.setLineDash([]);ctx.globalAlpha=1;
    }else{
      ctx.strokeStyle=emph||(l.kind==='given'?C.given:C.line);ctx.lineWidth=1.4+wide+(emph?1:0)+(l.kind==='given'?0.4:0);
      if(l.kind==='par')ctx.setLineDash([10,4,2,4]);
      // a new line is drawn outward from its first point, like a pencil stroke
      const e=MOTION&&l.born?ease((now-l.born)/(walk?420:DUR_LINE)):1;
      if(e<1){animating=true;const span=Math.max(-tmin,tmax);seg(add(l.p,mul(l.d,Math.max(tmin,-span*e))),add(l.p,mul(l.d,Math.min(tmax,span*e))));}
      else seg(a,b);
      ctx.setLineDash([]);
    }
    screenLines.push({i,a:P(a),b:P(b)});
  });
  st.lines.forEach((l,i)=>{if(l.kind==='par'){const q=screenLines[i].b;drawLabel(l.name,q[0]-14,q[1]-10,C.line,C.paper);}});
  {const cx=lesson&&!lesson.pending&&curStep(),dx=cx&&cx.draw;
   if(dx){const pos=p=>typeof p==='string'?st.solid.V[p]:p;
     for(const t of dx.tris||[]){ctx.beginPath();t.map(p=>P(pos(p))).forEach((q,i)=>i?ctx.lineTo(...q):ctx.moveTo(...q));ctx.closePath();
       ctx.globalAlpha=0.5;ctx.fillStyle=C.sfill;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle=C.section;ctx.lineWidth=1.8;ctx.stroke();}
     ctx.strokeStyle=C.accent;ctx.lineWidth=2.6;for(const [a,b] of dx.segs||[])seg(pos(a),pos(b));
     for(const q of dx.pts||[]){const s=P(q.p);ctx.fillStyle=C.built;ctx.beginPath();ctx.arc(s[0],s[1],4.5,0,7);ctx.fill();drawLabel(q.name,s[0]+11,s[1]-11,C.built,C.paper);}}}
  if(!showSec&&secLesson){
    const ti=st.truth.map(t=>findPoint(st,t)),n=ti.length;
    ctx.strokeStyle=C.section;ctx.lineWidth=3.2;
    for(let k=0;k<n;k++){const a=ti[k],b=ti[(k+1)%n];if(a>=0&&b>=0&&findLine(st,st.points[a].p,st.points[b].p)>=0){const A=st.points[a].p,B=st.points[b].p;secSeg(A,B,sideSeen(A,B),P,3.2);}}
  }
  // optional helper: circles on every real crossing of drawn lines (tap one to make it a point)
  screenCands=[];cands=[];
  if(cfg.autoPts&&helpersOn()&&!solved){
    for(let i=0;i<st.lines.length;i++)for(let j=i+1;j<st.lines.length;j++){
      const li=st.lines[i],lj=st.lines[j];if(li.kind==='edge'&&lj.kind==='edge')continue;
      const r=lineInter(li,lj);if(r.type!=='point')continue;
      const ti=dot(sub(r.p,li.p),li.d),tj=dot(sub(r.p,lj.p),lj.d);
      if(ti<ranges[i][0]-EPS||ti>ranges[i][1]+EPS||tj<ranges[j][0]-EPS||tj>ranges[j][1]+EPS)continue;
      if(findPoint(st,r.p)>=0||cands.some(c=>len(sub(c.p,r.p))<1e-5))continue;
      cands.push({a:i,b:j,p:r.p});
    }
    cands.forEach((c,k)=>{
      const q=P(c.p);screenCands.push({k,x:q[0],y:q[1]});
      const hov=hover&&hover.t==='c'&&hover.k===k;
      ctx.beginPath();ctx.arc(q[0],q[1],hov?8:6,0,Math.PI*2);ctx.fillStyle=C.paper;ctx.fill();
      ctx.strokeStyle=hov?C.accent:C.muted;ctx.lineWidth=hov?2.4:1.7;ctx.stroke();
    });
  }
  // a neutral ring under the mouse at any visual crossing, real or not: the student decides
  if(hoverCross){ctx.beginPath();ctx.arc(hoverCross.x,hoverCross.y,8,0,Math.PI*2);ctx.strokeStyle=C.accent;ctx.lineWidth=2;ctx.stroke();}
  const cen=P(S.center);
  screenPts=[];
  const truthIdx=new Set(showSec?st.truth.map(t=>findPoint(st,t)).filter(i=>i>=0):[]);
  st.points.forEach((q,i)=>{
    const hid=givensHidden()&&q.kind==='given';
    const s=P(q.p);screenPts.push({i,x:s[0],y:s[1],hid});
    if(hid)return;
    let col=q.kind==='vertex'?C.ink:q.kind==='given'?C.given:C.built;
    if(truthIdx.has(i)&&!(sbx&&q.kind==='given'))col=C.section;
    // песочница: у точек, которые можно тянуть, — мягкий ободок
    if(sbx&&q.kind==='given'&&!isSel('p',i)){ctx.beginPath();ctx.arc(s[0],s[1],11,0,Math.PI*2);ctx.globalAlpha=0.22;ctx.fillStyle=C.given;ctx.fill();ctx.globalAlpha=1;}
    // a new point pops in with a short overshoot and a fading ring
    const pe=MOTION&&q.born?Math.min(1,(now-q.born)/DUR_PT):1;if(pe<1)animating=true;
    const pop=pe<1?.6+.4*(1-Math.pow(1-pe,3)):1;
    if(wf>=0&&q.kind==='vertex'&&!inFacePlane(S.faces[wf],q.p))ctx.globalAlpha=0.35;
    ctx.beginPath();ctx.arc(s[0],s[1],((q.kind==='vertex'?2.8:5)+(isHover('p',i)?1.6:0))*pop,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();
    ctx.globalAlpha=1;
    if(isSel('p',i)){ctx.beginPath();ctx.arc(s[0],s[1],14,0,Math.PI*2);ctx.globalAlpha=0.28;ctx.fillStyle=C.accent;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle=C.accent;ctx.lineWidth=3;ctx.stroke();}
    else if(isHint('p',i)){if(MOTION)pulsing=true;ctx.beginPath();ctx.arc(s[0],s[1],10+5*pl,0,Math.PI*2);ctx.strokeStyle=C.accent;ctx.lineWidth=2.4;ctx.globalAlpha=0.45+0.55*(1-pl);ctx.stroke();ctx.globalAlpha=1;}
  });
  if(wf>=0&&expected.type==='cross'){
    const r=lineInter(st.lines[expected.args[0]],st.lines[expected.args[1]]);
    if(r.type==='point'){const s=P(r.p);ctx.beginPath();ctx.arc(s[0],s[1],9+6*pl,0,Math.PI*2);ctx.setLineDash([4,4]);ctx.strokeStyle=C.accent;ctx.lineWidth=2;ctx.globalAlpha=0.4+0.6*(1-pl);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;}}
  // a mistake: the attempted line shows grey and dashed for a moment and fades (red belongs to the section only);
  // a right step needs nothing extra — the new line draws itself, the new point settles
  if(fx&&scenePass!==3&&fx.k==='err'&&fx.seg){const t=now-fx.at;
    if(t<400){animating=true;const al=t<100?1-Math.pow(1-t/100,3):1-Math.pow((t-100)/300,3);
      const a=P(fx.seg[0]),b=P(fx.seg[1]);ctx.save();ctx.globalAlpha=Math.max(0,al);ctx.strokeStyle=C.muted;ctx.lineWidth=2;ctx.lineCap='round';ctx.setLineDash([6,5]);
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();ctx.restore();}}
  if(revealed)st.truth.forEach(t=>{if(findPoint(st,t)<0){const s=P(t);ctx.beginPath();ctx.arc(s[0],s[1],5,0,Math.PI*2);ctx.fillStyle=C.section;ctx.fill();}});
  // labels: given and built points first, each tries several spots around its dot and takes the first free one
  const placed=[],rank={given:0,built:1,vertex:2};
  const order=st.points.map((q,i)=>i).sort((a,b)=>rank[st.points[a].kind]-rank[st.points[b].kind]);
  const OFFS=[0,0.7,-0.7,1.4,-1.4,2.1,-2.1,Math.PI];
  // A label keeps the spot it had while that spot stays free (hysteresis), and when it has to
  // move it glides there over a few frames instead of jumping — so labels stay calm while turning.
  let labMoving=false;
  const free=(i,lx,ly,k)=>!placed.some(b=>Math.abs(b.x-lx)<25*k&&Math.abs(b.y-ly)<18*k)&&!screenPts.some(p=>p.i!==i&&!p.hid&&Math.hypot(p.x-lx,p.y-ly)<10*k);
  for(const i of order){
    const q=st.points[i],s=screenPts[i];
    if(s.hid)continue;
    const base=Math.atan2(s.y-cen[1],s.x-cen[0]);
    const prev=labels[i];
    let pick=null;
    // the previous spot is kept unless it is clearly taken (looser test than for a new spot)
    if(prev&&free(i,s.x+Math.cos(base+prev.o)*prev.r,s.y+Math.sin(base+prev.o)*prev.r,0.9))pick={o:prev.o,r:prev.r};
    for(const r of [16,24,32])for(const o of OFFS){
      if(pick)break;
      if(free(i,s.x+Math.cos(base+o)*r,s.y+Math.sin(base+o)*r,1))pick={o,r};
    }
    if(!pick)pick=prev?{o:prev.o,r:prev.r}:{o:0,r:16};
    const tx=Math.cos(base+pick.o)*pick.r,ty=Math.sin(base+pick.o)*pick.r;
    const L=labels[i]=labels[i]||{dx:tx,dy:ty};
    L.o=pick.o;L.r=pick.r;
    if(Math.hypot(tx-L.dx,ty-L.dy)>6){L.dx+=(tx-L.dx)*damp(0.3);L.dy+=(ty-L.dy)*damp(0.3);labMoving=true;}else{L.dx=tx;L.dy=ty;}
    const pos={x:s.x+L.dx,y:s.y+L.dy};
    placed.push(pos);
    const col=q.kind==='vertex'?C.ink:q.kind==='given'?C.given:C.built;
    drawLabel(q.name,pos.x,pos.y,truthIdx.has(i)&&!(sbx&&q.kind==='given')?C.section:col,C.paper);
  }
  drawLift(now); // drawn last, over the labels too: nothing but the section while it faces you
  if(labMoving||animating||motionOn)draw();
  else if(pulsing&&!pulseTimer)pulseTimer=setTimeout(()=>{pulseTimer=0;draw();},25); // мягкое мигание подсказки: 30 кадров в секунду хватает, телефон не греется
  if(mouse&&(hoverCross||(hover&&hover.t==='l'))){
    let txt;
    if(hoverCross)txt=`${lname(st.lines[hoverCross.pair[0]])} и ${lname(st.lines[hoverCross.pair[1]])} — нажми, чтобы отметить пересечение`;
    else{const l=st.lines[hover.i];txt=sel?`${l.kind==='edge'?'ребро':'прямая'} ${lname(l)} — проведём параллельную`
      :l.kind==='edge'?`ребро ${lname(l)} — нажми, чтобы ${st.ext.includes(l.edge)?'убрать продолжение':'продлить'}`:`прямая ${lname(l)}`;}
    ctx.font='500 13px "IBM Plex Sans", system-ui, sans-serif';
    const w=ctx.measureText(txt).width;
    let x=mouse.x+14,y=mouse.y-14;if(x+w+12>W)x=W-w-12;if(y<20)y=mouse.y+28;
    ctx.fillStyle=C.paper;ctx.strokeStyle=C.muted;ctx.lineWidth=1;
    ctx.beginPath();ctx.roundRect?ctx.roundRect(x-6,y-15,w+12,22,6):ctx.rect(x-6,y-15,w+12,22);ctx.fill();ctx.stroke();
    ctx.fillStyle=C.ink;ctx.fillText(txt,x,y);
  }
}
const guideOn=()=>!!(st&&expected&&!solved&&!lesson&&!walk&&mode==='guide'&&expected.type!=='done');
// what the hint (already lit on the drawing) asks to tap next
function guideWant(){const a=expected;if(!a)return [];const P=i=>({t:'p',i}),L=i=>({t:'l',i}),on=i=>sel&&sel.t==='p'&&sel.i===i;
  if(a.type==='line')return on(a.args[0])?[P(a.args[1])]:on(a.args[1])?[P(a.args[0])]:sel?[]:[P(a.args[0]),P(a.args[1])];
  if(a.type==='par')return on(a.args[0])?[L(a.args[1])]:sel?[]:[P(a.args[0])];
  if(a.type==='ext')return sel?[]:[L(a.args[0])];
  return [];}
function hitTest(x,y,touch){
  let best=null,bd=Infinity;
  const rp=touch?24:12,rl=touch?13:7;
  for(const p of screenPts){if(p.hid)continue;const d=Math.hypot(p.x-x,p.y-y);if(d<rp&&d<bd){bd=d;best={t:'p',i:p.i};}}
  // «по шагам», finger: the lit point or line wins when the tap is nearly as close to it (10 px)
  if(touch&&guideOn())for(const g of guideWant()){
    if(g.t==='p'){const p=screenPts[g.i],d=Math.hypot(p.x-x,p.y-y);if(d<rp+10&&d<=(best?bd:Infinity)+10)return {...g,g:1};}
    else{const s=screenLines.find(q=>q.i===g.i);if(!s)continue;const [ax,ay]=s.a,vx=s.b[0]-ax,vy=s.b[1]-ay,L2=vx*vx+vy*vy||1,u=Math.max(0,Math.min(1,((x-ax)*vx+(y-ay)*vy)/L2)),d=Math.hypot(ax+vx*u-x,ay+vy*u-y);
      if(d<rl+5&&(!best||d+10<bd||d<6))return {...g,g:1};}
  }
  if(best)return best;
  for(const c of screenCands){const d=Math.hypot(c.x-x,c.y-y);if(d<rp&&d<bd){bd=d;best={t:'c',k:c.k};}}
  if(best)return best;
  for(const s of screenLines){
    const [ax,ay]=s.a,[bx,by]=s.b,vx=bx-ax,vy=by-ay,L2=vx*vx+vy*vy||1;
    const t=Math.max(0,Math.min(1,((x-ax)*vx+(y-ay)*vy)/L2));
    const d=Math.hypot(ax+vx*t-x,ay+vy*t-y);
    if(d<rl&&d<bd){bd=d;best={t:'l',i:s.i};}
  }
  return best;
}

// ---------- pointer: drag rotates, tap builds, pinch zooms ----------
let down=null,pinch=null;const ptrs=new Map();
const ptrDist=()=>{const [a,b]=[...ptrs.values()];return Math.hypot(a.x-b.x,a.y-b.y)||1;};
function setZoom(z){zoom=Math.max(0.4,Math.min(3.5,z));if(zoom<=1.001)panX=panY=0;draw();}
// zoom so that the screen spot (cx,cy) stays where it is
function zoomAt(z,cx,cy){const z1=Math.max(0.4,Math.min(3.5,z)),k=z1/zoom;panX=cx-panO[0]-(cx-panO[0]-panX)*k;panY=cy-panO[1]-(cy-panO[1]-panY)*k;setZoom(z1);}
cv.addEventListener('pointerdown',e=>{
  // первый палец: прошлые касания, которые система оборвала без «отпустил», забываем — иначе это примется за щипок
  if(e.isPrimary){ptrs.clear();pinch=null;down=null;}
  cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.offsetX,y:e.offsetY});
  if(ptrs.size===2){const [a,b]=[...ptrs.values()];pinch={d0:ptrDist(),z0:zoom,c:[(a.x+b.x)/2,(a.y+b.y)/2]};down=null;vYaw=vPitch=0;return;}
  // a touch on a spinning solid only stops it
  const spinning=Math.abs(vYaw)+Math.abs(vPitch)>2.4e-4||Math.abs(tYaw-yaw)+Math.abs(tPitch-pitch)>0.02;
  down={x:e.offsetX,y:e.offsetY,yaw:tYaw,pitch:tPitch,moved:false,touch:e.pointerType!=='mouse',stop:spinning};vYaw=vPitch=0;lastMv=[];
});
cv.addEventListener('pointermove',e=>{
  if(ptrs.has(e.pointerId))ptrs.set(e.pointerId,{x:e.offsetX,y:e.offsetY});
  if(pinch&&ptrs.size===2){const [a,b]=[...ptrs.values()],c=[(a.x+b.x)/2,(a.y+b.y)/2];
    panX+=c[0]-pinch.c[0];panY+=c[1]-pinch.c[1];pinch.c=c; // two fingers move the drawing
    zoomAt(pinch.z0*ptrDist()/pinch.d0,c[0],c[1]);return;}
  mouse={x:e.offsetX,y:e.offsetY};
  if(down){
    // a finger shakes a little on every tap: up to 12 px it is still a tap; the turn starts from there, without a jump
    if(!down.moved&&Math.hypot(e.offsetX-down.x,e.offsetY-down.y)>(down.touch?12:5)){down.moved=true;down.x=e.offsetX;down.y=e.offsetY;tYaw=down.yaw=yaw;tPitch=down.pitch=pitch;takeOver();} // крутим с того положения, которое видно
    const dx=e.offsetX-down.x,dy=e.offsetY-down.y;
    // «как в тетради» фигура стоит на месте, как рисунок в учебнике; крутить можно только там, где урок просит «покрути»
    if(down.moved&&cfg.view==='book'&&!(lesson&&curStep()&&curStep().type==='rotate'))return;
    if(down.moved){
      const k=0.006*cfg.sens,ny=down.yaw+dx*k,np=Math.max(-1.3,Math.min(1.3,down.pitch+(cfg.invY?-1:1)*dy*k));
      const now=performance.now();
      // помним последние 100 мс пути: по ним считается докрутка, один дрогнувший отсчёт её не портит
      lastMv=(lastMv||[]).filter(m=>now-m.t<100);lastMv.push({t:now,y:ny,p:np});
      tYaw=ny;tPitch=np;morphT=1;cv.style.cursor='grabbing';draw();
    }
    return;
  }
  const h=hitTest(e.offsetX,e.offsetY,false);
  const hc=(!h||h.t==='l')&&e.pointerType==='mouse'?crossingAt(e.offsetX,e.offsetY,11):null;
  const same=(a,b)=>a===b||(!!a&&!!b&&a.t===b.t&&a.i===b.i);
  const sameX=(a,b)=>a===b||(!!a&&!!b&&a.pair[0]===b.pair[0]&&a.pair[1]===b.pair[1]);
  const changed=!same(h,hover)||!sameX(hc,hoverCross);
  hover=h;hoverCross=hc;cv.classList.toggle('pick',!!(h||hc));
  if(changed||(h&&h.t==='l'))draw();
});
cv.addEventListener('pointerup',e=>{
  ptrs.delete(e.pointerId);
  if(pinch){if(ptrs.size<2)pinch=null;down=null;return;}
  if(!down)return;cv.style.cursor='';
  if(!down.moved&&!down.stop)onTap(hitTest(down.x,down.y,down.touch),down.x,down.y,down.touch); // where the finger landed
  else if(Math.abs(tYaw-down.yaw)+Math.abs(tPitch-down.pitch)>0.5)lessonCheck('rotate');
  if(down.moved){flick();draw();}
  down=null;
});
// скорость в момент, когда палец отпустил; если перед этим он постоял — фигура остаётся на месте
function flick(){
  const a=(lastMv||[])[0],b=(lastMv||[])[(lastMv||[]).length-1],lim=v=>Math.max(-V_MAX,Math.min(V_MAX,v));vYaw=vPitch=0;
  if(!a||a===b||performance.now()-b.t>60||b.t-a.t<12)return;
  vYaw=lim((b.y-a.y)/(b.t-a.t));vPitch=lim((b.p-a.p)/(b.t-a.t));
}
const dropTouch=e=>{if(!ptrs.has(e.pointerId))return;ptrs.delete(e.pointerId);down=null;vYaw=vPitch=0;if(ptrs.size<2)pinch=null;draw();};
cv.addEventListener('pointercancel',dropTouch);cv.addEventListener('lostpointercapture',dropTouch);
cv.addEventListener('pointerleave',()=>{mouse=null;if(hover||hoverCross){hover=null;hoverCross=null;draw();}});
cv.addEventListener('wheel',e=>{e.preventDefault();zoomAt(zoom*Math.exp(-e.deltaY*0.0015),e.offsetX,e.offsetY);},{passive:false});
// some phone browsers still scroll the page under a canvas with touch-action:none, so block it explicitly
// (only on the canvas itself, so the zoom buttons on top of it still get taps)
['touchstart','touchmove'].forEach(t=>cv.addEventListener(t,e=>{if(e.cancelable)e.preventDefault();},{passive:false}));

// ---------- controls ----------
$('btn-zin').onclick=()=>setZoom(zoom*1.25);
$('btn-zout').onclick=()=>setZoom(zoom/1.25);
$('btn-view').onclick=()=>{panX=panY=0;tYaw=VIEW0.yaw;tPitch=VIEW0.pitch;vYaw=vPitch=0;morphT=restMorph();zoom=1;draw();};
$('btn-undo').onclick=doUndo;
// the hint is shown in the goal bar, right where the student is already looking
$('btn-hint').onclick=()=>{
  if(hwNo('hints'))return;
  const s=curStep();stepHelp=true;bankHelp=true;if(hwRun)hwNote('hint');
  if(s&&s.type!=='solve'&&s.type!=='demo'){setFeedback('hint',s.hint||'');hintHL=resolveHL(s.hl);return renderAll();}
  if(!expected){setFeedback('hint','Стандартного шага не нашлось. Попробуй вспомогательную прямую или посмотри ответ.');hintHL=null;}
  else{setFeedback('hint',expected.why);hintHL=expected.hl;}
  renderAll();
};
const moreMenu=$('more-menu');
const closeMore=()=>{moreMenu.hidden=true;$('btn-more').setAttribute('aria-expanded','false');};
$('btn-more').onclick=e=>{e.stopPropagation();moreMenu.hidden=!moreMenu.hidden;$('btn-more').setAttribute('aria-expanded',!moreMenu.hidden);};
document.addEventListener('click',e=>{if(!moreMenu.hidden&&!moreMenu.contains(e.target)&&e.target!==$('btn-more'))closeMore();});
$('btn-step').onclick=()=>{
  closeMore();if(hwNo('auto')||lesson&&lesson.pending)return;stepHelp=true;bankHelp=true;if(hwRun)hwNote('auto');
  const s=curStep();
  if(s&&s.type==='choice'){setFeedback('hint','Здесь нужно выбрать ответ. Подумай над вопросом ещё раз.');return renderAll();}
  if(s&&(s.type==='theory'||s.type==='look'))return lessonCheck('continue');
  // «найди вершину / ребро», «покрути»: показать ответ на чертеже, дать на него посмотреть и идти дальше
  if(s&&(s.type==='vertex'||s.type==='edge'||s.type==='rotate')){
    const tok=lesson,at=lesson.step;
    if(s.type==='rotate'){tYaw+=0.7;vYaw=vPitch=0;setFeedback('hint','Вот так: фигуру можно крутить пальцем.');}
    else{hintHL=s.type==='vertex'?{points:[ptIdx(s.name)].filter(i=>i>=0),lines:[]}:resolveHL({edges:[s.name]});
      setFeedback('hint',s.type==='vertex'?`Вот вершина ${fmt(s.name)} — она обведена кружком.`:`Вот ребро ${fmt(s.name)} — оно подсвечено.`);}
    renderAll();draw();
    setTimeout(()=>{if(lesson===tok&&lesson.step===at)lessonCheck(s.type,s.type==='edge'?[s.name]:s.name);},1300);
    return;
  }
  if(s&&s.type==='skew'){const c=crossingAt(0,0,Infinity,true);if(c){hintHL={points:[],lines:c.pair};setFeedback('hint','Вот такое место: рёбра подсвечены.');renderAll();const tok=lesson,at=lesson.step;setTimeout(()=>{if(lesson===tok&&lesson.step===at)tapCrossing(c);},1300);return;}}
  // «попробуй соединить K и M»: сделать эту попытку за ученика, чтобы он увидел ответ тренажёра
  if(s&&s.type==='reject'&&s.hl&&s.hl.points&&s.hl.points.length===2){
    const a=ptIdx(s.hl.points[0]),b=ptIdx(s.hl.points[1]);
    if(a>=0&&b>=0){sel=null;return tryLine(a,b);}
  }
  if(s&&s.type!=='solve'&&s.type!=='demo'){
    const f=lessonDoStep(s);
    if(!f){$('btn-hint').click();return;}
    build(f,true);return;
  }
  if(!expected){$('btn-hint').click();return;}
  const a=expected;
  if(build(()=>runAction(st,a),true)&&!solved){setFeedback('ok','Сделано за тебя. '+narrate(a.why));renderAll();}
};
$('btn-reset').onclick=()=>{closeMore();if(lesson&&lesson.def.exam){loadTask(st.given);setFeedback('','Чертёж очищен, задача та же.');return renderAll();}if(lesson)return lesson.drill?(lesson.drill.daily?startDaily():drillNext()):lesson.placement?startPlacement():lesson.review?startReview():startLesson(lesson.i,false);loadTask(st.given);setFeedback('','Чертёж очищен, задача та же.');renderPanel();};
$('btn-answer').onclick=()=>{closeMore();if(hwNo('answer'))return;revealed=true;if(!solved){bankSolved();if(!lesson)redoAfter(false);if(hwRun)hwSolvedNow();}solved=true;expected=null;setFeedback('','');renderAll();};
$('btn-next').onclick=()=>{
  if(hwRun&&!lesson){hwNextTask();if(document.activeElement)document.activeElement.blur();return;}
  if(lesson){if(lesson.i<0)return goLearn();const n=nextAfter(lesson.i);if(n>=0)startLesson(n);else goCourse(lesson.i);}
  else if(ownTask){ownTask=null;customSolid=null;location.hash='solve';}
  else if(redoRun&&dueRedo().length)startRedo();
  else newTask();
  if(document.activeElement)document.activeElement.blur();
};
$('btn-exit').onclick=()=>{closeMore();if(hwRun&&!lesson){location.hash='hw='+hwRun.code;return;}if(lesson&&lesson.drill&&!lesson.drill.daily)return goTasks();goLearn();};
$('btn-x').onclick=()=>{closeMore();if(lesson&&lesson.intro){const f=lesson.onDone;lesson=null;document.body.classList.remove('try-mode');f&&f();return;}if(lesson&&lesson.i>=0)return goCourse(lesson.i);if(lesson&&lesson.drill&&!lesson.drill.daily)return goTasks();goLearn();};
$('btn-cut').onclick=()=>{cutStart=performance.now();liftStart=MOTION?cutStart+CUT_END+1200:-1e9;draw();};
$('btn-home').onclick=()=>{closeMore();goLearn();};
$('btn-photo-q').onclick=()=>{closeMore();location.hash='solve';};
$('btn-demo').onclick=()=>{
  const x=curStep();if(!x||x.type!=='demo'||!expected)return;
  const a=expected;
  if(build(()=>runAction(st,a),true)&&curStep()===x){setFeedback('hint',a.why);renderAll();}
};
// ---------- numeric answers (task 14: area of a section) ----------
// accepts 4,5√3 · 9√3/2 · 7.79 · 3*sqrt(2) · 18^(1/2)
function parseAnswer(raw){
  // значки и слова, которыми пишут то же самое: ½, 60º, 5⋅√3, 5х√3, «3 корня из 2»
  let e=String(raw).trim().toLowerCase().replace(/[−–—]/g,'-').replace(/[½¼¾]/g,c=>' '+{'½':'1/2','¼':'1/4','¾':'3/4'}[c]).replace(/[º˚]/g,'°').replace(/[⋅•∙×·]/g,'*')
    .replace(/кор(?:ень|ня|ней|ни)(\s*из)?\s*/g,'√').replace(/([\d)])\s*[хx]\s*(?=[√\d(])/g,'$1*').trim();
  // «x = 57», «AB = 13», «√34 ≈ 5,83»: берём первую часть, которая читается как число
  if(/[=≈]/.test(e)){for(const q of e.split(/[=≈]/)){const v=parseAnswer(q);if(!isNaN(v))return v;}return NaN;}
  // «12 см», «12 кв. см», «45°»: единицы не мешают
  e=e.replace(/[\s.,;]+$/,'').replace(/\s*((кв\.?|куб\.?|квадратн[а-я]*|кубическ[а-я]*)?\s*(см|дм|мм|км|м|сантиметр[а-я]*|метр[а-я]*)\s*(\^?[23]|[²³]|кв|куб)?|°|град[а-яё]*\.?|ед\.?|клет[а-я]*)$/,'').trim().replace(/,/g,'.');
  // «33 1/2» — смешанная дробь, а не 331/2
  e=e.replace(/(^|[^\d.\/*])(\d+)\s+(\d+)\s*\/\s*(\d+)/g,(m,p,a,n,d)=>+n<+d?`${p}(${a}+${n}/${d})`:m);
  if(/\d\s+\d/.test(e)&&!/^-?\d{1,3}(\s\d{3})+$/.test(e))return NaN;
  e=e.replace(/\s+/g,'').replace(/:/g,'/');
  if(!e||!/^(?:[0-9.+\-*/()√^]|sqrt)+$/.test(e))return NaN;
  e=e.replace(/sqrt/g,'√').replace(/√\(/g,'Math.sqrt(').replace(/√([0-9.]+)/g,'Math.sqrt($1)');
  e=e.replace(/([0-9.)])(Math)/g,'$1*$2').replace(/\)\(/g,')*(').replace(/\^/g,'**');
  try{const v=Function('"use strict";return ('+e+')')();return typeof v==='number'&&isFinite(v)?v:NaN;}catch(err){return NaN;}
}
// exact values the steps can ask about; the model cube has edge 2, a lesson states its own edge length

// целый ответ и десятичная дробь до трёх знаков — только точно (129 вместо 130 — ошибка, как на экзамене);
// корни и длинные дроби можно округлить до сотых. Обыкновенную дробь (raw) сравниваем точно: 1/20 — не 1/19
function sameAnswer(v,want,raw){
  const w=Math.round(want*1e3)/1e3;
  if(Math.abs(want-w)<1e-9||/^\s*-?\d+\s*[\/:]\s*\d+\s*$/.test(raw||''))return Math.abs(v-want)<1e-6;
  return Math.abs(v-want)<=(Math.abs(want)<0.5?0.0051:Math.max(0.0101,0.0005*Math.abs(want)));
}
// отношение: дробь и «3 : 2» — точно, десятичная запись — верно округлённая и не грубее 1 %
function sameRatio(v,want,raw){
  const t=String(raw).trim().replace(',','.'),m=t.match(/^\d+\.(\d+)$/);
  if(!m)return Math.abs(v-want)<1e-6;
  return Math.abs(v-want)<=0.5*10**-m[1].length+1e-9&&Math.abs(v-want)<=0.011*want;
}
const numText=v=>String(Math.abs(v*1e4-Math.round(v*1e4))<1e-6?Math.round(v*1e4)/1e4:Math.round(v*1e3)/1e3).replace('.',',').replace('-','−');
// в 7 классе корней ещё нет
const hasRoots=x=>!/^7/.test((LEVELS[lesson.def.level]||{}).grade||'')&&x.help==null;
function checkNumber(raw){
  const x=curStep();if(!x||x.type!=='number')return;
  const want=x.value!=null?x.value:sectionValue(st,x);
  // № 19: номера верных утверждений можно писать в любом порядке, с пробелами и запятыми
  const digits=q=>String(q).replace(/\D/g,''),sorted=q=>[...digits(q)].sort().join('');
  const v=x.anyOrder?(digits(raw)?+digits(raw):NaN):parseAnswer(raw);
  if(isNaN(v)){
    const pi=/π|(^|\d|\s)(пи|pi)\s*$/i.test(raw)&&/π/.test(x.cond||x.label||'');
    setFeedback('err',pi?'Ответ нужен без π: только число.':'Не получилось прочитать ответ. '+(x.anyOrder?'Напиши номера подряд, например 13.':x.ratio?'Пиши отношение, например 3 : 2 или 3/2.':hasRoots(x)?'Пиши, например: 4,5√3, 9√3/2 или 7,79.':'Пиши только число, например 12 или 4,5.'));
    return renderAll();
  }
  if(!drillPay())return;
  const right=x.anyOrder?sorted(raw)===sorted(want):x.ratio||x.ask==='ratio'?sameRatio(v,want,raw):sameAnswer(v,want,raw);
  if(lesson.def.exam){lesson.examAnswer=v;return advanceStep(right);}
  if(right){lessonCheck('number');return;}
  // верно, но округлено слишком грубо (5,8 вместо √34): попытку не тратим
  if(!x.anyOrder&&v&&Math.abs(want*1e3-Math.round(want*1e3))>1e-6&&/^\s*-?\d+([.,]\d)?\s*$/.test(raw)&&[0,1].some(k=>Math.abs(v-Math.round(want*10**k)/10**k)<1e-9)){
    setFeedback('hint','Близко. Запиши точный ответ — дробью или с корнем — или округли до сотых.');renderAll();return showCond();
  }
  stepHelp=true;(lesson.tried=lesson.tried||[]).push(v);
  if(lesson.tried.length>=3&&hasSolution())return numSolution(true);
  const left=hasSolution()?3-lesson.tried.length:0,H=numHints(x),k=lesson.hintN||0;
  // открытая подсказка остаётся на экране
  const tip=k<H.length?(k?'Открой следующую подсказку.':'Нажми «Подсказка» — покажу, с чего начать.'):hasSolution()?'Проверь вычисления или посмотри решение.':k?'Проверь вычисления.':x.hint||'Проверь вычисления.';
  setFeedback('err',`${numText(v)} — не подходит. ${tip}${left===1?' Осталась одна попытка.':''}${k&&H[k-1]?` Подсказка была такая: ${H[k-1]}`:''}`);renderAll();showCond();
}
const trigTable=()=>`<table><tr><th></th><th>30°</th><th>45°</th><th>60°</th></tr>${[['sin','1/2','√2/2','√3/2'],['cos','√3/2','√2/2','1/2'],['tg','√3/3','1','√3']].map(r=>'<tr><th>'+r[0]+'</th>'+r.slice(1).map(c=>'<td>'+mt(c)+'</td>').join('')+'</tr>').join('')}</table>`;
// подсказки числовой задачи по ступеням: свои у задачи (hints), иначе — первые строки её решения, без ответа
const hasSolution=()=>{const n=lesson&&lesson.def.steps[lesson.step+1];return !!(n&&n.type==='theory'&&n.title==='Решение');};
function numHints(x){
  if(x.hints&&x.hints.length)return x.hints;
  if(hasSolution()){
    // «… = 94»: сам ответ из строки решения убираем
    const own=t=>Math.abs(parseAnswer(t.replace(/\([^()0-9]*\)|см|°|≈.*$/g,''))-x.value)<=1e-3*Math.max(1,Math.abs(x.value));
    const t=lesson.def.steps[lesson.step+1].text.map(l=>l.replace(/^[•!] /,'').replace(/\s*=\s*([^=;:]+?)(?=\s*=|[;:]|[.,](?:\s|$)|\s*$)/g,(m,v)=>own(v)?'':m));
    return t.slice(0,Math.min(2,Math.max(1,t.length-1))).filter(l=>l.length>8);
  }
  return x.hint?[x.hint]:[];
}
function numHint(){
  const x=curStep();if(!x||x.type!=='number')return;
  const H=numHints(x),k=lesson.hintN||0;if(k>=H.length||!drillPay())return;
  stepHelp=true;lesson.hintN=k+1;
  setFeedback('hint',(H.length>1?`Подсказка ${k+1} из ${H.length}. `:'')+H[k]);renderAll();showCond();
}
function numSolution(tried){
  const x=curStep();if(!x||x.type!=='number'||!drillPay())return;
  const want=x.value!=null?x.value:sectionValue(st,x);
  stepHelp=true;lesson.gaveUp=true;advanceStep(true);
  setFeedback('warn',`${tried?'Не сошлось три раза — разберём решение. ':''}Правильный ответ: ${numText(want)}.`);renderAll();
}
// прошлый слайд теории этого урока — чтобы подсмотреть правило, не начиная урок заново; в тестах и на экзамене нельзя
let slideOf=null;
function theoryBefore(k){
  if(!lesson||lesson.finished||lesson.placement||lesson.review||lesson.def.quiz||lesson.def.exam||lesson.def.noRule)return -1;
  for(let i=k-1;i>=0;i--){const t=lesson.def.steps[i];if(t&&t.type==='theory'&&t.title!=='Решение')return i;}
  return -1;
}
// слайд с задачей заканчивается над полем ответа: условие можно прокрутить, и ничего его не закрывает
function fitSlide(){
  const el=$('slide'),ch=$('goal-choices');
  el.style.top='0px';el.style.bottom='';
  if(el.hidden||ch.hidden||!el.classList.contains('slide-task')||!el.offsetParent)return;
  const p=el.offsetParent.getBoundingClientRect(),c=ch.getBoundingClientRect();
  if(!c.height)return;
  // на телефоне поле внизу, на широком экране — сверху
  if(c.top-p.top<p.height/3)el.style.top=Math.max(0,c.bottom-p.top)+'px';
  else el.style.bottom=Math.max(0,p.bottom-c.top)+'px';
}
// с открытой клавиатурой места мало: показываем условие, а не верх рисунка
function showCond(){
  const el=$('slide'),t=$('slide-text');if(el.hidden||!el.classList.contains('slide-task')||el.scrollHeight<=el.clientHeight+8)return;
  el.scrollTop+=t.getBoundingClientRect().top-el.getBoundingClientRect().top-10;
}
addEventListener('resize',()=>{if(lesson&&!$('slide').hidden){fitSlide();if(document.activeElement&&document.activeElement.id==='num-in')showCond();}});
function peekTheory(){const k=theoryBefore(lesson.peek!=null?lesson.peek:lesson.step);if(k<0)return;lesson.peek=k;renderAll();}
// theory slide: covers the drawing below the goal bar
// имя из PICS или готовый SVG (планиметрия рисует каждую задачу со своими числами)
const art=p=>!p?'':p[0]==='<'?p:PICS[p]||'';
function renderSlide(x){
  const el=$('slide');
  if(!x){el.hidden=true;slideOf=null;return;}
  const prev=theoryBefore(lesson&&lesson.peek!=null?lesson.peek:lesson?lesson.step:0),peek=!!(lesson&&lesson.peek!=null);
  $('slide-back').hidden=prev<0||['number','choice','tap'].includes(x.type);
  $('slide-next').firstChild.textContent=peek?'Вернуться':'Дальше';
  // на слайде «Решение» сразу видно, засчитан ли ответ
  {const r=$('slide-res'),show=x.type==='theory'&&x.title==='Решение'&&!peek&&!!fb.text&&(fb.kind==='ok'||fb.kind==='warn');r.hidden=!show;r.className='slide-res '+(fb.kind||'');r.innerHTML=show?mt(fb.text):'';}
  // тот же слайд (неверный ответ, подсказка): рисунок не стирается и не рисуется заново
  if(slideOf===x&&!el.hidden)return;
  slideOf=x;el.hidden=false;
  el.style.top='0px';
  $('slide-kicker').textContent=lesson&&lesson.drill?$('goal-step').textContent:`${$('goal-step').textContent} · ${x.type==='number'?'задача':x.type==='choice'?'вопрос':x.type==='tap'?'задание':'теория'}`;
  const tapStep=x.type==='tap'?x:null,task=x.type==='number'||x.type==='choice'||!!tapStep;
  el.classList.toggle('slide-task',task);$('slide-next').hidden=task;
  if(task)x=tapStep?{title:'Нажми на рисунок',pic:x.pic,text:[x.text]}:x.type==='choice'?{title:'Вопрос',pic:x.pic,text:[x.text]}:{title:x.head||'Задача',pic:x.pic,text:[x.cond]};
  $('slide-title').textContent=x.title;
  // the figures themselves are live: on «what a cube / prism / pyramid is» the solid turns under the finger
  const ls=lesson&&LESSONS[lesson.i],live=!task&&ls&&SOLIDS[ls.solid]&&(x.pic==='cube'||(!x.pic&&ls.level===0));
  $('slide-pic').classList.toggle('is-live',!!live);
  if(live){$('slide-pic').innerHTML='<p class="slide-pic-hint">Можно крутить</p>';SOLIDLOOK.spin($('slide-pic'),x.pic==='cube'?'cube':ls.solid,0,{labels:true,pad:26});}
  else $('slide-pic').innerHTML=art(x.pic);
  $('slide-pic').hidden=!(live||art(x.pic));
  if(tapStep)bindTaps(tapStep);
  $('slide-text').innerHTML=x.text.map(t=>t.startsWith('• ')?`<p class="slide-li">${mt(t.slice(2))}</p>`:t.startsWith('! ')?`<p class="slide-rule">${mt(t.slice(2))}</p>`:`<p>${mt(t)}</p>`).join('');
  el.scrollTop=0;
}
// «нажми на рисунок» (планиметрия): места с data-tap; верное зеленеет и остаётся, неверное мигает красным
const tapMark=(id,c)=>$('slide-pic').querySelectorAll('[data-line],[data-tap]').forEach(e=>{if((e.dataset.line||e.dataset.tap)===id)e.classList.add(c);});
function tapOk(id){if(!lesson.tapped.includes(id))lesson.tapped.push(id);tapMark(id,'tap-ok');}
function tapDone(){const x=curStep();lesson.answered={ok:true};setFeedback('ok',('Верно! '+(x.ok||'')).trim());renderAll();}
function bindTaps(x){
  (lesson.tapped||[]).forEach(id=>tapMark(id,'tap-ok'));
  $('slide-pic').querySelectorAll('[data-tap]').forEach(e=>e.addEventListener('click',()=>{
    if(!lesson||curStep()!==x||lesson.answered||lesson.peek!=null)return;
    const id=e.dataset.tap;if(lesson.tapped.includes(id))return;
    if(x.right.includes(id)){tapOk(id);if(lesson.tapped.length>=x.right.length)return tapDone();setFeedback('','');return renderAll();}
    stepHelp=true;(lesson.tried=lesson.tried||[]).push(id);
    tapMark(id,'tap-bad');setTimeout(()=>$('slide-pic').querySelectorAll('.tap-bad').forEach(q=>q.classList.remove('tap-bad')),700);
    setFeedback('err',(x.why&&x.why[id]||x.no||'Это не то место.')+' Попробуй ещё раз.');renderAll();
  }));
}
$('slide-next').onclick=()=>{if(lesson&&lesson.peek!=null){lesson.peek=null;return renderAll();}lessonCheck('continue');};
$('slide-back').onclick=peekTheory;
$('btn-continue').onclick=()=>{if(lesson&&lesson.answered)return advanceStep(true);lessonCheck('continue');};
$('btn-skip').onclick=()=>{if(lesson&&(lesson.placement||lesson.def.exam)&&!lesson.finished)advanceStep(false);};
$('btn-cond').onclick=()=>{const c=$('cond');c.hidden=!c.hidden;$('btn-cond').setAttribute('aria-expanded',!c.hidden);};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{if(hwNo('mode'))return;mode=b.dataset.mode;store.set('sech-mode',mode);if(hwRun)hwNote('mode');setFeedback('',mode==='guide'?'Режим по шагам: на каждом шаге — одна подсказка-цель.':'Свободный режим: строй как хочешь, проверка автоматическая.');renderAll();});
const menu=$('menu');
$('btn-menu').onclick=e=>{e.stopPropagation();menu.hidden=!menu.hidden;$('btn-menu').setAttribute('aria-expanded',!menu.hidden);};
document.addEventListener('click',e=>{if(!menu.hidden&&!menu.contains(e.target)&&e.target!==$('btn-menu')){menu.hidden=true;$('btn-menu').setAttribute('aria-expanded','false');}});
// the figures in the menu: a small drawing of each one above its name, so the choice is seen, not read
document.querySelectorAll('.menu [data-solid]').forEach(b=>{const k=b.dataset.solid;
  const pic=k==='any'?'<svg viewBox="0 0 44 44" width="30" height="30" aria-hidden="true"><path d="M11 15h7l10 14h6M11 29h7l10-14h6M31 11l4 4-4 4M31 25l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    :(typeof SOLIDLOOK!=='undefined'&&SOLIDS[k]?SOLIDLOOK.svg(k,0,30):'');
  b.insertAdjacentHTML('afterbegin',`<span class="chip-pic">${pic}</span>`);});
document.querySelectorAll('[data-solid]').forEach(b=>b.onclick=()=>{bankSolid=b.dataset.solid;store.set('sech-bsolid',bankSolid);if(bankSolid!=='any'){solidKey=bankSolid;store.set('sech-solid',solidKey);}
  newTask();renderStages();});
// ступени: номер, приём, сколько решено; ступени без задач для этой фигуры — серые
function renderStages(){
  const box=$('stage-list');if(!box)return;
  // advice: the first stage that still has fewer than 10 solved tasks
  const adv=STAGES.findIndex((g,k)=>g&&(()=>{const c=bankCount(bankSolid,k);return c.all&&c.done<10;})());
  box.innerHTML=STAGES.map((g,k)=>{if(!g)return '';const c=bankCount(bankSolid,k),cur=k===stage&&!presetKey;
    return `<button class="stage${k===adv?' is-adv':''}" data-stage="${k}" aria-pressed="${cur}"${c.all?'':' disabled'}><b>${k}</b><span><span class="stage-t">${g.t}${k===adv?' <em class="stage-adv">советую</em>':''}</span><span class="stage-d">${c.all?`${g.d} Приём из темы ${g.th+1} «${esc(LEVELS[g.th].title)}».`:'У этой фигуры таких задач нет — выбери другую фигуру выше.'}</span></span><small>${c.all?`<b>${c.done}</b> из ${c.all}`:''}</small></button>`;}).join('');
}
$('stage-list').onclick=e=>{const b=e.target.closest('[data-stage]');if(!b||b.disabled)return;stage=+b.dataset.stage;store.set('sech-stage',stage);newTask();menu.hidden=true;$('btn-menu').setAttribute('aria-expanded','false');};
document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{loadPreset(b.dataset.preset);menu.hidden=true;});
$('btn-new').onclick=()=>{newTask();menu.hidden=true;};
// ---------- settings ----------
const setPanel=$('settings');
function renderSettings(){
  $('set-autopts').checked=cfg.autoPts;$('set-autoext').checked=cfg.autoExt;$('set-invy').checked=cfg.invY;$('set-big').checked=cfg.bigLabels;$('set-grid').checked=cfg.grid;
  $('set-sens').value=cfg.sens;$('set-sens-val').textContent=cfg.sens<0.8?'медленно':cfg.sens>1.25?'быстро':'обычно';
  document.querySelectorAll('[data-theme-opt]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.themeOpt===cfg.theme));
  document.querySelectorAll('[data-view-opt]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.viewOpt===cfg.view));
  $('set-reset-confirm').hidden=true;
}
addEventListener('hashchange',()=>{if(!setPanel.hidden){setPanel.hidden=true;$('btn-settings').setAttribute('aria-expanded','false');}}); // «назад» закрывает настройки
$('btn-settings').onclick=e=>{e.stopPropagation();renderSettings();setPanel.hidden=!setPanel.hidden;setPanel.scrollTop=0;$('btn-settings').setAttribute('aria-expanded',!setPanel.hidden);};
document.addEventListener('click',e=>{if(!setPanel.hidden&&!setPanel.contains(e.target)&&!$('btn-settings').contains(e.target)){setPanel.hidden=true;$('btn-settings').setAttribute('aria-expanded','false');}});
$('set-close').onclick=()=>{setPanel.hidden=true;};
const bindCheck=(id,key)=>$(id).onchange=e=>{cfg[key]=e.target.checked;saveCfg();renderAll();};
// iPhone has no vibration API (the «switch» click works only up to iOS 26.4): no setting that does nothing
if(!navigator.vibrate)$('set-haptic').closest('.set-row').hidden=true;
$('set-sound').checked=soundOn();$('set-sound').onchange=e=>{store.set('sech-sound',e.target.checked?'1':'0');if(e.target.checked)sfx('tick');};
$('set-haptic').checked=store.get('sech-haptic','1')==='1';$('set-haptic').onchange=e=>{store.set('sech-haptic',e.target.checked?'1':'0');if(e.target.checked)haptic('ok');};
bindCheck('set-autopts','autoPts');bindCheck('set-autoext','autoExt');bindCheck('set-invy','invY');bindCheck('set-big','bigLabels');
$('set-grid').onchange=e=>{cfg.grid=e.target.checked;saveCfg();applyGrid();};
$('set-sens').oninput=e=>{cfg.sens=+e.target.value;saveCfg();renderSettings();};
document.querySelectorAll('[data-theme-opt]').forEach(b=>b.onclick=()=>{cfg.theme=b.dataset.themeOpt;saveCfg();applyTheme();renderSettings();});
// вид фигуры меняется сразу: фигура плавно поворачивается к новому виду, рамка подстраивается
document.querySelectorAll('[data-view-opt]').forEach(b=>b.onclick=()=>{cfg.view=b.dataset.viewOpt;saveCfg();Object.assign(VIEW0,restMorph()&&st?bestView(st.solid):{yaw:0,pitch:0});tYaw=VIEW0.yaw;tPitch=VIEW0.pitch;vYaw=vPitch=0;morphT=restMorph();renderSettings();draw();});
$('set-reset').onclick=()=>{$('set-reset-confirm').hidden=false;};
$('set-reset-no').onclick=()=>{$('set-reset-confirm').hidden=true;};
$('set-reset-yes').onclick=()=>{
  progByTitle={};for(const k of ['sech-prog2','sech-progress','sech-test-done','sech-solved','sech-tour-done','sech-visited','sech-days','sech-badges','sech-daily-done','sech-own-done','sech-drill','sech-pos'])try{localStorage.removeItem(k);}catch(e){}
  prog={};solvedCount=0;days={};badges={};setPanel.hidden=true;goLearn();
};

// ---------- onboarding cards (shown on the first visit, reopened by «Как управлять») ----------
const SVGL=(x,y,t,c)=>`<text x="${x}" y="${y}" font-family="PT Serif, Georgia, serif" font-style="italic" font-weight="700" font-size="16" fill="${c||'var(--ink)'}">${t}</text>`;
const TOUR=[
  {title:'Крути фигуру',text:'Проведи пальцем или мышью по чертежу, и фигура повернётся. Масштаб: два пальца, колесо мыши или кнопки «+» и «−».',
   svg:`<svg viewBox="0 0 240 150"><g class="t-cube" fill="none" stroke="var(--ink)" stroke-width="2"><path d="M85 55h60v60H85z"/><path d="M85 55l20-16h60l-20 16M145 55l20-16v60l-20 16"/></g><g class="t-hand"><circle cx="120" cy="134" r="8" fill="var(--accent)" opacity=".9"/><path d="M100 134h-12M140 134h12" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/></g></svg>`},
  {title:'Две точки — прямая',text:'Нажми на одну точку, потом на другую: через них пройдёт прямая. Сторона сечения идёт только по грани, а вспомогательную прямую можно провести через любые две точки. А если нажать точку, а потом прямую, получится параллельная.',
   svg:`<svg viewBox="0 0 240 150"><path class="t-draw" d="M60 105L180 45" stroke="var(--line)" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="60" cy="105" r="6" fill="var(--given)"/><circle cx="180" cy="45" r="6" fill="var(--given)"/><circle class="t-tap" cx="60" cy="105" r="12" fill="none" stroke="var(--accent)" stroke-width="2.5"/><circle class="t-tap d2" cx="180" cy="45" r="12" fill="none" stroke="var(--accent)" stroke-width="2.5"/>${SVGL(40,125,'K','var(--given)')}${SVGL(190,40,'L','var(--given)')}</svg>`},
  {title:'Нажми на ребро — оно продлится',text:'Так строят следы: продолжение ребра выходит за фигуру пунктиром. Нажмёшь ещё раз, и продолжение уберётся.',
   svg:`<svg viewBox="0 0 240 150"><path class="t-fade" d="M130 80L215 59" stroke="var(--muted)" stroke-width="2" stroke-dasharray="6 5" fill="none"/><path d="M45 101L130 80" stroke="var(--ink)" stroke-width="2.5"/><circle cx="45" cy="101" r="3.5" fill="var(--ink)"/><circle cx="130" cy="80" r="3.5" fill="var(--ink)"/><circle class="t-tap" cx="88" cy="90" r="12" fill="none" stroke="var(--accent)" stroke-width="2.5"/>${SVGL(28,122,'A')}${SVGL(124,104,'B')}</svg>`},
  {title:'Пересечение — новая точка',text:'Нажми туда, где две линии пересекаются, и там появится точка. Если линии лежат в разных плоскостях и только кажутся пересекающимися, тренажёр объяснит, почему точки нет.',
   svg:`<svg viewBox="0 0 240 150"><path d="M40 120L205 27" stroke="var(--line)" stroke-width="2.5" fill="none"/><path d="M70 40L105 59" stroke="var(--ink)" stroke-width="2.5"/><path d="M105 59L200 110" stroke="var(--muted)" stroke-width="2" stroke-dasharray="6 5" fill="none"/><circle class="t-tap" cx="127" cy="71" r="12" fill="none" stroke="var(--accent)" stroke-width="2.5"/><circle class="t-pop" cx="127" cy="71" r="6" fill="var(--built)"/>${SVGL(136,64,'X','var(--built)')}</svg>`},
  {title:'Шаг за шагом',text:'Над чертежом всегда написано, что сделать сейчас. Застрял — «Подсказка», ошибся — «Отменить». Когда найдёшь все вершины, сечение закрасится.',
   svg:`<svg viewBox="0 0 240 150" font-family="IBM Plex Sans, system-ui, sans-serif"><rect x="20" y="22" width="200" height="106" rx="12" fill="var(--panel)" stroke="var(--border)"/><text x="34" y="44" font-size="10" fill="var(--muted)">Шаг 2 из 6</text><text x="34" y="62" font-size="13" font-weight="600" fill="var(--ink)">Продли ребро из плоскости</text><text x="34" y="78" font-size="13" font-weight="600" fill="var(--ink)">прямой сечения</text><rect x="34" y="94" width="80" height="24" rx="7" fill="none" stroke="var(--hint)" stroke-width="2"/><text x="47" y="110" font-size="11" fill="var(--ink)">Подсказка</text><rect x="122" y="94" width="78" height="24" rx="7" fill="none" stroke="var(--border)"/><text x="137" y="110" font-size="11" fill="var(--ink)">Отменить</text><circle class="t-tap" cx="74" cy="106" r="14" fill="none" stroke="var(--accent)" stroke-width="2.5"/></svg>`}
];
let tourStep=-1,tourRaf=0;
const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function showTour(i){
  tourStep=i;const t=TOUR[i];
  $('tour').hidden=false;
  $('tour-pic').innerHTML=t.svg;
  $('tour-count').textContent=`${i+1} из ${TOUR.length}`;
  $('tour-title').textContent=t.title;$('tour-text').textContent=t.text;
  $('tour-dots').innerHTML=TOUR.map((_,k)=>`<i class="${k===i?'on':''}"></i>`).join('');
  $('tour-next').textContent=i===TOUR.length-1?'Начать':'Далее';
  // on the first card the real drawing slowly turns behind it
  cancelAnimationFrame(tourRaf);
  if(i===0&&!reduceMotion){const spin=()=>{morph=morphT=1;tYaw+=0.005;yaw=tYaw;drawNow();tourRaf=requestAnimationFrame(spin);};tourRaf=requestAnimationFrame(spin);}
}
function closeTour(){
  cancelAnimationFrame(tourRaf);$('tour').hidden=true;tourStep=-1;store.set('sech-tour-done','1');
  setView0();draw();
}
$('tour-next').onclick=()=>tourStep<TOUR.length-1?showTour(tourStep+1):closeTour();
$('tour-skip').onclick=closeTour;
$('btn-tour').onclick=()=>{showTour(0);$('tour').closest('.sheet').scrollIntoView({block:'start',behavior:reduceMotion?'auto':'smooth'});};
document.addEventListener('keydown',e=>{
  if(tourStep<0)return;
  if(e.key==='Escape')closeTour();
  if(e.key==='ArrowRight'||e.key==='Enter'){e.preventDefault();$('tour-next').click();}
},true);
document.addEventListener('keydown',e=>{
  if(e.target.closest&&e.target.closest('input,select,textarea'))return;
  if(walk&&!$('view-train').hidden){if(e.key==='ArrowRight'){e.preventDefault();$('btn-wnext').click();}if(e.key==='ArrowLeft'){e.preventDefault();$('btn-wprev').click();}return;}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();doUndo();return;}
  if(e.key==='Escape'){sel=null;menu.hidden=true;closeMore();renderAll();}
  if(e.key==='h'||e.key==='р')$('btn-hint').click();
  if(e.key==='+'||e.key==='=')setZoom(zoom*1.25);
  if(e.key==='-')setZoom(zoom/1.25);
  if(e.key==='0')$('btn-view').click();
});

// ---------- lessons ----------
const SECTION_STEPS=['solve','sides','demo'];
const curStep=()=>lesson&&!lesson.finished?lesson.def.steps[lesson.step]:null;
const isSectionLesson=()=>!lesson||!!lesson.intro||lesson.def.steps.some(x=>SECTION_STEPS.includes(x.type));
// given points are hidden while a step is about the figure itself
const givensHidden=()=>{const x=curStep();return !!(lesson&&lesson.def.hideGivens&&(!x||['rotate','vertex','edge','choice','skew','theory','look','number'].includes(x.type)));};
const ptIdx=n=>st.points.findIndex(q=>q.name===n);
const edgeIdx=n=>st.lines.findIndex(l=>l.kind==='edge'&&(()=>{const e=st.solid.edges[l.edge];return e.a+e.b===n||e.b+e.a===n;})());
const edgeName=li=>{const e=st.solid.edges[st.lines[li].edge];return [e.a+e.b,e.b+e.a];};
const lineOf=spec=>typeof spec==='string'?st.lines[edgeIdx(spec)]:{p:st.points[ptIdx(spec[0])].p,d:norm(sub(st.points[ptIdx(spec[1])].p,st.points[ptIdx(spec[0])].p))};
const lineIdxOf=spec=>typeof spec==='string'?edgeIdx(spec):findLine(st,st.points[ptIdx(spec[0])].p,st.points[ptIdx(spec[1])].p);
function resolveHL(h){
  if(!h)return null;
  return {points:(h.points||[]).map(ptIdx).filter(i=>i>=0),lines:(h.edges||[]).map(edgeIdx).filter(i=>i>=0)};
}
function sideMissing(){
  const n=st.truth.length;
  for(let k=0;k<n;k++){
    const a=findPoint(st,st.truth[k]),b=findPoint(st,st.truth[(k+1)%n]);
    if(a<0||b<0)return [a,b];
    if(findLine(st,st.points[a].p,st.points[b].p)<0)return [a,b];
  }
  return null;
}
function stepDone(x,ev,data){
  switch(x.type){
    case 'rotate':return ev==='rotate';
    case 'vertex':return ev==='vertex'&&data===x.name;
    case 'edge':return ev==='edge'&&data.includes(x.name);
    case 'choice':return ev==='choice'&&data===x.correct;
    case 'theory':case 'look':return ev==='continue';
    case 'number':return ev==='number';
    case 'tap':return ev==='tap';
    case 'par':{const P=st.points[ptIdx(x.through)].p;return findLine(st,P,add(P,lineOf(x.to).d))>=0;}
    case 'reject':return ev==='reject';
    case 'skew':return ev==='skew';
    case 'line':return findLine(st,st.points[ptIdx(x.pts[0])].p,st.points[ptIdx(x.pts[1])].p)>=0;
    case 'ext':return st.ext.includes(st.lines[edgeIdx(x.edge)].edge);
    case 'cross':{const r=lineInter(lineOf(x.a),lineOf(x.b));return r.type==='point'&&findPoint(st,r.p)>=0;}
    case 'sides':return !sideMissing();
    case 'solve':case 'demo':return isSolved(st);
  }
  return false;
}
// the action "do it for me" performs for a scripted step
function lessonDoStep(x){
  if(x.type==='line')return ()=>addLine(st,ptIdx(x.pts[0]),ptIdx(x.pts[1]));
  if(x.type==='ext')return ()=>extendEdge(st,edgeIdx(x.edge));
  if(x.type==='par'){const j=lineIdxOf(x.to);return j<0?null:()=>addPar(st,ptIdx(x.through),j);}
  if(x.type==='cross'){const i=lineIdxOf(x.a),j=lineIdxOf(x.b);return i<0||j<0?null:()=>addCross(st,i,j);}
  if(x.type==='sides'){const m=sideMissing();return m&&m[0]>=0&&m[1]>=0?()=>addLine(st,m[0],m[1]):null;}
  return null;
}
// a step with given/gen starts a new task
// any valid task on a solid: its points stay hidden, the solid is only a drawing for a computed task
function plainGiven(key){
  const S=SOLIDS[key],E=S.edges.length;
  for(let i=0;i<E;i++)for(let j=i+1;j<E;j++)for(let k=j+1;k<E;k++){const g=[i,j,k].map((e,n)=>({edge:e,t:[1,2],name:'KLM'[n]}));if(newState(S,g))return g;}
  return [];
}
// ответ для бланка ЕГЭ: целое число или конечная десятичная дробь
const shortNum=g=>!!g&&(g.value==null||Math.abs(g.value*1e3-Math.round(g.value*1e3))<1e-6);
function enterStep(){
  const x=curStep();stepHelp=false;
  if(!x)return;
  lesson.tried=[];lesson.hintN=0;lesson.peek=null;lesson.tapped=[];
  if(x.given||x.gen){
    let solid=x.solid||lesson.def.solid,given;
    if(x.gen){const t=makeSkillTask(x.gen);if(t){solid=t.solid;given=t.given;}}
    if(!given)given=(x.given||lesson.def.given).map(g=>givenOf(SOLIDS[solid],g));
    solidKey=solid;loadTask(given);lesson.secDone=false;
  }
  // «обоснуй построение» (js/justify.js): вопросы о каждой прямой и точке, которые сейчас на чертеже
  if(x.type==='justify'){
    const qs=typeof JUSTIFY!=='undefined'&&st&&isSolved(st)?JUSTIFY.steps(st):[];
    lesson.def.steps.splice(lesson.step,1,...qs);
    if(!qs.length)return lesson.step>=lesson.def.steps.length?finishLesson():enterStep();
    hintHL=resolveHL(lesson.def.steps[lesson.step].hl);recompute();return;
  }
  // a computed task (js/calc.js): new numbers every time, the worked solution follows as a slide
  if(x.calc&&typeof CALC!=='undefined'){
    const names=[].concat(x.calc);let g=x.made||null;
    for(let t=0;t<(x.short?40:5)&&!g;t++){g=CALC.make(names[Math.floor(Math.random()*names.length)],Math.random,x.kinds);if(x.short&&!shortNum(g))g=null;}
    if(g&&g.options){lesson.def.steps[lesson.step]=mixOptions({...x,...g,type:'choice',calc:undefined});hintHL=null;recompute();renderAll();return;}
    if(g){
      const model=g.model||lesson.def.solid;
      if(model!==solidKey){solidKey=model;loadTask(plainGiven(model));}
      lesson.def.steps[lesson.step]={...x,type:'number',calc:undefined,cond:g.q,label:g.pic?'Ответ':g.q,text:x.text||'Реши задачу',value:g.value,draw:g.draw,pic:g.pic,
        hints:g.hints,calcTask:true,ok:'Верно! Сверь своё решение с разобранным.'};
      lesson.def.steps.splice(lesson.step+1,0,{type:'theory',title:'Решение',pic:g.pic,text:g.sol});
      hintHL=null;recompute();return;
    }
  }
  // a generated question («что дальше», «найди ошибку»…) becomes an ordinary choice built from this task
  if(typeof DRILLS!=='undefined'&&DRILLS[x.type]){
    let d=null;
    for(let t=0;t<12&&!d;t++){
      d=DRILLS[x.type](st,Math.random,x);
      if(!d&&x.gen){const g=makeSkillTask(x.gen);if(g){solidKey=g.solid;loadTask(g.given);}}
      else if(!d)break;
    }
    lesson.def.steps[lesson.step]=d?{...x,...d,type:'choice',drill:x.type,given:undefined,gen:undefined}:{...x,type:'solve',text:'Построй сечение',given:undefined,gen:undefined};
    recompute();renderAll();return;
  }
  if(x.type==='choice'&&!x.mixed)lesson.def.steps[lesson.step]=mixOptions(x);
  hintHL=(x.type==='choice'||x.type==='look')?resolveHL(x.hl):null;
  recompute();
}
// варианты каждый раз в новом порядке: в данных верный почти всегда первый. «Да» и «Нет», ряд чисел остаются на местах
function mixOptions(x){
  const o=x.options;
  // ряд чисел — по возрастанию: место верного ответа не подсказывает
  if(o&&o.every(v=>/^[\d,]+°?$/.test(String(v.t)))){const num=v=>parseFloat(String(v.t).replace(',','.')),p=o.map((_,i)=>i).sort((a,b)=>num(o[a])-num(o[b]));return {...x,mixed:true,options:p.map(i=>o[i]),correct:p.indexOf(x.correct)};}
if(!o||o.length<2||o.some(v=>/^(да|нет)([ ,.—]|$)/i.test(String(v.t))))return {...x,mixed:true};
  const p=o.map((_,i)=>i);for(let i=p.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[p[i],p[j]]=[p[j],p[i]];}
  return {...x,mixed:true,options:p.map(i=>o[i]),correct:p.indexOf(x.correct)};
}
function lessonCheck(ev,data){
  const x=curStep();
  if(!x||lesson.pending||!stepDone(x,ev,data))return false;
  advanceStep(true);
  return true;
}
function advanceStep(passed){
  const x=curStep();
  if(lesson.drill&&x.type!=='theory')drillDone(passed&&!lesson.gaveUp);
  if(lesson.placement)lesson.results.push({level:x.level,ok:passed&&!stepHelp});
  if(lesson.def.exam||lesson.def.justifyRun)lesson.results.push({type:x.type,ok:passed&&!stepHelp,x});
  if(lesson.def.quiz)lesson.results.push({level:x.level,ok:!!(lesson.answered&&lesson.answered.ok)});
  lesson.answered=null;
  if(lesson.review&&x.reviewOf!=null){scheduleReview(x.reviewOf,passed&&!stepHelp);lesson.results.push(passed&&!stepHelp);}
  if(SECTION_STEPS.includes(x.type)&&passed)lesson.secDone=true;
  hintHL=null;sel=null;
  setFeedback(passed?'ok':'',!passed?'Пропущено.':lesson.placement?'Ответ принят.':(x.ok||'Верно!'));
  if(['choice','look','theory','tap'].includes(x.type)&&!lesson.placement)setFeedback('','');
  lesson.step++;
  if(lesson.step>=lesson.def.steps.length)return finishLesson();
  const next=lesson.def.steps[lesson.step];savePos();
  // after a finished section, give a moment to look at it before the next task replaces it
  if((next.given||next.gen)&&lesson.secDone){
    const tok=lesson;lesson.pending=true;renderAll();
    setTimeout(()=>{if(lesson===tok&&lesson.def.steps[lesson.step]===next){lesson.pending=false;enterStep();renderAll();}},1200);
  }else{enterStep();renderAll();
    // the next step may already be done: lines drawn out of order (MK before LM). Count it, or the lesson waits for a line that is already there
    const nx=curStep(),tok=lesson;
    if(nx&&['line','par','ext','cross','sides','solve','demo'].includes(nx.type)&&stepDone(nx,'',null))
      setTimeout(()=>{if(lesson===tok&&curStep()===nx&&!lesson.finished)advanceStep(true);},MOTION?650:0);}
}
function finishLesson(){
  if(lesson.drill)return drillNext();
  lesson.finished=true;solved=true;expected=null;sfx('chord');
  if(lesson.def.exam)return finishExam();
  if(lesson.def.justifyRun)return finishJustify();
  // the try-out of the welcome: a short celebration, then the story goes on
  if(lesson.intro){window.SECH_GOAL&&SECH_GOAL('trial_done');const tok=lesson;lesson.secDone=true;recompute();renderAll();haptic('done');
    setTimeout(()=>{if(lesson!==tok)return;showCard({stamp:'Получилось',count:'Твоё первое сечение',title:'Это треугольник KLM',
      paras:['Плоскость прошла через три точки и разрезала куб — вот такой треугольник получился внутри.','На сайте так же, шаг за шагом, ты научишься строить любые сечения: от треугольника до шестиугольника.'],
      go:'Дальше',onGo:()=>{const f=tok.onDone;lesson=null;$('lcard').hidden=true;document.body.classList.remove('try-mode');f&&f();},alt:'',onAlt:null});
      $('lcard-alt').hidden=true;},MOTION?CUT_END+700:600);
    return;}
  if(lesson.placement)return finishPlacement();
  if(lesson.def.quiz)return finishQuiz();
  if(lesson.review){
    const ok=lesson.results.filter(Boolean).length,n=lesson.results.length,tok=lesson;
    renderAll();
    setTimeout(()=>{if(lesson===tok)showCard({count:'Повторение',title:`Решено без подсказок: ${ok} из ${n}`,
      paras:[ok===n?'Отлично! Эти темы вернутся позже, через увеличенный интервал.':'Темы, где понадобилась подсказка, вернутся уже завтра. Так они запомнятся надёжнее.'],
      go:'К урокам',onGo:goLearn,alt:'В практику',onAlt:goTasks});},700);
    return;
  }
  markDone(lesson.i);dropPos(LESSONS[lesson.i].title);
  renderAll();
  setTimeout(showLessonEnd,700);
}
function markDone(i){
  const was=prog[i]&&prog[i].done;if(!was)window.SECH_GOAL&&SECH_GOAL('lesson_done');
  prog[i]=Object.assign(prog[i]||{},{done:1});
  if(LESSONS[i].review&&prog[i].box==null){prog[i].box=0;prog[i].due=Date.now()+REVIEW_DAYS[0]*DAY;}
  saveProg();
  if(!was)addActivity('lesson');
}
// successive relearning: solved alone — longer interval, needed help — back to one day
function scheduleReview(i,ok){
  const q=prog[i]||(prog[i]={done:1});
  q.box=ok?Math.min((q.box||0)+1,REVIEW_DAYS.length-1):0;
  q.due=Date.now()+REVIEW_DAYS[q.box]*DAY;saveProg();addActivity('review');
}
const dueReviews=()=>LESSONS.map((l,i)=>i).filter(i=>LESSONS[i].review&&prog[i]&&prog[i].due!=null&&prog[i].due<=Date.now());
function beginRun(run,given,hash){
  redoOn=null;redoRun=false;hwOff();
  walk=null;customSolid=null;ownTask=null;
  lesson=run;bankCur=null;solidKey=run.def.solid;presetKey='';presetTitle='';
  loadTask(given.map(g=>givenOf(SOLIDS[run.def.solid],g)));
  setFeedback('','');enterStep();
  if(location.hash!==hash)history.replaceState(null,'',hash);
  showView('train');renderAll();
}
// a theory test draws fresh questions from the topic banks and shuffles the answers every time
function buildQuiz(def){
  const pool=[];
  for(const lv of def.quiz.levels)(QUIZ[lv]||[]).forEach(q=>pool.push({...q,level:lv}));
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  return pool.slice(0,def.quiz.count).map(q=>{
    const order=q.options.map((_,k)=>k).sort(()=>Math.random()-0.5);
    return {type:'choice',level:q.level,text:q.text,pic:q.pic,hl:q.hl,explain:q.explain,options:order.map(k=>q.options[k]),correct:order.indexOf(q.correct)};
  });
}
function finishQuiz(){
  const n=lesson.results.length,ok=lesson.results.filter(r=>r.ok).length,need=Math.ceil(n*lesson.def.quiz.pass),passed=ok>=need,i=lesson.i;
  lesson.quizPassed=passed;
  if(passed)markDone(i);
  const weak=[...new Set(lesson.results.filter(r=>!r.ok).map(r=>r.level))].map(lv=>`«${LEVELS[lv].title}»`);
  renderAll();
  setTimeout(()=>{if(!lesson||lesson.i!==i)return;showCard({stamp:passed?'Зачтено':'',count:`Тест: ${ok} из ${n}`,
    title:passed?'Тест сдан!':'Тест не сдан',
    paras:[passed?(ok===n?'Без единой ошибки.':`Для зачёта нужно ${need} из ${n}.`)+(weak.length?` Стоит повторить: ${weak.join(', ')}.`:''):`Для зачёта нужно ${need} из ${n}. Повтори ${weak.length>1?'темы':'тему'} ${weak.join(', ')} и попробуй снова — вопросы будут другие.`],
    go:passed?(nextAfter(i)>=0?'Следующий урок':'К практике'):'Пройти заново',
    onGo:()=>passed?(nextAfter(i)>=0?startLesson(nextAfter(i)):goTasks()):startLesson(i,false),
    alt:'К урокам',onAlt:()=>goCourse(i)});},600);
}
// место в незаконченном уроке: номер шага из данных урока (у задач потом будут новые числа)
const BUILD_STEPS=['line','par','ext','cross','sides','solve','demo'];
function savePos(){
  if(!lesson||lesson.i<0||lesson.def.quiz)return;
  const s=lesson.def.steps.slice(lesson.step).find(q=>q.at!=null),o=loadJSON('sech-pos',{});if(!s)return;
  o[LESSONS[lesson.i].title]=s.at;store.set('sech-pos',JSON.stringify(o));
}
function dropPos(t){const o=loadJSON('sech-pos',{});if(t in o){delete o[t];store.set('sech-pos',JSON.stringify(o));}}
// чертёж в стереометрии строится шагами: если он уже начат, возвращаемся к началу этой задачи
function resumeAt(b){
  const p=loadJSON('sech-pos',{})[b.title];if(!(p>0&&p<b.steps.length))return 0;
  if(COURSES.of(b.level)!=='stereo')return p;
  let g=p;while(g>0&&!b.steps[g].given&&!b.steps[g].gen)g--;
  return g===p||g===0&&!b.steps.slice(0,p).some(s=>BUILD_STEPS.includes(s.type)||s.solid)?p:g;
}
function startLesson(i,withIntro=true){
  if(typeof SECH_PAY!=='undefined'&&!SECH_PAY.lesson(i,!!(prog[i]&&prog[i].done)))return; // полный доступ (js/access.js)
  const base=LESSONS[i],def=base.quiz?{...base,steps:buildQuiz(base)}:{...base,steps:base.steps.map((s,k)=>({...s,at:k}))};
  const from=withIntro&&!base.quiz?resumeAt(base):0;if(!withIntro)dropPos(base.title);
  store.set('sech-track',COURSES.trackOf(def.level,curTrack().id).id);
  // пройденные задачи уже с решениями: счёт шагов тот же, что был до выхода
  let at=from;if(from){const done=def.steps.slice(0,from).flatMap(s=>s.calc?[{...s,calc:undefined},...(calcHasSol(s.calc)?[{type:'theory',title:'Решение',text:[]}]:[])]:[s]);def.steps=[...done,...def.steps.slice(from)];at=done.length;}
  beginRun({i,def,step:at,finished:false,secDone:false,results:[]},def.given,'#lesson-'+(i+1));
  if(from)return showCard({count:'Урок начат',title:def.title,paras:['Этот урок уже начат. Можно продолжить с того же места или пройти его с начала.'],
    go:'Продолжить',alt:'Начать заново',onAlt:()=>startLesson(i,false)});
  if(withIntro)showCard({
    count:(()=>{const ids=LESSONS.map((l,j)=>j).filter(j=>LESSONS[j].level===def.level);const [a,b]=COURSES.label(def.level,COURSES.trackOf(def.level,curTrack().id));return `${a?a.split(',')[0]+' · ':''}${b} · урок ${ids.indexOf(i)+1} из ${ids.length}`;})(),title:def.title,paras:def.intro,
    go:def.quiz?'Начать тест':'Начать урок',alt:'К урокам',onAlt:()=>goCourse(i)
  });
}
function startPlacement(){
  beginRun({i:-1,def:PLACEMENT,step:0,finished:false,placement:true,results:[],secDone:false},PLACEMENT.given,'#test');
  showCard({count:'Входной тест',title:'Определим твой уровень',paras:PLACEMENT.intro,go:'Начать тест',alt:'Начать с нуля',onAlt:()=>startLesson(0)});
}
function finishPlacement(){
  const fails=lesson.results.filter(r=>!r.ok).map(r=>r.level);
  const top=COURSES.levels('stereo').length,start=fails.length?Math.min(...fails):top;
  const right=lesson.results.filter(r=>r.ok).length,n=lesson.results.length;
  store.set('sech-test-done','1');
  LESSONS.forEach((l,i)=>{
    if(l.level>=start||COURSES.of(l.level)!=='stereo')return;
    prog[i]=Object.assign(prog[i]||{},{tested:1});
    if(l.review&&prog[i].box==null){prog[i].box=0;prog[i].due=Date.now()+DAY;}
  });
  saveProg();renderAll();
  const first=LESSONS.findIndex(l=>l.level===start),all=start>=top;
  showCard({count:`Входной тест: ${right} из ${n}`,
    title:all?'Ты уже умеешь строить сечения':`Начни с уровня «${LEVELS[start].title}»`,
    paras:[start===0?'Начнём с основ: так дальше будет легче.':all?'Всё решено без подсказок. Переходи к практике, а темы курса будут возвращаться на повторение.':`Уровни до «${LEVELS[start].title}» засчитаны: их можно не проходить, но повторить можно в любой момент.`],
    go:all?'К практике':`Начать урок ${first+1}`,onGo:()=>all?goPractice():startLesson(first),alt:'К урокам',onAlt:goLearn});
}
function startReview(){
  const due=dueReviews().slice(0,3);
  if(!due.length)return goLearn();
  const def={title:'Повторение',solid:LESSONS[due[0]].solid,given:LESSONS[due[0]].given,
    steps:due.map(i=>({type:'solve',gen:LESSONS[i].review,free:true,text:`Повторение: ${LESSONS[i].title}`,ok:'Решено!',reviewOf:i}))};
  beginRun({i:-1,def,step:0,finished:false,review:true,results:[],secDone:false},def.given,'#review');
}
function handleChoice(k){
  const x=curStep();if(!x||x.type!=='choice'||!drillPay())return;
  if(lesson.placement||lesson.def.exam)return advanceStep(k===x.correct);
  if(lesson.def.quiz){
    if(lesson.answered)return;
    const ok=k===x.correct;lesson.answered={k,ok};
    const right=x.options[x.correct].t,why=(ok?x.options[x.correct].why:x.options[k].why)||x.explain||'';
    setFeedback(ok?'ok':'err',ok?`Верно. ${why}`.trim():`Неверно. Правильный ответ: «${right}». ${why}`.trim());
    return renderAll();
  }
  if(k===x.correct){lesson.answered={k,ok:true};setFeedback('ok',('Верно! '+(x.ok&&x.ok!=='Верно.'&&x.ok!=='Да.'?x.ok:(x.options[k].why||''))).trim());return renderAll();}
  (lesson.tried=lesson.tried||[]).push(k);stepHelp=true;
  setFeedback('err',(x.options[k].why||'Не совсем.')+' Попробуй ещё раз.');renderAll();
}
function showLessonEnd(){
  if(!lesson||!lesson.finished||lesson.i<0)return;
  const li=lesson.i,ni=nextAfter(li),last=ni<0,lv=LESSONS[li].level,nextLv=last?null:LESSONS[ni].level;
  const tids=LESSONS.map((l,i)=>i).filter(i=>LESSONS[i].level===lv),tdone=tids.filter(i=>prog[i]&&prog[i].done).length;
  showCard({
    stamp:'Зачтено',solid:COURSES.of(lv)==='stereo'?{key:SOLIDLOOK.themeSolid(COURSES.no(lv)),from:Math.max(0,tdone-1)/tids.length,to:tdone/tids.length}:null,icon:COURSES.of(lv)==='stereo'?'':COURSES.icon(lv,tdone/tids.length,96),
    count:`Урок ${COURSES.lessonNo(lesson.i)+1} пройден`,title:nextLv!=null&&nextLv>lv?`Уровень «${LEVELS[lv].title}» пройден!`:'Готово!',paras:[lesson.def.outro],
    go:last?'К практике':'Следующий урок',
    onGo:()=>{if(last)goTasks();else startLesson(ni);},
    alt:'К урокам',onAlt:()=>goCourse(li)
  });
}
// one dialog card for intros, endings and test results
let cardGo=null;
function showCard(o){
  const old=$('lcard').querySelector('.stamp-ok');if(old)old.remove();
  if(o.stamp){const sp=document.createElement('div');sp.className='stamp-ok';sp.textContent=o.stamp;$('lcard').querySelector('.tour-card').appendChild(sp);}
  {const card=$('lcard').querySelector('.tour-card');let box=card.querySelector('.lcard-solid');
   if(o.solid){if(!box){box=document.createElement('div');box.className='lcard-solid';card.insertBefore(box,card.firstChild);}
     box.hidden=false;SOLIDLOOK.spin(box,o.solid.key,o.solid.to,{from:o.solid.from,pad:10});}
   else if(box){box.hidden=true;box.querySelectorAll('canvas').forEach(c=>{c._stop&&c._stop();c.remove();});}}
  {let ic=$('lcard').querySelector('.lcard-flat');if(o.icon&&!ic){ic=document.createElement('div');ic.className='lcard-flat';$('lcard').querySelector('.tour-card').prepend(ic);}if(ic){ic.hidden=!o.icon;ic.innerHTML=o.icon||'';}}
  $('lcard-count').textContent=o.count;
  $('lcard-title').textContent=o.title;
  $('lcard-text').innerHTML=o.paras.map(t=>`<p>${mt(t)}</p>`).join('');
  $('lcard-go').textContent=o.go;$('lcard-alt').textContent=o.alt;$('lcard-alt').hidden=!o.alt;
  cardGo=o.onGo||null;
  $('lcard-alt').onclick=()=>{$('lcard').hidden=true;o.onAlt&&o.onAlt();};
  $('lcard').hidden=false;
  $('lcard').closest('.sheet').scrollIntoView({block:'start'});
}
$('lcard-go').onclick=()=>{$('lcard').hidden=true;if(cardGo)cardGo();};
// rough lesson length: reading steps ~1 min, building ~2, a whole section ~3
const lessonMinutes=l=>Math.max(3,Math.round(l.steps.reduce((m,x)=>m+(['theory','look','choice','vertex','edge','rotate','skew','reject'].includes(x.type)?0.8:['solve','demo'].includes(x.type)?3:1.5),0)));
// the profile exam is in early June: the countdown is to June 1, said as «около»
function examDays(){const n=new Date();let y=n.getFullYear();if(n>new Date(y,5,20))y++;return Math.ceil((new Date(y,5,1)-n)/DAY);}
let goalOwnOpen=false,city=null;
// путь, который ученик выбрал на главной: класс, ОГЭ или ЕГЭ (COURSES.TRACKS). У тех, кто пришёл до путей, берём из прежнего раздела
const curTrack=()=>{const t=COURSES.track(store.get('sech-track',''));if(t)return t;
  const c=store.get('sech-course','');if(c==='oge')return COURSES.track('oge')||COURSES.TRACKS[0];
  if(c==='plan'){const d=new Set(lessonsDone());return COURSES.TRACKS.find(t=>/^g[789]$/.test(t.id)&&COURSES.trackLessons(t).some(i=>!d.has(i)))||COURSES.TRACKS[0];}
  return COURSES.track('g10')||COURSES.TRACKS[0];};
const nextAfter=i=>COURSES.nextOf(i,curTrack().id);
const nextIn=t=>{const d=new Set(lessonsDone()),a=COURSES.trackLessons(t).find(i=>!d.has(i));return a==null?-1:a;};
const nextLessonLevel=()=>{const n=nextIn(curTrack());return n<0?-1:LESSONS[n].level;};
// главная, прокрученная к списку тем; level — тема, которую раскрыть
function openTrack(id,level){
  if(id)store.set('sech-track',id);history.replaceState(null,'','#learn');showView('learn');
  const d=level==null?null:$('learn-list').querySelector(`[data-topic="${level}"]`);
  if(d&&!d.open)d.querySelector('.topic-head').click();
  setTimeout(()=>(d||$('path-title').closest('.path-head')).scrollIntoView({block:'start'}),30);
}
function trackSeg(box,redraw){
  const cur=curTrack().id;
  box.innerHTML=COURSES.TRACKS.map(t=>`<button type="button" data-track="${t.id}" aria-pressed="${t.id===cur}" aria-label="${esc(t.title)}">${t.tab}</button>`).join('');
  box.querySelectorAll('[data-track]').forEach(b=>b.onclick=()=>{store.set('sech-track',b.dataset.track);redraw();box.querySelector('[aria-pressed="true"]').focus({preventScroll:true});});
}
// из урока — к его теме в списке
function goCourse(i){if(!(i>=0))return goLearn();hwOff();$('lcard').hidden=true;lesson=null;walk=null;ownTask=null;const k=LESSONS[i].level;openTrack(COURSES.trackOf(k,curTrack().id).id,k);}
// главная: цель дня одной строкой — полная карточка раскрывается под ней
function openGoal(show){const c=$('goal-card');c.hidden=!show;$('goal-line').setAttribute('aria-expanded',show);
  if(show)requestAnimationFrame(()=>$('goal-line').scrollIntoView({behavior:MOTION?'smooth':'auto',block:'start'}));}
// «Мои успехи»: достижения и альбом на своём экране
let succBack=null;
function openSucc(){const s=$('succ-screen');succBack=document.activeElement;s.hidden=false;document.documentElement.classList.add('succ-open');s.scrollTop=0;s.tabIndex=-1;s.focus({preventScroll:true});}
function closeSucc(){const s=$('succ-screen');if(s.hidden)return;s.hidden=true;document.documentElement.classList.remove('succ-open');if(succBack&&succBack.focus)succBack.focus();}
$('succ-x').onclick=closeSucc;
addEventListener('keydown',e=>{if(e.key==='Escape')closeSucc();});
addEventListener('hashchange',closeSucc);
function renderLearn(){
  {const ex=curTrack().id==='ege'||(store.get('sech-aim','')==='exam'&&curTrack().id==='g10'),c=$('exam-card');c.hidden=!ex;
   if(ex){const d=examDays();$('exam-days').textContent=d>0?`До ЕГЭ около ${d} ${daysWord(d)}`:'ЕГЭ уже идёт — удачи!';
    $('exam-go').onclick=()=>startExam();}}
  const tr=curTrack(),cid=tr.id,cLes=COURSES.trackLessons(tr),cLev=tr.L;
  const allDone=lessonsDone(),done=allDone.filter(i=>cLev.includes(LESSONS[i].level)),next=nextIn(tr),testDone=store.get('sech-test-done','')==='1';
  const total=cLes.length,pct=Math.round(100*done.length/total),mins=cLes.reduce((m,i)=>m+lessonMinutes(LESSONS[i]),0);
  const fresh=!done.length,hrs=String(Math.round(mins/60*2)/2).replace('.',',');
  // greeting, streak
  const h=new Date().getHours(),q=today(),left=Math.max(0,goal-q.n),sk=streakNow();
  $('home-hi').textContent=h<5?'Доброй ночи!':h<12?'Доброе утро!':h<18?'Добрый день!':'Добрый вечер!';
  $('home-sub').textContent=fresh?'Начнём с первого урока':q.met?'Цель на сегодня выполнена. Так держать!':`До цели дня: ${left} ${left===1?'задание':left<5?'задания':'заданий'}`;
  $('streak-n').textContent=sk;$('streak-pill').hidden=!sk;$('streak-pill').classList.toggle('on',!!q.met);
  $('streak-pill').title=sk?`Серия: ${sk} ${daysWord(sk)} подряд`:'Выполни цель дня — начнётся серия';
  $('streak-pill').onclick=()=>openGoal(true);
  // continue: the next lesson with its topic picture
  const nl=next<0?null:LESSONS[next],lv=nl?LEVELS[nl.level]:null;
  // the city: one building per topic, the sky follows the device clock
  {const hp=$('hero-pic');
   if(!city){city=CITY.mount(hp,{onTap:b=>{const k=curTrack().L[b];if(k==null)return;
     const ids=LESSONS.map((l,i)=>i).filter(i=>LESSONS[i].level===k),dn=ids.filter(i=>lessonsDone().includes(i)).length,cur=k===(nextLessonLevel());
     showToast({ic:dn===ids.length?'check':'cube',t:COURSES.label(k,curTrack()).filter(Boolean).join(' · '),s:dn===ids.length?'Построено — тема пройдена':cur?`Строим: ${dn} из ${ids.length} уроков`:dn?`Начато: ${dn} из ${ids.length} уроков`:'Ещё не построено'});}});}
   const built=cLev.map(k=>!!topicDone(k)),k=nl?nl.level:-1;
   const tids=k<0?[]:LESSONS.map((l,i)=>i).filter(i=>LESSONS[i].level===k),frac=tids.length?tids.filter(i=>done.includes(i)).length/tids.length:0;
   city.update({built,n:cLev.length,cur:k<0?-1:cLev.indexOf(k),curFrac:frac,goalMet:!!today().met});
   // the festive season: a small line under the greeting
   {const line=CITY.seasonLine();let pill=$('season-pill');
    if(line&&!pill){$('home-sub').insertAdjacentHTML('afterend','<span class="season-pill" id="season-pill"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/><path d="M9.5 4l2.5 2 2.5-2M9.5 20l2.5-2 2.5 2"/></svg><span></span></span>');pill=$('season-pill');}
    if(pill){pill.hidden=!line;pill.lastChild.textContent=line;}}
   // a topic finished since the last visit: its building grows in front of the student
   const nb=built.filter(Boolean).length,ck=cid==='g10'?'sech-city-n':'sech-city-n-'+cid,seen=+store.get(ck,nb);
   if(nb>seen){const last=built.lastIndexOf(true);setTimeout(()=>city.grow(last),450);}
   store.set(ck,nb);
   $('town-count').textContent='Мой город · '+nb+' из '+cLev.length;
   {const line=CITY.seasonLine();
    if(line)$('town-tip').innerHTML='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/></svg>'+esc(line);
    else $('town-tip').textContent=nb===cLev.length?'Город построен':frac?'Тема пройдена на '+Math.round(frac*100)+'%':'За каждую тему — дом';}
   hp.setAttribute('aria-label',`Город: построено ${nb} из ${cLev.length} зданий`);}
  if(fresh){
    $('cont-kicker').textContent=`${cLev.length} ${cLev.length%10===1&&cLev.length!==11?'тема':cLev.length%10>=2&&cLev.length%10<=4&&(cLev.length<10||cLev.length>20)?'темы':'тем'}`;
    $('cont-title').textContent=tr.title;
  }else if(nl){
    const ids=LESSONS.map((l,i)=>i).filter(i=>LESSONS[i].level===nl.level),k=ids.indexOf(next);
    $('cont-kicker').textContent=`${COURSES.label(nl.level,tr)[1]}, урок ${k+1} из ${ids.length}`;
    $('cont-title').textContent=nl.title;
  }else{$('cont-kicker').textContent=`Все ${total} уроков пройдены`;$('cont-title').textContent='Курс пройден!';}
  $('path-count').textContent=done.length+' из '+total+' уроков';
  $('lesson-note').textContent=nl?(fresh?'Урок 1. '+nl.title:tr.title+(COURSES.label(nl.level,tr)[0]?' · '+COURSES.label(nl.level,tr)[0].split(',')[0].toLowerCase():''))+' · '+lessonMinutes(nl)+' мин':'Закрепи знания на задачах из практики';
  $('open-studio').onclick=()=>{closeSucc();$('tile-sandbox').click();};
  $('cont-bar').style.width=pct+'%';
  $('learn-cta').textContent=fresh?'Начать урок':next<0?'К практике':'Продолжить урок';
  $('learn-cta').onclick=()=>next<0?goTasks():startLesson(next);
  $('learn-test').hidden=!fresh||cid!=='g10';
  $('learn-test').textContent='Входной тест';
  $('learn-test').onclick=startPlacement;
  // quick entries
  $('tile-photo').onclick=()=>{location.hash='solve';};
  const dd=store.get('sech-daily-done','')===dayKey(),dt=flatDaily()?null:dailyTask();
  $('daily-sub').textContent=dd?'Решена. Новая — завтра':!dt?tr.title:`${SOLID_NAMES[dt.key]}, ${dt.lv>1?'посложнее':dt.lv?'средняя':'для разминки'}`;
  $('tile-daily').classList.toggle('is-done',dd);
  $('tile-daily').onclick=startDaily;
  // the goal: ring, text, week
  const fr=q.met?1:Math.min(1,q.n/goal);
  $('goal-solid').innerHTML=SOLIDLOOK.svg('cube',fr,54);$('goal-card').classList.toggle('met',!!q.met);
  $('today-link').querySelector('span').textContent=Math.min(q.n,goal)+' / '+goal;
  $('today-link').onclick=()=>openGoal(true);
  $('goal-title').textContent=q.met?'Цель дня выполнена':`Цель дня: ${Math.min(q.n,goal)} из ${goal}`;
  const si=streakInfo(),restToday=isRest(new Date())&&!q.met;
  $('goal-note').textContent=restToday?'Сегодня выходной — серия не сгорит':sk?`Серия: ${sk} ${daysWord(sk)} подряд`:'Выполни цель — начнётся серия дней';
  const wk=[],d0=new Date();d0.setDate(d0.getDate()-((d0.getDay()+6)%7));
  for(let i=0;i<7;i++){const d=new Date(d0);d.setDate(d0.getDate()+i);const k=dayKey(d),x=days[k],isT=k===dayKey(),met=x&&x.met,fz=si.frozen.has(k),rest=!met&&restDays.includes(i);
    wk.push(`<span class="wd${met?' met':''}${fz?' frozen':''}${rest?' rest':''}${isT?' today':''}${d>new Date()?' future':''}"><i>${met?badgeSvg('check'):fz?badgeSvg('snow'):rest?'<b>–</b>':''}</i>${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]}</span>`);}
  $('week').innerHTML=wk.join('');
  $('gl-solid').innerHTML=SOLIDLOOK.svg('cube',fr,40);$('gl-title').textContent=$('goal-title').textContent;$('gl-note').textContent=$('goal-note').textContent;
  $('gl-week').innerHTML=wk.map(w=>{const c=/ met/.test(w)?'on':/ frozen/.test(w)?'fz':'';return `<i class="${c}${/ today/.test(w)?' now':''}"></i>`;}).join('');
  $('goal-line').classList.toggle('met',!!q.met);
  $('goal-line').onclick=()=>openGoal(!!$('goal-card').hidden);
  // the freeze of this week: still there, or what it saved
  const fzWeek=[...si.frozen].find(k=>weekOf(new Date(k+'T12:00'))===weekOf(new Date()));
  $('freeze-note').hidden=!freezeOn;
  $('freeze-note').innerHTML=`${badgeSvg('snow')}<span>${fzWeek?'Заморозка этой недели уже спасла серию':'Заморозка: можно пропустить 1 день на этой неделе'}</span>`;
  // settings: rest days and the freeze
  $('rest-days').innerHTML=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((t,i)=>`<button class="rest-d" data-rd="${i}" aria-pressed="${restDays.includes(i)}">${t}</button>`).join('');
  $('rest-days').querySelectorAll('[data-rd]').forEach(b=>b.onclick=()=>{const i=+b.dataset.rd;
    if(restDays.includes(i))restDays=restDays.filter(x=>x!==i);else if(restDays.length<6)restDays=[...restDays,i].sort();
    store.set('sech-rest',JSON.stringify(restDays));renderLearn();$('goal-pick').hidden=false;});
  $('freeze-on').checked=freezeOn;
  $('freeze-on').onchange=()=>{freezeOn=$('freeze-on').checked;store.set('sech-freeze',freezeOn?'1':'0');renderLearn();$('goal-pick').hidden=false;};
  // three ready goals and «своя»: any number from 1 to 20 with − and +
  const own=![1,3,5].includes(goal)||goalOwnOpen;
  $('goal-opts').innerHTML=[[1,'Спокойно'],[3,'Обычно'],[5,'Серьёзно']].map(([n,t])=>`<button class="goal-opt" data-goal="${n}" aria-pressed="${n===goal&&!own}"><b>${n}</b><span>${t}</span></button>`).join('')
    +`<button class="goal-opt" id="goal-own" aria-pressed="${own}"><b>${own?goal:'?'}</b><span>Своя</span></button>`
    +(own?`<div class="goal-step"><button class="btn" id="goal-minus" aria-label="Меньше"${goal<=1?' disabled':''}>−</button><span><b>${goal}</b> ${goal%10===1&&goal%100!==11?'задание':goal%10>=2&&goal%10<=4&&(goal%100<10||goal%100>=20)?'задания':'заданий'} в день</span><button class="btn" id="goal-plus" aria-label="Больше"${goal>=20?' disabled':''}>+</button></div>`:'');
  $('goal-edit').onclick=()=>{const p=$('goal-pick');p.hidden=!p.hidden;$('goal-edit').setAttribute('aria-expanded',!p.hidden);};
  const setGoal=n=>{goal=Math.max(1,Math.min(20,n));store.set('sech-goal',goal);
    const t=today();if(!t.met&&t.n>=goal){days[dayKey()]={...t,met:1};store.set('sech-days',JSON.stringify(days));checkBadges();}
    renderLearn();$('goal-pick').hidden=false;};
  $('goal-opts').querySelectorAll('[data-goal]').forEach(b=>b.onclick=()=>{goalOwnOpen=false;setGoal(+b.dataset.goal);});
  $('goal-own').onclick=()=>{goalOwnOpen=true;setGoal(goal);};
  if(own){$('goal-minus').onclick=()=>setGoal(goal-1);$('goal-plus').onclick=()=>setGoal(goal+1);}
  // achievements
  checkBadges();
  const got=BADGES.filter(b=>badges[b.id]).length;
  $('badges-count').textContent=`${got} из ${BADGES.length}`;
  const bOrd=[...BADGES.filter(b=>badges[b.id]),...BADGES.filter(b=>!badges[b.id])],bAll=$('badges').classList.contains('all');
  $('badges-all').hidden=bOrd.length<=got+3;$('badges-all').textContent=bAll?'Свернуть':'Все достижения';$('badges-all').onclick=()=>{$('badges').classList.toggle('all');renderLearn();};
  $('badges').innerHTML=bOrd.map((b,i)=>`<div class="badge${badges[b.id]?' got':''}${i>=got+3?' more':''}" title="${esc(b.sub)}"><span class="badge-ic">${badgeSvg(b.ic)}${b.n?`<em>${b.n}</em>`:''}</span><b>${esc(b.title)}</b><small>${esc(badges[b.id]?'получено':b.sub)}</small></div>`).join('');
  renderRedo();renderAlbum();
  {const al=loadJSON('sech-album',{}),ga=ALBUM.filter(x=>al[x.k]);
   $('sl-note').textContent=`Достижения ${got} из ${BADGES.length} · альбом ${ga.length} из ${ALBUM.length}`;
   $('sl-forms').innerHTML=ga.slice(-3).map(x=>`<svg viewBox="-6 -6 112 112"><polygon points="${al[x.k].s.map(p=>p.join(',')).join(' ')}"/></svg>`).join('');
   $('succ-line').onclick=openSucc;}
  // spaced review
  const due=dueReviews(),planned=LESSONS.map((l,i)=>prog[i]&&prog[i].due).filter(Boolean);
  const box=$('learn-review');
  if(due.length){
    box.hidden=false;
    $('review-text').textContent=`Пора повторить: ${due.map(i=>`«${LESSONS[i].title}»`).slice(0,3).join(', ')}. Одна-три задачи, около 5 минут.`;
    $('review-go').hidden=false;$('review-go').onclick=startReview;
  }else if(planned.length){
    box.hidden=false;$('review-go').hidden=true;
    const days=Math.max(1,Math.ceil((Math.min(...planned)-Date.now())/DAY));
    $('review-text').textContent=`Следующее повторение через ${days} ${days===1?'день':days<5?'дня':'дней'}.`;
  }else box.hidden=true;
  // topics as a path: illustration, what you will learn, progress, lessons
  const openTopic=next<0?-1:LESSONS[next].level;
  let html='';
  cLev.forEach(k=>{const lv=LEVELS[k],[kick,name]=COURSES.label(k,tr);
    const ids=LESSONS.map((l,i)=>i).filter(i=>LESSONS[i].level===k);
    const doneN=ids.filter(i=>done.includes(i)).length,state=doneN===ids.length?'is-done':k===openTopic?'is-current':'';
    // на компьютере место есть: текущая тема сразу раскрыта, на телефоне — свёрнута
    const wide=matchMedia('(min-width:1100px)').matches;
    html+=`<details data-topic="${k}" class="topic ${state}"${wide&&k===openTopic?' open':''}><summary class="topic-head">
      <span class="topic-num topic-solid" >${COURSES.icon(k,doneN/ids.length,46)}</span>
      <span class="topic-main"><span class="topic-kicker">${[kick,doneN&&doneN<ids.length?`пройдено ${doneN} из ${ids.length}`:doneN?'готово':`${ids.length} ${ids.length%10===1&&ids.length%100!==11?'урок':ids.length%10>=2&&ids.length%10<=4&&(ids.length%100<10||ids.length%100>=20)?'урока':'уроков'}`].filter(Boolean).join(', ')}</span>
        <span class="topic-title">${esc(name)}</span><span class="topic-sub">${esc(lv.sub.replace(/^\d+ класс: ./,m=>m.slice(-1).toUpperCase()))}</span>
        <span class="topic-bar"><i style="width:${Math.round(100*doneN/ids.length)}%"></i></span></span>
      <span class="topic-chev" aria-hidden="true"></span></summary>
      <div class="topic-body"><details class="topic-learn"><summary>Чему научишься</summary><ul>${lv.learn.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></details>
      <ol class="lesson-list"></ol></div></details>`;
  });
  // уроки темы появляются в списке, когда её открыли: сразу их 132, и главная от этого тяжелела
  const rows=k=>{let html='';
    for(const i of LESSONS.map((l,i)=>i).filter(i=>LESSONS[i].level===k)){
      const l=LESSONS[i],q=prog[i]||{},isNext=i===next;
      const status=q.done?'<span class="chip-s ok">пройден</span>':q.tested?'<span class="chip-s">зачтён по тесту</span>':isNext?'<svg class="ic next-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>':'';
      html+=`<li><button class="lesson-row${q.done||q.tested?' is-done':''}${isNext?' is-next':''}" data-lesson="${i}">
        <span class="lr-num">${q.done||q.tested?ICON_CHECK:COURSES.lessonNo(i)+1}</span>
        <span class="lr-main"><b>${esc(l.title)}</b><small>${esc(l.sub)}</small></span>${status}</button></li>`;
    }
    return html;};
  const fillTopic=d=>{const ol=d.querySelector('.lesson-list');if(ol.firstChild)return;ol.innerHTML=rows(+d.dataset.topic);
    ol.querySelectorAll('[data-lesson]').forEach(b=>b.onclick=()=>startLesson(+b.dataset.lesson));
    if(typeof SECH_PAY!=='undefined')SECH_PAY.decorate(ol,i=>!!(prog[i]&&prog[i].done));};
  $('learn-list').innerHTML=html;
  $('learn-list').querySelectorAll('.topic').forEach(d=>{if(d.open)fillTopic(d);d.querySelector('.topic-head').addEventListener('click',()=>fillTopic(d));d.addEventListener('toggle',()=>{if(d.open)fillTopic(d);});});
  $('topics-all').hidden=true;$('path-title').textContent=tr.list;
  // что учим: класс или экзамен — один переключатель, список под ним меняется сразу
  trackSeg($('track-seg'),renderLearn);
}

// ---------- «Разбор»: своя задача, решение по шагам ----------
let walk=null; // {solid, given, acts, k, solvable, turned}
let customSolid=null,ownTask=null; // ownTask: the walkthrough the student now builds alone // a solid with the task's own letters, for «реши сам» after a walkthrough
const stepsWord=n=>n%10===1&&n%100!==11?'шаг':n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'шага':'шагов';
const formKind=()=>form.kind?form.kind.replace(/^./,c=>c.toUpperCase()):SOLID_WORD[form.solid];
const SOLID_WORD=SOLID_NAMES;
// the solver's hints talk to someone who builds; in a walkthrough the site builds, so drop «нажми…»
const narrate=t=>String(t||'').split(/(?<=[.!?])\s+/).filter(x=>!/^Нажми/.test(x)).join(' ').replace(/:\s*нажми на него\.?/i,'.');
// a walkthrough step is replayed with the point/line names it had when the solver found it
function runWalkAct(s,a){if(a.ni!=null){s.nameIdx=a.ni;s.parIdx=a.pi;}return runAction(s,a);}
function walkActions(st0){
  // pass 1: the solver as it goes, remembering what every step made and what it used
  const s=cloneState(st0),log=[];
  for(let n=0;n<60;n++){
    const a=nextAction(s);if(!a)return null;
    if(a.type==='done')break;
    const rec={a,ni:s.nameIdx,pi:s.parIdx,np:s.points.length,nl:s.lines.length,ext:[...s.ext]};
    if(!runAction(s,a).ok)return null;
    rec.newP=s.points.slice(rec.np).map((q,i)=>rec.np+i);rec.newL=s.lines.slice(rec.nl).map((l,i)=>rec.nl+i);
    rec.newE=s.ext.filter(e=>!rec.ext.includes(e));
    log.push(rec);
  }
  if(!isSolved(s))return null;
  // pass 2 (backwards): keep only the steps the section really depends on — an auxiliary point
  // nobody uses later is just noise for a student
  const needP=new Set(s.truth.map(t=>findPoint(s,t))),needL=new Set(),needE=new Set();
  const keep=log.map(()=>false);
  for(let k=log.length-1;k>=0;k--){
    const r=log[k],a=r.a;
    if(!(r.newP.some(i=>needP.has(i))||r.newL.some(i=>needL.has(i))||r.newE.some(e=>needE.has(e))))continue;
    keep[k]=true;
    if(a.type==='line'){needP.add(a.args[0]);needP.add(a.args[1]);}
    if(a.type==='par'){needP.add(a.args[0]);needL.add(a.args[1]);}
    if(a.type==='cross')for(const li of a.args){needL.add(li);const l=s.lines[li];if(l.kind==='edge')needE.add(l.edge);}
  }
  // pass 3: replay the kept steps on a fresh drawing; indices change, so map them by geometry
  const t=cloneState(st0),acts=[];
  const mapP=i=>findPoint(t,s.points[i].p),mapL=i=>{const l=s.lines[i];return findLine(t,l.p,add(l.p,l.d));};
  for(let k=0;k<log.length;k++){
    if(!keep[k])continue;
    const r=log[k],a=r.a;
    const args=a.type==='line'?[mapP(a.args[0]),mapP(a.args[1])]:a.type==='par'?[mapP(a.args[0]),mapL(a.args[1])]:a.type==='cross'?a.args.map(mapL):a.args.map(mapL);
    if(args.some(x=>x<0))return log.map(r=>Object.assign(r.a,{ni:r.ni,pi:r.pi})); // safety: fall back to the full list
    const b={...a,args,ni:r.ni,pi:r.pi,hl:{points:a.hl.points.map(mapP).filter(x=>x>=0),lines:a.hl.lines.map(mapL).filter(x=>x>=0)}};
    if(!runWalkAct(t,b).ok)return log.map(r=>Object.assign(r.a,{ni:r.ni,pi:r.pi}));
    acts.push(b);
  }
  // the sides of the section that are not drawn yet
  const T=t.truth.map(p=>findPoint(t,p));
  T.forEach((i,k)=>{
    const j=T[(k+1)%T.length],P=t.points[i].p,Q=t.points[j].p;
    if(findLine(t,P,Q)>=0)return;
    const f=t.solid.faces.find(f=>insideFace(f,P)&&insideFace(f,Q));
    const a={type:'line',args:[i,j],goal:'Соедини соседние вершины сечения',why:`Точки ${fmt(t.points[i].name)} и ${fmt(t.points[j].name)} лежат в одной грани${f?' '+fmt(f.names.join('')):''} — отрезок ${fmt(t.points[i].name)}${fmt(t.points[j].name)} является стороной сечения.`,hl:{points:[i,j],lines:[]}};
    if(runAction(t,a).ok)acts.push(a);
  });
  return acts;
}
function startWalk(b){
  redoOn=null;redoRun=false;hwOff();
  walk={title:b.title||b.solid.def.title,solid:b.solid,given:b.st.given,acts:b.solvable?walkActions(b.st):null,k:0,turned:b.turned};
  walk.solvable=!!walk.acts;
  lesson=null;customSolid=null;
  setView0();zoom=1;fitSc=null;labels={};extBorn={};secShown=false;
  walkGo(walk.solvable?0:-1,false);
  if(location.hash!=='#solve-run')history.pushState(null,'','#solve-run');
  showView('train');
}
// k = how many constructions are on the drawing; -1 = the answer only (nothing to explain step by step)
function walkGo(k,animate){
  const n=walk.solvable?walk.acts.length:0;
  walk.k=walk.solvable?Math.max(0,Math.min(n,k)):-1;
  st=newState(walk.solid,walk.given);st.borrowed=true;
  if(walk.fitRad==null){const t=newState(walk.solid,walk.given);(walk.acts||[]).forEach(a=>runWalkAct(t,a));walk.fitRad=Math.max(...t.points.map(q=>len(sub(q.p,t.solid.center))));}
  st.fitRad=walk.fitRad;
  sel=null;undo=[];expected=null;revealed=false;hover=null;hoverCross=null;
  const upto=Math.max(0,walk.k);
  for(let i=0;i<upto-1;i++)runWalkAct(st,walk.acts[i]);
  if(upto>0){
    const np=st.points.length,nl=st.lines.length,ext=[...st.ext],a=walk.acts[upto-1];
    runWalkAct(st,a);
    if(animate&&MOTION){const now=performance.now();st.points.slice(np).forEach(q=>q.born=now);st.lines.slice(nl).forEach(l=>l.born=now);st.ext.filter(e=>!ext.includes(e)).forEach(e=>extBorn[e]=now);}
    hintHL={points:[...a.hl.points,...st.points.slice(np).map((q,i)=>np+i)],lines:[...a.hl.lines,...st.lines.slice(nl).map((l,i)=>nl+i)]};
  }else hintHL=null;
  solved=walk.k===-1||walk.k===n;stepsDone=Math.max(0,walk.k);totalSteps=n;
  setFeedback('','');renderAll();
}
function renderWalkPanel(){
  const n=walk.solvable?walk.acts.length:0,k=walk.k,a=k>0?walk.acts[k-1]:null;
  const plane=st.given.map(g=>fmt(g.name)).join('');
  $('goal-choices').hidden=true;renderSlide(null);
  ['btn-hint','btn-undo','btn-demo','btn-continue','btn-skip','btn-next','btn-step','btn-answer','btn-exit','btn-share','btn-guess','btn-justify'].forEach(id=>$(id).hidden=true);
  $('btn-wprev').hidden=!walk.solvable||k<=0;$('btn-wedit').hidden=false;
  // три кнопки в ряд на телефоне: длинная подпись переносилась на две строки
  $('btn-wedit').textContent=$('btn-wprev').hidden?'Изменить условие':'К условию';$('btn-wedit').title='Изменить условие';$('btn-wnext').hidden=false;
  const last=k===-1||k===n;
  $('btn-wnext').firstChild.textContent=last?'Решить самому':k===0?'Начать разбор':'Дальше';
  $('goal-actions').classList.remove('idle');$('goal-actions').closest('.goalbar').classList.remove('compact');$('goal-actions').closest('.goalbar').classList.add('walking');
  $('btn-cond').hidden=false;$('task-plane').hidden=false;
  $('eyebrow-task').textContent='Своя задача';
  $('solid-title').textContent=fmt(walk.title);
  $('givens').innerHTML=st.given.map(g=>`<span class="math"><b>${g.name}</b> ${esc(ratioText(g))}</span>`).join('');
  $('cond').innerHTML=$('givens').innerHTML;
  $('task-plane').innerHTML=`Сечение плоскостью <span class="math">${esc(plane)}</span>.`;
  $('goal-step').textContent=k===-1?'Разбор · ответ':last?`Разбор · готово, ${n} ${n%10===1&&n%100!==11?'шаг':n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'шага':'шагов'}`:k===0?'Разбор · условие':`Разбор · шаг ${k} из ${n}`;
  const poly=polyTitle();
  let goal,text;
  if(k===-1){goal=`Сечение — ${poly}`;text='Этот случай пока не умею объяснить по шагам — показан готовый ответ. Попробуй построить сам: подсказки будут на каждом шаге, где они есть.';}
  else if(k===0){goal=`Плоскость проходит через точки ${st.given.map(g=>fmt(g.name)).join(', ')}`;text=`${document.body.classList.contains('demo-mode')?'Листай вниз — построение будет появляться по одному шагу, с объяснением.':'Нажми «Начать разбор» — построение будет появляться по одному шагу, с объяснением. Фигуру можно крутить.'}${walk.turned?' Фигура повёрнута другой гранью вниз: так построение видно лучше, буквы те же.':''}`;}
  else if(last){goal=`Сечение — ${poly}`;text=narrate(a.why)+' Все вершины найдены, сечение построено.';}
  else{goal=a.goal;text=narrate(a.why);}
  $('goal-text').textContent=goal;
  const f=$('goal-fb');f.className='goal-fb'+(k===-1?' hint':' tip');f.textContent=text;
  $('stepper-wrap').hidden=!walk.solvable;
  if(walk.solvable)$('stepper').innerHTML=Array.from({length:n},(_,i)=>`<i class="${i<k?'on':i===k?'now':''}"></i>`).join('');
  $('done').hidden=!last;
  if(last){$('done-title').textContent=poly.replace(/^./,c=>c.toUpperCase());$('done-text').textContent=walk.solvable?`Построено за ${n} ${stepsWord(n)}. Теперь попробуй сам — та же задача, с подсказками.`:'Попробуй построить это сечение сам.';}
  $('log').innerHTML=st.log.map(s=>`<li>${esc(s)}</li>`).join('');
  $('log-wrap').hidden=!st.log.length;
}
$('btn-wnext').onclick=()=>{
  if(!walk)return;
  const n=walk.solvable?walk.acts.length:0;
  if(walk.k===-1||walk.k===n){
    // the same task in the trainer, step by step with hints
    const w=walk;walk=null;bankCur=null;customSolid=w.solid;solidKey=w.solid.key;presetKey='';presetTitle='Своя задача';mode='guide';ownTask=w;
    history.replaceState(null,'','#solve-try');
    loadTask(w.given);setFeedback('hint','Теперь построй это сечение сам, шаг за шагом. Застрял — жми «Подсказка».');showView('train');renderAll();return;
  }
  walkGo(walk.k+1,true);
};
$('btn-wprev').onclick=()=>{if(walk&&walk.k>0)walkGo(walk.k-1,false);};
$('btn-wedit').onclick=()=>{location.hash='solve';};

// the form: what the site understood, editable
let form={solid:'cube',labels:['A','B','C','D','A1','B1','C1','D1'],points:[
  {name:'K',kind:'edge',a:'A',b:'A1',p:1,q:1},{name:'L',kind:'edge',a:'B',b:'C',p:1,q:2},{name:'M',kind:'edge',a:'C1',b:'D1',p:1,q:1}]};
let formIssues=[];
const dropIssues=name=>{formIssues=formIssues.filter(t=>!new RegExp(`(^|[^A-Z])${name}([^A-Z0-9]|$)`).test(t));};
const solidDefLabels=k=>Object.keys(SOLID_DEFS[k].V);
function formSolid(){return relabeledSolid(form.solid,form.labels);}
// a point that doesn't fit the figure (unknown, or the figure was changed) goes to a free edge
// and is marked «?» — never silently onto the same edge as another point
function fixPoint(p,S,used){
  const E=S.edges,F=S.faces,names=Object.keys(S.V);
  const freeEdge=()=>E.find(e=>!used.has(e.a+'|'+e.b))||E[0];
  if(p.kind==='unknown'||(p.kind==='edge'&&!E.some(e=>(e.a===p.a&&e.b===p.b)||(e.a===p.b&&e.b===p.a)))){const e=freeEdge();p.kind='edge';p.a=e.a;p.b=e.b;p.p=1;p.q=1;p.unsure=true;}
  if(p.kind==='center'&&!(p.face&&F.some(f=>f.names.length===p.face.length&&p.face.every(n=>f.names.includes(n))))){p.face=F[0].names.slice();p.unsure=true;}
  if(p.kind==='vertex'&&!names.includes(p.name)){p.name=names.find(n=>!used.has(n))||names[0];p.unsure=true;}
  if(!(p.p>0))p.p=1;if(!(p.q>0))p.q=1;
  used.add(p.kind==='edge'?[p.a,p.b].join('|'):p.kind==='vertex'?p.name:'f'+p.face.join(''));
  if(p.kind==='edge')used.add([p.b,p.a].join('|'));
}
function renderForm(){
  const S=formSolid();
  $('sf-solid').value=form.solid;
  if(document.activeElement!==$('sf-labels'))$('sf-labels').value=labelsToText(form.solid,form.labels);
  {const used=new Set();form.points.forEach(p=>fixPoint(p,S,used));}
  const edgeOpts=p=>S.edges.map(e=>{const [a,b]=/\d$/.test(e.a)&&!/\d$/.test(e.b)?[e.b,e.a]:[e.a,e.b];const v=a+'|'+b,sel=(p.a===e.a&&p.b===e.b)||(p.a===e.b&&p.b===e.a);return `<option value="${v}"${sel?' selected':''}>${fmt(a+b)}</option>`;}).join('');
  const faceOpts=p=>S.faces.map((f,i)=>{const sel=p.face&&f.names.length===p.face.length&&p.face.every(n=>f.names.includes(n));return `<option value="${i}"${sel?' selected':''}>${fmt(f.names.join(''))}</option>`;}).join('');
  const vertOpts=p=>Object.keys(S.V).map(n=>`<option${n===p.name?' selected':''}>${n}</option>`).join('');
  $('sf-points').innerHTML=form.points.map((p,i)=>{
    const kind=`<select data-i="${i}" data-f="kind" aria-label="Где лежит точка"><option value="edge"${p.kind==='edge'?' selected':''}>на ребре</option><option value="center"${p.kind==='center'?' selected':''}>центр грани</option><option value="vertex"${p.kind==='vertex'?' selected':''}>вершина</option></select>`;
    const name=p.kind==='vertex'?`<select class="sf-name" data-i="${i}" data-f="vname" aria-label="Вершина">${vertOpts(p)}</select>`:`<input class="sf-name" data-i="${i}" data-f="name" value="${esc(p.name)}" maxlength="3" aria-label="Имя точки">`;
    const where=p.kind==='edge'?`<select data-i="${i}" data-f="edge" aria-label="Ребро">${edgeOpts(p)}</select>`:p.kind==='center'?`<select data-i="${i}" data-f="face" aria-label="Грань">${faceOpts(p)}</select>`:'<span></span>';
    const ratio=p.kind==='edge'?`<div class="sf-ratio"><span class="math">${fmt(p.a)}${fmt(p.name)} : ${fmt(p.name)}${fmt(p.b)}</span> = <input type="number" min="0.1" step="any" inputmode="decimal" data-i="${i}" data-f="p" value="${p.p}" aria-label="Первая часть"> : <input type="number" min="0.1" step="any" inputmode="decimal" data-i="${i}" data-f="q" value="${p.q}" aria-label="Вторая часть">${p.p!==p.q?`<button class="btn ghost sf-swap" data-i="${i}" data-f="swap" title="Если в условии отношение считается от другого конца">Поменять ${p.p} : ${p.q} → ${p.q} : ${p.p}</button>`:''}</div>`:'';
    return `<div class="sf-pt">${name}${kind}${where}${ratio}</div>`;
  }).join('');
  $('sf-issues').innerHTML=formIssues.map(t=>`<li>${esc(t)}</li>`).join('');
  renderPreview(S);
}
function pointPos(S,p){
  if(p.kind==='vertex')return S.V[p.name];
  if(p.kind==='center'){const f=S.faces.find(f=>f.names.length===p.face.length&&p.face.every(n=>f.names.includes(n)));return f?mul(f.pts.reduce((s,q)=>add(s,q),[0,0,0]),1/f.pts.length):null;}
  const A=S.V[p.a],B=S.V[p.b];return A&&B?add(A,mul(sub(B,A),p.p/(p.p+p.q))):null;
}
function renderPreview(S){
  $('sf-preview').innerHTML=previewSvg(S,form.points);
  // the recognized figure, small, in the folded line: what the site understood is seen at a glance
  $('sf-mini').innerHTML=typeof SOLIDLOOK!=='undefined'&&SOLIDS[form.solid]?SOLIDLOOK.svg(form.solid,.7,44):'';
  renderSummary();
}
// the figure with its given points, as in «Проверить и поправить» (also in the teacher's task list)
function previewSvg(S,points,thumb){
  // the small picture is drawn the school way (oblique, depth goes up and to the right), like the drawing in the trainer
  const OB=.42*Math.SQRT1_2;
  const R=thumb?p=>[p[0]+OB*p[2],p[1]+OB*p[2],-p[2]+OB*(p[0]+p[1])]:p=>{const cy=Math.cos(VIEW0.yaw),sy=Math.sin(VIEW0.yaw),cp=Math.cos(VIEW0.pitch),sp=Math.sin(VIEW0.pitch);const x1=cy*p[0]+sy*p[2],z1=-sy*p[0]+cy*p[2];return [x1,cp*p[1]-sp*z1,sp*p[1]+cp*z1];};
  const P=p=>{const r=R(p);return [160+r[0]*66,108-r[1]*66];};
  const vis=S.faces.map(f=>R(f.n)[2]>0);
  let out='';
  S.edges.forEach(e=>{const a=P(S.V[e.a]),b=P(S.V[e.b]),v=e.faces.some(fi=>vis[fi]);out+=`<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="var(--${v?'ink':'hidden'})" stroke-width="${v?1.6:1.2}"${v?'':' stroke-dasharray="5 4"'}/>`;});
  const c=mul(Object.values(S.V).reduce((s,q)=>add(s,q),[0,0,0]),1/Object.keys(S.V).length);
  Object.entries(S.V).forEach(([n,v])=>{const a=P(v),d0=sub(P(add(v,mul(sub(v,c),.3))),a),dl=Math.hypot(d0[0],d0[1])||1,d=[d0[0]/dl*13,d0[1]/dl*13];out+=`<text x="${(a[0]+d[0]).toFixed(1)}" y="${(a[1]+d[1]+4).toFixed(1)}" text-anchor="middle" font-family="PT Serif, Georgia, serif" font-style="italic" font-size="13" fill="var(--ink)">${n.replace(/1/g,'₁')}</text>`;});
  points.forEach(p=>{const q=pointPos(S,p);if(!q)return;const a=P(q);out+=`<circle cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="4.5" fill="var(--given)"/><text x="${(a[0]+7).toFixed(1)}" y="${(a[1]-6).toFixed(1)}" font-family="PT Serif, Georgia, serif" font-style="italic" font-weight="700" font-size="14" fill="var(--given)">${esc(p.name).replace(/1/g,'₁')}</text>`;});
  if(thumb){
    // a small picture: no letters, the figure fills the frame
    out=out.replace(/<text[^>]*>[^<]*<\/text>/g,'').replace(/r="4.5"/g,'r="7"');
    const xy=Object.values(S.V).map(P),xs=xy.map(a=>a[0]),ys=xy.map(a=>a[1]);
    const x0=Math.min(...xs)-10,x1=Math.max(...xs)+10,y0=Math.min(...ys)-10,y1=Math.max(...ys)+10,w=Math.max(x1-x0,(y1-y0)*4/3),h=w*3/4;
    return `<svg viewBox="${((x0+x1-w)/2).toFixed(1)} ${((y0+y1-h)/2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" aria-hidden="true">${out}</svg>`;
  }
  return `<svg viewBox="0 0 320 210" role="img" aria-label="Фигура с точками">${out}</svg>`;
}
$('sf-points').addEventListener('input',e=>{
  const el=e.target,i=+el.dataset.i,f=el.dataset.f,p=form.points[i];if(!p)return;
  if(f==='name'){const v=normalize(el.value.trim()).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,3);if(v)p.name=v;renderPreview(formSolid());return;}
  if(f==='p'||f==='q'){const v=parseFloat(String(el.value).replace(',','.'));if(v>0){p[f]=v;renderPreview(formSolid());}return;}
});
$('sf-points').addEventListener('change',e=>{
  const el=e.target,i=+el.dataset.i,f=el.dataset.f,p=form.points[i];if(!p)return;
  const S=formSolid();
  if(f==='kind'){p.kind=el.value;if(p.kind==='vertex')p.name=Object.keys(S.V).find(n=>!form.points.some(q=>q.name===n))||p.name;else if(Object.keys(S.V).includes(p.name))p.name='KLMNPQ'.split('').find(c=>!form.points.some(q=>q.name===c));}
  if(f==='vname')p.name=el.value;
  if(f==='edge'){[p.a,p.b]=el.value.split('|');}
  if(f==='face')p.face=S.faces[+el.value].names.slice();
  p.unsure=false;dropIssues(p.name);
  if(f==='name'||f==='p'||f==='q')return renderForm();
  renderForm();
});
$('sf-points').addEventListener('click',e=>{
  const b=e.target.closest('[data-f="swap"]');if(!b)return;
  const p=form.points[+b.dataset.i];[p.p,p.q]=[p.q,p.p];p.unsure=false;dropIssues(p.name);renderForm();
});
$('sf-solid').onchange=e=>{form.solid=e.target.value;form.labels=solidDefLabels(form.solid);form.kind=null;formIssues=[];renderForm();
  const moved=form.points.filter(p=>p.unsure).map(p=>p.name);
  if(moved.length){formIssues=[`На этой фигуре нет прежних рёбер для ${moved.join(', ')} — поставил наугад, укажи заново.`];renderForm();}};
$('sf-labels').onchange=e=>{
  const L=textToLabels(form.solid,e.target.value.trim());
  const want=solidDefLabels(form.solid).length;
  if(L.length===want&&new Set(L).size===want){form.labels=L;formIssues=[];}
  else formIssues=[`Нужно ${want} разных вершин подряд, например ${labelsToText(form.solid,solidDefLabels(form.solid))}.`];
  renderForm();
};
// the check is folded into one line; it opens by itself only when the site is unsure
function setFormOpen(open){$('sf-body').hidden=!open;$('sf-toggle').setAttribute('aria-expanded',open);if(open)renderForm();}
$('sf-toggle').onclick=()=>setFormOpen($('sf-body').hidden);
function pointSummary(p){
  if(p.unsure)return `${fmt(p.name)} — ?`;
  if(p.kind==='vertex')return `${fmt(p.name)} — вершина`;
  if(p.kind==='center')return `${fmt(p.name)} — центр грани ${fmt(p.face.join(''))}`;
  if(p.kind==='edge')return p.p===p.q?`${fmt(p.name)} — середина ${fmt(p.a+p.b)}`:`${fmt(p.name)} ∈ ${fmt(p.a+p.b)}, ${p.p} : ${p.q}`;
  return `${p.name} — ?`;
}
function renderSummary(){
  $('sf-summary').textContent=`${formKind()} ${fmt(labelsToText(form.solid,form.labels))} · ${form.points.map(pointSummary).join(' · ')}`;
}
function tryStart(){
  const names=form.points.map(p=>p.name);
  if(names.some(n=>!/^[A-Z]\d?$/.test(n))){formIssues=['Имя точки — одна латинская буква, можно с цифрой (K, M1).'];setFormOpen(true);return false;}
  if(hwBuilding)return hwAddFromForm();
  const b=buildTask({solid:form.solid,labels:form.labels,points:form.points});
  if(b.error){formIssues=[b.error];setFormOpen(true);return false;}
  b.title=formKind()+' '+labelsToText(form.solid,form.labels);
  formIssues=[];startWalk(b);walk.ownId=mineSave(b.title);return true;
}
// «Мои задачи»: every own task that was taken apart is kept (the last 30), with a small picture
// of the photo it came from; a task built alone afterwards gets a tick
let photoThumb=null;
const MINE_N=30;
const mineAll=()=>{try{return JSON.parse(store.get('sech-mine','[]'))||[];}catch(e){return [];}};
const mineSet=a=>store.set('sech-mine',JSON.stringify(a.slice(0,MINE_N)));
function mineSave(title){
  const a=mineAll(),key=JSON.stringify([form.solid,form.labels,form.points.map(p=>[p.name,p.kind,p.a,p.b,p.p,p.q,p.face])]);
  const old=a.find(t=>t.key===key);
  const t={id:old?old.id:Date.now().toString(36),key,title,solid:form.solid,labels:form.labels.slice(),points:form.points.map(p=>({...p})),
    names:form.points.map(p=>p.name).join(''),photo:photoThumb||(old&&old.photo)||null,at:Date.now(),done:!!(old&&old.done)};
  mineSet([t,...a.filter(x=>x!==old)]);renderMine();return t.id;
}
function mineDone(id){const a=mineAll(),t=a.find(x=>x.id===id);if(t&&!t.done){t.done=true;mineSet(a);renderMine();}}
function mineWhen(ms){
  const d=new Date(ms),now=new Date(),days=Math.round((new Date(now.toDateString())-new Date(d.toDateString()))/864e5);
  if(days===0)return 'сегодня';if(days===1)return 'вчера';
  return d.toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
}
function renderMine(){
  const a=mineAll(),box=$('mine');if(!box)return;
  box.hidden=!a.length;if(!a.length)return;
  $('mine-n').textContent=a.length;
  $('mine-list').innerHTML=a.map(t=>`<li><button class="mine-open" data-id="${t.id}">
    <span class="mine-pic">${t.photo?`<img src="${t.photo}" alt="">`:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7-4 7 4v7l-7 4-7-4z"/><path d="M5 9l7 4 7-4M12 13v7"/></svg>`}</span>
    <span class="mine-txt"><b>${esc(fmt(({cube:'Куб',prism:'Призма',prism5:'Призма',prism6:'Призма',pyr4:'Пирамида',pyr5:'Пирамида',pyr6:'Пирамида',tetra:'Тетраэдр'}[t.solid]||'')+' '+labelsToText(t.solid,t.labels)))}</b><small>Сечение через ${esc(fmt(t.points.map(p=>p.name).join(', ')))} · ${mineWhen(t.at)}</small></span>
    ${t.done?'<span class="mine-done" title="Построено самостоятельно"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg></span>':''}
  </button><button class="mine-del" data-del="${t.id}" aria-label="Удалить"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button></li>`).join('');
}
$('mine-list').addEventListener('click',e=>{
  const del=e.target.closest('[data-del]');
  if(del){const li=del.closest('li');li.classList.add('gone');setTimeout(()=>{mineSet(mineAll().filter(t=>t.id!==del.dataset.del));renderMine();},MOTION?220:0);return;}
  const b=e.target.closest('[data-id]');if(!b)return;
  const t=mineAll().find(x=>x.id===b.dataset.id);if(!t)return;
  form.solid=t.solid;form.labels=t.labels.slice();form.points=t.points.map(p=>({...p}));form.kind=null;formIssues=[];
  photoThumb=t.photo;setSolveStatus('');renderSummary();tryStart();
});
renderMine();
$('solve-read').onclick=()=>{
  const raw=$('solve-text').value.trim();
  if(!raw){setSolveStatus('Вставь или сфотографируй условие — или введи задачу вручную ниже.',true);setFormOpen(true);return;}
  const r=parseTask(raw);
  // «пересечения» is not «сечения»: a task on the point where a line meets a plane is a different task
  const tx=r.text||raw,isSection=/(?<!пере)сечени/i.test(tx)||(/плоскост/i.test(tx)&&/через/i.test(tx));
  if(r.solid&&!isSection&&/пересечени/i.test(tx)){
    setSolveStatus('Это задача на точку пересечения прямой с плоскостью, а не на сечение — такие сайт пока не разбирает. Такую точку строят так же, как след в сечении: найди в плоскости грани прямую, которая лежит в одной плоскости с данной, и отметь их пересечение. Если на странице есть задача на сечение — обведи её рамкой.',true);
    setFormOpen(false);return;
  }
  if(!r.solid||!isSection){
    setSolveStatus(`Это не похоже на задачу на построение сечения${r.solid?'':': не нашёл куб, призму, пирамиду или тетраэдр'}. Сайт разбирает только сечения многогранников. Проверь текст — или введи задачу вручную в «Проверить и поправить».`,true);
    setFormOpen(false);return;
  }
  form.solid=r.solid;form.labels=r.labels;form.kind=r.kind||null;
  // missing points become «?» on free edges — the previous task's points must never stay
  const pts=r.points.slice(0,3).map(p=>({...p}));
  for(const c of 'KLMNPQ')if(pts.length<3&&!pts.some(p=>p.name===c)&&!r.labels.includes(c))pts.push({name:c,kind:'unknown'});
  form.points=pts;
  formIssues=[...r.issues,...(r.soft||[])];
  renderForm();
  if(new Set(r.points.map(p=>p.name)).size<r.points.length)formIssues.unshift('Две точки распознались с одним именем — проверь имена.');
  const sure=r.solid&&r.points.length===3&&!r.issues.length&&new Set(r.points.map(p=>p.name)).size===3;
  if(sure){setSolveStatus('');if(tryStart())return;}
  setSolveStatus(r.points.length===3?`Почти понял — проверь отмеченное ниже и нажми «${$('sf-go').firstChild.textContent.trim()}».`:'Не нашёл все три точки — укажи их ниже.',r.points.length!==3);
  setFormOpen(true);
  $('sf-toggle').scrollIntoView({behavior:MOTION?'smooth':'auto',block:'start'});
};
$('sf-go').onclick=()=>tryStart();
$('solve-text').addEventListener('input',()=>{photoThumb=null;});
function setSolveStatus(t,err){const s=$('solve-status');s.textContent=t;s.classList.toggle('err',!!err);
  // while the photo is read: a bar under it fills with the percent from the status
  const m=/(\d+)%/.exec(t||''),pr=$('sv-prog');if(pr){pr.hidden=!(m&&$('crop-wrap').classList.contains('scanning'));if(m)pr.firstChild.style.width=m[1]+'%';}}
// «Фото» / «Текст»: two ways to give the condition
function svTab(which){const ph=which==='photo';$('sv-photo').hidden=!ph;$('sv-text').hidden=ph;
  $('sv-tab-photo').setAttribute('aria-selected',ph);$('sv-tab-text').setAttribute('aria-selected',!ph);}
$('sv-tab-photo').onclick=()=>svTab('photo');
$('sv-tab-text').onclick=()=>{svTab('text');setTimeout(()=>$('solve-text').focus({preventScroll:true}),50);};
// photo → text, right in the browser (Tesseract.js, loaded on first use).
// The whole photo is read first; the lines of text are grouped into tasks and the one about a section
// is chosen by itself. The frame shows what was taken and can be moved to another task.
const loadScript=src=>new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('load'));document.head.appendChild(s);});
const CROP_ALL={x:0,y:0,w:1,h:1};
let crop={...CROP_ALL};
function drawCropBox(){const b=$('crop-box');requestAnimationFrame(()=>b.classList.toggle('thin',b.getBoundingClientRect().height<70));b.style.left=crop.x*100+'%';b.style.top=crop.y*100+'%';b.style.width=crop.w*100+'%';b.style.height=crop.h*100+'%';}
{
  // one finger: the frame (move, corners, sides; a new frame outside it — or the photo itself when zoomed in);
  // two fingers: pinch to zoom and move the photo; double tap / wheel: zoom
  const stage=$('crop-stage'),inner=$('crop-inner');
  let drag=null,pinch=null,z={s:1,x:0,y:0},lastTap=null;
  const ptrs=new Map();
  const applyZoom=()=>{
    const W=stage.clientWidth,H=stage.clientHeight;
    z.s=Math.min(6,Math.max(1,z.s));
    z.x=Math.min(0,Math.max(W-W*z.s,z.x));z.y=Math.min(0,Math.max(H-H*z.s,z.y));
    inner.style.transform=`translate(${z.x}px,${z.y}px) scale(${z.s})`;
    inner.style.setProperty('--inv',1/z.s);
    stage.classList.toggle('zoomed',z.s>1.01);
  };
  const zoomAt=(px,py,k)=>{const s0=z.s;z.s=Math.min(6,Math.max(1,z.s*k));const f=z.s/s0;z.x=px-(px-z.x)*f;z.y=py-(py-z.y)*f;applyZoom();};
  window.resetCropZoom=()=>{z={s:1,x:0,y:0};applyZoom();};
  const local=e=>{const r=stage.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
  // a point on the photo as a fraction of it (the transform is taken into account by the rect)
  const at=e=>{const r=inner.getBoundingClientRect();return [Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),Math.min(1,Math.max(0,(e.clientY-r.top)/r.height))];};
  stage.addEventListener('pointerdown',e=>{
    ptrs.set(e.pointerId,local(e));try{stage.setPointerCapture(e.pointerId);}catch(err){}e.preventDefault();
    if(ptrs.size===2){
      // the second finger: whatever the first one did is cancelled, now it is a pinch
      if(drag&&drag.c0)crop=drag.c0;drawCropBox();drag=null;
      const [a,b]=[...ptrs.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,m:[(a[0]+b[0])/2,(a[1]+b[1])/2],z:{...z}};
      return;
    }
    if(ptrs.size>2)return;
    const [lx,ly]=local(e),[fx,fy]=at(e),h=e.target.dataset&&e.target.dataset.h;
    // one finger always selects: a handle resizes, inside moves, anywhere else draws a new frame.
    // A frame over the whole photo cannot be moved, so dragging inside it draws a new one too.
    const inside=fx>crop.x&&fx<crop.x+crop.w&&fy>crop.y&&fy<crop.y+crop.h,full=crop.w>.95&&crop.h>.95;
    drag={h:h||(inside&&!full?'move':'new'),fx,fy,lx,ly,t:performance.now(),c:{...crop},c0:{...crop},moved:false};
    stage.classList.add('dragging');
  });
  stage.addEventListener('pointermove',e=>{
    if(!ptrs.has(e.pointerId))return;
    ptrs.set(e.pointerId,local(e));
    if(pinch&&ptrs.size>=2){
      const [a,b]=[...ptrs.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1])||1,m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      const p=pinch,s=Math.min(6,Math.max(1,p.z.s*d/p.d)),f=s/p.z.s;
      z.s=s;z.x=m[0]-(p.m[0]-p.z.x)*f;z.y=m[1]-(p.m[1]-p.z.y)*f;applyZoom();return;
    }
    if(!drag)return;
    const [lx,ly]=local(e);
    if(!drag.moved&&Math.hypot(lx-drag.lx,ly-drag.ly)<8)return;
    drag.moved=true;lastTap=null;
    const [fx,fy]=at(e);
    if(drag.h==='new'){drag.c={x:drag.fx,y:drag.fy,w:0,h:0};drag.h='se';}
    const c=drag.c,dx=fx-drag.fx,dy=fy-drag.fy,MIN=.02;
    if(drag.h==='move'){crop={...c,x:Math.min(1-c.w,Math.max(0,c.x+dx)),y:Math.min(1-c.h,Math.max(0,c.y+dy))};}
    else{
      let x0=c.x,y0=c.y,x1=c.x+c.w,y1=c.y+c.h;
      if(drag.h.includes('w'))x0=Math.min(x1-MIN,c.x+dx);if(drag.h.includes('e'))x1=Math.max(x0+MIN,c.x+c.w+dx);
      if(drag.h.includes('n'))y0=Math.min(y1-MIN,c.y+dy);if(drag.h.includes('s'))y1=Math.max(y0+MIN,c.y+c.h+dy);
      x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(1,x1);y1=Math.min(1,y1);
      crop={x:x0,y:y0,w:x1-x0,h:y1-y0};
    }
    drawCropBox();
  });
  const end=e=>{
    ptrs.delete(e.pointerId);
    if(ptrs.size<2)pinch=null;
    if(ptrs.size===0){
      // a double tap = two short taps without moving, close to each other: zoom in there or back
      if(drag&&!drag.moved&&performance.now()-drag.t<300){
        const now=performance.now();
        if(lastTap&&now-lastTap.t<350&&Math.hypot(drag.lx-lastTap.x,drag.ly-lastTap.y)<30){lastTap=null;if(z.s>1.01)window.resetCropZoom();else zoomAt(drag.lx,drag.ly,2.5);}
        else lastTap={t:now,x:drag.lx,y:drag.ly};
      }
      if(drag&&drag.moved)$('crop-go').hidden=false;
      drag=null;stage.classList.remove('dragging');
    }
  };
  stage.addEventListener('pointerup',end);stage.addEventListener('pointercancel',end);
  stage.addEventListener('wheel',e=>{e.preventDefault();const [lx,ly]=local(e);zoomAt(lx,ly,e.deltaY<0?1.2:1/1.2);},{passive:false});
}
// a part of the photo as a canvas: grey, contrasty, small print enlarged
function photoPart(img,c0,maxSide){
  const W=img.naturalWidth,H=img.naturalHeight,sx=c0.x*W,sy=c0.y*H,sw=Math.max(1,c0.w*W),sh=Math.max(1,c0.h*H);
  const k=Math.min(4,maxSide/Math.max(sw,sh),Math.max(1,1800/sw)),c=document.createElement('canvas');
  c.width=Math.round(sw*k);c.height=Math.round(sh*k);
  const g=c.getContext('2d');g.imageSmoothingQuality='high';g.filter='grayscale(1) contrast(1.4) brightness(1.05)';
  g.drawImage(img,sx,sy,sw,sh,0,0,c.width,c.height);return c;
}
let ocrWorkerP=null,ocrBusy=false;
// quiet: started in advance (the «Сфоткать» button), while the person takes the photo
function getWorker(quiet){
  if(!ocrWorkerP)ocrWorkerP=(async()=>{
    if(!window.Tesseract){if(!quiet)setSolveStatus('Загружаю распознавание текста — только в первый раз, несколько мегабайт…');await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');}
    if(!quiet)setSolveStatus('Готовлюсь читать…');
    const w=await Tesseract.createWorker('rus+eng',1,{logger:m=>{if(m.status==='recognizing text')setSolveStatus(`${ocrPhase} ${Math.round(m.progress*100)}%`);}});
    await w.setParameters({preserve_interword_spaces:'1',thresholding_method:'2'});
    return w;
  })().catch(e=>{ocrWorkerP=null;throw e;});
  return ocrWorkerP;
}
let ocrPhase='Читаю текст…';
async function readPart(c0,maxSide){
  const w=await getWorker(),cv0=photoPart($('solve-img'),c0,maxSide);
  const {data}=await w.recognize(cv0);
  return ocrLines(data,cv0.width,cv0.height,c0);
}
// ---- PaddleOCR (js/ocr-paddle.js) reads the frame: Latin vertex letters and indices far better than Tesseract.
// Loaded on the first photo (about 16 MB once, then from the browser's cache); if it fails, Tesseract reads alone.
let paddleScript=null;
function paddleReady(status){
  if(!paddleScript)paddleScript=loadScript('js/ocr-paddle.js?v=76').catch(e=>{paddleScript=null;throw e;});
  return paddleScript.then(()=>paddleLoad(status));
}
// the part of the photo as it is (no grey filter: Paddle wants the colours), at most 3200 px
function photoPartRaw(img,c0){
  const W=img.naturalWidth,H=img.naturalHeight,sx=c0.x*W,sy=c0.y*H,sw=Math.max(1,c0.w*W),sh=Math.max(1,c0.h*H);
  const k=Math.min(1,3200/Math.max(sw,sh)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(sw*k));c.height=Math.max(1,Math.round(sh*k));
  const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(img,sx,sy,sw,sh,0,0,c.width,c.height);return c;
}
// lines of the part c0 read by Paddle; ctx = {text} of a first reading (vertex names are decoded from it),
// without ctx the part's own plain reading is used. null when Paddle could not load.
async function paddlePart(c0,ctx,phase){
  try{
    // slow internet: after 25 s of waiting Tesseract reads this photo, the download goes on for the next one
    const late=new Promise((_,rej)=>setTimeout(()=>rej(new Error('slow')),25000));
    await Promise.race([paddleReady(setSolveStatus),late]);
    let lines=await paddleRead(photoPartRaw($('solve-img'),c0),c0,ctx,setSolveStatus,phase);
    if(!ctx)lines=paddleRedo({text:joinLines(lines)});
    return lines;
  }catch(err){console.warn('PaddleOCR',err);return null;}
}
async function runOcr(auto){
  if(ocrBusy)return;
  ocrBusy=true;['crop-go','crop-all','solve-photo-btn','solve-gallery-btn'].forEach(id=>$(id).disabled=true);$('crop-wrap').classList.add('scanning');
  setSolveStatus(auto?'Ищу условие на фото…':'Читаю выделенное…');
  try{
    let text,noSection=false;
    if(auto){
      // 1) the whole photo: where is the text, which block is the task
      ocrPhase='Ищу условие на фото…';
      const lines=await readPart(CROP_ALL,3200);
      const t=pickTask(lines);
      if(!t){setSolveStatus('Не вижу текста на фото. Сфотографируй ближе и ровнее или обведи условие рамкой.',true);$('crop-go').hidden=false;return;}
      crop=t.box;drawCropBox();
      text=t.text;
      // 2) the frame read again: by Paddle, else (no Paddle) a small part by Tesseract enlarged
      const small=crop.w*crop.h<.6,l2=await paddlePart(crop,{text:t.text},'Читаю условие…');
      if(l2)text=secondReading(t,l2,small?'both':'repick').text;
      else if(small){ocrPhase='Читаю условие…';text=secondReading(t,await readPart(crop,3200)).text;}
      if(!t.found)noSection=true;
      if(t.many>1)setSolveStatus('На фото несколько заданий — взял выделенное. Нужно другое? Передвинь рамку и нажми «Распознать выделенное».');
    }else{
      ocrPhase='Читаю выделенное…';
      const l2=await paddlePart(crop,null,'Читаю выделенное…');
      text=joinLines(l2&&l2.length?l2:await readPart(crop,3200));
    }
    $('crop-go').hidden=false;
    if(text.length<15){setSolveStatus('Не вижу текста условия. Обведи рамкой только текст или сфотографируй ближе.',true);return;}
    $('solve-text').value=text;
    try{const c=photoPartRaw($('solve-img'),crop),k=96/Math.max(c.width,c.height),m=document.createElement('canvas');m.width=Math.round(c.width*k);m.height=Math.round(c.height*k);m.getContext('2d').drawImage(c,0,0,m.width,m.height);photoThumb=m.toDataURL('image/jpeg',.7);}catch(e){photoThumb=null;}
    if(noSection){setSolveStatus('На фото не нашёл задачу на построение сечения: в условии нет куба, призмы, пирамиды или тетраэдра. Если нужное задание на снимке есть — обведи его рамкой и нажми «Распознать выделенное».',true);return;}
    const many=/несколько заданий/.test($('solve-status').textContent);
    if(!many)setSolveStatus('Текст распознан.');
    $('solve-read').click();
  }catch(err){ocrWorkerP=null;setSolveStatus('Не получилось распознать фото. Проверь интернет (нужен в первый раз) или впиши условие руками.',true);}
  finally{ocrBusy=false;['crop-go','crop-all','solve-photo-btn','solve-gallery-btn'].forEach(id=>$(id).disabled=false);$('crop-wrap').classList.remove('scanning');$('sv-prog').hidden=true;}
}
// the first photo: Tesseract and Paddle download and get ready while the camera or the gallery is open
const ocrPreload=()=>{getWorker(true).catch(()=>{});paddleReady().catch(()=>{});};
$('solve-photo-btn').onclick=()=>{$('solve-photo').click();ocrPreload();};
$('solve-gallery-btn').onclick=()=>{$('solve-gallery').click();ocrPreload();};
// on a computer there is no camera to point: one button picks a file
if(matchMedia('(pointer:fine)').matches){$('solve-photo-btn').textContent='Выбрать фото';$('solve-gallery-btn').hidden=true;document.querySelector('#sv-drop b').textContent='Загрузи фото задачи';}
$('solve-photo').onchange=$('solve-gallery').onchange=async e=>{
  const file=e.target.files&&e.target.files[0];e.target.value='';
  if(!file)return;
  if(typeof SECH_PAY!=='undefined'&&!SECH_PAY.photo())return; // 1 разбор по фото в день без полного доступа
  const img=$('solve-img');img.src=URL.createObjectURL(file);
  try{await img.decode();}catch(err){setSolveStatus('Не получилось открыть фото.',true);return;}
  crop={...CROP_ALL};drawCropBox();$('crop-go').hidden=true;
  $('crop-wrap').hidden=false;$('sv-drop').hidden=$('sv-tips').hidden=true;window.resetCropZoom();
  paddleReady().catch(()=>{});      // Paddle downloads while Tesseract reads the whole photo
  runOcr(true);
};
$('crop-go').onclick=()=>runOcr(false);
$('crop-all').onclick=()=>{crop={...CROP_ALL};drawCropBox();runOcr(true);};
$('crop-cancel').onclick=()=>{photoThumb=null;$('crop-wrap').hidden=true;$('sv-drop').hidden=$('sv-tips').hidden=false;setSolveStatus('');};
// ---------- задания учителя по ссылке (шаг 1: без сервера, всё в адресе; кодирование — js/homework.js) ----------
// Учитель: «Разбор» → «Задание для класса» (#hw-new) — тот же ввод условия, но задача добавляется в набор.
// Ученик: #hw=<код> — название, задачи, имя; каждая задача строится в практике («По шагам» или «Сам»).
// Учитель: #hwr=<код> — кто, что и как решил.
let hwRun=null,hwBuilding=false;
const hwDefLabels=k=>SOLID_DEFS[k]?Object.keys(SOLID_DEFS[k].V):null;
const hwDraft=()=>{const d=loadJSON('sech-hw-draft',null);return d&&Array.isArray(d.tasks)?d:{title:'',tasks:[]};};
// what help the teacher left on: hints, «step for me», «show answer», the mode
const hwOptsOf=x=>HW.normOpts(x&&x.opts);
const hwAnd=a=>a.length>1?a.slice(0,-1).join(', ')+' и '+a[a.length-1]:a[0]||'';
const hwModeName=m=>m==='guide'?'«По шагам»':'«Сам»';
function hwOptsLine(o,who){
  const off=[];if(!o.hints)off.push('подсказки');if(!o.auto)off.push('«Шаг за меня»');if(!o.answer)off.push('«Показать ответ»');
  const t=[];if(off.length)t.push(`${who} ${hwAnd(off)}`);if(o.mode!=='any')t.push(`режим только ${hwModeName(o.mode)}`);
  return t.join(', ');
}
// a button the teacher switched off: hidden, and its handler does nothing
const hwNo=k=>!!(hwRun&&!lesson&&(k==='mode'?hwRun.set.opts.mode!=='any':!hwRun.set.opts[k]));
const hwDraftSet=d=>store.set('sech-hw-draft',JSON.stringify(d));
const HW_SOLID={cube:'Куб',prism:'Призма',prism5:'Призма',prism6:'Призма',pyr4:'Пирамида',pyr5:'Пирамида',pyr6:'Пирамида',tetra:'Тетраэдр'};
const hwTaskName=t=>fmt((HW_SOLID[t.solid]||SOLID_NAMES[t.solid]||'')+' '+labelsToText(t.solid,t.labels));
const hwTaskThru=t=>t.points.map(p=>pointSummary(p).replace(/ : /g,'\u00a0:\u00a0')).join(' · ');
const hwTaskSvg=t=>{try{return previewSvg(relabeledSolid(t.solid,t.labels),t.points,true);}catch(e){return '';}};
const hwUrl=(k,code)=>location.origin+location.pathname+location.search+'#'+k+'='+code;
const hwTime=sec=>{sec=Math.round(sec||0);const m=Math.floor(sec/60),s=sec%60;return m?`${m} мин ${String(s).padStart(2,'0')} с`:`${s} с`;};
const hwN=(n,a,b,c)=>n%10===1&&n%100!==11?a:n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?b:c;
const hwTasksWord=n=>`${n} ${hwN(n,'задача','задачи','задач')}`;
const HW_IC={
  check:'<path d="M5 12.5l4.2 4.2L19 7"/>',
  eye:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  dot:'<circle cx="12" cy="12" r="3.2"/>',
  lock:'<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>',
  x:'<path d="M7 7l10 10M17 7L7 17"/>',
  up:'<path d="M12 18V6M7 11l5-5 5 5"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  pic:'<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 16l5-5 4 4 3-3 5 5"/><circle cx="15.5" cy="9" r="1.5"/>',
  broken:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-3.2-6.8"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 3.2 6.8"/><path d="M4 4l3 3M20 20l-3-3"/>'
};
const hwIc=(k,cls='')=>`<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${HW_IC[k]}</svg>`;
async function hwCopy(text){
  try{await navigator.clipboard.writeText(text);return true;}catch(e){}
  const t=document.createElement('textarea');t.value=text;t.setAttribute('readonly','');t.style.cssText='position:fixed;opacity:0';document.body.appendChild(t);t.select();
  let ok=false;try{ok=document.execCommand('copy');}catch(e){}t.remove();return ok;
}
const hwToast=t=>showToast({ic:'check',t,s:''});

// ===== учитель: конструктор =====
function hwBuildRender(){
  const on=hwBuilding;
  $('hw-build').hidden=!on;$('hw-entry').hidden=on;
  document.body.classList.toggle('hw-building',on);
  $('solve-title').textContent=on?'Задание для класса':'Разбор своей задачи';
  $('solve-sub').textContent=on?'Добавь задачи текстом, с фото или вручную. Каждую сайт решает сам: задачу, которую нельзя построить по шагам, он не пропустит.':'Сфоткай или вставь условие — сайт найдёт фигуру и точки и покажет построение по шагам.';
  const add=on?'Добавить в задание':'Разобрать по шагам';
  $('solve-read').firstChild.textContent=add;$('sf-go').firstChild.textContent=add;
  if(!on)return;
  const d=hwDraft();
  if(document.activeElement!==$('hw-title'))$('hw-title').value=d.title||'';
  {const o=hwOptsOf(d);$('hw-o-hints').checked=o.hints;$('hw-o-auto').checked=o.auto;$('hw-o-answer').checked=o.answer;
    document.querySelectorAll('[data-hwmode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.hwmode===o.mode));
    const l=hwOptsLine(o,'выключены:');$('hw-help-sum').textContent=l?'':'всё включено';}
  $('hw-count').textContent=d.tasks.length?`${d.tasks.length} из ${HW.MAX_TASKS}`:'';
  $('hw-tasks').innerHTML=d.tasks.length?d.tasks.map((t,i)=>`<li>
    <span class="hw-pic">${hwTaskSvg(t)}</span>
    <span class="hw-txt"><b>${i+1}. ${esc(hwTaskName(t))}</b><small>${esc(hwTaskThru(t))}</small></span>
    <span class="hw-acts">${i?`<button class="hw-mini" data-up="${i}" aria-label="Поднять выше">${hwIc('up')}</button>`:''}<button class="hw-mini" data-see="${i}" aria-label="Посмотреть разбор">${hwIc('eye')}</button><button class="hw-mini del" data-del="${i}" aria-label="Убрать задачу">${hwIc('x')}</button></span>
  </li>`).join(''):'<li class="hw-empty">Пока пусто. Добавь первую задачу ниже — вставь условие или выбери фигуру и точки в «Проверить и поправить».</li>';
  $('hw-make').disabled=!d.tasks.length;
  $('hw-make').hidden=!$('hw-link').hidden;
  $('hw-add-h').textContent=d.tasks.length?'Добавить ещё задачу':'Добавить задачу';
  if(!$('hw-link').hidden)hwLinkRender();
}
function hwLinkRender(){
  const d=hwDraft();
  if(!d.tasks.length){$('hw-link').hidden=true;return hwBuildRender();}
  $('hw-url').value=hwUrl('hw',HW.encodeSet({title:d.title||'Задание',tasks:d.tasks,opts:hwOptsOf(d)},hwDefLabels));
  $('hw-share').hidden=!navigator.share;
  hwEmit('link',{code:$('hw-url').value.split('#hw=')[1]});
}
// a task from the form joins the set — only if the solver can build it step by step
function hwAddFromForm(){
  const b=buildTask({solid:form.solid,labels:form.labels,points:form.points});
  // the form opens with the reason; «true» = the message stays as it is
  if(b.error){formIssues=[b.error];setFormOpen(true);setSolveStatus('Не добавлено: '+b.error.replace(/^./,c=>c.toLowerCase()),true);return true;}
  if(!b.solvable){formIssues=['Эту задачу сайт не умеет построить по шагам — у ученика не будет ни подсказок, ни проверки. Поменяй точки или возьми другую задачу.'];setFormOpen(true);
    setSolveStatus('Не добавлено: сайт не может решить эту задачу по шагам.',true);return true;}
  const d=hwDraft(),t={solid:form.solid,labels:form.labels.slice(),points:form.points.map(p=>p.kind==='edge'?{name:p.name,kind:'edge',a:p.a,b:p.b,p:p.p,q:p.q}:p.kind==='center'?{name:p.name,kind:'center',face:p.face.slice(),p:1,q:1}:{name:p.name,kind:'vertex',p:1,q:1})};
  if(d.tasks.some(x=>HW.taskKey(x)===HW.taskKey(t))){setFormOpen(false);setSolveStatus('Эта задача уже есть в задании.',true);return true;}
  if(d.tasks.length>=HW.MAX_TASKS){setFormOpen(false);setSolveStatus(`В одном задании — не больше ${HW.MAX_TASKS} задач. Сделай второе задание.`,true);return true;}
  d.tasks.push(t);hwDraftSet(d);
  formIssues=[];setFormOpen(false);$('solve-text').value='';photoThumb=null;
  setSolveStatus(`Задача ${d.tasks.length} добавлена. Можно добавить ещё или получить ссылку.`);
  hwBuildRender();
  const li=$('hw-tasks').lastElementChild;if(li){li.classList.add('hw-new');li.scrollIntoView({behavior:MOTION?'smooth':'auto',block:'center'});}
  return true;
}
$('hw-entry').onclick=()=>{location.hash='hw-new';};
$('hw-quit').onclick=()=>{hwBuilding=false;$('hw-link').hidden=true;setSolveStatus('');hwBuildRender();renderMine();history.replaceState(null,'','#solve');scrollTo(0,0);};
$('hw-title').addEventListener('input',e=>{const d=hwDraft();d.title=e.target.value.slice(0,80);hwDraftSet(d);if(!$('hw-link').hidden)hwLinkRender();});
$('hw-tasks').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=hwDraft();
  if(b.dataset.del!=null){d.tasks.splice(+b.dataset.del,1);hwDraftSet(d);hwBuildRender();return;}
  if(b.dataset.up!=null){const i=+b.dataset.up;[d.tasks[i-1],d.tasks[i]]=[d.tasks[i],d.tasks[i-1]];hwDraftSet(d);hwBuildRender();return;}
  if(b.dataset.see!=null){const t=d.tasks[+b.dataset.see],x=buildTask(t);if(x.error)return;x.title=hwTaskName(t);startWalk(x);}
});
$('hw-make').onclick=()=>{
  const d=hwDraft();if(!d.tasks.length)return;
  if(!d.title.trim()){$('hw-title').focus();setSolveStatus('Дай заданию название — его увидят ученики.',true);return;}
  setSolveStatus('');$('hw-link').hidden=false;hwBuildRender();
  $('hw-link').scrollIntoView({behavior:MOTION?'smooth':'auto',block:'center'});
};
$('hw-url').onfocus=e=>e.target.select();
// the switches change the link at once: an old copied link keeps the old settings
const hwOptSet=(k,v)=>{const d=hwDraft();d.opts={...hwOptsOf(d),[k]:v};hwDraftSet(d);hwBuildRender();};
['hints','auto','answer'].forEach(k=>$('hw-o-'+k).addEventListener('change',e=>hwOptSet(k,e.target.checked)));
document.querySelectorAll('[data-hwmode]').forEach(b=>b.onclick=()=>hwOptSet('mode',b.dataset.hwmode));
$('hw-copy').onclick=async()=>{const ok=await hwCopy($('hw-url').value);hwToast(ok?'Ссылка скопирована':'Не получилось — выдели ссылку и скопируй');if(!ok)$('hw-url').select();};
$('hw-share').onclick=()=>{const d=hwDraft();navigator.share({title:d.title||'Задание',text:`Задание по сечениям: ${d.title}`,url:$('hw-url').value}).catch(()=>{});};
$('hw-try').onclick=()=>{location.href=$('hw-url').value;};

// ===== ученик =====
const hwKey=code=>'sech-hw-'+code.slice(-4)+code.length;
function hwProgress(code,n){
  const p=loadJSON(hwKey(code),null);
  if(p&&Array.isArray(p.res)&&p.res.length===n)return p;
  return {name:store.get('sech-hw-name',''),res:Array.from({length:n},()=>({status:0,mode:'guide',sec:0,err:0,hints:0,auto:0,steps:0,guide:false})),at:0};
}
const hwSave=()=>{if(hwRun)store.set(hwKey(hwRun.code),JSON.stringify(hwRun.prog));};
const hwCur=()=>hwRun&&hwRun.i>=0?hwRun.prog.res[hwRun.i]:null;
// time runs only while the task is on screen
function hwTick(){const r=hwRun,c=hwCur();if(!r||!c||r.t0==null)return;c.sec+=(Date.now()-r.t0)/1000;r.t0=Date.now();}
function hwPause(){if(!hwRun)return;hwTick();hwRun.t0=null;hwSave();}
function hwResume(){const c=hwCur();if(hwRun&&c&&!c.status&&!document.hidden)hwRun.t0=Date.now();}
document.addEventListener('visibilitychange',()=>{if(!hwRun||hwRun.i<0)return;if(document.hidden)hwPause();else hwResume();});
// what the trainer reports while a task of the set is solved
function hwNote(kind){
  const c=hwCur();if(!c||c.status||!hwRun.on)return;
  if(kind==='err')c.err++;else if(kind==='hint')c.hints++;else if(kind==='auto')c.auto=(c.auto||0)+1;else if(kind==='mode'){if(mode==='guide')c.guide=true;}
  hwSave();
}
function hwSolvedNow(){
  const c=hwCur();if(!c||c.status||!hwRun.on)return;
  hwTick();hwRun.t0=null;c.status=revealed?2:1;c.steps=stepsDone;c.mode=c.guide||mode==='guide'?'guide':'free';hwSave();
  hwEmit('done',{code:hwRun.code,i:hwRun.i,res:{...c},st});
}
// аккаунт (js/account.js): задание класса — итоги уходят учителю на сервер сами
function hwEmit(type,d){try{dispatchEvent(new CustomEvent('sech:hw',{detail:{type,...d}}));}catch(e){}}
function hwOff(){if(hwRun){hwPause();const fixed=hwRun.set.opts.mode!=='any';hwRun.on=false;hwRun=null;if(fixed)mode=store.get('sech-mode','guide');}}
function hwStartTask(code,set,i){
  hwOff();
  redoOn=null;redoRun=false;dailyOn=null;lesson=null;walk=null;ownTask=null;bankCur=null;presetKey='';$('lcard').hidden=true;
  const t=set.tasks[i],b=buildTask(t);
  if(b.error||!b.st){hwShowError('broken');return;}
  hwRun={code,set,i,prog:hwProgress(code,set.tasks.length),on:true,t0:null};
  if(set.opts.mode!=='any')mode=set.opts.mode;
  const c=hwCur();if(!c.status&&mode==='guide')c.guide=true;
  customSolid=b.solid;solidKey=b.solid.key;presetTitle=`Задача ${i+1} из ${set.tasks.length}`;
  loadTask(b.st.given);
  const ol=hwOptsLine(set.opts,'Учитель выключил');
  if(!c.status&&ol)setFeedback('',ol+'.');
  if(c.status)setFeedback('',c.status===1?'Эта задача уже решена — можно построить ещё раз, итог не изменится.':'В этой задаче ты смотрел ответ — можно построить ещё раз, итог не изменится.');
  hwResume();
  // one history entry for all the tasks: «back» always returns to the page of the set
  const h=`#hw=${code}&t=${i+1}`;if(location.hash!==h)history[location.hash.startsWith(`#hw=${code}&t=`)?'replaceState':'pushState'](null,'',h);
  showView('train');renderAll();
  hwEmit('start',{code,i});
}
function hwNextTask(){
  const r=hwRun;if(!r)return;
  const n=r.set.tasks.length,res=r.prog.res,j=[...Array(n).keys()].map(k=>(r.i+1+k)%n).find(k=>!res[k].status);
  if(j==null){const code=r.code;hwOff();history.replaceState(null,'','#hw='+code);hwRoute('#hw='+code);return;}
  hwStartTask(r.code,r.set,j);
}
// the panel of the trainer while a task of the set is solved
function hwPanel(){
  const r=hwRun,n=r.set.tasks.length,c=hwCur(),left=r.prog.res.filter(x=>!x.status).length;
  $('eyebrow-task').textContent=`Задание · ${r.i+1} из ${n}`;
  $('solid-title').textContent=r.set.title+' · '+fmt(st.solid.def.title);
  if(solved){
    $('btn-next').textContent=left?'Следующая задача':'К итогу';
    $('done-text').textContent=`${polyTitle().replace(/^./,c=>c.toUpperCase())}. ${c&&c.status===2?'Ответ показан — учитель это увидит.':`Время: ${hwTime(c?c.sec:0)}, ошибок: ${c?c.err:0}${r.set.opts.hints?`, подсказок: ${c?c.hints:0}`:''}${c&&c.auto?`, шагов за тебя: ${c.auto}`:''}.`}${left?` Осталось: ${hwTasksWord(left)}.`:' Все задачи пройдены.'}`;
  }
  $('stamp-kind').textContent='Задание';
  const o=r.set.opts;
  if(!o.hints)$('btn-hint').hidden=true;if(!o.auto)$('btn-step').hidden=true;if(!o.answer)$('btn-answer').hidden=true;
  if(o.mode!=='any')$('mode-seg').hidden=true;
}
function hwShowError(kind){
  hwOff();showView('hw');
  const v=$('view-hw');
  v.innerHTML=`<div class="hw-card hw-err">
    <span class="hw-err-ic">${hwIc('broken')}</span>
    <h1>${kind==='new'?'Ссылка из новой версии сайта':'Ссылка не открылась'}</h1>
    <p>${kind==='new'?'Это задание сделано в более новой версии тренажёра. Обнови страницу — если не помогло, закрой вкладку и открой ссылку заново.':'Похоже, ссылку скопировали не целиком или в ней что-то изменилось — так бывает, когда мессенджер обрезает длинные ссылки. Попроси прислать её ещё раз или скопируй целиком, от начала до конца.'}</p>
    <div class="solve-row">${kind==='new'?'<button class="btn primary" id="hw-reload">Обновить страницу</button>':''}<button class="btn${kind==='new'?'':' primary'}" id="hw-home">На главную</button></div>
  </div>`;
  $('hw-home').onclick=()=>goLearn();
  if($('hw-reload'))$('hw-reload').onclick=()=>location.reload();
}
function hwStats(res){
  const done=res.filter(x=>x.status===1).length,seen=res.filter(x=>x.status===2).length;
  return {done,seen,sec:res.reduce((s,x)=>s+Math.round(x.sec),0),err:res.reduce((s,x)=>s+x.err,0),hints:res.reduce((s,x)=>s+x.hints,0),auto:res.reduce((s,x)=>s+(x.auto||0),0)};
}
const hwStatusText=x=>x.status===1?'решена':x.status===2?'смотрел ответ':'не решена';
const hwModeText=x=>x.mode==='free'?'сам':'по шагам';
// the student's page of the set: name, tasks, then the result to send
function hwSetPage(code,set){
  showView('hw');
  const prog=hwProgress(code,set.tasks.length),st0=hwStats(prog.res),n=set.tasks.length,left=prog.res.filter(x=>!x.status).length;
  const all=!left,o=set.opts,ol=hwOptsLine(o,'Учитель выключил');
  const v=$('view-hw');
  v.innerHTML=`<div class="hw-head">
      <p class="hw-kicker">Задание от учителя · ${hwTasksWord(n)}</p>
      <h1 class="hw-title">${esc(set.title||'Задание')}</h1>
      <p class="hw-sub">${all?'Все задачи пройдены. Отправь итог учителю.':left<n?`Решено ${n-left} из ${n}. Продолжай — прогресс сохраняется на этом устройстве.`:`Построй сечение в каждой задаче. ${o.mode==='any'?'Режим можно выбрать сверху: «По шагам» — с подсказкой-целью, «Сам» — без. ':''}Учитель увидит время${o.hints?', ошибки и подсказки':' и ошибки'}.`}</p>
      ${ol?`<p class="hw-rule">${hwIc('lock')}<span>${esc(ol)}.</span></p>`:''}
    </div>
    <label class="hw-field hw-name"><span>Твоё имя и фамилия</span><input id="hw-name" maxlength="40" autocomplete="name" placeholder="Например: Маша Котова" value="${esc(prog.name||'')}"></label>
    <ol class="hw-run" style="order:${all?3:0}">${set.tasks.map((t,i)=>{const x=prog.res[i];return `<li><button class="hw-open${x.status?' is-solved':''}" data-t="${i}">
      <span class="hw-pic">${hwTaskSvg(t)}</span>
      <span class="hw-txt"><b>Задача ${i+1}. ${esc(hwTaskName(t))}</b><small>${x.status?`${hwStatusText(x)} · ${hwTime(x.sec)} · ошибок ${x.err}${o.hints?` · подсказок ${x.hints}`:''}${x.auto?` · шагов за тебя ${x.auto}`:''}`:esc('Сечение через '+fmt(t.points.map(p=>p.name).join(', ')))}</small></span>
      <span class="hw-state${x.status===1?' ok':x.status===2?' seen':''}">${x.status===1?hwIc('check'):x.status===2?hwIc('eye'):''}</span>
    </button></li>`;}).join('')}</ol>
    ${all?'':`<button class="btn primary hw-go" id="hw-go" data-arrow>${left<n?'Продолжить':'Начать'}</button>`}
    <div class="hw-card hw-sum"${left===n?' hidden':''}>
      <h2>${all?'Итог':'Итог пока'}</h2>
      <div class="hw-nums"><span><b>${st0.done}</b><small>${hwN(st0.done,'решена','решены','решено')} из ${n}</small></span><span><b>${hwTime(st0.sec).replace(/ \d+ с$/,'')}</b><small>время</small></span><span><b>${st0.err}</b><small>${hwN(st0.err,'ошибка','ошибки','ошибок')}</small></span>${o.hints||o.auto?`<span><b>${st0.hints+st0.auto}</b><small>помощь</small></span>`:''}</div>
      <p class="solve-note">${all?'Учитель увидит твоё имя и как решена каждая задача.':'Можно отправить и сейчас — нерешённые задачи учитель увидит как нерешённые.'}</p>
      <div class="solve-row"><button class="btn${all?' primary':''}" id="hw-send">${hwIc('link')}Отправить ссылкой</button><button class="btn" id="hw-card">${hwIc('pic')}Картинкой</button></div>
      <p class="hw-status" id="hw-status" aria-live="polite"></p>
    </div>`;
  v.querySelectorAll('[data-arrow]').forEach(b=>b.insertAdjacentHTML('beforeend',ICON_ARROW));
  const nameIn=$('hw-name');
  nameIn.addEventListener('input',()=>{prog.name=nameIn.value.slice(0,40);store.set(hwKey(code),JSON.stringify(prog));store.set('sech-hw-name',prog.name.trim());});
  const needName=()=>{if(nameIn.value.trim())return false;nameIn.focus();nameIn.closest('.hw-field').classList.add('need');$('hw-status')&&($('hw-status').textContent='Сначала впиши имя — иначе учитель не узнает, чей это итог.');return true;};
  nameIn.addEventListener('input',()=>nameIn.closest('.hw-field').classList.remove('need'));
  v.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>hwStartTask(code,set,+b.dataset.t));
  if($('hw-go'))$('hw-go').onclick=()=>{const i=prog.res.findIndex(x=>!x.status);hwStartTask(code,set,i<0?0:i);};
  const resultCode=()=>{prog.at=Date.now();store.set(hwKey(code),JSON.stringify(prog));return HW.encodeResult({name:nameIn.value.trim(),title:set.title,tasks:set.tasks,res:prog.res,at:prog.at,opts:o},hwDefLabels);};
  if($('hw-send'))$('hw-send').onclick=async()=>{
    if(needName())return;
    const url=hwUrl('hwr',resultCode()),text=`${nameIn.value.trim()} — итог задания «${set.title}»`;
    if(navigator.share){try{await navigator.share({title:'Итог задания',text,url});$('hw-status').textContent='Готово. Если учитель не получил — нажми ещё раз.';return;}catch(e){if(e&&e.name==='AbortError')return;}}
    const ok=await hwCopy(url);
    $('hw-status').textContent=ok?'Ссылка на итог скопирована — вставь её в чат с учителем.':'Не получилось скопировать. Ссылка: '+url;
  };
  if($('hw-card'))$('hw-card').onclick=async()=>{
    if(needName())return;
    const code2=resultCode(),blob=await hwCardImage({name:nameIn.value.trim(),title:set.title,tasks:set.tasks,res:prog.res,at:prog.at,opts:o});
    const file=new File([blob],'itog-zadaniya.png',{type:'image/png'}),url=hwUrl('hwr',code2);
    if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'Итог задания',text:url});$('hw-status').textContent='Готово.';return;}catch(e){if(e&&e.name==='AbortError')return;}}
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    $('hw-status').textContent='Картинка сохранена — отправь её учителю.';
  };
  hwEmit('page',{code,set});
}
// the result as a picture: a sheet of squared paper, easy to send in any chat
async function hwCardImage(r){
  if(document.fonts&&document.fonts.load)try{await Promise.all([document.fonts.load('600 40px "Golos Text"'),document.fonts.load('400 30px "Golos Text"')]);}catch(e){}
  const ro=hwOptsOf(r),rl=[!ro.hints&&'без подсказок',!ro.auto&&'без шага за меня',!ro.answer&&'без ответа',ro.mode!=='any'&&`только ${hwModeName(ro.mode)}`].filter(Boolean).join(', '),top=rl?44:0;
  const W=1080,rowH=150,H=520+top+r.tasks.length*rowH+120,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  const F=(w,s)=>`${w} ${s}px "Golos Text", system-ui, sans-serif`;
  g.fillStyle='#fffdf8';g.fillRect(0,0,W,H);
  g.strokeStyle='#efe8da';g.lineWidth=2;for(let x=0;x<=W;x+=40){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke();}for(let y=0;y<=H;y+=40){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();}
  g.fillStyle='#f26b3a';g.fillRect(0,0,W,14);
  const fit=(t,max,font)=>{g.font=font;if(g.measureText(t).width<=max)return t;while(t.length>1&&g.measureText(t+'…').width>max)t=t.slice(0,-1);return t+'…';};
  g.fillStyle='#776f63';g.font=F(500,30);g.fillText('Сечения · итог задания',80,100);
  g.fillStyle='#2a2723';g.fillText(fit(r.title||'Задание',W-160,F(600,52)),80,172);
  g.font=F(600,64);g.fillText(fit(r.name,W-160,F(600,64)),80,268);
  const s=hwStats(r.res),n=r.tasks.length;
  g.fillStyle='#776f63';g.font=F(400,30);
  g.fillText(`${new Date(r.at).toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})} · решено ${s.done} из ${n} · ${hwTime(s.sec)}`,80,322);
  g.fillText(`ошибок ${s.err}${ro.hints?` · подсказок ${s.hints}`:''}${s.auto?` · шагов за него ${s.auto}`:''}${s.seen?` · ответ смотрел: ${s.seen}`:''}`,80,366);
  if(rl){g.fillStyle='#c4502a';g.fillText(fit('Помощь: '+rl,W-160,F(400,28)),80,410);}
  r.tasks.forEach((t,i)=>{
    const y=430+top+i*rowH,x=r.res[i];
    g.fillStyle='#ffffff';g.strokeStyle='#e3dac8';g.lineWidth=2;g.beginPath();g.roundRect?g.roundRect(60,y,W-120,rowH-24,18):g.rect(60,y,W-120,rowH-24);g.fill();g.stroke();
    const col=x.status===1?'#1f6b52':x.status===2?'#b46f12':'#b2aa9a';
    g.strokeStyle=col;g.lineWidth=6;g.lineCap='round';g.lineJoin='round';g.beginPath();g.arc(124,y+63,30,0,Math.PI*2);g.stroke();
    g.beginPath();if(x.status===1){g.moveTo(110,y+64);g.lineTo(120,y+74);g.lineTo(140,y+52);}else if(x.status===2){g.arc(124,y+63,6,0,Math.PI*2);}else{g.moveTo(112,y+63);g.lineTo(136,y+63);}g.stroke();
    g.fillStyle='#2a2723';g.font=F(600,34);g.fillText(fit(`${i+1}. ${hwTaskName(t)}`,W-300,F(600,34)),180,y+54);
    g.fillStyle='#776f63';g.font=F(400,28);
    g.fillText(x.status?`${hwStatusText(x)} · ${hwModeText(x)} · ${hwTime(x.sec)} · ошибок ${x.err}${ro.hints?` · подсказок ${x.hints}`:''}${x.auto?` · за него ${x.auto}`:''}`:'не решена',180,y+98);
  });
  g.fillStyle='#776f63';g.font=F(400,26);g.fillText('Ссылка на итог — в сообщении с картинкой',80,H-56);
  return await new Promise(res=>c.toBlob(res,'image/png'));
}
// ===== учитель: итог ученика =====
function hwResultPage(r){
  hwOff();showView('hw');
  const s=hwStats(r.res),n=r.tasks.length,v=$('view-hw'),o=hwOptsOf(r);
  const help=[`подсказки ${o.hints?'были':'выключены'}`,`«Шаг за меня» ${o.auto?'был':'выключен'}`,`«Показать ответ» ${o.answer?'был':'выключен'}`,o.mode==='any'?'режим на выбор':`режим только ${hwModeName(o.mode)}`];
  const when=r.at?new Date(r.at).toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}):'';
  v.innerHTML=`<div class="hw-head">
      <p class="hw-kicker">Итог ученика${when?' · '+when:''}</p>
      <h1 class="hw-title">${esc(r.name||'Без имени')}</h1>
      <p class="hw-sub">${esc(r.title||'Задание')}</p>
      <p class="hw-rule">${hwIc('lock')}<span>Помощь: ${help.join(', ')}.</span></p>
    </div>
    <div class="hw-card hw-sum">
      <div class="hw-nums"><span><b>${s.done}</b><small>${hwN(s.done,'решена','решены','решено')} из ${n}</small></span><span><b>${hwTime(s.sec).replace(/ \d+ с$/,'')}</b><small>время</small></span><span><b>${s.err}</b><small>${hwN(s.err,'ошибка','ошибки','ошибок')}</small></span>${o.hints||o.auto?`<span><b>${s.hints+s.auto}</b><small>помощь</small></span>`:''}</div>
    </div>
    <ol class="hw-run hw-res">${r.tasks.map((t,i)=>{const x=r.res[i];return `<li><div class="hw-open">
      <span class="hw-pic">${hwTaskSvg(t)}</span>
      <span class="hw-txt"><b>Задача ${i+1}. ${esc(hwTaskName(t))}</b><small>${esc(hwTaskThru(t))}</small>
        <span class="hw-tags"><i class="${x.status===1?'ok':x.status===2?'seen':'no'}">${hwStatusText(x)}</i>${x.status?`<i>${hwModeText(x)}</i><i>${hwTime(x.sec)}</i><i${x.err?' class="bad"':''}>${x.err} ${hwN(x.err,'ошибка','ошибки','ошибок')}</i>${o.hints?`<i>${x.hints} ${hwN(x.hints,'подсказка','подсказки','подсказок')}</i>`:''}${x.auto?`<i class="bad">${x.auto} ${stepsWord(x.auto)} за ученика</i>`:''}${x.steps?`<i>всего ${x.steps} ${stepsWord(x.steps)}</i>`:''}`:''}</span></span>
      <button class="hw-mini" data-see="${i}" aria-label="Разбор задачи ${i+1}">${hwIc('eye')}</button>
    </div></li>`;}).join('')}</ol>
    <p class="solve-note hw-foot">«Ошибка» — построение, которое тренажёр не принял: отметил пересечение скрещивающихся прямых, параллельных прямых и т. п. «Подсказка» — нажатая кнопка «Подсказка», «шаг за ученика» — «Сделать шаг за меня»; «помощь» — подсказки и шаги за ученика вместе. «По шагам» — ученик видел цель каждого шага, «сам» — строил без неё. Сайт ничего не хранит: итог — в самой ссылке.</p>
    <div class="solve-row"><button class="btn" id="hw-new2">Составить своё задание</button><button class="btn ghost" id="hw-home">На главную</button></div>`;
  v.querySelectorAll('[data-see]').forEach(b=>b.onclick=()=>{const t=r.tasks[+b.dataset.see],x=buildTask(t);if(x.error)return;x.title=hwTaskName(t);startWalk(x);});
  $('hw-new2').onclick=()=>{location.hash='hw-new';};$('hw-home').onclick=()=>goLearn();
}
function hwRoute(h){
  walk=null;
  if(h==='#hw-new'){hwOff();hwBuilding=true;goSolve();return;}
  if(h.startsWith('#hwr=')){const d=HW.decodeResult(h.slice(5),hwDefLabels);return d.error?hwShowError(d.error):hwResultPage(d.result);}
  const m=h.match(/^#hw=([^&]*)(?:&t=(\d+))?$/),code=m?m[1]:'',d=m?HW.decodeSet(code,hwDefLabels):{error:'broken'};
  if(d.error)return hwShowError(d.error);
  const t=m[2]?+m[2]-1:-1;
  if(t>=0&&t<d.set.tasks.length){
    if(hwRun&&hwRun.code===code&&hwRun.i===t&&st){showView('train');renderAll();hwResume();return;}
    return hwStartTask(code,d.set,t);
  }
  hwOff();hwSetPage(code,d.set);
}
// ссылка со страницы для поиска (/sechenie-…/): #task=<base64url JSON {s: фигура, g: условие как в givenOf, t: заголовок}> — сразу разбор
function openTaskLink(code){
  let d=null;try{const b=atob(code.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((code.length+3)%4));d=JSON.parse(new TextDecoder().decode(Uint8Array.from(b,c=>c.charCodeAt(0))));}catch(e){}
  const S=d&&SOLIDS[d.s];let st0=null;
  try{if(S&&Array.isArray(d.g))st0=newState(S,d.g.map(g=>givenOf(S,g)));}catch(e){st0=null;}
  if(!st0){history.replaceState(null,'','#solve');goSolve();return;}
  history.replaceState(null,'','#solve-run');
  startWalk({st:st0,solid:S,solvable:remainingSteps(st0)>=0,title:String(d.t||S.def.title).slice(0,80),turned:false});
}
function goSolve(){
  lesson=null;$('lcard').hidden=true;hwOff();
  showView('solve');renderForm();hwBuildRender();
}

// ---------- песочница: три точки плоскости тянутся пальцем, сечение меняется на глазах ----------
// Рисует тот же drawScene, что и практика: st — обычное состояние newState с тремя данными точками.
const SBX_ORDER=['cube','box','slant','prism','prism4','prism5','prism6','trap','tetra','pyr3','pyr4','pyr5','pyr6','pyrSA','frustum'];
const SBX_SUB={trap:'трапеция',par:'параллелограмм',rect:'прямоугольник',rhomb:'ромб',square:'квадрат','tri-eq':'правильный','hex-reg':'правильный'};
const SBX_SECRET=[['hex-reg','правильный шестиугольник'],['square','квадрат'],['tri-eq','правильный треугольник']];
const sbxMax=S=>Math.min(8,S.faces.length);
const sbxWord=n=>n<5?'стороны':'сторон';
const sbxCap=w=>w[0].toUpperCase()+w.slice(1);
// мини-многоугольник с n сторонами для полоски форм
const sbxPoly=n=>{const pts=Array.from({length:n},(_,k)=>{const a=-Math.PI/2+2*Math.PI*k/n;return `${(12+9*Math.cos(a)).toFixed(1)},${(12.6+9*Math.sin(a)).toFixed(1)}`;}).join(' ');
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="${pts}"/></svg>`;};
const sbxFound=()=>{try{return JSON.parse(store.get('sech-sbx','{}'))||{};}catch(e){return {};}};
function sbxMark(n){const f=sbxFound(),k=sbx.key,a=f[k]||[];if(a.includes(n))return false;a.push(n);f[k]=a;store.set('sech-sbx',JSON.stringify(f));return true;}
// стартовая плоскость: срезать один угол — треугольник у верхней передней вершины с тремя рёбрами
function sbxStart(S){
  const deg=v=>S.edges.filter(e=>e.a===v||e.b===v);
  const vs=Object.keys(S.V).filter(v=>deg(v).length===3).sort((a,b)=>(S.V[b][1]+S.V[b][2])-(S.V[a][1]+S.V[a][2]));
  const v=vs[0]||Object.keys(S.V)[0];
  // доли разные: ровный (правильный) треугольник — секрет альбома, его ученик находит сам
  return deg(v).slice(0,3).map((e,k)=>{const r=[0.35,0.55,0.45][k];return {edge:S.edges.indexOf(e),t:[e.a===v?r:1-r,1],name:'KLM'[k]};});
}
function sbxApply(given,fresh){
  const s=newState(SOLIDS[sbx.key],given);if(!s)return false;
  s.fitRad=0;st=s;sbx.given=given;secShown=true;if(fresh)secBorn=performance.now();
  sbxInfo();return true;
}
function startSandbox(key){
  $('lcard').hidden=true;hwOff();lesson=null;walk=null;ownTask=null;redoOn=null;redoRun=false;dailyOn=null;customSolid=null;presetKey='';presetTitle='';
  if(!menu.hidden){menu.hidden=true;$('btn-menu').setAttribute('aria-expanded','false');}
  const k=key||store.get('sech-sbx-solid','cube');
  sbx={key:SOLIDS[k]?k:'cube',n:0,kind:null,moved:false,okT:0};
  if(location.hash!=='#sandbox')history.replaceState(null,'','#sandbox');
  sbxSolid(sbx.key);
  renderSlide(null);showView('train');sbxSolids();
}
function sbxSolid(k){
  sbx.key=k;store.set('sech-sbx-solid',k);
  sel=null;undo=[];hintHL=null;solved=false;revealed=false;expected=null;sbDrag=null;
  setView0();zoom=1;fitSc=null;labels={};extBorn={};sbx.n=0;
  sbxApply(sbxStart(SOLIDS[k]),true);draw();
  document.querySelectorAll('#sbx-solids [data-sb]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.sb===k));
}
function sbxLeave(){
  if(!sbx)return;sbx=null;sbDrag=null;sel=null;hintHL=null;sbxStale=true;
  document.body.classList.remove('in-sandbox');
  if(location.hash==='#sandbox')history.replaceState(null,'',location.pathname+location.search);
}
// какая сейчас форма: крупно название и число сторон, полоска форм, вопрос-подсказка
function sbxInfo(){
  const T=st.truth,n=T.length,kind=sectionKind(T),changed=n!==sbx.n;
  $('sbx-name').textContent=sbxCap(POLY_NAMES[n]||`${n}-угольник`);
  $('sbx-sides').textContent=`${n} ${sbxWord(n)}${SBX_SUB[kind]?' · '+SBX_SUB[kind]:''}`;
  const isNew=sbxMark(n);
  if(changed&&sbx.n){
    if(MOTION){const b=$('sbx-shape');b.classList.remove('swap');void b.offsetWidth;b.classList.add('swap');}
    haptic('ok');
  }
  // вопрос сбылся: «Есть пятиугольник!» — на мгновение, потом следующий вопрос
  if(isNew&&sbx.ask===n)sbxFlash(`Есть ${POLY_NAMES[n]}! Новая форма найдена`);
  else if(!sbx.okT||performance.now()-sbx.okT>1700)sbxAsk();
  sbx.n=n;sbx.kind=kind;
  sbxPips();
}
const SBX_IC={check:'<path d="M5 12.5l4.2 4.2L19 7"/>',ask:'<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6"/><path d="M12 16.8v.2"/>',
  drag:'<path d="M12 4v16M4 12h16M9 7l3-3 3 3M9 17l3 3 3-3M7 9l-3 3 3 3M17 9l3 3-3 3"/>',star:'<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>'};
// короткая радостная строка на месте вопроса, потом снова вопрос
function sbxFlash(t){sbx.okT=performance.now();const a=$('sbx-ask');a.innerHTML=`${sbxIc('check')}<span>${esc(t)}</span>`;a.classList.add('ok');
  setTimeout(()=>{if(sbx&&performance.now()-sbx.okT>=1700)sbxAsk();},1800);}
const sbxIc=k=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${SBX_IC[k]}</svg>`;
function sbxAsk(){
  if(!sbx)return;const a=$('sbx-ask');a.classList.remove('ok');sbx.ask=0;
  if(!sbx.moved){a.innerHTML=`${sbxIc('drag')}<span>Тяни зелёные точки K, L, M — по ребру, по грани или на другое ребро</span>`;return;}
  const S=SOLIDS[sbx.key],got=sbxFound()[sbx.key]||[];
  for(let n=3;n<=sbxMax(S);n++)if(!got.includes(n)){sbx.ask=n;a.innerHTML=`${sbxIc('ask')}<span>Сможешь получить ${POLY_NAMES[n]}?</span>`;return;}
  // все формы фигуры найдены: у куба есть секреты альбома
  const al=loadJSON('sech-album',{}),sec=sbx.key==='cube'&&SBX_SECRET.find(([k])=>!al[k]);
  a.innerHTML=sec?`${sbxIc('star')}<span>Все формы есть. Секрет: получится ${sec[1]}?</span>`:`${sbxIc('star')}<span>Все формы этой фигуры найдены — попробуй другую</span>`;
}
function sbxPips(){
  const S=SOLIDS[sbx.key],got=sbxFound()[sbx.key]||[],n=st.truth.length,box=$('sbx-pips');
  const want=[];for(let k=3;k<=sbxMax(S);k++)want.push(k);
  if(box.dataset.k!==sbx.key){box.dataset.k=sbx.key;box.innerHTML=want.map(k=>`<span data-n="${k}" title="${sbxCap(POLY_NAMES[k])}">${sbxPoly(k)}<b>${k}</b></span>`).join('');}
  box.querySelectorAll('[data-n]').forEach(p=>{const k=+p.dataset.n;p.classList.toggle('cur',k===n);p.classList.toggle('got',got.includes(k));});
}
function sbxSolids(){
  const box=$('sbx-solids');if(box.dataset.done)return;box.dataset.done='1';
  const name=k=>{const b=document.querySelector(`.menu [data-solid="${k}"]`);return b?b.textContent.trim():SOLID_NAMES[k];};
  box.innerHTML=SBX_ORDER.filter(k=>SOLIDS[k]).map(k=>`<button class="sbx-chip" data-sb="${k}" aria-pressed="${k===sbx.key}"><span class="chip-pic">${typeof SOLIDLOOK!=='undefined'?SOLIDLOOK.svg(k,0,26):''}</span>${esc(name(k))}</button>`).join('');
  box.onclick=e=>{const b=e.target.closest('[data-sb]');if(!b||!sbx||b.dataset.sb===sbx.key)return;sbxSolid(b.dataset.sb);sbxAlbum();
    b.scrollIntoView({block:'nearest',inline:'center',behavior:MOTION?'smooth':'auto'});};
  const cur=box.querySelector('[aria-pressed="true"]');if(cur)requestAnimationFrame(()=>cur.scrollIntoView({block:'nearest',inline:'center'}));
}
const sbxAlbum=()=>{try{const r=albumAdd(true);if(r)sbxFlash(`В альбоме новое: ${r.t.replace('\u00ad','').toLowerCase()} — ${r.got} из ${ALBUM.length}`);}catch(e){}};
// куда встаёт точка под пальцем: ближнее ребро (своё держит крепче), иначе видимая грань, иначе ребро у края
function sbxPlace(x,y,cur){
  const S=st.solid,P=sbProj;if(!P)return null;
  let best=null,near=null;
  S.edges.forEach((e,i)=>{
    const a=P(S.V[e.a]),b=P(S.V[e.b]),vx=b[0]-a[0],vy=b[1]-a[1],L2=vx*vx+vy*vy||1,Lp=Math.sqrt(L2);
    let t=Math.max(0.03,Math.min(0.97,((x-a[0])*vx+(y-a[1])*vy)/L2));
    // удобные доли ребра притягивают: середина, трети, четверти
    for(const f of [1/2,1/3,2/3,1/4,3/4])if(Math.abs(t-f)*Lp<7){t=f;break;}
    const d=Math.hypot(a[0]+vx*t-x,a[1]+vy*t-y),own=cur.edge===i,sc=d-(own?14:0);
    if(d<(own?38:22)&&(!best||sc<best.sc))best={edge:i,t,sc};
    if(!near||sc<near.sc)near={edge:i,t,sc};
  });
  if(best)return {edge:best.edge,t:[best.t,1],name:cur.name};
  for(let fi=0;fi<S.faces.length;fi++){if(!sbVis||!sbVis[fi])continue;
    const f=S.faces[fi],P0=f.pts[0],P1=f.pts[1],Pn=f.pts[f.pts.length-1],q=P(P0),A=P(P1),B=P(Pn);
    const ax=A[0]-q[0],ay=A[1]-q[1],bx=B[0]-q[0],by=B[1]-q[1],det=ax*by-ay*bx;if(Math.abs(det)<1e-6)continue;
    const u=((x-q[0])*by-(y-q[1])*bx)/det,v=(ax*(y-q[1])-ay*(x-q[0]))/det;
    const p=add(P0,add(mul(sub(P1,P0),u),mul(sub(Pn,P0),v)));
    if(insideFace(f,p))return {face:fi,uv:[u,v],name:cur.name};
  }
  return near?{edge:near.edge,t:[near.t,1],name:cur.name}:null;
}
const sbxSame=(a,b)=>a.edge!=null?b.edge===a.edge&&Math.abs(a.t[0]-b.t[0])<1e-9:b.face===a.face&&Math.abs(a.uv[0]-b.uv[0])+Math.abs(a.uv[1]-b.uv[1])<1e-9;
function sbxStep(){
  sbRaf=0;if(!sbx||!sbDrag||!sbPend)return;
  const g=sbx.given,cur=g[sbDrag.gi],nw=sbxPlace(sbPend.x+sbDrag.ox,sbPend.y+sbDrag.oy,cur);sbPend=null;
  if(nw&&!sbxSame(cur,nw)){const next=g.slice();next[sbDrag.gi]=nw;
    // плоскость не получилась (три точки на одной прямой или в одной грани) — точка просто стоит
    if(sbxApply(next)){sbx.moved=true;sel={t:'p',i:sbDrag.pi};hintHL=nw.edge!=null?{points:[],lines:[nw.edge]}:null;}}
  drawNow();
}
const sbxHit=(x,y,touch)=>{let best=-1,bd=touch?30:16;
  for(const p of screenPts){if(p.hid||st.points[p.i].kind!=='given')continue;const d=Math.hypot(p.x-x,p.y-y);if(d<bd){bd=d;best=p.i;}}return best;};
cv.addEventListener('pointerdown',e=>{
  if(!sbx||!st)return;
  if(e.isPrimary){ptrs.clear();if(sbDrag&&sbDrag.id!==e.pointerId)sbDrag=null;} // касания, которые система оборвала
  if(sbDrag){e.stopImmediatePropagation();return;}
  if(ptrs.size)return; // второй палец — масштаб, как обычно
  const i=sbxHit(e.offsetX,e.offsetY,e.pointerType!=='mouse');if(i<0)return; // мимо точки — вращение
  e.stopImmediatePropagation();e.preventDefault();cv.setPointerCapture(e.pointerId);
  const s=screenPts.find(p=>p.i===i);
  sbDrag={id:e.pointerId,pi:i,gi:st.given.findIndex(g=>g.name===st.points[i].name),ox:s.x-e.offsetX,oy:s.y-e.offsetY};
  vYaw=vPitch=0;tYaw=yaw;tPitch=pitch;sel={t:'p',i};hover=null;mouse=null;cv.style.cursor='grabbing';draw();
},true);
cv.addEventListener('pointermove',e=>{
  if(!sbx)return;
  if(sbDrag){if(e.pointerId!==sbDrag.id)return;e.stopImmediatePropagation();
    sbPend={x:e.offsetX,y:e.offsetY};if(!sbRaf)sbRaf=requestAnimationFrame(sbxStep);return;}
  if(down||pinch||ptrs.size)return; // вращение и масштаб — обычным кодом
  e.stopImmediatePropagation();
  const i=e.pointerType==='mouse'?sbxHit(e.offsetX,e.offsetY,false):-1,h=i>=0?{t:'p',i}:null;
  cv.style.cursor=h?'grab':'';
  if((hover&&hover.i)!==(h&&h.i)){hover=h;draw();}
},true);
const sbxUp=e=>{
  if(!sbx)return;
  if(sbDrag&&e.pointerId===sbDrag.id){e.stopImmediatePropagation();
    if(sbRaf){cancelAnimationFrame(sbRaf);sbxStep();}
    sbDrag=null;sel=null;hintHL=null;cv.style.cursor='';sbxAlbum();if(sbx.moved)sbxPips();draw();return;}
  if(down&&!down.moved)down.stop=true; // в песочнице касание мимо точек ничего не строит
};
cv.addEventListener('pointerup',sbxUp,true);
cv.addEventListener('pointercancel',sbxUp,true);
// клавиши задачи (отменить, подсказка) в песочнице не нужны; масштаб и «вернуть вид» остаются
document.addEventListener('keydown',e=>{
  if(!sbx||$('view-train').hidden||(e.target.closest&&e.target.closest('input,select,textarea')))return;
  if(!['+','=','-','_','0'].includes(e.key)||e.ctrlKey||e.metaKey)e.stopImmediatePropagation();
},true);
$('sbx-rand').onclick=()=>{
  if(!sbx)return;const S=SOLIDS[sbx.key],E=S.edges.length,cur=st.truth.length;
  let pick=null;
  for(let k=0;k<60;k++){
    const es=[];while(es.length<3){const i=Math.floor(Math.random()*E);if(!es.includes(i))es.push(i);}
    const g=es.map((i,j)=>({edge:i,t:[0.15+0.7*Math.random(),1],name:'KLM'[j]})),s=newState(S,g);
    if(!s)continue;pick=g;if(s.truth.length!==cur)break;
  }
  if(pick){sbx.moved=true;sbxApply(pick,true);sbxAlbum();draw();}
};
$('sbx-reset').onclick=()=>{if(!sbx)return;sbxApply(sbxStart(SOLIDS[sbx.key]),true);$('btn-view').click();draw();};
const sbxGo=()=>{if(location.hash==='#sandbox')startSandbox();else location.hash='sandbox';};
$('tile-sandbox').onclick=sbxGo;
$('menu-sandbox').onclick=sbxGo;

// ---------- views: Обучение / Практика / Разбор / Теория ----------
// the drawing takes exactly the screen left between the header and the tabs
const setTopH=()=>document.documentElement.style.setProperty('--toph',document.querySelector('.top').offsetHeight+'px');
addEventListener('resize',setTopH);
function showView(v){
  $('view-learn').hidden=v!=='learn';$('view-train').hidden=v!=='train';$('view-class').hidden=v!=='class';$('view-theory').hidden=true;$('view-solve').hidden=v!=='solve';$('view-tasks').hidden=v!=='tasks';$('view-hw').hidden=v!=='hw';
  const tab=v==='tasks'?'train':v==='train'?(lesson?(lesson.drill?'train':'learn'):walk||ownTask?'solve':hwRun?'':'train'):v==='hw'||v==='class'?'':v;
  ['learn','train','solve'].forEach(t=>$('tab-'+t).setAttribute('aria-pressed',tab===t));
  // practice-only controls
  const practice=v==='train'&&!lesson&&!walk&&!ownTask;
  $('mode-seg').hidden=$('btn-menu').hidden=!practice;
  if(sbx)$('mode-seg').hidden=true;
  document.body.classList.toggle('in-sandbox',v==='train'&&!!sbx);
  if(v==='train'&&hwRun&&!lesson)$('mode-seg').hidden=false;
  document.body.classList.toggle('in-hw',v==='hw'||(v==='train'&&!!hwRun));
  $('btn-exit').hidden=!lesson&&!hwRun;$('btn-answer').hidden=!!lesson||!!walk;
  $('btn-exit').textContent=lesson&&lesson.drill?'К выбору темы':hwRun&&!lesson?'К списку задач':'Выйти к урокам';
  // a lesson takes the whole screen: no header, no tabs — only the drawing, the step and a way out
  document.body.classList.toggle('focus',v==='train'&&!!lesson);
  document.body.classList.toggle('in-train',v==='train');
  if(v==='train')setTopH(); // высота шапки нужна только чертежу
  if(v!=='train')document.body.classList.remove('try-mode','demo-mode'); // меню прячет только вступление
  if(v==='learn')renderLearn();if(v==='tasks')renderTasks();
  window.scrollTo(0,0);
  if(v==='train')requestAnimationFrame(draw);
}
function goLearn(){hwOff();$('lcard').hidden=true;lesson=null;walk=null;ownTask=null;history.replaceState(null,'','#learn');showView('learn');}
function startDaily(){
  if(flatDaily())return startDrill(null,true);
  redoOn=null;redoRun=false;hwOff();
  $('lcard').hidden=true;lesson=null;walk=null;ownTask=null;customSolid=null;presetKey='';
  history.replaceState(null,'',location.pathname+location.search);
  const d=dailyTask();bankCur=null;solidKey=d.key;loadTask(d.given);dailyOn=dayKey();presetTitle='Задача дня';
  showView('train');renderAll();
}
// ---------- first visit: three short questions, then straight into lesson 1 ----------
const OI={
  solid:'<path d="M4 8l9 2v11l-9-3zM13 10l7-3v10l-7 4M4 8l8-4 8 3"/>',
  exam:'<path d="M5 4h11l3 3v13H5z"/><path d="M9 11l2 2 4-4M9 17h6"/>',
  school:'<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11.5V16c3 2 7 2 10 0v-4.5"/>',
  fun:'<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  new:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  some:'<path d="M4 20l6-14 4 9 2-4 4 9z"/>',
  sure:'<path d="M5 12l4 4 10-10"/>'
};
// один вопрос: что учим. Цель дня и входной тест — на главной
const ONB_TRACK={key:'sech-track',title:'Что учим?',sub:'Потом можно поменять на главной.',opts:COURSES.TRACKS.map(t=>[t.id,t.tab,/^g/.test(t.id)?t.title:'Готовлюсь к '+t.tab,t.sub])};
let onbI=0;const onbAns={};
const ONB=[ONB_TRACK];
function showOnb(i){
  onbI=i;const q=ONB[i];$('onb').hidden=false;
  $('onb-fill').style.width=`${(i+1)/ONB.length*100}%`;
  $('onb-count').textContent=ONB.length>1?`Вопрос ${i+1} из ${ONB.length}`:'';$('onb-count').hidden=ONB.length<2;$('onb-fill').parentNode.style.visibility=ONB.length<2?'hidden':'';
  $('onb-title').textContent=q.title;$('onb-sub').textContent=q.sub;
  $('onb-back').style.visibility=i?'visible':'hidden';
  $('onb-opts').innerHTML=q.opts.map(([v,ic,t,s])=>`<button class="onb-opt" data-v="${v}" aria-pressed="${onbAns[q.key]===v}"><span class="onb-ic">${!OI[ic]?`<b${ic.length>2?' class="onb-w"':''}>${ic}</b>`:`<svg viewBox="0 0 24 24">${OI[ic]}</svg>`}</span><span><b>${esc(t)}</b><small>${esc(s)}</small></span></button>`).join('');
  $('onb-opts').querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{onbAns[q.key]=b.dataset.v;
    $('onb-opts').querySelectorAll('[data-v]').forEach(x=>x.setAttribute('aria-pressed',x===b));$('onb-go').disabled=false;});
  $('onb-go').disabled=!onbAns[q.key];
  const last=i===ONB.length-1;
  $('onb-go').textContent=!last?'Дальше':'Начать первый урок';
  const c=$('onb').querySelector('.onb-in');c.classList.remove('in');void c.offsetWidth;c.classList.add('in');
}
function closeOnb(go){
  $('onb').hidden=true;store.set('sech-onb','1');store.set('sech-tour-done','1');
  for(const k in onbAns)store.set(k,onbAns[k]);
  if(onbAns['sech-track'])store.set('sech-aim',onbAns['sech-track']==='ege'?'exam':'school');
  renderLearn();
  if(go){const n=nextIn(curTrack());location.hash='lesson-'+((n<0?COURSES.trackLessons(curTrack())[0]:n)+1);}
}
$('onb-go').onclick=()=>onbI<ONB.length-1?showOnb(onbI+1):closeOnb(true);
$('onb-back').onclick=()=>onbI&&showOnb(onbI-1);
$('onb-skip').onclick=()=>closeOnb(false);
// ---------- «Практика»: выбор темы и задачи без конца (виды — js/practice.js) ----------
const drillN=()=>{const o=loadJSON('sech-drill',{});return k=>o[LEVELS[k].title]||0;};
function goTasks(){$('lcard').hidden=true;if(sbx)sbxLeave();hwOff();lesson=null;walk=null;ownTask=null;history.replaceState(null,'','#tasks');showView('tasks');}
function renderTasks(){
  const tr=curTrack(),L=PRACTICE.levels(tr),n=drillN(),word=c=>c?`Решено: ${c}`:'';
  trackSeg($('tasks-seg'),renderTasks);
  const row=(id,icon,t,sub)=>`<button type="button" class="succ-line task-row" data-go="${id}"><span class="task-ic" aria-hidden="true">${icon}</span><span class="line-t"><b>${esc(t)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span><svg class="ic line-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
  const cut=`<svg viewBox="0 0 24 24" class="ic"><path d="M4 8.5l8-4.5 8 4.5v7L12 20l-8-4.5z"/><path d="M6.5 13.2l6.8-5.6 4.4 6.6z" class="sbx-ic-cut"/></svg>`;
  let h='';
  if(tr.id==='g10')h+=row('cut',cut,'Построение сечений','По шагам или самому');
  tr.L.forEach(k=>{
    if(PRACTICE.has(k)){const [a,b]=COURSES.label(k,tr);h+=row(k,COURSES.icon(k,0,34),b,[tr.ex&&a?a.split(',')[0]:'',word(n(k))].filter(Boolean).join('. '));}
    else if(LEVELS[k].title==='Задание 14 ЕГЭ')h+=row('cut',cut,'Построение сечений','Задание 14. По шагам или самому')+row('exam',cut,'Режим ЕГЭ','Задание 14 на время, с баллами');});
  $('tasks-list').innerHTML=h;$('tasks-title').textContent=tr.list;
  $('tasks-mix').onclick=()=>startDrill(L);
  $('tasks-list').querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{const g=b.dataset.go;g==='cut'?goPractice():g==='exam'?startExam():startDrill([+g]);});
}
// в 10–11 классе задача дня — построение сечения, в остальных путях — задача с числом
const flatDaily=()=>curTrack().id!=='g10';
function dailyStep(){
  const tr=curTrack(),day=dayKey(),key=day+'|'+tr.id,sv=loadJSON('sech-daily-flat',{}),by=sv.day===day&&sv.by||{}; // у каждого пути своя задача на весь день
  if(by[tr.id])return by[tr.id];
  const rnd=seeded('sech-'+key),pool=PRACTICE.levels(tr).flatMap(k=>PRACTICE.inTrack(k,tr)).filter(x=>x.type==='number');
  for(let t=0;t<20;t++){const x=pool[Math.floor(rnd()*pool.length)],g=CALC.make([].concat(x.calc)[0],rnd,x.kinds);
    if(g&&!g.options&&g.pic&&!g.draw&&(!x.short||shortNum(g))){const y={...x,made:g};by[tr.id]=y;store.set('sech-daily-flat',JSON.stringify({day,by}));return y;}}
  return PRACTICE.pick(PRACTICE.levels(tr),Math.random,tr);
}
function startDrill(L,daily,kind){
  const x=daily?dailyStep():kind&&PRACTICE.kinds(L[0]).find(s=>[].concat(s.calc)[0]==='pc_'+kind)||PRACTICE.pick(L,Math.random,curTrack());L=L||[x.level];
  const base=LESSONS.find(l=>l.solid==='cube');
  const def={title:daily?'Задача дня':L.length>1?curTrack().title:LEVELS[L[0]].title,level:x.level,solid:'cube',given:base.given,hideGivens:true,noTrig:x.noTrig,steps:[x]};
  beginRun({i:-1,def,step:0,finished:false,results:[],secDone:false,drill:{L,n:1,daily:!!daily}},def.given,daily?'#daily':'#tasks');
}
// 5 задач в день бесплатно: задача засчитывается, когда ученик взялся её решать
function drillPay(){
  if(!lesson||!lesson.drill||lesson.drill.daily||lesson.drill.paid)return true;
  if(typeof SECH_PAY!=='undefined'&&!SECH_PAY.task())return false;
  return lesson.drill.paid=true;
}
function drillDone(ok){
  const D=lesson.drill;if(D.done)return;D.done=true;D.ok=ok;if(!ok)return;
  if(D.daily&&store.get('sech-daily-done','')===dayKey())return; // задача дня засчитывается один раз
  const o=loadJSON('sech-drill',{}),t=LEVELS[lesson.def.level].title;o[t]=(o[t]||0)+1;store.set('sech-drill',JSON.stringify(o));
  solvedCount++;store.set('sech-solved',solvedCount);addActivity(D.daily?'daily':'task');window.SECH_GOAL&&SECH_GOAL('task_solved');
}
function drillNext(){
  const D=lesson.drill;
  if(D.daily)return showCard({stamp:D.ok?'Решено':'',count:'Задача дня',title:D.ok?'Готово!':'Разобрали',paras:[D.ok?'Новая задача дня будет завтра.':'Решение понятно? Попробуй такую же задачу с другими числами.'],
    go:'Решать ещё',onGo:()=>startDrill([lesson.def.level]),alt:'На главную',onAlt:goLearn});
  const x=PRACTICE.pick(D.L,Math.random,curTrack());
  Object.assign(D,{n:D.n+1,done:false,ok:false,paid:false});
  Object.assign(lesson,{step:0,numAt:null,gaveUp:false,answered:null});
  Object.assign(lesson.def,{level:x.level,noTrig:x.noTrig,steps:[x]});
  setFeedback('','');enterStep();renderAll();
}
function goPractice(){
  $('lcard').hidden=true;
  const wasLesson=!!lesson||!!walk||!!ownTask||!!hwRun||!!sbx||sbxStale;if(sbx)sbxLeave();hwOff();lesson=null;walk=null;ownTask=null;
  history.replaceState(null,'',location.pathname+location.search+'#practice'); // практика со своим адресом: пустой адрес теперь всегда главная
  if(wasLesson||!st||st.borrowed)newTask();
  showView('train');renderAll();
}
function route(){
  const h=location.hash,m=h.match(/^#lesson-(\d+)$/);
  if(h==='#theory'){openRules();return;}
  if(h.startsWith('#hw=')||h.startsWith('#hwr=')||h==='#hw-new'){hwRoute(h);return;}
  if(/^#(class|join)/.test(h)&&typeof SECH_ACC!=='undefined'){hwOff();showView('class');SECH_ACC.route(h);return;}
  if(h.startsWith('#task=')){openTaskLink(h.slice(6));return;}
  if(h.startsWith('#solve-text=')){let t='';try{t=decodeURIComponent(h.slice(12));}catch(e){}history.replaceState(null,'','#solve');goSolve();$('solve-text').value=t;if(t)$('solve-read').click();return;}
  if(h==='#solve'){goSolve();return;}
  if(h==='#solve-try'){if(ownTask){showView('train');renderAll();}else goSolve();return;}
  if(h==='#solve-run'){if(walk){showView('train');renderAll();}else goSolve();return;}
  if(h==='#learn'){lesson=null;showView('learn');return;}
  // адрес пути (#8-klass, #oge…); прежние адреса разделов (#planimetria, #stereometria) ведут в классы — на них есть ссылки
  {const id={'#planimetria':/^g[789]$/.test(curTrack().id)?curTrack().id:'g7','#stereometria':'g10'}[h],c=id?COURSES.track(id):COURSES.TRACKS.find(t=>t.hash===h);if(c){lesson=null;openTrack(c.id);return;}}
  if(h==='#sandbox'){if(sbx){showView('train');draw();}else startSandbox();return;}
  if(m&&LESSONS[+m[1]-1]){if(!lesson||lesson.i!==+m[1]-1)startLesson(+m[1]-1);return;}
  if(h==='#test'){if(!lesson||!lesson.placement)startPlacement();return;}
  if(h==='#review'){if(!lesson||!lesson.review)startReview();return;}
  // #tasks=15 — сразу задачи этого задания ОГЭ, #tasks=15-15sin — первой задача этого вида (ссылки со страниц для поиска)
  {const n=h.match(/^#tasks=(\d+)(?:-(\w+))?$/),t=n&&COURSES.track('oge'),k=t?t.L.find(k=>{const e=t.ex(k);return e&&e[0]===+n[1]&&PRACTICE.has(k);}):null;if(k!=null){store.set('sech-track','oge');startDrill([k],false,n[2]);return;}if(n){goTasks();return;}}
  if(h==='#tasks'){if(!lesson||!lesson.drill)goTasks();return;}
  if(h==='#exam'){if(!lesson||!lesson.def.exam){lesson=null;showView('learn');startExam();}return;}
  if(h==='#daily'){if(!lesson||!lesson.drill)startDaily();return;}
  goPractice();
}
$('tab-learn').onclick=()=>{location.hash='learn';};
// логотип в шапке — тоже путь на главную (как «Главная» в меню); уже на главной — плавно наверх
$('logo-home').onclick=e=>{e.preventDefault();if(location.hash==='#learn'||location.hash===''&&!$('view-learn').hidden)scrollTo({top:0,behavior:MOTION?'smooth':'auto'});else location.hash='learn';};
$('tab-train').onclick=goTasks;
// шпаргалка «Правила» — поверх задачи или урока, без отдельной вкладки
function openRules(){const r=$('view-theory');r.hidden=false;r.scrollTop=0;$('rules-close').focus();}
function closeRules(){$('view-theory').hidden=true;if(location.hash==='#theory')history.replaceState(null,'',location.pathname+location.search);}
$('btn-rules').onclick=()=>{closeMore();openRules();};
$('rules-close').onclick=closeRules;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('view-theory').hidden)closeRules();});
// the tab returns to an unfinished walkthrough or own attempt instead of throwing it away
$('tab-solve').onclick=()=>{location.hash=walk?'solve-run':ownTask?'solve-try':'solve';};
window.addEventListener('hashchange',route);
const ex=$('btn-example');if(ex)ex.onclick=()=>{goPractice();loadPreset('theory');};

window.addEventListener('resize',draw);
new ResizeObserver(draw).observe(cv);
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',themeChanged);
new MutationObserver(themeChanged).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
{const f=()=>{labelW.clear();draw();};if(document.fonts){document.fonts.ready.then(f);document.fonts.addEventListener&&document.fonts.addEventListener('loadingdone',f);}}
// first visit: open the course; later visits keep whatever the link says
if(!location.hash)history.replaceState(null,'','#learn'); // sechenia.ru без адреса раздела — всегда главная (раньше открывалась практика)
// a link with a teacher's task opens the task at once: the welcome and the questions wait for a usual visit
const hwLink=/^#(hw|task=|solve-text=|practice)/.test(location.hash); // пришёл по ссылке с задачей — сразу к делу, без приветствия
const firstVisit=!hwLink&&!lessonsDone().length&&store.get('sech-visited','')!=='1'&&store.get('sech-onb','')!=='1';
if(!hwLink)store.set('sech-visited','1');
document.querySelectorAll('[data-arrow]').forEach(b=>b.insertAdjacentHTML('beforeend',ICON_ARROW));
route();
// задача практики нужна не на главной: готовим её, когда страница уже показана
if(!st)(window.requestIdleCallback||(f=>setTimeout(f,400)))(()=>{if(!st)newTask();},{timeout:1500});
// the demo of the welcome screen: the real walkthrough of a short task, driven by the scroll
window.SECH_DATA={STAGES,ALBUM};
window.SECH_HOME=()=>{document.body.classList.remove('try-mode','demo-mode');goLearn();scrollTo(0,0);};
window.SECH_DEMO={start(){form.solid='cube';form.labels=solidDefLabels('cube');form.kind=null;
    // короткий пример: соединить точки, провести параллельную, отметить вершину — главное за 4 шага
    form.points=[{name:'K',kind:'edge',a:'A',b:'A1',p:1,q:1},{name:'L',kind:'edge',a:'B',b:'B1',p:1,q:2},{name:'M',kind:'edge',a:'C',b:'C1',p:2,q:1}];
    const b=buildTask({solid:form.solid,labels:form.labels,points:form.points});if(b.error)return 0;b.title='Куб ABCDA1B1C1D1';
    document.body.classList.add('try-mode','demo-mode');startWalk(b);return walk&&walk.solvable?walk.acts.length:0;},
  go(k){if(walk&&walk.solvable&&k!==walk.k)walkGo(k,k>walk.k);},
  stop(){walk=null;document.body.classList.remove('demo-mode','try-mode');}};
// the try-out of the welcome screen: a real drawing, a real (very easy) task, guided step by step
window.SECH_TRY=onDone=>{
  const def={title:'Первое сечение',level:0,solid:'cube',given:[['B1','A1',[2,3],'K'],['B1','C1',[2,3],'L'],['B1','B',[1,3],'M']],
    steps:[{type:'line',pts:['K','L'],text:'Соедини K и L',hint:'Обе точки в верхней грани. Нажми K, потом L.',ok:'Верно! Это первая сторона сечения.',hl:{points:['K','L']}},
      {type:'line',pts:['L','M'],text:'Теперь L и M',hint:'Они лежат в правой грани BB1C1C.',ok:'Верно! Ещё одна сторона.',hl:{points:['L','M']}},
      {type:'line',pts:['M','K'],text:'Замкни: соедини M и K',hint:'M и K — в передней грани.',ok:'Сечение построено!',hl:{points:['M','K']}}]};
  document.body.classList.add('try-mode');
  showView('train');beginRun({i:-1,def,step:0,finished:false,secDone:false,results:[],intro:true,onDone},def.given,'#try');
  // safety net: the triangle is closed but the try-out still waits (whatever stopped it) — finish it a moment later
  const run=lesson;let seen=0;
  const watch=setInterval(()=>{if(lesson!==run||run.finished){clearInterval(watch);return;}
    try{if(run.step>=1&&!run.pending&&st&&isSolved(st)&&!sideMissing()){if(++seen>=2){clearInterval(watch);run.step=run.def.steps.length-1;advanceStep(true);}}else seen=0;}catch(e){clearInterval(watch);}},400);
};
// ---------- пункт а задания 14: обоснование и режим ЕГЭ (вопросы — js/justify.js) ----------
let examTimer=null;
const examClock=()=>{const s=Math.max(0,Math.round((Date.now()-(lesson&&lesson.examStart||Date.now()))/1000));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;};
// отношение для ответа: 1,5 → «3 : 2»
function ratioWords(v){for(let q=1;q<=60;q++){const p=v*q;if(Math.abs(p-Math.round(p))<1e-6)return `${Math.round(p)} : ${q}`;}return String(Math.round(v*1000)/1000).replace('.',',');}
// задача практики решена: обоснуй каждый шаг своего построения
function startJustify(){
  if(typeof SECH_PAY!=='undefined'&&!SECH_PAY.feature('justify'))return;
  if(!st||!isSolved(st)||lesson||typeof JUSTIFY==='undefined')return;
  const saved=cloneState(st);saved.fitRad=st.fitRad;
  const def={title:'Обоснование построения',solid:solidKey,given:st.given,justifyRun:true,steps:[{type:'justify'}]};
  redoOn=null;redoRun=false;hwOff();walk=null;
  lesson={i:-1,def,step:0,finished:false,secDone:true,results:[]};
  // the solid stays whole: the construction is what the questions are about
  setView0();st=saved;setFeedback('','');enterStep();showView('train');renderAll();
}
function finishJustify(){
  const R=lesson.results,ok=R.filter(r=>r.ok).length,n=R.length;
  renderAll();
  showCard({stamp:ok===n?'Обосновано':'',count:`Обоснование: с первой попытки ${ok} из ${n}`,title:ok===n?'Пункт а — на балл':'Почти: проверь записи ниже',
    paras:['Так этот пункт записывают в решении:',...R.map((r,k)=>`${k+1}. ${r.x.phrase}.`)],
    go:'Следующая задача',onGo:()=>{lesson=null;goPractice();newTask();renderAll();},alt:'Закрыть',onAlt:()=>{}});
}
// режим ЕГЭ: а) построй и обоснуй, б) отношение, в котором сечение делит ребро. Таймер, без подсказок
function startExam(){
  if(typeof SECH_PAY!=='undefined'&&!SECH_PAY.feature('exam'))return;
  const e=typeof JUSTIFY!=='undefined'&&JUSTIFY.exam();if(!e)return goPractice();
  const nm=e.given.map(g=>g.name).join('');
  const def={title:'Задание 14 · режим ЕГЭ',solid:e.solid,given:e.given,exam:true,steps:[
    {type:'solve',free:true,text:`а) Построй сечение плоскостью ${nm}`,ok:'Сечение построено.'},
    {type:'justify'},
    {type:'number',ratio:true,help:'Пиши отношение: 3 : 2 или 3/2.',value:e.value,text:'б) Найди отношение',label:`б) В каком отношении плоскость ${nm} делит ребро ${fmt(e.edge)}, считая от точки ${fmt(e.from)}?`}]};
  clearInterval(examTimer);
  beginRun({i:-1,def,step:0,finished:false,secDone:false,results:[]},def.given,'#exam');
  const S=st.solid,conds=st.given.map(g=>`${g.name} ${ratioText(g)}`);
  showCard({count:'Режим ЕГЭ · задание 14',title:fmt(S.def.title),
    paras:[`Точки: ${conds.join('; ')}.`,`а) Постройте сечение плоскостью ${nm} и обоснуйте построение. б) В каком отношении плоскость ${nm} делит ребро ${fmt(e.edge)}, считая от точки ${fmt(e.from)}?`,
      'Как на экзамене: подсказок и «шага за меня» нет, ответ — с одной попытки. Пункт а — 1 балл (построение и обоснование), пункт б — 2 балла.'],
    go:'Начать',onGo:()=>{lesson.examStart=Date.now();clearInterval(examTimer);examTimer=setInterval(()=>{const c=$('exam-clock');if(!lesson||!lesson.def.exam||lesson.finished){clearInterval(examTimer);return;}if(c)c.textContent=examClock();else renderAll();},1000);renderAll();},
    alt:'Назад',onAlt:goPractice});
}
function finishExam(){
  clearInterval(examTimer);
  const R=lesson.results,built=R.some(r=>r.type==='solve'&&r.ok),js=R.filter(r=>r.x&&r.x.justify),jOk=js.filter(r=>r.ok).length,num=R.find(r=>r.type==='number');
  const a=built&&js.length&&jOk===js.length?1:0,b=num&&num.ok?2:0,nx=lesson.def.steps.find(x=>x.type==='number');
  const secs=Math.round((Date.now()-(lesson.examStart||Date.now()))/1000),time=`${Math.floor(secs/60)} мин ${secs%60} с`;
  const wrong=js.filter(r=>!r.ok).map(r=>`• ${r.x.phrase}.`);
  if(a+b){solvedCount++;store.set('sech-solved',solvedCount);addActivity('task');}
  renderAll();
  showCard({stamp:a+b===3?'3 балла':'',count:`Режим ЕГЭ · время ${time}`,title:`${a+b} из 3 баллов`,
    paras:[`а) Построение: ${built?'верно':'не построено'}. Обоснование: ${js.length?`${jOk} из ${js.length} шагов верно`:'не проверялось'}. ${a?'+1 балл.':'0 баллов: нужно и построить, и обосновать каждый шаг.'}`,
      `б) ${b?'Ответ верный: +2 балла.':`Ответ неверный: 0 баллов.${lesson.examAnswer!=null?` Твой ответ: ${ratioWords(lesson.examAnswer)}.`:''}`} Правильный ответ: ${ratioWords(nx.value)}.`,
      ...(wrong.length?['Как надо было обосновать:',...wrong]:[])],
    go:'Ещё задача',onGo:startExam,alt:'К практике',onAlt:goPractice});
}
$('btn-justify').onclick=startJustify;
{const b=$('exam-start');if(b)b.onclick=()=>{$('menu').hidden=true;startExam();};}
// first visit: the short story of the site, then the three questions
if(typeof WELCOME!=='undefined'&&(new URLSearchParams(location.search).get('intro')==='w'||(firstVisit&&WELCOME.should())))WELCOME.show(()=>{if(firstVisit){showOnb(0);const o=$('onb');o.classList.remove('soft');void o.offsetWidth;o.classList.add('soft');setTimeout(()=>o.classList.remove('soft'),900);}});
else if(firstVisit)showOnb(0);
CITY.snow();
}
