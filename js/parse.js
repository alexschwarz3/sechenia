'use strict';
// Reading a cross-section task from its text (typed or recognised from a photo).
// No AI: a normaliser for letters, then patterns of the usual school wording.
// Result: {solid, labels, points:[{name,kind,a,b,p,q,face}], issues:[]}.

// Cyrillic capitals that look like Latin ones (OCR and keyboards mix them)
const LOOK={'А':'A','В':'B','С':'C','Е':'E','Н':'H','К':'K','М':'M','О':'O','Р':'P','Т':'T','Х':'X','У':'Y'};
const SUB={'₀':'0','₁':'1','₂':'2','₃':'3','₄':'4'};
const DEF_LABELS={cube:['A','B','C','D','A1','B1','C1','D1'],prism:['A','B','C','A1','B1','C1'],pyr4:['A','B','C','D','S'],tetra:['A','B','C','S']};

function normalize(raw){
  let t=String(raw).replace(/\r/g,'').replace(/№/g,'N').replace(/[₀-₄]/g,c=>SUB[c]);
  t=t.replace(/([A-Za-zА-Я])\s*_\s*\{?(\d)\}?/g,'$1$2');          // A_1, A_{1}
  t=t.replace(/[‒–—−]/g,'—').replace(/[«»"]/g,'').replace(/ё/g,'е').replace(/Ё/g,'Е');
  t=t.replace(/\s*∶\s*|\s*:\s*/g,':').replace(/[ \t\u00a0]+/g,' ');
  // tokens of capital letters and digits: points and vertices. A lone capital that starts a sentence
  // and is followed by a lowercase word is a preposition (В кубе, С помощью, К ребру) — keep it.
  t=t.replace(/(^|[^A-Za-zА-Яа-я0-9])([A-ZА-Я][A-ZА-Я0-9']*)(?=$|[^A-Za-zА-Яа-я0-9])/g,(m,pre,tok,off,all)=>{
    const after=all.slice(off+m.length);
    const before=all.slice(0,off+pre.length);
    if(tok.length===1&&LOOK[tok]&&/^ [а-я]/.test(after)&&/(^|[.!?]\s*)$/.test(before))return m;
    if(/[А-Я]/.test(tok)&&!/^[АВСЕНКМОРТХУГП][АВСЕНКМОРТХУГПA-Z0-9']*$|^[A-Z][АВСЕНКМОРТХУГПA-Z0-9']*$/.test(tok))return m; // a real Russian word in capitals
    // OCR confusions inside letter groups: index 1 read as I, l or П (AAI, ААП → AA1), L read as Г (ГС → LC)
    let x=tok.replace(/(?<=[A-ZА-Я])[IlП|](?=[A-ZА-Я0-9]|$)/g,'1').replace(/11/g,'1');
    if(x.length>1)x=x.replace(/Г/g,'L');
    return pre+x.replace(/[А-Я]/g,c=>LOOK[c]||c).replace(/'/g,'1');
  });
  return t;
}
const splitLabel=s=>(s.match(/[A-Z]\d*/g)||[]);

function detectSolid(t){
  const low=t.toLowerCase();
  const lab=(re)=>{const m=t.match(re);return m?splitLabel(m[1]):null;};
  const after=w=>new RegExp(w+'[а-я]*\\s+((?:[A-Z]\\d*){3,})');
  let L;
  // a prism's letters go ABCD A1B1C1D1: if the photo garbled them (D read as O), take the usual ones
  const prismOk=(L,n)=>L&&L.length===2*n&&L.slice(0,n).every((x,i)=>/^[A-Z]$/.test(x)&&L[i+n]===x+'1');
  const fix=(L,n,def,o)=>prismOk(L,n)||!L||L.length!==2*n?o:{...o,labels:def,note:`Буквы вершин распознались неуверенно — взял ${def.join('')}. Проверь.`};
  if(/параллелепипед|куб[ае]?\b|куба|кубе|кубом/.test(low)){
    L=lab(after('(?:параллелепипед|куб)'));
    return fix(L,4,DEF_LABELS.cube,{solid:'cube',labels:prismOk(L,4)?L:DEF_LABELS.cube,kind:/параллелепипед/.test(low)?'параллелепипед':'куб'});
  }
  if(/призм/.test(low)){
    L=lab(after('призм'));
    if((L&&L.length===8)||/четыр[еe]хугольн|правильн[а-я]*\s+четыр/.test(low))return fix(L,4,DEF_LABELS.cube,{solid:'cube',labels:prismOk(L,4)?L:DEF_LABELS.cube,kind:'четырёхугольная призма'});
    return fix(L,3,DEF_LABELS.prism,{solid:'prism',labels:prismOk(L,3)?L:DEF_LABELS.prism,kind:'треугольная призма'});
  }
  if(/тетраэдр/.test(low)){
    L=lab(after('тетраэдр'));
    // тетраэдр ABCD: the last letter is the apex; тетраэдр SABC / DABC: the first one
    if(L&&L.length===4)return {solid:'tetra',labels:L[0]==='S'||!/D/.test(L[3])?[L[1],L[2],L[3],L[0]]:[L[0],L[1],L[2],L[3]],kind:'тетраэдр'};
    return {solid:'tetra',labels:DEF_LABELS.tetra,kind:'тетраэдр'};
  }
  if(/пирамид/.test(low)){
    L=lab(after('пирамид'));
    if((L&&L.length===5)||/четыр[еe]хугольн/.test(low)){
      if(L&&L.length===5)return {solid:'pyr4',labels:[L[1],L[2],L[3],L[4],L[0]],kind:'четырёхугольная пирамида'};
      return {solid:'pyr4',labels:DEF_LABELS.pyr4,kind:'четырёхугольная пирамида'};
    }
    if(L&&L.length===4)return {solid:'tetra',labels:[L[1],L[2],L[3],L[0]],kind:'треугольная пирамида'};
    return {solid:'tetra',labels:DEF_LABELS.tetra,kind:'треугольная пирамида'};
  }
  return null;
}

// edges of the solid in its own letters
function edgesOf(solid,labels){
  const E={cube:[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]],
    prism:[[0,1],[1,2],[2,0],[3,4],[4,5],[5,3],[0,3],[1,4],[2,5]],
    pyr4:[[0,1],[1,2],[2,3],[3,0],[4,0],[4,1],[4,2],[4,3]],
    tetra:[[0,1],[1,2],[2,0],[3,0],[3,1],[3,2]]}[solid];
  return E.map(([i,j])=>[labels[i],labels[j]]);
}
const FACES={cube:[[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],prism:[[0,1,2],[3,4,5],[0,1,4,3],[1,2,5,4],[2,0,3,5]],
  pyr4:[[0,1,2,3],[4,0,1],[4,1,2],[4,2,3],[4,3,0]],tetra:[[0,1,2],[3,0,1],[3,1,2],[3,2,0]]};

function parseTask(raw){
  let t=normalize(raw);const issues=[];
  const sd=detectSolid(t);
  if(!sd)return {text:t,solid:null,labels:null,points:[],issues:['Не нашёл фигуру. Напиши в условии: куб, призма, пирамида или тетраэдр.']};
  const {solid,labels}=sd,V=new Set(labels),edges=edgesOf(solid,labels);
  const soft=sd.note?[sd.note]:[]; // worth a look, but no reason to stop
  // D misread as O or P (СО → CD, Р1 → D1): only where the fix turns a group into real vertices
  t=t.replace(/(?<![A-Za-z0-9])([A-Z][A-Z0-9]+)(?![A-Za-z0-9])/g,tok=>{
    if(splitLabel(tok).every(x=>V.has(x)))return tok;
    const f=tok.replace(/O/g,V.has('D')&&!V.has('O')?'D':'O').replace(/P(?=1)/g,V.has('D1')&&!V.has('P1')?'D':'P');
    return splitLabel(f).every(x=>V.has(x))?f:tok;
  });
  const P='[A-Z]\\d?';
  // two vertices written together, e.g. AA1, BC, SD — the longest split that names an edge
  const edgeOf=s=>{
    const parts=splitLabel(s);if(parts.length!==2)return null;
    const [a,b]=parts;
    return edges.some(([x,y])=>(x===a&&y===b)||(x===b&&y===a))?[a,b]:null;
  };
  const faceOf=s=>{
    const parts=splitLabel(s),set=new Set(parts);
    const f=FACES[solid].map(f=>f.map(i=>labels[i])).find(f=>f.length===set.size&&f.every(n=>set.has(n)));
    return f||null;
  };

  // which three points define the plane
  let names=null;
  const planeRes=[
    new RegExp(`через\\s+(?:точк[а-я]*\\s+|вершин[а-я]*\\s+)?(${P})\\s*,\\s*(?:точк[а-я]*\\s+|вершин[а-я]*\\s+)?(${P})\\s*(?:,|и)\\s*(?:точк[а-я]*\\s+|вершин[а-я]*\\s+)?(${P})(?![A-Z0-9])`),
    new RegExp(`плоскост[а-я]*\\s+(${P})(${P})(${P})(?![A-Z0-9])`),
    new RegExp(`\\((${P})(${P})(${P})\\)`)
  ];
  for(const re of planeRes){const m=t.match(re);if(m){names=[m[1],m[2],m[3]];break;}}
  if(!names){
    // fall back: point names mentioned next to «точка»
    const found=[];for(const m of t.matchAll(new RegExp(`[Тт]очк[а-я]*\\s+(${P})(?![A-Z0-9])`,'g')))if(!found.includes(m[1])&&!V.has(m[1]))found.push(m[1]);
    // or any standalone letters that are not vertices: «…, P — середина AB»
    if(found.length<3)for(const m of t.matchAll(/(?<![A-Za-z0-9])([A-Z]\d?)(?![A-Za-z0-9])/g))if(!found.includes(m[1])&&!V.has(m[1]))found.push(m[1]);
    if(found.length>=3){names=found.slice(0,3);if(found.length>3)issues.push(found.length>3?'Не нашёл, через какие точки идёт плоскость, — взял первые три точки из условия.':'Плоскость в условии не названа — взял точки '+names.join(', ')+'.');}
  }
  if(!names)return {text:t,solid,labels,kind:sd.kind,points:[],issues:['Не нашёл три точки, через которые проходит плоскость.']};

  // edge length, if the task gives one: «ребро куба равно 6», «AB = 6»
  let edgeLen=null;{const m=t.match(/ребр[а-я]*\s+(?:[а-я]+\s+)?(?:[A-Z0-9]+\s+)?(?:равн[а-я]*|=)\s*(\d+(?:[.,]\d+)?)/i);if(m)edgeLen=parseFloat(m[1].replace(',','.'));}
  const num=s=>parseFloat(String(s).replace(',','.'));

  // enumerations: «точки P, Q, R — середины рёбер AB, CC1 и A1D1»
  const enumMid={},E2='((?:[A-Z]\\d?){2})';
  for(const m of t.matchAll(new RegExp(`(${P})\\s*,\\s*(${P})\\s*(?:,|и)\\s*(${P})\\s*—?\\s*(?:это\\s+)?середин[а-я]*\\s+(?:[а-я]+\\s+)?${E2}\\s*,\\s*${E2}\\s*(?:,|и)\\s*${E2}(?![A-Z0-9])`,'g')))
    for(let k=0;k<3;k++){const e=edgeOf(m[4+k]);if(e)enumMid[m[1+k]]=e;}

  const points=names.map(X=>{
    if(V.has(X))return {name:X,kind:'vertex'};
    if(enumMid[X])return {name:X,kind:'edge',a:enumMid[X][0],b:enumMid[X][1],p:1,q:1};
    const Xr=X;
    let m;
    // midpoint: «K — середина ребра AA1», «K – середина AA1», «середина ребра AA1 — точка K»
    m=t.match(new RegExp(`(?:^|[^A-Z0-9])${Xr}(?![A-Z0-9])[^.;,A-Z]{0,14}?середин[а-я]*\\s+(?:[а-я]+\\s+)?((?:[A-Z]\\d?){2})(?![A-Z0-9])`))
      ||t.match(new RegExp(`середин[а-я]*\\s+(?:[а-я]+\\s+)?((?:[A-Z]\\d?){2})(?![A-Z0-9])[^.;,A-Z]{0,14}?(?:точк[а-я]*\\s+)?${Xr}(?![A-Z0-9])`));
    if(m){const e=edgeOf(m[1]);if(e)return {name:X,kind:'edge',a:e[0],b:e[1],p:1,q:1};}
    // centre of a face
    m=t.match(new RegExp(`${Xr}(?![A-Z0-9])[^.;,A-Z]{0,14}?центр[а-я]*\\s+(?:[а-я]+\\s+)?((?:[A-Z]\\d?){3,4})(?![A-Z0-9])`));
    if(m){const f=faceOf(m[1]);if(f)return {name:X,kind:'center',face:f};}
    // ratio of the two parts: AK:KA1 = 1:2
    m=t.match(new RegExp(`(${P})${Xr}:${Xr}(${P})\\s*=\\s*(\\d+(?:[.,]\\d+)?):(\\d+(?:[.,]\\d+)?)`));
    if(m){const e=edgeOf(m[1]+m[2]);if(e)return {name:X,kind:'edge',a:m[1],b:m[2],p:num(m[3]),q:num(m[4])};}
    // part to the whole edge: AK:AA1 = 1:3
    m=t.match(new RegExp(`(${P})${Xr}:(${P})(${P})\\s*=\\s*(\\d+(?:[.,]\\d+)?):(\\d+(?:[.,]\\d+)?)`));
    if(m&&m[1]===m[2]){const e=edgeOf(m[2]+m[3]);if(e){const p=num(m[4]),w=num(m[5]);if(w>p)return {name:X,kind:'edge',a:m[2],b:m[3],p,q:w-p};}}
    // AK = 1/3 AA1
    m=t.match(new RegExp(`(${P})${Xr}\\s*=\\s*(\\d+)\\s*/\\s*(\\d+)\\s*(${P})(${P})(?![A-Z0-9])`));
    if(m&&m[1]===m[4]){const e=edgeOf(m[4]+m[5]);if(e){const p=num(m[2]),w=num(m[3]);if(w>p)return {name:X,kind:'edge',a:m[4],b:m[5],p,q:w-p};}}
    // AK = 2KA1  /  AK = 2·KA1
    m=t.match(new RegExp(`(${P})${Xr}\\s*=\\s*(\\d+(?:[.,]\\d+)?)\\s*[·*]?\\s*${Xr}(${P})(?![A-Z0-9])`));
    if(m){const e=edgeOf(m[1]+m[3]);if(e)return {name:X,kind:'edge',a:m[1],b:m[3],p:num(m[2]),q:1};}
    // which edge the point lies on
    m=t.match(new RegExp(`${Xr}(?![A-Z0-9])\\s*(?:∈|лежит\\s+на|принадлежит|взята\\s+на|отмечена\\s+на|на)\\s*(?:[а-я]+\\s+){0,2}?((?:[A-Z]\\d?){2})(?![A-Z0-9])`))
      ||t.match(new RegExp(`(?:ребр[а-я]*|отрезк[а-я]*|сторон[а-я]*)\\s+((?:[A-Z]\\d?){2})(?![A-Z0-9])[^.;]{0,30}?точк[а-я]*\\s+${Xr}(?![A-Z0-9])`));
    if(m){
      const e=edgeOf(m[1]);
      if(e){
        // a length along the edge: AK = 2 with the edge length known
        if(edgeLen){
          for(const [a,b] of [e,[e[1],e[0]]]){
            const mm=t.match(new RegExp(`(?:^|[^A-Z0-9])${a}${Xr}\\s*=\\s*(\\d+(?:[.,]\\d+)?)(?![\\d/])`))||t.match(new RegExp(`(?:^|[^A-Z0-9])${Xr}${a}\\s*=\\s*(\\d+(?:[.,]\\d+)?)(?![\\d/])`));
            if(mm){const d=num(mm[1]);if(d>0&&d<edgeLen)return {name:X,kind:'edge',a,b,p:d,q:edgeLen-d};}
          }
        }
        // a garbled ratio right after the edge («на ребре BC, ВГ: С = 1 : 2»): the numbers are usually intact
        const tail=t.slice(m.index+m[0].length).split(/[.;]|[Тт]очк/)[0];
        const rr=tail.length<40&&tail.match(/=\s*(\d+(?:[.,]\d+)?):(\d+(?:[.,]\d+)?)/);
        if(rr){soft.push(`Отношение для ${X} прочитал неуверенно: ${e[0]}${X} : ${X}${e[1]} = ${rr[1]} : ${rr[2]}. Проверь.`);return {name:X,kind:'edge',a:e[0],b:e[1],p:num(rr[1]),q:num(rr[2])};}
        issues.push(`Не нашёл, в каком отношении ${X} делит ${e[0]}${e[1]}, — поставил середину. Проверь.`);
        return {name:X,kind:'edge',a:e[0],b:e[1],p:1,q:1,guess:true};
      }
    }
    // inside a face: «K лежит в грани ABC» — exact spot unknown, put it at the centre
    m=t.match(new RegExp(`${Xr}(?![A-Z0-9])[^.;,A-Z]{0,20}?(?:грани|плоскости)\\s+((?:[A-Z]\\d?){3,4})(?![A-Z0-9])`));
    if(m){const f=faceOf(m[1]);if(f){issues.push(`Точное место ${X} в грани не нашёл — поставил в центр грани. Проверь.`);return {name:X,kind:'center',face:f,guess:true};}}
    issues.push(`Не понял, где лежит точка ${X}. Укажи её вручную.`);
    return {name:X,kind:'unknown'};
  });
  return {text:t,solid,labels,kind:sd.kind,points,issues,soft,edgeLen};
}

// vertices as people write them: the apex of a pyramid goes first (SABCD), internal order has it last
const labelsToText=(solid,L)=>(solid==='pyr4'||solid==='tetra')?[L[L.length-1],...L.slice(0,-1)].join(''):L.join('');
function textToLabels(solid,text){
  const L=normalize(text).toUpperCase().match(/[A-Z]\d*/g)||[];
  return (solid==='pyr4'||solid==='tetra')&&L.length?[...L.slice(1),L[0]]:L;
}
if(typeof module!=='undefined')module.exports={labelsToText,textToLabels,parseTask,normalize,edgesOf,FACES,DEF_LABELS};

// ---------- from the parsed spec to a solvable task ----------
const _C=typeof module!=='undefined'?require('./core.js'):null;
function givenFor(S,p,core){
  if(p.kind==='vertex')return {vertex:p.name,name:p.name};
  if(p.kind==='center'){
    const f=S.faces.find(f=>f.names.length===p.face.length&&p.face.every(n=>f.names.includes(n)));if(!f)return null;
    const u=f.names.length===3?1/3:.5;return core.faceGiven(S,f.names.join(''),u,u,p.name);
  }
  if(p.kind==='edge'){
    if(!S.edges.some(e=>(e.a===p.a&&e.b===p.b)||(e.a===p.b&&e.b===p.a))||!(p.p>0&&p.q>0))return null;
    return core.edgeGiven(S,p.a,p.b,[p.p,p.p+p.q],p.name);
  }
  return null;
}
// Builds the task; if the solver cannot explain it in the usual position, tries the same solid turned
// another way (same letters, other vertex placed at the bottom) — the construction is the same.
// Returns {st, solid, solvable, turned} or {error}.
function buildTask(spec){
  const core=_C||{relabeledSolid,newState,remainingSteps,symmetries,faceGiven,edgeGiven};
  if(!spec.solid)return {error:'Выбери фигуру.'};
  if(spec.points.length!==3)return {error:'Нужны три точки.'};
  const names=spec.points.map(p=>p.name);
  if(new Set(names).size<3)return {error:'У точек должны быть разные имена.'};
  const syms=core.symmetries(spec.solid);
  let first=null;
  for(let k=0;k<syms.length;k++){
    const labels=syms[k].map(i=>spec.labels[i]);
    const S=core.relabeledSolid(spec.solid,labels);
    const given=spec.points.map(p=>givenFor(S,p,core));
    if(given.some(g=>!g))return {error:'Проверь точки: каждая должна лежать на ребре фигуры, в её вершине или в центре грани.'};
    const st=core.newState(S,given);
    if(!st)return {error:'Эти три точки не задают сечение: они на одной прямой или все в одной грани.'};
    if(!first)first={st,solid:S};
    if(core.remainingSteps(st)>=0)return {st,solid:S,solvable:true,turned:k>0};
  }
  return {...first,solvable:false};
}
if(typeof module!=='undefined')Object.assign(module.exports,{buildTask,givenFor});
