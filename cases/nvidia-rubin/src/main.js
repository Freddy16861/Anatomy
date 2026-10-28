import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createBoard,setCut,CLIP} from './model.js';
import {createFlow} from './flow.js';
import {createRack,createCompare,COMPARE_X} from './site.js';
import {PUBLIC,PKG,Y,BOARD,SYSTEMS,MODES,LAYERS,GENERATIONS,PRECISION,DEFAULT_PARAMS,B300,RACK,sample,clamp,lerp,roofline,thermal,hbmStack,hbmLayers,hbmStacks,ioDies,dies} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const fmtTok=v=>v>=1e4?tr(`{0} 万`, fmt(v/1e4,1)):fmt(v,v<10?1:0);
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}
const MODELS=[8,70,405,1000,2000],BATCH=i=>2**i;

// Static readouts and comparisons come from the same pure model as the 3D scene.
const HS=hbmStack(),RL1=roofline({modelB:1000,prec:'fp4',batch:1}),RL4=roofline({modelB:1000,prec:'fp4',batch:256}),TH=thermal(PUBLIC.powerMaxQ,10);
$('f-trans').innerHTML=tr(`{0} <small>亿</small>`, fmt(PUBLIC.transistors*10,0));
$('f-hbm').innerHTML=`${PUBLIC.hbmGB} <small>GB · ${PUBLIC.bw} TB/s</small>`;$('f-fp4').innerHTML=`${PUBLIC.fp4Sparse} <small>PFLOPS</small>`;
$('p-die').textContent=`${fmt(PKG.die.w*PKG.die.d*100,0)} mm²`;$('p-ms').textContent=`${fmt(HS.readAllMs,1)} ms`;$('p-tok').textContent=`${fmt(RL1.perUser,0)}`;$('p-pin').textContent=`${fmt(HS.pinGbps,1)} Gb/s`;
$('p-bytes').textContent=tr(`{0} 位`, fmt(PRECISION.fp4.bytes*8,1));$('p-1t').textContent=`${fmt(1000*PRECISION.fp4.bytes,0)} GB`;$('p-rack').textContent=`${PUBLIC.rack.nvlink} TB/s`;$('p-rack-hbm').textContent=`${PUBLIC.rack.hbmTB} TB`;$('p-big').textContent=`${fmtTok(RL4.tokens)}`;
$('p-flow').textContent=`${fmt(TH.lpm,1)} L/min`;$('p-rack-kw').textContent=`${fmt(TH.rackGPUkW,0)} kW`;
const bar=(rows,key,unit,d=1)=>{const max=Math.max(...rows.map(g=>g[key]||0));return rows.map(g=>`<div class="bar ${g.key==='rubin'?'hero':''}"><div class="bar-label"><strong>${g.model}</strong><span>${g.year} · ${g.arch} · ${g.hbm} ×${g.stacks}</span></div><div class="bar-track"><i style="width:${(g[key]||0)/max*100}%"></i></div><div class="bar-value">${g[key]==null?'—':fmt(g[key],d)} <small>${unit}</small></div></div>`).join('');};
$('bars').innerHTML=bar(GENERATIONS,'bw','TB/s',2);
$('ph-bars').innerHTML=bar(GENERATIONS.map(g=>({...g,fp:g.fp4})),'fp','PFLOPS',1);

// ---- charts ----
function rooflineChart(lab,b3){
  const w=320,h=132,lx=v=>18+Math.log10(v)/4*(w-30),ly=v=>h-18-Math.log10(Math.max(1,v))/5*(h-34);  // x: 1–10⁴ FLOP/B, y: 1–10⁵ TFLOPS
  const roof=(bw,pf)=>{const pts=[];for(let i=0;i<=40;i++){const x=10**(i/10),y=Math.min(pf*1000,x*bw);pts.push(`${i?'L':'M'}${lx(x).toFixed(1)},${ly(y).toFixed(1)}`);}return pts.join('');};
  const ach=Math.min(lab.pf*1000,lab.intensity*lab.bw);
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">屋顶线 · 算术强度 vs 可达算力（本页模型）</text><path d="{2}" class="net"/><path d="{3}" class="bat"/>
  <line x1="{4}" x2="{5}" y1="16" y2="{6}" class="cursor"/><circle cx="{7}" cy="{8}" r="3.5" class="pt"/>
  {9}{10}
  <text x="24" y="24" class="lg l3">— Rubin {11}</text><text x="24" y="34" class="lg l2">— B300（对比）</text><text x="{12}" y="{13}" class="lg l1">本次 {14} FLOP/B</text></svg>`, w, h, roof(b3.bw,b3.pf), roof(lab.bw,lab.pf), lx(lab.intensity), lx(lab.intensity), h-16, lx(lab.intensity), ly(ach), [1,10,100,1000,10000].map(v=>`<text x="${lx(v)}" y="${h-4}" class="ax">${v>=1000?v/1000+'k':v}</text>`).join(''), [10,1000,100000].map(v=>`<text x="${w-6}" y="${ly(v)+3}" class="ax" text-anchor="end">${v>=1000?v/1000+'P':v+'T'}</text>`).join(''), PRECISION[$('prec-seg').dataset.v||'fp4'].name, lx(lab.intensity)+4, h-24, fmt(lab.intensity,0));
}
function flowChart(power,dT){
  const w=320,h=128,px=p=>18+(p-1000)/1300*(w-36),py=v=>h-18-v/6*(h-36);
  const line=d=>Array.from({length:27},(_,i)=>{const p=1000+i*50;return `${i?'L':'M'}${px(p).toFixed(1)},${py(thermal(p,d).lpm).toFixed(1)}`;}).join('');
  const th=thermal(power,dT);
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">每颗 GPU 所需流量（L/min）vs 功耗</text><path d="{2}" class="net"/><path d="{3}" class="bat"/><path d="{4}" class="net" style="opacity:.5"/>
  <circle cx="{5}" cy="{6}" r="3.5" class="pt"/>{7}{8}
  <text x="{9}" y="26" class="lg l3" text-anchor="end">— 温差 10 K</text><text x="{10}" y="37" class="lg l2" text-anchor="end">— 5 K / 15 K</text></svg>`, w, h, line(5), line(10), line(15), px(power), py(th.lpm), [1000,1500,2000].map(p=>`<text x="${px(p)}" y="${h-4}" class="ax">${p} W</text>`).join(''), [2,4,6].map(v=>`<text x="${w-6}" y="${py(v)+3}" class="ax" text-anchor="end">${v}</text>`).join(''), w-10, w-10);
}
function linkChart(stage){
  const rows=[['HBM4 → GPU',PUBLIC.bw,0],[tr('NVLink 6（双向）'),PUBLIC.nvlink,4],[tr('NVLink-C2C（CPU↔2 GPU）'),PUBLIC.c2c,4],[tr('网络（双向）'),.45,4]],w=320,h=128,max=PUBLIC.bw;
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">每颗 Rubin 的数据通道（TB/s，NVIDIA 规格页）</text>{2}</svg>`, w, h, rows.map(([t,v,s],i)=>`<text x="10" y="${32+i*24}" class="ax left">${t}</text><rect x="150" y="${23+i*24}" width="${Math.max(2,v/max*150)}" height="11" class="${s===stage?'b0':'b1'}"/><text x="${154+Math.max(2,v/max*150)}" y="${32+i*24}" class="ax left">${v}</text>`).join(''));
}
// ---- the section window: drawn from LAYERS and hbmLayers() ----
const COL={plate:'#c47b4a',lid:'#cfd2d4',tim:'#c4c6d4',die:'#8d93a3',ub:'#c9cdd3',ip:'#506070',c4:'#c9cdd3',sub:'#3d5a3c',bga:'#c9cdd3',pcb:'#26302c'};
function drawSection(ctx,w,h,phase){
  ctx.fillStyle='#0b1015';ctx.fillRect(0,0,w,h);ctx.font='10px monospace';ctx.textBaseline='middle';
  if(phase===0){// top view of the package with the cut line
    const s=Math.min((w-40)/PKG.sub.w,(h-30)/PKG.sub.d)*.95,cx=w/2,cy=h/2,R=(x,z,ww,dd,c)=>{ctx.fillStyle=c;ctx.fillRect(cx+(x-ww/2)*s,cy+(z-dd/2)*s,ww*s,dd*s);};
    // rotate: board z → canvas x so the package fits the wide window
    ctx.save();ctx.translate(cx,cy);ctx.rotate(-Math.PI/2);ctx.translate(-cx,-cy);
    R(0,0,PKG.sub.w,PKG.sub.d,'#3d5a3c');R(0,0,PKG.ip.w,PKG.ip.d,'#506070');for(const d of dies())R(d.x,d.z,d.w,d.d,'#8d93a3');for(const d of ioDies())R(d.x,d.z,d.w,d.d,'#95a5ab');for(const hh of hbmStacks())R(hh.x,hh.z,hh.w,hh.d,'#7b7a8c');
    const zc=PKG.die.z-PKG.hbm.dz;ctx.strokeStyle='#ffd166';ctx.setLineDash([5,4]);ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(cx-PKG.sub.w/2*s-6,cy+zc*s);ctx.lineTo(cx+PKG.sub.w/2*s+6,cy+zc*s);ctx.stroke();ctx.restore();
    ctx.fillStyle='#e8eaf6';ctx.fillText(tr('俯视 · 虚线为剖切位置'),10,h-10);return tr('剖切线穿过两个 HBM4 和一颗计算芯片');}
  if(phase===1){// whole stack, true thickness except the cold plate and lid (broken)
    const L=LAYERS,shown=L.map(l=>({...l,draw:l.um>2000?2000:l.um})),tot=shown.reduce((s,l)=>s+Math.max(l.draw,40),0),sc=(h-16)/tot;let y=8;
    for(const l of shown){const hh=Math.max(l.draw,40)*sc;ctx.fillStyle=COL[l.key];ctx.fillRect(14,y,w*.42,hh);if(l.um>2000){ctx.strokeStyle='#0b1015';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(14,y+hh*.55);ctx.lineTo(14+w*.42,y+hh*.45);ctx.stroke();}
      ctx.fillStyle='#e8eaf6';ctx.fillText(`${l.name}`,w*.42+22,y+hh/2-4);ctx.fillStyle='#8a9a96';ctx.fillText(`${fmt(l.um,0)} µm${l.um>2000?tr(' （折断）'):''}`,w*.42+22,y+hh/2+7);y+=hh;}
    return tr('厚度按本页模型；低于 40 µm 的层加粗显示');}
  if(phase===2){// one HBM4 stack: base die, 12 DRAM, bonds, top die, TSVs
    const L=hbmLayers(),tot=L.at(-1).y1,sc=(h-20)/tot,x0=22,ww=w*.46;
    for(const l of L){const y=h-10-l.y1*sc,hh=(l.y1-l.y0)*sc;ctx.fillStyle=l.kind==='base'?'#5b6b7a':l.kind==='dram'?(l.i%2?'#8e8aa0':'#a29ebb'):l.kind==='bond'?'#2b2f36':'#6f6c80';ctx.fillRect(x0,y,ww,Math.max(.6,hh));}
    ctx.fillStyle='#ffd166';for(let i=0;i<9;i++){const x=x0+12+i*(ww-24)/8;ctx.fillRect(x,h-10-L.find(l=>l.kind==='top').y0*sc,1.4,L.find(l=>l.kind==='top').y0*sc);}
    const lab=(t,y)=>{ctx.fillStyle='#e8eaf6';ctx.fillText(t,x0+ww+12,y);};
    lab(tr(`顶层填充硅 {0} µm`, fmt(L.at(-1).um,0)),h-10-(L.at(-1).y0+L.at(-1).y1)/2*sc);lab(tr(`12 层 DRAM · 每层 {0} Gb`, PUBLIC.hbmDieGb),h-10-L[10].y1*sc);lab(tr('硅通孔 TSV（金色）'),h-10-L[16].y1*sc);lab(tr(`逻辑基片 {0} µm`, L[0].um),h-10-L[0].y1*sc/2);
    ctx.fillStyle='#8a9a96';ctx.fillText(tr(`总高 {0} µm ≤ JEDEC 775 µm`, fmt(tot,0)),x0+ww+12,14);return tr(`一个堆栈 {0} GB · 接口 {1} 位 · 每针约 {2} Gb/s`, fmt(HS.gb,0), PUBLIC.hbmBits, fmt(HS.pinGbps,1));}
  // phase 3: die ↔ HBM over an LSI bridge
  const yIp=h*.62,s=w/7;ctx.fillStyle='#506070';ctx.fillRect(10,yIp,w-20,18);ctx.fillStyle='#c8873e';ctx.fillRect(w*.38,yIp+3,w*.24,12);
  ctx.fillStyle='#8d93a3';ctx.fillRect(10,yIp-62,w*.44,56);ctx.fillStyle='#7b7a8c';ctx.fillRect(w*.56,yIp-62,w*.4,56);
  ctx.fillStyle='#c9cdd3';for(let x=16;x<w-14;x+=9){if(x>w*.44&&x<w*.56)continue;ctx.beginPath();ctx.arc(x,yIp-3,3,0,7);ctx.fill();}
  ctx.fillStyle='#3d5a3c';ctx.fillRect(10,yIp+30,w-20,h-yIp-40);ctx.fillStyle='#c9cdd3';for(let x=22;x<w-14;x+=22){ctx.beginPath();ctx.arc(x,yIp+24,5.5,0,7);ctx.fill();}
  ctx.strokeStyle='#ffd166';ctx.lineWidth=1;for(let i=0;i<6;i++){ctx.beginPath();ctx.moveTo(w*.4,yIp+5+i*2);ctx.lineTo(w*.6,yIp+5+i*2);ctx.stroke();}
  const lab=(t,x,y)=>{ctx.fillStyle='#e8eaf6';ctx.fillText(t,x,y);};lab(tr('计算芯片'),16,yIp-48);lab('HBM4',w*.58,yIp-48);lab(tr('微凸点 ~30 µm'),16,yIp-14);lab(tr('LSI 硅桥：上万根短连线'),w*.36,yIp+44-24+30);lab(tr('C4 凸点 → 有机基板'),16,h-12);
  return tr('中介层：只在相邻芯片之间埋一小块硅桥（示意）');
}

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#section,.params button,.params input').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.9;renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();scene.background=new T.Color(0x151a1c);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.9;env.dispose();pmrem.dispose();
  const camera=new T.PerspectiveCamera(32,1,.05,6000);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=1.5;controls.maxDistance=2500;
  scene.add(new T.HemisphereLight(0xeef2f6,0x3a3a40,.8));
  const sun=new T.DirectionalLight(0xfff4e6,2.3);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03;scene.add(sun);scene.add(sun.target);
  const rim=new T.DirectionalLight(0xd8e8ff,.7);rim.position.set(-30,20,-40);scene.add(rim);
  const fill=new T.DirectionalLight(0xffeedd,.6);fill.position.set(10,8,40);scene.add(fill);

  const bd=createBoard();scene.add(bd.root);
  const flow=createFlow(bd.plumbing);scene.add(flow.group);
  const rack=createRack();scene.add(rack.root);
  const cmp=createCompare();scene.add(cmp.root);
  const xsCtx=$('micro-canvas').getContext('2d');
  const tableTop=new T.Mesh(new T.BoxGeometry(80,1.2,60),new T.MeshStandardMaterial({color:0x2a3033,metalness:.2,roughness:.75}));tableTop.position.y=-.9;tableTop.receiveShadow=true;scene.add(tableTop);

  let mode='exterior',p=0,playing=false,section=false,selected='hbm',speed=1,raf=0,last=0,settle=0,visible=!document.hidden,inView=true,viewHeight=30,cameraTween=null,dark=false,lastAuto=null,animTime=0,xsKey='';
  const params={...DEFAULT_PARAMS};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  $('geometry-count').textContent=tr(`{0} 个建模零件 · {1} 个凸点与焊球 · {2} 层 HBM 芯片`, bd.stats.parts.toLocaleString(), bd.stats.bumps.toLocaleString(), bd.stats.hbmLayers);
  const labelEls=new Map();
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const h=viewHeight*Math.max(1,1.25/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*camera.position.distanceTo(controls.target))));camera.updateProjectionMatrix();request();}
  const live=()=>playing||['dataflow','lab','thermal'].includes(mode);
  function frame(now){raf=0;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
    if(!reduced.matches||playing)animTime+=dt*speed;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1){if(mode==='lab'||mode==='thermal'){p=0;resumeClock();}else setPlaying(false);}}
    draw(false);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=cameraTween.h0+(cameraTween.h1-cameraTween.h0)*e;resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||(live()&&!reduced.matches))&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const ZC=BOARD.gpus[0][1]+PKG.die.z-PKG.hbm.dz;   // section plane: through one row of HBM and a compute die
  const cut=()=>section||mode==='section';
  const [GX,GZ]=BOARD.gpus[0];
  function autoFrame(pose){
    const a=Math.max(1.25,camera.aspect||1.6);
    if(mode==='exterior'){const z=pose.zoom;return {target:new T.Vector3(lerp(0,GX,z),lerp(1,.4,z),lerp(-.5,GZ,z)),h:Math.max(lerp(30,12,z),lerp(44,17,z)/a)};}
    if(mode==='explode'){const e=pose.explode.lid;return {target:new T.Vector3(0,lerp(1,5,e),-1),h:Math.max(lerp(30,34,e),lerp(44,50,e)/a)};}
    if(mode==='section')return {target:new T.Vector3(GX,.3,ZC),h:Math.max(lerp(26,4.2,pose.cut),lerp(40,10.5,pose.cut)/a)};
    if(mode==='dataflow')return {target:new T.Vector3(0,.5,-5.5),h:Math.max(22,36/a)};
    if(mode==='lab')return {target:new T.Vector3(GX,.4,GZ),h:Math.max(12,17/a)};
    if(mode==='thermal')return {target:new T.Vector3(0,1.5,-1),h:Math.max(28,44/a)};
    if(pose.show>=.5)return {target:new T.Vector3(25,5,-2),h:Math.max(30,72/a)};
    const z=pose.zoom,y=rack.pickY();return {target:new T.Vector3(0,lerp(RACK.h/2,y,z),lerp(0,62,z)),h:Math.max(lerp(250,70,z),lerp(300,110,z)/a)};
  }
  function applyAuto(force=false){
    if(lastAuto==='manual'&&!force)return;
    const a=autoFrame(sample(mode,p,params)),key=a.target.toArray().map(v=>v.toFixed(2)).join()+a.h.toFixed(2);
    if(!force&&key===lastAuto)return;const prev=lastAuto;lastAuto=key;if(cameraTween)return;
    if(mode==='rack'&&prev&&Math.abs(a.h-viewHeight)>60){aim('iso',reduced.matches);return;}
    const dir=camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(a.target);camera.position.copy(a.target).addScaledVector(dir,a.h*2.2);viewHeight=a.h;resize();
  }
  function dirFor(v){
    const iso=mode==='section'?[.55,.4,1.6]:mode==='rack'?(sample(mode,p).show>=.5?[.12,.62,1.3]:[.5,.22,1.6]):mode==='lab'?[.6,1.3,1.1]:mode==='dataflow'?[.5,1.2,1.2]:[.75,.95,1.25];
    return ({iso,front:[0,.35,1.8],side:[1.8,.35,.05],top:[.01,1.8,.12],back:[-.4,.5,-1.8]})[v];
  }
  function aim(v='iso',immediate=false){
    const a=autoFrame(sample(mode,p,params)),end=a.target.clone().add(new T.Vector3(...dirFor(v)).normalize().multiplyScalar(a.h*2.2));
    lastAuto=a.target.toArray().map(x=>x.toFixed(2)).join()+a.h.toFixed(2);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===v));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));last=0;request();}
  function select(key){selected=key;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});bd.select(['exterior','explode','section'].includes(mode)?key:null);request();}
  let readoutKey='';
  function draw(full=true){
    const pose=sample(mode,p,params),m=MODES[mode];
    // section plane: sweeps in from the front edge in section mode, fixed when the user cuts
    setCut(mode==='section'?lerp(BOARD.d/2+2,ZC,pose.cut):section&&mode!=='rack'?ZC:100);
    const boardOn=mode!=='rack';bd.root.visible=flow.group.visible=tableTop.visible=boardOn;rack.root.visible=mode==='rack'&&pose.show<.5;cmp.root.visible=mode==='rack'&&pose.show>=.5;
    bd.update(pose);rack.update(pose);flow.update({mode,pose,time:animTime});
    // die floorplan glows while data flows; the lab shows tensor-core utilisation
    const glow=mode==='dataflow'?Math.max(pose.flow.lit[2]*.35,pose.flow.lit[3]*(pose.flow.stage===3?.95:.55)):mode==='lab'?.25+.7*pose.lab.util:0;
    for(const o of bd.dieOverlays){o.material.opacity=glow;o.visible=glow>.01;}
    // lighting
    if(mode==='rack'&&pose.show<.5){sun.position.set(220,420,320);sun.target.position.set(0,110,0);Object.assign(sun.shadow.camera,{left:-260,right:260,top:260,bottom:-260,near:10,far:1400});}
    else if(mode==='rack'){sun.position.set(40,80,60);sun.target.position.set(19.5,0,0);Object.assign(sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:1,far:300});}
    else{sun.position.set(28,60,40);sun.target.position.set(0,0,0);Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:200});}
    sun.shadow.camera.updateProjectionMatrix();
    // text
    const phase=m.phases[pose.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit_='',note='',rows=null,title='',foot='',chart=null;
    if(mode==='exterior'){label=tr('整颗 GPU 的芯片数');value=PUBLIC.chips;unit_=tr('颗');note=tr('2 计算 + 2 I/O + 8 HBM4 · NVIDIA 规格页');
      if(pose.phase===2){title=tr('一颗 Rubin GPU');rows=[[tr('晶体管'),tr(`{0} 亿`, fmt(PUBLIC.transistors*10,0))],[tr('计算芯片'),tr(`{0} 颗 · {1} 个 SM`, PUBLIC.computeDies, PUBLIC.sms)],['HBM4',tr(`{0} 堆栈 · {1} GB`, PUBLIC.hbmStacks, PUBLIC.hbmGB)],[tr('显存带宽'),`${PUBLIC.bw} TB/s`],[tr('NVFP4 推理'),tr(`{0} PFLOPS（稀疏）`, PUBLIC.fp4Sparse)],[tr('制程'),tr(`{0}（媒体报道）`, PUBLIC.process)]];foot=tr('除制程外均出自 NVIDIA 规格页与技术博客');}
      else if(pose.phase===0){title=tr('Vera Rubin 超级芯片');rows=[['GPU',tr(`{0} 颗 Rubin`, PUBLIC.superchip.gpus)],['CPU',tr(`1 颗 Vera · {0} 核`, PUBLIC.vera.cores)],['HBM4',`${PUBLIC.superchip.hbmGB} GB`],['LPDDR5X',tr(`最多 {0} TB`, PUBLIC.vera.lpddrTB)],['NVLink-C2C',`${PUBLIC.c2c} TB/s`],[tr('NVFP4 推理'),`${PUBLIC.superchip.fp4Sparse} PFLOPS`]];foot=tr('NVIDIA 规格页；板子尺寸与布局按展示照片估计');}}
    if(mode==='explode'){label=tr('拆解进度');unit_='%';value=Math.round(pose.explode.lid*100);note=tr('9 个系统 · HBM 的 12 层 DRAM 逐层散开');}
    if(mode==='section'){const L=hbmLayers();label=tr('一个 HBM4 堆栈');value=fmt(L.at(-1).y1,0);unit_='µm';note=tr(`1 层基片 + {0} 层 DRAM · JEDEC 上限 {1} µm`, PUBLIC.hbmHigh, PUBLIC.hbmMaxUm);
      title=tr('剖面：从冷板到主板');rows=LAYERS.filter(l=>l.key!=='pcb').slice(0,7).map(l=>[l.name.split(' · ')[0].replace(tr('（RDL + LSI 硅桥）'),''),`${fmt(l.um,0)} µm`]);foot=tr('层的顺序是通用 2.5D 封装结构；厚度为示意（HBM 高度上限出自 JEDEC）');}
    if(mode==='dataflow'){const st=pose.flow.stage,hs=hbmStack();label=[tr('HBM 读带宽'),tr('进入芯片'),tr('SM 数'),tr('NVFP4 推理'),'NVLink 6'][st];
      value=[fmt(PUBLIC.bw,1),fmt(PUBLIC.bw,1),PUBLIC.sms,PUBLIC.fp4Sparse,fmt(PUBLIC.nvlink,1)][st];unit_=['TB/s','TB/s',tr('个'),'PFLOPS','TB/s'][st];note=[tr('8 个堆栈同时读出'),tr('经 LSI 硅桥'),tr('两颗芯片 · 各一半'),tr('稀疏；稠密 35'),tr('双向 · 规格页')][st];
      title=tr(`第 {0} 步 · {1}`, st+1, m.phases[st]);rows=[[tr('读完 288 GB'),`${fmt(hs.readAllMs,1)} ms`],[tr('每个堆栈'),`${fmt(hs.tbs,1)} TB/s · ${fmt(hs.gb,0)} GB`],[tr('每根数据针'),tr(`约 {0} Gb/s`, fmt(hs.pinGbps,1))],[tr('计算芯片'),tr(`{0} 颗 · 共 {1} SM`, PUBLIC.computeDies, PUBLIC.sms)],['NVLink 6',tr(`{0} TB/s（博客：{1}）`, PUBLIC.nvlink, PUBLIC.nvlinkBlog)],[tr('机架内互联'),`${PUBLIC.rack.nvlink} TB/s`]];
      foot=tr('带宽出自 NVIDIA 规格页（技术博客给出最高 22 TB/s）；每针速率由带宽 ÷ 8 ÷ 2048 位推算');chart='links';}
    if(mode==='lab'){const L=pose.lab,B=pose.b300,Pn=PRECISION[params.prec];label=tr('每秒生成');value=fmtTok(L.tokens);unit_=tr('词');note=tr(`{0} 颗 GPU · {1}`, L.gpus, L.bound==='memory'?tr('受显存带宽限制'):tr('受算力限制'));
      title=tr(`{0} 参数 · {1} · 批量 {2}`, params.modelB>=1000?params.modelB/1000+'T':params.modelB+'B', Pn.name, params.batch);rows=[[tr('权重大小'),`${fmt(L.weightGB,0)} GB`],[tr('需要的 GPU'),tr(`{0} 颗`, L.gpus)],[tr('读一遍权重'),`${fmt(L.tMem*1000,2)} ms`],[tr('算一遍'),`${fmt(L.tComp*1000,2)} ms`],[tr('张量核心利用率'),`${fmt(L.util*100,0)}%`],[tr('每位用户'),tr(`{0} 词/秒`, fmt(L.perUser,0))],[tr('同条件 B300'),tr(`{0} 词/秒（{1} 颗）`, fmtTok(B.tokens), B.gpus)]];
      foot=tr('只算权重读取与 2×参数×批量 的乘加；忽略 KV 缓存、通信与调度，是上限估算');chart='roof';}
    if(mode==='thermal'){const th=pose.thermal;label=tr('每颗 GPU 所需流量');value=fmt(th.lpm,2);unit_='L/min';note=tr(`{0} W · 进 {1} °C → 出 {2} °C`, th.power, th.inlet, th.outlet);
      title=tr('液冷能量平衡 Q = ṁ·c·ΔT');rows=[[tr('GPU 功耗'),`${th.power} W`],[tr('进水 / 出水'),`${th.inlet} / ${th.outlet} °C`],[tr('所需流量'),`${fmt(th.lpm,2)} L/min`],[tr('芯片热流密度'),tr(`约 {0} W/cm²`, fmt(th.flux,0))],[tr('72 颗 GPU 发热'),`${fmt(th.rackGPUkW,0)} kW`],[tr('机架 GPU 总流量'),`${fmt(th.rackLpm,0)} L/min`]];
      foot=tr(`45 °C 进水出自 NVIDIA；功耗 {0}–{1} W 为媒体报道；80% 热量落在计算芯片为假设`, PUBLIC.powerMaxQ, PUBLIC.powerMaxP);chart='flow';}
    if(mode==='rack'){const R=PUBLIC.rack;if(pose.show<.5){label=tr('一个机架');value=R.gpus;unit_=tr('颗 GPU');note=tr(`{0} 计算托盘 · {1} 交换托盘 · {2} 颗 Vera`, R.computeTrays, R.switchTrays, R.cpus);
        title='Vera Rubin NVL72';rows=[[tr('NVFP4 推理'),`${fmt(R.fp4Sparse/1000,1)} EFLOPS`],[tr('NVFP4 训练'),`${fmt(R.fp4/1000,2)} EFLOPS`],['HBM4',`${R.hbmTB} TB · ${fmt(R.bw/1000,1)} PB/s`],['NVLink',`${R.nvlink} TB/s`],['LPDDR5X',tr(`最多 {0} TB`, R.lpddrTB)],[tr('托盘装配'),tr(`约 {0} 分钟（Blackwell 约 {1}）`, PUBLIC.tray.assemblyMin, PUBLIC.tray.assemblyBlackwellMin)]];foot=tr('NVIDIA 规格页与技术博客；机架外形与托盘排列沿用 GB200 NVL72，为推测');}
      else{const g=GENERATIONS.at(-1),h=GENERATIONS[0];label=tr('相比 H100 显存带宽');value=fmt(g.bw/h.bw,1);unit_=tr('倍');note=`${h.bw} → ${g.bw} TB/s`;title='';rows=null;foot=tr('FP4 为稠密值（NVIDIA 规格中的稀疏值除以 2）；封装尺寸为示意');}}
    $('readout').hidden=!rows;if(rows){const key=title+rows.join();if(key!==readoutKey){readoutKey=key;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit_}</small>`;$('state-note').textContent=note;
    $('chart').hidden=!chart;
    const ck=chart+JSON.stringify(params)+(pose.flow?.stage??'');if(chart&&$('chart').dataset.kind!==ck){$('chart').dataset.kind=ck;$('chart').innerHTML=chart==='roof'?rooflineChart(pose.lab,pose.b300):chart==='flow'?flowChart(params.power,params.dT):linkChart(pose.flow.stage);}
    $('params').hidden=!['lab','thermal'].includes(mode);for(const id of ['model-seg','prec-seg','batch-wrap'])$(id).hidden=mode!=='lab';for(const id of ['power-wrap','dt-wrap'])$(id).hidden=mode!=='thermal';
    $('micro').hidden=mode!=='section';if(mode==='section'){const k=String(pose.phase);if(k!==xsKey){xsKey=k;$('micro-cap').textContent=drawSection(xsCtx,300,190,pose.phase);}}
    const titles={exterior:[tr('两颗 GPU，一颗 CPU，一块板。'),tr('冷板下面：两块均热盖'),tr('12 颗芯片，坐在同一块中介层上')],explode:[tr('一块超级芯片板'),tr('冷板与顶盖先升起'),tr('HBM 的 12 层 DRAM 一层层散开'),tr('九个系统')],section:m.phases,dataflow:m.phases,lab:[tr('先把权重读一遍'),tr('再做乘加'),tr('生成下一个词')],thermal:m.phases,rack:m.phases};
    $('scene-title').textContent=titles[mode][pose.phase];
    if(full){applyAuto();request();}else applyAuto();
  }
  const W=(x,y,z=0)=>new T.Vector3(x,y,z);
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],pose=sample(mode,p,params),narrow=box.width<700;
    if(mode==='exterior'){if(pose.zoom<.5&&pose.plate<.5)want.push({id:'g0',text:'Rubin GPU ×2',pos:W(GX,3,GZ-3),kind:'sel'},{id:'c',text:tr(`Vera CPU · {0} 核`, PUBLIC.vera.cores),pos:W(...[BOARD.cpu[0],1.8,BOARD.cpu[1]]),kind:''},{id:'s',text:tr('SOCAMM2 内存条 ×8'),pos:W(-8.6,.4,8.3),kind:''},{id:'n',text:tr('NVLink 背板连接器'),pos:W(8.6,1.2,-12.2),kind:''},{id:'q',text:tr('冷却液接头'),pos:W(-17.2,3.6,1.8),kind:''});
      if(pose.zoom>.6){const L=(id,t,x,z,k='')=>want.push({id,text:t,pos:W(GX+x,Y.die[1],GZ+z),kind:k});L('d',tr('计算芯片 ×2'),0,-PKG.die.z,'sel');L('i',tr('I/O 芯片'),0,-PKG.io.z);L('h','HBM4 ×8',-PKG.hbm.x,PKG.die.z+PKG.hbm.dz);if(!narrow){L('ip',tr('CoWoS-L 中介层'),PKG.ip.w/2-.4,PKG.ip.d/2-.2);L('sb',tr('封装基板'),-PKG.sub.w/2+.4,PKG.sub.d/2-.3);}}}
    if(mode==='explode'&&pose.labels>.02)for(const k of Object.keys(SYSTEMS))if(!narrow||['coldplate','hbm','compute','interposer','cpu'].includes(k))want.push({id:k,text:SYSTEMS[k].title,pos:bd.anchor(k),op:pose.labels,kind:k===selected?'sel':''});
    if(mode==='section'&&pose.cut>.9){const z=ZC,L=(id,t,x,y,k='')=>want.push({id,text:t,pos:W(GX+x,y,z),kind:k});L('ld',tr('均热顶盖'),-3.6,Y.lid[1]);L('hb','HBM4',-PKG.hbm.x,Y.die[1]+.05,'sel');L('dc',tr('计算芯片'),0,Y.die[1]+.05,'sel');if(!narrow){L('ip',tr('中介层'),2.9,Y.ip[1]);L('sb',tr('封装基板'),3.9,Y.sub[1]);}}
    if(mode==='dataflow'){const st=pose.flow.stage,lb=[[tr('HBM4 读出'),W(GX-PKG.hbm.x,.9,GZ+PKG.die.z+PKG.hbm.dz)],[tr('LSI 硅桥'),W(GX-PKG.die.w/2,.5,GZ+PKG.die.z)],[tr('芯片间互联'),W(GX,.6,GZ)],[tr('张量核心'),W(GX+.8,.7,GZ+PKG.die.z)],[tr('NVLink 6 → 交换托盘'),W(-8.6,1.6,-14)]];
      lb.forEach(([t,pos],i)=>{if(pose.flow.lit[i]>.4&&(!narrow||i===st))want.push({id:'f'+i,text:t,pos,kind:i===st?'sel':''});});}
    if(mode==='thermal'){const th=pose.thermal;want.push({id:'in',text:tr(`进水 {0} °C`, th.inlet),pos:W(-17.2,3.4,1.3),kind:'sel'},{id:'out',text:tr(`出水 {0} °C`, th.outlet),pos:W(-17.2,4.4,2.3),kind:''},{id:'fx',text:tr(`芯片热流 {0} W/cm²`, fmt(th.flux,0)),pos:W(8.6,2.8,-4.2),kind:''});}
    if(mode==='rack')(pose.show>=.5?cmp.anchors():rack.anchors(pose)).forEach((a,i)=>{if(!narrow||i<2)want.push({id:'r'+i+(pose.show>=.5?'c':pose.zoom>=.5?'z':''),text:a.text,pos:a.pos,kind:a.kind});});
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      if(el.textContent!==w.text)el.textContent=w.text;el.dataset.kind=w.kind;el.style.opacity=on?(w.op??1):0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={exterior:tr('板子布局按展示照片 · 尺寸为估算'),explode:tr('分离距离为示意 · 点击部件查看说明'),section:tr('层序为通用 2.5D 封装 · 厚度示意'),dataflow:tr('带宽有依据 · 粒子路径为示意'),lab:tr('上限估算 · 本页屋顶线模型'),thermal:tr('45 °C 进水有依据 · 功耗为报道值 · 流道示意'),rack:tr('规格有依据 · 机架排布沿用 GB200，为推测')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-kicker').textContent=MODES[key].en+' / RUBIN VR200';document.querySelector('.stage-wrap').dataset.mode=key;$('scene-note').textContent=notes[key];
    $('section').disabled=key==='section'||key==='rack';$('section').checked=key==='section'?true:section;
    select(selected);draw();aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){if(mode!=='explode')switchMode('explode',1);else{setPlaying(false);p=1;draw();}select(key);request();}
  function setParams(next){Object.assign(params,next);
    document.querySelectorAll('[data-model]').forEach(b=>{const on=+b.dataset.model===params.modelB;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
    document.querySelectorAll('[data-prec]').forEach(b=>{const on=b.dataset.prec===params.prec;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});$('prec-seg').dataset.v=params.prec;
    $('batch').value=Math.round(Math.log2(params.batch));$('batch-value').textContent=params.batch;$('power').value=params.power;$('power-value').textContent=params.power;$('dt').value=params.dT;$('dt-value').textContent=params.dT;draw();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>select(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>setParams({modelB:+b.dataset.model}));document.querySelectorAll('[data-prec]').forEach(b=>b.onclick=()=>setParams({prec:b.dataset.prec}));
  $('batch').oninput=e=>setParams({batch:BATCH(+e.target.value)});$('power').oninput=e=>setParams({power:+e.target.value});$('dt').oninput=e=>setParams({dT:+e.target.value});
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('section').onchange=e=>{section=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=new T.Raycaster(),ndc=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect();return new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1);};
  // with the section open, hits on the removed front are ignored
  const keep=h=>h.point.z<=CLIP.constant+.001;
  const hits=(cx,cy)=>{ray.setFromCamera(ndc(cx,cy),camera);return ray.intersectObjects(bd.pickable.filter(vis),false).filter(keep);};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(mode==='rack'||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;const hit=hits(e.clientX,e.clientY)[0];if(hit?.object.userData.system)select(hit.object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const pose=sample(mode,p,params);return {mode,progress:p,playing,section:cut(),cutZ:CLIP.constant,selected,params:{...params},pose,camera:camera.position.toArray(),target:controls.target.toArray(),stats:{...bd.stats,flow:flow.counts,rack:rack.stats},render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,
    visible:{board:bd.root.visible,rack:rack.root.visible,compare:cmp.root.visible,coldplate:bd.systems.coldplate.visible,lid:bd.systems.lid.visible},labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent)};}
  window.nvidiaRubin={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,params:setParams,section:v=>{$('section').checked=v;$('section').onchange({target:{checked:v}});},
    bounds:()=>{bd.root.updateMatrixWorld(true);const b=new T.Box3();bd.systems.board.traverse(o=>{if(o.isMesh&&vis(o))b.union(new T.Box3().setFromObject(o,true));});return {min:b.min.toArray(),max:b.max.toArray()};},
    pick:(cx,cy)=>hits(cx,cy).slice(0,3).map(h=>({system:h.object.userData.system,point:h.point.toArray().map(v=>+v.toFixed(2))})),
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p;
      mode='exterior';p=.6;draw();bd.select(null);labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(-2,19,20);camera.lookAt(-1.5,.2,-2.5);camera.aspect=3840/1800;camera.fov=36;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;select(selected);renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  setParams({});switchMode('exterior',.05);select('hbm');resize();request();
}
