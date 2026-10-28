import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createWorld,PANEL_SCAN,PANEL_KS} from './world.js';
import {initStory} from './story.js';
import {initContrastLab,initKspaceLab,mmss} from './labs.js';
import {PUBLIC,SYSTEMS,MODES,DEVICES,MAGNET_KEYS,BORE_KEYS,MAGNET,GRAD,HELIUM,MICRO,ISO_Y,GEO,TABLE,CYL,PROJECTILE,KSPACE_N,SEQ_PRESETS,sample,clamp,larmor,polarization,protonsPerMM3,excessPerMM3,
  encodeKHz,rampTime,b1For,homogeneity,unshielded,contour,quenchGasM3,heliumGasRatio,scanTime,fieldAxial,dipole} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const sci=v=>{const e=Math.floor(Math.log10(v));return `${fmt(v/10**e,1)} × 10^${e}`;};
for(const [keys,label] of [[MAGNET_KEYS,tr('磁体')],[BORE_KEYS,tr('孔洞与检查床')]]){const h=document.createElement('div');h.className='sys-group';h.textContent=label;$('systems').append(h);
  for(const k of keys){const s=SYSTEMS[k],b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static figures come from the same pure model as the scene.
const f0=larmor(),roomM3=PUBLIC.roomM2*PUBLIC.roomH/100,gas=quenchGasM3(),T2=SEQ_PRESETS.t2;
$('f-field').innerHTML=`${fmt(PUBLIC.B0,3)} <small>T · ${fmt(f0,1)} MHz</small>`;$('f-bore').innerHTML=`${PUBLIC.bore} / ${PUBLIC.sysLen} <small>cm</small>`;$('f-weight').innerHTML=`${fmt(PUBLIC.sysKg/1000,2)} <small>t</small>`;
$('p-b0').textContent=`${fmt(PUBLIC.B0,3)} T`;$('p-f').textContent=`${fmt(f0,1)} MHz`;$('p-cabin').textContent=`> ${PUBLIC.rfCabinDb} dB`;
$('p-ppm').textContent=tr(`百万分之 {0}`,fmt(polarization()*1e6,1));$('p-n').textContent=sci(protonsPerMM3);$('p-ex').textContent=sci(excessPerMM3());
$('p-g').textContent=`${PUBLIC.gradXQ[0]} mT/m`;$('p-df').textContent=`${Math.round(encodeKHz(.1))} kHz`;$('p-ramp').textContent=tr(`{0} 毫秒`,fmt(rampTime(),3));$('p-db').textContent=`${fmt(PUBLIC.noiseFull,1)} dB(A)`;
$('p-lhe').textContent=`${HELIUM.boil} K`;$('p-fill').textContent=tr(`{0} 升`,HELIUM.fill.toLocaleString());$('p-gas').textContent=tr(`{0} 立方米`,Math.round(gas).toLocaleString());$('p-room').textContent=tr(`{0} 倍`,fmt(gas/roomM3,0));
$('devices').innerHTML=DEVICES.map(d=>tr(`<div class="{0}"><span>{1}</span><strong>{2}</strong><b>{3}<small> T</small></b><p><i>{4}</i>{5}</p><p>{6} · {7}</p><em>{8}</em></div>`,d.id==='vida'?'hero':'',tr(`{0} MHz`,fmt(larmor(d.id==='vida'?PUBLIC.B0:d.B),1)),d.name,d.B,tr(`孔径 {0} cm · 长 {1} cm`,d.bore,d.len),'',tr(`{0} t`,fmt(d.kg/1000,2)),d.he,d.basis)).join('');
const clab=initContrastLab(),klab=initKspaceLab();

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#cut').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  const W=createWorld(renderer),{scene}=W,camera=new T.PerspectiveCamera(30,1,.005,400);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.05;controls.maxDistance=120;
  let picked=false,mode='scan',p=0,playing=false,cut=false,selected='coils',speed=1,raf=0,visible=!document.hidden,inView=true,viewHeight=1,cameraTween=null,dark=false,lastAuto=null,pose=null;const t0=performance.now();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  let tris=0;scene.traverse(o=>{if(o.isMesh&&o.geometry.index)tris+=o.geometry.index.count/3*(o.isInstancedMesh?o.count:1);else if(o.isMesh)tris+=o.geometry.attributes.position.count/3*(o.isInstancedMesh?o.count:1);});
  $('geometry-count').textContent=tr(`{0} 个超导线圈 · {1} 根鸟笼铜条 · {2} 片匀场铁片 · 约 {3} 千个三角面`,W.sc.counts.coils,W.sc.counts.rungs,W.sc.counts.iron,Math.round(tris/1000));
  const labelEls=new Map();let settle=0;
  // continuous motion (precession, RF, sound) keeps rendering while the page is visible; otherwise render on demand
  const live=()=>['scan','coils','spin','kspace','safety'].includes(mode)&&!reduced.matches;
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const d=camera.position.distanceTo(controls.target),h=viewHeight*Math.max(1,1.05/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(1e-3,d/80);camera.far=d*40+40;camera.updateProjectionMatrix();request();}
  function frame(now){raf=0;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);}
    draw(playing||live());
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||live())&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const fit=a=>{if(camera.aspect<.8)a.target.y+=a.h*.1;return a;};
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
  const axisName={x:tr('X（左右）'),y:tr('Y（上下）'),z:tr('Z（头脚）')};
  function draw(updateUI=true){
    const s=W.apply(mode,p,{cut,selected:picked?selected:null,time:reduced.matches&&!playing?0:(performance.now()-t0)/1000}),m=MODES[mode];pose=s;
    if(!updateUI)return;
    const phase=m.phases[s.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit='',note='',rows=null,title='',foot='';
    if(mode==='scan'){label=tr('扫描室噪声');value=fmt(s.noise,1);unit='dB(A)';note=tr(`功耗 {0} kW · k 空间 {1} / {2} 行`,fmt(s.power,1),s.rows,KSPACE_N);
      const ax=s.seq&&s.grad>0?(Math.abs(s.seq.gx)>.1?'x':Math.abs(s.seq.gy)>.1?'y':Math.abs(s.seq.gz)>.1?'z':null):null;
      title=tr('一次扫描 · 实时读数');rows=[[tr('主磁场'),`${fmt(PUBLIC.B0,3)} T`],[tr('射频频率'),`${fmt(f0,2)} MHz`],[tr('检查床位移'),`${fmt(s.slide,2)} m`],[tr('正在工作的梯度'),ax?axisName[ax]:'—'],[tr('k 空间'),tr(`{0} / {1} 行`,s.rows,KSPACE_N)],[tr('功耗'),`${fmt(s.power,1)} kW`]];foot=tr('T2 加权 TSE（示意协议）；功耗与噪声按 Siemens 环境产品声明');}
    if(mode==='magnet'){label=tr('拆解进度');value=Math.round(s.explode*100);unit='%';note=tr('层次为通用设计 · 线圈为本页求解的示意');
      const NI=MAGNET.coils.reduce((a,c)=>a+2*Math.abs(c.NI),0);
      title=tr('磁体 · 读数');rows=[[tr('磁体'),tr(`{0} kg · 长 {1} cm`,PUBLIC.magnetKg.toLocaleString(),PUBLIC.magnetLen)],[tr('线圈'),tr('6 个主线圈 + 2 个屏蔽线圈')],[tr('总安匝'),`${fmt(NI/1e6,2)} MA·t`],[tr('工作电流'),tr(`{0} A（持续电流，示意）`,MAGNET.I)],[tr('50 cm 球内轴向偏差'),tr(`{0} ppm（未匀场）`,fmt(homogeneity(.5),0))],[tr('净磁矩'),`${fmt(Math.abs(dipole()),3)} A·m²`]];foot=tr('磁体重量与长度按 Siemens；线圈按 2.894 T、中心均匀、零磁矩求解');}
    if(mode==='coils'){const G=s.axis?s.G*PUBLIC.gradXQ[0]:0;label=tr('梯度');value=fmt(G,1);unit='mT/m';note=s.axis?tr(`{0} 方向 · 10 cm 内相差 {1} kHz`,axisName[s.axis],Math.round(encodeKHz(.1,G*1e-3))):s.phase===4?tr(`B1 旋转频率 {0} MHz`,fmt(f0,1)):tr('只有主磁场');
      title=tr('三套线圈 · 读数');rows=[[tr('主磁场 B0'),`${fmt(PUBLIC.B0,3)} T`],[tr('梯度（XQ）'),`${PUBLIC.gradXQ[0]} mT/m · ${PUBLIC.gradXQ[1]} T/m/s`],[tr('从 0 到满幅'),tr(`{0} 毫秒`,fmt(rampTime(),3))],[tr('10 cm 频率差'),`${Math.round(encodeKHz(.1))} kHz`],[tr('90° 脉冲（1 ms）'),`B1 ≈ ${fmt(b1For()*1e6,1)} µT`],[tr('梯度线圈'),tr(`{0} kg · 外径 {1} cm`,PUBLIC.gradKg.toLocaleString(),PUBLIC.gradOD)]];foot=tr('箭头长度为放大示意，数值由绕组的毕奥–萨伐尔计算');}
    if(mode==='spin'){label=tr('纵向磁化 Mz');value=fmt(s.mz*s.field,2);unit='M₀';note=s.p>=.42?tr(`脉冲后 {0} ms · 横向 Mxy {1}`,fmt(s.tms,0),fmt(s.mxy,2)):tr('还没有射频脉冲');
      title=tr('白质里的氢核 · 读数');rows=[[tr('进动频率'),`${fmt(f0,2)} MHz`],[tr('多出来的比例'),tr(`百万分之 {0}`,fmt(polarization()*1e6,1))],[tr('脉冲后时间'),`${fmt(s.tms,0)} ms`],['Mz',fmt(s.mz,3)],['Mxy',fmt(s.mxy,3)],[tr('白质 T1 / T2'),'1084 / 69 ms']];foot=tr('Bloch 弛豫；画面里进动放慢约 1.2 亿倍，多出来的氢核放大约 6 万倍');}
    if(mode==='kspace'){label=tr('k 空间');value=`${s.rows}`;unit=`/ ${KSPACE_N}`;note=s.recon>0?tr('二维傅里叶变换'):tr(`每次重复读一行 · TR {0} ms`,T2.TR);
      title=tr('成像 · 读数');rows=[[tr('视野'),'24 cm'],[tr('矩阵'),`${KSPACE_N} × ${KSPACE_N}`],[tr('体素'),`${fmt(240/KSPACE_N,2)} mm`],[tr('协议'),`T2 TSE · TR ${T2.TR} / TE ${T2.TE} ms`],[tr('回波链'),`${T2.etl}`],[tr('256 行用时'),mmss(scanTime({TR:T2.TR,etl:T2.etl,N:256}))]];foot=tr('脑切面与组织参数为示意；k 空间与图像为本页真实 FFT');}
    if(mode==='safety'){const w=CYL.kg*9.81;label=tr('钢瓶处磁场');value=fmt(fieldAxial(s.cylZ),1);unit='mT';note=s.show>0?tr(`吸力 {0} N · {1} 倍重量`,fmt(s.pull,0),fmt(s.pull/w,1)):tr('0.5 mT：起搏器与公众限值');
      const c5=contour(.5),un=unshielded();title=tr('磁场与安全 · 读数');rows=[[tr('0.5 mT 线（径向 / 轴向）'),`${c5.radial} / ${c5.axial} m`],[tr('没有屏蔽线圈时'),`${fmt(un.radial,1)} / ${fmt(un.axial,1)} m`],[tr('钢瓶离中心'),`${fmt(s.cylZ,2)} m`],[tr('吸力'),tr(`{0} N（{1} 倍重量）`,fmt(s.pull,0),fmt(s.pull/w,1))],[tr('速度'),`${fmt(s.cylV,1)} m/s`],[tr('液氦 → 氦气'),tr(`1 升 → {0} 升`,Math.round(heliumGasRatio()))]];foot=tr('等磁场线按 Siemens 规划资料；外罩内的磁场与钢瓶参数为示意');}
    if(mode==='compare'){label=tr('7 T 的频率');value=fmt(larmor(7),0);unit='MHz';note=tr('0.55 T 只有 23 MHz');
      title=tr('同框对比');rows=DEVICES.map(d=>[d.name,`${d.B} T · ${fmt(larmor(d.id==='vida'?PUBLIC.B0:d.B),1)} MHz`]);foot=tr('长度、孔径按 Siemens；其他三台的宽高为示意');}
    $('readout').hidden=!rows;const ui=title+JSON.stringify(rows);if(rows&&ui!==lastUI){lastUI=ui;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit}</small>`;$('state-note').textContent=note;
    if(titles[mode]==='')$('scene-title').textContent=phase;
    applyAuto();request();
  }
  const Y=ISO_Y,V=(...a)=>new T.Vector3(...a);
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],s=pose||sample(mode,p),add=(id,text,pos,kind='')=>want.push({id,text,pos,op:1,kind});
    const top=()=>{W.sc.top.updateMatrixWorld(true);return W.sc.top.matrixWorld;};
    if(mode==='scan'){const ph=s.phase,zf=GEO.cover.len/2;
      if(ph===0){add('sg',tr('Select&GO 触摸屏'),V(.47,Y+.55,zf),'sel');add('bore',tr('70 cm 孔洞'),V(-.2,Y+.42,zf+.05));add('lab',tr('2.894 T，一直开着'),V(-.65,Y+.75,zf));}
      if(ph===1){add('hc',tr('头颈线圈 · 20 通道'),V(0,.32,.16).applyMatrix4(top()),'sel');add('tb',tr(`可移动检查床 · {0} kg`,PUBLIC.tableKg),V(.3,-.1,1.4).applyMatrix4(top()));}
      if(ph===2)add('hz',tr(`头送到磁场中心 · 位移 {0} m`,fmt(s.slide,2)),V(0,.3,.16).applyMatrix4(top()),'sel');
      if(ph===3){add('rf',tr(`射频体线圈 · {0} MHz`,fmt(f0,1)),V(0,Y+.4,-.25),'sel');add('sl',tr('只激发这一层'),V(.2,Y-.22,0));}
      if(ph===4){add('gr',tr(`梯度线圈在敲 · {0} dB(A)`,fmt(s.noise,0)),V(0,Y+.47,.55),'sel');}
      if(ph>=5){const L=v=>W.pan.root.localToWorld(v);add('ks',tr(`k 空间 {0} / {1} 行`,s.rows,KSPACE_N),L(V(-.36,-.42,0)),'sel');if(ph===6)add('im',tr('T2 加权：脑脊液最亮'),L(V(.36,-.42,0)));}}
    if(mode==='magnet'&&s.labels>.02)for(const k of [...MAGNET_KEYS,...BORE_KEYS])want.push({id:k,text:SYSTEMS[k].title,pos:W.sc.anchor(k),op:s.labels,kind:k===selected?'sel':''});
    if(mode==='coils'){const ph=s.phase;
      if(ph===0)add('b0',tr('箭头：每一点的磁场，一样长 = 2.894 T'),V(.25,Y+.08,.33),'sel');
      if(ph>=1&&ph<=3){const a=s.axis,hi=a==='z'?V(0,Y,.42):a==='x'?V(.3,Y,0):V(0,Y+.3,0),lo=a==='z'?V(0,Y,-.42):a==='x'?V(-.3,Y,0):V(0,Y-.3,0);add('hi',tr('+ 强一点'),hi,'sel');add('lo',tr('− 弱一点'),lo);add('ax',tr(`{0} 梯度绕组通电`,axisName[a]),V(-.35,Y+.42,.55));}
      if(ph===4){add('bc',tr('16 根铜条，电流依次错开'),V(.3,Y+.3,.31),'sel');add('b1',tr('B1：以 123.2 MHz 旋转'),V(0,Y-.33,0));}
      if(ph===5)add('sq',tr('X、Y、Z 轮流开关：咚咚声就是它'),V(0,Y+.47,-.2),'sel');}
    if(mode==='spin'){const M=V(...MICRO.pos);
      add('b0',tr('B₀ 2.894 T'),M.clone().add(V(-1.9,1.1,0)));if(s.field>.5&&s.p<.28)add('pr',tr(`进动 {0} MHz（画面慢放）`,fmt(f0,1)),M.clone().add(V(.6,1.25,1.3)),'sel');
      if(s.tip>0&&s.p<.42)add('rf',tr('射频脉冲 B1'),M.clone().add(V(1.2,.1,2.2)),'sel');if(s.p>=.28)add('m',tr('橙色 = 净磁化 M'),M.clone().add(V(.2,.9,0)));
      if(s.p>=.42){add('coil',tr('接收线圈'),M.clone().add(V(2,.7,0)));add('fid',s.p<.6?tr('自由感应衰减（FID）'):s.p<.8?tr('T2：步调散开，信号消失'):tr('T1：Mz 慢慢立回来'),M.clone().add(V(-1.4,1.65,-1.6)),'sel');}}
    if(mode==='kspace'){const L=v=>W.pan.root.localToWorld(v);
      if(s.phase===0)add('ss',tr('Z 梯度 + 射频：只激发这一层'),V(.26,Y+.27,0),'sel');if(s.phase===1)add('pe',tr('Y 梯度：给每行一个不同的相位'),V(0,Y+.33,.1),'sel');if(s.phase===2)add('ro',tr('X 梯度下读出回波 = k 空间一行'),V(.3,Y+.1,.1),'sel');
      if(s.phase>=3){add('kc',tr('中心：明暗'),L(V(-.36,0,.02)),'sel');add('ke',tr('边缘：细节'),L(V(-.36,.28,.02)));}if(s.phase===4)add('ft',tr('二维傅里叶变换 →'),L(V(.36,.4,0)),'sel');}
    if(mode==='safety'){const ph=s.phase;
      if(ph>=1&&ph<=4&&s.shells>.3){for(const [lv,t] of [[40,'40 mT'],[5,'5 mT'],[.5,tr('0.5 mT · 起搏器限值')]]){const c=contour(lv);add('c'+lv,t,V(0,.06,c.axial),lv===.5?'sel':'');}}
      if(ph===2)add('un',tr(`没有屏蔽线圈：0.5 mT 在 {0} m 外`,fmt(unshielded().axial,1)),V(0,.1,unshielded().axial),'sel');
      if(s.show>.3)add('cy',tr(`钢瓶 5 kg · {0} 倍重量`,fmt(s.pull/(CYL.kg*9.81),1)),V(0,1.45,s.cylZ),'sel');
      if(ph===5){add('ch',tr('冷头：把氦气冷凝回液体'),V(0,Y+GEO.vacuum.ro+.14,GEO.turret.z),'sel');add('qp',tr('失超管通到楼外'),V(-.25,Y+GEO.vacuum.ro+1.3,GEO.turret.z-.05));add('he',tr('液氦 4.2 K'),V(0,Y-.7,.2));}}
    if(mode==='compare'){for(const d of DEVICES)add(d.id,`${d.name.replace('MAGNETOM ','')} · ${d.B} T`,W.cmp.anchor(d.id),d.id==='vida'?'sel':'');
      if(s.bars>.5)for(const d of DEVICES)add(d.id+'-f',`${fmt(larmor(d.id==='vida'?PUBLIC.B0:d.B),0)} MHz`,W.cmp.anchor(d.id+'-bar'));if(s.person>.5)add('person',tr('1.75 m 的人'),W.cmp.anchor('person'));}
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      if(el.textContent!==w.text)el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4&&b.y>=a.y-a.h){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={scan:tr('外形按官方产品照重建 · 病人与扫描协议为示意'),magnet:tr('层次为通用设计 · 半径与线圈为推测 · 点击部件看说明'),coils:tr('绕组形状为示意 · 箭头由毕奥–萨伐尔计算并放大'),spin:tr('进动放慢、多出的氢核放大 · 弛豫按 Bloch 方程'),kspace:tr('脑切面为示意 · k 空间与 FFT 为真实计算'),safety:tr('等磁场线按 Siemens 规划资料 · 钢瓶为示意'),compare:tr('同一比例 · 其他三台的宽高为示意')};
  const titles={scan:'',magnet:tr('一层套一层的保温瓶。'),coils:'',spin:'',kspace:'',safety:'',compare:''};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-title').textContent=titles[key]||MODES[key].phases[0];$('scene-kicker').textContent=MODES[key].en+' / MAGNETOM VIDA';$('scene-note').textContent=notes[key];
    $('cut').disabled=key!=='magnet';$('cut').checked=cut&&!$('cut').disabled;
    select(selected,false);aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='magnet')switchMode('magnet',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>{const k=b.dataset.system;if(mode!=='magnet')focus(k);else select(k);});document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('cut').onchange=e=>{cut=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect(),r=new T.Raycaster();r.setFromCamera(new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1),camera);return r;};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(mode!=='magnet'||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;
    const list=W.sc.all().filter(o=>vis(o)),hits=ray(e.clientX,e.clientY).intersectObjects(list,false).filter(h=>!h.object.material.clippingPlanes?.length||h.object.material.clippingPlanes.every(pl=>pl.distanceToPoint(h.point)>=0));if(hits[0])select(hits[0].object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const s=sample(mode,p);return {mode,progress:p,playing,cut,selected,phase:s.phase,camera:camera.position.toArray(),target:controls.target.toArray(),render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,
    labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent),readout:[...document.querySelectorAll('#readout-rows dd')].map(d=>d.textContent),state:$('state-value').textContent};}
  window.mri={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,cut:v=>{$('cut').checked=v;$('cut').onchange({target:{checked:v}});},
    bounds:(name)=>{const g=name?W.sc.groups[name]:W.sc.root;g.updateMatrixWorld(true);const b=new T.Box3();g.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&vis(o))b.expandByObject(o);});return {min:b.min.toArray(),max:b.max.toArray()};},
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    world:W,labs:{contrast:()=>clab?.state(),kspace:()=>klab?.state()},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldCut=cut,oldPicked=picked;
      mode='scan';p=.3;cut=false;picked=false;draw();labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(4.4,2.6,5.1);camera.lookAt(-.45,1.0,.55);camera.aspect=3840/1800;camera.fov=30;camera.near=.05;camera.far=80;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;cut=oldCut;picked=oldPicked;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  switchMode('scan',.04);select('coils',false);resize();request();
  initStory(reduced);
}
