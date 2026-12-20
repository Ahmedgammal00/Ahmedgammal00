import {writeFile} from 'node:fs/promises';

async function refresh() {
  const owner='Ahmedgammal00';
  async function read(url){
    const r=await fetch(url,{headers:{'User-Agent':'Public-profile','Accept-Language':'en-US'},signal:AbortSignal.timeout(30000)});
    if(!r.ok) throw Error(`${url}: ${r.status}`);
    return r;
  }
  // Anonymous requests keep private repository information out of the artwork.
  const [html,account]=await Promise.all([
    read(`https://github.com/users/${owner}/contributions`).then(r=>r.text()),
    read(`https://api.github.com/users/${owner}`).then(r=>r.json())
  ]);
  if(account.login!==owner||!Number.isInteger(account.public_repos))throw Error('Incomplete public profile');
  const attr=(tag,key)=>tag.match(new RegExp(`\\b${key}="([^"]+)"`))?.[1];
  const values=new Map(), days=[];
  for(const [,tag,body] of html.matchAll(/<tool-tip\b([^>]+)>([^<]*)<\/tool-tip>/g)){
    const key=attr(tag,'for'), n=body.trim().match(/^(No|[\d,]+) contributions?\b/);
    if(key&&n)values.set(key,n[1]==='No'?0:Number(n[1].replaceAll(',','')));
  }
  for(const [tag] of html.matchAll(/<td\b[^>]*data-date="[^"]+"[^>]*>/g)){
    const date=attr(tag,'data-date'), n=values.get(attr(tag,'id')), level=Number(attr(tag,'data-level'));
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isInteger(n)||![0,1,2,3,4].includes(level))throw Error('Unexpected day data');
    days.push({date,n,level});
  }
  days.sort((a,b)=>a.date.localeCompare(b.date));
  if(days.length<360||days.length>371||days.some((d,i)=>i&&Date.parse(d.date)-Date.parse(days[i-1].date)!==86400000))throw Error('Unexpected calendar; retain the previous graphic');
  let best=0,current=0,total=0;
  for(const d of days){total+=d.n;current=d.n?current+1:0;best=Math.max(best,current)}
  const stats=[['Contributions',total],['Public repos',account.public_repos],['Current streak',`${current}d`],['Best streak',`${best}d`]];
  const date=(val,short=false)=>new Date(val).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',...short?{}:{day:'numeric',year:'numeric'}});
  const pad=new Date(days[0].date).getUTCDay(),cols=Math.ceil((days.length+pad)/7);
  const x=c=>54+c*21,y=r=>166+r*21,colors=['#212c35','#546c39','#81a539','#a4d933','#d5ff54'];
  let tiles='',months='',last=-6;
  const rows=Array.from({length:cols},()=>[]);
  for(const [i,d] of days.entries()){
    const col=Math.floor((i+pad)/7),r=(i+pad)%7;
    if(d.n)rows[col].push(r);
    if(d.date.endsWith('-01')&&col-last>=4&&col<cols-1){
      months+=`<text x="${x(col)-8}" y="317">${date(d.date,true)}</text>`;
      last=col;
    }
    tiles+=`<rect x="${x(col)-8}" y="${y(r)-8}" width="16" height="16" rx="4" fill="${colors[d.level]}"/>`;
  }
  // Follow the actual active days and weave gently through empty weeks.
  let route=`M26 ${y(3)}`,row=3;
  for(let col=0;col<cols;col++){
    const visit=rows[col].length?rows[col]:[Math.round(3+2*Math.sin(col*.61))];
    if(row>3)visit.reverse();
    route+=`H${x(col)}`;
    for(const point of visit){if(row!==point)route+=`V${y(point)}`;row=point}
  }
  route+=`H${x(cols-1)+24}`;
  const metrics=stats.map(([label,n],i)=>`<g transform="translate(${50+i*286} 0)">
    ${i?'<path d="M-36 64v58" stroke="#2b343d" stroke-width="2"/>':''}
    <text y="119" class="number">${n}</text><text y="76" class="metric">${label}</text></g>`).join('\n');
  const snake=Array.from({length:9},(_,i)=>`<path class="snake" pathLength="1000" d="${route}" stroke="${i===8?'#fff':'#b6f644'}" style="animation-delay:${-(i*.255+2).toFixed(3)}s;stroke-opacity:${(0.33+i*.08).toFixed(2)}"/>`).join('\n');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="344" viewBox="0 0 1200 344" role="img" aria-labelledby="stats">
  <title id="stats">${stats.map(([k,v])=>k+' '+v).join(', ')}. Through ${days.at(-1).date}.</title>
  <style>
    text{font-family:Arial,Helvetica,sans-serif;fill:#f3f6fb}
    .head{font:bold 18px monospace;letter-spacing:2px;fill:#c0f94e}
    .note,.months text{fill:#a8b8c2;font-size:17px}
    .number{font-size:40px;font-weight:700}
    .metric{font-size:20px;fill:#bdcbd6}
    .snake{stroke-dasharray:6 994;animation:move 17s infinite linear;stroke-linecap:round}
    @keyframes move{0%{stroke-dashoffset:88;opacity:0}6%,93%{opacity:1}100%{stroke-dashoffset:-1000;opacity:0}}
    @media(prefers-reduced-motion:reduce){.snake{display:none}}
  </style>
  <rect width="1200" height="344" rx="22" fill="#0d1218"/>
  <text x="50" y="35" class="head">GITHUB ACTIVITY</text>
  <text x="1150" y="35" class="note" text-anchor="end">${date(days[0].date)} – ${date(days.at(-1).date)}</text>
  ${metrics}
  <g>${tiles}</g>
  <g class="months">${months}</g>
  <g stroke-width="14" fill="none">${snake}</g>
</svg>\n`;
  await writeFile(new URL('../assets/activity.svg',import.meta.url),svg.replace(/^ +$/gm,''),'utf8');
  console.log(owner,days.at(-1).date,JSON.stringify(stats));
}

await refresh();
