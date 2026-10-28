import * as T from 'three';
import {N1,EXPLODE,STACK,PUBLIC,THREAD,electrodeDepths,lerp,smooth} from './data.js';
import {V,cylY,lathe,mesh,bake,extrude,highlighter} from './geo.js';
import {implantMaterials} from './materials.js';

// The four-eared flange outline (mm). Ears sit at 45° like the official photo.
function flangeShape(){
  const s=new T.Shape(),n=160,ears=[1,3,5,7].map(k=>k*Math.PI/4);
  for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;let r=N1.cap.r;for(const e of ears){const d=Math.atan2(Math.sin(a-e),Math.cos(a-e));r=Math.max(r,N1.cap.r+(N1.earR-N1.cap.r)*Math.exp(-((d/.16)**2))*1.08);}
    const x=Math.cos(a)*r,y=Math.sin(a)*r;i?s.lineTo(x,y):s.moveTo(x,y);}
  for(const e of ears){const h=new T.Path(),R=N1.earR-1.4;h.absarc(Math.cos(e)*R,Math.sin(e)*R,N1.earHole,0,Math.PI*2,true);s.holes.push(h);}
  return s;
}
export const earPoints=()=>[1,3,5,7].map(k=>{const a=k*Math.PI/4,R=N1.earR-1.4;return [Math.cos(a)*R,N1.cap.flange+1.1,Math.sin(a)*R];});

// Thread path for the fan display: ribbon exits the side gap toward +x, then the strands spread.
// Returns points along strand i (0..63) for spread f (0 = bundle like the photo, 1 = fanned out).
export function fanStrand(i,f,n=18){
  const t=(i+.5)/PUBLIC.threads-.5,pts=[],x0=N1.R+.6,y0=N1.ribbon.z;
  for(let k=0;k<=n;k++){const u=k/n,x=x0+u*(22+6*f),spread=t*lerp(9,30,f)*smooth(0,1,u)**1.2;
    pts.push([x,y0-u*u*lerp(4,1.5,f)-Math.abs(t)*u*f*3,t*N1.ribbon.w*.95+spread*(1-.2*u)]);}
  return pts;
}

export function createN1({threads=true,scale=1}={}){
  const M=implantMaterials(),root=new T.Group(),parts={},pickable=[],hi=highlighter(),meshes=[];
  root.scale.setScalar(scale);
  const part=k=>{const g=new T.Group();g.userData={system:k,offset:V(0,EXPLODE[k],0)};root.add(g);parts[k]=g;return g;};
  const add=(geo,mat,g,o={})=>{const m=mesh(geo,mat,g,{...o,sys:g.userData.system});meshes.push(m);return m;};

  // 06 base — thin frosted plate
  {const g=part('base');add(cylY(N1.base.r,N1.base.z1-N1.base.z0,64),M.base,g,{p:[0,(N1.base.z0+N1.base.z1)/2,0]});
    add(lathe([[N1.base.r,N1.base.z1],[N1.base.r-.3,N1.base.z1+.18],[N1.base.r-.9,N1.base.z1+.18]],64),M.capEdge,g);}
  // 04 PCB with chips (示意 layout)
  {const g=part('pcb'),h=N1.pcb.z1-N1.pcb.z0;add(cylY(N1.pcb.r,h,64),M.pcb,g,{p:[0,(N1.pcb.z0+N1.pcb.z1)/2,0]});
    for(const [x,z,w,d] of N1.chips){add(new T.BoxGeometry(w,.55,d),M.chip,g,{p:[x,N1.pcb.z1+.27,z]});add(new T.BoxGeometry(w*.6,.06,d*.6),M.die,g,{p:[x,N1.pcb.z1+.57,z]});}
    for(let i=0;i<26;i++){const a=i*2.4,r=3+((i*37)%50)/10;add(new T.BoxGeometry(.6,.3,.35),M.cap0402,g,{p:[Math.cos(a)*r,N1.pcb.z1+.15,Math.sin(a)*r],r:[0,a,0]});}
    add(new T.BoxGeometry(3.4,.5,5.6),M.chip,g,{p:[6.6,N1.pcb.z0-.1,0]}); // thread connector under the board edge
    bake(g);}
  // 03 battery, power electronics and antenna: steel ring, coin cell, flex board, copper antenna arc
  {const g=part('battery'),{r,z0,z1}=N1.battery;
    add(lathe([[r-.7,z0],[r,z0],[r,z1],[r-.7,z1],[r-.7,z0]],64),M.ring,g);
    add(cylY(r-.75,.7,64),M.flex,g,{p:[0,z0+.35,0]});
    add(lathe([[0,z0+.75],[r-1.3,z0+.75],[r-1.05,z0+.95],[r-1.05,z1-.35],[r-1.3,z1-.1],[0,z1-.1]],64),M.cell,g);
    add(lathe([[r-2.6,z1-.1],[r-2.4,z1-.05],[r-2.4,z1-.05]],64),M.ring,g);
    const arc=new T.TorusGeometry(r+.06,.12,6,48,Math.PI*1.1);arc.rotateX(Math.PI/2);add(arc,M.copper,g,{p:[0,z0+1.3,0],r:[0,.6,0]});
    for(let i=0;i<10;i++){const a=Math.PI*1.25+i*.12;add(new T.BoxGeometry(.9,.5,.6),M.chip,g,{p:[Math.cos(a)*(r-1.6),z0+.4,Math.sin(a)*(r-1.6)],r:[0,-a,0]});}
    bake(g);}
  // 02 charging coil and ferrite: black puck, logo top, winding notch
  {const g=part('coil'),{r,z0,z1}=N1.coil,h=z1-z0;
    const side=add(cylY(r,h-.25,72),M.coilSide,g,{p:[0,z0+(h-.25)/2,0]});
    add(new T.CircleGeometry(r,72),M.coilTop,g,{p:[0,z1-.25+.001,0],r:[-Math.PI/2,0,Math.PI/2]});
    add(cylY(r*.98,.25,72),M.ferrite,g,{p:[0,z0-.1,0]});
    add(new T.BoxGeometry(1.1,1,1.3),M.cap0402,g,{p:[0,z0+.5,r-.4]});
    side.userData.keep=true;bake(g);}
  // 01 enclosure top: clear polymer — skirt, flange with four ears, low dome
  {const g=part('cap'),{r,skirtR,z0,flange,z1}=N1.cap;
    add(lathe([[skirtR-.45,z0],[skirtR,z0],[skirtR,flange],[skirtR-.45,flange],[skirtR-.45,z0]],72),M.cap,g);
    const fl=extrude(flangeShape(),1.6,.3);fl.rotateX(-Math.PI/2);add(fl,M.cap,g,{p:[0,flange+.5,0]});
    add(lathe([[r-.2,flange+1.5],[r-.5,z1-.45],[r-1.6,z1-.08],[r*.6,z1],[0,z1]],72),M.cap,g);
    for(const [x,y,z] of earPoints())add(new T.TorusGeometry(N1.earHole+.15,.12,8,24),M.capEdge,g,{p:[x,y+.4,z],r:[Math.PI/2,0,0]});}
  // 05 threads: ribbon paddle under the PCB, then 64 strands through the side gap
  let strands=null,pads=null;
  {const g=part('threads');
    const pad=new T.BoxGeometry(N1.R+1.2,.12,N1.ribbon.w);add(pad,M.film,g,{p:[(N1.R+1.2)/2-.6,N1.ribbon.z,0]});
    if(threads){strands=new T.Mesh(new T.BufferGeometry(),M.thread);strands.userData.system='threads';strands.userData.dynamic=true;g.add(strands);meshes.push(strands);
      pads=new T.InstancedMesh(new T.BoxGeometry(.16,.06,.16),M.electrode,PUBLIC.electrodes);pads.userData.system='threads';pads.userData.dynamic=true;g.add(pads);meshes.push(pads);}}
  pickable.push(...meshes);

  // Strands are thin flat ribbons rebuilt only when the spread changes.
  let lastF=-1;const dummy=new T.Object3D();
  function setFan(f){if(!strands||Math.abs(f-lastF)<1e-4)return;lastF=f;
    const pos=[],w=.05,depths=electrodeDepths();let pi=0;
    for(let i=0;i<PUBLIC.threads;i++){const pts=fanStrand(i,f).map(p=>V(...p)),curve=new T.CatmullRomCurve3(pts),N=24,L=curve.getLength();
      for(let k=0;k<N;k++){const a=curve.getPoint(k/N),b=curve.getPoint((k+1)/N);pos.push(a.x,a.y,a.z-w,b.x,b.y,b.z-w,a.x,a.y,a.z+w,b.x,b.y,b.z-w,b.x,b.y,b.z+w,a.x,a.y,a.z+w);}
      // 16 pads near the tip; spacing exaggerated ×5 so they read at this size (示意)
      depths.forEach((d,j)=>{const u=1-(THREAD.depth-d)*5/L;const p=curve.getPoint(Math.max(0,u));dummy.position.copy(p);dummy.position.y+=.05;dummy.updateMatrix();pads.setMatrixAt(pi++,dummy.matrix);});}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.computeVertexNormals();strands.geometry.dispose();strands.geometry=geo;pads.instanceMatrix.needsUpdate=true;}
  setFan(0);
  const homes=Object.fromEntries(Object.entries(parts).map(([k,g])=>[k,g.position.clone()]));
  function update({open=0,explode=0,fan=0}={}){
    for(const [k,g] of Object.entries(parts)){g.position.copy(homes[k]).addScaledVector(g.userData.offset,explode);}
    parts.cap.position.y+=open*6*(1-explode);parts.threads.position.x+=explode*3;setFan(fan);}
  function select(key){for(const m of meshes){const base=m.userData.base||(m.userData.base=m.material);m.material=key&&m.userData.system===key?hi(base):base;}}
  // Cutaway: clip every implant material at the x = 0 plane (front half removed).
  const plane=new T.Plane(new T.Vector3(0,0,-1),0);
  function setCut(on){for(const m of Object.values(M)){m.clippingPlanes=on?[plane]:[];m.clipShadows=true;m.needsUpdate=true;}for(const m of meshes)if(m.userData.base){m.userData.base.clippingPlanes=on?[plane]:[];}plane.constant=0;}
  function anchor(k){const g=parts[k];g.updateMatrixWorld(true);const b=new T.Box3().setFromObject(g);const c=b.getCenter(new T.Vector3());c.x=b.max.x;return c;}
  return {root,parts,M,update,select,setCut,anchor,pickable,plane,setFan};
}
