import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createWorld} from './world.js';
import {initStory} from './story.js';
import {initCompressionLab,initEnergyLab,initTimingLab} from './labs.js';
import {PUBLIC,SYSTEMS,MODES,PARAMS,FLEET,CMP_X,MACHINE_KEYS,PLASMA_KEYS,SITE_KEYS,COUNT,CAP_COUNT,GEO,AXIS_Y,TIMES,V_FRC,V_BORE,KEV_TO_MC,
  sample,clamp,smooth,plasmaAt,energyAt,centralB,compress,magPressure,reactivity,chargedShare,REACTIONS,coilR,kinetic,mergedT} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const sci=v=>{if(!v)return '0';const e=Math.floor(Math.log10(v));return `${(v/10**e).toFixed(1)} × 10${String(e).replace(/./g,c=>({'-':'⁻'}[c]??'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]))}`;};
const joule=J=>J>=1e6?`${fmt(J/1e6,1)} MJ`:J>=1e3?`${fmt(J/1e3,J>=1e4?0:1)} kJ`:`${fmt(J,0)} J`;
for(const [keys,label] of [[MACHINE_KEYS,tr('机器')],[PLASMA_KEYS,tr('等离子体')],[SITE_KEYS,tr('供电与厂房')]]){const h=document.createElement('div');h.className='sys-group';h.textContent=label;$('systems').append(h);
  for(const k of keys){const s=SYSTEMS[k],b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}
const FUEL_NAME={dt:'D-T',dd:'D-D',d3he:'D-³He'};
for(const k of ['dd','dt','d3he']){const b=document.createElement('button');b.dataset.fuel=k;b.textContent=FUEL_NAME[k];$('fuel-seg').append(b);}
for(const v of [.85,.9,.95,.99]){const b=document.createElement('button');b.dataset.eta=v;b.textContent=`${Math.round(v*100)}%`;$('eta-seg').append(b);}

// Static figures, all from the pure model.
const peak=compress(PUBLIC.peakT);
$('f-len').innerHTML=`${PUBLIC.length} <small>m</small>`;$('f-bank').innerHTML=`${PUBLIC.bankMJ} <small>MJ</small>`;$('f-field').innerHTML=`${PUBLIC.peakT} <small>T</small>`;
$('p-press').textContent=tr('约 {0} 个大气压',fmt(magPressure(15)/101325,0));$('p-v').textContent=`${fmt(V_FRC,0)} km/s`;$('p-kin').textContent=`${fmt(kinetic(V_FRC),1)} keV`;
$('p-merge').textContent=tr('约 {0} 万°C',Math.round(mergedT()*.8*KEV_TO_MC*10)*10);$('p-kwh').textContent=tr('约 {0} 度电',fmt(PUBLIC.bankMJ/3.6,0));$('p-steam').textContent=`${fmt(PUBLIC.bankMJ/.4,0)} MJ`;$('p-loss').textContent=`${fmt(PUBLIC.bankMJ*.05,1)} MJ`;
$('p-dt').textContent=`${Math.round((1-chargedShare('dt'))*100)}%`;$('p-ratio').textContent=fmt(reactivity('dt',13)/reactivity('d3he',13),0);
$('fleet').innerHTML=[...FLEET.slice(0,2),{id:'orion',name:'Orion',who:tr('Helion · 在建'),how:tr('磁压缩 FRC，面向供电'),L:'50+',unit:'MW',num:tr('计划 2028 年首次运行'),note:tr('已签约向微软供电；尚未发电')},...FLEET.slice(2)].map(f=>`<div class="${f.id==='polaris'?'hero':''}"><span>${f.who}</span><strong>${f.name}</strong><b>${f.L}<small> ${f.unit??'m'}</small></b><p><i>${f.how}</i>${f.num}</p><p>${f.note}</p></div>`).join('');
const labs={compression:initCompressionLab(),energy:initEnergyLab(),timing:initTimingLab()};

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#cut,.params button').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  const W=createWorld(renderer),{scene}=W,camera=new T.PerspectiveCamera(26,1,.05,900);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.6;controls.maxDistance=260;controls.maxPolarAngle=Math.PI*.495;
  let picked=false,mode='machine',p=0,playing=false,cut=false,selected='comp',speed=1,raf=0,visible=!document.hidden,inView=true,cameraTween=null,dark=true,pose=null,userMoved=false,last=null,lastKey='';const t0=performance.now();
  const params={...PARAMS};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  let parts=0;scene.traverse(o=>{if(o.isMesh)parts++;});
  $('geometry-count').textContent=tr('{0} 个线圈 · {1} 个合并网格 · {2} 只电容',COUNT.total,parts,CAP_COUNT.toLocaleString());
  const labelEls=new Map();let settle=0;
  const live=()=>!reduced.matches&&['frc','fuel','recover','pulse'].includes(mode);
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;lens();request();}
  // Keep the subject in the free area to the left of the readout panel.
  let side=0;function lens(){const b=renderer.domElement,w=b.clientWidth||1,h=b.clientHeight||1;side=w>900?Math.min(250,w*.22):0;if(side)camera.setViewOffset(w,h,side/2,0,w,h);else camera.clearViewOffset();camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(1,1.3/((w-side)/h))/4.5));const d=camera.position.distanceTo(controls.target);camera.near=Math.max(.03,d/200);camera.far=Math.max(400,d*12);camera.updateProjectionMatrix();}
  function frame(now){raf=0;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);}
    draw(true);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);if(t===1)cameraTween=null;}
    controls.update();lens();W.hall.wall.visible=camera.position.z>-4.7;renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||live())&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const autoFrame=()=>W.frame(mode,pose||sample(mode,p,params)),keyOf=a=>[...a.target.toArray(),...a.dir.toArray(),a.h].map(v=>v.toFixed(3)).join();
  // Follow the mode's camera path; once the user has moved, keep their angle, zoom and pan and only follow the subject.
  function applyAuto(){const a=autoFrame(),key=keyOf(a);if(key===lastKey)return;lastKey=key;if(cameraTween){cameraTween.targetTo=a.target;cameraTween.to=a.target.clone().addScaledVector(a.dir,a.h*2.25);last=a;return;}
    if(userMoved&&last){const off=camera.position.clone().sub(controls.target).multiplyScalar(a.h/last.h),pan=controls.target.clone().sub(last.target).multiplyScalar(a.h/last.h);controls.target.copy(a.target).add(pan);camera.position.copy(controls.target).add(off);}
    else{controls.target.copy(a.target);camera.position.copy(a.target).addScaledVector(a.dir,a.h*2.25);}last=a;}
  function aim(view='iso',immediate=false){const a=autoFrame(),d=view==='iso'?a.dir.clone():new T.Vector3(...W.dirFor(mode,view)).normalize(),end=a.target.clone().addScaledVector(d,a.h*2.25);last=a;lastKey=keyOf(a);userMoved=view!=='iso';
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);cameraTween=null;}lens();
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));request();}
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));request();}
  function select(key,user=true){selected=key;if(user)picked=true;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});draw();}
  let lastUI='';
  function draw(updateUI=true){
    const s=W.apply(mode,p,{params,selected:picked?selected:null,cut,time:reduced.matches&&!playing?1:(performance.now()-t0)/1000}),m=MODES[mode];pose=s;applyAuto();
    if(!updateUI)return;
    const phase=m.phases[Math.min(s.phase,m.phases.length-1)];if($('phase').textContent!==phase){$('phase').textContent=phase;$('progress-text').textContent=phase;}$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label='',value='',unit='',note='',rows=null,title='',foot='';
    if(mode==='machine'){label=tr('离子温度');value=PUBLIC.tiKeV;unit='keV';note=tr('约 {0} 百万°C',fmt(PUBLIC.tiKeV*KEV_TO_MC,0));title=tr('Polaris · 公开数字');
      rows=[[tr('电容储能'),`${PUBLIC.bankMJ}+ MJ`],[tr('峰值磁场'),`${PUBLIC.peakT}+ T`],[tr('峰值功率'),`> ${PUBLIC.peakGW} GW`],[tr('离子温度'),tr('{0} keV ≈ 1.5 亿°C',PUBLIC.tiKeV)],[tr('诊断通道'),PUBLIC.diagnostics.toLocaleString()],[tr('对撞速度'),tr('每团 {0} km/s',fmt(V_FRC,0))]];foot=tr('以上数字由 Helion 公布，尚无同行评审论文；管径与线圈数为本页推算');}
    if(mode==='explode'){label=tr('展开');value=Math.round(s.e*100);unit='%';note=phase;title=tr('线圈 · 本页布置');
      rows=[[tr('生成段'),tr('每端 {0} 个',COUNT.form/2)],[tr('加速段'),tr('每端 {0} 个',COUNT.accel/2)],[tr('压缩段'),tr('{0} 个',COUNT.comp)],[tr('压缩段内半径'),`${fmt(coilR(0)*100,0)} cm`],[tr('石英管内径'),`${fmt(GEO.tubeF*200,0)} → ${fmt(GEO.tubeC*200,0)} cm`],[tr('压缩段容积'),`${fmt(V_BORE,2)} m³`]];foot=tr('线圈数和尺寸没有公开，这里由 50 MJ 与 15 T 反推，为示意');}
    if(mode==='pulse'){const P=s.plasma,burn=s.t>=TIMES.merged;label=P.v>20?tr('飞行速度'):tr('离子温度');value=P.v>20?fmt(P.v,0):P.Ti<.05?'—':fmt(P.Ti,1);unit=P.v>20?'km/s':'keV';note=P.v>20?tr('每一团，对着中心飞'):tr('约 {0} 百万°C',fmt(P.Ti*KEV_TO_MC,0));title=tr('脉冲 · 实时');
      rows=[[tr('时刻'),`${s.t>=0?'T+':'T−'}${fmt(Math.abs(s.t),1)} µs`],[tr('中心磁场'),`${fmt(P.B,1)} T`],[tr('离子温度'),`${fmt(P.Ti,2)} keV`],[tr('离子密度'),P.n?`${sci(P.n)} m⁻³`:'—'],[tr('半径 × 长度'),`${fmt(P.rs*100,1)} × ${fmt(P.l*100,0)} cm`],[tr('累计聚变能'),burn?`${joule(s.yield.J)} · ${FUEL_NAME[params.fuel]}`:'—']];foot=tr('速度、磁场、温度有依据；各阶段时刻、密度、尺寸与聚变产额为示意模型计算，Helion 未公布产额');}
    if(mode==='frc'){const q=peak;label='β';value=fmt(q.beta*100,0);unit='%';note=tr('平均等离子体压强 ÷ 外部磁压');title=tr('压缩峰值时的 FRC');
      rows=[[tr('外部磁场'),`${PUBLIC.peakT} T`],[tr('磁压'),tr('约 {0} 个大气压',fmt(magPressure(15)/101325,0))],[tr('分界面半径'),`${fmt(q.rs*100,1)} cm`],[tr('长度'),`${fmt(q.l*100,0)} cm`],[tr('反场位置'),'r = a / √2'],[tr('同温度托卡马克 β'),tr('通常 ≤ 5%')]];foot=tr('β = 1 − x²/2 是 FRC 的平均 β 关系式；磁面形状用 Hill 涡旋解；失稳幅度夸张显示');}
    if(mode==='fuel'){const k=s.kind,c=chargedShare(k);label=tr('带电粒子带走');value=Math.round(c*100);unit='%';note=tr('其余给了中子');title=`${FUEL_NAME[k]} · ${tr('反应')}`;
      rows=[[tr('每次放能'),k==='dd'?'3.27 / 4.03 MeV':`${REACTIONS[k].total} MeV`],[tr('产物'),k==='dt'?'⁴He 3.5 + n 14.1':k==='dd'?'³He + n / T + p':'⁴He 3.6 + p 14.7'],[tr('13 keV 反应率'),`${sci((k==='dd'?reactivity('ddn',13)+reactivity('ddp',13):reactivity(k,13))*1e6)} cm³/s`],[tr('适合温度'),k==='d3he'?tr('2–6 亿°C'):k==='dt'?tr('约 1.5 亿°C'):tr('越高越好')]];foot=tr('反应能量与反应率（Bosch–Hale 1992）有依据；粒子大小、轨迹半径为示意。氘-氦-3 中仍有少量氘-氘副反应产生中子');}
    if(mode==='recover'){const e=s.energy;label=s.power>=0?tr('电容放电功率'):tr('回充功率');value=fmt(Math.abs(s.power),0);unit='GW';note=s.power>=0?tr('能量从电容流向线圈'):tr('能量从线圈流回电容');title=tr('能量在哪里');
      rows=[[tr('电容'),`${fmt(e.bank,1)} MJ`],[tr('磁场'),`${fmt(e.field,1)} MJ`],[tr('等离子体'),`${fmt(e.plasma,2)} MJ`],[tr('已损耗'),`${fmt(e.loss,2)} MJ`],[tr('聚变回充'),joule(e.gain*1e6)],[tr('假定回收效率'),`${Math.round(params.eta*100)}%`]];foot=tr('回收效率是 Helion 的设计目标（>95%），没有公开实测值；线圈回路和各项损耗分配为示意');}
    if(mode==='site'){label=tr('电容数量');value=CAP_COUNT.toLocaleString();unit=tr('只');note=tr('官方说法：将近 1 万只');title=tr('厂房 · 数字');
      rows=[[tr('建筑'),tr('约 2,800 m²')],[tr('屏蔽墙'),`${fmt(PUBLIC.shield.wall,2)} m`],[tr('顶板'),`${fmt(PUBLIC.shield.roof,2)} m`],[tr('地板'),`${fmt(PUBLIC.shield.floor,2)} m`],[tr('墙的材料'),tr('含硼聚乙烯 + 含硼混凝土')],[tr('峰值功率'),`> ${PUBLIC.peakGW} GW`]];foot=tr('墙厚、材料、面积与电容总数有依据；内室尺寸、货架排布为示意');}
    if(mode==='compare'){label=tr('Polaris 长');value=PUBLIC.length;unit='m';note=tr('差不多一节半公交车');title=tr('同比例 · 长或直径');rows=FLEET.map(f=>[f.name,`${f.L} m · ${f.num}`]);foot=tr('各装置尺寸与参数为公开数字；外形简化。不同路线的指标不能直接互比');}
    $('readout').hidden=!rows;const ui=title+JSON.stringify(rows)+foot;if(rows&&ui!==lastUI){lastUI=ui;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit}</small>`;$('state-note').textContent=note;
    $('params').hidden=!['pulse','recover'].includes(mode);$('eta-wrap').hidden=mode!=='recover';
    drawTrace(s);
  }
  const tc=$('trace-canvas'),tx=tc.getContext('2d');let lastTrace='';
  const curve=(pts,col,w=1.6)=>{tx.strokeStyle=col;tx.lineWidth=w;tx.beginPath();pts.forEach(([x,y],i)=>i?tx.lineTo(x,y):tx.moveTo(x,y));tx.stroke();};
  function drawTrace(s){const show=['pulse','recover','frc','fuel'].includes(mode);$('trace').hidden=!show;if(!show)return;const key=mode+JSON.stringify(params)+(s.t??0)+(s.kind??'');if(key===lastTrace)return;lastTrace=key;
    const w=tc.width,h=tc.height;tx.fillStyle='#0f1416';tx.fillRect(0,0,w,h);tx.font='10px monospace';
    if(mode==='pulse'||mode==='recover'){const t1=TIMES.end,X=t=>12+clamp(t/t1)*(w-24),N=150,ts=Array.from({length:N+1},(_,i)=>i/N*t1);
      if(mode==='pulse'){$('trace-title').textContent=tr('磁场、温度、半径 · 0–{0} µs',Math.round(t1));const Y=u=>h-18-u*(h-36);curve(ts.map(t=>[X(t),Y(centralB(t)/15)]),'#ffb45c');curve(ts.map(t=>[X(t),Y(plasmaAt(t).Ti/13)]),'#ff7ad6');curve(ts.filter(t=>t>1).map(t=>[X(t),Y(plasmaAt(t).rs/.4)]),'#7fd4ff');
        [[tr('磁场'),'#ffb45c'],[tr('温度'),'#ff7ad6'],[tr('半径'),'#7fd4ff']].forEach(([q,c],i)=>{tx.fillStyle=c;tx.fillText(q,14+i*82,12);});}
      else{$('trace-title').textContent=tr('50 兆焦去了哪里');const es=ts.map(t=>energyAt(t,params)),cols={bank:'#5fa98a',field:'#e79a45',plasma:'#ff7ad6',loss:'#7a4a44'};let base=es.map(()=>0);for(const k of ['bank','field','plasma','loss']){const top=es.map((e,i)=>base[i]+e[k]);tx.fillStyle=cols[k];tx.beginPath();ts.forEach((t,i)=>{const y=h-18-base[i]/52*(h-36);i?tx.lineTo(X(t),y):tx.moveTo(X(t),y);});for(let i=N;i>=0;i--)tx.lineTo(X(ts[i]),h-18-top[i]/52*(h-36));tx.fill();base=top;}
        [[tr('电容'),cols.bank],[tr('磁场'),cols.field],[tr('等离子体'),cols.plasma],[tr('损耗'),'#c98277']].forEach(([q,c],i)=>{tx.fillStyle=c;tx.fillText(q,14+i*72,12);});}
      tx.fillStyle='#fff';tx.fillRect(X(Math.max(0,s.t))-.5,16,1.5,h-34);tx.fillStyle='#9fb2c4';for(const t of [0,100,200,300,400])tx.fillText(`${t}`,X(t)-6,h-5);}
    if(mode==='frc'){$('trace-title').textContent=tr('从轴心往外：磁场与压强');const X=r=>16+r/1.5*(w-32),Y=u=>h/2+10-u*(h/2-26),K=1.02;tx.strokeStyle='#ffffff22';tx.beginPath();tx.moveTo(12,Y(0));tx.lineTo(w-12,Y(0));tx.stroke();const Bz=r=>r<=1?Math.tanh(K*2*(2*r*r-1))/Math.tanh(K*2):1,pts=Array.from({length:76},(_,i)=>i/75*1.5);
      curve(pts.map(r=>[X(r),Y(Bz(r))]),'#7fd4ff');curve(pts.map(r=>[X(r),Y(1-Bz(r)**2)]),'#ff7ad6');tx.strokeStyle='#ffffff55';tx.setLineDash([3,3]);for(const r of [1/Math.SQRT2,1]){tx.beginPath();tx.moveTo(X(r),16);tx.lineTo(X(r),h-16);tx.stroke();}tx.setLineDash([]);tx.fillStyle='#7fd4ff';tx.fillText(tr('磁场（中间反向）'),16,12);tx.fillStyle='#ff7ad6';tx.fillText(tr('等离子体压强'),170,12);tx.fillStyle='#9fb2c4';tx.fillText('a/√2',X(.707)-12,h-4);tx.fillText('a',X(1)-2,h-4);}
    if(mode==='fuel'){$('trace-title').textContent=tr('反应率随温度变化');const X=T0=>26+Math.log10(T0)/2.3*(w-40),Y=r=>h-18-clamp((Math.log10(Math.max(r,1e-30))+26)/5)*(h-34),Ts=Array.from({length:80},(_,i)=>10**(i/79*2.3)),F={dt:['#ffb45c',T0=>reactivity('dt',T0)],dd:['#7fd4ff',T0=>reactivity('ddn',T0)+reactivity('ddp',T0)],d3he:['#9effc9',T0=>reactivity('d3he',T0)]};
      for(const [k,[c,f]] of Object.entries(F))curve(Ts.map(T0=>[X(T0),Y(f(T0))]),c+(k===s.kind?'':'66'),k===s.kind?2.6:1.2);tx.strokeStyle='#ffffff66';tx.setLineDash([3,3]);tx.beginPath();tx.moveTo(X(13),14);tx.lineTo(X(13),h-16);tx.stroke();tx.setLineDash([]);tx.fillStyle='#9fb2c4';for(const T0 of [1,10,100])tx.fillText(`${T0} keV`,X(T0)-10,h-4);tx.fillText('13 keV',X(13)+4,h-24);
      [['D-T','#ffb45c'],['D-D','#7fd4ff'],['D-³He','#9effc9']].forEach(([q,c],i)=>{tx.fillStyle=c;tx.fillText(q,30+i*44,12);});}}
  const v3=(x,y,z)=>new T.Vector3(x,y,z);
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],s=pose||sample(mode,p,params),narrow=box.width<700,ph=s.phase,add=(id,text,pos,kind='',op=1)=>want.push({id,text,pos,op,kind}),sel=k=>selected===k&&picked?'sel':'',A=k=>W.machine.anchor(k);
    if(mode==='machine'){
      if(ph===0){add('end',SYSTEMS.end.title,A('end'),sel('end'));add('form',SYSTEMS.form.title,A('form'),sel('form'));if(!narrow)add('accel',SYSTEMS.accel.title,A('accel').setX(-2.9),sel('accel'));add('comp',SYSTEMS.comp.title,A('comp'),'sel');if(!narrow)add('pp',tr('1.75 m'),W.hall.people[0].localToWorld(v3(0,1.95,0)));}
      if(ph===1){add('c',tr('生成线圈 · 聚酰亚胺薄膜包铜'),v3(-5.6,2.5,0),'sel');add('q',tr('石英管'),v3(-5.1,AXIS_Y+.43,0));add('i',tr('绝缘柱与 G10 夹板'),v3(-6.4,2.46,0));}
      if(ph===2){add('c',tr('加速线圈 · 依次点火'),v3(-2.8,2.42,0),'sel');add('q',tr('管子往中间收细'),v3(-1.7,AXIS_Y+.24,0));}
      if(ph===3){add('c',tr('压缩线圈 · 15 T'),v3(.1,2.34,0),'sel');add('q',tr('等离子体压到只剩半径 8 cm'),v3(0,AXIS_Y,0));if(!narrow)add('f',tr('馈电铜排与同轴缆'),v3(-.9,2.6,0));}
      if(ph===4){add('w',tr('圆窗'),v3(9.48,AXIS_Y,.0),'sel');add('p',tr('诊断小法兰 × 12'),v3(9.5,AXIS_Y+.55,.2));if(!narrow)add('h',tr('真空泵'),v3(8.8,1.0,.2));}}
    if(mode==='explode'){const e=s.e;for(const k of MACHINE_KEYS)if(!narrow||['form','comp','tube','end'].includes(k))add(k,SYSTEMS[k].title,A(k),sel(k)||(k==='comp'?'sel':''),.35+.65*e);}
    if(mode==='pulse'||mode==='recover'){const P=s.plasma,on=P.vis>.15;
      if(mode==='pulse'){if(on&&!P.merged)for(const d of [-1,1])add('f'+d,P.v>20?`FRC · ${fmt(P.v,0)} km/s`:'FRC',v3(d*P.x,AXIS_Y+P.rs+.12,0),'sel');if(on&&P.merged)add('m',ph===5?tr('聚变 · {0} keV',fmt(P.Ti,1)):`${fmt(P.B,1)} T · ${fmt(P.Ti,1)} keV`,v3(P.l/2,AXIS_Y+P.rs,0),'sel');
        if(ph===2&&!narrow)add('c',tr('亮着的线圈 = 正在通电'),v3(-3.4,2.5,0));if(ph===4)add('c',tr('磁场把它往里压'),v3(-.7,2.2,0));if(ph===5&&!narrow)add('n',tr('中子直接穿出去'),v3(.55,2.75,0));if(ph===6&&!narrow)add('b',tr('等离子体向外推，磁场被顶回线圈'),v3(-1.2,2.5,0));}
      else{add('bk',tr('电容组 {0} MJ',fmt(s.energy.bank,1)),v3(-5,5.0,-3.6),ph===0||ph===4?'sel':'');add('fd',tr('磁场 {0} MJ',fmt(s.energy.field,1)),v3(0,2.45,0),ph===1||ph===2?'sel':'');if(ph===3)add('ar',tr('磁通变化 → 感应电流 → 回充'),v3(2.6,4.2,-1.8),'sel');}}
    if(mode==='frc'&&W.frc){const N=W.frc.anchors,G=q=>W.frc.g.localToWorld(q.clone());if(ph===0){add('a',tr('闭合磁面：等离子体关在里面'),G(N.sep),'sel');add('b',tr('外面的磁力线通向两端'),G(N.open));if(!narrow)add('c',tr('线圈'),G(N.coil));}
      if(ph===1)add('o',tr('环形电流：它自己产生反向磁场'),G(N.o),'sel');if(ph===2){add('pm',tr('蓝：磁压往里推'),G(N.pm),'sel');add('pp',tr('粉：等离子体压强往外顶'),G(N.pp));}if(ph===3)add('t',tr('整团想翻个跟头'),G(N.sep),'sel');if(ph===4)add('t',tr('转着转着被甩成椭圆'),G(N.sep),'sel');}
    if(mode==='fuel'&&W.fuel){const y=2.6;if(s.u<.3){const R=REACTIONS[s.kind],rr=W.fuel.rigs[s.kind].rows[0];add('a',R.a[0],v3(rr.a.position.x,y+rr.y+.3,0),'sel');add('b',R.b[0],v3(rr.c.position.x,y+rr.y+.3,0),'sel');}
      else for(const q of W.fuel.label(s.kind))add(q.id,`${q.o.name} · ${q.o.E} MeV`,q.pos.add(v3(0,y,0)),q.o.held?'':'sel');if(!narrow){add('c',tr('线圈'),v3(-3.5,y+2.45,0));add('fl',tr('磁力线'),v3(3.6,y+1.6,0));}}
    if(mode==='site'){if(ph===0)add('r',tr('0.7 米厚的屏蔽顶'),v3(0,8.6+7*s.roof,0),'sel',1-smooth(.7,1,s.roof));if(ph<=1)add('c',tr('{0} 只电容',CAP_COUNT.toLocaleString()),W.anchor('caps'),ph===1?'sel':'');if(ph>=1){add('w',tr('1.5 米厚的墙'),W.anchor('shield'),ph>=2?'sel':'');add('m','Polaris',v3(0,3.0,0));}if(ph===3&&!narrow){add('p',tr('聚乙烯：减速'),v3(-8,4.6,-6.4));add('b',tr('硼：吃掉中子'),v3(8,4.6,-7.3));}}
    if(mode==='compare'&&W.lineup){for(const f of FLEET)if(ph===0||['trenta','polaris'].includes(f.id))add(f.id,f.name,v3(CMP_X[f.id],({trenta:3.3,polaris:3.6,w7x:6.2,jet:13,iter:30})[f.id],f.id==='trenta'?-7:f.id==='polaris'?2.5:0),f.id==='polaris'?'sel':'');if(ph===1)add('pp',tr('1.8 m'),W.lineup.people[0].position.clone().setY(2.0));}
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      if(el.textContent!==w.text)el.textContent=w.text;const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.max(4,Math.min(rawX,box.width-(el.offsetWidth||90)-16)),y=(1-v.y)/2*box.height,on=v.z<1&&v.z>-1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.dataset.x=x;el.dataset.y=y;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;}
    const panels=['readout','trace'].map(id=>$(id)).filter(e=>!e.hidden).map(e=>e.getBoundingClientRect());
    for(const el of labelEls.values()){const x=+el.dataset.x+box.left,y=+el.dataset.y+box.top;if(panels.some(q=>x+el.offsetWidth>q.left-4&&x<q.right+4&&y+el.offsetHeight>q.top-4&&y-el.offsetHeight<q.bottom+4))el.style.opacity=0;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let k=0;k<4;k++){let hit=false;for(let j=0;j<i;j++){const a=els[j],b=els[i];if(b.x<a.x+a.w+6&&a.x<b.x+b.w+6&&b.y<a.y+a.h+4&&a.y<b.y+b.h+4){b.y=a.y+a.h+4;hit=true;}}if(!hit)break;els[i].e.style.transform=`translate(${els[i].x.toFixed(1)}px,${els[i].y.toFixed(1)}px)`;}
  }
  const notes={machine:tr('长度、分段、材料有依据 · 线圈数与直径为示意'),explode:tr('部件关系有依据 · 间距为演示'),pulse:tr('速度、磁场、温度有依据 · 时刻与产额为示意 · 放慢约 8 万倍'),frc:tr('结构与 β 有依据 · 放大显示 · 失稳夸张'),fuel:tr('反应与能量有依据 · 粒子大小不按比例'),recover:tr('回收原理有依据 · 效率为目标值 · 电容组就近摆放'),site:tr('墙厚与电容数有依据 · 平面布置为示意'),compare:tr('同一比例 · 外形简化')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=clamp(progress??0);userMoved=false;lastKey='';document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-title').textContent=MODES[key].title;$('scene-kicker').textContent=MODES[key].en+' / HELION POLARIS';$('scene-note').textContent=notes[key];
    const can=['machine','explode'].includes(key),always=['pulse','recover'].includes(key);$('cut').disabled=!can;$('cut').checked=can?cut:always;
    pose=null;select(selected,false);aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  const HOME={form:['machine',.3],accel:['machine',.5],comp:['machine',.7],tube:['explode',1],end:['machine',.95],ports:['machine',.95],feed:['explode',1],frame:['explode',1],frc:['frc',.1],caps:['site',.4],shield:['site',.68],fuel:['machine',.05]};
  function focus(key){const [m,to]=HOME[key];switchMode(m,to);select(key);if(key==='fuel'){const t=W.anchor('fuel');controls.target.copy(t).setY(1.2);camera.position.copy(controls.target).add(new T.Vector3(2.5,2.2,8.5));userMoved=true;lens();}request();}
  function setParams(next){Object.assign(params,next);for(const b of document.querySelectorAll('[data-fuel]')){const on=b.dataset.fuel===params.fuel;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}for(const b of document.querySelectorAll('[data-eta]')){const on=+b.dataset.eta===params.eta;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}pose=null;draw();request();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>focus(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  document.querySelectorAll('[data-fuel]').forEach(b=>b.onclick=()=>setParams({fuel:b.dataset.fuel}));document.querySelectorAll('[data-eta]').forEach(b=>b.onclick=()=>setParams({eta:+b.dataset.eta}));
  const go=()=>{draw();request();};
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);go();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;go();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('cut').onchange=e=>{cut=e.target.checked;go();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));go();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;go();}};
  controls.addEventListener('change',()=>{if(!raf)request();});controls.addEventListener('start',()=>{cameraTween=null;userMoved=true;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  // The quartz tube is transparent, so a click passes through it to whatever is behind when there is something there.
  const hitSys=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect(),r=new T.Raycaster();r.setFromCamera(new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1),camera);const z=W.cutZ();
    const hits=r.intersectObjects(W.pickables().filter(o=>vis(o)&&SYSTEMS[o.userData.system]),false).filter(h=>!(z!==null&&h.object.material.clippingPlanes?.length&&h.point.z>z+.001)).map(h=>h.object.userData.system);return (hits[0]==='tube'&&mode!=='explode'?hits.find(k=>!['tube','shield'].includes(k)):null)??hits[0]??null;};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!['machine','explode','site','recover','pulse'].includes(mode)||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;const k=hitSys(e.clientX,e.clientY);if(k)select(k);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const s=pose||sample(mode,p,params);return {mode,progress:p,playing,cut,selected,phase:s.phase,params:{...params},cutZ:W.cutZ(),camera:camera.position.toArray(),target:controls.target.toArray(),render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,
    labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent),readout:[...document.querySelectorAll('#readout-rows dd')].map(d=>d.textContent),state:$('state-value').textContent,trace:!$('trace').hidden,
    plasma:W.plasma.g.visible,tubeY:W.machine.tubeG.position.y,endX:W.machine.ends[0].pivot.position.x};}
  window.helion={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,params:setParams,cut:v=>{$('cut').checked=v;$('cut').onchange({target:{checked:v}});},
    look:(pos,target)=>{controls.target.set(...target);camera.position.set(...pos);userMoved=true;lens();request();},
    pick:(cx,cy)=>hitSys(cx,cy),world:W,labs:{compression:()=>labs.compression?.state(),energy:()=>labs.energy?.state(),timing:()=>labs.timing?.state()},
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    bounds:name=>{const g=name==='tube'?W.machine.tubeG:name==='end'?W.machine.ends[0].pivot:W.machine.root;g.updateMatrixWorld(true);const b=new T.Box3();g.traverse(o=>{if(!o.isMesh||!o.userData.system||!vis(o))return;if(o.isInstancedMesh){o.computeBoundingBox();b.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld));}else b.expandByObject(o);});return {min:b.min.toArray(),max:b.max.toArray()};},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p;
      mode='pulse';p=.31;draw();labelEls.forEach(e=>e.style.opacity=0);renderer.toneMappingExposure=1.12;scene.environmentIntensity=.26;
      camera.position.set(-9.6,4.1,9.4);camera.lookAt(-.4,1.75,0);camera.aspect=3840/1800;camera.clearViewOffset();camera.fov=27;camera.near=.1;camera.far=300;camera.updateProjectionMatrix();
      renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);renderer.toneMappingExposure=1.05;
      camera.copy(oldCam);mode=oldMode;p=oldP;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  setParams({});switchMode('machine',.05);select('comp',false);resize();request();
  initStory(reduced);
}
