import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createWorld,ROBOT_MODES} from './world.js';
import {initStory} from './story.js';
import {PUBLIC,SPEC,SYSTEMS,MODES,DESIGNS,ACTUATORS,GAIT,BOX,sample,clamp,runtimeH,kneeLoad,harmonicRatio,rollerForce,motorTorqueFor,ROLLER,handDoF,handActuators,footCentreZ,soleCorners,fk,G} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const hex=c=>'#'+c.toString(16).padStart(6,'0');
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static figures come from the same pure model as the scene.
const count=d=>ACTUATORS.filter(a=>a.d===d).length;
$('legend-rows').innerHTML=DESIGNS.map((d,i)=>`<div><i class="${d.kind==='linear'?'lin':''}" style="background:${hex(d.color)}"></i>${d.name}<b>×${count(i)}</b></div>`).join('');
$('designs').innerHTML=DESIGNS.map((d,i)=>{const where=[...new Set(ACTUATORS.filter(a=>a.d===i).map(a=>a.name.replace(/^[左右]/,'').replace(/ [AB]$/,'')))].join(tr('、'));
  return `<div><i style="background:${hex(d.color)}"></i><span>${d.kind==='rotary'?tr('ROTARY / 旋转'):tr('LINEAR / 直线')}</span><strong>${fmt(d.rating,0)} ${d.unit}</strong><em>×${count(i)}</em><p>${where}</p></div>`;}).join('');
$('f-height').innerHTML=`${fmt(PUBLIC.heightM,2)} <small>m</small>`;$('f-mass').innerHTML=`${fmt(PUBLIC.massKg,0)} <small>kg</small>`;$('f-bat').innerHTML=`${PUBLIC.batteryKWh} <small>kWh</small>`;
$('p-sit').textContent=tr(`{0} 小时`, fmt(runtimeH(PUBLIC.sitW),0));$('p-walk').textContent=tr(`{0} 小时`, fmt(runtimeH(PUBLIC.walkW),1));
$('p-piano').textContent=`${fmt(PUBLIC.pianoKg*G,0)} N`;$('p-piano-share').textContent=`${Math.round(PUBLIC.pianoKg*G/PUBLIC.linearN[2]*100)}%`;
$('p-ratio').textContent=`${harmonicRatio()} : 1`;$('p-motor').textContent=`${fmt(motorTorqueFor(PUBLIC.linearN[2]),1)} N·m`;$('p-dof').textContent=tr(`{0} 个自由度 · {1} 个执行器`, handDoF(), handActuators());

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#ghost').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  const W=createWorld(renderer),{scene,robot}=W;
  const camera=new T.PerspectiveCamera(30,1,.02,80);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.15;controls.maxDistance=14;
  let mode='exterior',p=0,playing=false,ghost=false,selected='shell',speed=1,raf=0,visible=!document.hidden,inView=true,viewHeight=2,cameraTween=null,dark=false,lastAuto=null,pose=null;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  $('geometry-count').textContent=tr(`{0} 个建模零件 · {1} 个旋转 + {2} 个直线执行器 · 每只手 {3} 自由度`, robot.stats.parts.toLocaleString(), robot.stats.rotary, robot.stats.linear, handDoF());
  const labelEls=new Map();let settle=0;
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const h=viewHeight*Math.max(1,1.05/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*camera.position.distanceTo(controls.target))));camera.updateProjectionMatrix();request();}
  function frame(now){raf=0;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);draw();}
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0)&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const isRobot=()=>ROBOT_MODES.has(mode);
  // Portrait screens: aim a little higher so the subject sits below the readout overlay.
  const fit=a=>{if(camera.aspect<.8)a.target.y+=a.h*.13;return a;};
  function applyAuto(force=false){
    const a=fit(W.frame(mode,sample(mode,p))),key=a.target.toArray().map(v=>v.toFixed(3)).join()+a.h.toFixed(3);
    if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const dir=camera.position.clone().sub(controls.target);
    controls.target.copy(a.target);camera.position.copy(a.target).add(dir.setLength(dir.length()*(a.h/viewHeight)));viewHeight=a.h;resize();
  }
  function aim(view='iso',immediate=false){
    const a=fit(W.frame(mode,sample(mode,p))),end=a.target.clone().add(new T.Vector3(...W.dirFor(mode,view)).normalize().multiplyScalar(a.h*2.25));
    lastAuto=a.target.toArray().map(v=>v.toFixed(3)).join()+a.h.toFixed(3);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));request();}
  function select(key){selected=key;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});draw();}
  function draw(){
    const s=W.apply(mode,p,{ghost:ghost&&isRobot(),selected:isRobot()&&(mode==='explode'||selected!=='shell'||ghost)?selected:null}),m=MODES[mode];pose=s;
    $('legend').hidden=!(ghost&&isRobot());
    const phase=m.phases[s.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit='',note='',rows=null,title='',foot='';
    if(mode==='exterior'){label=tr('快走续航');value=fmt(runtimeH(PUBLIC.walkW),1);unit='h';note=tr(`2.3 kWh ÷ 约 500 W；坐着约 {0} 小时`, fmt(runtimeH(PUBLIC.sitW),0));
      title=tr('整机 · 公开参数');rows=[[tr('身高（计划）'),`${fmt(PUBLIC.heightM,2)} m`],[tr('体重（计划）'),`${fmt(PUBLIC.massKg,0)} kg`],[tr('电池'),`${PUBLIC.batteryKWh} kWh`],[tr('身体执行器'),tr(`{0} 个 · 6 种`, robot.stats.actuators)]];foot=tr('AI Day 2021 计划值与 AI Day 2022 公布值');}
    if(mode==='explode'){label=tr('拆解进度');value=Math.round(s.explode*100);unit='%';note=tr('部件分离距离为示意');}
    if(mode==='walk'){const w=s.walk,F=fk(s.pose),inside=pointInPoly(w.zmp,soleCorners(F,w.stance));label=tr('步速（示意）');value=fmt(GAIT.speed*3.6,1);unit='km/h';note=tr(`AI Day 2021 计划最高约 {0} km/h`, fmt(PUBLIC.topSpeedKmh,0));
      title=tr('线性倒立摆 · 实时读数');rows=[[tr('支撑脚'),w.stance==='L'?tr('左脚'):tr('右脚')],[tr('ZMP 在脚掌内'),inside?tr('是'):tr('否')],[tr('重心前进速度'),`${fmt(w.vz,2)} m/s`],[tr('重心领先支撑点'),`${fmt((w.com[2]-w.zmp[2])*100,1)} cm`],[tr('已走'),tr(`{0} 步 · {1} m`, w.k, fmt(w.com[2]+GAIT.S/2,2))]];foot=tr(`重心高 {0} m、步长 {1} m、每步 {2} s 为示意 · 画面放慢 {3} 倍`, fmt(GAIT.zc,2), fmt(GAIT.S,2), fmt(GAIT.Ts,2), GAIT.slow);}
    if(mode==='lift'){const k=kneeLoad(s.lift);label=tr('膝推杆出力');value=fmt(k.force,0);unit='N';note=tr(`占 8,000 N 额定的 {0}%`, fmt(k.share*100,0));
      title=tr('下蹲搬箱 · 每条腿');rows=[[tr('推杆出力'),`${fmt(k.force,0)} N`],[tr('膝关节扭矩'),`${fmt(k.torque,1)} N·m`],[tr('膝关节弯曲'),`${fmt(k.theta*180/Math.PI,0)}°`],[tr('推杆力臂'),`${fmt(k.arm*1000,0)} mm`],[tr('重心偏离脚掌中心'),`${fmt(Math.abs(s.lift.com.c[2]-footCentreZ)*1000,0)} mm`]];foot=tr(`箱子 {0} kg（计划载重 45 磅）· 质量分布与推杆布置为示意`, fmt(BOX.kg,1));}
    if(mode==='actuator'){const a=s.act;label=tr('推杆行程');value=fmt(a.travel*1000,1);unit='mm';note=tr(`导程 {0} mm/圈（示意）`, ROLLER.lead*1000);
      title=tr('执行器 · 实时读数');rows=[[tr('电机转数'),tr(`{0} 圈`, fmt(a.motorRev,2))],[tr('螺母行程'),`${fmt(a.travel*1000,1)} mm`],[tr('输出法兰转角'),`${fmt(Math.abs(a.out)*180/Math.PI,1)}°`],[tr('谐波减速比'),`${harmonicRatio()} : 1`],[tr('电机 3 N·m 时推力'),`${fmt(rollerForce(3),0)} N`]];foot=tr('柔轮 100 齿 / 刚轮 102 齿、导程与效率为示意；原理公式真实');}
    if(mode==='hand'){const h=s.hand,mid=h.fingers.find(f=>f.id==='middle');label=tr('贴合手指');value=h.holding;unit='/ 5';note=tr('碰到罐子的指节先停，其余继续弯');
      title=tr('腱绳手 · 实时读数');rows=[[tr('接触手指'),`${h.holding} / 5`],[tr('中指腱绳行程'),`${fmt(mid.travel*1000,1)} mm`],[tr('中指关节'),mid.th.map(t=>Math.round(t*180/Math.PI)+'°').join(' / ')],[tr('自由度 / 执行器'),`${handDoF()} / ${handActuators()}`]];foot=tr('行程 = Σ 滑轮半径 × 关节转角；滑轮半径与关节限位为示意');}
    $('readout').hidden=!rows;if(rows){$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit}</small>`;$('state-note').textContent=note;
    if(mode==='walk')$('scene-title').textContent=s.walk.stance==='L'?tr('左脚撑住，身体往前“倒”'):tr('右脚接住，再往前“倒”');
    if(mode==='lift')$('scene-title').textContent=[tr('站在箱子前'),tr('屁股后移，身体前倾'),tr('五指收紧'),tr('腿和背一起发力'),tr('重心始终压在脚掌中间')][s.phase];
    if(mode==='actuator')$('scene-title').textContent=[tr('电机转子带着凸轮和丝杠转'),tr('柔轮被凸轮撑成椭圆，和刚轮咬合'),tr('转很多圈，只输出一点点——但力大')][s.phase];
    if(mode==='hand')$('scene-title').textContent=[tr('五指张开，罐子移进掌心'),tr('拇指转到对面'),tr('腱绳收紧，指节逐个贴上'),tr('五指握住'),tr('放松腱绳，手指弹开')][s.phase];
    applyAuto();request();
  }
  function pointInPoly(pt,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[2]>pt[2])!==(b[2]>pt[2])&&pt[0]<(b[0]-a[0])*(pt[2]-a[2])/(b[2]-a[2])+a[0])c=!c;}return c;}
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],s=pose||sample(mode,p);
    if(mode==='explode'&&s.labels>.02)for(const k of Object.keys(SYSTEMS))want.push({id:k,text:SYSTEMS[k].title,pos:robot.anchor(k),op:s.labels,kind:k===selected?'sel':''});
    if(mode==='actuator')W.act.anchors().forEach(a=>want.push({...a,op:1,kind:''}));
    if(mode==='hand')W.hand.anchors().forEach(a=>want.push({...a,op:1,kind:''}));
    if(mode==='walk'){want.push({id:'com',text:tr('重心'),pos:W.props.com.position.clone().add(new T.Vector3(.04,.02,0)),op:1,kind:''});want.push({id:'zmp',text:tr('ZMP · 支撑点'),pos:new T.Vector3(...s.walk.zmp),op:1,kind:'sel'});}
    if(mode==='lift'){want.push({id:'com',text:tr('全身重心'),pos:W.props.com.position.clone().add(new T.Vector3(.04,.02,0)),op:1,kind:''});want.push({id:'knee',text:tr('膝推杆'),pos:robot.bones.thighR.localToWorld(new T.Vector3(0,-.25,.05)),op:1,kind:'sel'});}
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4&&b.y>=a.y-a.h){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={exterior:tr('外形按官方图与展厅实拍重建 · 曲面细节为示意'),explode:tr('部件分离距离为示意 · 点击部件查看说明'),walk:tr('线性倒立摆模型 · 步态参数为示意'),lift:tr('静力平衡实时计算 · 质量分布为示意'),actuator:tr('约放大 5 倍 · 剖开朝向观察者的一半'),hand:tr('Gen 2：11 自由度 · 6 执行器 · 驱动单元位置为示意')};
  const titles={exterior:tr('1.73 米，28 个关节“肌肉”。'),explode:tr('拆开看：七个系统各管一件事。'),walk:'',lift:'',actuator:'',hand:''};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-title').textContent=titles[key];$('scene-kicker').textContent=MODES[key].en+' / OPTIMUS';$('scene-note').textContent=notes[key];
    $('ghost').disabled=!isRobot();$('ghost').checked=ghost&&isRobot();
    select(selected);aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='explode')switchMode('explode',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>select(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('ghost').onchange=e=>{ghost=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect(),r=new T.Raycaster();r.setFromCamera(new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1),camera);return r;};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!isRobot()||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;
    const hits=ray(e.clientX,e.clientY).intersectObjects(robot.pickable.filter(vis),false).filter(h=>h.object.userData.system&&!(ghost&&h.object.userData.system==='shell'));if(hits[0])select(hits[0].object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const s=sample(mode,p);return {mode,progress:p,playing,ghost,selected,phase:s.phase,camera:camera.position.toArray(),target:controls.target.toArray(),stats:robot.stats,render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent),readout:[...document.querySelectorAll('#readout-rows dd')].map(d=>d.textContent)};}
  window.optimus={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),look:(pos,target,h)=>{cameraTween=null;camera.position.set(...pos);controls.target.set(...target);viewHeight=h;lastAuto=null;resize();request();},select,focus,ghost:v=>{$('ghost').checked=v;$('ghost').onchange({target:{checked:v}});},
    bounds:()=>{robot.root.updateMatrixWorld(true);const b=new T.Box3();robot.root.traverse(o=>{if(o.isMesh&&vis(o))b.expandByObject(o);});return {min:b.min.toArray(),max:b.max.toArray()};},
    pick:(cx,cy)=>ray(cx,cy).intersectObjects(scene.children,true).filter(h=>vis(h.object)).slice(0,3).map(h=>({system:h.object.userData.system,point:h.point.toArray().map(v=>+v.toFixed(3))})),
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    linearLengths:()=>robot.linears.map(l=>({id:l.a.id,L:l.g.userData.length})),
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldGhost=ghost,oldSel=selected;
      mode='exterior';p=.74;ghost=false;selected='shell';draw();labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(2.55,1.12,3.65);camera.lookAt(-.62,.84,.1);camera.aspect=3840/1800;camera.fov=27;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;ghost=oldGhost;selected=oldSel;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  switchMode('exterior',.3);select('shell');resize();request();
  initStory(reduced);
}
