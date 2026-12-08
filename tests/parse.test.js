// node tests/parse.test.js — typical school wordings must be read correctly and give a solvable task
const {parseTask,buildTask}=require('../js/parse.js');
const C=require('../js/core.js');
const cases=[
 ['В кубе ABCDA1B1C1D1 точка K — середина ребра AA1, точка L лежит на ребре BC, BL:LC = 1:2, точка M — середина C1D1. Постройте сечение куба плоскостью KLM.',
  'cube',{K:['A','A1',1,1],L:['B','C',1,2],M:['C1','D1',1,1]}],
 ['Постройте сечение тетраэдра ABCD плоскостью, проходящей через точки K, L и M, где K — середина AB, L ∈ BC, BL : LC = 2 : 1, M — середина ребра AD.',
  'tetra',{K:['A','B',1,1],L:['B','C',2,1],M:['A','D',1,1]}],
 ['Дана правильная четырёхугольная пирамида SABCD. Точка M лежит на ребре SA, SM:MA=1:3, точка N — середина SC, P — середина AB. Постройте сечение пирамиды плоскостью MNP.',
  'pyr4',{M:['S','A',1,3],N:['S','C',1,1],P:['A','B',1,1]}],
 ['В правильной треугольной призме ABCA₁B₁C₁ на ребре AA₁ взята точка K так, что AK:KA₁ = 2:1. Постройте сечение призмы плоскостью, проходящей через точки K, B₁ и C.',
  'prism',{K:['A','A1',2,1],B1:'vertex',C:'vertex'}],
 ['Ребро куба ABCDA1B1C1D1 равно 6. На ребре BB1 взята точка E, BE = 2, F — середина CD, G — середина A1D1. Постройте сечение плоскостью EFG.',
  'cube',{E:['B','B1',2,4],F:['C','D',1,1],G:['A1','D1',1,1]}],
 ['В кубе АВСDА1В1С1D1 (русские буквы) точка К — середина АА1, точка L — середина ВС, точка М — центр грани А1В1С1D1. Построй сечение плоскостью KLM.',
  'cube',{K:['A','A1',1,1],L:['B','C',1,1],M:'center'}],
 ['В параллелепипеде ABCDA_1B_1C_1D_1 точки P, Q, R — середины рёбер AB, CC_1 и A_1D_1. Постройте сечение плоскостью PQR.',
  'cube',null],
 // a real OCR result: D read as О/Р, 1 as П, L as Г
 ['В кубе АВСОА1В1С1Р1 точка К — середина ребра ААП, точка L лежит на ребре ВС. BL : ГС = 1 : 2, точка М — середина C1D1. Постройте сечение куба плоскостью KLM.',
  'cube',{K:['A','A1',1,1],L:['B','C',1,2],M:['C1','D1',1,1]}],
 ['В кубе ABCDA1B1C1D1 точка K — середина ребра AAI, точка L — середина СО, точка M — середина B1C1.',
  'cube',{K:['A','A1',1,1],L:['C','D',1,1],M:['B1','C1',1,1]}],
 ['47. В кубе ABCDAI1BICIDI1 точка К — середина ребра АА1, точка L лежит на ребре BC, ВГ: С = 1 : 2, точка М — середина C1D1. Постройте сечение куба плоскостью KLM.',
  'cube',{K:['A','A1',1,1],L:['B','C',1,2],M:['C1','D1',1,1]}],
];
let bad=0;
for(const [text,solid,exp] of cases){
  const r=parseTask(text);
  const got=Object.fromEntries(r.points.map(p=>[p.name,p.kind==='edge'?[p.a,p.b,p.p,p.q]:p.kind]));
  let ok=r.solid===solid;
  if(exp)for(const k in exp)if(JSON.stringify(got[k])!==JSON.stringify(exp[k]))ok=false;
  // the task must also build and be solvable
  if(ok&&r.points.every(p=>p.kind!=='unknown')){
    const b=buildTask(r);
    if(b.error){ok=false;console.log('  ',b.error);}
    else if(!b.solvable){ok=false;console.log('  unsolved');}
    else if(b.turned)console.log('  (повёрнута)',text.slice(0,40));
  }
  if(!ok){bad++;console.log('FAIL',solid,text.slice(0,60),'\n  got',r.solid,JSON.stringify(got),r.issues);}
}
console.log(bad?`Ошибок: ${bad}`:`Разбор условий: всё в порядке (${cases.length})`);
process.exit(bad?1:0);
