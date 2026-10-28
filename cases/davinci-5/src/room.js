import * as T from 'three';
import {mesh,roundedBox,cylY,tube,V,bake,lathe} from './geo.js';
import {OR,PORTS,PUBLIC,SITE,NEEDLE_OUT,dockArm,orTips,needleCentre,needleAngle,needlePoint,clamp,smooth,lerp} from './data.js';
import {createCart} from './cart.js';

// ---------------- operating table, patient under drapes ----------------
// Height of the drape over the table top (m) at (x, z): a lying body (示意) whose abdomen is lifted by the gas.
const sm=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export function bodyHeight(x,z,gas=1){
  const torso=(x>-.16&&x<.64)?1:0,legs=x<=-.16&&x>-.96,head=x>=.64&&x<.92;
  let w=.2,t=0;
  if(torso){t=lerp(.14,.16,sm(-.16,.05,x))*(1-sm(.5,.64,x)*.35);w=lerp(.19,.21,sm(-.1,.3,x));}
  if(legs){t=lerp(.15,.1,sm(-.16,-.85,x))+.06*sm(-.82,-.93,x);w=lerp(.19,.13,sm(-.16,-.9,x));}
  if(head){const r=Math.hypot((x-.78)/.13,z/.1);return r<1?.17*Math.sqrt(1-r*r):0;}
  if(!t)return 0;const q=Math.abs(z)/w;if(q>=1)return 0;let h=t*Math.sqrt(1-q**4);
  const r=Math.hypot((x-.02)/.3,z/.24);h+=.065*gas*sm(1,.55,r);return h;}
export function surfaceY(x,z,gas=1){return OR.table.top+bodyHeight(x,z,gas);}

export function createTable(M){const g=new T.Group(),Tb=OR.table,L=Tb.x[1]-Tb.x[0];
  mesh(roundedBox(L,.06,Tb.w,.02),M.tablePad,g,{p:[0,Tb.top-.03,0]});mesh(roundedBox(L-.04,.04,Tb.w-.06,.01),M.tableMetal,g,{p:[0,Tb.top-.08,0]});
  for(const s of [-1,1])mesh(new T.BoxGeometry(L,.03,.012),M.tableMetal,g,{p:[0,Tb.top-.07,s*(Tb.w/2+.01)]});
  mesh(roundedBox(.34,Tb.top-.2,.26,.04),M.tableMetal,g,{p:[.1,(Tb.top-.1)/2+.05,0]});mesh(roundedBox(.9,.1,.6,.04),M.tableMetal,g,{p:[.1,.05,0]});
  bake(g);return g;}

// Drapes as a height field; the skin window around the ports gets skin vertex colour (iodine-stained).
export function createPatient(M){const nx=160,nz=70,X=[-1.02,1.02],Z=[-.48,.48],geo=new T.PlaneGeometry(1,1,nx,nz);geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position,col=new Float32Array(pos.count*3),c=new T.Color();
  for(let i=0;i<pos.count;i++){const x=lerp(X[0],X[1],pos.getX(i)+.5),z=lerp(Z[0],Z[1],pos.getZ(i)+.5);let y=surfaceY(x,z)+.004;
    const edge=Math.abs(z)-OR.table.w/2;if(edge>0)y=Math.min(y,OR.table.top+.012-edge*2.2);if(Math.abs(z)<=OR.table.w/2)y=Math.max(y,OR.table.top+.008);
    pos.setXYZ(i,x,y,z);const skin=x>-.1&&x<.26&&Math.abs(z)<.17;c.set(skin?0xb07a5c:0x3f7396);if(skin&&!(x>-.09&&x<.25&&Math.abs(z)<.16))c.set(0x9ab8cc);col.set([c.r,c.g,c.b],i*3);}
  geo.setAttribute('color',new T.BufferAttribute(col,3));geo.computeVertexNormals();const m=new T.Mesh(geo,M.drape);m.castShadow=m.receiveShadow=true;
  const g=new T.Group();g.add(m);
  // anaesthesia screen (ether screen) at the head end, a pole with a drape over it
  mesh(tube([[.62,.8,-.38],[.62,1.32,-.38],[.62,1.32,.38],[.62,.8,.38]],.01,40,8),M.tableMetal,g);
  const screenGeo=new T.PlaneGeometry(.78,.5,8,4);screenGeo.rotateY(Math.PI/2);const sc=new T.Mesh(screenGeo,M.drape);sc.position.set(.625,1.1,0);g.add(sc);
  const scc=new Float32Array(screenGeo.attributes.position.count*3);for(let i=0;i<scc.length;i+=3)scc.set([.25,.45,.59],i);screenGeo.setAttribute('color',new T.BufferAttribute(scc,3));
  return g;}

// ---------------- vision tower ----------------
// 0.86 × 0.98 m, 2.05 m tall with the monitor stowed (readiness guide); black front with the touchscreen, white
// drawers, CO₂ bottles at the back, monitor on an articulated arm (official tower photo).
export function createTower(M){const g=new T.Group(),Tw=PUBLIC.tower;
  mesh(roundedBox(.78,.12,.86,.04),M.black,g,{p:[0,.1,0]});for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]])mesh(cylY(.045,.04,16),M.rubber,g,{p:[x*.33,.045,z*.36],r:[0,0,Math.PI/2]});
  mesh(roundedBox(.64,.62,.7,.04),M.white,g,{p:[0,.47,0]});for(let k=0;k<3;k++)mesh(new T.BoxGeometry(.6,.004,.005),M.grey,g,{p:[0,.3+k*.17,.352]});
  mesh(roundedBox(.62,.78,.68,.05),M.black,g,{p:[0,1.18,0]});mesh(new T.PlaneGeometry(.38,.54),M.screen,g,{p:[-.06,1.2,.342]});
  mesh(roundedBox(.12,.5,.02,.01),M.joint,g,{p:[.22,1.2,.345]});
  for(const s of [-1,1])mesh(tube([[s*.33,.9,.2],[s*.37,.95,.2],[s*.37,1.45,.2],[s*.33,1.5,.2]],.012,24,8),M.blackMatte,g);
  for(const s of [-1,1])mesh(cylY(.06,.7,20),M.co2,g,{p:[s*.16,.75,-.42]});
  mesh(cylY(.03,.35,14),M.blackMatte,g,{p:[-.24,1.74,-.1]});mesh(roundedBox(.06,.06,.32,.02),M.blackMatte,g,{p:[-.24,1.9,.02]});
  mesh(roundedBox(.74,.44,.04,.015),M.black,g,{p:[-.12,1.85,.2]});mesh(new T.PlaneGeometry(.7,.4),M.monitor,g,{p:[-.12,1.85,.222]});
  bake(g);return g;}

// Surgical lights hanging in from above (示意 room dressing).
export function createLights(M){const g=new T.Group();for(const [x,z] of [[-.3,-.7],[.5,-.9]]){mesh(cylY(.02,.9,10),M.tableMetal,g,{p:[x,2.85,z]});const h=new T.Group();h.position.set(x,2.35,z);h.rotation.set(.35,0,-.2);g.add(h);
  mesh(lathe([[.0,-.06],[.3,-.06],[.34,-.02],[.3,.04],[.08,.08],[.0,.08]],40),M.white,h);mesh(new T.CircleGeometry(.29,40),M.blueLed,h,{p:[0,-.061,0],r:[Math.PI/2,0,0]});}
  return g;}

// ---------------- inside the abdomen ----------------
// An insufflated cavity (inside of an ellipsoid), loops of bowel at the sides, the bladder dome behind, and the
// working tissue: a deformable slab with a 3 cm incision that the needle crosses (all 示意).
export function createCavity(M){const g=new T.Group(),D=OR.dome;
  const cav=mesh(new T.SphereGeometry(1,64,40),M.cavity,g,{p:D.c,s:D.r,shadow:false});cav.receiveShadow=true;
  // floor and organs
  const floor=mesh(new T.CircleGeometry(1,48),M.bowel,g,{p:[D.c[0],SITE.c[1]-.006,0],r:[-Math.PI/2,0,0],s:[D.r[0]*.95,D.r[2]*.95,1]});
  for(const [z,s] of [[.07,1],[-.075,-1]]){const pts=[];for(let k=0;k<=24;k++){const t=k/24;pts.push([D.c[0]-.13+t*.24,SITE.c[1]+.006+.01*Math.sin(t*9),z+s*.018*Math.sin(t*7+1)]);}mesh(tube(pts,.016,80,16),M.bowel,g);}
  for(const [x,z] of [[.06,.055],[.09,-.05]])mesh(new T.SphereGeometry(.012,20,14),M.fat,g,{p:[SITE.c[0]+x,SITE.c[1]+.001,z],s:[1.6,.45,1.1]});
  // tissue slab: a grid on top, deformed every frame
  const [sx,sy,sz]=SITE.slab,nx=56,nz=44,geo=new T.PlaneGeometry(sx,sz,nx,nz);geo.rotateX(-Math.PI/2);const base=Float32Array.from(geo.attributes.position.array),col=new Float32Array(base.length),c=new T.Color();
  for(let i=0;i<base.length/3;i++){const x=base[i*3],z=base[i*3+2],inCut=Math.abs(z)<.0016&&Math.abs(x)<SITE.cut/2;c.set(inCut?0x7a1d1d:0xffffff);col.set([c.r,c.g,c.b],i*3);}
  geo.setAttribute('color',new T.BufferAttribute(col,3));const tm=M.tissue.clone();tm.vertexColors=true;
  const slab=mesh(geo,tm,g,{p:[SITE.c[0],SITE.c[1]+sy/2,SITE.c[2]]});slab.userData.dynamic=true;
  mesh(roundedBox(sx,sy,sz,.004),M.bowel,g,{p:[SITE.c[0],SITE.c[1]-.0005,SITE.c[2]]});
  // needle (26 mm half circle) and thread
  const ng=new T.TorusGeometry(SITE.needleR,.00035,8,48,Math.PI);ng.rotateY(-Math.PI/2);const needle=mesh(ng,M.needle,g,{p:needleCentre()});needle.userData.dynamic=true;
  const tip=mesh(new T.ConeGeometry(.00045,.0016,8),M.needle,g);tip.userData.dynamic=true;
  let thread=null;
  function deform({lift=0,phi=0,dimple=0}={}){const p=geo.attributes.position,grab=[0,-.006];
    for(let i=0;i<p.count;i++){const x=base[i*3],z=base[i*3+2];let y=0;
      const inCut=Math.abs(z)<.0016&&Math.abs(x)<SITE.cut/2;if(inCut)y-=.004*(1-(x/(SITE.cut/2))**4);
      if(z<0)y+=lift*.001*Math.exp(-((x-grab[0])**2/.00025+(z-grab[1])**2/.00012));
      p.setXYZ(i,x,y,z);}
    if(dimple>0){const tp=needlePoint(needleAngle(phi));const lx=tp[0]-SITE.c[0],lz=tp[2]-SITE.c[2];for(let i=0;i<p.count;i++){const x=base[i*3],z=base[i*3+2],d2=(x-lx)**2+(z-lz)**2;p.setY(i,p.getY(i)-dimple*.0012*Math.exp(-d2/.000004));}}
    p.needsUpdate=true;geo.computeVertexNormals();}
  function setNeedle(phi,{pull=0}={}){const a=needleAngle(phi);needle.rotation.set(-a,0,0);const tp=needlePoint(a),t2=needlePoint(a+.12);tip.position.set(...tp);tip.lookAt(...t2);tip.rotateX(-Math.PI/2);
    // thread: from the needle's tail back along the bite it has cut (exit → entry), then to last stitch's knot
    const tailA=a+Math.PI,a0=needleAngle(0),aEx=a0-NEEDLE_OUT,tail=needlePoint(tailA),entry=needlePoint(a0),anchor=[SITE.c[0]+.007,entry[1],entry[2]+.003];
    const pts=[tail];
    if(tailA>=a0)pts.push([tail[0]+.004,Math.max(tail[1],entry[1])+.006,(tail[2]+anchor[2])/2+.01]);
    else{const st=Math.max(tailA,aEx);for(let k=tailA<aEx?0:1;k<=8;k++)pts.push(needlePoint(lerp(st,a0,k/8)));pts.push([entry[0]+.002,entry[1]+.0025*(1-pull),entry[2]+.004]);}
    pts.push(anchor);
    if(thread){g.remove(thread);thread.geometry.dispose();}thread=new T.Mesh(tube(pts.map(p=>V(...p)),.0003,60,5),M.thread);thread.userData.dynamic=true;g.add(thread);}
  setNeedle(0);deform();
  return {root:g,slab,needle,deform,setNeedle,cav};}

// ---------------- generations line-up ----------------
// Si: arms on setup joints around a central column; SP: one boom, one arm, one 2.5 cm cannula with three
// instruments and a camera; Xi and da Vinci 5 share the boom architecture (shapes 示意 at true relative scale).
export function createLineup(M){const g=new T.Group(),items={};
  const si=new T.Group();mesh(roundedBox(.82,.3,.95,.06),M.grey,si,{p:[0,.17,0]});mesh(roundedBox(.34,1.5,.3,.05),M.grey,si,{p:[0,1.0,.15]});mesh(roundedBox(.5,.18,.5,.06),M.grey,si,{p:[0,1.8,0]});
  [[-.32,-.45],[-.12,-.62],[.12,-.62],[.32,-.45]].forEach(([x,z],k)=>{const top=[x*.5,1.82,z*.35],el=[x,1.72,z],dn=[x*1.1,1.18,z*1.2];
    mesh(tube([top,[x*.8,1.82,z*.7],el],.035,20,10),M.grey,si);mesh(tube([el,[x*1.05,1.45,z*1.1],dn],.03,20,10),M.whiteMatte,si);mesh(cylY(.004,.36,8),M.shaft,si,{p:[dn[0],dn[1]-.2,dn[2]]});});
  bake(si);items.si=si;
  const sp=new T.Group();mesh(roundedBox(.8,.3,.92,.06),M.white,sp,{p:[0,.17,0]});mesh(roundedBox(.26,1.55,.2,.04),M.black,sp,{p:[0,1.05,.3]});mesh(roundedBox(.2,.13,1.05,.05),M.white,sp,{p:[0,1.88,-.1]});
  mesh(cylY(.09,.2,32),M.white,sp,{p:[0,1.73,-.55]});mesh(tube([[0,1.62,-.55],[.12,1.45,-.62],[.1,1.22,-.7]],.05,24,12),M.white,sp);mesh(cylY(.0125,.32,24),M.metal,sp,{p:[.1,1.0,-.7]});
  for(let k=0;k<4;k++){const a=k*Math.PI/2+.4;mesh(cylY(.003,.12,8),M.shaft,sp,{p:[.1+Math.cos(a)*.006,.8,-.7+Math.sin(a)*.006]});}
  bake(sp);items.sp=sp;
  for(const id of ['xi','dv5']){const c=createCart(M,{instruments:false,labels:id==='dv5'});c.update([0,1,2,3].map(i=>dockArm(i,1,orTips(0)[i],1)));items[id]=c.root;c.root.userData.cart=c;}
  // each unit is turned side-on (boom pointing left) and centred on its slot, so the booms read in profile
  const xs={si:-2.7,xi:-.9,sp:.9,dv5:2.7},pivots={};for(const [id,o] of Object.entries(items)){const b=new T.Box3().setFromObject(o),c=b.getCenter(new T.Vector3()),pv=new T.Group();o.position.set(-c.x,0,-c.z);pv.add(o);pv.rotation.y=Math.PI/2;pv.position.set(xs[id],0,0);g.add(pv);pivots[id]=pv;}
  return {root:g,items,xs,pivots};}
