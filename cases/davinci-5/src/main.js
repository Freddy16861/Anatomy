import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createWorld,LAYOUT} from './world.js';
import {initStory} from './story.js';
import {initTeleopLab,initForceLab,initGasLab} from './labs.js';
import {CONSOLE} from './console.js';
import {PUBLIC,SYSTEMS,SYSTEM_KEYS,MODES,DEVICES,PORTS,CAMERA_ARM,SITE,WRIST,FF,sample,clamp,teleop,retraction,insufflate,needleDepth,needleTip,lineDist,len,sub,DEG} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
for(const k of SYSTEM_KEYS){const s=SYSTEMS[k],b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static figures come from the same pure model as the scene.
const TL0=teleop(),TL1=teleop({filter:false,scale:1}),R0=retraction('Off'),RH=retraction('High'),G0=insufflate({flow:40});
$('f-cart').innerHTML=`${PUBLIC.cart.kg} <small>kg</small>`;$('f-compute').innerHTML=`${PUBLIC.compute.toLocaleString()}<small>× Xi</small>`;$('f-ff').innerHTML=`${PUBLIC.ffCeiling} <small>N</small>`;
$('p-scale').textContent=tr(`{0} 微米`,fmt(TL1.tremorUm,0));$('p-tip').textContent=tr(`{0} 微米`,fmt(TL0.tremorUm,0));$('p-lag').textContent=`${fmt(TL0.lagMs,0)} ms`;
$('p-off').textContent=`${fmt(R0.mean,2)} N`;$('p-high').textContent=`${fmt(RH.mean,2)} N`;$('p-less').textContent=`${Math.round((1-RH.mean/R0.mean)*100)}%`;$('p-offmax').textContent=`${fmt(R0.max,1)} N`;$('p-highmax').textContent=`${fmt(RH.max,1)} N`;
$('p-vol').textContent=tr(`{0} 升`,fmt(G0.volume,1));$('p-fill').textContent=tr(`{0} 秒`,fmt(G0.tReach,1));$('p-fill5').textContent=tr(`{0} 秒`,fmt(insufflate({flow:5}).tReach,0));
$('devices').innerHTML=DEVICES.map(d=>`<div class="${d.id==='dv5'?'hero':''}"><span>${d.year}</span><strong>${d.name}</strong><b>${d.arms}<small> ${tr('臂')}</small></b><p><i>${d.port}</i> · ${d.instr}</p><p>${d.note}</p><em>${d.basis}</em></div>`).join('');
const tlab=initTeleopLab(),flab=initForceLab(),glab=initGasLab();

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#cut').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  const W=createWorld(renderer),{scene}=W,camera=new T.PerspectiveCamera(30,1,.001,60),scopeCam=new T.PerspectiveCamera(70,16/10,.002,2);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.01;controls.maxDistance=14;
  let lastInfo={calls:0,triangles:0},picked=false,mode='or',p=0,playing=false,cut=false,selected='usm',speed=1,raf=0,visible=!document.hidden,inView=true,viewHeight=2,cameraTween=null,dark=false,lastAuto=null,pose=null,t0=performance.now();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  let tris=0;scene.traverse(o=>{if(o.isMesh&&o.geometry.index)tris+=o.geometry.index.count/3;});
  $('geometry-count').textContent=tr(`4 条机械臂 · {0} 个部件系统 · 7 个自由度 · 约 {1} 千个三角面`,SYSTEM_KEYS.length,Math.round(tris/1000));
  const labelEls=new Map();let settle=0;
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const d=camera.position.distanceTo(controls.target),h=viewHeight*Math.max(1,1.05/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(1e-4,d/90);camera.far=d*40+8;camera.updateProjectionMatrix();request();}
  function pip(){if(mode!=='surgery'||!pose)return;const b=$('viewport').getBoundingClientRect(),w=Math.round(Math.min(300,b.width*.3)),h=Math.round(w*.62),x=Math.round(b.width-w-18),y=64;
    W.scopeCamera(scopeCam,pose);scopeCam.aspect=w/h;scopeCam.updateProjectionMatrix();renderer.setScissorTest(true);renderer.setScissor(x,y,w,h);renderer.setViewport(x,y,w,h);renderer.render(scene,scopeCam);renderer.setScissorTest(false);renderer.setViewport(0,0,b.width,b.height);
    const el=$('pip');el.hidden=false;el.style.width=w+'px';el.style.height=h+'px';el.style.left=x+'px';el.style.bottom=y+'px';el.style.top='auto';}
  function frame(now){raf=0;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);draw();}
    else if(mode==='surgery'&&pose&&pose.gas>.01&&pose.gas<.999)draw(false);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);lastInfo={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};pip();placeLabels();settle--;
    if((playing||cameraTween||settle>0)&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const fit=a=>{if(camera.aspect<.8)a.target.y+=a.h*.1;return a;};
  const keyOf=a=>a.target.toArray().map(v=>v.toFixed(3)).join()+a.h.toFixed(3);
  function applyAuto(force=false){const a=fit(W.frame(mode,sample(mode,p))),key=keyOf(a);if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const dir=camera.position.clone().sub(controls.target);controls.target.copy(a.target);camera.position.copy(a.target).add(dir.setLength(dir.length()*(a.h/viewHeight)));viewHeight=a.h;resize();}
  function aim(view='iso',immediate=false){const a=fit(W.frame(mode,sample(mode,p))),d=new T.Vector3(...W.dirFor(mode,view)).normalize(),end=a.target.clone().add(d.multiplyScalar(a.h*2.3));lastAuto=keyOf(a);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));request();}
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));request();}
  function select(key,user=true){selected=key;if(user)picked=true;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});draw();}
  function draw(updateUI=true){
    const s=W.apply(mode,p,{cut:cut&&mode==='cart',selected:mode==='cart'&&picked?selected:null,time:(performance.now()-t0)/1000}),m=MODES[mode];pose=s;
    if(!updateUI)return;
    const phase=m.phases[s.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit='',note='',rows=null,title='',foot='';
    if(mode==='or'){const d=PUBLIC;label=tr('推车离手术台');value=fmt(s.drive*1.6,2);unit='m';note=tr('四条臂对准四个 8 mm 的孔');
      title=tr('三台设备 · 公开参数');rows=[[tr('患者推车'),tr(`{0} kg · 高 {1}–{2} m`,d.cart.kg,fmt(d.cart.hMin,2),fmt(d.cart.hMax,2))],[tr('医生控制台'),tr(`{0} kg · {1} × {2} m`,d.console.kg,fmt(d.console.w,2),fmt(d.console.d,2))],[tr('视觉塔'),tr(`{0} kg · 内置气腹机`,d.tower.kg)],[tr('推车展开长度'),tr(`{0}–{1} m`,fmt(d.cartDeployed[0],2),fmt(d.cartDeployed[1],2))],[tr('功率'),`${d.power.tower+d.power.cart+d.power.console} VA`]];foot=tr('尺寸与重量按 Intuitive 准备指南（收起运输状态）· 房间布局为示意');}
    if(mode==='cart'){label=tr('拆解进度');value=Math.round(s.explode*100);unit='%';note=tr('点击部件看说明');
      title=tr('患者推车 · 读数');rows=[[tr('重量'),`${PUBLIC.cart.kg} kg`],[tr('高度'),`${fmt(PUBLIC.cart.hMin,2)}–${fmt(PUBLIC.cart.hMax,2)} m`],[tr('收起尺寸'),`${fmt(PUBLIC.cart.w,2)} × ${fmt(PUBLIC.cart.d,2)} m`],[tr('额定功率'),`${PUBLIC.power.cart} VA`],[tr('断电备用'),tr(`{0} 分钟`,PUBLIC.cartBackupMin)]];foot=tr('外形按官方照片；内部电机与电池为推测');}
    if(mode==='rcm'){const c=s.arm,dC=len(sub(c.C,sample('rcm',0).arm.C))*1000;label=tr('器械轴线离远心点');value=fmt(s.err,3);unit='mm';note=tr('由模型逐帧计算：平行四边形保证它始终为 0');
      title=tr('远心点 · 实时读数');rows=[[tr('轴线偏离远心点'),`${fmt(s.err,3)} mm`],[tr('俯仰 θ'),`${fmt(s.theta,1)}°`],[tr('偏航 φ'),`${fmt(s.phi,1)}°`],[tr('插入深度'),`${fmt(s.ins,0)} mm`],[tr('导轨顶端移动'),`${fmt(dC,0)} mm`]];foot=tr('原理有依据（机械远心点）· 连杆长度为推测');}
    if(mode==='wrist'){const q=s.q;label=tr('手腕俯仰');value=fmt(q.pitch,0);unit='°';note=tr('四个驱动盘 → 三对钢缆 + 整杆旋转');
      title=tr('EndoWrist · 实时读数');rows=[[tr('俯仰 / 偏航'),`${fmt(q.pitch,0)}° / ${fmt(q.yaw,0)}°`],[tr('夹爪张开'),`${fmt(q.grip,0)}°`],[tr('整杆旋转'),`${fmt(q.roll,0)}°`],[tr('夹爪 1 驱动盘'),`${fmt(s.discs.jaw1,1)}°`],[tr('夹爪钢缆位移'),`${fmt(s.travel.jaw1[0],2)} mm`]];foot=tr('8 mm 与 7 自由度有依据 · 滑轮半径与耦合系数为推测');}
    if(mode==='console'){const ht=Math.hypot(...s.hand),tt=Math.hypot(...s.tip);label=tr('运动缩放');value=`${s.scale}:1`;note=s.clutch?tr('离合中：手在动，器械不动'):tr('手的位移按比例缩小后送到器械');
      title=tr('主从控制 · 实时读数');rows=[[tr('手柄位移'),`${fmt(ht,1)} mm`],[tr('器械尖端位移'),`${fmt(tt,1)} mm`],[tr('离合'),s.clutch?tr('踩下'):'—'],[tr('手抖（手柄处）'),tr(`{0} 微米`,fmt(TL1.tremorUm,0))],[tr('手抖（器械尖端）'),tr(`{0} 微米`,fmt(TL0.tremorUm,0))]];foot=tr('缩放档位与滤波截止为示意 · 生理震颤 8–12 Hz 按文献');}
    if(mode==='surgery'){label=tr('器械尖端的力');value=fmt(s.force,2);unit='N';note=tr(`力反馈：Medium · 超过 {0} N 不再定量`,PUBLIC.ffCeiling);
      title=tr('腹腔内 · 实时读数');rows=[[tr('腹腔压力'),`${fmt(s.pressure,0)} / ${PUBLIC.pSet} mmHg`],[tr('2 号臂提拉'),`${fmt(s.liftForce,2)} N`],[tr('4 号臂进针'),`${fmt(s.needleForce,2)} N`],[tr('针尖深度'),`${fmt(needleDepth(s.phi),1)} mm`],[tr('力反馈档位'),'Medium']];foot=tr('组织与穿刺力为示意模型，落在临床实测 1.3–1.8 N 中位数附近');}
    if(mode==='compare'){const d=DEVICES[Math.min(3,s.phase)];label=d.name;value=d.year;unit='';note=d.note;title=tr('四代 · 对比');rows=DEVICES.map(x=>[x.name,`${x.year} · ${x.arms} · ${x.instr}`]);foot=tr('同一比例 · 外形为示意');}
    $('readout').hidden=!rows;if(rows){$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit}</small>`;$('state-note').textContent=note;
    $('gauge').hidden=mode!=='surgery';if(mode==='surgery'){$('gauge-v').textContent=fmt(s.force,2);$('gauge-bar').style.width=`${Math.min(100,s.force/PUBLIC.ffCeiling*100)}%`;}
    $('pip').hidden=mode!=='surgery';
    if(titles[mode]==='')$('scene-title').textContent=phase;
    applyAuto();request();
  }
  const WP=p=>new T.Vector3(...p);
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],s=pose||sample(mode,p);
    if(mode==='or'){if(s.phase===0){const cp=W.consoleOR.root.localToWorld(WP([0,1.65,0])),tp=W.room.children.length?WP([LAYOUT.tower.p[0],2.15,LAYOUT.tower.p[2]]):null;
        want.push({id:'cart',text:tr(`患者推车 · {0} kg`,PUBLIC.cart.kg),pos:W.cart.root.localToWorld(WP([0,2.12,1.2])),kind:'sel'},{id:'con',text:tr(`医生控制台 · {0} kg`,PUBLIC.console.kg),pos:cp,kind:''},{id:'tow',text:tr(`视觉塔 · {0} kg`,PUBLIC.tower.kg),pos:tp,kind:''},{id:'pt',text:tr('病人（铺巾下，示意）'),pos:WP([-.4,1.0,0]),kind:''});}
      if(s.phase>=2&&s.phase<=3)PORTS.forEach((r,i)=>want.push({id:'port'+i,text:i===CAMERA_ARM?tr(`{0} 号臂 · 镜头`,i+1):tr(`{0} 号臂`,i+1),pos:WP([r[0],r[1]+.03,r[2]]),kind:i===CAMERA_ARM?'sel':''}));
      if(s.phase===4)want.push({id:'surg',text:tr('主刀：几米外，坐着操作'),pos:W.consoleOR.root.localToWorld(WP([0,1.55,.6])),kind:'sel'},{id:'mon',text:tr('助手看的 2D 屏'),pos:WP([LAYOUT.tower.p[0]-.05,2.1,LAYOUT.tower.p[2]+.2]),kind:''});}
    if(mode==='cart'&&s.labels>.02)for(const k of SYSTEM_KEYS)want.push({id:k,text:SYSTEMS[k].title,pos:W.cart.anchor(k),op:s.labels,kind:k===selected?'sel':''});
    if(mode==='rcm'){const c=s.arm;want.push({id:'r',text:tr('远心点 = 戳卡'),pos:WP(c.R),kind:'sel'},{id:'t',text:tr('器械尖端'),pos:WP(c.tip),kind:''});if(s.phase>=1)want.push({id:'c',text:tr('导轨顶端扫过的路'),pos:WP(c.C),kind:''},{id:'p',text:tr('平行四边形'),pos:WP(c.B),kind:''});if(s.phase>=2)want.push({id:'y',text:tr('偏航轴'),pos:WP(c.A),kind:''});}
    if(mode==='wrist'){const L=(id,text,mm,on=true,kind='')=>on&&want.push({id,text,pos:W.big.root.localToWorld(WP(mm)),kind});
      L('disc',tr('驱动盘 × 4'),[-25,400,-30],s.phase<=2&&s.explode>.3,'sel');L('cap',tr('绞盘 · 钢缆缠在上面'),[25,395,30],s.phase===1||s.phase===2);L('shaft',tr('8 mm 杆'),[6,250,0],s.phase<=2);
      L('pitch',tr('俯仰关节'),[6,0,0],s.phase>=3,'sel');L('jaw',tr('两片夹爪 · 共用偏航轴'),[6,-14,4],s.phase>=4);L('cable',tr('钢缆 · 一拉一放'),[4,30,3],s.phase>=2&&s.cables>.5);}
    if(mode==='console'){const C=p=>W.consoleLab.root.localToWorld(WP(p));want.push({id:'v',text:tr('观察窗 · 3D'),pos:C([0,1.5,.3]),kind:''});if(s.phase>=1)want.push({id:'h',text:tr('手走的路'),pos:C([CONSOLE.hand[0]+.04,CONSOLE.hand[1]+.05,CONSOLE.hand[2]]),kind:'sel'},{id:'tp',text:tr(`器械尖端走的路（÷{0}，放大 3 倍画）`,s.scale),pos:C([.62,1.2,.42]),kind:''});
      want.push({id:'ped',text:tr('脚踏板：离合、镜头、能量'),pos:C([0,.18,.42]),kind:s.clutch?'sel':''});}
    if(mode==='surgery'){want.push({id:'n',text:tr('弯针 26 mm'),pos:WP(needleTip(s.phi)),kind:''},{id:'f',text:tr(`尖端力 {0} N`,fmt(s.force,2)),pos:WP([SITE.c[0],SITE.c[1]+.02,SITE.c[2]-.01]),kind:'sel'});
      if(s.phase===0)want.push({id:'g',text:tr(`CO₂ → {0} mmHg`,PUBLIC.pSet),pos:WP([PORTS[0][0]-.02,PORTS[0][1]-.04,PORTS[0][2]]),kind:'sel'});if(s.phase>=1)want.push({id:'l',text:tr('2 号臂提起切口边缘'),pos:WP([SITE.c[0]-.01,SITE.c[1]+.012,SITE.c[2]-.02]),kind:''});}
    if(mode==='compare'){const xs=W.lineup.xs;DEVICES.forEach((d,k)=>{if(s.reveal[k]>.5)want.push({id:d.id,text:`${d.name} · ${d.year}`,pos:WP([xs[d.id]-.4,-.02,.6]),kind:d.id==='dv5'?'sel':''});});}
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){if(!w.pos)continue;let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?(w.op??1):0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4&&b.y>=a.y-a.h){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={or:tr('设备尺寸按 Intuitive 准备指南 · 房间布局、病人与铺巾为示意'),cart:tr('外形按官方产品照 · 点击部件看说明'),rcm:tr('机械远心点原理有依据 · 连杆长度为推测'),wrist:tr('8 mm 与 7 自由度有依据 · 内部滑轮与钢缆走向为推测'),console:tr('外形按官方产品照 · 主刀人形为示意'),surgery:tr('腹腔、组织与缝合动作为示意 · 力的量级按临床研究'),compare:tr('同一比例 · 各代外形为示意')};
  const titles={or:'',cart:tr('从轮子到钳子尖。'),rcm:'',wrist:'',console:'',surgery:'',compare:tr('同一副骨架，第五次升级。')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-title').textContent=titles[key]||MODES[key].phases[0];$('scene-kicker').textContent=MODES[key].en+' / DA VINCI 5';$('scene-note').textContent=notes[key];
    $('cut').disabled=key!=='cart';$('cut').checked=cut&&key==='cart';
    select(selected,false);aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='cart')switchMode('cart',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>{if(mode!=='cart')focus(b.dataset.system);else select(b.dataset.system);});document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('cut').onchange=e=>{cut=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect(),r=new T.Raycaster();r.setFromCamera(new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1),camera);return r;};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(mode!=='cart'||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;
    const hits=ray(e.clientX,e.clientY).intersectObjects(W.cart.all().filter(vis),false).filter(h=>h.object.userData.system);if(hits[0])select(hits[0].object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const s=sample(mode,p);return {mode,progress:p,playing,cut,selected,phase:s.phase,camera:camera.position.toArray(),target:controls.target.toArray(),render:lastInfo,reduced:reduced.matches,inView,labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent),readout:[...document.querySelectorAll('#readout-rows dd')].map(d=>d.textContent),pip:!$('pip').hidden};}
  window.davinci5={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,cut:v=>{$('cut').checked=v;$('cut').onchange({target:{checked:v}});},
    bounds:name=>{const g=name==='cart'?W.cart.root:name==='console'?W.consoleLab.root:W.scene;g.updateMatrixWorld(true);const b=new T.Box3();g.traverse(o=>{if(o.isMesh&&vis(o)&&o.material.opacity!==0&&!(o.material.depthTest===false))b.expandByObject(o);});return {min:b.min.toArray(),max:b.max.toArray()};},
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    armState:i=>{const c=W.cart.arms[i].chain;return c?{R:c.R,C:c.C,u:c.u,tip:c.tip,err:lineDist(c.R,c.C,c.u)}:null;},
    world:W,labs:{teleop:()=>tlab?.state(),force:()=>flab?.state(),gas:()=>glab?.state()},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldCut=cut,oldPicked=picked;
      mode='or';p=.8;cut=false;picked=false;draw();labelEls.forEach(e=>e.style.opacity=0);$('pip').hidden=true;
      camera.position.set(-3.9,2.75,-3.3);camera.lookAt(-.05,1.12,.3);camera.aspect=3840/1800;camera.fov=30;camera.near=.02;camera.far=40;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;cut=oldCut;picked=oldPicked;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  switchMode('or',.82);select('usm',false);resize();request();
  initStory(reduced);
}
