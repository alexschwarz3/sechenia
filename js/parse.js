'use strict';
// Reading a cross-section task from its text (typed or recognised from a photo).
// No AI: a normaliser for letters, then patterns of the usual school wording.
// Result: {solid, labels, points:[{name,kind,a,b,p,q,face}], issues:[], soft:[]}.

// Cyrillic capitals that look like Latin ones (OCR and keyboards mix them)
const LOOK={'А':'A','В':'B','С':'C','Е':'E','Н':'H','К':'K','М':'M','О':'O','Р':'P','Т':'T','Х':'X','У':'Y'};
// typed on a Russian keyboard by sound: АВСДА1… = ABCDA1…, точка Л = L
const TYPED={'Д':'D','Л':'L','Ф':'F'};
const SUB={'₀':'0','₁':'1','₂':'2','₃':'3','₄':'4'};
const FRAC={'½':'1/2','⅓':'1/3','⅔':'2/3','¼':'1/4','¾':'3/4'};
const DEF_LABELS={cube:['A','B','C','D','A1','B1','C1','D1'],prism:['A','B','C','A1','B1','C1'],pyr4:['A','B','C','D','S'],tetra:['A','B','C','S'],
  prism5:['A','A1','B','B1','C','C1','D','D1','E','E1'],prism6:['A','A1','B','B1','C','C1','D','D1','E','E1','F','F1'],
  pyr5:['A','B','C','D','E','S'],pyr6:['A','B','C','D','E','F','S']};
// pentagonal and hexagonal prisms and pyramids. The solver keeps a prism's vertices in pairs (A, A1, B, B1, …),
// a textbook writes them ABCDE A1B1C1D1E1: inter/deinter turn one order into the other. A pyramid: base, then S.
const PRISM_N={prism5:5,prism6:6},PYR_N={pyr5:5,pyr6:6};
const inter=L=>{const n=L.length/2;return L.slice(0,n).flatMap((x,i)=>[x,L[n+i]]);};
const deinter=L=>[...L.filter((x,i)=>i%2===0),...L.filter((x,i)=>i%2===1)];

// Latin letters inside Russian words (rus+eng reads «на» as «Ha», «ребре» as «pebpe»)
const LAT2CYR={a:'а',c:'с',e:'е',o:'о',p:'р',x:'х',y:'у',k:'к',u:'и',n:'п',m:'т',r:'г',A:'А',B:'В',C:'С',E:'Е',H:'Н',K:'К',M:'М',O:'О',P:'Р',T:'Т',X:'Х',Y:'У'};
function ocrFixScript(t){
  return t.replace(/[A-Za-zА-Яа-яЁё]+(?:6[A-Za-zА-Яа-яЁё]+)*/g,(w,off)=>{
    // a vertex name has no small letters; a word with one is Russian if all its Latin letters can be Cyrillic
    if(!/[a-zа-яё]/.test(w)||!/[A-Za-z]/.test(w))return w;
    if(![...w].every(c=>/[А-Яа-яЁё6]/.test(c)||LAT2CYR[c]))return w;
    if(w.length<2&&!/^[a-z]$/.test(w))return w;                     // a lone small a, c, o, y is Russian too
    // б read as 6 inside a word: «pe6pa» → ребра; р read as r at the start of «ребр…»: «rебрa»
    const r=[...w].map(c=>c==='6'?'б':LAT2CYR[c]||c).join('').replace(/^гебр/,'ребр');
    // «лежит Ha ребре»: a capital inside a sentence was a small letter
    return /[A-Z]/.test(w[0])&&!/(^|[.!?]\s*)$/.test(t.slice(Math.max(0,off-3),off))?r.toLowerCase():r;
  });
}
function normalize(raw){
  let t=ocrFixScript(String(raw)).replace(/\r/g,'').replace(/№/g,'N').replace(/[₀-₄]/g,c=>SUB[c]).replace(/[½⅓⅔¼¾]/g,c=>' '+FRAC[c]+' ');
  t=t.replace(/([A-Za-zА-Я])\s*_\s*\{?(\d)\}?/g,'$1$2');          // A_1, A_{1}
  t=t.replace(/[‒–—−]/g,'—').replace(/[«»"]/g,'').replace(/ё/g,'е').replace(/Ё/g,'Е');
  // a word broken by a line end or by OCR: «сече- ние», «Построй-\nте»
  t=t.replace(/([а-я])[-‐­]\s+([а-я])/g,'$1$2');
  // spaces lost on a photo: «точкаK—серединаребраAA1» — split point names from the words around them
  t=t.replace(/([а-я])(?=[A-ZА-Я])/g,'$1 ').replace(/([A-Z0-9])(?=[а-я])/g,'$1 ');
  t=t.replace(/(?<=[A-ZА-Я])l(?![a-zа-я])/g,'1');                   // index 1 read as a small l: AAl
  t=t.replace(/\s*∶\s*|\s*:\s*/g,':').replace(/[ \t ]+/g,' ');
  // tokens of capital letters and digits: points and vertices. A lone capital that starts a sentence
  // and is followed by a lowercase word is a preposition (В кубе, С помощью, К ребру) — keep it.
  t=t.replace(/(^|[^A-Za-zА-Яа-я0-9])([A-ZА-Я][A-ZА-Я0-9']*)(?=$|[^A-Za-zА-Яа-я0-9])/g,(m,pre,tok,off,all)=>{
    const after=all.slice(off+m.length);
    const before=all.slice(0,off+pre.length);
    if(tok.length===1&&LOOK[tok]&&/^ [а-я]/.test(after)&&/(^|[.!?]\s*)$/.test(before))return m;
    if(/[А-Я]/.test(tok)&&!/^[АВСЕНКМОРТХУГПДЛФ][АВСЕНКМОРТХУГПДЛФA-Z0-9']*$|^[A-Z][АВСЕНКМОРТХУГПДЛФA-Z0-9']*$/.test(tok))return m; // a real Russian word in capitals
    // OCR confusions inside letter groups: index 1 read as I, l or П (AAI, ААП → AA1), L read as Г (ГС → LC)
    let x=tok.replace(/(?<=[A-ZА-Я])[IlП|](?=[A-ZА-Я0-9]|$)/g,'1').replace(/11/g,'1');
    if(x.length>1)x=x.replace(/Г/g,'L');
    return pre+x.replace(/[А-Я]/g,c=>LOOK[c]||TYPED[c]||c).replace(/'/g,'1');
  });
  return t;
}
const splitLabel=s=>(s.match(/[A-Z]\d*/g)||[]);

function detectSolid(t){
  const low=t.toLowerCase();
  const lab=(re)=>{const m=t.match(re);return m?splitLabel(m[1]):null;};
  // «куб ABCD…», or the letters first: «SABCD — правильная пирамида»
  const labs=w=>lab(new RegExp(w+'[а-я]*\\s+((?:[A-Z]\\d*){3,})'))||lab(new RegExp('((?:[A-Z]\\d*){4,})\\s*—\\s*(?:[а-я]+\\s+){0,3}'+w));
  let L;
  // a prism's letters go ABCD A1B1C1D1: if the photo garbled them (D read as O), take the usual ones
  const prismOk=(L,n)=>L&&L.length===2*n&&L.slice(0,n).every((x,i)=>/^[A-Z]$/.test(x)&&L[i+n]===x+'1');
  const note=def=>`Буквы вершин распознались неуверенно — взял ${(def.length>8?deinter(def):def).join('')}. Проверь.`;
  // ABCO A1B1C1O1 has the right shape, but it is D read as О (P) on a photo
  const fix=(L,n,def,o)=>n===4&&prismOk(L,4)&&L.slice(0,4).join('')!==def.slice(0,4).join('')&&/^ABC[OP]$/.test(L.slice(0,4).join(''))?{...o,labels:def,note:note(def)}
    :prismOk(L,n)||!L||L.length!==2*n?o:{...o,labels:def,note:note(def)};
  if(/параллелепипед|куб(?![а-яё])|куба|кубе|кубом/.test(low)){
    L=labs('(?:параллелепипед|куб)');
    return fix(L,4,DEF_LABELS.cube,{solid:'cube',labels:prismOk(L,4)?L:DEF_LABELS.cube,kind:/параллелепипед/.test(low)?'параллелепипед':'куб'});
  }
  if(/призм/.test(low)){
    L=labs('призм');
    if((L&&L.length===12)||/шест[иь]угольн/.test(low))return fix(L,6,DEF_LABELS.prism6,{solid:'prism6',labels:prismOk(L,6)?inter(L):DEF_LABELS.prism6,kind:'шестиугольная призма'});
    if((L&&L.length===10)||/пят[иь]угольн/.test(low))return fix(L,5,DEF_LABELS.prism5,{solid:'prism5',labels:prismOk(L,5)?inter(L):DEF_LABELS.prism5,kind:'пятиугольная призма'});
    if((L&&L.length===8)||/четыр[еe]хугольн|правильн[а-я]*\s+четыр/.test(low))return fix(L,4,DEF_LABELS.cube,{solid:'cube',labels:prismOk(L,4)?L:DEF_LABELS.cube,kind:'четырёхугольная призма'});
    return fix(L,3,DEF_LABELS.prism,{solid:'prism',labels:prismOk(L,3)?L:DEF_LABELS.prism,kind:'треугольная призма'});
  }
  if(/тетраэдр/.test(low)){
    L=labs('тетраэдр');
    // тетраэдр ABCD: the last letter is the apex; тетраэдр SABC / DABC: the first one
    if(L&&L.length===4)return {solid:'tetra',labels:L[0]==='S'||!/D/.test(L[3])?[L[1],L[2],L[3],L[0]]:[L[0],L[1],L[2],L[3]],kind:'тетраэдр'};
    return {solid:'tetra',labels:DEF_LABELS.tetra,kind:'тетраэдр'};
  }
  if(/пирамид/.test(low)){
    L=labs('пирамид');
    for(const [key,n,re,word] of [['pyr6',6,/шест[иь]угольн/,'шестиугольная'],['pyr5',5,/пят[иь]угольн/,'пятиугольная']])
      if((L&&L.length===n+1)||re.test(low))return {solid:key,labels:L&&L.length===n+1?[...L.slice(1),L[0]]:DEF_LABELS[key],kind:word+' пирамида'};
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
    tetra:[[0,1],[1,2],[2,0],[3,0],[3,1],[3,2]]}[solid]||ngonEdges(solid);
  return E.map(([i,j])=>[labels[i],labels[j]]);
}
// the first face is the base (основание)
const FACES={cube:[[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],prism:[[0,1,2],[3,4,5],[0,1,4,3],[1,2,5,4],[2,0,3,5]],
  pyr4:[[0,1,2,3],[4,0,1],[4,1,2],[4,2,3],[4,3,0]],tetra:[[0,1,2],[3,0,1],[3,1,2],[3,2,0]]};
function ngonEdges(solid){
  const n=PRISM_N[solid]||PYR_N[solid],k=[...Array(n).keys()],nx=i=>(i+1)%n;
  return PRISM_N[solid]?[...k.map(i=>[2*i,2*nx(i)]),...k.map(i=>[2*i+1,2*nx(i)+1]),...k.map(i=>[2*i,2*i+1])]:[...k.map(i=>[i,nx(i)]),...k.map(i=>[n,i])];
}
for(const key of [...Object.keys(PRISM_N),...Object.keys(PYR_N)]){
  const n=PRISM_N[key]||PYR_N[key],k=[...Array(n).keys()],nx=i=>(i+1)%n;
  FACES[key]=PRISM_N[key]?[k.map(i=>2*i),k.map(i=>2*i+1),...k.map(i=>[2*i,2*nx(i),2*nx(i)+1,2*i+1])]:[k,...k.map(i=>[n,i,nx(i)])];
}

// Several numbered tasks in one text (a photo of a page): take the one about a section.
// Split only when at least two parts name a solid — otherwise «1)» may be a sub-question of one task.
function pickSectionTask(t){
  const parts=t.replace(/(^|[.!?]\s+|\n\s*)(\d{1,3}\s*[.)]\s*)(?=[А-ЯA-Z])/g,'$1\u0001$2').split('\u0001').filter(s=>s.trim());
  const withSolid=parts.filter(s=>detectSolid(s));
  if(withSolid.length<2)return {text:t,many:false};
  return {text:withSolid.find(s=>/(?<!пере)сечени/i.test(s))||withSolid[0],many:true};
}

const NUM='(\\d+(?:[.,]\\d+)?)';
const num=s=>parseFloat(String(s).replace(',','.'));
const NAME='[A-Z]\\d?(?![A-Z0-9])', PAIR='(?:[A-Z]\\d?){2}(?![A-Z0-9])', FACE='((?:[A-Z]\\d?){3,4})(?![A-Z0-9])';
const listOf=(x,min=0,max='')=>`(${x}(?:\\s*(?:,|и)\\s*${x}){${min},${max}})`;

// «…через вершину D1 и середины рёбер AB и BC», «через точку M и прямую BD», «через точку K на ребре SA
// параллельно плоскости ABC»: what the plane goes through, item by item. Unnamed points get names later.
function readThrough(t,ctx){
  const {edgeOf,faceOf,faceHaving,base}=ctx;
  const MID=new RegExp(`^середин[а-я]*\\s+(?:[а-я]+\\s+){0,2}?${listOf(PAIR)}`);
  const CEN=new RegExp(`^(?:центр[а-я]*|точк[а-я]*\\s+пересечения\\s+(?:диагоналей|медиан))\\s+(?:[а-я]+\\s+){0,2}?${FACE}`);
  const CEN0=/^центр[а-я]*\s+основани[а-я]*/;
  const LINE=new RegExp(`^(?:диагонал|прям|ребр|сторон|отрез)[а-я]*\\s+(?:(?:основани[а-я]*|грани|куба|призмы|пирамиды|тетраэдра)\\s+)?(${PAIR})`);
  const PT=new RegExp(`^(?:(?:точк|вершин)[а-я]*\\s+)?(${NAME})`);
  const ON=new RegExp(`^\\s*(?:∈\\s*|на\\s+(?:[а-я]+\\s+)?|(?:ребра|ребре|стороны|стороне)\\s+)${PAIR}`); // «K ∈ AA1», «K на ребре SA»
  const PAR=new RegExp(`^параллельн[а-я]*\\s+(?:плоскости|грани|основани[а-я]*)\\s*(?:${FACE})?`);
  let best={items:[]};
  for(const m of t.matchAll(/через\s+/gi)){
    let s=t.slice(m.index+m[0].length),r;
    const items=[];
    const eat=re=>{const x=s.match(re);if(x)s=s.slice(x[0].length);return x;};
    for(let n=0;n<12;n++){
      eat(/^(?:\s|,|и\s|а\s+также\s|также\s)+/);
      if(eat(/^[—-]\s*(?:это\s+)?/)){
        // «точки M и N — середины рёбер BB1 и DD1»: a description of the points just named, read elsewhere
        if(eat(MID)||eat(CEN)||eat(CEN0))continue;
        break;
      }
      if(r=eat(MID)){for(const e of r[1].match(/[A-Z][A-Z0-9]*/g)){const ed=edgeOf(e);if(ed)items.push({kind:'edge',a:ed[0],b:ed[1],p:1,q:1});}continue;}
      if(r=eat(CEN)){const f=faceOf(r[1]);if(!f)break;items.push({kind:'center',face:f});continue;}
      if(eat(CEN0)){items.push({kind:'center',face:base});continue;}
      if(r=eat(LINE)){items.push(...splitLabel(r[1]).map(name=>({name})));continue;}
      if(r=eat(PAR)){const f=r[1]?faceHaving(r[1]):base;if(f&&items.length===1)return {items,parallel:f};break;}
      if(/^(?:параллельн[а-я]*\s+(?:прям|ребр|диагонал|отрез)|перпендикулярн)/.test(s))return {items,unsupported:true};
      if(r=eat(PT)){items.push({name:r[1]});eat(ON);eat(/^\s*\([^)]*\)/);continue;}
      break;
    }
    if(items.length>=3)return {items:items.slice(0,3),extra:items.length>3};
    if(items.length>best.items.length)best={items};
  }
  return best;
}

function parseTask(raw){
  const full=normalize(raw),issues=[];
  const pick=pickSectionTask(full);
  let t=pick.text;
  const sd=detectSolid(t);
  if(!sd)return {text:t,solid:null,labels:null,points:[],issues:['Не нашёл фигуру. Напиши в условии: куб, призма, пирамида или тетраэдр.']};
  const {solid,labels}=sd,V=new Set(labels),edges=edgesOf(solid,labels);
  const soft=sd.note?[sd.note]:[]; // worth a look, but no reason to stop
  if(pick.many)soft.push('В тексте несколько задач — взял ту, где строят сечение. Проверь.');
  const lone=c=>new RegExp(`(?<![A-Za-z0-9])${c}(?![A-Za-z0-9])`).test(t);
  // D misread as O or P (СО → CD, Р1 → D1, AP → AD): only where the fix turns a group into real vertices,
  // and not when O or P is itself a point of the task («AP:PB = 1:2» must stay)
  const toD=c=>V.has('D')&&!V.has(c)&&!lone(c);
  if(toD('O')||toD('P'))t=t.replace(/(?<![A-Za-z0-9])([A-Z][A-Z0-9]+)(?![A-Za-z0-9])/g,tok=>{
    if(splitLabel(tok).every(x=>V.has(x)))return tok;
    let f=tok;if(toD('O'))f=f.replace(/O/g,'D');if(toD('P'))f=f.replace(/P/g,'D');
    return splitLabel(f).every(x=>V.has(x))?f:tok;
  });
  const P='[A-Z]\\d?';
  const key=e=>[...e].sort().join('');
  // two vertices written together, e.g. AA1, BC, SD — an edge of the solid
  const edgeOf=s=>{
    const parts=splitLabel(s);if(parts.length!==2)return null;
    const [a,b]=parts;
    return edges.some(([x,y])=>(x===a&&y===b)||(x===b&&y===a))?[a,b]:null;
  };
  const faceList=FACES[solid].map(f=>f.map(i=>labels[i])),base=faceList[0];
  const faceOf=s=>{const set=new Set(splitLabel(s));return faceList.find(f=>f.length===set.size&&f.every(n=>set.has(n)))||null;};
  // «параллельно плоскости ABC» in a cube means the face ABCD: three of its letters are enough
  const faceHaving=s=>{const p=splitLabel(s);return p.length>=3&&faceList.find(f=>p.every(n=>f.includes(n)))||null;};
  const ctx={edgeOf,faceOf,faceHaving,base};

  // which three points define the plane
  let items=null,parallel=null;
  // 1) a named plane: «плоскостью KLM», «сечение KLM», «(KLM)» — but not a face («параллельно плоскости ABC»)
  const named=[
    new RegExp(`(?<!(?:параллельн[а-я]*|перпендикулярн[а-я]*|[Вв])\\s+)плоскост[а-я]*\\s+(${P})(${P})(${P})(?![A-Z0-9])`),
    new RegExp(`сечени[а-я]*\\s+(?:[а-я]+\\s+){0,2}?(${P})(${P})(${P})(?![A-Z0-9])`),
    new RegExp(`\\((${P})(${P})(${P})\\)`)
  ];
  for(const re of named){
    const m=t.match(re);if(!m)continue;
    const n=[m[1],m[2],m[3]];
    if(new Set(n).size<3||(n.every(x=>V.has(x))&&faceHaving(n.join(''))))continue;
    // a letter of the plane that appears nowhere else is a misread («точки P, Q, R … плоскостью POR»):
    // better to take the points from the text
    const rest=t.replace(m[0],' '),once=x=>!V.has(x)&&!new RegExp(`${x}(?![0-9])`).test(rest);
    if(n.some(once)&&new RegExp(`[Тт]очк[а-я]*\\s+${P}\\s*(?:,|и)`).test(t)){if(!issues.some(s=>s.startsWith('В названии')))issues.push(`В названии плоскости ${n.join('')} есть буква, которой нет в условии, — взял точки из текста. Проверь.`);continue;}
    items=n.map(name=>({name}));break;
  }
  // 2) «через …»
  let thr=null;
  if(!items){
    thr=readThrough(t,ctx);
    if(thr.items.length>=3){items=thr.items;if(thr.extra)issues.push('Точек в условии больше трёх — взял первые три. Проверь.');}
    else if(thr.parallel){items=thr.items;parallel=thr.parallel;}
  }
  // planes given by a parallel line or a perpendicular need a construction this trainer doesn't have yet
  if(!items&&(thr&&thr.unsupported||/параллельн[а-я]*\s+(?:прям|ребр|диагонал|отрез)|перпендикулярн[а-я]*\s+(?:прям|ребр|диагонал|плоскост|отрез)/.test(t)))
    return {text:t,solid,labels,kind:sd.kind,points:[],issues:['Плоскость здесь задана через параллельность или перпендикулярность — такое я пока не разбираю. Отметь три точки сечения вручную.'],soft};
  if(!items){
    // fall back: point names mentioned next to «точка»
    const found=[];for(const m of t.matchAll(new RegExp(`[Тт]очк[а-я]*\\s+(${P})(?![A-Z0-9])`,'g')))if(!found.includes(m[1])&&!V.has(m[1]))found.push(m[1]);
    // or any standalone letters that are not vertices: «…, P — середина AB»
    if(found.length<3)for(const m of t.matchAll(/(?<![A-Za-z0-9])([A-Z]\d?)(?![A-Za-z0-9])/g))if(!found.includes(m[1])&&!V.has(m[1]))found.push(m[1]);
    if(found.length>=3){items=found.slice(0,3).map(name=>({name}));if(found.length>3)issues.push('Не нашёл, через какие точки идёт плоскость, — взял первые три точки из условия.');}
  }
  if(!items)return {text:t,solid,labels,kind:sd.kind,points:[],issues:['Не нашёл три точки, через которые проходит плоскость.'],soft};

  // N misread as M on a photo: «через точки A1, M и N, где M — середина BB1, M — середина CD».
  // A plane point that is never defined, and another one defined twice: the second definition is the missing one.
  {
    const nm=items.filter(x=>x.name&&!V.has(x.name)).map(x=>x.name);
    const defs=X=>[...t.matchAll(new RegExp(`(?<![A-Za-z0-9])${X}(?=\\s*(?:—|-|∈|лежит|делит|принадлежит))`,'g'))];
    const lost=nm.filter(X=>!defs(X).length),twice=nm.filter(X=>defs(X).length===2);
    if(lost.length===1&&twice.length===1){
      const d=defs(twice[0])[1];t=t.slice(0,d.index)+lost[0]+t.slice(d.index+twice[0].length);
      soft.push(`Точка ${twice[0]} описана в условии дважды — второе описание отнёс к ${lost[0]}. Проверь.`);
    }
  }
  // names for points the text didn't name («через середины рёбер AB, BC и DD1»)
  const used=new Set(items.filter(x=>x.name).map(x=>x.name));
  const freeName=()=>{const n=['K','L','M','N','P','Q','R','T','E','F','G','H'].find(n=>!V.has(n)&&!used.has(n)&&!lone(n));used.add(n);return n;};

  // lengths: «ребро куба равно 6», «все рёбра равны 6», «AB = 6», «сторона основания равна 6, боковое ребро 3»
  const lens={};
  for(const m of t.matchAll(new RegExp(`(?<![A-Z0-9])(${PAIR})\\s*(?:равн[а-я]*|=)\\s*${NUM}(?![\\d/:])`,'g'))){const e=edgeOf(m[1]);if(e)lens[key(e)]=num(m[2]);}
  const grab=re=>{const m=t.match(re);return m?num(m[1]):null;};
  const baseLen=grab(new RegExp(`сторон[а-я]*\\s+основания\\s+(?:${PAIR}\\s+)?(?:равн[а-я]*|=)\\s*${NUM}`));
  const sideLen=grab(new RegExp(`боков[а-я]*\\s+ребр[а-я]*\\s+(?:${PAIR}\\s+)?(?:равн[а-я]*|=)?\\s*${NUM}`));
  const edgeLen=grab(/(?<!боков[а-я]*\s+)ребр[а-я]*\s+(?:[а-я]+\s+)?(?:[A-Z0-9]+\s+)?(?:равн[а-я]*|=)\s*(\d+(?:[.,]\d+)?)/i);
  const side=e=>base.includes(e[0])!==base.includes(e[1]);
  const lenOf=e=>lens[key(e)]||(side(e)?sideLen:baseLen)||edgeLen;

  // enumerations: «точки P, Q, R — середины рёбер AB, CC1 и A1D1», «M и L — середины рёбер A1C1 и B1C1»
  const enumMid={},onEdge={};
  const names=s=>s.match(/[A-Z]\d?/g),pairs=s=>s.match(/[A-Z][A-Z0-9]*/g);
  for(const m of t.matchAll(new RegExp(`${listOf(NAME,1,2)}\\s*—?\\s*(?:это\\s+)?середин[а-я]*\\s+(?:[а-я]+\\s+){0,2}?${listOf(PAIR,1,2)}`,'g'))){
    const n=names(m[1]),e=pairs(m[2]);if(n.length===e.length)n.forEach((x,k)=>{const ed=edgeOf(e[k]);if(ed)enumMid[x]=ed;});
  }
  // «точки M, N и K лежат (соответственно) на рёбрах DA, DB и DC» — matched in order; «соответственно»
  // is often left out, and with equal counts the order is the only sensible reading
  for(const m of t.matchAll(new RegExp(`${listOf(NAME,1,2)}[^.;]{0,30}?на\\s+(?:ребрах|сторонах)\\s+${listOf(PAIR,1,2)}`,'g'))){
    const n=names(m[1]),e=pairs(m[2]);if(n.length===e.length)n.forEach((x,k)=>{const ed=edgeOf(e[k]);if(ed)onEdge[x]=ed;});
  }

  // edges first: «на рёбрах DB, DC и BC отметьте (соответственно) точки M, N и K»
  for(const m of t.matchAll(new RegExp(`[Нн]а\\s+(?:ребрах|сторонах)\\s+${listOf(PAIR,1,2)}[^.;]{0,40}?точк[а-я]*\\s+${listOf(NAME,1,2)}`,'g'))){
    const e=pairs(m[1]),n=names(m[2]);if(n.length===e.length)n.forEach((x,k)=>{const ed=edgeOf(e[k]);if(ed&&!onEdge[x])onEdge[x]=ed;});
  }
  // ends of a ratio that make no edge: add or drop one index 1 (AM : MA → AM : MA1); the edge named in the
  // text for this point decides between two edges, otherwise there must be only one
  const lostIndex=(a,b,known)=>{
    const vs=[[a,b+'1'],[a+'1',b],[a.replace('1',''),b],[a,b.replace('1','')]].filter(([x,y])=>x!==a||y!==b);
    const ok=vs.filter(([x,y])=>V.has(x)&&V.has(y)&&edgeOf(x+y));
    const k=known&&ok.filter(([x,y])=>known.includes(x)&&known.includes(y));
    if(k&&k.length===1)return k[0];
    // AM : MA is one edge either way (AA1): the lost index is the last one, which stands alone before «=»
    const same=ok.length&&ok.every(([x,y])=>[x,y].sort().join()===[ok[0][0],ok[0][1]].sort().join());
    return same?ok[0]:null;
  };
  const resolve=X=>{
    if(V.has(X))return {name:X,kind:'vertex'};
    if(enumMid[X])return {name:X,kind:'edge',a:enumMid[X][0],b:enumMid[X][1],p:1,q:1};
    const Xr=X,N=`${Xr}(?![A-Z0-9])`;
    let m;
    // midpoint: «K — середина ребра AA1», «K – середина бокового ребра AA1», «середина ребра AA1 — точка K»
    // (not «M и середину ребра SD» — that is the next point of a list)
    m=t.match(new RegExp(`(?:^|[^A-Z0-9])${N}(?:(?!\\sи\\s)[^.;,A-Z]){0,14}?середин[а-я]*\\s+(?:[а-я]+\\s+){0,2}?((?:[A-Z]\\d?){2})(?![A-Z0-9])`))
      ||t.match(new RegExp(`середин[а-я]*\\s+(?:[а-я]+\\s+)?((?:[A-Z]\\d?){2})(?![A-Z0-9])[^.;,A-Z]{0,14}?(?:точк[а-я]*\\s+)?${N}`));
    if(m){const e=edgeOf(m[1]);if(e)return {name:X,kind:'edge',a:e[0],b:e[1],p:1,q:1};}
    // DN = NB — a midpoint too
    m=t.match(new RegExp(`(?:^|[^A-Z0-9])(${P})${Xr}\\s*=\\s*${Xr}(${P})(?![A-Z0-9])(?!\\s*[:/·*\\d])`));
    if(m){const e=edgeOf(m[1]+m[2]);if(e)return {name:X,kind:'edge',a:m[1],b:m[2],p:1,q:1};}
    // centre of a face; the diagonals of a parallelogram (or the medians of a triangle) meet at its centre
    m=t.match(new RegExp(`(?:^|[^A-Z0-9])${N}[^.;,A-Z]{0,20}?(?:центр[а-я]*|пересечени[а-я]*\\s+(?:диагоналей|медиан))\\s+(?:[а-я]+\\s+){0,2}?${FACE}`))
      ||t.match(new RegExp(`[Дд]иагонал[а-я]*\\s+(?:[а-я]+\\s+)?${FACE}[^.;]{0,40}?пересекаются\\s+в\\s+точке\\s+${N}`));
    if(m){const f=faceOf(m[1]);if(f)return {name:X,kind:'center',face:f};}
    if(t.match(new RegExp(`(?:^|[^A-Z0-9])${N}[^.;,A-Z]{0,14}?центр[а-я]*\\s+основани`)))return {name:X,kind:'center',face:base};
    // «O = AC ∩ BD», «диагонали AC и BD пересекаются в точке O», «O — точка пересечения диагоналей AC и BD»
    m=t.match(new RegExp(`${N}\\s*=\\s*(${PAIR})\\s*∩\\s*(${PAIR})`))||t.match(new RegExp(`(${PAIR})\\s*и\\s*(${PAIR})\\s+пересекаются\\s+в\\s+точке\\s+${N}`))
      ||t.match(new RegExp(`(?:^|[^A-Z0-9])${N}[^.;,A-Z]{0,20}?пересечени[а-я]*\\s+(?:[а-я]+\\s+)?(${PAIR})\\s*и\\s*(${PAIR})`));
    if(m){const f=faceOf(m[1]+m[2]);if(f)return {name:X,kind:'center',face:f};}
    // «K делит ребро AB в отношении 1 : 2, считая от вершины B»
    m=t.match(new RegExp(`${N}\\s+делит\\s+(?:[а-я]+\\s+)?((?:[A-Z]\\d?){2})(?![A-Z0-9])[^.;]{0,40}?в\\s+отношении\\s+${NUM}:${NUM}(?:\\s*,?\\s*считая\\s+от\\s+(?:вершины\\s+|точки\\s+)?(${P})(?![A-Z0-9]))?`));
    if(m){const e=edgeOf(m[1]);if(e){const [a,b]=m[4]===e[1]?[e[1],e[0]]:e;return {name:X,kind:'edge',a,b,p:num(m[2]),q:num(m[3])};}}
    // ratio of the two parts: AK:KA1 = 1:2
    m=t.match(new RegExp(`(${P})${Xr}:${Xr}(${P})\\s*=\\s*${NUM}:${NUM}`));
    if(m){
      const e=edgeOf(m[1]+m[2]);if(e)return {name:X,kind:'edge',a:m[1],b:m[2],p:num(m[3]),q:num(m[4])};
      // the small index 1 is often lost on a photo: AM : MA = 1 : 2 is AM : MA1 when only that makes an edge
      const ends=lostIndex(m[1],m[2],onEdge[X]);
      if(ends){soft.push(`В отношении ${m[1]}${X} : ${X}${m[2]} не хватало индекса — читаю ${ends[0]}${X} : ${X}${ends[1]}. Проверь.`);
        return {name:X,kind:'edge',a:ends[0],b:ends[1],p:num(m[3]),q:num(m[4])};}
    }
    // part to the whole edge: AK:AA1 = 1:3
    m=t.match(new RegExp(`(${P})${Xr}:(${P})(${P})\\s*=\\s*${NUM}:${NUM}`));
    if(m&&m[1]===m[2]){const e=edgeOf(m[2]+m[3]);if(e){const p=num(m[4]),w=num(m[5]);if(w>p)return {name:X,kind:'edge',a:m[2],b:m[3],p,q:w-p};}}
    // AK = 1/3 AA1
    m=t.match(new RegExp(`(${P})${Xr}\\s*=\\s*(\\d+)\\s*/\\s*(\\d+)\\s*(${P})(${P})(?![A-Z0-9])`));
    if(m&&m[1]===m[4]){const e=edgeOf(m[4]+m[5]);if(e){const p=num(m[2]),w=num(m[3]);if(w>p)return {name:X,kind:'edge',a:m[4],b:m[5],p,q:w-p};}}
    // AK = 2KA1  /  AK = 2·KA1
    m=t.match(new RegExp(`(${P})${Xr}\\s*=\\s*${NUM}\\s*[·*]?\\s*${Xr}(${P})(?![A-Z0-9])`));
    if(m){const e=edgeOf(m[1]+m[3]);if(e)return {name:X,kind:'edge',a:m[1],b:m[3],p:num(m[2]),q:1};}
    // which edge the point lies on
    m=t.match(new RegExp(`${N}\\s*(?:∈|лежит\\s+на|принадлежит|взята\\s+на|отмечена\\s+на|на)\\s*(?:[а-я]+\\s+){0,2}?((?:[A-Z]\\d?){2})(?![A-Z0-9])`))
      ||t.match(new RegExp(`(?:ребр[а-я]*|отрезк[а-я]*|сторон[а-я]*)\\s+((?:[A-Z]\\d?){2})(?![A-Z0-9])(?:(?!ребр|точк)[^.;]){0,30}?точк[а-я]*\\s+${N}`));
    const e=m?edgeOf(m[1]):onEdge[X];
    if(e){
      // a length along the edge: AK = 2 with the edge length known
      const L=lenOf(e);
      if(L){
        for(const [a,b] of [e,[e[1],e[0]]]){
          const mm=t.match(new RegExp(`(?:^|[^A-Z0-9])${a}${Xr}\\s*=\\s*${NUM}(?![\\d/])`))||t.match(new RegExp(`(?:^|[^A-Z0-9])${Xr}${a}\\s*=\\s*${NUM}(?![\\d/])`));
          if(mm){const d=num(mm[1]);if(d>0&&d<L)return {name:X,kind:'edge',a,b,p:d,q:L-d};}
        }
      }
      // a garbled ratio right after the edge («на ребре BC, ВГ: С = 1 : 2»): the numbers are usually intact
      if(m){
        const tail=t.slice(m.index+m[0].length).split(/[.;]|[Тт]очк/)[0];
        const rr=tail.length<40&&tail.match(/=\s*(\d+(?:[.,]\d+)?):(\d+(?:[.,]\d+)?)/);
        if(rr){soft.push(`Отношение для ${X} прочитал неуверенно: ${e[0]}${X} : ${X}${e[1]} = ${rr[1]} : ${rr[2]}. Проверь.`);return {name:X,kind:'edge',a:e[0],b:e[1],p:num(rr[1]),q:num(rr[2])};}
      }
      issues.push(`Не нашёл, в каком отношении ${X} делит ${e[0]}${e[1]}, — поставил середину. Проверь.`);
      return {name:X,kind:'edge',a:e[0],b:e[1],p:1,q:1,guess:true};
    }
    // inside a face: «K лежит в грани ABC» — exact spot unknown, put it at the centre
    m=t.match(new RegExp(`${N}(?:(?!\\sи\\s)[^.;,A-Z]){0,20}?(?:грани|плоскости)\\s+((?:[A-Z]\\d?){3,4})(?![A-Z0-9])`));
    if(m){const f=faceOf(m[1]);if(f){issues.push(`Точное место ${X} в грани не нашёл — поставил в центр грани. Проверь.`);return {name:X,kind:'center',face:f,guess:true};}}
    issues.push(`Не понял, где лежит точка ${X}. Укажи её вручную.`);
    return {name:X,kind:'unknown'};
  };
  const points=items.map(it=>it.name?resolve(it.name):{name:freeName(),...it});

  // a plane through one point parallel to a face: the section is that face moved — the other two points
  // sit on the edges leaving the face at the same ratio (same height in a prism, similar in a pyramid)
  if(parallel){
    const k=points[0],inF=x=>parallel.includes(x);
    if(k.kind!=='edge'||inF(k.a)===inF(k.b)){
      issues.push(`Плоскость параллельна грани ${parallel.join('')}: отметь три точки сечения вручную.`);
      return {text:t,solid,labels,kind:sd.kind,points:[],issues,soft};
    }
    const [p,q]=inF(k.a)?[k.q,k.p]:[k.p,k.q]; // counted from the end off the face
    const sameEdge=([x,y])=>key([x,y])===key([k.a,k.b]);
    const more=edges.filter(e=>inF(e[0])!==inF(e[1])&&!sameEdge(e)).slice(0,2)
      .map(([x,y])=>{const [a,b]=inF(x)?[y,x]:[x,y];return {name:freeName(),kind:'edge',a,b,p,q};});
    points.push(...more);
    soft.push(`Плоскость параллельна грани ${parallel.join('')}: точки ${more.map(x=>x.name).join(' и ')} отметил на том же уровне, что ${k.name}. Проверь.`);
  }
  return {text:t,solid,labels,kind:sd.kind,points,issues,soft,edgeLen};
}

// vertices as people write them: the apex of a pyramid goes first (SABCD), internal order has it last
// A tetrahedron is written either apex first (SABC, DABC) or apex last (ABCD): the apex goes last
// when its letter comes after all base letters and isn't S — the way textbooks write «тетраэдр ABCD».
const apexLast=(apex,base)=>apex!=='S'&&base.every(b=>b<apex);
const labelsToText=(solid,L)=>{
  if(solid==='pyr4'||PYR_N[solid])return [L[L.length-1],...L.slice(0,-1)].join('');
  if(PRISM_N[solid])return deinter(L).join('');
  if(solid==='tetra')return apexLast(L[3],L.slice(0,3))?L.join(''):[L[3],...L.slice(0,3)].join('');
  return L.join('');
};
function textToLabels(solid,text){
  const L=normalize(text).toUpperCase().match(/[A-Z]\d*/g)||[];
  if((solid==='pyr4'||PYR_N[solid])&&L.length)return [...L.slice(1),L[0]];
  if(PRISM_N[solid]&&L.length===2*PRISM_N[solid])return inter(L);
  if(solid==='tetra'&&L.length===4)return apexLast(L[3],L.slice(0,3))&&!(L[0]==='S'||L.slice(1).every(b=>b<L[0]))?L:[...L.slice(1),L[0]];
  return L;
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
