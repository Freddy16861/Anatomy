import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {sample,lerp,smooth,session,DECODE,INSERT,SURG} from './data.js';
import {createN1} from './n1.js';
import {createHead} from './head.js';
import {createSurgery} from './robot.js';
import {createMicro,K} from './micro.js';
import {createCompare} from './compare.js';
const V=(...p)=>new T.Vector3(...p);
export const IMPLANT_SCALE=.01; // explode lab: 1 mm → 1 cm (10×)

// One complete scene: the head, the exploded N1, the operating room, the cortex block and the comparison slab.
// Both the main lab and the scroll story build one of these, so they always show the same model.
export function createWorld(renderer){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.localClippingEnabled=true;
  const scene=new T.Scene();scene.background=new T.Color(0x161c1f);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.75;env.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xe6edf2,0x2a2624,.5));
  const sun=new T.DirectionalLight(0xfff1de,2.8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03;sun.shadow.bias=-.0002;Object.assign(sun.shadow.camera,{left:-1.6,right:1.6,top:1.6,bottom:-1.6,near:.2,far:14});scene.add(sun,sun.target);
  const rim=new T.DirectionalLight(0x9cc4ff,1.2);rim.position.set(-4,3,-3.5);scene.add(rim);
  const fill=new T.DirectionalLight(0xffe9cf,.45);fill.position.set(2.5,.8,4);scene.add(fill);
  const key=new T.PointLight(0xfff0dc,0,0,1.6);scene.add(key);

  const head=createHead();scene.add(head.root);
  const n1=createN1({threads:true,scale:IMPLANT_SCALE});scene.add(n1.root);
  const or=createSurgery();scene.add(or.root);
  const micro=createMicro();scene.add(micro.root);
  const cmp=createCompare();scene.add(cmp.root);
  const floor=new T.Mesh(new T.CircleGeometry(9,64),new T.ShadowMaterial({opacity:.35}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const grid=new T.GridHelper(14,56,0x3b4648,0x252d30);grid.position.y=.001;scene.add(grid);
  const site=or.site();
  let cut=false,selected=null;

  // Apply a mode at progress p. opts: cut (half-section), selected (implant system highlight), time (s, for loops).
  function apply(mode,p,{cut:c=false,selected:sel=null,time=0}={}){
    const s=sample(mode,p);
    head.root.visible=mode==='exterior';n1.root.visible=mode==='explode';or.root.visible=mode==='surgery';micro.root.visible=mode==='insert'||mode==='record';cmp.root.visible=mode==='compare';
    floor.visible=grid.visible=mode==='surgery';sun.castShadow=mode==='surgery';
    if(mode==='exterior')head.exterior(s,time);
    if(mode==='explode'){n1.update(s);if(c!==cut){cut=c;n1.setCut(c);}n1.select(sel);}
    else if(cut){cut=false;n1.setCut(false);}
    if(mode==='surgery')or.update(s);
    if(mode==='insert'||mode==='record'){micro.show(mode);if(mode==='insert')micro.updateInsert(s);else micro.updateRecord(s,session({T:DECODE.session}).frames);}
    if(mode==='compare')cmp.update(s);
    const f=frame(mode,s);sun.target.position.copy(f.target);sun.position.copy(f.target).add(V(2.2,4.2,2.8).multiplyScalar(Math.max(.3,f.h/2)));
    key.intensity=mode==='surgery'?0:mode==='insert'||mode==='record'?3:mode==='compare'?2.5:2;key.position.copy(f.target).add(V(.6,1,1.2).multiplyScalar(f.h));key.distance=f.h*12;
    return s;
  }
  // Where the camera should look and how much height must fit, per mode.
  function frame(mode,s){
    if(mode==='exterior')return {target:V(.012,-.01,.01),h:lerp(.36,.3,smooth(.5,.8,s.p))};
    if(mode==='explode'){const e=s.explode;return {target:V(lerp(.03,.14,s.fan),lerp(.045,.1,e),0),h:lerp(.3,.8,e)};}
    if(mode==='surgery'){const z=smooth(.1,.17,s.p)*(1-smooth(.91,.98,s.p)),zz=smooth(.27,.33,s.p)*(1-smooth(.74,.78,s.p));
      return {target:V(lerp(-.25,site.x,z),lerp(1.0,site.y,z),lerp(0,site.z,z)),h:lerp(2.35,lerp(.12,.055,zz),z)};}
    if(mode==='insert'){const c=s.compare,f=INSERT.site;return {target:V(lerp(-.03,f[0]*K,c),lerp(-.16,.004,c),lerp(0,(f[2]+.06)*K,c)),h:lerp(.78,.06,c)};}
    if(mode==='record')return {target:V(0,-.18,0),h:.74};
    return {target:V(0,.006,0),h:.46};
  }
  function dirFor(mode,view){
    if(mode==='surgery')return ({iso:[-1.0,1.4,1.2],front:[-1.9,.35,.1],side:[0,.4,1.9],top:[-.2,1.9,.2],rear:[1.4,.6,-1.2]})[view];
    if(mode==='insert'||mode==='record')return ({iso:[1.25,.55,1.3],front:[0,.12,1.85],side:[1.85,.15,.05],top:[.15,1.85,.25],rear:[-.25,.5,-1.8]})[view];
    if(mode==='compare')return ({iso:[.15,.38,1.8],front:[0,.08,1.85],side:[1.8,.3,.4],top:[0,1.85,.2],rear:[-.2,.4,-1.8]})[view];
    if(mode==='explode')return ({iso:[1.1,.75,1.35],front:[0,.2,1.85],side:[1.85,.25,.05],top:[.1,1.85,.25],rear:[-.3,.4,-1.8]})[view];
    return ({iso:[1.25,.5,1.3],front:[0,.1,1.85],side:[1.85,.15,0],top:[.15,1.85,.3],rear:[-.3,.3,-1.8]})[view];
  }
  return {scene,head,n1,or,micro,cmp,apply,frame,dirFor,sun,site};
}
