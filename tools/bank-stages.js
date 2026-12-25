// Пересчитывает ступень и число шагов у задач банка нынешним решателем; сами задачи не меняются,
// поэтому отметки «решено» у учеников (ключ — фигура и точки) остаются. Запуск после правок решателя: node tools/bank-stages.js
const fs=require('fs'),path=require('path'),C=require('../js/core.js'),{BANK}=require('../js/bank.js');
const frac=s=>s.split('/').map(Number),num=s=>{const [p,q]=frac(s);return p/q;};
function profile(r){
  const S=C.SOLIDS[r[0]],given=r[3].split(' ').map((s,k)=>{const name='KLM'[k],[a,...q]=s.slice(1).split(':');
    return s[0]==='v'?{vertex:a,name}:s[0]==='f'?{face:+a,uv:q.map(num),name}:{edge:+a,t:frac(q[0]),name};});
  const st=C.newState(S,given),p={steps:0,tr:0,par:0,inner:0,face:given.some(g=>g.face!=null)};
  for(let k=0;k<70;k++){const a=C.nextAction(st);if(!a)return null;if(a.type==='done')return p;
    p.steps++;if(a.type==='par')p.par++;if(a.trace)p.tr++;if(a.inner)p.inner++;if(!C.runAction(st,a).ok)return null;}
  return null;
}
const stage=p=>p.inner?7:p.face?6:p.tr>=2&&!p.par?5:p.tr&&p.par?4:p.tr?3:p.par>=2?2:1; // как STAGE в build-bank.js
module.exports={profile,stage};
if(require.main===module){
  let n=0,m=0;const out=BANK.map(r=>{const p=profile(r);if(!p)throw new Error('не решается: '+r);const s=stage(p);if(s!==r[1])n++;if(p.steps!==r[2])m++;return [r[0],s,p.steps,r[3]];});
  const order=[...new Set(out.map(r=>r[0]))];out.sort((a,b)=>order.indexOf(a[0])-order.indexOf(b[0])||a[1]-b[1]||a[2]-b[2]);
  const f=path.join(__dirname,'../js/bank.js'),s=fs.readFileSync(f,'utf8'),i=s.indexOf('const BANK=['),j=s.indexOf('\n];',i);
  fs.writeFileSync(f,s.slice(0,i)+'const BANK=[\n'+out.map(r=>JSON.stringify(r)).join(',\n')+s.slice(j));
  console.log(`ступень изменилась у ${n}, число шагов — у ${m} из ${out.length}`);
}
