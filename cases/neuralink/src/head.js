import * as T from 'three';
import {HEAD,LAYERS,SITES,VESSELS,THREAD,PUBLIC,N1,implantSite,add,sub,scale,norm,dot,lerp,clamp,smooth} from './data.js';
import {V,starSurface,sdEllipsoid,sdCapsule,smin,smax,noise3,mesh,tube,cylY} from './geo.js';
import {tissueMaterials} from './materials.js';
import {createN1} from './n1.js';

const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Site frame (head-local, metres): n = outward normal at the implant, t1/t2 span the craniectomy plane.
export const SITE=(()=>{const s=implantSite(),n=s.n,t1=norm(cross([0,0,1],n)),t2=cross(n,t1);return {...s,t1,t2};})();
// Map a craniectomy-plane point (mm) to the cortex, and a depth (mm) below it.
export function cortexPoint(u,v,depth=0){const S=SITE,p=add(S.cortex,add(scale(S.t1,u/1000),scale(S.t2,v/1000)));
  // drop onto the brain ellipsoid along −n, then go down
  const e=LAYERS.brain;let lo=-.01,hi=.01;const f=t=>{const q=add(p,scale(S.n,t));return ((q[0]-e.c[0])/e.r[0])**2+((q[1]-e.c[1])/e.r[1])**2+((q[2]-e.c[2])/e.r[2])**2-1;};
  for(let i=0;i<40;i++){const m=(lo+hi)/2;f(m)<0?lo=m:hi=m;}return add(p,scale(S.n,lo-depth/1000));}

// ---------- shared geometry (built once) ----------
const GEO={};
function sphereParam(u,v){const th=v*Math.PI,ph=u*Math.PI*2;return [Math.sin(th)*Math.cos(ph),Math.cos(th),Math.sin(th)*Math.sin(ph)];}
// Directions around an axis a from a centre: v = 0 at angle θ0 from a, v = 1 at the antipode.
function polarParam(a,th0){const b=norm(cross(Math.abs(a[1])<.9?[0,1,0]:[1,0,0],a)),c=cross(a,b);
  return (u,v)=>{const th=lerp(th0,Math.PI,v),ph=u*Math.PI*2,s=Math.sin(th);return add(scale(a,Math.cos(th)),add(scale(b,s*Math.cos(ph)),scale(c,s*Math.sin(ph))));};}
function capParam(a,th1){const b=norm(cross(Math.abs(a[1])<.9?[0,1,0]:[1,0,0],a)),c=cross(a,b);
  return (u,v)=>{const th=lerp(0,th1,v),ph=u*Math.PI*2,s=Math.sin(th);return add(scale(a,Math.cos(th)),add(scale(b,s*Math.cos(ph)),scale(c,s*Math.sin(ph))));};}
const ell=e=>(x,y,z)=>sdEllipsoid(x,y,z,e.c,e.r);

// Brain folds: noise contours for gyri, plus the central, pre/postcentral sulci and the lateral fissure.
function folds(p){
  const [x,y,z]=p,ax=Math.abs(x),n=noise3(x*60+3,y*60,z*60)+.3*noise3(x*115,y*115+7,z*115);
  let g=1-smooth(0,.2,Math.abs(n));
  const w=smooth(.006,.015,Math.hypot(...sub(p,SITE.cortex))); // the crown of the gyrus under the window is smooth
  g*=w;
  const zc=-.004+(.049-y)*.45+.0016*Math.sin(y*260);
  if(y>-.012&&ax>.004){const dc=z-zc;g=Math.max(g,1-smooth(0,.0019,Math.abs(dc)));
    g=Math.max(g,.75*(1-smooth(0,.0016,Math.abs(dc-.0175-.0012*Math.sin(y*300))))*w,.7*(1-smooth(0,.0015,Math.abs(dc+.0155))));}
  if(ax>.035&&z>-.045&&z<.062){const dl=y-(-.008+.3*(z-.02));g=Math.max(g,1.25*(1-smooth(0,.0024,Math.abs(dl))));}
  return g;
}
function buildBrain(){
  const hemi=k=>{const c=[k*.03,.004,0];
    const sdf=(x,y,z)=>{let d=sdEllipsoid(x,y,z,[k*.031,.006,.002],[.038,.056,.083]);
      d=smin(d,sdEllipsoid(x,y,z,[k*.045,-.024,.016],[.024,.022,.046]),.012);  // temporal lobe
      d=smin(d,sdEllipsoid(x,y,z,[k*.026,-.008,-.058],[.03,.034,.03]),.01);    // occipital pole
      d=smax(d,-(k*x-.0012),.003);                                               // medial wall (longitudinal fissure)
      d=smax(d,-(y+.046),.01);                                                   // flat base
      return d;};
    return starSurface(sdf,c,sphereParam,220,170,.12,{displace:g=>{
      const P=g.attributes.position,N=g.attributes.normal,col=new Float32Array(P.count*3),base=new T.Color(0xdcb59a),dark=new T.Color(0x9b6a5a),tmp=new T.Color();
      for(let i=0;i<P.count;i++){const p=[P.getX(i),P.getY(i),P.getZ(i)],f=folds(p),d=.0027*f;
        P.setXYZ(i,p[0]-N.getX(i)*d,p[1]-N.getY(i)*d,p[2]-N.getZ(i)*d);tmp.copy(base).lerp(dark,clamp(f*1.05));col.set([tmp.r,tmp.g,tmp.b],i*3);}
      g.setAttribute('color',new T.BufferAttribute(col,3));}});};
  const cb=starSurface((x,y,z)=>smin(sdEllipsoid(x,y,z,[.026,-.04,-.052],[.03,.022,.03]),sdEllipsoid(x,y,z,[-.026,-.04,-.052],[.03,.022,.03]),.012),[0,-.04,-.052],sphereParam,120,90,.08,{displace:g=>{
    const P=g.attributes.position,N=g.attributes.normal,col=new Float32Array(P.count*3),a=new T.Color(0xd2a58f),b=new T.Color(0x92604f),t=new T.Color();
    for(let i=0;i<P.count;i++){const y=P.getY(i),z=P.getZ(i),f=Math.max(0,Math.sin(Math.atan2(y+.04,z+.052)*38))**3,d=.0012*f;P.setXYZ(i,P.getX(i)-N.getX(i)*d,y-N.getY(i)*d,z-N.getZ(i)*d);t.copy(a).lerp(b,f);col.set([t.r,t.g,t.b],i*3);}
    g.setAttribute('color',new T.BufferAttribute(col,3));}});
  return {L:hemi(1),R:hemi(-1),cb};
}
// Keep only the vault: drop triangles entirely below the cut.
function vault(g,cut=-.03){const P=g.attributes.position,idx=g.index.array,keep=[];for(let i=0;i<idx.length;i+=3){if(Math.max(P.getY(idx[i]),P.getY(idx[i+1]),P.getY(idx[i+2]))>cut)keep.push(idx[i],idx[i+1],idx[i+2]);}g.setIndex(keep);return g;}
function buildSkull(){
  const c=LAYERS.brain.c,a=norm(sub(SITE.top,c)),hole=(PUBLIC.implantD/2+.15)/1000,th0=Math.atan(hole/Math.hypot(...sub(SITE.top,c)));
  const outer=vault(starSurface(ell(LAYERS.skullOut),c,polarParam(a,th0),160,110,.15)),inner=vault(starSurface(ell(LAYERS.skullIn),c,polarParam(a,th0),160,110,.15));
  // flip the inner surface so it faces inward
  const ix=inner.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t;}inner.computeVertexNormals();
  // rim band joins the two edges of the round hole (v = 0 row)
  const rim=(()=>{const po=outer.attributes.position,pi=inner.attributes.position,pos=[],idx=[],n=161;for(let i=0;i<n;i++){pos.push(po.getX(i),po.getY(i),po.getZ(i),pi.getX(i),pi.getY(i),pi.getZ(i));}
    for(let i=0;i<n-1;i++){const o=i*2;idx.push(o,o+2,o+1,o+1,o+2,o+3);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;})();
  const discO=starSurface(ell(LAYERS.skullOut),c,capParam(a,th0),48,8,.15),discI=starSurface(ell(LAYERS.skullIn),c,capParam(a,th0),48,8,.15);
  return {outer,inner,rim,discO,discI,th0,axis:a};
}
// Mannequin-like head: smooth union of skull, face, jaw, nose, ears and neck (示意 likeness).
function headSDF(x,y,z){const S=LAYERS.scalp;
  let d=sdEllipsoid(x,y,z,S.c,S.r);
  d=smin(d,sdEllipsoid(x,y,z,[0,-.05,.04],[.062,.07,.07]),.03);
  d=smin(d,sdEllipsoid(x,y,z,[0,-.102,.058],[.042,.03,.036]),.025);
  d=smin(d,sdCapsule(x,y,z,[0,-.026,.105],[0,-.058,.12],.0105),.012);
  d=smin(d,sdEllipsoid(x,y,z,[0,-.012,.098],[.05,.012,.016]),.012);         // brow
  for(const k of [1,-1])d=smin(d,sdEllipsoid(x,y,z,[k*.073,-.034,-.004],[.009,.028,.017]),.01);
  d=smin(d,sdCapsule(x,y,z,[0,-.09,-.012],[0,-.19,-.022],.054),.03);
  return d;}
function buildScalp(open){const c=[0,-.02,0],a=norm(sub(SITE.top,c)),r=open?(PUBLIC.implantD/2+5)/1000:0,th0=r?Math.atan(r/Math.hypot(...sub(SITE.top,c))):0;
  return starSurface(headSDF,c,polarParam(a,th0),190,150,.32);}
export function buildShared(){if(GEO.brain)return GEO;Object.assign(GEO,{brain:buildBrain(),skull:buildSkull(),scalp:buildScalp(false),scalpOpen:buildScalp(true)});return GEO;}

// ---------- one head instance ----------
// opts.mode: 'exterior' (upright) or 'surgery' (site normal turned straight up by the caller).
export function createHead(){
  const G=buildShared(),M=tissueMaterials(),root=new T.Group(),S=SITE;
  const brain=new T.Group();root.add(brain);
  mesh(G.brain.L,M.brain,brain,{sys:'brain'});mesh(G.brain.R,M.brain,brain,{sys:'brain'});mesh(G.brain.cb,M.cerebellum,brain,{sys:'brain'});
  mesh(cylY(.012,.05,24,.016),M.stem,brain,{p:[0,-.07,-.03],r:[-.35,0,0]});
  const skull=new T.Group();root.add(skull);
  for(const g of [G.skull.outer,G.skull.inner])mesh(g,M.skull,skull,{sys:'skull'});mesh(G.skull.rim,M.diploe,skull,{sys:'skull'});
  const disc=new T.Group();root.add(disc);mesh(G.skull.discO,M.skull,disc);mesh(G.skull.discI,M.skull,disc);
  const scalp=mesh(G.scalp,M.scalp,root,{sys:'scalp'}),scalpOpen=mesh(G.scalpOpen,M.scalp,root,{sys:'scalp'});scalpOpen.visible=false;
  // wound edge and the healed incision
  const ring=new T.TorusGeometry((PUBLIC.implantD/2+5)/1000,.00045,8,64);const wound=mesh(ring,M.wound,root);orient(wound,add(S.top,scale(S.n,.0052)),S.n);wound.visible=false;
  const inc=new T.TorusGeometry(.019,.0005,6,48,Math.PI*1.25);const suture=mesh(inc,M.suture,root);orient(suture,add(S.top,scale(S.n,.0062)),S.n);suture.visible=false;
  // dura: four flaps of a cruciate opening over the window
  const dura=new T.Group();root.add(dura);const flaps=[];
  // each flap is a sector hinged on its chord; in the dura plane (x, z) a shape point (x, y) maps to (x, −y)
  for(let k=0;k<4;k++){const sh=new T.Shape(),R=PUBLIC.implantD/2/1000*.98,a0=k*Math.PI/2+.03,a1=(k+1)*Math.PI/2-.03;sh.moveTo(0,0);sh.absarc(0,0,R,a0,a1,false);sh.lineTo(0,0);
    const P0=V(R*Math.cos(a0),0,-R*Math.sin(a0)),P1=V(R*Math.cos(a1),0,-R*Math.sin(a1)),mid=P0.clone().add(P1).multiplyScalar(.5);
    const h=new T.Group();h.position.copy(mid);h.userData.axis=P1.clone().sub(P0).normalize();const m=mesh(new T.ShapeGeometry(sh,16),M.dura,h);m.rotation.x=-Math.PI/2;m.position.copy(mid).negate();dura.add(h);flaps.push(h);}
  frame(dura,add(S.cortex,scale(S.n,.0004)));
  // surface vessels inside the window (from the planning model)
  const vessels=new T.Group();root.add(vessels);
  for(const v of VESSELS){const pts=[];for(let i=0;i<v.pts.length-1;i++)for(let k=0;k<6;k++){const t=k/6,a=v.pts[i],b=v.pts[i+1],u=lerp(a[0],b[0],t),w=lerp(a[1],b[1],t);if(Math.hypot(u,w)<PUBLIC.implantD/2)pts.push(cortexPoint(u,w,-v.r*.6));}
    if(pts.length>2)mesh(tube(pts,v.r/1000,48,8),v.kind==='artery'?M.artery:M.vein,vessels);}
  // target ring on the precentral gyrus (like the official targeting figure)
  const target=mesh(new T.TorusGeometry(.0095,.0007,8,64),M.target,root);orient(target,add(S.cortex,scale(S.n,.0008)),S.n);
  // implant at true size (mm → m)
  const n1=createN1({threads:false,scale:.001});root.add(n1.root);
  // threads: one merged line set, rebuilt when the implant pose or insertion count changes
  const thrMat=new T.LineBasicMaterial({color:0xdfe6ea,transparent:true,opacity:.95});
  const threads=new T.LineSegments(new T.BufferGeometry(),thrMat);root.add(threads);
  const needleMat=new T.MeshStandardMaterial({color:0xcfd5da,metalness:1,roughness:.2});
  const needle=mesh(cylY(.00016,.03,10),needleMat,root,{shadow:false});needle.visible=false;
  const charger=new T.Group();root.add(charger);{const cm=new T.MeshStandardMaterial({color:0x2a2d31,roughness:.5,metalness:.3}),ct=new T.MeshStandardMaterial({color:0xb9bec4,roughness:.3,metalness:.9});
    mesh(cylY(.018,.007,48),cm,charger,{p:[0,.0035,0]});mesh(new T.TorusGeometry(.0155,.0012,8,48),ct,charger,{p:[0,.0072,0],r:[Math.PI/2,0,0]});
    mesh(tube([[.018,.004,0],[.04,.012,.004],[.07,.03,.02],[.1,.06,.02]],.0018,32,6),cm,charger);}
  const field=new T.Group();root.add(field);const fieldMat=new T.MeshBasicMaterial({color:0x7fd6ff,transparent:true,opacity:.0,depthWrite:false});
  for(let i=0;i<4;i++)mesh(new T.TorusGeometry(.012,.0005,6,48),fieldMat,field,{r:[Math.PI/2,0,0],shadow:false});
  const waves=new T.Group();root.add(waves);const waveMat=new T.MeshBasicMaterial({color:0x9fb9ff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
  for(let i=0;i<4;i++)mesh(new T.TorusGeometry(1,.012,6,64),waveMat,waves,{r:[Math.PI/2,0,0],shadow:false});
  frame(charger,add(S.top,scale(S.n,.007)));frame(field,S.top);frame(waves,S.top);

  function orient(o,p,n){o.position.set(...p);o.quaternion.setFromUnitVectors(V(0,0,1),V(...n));}
  function frame(o,p){o.position.set(...p);o.quaternion.setFromUnitVectors(V(0,1,0),V(...S.n));}
  // implant pose: seated (k = 1) in the hole, or held aside (k = 0) above the skull next to the window
  const aside=add(add(S.top,scale(S.t1,-.034)),scale(S.n,.012));
  function setImplant(k){const p=add(scale(aside,1-k),scale(S.bottom,k));n1.root.position.set(...p);n1.root.quaternion.setFromUnitVectors(V(0,1,0),V(...S.n));n1.root.rotateY(-Math.PI/2);}
  const exitLocal=i=>V(N1.R+.6,N1.ribbon.z,((i+.5)/PUBLIC.threads-.5)*N1.ribbon.w);
  let lastKey='';
  function setThreads(implantK,inserted,current=-1,tip=null){
    const key=implantK.toFixed(3)+'|'+inserted+'|'+current+'|'+(tip?tip.map(v=>v.toFixed(5)).join():'');if(key===lastKey)return;lastKey=key;
    n1.root.updateMatrixWorld(true);root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),pos=[];
    for(let i=0;i<PUBLIC.threads;i++){const e=exitLocal(i).applyMatrix4(n1.root.matrixWorld).applyMatrix4(inv),E=[e.x,e.y,e.z],s=SITES[i];let pts;
      const site=cortexPoint(s[0],s[1]),deep=cortexPoint(s[0],s[1],THREAD.depth);
      if(i<inserted){const mid=add(scale(add(E,site),.5),scale(S.n,lerp(.004,.0012,implantK)));pts=[E,mid,add(site,scale(S.n,.0008)),site,deep];}
      else if(i===current&&tip){const mid=add(scale(add(E,tip),.5),scale(S.n,.004));pts=[E,mid,tip];}
      else{const park=add(add(E,scale(S.t1,.006+((i*7)%11)*.0003)),scale(S.t2,((i/(PUBLIC.threads-1))-.5)*.016));pts=[E,add(park,scale(S.n,.001)),park];}
      const curve=new T.CatmullRomCurve3(pts.map(p=>V(...p))),N=16;for(let k=0;k<N;k++){const a=curve.getPoint(k/N),b=curve.getPoint((k+1)/N);pos.push(a.x,a.y,a.z,b.x,b.y,b.z);}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));threads.geometry.dispose();threads.geometry=g;}
  setImplant(1);setThreads(1,PUBLIC.threads);

  const fade=(m,o)=>{m.opacity=o;m.transparent=o<.999;m.depthWrite=o>.6;m.visible=o>.01;m.needsUpdate=true;};
  // Exterior: layers fade, threads appear, charger and data waves.
  function exterior(s,time=0){
    scalp.visible=true;scalpOpen.visible=false;wound.visible=suture.visible=false;dura.visible=false;vessels.visible=false;disc.visible=false;needle.visible=false;
    fade(M.scalp,.12+.88*s.skin);fade(M.skull,s.skull);M.diploe.opacity=s.skull;M.diploe.transparent=s.skull<1;
    setImplant(1);setThreads(1,PUBLIC.threads);thrMat.opacity=s.threads;threads.visible=s.threads>.02;
    M.target.opacity=s.glow*.85;target.visible=s.glow>.01;
    charger.visible=s.charger>.01;charger.position.set(...add(S.top,scale(S.n,.007+.04*(1-s.charger))));
    field.visible=s.charger>.5;field.children.forEach((r,i)=>{const t=(time*.6+i/4)%1;r.position.y=.002+t*.006;r.scale.setScalar(1-t*.35);});fieldMat.opacity=.55*smooth(.5,1,s.charger);
    waves.visible=s.data>.01;waves.children.forEach((w,i)=>{const t=(time*.5+i/4)%1;w.scale.setScalar(.015+t*.06);w.position.y=.01+t*.03;});waveMat.opacity=.5*s.data;
  }
  // Surgery: scalp opened, bone disc lifted, dura flaps, threads one by one, implant seated, closed.
  function surgery(s){
    charger.visible=field.visible=waves.visible=false;target.visible=false;fade(M.skull,1);fade(M.scalp,1);
    const opened=s.flap>.02&&s.close<.98;scalp.visible=!opened;scalpOpen.visible=opened;wound.visible=opened;suture.visible=s.close>.98;
    // bone disc lifts out and away
    disc.visible=s.disc<.999;const dp=s.disc;disc.position.set(...add(scale(S.n,.012*smooth(0,.4,dp)),scale(S.t1,.05*smooth(.3,1,dp))));
    dura.visible=s.disc>.5&&s.seat<.6;flaps.forEach(f=>{f.quaternion.setFromAxisAngle(f.userData.axis,-2.5*s.dura);});
    vessels.visible=s.dura>.3;
    setImplant(s.seat);
    let tip=null;if(s.current>=0){const st=s.site,base=cortexPoint(st[0],st[1]),u=s.needle;tip=add(add(base,scale(S.n,u.y/1000)),scale(S.t1,u.dx/1000));
      needle.visible=true;needle.position.set(...add(tip,scale(S.n,.015)));needle.quaternion.setFromUnitVectors(V(0,1,0),V(...S.n));}else needle.visible=false;
    const drawn=s.current>=0?s.current+(s.needle.hooked?0:1):s.inserted; // a thread stays in once the needle lets go
    setThreads(s.seat,drawn,s.current,s.current>=0&&s.needle.hooked?tip:null);thrMat.opacity=1;threads.visible=s.disc>.5||s.inserted>0;
  }
  return {root,M,n1,exterior,surgery,needle,parts:{brain,skull,scalp,charger},siteTop:()=>V(...S.top),site:S};
}
