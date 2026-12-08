// OCR benchmark: synthetic phone photos of textbook pages → the same pipeline as the «Разбор» tab.
// node tests/ocr-bench/run.js [--only p03,p07] [-v] [--workers 4] [--no-cache]
// Needs: npm install (in tests/ocr-bench) and images from gen.py (python tests/ocr-bench/gen.py).
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const HERE=__dirname,CACHE=path.join(HERE,'out','cache');
const OUT=(()=>{const i=process.argv.indexOf('--dir');return i<0?path.join(HERE,'out'):path.resolve(process.argv[i+1]);})();
const sharp=require('sharp');
const {createWorker}=require('tesseract.js');
const OCR_FILE=(()=>{const i=process.argv.indexOf('--ocr');return i<0?path.join(HERE,'../../js/ocr.js'):path.resolve(process.argv[i+1]);})();
const OCR=require(OCR_FILE);   // --ocr out/ocr.orig.js: measure another version of js/ocr.js
const PARSE_FILE=(()=>{const i=process.argv.indexOf('--parse');return i<0?path.join(HERE,'../../js/parse.js'):path.resolve(process.argv[i+1]);})();
const {parseTask,buildTask}=require(PARSE_FILE);   // --parse out/snap/parse.js: a frozen copy while parse.js changes

const args=process.argv.slice(2);
const opt=k=>{const i=args.indexOf(k);return i<0?null:(args[i+1]||'');};
const VERBOSE=args.includes('-v'),NOCACHE=args.includes('--no-cache');
const ONLY=opt('--only')?opt('--only').split(','):null;
const NW=+(opt('--workers')||4);

// ---- photoPart from js/app.js, with sharp instead of a canvas ----
// canvas: drawImage scaled with imageSmoothingQuality 'high', filter grayscale(1) contrast(1.4) brightness(1.05)
// experiments (defaults = what app.js does): --set "thresholding_method=2;…" Tesseract parameters,
// --prep app|plain|sharp, --target 1800 (photoPart's width to enlarge small crops to), --psm2 6 (page mode of
// the second reading), --pass2 app|conf|repick (how the second reading is used)
const SET=Object.fromEntries((opt('--set')||'thresholding_method=2').split(';').filter(Boolean).map(kv=>kv.split('=')));
const LANGS=opt('--langs')||'rus+eng';
const MAX1=+(opt('--max1')||3200),MAX2=+(opt('--max2')||3200);
const PREP=opt('--prep')||'app',TARGET=+(opt('--target')||1800),PSM2=opt('--psm2'),PASS2=opt('--pass2')||'both';
async function photoPart(file,c0,maxSide){
  const img=sharp(file),m=await img.metadata(),W=m.width,H=m.height;
  const sx=c0.x*W,sy=c0.y*H,sw=Math.max(1,c0.w*W),sh=Math.max(1,c0.h*H);
  const k=Math.min(4,maxSide/Math.max(sw,sh),Math.max(1,TARGET/sw));
  const left=Math.max(0,Math.round(sx)),top=Math.max(0,Math.round(sy));
  const width=Math.min(W-left,Math.round(sw)),height=Math.min(H-top,Math.round(sh));
  const cw=Math.round(sw*k),ch=Math.round(sh*k);
  // contrast(1.4): (v-128)*1.4+128, then brightness(1.05): ×1.05
  let im=sharp(file).extract({left,top,width,height}).resize(cw,ch,{kernel:'lanczos3',fit:'fill'}).grayscale();
  if(PREP==='app'||PREP==='sharp')im=im.linear(1.4*1.05,(128-1.4*128)*1.05);
  if(PREP==='sharp')im=im.sharpen();
  const buf=await im.png().toBuffer();
  return {buf,width:cw,height:ch};
}

// ---- Tesseract workers (as in getWorker) and a cache of their answers ----
let pool=null,poolP=null;
function workers(){
  if(!poolP)poolP=(async()=>{
    const p=[];
    for(let i=0;i<NW;i++){
      const w=await createWorker(LANGS,1,{cachePath:HERE});
      await w.setParameters({preserve_interword_spaces:'1',...SET});
      p.push({w,busy:null});
    }
    return pool=p;
  })();
  return poolP;
}
async function withWorker(fn){
  const p=await workers();
  for(;;){
    const free=p.find(x=>!x.busy);
    if(free){free.busy=fn(free.w).finally(()=>{free.busy=null;});return free.busy;}
    await Promise.race(p.map(x=>x.busy));
  }
}
// only what ocr.js may use, so cached answers are small
const slim=d=>({blocks:(d.blocks||[]).map(b=>({bbox:b.bbox,paragraphs:b.paragraphs.map(p=>({bbox:p.bbox,lines:p.lines.map(l=>({
  text:l.text,confidence:l.confidence,bbox:l.bbox,baseline:l.baseline,rowAttributes:l.rowAttributes,
  words:l.words.map(w=>({text:w.text,confidence:w.confidence,bbox:w.bbox,is_bold:w.is_bold,is_italic:w.is_italic,font_size:w.font_size,in_dictionary:w.in_dictionary,
    symbols:w.symbols.map(s=>({text:s.text,confidence:s.confidence,is_subscript:s.is_subscript,is_superscript:s.is_superscript}))}))}))}))}))});
async function recognize(file,c0,maxSide,psm){
  const r4=x=>Math.round(x*1e4)/1e4;
  const key=crypto.createHash('md5').update([path.basename(file),crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex'),r4(c0.x),r4(c0.y),r4(c0.w),r4(c0.h),maxSide,LANGS,PREP,TARGET,JSON.stringify(SET),psm||''].join('|')).digest('hex');
  const cf=path.join(CACHE,key+'.json');
  if(!NOCACHE&&fs.existsSync(cf)){
    const r=JSON.parse(fs.readFileSync(cf,'utf8'));
    if(!r.file){r.file=path.basename(file);r.crop=c0;fs.writeFileSync(cf,JSON.stringify(r));}
    return r;
  }
  const part=await photoPart(file,c0,maxSide);
  const {data}=await withWorker(async w=>{
    if(!psm)return w.recognize(part.buf);
    await w.setParameters({tessedit_pageseg_mode:psm});
    try{return await w.recognize(part.buf);}finally{await w.setParameters({tessedit_pageseg_mode:'3'});}
  });
  const res={file:path.basename(file),crop:c0,data:slim(data),width:part.width,height:part.height};
  fs.mkdirSync(CACHE,{recursive:true});fs.writeFileSync(cf,JSON.stringify(res));
  return res;
}
async function readPart(file,c0,maxSide,psm){
  const r=await recognize(file,c0,maxSide,psm);
  return OCR.ocrLines(r.data,r.width,r.height,c0);
}

// ---- runOcr(auto) from js/app.js ----
const CROP_ALL={x:0,y:0,w:1,h:1};
async function pipeline(file){
  const lines=await readPart(file,CROP_ALL,MAX1);
  const t=OCR.pickTask(lines);
  if(!t)return {none:true,lines};
  const crop=t.box;let text=t.text,second=null;
  if(crop.w*crop.h<.6){
    const l2=await readPart(file,crop,MAX2,PSM2);
    if(PASS2==='app'){
      const again=OCR.joinLines(l2.filter(l=>!/^[*•]/.test(l.text)));
      second=again;
      if(again.length>=text.length*.7)text=again;
    }else if(OCR.secondReading){
      second=OCR.secondReading(t,l2,PASS2);
      text=second.text;second=second.text;
    }
  }
  return {box:crop,text,first:t.text,second,found:t.found,many:t.many,lines};
}

// ---- measures ----
function lev(a,b){
  const m=a.length,n=b.length;if(!m)return n;if(!n)return m;
  let prev=Array.from({length:n+1},(_,j)=>j),cur=new Array(n+1);
  for(let i=1;i<=m;i++){cur[0]=i;for(let j=1;j<=n;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));[prev,cur]=[cur,prev];}
  return prev[n];
}
const LOOK={'А':'A','В':'B','С':'C','Е':'E','Н':'H','К':'K','М':'M','О':'O','Р':'P','Т':'T','Х':'X','У':'Y'};
const canon=s=>String(s).replace(/[₀-₉]/g,c=>String(c.charCodeAt(0)-0x2080)).replace(/[А-Я]/g,c=>LOOK[c]||c)
  .replace(/ё/g,'е').replace(/[‒–—−]/g,'—').replace(/\s*([:,.;=])\s*/g,'$1').replace(/\s+/g,' ').trim();
const charAcc=(got,want)=>{const a=canon(got),b=canon(want);return Math.max(0,1-lev(a,b)/Math.max(1,b.length));};
const area=b=>b.w*b.h;
const inter=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
function pointsOf(r){return Object.fromEntries(r.points.map(p=>[p.name,p.kind==='edge'?[p.a,p.b,p.p,p.q]:p.kind]));}
function samePoints(got,exp){
  const norm=v=>Array.isArray(v)?JSON.stringify(v):v;
  const flip=v=>Array.isArray(v)?JSON.stringify([v[1],v[0],v[3],v[2]]):v;
  const ks=Object.keys(exp);
  return Object.keys(got).length===ks.length&&ks.every(k=>k in got&&(norm(got[k])===norm(exp[k])||norm(got[k])===flip(exp[k])));
}
// the same construction even if a point got another name (Q read as O): solid and point places
function geomKey(points){
  return Object.entries(points).map(([name,v])=>{
    if(Array.isArray(v)){let [a,b,p,q]=v;if(a>b){[a,b,p,q]=[b,a,q,p];}return `e:${a}${b}:${(p/(p+q)).toFixed(4)}`;}
    return v==='vertex'?'v:'+name:v==='center'?'c':'u';
  }).sort().join('|');
}
function endToEnd(text,exp){
  const r=parseTask(text);
  const out={solid:r.solid===exp.solid,labels:JSON.stringify(r.labels)===JSON.stringify(exp.labels),points:false,solvable:false,issues:r.issues};
  out.points=samePoints(pointsOf(r),exp.points);
  if(out.solid&&out.points&&r.points.every(p=>p.kind!=='unknown')){const b=buildTask(r);out.solvable=!!(b&&b.solvable);}
  out.got=pointsOf(r);out.gotSolid=r.solid;
  out.nPts=Object.keys(exp.points).filter(k=>k in out.got&&samePoints({[k]:out.got[k]},{[k]:exp.points[k]})).length;
  out.ok=out.solid&&out.labels&&out.points&&out.solvable;
  out.geom=out.solid&&out.labels&&geomKey(out.got)===geomKey(exp.points)&&r.points.every(p=>p.kind!=='unknown')&&!!(buildTask(r)||{}).solvable;
  return out;
}

// the truth of the set (checked: every true task text must be read right by parse.js), --only applied
function loadTruth(){
  const truth=JSON.parse(fs.readFileSync(path.join(OUT,'truth.json'),'utf8'));
  for(const p of truth)for(const b of p.blocks)if(b.section){const e=endToEnd(b.text,b.expected);if(!e.ok)console.log('TRUTH DOES NOT PARSE',p.file,b.text);}
  return truth.filter(p=>!ONLY||ONLY.some(o=>p.file.startsWith(o)));
}
async function main(){
  const items=loadTruth();
  const t0=Date.now();
  const results=await Promise.all(items.map(async p=>({p,r:await pipeline(path.join(OUT,p.file))})));
  report(results,t0);
  if(pool)await Promise.all(pool.map(x=>x.w.terminate()));
}
// results: [{p: truth of a page, r: {none} | {box,text,first,second,found,many}}] → table + summary line
function report(results,t0,lastRun=path.join(OUT,'last-run.json')){
  const rows=[];
  for(const {p,r} of results){
    const secs=p.blocks.filter(b=>b.section),tasks=p.blocks;
    const row={file:p.file,flags:[p.font.slice(0,4),p.two_columns?'2col':'',p.subscripts?'':'A1',p.facing_strip?'facing':'',p.spine?'curl':''].filter(Boolean).join(' ')};
    if(!secs.length){
      row.pick=r.none||!r.found;row.e2e=row.pick;row.geom=row.pick;row.acc=null;row.extra=0;row.note=row.pick?'no section task — said so':'invented: '+(r.text||'').slice(0,60);
    }else if(r.none){row.pick=false;row.e2e=false;row.acc=0;row.note='no text found';}
    else{
      let tgt=secs[0],best=-1;
      for(const s of secs){const c=inter(r.box,s.box)/area(s.box);if(c>best){best=c;tgt=s;}}
      const extra=tasks.filter(b=>b!==tgt&&inter(r.box,b.box)/area(b.box)>.5).length;
      row.cover=best;row.extra=extra;row.pick=best>=.6&&extra===0&&r.found;
      row.acc=charAcc(r.text,tgt.text);
      const e=endToEnd(r.text,tgt.expected);
      row.e2e=e.ok;row.end=e;row.geom=e.geom;
      row.note=e.ok?'':[!r.found?'not found':'',best<.6?`cover ${best.toFixed(2)}`:'',extra?`+${extra} blocks`:'',!e.solid?`solid=${e.gotSolid}`:'',e.solid&&!e.labels?'labels':'',e.solid&&!e.points?'points '+JSON.stringify(e.got):'',e.points&&!e.solvable?'unsolvable':''].filter(Boolean).join('; ');
      row.text=r.text;row.truth=tgt.text;row.first=r.first;row.second=r.second;row.box=r.box;
    }
    rows.push(row);
  }
  rows.sort((a,b)=>a.file<b.file?-1:1);
  const pct=x=>x==null?'  — ':(x*100).toFixed(0).padStart(3)+'%';
  console.log('file     flags                 pick  acc   e2e  note        (e2e: OK exact, ~~ same construction, other point names)');
  for(const r of rows){
    console.log(`${r.file.padEnd(8)} ${r.flags.padEnd(21)} ${r.pick?' ok ':' -- '} ${pct(r.acc)}  ${r.e2e?' OK ':r.geom?' ~~ ':' xx '} ${r.note||''}`);
    if(VERBOSE&&r.text!=null&&(!r.e2e||args.includes('-vv'))){console.log('   pass1:',r.first);if(r.second!=null)console.log('   pass2:',r.second);console.log('   got  :',r.text);console.log('   want :',r.truth);}
  }
  const n=rows.length,accs=rows.filter(r=>r.acc!=null).map(r=>r.acc);
  const sum={images:n,picked:rows.filter(r=>r.pick).length,e2e:rows.filter(r=>r.e2e).length,geom:rows.filter(r=>r.geom).length,
    points:rows.reduce((a,r)=>a+(r.end?r.end.nPts:0),0),pointsAll:rows.filter(r=>r.end).length*3,
    meanAcc:accs.reduce((a,b)=>a+b,0)/Math.max(1,accs.length),solid:rows.filter(r=>r.end&&r.end.solid).length,sectionImages:rows.filter(r=>r.end).length};
  console.log(`\nimages ${n}: right task ${sum.picked}/${n}, end-to-end ${sum.e2e}/${n} (same construction ${sum.geom}/${n}), solid right ${sum.solid}/${sum.sectionImages}, points right ${sum.points}/${sum.pointsAll}, mean char accuracy ${(sum.meanAcc*100).toFixed(1)}%  (${((Date.now()-t0)/1000).toFixed(0)} s)`);
  if(lastRun)fs.writeFileSync(lastRun,JSON.stringify({summary:sum,rows},null,1));
  return {summary:sum,rows};
}
module.exports={OUT,ONLY,VERBOSE,args,opt,OCR,tessReadPart:readPart,MAX1,MAX2,terminate:async()=>{if(pool)await Promise.all(pool.map(x=>x.w.terminate()));},parseTask,buildTask,lev,canon,charAcc,inter,area,pointsOf,samePoints,geomKey,endToEnd,loadTruth,report};
if(require.main===module)main().catch(e=>{console.error(e);process.exit(1);});
