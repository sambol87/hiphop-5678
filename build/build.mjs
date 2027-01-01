// Turns the AIST++ dance recordings (Google LLC, CC BY 4.0) into small files for the app.
import fs from 'node:fs'; import zlib from 'node:zlib';
const URL_ZIP='https://github.com/google/aistplusplus_dataset/releases/download/v1.0/motions.zip';
const LIST=[['gMH_sFM_cAll_d22_mMH3_ch04',110],['gMH_sFM_cAll_d23_mMH3_ch11',110],['gMH_sFM_cAll_d24_mMH3_ch18',110],
['gLH_sFM_cAll_d16_mLH4_ch05',120],['gLH_sFM_cAll_d17_mLH4_ch12',120],['gLH_sFM_cAll_d18_mLH4_ch19',120],
['gPO_sFM_cAll_d10_mPO1_ch02',90],['gPO_sFM_cAll_d11_mPO1_ch09',90],['gPO_sFM_cAll_d12_mPO1_ch16',90],
['gLO_sFM_cAll_d13_mLO2_ch03',100],['gLO_sFM_cAll_d14_mLO2_ch10',100],['gLO_sFM_cAll_d15_mLO2_ch17',100],
['gKR_sFM_cAll_d28_mKR2_ch03',100],['gKR_sFM_cAll_d29_mKR2_ch10',100],
['gHO_sFM_cAll_d19_mHO5_ch06',135],['gHO_sFM_cAll_d21_mHO5_ch20',135]];
// left out after looking at them: almost no movement, or less suitable for children
const DROP=['LO1','LO2','LO3','LO4','LO5','PO3','PO4','PO5','PO9','LH5','LH8','LH10'];
// the basic moves of each style, 16 counts each: [style, tempo number, tempo, the two dancers]
for(const[g,m,b,...d]of[['MH',3,110,'d22','d24'],['LH',4,120,'d17','d18'],['PO',1,90,'d10','d11'],['LO',2,100,'d13','d15'],['KR',2,100,'d28','d30'],['HO',5,135,'d20','d21']])
  for(let c=1;c<=10;c++){if(DROP.includes(g+c))continue;const n=k=>`g${g}_sBM_cAll_${d[k]}_m${g}${m}_ch${String(c).padStart(2,'0')}`,k=c%2;LIST.push([process.env.SKIP?.includes(n(k))?n(1-k):n(k),b,2])}
// --- small vector and quaternion helpers, quaternions are [x,y,z,w]
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len=a=>Math.sqrt(dot(a,a)),unit=a=>{const l=len(a)||1;return a.map(x=>x/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qi=q=>[-q[0],-q[1],-q[2],q[3]],ax=(a,t)=>{const s=Math.sin(t/2);return[a[0]*s,a[1]*s,a[2]*s,Math.cos(t/2)]};
const rot=(q,v)=>{const u=[q[0],q[1],q[2]],t=mul(cross(u,v),2);return add(add(v,mul(t,q[3])),cross(u,t))};
const between=(a,b)=>{a=unit(a);b=unit(b);return unit([...cross(a,b),1+dot(a,b)])};
const mix=(a,b,t)=>{const s=dot(a,b)<0?-1:1;return unit(a.map((x,i)=>x*(1-t)+b[i]*s*t))};
const sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const gauss=(arr,s)=>{const r=Math.ceil(s*3),k=[];for(let i=-r;i<=r;i++)k.push(Math.exp(-i*i/2/s/s));const n=arr.length,v=Array.isArray(arr[0]);
  return arr.map((x,t)=>{let w=0,o=v?x.map(()=>0):0;for(let i=-r;i<=r;i++){const y=arr[Math.min(n-1,Math.max(0,t+i))],g=k[i+r];w+=g;if(v)for(let c=0;c<o.length;c++)o[c]+=y[c]*g;else o+=y*g}return v?o.map(c=>c/w):o/w})};
const qsmooth=(q,s)=>{for(let i=1;i<q.length;i++)if(dot(q[i],q[i-1])<0)q[i]=q[i].map(x=>-x);return gauss(q,s).map(unit)};
const pct=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor(p*(a.length-1))];
// --- skeleton, shared with the page
export const PAR=[-1,0,0,0,1,2,3,4,5,6,7,8,9,9,9,12,13,14,16,17,18,19];
export const OFF=[[0,0,0],[.075,-.06,0],[-.075,-.06,0],[0,.09,0],[.012,-.36,.004],[-.012,-.36,.004],[0,.11,0],[0,-.37,-.018],[0,-.37,-.018],[0,.06,0],[0,-.05,.12],[0,-.05,.12],[0,.17,-.01],[.06,.1,-.005],[-.06,.1,-.005],[0,.07,.015],[.085,.025,0],[-.085,.025,0],[.215,0,-.005],[-.215,0,-.005],[.205,0,0],[-.205,0,0]];
const KEEP=[0,1,2,3,4,5,6,7,8,9,12,13,14,15,16,17,18,19],LEG=.903,REST=.085,FPS=30;
function readZip(buf){let e=buf.length-22;while(buf.readUInt32LE(e)!==0x06054b50)e--;let p=buf.readUInt32LE(e+16);const n=buf.readUInt16LE(e+10),m={};
  for(let i=0;i<n;i++){const meth=buf.readUInt16LE(p+10),cs=buf.readUInt32LE(p+20),nl=buf.readUInt16LE(p+28),xl=buf.readUInt16LE(p+30),cl=buf.readUInt16LE(p+32),off=buf.readUInt32LE(p+42),name=buf.toString('utf8',p+46,p+46+nl);
    m[name]=()=>{const s=off+30+buf.readUInt16LE(off+26)+buf.readUInt16LE(off+28),d=buf.subarray(s,s+cs);return meth?zlib.inflateRawSync(d):d};p+=46+nl+xl+cl}return m}
function parse(b){ // the files are pickles: only the raw number blocks are read, nothing is executed
  const block=(key,ok)=>{let i=b.indexOf(key)+key.length;for(;i<b.length-5;i++){if(b[i]===0x42){const L=b.readUInt32LE(i+1);if(ok(L)&&i+5+L<=b.length)return b.subarray(i+5,i+5+L)}if(b[i]===0x43&&b[i+1]===4&&ok(4))return b.subarray(i+2,i+6)}throw Error('no '+key)};
  const P=block('smpl_poses',L=>L>1e5&&L%288===0),N=P.length/288,S=block('smpl_scaling',L=>L===4).readFloatLE(0),T=block('smpl_trans',L=>L===N*12);
  return{N,pose:(t,j)=>[0,1,2].map(c=>P.readFloatLE((t*72+j*3+c)*4)),root:t=>[0,1,2].map(c=>T.readFloatLE((t*3+c)*4)/S*LEG)}}
function fk(q,r){const G=[],P=[];for(let j=0;j<22;j++){const p=PAR[j];if(p<0){G[j]=q[0];P[j]=r}else{G[j]=q[j]?qm(G[p],q[j]):G[p];P[j]=add(P[p],rot(G[p],OFF[j]))}}return{G,P}}
// the recordings have a few flashes where a joint jumps away and back within a tenth of a second: these frames are bridged.
// "step" is a speed that no dancer has; only around such a frame anything is changed, so sharp moves stay sharp
let bridged={};function bridge(a,lim,dist,blend,name,step){const n=a.length,bad=new Uint8Array(n),jump=a.map((x,t)=>t>0&&dist(x,a[t-1])>step);for(const w of[3,5,8])for(let t=w;t<n-w;t++){if(!jump.slice(t-w,t+w+1).some(x=>x))continue;const p=a[t-w],q=a[t+w],off=dist(a[t],blend(p,q,.5));if(off>lim&&off>dist(p,q)*.8)for(let i=Math.max(0,t-3);i<=Math.min(n-1,t+3);i++)bad[i]=1}
  for(let t=1;t<n-1;t++)if(bad[t]){let e=t;while(e<n-1&&bad[e])e++;const p=a[t-1],q=a[e];for(let i=t;i<e;i++)a[i]=blend(p,q,(i-t+1)/(e-t+1));bridged[name]=(bridged[name]||0)+e-t;t=e}return a}
const LIM={0:.4,1:.7,2:.7,3:.5,6:.5,9:.5,12:.6,13:.5,14:.5,15:.8,4:.9,5:.9,16:1.1,17:1.1,18:1.5,19:1.5};
function make(d,bpm,E=8){
  const js=KEEP.filter(j=>j!==7&&j!==8),cols={};
  for(const j of js){const a=[];for(let t=0;t<d.N;t++){const v=d.pose(t,j),l=len(v);a.push(l<1e-8?[0,0,0,1]:ax(mul(v,1/l),l))}cols[j]=qsmooth(bridge(a,LIM[j]??1,(p,q)=>2*Math.acos(Math.min(1,Math.abs(dot(p,q)))),mix,j,(j>15?60:[4,5,13,14].includes(j)?45:28)/60),1.5)}
  const rs=gauss(bridge(Array.from({length:d.N},(_,t)=>d.root(t)),.1,(p,q)=>len(sub(p,q)),(p,q,t)=>add(mul(p,1-t),mul(q,t)),'root',.09),1.5),F=Math.floor(d.N/2),Q=[],R=[];
  for(let f=0;f<F;f++){const q=[];for(const j of js)q[j]=cols[j][f*2];Q.push(q);R.push(rs[f*2])}
  // face the viewer, stand in the middle
  const yawOf=q=>{const z=rot(q,[0,0,1]);return Math.atan2(z[0],z[2])},my=pct(Q.map(q=>yawOf(q[0])),.5),fix=ax([0,1,0],-my);
  for(let f=0;f<F;f++){Q[f][0]=qm(fix,Q[f][0]);R[f]=rot(fix,R[f])}
  const cx=pct(R.map(r=>r[0]),.5),cz=pct(R.map(r=>r[2]),.5);
  // put the feet on the floor, keep the jumps
  let K=Q.map((q,f)=>fk(q,R[f]));const h=K.map(k=>Math.min(k.P[7][1],k.P[8][1])-REST),fl=pct(h,.2);
  const c=gauss(h.map(x=>{const e=x-fl;return -fl-e*sm(.1,.03,e)}),3);
  R.forEach((r,f)=>{r[0]-=cx;r[2]-=cz;r[1]+=c[f]});K=Q.map((q,f)=>fk(q,R[f]));
  const up=K.map(k=>Math.max(0,.055-k.P[4][1],.055-k.P[5][1],.04-k.P[20][1],.04-k.P[21][1],.1-k.P[0][1])),um=up.map((_,f)=>Math.max(...up.slice(Math.max(0,f-3),f+4)));
  gauss(um,2).forEach((u,f)=>R[f][1]+=u);K=Q.map((q,f)=>fk(q,R[f]));
  // lock standing feet so that they do not slide
  const plant={};
  for(const[A,H,N2]of[[7,1,4],[8,2,5]]){
    const pos=K.map(k=>k.P[A]),sp=pos.map((p,f)=>{const a=pos[Math.max(0,f-1)],b=pos[Math.min(F-1,f+1)];return Math.hypot(b[0]-a[0],b[2]-a[2])*FPS/2}),low=pos.map(p=>p[1]-REST);
    const on=sp.map((s,f)=>s<.42&&low[f]<.07),runs=[];for(let f=0;f<F;f++)if(on[f]){let g=f;while(g+1<F&&on[g+1])g++;if(g-f>=3)runs.push([f,g]);f=g}
    plant[A]=runs;const tgt=pos.map(p=>[p[0],REST+Math.max(0,p[1]-REST-.015),p[2]]);
    for(const[a,b]of runs){const mx=pct(pos.slice(a,b+1).map(p=>p[0]),.5),mz=pct(pos.slice(a,b+1).map(p=>p[2]),.5);
      for(let f=Math.max(0,a-3);f<=Math.min(F-1,b+3);f++){const w=f<a?sm(-4,0,f-a):f>b?sm(4,0,f-b):1;tgt[f][0]+=(mx-pos[f][0])*w;tgt[f][2]+=(mz-pos[f][2])*w}}
    const T=gauss(tgt,.8),l1=len(OFF[N2]),l2=len(OFF[A]),foot=[];
    for(let f=0;f<F;f++){const k=K[f],h0=k.P[H],k0=k.P[N2],a0=k.P[A];let t=sub(T[f],h0),dd=len(t);const mxl=(l1+l2)*.9995;if(dd>mxl){t=mul(t,mxl/dd);dd=mxl}
      const dir=unit(t),sw=between(sub(a0,h0),t);let pole=rot(sw,sub(k0,h0));pole=sub(pole,mul(dir,dot(pole,dir)));if(len(pole)<1e-4)pole=rot(k.G[0],[0,0,1]);pole=unit(pole);
      const ca=(l1*l1+dd*dd-l2*l2)/(2*l1*dd),x=l1*Math.min(1,ca),y=Math.sqrt(Math.max(0,l1*l1-x*x)),nk=add(mul(dir,x),mul(pole,y));
      const gh=qm(between(sub(k0,h0),nk),k.G[H]),gk=qm(between(sub(a0,k0),sub(t,nk)),k.G[N2]);
      Q[f][H]=unit(qm(qi(k.G[0]),gh));Q[f][N2]=unit(qm(qi(gh),gk));
      // the recordings have no ankle movement: flat when standing, heel up when raised
      let z=rot(gk,[0,0,1]);if(Math.hypot(z[0],z[2])<.35)z=rot(k.G[0],[0,0,1]);const yaw=Math.atan2(z[0],z[2]),ht=h0[1]+t[1]-REST;
      const flat=qm(ax([0,1,0],yaw),ax([1,0,0],Math.asin(Math.min(.8,Math.max(0,ht)/.15))));foot.push([mix(flat,qm(gk,ax([1,0,0],.35)),sm(.1,.3,ht)),gk])}
    const fs2=qsmooth(foot.map(x=>x[0]),1.2);fs2.forEach((g,f)=>Q[f][A]=unit(qm(qi(foot[f][1]),g)))}
  K=Q.map((q,f)=>fk(q,R[f]));
  // what happens on every count
  const fb=FPS*60/bpm,B=f=>f/fb,half=b=>Math.round(b*2)/2,eights=[];let yw=K.map(k=>yawOf(k.G[0]));for(let f=1;f<F;f++){while(yw[f]-yw[f-1]>Math.PI)yw[f]-=2*Math.PI;while(yw[f]-yw[f-1]<-Math.PI)yw[f]+=2*Math.PI}
  const stand=pct(K.map(k=>k.P[0][1]),.85),spd=K.map((k,f)=>f?[20,21,7,8,15].reduce((s,j)=>s+len(sub(sub(k.P[j],k.P[0]),sub(K[f-1].P[j],K[f-1].P[0]))),0)/5*FPS:0);
  for(let e=0;e<E;e++){const a=Math.round(e*8*fb),b=Math.min(F-1,Math.round((e+1)*8*fb)),cues=[],put=(t,f,s)=>{let n=half(B(f)-e*8)+1;if(n<1)n=1;if(n>=9)n=8.5;cues.push({t,n,...(s?{s}:{})})};
    let best=0,bf=a;for(let f=a;f<b;f++){const g=Math.min(b,f+Math.round(4*fb)),v=Math.abs(yw[g]-yw[f]);if(v>best){best=v;bf=f}}
    if(best>4.9)put('turn',bf+fb*.5);else if(best>2.6)put('half',bf+fb*.5);
    const peak=(fn,min,t,s)=>{let m=-1,mf=0;for(let f=a;f<b;f++){const v=fn(K[f]);if(v>m){m=v;mf=f}}if(m>min)put(t,mf,s)};
    peak(k=>Math.min(k.P[7][1],k.P[8][1])-REST,.1,'jump');peak(k=>1-k.P[0][1]/stand,.3,'low');peak(k=>Math.min(k.P[20][1],k.P[21][1])-k.P[15][1],.12,'up');
    peak(k=>k.P[7][1]-REST-(k.P[8][1]-REST)*3,.34,'kick','L');peak(k=>k.P[8][1]-REST-(k.P[7][1]-REST)*3,.34,'kick','R');
    const steps=[];for(const[A,s]of[[7,'L'],[8,'R']])for(const[x]of plant[A]){const n=half(B(x)-e*8);if(x>0&&n>=0&&n<8&&!steps.some(y=>y[0]===n&&y[1]===s))steps.push([n,s])}
    let en=0;for(let f=a;f<b;f++)en+=spd[f];eights.push({cues:cues.sort((x,y)=>x.n-y.n),steps:steps.sort((x,y)=>x[0]-y[0]),e:+(en/(b-a)).toFixed(2)})}
  // the pose between every two eights: hands, head and feet around the hips (cm), height, place and direction, to find moves that flow into each other
  const ends=Array.from({length:E+1},(_,e)=>{const f=Math.min(F-1,Math.round(e*8*fb)),k=K[f],p=k.P[0];return[...[20,21,15,7,8].flatMap(j=>[k.P[j][0]-p[0],k.P[j][1],k.P[j][2]-p[2]].map(x=>Math.round(x*100))),Math.round(p[1]*100),Math.round(p[0]*100),Math.round(p[2]*100),Math.round(yawOf(k.G[0])*180/Math.PI)]});
  const S=KEEP.length*3+3,o=new Int16Array(F*S);for(let f=0;f<F;f++){let i=f*S;for(const j of KEEP){let q=Q[f][j];if(q[3]<0)q=q.map(x=>-x);for(let c=0;c<3;c++)o[i++]=Math.round(q[c]*32767)}for(let c=0;c<3;c++)o[i++]=Math.round(R[f][c]*5000)}
  return{bpm,frames:F,eights,ends,data:Buffer.from(o.buffer).toString('base64')}}
const zipPath=process.env.MOTIONS_ZIP;let zip;if(zipPath)zip=fs.readFileSync(zipPath);else{const r=await fetch(URL_ZIP);if(!r.ok)throw Error('download '+r.status);zip=Buffer.from(await r.arrayBuffer())}
const Z=readZip(zip);const OUT=new URL('../',import.meta.url).pathname,NM=new URL('./node_modules/',import.meta.url).pathname;for(const d of['r','fonts'])fs.mkdirSync(OUT+d,{recursive:true});const index=[];
for(const[n,bpm,E]of LIST){const id=(E?'b':'')+n.slice(1,3).toLowerCase()+n.slice(-2),{ends,...o}=make(parse(Z[`motions/${n}.pkl`]()),bpm,E);fs.writeFileSync(OUT+`r/${id}.json`,JSON.stringify(o));index.push({id,b:bpm,e:o.eights.map(x=>x.e),p:ends});if(process.env.LOG==='2')console.log(id,o.frames*2,JSON.stringify(bridged));bridged={};if(process.env.LOG==='1')console.log(id,o.frames,JSON.stringify(o.eights.map(x=>x.cues.map(c=>c.t+(c.s||'')+c.n).join(' ')+' |'+x.steps.length+' '+x.e)))}
fs.copyFileSync(NM+'three/build/three.module.min.js',OUT+'three.module.min.js');
for(const[p,f]of[['karantina','karantina-hebrew-700-normal'],['karantina','karantina-latin-700-normal'],['rubik','rubik-hebrew-400-normal'],['rubik','rubik-hebrew-600-normal'],['rubik','rubik-latin-400-normal'],['rubik','rubik-latin-600-normal']])fs.copyFileSync(NM+`@fontsource/${p}/files/${f}.woff2`,OUT+`fonts/${f}.woff2`);
fs.writeFileSync(OUT+'moves.json','[\n'+index.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');console.log('built',index.length,'dances');
