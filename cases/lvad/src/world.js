import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {sample,lerp,smooth,clamp,HEART_IN_BODY,APEX,PX,PY,PZ,pumpToHeart,heartToBody,graftPath,ANAST,EXIT,CONTROLLER,BATTERIES,RUN,spline,PUMP_KEYS,EXT_KEYS,HEART} from './data.js';
import {createHeart} from './heart.js';
import {createPump,graftTube} from './pump.js';
import {createBody} from './body.js';
import {createFlow} from './flow.js';
import {createCompare,CMP} from './compare.js';
const V=(...p)=>new T.Vector3(...p);
const W=a=>V(...a);
const B=mm=>heartToBody(mm).map(v=>v*.001);           // heart mm → world (the body root sits at the origin, scale .001)
export const BENCH=Object.freeze([0,1.3,0]);
const benchW=mm=>[BENCH[0]+mm[0]*.001,BENCH[1]+mm[1]*.001,BENCH[2]+mm[2]*.001];
const pumpC=B(pumpToHeart([0,14,0])),heartC=B([-10,20,0]),aortaW=B(ANAST),exitW=EXIT.map(v=>v*.001),ctrlW=CONTROLLER.c.map(v=>v*.001);
const pz=[...PZ],side=[PZ[0]+.15,PZ[1]+.35,PZ[2]+.1];
// Camera keys [p, target, direction, height] for the guided modes.
const KEYS={
  implant:[[0,[0,.32,0],[.35,.12,1],1.08],[.14,[0,.32,0],[.35,.12,1],1.08],[.3,heartC,[.45,.08,1],.27],[.48,pumpC,[.75,-.2,1],.15],[.66,B([-14,40,20]),[-.35,.12,1],.22],[.82,[-.06,.07,.12],[-.4,.08,1],.34],[1,[-.06,.07,.12],[-.4,.08,1],.34]],
  flow:[[0,pumpC,side,.13],[.14,pumpC,side,.13],[.32,B(pumpToHeart([0,-6,0])),side,.1],[.5,pumpC,side,.085],[.68,B(pumpToHeart([10,26,-12])),side,.1],[.84,B([-18,30,10]),side,.24],[1,B([-18,30,10]),side,.24]],
  pulse:[[0,B([-8,10,10]),[.3,.12,1],.25],[1,B([-8,10,10]),[.3,.12,1],.25]],
  system:[[0,[-.06,.05,.12],[-.45,.1,1],.38],[.16,[0,.2,.08],[-.2,.12,1],.8],[.36,[.06,.24,.06],[.3,.1,1],.72],[.76,[.06,.24,.06],[.3,.1,1],.72],[1,[0,.2,.08],[-.2,.12,1],.8]],
  compare:[[0,[CMP.pos[0]-.035,CMP.pos[1]+.005,0],[0,.3,1],.34],[1,[CMP.pos[0]-.035,CMP.pos[1]+.005,0],[.06,.32,1],.32]]
};
function keyAt(list,p){let i=0;while(i<list.length-2&&p>=list[i+1][0])i++;const a=list[i],b=list[i+1],k=smooth(a[0]+(b[0]-a[0])*.35,b[0],p);
  return {target:W(a[1]).lerp(W(b[1]),k),dir:W(a[2]).normalize().lerp(W(b[2]).normalize(),k).normalize(),h:lerp(a[3],b[3],k)};}
function beatAt(t){const T0=60/HEART.HR,tn=(t%T0)/(.2+.15*T0);return tn<1?.5*(1-Math.cos(Math.PI*tn)):tn<1.5?.5*(1+Math.cos(2*Math.PI*(tn-1))):0;}

// One complete scene: the patient with heart, implanted pump, graft, driveline and the worn gear; the bench pump; the
// line-up. The lab and the scroll story each build one, so they always show the same model.
export function createWorld(renderer){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.localClippingEnabled=true;
  const scene=new T.Scene();scene.background=new T.Color(0x151b1e);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;const envTex=pmrem.fromEquirectangular(env).texture;scene.environment=envTex;scene.environmentIntensity=.9;env.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xe6edf2,0x2a2624,.6));
  const sun=new T.DirectionalLight(0xfff1de,2.4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.02;sun.shadow.bias=-.0002;scene.add(sun,sun.target);
  const rim=new T.DirectionalLight(0x9cc4ff,1.3);rim.position.set(-3,2.5,-2);scene.add(rim);
  const fill=new T.DirectionalLight(0xffe9cf,.6);fill.position.set(-2,1.2,3);scene.add(fill);
  const key=new T.PointLight(0xfff0dc,0,0,1.6);scene.add(key);
  // patient, heart, implanted pump + graft, blood
  const body=createBody();scene.add(body.root);
  const heart=createHeart();heart.root.position.set(...HEART_IN_BODY);body.root.add(heart.root);
  const pin=createPump({bench:false});pin.root.position.set(...APEX);pin.root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(W(PX),W(PY),W(PZ)));heart.root.add(pin.root);
  const gP=spline(graftPath().slice(1),90),graftG=graftTube(gP,pin.M,heart.root,{relief:30});graftG.traverse(o=>{if(o.isMesh)o.userData.system='graft';});
  const flow=createFlow();heart.root.add(flow.root);
  // bench pump and line-up
  const bench=createPump({bench:true});bench.root.position.set(...BENCH);bench.root.scale.setScalar(.001);scene.add(bench.root);
  const cmp=createCompare();scene.add(cmp.root);
  scene.traverse(o=>{if(o.isMesh&&o.material.userData?.env!=null){o.material.envMap=envTex;o.material.envMapIntensity=o.material.userData.env;}});
  const planeIn=new T.Plane(),planeB=new T.Plane(new T.Vector3(0,0,-1),0);let clipIn=false,clipB=false,lastScreen='';
  function apply(mode,p,{cut=false,selected=null,time=0}={}){
    const s=sample(mode,p),inBody=['implant','flow','pulse','system'].includes(mode),benchOn=['pump','maglev','compare'].includes(mode);
    body.root.visible=inBody;bench.root.visible=benchOn;cmp.root.visible=mode==='compare';
    const skin=mode==='implant'?s.skin:mode==='system'?1:0;body.skin.visible=skin>.01;body.setSkin(Math.round(skin*100)/100,mode==='implant'&&s.organs>.5);
    body.gear.visible=mode==='implant'||mode==='system';
    const alpha=mode==='flow'?.3:mode==='pulse'?.45:1;const e=mode==='pulse'?s.beat:beatAt(time);heart.update({beat:e,alpha});
    graftG.traverse(o=>{if(o.isMesh&&o.material.transparent){const a=mode==='flow'||mode==='pulse'?.35:1;if(o.material.opacity!==a){o.material.opacity=a;o.material.depthWrite=a>.95;o.material.needsUpdate=true;}}});
    const rpm=s.rpm??RUN.rpm;pin.update({rpm,time});
    flow.root.visible=mode==='flow'||mode==='pulse';if(flow.root.visible)flow.update({Q:mode==='pulse'?s.c.q:s.stats.Q,time,on:mode==='flow'?s.flow:1,secondary:mode==='flow'?Math.max(s.secondary,.35):0});
    // half sections: in situ along the plane through the pump axis (keep the outflow side); bench along z = 0
    const wantIn=mode==='flow';if(wantIn){const A=V(...B(APEX)),n=W(PZ).negate();planeIn.setFromNormalAndCoplanarPoint(n,A);}if(wantIn!==clipIn){clipIn=wantIn;pin.setClip(wantIn?[planeIn]:[]);}
    const wantB=(mode==='pump'&&(cut||s.cut>.5))||mode==='maglev';if(wantB){planeB.constant=BENCH[2];}if(wantB!==clipB){clipB=wantB;bench.setClip(wantB?[planeB]:[]);}
    // bench pump: explode / maglev offset / compare slot
    if(benchOn){bench.root.position.set(...(mode==='compare'?[CMP.pos[0]+CMP.slots.hm3*.001,CMP.pos[1],CMP.pos[2]]:BENCH));bench.root.rotation.y=mode==='compare'?time*.35:0;
      bench.update({explode:mode==='pump'?s.explode:0,rpm:mode==='maglev'||mode==='compare'?RUN.rpm:0,time,x:mode==='maglev'?s.x*2:0,gapGlow:mode==='maglev'?s.gapGlow:0,coil:mode==='maglev'?clamp(s.f/2,-1,1):0});}
    if(mode==='compare')cmp.update({time});
    if(body.gear.visible){body.update({time,share:mode==='system'?s.share:[.5,.5],pull:mode==='system'?s.pull:0,flowOn:mode==='system'?1:0});
      const st=s.stats,d={rpm:String(RUN.rpm),flow:st.Q.toFixed(1),pi:st.PI.toFixed(1),w:st.P.toFixed(1),alarm:mode==='system'&&s.pull>.5?'1 BATTERY':''},k=JSON.stringify(d);if(k!==lastScreen){lastScreen=k;body.drawScreen(d);}}
    bench.select(mode==='pump'&&PUMP_KEYS.includes(selected)?selected:null);
    const f=frame(mode,s);sun.target.position.copy(f.target);sun.position.copy(f.target).add(V(1,2.6,1.8).multiplyScalar(Math.max(.4,f.h)));
    const sc=Math.max(.15,f.h*1.3);Object.assign(sun.shadow.camera,{left:-sc,right:sc,top:sc,bottom:-sc,near:.01,far:Math.max(4,f.h*10)});sun.shadow.camera.updateProjectionMatrix();
    key.intensity=.8*Math.min(2,(f.h/.5)**1.2)+.2;key.position.copy(f.target).add(V(-.6,1,1.2).multiplyScalar(Math.max(.08,f.h)));key.distance=Math.max(.5,f.h*12);
    return s;
  }
  function frame(mode,s){
    if(KEYS[mode])return keyAt(KEYS[mode],s.p);
    if(mode==='pump')return {target:W(benchW([0,8+6*s.explode,0])),h:lerp(.085,.2,s.explode)};
    if(mode==='maglev')return {target:W(benchW([lerp(0,-12,s.zoom),lerp(10,18,s.zoom),0])),h:lerp(.09,.052,s.zoom),dir:V(.22,.36,1).normalize()};
    return {target:V(0,1,0),h:.3};
  }
  function dirFor(mode,view){
    if(['pump','maglev'].includes(mode))return ({iso:[.75,.45,1],front:[0,.12,1],side:[1,.15,0],top:[.05,1,.1],rear:[0,.3,-1]})[view];
    if(mode==='compare')return ({iso:[0,.28,1],front:[0,.08,1],side:[1,.2,.05],top:[0,1,.05],rear:[0,.3,-1]})[view];
    if(mode==='flow')return ({iso:side,front:pz,side:[...PX],top:[0,1,.05],rear:[-PZ[0],-PZ[1]+.3,-PZ[2]]})[view];
    return ({iso:[.35,.12,1],front:[0,.05,1],side:[1,.1,.05],top:[.02,1,.12],rear:[0,.15,-1]})[view];
  }
  const anchor=(mode,k)=>EXT_KEYS.includes(k)?body.anchor(k):bench.anchor(k);
  return {scene,body,heart,pin,bench,cmp,flow,graftG,apply,frame,dirFor,anchor,B,benchW};
}
