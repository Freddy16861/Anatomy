import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {sample,lerp,smooth,clamp,ISO_Y,TABLE,GEO,MICRO,CMP,SLIDE_ISO,MAGNET_KEYS,BORE_KEYS,PROJECTILE,MODES} from './data.js';
import {createScanner} from './scanner.js';
import {createPatient} from './patient.js';
import {createFields} from './fields.js';
import {createSpins} from './spin.js';
import {createPanels} from './panels.js';
import {createCompare} from './compare.js';
const V=(...p)=>new T.Vector3(...p),W=a=>V(...a),Y=ISO_Y;

// Camera keys [p, target, direction, height] for the guided modes.
export const PANEL_SCAN=[1.75,Y+.95,1.15],PANEL_KS=[.95,Y+.62,.75];
const KEYS={
  scan:[[0,[0,1.05,.9],[1,.5,1.05],3.3],[.08,[0,1.05,.9],[1,.5,1.05],3.3],[.16,[0,.95,TABLE.z0+.55],[1,.75,.55],1.35],[.24,[0,.98,TABLE.z0+.4],[1,.55,.75],1.6],
    [.36,[0,Y,.25],[1,.38,.62],1.75],[.5,[0,Y,.2],[1,.45,.5],1.6],[.64,[0,Y,.2],[1,.45,.5],1.6],[.74,[.9,Y+.55,.75],[.8,.25,1],2.1],[.86,[PANEL_SCAN[0]+.14,PANEL_SCAN[1]-.04,PANEL_SCAN[2]-.08],[.55,.12,1],1.3],[1,[PANEL_SCAN[0]+.14,PANEL_SCAN[1]-.04,PANEL_SCAN[2]-.08],[.55,.12,1],1.3]],
  coils:[[0,[0,Y,0],[1,.55,.95],1.7],[.12,[0,Y,0],[1,.55,.95],1.7],[.16,[0,Y,0],[.25,1,.3],1.25],[.44,[0,Y,0],[.25,1,.3],1.25],[.48,[0,Y,0],[1,.18,.28],1.15],[.6,[0,Y,0],[1,.18,.28],1.15],[.64,[0,Y,.05],[.75,.5,1],1.15],[.78,[0,Y,.05],[.75,.5,1],1.15],[.82,[0,Y,0],[1,.55,.95],1.7],[1,[0,Y,0],[1,.55,.95],1.7]],
  kspace:[[0,[0,Y,0],[1,.45,.4],.95],[.4,[0,Y,0],[1,.45,.5],.95],[.46,[.75,Y+.3,.25],[.85,.3,1],1.6],[1,[.8,Y+.32,.25],[.85,.3,1],1.6]],
  safety:[[0,[0,1.1,.4],[1,.55,.95],3.4],[.1,[0,1.1,.4],[1,.55,.95],3.4],[.16,[0,.8,.4],[.75,1.05,.85],9.5],[.27,[0,.8,.4],[.75,1.05,.85],9.5],[.32,[0,.6,0],[.6,1.2,.7],30],[.42,[0,.6,0],[.6,1.2,.7],30],
    [.47,[0,1.05,2.5],[1,.35,.3],3.1],[.6,[0,1.05,2.0],[1,.35,.3],2.9],[.66,[0,1.05,1.4],[1,.35,.3],2.7],[.78,[0,1.05,1.4],[1,.35,.3],2.7],[.84,[0,Y+1.25,-.4],[1,.42,-.55],2.9],[1,[0,Y+1.45,-.4],[1,.42,-.55],3.4]],
  compare:[[0,[.3,1.4,CMP.z],[.1,.3,1],7.4],[.3,[.3,1.4,CMP.z],[.1,.3,1],7.4],[.4,[.3,1.7,CMP.z],[.06,.2,1],7.6],[.66,[.3,1.7,CMP.z],[.06,.2,1],7.6],[.75,[CMP.x[2]-.7,1.15,CMP.z+.5],[.3,.22,1],3.4],[1,[CMP.x[2]-.7,1.15,CMP.z+.5],[.3,.22,1],3.4]]
};
function keyAt(list,p){let i=0;while(i<list.length-2&&p>=list[i+1][0])i++;const a=list[i],b=list[i+1],k=smooth(a[0]+(b[0]-a[0])*.35,b[0],p);
  return {target:W(a[1]).lerp(W(b[1]),k),dir:W(a[2]).normalize().lerp(W(b[2]).normalize(),k).normalize(),h:lerp(a[3],b[3],k)};}

// One complete scene: the scanner with its table and patient, the overlays, the spin micro view, the monitors and the
// line-up. The lab and the scroll story each build one, so they always show the same model.
export function createWorld(renderer){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.localClippingEnabled=true;
  const scene=new T.Scene();scene.background=new T.Color(0x161c1f);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;const envTex=pmrem.fromEquirectangular(env).texture;scene.environment=envTex;scene.environmentIntensity=.85;env.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xe6edf2,0x2a2624,.6));
  const sun=new T.DirectionalLight(0xfff1de,2.4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.02;sun.shadow.bias=-.0002;Object.assign(sun.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:.1,far:20});scene.add(sun,sun.target);
  const rim=new T.DirectionalLight(0x9cc4ff,1.1);rim.position.set(-3,2.5,-3);scene.add(rim);
  const fill=new T.DirectionalLight(0xffe9cf,.6);fill.position.set(3,1.2,4);scene.add(fill);
  const bore=new T.PointLight(0xf2f6ff,0,2.2,1.5);bore.position.set(0,Y+.25,.2);scene.add(bore);

  const sc=createScanner(),pat=createPatient();sc.top.add(pat.root);scene.add(sc.root);
  const fld=createFields();scene.add(fld.root);
  const spn=createSpins();scene.add(spn.root);
  const pan=createPanels();scene.add(pan.root);
  const cmp=createCompare();scene.add(cmp.root);
  scene.traverse(o=>{if(o.isMesh&&o.material.userData?.env!=null){o.material.envMap=envTex;o.material.envMapIntensity=o.material.userData.env;}});
  const floor=new T.Mesh(new T.CircleGeometry(40,64),new T.ShadowMaterial({opacity:.3}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const grid=new T.GridHelper(20,20,0x2a3438,0x222b2e);grid.position.y=.002;scene.add(grid);
  const plane=new T.Plane(new T.Vector3(-1,0,0),0),planeTop=new T.Plane(new T.Vector3(0,-1,0),Y);let clip=null;

  function apply(mode,p,{cut=false,selected=null,time=0}={}){
    const s=sample(mode,p),room=!['spin','compare'].includes(mode);
    sc.root.visible=room;spn.root.visible=mode==='spin';cmp.root.visible=mode==='compare';floor.visible=grid.visible=mode!=='spin';
    pat.root.visible=['scan','kspace'].includes(mode);
    scene.background.set(mode==='spin'?0x0d1317:0x161c1f);
    // scanner pose per mode
    let ex={},slide=0,tableY=TABLE.docked,coil=1,axis=null,G=0,rfPhase=null,rfAmp=0,autoCut=0;
    if(mode==='scan'){slide=s.slide;tableY=s.tableY;coil=s.coil;axis=s.seq?(Math.abs(s.seq.gx)>.1?'x':Math.abs(s.seq.gy)>.1?'y':Math.abs(s.seq.gz)>.1?'z':null):null;G=s.grad;rfPhase=time*6;rfAmp=s.rf*(s.seq?.rf||0);autoCut=smooth(.32,.36,p)*(1-smooth(.7,.74,p));}
    if(mode==='magnet'){ex={cover:s.cover,table:s.cover,headcoil:s.cover,liner:s.inner,rf:s.inner,shim:s.inner,gradient:s.inner,vacuum:s.outer,thermal:s.outer,cold:s.outer,helium:s.core,coils:s.core};}
    if(mode==='coils'){axis=s.axis;G=s.G;if(s.phase===5){const ax=['x','y','z'][Math.floor(s.t*1.6)%3];axis=ax;G=Math.abs(Math.sin(s.t*5));}rfPhase=s.spin;rfAmp=s.phase===4?s.rf:s.phase===5?.6:0;}
    if(mode==='kspace'){slide=SLIDE_ISO;axis=s.phase===0?'z':s.phase===1?'y':s.phase>=2&&s.phase<4?'x':null;G=s.phase<4?.8:0;rfPhase=time*6;rfAmp=s.phase===0?.8:0;autoCut=1;}
    if(mode==='safety'){autoCut=s.cryo;ex={table:0};}
    sc.update({explode:ex,slide,tableY,coil,axis,G,rfPhase,rfAmp,time,showQuench:mode==='safety'&&s.cryo>.3,ghost:mode==='coils',hide:mode==='safety'?['table','headcoil']:[]});
    const want=mode==='coils'?'top':(cut&&mode==='magnet')||autoCut>.5?'side':'';if(want!==clip){clip=want;sc.setClip(want==='top'?[planeTop]:want?[plane]:[]);}
    sc.select(mode==='magnet'&&selected?selected:null);
    fld.update(mode,s,time);
    if(mode==='spin')spn.update({...s,precessRate:.9*MODES.spin.duration});
    pan.root.visible=(mode==='scan'&&s.p>=.6)||mode==='kspace';
    if(pan.root.visible){const at=mode==='scan'?PANEL_SCAN:PANEL_KS,f=frame(mode,s);pan.root.position.set(...at);pan.root.lookAt(pan.root.position.clone().add(f.dir.clone().setY(0).normalize()));pan.root.scale.setScalar(mode==='scan'?.86:.8);
      pan.update(s.rows,s.recon);}
    if(mode==='compare')cmp.update(s);
    bore.intensity=room?.6:0;
    const f=frame(mode,s);sun.target.position.copy(f.target);sun.position.copy(f.target).add(V(2.2,4.2,2.8));
    const sh=Math.max(2.5,Math.min(14,f.h*1.2));Object.assign(sun.shadow.camera,{left:-sh,right:sh,top:sh,bottom:-sh,far:30});sun.shadow.camera.updateProjectionMatrix();sun.castShadow=mode!=='spin'&&f.h<12;
    return s;
  }
  // Where the camera should look and how much height must fit, per mode (optionally a direction it eases toward).
  function frame(mode,s){
    if(KEYS[mode])return keyAt(KEYS[mode],s.p);
    if(mode==='magnet')return {target:V(lerp(0,-.45,s.cover),Y-.2,lerp(0,.75,Math.max(s.inner,s.cover*.3))),h:lerp(2.7,5.6,Math.max(s.cover*.45,s.inner*.8,s.outer*.92,s.core))};
    if(mode==='spin')return {target:W(MICRO.pos).add(V(.2,.1,0)),h:4.8};
    return {target:V(0,1,0),h:3};
  }
  const room={iso:[1,.55,1],front:[0,.3,1],side:[1,.25,.02],top:[.02,1,.12],rear:[-.3,.4,-1]};
  function dirFor(mode,view){
    if(mode==='magnet')return ({iso:[1,.5,.42],front:[0,.25,1],side:[1,.2,.02],top:[.02,1,.1],rear:[-.4,.4,-1]})[view];
    if(mode==='spin')return ({iso:[.8,.45,1],front:[0,.1,1],side:[1,.15,0],top:[0,1,.05],rear:[0,.15,-1]})[view];
    if(mode==='compare')return ({iso:[.12,.32,1],front:[0,.12,1],side:[1,.25,.1],top:[0,1,.05],rear:[0,.35,-1]})[view];
    return room[view];
  }
  return {scene,sc,pat,fld,spn,pan,cmp,apply,frame,dirFor,sun};
}
