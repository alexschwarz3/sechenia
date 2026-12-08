// How long PaddleOCR takes with onnxruntime-web (the wasm build a phone browser gets: one thread, SIMD),
// run in node: node tests/ocr-bench/paddle/time-web.js [p03.jpg] [--det1 1600] [--threads 1]
'use strict';
const fs=require('fs'),path=require('path');
const ort=require('onnxruntime-web');
ort.env.logLevel='error';
const sharp=require('sharp'),yaml=require('js-yaml');
const {paddleEngine}=require('../../../js/ocr-paddle.js');
const args=process.argv.slice(2),opt=k=>{const i=args.indexOf(k);return i<0?null:args[i+1];};
const M=path.join(__dirname,'models'),file=path.join(__dirname,'..','out',args.find(a=>/\.jpg$/.test(a))||'p03.jpg');
(async()=>{
  ort.env.wasm.numThreads=+(opt('--threads')||1);
  const t0=Date.now();
  const det=await ort.InferenceSession.create(fs.readFileSync(path.join(M,(opt('--det')||'PP-OCRv5_mobile_det_onnx')+'/inference.onnx')),{executionProviders:['wasm'],logSeverityLevel:3});
  const rec=await ort.InferenceSession.create(fs.readFileSync(path.join(M,(opt('--rec')||'eslav_PP-OCRv5_mobile_rec_onnx')+'/inference.onnx')),{executionProviders:['wasm'],logSeverityLevel:3});
  const dict=yaml.load(fs.readFileSync(path.join(M,'eslav_PP-OCRv5_mobile_rec_onnx/inference.yml'),'utf8')).PostProcess.character_dict.map(String);
  const tm={det:0,rec:0,recW:0};
  for(const [k,S] of [['det',det],['rec',rec]]){const run=S.run.bind(S);S.run=async f=>{const t=Date.now();const r=await run(f);tm[k]+=Date.now()-t;if(k==='rec')tm.recW+=Object.values(f)[0].dims[0]*Object.values(f)[0].dims[3];return r;};}
  const E=paddleEngine(ort,{det,rec,dict});
  console.log('load sessions',Date.now()-t0,'ms');
  const {data,info}=await sharp(file).extract(opt('--crop')?(([l,t,w,h])=>({left:l,top:t,width:w,height:h}))(opt('--crop').split(',').map(Number)):{left:0,top:0,width:3000,height:4000}).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const img={data,width:info.width,height:info.height,channels:info.channels};
  for(const side of [+(opt('--det1')||1600)]){
    let t=Date.now();const boxes=await E.detect(img,{detSide:side});const td=Date.now()-t;
    t=Date.now();const items=await E.recognize(img,boxes,{});const tr=Date.now()-t;
    const chars=items.reduce((a,it)=>a+E.greedy(it).length,0);
    console.log(`det ${side}: ${td} ms, ${boxes.length} boxes; rec ${tr} ms, ${chars} chars; in the models: det ${tm.det} ms, rec ${tm.rec} ms (${tm.recW} px of strips)`);
  }
})();
