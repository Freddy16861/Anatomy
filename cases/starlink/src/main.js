import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createSatellite} from './model.js';
import {createEarthScene} from './earth.js';
import {SPEC,SYSTEMS,MODES,sample,clamp,lerp,periodMin,speedKmS,routeKey,routeStats,latencyTable,ROUTES} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static readouts and the latency comparison come from the same pure model as the 3D scene.
const table=latencyTable();
$('f-period').innerHTML=`${fmt(periodMin(SPEC.altitude))} <small>min</small>`;
$('f-leo').innerHTML=`${fmt(table.leoOverhead,2)} <small>ms</small>`;
const bars=[
  {label:tr('星链 · 卫星在头顶'),sub:tr('550 km，单程'),ms:table.leoOverhead,kind:'leo',basis:tr('计算')},
  {label:tr('星链 · 降轨后'),sub:tr('480 km，单程'),ms:table.leoLowered,kind:'leo',basis:tr('计算')},
  {label:tr('星链 · 卫星在 25° 仰角'),sub:tr('斜着看，路更长，单程'),ms:table.leoEdge,kind:'leo',basis:tr('计算')},
  {label:tr('星链 · 实测中位延迟'),sub:tr('美国用户，往返，含全部处理'),ms:25.7,kind:'real',basis:tr('公开实测')},
  {label:tr('同步轨道 · 卫星在头顶'),sub:tr('35,786 km，单程'),ms:table.geoOverhead,kind:'geo',basis:tr('计算')},
  {label:tr('同步轨道 · 往返'),sub:tr('请求上去再回来'),ms:table.geoOverhead*2,kind:'geo',basis:tr('计算')}];
const maxMs=Math.max(...bars.map(b=>b.ms));
$('bars').innerHTML=bars.map(b=>`<div class="bar ${b.kind}"><div class="bar-label"><strong>${b.label}</strong><span>${b.sub}</span></div><div class="bar-track"><i style="width:${Math.max(.6,b.ms/maxMs*100)}%"></i></div><div class="bar-value">${fmt(b.ms,1)} <small>ms</small><em>${b.basis}</em></div></div>`).join('');
$('lv-laser').innerHTML=`${fmt(table.laser.ms,1)} <small>ms</small>`;$('lv-fiber').innerHTML=`${fmt(table.laser.fiberMs,1)} <small>ms</small>`;

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#thrust').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
  const scene=new T.Scene(),space=new T.Color(0x0b1015);scene.background=space;
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.9;env.dispose();pmrem.dispose();
  const camera=new T.PerspectiveCamera(32,1,.05,6000);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=1.5;controls.maxDistance=3000;
  const hemi=new T.HemisphereLight(0xdfe8f2,0x2a3238,.7);scene.add(hemi);
  const sun=new T.DirectionalLight(0xfff3e2,3.4);sun.position.set(30,40,20);scene.add(sun);
  const rim=new T.DirectionalLight(0x9cc4ff,1.6);rim.position.set(-30,-10,-25);scene.add(rim);
  // starfield (deterministic)
  const starPos=[];let s=3;const r=()=>{s=(Math.imul(s,1664525)+1013904223)|0;return (s>>>0)/4294967296;};
  for(let i=0;i<2600;i++){const v=new T.Vector3(r()*2-1,r()*2-1,r()*2-1).normalize().multiplyScalar(2600);starPos.push(v.x,v.y,v.z);}
  const stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(starPos,3)),new T.PointsMaterial({color:0xaab6c4,size:1.4,sizeAttenuation:false,depthWrite:false}));scene.add(stars);
  const sat=createSatellite();scene.add(sat.root);
  const world=createEarthScene(renderer);scene.add(world.root);

  let mode='exterior',p=0,playing=false,thrust=false,selected='bus',speed=1,raf=0,last=0,settle=0,visible=!document.hidden,inView=true,viewHeight=30,cameraTween=null,dark=false,lastAuto=null,simTime=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  $('geometry-count').textContent=tr(`{0} 个卫星零件 · {1} 颗星座卫星`, sat.stats.parts.toLocaleString(), world.stats.satellites.toLocaleString());
  const labelEls=new Map();
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);world.setResolution(b.width,b.height);camera.aspect=b.width/b.height;const h=viewHeight*Math.max(1,.9/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*camera.position.distanceTo(controls.target))));camera.updateProjectionMatrix();request();}
  function frame(now){raf=0;const dt=Math.min(.05,(now-(last||now))/1000);last=now;simTime+=dt;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);draw();}
    else if(thrust&&!reduced.matches)sat.update(sample(mode,p),simTime,1);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||(thrust&&!reduced.matches&&isSat()))&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const isSat=()=>mode==='exterior'||mode==='explode';
  // Auto framing: each mode maps its pose to a target and a frame height; the user's orbit direction is kept.
  function autoFrame(pose){
    if(mode==='exterior')return thrust?{target:new T.Vector3(0,-.05,-3.1),h:6.5}:{target:new T.Vector3(0,0,0),h:lerp(8,30,pose.deploy)};
    if(mode==='explode')return {target:new T.Vector3(0,-.6,0),h:lerp(30,38,pose.explode)};
    if(mode==='orbit')return {target:new T.Vector3(0,0,0),h:lerp(185,1000,pose.zoom)};
    const f=world.signalFrame(pose.frame);return {target:f.target,h:f.height};
  }
  function applyAuto(force=false){
    const a=autoFrame(sample(mode,p)),key=a.target.toArray().map(v=>v.toFixed(3)).join()+a.h.toFixed(3);
    if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const dir=camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(a.target);camera.position.copy(a.target).addScaledVector(dir,a.h*1.9);viewHeight=a.h;resize();
  }
  function dirFor(view){
    if(isSat())return {aft:[1.6,.45,-.55],iso:[1.2,.75,1.5],nadir:[.15,-1.8,.35],side:[0,.12,1.8],top:[.05,1.8,.25]}[view];
    if(mode==='orbit')return {iso:[1,.55,1.4],nadir:[1,.55,1.4],side:[0,.05,1.8],top:[.02,1.8,.05]}[view];
    // signal: look at the route plane side-on so the Earth's curve, satellites and links read as a profile
    const rot=new T.Matrix4().extractRotation(world.earth.matrixWorld),up=world.up.clone().applyMatrix4(rot),along=world.along.clone().applyMatrix4(rot),normal=new T.Vector3().crossVectors(up,along).normalize();
    return ({iso:normal.clone().multiplyScalar(1.7).addScaledVector(up,.18),nadir:up.clone().multiplyScalar(1.8).addScaledVector(normal,.35),side:normal.clone().multiplyScalar(1.8).addScaledVector(up,.05).addScaledVector(along,.6),top:up.clone().multiplyScalar(1.8).addScaledVector(normal,.05)}[view]).toArray();
  }
  function aim(view='iso',immediate=false){
    world.root.updateMatrixWorld(true);
    const a=autoFrame(sample(mode,p)),end=a.target.clone().add(new T.Vector3(...dirFor(view)).normalize().multiplyScalar(a.h*1.9));
    lastAuto=a.target.toArray().map(v=>v.toFixed(3)).join()+a.h.toFixed(3);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));last=0;request();}
  function select(key){selected=key;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});sat.select(isSat()?key:null);request();}
  function draw(){
    const pose=sample(mode,p),m=MODES[mode];
    sat.root.visible=isSat();world.root.visible=!isSat();
    sat.update(isSat()?pose:{deploy:1,track:1,explode:0},simTime,thrust?1:0);world.update(mode,pose);
    hemi.intensity=isSat()?.7:.25;sun.position.copy(isSat()?new T.Vector3(30,40,20):new T.Vector3(400,180,260));rim.intensity=isSat()?1.6:.15;
    const phase=m.phases[pose.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label,value,unit,note=tr('当前模型状态');
    if(mode==='exterior'){label=tr('太阳能翼展开');value=Math.round(pose.deploy*100);unit='%';}
    if(mode==='explode'){label=tr('拆解进度');value=Math.round(pose.explode*100);unit='%';}
    if(mode==='orbit'){label=tr('模拟经过时间');value=Math.round(pose.tMin);unit='min';note=tr(`已绕地球 {0} 圈 · 速度 {1} km/s`, fmt(pose.tMin/periodMin(SPEC.altitude),2), fmt(speedKmS(SPEC.altitude),2));}
    if(mode==='signal'){const st=routeStats(routeKey(pose.route));label=tr('信号已传播');value=fmt(st.ms*pose.pulse,1);unit='ms';note=tr(`本路线单程 {0} ms（光速计算）`, fmt(st.ms,1));
      $('readout-title').textContent=tr(`{0} · 地面相距约 {1} km`, ROUTES[routeKey(pose.route)].title, ROUTES[routeKey(pose.route)].ground.toLocaleString());$('r-km').textContent=`${Math.round(st.km).toLocaleString()} km`;$('r-ms').textContent=`${fmt(st.ms,1)} ms`;$('r-rtt').textContent=`${fmt(st.rttMs,1)} ms`;$('r-fiber-row').hidden=routeKey(pose.route)!=='laser';$('r-fiber').textContent=`${fmt(st.fiberMs,1)} ms`;}
    $('readout').hidden=mode!=='signal';
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit}</small>`;$('state-note').textContent=note;
    if(mode==='orbit')$('scene-title').textContent=pose.phase<2?tr(`1,584 颗卫星 · 一圈 {0} 分钟`, fmt(periodMin(SPEC.altitude))):tr(`地球同步轨道：一圈 {0} 小时，正好跟着地球转`, fmt(periodMin(SPEC.geoAltitude)/60,1));
    if(mode==='signal')$('scene-title').textContent=[tr('你家的“锅” → 卫星 → 地面站'),tr('跨洋：卫星之间用激光接力'),tr('换成同步轨道：同样的事要绕远 65 倍')][pose.route];
    applyAuto();request();
  }
  // HTML labels projected from 3D anchors
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[];
    if(mode==='explode'){const pose=sample(mode,p);if(pose.labels>.02)for(const k of Object.keys(SYSTEMS))want.push({id:k,text:SYSTEMS[k].title,pos:sat.anchor(k),op:pose.labels,kind:k===selected?'sel':''});}
    if(mode==='orbit'||mode==='signal')world.anchors(mode,sample(mode,p)).forEach((a,i)=>want.push({id:mode+a.kind+i,text:a.text,pos:a.pos,op:1,kind:a.kind}));
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;}
  }
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-title').textContent={exterior:tr('一块板子，两片翅膀。'),explode:tr('拆开看：六个系统各管一件事。'),orbit:'',signal:''}[key];$('scene-kicker').textContent=MODES[key].en+' / STARLINK';
    $('scene-note').textContent={exterior:tr('外形按公开照片重建 · 尺寸与折叠方式为示意'),explode:tr('部件分离距离为示意 · 点击部件查看说明'),orbit:tr('轨道布局为公开值 · 卫星图标放大约 3 万倍才看得见'),signal:tr('地面设备与卫星图标放大示意 · 激光颜色为示意')}[key];
    document.querySelectorAll('.view-tools [data-view]').forEach(b=>b.hidden=key==='orbit'&&b.dataset.view==='nadir');document.querySelectorAll('.view-tools [data-view]').forEach(b=>b.textContent={iso:'3/4',nadir:isSat()?tr('对地面'):key==='orbit'?'3/4':tr('俯看路线'),side:tr('侧面'),top:isSat()?tr('顶面'):tr('北极上空')}[b.dataset.view]);
    select(selected);draw();aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='explode')switchMode('explode',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>select(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('thrust').onchange=e=>{thrust=e.target.checked;if(thrust){if(!isSat())switchMode('exterior',1);select('thruster');}draw();$('scene-title').textContent=thrust?tr('氩霍尔推进器点火：推力约 0.17 牛'):tr('一块板子，两片翅膀。');aim(thrust?'aft':'iso');};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!isSat()||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;const b=renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),camera);const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};const hit=ray.intersectObjects(sat.pickable.filter(vis),false)[0];if(hit)select(hit.object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){return {mode,progress:p,playing,thrust,selected,pose:sample(mode,p),camera:camera.position.toArray(),target:controls.target.toArray(),stats:{...sat.stats,...world.stats},render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent),readout:mode==='signal'?routeStats(routeKey(sample(mode,p).route)):null};}
  window.starlink={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,thrust:v=>{$('thrust').checked=v;$('thrust').onchange({target:{checked:v}});},
    bounds:()=>{sat.root.updateMatrixWorld(true);const b=new T.Box3().setFromObject(sat.root);return {min:b.min.toArray(),max:b.max.toArray()};},
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p;
      mode='exterior';p=1;sat.root.visible=true;world.root.visible=false;sat.update(sample('exterior',1),0,0);labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(9,12.5,21);camera.lookAt(.6,-.6,0);camera.aspect=3840/1800;camera.fov=38;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  switchMode('exterior',1);select('bus');resize();request();
}
