// Какие ответы принимает числовая задача: целые и десятичные — точно, корни — с округлением до сотых.
const s=require('fs').readFileSync(__dirname+'/../js/app.js','utf8');const f=new Function(s.slice(s.indexOf('function sameAnswer'),s.indexOf('function checkNumber'))+';return sameAnswer')();
const T=[[130,130,1],[129,130,0],[131,130,0],[4.5,4.5,1],[4.4,4.5,0],[0.33,1/3,1],[0.3,1/3,0],[2.23,Math.sqrt(5),1],[2.2,Math.sqrt(5),0],[43.3,25*Math.sqrt(3),1],[173.21,100*Math.sqrt(3),1],[0.82,Math.sqrt(6)/3,1],[0.1+0.2,0.3,1],[7.79,4.5*Math.sqrt(3),1]];
const bad=T.filter(([a,b,c])=>f(a,b)!==!!c);console.log(bad.length?'ПЛОХО '+JSON.stringify(bad):'Точность ответа в порядке');process.exit(bad.length?1:0);
