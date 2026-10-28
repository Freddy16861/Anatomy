import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createShip} from './model.js';
import {SPEC,SYSTEMS,MODES,sample,clamp} from './data.js';
import {createAtmosphere} from './atmosphere.js';
const $=id=>document.getElementById(id);
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}



let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#cutaway').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),studioBackground=new T.Color(0x171d20);scene.background=studioBackground;
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=1.15;scene.environmentRotation.y=.75;env.dispose();pmrem.dispose();
  const studioEnvironment=scene.environment,atmosphere=createAtmosphere(renderer);
  const camera=new T.PerspectiveCamera(32,1,.1,1000);camera.position.set(69,8,96);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=3;controls.maxDistance=200;controls.target.set(0,0,0);
  const hemi=new T.HemisphereLight(0xe3eaf0,0x56636b,1.1);scene.add(hemi);
  const key=new T.DirectionalLight(0xffefda,3.5);key.position.set(28,42,25);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=key.shadow.camera.bottom=-38;key.shadow.camera.right=key.shadow.camera.top=38;key.shadow.camera.far=160;key.shadow.normalBias=.04;key.shadow.bias=-.00007;scene.add(key);
  const rim=new T.DirectionalLight(0xb0c9de,3.4);rim.position.set(-25,18,-12);scene.add(rim);
  const fill=new T.DirectionalLight(0xf1e8d7,1.2);fill.position.set(15,-22,22);scene.add(fill);
  const ship=createShip();scene.add(ship.root);
  const floor=new T.Mesh(new T.PlaneGeometry(1200,1200),new T.MeshBasicMaterial({color:0x171d20,toneMapped:false}));floor.rotation.x=-Math.PI/2;floor.position.y=-27.1;scene.add(floor);
  const pedestal=new T.Mesh(new T.CylinderGeometry(8.6,9.0,.24,128),new T.MeshStandardMaterial({color:0x1d2528,metalness:.25,roughness:.75,envMapIntensity:.12}));pedestal.position.y=-26.96;pedestal.receiveShadow=true;scene.add(pedestal);
  // A soft radial contact patch grounds the display without a grid or a floating sci-fi ring.
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;const sx=shadowCanvas.getContext('2d'),grad=sx.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'rgba(0,0,0,.45)');grad.addColorStop(1,'rgba(0,0,0,0)');sx.fillStyle=grad;sx.fillRect(0,0,128,128);
  const shadow=new T.Mesh(new T.PlaneGeometry(23,23),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-26.82;scene.add(shadow);
  let mode='exterior',p=0,playing=false,cutaway=false,selected='skin',inspection=null,speed=1,raf=0,last=0,settle=0,visible=!document.hidden,inView=true,viewHeight=65,cameraTween=null,light=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;
  function resumeClock(){anchorP=p;anchorAt=performance.now();}
  $('geometry-count').textContent=tr(`{0} 片实体瓦 · 六台发动机`, ship.stats.tiles.toLocaleString());
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const h=viewHeight*Math.max(1,.64/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*camera.position.distanceTo(controls.target))));camera.updateProjectionMatrix();request();}
  function frame(now){raf=0;const dt=Math.min(.05,(now-(last||now))/1000);last=now;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);draw();}
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);settle--;
    if((playing||cameraTween||settle>0)&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  function aim(view='iso',immediate=false){
    ship.root.updateMatrixWorld(true);
    let target=new T.Vector3(0,0,0),h=mode==='entry'?67:65,dir=[1.0,.10,1.5];
    if(mode==='propulsion'){target=ship.body.localToWorld(new T.Vector3(0,-5.5,0));h=39;dir=[.5,-.10,1.6];}
    if(mode==='section'){h=65;dir=[.8,.10,1.5];}
    if(mode==='entry'){target.set(0,-8,0);h=90;dir=[1.5,.15,.4];}
    if(inspection){const s=SYSTEMS[inspection];target=ship.body.localToWorld(new T.Vector3(...s.focus));h=s.height;dir=inspection==='skin'?[1,.15,-1.8]:inspection==='engines'?[.6,-1.1,1]:[1,.2,1.65];}
    const dirs={iso:dir,windward:[0,.03,1.8],leeward:[.25,.04,-1.8],bottom:[.01,-1.8,.01]};
    const end=target.clone().add(new T.Vector3(...dirs[view]).normalize().multiplyScalar(h*1.9));
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:target,h0:viewHeight,h1:h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(target);viewHeight=h;cameraTween=null;resize();}
    camera.zoom=1;camera.updateProjectionMatrix();document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));last=0;request();}
  function select(key){selected=key;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});ship.select(key);request();}
  function draw(){const pose=sample(mode,p);ship.update(pose,mode,cutaway,p*MODES[mode].duration);floor.visible=pedestal.visible=shadow.visible=false;document.querySelector('.scale').hidden=!!inspection||mode==='propulsion'||mode==='entry';const phase=MODES[mode].phases[pose.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*MODES[mode].duration).toFixed(1).padStart(4,'0')} / ${MODES[mode].duration.toFixed(1).padStart(4,'0')}`;
    scene.environment=mode==='entry'?atmosphere.environment:studioEnvironment;scene.background=mode==='entry'?atmosphere.background:studioBackground;hemi.intensity=mode==='entry'?1.7:1.1;rim.intensity=mode==='entry'?.8:3.4;
    const label={exterior:tr('船体转角'),section:tr('剖视展开'),propulsion:tr('示意节流'),entry:tr('偏离直立')}[mode],value=mode==='section'?pose.explode*100:mode==='propulsion'?pose.throttle*100:mode==='entry'?pose.pitch*180/Math.PI:p*360;$('state-label').textContent=label;$('state-value').innerHTML=`${Math.round(value)} <small>${mode==='section'||mode==='propulsion'?'%':'°'}</small>`;request();}
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??(key==='section'?1:0);inspection=null;cutaway=false;$('cutaway').checked=false;$('exit-focus').hidden=true;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;$('scene-title').textContent={exterior:tr('在光里，看清每一层。'),section:tr('打开外壳，进入推进系统。'),propulsion:tr('三台海平面，三台真空。'),entry:tr('气动下降 → 中央发动机重启 → 翻转减速')}[key];$('scene-kicker').textContent=MODES[key].en+tr(' / STARSHIP V3 上面级');$('scene-note').textContent=key==='exterior'?tr('S39 上面级 · 实拍外形研究'):key==='entry'?tr('轨迹、节奏与大气环境为视觉重建，非遥测'):tr('内部几何和燃气光学为原理近似');select({exterior:'skin',section:'tanks',propulsion:'engines',entry:'flaps'}[key]);draw();aim('iso',true);if(autoplay){$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){setPlaying(false);inspection=key;select(key);cutaway=['tanks','engines','payload'].includes(key);$('cutaway').checked=cutaway;$('exit-focus').hidden=false;$('scene-title').textContent=SYSTEMS[key].title;$('scene-kicker').textContent='DETAIL / '+SYSTEMS[key].en;$('scene-note').textContent=SYSTEMS[key].tag;draw();aim('iso');if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'center'});}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>focus(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('serial-view').onclick=()=>{switchMode('exterior',0);focus('skin');$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});};
  $('cutaway').onchange=e=>{cutaway=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('exit-focus').onclick=()=>{inspection=null;cutaway=false;$('cutaway').checked=false;$('exit-focus').hidden=true;draw();aim('iso');};$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{light=!light;document.body.classList.toggle('dark',light);studioBackground.set(light?0x10171b:0x171d20);if(mode!=='entry')scene.background=studioBackground;request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;const b=renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),camera);const isVisible=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};const hit=ray.intersectObjects(ship.pickable.filter(isVisible),false)[0];if(hit)select(hit.object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){return {mode,progress:p,playing,cutaway,selected,inspection,pose:sample(mode,p),camera:camera.position.toArray(),target:controls.target.toArray(),stats:ship.stats,render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,position:ship.root.position.toArray(),rotation:ship.root.quaternion.toArray(),plumes:ship.plumes.map(p=>p.state())};}
  window.starship={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),focus,fit:()=>aim('iso',true),bounds:()=>{ship.root.updateMatrixWorld(true);const b=new T.Box3().setFromObject(ship.root);return {min:b.min.toArray(),max:b.max.toArray()};},project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},captureCover:()=>{
    const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCamera=camera.clone(),oldRoot=ship.root.rotation.clone(),vis=[floor.visible,pedestal.visible,shadow.visible];
    ship.update(sample('exterior',0),'exterior',false,0);ship.root.rotation.y=-.42;ship.root.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(62,4,78).normalize(),-.70));floor.visible=pedestal.visible=shadow.visible=false;camera.position.set(62,4,78);camera.lookAt(0,0,0);camera.aspect=3840/1800;camera.fov=30;camera.zoom=1;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);camera.copy(oldCamera);ship.root.rotation.copy(oldRoot);[floor.visible,pedestal.visible,shadow.visible]=vis;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}
  };
  switchMode('exterior',0);resize();request();
}
