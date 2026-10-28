import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {setSection,tintSystem,fadeSystem,xraySystem,CUT_Z} from './kit.js';
import {createCarrier} from './model.js';
import {createSea,createCompare,skyTexture,CMP_Z} from './sea.js';
import {makeAircraft} from './aircraft.js';
import {PUBLIC,SYSTEMS,MODES,EXPLODE,AIRCRAFT,DEFAULT_PARAMS,CATS,LAND,LV,ISLAND,ELEVATORS,PLANT,AWE,DECK_FLEET,ELEV_RIDE,DECK_TRAP,NIMITZ,POWER,STORE,DRAW_MAX,ETA,
  sample,clamp,lerp,smooth,emalsLaunch,aagTrap,power,catPoint,landPoint,LAND_HEADING,forceShape,forceTrap,normShape,acMass,cycleTime,DECK_T,KN,G} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}
for(const [k,a] of Object.entries(AIRCRAFT)){const b=document.createElement('button');b.dataset.ac=k;b.textContent=a.short;b.setAttribute('aria-pressed','false');$('ac-seg').append(b);}

// Static readouts and comparisons come from the same pure model as the 3D scene.
const L0=emalsLaunch(),A0=aagTrap(),W0=power(30);
$('f-len').innerHTML=`${PUBLIC.length} <small>m</small>`;$('f-disp').innerHTML=tr(`约 {0} <small>万吨</small>`, fmt(PUBLIC.displacement/1e4,0));$('f-cat').innerHTML=tr(`{0} <small>部 EMALS</small>`, CATS.length);
$('p-store').textContent=`${fmt(STORE,0)} MJ`;$('p-draw').textContent=`${fmt(DRAW_MAX,0)} MJ`;$('p-eta').textContent=`${fmt(ETA*100,0)}%`;$('p-g').textContent=`${fmt(L0.g,1)} g`;$('p-t').textContent=tr(`{0} 秒`, fmt(L0.t,1));
$('p-trap-g').textContent=`${fmt(A0.g,1)} g`;$('p-trap-t').textContent=tr(`{0} 秒`, fmt(A0.t,1));$('p-pay').textContent=`${fmt(A0.pay,0)} m`;
$('p-awe').textContent=tr(`{0} 吨`, fmt(PUBLIC.aweLb*.4536/1000,1));$('p-awe-v').textContent=`${fmt(PUBLIC.aweFpm*.3048/60,2)} m/s`;
$('p-mwe').textContent=tr(`约 {0} MW`, fmt(POWER.elecMWe,0));$('p-shaft').textContent=`${fmt(POWER.shaftMW,0)} MW`;$('p-half').textContent=`${fmt(power(POWER.vMax/2).shaft,0)} MW`;
const gRows=Object.entries(AIRCRAFT).map(([k,a])=>{const L=emalsLaunch({...DEFAULT_PARAMS,ac:k,load:1});return {k,a,L};}),maxG=Math.max(...gRows.map(r=>r.L.g));
$('bars').innerHTML=gRows.map(({k,a,L})=>tr(`<div class="bar {0}"><div class="bar-label"><strong>{1}</strong><span>满载 {2} 吨 · 末速 {3} kn（甲板风 25 kn）</span></div><div class="bar-track"><i style="width:{4}%"></i></div><div class="bar-value">{5} <small>g</small><em>{6} 秒 · 抽走 {7} MJ</em></div></div>`, k==='fa18e'?'hero':'', a.title, fmt(L.m/1000,1), fmt(L.endKn,0), L.g/maxG*100, fmt(L.g,2), fmt(L.t,1), fmt(L.draw,0))).join('');
const sRows=[[tr('福特号 · 设计持续'),PUBLIC.sortieGoal,'hero'],[tr('福特号 · 设计冲刺'),PUBLIC.sortieSurge,''],[tr('福特号 · 2020 年单日纪录'),PUBLIC.recordDay,''],[tr('尼米兹级 · 持续'),PUBLIC.nimitzSortie,''],[tr('尼米兹级 · 冲刺'),PUBLIC.nimitzSurge,'']],maxS=Math.max(...sRows.map(r=>r[1]));
$('s-bars').innerHTML=sRows.map(([t,v,c])=>tr(`<div class="bar {0}"><div class="bar-label"><strong>{1}</strong><span>{2}</span></div><div class="bar-track"><i style="width:{3}%"></i></div><div class="bar-value">{4} <small>架次</small></div></div>`, c, t, t.includes(tr('纪录'))?tr('一天内弹射 + 回收（GA-EMS）'):tr('架次/天（Wikipedia）'), v/maxS*100, v)).join('');

// Charts: tow force over the stroke, deceleration over the runout, shaft power against speed, sorties per day.
const emN={emals:normShape(forceShape.emals),steam:normShape(forceShape.steam)},trN={aag:normShape(forceTrap.aag),mk7:normShape(forceTrap.mk7)};
function curveChart(title,xmax,ymax,curves,ticks,yt,legend,xl){
  const w=320,h=128,px=x=>18+x/xmax*(w-30),py=v=>h-18-v/ymax*(h-36);
  const path=f=>Array.from({length:81},(_,i)=>{const x=i/80*xmax;return `${i?'L':'M'}${px(x).toFixed(1)},${py(Math.min(ymax,f(x))).toFixed(1)}`;}).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%"><text x="10" y="11" class="ct">${title}</text>${curves.map(([f,c])=>`<path d="${path(f)}" class="${c}"/>`).join('')}
  ${ticks.map(x=>`<text x="${px(x)}" y="${h-4}" class="ax">${x}${xl}</text>`).join('')}${yt.map(v=>`<text x="${w-8}" y="${py(v)+3}" class="ax" text-anchor="end">${v}</text>`).join('')}<line id="chart-cursor" x1="0" x2="0" y1="16" y2="${h-14}" class="cursor"/>
  ${legend.map(([t,c],i)=>`<text x="${w-10}" y="${24+i*11}" class="lg ${c}" text-anchor="end">${t}</text>`).join('')}</svg>`;
}
const charts={
  emals:L=>curveChart(tr(`弹射时的过载 · {0} {1} 吨`, AIRCRAFT[L.ac].short, fmt(L.m/1000,1)),91,Math.max(3,L.g*1.6),[[x=>L.g*emN.steam(x/91),'net'],[x=>L.g*emN.emals(x/91),'bat']],[0,30,60,91],[1,2,3],[[tr('— EMALS（恒力闭环）'),'l3'],[tr('— 蒸汽弹射（示意形状）'),'l2']],' m'),
  aag:A=>curveChart(tr(`拦停时的减速度 · {0} 吨 · {1} kn`, fmt(A.m/1000,1), fmt(A.engKn,0)),100,Math.max(3,A.g*1.9),[[x=>A.g*trN.mk7(x/100),'net'],[x=>A.g*trN.aag(x/100),'bat']],[0,25,50,75,100],[1,2,3],[[tr('— AAG（示意形状）'),'l3'],[tr('— Mk 7 液压（示意形状）'),'l2']],' m'),
  power:()=>curveChart(tr('轴功率随航速的三次方增长（估算）'),POWER.vMax,POWER.shaftMW*1.05,[[v=>power(v).shaft,'bat']],[0,10,20,30],[100,200],[[tr('— 4 根轴合计 MW'),'l3']],' kn'),
  deck:()=>{const w=320,h=128,rows=[[tr('福特 · 持续'),PUBLIC.sortieGoal],[tr('福特 · 冲刺'),PUBLIC.sortieSurge],[tr('尼米兹 · 持续'),PUBLIC.nimitzSortie],[tr('尼米兹 · 冲刺'),PUBLIC.nimitzSurge]];
    return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">每天出动架次（设计值，Wikipedia）</text>{2}</svg>`, w, h, rows.map(([t,v],i)=>`<text x="10" y="${34+i*24}" class="ax" text-anchor="start">${t}</text><rect x="92" y="${25+i*24}" width="${v/280*200}" height="12" class="${i<2?'b0':'b1'}"/><text x="${96+v/280*200}" y="${35+i*24}" class="ax" text-anchor="start">${v}</text>`).join(''));}
};

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#section,.params button,.params input').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.9;renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),sky=skyTexture(),dark=new T.Color(0x171c1f);scene.background=sky;scene.fog=new T.Fog(0x93a6b0,600,3000);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.8;env.dispose();pmrem.dispose();
  const camera=new T.PerspectiveCamera(30,1,1.5,9000);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=8;controls.maxDistance=2500;
  scene.add(new T.HemisphereLight(0xdde7ee,0x2c3a44,.9));
  const sun=new T.DirectionalLight(0xfff1de,2.4);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);sun.shadow.normalBias=.25;sun.shadow.bias=-.0006;scene.add(sun);scene.add(sun.target);
  sun.position.set(140,260,180);Object.assign(sun.shadow.camera,{left:-210,right:210,top:210,bottom:-210,near:10,far:800});sun.shadow.camera.updateProjectionMatrix();
  const rim=new T.DirectionalLight(0x9cb4ff,.9);rim.position.set(-300,120,-260);scene.add(rim);
  const under=new T.DirectionalLight(0xffe0c0,0);under.position.set(60,-200,200);scene.add(under);
  const glowLight=new T.PointLight(0xffb060,0,60,1.5);scene.add(glowLight);

  const ship=createCarrier();scene.add(ship.root);
  const sea=createSea();scene.add(sea.root);
  const cmp=createCompare();scene.add(cmp.root);
  // moving aircraft: deck-cycle fleet, plus one per type for the launch and the trap
  const actors=new T.Group();actors.userData.system='airwing';scene.add(actors);
  const mk=(t,folded=false)=>{const a=makeAircraft(t,{folded});actors.add(a);return a;};
  const fleet=new Map(),fleetFolded=new Map();for(const f of [...DECK_FLEET,{id:'r1',type:ELEV_RIDE.type},{id:'t1',type:DECK_TRAP.type}]){fleet.set(f.id,mk(f.type));fleetFolded.set(f.id,mk(f.type,true));}
  const launchers=Object.fromEntries(Object.keys(AIRCRAFT).map(k=>[k,mk(k)])),trappers=Object.fromEntries(Object.keys(AIRCRAFT).map(k=>[k,mk(k)]));
  const pickable=[...ship.pickable];actors.traverse(o=>{if(o.isMesh)pickable.push(o);});

  let mode='exterior',p=0,playing=false,section=false,selected='emals',speed=1,raf=0,last=0,settle=0,visible=!document.hidden,inView=true,viewHeight=200,cameraTween=null,darkUI=false,lastAuto=null,animTime=0,view='iso';
  const params={...DEFAULT_PARAMS};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  const st=ship.stats;$('geometry-count').textContent=tr(`{0} 个建模零件 · {1} 架飞机 · {2} 段直线电机定子`, st.parts.toLocaleString(), st.aircraft+st.hangarAircraft+fleet.size+8, st.stators);
  const labelEls=new Map();
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const h=viewHeight*Math.max(1,1.25/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*camera.position.distanceTo(controls.target))));camera.updateProjectionMatrix();request();}
  const live=()=>playing||['exterior','power','section','deck'].includes(mode)||mode==='compare';
  function frame(now){raf=0;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
    if(!reduced.matches||playing)animTime+=dt*speed;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);}
    draw(false);
    if(!reduced.matches){const w=sample(mode,p,params);ship.spin(dt*speed,{shaftRpm:mode==='power'?w.power.rpm:mode==='exterior'?power(30).rpm:0,rotorRpm:rotorRpm(w)});}
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();const d=camera.position.distanceTo(controls.target);scene.fog.near=d*1.6;scene.fog.far=d*7+600;renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||(live()&&!reduced.matches))&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  // alternator rotors spin at the model's rpm for the catapult that just fired; others at full speed
  const rotorRpm=pose=>{const r=[PUBLIC.rpmFull,PUBLIC.rpmFull,PUBLIC.rpmFull,PUBLIC.rpmFull];if(pose.emals)r[0]=pose.emals.rpm;return r;};
  const cut=()=>section||['section','power'].includes(mode);
  const seaMode=()=>['exterior','emals','aag','deck','compare'].includes(mode)&&!cut();
  function autoFrame(pose){
    const a=Math.max(1.25,camera.aspect||1.6),V=(x,y,z)=>new T.Vector3(x,y,z);
    if(mode==='exterior'){const k1=smooth(.3,.42,pose.p),k2=smooth(.62,.74,pose.p);
      const t=V(lerp(lerp(0,-63,k1),20,k2),lerp(lerp(8,34,k1),20,k2),lerp(lerp(0,30,k1),0,k2));return {target:t,h:lerp(lerp(Math.max(150,390/a),Math.max(46,70/a),k1),Math.max(110,300/a),k2)};}
    if(mode==='explode'){const e=pose.explode;return {target:V(0,lerp(10,40,e),lerp(0,10,e)),h:Math.max(lerp(150,230,e),lerp(390,420,e)/a)};}
    if(mode==='section'){const d=pose.depth,k=[60,40,0,70,-60],i=Math.min(3,Math.floor(d*4)),f=smooth(.75,1,d*4-i);return {target:V(lerp(k[i],k[i+1],f),lerp(16,-2,smooth(.1,.9,d)),0),h:Math.max(40,165/a)};}
    if(mode==='emals')return {target:V(98,20,8),h:Math.max(52,150/a)};
    if(mode==='aag'){const q=landPoint(lerp(-10,110,smooth(.3,.5,pose.p)));return {target:V(q[0],20+lerp(6,0,smooth(.3,.5,pose.p)),q[1]),h:Math.max(58,165/a)};}
    if(mode==='deck')return {target:V(-5,20,0),h:Math.max(150,380/a)};
    if(mode==='power')return {target:V(lerp(-10,-90,smooth(.2,.6,pose.p)),-3,0),h:Math.max(52,170/a)};
    return {target:V(0,18,CMP_Z/2),h:Math.max(230,420/a)};
  }
  function applyAuto(force=false){
    if(lastAuto==='manual'&&!force)return;
    const a=autoFrame(sample(mode,p,params)),key=a.target.toArray().map(v=>v.toFixed(1)).join()+a.h.toFixed(1);
    if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const dir=camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(a.target);camera.position.copy(a.target).addScaledVector(dir,a.h*2.2);viewHeight=a.h;resize();
  }
  function dirFor(v){
    const iso={exterior:[1,.42,1.25],explode:[1,.55,1.3],section:[.28,.12,1.8],emals:[-.25,.85,1],aag:[-.55,.75,-1.1],deck:[.75,1.05,1.05],power:[.3,.08,1.8],compare:[.5,1.5,.7]}[mode];
    return ({iso,front:[1.8,.15,.02],side:[.02,.15,1.8],top:[.01,1.8,.2],back:[-1.8,.25,-.4]})[v];
  }
  function aim(v='iso',immediate=false){
    view=v;const a=autoFrame(sample(mode,p,params)),end=a.target.clone().add(new T.Vector3(...dirFor(v)).normalize().multiplyScalar(a.h*2.2));
    lastAuto=a.target.toArray().map(x=>x.toFixed(1)).join()+a.h.toFixed(1);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===v));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));last=0;request();}
  function select(key){selected=key;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});
    for(const k of Object.keys(SYSTEMS))tintSystem(k,k===key&&(mode==='exterior'||mode==='explode'));tintSystem('hangar',key==='hangar'&&(mode==='exterior'||mode==='explode'));request();}
  // place an aircraft: x, z = main-gear point on deck, y = gear height, heading, pitch
  const place=(a,x,y,z,h,pitch=0)=>{a.position.set(x,y,z);a.rotation.set(0,h,pitch,'YZX');};
  let readoutKey='';
  function draw(full=true){
    const pose=sample(mode,p,params),m=MODES[mode];
    setSection(cut());
    const shipPose={explode:pose.explode||0,elev:{},shuttles:[0,0,0,0],glow:[0,0,0,0],jbd:[0,0,0,0],hook:null,twist:[0,0,0]};
    // aircraft actors
    for(const a of actors.children)a.visible=false;
    const showFleet=['exterior','explode','section','deck','emals','aag'].includes(mode),ds=mode==='deck'?pose.deck:sample('deck',0).deck;
    if(showFleet)for(const q of ds.planes){const a=(q.spread?fleet:fleetFolded).get(q.id);if(q.id==='t1'&&q.visible===false)continue;if(q.gone)continue;
      if(mode==='emals'&&q.id==='a1')continue;if(mode==='aag'&&(q.id==='t1'||q.cat>=2))continue;if(mode!=='deck'&&q.id==='t1')continue;
      a.visible=true;const pitch=q.state==='airborne'?Math.min(.17,(q.s-PUBLIC.emalsStroke)*.004):q.state==='approach'||q.state==='inbound'?.1:0;place(a,q.x,q.y,q.z,q.id==='t1'?LAND_HEADING:q.h,pitch);}
    if(mode==='deck'){ds.cats.forEach((c,i)=>{shipPose.shuttles[i]=c.shuttle;shipPose.glow[i]=c.active;});ds.planes.forEach(q=>{if(q.cat!==undefined&&q.state!=='wait'&&q.state!=='taxi')shipPose.jbd[q.cat]=Math.max(shipPose.jbd[q.cat],q.jbd||0);});
      shipPose.elev[ELEV_RIDE.key]=ds.elev;shipPose.awe=ds.awe;shipPose.aweUp=ds.aweUp;const t1=ds.planes.find(q=>q.id==='t1');if(t1.pull>0){const h=landPoint(t1.hookS);shipPose.hook={wire:LAND.wires[1],at:[h[0],LV.flight+.3,h[1]]};}}
    else if(mode==='section')shipPose.awe=pose.awe;
    if(mode==='emals'){const e=pose.emals,ac=params.ac,a=launchers[ac],NG=AIRCRAFT[ac].gear,q=catPoint(CATS[0],e.s-NG);a.visible=true;place(a,q[0],LV.flight+e.y,q[1],CATS[0].heading,e.phase>=2?Math.min(.17,e.climb*.08):0);
      shipPose.shuttles[0]=e.shuttle;shipPose.glow[0]=e.phase===1;shipPose.jbd[0]=e.jbd;}
    if(mode==='aag'){const A=pose.aag,a=trappers[params.ac],q=landPoint(A.cg);a.visible=true;place(a,q[0],LV.flight+A.y,q[1],LAND_HEADING,A.phase===0&&A.y>0?.1:0);
      if(A.engaged&&A.pull>0){const h=landPoint(A.hookS);shipPose.hook={wire:LAND.wires[1],at:[h[0],LV.flight+.3,h[1]]};}shipPose.twist=[0,A.spin*.35,0];}
    const e=pose.explode||0,off=EXPLODE.airwing;actors.position.set(off[0]*e,off[1]*e,off[2]*e);
    ship.update(shipPose);ship.root.visible=mode!=='compare'||true;
    cmp.root.visible=mode==='compare';if(mode==='compare')cmp.update(pose);
    // deck transparency where machinery below it is the subject
    xraySystem('emals',mode==='emals');xraySystem('aag',mode==='aag');
    glowLight.intensity=mode==='emals'&&pose.emals.phase===1?60:0;if(glowLight.intensity){const q=catPoint(CATS[0],pose.emals.shuttle);glowLight.position.set(q[0],LV.flight-3,q[1]);}
    ship.moving.flow.forEach(f=>f.material.opacity=mode==='power'?.35+.3*Math.sin(animTime*4):0);
    // environment
    const atSea=seaMode();sea.update(animTime,{visible:atSea,underway:mode==='exterior'});scene.background=atSea?sky:dark;scene.fog.color.set(atSea?0x93a6b0:0x171c1f);
    under.intensity=cut()||mode==='explode'?1.1:0;
    // text
    const phase=m.phases[pose.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit_='',note='',rows=null,title='',foot='',chart=null;
    if(mode==='exterior'){label=tr('飞行甲板');value='333 × 78';unit_='m';note=tr('约 5 英亩 · 比尼米兹级多约 0.5 英亩');
      if(pose.phase===0){title=tr('全舰');rows=[[tr('全长'),`${PUBLIC.length} m`],[tr('水线宽 / 甲板宽'),`${PUBLIC.beamWL} / ${PUBLIC.beamDeck} m`],[tr('吃水'),`${PUBLIC.draft} m`],[tr('满载排水量'),tr(`约 {0} 吨`, fmt(PUBLIC.displacement,0))],[tr('航速'),`> ${PUBLIC.speed} kn`],[tr('舰员（含航空联队）'),tr(`{0} 人`, fmt(PUBLIC.crew,0))]];foot=tr('Wikipedia：USS Gerald R. Ford (CVN-78)');}
      if(pose.phase===1){title=tr('岛式上层建筑');rows=[[tr('比尼米兹级后移'),tr(`{0} m（140 ft）`, PUBLIC.islandAft)],[tr('比尼米兹级高'),tr(`{0} m（20 ft）`, fmt(PUBLIC.islandTaller,1))],[tr('更靠舷外'),tr(`{0} m（3 ft）`, fmt(PUBLIC.islandOutboard,2))],[tr('雷达阵面'),tr(`{0} 块（3 面 × SPY-3 + SPY-4）`, ship.stats.dbr)],[tr('替代的旧天线'),tr('6–10 副')]];foot=tr('岛的位置变化有依据；岛的平面尺寸为照片估算');}
      if(pose.phase===2){title=tr('飞行甲板');rows=[[tr('弹射器'),tr(`{0} 部 EMALS`, CATS.length)],[tr('拦阻索'),tr(`{0} 根（尼米兹级 4 根）`, PUBLIC.wires)],[tr('飞机升降机'),tr(`{0} 部（尼米兹级 4 部）`, PUBLIC.elevators)],[tr('武器升降机'),tr(`{0} 部`, PUBLIC.awe)],[tr('舰载机'),tr(`{0}+ 架`, PUBLIC.aircraft)]];foot=tr('数量有依据；标线与停机位为示意');}}
    if(mode==='explode'){label=tr('拆解进度');value=Math.round(pose.explode*100);unit_='%';note=tr('10 个系统 · 点击部件查看说明');}
    if(mode==='section'){const lv=[[tr('飞行甲板'),LV.flight],[tr('机库顶'),LV.hangarTop],[tr('机库甲板'),LV.main],[tr('水线'),0],[tr('龙骨'),LV.keel]];label=tr('剖切深度');value=[tr('飞行甲板'),tr('走廊甲板'),tr('机库'),tr('弹药库'),tr('反应堆')][pose.phase];note=tr('剖切面以右舷一侧为准，剖面画斜线');
      title=tr('各层高度（水线 = 0）');rows=lv.map(([a,b])=>[a,`${b>0?'+':''}${fmt(b,1)} m`]).concat([[tr('机库长度'),tr(`约 {0} m · 3 个库区`, fmt(196,0))]]);foot=tr('吃水 12 m、高 76 m 有依据；中间各层高度按尼米兹级剖面估算');}
    if(mode==='emals'){const E=pose.emals,L={...E.L,ac:params.ac};label=tr('飞机速度');value=fmt(E.kn,0);unit_='kn';note=tr(`{0} · {1} 吨 · 甲板风 {2} kn`, AIRCRAFT[params.ac].short, fmt(L.m/1000,1), params.wod);
      title=[tr('张力检查'),tr('弹射中'),tr('离舰'),tr('飞轮回充（45 秒压缩显示）')][E.phase];rows=[[tr('末速（相对甲板）'),`${fmt(L.endKn,0)} kn`],[tr('平均过载'),`${fmt(L.g,2)} g`],[tr('弹射用时'),`${fmt(L.t,2)} s`],[tr('飞机获得动能'),`${fmt(L.ke,1)} MJ`],[tr('从飞轮抽走'),`${fmt(L.draw,1)} MJ`],[tr('飞轮转速'),`${fmt(E.rpm,0)} rpm`]];
      foot=tr(`行程 91 m、4 × 121 MJ、6400→5205 rpm、45 s 回充出自 Wikipedia；链路效率 {0}% 由这些数字反推；起飞速度为示意`, fmt(ETA*100,0));chart='emals';}
    if(mode==='aag'){const A=pose.aag,T0=A.A;label=tr('飞机速度');value=fmt(A.kn,0);unit_='kn';note=tr(`{0} · {1} 吨 · 甲板风 {2} kn`, AIRCRAFT[params.ac].short, fmt(T0.m/1000,1), params.wod);
      title=[tr('下滑进近 3.5°'),tr('钩住 2 号索'),tr('拦停'),tr('复位')][pose.phase];rows=[[tr('挂索速度（相对甲板）'),`${fmt(T0.engKn,0)} kn`],[tr('平均减速'),`${fmt(T0.g,2)} g`],[tr('拦停用时'),`${fmt(T0.t,2)} s`],[tr('滑跑距离'),`${LAND.runout} m`],[tr('吸收能量'),`${fmt(T0.ke,1)} MJ`],[tr('每侧放出钢索'),`${fmt(A.pay,0)} m`]];
      foot=tr('3 根索、水涡轮 + 电机有依据；滑跑距离、索距、进近速度为示意；力曲线形状为示意');chart='aag';}
    if(mode==='deck'){const d=pose.deck,launched=d.planes.filter(q=>q.state==='launch'||q.state==='airborne').length;label=tr('已弹射');value=`${launched} / ${DECK_FLEET.length}`;unit_=tr('架');note=tr(`舰上时间 {0} s · 4 倍速播放`, fmt(d.t,0));
      title=tr('一个甲板循环（示意）');rows=[[tr('舰上时间'),`${fmt(d.t,0)} / ${DECK_T.total} s`],[tr('已弹射'),tr(`{0} 架`, launched)],[tr('升降机'),d.elev<LV.flight-.1?(d.elev<LV.main+.1?tr('在机库'):tr('运行中')):tr('在甲板')],[tr('着舰'),d.trapped?tr('1 架已钩住'):'—'],[tr('20 架一波：4 部弹射器'),tr(`{0} 分钟`, fmt(cycleTime(20,4)/60,0))],[tr('20 架一波：2 部弹射器'),tr(`{0} 分钟`, fmt(cycleTime(20,2)/60,0))]];
      foot=tr('每部弹射器 58 s 一个循环为示意；设计架次率出自 Wikipedia');chart='deck';}
    if(mode==='power'){const w=pose.power;label=tr('轴功率');value=fmt(w.shaft,0);unit_='MW';note=tr(`航速 {0} kn · 螺旋桨约 {1} rpm`, w.kn, fmt(w.rpm,0));
      title=tr(`航速 {0} kn`, w.kn);rows=[[tr('4 根轴合计'),`${fmt(w.shaft,0)} MW`],[tr('每根轴'),`${fmt(w.perShaft,1)} MW`],[tr('舰上用电（示意）'),`${fmt(w.elec,0)} MW`],[tr('发电能力'),tr(`约 {0} MW（尼米兹级约 3 倍）`, fmt(POWER.elecMWe,0))],[tr('所需堆热功率'),`${fmt(w.thermal,0)} MWt`],[tr('两堆负荷（估算）'),`${fmt(w.load*100,0)}%`]];
      foot=tr('35 万轴马力、单堆约 700 MWt 为 Wikipedia 估算；三次方律、效率 33%、用电为示意');chart='power';}
    if(mode==='compare'){label=tr('飞机升降机');value='4 → 3';unit_=tr('部');note=tr('拦阻索 4 → 3 · 岛后移 43 m');title=tr('福特号 vs 尼米兹级');
      rows=[[tr('全长'),`${PUBLIC.length} / ${NIMITZ.length} m`],[tr('弹射器'),tr('EMALS / C-13 蒸汽')],[tr('升降机'),'3 / 4'],[tr('拦阻索'),'3 / 4'],[tr('设计架次'),tr('160 / 120 每天')],[tr('发电'),tr('约 3 倍')]];foot=tr('尼米兹级的模型为示意重建，与福特号共用同一套线型');}
    $('readout').hidden=!rows;if(rows){const key=title+rows.join();if(key!==readoutKey){readoutKey=key;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit_}</small>`;$('state-note').textContent=note;
    $('chart').hidden=!chart;
    const ck=chart+params.ac+params.load+params.wod;if(chart&&$('chart').dataset.kind!==ck){$('chart').dataset.kind=ck;$('chart').innerHTML=chart==='emals'?charts.emals({...emalsLaunch(params),ac:params.ac}):chart==='aag'?charts.aag(aagTrap(params)):charts[chart]();}
    const cur=$('chart-cursor');if(cur){const x=chart==='emals'?pose.emals.shuttle/91:chart==='aag'?clamp(pose.aag.pull/100):chart==='power'?pose.power.kn/POWER.vMax:-1;cur.style.display=x<0?'none':'';if(x>=0){const X=18+x*290;cur.setAttribute('x1',X);cur.setAttribute('x2',X);}}
    $('params').hidden=!['emals','aag','power'].includes(mode);$('ac-wrap').hidden=$('load-wrap').hidden=$('wod-wrap').hidden=mode==='power';$('speed-wrap').hidden=mode!=='power';
    $('load-label').textContent=mode==='aag'?tr('着舰重量'):tr('弹射重量');$('load-value').textContent=fmt(acMass(params,mode==='aag')/1000,1);
    const titles={exterior:[tr('337 米长的海上机场。'),tr('更小、更靠后的岛'),tr('4 条弹射道，3 根拦阻索')],explode:m.phases,section:m.phases,emals:m.phases,aag:m.phases,deck:m.phases,power:m.phases,compare:m.phases};
    $('scene-title').textContent=titles[mode][pose.phase];
    if(full){applyAuto();request();}else applyAuto();
  }
  const W=(x,y,z=0)=>new T.Vector3(x,y,z);
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],pose=sample(mode,p,params),narrow=box.width<700;
    if(mode==='explode'&&pose.labels>.02)for(const k of Object.keys(SYSTEMS)){const o=EXPLODE[k]||[0,0,0],a=ship.anchors[k].clone().add(W(o[0]*pose.explode,o[1]*pose.explode,o[2]*pose.explode));want.push({id:k,text:SYSTEMS[k].title,pos:a,op:pose.labels,kind:k===selected?'sel':''});}
    if(mode==='exterior'){if(pose.phase===1){const f=ship.dbr;want.push({id:'d1',text:tr('SPY-4（S 波段）+ SPY-3（X 波段）'),pos:W(f[0].mx+1,LV.flight+17,f[0].mz),op:1,kind:'sel'},{id:'mast',text:tr('主桅'),pos:W(ISLAND.x1-14,ISLAND.mast-2,30.6),op:1,kind:''});if(!narrow)want.push({id:'br',text:tr('航海舰桥'),pos:W(ISLAND.x1-1,LV.flight+11,30.6),op:1,kind:''},{id:'n78',text:tr('舷号 78'),pos:W(-66,LV.flight+10,35.3),op:1,kind:''});}
      if(pose.phase===2){CATS.forEach((c,i)=>{const q=catPoint(c,45);want.push({id:'c'+i,text:tr(`{0} 号弹射器`, i+1),pos:W(q[0],LV.flight+2,q[1]),op:1,kind:''});});const w=landPoint(67);want.push({id:'wr',text:tr('3 根拦阻索'),pos:W(w[0],LV.flight+2,w[1]),op:1,kind:'sel'});if(!narrow)ELEVATORS.forEach(e=>want.push({id:e.key,text:tr('升降机'),pos:W((e.x0+e.x1)/2,LV.flight+1,(e.z0+e.z1)/2),op:1,kind:''}));}}
    if(mode==='section'){const ph=pose.phase,L=[[0,'fd',tr('飞行甲板'),W(60,LV.flight+1,0)],[1,'tr',tr('弹射槽（直线电机）'),W(100,LV.flight-1.2,-7)],[1,'ae',tr('拦阻机（水涡轮 + 电机）'),W(-119.5,LV.main+4.5,-6)],[2,'hg',tr('机库 · 3 个库区'),W(40,LV.main+5,0)],[2,'fd2',tr('防火隔门'),W(-5,LV.hangarTop-1,-8)],[3,'mg',tr('前弹药库'),W(80,-6,-4)],[3,'aw',tr('武器升降机井'),W(94,4,0)],[4,'rx',tr('A1B 反应堆 × 2'),W(PLANT.reactors[0].x,-1,-2)],[4,'tb',tr('汽轮机'),W(-40,-3,-13)],[4,'pp',tr('螺旋桨 × 4'),W(-150,-6,-5.5)]];
      for(const [k,id,text,pos] of L)if(k<=ph&&(!narrow||k===ph))want.push({id,text,pos,op:1,kind:k===ph?'sel':''});}
    if(mode==='emals'){const e=pose.emals,q=catPoint(CATS[0],e.shuttle);want.push({id:'sh',text:e.phase===1?tr('通电的定子段（随滑块移动）'):tr('滑块（梭）'),pos:W(q[0],LV.flight-1,q[1]),op:1,kind:'sel'});
      if(!narrow)want.push({id:'st',text:tr('储能：4 台盘式发电机'),pos:W(104,LV.main+4,9),op:1,kind:''},{id:'jb',text:tr('偏流板'),pos:W(...[catPoint(CATS[0],-19)[0],LV.flight+4.5,catPoint(CATS[0],-19)[1]]),op:e.jbd>.5?1:0,kind:''},{id:'tk',text:tr('91 m 行程终点'),pos:W(...[CATS[0].b[0],LV.flight+1,CATS[0].b[1]]),op:1,kind:''});}
    if(mode==='aag'){const A=pose.aag,w=landPoint(LAND.wires[1],-LAND.half);want.push({id:'w2',text:tr('2 号拦阻索'),pos:W(w[0],LV.flight+1,w[1]),op:1,kind:A.engaged?'sel':''});
      if(!narrow)want.push({id:'en',text:tr('拦阻机：滚筒 · 水涡轮 · 感应电机'),pos:W(-112,LV.main+5,-6.6),op:1,kind:''},{id:'lens',text:tr('菲涅尔透镜光学助降'),pos:W(-104,LV.flight+3,-34),op:1,kind:''});}
    if(mode==='deck'){const d=pose.deck;for(const q of d.planes){if(q.gone||(q.state!=='launch'&&q.state!=='trap'&&q.state!=='elevator'))continue;want.push({id:q.id,text:q.state==='launch'?tr(`{0}弹射`, CATS[q.cat].title):q.state==='trap'?tr('钩住 2 号索'):tr('升降机送机'),pos:W(q.x,q.y+5,q.z),op:1,kind:'sel'});}}
    if(mode==='power'&&!narrow||mode==='power'&&pose.phase<2){const ph=pose.phase,L=[[0,'rx',tr('A1B 反应堆 × 2'),W(PLANT.reactors[0].x,-1,-2)],[1,'sg',tr('蒸汽发生器 → 主蒸汽管'),W(-8,2.6,-6)],[2,'tb',tr('汽轮机与减速齿轮'),W(-40,-3,-13)],[2,'pp',tr('4 根轴 · 螺旋桨'),W(-140,-7,-5.5)],[3,'tg',tr('汽轮发电机'),W(-39,-1.4,-10)],[3,'em',tr('→ EMALS · 雷达 · 武器升降机'),W(104,LV.main+4,-9)]];
      for(const [k,id,text,pos] of L)if(k<=ph)want.push({id,text,pos,op:1,kind:k===ph?'sel':''});}
    if(mode==='compare')cmp.anchors(pose).forEach((a,i)=>want.push({id:'k'+i,text:a.text,pos:a.pos,op:1,kind:a.kind}));
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      if(el.textContent!==w.text)el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={exterior:tr('尺寸有依据 · 线型与岛的细节按照片估算 · 海面为示意'),explode:tr('分离距离为示意 · 点击部件查看说明'),section:tr('沿中线剖开 · 舱室布置为示意'),emals:tr('弹射系统透视显示 · 行程与储能有依据 · 起飞速度为示意'),aag:tr('拦阻系统透视显示 · 3 根索有依据 · 滑跑距离与力曲线为示意'),deck:tr('96 秒舰上时间按 4 倍速播放 · 调度为示意'),power:tr('剖开 · 2 堆 4 轴有依据 · 功率为估算 · 舱室布置为示意'),compare:tr('同一比例 · 尼米兹级为示意重建')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-kicker').textContent=MODES[key].en+' / CVN-78';$('scene-note').textContent=notes[key];
    const forced=['section','power'].includes(key);$('section').disabled=forced||!['exterior','explode'].includes(key);$('section').checked=forced?true:section&&['exterior','explode'].includes(key);if(!['exterior','explode'].includes(key)&&!forced)section=false;
    select(selected);draw();aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='explode')switchMode('explode',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  function setParams(next){Object.assign(params,next);document.querySelectorAll('[data-ac]').forEach(b=>{const on=b.dataset.ac===params.ac;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
    $('load').value=Math.round(params.load*100);$('wod').value=params.wod;$('wod-value').textContent=params.wod;$('spd').value=params.speed;$('spd-value').textContent=params.speed;draw();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>select(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  document.querySelectorAll('[data-ac]').forEach(b=>b.onclick=()=>setParams({ac:b.dataset.ac}));$('load').oninput=e=>setParams({load:Number(e.target.value)/100});$('wod').oninput=e=>setParams({wod:Number(e.target.value)});$('spd').oninput=e=>setParams({speed:Number(e.target.value)});
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('section').onchange=e=>{section=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{darkUI=!darkUI;document.body.classList.toggle('dark',darkUI);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=new T.Raycaster(),ndc=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect();return new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1);};
  // with the section open, hits on the removed starboard half are ignored
  const keep=h=>!cut()||h.point.z<=CUT_Z+.001;
  const sysOf=o=>{while(o){if(o.userData.system)return o.userData.system;o=o.parent;}return null;};
  const hits=(cx,cy)=>{ray.setFromCamera(ndc(cx,cy),camera);return ray.intersectObjects(pickable.filter(vis),false).filter(keep).filter(h=>SYSTEMS[sysOf(h.object)]);};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(mode==='compare'||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;const h=hits(e.clientX,e.clientY)[0];if(h)select(sysOf(h.object));});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const pose=sample(mode,p,params);return {mode,progress:p,playing,section:cut(),selected,params:{...params},pose,camera:camera.position.toArray(),target:controls.target.toArray(),stats:{...ship.stats,actors:fleet.size+8},render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,sea:sea.root.visible,
    aircraft:actors.children.filter(a=>a.visible).map(a=>({type:a.userData.type,pos:a.position.toArray().map(v=>+v.toFixed(2))})),labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent)};}
  window.fordCarrier={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,params:setParams,section:v=>{$('section').checked=v;$('section').onchange({target:{checked:v}});},
    bounds:()=>{ship.root.updateMatrixWorld(true);const b=new T.Box3();for(const k of ['hull','deck','island'])ship.systems[k].traverse(o=>{if(o.isMesh&&vis(o))b.union(new T.Box3().setFromObject(o,true));});return {min:b.min.toArray(),max:b.max.toArray()};},
    pick:(cx,cy)=>hits(cx,cy).slice(0,3).map(h=>({system:sysOf(h.object),point:h.point.toArray().map(v=>+v.toFixed(2))})),
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    camera:(pos,target,h)=>{cameraTween=null;camera.position.set(...pos);controls.target.set(...target);viewHeight=h;lastAuto='manual';resize();request();},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldSection=section;
      mode='exterior';p=.05;draw();tintSystem(selected,false);labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(330,150,300);camera.lookAt(-5,6,10);camera.aspect=3840/1800;camera.fov=24;camera.updateProjectionMatrix();scene.fog.near=700;scene.fog.far=4000;renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;section=oldSection;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);select(selected);draw();resize();return {width:3840,height:1800,data};}};
  setParams({});switchMode('exterior',.05);select('emals');resize();request();
}
