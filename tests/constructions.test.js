// Верные построения разными способами: тренажёр не отклоняет ни одного и не считает ошибкой, а решатель продолжает с любого места.
// Запуск: node tests/constructions.test.js [задач на фигуру=25] [номер части] [частей]
const C=require('../js/core.js');
const per=+(process.argv[2]||25),part=+(process.argv[3]||0),parts=+(process.argv[4]||1);
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
const fails=new Map(),fail=(k,m)=>{const f=fails.get(m)||{n:0,where:k};f.n++;fails.set(m,f);};
const len=a=>Math.hypot(...a);
const snapOf=st=>({np:st.points.length,nl:st.lines.length,ext:[...st.ext]});
// один ход: ход обязан пройти, а оценка — быть понятной
function step(st,a,where){
  const snap=snapOf(st),r=C.runAction(st,a);
  if(!r.ok)return fail(where,'ход отклонён: '+r.msg.replace(/[A-Z][₁′]*/g,'•')),false;
  const j=C.judgeBuild(st,snap);if(typeof j.good!=='boolean'||typeof j.note!=='string')fail(where,'нет оценки хода');
  return true;
}
function finish(st,where){
  for(let n=0;n<80;n++){const a=C.nextAction(st);
    if(!a)return fail(where,'решатель встал после построений ученика'),false;
    if(a.type==='done')return true;
    if(!C.runAction(st,a).ok)return fail(where,'решатель сделал неверный ход'),false;}
  return fail(where,'решатель ходит по кругу'),false;
}
// случайный верный ход ученика
function randomMove(st,R){
  const P=st.points.length,L=st.lines.length,k=R();
  if(k<0.45){const i=Math.floor(R()*P),j=Math.floor(R()*P);if(i===j||C.findLine(st,st.points[i].p,st.points[j].p)>=0)return null;return {type:'line',args:[i,j]};}
  if(k<0.8){const i=Math.floor(R()*L),j=Math.floor(R()*L);if(i===j)return null;const r=C.lineInter(st.lines[i],st.lines[j]);
    if(r.type!=='point'||len(r.p)>12||C.findPoint(st,r.p)>=0)return null;return {type:'cross',args:[i,j]};}
  if(k<0.9){const i=Math.floor(R()*L),l=st.lines[i];return l.kind==='edge'&&!st.ext.includes(l.edge)?{type:'ext',args:[i]}:null;}
  const i=Math.floor(R()*P),j=Math.floor(R()*L),p=st.points[i].p,q=C.add(p,st.lines[j].d);
  return C.findLine(st,p,q)>=0?null:{type:'par',args:[i,j]};
}
let tasks=0,moves=0,inner=0;
Object.keys(C.SOLIDS).forEach((key,ki)=>{
  if(ki%parts!==part)return;
  const R=rng(1000+ki*77);
  for(let t=0;t<per;t++){
    const given=C.makeTask(key,t%3,R);if(!given)continue;tasks++;
    // 1. ученик строит как попало (но верно), потом решатель доводит до конца
    const st=C.newState(C.SOLIDS[key],given);
    for(let n=0,m=2+Math.floor(R()*10);n<m*6&&m>0;n++){const a=randomMove(st,R);if(!a)continue;m--;moves++;if(!step(st,a,key))break;}
    finish(st,key);
    // 2. только метод внутреннего проектирования (способ из отзыва учителя)
    const s2=C.newState(C.SOLIDS[key],given);
    for(let n=0;n<60;n++){const a=C.innerProjection(s2);if(!a)break;inner++;if(!step(s2,a,key+' (проектирование)'))break;}
    finish(s2,key+' (проектирование)');
  }
});
// задачи уроков: точки в гранях, на продолжениях рёбер, плоскость ∥ прямой или плоскости
const {GEN}=require('../js/lessons.js');
Object.keys(GEN).forEach((g,gi)=>{
  if(gi%parts!==part)return;const R=rng(5000+gi*31);
  for(let t=0;t<Math.ceil(per/3);t++){
    const x=C.makeSkillTask(GEN[g],R);if(!x)continue;tasks++;
    const st=C.newState(C.SOLIDS[x.solid],x.given),w='урок '+g+', '+x.solid;
    for(let n=0,m=2+Math.floor(R()*8);n<60&&m>0;n++){const a=randomMove(st,R);if(!a)continue;m--;moves++;if(!step(st,a,w))break;}
    finish(st,w);
  }
});
// 3. задача из отзыва: MK ∩ BD = O, LO ∩ SB
if(part===0){
  const S=C.SOLIDS.pyr4,G=(a,b,x,y,name)=>{const e=S.edges.findIndex(e=>e.a+e.b===a+b||e.b+e.a===a+b);return {edge:e,t:S.edges[e].a===a?[x,x+y]:[y,x+y],name};};
  const st=C.newState(S,[G('C','D',1,1,'K'),G('D','S',1,3,'L'),G('A','B',2,1,'M')]),P=n=>st.points.findIndex(p=>p.name===n),E=n=>st.lines.findIndex(l=>l.kind==='edge'&&[l.name,l.name[1]+l.name[0]].includes(n)),nl=st.lines.length;
  const good=a=>{const s=snapOf(st);if(!C.runAction(st,a).ok||!C.judgeBuild(st,s).good)fail('отзыв','ход из отзыва не засчитан: '+a.type);};
  good({type:'line',args:[P('M'),P('K')]});good({type:'ext',args:[E('BC')]});good({type:'line',args:[P('B'),P('D')]});good({type:'cross',args:[nl,nl+1]});
  good({type:'line',args:[P('L'),st.points.length-1]});good({type:'cross',args:[nl+2,E('SB')]});finish(st,'отзыв');
}
for(const [m,f] of fails)console.log(`  ✗ ${m} — ${f.n} раз, например: ${f.where}`);
console.log(`${fails.size?'Есть проблемы':'Построения в порядке'}: ${tasks} задач, ${moves} случайных ходов, ${inner} ходов проектирования`);
process.exit(fails.size?1:0);
