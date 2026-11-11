import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createWorld,STUDIO} from './world.js';
import {initStory} from './story.js';
import {initClockLab,initEngageLab} from './labs.js';
import {PUBLIC,SYSTEMS,MODES,PARAMS,THREATS,INTERCEPTORS,LOADS,FLEET,BATTERY,FIRE_LAUNCHER,LAUNCHER_KEYS,MISSILE_KEYS,SITE_KEYS,
  sample,clamp,engage,gateShift,GATE_LEN,clockError,loadCount,len,sub,radarEye,detectRange,GAO_TABLE,threatAt} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const alt=km=>km<1?`${Math.round(km*1000)} m`:`${fmt(km,1)} km`;
for(const [keys,label] of [[SITE_KEYS,tr('火力单元')],[LAUNCHER_KEYS,tr('发射与装填')],[MISSILE_KEYS,tr('拦截弹')]]){const h=document.createElement('div');h.className='sys-group';h.textContent=label;$('systems').append(h);
  for(const k of keys){const s=SYSTEMS[k],b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}
const THREAT_SHORT={tbm:tr('弹道导弹'),cruise:tr('巡航导弹'),aircraft:tr('战斗机'),drone:tr('无人机')};
for(const k of Object.keys(THREATS)){const b=document.createElement('button');b.dataset.threat=k;b.textContent=THREAT_SHORT[k];$('threat-seg').append(b);}
for(const [k,v] of Object.entries(INTERCEPTORS)){const b=document.createElement('button');b.dataset.int=k;b.textContent=v.title;$('int-seg').append(b);}
const LOAD_SHORT={mse:tr('12 × MSE'),cri:tr('16 × PAC-3'),gemt:tr('4 × GEM-T'),mix:tr('混装')};
for(const k of Object.keys(LOADS)){const b=document.createElement('button');b.dataset.load=k;b.textContent=LOAD_SHORT[k];$('load-seg').append(b);}

// Static figures, all from the pure model.
const base=engage(),g100=gateShift(100),g8=gateShift(8);
$('f-launch').innerHTML=`${BATTERY.launchers.length} <small>${tr('辆 · 本页')}</small>`;$('f-mse').innerHTML=`${PUBLIC.load.mse} <small>${tr('枚 MSE / 车')}</small>`;$('f-radar').innerHTML=`${PUBLIC.radarElements.toLocaleString()}+ <small>${tr('个单元')}</small>`;
$('p-det').textContent=`${fmt(detectRange(1)/1000,0)} km`;$('p-det2').textContent=`${fmt(detectRange(.1)/1000,0)} km`;$('p-hor').textContent=`${fmt(4.12*(Math.sqrt(4.2)+Math.sqrt(40)),0)} km`;
$('p-alt').textContent=`${fmt(base.altKm,1)} km`;$('p-vc').textContent=`${fmt(base.closing/1000,1)} km/s`;$('p-time').textContent=tr(`{0} 秒`,fmt(base.events.tInt-base.events.tLaunch,1));
$('p-err').textContent=tr(`{0} 秒`,fmt(g100.err,4));$('p-shift').textContent=tr(`{0} 米`,fmt(g100.shift,0));$('p-8h').textContent=`${fmt(g8.frac*100,0)}%`;
$('p-cost').textContent=tr(`约 {0} 万美元`,fmt(PUBLIC.mseCostUSD/1e4,0));$('p-bat').textContent=tr(`约 {0} 亿美元`,fmt(PUBLIC.batteryCostUSD/1e8,1));
$('fleet').innerHTML=FLEET.map(f=>`<div class="${f.id==='mse'?'hero':''}"><span>${f.who}</span><strong>${f.name}</strong><b>${f.L}<small> m</small></b><p><i>Ø ${Math.round(f.D*100)} cm</i>${f.kg.toLocaleString()} kg${f.est?tr('（估计）'):''}</p><p>${f.kill}</p></div>`).join('');
const klab=initClockLab(),elab=initEngageLab();

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true,logarithmicDepthBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#cut,.params button').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  const W=createWorld(renderer),{scene}=W,camera=new T.PerspectiveCamera(30,1,.05,800000);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.5;controls.maxDistance=300000;controls.maxPolarAngle=Math.PI*.495;
  let picked=false,mode='battery',p=0,playing=false,cut=false,selected='radar',speed=1,raf=0,visible=!document.hidden,inView=true,viewHeight=10,cameraTween=null,dark=true,lastAuto=null,pose=null;const t0=performance.now();
  const params={...PARAMS};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  let parts=0;scene.traverse(o=>{if(o.isMesh)parts++;});
  $('geometry-count').textContent=tr(`{0} 辆车 · {1} 个发射筒位 · {2} 个合并网格`,4+2+BATTERY.launchers.length*2,BATTERY.launchers.length*4,parts);
  const labelEls=new Map();let settle=0;
  const live=()=>!reduced.matches&&['radar','missile','engage','compare'].includes(mode);
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const d=camera.position.distanceTo(controls.target),h=viewHeight*Math.max(1,1.05/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(.02,d/400);camera.far=Math.max(5000,d*60+2500000);camera.updateProjectionMatrix();request();}
  function frame(now){raf=0;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);}
    draw(true);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();const d=camera.position.distanceTo(controls.target);scene.fog.near=Math.max(1500,d*2);scene.fog.far=Math.max(45000,d*9);renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||live())&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const fit=a=>{if(camera.aspect<.8)a.h*=1.15;return a;};
  const autoKey=a=>a.target.toArray().map(v=>v.toFixed(3)).join()+a.h.toFixed(3)+(a.dir?a.dir.toArray().map(v=>v.toFixed(3)).join():'');
  function applyAuto(force=false){
    const a=fit(W.frame(mode,pose||sample(mode,p,params))),key=autoKey(a);
    if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const keepDir=lastAuto&&mode!=='engage'&&mode!=='dhahran'&&userMoved;
    const dir=(!keepDir&&a.dir?a.dir.clone():camera.position.clone().sub(controls.target).normalize()).setLength(a.h*2.25);
    controls.target.copy(a.target);camera.position.copy(a.target).add(dir);viewHeight=a.h;resize();
  }
  let userMoved=false;
  function aim(view='iso',immediate=false){userMoved=false;
    const a=fit(W.frame(mode,pose||sample(mode,p,params))),d=a.dir&&view==='iso'?a.dir.clone():new T.Vector3(...W.dirFor(mode,view)).normalize(),end=a.target.clone().add(d.multiplyScalar(a.h*2.25));
    lastAuto=autoKey(a);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));request();}
  function select(key,user=true){selected=key;if(user)picked=true;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});draw();}
  let lastUI='';
  function draw(updateUI=true){
    const s=W.apply(mode,p,{params,selected:picked?selected:null,cut,time:reduced.matches&&!playing?0:(performance.now()-t0)/1000}),m=MODES[mode];pose=s;
    if(!updateUI)return;
    const phases=m.phases,phase=phases[Math.min(s.phase,phases.length-1)];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit='',note='',rows=null,title='',foot='';
    if(mode==='battery'){label=tr('发射车');value=BATTERY.launchers.length;unit=tr('辆');note=tr('另有雷达、交战控制站、电源车、天线车、运弹车');
      title=tr('一个火力单元 · 公开数字');rows=[[tr('雷达'),'AN/MPQ-65 · C'],[tr('交战控制站'),tr('全连唯一有人')],[tr('电源'),`${PUBLIC.eppSets} × ${PUBLIC.eppKW} kW · ${PUBLIC.eppHz} Hz`],[tr('天线桅杆'),tr(`最高 {0} m`,fmt(PUBLIC.amgMast,1))],[tr('每车'),tr(`{0} 枚 MSE 或 {1} 枚 GEM-T`,PUBLIC.load.mse,PUBLIC.load.gemt)],[tr('部署'),tr('不到 1 小时')]];foot=tr('车辆组成与数字有依据；发射车数量各国 4–8 辆不等，本页 6 辆；车距压缩显示（实际可远到 1 km）');}
    if(mode==='emplace'){label=tr('部署进度');value=Math.round(s.p*100);unit='%';note=phase;
      title=tr('展开 · 读数');rows=[[tr('支腿'),`${Math.round(s.legs*100)}%`],[tr('雷达天线'),`${fmt(s.tilt,1)}° / ${PUBLIC.antennaTilt}°`],[tr('发射架'),`${fmt(s.elev,1)}° / ${PUBLIC.launcherElev}°`],[tr('天线桅杆'),`${fmt(Math.max(0,s.mast)*PUBLIC.amgMast,1)} m`],[tr('换装'),s.reload>0?`${Math.round(s.reload*100)}%`:'—']];foot=tr('67.5°、30.8 m、10° 坡度有依据；38° 发射角为常见说法；动作时间与吊装过程为示意');}
    if(mode==='launcher'){const c=loadCount(params.load);label=tr('装弹');value=c.gemt+c.cri+c.mse;unit=tr('枚');note=LOADS[params.load].title;
      title=tr('M903 · 装填方式');rows=[[tr('GEM-T'),`${c.gemt}`],[tr('PAC-3'),`${c.cri}`],[tr('PAC-3 MSE'),`${c.mse}`],[tr('方位转动'),`±${PUBLIC.launcherAz}°`],[tr('允许坡度'),`≤ ${PUBLIC.launcherSlope}°`],[tr('离交战控制站'),tr(`最远约 {0} km`,PUBLIC.remoteKm)]];foot=tr('每种弹的装填数量有依据；混装组合与筒内排列为示意');}
    if(mode==='radar'){label=tr('天线竖起');value=fmt(PUBLIC.antennaTilt,1);unit='°';note=tr('波束中心仰角约 22.5°');
      title=tr('AN/MPQ-65 · 读数');rows=[[tr('波段'),`C · ${PUBLIC.radarGHz[0]}–${PUBLIC.radarGHz[1]} GHz`],[tr('阵元'),tr(`{0} 个以上`,PUBLIC.radarElements.toLocaleString())],[tr('扫描扇区'),tr('±60°（示意）')],[tr('对飞机'),tr(`最远约 {0} km`,PUBLIC.radarAircraftKm)],[tr('同时跟踪'),tr(`{0} 个以上`,PUBLIC.radarTracks)],[tr('当前波束'),s.phase===1?`${fmt(s.beamAz,0)}° / ${fmt(s.beamEl,0)}°`:'—']];foot=tr('波段、单元数、竖起角、距离有依据；扇区与波束动画为示意');}
    if(mode==='missile'){const g=PUBLIC.gemt,ms=PUBLIC.mse;label=tr('姿控发动机');value=PUBLIC.cri.acm;unit=tr('个');note=tr('PAC-3 系列头部一圈');
      title=tr('GEM-T 对 MSE');rows=[[tr('长度'),`${g.L} / ${ms.L} m`],[tr('直径'),`${Math.round(g.D*100)} / ${Math.round(ms.D*100)} cm`],[tr('重量'),tr(`{0} / 约 {1} kg`,g.kg,ms.kg)],[tr('杀伤'),tr('破片 / 碰撞')],[tr('末段'),tr('TVM / Ka 主动雷达')],[tr('发动机'),tr('单段 / 两段脉冲')]];foot=tr('GEM-T 尺寸按 designation-systems；MSE 直径与重量为二手资料估计；内部布置为示意');}
    if(mode==='engage'){const sim=s.sim,tg=s.target,R=len(sub(tg.p,radarEye())),ms=s.missiles.find(x=>x);
      label=s.boom>0?tr('拦截高度'):tr('目标距离');value=s.boom>0?(sim.altKm<1?Math.round(sim.altKm*1000):fmt(sim.altKm,1)):fmt(R/1000,1);unit=s.boom>0&&sim.altKm<1?'m':'km';note=s.boom>0?tr(`脱靶 {0} m · {1}`,fmt(sim.miss,1),INTERCEPTORS[params.interceptor].kill===tr('直接碰撞')?tr('直接碰撞'):tr('近炸破片')):tr(`{0} · {1}`,THREATS[params.threat].label,INTERCEPTORS[params.interceptor].title);
      title=tr('杀伤链 · 实时');rows=[[tr('仿真时间'),`T+${fmt(s.t,1)} s`],[tr('目标高度'),`${fmt(tg.p[1]/1000,2)} km`],[tr('目标速度'),`${fmt(len(tg.v),0)} m/s`],[tr('雷达'),s.trk?tr('跟踪中'):s.det?tr('已发现'):tr('未发现')],[tr('导弹速度'),ms?`${fmt(len(ms.v),0)} m/s`:'—'],[tr('导弹—目标'),ms&&s.alive?`${fmt(len(sub(tg.p,ms.p))/1000,2)} km`:'—']];
      if(s.boom>0)rows=[[tr('拦截高度'),alt(sim.altKm)],[tr('离雷达'),`${fmt(sim.rangeKm,1)} km`],[tr('飞行时间'),`${fmt(sim.events.tInt-sim.events.tLaunch,1)} s`],[tr('接近速度'),`${fmt(sim.closing,0)} m/s`],[tr('脱靶量'),`${fmt(sim.miss,2)} m`],[tr('结果'),sim.ok?tr('拦截成功'):tr('未拦截')]];
      foot=tr('运动学与比例导引为示意模型（不是真实性能）；发射角、装弹、导引方式按公开资料');}
    if(mode==='dhahran'){label=tr('窗口偏移');value=fmt(s.shift,0);unit='m';note=tr(`连续运行 {0} 小时 · 时钟误差 {1} 秒`,fmt(s.hours,0),fmt(s.err,4));
      title=tr('达兰 · 1991-02-25');rows=[[tr('连续运行'),tr(`{0} 小时`,fmt(s.hours,0))],[tr('每 0.1 秒少算'),'9.5 × 10⁻⁸ s'],[tr('累计误差'),`${fmt(s.err,4)} s`],[tr('窗口偏移'),`${fmt(gateShift(s.hours).shift,0)} m`],[tr('窗口长度（示意）'),`${fmt(GATE_LEN,0)} m`],[tr('结果'),s.lost?tr('跟丢，没有发射'):s.p>.6?tr('窗口里没有目标'):tr('正在跟踪')]];foot=tr('误差与偏移按 GAO/IMTEC-92-26 复算；窗口长度由“约 20 小时偏出窗口”反推，为示意');}
    if(mode==='compare'){label=tr('最大');value=Math.max(...FLEET.map(f=>f.kg)).toLocaleString();unit='kg';note=tr('48N6 · 最小 Tamir 90 kg');
      title=tr('同比例 · 拦截弹');rows=FLEET.map(f=>[f.name,`${f.L} m · ${f.kg.toLocaleString()} kg`]);foot=tr('公开资料约数，各方数字有出入；外形为简化示意');}
    $('readout').hidden=!rows;const ui=title+JSON.stringify(rows);if(rows&&ui!==lastUI){lastUI=ui;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit}</small>`;$('state-note').textContent=note;
    $('params').hidden=!['engage','launcher'].includes(mode);$('threat-wrap').hidden=$('int-wrap').hidden=mode!=='engage';$('load-wrap').hidden=mode!=='launcher';
    drawTrace(s);applyAuto();request();
  }
  // In-viewport trace: engagement side view (ground range vs altitude) or the clock error against run time.
  const tc=$('trace-canvas'),tx=tc.getContext('2d');let lastTrace='';
  function drawTrace(s){const show=mode==='engage'||mode==='dhahran';$('trace').hidden=!show;if(!show)return;const key=mode+params.threat+params.interceptor+(mode==='engage'?s.t.toFixed(2):s.hours.toFixed(1)+s.p.toFixed(2));if(key===lastTrace)return;lastTrace=key;
    const w=tc.width,h=tc.height;tx.fillStyle='#0f1416';tx.fillRect(0,0,w,h);tx.font='10px monospace';
    if(mode==='engage'){const sim=s.sim,pts=sim.target,rng=q=>Math.hypot(q[1],q[3])*Math.sign(q[1]||1);const maxR=Math.max(...pts.map(q=>Math.abs(rng(q))))*1.05,maxH=Math.max(2000,...pts.map(q=>q[2]),...sim.missiles.flatMap(m=>m.path.map(q=>q[2])))*1.1;
      const X=r=>14+(r+Math.min(0,-2000))/(maxR+2000)*(w-28),Y=a=>h-18-a/maxH*(h-34);$('trace-title').textContent=tr('侧视 · 距离与高度');
      tx.strokeStyle='#ffffff22';tx.beginPath();tx.moveTo(8,Y(0));tx.lineTo(w-8,Y(0));tx.stroke();
      tx.strokeStyle='#7fd4ff33';tx.beginPath();const Rd=detectRange(THREATS[params.threat].sigma);for(let a=0;a<=90;a+=3){const r=Rd*Math.cos(a*Math.PI/180),y=Rd*Math.sin(a*Math.PI/180);if(r>maxR*1.1)continue;a?tx.lineTo(X(r),Y(Math.min(y,maxH))):tx.moveTo(X(r),Y(y));}tx.stroke();
      const line=(arr,col,upto)=>{tx.strokeStyle=col;tx.lineWidth=1.5;tx.beginPath();let f=true;for(const q of arr){if(q[0]>upto)break;const x=X(rng(q)),y=Y(q[2]);f?tx.moveTo(x,y):tx.lineTo(x,y);f=false;}tx.stroke();};
      line(pts,'#ff7a5a66',1e9);line(pts,'#ff7a5a',s.t);sim.missiles.forEach(m=>line(m.path,'#f4f1e6',s.t));
      if(s.alive){tx.fillStyle='#ff7a5a';tx.beginPath();tx.arc(X(rng([0,...s.target.p])),Y(s.target.p[1]),3.5,0,7);tx.fill();}
      tx.fillStyle='#9fb2c4';tx.fillText(`${fmt(maxR/1000,0)} km`,w-50,h-4);tx.fillText(`${fmt(maxH/1000,0)} km`,16,14);tx.fillStyle='#7fd4ff';tx.fillText(tr('雷达'),X(0)-4,h-4);}
    else{$('trace-title').textContent=tr('时钟误差 · 0–120 小时');const X=hh=>16+hh/120*(w-30),Y=e=>h-18-e/.42*(h-34);
      tx.strokeStyle='#ffffff18';for(const hh of [0,20,40,60,80,100,120]){tx.beginPath();tx.moveTo(X(hh),8);tx.lineTo(X(hh),h-18);tx.stroke();tx.fillStyle='#9fb2c4';tx.fillText(`${hh}`,X(hh)-6,h-5);}
      tx.strokeStyle='#ff8a7a';tx.lineWidth=1.6;tx.beginPath();for(let hh=0;hh<=120;hh+=2){const y=Y(clockError(hh));hh?tx.lineTo(X(hh),y):tx.moveTo(X(hh),y);}tx.stroke();
      tx.fillStyle='#ffd27f';for(const [hh,e] of GAO_TABLE){tx.beginPath();tx.arc(X(hh),Y(e),2.6,0,7);tx.fill();}
      tx.fillStyle='#fff';tx.fillRect(X(s.hours)-.5,8,1.5,h-26);tx.fillStyle='#ffd27f';tx.fillText(tr('点：GAO 表'),w-80,16);tx.fillStyle='#ff8a7a';tx.fillText(tr('线：24 位复算'),w-80,28);}}
  const placeLabelsWant=[];
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],s=pose||sample(mode,p,params),narrow=box.width<700,add=(id,text,pos,kind='',op=1)=>want.push({id,text,pos,op,kind});
    const L=W.launchers[FIRE_LAUNCHER];
    if(mode==='battery'){const ph=s.phase;
      if(ph===0){add('rd',tr('雷达'),W.anchor('radar'),'sel');add('ec',tr('交战控制站'),W.anchor('ecs'));if(!narrow){add('ep',tr('电源车'),W.anchor('epp'));add('am',tr('天线桅杆'),W.anchor('amg'));add('gm',tr('运弹车'),W.anchor('gmt'));}add('ls',tr('发射车 × 6'),W.launchers[2].anchor('rack'));}
      if(ph===1){add('main',tr('主阵面 · 5,000+ 单元'),W.radar.anchor('face'),'sel');add('iff',tr('敌我识别阵'),W.radar.anchor('iff'));add('tvm',tr('TVM 天线'),W.radar.anchor('tvm'));}
      if(ph===2)add('ec',tr('方舱：武器控制计算机 + 操作员'),W.anchor('ecs'),'sel');
      if(ph===3){add('ep',tr('2 × 150 kW 发电机'),W.anchor('epp'),'sel');add('am',tr('四面天线 · 最高 30.8 m'),W.anchor('amg'));}
      if(ph===4)W.launchers.forEach((l,i)=>{if(!narrow||i===2)add('l'+i,tr(`发射车 {0}`,i+1),l.anchor('rack'),i===2?'sel':'');});}
    if(mode==='emplace'){const ph=s.phase;if(ph===1)add('lg',tr('支腿放下、调平'),W.radar.anchor('x'),'sel');if(ph===2)add('an',tr(`天线 {0}°`,fmt(s.tilt,0)),W.radar.anchor('face'),'sel');if(ph===3)add('rk',tr(`发射架 {0}°`,fmt(s.elev,0)),L.anchor('rack'),'sel');
      if(ph===4){add('gm',tr('吊车整组换装'),W.anchor('gmt'),'sel');}if(ph===0)add('mv',tr('行军队列'),W.radar.anchor('x'),'sel');}
    if(mode==='launcher'&&s.labels>.02){add('tr',SYSTEMS.tractor.title,L.anchor('tractor'),selected==='tractor'?'sel':'',s.labels);add('gn',tr('发电机与电子箱'),L.anchor('gen'),'',s.labels);add('rk',tr('发射架（四个装填位）'),L.anchor('rack'),selected==='launcher'?'sel':'',s.labels);
      if(!narrow)add('hg',tr('铰点'),L.anchor('hinge'),'',s.labels);if(s.phase>=2)L.packs.forEach((pk,i)=>{if(!narrow||i===3)add('pk'+i,tr(`装填位 {0}`,i+1),L.anchor('pack'+i),'',s.labels);});}
    if(mode==='radar'){if(s.phase===0){add('main',tr('主阵面（圆形）'),W.radar.anchor('face'),'sel');add('iff',tr('敌我识别'),W.radar.anchor('iff'));add('tvm',tr('TVM 下行天线'),W.radar.anchor('tvm'));}
      if(s.phase===1)add('sr',tr('搜索波束'),W.radar.anchor('face').clone().add(new T.Vector3(900,300,0)),'sel');if(s.phase>=2)add('tg',tr('跟踪目标'),new T.Vector3(1400,640,-300),'sel');if(s.phase===3)add('ms',tr('上行指令'),new T.Vector3(700,440,80));}
    if(mode==='missile'){const b=W.big;if(s.explodeG>.3)for(const k of b.gemt.order)add('g'+k,secName('gemt',k),b.gemt.root.localToWorld(b.gemt.anchor(k)),'',smooth01(s.explodeG));
      if(s.explodeM>.3)for(const k of b.mse.order)add('m'+k,secName('mse',k),b.mse.root.localToWorld(b.mse.anchor(k)),'',smooth01(s.explodeM));
      if(s.explodeG<=.3&&s.explodeM<=.3&&s.phase<3){add('g',`PAC-2 GEM-T · ${PUBLIC.gemt.L} m`,b.gemt.root.localToWorld(new T.Vector3(1.6,.42,0)),selected==='gemt'?'sel':'');add('m',`PAC-3 MSE · ${PUBLIC.mse.L} m`,b.mse.root.localToWorld(new T.Vector3(1.6,.33,0)),selected==='mse'?'sel':'');}
      if(s.phase===3)add('ac',tr('180 个姿控发动机'),b.mse.root.localToWorld(b.mse.anchor('acm')),'sel');}
    if(mode==='engage'){const sim=s.sim,ph=s.phase;if(s.alive)add('tg',THREATS[params.threat].label,new T.Vector3(...s.target.p),ph<=2?'sel':'');
      if(ph===1||ph===2)add('rd',s.trk?tr('跟踪中'):tr('发现目标'),W.radar.anchor('face'),'sel');
      if(ph===3)add('ln',tr('点火出筒'),L.anchor('muzzle'),'sel');
      s.missiles.forEach((m,i)=>{if(m&&(i===0||!narrow))add('m'+i,ph>=5&&params.interceptor!=='gemt'?tr('导引头接手'):INTERCEPTORS[params.interceptor].title,new T.Vector3(...m.p),ph>=3?'sel':'');});
      if(s.boom>0)add('hit',sim.ok?tr(`命中 · {0} 高`,alt(sim.altKm)):tr('未命中'),new T.Vector3(...sim.point),'sel');}
    if(mode==='dhahran'){const tt=.0;if(s.p>.2){const P=new T.Vector3(...threatAt('tbm',36+32*s.scud).p);add('sc',tr('飞毛腿'),P,'sel');if(s.gate>0&&s.p<.72)add('gt',tr('应该看的窗口'),P.clone().add(new T.Vector3(0,180,0)));
      if(s.p>=.6){const eye=new T.Vector3(...radarEye()),dr=P.clone().sub(eye).normalize();add('gb',tr(`实际去看的窗口 · 偏 {0} m`,fmt(s.shift,0)),P.clone().addScaledVector(dr,-s.shift).add(new T.Vector3(0,-160,0)),'sel');}}
      else add('rd',tr(`已开机 {0} 小时`,fmt(s.hours,0)),W.radar.anchor('face'),'sel');}
    if(mode==='compare'){for(const f of FLEET){const g=W.cmpSlots[f.id];add(f.id,`${f.name}`,g.localToWorld(new T.Vector3(0,f.L+.6,0)),f.id==='mse'?'sel':'');}add('pp',tr('1.8 m'),W.person.localToWorld(new T.Vector3(0,2.0,0)));}
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&v.z>-1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      if(el.textContent!==w.text)el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4&&b.y>=a.y-a.h){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const smooth01=x=>clamp((x-.3)/.4);
  const SEC={radome:tr('天线罩 + 导引头'),guid:tr('制导电子舱'),acm:tr('姿控发动机舱'),war:tr('战斗部'),motor:tr('固体火箭发动机'),ctrl:tr('舵机与尾翼')};
  const secName=(k,s)=>k==='mse'&&s==='war'?tr('杀伤增强器（钨块）'):k==='mse'&&s==='motor'?tr('两段脉冲发动机'):k==='mse'&&s==='radome'?tr('Ka 波段导引头'):SEC[s];
  const notes={battery:tr('车辆组成有依据 · 车距压缩显示 · 迷彩图案为示意'),emplace:tr('角度有依据 · 动作时间与吊装为示意'),launcher:tr('装弹数有依据 · 尺寸按照片估算 · 点击部件看说明'),radar:tr('竖起角与波段有依据 · 波束为示意'),missile:tr('外形尺寸有依据 · 内部布置为示意'),engage:tr('杀伤链顺序有依据 · 运动学为示意模型 · 距离单位 km'),dhahran:tr('误差按 GAO 复算 · 窗口大小为示意 · 飞毛腿放大 6 倍显示'),compare:tr('同一比例 · 公开约数 · 外形简化')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;userMoved=false;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-title').textContent=MODES[key].title;$('scene-kicker').textContent=MODES[key].en+' / MIM-104 PATRIOT';$('scene-note').textContent=notes[key];
    $('cut').disabled=!['missile','launcher'].includes(key);$('cut').checked=cut&&!$('cut').disabled;
    if(key==='missile'&&!MISSILE_KEYS.includes(selected))selected='mse';if(key==='launcher'&&!LAUNCHER_KEYS.includes(selected))selected='launcher';
    pose=null;select(selected,false);aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){const m=MISSILE_KEYS.includes(key)?'missile':LAUNCHER_KEYS.includes(key)?'launcher':'battery',to=m==='missile'?(key==='gemt'?.4:.65):m==='launcher'?.45:.05;if(mode!==m)switchMode(m,to);else{setPlaying(false);p=to;draw();}select(key);request();}
  function setParams(next){Object.assign(params,next);
    for(const [attr,k] of [['threat','threat'],['int','interceptor'],['load','load']])document.querySelectorAll(`[data-${attr}]`).forEach(b=>{const on=b.dataset[attr]===params[k];b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
    pose=null;draw();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>focus(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  document.querySelectorAll('[data-threat]').forEach(b=>b.onclick=()=>{setParams({threat:b.dataset.threat});if(mode==='engage'){p=0;draw();aim('iso',true);}});document.querySelectorAll('[data-int]').forEach(b=>b.onclick=()=>{setParams({interceptor:b.dataset.int});if(mode==='engage'){p=0;draw();aim('iso',true);}});document.querySelectorAll('[data-load]').forEach(b=>b.onclick=()=>setParams({load:b.dataset.load}));
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('cut').onchange=e=>{cut=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;userMoved=true;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect(),r=new T.Raycaster();r.setFromCamera(new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1),camera);return r;};
  const hitSys=(cx,cy)=>{const list=W.pickables().filter(o=>vis(o)&&SYSTEMS[o.userData.system]),hits=ray(cx,cy).intersectObjects(list,false).filter(h=>!(cut&&mode==='missile'&&h.point.z>STUDIO[2]+.001));return hits[0]?.object.userData.system??null;};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!['battery','launcher','missile','emplace'].includes(mode)||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;const k=hitSys(e.clientX,e.clientY);if(k)select(k);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const s=pose||sample(mode,p,params);return {mode,progress:p,playing,cut,selected,phase:s.phase,params:{...params},camera:camera.position.toArray(),target:controls.target.toArray(),render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,
    labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent),readout:[...document.querySelectorAll('#readout-rows dd')].map(d=>d.textContent),state:$('state-value').textContent,trace:!$('trace').hidden,
    elev:+(W.launchers[FIRE_LAUNCHER].rack.rotation.z*180/Math.PI).toFixed(2),tilt:+(180-W.radar.pivot.rotation.z*180/Math.PI).toFixed(2),rounds:W.launchers[FIRE_LAUNCHER].counts};}
  window.patriot={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,params:setParams,cut:v=>{$('cut').checked=v;$('cut').onchange({target:{checked:v}});},
    pick:(cx,cy)=>hitSys(cx,cy),world:W,labs:{clock:()=>klab?.state(),engage:()=>elab?.state()},
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    bounds:name=>{const g=name==='radar'?W.radar.root:name==='launcher'?W.launchers[FIRE_LAUNCHER].root:name==='gemt'?W.big.gemt.root:name==='mse'?W.big.mse.root:W.site;g.updateMatrixWorld(true);const b=new T.Box3();g.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&vis(o))b.expandByObject(o);});return {min:b.min.toArray(),max:b.max.toArray()};},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldParams={...params};
      Object.assign(params,{threat:'tbm',interceptor:'mse'});mode='engage';const sim=engage();let cp=.3;for(let q=.3;q<.45;q+=.002){const s=sample('engage',q,params);if(s.t>=sim.events.tLaunch+.4){cp=q;break;}}p=cp;draw();labelEls.forEach(e=>e.style.opacity=0);
      const L=W.launchers[FIRE_LAUNCHER].anchor('muzzle');camera.position.copy(L).add(new T.Vector3(-25,2.2,24));camera.lookAt(L.clone().add(new T.Vector3(7,3.2,-1)));camera.aspect=3840/1800;camera.fov=38;camera.near=.5;camera.far=3000000;camera.updateProjectionMatrix();
      scene.fog.near=800;scene.fog.far=40000;renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;Object.assign(params,oldParams);renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  setParams({});switchMode('battery',.05);select('radar',false);resize();request();
  initStory(reduced);
}
