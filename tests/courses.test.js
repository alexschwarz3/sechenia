// Все разделы вместе: темы на месте, названия уроков не повторяются (прогресс хранится по названию), у каждой темы есть тест.
const fs=require('fs'),L=require('../js/lessons.js');
for(const f of ['plan1','plan2','plan3'])if(fs.existsSync(__dirname+'/../js/'+f+'.js'))require('../js/'+f+'.js');
let bad=0;const fail=m=>{bad++;console.log('✗',m);},seen={};
L.LESSONS.forEach((l,i)=>{if(seen[l.title]!=null)fail('повтор названия: '+l.title);seen[l.title]=i;if(i&&l.level<L.LESSONS[i-1].level)fail('порядок тем: '+l.title);});
L.LEVELS.forEach((v,k)=>{const n=L.LESSONS.filter(l=>l.level===k);if(!n.length)fail('пустая тема '+v.title);if(!n.some(l=>l.quiz))fail('нет теста '+v.title);if(!L.QUIZ[k]||L.QUIZ[k].length<7)fail('мало вопросов '+v.title);});
// пути на главной (классы, ОГЭ, ЕГЭ): каждая тема где-то есть, первая тема пути бесплатна, «следующий урок» идёт по пути
{const vm=require('vm'),c={LEVELS:L.LEVELS,LESSONS:L.LESSONS};vm.createContext(c);vm.runInContext(fs.readFileSync(__dirname+'/../js/courses.js','utf8')+';globalThis.C=COURSES',c);const C=c.C;
  if(C.TRACKS.map(t=>t.id).join()!=='g7,g8,g9,g10,oge,ege')fail('пути: '+C.TRACKS.map(t=>t.id));
  L.LEVELS.forEach((v,k)=>{if(!C.TRACKS.some(t=>t.L.includes(k)))fail('тема ни в одном пути: '+v.title);});
  for(const t of C.TRACKS){if(!C.free(t.L[0]))fail('первая тема закрыта: '+t.title);const A=C.trackLessons(t);A.forEach((i,j)=>{if(C.nextOf(i,t.id)!==(j+1<A.length?A[j+1]:-1))fail('порядок в пути '+t.title+': '+L.LESSONS[i].title);});}
  const ege=C.track('ege').L.map(k=>C.label(k,C.track('ege'))[0]).join();if(ege!=='Задание 1, 1 балл,Задание 2, 1 балл,Задание 3, 1 балл,Задание 14, 3 балла,Задание 17, 3 балла')fail('подписи ЕГЭ: '+ege);}
const by={};L.LESSONS.forEach(l=>{const c=L.LEVELS[l.level].course||'stereo';by[c]=(by[c]||0)+1;});
console.log(bad?'ошибок: '+bad:'Разделы в порядке: '+L.LEVELS.length+' тем, '+Object.entries(by).map(([k,v])=>k+' '+v).join(', '));process.exit(bad?1:0);
