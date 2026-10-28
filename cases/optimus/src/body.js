import * as T from 'three';
// Hard-surface body covers for the Optimus model.
// Each body segment is a loft of superellipse cross-sections (|x/a|ⁿ + |z/b|ⁿ = 1, n > 2 gives the
// squared-off, machined look of the real covers) whose half-widths follow a smooth taper along the limb.
// White panels are cut from the same loft by angle and height and sit just proud of a black under-layer,
// so the gaps between panels read as seams, as on the real robot.

export const bump=(v,c,w,h)=>h*Math.exp(-(((v-c)/w)**2));
// Circular rounding at both ends of a loft so it closes into a dome instead of an open tube.
export const ends=(v,top=.1,bot=.1)=>{const r=x=>Math.sqrt(Math.max(0,1-(1-Math.min(1,Math.max(0,x)))**2));return Math.max(.04,r(v/top)*r((1-v)/bot));};
const sp=(x,e)=>Math.sign(x)*Math.abs(x)**e;

// sec(v) → {y, a, b, bb?, n?, ox?, oz?, dr?}; θ = 0 faces +z (front), θ = +90° faces +x.
// dr(θ) is an optional relative swell around the section — that is where the individual muscles live.
export function loftPoint(sec,v,th,s=1){
  const c=sec(v),e=2/(c.n||2),st=Math.sin(th),ct=Math.cos(th),m=s*(1+(c.dr?c.dr(th):0));
  return [(c.ox||0)+c.a*m*sp(st,e),c.y,(c.oz||0)+(ct>=0?c.b:(c.bb??c.b))*m*sp(ct,e)];
}
const lobe=(th,c,w)=>Math.exp(-(((Math.atan2(Math.sin(th-c),Math.cos(th-c)))/w)**2));
// A loft surface, optionally only the panel θ ∈ [tc−hw, tc+hw] and v ∈ vr(θ − tc) (default [v0, v1]).
// v = 0 must be the top of the segment (y decreasing with v) so the faces point outward.
export function loft(sec,{nv=36,nt=48,tc=0,hw=Math.PI,v0=0,v1=1,vr=null,s=1}={}){
  const pos=[],uv=[],idx=[];
  for(let i=0;i<=nt;i++){const th=tc-hw+2*hw*i/nt,[a0,a1]=vr?vr(th-tc):[v0,v1];
    for(let j=0;j<=nv;j++){const v=a0+(a1-a0)*j/nv;pos.push(...loftPoint(sec,v,th,s));uv.push(i/nt,j/nv);}}
  for(let i=0;i<nt;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+nv+1;idx.push(a,a+1,b,b,a+1,b+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
// The outline of a panel (for the head's light line): sides and lower edge.
export function panelOutline(sec,{tc=0,hw,vr,s=1,n=40}){
  const pts=[],L=th=>vr(th-tc);
  for(let i=0;i<=n;i++){const v=L(tc-hw)[1]-(L(tc-hw)[1]-L(tc-hw)[0])*i/n;pts.push(loftPoint(sec,v,tc-hw,s));}
  for(let i=1;i<n;i++){const th=tc-hw+2*hw*i/n;pts.push(loftPoint(sec,L(th)[0],th,s));}
  for(let i=0;i<=n;i++){const v=L(tc+hw)[0]+(L(tc+hw)[1]-L(tc+hw)[0])*i/n;pts.push(loftPoint(sec,v,tc+hw,s));}
  return pts.map(p=>new T.Vector3(...p));
}

// Closed outline of a panel (top, both sides, bottom) — a tube along it gives the panel a rolled edge.
export function panelRim(sec,{tc=0,hw=Math.PI,v0=0,v1=1,vr=null,s=1,n=48}){
  const L=vr?th=>vr(th-tc):()=>[v0,v1],pts=[],P=(v,th)=>new T.Vector3(...loftPoint(sec,v,th,s));
  const full=hw>=Math.PI-1e-6;
  for(let i=0;i<=n;i++){const th=tc-hw+2*hw*i/n;pts.push(P(L(th)[0],th));}            // top edge
  if(!full)for(let i=1;i<=n;i++){const [a,b]=L(tc+hw);pts.push(P(a+(b-a)*i/n,tc+hw));}  // right side
  const bot=[];for(let i=0;i<=n;i++){const th=tc+hw-2*hw*i/n;bot.push(P(L(th)[1],th));}  // bottom edge
  if(full)return [pts,bot.reverse()];
  pts.push(...bot);for(let i=1;i<n;i++){const [a,b]=L(tc-hw);pts.push(P(b-(b-a)*i/n,tc-hw));}
  return [pts];
}

// ---------------- the segment shapes (bone-local metres; k = +1 left, −1 right) ----------------
export const SHAPES={
  // upper arm: deltoid cap at the top, a second swell for the biceps, squared section
  // upper arm: a broad shoulder cap that tapers smoothly to the elbow — the strength is in the silhouette
  upperArm:k=>v=>{const r=ends(v,.13,.06),a=(.047-.01*v+bump(v,.2,.14,.014))*r;
    return {y:.065-.3*v,a,b:a*.92,bb:a*.92,n:2.7,ox:k*bump(v,.2,.12,.003)};},
  forearm:k=>v=>{const r=ends(v,.1,.08),a=(.043-.012*v)*r;return {y:-.012-.19*v,a,b:a*.92,n:2.5};},
  // thigh: the quadriceps push forward and outward, the hamstrings back; squared section
  thigh:k=>v=>{const r=ends(v,.08,.1),a=(.064-.024*v+bump(v,.3,.3,.006))*r;
    return {y:-.02-.355*v,a,b:(.058-.022*v+bump(v,.32,.28,.012))*r,bb:(.06-.02*v)*r,n:2.9,ox:k*bump(v,.3,.3,.006),oz:.008};},
  // shank: a narrow shin plate with a tibia ridge at the front, slim calf behind (the ankle rods stay exposed)
  shank:k=>v=>{const r=ends(v,.1,.08),a=(.054-.026*v)*r;
    return {y:-.02-.34*v,a,b:(.054-.022*v)*r,bb:(.036-.006*v+bump(v,.3,.25,.008))*r,n:2.3,oz:.004};},
  // torso: broad squared chest with a pectoral swell, tapering into the waist, shoulders slope to the neck
  torso:()=>v=>{const top=Math.min(1,v/.16),r=Math.sqrt(1-(1-top)**2),a=(.162+bump(v,.3,.2,.006)-.036*Math.max(0,v-.45)/.55)*(.4+.6*r);
    // one broad swell across the whole upper chest (no separate pectoral lobes), easing off toward the sides
    const A=bump(v,.3,.16,.07);
    return {y:.5-.34*v,a,b:(.09+bump(v,.3,.15,.012)-.008*Math.max(0,v-.5))*(.55+.45*r),bb:.088*(.55+.45*r),n:3,oz:.0,
      dr:th=>A*lobe(th,0,1.1)};},
  abdomen:()=>v=>{const a=.106+.008*v+.0015*Math.sin(v*Math.PI*11);return {y:.19-.16*v,a,b:.08+.001*Math.sin(v*Math.PI*11),n:2.8};},
  // shoe (lofted along its length, then turned so the loft axis points forward): v = 0 toe, 1 heel
  shoe:()=>v=>{const r=ends(v,.22,.08),up=.022+bump(v,.6,.22,.035)+.01*v;return {y:.19-.26*v,a:(.05-.006*v+bump(v,.3,.2,.004))*r,b:.026*(.6+.4*r),bb:up*(.5+.5*r),n:3.4};},
  // head: an egg, a little wider at the crown, deeper than wide
  head:()=>v=>{const t=1-v,r=Math.sqrt(Math.max(0,1-(2*t-1)**2))**.9,w=.9+.13*t;return {y:.245*t,a:.076*r*w,b:.09*r*w,bb:.088*r*w,n:2.15,oz:.006};}
};
