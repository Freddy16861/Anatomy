import * as T from 'three';
import {MODULE,CONSOLE,spline,along,hash,frac,add,scale} from './data.js';
import {V,mesh,roundedBox,cylY,tube,lathe,extrude,bake,highlighter} from './geo.js';
import {moduleMaterials,satColor} from './materials.js';

// HLS Module Advanced 7.0 (mm, docked frame: x to the viewer's right facing the module, y up, z out of the console).
// Diamond housing, red spine, top gas cap, bottom nozzles and the clear pump dome follow the official photos; sizes
// are scaled off them with the 255 mm console as the ruler (推测). Fibres are drawn ~7× thicker than real (示意).
const h=MODULE.side/Math.SQRT2;
function diamond(r=8,inset=0){const a=h-inset,s=new T.Shape(),pts=[[0,a],[a,0],[0,-a],[-a,0]];
  for(let i=0;i<4;i++){const p=pts[i],q=pts[(i+1)%4],o=pts[(i+3)%4],d1=[(o[0]-p[0]),(o[1]-p[1])],d2=[(q[0]-p[0]),(q[1]-p[1])],l1=Math.hypot(...d1),l2=Math.hypot(...d2);
    const a1=[p[0]+d1[0]/l1*r,p[1]+d1[1]/l1*r],a2=[p[0]+d2[0]/l2*r,p[1]+d2[1]/l2*r];i?s.lineTo(...a1):s.moveTo(...a1);s.quadraticCurveTo(p[0],p[1],...a2);}
  s.closePath();return s;}
function ring(outer,inner){const s=diamond(8,outer);const hole=diamond(6,inner);s.holes.push(new T.Path(hole.getPoints(40).reverse()));return s;}
// One curved impeller vane in the x–y plane.
function vane(){const s=new T.Shape();s.moveTo(9,-1.5);s.quadraticCurveTo(24,6,36,2);s.lineTo(36,-1.5);s.quadraticCurveTo(24,2,9,-4.5);s.closePath();return s;}
// Blood path for one particle: inlet → pump eye → rim → through the fibre pack → bottom-corner collector → outlet.
export function bloodPath(i){const a=hash(i)*Math.PI*2,b=(hash(i+71)-.5)*2.6-Math.PI/2,P=MODULE.ports,o=P.artOut;
  const pts=[add(P.venIn.p,scale(P.venIn.d,40)),P.venIn.p,[-60,-6,52],[-18,-3,8],[0,0,-14],[36*Math.cos(a),36*Math.sin(a),-16],[40*Math.cos(b),40*Math.sin(b)+10,40],[(h-30)*.7*Math.cos(b),(h-30)*.7*Math.sin(b),66],[0,-h+18,84],o.p,add(o.p,scale(o.d,60))];
  return spline(pts,90);}
export const PARTICLES=160;

export function createModule(){
  const M=moduleMaterials(),root=new T.Group(),hl=highlighter();root.position.set(...CONSOLE.moduleC);root.rotation.y=Math.PI;
  const groups={},sys=(k,off=[0,0,0])=>{const g=new T.Group();g.userData={system:k,offset:V(...off)};root.add(g);(groups[k]||=[]).push(g);return g;};
  const [z0,z1]=MODULE.depth;
  // --- shell: clear diamond cover with red frames, red spine, label ---
  const cover=sys('shell',[0,0,150]),spine=sys('shell');
  mesh(extrude(diamond(10),z1-z0-6),M.clear,cover,{p:[0,0,(z0+z1)/2+3],sys:'shell',shadow:false});
  mesh(extrude(ring(0,9),6),M.red,cover,{p:[0,0,z1-3],sys:'shell'});mesh(extrude(ring(0,9),6),M.red,spine,{p:[0,0,z0+3],sys:'shell'});
  for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;mesh(new T.BoxGeometry(5,MODULE.side-14,z1-z0-6),M.clearEdge,cover,{p:[Math.cos(a)*(h/Math.SQRT2-2.5),Math.sin(a)*(h/Math.SQRT2-2.5),(z0+z1)/2+3],r:[0,0,a],sys:'shell',shadow:false});}
  const [sw,sh,sd]=MODULE.spine;mesh(roundedBox(sw,sh,sd,8),M.red,spine,{p:[0,0,-6+sd/2-20],sys:'shell'});
  for(let i=0;i<7;i++)mesh(new T.BoxGeometry(sw+3,3,sd*.7),M.redDark,spine,{p:[0,-60-i*7,-6+sd/2-20],sys:'shell'});
  mesh(new T.PlaneGeometry(sd-12,84),M.label,spine,{p:[sw/2+.6,30,-6+sd/2-20],r:[0,Math.PI/2,0],sys:'shell',shadow:false});mesh(new T.PlaneGeometry(sd-12,12),M.stripe,spine,{p:[sw/2+.7,-18,-6+sd/2-20],r:[0,Math.PI/2,0],sys:'shell',shadow:false});
  // --- pump: clear dome at the back, impeller with its magnet ring (spins) ---
  const pump=sys('pump',[0,0,-110]);mesh(lathe([[0,MODULE.pumpZ[0]],[30,MODULE.pumpZ[0]],[44,MODULE.pumpZ[0]+8],[MODULE.pumpR,-10],[MODULE.pumpR,6],[50,12]].map(([r,y])=>[r,y]),48),M.clear,pump,{r:[Math.PI/2,0,0],sys:'pump',shadow:false});
  const imp=new T.Group();imp.position.set(0,0,-18);imp.userData.dynamic=true;pump.add(imp);
  mesh(new T.CylinderGeometry(MODULE.impR,MODULE.impR,2.5,48),M.impeller,imp,{r:[Math.PI/2,0,0],p:[0,0,-6],sys:'pump'});mesh(new T.CylinderGeometry(9,12,12,24),M.impeller,imp,{r:[Math.PI/2,0,0],sys:'pump'});
  for(let i=0;i<6;i++){const v=mesh(extrude(vane(),9),M.impeller,imp,{p:[0,0,0],r:[0,0,i/6*Math.PI*2],sys:'pump'});v.userData.keep=true;}
  mesh(new T.TorusGeometry(28,4.5,10,40),M.magnet,imp,{p:[0,0,-10],sys:'pump'});
  // inlet channel from the venous port to the pump eye
  mesh(tube([MODULE.ports.venIn.p,[-60,-6,52],[-18,-3,8],[0,0,-10]],8,40,14),M.clearEdge,pump,{sys:'pump',shadow:false});
  // --- fibre pack: heat-exchanger mats (amber) then oxygenation mats (white), crossed layer by layer ---
  const lay=(z,along,mat,parent,key)=>{const pitch=5.2,r=1.5,list=[];for(let c=-h+12;c<=h-12;c+=pitch){const L=2*(h-10-Math.abs(c));if(L>8)list.push([c,L]);}
    const im=new T.InstancedMesh(new T.CylinderGeometry(r,r,1,8,1,true),mat,list.length),q=new T.Object3D();
    list.forEach(([c,L],i)=>{q.position.set(along?0:c,along?c:0,z);q.rotation.set(0,0,along?Math.PI/2:0);q.scale.set(1,L,1);q.updateMatrix();im.setMatrixAt(i,q.matrix);});
    im.castShadow=im.receiveShadow=true;im.userData.system=key;im.userData.keep=true;parent.add(im);return list.length;};
  const hx=sys('hx',[0,0,60]),fib=sys('fibers',[0,0,108]);let nF=0,nH=0;
  [42,46.5,51].forEach((z,i)=>nH+=lay(z,i%2===0,M.hxFiber,hx,'hx'));for(let i=0;i<8;i++)nF+=lay(MODULE.fiber.hx[1]+3+i*4,i%2===1,M.fiber,fib,'fibers');
  mesh(extrude(diamond(6,8),1),M.waterVol,hx,{p:[0,0,46.5],sys:'hx',shadow:false}).scale.z=12;
  // --- ports and sensors ---
  const P=MODULE.ports,ports=sys('ports');const portTube=(k,col,sens)=>{const g=new T.Group();g.userData={system:'ports',offset:V(...P[k].d).multiplyScalar(60)};root.add(g);groups.ports.push(g);
    const a=P[k].p,b=add(a,scale(P[k].d,46));mesh(tube([a,add(a,scale(P[k].d,23)),b],8.5,20,16),M.clearEdge,g,{sys:'ports',shadow:false});
    const c=add(a,scale(P[k].d,46)),m=mesh(new T.CylinderGeometry(9.5,9.5,9,24),col,g,{p:c,sys:'ports'});m.quaternion.setFromUnitVectors(V(0,1,0),V(...P[k].d));
    const sp=add(a,scale(P[k].d,22)),s=mesh(roundedBox(26,24,30,4),M.probe,g,{p:[sp[0],sp[1]+(sens?2:0),sp[2]],sys:'ports'});s.quaternion.setFromUnitVectors(V(1,0,0),V(...P[k].d));
    mesh(cylY(3.4,14,12),M.white,g,{p:[sp[0],sp[1]+15,sp[2]],sys:'ports'});mesh(cylY(4.2,5,12),k==='venIn'?M.blue:M.yellow,g,{p:[sp[0],sp[1]+24,sp[2]],sys:'ports'});return g;};
  portTube('venIn',M.blue,true);portTube('artOut',M.red,false);
  mesh(cylY(3.5,16,12),M.white,ports,{p:[52,62,72],sys:'ports'});mesh(cylY(4.5,6,12),M.yellow,ports,{p:[52,72,72],sys:'ports'});
  // --- gas: red cap on top (sweep in), nozzle at the bottom (out); water nozzles belong to the heat exchanger ---
  const gas=sys('gas',[0,70,0]),gasOut=sys('gas',[0,-60,0]);
  mesh(cylY(17,28,32),M.red,gas,{p:[0,P.gasIn.p[1]-14,P.gasIn.p[2]],sys:'gas'});mesh(cylY(8,10,20),M.redDark,gas,{p:[0,P.gasIn.p[1]+2,P.gasIn.p[2]],sys:'gas'});
  mesh(new T.BoxGeometry(26,26,40),M.gasVol,gas,{p:[0,h-14,48],sys:'gas',shadow:false}).rotation.z=Math.PI/4;
  mesh(cylY(9,30,20),M.red,gasOut,{p:[0,P.gasOut.p[1]+14,P.gasOut.p[2]],sys:'gas'});mesh(new T.BoxGeometry(26,26,40),M.gasVol,gasOut,{p:[0,-h+14,48],sys:'gas',shadow:false}).rotation.z=Math.PI/4;
  const water=sys('hx',[0,-60,0]);for(const k of ['waterIn','waterOut'])mesh(cylY(7.5,34,20),M.red,water,{p:[P[k].p[0],P[k].p[1]+16,P[k].p[2]],sys:'hx'});
  for(const k of Object.keys(groups))for(const g of groups[k]){g.userData.home=g.position.clone();bake(g);}
  const meshes=[];root.traverse(o=>{if(o.isMesh&&o.userData.system){o.userData.base=o.material;meshes.push(o);}});
  // blood filling the pack while the circuit runs (the real module looks deep red in use)
  const fill=mesh(extrude(diamond(8,12),z1-z0-16),M.bloodA,root,{p:[0,0,(z0+z1)/2+2],shadow:false});fill.material=M.bloodA.clone();fill.material.transparent=true;fill.material.opacity=.72;fill.material.depthWrite=false;fill.userData.dynamic=true;fill.visible=false;
  // --- blood particles inside the module (cut view) ---
  const paths=Array.from({length:PARTICLES},(_,i)=>bloodPath(i));
  const dots=new T.InstancedMesh(new T.SphereGeometry(3.6,8,6),new T.MeshStandardMaterial({roughness:.4,emissive:0x220000}),PARTICLES);dots.userData.dynamic=true;dots.visible=false;root.add(dots);
  const q=new T.Object3D(),col=new T.Color();
  let clip=[];
  function update(s={},time=0){const e=s.explode||0;fill.visible=!!s.filled;for(const k of Object.keys(groups))for(const g of groups[k])g.position.copy(g.userData.home).addScaledVector(g.userData.offset,e);
    imp.rotation.z=-time*(s.rpm||0)/60*Math.PI*2/40;
    dots.visible=(s.flow||0)>.01;if(dots.visible){const sp=(s.op?.Q||4.5)/4.5*.09;for(let i=0;i<PARTICLES;i++){const u=frac(hash(i+13)+time*sp*(.8+.4*hash(i+5))),pt=along(paths[i],u);q.position.set(...pt);q.scale.setScalar(s.flow);q.updateMatrix();dots.setMatrixAt(i,q.matrix);dots.setColorAt(i,satColor(u<.52?.66:lerpSat(u),col));}
      dots.instanceMatrix.needsUpdate=true;dots.instanceColor.needsUpdate=true;}}
  const lerpSat=u=>.66+.34*Math.min(1,(u-.52)/.18);
  let sel=null;const cuts=m=>['shell','fibers','hx','pump'].includes(m.userData.system);const clipMat=(m,mat)=>{const want=cuts(m)?clip:[];if(mat.clippingPlanes!==want){mat.clippingPlanes=want;mat.needsUpdate=true;}return mat;};
  function select(k){if(k===sel)return;sel=k;for(const m of meshes)m.material=clipMat(m,k&&m.userData.system===k&&m.userData.base.isMeshStandardMaterial?hl(m.userData.base):m.userData.base);}
  // Section: clip shell, fibres, heat exchanger and pump (ports and gas stay whole).
  function setClip(planes){clip=planes;for(const m of meshes){clipMat(m,m.material);clipMat(m,m.userData.base);}}
  const anchors={pump:[0,-30,-30],hx:[-40,40,48],fibers:[40,40,80],shell:[0,h+10,90],ports:[-120,10,64],gas:[0,150,42]};
  function anchor(k){const g=groups[k][0],p=V(...anchors[k]).add(g.position.clone().sub(g.userData.home));return root.localToWorld(p);}
  return {root,M,update,select,setClip,anchor,all:()=>meshes,counts:{fibers:nF,hx:nH},imp,dots};
}
