import fs from 'node:fs';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import subset from 'subset-font';
import * as icons from 'simple-icons';

const read = name => JSON.parse(fs.readFileSync('profile/' + name));
const cfg = read('config.json');
const sample = !fs.existsSync('profile/data/github.json');
const data = sample ? {
  commits: 0, prs: 0, issues: 0, repos: 0, stars: 0, followers: 0, languages: {},
  days: Array.from({length:365}, (_,i) => [new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10), 0])
} : read('data/github.json');
if (sample && process.env.GITHUB_ACTIONS) throw Error('No live GitHub data');
fs.mkdirSync('profile/cards', { recursive: true });
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const themes = {
  dark: {
    bg:'#140A0B', line:'#2E1A1C', ink:'#FBF3EC', dim:'#BFA4A0', tile:'#201112',
    q:['#24100F','#5A0D12','#9A1218','#E1141A','#FF5A5E'],
    shades:['#24100F','#480D10','#750D11','#AD1218','#E1141A','#FF6666','#FFB3AB']
  },
  light: {
    bg:'#FBF3EC', line:'#EAD3CC', ink:'#1E0B0C', dim:'#7A5E5A', tile:'#F6E9E3',
    q:['#F1E2DD','#F7C6BF','#F08A80','#E1141A','#9A0B10'],
    shades:['#F1E2DD','#F9CFC7','#F9A69D','#F36A63','#E1141A','#A90A12','#61090E']
  }
};
const list = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
const box = (x,y,w,h,color,r=3,extra='') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}" ${extra}/>`;
const sq = (x,y,w,c,r=3) => box(x,y,w,w,c,r);
const group = (body,delay=0,kind='rise') => `<g class="anim ${kind}" style="animation-delay:${Math.round(delay)}ms">${body}</g>`;
const style = `
text{font-family:JB,monospace;font-variant-ligatures:none}
.flash{opacity:0}
@media(prefers-reduced-motion:no-preference){
 .anim{animation:rise 12s ease-in-out infinite both;transform-box:fill-box;transform-origin:center}
 .flip{animation-name:flip}.pop{animation-name:pop}.drop{animation-name:drop}
 .draw{animation-name:draw;transform-origin:top}.flash{animation-name:flash}
 @keyframes rise{0%,98%,100%{opacity:0;transform:translateY(8px)}5%,92%{opacity:1;transform:none}}
 @keyframes flip{0%,97%,100%{opacity:0;transform:scaleX(.08)}5%,91%{opacity:1;transform:none}}
 @keyframes pop{0%,94%,100%{opacity:0;transform:scale(.3)}2.4%,88%{opacity:1;transform:none}}
 @keyframes drop{0%,94%,100%{opacity:0;transform:translateY(-24px)}3%,89%{opacity:1;transform:none}}
 @keyframes draw{0%,100%{transform:scaleY(0)}12%,93%{transform:none}}
 @keyframes flash{0%,100%{opacity:0}3%{opacity:.85}8%{opacity:0}}
}`;
const fontCache = new Map();
async function fontCss(body) {
  const chars = [...new Set(Array.from(body.matchAll(/<text [^>]+>([^<]*)</g),m=>m[1]).join(''))].sort().join('');
  if (fontCache.has(chars)) return fontCache.get(chars);
  let css = '';
  for (const [set,letters] of [['latin',chars.replace(/[\u0100-\u017f]/g,'')],['latin-ext',chars.replace(/[^\u0100-\u017f]/g,'')]]) {
    if (!letters) continue;
    const bytes=fs.readFileSync(`node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-${set}-600-normal.woff2`);
    const woff=await subset(bytes,letters,{targetFormat:'woff2'});
    css+=`@font-face{font-family:JB;src:url(data:font/woff2;base64,${woff.toString('base64')}) format('woff2');unicode-range:${[...letters].map(c=>'U+'+c.codePointAt(0).toString(16)).join(',')}}`;
  }
  fontCache.set(chars,css);
  return css;
}
const hash = s=>createHash('sha1').update(s).digest('hex').slice(0,7);
const photo = await sharp('profile/avatar.jpg').extract(cfg.crop).resize(40,40).greyscale().normalise().raw().toBuffer();
function foreground(col,row) {
  const poly=cfg.silhouette;
  if (!poly?.length) return true;
  const x=cfg.crop.left+(col+.5)*cfg.crop.width/40;
  const y=cfg.crop.top+(row+.5)*cfg.crop.height/40;
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const [a,b]=poly[i], [c,d]=poly[j];
    if ((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a) inside=!inside;
  }
  return inside;
}
const alphabet = {
  A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[31,4,4,4,4,4,31],
  J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31]
};
const colors = {HTML:'#F16338',Python:'#468BC0',JavaScript:'#E4B638',TypeScript:'#378BE0',CSS:'#9560C7',PHP:'#838DC6'};
const langs = Object.entries(data.languages).sort((a,b)=>b[1]-a[1]);
if (langs.length>6) langs.push(['Diğer',langs.splice(5).reduce((a,b)=>a+b[1],0)]);
const total = langs.reduce((sum,[,v])=>sum+v,0);
const shares = langs.map(([name,size],i)=>({name, exact:100*size/total, pct:Math.floor(100*size/total),color:colors[name]||['#CF4872','#18A49C','#A275D9','#829FAB','#D8804A','#A18A88'][i]}));
const ranked = [...shares].sort((a,b)=>(b.exact-b.pct)-(a.exact-a.pct));
const left = 100-shares.reduce((s,l)=>s+l.pct,0);
if (shares.length) for(let i=0;i<left;i++) ranked[i].pct++;
const dots=shares.flatMap(l=>Array(l.pct).fill(l.color));
const days = data.days;
let run=[], best=[];
for (const [date,count] of days) {
  if (count) run.push(date); else run=[];
  if (run.length>best.length) best=[...run];
}
const totalContribs = days.reduce((s,[,n])=>s+n,0);
const dateTR = s=>new Date(s+'T00:00:00Z').toLocaleDateString('tr-TR',{day:'numeric',month:'short',timeZone:'UTC'});
const spanTR = dates=>dates.length ? dateTR(dates[0])+(dates.length>1?' – '+dateTR(dates.at(-1)):'') : '—';
const board = [];
for (const [mode,p] of Object.entries(themes)) {
  const dark=mode==='dark', red=dark?'#FF5359':'#C41018';
  const txt=(x,y,str,size=25,color=p.ink,anchor='start')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}">${esc(str)}</text>`;
  const heading=(title,note='',w=1280,live=false)=>sq(38,34,15,red)+txt(68,53,title,30)+txt(w-38,52,live&&sample?'Örnek veri':note,21,p.dim,'end');
  async function card(id,w,h,body,alt,url='') {
    const css=await fontCss(body);
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img"><title>${esc(alt)}</title><style>${css}${style}</style>${box(1,1,w-2,h-2,p.bg,18,`stroke="${p.line}" stroke-width="2"`)}${body}</svg>\n`;
    fs.writeFileSync(`profile/cards/${id}-${mode}.svg`,svg);
    if (dark) board.push({id,w,h,alt,url});
  }
  const icon=(key,x,y,size,color=p.ink)=>{
    const mark=icons['si'+key];
    const path=mark?`<path d="${mark.path}"/>`:key==='Linkedin'?
      '<circle cx="4" cy="4" r="2.2"/><path d="M2 8h4v14H2zm7 0h4v2c3-4 9-3 9 3v9h-4v-8c0-4-5-4-5 0v8H9z"/>':
      '<path d="M2 5h20v14H2z M2 6l10 8L22 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>';
    return `<g transform="translate(${x} ${y}) scale(${size/24})" fill="${color}" color="${color}">${path}</g>`;
  };
  // Start with a sparse graph. Light only the cells that form the name.
  let hero=list(40,y=>group(list(40,x=>{
    const v=photo[y*40+x];
    if (!foreground(x,y)) return sq(31+x*9,31+y*9,8,p.q[0],1.5);
    const tone=Math.min(6,Math.floor((v/255)**0.78*7));
    return sq(31+x*9,31+y*9,8,p.shades[dark?tone:6-tone],1.5);
  }),y*20,'rise'));
  const cols=cfg.name.length*6+1, step=Math.min(23,Math.floor(800/cols)), ox=Math.round(837-cols*step/2);
  hero+=list(cols,x=>list(9,y=>{
    const X=ox+x*step,Y=41+y*step;
    const letter=alphabet[cfg.name[Math.floor((x-1)/6)]], bit=(x-1)%6;
    const on=letter && y>0 && y<8 && bit<5 && letter[y-1] & (16>>bit);
    const empty=sq(X,Y,step-3,p.q[0],3);
    const noise=parseInt(hash(x+','+y).slice(2),16)%13;
    const cell=noise<4?group(sq(X,Y,step-3,p.q[noise===0?2:1]),x*20,'flash'):'';
    return empty+cell+(on?group(sq(X,Y,step-3,dark?'#FF3239':'#E1141A'),380+x*39+y*17,'pop')+group(sq(X,Y,step-3,dark?'#FFB6A7':'#FF7867'),1930+x*22,'flash'):'');
  }));
  hero+=txt(ox,299,cfg.role,35)+sq(ox,338,13,red)+txt(ox+28,352,cfg.location,24,p.dim)+txt(1230,352,cfg.website.split('/')[2],24,p.dim,'end');
  await card('header',1280,420,hero,`${cfg.fullName} · ${cfg.role} · ${cfg.location} · ${cfg.website.split('/')[2]}`,cfg.website);
  const firstYear=cfg.about[0].date;
  let y=114, lastMark=0;
  const timeline=cfg.about.map(({date,title,lines},i)=>{
    const active=i===cfg.about.length-1;
    lastMark=y-9;
    const marker=sq(38,y-18,18,red,4)+(active?sq(42,y-14,10,p.bg,2):'');
    const row=marker+txt(83,y,date,24,red)+txt(272,y,title,26)+
      (active?txt(1238,y,'Devam ediyor',21,red,'end'):'')+
      lines.map((line,j)=>txt(272,y+35+j*30,line,22,p.dim)).join('');
    y+=96+(lines.length-1)*30;
    return group(row,80+i*260);
  }).join('');
  const log=heading('hakkımda',firstYear+'’dan bugüne')+
    group(box(45,105,4,lastMark-105,red,2),60,'draw')+timeline;
  const description=cfg.about.map(({date,title,lines})=>
    date+' — '+title+'. '+lines.join(' ')).join(' ');
  await card('about',1280,y-18,log,description);
  const tiles=cfg.stack.map(([name,key,color],i)=>{
    const x=36+i%8*152, y=85+Math.floor(i/8)*152;
    const fill=color==='mono'?p.ink:(!dark&&['React','Python','Javascript'].includes(key))?({React:'#117D9E',Python:'#326F9D',Javascript:'#DCA700'})[key]:color;
    return group(sq(x,y,140,p.tile,14)+icon(key,x+44,y+25,52,fill)+txt(x+70,y+115,name,21,p.ink,'middle'),i*115,'flip');
  }).join('');
  await card('stack',1280,104+Math.ceil(cfg.stack.length/8)*152,heading('teknolojiler','ls ~/stack')+tiles,cfg.stack.map(a=>a[0]).join(', '));

  const stats=[['Commit',data.commits],['PR',data.prs],['Issue',data.issues],['Yıldız',data.stars],['Depo',data.repos]];
  let towers=heading('istatistikler','GitHub',630,true);
  const max=Math.max(1,...stats.map(a=>a[1]));
  stats.forEach(([label,n],i)=>{
    const cx=85+i*115;
    const count=n?Math.max(1,Math.round(Math.log1p(n)/Math.log1p(max)*8)):0;
    towers+=list(8,j=>box(cx-29,294-j*23,58,18,p.q[0],4));
    towers+=list(count,j=>group(box(cx-29,294-j*23,58,18,p.q[2+Math.floor(j*3/count)],4),i*105+j*112,'drop'));
    towers+=group(txt(cx,295-count*23,n,29,p.ink,'middle'),140+i*100+count*112);
    towers+=txt(cx,350,label,22,p.ink,'middle');
  });
  towers+=txt(315,393,'Commit, PR ve issue · son 12 ay',19,p.dim,'middle');
  await card('stats',630,424,towers,stats.map(a=>a.join(' ')).join(', ')+'. Commit, PR ve issue sayıları son 12 aya aittir.');
  const grid=list(100,i=>group(sq(38+i%10*28,98+Math.floor(i/10)*28,24,dots[i]||p.q[0],4),i*16,'pop'));
  let legend=shares.map((l,i)=>{
    const y=241+(i-(shares.length-1)/2)*45;
    return group(sq(350,y-15,16,l.color)+txt(382,y,l.name,21)+txt(595,y,'%'+(l.pct||'<1'),22,p.ink,'end'),i*150+290);
  }).join('');
  await card('languages',630,424,heading('diller','1 kare = %1',630,true)+grid+legend,
    'Herkese açık özgün depolarda kod boyutuna göre diller. '+shares.map(l=>l.name+' %'+(l.pct||'<1')).join(', '));
  const offset=new Date(days[0][0]).getUTCDay();
  const peak=Math.max(...days.map(d=>d[1]),1);
  const spacing=Math.min(16,Math.floor(862/Math.ceil((days.length+offset)/7)));
  let calendar=heading('katkılar',days[0][0]+' / '+days.at(-1)[0],1280,true);
  let monthCol=-5;
  days.forEach(([date,n],i)=>{
    const idx=i+offset, col=Math.floor(idx/7), x=39+col*spacing, y=126+idx%7*spacing;
    const tier=n?Math.max(1,Math.ceil(4*Math.sqrt(n/peak))):0;
    calendar+=group(sq(x,y,spacing-2,p.q[tier],3),col*21+idx%7*16,'pop');
    if(best.includes(date)) calendar+=group(sq(x,y,spacing-2,red,3),1430+best.indexOf(date)*Math.min(130,1700/best.length),'pop');
    if (date.endsWith('-01') && col-monthCol>=3 && col<51) {
      calendar+=txt(x,106,new Date(date).toLocaleDateString('tr-TR',{month:'short',timeZone:'UTC'}),19,p.dim);
      monthCol=col;
    }
  });
  calendar+=txt(39,284,'En uzun seri',21,p.dim)+txt(218,284,spanTR(best),21);
  calendar+=txt(698,284,'Az',18,p.dim)+list(5,i=>sq(741+21*i,269,16,p.q[i]))+txt(855,284,'Çok',18,p.dim);
  calendar+=box(922,88,2,202,p.line,1);
  [[totalContribs,'Toplam katkı'],[run.length+' gün','Güncel seri'],[best.length+' gün','En uzun seri']].forEach(([v,k],i)=>{
    calendar+=group(txt(953,134+i*62,k,21,p.dim)+txt(1240,134+i*62,v,26,i===2?red:p.ink,'end'),i*210);
  });
  await card('streak',1280,324,calendar,`${totalContribs} katkı. Güncel seri ${run.length} gün. En uzun seri ${best.length} gün (${spanTR(best)}).`);
  await card('projects',1280,86,heading('projeler','git remote -v'),'Projeler');
  for(const [i,project] of cfg.projects.entries()){
    const {title,description,tags,language,url}=project;
    let text=txt(37,64,title,30)+txt(592,64,'↗',36,red,'end');
    const lines=[''];
    for(const word of description.split(' ')) {
      const next=(lines.at(-1)+' '+word).trim();
      if(next.length>38) lines.push(word); else lines[lines.length-1]=next;
    }
    if(lines.length>3) throw Error('Project description too long');
    text+=lines.map((line,j)=>txt(37,115+j*34,line,24,p.dim)).join('');
    text+=sq(37,233,17,colors[language]||red,8)+txt(67,249,language,22);
    let end=594;
    for(const tag of tags.toReversed()) {
      const w=tag.length*12+28;
      text+=box(end-w,221,w,38,p.tile,7)+txt(end-w/2,247,tag,20,p.dim,'middle');
      end-=w+12;
    }
    await card('project-'+(i+1),630,292,group(text,i*140),title+'. '+description,url);
  }
  for(const [i,[label,key,url]] of cfg.links.entries()){
    const x=(295-label.length*15-57)/2;
    await card('link-'+(i+1),295,102,group(icon(key,x,32,38,red)+txt(x+56,60,label,25),i*140,'flip'),label,url);
  }
  const progress=list(26,i=>sq(403+18*i,46,14,p.q[0])+group(sq(403+18*i,46,14,p.q[i<12?2:i<20?3:4]),i*76,'pop'));
  await card('footer',1280,106,txt(37,61,'$ git push origin main',24)+progress+group(txt(1242,61,'Everything up-to-date',24,red,'end'),1970),'git push origin main · Everything up-to-date');
}

function linked(c,inner) {
  if (c.url && !/^(https:\/\/|mailto:)/.test(c.url)) throw Error('Check link');
  return c.url ? `<a href="${esc(c.url)}">${inner}</a>` : inner;
}
const percent=c=>c.w===1280?100:c.w===630?49:23;
function row(c) {
  const file=`profile/cards/${c.id}`;
  const version=c.id==='about'?'?v='+hash(JSON.stringify(cfg.about)):'';
  return linked(c,`<picture><source media="(prefers-color-scheme: dark)" srcset="${file}-dark.svg${version}"><img src="${file}-light.svg${version}" width="${percent(c)}%" alt="${esc(c.alt)}"></picture>`);
}
const rows=[];
for(const item of board){
  const prev=rows.at(-1);
  if(prev?.[0].w===item.w && prev.length < Math.floor(100/percent(item))) prev.push(item);
  else rows.push([item]);
}
const md=rows.map(r=>'<p align="center">\n  '+r.map(row).join('\n  ')+'\n</p>').join('\n\n');
fs.writeFileSync('README.md',md+'\n');
const html=['dark','light'].map(mode=>`<section class="${mode}"><main>${rows.map(r=>'<div>'+r.map(c=>linked(c,`<img width="${percent(c)}%" src="cards/${c.id}-${mode}.svg" alt="${esc(c.alt)}">`)).join(' ')+'</div>').join('')}</main></section>`).join('');
fs.writeFileSync('profile/preview.html',`<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${cfg.fullName} | GitHub</title><style>body{margin:0;font:16px system-ui}section{padding:20px 1%}.dark{background:#0d1117}main{max-width:870px;margin:auto}div{text-align:center;margin:0 0 12px}img{vertical-align:middle}a{text-decoration:none}</style>${html}</html>`);
console.log('Rendered',board.length*2,'cards.');
