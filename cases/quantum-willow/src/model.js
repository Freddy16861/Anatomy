import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {STAGES,CANS,CAN_WALL,FRAME,PTR,PUMP,COND,ROD_ANGLES,rodRadius,DIL,FINGER,SHIELD,PKG,CHIP,CLUSTER,ATTEN,SYSTEMS,STRETCH,
  lines,ampSites,CHIP_LAYOUT,chipXZ,TAU,clamp,lerp} from './data.js';
const V=(...p)=>new T.Vector3(...p);
export const PKG_OUT=16;   // cm the package slides out of the shield when it is opened
const smooth01=t=>t*t*(3-2*t);

export function canvasTex(w,h,draw,repeat=false){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t;}
export function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}

// Two clipping planes for the shields only: the lab floor (cans sink into it when lowered) and the optional half-section.
export const FLOOR=new T.Plane(new T.Vector3(0,1,0),-.05);
export const CUT=new T.Plane(new T.Vector3(0,0,-1),1000);
export const setCut=on=>{CUT.constant=on?0:1000;};

const BASE={
  steel:{color:0xa9b0b4,metalness:.85,roughness:.32},
  alu:{color:0xc4c8cb,metalness:.8,roughness:.38},
  dark:{color:0x2b3034,metalness:.5,roughness:.45},
  gold:{color:0xdcae52,metalness:1,roughness:.22},
  copper:{color:0xc47b4a,metalness:1,roughness:.28},
  silver:{color:0xd3d6d8,metalness:.95,roughness:.18},
  black:{color:0x16181a,metalness:.25,roughness:.55},
  blue:{color:0x26385e,metalness:.35,roughness:.45},
  coax:{color:0xb8bec2,metalness:.9,roughness:.3},
  g10:{color:0xc9b98a,metalness:.05,roughness:.6},
  si:{color:0xb7b9c4,metalness:.75,roughness:.2},
  die:{color:0x1c1f26,metalness:.55,roughness:.18},
  pcb:{color:0xbfc4c7,metalness:.85,roughness:.28},
  indium:{color:0xd9dde2,metalness:.95,roughness:.25},
  mu:{color:0x6c7277,metalness:.7,roughness:.42}
};
const registry=new Map();   // system → every material it owns (for selection tint)
const own=(sys,m)=>{m.userData.system=sys;if(!registry.has(sys))registry.set(sys,[]);registry.get(sys).push(m);return m;};
const sysMats=new Map();
export function mats(sys){
  if(!sysMats.has(sys)){const o={};for(const [k,v] of Object.entries(BASE))o[k]=own(sys,new T.MeshStandardMaterial({...v}));sysMats.set(sys,o);}
  return sysMats.get(sys);
}

// ---------- primitive helpers ----------
const add=(p,geo,mat,pos=[0,0,0])=>{const m=new T.Mesh(geo,mat);m.position.set(...pos);p.add(m);return m;};
const cyl=(p,r,y0,y1,mat,x=0,z=0,seg=32)=>add(p,new T.CylinderGeometry(r,r,y1-y0,seg),mat,[x,(y0+y1)/2,z]);
const cbox=(p,x,z,w,d,y0,y1,mat)=>add(p,new T.BoxGeometry(w,y1-y0,d),mat,[x,(y0+y1)/2,z]);
const ring=(p,r0,r1,y0,y1,mat,seg=72)=>{const s=new T.Shape();s.absarc(0,0,r1,0,TAU);const h=new T.Path();h.absarc(0,0,r0,0,TAU,true);s.holes.push(h);const g=new T.ExtrudeGeometry(s,{depth:y1-y0,bevelEnabled:false,curveSegments:seg});g.rotateX(-Math.PI/2);g.translate(0,y0,0);return add(p,g,mat);};
const tube=(p,pts,r,mat,seg=64,closed=false)=>add(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>a.isVector3?a:V(...a)),closed,'catmullrom',.1),seg,r,10,closed),mat);
const UNIT_BOX=new T.BoxGeometry(1,1,1),UNIT_CYL=new T.CylinderGeometry(.5,.5,1,12),UNIT_CYL_HI=new T.CylinderGeometry(.5,.5,1,24),UNIT_BALL=new T.SphereGeometry(.5,8,6);
// Instanced parts from [x,y,z,sx,sy,sz,ry,rx,rz].
function inst(p,geo,mat,list){const m=new T.InstancedMesh(geo,mat,list.length),o=new T.Object3D();list.forEach((a,i)=>{o.position.set(a[0],a[1],a[2]);o.scale.set(a[3]??1,a[4]??1,a[5]??1);o.rotation.set(a[7]??0,a[6]??0,a[8]??0);o.updateMatrix();m.setMatrixAt(i,o.matrix);});m.userData.keep=true;m.userData.system=mat.userData.system;m.castShadow=m.receiveShadow=true;p.add(m);return m;}

// Merge static meshes per material inside a group (keeps detail, cuts draw calls).
function flatten(group){
  const by=new Map(),meshes=[];group.updateMatrixWorld(true);const inv=group.matrixWorld.clone().invert();
  const walk=o=>{for(const c of [...o.children]){if(c.userData.keep)continue;if(c.isMesh&&!c.isInstancedMesh)meshes.push(c);else if(!c.isMesh)walk(c);}};walk(group);
  for(const o of meshes){const g=o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)),flat=g.index?g.toNonIndexed():g;
    for(const k of Object.keys(flat.attributes))if(!['position','normal','uv'].includes(k))flat.deleteAttribute(k);
    if(!flat.attributes.uv)flat.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(flat.attributes.position.count*2),2));
    if(!by.has(o.material))by.set(o.material,[]);by.get(o.material).push(flat);o.parent.remove(o);}
  const prune=o=>{for(const c of [...o.children])if(!c.isMesh&&!c.userData.keep){prune(c);if(!c.children.length)o.remove(c);}};prune(group);
  return [...by].map(([mat,geos])=>({mat,geo:mergeGeometries(geos)}));
}
function bake(group){
  let parts=0;group.traverse(o=>{if(o.isMesh)parts+=o.isInstancedMesh?o.count:1;});
  for(const {mat,geo} of flatten(group)){const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;m.userData.system=mat.userData.system;group.add(m);}
  return parts;
}

// ---------- drawn textures (no copied artwork) ----------
// The qubit face: transmon crosses, couplers and readout resonators, from CHIP_LAYOUT.
function qubitFaceTex(){return canvasTex(1024,1024,(x,w,h)=>{x.fillStyle='#c9ccd6';x.fillRect(0,0,w,h);const s=w/CHIP.die,cx=w/2,cy=h/2;
  x.strokeStyle='rgba(60,70,90,.35)';x.lineWidth=1;for(let i=0;i<64;i++){x.beginPath();x.moveTo(0,i*16);x.lineTo(w,i*16);x.stroke();}
  for(const [a,b] of CHIP_LAYOUT.edges){const [ax,az]=chipXZ(CHIP_LAYOUT.qubits[a]),[bx,bz]=chipXZ(CHIP_LAYOUT.qubits[b]);x.strokeStyle='#8a5a2c';x.lineWidth=5;x.beginPath();x.moveTo(cx+ax*s,cy+az*s);x.lineTo(cx+bx*s,cy+bz*s);x.stroke();}
  for(const q of CHIP_LAYOUT.qubits){const [qx,qz]=chipXZ(q),X=cx+qx*s,Y=cy+qz*s;x.strokeStyle='#5d6680';x.lineWidth=2;x.beginPath();for(let k=0;k<6;k++)x.lineTo(X+12+k*3,Y+(k%2?-9:9));x.stroke();}
  });}
function baseFaceTex(){return canvasTex(1024,1024,(x,w,h)=>{x.fillStyle='#b9bcc4';x.fillRect(0,0,w,h);const r=rng(5);
  x.strokeStyle='rgba(120,90,50,.55)';x.lineWidth=3;for(let i=0;i<120;i++){const a=i/120*TAU,R=w*.47;x.beginPath();x.moveTo(w/2+Math.cos(a)*R,h/2+Math.sin(a)*R);x.lineTo(w/2+Math.cos(a)*w*.33,h/2+Math.sin(a)*h*.33);x.stroke();}
  x.strokeStyle='rgba(80,90,110,.6)';x.lineWidth=2;for(let i=0;i<18;i++){const y0=200+i*35;x.beginPath();let px=230;x.moveTo(px,y0);for(let k=0;k<16;k++){px+=36;x.lineTo(px,y0+(k%2?14:0));}x.stroke();}
  x.fillStyle='rgba(35,45,70,.75)';x.font='600 30px "Segoe UI",Arial';x.fillText('Google Quantum AI · Willow',w*.29,h*.86);x.font='400 20px monospace';x.fillText('RECONSTRUCTION · NOT AN OFFICIAL DRAWING',w*.27,h*.9);
  for(let i=0;i<40;i++){x.fillStyle=`rgba(40,120,200,${.15+r()*.2})`;x.fillRect(r()<.5?20:w-60,r()*h,40,4);}});}
function labelTex(text,sub){return canvasTex(512,128,(x,w,h)=>{x.fillStyle='#1b1d20';x.fillRect(0,0,w,h);x.fillStyle='#e8e4d8';x.font='700 44px "Segoe UI",Arial';x.fillText(text,24,62);x.font='400 22px monospace';x.fillStyle='#9aa0a4';x.fillText(sub,24,100);});}

// ---------- the refrigerator ----------
export function createFridge(){
  const root=new T.Group(),stageG=STAGES.map((s,i)=>{const g=new T.Group();g.userData.stage=i;root.add(g);return g;});
  const S=k=>STAGES.find(s=>s.key===k),sy=i=>STAGES[i].y,bot=i=>STAGES[i].y-STAGES[i].t;
  const L=lines(),A=ampSites();let parts=0;
  const plateMats=[];

  // ---- 01 room-temperature plate, top dome, frame ----
  {const m=mats('rt'),g=stageG[0],s=STAGES[0];
    cyl(g,s.r,bot(0),sy(0),m.steel,0,0,96);ring(g,s.r-.6,s.r+1.4,bot(0)-1.2,bot(0),m.steel);
    // dome with feedthrough ports
    const D=FRAME.dome;cyl(g,D.r,D.y0,D.y1,m.alu,0,0,96);ring(g,D.r,D.r+1.2,D.y0,D.y0+1.2,m.steel);cyl(g,D.r-6,D.y1,D.y1+.8,m.steel,0,0,96);
    for(let c=0;c<6;c++){const a=c*TAU/6,x=Math.cos(a)*24,z=Math.sin(a)*24;if(c===0||c===3)continue;cyl(g,4.2,D.y1,D.y1+3,m.steel,x,z);cyl(g,5.2,D.y1+3,D.y1+3.8,m.steel,x,z);cyl(g,3.6,D.y1+3.8,D.y1+7,m.black,x,z);}
    for(let i=0;i<24;i++){const a=i/24*TAU;cyl(g,.45,D.y0+1.2,D.y0+1.9,m.steel,Math.cos(a)*(D.r+.6),Math.sin(a)*(D.r+.6),12);}
    for(let i=0;i<36;i++){const a=i/36*TAU;cyl(g,.4,bot(0)-1.6,bot(0)-1.2,m.steel,Math.cos(a)*(s.r+.4),Math.sin(a)*(s.r+.4),10);}
    // KF ports for gauges and the gas handling, a pressure gauge head
    for(const [x,z] of [[-22,-26],[20,28],[-30,10]]){cyl(g,1.6,D.y1,D.y1+5,m.steel,x,z,20);cyl(g,2.4,D.y1+5,D.y1+5.5,m.steel,x,z,20);}
    cbox(g,-22,-26,4,4,D.y1+5.5,D.y1+9,m.black);
    // frame (aluminium extrusion) with the beams the plate hangs from
    const f=mats('rt'),H=FRAME.half,P=FRAME.post;
    for(const sx of [-1,1])for(const sz of [-1,1]){cbox(root,sx*H,sz*H,P,P,0,FRAME.top,f.alu);cbox(root,sx*H,sz*H,12,12,0,1,f.dark);}
    for(const y of [FRAME.top-5,bot(0)-6]){for(const s2 of [-1,1]){cbox(root,0,s2*H,2*H,P,y,y+5,f.alu);cbox(root,s2*H,0,P,2*H,y,y+5,f.alu);}}
    for(const s2 of [-1,1])cbox(root,0,s2*(s.r+3.5),2*H,4,bot(0)-1,bot(0)+1.5,f.alu);
    for(const a of [45,135,225,315].map(d=>d*Math.PI/180))cbox(root,Math.cos(a)*(s.r+5),Math.sin(a)*(s.r+5),6,6,bot(0)-6,bot(0),f.dark);
    // cable trays from the dome ports to the electronics (off to the side)
    for(let c=1;c<6;c++){if(c===3)continue;const a=c*TAU/6,x=Math.cos(a)*24,z=Math.sin(a)*24;tube(g,[[x,D.y1+7,z],[x,D.y1+16,z],[x*1.2,FRAME.top-1,z*1.2],[x*1.4,FRAME.top+6,-H]],1.9,m.black,40);}
  }
  // ---- 02 pulse-tube cooler: head above the dome, two stages down to 50 K and 4 K ----
  const spans=[];  // vertical members that stretch between stages: {x,z,r,a:[stage,dy],b:[stage,dy],mat,sys,hi}
  {const m=mats('ptr'),g=stageG[0],D=FRAME.dome,{x,z}=PTR;
    cyl(g,PTR.head.r,D.y1,PTR.head.y1,m.steel,x,z,40);cyl(g,PTR.head.r+1,PTR.head.y1,PTR.head.y1+1.5,m.steel,x,z,40);cbox(g,x+9,z,7,8,PTR.head.y1-10,PTR.head.y1,m.dark);
    tube(g,[[x+12,PTR.head.y1-4,z],[x+22,PTR.head.y1-2,z+4],[x+40,FRAME.top+4,z+30],[x+60,FRAME.top+6,z+60]],1.1,m.steel,40);
    tube(g,[[x+12,PTR.head.y1-7,z],[x+24,PTR.head.y1-6,z-4],[x+42,FRAME.top+3,z-28],[x+62,FRAME.top+5,z-60]],1.1,m.steel,40);
    spans.push({x,z,r:PTR.r1,a:[0,-STAGES[0].t],b:[1,0],mat:m.steel,hi:true},{x,z,r:PTR.r2,a:[1,-STAGES[1].t],b:[2,0],mat:m.steel,hi:true});
    for(const dz of [-1,1])spans.push({x:x+2.3,z:z+dz*1.6,r:.55,a:[0,-STAGES[0].t],b:[1,0],mat:m.steel},{x:x+1.8,z:z+dz*1.2,r:.4,a:[1,-STAGES[1].t],b:[2,0],mat:m.steel});
    // cold heads: copper flanges with braids to the plates
    const fl=(i,r)=>{const gg=stageG[i];cyl(gg,r,bot(i)-2.4,bot(i),m.copper,x,z,40);for(let k=0;k<6;k++){const a=k/6*TAU;tube(gg,[[x+Math.cos(a)*r*.7,bot(i)-1.8,z+Math.sin(a)*r*.7],[x+Math.cos(a)*(r+3),bot(i)-1.4,z+Math.sin(a)*(r+3)],[x+Math.cos(a)*(r+5),bot(i)-.2,z+Math.sin(a)*(r+5)]],.28,m.copper,16);}};
    fl(1,4.6);fl(2,3.1);}
  // ---- 03 plates and support rods ----
  {const m=mats('plates');
    STAGES.forEach((s,i)=>{if(i===0)return;const g=stageG[i],pm=own('plates',new T.MeshStandardMaterial({...BASE.gold}));plateMats[i]=pm;
      // plate with holes for the pulse tube and pumping line drawn as dark rings
      cyl(g,s.r,bot(i),sy(i),pm,0,0,128);ring(g,s.r-1,s.r,sy(i),sy(i)+.25,pm,128);
      for(let k=0;k<24;k++){const a=k/24*TAU;cyl(g,.35,sy(i),sy(i)+.3,m.steel,Math.cos(a)*(s.r-.55),Math.sin(a)*(s.r-.55),10);}
      // thermometer and heater on every cold plate
      cbox(g,-s.r*.55,s.r*.42,1.6,1.0,sy(i),sy(i)+.6,m.gold);cbox(g,-s.r*.55,s.r*.42,.6,.4,sy(i)+.6,sy(i)+.9,m.black);cbox(g,s.r*.5,-s.r*.5,2.2,1.2,sy(i),sy(i)+.4,m.copper);
      if(i<STAGES.length-1)for(const a of ROD_ANGLES){const r=rodRadius(i);spans.push({x:Math.cos(a)*r,z:Math.sin(a)*r,r:i===0?.9:.55,a:[i,-s.t],b:[i+1,0],mat:i<2?m.steel:m.g10});}
      if(i<STAGES.length-1)for(const a of ROD_ANGLES){const r=rodRadius(i);cyl(stageG[i+1],1.2,sy(i+1),sy(i+1)+.5,m.gold,Math.cos(a)*r,Math.sin(a)*r,16);}});
    for(const a of ROD_ANGLES){const r=rodRadius(0);spans.push({x:Math.cos(a)*r,z:Math.sin(a)*r,r:.9,a:[0,-STAGES[0].t],b:[1,0],mat:m.steel});}}
  // ---- 04 dilution unit: pumping line, condensing line, still, heat exchangers, mixing chamber ----
  {const m=mats('dilution'),gs=stageG[3],gc=stageG[4],gm=stageG[5];
    for(let i=0;i<3;i++)spans.push({x:PUMP.x,z:PUMP.z,r:PUMP.r,a:[i,-STAGES[i].t],b:[i+1,0],mat:m.steel,hi:true});
    cyl(stageG[0],PUMP.r,FRAME.dome.y1,FRAME.dome.y1+16,m.steel,PUMP.x,PUMP.z,40);tube(stageG[0],[[PUMP.x,FRAME.dome.y1+15,0],[PUMP.x-4,FRAME.dome.y1+20,0],[PUMP.x-30,FRAME.dome.y1+21,0],[-75,FRAME.dome.y1+21,0]],PUMP.r,m.steel,48);
    for(let i=0;i<3;i++)spans.push({x:COND.x,z:COND.z,r:COND.r,a:[i,-STAGES[i].t],b:[i+1,0],mat:m.copper});
    // 4 K condenser coil and the still
    tube(stageG[2],Array.from({length:40},(_,k)=>[COND.x+Math.cos(k*.8)*.9,bot(2)-.6-k*.1,COND.z+Math.sin(k*.8)*.9]),.22,m.copper,160);
    const St=DIL.still;cyl(gs,St.r,St.y0,St.y1,m.copper,0,0,48);cyl(gs,St.r+.4,St.y1-.6,St.y1,m.copper,0,0,48);cyl(gs,St.r+.4,St.y0,St.y0+.5,m.copper,0,0,48);
    tube(gs,[[-St.r,103,0],[-7,103,0],[PUMP.x,103.5,0],[PUMP.x,bot(3)-.1,0]],1.6,m.steel,24);cyl(gs,2.2,bot(3)-3.6,bot(3),m.steel,PUMP.x,0,24);
    tube(gs,Array.from({length:50},(_,k)=>{const a=k*.5;return [Math.cos(a)*(St.r+.35),St.y0+.6+k*.12,Math.sin(a)*(St.r+.35)];}),.18,m.copper,200);
    tube(gs,[[COND.x,bot(3),COND.z],[COND.x,St.y1+.3,COND.z],[St.r+.3,St.y1-1,1]],.22,m.copper,24);
    cbox(gs,0,St.r+.6,1.2,.8,104,105.4,m.black);
    // continuous heat exchanger (helix) above the cold plate, step exchangers below it
    const C=DIL.chx;tube(gc,Array.from({length:C.turns*24+1},(_,k)=>{const a=k/24*TAU;return [Math.cos(a)*C.r,C.y1-(C.y1-C.y0)*k/(C.turns*24),Math.sin(a)*C.r];}),.32,m.silver,C.turns*48);
    cyl(gc,.5,C.y0,St.y0,m.silver,0,0,16);
    const P=DIL.steps;for(let k=0;k<P.n;k++){const y0=P.y1-(k+1)*(P.y1-P.y0)/P.n;cyl(gc,P.r,y0,y0+P.h,m.silver,0,0,40);cyl(gc,P.r+.25,y0+P.h-.25,y0+P.h,m.silver,0,0,40);}
    cyl(gc,.45,P.y0,bot(4),m.silver,.9,0,16);cyl(gc,.45,P.y0,bot(4),m.silver,-.9,0,16);
    const M=DIL.mc;cyl(gm,M.r,M.y0,M.y1,m.silver,0,0,48);cyl(gm,M.r+.5,M.y1-.6,M.y1,m.silver,0,0,48);for(const sx of [-1,1])cyl(gm,.45,M.y1,M.y1+1.2,m.silver,sx*.9,0,16);
    for(let k=0;k<8;k++){const a=k/8*TAU;cyl(gm,.25,M.y1,M.y1+.3,m.steel,Math.cos(a)*(M.r+.2),Math.sin(a)*(M.r+.2),8);}}
  // ---- 05 wiring: every line crosses every stage; attenuators where ATTEN says, filters at the mixing chamber ----
  const lineMat={xy:'coax',roIn:'coax',roOut:'copper',z:'blue',coupler:'blue'};
  {const m=mats('wiring');
    for(const l of L)for(let i=0;i<STAGES.length-1;i++)spans.push({x:l.x,z:l.z,r:.11,a:[i,-STAGES[i].t-(ATTEN[l.type][i-1]>0?2.2:0)],b:[i+1,0],mat:m[lineMat[l.type]],line:true});
    for(let i=1;i<STAGES.length;i++){const g=stageG[i],att=[],thru=[];
      for(const l of L){thru.push([l.x,sy(i)+.12,l.z,.36,.24,.36]);if(ATTEN[l.type][i-1]>0)att.push([l.x,bot(i)-1.1,l.z,.54,2.2,.54]);}
      inst(g,UNIT_CYL,m.gold,att);inst(g,UNIT_CYL,m.gold,thru);}
    {const g=stageG[0],thru=L.map(l=>[l.x,bot(0)-.15,l.z,.4,.3,.4]);inst(g,UNIT_CYL,m.gold,thru);}
    for(let i=1;i<STAGES.length-1;i++){const clamp_=[];for(let c=0;c<CLUSTER.n;c++)for(const r of CLUSTER.rings)for(let k=0;k<7;k++){const a=c*TAU/CLUSTER.n-CLUSTER.half+(k+.5)*2*CLUSTER.half/7;clamp_.push([Math.cos(a)*r,bot(i)-(ATTEN.xy[i-1]>0?3.4:.9),Math.sin(a)*r,r*2*CLUSTER.half/7-.12,1.2,.9,-a]);}inst(stageG[i],UNIT_BOX,m.black,clamp_);}
    // mixing chamber: IR filters on drive lines, low-pass filters on flux lines, stubs down to the harness
    const g=stageG[5],flt=[],stub=[],y=bot(5);
    for(const l of L){const top=ATTEN[l.type][4]>0?y-2.4:y;if(l.type!=='roOut')flt.push([l.x,top-1.4,l.z,.56,2.8,.56]);const s0=l.type==='roOut'?y:top-2.8;stub.push([l.x,(s0+y-6.5)/2,l.z,.22,s0-(y-6.5),.22]);}
    inst(g,UNIT_CYL,m.black,flt);inst(g,UNIT_CYL,m.blue,stub);
    // harness: four ribbon bundles per cluster curve in to the shield
    for(let c=0;c<CLUSTER.n;c++)for(const da of [-15,-5,5,15]){const a=c*TAU/CLUSTER.n+da*Math.PI/180,r0=18.5;
      tube(g,[[Math.cos(a)*r0,y-6.5,Math.sin(a)*r0],[Math.cos(a)*r0*.9,y-8.5,Math.sin(a)*r0*.9],[Math.cos(a)*9,y-12,Math.sin(a)*9],[Math.cos(a)*4.6,SHIELD.y1+.3,Math.sin(a)*4.6],[Math.cos(a)*4.6,SHIELD.y1-.6,Math.sin(a)*4.6]],.42,m.black,40);}
    // harness ring that the stubs land on
    ring(g,15.5,21.6,y-7,y-6.3,m.black,96);}
  // ---- 06 readout amplifiers: HEMTs on 4 K, IMPAs on the mixing chamber, isolators under it ----
  {const m=mats('amps'),g4=stageG[2],gm=stageG[5];
    inst(g4,UNIT_BOX,m.gold,A.hemt.map(h=>[h.x,sy(2)+.8,h.z,1.3,1.6,2.2,-h.a]));inst(g4,UNIT_CYL,m.gold,A.hemt.flatMap(h=>[1,-1].map(s=>[h.x+Math.cos(h.a)*s*1.4,sy(2)+.9,h.z+Math.sin(h.a)*s*1.4,.4,.5,.4])));
    inst(g4,UNIT_BOX,m.black,A.hemt.map(h=>[h.x,sy(2)+1.65,h.z,.9,.1,1.4,-h.a]));
    inst(gm,UNIT_BOX,m.gold,A.impa.map(h=>[h.x,sy(5)+.6,h.z,1.6,1.2,1.0,-h.a]));inst(gm,UNIT_BOX,m.copper,A.impa.map(h=>[h.x,sy(5)+1.25,h.z,1.2,.1,.6,-h.a]));
    inst(gm,UNIT_BOX,m.black,A.iso.map(h=>[h.x,bot(5)-.7,h.z,1.4,1.4,1.0,-h.a]));inst(gm,UNIT_CYL,m.gold,A.iso.map(h=>[h.x,bot(5)-.7,h.z,.5,.3,.5]));}
  // ---- 07/08/09 the chip end: cold finger, shield, package, chip ----
  const pkg=new T.Group(),pkgMove=new T.Group();stageG[5].add(pkg);
  const shieldG=new T.Group(),lidG=new T.Group(),chipG=new T.Group(),qdie=new T.Group(),pivot=new T.Group();pkg.add(shieldG,pkgMove);pkgMove.add(lidG,chipG);for(const g of [pkg,pkgMove,shieldG,lidG,chipG,pivot,qdie])g.userData.keep=true;
  const yTop=PKG.y+PKG.t/2,baseTop=yTop+CHIP.t;
  {const m=mats('pkg'),g=stageG[5];
    cyl(g,FINGER.r,FINGER.y0,FINGER.y1,m.gold,0,0,32);cyl(g,5.8,FINGER.y0-.6,FINGER.y0,m.gold,0,0,48);
    for(let k=0;k<4;k++){const a=(k+.5)/4*TAU;cyl(g,.45,SHIELD.y1,FINGER.y1,m.gold,Math.cos(a)*5,Math.sin(a)*5,12);}
    cyl(shieldG,1.2,yTop+PKG.lid+.2,SHIELD.y1,m.gold,0,0,24);
    // mu-metal can with an aluminium can inside, open at the top for the harness
    const sh=shieldG;ring(sh,SHIELD.r-.25,SHIELD.r,SHIELD.y0,SHIELD.y1,m.mu,64);cyl(sh,SHIELD.r,SHIELD.y0-.25,SHIELD.y0,m.mu,0,0,64);ring(sh,4.2,SHIELD.r,SHIELD.y1-.25,SHIELD.y1,m.mu,64);
    ring(sh,SHIELD.r-.6,SHIELD.r-.4,SHIELD.y0+.3,SHIELD.y1-.4,m.alu,64);
    // package: aluminium body, connector ring, mounting post
    cbox(pkgMove,0,0,PKG.w,PKG.w,PKG.y-PKG.t/2,yTop,m.pcb);cbox(pkgMove,0,0,PKG.w-.8,PKG.w-.8,yTop-.02,yTop+.01,m.gold);
    const ports=[];for(let s=0;s<4;s++)for(let k=0;k<PKG.ports;k++){const t=(k+.5)/PKG.ports-.5,a=s*Math.PI/2,ox=Math.cos(a),oz=Math.sin(a),tx=-oz,tz=ox;ports.push([ox*(PKG.w/2+.25)+tx*t*(PKG.w-.6),PKG.y,oz*(PKG.w/2+.25)+tz*t*(PKG.w-.6),.16,.5,.16,0,0,Math.PI/2]);}
    // ports point outward: rotate the unit cylinder onto the side's normal
    const portMesh=new T.InstancedMesh(UNIT_CYL,m.gold,ports.length),o=new T.Object3D();ports.forEach((a,i)=>{o.position.set(a[0],a[1],a[2]);o.scale.set(a[3],a[4],a[5]);const side=Math.floor(i/PKG.ports);o.rotation.set(0,0,0);if(side%2===0)o.rotation.z=Math.PI/2;else o.rotation.x=Math.PI/2;o.updateMatrix();portMesh.setMatrixAt(i,o.matrix);});portMesh.userData.keep=true;portMesh.userData.system='pkg';pkgMove.add(portMesh);
    cyl(shieldG,.6,SHIELD.y0,PKG.y-PKG.t/2,m.gold,0,0,16);cbox(pkgMove,0,0,2.4,2.4,PKG.y-PKG.t/2-.4,PKG.y-PKG.t/2,m.gold);
    // lid with a label
    const lm=own('pkg',new T.MeshStandardMaterial({map:labelTex('WILLOW','PKG · 105 Q · REBUILD'),metalness:.6,roughness:.4}));
    cbox(lidG,0,0,PKG.w-.2,PKG.w-.2,yTop,yTop+PKG.lid,m.pcb);const top=new T.Mesh(new T.PlaneGeometry(2.6,.65),lm);top.rotation.x=-Math.PI/2;top.position.set(0,yTop+PKG.lid+.003,1.9);top.userData.keep=true;top.userData.system='pkg';lidG.add(top);}
  {const m=mats('chip');
    // base (wiring) die, bump field, qubit die on a hinge
    const bm=own('chip',new T.MeshStandardMaterial({map:baseFaceTex(),metalness:.7,roughness:.22}));
    const base=new T.Mesh(new T.BoxGeometry(CHIP.base,CHIP.t,CHIP.base),[m.si,m.si,bm,m.si,m.si,m.si]);base.position.set(0,yTop+CHIP.t/2,0);base.userData.keep=true;base.userData.system='chip';chipG.add(base);
    const bumps=[];for(let i=0;i<22;i++)for(let j=0;j<22;j++)bumps.push([(i-10.5)*CHIP.die/22,baseTop+CHIP.bump/2,(j-10.5)*CHIP.die/22,.03,CHIP.bump,.03]);inst(chipG,UNIT_CYL,m.indium,bumps);
    const qm=own('qubits',new T.MeshStandardMaterial({map:qubitFaceTex(),metalness:.6,roughness:.25}));
    pivot.position.set(CHIP.base/2+.05,baseTop+CHIP.bump,0);chipG.add(pivot);pivot.add(qdie);qdie.position.set(-(CHIP.base/2+.05),CHIP.t/2,0);
    const die=new T.Mesh(new T.BoxGeometry(CHIP.die,CHIP.t,CHIP.die),[m.die,m.die,m.die,qm,m.die,m.die]);die.userData.keep=true;die.userData.system='chip';qdie.add(die);}
  // qubit crosses and couplers on the qubit face (the die's underside), instanced so they can light up
  const Q=CHIP_LAYOUT.qubits,qGeo=mergeGeometries([new T.BoxGeometry(.044,.004,.012),new T.BoxGeometry(.012,.004,.044)]);
  const qMat=own('qubits',new T.MeshBasicMaterial({color:0xffffff})),qMesh=new T.InstancedMesh(qGeo,qMat,Q.length);
  const cMat=own('qubits',new T.MeshBasicMaterial({color:0xffffff})),cMesh=new T.InstancedMesh(new T.BoxGeometry(1,.003,.008),cMat,CHIP_LAYOUT.edges.length);
  {const o=new T.Object3D();Q.forEach((q,i)=>{const [x,z]=chipXZ(q);o.position.set(x,-CHIP.t/2-.002,z);o.updateMatrix();qMesh.setMatrixAt(i,o.matrix);});
    CHIP_LAYOUT.edges.forEach(([a,b],i)=>{const [ax,az]=chipXZ(Q[a]),[bx,bz]=chipXZ(Q[b]);o.position.set((ax+bx)/2,-CHIP.t/2-.0015,(az+bz)/2);o.scale.set(Math.hypot(bx-ax,bz-az)-.03,1,1);o.rotation.set(0,-Math.atan2(bz-az,bx-ax),0);o.updateMatrix();cMesh.setMatrixAt(i,o.matrix);});
    for(const mm of [qMesh,cMesh]){mm.userData.keep=true;mm.userData.system='qubits';qdie.add(mm);}}
  const qCol=new T.Color();const setQubits=(fn,cfn)=>{Q.forEach((q,i)=>qMesh.setColorAt(i,qCol.set(fn(q,i))));qMesh.instanceColor.needsUpdate=true;if(cfn){CHIP_LAYOUT.edges.forEach((e,i)=>cMesh.setColorAt(i,qCol.set(cfn(e,i))));cMesh.instanceColor.needsUpdate=true;}};
  const ROLE={data:'#e9d9a6',measure:'#7fb6d9',leak:'#c792ea',spare:'#8b8f96'};
  setQubits(q=>ROLE[q.role],()=>'#b5793d');

  // ---- spans: instanced and re-laid on every stretch change ----
  const spanGroups=new Map();for(const s of spans){const k=s.mat.uuid+(s.hi?'h':'');if(!spanGroups.has(k))spanGroups.set(k,{mat:s.mat,hi:s.hi,list:[]});spanGroups.get(k).list.push(s);}
  const spanMeshes=[...spanGroups.values()].map(G=>{const m=new T.InstancedMesh(G.hi?UNIT_CYL_HI:UNIT_CYL,G.mat,G.list.length);m.userData.keep=true;m.userData.system=G.mat.userData.system;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;root.add(m);return {m,list:G.list};});
  const shift=new Array(STAGES.length).fill(0),dummy=new T.Object3D();
  function laySpans(){for(const {m,list} of spanMeshes){list.forEach((s,i)=>{const ya=sy(s.a[0])+s.a[1]+shift[s.a[0]],yb=sy(s.b[0])+s.b[1]+shift[s.b[0]];dummy.position.set(s.x,(ya+yb)/2,s.z);dummy.scale.set(s.r*2,Math.max(.01,ya-yb),s.r*2);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);});m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();}}
  laySpans();

  // ---- shields (cans): clipped by the floor and the optional section plane ----
  const canG=new T.Group();root.add(canG);const cans=[];
  CANS.forEach((c,i)=>{const st=STAGES.find(s=>s.key===c.stage),top=st.y-st.t,g=new T.Group();canG.add(g);
    const mat=own(i===0?'rt':'plates',new T.MeshStandardMaterial({...(i===0?BASE.alu:i<3?BASE.silver:BASE.gold),side:T.DoubleSide,clippingPlanes:[FLOOR,CUT]}));
    const wall=new T.Mesh(new T.CylinderGeometry(c.r,c.r,top-c.bottom-c.r*.25,96,1,true),mat);wall.position.y=(top+c.bottom+c.r*.25)/2;g.add(wall);
    const dome=new T.Mesh(new T.SphereGeometry(c.r,96,24,0,TAU,Math.PI/2,Math.PI/2),mat);dome.scale.y=.25;dome.position.y=c.bottom+c.r*.25;g.add(dome);
    const lip=new T.Mesh(new T.CylinderGeometry(c.r+.8,c.r+.8,1,96,1,true),mat);lip.position.y=top-.5;g.add(lip);
    for(const o of [wall,dome,lip]){o.castShadow=o.receiveShadow=true;o.userData.system=mat.userData.system;o.userData.can=i;}
    cans.push({g,top,h:top-c.bottom+2,mat});});

  // ---- bake static parts ----
  for(const g of [...stageG,pkg,pkgMove,shieldG,lidG,chipG,qdie])parts+=bake(g);
  const rootBaked=new T.Group();
  {const loose=root.children.filter(o=>o.isMesh&&!o.isInstancedMesh&&!o.userData.keep);for(const o of loose){root.remove(o);rootBaked.add(o);}root.add(rootBaked);parts+=bake(rootBaked);}
  for(const {m} of spanMeshes)parts+=m.count;
  const pickable=[];root.traverse(o=>{if(o.isMesh&&o.userData.system)pickable.push(o);});

  // ---- per-frame update ----
  let lastKey='',ghost=-1;
  function update(pose,temps){
    const st=pose.stretch||0;STAGES.forEach((s,i)=>{shift[i]=-STRETCH*i*st;stageG[i].position.y=shift[i];});
    const key=st.toFixed(4);if(key!==lastKey){lastKey=key;laySpans();}
    cans.forEach((c,i)=>{const d=pose.cans[i]||0;c.g.position.y=-c.h*d;c.g.visible=d<.999;});
    // the package opens: shield lifts away, lid lifts, the qubit die hinges open (flip-chip)
    const op=pose.open||0;shieldG.position.y=op*30;shieldG.visible=op<.98;pkgMove.position.x=PKG_OUT*smooth01(op);lidG.position.y=op*4;lidG.visible=op<.98;
    const lift=pose.lift||0,flip=pose.flipOpen||0;pivot.position.y=baseTop+CHIP.bump+.55*lift*(1-flip)+CHIP.t*flip;pivot.rotation.z=-Math.PI*flip;
    // plate tint by temperature (cool-down view)
    if(temps){temps.forEach((t,i)=>{if(!plateMats[i])return;const c=tempColor(t);plateMats[i].emissive.copy(c);plateMats[i].emissiveIntensity=.55;});ghost=1;}
    else if(ghost!==0){ghost=0;plateMats.forEach(m=>{if(m){m.emissive.setHex(0);m.emissiveIntensity=0;}});}
  }
  const glow=new T.Color(0x3a3410);let selected=null;
  function select(key){selected=key;for(const [k,list] of registry)for(const mm of list){if(mm===qMat||mm===cMat)continue;if(plateMats.includes(mm)&&ghost===1)continue;mm.emissive.copy(k===key?glow:new T.Color(0));mm.emissiveIntensity=k===key?.8:0;}}
  // world anchors for labels
  const W=new T.Vector3();
  const anchor={
    rt:()=>V(-STAGES[0].r,STAGES[0].y,0),ptr:()=>V(PTR.x,STAGES[1].y+12+shift[1]*.5,PTR.z+3),
    plates:()=>V(-STAGES[2].r,STAGES[2].y+shift[2],0),dilution:()=>V(-DIL.still.r,DIL.still.y1+shift[3],0),
    wiring:()=>V(Math.cos(1)*21,STAGES[3].y-6+shift[3],Math.sin(1)*21),amps:()=>V(12,STAGES[2].y+1.6+shift[2],0),
    pkg:()=>V(SHIELD.r,SHIELD.y1+shift[5],0),chip:()=>chipG.localToWorld(V(-CHIP.base/2,baseTop,CHIP.base/2)),qubits:()=>qdie.localToWorld(V(0,-CHIP.t/2,-CHIP.die/2))};
  const stageAnchor=i=>V(-STAGES[i].r,STAGES[i].y+shift[i],0);
  const qubitWorld=(i,out=new T.Vector3())=>{const [x,z]=chipXZ(Q[i]);out.set(x,-CHIP.t/2-.004,z);return qdie.localToWorld(out);};
  const chipCenter=(out=new T.Vector3())=>{qdie.updateWorldMatrix(true,false);return qdie.localToWorld(out.set(0,0,0));};
  return {root,stageG,pkg,pickable,update,select,anchor,stageAnchor,qubitWorld,chipCenter,setQubits,ROLE,lines:L,amps:A,shift,
    chipTop:(out=new T.Vector3())=>{chipG.updateWorldMatrix(true,false);return chipG.localToWorld(out.set(0,baseTop,0));},
    stats:{parts,lines:L.length,attenuators:L.reduce((s,l)=>s+ATTEN[l.type].filter(a=>a>0).length,0),qubits:Q.length,couplers:CHIP_LAYOUT.edges.length,cans:cans.length,hemt:A.hemt.length,impa:A.impa.length}};
}
// temperature → glow colour: warm amber at room temperature, deep blue at millikelvin (log scale)
export function tempColor(Tk){const t=clamp((Math.log10(Tk)-Math.log10(.008))/(Math.log10(300)-Math.log10(.008)));return new T.Color().setHSL(lerp(.62,.05,t),.9,lerp(.42,.38,t)).multiplyScalar(.6);}
