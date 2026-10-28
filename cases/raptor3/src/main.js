import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createEngine,sharedMaterials,setSection,innerVar} from './model.js';
import {createFlows} from './flow.js';
import {createPlume,createChamberGlow} from './plume.js';
import {createStand,createCompare} from './site.js';
import {PUBLIC,SYSTEMS,MODES,CYCLE,FIRE,NOZZLES,GEOM,THROAT,GAS,CSTAR,PRESSURES,GENERATIONS,DEFAULT_PARAMS,BOOSTER,G0,PA0,sample,clamp,lerp,smooth,engineState,atmosphere,fireState,nozzleState,altitudeAt,cycleFlows,twr,clusterThrust,separationRatio,exitMach} from './data.js';
const $=id=>document.getElementById(id);
const paText=pa=>pa<=0?tr('0（真空）'):pa<1000?`${fmt(pa,pa<10?2:0)} Pa`:`${fmt(pa/1000,1)} kPa`;
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static readouts and comparisons come from the same pure model as the 3D scene.
const sl=engineState(1),slVac=engineState(1,0,'sl'),vac=engineState(1,0,'vac'),vacSL=engineState(1,PA0,'vac'),r3=GENERATIONS[2];
$('f-thrust').innerHTML=`${fmt(PUBLIC.thrustSL,0)} <small>tf</small>`;$('f-mass').innerHTML=`${fmt(PUBLIC.massKg,0)} <small>kg</small>`;$('f-twr').innerHTML=`${fmt(twr(r3),0)} <small>: 1</small>`;
$('p-flow').textContent=`${fmt(sl.mdot,0)} kg/s`;$('p-lox').textContent=`${fmt(sl.lox,0)} kg`;$('p-ch4').textContent=`${fmt(sl.ch4,0)} kg`;
$('p-throat').textContent=`${fmt(THROAT.D*100,1)} cm`;$('p-exit').textContent=`${fmt(NOZZLES.sl.exitD,2)} m`;$('p-ve').textContent=`${fmt(sl.isp*G0,0)} m/s`;
$('p-isp-sl').textContent=`${fmt(sl.isp,0)} s`;$('p-isp-vac').textContent=`${fmt(slVac.isp,0)} s`;$('p-rvac').textContent=`${fmt(vac.isp,0)} s`;$('p-rvac-tf').textContent=`${fmt(vac.tf,0)} tf`;
$('p-saved').textContent=`${fmt(PUBLIC.r1.withVehicle-PUBLIC.massWithVehicleSide,0)} kg`;$('p-twr').textContent=`${fmt(twr(GENERATIONS[0]),0)} → ${fmt(twr(r3),0)}`;
const maxP=Math.max(...PRESSURES.map(b=>b.bar));
$('bars').innerHTML=PRESSURES.map(b=>`<div class="bar ${b.hero?'hero':''}"><div class="bar-label"><strong>${b.title}</strong><span>${b.note}</span></div><div class="bar-track"><i style="width:${b.bar/maxP*100}%"></i></div><div class="bar-value">${fmt(b.bar,0)} <small>bar</small></div></div>`).join('');
const maxW=Math.max(...GENERATIONS.map(g=>g.withVehicle));
$('gen-bars').innerHTML=GENERATIONS.map(g=>tr(`<div class="bar {0}"><div class="bar-label"><strong>{1}</strong><span>{2} tf · 推重比 {3}</span></div><div class="bar-track split"><i style="width:{4}%"></i><b style="width:{5}%"></b></div><div class="bar-value">{6} <small>kg</small><em>发动机 {7} + 箭体侧 {8}</em></div></div>`, g.key==='r3'?'hero':'', g.title, g.thrust, fmt(twr(g),0), g.mass/maxW*100, (g.withVehicle-g.mass)/maxW*100, fmt(g.withVehicle,0), fmt(g.mass,0), fmt(g.withVehicle-g.mass,0))).join('');

// Charts: thrust over the start-up timeline, and Isp against altitude for both nozzles.
function fireChart(){
  const w=320,h=128,t0=FIRE.t0,t1=FIRE.t1,px=t=>10+(t-t0)/(t1-t0)*(w-20),py=v=>h-18-v*(h-36);
  const line=Array.from({length:241},(_,i)=>{const t=t0+(t1-t0)*i/240,f=fireState(t);return `${i?'L':'M'}${px(t).toFixed(1)},${py(f.engine.tf/PUBLIC.thrustSL).toFixed(1)}`;}).join('');
  const spin=Array.from({length:241},(_,i)=>{const t=t0+(t1-t0)*i/240,f=fireState(t);return `${i?'L':'M'}${px(t).toFixed(1)},${py(f.spin).toFixed(1)}`;}).join('');
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">推力与涡轮泵转速 · 点火时序（时间为示意）</text><line x1="{2}" x2="{3}" y1="16" y2="{4}" class="zero"/><path d="{5}" class="net"/><path d="{6}" class="bat"/>
  {7}<line id="chart-cursor" x1="0" x2="0" y1="16" y2="{8}" class="cursor"/>
  <text x="{9}" y="24" class="lg l3" text-anchor="end">— 推力</text><text x="{10}" y="35" class="lg l2" text-anchor="end">— 涡轮转速（相对）</text></svg>`, w, h, px(0), px(0), h-16, spin, line, [-6,-3,0,3,6,9].map(t=>`<text x="${px(t)}" y="${h-4}" class="ax">T${t>=0?'+':''}${t}s</text>`).join(''), h-14, w-10, w-10);
}
function nozzleChart(throttle){
  const w=320,h=128,px=a=>10+a/100*(w-20),py=v=>h-18-(v-280)/(380-280)*(h-36);
  const curve=nz=>Array.from({length:121},(_,i)=>{const a=i/120*100,e=engineState(throttle,atmosphere(a*1000),nz);return `${i?'L':'M'}${px(a).toFixed(1)},${py(clamp(e.isp,280,380)).toFixed(1)}`;}).join('');
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">比冲随高度（本页理想喷管模型）</text><path d="{2}" class="bat"/><path d="{3}" class="net"/>
  {4}{5}<line id="chart-cursor" x1="0" x2="0" y1="16" y2="{6}" class="cursor"/>
  <text x="{7}" y="{8}" class="lg l3" text-anchor="end">— 海平面型</text><text x="{9}" y="{10}" class="lg l2" text-anchor="end">— 真空型（低空段气流分离）</text></svg>`, w, h, curve('sl'), curve('vac'), [0,25,50,75,100].map(a=>`<text x="${px(a)}" y="${h-4}" class="ax">${a} km</text>`).join(''), [300,350].map(v=>`<text x="${w-8}" y="${py(v)+3}" class="ax" text-anchor="end">${v} s</text>`).join(''), h-14, w-10, h-40, w-10, h-29);
}

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#section,.params button,.params input').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.9;renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();scene.background=new T.Color(0x171c1f);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.85;env.dispose();pmrem.dispose();
  const camera=new T.PerspectiveCamera(32,1,.05,4000);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.6;controls.maxDistance=400;
  const hemi=new T.HemisphereLight(0xe6edf2,0x3a3430,.8);scene.add(hemi);
  const sun=new T.DirectionalLight(0xfff1de,2.4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03;scene.add(sun);scene.add(sun.target);
  const rim=new T.DirectionalLight(0x9cc4ff,1.2);rim.position.set(-8,5,-9);scene.add(rim);
  const fill=new T.DirectionalLight(0xffe9cf,.7);fill.position.set(4,1,9);scene.add(fill);
  const under=new T.DirectionalLight(0xc9d6ff,.5);under.position.set(1,-8,3);scene.add(under);
  const igniteLight=new T.PointLight(0xffa850,0,3,2);scene.add(igniteLight);

  const M=sharedMaterials();
  const eng=createEngine();scene.add(eng.root);
  const flows=createFlows();eng.engine.add(flows.group);
  const plume=createPlume();eng.engine.add(plume.mesh);
  const glowSL=createChamberGlow(),glowVac=createChamberGlow(y=>innerVar(y,NOZZLES.vac.exitD/2,-1.5),-1.5);eng.engine.add(glowSL.mesh,glowVac.mesh);
  const floor=new T.Mesh(new T.CircleGeometry(30,64),new T.ShadowMaterial({opacity:.35}));floor.rotation.x=-Math.PI/2;floor.position.y=-.7;floor.receiveShadow=true;scene.add(floor);
  const grid=new T.GridHelper(40,40,0x3b4648,0x262e31);grid.position.y=-.699;scene.add(grid);
  const stand=createStand(M);scene.add(stand.root);
  const cmp=createCompare();scene.add(cmp.root);
  // frost and nitrogen purge puffs during the start-up (visual only)
  const dot=new T.CanvasTexture((()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return c;})());
  const puffN=260,puffPts=new Float32Array(puffN*3),seeds=Array.from({length:puffN},()=>[Math.random(),Math.random(),Math.random()]);
  const puff=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(puffPts,3)),new T.PointsMaterial({color:0xdfe6ee,map:dot,size:.35,transparent:true,opacity:0,depthWrite:false}));puff.frustumCulled=false;eng.engine.add(puff);

  let mode='exterior',p=0,playing=false,section=false,selected='otp',speed=1,raf=0,last=0,settle=0,visible=!document.hidden,inView=true,viewHeight=4,cameraTween=null,dark=false,lastAuto=null,animTime=0,view='iso';
  const params={...DEFAULT_PARAMS};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  $('geometry-count').textContent=tr(`{0} 个建模零件 · {1} 个喷嘴 · 2 根涡轮轴`, eng.stats.parts.toLocaleString(), eng.stats.elements);
  const labelEls=new Map();
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const h=viewHeight*Math.max(1,1.25/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*camera.position.distanceTo(controls.target))));camera.updateProjectionMatrix();request();}
  const live=()=>playing||mode==='cycle'||(mode==='fire'&&sample('fire',p).throttle>0)||(mode==='nozzle');
  function frame(now){raf=0;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
    if(!reduced.matches||playing)animTime+=dt*speed;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);}
    draw(false);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||(live()&&!reduced.matches))&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const cut=()=>section||mode==='cycle';
  const isEngine=()=>mode!=='compare';
  function autoFrame(pose){
    const a=Math.max(1.25,camera.aspect||1.6);
    if(mode==='exterior')return {target:new T.Vector3(0,1.62,0),h:Math.max(4.1,7/a)};
    if(mode==='explode')return {target:new T.Vector3(.2,lerp(1.62,1.85,pose.explode),.1),h:Math.max(lerp(4.1,5.3,pose.explode),lerp(7,9,pose.explode)/a)};
    if(mode==='cycle')return {target:new T.Vector3(.1,1.68,0),h:Math.max(3.7,6.4/a)};
    if(mode==='fire'){const k=smooth(-1,.5,pose.fire.t);return {target:new T.Vector3(0,lerp(1.6,-1.0,k),0),h:Math.max(lerp(4.4,8.6,k),lerp(7,13,k)/a)};}
    if(mode==='nozzle'){const v=params.nozzle==='vac',under=Math.log(Math.max(1,Math.min(200,pose.nozzle.ratio)));return {target:new T.Vector3(0,v?-.9:-.6,0),h:(v?9:8)+under*.9};}
    const s=pose.show;if(s[3]>=.5)return {target:new T.Vector3(14,1.5,0),h:13};if(s[2]>=.5)return {target:new T.Vector3(0,2,0),h:13};
    return {target:new T.Vector3(.25,1.45,0),h:Math.max(4.6,9/a)};
  }
  function applyAuto(force=false){
    if(lastAuto==='manual'&&!force)return;
    const a=autoFrame(sample(mode,p,params)),key=a.target.toArray().map(v=>v.toFixed(2)).join()+a.h.toFixed(2);
    if(!force&&key===lastAuto)return;const prev=lastAuto;lastAuto=key;if(cameraTween)return;
    const dir=camera.position.clone().sub(controls.target).normalize();
    // compare: jumping between lineup and the clusters re-aims from below
    if(mode==='compare'&&prev&&Math.abs(a.h-viewHeight)>3){aim(a.h>10?'bottom':'iso',reduced.matches);return;}
    controls.target.copy(a.target);camera.position.copy(a.target).addScaledVector(dir,a.h*2.2);viewHeight=a.h;resize();
  }
  function dirFor(v){
    if(mode==='compare'&&autoFrame(sample(mode,p,params)).h>10&&v==='iso')v='bottom';
    return ({iso:mode==='cycle'?[.25,.18,1.8]:mode==='fire'?[.5,.22,1.7]:mode==='compare'?[.4,.3,1.8]:[1.05,.38,1.55],front:[0,.08,1.8],side:[1.8,.08,.05],top:[.02,1.8,.35],bottom:[.35,-1.7,.75]})[v];
  }
  function aim(v='iso',immediate=false){
    view=v;const a=autoFrame(sample(mode,p,params)),end=a.target.clone().add(new T.Vector3(...dirFor(v)).normalize().multiplyScalar(a.h*2.2));
    lastAuto=a.target.toArray().map(x=>x.toFixed(2)).join()+a.h.toFixed(2);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===v));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));last=0;request();}
  function select(key){selected=key;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});eng.select(mode==='exterior'||mode==='explode'?key:null);request();}
  const sky=new T.Color();
  let readoutKey='';
  function draw(full=true){
    const pose=sample(mode,p,params),m=MODES[mode],engineMode=isEngine();
    setSection(cut()&&engineMode);
    const fire=pose.fire,nz=pose.nozzle;
    // scene composition per mode
    floor.visible=grid.visible=mode==='exterior'||mode==='explode'||mode==='cycle';
    stand.root.visible=mode==='fire';cmp.root.visible=mode==='compare';
    eng.root.visible=mode!=='compare'||pose.show[2]<.5;eng.mount.visible=mode!=='compare'&&mode!=='explode';
    eng.root.position.set(mode==='compare'?cmp.xs[2]:0,0,0);
    eng.update(pose,{time:animTime,nozzle:mode==='nozzle'?params.nozzle:'sl',actuators:mode!=='compare'});
    if(mode==='compare')cmp.update(pose);
    flows.update(mode==='cycle'?pose.reveal:null,animTime,1);
    // plume and chamber glow
    let power=0,ratio=1,separated=false,radius=GEOM.re,exitY=0;
    if(mode==='fire'){power=fire.throttle;const e=fire.engine;ratio=e.ratio||1;}
    if(mode==='nozzle'){power=params.throttle;ratio=nz.ratio;separated=nz.separated;if(params.nozzle==='vac'){radius=NOZZLES.vac.exitD/2;exitY=-1.5;}}
    if(mode==='cycle'){power=0;}
    plume.update({power,ratio,separated,radius,exitY,time:animTime});
    const glow=mode==='cycle'?pose.reveal[4]*.35:power*.7;glowSL.update(params.nozzle==='vac'&&mode==='nozzle'?0:glow);glowVac.update(params.nozzle==='vac'&&mode==='nozzle'?glow:0);
    puff.visible=mode==='fire'&&(fire.purge>0||fire.chill>0);
    if(puff.visible){puff.material.opacity=Math.max(fire.purge*.5,fire.chill*.35);for(let i=0;i<puffN;i++){const [a,b,c]=seeds[i],k=(a+animTime*.35)%1,ang=b*Math.PI*2,r=.3+k*1.6*(fire.purge?1:.6);puffPts.set([Math.cos(ang)*r*(.5+c),-.1-k*2.2+(fire.purge?0:1.2*c),Math.sin(ang)*r*(.5+c)],i*3);}puff.geometry.attributes.position.needsUpdate=true;}
    igniteLight.intensity=mode==='fire'?fire.igniter*6:0;igniteLight.position.set(.5,1.95,.3);
    // lighting and background
    if(mode==='nozzle'){const k=clamp(nz.alt/60000);sky.setRGB(lerp(.36,.012,k),lerp(.52,.016,k),lerp(.74,.04,k),T.SRGBColorSpace);scene.background=sky;scene.environmentIntensity=lerp(.85,.5,k);hemi.intensity=lerp(.9,.25,k);}
    else{scene.background=new T.Color(mode==='fire'?0x22282c:mode==='compare'&&pose.show[2]>=.5?0x1b2124:0x171c1f);scene.environmentIntensity=.85;hemi.intensity=.8;}
    if(mode==='fire'){sun.position.set(14,18,10);sun.target.position.set(0,-2,0);Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:60});}
    else if(mode==='compare'&&pose.show[2]>=.5){sun.position.set(pose.show[3]>=.5?24:10,-6,14);sun.target.position.set(pose.show[3]>=.5?14:0,2,0);Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:60});}
    else{sun.position.set(6,9,7);sun.target.position.set(mode==='compare'?0:0,1.2,0);Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:1,far:30});}
    sun.shadow.camera.updateProjectionMatrix();
    // text
    const phase=m.phases[pose.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit_='',note='',rows=null,title='',foot='',chart=null;
    if(mode==='exterior'){label=tr('海平面推力');value=fmt(PUBLIC.thrustSL,0);unit_='tf';note=tr(`真空推力（真空型）{0} tf · SpaceX 2026`, PUBLIC.thrustVac);}
    if(mode==='explode'){label=tr('拆解进度');value=Math.round(pose.explode*100);unit_='%';note=tr('8 个系统 · 点击部件查看说明');}
    if(mode==='cycle'){const f=pose.flows;label=tr('每秒吞下的推进剂');value=fmt(f.main,0);unit_='kg/s';note=tr(`液氧 {0} + 甲烷 {1} · 混合比 {2}`, fmt(f.lox,0), fmt(f.ch4,0), PUBLIC.ofRatio);
      title=tr('全流量循环 · 100% 推力');rows=[[tr('富氧预燃室'),`${fmt(f.oxPb.total,0)} kg/s · O/F ${fmt(f.oxPb.of,0)}`],[tr('富燃预燃室'),`${fmt(f.fuelPb.total,0)} kg/s · O/F ${fmt(f.fuelPb.of,2)}`],[tr('液氧泵出口'),tr(`约 {0} bar`, CYCLE[1].bar)],[tr('甲烷泵出口'),tr(`约 {0} bar`, CYCLE[5].bar)],[tr('两台涡轮功率'),tr(`约 {0} + {1} MW`, f.pumpMW.lox, f.pumpMW.ch4)],[tr('主燃烧室'),tr(`{0} bar（模型取值）`, GAS.pcBar)]];
      foot=tr('流量与混合比来自本页模型；泵压与功率为 NSF 论坛对 Raptor 2 的估算');}
    if(mode==='fire'){const e=fire.engine;label=tr('推力');value=fmt(e.tf,0);unit_='tf';note=`${fire.t<0?'T−':'T+'}${fmt(Math.abs(fire.t),1)} s · ${fire.label}`;
      title=tr(`点火时序 · {0}{1} s`, fire.t<0?'T−':'T+', fmt(Math.abs(fire.t),1));rows=[[tr('节流'),`${Math.round(fire.throttle*100)}%`],[tr('室压'),`${fmt(e.pc/1e5,0)} bar`],[tr('质量流量'),`${fmt(e.mdot,0)} kg/s`],[tr('涡轮转速（相对）'),`${Math.round(fire.spin*100)}%`],[tr('万向节'),`${fmt(fire.gimbal*15,1)}°`]];
      foot=tr('推力、室压、流量来自本页喷管模型；时间节点与摆角为示意');chart='fire';}
    if(mode==='nozzle'){const st={over:tr('过膨胀：被外界空气压瘪'),under:tr('欠膨胀：出口后继续张开'),ideal:tr('接近理想膨胀'),vacuum:tr('真空：尾焰尽情张开'),separated:tr('⚠ 气流从喷管壁脱离')}[nz.regime];
      label=tr('比冲');value=fmt(nz.isp,0);unit_='s';note=tr(`{0} · 节流 {1}%`, NOZZLES[params.nozzle].title, Math.round(params.throttle*100));
      title=`${NOZZLES[params.nozzle].title} · ${fmt(nz.alt/1000,1)} km`;rows=[[tr('外界气压 pa'),paText(nz.pa)],[tr('出口压力 pe'),`${fmt(nz.pe/1000,1)} kPa`],[tr('推力'),`${fmt(nz.tf,1)} tf`],[tr('推力系数 CF'),fmt(nz.cf,3)],[tr('面积比'),`${fmt(NOZZLES[params.nozzle].eps,1)} : 1`],[tr('流动'),st]];
      foot=nz.separated?tr(`pe 低于 {0} × pa（Schmucker 经验判据），这时推力读数已不可信`, fmt(nz.sepRatio,2)):tr('理想喷管、比热比 1.2 的冻结流模型；真实真空比冲更高');chart='nozzle';}
    if(mode==='compare'){const s=pose.show;
      if(s[2]<.5){label=tr('发动机质量');value=`${fmt(PUBLIC.r1.mass,0)} → ${fmt(PUBLIC.massKg,0)}`;unit_='kg';note=tr(`推力 {0} → {1} tf`, PUBLIC.r1.thrust, PUBLIC.thrustSL);title=tr('三代 · SpaceX 公布');rows=GENERATIONS.map(g=>[g.title,`${g.thrust} tf · ${fmt(g.mass,0)} kg`]).concat([[tr('含箭体侧部件'),`${fmt(PUBLIC.r1.withVehicle,0)} → ${fmt(PUBLIC.massWithVehicleSide,0)} kg`]]);foot=tr('Raptor 3 推力为 2026 年飞行额定值；2024 年公布值 280 tf');}
      else if(s[3]<.5){label=tr('超重型助推器');value=fmt(clusterThrust(),0);unit_='tf';note=`${PUBLIC.booster} × ${PUBLIC.thrustSL} tf`;title=tr('超重型 · 33 台');rows=[[tr('中心 + 内圈'),tr(`{0} + {1} 台 · 可摆动`, BOOSTER.rings[0].n, BOOSTER.rings[1].n)],[tr('外圈'),tr(`{0} 台 · 固定`, BOOSTER.rings[2].n)],[tr('总推力'),tr(`约 {0} MN`, fmt(clusterThrust()*G0/1000,0))],[tr('相当于'),tr(`约 {0} 台 Raptor 1 的推力`, fmt(clusterThrust()/PUBLIC.r1.thrust,1))]];foot=tr('环的半径为示意；台数与可摆动分布来自公开资料');}
      else{const tot=PUBLIC.shipSL*PUBLIC.thrustSL+PUBLIC.shipVac*PUBLIC.thrustVac;label=tr('星舰上面级');value=fmt(tot,0);unit_='tf';note=tr('3 台海平面型 + 3 台真空型（真空推力）');title=tr('星舰 · 6 台');rows=[[tr('海平面型'),`3 × ${PUBLIC.thrustSL} tf`],[tr('真空型 RVac'),tr(`3 × {0} tf（真空）`, PUBLIC.thrustVac)],[tr('RVac 出口直径'),tr(`约 {0} m（推算）`, fmt(NOZZLES.vac.exitD,1))]];foot=tr('上面级数值为海平面型 + 真空型相加，仅作量级参考');}}
    $('readout').hidden=!rows;if(rows){const key=title+rows.join();if(key!==readoutKey){readoutKey=key;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit_}</small>`;$('state-note').textContent=note;
    $('chart').hidden=!chart;
    if(chart&&$('chart').dataset.kind!==chart+params.throttle){$('chart').dataset.kind=chart+params.throttle;$('chart').innerHTML=chart==='fire'?fireChart():nozzleChart(params.throttle);}
    if(chart){const x=chart==='fire'?10+(fire.t-FIRE.t0)/(FIRE.t1-FIRE.t0)*300:10+nz.alt/100000*300;$('chart-cursor').setAttribute('x1',x);$('chart-cursor').setAttribute('x2',x);}
    $('params').hidden=mode!=='nozzle';
    const titles={exterior:[tr('一具几乎没有外露管线的发动机。'),tr('整台发动机绕顶部万向节摆动'),tr('回到中位')],explode:[tr('一具几乎没有外露管线的发动机。'),tr('万向节、涡轮泵、预燃室向上分开'),tr('燃烧室与喷管向下分开'),tr('八个系统各管一件事')],cycle:m.phases,fire:m.phases,nozzle:[tr('海平面：外界空气把尾焰压细'),tr('对流层：气压很快下降'),tr('平流层：出口压力已高于外界'),tr('高空：尾焰越张越开'),tr('真空：没有空气，尾焰尽情张开')],compare:[tr('三代并排：越来越“光溜”'),tr('同一比例：推力更大，质量更小'),tr('超重型助推器底部：33 台'),tr('星舰上面级：3 + 3 台')]};
    $('scene-title').textContent=(mode==='nozzle'&&nz.separated)?tr('真空喷管在海平面：气流从壁上剥离'):titles[mode][pose.phase];
    if(full){applyAuto();request();}else applyAuto();
  }
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],pose=sample(mode,p,params),W=pt=>eng.world(pt);
    if(mode==='explode'&&pose.labels>.02)for(const k of Object.keys(SYSTEMS))want.push({id:k,text:SYSTEMS[k].title,pos:eng.anchor(k),op:pose.labels,kind:k===selected?'sel':''});
    if(mode==='cycle'){const r=pose.reveal,ve=engineState(1).isp*G0,lab=[[0,'loxIn',tr('液氧 4 bar 进入'),[0,3.18,0]],[0,'otpOut',tr('液氧泵 → 约 700 bar'),[-.24,2.66,0]],[0,'ch4In',tr('甲烷入口'),[.6,2.78,.05]],[1,'ftpOut',tr('甲烷泵 → 约 890 bar，绕到喉部'),[.72,2.36,.2]],[1,'regen',tr('甲烷在夹层里冷却喷管'),[-.55,.9,0]],[2,'oxPb',tr('富氧预燃室 · 约 760 K'),[-.3,2.5,0]],[2,'fuelPb',tr('富燃预燃室 · 约 860 K'),[.66,1.82,.05]],[3,'oxGas',tr('富氧燃气推动液氧涡轮'),[-.32,2.3,0]],[3,'fuelGas',tr('富燃燃气推动甲烷涡轮'),[.66,2.3,.05]],[4,'main',tr('两股燃气相遇 · 约 3,600 K'),[-.3,1.98,0]],[5,'exit',tr(`喷出速度约 {0} m/s`, fmt(ve,0)),[.55,.15,0]]];
      const narrow=box.width<700;for(const [ph,id,text,pt] of lab)if(r[ph]>.4&&(!narrow||ph===pose.phase))want.push({id,text,pos:W(pt),op:Math.min(1,(r[ph]-.4)*2.5),kind:ph===pose.phase?'sel':''});}
    if(mode==='fire'){const f=pose.fire;if(f.igniter)want.push({id:'ig1',text:tr('火炬点火器'),pos:W([.64,1.95,.05]),op:1,kind:'sel'},{id:'ig2',text:tr('火炬点火器'),pos:W([-.25,2.5,0]),op:1,kind:'sel'});
      if(f.purge>.1)want.push({id:'pg',text:tr('氮气吹除'),pos:W([.9,-.6,0]),op:1,kind:''});if(f.chill>.5&&f.t<-.6)want.push({id:'ch',text:tr('低温推进剂预冷，外壁结霜'),pos:W([.9,.6,0]),op:1,kind:''});
      if(f.throttle>.3)want.push({id:'pl',text:f.throttle<.6?tr('节流 40%：尾焰变短'):tr('马赫盘（激波钻石）'),pos:W([0,-2.4,0]),op:1,kind:''});}
    if(mode==='nozzle'){const n=pose.nozzle,ye=params.nozzle==='vac'?-1.5:0,re=params.nozzle==='vac'?NOZZLES.vac.exitD/2:GEOM.re;want.push({id:'pe',text:tr(`出口 pe {0} kPa`, fmt(n.pe/1000,1)),pos:W([re,ye,0]),op:1,kind:'sel'},{id:'pa',text:tr(`外界 pa {0}`, paText(n.pa)),pos:W([re+1.4,ye-1.2,0]),op:1,kind:''});
      if(n.separated)want.push({id:'sep',text:tr('分离：喷管下段在“吸空气”'),pos:W([-re*.8,ye+.5,0]),op:1,kind:'sel'});}
    if(mode==='compare')cmp.anchors(pose).forEach((a,i)=>want.push({id:'k'+i,text:a.text,pos:a.pos,op:1,kind:a.kind}));
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      if(el.textContent!==w.text)el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={exterior:tr('外形按 SpaceX 官方照片重建 · 万向节摆角为示意'),explode:tr('部件分离距离为示意 · 点击部件查看说明'),cycle:tr('前半已剖开 · 冷却与燃气走向为推测 · 画面大幅减速'),fire:tr('试车台与时间节点为示意 · 推力与室压来自本页模型'),nozzle:tr('真空型喷管外形为示意 · 读数来自理想喷管模型'),compare:tr('同一比例 · Raptor 1/2 外形为示意 · 助推器排布为示意')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-kicker').textContent=MODES[key].en+' / RAPTOR 3';$('scene-note').textContent=notes[key];
    $('section').disabled=key==='cycle'||key==='compare';$('section').checked=key==='cycle'?true:section;
    select(selected);draw();aim(key==='compare'&&sample(key,p).show[2]>=.5?'bottom':'iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='explode')switchMode('explode',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  function setParams(next){Object.assign(params,next);document.querySelectorAll('[data-nozzle]').forEach(b=>{b.classList.toggle('active',b.dataset.nozzle===params.nozzle);b.setAttribute('aria-pressed',String(b.dataset.nozzle===params.nozzle));});$('throttle').value=Math.round(params.throttle*100);$('throttle-value').textContent=`${Math.round(params.throttle*100)}%`;draw();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>select(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  document.querySelectorAll('[data-nozzle]').forEach(b=>b.onclick=()=>setParams({nozzle:b.dataset.nozzle}));$('throttle').oninput=e=>setParams({throttle:Number(e.target.value)/100});
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('section').onchange=e=>{section=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=new T.Raycaster(),ndc=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect();return new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1);};
  // with the section open, hits on the removed half are ignored
  const keep=h=>!cut()||h.point.z<=.001||h.object.userData.system==='control';
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!isEngine()||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;ray.setFromCamera(ndc(e.clientX,e.clientY),camera);const hit=ray.intersectObjects(eng.pickable.filter(vis),false).filter(keep)[0];if(hit?.object.userData.system)select(hit.object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const pose=sample(mode,p,params);return {mode,progress:p,playing,section:cut(),selected,params:{...params},pose,camera:camera.position.toArray(),target:controls.target.toArray(),stats:{...eng.stats,cluster:cmp.counts},render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,plume:plume.mesh.visible,labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent)};}
  window.raptor3={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,params:setParams,section:v=>{$('section').checked=v;$('section').onchange({target:{checked:v}});},
    bounds:()=>{eng.root.updateMatrixWorld(true);const b=new T.Box3();for(const k of Object.keys(SYSTEMS))if(k!=='control')eng.systems[k].traverse(o=>{if(o.isMesh&&vis(o))b.union(new T.Box3().setFromObject(o,true));});return {min:b.min.toArray(),max:b.max.toArray()};},
    pick:(cx,cy)=>{ray.setFromCamera(ndc(cx,cy),camera);return ray.intersectObjects(eng.pickable.filter(vis),false).filter(keep).slice(0,3).map(h=>({system:h.object.userData.system,point:h.point.toArray().map(v=>+v.toFixed(2))}));},
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    world:pt=>eng.world(pt).toArray(),
    camera:(pos,target,h)=>{cameraTween=null;camera.position.set(...pos);controls.target.set(...target);viewHeight=h;lastAuto='manual';resize();request();},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldSection=section;
      const oldParams={...params};mode='exterior';p=0;section=false;draw();eng.select(null);floor.visible=grid.visible=false;labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(2.9,2.55,6.2);camera.lookAt(-1.25,1.5,0);camera.aspect=3840/1800;camera.fov=31;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);Object.assign(params,oldParams);mode=oldMode;eng.select(selected);p=oldP;section=oldSection;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  switchMode('exterior',.05);select('otp');resize();request();
}
