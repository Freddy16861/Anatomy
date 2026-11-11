import * as T from 'three';
import {PUMP,spline,add,scale,sub,norm,len,along,polyLen} from './data.js';
import {V,mesh,tube,lathe,extrude,bake,highlighter} from './geo.js';
import {pumpMaterials} from './materials.js';

// HeartMate 3 pump (pump mm: origin on the apical cuff seat, +y along the axis away from the heart). The envelope
// (50.3 mm × 55.8 mm incl. the inflow cannula) is published; the internals follow the published description —
// central inflow, hollow levitated rotor with blades on top, stator around a thin titanium wall, volute, tangential
// outflow — with 示意 sizes. `bench` builds the free-standing copy with a short graft stub and driveline tail.
const closed=pts=>[...pts,pts[0]];
export const EXPLODE={cuff:[0,-74,0],inflow:[0,-48,0],housing:[0,-26,0],stator:[0,-4,0],rotor:[0,24,0],cover:[0,50,0],graft:[18,50,0],driveline:[-26,-26,26]};
function vane(){const s=new T.Shape(),n=14,a=[],b=[];for(let i=0;i<=n;i++){const t=i/n,r=10.6+8.2*t,th=-.95*t*t-.1*t;a.push([r*Math.cos(th),r*Math.sin(th)]);const w=.9+.5*Math.sin(Math.PI*t);b.push([(r)*Math.cos(th+w/r),(r)*Math.sin(th+w/r)]);}
  s.moveTo(...a[0]);a.slice(1).forEach(p=>s.lineTo(...p));b.reverse().forEach(p=>s.lineTo(...p));s.closePath();return s;}
export function graftTube(P,M,parent,{relief=40,sys='graft'}={}){const g=new T.Group();parent.add(g);
  mesh(tube(P,PUMP.graftR,Math.max(40,P.length*2),20),M.graft,g,{sys,shadow:false});
  // articulated bend relief: rings along the first `relief` mm
  const L=polyLen(P);for(let d=4;d<relief;d+=4.5){const c=along(P,d/L),n=along(P,(d+1)/L),r=mesh(new T.TorusGeometry(PUMP.graftR+1.6,1.5,8,24),M.relief,g,{p:c,sys});r.quaternion.setFromUnitVectors(V(0,0,1),V(...norm(sub(n,c))));}
  return g;}
export function createPump({bench=true}={}){
  const M=pumpMaterials(),root=new T.Group(),hl=highlighter(),groups={},C=PUMP;
  const sys=k=>{const g=new T.Group();g.userData={system:k,offset:V(...EXPLODE[k])};root.add(g);groups[k]=g;return g;};
  // --- apical cuff: felt sewing ring + titanium lock ring with a lever ---
  const cuff=sys('cuff');mesh(new T.TorusGeometry(17.5,4.6,14,48),M.felt,cuff,{p:[0,-1.4,0],r:[Math.PI/2,0,0],sys:'cuff'});
  mesh(lathe(closed([[11.4,-.5],[15.6,-.5],[15.6,3.4],[11.4,3.4]]),48),M.ti,cuff,{sys:'cuff'});mesh(new T.BoxGeometry(9,2.4,4),M.tiDark,cuff,{p:[17.4,1.6,0],sys:'cuff'});
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2;mesh(new T.TorusGeometry(1.4,.35,6,10),M.tiDark,cuff,{p:[Math.cos(a)*21.6,-1.4,Math.sin(a)*21.6],r:[0,-a,0],sys:'cuff'});}
  // --- inflow cannula: sintered titanium outside, polished lip ---
  const inflow=sys('inflow');mesh(lathe(closed([[C.cannula.ri,C.cannula.y[0]+1],[C.cannula.ri+.8,C.cannula.y[0]],[C.cannula.ro,C.cannula.y[0]+.6],[C.cannula.ro,C.cannula.y[1]],[C.cannula.ri,C.cannula.y[1]]]),48),M.sinter,inflow,{sys:'inflow'});
  // --- housing: lower titanium shell around the motor, central bore wall ---
  const housing=sys('housing');mesh(lathe(closed([[10,2],[20,2],[23.8,3.2],[C.R,6],[C.R,22],[23.3,22],[23.3,6.5],[20,4],[10,4]]),64),M.ti,housing,{sys:'housing'});
  mesh(lathe(closed([[C.bore,2],[10,2],[10,15],[C.bore,15]]),48),M.tiInner,housing,{sys:'housing'});
  // --- stator: blood-gap titanium can, 12 teeth with copper coils, back iron, position sensors ---
  const stator=sys('stator');mesh(lathe(closed([[C.can.ri,13],[C.can.ro,13],[C.can.ro,26],[C.can.ri,26]]),64),M.tiInner,stator,{sys:'stator'});
  mesh(lathe(closed([[21.6,14],[23.1,14],[23.1,26],[21.6,26]]),64),M.iron,stator,{sys:'stator'});
  const coils=[];for(let i=0;i<C.stator.teeth;i++){const a=i/C.stator.teeth*Math.PI*2,g=new T.Group();g.rotation.y=-a;stator.add(g);
    mesh(new T.BoxGeometry(3.4,10,2.6),M.iron,g,{p:[20.1,20,0],sys:'stator'});const c=mesh(new T.BoxGeometry(2.2,11.6,4.6),M.copper,g,{p:[20.4,20,0],sys:'stator',keep:true});c.userData.angle=a;coils.push(c);}
  for(let i=0;i<4;i++){const a=(i+.5)/4*Math.PI*2;mesh(new T.CylinderGeometry(1.3,1.3,2,12),M.sensor,stator,{p:[Math.cos(a)*20.4,12.6,Math.sin(a)*20.4],sys:'stator'});}
  // --- rotor: hollow magnet ring, four curved blades on top (spins; levitation offset) ---
  const rotorG=sys('rotor'),rotor=new T.Group();rotor.userData.dynamic=true;rotorG.add(rotor);
  mesh(lathe(closed([[C.rotor.ri,C.rotor.y[0]+.6],[C.rotor.ri+.6,C.rotor.y[0]],[C.rotor.ro-.6,C.rotor.y[0]],[C.rotor.ro,C.rotor.y[0]+.6],[C.rotor.ro,C.rotor.y[1]-.6],[C.rotor.ro-.6,C.rotor.y[1]],[C.rotor.ri+.6,C.rotor.y[1]],[C.rotor.ri,C.rotor.y[1]-.6]]),64),M.magnet,rotor,{sys:'rotor'});
  for(let i=0;i<C.rotor.blades;i++){const v=mesh(extrude(vane(),C.rotor.blade[1]-C.rotor.blade[0]),M.blade,rotor,{p:[0,(C.rotor.blade[0]+C.rotor.blade[1])/2,0],r:[Math.PI/2,0,0],sys:'rotor'});v.rotation.z=i/C.rotor.blades*Math.PI*2;}
  // --- cover with volute and tangential outflow port ---
  const cover=sys('cover');mesh(lathe(closed([[23.3,22],[C.R,22],[C.R,28.5],[24,33],[18,35.4],[8,35.8],[.01,35.8],[.01,33.8],[8,33.8],[17,33.4],[21.9,31.2],[23.3,27]]),64),M.ti,cover,{sys:'cover'});
  const vol=[];for(let i=0;i<=40;i++){const t=i/40,a=-1.32+t*Math.PI*1.75;vol.push([21*Math.cos(a+Math.PI),28.6,21*Math.sin(a+Math.PI)]);}
  vol.push([4,28.4,-20.5]);mesh(new T.TubeGeometry(new T.CatmullRomCurve3(vol.map(p=>V(...p))),80,2.2,12,false),M.tiInner,cover,{sys:'cover'});
  const pa=V(...C.port.a),pb=V(...C.port.b),pd=pb.clone().sub(pa);const port=mesh(new T.CylinderGeometry(C.port.r,C.port.r,pd.length(),32,1,true),M.ti,cover,{p:pa.clone().add(pb).multiplyScalar(.5).toArray(),sys:'cover'});port.quaternion.setFromUnitVectors(V(0,1,0),pd.clone().normalize());port.material=M.ti;
  const collar=mesh(new T.CylinderGeometry(C.port.r+1.6,C.port.r+1.6,6,32),M.tiDark,cover,{p:pb.toArray(),sys:'cover'});collar.quaternion.copy(port.quaternion);
  // --- outflow graft stub and driveline (bench) / boot only (in situ: the body draws the rest) ---
  const dd=C.drive.d,dp=C.drive.p,drive=sys('driveline');const boot=mesh(new T.CylinderGeometry(3.4,5.2,12,20),M.boot,drive,{p:add(dp,scale(dd,6)),sys:'driveline'});boot.quaternion.setFromUnitVectors(V(0,1,0),V(...dd));
  if(bench){const graft=sys('graft');graftTube(spline([C.port.b,add(C.port.b,[24,0,0]),add(C.port.b,[46,6,2]),add(C.port.b,[62,22,6]),add(C.port.b,[68,44,8])],40),M,graft);
    const P=spline([add(dp,scale(dd,12)),add(dp,scale(dd,30)),add(dp,add(scale(dd,46),[0,-14,0])),add(dp,add(scale(dd,52),[0,-40,0])),add(dp,add(scale(dd,46),[0,-66,8]))],40);
    mesh(tube(P.slice(0,24),3.6,40,14),M.velour,drive,{sys:'driveline'});mesh(tube(P.slice(22),3.1,30,12),M.cable,drive,{sys:'driveline'});}
  else groups.graft=null;
  // blood-gap highlight ring (between rotor and can) and the cut-face blood fill
  const gapRing=mesh(lathe(closed([[C.rotor.ro+.02,C.rotor.y[0]],[C.can.ri-.02,C.rotor.y[0]],[C.can.ri-.02,C.rotor.y[1]],[C.rotor.ro+.02,C.rotor.y[1]]]),96),M.gap,root,{shadow:false});gapRing.userData.dynamic=true;
  for(const g of Object.values(groups))if(g){g.userData.home=g.position.clone();bake(g);}
  const meshes=[];root.traverse(o=>{if(o.isMesh&&o.userData.system){o.userData.base=o.material;meshes.push(o);}});
  const coilHot=[M.copper.clone(),M.copper.clone()];coilHot.forEach(m=>{m.emissive=new T.Color(0xff7a2a);m.emissiveIntensity=0;});
  for(const c of coils){c.userData.base=coilHot[Math.cos(c.userData.angle)>0?0:1];c.material=c.userData.base;}
  let clip=[],sel=null;const cuts=m=>!['driveline','graft'].includes(m.userData.system);
  const clipMat=(m,mat)=>{const want=cuts(m)?clip:[];if(mat.clippingPlanes!==want){mat.clippingPlanes=want;mat.needsUpdate=true;}return mat;};
  function setClip(planes){clip=planes;for(const m of meshes){clipMat(m,m.material);clipMat(m,m.userData.base);}for(const m of [M.gap])m.clippingPlanes=planes;}
  function select(k){if(k===sel)return;sel=k;for(const m of meshes)m.material=clipMat(m,k&&m.userData.system===k&&!m.userData.base.emissiveIntensity?hl(m.userData.base):m.userData.base);}
  // x: radial rotor offset (mm, already exaggerated by the caller); coil: control force −1…1 (which side pushes)
  function update({explode=0,rpm=0,time=0,x=0,gapGlow=0,coil=0}={}){for(const g of Object.values(groups))if(g)g.position.copy(g.userData.home).addScaledVector(g.userData.offset,explode);
    rotor.rotation.y=-time*rpm/60*Math.PI*2/30;rotor.position.x=x;M.gap.opacity=.75*gapGlow;gapRing.visible=gapGlow>.01&&explode<.05;
    coilHot[0].emissiveIntensity=Math.max(0,coil)*2.2;coilHot[1].emissiveIntensity=Math.max(0,-coil)*2.2;}
  const anchors={cuff:[-21,-2,8],inflow:[-11,-14,6],housing:[-25,10,6],stator:[-23,20,6],rotor:[-17,22,6],cover:[-18,34,8],graft:[60,40,6],driveline:[-30,-30,40]};
  function anchor(k){const g=groups[k],p=V(...anchors[k]);if(g)p.add(g.position.clone().sub(g.userData.home));return root.localToWorld(p);}
  return {root,M,update,select,setClip,anchor,all:()=>meshes,groups,rotor,coils,gapRing};
}
