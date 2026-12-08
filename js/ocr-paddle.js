'use strict';
// Photo → lines with PaddleOCR (PP-OCRv5 mobile: DB text detection + eslav CTC recognition, Apache-2.0,
// huggingface.co/PaddlePaddle), run in the browser by onnxruntime-web (wasm). No AI service, nothing is sent.
// The lines come out in the shape js/ocr.js reads from Tesseract, so ocrLines/pickTask/secondReading stay.
// Loaded lazily by app.js on the first photo; the same code is measured in node (tests/ocr-bench/paddle).
//   const lines=await paddleRead(canvas,crop,ctx,status)  // canvas = the part of the photo, crop = its place
//   ctx = {text: the first reading} → vertex and point names are decoded as Latin capitals and digits
//   paddleRedo(ctx) → the last reading decoded again with ctx (no second detection)

// the characters of eslav_PP-OCRv5_mobile_rec (its inference.yml); CTC: 0 = blank, then these, then the space
const PADDLE_DICT=Array.from("!\"#$%&'()*+,-./0123456789:;<=>?ABCDEFGHIJKLMNOPQRSTUVWXYZ[]_`abcdefghijklmnopqrstuvwxyz\u00a9\u2025{}\\|@^~\u00f7\u2215\u2219\u22c5\u00b7\u00b1\u2213\u2229\u222a\u25a1\u2190\u2194\u21d2\u21d0\u21d4\u2200\u2203\u2204\u2234\u2235\u221d\u221e\u22a5\u221f\u2220\u2221\u2222\u2032\u2033\u2225\u22be\u22bf\u2202\u222b\u222c\u222d\u222e\u222f\u2230\u2211\u220f\u221a\u221b\u221c\u2231\u2232\u2233\u2236\u2237\u223c\u00ae\u2109\u03a9\u2127\u212b\u2300\u210f\u2140\u237a\u2375\u00a2\u20ac\u00a3\u00a5\u20bf\u2160\u2161\u2162\u2163\u2164\u2165\u2166\u2167\u2168\u2169\u216a\u216b\u2170\u2171\u2172\u2173\u2174\u2175\u2176\u2177\u2178\u2179\u217a\u217b\u2780\u2781\u2782\u2783\u2784\u2785\u2786\u2787\u2788\u2789\u278a\u278b\u278c\u278d\u278e\u278f\u2790\u2791\u2792\u2793\u2776\u2777\u2778\u2779\u277a\u277b\u277c\u277d\u277e\u277f\u2460\u2461\u2462\u2463\u2464\u2465\u2466\u2467\u2468\u2469\u25cf\u25b6\u{1d462}\ufe3d\u2013\ufe65\u{1d713}\u2022\u220b\u0192\u0966\u2b06\u1ea0\u25c0\uf8ff\u25ab\ufe3e\u00c0\u00c1\u00c2\u00c3\u00c4\u00c5\u00c6\u00c7\u00c8\u00c9\u00ca\u00cb\u00cc\u00cd\u00ce\u00cf\u00d0\u00d1\u00d2\u00d3\u00d4\u00d5\u00d6\u00d8\u00d9\u00da\u00db\u00dc\u00dd\u00de\u00e0\u00e1\u00e2\u00e3\u00e4\u00e5\u00e6\u00e7\u00e8\u00e9\u00ea\u00eb\u00ec\u00ed\u00ee\u00ef\u00f0\u00f1\u00f2\u00f3\u00f4\u00f5\u00f6\u00f8\u00f9\u00fa\u00fb\u00fc\u00fd\u00fe\u00ff\u00a1\u00a4\u00a6\u00a7\u00a8\u00aa\u00ab\u00ac\u00af\u00b0\u00b2\u00b3\u00b4\u00b5\u00b6\u00b8\u00b9\u00ba\u00bb\u00bc\u00bd\u00be\u00bf\u00d7\u2010\u2011\u2012\u2014\u2015\u2016\u2017\u2018\u2019\u201a\u201b\u201c\u201d\u201e\u201f\u2020\u2021\u2023\u2024\u2026\u2027\u2030\u2034\u2035\u2036\u2037\u2038\u2039\u203a\u203b\u203c\u203d\u203e\u20a4\u20a1\u20b9\u2212\u2216\u2217\u2248\u2260\u2261\u2264\u2265\u2282\u2283\u2191\u2192\u2193\u2195\u2122\u2126\u212e\u2206\u2713\u2717\u2718\u25aa\u25fc\u2714\u2715\u2611\u2612№\u20bd\u20b4\u0391\u03b1\u0392\u03b2\u0393\u03b3\u0394\u03b4\u0395\u03b5\u0396\u03b6\u0397\u03b7\u0398\u03b8\u0399\u03b9\u039a\u03ba\u039b\u03bb\u039c\u03bc\u039d\u03bd\u039e\u03be\u039f\u03bf\u03a0\u03c0\u03a1\u03c1\u03a3\u03c3\u03c2\u03a4\u03c4\u03a5\u03c5\u03a6\u03c6\u03a7\u03c7\u03a8\u03c8\u03c9АБВГҐДЕЁЄЖЗИІЇЙКЛМНОПРСТУЎФХЦЧШЩЪЫЬЭЮЯабвгґдеёєжзиіїйклмнопрстуўфхцчшщъыьэюя");

// ---- the engine: an image as RGB(A) bytes {data,width,height,channels} → recognised boxes → lines ----
// ort = onnxruntime (web or node), M = {det, rec: InferenceSession, dict}
function paddleEngine(ort,M){
  const dict=['',...(M.dict||PADDLE_DICT),' '];
  // bilinear sample at (x,y) in image pixels → out[o..o+2]
  function sample(img,x,y,out,o){
    x=Math.min(img.width-1.001,Math.max(0,x));y=Math.min(img.height-1.001,Math.max(0,y));
    const x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,W=img.width,ch=img.channels,d=img.data;
    const i00=(y0*W+x0)*ch,i10=i00+ch,i01=i00+W*ch,i11=i01+ch;
    for(let c=0;c<3;c++)out[o+c]=(d[i00+c]*(1-fx)+d[i10+c]*fx)*(1-fy)+(d[i01+c]*(1-fx)+d[i11+c]*fx)*fy;
  }
  // a quadrilateral of the image (tl,tr,br,bl) → w×h RGB floats, s×s samples per pixel when it shrinks
  function warp(img,q,w,h,s){
    const out=new Float32Array(w*h*3),tmp=new Float32Array(3),[tl,tr,br,bl]=q,n=s*s;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      let r=0,g=0,b=0;
      for(let sy=0;sy<s;sy++)for(let sx=0;sx<s;sx++){
        const u=(i+(sx+.5)/s)/w,v=(j+(sy+.5)/s)/h;
        sample(img,(tl[0]*(1-u)+tr[0]*u)*(1-v)+(bl[0]*(1-u)+br[0]*u)*v-.5,(tl[1]*(1-u)+tr[1]*u)*(1-v)+(bl[1]*(1-u)+br[1]*u)*v-.5,tmp,0);
        r+=tmp[0];g+=tmp[1];b+=tmp[2];
      }
      const o=(j*w+i)*3;out[o]=r/n;out[o+1]=g/n;out[o+2]=b/n;
    }
    return out;
  }
  // ---- detection (DB): probability map → rotated boxes of text lines ----
  async function detect(img,o){
    const side=o.detSide||1600,k=Math.min(1,side/Math.max(img.width,img.height));
    const W=Math.max(32,Math.round(img.width*k/32)*32),H=Math.max(32,Math.round(img.height*k/32)*32);
    const rgb=warp(img,[[0,0],[img.width,0],[img.width,img.height],[0,img.height]],W,H,Math.max(1,Math.min(3,Math.round(1/k))));
    const t=new Float32Array(3*W*H),mean=[.485,.456,.406],std=[.229,.224,.225],HW=W*H;
    for(let p=0;p<HW;p++)for(let c=0;c<3;c++)t[c*HW+p]=(rgb[p*3+(2-c)]/255-mean[c])/std[c];   // BGR, as PaddleOCR
    const res=await M.det.run({[M.det.inputNames[0]]:new ort.Tensor('float32',t,[1,3,H,W])});
    const P=res[M.det.outputNames[0]].data,sx=img.width/W,sy=img.height/H;
    return dbBoxes(P,W,H,o).map(b=>b.map(([x,y])=>[x*sx,y*sy]));
  }
  function dbBoxes(P,W,H,o){
    const thr=o.thresh||.3,boxThr=o.boxThresh||.6,unclip=o.unclip||1.5;
    const lab=new Uint8Array(W*H),boxes=[],stack=[];
    for(let s=0;s<W*H;s++){
      if(lab[s]||P[s]<=thr)continue;
      lab[s]=1;stack.push(s);
      const rows=new Map();let sum=0,cnt=0;
      while(stack.length){
        const p=stack.pop(),x=p%W,y=(p-x)/W;sum+=P[p];cnt++;
        const r=rows.get(y);if(!r)rows.set(y,[x,x]);else{if(x<r[0])r[0]=x;if(x>r[1])r[1]=x;}
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=W||Y>=H)continue;
          const q=Y*W+X;if(!lab[q]&&P[q]>thr){lab[q]=1;stack.push(q);}
        }
      }
      if(cnt<6||sum/cnt<boxThr)continue;
      const pts=[];for(const [y,[a,b]] of rows)pts.push([a,y],[b+1,y],[a,y+1],[b+1,y+1]);
      let r=minRect(hull(pts));
      if(Math.min(r.w,r.h)<3)continue;
      const d=r.w*r.h*unclip/(2*(r.w+r.h));
      r={...r,w:r.w+2*d,h:r.h+2*d};
      if(Math.min(r.w,r.h)<5)continue;
      boxes.push(rectPts(r));
    }
    return boxes;
  }
  function hull(p){
    p=p.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),lo=[],up=[];
    for(const q of p){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],q)<=0)lo.pop();lo.push(q);}
    for(let i=p.length-1;i>=0;i--){const q=p[i];while(up.length>1&&cr(up[up.length-2],up[up.length-1],q)<=0)up.pop();up.push(q);}
    return lo.slice(0,-1).concat(up.slice(0,-1));
  }
  // the smallest rectangle around a convex polygon; w is along the text (the longer side)
  function minRect(h){
    let best=null;
    for(let i=0;i<h.length;i++){
      const a=h[i],b=h[(i+1)%h.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)continue;
      const ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L;
      let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
      for(const q of h){const u=q[0]*ux+q[1]*uy,v=-q[0]*uy+q[1]*ux;if(u<u0)u0=u;if(u>u1)u1=u;if(v<v0)v0=v;if(v>v1)v1=v;}
      const ar=(u1-u0)*(v1-v0);
      if(!best||ar<best.ar)best={ar,ux,uy,u0,u1,v0,v1};
    }
    if(!best)return {cx:h[0][0],cy:h[0][1],w:0,h:0,ux:1,uy:0};
    let {ux,uy,u0,u1,v0,v1}=best,w=u1-u0,hh=v1-v0;
    const cu=(u0+u1)/2,cv=(v0+v1)/2,cx=cu*ux-cv*uy,cy=cu*uy+cv*ux;
    if(hh>w){[w,hh]=[hh,w];[ux,uy]=[-uy,ux];}
    if(ux<0){ux=-ux;uy=-uy;}
    return {cx,cy,w,h:hh,ux,uy};
  }
  const rectPts=r=>{const a=r.w/2,b=r.h/2,ux=r.ux,uy=r.uy,vx=-uy,vy=ux;
    return [[r.cx-a*ux-b*vx,r.cy-a*uy-b*vy],[r.cx+a*ux-b*vx,r.cy+a*uy-b*vy],[r.cx+a*ux+b*vx,r.cy+a*uy+b*vy],[r.cx-a*ux+b*vx,r.cy-a*uy+b*vy]];};

  // ---- recognition (CTC): each box → a 48 px high strip → probabilities per time step ----
  const RH=48;
  async function recognize(img,boxes,o={},progress){
    const items=boxes.map(q=>{
      const bw=Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1]),bh=Math.hypot(q[3][0]-q[0][0],q[3][1]-q[0][1]);
      return {q,bw,bh,w:Math.max(8,Math.min(o.maxRecW||3200,Math.round(RH*bw/Math.max(1,bh)*(o.squeeze||1))))};
    }).filter(it=>it.bh>4&&it.bw>it.bh*.6);
    items.sort((a,b)=>a.w-b.w);                       // batches of similar width
    // o.tta: [[dy, s], …] each line is also read shifted by dy and scaled by s of its height; the
    // probabilities are averaged (one reading changes with a pixel of the frame, the mean much less)
    const V=o.tta||[[0,1]],B=Math.max(1,Math.floor((o.batch||8)/V.length));
    const vq=(q,[dy,s])=>{const c=[(q[0][0]+q[3][0])/2,(q[0][1]+q[3][1])/2],d=[(q[1][0]+q[2][0])/2,(q[1][1]+q[2][1])/2];
      return q.map((p,k)=>{const m=k<2?c:d,mm=k===0||k===3?c:d,o2=[p[0]-mm[0],p[1]-mm[1]],h=[q[3][0]-q[0][0],q[3][1]-q[0][1]];
        return [mm[0]+o2[0]*s+h[0]*dy,mm[1]+o2[1]*s+h[1]*dy];});};
    for(let i=0;i<items.length;i+=B){
      const bt=items.slice(i,i+B),Wb=Math.max(...bt.map(it=>it.w)),HW=RH*Wb,n0=bt.length*V.length;
      const t=new Float32Array(n0*3*HW);
      bt.forEach((it,n)=>V.forEach((v,j)=>{
        const rgb=warp(img,vq(it.q,v),it.w,RH,Math.max(1,Math.min(4,Math.round(it.bh/RH+.3)))),base=(n*V.length+j)*3*HW;
        for(let y=0;y<RH;y++)for(let x=0;x<it.w;x++){const p=(y*it.w+x)*3;for(let c=0;c<3;c++)t[base+c*HW+y*Wb+x]=(rgb[p+2-c]/255-.5)/.5;}
      }));
      const res=await M.rec.run({[M.rec.inputNames[0]]:new ort.Tensor('float32',t,[n0,3,RH,Wb])});
      const out=res[M.rec.outputNames[0]],[,T,C]=out.dims;
      bt.forEach((it,n)=>{
        const pr=new Float32Array(T*C);
        for(let j=0;j<V.length;j++){const o0=(n*V.length+j)*T*C;for(let k=0;k<T*C;k++)pr[k]+=out.data[o0+k]/V.length;}
        it.probs=pr;it.T=T;it.C=C;it.stepPx=Wb/T;
      });
      if(progress)progress(Math.min(1,(i+B)/items.length));
    }
    return items;
  }
  // greedy CTC: [{c, p, t, i}] (character, probability, time step, class)
  function greedy(it){
    const {probs,T,C}=it,res=[];let prev=0;
    const steps=Math.min(T,Math.ceil(it.w/it.stepPx)+1);
    for(let t=0;t<steps;t++){
      let bi=0,bp=-1;const row=t*C;
      for(let c=0;c<C;c++){const p=probs[row+c];if(p>bp)bp=p,bi=c;}
      if(bi&&bi!==prev)res.push({c:dict[bi],p:bp,t,i:bi});
      prev=bi;
    }
    return res;
  }
  // a line in Tesseract's shape: text, confidence, bbox, baseline, row height, words with their boxes
  function toLine(it,chars){
    const q=it.q,at=(f,v)=>{const a=[q[0][0]+(q[1][0]-q[0][0])*f,q[0][1]+(q[1][1]-q[0][1])*f],b=[q[3][0]+(q[2][0]-q[3][0])*f,q[3][1]+(q[2][1]-q[3][1])*f];return [a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v];};
    const box=pts=>({x0:Math.min(...pts.map(p=>p[0])),y0:Math.min(...pts.map(p=>p[1])),x1:Math.max(...pts.map(p=>p[0])),y1:Math.max(...pts.map(p=>p[1]))});
    const ws=[];let cur=null;
    for(const ch of chars){if(ch.c===' '){cur=null;continue;}if(!cur){cur=[];ws.push(cur);}cur.push(ch);}
    const words=ws.map(w=>{
      const f0=Math.max(0,(w[0].t-.5)*it.stepPx/it.w),f1=Math.min(1,(w[w.length-1].t+1.5)*it.stepPx/it.w);
      return {text:w.map(c=>c.c).join(''),confidence:100*w.reduce((a,c)=>a+c.p,0)/w.length,bbox:box([at(f0,0),at(f1,0),at(f1,1),at(f0,1)])};
    });
    const sig=chars.filter(c=>c.c!==' ');
    // the DB box is ~1.6 times the letters high; the baseline is a little above its bottom
    const b0=at(0,.8),b1=at(1,.8);
    return {text:words.map(w=>w.text).join(' '),confidence:sig.length?100*sig.reduce((a,c)=>a+c.p,0)/sig.length:0,bbox:box(q),
      baseline:{x0:b0[0],y0:b0[1],x1:b1[0],y1:b1[1]},rowAttributes:{row_height:it.bh/1.6},words};
  }
  // recognised boxes → lines, top to bottom (o.decode: another decoder instead of the greedy one)
  function lines(items,o={}){
    const out=[];
    for(const it of items){const chars=o.decode?o.decode(it,{greedy,dict}):greedy(it);if(chars.length)out.push(toLine(it,chars));}
    return out.sort((a,b)=>a.bbox.y0-b.bbox.y0||a.bbox.x0-b.bbox.x0);
  }
  return {detect,recognize,greedy,lines,dict};
}

// ---- constrained decoding of point and vertex names ----
// A token that is a name (ABCDA1B1C1D1, AA1, «точка N», «сF» = CF, «плоскостью Мик» = MNK) is decoded again
// over its own time steps with only Latin capitals and digits allowed (letters of the solid and of the points
// of the first reading get a bonus), and a lost index 1 is put back: the small lowered «1» is read as a weak
// comma or nothing, so a step with enough «,.;_1» right after a vertex letter that has an index is «1».
// ctx = {text: the first reading}, E = paddleEngine(…)
function paddleConstrained(ctx,E,o={}){
  const boost=o.boost||3,idxThr=o.idx==null?.3:o.idx;
  const parse=typeof parseTask!=='undefined'?parseTask:require('./parse.js').parseTask;
  const S=new Set(),I=new Set();     // letters of names; vertex letters that have an index 1
  try{
    const r=parse(ctx.text||'');
    for(const l of r.labels||[]){S.add(l[0]);if(l.length>1)I.add(l[0]);}
    for(const p of r.points||[]){I.delete(p.name[0]);if(/^[A-Z]$/.test(p.name[0]))S.add(p.name[0]);}
  }catch(e){}
  const dict=E.dict,letter=dict.map(c=>/^[A-Za-zА-Яа-яЁё0-9№]$/.test(c)),ok=dict.map(c=>/^[A-Z0-9]$/.test(c)),inS=dict.map(c=>S.has(c));
  const one=dict.indexOf('1'),idxCls=[',','.',';','_','1'].map(c=>dict.indexOf(c)).filter(i=>i>0);
  const isName=(tok,prev,next)=>{
    if(!/^[A-Za-zА-ЯЁа-яё0-9№]+$/.test(tok))return false;
    if(prev&&/^плоскост/.test(prev)&&tok.length<=4&&/^[A-Za-zА-ЯЁа-яё]+$/.test(tok)&&!/^(и|к|с|в)$/i.test(tok))return true;
    if(/[а-яё]{2,}|[a-z]{2,}/.test(tok))return false;              // a word
    const caps=(tok.match(/[A-ZА-ЯЁ№]/g)||[]).length,lat=/[A-Z]/.test(tok);
    if(/[а-яёa-z]/.test(tok))return lat&&tok.length<=4;            // «сF»: a small letter glued to a name
    if(tok.length>=2)return caps>=1;
    if(!caps)return false;
    // one capital: «точка N лежит», «M, N и K» — but not «В кубе», «С помощью»
    if(!(next&&/^[а-яё]/.test(next)))return true;
    return !!prev&&(/^точк|^и$|^,$/.test(prev)||/^[A-Z][A-Z0-9]*$/.test(prev));
  };
  return (it,{greedy})=>{
    const g=greedy(it);
    if(!g.length)return g;
    const toks=[];let cur=null;                       // runs of letters and digits; signs and spaces apart
    g.forEach((c,i)=>{
      if(/[A-Za-zА-Яа-яЁё0-9№]/.test(c.c)){if(!cur){cur={a:i,b:i};toks.push(cur);}else cur.b=i;}
      else{cur=null;toks.push({a:i,b:i,punct:true});}
    });
    const txt=t=>g.slice(t.a,t.b+1).map(c=>c.c).join('');
    // a vertex group glued to the next word: «ABCDABCDплоскостью», «АВСDАВCДточка» → two tokens
    for(let k=0;k<toks.length;k++){
      const t=toks[k];if(t.punct)continue;
      const m=txt(t).match(/^([A-ZА-ЯЁ0-9№]{3,})[а-яё][А-ЯЁа-яё]{2,}$/);
      if(m&&/[A-ZА-ЯЁ№]{2}/.test(m[1])){const cut=t.a+m[1].length;toks.splice(k+1,0,{a:cut,b:t.b,space:true});t.b=cut-1;}
    }
    const words=toks.map(t=>t.punct?(g[t.a].c===' '?null:g[t.a].c):txt(t));
    const out=[];
    const sp=dict.indexOf(' ');
    toks.forEach((t,k)=>{
      if(t.punct){out.push(g[t.a]);return;}
      if(t.space)out.push({c:' ',p:1,t:g[t.a].t,i:sp});
      let prev=null,next=null;
      for(let j=k-1;j>=0;j--)if(words[j]){prev=words[j].toLowerCase();break;}
      for(let j=k+1;j<toks.length;j++)if(words[j]){next=words[j];break;}
      if(!isName(txt(t),prev,next)){out.push(...g.slice(t.a,t.b+1));return;}
      // the scan goes on to the step of a «,.;» right after the name: a small «1» may be read as it
      const nx=t.b<g.length-1?g[t.b+1]:null,pn=nx&&/^[,.;]$/.test(nx.c);
      const t0=g[t.a].t,t1=g[t.b].t,tEnd=nx?nx.t-(pn?0:1):Math.min(it.T-1,t1+3);
      const {probs,C}=it;let last=0;const re=[];
      for(let s=t0;s<=Math.max(t1,tEnd);s++){
        let am=0,mx=probs[s*C];for(let c=1;c<C;c++)if(probs[s*C+c]>mx){mx=probs[s*C+c];am=c;}
        if(pn&&s===nx.t){if(idxThr&&re.length&&I.has(re[re.length-1].c)&&last!==one&&probs[s*C+one]>=.25)re.push({c:'1',p:probs[s*C+one],t:s,i:one});continue;}
        if(idxThr&&(am===0||dict[am]===' ')&&re.length&&I.has(re[re.length-1].c)){
          let m=0;for(const c of idxCls)m+=probs[s*C+c];
          if(m>idxThr&&!(s>t1&&last===one)){re.push({c:'1',p:m,t:s,i:one});last=one;continue;}
        }
        if(s>t1){last=am;continue;}
        let bi=am;
        if(am&&letter[am]){let bp=-1;for(let c=1;c<C;c++)if(ok[c]){const p=probs[s*C+c]*(inS[c]?boost:1);if(p>bp){bp=p;bi=c;}}}
        if(bi&&bi!==last)re.push({c:dict[bi],p:Math.max(probs[s*C+bi],letter[am]?mx:0),t:s,i:bi});
        last=bi;
      }
      out.push(...(re.length?re:g.slice(t.a,t.b+1)));
    });
    return out;
  };
}

// ---- the browser: onnxruntime-web and the two models from CDNs, loaded once, kept in the Cache Storage ----
const PADDLE_URLS={
  ort:'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.wasm.min.js',
  wasm:'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/',
  det:'https://huggingface.co/PaddlePaddle/PP-OCRv5_mobile_det_onnx/resolve/e6f4fa85f00e168c862bc462aebca69eef9b3d3d/inference.onnx',
  rec:'https://huggingface.co/PaddlePaddle/eslav_PP-OCRv5_mobile_rec_onnx/resolve/9a32171fc5718746875e1a261818884517975013/inference.onnx',
};
const PADDLE_OPT={detSide:1600};
// the frame Tesseract found hugs its lines; on a curled page their ends stick out: read a little more around
// it (k = margin in parts of a usual line height, 0.016 of the photo), the task is picked from the lines again
function paddlePad(c,k){
  const m=.016*k,x0=Math.max(0,c.x-m),y0=Math.max(0,c.y-m),x1=Math.min(1,c.x+c.w+m),y1=Math.min(1,c.y+c.h+m);
  return {x:x0,y:y0,w:x1-x0,h:y1-y0};
}
// of the lines read in a grown frame, those whose middle is in the frame itself (no pieces of the neighbours)
const paddleInside=(lines,c)=>lines.filter(l=>{const x=(l.x0+l.x1)/2,y=(l.y0+l.y1)/2;return x>=c.x&&x<=c.x+c.w&&y>=c.y&&y<=c.y+c.h;});
let paddleP=null,paddleLast=null,paddleSay=()=>{};
// a model file: from the cache if it was loaded before, else downloaded with progress (done, total bytes)
async function paddleFetch(url,progress){
  let cache=null;
  try{cache=await caches.open('paddle-ocr-v1');const hit=await cache.match(url);if(hit)return new Uint8Array(await hit.arrayBuffer());}catch(e){cache=null;}
  const r=await fetch(url);
  if(!r.ok)throw new Error('load '+r.status);
  const total=+r.headers.get('content-length')||0,parts=[];let got=0;
  const rd=r.body&&r.body.getReader?r.body.getReader():null;
  if(!rd){const b=new Uint8Array(await r.arrayBuffer());progress(b.length,b.length);return b;}
  for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;progress(got,total);}
  const buf=new Uint8Array(got);let o=0;for(const p of parts){buf.set(p,o);o+=p.length;}
  if(cache)try{await cache.put(url,new Response(buf,{headers:{'content-type':'application/octet-stream'}}));}catch(e){}
  return buf;
}
// status(text): progress messages for the person. The first call may be quiet (a download started in advance);
// a later call with a status makes the rest of the loading visible.
function paddleLoad(status){
  if(status)paddleSay=status;
  if(!paddleP)paddleP=(async()=>{
    const say=t=>paddleSay(t);
    if(typeof ort==='undefined'){
      say('Загружаю распознавание текста — только в первый раз, около 15 МБ…');
      await new Promise((res,rej)=>{const s=document.createElement('script');s.src=PADDLE_URLS.ort;s.onload=res;s.onerror=()=>rej(new Error('load'));document.head.appendChild(s);});
    }
    ort.env.wasm.wasmPaths=PADDLE_URLS.wasm;
    ort.env.logLevel='error';                         // the models carry unused initializers: no warnings
    ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,navigator.hardwareConcurrency||1):1;
    const sizes={det:4.8,rec:7.9},done={det:0,rec:0};
    const show=()=>say(`Загружаю распознавание текста — только в первый раз: ${Math.round((done.det+done.rec)/(sizes.det+sizes.rec)*100)}%`);
    const [d,r]=await Promise.all(['det','rec'].map(k=>paddleFetch(PADDLE_URLS[k],(g,t)=>{done[k]=sizes[k]*(t?g/t:Math.min(.99,g/(sizes[k]*1e6)));show();})));
    say('Готовлюсь читать…');
    const so={executionProviders:['wasm'],graphOptimizationLevel:'all',logSeverityLevel:3};
    const det=await ort.InferenceSession.create(d,so),rec=await ort.InferenceSession.create(r,so);
    return paddleEngine(ort,{det,rec});
  })().catch(e=>{paddleP=null;throw e;});
  return paddleP;
}
const paddleLinesOf=(L,ctx)=>{
  const decode=ctx&&ctx.text?paddleConstrained(ctx,L.E):null;
  return ocrLines({lines:L.E.lines(L.items,{decode}),paddle:true},L.w,L.h,L.c0);
};
// canvas: the part c0 of the photo (not filtered: Paddle wants the colours as they are)
async function paddleRead(canvas,c0,ctx,status,phase){
  const E=await paddleLoad(status);
  const g=canvas.getContext('2d'),id=g.getImageData(0,0,canvas.width,canvas.height);
  const img={data:id.data,width:id.width,height:id.height,channels:4};
  const say=status||(()=>{}),ph=phase||'Читаю текст…';
  say(ph);
  await new Promise(r=>setTimeout(r,30));             // let the message show before the heavy part
  const boxes=await E.detect(img,PADDLE_OPT);
  const items=await E.recognize(img,boxes,{},p=>say(`${ph} ${Math.round(p*100)}%`));
  paddleLast={E,items,w:img.width,h:img.height,c0};
  return paddleLinesOf(paddleLast,ctx);
}
function paddleRedo(ctx){return paddleLast?paddleLinesOf(paddleLast,ctx):[];}

if(typeof module!=='undefined')module.exports={paddlePad,paddleInside,PADDLE_DICT,paddleEngine,paddleConstrained,paddleRead,paddleRedo,PADDLE_URLS};
