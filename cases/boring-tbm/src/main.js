import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createMachine,createGroundCut} from './model.js';
import {createPorpoiseScene,createCompareScene} from './site.js';
import {SPEC,PUBLIC,SYSTEMS,MODES,sample,clamp,lerp,cycleState,RING_T,muckPerMeter,targetMPerDay,speedTable,areaRatio,area,SECTIONS,FT,pathAt,PATH} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static readouts and comparisons come from the same pure model as the 3D scene.
$('f-id').innerHTML=`${fmt(PUBLIC.tunnelID,2)} <small>m</small>`;
$('f-seg').innerHTML=`6 × ${fmt(PUBLIC.segmentLb*0.45359237/1000,1)} <small>t</small>`;
$('f-rate').innerHTML=tr(`{0} <small>m/天</small>`, Math.round(targetMPerDay()));
const sp=speedTable(),maxD=Math.max(...sp.map(b=>b.days));
$('bars').innerHTML=sp.map(b=>tr(`<div class="bar {0}"><div class="bar-label"><strong>{1}</strong><span>{2}</span></div><div class="bar-track"><i style="width:{3}%"></i></div><div class="bar-value">{4} <small>天</small><em>{5}</em></div></div>`, b.kind, b.label, b.sub, Math.max(.8,b.days/maxD*100), fmt(b.days,0), b.basis)).join('');
$('p-area').textContent=`${fmt(area(SPEC.bore),1)} m²`;$('p-road').textContent=`${fmt(area(SECTIONS[2].d),1)} m²`;$('p-ratio').textContent=tr(`约 {0} 倍`, fmt(areaRatio('road'),1));
$('p-bore').textContent=`${fmt(SPEC.bore,2)} m`;$('p-ring').textContent=tr(`{0} 分钟`, fmt(RING_T,1));$('p-muck').textContent=`${fmt(muckPerMeter(),1)} m³`;

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#section').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();scene.background=new T.Color(0x171d20);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.85;env.dispose();pmrem.dispose();
  const camera=new T.PerspectiveCamera(32,1,.05,3000);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=1.2;controls.maxDistance=900;
  const hemi=new T.HemisphereLight(0xe6edf2,0x3a3430,.75);scene.add(hemi);
  const sun=new T.DirectionalLight(0xfff1de,2.6);sun.position.set(14,22,18);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03;Object.assign(sun.shadow.camera,{left:-30,right:30,top:30,bottom:-30,near:1,far:120});scene.add(sun);scene.add(sun.target);
  const rim=new T.DirectionalLight(0x9cc4ff,1.1);rim.position.set(-20,6,-14);scene.add(rim);
  const fill=new T.DirectionalLight(0xffe9cf,.7);fill.position.set(10,-3,16);scene.add(fill);
  const tunnelLight=new T.PointLight(0xffe2b0,0,30,1.6);tunnelLight.position.set(-6,.6,-.4);scene.add(tunnelLight);

  const mach=createMachine();scene.add(mach.root);
  const ground=createGroundCut(mach.M);scene.add(ground.root);
  const floor=new T.Mesh(new T.CircleGeometry(60,64),new T.ShadowMaterial({opacity:.35}));floor.rotation.x=-Math.PI/2;floor.position.y=-SPEC.bore/2-.01;floor.receiveShadow=true;scene.add(floor);
  const grid=new T.GridHelper(80,40,0x3b4648,0x262e31);grid.position.y=-SPEC.bore/2-.005;scene.add(grid);
  const site=createPorpoiseScene(mach.M);scene.add(site.root);
  const cmp=createCompareScene(mach.M);scene.add(cmp.root);

  let mode='exterior',p=0,playing=false,section=false,selected='cutter',speed=1,raf=0,last=0,settle=0,visible=!document.hidden,inView=true,viewHeight=9,cameraTween=null,dark=false,lastAuto=null;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  $('geometry-count').textContent=tr(`{0} 个建模零件 · 每环 {1} 块管片 · {2} 根推进油缸`, mach.stats.parts.toLocaleString(), mach.stats.segmentsPerRing, mach.stats.cylinders);
  const labelEls=new Map();
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const h=viewHeight*Math.max(1,1.1/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*camera.position.distanceTo(controls.target))));camera.updateProjectionMatrix();request();}
  function frame(now){raf=0;last=now;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);draw();}
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0)&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const isMachine=()=>mode==='exterior'||mode==='explode'||mode==='cycle';
  function autoFrame(pose){
    if(mode==='exterior')return {target:new T.Vector3(-6.5,0,0),h:section?8.5:9.5};
    if(mode==='explode')return {target:new T.Vector3(lerp(-6.5,-8,pose.explode),lerp(0,1.6,pose.explode),0),h:lerp(9.5,19,pose.explode)};
    if(mode==='cycle')return {target:new T.Vector3(-5.2,-.1,0),h:7.6};
    if(mode==='porpoise'){const s=pose.mine>0&&pose.mine<1?pose.s:pose.mine>=1?PATH.total:0,h=pathAt(Math.max(0,s-12));
      const tx=pose.mine<=0?lerp(h.x-30,h.x,pose.arrive):pose.mine>=1?h.x+30*pose.leave:h.x;return {target:new T.Vector3(tx-6,Math.min(2,h.y*.5)-1,0),h:52};}
    const t1=pose.show1,t2=pose.show2,t3=pose.show3;
    return {target:new T.Vector3(4.4*t1+5.6*t2+10*t3,-5.2-.9*t1-.9*t2+7*t3,0),h:9.5+4.5*t1+4.5*t2+25*t3};
  }
  function applyAuto(force=false){
    const a=autoFrame(sample(mode,p)),key=a.target.toArray().map(v=>v.toFixed(2)).join()+a.h.toFixed(2);
    if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const dir=camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(a.target);camera.position.copy(a.target).addScaledVector(dir,a.h*2.2);viewHeight=a.h;resize();
  }
  function dirFor(view){
    if(isMachine())return ({iso:mode==='cycle'?[.55,.32,1.6]:[1.35,.5,1.35],front:[1.8,.15,.2],side:[0,.12,1.8],top:[.05,1.8,.35],rear:[-1.6,.35,.9]})[view];
    if(mode==='porpoise')return ({iso:[.2,.42,1.8],front:[.6,.25,1.6],side:[0,.04,1.8],top:[.02,1.8,.5],rear:[-.6,.25,1.6]})[view];
    return ({iso:[0,.05,1.8],front:[.5,.15,1.7],side:[0,.02,1.8],top:[0,1.6,1],rear:[-.5,.15,1.7]})[view];
  }
  function aim(view='iso',immediate=false){
    const a=autoFrame(sample(mode,p)),end=a.target.clone().add(new T.Vector3(...dirFor(view)).normalize().multiplyScalar(a.h*2.2));
    lastAuto=a.target.toArray().map(v=>v.toFixed(2)).join()+a.h.toFixed(2);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));last=0;request();}
  function select(key){selected=key;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});mach.select(isMachine()?key:null);request();}
  const cut=()=>section||mode==='cycle';
  function draw(){
    const pose=sample(mode,p),m=MODES[mode];
    mach.root.visible=isMachine();ground.root.visible=mode==='cycle';site.root.visible=mode==='porpoise';cmp.root.visible=mode==='compare';floor.visible=grid.visible=mode==='exterior'||mode==='explode';
    if(isMachine()){
      const cyc=mode==='cycle';
      mach.update(pose,{section:cut(),rings:cyc?[-62,3]:[-6,3],gantries:cyc?7:mode==='explode'?1:2});
      if(cyc){const st=cycleState(pose.tMin);ground.soilTex.offset.y=st.X/9;ground.car.position.x=-26+p*34;}
    }
    if(mode==='porpoise')site.update(pose,p);
    if(mode==='compare')cmp.update(pose);
    tunnelLight.intensity=cut()&&isMachine()?18:0;
    scene.background.set(mode==='porpoise'||mode==='compare'?0x1d2427:0x171d20);
    sun.position.copy(mode==='porpoise'?new T.Vector3(60,90,70):new T.Vector3(14,22,18));sun.target.position.copy(mode==='porpoise'?controls.target:new T.Vector3(-6,0,0));sun.castShadow=mode!=='compare';
    Object.assign(sun.shadow.camera,mode==='porpoise'?{left:-80,right:80,top:80,bottom:-80,far:300}:{left:-30,right:30,top:30,bottom:-30,far:120});sun.shadow.camera.updateProjectionMatrix();
    const phase=m.phases[pose.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit='',note=tr('当前模型状态'),rows=null,title='',foot='';
    if(mode==='exterior'){label=tr('刀盘转速（示意）');value=pose.spin>0?SPEC.rpm:0;unit='rpm';note=tr('常见小直径软土盾构的量级，官方未公布');}
    if(mode==='explode'){label=tr('拆解进度');value=Math.round(pose.explode*100);unit='%';}
    if(mode==='cycle'){const st=cycleState(pose.tMin);label=tr('推进距离');value=fmt(st.X,2);unit='m';note=tr(`已完成 {0} 环 · 按目标速度 1 环约 {1} 分钟`, st.ringsComplete, fmt(RING_T,1));
      title=tr('边挖边拼 · 实时读数');rows=[[tr('推进距离'),`${fmt(st.X,2)} m`],[tr('已完成管片环'),tr(`{0} 环`, st.ringsComplete)],[tr('正在拼装'),st.building===null?'—':tr(`第 {0} / 6 块`, st.building+1)],[tr('出渣（原状土）'),`${fmt(st.muck,1)} m³`]];foot=tr(`按官方目标“每周 1 英里”换算；模拟时间 {0} 分钟`, fmt(pose.tMin,1));}
    if(mode==='porpoise'){label=tr('已掘进');value=fmt(pose.s,0);unit='m';note=tr(`按目标速度约需 {0} 小时`, fmt(pose.hours,1));
      title=tr('钻入钻出 · 实时读数');rows=[[tr('已掘进'),`${fmt(pose.s,0)} m`],[tr('刀盘埋深'),`${fmt(pose.depth,1)} m`],[tr('当前坡度'),`${fmt(pose.slopePct,1)} %`],[tr('已拼管片'),tr(`约 {0} 环`, pose.rings)]];foot=tr('坡度 8°、埋深 12 m 为示意；用时按官方目标速度换算');}
    if(mode==='compare'){label=tr('公路隧道 / Prufrock');value=fmt(areaRatio('road'),1);unit='×';note=tr('断面积之比 = 直径之比的平方');
      title=tr('同一比例 · 断面积');rows=[['Prufrock',`${fmt(area(SPEC.bore),1)} m²`],[tr('地铁盾构'),`${fmt(area(SECTIONS[1].d),1)} m² · ×${fmt(areaRatio('subway'),1)}`],[tr('公路隧道'),`${fmt(area(SECTIONS[2].d),1)} m² · ×${fmt(areaRatio('road'),1)}`]];foot=tr('每挖 1 米要运走的土与断面积成正比');}
    $('readout').hidden=!rows;if(rows){$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit}</small>`;$('state-note').textContent=note;
    if(mode==='cycle')$('scene-title').textContent=pose.phase===1?tr('拼装机放管片时，推进照样不停'):pose.phase===2?tr('又一环拼好了'):tr('刀盘在切削，油缸在推');
    if(mode==='porpoise')$('scene-title').textContent=[tr('卡车把它拉到路边'),tr('车斗一斜，直接往下钻'),tr('在 12 米深处一路向前'),tr('从另一头钻出地面'),tr('开往下一个工地')][pose.phase];
    if(mode==='compare')$('scene-title').textContent=[tr('Prufrock：直径约 4.25 米'),tr('常见地铁盾构：约 6.5 米'),tr('单车道公路隧道：约 8.5 米'),tr('传统做法还要先挖始发井')][pose.phase];
    applyAuto();request();
  }
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],pose=sample(mode,p);
    if(mode==='explode'&&pose.labels>.02)for(const k of Object.keys(SYSTEMS))want.push({id:k,text:SYSTEMS[k].title,pos:mach.anchor(k),op:pose.labels,kind:k===selected?'sel':''});
    if(mode==='cycle')for(const [k,t] of [['thrust',tr('推进油缸')],['erector',tr('拼装机')],['muck',tr('螺旋输送机 → 皮带')],['lining',tr('新拼好的管片环')]])want.push({id:'c'+k,text:t,pos:mach.anchor(k),op:1,kind:k===selected?'sel':''});
    if(mode==='porpoise')site.anchors(pose).forEach((a,i)=>want.push({id:'p'+a.kind+i,text:a.text,pos:a.pos,op:1,kind:a.kind}));
    if(mode==='compare')cmp.anchors(pose).forEach((a,i)=>want.push({id:'k'+i,text:a.text,pos:a.pos,op:1,kind:a.kind}));
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    // nudge overlapping labels apart vertically
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-title').textContent={exterior:tr('一根会自己往前钻的钢管。'),explode:tr('拆开看：七个系统各管一件事。'),cycle:'',porpoise:'',compare:''}[key];$('scene-kicker').textContent=MODES[key].en+' / PRUFROCK';
    $('scene-note').textContent={exterior:tr('外形按公开资料重建 · 尺寸细节与配色为示意'),explode:tr('部件分离距离为示意 · 点击部件查看说明'),cycle:tr('剖切面前方的管片被隐藏 · 油缸分组收放为推测 · 画面约加速 60 倍'),porpoise:tr('真实比例 · 坡度与埋深为示意'),compare:tr('同一比例 · 始发井尺寸为示意')}[key];
    $('section').disabled=key==='cycle'||!isMachine();$('section').checked=key==='cycle'?true:section;
    document.querySelectorAll('.view-tools [data-view]').forEach(b=>b.textContent={iso:'3/4',front:isMachine()?tr('正面'):tr('前方'),side:tr('侧面'),top:tr('俯视'),rear:isMachine()?tr('背面'):tr('后方')}[b.dataset.view]);
    select(selected);draw();aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='explode')switchMode('explode',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>select(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('section').onchange=e=>{section=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!isMachine()||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;const b=renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),camera);const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};const hit=ray.intersectObjects(mach.pickable.filter(vis),false).find(h=>!cut()||h.point.z<=.01);if(hit)select(hit.object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const pose=sample(mode,p);return {mode,progress:p,playing,section:cut(),selected,pose,cycle:isMachine()?cycleState(pose.tMin):null,camera:camera.position.toArray(),target:controls.target.toArray(),stats:{...mach.stats,...site.stats},render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent)};}
  window.boringTbm={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,section:v=>{$('section').checked=v;$('section').onchange({target:{checked:v}});},
    bounds:()=>{mach.root.updateMatrixWorld(true);const b=new T.Box3().setFromObject(mach.systems.shield);return {min:b.min.toArray(),max:b.max.toArray()};},
    pick:(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1),camera);const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};return ray.intersectObjects(scene.children,true).filter(h=>vis(h.object)).slice(0,3).map(h=>({system:h.object.userData.system,type:h.object.geometry.type,color:h.object.material.color?.getHexString(),point:h.point.toArray().map(v=>+v.toFixed(2))}));},
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldSection=section;
      mode='exterior';p=.7;section=true;draw();labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(4.2,3.1,10.5);camera.lookAt(-6.2,-.35,0);camera.aspect=3840/1800;camera.fov=36;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;section=oldSection;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  switchMode('exterior',.7);select('cutter');resize();request();
}
