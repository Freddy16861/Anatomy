import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createScanner,setSection,rng} from './model.js';
import {createLight,MAG} from './light.js';
import {createFab,createCompare} from './site.js';
import {PUBLIC,SYSTEMS,MODES,OPTICS,MIRRORS,P0,IF,CUT_Z,STAGE,LASER,DROP,FIELDS_NXE,GENERATIONS,DEFAULT_PARAMS,sample,clamp,lerp,smooth,lightBudget,throughput,scanState,photons,cd,dof,photonEV,powerFor,chiefRayDeg,K1,chuckPositions} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static readouts and comparisons come from the same pure model as the 3D scene.
const B=lightBudget(),TH=throughput(),PH=photons(PUBLIC.doseNXE,PUBLIC.lambda,PUBLIC.naNXE),PHD=photons(PUBLIC.doseNXE,PUBLIC.lambdaDUV,PUBLIC.naDUV);
$('f-lambda').innerHTML=`${fmt(PUBLIC.lambda,1)} <small>nm</small>`;$('f-cd').innerHTML=`${PUBLIC.cdNXE} <small>nm</small>`;$('f-wph').innerHTML=tr(`{0} <small>片/小时</small>`, PUBLIC.wphNXE);
$('p-drops').textContent=`${fmt(PUBLIC.dropletRate,0)}`;$('p-spacing').textContent=`${fmt(DROP.spacingMM,1)} mm`;
$('p-wafer-w').textContent=`${fmt(B.wafer,1)} W`;$('p-trans').textContent=`${fmt(B.transmission*100,1)}%`;
$('p-v').textContent=`${fmt(TH.vWafer,2)} m/s`;$('p-vr').textContent=`${fmt(TH.vWafer*4,1)} m/s`;$('p-fields').textContent=`${TH.fields}`;
$('p-photons').textContent=`${fmt(PH.perNm2,0)}`;$('p-photons-duv').textContent=`${fmt(PHD.perNm2,0)}`;$('p-ev').textContent=`${fmt(photonEV(PUBLIC.lambda),0)} eV`;
$('p-exe-power').textContent=`${fmt(powerFor(PUBLIC.wphEXE5200,PUBLIC.doseEXE5200,PUBLIC.naEXE),0)} W`;
const maxCD=Math.max(...GENERATIONS.map(g=>g.cd));
$('bars').innerHTML=GENERATIONS.map(g=>`<div class="bar ${g.key==='nxe'?'hero':''}"><div class="bar-label"><strong>${g.model}</strong><span>${g.title} · ${g.lambda} nm · NA ${g.na}</span></div><div class="bar-track"><i style="width:${g.cd/maxCD*100}%"></i></div><div class="bar-value">${g.cd} <small>nm</small></div></div>`).join('');
const PHE=photons(PUBLIC.doseEXE5200,PUBLIC.lambda,PUBLIC.naEXE),phRows=[['ArF DUV · 30 mJ/cm²',PHD],['EUV NXE · 30 mJ/cm²',PH],['EUV High-NA · 50 mJ/cm²',PHE]],maxN=Math.max(...phRows.map(r=>r[1].n));
$('ph-bars').innerHTML=phRows.map(([t,p],i)=>tr(`<div class="bar {0}"><div class="bar-label"><strong>{1}</strong><span>每平方纳米 {2} 个 · 方格边长 {3} nm</span></div><div class="bar-track"><i style="width:{4}%"></i></div><div class="bar-value">{5} <small>个</small><em>起伏 ±{6}%</em></div></div>`, i===1?'hero':'', t, fmt(p.perNm2,1), fmt(p.cd,1), Math.max(.6,Math.sqrt(p.n/maxN)*100), fmt(p.n,0), fmt(p.noise*100,1))).join('');

// Charts: light budget along the path, and throughput against dose.
function budgetChart(budget){
  const w=320,h=128,st=budget.stations,bw=(w-30)/st.length,py=v=>h-20-v/st[0].power*(h-40);
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">每反射一次剩约 70%（瓦）</text>{2}
  <text x="{3}" y="{4}" class="ax">IF</text><text x="{5}" y="{6}" class="ax">照明</text><text x="{7}" y="{8}" class="ax">掩模</text><text x="{9}" y="{10}" class="ax">投影物镜 M1–M6</text></svg>`, w, h, st.map((s,i)=>`<rect x="${20+i*bw}" y="${py(s.power)}" width="${bw-3}" height="${h-20-py(s.power)}" class="${i===0?'b0':i>5?'b2':'b1'}"/>${i===0||i===5||i===st.length-1?`<text x="${20+i*bw+bw/2}" y="${py(s.power)-3}" class="ax">${fmt(s.power,s.power<10?1:0)}</text>`:''}`).join(''), 20+bw*.5, h-6, 20+bw*3, h-6, 20+bw*5.5, h-6, 20+bw*9, h-6);
}
function doseChart(power){
  const w=320,h=128,px=d=>14+(d-10)/70*(w-28),py=v=>h-18-v/300*(h-36);
  const curve=na=>Array.from({length:71},(_,i)=>{const d=10+i,e=throughput(power,d,na);return `${i?'L':'M'}${px(d).toFixed(1)},${py(Math.min(300,e.wph)).toFixed(1)}`;}).join('');
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">每小时晶圆数 vs 剂量 · 光源 {2} W（本页模型）</text><path d="{3}" class="bat"/><path d="{4}" class="net"/>
  <circle cx="{5}" cy="{6}" r="3" class="pt"/><circle cx="{7}" cy="{8}" r="3" class="pt2"/>
  {9}{10}<line id="chart-cursor" x1="0" x2="0" y1="16" y2="{11}" class="cursor"/>
  <text x="{12}" y="24" class="lg l3" text-anchor="end">— NA 0.33（● 官方 220）</text><text x="{13}" y="35" class="lg l2" text-anchor="end">— NA 0.55（● 官方 175）</text></svg>`, w, h, power, curve(.33), curve(.55), px(30), py(220), px(50), py(175), [10,30,50,70].map(d=>`<text x="${px(d)}" y="${h-4}" class="ax">${d} mJ</text>`).join(''), [100,200].map(v=>`<text x="${w-8}" y="${py(v)+3}" class="ax" text-anchor="end">${v}</text>`).join(''), h-14, w-10, w-10);
}
// The lab's microscope: wafer → die → circuit → lines at the model's CD with photon-noise roughness.
function drawMicro(ctx,w,h,zoom,lab){
  ctx.fillStyle='#0b1022';ctx.fillRect(0,0,w,h);const r=rng(Math.round(lab.cd*100)+Math.round(lab.ph.n));
  if(zoom<.25){const R=h*.42,cx=w/2,cy=h/2;ctx.fillStyle='#4b4f68';ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.fill();const s=R/150;
    for(const f of FIELDS_NXE){ctx.fillStyle=`hsl(${250+f.i*6},35%,${48+((f.i+f.j)%2)*8}%)`;ctx.fillRect(cx+(f.u-16.5)*s+1,cy+(f.v-13)*s+1,33*s-2,26*s-2);}ctx.strokeStyle='#9aa0c0';ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.stroke();return tr('300 mm 晶圆 · 96 个曝光场');}
  if(zoom<.5){ctx.fillStyle='#232848';ctx.fillRect(20,14,w-40,h-28);const cols=['#5b4f9a','#3f6b8a','#7a5a8c','#4a7a6a'];for(let i=0;i<14;i++){ctx.fillStyle=cols[i%4];ctx.fillRect(26+r()*(w-120),20+r()*(h-80),30+r()*80,20+r()*50);}return tr('一颗芯片 · 约 26 × 33 mm 以内');}
  if(zoom<.75){for(let row=0;row<8;row++){const y=10+row*(h-20)/8;ctx.fillStyle=row%2?'#2a2f55':'#30365f';ctx.fillRect(10,y,w-20,(h-20)/8-2);for(let x=14;x<w-14;x+=6+r()*14){ctx.fillStyle='#8b7fd1';ctx.fillRect(x,y+2,2,(h-20)/8-6);}}return tr('标准单元与金属连线（示意）');}
  // lines and spaces at pitch 2·CD; window shows 6 pitches; edge noise ∝ photon shot noise, exaggerated ×10
  const pitch=2*lab.cd,span=pitch*6,s=(w-20)/span,amp=lab.cd*lab.ph.noise*10;ctx.fillStyle='#1a1f3c';ctx.fillRect(10,10,w-20,h-30);
  for(let k=0;k<6;k++){ctx.fillStyle='#a796ff';ctx.beginPath();const x0=10+(k*pitch+pitch/4)*s,x1=x0+lab.cd*s;let e0=0,e1=0;const pts=[];
    for(let y=10;y<=h-20;y+=3){e0=e0*.6+(r()-.5)*amp*s;e1=e1*.6+(r()-.5)*amp*s;pts.push([x0+e0,x1+e1,y]);}
    ctx.moveTo(pts[0][0],pts[0][2]);for(const p of pts)ctx.lineTo(p[0],p[2]);for(const p of [...pts].reverse())ctx.lineTo(p[1],p[2]);ctx.fill();}
  ctx.fillStyle='#e8eaf6';ctx.fillRect(14,h-14,20*s,2);ctx.font='10px monospace';ctx.fillText('20 nm',18+20*s,h-9);
  return tr(`线宽 {0} nm · 边缘起伏放大 10 倍（示意）`, fmt(lab.cd,1));
}
function drawWafer(c,done,mode){
  const x=c.getContext('2d'),w=c.width,R=w/2-2,s=R/150;x.fillStyle='#565a72';x.fillRect(0,0,w,w);x.fillStyle='#6f7590';x.beginPath();x.arc(w/2,w/2,R,0,7);x.fill();
  FIELDS_NXE.forEach((f,i)=>{const k=clamp(done-i);if(k<=0&&mode==='measure')return;x.fillStyle=k>0?`rgba(${120+i%3*14},${96+(i%5)*8},${210},${.35+.6*k})`:'rgba(255,255,255,.05)';const fx=w/2+(f.u-16.5)*s,fy=w/2+(f.v-13)*s;x.fillRect(fx+1,fy+1,33*s-2,26*s-2);
    if(k>0){x.strokeStyle='rgba(220,210,255,.35)';for(let j=1;j<4;j++){x.beginPath();x.moveTo(fx+1,fy+j*26*s/4);x.lineTo(fx+33*s-1,fy+j*26*s/4);x.stroke();}}});
  if(mode==='measure'){x.strokeStyle='#e8a33a';x.lineWidth=2;for(const [a,b] of [[-100,0],[100,0],[0,-100],[0,100]]){x.beginPath();x.moveTo(w/2+a*s-6,w/2+b*s);x.lineTo(w/2+a*s+6,w/2+b*s);x.moveTo(w/2+a*s,w/2+b*s-6);x.lineTo(w/2+a*s,w/2+b*s+6);x.stroke();}}
  x.fillStyle='#565a72';x.fillRect(w/2-10,w-6,20,6);
}

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#section,.params button,.params input').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.88;renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();scene.background=new T.Color(0x171c1f);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.85;env.dispose();pmrem.dispose();
  const camera=new T.PerspectiveCamera(32,1,.02,2000);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.3;controls.maxDistance=600;
  const hemi=new T.HemisphereLight(0xeef2f6,0x3a3a40,.85);scene.add(hemi);
  const sun=new T.DirectionalLight(0xfff4e6,2.2);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03;scene.add(sun);scene.add(sun.target);
  const rim=new T.DirectionalLight(0x9cb4ff,1.0);rim.position.set(-9,6,-9);scene.add(rim);
  const fill=new T.DirectionalLight(0xffeedd,.7);fill.position.set(3,2,10);scene.add(fill);
  const inner=new T.PointLight(0xd9dcff,0,6,1.6);scene.add(inner);
  const plasmaLight=new T.PointLight(0xb08cff,0,2.2,2);plasmaLight.position.set(...P0,.1);scene.add(plasmaLight);

  const sc=createScanner();scene.add(sc.root);
  const light=createLight();scene.add(light.group);
  const fab=createFab();scene.add(fab.root);
  const cmp=createCompare();scene.add(cmp.root);
  const microCtx=$('micro-canvas').getContext('2d');

  let mode='exterior',p=0,playing=false,section=false,selected='source',speed=1,raf=0,last=0,settle=0,visible=!document.hidden,inView=true,viewHeight=4,cameraTween=null,dark=false,lastAuto=null,animTime=0,view='iso',waferKey='',microKey='';
  const params={...DEFAULT_PARAMS};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  $('geometry-count').textContent=tr(`{0} 个建模零件 · {1} 块分面镜片 · {2} 面多层膜反射镜`, sc.stats.parts.toLocaleString(), sc.stats.facets, sc.stats.mirrors);
  const labelEls=new Map();
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const h=viewHeight*Math.max(1,1.25/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*camera.position.distanceTo(controls.target))));camera.updateProjectionMatrix();request();}
  const live=()=>playing||['light','scan','lab','source'].includes(mode)||(mode==='exterior'&&sample(mode,p).subfab>.5);
  function frame(now){raf=0;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
    if(!reduced.matches||playing)animTime+=dt*speed;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);}
    draw(false);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||(live()&&!reduced.matches))&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const cut=()=>section||['light','source','scan','lab'].includes(mode);
  function autoFrame(pose){
    const a=Math.max(1.25,camera.aspect||1.6);
    if(mode==='exterior'){const k=pose.subfab;return {target:new T.Vector3(.2,lerp(1.5,-1.6,k),0),h:Math.max(lerp(5.4,7.4,k),lerp(12.5,11,k)/a)};}
    if(mode==='explode'){const e=pose.explode;return {target:new T.Vector3(0,lerp(1.6,.4,e),lerp(0,1.2,e)),h:Math.max(lerp(4.4,9.6,e),lerp(9.4,14,e)/a)};}
    if(mode==='light')return {target:new T.Vector3(1.3,1.75,0),h:Math.max(3.5,6.4/a)};
    if(mode==='source')return {target:new T.Vector3(2.85,1.45,.3),h:Math.max(2.6,3.7/a)};
    if(mode==='scan')return {target:new T.Vector3(-.9,2.15,0),h:Math.max(2.9,4.2/a)};
    if(mode==='lab'){const z=pose.zoom;return {target:new T.Vector3(lerp(-.9,-.58,z),lerp(1.75,1.31,z),.05),h:Math.max(lerp(2.4,.9,z),lerp(3.4,1.3,z)/a)};}
    const s=pose.show;if(s[2]>=.5)return {target:new T.Vector3(-8,0,-40),h:Math.max(62,110/a)};
    return {target:new T.Vector3(3,2.0,0),h:Math.max(10,38/a)};
  }
  function applyAuto(force=false){
    if(lastAuto==='manual'&&!force)return;
    const a=autoFrame(sample(mode,p,params)),key=a.target.toArray().map(v=>v.toFixed(2)).join()+a.h.toFixed(2);
    if(!force&&key===lastAuto)return;const prev=lastAuto;lastAuto=key;if(cameraTween)return;
    const dir=camera.position.clone().sub(controls.target).normalize();
    if(mode==='compare'&&prev&&Math.abs(a.h-viewHeight)>20){aim('iso',reduced.matches);return;}
    controls.target.copy(a.target);camera.position.copy(a.target).addScaledVector(dir,a.h*2.2);viewHeight=a.h;resize();
  }
  function dirFor(v){
    const cutView=['light','source','scan','lab'].includes(mode),ship=mode==='compare'&&sample(mode,p).show[2]>=.5;
    return ({iso:cutView?(mode==='lab'?[.25,.14,1.7]:mode==='light'?[.3,.22,1.8]:mode==='scan'?[-.2,.18,1.8]:[.25,.16,1.8]):ship?[.35,.75,1.2]:mode==='exterior'&&sample(mode,p).subfab>.5?[.9,.12,1.5]:[.85,.42,1.55],front:[0,.1,1.8],side:[1.8,.12,.05],top:[.02,1.8,.35],back:[-.4,.25,-1.8]})[v];
  }
  function aim(v='iso',immediate=false){
    view=v;const a=autoFrame(sample(mode,p,params)),end=a.target.clone().add(new T.Vector3(...dirFor(v)).normalize().multiplyScalar(a.h*2.2));
    lastAuto=a.target.toArray().map(x=>x.toFixed(2)).join()+a.h.toFixed(2);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===v));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));last=0;request();}
  function select(key){selected=key;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});sc.select(mode==='exterior'||mode==='explode'?key:null);request();}
  // stage poses: the scan model in scan mode, a free-running loop in the lab, parked otherwise
  function stagePose(pose){
    let s=null;if(mode==='scan')s=pose.scan;else if(mode==='lab'&&!reduced.matches){const th=throughput(params.power,params.dose,.33);s=scanState(animTime%th.tWafer,params.power,params.dose);}
    if(!s)return {stage:{},done:FIELDS_NXE.length,scanning:false};
    return {stage:{chucks:chuckPositions(s),reticle:s.reticle/1000,robot:Math.sin(s.swap*Math.PI)*1.1},done:s.done,scanning:s.scanning};
  }
  let readoutKey='';
  function draw(full=true){
    const pose=sample(mode,p,params),m=MODES[mode];
    setSection(cut()&&mode!=='compare');
    // scene composition per mode
    const sp=stagePose(pose);
    sc.root.visible=true;sc.root.position.x=0;
    sc.update(pose,{stage:sp.stage,shellHidden:cut()&&mode!=='exterior'||mode==='explode'});
    sc.systems.laser.visible=mode==='exterior'||mode==='explode';
    fab.root.visible=(mode!=='compare'||pose.show[2]<.5)&&!(mode==='explode'&&pose.explode>.3);fab.update(mode==='exterior'?pose.subfab:mode==='explode'?Math.min(1,pose.explode*1.5):0);
    fab.floor.visible=fab.slab.visible=mode!=='explode'||pose.explode<.66;
    cmp.root.visible=mode==='compare';if(mode==='compare')cmp.update(pose);
    light.update({mode,pose,time:animTime,scanning:sp.scanning});
    const k0=Math.round(sp.done*4)/4,wk=mode+k0;if(wk!==waferKey){waferKey=wk;drawWafer(sc.chucks[0].tex.c,sp.done,'expose');sc.chucks[0].tex.t.needsUpdate=true;drawWafer(sc.chucks[1].tex.c,0,'measure');sc.chucks[1].tex.t.needsUpdate=true;}
    plasmaLight.intensity=mode==='light'?pose.reveal[0]*2:mode==='source'?pose.drop.plasma*4+.4:mode==='scan'||mode==='lab'?1.2:0;
    inner.intensity=cut()&&mode!=='compare'?7:0;inner.position.set(mode==='scan'||mode==='lab'?-1:mode==='source'?2.8:.6,2.6,1.4);
    // lighting and background
    scene.background=new T.Color(mode==='compare'&&pose.show[2]>=.5?0x1d2327:0x171c1f);
    if(mode==='compare'&&pose.show[2]>=.5){sun.position.set(40,80,60);sun.target.position.set(-8,0,-40);Object.assign(sun.shadow.camera,{left:-130,right:130,top:130,bottom:-130,near:1,far:300});}
    else if(mode==='compare'){sun.position.set(14,18,14);sun.target.position.set(1,1,0);Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:1,far:80});}
    else{sun.position.set(5,10,8);sun.target.position.set(0,1.2,0);Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:40});}
    sun.shadow.camera.updateProjectionMatrix();
    // text
    const phase=m.phases[pose.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit_='',note='',rows=null,title='',foot='',chart=null;
    if(mode==='exterior'){label=tr('整机重量');value=tr(`约 {0}`, PUBLIC.massNXE);unit_=tr('吨');note=tr(`NXE:3600D · Wikipedia；{0} 个零件`, fmt(PUBLIC.parts,0));
      if(pose.phase===2){title=tr('楼下机房 · CO₂ 驱动激光');rows=[[tr('放大级数'),tr(`{0} 级`, PUBLIC.laserStages)],[tr('功率放大'),tr(`> {0} 倍`, fmt(PUBLIC.laserGain,0))],[tr('输出功率'),tr(`最高约 {0} kW`, PUBLIC.laserKW)],[tr('波长'),tr(`{0} µm（红外）`, PUBLIC.laserUm)],[tr('整机耗电'),tr(`约 {0} MW`, fmt(PUBLIC.electricKW/1000,2))]];foot=tr('放大级数、增益、功率出自 TRUMPF；耗电为 NXE:3400C（Wikipedia）');}}
    if(mode==='explode'){label=tr('拆解进度');value=Math.round(pose.explode*100);unit_='%';note=tr('8 个系统 · 点击部件查看说明');}
    if(mode==='light'){const bb=lightBudget(params.power),st=bb.stations;label=tr('到达晶圆的功率');value=fmt(bb.wafer,1);unit_='W';note=tr(`中间焦点 {0} W · 透过率 {1}%`, params.power, fmt(bb.transmission*100,1));
      title=tr(`光的预算 · 每面镜子反射约 {0}%`, PUBLIC.reflect*100);rows=[[tr('中间焦点'),`${fmt(st[0].power,0)} W`],[tr('照明系统后'),`${fmt(st[4].power,1)} W`],[tr('掩模反射后'),`${fmt(st[5].power,1)} W`],[tr('投影物镜后'),`${fmt(bb.wafer,1)} W`],[tr('反射次数'),tr(`{0} 次`, st.length-1)],[tr('照向掩模的角度'),`${fmt(chiefRayDeg(),1)}°`]];
      foot=tr('反射率 70% 与 6° 入射出自 Wikipedia；镜子数为本页取值（照明 4 + 掩模 + 投影 6）');chart='budget';}
    if(mode==='source'){const d=pose.drop,tm=d.t-DROP.mainDelay,tt=Math.abs(tm)<.2?tr(`主脉冲 {0}{1} ns`, tm<0?'−':'+', fmt(Math.abs(tm)*1000,0)):`t = ${fmt(d.t,2)} µs`;label=tr('锡滴形状');value=fmt(d.target?d.diam:0,0);unit_='µm';note=`${tt} · ${d.label}`;
      title=tr(`一颗锡滴的 {0} 微秒`, fmt(DROP.period,0));rows=[[tr('时间'),tt],[tr('锡滴直径'),tr(`约 {0} µm`, PUBLIC.dropletUm)],[tr('飞行速度'),`${PUBLIC.dropletSpeed} m/s`],[tr('相邻锡滴间距'),`${fmt(DROP.spacingMM,1)} mm`],[tr('每秒'),tr(`{0} 颗 × 2 枪`, fmt(PUBLIC.dropletRate,0))],[tr('等离子体'),d.plasma>.05?tr(`约 {0} 万 K`, fmt(PUBLIC.plasmaK/1e4,0)):'—']];
      foot=tr('直径、速度、频率、温度出自 ASML 与 Wikipedia；薄饼大小与脉冲间隔为示意');}
    if(mode==='scan'){const s=pose.scan,th=s.th;label=tr('已曝光');value=`${Math.min(th.fields,Math.floor(s.done+(s.active?0:0)))} / ${th.fields}`;unit_=tr('场');note=tr(`{0} s · 一片约 {1} s → {2} 片/小时`, fmt(s.t,1), fmt(th.tWafer,1), fmt(th.wph,0));
      title=s.active?tr(`第 {0} 场 · {1}`, s.field+1, s.scanning?tr('扫描中'):tr('步进')):tr('换台');rows=[[tr('晶圆扫描速度'),`${fmt(th.vWafer,2)} m/s`],[tr('掩模速度（4×）'),`${fmt(th.vWafer*4,2)} m/s`],[tr('每场曝光'),`${fmt(th.tExpose*1000,0)} ms`],[tr('每场步进'),`${fmt(th.tStep*1000,0)} ms`],[tr('每片晶圆'),`${fmt(th.tWafer,1)} s`],[tr('每小时'),tr(`{0} 片`, fmt(th.wph,0))]];
      foot=tr('96 场与 220 片/小时出自 ASML；步进时间按此反推，缝宽与换台时间为示意');}
    if(mode==='lab'){const L=pose.lab;label=tr('线宽');value=fmt(L.cd,1);unit_='nm';note=`k₁ ${fmt(K1,2)} · λ ${PUBLIC.lambda} nm / NA ${L.na}`;
      title=`NA ${L.na} · ${params.dose} mJ/cm² · ${params.power} W`;rows=[[tr('分辨率 CD'),`${fmt(L.cd,1)} nm`],[tr('焦深（示意）'),`${fmt(L.dof,0)} nm`],[tr('每个线宽方格的光子'),tr(`{0} 个`, fmt(L.ph.n,0))],[tr('光子数起伏'),`±${fmt(L.ph.noise*100,1)}%`],[tr('到达晶圆'),`${fmt(L.th.powerWafer,1)} W`],[tr('每小时'),tr(`{0} 片{1}`, fmt(L.th.wph,0), L.th.limited==='stage'?tr('（受工件台限速）'):'')]];
      foot=L.na>.4?tr(`High-NA：8 面投影镜、半场 26 × 16.5 mm；官方 175 片/小时需要约 {0} W（本页模型）`, fmt(powerFor(PUBLIC.wphEXE5200,PUBLIC.doseEXE5200,PUBLIC.naEXE),0)):tr('k₁ 按 ASML 的 13 nm 标定；产能为本页模型');chart='dose';}
    if(mode==='compare'){const s=pose.show;
      if(s[2]<.5){label=tr('最细线宽');value=GENERATIONS.map(g=>g.cd).join(' → ');unit_='nm';note='DUV → EUV → High-NA';title=tr('三代光刻机');rows=GENERATIONS.map(g=>[g.model,`${g.lambda} nm → ${g.cd} nm`]).concat([[tr('数值孔径'),GENERATIONS.map(g=>g.na).join(' / ')],[tr('High-NA 重量'),tr(`约 {0} 吨`, PUBLIC.massEXE)]]);foot=tr('DUV 为 ArF 浸没式（NXT 系列）；机身尺寸为示意');}
      else{label=tr('一台 NXE 的运输');value=PUBLIC.containersNXE;unit_=tr('个集装箱');note=tr(`{0} 架波音 747 · 约 {1} 吨`, PUBLIC.planesNXE, PUBLIC.massNXE);title=tr('拆开运输');rows=[[tr('NXE 集装箱'),tr(`{0} 个`, PUBLIC.containersNXE)],[tr('NXE 货机'),tr(`{0} 架 747`, PUBLIC.planesNXE)],[tr('High-NA 木箱'),tr(`{0}+ 个`, PUBLIC.cratesEXE)],[tr('High-NA 集装箱'),tr(`{0} 个 · {1} 辆卡车`, PUBLIC.containersEXE, PUBLIC.trucksEXE)],[tr('价格'),tr(`约 {0} / {1} 百万美元`, PUBLIC.priceNXE, PUBLIC.priceEXE)]];foot=tr('NXE 运输与价格出自 Wikipedia；High-NA 出自 Intel 新闻稿；排布为示意');}}
    $('readout').hidden=!rows;if(rows){const key=title+rows.join();if(key!==readoutKey){readoutKey=key;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit_}</small>`;$('state-note').textContent=note;
    $('chart').hidden=!chart;
    const ck=chart+params.power+params.dose;if(chart&&$('chart').dataset.kind!==ck){$('chart').dataset.kind=ck;$('chart').innerHTML=chart==='budget'?budgetChart(lightBudget(params.power)):doseChart(params.power);}
    if(chart==='dose'){const x=14+(params.dose-10)/70*292;$('chart-cursor').setAttribute('x1',x);$('chart-cursor').setAttribute('x2',x);}
    $('params').hidden=!['light','scan','lab'].includes(mode);$('na-seg').hidden=mode!=='lab';$('dose-wrap').hidden=mode==='light';
    $('micro').hidden=mode!=='lab';if(mode==='lab'){const mk=pose.phase+'|'+params.na+'|'+params.dose+'|'+params.power;if(mk!==microKey){microKey=mk;$('micro-cap').textContent=drawMicro(microCtx,300,190,pose.zoom,pose.lab);}}
    const titles={exterior:[tr('一排白色柜子，装着最复杂的机器。'),tr('柜门后面：真空腔、光路和工件台'),tr('光源的“力气”来自楼下')],explode:[tr('一排白色柜子，装着最复杂的机器。'),tr('光源与照明先分开'),tr('掩模台向上、物镜向前、工件台向下'),tr('八个系统各管一件事')],light:m.phases,source:m.phases,scan:m.phases,lab:[tr('一片晶圆：96 个曝光场'),tr('一颗芯片'),tr('标准单元与连线'),tr('最细的线：k₁ · λ / NA')],compare:['DUV → EUV → High-NA',tr('同一比例：High-NA 像一辆双层巴士'),tr('一台 EUV：40 个集装箱、3 架 747')]};
    $('scene-title').textContent=titles[mode][pose.phase];
    if(full){applyAuto();request();}else applyAuto();
  }
  const W=(x,y,z=0)=>new T.Vector3(x,y,z);
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],pose=sample(mode,p,params),narrow=box.width<700;
    if(mode==='explode'&&pose.labels>.02)for(const k of Object.keys(SYSTEMS))want.push({id:k,text:SYSTEMS[k].title,pos:sc.anchor(k),op:pose.labels,kind:k===selected?'sel':''});
    if(mode==='exterior'&&pose.subfab>.5)want.push({id:'lz',text:tr('CO₂ 激光放大器（楼下机房）'),pos:W(3.2,LASER.subfab+2.3,.6),op:1,kind:'sel'},{id:'ld',text:tr('光束传输管道'),pos:W(LASER.x,-2.6,0),op:1,kind:''});
    if(mode==='light'){const r=pose.reveal,bb=lightBudget(params.power).stations,pw=k=>{const s=bb.find(b=>b.key===k);return s?` · ${fmt(s.power,s.power<10?1:0)} W`:'';};
      const lab=[[0,'pl',tr('锡等离子体'),W(...P0)],[1,'col',tr('椭球收集镜'),W(3.3,.6,0)],[1,'if',tr('中间焦点')+pw('if'),W(...IF)]];
      for(const o of OPTICS.slice(1)){const ph=o.key==='mask'?3:o.sys==='illuminator'?2:o.key==='wafer'?5:4;lab.push([ph,o.key,o.key==='wafer'?tr(`晶圆 · {0} W`, fmt(lightBudget(params.power).wafer,1)):o.title+(o.key==='mask'||o.key==='m6'?pw(o.key):''),W(...o.at)]);}
      for(const [ph,id,text,pos] of lab)if(r[ph]>.4&&(!narrow||ph===pose.phase))want.push({id,text,pos,op:Math.min(1,(r[ph]-.4)*2.5),kind:ph===pose.phase?'sel':''});}
    if(mode==='source'){const d=pose.drop,c=W(...MAG.center),s=MAG.scale;
      want.push({id:'mg',text:tr(`放大 {0} 倍`, DROP.magnify),pos:c.clone().add(W(-MAG.w/2+.02,MAG.h/2-.02,0)),op:1,kind:''},{id:'sb',text:'100 µm',pos:c.clone().add(W(-MAG.w/2+.08+100*s,-MAG.h/2+.07,0)),op:1,kind:''});
      if(!narrow)want.push({id:'gen',text:tr('锡滴发生器'),pos:W(P0[0]+.3,P0[1]+.42,0),op:1,kind:''},{id:'col',text:tr('椭球收集镜'),pos:W(3.32,.62,0),op:1,kind:''},{id:'if',text:tr('中间焦点'),pos:W(...IF),op:1,kind:''});
      const tm=d.t-DROP.mainDelay,x=tm*PUBLIC.dropletSpeed*s;
      if(d.phase===2)want.push({id:'pk',text:tr(`薄饼 Ø {0} µm`, fmt(d.diam,0)),pos:c.clone().add(W(x,.1,0)),op:1,kind:'sel'});
      if(d.phase===1||d.t>=0&&d.t<.35)want.push({id:'pp',text:tr('预脉冲'),pos:c.clone().add(W(x+.2,-.18,0)),op:1,kind:'sel'});
      if(d.main)want.push({id:'mp',text:tr('主脉冲 CO₂ 10.6 µm'),pos:c.clone().add(W(.22,-.22,0)),op:1,kind:'sel'});
      if(d.plasma>.2)want.push({id:'pz',text:tr('等离子体 约 50 万 K'),pos:c.clone().add(W(.08,.12,0)),op:1,kind:'sel'});
      if(d.euv>.2)want.push({id:'eu',text:tr('13.5 nm 极紫外光'),pos:c.clone().add(W(-.3,.25,0)),op:1,kind:''});}
    if(mode==='scan'){const s=pose.scan;want.push({id:'rt',text:tr('掩模台 · 4 倍速反向'),pos:W(.2+s.reticle/1000,2.95,0),op:1,kind:s.scanning?'sel':''},{id:'ex',text:tr('曝光中的晶圆'),pos:W(STAGE.expose[0]+.1,1.32,0),op:1,kind:s.scanning?'sel':''});
      if(!narrow)want.push({id:'ms',text:tr('测量中的下一片'),pos:W(STAGE.measure[0],1.33,0),op:1,kind:''},{id:'al',text:tr('对准与调平传感器'),pos:W(STAGE.measure[0]+.15,1.7,0),op:1,kind:''},{id:'po',text:tr('投影物镜（6 面镜）'),pos:W(-1.3,2.4,0),op:1,kind:''});}
    if(mode==='lab'&&pose.zoom<.4)want.push({id:'sl',text:tr('曝光缝 26 mm'),pos:W(STAGE.expose[0],1.31,0),op:1,kind:'sel'});
    if(mode==='compare')cmp.anchors(pose).forEach((a,i)=>want.push({id:'k'+i,text:a.text,pos:a.pos,op:1,kind:a.kind}));
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      if(el.textContent!==w.text)el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={exterior:tr('外形按 ASML 官方渲染图 · 尺寸为估算 · 楼下布局为示意'),explode:tr('分离距离为示意 · 点击部件查看说明'),light:tr('前半已剖开 · 光路按官方剖视图重建 · EUV 不可见，紫色为示意'),source:tr('锡滴、频率、温度有依据 · 时间按段慢放 · 薄饼大小为示意'),scan:tr('实时播放 · 96 场与 220 片/小时有依据 · 步进时间为反推'),lab:tr('分辨率按 ASML 标定 · 产能与光子噪声为本页模型'),compare:tr('同一比例 · DUV 与 High-NA 机身为示意')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-kicker').textContent=MODES[key].en+' / NXE:3800E';$('scene-note').textContent=notes[key];
    const forced=['light','source','scan','lab'].includes(key);$('section').disabled=forced||key==='compare';$('section').checked=forced?true:section;
    select(selected);draw();aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='explode')switchMode('explode',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  function setParams(next){Object.assign(params,next);document.querySelectorAll('[data-na]').forEach(b=>{const on=+b.dataset.na===params.na;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
    $('dose').value=params.dose;$('dose-value').textContent=params.dose;$('power').value=params.power;$('power-value').textContent=params.power;draw();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>select(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  document.querySelectorAll('[data-na]').forEach(b=>b.onclick=()=>setParams({na:+b.dataset.na}));$('dose').oninput=e=>setParams({dose:Number(e.target.value)});$('power').oninput=e=>setParams({power:Number(e.target.value)});
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('section').onchange=e=>{section=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=new T.Raycaster(),ndc=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect();return new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1);};
  // with the section open, hits on the removed front are ignored
  const keep=h=>!cut()||h.point.z<=CUT_Z+.001;
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(mode==='compare'||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;ray.setFromCamera(ndc(e.clientX,e.clientY),camera);const hit=ray.intersectObjects(sc.pickable.filter(vis),false).filter(keep)[0];if(hit?.object.userData.system)select(hit.object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const pose=sample(mode,p,params);return {mode,progress:p,playing,section:cut(),selected,params:{...params},pose,camera:camera.position.toArray(),target:controls.target.toArray(),stats:{...sc.stats},render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,beams:light.segs.filter(s=>s.mesh.visible).length,magnifier:light.magnifier.group.visible,labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent)};}
  window.asmlEuv={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,params:setParams,section:v=>{$('section').checked=v;$('section').onchange({target:{checked:v}});},
    bounds:()=>{sc.root.updateMatrixWorld(true);const b=new T.Box3();sc.shell.traverse(o=>{if(o.isMesh&&vis(o))b.union(new T.Box3().setFromObject(o,true));});return {min:b.min.toArray(),max:b.max.toArray()};},
    pick:(cx,cy)=>{ray.setFromCamera(ndc(cx,cy),camera);return ray.intersectObjects(sc.pickable.filter(vis),false).filter(keep).slice(0,3).map(h=>({system:h.object.userData.system,point:h.point.toArray().map(v=>+v.toFixed(2))}));},
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    camera:(pos,target,h)=>{cameraTween=null;camera.position.set(...pos);controls.target.set(...target);viewHeight=h;lastAuto='manual';resize();request();},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldSection=section;
      mode='light';p=1;draw();sc.select(null);labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(3.6,3.3,6.4);camera.lookAt(.55,1.75,0);camera.aspect=3840/1800;camera.fov=30;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;sc.select(selected);p=oldP;section=oldSection;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  switchMode('exterior',.05);select('source');resize();request();
}
