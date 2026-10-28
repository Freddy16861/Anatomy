import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {sample,lerp,smooth,clamp,WG,HAND,GLASS_KEYS,BAND_KEYS} from './data.js';
import {createGlasses} from './glasses.js';
import {createBand} from './band.js';
import {createArm,createBust} from './body.js';
import {createOptics} from './optics.js';
import {createCompare} from './compare.js';
import {createHud} from './hud.js';
const V=(...p)=>new T.Vector3(...p);

// Wear-mode arm: the right hand raised in front of the chest (metres, glasses frame at the origin).
const WRIST=V(-.075,-.4,.2),FWD=V(.38,.32,.87).normalize();
function armBasis(){const z=FWD.clone(),y=V(0,1,0).sub(z.clone().multiplyScalar(z.y)).normalize(),x=y.clone().cross(z);return new T.Matrix4().makeBasis(x,y,z);}
// Wear-mode camera keys: [p, target, direction, height].
const WEAR=[[0,[-.04,-.19,.07],[.95,.38,1.25],.74],[.24,[-.065,-.02,.22],[-.3,.45,-1],.2],[.46,[-.03,0,0],[-.75,.12,1],.13],[.66,[-.055,.02,0],[-.55,.25,1],.1],[.82,[-.05,-.375,.24],[-.55,.5,.85],.22],[1,[-.05,-.375,.24],[-.55,.5,.85],.22]];
function wearKey(p){let i=0;while(i<WEAR.length-2&&p>=WEAR[i+1][0])i++;const a=WEAR[i],b=WEAR[i+1],k=smooth(a[0]+(b[0]-a[0])*.55,b[0],p);
  return {target:V(...a[1]).lerp(V(...b[1]),k),dir:V(...a[2]).normalize().lerp(V(...b[2]).normalize(),k).normalize(),h:lerp(a[3],b[3],k)};}

// One complete scene: bust, glasses, light path, the arm with its band, the standalone band and the line-up.
// The lab and the scroll story each build one, so they always show the same model.
export function createWorld(renderer){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.localClippingEnabled=true;
  const scene=new T.Scene();scene.background=new T.Color(0x161c1f);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;const envTex=pmrem.fromEquirectangular(env).texture;scene.environment=envTex;scene.environmentIntensity=.85;env.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xe6edf2,0x2a2624,.55));
  const sun=new T.DirectionalLight(0xfff1de,2.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.02;sun.shadow.bias=-.0002;Object.assign(sun.shadow.camera,{left:-.5,right:.5,top:.5,bottom:-.5,near:.05,far:4});scene.add(sun,sun.target);
  const rim=new T.DirectionalLight(0x9cc4ff,1.3);rim.position.set(-3,2.5,-3);scene.add(rim);
  const fill=new T.DirectionalLight(0xffe9cf,.5);fill.position.set(2,.6,3);scene.add(fill);
  const key=new T.PointLight(0xfff0dc,0,0,1.6);scene.add(key);

  const bust=createBust();scene.add(bust.root);
  const glasses=createGlasses();scene.add(glasses.root);
  const optics=createOptics();glasses.root.add(optics.root);
  const arm=createArm();scene.add(arm.root);
  const band=createBand();scene.add(band.root);
  const cmp=createCompare();scene.add(cmp.root);
  const hud=createHud(1);scene.add(hud.mesh);
  scene.traverse(o=>{if(o.isMesh&&o.material.userData.env!=null){o.material.envMap=envTex;o.material.envMapIntensity=o.material.userData.env;}});
  const floor=new T.Mesh(new T.CircleGeometry(3,64),new T.ShadowMaterial({opacity:.3}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const basis=armBasis(),elbow=WRIST.clone().addScaledVector(FWD,-.232),eyeW=V(...WG.eye).multiplyScalar(.001);
  let cut=false;

  function placeArm(mode){
    if(mode==='wear'){arm.root.position.copy(WRIST);arm.root.quaternion.setFromRotationMatrix(basis);}
    else{arm.root.position.set(0,0,0);arm.root.quaternion.identity();}
    // sleeve from the shoulder to the elbow (bust millimetres)
    const S=V(...bust.shoulder),E=elbow.clone().multiplyScalar(1000),d=E.clone().sub(S),L=d.length();bust.sleeve.position.copy(S).add(E).multiplyScalar(.5);bust.sleeve.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());bust.sleeve.scale.set(1,L,1);}
  function apply(mode,p,{cut:c=false,selected:sel=null,time=0}={}){
    const s=sample(mode,p);
    bust.root.visible=mode==='wear';glasses.root.visible=['wear','glasses','optics'].includes(mode);optics.root.visible=mode==='optics';
    arm.root.visible=['wear','emg','gestures'].includes(mode);band.root.visible=mode==='band';cmp.root.visible=mode==='compare';hud.mesh.visible=false;
    floor.visible=mode==='compare'||mode==='band'||mode==='glasses';floor.position.y=mode==='compare'?-.0755:mode==='band'?-.035:-.06;sun.castShadow=floor.visible;
    const wantCut=c&&(mode==='glasses'||mode==='band');
    if(wantCut!==cut){cut=wantCut;glasses.setCut(cut&&mode==='glasses');band.setCut(cut&&mode==='band');}
    glasses.select(mode==='glasses'&&GLASS_KEYS.includes(sel)?sel:null);band.select(mode==='band'&&BAND_KEYS.includes(sel)?sel:null);
    if(['wear','glasses','optics'].includes(mode)){
      glasses.update(mode==='glasses'?s:{});glasses.setGhost(mode==='optics'?s.ghost:0);glasses.only(mode==='optics'?['frame','lens','waveguide','engine']:null);for(const k of [1,-1])glasses.temples[k].visible=mode!=='optics';if(cut)glasses.placePlanes();
      const lit=mode==='wear'?s.display:mode==='optics'?s.out:0;glasses.M.glint.opacity=mode==='wear'?lit*(.12+.5*s.side):lit*.25;glasses.M.glint.emissiveIntensity=lit*1.4;
      glasses.M.led.emissiveIntensity=mode==='wear'?s.led*3+s.flash*8:0;
      if(mode==='optics')optics.update(s);}
    if(mode==='band'){band.update(s);if(cut)band.placePlane();}
    if(['wear','emg','gestures'].includes(mode)){placeArm(mode);const t=mode==='wear'?s.armT:s.t;arm.pose(t);arm.setSection(mode==='emg');
      if(mode==='emg')arm.activate(s.act);
      const f=s.feat?.f;arm.band.glow(f?f.map(v=>clamp((v-4)/70)):null);arm.band.haptic(s.haptic||0);}
    if(mode==='wear'){const vis=s.display*(1-s.side)*(1-smooth(.62,.7,s.p));hud.mesh.visible=vis>.01;if(hud.mesh.visible){const dir=V(-.13,-.1,1).normalize(),c=eyeW.clone().addScaledVector(dir,.32),size=2*.32*Math.tan(7*Math.PI/180);
        hud.mesh.position.copy(c);hud.mesh.lookAt(eyeW);hud.mesh.scale.setScalar(size);hud.draw({on:true,screen:'home',sel:2,scroll:0,vol:6},vis);}}
    if(mode==='gestures'){hud.mesh.visible=true;hud.mesh.position.set(-.025,.085,.03);hud.mesh.scale.setScalar(.095);hud.draw(s.ui,1);}
    if(mode==='compare')cmp.update(s);
    const f=frame(mode,s);sun.target.position.copy(f.target);sun.position.copy(f.target).add(V(.9,1.8,1.2));
    key.intensity=mode==='optics'?0:.9*(f.h/.4)**1.6;key.position.copy(f.target).add(V(.6,1,1.2).multiplyScalar(f.h));key.distance=f.h*12;
    return s;
  }
  // Where the camera should look and how much height must fit, per mode (optionally a direction it eases toward).
  function frame(mode,s){
    if(mode==='wear')return wearKey(s.p);
    if(mode==='glasses')return {target:V(0,0,-.045),h:lerp(.13,.25,s.explode)};
    if(mode==='optics'){const z=s.zoomOut;return {target:V(lerp(-.046,-.036,z),lerp(.004,0,z),lerp(-.013,-.03,z)),h:lerp(.078,.15,z)};}
    if(mode==='band')return {target:V(0,lerp(.006,.022,s.explode),0),h:lerp(.1,.17,s.explode)};
    if(mode==='emg')return {target:V(0,0,-.018),h:.088};
    if(mode==='gestures')return {target:V(.03,.02,.075),h:.3};
    return {target:V(.025,.03,0),h:.56};
  }
  function dirFor(mode,view){
    if(mode==='optics')return ({iso:[-.8,.55,1],front:[0,.1,1.85],side:[-1.85,.15,0],top:[-.1,1.85,-.2],rear:[-.2,.3,-1.85]})[view];
    if(mode==='emg')return ({iso:[.65,.42,1.3],front:[0,0,1.85],side:[1.85,.1,.1],top:[.1,1.85,.3],rear:[-.3,.3,-1.8]})[view];
    if(mode==='gestures')return ({iso:[1.3,.45,.6],front:[0,.1,1.85],side:[1.85,.15,0],top:[.1,1.85,.2],rear:[-1.4,.3,-1]})[view];
    if(mode==='band')return ({iso:[.9,.55,1.4],front:[0,.1,1.85],side:[1.85,.2,0],top:[0,1.85,.2],rear:[-.3,.4,-1.8]})[view];
    if(mode==='compare')return ({iso:[.2,.42,1.6],front:[0,.08,1.85],side:[1.8,.3,.4],top:[0,1.85,.2],rear:[-.2,.4,-1.8]})[view];
    if(mode==='wear')return ({iso:[.95,.38,1.25],front:[0,.1,1.85],side:[-1.85,.15,0],top:[.1,1.85,.3],rear:[-.3,.3,-1.8]})[view];
    return ({iso:[-1.15,.6,1.3],front:[0,.1,1.85],side:[-1.85,.2,0],top:[-.1,1.85,.3],rear:[.3,.4,-1.8]})[view];
  }
  return {scene,bust,glasses,optics,arm,band,cmp,hud,apply,frame,dirFor,sun};
}
