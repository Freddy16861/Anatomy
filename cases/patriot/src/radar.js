import * as T from 'three';
import {mesh,cylY,bake,V} from './geo.js';
import {materials} from './materials.js';
import {hemtt,m860,outrigger,box,rbox,panel} from './vehicles.js';
import {RADAR_SET,antennaFrame,DEG} from './data.js';
// AN/MPQ-65 radar set on an M860 semi-trailer. Local +x is the antenna end (rear of the trailer, toward the threat);
// the HEMTT stays coupled at −x, facing −x, as in the Dutch Army reference photo. The antenna is stowed face-up on the
// roof for travel and erected about its rear hinge to 67.5° from horizontal. Array layout follows photos (示意 sizes):
// main circular aperture (Ø 2.44 m), IFF strip above, small TVM array lower left, sidelobe-canceller patches.
const {shelter:SH,antenna:AN}=RADAR_SET;
export function createRadar(){
  const M=materials(),root=new T.Group(),body=new T.Group();body.userData.system='radar';root.add(body);
  // trailer built "front = +x" then mirrored: we want the gooseneck at −x
  const tr=new T.Group();tr.rotation.y=Math.PI;body.add(tr);m860(tr,{x0:-4.4,x1:4.2,deck:1.3,neck:2.1});
  // shelter with the sloped face toward the tractor
  const x0=SH.x0,x1=SH.x1,y0=1.3,y1=SH.y1,w=SH.w/2;
  rbox(body,x0+.55,x1,y0,y1,-w,w,M.camo,.04);
  const slope=new T.Shape();slope.moveTo(0,0);slope.lineTo(.55,0);slope.lineTo(.55,y1-y0);slope.lineTo(.12,y1-y0-.35);slope.lineTo(0,1.1);slope.lineTo(0,0);
  const sg=new T.ExtrudeGeometry(slope,{depth:SH.w,bevelEnabled:false});sg.translate(0,0,-w);mesh(sg,M.camo,body,{p:[x0,y0,0]});
  for(const s of [1,-1]){for(let i=0;i<4;i++)panel(body,x0+1.2+i*1.15,y0+1.25,s*w,.95,1.5,s,M.camo);
    for(let i=0;i<6;i++)box(body,x0+.8,x0+1.4,y0+.4+i*.12,y0+.45+i*.12,s*w,s*(w+.03),M.black);box(body,x1-1.3,x1-.5,y0+.25,y0+.75,s*w,s*(w+.15),M.olive);
    const st=new T.Mesh(new T.PlaneGeometry(.35,.35),M.stencil);st.position.set(x0+2.4,y0+1.95,s*(w+.035));st.rotation.y=s>0?0:Math.PI;body.add(st);}
  box(body,x0+.2,x0+.6,y0+1.0,y0+1.9,-.6,.6,M.olive);                                                // cooling unit on the slope
  for(const z of [-.7,.7])mesh(cylY(.3,.35,16),M.olive,body,{p:[x0-.15,y0+.3,z],r:[Math.PI/2,0,0]});   // cable reels
  box(body,x1-.1,x1+.05,y0,y1-.4,-.9,.9,M.darkSteel);                                                 // rear wall / hinge support
  for(let i=0;i<5;i++)box(body,x1-.5,x1-.45,y0+.1+i*.4,y0+.13+i*.4,w+.01,w+.14,M.darkSteel);          // ladder
  // tractor (coupled, facing −x)
  const h=hemtt('tractor'),tractor=h.g;tractor.rotation.y=Math.PI;tractor.position.x=-(4.2-.75)+h.fifth[0];tractor.userData.system='tractor';root.add(tractor);bake(tractor);
  // outriggers at the antenna end and behind the gooseneck
  const legs=[outrigger(root,[x1+.4,.95,1.1],1,1,2.4),outrigger(root,[x1+.4,.95,-1.1],-1,1,2.4),outrigger(root,[-1.6,.95,1.1],1,-1,2.0),outrigger(root,[-1.6,.95,-1.1],-1,-1,2.0)];
  legs.forEach(l=>l.piv.traverse(o=>{if(o.isMesh)o.userData.system='radar';}));
  // antenna group: origin at the hinge; local x = along the panel ("up" edge), y = face normal, z = width
  const pivot=new T.Group();pivot.position.set(AN.hinge[0],AN.hinge[1],0);pivot.userData.dynamic=true;root.add(pivot);
  const ant=new T.Group();ant.userData.system='radar';pivot.add(ant);const t=AN.t,H=AN.H,W=AN.W;
  rbox(ant,0,H,0,t,-W/2,W/2,M.camo,.04);
  for(const z of [-W/2-.02,W/2-.06])box(ant,0,H,-.02,t+.03,z,z+.08,M.darkSteel);
  const face=new T.Group();face.position.y=t;ant.add(face);
  const main=mesh(new T.CircleGeometry(RADAR_SET.main.d/2,64),M.face,face,{p:[RADAR_SET.main.c,.012,0],r:[-Math.PI/2,0,-Math.PI/2]});
  mesh(new T.RingGeometry(RADAR_SET.main.d/2,RADAR_SET.main.d/2+.07,64),M.faceRim,face,{p:[RADAR_SET.main.c,.016,0],r:[-Math.PI/2,0,0]});
  mesh(new T.CircleGeometry(RADAR_SET.tvm.d/2,32),M.tvm,face,{p:[RADAR_SET.tvm.c[1],.02,RADAR_SET.tvm.c[0]],r:[-Math.PI/2,0,0]});
  mesh(new T.RingGeometry(RADAR_SET.tvm.d/2,RADAR_SET.tvm.d/2+.04,32),M.faceRim,face,{p:[RADAR_SET.tvm.c[1],.024,RADAR_SET.tvm.c[0]],r:[-Math.PI/2,0,0]});
  box(face,RADAR_SET.iff.c-RADAR_SET.iff.h/2,RADAR_SET.iff.c+RADAR_SET.iff.h/2,0,.05,-RADAR_SET.iff.w/2,RADAR_SET.iff.w/2,M.iff);
  for(let i=0;i<8;i++)box(face,RADAR_SET.iff.c-.1,RADAR_SET.iff.c+.1,.05,.07,-RADAR_SET.iff.w/2+.1+i*.24,-RADAR_SET.iff.w/2+.24+i*.24,M.black);
  for(const [u,z] of [[.35,1.05],[.35,.6],[3.35,-1.15],[3.35,1.15],[1.0,1.15]])box(face,u-.13,u+.13,0,.04,z-.13,z+.13,M.tvm);  // sidelobe cancellers
  // cover tarp rolled at the top edge
  mesh(cylY(.13,W-.1,16),M.canvas,ant,{p:[H-.1,t+.08,0],r:[Math.PI/2,0,0]});
  bake(body);bake(ant);
  function update({tilt=67.5,legs:lg=1}={}){// pivot rotation: stowed (0) lies on the roof, face up, panel toward −x
    pivot.rotation.z=Math.PI-tilt*DEG;// local x (panel up-edge) → (−cos, sin); local y (face normal) → (sin, cos)
    pivot.rotation.x=0;pivot.scale.set(1,-1,1);legs.forEach(l=>l.set(lg));}
  // Panel frame check: with rotation.z = π − a and y mirrored, local x → (−cos a, sin a) and local y → (sin a, cos a). (see check.mjs)
  update({});
  const anchor=k=>{root.updateMatrixWorld(true);if(k==='face'||k==='radar')return V(RADAR_SET.main.c,t+.1,0).applyMatrix4(ant.matrixWorld);
    if(k==='tvm')return V(RADAR_SET.tvm.c[1],t+.1,RADAR_SET.tvm.c[0]).applyMatrix4(ant.matrixWorld);if(k==='iff')return V(RADAR_SET.iff.c,t+.1,0).applyMatrix4(ant.matrixWorld);
    if(k==='tractor')return V(-9,3.2,0).applyMatrix4(root.matrixWorld);return V(0,4.4,0).applyMatrix4(root.matrixWorld);};
  // face normal in world space (for beams)
  const normal=()=>{root.updateMatrixWorld(true);return V(0,1,0).transformDirection(ant.matrixWorld);};
  return {root,pivot,ant,update,anchor,normal,main};
}
