import { tr } from './i18n.js';
import * as T from 'three';
import {BLOCK,MICRO_VESSELS,REC_THREADS,INSERT,THREAD,PUBLIC,electrodeDepths,rng,lerp,smooth,clamp} from './data.js';
import {V,canvasTex,mesh,bake,tube,cylY} from './geo.js';

// A block of motor cortex at true relative scale: 1 mm = K scene units. Walls at the back, left and floor
// show the six layers; the front and right are open so the threads and neurons inside can be seen.
export const K=.1;
const LAYER_COL=['#f2d3c4','#e9bfae','#e3b6a6','#dba493','#d6a08f','#efe2d4'];
function layerTex(labels){return canvasTex(512,720,(x,w,h)=>{const s=h/BLOCK.bottom;
  BLOCK.layers.forEach(([n,a,b],i)=>{x.fillStyle=LAYER_COL[i];x.fillRect(0,a*s,w,(b-a)*s);});
  const r=rng(5);x.fillStyle='#8d5b52';for(const [n,a,b] of BLOCK.layers.slice(0,5)){const dens=n==='V'?.5:n==='IV'?1.4:n==='I'?.15:1;for(let i=0;i<220*dens*(b-a);i++){const y=(a+r()*(b-a))*s,px=r()*w,rad=n==='V'?2.6+r()*2:1.3+r()*1.4;x.globalAlpha=.35+r()*.3;x.beginPath();x.arc(px,y,rad,0,7);x.fill();}}
  x.globalAlpha=1;x.strokeStyle='#a9746a55';x.lineWidth=1;for(const [,a] of BLOCK.layers){x.beginPath();x.moveTo(0,a*s);x.lineTo(w,a*s);x.stroke();}
  if(labels){x.fillStyle='#6d3f39';x.font='600 22px Inter,Arial';for(const [n,a,b] of BLOCK.layers)x.fillText(n,14,(a+b)/2*s+8);}});}

export function createMicro(){
  const root=new T.Group(),k=K,{x:X,z:Z,bottom:B}=BLOCK;
  const S=o=>new T.MeshStandardMaterial(o);
  const M={wall:S({map:layerTex(true),roughness:.85}),wallPlain:S({map:layerTex(false),roughness:.85}),
    pia:new T.MeshPhysicalMaterial({color:0xf0b6a6,roughness:.45,transparent:true,opacity:.34,clearcoat:.6,depthWrite:false,side:T.DoubleSide}),
    edge:S({color:0xe4a593,roughness:.6}),artery:S({color:0xb8312c,roughness:.35,emissive:0x3a0605,emissiveIntensity:.25}),vein:S({color:0x4a3570,roughness:.35}),
    soma:S({color:0xffffff,roughness:.5,emissive:0x000000}),dend:S({color:0xc98c7a,roughness:.6,transparent:true,opacity:.75}),
    thread:S({color:0xe4e9ec,roughness:.25,metalness:.7}),pad:S({color:0xf2cf6b,roughness:.2,metalness:1,emissive:0x6b4d0c,emissiveIntensity:.35}),
    needle:S({color:0xd9dde0,roughness:.18,metalness:1}),pincher:S({color:0x9da5ac,roughness:.3,metalness:1}),nose:S({color:0x80878e,roughness:.35,metalness:.9}),
    park:new T.MeshPhysicalMaterial({color:0xcfe3ea,roughness:.2,transparent:true,opacity:.35,depthWrite:false}),
    hair:S({map:canvasTex(256,64,(x,w,h)=>{x.fillStyle='#3a271a';x.fillRect(0,0,w,h);x.strokeStyle='#5a3e2a';x.lineWidth=2;for(let i=-20;i<w;i+=9){x.beginPath();x.moveTo(i,0);x.quadraticCurveTo(i+8,h/2,i,h);x.stroke();}},true),color:0x9a8070,roughness:.6}),
    rbc:S({color:0xc0302a,roughness:.4}),glow:new T.MeshBasicMaterial({color:0xffd27a,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}),
    spark:new T.MeshBasicMaterial({color:0xfff1b8,transparent:true,blending:T.AdditiveBlending,depthWrite:false})};
  // walls
  const walls=new T.Group();root.add(walls);
  mesh(new T.PlaneGeometry(2*X*k,B*k),M.wall,walls,{p:[0,-B*k/2,-Z*k]});
  mesh(new T.PlaneGeometry(2*Z*k,B*k),M.wallPlain,walls,{p:[-X*k,-B*k/2,0],r:[0,Math.PI/2,0]});
  mesh(new T.PlaneGeometry(2*X*k,2*Z*k),M.edge,walls,{p:[0,-B*k,0],r:[-Math.PI/2,0,0]});
  mesh(new T.BoxGeometry(2*X*k,.02*k,2*Z*k),M.pia,walls,{p:[0,0,0]});
  mesh(new T.BoxGeometry(2*X*k,.08*k,.04*k),M.edge,walls,{p:[0,-.04*k,-Z*k]});mesh(new T.BoxGeometry(.04*k,.08*k,2*Z*k),M.edge,walls,{p:[-X*k,-.04*k,0]});
  // surface and penetrating vessels
  for(const v of MICRO_VESSELS){mesh(tube(v.pts.map(([x,z])=>[x*k,v.r*k*.7,z*k]),v.r*k,48,10),v.kind==='artery'?M.artery:M.vein,walls);}
  for(const [x,z,d] of [[-1.25,-.9,2.6],[.95,-.95,3.4],[-1.4,.9,1.8]])mesh(tube([[x*k,0,z*k],[x*k+.01,-d*k*.5,z*k+.005],[x*k-.005,-d*k,z*k]],.035*k,16,8),M.artery,walls);
  bake(walls);
  // neurons: pyramidal somata (instanced, flash on spikes) with apical and basal dendrites (static)
  const NEU=[],r=rng(321);
  REC_THREADS.forEach(([tx,tz],ti)=>{for(let j=0;j<10;j++){const d=electrodeDepths()[(j*3+ti)%16];NEU.push([tx+(r()-.5)*.12,-(d+(r()-.5)*.08),tz+(r()-.5)*.12,d>1.85?1.5:1]);}});
  while(NEU.length<120){const deep=r()<.45,y=deep?1.9+r()*1.2:.35+r()*1.15;NEU.push([(r()*2-1)*(X-.05),-y,(r()*2-1)*(Z-.05),deep?1.5:1]);}
  const somaGeo=new T.ConeGeometry(.012*k*2,.036*k*2,6);
  const somas=new T.InstancedMesh(somaGeo,M.soma,NEU.length);somas.instanceColor=new T.InstancedBufferAttribute(new Float32Array(NEU.length*3),3);
  const glows=new T.InstancedMesh(new T.SphereGeometry(.05*k,10,8),M.glow,NEU.length);glows.frustumCulled=false;
  const dendG=new T.Group(),dummy=new T.Object3D(),base=new T.Color(0xc98473);
  NEU.forEach(([x,y,z,s],i)=>{dummy.position.set(x*k,y*k,z*k);dummy.scale.setScalar(s);dummy.rotation.set(0,i,0);dummy.updateMatrix();somas.setMatrixAt(i,dummy.matrix);somas.setColorAt(i,base);dummy.scale.setScalar(0);dummy.updateMatrix();glows.setMatrixAt(i,dummy.matrix);
    mesh(cylY(.0022*k*s,-y*k-.01*k,4,.0035*k*s),M.dend,dendG,{p:[x*k,y*k/2,z*k],shadow:false});
    for(let b=0;b<3;b++){const a=i*1.7+b*2.1;mesh(cylY(.0015*k,.09*k*s,3),M.dend,dendG,{p:[x*k+Math.cos(a)*.03*k,y*k-.03*k,z*k+Math.sin(a)*.03*k],r:[Math.sin(a)*.9,0,Math.cos(a)*.9],shadow:false});}});
  bake(dendG);root.add(somas,glows,dendG);
  // record-lab threads: ribbon down to 4 mm, 16 pads each, curving up toward the implant
  const recT=new T.Group();root.add(recT);const padGeo=new T.BoxGeometry(.016*k,.016*k,.004*k);const recTips=[];
  REC_THREADS.forEach(([x,z],i)=>{const top=[[x*k-.4*k,2.4*k,z*k+.2*k],[x*k-.1*k,1.1*k,z*k],[x*k,.25*k,z*k],[x*k,0,z*k],[x*k,-THREAD.depth*k,z*k]];
    mesh(tube(top,THREAD.width/2*k,64,6),M.thread,recT,{shadow:false});recTips.push(top);
    for(const d of electrodeDepths())mesh(padGeo,M.pad,recT,{p:[x*k,-d*k,z*k+.0021*k],shadow:false});});
  bake(recT);
  // spikes travelling up the record threads toward the implant
  const sparks=new T.InstancedMesh(new T.SphereGeometry(.025*k,8,6),M.spark,REC_THREADS.length*6);sparks.frustumCulled=false;root.add(sparks);
  // ---- insert lab parts ----
  const ins=new T.Group();root.add(ins);
  mesh(new T.BoxGeometry(1.3*k,.06*k,.9*k),M.park,ins,{p:[(INSERT.park[0]-.55)*k,(INSERT.park[1]-.035)*k,INSERT.park[2]*k]});
  const tool=new T.Group();ins.add(tool);
  mesh(cylY(PUBLIC.needleTip/2000*k,3.2*k,10,PUBLIC.needleTip/2000*k*.4),M.needle,tool,{p:[0,1.6*k,0]});
  mesh(tube([[.04*k,.12*k,0],[.035*k,1*k,0],[.06*k,3*k,0]],PUBLIC.pincher/2000*k,24,6),M.pincher,tool);
  mesh(cylY(.32*k,1.2*k,32,.08*k),M.nose,tool,{p:[0,3.6*k,0]});
  const thrMesh=new T.Mesh(new T.BufferGeometry(),M.thread);thrMesh.castShadow=false;ins.add(thrMesh);
  const insPads=new T.InstancedMesh(padGeo,M.pad,16);ins.add(insPads);
  // scale comparison: hair, red blood cells (shown in the last phase)
  const scaleG=new T.Group();ins.add(scaleG);
  mesh(cylY(PUBLIC.hairUm/2000*k,1.6*k,32),M.hair,scaleG,{p:[INSERT.hair[0]*k,PUBLIC.hairUm/2000*k+.004*k,INSERT.hair[2]*k],r:[0,.25,Math.PI/2]});
  const rbcGeo=new T.TorusGeometry(PUBLIC.rbcUm/2000*k*.62,PUBLIC.rbcUm/2000*k*.38,8,20);
  for(const [x,z] of [[-.06,.0],[-.045,.012],[-.072,.018],[-.055,.03]])mesh(rbcGeo,M.rbc,scaleG,{p:[(INSERT.site[0]+x)*k,.006*k,(INSERT.site[2]+z)*k],r:[Math.PI/2,0,x*20]});

  // insert-lab thread path, rebuilt each frame (one thread, cheap)
  const anchor=[-2.6,1.0,.2],plateEnd=[-1.0,.9,.15];
  function threadPts(s){const {park,site}=INSERT,tip=s.threadTip;
    if(s.thread==='parked')return [anchor,[(anchor[0]+park[0])/2,.92,.2],park];
    if(s.thread==='carried')return [anchor,plateEnd,[lerp(plateEnd[0],tip[0],.5),Math.max(tip[1],.9)+.3,lerp(plateEnd[2],tip[2],.5)],tip];
    const sv=[site[0],0,site[2]],above=[site[0]-.15,.6,site[2]];
    return [anchor,plateEnd,[(plateEnd[0]+site[0])/2,.75,(plateEnd[2]+site[2])/2],above,sv,[site[0],Math.min(-.001,tip[1]),site[2]]];}
  let lastKey='';
  function updateInsert(s){
    tool.position.set(s.tip[0]*k,s.tip[1]*k,s.tip[2]*k);
    const key=s.thread+s.threadTip.map(v=>v.toFixed(4)).join();
    if(key!==lastKey){lastKey=key;const pts=threadPts(s).map(p=>V(p[0]*k,p[1]*k,p[2]*k)),curve=new T.CatmullRomCurve3(pts,false,'centripetal');
      thrMesh.geometry.dispose();thrMesh.geometry=new T.TubeGeometry(curve,140,THREAD.width/2*k,6,false);
      const below=s.thread==='inserting'||s.thread==='left';
      // pads ride on the straight part of the thread above its tip; shown once they are below the surface
      electrodeDepths().forEach((d,j)=>{const y=s.threadTip[1]+(THREAD.depth-d);dummy.position.set(s.threadTip[0]*k,y*k,s.threadTip[2]*k+.0021*k);dummy.scale.setScalar(below&&y<0?1:0);dummy.rotation.set(0,0,0);dummy.updateMatrix();insPads.setMatrixAt(j,dummy.matrix);});
      insPads.instanceMatrix.needsUpdate=true;}
    scaleG.visible=s.compare>.01;for(const m of [M.artery,M.vein]){m.transparent=s.compare>.01;m.opacity=1-.8*s.compare;m.depthWrite=s.compare<.5;}
  }
  // record lab: flash the first 48 neurons on their unit's spikes; sparks climb the threads
  const flash=new Float32Array(NEU.length),hot=new T.Color(0xffd27a),tmp=new T.Color();
  function updateRecord(s,frames){
    const i0=s.i;for(let n=0;n<NEU.length;n++){let v=0;if(n<48)for(let b=0;b<6;b++){const f=frames[i0-b];if(f&&f.spikes[n])v=Math.max(v,1-b/6);}
      flash[n]=v;tmp.copy(base).lerp(hot,v);somas.setColorAt(n,tmp);const [x,y,z,sc]=NEU[n];dummy.position.set(x*k,y*k,z*k);dummy.rotation.set(0,0,0);dummy.scale.setScalar(v>0?.35+v*.65*sc:0);dummy.updateMatrix();glows.setMatrixAt(n,dummy.matrix);}
    somas.instanceColor.needsUpdate=true;glows.instanceMatrix.needsUpdate=true;
    let si=0;REC_THREADS.forEach(([x,z],ti)=>{const curve=new T.CatmullRomCurve3(recTips[ti].map(p=>V(...p)).reverse());for(let j=0;j<6;j++){const u=((s.t*.9+j/6+ti*.13)%1),f=frames[Math.max(0,i0-Math.round((1-u)*20))],on=s.chips>.05&&f&&f.spikes.slice(ti*9,ti*9+9).some(c=>c>0);
      dummy.position.copy(curve.getPoint(u));dummy.scale.setScalar(on?1:0);dummy.rotation.set(0,0,0);dummy.updateMatrix();sparks.setMatrixAt(si++,dummy.matrix);}});
    sparks.instanceMatrix.needsUpdate=true;
  }
  function show(mode){ins.visible=mode==='insert';recT.visible=sparks.visible=mode==='record';glows.visible=mode==='record';
    if(mode==='insert'){for(let n=0;n<NEU.length;n++){somas.setColorAt(n,base);}somas.instanceColor.needsUpdate=true;}}
  // label anchors (world units)
  const anchors={layers:BLOCK.layers.map(([n,a,b])=>({id:'L'+n,text:n===tr('白质')?tr('白质'):tr('第 ')+n+tr(' 层'),pos:V(-X*k,-(a+b)/2*k,-Z*k)}))};
  return {root,updateInsert,updateRecord,show,NEU,anchors,M};
}
