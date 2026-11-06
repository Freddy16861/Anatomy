import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createWorld} from './world.js';
import {initStory} from './story.js';
import {initBendLab,initTorqueLab,initLife} from './labs.js';
import {PUBLIC,SYSTEMS,MODES,DEVICES,PHONE_KEYS,HINGE_KEYS,STACK,FLEX,LH,DELTA_C,DEG,PIVOT,GEAR,CAM,HALF,G,ENGINES,sample,clamp,flexState,uClosed,utgStrain,freeStopRange,wingPose,armSlide,halfTurn,camLift,hingeTorque,lifeYears,testRate,testCycleS} from './data.js';
import {SC} from './phone.js';
import {LINE} from './lineup.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
for(const [keys,label] of [[PHONE_KEYS,tr('整机')],[HINGE_KEYS,tr('铰链')]]){const h=document.createElement('div');h.className='sys-group';h.textContent=label;$('systems').append(h);
  for(const k of keys){const s=SYSTEMS[k],b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static figures come from the same pure model as the scene.
const closed=flexState(0),fs=freeStopRange(),uT=uClosed();
$('f-thick').innerHTML=`${PUBLIC.Tclosed} / ${PUBLIC.Topen} <small>mm</small>`;$('f-size').innerHTML=`${PUBLIC.H} × ${PUBLIC.Wopen} <small>mm</small>`;$('f-mass').innerHTML=`${PUBLIC.mass} <small>g</small>`;
$('p-len').textContent=`${fmt(2*LH,1)} mm`;$('p-r').textContent=`${fmt(closed.Rmin,2)} mm`;$('p-strain').textContent=`${fmt(closed.strain*100,2)}%`;$('p-utg').textContent=`${STACK.layers[1].t*1000} µm`;
$('p-wing').textContent=`${fmt(wingPose(0).a/DEG,1)}°`;$('p-u').textContent=`${fmt(uT,1)} mm`;$('p-gap').textContent=`${fmt(closed.gap,1)} mm`;
$('p-fs').textContent=`${fs[0]}° – ${fs[1]}°`;$('p-g').textContent=`${fmt(HALF.m*G*HALF.d,0)} N·mm`;$('p-fr').textContent=`${fmt(hingeTorque(90).friction,0)} N·mm`;
$('p-rate').textContent=tr(`{0} 次`,Math.round(testRate()).toLocaleString());$('p-cycle').textContent=tr(`{0} 秒`,fmt(testCycleS(),2));$('p-years').textContent=tr(`{0} 年`,fmt(lifeYears(100),1));
$('devices').innerHTML=DEVICES.map(d=>tr(`<div class="{0}"><span>{1}</span><strong>{2}</strong><b>{3}<small> mm</small></b><p><i>{4}</i></p><p>{5}</p><em>{6}</em></div>`,d.id==='fold7'?'hero':'',String(d.year),d.name,fmt(d.folded,1),tr(`展开 {0} mm`,fmt(d.open,1)),d.hinge==='u'?tr('U 形铰链 · 合上有楔形缝'):tr('水滴铰链 · 合上贴紧'),d.basis)).join('');
const blab=initBendLab(),tlab=initTorqueLab();initLife();

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#cut').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  const W=createWorld(renderer),{scene}=W,camera=new T.PerspectiveCamera(30,1,.002,200);W.rig.attach(W.ph.halves);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.03;controls.maxDistance=40;
  let picked=false,mode='fold',p=0,playing=false,cut=false,selected='wings',speed=1,raf=0,visible=!document.hidden,inView=true,viewHeight=1,cameraTween=null,dark=false,lastAuto=null,pose=null;const t0=performance.now();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  let tris=0;scene.traverse(o=>{if(o.isMesh&&o.geometry.index)tris+=o.geometry.index.count/3;else if(o.isMesh&&o.geometry.attributes.position)tris+=o.geometry.attributes.position.count/3;});
  $('geometry-count').textContent=tr(`{0} 个零件 · {1} 个同步齿轮 · {2} 片碟簧 · 约 {3} 千个三角面`,W.ph.counts.parts,W.ph.counts.gears,W.ph.counts.springs,Math.round(tris/1000));
  const labelEls=new Map();let settle=0;
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const d=camera.position.distanceTo(controls.target),h=viewHeight*Math.max(1,1.05/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(5e-4,d/14);camera.far=d*8+8;camera.updateProjectionMatrix();request();}
  function frame(now){raf=0;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);}
    draw(playing);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0)&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const fit=a=>{if(camera.aspect<.8)a.target.y+=a.h*.08;return a;};
  const autoKey=a=>a.target.toArray().map(v=>v.toFixed(4)).join()+a.h.toFixed(4)+(a.dir?a.dir.toArray().map(v=>v.toFixed(3)).join():'');
  function applyAuto(force=false){
    const a=fit(W.frame(mode,sample(mode,p))),key=autoKey(a);
    if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const dir=a.dir?a.dir.clone().setLength(camera.position.distanceTo(controls.target)):camera.position.clone().sub(controls.target);
    controls.target.copy(a.target);camera.position.copy(a.target).add(dir.setLength(dir.length()*(a.h/viewHeight)));viewHeight=a.h;resize();
  }
  function aim(view='iso',immediate=false){
    const a=fit(W.frame(mode,sample(mode,p))),d=a.dir&&view==='iso'?a.dir.clone():new T.Vector3(...W.dirFor(mode,view)).normalize(),end=a.target.clone().add(d.multiplyScalar(a.h*2.25));
    lastAuto=autoKey(a);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));request();}
  function select(key,user=true){selected=key;if(user)picked=true;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});draw();}
  let lastUI='';
  function draw(updateUI=true){
    const s=W.apply(mode,p,{cut,selected:picked&&mode==='teardown'?selected:null,time:(performance.now()-t0)/1000}),m=MODES[mode];pose=s;
    if(!updateUI)return;
    const phase=m.phases[s.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit='',note='',rows=null,title='',foot='';
    if(mode==='fold'){const st=flexState(s.alpha),sl=armSlide(s.alpha);label=tr('开合角度');value=fmt(s.alpha,0);unit='°';note=s.alpha<1?tr('合上 8.9 mm'):s.alpha>179?tr('展平 4.2 mm'):s.hold?tr('松手也能停住'):tr('凸轮正把它吸过去');
      title=tr('开合 · 实时读数');rows=[[tr('开合角度'),`${fmt(s.alpha,0)}°`],[tr('屏幕最小弯曲半径'),Number.isFinite(st.Rmin)?`${fmt(st.Rmin,2)} mm`:'∞'],[tr('UTG 弯曲应变'),`${fmt(st.strain*100,2)}%`],[tr('翼板转角'),`${fmt(wingPose(s.alpha).a/DEG,1)}°`],[tr('机身沿摆臂滑动'),`${fmt(sl.u-armSlide(180).u,2)} mm`],[tr('凸轮升程'),`${fmt(camLift(halfTurn(s.alpha))*1000,0)} µm`]];foot=tr('全部由弯曲段长度不变的模型算出；滑动与凸轮参数为示意');}
    if(mode==='teardown'){label=tr('拆解进度');value=Math.round(s.explode*100);unit='%';note=tr('外形按官方照片 · 内部布局为示意');
      title=tr('整机 · 读数');rows=[[tr('展开'),`${PUBLIC.H} × ${PUBLIC.Wopen} × ${PUBLIC.Topen} mm`],[tr('合上'),`${PUBLIC.H} × ${PUBLIC.Wclosed} × ${PUBLIC.Tclosed} mm`],[tr('重量'),`${PUBLIC.mass} g`],[tr('内屏 / 外屏'),`${PUBLIC.mainIn}″ / ${PUBLIC.coverIn}″`],[tr('电池'),tr(`{0} mAh（两块）`,PUBLIC.battery.toLocaleString())],[tr('铰链'),tr(`薄 {0}%，轻 {1}%`,PUBLIC.hingeThinner,PUBLIC.hingeLighter)]];foot=tr('尺寸、重量与百分比按 Samsung；铰链内部为同类专利的通用结构');}
    if(mode==='mechanism'){const sl=armSlide(s.alpha);label=tr('半边转角');value=fmt(halfTurn(s.alpha)/DEG,1);unit='°';note=tr(`齿轮：−{0}° / +{0}° / −{0}° / +{0}°`,fmt(halfTurn(s.alpha)/DEG,0));
      title=tr('铰链引擎 · 读数');rows=[[tr('开合角度'),`${fmt(s.alpha,0)}°`],[tr('摆臂转角（左 / 右）'),`${fmt(halfTurn(s.alpha)/DEG,1)}° / ${fmt(halfTurn(s.alpha)/DEG,1)}°`],[tr('滑块位置'),`${fmt(sl.u,2)} mm`],[tr('滑块偏离摆臂'),`${fmt(Math.abs(sl.v-PIVOT.k)*1000,0)} µm`],[tr('凸轮升程 / 碟簧力'),`${fmt(s.lift*1000,0)} µm / ${fmt(hingeTorque(s.alpha).F,1)} N`],[tr('翼板转角'),`${fmt(s.wing/DEG,1)}°`]];foot=tr('转轴位置由最小二乘求出；齿轮、凸轮、碟簧尺寸为示意');}
    if(mode==='drop'){label=tr('最小弯曲半径');value=Number.isFinite(s.Rmin)?fmt(s.Rmin,2):'∞';unit='mm';note=tr(`UTG 应变 {0}%（允许 {1}%）`,fmt(s.strain*100,2),fmt(STACK.utgAllow*100,1));
      title=tr('水滴截面 · 读数');rows=[[tr('开合角度'),`${fmt(s.alpha,0)}°`],[tr('弯曲段长度'),`${fmt(2*LH,1)} mm`],[tr('底部半径'),Number.isFinite(s.Rmin)?`${fmt(s.Rmin,2)} mm`:'∞'],[tr('反向弯半径'),Number.isFinite(s.Rrev)?`${fmt(s.Rrev,2)} mm`:'∞'],[tr('两半屏幕间隙'),`${fmt(s.gap,2)} mm`],[tr('同半径的 U 形合上'),`${fmt(uT,1)} mm`]];foot=tr('曲率分布与层厚为示意；长度守恒与几何为真实计算');}
    if(mode==='hover'){label=tr('合力矩 / 摩擦');value=`${fmt(Math.abs(s.net),0)} / ${fmt(s.friction,0)}`;unit='N·mm';note=s.hold?tr('停住：摩擦托得住'):s.net>0?tr('被吸向展平'):tr('被吸向合上');
      title=tr('悬停 · 读数');rows=[[tr('开合角度'),`${fmt(s.alpha,0)}°`],[tr('重力力矩'),`${fmt(s.gravity,1)} N·mm`],[tr('凸轮斜坡力矩'),`${fmt(s.ramp,1)} N·mm`],[tr('摩擦能托住'),`± ${fmt(s.friction,1)} N·mm`],[tr('外沿开启力'),`${fmt(s.edgeOpen,2)} N`],[tr('悬停范围'),`${fs[0]}° – ${fs[1]}°`]];foot=tr('半边 107.5 g、重心在 36.4 mm；凸轮与碟簧参数为示意');}
    if(mode==='life'){label=tr('已开合');value=s.count.toLocaleString();unit=tr('次');note=tr(`第 {0} 天 · 25 °C`,fmt(s.days,1));
      title=tr('耐久试验 · 读数');rows=[[tr('目标'),tr(`{0} 次 · {1} 天`,PUBLIC.folds.toLocaleString(),PUBLIC.foldDays)],[tr('试验速度'),tr(`每天 {0} 次`,Math.round(testRate()).toLocaleString())],[tr('一次开合'),`${fmt(testCycleS(),2)} s`],[tr('已完成'),`${fmt(s.count/PUBLIC.folds*100,1)}%`],[tr('每天 100 次相当于'),tr(`{0} 年`,fmt(lifeYears(100),1))],[tr('上一代（Fold6）'),tr(`{0} 次`,PUBLIC.fold6Folds.toLocaleString())]];foot=tr('试验条件按 Bureau Veritas / Samsung Display；试验机外形为示意');}
    if(mode==='compare'){label=tr('合上的厚度');value=`17.1 → ${PUBLIC.Tclosed}`;unit='mm';note=tr('薄了 48%');
      title=tr('七代对比');rows=DEVICES.map(d=>[`${d.year} · ${d.name.replace('Galaxy ','')}`,`${fmt(d.folded,1)} / ${fmt(d.open,1)} mm`]);foot=tr('合上 / 展开厚度按 Samsung；截面形状为示意');}
    $('readout').hidden=!rows;const ui=title+JSON.stringify(rows);if(rows&&ui!==lastUI){lastUI=ui;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit}</small>`;$('state-note').textContent=note;
    if(titles[mode]==='')$('scene-title').textContent=phase;
    applyAuto();request();
  }
  const V=(...a)=>new T.Vector3(...a);
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],s=pose||sample(mode,p),add=(id,text,pos,kind='')=>want.push({id,text,pos,op:1,kind}),L=q=>W.ph.local(q);
    if(mode==='fold'){const ph=s.phase;
      if(ph===0){add('cv',tr('6.5 英寸外屏 · 21:9'),L([-40,-4,40]),'sel');add('sp',tr('铰链盖 · 8.9 mm'),L([0,-2.5,-60]));}
      if(ph===2){add('fm',tr('90°：松手也不倒'),L([-30,0,50]),'sel');}
      if(ph===4)add('fl',tr('展平：4.2 mm'),L([0,.3,60]),'sel');}
    if(mode==='teardown'&&s.labels>.02)for(const k of [...PHONE_KEYS,...HINGE_KEYS])want.push({id:k,text:SYSTEMS[k].title,pos:W.ph.anchor(k,s.explode),op:s.labels,kind:k===selected?'sel':''});
    if(mode==='mechanism'){const ph=s.phase,z=ENGINES[1];
      if(ph===0)add('en',tr('铰链引擎（两头各一套）'),L([0,-1,z]),'sel');
      if(ph===1){add('ar',tr(`摆臂：滑块走了 {0} mm`,fmt(armSlide(s.alpha).u-armSlide(180).u,2)),L([6,-2.4,z]),'sel');}
      if(ph===2)add('gr',tr('四个齿轮：左右镜像'),L([0,GEAR.y-.6,z-ENGINE_LEN_HALF]),'sel');
      if(ph===3)add('cm',tr(`凸轮升程 {0} µm · 碟簧压紧`,fmt(s.lift*1000,0)),L([1,GEAR.y,z+3]),'sel');
      if(ph===4)add('wg',tr(`翼板转 {0}°（机身只转 90°）`,fmt(s.wing/DEG,1)),L([-3,3,z-10]),'sel');}
    if(mode==='drop'&&s.cut>.3){const ph=s.phase;
      if(ph>=1)add('bt',tr(`底部半径 {0} mm`,Number.isFinite(s.Rmin)?fmt(s.Rmin,2):'∞'),L([2.5,Math.min(s.Rmin,6),1]),'sel');
      if(ph>=1&&s.alpha<20){add('nk',tr(`顶端反向弯 · 间隙 {0} mm`,fmt(s.gap,2)),L([1.2,8.6,1]));add('wp',tr('翼板'),L([-3.2,4.6,1]));}
      if(ph>=3)add('u',tr(`U 形：合上 {0} mm`,fmt(uT,1)),L([4,12,1]),'sel');}
    if(mode==='hover'&&s.phase>=1){add('st',s.hold?tr('停住'):s.net>0?tr('→ 展平'):tr('→ 合上'),L([-40,0,20]),'sel');}
    if(mode==='life')add('ct',tr(`{0} 次`,s.count.toLocaleString()),V(0,.42,1.1),'sel');
    if(mode==='compare'){for(const d of DEVICES)add(d.id,`${d.year} · ${fmt(d.folded,1)} mm`,W.lineup.anchor(d.id),d.id==='fold7'?'sel':'');
      if(s.phase===1)add('gp',tr('楔形缝'),W.lineup.anchor('fold1-gap'),'sel');if(s.phase===2)add('dp',tr('水滴藏进铰链'),W.lineup.anchor('fold5-gap'),'sel');}
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      if(el.textContent!==w.text)el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4&&b.y>=a.y-a.h){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const ENGINE_LEN_HALF=6;
  const notes={fold:tr('外形按官方照片重建 · 铰链内部为同类专利的通用结构'),teardown:tr('外形与尺寸有依据 · 内部布局为示意 · 点击部件看说明'),mechanism:tr('铰链引擎为示意 · 运动由弯曲段长度守恒算出'),drop:tr('沿正中切开 · 颜色 = 曲率 · 橙色虚影 = U 形铰链'),hover:tr('右半边贴桌 · 力矩来自凸轮与重力模型'),life:tr('试验条件按 Bureau Veritas · 试验机为示意'),compare:tr('同一比例 · 厚度按 Samsung · 截面形状为示意')};
  const titles={fold:'',teardown:tr('一层一层，拆开 4.2 毫米。'),mechanism:'',drop:'',hover:'',life:'',compare:''};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-title').textContent=titles[key]||MODES[key].phases[0];$('scene-kicker').textContent=MODES[key].en+' / GALAXY Z FOLD7';$('scene-note').textContent=notes[key];
    $('cut').disabled=key!=='teardown';$('cut').checked=cut&&!$('cut').disabled;
    select(selected,false);aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='teardown')switchMode('teardown',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>{const k=b.dataset.system;if(mode!=='teardown')focus(k);else select(k);});document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('cut').onchange=e=>{cut=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect(),r=new T.Raycaster();r.setFromCamera(new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1),camera);return r;};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(mode!=='teardown'||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;
    const list=W.ph.all().filter(o=>vis(o)&&o.userData.system),hits=ray(e.clientX,e.clientY).intersectObjects(list,false).filter(h=>{const mm=Array.isArray(h.object.material)?h.object.material[0]:h.object.material;return !mm.clippingPlanes?.length||mm.clippingPlanes.every(pl=>pl.distanceToPoint(h.point)>=0);});if(hits[0])select(hits[0].object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const s=sample(mode,p);return {mode,progress:p,playing,cut,selected,phase:s.phase,camera:camera.position.toArray(),target:controls.target.toArray(),render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,
    labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent),readout:[...document.querySelectorAll('#readout-rows dd')].map(d=>d.textContent),state:$('state-value').textContent};}
  window.fold={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,cut:v=>{$('cut').checked=v;$('cut').onchange({target:{checked:v}});},
    bounds:(name)=>{const list=name?W.ph.groups[name]:[W.ph.root];const b=new T.Box3();W.scene.updateMatrixWorld(true);for(const g of list){g.traverse(o=>{if(o.isMesh&&vis(o))b.expandByObject(o);});}return {min:b.min.toArray(),max:b.max.toArray()};},
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    local:q=>W.ph.local(q).toArray(),
    world:W,labs:{bend:()=>blab?.state(),torque:()=>tlab?.state()},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldCut=cut,oldPicked=picked;
      mode='fold';p=.38;cut=false;picked=false;draw();labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(-.55,1.5,2.75);camera.lookAt(-.08,.32,0);camera.aspect=3840/1800;camera.fov=30;camera.near=.02;camera.far=60;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;cut=oldCut;picked=oldPicked;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  switchMode('fold',.38);select('wings',false);resize();request();
  initStory(reduced);
}
