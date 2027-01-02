import * as THREE from './three.module.min.js';
import {Dancer,LOOKS,LEFT,RIGHT,loadDance,getJSON,poseAt,where,link} from './dancer.js?v=7';
import {plan,formOf,PART} from './choreo.js?v=7';
const VER=7;
const $=i=>document.getElementById(i),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const IN_CLAUDE=!!window.claude||/claude/.test(location.hostname);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
// e = how much the body moves, measured from the recording
const DANCES=[['mh04','סערה','היפ-הופ',5],['mh11','אספלט','היפ-הופ',3],['mh18','בום','היפ-הופ',5],['lh05','שדרה','היפ-הופ L.A.',3],['lh12','שקיעה','היפ-הופ L.A.',3],['lh19','גלישה','היפ-הופ L.A.',3],['kr10','געש','קראמפ',4],['kr03','רעם','קראמפ',4],['lo03','פאנקי','לוקינג',3],['lo10','נעילה','לוקינג',3],['lo17','קפיץ','לוקינג',4],['po02','רובוט','פופינג',1],['po09','גל','פופינג',1],['po16','מגנט','פופינג',2],['ho06','דופק','האוס',4],['ho20','טורבו','האוס',5]].map(([id,n,s,e])=>({id,n,s,e}));
const BEAT={id:'beat',type:'beat',title:'הביט של האפליקציה'};
const STEPS=['לאט','מהר יותר','בקצב','מחברים'],RATE=[.5,.75,1,1];
const CUE={turn:'סיבוב',half:'חצי סיבוב',jump:'קפיצה',low:'יורדים למטה',up:'ידיים למעלה',kickL:'רגל שמאל למעלה',kickR:'רגל ימין למעלה'};
// ---- what is remembered on this phone
const db=(()=>{let d={};try{d=JSON.parse(localStorage.getItem('h5678')||'{}')}catch{}return Object.assign({songs:[],stars:{},look:0,back:true,dance:'song',song:'beat',ver:{}},d)})();
if(!db.full){db.full=1;db.dance='song'}
// the beat of every song this phone ever listened to. it stays also when the song is taken off the list
const keepBeats=()=>{const B=db.beats??={};for(const s of db.songs){if(s.type==='file')continue;const b=s.map?(s.off||s.sh?{off:s.off,sh:s.sh}:null):s.bpm?{bpm:s.bpm,t0:s.t0,...(s.ch?{ch:s.ch}:{}),...(s.dur?{dur:s.dur}:{}),n:s.title}:null;if(b)B[s.id]=b}};
const recall=s=>{const b=db.beats?.[s.id];if(b&&(s.map?!s.off&&!s.sh:!s.bpm)){const{n,...v}=b;Object.assign(s,v)}return s};
const save=()=>{keepBeats();try{localStorage.setItem('h5678',JSON.stringify({...db,songs:db.songs.filter(s=>s.type!=='file')}))}catch{}};
db.songs=db.songs.filter(s=>s.type!=='file');save();navigator.storage?.persist?.().catch?.(()=>{});
// what went wrong on this phone, newest first. it stays on the phone, and can be seen at the bottom of the first screen
const note=w=>{const d=new Date(),L=db.log??=[];if(L[0]?.w===w&&d-L[0].t<5000)return;L.unshift({t:+d,v:VER,w:String(w).slice(0,140)});L.length=Math.min(L.length,12);save()};
addEventListener('error',e=>note('JS '+e.message));addEventListener('unhandledrejection',e=>note('JS '+(e.reason?.message||e.reason)));
const song=()=>db.song==='beat'?BEAT:db.songs.find(s=>s.id===db.song)||BEAT;
// ready songs: every beat was marked by people, as [second in the video, number of the beat]
let LIB=[];const libReady=getJSON('./songs.json?v=7').then(x=>LIB=x).catch(()=>LIB);let movesP;const loadMoves=()=>movesP??=getJSON('./moves.json?v=7').catch(e=>{movesP=null;throw e});
const libSong=x=>db.songs.find(s=>s.vid===x.v)||(x.il?{id:'yt:'+x.v,type:'yt',vid:x.v,title:x.t,artist:x.a}:{id:'yt:'+x.v,type:'yt',vid:x.v,title:x.t,artist:x.a,bpm:x.b,map:x.m,go:x.g,off:0,sh:0});
const lerpMap=(m,x,i,o,k)=>{let a=0;while(a<m.length-2&&m[a+1][i]<=x)a++;const p=m[a],q=m[a+1];if(x<p[i])return p[o]+(x-p[i])*k;if(x>q[i])return q[o]+(x-q[i])*k;return p[o]+(x-p[i])*(q[o]-p[o])/(q[i]-p[i])};
const beatAt=(s,t)=>s.map?lerpMap(s.map,t-s.off,0,1,s.bpm/60)+s.sh:(t-s.t0)*s.bpm/60;
const secAt=(s,b)=>s.map?lerpMap(s.map,b-s.sh,1,0,60/s.bpm)+s.off:s.t0+b*60/s.bpm;
// where the song starts playing: a little before the part that is danced now
const startAt=()=>{const s=song(),R=S.R;if(!s.bpm||s.type==='ext'||s.type==='beat'||(R?.short&&!s.map))return 0;return Math.max(0,secAt(s,!R||R.short?(S.scr==='show'?0:s.go)-5:S.scr==='show'?R.from-5:partAt()-8))||0};
// ---- the dance: a full choreography built for the song (choreo.js), or one short dance of 8 eights that repeats
const BEAT_BPM=104,isShort=()=>db.dance!=='song';
const danceKey=()=>isShort()?db.dance:`song:${song().id}:${db.ver[song().id]||0}`;
const inLib=s=>s.vid&&LIB.find(x=>x.v===s.vid);
const chorusBeats=s=>(s.ch||[]).map(t=>Math.round((t-s.t0)*s.bpm/60/4)*4);
const signature=()=>{const s=song();return danceKey()+(isShort()?'':`|${s.bpm?.toFixed(1)}|${s.dur}|${s.ch}`)};
async function makeDance(){if(isShort()){const d=await loadDance(db.dance),parts=[0,1,2,3,4,5,6,7].map(i=>({d,s:i*8,n:8,at:i*8,i}));return{short:1,parts,from:0,total:64,units:[{k:'all',name:'',parts,at:0,times:1}]}}
  const[moves]=await Promise.all([loadMoves(),libReady]),s=song(),L=inLib(s),bpm=s.type==='beat'?BEAT_BPM:s.bpm||110,sec=s.type==='beat'?115:L?.d||s.dur||200;
  const form=formOf(L?.p?{p:L.p}:{total:(sec-(s.type==='yt'||s.type==='file'?s.t0||0:0))*bpm/60-4,marks:s.type!=='ext'&&s.bpm?chorusBeats(s):[]}),P=plan({seed:s.id+(L?.y?'.'+L.y:''),ver:db.ver[s.id]||0,bpm:L?.p?L.b:Math.round(bpm/4)*4,form,moves});
  const rec={};await Promise.all(P.ids.map(async id=>rec[id]=await loadDance(id)));const parts=link(P.parts.map(p=>({...p,d:rec[p.id]})));
  // what is learned: every part once, the chorus first
  const units=P.units.map(u=>({...u,parts:parts.filter(p=>p.x===u.x&&!p.again)})).map(u=>({...u,at:u.parts[0].at}));units.sort((a,b)=>(b.c==='c')-(a.c==='c')||a.at-b.at);return{...P,parts,units}}
const danceInfo=()=>isShort()?DANCES.find(d=>d.id===db.dance):{n:'כוריאוגרפיה',s:song().type==='beat'?'לביט של האפליקציה':`לשיר ${song().title||'שלך'}`};
// unit -1 is the whole song in one go, from the part that was chosen (S.from) to the end
let allC;const all=()=>{if(allC?.R!==S.R||allC.f!==S.from){const q=S.R.parts.filter(p=>p.x>=S.from),parts=q.length?q:S.R.parts;allC={R:S.R,f:S.from,k:'*',name:'כל השיר',parts,at:parts[0].at,times:1}}return allC};
const unit=()=>S.unit<0?all():S.R.units[S.unit]||S.R.units[0],whole=()=>S.scr==='learn'&&S.unit<0&&!S.R?.short,joined=()=>S.unit<0||S.step===3;
const partAt=()=>{const u=unit();return joined()?u.at:(u.parts[S.eight]||u.parts[0]).at};

// ---- sound: a drum loop made in the browser
// on a phone the sound can freeze after a call, a locked screen or another app: it says "running" but its clock stands still.
// so after every break, and whenever the clock stops, a new one is made
let ac,acOld=false;const audio=()=>{if(!ac||acOld||ac.state==='closed'){const o=ac;ac=new (window.AudioContext||window.webkitAudioContext)();acOld=false;try{o?.close()?.catch?.(()=>{})}catch{}}if(ac.state!=='running')ac.resume()?.catch?.(()=>{});return ac};
class Drums{
  start(bpm,from,again){const a=audio();this.stop();this.c=a;this.again=again;this.cl=-1;this.cn=performance.now();this.nb=null;this.out=a.createGain();this.out.gain.value=.8;this.out.connect(a.destination);this.bpm=bpm;this.t0=a.currentTime+.12-from*60/bpm;this.i=Math.ceil(from*4);this.playing=true;this.tm=setInterval(()=>this.fill(),40);this.fill()}
  stop(){clearInterval(this.tm);this.playing=false;if(this.out){const o=this.out;try{o.gain.setTargetAtTime(0,this.c.currentTime,.02)}catch{}setTimeout(()=>o.disconnect(),200);this.out=null}}
  beat(){const c=this.c;return(c.currentTime-(c.outputLatency||c.baseLatency||0)-this.t0)*this.bpm/60}
  frozen(){const b=this.beat();note('sound clock froze, '+this.c.state+(this.again?', twice':''));acOld=true;if(!this.again)return this.start(this.bpm,b,1);stop();say('הצליל נעצר. נוגעים שוב בכפתור הוורוד',8)}
  fill(){const q=60/this.bpm/4,ac=this.c,w=performance.now();if(ac.currentTime!==this.cl){this.cl=ac.currentTime;this.cn=w}else if(w-this.cn>1200)return this.frozen();for(;this.t0+this.i*q<ac.currentTime+.2;this.i++){const t=this.t0+this.i*q,n=((this.i%32)+32)%32,s=n%16;if(t<ac.currentTime-.02)continue;
      if(this.i<0){if(n%4===0)this.hit(t,1800,.05,.5,'square');continue}
      if([0,6,10].includes(s)||n===30)this.kick(t);if(s===4||s===12)this.noise(t,1400,.16,.55);if(s%2===0)this.noise(t,8000,s%4===2?.07:.03,.22);if(n===0)this.hit(t,1320,.25,.2,'triangle');
      const b={0:55,3:55,6:65.4,10:49,14:55}[s];if(b)this.hit(t,b,.22,.42,'sine',1)}}
  hit(t,f,d,g,type){const ac=this.c,o=ac.createOscillator(),v=ac.createGain();o.type=type;o.frequency.value=f;v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(v).connect(this.out);o.start(t);o.stop(t+d+.02)}
  kick(t){const ac=this.c,o=ac.createOscillator(),v=ac.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(42,t+.1);v.gain.setValueAtTime(1,t);v.gain.exponentialRampToValueAtTime(.001,t+.28);o.connect(v).connect(this.out);o.start(t);o.stop(t+.3)}
  noise(t,f,d,g){const ac=this.c;if(!this.nb){this.nb=ac.createBuffer(1,ac.sampleRate*.3,ac.sampleRate);const x=this.nb.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1}const s=ac.createBufferSource(),h=ac.createBiquadFilter(),v=ac.createGain();s.buffer=this.nb;h.type='highpass';h.frequency.value=f;v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(h).connect(v).connect(this.out);s.start(t);s.stop(t+d+.02)}
}
const drums=new Drums();

// ---- songs: one smooth clock for YouTube and for files
class Media{ // players report their time a little late and in steps, so the least late report of the last seconds wins
  constructor(){this.o=0;this.w=[];this.t=0;this.raw=-1;this.rn=0;this.jump=true}
  sync(){this.w=[];this.raw=-1;this.jump=true}
  place(at){const t=at??(S.scr==='find'?0:startAt());if(at==null?this.read()<t-1:Math.abs(this.read()-t)>.4)this.seek(t)}
  time(){const n=performance.now()/1000,r=this.read();if(!this.isPlaying()){this.w=[];this.raw=-1;return this.t=r}
    if(r===this.raw&&n-this.rn>1.5){this.w=[];return this.t=r} // it says "playing" but does not move: an advert, or stuck
    if(r!==this.raw){this.raw=r;this.rn=n;const o=r-n;if(this.w.length&&Math.abs(o-this.o)>.35){this.w=[];this.jump=true}this.w=this.w.filter(x=>n-x.n<4);this.w.push({n,o});const best=Math.max(...this.w.map(x=>x.o));this.o=this.w.length<2?best:this.o+(best-this.o)*.5}
    return this.t=n+this.o}
}
class FileSong extends Media{constructor(s){super();this.a=new Audio(s.url);this.a.preload='auto';for(const e of['playing','seeked'])this.a.addEventListener(e,()=>this.sync())}get paused(){return this.a.paused&&!this.a.ended}read(){return this.a.currentTime}isPlaying(){return!this.a.paused&&!this.a.ended}get ended(){return this.a.ended}play(at){this.place(at);return this.a.play()}pause(){this.a.pause()}seek(t){this.a.currentTime=t}destroy(){this.a.pause()}}
// a song that plays on another device: only its beat is known here, from taps
class ExtSong extends Media{constructor(){super();this.on=false;this.synced=false}read(){return performance.now()/1000}isPlaying(){return this.on}get paused(){return!this.on}get ended(){return false}play(){this.on=true;this.sync()}pause(){this.on=false}seek(){}destroy(){}}
let ytReady;const loadYT=()=>ytReady??=new Promise((ok,no)=>{if(window.YT?.Player)return ok();window.onYouTubeIframeAPIReady=()=>ok();const s=el('script');s.src='https://www.youtube.com/iframe_api';s.onerror=()=>no(Error('net'));document.head.append(s);setTimeout(()=>no(Error('net')),12000)}).catch(e=>{ytReady=null;throw e});
class YtSong extends Media{
  constructor(s){super();this.s=s;this.state=-1;this.begun=false;this.cue=S.scr==='find'?0:startAt();const box=el('div');$('video').replaceChildren(box);this.ready=loadYT().then(()=>new Promise(ok=>{this.y=new YT.Player(box,{width:'100%',height:'100%',videoId:s.vid,playerVars:{playsinline:1,rel:0,start:Math.floor(this.cue),origin:location.origin,widget_referrer:location.href},events:{
      onReady:()=>{this.ok=true;if(this.late!=null)this.lead(this.late);const t=this.y.getVideoData?.().title;if(t&&!s.title){s.title=t;save()}ok()},onStateChange:e=>{this.state=e.data;if(e.data===1)this.begun=true;this.sync();const d=this.y.getDuration?.();if(!s.dur&&d>30){s.dur=Math.round(d);save()}},
      onError:e=>blocked(s,e.data)}})})).catch(()=>say('יוטיוב לא נטען. בודקים את האינטרנט ומנסים שוב',9))}
  read(){return this.ok?this.y.getCurrentTime()||0:0}isPlaying(){return this.state===1}get paused(){return this.state===2}get ended(){return this.state===0}
  // before the first play a phone may ignore "jump to this second", so the place is given together with the video
  lead(t){if(this.begun||Math.abs(t-this.cue)<.6)return;if(!this.ok){this.late=t;return}this.late=null;this.cue=t;this.y.cueVideoById({videoId:this.s.vid,startSeconds:t})}
  // and when it plays, the app looks where the video really is, and sends it again to the right place if it is not there
  check(){const a=this.aim,n=performance.now()/1000;if(!a||!this.isPlaying()||!S.want)return;a.p??=n;const e=n-a.p,r=this.read();if(e<.6)return;if(r>a.t-2&&r<a.t+2.5+e){if(e>1.5)this.aim=null;return}if(a.k>=4){note(`video at ${Math.round(r)} and not at ${Math.round(a.t)}`);this.aim=null;return}this.aim={t:a.t,k:(a.k||0)+1};this.y.seekTo(a.t,true)}
  play(at){this.on=true;this.ready.then(()=>{if(!this.ok||!this.on)return;if(this.begun)this.place(at);else{const t=at??(S.scr==='find'?0:startAt());this.lead(t);this.aim={t}}this.y.playVideo();setTimeout(()=>{if(S.want&&this.state!==1&&this.state!==3)say('לוחצים על הנגן של יוטיוב כדי להתחיל',6)},1800)})}
  pause(){this.on=false;if(this.ok)this.y.pauseVideo()}seek(t){if(this.ok){this.aim={t};this.y.seekTo(t,true)}}destroy(){this.on=false;try{this.y?.destroy()}catch{}$('video').replaceChildren()}}
let media=null,mediaId=null;
function needMedia(){const s=song();if(s.type==='beat'){dropMedia();return null}if(mediaId!==s.id){dropMedia();media=s.type==='yt'?new YtSong(s):s.type==='ext'?new ExtSong():new FileSong(s);mediaId=s.id}return media}
function dropMedia(){media?.destroy();media=null;mediaId=null}

// ---- finding the beat in a music file
async function findBeat(buf){const b=await audio().decodeAudioData(buf),e=new Env(b.sampleRate);e.add(b.getChannelData(0));return{...beatOf(e),dur:Math.round(b.duration)}}
class Env{constructor(sr){this.sr=sr;this.hop=Math.round(sr/100);this.fps=sr/this.hop;this.k=1-Math.exp(-2*Math.PI*150/sr);this.y=this.a=this.c=this.i=0;this.lo=[];this.hi=[]}
  add(x){for(let i=0;i<x.length;i++){this.y+=this.k*(x[i]-this.y);const h=x[i]-this.y;this.a+=this.y*this.y;this.c+=h*h;if(++this.i===this.hop){this.lo.push(this.a/this.hop);this.hi.push(this.c/this.hop);this.a=this.c=this.i=0}}}}
function beatOf(env,near){const fps=env.fps,n=env.lo.length,lg=p=>{let m=0;for(const v of p)m+=v/n;const z=Math.min(1e-5,m*.02)+1e-12;return Float32Array.from(p,v=>Math.log(z+v))},lo=lg(env.lo),hi=lg(env.hi);
  const on=new Float32Array(n),ol=new Float32Array(n);for(let f=2;f<n;f++){ol[f]=Math.max(0,lo[f]-lo[f-2]);on[f]=ol[f]+Math.max(0,hi[f]-hi[f-2])*.7}let m=0;for(const v of on)m+=v/n;for(let f=0;f<n;f++)on[f]=Math.min(4,Math.max(0,on[f]-m));
  const score=(bpm,ret)=>{const p=fps*60/bpm,B=24,h=new Float32Array(B);for(let f=0;f<n;f++)if(on[f])h[Math.floor((f%p)/p*B)%B]+=on[f];let best=0,bi=0;for(let i=0;i<B;i++){const v=h[i]+.5*(h[(i+1)%B]+h[(i+B-1)%B]);if(v>best){best=v;bi=i}}if(!ret)return best*Math.exp(-.5*(Math.log2(bpm/108)/.55)**2);let all=0;for(const v of h)all+=v;share=best/all;
    const c=[h[(bi+B-1)%B],h[bi],h[(bi+1)%B]],o=(c[2]-c[0])/((c[0]+c[1]+c[2])||1);return((bi+.5+o)/B)*p/fps};
  let share=0,bb=100,bs=0;for(let v=near?near-.3:72;v<=(near?near+.3:150);v+=.05){const s=score(v);if(s>bs){bs=s;bb=v}}const c=bb;for(let v=c-.06;v<=c+.06;v+=.005){const s=score(v);if(s>bs){bs=s;bb=v}}if(Math.abs(bb-Math.round(bb))<.03)bb=Math.round(bb);
  let t0=score(bb,1);const P=60/bb,e=[0,0,0,0];for(let i=0;t0+i*P<n/fps-1;i++){const f=Math.round((t0+i*P)*fps);e[i%4]+=Math.max(ol[f]||0,ol[f+1]||0,ol[f-1]||0)}t0+=e.indexOf(Math.max(...e))*P;return{bpm:+bb.toFixed(3),t0,share}}
// ---- the phone listens to the song and finds the beat by itself. nothing is recorded or sent
class Ear{
  async start(m,near,tell){this.m=m;this.near=near;this.tell=tell;const a=audio();this.st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});if(this.off)return this.stop();
    this.src=a.createMediaStreamSource(this.st);this.sp=a.createScriptProcessor(2048,1,1);this.src.connect(this.sp);this.sp.connect(a.destination);this.lag=this.st.getAudioTracks()[0]?.getSettings?.().latency||0;this.reset();this.sp.onaudioprocess=e=>this.hear(e.inputBuffer.getChannelData(0));this.t1=performance.now();this.tm=setInterval(()=>this.think(),1000)}
  reset(){this.env=new Env(ac.sampleRate);this.got=0;this.late=Infinity;this.was=[];this.gap=null}
  hear(x){const now=performance.now()/1000;if(!this.m.isPlaying()){if(this.got)this.reset();return}const g=this.m.time()-now;if(this.gap!=null&&Math.abs(g-this.gap)>.3)this.reset();this.gap=g;this.env.add(x);this.got+=x.length;this.late=Math.min(this.late,now-this.got/ac.sampleRate)}
  think(){const s=this.got/ac.sampleRate,min=this.near?5:8,full=this.near?7:24;if(performance.now()-this.t1>65000){this.stop();return this.tell('fail')}if(s<min)return this.tell('wait',Math.max(1,Math.ceil(full-s)));
    const r=beatOf(this.env,this.near),t0=r.t0+this.late-this.lag+this.gap,P=60/r.bpm,far=(a,b)=>{const q=Math.abs(a-b)/P%1;return Math.min(q,1-q)};this.was.push({...r,t0});const w=this.was.slice(-3);
    const ok=r.share>.13&&w.length>=(this.near?2:3)&&w.every(v=>Math.abs(v.bpm-r.bpm)<1&&far(v.t0+Math.round(s/2/P)*60/v.bpm,t0+Math.round(s/2/P)*P)<.14);
    if(ok&&s>=full){this.stop();let bpm=r.bpm,z=t0;const R=this.near||Math.round(bpm);if(this.near||Math.abs(bpm-R)<.2){const k=Math.round(s/2/P);z+=k*P-k*60/R;bpm=R}return this.tell('found',0,{bpm,t0:z,share:r.share})}if(s>42){this.stop();return this.tell('fail')}this.tell('wait',Math.max(1,Math.ceil(full-s)))}
  stop(){this.off=true;if(this.st)acOld=true;clearInterval(this.tm);if(this.sp)this.sp.onaudioprocess=null;this.src?.disconnect();this.sp?.disconnect();this.st?.getTracks().forEach(t=>t.stop())}
}
let ear=null;const hush=()=>{ear?.stop();ear=null};const canHear=()=>!!navigator.mediaDevices?.getUserMedia;
// ---- finding the beat from taps; the first tap is count 1
export function fromTaps(tt){if(tt.length<4)return null;const g=tt.slice(1).map((t,i)=>t-tt[i]).sort((a,b)=>a-b),p=g[g.length>>1];let k=0;const ix=tt.map((t,i)=>i?k+=Math.max(1,Math.round((t-tt[i-1])/p)):0),n=tt.length,mi=ix.reduce((a,b)=>a+b)/n,mt=tt.reduce((a,b)=>a+b)/n;
  let u=0,v=0;ix.forEach((i,j)=>{u+=(i-mi)*(tt[j]-mt);v+=(i-mi)**2});let s=u/v,bpm=60/s;if(!(bpm>5&&bpm<2000))return null;const err=Math.sqrt(tt.reduce((a,t,j)=>a+(t-mt-s*(ix[j]-mi))**2,0)/Math.max(1,n-2)),se=err/Math.sqrt(v)/s*bpm;
  if(Math.abs(bpm-Math.round(bpm))<Math.max(.15,Math.min(.45,3*se)))bpm=Math.round(bpm);let t0=mt-mi*60/bpm;while(bpm>158)bpm/=2;while(bpm<66)bpm*=2;return{bpm,t0,err}}

// ---- stage
const stage=(()=>{let cv,r,lostAt=0,tries=0;
  const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(28,1,.1,60),hemi=new THREE.HemisphereLight('#ffffff','#d9a000',2.2),sun=new THREE.DirectionalLight('#ffffff',2.4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.03;Object.assign(sun.shadow.camera,{left:-1.8,right:1.8,top:2.2,bottom:-1.8,far:12});sc.add(hemi,sun,sun.target);
  const fl=new THREE.Mesh(new THREE.CircleGeometry(1.7,64),new THREE.MeshStandardMaterial({color:'#ffae00',roughness:1}));fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;const out=new THREE.Mesh(new THREE.CircleGeometry(9,48),new THREE.ShadowMaterial({opacity:.16}));out.rotation.x=-Math.PI/2;out.position.y=-.004;out.receiveShadow=true;
  const ring=new THREE.Mesh(new THREE.RingGeometry(.97,1,64),new THREE.MeshBasicMaterial({color:'#fffdf6',transparent:true}));ring.rotation.x=-Math.PI/2;ring.position.y=.004;sc.add(fl,out,ring);
  const glow=[['L',LEFT],['R',RIGHT]].map(([s,c])=>{const m=new THREE.Mesh(new THREE.RingGeometry(.1,.135,32),new THREE.MeshBasicMaterial({color:c,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;sc.add(m);return{s,m}});
  const beams=[[-1.5,LEFT],[1.5,RIGHT],[0,'#ffc629']].map(([x,c])=>{const g=new THREE.ConeGeometry(.75,4.2,40,12,true).translate(0,-2.1,0),y=g.attributes.position,v=[];for(let i=0;i<y.count;i++){const k=Math.pow(Math.max(0,1+y.getY(i)/4.2),1.3);v.push(k,k,k)}g.setAttribute('color',new THREE.Float32BufferAttribute(v,3));const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:c,vertexColors:true,transparent:true,opacity:.3,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));m.position.set(x,3.6,-1.1);m.visible=false;sc.add(m);return m});
  const N=140,cg=new THREE.BufferGeometry(),cp=new Float32Array(N*3),cc=new Float32Array(N*3),cols=[LEFT,RIGHT,'#ffc629','#ffffff'].map(c=>new THREE.Color(c));for(let i=0;i<N;i++)cols[i%4].toArray(cc,i*3);cg.setAttribute('position',new THREE.BufferAttribute(cp,3));cg.setAttribute('color',new THREE.BufferAttribute(cc,3));const conf=new THREE.Points(cg,new THREE.PointsMaterial({size:.06,vertexColors:true}));conf.visible=false;conf.frustumCulled=false;sc.add(conf);
  const dancer=new Dancer(LOOKS[db.look]||LOOKS[0]);sc.add(dancer.root);
  let yaw=0,drag=0,tx=0,tz=0,show=false,host=null,ct=0;const ro=new ResizeObserver(size);function size(){if(!host)return;const w=host.clientWidth,h=host.clientHeight;if(w&&h){r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}}
  let px=null;function make(){const old=cv,or=r;cv=el('canvas');r=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});r.setPixelRatio(Math.min(2,devicePixelRatio||1));r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;
    cv.addEventListener('pointerdown',e=>{px=e.clientX;cv.setPointerCapture(e.pointerId)});cv.addEventListener('pointermove',e=>{if(px!=null){drag-=(e.clientX-px)*.012;px=e.clientX}});for(const t of['pointerup','pointercancel'])cv.addEventListener(t,()=>px=null);cv.addEventListener('dblclick',()=>drag=0);
    if(old){sun.shadow.map?.dispose();sun.shadow.map=null;old.remove();try{or.dispose()}catch{}if(host)host.prepend(cv);size()}}
  make();
  // the phone may take the picture away to save memory, and not always gives it back: then a new one is made
  function alive(now){if(!r.getContext().isContextLost()){if(lostAt){lostAt=0;size()}else if(now-madeAt>20000)tries=0;return true}if(!lostAt){lostAt=now;note('picture lost');return false}if(now-lostAt<1200)return false;lostAt=0;madeAt=now;if(++tries>3){rescue('picture did not come back');return false}try{make()}catch(e){note('picture: '+e.message);lostAt=now}return false}let madeAt=0;
  return{dancer,mount(h){host=h;h.prepend(cv);ro.disconnect();ro.observe(h);size();drag=0},
    show(v){show=v;fl.material.color.set(v?'#3a2670':'#ffae00');out.visible=!v;hemi.intensity=v?1.1:2.2;hemi.groundColor.set(v?'#3a2670':'#d9a000');beams.forEach(b=>b.visible=v);conf.visible=false},
    party(){if(calm)return;ct=6;conf.visible=true;for(let i=0;i<N;i++){cp[i*3]=(Math.random()-.5)*3;cp[i*3+1]=2.2+Math.random()*2.5;cp[i*3+2]=(Math.random()-.5)*2}},
    alive,draw(pose,beat,dt,back,home){if(!alive(performance.now()))return;dancer.apply(pose,dt);const goal=(back?Math.PI:0);yaw+=(goal-yaw)*Math.min(1,dt*6);const a=yaw+drag+(show&&!calm?Math.sin(beat/16*Math.PI)*.22:0),f=Math.tan(cam.fov*Math.PI/360),d=Math.max(2.2/2/f,(home?1.75:1.95)/2/(f*cam.aspect));
      const x=dancer.flip.scale.x*pose.r.x,z=pose.r.z,k=Math.min(1,dt*3);tx+=(x-tx)*k;tz+=(z-tz)*k;const sx=home?Math.min(.4,.42*cam.aspect):0;cam.position.set(tx+sx+Math.sin(a)*d,1.25,tz+Math.cos(a)*d);cam.lookAt(tx+sx,.9,tz);
      sun.position.set(tx+1.4*Math.cos(a)+2.6*Math.sin(a),4.2,tz-1.4*Math.sin(a)+2.6*Math.cos(a));sun.target.position.set(tx,.5,tz);
      const ph=((beat%1)+1)%1;ring.scale.setScalar(calm?1.6:1.05+ph*.6);ring.material.opacity=calm?.5:(1-ph)*.9;
      glow.forEach(({s,m})=>{const p=dancer.foot(s),h=Math.max(0,p.y-.085);m.position.set(p.x,.008,p.z);m.material.opacity=Math.max(0,1-h/.05)});
      beams.forEach((b,i)=>{b.position.x=tx+[-1.5,1.5,0][i];b.position.z=tz-1.1*Math.cos(a);b.rotation.z=[.3,-.3,0][i]+(calm?0:Math.sin(beat/4*Math.PI+i*2)*.14)});
      if(ct>0){ct-=dt;for(let i=0;i<N;i++){cp[i*3+1]-=dt*(.8+i%5*.15);cp[i*3]+=Math.sin(ct*3+i)*dt*.2;if(cp[i*3+1]<0)cp[i*3+1]=-1}cg.attributes.position.needsUpdate=true;if(ct<=0)conf.visible=false}
      r.render(sc,cam)}}})();

// ---- state of the screen
const S={scr:'home',R:null,parts:null,unit:0,eight:0,step:0,from:0,nav:0,off:-1e4,ln:0,want:false,start:null,taps:[],last:{}};
let sayT;function say(t,sec=4){const m=$('msg');m.replaceChildren(...(t?[el('span','',t)]:[]));clearTimeout(sayT);if(t)sayT=setTimeout(()=>m.replaceChildren(),sec*1000)}
const stars=(u=S.R&&unit())=>isShort()?db.stars[danceKey()]??=[]:u?db.stars[danceKey()+'/'+u.k]??=[]:[],learned=u=>u.parts.every((_,i)=>stars(u)[i]);
const known=u=>u.k==='*'?!!stars(u)[0]:learned(u);
const withSong=()=>S.scr==='find'||(song().type!=='beat'&&(S.scr==='show'||S.step>=2));
const active=()=>!S.R?null:S.scr==='learn'?(S.unit<0?unit().parts:S.step===3?unit().parts.slice(0,S.eight+1):[unit().parts[S.eight]||unit().parts[0]]):S.R.parts;
// short dances and single parts go round and round, the whole song has an end
const round=()=>!!S.R.short||(S.scr!=='show'&&!whole());
// the full dance has its own place in the song, when the song plays on this phone
const anchored=()=>!S.R?.short&&['yt','file'].includes(song().type);
const bpmNow=()=>{const s=song(),b=s.type==='beat'?(isShort()?S.parts?.[0].d.bpm||100:BEAT_BPM):s.bpm;return b*(S.scr==='learn'?RATE[S.step]:1)};
const ICON={play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3.5v17l14-8.5z"/></svg>',stop:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>'};
let lock;async function awake(on){try{if(on)lock=await navigator.wakeLock?.request('screen');else{await lock?.release();lock=null}}catch{}}
function play(){const ext=withSong()&&song().type==='ext';if(ext&&!needMedia().synced&&!(song().bpm&&heard.has(song().id))){S.after=S.scr;return enter('find')}const again=S.ended;S.want=true;S.still=false;S.at=S.back=S.ln=performance.now();S.start=null;S.ended=false;stage.dancer.soften();if(ext)ac?.suspend();else audio();awake(true);if(withSong()){drums.stop();const m=needMedia();m.jump=true;m.play(again||m.ended||(S.scr==='learn'&&anchored())?startAt():null)}else{media?.pause();drums.start(bpmNow(),-4)}controls();if(ext&&!media.synced){media.synced=true;quietly(song())}}
// the song on the other device may have been stopped meanwhile: the phone listens again while the dancer already dances, and only corrects the beat
async function quietly(s){if(!canHear())return;const me=ear=new Ear();try{await me.start(media,s.bpm,(what,_,g)=>{if(ear!==me||what==='wait')return;ear=null;if(what!=='found')return;const d=(g.t0-s.t0)*s.bpm/60,f=d-Math.round(d);if(Math.abs(f)>.08){stage.dancer.soften();s.t0+=f*60/s.bpm;save()}})}catch(e){if(ear===me)hush()}}
function stop(){if(S.ear==='on'){hush();S.ear='idle';if(S.scr==='find')finder()}else if(ear)hush();S.want=S.still=false;S.off=performance.now();stage.dancer.soften();drums.stop();media?.pause();awake(false);controls()}
const running=()=>withSong()?!!media?.isPlaying():drums.playing;
const songBeat=()=>beatAt(song(),media.time());
function danceBeat(){if(!withSong())return drums.playing?drums.beat():null;if(!media||!song().bpm)return null;const b=songBeat();if(anchored())return b-(S.scr==='show'?S.R.from:partAt());if(media.jump&&media.isPlaying()){media.jump=false;S.start=null}if(S.start==null)S.start=Math.ceil((b+3.5)/8)*8;return b-S.start}

// ---- home
function home(){S.nav++;clearTimeout(S.doneT);S.doneT=0;hush();stop();dropMedia();S.scr='home';$('studio').hidden=true;$('home').hidden=false;stage.show(false);stage.dancer.mirror(false);stage.mount($('hero'));list();preview()}
async function preview(){const k=signature(),i=danceInfo();S.R=S.parts=null;S.sig=null;$('hName').textContent=i.n;$('hStyle').textContent=i.s;try{const R=await makeDance();if(k===signature()){S.R=R;S.parts=R.parts;S.sig=k;S.unit=S.eight=S.from=0;S.t0=performance.now();$('hMsg').textContent='';map();return true}}catch(e){console.warn(e);note('dance not loaded: '+e.message);if(k===signature())$('hMsg').textContent='הריקוד לא נטען. בודקים את האינטרנט ומנסים שוב.'}}
// the whole song as one colourful line
const strip=()=>S.R.form.map(x=>{const i=el('i','k'+x.c);i.style.flexGrow=x.len;return i});
function map(){const R=S.R,b=$('other');$('goLearn').textContent=R&&R.units.some(u=>stars(u).some(Boolean))&&!R.units.every(learned)?'ממשיכים ללמוד':R&&!R.short&&R.units.every(learned)?'כל השיר ברצף':'ללמוד';$('map').hidden=isShort();b.textContent=isShort()?'לחזור לריקוד של השיר':'ריקוד אחר לשיר הזה';if(!R||R.short)return;$('strip').replaceChildren(...strip());$('strip2').replaceChildren(...strip(),el('b'));
  const seen=[...new Set(R.form.map(x=>x.c))];$('names').replaceChildren(...seen.map(c=>{const s=el('span','',PART[c]);s.prepend(el('i','k'+c));return s}));
  const n=R.units.reduce((a,u)=>a+u.parts.length,0),c=R.units.find(u=>u.c==='c'),s=song();$('mapT').textContent=`${R.units.length} חלקים, ${n} שמיניות שונות, לאורך כל השיר.`+(c?.times>1?` הפזמון חוזר ${c.times} פעמים עם אותם צעדים.`:'')+(s.type!=='beat'&&!inLib(s)?.p&&!s.ch&&anchored()?' איפה הפזמון? בינתיים זה ניחוש. בהופעה נוגעים בכפתור כשהוא מתחיל, והריקוד מסתדר לבד.':'')}
$('other').onclick=()=>{const k=song().id;if(isShort())db.dance='song';else db.ver[k]=(db.ver[k]||0)+1;save();list();preview()};
function list(){const done=k=>(db.stars[k]||[]).filter(Boolean).length,card=(id,n,sub,e,cls)=>{const b=el('button','card '+cls);b.setAttribute('aria-pressed',db.dance===id);b.append(el('b','',n),el('span','',sub));if(e){const g=el('div','en');g.title='כמה תנועה יש בריקוד';for(let i=0;i<5;i++)g.append(el('i',i<e?'on':''));b.append(g)}
    b.onclick=()=>{db.dance=id;save();list();preview();map()};return b};
  const sub=(d)=>{const n=done(d.id);return n?`${d.s}, ${n} מתוך 8`:d.s},L=$('dances').scrollLeft;
  $('dances').replaceChildren(...DANCES.map(d=>card(d.id,d.n,sub(d),d.e,'')));$('dances').scrollLeft=L;
  $('songs').replaceChildren(...[BEAT,...db.songs].map(s=>{const w=el('div','song'+(song().id===s.id?' on':'')),b=el('button');b.setAttribute('aria-pressed',song().id===s.id);b.append(el('bdi','',s.title||'שיר מיוטיוב'));if(s.type!=='beat')b.append(el('small','',(s.artist?s.artist+', ':'')+(s.map||(s.artist&&s.bpm)?'הקצב מוכן':s.bpm?`${Math.round(s.bpm)} פעימות בדקה`:'בפעם הראשונה הטלפון מקשיב')));b.onclick=()=>{db.song=s.id;db.dance='song';save();list();preview()};w.append(b);
    if(s.type!=='beat'){const x=el('button','x','✕');x.setAttribute('aria-label','להסיר את השיר');x.onclick=()=>{db.songs=db.songs.filter(y=>y!==s);if(db.song===s.id)db.song='beat';save();list();if(S.sig!==signature())preview()};w.append(x)}return w}));
  $('looks').replaceChildren(...LOOKS.map((l,i)=>{const b=el('button'),c=el('i');c.style.background=l.top;b.append(c);b.setAttribute('aria-label',l.n);b.setAttribute('aria-pressed',i===db.look);b.onclick=()=>{db.look=i;save();stage.dancer.build(l);list()};return b}));
}

// ---- studio
async function enter(scr,keep){const s=song(),nav=++S.nav;clearTimeout(S.doneT);S.doneT=0;hush();let fresh=false;if(s.type!=='beat'&&!s.bpm&&scr!=='find'){S.after=scr;scr='find'}if(S.sig!==signature()){const b=[$('goLearn'),$('goShow')];for(const x of b)x.disabled=true;$('goLearn').textContent='טוענים...';const ok=await preview();for(const x of b)x.disabled=false;if(nav!==S.nav)return;if(!ok&&scr!=='find'){const m=$('hMsg').textContent;home();$('hMsg').textContent=m||'הריקוד לא נטען. מנסים שוב.';return}fresh=true}S.scr=scr;S.want=false;S.last={};$('home').hidden=true;$('studio').hidden=false;$('studio').classList.toggle('show',scr==='show');$('studio').classList.toggle('find',scr==='find');stage.show(scr==='show');stage.mount($('stage'));$('lesson').hidden=scr==='find';$('finder').hidden=scr!=='find';$('ttl').textContent=scr==='find'?'מוצאים את הקצב':isShort()?danceInfo().n:song().title||'השיר שלך';$('tune').style.visibility=s.type==='beat'||scr==='find'?'hidden':'';$('now').textContent='';say('');
  if(scr==='learn'&&(!keep||fresh)){const i=S.R.units.findIndex(u=>!learned(u));S.from=0;S.unit=i<0&&S.R.short?0:i;first()}if(scr==='find'){S.had=!!s.bpm;S.taps=[];S.guess=null;S.way=canHear()?'hear':'tap';S.ear='idle';needMedia();finder();if(s.type==='ext'&&s.bpm&&S.way==='hear')listen()}view();controls()}
// the first eight of this part that is not learned yet. a part that is already known opens connected, from its first eight to its last
function first(){if(S.unit<0){S.eight=0;S.step=2;return}const st=stars(),n=unit().parts.length;let i=0;while(i<n-1&&st[i])i++;const k=learned(unit());S.eight=k?n-1:i;S.step=k&&n>1?3:k?2:0}
const pickPart=i=>{const was=S.want;stop();S.unit=i;first();S.last={};controls();if(was)play()},from=i=>{const was=S.want;stop();S.from=i;S.last={};controls();if(was)play()};
function view(){const b=db.back&&S.scr!=='show';stage.dancer.mirror(!b);$('view').hidden=S.scr==='show';$('view').textContent=b?'לראות מלפנים':'לראות מאחור'}
function controls(){const on=S.want;$('play').innerHTML=on&&!S.still?ICON.stop:ICON.play;$('play').setAttribute('aria-label',on&&!S.still?'עצירה':'נגינה');const ws=S.scr!=='home'&&withSong()&&song().type!=='beat';$('video').hidden=!(ws&&song().type==='yt');$('studio').classList.toggle('playsong',on&&ws&&S.scr==='learn'&&song().type==='yt');$('studio').classList.toggle('quiet',!on&&S.scr==='learn');if(ws)needMedia()?.lead?.(S.scr==='find'?0:startAt());
  if(!S.R)return;const st=stars(),U=S.R.units,W=whole(),s=song(),guess=anchored()&&!inLib(s)?.p;$('studio').classList.toggle('whole',W);$('mark').hidden=!(guess&&(S.scr==='show'||(W&&on)));$('next').hidden=W&&guess&&on;$('where').hidden=!(guess&&!s.ch&&S.scr==='learn'&&!on);
  $('from').hidden=!W;if(W)$('from').replaceChildren(...S.R.form.map((f,i)=>{const b=el('button','',U.find(u=>u.k===f.u)?.name||PART[f.c]);b.setAttribute('aria-pressed',S.from===i);b.onclick=()=>from(i);return b}));$('eights').hidden=W;$('units').hidden=!!S.R.short;$('units').replaceChildren(...[...(S.R.short?[]:[[all(),-1]]),...U.map((u,i)=>[u,i])].map(([u,i])=>{const k=known(u),b=el('button',(k?'star':'')+(i<0?' all':''),(k?'★ ':'')+u.name);b.setAttribute('aria-pressed',S.unit===i);b.onclick=()=>pickPart(i);return b}));if(S.last.chip!==S.unit){S.last.chip=S.unit;$('units').children[S.unit+(S.R.short?0:1)]?.scrollIntoView({block:'nearest',inline:S.unit>0?'center':'nearest'});if(W)$('from').children[S.from]?.scrollIntoView({block:'nearest',inline:'center'})}
  $('eights').replaceChildren(...unit().parts.map((_,i)=>{const b=el('button',st[i]?'star':'',st[i]?`★${i+1}`:`${i+1}`);b.setAttribute('aria-pressed',S.eight===i);b.setAttribute('aria-label',`שמינייה ${i+1}${st[i]?', כבר למדתי':''}`);b.onclick=()=>go(i,S.step===3&&!i?2:S.step);return b}));
  const n=unit().parts.length,sg=s.type!=='beat';$('steps').replaceChildren(...STEPS.slice(0,W?3:4).map((t,i)=>{const b=el('button','',t);b.append(el('small','',sg&&i>1?'עם השיר':'עם תופים'));b.setAttribute('aria-pressed',S.step===i);b.disabled=i===3&&n<2;
    // connecting from the first eight means the whole part
    b.onclick=()=>go(i===3&&!S.eight?n-1:S.eight,i);return b}));
  $('next').textContent=S.step<2?'הלאה, יותר מהר':S.step===2&&S.eight&&!W?'עכשיו מחברים':'הצלחתי!'}
function go(e,s){const was=S.want;stop();S.eight=e;S.step=s;S.last={};controls();if(was)play()}
const toWhole=()=>{S.unit=-1;S.from=0;first();S.last={};say('');controls()};
function next(){if(S.doneT||$('dDone').open||!S.R)return;if(S.step<2)return go(S.eight,S.step+1);if(whole()){stars()[0]=1;save();stop();stage.party();return done('כל השיר אצלך!','מהפתיחה ועד הסיום, בלי לעצור. הגיע הזמן להופיע.','להופיע',()=>enter('show'))}if(S.step===2&&S.eight)return go(S.eight,3);stars()[S.eight]=1;save();const U=S.R.units,u=unit(),n=u.parts.length;if(learned(u)){stop();controls();stage.party();const j=U.findIndex(x=>!learned(x));if(j<0)return S.R.short?done('כל הריקוד אצלך!','שמונה שמיניות, ריקוד שלם. הגיע הזמן להופיע.','להופיע',()=>enter('show')):done('כל החלקים אצלך!','עכשיו מחברים את כולם: כל השיר, מההתחלה ועד הסוף.','מחברים את כל השיר',toWhole);
    return done(`${u.name}: אצלך!`,u.times>1?`החלק הזה חוזר ${u.times} פעמים בשיר, וכבר יודעים את כולן.`:'עוד חלק בריקוד מוכן.',`הלאה: ${U[j].name}`,()=>{S.unit=j;first();S.last={};controls()})}
  let i=S.eight+1;while(i<n&&stars()[i])i++;if(i>=n)i=u.parts.findIndex((_,k)=>!stars()[k]);go(i,0);say(`כל הכבוד! שמינייה ${i+1}`)}
function done(h,p,b,fn,a='חזרה',fa=home){$('doneA').textContent=a;$('doneH').textContent=h;$('doneP').textContent=p;$('doneB').textContent=b;$('doneB').onclick=()=>{$('dDone').close();fn()};$('doneA').onclick=()=>{$('dDone').close();fa()};clearTimeout(S.doneT);S.doneT=setTimeout(()=>{S.doneT=0;if(!$('dDone').open)$('dDone').showModal()},1600)}

// ---- the 8 counts under the stage
function info(part){const e=part.d.eights[part.s/8];$('bar').replaceChildren(...[0,1,2,3,4,5,6,7].map(i=>{const c=el('div','',i+1),p=el('p');e.steps.filter(x=>Math.floor(x[0])===i).slice(0,3).forEach(x=>{const d=el('i',x[1],x[1]==='L'?'ש':'י');d.title=x[1]==='L'?'צעד ברגל שמאל':'צעד ברגל ימין';p.append(d)});c.append(p);return c}));
  const seen=new Set();$('cues').replaceChildren(...e.cues.filter(c=>{const k=c.t+(c.s||'');return c.n<=8&&!seen.has(k)&&seen.add(k)}).slice(0,4).map(c=>{const s=el('span','',`${Number.isInteger(c.n)?c.n:Math.floor(c.n)+' וחצי'}: ${CUE[c.t+(c.s||'')]}`);s.dataset.n=c.n;return s}))}
function hud(b,parts){const inP=b!=null&&b>=0,w=where(parts,inP?b:0,round()),{i}=w,x=inP?w.x:b,part=parts[i],len=part.n||8;if(S.last.part!==part){S.last.part=part;info(part);[...$('bar').children].forEach((c,k)=>c.classList.toggle('off',k>=len))}
  const n=b==null?'':inP?Math.floor(x)+1:b>=-4?Math.floor(b)+9:'';if(n!==S.last.n){S.last.n=n;const e=$('num');e.textContent=n;e.classList.remove('pop');void e.offsetWidth;if(n)e.classList.add('pop');[...$('bar').children].forEach((c,k)=>c.classList.toggle('on',inP&&k===n-1))}
  for(const c of $('cues').children)c.classList.toggle('on',inP&&Math.abs(x+1-c.dataset.n)<.6);
  if(S.scr==='learn'&&!whole()&&parts.length>1&&S.last.i!==i){S.last.i=i;[...$('eights').children].forEach((c,k)=>c.style.outline=k===i?'3px solid var(--pink)':'')}
  // in the show: which part of the song this is, and what comes after it
  if((S.scr==='show'||whole())&&!S.R.short){const F=S.R.form,a0=whole()?unit().at-S.R.from:0,nm=x=>S.R.units.find(u=>u.k===x.u).name,y=part.x;if(S.last.x!==y){S.last.x=y;$('now').replaceChildren(nm(F[y]),...(F[y+1]?[el('small','','אחר כך: '+nm(F[y+1]))]:[]))}const m=$('strip2').lastChild;if(m)m.style.insetInlineStart=Math.min(100,Math.max(0,(Math.max(0,b??0)+a0)/(S.R.total-S.R.from)*100))+'%'}}
// ---- main loop
let prev=performance.now(),bad=0;function frame(now){requestAnimationFrame(frame);
  // nobody dances: fewer pictures, and the phone stays cool
  if(!S.want&&S.scr==='learn'&&now-prev<45&&now-S.off>600)return;const dt=Math.min(.1,(now-prev)/1000);prev=now;if(!S.parts||!S.R||document.hidden)return;
  try{tick(now,dt);bad=0}catch(e){if(!bad)console.warn(e);if(++bad===20){note('picture stopped: '+e.message);S.unit=S.eight=S.from=S.step=0;S.last={};controls()}}}
function tick(now,dt){
  const demo=S.R.units[0].parts;if(S.scr==='home'){const b=calm?4:(now-S.t0)/1000*(isShort()||!song().bpm?demo[0].d.bpm:song().bpm)/60;stage.draw(poseAt(demo,b),b,dt,false,true);return}
  if(S.scr==='find'){const g=S.guess,t=media?.time();let b=null;if(g&&media)b=(t-g.t0)*g.bpm/60;stage.draw(poseAt(demo,b??0),b??0,dt,false);const n=b==null?'':((Math.floor(b)%8)+8)%8+1;if(n!==S.last.n){S.last.n=n;$('num').textContent=n}return}
  const parts=active(),b=danceBeat();media?.check?.();stage.draw(poseAt(parts,Math.max(0,b??0),round()),b??0,dt,db.back&&S.scr!=='show');hud(b,parts);
  // (right after "once more" the player still tells the old place for a moment)
  const late=now-S.at>2500;if(S.scr==='show'&&S.want&&!S.ended&&late&&(!S.R.short?b>=S.R.total-S.R.from||media?.ended:song().type==='beat'?b>=128:media?.ended||(song().map&&now-S.at>8000&&songBeat()>song().map.at(-1)[1]+song().sh))){S.ended=true;stop();stage.party();done('איזו הופעה!','אפשר להופיע שוב, או ללמוד ריקוד חדש.','עוד פעם',()=>play())}
  // the whole song was danced in the lesson
  if(whole()&&S.want&&!S.ended&&late&&(b>=S.R.total-unit().at||(withSong()&&media?.ended))){S.ended=true;stop();stage.party();done('מההתחלה ועד הסוף!','איך היה? אפשר לתרגל עוד פעם, או להופיע.','עוד פעם',()=>play(),'להופיע',()=>enter('show'))}
  // the connected part was danced: back to its beginning in the song
  if(S.scr==='learn'&&!whole()&&S.want&&withSong()&&media&&now-S.back>4000&&(media.ended||(S.step===3&&anchored()&&b>where(parts,0).tot+.6))){S.back=S.at=now;stage.dancer.soften();media.play(startAt())}
  if(withSong()&&media&&!media.ended){const p=media.isPlaying();if(p&&!S.want&&now-S.off>1500){S.want=true;S.at=now;controls()}else if(S.want&&media.paused&&now-S.at>1500){S.want=false;controls()}}
  // the video does not move: an advert, or stuck. one touch on the button makes a new player
  if(S.want&&withSong()&&song().type==='yt'&&media){const r=media.read();if(r!==S.lr){S.lr=r;S.ln=now;if(S.still){S.still=false;say('');controls()}}else if(!S.still&&now-S.ln>6000){S.still=true;note('video does not move, state '+media.state);controls();say('השיר לא זז. אם רואים פרסומת, מחכים שתיגמר. אם לא, נוגעים בכפתור הוורוד',12)}}}
requestAnimationFrame(frame);

// ---- finding the beat: the phone listens, and tapping is only for whoever prefers it
function finder(sec){const h=S.way==='hear',ex=song().type==='ext',e=S.ear;$('hear').hidden=!h;$('tap').hidden=h;$('tapReset').hidden=h&&e!=='found';$('tapReset').textContent=h?'להקשיב שוב':'מהתחלה';$('swap').hidden=!canHear();$('swap').textContent=h?'להקיש את הקצב במקום':'שהטלפון יקשיב במקום';if(!h)return taps();
  const T={idle:['מקשיבים לשיר','בלי להקיש'],on:['מקשיבים...',sec?`עוד בערך ${sec} שניות`:'שמים את הטלפון ליד המוזיקה'],fail:['מנסים שוב',''],found:['עכשיו 1!','רק אם המספר לא נכון']}[e];$('hear').replaceChildren(T[0],el('small','',T[1]));$('hear').disabled=e==='on';
  $('fText').textContent=e==='idle'?(ex?'מפעילים את השיר במכשיר השני ולוחצים כאן. ':'לוחצים כאן והשיר מתחיל. ')+'הטלפון מקשיב ומוצא את הקצב לבד. הקול לא נשמר ולא נשלח לשום מקום.':e==='on'?'ששש... הטלפון מקשיב לשיר. כדאי להגביר קצת ולא לדבר.':e==='fail'?S.why:`מצאנו ושמרנו! ${Math.round(S.guess.bpm)} פעימות בדקה. אם המספר למעלה לא מתאים לספירה, נוגעים פעם אחת בדיוק על 1.`;
  const ok=e==='found';$('tapSave').textContent='לרקוד!';$('tapSave').disabled=!ok;$('tapSave').style.opacity=ok?1:.4}
async function listen(){const s=song(),m=needMedia();hush();S.guess=null;S.ear='on';finder();const me=ear=new Ear(),fail=w=>{if(ear!==me)return;hush();S.ear='fail';S.why=w;finder()};
  try{S.want=true;S.at=performance.now();await me.start(m,s.type==='ext'?s.bpm:0,(what,sec,g)=>{if(ear!==me)return;if(what==='wait')return finder(sec);if(what==='fail')return fail('לא שמענו קצב ברור. מגבירים את השיר, מתקרבים אליו ומנסים שוב.');ear=null;S.ear='found';S.guess=g;if(!s.bpm)setBeat(s,g);finder();if(s.type==='ext'&&S.had)$('tapSave').click()});if(ear===me){m.play();}}
  catch(x){console.warn(x);fail(x?.name==='NotAllowedError'?'הטלפון לא קיבל רשות להקשיב. מאשרים לאתר להשתמש במיקרופון, או מקישים את הקצב.':'המיקרופון לא נפתח. אפשר לנסות שוב, או להקיש את הקצב.')}}
$('hear').addEventListener('pointerdown',e=>{if(S.ear!=='found')return;e.preventDefault();const g=S.guess,P=60/g.bpm,n=Math.round((media.time()-g.t0)/P);g.t0+=(((n%8)+8)%8)*P;S.moved=performance.now();setBeat(song(),g)});
$('hear').onclick=()=>{if(S.ear==='idle'||S.ear==='fail')listen()};
$('swap').onclick=()=>{hush();S.ear='idle';S.guess=null;S.taps=[];S.way=S.way==='hear'?'tap':'hear';finder()};
// the speed of a song from another device is already known the second time, so 8 taps are enough
const need=()=>song().type==='ext'&&song().bpm?8:32;
function guess(){const s=song(),g=fromTaps(S.taps);if(!g||need()===32||Math.abs(g.bpm/s.bpm-1)>.06)return g;const p=60/s.bpm,a=S.taps[0],o=S.taps.map(t=>t-Math.round((t-a)/p)*p);return{bpm:s.bpm,t0:o.reduce((x,y)=>x+y)/o.length}}
function taps(){const n=S.taps.length,N=need(),ex=song().type==='ext';S.guess=n>=8?guess():null;$('tapN').textContent=n?`${Math.min(n,N)} מתוך ${N}`:'';const ok=S.guess&&n>=Math.min(16,N);$('tapSave').textContent=ex?'לרקוד!':'שומרים';$('tapSave').disabled=!ok;$('tapSave').style.opacity=ok?1:.4;
  $('fText').textContent=!n?(ex?'מפעילים את השיר במכשיר השני. ':'מפעילים את השיר. ')+'כשמרגישים את הקצב, מקישים בכל פעימה. ההקשה הראשונה היא על 1.':n<8?'ממשיכים, בכל פעימה...':n<N?'הדמות כבר מרגישה את הקצב. ממשיכים עד 32 כדי שיהיה מדויק!':`${Math.round(S.guess.bpm)} פעימות בדקה. ${ex?'מצאנו! לא עוצרים את השיר ולוחצים לרקוד.':'מצאנו! שומרים.'}`}
$('tap').addEventListener('pointerdown',e=>{e.preventDefault();const m=needMedia();if(song().type==='ext'&&!m.isPlaying())m.play();if(!m?.isPlaying()){S.want=true;m?.play();say('מפעילים את השיר ואז מקישים');return}S.taps.push(m.time());taps()});
$('tapReset').onclick=()=>{if(S.way==='hear')return listen();S.taps=[];taps()};
const heard=new Set(); // songs of another device whose place is known since the page was opened
function setBeat(s,g){let{bpm,t0}=g;if(s.type!=='ext'&&s.bpm&&Math.abs(s.bpm-bpm)<2){const n=Math.round((t0-s.t0)*bpm/60),m=Math.round((t0-s.t0)*s.bpm/60);if(n===m&&Math.abs(n)>24)bpm=n*60/(t0-s.t0)}s.bpm=bpm;if(s.type!=='ext'){const e=480/bpm;t0=((t0%e)+e)%e;if(e-t0<.3)t0-=e}else heard.add(s.id);s.t0=t0;save()}
$('tapSave').onclick=async()=>{const s=song(),g=S.guess;if(!g)return;const again=!!S.had;setBeat(s,g);const to=S.after||'learn';S.after=null;hush();S.ear='idle';if(s.type==='ext'){media.synced=true;await enter(to,again);if(S.scr!==to)return;if(to==='learn'&&S.step<2){S.step=2;controls()}play();return}media?.pause();await enter(to,again);if(S.scr===to)say('הקצב נשמר')};
// one touch when the chorus starts, and the dance is arranged around it
$('mark').onclick=async()=>{const s=song();if(!media?.isPlaying())return say('מפעילים את השיר, ונוגעים כאן כשהפזמון מתחיל');const t=media.time()-.2;s.ch=[...(s.ch||[]).filter(x=>Math.abs(x-t)>10),t].sort((a,b)=>a-b);save();try{const k=signature(),R=await makeDance();if(k!==signature())return;stage.dancer.soften();S.R=R;S.parts=R.parts;S.sig=k;S.from=0;S.last={};map();controls();say('פזמון! הריקוד מסתדר לפי זה')}catch(e){console.warn(e)}};
$('forget').onclick=()=>{delete song().ch;save();$('dTune').close();enter(S.scr)};
// ---- songs
const ytId=u=>(u.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})/)||[])[1];
const addSong=s=>{recall(s);db.songs=[s,...db.songs.filter(x=>x.id!==s.id)];db.song=s.id;db.dance='song';save();list();preview()};
$('addYt').onclick=()=>{$('ytNo').hidden=!IN_CLAUDE;$('ytYes').hidden=$('ytOk').hidden=IN_CLAUDE;$('ytErr').textContent='';$('dYt').showModal()};
$('ytOk').onclick=()=>{const v=ytId($('ytLink').value.trim());if(!v){$('ytErr').textContent='זה לא נראה כמו קישור לסרטון ביוטיוב. מעתיקים שוב ומדביקים.';return}$('ytLink').value='';$('dYt').close();const id='yt:'+v,L=LIB.find(x=>x.v===v);if(L)return addSong(libSong(L));addSong(db.songs.find(s=>s.id===id)||{id,type:'yt',vid:v,title:db.beats?.[id]?.n||''});enter('learn')};
// a video that YouTube will not play here
function blocked(s,code){S.bad=s;stop();db.songs=db.songs.filter(x=>x!==s);if(db.song===s.id)db.song='beat';if(s.artist)(db.no??={})[s.vid]=1;save();const own=[101,150].includes(code);
  $('blkH').textContent=own?'הסרטון הזה חסום':'הסרטון לא נפתח';$('blkP').textContent=(own?'מי שהעלה אותו לא מרשה לנגן אותו באתרים אחרים. השיר עצמו לא חסום! לרוב יש סרטון אחר של אותו שיר שכן עובד, או שאפשר לנגן אותו במכשיר אחר.':code===153?'יוטיוב לא זיהה את האתר. זו תקלה באתר ולא בשיר.':'אולי הסרטון נמחק או פרטי. אפשר לנסות קישור אחר.')+` (קוד ${code})`;
  $('blkFind').href='https://www.youtube.com/results?search_query='+encodeURIComponent((s.title||'')+' lyrics');$('dBlk').showModal()}
const addExt=t=>{const id='ext:'+(t||'שיר');addSong(db.songs.find(s=>s.id===id)||{id,type:'ext',title:t||'שיר ממכשיר אחר'});if(song().bpm&&heard.has(id))return enter('learn');S.after='learn';enter('find')};
// the list of ready songs
let speed=0;const SPEEDS=['הכל','רגוע','בינוני','מהיר','ישראלי'],speedOf=b=>b<101?1:b<121?2:3;
function shelf(){const q=$('libQ').value.trim().toLowerCase(),no=db.no||{};$('tempo').replaceChildren(...[0,4,1,2,3].map(i=>{const n=SPEEDS[i];const b=el('button','',n);b.setAttribute('aria-pressed',speed===i);b.onclick=()=>{speed=i;shelf()};return b}));
  const L=LIB.filter(x=>(!speed||(x.il?4:speedOf(x.b))===speed)&&(!q||(x.t+' '+x.a+' '+(x.k||'')).toLowerCase().includes(q)));
  $('lib').replaceChildren(...L.map(x=>{const b=el('button'),d=el('bdi','',x.t);d.append(el('small','',x.a));b.append(d,el('i','',no[x.v]?'לא נפתח':!x.il?SPEEDS[speedOf(x.b)]:db.beats?.['yt:'+x.v]?'הקצב מוכן':'מקשיבים פעם אחת'));b.onclick=()=>{$('dPick').close();addSong(libSong(x));$('map').scrollIntoView({block:'center'})};return b}));
  if(speed===4&&L.length)$('lib').prepend(el('p','','בשירים האלה הטלפון מקשיב בפעם הראשונה בערך 24 שניות, ואז זוכר את הקצב.'));
  if(!L.length)$('lib').append(el('p','',LIB.length?'השיר הזה לא ברשימה. אפשר להוסיף אותו עם "שיר מיוטיוב", והטלפון יקשיב לו וימצא את הקצב.':'הרשימה לא נטענה. בודקים את האינטרנט ומנסים שוב.'))}
$('libQ').oninput=shelf;$('pick').onclick=async()=>{if(IN_CLAUDE)return $('addYt').click();await libReady;$('libQ').value='';shelf();$('dPick').showModal()};
$('blkNew').onclick=()=>{$('dBlk').close();home();$('pick').click()};$('blkExt').onclick=()=>{$('dBlk').close();dropMedia();addExt(S.bad?.title)};
$('addExt').onclick=()=>$('dExt').showModal();$('extOk').onclick=()=>{$('dExt').close();const v=$('extName').value.trim();$('extName').value='';addExt(v)};
$('addFile').onclick=()=>$('file').click();
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const b=$('addFile');b.textContent='מחפשים את הקצב...';b.disabled=true;audio();const s={id:'f:'+f.name,type:'file',title:f.name.replace(/\.\w+$/,''),url:URL.createObjectURL(f)};try{Object.assign(s,await findBeat(await f.arrayBuffer()))}catch(x){console.warn(x)}b.textContent='קובץ מהטלפון';b.disabled=false;addSong(s)};
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
const tuneText=()=>{if(!song().bpm)return;$('tuneNow').textContent=`${+song().bpm.toFixed(1)} פעימות בדקה. אפשר לכוון בזמן שהשיר מתנגן.`};
$('tune').onclick=()=>{if(!song().bpm)return;for(const b of document.querySelectorAll('[data-t=half],[data-t=dbl],#retap'))b.hidden=!!song().map;$('forget').hidden=!song().ch;tuneText();$('dTune').showModal()};
for(const b of document.querySelectorAll('[data-t]'))b.onclick=()=>{const s=song(),p=60/s.bpm;(s.map?{late:()=>s.off+=.03,early:()=>s.off-=.03,'one-':()=>s.sh+=1,'one+':()=>s.sh-=1}:{late:()=>s.t0+=.03,early:()=>s.t0-=.03,'one-':()=>s.t0-=p,'one+':()=>s.t0+=p,half:()=>{if(s.bpm>70)s.bpm/=2},dbl:()=>{if(s.bpm<110)s.bpm*=2}})[b.dataset.t]();S.start=null;save();tuneText()};
$('retap').onclick=()=>{$('dTune').close();stop();S.after=S.scr;enter('find')};
$('goLearn').onclick=()=>enter('learn');$('goShow').onclick=()=>enter('show');$('back').onclick=home;$('next').onclick=next;$('strip2').onclick=e=>{const i=[...$('strip2').children].indexOf(e.target);if(whole()&&S.R.form[i])from(i)};$('play').onclick=()=>{if(S.doneT||$('dDone').open)return;if(S.want&&S.still){stop();dropMedia();return play()}if(!S.want)return play();const ext=withSong()&&song().type==='ext',b=ext?danceBeat():0;stop();if(ext){media.synced=false;if(S.scr==='show'&&b>=64){stage.party();done('איזו הופעה!','אפשר להופיע שוב, או ללמוד ריקוד חדש.','עוד פעם',()=>play())}}};
$('view').onclick=()=>{db.back=!db.back;save();view()};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(S.want)stop();acOld=true}});
// last way out: the page loads again and opens at the same place
function rescue(why){note(why);const n=performance.now();let k=0;try{k=+sessionStorage.getItem('h5678n')||0;if(k>=2&&n<60000)return say('משהו נתקע. סוגרים את האפליקציה ופותחים שוב',20);sessionStorage.setItem('h5678n',n<60000?k+1:1);sessionStorage.setItem('h5678r',JSON.stringify({scr:S.scr,unit:S.unit,eight:S.eight,step:S.step,from:S.from,t:Date.now()}))}catch{}location.reload()}
async function comeBack(){let r;try{r=JSON.parse(sessionStorage.getItem('h5678r'));sessionStorage.removeItem('h5678r')}catch{}if(!r||Date.now()-r.t>60000||!['learn','show'].includes(r.scr))return;await enter(r.scr);if(S.scr!=='learn'||!S.R||r.unit>=S.R.units.length)return;S.unit=r.unit;S.from=r.from||0;S.eight=Math.min(r.eight,unit().parts.length-1);S.step=r.step;S.last={};controls()}
$('again').onclick=()=>location.reload();$('care').ontoggle=()=>{$('log').textContent=(db.log||[]).map(x=>`${new Date(x.t).toLocaleString('he-IL',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})} v${x.v} ${x.w}`).join('\n')||'אין תקלות';const B=Object.values(db.beats||{}).filter(b=>b.bpm);if(B.length)$('log').textContent+='\n\n'+B.map(b=>`\u2068${b.n}\u2069 ${+b.bpm.toFixed(2)} @${b.t0.toFixed(2)}${b.ch?' c'+b.ch.map(x=>x.toFixed(1)):''}`).join('\n')};$('ver').textContent=VER;
const hot=window.claude?.hot;hot?.snapshot?.(()=>({link:$('ytLink').value}));hot?.ready?.(d=>{if(d?.link)$('ytLink').value=d.link});
window.__app={S,db,unit,danceBeat,active,makeDance,beatOf,Env,beatAt,startAt,get LIB(){return LIB},stage,findBeat,fromTaps,get media(){return media},rescue,from,pickPart,note};
home();comeBack();
