import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createWorld} from './world.js';
import {initStory} from './story.js';
import {initWaveguideLab,initEmgLab,drawTraces} from './labs.js';
import {musclePos} from './body.js';
import {PUBLIC,SYSTEMS,MODES,DEVICES,GLASS_KEYS,BAND_KEYS,GESTURES,MUSCLES,WG,ENGINE,TILES,EMG,sample,clamp,waveguide,runtimeH,avgW,bandWh,bandAvgMW,RAW_KBPS,EVENT_BYTES,fovFromPixels,session,slatX,rowY,HAND} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
for(const [group,keys,label] of [['glasses',GLASS_KEYS,tr('眼镜')],['band',BAND_KEYS,tr('腕带')]]){const h=document.createElement('div');h.className='sys-group';h.textContent=label;$('systems').append(h);
  for(const k of keys){const s=SYSTEMS[k],b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static figures come from the same pure model as the scene.
const W0=waveguide(),fov=fovFromPixels();
$('f-weight').innerHTML=`${PUBLIC.weight} <small>g</small>`;$('f-display').innerHTML=`${PUBLIC.res} × ${PUBLIC.res} <small>· ${PUBLIC.fovDiag}°</small>`;$('f-band').innerHTML=`${PUBLIC.channels} <small>${tr('通道')} · ${PUBLIC.fs/1000} kHz</small>`;
$('p-nits').textContent=Math.round(W0.nits).toLocaleString();$('p-eta').textContent=`${fmt(W0.eta*100,1)}%`;$('p-omega').textContent=fmt(W0.omega,3);$('p-fov').textContent=tr(`{0}° × {0}°（对角 {1}°）`,fmt(fov.side,1),fmt(fov.diag,1));
$('p-leak').textContent=`${Math.round(W0.leakNits)} nits`;$('p-avg').textContent=`${fmt(avgW()*1000,0)} mW`;$('p-disp').textContent=tr(`{0} 小时`,fmt(runtimeH(PUBLIC.displayW),1));$('p-video').textContent=tr(`{0} 分钟`,Math.round(runtimeH(PUBLIC.videoW)*60));
$('p-band').textContent=`${fmt(bandWh(),2)} Wh`;$('p-bandmw').textContent=`${fmt(bandAvgMW(),0)} mW`;$('p-raw').textContent=`${RAW_KBPS} kbit/s`;$('p-ev').textContent=tr(`{0} 字节`,EVENT_BYTES);
$('devices').innerHTML=DEVICES.map(d=>tr(`<div class="{0}"><span>{1}</span><strong>{2}</strong><b>{3}<small> g</small></b><p><i>{4}</i>{5}</p><p>{6} · {7}</p><em>{8}</em></div>`, d.id==='display'?'hero':'', d.kind, d.name, d.g, d.display, d.fov?tr(` · 视场 {0}°`,d.fov):'', d.input, d.battery, d.basis)).join('');
const wlab=initWaveguideLab(),elab=initEmgLab();

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#cut').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  const W=createWorld(renderer),{scene}=W,camera=new T.PerspectiveCamera(30,1,.001,60);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.01;controls.maxDistance=6;
  let picked=false,mode='wear',p=0,playing=false,cut=false,selected='waveguide',speed=1,raf=0,visible=!document.hidden,inView=true,viewHeight=.4,cameraTween=null,dark=false,lastAuto=null,pose=null,t0=performance.now();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  let tris=0;scene.traverse(o=>{if(o.isMesh&&o.geometry.index)tris+=o.geometry.index.count/3;});
  $('geometry-count').textContent=tr(`{0} 面波导镜 · {1} 组电极 · {2} 个手势 · 约 {3} 千个三角面`, 1+WG.slats.n+WG.rows.n, PUBLIC.channels, Object.keys(GESTURES).length, Math.round(tris/1000));
  const labelEls=new Map();let settle=0;
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const d=camera.position.distanceTo(controls.target),h=viewHeight*Math.max(1,1.05/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(1e-4,d/80);camera.far=d*40+5;camera.updateProjectionMatrix();request();}
  function frame(now){raf=0;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);draw();}
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();if(mode==='gestures')W.hud.mesh.quaternion.copy(camera.quaternion);renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0)&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  // Portrait screens: aim a little higher so the subject sits below the readout overlay.
  const fit=a=>{if(camera.aspect<.8)a.target.y+=a.h*.12;return a;};
  function applyAuto(force=false){
    const a=fit(W.frame(mode,sample(mode,p))),key=a.target.toArray().map(v=>v.toFixed(4)).join()+a.h.toFixed(4)+(a.dir?a.dir.toArray().map(v=>v.toFixed(3)).join():'');
    if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const dir=a.dir?a.dir.clone().setLength(camera.position.distanceTo(controls.target)):camera.position.clone().sub(controls.target);
    controls.target.copy(a.target);camera.position.copy(a.target).add(dir.setLength(dir.length()*(a.h/viewHeight)));viewHeight=a.h;resize();
  }
  function aim(view='iso',immediate=false){
    const a=fit(W.frame(mode,sample(mode,p))),d=a.dir&&view==='iso'?a.dir.clone():new T.Vector3(...W.dirFor(mode,view)).normalize(),end=a.target.clone().add(d.multiplyScalar(a.h*2.25));
    lastAuto=a.target.toArray().map(v=>v.toFixed(4)).join()+a.h.toFixed(4)+(a.dir?a.dir.toArray().map(v=>v.toFixed(3)).join():'');
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));request();}
  function select(key,user=true){selected=key;if(user)picked=true;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});draw();}
  const tctx=$('trace-canvas').getContext('2d');
  function draw(updateUI=true){
    const explodeMode=mode==='glasses'||mode==='band',s=W.apply(mode,p,{cut:cut&&explodeMode,selected:explodeMode&&picked?selected:null,time:(performance.now()-t0)/1000}),m=MODES[mode];pose=s;
    if(!updateUI)return;
    const phase=m.phases[s.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit='',note='',rows=null,title='',foot='';
    if(mode==='wear'){label=tr('右眼屏幕');value=s.display>.5?tr('亮'):tr('灭');note=tr('显示从外面几乎看不到：漏光约 2%');
      title=tr('佩戴 · 公开参数');rows=[[tr('重量'),tr(`{0} g（大号 {1} g）`,PUBLIC.weight,PUBLIC.weightLarge)],[tr('屏幕'),tr(`单眼 {0} × {0} · {1}°`,PUBLIC.res,PUBLIC.fovDiag)],[tr('亮度'),`${PUBLIC.nitsMin}–${PUBLIC.nitsMax.toLocaleString()} nits`],[tr('漏光'),`≈ ${PUBLIC.leak*100}%`],[tr('续航'),tr(`{0} 小时 · 盒 {1} 小时`,PUBLIC.hours,PUBLIC.caseHours)]];foot=tr('画面位置与大小按 20° 视场示意 · 人台为示意');}
    if(mode==='glasses'){label=tr('拆解进度');value=Math.round(s.explode*100);unit='%';note=tr('层间距离为示意');
      title=tr('眼镜 · 读数');rows=[[tr('芯片'),'Snapdragon AR1 Gen 1'],[tr('内存 / 存储'),`${PUBLIC.ram} GB / ${PUBLIC.flash} GB`],[tr('电池'),`${PUBLIC.mWh} mWh`],[tr('摄像头'),`${PUBLIC.cameraMP} MP · ${PUBLIC.zoom}×`],[tr('麦克风 / 扬声器'),`${PUBLIC.mics} / ${PUBLIC.speakers}`]];foot=tr('元件按 iFixit 拆解；板子与电芯形状为推测');}
    if(mode==='optics'){const w=waveguide();label=tr('到达眼睛的亮度');value=Math.round(w.nits).toLocaleString();unit='nits';note=tr(`1 流明 × 效率 {0}% ÷（出光面积 × 视场立体角）`,fmt(w.eta*100,1));
      title=tr('光路 · 实时读数');rows=[[tr('当前场'),tr(`{0} LED · 90 帧 × 3 场`,s.led)],[tr('扩展镜送出'),`${fmt(w.e1*100,1)}%`],[tr('出射镜送出'),`${fmt(w.e2*100,1)}%`],[tr('总效率'),`${fmt(w.eta*100,1)}%`],[tr('出光均匀度'),`${fmt(w.uniformity*100,0)}%`],[tr('向外漏光'),`${Math.round(w.leakNits)} nits`]];foot=tr('每面约 5% 按 iFixit；镜面数与耦合损失为示意，标定到官方 5,000 nits');}
    if(mode==='band'){label=tr('拆解进度');value=Math.round(s.explode*100);unit='%';note=tr('电极向内、模块向外展开');
      title=tr('腕带 · 读数');rows=[[tr('电极'),tr(`{0} 根 × 3 = {1} 个`,PUBLIC.channels,PUBLIC.electrodes)],[tr('采样'),tr(`{0} 次/秒 · 每通道`,PUBLIC.fs.toLocaleString())],[tr('噪声底'),`${PUBLIC.noiseUv} µVrms`],[tr('电池'),`${PUBLIC.bandmAh} mAh · ${PUBLIC.bandHours} h`],[tr('重量 / 防水'),`${PUBLIC.bandWeight} g · IPX7`]];foot=tr('电极参数按 Nature 2025 研究原型；消费版通道数为推测');}
    if(mode==='emg'||mode==='gestures'){const f=s.feat?.f||[],pk=Math.max(0,...f),act=Object.entries(s.act).sort((a,b)=>b[1]-a[1]),ev=s.last;
      label=tr('已识别手势');value=s.detected;unit=tr('个');note=ev?tr(`最近：{0} · 比肌电起点晚 {1} ms`,GESTURES[ev.g].title,Math.round((ev.t-ev.onset)*1000)):tr('还没有手势');
      title=mode==='emg'?tr('肌电 · 实时读数'):tr('手势 · 实时读数');
      rows=mode==='emg'?[[tr('最强通道'),`${fmt(pk,0)} µV`],[tr('最活跃的肌肉'),act[0]?MUSCLES.find(m=>m.id===act[0][0]).name:'—'],[tr('识别'),ev?GESTURES[ev.g].title:'—'],[tr('相似度'),ev?fmt(ev.score,3):'—'],[tr('窗长 / 步长'),'80 ms / 20 ms']]
        :[[tr('屏幕'),s.ui.on?tr('亮'):tr('灭')],[tr('界面'),s.ui.screen==='home'?tr(`主屏 · {0}`,TILES[s.ui.sel].name):TILES.find(t=>t.id===s.ui.screen).name],[tr('最近事件'),ev?GESTURES[ev.g].title:'—'],[tr('音量'),`${s.ui.vol} / 15`],[tr('腕上振动'),s.haptic>.05?tr('振'):'—']];
      foot=tr('信号由肌肉模型合成（示意）· 解码按 80 ms 窗口和通用模板');
      drawTraces(tctx,session().sig,{t:s.t,span:1.4,events:session().events});$('trace-gesture').textContent=ev&&s.t-ev.t<1.2?`${GESTURES[ev.g].title} ✓`:'—';}
    if(mode==='compare'){label=tr('同框对比');value=DEVICES.length;unit=tr('副');note=tr('同一比例 · 重量柱高按克数');
      title=tr('重量 · 显示');rows=DEVICES.map(d=>[d.name,`${d.g} g · ${d.fov?d.fov+'°':'—'}`]);foot=tr('Orion 为未上市原型');}
    $('readout').hidden=!rows;if(rows){$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit}</small>`;$('state-note').textContent=note;
    $('trace-panel').hidden=!(mode==='emg'||mode==='gestures');
    if(titles[mode]==='')$('scene-title').textContent=phase;
    applyAuto();request();
  }
  const G=(mm)=>W.glasses.root.localToWorld(new T.Vector3(...mm));
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],s=pose||sample(mode,p);
    if(mode==='glasses'&&s.labels>.02)for(const k of GLASS_KEYS)want.push({id:k,text:SYSTEMS[k].title,pos:W.glasses.anchor(k),op:s.labels,kind:k===selected?'sel':''});
    if(mode==='band'&&s.labels>.02)for(const k of BAND_KEYS)want.push({id:k,text:SYSTEMS[k].title,pos:W.band.anchor(k),op:s.labels,kind:k===selected?'sel':''});
    if(mode==='wear'){if(s.phase===0||s.phase===4){want.push({id:'gl',text:tr('Meta Ray-Ban Display · 69 g'),pos:G([0,40,0]),op:1,kind:'sel'});want.push({id:'nb',text:tr('Meta Neural Band · 42 g'),pos:W.arm.rig.localToWorld(new T.Vector3(0,34,HAND.band.z)),op:1,kind:''});}
      if(s.phase===1&&W.hud.mesh.visible)want.push({id:'hud',text:tr('右眼看到的画面（位置示意）'),pos:W.hud.mesh.localToWorld(new T.Vector3(0,.62,0)),op:1,kind:'sel'});
      if(s.phase===2)want.push({id:'leak',text:tr('漏光约 2%：几乎看不见'),pos:G([-34,-12,6]),op:1,kind:'sel'});
      if(s.phase===3){want.push({id:'led',text:tr('拍摄指示灯'),pos:G([-63.5,32,2]),op:1,kind:'sel'});want.push({id:'cam',text:tr('1200 万像素摄像头'),pos:G([63.5,32,2]),op:1,kind:''});}}
    if(mode==='optics'){const P=ENGINE.parts,L=[['led',tr('RGB LED'),P.ledRB,s.engine>.05],['lcos',tr('LCoS 芯片'),P.lcos,s.engine>.4],['pbs',tr('偏振分光棱镜'),[P.pbs[0]-4,P.pbs[1]-3,P.pbs[2]],s.engine>.3],['slat',tr(`扩展镜 × {0}`,WG.slats.n),[slatX(3),16.5,WG.z],s.expand>.2],['row',tr(`出射镜 × {0}`,WG.rows.n),[WG.rows.x[0]-2,rowY(6),WG.z],s.out>.1],['eye',tr('右眼'),[WG.eye[0],WG.eye[1]-14,WG.eye[2]-12],true],['leakl',tr('约 2% 向外漏'),[slatX(2),rowY(7)-4,WG.z+16],s.leak>.2]];
      for(const [id,text,mm,on] of L)if(on)want.push({id,text,pos:G(mm),op:1,kind:id==='eye'?'':'sel'});}
    if(mode==='emg'){const top=Object.entries(s.act).filter(([,a])=>a>.25).sort((a,b)=>b[1]-a[1]).slice(0,3);for(const [id] of top){const m=MUSCLES.find(x=>x.id===id),q=musclePos(m);want.push({id:'m'+id,text:`${m.name} · ${m.en}`,pos:W.arm.rig.localToWorld(new T.Vector3(q[0],q[1],HAND.band.z+1)),op:1,kind:'sel'});}
      want.push({id:'ring',text:tr('16 组电极围成一圈'),pos:W.arm.rig.localToWorld(new T.Vector3(-30,-20,HAND.band.z)),op:1,kind:''});}
    if(mode==='gestures'){want.push({id:'hud',text:tr('右眼看到的（示意）'),pos:W.hud.mesh.localToWorld(new T.Vector3(0,.6,0)),op:1,kind:''});
      const c=s.pose.contact;if(c){const tip=s.pose.thumb[3];want.push({id:'touch',text:c==='index'?tr('拇指碰食指'):tr('拇指碰中指'),pos:W.arm.rig.localToWorld(new T.Vector3(tip[0],tip[1]+14,tip[2])),op:1,kind:'sel'});}
      if(s.haptic>.05)want.push({id:'buzz',text:tr('识别 → 腕上一振'),pos:W.arm.rig.localToWorld(new T.Vector3(-30,0,HAND.band.z)),op:1,kind:'sel'});}
    if(mode==='compare')DEVICES.forEach(d=>{want.push({id:d.id,text:d.name,pos:W.cmp.anchor(d.id),op:1,kind:d.id==='display'?'sel':''});if(s.weights>.5)want.push({id:d.id+'w',text:`${d.g} g`,pos:W.cmp.barTop(d.id),op:1,kind:''});});
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4&&b.y>=a.y-a.h){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={wear:tr('人台与画面位置为示意 · 眼镜与腕带外形按官方照片'),glasses:tr('外形按官方照片，元件按 iFixit 拆解 · 点击部件看说明'),optics:tr('光路顺序按拆解报道 · 镜面数量与尺寸为示意'),band:tr('外形按官方照片 · 电极参数按 Nature 2025 研究原型'),emg:tr('手腕截面与肌肉位置为示意 · 信号由模型合成'),gestures:tr('手的动画与右眼界面都由同一段手势脚本驱动'),compare:tr('同一比例 · Orion 为原型')};
  const titles={wear:'',glasses:tr('右边是光，左边是电。'),optics:'',band:tr('一圈电极，贴着手腕。'),emg:'',gestures:'',compare:tr('每多一样功能，就重一点。')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-title').textContent=titles[key]||MODES[key].phases[0];$('scene-kicker').textContent=MODES[key].en+' / META RAY-BAN DISPLAY';$('scene-note').textContent=notes[key];
    $('cut').disabled=!(key==='glasses'||key==='band');$('cut').checked=cut&&!$('cut').disabled;
    if(key==='band'&&!BAND_KEYS.includes(selected))selected='pods';if(key==='glasses'&&!GLASS_KEYS.includes(selected))selected='waveguide';
    select(selected,false);aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){const m=BAND_KEYS.includes(key)?'band':'glasses';if(mode!==m)switchMode(m,1);else{setPlaying(false);p=1;draw();}select(key);request();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>{const m=BAND_KEYS.includes(b.dataset.system)?'band':'glasses';if(mode!==m)focus(b.dataset.system);else select(b.dataset.system);});document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('cut').onchange=e=>{cut=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect(),r=new T.Raycaster();r.setFromCamera(new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1),camera);return r;};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!(mode==='glasses'||mode==='band')||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;
    const list=(mode==='glasses'?W.glasses:W.band).all().filter(vis),hits=ray(e.clientX,e.clientY).intersectObjects(list,false).filter(h=>h.object.userData.system&&h.object.material.opacity>.3);if(hits[0])select(hits[0].object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const s=sample(mode,p);return {mode,progress:p,playing,cut,selected,phase:s.phase,camera:camera.position.toArray(),target:controls.target.toArray(),render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent),readout:[...document.querySelectorAll('#readout-rows dd')].map(d=>d.textContent),hud:W.hud.mesh.visible};}
  const groupFor=m=>({wear:W.bust.root,glasses:W.glasses.root,optics:W.glasses.root,band:W.band.root,emg:W.arm.root,gestures:W.arm.root,compare:W.cmp.root})[m];
  window.metaDisplay={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,cut:v=>{$('cut').checked=v;$('cut').onchange({target:{checked:v}});},
    bounds:(name)=>{const g=name==='glasses'?W.glasses.root:name==='band'?W.band.root:groupFor(mode);g.updateMatrixWorld(true);const b=new T.Box3();g.traverse(o=>{if(o.isMesh&&vis(o))b.expandByObject(o);});return {min:b.min.toArray(),max:b.max.toArray()};},
    pick:(cx,cy)=>ray(cx,cy).intersectObjects(scene.children,true).filter(h=>vis(h.object)).slice(0,3).map(h=>({system:h.object.userData.system,point:h.point.toArray().map(v=>+v.toFixed(4))})),
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    world:W,glassesPoint:mm=>G(mm).toArray(),labs:{waveguide:()=>wlab?.state(),emg:()=>elab?.state()},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldCut=cut,oldSel=selected,oldPicked=picked;
      mode='glasses';p=.62;cut=false;picked=false;draw();labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(-.215,.095,.19);camera.lookAt(.006,-.006,-.05);camera.aspect=3840/1800;camera.fov=30;camera.near=.005;camera.far=10;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;cut=oldCut;selected=oldSel;picked=oldPicked;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  switchMode('wear',.3);select('waveguide',false);resize();request();
  initStory(reduced);
}
