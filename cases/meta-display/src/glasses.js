import * as T from 'three';
import {FRAME,WG,ENGINE,lensCenter,lensOutline,slatX,rowY} from './data.js';
import {V,mesh,bake,extrude,loft,smoothShape,roundedBox,cylY,highlighter} from './geo.js';
import {glassesMaterials} from './materials.js';

// Frame-front outline (left half, x ≥ 0), traced from the official front and 3/4 product photos with the 150 mm width as scale.
const HALF=[[0,29.5],[16,31.5],[40,32.6],[60,33.8],[69.5,34],[74.4,30.5],[75,21],[72.5,6],[67.5,-10],[63,-21],[56,-28.4],[42,-30.6],[29,-30.4],[20,-28],[13.5,-24.5],[9.6,-17],[6.8,-10],[3.4,-6.6]];
const OUTLINE=[...HALF,...HALF.slice(1).reverse().map(([x,y])=>[-x,y])];
const lensPts=(side,shrink=0)=>lensOutline().map(([u,v])=>{const c=lensCenter(side),k=1-shrink/25;return [c[0]+side*u*k,c[1]+v*(1-shrink/24)];});
// Variants for the comparison line-up (mm). Display is the full model; the others are shells only.
export const VARIANTS={
  display:{depth:7.2,tH:[15,8],tW:[7.6,5],full:true,camera:true,guides:[-1]},
  wayfarer:{depth:6,tH:[9.5,6],tW:[4.2,3.6],full:false,camera:false,guides:[]},
  gen2:{depth:6.6,tH:[12.5,7.2],tW:[6.2,4.4],full:false,camera:true,guides:[]},
  orion:{depth:9.5,tH:[16,10],tW:[9.5,6.5],full:false,camera:true,guides:[-1,1],matte:true}
};
const TX=71.7; // temple centre line |x|
export function templePath(side,v=VARIANTS.display){
  const pts=[];for(let i=0;i<=24;i++){const z=-v.depth-i/24*(-FRAME.earZ-v.depth);pts.push([side*TX,12-i/24*2,z]);}
  for(let i=1;i<=8;i++){const a=i/8*.95;pts.push([side*(TX-1.6*i/8),10-Math.sin(a)*FRAME.tipDrop*.95,FRAME.earZ-Math.sin(a*1.1)*24]);}
  return pts;
}

export function createGlasses({variant='display',color='black'}={}){
  const v=VARIANTS[variant],M=glassesMaterials(color),root=new T.Group(),groups=[],meshes=[],pickable=[],hi=highlighter();
  if(v.matte){M.acetate=M.acetateMatte;M.acetate.color.set(0x15171a);}
  const grp=(sys,off=[0,0,0],k='explode')=>{const g=new T.Group();g.userData={system:sys,offset:V(...off),k};root.add(g);groups.push(g);return g;};
  const add=(geo,mat,g,o={})=>{const m=mesh(geo,mat,g,{...o,sys:g.userData.system});meshes.push(m);return m;};

  // 01 frame front: extruded Wayfarer outline with the two lens openings, glossy bevelled edges
  const front=grp('frame');
  {const sh=smoothShape(OUTLINE,220,[lensPts(1,1.2),lensPts(-1,1.2)]),bev=1.1,g=extrude(sh,v.depth-2*bev,bev,4);add(g,M.acetate,front,{p:[0,0,-v.depth/2]});
    for(const s of [1,-1]){const pad=new T.SphereGeometry(1,20,14);pad.scale(2.6,5.2,1.4);add(pad,M.pad,front,{p:[s*8.2,-12,-v.depth-1.2],r:[0,s*.5,s*.25]});}
    for(const s of [1,-1])add(new T.BoxGeometry(5,9,2.4),M.hinge,front,{p:[s*TX,12,-v.depth-.6]});
    if(v.full){const rb=new T.PlaneGeometry(10,3.6);add(rb,M.rayban,front,{p:[lensCenter(1)[0]+15,19.5,.25],keep:true});}}
  // temples: lofted shells, thick at the hinge, tapering to the ear bend
  const temples={};
  for(const s of [1,-1]){const g=grp('frame',[s*24,0,-4],'temples');temples[s]=g;const path=templePath(s,v),n=path.length;
    const mat=v.full?M.ghostTemple.clone():M.acetate;g.userData.shellMat=mat;
    add(loft(path,(k,u)=>{const t=Math.min(1,k/24),h=v.tH[0]+(v.tH[1]-v.tH[0])*t-(k>24?(k-24)/8*1.5:0),w=v.tW[0]+(v.tW[1]-v.tW[0])*t-(k>24?(k-24)/8*.6:0);return {w,h,p:3.2};},{ring:32}),mat,g,{keep:true});
    add(cylY(1.3,10,16),M.hinge,g,{p:[s*TX,12,-v.depth-2.2]});
    if(v.full&&s===-1){const bulge=roundedBox(5.6,10,24,2.2);add(bulge,mat,g,{p:[-66.4,11,-17.5],keep:true});} // light-engine housing behind the right lens corner (photo)
    if(variant!=='wayfarer'){const lg=new T.PlaneGeometry(9,4.5);add(lg,M.meta,g,{p:[s*(TX+v.tW[0]/2+.05),13,-17],r:[0,s*Math.PI/2,0],keep:true});}}

  // 02 lenses: Transitions push lens in front, prescription pull lens behind; 03 waveguide between them (right eye)
  const lensShape=side=>{const pts=lensPts(side,0),c=lensCenter(side);return smoothShape(pts.map(([x,y])=>[x-c[0],y-c[1]]),160);};
  const lensFront=grp('lens',[0,0,36],'layers'),lensBack=grp('lens',[0,0,-30],'layers');
  const zF=WG.z+WG.t/2+FRAME.gap+FRAME.frontLens/2,zB=WG.z-WG.t/2-FRAME.gap-FRAME.backLens/2;
  for(const side of [1,-1]){const c=lensCenter(side);
    add(extrude(lensShape(side),FRAME.frontLens,0),M.lens,lensFront,{p:[c[0],c[1],zF],keep:true,shadow:false});
    add(extrude(lensShape(side),FRAME.backLens,0),M.lensBack,lensBack,{p:[c[0],c[1],zB],keep:true,shadow:false});}
  const guides={};
  for(const side of [1,-1]){const isGuide=v.guides.includes(side),g=grp(isGuide?'waveguide':'lens',[0,6,14],'layers'),c=lensCenter(side);guides[side]=g;
    add(extrude(lensShape(side),WG.t,0),M.guide,g,{p:[c[0],c[1],WG.z],keep:true,shadow:false});
    if(isGuide&&v.full){
      // input mirror section in the corner, 6 expander slats (diagonal from the front), 8 output mirrors (horizontal)
      const im=new T.PlaneGeometry(WG.t*Math.SQRT2,WG.input.y[1]-WG.input.y[0]);add(im,M.inMirror,g,{p:[-58.5,11,WG.z],r:[0,Math.PI/4,0],keep:true,shadow:false});
      for(let i=0;i<WG.slats.n;i++){const q=new T.PlaneGeometry(8*Math.SQRT2*.98,WG.t*.94);add(q,M.facet,g,{p:[slatX(i),11,WG.z],r:[Math.PI/2,0,Math.PI/4],keep:true,shadow:false});}
      for(let j=0;j<WG.rows.n;j++){const w=WG.rows.x[1]-WG.rows.x[0],q=new T.PlaneGeometry(w,WG.t*Math.SQRT2*.94);add(q,M.facet,g,{p:[(WG.rows.x[0]+WG.rows.x[1])/2,rowY(j),WG.z],r:[Math.PI/4,0,0],keep:true,shadow:false});}
      const glint=new T.PlaneGeometry(WG.aperture[0],WG.aperture[1]);const gm=add(glint,M.glint,g,{p:[(WG.rows.x[0]+WG.rows.x[1])/2,rowY(3.5),WG.z+WG.t/2+.05],keep:true,shadow:false});gm.renderOrder=3;}
    if(isGuide&&!v.full)add(new T.PlaneGeometry(26,20),M.facet,g,{p:[c[0]+side*-2,-2,WG.z],keep:true,shadow:false});}

  // 04 light engine (right corner): LEDs, dichroic, fly-eye, polariser, PBS cube with concave mirror and LCoS, lens, prism
  const parts={};
  if(v.full){const e=grp('engine',[-30,30,-6]),P=ENGINE.parts;parts.engine=e;
    add(roundedBox(...ENGINE.box,1.2),M.engineBody,e,{p:ENGINE.c,keep:true,shadow:false});
    add(new T.BoxGeometry(3.4,3.4,.8),M.ceramic,e,{p:P.ledRB});for(const [dx,m] of [[-.8,M.ledR],[.8,M.ledB]])add(new T.BoxGeometry(1.1,1.1,.4),m,e,{p:[P.ledRB[0]+dx,P.ledRB[1],P.ledRB[2]+.55],keep:true});
    add(new T.BoxGeometry(3.4,.8,3.4),M.ceramic,e,{p:[P.ledG[0],P.ledG[1]+.6,P.ledG[2]]});add(new T.BoxGeometry(1.1,.4,1.1),M.ledG,e,{p:P.ledG,keep:true});
    add(new T.PlaneGeometry(4,4.4),M.pbsFace,e,{p:P.dichroic,r:[Math.PI/4,0,0],keep:true,shadow:false});
    for(const k of ['mla1','mla2']){const g=new T.BoxGeometry(4.6,4.6,.5);add(g,M.optic,e,{p:P[k],keep:true,shadow:false});for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)add(new T.SphereGeometry(.55,10,8,0,Math.PI*2,0,Math.PI/2),M.optic,e,{p:[P[k][0]+i*1.4,P[k][1]+j*1.4,P[k][2]+.25],r:[Math.PI/2,0,0],keep:true,shadow:false});}
    add(new T.BoxGeometry(4.6,4.6,.25),M.lcos,e,{p:P.pol,keep:true});
    add(new T.BoxGeometry(ENGINE.pbs,ENGINE.pbs,ENGINE.pbs),M.pbs,e,{p:P.pbs,keep:true,shadow:false});add(new T.PlaneGeometry(ENGINE.pbs*1.38,ENGINE.pbs*.98),M.pbsFace,e,{p:P.pbs,r:[-Math.PI/4,0,0],keep:true,shadow:false});
    const cm=new T.SphereGeometry(6,24,12,0,Math.PI*2,0,.42);add(cm,M.shield,e,{p:[P.mirror[0],P.mirror[1]+3.8,P.mirror[2]],r:[Math.PI,0,0]});
    add(new T.BoxGeometry(4.2,.6,4.2),M.lcos,e,{p:P.lcos,keep:true});add(new T.BoxGeometry(5.6,.3,9),M.flex,e,{p:[P.lcos[0],P.lcos[1]+.5,P.lcos[2]-2]});
    add(cylY(2,1.6,24),M.optic,e,{p:P.lens,r:[Math.PI/2,0,0],keep:true,shadow:false});
    const pr=new T.BufferGeometry().setFromPoints([V(-2,-2.4,-1.6),V(2,-2.4,-1.6),V(2,2.4,-1.6),V(-2,2.4,-1.6),V(2,-2.4,1.6),V(2,2.4,1.6)]);pr.setIndex([0,1,2,0,2,3,1,4,5,1,5,2,0,3,5,0,5,4,0,4,1,3,2,5]);pr.computeVertexNormals();add(pr,M.optic,e,{p:P.prism,keep:true,shadow:false});
    bake(e);}

  // 05 right arm: AR1 board, memory, storage, PMIC under a shield; touchpad and capture button; flex to the frame
  if(v.full){const g=grp('logic',[-46,-24,-14]);parts.logic=g;
    add(new T.BoxGeometry(.9,9,42),M.pcb,g,{p:[-TX,11.2,-55]});
    add(new T.BoxGeometry(1,7,7),M.soc,g,{p:[-TX+.95,11.2,-46],r:[0,Math.PI/2,0]});add(new T.BoxGeometry(.9,6,6),M.ram,g,{p:[-TX+.9,11.4,-56],r:[0,Math.PI/2,0]});add(new T.BoxGeometry(.9,6,7),M.flash,g,{p:[-TX+.9,11.4,-65],r:[0,Math.PI/2,0]});
    for(let i=0;i<14;i++)add(new T.BoxGeometry(.5,.7,1),M.chip,g,{p:[-TX-.7,8+((i*5)%7),-38-i*2.6]});
    add(new T.BoxGeometry(.25,8.6,30),M.shield,g,{p:[-TX-1.3,11.2,-56]});
    const tp=new T.PlaneGeometry(44,7.6);add(tp,M.touch,g,{p:[-TX-v.tW[0]/2-.12,12,-47],r:[0,-Math.PI/2,0],keep:true});
    add(roundedBox(3,1.6,7,.7),M.hinge,g,{p:[-TX,12+v.tH[0]/2-.1,-16]});
    add(loft([[-TX,11,-33],[-TX,11.5,-20],[-TX,12,-9],[-68,15,-6],[-40,27.5,-4],[0,28.5,-4],[40,27.5,-4],[63,24,-4]],()=>({w:2.6,h:.18,p:2}),{ring:8}),M.flex,g);
    bake(g);}
  // 06 left arm: wedge pouch cell (960 mWh) and its protection board
  if(v.full){const g=grp('battery',[46,-24,-14]);parts.battery=g;
    add(loft([[TX,11.4,-22],[TX,11.2,-50],[TX,10.8,-78]],(k,u)=>({w:4.4,h:10-3*u,p:6}),{ring:24}),M.cellWrap,g);
    add(new T.BoxGeometry(4.5,1.4,4),M.cell,g,{p:[TX,13,-20.6]});add(new T.BoxGeometry(.9,7,10),M.pcb2,g,{p:[TX,11.5,-14]});for(let i=0;i<5;i++)add(new T.BoxGeometry(.5,1,1.2),M.chip,g,{p:[TX-.7,9.5+i*1.1,-12-i*1.5]});
    add(roundedBox(1.6,2.4,5,.5),M.hinge,g,{p:[TX-v.tW[0]/2+.4,12,-28]});
    bake(g);}
  // 07 audio: an open-ear speaker in each arm above the ear, six microphones
  if(v.full){for(const s of [1,-1]){const g=grp('audio',[s*34,-34,-30]);add(roundedBox(5,6.4,12,1.6),M.speaker,g,{p:[s*TX,9.6,-92]});add(new T.PlaneGeometry(9,3.2),M.mesh,g,{p:[s*(TX-2.55),8.4,-92],r:[0,-s*Math.PI/2,0],keep:true});
      for(const [y,z] of [[5.2,-22],[16.6,-62]])add(cylY(.9,1.2,12),M.mic,g,{p:[s*TX,y,z]});bake(g);}
    const g=grp('audio',[0,-40,10]);add(cylY(.9,1.2,12),M.mic,g,{p:[0,-4.5,-1.6],r:[Math.PI/2,0,0]});add(new T.BoxGeometry(4,2.2,1.2),M.mic,g,{p:[0,-6.5,-v.depth-.7]});bake(g);}
  // 08 camera (wearer's left corner) and capture LED (right corner)
  if(v.camera){const g=grp('camera',[24,26,22]);add(cylY(3.4,1.2,32),M.camRing,g,{p:[63.5,25,.1],r:[Math.PI/2,0,0]});add(cylY(2.4,.6,32),M.camGlass,g,{p:[63.5,25,.6],r:[Math.PI/2,0,0],keep:true});
    if(v.full)add(new T.BoxGeometry(7.5,7.5,5),M.chip,g,{p:[63.5,25,-3.6]});
    const l=grp('camera',[-24,26,22]);add(cylY(1.8,1,24),M.camRing,l,{p:[-63.5,25,.1],r:[Math.PI/2,0,0]});add(cylY(1.2,.5,24),M.led,l,{p:[-63.5,25,.5],r:[Math.PI/2,0,0],keep:true});parts.led=l;}

  bake(front);
  pickable.push(...meshes);root.traverse(o=>{if(o.isMesh&&o.userData.system&&!pickable.includes(o))pickable.push(o);});
  root.scale.setScalar(.001);root.traverse(o=>{if(o.isMesh){o.receiveShadow=false;}});
  const homes=groups.map(g=>g.position.clone());
  function update({explode=0,temples=0,layers=0}={}){groups.forEach((g,i)=>{const k=g.userData.k==='temples'?temples:g.userData.k==='layers'?layers:explode;g.position.copy(homes[i]).addScaledVector(g.userData.offset,k);});}
  const all=()=>{const out=[];root.traverse(o=>{if(o.isMesh&&o.userData.system)out.push(o);});return out;};
  function select(key){for(const m of all()){const base=m.userData.base||(m.userData.base=m.material);m.material=key&&m.userData.system===key?hi(base):base;}}
  // Cutaway: remove the outer half of each temple shell so the board, engine and cell show.
  const planes={1:new T.Plane(),[-1]:new T.Plane()};let cutOn=false;
  function setCut(on){cutOn=on;for(const s of [1,-1]){const m=temples[s].userData.shellMat;m.clippingPlanes=on?[planes[s]]:[];m.needsUpdate=true;}placePlanes();}
  function placePlanes(){if(!cutOn)return;for(const s of [1,-1]){const g=temples[s];g.updateMatrixWorld(true);const p=g.localToWorld(V(s*TX,0,0)),q=g.localToWorld(V(s*TX-s,0,0));planes[s].setFromNormalAndCoplanarPoint(q.sub(p).normalize(),p);}}
  // Ghost the shells (light-path view) without touching the selection materials.
  function setGhost(k){const op=1-k*.82;for(const m of [M.acetate,temples[1].userData.shellMat,temples[-1].userData.shellMat]){m.transparent=op<1;m.opacity=op;m.depthWrite=op>=1;}}
  // Show only some systems (light-path view hides the boards, cell and audio).
  function only(keys){for(const g of groups)g.visible=!keys||keys.includes(g.userData.system);}
  function anchor(key){const b=new T.Box3();root.updateMatrixWorld(true);for(const m of all())if(m.userData.system===key&&m.visible)b.expandByObject(m);const c=b.getCenter(V());if(key==='frame')c.y=b.max.y;else if(key==='logic'||key==='engine')c.x=b.min.x;else c.x=b.max.x;return c;}
  return {root,M,groups,temples,guides,parts,update,select,setCut,placePlanes,setGhost,only,anchor,pickable,variant:v,all};
}
