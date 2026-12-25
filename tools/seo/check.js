// Проверка страниц: node tools/seo/check.js — ссылки целы, sitemap валиден, у каждой страницы есть
// title, description, canonical, JSON-LD, H1, пример с чертежом; адреса и заголовки не повторяются.
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','..'),CFG=require('./config.js');
const slugs=JSON.parse(fs.readFileSync(path.join(__dirname,'pages.json'),'utf8'));
let bad=0;const err=(s,m)=>{bad++;console.log('✗',s,m);};
const titles=new Map(),descs=new Map(),h1s=new Map();
for(const s of slugs){
  const f=path.join(ROOT,s,'index.html'),h=fs.readFileSync(f,'utf8');
  const one=(re,name)=>{const m=h.match(re);if(!m)err(s,'нет '+name);return m&&m[1];};
  const t=one(/<title>([^<]+)<\/title>/,'title'),d=one(/<meta name="description" content="([^"]+)"/,'description');
  const c=one(/<link rel="canonical" href="([^"]+)"/,'canonical'),h1=one(/<h1>([^<]+)<\/h1>/,'h1');
  if(c!==CFG.BASE+s+'/')err(s,'canonical '+c);
  if(t&&t.length>75)err(s,'длинный title '+t.length);
  if(d&&(d.length<80||d.length>220))err(s,'description '+d.length);
  for(const [m,v] of [[titles,t],[descs,d],[h1s,h1]]){if(m.has(v))err(s,'повтор с '+m.get(v)+': '+v);m.set(v,s);}
  for(const j of h.matchAll(/<script type="application\/(?:ld\+)?json"[^>]*>([\s\S]*?)<\/script>/g)){try{JSON.parse(j[1]);}catch(e){err(s,'JSON '+e.message);}}
  if(!/<svg viewBox="0 0 \d+ \d+" class="draw"/.test(h)&&!/class="links"/.test(h))err(s,'нет чертежа');
  // ссылки: относительные ../x/ → папка с index.html, ../file → файл
  for(const m of h.matchAll(/(?:href|src)="([^"]+)"/g)){
    const u=m[1];if(/^(https?:|mailto:|#)/.test(u))continue;
    const clean=u.split('#')[0].split('?')[0];if(!clean||clean==='../')continue;
    const p=path.join(ROOT,s,clean);const ok=clean.endsWith('/')?fs.existsSync(path.join(p,'index.html')):fs.existsSync(p);
    if(!ok)err(s,'битая ссылка '+u);
  }
  // текст должен читаться без JS: шаги решения или ссылки уже в HTML
  const words=h.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/<[^>]+>/g,' ').split(/\s+/).filter(Boolean).length;
  if(words<250)err(s,'мало текста '+words);
}
// тарифы, оферта, контакты: есть, ссылки целы, реквизиты на месте, почта не заглушка
const LEGAL=['tarify','oferta','kontakty'];
for(const s of LEGAL){
  const f=path.join(ROOT,s,'index.html');if(!fs.existsSync(f)){err(s,'нет страницы');continue;}
  const h=fs.readFileSync(f,'utf8');
  if(!h.includes(CFG.BASE+s+'/'))err(s,'canonical');
  if(s!=='tarify'&&!h.includes(CFG.SELLER.inn))err(s,'нет ИНН');
  if(/КОНТАКТ_EMAIL/.test(h))err(s,'почта — заглушка КОНТАКТ_EMAIL: задать EMAIL в tools/seo/config.js и пересобрать');
  for(const m of h.matchAll(/href="(\.\.\/[^"#?]*)/g)){const p=path.join(ROOT,s,m[1]);if(!(m[1].endsWith('/')?fs.existsSync(path.join(p,'index.html')):fs.existsSync(p)))err(s,'битая ссылка '+m[1]);}
}
if(new Date()>new Date(CFG.EXAM_YEAR+'-06-30T23:59:59+03:00'))err('config','EXAM_YEAR '+CFG.EXAM_YEAR+' прошёл: поднять год тарифа «До экзамена» и пересобрать');
if(CFG.LAUNCH&&new Date()>new Date(CFG.LAUNCH.until+'T23:59:59+03:00'))err('config','цена запуска до '+CFG.LAUNCH.until+' закончилась: убрать LAUNCH в config.js и пересобрать');
// подвал с документами в приложении и политике
for(const f of ['index.html','privacy.html']){const h=fs.readFileSync(path.join(ROOT,f),'utf8');
  for(const l of ['tarify/','oferta/','kontakty/'])if(!h.includes(l))err(f,'в подвале нет '+l);}
// sitemap
const sm=fs.readFileSync(path.join(ROOT,'sitemap.xml'),'utf8');
if(!/^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/.test(sm))err('sitemap','шапка');
const locs=[...sm.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>\d{4}-\d\d-\d\d<\/lastmod><\/url>/g)].map(m=>m[1]);
if(locs.length!==(sm.match(/<url>/g)||[]).length)err('sitemap','формат url');
if(locs.length!==slugs.length+1+LEGAL.length)err('sitemap','число адресов '+locs.length);
for(const s of [...slugs,...LEGAL])if(!locs.includes(CFG.BASE+s+'/'))err('sitemap','нет '+s);
if(!/Sitemap: /.test(fs.readFileSync(path.join(ROOT,'robots.txt'),'utf8')))err('robots','нет Sitemap');
console.log(bad?`ошибок: ${bad}`:`все ${slugs.length} страниц в порядке`);
process.exit(bad?1:0);
