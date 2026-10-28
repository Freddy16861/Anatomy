import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createWorld} from './world.js';
import {initStory} from './story.js';
import {initGasLab,initPatientLab} from './labs.js';
import {PUBLIC,SYSTEMS,MODES,DEVICES,CONSOLE_KEYS,MODULE_KEYS,RUN,sample,clamp,operating,oxygenator,vv,va,ratedFlow,tipGap,patientToWorld,moduleToWorld,consoleToWorld,cannulaTip,aortaPoint,CANNULAS,insertedLen,RA} from './data.js';
import {MICRO,FIBRES} from './fiber.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const pct=(v,d=0)=>`${fmt(v*100,d)}%`;
for(const [keys,label] of [[CONSOLE_KEYS,tr('Cardiohelp 主机')],[MODULE_KEYS,tr('HLS 模块')]]){const h=document.createElement('div');h.className='sys-group';h.textContent=label;$('systems').append(h);
  for(const k of keys){const s=SYSTEMS[k],b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static figures come from the same pure model as the scene.
const op=operating(RUN.rpm),ox=oxygenator({Q:op.Q,G:RUN.G,Spre:.68}),run=vv({Q:op.Q,CO:RUN.CO,shunt:RUN.shunt}),close=vv({Q:op.Q,CO:RUN.CO,shunt:RUN.shunt,d:1.5}),hq=va({Q:4,COn:3,shunt:.62}),ec=oxygenator({Q:1,G:8,Spre:.68});
$('f-flow').innerHTML=`${PUBLIC.flowMin}–${PUBLIC.flowMax} <small>L/min</small>`;$('f-membrane').innerHTML=`${PUBLIC.membrane} <small>m² · PMP</small>`;$('f-weight').innerHTML=`${PUBLIC.consoleKg} <small>kg · ${PUBLIC.batteryMin} min</small>`;
$('p-q').textContent=`${fmt(op.Q,1)} L/min`;$('p-rpm').textContent=`${RUN.rpm.toLocaleString()} rpm`;$('p-vo2').textContent=`${Math.round(ox.VO2)} mL/min`;$('p-spost').textContent=pct(ox.Spost);
$('p-vco2').textContent=`${Math.round(ox.VCO2)} mL/min`;$('p-sweep').textContent=`${RUN.G} L/min`;$('p-ecq').textContent='1 L/min';$('p-ec').textContent=`${Math.round(ec.VCO2)} mL/min`;$('p-ecvo2').textContent=`${Math.round(ec.VO2)} mL/min`;
$('p-gap').textContent=tr(`{0} 厘米`,fmt(tipGap(),0));$('p-r').textContent=pct(run.R);$('p-sa').textContent=pct(run.Sa);$('p-r2').textContent=pct(close.R);$('p-sa2').textContent=pct(close.Sa);
$('p-hr').textContent=pct(hq.right);$('p-hl').textContent=pct(hq.lower);$('p-hw').textContent=hq.where;
$('devices').innerHTML=DEVICES.map(d=>tr(`<div class="{0}"><span>{1}</span><strong>{2}</strong><b>{3}<small> m²</small></b><p><i>{4}</i>{5}</p><p>{6} · {7}</p><em>{8}</em></div>`,d.id==='hls'?'hero':'',d.kind,d.name,d.area,tr(`屏障 {0} µm`,d.barrier),'',tr(`预充 {0}`,d.prime),tr(`{0} kg`,d.kg),d.basis)).join('');
const glab=initGasLab(),plab=initPatientLab();

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#cut').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  const W=createWorld(renderer),{scene}=W,camera=new T.PerspectiveCamera(30,1,.005,200);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.05;controls.maxDistance=40;
  let picked=false,mode='bedside',p=0,playing=false,cut=false,selected='fibers',speed=1,raf=0,visible=!document.hidden,inView=true,viewHeight=1,cameraTween=null,dark=false,lastAuto=null,pose=null;const t0=performance.now();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  let tris=0;scene.traverse(o=>{if(o.isMesh&&o.geometry.index)tris+=o.geometry.index.count/3*(o.isInstancedMesh?o.count:1);});
  $('geometry-count').textContent=tr(`{0} 根纤维 · {1} 片叶片 · {2} 个传感器 · 约 {3} 千个三角面`,W.mod.counts.fibers+W.mod.counts.hx,6,PUBLIC.pressures+PUBLIC.temps+PUBLIC.bubble+2,Math.round(tris/1000));
  const labelEls=new Map();let settle=0;
  // continuous motion (pump, blood) keeps rendering while the page is visible; otherwise render on demand
  const live=()=>['bedside','module','fiber','circuit','cannulation'].includes(mode)&&!reduced.matches;
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const d=camera.position.distanceTo(controls.target),h=viewHeight*Math.max(1,1.05/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(1e-3,d/60);camera.far=d*40+20;camera.updateProjectionMatrix();request();}
  function frame(now){raf=0;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);}
    draw(playing||live());
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||live())&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const fit=a=>{if(camera.aspect<.8)a.target.y+=a.h*.12;return a;};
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
    const explodeMode=mode==='console'||mode==='module',s=W.apply(mode,p,{cut:cut&&explodeMode,selected:explodeMode&&picked?selected:null,time:reduced.matches&&!playing?0:(performance.now()-t0)/1000}),m=MODES[mode];pose=s;
    if(!updateUI)return;
    const phase=m.phases[s.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit='',note='',rows=null,title='',foot='';
    if(mode==='bedside'){const o=s.op,pt=s.pt;label=tr('ECMO 流量');value=fmt(o.Q,2);unit='L/min';note=tr(`占心输出量 {0} · 动脉血氧 {1}`,pct(pt.Qeff/RUN.CO),pct(pt.Sa));
      title=tr('VV ECMO · 实时读数');rows=[[tr('泵转速'),`${RUN.rpm.toLocaleString()} rpm`],[tr('引流压 P ven'),`${Math.round(o.Pven)} mmHg`],[tr('膜前 / 膜后'),`${Math.round(o.Pint)} / ${Math.round(o.Part)} mmHg`],[tr('引流血 → 膜后'),`${pct(pt.Sd)} → ${pct(pt.Spost)}`],[tr('再循环'),pct(pt.R)],[tr('病人动脉血氧'),pct(pt.Sa)]];foot=tr('病人参数为示意：心输出量 6 L/min，自己的肺几乎不换气（分流 90%）');}
    if(mode==='console'){label=tr('拆解进度');value=Math.round(s.explode*100);unit='%';note=tr('机内部件位置为推测');
      title=tr('Cardiohelp · 公开参数');rows=[[tr('尺寸'),`${PUBLIC.consoleW} × ${PUBLIC.consoleH} × ${PUBLIC.consoleD} mm`],[tr('重量'),tr(`约 {0} kg`,PUBLIC.consoleKg)],[tr('电池'),tr(`2 × {0} V · ≥ {1} 分钟`,PUBLIC.battV,PUBLIC.batteryMin)],[tr('转速'),`0–${PUBLIC.rpmMax.toLocaleString()} rpm`],[tr('监测'),tr(`{0} 压力 · {1} 温度 · {2} 气泡`,PUBLIC.pressures,PUBLIC.temps,PUBLIC.bubble)]];foot=tr('Getinge 规格表；护杆开启时高 455 mm');}
    if(mode==='module'){label=tr('流量');value=fmt(s.op.Q,2);unit='L/min';note=tr(`叶轮 {0} rpm · 膜两侧压差 {1} mmHg`,RUN.rpm.toLocaleString(),Math.round(s.op.dP));
      title=tr('HLS 7.0 · 公开参数');rows=[[tr('血流'),`${PUBLIC.flowMin}–${PUBLIC.flowMax} L/min`],[tr('氧合膜'),`${PUBLIC.membrane} m² PMP`],[tr('换热面积'),`${PUBLIC.hx} m²`],[tr('预充量'),tr(`模块 {0} mL · 整套 {1} mL`,PUBLIC.primeModule,PUBLIC.primeSet)],[tr('扫气'),tr(`最多 {0} L/min`,PUBLIC.gasMax)],[tr('涂层'),tr(`BIOLINE · 最长 {0} 天`,PUBLIC.coatingDays)]];foot=tr('内部层厚、叶片与纤维间距为示意');}
    if(mode==='fiber'){const o=s.ox;label=tr('膜后血氧饱和度');value=fmt(o.Spost*100,1);unit='%';note=tr(`进来 {0} · 每分钟加氧 {1} mL`,pct(o.Spre),Math.round(o.VO2));
      title=tr('一根纤维 · 读数');rows=[[tr('纤维外径 / 内径'),`${PUBLIC.fiberOD} / ${PUBLIC.fiberID} µm`],[tr('壁厚'),`${PUBLIC.fiberWall} µm`],[tr('膜后氧分压'),`${Math.round(o.PO2)} mmHg`],[tr('CO₂ 清除'),`${Math.round(o.VCO2)} mL/min`],[tr('膜后 PCO₂'),`${Math.round(o.PCO2)} mmHg`]];foot=tr('纤维尺寸按 OXYPLUS 数据表；交换量按本页膜肺模型');}
    if(mode==='circuit'){const pt=s.pt;if(s.config==='vv'){label=tr('病人动脉血氧');value=fmt(pt.Sa*100,0);unit='%';note=tr(`两根管尖相距 {0} 厘米 · 再循环 {1}`,fmt(tipGap(s.drainX),1),pct(pt.R));
        title=tr('VV · 实时读数');rows=[[tr('ECMO 流量'),`${fmt(pt.Q,2)} L/min`],[tr('再循环'),pct(pt.R)],[tr('有效流量'),`${fmt(pt.Qeff,2)} L/min`],[tr('引流血氧'),pct(pt.Sd)],[tr('混合静脉血氧'),pct(pt.Sv)],[tr('动脉血氧'),pct(pt.Sa)]];foot=tr('病人参数为示意；再循环模型见下方实验');}
      else{label=tr('右手指尖血氧');value=fmt(pt.right*100,0);unit='%';note=tr(`交汇点在{0} · 下半身 {1}`,pt.where,pct(pt.lower));
        title=tr('VA · 实时读数');rows=[[tr('ECMO 流量'),`${fmt(pt.Q,1)} L/min`],[tr('心脏自己射血'),`${fmt(pt.COn,1)} L/min`],[tr('左心室血氧'),pct(pt.Slv)],[tr('右手 / 脑'),`${pct(pt.right)} / ${pct(pt.brain)}`],[tr('下半身'),pct(pt.lower)],[tr('交汇点'),pt.where]];foot=tr('分支分流比例为示意；肺分流 62%');}}
    if(mode==='cannulation'){label=tr('流量');value=fmt(s.Q,2);unit='L/min';note=s.G>0?tr(`扫气 {0} L/min`,fmt(s.G,1)):tr('扫气关闭');
      title=tr('上机 · 读数');rows=[[tr('引流管'),tr(`{0} Fr · 外径 {1} mm`,PUBLIC.drainFr,fmt(PUBLIC.drainFr/3,1))],[tr('置入深度'),tr(`约 {0} 厘米`,Math.round(insertedLen('drain')/10*s.insert))],[tr('ACT 目标'),`${PUBLIC.actLo}–${PUBLIC.actHi} s`],[tr('转速'),`${Math.round(s.rpm).toLocaleString()} rpm`],[tr('扫气'),`${fmt(s.G,1)} L/min`]];foot=tr('起步 2 L/min 与 2 L/min 扫气按 ELSO 2021；置入深度为本页几何');}
    if(mode==='compare'){label=tr('面积之比');value=Math.round(PUBLIC.alveolarM2/PUBLIC.membrane);unit='×';note=tr('人肺 70 m² · 膜肺 1.8 m²');
      title=tr('同框对比');rows=DEVICES.map(d=>[d.name,`${d.area} m² · ${d.barrier} µm`]);foot=tr('体外循环机为示意造型');}
    $('readout').hidden=!rows;const ui=title+JSON.stringify(rows);if(rows&&ui!==lastUI){lastUI=ui;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit}</small>`;$('state-note').textContent=note;
    if(titles[mode]==='')$('scene-title').textContent=phase;
    applyAuto();request();
  }
  const P=mm=>new T.Vector3(...patientToWorld(mm)),MW=mm=>new T.Vector3(...moduleToWorld(mm)),CW=mm=>new T.Vector3(...consoleToWorld(mm));
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],s=pose||sample(mode,p),add=(id,text,pos,kind='')=>want.push({id,text,pos,op:1,kind});
    if(mode==='console'&&s.labels>.02)for(const k of CONSOLE_KEYS.filter(k=>k!=='guard'))want.push({id:k,text:SYSTEMS[k].title,pos:W.con.anchor(k),op:s.labels,kind:k===selected?'sel':''});
    if(mode==='module'&&s.labels>.02)for(const k of MODULE_KEYS)want.push({id:k,text:SYSTEMS[k].title,pos:W.mod.anchor(k),op:s.labels,kind:k===selected?'sel':''});
    if(mode==='module'&&s.cut>.5){add('in',tr('静脉血从这里进'),MW([-150,-6,64]),'sel');add('imp',tr('叶轮把血甩向外圈'),MW([0,30,-16]));add('fib',tr('穿过纤维包，变红'),MW([60,40,70]),'sel');add('out',tr('动脉血从角上出去'),MW([100,-130,66]));}
    if(mode==='bedside'){const ph=s.phase;
      if(ph===0){add('con',tr('Cardiohelp 主机 · 约 12 kg'),CW([0,380,0]),'sel');add('dr',tr('引流：右股静脉 25 Fr'),P([-150,90,-60]));add('re',tr('回输：右颈内静脉 21 Fr'),P([780,100,-52]));}
      if(ph===1)add('dr',tr(`暗红的静脉血 · 血氧 {0}`,pct(s.pt.Sd)),P([-150,90,-60]),'sel');
      if(ph===2){add('pump',tr(`离心泵 · {0} rpm`,RUN.rpm.toLocaleString()),MW([0,0,-30]),'sel');add('in',tr('进：静脉血'),MW([-150,-6,64]));}
      if(ph===3){add('fib',tr(`膜肺 1.8 m² · 血氧升到 {0}`,pct(s.pt.Spost)),MW([0,90,90]),'sel');add('gas',tr('扫气：纯氧'),MW([0,165,42]));}
      if(ph===4)add('re',tr('鲜红的血回到颈内静脉'),P([780,100,-52]),'sel');
      if(ph===5)add('scr',tr('流量 · 转速 · 三个压力 · SvO₂'),CW([-30,262,215]),'sel');}
    if(mode==='fiber'){const M=MICRO.pos,F=FIBRES[4],mp=v=>new T.Vector3(M[0]+v[0]*.001,M[1]+v[1]*.001,M[2]+v[2]*.001);
      add('f',tr(`中空纤维 外径 {0} µm`,PUBLIC.fiberOD),mp([-900,F[1]+200,F[2]]),'sel');if(s.blood>.5)add('b',tr('血在纤维外面流（红细胞放大 4 倍）'),mp([700,-700,-900]));
      if(s.gas>.5){add('o',tr('O₂ 从纤维里出来'),mp([300,FIBRES[1][1]+240,FIBRES[1][2]]),'sel');add('c',tr('CO₂ 钻进纤维，被扫气带走'),mp([-400,FIBRES[7][1]-260,FIBRES[7][2]]));}
      if(s.hx>.5)add('h',tr('换热纤维：里面是 37 °C 的温水'),mp([MICRO.pitch/2,1100,MICRO.hxZ]),'sel');}
    if(mode==='circuit'){const pt=s.pt;add('ra',tr('右心房'),P([RA.c[0],RA.c[1]+40,RA.c[2]]));
      if(s.config==='vv'){add('dt',tr('引流管尖'),P([s.drainX,20,-60]),'sel');add('rt',tr('回输管尖'),P([cannulaTip('ret')[0]+30,40,-70]));if(pt.R>.2)add('rc',tr(`再循环 {0}：刚充好氧的血又被抽走`,pct(pt.R)),P([s.drainX,-40,-90]),'sel');}
      else{const w=aortaPoint(pt.u);add('w',tr(`交汇点：{0}`,pt.where),P([w[0],w[1]+50,w[2]+30]),'sel');add('rh',tr(`右手 SpO₂ {0}`,pct(pt.right)),P([300,40,-240]),pt.harlequin?'sel':'');add('lo',tr(`腿 {0}`,pct(pt.lower)),P([-300,60,90]));}}
    if(mode==='cannulation'){const D=CANNULAS.drain.path;
      if(s.probe>.3)add('pr',tr('超声探头'),P([D[0][0]-30,D[0][1]+140,D[0][2]]),'sel');if(s.needle>.3)add('nd',tr('穿刺针'),P(D[0]));if(s.wire>.3&&s.insert<.05)add('wr',tr('导丝伸到右心房'),P([RA.c[0],RA.c[1]+30,RA.c[2]-20]),'sel');
      if(s.dil>.3)add('dl',tr(`扩张器 {0}/3`,s.dilator),P([D[0][0]+30,D[0][1]+30,D[0][2]]),'sel');if(s.insert>.05&&s.insert<1)add('cn',tr('25 Fr 引流管顺着导丝进去'),P([D[0][0],D[0][1]+40,D[0][2]-20]),'sel');
      if(s.insert>=1&&s.p<.7)add('tp',tr('尖端：下腔静脉–右房交界'),P([cannulaTip('drain')[0],60,-70]),'sel');if(s.flow>.5)add('fl',tr(`流量 {0} L/min`,fmt(s.Q,1)),CW([0,380,0]),'sel');}
    if(mode==='compare'){if(s.area>.3){add('lung',tr('人肺气血交换面积 ≈ 70 m²（接近一个羽毛球场）'),W.cmp.anchor('lung'));add('hls',tr('膜肺 1.8 m²'),W.cmp.anchor('hls'),'sel');}
      if(s.phase!==1){add('person',tr('1.75 m 的人'),W.cmp.anchor('person'));if(s.devices>.3)add('cpb',tr('手术室体外循环机（示意）'),W.cmp.anchor('cpb'));add('ch',tr(`Cardiohelp · ${PUBLIC.consoleKg} kg`),W.cmp.anchor('ch'),'sel');}}
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      if(el.textContent!==w.text)el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4&&b.y>=a.y-a.h){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={bedside:tr('主机与模块按官方照片重建 · 病人与床为示意'),console:tr('外形按官方照片 · 机内布局为推测 · 点击部件看说明'),module:tr('外形按官方照片 · 叶片与纤维排布为示意'),fiber:tr('纤维尺寸按数据表 · 红细胞放大 4 倍 · 分子为示意'),circuit:tr('人体半透明 · 血管走行按解剖，比例为示意'),cannulation:tr('步骤按经皮 Seldinger 法 · 器械尺寸为示意'),compare:tr('同一比例 · 体外循环机为示意')};
  const titles={bedside:'',console:tr('主机里没有一滴血。'),module:'',fiber:'',circuit:'',cannulation:'',compare:''};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-title').textContent=titles[key]||MODES[key].phases[0];$('scene-kicker').textContent=MODES[key].en+' / GETINGE CARDIOHELP';$('scene-note').textContent=notes[key];
    $('cut').disabled=!(key==='console'||key==='module');$('cut').checked=cut&&!$('cut').disabled;
    if(key==='console'&&!CONSOLE_KEYS.includes(selected))selected='drive';if(key==='module'&&!MODULE_KEYS.includes(selected))selected='fibers';
    select(selected,false);aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(key==='guard'){switchMode('bedside',.05);select(key);return;}const m=MODULE_KEYS.includes(key)?'module':'console';if(mode!==m)switchMode(m,m==='module'?.7:1);else{setPlaying(false);p=m==='module'?.7:1;draw();}select(key);request();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>{const k=b.dataset.system,m=MODULE_KEYS.includes(k)?'module':k==='guard'?'bedside':'console';if(mode!==m)focus(k);else select(k);});document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('cut').onchange=e=>{cut=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect(),r=new T.Raycaster();r.setFromCamera(new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1),camera);return r;};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!(mode==='console'||mode==='module')||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;
    const keys=mode==='console'?CONSOLE_KEYS:MODULE_KEYS,list=[...W.con.all(),...W.mod.all()].filter(o=>vis(o)&&keys.includes(o.userData.system)),hits=ray(e.clientX,e.clientY).intersectObjects(list,false);if(hits[0])select(hits[0].object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const s=sample(mode,p);return {mode,progress:p,playing,cut,selected,phase:s.phase,camera:camera.position.toArray(),target:controls.target.toArray(),render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,
    labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent),readout:[...document.querySelectorAll('#readout-rows dd')].map(d=>d.textContent),state:$('state-value').textContent};}
  window.ecmo={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,cut:v=>{$('cut').checked=v;$('cut').onchange({target:{checked:v}});},
    bounds:(name)=>{const g=name==='console'?W.con.root:name==='module'?W.mod.root:name==='patient'?W.pat.root:W.scene;g.updateMatrixWorld(true);const b=new T.Box3();g.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&vis(o))b.expandByObject(o);});return {min:b.min.toArray(),max:b.max.toArray()};},
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    moduleWorld:mm=>moduleToWorld(mm),consoleWorld:mm=>consoleToWorld(mm),world:W,labs:{gas:()=>glab?.state(),patient:()=>plab?.state()},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldCut=cut,oldPicked=picked;
      mode='bedside';p=.05;cut=false;picked=false;draw();labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(2.15,1.78,1.15);camera.lookAt(.24,.86,-.36);camera.aspect=3840/1800;camera.fov=30;camera.near=.05;camera.far=40;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;cut=oldCut;picked=oldPicked;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  switchMode('bedside',.05);select('fibers',false);resize();request();
  initStory(reduced);
}
