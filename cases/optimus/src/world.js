import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createRobot} from './model.js';
import {createProps,createActuatorLab,createHandLab} from './labs.js';
import {sample,lerp} from './data.js';
const V=(...p)=>new T.Vector3(...p);
export const ROBOT_MODES=new Set(['exterior','explode','walk','lift']);

// One complete scene: robot, walking/lifting props, the two close-up labs, lights and floor.
// Both the main lab and the scroll story build one of these, so they always show the same model.
export function createWorld(renderer){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();scene.background=new T.Color(0x171d20);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.7;env.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xe6edf2,0x2a2624,.42));
  const sun=new T.DirectionalLight(0xfff1de,3.1);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03;sun.shadow.bias=-.0002;Object.assign(sun.shadow.camera,{left:-1.6,right:1.6,top:1.6,bottom:-1.6,near:.5,far:14});scene.add(sun,sun.target);
  const rim=new T.DirectionalLight(0x9cc4ff,1.25);rim.position.set(-4,3,-3.5);scene.add(rim);
  const fill=new T.DirectionalLight(0xffe9cf,.35);fill.position.set(2.5,.8,4);scene.add(fill);
  const robot=createRobot();scene.add(robot.root);
  const props=createProps(robot.M);scene.add(props.root);
  const act=createActuatorLab(robot.M);scene.add(act.root);
  const hand=createHandLab(robot.M);scene.add(hand.root);
  const floor=new T.Mesh(new T.CircleGeometry(14,64),new T.ShadowMaterial({opacity:.38}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const grid=new T.GridHelper(20,80,0x3b4648,0x252d30);grid.position.y=.001;scene.add(grid);
  const labLight=new T.PointLight(0xfff0dc,0,6,1.5);labLight.position.set(.3,1.7,1.4);scene.add(labLight);

  // Apply a mode at progress p. opts: ghost (see-through shells), selected (system highlight).
  function apply(mode,p,{ghost=false,selected=null}={}){
    const s=sample(mode,p),robo=ROBOT_MODES.has(mode);
    robot.root.visible=robo;act.root.visible=mode==='actuator';hand.root.visible=mode==='hand';floor.visible=grid.visible=robo;
    if(robo){robot.update(s.pose,{explode:s.explode});robot.setGhost(ghost);robot.select(selected);}
    props.update(s);
    if(mode==='actuator')act.update(s.act);
    if(mode==='hand')hand.update(s.hand);
    labLight.intensity=robo?0:7;
    const f=frame(mode,s);sun.target.position.copy(f.target);sun.position.copy(f.target).add(V(2.2,4.2,2.8));sun.castShadow=robo;
    return s;
  }
  // Where the camera should look and how much height must fit, per mode.
  function frame(mode,s){
    if(mode==='exterior')return {target:V(0,.88,0),h:2.05};
    if(mode==='explode')return {target:V(0,lerp(.9,.98,s.explode),lerp(0,.08,s.explode)),h:lerp(2.05,2.55,s.explode)};
    if(mode==='walk')return {target:V(0,.82,s.walk.com[2]),h:2.25};
    if(mode==='lift')return {target:V(0,.74,.14),h:1.95};
    if(mode==='actuator')return {target:V(-.02,1.03,0),h:.9};
    return {target:V(.06,.95,0),h:.3};
  }
  function dirFor(mode,view){
    if(mode==='actuator')return ({iso:[.32,.42,1.6],front:[0,.04,1.8],side:[1.8,.15,.4],top:[0,1.8,.35],rear:[-.3,.3,-1.7]})[view];
    if(mode==='hand')return ({iso:[.35,.4,1.6],front:[0,.05,1.8],side:[1.8,.15,.2],top:[.1,1.8,.3],rear:[-.4,.3,-1.6]})[view];
    if(mode==='walk')return ({iso:[1.45,.38,1.05],front:[.05,.12,1.8],side:[1.8,.12,0],top:[.25,1.8,.3],rear:[-.3,.25,-1.7]})[view];
    return ({iso:[1.05,.32,1.5],front:[0,.1,1.8],side:[1.8,.1,0],top:[.05,1.8,.35],rear:[-.35,.22,-1.7]})[view];
  }
  return {scene,robot,props,act,hand,apply,frame,dirFor,sun};
}
