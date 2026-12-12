// node tests/homework.test.js — ссылки «задание учителя»: набор и результат кодируются и читаются обратно,
// испорченная ссылка не читается, а задачи из набора решаются тем же решателем.
const HW=require('../js/homework.js');
const {buildTask}=require('../js/parse.js');
const {SOLID_DEFS}=require('../js/core.js');
let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FAIL',m);}};
const defLabelsOf=k=>SOLID_DEFS[k]?Object.keys(SOLID_DEFS[k].V):null;

const set={title:'Домашка: сечения куба',tasks:[
  {solid:'cube',labels:defLabelsOf('cube'),points:[{name:'K',kind:'edge',a:'A',b:'A1',p:1,q:1},{name:'L',kind:'edge',a:'B',b:'C',p:1,q:2},{name:'M',kind:'edge',a:'C1',b:'D1',p:1,q:1}]},
  {solid:'tetra',labels:['D','A','B','C'],points:[{name:'M',kind:'edge',a:'D',b:'A',p:1,q:1},{name:'N',kind:'edge',a:'D',b:'C',p:1,q:1},{name:'K',kind:'edge',a:'B',b:'C',p:1,q:1}]},
  {solid:'pyr4',labels:defLabelsOf('pyr4'),points:[{name:'P',kind:'center',face:['S','A','B'],p:1,q:1},{name:'C',kind:'vertex',p:1,q:1},{name:'Q',kind:'edge',a:'S',b:'D',p:2.5,q:1}]},
]};
const code=HW.encodeSet(set,defLabelsOf);
ok(code.length<400,'набор из трёх задач — короткий код: '+code.length);
const back=HW.decodeSet(code,defLabelsOf);
ok(back.set&&back.set.title===set.title,'название вернулось');
ok(back.set&&JSON.stringify(back.set.tasks.map(HW.taskKey))===JSON.stringify(set.tasks.map(HW.taskKey)),'задачи вернулись');
ok(back.set&&back.set.tasks[1].labels.join('')==='DABC','свои буквы вершин сохранились');
for(const t of back.set?back.set.tasks:[]){const b=buildTask(t);ok(!b.error&&b.solvable,'задача из ссылки решается: '+t.solid+' '+(b.error||''));}

// испорченные ссылки
ok(HW.decodeSet(code.slice(0,-7)+code.slice(-5),defLabelsOf).error==='broken','обрезанная ссылка — «сломана»');
ok(HW.decodeSet(code.replace(/^.{3}/,'xyz'),defLabelsOf).error==='broken','изменённая ссылка — «сломана»');
ok(HW.decodeSet('',defLabelsOf).error==='broken','пустая ссылка');
ok(HW.decodeSet('%%%.abcd',defLabelsOf).error==='broken','мусор');
ok(HW.decodeSet(' '+code+'\n',defLabelsOf).set,'пробелы по краям не мешают');
// набор из будущей версии
const b64=s=>Buffer.from(s,'utf8').toString('base64url'),future=b64(JSON.stringify(['S',9,'x',[]]));
ok(HW.decodeSet(future+'.'+HW.check(future),defLabelsOf).error==='new','новая версия — «обнови страницу»');
// результат нельзя открыть как набор и наоборот
const r={name:'Маша К.',title:set.title,tasks:set.tasks,at:Date.UTC(2026,11,12,10,30),res:[
  {status:1,mode:'free',sec:184.4,err:2,hints:0,steps:7},{status:2,mode:'guide',sec:60,err:0,hints:3,steps:2,auto:4},{status:0,mode:'guide',sec:0,err:0,hints:0,steps:0}]};
const rc=HW.encodeResult(r,defLabelsOf);
ok(HW.decodeSet(rc,defLabelsOf).error==='broken','результат — не набор');
ok(HW.decodeResult(code,defLabelsOf).error==='broken','набор — не результат');
const rb=HW.decodeResult(rc,defLabelsOf).result;
ok(rb&&rb.name==='Маша К.'&&rb.title===set.title,'имя и название');
ok(rb&&rb.res[0].mode==='free'&&rb.res[0].sec===184&&rb.res[0].err===2&&rb.res[1].status===2&&rb.res[1].hints===3&&rb.res[1].auto===4&&rb.res[0].auto===0,'итоги задач');
ok(rb&&rb.at===r.at,'время отправки');
ok(rc.length<500,'результат — короткий код: '+rc.length);
// помощь ученику: настройки учителя в ссылке
const raw=c=>JSON.parse(Buffer.from(c.split('.')[0],'base64url').toString('utf8'));
ok(raw(code)[1]===1&&raw(code).length===4,'без настроек ссылка как раньше (версия 1, без лишнего поля)');
ok(JSON.stringify(back.set.opts)===JSON.stringify(HW.OPTS0),'старая ссылка — вся помощь включена');
ok(raw(HW.encodeSet({...set,opts:HW.OPTS0},defLabelsOf))[1]===1,'всё включено — тоже версия 1');
const strict={hints:false,auto:false,answer:true,mode:'free'};
const sc=HW.encodeSet({...set,opts:strict},defLabelsOf),sb=HW.decodeSet(sc,defLabelsOf);
ok(raw(sc)[1]===2,'с настройками — версия 2: старый сайт попросит обновиться, а не откроет с подсказками');
ok(sb.set&&JSON.stringify(sb.set.opts)===JSON.stringify(strict),'настройки вернулись: '+JSON.stringify(sb.set&&sb.set.opts));
ok(sc.length<=code.length+8,'настройки почти не удлиняют ссылку');
const only=HW.decodeSet(HW.encodeSet({...set,opts:{mode:'guide'}},defLabelsOf),defLabelsOf).set;
ok(only&&only.opts.hints&&only.opts.auto&&only.opts.answer&&only.opts.mode==='guide','только режим «по шагам»');
const badOpts=b64(JSON.stringify(['S',2,'x',raw(code)[3],'hz']));
ok(HW.decodeSet(badOpts+'.'+HW.check(badOpts),defLabelsOf).error==='broken','непонятные настройки — «сломана»');
ok(HW.decodeResult(rc,defLabelsOf).result.opts.hints===true,'старый итог — помощь была');
const rs=HW.decodeResult(HW.encodeResult({...r,opts:strict},defLabelsOf),defLabelsOf).result;
ok(rs&&JSON.stringify(rs.opts)===JSON.stringify(strict)&&rs.res[0].sec===184,'итог помнит настройки учителя');
console.log(fail?`${fail} FAIL`:'homework: all ok');
process.exit(fail?1:0);
