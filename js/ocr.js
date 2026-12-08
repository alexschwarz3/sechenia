'use strict';
// After Tesseract: which recognised lines are real text, and which block of the page is the task.
// No DOM here, so the same code is checked in node (tests/ocr-bench).
// lines that look like text of a task: confident, mostly letters and digits; with their place on the photo
const OCR_OK=/[А-Яа-яЁёA-Za-z0-9.,:;()=\-—–+/∈₁′'№ ]/;
function ocrLines(data,cw,ch,c0){
  let lines=data.lines;
  if(!lines&&data.blocks)lines=data.blocks.flatMap(b=>(b.paragraphs||[]).flatMap(p=>p.lines||[]));
  const out=[];
  for(const l of lines||[]){
    const t=(l.text||'').replace(/\s+/g,' ').trim();if(!t)continue;
    const good=[...t].filter(ch=>OCR_OK.test(ch)).length/t.length;
    const all=t.split(' '),words=all.filter(w=>/[А-Яа-яЁё]{3,}|^[A-ZА-Я][A-ZА-Я0-9]{0,8}[.,:]?$|^\d+[:.,)]?$/.test(w)).length;
    if((l.confidence!=null&&l.confidence<35)||good<.85||words<Math.max(1,all.length*.4))continue;
    const b=l.bbox||{x0:0,y0:0,x1:cw,y1:ch};
    out.push({text:[...t].filter(ch=>OCR_OK.test(ch)).join('').replace(/\s+/g,' ').trim(),
      x0:c0.x+b.x0/cw*c0.w,x1:c0.x+b.x1/cw*c0.w,y0:c0.y+b.y0/ch*c0.h,y1:c0.y+b.y1/ch*c0.h});
  }
  return out;
}
const joinLines=ls=>ls.map(l=>l.text).join(' ').replace(/-\s+(?=[а-я])/g,'').trim();
// tasks on a page: a new one starts after a gap or with its number («47.», «№ 12»)
function pickTask(lines){
  if(!lines.length)return null;
  lines=[...lines].sort((a,b)=>a.y0-b.y0);
  const hs=lines.map(l=>l.y1-l.y0).sort((a,b)=>a-b),h=hs[hs.length>>1]||.02;
  // a new block after a gap, at a task number («47», «№ 12») or at a footnote («* Четырёхугольник…»)
  const blocks=[];let cur=null;
  for(const l of lines){
    const startsTask=/^(№\s*)?\d{1,4}[.)]?\s+\S/.test(l.text)&&!/^\d+\s*[:=]/.test(l.text);
    const note=/^[*•]/.test(l.text);
    if(!cur||l.y0-cur.y1>h*1.3||startsTask||note){cur={lines:[],y1:l.y1,note};blocks.push(cur);}
    cur.lines.push(l);cur.y1=Math.max(cur.y1,l.y1);
  }
  const score=b=>{if(b.note)return -1;const t=joinLines(b.lines).toLowerCase();
    return (/куб|призм|пирамид|тетраэдр|параллелепипед/.test(t)?3:0)+(/сечени/.test(t)?3:0)+(/точк|середин/.test(t)?1:0)+(/[a-z]\d?\s*:\s*[a-z]|\d\s*:\s*\d/i.test(t)?1:0);};
  let bi=0,bs=-2;blocks.forEach((b,i)=>{const s=score(b);if(s>bs){bs=s;bi=i;}});
  let L;
  if(bs>0)L=blocks[bi].lines;
  else{const own=blocks.filter(b=>!b.note);L=(own.length?own:blocks).flatMap(b=>b.lines);}
  // the frame: the whole width of the text column, and a line of reserve above —
  // the first line of a task on a curved page is often read too unsure and dropped
  const wide=lines.filter(l=>l.x1-l.x0>.4*Math.max(...lines.map(q=>q.x1-q.x0)));
  const colX0=Math.min(...wide.map(l=>l.x0)),colX1=Math.max(...wide.map(l=>l.x1));
  const top=Math.min(...L.map(l=>l.y0)),bot=Math.max(...L.map(l=>l.y1));
  const prev=bs>0&&bi>0?blocks[bi-1].y1:-1,next=bs>0&&bi<blocks.length-1?blocks[bi+1].lines[0].y0:2;
  const y0=Math.max(0,top-h*1.6,prev+h*.15),y1=Math.min(1,bot+h*.6,next-h*.15);
  const x0=Math.max(0,Math.min(colX0,...L.map(l=>l.x0))-.01),x1=Math.min(1,Math.max(colX1,...L.map(l=>l.x1))+.01);
  return {box:{x:x0,y:y0,w:x1-x0,h:Math.max(.02,y1-y0)},text:joinLines(L),found:bs>0,many:blocks.filter(b=>score(b)>0).length};
}

if(typeof module!=='undefined')module.exports={OCR_OK,ocrLines,joinLines,pickTask};
