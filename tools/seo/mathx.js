// Точные ответы: дроби и корни (k√m / d) по числу, плюс разбор площади многоугольника сечения.
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b)[a,b]=[b,a%b];return a;};
function frac(x,maxD=240){
  for(let d=1;d<=maxD;d++){const n=Math.round(x*d);if(Math.abs(n/d-x)<1e-8*Math.max(1,Math.abs(x)))return [n,d];}
  return null;
}
const SQF=[];for(let m=1;m<=6000;m++){let ok=true;for(let p=2;p*p<=m;p++)if(m%(p*p)===0){ok=false;break;}if(ok)SQF.push(m);}
function surd(x){
  if(Math.abs(x)<1e-12)return {k:0,m:1,d:1};
  for(const m of SQF){const f=frac(x/Math.sqrt(m),120);if(f)return {k:f[0],m,d:f[1]};}
  return null;
}
// «9√2», «3√3/2», «2√21», «5/2», «12»
function sq(x){
  const s=surd(x);if(!s)return (Math.round(x*1000)/1000).toString().replace('.',',');
  const k=s.m===1?String(s.k):(s.k===1?'':s.k===-1?'−':String(s.k))+'√'+s.m;
  return s.d===1?k:k+'/'+s.d;
}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const len=a=>Math.hypot(...a);
const near=(a,b)=>Math.abs(a-b)<1e-7*Math.max(1,Math.abs(a));
function polyArea(T){let c=[0,0,0];for(let i=0;i<T.length;i++){const k=cross(T[i],T[(i+1)%T.length]);c=[c[0]+k[0],c[1]+k[1],c[2]+k[2]];}return len(c)/2;}

// Площадь по форме сечения — так, как считают в школе. T — вершины по порядку, nm — их имена.
// Возвращает {shape, lines:[строки решения], S} или null (форма без простой формулы).
function areaSteps(T,nm){
  const n=T.length,S=polyArea(T),L=i=>len(sub(T[(i+1)%n],T[i])),side=i=>nm[i]+nm[(i+1)%n],dir=i=>sub(T[(i+1)%n],T[i]);
  const par=(i,j)=>len(cross(dir(i),dir(j)))<1e-7*L(i)*L(j);
  const out=(shape,lines,val)=>{if(!near(val,S))throw new Error('area mismatch '+shape+' '+val+' '+S);return {shape,lines,S};};
  if(n===3){
    const a=[0,1,2].map(L);
    if(near(a[0],a[1])&&near(a[1],a[2]))
      return out('правильный треугольник',[`Все стороны равны: ${side(0)} = ${side(1)} = ${side(2)} = ${sq(a[0])} — треугольник правильный.`,`S = (√3/4)·a² = (√3/4)·(${sq(a[0])})² = ${sq(S)}.`],Math.sqrt(3)/4*a[0]*a[0]);
    for(let b=0;b<3;b++){const l1=(b+1)%3,l2=(b+2)%3;if(near(a[l1],a[l2])){
      const h=Math.sqrt(a[l1]*a[l1]-a[b]*a[b]/4);
      return out('равнобедренный треугольник',[`${side(l1)} = ${side(l2)} = ${sq(a[l1])}, значит, треугольник равнобедренный с основанием ${side(b)} = ${sq(a[b])}.`,
        `Высота к основанию падает в его середину: h = √(${sq(a[l1])}² − (${sq(a[b]/2)})²) = ${sq(h)}.`,
        `S = ½·${side(b)}·h = ½·${sq(a[b])}·${sq(h)} = ${sq(S)}.`],a[b]*h/2);}}
    return null;
  }
  if(n===4){
    const a=[0,1,2,3].map(L),p02=par(0,2),p13=par(1,3);
    const right=Math.abs(dot(dir(0),dir(1)))<1e-7*a[0]*a[1];
    if(p02&&p13&&right){const sqr=near(a[0],a[1]);
      return out(sqr?'квадрат':'прямоугольник',[`Противоположные стороны параллельны, угол при ${nm[1]} прямой — это ${sqr?'квадрат':'прямоугольник'}: ${side(0)} = ${sq(a[0])}, ${side(1)} = ${sq(a[1])}.`,`S = ${side(0)}·${side(1)} = ${sq(a[0])}·${sq(a[1])} = ${sq(S)}.`],a[0]*a[1]);}
    if(p02&&p13){const d1=len(sub(T[2],T[0])),d2=len(sub(T[3],T[1]));
      if(near(a[0],a[1])&&Math.abs(dot(sub(T[2],T[0]),sub(T[3],T[1])))<1e-7*d1*d2)
        return out('ромб',[`Все стороны равны (${sq(a[0])}), противоположные параллельны — это ромб.`,`Диагонали: ${nm[0]}${nm[2]} = ${sq(d1)}, ${nm[1]}${nm[3]} = ${sq(d2)}.`,`S = ½·${nm[0]}${nm[2]}·${nm[1]}${nm[3]} = ½·${sq(d1)}·${sq(d2)} = ${sq(S)}.`],d1*d2/2);
      return null;
    }
    if(p02||p13){const b=p02?0:1,c=b+2,l1=b+1,l2=(b+3)%4,h=len(cross(sub(T[c],T[b]),dir(b)))/a[b];
      const iso=near(a[l1],a[l2]);
      return out(iso?'равнобедренная трапеция':'трапеция',[`${side(b)} ∥ ${side(c)}: это трапеция${iso?`, причём ${side(l1)} = ${side(l2)} = ${sq(a[l1])} — равнобедренная`:''}. Основания ${side(b)} = ${sq(a[b])}, ${side(c)} = ${sq(a[c])}.`,
        iso?`Высота: h = √(${side(l1)}² − ((${side(b)} − ${side(c)})/2)²) = √((${sq(a[l1])})² − (${sq(Math.abs(a[b]-a[c])/2)})²) = ${sq(h)}.`:`Высота трапеции h = ${sq(h)}.`,
        `S = (${side(b)} + ${side(c)})/2 · h = (${sq(a[b])} + ${sq(a[c])})/2 · ${sq(h)} = ${sq(S)}.`],(a[b]+a[c])/2*h);
    }
    return null;
  }
  if(n===6){const a=[0,1,2,3,4,5].map(L);if(a.every(x=>near(x,a[0]))&&par(0,3)&&par(1,4)&&par(2,5))
    return out('правильный шестиугольник',[`Все шесть сторон равны ${sq(a[0])}, все углы по 120° — шестиугольник правильный, он складывается из шести правильных треугольников.`,`S = 6·(√3/4)·a² = (3√3/2)·(${sq(a[0])})² = ${sq(S)}.`],3*Math.sqrt(3)/2*a[0]*a[0]);}
  return null;
}
module.exports={gcd,frac,surd,sq,areaSteps,polyArea};
