import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {setSection,tintSystem,fadeSystem,CUT_Z} from './kit.js';
import {createRaptor} from './model.js';
import {createSky,skyTexture,createRadarRig,createCompare,CMP_GAP,RIG} from './scene.js';
import {PUBLIC,SYSTEMS,MODES,EXPLODE,PARAMS,LOADOUTS,STORES,RCS_TYPES,FLEET,STATIONS,ENG,CG_X,CRUISE_H,MIL,BAY_T,
  sample,clamp,lerp,smooth,thrust,drag,maxMach,fuelFlow,endurance,cycle,pitchMoments,crossover,rcsDb,frontalDb,detectKm,sigma,fanBlockage,loadMass,loadCount,twr,isa,KN} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}
const LOAD_SHORT={aa:tr('空战'),ag:tr('对地 JDAM'),sdb:tr('小直径炸弹')};
for(const k of Object.keys(LOADOUTS)){const b=document.createElement('button');b.dataset.load=k;b.textContent=LOAD_SHORT[k];b.setAttribute('aria-pressed','false');$('load-seg').append(b);}
for(const [k,r] of Object.entries(RCS_TYPES)){const b=document.createElement('button');b.dataset.rcs=k;b.textContent=r.title;b.setAttribute('aria-pressed','false');$('rcs-seg').append(b);}

// Static numbers: all from the same pure model as the 3D scene.
const SC=maxMach(MIL),VM=maxMach(1),BLOCK=fanBlockage(),CROSS=crossover();
$('f-len').innerHTML=`${PUBLIC.length} × ${PUBLIC.span} <small>m</small>`;$('f-mtow').innerHTML=tr(`{0} <small>吨</small>`, fmt(PUBLIC.mtow/1000,0));$('f-thrust').innerHTML=`2 × ${fmt(PUBLIC.thrustAB/1000,0)} <small>kN</small>`;
$('p-sc').textContent=`M ${fmt(SC,2)}`;$('p-sc2').textContent=`M ${fmt(SC,2)}`;$('p-max').textContent=`M ${fmt(VM,2)}`;$('p-dry').textContent=`${fmt(PUBLIC.thrustDry/1000,0)} kN`;$('p-end').textContent=tr(`{0} 分钟`, fmt(endurance(1)/60,1));
$('p-cross').textContent=tr(`{0} 节`, fmt(CROSS,0));$('p-ratio').textContent=tr(`{0} 倍`, fmt(pitchMoments(150).ratio,1));
const DET={};for(const k of Object.keys(RCS_TYPES))DET[k]=detectKm(frontalDb(k));
$('p-det').textContent=`${fmt(DET.f22,0)} km`;$('p-det2').textContent=`${fmt(DET.f22,0)} km`;$('p-f15').textContent=`${fmt(DET.f15,0)} km`;
$('p-st').textContent=PUBLIC.stations;$('p-load').textContent=tr(`{0} 吨`, fmt(loadMass('aa')/1000,2));
const maxD=Math.max(...Object.values(DET));
$('bars').innerHTML=Object.entries(RCS_TYPES).map(([k,r])=>tr(`<div class="bar {0}"><div class="bar-label"><strong>{1}</strong><span>迎头回波面积约 {2} m²（公开估计）</span></div><div class="bar-track"><i style="width:{3}%"></i></div><div class="bar-value">{4} <small>km</small><em>{5} dBsm（本页曲线 ±30° 平均）</em></div></div>`, k==='f22'?'hero':'', r.title, r.est>=1?fmt(r.est,0):r.est.toString(), DET[k]/maxD*100, fmt(DET[k],0), fmt(frontalDb(k),0))).join('');
const TW=FLEET.map(f=>twr(f)),maxT=Math.max(...TW);
$('t-bars').innerHTML=FLEET.map((f,i)=>tr(`<div class="bar {0}"><div class="bar-label"><strong>{1}</strong><span>{2} kN · 空重 {3} 吨 · 最大 {4} 吨{5}</span></div><div class="bar-track"><i style="width:{6}%"></i></div><div class="bar-value">{7}</div></div>`, i===0?'hero':'', f.title, fmt(f.thrust,0), fmt(f.empty/1000,1), fmt(f.mtow/1000,1), f.est?tr('（估计）'):'', TW[i]/maxT*100, fmt(TW[i],2))).join('');
const C0=cycle(MIL,0,0),stT=[['fan',C0.Tt25],['hpc',C0.Tt3],['comb',C0.Tt4],['hpt',C0.Tt4-(C0.Tt3-C0.Tt2)*.7],['lpt',C0.Tt5],['ab',cycle(1,0,0).Tt7],['noz',C0.Tt7]];
$('stations').innerHTML=STATIONS.map((s,i)=>tr(`<div><span>{0}</span><strong>{1}</strong><b>{2} °C</b></div>`, `0${i+1}`, s.title, fmt(stT[i][1]-273.15,0))).join('');

// Charts
function curveChart(title,x0,x1,ymax,curves,ticks,yt,legend,xl,xf=x=>x){
  const w=320,h=128,px=x=>18+(x-x0)/(x1-x0)*(w-30),py=v=>h-18-v/ymax*(h-36);
  const path=f=>Array.from({length:121},(_,i)=>{const x=x0+i/120*(x1-x0),v=f(x);return `${i?'L':'M'}${px(x).toFixed(1)},${py(clamp(v,0,ymax)).toFixed(1)}`;}).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%"><text x="10" y="11" class="ct">${title}</text>${curves.map(([f,c])=>`<path d="${path(f)}" class="${c}"/>`).join('')}
  ${ticks.map(x=>`<text x="${px(x)}" y="${h-4}" class="ax">${xf(x)}${xl}</text>`).join('')}${yt.map(([v,t])=>`<text x="${w-8}" y="${py(v)+3}" class="ax" text-anchor="end">${t}</text>`).join('')}<line id="chart-cursor" x1="0" x2="0" y1="16" y2="${h-14}" class="cursor"/>
  ${legend.map(([t,c],i)=>`<text x="${w-10}" y="${24+i*11}" class="lg ${c}" text-anchor="end">${t}</text>`).join('')}</svg>`;
}
const chartX={engine:[0,2.5],vector:[80,600],stealth:[-180,180]};
const charts={
  engine:P=>{const h=P.alt,ym=Math.max(...[0,.5,1,1.5,2,2.5].map(M=>2*thrust(1,M,h)))/1000*1.1;
    return curveChart(tr(`推力与阻力 · 高度 {0} km · 作战重量`, fmt(h/1000,1)),0,2.5,ym,[[M=>drag(Math.max(M,.25),h)/1000,'drag'],[M=>2*thrust(MIL,M,h)/1000,'mil'],[M=>2*thrust(1,M,h)/1000,'wet']],[0,.5,1,1.5,2,2.5],[[Math.round(ym/3/50)*50,`${Math.round(ym/3/50)*50}`],[Math.round(ym*2/3/50)*50,`${Math.round(ym*2/3/50)*50} kN`]],[[tr('— 全加力推力'),'l3'],[tr('— 军用推力（不开加力）'),'l4'],[tr('┄ 所需推力（阻力）'),'l1']],'',x=>`M${x}`);},
  vector:P=>{const ym=Math.max(pitchMoments(600).tail,pitchMoments(80).vec)/1000*1.05;
    return curveChart(tr('最大抬头力矩随空速（高度 3 km）'),80,600,Math.min(ym,2400),[[v=>pitchMoments(v).tail/1000,'tail'],[v=>pitchMoments(v).vec/1000,'vec']],[100,200,300,400,500,600],[[500,'500'],[1000,'1000'],[2000,'2000 kN·m']],[[tr('— 平尾（全动）'),'l2'],[tr('— 喷口偏转 20°'),'l3']],' kn');},
  stealth:P=>curveChart(tr(`回波面积随雷达方位 · {0}（示意曲线）`, RCS_TYPES[P.rcsType].title),-180,180,75,[[a=>rcsDb(a,P.rcsType,0)+50,'vec'],[a=>rcsDb(a,P.rcsType,1)+50,'drag']],[-180,-90,0,90,180],[[10,'−40 dB'],[30,'−20'],[50,'0'],[70,'+20']],[[tr('— 弹舱关闭'),'l3'],[tr('┄ 弹舱打开'),'l1']],'°')
};

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#section,.params button,.params input').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),sky=skyTexture(),dark=new T.Color(0x151b1e);scene.background=sky;scene.fog=new T.Fog(0xc9d8e2,200,2500);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.6;env.dispose();pmrem.dispose();
  const camera=new T.PerspectiveCamera(30,1,.3,9000);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=1.5;controls.maxDistance=600;
  scene.add(new T.HemisphereLight(0xe2ecf4,0x3a4652,.6));
  const sun=new T.DirectionalLight(0xfff3e2,2.1);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.06;sun.shadow.bias=-.0008;scene.add(sun);scene.add(sun.target);
  sun.position.set(14,30,18);Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:90});sun.shadow.camera.updateProjectionMatrix();
  const rim=new T.DirectionalLight(0x9cb4ff,.9);rim.position.set(-30,12,-26);scene.add(rim);
  const under=new T.DirectionalLight(0xffe8d0,.5);under.position.set(6,-20,10);scene.add(under);
  const abLight=new T.PointLight(0xff9040,0,25,1.6);scene.add(abLight);

  const pivot=new T.Group();pivot.position.set(CG_X,0,0);scene.add(pivot);
  const jet=createRaptor();jet.root.position.set(-CG_X,0,0);pivot.add(jet.root);
  const skyEnv=createSky();scene.add(skyEnv.root);
  const rig=createRadarRig();scene.add(rig.root);
  const cmp=createCompare();scene.add(cmp.root);
  const pickable=[...jet.pickable];

  let mode='exterior',p=0,playing=false,section=false,selected='engine',speed=1,raf=0,last=0,settle=0,visible=!document.hidden,inView=true,viewHeight=20,cameraTween=null,darkUI=true,lastAuto=null,animTime=0,view='iso';
  const params={...PARAMS};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  const st=jet.stats;$('geometry-count').textContent=tr(`{0} 个建模零件 · {1} 个雷达收发单元 · {2} 件机内挂载`, st.parts.toLocaleString(), st.trModules.toLocaleString(), st.stores);
  const labelEls=new Map();
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const h=viewHeight*Math.max(1,1.25/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*camera.position.distanceTo(controls.target))));camera.updateProjectionMatrix();request();}
  const live=()=>playing||['exterior','engine','stealth','weapons','vector'].includes(mode);
  function frame(now){raf=0;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
    const step=(!reduced.matches||playing)?dt*speed:0;animTime+=step;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);}
    draw(false,step);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();const d=camera.position.distanceTo(controls.target);scene.fog.near=d*4;scene.fog.far=d*40+800;renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||(live()&&!reduced.matches))&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const cut=()=>section||['section','engine'].includes(mode);
  const skyMode=()=>['exterior','vector','weapons'].includes(mode)&&!cut();
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  function autoFrame(pose){
    const a=Math.max(1.25,camera.aspect||1.6);
    if(mode==='exterior'){const k1=smooth(.3,.42,pose.p),k2=smooth(.62,.74,pose.p);return {target:V(lerp(lerp(0,5,k1),-6.8,k2),lerp(lerp(.3,.6,k1),.8,k2),lerp(0,.6,k1)*(1-k2)),h:lerp(lerp(Math.max(13,24/a),Math.max(4.6,7.5/a),k1),Math.max(6.5,10/a),k2)};}
    if(mode==='explode'){const e=pose.explode;return {target:V(0,lerp(0,.2,e),0),h:Math.max(lerp(13,20,e),lerp(24,30,e)/a)};}
    if(mode==='section'){const d=pose.depth,k=[6.3,2.0,.3,-4.4,-7.6],i=Math.min(3,Math.floor(d*4)),f=smooth(.75,1,d*4-i);return {target:V(lerp(k[i],k[i+1],f),0,CUT_Z-.2),h:Math.max(4.2,7.5/a)};}
    if(mode==='engine'){const s=STATIONS[Math.min(6,pose.phase+(pose.phase>=4?1:0))],u=(s.u0+s.u1)/2;return {target:V(ENG.fan-lerp(2.3,u,.45),ENG.y,ENG.z),h:Math.max(2.9,5.2/a)};}
    if(mode==='vector')return {target:V(-1,lerp(0,1.2,smooth(1.6,4.4,pose.t)*(1-smooth(6.4,9,pose.t))),0),h:Math.max(25,36/a)};
    if(mode==='weapons')return {target:V(.4,-1,0),h:Math.max(7,11/a)};
    if(mode==='stealth')return {target:V(0,-2,0),h:Math.max(52,66/a)};
    return {target:V(0,0,-CMP_GAP*1.5),h:Math.max(76,90/a)};
  }
  function applyAuto(force=false){
    if(lastAuto==='manual'&&!force)return;
    const a=autoFrame(sample(mode,p,params)),key=a.target.toArray().map(v=>v.toFixed(2)).join()+a.h.toFixed(2);
    if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const dir=camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(a.target);camera.position.copy(a.target).addScaledVector(dir,a.h*2.2);viewHeight=a.h;resize();
  }
  function dirFor(v){
    const iso={exterior:[1,.45,1.2],explode:[1,.65,1.3],section:[.12,.14,1.8],engine:[-.25,.18,1.8],vector:[.05,.12,1.8],weapons:[.7,-.75,1.2],stealth:[.25,1.8,.45],compare:[0,1.8,.5]}[mode];
    return ({iso,front:[1.8,.2,.02],side:[.02,.15,1.8],top:[.01,1.8,.05],bottom:[.05,-1.8,.3],back:[-1.8,.3,.35]})[v];
  }
  function aim(v='iso',immediate=false){
    view=v;const a=autoFrame(sample(mode,p,params)),end=a.target.clone().add(new T.Vector3(...dirFor(v)).normalize().multiplyScalar(a.h*2.2));
    lastAuto=a.target.toArray().map(x=>x.toFixed(2)).join()+a.h.toFixed(2);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===v));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));last=0;request();}
  function select(key){selected=key;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});
    for(const k of Object.keys(SYSTEMS))tintSystem(k,k===key&&(mode==='exterior'||mode==='explode'));request();}
  const D2R=Math.PI/180;let readoutKey='';
  function draw(full=true,dt=0){
    const pose=sample(mode,p,params),m=MODES[mode];
    setSection(cut());
    // attitude about the centre of gravity
    pivot.rotation.set((pose.att.roll||0)*D2R,0,(pose.att.pitch||0)*D2R);
    jet.update(pose,{section:cut(),load:params.load,dt,time:animTime,mach:mode==='engine'?params.mach:0,alt:mode==='engine'?params.alt:0});
    // what is shown
    const fade=mode==='engine'?.08:mode==='section'?1:1;for(const k of Object.keys(SYSTEMS))fadeSystem(k,['engine','nozzle'].includes(k)?1:fade);
    jet.systems.fuel.visible=['explode','section'].includes(mode)||mode==='exterior'&&false;
    jet.root.visible=mode!=='compare'||true;
    const atSky=skyMode();skyEnv.update(animTime,{visible:atSky,speed:mode==='vector'?.35:1});scene.background=atSky?sky:dark;scene.fog.color.set(atSky?0xc9d8e2:0x151b1e);
    rig.root.visible=mode==='stealth';if(mode==='stealth')rig.update(pose,params.rcsType);
    cmp.root.visible=mode==='compare';
    const ab=pose.throttle>MIL&&['exterior','vector','weapons'].includes(mode);abLight.intensity=ab?40:0;abLight.position.set(-9.3+CG_X,0,0);
    // text
    const phase=m.phases[pose.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit_='',note='',rows=null,title='',foot='',chart=null;
    if(mode==='exterior'){label=tr('超音速巡航');value=`M ${fmt(SC,2)}`;unit_='';note=tr('不开加力 · 12.2 km · 本页模型');
      if(pose.phase===0){title=tr('全机');rows=[[tr('全长 / 翼展'),`${PUBLIC.length} / ${PUBLIC.span} m`],[tr('高（放下起落架）'),`${PUBLIC.height} m`],[tr('机翼面积'),`${fmt(PUBLIC.wingArea,2)} m²`],[tr('空重'),tr(`{0} 吨`, fmt(PUBLIC.empty/1000,1))],[tr('最大起飞重量'),tr(`{0} 吨`, fmt(PUBLIC.mtow/1000,0))],[tr('最大速度'),`M ${PUBLIC.vmax}`]];foot=tr('美国空军资料卡 / Wikipedia');}
      if(pose.phase===1){title=tr('机头');rows=[[tr('雷达'),'AN/APG-77 AESA'],[tr('收发单元（本页模型）'),fmt(st.trModules,0)],[tr('座舱盖'),tr('整体式 · 金色镀膜')],[tr('进气口'),tr('加莱特 + S 形管道')],[tr('风扇被遮挡的视线'),`${fmt(BLOCK*100,0)}%`]];foot=tr('收发单元公开说法 1500–2000；遮挡率由本页管道几何计算');}
      if(pose.phase===2){title=tr('尾部');rows=[[tr('垂尾外倾'),tr('约 26°（三视图量取）')],[tr('平尾展'),`${PUBLIC.hTailSpan} m`],[tr('喷口偏转'),`±${PUBLIC.vectorDeg}°`],[tr('发动机'),'2 × F119-PW-100'],[tr('后缘前掠'),`${-PUBLIC.teSweep}°`]];foot=tr('平尾展与喷口偏转有依据');}}
    if(mode==='explode'){label=tr('拆解进度');value=Math.round(pose.explode*100);unit_='%';note=tr('11 个系统 · 点击部件查看说明');}
    if(mode==='section'){label=tr('剖切位置');value=m.phases[pose.phase];note=tr('剖切面在右发动机轴线（z = 0.72 m）');title=tr('沿途');
      rows=[[tr('雷达阵面倾角'),tr('约 22°（示意）')],[tr('S 形管道长度'),`${fmt(4.0-ENG.fan,1)} m`],[tr('风扇被遮挡的视线'),`${fmt(BLOCK*100,0)}%`],[tr('主弹舱'),tr(`长 {0} m（示意）`, fmt(2.35+1.85,1))],[tr('发动机长 / 进口直径'),`${PUBLIC.engLength} / ${PUBLIC.engInlet} m`]];foot=tr('发动机尺寸有依据；舱内布置为示意');}
    if(mode==='engine'){const E=pose.engine,ab=params.throttle>MIL;label=tr('单台推力');value=fmt(E.T/1000,0);unit_='kN';note=tr(`M {0} · {1} km · {2}`, fmt(params.mach,2), fmt(params.alt/1000,1), ab?tr('加力'):tr('不开加力'));
      const mm=maxMach(MIL,params.alt);title=STATIONS[Math.min(6,pose.phase+(pose.phase>=4?1:0))].title;rows=[[tr('两台合计'),`${fmt(2*E.T/1000,0)} kN`],[tr('阻力（作战重量）'),`${fmt(drag(Math.max(.2,params.mach),params.alt)/1000,0)} kN`],[tr('涡轮前温度'),`${fmt(E.Tt4-273.15,0)} °C`],[tr('总压比'),fmt(E.opr,1)],[tr('每台耗油'),`${fmt(E.ff,2)} kg/s`],[tr('机内燃油可用'),tr(`{0} 分钟`, fmt(endurance(params.throttle,params.mach,params.alt)/60,1))],[tr('此高度不开加力最高'),mm?`M ${fmt(mm,2)}`:tr('无法超音速')]];
      foot=tr('116 / 156 kN、压比 26、涡轮前约 1922 K 有依据；推力随高度速度的变化、耗油率与阻力曲线为示意');chart='engine';}
    if(mode==='vector'){const P=pitchMoments(params.speed);label=tr('喷口偏转');value=fmt(pose.ctrl.noz,0);unit_='°';note=tr(`俯仰角 {0}° · 空速 {1} 节`, fmt(pose.att.pitch,0), params.speed);
      title=tr(`空速 {0} 节 · 高度 3 km`, params.speed);rows=[[tr('动压'),`${fmt(P.q/1000,1)} kPa`],[tr('平尾最大力矩'),`${fmt(P.tail/1000,0)} kN·m`],[tr('喷口 20° 力矩'),`${fmt(P.vec/1000,0)} kN·m`],[tr('喷口 / 平尾'),`${fmt(P.ratio,2)}`],[tr('最大俯仰角加速度'),`${fmt(P.accel,0)} °/s²`],[tr('两者相等的空速'),tr(`{0} 节`, fmt(CROSS,0))]];
      foot=tr('±20° 有依据；平尾升力系数 0.8、转动惯量 2.4×10⁵ kg·m² 为估计');chart='vector';}
    if(mode==='weapons'){const b=pose.bay,L=LOADOUTS[params.load],S=STORES[b.fireType];label=tr('机内挂载');value=loadCount(params.load);unit_=tr('件');note=L.title;
      title=m.phases[pose.phase];rows=[[tr('挂载'),LOAD_SHORT[params.load]],[tr('武器总重'),`${fmt(loadMass(params.load),0)} kg`],[tr('主弹舱门'),`${fmt(b.main*100,0)}%`],[tr('侧弹舱门'),`${fmt(b.side*100,0)}%`],[tr('本次投放'),S.title],[tr('弹体长 / 重'),`${S.len} m / ${S.mass} kg`]];foot=tr('挂载与弹体数据有依据；开门、弹射、点火的时间为示意');}
    if(mode==='stealth'){const az=pose.az;label=tr('被发现距离');value=fmt(pose.km,1);unit_='km';note=tr(`雷达方位 {0}° · {1}`, fmt(az,0), RCS_TYPES[params.rcsType].title);
      title=tr('雷达回波（示意曲线）');rows=[[tr('雷达方位'),`${fmt(az,0)}°`],[tr('回波面积'),`${sigma(pose.db)<.01?sigma(pose.db).toExponential(1):fmt(sigma(pose.db),2)} m²`],[tr('分贝平方米'),`${fmt(pose.db,1)} dBsm`],[tr('被发现距离'),`${fmt(pose.km,1)} km`],[tr('同一雷达看 1 m²'),`${fmt(200,0)} km`],[tr('弹舱'),pose.bayOpen>.5?tr('打开'):tr('关闭')]];
      foot=tr('只有迎头约 0.0001 m² 的数量级公开；曲线形状和其他机型数值为示意与公开估计');chart='stealth';}
    if(mode==='compare'){label=tr('推重比');value=fmt(TW[0],2);note=tr('满推力 ÷ 半油作战重量');title=tr('四型第五代战斗机');
      rows=FLEET.map((f,i)=>[f.title,`${f.len} m · ${fmt(TW[i],2)}`]);foot=tr('尺寸重量为公开资料（歼-20 为估计）；三种对比机型的外形为示意');}
    $('readout').hidden=!rows;if(rows){const key=title+rows.join();if(key!==readoutKey){readoutKey=key;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit_}</small>`;$('state-note').textContent=note;
    $('chart').hidden=!chart;
    const ck=chart+params.alt+params.rcsType;if(chart&&$('chart').dataset.kind!==ck){$('chart').dataset.kind=ck;$('chart').innerHTML=charts[chart](params);}
    const cur=$('chart-cursor');if(cur&&chart){const [x0,x1]=chartX[chart],x=chart==='engine'?params.mach:chart==='vector'?params.speed:pose.az;const X=18+(x-x0)/(x1-x0)*290;cur.setAttribute('x1',X);cur.setAttribute('x2',X);}
    $('params').hidden=!['engine','vector','weapons','stealth'].includes(mode);
    $('thr-wrap').hidden=$('mach-wrap').hidden=$('alt-wrap').hidden=mode!=='engine';$('spd-wrap').hidden=mode!=='vector';$('load-wrap').hidden=mode!=='weapons';$('rcs-wrap').hidden=$('bay-wrap').hidden=mode!=='stealth';
    const titles={exterior:[tr('云层之上的猛禽。'),tr('机头：雷达、座舱、进气口'),tr('尾部：外倾双垂尾与矢量喷口')]};
    $('scene-title').textContent=(titles[mode]||m.phases)[pose.phase];
    if(full){applyAuto();request();}else applyAuto();
  }
  const W=(x,y,z=0)=>new T.Vector3(x,y,z);
  const toWorld=v=>v.clone().applyMatrix4(jet.root.matrixWorld);
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],pose=sample(mode,p,params),narrow=box.width<700;jet.root.updateMatrixWorld(true);
    if(mode==='explode'&&pose.labels>.02)for(const k of Object.keys(SYSTEMS)){const o=EXPLODE[k],a=jet.anchors[k].clone().add(W(o[0]*pose.explode,o[1]*pose.explode,o[2]*pose.explode));want.push({id:k,text:SYSTEMS[k].title,pos:toWorld(a),op:pose.labels,kind:k===selected?'sel':''});}
    if(mode==='exterior'){if(pose.phase===1){want.push({id:'rd',text:tr('雷达罩（内有 APG-77）'),pos:toWorld(W(8.2,.1,0)),op:1,kind:''},{id:'cp',text:tr('整体式座舱盖'),pos:toWorld(W(4.9,1.25,0)),op:1,kind:'sel'},{id:'in',text:tr('加莱特进气口'),pos:toWorld(W(4.0,-.3,1.95)),op:1,kind:''});}
      if(pose.phase===2){want.push({id:'vt',text:tr('外倾垂尾'),pos:toWorld(W(-6.2,2.6,2.4)),op:1,kind:''},{id:'hs',text:tr('全动平尾'),pos:toWorld(W(-8.4,.1,3.8)),op:1,kind:''},{id:'nz',text:tr('二维矢量喷口'),pos:toWorld(W(-8.2,0,.72)),op:1,kind:'sel'});}}
    if(mode==='section'){const ph=pose.phase,L=[[0,'ra',tr('AESA 雷达阵面'),W(6.95,.35,0)],[0,'se',tr('ACES II 弹射座椅'),W(4.0,.9,0)],[1,'du',tr('S 形进气道（左侧）'),W(1.0,.2,-.9)],[2,'mb',tr('主弹舱 · AIM-120'),W(.25,-.55,0)],[2,'fu',tr('机身油箱'),W(-1.6,.35,0)],[3,'fn',tr('3 级风扇'),W(ENG.fan-.3,.3,.72)],[3,'cb',tr('燃烧室'),W(ENG.fan-1.66,.35,.72)],[3,'abn',tr('加力段'),W(ENG.fan-3,.5,.72)],[4,'nz',tr('二维收敛-扩散喷管'),W(-7.8,.45,.72)]];
      for(const [k,id,text,pos] of L)if(k<=ph&&(!narrow||k===ph))want.push({id,text,pos:toWorld(pos),op:1,kind:k===ph?'sel':''});}
    if(mode==='engine'){const fi=Math.min(6,pose.phase+(pose.phase>=4?1:0));STATIONS.forEach((s,i)=>{if(narrow&&i!==fi)return;const u=(s.u0+s.u1)/2;want.push({id:s.key,text:s.title,pos:toWorld(W(ENG.fan-u,ENG.y+.62+(i%2)*.18,ENG.z)),op:1,kind:i===fi?'sel':''});});}
    if(mode==='vector'){want.push({id:'nz',text:tr(`喷口 {0}°`, fmt(pose.ctrl.noz,0)),pos:toWorld(W(-8.3,0,.72)),op:1,kind:'sel'},{id:'st',text:tr('平尾'),pos:toWorld(W(-8,.1,4)),op:1,kind:''});}
    if(mode==='weapons'){const b=pose.bay;if(b.main>.3)want.push({id:'mb',text:tr('主弹舱（折叠舱门）'),pos:toWorld(W(.25,-1.4,-.9)),op:1,kind:pose.phase<=4?'sel':''});if(b.side>.3&&!narrow||b.side>.3&&pose.phase>=5)want.push({id:'sb',text:tr('侧弹舱吊架'),pos:toWorld(W(-.1,-1.2,2.3)),op:1,kind:pose.phase>=5?'sel':''});}
    if(mode==='stealth'){const a=pose.az*Math.PI/180;want.push({id:'rad',text:tr(`雷达 · {0}°`, fmt(pose.az,0)),pos:W(Math.cos(a)*RIG.R,RIG.y+5,Math.sin(a)*RIG.R),op:1,kind:'sel'});
      if(!narrow)[[42,tr('前缘方向')],[163,tr('后缘方向')]].forEach(([az,t],i)=>{const r=(az)*Math.PI/180;want.push({id:'e'+i,text:t,pos:W(Math.cos(r)*20,RIG.y,Math.sin(r)*20),op:1,kind:''});});}
    if(mode==='compare')cmp.anchors(pose).forEach((a,i)=>want.push({id:'k'+i,text:a.text,pos:a.pos,op:1,kind:a.kind}));
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      if(el.textContent!==w.text)el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={exterior:tr('尺寸有依据 · 轮廓按三视图描摹 · 截面与细节为估算 · 云层为示意'),explode:tr('分离距离为示意 · 点击部件查看说明'),section:tr('沿右发动机轴线剖开 · 舱内布置为示意'),engine:tr('机身淡化 · 级数与推力有依据 · 内部尺寸与温度为模型估算'),vector:tr('±20° 有依据 · 机动节奏与力矩参数为示意'),weapons:tr('挂载有依据 · 开门与发射节奏为示意'),stealth:tr('俯视 · 量级有依据 · 回波曲线形状为示意'),compare:tr('同一比例 · 对比机型外形为示意')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-kicker').textContent=MODES[key].en+' / F-22A';$('scene-note').textContent=notes[key];
    const forced=['section','engine'].includes(key);$('section').disabled=forced||!['exterior','explode'].includes(key);$('section').checked=forced?true:section&&['exterior','explode'].includes(key);if(!['exterior','explode'].includes(key)&&!forced)section=false;
    select(selected);draw();aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='explode')switchMode('explode',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  function thrText(th){return th<=MIL?(th>=MIL-.005?tr('军用推力'):`${fmt(th/MIL*100,0)}%`):tr(`加力 {0} 区`, Math.min(3,1+Math.floor((th-MIL)/(1-MIL)*3-1e-9)));}
  function setParams(next){Object.assign(params,next);
    document.querySelectorAll('[data-load]').forEach(b=>{const on=b.dataset.load===params.load;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
    document.querySelectorAll('[data-rcs]').forEach(b=>{const on=b.dataset.rcs===params.rcsType;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
    $('throttle').value=Math.round(params.throttle*100);$('thr-value').textContent=thrText(params.throttle);$('mach').value=Math.round(params.mach*100);$('mach-value').textContent=fmt(params.mach,2);
    $('alt').value=Math.round(params.alt/100);$('alt-value').textContent=fmt(params.alt/1000,1);$('spd').value=params.speed;$('spd-value').textContent=params.speed;$('bay-open').checked=!!params.bay;draw();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>select(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  document.querySelectorAll('[data-load]').forEach(b=>b.onclick=()=>setParams({load:b.dataset.load}));document.querySelectorAll('[data-rcs]').forEach(b=>b.onclick=()=>setParams({rcsType:b.dataset.rcs}));
  $('throttle').oninput=e=>setParams({throttle:Number(e.target.value)/100});$('mach').oninput=e=>setParams({mach:Number(e.target.value)/100});$('alt').oninput=e=>setParams({alt:Number(e.target.value)*100});$('spd').oninput=e=>setParams({speed:Number(e.target.value)});$('bay-open').onchange=e=>setParams({bay:e.target.checked?1:0});
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('section').onchange=e=>{section=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{darkUI=!darkUI;document.body.classList.toggle('dark',darkUI);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=new T.Raycaster(),ndc=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect();return new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1);};
  const keep=h=>!cut()||h.point.z<=CUT_Z+.001;
  const sysOf=o=>{while(o){if(o.userData.system)return o.userData.system;o=o.parent;}return null;};
  const hits=(cx,cy)=>{ray.setFromCamera(ndc(cx,cy),camera);return ray.intersectObjects(pickable.filter(vis),false).filter(keep).filter(h=>SYSTEMS[sysOf(h.object)]&&(mode!=='engine'||['engine','nozzle'].includes(sysOf(h.object))));};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(['compare','stealth'].includes(mode)||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;const h=hits(e.clientX,e.clientY)[0];if(h)select(sysOf(h.object));});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const pose=sample(mode,p,params);return {mode,progress:p,playing,section:cut(),selected,params:{...params},pose,camera:camera.position.toArray(),target:controls.target.toArray(),stats:{...st},render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,sky:skyEnv.root.visible,rig:rig.root.visible,compare:cmp.root.visible,
    nozzle:jet.engines.map(E=>+(-E.vec.rotation.z*180/Math.PI).toFixed(2)),pitch:+(pivot.rotation.z*180/Math.PI).toFixed(2),flow:!!jet.engines[0].flow?.pts.visible,labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent)};}
  window.f22={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,params:setParams,section:v=>{$('section').checked=v;$('section').onchange({target:{checked:v}});},
    bounds:(keys=['airframe','wing','tail','radar','nozzle','gear','cockpit'])=>{scene.updateMatrixWorld(true);const b=new T.Box3();for(const k of keys)jet.systems[k].traverse(o=>{if((o.isMesh)&&vis(o)&&!(o.material?.blending===T.AdditiveBlending))b.union(new T.Box3().setFromObject(o,true));});return {min:b.min.toArray(),max:b.max.toArray()};},
    pick:(cx,cy)=>hits(cx,cy).slice(0,3).map(h=>({system:sysOf(h.object),point:h.point.toArray().map(v=>+v.toFixed(2))})),
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=toWorld(new T.Vector3(...point)).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    camera:(pos,target,h)=>{cameraTween=null;camera.position.set(...pos);controls.target.set(...target);viewHeight=h;lastAuto='manual';resize();request();},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldSection=section;
      mode='exterior';p=.05;draw();tintSystem(selected,false);labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(17,5.5,21);camera.lookAt(-1.2,.2,.6);camera.aspect=3840/1800;camera.fov=24;camera.updateProjectionMatrix();scene.fog.near=300;scene.fog.far=3000;renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;section=oldSection;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);select(selected);draw();resize();return {width:3840,height:1800,data};}};
  setParams({});switchMode('exterior',.05);select('engine');resize();request();
}
