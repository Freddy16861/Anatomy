import * as T from 'three';
import {TORSO,torsoAt,torsoFront,HEART_IN_BODY,EXIT,CONTROLLER,BATTERIES,BATTERY,drivelinePath,powerCables,spline,polyLen,along,hash,frac,lerp,clamp} from './data.js';
import {V,mesh,roundedBox,cylY,loft,tube,canvasTex} from './geo.js';
import {bodyMaterials} from './materials.js';

// The patient (body mm: x = patient's left, y = up, z = anterior; origin = waist centre), shown as a standing bust
// with rib cage, lungs and diaphragm, plus everything worn outside: driveline, exit dressing, belt controller and
// two batteries in shoulder holsters. Body proportions, controller and battery sizes are 示意.
function limb(a,b,ra,rb,n=8){const pts=[],sz=[];for(let i=0;i<=n;i++){const t=i/n;pts.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]);sz.push(lerp(ra,rb,t));}
  return loft(pts,k=>({w:sz[k]*2,h:sz[k]*1.9,p:2.1}),{up:()=>[0,0,1],ring:24});}
export function createBody(){
  const M=bodyMaterials(),root=new T.Group();root.scale.setScalar(.001);
  const skin=new T.Group(),inner=new T.Group(),gear=new T.Group();root.add(skin,inner,gear);
  // --- skin: torso loft, neck, head, arms ---
  mesh(loft(TORSO.map(r=>[0,r[0],0]),k=>({w:TORSO[k][1],h:TORSO[k][2],p:2.6}),{up:()=>[0,0,1],ring:48}),M.skin,skin,{sys:'body'});
  mesh(cylY(56,110,28,62),M.skin,skin,{p:[0,530,-6],sys:'body'});const head=mesh(new T.SphereGeometry(1,40,28),M.skin,skin,{p:[0,650,4],sys:'body'});head.scale.set(78,104,94);
  for(const s of [-1,1]){mesh(new T.SphereGeometry(1,24,16),M.skin,skin,{p:[s*178,440,-4],s:[62,58,60],sys:'body'});mesh(limb([s*198,440,-6],[s*262,180,-10],50,40),M.skin,skin,{sys:'body'});mesh(limb([s*262,180,-10],[s*292,-60,46],40,31),M.skin,skin,{sys:'body'});}
  // --- inside: ribs, sternum, lungs, diaphragm ---
  for(let i=0;i<10;i++){const y=446-i*30,{w,d}=torsoAt(y),pts=[];for(const s of [-1,1]){const arc=[];for(let k=0;k<=18;k++){const a=-Math.PI/2+k/18*(Math.PI*.86),x=s*Math.cos(a)*w*.44,z=Math.sin(a)*d*.42;arc.push([x,y-14*Math.sin(a+Math.PI/2)*(i/10+.3)-6,z]);}
      mesh(tube(spline(arc,30),4.6-i*.15,40,8),M.bone,inner,{sys:'bone',shadow:false});}}
  mesh(roundedBox(30,170,10,4),M.bone,inner,{p:[0,370,torsoFront(0,370)-14],sys:'bone',shadow:false});
  for(const s of [-1,1])mesh(new T.SphereGeometry(1,28,20),M.lung,inner,{p:[s*92,350,-10],s:[78,120,82],sys:'lung',shadow:false});
  const dia=mesh(new T.SphereGeometry(150,32,16,0,Math.PI*2,0,Math.PI*.42),M.diaphragm,inner,{p:[0,128,-6],sys:'lung',shadow:false});dia.scale.set(1.05,.62,.72);
  // --- driveline: velour inside the tunnel, plain cable outside; exit dressing and anchor ---
  const D=drivelinePath(),inP=spline(D.inside,60),outP=spline(D.outside,60);
  mesh(tube(inP,3.6,90,12),M.anchor,gear,{sys:'driveline'});mesh(tube(outP,3.1,90,12),M.cableD,gear,{sys:'driveline'});
  const dress=mesh(new T.CylinderGeometry(30,30,1.6,32),M.dressing,gear,{p:[EXIT[0],EXIT[1],EXIT[2]+1.2],r:[Math.PI/2,0,0],sys:'exit',shadow:false});
  mesh(roundedBox(26,14,6,3),M.anchor,gear,{p:[-70,86,torsoFront(-70,86)+5],sys:'exit'});
  // --- belt, controller (screen drawn from the model), holsters, batteries, power cables ---
  const {w:bw,d:bd}=torsoAt(0);const ring=[];for(let i=0;i<64;i++){const a=i/64*Math.PI*2,c=Math.cos(a),s=Math.sin(a);ring.push([Math.sign(c)*Math.abs(c)**(2/2.6)*(bw/2+5),0,Math.sign(s)*Math.abs(s)**(2/2.6)*(bd/2+5)]);}mesh(loft(ring,()=>({w:8,h:38,p:4}),{closed:true,up:()=>[0,1,0],ring:12}),M.belt,gear,{sys:'controller'});
  const ctrl=new T.Group();ctrl.position.set(...CONTROLLER.c);ctrl.rotation.set(CONTROLLER.tilt*.3,CONTROLLER.tilt,0);gear.add(ctrl);
  const [cw,ch,cd]=CONTROLLER.size;mesh(roundedBox(cw,ch,cd,12),M.ctrl,ctrl,{sys:'controller'});mesh(roundedBox(cw-10,ch-10,4,6),M.ctrlDark,ctrl,{p:[0,0,cd/2],sys:'controller'});
  const screen=document.createElement('canvas');screen.width=512;screen.height=256;const sctx=screen.getContext('2d'),stex=new T.CanvasTexture(screen);stex.colorSpace=T.SRGBColorSpace;
  M.screen.map=stex;M.screen.emissiveMap=stex;M.screen.emissiveIntensity=.9;mesh(new T.PlaneGeometry(cw*.62,ch*.6),M.screen,ctrl,{p:[-cw*.1,4,cd/2+2.2],sys:'controller',shadow:false});
  for(const [x,y] of [[cw*.34,14],[cw*.34,-16]])mesh(new T.CylinderGeometry(8,8,4,20),M.ctrl,ctrl,{p:[x,y,cd/2+2],r:[Math.PI/2,0,0],sys:'controller'});
  for(const [s,mat] of [[-1,M.cableW],[1,M.cableK]])mesh(cylY(7,14,16),mat,ctrl,{p:[s*50,ch/2+6,0],sys:'controller'});mesh(cylY(6,14,16),M.ctrlDark,ctrl,{p:[18,ch/2+6,0],sys:'controller'});
  const cables=powerCables().map((P,i)=>{const S=spline(P,60);mesh(tube(S,3,90,10),i?M.cableK:M.cableW,gear,{sys:'battery'});return S;});
  const bats=BATTERIES.map((b,i)=>{const hol=new T.Group();hol.position.set(...b.c);gear.add(hol);const [x,y,z]=BATTERY.size;
    mesh(roundedBox(x+10,y*.82,z+10,8),M.holster,hol,{p:[0,-y*.1,0],sys:'battery'});
    const strap=[[0,y*.3,0],[0,y*.7,-6],[-b.side*40,190,-10],[-b.side*60,200,-80],[-b.side*20,40,-110]].map(p=>[p[0],p[1],p[2]]);mesh(tube(spline(strap,30),5,40,6),M.strap,hol,{sys:'battery'});
    const bat=new T.Group();hol.add(bat);mesh(roundedBox(x,y,z,9),M.battery,bat,{sys:'battery'});mesh(roundedBox(x-6,16,z-6,5),M.batteryCap,bat,{p:[0,-y/2-4,0],sys:'battery'});
    const leds=[0,1,2,3].map(k=>mesh(new T.BoxGeometry(6,4,2),M.ledOn,bat,{p:[-13+k*9,y*.32,z/2+1],sys:'battery'}));return {hol,bat,leds,home:bat.position.clone()};});
  // --- power particles: battery → controller → pump ---
  const N=90,dots=new T.InstancedMesh(new T.SphereGeometry(3.4,8,6),M.power,N),q=new T.Object3D();dots.frustumCulled=false;gear.add(dots);
  const lines=[...cables.map(c=>[...c].reverse()),[...outP].reverse(),[...inP].reverse()],L=lines.map(polyLen);
  function drawScreen(d){const x=sctx,w=512,h=256;x.fillStyle='#0d1a16';x.fillRect(0,0,w,h);x.fillStyle='#7dffb0';x.font='600 30px monospace';x.fillText('HeartMate 3',22,40);
    x.font='600 64px monospace';x.fillStyle='#e8fff2';x.fillText(`${d.rpm}`,22,118);x.font='500 22px monospace';x.fillStyle='#9fd8bf';x.fillText('RPM',22+d.rpm.length*39,118);
    x.font='500 26px monospace';x.fillStyle='#e8fff2';x.fillText(`FLOW ${d.flow} L/min`,22,170);x.fillText(`PI ${d.pi}   ${d.w} W`,22,212);
    if(d.alarm){x.fillStyle='#ff6a4a';x.font='700 24px monospace';x.fillText(d.alarm,290,40);}stex.needsUpdate=true;}
  drawScreen({rpm:'5400',flow:'5.9',pi:'1.8',w:'3.8'});
  function update({time=0,share=[.5,.5],pull=0,flowOn=1}={}){
    bats.forEach((b,i)=>{const k=i===1?pull:0;b.bat.position.copy(b.home).add(V(0,150*k,40*k));b.leds.forEach((l,j)=>l.material=k>.5||j>(i===1?2:3)?M.ledOff:M.ledOn);});
    let n=0;const per=Math.floor(N/lines.length);lines.forEach((P,li)=>{const on=li<2?share[li]>0:true;for(let k=0;k<per;k++,n++){if(!on||!flowOn){q.scale.setScalar(0);}else{q.position.set(...along(P,frac(hash(k*5+li*31)+time*.35*120/L[li])));q.scale.setScalar(li<2?.5+share[li]:1);}q.updateMatrix();dots.setMatrixAt(n,q.matrix);}});
    for(;n<N;n++){q.scale.setScalar(0);q.updateMatrix();dots.setMatrixAt(n,q.matrix);}dots.instanceMatrix.needsUpdate=true;dots.visible=flowOn>0;}
  let skinKey=-1;function setSkin(a,organs=true){if(a!==skinKey){skinKey=a;M.skin.opacity=a;M.skin.depthWrite=a>.95;M.skin.needsUpdate=true;}inner.visible=organs;}
  const anchors={controller:[CONTROLLER.c[0]-60,CONTROLLER.c[1]+60,CONTROLLER.c[2]+20],battery:[BATTERIES[0].c[0]-50,BATTERIES[0].c[1]+80,BATTERIES[0].c[2]+20],exit:[EXIT[0]-20,EXIT[1]+10,EXIT[2]+10]};
  const anchor=k=>root.localToWorld(V(...anchors[k]));
  const meshes=[];gear.traverse(o=>{if(o.isMesh&&o.userData.system)meshes.push(o);});
  return {root,skin,inner,gear,M,update,setSkin,drawScreen,anchor,dots,bats,all:()=>meshes,heartAt:HEART_IN_BODY};
}
