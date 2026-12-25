// «Практика» по темам: задачи с новыми числами для каждого класса, ОГЭ и ЕГЭ (стереометрические построения — отдельно, в app.js).
// Виды задач берём из уроков темы (шаги {type:'number', calc:…}), поэтому новая тема попадает сюда сама.
// Где своих задач мало (доказательства), добавляются вопросы теста темы.
const PRACTICE=(()=>{
  const cache={};
  // виды задач темы: шаги уроков без повторов, вместе с подписью поля и подсказкой, как писать ответ
  function kinds(k){
    if(cache[k])return cache[k];
    const seen=new Set(),out=[];
    LESSONS.forEach(l=>{if(l.level===k)(l.steps||[]).forEach(s=>{if(s.type!=='number'||!s.calc)return;
      const id=JSON.stringify([s.calc,s.kinds||0]);if(seen.has(id))return;seen.add(id);
      out.push({...s,text:'Реши задачу',head:undefined,level:k,solid:l.solid||'cube',noTrig:!!l.noTrig});});});
    if(out.length&&out.length<3)(QUIZ[k]||[]).forEach(q=>out.push({type:'choice',text:q.text,pic:q.pic,options:q.options,correct:q.correct,ok:q.explain,level:k,solid:'cube'}));
    return cache[k]=out;
  }
  const has=k=>kinds(k).length>0;
  const levels=t=>t.L.filter(has);
  // мешок: виды темы не повторяются, пока не прошли все; темы вперемешку — по очереди в случайном порядке
  const bags={};
  const shuffle=(a,rnd)=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  function draw(id,make,rnd){let b=bags[id];if(!b||!b.length){const last=b&&b.last;b=bags[id]=shuffle(make(),rnd);if(b.length>1&&b[b.length-1]===last)b.unshift(b.pop());}
    const v=b.pop();b.last=v;return v;}
  // виды темы в пути: на экзамене часть видов темы не встречается (COURSES.TRACKS, only)
  const inTrack=(k,tr)=>{const all=kinds(k),o=tr&&tr.only&&tr.only(k);return o?all.filter(x=>o.includes([].concat(x.calc)[0])).map(x=>({...x,short:true})):all;};
  function pick(L,rnd=Math.random,tr){
    const k=L.length>1?draw('L'+L.join(),()=>L.slice(),rnd):L[0];
    return {...draw('K'+k+(tr&&tr.only&&tr.only(k)?tr.id:''),()=>inTrack(k,tr).slice(),rnd)};
  }
  return {kinds,inTrack,has,levels,pick};
})();
if(typeof module!=='undefined')module.exports={PRACTICE};
