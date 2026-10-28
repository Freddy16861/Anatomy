import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {SPEC,EXPLODE,cycleState,placed,ringFace,segAngle,cylAngle,TRAIN} from './data.js';
const V=(...p)=>new T.Vector3(...p);
const X_AXIS=V(1,0,0),Y_AXIS=V(0,1,0);
// Angle φ around the machine axis: y = r·sinφ, z = r·cosφ (270° is the invert, 90° the crown).
const polar=(r,a,x=0)=>V(x,r*Math.sin(a),r*Math.cos(a));

export function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.wrapS=t.wrapT=T.RepeatWrapping;return t;}
export function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}

// Shared materials. `clip` materials are cut open by the section plane (keeps z ≤ 0).
export function createMaterials(){
  const rand=rng(11);
  const concreteTex=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#b9b6ad';x.fillRect(0,0,w,h);for(let i=0;i<2600;i++){const v=150+rand()*70;x.fillStyle=`rgba(${v},${v-2},${v-8},.35)`;x.fillRect(rand()*w,rand()*h,1+rand()*2,1+rand()*2);}});
  const steelTex=canvasTex(512,128,(x,w,h)=>{x.fillStyle='#9a9e9f';x.fillRect(0,0,w,h);for(let i=0;i<500;i++){const v=130+rand()*60;x.strokeStyle=`rgba(${v},${v},${v},.18)`;x.beginPath();const y=rand()*h;x.moveTo(0,y);x.lineTo(w,y+rand()*4-2);x.stroke();}for(let i=0;i<60;i++){x.fillStyle=`rgba(90,70,50,${.05+rand()*.08})`;x.beginPath();x.ellipse(rand()*w,rand()*h,8+rand()*30,3+rand()*8,0,0,7);x.fill();}});
  const beltTex=canvasTex(256,64,(x,w,h)=>{x.fillStyle='#1d1f20';x.fillRect(0,0,w,h);x.fillStyle='#2c2e2f';for(let i=0;i<w;i+=16)x.fillRect(i,0,5,h);});
  const plane=new T.Plane(V(0,0,-1),0);
  const mk=(o,clip=false)=>{const m=new T.MeshStandardMaterial(o);if(clip){m.clippingPlanes=[plane];m.side=T.DoubleSide;m.userData.clip=true;}return m;};
  const M={
    shield:mk({map:steelTex,color:0xd6d9d8,metalness:.75,roughness:.42},true),
    shieldInner:mk({color:0x4b5153,metalness:.55,roughness:.6},true),
    cutter:mk({color:0x30363a,metalness:.35,roughness:.55}),
    tool:mk({color:0xc9ccce,metalness:.95,roughness:.22}),
    carbide:mk({color:0x6d6f72,metalness:.8,roughness:.3}),
    hydraulic:mk({color:0xd9a521,metalness:.35,roughness:.42}),
    rod:mk({color:0xe6e9eb,metalness:1,roughness:.12}),
    dark:mk({color:0x24282b,metalness:.45,roughness:.6}),
    darkClip:mk({color:0x24282b,metalness:.45,roughness:.6},true),
    motor:mk({color:0x394f6a,metalness:.5,roughness:.45}),
    erector:mk({color:0xc44f2a,metalness:.4,roughness:.45}),
    frame:mk({color:0xe2e2dc,metalness:.35,roughness:.55}),
    rail:mk({color:0xe4b62b,metalness:.3,roughness:.5}),
    cabinet:mk({color:0x5d666b,metalness:.35,roughness:.5}),
    white:mk({color:0xeeeeea,metalness:.15,roughness:.5}),
    tank:mk({color:0x8fa3ad,metalness:.6,roughness:.35}),
    copper:mk({color:0xb87333,metalness:.9,roughness:.35}),
    belt:mk({map:beltTex,color:0xffffff,metalness:.1,roughness:.85}),
    screw:mk({color:0x7c8487,metalness:.8,roughness:.35}),
    muck:mk({color:0x9a7650,metalness:0,roughness:.95}),
    concrete:mk({map:concreteTex,color:0xffffff,metalness:0,roughness:.86},true),
    concreteFree:mk({map:concreteTex,color:0xffffff,metalness:0,roughness:.86}),
    lamp:mk({color:0xfff2c8,emissive:0xffe2a0,emissiveIntensity:1.4})
  };
  return {M,plane,beltTex};
}

// Merge static child meshes that share a material into one mesh (keeps detail, cuts draw calls).
function bake(group,pickable){
  const by=new Map(),meshes=[];
  group.updateMatrixWorld(true);const inv=group.matrixWorld.clone().invert();
  const walk=o=>{for(const c of [...o.children]){if(c.userData.keep)continue;if(c.isMesh&&!c.isInstancedMesh)meshes.push(c);else if(!c.isMesh)walk(c);}};walk(group);
  for(const o of meshes){const g=o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)),flat=g.index?g.toNonIndexed():g;
    for(const k of Object.keys(flat.attributes))if(!['position','normal','uv'].includes(k))flat.deleteAttribute(k);
    if(!flat.attributes.uv)flat.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(flat.attributes.position.count*2),2));
    if(!by.has(o.material))by.set(o.material,[]);by.get(o.material).push(flat);o.parent.remove(o);const i=pickable.indexOf(o);if(i>=0)pickable.splice(i,1);}
  const prune=o=>{for(const c of [...o.children])if(!c.isMesh&&!c.userData.keep){prune(c);if(!c.children.length)o.remove(c);}};prune(group);
  for(const [mat,geos] of by){const m=new T.Mesh(mergeGeometries(geos),mat);m.castShadow=m.receiveShadow=true;m.userData.system=group.userData.system;group.add(m);pickable.push(m);}
}

// Lathe around the machine axis: profile points are [radius, x].
function latheX(profile,seg=72){const g=new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,x)),seg);g.rotateZ(-Math.PI/2);return g;}
// Annular sector extruded along x, centred on +z so instances can be rotated by -φ about x.
export function segmentGeometry(ri,ro,span,width,bevel=.012){
  const s=new T.Shape(),a0=Math.PI-span/2,a1=Math.PI+span/2,n=18;
  s.moveTo(ro*Math.cos(a0),ro*Math.sin(a0));for(let i=1;i<=n;i++){const a=a0+(a1-a0)*i/n;s.lineTo(ro*Math.cos(a),ro*Math.sin(a));}
  for(let i=n;i>=0;i--){const a=a0+(a1-a0)*i/n;s.lineTo(ri*Math.cos(a),ri*Math.sin(a));}
  const g=new T.ExtrudeGeometry(s,{depth:width-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel*.7,bevelSegments:1,curveSegments:4});
  g.translate(0,0,-(width-2*bevel)/2);g.rotateY(Math.PI/2);return g;
}

// The Prufrock-style machine in metres, machine frame: cutter face at x=0, mining towards +x.
export function createMachine(){
  const {M,plane,beltTex}=createMaterials();
  const root=new T.Group(),systems={},pickable=[];let parts=0;
  for(const k of ['cutter','shield','thrust','erector','muck','backup','lining']){const g=new T.Group();g.userData.system=k;systems[k]=g;root.add(g);}
  function add(parent,geo,mat,p=[0,0,0],sys){const m=new T.Mesh(geo,mat);m.position.set(...p);m.castShadow=m.receiveShadow=true;m.userData.system=sys||findSys(parent);parent.add(m);pickable.push(m);parts++;return m;}
  function findSys(o){while(o){if(o.userData.system)return o.userData.system;o=o.parent;}return 'shield';}
  const box=(g,s,p,mat)=>add(g,new T.BoxGeometry(...s),mat,p);
  const cylX=(g,r,len,x,y,z,mat,r2=r,seg=28)=>{const m=add(g,new T.CylinderGeometry(r2,r,len,seg),mat,[x,y,z]);m.rotation.z=-Math.PI/2;return m;}; // along +x, r at back
  function rod(g,a,b,r,mat,seg=12){const s=V(...a),e=V(...b),m=add(g,new T.CylinderGeometry(r,r,s.distanceTo(e),seg),mat,s.clone().add(e).multiplyScalar(.5).toArray());m.quaternion.setFromUnitVectors(Y_AXIS,e.sub(s).normalize());return m;}
  const R=SPEC.shieldR,W=SPEC.ringWidth;

  // ---- 01 cutterhead: rim, six spokes with scrapers and disc cutters, centre cone ----
  const cutterG=systems.cutter,head=new T.Group();head.userData.system='cutter';cutterG.add(head);
  const rb=SPEC.bore/2;
  add(head,latheX([[rb-.2,-.1],[rb,-.12],[rb,-.55],[rb-.18,-.55],[rb-.2,-.1]]),M.cutter);
  add(head,latheX([[.001,.08],[.18,.06],[.48,-.12],[.5,-.45],[.001,-.45]],40),M.cutter);
  add(head,latheX([[.85,-.5],[.95,-.5],[.95,-1.05],[.85,-1.05]],40),M.dark); // drive flange through the chamber
  const spokes=6;
  for(let i=0;i<spokes;i++){
    const a=i/spokes*Math.PI*2+Math.PI/2,sp=new T.Group();sp.rotation.x=-a+Math.PI/2;head.add(sp); // spoke points along +y after rotation
    box(sp,[.34,rb-.62,.34],[-.28,(rb-.62)/2+.42,0],M.cutter);
    box(sp,[.08,rb-.6,.42],[-.47,(rb-.6)/2+.42,0],M.cutter); // back web
    for(let j=0;j<5;j++){ // disc cutters: disc plane contains the radius, axis tangential
      const r=.62+j*.3+(i%2)*.15;if(r>rb-.2)continue;
      box(sp,[.18,.22,.16],[-.15,r,0],M.carbide);
      const d=add(sp,new T.CylinderGeometry(.13,.13,.04,24),M.tool,[-.04,r,0]);d.rotation.x=Math.PI/2;
    }
    for(let j=0;j<6;j++){const r=.55+j*.25;for(const s of [-1,1])box(sp,[.09,.18,.06],[-.06,r,s*.2],M.tool);} // scrapers on both edges
    const g=add(sp,new T.CylinderGeometry(.11,.11,.05,20),M.tool,[-.14,rb-.1,0]);g.rotation.x=Math.PI/2; // gauge cutter
  }
  for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,c=add(head,new T.CylinderGeometry(.09,.09,.04,18),M.tool,polar(.28,a,.04).toArray());c.rotation.z=Math.PI/2;}
  bake(head,pickable);

  // ---- 02 shield + bulkhead + main drive ----
  const sh=systems.shield;
  add(sh,latheX([[R-.04,-.52],[R,-.55],[R,-4.48],[R-.045,-4.48],[R-.045,-.6]],96),M.shield);
  add(sh,latheX([[R-.02,-4.5],[R-.005,-4.52],[R-.005,-4.58],[R-.02,-4.58]],96),M.darkClip);   // articulation joint
  add(sh,latheX([[R-.012,-4.58],[R-.012,-SPEC.shieldLength],[R-.05,-SPEC.shieldLength],[R-.05,-4.58]],96),M.shield);
  add(sh,latheX([[R-.05,-SPEC.shieldLength+.02],[SPEC.liningRo+.005,-SPEC.shieldLength+.02],[SPEC.liningRo+.005,-SPEC.shieldLength+.4],[R-.05,-SPEC.shieldLength+.4]],96),M.darkClip); // tail seal brushes
  for(const x of [-1.6,-2.9,-6,-7.6])add(sh,latheX([[R+.004,x],[R+.012,x-.04],[R+.004,x-.08]],96),M.shieldInner); // weld bands
  add(sh,latheX([[.001,-1.08],[R-.05,-1.08],[R-.05,-1.2],[.001,-1.2]],64),M.shieldInner); // bulkhead (pressure wall)
  add(sh,latheX([[.9,-1.2],[1.15,-1.25],[1.15,-1.95],[.9,-1.95]],48),M.dark);   // main bearing housing
  add(sh,latheX([[1.15,-1.3],[1.32,-1.32],[1.32,-1.5],[1.15,-1.5]],48),M.motor); // ring gear cover
  for(const deg of [0,45,90,135,180,330]){const a=deg*Math.PI/180,p=polar(.92,a);
    cylX(sh,.16,.75,-2.35,p.y,p.z,M.motor);cylX(sh,.11,.18,-1.88,p.y,p.z,M.dark);} // electric drive motors
  add(sh,latheX([[1.72,-3.95],[2.07,-3.95],[2.07,-4.05],[1.72,-4.05]],64),M.shieldInner); // thrust bracket ring
  for(let i=0;i<4;i++){const p=polar(R-.2,Math.PI*.15+i*.5);add(sh,new T.SphereGeometry(.06,10,8),M.lamp,[-3.4,p.y,-Math.abs(p.z)]);}
  bake(sh,pickable);

  // ---- 03 thrust cylinders (12, paired per segment) ----
  const th=systems.thrust,cyls=[];
  for(let i=0;i<SPEC.cylinders;i++){
    const a=cylAngle(i),p=polar(SPEC.cylR,a),g=new T.Group();g.position.set(SPEC.cylBase,p.y,p.z);th.add(g);
    cylX(g,.095,SPEC.cylBarrel,-SPEC.cylBarrel/2,0,0,M.hydraulic,.095,20);
    cylX(g,.11,.12,-.06,0,0,M.dark,.11,20);
    const rodM=cylX(g,.055,1,-.5,0,0,M.rod,.055,14);rodM.userData.keep=true;
    const shoe=box(g,[.06,.3,.22],[0,0,0],M.dark);shoe.rotation.x=-a;shoe.userData.keep=true;
    cyls.push({rod:rodM,shoe});
  }

  // ---- 04 segment erector: slewing ring, radial slide, axial beam, gripper, carried segment ----
  const er=systems.erector,erRing=new T.Group();erRing.position.x=SPEC.erectorX;er.add(erRing);
  add(erRing,latheX([[1.5,.09],[1.66,.09],[1.66,-.09],[1.5,-.09]],64),M.erector);
  add(erRing,latheX([[1.42,.05],[1.5,.05],[1.5,-.05],[1.42,-.05]],64),M.dark);
  for(let i=0;i<8;i++){const p=polar(1.58,i*Math.PI/4+.2);add(erRing,new T.BoxGeometry(.14,.1,.1),M.dark,[.12,p.y,p.z]);}
  const arm=new T.Group();erRing.add(arm); // rotates about x
  const slide=box(arm,[.16,.4,.16],[0,0,1.58],M.erector);slide.userData.keep=true;
  const beam=box(arm,[1,.12,.12],[0,0,1.5],M.erector);beam.userData.keep=true;
  const grip=new T.Group();arm.add(grip);
  box(grip,[.7,.08,.5],[0,0,-.04],M.dark);box(grip,[.25,.18,.25],[0,0,-.17],M.erector);
  const segGeo=segmentGeometry(SPEC.liningRi,SPEC.liningRo,(60-.5)*Math.PI/180,W-.012);
  const carriedMat=M.concreteFree.clone();carriedMat.emissive=new T.Color(0x6a3a10);carriedMat.emissiveIntensity=.55;const carried=add(arm,segGeo,carriedMat,[0,0,0],'lining');carried.userData.keep=true;
  // segment feeder on the first gantry floor: the next segment waits at the pick pose, one more behind it
  const feeder=new T.Group();feeder.userData.system='erector';er.add(feeder);
  box(feeder,[4.6,.08,.9],[SPEC.pickX-1.4,-1.56,0],M.rail);
  for(let i=0;i<7;i++)box(feeder,[.08,.1,.86],[SPEC.pickX+.75-i*.75,-1.64,0],M.dark);
  const waiting=[];
  for(const dx of [0,-1.6]){const s=add(feeder,segGeo,M.concreteFree,[SPEC.pickX+dx,SPEC.cylR-SPEC.pickR,0],'lining');s.rotation.x=-1.5*Math.PI;s.userData.keep=true;waiting.push(s);}
  // ---- 05 muck: screw conveyor, chute, continuous belt, particles ----
  const mu=systems.muck;
  const s0=V(-1.0,-1.48,-.45),s1=V(-11.5,1.28,-.35),dir=s1.clone().sub(s0),slen=dir.length();dir.normalize();
  const screwTube=add(mu,new T.CylinderGeometry(.27,.27,slen,28,1,true),M.screw,s0.clone().add(s1).multiplyScalar(.5).toArray());screwTube.quaternion.setFromUnitVectors(Y_AXIS,dir);screwTube.material=M.screw;
  screwTube.geometry=new T.CylinderGeometry(.27,.27,slen,28,1,true,Math.PI*.15,Math.PI*1.25); // open window shows the flight
  const flight=new T.Group();flight.position.copy(s0.clone().add(s1).multiplyScalar(.5));flight.quaternion.copy(screwTube.quaternion);mu.add(flight);
  { const pts=[];const turns=slen/.45;for(let i=0;i<=turns*24;i++){const t=i/(turns*24),a=t*turns*Math.PI*2;pts.push(V(.21*Math.cos(a),-slen/2+t*slen,.21*Math.sin(a)));}
    const curve=new T.CatmullRomCurve3(pts);add(flight,new T.TubeGeometry(curve,Math.round(turns*24),.045,6,false),M.tool,[0,0,0],'muck');
    add(flight,new T.CylinderGeometry(.07,.07,slen,12),M.dark,[0,0,0],'muck'); }
  add(mu,latheX([[.001,-.1],[.31,-.1],[.31,.1],[.001,.1]],24),M.dark,[s1.x-.1,s1.y,s1.z]).rotation.set(0,0,0);
  box(mu,[.6,.5,.55],[s1.x-.35,1.12,-.35],M.cabinet); // discharge chute
  const beltStart=-11.2,beltEnd=-(SPEC.machineLength+2),beltLen=beltStart-beltEnd;
  const beltMesh=box(mu,[beltLen,.03,.52],[(beltStart+beltEnd)/2,.95,-.35],M.belt);beltMesh.userData.keep=true;
  beltTex.repeat.set(beltLen/1.2,1);
  const rollers=new T.InstancedMesh(new T.CylinderGeometry(.05,.05,.58,10),M.screw,Math.ceil(beltLen/1.5));{const m=new T.Matrix4(),q=new T.Quaternion().setFromAxisAngle(X_AXIS,Math.PI/2);for(let i=0;i<rollers.count;i++)rollers.setMatrixAt(i,m.compose(V(beltStart-i*1.5,.91,-.35),q,V(1,1,1)));}
  rollers.userData.system='muck';mu.add(rollers);pickable.push(rollers);
  // muck particles follow chamber → screw → belt
  const muckN=420,muck=new T.InstancedMesh(new T.IcosahedronGeometry(.06,0),M.muck,muckN);muck.userData.system='muck';muck.frustumCulled=false;mu.add(muck);
  const muckPath=(u,len)=>{ // u in [0,1) along the whole route, len = belt end
    const lScrew=slen,lBelt=Math.max(1,len-11.5),lc=1.6,total=lc+lScrew+lBelt;let d=u*total;
    if(d<lc){const a=d/lc;return V(-.75-a*.2,-1.2-a*.25,-.2-a*.25);} d-=lc;
    if(d<lScrew){const t=d/lScrew,a=t*slen/.45*Math.PI*2;const p=s0.clone().addScaledVector(dir,t*slen);return p.add(V(0,.13*Math.cos(a),.13*Math.sin(a)));} d-=lScrew;
    return V(-11.5-d,.99,-.35);
  };

  // ---- 06 backup gantries ----
  const bk=systems.backup,gantries=[];
  const gl=TRAIN[1].len;
  for(let i=0;i<7;i++){
    const g=new T.Group();g.userData.system='backup';const x0=-SPEC.shieldLength-.3-i*gl;g.position.x=x0;bk.add(g);gantries.push(g);
    for(let k=0;k<=4;k++){const x=-k*gl/4;for(const z of [-1.12,1.12]){box(g,[.1,2.5,.1],[x,-.05,z],M.frame);}box(g,[.1,.1,2.3],[x,1.2,0],M.frame);}
    for(const z of [-1.12,1.12]){box(g,[gl,.1,.1],[-gl/2,1.2,z],M.frame);box(g,[gl,.12,.12],[-gl/2,-1.3,z],M.frame);box(g,[gl,.05,.05],[-gl/2,-.3,z*1.02],M.rail);}
    for(let k=0;k<4;k++)rod(g,[-k*gl/4,-1.25,-1.12],[-(k+1)*gl/4,1.15,-1.12],.03,M.frame);
    for(const x of [-.6,-gl+.6])for(const z of [-.75,.75]){const w=add(g,new T.CylinderGeometry(.13,.13,.1,18),M.dark,[x,-1.55,z]);w.rotation.x=Math.PI/2;box(g,[.3,.28,.12],[x,-1.38,z],M.rail);}
    if(i!==0)box(g,[gl-.3,.06,2.1],[-gl/2,-1.3,0],M.dark); // deck (gantry 0 keeps the floor clear for the feeder)
    // equipment, kept on the far (z<0) side so the section view stays open
    const kit=[
      ()=>{box(g,[2.2,1.3,.7],[-6.5,-.6,-.68],M.cabinet);box(g,[1.6,.9,.5],[-9.6,-.8,-.75],M.white);for(let k=0;k<3;k++)box(g,[.04,.5,.36],[-5.6-k*.5,-.4,-.32],M.dark);},
      ()=>{box(g,[3,1.5,.8],[-3,-.5,-.6],M.cabinet);for(let k=0;k<6;k++){const c=add(g,new T.CylinderGeometry(.06,.06,1.3,10),M.copper,[-1.8-k*.45,-.5,-.15]);}box(g,[1.8,1.1,.6],[-8,-.7,-.7],M.white);cylX(g,.38,2.6,-10.5,-.75,-.55,M.tank);},
      ()=>{for(let k=0;k<2;k++)cylX(g,.55,3.2,-2.5-k*4,-.6,-.45,M.tank);box(g,[1.4,.8,.6],[-10.5,-.85,-.7],M.cabinet);},
      ()=>{box(g,[4,1.2,.75],[-3,-.7,-.62],M.white);box(g,[1.1,1.1,1.1],[-8,-.75,-.4],M.cabinet);cylX(g,.12,5,-8.8,.4,-.95,M.dark);},
      ()=>{box(g,[2.6,1.4,.7],[-2,-.6,-.66],M.cabinet);box(g,[2.6,1.4,.7],[-5.5,-.6,-.66],M.cabinet);box(g,[1.6,.6,.6],[-9,-1,-.7],M.white);},
      ()=>{cylX(g,.42,2.4,-3,-.7,-.55,M.tank);box(g,[3,1,.7],[-8,-.8,-.65],M.white);},
      ()=>{const reel=add(g,new T.CylinderGeometry(.9,.9,.6,32),M.rail,[-6,-.25,-.55]);reel.rotation.x=Math.PI/2;add(g,new T.CylinderGeometry(.5,.5,.62,24),M.dark,[-6,-.25,-.55]).rotation.x=Math.PI/2;box(g,[1.4,1,.6],[-10,-.8,-.7],M.cabinet);}
    ];kit[i]();
    for(let k=0;k<3;k++)add(g,new T.SphereGeometry(.05,8,6),M.lamp,[-2-k*4,1.12,-.6]);
    for(let x=-1;x>-gl;x-=3)for(const z of [-.62,-.08])rod(g,[x,.9,z],[x,1.2,z],.018,M.frame); // belt stands hang from the gantry roof
    bake(g,pickable);
  }

  // ---- 07 lining: instanced segments; ring j front face at ringFace(j) - X ----
  const MAX_R=72,lining=new T.InstancedMesh(segGeo,M.concrete,MAX_R*6);lining.userData.system='lining';lining.castShadow=lining.receiveShadow=true;lining.frustumCulled=false;systems.lining.add(lining);pickable.push(lining);
  // invert rails laid on the finished lining for the gantry wheels
  const rails=new T.Group();rails.userData.system='lining';systems.lining.add(rails);
  for(const z of [-.75,.75])box(rails,[SPEC.machineLength+4,.06,.08],[-(SPEC.machineLength+4)/2-SPEC.shieldLength+1.5,-1.66,z],M.dark);
  rails.children.forEach(o=>o.userData.keep=true);

  // ---- selection highlight ----
  const selectable=new Set(Object.values(M));
  const highlight=new Map();for(const m of selectable){const h=m.clone();h.emissive=new T.Color(0x5a3a22);h.emissiveIntensity=m===M.lamp?1.4:.5;if(m.userData.clip){h.clippingPlanes=m.clippingPlanes;}highlight.set(m,h);}
  const original=new Map();pickable.forEach(o=>original.set(o,o.material));
  let selected=null;
  function select(key){selected=key;for(const o of pickable){const base=original.get(o);o.material=(key&&o.userData.system===key&&highlight.has(base))?highlight.get(base):base;}}

  const mtx=new T.Matrix4(),q=new T.Quaternion(),one=V(1,1,1),zero=V(0,0,0);
  let ringRange=[-8,2],gantryCount=2;
  // opts: {rings:[jMin,jMax], gantries:n, section:bool}
  function update(pose,opts={}){
    const st=cycleState(pose.tMin),ex=pose.explode||0;
    if(opts.rings)ringRange=opts.rings;if(opts.gantries!=null)gantryCount=opts.gantries;
    plane.constant=opts.section?0:1e4;
    head.rotation.x=pose.spin||0;
    flight.children.forEach(c=>c.rotation.y=(pose.spin||0)*2.2);
    // cylinders
    st.cyl.forEach((L,i)=>{const c=cyls[i],rl=Math.max(.05,L-SPEC.cylBarrel+.2);c.rod.scale.set(1,rl,1);c.rod.position.x=-SPEC.cylBarrel+.2-rl/2;c.shoe.position.x=-L;});
    // erector
    arm.rotation.x=-st.erector.angle;
    const r=st.erector.r,dx=st.erector.x-SPEC.erectorX,rg=r-(SPEC.cylR-SPEC.liningRi)-.03;
    slide.scale.set(1,1,Math.max(.3,Math.abs(1.58-rg)/.16));slide.position.z=(1.58+rg)/2;
    beam.scale.x=Math.max(.2,Math.abs(dx)+.3);beam.position.set(dx/2,0,rg-.06);
    grip.position.set(dx,0,rg-.02);
    carried.visible=!!st.erector.carry;carried.position.set(dx,0,r-SPEC.cylR);
    waiting[0].visible=!st.erector.carry;
    // lining instances (machine frame)
    let n=0;for(let j=ringRange[0];j<=ringRange[1]&&n<MAX_R*6;j++)for(let k=0;k<6;k++){
      if(!placed(j,k,pose.tMin))continue;
      q.setFromAxisAngle(X_AXIS,-segAngle(j,k));lining.setMatrixAt(n++,mtx.compose(V(ringFace(j)-st.X-W/2,0,0),q,one));}
    for(let i=n;i<MAX_R*6;i++)lining.setMatrixAt(i,mtx.compose(zero,q,V(0,0,0)));
    lining.instanceMatrix.needsUpdate=true;lining.count=MAX_R*6;
    // muck flow (deterministic from pose.spin as a visual clock)
    const flowOn=pose.flow||0,clock=(pose.spin||0)*.035,len=gantryCount>=7?SPEC.machineLength-2:SPEC.shieldLength+gl*gantryCount-4;
    for(let i=0;i<muckN;i++){const u=((i/muckN)+clock)%1,p=muckPath(u,len),show=flowOn>0&&(i/muckN)<flowOn+.02&&p.x>-len-11;mtx.compose(p,q.identity(),show?one:V(0,0,0));muck.setMatrixAt(i,mtx);}
    muck.instanceMatrix.needsUpdate=true;
    beltTex.offset.x=clock*beltLen/1.2*.6;
    gantries.forEach((g,i)=>g.visible=i<gantryCount);
    {const end=-(SPEC.shieldLength+.3+gl*gantryCount),L=Math.max(1,beltStart-end);beltMesh.scale.x=L/beltLen;beltMesh.position.x=(beltStart+end)/2;rollers.count=Math.min(Math.ceil(beltLen/1.5),Math.ceil(L/1.5));}
    // explode
    for(const k of Object.keys(systems)){const o=EXPLODE[k];systems[k].position.set(o[0]*ex,o[1]*ex,o[2]*ex);}
  }
  const anchors={cutter:V(.1,1.6,1.2),shield:V(-3.2,R,0),thrust:V(-5,1.95,.2),erector:V(SPEC.erectorX,-1.62,.2),muck:V(-6,.6,-.4),backup:V(-SPEC.shieldLength-6,1.25,1.1),lining:V(-SPEC.shieldLength-3,SPEC.liningRo,.3)};
  function anchor(key,out=new T.Vector3()){root.updateMatrixWorld(true);return systems[key].localToWorld(out.copy(anchors[key]));}
  const stats={parts,segmentsPerRing:6,cylinders:cyls.length,gantries:gantries.length,spokes};
  return {root,systems,pickable,update,select,anchor,stats,M,plane,get selected(){return selected;}};
}

// Ground cutaway around the machine for the cycle view (machine frame, keeps z ≤ 0).
export function createGroundCut(M){
  const rand=rng(5),root=new T.Group();
  const soilTex=canvasTex(512,512,(x,w,h)=>{
    const bands=[['#8a6d50',0],['#9e8463',.12],['#86694e',.3],['#a68e6c',.38],['#7d6146',.55],['#94765a',.7],['#7a5f45',.86]];
    bands.forEach(([c,a],i)=>{x.fillStyle=c;x.fillRect(a*w,0,((bands[i+1]?.[1]??1)-a)*w,h);});
    for(let i=0;i<9000;i++){const v=rand();x.fillStyle=v>.5?`rgba(255,240,215,${rand()*.12})`:`rgba(60,40,20,${rand()*.16})`;x.fillRect(rand()*w,rand()*h,1+rand()*2,1+rand()*2);}
    for(let i=0;i<60;i++){x.fillStyle=`rgba(225,215,195,${.12+rand()*.18})`;x.beginPath();x.ellipse(rand()*w,rand()*h,1+rand()*3,1+rand()*2,rand()*3,0,7);x.fill();}});
  soilTex.repeat.set(1/17,1/9);
  const soil=new T.MeshStandardMaterial({map:soilTex,color:0xffffff,metalness:0,roughness:.97});
  const top=12,bottom=-7,depth=9,Rb=SPEC.bore/2,len=110;
  const s=new T.Shape();s.moveTo(0,top);s.lineTo(-depth,top);s.lineTo(-depth,bottom);s.lineTo(0,bottom);s.lineTo(0,-Rb);
  for(let i=1;i<=24;i++){const a=-Math.PI/2+Math.PI*i/24;s.lineTo(-Rb*Math.cos(a),Rb*Math.sin(a));}s.lineTo(0,top);
  const g=new T.ExtrudeGeometry(s,{depth:len,bevelEnabled:false,curveSegments:24});
  g.applyMatrix4(new T.Matrix4().set(0,0,-1,0, 0,1,0,0, 1,0,0,0, 0,0,0,1));
  // remap uvs: u from y (strata), v from x (along the street)
  const pos=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getY(i)-bottom)/(top-bottom)*17,pos.getX(i)+pos.getZ(i)*.3);
  const body=new T.Mesh(g,soil);body.receiveShadow=true;root.add(body);
  const ahead=new T.BoxGeometry(8,top-bottom,depth);ahead.translate(4,(top+bottom)/2,-depth/2);
  const apos=ahead.attributes.position,auv=ahead.attributes.uv;for(let i=0;i<apos.count;i++)auv.setXY(i,(apos.getY(i)-bottom)/(top-bottom)*17,apos.getX(i)+apos.getZ(i)*.3);
  const face=new T.Mesh(ahead,soil);face.receiveShadow=true;root.add(face);
  // street on top: asphalt, lane marks, a car passing overhead
  const asphalt=new T.Mesh(new T.BoxGeometry(len+8,.12,depth),new T.MeshStandardMaterial({color:0x3b3e40,roughness:.9}));asphalt.position.set(-len/2+4,top+.06,-depth/2);root.add(asphalt);
  const markMat=new T.MeshStandardMaterial({color:0xe9e3cf,roughness:.7});
  for(let x=2;x>-len;x-=6){const m=new T.Mesh(new T.BoxGeometry(3,.02,.15),markMat);m.position.set(x,top+.13,-depth/2);root.add(m);}
  const car=createCar(0xd8dadb);car.position.set(-10,top+.12,-2.4);root.add(car);
  return {root,soilTex,car,top};
}

// A Model Y–sized car (4.75 × 1.92 × 1.62 m) built from simple solids; used for scale.
export function createCar(color=0xe7e8e6){
  const g=new T.Group(),paint=new T.MeshStandardMaterial({color,metalness:.6,roughness:.3}),glass=new T.MeshStandardMaterial({color:0x1b2730,metalness:.3,roughness:.08}),tyre=new T.MeshStandardMaterial({color:0x1a1b1c,roughness:.8});
  const body=new T.Mesh(new T.BoxGeometry(4.75,.75,1.92),paint);body.position.y=.62;g.add(body);
  const cab=new T.Mesh(new T.BoxGeometry(2.6,.55,1.7),glass);cab.position.set(-.25,1.25,0);g.add(cab);
  const roof=new T.Mesh(new T.BoxGeometry(2.1,.06,1.6),paint);roof.position.set(-.35,1.56,0);g.add(roof);
  for(const x of [1.45,-1.45])for(const z of [-.85,.85]){const w=new T.Mesh(new T.CylinderGeometry(.36,.36,.24,20),tyre);w.rotation.x=Math.PI/2;w.position.set(x,.36,z);g.add(w);}
  g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
  return g;
}
