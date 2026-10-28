import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createWorld,IMPLANT_SCALE} from './world.js';
import {initStory} from './story.js';
import {PUBLIC,SYSTEMS,MODES,DEVICES,DECODE,DATA,N1,THREAD,SITES,compression,asicCount,asicPowerMW,session,sample,clamp,implantSite,microClearance,vesselClearance,INSERT} from './data.js';
import {K} from './micro.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const mmss=s=>tr(`{0} 分 {1} 秒`, Math.floor(s/60), String(Math.round(s%60)).padStart(2,'0'));
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static figures come from the same pure model as the scene.
const base=session({T:DECODE.session});
$('f-elec').innerHTML=tr(`{0} <small>个</small>`, PUBLIC.electrodes.toLocaleString());$('f-size').innerHTML=`${PUBLIC.implantD} × ${PUBLIC.implantH} <small>mm</small>`;$('f-people').innerHTML=tr(`{0} <small>人</small>`, PUBLIC.participants);
$('p-raw').textContent=`${fmt(DATA.raw,0)} Mbit/s`;$('p-spk').textContent=`${fmt(DATA.spikesMbps,2)} Mbit/s`;$('p-x').textContent=fmt(compression(),0);
$('p-old').textContent=mmss(PUBLIC.threads*PUBLIC.robotOldS);$('p-new').textContent=mmss(PUBLIC.threads*PUBLIC.robotNewS);
$('p-bits').textContent=`${fmt(base.bits,2)}`;$('p-bps').textContent=`${fmt(base.bps,1)} BPS`;
$('devices').innerHTML=DEVICES.map(d=>tr(`<div class="{0}"><span>{1}</span><strong>{2}</strong><b>{3}<small> 个电极</small></b><p><i>{4}</i>{5}</p><p>{6} · {7}</p><em>{8}</em></div>`, d.id==='n1'?'hero':'', d.maker, d.name, d.electrodes.toLocaleString(), d.where, d.route, d.wireless, d.first, d.basis)).join('');

// ---------- decoder lab (2D, outside WebGL so it works everywhere) ----------
function drawGrid(ctx,S,i,{size,trail=40,raster=null}){const g=DECODE.grid,c=size/g,f=S.frames[Math.min(i,S.frames.length-1)];
  ctx.fillStyle='#10171a';ctx.fillRect(0,0,size,size);ctx.strokeStyle='#ffffff10';ctx.lineWidth=1;for(let k=0;k<=g;k+=5){ctx.beginPath();ctx.moveTo(k*c,0);ctx.lineTo(k*c,size);ctx.moveTo(0,k*c);ctx.lineTo(size,k*c);ctx.stroke();}
  for(const s of S.sel){if(s.t>f.t)break;if(f.t-s.t<.6){ctx.fillStyle=s.ok?'#4fbf8a66':'#e0604a88';ctx.fillRect(s.cell[0]*c,(g-1-s.cell[1])*c,c,c);}}
  ctx.fillStyle='#f0b45a';ctx.fillRect(f.tgt[0]*c,(g-1-f.tgt[1])*c,c,c);
  ctx.strokeStyle='#8fd3ff88';ctx.lineWidth=1.5;ctx.beginPath();for(let k=Math.max(0,i-trail);k<=i;k++){const q=S.frames[k].cur;k===Math.max(0,i-trail)?ctx.moveTo(q[0]*size,(1-q[1])*size):ctx.lineTo(q[0]*size,(1-q[1])*size);}ctx.stroke();
  ctx.fillStyle='#e9f6ff';ctx.beginPath();ctx.arc(f.cur[0]*size,(1-f.cur[1])*size,Math.max(3,size/90),0,7);ctx.fill();
  if(raster){const r=raster,W=r.canvas.width,H=r.canvas.height,n=48,cols=120;r.fillStyle='#10171a';r.fillRect(0,0,W,H);r.fillStyle='#ffd27a';
    for(let k=0;k<cols;k++){const fr=S.frames[i-cols+1+k];if(!fr)continue;for(let u=0;u<n;u++)if(fr.spikes[u])r.fillRect(k/cols*W,u/n*H,Math.max(1,W/cols*.7),Math.max(1,H/n*.8));}}}
const dc=$('d-canvas'),dctx=dc.getContext('2d');let dS=base,dI=0,dRaf=0,dOn=false;
function runDecoder(){const ret=Number($('d-ret').value)/100,el=Number($('d-elec').value);$('d-ret-v').textContent=`${Math.round(ret*100)}%`;
  dS=session({electrodes:el,retract:ret,T:DECODE.session});$('d-n').textContent=dS.N.toLocaleString();$('d-hit').textContent=tr(`{0} 格`, dS.correct);$('d-miss').textContent=tr(`{0} 次`, dS.wrong);$('d-bps').textContent=fmt(dS.bps,1);dI=0;if(!dRaf)dRaf=requestAnimationFrame(dTick);}
function dTick(){dRaf=0;drawGrid(dctx,dS,dI,{size:dc.width,trail:60});if(!dOn)return;if(!matchMedia('(prefers-reduced-motion: reduce)').matches){dI=(dI+1)%dS.frames.length;}dRaf=requestAnimationFrame(dTick);}
$('d-ret').oninput=runDecoder;$('d-elec').onchange=runDecoder;document.querySelectorAll('[data-ret]').forEach(b=>b.onclick=()=>{$('d-ret').value=b.dataset.ret;runDecoder();});
new IntersectionObserver(([e])=>{dOn=e.isIntersecting;if(dOn&&!dRaf)dRaf=requestAnimationFrame(dTick);}).observe(dc);runDecoder();

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#cut').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  const W=createWorld(renderer),{scene}=W,camera=new T.PerspectiveCamera(30,1,.001,60);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.005;controls.maxDistance=12;
  let picked=false,mode='exterior',p=0,playing=false,cut=false,selected='cap',speed=1,raf=0,visible=!document.hidden,inView=true,viewHeight=.36,cameraTween=null,dark=false,lastAuto=null,pose=null,t0=performance.now();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  let tris=0;scene.traverse(o=>{if(o.isMesh&&o.geometry.index)tris+=o.geometry.index.count/3;});
  $('geometry-count').textContent=tr(`{0} 个电极 · {1} 根电极线 · {2} 个插入点避开血管 · 约 {3} 千个三角面`, PUBLIC.electrodes.toLocaleString(), PUBLIC.threads, SITES.length, Math.round(tris/1000));
  const labelEls=new Map();let settle=0;
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const d=camera.position.distanceTo(controls.target),h=viewHeight*Math.max(1,1.05/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(1e-4,d/80);camera.far=d*40+5;camera.updateProjectionMatrix();request();}
  const loops=()=>mode==='exterior'&&sample('exterior',p).charger>.3;
  function frame(now){raf=0;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);draw();}
    else if(loops()&&!reduced.matches)draw(false);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||(loops()&&!reduced.matches))&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  // Portrait screens: aim a little higher so the subject sits below the readout overlay.
  const fit=a=>{if(camera.aspect<.8)a.target.y+=a.h*.12;return a;};
  function applyAuto(force=false){
    const a=fit(W.frame(mode,sample(mode,p))),key=a.target.toArray().map(v=>v.toFixed(4)).join()+a.h.toFixed(4);
    if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const dir=camera.position.clone().sub(controls.target);
    controls.target.copy(a.target);camera.position.copy(a.target).add(dir.setLength(dir.length()*(a.h/viewHeight)));viewHeight=a.h;resize();
  }
  function aim(view='iso',immediate=false){
    const a=fit(W.frame(mode,sample(mode,p))),end=a.target.clone().add(new T.Vector3(...W.dirFor(mode,view)).normalize().multiplyScalar(a.h*2.25));
    lastAuto=a.target.toArray().map(v=>v.toFixed(4)).join()+a.h.toFixed(4);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));request();}
  function select(key,user=true){selected=key;if(user)picked=true;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});draw();}
  const gctx=$('grid-canvas').getContext('2d'),rctx=$('raster').getContext('2d');
  function draw(updateUI=true){
    const s=W.apply(mode,p,{cut:cut&&mode==='explode',selected:mode==='explode'&&picked?selected:null,time:(performance.now()-t0)/1000}),m=MODES[mode];pose=s;
    if(!updateUI){return;}
    const phase=m.phases[s.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit='',note='',rows=null,title='',foot='';
    if(mode==='exterior'){const st=implantSite();label=tr('植入体底面到皮层');value=fmt(st.gap*1000,1);unit='mm';note=tr('本页头部模型中的间隙（示意）；缩小间隙是防回缩措施之一');
      title=tr('植入位置 · 公开参数');rows=[[tr('直径 × 厚度'),`${PUBLIC.implantD} × ${PUBLIC.implantH} mm`],[tr('电极 / 电极线'),tr(`{0} / {1} 根`, PUBLIC.electrodes.toLocaleString(), PUBLIC.threads)],[tr('每根线电极'),tr(`{0} 个`, THREAD.perThread)],[tr('插入深度（示意）'),`${THREAD.depth} mm`],[tr('靶区'),tr('中央前回 · 手部区')]];foot=tr('位置按官方靶区图示意 · 头部为假人模型');}
    if(mode==='explode'){label=tr('拆解进度');value=Math.round(s.explode*100);unit='%';note=tr('放大 10 倍 · 层间距离为示意');
      title=tr('N1 六层 · 读数');rows=[[tr('电极'),`${PUBLIC.threads} × ${THREAD.perThread} = ${PUBLIC.electrodes.toLocaleString()}`],[tr('放大芯片（推算）'),tr(`{0} 片 × {1} 路`, asicCount(), PUBLIC.ampsPerAsic)],[tr('芯片功耗（推算）'),tr(`约 {0} mW`, asicPowerMW())],[tr('采样'),tr(`{0} kHz · {1} 位`, fmt(PUBLIC.adcHz/1000,1), PUBLIC.adcBits)]];foot=tr('芯片参数按 2019 年白皮书；N1 实际芯片数未公布');}
    if(mode==='surgery'){const cur=s.current>=0?SITES[s.current]:null;label=tr('已插入电极线');value=s.inserted;unit=`/ ${PUBLIC.threads}`;note=tr(`对应 {0} 个电极`, (s.inserted*THREAD.perThread).toLocaleString());
      title=tr('R1 插线 · 实时读数');rows=[[tr('已插入'),tr(`{0} / {1} 根`, s.inserted, PUBLIC.threads)],[tr('电极'),tr(`{0} 个`, (s.inserted*THREAD.perThread).toLocaleString())],[tr('早期 17 s/根'),mmss(s.time.old)],[tr('新一代 1.5 s/根'),mmss(s.time.next)],[tr('当前点离血管'),cur?`${fmt(vesselClearance(cur),2)} mm`:'—']];foot=tr('插线过程已加速 · 插入点排布与血管为示意');}
    if(mode==='insert'){label=tr('电极线深度');value=fmt(s.depth,2);unit='mm';note=tr(`目标 {0} mm（示意）；首位参与者 3–5 mm`, THREAD.depth);
      title=tr('针与线 · 实时读数');rows=[[tr('针尖直径'),`${PUBLIC.needleTip} µm`],[tr('电极线厚度'),`${PUBLIC.threadThick[0]}–${PUBLIC.threadThick[1]} µm`],[tr('电极线深度'),`${fmt(s.depth,2)} mm`],[tr('针是否钩住'),s.hooked?tr('是'):tr('已松开')],[tr('离最近血管'),`${fmt(s.clearance,2)} mm`]];foot=tr('真实比例 · 约放大 100 倍 · 神经元放大 2 倍显示');}
    if(mode==='record'){const f=s.frame,sp=Math.hypot(...f.vd);label=tr('点中目标');value=s.hits;unit=tr('格');note=tr(`误选 {0} 次 · 本局 60 秒约 {1} BPS`, s.miss, fmt(base.bps,1));
      title=tr('解码 · 实时读数');rows=[[tr('有效神经元'),`${s.N}`],[tr('本帧尖峰（48 个显示）'),tr(`{0} 个`, f.spikes.reduce((a,b)=>a+b,0))],[tr('解码速度'),tr(`{0} 屏/秒`, fmt(sp,2))],[tr('点中 / 误选'),`${s.hits} / ${s.miss}`],[tr('本局 BPS（60 s）'),fmt(base.bps,1)]];foot=tr('余弦调谐 + 最优线性估计（示意）· 不是 Neuralink 的解码器');}
    if(mode==='compare'){label=tr('同框对比');value=DEVICES.length;unit=tr('种');note=tr('放大 4 倍 · 剖面只画了后半边组织');
      title=tr('电极数 · 位置');rows=DEVICES.map(d=>[d.name,`${d.electrodes.toLocaleString()} · ${d.where}`]);foot=tr('Stentrode、Layer 7、Connexus 外形尺寸为示意');}
    $('readout').hidden=!rows;if(rows){$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit}</small>`;$('state-note').textContent=note;
    $('grid-panel').hidden=mode!=='record';if(mode==='record'){drawGrid(gctx,base,s.i,{size:300,raster:rctx});$('grid-score').textContent=tr(`{0} 中 · {1} 误`, s.hits, s.miss);}
    if(mode==='exterior')$('scene-title').textContent=[tr('一枚硬币，嵌在颅骨里。'),tr('头皮之下：硬币大小的植入体'),tr('颅骨圆孔里，和颅骨齐平'),tr('64 根线伸进控制手的皮层'),tr('隔着头皮充电，用蓝牙说话')][s.phase];
    if(mode==='surgery')$('scene-title').textContent=[tr('R1 就位，先“看”清皮层'),tr('取下一小块颅骨，打开硬膜'),tr(`插线中：{0} / {1}`, s.inserted, PUBLIC.threads),tr('植入体装进圆孔'),tr('缝合头皮，外面看不出来')][s.phase];
    if(mode==='insert')$('scene-title').textContent=[tr('针钩住线头的小环'),tr('带着线，绕开血管'),tr('刺进去，到目标深度'),tr('针抽出，线留下'),tr('比头发细三倍')][s.phase];
    if(mode==='record')$('scene-title').textContent=[tr('想动手，神经元就放电'),tr('电极记下尖峰，芯片压缩'),tr('蓝牙发出，解码成速度'),tr('光标一格格点中目标')][s.phase];
    applyAuto();request();
  }
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],s=pose||sample(mode,p),wp=(v)=>v;
    if(mode==='explode'&&s.labels>.02)for(const k of Object.keys(SYSTEMS))want.push({id:k,text:SYSTEMS[k].title,pos:W.n1.anchor(k),op:s.labels,kind:k===selected?'sel':''});
    if(mode==='exterior'){const st=W.head.site,top=new T.Vector3(...st.top);want.push({id:'imp',text:tr('N1 植入体 · 23 mm'),pos:top.clone().add(new T.Vector3(...st.n).multiplyScalar(.004)),op:1-s.skin*.4,kind:'sel'});
      if(s.threads>.3)want.push({id:'m1',text:tr('运动皮层 · 手部区'),pos:new T.Vector3(...st.cortex).add(new T.Vector3(...st.t2).multiplyScalar(-.012)),op:s.threads,kind:''});
      if(s.charger>.4)want.push({id:'chg',text:tr('N1 充电器（感应）'),pos:top.clone().add(new T.Vector3(...st.n).multiplyScalar(.02)).add(new T.Vector3(...st.t1).multiplyScalar(.02)),op:s.charger,kind:''});
      if(s.data>.4)want.push({id:'ble',text:tr('蓝牙 → 手机 / 电脑'),pos:top.clone().add(new T.Vector3(...st.n).multiplyScalar(.06)).add(new T.Vector3(...st.t2).multiplyScalar(.04)),op:s.data,kind:''});}
    if(mode==='surgery'){const site=W.site;if(s.p<.2||s.p>.9)want.push({id:'r1',text:tr('R1 手术机器人'),pos:W.or.r1.head.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.16,0)),op:1,kind:'sel'});
      if(s.p>.17&&s.p<.9){if(s.current>=0)want.push({id:'needle',text:tr('针（加粗显示）'),pos:site.clone().add(new T.Vector3(0,.018,0)),op:1,kind:'sel'});
        if(s.seat<.5)want.push({id:'imp',text:tr('N1（插线时放在一旁）'),pos:W.or.head.n1.root.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.012,0)),op:1,kind:''});
        if(s.dura>.5&&s.seat<.5)want.push({id:'ves',text:tr('表面血管：插入点全部避开'),pos:site.clone().add(new T.Vector3(.004,-.004,.012)),op:1,kind:''});}}
    if(mode==='insert'){const k=K,tip=new T.Vector3(...s.tip).multiplyScalar(k);
      if(s.compare<.5){want.push({id:'needle',text:tr('钨铼针 · 24 µm'),pos:tip.clone().add(new T.Vector3(0,.12,0)),op:1,kind:'sel'});want.push({id:'thr',text:tr('电极线 · 16 个电极'),pos:new T.Vector3(...s.threadTip).multiplyScalar(k).add(new T.Vector3(.01,s.thread==='left'?.15:.01,0)),op:1,kind:''});
        W.micro.anchors.layers.slice(0,6).forEach(l=>want.push({...l,op:.85,kind:''}));}
      else{const h=new T.Vector3(...INSERT.hair).multiplyScalar(k);want.push({id:'hair',text:tr('头发 ≈ 75 µm'),pos:h.clone().add(new T.Vector3(-.02,.004,0)),op:s.compare,kind:''});want.push({id:'nd',text:tr('针 24 µm · 线 5 µm 厚'),pos:new T.Vector3(INSERT.site[0]*k,.012,INSERT.site[2]*k),op:s.compare,kind:'sel'});want.push({id:'rbc',text:tr('红细胞 ≈ 8 µm'),pos:new T.Vector3((INSERT.site[0]-.058)*k,.002,(INSERT.site[2]+.015)*k),op:s.compare,kind:''});}}
    if(mode==='record'){want.push({id:'el',text:tr('电极 · 每根 16 个'),pos:new T.Vector3(.55*K,-2.6*K,-.15*K),op:1,kind:'sel'});want.push({id:'neu',text:tr('神经元放电（亮）'),pos:new T.Vector3(-1.05*K,-1.2*K,.35*K),op:1,kind:''});
      if(s.chips>.3)want.push({id:'up',text:tr('尖峰 → 植入体芯片'),pos:new T.Vector3(-.2*K,1.6*K,0),op:s.chips,kind:''});}
    if(mode==='compare')DEVICES.forEach(d=>want.push({id:d.id,text:`${d.name} · ${d.electrodes.toLocaleString()}`,pos:W.cmp.anchor(d.id),op:1,kind:d.id==='n1'?'sel':''}));
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?w.op:0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4&&b.y>=a.y-a.h){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={exterior:tr('假人头部为示意 · 植入体与电极线按公开尺寸'),explode:tr('放大 10 倍 · 层次按官方爆炸图 · 点击部件看说明'),surgery:tr('R1 外形按实拍与官方渲染 · 关节布置与行程为示意'),insert:tr('真实比例约放大 100 倍 · 电极间距为示意'),record:tr('Webgrid 面板由同一个解码模型实时算出'),compare:tr('同一比例尺放大 4 倍 · 三种竞品的外形尺寸为示意')};
  const titles={exterior:tr('一枚硬币，嵌在颅骨里。'),explode:tr('拆开看：六层，各管一件事。'),surgery:'',insert:'',record:'',compare:tr('从血管里，到皮层里。')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-title').textContent=titles[key];$('scene-kicker').textContent=MODES[key].en+' / NEURALINK';$('scene-note').textContent=notes[key];
    $('cut').disabled=key!=='explode';$('cut').checked=cut&&key==='explode';
    select(selected,false);aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='explode')switchMode('explode',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>{if(mode!=='explode')focus(b.dataset.system);else select(b.dataset.system);});document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('cut').onchange=e=>{cut=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect(),r=new T.Raycaster();r.setFromCamera(new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1),camera);return r;};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(mode!=='explode'||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;
    const hits=ray(e.clientX,e.clientY).intersectObjects(W.n1.pickable.filter(vis),false).filter(h=>h.object.userData.system);if(hits[0])select(hits[0].object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const s=sample(mode,p);return {mode,progress:p,playing,cut,selected,phase:s.phase,camera:camera.position.toArray(),target:controls.target.toArray(),render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent),readout:[...document.querySelectorAll('#readout-rows dd')].map(d=>d.textContent)};}
  const groupFor=m=>({exterior:W.head.root,explode:W.n1.root,surgery:W.or.root,insert:W.micro.root,record:W.micro.root,compare:W.cmp.root})[m];
  window.neuralink={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),look:(pos,target,h)=>{cameraTween=null;camera.position.set(...pos);controls.target.set(...target);viewHeight=h;lastAuto=null;resize();request();},select,focus,cut:v=>{$('cut').checked=v;$('cut').onchange({target:{checked:v}});},
    bounds:(name)=>{const g=name==='implant'?W.head.n1.root:groupFor(mode);g.updateMatrixWorld(true);const b=new T.Box3();g.traverse(o=>{if(o.isMesh&&vis(o))b.expandByObject(o);});return {min:b.min.toArray(),max:b.max.toArray()};},
    pick:(cx,cy)=>ray(cx,cy).intersectObjects(scene.children,true).filter(h=>vis(h.object)).slice(0,3).map(h=>({system:h.object.userData.system,point:h.point.toArray().map(v=>+v.toFixed(4))})),
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    implantScale:IMPLANT_SCALE,decoder:()=>({N:dS.N,bps:dS.bps,correct:dS.correct,wrong:dS.wrong}),
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p,oldCut=cut,oldSel=selected;
      mode='explode';p=.92;cut=false;selected=null;draw();labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(.92,.44,1.02);camera.lookAt(.16,.125,0);camera.aspect=3840/1800;camera.fov=30;camera.near=.01;camera.far=20;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;cut=oldCut;selected=oldSel;renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  switchMode('exterior',.62);select('cap',false);resize();request();
  initStory(reduced);
}
