import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createUnit,createMaterials} from './model.js';
import {createSite,createNeighbours,createCompare} from './site.js';
import {PUBLIC,SYSTEMS,MODES,LAYOUT,MODULES,HERO_MODULE,SITE,DAY,SAFETY,COMPARE,CONFIGS,DEFAULT_PARAMS,sample,clamp,lerp,smooth,cellCount,unitKwh,moduleKwh,cellWh,cellMassKg,cellMassShare,kwhPerM2,workState,workPlan,cycleEfficiency,gridState,solarAt,demandAt,clock,homes,heatKw,oneWay} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static readouts and comparisons come from the same pure model as the 3D scene.
const c4=CONFIGS['4h'],full=workState(.8,{config:'4h',ambient:25});
$('f-e').innerHTML=`${fmt(PUBLIC.e4h,0)} <small>kWh</small>`;$('f-cells').innerHTML=tr(`{0} <small>颗</small>`, fmt(cellCount,0));
$('f-mass').innerHTML=`${fmt(PUBLIC.massKg/1000,1)} <small>t</small>`;$('f-mass-note').textContent=tr(`电芯约占 {0}%（推算）`, Math.round(cellMassShare*100));
$('p-kwh').textContent=`${fmt(unitKwh/1000,2)} MWh`;$('p-cell').textContent=tr(`约 {0} Wh`, fmt(cellWh,0));$('p-unit').textContent=`${fmt(unitKwh,0)} kWh`;$('p-diff').textContent=`${fmt(Math.abs(PUBLIC.e4h-unitKwh)/PUBLIC.e4h*100,2)}%`;
$('p-amps').textContent=tr(`约 {0} A`, fmt(full.amps,0));$('p-c').textContent=`${fmt(full.cRate,2)} C`;$('p-heat').textContent=`${fmt(full.heatKw,0)} kW`;$('p-mass').textContent=`${fmt(cellMassKg/1000,1)} t`;
$('p-rise').textContent=`${fmt(full.heatKw*full.plan.discharge*3600/(cellMassKg*1),0)} °C`;$('p-acre').textContent=`${fmt(PUBLIC.megablockPerAcreMWh*1000/4046.86,0)} kWh/m²`;
const dens=COMPARE.filter(c=>/^mp/.test(c.key)).map(c=>({...c,v:kwhPerM2(c.kwh,c.w,c.d)})),maxD=Math.max(...dens.map(b=>b.v));
$('bars').innerHTML=dens.map(b=>`<div class="bar ${b.key==='mp2xl'?'hero':''}"><div class="bar-label"><strong>${b.title}</strong><span>${fmt(b.w,2)} × ${fmt(b.d,2)} m · ${fmt(b.kwh,0)} kWh</span></div><div class="bar-track"><i style="width:${b.v/maxD*100}%"></i></div><div class="bar-value">${fmt(b.v,0)} <small>kWh/m²</small><em>${b.basis}</em></div></div>`).join('');

// Grid-day chart (SVG, drawn once; a cursor follows the hour).
function chartSVG(){
  const w=320,h=128,px=hh=>8+hh/24*(w-16),py=v=>h-18-v*(h-34),line=f=>Array.from({length:97},(_,i)=>{const hh=i/4;return `${i?'L':'M'}${px(hh).toFixed(1)},${py(f(hh)).toFixed(1)}`;}).join('');
  const bat=Array.from({length:97},(_,i)=>{const hh=i/4,g=gridState(hh);return `${i?'L':'M'}${px(hh).toFixed(1)},${(h/2+18-g.mw/SITE.mw*22).toFixed(1)}`;}).join('');
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="8" y="11" class="ct">电网负荷 · 光伏 · 储能站功率（形状示意）</text>
  <path d="{2}L{3},{4}L{5},{6}Z" class="solar"/><path d="{7}" class="demand"/><path d="{8}" class="net"/>
  <line x1="8" x2="{9}" y1="{10}" y2="{11}" class="zero"/><path d="{12}" class="bat"/>
  {13}<line id="chart-cursor" x1="0" x2="0" y1="14" y2="{14}" class="cursor"/>
  <text x="{15}" y="24" class="lg l1" text-anchor="end">— 负荷</text><text x="{16}" y="35" class="lg l2" text-anchor="end">— 扣除光伏后</text><text x="{17}" y="46" class="lg l3" text-anchor="end">— 储能站（上放下充）</text></svg>`, w, h, line(h0=>solarAt(h0)*.75), px(24), py(0), px(0), py(0), line(demandAt), line(h0=>demandAt(h0)-.75*solarAt(h0)), w-8, h/2+18, h/2+18, bat, [0,6,12,18,24].map(t=>`<text x="${px(t)}" y="${h-4}" class="ax">${t}:00</text>`).join(''), h-14, w-8, w-8, w-8);
}
$('chart').innerHTML=chartSVG();

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#section,.params button,.params input').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();scene.background=new T.Color(0x171d20);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.85;env.dispose();pmrem.dispose();
  const camera=new T.PerspectiveCamera(32,1,.05,4000);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.8;controls.maxDistance=1500;
  const hemi=new T.HemisphereLight(0xe6edf2,0x3a3430,.8);scene.add(hemi);
  const sun=new T.DirectionalLight(0xfff1de,2.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03;scene.add(sun);scene.add(sun.target);
  const rim=new T.DirectionalLight(0x9cc4ff,1.0);rim.position.set(-14,6,-12);scene.add(rim);
  const fill=new T.DirectionalLight(0xffe9cf,.75);fill.position.set(6,2,14);scene.add(fill);
  const bayLight=new T.PointLight(0xfff0d8,0,9,1.6);scene.add(bayLight);
  const sparkLight=new T.PointLight(0xffa040,0,6,2);scene.add(sparkLight);

  const M=createMaterials();
  const mach=createUnit(M);scene.add(mach.root);
  const floor=new T.Mesh(new T.CircleGeometry(40,64),new T.ShadowMaterial({opacity:.35}));floor.rotation.x=-Math.PI/2;floor.position.y=-.221;floor.receiveShadow=true;scene.add(floor);
  const grid=new T.GridHelper(60,60,0x3b4648,0x262e31);grid.position.y=-.22;scene.add(grid);
  const site=createSite(M);scene.add(site.root);
  const nb=createNeighbours(M);scene.add(nb.root);
  const cmp=createCompare(M);scene.add(cmp.root);
  // gas inside the initiating bay and the plume above the vents (visual layer for the safety mode)
  const heroCol=LAYOUT.cols[MODULES[HERO_MODULE].bay],gasN=420,gasPts=new Float32Array(gasN*3),plumeN=600,plumePts=new Float32Array(plumeN*3),seeds=[];
  for(let i=0;i<gasN;i++){gasPts.set([heroCol.x0+.05+Math.random()*(heroCol.w-.1),.3+Math.random()*1.95,-.7+Math.random()*1.4],i*3);}
  for(let i=0;i<plumeN;i++)seeds.push([Math.random(),Math.random(),Math.random()]);
  const dot=new T.CanvasTexture((()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return c;})());
  const pmat=c=>new T.PointsMaterial({color:c,map:dot,size:.12,transparent:true,opacity:0,depthWrite:false,sizeAttenuation:true});
  const gas=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(gasPts,3)),pmat(0xb9b2a4));scene.add(gas);
  const plume=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(plumePts,3)),pmat(0x9b948a));plume.material.size=.3;scene.add(plume);

  let mode='exterior',p=0,playing=false,section=false,selected='modules',speed=1,raf=0,last=0,settle=0,visible=!document.hidden,inView=true,viewHeight=5,cameraTween=null,dark=false,lastAuto=null,animTime=0;
  const params={...DEFAULT_PARAMS};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  $('geometry-count').textContent=tr(`{0} 个建模零件 · {1} 个模组 · {2} 颗电芯`, mach.stats.parts.toLocaleString(), mach.stats.modules, mach.stats.cells.toLocaleString());
  const labelEls=new Map();
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const h=viewHeight*Math.max(1,1.25/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*camera.position.distanceTo(controls.target))));camera.updateProjectionMatrix();request();}
  function frame(now){raf=0;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
    if(playing){animTime+=dt*speed;p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);draw();}
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0)&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const isUnit=()=>mode==='exterior'||mode==='explode'||mode==='work'||mode==='safety';
  const cut=()=>section||mode==='work'||mode==='safety';
  function autoFrame(pose){
    const a=Math.max(1.25,camera.aspect||1.6); // resize() widens narrow viewports below 1.25 itself
    if(mode==='exterior')return {target:new T.Vector3(0,1.25,0),h:Math.max(3.4,10.4/a)};
    if(mode==='explode')return {target:new T.Vector3(0,lerp(1.25,1.9,pose.explode),lerp(0,1.2,pose.explode)),h:Math.max(lerp(3.4,4.6,pose.explode),lerp(10.4,11.5,pose.explode)/a)};
    if(mode==='work')return {target:new T.Vector3(1.6,1.2,0),h:Math.max(3.6,14/a)};
    if(mode==='safety'){const k=smooth(.7,.82,p);return {target:new T.Vector3(lerp(heroCol.cx,heroCol.cx+.8,k),lerp(MODULES[HERO_MODULE].y,1.6,k),lerp(.5,0,k)),h:lerp(1.9,5,k)};}
    if(mode==='grid')return {target:new T.Vector3(-25,0,4),h:Math.max(48,170/a)};
    const s=pose.show,I=cmp.items,span=(k0,k1)=>[I[k0].x-I[k0].c.w/2-1.5,I[k1].x+I[k1].c.w/2+1.5];
    const r=s[3]>0?span('powerwall','container'):s[1]>0?span('powerwall','mp3'):[-2,1.2],r0=[-2,1.2],l=lerp(r0[0],r[0],s[3]>0?1:s[1]),rr=lerp(r0[1],r[1],s[3]>0?s[3]:s[1]);
    return {target:new T.Vector3((l+rr)/2,lerp(1,1.4,s[1]),lerp(0,-2.5,s[2])),h:Math.max(lerp(2.4,3.6,s[1]),(rr-l)/a*.86)+2*s[2]};
  }
  function applyAuto(force=false){
    const a=autoFrame(sample(mode,p,params)),key=a.target.toArray().map(v=>v.toFixed(2)).join()+a.h.toFixed(2);
    if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const dir=camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(a.target);camera.position.copy(a.target).addScaledVector(dir,a.h*2.2);viewHeight=a.h;resize();
  }
  function dirFor(view){
    if(isUnit())return ({iso:mode==='safety'?[.55,.45,1.6]:[1.05,.5,1.5],front:[0,.12,1.8],side:[1.8,.15,.1],top:[.02,1.8,.35],rear:[-.5,.35,-1.6]})[view];
    if(mode==='grid')return ({iso:[.75,.48,1.3],front:[0,.35,1.8],side:[1.8,.3,.2],top:[.02,1.8,.2],rear:[-.4,.5,-1.6]})[view];
    return ({iso:[.12,.2,1.8],front:[0,.12,1.8],side:[1.8,.2,.4],top:[0,1.8,.4],rear:[-.2,.3,-1.8]})[view];
  }
  function aim(view='iso',immediate=false){
    const a=autoFrame(sample(mode,p,params)),end=a.target.clone().add(new T.Vector3(...dirFor(view)).normalize().multiplyScalar(a.h*2.2));
    lastAuto=a.target.toArray().map(v=>v.toFixed(2)).join()+a.h.toFixed(2);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));last=0;request();}
  function select(key){selected=key;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});mach.select(isUnit()?key:null);request();}
  const sunFor=h=>{const a=(h-6)/12*Math.PI;return {dir:new T.Vector3(Math.cos(a)*-.8,Math.sin(a),.45).normalize(),day:clamp(Math.sin(a)*1.6+.15)};};
  function draw(){
    const pose=sample(mode,p,params),m=MODES[mode],unit=isUnit();
    mach.root.visible=unit;site.root.visible=mode==='grid';nb.root.visible=mode==='safety';cmp.root.visible=mode==='compare';floor.visible=grid.visible=mode==='exterior'||mode==='explode'||mode==='work';
    const w=pose.work,s=pose.safety,g=pose.grid;
    if(unit){
      mach.update(pose,{section:cut(),time:animTime,doorsOpen:false,roofOpen:mode==='safety',cells:mode==='work'||mode==='safety',
        hideInverters:mode==='safety',colorMode:mode==='work'?'soc':mode==='safety'?'temp':null,soc:w?.soc,coolant:w?w.fan:0,coolHeat:w?clamp(w.heatKw/80):0,power:w?Math.sign(w.acKw):0,transformer:mode==='work'});
    }
    if(mode==='grid')site.update(g,animTime);
    if(mode==='compare')cmp.update(pose);
    gas.visible=plume.visible=mode==='safety';
    if(mode==='safety'){gas.material.opacity=s.gas*.55;plume.material.opacity=s.vents*.7*clamp(1.4-(s.tMin-SAFETY.ventAt)/8);
      for(let i=0;i<plumeN;i++){const [a,b,c]=seeds[i],k=(a+animTime*.25)%1,col=LAYOUT.cols.filter(cc=>cc.kind==='bay')[Math.floor(b*8)];plumePts.set([col.cx-.15+c*.3+Math.sin(k*9+b*20)*.15*k,LAYOUT.bodyTop+.05+k*3.2*s.vents,-.45+((i%4)*.32)+Math.cos(k*7+c*10)*.2*k],i*3);}
      plume.geometry.attributes.position.needsUpdate=true;sparkLight.intensity=s.spark?14:0;sparkLight.position.set(heroCol.x0+.1,1.65,0);}
    else sparkLight.intensity=0;
    bayLight.intensity=cut()&&unit?6:0;bayLight.position.set(mode==='safety'?heroCol.cx:0,1.6,1.6);
    // lighting and background per scene
    if(mode==='grid'){const sv=sunFor(g.hour);sun.position.copy(sv.dir).multiplyScalar(200);sun.target.position.set(0,0,0);sun.intensity=2.8*sv.day;hemi.intensity=.25+.6*sv.day;rim.intensity=.2+.6*sv.day;
      scene.background.setRGB(lerp(.04,.3,sv.day),lerp(.06,.4,sv.day),lerp(.11,.5,sv.day),T.SRGBColorSpace);scene.environmentIntensity=.25+.6*sv.day;
      Object.assign(sun.shadow.camera,{left:-130,right:130,top:130,bottom:-130,near:1,far:500});}
    else{sun.position.set(9,14,11);sun.target.position.set(0,1,0);sun.intensity=2.6;hemi.intensity=.8;rim.intensity=1;scene.background.set(mode==='compare'?0x1d2427:0x171d20);scene.environmentIntensity=.85;
      Object.assign(sun.shadow.camera,mode==='compare'?{left:-40,right:40,top:40,bottom:-40,near:1,far:120}:{left:-12,right:12,top:12,bottom:-12,near:1,far:60});
      if(mode==='compare')sun.position.set(cmp.width/2+10,30,25),sun.target.position.set(cmp.width/2,0,0);}
    sun.shadow.camera.updateProjectionMatrix();
    const phase=m.phases[pose.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit_='',note=tr('当前模型状态'),rows=null,title='',foot='';
    if(mode==='exterior'){label=tr('额定功率（4 小时型）');value=fmt(PUBLIC.p4h,0);unit_='kW';note=tr(`可连续放电约 {0} 小时`, fmt(workPlan().discharge,1));}
    if(mode==='explode'){label=tr('拆解进度');value=Math.round(Math.max(pose.explode,pose.trays)*100);unit_='%';note=tr(`模组 {0} 个 · 每模组 {1} 颗电芯`, PUBLIC.modules, 336);}
    if(mode==='work'){const tm={idle:tr('待机'),fans:tr(`风扇 {0}%`, Math.round(w.fan*100)),chiller:tr(`风扇全速 + 压缩机 {0} kW`, fmt(w.compressorKw,1)),heat:tr(`加热器 {0} kW`, fmt(w.heaterKw,1))}[w.mode];
      label=tr('电量');value=Math.round(w.soc*100);unit_='%';note=`${CONFIGS[params.config].title} · ${fmt(w.hours,1)} h`;
      title=tr('单台 · 实时读数');rows=[[tr('交流功率'),w.acKw?`${w.acKw<0?tr('充电'):tr('放电')} ${fmt(Math.abs(w.acKw),0)} kW`:'0 kW'],[tr('储存电量'),`${fmt(w.stored,0)} kWh`],[tr('每模组电流'),`${fmt(w.amps,1)} A · ${fmt(w.cRate,2)} C`],[tr('发热'),`${fmt(w.heatKw,1)} kW`],[tr('热管理'),tm],[tr('计入热管理的往返效率'),`${fmt(cycleEfficiency(params)*100,1)}%`]];
      foot=tr(`功率、电量、往返效率为官方值；热管理设定（冷却液 {0} °C）与散热能力为示意`, 35);}
    if(mode==='grid'){label=tr('储能站电量');value=fmt(g.mwh,0);unit_='MWh';note=tr(`{0} 台 · {1} MW / {2} MWh`, SITE.units, fmt(SITE.mw,0), fmt(SITE.mwh,0));
      title=tr(`电网一天 · {0}`, clock(g.hour));rows=[[tr('储能站功率'),g.mw?`${g.mw<0?tr('充电'):tr('放电')} ${fmt(Math.abs(g.mw),1)} MW`:tr('待命')],[tr('电量'),`${fmt(g.soc*100,0)}%`],[tr('光伏出力（相对）'),`${Math.round(g.sun*100)}%`],[tr('放电时够多少户用'),g.homes?tr(`约 {0} 万户`, fmt(g.homes/1e4,1)):'—']];
      foot=tr('按每户平均约 1.2 kW 估算；负荷与光伏曲线只表示形状');}
    if(mode==='safety'){const hot=Math.max(...s.cells);label=tr('最热电芯');value=fmt(hot,0);unit_='°C';note=tr(`排气温度 {0} °C（测试平均值）`, PUBLIC.ventTempC);
      title=tr(`热失控 · 第 {0} 分钟`, fmt(s.tMin,1));rows=[[tr('热失控电芯'),`${s.runaway} / ${fmt(cellCount,0)}`],[tr('相邻电芯（第 8 颗）'),`${fmt(s.cells[7],0)} °C`],[tr('柜内超压'),`${fmt(s.pressure,1)} kPa`],[tr('泄压口'),s.vents>.5?tr(`{0} 个已打开`, PUBLIC.ventsXL):tr('关闭')],[tr('柜门'),tr('保持关闭')],[tr('相邻机柜'),tr(`{0} °C · 间距 15 cm`, fmt(s.neighbourC,0))]];
      foot=s.tMin<SAFETY.stopAt?tr('前 50 分钟按 UL 9540A 整机测试的描述；温度峰值为示意'):tr('后段为设计场景：测试中泄压口并未打开');}
    if(mode==='compare'){label=tr('同样一块地');value=fmt(kwhPerM2(),0);unit_='kWh/m²';note=tr('Megapack 2 XL，按外形占地');
      title=tr('同一比例 · 比一比');rows=[[tr('相当于 Powerwall 3'),tr(`{0} 台`, fmt(PUBLIC.e4h/13.5,0))],[tr('够美国家庭用一天'),tr(`约 {0} 户`, fmt(homes(PUBLIC.e4h),0))],[tr('Megablock（4 × MP3）'),tr(`约 {0} MWh`, fmt(PUBLIC.megablockKwh/1000,0))],[tr('Moss Landing 一期'),tr(`{0} 台 · {1} MWh`, PUBLIC.mossLandingUnits, PUBLIC.mossLandingMWh)]];foot=tr('家庭用电按美国 EIA 年均约 10,500 kWh 折算');}
    $('readout').hidden=!rows;if(rows){$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit_}</small>`;$('state-note').textContent=note;
    $('chart').hidden=mode!=='grid';if(mode==='grid'){const x=8+g.hour/24*304;$('chart-cursor').setAttribute('x1',x);$('chart-cursor').setAttribute('x2',x);}
    $('params').hidden=mode!=='work';
    if(mode==='exterior')$('scene-title').textContent=pose.phase===0?tr('一个装满电池的白柜子。'):tr('十扇门，全都朝外开。');
    if(mode==='explode')$('scene-title').textContent=[tr('一个装满电池的白柜子。'),tr('屋顶、柜门、模组依次分开'),tr('一个模组：3 层托盘，336 颗电芯'),tr('八个系统各管一件事')][pose.phase];
    if(mode==='work')$('scene-title').textContent=[tr('电网 → 逆变器 → 电芯'),tr('满电，等电网需要'),tr('电芯 → 逆变器 → 电网'),tr('放空了')][pose.phase];
    if(mode==='grid')$('scene-title').textContent=[tr('夜里：待命'),tr('中午：把用不完的太阳能吃进来'),tr('下午：满电等待'),tr('傍晚：太阳落山，它顶上去'),tr('放空，等明天的太阳')][pose.phase];
    if(mode==='safety')$('scene-title').textContent=[tr('加热器把 6 颗电芯推向热失控'),tr('174 °C：电芯排出可燃气体'),tr('热量只多传了 1 颗'),tr('如果可燃气越积越多：火花塞提前点燃'),tr('压力从顶上泄走，柜门保持关闭')][pose.phase];
    if(mode==='compare')$('scene-title').textContent=[tr('墙上的 Powerwall：13.5 kWh'),tr('四代 Megapack，一代比一代装得多'),tr('Megablock：4 台连同变压器出厂'),tr('比一个 40 英尺集装箱还短')][pose.phase];
    applyAuto();request();
  }
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],pose=sample(mode,p,params);
    if(mode==='explode'&&pose.labels>.02)for(const k of Object.keys(SYSTEMS))want.push({id:k,text:SYSTEMS[k].title,pos:mach.anchor(k),op:pose.labels,kind:k===selected?'sel':''});
    if(mode==='work'){const W=LAYOUT.W;for(const [id,t,pos] of [['w1',tr('逆变器 ↔ 交流母线'),new T.Vector3(MODULES[20].x,LAYOUT.modY[2]+.45,.9)],['w2',tr('冷却液 → 屋顶散热器'),new T.Vector3(LAYOUT.cols[4].cx,LAYOUT.bodyTop+.5,0)],['w3',tr('变压器 → 电网'),new T.Vector3(W/2+2.3,1.8,-.2)],['w4',tr(`{0} 个模组的电芯`, PUBLIC.modules),new T.Vector3(MODULES[1].x,LAYOUT.modY[1]+.1,.4)]])want.push({id,text:t,pos,op:1,kind:''});}
    if(mode==='safety'){const s=pose.safety;want.push({id:'s1',text:s.runaway>6?tr('热失控 7 颗，到此为止'):tr('被加热的电芯'),pos:new T.Vector3(heroCol.cx,MODULES[HERO_MODULE].y,.5),op:1,kind:'sel'});
      if(s.tMin>SAFETY.stopAt-2)want.push({id:'s2',text:tr(`火花塞 × {0}`, PUBLIC.sparkers),pos:new T.Vector3(heroCol.x0+.06,1.65,-.55),op:1,kind:''});
      if(s.vents>.2)want.push({id:'s3',text:tr(`顶部泄压口 × {0}`, PUBLIC.ventsXL),pos:new T.Vector3(heroCol.cx,LAYOUT.bodyTop+.25,0),op:1,kind:''});
      want.push({id:'s4',text:tr('相邻机柜 · 间距 15 cm'),pos:new T.Vector3(-LAYOUT.W-.15+2,2.9,0),op:1,kind:''});}
    if(mode==='grid')site.anchors(pose.grid).forEach((a,i)=>want.push({id:'g'+i,text:a.text,pos:a.pos,op:1,kind:a.kind}));
    if(mode==='compare')cmp.anchors(pose).forEach((a,i)=>want.push({id:'k'+i,text:a.text,pos:a.pos,op:1,kind:a.kind}));
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const titles={exterior:tr('一个装满电池的白柜子。'),explode:tr('一个装满电池的白柜子。'),work:'',grid:'',safety:'',compare:''};
  const notes={exterior:tr('外形按官方数据手册与渲染图重建 · 风扇与管路为示意'),explode:tr('部件分离距离为示意 · 点击部件查看说明'),work:tr('柜门与模组盖已隐藏 · 电芯颜色表示电量 · 画面大幅加速'),grid:tr('站点排布、变压器与光伏为示意 · 间距按 Tesla 场地要求'),safety:tr('柜门、屋顶罩已隐藏以便观察 · 前段按 UL 9540A 测试，后段为设计场景'),compare:tr('同一比例 · Megapack 3 与 Megablock 外形为示意')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-title').textContent=titles[key];$('scene-kicker').textContent=MODES[key].en+' / MEGAPACK 2 XL';$('scene-note').textContent=notes[key];
    $('section').disabled=key==='work'||key==='safety'||!isUnit();$('section').checked=key==='work'||key==='safety'?true:section;
    document.querySelectorAll('.view-tools [data-view]').forEach(b=>b.textContent={iso:'3/4',front:tr('正面'),side:tr('侧面'),top:tr('俯视'),rear:tr('背面')}[b.dataset.view]);
    select(selected);draw();aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='explode')switchMode('explode',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  function setParams(next){Object.assign(params,next);document.querySelectorAll('[data-config]').forEach(b=>{b.classList.toggle('active',b.dataset.config===params.config);b.setAttribute('aria-pressed',String(b.dataset.config===params.config));});$('ambient').value=params.ambient;$('ambient-value').textContent=`${params.ambient} °C`;draw();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>select(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  document.querySelectorAll('[data-config]').forEach(b=>b.onclick=()=>setParams({config:b.dataset.config}));$('ambient').oninput=e=>setParams({ambient:Number(e.target.value)});
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('section').onchange=e=>{section=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=new T.Raycaster(),ndc=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect();return new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1);};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!isUnit()||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;ray.setFromCamera(ndc(e.clientX,e.clientY),camera);const hit=ray.intersectObjects(mach.pickable.filter(vis),false)[0];if(hit?.object.userData.system)select(hit.object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const pose=sample(mode,p,params);return {mode,progress:p,playing,section:cut(),selected,params:{...params},pose,camera:camera.position.toArray(),target:controls.target.toArray(),stats:{...mach.stats,site:site.stats},render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent)};}
  window.megapack={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,params:setParams,section:v=>{$('section').checked=v;$('section').onchange({target:{checked:v}});},
    bounds:()=>{mach.root.updateMatrixWorld(true);const b=new T.Box3();for(const k of ['enclosure','roof'])b.expandByObject(mach.systems[k]);return {min:b.min.toArray(),max:b.max.toArray()};},
    pick:(cx,cy)=>{ray.setFromCamera(ndc(cx,cy),camera);return ray.intersectObjects(scene.children,true).filter(h=>vis(h.object)&&!h.object.isPoints).slice(0,3).map(h=>({system:h.object.userData.system,point:h.point.toArray().map(v=>+v.toFixed(2))}));},
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldSection=section;
      mode='exterior';p=.4;section=false;draw();labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(7.2,2.3,9.4);camera.lookAt(-.2,1.2,0);camera.aspect=3840/1800;camera.fov=27;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;section=oldSection;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  switchMode('exterior',.62);select('modules');resize();request();
}
