// The 3D dancer: a soft-skinned character built in code, moved by recordings of real dancers.
import * as THREE from './three.module.min.js';
const PAR=[-1,0,0,0,1,2,3,4,5,6,7,8,9,9,9,12,13,14,16,17,18,19];
const OFF=[[0,0,0],[.075,-.06,0],[-.075,-.06,0],[0,.09,0],[.012,-.36,.004],[-.012,-.36,.004],[0,.11,0],[0,-.37,-.018],[0,-.37,-.018],[0,.06,0],[0,-.05,.12],[0,-.05,.12],[0,.17,-.01],[.06,.1,-.005],[-.06,.1,-.005],[0,.07,.015],[.085,.025,0],[-.085,.025,0],[.215,0,-.005],[-.215,0,-.005],[.205,0,0],[-.205,0,0]];
const KEEP=[0,1,2,3,4,5,6,7,8,9,12,13,14,15,16,17,18,19],S=KEEP.length*3+3,FPS=30;
const REST_POS=[];OFF.forEach((o,j)=>{const p=PAR[j]<0?[0,0,0]:REST_POS[PAR[j]];REST_POS[j]=[p[0]+o[0],p[1]+o[1],p[2]+o[2]]});
export const LEFT='#ff3d8b',RIGHT='#00b8c9';
const sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};

// ---- recordings
const cache={};
// a file that does not arrive in time is asked for once more, so that nothing waits forever
export async function getJSON(url,sec=10){for(let k=0;;k++){const c=new AbortController(),t=setTimeout(()=>c.abort(),sec*1000);try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw Error(r.status+' '+url);return await r.json()}catch(e){if(k)throw e}finally{clearTimeout(t)}}}
export function loadDance(id){return cache[id]??=getJSON(`./r/${id}.json`).then(d=>{const b=atob(d.data),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);d.a=new Int16Array(u.buffer);d.data=null;d.fb=FPS*60/d.bpm;return d}).catch(e=>{delete cache[id];throw e})}
const mkPose=()=>({q:KEEP.map(()=>new THREE.Quaternion()),r:new THREE.Vector3()}),tq=new THREE.Quaternion(),tv=new THREE.Vector3();
function readQ(a,i,q){const x=a[i]/32767,y=a[i+1]/32767,z=a[i+2]/32767;return q.set(x,y,z,Math.sqrt(Math.max(0,1-x*x-y*y-z*z)))}
function sample(d,beat,out){const f=Math.min(d.frames-1.001,Math.max(0,beat*d.fb)),i=Math.floor(f),t=f-i,A=i*S,B=A+S;
  KEEP.forEach((_,k)=>{readQ(d.a,A+k*3,out.q[k]);out.q[k].slerp(readQ(d.a,B+k*3,tq),t)});
  const o=S-3;out.r.set(d.a[A+o],d.a[A+o+1],d.a[A+o+2]).lerp(tv.set(d.a[B+o],d.a[B+o+1],d.a[B+o+2]),t).multiplyScalar(1/5000);return out}
const P1=mkPose(),P2=mkPose();
// parts: [{d:recording, s:start beat, n:counts (8), ox,oz:moved on the floor}]. The change between parts is hidden just before count 1.
const cnt=p=>p.n||8,put=(p,beat,out)=>{sample(p.d,p.s+beat,out);out.r.x+=p.ox||0;out.r.z+=p.oz||0;return out},cut=(a,z)=>a&&z&&!(a.d===z.d&&a.s+cnt(a)===z.s);
export const where=(parts,beat,loop=true)=>{let tot=0;for(const p of parts)tot+=cnt(p);let x=loop?((beat%tot)+tot)%tot:Math.min(tot-.01,Math.max(0,beat)),i=0;while(i<parts.length-1&&x>=cnt(parts[i]))x-=cnt(parts[i++]);return{i,x,tot}};
export function poseAt(parts,beat,loop=true){const n=parts.length,{i,x}=where(parts,beat,loop),c=parts[i],e=cnt(c);put(c,x,P1);
  const nx=parts[(i+1)%n],pv=parts[(i-1+n)%n];let o=null,w=0;
  if(x>e-.9&&(loop||i<n-1)&&cut(c,nx)){o=put(nx,x-e,P2);w=sm(e-.9,e+.3,x)}
  else if(x<.3&&(loop||i>0)&&cut(pv,c)){o=put(pv,cnt(pv)+x,P2);w=1-sm(-.9,.3,x)}
  if(o){P1.q.forEach((q,k)=>q.slerp(o.q[k],w));P1.r.lerp(o.r,w)}return P1}
// every part starts on the floor where the one before it ended, so that the dancer does not slide between them
export function link(parts){parts.forEach((p,i)=>{const a=parts[i-1];if(!a){p.ox=p.oz=0;return}if(!cut(a,p)){p.ox=a.ox;p.oz=a.oz;return}put(a,cnt(a),P1);p.ox=p.oz=0;put(p,0,P2);let x=P1.r.x-P2.r.x,z=P1.r.z-P2.r.z;const l=Math.hypot(x,z),k=l>.5?.5/l:1;p.ox=x*k;p.oz=z*k});return parts}

// ---- soft body made of rings along a bone
function loft(out,rings,color,{seg=14,cap=true}={}){const base=out.pos.length/3,c=new THREE.Color(color);
  rings.forEach(R=>{for(let i=0;i<seg;i++){const a=i/seg*Math.PI*2,u=Math.cos(a),v=Math.sin(a),k=R.sq??2,m=Math.pow(Math.pow(Math.abs(u),k)+Math.pow(Math.abs(v),k),-1/k),x=u*m*R.a,y=v*m*R.b,p=R.p;
    if(R.ax==='x')out.pos.push(p[0],p[1]+x,p[2]+y);else if(R.ax==='z')out.pos.push(p[0]+x,p[1]+y,p[2]);else out.pos.push(p[0]+x,p[1],p[2]+y);
    const cc=R.c?new THREE.Color(R.c):c;out.col.push(cc.r,cc.g,cc.b);push(out,R.w)}});
  const flip=rings[0].ax==='x'||rings[0].ax==='z'?1:-1,dir=(rings.at(-1).p[{x:0,z:2}[rings[0].ax]??1]>rings[0].p[{x:0,z:2}[rings[0].ax]??1]?1:-1)*flip;
  const tri=(a,b,d)=>dir>0?out.idx.push(a,b,d):out.idx.push(a,d,b);
  for(let r=0;r<rings.length-1;r++)for(let i=0;i<seg;i++){const a=base+r*seg+i,b=base+r*seg+(i+1)%seg;tri(a,b,a+seg);tri(b,b+seg,a+seg)}
  if(cap)[0,rings.length-1].forEach((r,e)=>{const R=rings[r],ci=out.pos.length/3;out.pos.push(...R.p);const cc=new THREE.Color(R.c||color);out.col.push(cc.r,cc.g,cc.b);push(out,R.w);for(let i=0;i<seg;i++){const a=base+r*seg+i,b=base+r*seg+(i+1)%seg;e?tri(a,b,ci):tri(b,a,ci)}})}
function push(out,w){const e=Object.entries(w).filter(x=>x[1]>.001).slice(0,4);for(let i=0;i<4;i++){out.si.push(e[i]?+e[i][0]:0);out.sw.push(e[i]?e[i][1]:0)}}
const lerpC=(a,b,t)=>a+(b-a)*t;

export const LOOKS=[
  {n:'לילה',skin:'#e0a07a',hair:'#3a2018',top:'#1d2b64',pants:'#14141c',trim:'#ffffff'},
  {n:'אש',skin:'#f2c19c',hair:'#8a3b12',top:'#e8331c',pants:'#22252e',trim:'#ffd60a'},
  {n:'שלג',skin:'#8a5636',hair:'#17100d',top:'#f7f7f2',pants:'#2f4bd8',trim:'#111111'},
  {n:'ג׳ונגל',skin:'#f0c8a8',hair:'#d9a441',top:'#0f7a4f',pants:'#3b3326',trim:'#ffe9a8'}];

export class Dancer{
  constructor(look=LOOKS[0]){this.root=new THREE.Group();this.flip=new THREE.Group();this.root.add(this.flip);this.bones=OFF.map((o,j)=>{const b=new THREE.Bone();b.position.set(...o);return b});
    this.bones.forEach((b,j)=>{if(j)this.bones[PAR[j]].add(b)});this.flip.add(this.bones[0]);this.parts=[];this.chain=null;this.build(look)}
  build(L){this.parts.forEach(m=>{m.parent?.remove(m);m.geometry.dispose()});this.parts=[];
    const o={pos:[],col:[],idx:[],si:[],sw:[]},J=REST_POS,mixW=(a,b,t)=>({[a]:1-t,[b]:t});
    // trousers: seat, then two loose legs with a cuff
    const ry=[[-.135,.118,.098],[-.1,.142,.112],[-.05,.15,.118],[0,.142,.112],[.06,.13,.102]];
    loft(o,ry.map(([y,a,b])=>({p:[0,y,-.004],a,b,sq:2.3,w:y>0?mixW(0,3,sm(0,.12,y)):{0:1}})),L.pants,{seg:20});
    for(const[s,h,k,an]of[[1,1,4,7],[-1,2,5,8]]){const H=J[h],K=J[k],A=J[an],R=[];
      const pr=[[.02,.082,.094],[-.05,.09,.1],[-.14,.088,.096],[-.24,.08,.088],[-.31,.077,.085],[-.36,.076,.084],[-.41,.076,.082],[-.5,.075,.08],[-.59,.071,.075],[-.645,.068,.072],[-.668,.05,.054],[-.7,.048,.052]];
      for(const[y,a,b]of pr){const t=Math.min(1,-y/.36),u=Math.max(0,(-y-.36)/.37);const x=y>-.36?lerpC(H[0],K[0],Math.max(0,t)):lerpC(K[0],A[0],u),z=y>-.36?lerpC(H[2],K[2],Math.max(0,t)):lerpC(K[2],A[2],u);
        const wk=sm(-.29,-.43,y),wh=sm(.06,-.07,y);R.push({p:[x,H[1]+y,z],a,b,w:{0:1-wh,[h]:wh*(1-wk),[k]:wk},c:y<-.65?(s>0?LEFT:RIGHT):null})}
      loft(o,R,L.pants,{seg:16});
      // shoe
      const sx=A[0],sy=A[1],sz=A[2],wb={[an]:1},shoe=s>0?LEFT:RIGHT;
      loft(o,[[-.062,.03,.024],[-.05,.044,.046],[-.015,.05,.058],[.03,.052,.05],[.075,.056,.036],[.115,.055,.03],[.145,.044,.024],[.16,.02,.012]].map(([z,a,b])=>({ax:'z',p:[sx+s*.006,sy-.062+b*.75,sz+z],a,b,sq:2.5,w:wb})),shoe,{seg:14});
      loft(o,[[-.072,.03],[-.06,.05],[-.01,.056],[.07,.062],[.12,.06],[.152,.048],[.17,.022]].map(([z,a])=>({ax:'z',p:[sx+s*.006,sy-.069,sz+z],a,b:.016,sq:3.5,w:wb})),'#ffffff',{seg:14});
      loft(o,[[.02,.034],[.05,.036],[.08,.034]].map(([z,a],i)=>({ax:'z',p:[sx+s*.006,sy+.012-i*.017,sz+z],a,b:.012,w:wb})),'#ffffff',{seg:10})}
    // hoodie
    const tw=y=>y<.09?mixW(0,3,sm(-.02,.09,y)):y<.2?mixW(3,6,sm(.09,.2,y)):y<.29?mixW(6,9,sm(.18,.27,y)):{9:1};
    loft(o,[[-.055,.146,.118],[-.05,.158,.128],[-.02,.16,.13],[-.005,.166,.136],[.05,.168,.136],[.12,.166,.132],[.2,.166,.126],[.28,.162,.118],[.34,.146,.106],[.385,.112,.09],[.41,.075,.07],[.425,.055,.055]].map(([y,a,b],i)=>({p:[0,y,-.002+(y>.3?-.006:0)],a,b,sq:2.25,w:y>.38?{9:.7,12:.3}:tw(y),c:i<3?L.trim:null})),L.top,{seg:24});
    loft(o,[[.385,.08,.075],[.4,.1,.1],[.425,.103,.104],[.445,.088,.09],[.44,.07,.07]].map(([y,a,b])=>({p:[0,y,-.03],a,b,w:{9:.6,12:.4}})),L.top,{seg:18}); // hood
    loft(o,[[.07,.085,.02],[.08,.1,.03],[.13,.085,.03],[.155,.06,.02]].map(([y,a,b])=>({p:[0,y,.118],a,b,sq:3,w:tw(y)})),new THREE.Color(L.top).multiplyScalar(.82).getStyle(),{seg:12}); // pocket
    for(const s of[1,-1]){const c=s>0?13:14,sh=s>0?16:17,e=s>0?18:19,y=J[sh][1],X=Math.abs(J[sh][0]),E=Math.abs(J[e][0]),W=Math.abs(J[s>0?20:21][0]),z=J[sh][2];
      const ring=(x,a,b,cc)=>{const we=sm(E-.055,E+.055,x),ws=sm(X-.07,X+.05,x);return{ax:'x',p:[s*x,y-(x<X?(X-x)*.25:0),z-(x>E?.005:0)],a,b,w:{9:(1-ws)*.5,[c]:(1-ws)*.5,[sh]:ws*(1-we),[e]:we},c:cc}};
      loft(o,[ring(.05,.07,.075),ring(.1,.082,.082),ring(X,.08,.08),ring(X+.05,.07,.073),ring(X+.12,.062,.066),ring(E-.04,.06,.064),ring(E,.06,.063),ring(E+.04,.06,.063),ring(E+.1,.06,.062),ring(W-.055,.058,.06),ring(W-.035,.052,.054),ring(W-.03,.039,.041,s>0?LEFT:RIGHT),ring(W+.004,.036,.038,s>0?LEFT:RIGHT)],L.top,{seg:16});
      const hw={[s>0?20:21]:1},hy=y,hz=z-.005,h=(x,a,b,dy=0,dz=0)=>({ax:'x',p:[s*(W+x),hy+dy,hz+dz],a,b,w:hw});
      loft(o,[h(-.01,.022,.024),h(.02,.022,.034),h(.05,.021,.041),h(.075,.018,.039),h(.085,.008,.03)],L.skin,{seg:12});
      for(let f=0;f<4;f++){const dz=.03-f*.02,l=[.055,.064,.058,.044][f];loft(o,[h(.07,.011,.0105,0,dz),h(.07+l*.5,.0105,.01,-.004,dz),h(.07+l*.85,.0095,.009,-.012,dz),h(.07+l,.004,.004,-.016,dz)],L.skin,{seg:8})}
      loft(o,[h(.012,.011,.012,-.002,.032),h(.035,.0115,.012,-.006,.052),h(.058,.01,.01,-.01,.064),h(.066,.004,.004,-.011,.067)],L.skin,{seg:8})}
    loft(o,[[.38,.045,.047],[.43,.04,.042],[.5,.042,.045]].map(([y,a,b])=>({p:[0,y,-.004],a,b,w:mixW(12,15,sm(.44,.52,y))})),L.skin,{seg:12}); // neck
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(o.pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(o.col,3));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(o.si,4));
    for(let i=0;i<o.sw.length;i+=4){const s=o.sw[i]+o.sw[i+1]+o.sw[i+2]+o.sw[i+3]||1;for(let k=0;k<4;k++)o.sw[i+k]/=s}
    g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(o.sw,4));g.setIndex(o.idx);g.computeVertexNormals();
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,side:THREE.DoubleSide});
    this.bones.forEach((b,j)=>{b.position.set(...OFF[j]);b.quaternion.identity()});this.flip.updateMatrixWorld(true);
    const inv=this.bones.map((_,j)=>new THREE.Matrix4().makeTranslation(-J[j][0],-J[j][1],-J[j][2])),skel=new THREE.Skeleton(this.bones,inv),m=new THREE.SkinnedMesh(g,mat);m.bind(skel,new THREE.Matrix4());m.frustumCulled=false;m.castShadow=true;m.receiveShadow=true;this.flip.add(m);this.parts.push(m);
    this.head(L)}
  head(L){const B=this.bones[15],M=(c,r=.7)=>new THREE.MeshStandardMaterial({color:c,roughness:r}),skin=M(L.skin,.65),hair=M(L.hair,.6),dark=M('#1a1214',.25),white=new THREE.MeshBasicMaterial({color:'#fff'});
    const put=(geo,mat,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.set(rx,ry,rz);m.castShadow=true;B.add(m);this.parts.push(m);return m};
    const sp=new THREE.SphereGeometry(1,32,24),cy=.112;
    const hg=new THREE.SphereGeometry(1,40,30),p=hg.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(y<0){const k=1+y*.22;x*=k;z*=1+y*.1}p.setXYZ(i,x*.122,y*.135,z*.122)}hg.computeVertexNormals();
    put(hg,skin,0,cy,0);
    for(const s of[1,-1]){put(sp,skin,s*.121,cy-.012,-.004,.017,.027,.02);put(sp,dark,s*.045,cy-.004,.1115,.0165,.0235,.011,0,s*.34);put(sp,white,s*.045+.006,cy+.006,.1225,.0052,.0062,.003);
      put(sp,hair,s*.046,cy+.041,.1115,.022,.0045,.007,0,s*.36,s*-.1);put(sp,M(new THREE.Color(L.skin).lerp(new THREE.Color('#ff5a6e'),.38),.8),s*.07,cy-.036,.0945,.018,.011,.008,0,s*.6);put(sp,M(s>0?LEFT:RIGHT,.3),s*.126,cy-.044,0,.009,.009,.009)}
    put(sp,skin,0,cy-.022,.122,.011,.01,.012);
    put(new THREE.TorusGeometry(.03,.0048,8,20,Math.PI*.8),M('#a8324a',.5),0,cy-.036,.111,1,.72,1,.12,0,Math.PI*1.1);
    // hair: cap, fringe, high bun and a swinging braid
    const cap=new THREE.SphereGeometry(1,36,20,0,Math.PI*2,0,Math.PI*.56);put(cap,hair,0,cy+.012,-.011,.133,.137,.131,-.42);put(sp,hair,0,cy-.01,-.05,.112,.1,.086);
    for(const[x,y,z,a,b,c,r]of[[.055,.095,.079,.06,.03,.032,-.55],[-.03,.104,.084,.072,.03,.03,.3],[-.095,.06,.058,.026,.05,.04,.35],[.1,.055,.056,.024,.052,.042,-.3]])put(sp,hair,x,cy+y,z,a,b,c,.5,x*3,r);
    put(new THREE.TorusGeometry(.036,.014,10,20),M(L.trim,.6),0,cy+.137,-.06,1,1,1,1.0);put(sp,hair,0,cy+.163,-.078,.05,.05,.05);
    this.anchor=new THREE.Object3D();this.anchor.position.set(0,cy+.155,-.11);B.add(this.anchor);this.parts.forEach(()=>{});
    const old=this.beads;old?.forEach(b=>{b.parent.remove(b)});this.beads=[];for(let i=0;i<9;i++){const r=.032-.0016*i,b=new THREE.Mesh(sp,i===8?M(L.trim):hair);b.scale.set(r,r*1.02,r);b.castShadow=true;this.root.add(b);this.beads.push(b)}this.chain=null}
  mirror(on){this.flip.scale.x=on?-1:1;this.chain=null}
  // the next moments are blended from the pose of this moment, when the dance changes in the middle
  soften(){this.old={q:KEEP.map(j=>this.bones[j].quaternion.clone()),r:this.bones[0].position.clone(),w:1}}
  apply(pose,dt){KEEP.forEach((j,k)=>this.bones[j].quaternion.copy(pose.q[k]));this.bones[0].position.copy(pose.r);const o=this.old;if(o){o.w-=(dt||.016)/.4;if(o.w<=0)this.old=null;else{const w=sm(0,1,o.w);KEEP.forEach((j,k)=>this.bones[j].quaternion.slerp(o.q[k],w));this.bones[0].position.lerp(o.r,w)}}this.root.updateMatrixWorld(true);this.swing(Math.min(.05,dt||.016))}
  swing(dt){const a=this.anchor.getWorldPosition(new THREE.Vector3()),hd=this.bones[15].localToWorld(new THREE.Vector3(0,.1,-.01)),L=.036,n=this.beads.length;
    if(!this.chain||this.chain[0].p.distanceTo(a)>.6)this.chain=this.beads.map((_,i)=>({p:a.clone().add(new THREE.Vector3(0,-L*i,-.02)),v:new THREE.Vector3()}));
    const st=Math.max(1,Math.round(dt/.008)),h=dt/st;for(let s=0;s<st;s++){this.chain.forEach((c,i)=>{if(!i){c.p.copy(a);return}c.v.y-=11*h;c.v.multiplyScalar(1-4.5*h);c.o=c.p.clone();c.p.addScaledVector(c.v,h)});
      for(let k=0;k<5;k++)for(let i=1;i<n;i++){const c=this.chain[i].p,q=this.chain[i-1].p,d=c.clone().sub(q),l=d.length()||1e-4,e=(l-L)/l;if(i===1)c.addScaledVector(d,-e);else{c.addScaledVector(d,-e*.5);q.addScaledVector(d,e*.5)}const w=c.clone().sub(hd),r=w.length();if(r<.165)c.addScaledVector(w,(.165-r)/(r||1))}
      this.chain.forEach((c,i)=>{if(i)c.v.copy(c.p).sub(c.o).multiplyScalar(1/h).clampLength(0,4)})}
    this.chain.forEach((c,i)=>this.beads[i].position.copy(c.p))}
  foot(s){return this.bones[s==='L'?7:8].getWorldPosition(new THREE.Vector3())}
}
