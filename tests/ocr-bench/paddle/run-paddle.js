// The OCR benchmark with PaddleOCR (PP-OCRv5 mobile det + eslav/cyrillic rec, ONNX) instead of Tesseract:
// the same photos, the same runOcr flow (whole photo → pickTask → enlarged second reading → secondReading),
// the same parse.js and the same measures as run.js.
//   node tests/ocr-bench/paddle/run-paddle.js [--dir out/holdout] [--only p03] [-v]
//        [--rec eslav|cyrillic] [--det1 1600] [--det2 1600] [--prep raw|app] [--decode plain|constrained]
//        [--threads 1] [--pass2 both|none]
// Models: tests/ocr-bench/paddle/models/<name>/inference.onnx (+ inference.yml), from huggingface.co/PaddlePaddle.
'use strict';
const fs=require('fs'),path=require('path');
const B=require('../run.js');                     // measures, truth, ocr.js, parse.js (and the --dir/--only options)
const sharp=require('sharp');
const ort=require('onnxruntime-node');
const yaml=require('js-yaml');
// the engine and the constrained decoder are the browser's own code
const {paddleEngine,paddleConstrained,PADDLE_DICT}=require('../../../js/ocr-paddle.js');
const IDX=B.opt('--idx'),BOOST=B.opt('--boost');
const constrainedDecoder=(ctx,E)=>paddleConstrained(ctx,E,{...(IDX!=null?{idx:+IDX}:{}),...(BOOST?{boost:+BOOST}:{})});
const MODELS=path.join(__dirname,'models');
const opt=B.opt;
const REC=opt('--rec')||'eslav',DET1=+(opt('--det1')||1600),DET2=+(opt('--det2')||1600);
const PREP=opt('--prep')||'raw',DECODE=opt('--decode')||'plain',THREADS=+(opt('--threads')||0),PASS2=opt('--pass2')||'both';
const RECDIR=opt('--recdir'),DETDIR=opt('--detdir');   // other model folders (e.g. int8 copies)
const CTX=opt('--ctx')||'first';
// --pad 0.6: the frame read by Paddle is grown by that many of its own heights' worth of a line (see js/ocr-paddle.js)
const PAD=+(opt('--pad')||0);
// --tta "0,1;0.05,1;-0.05,1": each line read shifted/scaled, probabilities averaged (js/ocr-paddle.js)
const TTA=opt('--tta'),TTAV=TTA?TTA.split(';').map(v=>v.split(',').map(Number)):null;
const padCrop=(c,k)=>{const {paddlePad}=require('../../../js/ocr-paddle.js');return paddlePad(c,k);};
const NW=+(opt('--par')||3),SQ1=+(opt('--sq1')||1),SQ2=+(opt('--sq2')||1);

let enginePromise=null;
function engine(){
  if(!enginePromise)enginePromise=(async()=>{
    const so={logSeverityLevel:3,...(THREADS?{intraOpNumThreads:THREADS,interOpNumThreads:1}:{})};
    const recDir=path.join(MODELS,RECDIR||`${REC}_PP-OCRv5_mobile_rec_onnx`);
    const det=await ort.InferenceSession.create(path.join(MODELS,DETDIR||'PP-OCRv5_mobile_det_onnx','inference.onnx'),so);
    const rec=await ort.InferenceSession.create(path.join(recDir,'inference.onnx'),so);
    const dict=yaml.load(fs.readFileSync(path.join(recDir,'inference.yml'),'utf8')).PostProcess.character_dict.map(String);
    // eslav: the dictionary built into js/ocr-paddle.js (checked against the model's own)
    if(REC==='eslav'&&!RECDIR&&dict.join('')!==PADDLE_DICT.join(''))throw new Error('PADDLE_DICT differs from inference.yml');
    return paddleEngine(ort,{det,rec,dict:REC==='eslav'?undefined:dict});
  })();
  return enginePromise;
}
// a part of the photo as RGB bytes (prep app = photoPart's grey + contrast(1.4) brightness(1.05))
async function photoPart(file,c0){
  const m=await sharp(file).metadata(),W=m.width,H=m.height;
  const left=Math.max(0,Math.round(c0.x*W)),top=Math.max(0,Math.round(c0.y*H));
  const width=Math.min(W-left,Math.max(1,Math.round(c0.w*W))),height=Math.min(H-top,Math.max(1,Math.round(c0.h*H)));
  let im=sharp(file).extract({left,top,width,height});
  if(PREP==='app')im=im.grayscale().linear(1.4*1.05,(128-1.4*128)*1.05);
  const {data,info}=await im.removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  return {data,width:info.width,height:info.height,channels:info.channels};
}
const timing={det:0,rec:0,n:0};
// recognised boxes are cached with the useful part of their probabilities (top 6 per step and every Latin
// capital and digit), so decoders can be tried in seconds
const CACHE=path.join(B.OUT,'cache-paddle'),crypto=require('crypto');
function keep(E,c){const ch=E.dict[c];return /^[A-Z0-9]$/.test(ch);}
function pack(E,items){
  return items.map(it=>{
    const sp=[];
    for(let t=0;t<it.T;t++){
      const row=it.probs.subarray(t*it.C,(t+1)*it.C),top=[...row.keys()].sort((a,b)=>row[b]-row[a]).slice(0,6);
      for(let c=0;c<it.C;c++)if((top.includes(c)||keep(E,c))&&row[c]>1e-5)sp.push(t,c,+row[c].toPrecision(4));
    }
    return {q:it.q,bw:it.bw,bh:it.bh,w:it.w,stepPx:it.stepPx,T:it.T,C:it.C,sp};
  });
}
function unpack(items){
  return items.map(it=>{const probs=new Float32Array(it.T*it.C);for(let i=0;i<it.sp.length;i+=3)probs[it.sp[i]*it.C+it.sp[i+1]]=it.sp[i+2];return {...it,probs};});
}
async function readPart(file,c0,detSide,ctx,squeeze=1){
  const E=await engine();
  const r4=x=>Math.round(x*1e4)/1e4;
  const key=crypto.createHash('md5').update([crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex'),r4(c0.x),r4(c0.y),r4(c0.w),r4(c0.h),detSide,REC+(RECDIR?'/'+RECDIR:''),(DETDIR||''),PREP,'v1'+(squeeze!==1?'sq'+squeeze:'')+(TTA&&c0.w*c0.h<1?'tta'+TTA:'')].join('|')).digest('hex');
  const cf=path.join(CACHE,key+'.json');
  let items,size;
  if(fs.existsSync(cf)&&!B.args.includes('--no-cache')){const c=JSON.parse(fs.readFileSync(cf,'utf8'));items=unpack(c.items);size=c.size;}
  else{
    const img=await photoPart(file,c0),t0=Date.now();
    const raw=await E.recognize(img,await E.detect(img,{detSide}),{squeeze,...(TTAV&&c0.w*c0.h<1?{tta:TTAV}:{})});
    timing.rec+=Date.now()-t0;timing.n++;
    size=[img.width,img.height];
    const packed=pack(E,raw);
    fs.mkdirSync(CACHE,{recursive:true});fs.writeFileSync(cf,JSON.stringify({size,items:packed}));
    items=unpack(packed);
  }
  // the lines of these boxes, decoded plainly or (ctx = the text of the first reading) with constraints
  const linesOf=(ctx,keep)=>{
    // --ctx self|both: the names are learnt from this reading decoded plainly (and the first reading)
    if(ctx&&CTX!=='first'){const own=B.OCR.joinLines(B.OCR.ocrLines({lines:E.lines(keep?items.filter(it=>keep(it,size)):items),paddle:true},size[0],size[1],c0));ctx={text:CTX==='self'?own:ctx.text+' . '+own};}
    const decode=DECODE==='constrained'&&ctx?constrainedDecoder(ctx,E):null;
    const lines=E.lines(keep?items.filter(it=>keep(it,size)):items,{decode});
    return {lines:B.OCR.ocrLines({lines,paddle:true},size[0],size[1],c0),raw:lines};
  };
  return {...linesOf(ctx),linesOf};
}
const CROP_ALL={x:0,y:0,w:1,h:1};
// --pass2 none: no second detection; the first reading's boxes are decoded again with constraints
// --pass1 tess: the task is found by Tesseract's whole-page reading (as app.js does now), Paddle reads only the frame
const PASS1=opt('--pass1')||'paddle';
async function pipeline(file){
  const R1=PASS1.startsWith('tess')?{lines:await B.tessReadPart(file,CROP_ALL,B.MAX1),linesOf:()=>({lines:[]})}:await readPart(file,CROP_ALL,DET1,null,SQ1),lines=R1.lines;
  let t=B.OCR.pickTask(lines);
  // --pass1 tess+: Tesseract found no section task → Paddle reads the whole photo (slow, but only then)
  if(PASS1==='tess+'&&!(t&&t.found)){
    const R=await readPart(file,CROP_ALL,DET1,null,SQ1),t2=B.OCR.pickTask(R.lines);
    if(t2&&t2.found){
      if(t2.box.w*t2.box.h<.6){const l2=(await readPart(file,t2.box,DET2,{text:t2.text})).lines,s=B.OCR.secondReading(t2,l2,PASS2);return {box:t2.box,text:s.text,first:t2.text,second:s.text,found:true,many:t2.many,lines};}
      const t3=B.OCR.pickTask(R.linesOf({text:t2.text}).lines);
      return {box:t2.box,text:t3&&t3.found?t3.text:t2.text,first:t2.text,found:true,many:t2.many,lines};
    }
  }
  if(!t)return {none:true,lines};
  // --jit 0.003: the frame a little tighter (top and bottom), as the browser's Tesseract may give it
  const JIT=+(opt('--jit')||0);
  const crop=JIT?{x:t.box.x+JIT,y:t.box.y+JIT,w:t.box.w-2*JIT,h:t.box.h-2*JIT}:t.box;let text=t.text,second=null;
  if(PASS2==='reuse'){
    // no second detection: the first reading's boxes inside the frame, recognised again at full width
    const R=await readPart(file,CROP_ALL,DET1,null,1);
    const inside=(it,[W,H])=>{const x=it.q.reduce((a,p)=>a+p[0],0)/4/W,y=it.q.reduce((a,p)=>a+p[1],0)/4/H;return x>crop.x&&x<crop.x+crop.w&&y>crop.y&&y<crop.y+crop.h;};
    const s=B.OCR.secondReading(t,R.linesOf({text:t.text},inside).lines,'both');
    text=s.text;second=s.text;
  }else if(PASS1==='tess'||PASS1==='tess+'){
    let l2=(await readPart(file,PAD?padCrop(crop,PAD):crop,DET2,{text:t.text})).lines;
    if(PAD&&!B.args.includes('--keep-all'))l2=require('../../../js/ocr-paddle.js').paddleInside(l2,crop);
    const s=B.OCR.secondReading(t,l2,crop.w*crop.h<.6?PASS2:'repick');
    text=s.text;second=s.text;
  }else if(PASS2!=='none'&&crop.w*crop.h<.6){
    // as app.js: a small frame is read again enlarged; the constrained decoder learns the vertex names
    // from the text of the first reading
    const l2=(await readPart(file,crop,DET2,{text:t.text},SQ2)).lines;
    const s=B.OCR.secondReading(t,l2,PASS2);
    text=s.text;second=s.text;
  }else if(DECODE==='constrained'){
    // a big frame (or --pass2 none): the first reading's boxes decoded again with the constraints (paddleRedo)
    const t2=B.OCR.pickTask(R1.linesOf({text:t.text}).lines);
    if(t2&&t2.found){text=t2.text;second=t2.text;}
  }
  return {box:crop,text,first:t.text,second,found:t.found,many:t.many,lines};
}
async function main(){
  const items=B.loadTruth();
  const t0=Date.now(),results=[];
  let i=0;
  await Promise.all(Array.from({length:NW},async()=>{while(i<items.length){const p=items[i++];results.push({p,r:await pipeline(path.join(B.OUT,p.file))});}}));
  B.report(results,t0,path.join(B.OUT,'last-run-paddle.json'));
  await B.terminate();
  if(timing.n)console.error(`readings ${timing.n}, ${(timing.rec/timing.n/1000).toFixed(2)} s per reading (det+rec, ${NW} in parallel)`);
}
if(require.main===module)main().catch(e=>{console.error(e);process.exit(1);});
module.exports={engine,photoPart,readPart};
