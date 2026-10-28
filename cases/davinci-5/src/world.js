import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {mesh,cylY,V} from './geo.js';
import {sample,lerp,smooth,clamp,mix,add,sub,scale,norm,OR,PORTS,CART,CAMERA_ARM,SITE,ARM,armIK,armChain,dockArm,orTips,needleTip,needleTail,needlePoint,needleAngle,NEEDLE_OUT,wristPose,WRIST,SYSTEM_KEYS,DEG} from './data.js';
import {makeMaterials} from './materials.js';
import {createCart} from './cart.js';
import {createConsole,CONSOLE} from './console.js';
import {createInstrument} from './instrument.js';
import {createTable,createPatient,createTower,createLights,createCavity,createLineup,surfaceY} from './room.js';

// Where the three units stand in the room (metres). The console sits away from the sterile field, the tower
// within ~3 m of the cart (readiness guide); the exact layout is 示意.
export const LAYOUT=Object.freeze({console:{p:[-2.45,0,1.35],ry:-1.1},tower:{p:[1.25,0,-1.25],ry:-2.4}});

// One complete scene for the lab and the scroll story.
export function createWorld(renderer){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.localClippingEnabled=true;
  const scene=new T.Scene(),bg=new T.Color(0x1b2124),bgIn=new T.Color(0x120706);scene.background=bg;
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;const envTex=pmrem.fromEquirectangular(env).texture;scene.environment=envTex;scene.environmentIntensity=.8;env.dispose();pmrem.dispose();
  const hemi=new T.HemisphereLight(0xeef3f6,0x2c2a28,.6);scene.add(hemi);
  const sun=new T.DirectionalLight(0xfff4e6,2.4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03;sun.shadow.bias=-.0003;Object.assign(sun.shadow.camera,{left:-2.6,right:2.6,top:2.6,bottom:-2.6,near:.1,far:12});scene.add(sun,sun.target);
  const rim=new T.DirectionalLight(0xa9c8ff,1.1);rim.position.set(-3,3,-3);scene.add(rim);
  const fill=new T.DirectionalLight(0xffe9cf,.45);fill.position.set(3,1,3);scene.add(fill);
  // the endoscope's own light, for the inside view
  const scopeLight=new T.SpotLight(0xfff4ea,0,.6,.8,.6,1.2);scopeLight.castShadow=true;scopeLight.shadow.mapSize.set(1024,1024);scopeLight.shadow.camera.near=.005;scene.add(scopeLight,scopeLight.target);
  const M=makeMaterials();

  const room=new T.Group();scene.add(room);
  const floor=mesh(new T.PlaneGeometry(26,26),M.floor,room,{r:[-Math.PI/2,0,0],shadow:false});floor.receiveShadow=true;
  const table=createTable(M);room.add(table);const patient=createPatient(M);room.add(patient);
  const tower=createTower(M);tower.position.set(...LAYOUT.tower.p);tower.rotation.y=LAYOUT.tower.ry;room.add(tower);
  const lights=createLights(M);room.add(lights);
  const consoleOR=createConsole(M);consoleOR.root.position.set(...LAYOUT.console.p);consoleOR.root.rotation.y=LAYOUT.console.ry;room.add(consoleOR.root);
  const cart=createCart(M);scene.add(cart.root);
  const consoleLab=createConsole(M);scene.add(consoleLab.root);
  const big=createInstrument(M,'needle');big.root.scale.setScalar(.001);scene.add(big.root);
  const cavity=createCavity(M);scene.add(cavity.root);
  const lineup=createLineup(M);scene.add(lineup.root);
  // overlays: remote-centre dot and axis, the instrument-axis line, traces, force arrow, gas particles
  const ov=new T.Group();scene.add(ov);
  // remote-centre view: a slice of abdominal wall around port 4, so "the port never moves" has something to sit in
  const wallMat=new T.MeshPhysicalMaterial({color:0xd9a48a,roughness:.55,transparent:true,opacity:.55,depthWrite:false,side:T.DoubleSide});
  const wall=mesh(new T.CylinderGeometry(.16,.16,OR.wall,48),wallMat,scene,{p:PORTS[3],shadow:false});wall.visible=false;
  const wallRim=mesh(new T.TorusGeometry(.16,.0025,8,64),M.ghost,wall,{r:[Math.PI/2,0,0],shadow:false});
  const rcmDot=mesh(new T.SphereGeometry(.009,20,14),M.rcmDot,ov,{shadow:false});rcmDot.renderOrder=5;
  const axisLine=mesh(cylY(.0018,1,8),M.axis,ov,{shadow:false});axisLine.renderOrder=4;
  const yawLine=mesh(cylY(.0012,1,8),M.ghost,ov,{shadow:false});
  const ring=mesh(new T.TorusGeometry(.03,.002,8,48),M.rcmDot,ov,{shadow:false});
  const traceN=160,traceGeo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(traceN*3),3)),trace=new T.Line(traceGeo,M.trace);ov.add(trace);
  const tipGeo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(traceN*3),3)),tipTrace=new T.Line(tipGeo,M.traceTip);ov.add(tipTrace);
  const arrow=new T.Group();ov.add(arrow);const arrowShaft=mesh(cylY(.0007,1,8),M.force,arrow,{shadow:false}),arrowHead=mesh(new T.ConeGeometry(.0018,.004,12),M.force,arrow,{shadow:false});arrowShaft.renderOrder=arrowHead.renderOrder=6;
  const gasN=500,gasGeo=new T.BufferGeometry(),gasPos=new Float32Array(gasN*3),gasSeed=[];for(let i=0;i<gasN;i++){gasSeed.push([Math.random(),Math.random(),Math.random(),Math.random()]);}gasGeo.setAttribute('position',new T.BufferAttribute(gasPos,3));
  const gas=new T.Points(gasGeo,M.gas);ov.add(gas);
  scene.traverse(o=>{if(o.isMesh&&o.material.userData?.env!=null){o.material.envMap=envTex;o.material.envMapIntensity=o.material.userData.env;}});
  for(const id of ['xi','dv5']){const c=lineup.items[id].userData.cart;c.update([0,1,2,3].map(i=>dockArm(i,1,orTips(0)[i],1)));}

  let cut=false;
  const toolQ=(i,time)=>({roll:20*Math.sin(time*.7+i),pitch:18*Math.sin(time*.9+i*1.3),yaw:15*Math.sin(time*.6+i),grip:20+15*Math.sin(time*1.4+i)});
  function setLine(m,a,b){const d=sub(b,a),L=Math.hypot(...d);m.position.set(...mix(a,b,.5));m.quaternion.setFromUnitVectors(V(0,1,0),V(...norm(d)));m.scale.set(1,L,1);}
  function apply(mode,p,{cut:c=false,selected:sel=null,time=0}={}){
    const s=sample(mode,p);
    room.visible=mode==='or';cart.root.visible=['or','cart','rcm','surgery'].includes(mode);consoleLab.root.visible=mode==='console';big.root.visible=mode==='wrist';
    cavity.root.visible=mode==='surgery';lineup.root.visible=mode==='compare';ov.visible=['rcm','console','surgery'].includes(mode);
    scene.background=mode==='surgery'?bgIn:bg;hemi.intensity=mode==='surgery'?.08:.6;sun.intensity=mode==='surgery'?0:2.4;rim.intensity=mode==='surgery'?.05:1.1;fill.intensity=mode==='surgery'?.05:.45;scene.environmentIntensity=mode==='surgery'?.25:.8;
    scopeLight.intensity=0;sun.castShadow=mode!=='surgery';
    const wantCut=c&&mode==='cart';if(wantCut!==cut){cut=wantCut;cart.setCut(cut);}cart.inner.forEach(g=>g.visible=cut);
    cart.select(mode==='cart'&&sel?sel:null);wall.visible=mode==='rcm';
    for(const o of [rcmDot,axisLine,yawLine,ring,trace,tipTrace,arrow,gas])o.visible=false;
    if(mode==='or'){cart.root.position.set(0,0,CART.drive*s.drive);const q=[0,1,2,3].map(i=>toolQ(i,s.time||0));cart.update(s.arms,{tools:s.insert>.02?1:0,qs:q.map((v,i)=>s.operate?v:{})});
      consoleOR.update({sit:smooth(.55,.75,p),headIn:smooth(.68,.76,p),hand:[18*Math.sin((s.time||0)*.9),10*Math.sin((s.time||0)*1.3)]});}
    if(mode==='cart'){cart.root.position.set(0,0,0);cart.update(s.arms,{split:s.split,joints:s.joints,tools:1});}
    if(mode==='rcm'){cart.root.position.set(0,0,0);const base=[0,1,2,3].map(i=>dockArm(i,1,orTips(0)[i],1));base[3]=s.arm;cart.update(base,{tools:1,qs:[{},{},{},{grip:25}],only:3});
      const R=s.arm.R;rcmDot.visible=ring.visible=true;rcmDot.position.set(...R);ring.position.set(...R);ring.quaternion.setFromUnitVectors(V(0,0,1),V(...s.arm.u));
      axisLine.visible=true;setLine(axisLine,add(s.arm.C,scale(s.arm.u,.05)),sub(s.arm.tip,scale(s.arm.u,.03)));
      yawLine.visible=s.phase>=2;setLine(yawLine,sub(R,scale(s.arm.a,.12)),add(s.arm.A,scale(s.arm.a,.12)));
      // trace of the spar top (C) over the last stretch: it sweeps widely while R stays put
      trace.visible=s.phase>=1;const pa=traceGeo.attributes.position;for(let k=0;k<traceN;k++){const pk=Math.max(0,p-(traceN-1-k)*.0015),ck=sample('rcm',pk).arm;pa.setXYZ(k,...ck.C);}pa.needsUpdate=true;traceGeo.computeBoundingSphere();
      tipTrace.visible=s.phase>=1;const pt=tipGeo.attributes.position;for(let k=0;k<traceN;k++){const pk=Math.max(0,p-(traceN-1-k)*.0015),ck=sample('rcm',pk).arm;pt.setXYZ(k,...ck.tip);}pt.needsUpdate=true;tipGeo.computeBoundingSphere();}
    if(mode==='wrist'){const e=s.explode;big.root.position.set(0,0,0);big.root.rotation.set(0,0,0);big.update({...s.q,discs:s.discs},{explode:e,cables:s.cables,travel:s.travel});}
    if(mode==='console'){consoleLab.root.position.set(0,0,0);consoleLab.root.rotation.set(0,0,0);consoleLab.update({sit:s.sit,headIn:s.headIn,hand:s.hand,clutch:s.clutch});
      // hand path (orange) and the instrument tip path it produces (blue, scaled), drawn beside the right grip
      trace.visible=tipTrace.visible=s.phase>=1;const o=[CONSOLE.hand[0],CONSOLE.hand[1],CONSOLE.hand[2]],tipO=[.62,1.12,.42];
      const pa=traceGeo.attributes.position,pt=tipGeo.attributes.position;for(let k=0;k<traceN;k++){const pk=Math.max(.16,p-(traceN-1-k)*.0016),sk=sample('console',pk);pa.setXYZ(k,o[0]+sk.hand[0]*.001,o[1]+sk.hand[1]*.001,o[2]+.002);pt.setXYZ(k,tipO[0]+sk.tip[0]*.003,tipO[1]+sk.tip[1]*.003,tipO[2]);}
      pa.needsUpdate=pt.needsUpdate=true;traceGeo.computeBoundingSphere();tipGeo.computeBoundingSphere();}
    if(mode==='surgery'){cart.root.position.set(0,0,0);const ch=surgeryArms(s);cart.update(ch.chains,{tools:1,qs:ch.qs});
      cavity.setNeedle(s.phi,{pull:s.pull});cavity.deform({lift:s.lift,phi:s.phi,dimple:s.needleForce>.4&&s.phase>=2&&s.phase<=3?s.needleForce/1.6:0});
      const sc=ch.chains[CAMERA_ARM];scopeLight.intensity=1.6;scopeLight.position.set(...sc.tip);scopeLight.target.position.set(...SITE.c);
      // force arrow at the active tip
      arrow.visible=s.force>.05;const at=s.needleForce>=s.liftForce?needleTip(s.phi):[SITE.c[0],SITE.c[1]+SITE.slab[1]/2+s.lift*.001,SITE.c[2]-.006],dir=s.needleForce>=s.liftForce?[0,.6,.8]:[0,-1,0],L=.004+s.force*.006;
      arrowShaft.scale.set(1,L,1);arrowShaft.position.set(0,L/2,0);arrowHead.position.set(0,L+.002,0);arrow.position.set(...at);arrow.quaternion.setFromUnitVectors(V(0,1,0),V(...norm(dir)));
      gas.visible=s.gas>.01&&s.gas<.999;const D=OR.dome;for(let i=0;i<gasN;i++){const g=gasSeed[i],port=PORTS[i%4],k=(g[0]+time*.35)%1,sp=s.gas;const dir=norm([g[1]-.5,-.6-g[2]*.4,g[3]-.5]);gasPos.set(add(port,scale(dir,k*.16*sp)),i*3);}gasGeo.attributes.position.needsUpdate=true;}
    if(mode==='compare'){Object.entries(lineup.pivots).forEach(([id,o],k)=>{const r=s.reveal[k];o.visible=r>.01;o.position.y=-(1-r)*.3;});}
    const f=frame(mode,s);sun.target.position.copy(f.target);sun.position.copy(f.target).add(V(1.6,3.2,2.2));
    return s;}
  // Arm targets in the suturing scene: arm 4 holds the needle, arm 2 lifts the far edge, arm 1 holds tissue aside.
  function surgeryArms(s){const top=SITE.c[1]+SITE.slab[1]/2,a=needleAngle(s.phi),grasp=needlePoint(a+Math.PI-.75);
    const lift=[SITE.c[0]+.002,top+s.lift*.001+.002,SITE.c[2]-.006],aside=[SITE.c[0]+.03,top+.012,.04];
    const wristAt=(i,t,back=.011)=>{const u=norm(sub(PORTS[i],t));return add(t,scale(u,back));};
    const scopeT=add(PORTS[CAMERA_ARM],scale(norm(sub([SITE.c[0]+.01,SITE.c[1],SITE.c[2]],PORTS[CAMERA_ARM])),.16));
    const chains=[armIK(0,wristAt(0,aside)),armIK(1,wristAt(1,lift)),armIK(2,scopeT),armIK(3,wristAt(3,grasp,.009))];
    const qs=[{grip:4,pitch:20},{grip:s.lift>1?4:30,pitch:-25},{},{grip:5,roll:-(s.phi/DEG)*.35,pitch:30}];
    return {chains,qs};}
  // Camera aim and the height that must fit, per mode.
  function frame(mode,s){
    if(mode==='or'){const k=s.p;if(k<.18)return {target:V(-.55,1.0,.25),h:3.5};if(k<.56)return {target:V(0,1.15,.75),h:lerp(3.2,2.5,smooth(.18,.56,k))};if(k<.72)return {target:V(.1,1.3,.25),h:1.6};return {target:V(-.6,1.05,.45),h:lerp(1.8,3.4,smooth(.72,.9,k))};}
    if(mode==='cart')return {target:V(-.15,lerp(1.1,1.55,s.explode),.4),h:lerp(2.5,3.5,s.explode)};
    if(mode==='rcm')return {target:V(.15,1.28,-.2),h:1.25};
    if(mode==='wrist'){const z=s.zoom;const housing=s.p<.32;return housing?{target:V(0,lerp(.2,.4,smooth(.12,.24,s.p)),0),h:lerp(.52,.16,smooth(.12,.24,s.p))}:{target:V(0,lerp(.4,-.006,z),0),h:lerp(.16,.055,z)};}
    if(mode==='console')return {target:V(.1,lerp(1.0,1.02,s.sit),.25),h:lerp(2.25,1.55,smooth(.1,.3,s.p))};
    if(mode==='surgery')return {target:V(SITE.c[0]+.004,SITE.c[1]+.006,SITE.c[2]),h:lerp(.2,.14,smooth(.1,.24,s.p))};
    return {target:V(0,1.1,0),h:5.8};}
  function dirFor(mode,view){
    if(mode==='rcm')return ({iso:[-.3,.3,-1.2],front:[1.6,.15,0],side:[0,.15,-1.7],top:[.1,1.8,-.2],rear:[-1.6,.3,.2]})[view];
    if(mode==='wrist')return ({iso:[1.1,.45,1.3],front:[0,.05,1.8],side:[1.8,.1,0],top:[.1,1.8,.2],rear:[-.3,.3,-1.8]})[view];
    if(mode==='console')return ({iso:[1.4,.55,1.25],front:[0,.2,1.8],side:[1.8,.2,0],top:[0,1.8,.4],rear:[-.4,.3,-1.8]})[view];
    if(mode==='surgery')return ({iso:[.55,1.6,-.45],front:[1.4,.75,0],side:[0,.8,-1.5],top:[.1,1.8,0],rear:[-1.3,.6,.2]})[view];
    if(mode==='compare')return ({iso:[.15,.32,1.7],front:[0,.1,1.8],side:[1.8,.2,0],top:[0,1.8,.2],rear:[0,.3,-1.8]})[view];
    if(mode==='cart')return ({iso:[-1.25,.55,1.2],front:[-1.8,.15,0],side:[0,.15,1.8],top:[-.1,1.8,.2],rear:[1.8,.3,0]})[view];
    return ({iso:[-.95,.72,-1.25],front:[-1.8,.25,0],side:[0,.3,-1.8],top:[-.1,1.8,.2],rear:[1.6,.5,1.0]})[view];}
  function scopeCamera(cam,s){const ch=surgeryArms(s).chains[CAMERA_ARM],u=ch.u;cam.position.set(...ch.tip);const look=sub(ch.tip,u);const view=norm(add(scale(u,-1),[0,-.5,0]));cam.lookAt(...add(ch.tip,view));return cam;}
  return {scene,M,cart,consoleOR,consoleLab,big,cavity,lineup,room,apply,frame,dirFor,scopeCamera,surgeryArms};
}
