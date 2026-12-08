'use strict';
// After Tesseract: which recognised lines are real text, and which block of the page is the task.
// No DOM here, so the same code is checked in node (tests/ocr-bench: synthetic photos of textbook pages).
// characters a task can have
const OCR_OK=/[А-Яа-яЁёA-Za-z0-9.,:;()=\-—–+/∈₁′'№ ]/;
// the index 1 of a vertex (A₁, printed small and low) is often read as a comma or semicolon:
// «B,C,» → B1C1, «KC, = 1 : 3» → KC1 = 1 : 3, «BB,, точка» → BB1, точка, «AA,» → AA1 (AA is no edge)
function ocrFixIndex(t){
  const L='[A-ZА-Я]';
  return t
    .replace(new RegExp(`(${L})[,;](?=${L})`,'g'),'$11')                 // glued to the next letter: A,B → A1B
    .replace(new RegExp(`(${L})[,;](?=[,;]|\\s*[=:)])`,'g'),'$11')        // before a real comma, «=», «:»
    .replace(new RegExp(`(${L}1)(${L})[,;]`,'g'),'$1$21')                // after an indexed letter: B1C, → B1C1
    .replace(new RegExp(`(?<![A-Za-zА-Яа-я0-9])(${L})\\1[,;]`,'g'),'$1$11'); // a doubled letter: AA, → AA1
}
// other usual misreadings around vertex names (a lone «4» or «и» glued to a letter is never right there)
function ocrFixText(t){
  const L='[A-ZА-Я]',B='(?<![A-Za-zА-Яа-яЁё0-9])';
  return t
    // italic A read as 4 when glued to other vertex letters: 4BCD → ABCD, 4,B1 → A,B1
    .replace(new RegExp(`${B}4(?=[,;]?${L})`,'g'),'A')
    // «и» between point names glued to a letter or read as u: «Ми N», «K u L», «ВСи CD»
    .replace(new RegExp(`${B}(${L}{1,3}1?) ?[иu](?=\\s+(?:${L}|№))`,'g'),'$1 и')
    // no comma goes before «и» in a list: in «K, B, и C» that comma is the index 1
    .replace(new RegExp(`${B}(${L})[,;](?=\\s+и\\s)`,'g'),'$11')
    // ∈ read as Е, € or е between a point and an edge: «K Е BC» → K ∈ BC
    .replace(new RegExp(`${B}(${L}1?) ?[ЕEЄ€е](?= ?${L}{2}(?![а-яё]))`,'g'),'$1 ∈')
    // ∈ lost: «N SB, SN : NB» — a point, an edge, then a ratio with that point → N ∈ SB
    .replace(new RegExp(`${B}(${L}) (${L}1?${L}1?)(?=[,;]? ?(?:${L}1?\\1|\\1${L}1?) ?:)`,'g'),'$1 ∈ $2');
}
const ocrWordy=w=>/[А-Яа-яЁё]{3,}|^[A-ZА-Я][A-ZА-Я0-9]{0,8}[.,:]?$|^\d+[:.,)]?$/.test(w);

// Lines of text with their place on the photo (fractions of it: x0,x1,y0,y1) and, for grouping,
// the same line on the straightened page (u0,u1 along the lines, v = baseline, rh = height, all in
// photo heights): a photo is never quite level, and the boxes of tilted lines overlap.
// A line that Tesseract glued over a wide gap (two columns, the facing page) is cut there.
function ocrLines(data,cw,ch,c0){
  let lines=data.lines;
  if(!lines&&data.blocks){lines=[];for(const b of data.blocks)for(const p of b.paragraphs||[])for(const l of p.lines||[])lines.push(l);}
  lines=(lines||[]).filter(l=>l&&l.text&&l.text.trim());
  const ar=(cw/c0.w)/(ch/c0.h);                       // photo width / height
  const iso=(px,py)=>[(c0.x+px/cw*c0.w)*ar,c0.y+py/ch*c0.h]; // canvas px → photo, in photo heights
  // the tilt of the page: the median slope of long baselines
  const sl=[];
  for(const l of lines){const b=l.baseline;if(b&&b.x1-b.x0>cw*.15)sl.push(Math.atan2(b.y1-b.y0,b.x1-b.x0));}
  sl.sort((a,b)=>a-b);
  const th=sl.length?sl[sl.length>>1]:0,cs=Math.cos(th),sn=Math.sin(th),cx=.5*ar,cy=.5;
  const rot=([X,Y])=>[(X-cx)*cs+(Y-cy)*sn,-(X-cx)*sn+(Y-cy)*cs];
  // words on the straightened page
  const L=[];
  for(const l of lines){
    const bb=l.bbox||{x0:0,y0:0,x1:cw,y1:ch};
    const ws=(l.words&&l.words.length?l.words:[{text:l.text,confidence:l.confidence,bbox:bb}]).filter(w=>w.text&&w.text.trim());
    if(!ws.length)continue;
    const rowh=(l.rowAttributes&&l.rowAttributes.row_height)||Math.max(4,(bb.y1-bb.y0)-Math.abs(Math.tan(th))*(bb.x1-bb.x0));
    const b=l.baseline&&l.baseline.x1>l.baseline.x0?l.baseline:{x0:bb.x0,y0:bb.y1,x1:bb.x1,y1:bb.y1+Math.tan(th)*(bb.x1-bb.x0)};
    const yb=x=>b.y0+(b.y1-b.y0)*(x-b.x0)/(b.x1-b.x0);
    for(const w of ws){const p0=rot(iso(w.bbox.x0,yb(w.bbox.x0))),p1=rot(iso(w.bbox.x1,yb(w.bbox.x1)));w.u0=p0[0];w.u1=p1[0];w.v=(p0[1]+p1[1])/2;}
    L.push({l,ws,rh:rowh/ch*c0.h});
  }
  // a gutter between two columns (or two pages): many lines end at one place and many begin a little
  // to the right of it. Lines that Tesseract glued over it are cut there.
  const RH=L.map(x=>x.rh).sort((a,b)=>a-b)[L.length>>1]||.01,long=L.filter(x=>x.ws[x.ws.length-1].u1-x.ws[0].u0>RH*6);
  const ends=long.map(x=>x.ws[x.ws.length-1].u1),starts=long.map(x=>x.ws[0].u0),need=Math.max(4,long.length*.12);
  const near=(arr,x)=>arr.filter(y=>Math.abs(y-x)<RH*.6).length;
  const gut=[];
  for(const e of ends)for(const s of starts){
    if(s-e<RH*.5||s-e>RH*4)continue;
    const g=(e+s)/2;if(gut.some(q=>Math.abs(q-g)<RH*2))continue;
    if(near(ends,e)>=need&&near(starts,s)>=need)gut.push(g);
  }
  // a column whose lines are not justified has no common end, only a common start: many lines begin at s
  // and almost no word crosses the strip just left of it. A glued line is cut at a gap that ends at s.
  const gutS=[],ws0=[];
  for(const {ws,rh} of L)ws.forEach((w,i)=>{if(!i||w.u0-ws[i-1].u1>rh*.25)ws0.push(w.u0);});
  for(const s of ws0){
    const n=near(ws0,s);
    if(gutS.some(q=>Math.abs(q-s)<RH*2)||n<need)continue;
    const x=s-RH*.5;
    let over=0,before=0;
    for(const {ws} of L){if(ws[0].u0<x-RH)before++;if(ws.some(w=>w.u0<x&&w.u1>x))over++;}
    if(before>=need&&over<=Math.max(2,n*.25))gutS.push(s);
  }
  const out=[];
  for(const {l,ws,rh} of L){
    // cut at gaps wider than ~3 letters and at gutters
    const segs=[[ws[0]]];
    for(let i=1;i<ws.length;i++){
      const a=ws[i-1].u1,b=ws[i].u0;
      if(b-a>rh*2.2||(b-a>rh*.25&&(gut.some(g=>Math.abs((a+b)/2-g)<rh*1.2)||gutS.some(s=>Math.abs(b-s)<rh*.8&&a<s-rh*.4))))segs.push([]);
      segs[segs.length-1].push(ws[i]);
    }
    for(const sg of segs){
      let t=sg.map(w=>w.text.trim()).join(' ').replace(/\s+/g,' ').trim();
      // a footnote starts with a star; the star itself is not text
      const note=/^[*•✱]/.test(t);t=t.replace(/[*•✱]/g,' ').replace(/\s+/g,' ').trim();
      if(!t)continue;
      const n=t.length,good=[...t].filter(ch=>OCR_OK.test(ch)).length/n;
      const all=t.split(' '),words=all.filter(ocrWordy).length;
      let conf=0,cn=0;for(const w of sg){const k=w.text.length;conf+=(w.confidence==null?60:w.confidence)*k;cn+=k;}
      conf=sg.length===ws.length&&l.confidence!=null?l.confidence:conf/Math.max(1,cn);
      if(conf<35||good<.85||words<Math.max(1,all.length*.4))continue;
      t=ocrFixIndex(ocrFixText([...t].filter(ch=>OCR_OK.test(ch)).join('').replace(/\s+/g,' ').trim()));
      out.push({text:t,note,conf,
        x0:c0.x+Math.min(...sg.map(w=>w.bbox.x0))/cw*c0.w,x1:c0.x+Math.max(...sg.map(w=>w.bbox.x1))/cw*c0.w,
        y0:c0.y+Math.min(...sg.map(w=>w.bbox.y0))/ch*c0.h,y1:c0.y+Math.max(...sg.map(w=>w.bbox.y1))/ch*c0.h,
        u0:sg[0].u0,u1:sg[sg.length-1].u1,v:sg.reduce((a,w)=>a+w.v,0)/sg.length,rh,frame:{th,ar,cx,cy}});
    }
  }
  return out;
}
const joinLines=ls=>ocrFixNames(ls.map(l=>l.text).join(' ').replace(/-\s+(?=[а-яё])/g,'').trim());
// Vertex and point names checked against the solid (the whole text is needed: which letters have an index 1)
function ocrFixNames(t){
  const N='(?<![A-Za-zА-Яа-яЁё0-9])',E='(?![A-Za-zА-Яа-яЁё0-9])';
  const base=new Set();for(const m of t.matchAll(/([A-Z])1/g))base.add(m[1]);  // letters that have a «1» twin
  return t
    // a point name glued to an edge before its dash: «BB1N— середина» → BB1, N —; «AB1L—» → AB, L — (AB1 is no
    // edge of a prism: the «1» was the comma)
    .replace(new RegExp(`${N}([A-Z])(1?)([A-Z])(1?)([A-Z]) ?([—-])`,'g'),(m,x,i,y,j,z,d)=>`${x}${i}${y}${!i&&j&&x!==y?'':j}, ${z} ${d}`)
    // a lost last index: «середина A1D» in a prism is A1D1 (A1 and D are never ends of one edge); not a diagonal
    .replace(new RegExp(`${N}([A-Z])1([A-Z])${E}`,'g'),(m,x,y,off,all)=>x!==y&&base.has(x)&&base.has(y)&&!/диагонал[а-я]*\s*$/.test(all.slice(Math.max(0,off-14),off))?`${x}1${y}1`:m)
    // «через точки A1M и N» → A1, M и N
    .replace(new RegExp(`(точк[аи] )([A-Z]1)([A-Z])(?= и )`,'g'),'$1$2, $3')
    // «и» read as a Latin n between names: «BC n C1D1»
    .replace(new RegExp(`${N}([A-Z]1?[A-Z]?1?) n (?=[A-Z])`,'g'),'$1 и ')
    // an edge glued to the ratio after it: «на ребре A1D1A1R : RD1» → A1D1, A1R :
    .replace(new RegExp(`${N}((?:[A-Z]1?){2})((?:[A-Z]1?){2}) ?:`,'g'),'$1, $2 :');
}

// columns of text: a page of a problem book often has two, and a photo of an open book catches
// the edge of the facing page. A column border is a place that almost no line crosses.
function ocrColumns(lines){
  if(lines.length<6)return [lines];
  const xs=[...new Set(lines.flatMap(l=>[l.u0,l.u1]))].sort((a,b)=>a-b);
  let best=null;
  for(const x of xs){
    let left=0,right=0;for(const l of lines){if(l.u1<=x+1e-9)left++;else if(l.u0>=x-1e-9)right++;}
    const cross=lines.length-left-right;
    if(left<3||right<3||cross>Math.max(1,lines.length*.08))continue;
    const s=Math.min(left,right)-cross*3;
    if(!best||s>best.s)best={x,s};
  }
  if(!best)return [lines];
  // a line over the border (a heading over both columns) goes where most of it is
  const L=[],R=[];
  for(const l of lines)((l.u0+l.u1)/2<best.x?L:R).push(l);
  return [...ocrColumns(L),...ocrColumns(R)];
}
// the usual distance between neighbouring lines
function ocrPitch(col){
  const d=[];for(let i=1;i<col.length;i++){const x=col[i].v-col[i-1].v;if(x>col[i].rh*.5)d.push(x);}
  d.sort((a,b)=>a-b);
  return d.length?d[d.length>>1]:(col[0]?col[0].rh*1.6:.02);
}
// blocks in one column: a new one after a gap, at a task number («47.», «№ 12», «47*.»),
// at a footnote and at a paragraph indent
function ocrBlocks(col){
  col=[...col].sort((a,b)=>a.v-b.v);
  const sp=ocrPitch(col),blocks=[];let cur=null;
  // a scrap of one or two signs (a letter of a figure, a speck read as «1») is not a line of the text;
  // at the left edge it may be the end of a word group («KLM.») and stays with its block
  const left=col.map(l=>l.u0).sort((a,b)=>a-b)[Math.floor(col.length*.2)];
  const tiny=l=>(l.text.match(/[A-Za-zА-Яа-яЁё0-9]/g)||[]).length<3;
  col=col.filter(l=>!tiny(l)||Math.abs(l.u0-left)<sp*.8);
  // a curved line is sometimes read twice: a piece over the same place as a longer line is dropped
  const keep=[];
  for(const l of [...col].sort((a,b)=>(b.u1-b.u0)-(a.u1-a.u0)))
    if(!keep.some(k=>Math.abs(k.v-l.v)<sp*.7&&Math.min(k.u1,l.u1)-Math.max(k.u0,l.u0)>(l.u1-l.u0)*.5))keep.push(l);
  keep.sort((a,b)=>a.v-b.v);
  // pieces of one printed line (Tesseract sometimes breaks a curved line) become one line again
  col=[];
  for(const l of keep){
    const r=col[col.length-1];
    if(r&&Math.abs(l.v-r.v)<sp*.45&&(l.u0>=r.u1-sp*.2||l.u1<=r.u0+sp*.2)){
      const [a,b]=l.u0>=r.u1-sp*.2?[r,l]:[l,r];
      col[col.length-1]={...a,text:a.text+' '+b.text,u0:a.u0,u1:b.u1,x0:Math.min(a.x0,b.x0),x1:Math.max(a.x1,b.x1),
        y0:Math.min(a.y0,b.y0),y1:Math.max(a.y1,b.y1),conf:(a.conf*a.text.length+b.conf*b.text.length)/(a.text.length+b.text.length)};
    }else col.push(l);
  }
  const cw=Math.max(...col.map(l=>l.u1))-left;
  col.forEach((l,i)=>{
    // (a speck at the page edge may stand before the number: «E 352.», «х 353,»)
    const num=/^(?:[^\s\d]\s)?(№\s*)?\d{2,4}\s*[.,)]\s*[А-ЯA-Z]|^(№\s*)?\d{1,4}\s*[.)]\s*\S|^(№\s*)?\d{1,4}\s+[А-ЯA-Z]/.test(l.text)&&!/^\d+\s*[:=]/.test(l.text);
    // indented against the line above and the line below
    // (pieces of broken lines are no measure)
    const big=x=>x&&x.u1-x.u0>cw*.4,prev=col[i-1],P=big(prev)?prev:big(col[i-2])?col[i-2]:prev,N=big(col[i+1])?col[i+1]:big(col[i+2])?col[i+2]:col[i+1];
    // (a paragraph does not start with point names before a comma, «:», «=» or a dash:
    // «BC, BL : LC = 1 : 2» is a line whose «∈» was lost)
    const indent=P&&big(l)&&l.u0-P.u0>sp*.6&&(!N||l.u0-N.u0>sp*.6)&&!/^[A-Z][A-Z0-9]*\s*[,:=;—–-]/.test(l.text);
    if(cur&&tiny(l)){cur.lines.push(l);return;}
    // a numbered task goes on to the next number: a wider gap inside it is a line that was not read
    const gap=cur&&cur.num?sp*2.6:sp*1.55;
    if(!cur||l.v-prev.v>gap||num||l.note||indent){cur={lines:[],note:l.note,num};blocks.push(cur);}
    cur.lines.push(l);
  });
  return {blocks,sp};
}
// how much a block looks like a task on a cross-section
function ocrScore(b){
  if(b.note)return -1;
  const t=joinLines(b.lines).toLowerCase().replace(/пересеч/g,'');   // «пересечения» is no section
  let s=(/куб|призм|пирамид|тетраэдр|параллелепипед/.test(t)?3:0)+(/сечени/.test(t)?3:0)+(/точк|середин/.test(t)?1:0)+(/[a-z]\d?\s*:\s*[a-z]|\d\s*:\s*\d/i.test(t)?1:0);
  if(s>=3){
    // a task, not the theory around it: it has a number and asks to build («Постройте сечение»)
    if(b.num)s+=2;
    if(/постро[ий]те|постро[ий]\b|изобразите|начертите/.test(t))s+=2;
  }
  return s;
}
function pickTask(lines){
  if(!lines.length)return null;
  const F=lines[0].frame;
  const blocks=[];
  for(const col of ocrColumns(lines)){
    // the frame takes the whole width of its column
    const wd=Math.max(...col.map(q=>q.u1-q.u0)),wide=col.filter(l=>l.u1-l.u0>.4*wd);
    const cu0=Math.min(...wide.map(l=>l.u0)),cu1=Math.max(...wide.map(l=>l.u1));
    const {blocks:bs,sp}=ocrBlocks(col);
    bs.forEach((b,i)=>{Object.assign(b,{cu0,cu1,sp,prev:bs[i-1]||null,next:bs[i+1]||null,score:ocrScore(b)});blocks.push(b);});
  }
  let best=null;for(const b of blocks)if(!best||b.score>best.score)best=b;
  // a section task names the section; a task about the same cube but not on a section is not it
  const found=best.score>=6&&/сечен|ечени/.test(joinLines(best.lines).toLowerCase().replace(/пересеч/g,''));
  const own=blocks.filter(b=>!b.note),use=found?[best]:(own.length?own:blocks);
  const L=use.flatMap(b=>b.lines),sp=best.sp,rh=L.map(l=>l.rh).sort((a,b)=>a-b)[L.length>>1];
  // the frame on the straightened page: a line of reserve above (the first line of a task on a
  // curved page is often read too unsure and dropped), but not into the neighbouring blocks
  const u0=Math.min(...use.map(b=>b.cu0),...L.map(l=>l.u0))-.01,u1=Math.max(...use.map(b=>b.cu1),...L.map(l=>l.u1))+.01;
  let v0=Math.min(...L.map(l=>l.v))-rh-sp*1.1,v1=Math.max(...L.map(l=>l.v))+sp*.45;
  if(found&&best.prev)v0=Math.max(v0,Math.max(...best.prev.lines.map(l=>l.v))+sp*.35);
  if(found&&best.next)v1=Math.min(v1,Math.min(...best.next.lines.map(l=>l.v))-rh-sp*.1);
  // back to the photo: the box around the turned frame
  const c=Math.cos(F.th),s=Math.sin(F.th);
  const pts=[[u0,v0],[u1,v0],[u0,v1],[u1,v1]].map(([u,v])=>[(F.cx+u*c-v*s)/F.ar,F.cy+u*s+v*c]);
  const x0=Math.max(0,Math.min(...pts.map(p=>p[0]))),x1=Math.min(1,Math.max(...pts.map(p=>p[0])));
  const y0=Math.max(0,Math.min(...pts.map(p=>p[1]))),y1=Math.min(1,Math.max(...pts.map(p=>p[1])));
  return {box:{x:x0,y:y0,w:Math.max(.02,x1-x0),h:Math.max(.02,y1-y0)},text:joinLines(L),found,
    conf:ocrConf(L),
    many:blocks.filter(b=>b.score>=6).length};
}

const ocrConf=L=>L.reduce((a,l)=>a+l.conf*l.text.length,0)/Math.max(1,L.reduce((a,l)=>a+l.text.length,0));
// The second, enlarged reading of the chosen frame. The frame has a line of reserve above, so the end of
// the block before it is read too: the blocks are picked again. The new text replaces the first one
// only if it is not much shorter and Tesseract is not less sure of it.
function secondReading(first,lines,mode){
  const own=lines.filter(l=>!l.note);
  if(!own.length)return first;
  let t2={text:joinLines(own),conf:ocrConf(own)};
  if(mode!=='conf'){const p=pickTask(own);if(p&&p.found)t2=p;}
  if(t2.text.length<first.text.length*.7)return first;
  if(mode!=='repick'&&t2.conf<first.conf-2)return first;
  return t2;
}

if(typeof module!=='undefined')module.exports={OCR_OK,ocrLines,joinLines,ocrFixNames,pickTask,secondReading,ocrFixIndex,ocrFixText,ocrColumns,ocrBlocks,ocrScore};
