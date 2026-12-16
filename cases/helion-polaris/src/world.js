import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {V} from './geo.js';
import {setCut,highlight,mat} from './materials.js';
import {createMachine} from './machine.js';
import {createPlasma,tempColor} from './plasma.js';
import {createHall,createRacks,createSite} from './hall.js';
import {createFRC,createFuel,createLineup} from './studio.js';
import {GEO,AXIS_Y,COILS,coilX,endShift,sample,smooth,lerp,clamp,hash,TAU,VAULT,RACK,CMP_X,coilR,PUBLIC} from './data.js';
const W=a=>V(...a);
export const LOCAL_RACK=Object.freeze({x0:-8.26,z:-4.0,cols:15,levels:4,face:1});
export function createWorld(renderer){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.localClippingEnabled=true;
  const scene=new T.Scene(),bg={hall:new T.Color(0x1d2326),dim:new T.Color(0x0c1013),studio:new T.Color(0x11171b),day:new T.Color(0x2a3236)};scene.background=bg.hall.clone();scene.fog=new T.Fog(scene.background,40,160);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;env.dispose();pmrem.dispose();
  const hemi=new T.HemisphereLight(0xe8eef2,0x4c4a44,.7);scene.add(hemi);
  const sun=new T.DirectionalLight(0xfff4e6,2.3);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;scene.add(sun,sun.target);
  const rim=new T.DirectionalLight(0xa9c6ff,.9);rim.position.set(-14,9,-12);scene.add(rim);
  const machine=createMachine();scene.add(machine.root);const plasma=createPlasma(machine.root);
  const hall=createHall();scene.add(hall.g);
  const racks=createRacks([LOCAL_RACK]);scene.add(racks.g);
  let site=null,lineup=null,frc=null,fuel=null;   // heavy or rarely used sets are built on first use
  const need={site:()=>site??(site=createSite(),scene.add(site.g),site),compare:()=>lineup??(lineup=createLineup(),scene.add(lineup.g),lineup),frc:()=>frc??(frc=createFRC(),frc.g.position.y=AXIS_Y,scene.add(frc.g),frc),fuel:()=>fuel??(fuel=createFuel(),fuel.g.position.y=2.6,scene.add(fuel.g),fuel)};
  // ---- energy flow beads between the bank and the coils ----
  const FN=360,flow=new T.InstancedMesh(new T.SphereGeometry(.032,10,8),new T.MeshBasicMaterial({color:0xffffff}),FN);flow.frustumCulled=false;flow.instanceColor=new T.InstancedBufferAttribute(new Float32Array(FN*3),3);scene.add(flow);
  const paths=Array.from({length:20},(_,i)=>{const c=COILS[Math.round((i+.5)/20*(COILS.length-1))],x=c.x;return new T.CatmullRomCurve3([V(x*1.12,3.2+.5*hash(i),LOCAL_RACK.z+.5),V(x*1.1,4.1,-2.9),V(x,3.5,-1.1),V(x,AXIS_Y+c.r+.5,-.2),V(x,AXIS_Y+c.r+.08,0)]);});
  const m4=new T.Matrix4(),col=new T.Color();let flowPhase=0,lastT=0;
  // ---- neutrons slowing in the shield wall (site mode) ----
  const NN=70,nLines=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(NN*18),3)).setAttribute('color',new T.BufferAttribute(new Float32Array(NN*18),3)),new T.LineBasicMaterial({vertexColors:true,transparent:true,depthTest:false}));nLines.frustumCulled=false;nLines.renderOrder=9;scene.add(nLines);
  const nt=Array.from({length:NN},(_,i)=>{const a=hash(i+900)*TAU,el=(hash(i+77)-.4)*.5,d=V(Math.cos(a)*Math.cos(el),Math.sin(el),Math.sin(a)*Math.cos(el)),L=Math.min(VAULT.x/Math.abs(d.x||1e-6),VAULT.z/Math.abs(d.z||1e-6)),p0=V(0,AXIS_Y,0),p1=p0.clone().addScaledVector(d,L),p2=p1.clone().addScaledVector(d,.35+.35*hash(i)).add(V(0,(hash(i+5)-.5)*.4,0)),p3=p2.clone().add(V((hash(i+6)-.5)*.7,(hash(i+7)-.5)*.6,(hash(i+8)-.5)*.7));return [p0,p1,p2,p3];});
  function drawNeutrons(f){nLines.visible=f>.001;if(!nLines.visible)return;const P=nLines.geometry.attributes.position,C=nLines.geometry.attributes.color;nt.forEach((q,i)=>{const u=clamp(f*1.5-.35*hash(i+40))*3,at=v=>v<=0?q[0]:v>=3?q[3]:q[Math.floor(v)].clone().lerp(q[Math.floor(v)+1],v%1);
      for(let s=0;s<3;s++){const a=at(Math.min(s,u)),b=at(Math.min(s+1,u));P.setXYZ(i*6+s*2,a.x,a.y,a.z);P.setXYZ(i*6+s*2+1,b.x,b.y,b.z);col.setHex([0x9effc9,0xffd27f,0xff7a5a][s]);C.setXYZ(i*6+s*2,col.r,col.g,col.b);C.setXYZ(i*6+s*2+1,col.r,col.g,col.b);}});P.needsUpdate=C.needsUpdate=true;}

  let cutZ=null;
  function apply(mode,p,{params,selected=null,cut=false,time=0}={}){
    const s=sample(mode,p,params),local=['machine','explode','pulse','recover'].includes(mode);
    machine.root.visible=local||mode==='site'||mode==='compare';machine.root.position.set(mode==='compare'?CMP_X.polaris:0,AXIS_Y,mode==='compare'?2.5:0);
    hall.g.visible=local||mode==='compare';hall.back.visible=mode==='machine'||mode==='pulse';hall.crane.visible=mode==='machine';hall.floor.position.x=mode==='compare'?35:0;hall.people.forEach((o,i)=>o.visible=mode==='machine'||(mode==='explode'&&i===0));
    racks.g.visible=mode==='recover';flow.visible=false;nLines.visible=false;plasma.hide();
    if(site)site.g.visible=false;if(lineup)lineup.g.visible=false;if(frc)frc.g.visible=false;if(fuel)fuel.g.visible=false;
    machine.layout(mode==='explode'?s.coils:0,mode==='explode'?s.shells:0);
    // section plane: swept in for the guided tour, always open where the plasma must be seen
    let z=null;if(mode==='pulse'||mode==='recover')z=0;else if(mode==='machine'){const k=smooth(.15,.21,p)*(1-smooth(.78,.82,p));if(k>.001)z=lerp(1.7,0,k);}
    if(cut&&['machine','explode'].includes(mode))z=0;cutZ=z;s.cutZ=z;setCut(z!==null,z??0);machine.wallEdge.visible=z===0;
    let dim=0;machine.currents(null);machine.windows(0,0);
    if(mode==='machine'){const k=smooth(.8,.86,p);machine.windows(0,.25+.75*k,tempColor(.1));}
    if(mode==='pulse'||mode==='recover'){dim=mode==='pulse'?1:.75;machine.currents(s.t);plasma.apply(s,time,{flash:s.flash,lines:mode==='pulse'?1:.5});machine.windows(0,Math.max(smooth(-5,0,s.t)*(1-smooth(10,40,s.t))*.8,s.exhaust*.9),tempColor(.2));
      if(mode==='recover'){racks.charge(clamp(s.energy.bank/50));const pw=s.power,k=clamp(Math.abs(pw)/250);flow.visible=k>.02;const dt=Math.min(.1,Math.max(0,time-lastT));flowPhase+=Math.sign(pw)*dt*.55;lastT=time;
        for(let i=0;i<FN;i++){const u=((hash(i)+flowPhase+p*Math.sign(pw)*4)%1+1)%1,q=paths[i%paths.length].getPoint(u),o=.06*(hash(i+31)-.5),sc=.35+1.0*k;m4.makeScale(sc,sc,sc).setPosition(q.x+o,q.y+o,q.z+o*2);flow.setMatrixAt(i,m4);col.setHex(pw>0?0xffc76a:0x6dffb2);flow.setColorAt(i,col);}flow.instanceMatrix.needsUpdate=flow.instanceColor.needsUpdate=true;}}
    if(mode==='site'){const S=need.site();S.g.visible=true;S.roof.position.y=7*s.roof;S.roof.visible=s.roof<.98;S.front.visible=s.roof<.5;S.racks.charge(.4+.6*s.bank);drawNeutrons(s.neutron);machine.windows(0,s.neutron>0?.9:.3,tempColor(6));S.roof.traverse(o=>{if(o.isMesh){o.material.transparent=true;o.material.opacity=1;}});}
    if(mode==='compare'){const L=need.compare();L.g.visible=true;}
    if(mode==='frc'){const F=need.frc();F.g.visible=true;F.apply(s,time);}
    if(mode==='fuel'){const F=need.fuel();F.g.visible=true;F.apply(s,time);}
    highlight(selected);
    const studio=mode==='frc'||mode==='fuel';scene.background.copy(studio?bg.studio:mode==='site'||mode==='compare'?bg.day:bg.hall).lerp(bg.dim,studio?0:dim);
    scene.environmentIntensity=studio?.5:lerp(.62,.2,dim);hemi.intensity=lerp(.75,.22,dim);sun.intensity=studio?1.8:lerp(2.3,.75,dim);rim.intensity=lerp(.9,.6,dim);
    const f=frame(mode,s);sun.position.copy(f.target).add(V(-.35,1,.62).normalize().multiplyScalar(Math.max(14,f.h*2.2)));sun.target.position.copy(f.target);
    const sc=Math.max(5,f.h*1.15);Object.assign(sun.shadow.camera,{left:-sc,right:sc,top:sc,bottom:-sc,near:.5,far:Math.max(40,f.h*6)});sun.shadow.camera.updateProjectionMatrix();
    scene.fog.near=Math.max(26,f.h*4);scene.fog.far=Math.max(90,f.h*14);
    return s;
  }
  // ---- camera framing per mode: [progress, target, direction, height] ----
  const KEYS={
    machine:[[0,[-.8,2.1,0],[-.5,.26,1],14.8],[.15,[0,2.1,0],[-.38,.26,1],14.4],[.24,[-5.6,1.95,0],[-.28,.3,1],3.2],[.36,[-5.6,1.95,0],[-.1,.28,1],3.2],[.44,[-2.8,1.95,0],[-.22,.26,1],3.0],[.56,[-2.8,1.95,0],[-.05,.26,1],3.0],[.64,[0,1.95,0],[-.18,.24,1],2.1],[.76,[0,1.95,0],[.12,.24,1],2.1],[.86,[9.2,1.9,0],[1,.16,.62],2.6],[1,[9.2,1.9,0],[1,.1,.3],2.5]],
    explode:[[0,[0,2.0,0],[-.45,.3,1],14.4],[.12,[0,2.0,0],[-.45,.3,1],14.4],[.72,[0,2.4,0],[-.45,.34,1],22],[1,[0,2.4,0],[-.34,.34,1],22]],
    pulse:[[0,[0,2.0,0],[-.2,.24,1],14.6],[.18,[0,2.0,0],[-.14,.22,1],14],[.34,[0,1.95,0],[-.1,.22,1],6.4],[.46,[0,1.92,0],[-.08,.2,1],2.9],[.62,[0,1.92,0],[0,.2,1],1.75],[.78,[0,1.92,0],[.08,.2,1],1.75],[.92,[0,1.95,0],[.14,.24,1],7.5],[1,[0,2.0,0],[.18,.24,1],14.4]],
    recover:[[0,[0,2.7,-1.4],[-.26,.28,1],14.4],[.5,[0,2.7,-1.4],[-.12,.28,1],14.4],[1,[0,2.7,-1.4],[.16,.28,1],14.4]],
    frc:[[0,[0,AXIS_Y,0],[-.42,.3,1],5.0],[.48,[0,AXIS_Y,0],[-.3,.26,1],4.5],[.68,[0,AXIS_Y,0],[-.32,.28,1],4.6],[.84,[0,AXIS_Y,0],[-.5,.3,1],4.8],[1,[0,AXIS_Y,0],[-1,.28,.8],4.8]],
    fuel:[[0,[0,2.7,0],[-.22,.18,1],5.9],[1,[0,2.7,0],[.12,.18,1],5.9]],
    site:[[0,[0,1,-2],[-.55,.62,1],34],[.2,[0,1,-2],[-.5,.75,1],38],[.34,[-2,3,-13],[-.42,.6,1],27],[.48,[-2,3,-13],[-.3,.6,1],27],[.62,[0,2.5,0],[-.35,.62,1],19],[.74,[0,2.5,0],[-.3,.7,1],19],[.82,[0,2.2,0],[-.2,.95,1],19],[1,[0,2.2,0],[-.08,1.05,1],19]],
    compare:[[0,[33,12,0],[-.16,.22,1],70],[.45,[33,12,0],[-.1,.22,1],70],[.62,[0,3.2,-1],[-.2,.3,1],17],[1,[0,3.2,-1],[-.12,.3,1],17]]
  };
  function frame(mode,s){const list=KEYS[mode],p=s.p;let i=0;while(i<list.length-2&&p>=list[i+1][0])i++;const a=list[i],b=list[i+1],k=smooth(a[0],b[0],p);
    return {target:W(a[1]).lerp(W(b[1]),k),dir:W(a[2]).normalize().lerp(W(b[2]).normalize(),k).normalize(),h:Math.exp(lerp(Math.log(a[3]),Math.log(b[3]),k))};}
  const dirFor=(mode,view)=>({iso:[-.45,.32,1],front:[0,.12,1],side:[-1,.16,.2],top:[0,1,.12],rear:[.35,.4,-1]})[view];
  const anchor=k=>{if(k==='fuel')return hall.anchor('fuel');if(k==='caps'||k==='shield')return need.site().anchor(k);if(k==='frc')return V(0,AXIS_Y+.2,0);return machine.anchor(k);};
  const pickables=()=>{const a=[...machine.pick];hall.g.traverse(o=>{if(o.isMesh&&o.userData.system)a.push(o);});racks.pick.forEach(o=>a.push(o));if(site)site.g.traverse(o=>{if(o.isMesh&&o.userData.system)a.push(o);});return a;};
  const warm=()=>{for(const f of Object.values(need))f();};
  return {scene,machine,plasma,hall,racks,get site(){return site;},get lineup(){return lineup;},get frc(){return frc;},get fuel(){return fuel;},apply,frame,dirFor,anchor,pickables,warm,need,cutZ:()=>cutZ};
}
