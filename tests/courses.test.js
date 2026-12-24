// Все разделы вместе: темы на месте, названия уроков не повторяются (прогресс хранится по названию), у каждой темы есть тест.
const fs=require('fs'),L=require('../js/lessons.js');
for(const f of ['plan1','plan2','plan3'])if(fs.existsSync(__dirname+'/../js/'+f+'.js'))require('../js/'+f+'.js');
let bad=0;const fail=m=>{bad++;console.log('✗',m);},seen={};
L.LESSONS.forEach((l,i)=>{if(seen[l.title]!=null)fail('повтор названия: '+l.title);seen[l.title]=i;if(i&&l.level<L.LESSONS[i-1].level)fail('порядок тем: '+l.title);});
L.LEVELS.forEach((v,k)=>{const n=L.LESSONS.filter(l=>l.level===k);if(!n.length)fail('пустая тема '+v.title);if(!n.some(l=>l.quiz))fail('нет теста '+v.title);if(!L.QUIZ[k]||L.QUIZ[k].length<7)fail('мало вопросов '+v.title);});
const by={};L.LESSONS.forEach(l=>{const c=L.LEVELS[l.level].course||'stereo';by[c]=(by[c]||0)+1;});
console.log(bad?'ошибок: '+bad:'Разделы в порядке: '+L.LEVELS.length+' тем, '+Object.entries(by).map(([k,v])=>k+' '+v).join(', '));process.exit(bad?1:0);
