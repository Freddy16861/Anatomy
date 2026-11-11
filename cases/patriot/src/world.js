import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {mesh,cylY,bake,V,highlighter,canvasTex} from './geo.js';
import {materials,setCut} from './materials.js';
import {hemtt,box,createECS,createEPP,createAMG} from './vehicles.js';
import {createLauncher,SLOT_UV} from './launcher.js';
import {createRadar} from './radar.js';
import {createInterceptor,createRound,createThreat} from './missile.js';
import {BATTERY,FIRE_LAUNCHER,LAUNCHER,PUBLIC,FLEET,CMP_GAP,sample,smooth,lerp,clamp,len,sub,threatAt,engage,missileAt,radarEye,
  gateShift,GATE_LEN,DEG,ASSET,MISSILE_KEYS} from './data.js';
const W=a=>V(...a);
export const STUDIO=Object.freeze([0,0,-2600]);
const D2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

function skyDome(){const tex=canvasTex(8,512,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#183150');g.addColorStop(.38,'#4f7ba3');g.addColorStop(.5,'#a8c1d3');g.addColorStop(.53,'#d9dfd9');g.addColorStop(1,'#cfd2c4');c.fillStyle=g;c.fillRect(0,0,w,h);});
  const m=new T.Mesh(new T.SphereGeometry(1400000,32,16),new T.MeshBasicMaterial({map:tex,side:T.BackSide,fog:false,depthWrite:false}));m.renderOrder=-1;return m;}
function terrain(M){const g=new T.Group();
  const ground=new T.Mesh(new T.PlaneGeometry(240000,240000,120,120),M.grass);M.grass.map.repeat.set(3600,3600);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;g.add(ground);
  const far=new T.Mesh(new T.PlaneGeometry(3000000,3000000,8,8),M.hill);far.rotation.x=-Math.PI/2;far.position.y=-6;g.add(far);
  M.dirt.map.repeat.set(8,8);const padAt=(x,z,r)=>{const pad=new T.Mesh(new T.CircleGeometry(r,40),M.dirt);pad.rotation.x=-Math.PI/2;pad.position.set(x,.03,z);pad.receiveShadow=true;g.add(pad);};
  padAt(-40,10,75);for(const L of BATTERY.launchers)padAt(L.p[0],L.p[2],17);padAt(-110,-72,14);
  // gravel road in from the rear
  const road=new T.Mesh(new T.PlaneGeometry(900,9),M.dirt);road.rotation.x=-Math.PI/2;road.position.set(-500,.04,-20);road.receiveShadow=true;g.add(road);
  // low hills on the horizon and scattered trees for scale (示意)
  const r=i=>{const x=Math.sin(i*91.7)*43758.5;return x-Math.floor(x);};
  const hills=new T.Group();for(let i=0;i<46;i++){const a=i/46*Math.PI*2+r(i)*.1,d=14000+r(i+3)*16000,h=300+r(i+7)*1200;const m=new T.Mesh(new T.ConeGeometry(h*4,h,7),M.hill);m.position.set(Math.cos(a)*d,h/2-20,Math.sin(a)*d);hills.add(m);}g.add(hills);
  const trees=new T.InstancedMesh(new T.ConeGeometry(2.6,9,7),M.hill,260),mm=new T.Matrix4();let k=0;
  for(let i=0;i<260;i++){const a=r(i*3)*Math.PI*2,d=330+r(i*5)*1400,s=.6+r(i*7)*.9;if(Math.abs(Math.sin(a))<.08&&Math.cos(a)<0)continue;mm.compose(V(Math.cos(a)*d,4.5*s,Math.sin(a)*d),new T.Quaternion(),V(s,s,s));trees.setMatrixAt(k++,mm);}
  trees.count=k;trees.castShadow=true;g.add(trees);return g;}

// GMT: HEMTT cargo with a knuckle-boom crane behind the cab and a spare pack on the bed.
function createGMT(M){const v=hemtt('cargo'),g=v.g;g.userData.system='gmt';
  const turret=new T.Group();turret.position.set(1.55,1.32,0);g.add(turret);turret.userData.dynamic=true;
  mesh(cylY(.45,.5,16),M.camo,turret,{p:[0,.25,0]});const boom=mesh(new T.BoxGeometry(.24,1,.24),M.camo,g);boom.userData.dynamic=true;const ext=mesh(new T.BoxGeometry(.16,1,.16),M.green,g);ext.userData.dynamic=true;
  const cable=new T.Line(new T.BufferGeometry().setFromPoints([V(),V()]),new T.LineBasicMaterial({color:0x1a1a1a}));g.add(cable);
  const hook=mesh(new T.BoxGeometry(.25,.3,.25),M.darkSteel,g);hook.userData.dynamic=true;
  bake(g);[boom,ext,hook,cable,turret].forEach(o=>{if(!o.parent)g.add(o);});
  const base=V(1.55,2.0,0);
  function setHook(h){// h: hook position in GMT local coordinates
    const tip=h.clone().add(V(0,2.2,0)),d=tip.clone().sub(base),L=d.length(),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize());
    boom.position.copy(base.clone().addScaledVector(d,.3));boom.scale.y=L*.62;boom.quaternion.copy(q);ext.position.copy(base.clone().addScaledVector(d,.75));ext.scale.y=L*.5;ext.quaternion.copy(q);
    turret.rotation.y=Math.atan2(-d.z,d.x);hook.position.copy(h).add(V(0,.15,0));const p=cable.geometry.attributes.position;p.setXYZ(0,tip.x,tip.y,tip.z);p.setXYZ(1,h.x,h.y+.3,h.z);p.needsUpdate=true;}
  setHook(V(-2,3.5,0));return {g,setHook,bed:v.bed};}
// A loose canister pack (for the reload): same outer size as a slot.
function packMesh(M){const g=new T.Group(),s=LAUNCHER.rack.slot,L=LAUNCHER.canisterL;box(g,0,L,-s/2,s/2,-s/2,s/2,M.can);for(const u of [0,1.5,3,4.5,L-.1])box(g,u,u+.1,-s/2-.02,s/2+.02,-s/2-.02,s/2+.02,M.canEnd);
  for(const [y,z] of [[.215,0],[-.11,.19],[-.11,-.19]])mesh(cylY(.23,.03,18),M.canCover,g,{p:[L+.02,y,z],r:[0,0,Math.PI/2]});g.traverse(o=>{if(o.isMesh)o.castShadow=true;});return g;}

export function createWorld(renderer){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.localClippingEnabled=true;
  const M=materials(),scene=new T.Scene(),fogC=new T.Color(0xc6cdc6),dark=new T.Color(0x151b1e);scene.fog=new T.Fog(fogC,2000,60000);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.55;env.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xdfe8ee,0x4a4636,.7));
  const sun=new T.DirectionalLight(0xfff0dc,2.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.04;scene.add(sun,sun.target);
  const rim=new T.DirectionalLight(0xa9c6ff,.8);rim.position.set(-300,200,-260);scene.add(rim);
  const sky=skyDome();scene.add(sky);const land=terrain(M);scene.add(land);
  // ---- battery ----
  const site=new T.Group();scene.add(site);
  const radar=createRadar();radar.root.position.set(...BATTERY.radar.p);site.add(radar.root);
  const ecs=createECS();ecs.g.position.set(...BATTERY.ecs.p);ecs.g.rotation.y=BATTERY.ecs.yaw;ecs.g.userData.system='ecs';bake(ecs.g);site.add(ecs.g);
  const epp=createEPP();epp.g.position.set(...BATTERY.epp.p);epp.g.rotation.y=BATTERY.epp.yaw;epp.g.userData.system='epp';bake(epp.g);site.add(epp.g);
  const amg=createAMG();amg.g.position.set(...BATTERY.amg.p);amg.g.rotation.y=BATTERY.amg.yaw;amg.g.userData.system='amg';amg.g.traverse(o=>{if(o.isMesh)o.userData.system='amg';});bake(amg.g);site.add(amg.g);
  const gmt=createGMT(M);gmt.g.position.set(...BATTERY.gmt.p);gmt.g.rotation.y=BATTERY.gmt.yaw;gmt.g.traverse(o=>{if(o.isMesh)o.userData.system='gmt';});site.add(gmt.g);
  const launchers=BATTERY.launchers.map((L,i)=>{const l=createLauncher({fireable:i===FIRE_LAUNCHER});l.root.position.set(...L.p);l.root.rotation.y=L.yaw;site.add(l.root);return l;});
  // fibre-optic / power cables on the ground (ECS → launchers, EPP → radar, ECS → radar)
  const cableMat=new T.LineBasicMaterial({color:0x1d1f1c});
  const cab=(a,b)=>{const pts=[];for(let i=0;i<=24;i++){const t=i/24;pts.push(V(lerp(a[0],b[0],t)+Math.sin(t*9+a[2])*1.5,.06,lerp(a[2],b[2],t)+Math.cos(t*7+b[0])*1.5));}site.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),cableMat));};
  for(const L of BATTERY.launchers)cab(BATTERY.ecs.p,[L.p[0]-6,0,L.p[2]]);cab(BATTERY.epp.p,[-3,0,1.5]);cab(BATTERY.ecs.p,[-3,0,-1.5]);cab(BATTERY.epp.p,BATTERY.ecs.p);
  // reload props
  const carryOld=packMesh(M),carryNew=packMesh(M);site.add(carryOld,carryNew);
  // ---- engagement objects ----
  const fx=new T.Group();scene.add(fx);
  const threats={};for(const k of ['tbm','cruise','aircraft','drone']){threats[k]=createThreat(k);fx.add(threats[k]);}
  const flyers=[0,1].map(()=>{const r=createInterceptor('mse',{detail:false}),g2=createInterceptor('gemt',{detail:false});const g=new T.Group();g.add(r.root,g2.root);fx.add(g);
    const flame=new T.Mesh(new T.ConeGeometry(.22,1,12,1,true),M.flame);flame.geometry.translate(0,-.5,0);flame.rotation.z=Math.PI/2;g.add(flame);return {g,mse:r,gemt:g2,flame};});
  const dot=(c,s)=>{const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,0,0],3));const p=new T.Points(geo,new T.PointsMaterial({color:c,size:s,sizeAttenuation:false,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));p.frustumCulled=false;fx.add(p);return p;};
  const tDot=dot(0xff5a46,11),mDots=[dot(0xfff2c0,9),dot(0xfff2c0,9)];
  const trail=(c,n)=>{const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Float32Array(n*3),3));const l=new T.Line(geo,new T.LineBasicMaterial({color:c,transparent:true,opacity:.85,fog:false}));l.frustumCulled=false;fx.add(l);return l;};
  const tPath=trail(0xff7a5a,4000);tPath.material.opacity=.22;const tTrail=trail(0xff7a5a,4000),mTrails=[trail(0xf4f1e6,20000),trail(0xf4f1e6,20000)];
  const puffTex=canvasTex(64,64,(c,w)=>{const g=c.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.5,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,w);});
  for(const d of [tDot,...mDots]){d.material.map=puffTex;d.material.size*=1.6;}
  const smokeMat=new T.PointsMaterial({color:0xe9e5dc,map:puffTex,size:9,sizeAttenuation:true,transparent:true,opacity:.35,depthWrite:false});
  const smokes=[0,1].map(()=>{const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(new Float32Array(4000*3),3));const p=new T.Points(geo,smokeMat);p.frustumCulled=false;fx.add(p);return p;});
  const puffs=new T.Group();fx.add(puffs);const puffList=[];for(let i=0;i<22;i++){const s=new T.Mesh(new T.SphereGeometry(1,24,16),M.smoke.clone());s.userData.seed=i;puffs.add(s);puffList.push(s);}
  const beam=new T.Mesh(new T.ConeGeometry(1,1,24,1,true),M.beam.clone());beam.geometry.translate(0,-.5,0);fx.add(beam);
  const searchBeams=[0,1,2].map(()=>{const b=new T.Mesh(new T.ConeGeometry(1,1,20,1,true),M.beam.clone());b.geometry.translate(0,-.5,0);fx.add(b);return b;});
  const linkMat=new T.LineDashedMaterial({color:0x8fe3ff,dashSize:40,gapSize:30,transparent:true,opacity:.9,fog:false});
  const uplinks=[0,1].map(()=>{const l=new T.Line(new T.BufferGeometry().setFromPoints([V(),V()]),linkMat);l.frustumCulled=false;fx.add(l);return l;});
  const seekerCone=new T.Mesh(new T.ConeGeometry(1,1,20,1,true),new T.MeshBasicMaterial({color:0xffd27a,transparent:true,opacity:.06,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));seekerCone.geometry.translate(0,-.5,0);fx.add(seekerCone);
  const flash=new T.Mesh(new T.SphereGeometry(1,24,16),M.flash);fx.add(flash);
  const debris=(()=>{const n=260,pos=new Float32Array(n*3),geo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(pos,3));const p=new T.Points(geo,new T.PointsMaterial({color:0xffb46a,size:4,map:puffTex,sizeAttenuation:false,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));p.frustumCulled=false;fx.add(p);
    const dirs=[];for(let i=0;i<n;i++){const a=Math.sin(i*12.9898)*43758.5,u=a-Math.floor(a),b=Math.sin(i*78.233)*12543.1,v=b-Math.floor(b),c=Math.sin(i*39.42)*9182.7,w=c-Math.floor(c);dirs.push(V(u-.5,v-.5,w-.5).normalize().multiplyScalar(.4+w));}return {p,dirs,pos};})();
  const assetMark=new T.Mesh(new T.CylinderGeometry(6,6,1.2,24),new T.MeshStandardMaterial({color:0x8c8c80,roughness:.8}));assetMark.position.set(ASSET[0],.6,ASSET[2]);site.add(assetMark);
  // ---- Dhahran range gate ----
  const gateOk=new T.Mesh(new T.BoxGeometry(1,1,1),M.gate),gateBad=new T.Mesh(new T.BoxGeometry(1,1,1),M.gateBad);fx.add(gateOk,gateBad);
  const gateEdge=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1,1,1)),new T.LineBasicMaterial({color:0xff8a7a}));gateBad.add(gateEdge);
  const gateEdgeOk=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1,1,1)),new T.LineBasicMaterial({color:0x9fe0ff}));gateOk.add(gateEdgeOk);
  // ---- studio: interceptors cut-away, comparison line-up ----
  const studio=new T.Group();studio.position.set(...STUDIO);scene.add(studio);
  const floor=new T.Mesh(new T.CircleGeometry(30,72),M.floor);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;studio.add(floor);
  const big={gemt:createInterceptor('gemt'),mse:createInterceptor('mse')};big.gemt.root.position.set(0,2.35,0);big.mse.root.position.set(0,1.0,0);
  for(const [k,b] of Object.entries(big)){b.root.traverse(o=>{if(o.isMesh)o.userData.system=k;});studio.add(b.root);for(const x of [-2.0,2.0]){mesh(cylY(.05,b.root.position.y-b.R,8),M.darkSteel,studio,{p:[x,(b.root.position.y-b.R)/2,0]});mesh(new T.BoxGeometry(.12,.06,b.R*2.4),M.darkSteel,studio,{p:[x,b.root.position.y-b.R-.03,0]});}}
  const acmPts=(()=>{const pos=big.mse.root.userData.acm||[],n=pos.length/3,geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)).setAttribute('color',new T.Float32BufferAttribute(new Float32Array(n*3),3));
    const p=new T.Points(geo,new T.PointsMaterial({size:.07,map:puffTex,vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));big.mse.secs.acm.add(p);return p;})();
  const lineup=new T.Group();studio.add(lineup);const cmpSlots={};let cx=-((FLEET.length-1)*CMP_GAP)/2;
  for(const f of FLEET){const g=new T.Group();g.position.set(cx,0,6);lineup.add(g);cmpSlots[f.id]=g;cx+=CMP_GAP;
    const mat=new T.MeshStandardMaterial({color:f.color,roughness:.5});const r=f.D/2;
    mesh(cylY(r,f.L*.86,24),mat,g,{p:[0,.3+f.L*.43,0]});const nose=mesh(new T.ConeGeometry(r,f.L*.14,24),mat,g,{p:[0,.3+f.L*.93,0]});nose.material=M.radome;
    for(let i=0;i<4;i++){const a=i/4*Math.PI*2+Math.PI/4;mesh(new T.BoxGeometry(.012,f.L*.08,Math.max(.12,r*1.1)),mat,g,{p:[Math.cos(a)*(r+r*.5),.3+f.L*.05,Math.sin(a)*(r+r*.5)],r:[0,-a,0]});}
    mesh(cylY(Math.max(.35,r*1.6),.3,24),M.plinth,g,{p:[0,.15,0]});}
  const person=new T.Group();person.position.set(cx,0,6);lineup.add(person);mesh(cylY(.17,1.0,12),M.person,person,{p:[0,1.0,0]});mesh(new T.SphereGeometry(.12,14,10),M.person,person,{p:[0,1.65,0]});for(const z of [-.09,.09])mesh(cylY(.07,.85,8),M.person,person,{p:[0,.43,z]});
  // ---- highlight ----
  const hl=highlighter(),orig=new Map();
  function highlight(sys){scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh)return;if(!orig.has(o))orig.set(o,o.material);const base=orig.get(o);o.material=sys&&o.userData.system===sys&&base.isMeshStandardMaterial?hl(base):base;});}
  // ---- apply a pose ----
  let lastHL=null;
  function apply(mode,p,{params={},selected=null,cut=false,time=0}={}){
    const s=sample(mode,p,params),inSite=!['missile','compare'].includes(mode);
    site.visible=land.visible=sky.visible=inSite;studio.visible=!inSite;scene.background=inSite?null:dark;scene.fog.color.copy(inSite?fogC:dark);
    fx.visible=['engage','radar','dhahran'].includes(mode);
    // vehicles
    const legs=mode==='emplace'?s.legs:1,elev=s.elev??PUBLIC.launcherElev,tilt=s.tilt??PUBLIC.antennaTilt;
    radar.update({tilt,legs});amg.setMast(mode==='emplace'?s.mast:1);
    const drive=mode==='emplace'?s.drive:0;
    const off=(k,i=0)=>W([-(260+i*22)*drive,0,0]);
    radar.root.position.copy(W(BATTERY.radar.p).add(off('radar')));ecs.g.position.copy(W(BATTERY.ecs.p).add(off('ecs',1)));epp.g.position.copy(W(BATTERY.epp.p).add(off('epp',2)));amg.g.position.copy(W(BATTERY.amg.p).add(off('amg',3)));
    const engage_=mode==='engage'?s:null,fired=engage_?engage_.sim.missiles.filter(m=>s.t>=m.tL).length:0;
    launchers.forEach((l,i)=>{l.root.position.copy(W(BATTERY.launchers[i].p).add(off('l',4+i)));
      const load=params.load||'mse';let e=elev,explode=0,cutc=0;
      if(mode==='launcher'&&i===FIRE_LAUNCHER){explode=s.explode;cutc=s.cutCan>.5?1:0;e=s.elev;}
      if(mode==='emplace'&&i===FIRE_LAUNCHER){const r=s.reload;e=s.elev*(1-smooth(0,.12,r))+PUBLIC.launcherElev*smooth(.85,1,r)*(r>0?1:0);if(r===0)e=s.elev;}
      const ld=i!==FIRE_LAUNCHER?'mse':mode==='engage'?(params.interceptor==='gemt'?'gemt':'mse'):load;
      l.update({elev:e,legs,load:ld,explode,cut:cutc||(mode==='launcher'&&cut?1:0),fired:i===FIRE_LAUNCHER?fired:0});
      if(mode==='emplace'&&i===FIRE_LAUNCHER){const r=s.reload;l.packs[3].visible=!(r>.12&&r<.82);}else l.packs.forEach(pk=>pk.visible=true);});
    // GMT + reload choreography (launcher 2, top-right slot)
    const L2=launchers[FIRE_LAUNCHER];
    if(mode==='emplace'){const g0=W(BATTERY.launchers[FIRE_LAUNCHER].p).add(V(-1.5,0,7.2));gmt.g.position.copy(s.reload>0?g0:W(BATTERY.gmt.p).add(off('g',10)));gmt.g.rotation.y=s.reload>0?0:BATTERY.gmt.yaw;
      const r=s.reload;carryOld.visible=r>.12;carryNew.visible=r>0&&r<.82;
      L2.root.updateMatrixWorld(true);const slot=V(LAUNCHER.rack.hinge[0]+.1+LAUNCHER.canisterL/2,LAUNCHER.rack.hinge[1]+SLOT_UV[3][0],SLOT_UV[3][1]).applyMatrix4(L2.root.matrixWorld);
      gmt.g.updateMatrixWorld(true);const toG=v=>v.clone().applyMatrix4(gmt.g.matrixWorld.clone().invert()),toW=v=>v.clone().applyMatrix4(gmt.g.matrixWorld);
      const bedOld=toW(V(-3.6,1.32+.5,0)),bedNew=toW(V(-.6,1.32+.5,0)),lift=(a,b,u)=>a.clone().lerp(b,smooth(0,1,u)).add(V(0,Math.sin(Math.PI*clamp(u))*3,0));
      let hook=toW(V(-1.8,4,0)),oldP=slot.clone(),newP=bedNew.clone();
      if(r>.12&&r<=.42){const u=(r-.12)/.3;oldP=lift(slot,bedOld,u);hook=oldP.clone().add(V(0,.6,0));}else if(r>.42)oldP=bedOld.clone();
      if(r>.42&&r<=.5){hook=bedOld.clone().lerp(bedNew,(r-.42)/.08).add(V(0,.6+Math.sin(Math.PI*(r-.42)/.08)*2,0));}
      if(r>.5&&r<=.82){const u=(r-.5)/.32;newP=lift(bedNew,slot,u);hook=newP.clone().add(V(0,.6,0));}else if(r>.82){newP=slot.clone();hook=toW(V(-1.8,4.5,0));}
      for(const [m,pp] of [[carryOld,oldP],[carryNew,newP]]){m.position.copy(pp).add(V(-LAUNCHER.canisterL/2,0,0));}
      gmt.setHook(toG(hook));}
    else{gmt.g.position.set(...BATTERY.gmt.p);gmt.g.rotation.y=BATTERY.gmt.yaw;carryOld.visible=carryNew.visible=false;gmt.setHook(V(-2,3.6,0));}
    // engagement / radar / dhahran effects
    for(const k in threats)threats[k].visible=false;flyers.forEach(f=>f.g.visible=false);[tDot,...mDots,tTrail,tPath,...mTrails,...smokes,beam,...searchBeams,...uplinks,seekerCone,flash,debris.p,gateOk,gateBad].forEach(o=>o.visible=false);puffs.visible=false;
    const eye=radar.anchor('face'),nrm=radar.normal();
    const cone=(m,from,to,rad)=>{const d=to.clone().sub(from),L=d.length();m.position.copy(from);m.scale.set(rad,L,rad);m.quaternion.setFromUnitVectors(V(0,-1,0),d.normalize());m.visible=true;};
    if(mode==='radar'){searchBeams.forEach((b,i)=>{const az=(s.beamAz+i*37)%110-55,el=(s.beamEl+i*9)%32+4,d=V(Math.cos(el*DEG)*Math.cos(az*DEG),Math.sin(el*DEG),Math.sin(az*DEG)*Math.cos(el*DEG));
      if(s.phase===0)return;cone(b,eye,eye.clone().addScaledVector(d,s.phase===1?2400:1800),s.phase===1?55:35);b.material.opacity=s.phase===1?.09:.06;});
      if(s.phase>=2){const tg=V(1400,620,-300),ms=V(700,420,80);threats.aircraft.visible=true;threats.aircraft.position.copy(tg);threats.aircraft.rotation.y=Math.PI;threats.aircraft.scale.setScalar(1);cone(beam,eye,tg,30);beam.material.opacity=.14;
        if(s.phase===3){const f=flyers[0];f.g.visible=true;f.mse.root.visible=true;f.gemt.root.visible=false;f.g.position.copy(ms);f.g.lookAt(tg);f.g.rotateY(-Math.PI/2);f.flame.visible=true;f.flame.scale.set(1,2+Math.sin(time*40),1);f.flame.position.x=-2.6;
          const u=uplinks[0];u.visible=true;const pa=u.geometry.attributes.position;pa.setXYZ(0,eye.x,eye.y,eye.z);pa.setXYZ(1,ms.x,ms.y,ms.z);pa.needsUpdate=true;u.computeLineDistances();linkMat.dashSize=14;linkMat.gapSize=10;}}}
    if(mode==='engage'){const sim=s.sim,t=s.t,TH=threats[params.threat];linkMat.dashSize=40;linkMat.gapSize=30;
      if(s.alive){TH.visible=true;TH.position.set(...s.target.p);const v=W(s.target.v);if(v.lengthSq()>1){TH.quaternion.setFromUnitVectors(V(1,0,0),v.normalize());}}
      tDot.visible=s.alive;tDot.position.set(...s.target.p);
      const tp=sim.target,tn=tp.findIndex(q=>q[0]>t);const nT=Math.min(tp.length,tn<0?tp.length:tn);const ta=tTrail.geometry.attributes.position;for(let i=0;i<nT&&i<4000;i++)ta.setXYZ(i,tp[i][1],tp[i][2],tp[i][3]);ta.needsUpdate=true;tTrail.geometry.setDrawRange(0,Math.min(nT,4000));tTrail.visible=nT>1;
      if(tPath.userData.key!==params.threat){tPath.userData.key=params.threat;const fa=tPath.geometry.attributes.position,T1=sim.tEnd;for(let i=0;i<400;i++){const q=threatAt(params.threat,T1*i/399).p;fa.setXYZ(i,...q);}fa.needsUpdate=true;tPath.geometry.setDrawRange(0,400);}tPath.visible=true;
      sim.missiles.forEach((m,i)=>{const st=s.missiles[i],fl=flyers[i];if(!m||!st&&t<m.tL)return;const path=m.path;let n=path.findIndex(q=>q[0]>t);n=n<0?path.length:n;
        const pa=mTrails[i].geometry.attributes.position,sm=smokes[i].geometry.attributes.position;for(let j=0;j<n&&j<20000;j++){pa.setXYZ(j,path[j][1],path[j][2],path[j][3]);}pa.needsUpdate=true;mTrails[i].geometry.setDrawRange(0,Math.min(n,20000));mTrails[i].visible=n>1;
        let k=0;for(let j=0;j<n&&k<4000;j++){if(path[j][4]>0||path[j][0]<m.tL+3){sm.setXYZ(k++,path[j][1],path[j][2],path[j][3]);}}sm.needsUpdate=true;smokes[i].geometry.setDrawRange(0,k);smokes[i].visible=k>0;
        if(st){fl.g.visible=true;fl.mse.root.visible=params.interceptor!=='gemt';fl.gemt.root.visible=params.interceptor==='gemt';fl.g.position.set(...st.p);const v=W(st.v);if(v.lengthSq()>1)fl.g.quaternion.setFromUnitVectors(V(1,0,0),v.normalize());
          fl.flame.visible=st.burn;fl.flame.position.x=-(params.interceptor==='gemt'?2.66:2.6);fl.flame.scale.set(1.2,3.5+Math.sin(time*50+i)*.6,1.2);mDots[i].visible=true;mDots[i].position.set(...st.p);
          if(!s.seeker||params.interceptor==='gemt'){const u=uplinks[i];u.visible=true;const q=u.geometry.attributes.position;q.setXYZ(0,eye.x,eye.y,eye.z);q.setXYZ(1,...st.p);q.needsUpdate=true;u.computeLineDistances();}
          if(s.seeker&&i===0&&s.alive){cone(seekerCone,W(st.p),W(s.target.p),Math.min(120,D2(W(st.p),W(s.target.p))*.03));}}});
      if(s.trk&&s.alive){cone(beam,eye,W(s.target.p),Math.max(4,D2(eye,W(s.target.p))*.0012));beam.material.opacity=.2;}
      // launch smoke at the fire unit
      const tL=sim.events.tLaunch;if(tL!==null&&t>=tL){const age=t-tL,muz=L2.anchor('muzzle');puffs.visible=age<40;puffList.forEach((pf,i)=>{const a=i/22*Math.PI*2,k=Math.min(1,age/2.5),r=(3+i%5*2.5)*k+age*.3;
        pf.position.set(muz.x-2+Math.cos(a)*r*1.3,Math.max(1.5,muz.y*.4+(i%3)*2.5*k+age*.4),muz.z+Math.sin(a)*r*1.3);pf.scale.setScalar(.8+2.2*k+(i%4)*.4);pf.material.opacity=.3*(1-clamp(age/30));});}
      if(s.boom>0){const P=W(sim.point),k=s.boom;flash.visible=k<.6;flash.position.copy(P);flash.scale.setScalar(4+90*k);flash.material.opacity=1-k/.6;
        debris.p.visible=true;debris.dirs.forEach((d,i)=>{const r=k*260;debris.pos[i*3]=P.x+d.x*r;debris.pos[i*3+1]=P.y+d.y*r-k*k*60;debris.pos[i*3+2]=P.z+d.z*r;});debris.p.geometry.attributes.position.needsUpdate=true;debris.p.material.opacity=1-k;}}
    if(mode==='dhahran'){const tt=lerp(36,68,s.scud),tg=threatAt('tbm',tt),P=W(tg.p),vd=W(tg.v).normalize();threats.tbm.visible=s.scud<.985;threats.tbm.position.copy(P);threats.tbm.quaternion.setFromUnitVectors(V(1,0,0),vd);threats.tbm.scale.setScalar(6);
      tDot.visible=true;tDot.position.copy(P);
      const tp=[];for(let k=0;k<=60;k++){const q=threatAt('tbm',lerp(20,tt,k/60)).p;tp.push(q);}const ta=tTrail.geometry.attributes.position;tp.forEach((q,i)=>ta.setXYZ(i,...q));ta.needsUpdate=true;tTrail.geometry.setDrawRange(0,tp.length);tTrail.visible=true;
      if(s.gate>0){const dr=P.clone().sub(eye).normalize(),place=(m,shift)=>{m.visible=true;m.position.copy(P).addScaledVector(dr,-shift);m.scale.set(GATE_LEN,GATE_LEN*.5,GATE_LEN*.5);m.quaternion.setFromUnitVectors(V(1,0,0),dr);};
        place(gateOk,0);gateOk.material.opacity=.2*(1-smooth(.6,.7,s.p));gateOk.visible=s.p<.72;if(s.shift>1)place(gateBad,s.shift);}
      cone(beam,eye,s.p>=.6?P.clone().addScaledVector(P.clone().sub(eye).normalize(),-s.shift):P,40);beam.material.opacity=s.lost?.05:.12;}
    // studio
    if(mode==='missile'){big.gemt.setExplode(s.explodeG);big.mse.setExplode(s.explodeM);const on=s.acm,c=acmPts.geometry.attributes.color;for(let i=0;i<c.count;i++){const lit=on>0&&((i*7+Math.floor(time*12))%23<3);c.setXYZ(i,lit?1:0,lit?.8:0,lit?.4:0);}c.needsUpdate=true;acmPts.visible=on>0;
      big.gemt.root.visible=big.mse.root.visible=true;lineup.visible=false;setCut(cut?STUDIO[2]:null);}
    else if(mode==='compare'){big.gemt.root.visible=big.mse.root.visible=false;lineup.visible=true;setCut(null);}
    else setCut(null);
    const want=mode==='battery'||mode==='launcher'||mode==='missile'||mode==='emplace'?selected:null;if(want!==lastHL){lastHL=want;highlight(want);}
    const f=frame(mode,s);sun.target.position.copy(f.target);sun.position.copy(f.target).add(V(.55,1,.35).multiplyScalar(Math.max(60,f.h*3)));
    const sc=Math.min(400,Math.max(12,f.h*1.2));Object.assign(sun.shadow.camera,{left:-sc,right:sc,top:sc,bottom:-sc,near:1,far:Math.max(400,f.h*8)});sun.shadow.camera.updateProjectionMatrix();
    return s;
  }
  // ---- camera framing per mode ----
  const lp=i=>W(BATTERY.launchers[i].p),Lc=lp(FIRE_LAUNCHER);
  const KEYS={
    battery:[[0,[55,0,35],[-1,.5,.42],150],[.18,[55,0,35],[-1,.48,.5],150],[.24,[1,3.4,0],[.9,.25,.85],10],[.38,[1,3.4,0],[.75,.3,1],11],[.44,[-60,2,32],[-.5,.3,1],14],[.58,[-60,2,32],[-.6,.35,1],14],[.64,[-74,6,8],[-1,.42,.12],62],[.78,[-74,9,8],[-1,.5,.1],66],[.84,[140,3,40],[-.8,.5,1],90],[1,[140,3,40],[-.6,.6,1],100]],
    emplace:[[0,[-330,2,20],[-.25,.45,1],150],[.08,[-260,2,20],[-.25,.45,1],150],[.2,[-20,2,25],[-.3,.45,1],140],[.26,[0,2.5,0],[.8,.35,1],13],[.56,[1.5,4.2,0],[.95,.3,.7],10],[.6,[Lc.x-1,3,Lc.z],[.25,.25,1],14],[.73,[Lc.x-1,3,Lc.z],[.25,.25,1],14],[.78,[Lc.x-1,3,Lc.z+3.5],[-.3,.45,1],16],[1,[Lc.x-1,3,Lc.z+3.5],[-.25,.45,1],16]],
    launcher:[[0,[Lc.x+2,2.6,Lc.z],[.55,.35,1],13],[.2,[Lc.x+2,2.6,Lc.z],[.55,.35,1],13],[.5,[Lc.x+2.5,4,Lc.z],[.5,.4,1],21],[.78,[Lc.x+1,6,Lc.z],[.3,.5,1],19],[1,[Lc.x-1,6,Lc.z],[.2,.45,1],15]],
    radar:[[0,[1.5,4.5,0],[1,.25,.55],7.5],[.2,[1.5,4.5,0],[1,.3,.45],7.5],[.3,[700,320,0],[-.55,.12,1],1300],[.5,[700,320,0],[-.5,.12,1],1300],[.56,[700,330,-100],[-.5,.1,1],1100],[1,[700,330,-100],[-.45,.1,1],1100]],
    missile:[[0,[0,1.7,0],[.2,.25,1],5.2],[.22,[0,1.7,0],[.2,.25,1],5.2],[.3,[0,2.35,0],[.15,.2,1],6.8],[.48,[0,2.35,0],[.15,.2,1],6.8],[.56,[0,1.0,0],[.15,.2,1],6.6],[.74,[0,1.0,0],[.15,.2,1],6.6],[.8,[1.25,1.0,0],[.3,.25,1],1.4],[1,[1.25,1.0,0],[.6,.3,1],1.4]],
    compare:[[0,[1.4,3.8,6],[0,.12,1],10.5],[1,[1.4,3.8,6],[.12,.16,1],10.5]]
  };
  function keyAt(list,p){let i=0;while(i<list.length-2&&p>=list[i+1][0])i++;const a=list[i],b=list[i+1],k=smooth(a[0]+(b[0]-a[0])*.35,b[0],p);
    return {target:W(a[1]).lerp(W(b[1]),k),dir:W(a[2]).normalize().lerp(W(b[2]).normalize(),k).normalize(),h:lerp(a[3],b[3],k)};}
  function frame(mode,s){
    if(KEYS[mode]){const f=keyAt(KEYS[mode],s.p);if(mode==='missile'||mode==='compare')f.target.add(W(STUDIO));return f;}
    if(mode==='engage')return engageFrame(s);
    if(mode==='dhahran'){const tt=lerp(36,68,s.scud),P=W(threatAt('tbm',tt).p);if(s.p<.2)return {target:V(1.5,4,0),dir:V(1,.3,.5).normalize(),h:9};
      return {target:P.clone(),dir:V(-.15,.2,1).normalize(),h:lerp(9000,3600,smooth(.2,.5,s.p))};}
    return {target:V(0,0,0),dir:V(1,.5,1).normalize(),h:100};
  }
  function engageFrame(s){const sim=s.sim,e=sim.events,c=s.cuts,P=W(s.target.p),eye=radarEye(),R=W(eye),mz=launchers[FIRE_LAUNCHER].anchor('muzzle');
    const m0=s.missiles[0]||s.missiles.find(x=>x),M0=m0?W(m0.p):mz.clone(),I=sim.point?W(sim.point):P;
    const wide={target:R.clone().lerp(P,.55),dir:V(-.12,.1,1).normalize(),h:Math.max(3000,P.length()*.95)};
    const radarF={target:R.clone().add(V(1,0,0)),dir:V(.9,.3,.75).normalize(),h:11};
    const launchF={target:mz.clone().add(V(4,2,0)),dir:V(-.15,.12,1).normalize(),h:34};
    const mid={target:M0.clone().lerp(P,.5),dir:V(-.2,.06,1).normalize(),h:Math.max(1200,D2(M0,P)*1.55)};
    const term={target:m0?M0.clone().lerp(P,.5):I.clone(),dir:V(-.2,-.08,1).normalize(),h:m0?clamp(D2(M0,P)*2.2,90,3000):600};
    const hit={target:I,dir:V(-.2,-.1,1).normalize(),h:700};
    if(s.boom>0)return hit;
    if(e.tDet===null)return wide;
    const seq=[[0,wide],[c[0],radarF],[c[2]-.02,radarF],[c[2]+.03,launchF],[c[3]+.04,launchF],[c[3]+.12,mid],[c[4],term],[1,term]],p=s.p;let i=0;while(i<seq.length-2&&p>=seq[i+1][0])i++;
    const A=seq[i][1],B=seq[i+1][1],a=seq[i][0],b=seq[i+1][0],k=smooth(a,b,p);
    // logarithmic blend of heights so wide→close moves feel even
    return {target:A.target.clone().lerp(B.target,k),dir:A.dir.clone().lerp(B.dir,k).normalize(),h:Math.exp(lerp(Math.log(A.h),Math.log(B.h),k))};}
  function dirFor(mode,view){
    if(mode==='missile'||mode==='compare')return ({iso:[.2,.25,1],front:[1,.1,.02],side:[0,.1,1],top:[0,1,.05],rear:[-1,.15,.05]})[view];
    return ({iso:[-.6,.45,1],front:[1,.25,.1],side:[0,.25,1],top:[.05,1,.08],rear:[-1,.3,.15]})[view];}
  const anchor=k=>{if(k==='radar')return radar.anchor('face');if(k==='ecs')return ecs.g.localToWorld(ecs.anchor.clone());if(k==='epp')return epp.g.localToWorld(epp.anchor.clone());if(k==='amg')return amg.g.localToWorld(amg.anchor());
    if(k==='gmt')return gmt.g.localToWorld(V(-2,3.6,0));if(k==='launcher')return launchers[FIRE_LAUNCHER].anchor('rack');if(k==='tractor')return launchers[FIRE_LAUNCHER].anchor('tractor');
    if(MISSILE_KEYS.includes(k))return big[k].root.localToWorld(V(0,big[k].R+.25,0));return V();};
  const pickables=()=>{const a=[];scene.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&o.userData.system)a.push(o);});return a;};
  return {scene,radar,launchers,ecs,epp,amg,gmt,big,lineup,cmpSlots,person,threats,flyers,apply,frame,dirFor,anchor,pickables,site,studio,fx};
}
