// Формулы в тексте — как в учебнике: a²√3/4 → дробь с чертой, √3 → корень с чертой над числом,
// a² → настоящая степень. Работает на уже экранированном тексте (esc), меняет только «формульные» слова.
const MATHTEXT=(()=>{
  const RUN=/[0-9A-Za-zα-ωπ²³√·()₀-₉/,.]+/g;
  const balanced=s=>{let d=0;for(const c of s){if(c==='(')d++;else if(c===')'){d--;if(d<0)return false;}}return d===0;};
  const strip=s=>{while(s[0]==='('&&s[s.length-1]===')'&&balanced(s.slice(1,-1)))s=s.slice(1,-1);return s;};
  // top-level positions of a character (outside brackets)
  const tops=(s,ch)=>{const r=[];let d=0;for(let i=0;i<s.length;i++){const c=s[i];if(c==='(')d++;else if(c===')')d--;else if(c===ch&&d===0)r.push(i);}return r;};
  function atoms(s){
    let out='',i=0;
    while(i<s.length){const c=s[i];
      if(c==='√'){
        if(s[i+1]==='('){let d=0,j=i+1;for(;j<s.length;j++){if(s[j]==='(')d++;else if(s[j]===')'){d--;if(!d)break;}}
          out+=`<span class="m-rad">√<span class="m-ri">${expr(s.slice(i+2,j))}</span></span>`;i=j+1;continue;}
        const m=s.slice(i+1).match(/^[0-9,]+|^[A-Za-zα-ωπ]₀?[₀-₉]*/);
        if(m){out+=`<span class="m-rad">√<span class="m-ri">${atoms(m[0])}</span></span>`;i+=1+m[0].length;continue;}
        out+='√';i++;continue;}
      if(c==='('){let d=0,j=i;for(;j<s.length;j++){if(s[j]==='(')d++;else if(s[j]===')'){d--;if(!d)break;}}
        out+='('+expr(s.slice(i+1,j))+')';i=j+1;continue;}
      if(c==='²'||c==='³'){out+=`<sup class="m-sup">${c==='²'?2:3}</sup>`;i++;continue;}
      if(c==='·'){out+='<span class="m-dot">·</span>';i++;continue;}
      if(/[A-Za-zα-ω]/.test(c)){let j=i+1;while(j<s.length&&/[₀-₉]/.test(s[j]))j++;out+=`<i>${s.slice(i,j)}</i>`;i=j;continue;}
      out+=c;i++;}
    return out;
  }
  function expr(s){
    if(!balanced(s))return atoms(s);
    const sl=tops(s,'/');
    if(sl.length===1){const a=strip(s.slice(0,sl[0])),b=strip(s.slice(sl[0]+1));
      if(a&&b)return `<span class="m-frac"><span class="m-n">${expr(a)}</span><span class="m-d">${expr(b)}</span></span>`;}
    return atoms(s);
  }
  // a run of text is a formula when it has a fraction bar, a root or a power next to a number or a letter
  const isMath=r=>/[/√²³]/.test(r)&&/[0-9A-Za-zπ]/.test(r)&&!/^[A-Za-z]{3,}\//.test(r)&&!/\/[a-z]{3,}/.test(r);
  function html(escaped){
    // «108 / (18√3)»: a fraction written with spaces round the bar is still a fraction
    const tok='[0-9A-Za-zα-ωπ²³√·()₀-₉,]+';
    escaped=String(escaped).replace(new RegExp(`(^|\\s)(${tok}) / (${tok})(?=[\\s.,]|$)`,'g'),(m,a,b,c)=>a+b+'/'+c);
    return String(escaped).replace(RUN,run=>{
      // keep the sentence's own punctuation and stray brackets outside the formula
      let pre='',post='',r=run;
      while(r.length&&/[.,]$/.test(r)){post=r.slice(-1)+post;r=r.slice(0,-1);}
      while(r.endsWith(')')&&!balanced(r)){post=')'+post;r=r.slice(0,-1);}
      while(r.startsWith('(')&&!balanced(r)){pre+='(';r=r.slice(1);}
      if(!r||!isMath(r))return run;
      return pre+`<span class="m">${expr(r)}</span>`+post;
    });
  }
  return {html};
})();
