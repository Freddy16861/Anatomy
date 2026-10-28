import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {loft,panelOutline,panelRim,SHAPES} from './body.js';
import {BONES,SPEC,ACTUATORS,DESIGNS,FINGERS,FINGER_R,EXPLODE,isLinear,closeFinger,SYSTEMS} from './data.js';
const V=(...p)=>new T.Vector3(...p);

export function canvasTex(w,h,draw,repeat=true){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t;}

export function createMaterials(){
  const cells=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#2b3138';x.fillRect(0,0,w,h);for(let i=0;i<8;i++)for(let j=0;j<8;j++){const cx=16+i*32,cy=16+j*32;const g=x.createRadialGradient(cx-4,cy-4,2,cx,cy,14);g.addColorStop(0,'#9aa4ad');g.addColorStop(1,'#4b545d');x.fillStyle=g;x.beginPath();x.arc(cx,cy,13,0,7);x.fill();x.fillStyle='#c9a861';x.beginPath();x.arc(cx,cy,3,0,7);x.fill();}});
  const pcb=canvasTex(256,128,(x,w,h)=>{x.fillStyle='#12241c';x.fillRect(0,0,w,h);x.strokeStyle='#c9a861';x.globalAlpha=.5;for(let i=0;i<60;i++){x.beginPath();const y=Math.random()*h;x.moveTo(0,y);x.lineTo(w*Math.random(),y);x.lineTo(w*Math.random(),Math.random()*h);x.stroke();}x.globalAlpha=1;x.fillStyle='#0c0d0f';x.fillRect(40,30,70,70);x.fillRect(150,40,50,50);x.fillStyle='#8c939a';x.fillRect(48,38,54,54);});
  const P=o=>new T.MeshPhysicalMaterial(o),S=o=>new T.MeshStandardMaterial(o);
  const M={
    shell:P({color:0xd6d6d1,roughness:.42,metalness:0,clearcoat:.45,clearcoatRoughness:.2,side:T.DoubleSide}),
    visor:P({color:0x050608,roughness:.06,metalness:.25,clearcoat:1,clearcoatRoughness:.03}),
    cover:S({color:0x202124,metalness:.02,roughness:.92}),      // matte black covers: neck hood, harness, back of limbs
    shoe:S({color:0x1c1d20,metalness:.05,roughness:.78}),
    faceLine:S({color:0xffffff,emissive:0xf2f8ff,emissiveIntensity:2.2,roughness:.3}),
    graphite:S({color:0x2b2e33,metalness:.55,roughness:.42}),
    black:S({color:0x17191c,metalness:.35,roughness:.5}),
    joint:S({color:0x3a3e44,metalness:.7,roughness:.32}),
    alu:S({color:0xb7bcc1,metalness:1,roughness:.28}),
    rod:S({color:0xe9edf0,metalness:1,roughness:.08}),
    copper:S({color:0xb87333,metalness:.9,roughness:.33}),
    magnet:S({color:0x5d6670,metalness:.8,roughness:.3}),
    battery:S({map:cells,color:0xffffff,metalness:.4,roughness:.45}),
    batteryCase:S({color:0x4b5866,metalness:.6,roughness:.38}),
    pcb:S({map:pcb,color:0xffffff,metalness:.3,roughness:.5}),
    fin:S({color:0x9ea5ab,metalness:.9,roughness:.35}),
    rubber:S({color:0x0e0f10,metalness:0,roughness:.92}),
    lens:P({color:0x0a1420,roughness:.05,metalness:.6,clearcoat:1,emissive:0x0b2a44,emissiveIntensity:.6}),
    cable:S({color:0x1e1f22,metalness:.1,roughness:.7}),
    tendon:S({color:0xd9b56a,metalness:.95,roughness:.25}),
    can:S({color:0xc93b2b,metalness:.75,roughness:.3}),
    canTop:S({color:0xd0d4d8,metalness:1,roughness:.25}),
    box:S({color:0xb08a5a,metalness:0,roughness:.85}),
    boxTape:S({color:0xd8c9a3,metalness:0,roughness:.7}),
    stand:S({color:0x5b6166,metalness:.6,roughness:.5}),
    design:DESIGNS.map(d=>S({color:d.color,metalness:.45,roughness:.38,emissive:d.color,emissiveIntensity:.12}))
  };
  return M;
}

// ---------------- geometry helpers ----------------
// Lathe about y; profile [radius, y]. phi range lets shells split into front/back halves. sx/sz squash it.
function lathe(profile,{seg=40,phi0=0,phi=Math.PI*2,sx=1,sz=1}={}){const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),seg,phi0,phi);g.scale(sx,1,sz);g.computeVertexNormals();return g;}
// Smooth tapered limb profile from y0 (top) to y1 (bottom) with rounded ends.
function limbProfile(y0,y1,r0,r1,bulge=0,n=14){const pts=[];for(let i=0;i<=n;i++){const t=i/n,y=y0+(y1-y0)*t,end=Math.sin(Math.PI/2*Math.min(1,t*5))**.6*Math.sin(Math.PI/2*Math.min(1,(1-t)*5))**.6;pts.push([(r0+(r1-r0)*t+bulge*Math.sin(Math.PI*t))*Math.max(.25,end),y]);}return pts.reverse();} // ascending y keeps the lathe normals outward
const cylY=(r,h,seg=28,r2=r)=>new T.CylinderGeometry(r2,r,h,seg);
// Outer size is exactly w×h×d: the extrude bevel grows the outline by 0.9·r, so the shape is drawn that much smaller.
function roundedBox(W,H,d,r=.01,seg=3){const b=r*.9,w=W-2*b,h=H-2*b;r=Math.min(r,w/2-1e-4,h/2-1e-4);const s=new T.Shape(),x=w/2-r,y=h/2-r;s.moveTo(-x,-h/2);s.lineTo(x,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-y);s.lineTo(w/2,y);s.quadraticCurveTo(w/2,h/2,x,h/2);s.lineTo(-x,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,y);s.lineTo(-w/2,-y);s.quadraticCurveTo(-w/2,-h/2,-x,-h/2);
  const g=new T.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:b,bevelSegments:seg,curveSegments:seg*2});g.translate(0,0,-(d-2*r)/2);g.computeVertexNormals();return g;}
const AXIS={x:new T.Euler(0,0,Math.PI/2),y:new T.Euler(0,0,0),z:new T.Euler(Math.PI/2,0,0)};

function mesh(geo,mat,parent,{p=[0,0,0],r=[0,0,0],sys,keep=false}={}){const m=new T.Mesh(geo,mat);m.position.set(...p);m.rotation.set(...r);m.castShadow=m.receiveShadow=true;if(sys)m.userData.system=sys;if(keep)m.userData.keep=true;parent.add(m);return m;}

// Merge a group's static child meshes per material (keeps detail, cuts draw calls).
function bake(group){
  const by=new Map();group.updateMatrixWorld(true);const inv=group.matrixWorld.clone().invert();
  const list=[],walk=o=>{for(const c of o.children){if(c.userData.dynamic||c.userData.keep)continue;if(c.isMesh)list.push(c);else walk(c);}};walk(group);
  if(list.length<2)return;
  for(const o of list){const g=o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)),flat=g.index?g.toNonIndexed():g;
    for(const k of Object.keys(flat.attributes))if(!['position','normal','uv'].includes(k))flat.deleteAttribute(k);
    if(!flat.attributes.uv)flat.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(flat.attributes.position.count*2),2));
    const key=o.material;if(!by.has(key))by.set(key,[]);by.get(key).push(flat);o.parent.remove(o);}
  const prune=o=>{for(const c of [...o.children])if(!c.isMesh&&!c.userData.dynamic&&!c.userData.keep){prune(c);if(!c.children.length)o.remove(c);}};prune(group);
  for(const [mat,geos] of by){const m=new T.Mesh(mergeGeometries(geos),mat);m.castShadow=m.receiveShadow=true;m.userData.system=group.userData.system;group.add(m);}
}

// ---------------- actuator parts (shared with the cutaway lab) ----------------
export function rotaryActuator(M,design,r=.034,h=.05){
  const g=new T.Group();
  mesh(cylY(r,h*.62,32),M.alu,g,{p:[0,h*.12,0]});
  mesh(cylY(r*1.02,h*.1,32),M.design[design],g,{p:[0,h*.46,0]});
  mesh(cylY(r*.86,h*.22,32),M.joint,g,{p:[0,-h*.3,0]});
  mesh(cylY(r*.5,h*.08,24),M.black,g,{p:[0,-h*.44,0]});
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;mesh(cylY(r*.06,h*.05,8),M.rod,g,{p:[Math.cos(a)*r*.68,-h*.43,Math.sin(a)*r*.68]});}
  return g;
}
// Linear actuator: barrel along +y from the mount; rod slides out. Lengths are set every frame.
export function linearActuator(M,design,r=.016){
  const g=new T.Group(),barrel=new T.Group(),rod=new T.Group();g.add(barrel,rod);
  mesh(cylY(r,1,24),M.alu,barrel,{p:[0,.5,0]});
  mesh(cylY(r*1.12,.05,24),M.design[design],barrel,{p:[0,.03,0],keep:true});
  mesh(cylY(r*1.15,.035,24),M.joint,barrel,{p:[0,.0,0],keep:true});
  mesh(cylY(r*.48,1,16),M.rod,rod,{p:[0,-.5,0]});
  mesh(new T.SphereGeometry(r*.75,16,10),M.joint,rod,{p:[0,0,0],keep:true});
  g.userData={barrel,rod,r,dynamic:true};
  return g;
}

// ---------------- the hand ----------------
// Hand-local: fingers point −y, palm faces +z. Each finger: root (spread) → 3 phalanges rotating about x.
export function createHand(M,sys='hands',scale=1){
  const g=new T.Group(),fingers={};g.scale.setScalar(scale);
  const palm=new T.Group();g.add(palm);
  mesh(roundedBox(.084,.1,.03,.009),M.black,palm,{p:[0,-.048,0],sys});
  mesh(roundedBox(.078,.082,.012,.005),M.shell,palm,{p:[0,-.05,-.017],sys});
  mesh(roundedBox(.07,.07,.006,.003),M.graphite,palm,{p:[0,-.052,.016],sys});
  mesh(cylY(.03,.03,24),M.joint,palm,{p:[0,.005,0],sys});
  for(const f of FINGERS){
    const root=new T.Group();root.position.set(...f.base);g.add(root);
    if(f.id==='thumb'){root.rotation.set(0,0,f.spread);}else root.rotation.z=f.spread;
    const opp=new T.Group();root.add(opp);
    let parent=opp;const links=[];
    f.links.forEach((L,i)=>{const j=new T.Group();j.userData.dynamic=true;if(i)j.position.y=-f.links[i-1];parent.add(j);
      const w=FINGER_R*(i===2?.86:1);
      mesh(new T.CapsuleGeometry(w,L-w*1.6,4,12),M.black,j,{p:[0,-L/2,0],sys});
      mesh(new T.CylinderGeometry(w*1.06,w*1.06,w*1.7,14),M.black,j,{p:[0,0,0],r:[0,0,Math.PI/2],sys});
      mesh(roundedBox(w*1.5,L*.62,w*.6,w*.25,2),M.shell,j,{p:[0,-L*.52,-w*.78],sys});
      if(i===2)mesh(new T.SphereGeometry(w*.72,12,8),M.black,j,{p:[0,-L+w*.4,w*.42],sys}); // fingertip pad (tactile sensing on Gen 2)
      links.push(j);parent=j;});
    fingers[f.id]={root,opp,links,f};
  }
  // th: per-finger [mcp,pip,dip]; opp: thumb opposition (rad)
  function set(state){for(const f of FINGERS){const F=fingers[f.id],th=state.th[f.id]||[0,0,0];F.links.forEach((j,i)=>j.rotation.x=-th[i]);if(f.id==='thumb'){F.opp.rotation.set(0,-(state.opp||0)*1.1,0);}}}
  // Grip without an object: tendon travel only.
  function grip(v){const th={};for(const f of FINGERS)th[f.id]=closeFinger(f,v*.024,null).th;set({th,opp:.6*v});}
  for(const F of Object.values(fingers))for(const j of F.links)bake(j);bake(palm);
  g.userData={fingers,set,grip,dynamic:true};
  return g;
}

// ---------------- the robot ----------------
export function createRobot(){
  const M=createMaterials(),root=new T.Group(),bones={},pickable=[],parts={n:0},linears=[],rotaries=[],explodables=[],sysGroups=[],cache=new Map();
  for(const [n,parent,off,order] of BONES){const b=new T.Group();b.name=n;b.rotation.order=order;b.position.set(...off);(parent?bones[parent]:root).add(b);bones[n]=b;}
  // A part group hangs on a bone, belongs to a system and has its own explode offset (bone-local).
  const part=(bone,sys,offset=[0,0,0],shared=false)=>{const key=bone+'|'+sys;if(shared&&cache.has(key))return cache.get(key);const g=new T.Group();if(shared)cache.set(key,g);g.userData={system:sys,offset:V(...offset)};bones[bone].add(g);explodables.push(g);sysGroups.push(g);return g;};
  const shell=(bone,geo,offset,pos=[0,0,0],rot=[0,0,0],mat=M.shell,sys='shell')=>{const g=part(bone,sys,offset);mesh(geo,mat,g,{p:pos,r:rot,sys});return g;};
  // A white panel cut from a segment loft; it flies out along its own facing direction when exploded.
  const DEG=Math.PI/180;
  // A rolled rim along its outline gives each panel a visible thickness instead of a paper edge.
  const panel=(bone,sec,{tc=0,hw=Math.PI,v0=0,v1=1,vr=null,s=1.012,mat=M.shell,out=.14,sys='shell',rim=.0032}={})=>{
    const g=shell(bone,loft(sec,{tc,hw,v0,v1,vr,s}),[Math.sin(tc)*out,0,Math.cos(tc)*out],[0,0,0],[0,0,0],mat,sys);
    for(const loop of panelRim(sec,{tc,hw,v0,v1,vr,s:s-.004}))mesh(new T.TubeGeometry(new T.CatmullRomCurve3(loop,true,'catmullrom',.1),Math.max(48,loop.length),rim,6,true),mat,g,{sys});
    return g;};
  // The black under-layer, split front/back so it can open up too.
  const core=(bone,sec,{v0=0,v1=1,s=1,out=.07,sys='shell'}={})=>{
    shell(bone,loft(sec,{tc:0,hw:Math.PI/2,v0,v1,s}),[0,0,out],[0,0,0],[0,0,0],M.cover,sys);
    shell(bone,loft(sec,{tc:Math.PI,hw:Math.PI/2,v0,v1,s}),[0,0,-out],[0,0,0],[0,0,0],M.cover,sys);};

  // --- pelvis & waist (legs system core) ---
  {const c=part('pelvis','legs',[0,0,0],true);
    mesh(roundedBox(.24,.11,.14,.03),M.graphite,c,{p:[0,.01,0]});
    for(const k of [1,-1])mesh(cylY(.045,.07,24),M.joint,c,{p:[k*SPEC.hipW,.0,0],r:[0,0,Math.PI/2]});
    mesh(cylY(.05,.05,28),M.joint,c,{p:[0,.075,0]});
    // no pelvis cover: the hip actuators are exposed (official photos); large dark housings around them
    for(const k of [1,-1]){mesh(roundedBox(.1,.115,.135,.022),M.black,c,{p:[k*.088,-.008,.004]});mesh(cylY(.052,.03,32),M.graphite,c,{p:[k*.138,-.008,.004],r:[0,0,Math.PI/2]});
      for(const [y,z] of [[.035,.05],[-.05,.05],[.035,-.045],[-.05,-.045]])mesh(cylY(.005,.006,8),M.rod,c,{p:[k*.141,y,z],r:[0,0,Math.PI/2]});}
    mesh(roundedBox(.09,.07,.1,.02),M.black,c,{p:[0,-.03,.01]});
  }
  // --- torso: spine, abdomen, battery, compute ---
  {const c=part('torso','torso',[0,0,0],true);
    mesh(roundedBox(.07,.42,.05,.015),M.graphite,c,{p:[0,.2,-.035]});
    for(let i=0;i<5;i++)mesh(roundedBox(.16-i*.004,.02,.11,.008),M.black,c,{p:[0,.05+i*.032,-.005]}); // abdomen ribs, inside the ribbed cover
    mesh(roundedBox(.3,.05,.12,.02),M.graphite,c,{p:[0,.405,-.01]});
    mesh(cylY(.035,.06,20),M.joint,c,{p:[0,.47,-.01]});
    const bat=part('torso','torso',[0,0,.42]);
    mesh(roundedBox(.24,.2,.12,.012),M.batteryCase,bat,{p:[0,.3,-.005],sys:'torso'});
    mesh(new T.PlaneGeometry(.2,.18),M.battery,bat,{p:[0,.3,.0551],sys:'torso'});
    for(const k of [1,-1])mesh(cylY(.008,.17,10),M.copper,bat,{p:[k*.106,.3,.05],sys:'torso'});
    const cmp=part('torso','torso',[0,-.04,.3]);
    mesh(roundedBox(.17,.075,.025,.006),M.pcb,cmp,{p:[0,.13,-.01],sys:'torso'});
    for(let i=0;i<8;i++)mesh(new T.BoxGeometry(.004,.065,.022),M.fin,cmp,{p:[-.07+i*.02,.13,.012],sys:'torso'});
    // black torso under-layer (shows as the shoulder harness and side panels), ribbed black abdomen,
    // white chest plate wrapping round the front with a curved lower edge, and a white back plate
    const T0=SHAPES.torso();core('torso',T0,{out:.1});
    shell('torso',loft(SHAPES.abdomen(),{}),[0,0,0],[0,0,0],[0,0,0],M.cover,'torso');
    panel('torso',T0,{tc:0,hw:78*DEG,vr:d=>[.1+.05*(d/(78*DEG))**2,.9-.13*(d/(78*DEG))**2],out:.22});
    panel('torso',T0,{tc:Math.PI,hw:62*DEG,vr:d=>[.13+.03*(d/(62*DEG))**2,.86-.06*(d/(62*DEG))**2],out:.22});
  }
  // --- neck & head ---
  {const c=part('neck','head',EXPLODE.head);
    mesh(rotaryActuator(M,0,.022,.03).children[0].geometry,M.alu,c,{p:[0,.0,0]});
    // matte black hood from the chest up to the head (covers the 2-DoF neck)
    mesh(lathe([[.085,-.05],[.062,-.025],[.045,.01],[.04,.05],[.042,.08]],{sx:1.2,sz:.95}),M.cover,c,{sys:'head'});
    const h=part('head','head',EXPLODE.head);
    // the head: an egg wrapped in the matte fabric hood, with a glossy black face shell on the front;
    // a thin light line runs round the edge of the face shell (official images)
    const HD=SHAPES.head(),face={tc:0,hw:74*DEG,vr:d=>[.04+.05*(d/(74*DEG))**2,.86-.12*(d/(74*DEG))**2],s:1.01};
    mesh(loft(HD,{}),M.cover,h,{sys:'head'});
    mesh(loft(HD,face),M.visor,h,{sys:'head'});
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(panelOutline(HD,{...face,s:1.018})),160,.0023,8,false),M.faceLine,h,{sys:'head'});
    mesh(cylY(.036,.03,24),M.cover,h,{p:[0,.012,0],sys:'head'});
  }
  // --- arms ---
  for(const s of ['L','R']){const k=s==='L'?1:-1;
    const ua=part(`upperArm${s}`,'arms',[0,0,0],true);
    mesh(cylY(.016,.2,14),M.graphite,ua,{p:[0,-.13,0]});
    mesh(cylY(.028,.04,22),M.joint,ua,{p:[0,-SPEC.upperArm,0],r:[0,0,Math.PI/2]});
    const UA=SHAPES.upperArm(k);core(`upperArm${s}`,UA,{s:.97,out:.05});
    panel(`upperArm${s}`,UA,{tc:k*90*DEG,hw:150*DEG,v0:0,v1:.3,out:.16});            // deltoid cap
    panel(`upperArm${s}`,UA,{tc:k*90*DEG,hw:Math.PI,v0:.315,v1:.97,out:.12});        // arm sleeve, seam above
    for(let i=0;i<4;i++)shell(`upperArm${s}`,roundedBox(.012,.02,.055,.004),[k*.16,0,0],[k*.05,-.175-i*.021,0],[0,0,0],M.cover); // quilted black elbow pad on the outside
    const fa=part(`forearm${s}`,'arms',[0,0,0],true);
    mesh(cylY(.014,.2,14),M.graphite,fa,{p:[0,-.12,0]});
    mesh(cylY(.026,.03,20),M.joint,fa,{p:[0,-SPEC.forearm,0],r:[Math.PI/2,0,0]});
    mesh(cylY(.03,.12,22,.026),M.black,fa,{p:[0,-.075,0]});
    // white forearm sleeve over the outer and back side; the inner front stays open on the drive and chrome rods
    panel(`forearm${s}`,SHAPES.forearm(k),{tc:k*90*DEG+Math.PI*k*.25,hw:125*DEG,v0:.02,v1:.82,s:1,out:.12});
    const hp=part(`hand${s}`,'hands',[k*EXPLODE.hands[0],EXPLODE.hands[1],EXPLODE.hands[2]]);
    const hand=createHand(M,'hands');hand.rotation.y=-k*Math.PI/2;if(s==='L')hand.scale.x=-1;hp.add(hand);bones[`hand${s}`].userData.hand=hand;
  }
  // --- legs ---
  for(const s of ['L','R']){const k=s==='L'?1:-1;
    const th=part(`thigh${s}`,'legs',[0,0,0],true);
    mesh(cylY(.022,.32,16),M.graphite,th,{p:[0,-.2,0]});
    mesh(cylY(.03,.075,22),M.graphite,th,{p:[0,-SPEC.thigh,0],r:[0,0,Math.PI/2]});
    const TH=SHAPES.thigh(k);core(`thigh${s}`,TH,{s:.97,out:.08});
    // white over the front and outside; the black inner panel widens diagonally toward the knee (photos)
    panel(`thigh${s}`,TH,{tc:k*40*DEG,hw:118*DEG,vr:d=>{const inner=Math.max(0,-k*d/(118*DEG));return [.1+.05*inner,.97-.35*inner**2];},out:.18});
    mesh(roundedBox(.09,.075,.1,.02),M.cover,th,{p:[0,-SPEC.thigh+.005,.005]}); // black knee module (no ball joint)
    const sh=part(`shank${s}`,'legs',[0,0,0],true);
    mesh(cylY(.02,.33,16),M.graphite,sh,{p:[0,-.2,0]});
    mesh(cylY(.034,.06,24),M.joint,sh,{p:[0,-SPEC.shank,0],r:[0,0,Math.PI/2]});
    const SH=SHAPES.shank(k);core(`shank${s}`,SH,{s:.96,out:.06});
    panel(`shank${s}`,SH,{tc:k*18*DEG,hw:100*DEG,v0:.06,v1:.93,out:.16}); // white shin plate; black calf behind with the ankle rods exposed
    const ft=part(`foot${s}`,'feet',EXPLODE.feet);
    // a black sneaker-like shoe: lofted along its length, flat sole, raised instep, rounded toe
    {const g=loft(SHAPES.shoe(),{nv:40,nt:40});g.rotateX(Math.PI/2);g.translate(0,-SPEC.ankleH+.026,0);mesh(g,M.shoe,ft,{sys:'feet'});
     const sole=loft(SHAPES.shoe(),{nv:40,nt:40,s:1.02,tc:0,hw:Math.PI*.3});sole.rotateX(Math.PI/2);sole.translate(0,-SPEC.ankleH+.026,0);mesh(sole,M.rubber,ft,{sys:'feet'});}
    mesh(roundedBox(.06,.035,.07,.014),M.shoe,ft,{p:[0,-.03,-.01],sys:'feet'});
    mesh(cylY(.012,.07,12),M.copper,ft,{p:[0,-.055,.04],r:[0,0,Math.PI/2],sys:'feet'});
    const toe=part(`toe${s}`,'feet',EXPLODE.feet);
    mesh(cylY(.008,SPEC.footW*.8,12),M.joint,toe,{p:[0,.02,0],r:[0,0,Math.PI/2],sys:'feet'}); // toe hinge (the shoe covers the toe section)
  }
  // --- 28 body actuators ---
  for(const a of ACTUATORS){
    const sysG=part(a.bone,a.sys,[0,0,0],true);
    if(isLinear(a)){const la=linearActuator(M,a.d,a.d===5?.019:a.d===4?.015:.009);la.position.set(...a.a);sysG.add(la);linears.push({a,g:la,parent:bones[a.bone],child:bones[a.child]});}
    else{const ra=rotaryActuator(M,a.d,a.d===2?.04:a.d===1?.033:.022,a.d===2?.055:.045);ra.position.set(...a.at);ra.rotation.copy(AXIS[a.axis]);sysG.add(ra);rotaries.push({a,g:ra});}
  }
  // bake static meshes per part group
  for(const g of sysGroups){let n=0;g.traverse(o=>{if(o.isMesh)n++;});parts.n+=n;bake(g);}
  root.traverse(o=>{if(o.isMesh){if(!o.userData.system){let p=o.parent;while(p&&!p.userData.system)p=p.parent;o.userData.system=p?.userData.system;}pickable.push(o);}});

  // ---- selection highlight & shell ghosting ----
  const base=new Map(),hi=new Map();
  for(const o of pickable){base.set(o,o.material);if(!hi.has(o.material)){if(o.material===M.cover||o.material===M.shoe){hi.set(o.material,o.material);continue;} // matte black stays black when selected
    const h=o.material.clone();h.emissive=new T.Color(0x8a4a2c);h.emissiveIntensity=.28;hi.set(o.material,h);}}
  let selected=null,ghost=false;
  function paint(){for(const o of pickable){const b=base.get(o);o.material=selected&&o.userData.system===selected?hi.get(b):b;}}
  function select(key){if(key===selected)return;selected=key;paint();}
  function setGhost(v){if(v===ghost)return;ghost=v;for(const m of [M.shell,hi.get(M.shell),M.visor,hi.get(M.visor),M.cover,hi.get(M.cover)].filter(Boolean)){m.transparent=v;m.opacity=v?.13:1;m.depthWrite=!v;m.needsUpdate=true;}}

  const tmp=new T.Matrix4(),pv=new T.Vector3(),up=V(0,1,0),q=new T.Quaternion();
  function update(pose,{explode=0}={}){
    for(const [n] of BONES){const e=pose.j[n]||[0,0,0];bones[n].rotation.set(e[0],e[1],e[2]);}
    bones.pelvis.position.set(...pose.root);
    for(const g of explodables){if(!g.userData.home)g.userData.home=g.position.clone();g.position.copy(g.userData.home).addScaledVector(g.userData.offset,explode);}
    for(const s of ['L','R']){const h=bones[`hand${s}`].userData.hand;h.userData.grip(pose.grip?.[s]??.15);}
    root.updateMatrixWorld(true);
    for(const {a,g,parent,child} of linears){
      // B (child-local) expressed in the parent bone frame, then point the barrel from A at it
      tmp.copy(parent.matrixWorld).invert().multiply(child.matrixWorld);pv.set(...a.b).applyMatrix4(tmp);
      const sysG=g.parent;pv.sub(sysG.position);const A=g.position,d=pv.clone().sub(A),L=d.length();
      q.setFromUnitVectors(up,d.normalize());g.quaternion.copy(q);
      const {barrel,rod}=g.userData,bl=Math.max(.04,L*.58);barrel.scale.set(1,bl,1);rod.position.y=L;rod.scale.set(1,Math.max(.02,L-bl*.75)/1,1);
      rod.children.forEach(c=>{if(c.geometry.type==='SphereGeometry')c.scale.set(1,1/Math.max(.02,L-bl*.75),1);});
      barrel.children.forEach(c=>{if(c.userData.keep)c.scale.set(1,1/bl,1);});
      g.userData.length=L;
    }
  }
  const anchorsLocal={shell:['shankL',[.13,-.2,0]],head:['head',[.08,.16,.05]],torso:['torso',[.15,.3,.12]],arms:['forearmR',[-.05,-.12,0]],legs:['thighR',[-.03,-.38,.05]],hands:['handL',[.05,-.08,0]],feet:['footR',[-.06,-.05,.12]]};
  function anchor(key,out=new T.Vector3()){const [b,l]=anchorsLocal[key];const g=sysGroups.find(g=>g.parent===bones[b]&&g.userData.system===key)||bones[b];root.updateMatrixWorld(true);return g.localToWorld(out.set(...l));}
  const stats={parts:parts.n,actuators:linears.length+rotaries.length,linear:linears.length,rotary:rotaries.length,systems:Object.keys(SYSTEMS).length};
  return {root,bones,pickable,update,select,setGhost,anchor,stats,M,linears,get ghost(){return ghost;}};
}
