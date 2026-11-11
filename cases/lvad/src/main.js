import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createWorld} from './world.js';
import {initStory} from './story.js';
import {initHQLab,initHeartLab} from './labs.js';
import {PUBLIC,SYSTEMS,MODES,DEVICES,PUMP_KEYS,EXT_KEYS,RUN,sample,clamp,operating,circulation,maglev,divergeMs,GAP,pumpToHeart,ANAST,EXIT,MAGLEV,PULSE_WINDOW,runtimeHours} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
for(const [keys,label] of [[PUMP_KEYS,tr('HeartMate 3 泵')],[EXT_KEYS,tr('体外设备')]]){const h=document.createElement('div');h.className='sys-group';h.textContent=label;$('systems').append(h);
  for(const k of keys){const s=SYSTEMS[k],b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static figures come from the same pure model as the scene.
const run=circulation(),flat=circulation({pulse:false}),op=operating(RUN.rpm,{map:80}),hyper=operating(RUN.rpm,{map:110}),ml=maglev(),free=maglev({control:false});
$('f-rpm').innerHTML=`${(PUBLIC.rpmMin/1000).toFixed(0)}–${(PUBLIC.rpmMax/1000).toFixed(0)} <small>${tr('千转/分')}</small>`;$('f-flow').innerHTML=`≤ ${PUBLIC.flowMax} <small>L/min</small>`;$('f-size').innerHTML=`${PUBLIC.pumpG} <small>g · ${PUBLIC.pumpD} mm</small>`;
$('p-q').textContent=`${fmt(op.Q,1)} L/min`;$('p-w').textContent=`${fmt(op.P,1)} W`;$('p-q2').textContent=`${fmt(hyper.Q,1)} L/min`;
$('p-gap').textContent=`${fmt(GAP,1)} mm`;$('p-peak').textContent=`${fmt(ml.peak,2)} mm`;$('p-free').textContent=tr(`{0} 毫秒`,fmt(free.touch,0));$('p-settle').textContent=tr(`{0} 毫秒`,fmt(ml.settle,0));
$('p-pp0').textContent=`${fmt(flat.stats.pp,0)} mmHg`;$('p-pp1').textContent=`${fmt(run.stats.pp,0)} mmHg`;
$('p-hours').textContent=tr(`{0} 小时`,fmt(runtimeHours(run.stats.P),0));$('p-pw').textContent=`${fmt(run.stats.P,1)} W`;
$('devices').innerHTML=DEVICES.map(d=>`<div class="${d.id==='hm3'?'hero':''}"><span>${d.kind}</span><strong>${d.name}</strong><b>${d.g.toLocaleString()}<small> g</small></b><p><i>${d.bearing}</i>${d.rpm} rpm</p><p>${d.status}</p><em>${d.basis}</em></div>`).join('');
const hlab=initHQLab(),clab=initHeartLab();

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#cut').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  const W=createWorld(renderer),{scene}=W,camera=new T.PerspectiveCamera(30,1,.001,100);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.01;controls.maxDistance=20;
  let picked=false,mode='implant',p=0,playing=false,cut=false,selected='rotor',speed=1,raf=0,visible=!document.hidden,inView=true,viewHeight=1,cameraTween=null,dark=true,lastAuto=null,pose=null;const t0=performance.now();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  let tris=0;scene.traverse(o=>{if(o.isMesh&&o.geometry.index)tris+=o.geometry.index.count/3*(o.isInstancedMesh?o.count:1);});
  $('geometry-count').textContent=tr(`{0} 个泵部件 · {1} 组定子线圈 · 约 {2} 千个三角面`,PUMP_KEYS.length,12,Math.round(tris/1000));
  const labelEls=new Map();let settle=0;
  const live=()=>!reduced.matches;
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const d=camera.position.distanceTo(controls.target),h=viewHeight*Math.max(1,1.05/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(1e-4,d/80);camera.far=d*40+10;camera.updateProjectionMatrix();request();}
  function frame(now){raf=0;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);}
    draw(true);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||live())&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const fit=a=>{if(camera.aspect<.8)a.target.y+=a.h*.1;return a;};
  const autoKey=a=>a.target.toArray().map(v=>v.toFixed(5)).join()+a.h.toFixed(5)+(a.dir?a.dir.toArray().map(v=>v.toFixed(3)).join():'');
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
  let lastUI='',lastTrace='';
  function draw(updateUI=true){
    const s=W.apply(mode,p,{cut:cut&&mode==='pump',selected:mode==='pump'&&picked?selected:null,time:reduced.matches&&!playing?0:(performance.now()-t0)/1000}),m=MODES[mode];pose=s;
    if(!updateUI)return;
    const phase=m.phases[s.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit='',note='',rows=null,title='',foot='';
    if(mode==='implant'){const st=s.stats;label=tr('泵流量');value=fmt(st.Q,1);unit='L/min';note=tr(`{0} rpm · 平均动脉压 {1} mmHg`,RUN.rpm.toLocaleString(),Math.round(st.MAP));
      title=tr('HeartMate 3 · 运行读数');rows=[[tr('转速'),`${RUN.rpm.toLocaleString()} rpm`],[tr('流量'),`${fmt(st.Q,1)} L/min`],[tr('功率'),`${fmt(st.P,1)} W`],[tr('脉动指数 PI'),fmt(st.PI,1)],[tr('平均动脉压'),`${Math.round(st.MAP)} mmHg`],[tr('脉压'),`${Math.round(st.pp)} mmHg`]];foot=tr('读数来自本页的心脏 + 泵模型（示意）；转速范围 3,000–9,000 rpm 按 Abbott');}
    if(mode==='pump'){label=tr('拆解进度');value=Math.round(s.explode*100);unit='%';note=tr('外形尺寸有依据 · 内部结构为示意');
      title=tr('HeartMate 3 · 公开参数');rows=[[tr('直径'),`${PUBLIC.pumpD} mm`],[tr('高度（含套管）'),`${PUBLIC.pumpH} mm`],[tr('重量'),`${PUBLIC.pumpG} g`],[tr('转速'),`${PUBLIC.rpmMin.toLocaleString()}–${PUBLIC.rpmMax.toLocaleString()} rpm`],[tr('流量'),tr(`最高 {0} L/min`,PUBLIC.flowMax)],[tr('悬浮'),tr('全磁悬浮，无轴承')]];foot=tr('尺寸与重量按公开资料；转速按 Abbott 参数表');}
    if(mode==='flow'){const st=s.stats;label=tr('泵流量');value=fmt(st.Q,1);unit='L/min';note=tr(`压差 {0} mmHg · 人工脉动开启`,Math.round(s.op.dP));
      title=tr('血流路径 · 读数');rows=[[tr('转速'),`${RUN.rpm.toLocaleString()} rpm`],[tr('关机压头'),`${Math.round(s.op.head)} mmHg`],[tr('流量'),`${fmt(st.Q,1)} L/min`],[tr('血流缝隙'),`${fmt(GAP,1)} mm`],[tr('泵内流速'),tr(`约 {0} m/s`,fmt(st.Q/60000/(Math.PI*.009**2),1))]];foot=tr('流道按公开剖面描述示意；粒子路径不是流体计算，慢放约 12 倍');}
    if(mode==='maglev'){label=tr('转子偏移');value=fmt(Math.abs(s.x),2);unit='mm';note=tr(`缝隙 {0} mm · 最大偏移 {1} mm`,fmt(GAP,1),fmt(s.peak,2));
      title=tr('磁悬浮 · 读数');rows=[[tr('时间'),`${fmt(s.ms,1)} ms`],[tr('偏移'),`${fmt(s.x,3)} mm`],[tr('线圈推力'),`${fmt(s.f,2)} N`],[tr('颠簸'),s.jolt?`${MAGLEV.g} g`:'—'],[tr('回中用时'),`${fmt(s.settle,0)} ms`],[tr('不控制时撞壁'),`${fmt(free.touch,0)} ms`]];foot=tr('转子质量、磁刚度与控制增益为示意；转子偏移放大 2 倍显示');}
    if(mode==='pulse'){const c=s.c;label=tr('当前转速');value=Math.round(c.rpm).toLocaleString();unit='rpm';note=tr(`泵流量 {0} L/min · 主动脉压 {1} mmHg`,fmt(c.q,1),Math.round(c.pao));
      title=tr('人工脉动 · 实时');rows=[[tr('设定转速'),`${RUN.rpm.toLocaleString()} rpm`],[tr('瞬时流量'),`${fmt(c.q,1)} L/min`],[tr('左心室压'),`${Math.round(c.plv)} mmHg`],[tr('主动脉压'),`${Math.round(c.pao)} mmHg`],[tr('脉压（有 / 无人工脉动）'),`${Math.round(run.stats.pp)} / ${Math.round(flat.stats.pp)}`],[tr('平均流量'),`${fmt(s.sim.Q,1)} L/min`]];foot=tr('转速程序按 Abbott 与综述；心脏、主动脉为集总参数示意模型；慢放 4 倍');}
    if(mode==='system'){label=tr('电池续航');value=fmt(s.runtime,0);unit=tr('小时');note=tr(`泵 {0} W + 控制器约 {1} W`,fmt(s.P,1),1.3);
      title=tr('体外供电 · 读数');rows=[[tr('电池'),tr(`2 × {0} V 锂离子`,PUBLIC.batteryV)],[tr('连接'),s.connected[1]?tr('两块'):tr('一块')],[tr('右 / 左 供电'),`${Math.round(s.share[0]*100)}% / ${Math.round(s.share[1]*100)}%`],[tr('泵功率'),`${fmt(s.P,1)} W`],[tr('续航（两块满电）'),tr(`约 {0} 小时`,fmt(s.runtime,0))]];foot=tr('“两块同时供电、最长 17 小时”按医院急救指南；单块容量由此推算，控制器功耗为示意');}
    if(mode==='compare'){label=tr('泵血栓（2 年）');value=`${PUBLIC.m3Thromb[0]}`;unit='%';note=tr(`HeartMate II 为 {0}% · MOMENTUM 3，{1} 人`,PUBLIC.m3Thromb[1],PUBLIC.m3N.toLocaleString());
      title=tr('同比例对比');rows=DEVICES.map(d=>[d.name,`${d.g.toLocaleString()} g`]);foot=tr('XVE、HeartMate II、HVAD 为简化造型；重量按综述表');}
    $('readout').hidden=!rows;const ui=title+JSON.stringify(rows);if(rows&&ui!==lastUI){lastUI=ui;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit}</small>`;$('state-note').textContent=note;
    drawTrace(s);applyAuto();request();
  }
  // In-viewport trace: the pulse window (speed, flow, pressures) or the maglev offset against the gap.
  const tc=$('trace-canvas'),tx=tc.getContext('2d');
  function drawTrace(s){const show=mode==='pulse'||mode==='maglev';$('trace').hidden=!show;if(!show)return;const key=mode+(mode==='pulse'?s.tau.toFixed(3):s.ms.toFixed(2));if(key===lastTrace)return;lastTrace=key;
    const w=tc.width,h=tc.height;tx.fillStyle='#0f1416';tx.fillRect(0,0,w,h);tx.font='10px monospace';
    if(mode==='pulse'){$('trace-title').textContent=tr('4 秒 · 转速 / 流量 / 压力');const sim=run,X=t=>8+t/PULSE_WINDOW*(w-16);
      const band=(arr,y0,y1,lo,hi,col,lab,lx=10)=>{tx.strokeStyle=col;tx.lineWidth=1.5;tx.beginPath();arr.forEach((v,i)=>{const x=X(sim.t[i]),y=y1-(v-lo)/(hi-lo)*(y1-y0);i?tx.lineTo(x,y):tx.moveTo(x,y);});tx.stroke();tx.fillStyle=col;tx.fillText(lab,lx,y0+9);};
      band(sim.rpm,6,52,2800,8000,'#7fb6ff','rpm');band(sim.q,60,110,-3,10,'#ff6a5a','L/min');band(sim.pao,118,176,0,120,'#ffd27f',tr('主动脉'));band(sim.plv,118,176,0,120,'#c58cff',tr('左心室'),80);
      tx.fillStyle='#ffffff';tx.fillRect(X(s.tau)-.5,4,1.5,h-8);}
    else{$('trace-title').textContent=tr('转子偏移 · 0–60 毫秒');const X=t=>10+t/60*(w-20),Y=x=>h/2-x/MAGLEV.gap*(h/2-14);
      tx.strokeStyle='#ff6a5a55';for(const g of [MAGLEV.gap,-MAGLEV.gap]){tx.beginPath();tx.moveTo(10,Y(g));tx.lineTo(w-10,Y(g));tx.stroke();}tx.fillStyle='#ff8a7a';tx.fillText(tr('壳壁 ±0.5 mm'),12,Y(MAGLEV.gap)-3);
      tx.strokeStyle='#5fe0ff';tx.lineWidth=1.5;tx.beginPath();ml.x.forEach((v,i)=>{const x=X(ml.t[i]),y=Y(v);i?tx.lineTo(x,y):tx.moveTo(x,y);});tx.stroke();
      tx.strokeStyle='#ffd27f';tx.beginPath();free.x.forEach((v,i)=>{const x=X(free.t[i]),y=Y(v);i?tx.lineTo(x,y):tx.moveTo(x,y);});tx.stroke();tx.fillStyle='#ffd27f';tx.fillText(tr('不控制'),X(free.t.at(-1))+4,Y(free.x.at(-1))+12);
      tx.fillStyle='#5fe0ff';tx.fillText(tr('有控制'),X(40),Y(0)-6);tx.fillStyle='#ffffff';tx.fillRect(X(s.ms)-.5,4,1.5,h-8);}}
  const HB=mm=>new T.Vector3(...W.B(mm)),PB=mm=>HB(pumpToHeart(mm)),BW=mm=>new T.Vector3(...W.benchW(mm)),BD=mm=>new T.Vector3(...mm.map(v=>v*.001));
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],s=pose||sample(mode,p),add=(id,text,pos,kind='',op=1)=>want.push({id,text,pos,op,kind});
    if(mode==='implant'){const ph=s.phase;
      if(ph===0){add('ctl',tr('腰间的控制器'),BD([-150,40,140]));add('bat',tr('腋下的电池'),BD([-230,380,40]),'sel');}
      if(ph===1){add('heart',tr('扩张、衰竭的心脏'),HB([-44,40,40]),'sel');add('pump',tr('HeartMate 3'),PB([20,30,10]));}
      if(ph===2){add('apex',tr('流入套管插进左心室心尖'),PB([0,-6,24]),'sel');add('pump',tr(`泵 · {0} rpm`,RUN.rpm.toLocaleString()),PB([24,30,0]));}
      if(ph===3){add('gr',tr('流出人工血管'),HB([-38,22,44]),'sel');add('ao',tr('缝到升主动脉'),HB(ANAST));}
      if(ph===4)add('ex',tr('导线从上腹部穿出皮肤'),BD(EXIT),'sel');
      if(ph===5){add('ctl',tr('系统控制器'),W.body.anchor('controller'),'sel');add('bat',tr('14 V 锂电池 × 2'),W.body.anchor('battery'));}}
    if(mode==='pump'){if(s.labels>.02)for(const k of PUMP_KEYS)want.push({id:k,text:SYSTEMS[k].title,pos:W.bench.anchor(k),op:s.labels,kind:k===selected&&picked?'sel':''});
      if(s.cut>.5){add('bore',tr('血从中间往上走'),BW([0,6,0]),'sel');add('gap',tr(`转子四周的血流缝隙`),BW([-18,20,0]));add('coil',tr('线圈隔着钛壁'),BW([-22,12,0]));add('vol',tr('蜗壳'),BW([-21,30,0]));}}
    if(mode==='flow'){const ph=s.phase;
      if(ph===1)add('in',tr('左心室里的血被吸进来'),PB([0,-24,0]),'sel');if(ph===2)add('eye',tr('穿过空心转子的中孔'),PB([0,18,0]),'sel');
      if(ph===3)add('bl',tr('四片叶片把血甩向外圈'),PB([14,27,-8]),'sel');if(ph===4)add('vo',tr('蜗壳：速度变成压力'),PB([16,29,-18]),'sel');
      if(ph>=5){add('ao',tr('进入升主动脉'),HB(ANAST),'sel');add('wash',tr('橙色：冲洗缝隙的二次流'),PB([-17,18,-4]));}
      if(ph===0)add('cut',tr('沿泵的中线剖开'),PB([-24,20,0]),'sel');}
    if(mode==='maglev'){if(s.gapGlow>.5)add('gap',tr(`血流缝隙 {0} mm`,fmt(GAP,1)),BW([-17.6,24.5,0]),'sel');if(s.phase>=1)add('coil',tr('悬浮线圈'),BW([-21,26,0]));add('rot',tr('转子（永磁体）'),BW([-13.5,15,0]));
      if(s.jolt)add('j',tr(`颠簸 {0} g`,MAGLEV.g),BW([-6,32,0]),'sel');}
    if(mode==='pulse'){add('pump',tr(`{0} rpm`,Math.round(s.c.rpm).toLocaleString()),PB([24,30,0]),s.c.rpm!==RUN.rpm?'sel':'');add('ao',tr(`主动脉 {0} mmHg`,Math.round(s.c.pao)),HB([-20,100,6]));if(s.c.qav>.2)add('av',tr('主动脉瓣打开了'),HB([-10,38,4]),'sel');}
    if(mode==='system'){add('ctl',tr('控制器'),W.body.anchor('controller'),selected==='controller'?'sel':'');add('bat',tr(`电池 · {0}%`,Math.round(s.share[0]*100)),W.body.anchor('battery'));
      add('bat2',s.pull>.5?tr('这一块拔下来了'):tr(`电池 · {0}%`,Math.round(s.share[1]*100)),BD([262,372,40]),s.pull>.5?'sel':'');add('ex',tr('皮肤出口'),W.body.anchor('exit'));}
    if(mode==='compare'){for(const d of DEVICES)add(d.id,`${d.name} · ${d.g.toLocaleString()} g`,W.cmp.anchor(d.id),d.id==='hm3'?'sel':'');add('bar','10 cm',W.cmp.anchor('bar'));}
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      if(el.textContent!==w.text)el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4&&b.y>=a.y-a.h){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={implant:tr('泵与导线按公开资料 · 人体、心脏与走向为示意'),pump:tr('外形尺寸有依据 · 内部结构为示意 · 点击部件看说明'),flow:tr('沿泵中线剖开 · 心脏半透明 · 粒子路径为示意'),maglev:tr('控制回路为示意 · 偏移放大 2 倍 · 右下角是偏移曲线'),pulse:tr('转速程序有依据 · 心脏与主动脉为示意模型 · 慢放 4 倍'),system:tr('功能有依据 · 控制器与电池外形为示意'),compare:tr('同一比例 · 旧型号为简化造型')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;W.flow.reset();document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-title').textContent=MODES[key].title;$('scene-kicker').textContent=MODES[key].en+' / ABBOTT HEARTMATE 3';$('scene-note').textContent=notes[key];
    $('cut').disabled=key!=='pump';$('cut').checked=cut&&!$('cut').disabled;
    if(key==='pump'&&!PUMP_KEYS.includes(selected))selected='rotor';if(key==='system'&&!EXT_KEYS.includes(selected))selected='controller';
    select(selected,false);aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){const m=PUMP_KEYS.includes(key)?'pump':'system',to=m==='pump'?.75:.2;if(mode!==m)switchMode(m,to);else{setPlaying(false);p=to;draw();}select(key);request();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>{const k=b.dataset.system,m=PUMP_KEYS.includes(k)?'pump':'system';if(mode!==m)focus(k);else select(k);});document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('cut').onchange=e=>{cut=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect(),r=new T.Raycaster();r.setFromCamera(new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1),camera);return r;};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!(mode==='pump'||mode==='system')||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;
    const list=(mode==='pump'?W.bench.all():W.body.all()).filter(o=>vis(o)&&SYSTEMS[o.userData.system]),hits=ray(e.clientX,e.clientY).intersectObjects(list,false);if(hits[0])select(hits[0].object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const s=sample(mode,p);return {mode,progress:p,playing,cut,selected,phase:s.phase,camera:camera.position.toArray(),target:controls.target.toArray(),render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,
    labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent),readout:[...document.querySelectorAll('#readout-rows dd')].map(d=>d.textContent),state:$('state-value').textContent,trace:!$('trace').hidden};}
  window.lvad={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,cut:v=>{$('cut').checked=v;$('cut').onchange({target:{checked:v}});},
    bounds:name=>{const g=name==='bench'?W.bench.root:name==='heart'?W.heart.root:name==='body'?W.body.root:W.scene;g.updateMatrixWorld(true);const b=new T.Box3();g.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&vis(o))b.expandByObject(o);});return {min:b.min.toArray(),max:b.max.toArray()};},
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    benchWorld:mm=>W.benchW(mm),world:W,labs:{hq:()=>hlab?.state(),heart:()=>clab?.state()},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p;
      mode='implant';p=.42;draw();labelEls.forEach(e=>e.style.opacity=0);const a=W.frame('implant',sample('implant',.42)),pc=a.target.clone();
      camera.position.copy(pc).add(new T.Vector3(.62,.05,1).normalize().multiplyScalar(.5));camera.lookAt(pc.clone().add(new T.Vector3(-.03,.015,0)));camera.aspect=3840/1800;camera.fov=24;camera.near=.01;camera.far=20;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  switchMode('implant',.05);select('rotor',false);resize();request();
  initStory(reduced);
}
