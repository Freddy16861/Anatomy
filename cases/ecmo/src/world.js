import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {sample,lerp,smooth,clamp,CONSOLE_KEYS,MODULE_KEYS,patientToWorld,moduleToWorld,consoleToWorld,CART,RUN,PUBLIC} from './data.js';
import {createConsole} from './console.js';
import {createModule} from './module.js';
import {createPatient} from './patient.js';
import {createFlow} from './flow.js';
import {createFibers,MICRO} from './fiber.js';
import {createCompare,CMP} from './compare.js';
const V=(...p)=>new T.Vector3(...p);
const W=a=>V(...a);

// Camera keys [p, target, direction, height] for the guided modes; eased like the Meta Display wear tour.
const groin=patientToWorld([-150,60,-60]),mod=moduleToWorld([0,0,40]),neck=patientToWorld([780,70,-52]),disp=consoleToWorld([-30,200,213]);
const KEYS={
  bedside:[[0,[.15,.85,-.35],[.62,.62,1],1.7],[.16,[.15,.85,-.35],[.62,.62,1],1.7],[.3,groin,[-.45,.85,-.9],.42],[.46,mod,[1,.35,-.55],.36],[.62,mod,[.85,.22,-.8],.3],[.78,neck,[.45,.75,-.85],.44],[.9,disp,[-1,.28,-.32],.3],[1,disp,[-1,.28,-.32],.3]],
  circuit:[[0,patientToWorld([280,0,0]),[-.25,1,.55],1.2],[.14,patientToWorld([280,0,0]),[-.25,1,.55],1.2],[.3,patientToWorld([440,20,-20]),[-.3,1,.7],.5],[.44,patientToWorld([440,20,-20]),[-.3,1,.7],.5],[.5,patientToWorld([250,0,0]),[-.25,1,.55],1.3],[.66,patientToWorld([300,0,0]),[-.2,1,.45],1.25],[.84,patientToWorld([560,30,0]),[-.35,1,.6],.62],[1,patientToWorld([560,30,0]),[-.35,1,.6],.62]],
  cannulation:[[0,patientToWorld([-110,60,-55]),[-.35,.9,.75],.46],[.46,patientToWorld([-110,60,-55]),[-.35,.9,.75],.46],[.6,patientToWorld([150,20,-30]),[-.3,1,.6],.95],[.68,patientToWorld([300,20,-30]),[-.3,1,.6],.95],[.78,[.15,.85,-.4],[-.55,.62,1],1.6],[1,[.15,.85,-.4],[-.55,.62,1],1.6]],
  compare:[[0,[0,.9,-.9],[.05,.32,1],2.5],[.28,[0,.9,-.9],[.05,.32,1],2.5],[.42,[1.4,0,CMP.squares[2]],[.05,1.5,1],10.5],[.6,[1.4,0,CMP.squares[2]],[.05,1.5,1],10.5],[.74,[0,.95,-.9],[.12,.3,1],2.5],[1,[0,.95,-.9],[.12,.3,1],2.5]]
};
function keyAt(list,p){let i=0;while(i<list.length-2&&p>=list[i+1][0])i++;const a=list[i],b=list[i+1],k=smooth(a[0]+(b[0]-a[0])*.35,b[0],p);
  return {target:W(a[1]).lerp(W(b[1]),k),dir:W(a[2]).normalize().lerp(W(b[2]).normalize(),k).normalize(),h:lerp(a[3],b[3],k)};}

// One complete scene: ICU bed and patient, the Cardiohelp on its cart with the HLS module and lines, the fibre micro
// view and the line-up. The lab and the scroll story each build one, so they always show the same model.
export function createWorld(renderer){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.localClippingEnabled=true;
  const scene=new T.Scene();scene.background=new T.Color(0x161c1f);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;const envTex=pmrem.fromEquirectangular(env).texture;scene.environment=envTex;scene.environmentIntensity=.85;env.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xe6edf2,0x2a2624,.6));
  const sun=new T.DirectionalLight(0xfff1de,2.5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.02;sun.shadow.bias=-.0002;Object.assign(sun.shadow.camera,{left:-1.6,right:1.6,top:1.6,bottom:-1.6,near:.1,far:8});scene.add(sun,sun.target);
  const rim=new T.DirectionalLight(0x9cc4ff,1.2);rim.position.set(-3,2.5,3);scene.add(rim);
  const fill=new T.DirectionalLight(0xffe9cf,.55);fill.position.set(-2,1.2,-3);scene.add(fill);
  const key=new T.PointLight(0xfff0dc,0,0,1.6);scene.add(key);

  const con=createConsole(),mod=createModule();con.root.add(mod.root);scene.add(con.root,con.cart);
  const pat=createPatient();scene.add(pat.root,pat.bed);
  const flow=createFlow(pat.root);scene.add(flow.root);
  const fib=createFibers();scene.add(fib.root);
  const cmp=createCompare();scene.add(cmp.root);
  scene.traverse(o=>{if(o.isMesh&&o.material.userData?.env!=null){o.material.envMap=envTex;o.material.envMapIntensity=o.material.userData.env;}});
  const floor=new T.Mesh(new T.CircleGeometry(12,64),new T.ShadowMaterial({opacity:.3}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const planeC=new T.Plane(new T.Vector3(0,0,1),0),planeM=new T.Plane(new T.Vector3(0,0,1),0);
  let skinKey='',clipC=false,clipM=false;

  function apply(mode,p,{cut=false,selected=null,time=0}={}){
    const s=sample(mode,p),room=['bedside','circuit','cannulation'].includes(mode);
    pat.root.visible=pat.bed.visible=room;con.root.visible=mode!=='fiber';con.bars.visible=mode!=='module';con.cart.visible=room||mode==='compare';mod.root.visible=mode!=='console'&&mode!=='fiber';
    flow.root.visible=room&&!(mode==='cannulation'&&s.insert<1);fib.root.visible=mode==='fiber';cmp.root.visible=mode==='compare';floor.visible=mode!=='fiber';
    scene.background.set(mode==='fiber'?0x0e1418:0x161c1f);
    if(room){const a=s.skin??1,organs=a<.9,k=a.toFixed(3)+organs;if(k!==skinKey){skinKey=k;pat.setSkin(a,organs);}pat.update({...s,mode},s.config||'vv');}
    con.update({explode:mode==='console'?s.explode:0,guard:mode==='console'?s.guard:0,rpm:room||mode==='module'?(s.rpm??RUN.rpm):0},time);
    const und=mode==='module'?s.undock:0;mod.root.position.z=-213.5-150*und;
    mod.update({filled:room&&(mode!=='cannulation'||s.flow>.5),explode:mode==='module'?s.explode:0,rpm:room?(s.rpm??RUN.rpm):mode==='module'?s.rpm:0,flow:mode==='module'?s.flow:0,op:s.op},time);
    if(flow.root.visible)flow.update({...s,body:mode!=='bedside',Q:s.Q??s.op?.Q},time);
    if(mode==='fiber')fib.update(s,time);if(mode==='compare')cmp.update(s);
    // console screen: live numbers from the model whenever the pump turns
    const run=room&&(s.rpm??RUN.rpm)>0&&(mode!=='cannulation'||s.flow>0),pt=s.pt,op=s.op||{};
    con.drawScreen(run?{run:true,Q:(s.Q??op.Q??0).toFixed(2),rpm:Math.round(s.rpm??RUN.rpm),pv:Math.round(op.Pven??-45),pi:Math.round(op.Pint??160),pa:Math.round(op.Part??150),sv:Math.round((pt?.Sd??.66)*100),hb:'12.0',t:'36.8'}:null);
    // half sections
    const wantC=cut&&mode==='console',wantM=mode==='module'&&(s.cut>.5||cut);
    if(wantC){planeC.constant=-CART.pos[2];}if(wantC!==clipC){clipC=wantC;con.setClip(wantC?[planeC]:[]);}
    if(wantM){planeM.constant=-moduleToWorld([0,0,150*s.undock])[2];}if(wantM!==clipM){clipM=wantM;mod.setClip(wantM?[planeM]:[]);}
    con.select(mode==='console'&&CONSOLE_KEYS.includes(selected)?selected:null);mod.select(mode==='module'&&MODULE_KEYS.includes(selected)?selected:null);
    const f=frame(mode,s);sun.target.position.copy(f.target);sun.position.copy(f.target).add(V(1.2,2.6,1.6));
    const sc=Math.max(1.2,f.h*1.3);Object.assign(sun.shadow.camera,{left:-sc,right:sc,top:sc,bottom:-sc});sun.shadow.camera.updateProjectionMatrix();sun.castShadow=mode!=='fiber';
    key.intensity=.9*Math.min(2,(f.h/.5)**1.2);key.position.copy(f.target).add(V(-.6,1,-1.2).multiplyScalar(Math.max(.3,f.h)));key.distance=Math.max(1,f.h*12);
    return s;
  }
  // Where the camera should look and how much height must fit, per mode (optionally a direction it eases toward).
  function frame(mode,s){
    if(KEYS[mode])return keyAt(KEYS[mode],s.p);
    if(mode==='console')return {target:W(consoleToWorld([0,170,0])),h:lerp(.6,1.1,s.explode)};
    if(mode==='module'){const t=W(moduleToWorld([0,0,30+150*s.undock+80*s.explode]));return {target:t,h:lerp(.38,.66,s.explode)*(1-.12*s.cut)};}
    if(mode==='fiber')return {target:W(MICRO.pos).add(V(0,0,.15)),h:lerp(4.2,2.5,s.zoom)};
    return {target:V(0,1,0),h:2};
  }
  const room={iso:[-.55,.62,-1],front:[0,.35,-1],side:[-1,.3,.02],top:[.01,1,-.08],rear:[0,.4,1]};
  function dirFor(mode,view){
    if(mode==='console')return ({iso:[-.75,.5,-1],front:[-1,.18,0],side:[0,.18,-1],top:[-.05,1,-.1],rear:[1,.25,-.1]})[view];
    if(mode==='module')return ({iso:[1,.45,-.7],front:[1,.12,0],side:[0,.15,-1],top:[.1,1,-.1],rear:[-1,.25,-.2]})[view];
    if(mode==='fiber')return ({iso:[.9,.55,1.1],front:[0,.05,1],side:[1,.1,0],top:[0,1,.05],rear:[0,.1,-1]})[view];
    if(mode==='compare')return ({iso:[.05,.32,1],front:[0,.12,1],side:[1,.25,.1],top:[0,1,.05],rear:[0,.35,-1]})[view];
    return room[view];
  }
  return {scene,con,mod,pat,flow,fib,cmp,apply,frame,dirFor,sun};
}
