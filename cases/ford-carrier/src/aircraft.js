import * as T from 'three';
import {V,V2,add,blk,cyl,rod,mergeParts,mats} from './kit.js';
import {AIRCRAFT} from './data.js';
// Carrier aircraft built from public dimensions (length, span, folded span, height). Origin: main-gear contact
// point on the deck, nose toward +x. Shapes are simplified; proportions follow manufacturer three-views.

const keys=['jet','jetDark','glass','black','white','dark','steel','radar'];
const proxy=Object.fromEntries(keys.map(k=>[k,new T.MeshBasicMaterial({name:k})]));
// Fuselage loft: sections [x, half-width, half-height, centre y], superellipse rings.
function fuselage(p,secs,mat,n=18,e=2.4){
  const pos=[],idx=[];
  for(const [x,w,h,y] of secs)for(let j=0;j<n;j++){const a=j/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a);pos.push(x,y+Math.sign(s)*h*Math.abs(s)**(2/e),Math.sign(c)*w*Math.abs(c)**(2/e));}
  for(let i=0;i<secs.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;idx.push(a,b,b+n,a,b+n,a+n);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return add(p,g,mat);
}
// Flat panel from an (x, z) outline at height y, thickness t; mirrored to port when mirror is set.
function panel(p,pts,y,t,mat,mirror=true){
  const out=[];for(const sgn of mirror?[1,-1]:[1]){const s=new T.Shape(pts.map(([x,z])=>V2(x,-z*sgn)));const g=new T.ExtrudeGeometry(s,{depth:t,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,y-t/2,0);out.push(add(p,g,mat));}
  return out;
}
// Vertical fin from an (x, y) outline, canted outward by angle at z = ±zc.
function fins(p,pts,zc,cant,mat,t=.12){
  for(const sgn of [1,-1]){const s=new T.Shape(pts.map(([x,y])=>V2(x,y)));const g=new T.ExtrudeGeometry(s,{depth:t,bevelEnabled:false});g.translate(0,-pts[0][1],-t/2);
    const m=add(p,g,mat,[0,pts[0][1],zc*sgn]);m.rotation.x=-cant*sgn;}
}
const wheel=(p,x,z,r,m)=>{const w=add(p,new T.CylinderGeometry(r,r,r*.7,16),m.black,[x,r,z]);w.rotation.x=Math.PI/2;};
function gear(p,nose,mainZ,r,m,h=1.5){wheel(p,nose,.18,r*.75,m);wheel(p,nose,-.18,r*.75,m);rod(p,[nose,r*.75,0],[nose,h,0],.07,m.steel);
  for(const z of [mainZ,-mainZ]){wheel(p,0,z,r,m);rod(p,[0,r,z],[0,h,z*.8],.1,m.steel);}}
// Wing with an outer panel hinged at z = fold; folded panels stand near vertical.
function foldWing(p,inner,outer,fold,y,t,mat,folded,ang=Math.PI*.47){
  panel(p,inner,y,t,mat);
  for(const sgn of [1,-1]){const h=new T.Group();h.position.set(0,y,fold*sgn);p.add(h);h.rotation.x=folded?-ang*sgn:0;
    const s=new T.Shape(outer.map(([x,z])=>V2(x,-(z-fold)*sgn)));const g=new T.ExtrudeGeometry(s,{depth:t,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,-t/2,0);add(h,g,mat);}
}
function hornet(p,m,folded,growler){
  fuselage(p,[[-8.9,.95,.55,1.95],[-7.2,1.45,.75,1.98],[-3,1.6,.85,2.02],[0,1.55,.9,2.02],[3,1.15,.86,2.1],[5,.76,.74,2.15],[7,.55,.55,2.06],[8.6,.28,.28,1.96],[9.4,.04,.04,1.9]],m.jet);
  const c=add(p,new T.SphereGeometry(1,20,12),m.glass,[4.4,2.78,0]);c.scale.set(2.1,.5,.55);
  foldWing(p,[[5.5,.9],[1,1.6],[-.88,4.66],[-3.84,4.66],[-4.2,1.5]],[[-.88,4.66],[-2.2,6.81],[-3.6,6.81],[-3.84,4.66]],4.66,2.0,.18,m.jet,folded);
  panel(p,[[-5.8,1.2],[-7.4,3.4],[-8.5,3.4],[-8.8,1.2]],1.9,.12,m.jet);
  fins(p,[[-4.8,2.6],[-7.6,4.85],[-8.6,4.85],[-8.5,2.6]],1.35,.35,m.jet);
  for(const z of [1.35,-1.35])blk(p,.2,2.8,1.3,2.0,z-.42,z+.42,m.jetDark);
  for(const z of [.55,-.55]){const n=add(p,new T.CylinderGeometry(.42,.48,.7,16),m.dark,[-9.05,1.95,z]);n.rotation.z=Math.PI/2;}
  for(const z of [3.1,-3.1]){const tk=add(p,new T.CapsuleGeometry(.33,3.8,6,12),m.jetDark,[.5,1.3,z]);tk.rotation.z=Math.PI/2;blk(p,0,1.2,1.4,1.95,z-.06,z+.06,m.jetDark);}
  if(growler)for(const z of [6.7,-6.7]){const pd=add(p,new T.CapsuleGeometry(.22,2.4,6,10),m.white,[-2.6,2.0,z]);pd.rotation.z=Math.PI/2;}
  gear(p,6.3,1.6,.42,m);
  rod(p,[-6.6,1.2,0],[-7.6,.5,0],.06,m.dark);
}
function lightning(p,m,folded){
  fuselage(p,[[-7.3,.55,.5,1.85],[-6,1.25,.72,1.9],[-3,1.95,.82,1.95],[0,2.05,.88,1.96],[2.5,1.7,.85,2.0],[4.5,1.0,.75,2.1],[6.5,.55,.5,2.0],[8.4,.04,.04,1.86]],m.jetDark,18,2.9);
  const c=add(p,new T.SphereGeometry(1,20,12),m.glass,[3.7,2.72,0]);c.scale.set(1.85,.48,.5);
  foldWing(p,[[2,1.9],[-.81,4.735],[-4.48,4.735],[-4.6,1.9]],[[-.81,4.735],[-2.6,6.55],[-4.4,6.55],[-4.48,4.735]],4.735,1.95,.2,m.jetDark,folded);
  panel(p,[[-4.8,1.5],[-6.4,3.6],[-7.4,3.6],[-7.4,1.5]],1.9,.12,m.jetDark);
  fins(p,[[-3.4,2.6],[-5.4,4.45],[-6.5,4.45],[-6.2,2.6]],1.5,.44,m.jetDark);
  const n=add(p,new T.CylinderGeometry(.58,.66,1.1,18),m.dark,[-7.6,1.85,0]);n.rotation.z=Math.PI/2;
  gear(p,6.0,1.9,.4,m);
}
function hawkeye(p,m,folded){
  fuselage(p,[[-8.8,.45,.75,2.4],[-6,.9,1.1,2.15],[-2,1.25,1.35,2.05],[2,1.25,1.35,2.05],[5,1.1,1.2,1.95],[7.2,.85,.85,1.8],[8.8,.05,.05,1.55]],m.jet);
  const c=add(p,new T.SphereGeometry(1,16,10),m.glass,[6.4,2.65,0]);c.scale.set(1.3,.55,.9);
  // Sto-wing: outer panels swing aft and stand on edge alongside the fuselage.
  panel(p,[[1.6,1],[1.45,4.47],[-1.25,4.47],[-1.4,1]],3.4,.32,m.jet);blk(p,-1.4,1.6,3.25,3.55,-1,1,m.jet);
  for(const sgn of [1,-1]){const h=new T.Group();h.position.set(-1.2,3.4,4.47*sgn);p.add(h);const w=new T.Group();h.add(w);
    if(folded){h.rotation.y=sgn*Math.PI/2;w.rotation.z=-Math.PI/2*.9;}
    const s=new T.Shape([[2.8,0],[2.3,7.81],[.7,7.81],[0,0]].map(([x,z])=>V2(x,-z*sgn)));const g=new T.ExtrudeGeometry(s,{depth:.28,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,-.14,0);add(w,g,m.jet);}
  for(const z of [3,-3]){const nc=add(p,new T.CylinderGeometry(.7,.55,6,14),m.jet,[0,2.75,z]);nc.rotation.z=Math.PI/2;
    for(let k=0;k<8;k++){const g=new T.BoxGeometry(.1,2,.24);g.translate(0,1,0);const b=add(p,g,m.dark,[3.15,2.75,z]);b.rotation.x=k/8*Math.PI*2;}}
  const dome=add(p,new T.CylinderGeometry(3.66,3.66,.76,40),m.white,[-2.4,5.7,0]);add(p,new T.CylinderGeometry(3.68,3.68,.22,40),m.dark,[-2.4,5.7,0]);
  for(const x of [-1.4,-3.4])rod(p,[x,3.2,0],[x,5.4,0],.18,m.jet);
  panel(p,[[-7.2,0],[-7.2,3.9],[-8.8,3.9],[-8.8,0]],2.7,.16,m.jet,true);
  for(const z of [1.5,3.9,-1.5,-3.9]){const s=new T.Shape([[0,0],[-.6,2.5],[-1.5,2.5],[-1.6,0]].map(([x,y])=>V2(x,y)));const g=new T.ExtrudeGeometry(s,{depth:.12,bevelEnabled:false});add(p,g,m.jet,[-7.2,2.7,z-.06]);}
  gear(p,7.4,3,.45,m,2.6);
}
function seahawk(p,m,folded){
  fuselage(p,[[-3.6,.4,.6,1.9],[-2,1.1,1.05,1.75],[1,1.2,1.1,1.7],[3,1.1,.95,1.6],[4.6,.75,.7,1.45],[5.5,.05,.05,1.35]],m.jet);
  fuselage(p,[[-10,.18,.3,2.6],[-6,.3,.4,2.3],[-3.4,.5,.55,2.1]],m.jet,12);
  const c=add(p,new T.SphereGeometry(1,16,10),m.glass,[3.8,2.0,0]);c.scale.set(1.2,.6,.95);
  blk(p,-10.3,-9.6,2.3,4,-.1,.1,m.jet);cyl(p,.3,2.8,3.4,m.dark,.3,0);cyl(p,.45,3.4,3.8,m.steel,.3,0);
  for(let k=0;k<4;k++){const a=folded?Math.PI+(k-1.5)*.08:k*Math.PI/2+.4,g=new T.BoxGeometry(8.2,.1,.54);g.translate(4.1,0,0);const b=add(p,g,m.dark,[.3,3.77+(folded?k*.12:0),0]);b.rotation.y=a;}
  for(let k=0;k<4;k++){const b=add(p,new T.BoxGeometry(.18,1.65,.06),m.dark,[-10.2,2.9,.45]);b.geometry.translate(0,.82,0);b.rotation.z=k*Math.PI/2;}
  for(const z of [1.4,-1.4])wheel(p,-.3,z,.38,m);wheel(p,-7.6,0,.25,m);
}
const builders={fa18e:(p,m,f)=>hornet(p,m,f,false),ea18g:(p,m,f)=>hornet(p,m,f,true),f35c:lightning,e2d:hawkeye,mh60:seahawk};
const cache=new Map();
function shared(type,folded){
  const k=type+folded;if(!cache.has(k)){const g=new T.Group();builders[type](g,proxy,folded);cache.set(k,mergeParts(g).map(({mat,geo})=>({key:mat.name,geo})));}
  return cache.get(k);
}
// One aircraft: meshes share geometry per type; materials come from the owning system so selection can tint them.
export function makeAircraft(type,{folded=false,sys='airwing'}={}){
  const g=new T.Group(),m=mats(sys);g.userData.type=type;
  for(const {key,geo} of shared(type,folded)){const mesh=new T.Mesh(geo,m[key]);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.system=sys;g.add(mesh);}
  return g;
}
export const AIRCRAFT_TYPES=[...Object.keys(AIRCRAFT),'mh60'];
export const triangles=type=>shared(type,false).reduce((s,{geo})=>s+geo.attributes.position.count/3,0);
