// Builds songs.json: real songs whose every beat and count 1 were marked by people (the Harmonix Set, MIT licence),
// moved to the clock of a YouTube video of each song. Usage: node build/songs.mjs <folder of github.com/urinieto/harmonixset>
import fs from 'fs';import {plan,formOf} from '../choreo.js';
const D=process.argv[2]+'/dataset/',OUT=new URL('../songs.json',import.meta.url).pathname,LOG=process.env.LOG;
const PICK='0001 0012 0022 0023 0035 0043 0062 0072 0082 0085 0086 0094 0095 0105 0115 0131 0135 0139 0152 0153 0166 0189 0197 0214 0219 0227 0234 0238 0245 0257 0259 0264 0266 0273 0279 0284 0304 0305 0307 0308 0325 0326 0333 0344 0352 0369 0383 0384 0393 0398 0426 0427 0434 0440 0446 0465 0472 0479 0485 0489 0514 0519 0523 0533 0544 0573 0654 0717 0762 0803 0832 0846 0847 0865 0979 0994'.split(' ').filter(x=>x.length===4);
const files=fs.readdirSync(D+'youtube_edits').map(f=>f.replace('.json',''));
const meta={};for(const l of fs.readFileSync(D+'metadata.csv','utf8').split('\n').slice(1)){const c=(l.match(/("([^"]|"")*"|[^,]*)(,|$)/g)||[]).map(x=>x.replace(/,$/,'').replace(/^"|"$/g,'').replace(/""/g,'"'));if(c[0])meta[c[0]]={title:c[1],artist:c[2],bpm:+c[5]}}
// i intro, v verse, p before the chorus, c chorus, o after the chorus, b bridge, n instrumental, e outro, s silence, x end
const letter=n=>/^(end)$/.test(n)?'x':/silence/.test(n)?'s':/intro/.test(n)?'i':/pre-?chorus|build/.test(n)?'p':/post-?chorus/.test(n)?'o':/inst|solo|gtr|break/.test(n)?'n':/chorus|hook|refrain/.test(n)?'c':/verse/.test(n)?'v':/outro/.test(n)?'e':'b';
const out=[],bad=[];
for(const id of PICK){const f=files.find(x=>x.startsWith(id+'_')),m=meta[f],e=JSON.parse(fs.readFileSync(D+`youtube_edits/${f}.json`));
  const beats=fs.readFileSync(D+`beats_and_downbeats/${f}.txt`,'utf8').trim().split('\n').map(l=>l.split('\t').map(Number));
  const seg=fs.readFileSync(D+`segments/${f}.txt`,'utf8').trim().split('\n').map(l=>{const[t,...n]=l.split(' ');return{t:+t,n:n.join(' ')}});
  const no=why=>bad.push(`${id} ${m.title}: ${why}`);
  // beats in video time, kept inside each block; "pos" is the place in the bar
  let v=[];for(const b of e.blocks)for(const[t,pos]of beats)if(t>=b.orig_start-.005&&t<b.orig_end-.02)v.push({t:b.yt_start+(t-b.orig_start)*b.rate,pos,o:t});
  v.sort((a,b)=>a.t-b.t);v=v.filter((x,i)=>!i||x.t-v[i-1].t>.15);
  const gaps=v.slice(1).map((x,i)=>x.t-v[i].t),P=[...gaps].sort((a,b)=>a-b)[gaps.length>>1];
  // number the beats; a part of the video without marks must hold a whole number of beats and keep the place in the bar
  // (a short or long bar is stretched over 4 counts, so that count 1 stays right after it)
  let k=0,worst=0,odd=0,fill=0;v[0].k=0;for(let i=1;i<v.length;i++){const g=(v[i].t-v[i-1].t)/P,n=Math.max(1,Math.round(g));if(n>1){fill+=v[i].t-v[i-1].t;worst=Math.max(worst,Math.abs(g-n))}
    let x=((v[i].pos-v[i-1].pos-n)%4+4)%4;if(x===3)x=-1;k+=n+x;v[i].k=k;if(x){let j=i-1;while(j>0&&v[j].pos!==1)j--;if(k-v[j].k<2)k=v[i].k+=4;if(v[i].t>v[0].t+12)odd++;for(let q=j+1;q<i;q++)v[q].k=v[j].k+(v[q].t-v[j].t)*(k-v[j].k)/(v[i].t-v[j].t)}}
  if(odd>3){no(odd+' odd bars');continue}if(worst>.2){no('a gap is not whole beats '+worst.toFixed(2));continue}
  // which of every two bars starts an 8: the one where most parts of the song start
  const at=t=>{let b=null;for(const x of v)if(Math.abs(x.o-t)<.12)b=x;return b},starts=seg.filter(s=>s.n!=='end').map(s=>({n:s.n,b:at(s.t)})).filter(s=>s.b&&s.b.pos===1);
  const one=v.find(x=>x.pos===1).k%4,vote=[0,0];for(const s of starts)vote[((s.b.k-one)/4)%2]++;const base=one+(vote[1]>vote[0]?4:0),sure=Math.max(...vote)/(vote[0]+vote[1]);
  for(const x of v)x.k-=base;while(v[0].k<-7)for(const x of v)x.k+=8;
  // keep only the points needed to stay within 8 ms
  const keep=[0];const fit=(a,b)=>{let w=0,wi=-1;for(let i=a+1;i<b;i++){const q=v[a].t+(v[b].t-v[a].t)*(v[i].k-v[a].k)/(v[b].k-v[a].k),d=Math.abs(q-v[i].t);if(d>w){w=d;wi=i}}if(w>.008){fit(a,wi);fit(wi,b)}else keep.push(b)};fit(0,v.length-1);
  const good=starts.filter(s=>s.b.k%8===0&&s.b.k>=8&&s.b.k<=120),first=good.find(s=>/chorus|hook|refrain/i.test(s.n))||good.find(s=>!/intro|silence/i.test(s.n));
  // the parts of the song (verse, chorus...) as [beat it starts on, letter], always on count 1 of a bar. Every beat of the video is looked up
  // in the marked recording, so parts that the video repeats or skips come out right. A long stretch without marks is "b"
  const part=o=>{let j=0;while(j<seg.length-1&&seg[j+1].t<=o+.12)j++;return j},downs=v.filter(x=>x.pos===1),down=k=>downs.reduce((a,x)=>Math.abs(x.k-k)<Math.abs(a-k)?x.k:a,downs[0].k);
  let p=[],last=null;v.forEach((x,i)=>{if(i&&x.k-v[i-1].k>20){p.push([down(v[i-1].k+1),'b']);last=null}const j=part(x.o);if(j!==last){last=j;p.push([down(x.k),letter(seg[j].n)])}});
  const end=down(v.at(-1).k+1);p=p.filter((x,i)=>x[1]!=='x'&&x[0]<(p[i+1]?.[0]??end));while(p[0]?.[1]==='s')p.shift();p.push([end,'x']);
  const s={v:e.video_id,t:m.title.replace(/ \((edited|clean edit|radio edit|MUSIC CLIP|single version|Promo Only clean edit|pop edit)\)/i,''),a:m.artist,b:+(60/P).toFixed(2),d:Math.round(e.yt_duration),g:first?first.b.k:8,p,m:keep.map(i=>[+v[i].t.toFixed(3),+v[i].k.toFixed(3)])};out.push(s);
  if(LOG)console.log(id,s.t,'-',s.a,'| bpm',s.b,'meta',m.bpm,'| points',s.m.length,'| odd',odd,'| sure',sure.toFixed(2),'| unmarked',fill.toFixed(0)+'s','worst',worst.toFixed(2),'| go',s.g,first?.n,'| starts',v[0].t.toFixed(1),'of',s.d)}
out.sort((a,b)=>a.t.localeCompare(b.t));
// Israeli songs: nobody has marked their beats, so they come without a map and the phone listens to them once
out.unshift(...JSON.parse(fs.readFileSync(new URL('./israeli.json',import.meta.url))).map(s=>({...s,il:1})));
// every ready song gets a dance that is really its own: if it shares a chorus with another song, or too many moves, another one is made ("y")
const moves=JSON.parse(fs.readFileSync(new URL('../moves.json',import.meta.url))),old=[];for(const s of out){if(!s.p)continue;const form=formOf(s);let best=null;
  for(let y=0;y<60;y++){const u=plan({seed:`yt:${s.v}`+(y?'.'+y:''),bpm:s.b,form,moves}).units,all=new Set(u.flatMap(x=>x.eights.map(e=>e.id+'.'+e.s))),hook=new Set((u.find(x=>x.c==='c')||u[0]).eights.map(e=>e.id+'.'+e.s));
    const same=(a,b)=>[...a].filter(x=>b.has(x)).length/Math.min(a.size,b.size),w=Math.max(0,...old.map(o=>Math.max(same(all,o.all),same(hook,o.hook)>.5?1:0)));if(!best||w<best.w)best={w,y,all,hook};if(w<=.45)break}
  old.push(best);if(best.y)s.y=best.y}
fs.writeFileSync(OUT,'[\n'+out.map(s=>JSON.stringify(s)).join(',\n')+'\n]\n');console.log(out.length,'songs',(fs.statSync(OUT).size/1024).toFixed(0)+'KB; left out:\n'+bad.join('\n'));
