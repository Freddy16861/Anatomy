import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createCar} from './car.js';
import {createCity,agentModel} from './city.js';
import {createViz,egoPath,COLORS} from './viz.js';
import {PUBLIC,CAR,SENSORS,SYSTEMS,MODES,DEFAULT_PARAMS,TIMES,WEATHERS,EVENTS,YIELDS,AGENTS,FAMILY,LINEAGE,PLAN,T_HIST,T_FUT,T_END,HZ,DEG,EGO,
  sample,clamp,lerp,eventAgents,allAgents,poseAt,egoPose,lidarScan,coverage,predictionError,drive,scenePlan,counts,toWorld} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const SAMPLES=[16,48,96,192,384,600,800];
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}
const segButtons=(id,list,attr)=>{for(const it of list){const b=document.createElement('button');b.dataset[attr]=it.k;b.textContent=it.title;$(id).append(b);}};
segButtons('time-seg',TIMES,'time');segButtons('weather-seg',WEATHERS,'weather');segButtons('event-seg',EVENTS,'event');segButtons('yield-seg',YIELDS,'yield');

// ---- static readouts and sections, from the same pure model ----
const C=counts(),D0=drive(DEFAULT_PARAMS),pe=predictionError(D0.preds);
$('f-cam').innerHTML=`${C.camera} <small>${tr('个 · {0} MP',PUBLIC.camMP)}</small>`;$('f-ld').innerHTML=`${C.lidar} <small>/</small> ${C.radar}`;$('f-miles').innerHTML=tr(`近 {0} <small>亿英里</small>`,fmt(PUBLIC.milesFeb2026/1e8,0));
const g5=PUBLIC.gen5,cut=1-(C.camera+C.lidar+C.radar)/(g5.cameras+g5.lidars+g5.radars);
$('p-cut').textContent=`${fmt(cut*100,0)}%`;
const cov1=coverage(egoPose(D0.plan,T_HIST),T_HIST),pedSeen=cov1.ped;$('p-ped').textContent=pedSeen?tr(`只剩 {0}`,pedSeen.camera.length?tr('相机'):pedSeen.radar.length?tr('雷达'):tr('激光雷达')):'—';
$('p-left').textContent=`${fmt((D0.preds.find(p=>p.id==='car-b').futures.find(f=>f.k==='left').p)*100,0)}%`;$('p-evals').textContent=fmt(D0.first.evals,0);
$('p-hold').textContent=D0.holdOutcome.gap<0?tr(`撞上（重叠 {0} m）`,fmt(-D0.holdOutcome.gap,1)):`${fmt(D0.holdOutcome.gap,1)} m`;
const bar=(label,sub,a,b,max)=>`<div class="bar"><div class="bar-label"><strong>${label}</strong><span>${sub}</span></div><div class="bar-track split"><i style="width:${a/max*100}%;background:#c98a52"></i><b style="width:${b/max*100}%;background:#4f8a10"></b></div><div class="bar-value">${a} → <b>${b}</b></div></div>`;
$('bars').innerHTML=bar(tr('相机'),tr('第五代 → 第六代'),g5.cameras,C.camera,g5.cameras+C.camera)+bar(tr('激光雷达'),tr('第五代 → 第六代'),g5.lidars,C.lidar,g5.cameras+C.camera)+bar(tr('雷达'),tr('第五代 → 第六代'),g5.radars,C.radar,g5.cameras+C.camera);
$('family').innerHTML=FAMILY.map(f=>`<div class="${f.hero?'hero':''}"><span>${f.year} · ${f.who}</span><strong>${f.name}</strong><em>${f.kind}</em><dl><div><dt>${tr('输入')}</dt><dd>${f.input}</dd></div><div><dt>${tr('它想出来的')}</dt><dd>${f.output}</dd></div><div><dt>${tr('规模')}</dt><dd>${f.size}</dd></div><div><dt>${tr('用来')}</dt><dd>${f.use}</dd></div></dl></div>`).join('');
$('gens').innerHTML=LINEAGE.map((g,i)=>`<div class="${i===LINEAGE.length-2?'hero':''}"><span>${g.year} · ${g.who}</span><strong>${g.title}</strong><p>${g.text}</p><small>${g.basis}</small></div>`).join('');

// ---- charts ----
function stChart(first,exec){
  // distance–time diagram: CEM candidates (grey), the chosen plan (cyan) and the conflict windows of the predicted futures
  const w=320,h=128,t0=T_HIST,px=t=>24+(t-t0)/T_FUT*(w-34),xs=first.history.at(-1).shown,lo=EGO.x0+10,hi=EGO.x0+100,py=x=>h-16-(x-lo)/(hi-lo)*(h-30);
  const path=(x,i0=0)=>x.map((v,k)=>`${k?'L':'M'}${px(t0+k/HZ+i0).toFixed(1)},${py(Math.min(hi,v)).toFixed(1)}`).join('');
  const conf=[];for(const pr of first.preds)for(const f of pr.futures){let a=null;for(let k=0;k<f.path.length;k+=2){const q=f.path[k],inLane=Math.abs(q[1]-EGO.lane)<2.4;if(inLane&&a==null)a=k;if((!inLane||k+2>=f.path.length)&&a!=null){conf.push({t0:t0+a/HZ,t1:t0+k/HZ,x:q[0],p:f.p});a=null;}}}
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="8" y="11" class="ct">CEM：本车位置–时间（灰 = 候选，青 = 选中）</text>{2}{3}<path d="{4}" class="bat" style="stroke-width:2"/>{5}<text x="{6}" y="{7}" class="ax">1 s</text><text x="{8}" y="{9}" class="ax" text-anchor="end">9 s</text><text x="26" y="24" class="lg l1">□ 别人占着本车道（按预测概率）</text></svg>`,
    w,h,conf.filter(c=>c.p>.08).map(c=>`<rect x="${px(c.t0)}" y="${py(Math.min(hi,c.x+4))}" width="${Math.max(2,px(c.t1)-px(c.t0))}" height="${Math.max(3,Math.abs(py(c.x-4)-py(c.x+4)))}" fill="#ff6b5b" opacity="${(.15+c.p*.6).toFixed(2)}"/>`).join(''),
    xs.map(c=>`<path d="${path(c.x)}" class="net" style="opacity:.35"/>`).join(''),path(first.seg.x),exec?`<path d="${exec.x.slice(T_HIST*HZ).map((v,k)=>`${k?'L':'M'}${px(t0+k/HZ).toFixed(1)},${py(Math.min(hi,v)).toFixed(1)}`).join('')}" class="net" style="stroke:#fff;stroke-dasharray:3 3"/>`:'',px(t0)-4,h-4,px(T_END),h-4);
}
function covChart(cov){
  const rows=Object.entries(cov),w=320,h=128,name=id=>allAgents(params).find(a=>a.id===id)?.title||id;
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="8" y="11" class="ct">谁被看见了（数字 = 看到它的传感器个数）</text>{2}</svg>`,w,h,rows.map(([id,c],i)=>{const y=28+i*22;return `<text x="8" y="${y+8}" class="ax left">${name(id)}</text>`+['camera','lidar','radar'].map((k,j)=>`<rect x="${92+j*52}" y="${y}" width="46" height="12" fill="${['#ffb347','#5fe0ff','#c38bff'][j]}" opacity="${c[k].length?.85:.12}"/><text x="${115+j*52}" y="${y+9}" class="ax" text-anchor="middle" style="fill:#0b1015">${c[k].length}</text>`).join('')+`<text x="${252}" y="${y+9}" class="ax left">${fmt(c.conf*100,0)}%</text>`;}).join(''));
}

const params={...DEFAULT_PARAMS,show:{...DEFAULT_PARAMS.show}};
let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#xray,.params button,.params input').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),BG=new T.Color(0x151a1c);scene.background=BG.clone();
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.85;env.dispose();pmrem.dispose();
  const camera=new T.PerspectiveCamera(32,1,.05,800),pipCam=new T.PerspectiveCamera(52,300/170,.1,300);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=1.5;controls.maxDistance=260;controls.maxPolarAngle=Math.PI*.49;
  const hemi=new T.HemisphereLight(0xeef2f6,0x3a3a40,.8);scene.add(hemi);
  const sun=new T.DirectionalLight(0xfff4e6,2.4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03;scene.add(sun);scene.add(sun.target);
  const rim=new T.DirectionalLight(0xd8e8ff,.7);rim.position.set(-30,20,-40);scene.add(rim);

  const car=createCar();scene.add(car.root);
  const city=createCity();scene.add(city.root);
  const viz=createViz();scene.add(viz.root);
  const studio=new T.Mesh(new T.CylinderGeometry(5.2,5.4,.12,72),new T.MeshStandardMaterial({color:0x2a3033,metalness:.2,roughness:.7}));studio.position.y=-.06;studio.receiveShadow=true;scene.add(studio);
  // every road user that can appear (the base four plus the world-model guests)
  const agentDefs=[...AGENTS,...['jaywalker','elephant','furniture'].flatMap(eventAgents)],agentMeshes=new Map();
  for(const a of agentDefs){const m=agentModel(a);scene.add(m);agentMeshes.set(a.id,m);}
  // ghost cars along the plan (one per second) for the prediction mode
  const ghosts=[];for(let i=0;i<8;i++){const gm=new T.Mesh(new T.BoxGeometry(CAR.L,1.6,CAR.W),new T.MeshBasicMaterial({color:COLORS.plan,transparent:true,opacity:.0,depthWrite:false}));gm.position.y=.8;scene.add(gm);ghosts.push(gm);}
  // weather particles
  const NP=5000,wp=new Float32Array(NP*3),wr=Math.random;for(let i=0;i<NP;i++){wp[i*3]=(wr()-.5)*80;wp[i*3+1]=wr()*24;wp[i*3+2]=(wr()-.5)*60;}
  const wg=new T.BufferGeometry();wg.setAttribute('position',new T.BufferAttribute(wp,3));const precip=new T.Points(wg,new T.PointsMaterial({color:0xdde8f2,size:.08,transparent:true,opacity:.7,depthWrite:false}));precip.frustumCulled=false;scene.add(precip);

  let mode='exterior',p=0,playing=false,selected='roof',speed=1,raf=0,last=0,settle=0,visible=!document.hidden,inView=true,viewHeight=7,cameraTween=null,lastAuto=null,animTime=0,xray=false;
  let scanKey='',scan=null,readoutKey='',chartKey='';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  $('geometry-count').textContent=tr(`{0} 个建模零件 · {1} 个镜头 · {2} 个传感器`,car.stats.parts.toLocaleString(),car.stats.lenses,SENSORS.length);
  const labelEls=new Map();
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;camera.near=Math.max(.05,camera.position.distanceTo(controls.target)*.012);const h=viewHeight*Math.max(1,1.25/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*camera.position.distanceTo(controls.target))));camera.updateProjectionMatrix();request();}
  const live=()=>playing||(mode==='simulate'&&params.weather!=='sunny'&&params.weather!=='cloudy');
  function frame(now){raf=0;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
    if(!reduced.matches||playing)animTime+=dt*speed;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);}
    draw(false);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.setScissorTest(false);renderer.setViewport(0,0,renderer.domElement.width/renderer.getPixelRatio(),renderer.domElement.height/renderer.getPixelRatio());renderer.render(scene,camera);renderPip();placeLabels();settle--;
    if((playing||cameraTween||settle>0||(live()&&!reduced.matches))&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  // picture-in-picture: what the front roof camera sees, rendered from its real position on the car
  function renderPip(){if($('pip').hidden)return;const v=$('viewport').getBoundingClientRect(),f=$('pip-frame').getBoundingClientRect();if(!f.width)return;
    const ego=car.root.position,c=SENSORS.find(s=>s.id==='cam-roof-f1'),o=toWorld({x:ego.x,z:ego.z,yaw:0},c.pos);pipCam.position.set(o[0]+.1,o[1],o[2]);pipCam.lookAt(o[0]+20,o[1]-1.6,o[2]);pipCam.aspect=f.width/f.height;pipCam.updateProjectionMatrix();
    const x=f.left-v.left,y=v.bottom-f.bottom;renderer.setScissorTest(true);renderer.setScissor(x,y,f.width,f.height);renderer.setViewport(x,y,f.width,f.height);
    const vis=viz.root.visible;viz.root.visible=false;car.root.visible=false;renderer.render(scene,pipCam);viz.root.visible=vis;car.root.visible=true;renderer.setScissorTest(false);}
  function egoNow(pose){if(!pose.scene)return {x:0,z:0,yaw:0,v:0};const plan=mode==='simulate'?scenePlan(params):drive(params).plan;return egoPose(plan,pose.t);}
  function autoFrame(pose){
    const a=Math.max(1.25,camera.aspect||1.6);
    if(mode==='exterior'){const z=pose.zoom;return {target:new T.Vector3(lerp(0,1.2,z),lerp(1.05,1.6,z),0),h:Math.max(lerp(3.4,2.0,z),lerp(5.6,3.2,z)/a)};}
    if(mode==='sensors')return {target:new T.Vector3(0,lerp(1.05,1.35,pose.explode),0),h:Math.max(lerp(3.4,4.4,pose.explode),lerp(5.6,8.2,pose.explode)/a)};
    const e=egoNow(pose);
    if(mode==='perceive')return {target:new T.Vector3(e.x+12,0,e.z+1),h:Math.max(30,46/a)};
    if(mode==='fuse')return {target:new T.Vector3(e.x+12,0,e.z+1.5),h:Math.max(30,44/a)};
    if(mode==='predict')return {target:new T.Vector3(-6,0,2),h:Math.max(44,66/a)};
    return {target:new T.Vector3(-4,0,1),h:Math.max(44,66/a)};
  }
  function applyAuto(force=false){
    const a=autoFrame(sample(mode,p,params)),key=a.target.toArray().map(v=>v.toFixed(1)).join()+a.h.toFixed(1);
    if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const dir=camera.position.clone().sub(controls.target).normalize();controls.target.copy(a.target);camera.position.copy(a.target).addScaledVector(dir,a.h*2.2);viewHeight=a.h;resize();
  }
  function dirFor(v){const scn=!['exterior','sensors'].includes(mode),iso=scn?[-.35,1.8,.62]:[1.1,.55,1.25];return ({iso,front:scn?[-1.6,.6,.05]:[1.8,.3,.05],side:scn?[.05,.9,1.8]:[.05,.4,1.8],top:[.01,1.8,.12],back:scn?[1.6,.6,.2]:[-1.8,.4,-.2]})[v];}
  function aim(v='iso',immediate=false){
    const a=autoFrame(sample(mode,p,params)),end=a.target.clone().add(new T.Vector3(...dirFor(v)).normalize().multiplyScalar(a.h*2.2));
    lastAuto=a.target.toArray().map(x=>x.toFixed(1)).join()+a.h.toFixed(1);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===v));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));last=0;request();}
  function select(key){selected=key;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});request();}

  // environment: studio for the car modes, the street (with time of day and weather) for the others
  function environment(pose){
    const street=pose.scene,Tm=TIMES.find(x=>x.k===(mode==='simulate'?params.time:'noon')),W=WEATHERS.find(x=>x.k===(mode==='simulate'?params.weather:'sunny'));
    city.root.visible=street;studio.visible=!street;
    const sky=street?new T.Color().setHSL(.58,.25,.08+.5*Tm.sun):BG;scene.background.copy(sky);
    hemi.intensity=street?.25+.75*Tm.sun:.8;sun.intensity=street?.25+2.3*Tm.sun*(W.k==='fog'?.45:W.k==='sunny'?1:.65):2.4;scene.environmentIntensity=street?.25+.6*Tm.sun:.85;
    sun.color.setHSL(.09,Tm.sun<.4?.7:.25,.75);
    scene.fog=street&&(W.k==='fog'||W.k==='snow'||W.k==='rain')?new T.Fog(sky.clone().lerp(new T.Color(0x9aa4ad),.15+.5*Tm.sun),W.k==='fog'?6:20,W.k==='fog'?60:130):null;
    precip.visible=street&&(W.k==='rain'||W.k==='snow');precip.material.size=W.k==='snow'?.16:.06;precip.material.color.set(W.k==='snow'?0xffffff:0xa9bccc);
    if(street){sun.position.set(-30,60,25);sun.target.position.set(0,0,0);Object.assign(sun.shadow.camera,{left:-60,right:60,top:60,bottom:-60,near:1,far:200});}
    else{sun.position.set(6,12,8);sun.target.position.set(0,0,0);Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:1,far:40});}
    sun.shadow.camera.updateProjectionMatrix();
    if(precip.visible){const a=precip.geometry.attributes.position,fall=W.k==='snow'?2:14,c=controls.target;for(let i=0;i<NP;i++){let y=wp[i*3+1]-fall*.016;if(y<0)y+=24;wp[i*3+1]=y;}precip.position.set(c.x,0,c.z);a.needsUpdate=true;}
  }
  function draw(full=true){
    const pose=sample(mode,p,params),m=MODES[mode],ego=egoNow(pose);
    pose.markers=xray||mode==='sensors'?(mode==='sensors'?Math.max(.0,pose.explode):1):0;
    environment(pose);
    // the car: on the studio disc, or driving along the plan
    car.root.position.set(ego.x,0,ego.z);car.root.rotation.y=-ego.yaw*DEG;car.update(pose);
    // other road users
    const evIds=new Set(eventAgents(params.event).map(a=>a.id));
    for(const a of agentDefs){const mesh=agentMeshes.get(a.id),on=pose.scene&&(!a.delay||pose.t>=a.delay)&&(AGENTS.includes(a)||evIds.has(a.id));mesh.visible=on;if(!on)continue;
      const q=poseAt(a,pose.t);mesh.position.set(q.x,0,q.z);mesh.rotation.y=-q.yaw*DEG;
      if(a.kind==='ped')mesh.children.forEach(c=>{if(c.userData.leg)c.rotation.z=Math.sin(pose.t*a.speed*4)*.35*c.userData.leg;});}
    // overlays
    viz.root.visible=pose.scene;
    viz.setFov(ego,pose.fov,params.show);
    if(pose.cloud>0){const k=[ego.x.toFixed(1),pose.t.toFixed(2),params.weather,params.event,pose.sweep.toFixed(2)].join();if(k!==scanKey){scanKey=k;scan=lidarScan(ego,pose.t,params,{sweep:pose.sweep});}viz.setCloud(scan,pose.cloud,params.show);}else viz.setCloud({count:0},0,params.show);
    const cov=pose.scene?coverage(ego,pose.t,params):{};
    // fused boxes
    for(const [id,g] of viz.boxes)g.visible=false;
    if(pose.boxes>0)for(const a of allAgents(params)){if(a.delay&&pose.t<a.delay)continue;const c=cov[a.id];const conf=c?c.conf:0;if(mode==='fuse'&&conf<=0)continue;const q=poseAt(a,pose.t),g=viz.boxFor(a.id);g.visible=true;
      g.position.set(q.x,a.size[2]/2,q.z);g.rotation.y=-q.yaw*DEG;g.scale.set(a.size[0]+.25,a.size[2]+.2,a.size[1]+.25);
      const col=mode==='fuse'?(conf>.8?0x9be15d:conf>.5?0xffd166:0xc38bff):0x9be15d;g.userData.e.material.color.set(col);g.userData.fill.material.color.set(col);g.userData.e.material.opacity=pose.boxes;g.userData.fill.material.opacity=.1*pose.boxes;}
    // lines: tracks, futures, plan
    const dr=drive(params),plan=mode==='simulate'?scenePlan(params):dr.plan;
    const lk=[mode,pose.tracks>0,pose.futures>0,pose.plan>0,pose.truth>0,params.event,params.weather,params.samples,params.iters,params.yieldMode,mode==='fuse'?Math.round(pose.t*5):0].join();
    viz.setLines(lk,(rib,addObj)=>{
      if(mode==='fuse'&&pose.tracks>0)for(const a of allAgents(params)){if(a.delay&&pose.t<a.delay)continue;const pts=[];for(let t=Math.max(0,pose.t-1);t<=pose.t+1e-6;t+=.1){const q=poseAt(a,t);pts.push([q.x,q.z]);}rib(pts,.35,0x9be15d,.75,.1);}
      if(mode==='predict'&&pose.futures>0)for(const pr of dr.preds)for(const f of pr.futures){if(f.p<.05)continue;rib(f.path.filter((_,k)=>k%2===0).map(q=>[q[0],q[1]]),.25+f.p*1.6,f.k===pr.truth?0xffd166:0xffb347,.25+f.p*.6,.09);}
      if((mode==='predict'&&pose.plan>0))rib(egoPath(dr.first.seg.x,0,2),CAR.W*.9,COLORS.plan,.45,.07);
      if(mode==='simulate'){const col=(params.yieldMode==='hold'?dr.holdOutcome:dr.outcome).gap<0?COLORS.risk:COLORS.plan;rib(egoPath(plan.x,0,2),CAR.W*.9,col,.35,.07);}
    });
    // ghost cars at each future second of the first plan
    ghosts.forEach((gm,i)=>{const show=mode==='predict'&&pose.plan>0&&pose.truth<.5;gm.material.opacity=show?.16:0;gm.visible=show;if(show){const k=Math.min(dr.first.seg.x.length-1,(i+1)*HZ);gm.position.set(dr.first.seg.x[k],.8,EGO.lane);}});
    // ---- text ----
    const phase=m.phases[pose.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit_='',note='',rows=null,title='',foot='',chart=null;
    if(mode==='exterior'){label=tr('车长 / 轴距');value=`${fmt(PUBLIC.lengthMM/1000,2)} / ${fmt(PUBLIC.wheelbaseMM/1000,1)}`;unit_='m';note=tr('CarNewsChina · 车宽车高为估算');
      if(pose.phase===2){title=tr('第六代 Waymo Driver');rows=[[tr('相机'),tr(`{0} 个 · {1} MP`,C.camera,PUBLIC.camMP)],[tr('激光雷达'),tr(`{0} 个`,C.lidar)],[tr('雷达'),tr(`{0} 个`,C.radar)],[tr('音频接收器'),tr('若干 · 环绕感知罩')],[tr('视距'),tr(`最远 {0} m`,PUBLIC.rangeM)],[tr('清洁'),tr(`加热罩 + {0} 个小雨刮`,PUBLIC.wipers)]];foot=tr('Waymo 官方博客；每个舱里装什么为推测');}
      else if(pose.phase===0){title='Waymo Ojai';rows=[[tr('制造'),tr('Zeekr（原 Zeekr RT）')],[tr('车长 / 轴距'),'4,640 / 3,000 mm'],[tr('轮胎'),`${PUBLIC.tyre} · ⌀ ${fmt(CAR.tyreD*1000,0)} mm`],[tr('动力'),`${PUBLIC.motorKW} kW · ${PUBLIC.batteryKWh} kWh · ${PUBLIC.volts} V`],[tr('乘客'),tr(`最多 {0} 人 · 无 B 柱滑门`,PUBLIC.seats)],[tr('车宽 / 车高'),tr(`约 {0} / {1} m（估）`,fmt(CAR.W,2),fmt(CAR.H,2))]];foot=tr('尺寸与动力出自 CarNewsChina、NHTSA；宽高为本页估算');}}
    if(mode==='sensors'){label=tr('相机 · 激光雷达 · 雷达');value=`${C.camera} · ${C.lidar} · ${C.radar}`;note=tr(`第五代 {0} · {1} · {2}`,g5.cameras,g5.lidars,g5.radars);
      if(pose.phase>=2){title=tr('传感器舱（分配为推测）');const by={};for(const s of SENSORS){(by[s.pod]=by[s.pod]||{camera:0,lidar:0,radar:0})[s.type]++;}rows=Object.entries(by).map(([k,v])=>[car.anchor&&{roof:tr('车顶模组'),'fender-l':tr('左翼子板'),'fender-r':tr('右翼子板'),'mirror-l':tr('左后视镜'),'mirror-r':tr('右后视镜'),bumper:tr('前保险杠'),'rear-l':tr('左后角'),'rear-r':tr('右后角')}[k],[v.camera&&tr(`{0} 相机`,v.camera),v.lidar&&tr(`{0} 激光`,v.lidar),v.radar&&tr(`{0} 雷达`,v.radar)].filter(Boolean).join(' · ')]);foot=tr('总数有依据（Waymo）；按外形推测每个舱的内容');}}
    if(mode==='perceive'){const sc=scan||{count:0},seenBy=Object.values(cov);label=tr('激光雷达点');value=fmt(pose.cloud?sc.count:0,0);unit_=tr('个');note=tr('本页射线计算 · 线数为示意');
      title=tr('这一刻（t = 1 s）');rows=[[tr('相机看到'),tr(`{0} / {1} 个目标`,seenBy.filter(c=>c.camera.length).length,seenBy.length)],[tr('激光雷达看到'),tr(`{0} / {1}`,seenBy.filter(c=>c.lidar.length).length,seenBy.length)],[tr('雷达看到'),tr(`{0} / {1}`,seenBy.filter(c=>c.radar.length).length,seenBy.length)],[tr('行人（卡车后）'),cov.ped?[cov.ped.camera.length&&tr('相机'),cov.ped.lidar.length&&tr('激光'),cov.ped.radar.length&&tr('雷达')].filter(Boolean).join(' + ')||tr('谁也没看到'):'—'],[tr('真实视距'),tr(`最远 {0} m（图中缩小）`,PUBLIC.rangeM)]];foot=tr('视野范围按比例缩小；舱内分配与视场角为推测');chart='cov';}
    if(mode==='fuse'){const ped=cov.ped;label=tr('行人的融合置信度');value=ped?fmt(ped.conf*100,0):'—';unit_='%';note=ped?[ped.camera.length&&tr('相机'),ped.lidar.length&&tr('激光雷达'),ped.radar.length&&tr('雷达')].filter(Boolean).join(' + ')||tr('暂时没看到'):'';
      title=pose.slow>.5?tr('慢思考 · 驾驶 VLM'):tr('快思考 · 传感器融合编码器');rows=pose.slow>.5?[[tr('看到'),tr('停着的箱式货车挡住人行道')],[tr('想到'),tr('车后可能有人要过马路')],[tr('建议'),tr('经过货车前先减速')],[tr('底座'),tr('Gemini，用 Waymo 驾驶数据微调')]]:Object.entries(cov).map(([id,c])=>[allAgents(params).find(a=>a.id===id).title,`${fmt(c.conf*100,0)}% · ${fmt(c.dist,0)} m`]);
      foot=pose.slow>.5?tr('VLM 的推理内容为本页示意；架构出自 Waymo 博客'):tr('1 − Π(1 − c) 为本页的示意融合公式');chart='cov';}
    if(mode==='predict'){const car_b=dr.preds.find(q=>q.id==='car-b');label=tr('对向车左转');value=fmt(car_b.futures.find(f=>f.k==='left').p*100,0);unit_='%';note=tr('1 秒历史 → 8 秒未来 · WOMD 格式');
      title=tr(`CEM · {0} 条 × {1} 轮`,params.samples,params.iters);rows=[...dr.preds.map(q=>[q.title,q.futures.filter(f=>f.p>.05).map(f=>`${f.title} ${fmt(f.p*100,0)}%`).join(' / ')]),[tr('选中方案'),tr(`最低 {0} km/h`,fmt(Math.min(...dr.first.seg.v)*3.6,0))],[tr('真实最近距离'),dr.outcome.gap<0?tr('碰撞'):`${fmt(dr.outcome.gap,1)} m`]];
      foot=tr(`V-JEPA 2-AC 用 {0} 条 × {1} 轮、每步约 {2} 秒；概率为本页打分`,PLAN.paper.samples,PLAN.paper.iters,PLAN.paper.secPerAction);chart='st';}
    if(mode==='simulate'){const out=params.yieldMode==='hold'?dr.holdOutcome:dr.outcome,Tm=TIMES.find(x=>x.k===params.time),W=WEATHERS.find(x=>x.k===params.weather);
      label=tr('与他人最近');value=out.gap<0?tr('碰撞'):fmt(out.gap,1);unit_=out.gap<0?'':'m';note=out.who?tr(`和{0} · 第 {1} 秒`,allAgents(params).find(a=>a.id===out.who)?.title,fmt(out.at,1)):'';
      title=tr('Waymo 世界模型的三种控制');rows=[[tr('语言 · 时间'),Tm.title],[tr('语言 · 天气'),tr(`{0}（相机 {1}%、激光 {2}%）`,W.title,fmt(W.camera*Tm.cam*100,0),fmt(W.lidar*100,0))],[tr('布局'),EVENTS.find(e=>e.k===params.event).title],[tr('动作'),params.yieldMode==='hold'?tr('不减速（反事实）'):params.yieldMode==='tuned'?tr(`改进后 · 进场 {0} km/h`,fmt(dr.plan.v[0]*3.6,0)):tr(`按规划 · 最低 {0} km/h`,fmt(dr.minV*3.6,0))],[tr('结果'),out.gap<0?tr('撞上 → 交给 Critic'):tr(`安全 · 最近 {0} m`,fmt(out.gap,1))]];
      foot=tr('控制方式有依据（Waymo 2026-02）；画面不是 Genie 生成的，是本页场景重算');}
    $('readout').hidden=!rows;if(rows){const key=title+rows.join();if(key!==readoutKey){readoutKey=key;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit_}</small>`;$('state-note').textContent=note;
    $('chart').hidden=!chart;if(chart){const ck=chart+JSON.stringify(params)+(chart==='cov'?JSON.stringify(cov):'');if(ck!==chartKey){chartKey=ck;$('chart').innerHTML=chart==='st'?stChart(dr.first,pose.truth>.5?dr.plan:null):covChart(cov);}}
    $('params').hidden=!['perceive','predict','simulate'].includes(mode);$('sensor-seg').hidden=mode!=='perceive';for(const id of ['samples-wrap','iters-wrap'])$(id).hidden=mode!=='predict';for(const id of ['time-seg','weather-seg','event-seg','yield-seg'])$(id).hidden=mode!=='simulate';
    $('pip').hidden=!(mode==='perceive'||mode==='simulate');if(!$('pip').hidden)$('pip-cap').textContent=mode==='simulate'?tr('世界模型会同时生成这样的相机画面和激光雷达点云'):tr('从车顶前相机的位置实时渲染');
    const titles={exterior:m.phases,sensors:m.phases,perceive:m.phases,fuse:m.phases,predict:m.phases,simulate:m.phases};
    $('scene-title').textContent=titles[mode][pose.phase];
    if(full){applyAuto();request();}else applyAuto();
  }
  const W3=(x,y,z=0)=>new T.Vector3(x,y,z);
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],pose=sample(mode,p,params),narrow=box.width<700,ego=car.root.position;
    const podName={roof:tr('车顶模组 · 主激光雷达'),'fender-l':tr('翼子板舱'),'fender-r':tr('翼子板舱'),'mirror-l':tr('后视镜舱'),'mirror-r':tr('后视镜舱'),bumper:tr('前保险杠激光雷达'),'rear-l':tr('后角舱'),'rear-r':tr('后角舱')};
    if((mode==='exterior'&&pose.labels>.02)||(mode==='sensors'&&pose.labels>.02)){const e=mode==='sensors'?pose.explode:0;car.root.userData.explode=e;
      for(const k of Object.keys(podName)){if(narrow&&k.endsWith('-l'))continue;const a=car.anchor(k);want.push({id:'pod'+k,text:podName[k],pos:a.add(ego),op:pose.labels,kind:(SYSTEMS[selected]&&k.startsWith(selected))?'sel':''});}}
    if(pose.scene){const sel=new Set(mode==='perceive'?['ped','car-b']:mode==='simulate'?[...eventAgents(params.event).map(a=>a.id),'car-b']:['car-b','ped','car-c','bike']);
      for(const a of allAgents(params)){if((a.delay&&pose.t<a.delay)||!sel.has(a.id))continue;if(narrow&&!['car-b','ped'].includes(a.id)&&mode!=='simulate')continue;const q=poseAt(a,pose.t);
        let text=a.title;if(mode==='predict'&&pose.futures>.5){const pr=drive(params).preds.find(x=>x.id===a.id);if(pr)text+=' · '+pr.futures.filter(f=>f.p>.05).map(f=>`${f.title} ${fmt(f.p*100,0)}%`).join(' / ');}
        want.push({id:'ag'+a.id,text,pos:W3(q.x,a.size[2]+.6,q.z),kind:a.id==='ped'&&mode!=='predict'?'sel':''});}
      want.push({id:'ego',text:'Waymo Ojai',pos:W3(ego.x,2.9,ego.z),kind:'sel'});}
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      if(el.textContent!==w.text)el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?(w.op??1):0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={exterior:tr('车身按实拍还原 · 车宽车高为估算'),sensors:tr('总数有依据 · 每个舱的内容为推测'),perceive:tr('点云为本页实时射线计算 · 视野按比例缩小'),fuse:tr('融合架构有依据 · 置信度为示意公式'),predict:tr('WOMD 格式 · 概率与代价为本页模型'),simulate:tr('三种控制有依据 · 场景为本页重算，不是 Genie 生成')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-kicker').textContent=MODES[key].en+' / WAYMO OJAI';document.querySelector('.stage-wrap').dataset.mode=key;$('scene-note').textContent=notes[key];viz.clearLines();chartKey='';
    select(selected);draw();aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='sensors')switchMode('sensors',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  function setParams(next){Object.assign(params,next);if(next.show)params.show={...params.show,...next.show};
    document.querySelectorAll('[data-sensor]').forEach(b=>{const on=params.show[b.dataset.sensor];b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
    for(const [attr,key] of [['time','time'],['weather','weather'],['event','event'],['yield','yieldMode']])document.querySelectorAll(`[data-${attr}]`).forEach(b=>{const on=b.dataset[attr]===params[key];b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
    $('samples').value=SAMPLES.indexOf(params.samples);$('samples-value').textContent=params.samples;$('iters').value=params.iters;$('iters-value').textContent=params.iters;draw();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>select(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  document.querySelectorAll('[data-sensor]').forEach(b=>b.onclick=()=>setParams({show:{[b.dataset.sensor]:!params.show[b.dataset.sensor]}}));
  document.querySelectorAll('[data-time]').forEach(b=>b.onclick=()=>setParams({time:b.dataset.time}));document.querySelectorAll('[data-weather]').forEach(b=>b.onclick=()=>setParams({weather:b.dataset.weather}));
  document.querySelectorAll('[data-event]').forEach(b=>b.onclick=()=>setParams({event:b.dataset.event}));document.querySelectorAll('[data-yield]').forEach(b=>b.onclick=()=>setParams({yieldMode:b.dataset.yield}));
  $('samples').oninput=e=>setParams({samples:SAMPLES[+e.target.value]});$('iters').oninput=e=>setParams({iters:+e.target.value});
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('xray').onchange=e=>{xray=e.target.checked;draw();};let dark=false;$('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',()=>{const n=Math.max(.05,camera.position.distanceTo(controls.target)*.012);if(Math.abs(n-camera.near)>n*.2){camera.near=n;camera.updateProjectionMatrix();}request();});controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=new T.Raycaster(),ndc=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect();return new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1);};
  const hits=(cx,cy)=>{ray.setFromCamera(ndc(cx,cy),camera);return ray.intersectObjects(car.pickable.filter(vis),false);};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;const hit=hits(e.clientX,e.clientY)[0];if(hit?.object.userData.system)select(hit.object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const pose=sample(mode,p,params),dr=drive(params);return {mode,progress:p,playing,selected,params:JSON.parse(JSON.stringify(params)),pose,ego:car.root.position.toArray(),camera:camera.position.toArray(),target:controls.target.toArray(),
    stats:car.stats,cloud:viz.cloud.geometry.drawRange.count,outcome:dr.outcome,hold:dr.holdOutcome,render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,
    labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent),agents:[...agentMeshes].filter(([,m])=>m.visible).map(([k])=>k)};}
  window.worldModel={set:(m,t)=>switchMode(m,t),state,_debug:{viz,scene,camera},view:v=>aim(v,true),select,focus,params:setParams,
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p;
      mode='perceive';p=.95;draw();labelEls.forEach(e=>e.style.opacity=0);$('pip').hidden=true;
      camera.position.set(-45,5.8,-4.4);camera.lookAt(-23.5,1.1,2.6);camera.aspect=3840/1800;camera.fov=28;camera.near=.2;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  setParams({});switchMode('exterior',.05);select('roof');resize();request();
}
