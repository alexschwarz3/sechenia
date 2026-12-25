// Разделы сайта: планиметрия, стереометрия, подготовка к ОГЭ. Раздел темы — LEVELS[k].course (нет — стереометрия).
// Номера тем и уроков ученик видит внутри раздела; в адресе (#lesson-N) и в прогрессе остаются общие.
const COURSES=(()=>{
  const S='stroke="var(--section)" fill="var(--section-fill,rgba(214,51,108,.16))"';
  const ALL=[
    {id:'plan',hash:'#planimetria',title:'Планиметрия',sub:'7–9 класс: углы, треугольники, окружность',
     art:`<circle cx="40" cy="42" r="31"/><path d="M12 55L68 55L46 11.500Z" ${S}/>`},
    {id:'stereo',hash:'#stereometria',title:'Стереометрия',sub:'10–11 класс: сечения, углы, объёмы, задания 3 и 14 ЕГЭ',
     art:`<path d="M10 26L44 32V72L10 62ZM44 32L70 20V56L44 72M10 26L38 14L70 20"/><path d="M10 48L44 54L70 40L38 34Z" ${S}/>`},
    {id:'oge',hash:'#oge',title:'Подготовка к ОГЭ',sub:'9 класс, геометрия: задания 15–19 и 23–25',
     art:`<path d="M14 10H54L66 22V70H14Z"/><path d="M54 10V22H66"/><path d="M24 58L52 58L30 34Z" ${S}/><path d="M24 24H42"/>`}
  ];
  const of=k=>(LEVELS[k]&&LEVELS[k].course)||'stereo';
  const levels=id=>LEVELS.map((_,k)=>k).filter(k=>of(k)===id);
  const list=()=>ALL.filter(c=>levels(c.id).length);
  const get=id=>ALL.find(c=>c.id===id);
  const lessons=id=>LESSONS.map((_,i)=>i).filter(i=>of(LESSONS[i].level)===id);
  // номер темы и урока внутри раздела, с нуля
  const no=k=>levels(of(k)).indexOf(k);
  // урок считаем внутри темы: «Урок 3» третьей темы, а не 47-й по счёту
  const lessonNo=i=>LESSONS[i]?i-LESSONS.findIndex(l=>l.level===LESSONS[i].level):-1;
  // ---------- пути: что ученик выбрал на главной — класс или экзамен. Темы одни и те же, у пути свой набор и порядок ----------
  // L — темы (их порядок в пути), ex — подписи заданий экзамена: [номер, баллы, название] (ФИПИ, демоверсии 2026: design/fipi/)
  const grade=g=>LEVELS.map((_,k)=>k).filter(k=>of(k)==='plan'&&LEVELS[k].grade===g+' класс');
  const byT=t=>LEVELS.findIndex(l=>l.title===t),EGE=['Задание 1 ЕГЭ','Векторы и координаты на плоскости','Задание 3 ЕГЭ','Задание 14 ЕГЭ','Задание 17 ЕГЭ'].map(byT).filter(k=>k>=0);
  const examOf=k=>{const m=/^Задание (\d+): (.+)$/.exec(LEVELS[k].title);return m?[+m[1],+m[1]<20?1:2,m[2].replace(/^./,c=>c.toUpperCase())]:null;};
  const TRACKS=[
    {id:'g7',hash:'#7-klass',tab:'7',title:'7 класс',list:'Темы 7 класса',sub:'Углы, треугольники, параллельные прямые',L:grade(7)},
    {id:'g8',hash:'#8-klass',tab:'8',title:'8 класс',list:'Темы 8 класса',sub:'Четырёхугольники, площади, подобие, окружность',L:grade(8)},
    {id:'g9',hash:'#9-klass',tab:'9',title:'9 класс',list:'Темы 9 класса',sub:'Теоремы синусов и косинусов, векторы',L:grade(9)},
    {id:'g10',hash:'#10-11-klass',tab:'10–11',title:'10–11 класс',list:'Темы 10–11 класса',sub:'Стереометрия: сечения, углы, объёмы',L:levels('stereo').filter(k=>!EGE.includes(k))},
    {id:'oge',hash:'#oge',tab:'ОГЭ',title:'Геометрия на ОГЭ',list:'Задания ОГЭ',sub:'Задания 15–19 и 23–25',L:levels('oge'),ex:examOf},
    {id:'ege',hash:'#ege',tab:'ЕГЭ',title:'Геометрия на ЕГЭ',list:'Задания ЕГЭ',sub:'Профиль: задания 1, 2, 3, 14 и 17',L:EGE,
      // задание 2 — только векторы (демоверсия 2026, design/fipi/ege2.png): прямые, окружность и симметрия остаются 9 классу
      only:k=>LEVELS[k].title==='Векторы и координаты на плоскости'?['pb_vCoord','pb_vSum','pb_dot','pb_vGrid','pb_vAng']:null,
      ex:k=>({'Задание 1 ЕГЭ':[1,1,'Планиметрия'],'Векторы и координаты на плоскости':[2,1,'Векторы'],'Задание 3 ЕГЭ':[3,1,'Стереометрия'],'Задание 14 ЕГЭ':[14,3,'Сечения, углы и расстояния'],'Задание 17 ЕГЭ':[17,3,'Планиметрия с доказательством']})[LEVELS[k].title]||null}
  ].filter(t=>t.L.length);
  const track=id=>TRACKS.find(t=>t.id===id);
  // путь темы: выбранный, если тема в нём есть, иначе тот, где она своя
  const trackOf=(k,cur)=>{const c=track(cur);return c&&c.L.includes(k)?c:TRACKS.find(t=>t.L.includes(k))||TRACKS[0];};
  const trackLessons=t=>t.L.flatMap(k=>LESSONS.map((_,i)=>i).filter(i=>LESSONS[i].level===k));
  const nextOf=(i,cur)=>{const a=trackLessons(trackOf(LESSONS[i].level,cur)),n=a.indexOf(i)+1;return n<a.length?a[n]:-1;};
  // подпись темы внутри пути: [строка сверху, название]
  const label=(k,t)=>{const e=t.ex&&t.ex(k);return e?[`Задание ${e[0]}, ${e[1]} ${e[1]===1?'балл':'балла'}`,e[2]]:[t.ex?'':`Тема ${t.L.indexOf(k)+1}`,LEVELS[k].title];};
  // бесплатно: первые три темы раздела и первая тема каждого класса и экзамена, чтобы любой мог начать
  const free=k=>no(k)<3||TRACKS.some(t=>t.L[0]===k);
  // значок темы планиметрии и ОГЭ: фигура закрашивается снизу вверх по мере прохождения (у стереометрии — SOLIDLOOK)
  const T={plan:['M8 36H38M8 36L32 10','M6 37H40L18 8Z','M5 15H41M5 31H41M12 41L34 5','M8 37V9L39 37Z','M5 35L14 11H41L32 35Z','M8 8H38V38H8Z','M4 38H42L24 6ZM13 22H33','M6 38H40V11Z','M23 6A17 17 0 1 0 23.100 6ZM23 23L38 15M23 23L12 36','M6 35H42L14 9Z','M23 5L39 14V32L23 41L7 32V14Z','M6 40V6M6 40H42M12 34L36 13M36 13L28 14.500M36 13L33 21','M6 6H40V40H6ZM6 17.300H40M6 28.700H40M17.300 6V40M28.700 6V40','M23 7A17 17 0 1 0 23.100 7ZM8.500 33H37.500L23 7Z'],
    oge:['M10 5H31L38 12V41H10ZM16 18H32M16 25H32M16 32H26','M6 37H40L18 8Z','M23 6A17 17 0 1 0 23.100 6ZM6 23H40','M5 35L14 11H41L32 35Z','M6 6H40V40H6ZM6 17.300H40M6 28.700H40M17.300 6V40M28.700 6V40','M7 12L11 16L18 8M7 25L11 29L18 21M24 13H40M24 26H40M24 38H40M8 36L16 40M16 36L8 40','M6 38H40V11Z','M4 38H42L24 6ZM24 6V38','M23 6A17 17 0 1 0 23.100 6ZM8 31H38L23 6Z','M12 6H36V41H12ZM18 6V3H30V6M18 16H30M18 23H30M18 30H26']};
  let uid=0;
  function icon(k,frac,size){
    const id=of(k);if(id==='stereo')return SOLIDLOOK.svg(SOLIDLOOK.themeSolid(no(k)),frac,size);
    const d=(T[id]||[])[no(k)]||T.plan[1],y=46-Math.max(0,Math.min(1,frac))*42,c='ci'+(++uid);
    return `<svg viewBox="0 0 46 46" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${frac>0?`<clipPath id="${c}"><rect x="0" y="${y.toFixed(1)}" width="46" height="46"/></clipPath><path clip-path="url(#${c})" d="${d}" fill="var(--section-fill,rgba(214,51,108,.16))" stroke="none"/>`:''}<path d="${d}"/>${frac>0?`<path clip-path="url(#${c})" d="${d}" stroke="var(--section)" stroke-width="2.2"/>`:''}</svg>`;
  }
  const art=c=>`<svg viewBox="0 0 80 80" width="72" height="72" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${c.art}</svg>`;
  return {TRACKS,track,trackOf,trackLessons,label,free,ALL,of,levels,list,get,lessons,no,lessonNo,nextOf,icon,art};
})();
