// Какие ответы принимает числовая задача: целые и десятичные — точно, корни — с округлением до сотых.
const s=require('fs').readFileSync(__dirname+'/../js/app.js','utf8');const f=new Function(s.slice(s.indexOf('function sameAnswer'),s.indexOf('function checkNumber'))+';return sameAnswer')();
const T=[[130,130,1],[129,130,0],[131,130,0],[4.5,4.5,1],[4.4,4.5,0],[0.33,1/3,1],[0.3,1/3,0],[2.23,Math.sqrt(5),1],[2.2,Math.sqrt(5),0],[43.3,25*Math.sqrt(3),1],[173.21,100*Math.sqrt(3),1],[0.82,Math.sqrt(6)/3,1],[0.1+0.2,0.3,1],[7.79,4.5*Math.sqrt(3),1]];
T.push([0.69,0.6875,1],[0.688,0.6875,1],[0.6875,0.6875,1],[0.687,0.68,0],[0.31,0.3125,1],[0.125,0.125,1],[0.13,0.125,0]);
const cut=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const P=new Function(cut('function parseAnswer','// exact values the steps')+';return parseAnswer')(),R=new Function(cut('function sameRatio','const numText')+';return sameRatio')();
// запись ответа → число (null — не читается)
const Q=[['12 см',12],['12 см²',12],['12 кв. см',12],['12 см^2',12],['12 см кв.',12],['12 куб. см',12],['60°',60],['60º',60],['3 градуса',3],['5⋅√3',5*3**.5],['5•√3',5*3**.5],['5х√3',5*3**.5],['5 корней из 3',5*3**.5],['3 корня из 2',3*2**.5],['корень из 5',5**.5],
  ['4,5.',4.5],['x = 4,5',4.5],['x=57',57],['AB = 137 см',137],['∠AOB=65°',65],['= 15',15],['√34 ≈ 5,83',34**.5],['½',.5],['3½',3.5],['33 1/2',33.5],['4 1/2',4.5],['-4 1/2',-4.5],['1 1/2',1.5],['9√3/2',4.5*3**.5],['4,5√3',4.5*3**.5],['3*sqrt(2)',3*2**.5],['18^(1/2)',18**.5],['1 : 18',1/18],['10 000',10000],['11/16',.6875],['−7',-7],
  ['слово',null],['',null],['12π',null],['1 2',null],['x',null],['alert(1)',null]];
const badP=Q.filter(([a,b])=>{const v=P(a);return b===null?!isNaN(v):!(Math.abs(v-b)<1e-9);});
const badR=[['1 : 19',1],['1/19',1],['0,053',1],['1 : 20',0],['1 : 18',0],['0,05',0],['0,0526',1]].filter(([a,ok])=>R(P(a),1/19,a)!==!!ok).concat(f(1/20,1/19,'1/20')?[['1/20 вместо 1/19']]:[]);
if(badP.length||badR.length){console.log('ПЛОХО',JSON.stringify(badP.map(x=>[...x,P(x[0])])),JSON.stringify(badR));process.exit(1);}
const bad=T.filter(([a,b,c])=>f(a,b)!==!!c);console.log(bad.length?'ПЛОХО '+JSON.stringify(bad):'Точность ответа в порядке');process.exit(bad.length?1:0);
