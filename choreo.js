// Builds a full dance for one song: every part of the song gets its own moves, and the chorus comes back with the same ones.
// The same song always gets the same dance. "ver" asks for another one.
export const rnd=seed=>{let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=Math.imul(h^(h>>>15),2246822507);h=Math.imul(h^(h>>>13),3266489909);return((h^=h>>>16)>>>0)/4294967296}};
export const PART={i:'פתיחה',v:'בית',p:'לפני הפזמון',c:'פזמון',o:'אחרי הפזמון',b:'קטע מעבר',n:'קטע נגינה',e:'סיום'};
// the most eights to learn in each part, how many different versions it may have, and how energetic it should be
const CAP={i:4,v:8,p:4,c:4,o:4,b:6,n:4,e:2},KINDS={v:3,c:2,b:2,n:2},GOAL={i:.25,v:.45,p:.55,c:.92,o:.75,b:.4,n:.8,e:.7};
// a song whose parts nobody marked: the usual shape of a pop song, measured on the 900 songs of the Harmonix Set.
// "marks" are the beats where someone pressed "the chorus starts here"; they replace the guess up to that point
function guess(total,marks){const q=x=>Math.round(x*total/32)*32,out=[];
  let ch=[.245,.52,.8].map(q);if(marks.length){const m=[...marks].sort((a,b)=>a-b),gap=Math.max(96,Math.round(total*.28/32)*32);ch=m;for(let x=m.at(-1)+gap;x<total-40;x+=gap)ch=[...ch,x]}
  ch=ch.filter(x=>x>=0&&x<total-16);const intro=total>200?16:8;if(!ch.length||ch[0]>=intro+16)out.push([0,'i'],[intro,'v']);else if(ch[0]>0)out.push([0,'i']);
  ch.forEach((x,i)=>{const nx=ch[i+1]??total,len=Math.min(64,nx-x>=80?64:32,nx-x);out.push([x,'c']);if(x+len<nx)out.push([x+len,i===ch.length-1?'e':i===1?'b':'v'])});out.push([total,'x']);return out}
export function formOf({p,total=352,marks=[]}){const raw=p||guess(Math.max(64,Math.round(total/8)*8),marks);
  let s=raw.slice(0,-1).map(([at,c],i)=>({c:PART[c]?c:'b',at,len:raw[i+1][0]-at}));
  for(let i=0;i<s.length;i++)if(s.length>1&&s[i].len<8){if(i)s[i-1].len+=s[i].len;else{s[1].at=s[0].at;s[1].len+=s[0].len}s.splice(i--,1)}
  for(let i=1;i<s.length;i++)if(s[i].c===s[i-1].c&&s[i].len+s[i-1].len<=64){s[i-1].len+=s[i].len;s.splice(i--,1)}
  // long parts become several, so that nothing repeats for too long
  s=s.flatMap(x=>{const o=[];let at=x.at,l=x.len,j=0;while(l>0){const n=l<96?l:64;o.push({c:x.c,at,len:n,j:j++});at+=n;l-=n}return o});
  const z=s.at(-1);if(z.c!=='e'&&z.len>=32){z.len-=16;s.push({c:'e',at:z.at+z.len,len:16})}else if(z.len>32){z.len-=16;s.push({c:'e',at:z.at+z.len,len:16});z.c='o'}
  const seen={};for(const x of s){const k=seen[x.c]=(seen[x.c]??-1)+1,m=KINDS[x.c]||1;x.u=x.c+(x.c==='c'?x.j%2:k%m)}return s}

export function plan({seed,ver=0,bpm,form,moves}){const r=rnd(seed+'|'+ver),step=1/moves.flatMap(m=>m.e).length;
  const rank=new Map(moves.flatMap(m=>m.e.map((e,i)=>({k:m.id+i,e}))).sort((a,b)=>a.e-b.e).map((x,i)=>[x.k,i*step])),off=m=>Math.abs(Math.log2(bpm/m.b));
  // the recordings for this song: full routines and a few basic moves, close to its speed
  const pick=(L,n,same)=>{const c={},o=[];for(const m of L.map(m=>({m,v:r()+off(m)*2.2})).sort((a,b)=>a.v-b.v).map(x=>x.m)){const g=m.id.slice(-4,-2);if((c[g]||0)<same&&o.length<n){c[g]=(c[g]||0)+1;o.push(m)}}return o};
  const need={};for(const x of form)need[x.u]=Math.max(need[x.u]||0,Math.min(CAP[x.c],Math.ceil(x.len/8)));const all=Object.values(need).reduce((a,b)=>a+b,0);
  const full=pick(moves.filter(m=>m.e.length===8),Math.max(5,Math.ceil(all/6)),all>34?3:2),basic=pick(moves.filter(m=>m.e.length===2),4,2),pool=[...full,...basic],used=new Set();
  const gap=(a,b)=>{let d=0;for(let i=0;i<15;i+=3)d+=Math.hypot(a[i]-b[i],a[i+1]-b[i+1],a[i+2]-b[i+2])/500;let y=Math.abs(a[18]-b[18])%360;if(y>180)y=360-y;return d+y/220};
  const units=[],by={};form.forEach((x,i)=>{const n=Math.min(CAP[x.c],Math.ceil(x.len/8)),u=by[x.u];if(!u)units.push(by[x.u]={k:x.u,c:x.c,n,times:1,x:i});else{u.times++;if(n>u.n){u.n=n;u.x=i}}});
  for(const c in PART){const L=units.filter(u=>u.c===c);L.forEach((u,i)=>u.name=PART[c]+(L.length>1?' '+(i+1):''))}
  let prev=null;for(const u of units){u.eights=[];while(u.eights.length<u.n){const left=u.n-u.eights.length,L=[];
      for(const m of pool)for(let s=0;s<m.e.length-(left>1?1:0);s++){const two=left>1,ks=two?[m.id+s,m.id+(s+1)]:[m.id+s];if(m.e.length===2&&s)continue;const last=m.e.length===8&&s+ks.length===8;if(ks.some(k=>used.has(k))||(last&&m===full[0]&&u.c!=='e'))continue;const end=u.c==='e'&&left<=2&&last;
        const e=ks.reduce((a,k)=>a+rank.get(k),0)/ks.length,go=prev&&prev.m===m&&prev.s===s&&prev.run<4;
        L.push({m,s,ks,v:(prev?gap(prev.m.p[prev.s],m.p[s]):0)*1.6*(go?0:1)+Math.abs(e-GOAL[u.c])*1.8+off(m)+r()*1.5+(m.e.length===2?(u.c==='i'||u.c==='b'?-.3:u.c==='c'||u.c==='e'?.9:.15):0)-(go?.25:0)-(end?3:0)})}
      if(!L.length){used.clear();continue}const b=L.reduce((a,x)=>x.v<a.v?x:a);b.ks.forEach((k,i)=>{used.add(k);u.eights.push({id:b.m.id,s:(b.s+i)*8})});const cont=prev&&prev.m===b.m&&prev.s===b.s;prev={m:b.m,s:b.s+b.ks.length,run:(cont?prev.run:0)+b.ks.length}}}
  const parts=[];form.forEach((x,j)=>{const u=by[x.u];for(let i=0;i*8<x.len;i++)parts.push({...u.eights[i%u.eights.length],at:x.at+i*8,n:Math.min(8,x.len-i*8),u:u.k,i:i%u.eights.length,x:j,again:i>=u.eights.length})});
  const e=form.at(-1);return{units,parts,form,from:form[0].at,total:e.at+e.len,ids:[...new Set(parts.map(p=>p.id))]}}
