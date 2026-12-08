// What js/ocr.js made of one benchmark photo (from the cache of run.js): lines, columns, blocks, scores.
// node tests/ocr-bench/dump.js p03 [2]   — 2: the second (enlarged) reading of the chosen frame
'use strict';
const fs=require('fs'),path=require('path');
const CACHE=path.join(__dirname,'out','cache'),DIR=process.env.DIR?path.resolve(process.env.DIR):path.join(__dirname,'out');
const OCR=require('../../js/ocr.js');
const want=process.argv[2]+'.jpg',pass=+(process.argv[3]||1);
const last=JSON.parse(fs.readFileSync(path.join(DIR,'last-run.json'),'utf8')).rows.find(r=>r.file===want)||{};
const r4=x=>Math.round(x*1e4)/1e4;
for(const f of fs.readdirSync(CACHE)){
  const c=JSON.parse(fs.readFileSync(path.join(CACHE,f),'utf8'));
  if(c.file!==want)continue;
  const full=c.crop.w===1&&c.crop.h===1;
  if(pass===1&&!full)continue;
  if(process.env.W&&c.width!=+process.env.W)continue;
  if(pass===2&&(full||!last.box||r4(last.box.x)!==r4(c.crop.x)||r4(last.box.y)!==r4(c.crop.y)))continue;
  const lines=OCR.ocrLines(c.data,c.width,c.height,c.crop);
  console.log('crop',c.crop,'tilt',(lines[0]&&lines[0].frame.th*180/Math.PI).toFixed(2));
  const cols=OCR.ocrColumns(lines);
  cols.forEach((col,ci)=>{
    console.log(`--- column ${ci}: ${col.length} lines`);
    for(const l of [...col].sort((a,b)=>a.v-b.v))
      console.log(`${l.note?'*':' '} v=${l.v.toFixed(4)} u=${l.u0.toFixed(3)}..${l.u1.toFixed(3)} rh=${l.rh.toFixed(4)} c=${Math.round(l.conf)} | ${l.text}`);
  });
  for(const col of cols)for(const b of OCR.ocrBlocks(col).blocks)console.log(`[${OCR.ocrScore(b)}]${b.num?' num':''}${b.note?' note':''} ${OCR.joinLines(b.lines).slice(0,110)}`);
  const t=OCR.pickTask(lines);
  console.log('PICK',t&&{box:t.box,found:t.found,many:t.many,conf:t.conf&&t.conf.toFixed(0)},'\n',t&&t.text);
}
