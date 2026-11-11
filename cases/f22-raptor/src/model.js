import * as T from 'three';
import {V,add,blk,cyl,rod,bake,mats} from './kit.js';
import {GROUND,NOSE,WING,STAB,FIN,BOOM,finSpan,finPoint,FUSE,bodyAt,bodyY,INLET,inletLip,inletZi,inletZo,wingTEgeo,ENG,DUCT,ductAt,BAY,STORES,LOADOUTS,SIDE_STORE,GUN,GEAR,CANOPY,RADAR,
  TANKS,WING_TANK,wingLE,wingTE,wingChord,stabLE,stabTE,EXPLODE,PUBLIC,clamp,lerp,smooth,TAU} from './data.js';
import {buildEngine} from './engine.js';
const D2R=Math.PI/180;

// ---------- surface helpers ----------
// Grid surface from rows of points; wrap closes each row into a ring; skip(i,j) leaves holes (bays, gear wells).
export function grid(p,rows,mat,{wrap=false,skip=null}={}){
  const n=rows[0].length,pos=[],idx=[];for(const r of rows)for(const q of r)pos.push(...q);
  const J=wrap?n:n-1;
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<J;j++){const j2=(j+1)%n;if(skip){const c=[0,1,2].map(k=>(rows[i][j][k]+rows[i+1][j2][k])/2);if(skip(...c))continue;}
    const a=i*n+j,b=i*n+j2,c=(i+1)*n+j,d=(i+1)*n+j2;idx.push(a,c,b,b,c,d);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);const ng=g.toNonIndexed();ng.computeVertexNormals();return add(p,ng,mat);
}
// Fuselage ring at station x: superellipse halves meeting at the chine.
function bodyRing(x,n=40,inflate=0){const s=bodyAt(x),out=[];
  for(let j=0;j<n;j++){const a=j/n*TAU,c=Math.cos(a),si=Math.sin(a),pe=si>=0?s.pu:s.pl,h=si>=0?s.top-s.chine:s.chine-s.bot;
    out.push([x,s.chine+Math.sign(si)*(h+inflate)*Math.abs(si)**(2/pe),Math.sign(c)*(s.w+inflate)*Math.abs(c)**(2/pe)]);}
  return out;}
export const range=(a,b,step)=>{const o=[];const n=Math.max(1,Math.ceil(Math.abs(b-a)/step));for(let i=0;i<=n;i++)o.push(lerp(a,b,i/n));return o;};
// Thin lifting surface: P(u,v) on the mid plane, N its unit normal, thickness t(u,v) (biconvex chordwise).
// u is chordwise 0 (LE) .. 1 (TE) over the whole chord; a patch covers u0..u1, v0..v1 and is closed on all sides.
export function foil(p,P,N,thick,u0,u1,v0,v1,mat,nu=10,nv=8){
  const us=range(u0,u1,(u1-u0)/nu),vs=range(v0,v1,(v1-v0)/nv),top=[],bot=[];
  const pt=(u,v,s)=>{const q=P(u,v),t=thick(u,v)*Math.max(.04,4*u*(1-u))**.7*.5*s;return [q[0]+N[0]*t,q[1]+N[1]*t,q[2]+N[2]*t];};
  for(const v of vs){top.push(us.map(u=>pt(u,v,1)));bot.push(us.map(u=>pt(u,v,-1)));}
  grid(p,top,mat);grid(p,bot,mat);
  const edge=(A,B)=>grid(p,[A,B],mat);
  edge(top[0],bot[0]);edge(top.at(-1),bot.at(-1));edge(top.map(r=>r[0]),bot.map(r=>r[0]));edge(top.map(r=>r.at(-1)),bot.map(r=>r.at(-1)));
}
// A hinged group: rotates about the line A→B. Children are built in world coordinates.
function hinge(parent,A,B){const g=new T.Group(),inner=new T.Group();g.position.set(...A);inner.position.set(-A[0],-A[1],-A[2]);g.add(inner);parent.add(g);
  const axis=V(B[0]-A[0],B[1]-A[1],B[2]-A[2]).normalize();g.userData.keep=true;return {g,inner,axis,set(deg){g.quaternion.setFromAxisAngle(axis,deg*D2R);}};}

// ---------- airframe pieces ----------
function fuselage(sys,m,from,to,skip){
  const xs=range(from,to,.18),rows=xs.map(x=>bodyRing(x));grid(sys,rows,m.skin,{wrap:true,skip});
}
// Caret inlet nacelle: a parallelogram section leaning outboard like the fins, lips swept back in plan and side
// view; aft of the lips the top climbs into the fuselage shoulder and the outer wall flares to the 3-view width.
function inletShell(sys,m,side){
  const ring=(x,lip,k)=>{const top=lerp(INLET.top,.62,k),bot=INLET.bot,zit=lerp(INLET.zit,INLET.zit+.1,k),zot=lerp(INLET.zot,2.16,k),zob=lerp(INLET.zob,1.6,k),zib=INLET.zib+.04*k;
    const pts=[[top,zit],[top+.03*k,zot-.14],[top-.1,zot],[bot+.12,zob+.04],[bot,zob-.1],[bot,zib]];
    return pts.map(([y,z])=>[lip?inletLip(Math.min(y,INLET.top),z):x,y,side*z]);};
  const xs=[null,3.7,3.2,2.6,2.0,INLET.end],ks=[0,.1,.42,.78,1,1],rows=xs.map((x,i)=>i===0?ring(0,true,0):ring(x,false,ks[i]));
  // tuck the aft end inside the fuselage so the nacelle blends instead of ending in a step
  rows.push(rows.at(-1).map(([x,y,z])=>[-.5,.0+(y-.0)*.8,side*(1.4+(Math.abs(z)-1.4)*.8)]));
  grid(sys,rows,m.skin,{wrap:true});
  const lipRows=[ring(0,true,0),ring(0,true,0).map(([x,y,z])=>[x-.07,y,z])];grid(sys,lipRows,m.edge,{wrap:true});
}
// S-duct: dark interior loft from the mouth to the fan face; the section shears with the mouth's lean.
function duct(sys,m,side){
  const rows=[];for(let i=0;i<=44;i++){const t=i/44,d=ductAt(t),r=[];for(let j=0;j<28;j++){const a=j/28*TAU,c=Math.cos(a),s=Math.sin(a),e=d.e,dy=d.hh*Math.sign(s)*Math.abs(s)**(2/e);
    r.push([d.x,d.y+dy,side*(d.z+dy*d.lean+Math.sign(c)*d.hw*Math.abs(c)**(2/e))]);}rows.push(r);}
  grid(sys,rows,m.intake,{wrap:true});
}
function wing(sys,m,side,parts){
  const z0=1.85,zF=4.35,zA=5.95,uL=.14,uT=.78,chord=z=>wingLE(z)-wingTEgeo(z);
  const P=(u,v)=>{const z=lerp(z0,WING.semi,v);return [wingLE(z)-u*chord(z),WING.y-(z-z0)*WING.anhedral,side*z];};
  const N=[0,1,0],th=(u,v)=>WING.tc*wingChord(lerp(z0,WING.semi,v))*Math.min(1,chord(lerp(z0,WING.semi,v))/wingChord(lerp(z0,WING.semi,v))+.3);
  const vz=z=>(z-z0)/(WING.semi-z0);
  foil(sys,P,N,th,uL,uT,0,1,m.skin,8,14);
  foil(sys,P,N,th,uT,1,vz(zA),1,m.skin,3,3); // fixed tip trailing edge with the clipped corner
  // leading-edge flap (full span), flaperon (inboard), aileron (outboard)
  const lef=hinge(sys,P(uL,0),P(uL,1));foil(lef.inner,P,N,th,0,uL,0,1,m.edge,4,12);
  const fl=hinge(sys,P(uT,0),P(uT,vz(zF)));foil(fl.inner,P,N,th,uT,1,0,vz(zF),m.skin,4,5);
  const ai=hinge(sys,P(uT,vz(zF)),P(uT,vz(zA)));foil(ai.inner,P,N,th,uT,1,vz(zF),vz(zA),m.skin,4,4);
  parts.lef.push({h:lef,s:side});parts.flap.push({h:fl,s:side});parts.ail.push({h:ai,s:side});
}
function stab(sys,m,side,parts){
  const P=(u,v)=>{const z=lerp(STAB.rootZ,STAB.tipZ,v);return [stabLE(z)-u*(stabLE(z)-stabTE(z)),STAB.y,side*z];};
  const h=hinge(sys,[STAB.pivot,STAB.y,side*STAB.rootZ],[STAB.pivot,STAB.y,side*STAB.tipZ]);
  foil(h.inner,P,[0,1,0],(u,v)=>.045*(stabLE(lerp(STAB.rootZ,STAB.tipZ,v))-stabTE(lerp(STAB.rootZ,STAB.tipZ,v))),0,1,0,1,m.skin,8,8);
  blk(h.inner,STAB.pivot-.12,STAB.pivot+.12,STAB.y-.07,STAB.y+.07,side*(STAB.rootZ-.12),side*STAB.rootZ,m.dark);
  parts.stab.push({h,s:side});
}
// Tail boom beside each nozzle: carries the fin and the stabilator pivot.
function boom(sys,m,side){
  const rows=range(BOOM.x0,BOOM.x1,.2).map(x=>{const k=clamp((BOOM.x0-x)/.8),e=clamp((x-BOOM.x1)/.5),w=BOOM.w*Math.max(.15,Math.min(1,e*1.2)),top=lerp(bodyY(BOOM.x0,side*BOOM.z)?.top??BOOM.top,BOOM.top,k)*Math.max(.3,Math.min(1,e+.3)),bot=BOOM.bot,r=[];
    for(let j=0;j<20;j++){const a=j/20*TAU,c=Math.cos(a),sn=Math.sin(a);r.push([x,(top+bot)/2+(top-bot)/2*Math.sign(sn)*Math.abs(sn)**.6,side*(BOOM.z+w*Math.sign(c)*Math.abs(c)**.6)]);}return r;});
  grid(sys,rows,m.skin,{wrap:true});
}
function fin(sys,m,side,parts){
  // unit normal of the canted fin plane
  const P=(u,v)=>finPoint(u,v,side);
  const n=V(0,-Math.sin(FIN.cant),Math.cos(FIN.cant));if(side<0)n.z*=-1;const NN=[0,n.y,n.z];
  const th=(u,v)=>.045*lerp(FIN.cr,FIN.ct,v);
  foil(sys,P,NN,th,0,.7,0,1,m.skin,7,6);foil(sys,P,NN,th,.7,1,0,.06,m.skin,2,1);foil(sys,P,NN,th,.7,1,.78,1,m.skin,2,2);
  const r=hinge(sys,finPoint(.7,.06,side),finPoint(.7,.78,side));foil(r.inner,P,NN,th,.7,1,.06,.78,m.skin,3,5);parts.rud.push({h:r,s:side});
  // fin root fairing
  const a=finPoint(0,0,side),b=finPoint(1,0,side);blk(sys,b[0],a[0],FIN.rootY-.12,FIN.rootY+.04,side*(FIN.rootZ-.16),side*(FIN.rootZ+.12),m.skin);
}
function canopy(sys,m){
  const rows=[],xm=(CANOPY.x0+CANOPY.x1)/2,hl=(CANOPY.x0-CANOPY.x1)/2;
  for(const x of range(CANOPY.x0,CANOPY.x1,.12)){const k=(x-xm)/hl,f=Math.sqrt(Math.max(0,1-Math.abs(k)**2.2)),peak=k>0?f:Math.sqrt(Math.max(0,1-Math.abs(k)**4));
    const w=CANOPY.w*Math.max(.05,f**.6),h=(CANOPY.top-CANOPY.base)*Math.max(.02,peak),r=[];for(let j=0;j<=20;j++){const a=j/20*Math.PI;r.push([x,CANOPY.base+h*Math.sin(a),w*Math.cos(a)]);}rows.push(r);}
  grid(sys,rows,m.canopy);
}
function cockpitInside(sys,m){
  const sx=4.2;blk(sys,sx-.35,sx+.15,-.05,.62,-.27,.27,m.seat);blk(sys,sx-.38,sx-.18,.6,1.02,-.2,.2,m.seat);// ACES II seat
  blk(sys,sx-.32,sx-.12,.95,1.05,-.16,.16,m.yellow);// ejection handle colour band
  blk(sys,5.2,5.45,.28,.6,-.42,.42,m.black);// instrument panel with six displays
  for(let i=0;i<6;i++){const z=-.36+i*.144;blk(sys,5.17,5.2,.34+(i%2?.12:0),.5+(i%2?.06:0),z-.06,z+.06,m.glass);}
  blk(sys,5.35,5.4,.62,.82,-.08,.08,m.glass);// HUD combiner
  cyl(sys,.03,-.1,.32,m.dark,4.75,0,8);// stick
  blk(sys,3.0,6.2,-.12,-.06,-.42,.42,m.dark);// cockpit floor
}
function radar(sys,m,stats){
  // radome = fuselage nose forward of the bulkhead
  const dome=new T.Group();dome.userData.keep=true;sys.add(dome);stats.radome=dome;
  const xs=range(NOSE,RADAR.x-.2,.12),rows=xs.map(x=>bodyRing(x,36));grid(dome,rows,m.skin,{wrap:true});
  const g=new T.Group();g.position.set(RADAR.x,0,0);g.rotation.z=RADAR.tilt;sys.add(g);
  const disk=add(g,new T.CylinderGeometry(1,1,.06,40),m.dark);disk.scale.set(RADAR.ry,1,RADAR.rz);disk.rotation.z=Math.PI/2;
  // transmit/receive modules: ~1,500 tiles on a square lattice inside the ellipse
  const pts=[],pitch=.0175;for(let y=-RADAR.ry;y<=RADAR.ry;y+=pitch)for(let z=-RADAR.rz;z<=RADAR.rz;z+=pitch)if((y/RADAR.ry)**2+(z/RADAR.rz)**2<.93)pts.push([y,z]);
  const im=new T.InstancedMesh(new T.BoxGeometry(.012,.013,.013),m.radar,pts.length),o=new T.Object3D();pts.forEach(([y,z],i)=>{o.position.set(.035,y,z);o.updateMatrix();im.setMatrixAt(i,o.matrix);});
  im.userData.system='radar';g.add(im);stats.trModules=pts.length;
  blk(sys,RADAR.x-.75,RADAR.x-.12,-.32,.22,-.3,.3,m.dark);// processor and cooling
  // bulkhead: an ellipse inside the local section
  const bk=add(sys,new T.CylinderGeometry(1,1,.05,32),m.edge,[RADAR.x-.1,-.06,0]);bk.rotation.z=Math.PI/2;bk.scale.set(.4,1,.52);
}
// ---------- stores ----------
function missile(p,m,type){
  const S=STORES[type],g=new T.Group();p.add(g);const r=S.dia/2,L=S.len;
  const body=add(g,new T.CylinderGeometry(r,r,L*.82,14),type==='aim9'?m.steel:m.white);body.rotation.z=Math.PI/2;body.position.x=-L*.05;
  const nose=add(g,new T.ConeGeometry(r,L*.14,14),type==='aim120'?m.white:m.glass);nose.rotation.z=-Math.PI/2;nose.position.x=L*.43;
  const finSet=(x,span,chord)=>{for(let k=0;k<4;k++){const f=add(g,new T.BoxGeometry(chord,span/2,.008),m.white);f.position.set(x,0,0);f.geometry.translate(0,span/4+r*.6,0);f.rotation.x=Math.PI/4+k*Math.PI/2;}};
  if(type==='aim120'){finSet(.2,S.span*.8,.3);finSet(-L*.43,S.span,.22);}
  if(type==='aim9'){finSet(L*.3,.12,.1);finSet(-L*.42,S.span,.18);}
  if(type==='gbu32'||type==='gbu39'){body.material=m.olive;nose.material=m.olive;finSet(-L*.42,S.span,.25);blk(g,-.1,.1,r,r+.05,-.04,.04,m.dark);
    if(type==='gbu39')for(const s of [1,-1])blk(g,-.4,.5,r*.2,r*.3,0,s*.02,m.dark);}
  for(const b of [L*.3,-L*.38])blk(g,b-.02,b+.02,r-.01,r+.04,-.012,.012,m.yellow);// band
  const plume=add(g,new T.ConeGeometry(r*1.4,L*.9,12,1,true),new T.MeshBasicMaterial({color:0xffb050,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false}));
  plume.rotation.z=Math.PI/2;plume.position.x=-L*.5-L*.45;plume.visible=false;plume.userData.keep=true;g.userData.plume=plume;
  const trail=add(g,new T.CylinderGeometry(r*.9,r*3,30,10,1,true),new T.MeshBasicMaterial({color:0xd8dcdc,transparent:true,opacity:.28,depthWrite:false}));
  trail.rotation.z=Math.PI/2;trail.position.x=-L*.5-16;trail.visible=false;trail.userData.keep=true;g.userData.trail=trail;
  return g;
}

// ---------- whole aircraft ----------
export function createRaptor({variant='f22'}={}){
  const root=new T.Group(),systems={},pickable=[],stats={parts:0},parts={lef:[],flap:[],ail:[],stab:[],rud:[]};
  const sys=k=>{const g=new T.Group();g.userData.system=k;root.add(g);systems[k]=g;return g;};
  for(const k of Object.keys(EXPLODE))sys(k);
  const M=k=>mats(k);
  // holes in the skin where bays and wells open
  const MB=BAY.main,SB=BAY.side,holes=(x,y,z)=>{const az=Math.abs(z),b=bodyAt(x);if(y>b.chine-.15)return false;
    return (x<MB.x0&&x>MB.x1&&az<MB.z)||(x<SB.x0&&x>SB.x1&&az>SB.z0&&az<SB.z1+.05)||(x<6.25&&x>4.75&&az<.27)||(x<-1.75&&x>-3.2&&az>1.3&&az<1.95);};
  // airframe
  const af=systems.airframe,m=M('airframe');fuselage(af,m,RADAR.x-.2,-7.55,holes);
  grid(af,[bodyRing(-7.55,40),bodyRing(-7.55,40).map(([x,y,z])=>[x,FUSE.at(-1)[4],0])],m.skin,{wrap:true});
  for(const s of [1,-1]){inletShell(af,m,s);boom(af,m,s);}
  // chine/edge strips and the dorsal spine
  for(const s of [1,-1]){const pts=range(8.6,3.2,.2).map(x=>{const b=bodyAt(x);return [x,b.chine,s*b.w];});for(let i=0;i<pts.length-1;i++)rod(af,pts[i],pts[i+1],.012,m.edge,5);}
  // gun port fairing above the starboard inlet
  const gfx=GUN.muzzle;blk(af,gfx-.25,gfx+.05,GUN.y-.02,GUN.y+.05,GUN.z-.12,GUN.z+.12,m.edge);
  // wing, tails
  const wm=M('wing');for(const s of [1,-1])wing(systems.wing,wm,s,parts);
  const tm=M('tail');for(const s of [1,-1]){stab(systems.tail,tm,s,parts);fin(systems.tail,tm,s,parts);}
  // cockpit
  canopy(systems.cockpit,M('cockpit'));cockpitInside(systems.cockpit,M('cockpit'));
  radar(systems.radar,M('radar'),stats);
  for(const s of [1,-1])duct(systems.inlet,M('inlet'),s);
  // engines and nozzles
  const engines=[1,-1].map(s=>buildEngine(systems.engine,systems.nozzle,s,stats));
  // weapons bays: interior boxes, launchers, doors, stores
  const wsys=systems.weapons,wmm=M('weapons'),doors={main:[],side:[]};
  const by=MB.y,bt=MB.y+MB.depth;
  blk(wsys,MB.x1,MB.x0,bt-.03,bt,-MB.z,MB.z,wmm.white);for(const z of [-MB.z,MB.z])blk(wsys,MB.x1,MB.x0,by,bt,z-.02,z+.02,wmm.white);for(const x of [MB.x0,MB.x1])blk(wsys,x-.02,x+.02,by,bt,-MB.z,MB.z,wmm.white);
  for(const s of [1,-1]){const zc=s*(SB.z0+SB.z1)/2;blk(wsys,SB.x1,SB.x0,SB.y-.05,SB.y+SB.h,zc-.2,zc+.2,wmm.white);}
  // main doors: bifold, hinged at the bay's outer edges
  for(const s of [1,-1]){const A=[MB.x0,by,s*MB.z],B=[MB.x1,by,s*MB.z],h=hinge(wsys,A,B);const half=MB.z/2;
    blk(h.inner,MB.x1,MB.x0,by-.03,by,s*half,s*MB.z,wmm.skin);
    const h2=hinge(h.inner,[MB.x0,by,s*half],[MB.x1,by,s*half]);blk(h2.inner,MB.x1,MB.x0,by-.03,by,s*.005,s*half,wmm.skin);
    // sawtooth ends
    for(const x of [MB.x0,MB.x1])for(let k=0;k<3;k++){const z0=s*(k*MB.z/3),z1=s*((k+1)*MB.z/3);blk(k<1.5?h2.inner:h.inner,x-.05,x+.05,by-.035,by-.028,Math.min(z0,z1),Math.max(z0,z1),wmm.edge);}
    doors.main.push({h,h2,s});}
  for(const s of [1,-1]){const zo=s*SB.z1,yb=bodyY(0,SB.z1+.05).bot;
    const h=hinge(wsys,[SB.x0,yb,zo],[SB.x1,yb,zo]),rowsD=range(SB.x0,SB.x1,.2).map(x=>range(SB.z0,SB.z1+.05,.1).map(z0=>{const z=Math.min(z0,bodyAt(x).w*.985);return [x,bodyY(x,z).bot-.006,s*z];}));grid(h.inner,rowsD,wmm.skin);
    grid(h.inner,rowsD.map(r=>r.map(([x,y,z])=>[x,y+.03,z])),wmm.white);doors.side.push({h,s,y:yb});}
  // launchers: AVEL rails above each main-bay station; trapeze arms in the side bays
  const avel=[],trap=[];
  for(const k of Object.keys(LOADOUTS))LOADOUTS[k].main.forEach(([type,x,y,z],i)=>{if(type!=='aim120')return;const a=new T.Group();a.userData.keep=true;wsys.add(a);rod(a,[x+.6,bt,z],[x+.6,y+STORES.aim120.dia/2,z],.025,wmm.steel,6);rod(a,[x-.6,bt,z],[x-.6,y+STORES.aim120.dia/2,z],.025,wmm.steel,6);avel.push({a,k,i});});
  for(const s of [1,-1]){const tr=new T.Group();tr.position.set(SIDE_STORE.x,SB.y+SB.h-.05,s*SIDE_STORE.z);tr.userData.keep=true;wsys.add(tr);
    rod(tr,[.5,0,0],[.5,-.3,0],.03,wmm.steel,6);rod(tr,[-.5,0,0],[-.5,-.3,0],.03,wmm.steel,6);blk(tr,-.8,.8,-.34,-.3,-.03,.03,wmm.steel);trap.push({g:tr,s});}
  const stores={};for(const k of Object.keys(LOADOUTS)){stores[k]=LOADOUTS[k].main.map(([type,x,y,z])=>{const g=missile(wsys,wmm,type);g.position.set(x,y,z);g.userData.home=[x,y,z];g.userData.type=type;g.userData.keep=true;return g;});}
  const aim9=trap.map(({g,s})=>{const mm=missile(g,wmm,'aim9');mm.position.set(0,-.37,0);mm.userData.home=[0,-.37,0];mm.userData.keep=true;return mm;});
  // M61A2: six barrels, a breech housing and a linkless drum
  const gun=new T.Group();gun.position.set(0,GUN.y,GUN.z);wsys.add(gun);gun.userData.keep=true;
  for(let k=0;k<6;k++){const a=k/6*TAU;rod(gun,[GUN.x0,Math.cos(a)*.055,Math.sin(a)*.055],[GUN.x1,Math.cos(a)*.055,Math.sin(a)*.055],.016,wmm.dark,6);}
  cyl(gun,.09,0,.4,wmm.dark,0,0,12).rotation.z=Math.PI/2;blk(gun,GUN.x1-.5,GUN.x1,-.12,.12,-.12,.12,wmm.dark);
  const drum=add(gun,new T.CylinderGeometry(.24,.24,.9,16),wmm.steel);drum.rotation.x=Math.PI/2;drum.position.set(GUN.x1-.75,-.05,-.55);stats.gunBarrels=6;
  // landing gear (system 'gear'): struts, wheels, doors
  const gsys=systems.gear,gm=M('gear'),legs=[];
  const leg=(x,z,r,hingeX,dir)=>{const g=new T.Group(),top=bodyY(x,z)?.bot??-.85;g.position.set(x,top+.05,z);gsys.add(g);g.userData.keep=true;
    const len=top+.05-GROUND-r;rod(g,[0,0,0],[0,-len,0],.07,gm.steel,10);rod(g,[0,-len*.3,0],[dir*.45,-.05,0],.03,gm.steel,6);
    for(const dz of r<.35?[-.13,.13]:[0]){const w=add(g,new T.CylinderGeometry(r,r,r<.35?.18:.3,18),gm.black,[0,-len,dz]);w.rotation.x=Math.PI/2;const h=add(g,new T.CylinderGeometry(r*.55,r*.55,r<.35?.19:.31,14),gm.steel,[0,-len,dz]);h.rotation.x=Math.PI/2;}
    legs.push({g,dir,len});return g;};
  leg(GEAR.nose.x,0,GEAR.nose.r,0,1);for(const s of [1,-1])leg(GEAR.main.x,s*GEAR.main.z,GEAR.main.r,0,-1);
  const gdoors=[];const door=(x0,x1,z0,z1,hz)=>{const y=(bodyY((x0+x1)/2,hz)?.bot??-.85)-.005,h=hinge(gsys,[x0,y,hz],[x1,y,hz]);
    grid(h.inner,range(x0,x1,.25).map(x=>range(Math.min(z0,z1),Math.max(z0,z1),.08).map(z=>[x,(bodyY(x,Math.min(Math.abs(z),bodyAt(x).w*.98))?.bot??-.85)-.006,z])),gm.skin);gdoors.push({h,s:Math.sign(hz)||1});};
  door(6.25,4.75,0,.27,.27);door(6.25,4.75,0,-.27,-.27);for(const s of [1,-1])door(-1.75,-3.2,s*1.3,s*1.95,s*1.95);
  // internal fuel tanks
  const fsys=systems.fuel,fm=M('fuel');for(const t of TANKS)blk(fsys,t.x1,t.x0,t.y0,t.y1,-t.z,t.z,fm.fuel);
  for(const s of [1,-1]){const P=(u,v)=>{const z=lerp(WING_TANK.z0,WING_TANK.z1,v);return [wingLE(z)-u*wingChord(z),WING.y-(z-1.85)*WING.anhedral,s*z];};foil(fsys,P,[0,1,0],(u,v)=>WING.tc*wingChord(lerp(WING_TANK.z0,WING_TANK.z1,v))*.82,WING_TANK.f0,WING_TANK.f1,0,1,fm.fuel,4,6);}
  // bake static geometry per system; moving groups (keep) are baked on their own
  const keepGroups=[];root.traverse(o=>{if(o.userData.keep&&o.isGroup)keepGroups.push(o);});
  keepGroups.reverse();for(const g of keepGroups){let s=g;while(s&&!s.userData.system)s=s.parent;stats.parts+=bake(g,pickable,s?.userData.system);g.userData.keep=true;}
  for(const k of Object.keys(systems))stats.parts+=bake(systems[k],pickable,k);
  root.traverse(o=>{if(o.isInstancedMesh){pickable.push(o);stats.parts+=0;}});
  const radome=stats.radome;delete stats.radome;stats.parts+=stats.trModules;stats.systems=Object.keys(systems).length;stats.stores=Object.values(stores).reduce((s,a)=>s+a.length,0)+aim9.length;
  // anchors for labels (centre of each system, pre-explode)
  const anchors={airframe:V(1.5,.9,0),wing:V(-2.2,.2,5.2),tail:finPoint(.4,.8,1),cockpit:V(4.8,1.2,0),radar:V(RADAR.x,.2,0),inlet:V(3.9,-.2,1.6),engine:V(-5,-.15,.72),nozzle:V(-7.9,-.15,.72),weapons:V(.2,-.9,0),gear:V(-2.35,-1.6,1.62),fuel:V(-1.5,.5,0)};
  for(const k of Object.keys(anchors))if(Array.isArray(anchors[k]))anchors[k]=V(...anchors[k]);

  function update(pose,params={}){
    radome.visible=!pose.cut&&!params.section;
    const e=pose.explode||0;for(const [k,o] of Object.entries(EXPLODE))systems[k].position.set(o[0]*e,o[1]*e,o[2]*e);
    const c=pose.ctrl||{};
    for(const {h,s} of parts.stab)h.set((c.stab||0)*s*-1);
    for(const {h,s} of parts.flap)h.set((c.flap||0)*s);
    for(const {h,s} of parts.ail)h.set((c.ail||0)*s);
    for(const {h,s} of parts.lef)h.set(-(c.lef||0)*s);
    for(const {h,s} of parts.rud)h.set((c.rud||0)*s);
    engines.forEach(E=>E.update(pose,params));
    // gear
    const gd=pose.gear||0;gsys.visible=true;for(const L of legs){L.g.visible=gd>.02;L.g.rotation.z=L.dir*(1-gd)*Math.PI/2;}for(const d of gdoors)d.h.set(-d.s*95*smooth(0,.4,gd));
    // bays
    const b=pose.bay||{main:0,side:0,trap:0,avel:0,fired:-1,store:{dx:0,dy:0,fire:false,gone:false},aim9:{dx:0,dy:0,fire:false,gone:false}},load=params.load||'aa';
    for(const d of doors.main){d.h.set(d.s*100*b.main);d.h2.set(-d.s*170*b.main);}
    for(const d of doors.side)d.h.set(-d.s*105*b.side);
    for(const [k,list] of Object.entries(stores))list.forEach((g,i)=>{const [x,y,z]=g.userData.home;g.visible=k===load;let dx=0,dy=0,fire=false,gone=false;
      if(i===b.fired&&k===load){dx=b.store.dx;dy=b.store.dy;fire=b.store.fire;gone=b.store.gone;}g.position.set(x+dx,y+dy-(i===b.fired?0:0),z);g.visible=g.visible&&!gone;g.userData.plume.visible=fire&&g.userData.type==='aim120';g.userData.trail.visible=fire&&g.userData.type==='aim120';
      if(fire&&g.userData.type==='aim120'){const f=.8+.2*Math.sin(performance.now()*.05);g.userData.plume.scale.set(1,f,1);}});
    for(const {a,k,i} of avel){a.visible=k===load;a.position.y=k===load&&i===b.fired?-.6*b.avel:0;}
    trap.forEach(({g,s},i)=>{g.position.y=SB.y+SB.h-.05-.42*b.trap;g.position.z=s*(SIDE_STORE.z+.18*b.trap);const mm=aim9[i],fired=i===0&&b.aim9.fire;mm.position.set(fired?b.aim9.dx:0,-.37,0);mm.visible=!(i===0&&b.aim9.gone);mm.userData.plume.visible=fired;mm.userData.trail.visible=fired&&b.aim9.dx>3;});
  }
  return {root,systems,pickable,stats,anchors,update,parts,engines,stores,doors};
}
