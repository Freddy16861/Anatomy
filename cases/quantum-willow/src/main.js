import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createFridge,setCut,CUT,tempColor} from './model.js';
import {createFlow,tempAtY} from './flow.js';
import {createCompare} from './site.js';
import {PUBLIC,STAGES,CANS,SYSTEMS,MODES,DEFAULT_PARAMS,MACHINES,CHIP_LAYOUT,COOL,DEFAULT_FLOW,RABI_WINDOW,STRETCH,
  sample,clamp,smooth,lerp,nth,noiseChain,readoutChain,coolPower,baseTemp,cooldown,rabi,f01,logicalError,lambdaAt,distanceFor,physQubits,patch,lineCounts,surfaceCode} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const fmtT=K=>K>=10?`${fmt(K,0)} K`:K>=1?`${fmt(K,1)} K`:`${fmt(K*1000,K<.1?1:0)} mK`;
const SUP={'-':'⁻','0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'};
const fmtN=n=>{if(n>=100)return fmt(n,0);if(n>=1)return fmt(n,1);if(n>=.01)return fmt(n,3);const [m,e]=n.toExponential(1).split('e');return `${m} × 10${[...String(+e)].map(c=>SUP[c]).join('')}`;};
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}
const TARGET_Q=CHIP_LAYOUT.at(6,0).i;   // the centre data qubit, used by the qubit lab and the signal chain

// Static readouts and comparisons come from the same pure model as the 3D scene.
const CH=noiseChain(6),RO=readoutChain(),RO0=readoutChain(4.6,false),D6=distanceFor(1e-6),LC=lineCounts();
$('f-qubits').innerHTML=tr(`{0} <small>个</small>`, PUBLIC.qubits);$('f-t1').innerHTML=`${PUBLIC.t1.qec}–${PUBLIC.t1.rcs} <small>µs</small>`;$('f-lambda').innerHTML=tr(`{0} <small>倍</small>`, PUBLIC.lambda);
$('p-hf').textContent=`${fmt(CH.qubitK*1000,0)} mK`;$('p-n300').textContent=fmt(CH.steps[0].n,0);$('p-nchip').textContent=fmt(CH.n,4);$('p-teff').textContent=`${fmt(CH.tEff*1000,0)} mK`;
$('p-pi').textContent=`${fmt(rabi().piNs,0)} ns`;$('p-gates').textContent=fmt(PUBLIC.t1.qec*1000/PUBLIC.sycamore.gate1Ns,0);$('p-cycles').textContent=fmt(PUBLIC.t1.qec/PUBLIC.cycleUs,0);
$('p-eps').textContent=`${PUBLIC.eps7}%`;$('p-d').textContent=D6;$('p-phys').textContent=physQubits(D6).toLocaleString();$('p-lines').textContent=LC.total;
$('p-echo').textContent=tr(`{0} 倍`, PUBLIC.echoesSpeedup.toLocaleString());
const logBar=(rows,unit)=>{const max=Math.max(...rows.map(r=>r.v));return rows.map(r=>`<div class="bar ${r.hero?'hero':''}"><div class="bar-label"><strong>${r.name}</strong><span>${r.sub}</span></div><div class="bar-track"><i style="width:${Math.max(1.5,r.v/max*100)}%"></i></div><div class="bar-value">${r.label} <small>${unit}</small><em>${r.basis}</em></div></div>`).join('');};
const YR=3.156e7;
$('bars').innerHTML=logBar([{name:tr('Willow · 随机线路采样'),sub:tr('2024 · 105 比特'),v:Math.log10(PUBLIC.rcsMinutes*60),label:tr('5 分钟'),hero:true,basis:'Google'},{name:tr('Frontier 超级计算机 · 同一任务'),sub:tr('估算 · 假设存储无限'),v:PUBLIC.rcsYearsLog10+Math.log10(YR),label:tr('10²⁵ 年'),basis:tr('Google 估算')},
  {name:tr('Willow · 量子回声（OTOC）'),sub:tr('2025 · 65 比特'),v:Math.log10(2.1*3600),label:tr('约 2.1 小时'),hero:true,basis:tr('媒体报道')},{name:tr('Frontier · 同一任务'),sub:tr('经典最优算法估算'),v:Math.log10(3.2*YR),label:tr('约 3.2 年'),basis:tr('媒体报道 · 约 13,000 倍')}],'');
$('ph-bars').innerHTML=(()=>{const rows=[{name:tr('Sycamore（2019）'),sub:tr('同时运行 · 泡利误差'),v:.62},{name:tr('Willow 纠错芯片（CZ）'),sub:tr('2024 · 同时运行'),v:PUBLIC.e2q.qec,hero:true},{name:tr('Willow 采样芯片（类 iSWAP）'),sub:'2024',v:PUBLIC.e2q.rcs,hero:true},{name:tr('Quantinuum Helios（离子阱）'),sub:tr('2025 · 媒体报道'),v:.08}];const max=.7;
  return rows.map(r=>`<div class="bar ${r.hero?'hero':''}"><div class="bar-label"><strong>${r.name}</strong><span>${r.sub}</span></div><div class="bar-track"><i style="width:${r.v/max*100}%"></i></div><div class="bar-value">${fmt(r.v,2)} <small>%</small></div></div>`).join('');})();

// ---- charts (SVG, drawn from the model) ----
const STAGE_HEX=['#c9d1cf','#ffc14a','#ff8a5b','#9be15d','#7fb6d9','#b08cff'];
function coolChart(params,h){
  const w=320,ht=128,px=t=>22+t/COOL.hours*(w-34),py=K=>ht-16-(Math.log10(K)+2.3)/(Math.log10(300)+2.3)*(ht-30);
  const lines=STAGES.map((s,i)=>{if(i===0)return '';let d='';for(let k=0;k<=96;k++){const t=k/96*COOL.hours,T=cooldown(t,params).temps[i];d+=`${k?'L':'M'}${px(t).toFixed(1)},${py(T).toFixed(1)}`;}return `<path d="${d}" fill="none" stroke="${STAGE_HEX[i]}" stroke-width="1.3"/>`;}).join('');
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">降温曲线 · 各级温度（对数）vs 时间（示意）</text>{2}<line x1="{3}" x2="{4}" y1="16" y2="{5}" class="cursor"/>
  {6}{7}{8}</svg>`, w, ht, lines, px(h), px(h), ht-14, STAGES.slice(1).map((s,i)=>`<text x="${26+i*50}" y="24" class="lg" fill="${STAGE_HEX[i+1]}">${s.name.replace(tr('盘'),'')}</text>`).join(''), [0,6,12,18,24].map(t=>`<text x="${px(t)}" y="${ht-4}" class="ax">${t} h</text>`).join(''), [300,4,.1,.01].map(K=>`<text x="${w-4}" y="${py(K)+3}" class="ax" text-anchor="end">${fmtT(K)}</text>`).join(''));
}
function noiseChart(params){
  const ch=noiseChain(params.fGHz,[0,params.a4,0,params.acp,params.amx]),raw=noiseChain(params.fGHz,[0,0,0,0,0]),w=320,ht=128,bw=(w-40)/6,py=n=>ht-18-(Math.log10(Math.max(n,1e-5))+5)/8*(ht-34);
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">每级之后的热噪声光子数（对数）· {2} GHz</text>
  {3}
  <line x1="20" x2="{4}" y1="{5}" y2="{6}" class="zero"/><text x="{7}" y="{8}" class="ax" text-anchor="end">1 个光子</text><text x="{9}" y="26" class="lg l3" text-anchor="end">■ 有衰减器</text><text x="{10}" y="37" class="lg" fill="#ff8a5b" text-anchor="end">■ 没有衰减器</text></svg>`, w, ht, fmt(params.fGHz,1), ch.steps.map((s,i)=>`<rect x="${24+i*bw}" y="${py(raw.steps[i].n)}" width="${bw*.36}" height="${ht-18-py(raw.steps[i].n)}" class="b1"/><rect x="${24+i*bw+bw*.4}" y="${py(s.n)}" width="${bw*.36}" height="${Math.max(1,ht-18-py(s.n))}" class="b0"/><text x="${24+i*bw+bw*.38}" y="${ht-6}" class="ax">${STAGES[i].en.split(' ')[0].replace('MIXING','MXC').replace('COLD','CP')}</text>`).join(''), w-6, py(1), py(1), w-6, py(1)-3, w-8, w-8);
}
function rabiChart(params,t){
  const w=320,ht=128,px=s=>22+s/RABI_WINDOW*(w-34),py=v=>ht-18-v*(ht-36);let d='';for(let k=0;k<=200;k++){const s=k/200*RABI_WINDOW;d+=`${k?'L':'M'}${px(s).toFixed(1)},${py(rabi({omega:params.omega,phi:params.phi,t:s}).p1).toFixed(1)}`;}
  const r=rabi({omega:params.omega,phi:params.phi,t});
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">拉比振荡 · 测到 |1⟩ 的概率 vs 脉冲长度</text><path d="{2}" class="bat"/><line x1="{3}" x2="{4}" y1="16" y2="{5}" class="cursor"/><circle cx="{6}" cy="{7}" r="3.5" class="pt"/>
  {8}{9}</svg>`, w, ht, d, px(t), px(t), ht-14, px(t), py(r.p1), [0,50,100,150,200,250].map(n=>`<text x="${px(n/1000)}" y="${ht-4}" class="ax">${n} ns</text>`).join(''), [0,.5,1].map(v=>`<text x="${w-4}" y="${py(v)+3}" class="ax" text-anchor="end">${v}</text>`).join(''));
}
function qecChart(params){
  const w=320,ht=128,ds=[3,5,7,9,11,13,15],px=d=>24+(d-3)/12*(w-40),py=e=>ht-18-(Math.log10(e)+7)/(6.3)*(ht-34);
  const line=(pRel,cls)=>ds.map((d,i)=>`${i?'L':'M'}${px(d).toFixed(1)},${py(logicalError(d,pRel)).toFixed(1)}`).join('');
  const meas=[[5,PUBLIC.eps5/100],[7,PUBLIC.eps7/100]];
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">逻辑错误率 / 周期 vs 码距（对数）</text><path d="{2}" class="net"/><path d="{3}" class="bat"/><path d="{4}" class="net" style="opacity:.45"/>
  {5}<circle cx="{6}" cy="{7}" r="3.5" class="pt"/>
  {8}{9}
  <text x="26" y="26" class="lg l3">— 当前误差 ×{10}</text><text x="26" y="37" class="lg l2">— Willow（×1）· ● 论文实测</text><text x="26" y="48" class="lg l1">淡线：阈值处 Λ = 1，加大码距无用</text></svg>`, w, ht, line(1), line(params.pRel), line(PUBLIC.lambda), meas.map(([d,e])=>`<circle cx="${px(d)}" cy="${py(e)}" r="3" class="pt2"/>`).join(''), px(params.d), py(logicalError(params.d,params.pRel)), ds.map(d=>`<text x="${px(d)}" y="${ht-4}" class="ax">d=${d}</text>`).join(''), [1e-2,1e-4,1e-6].map(e=>`<text x="${w-4}" y="${py(e)+3}" class="ax" text-anchor="end">${e.toExponential(0)}</text>`).join(''), fmt(params.pRel,2));
}

// ---- side window drawings ----
function drawMicro(ctx,w,h,mode,pose,params){
  ctx.fillStyle='#0b1015';ctx.fillRect(0,0,w,h);ctx.font='10px monospace';ctx.textBaseline='middle';const txt=(t,x,y,c='#e8eaf6',a='left')=>{ctx.fillStyle=c;ctx.textAlign=a;ctx.fillText(t,x,y);};
  if(mode==='cooldown'){// mixing chamber: concentrated ³He floating on the dilute phase
    const x0=34,x1=150,yT=26,yB=h-26,yI=lerp(yT,yB,.42);ctx.strokeStyle='#c9d1cf';ctx.lineWidth=2;ctx.strokeRect(x0,yT,x1-x0,yB-yT);
    const on=pose.cool.circulating;ctx.fillStyle=on?'#3c6fa0':'#2a3138';ctx.fillRect(x0+1,yT+1,x1-x0-2,yI-yT-1);ctx.fillStyle=on?'#1d3c5c':'#2a3138';ctx.fillRect(x0+1,yI,x1-x0-2,yB-yI-1);
    ctx.strokeStyle='#ffd166';ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(x0,yI);ctx.lineTo(x1,yI);ctx.stroke();ctx.setLineDash([]);
    txt(tr('浓相 ³He'),x0+8,yT+14);txt(tr('稀相 ³He 约 6.6%'),x0+8,yB-14);
    if(on){ctx.fillStyle='#ffd166';for(let i=0;i<5;i++){const x=x0+18+i*20,y=yI+4+((Date.now()/30+i*17)%26);ctx.beginPath();ctx.arc(x,y,2.6,0,7);ctx.fill();}txt(tr('↓ ³He 穿过界面 = 吸热'),x0+4,yI-10,'#ffd166');}
    const Tm=pose.cool.temps[5],Q=coolPower(Tm,params.flow)*1e6;txt('Q̇ = 84 · ṅ · T²',x1+14,40);txt(`ṅ = ${fmt(params.flow,2)} mmol/s`,x1+14,62,'#8a9a96');txt(`T = ${fmtT(Tm)}`,x1+14,80,'#8a9a96');txt(tr(`制冷量 {0}`, Q>=1000?fmt(Q/1000,2)+' mW':fmt(Q,1)+' µW'),x1+14,98,'#9be15d');
    txt(on?tr('³He 正在循环'):tr('等待预冷到 4 K'),x1+14,130,on?'#9be15d':'#ffb46a');return on?tr('混合室：³He 从浓相溶进稀相时吸热（原理示意）'):tr('循环开始前：脉管制冷机预冷各级');}
  if(mode==='signal'){const ch=pose.signal.chain,y0=16,rh=(h-26)/6;let cur=0;const S=pose.signal;
    ch.steps.forEach((s,i)=>{const y=y0+i*rh;ctx.fillStyle=i%2?'#151c22':'#11181d';ctx.fillRect(8,y,w-16,rh-2);txt(STAGES[i].name,14,y+rh/2-1);txt(fmtT(s.T),110,y+rh/2-1,'#8a9a96');txt(s.dB?`−${s.dB} dB`:'—',170,y+rh/2-1,s.dB?'#ffd166':'#53615e');txt(tr(`{0} 个`, fmtN(s.n)),w-14,y+rh/2-1,s.n>1?'#ff8a5b':'#9be15d','right');});
    txt(tr('温区'),14,8,'#8a9a96');txt(tr('衰减'),170,8,'#8a9a96');txt(tr('热光子'),w-14,8,'#8a9a96','right');
    return tr(`芯片端等效噪声温度 {0} mK · 量子比特 hf/k = {1} mK`, fmt(ch.tEff*1000,0), fmt(ch.qubitK*1000,0));}
  if(mode==='qubit'){const r=pose.rabi,cx=w*.36,cy=h/2+4,R=Math.min(w*.3,h*.4),tilt=.32,proj=v=>[cx+(v[1]*.92-v[0]*.38)*R,cy-(v[2]*Math.cos(tilt)-(v[0]*.5+v[1]*.2)*Math.sin(tilt))*R];
    ctx.strokeStyle='#3a4a52';ctx.lineWidth=1;ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.stroke();ctx.beginPath();ctx.ellipse(cx,cy,R,R*Math.sin(tilt)*1.2,0,0,7);ctx.stroke();
    ctx.strokeStyle='#53615e';for(const v of [[0,0,1],[1,0,0],[0,1,0]]){const a=proj(v.map(x=>-x)),b=proj(v);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();}
    txt('|0⟩',cx-8,cy-R-9);txt('|1⟩',cx-8,cy+R+9);txt('x',...proj([1.12,0,0]),'#8a9a96');txt('y',...proj([0,1.12,0]),'#8a9a96');
    ctx.strokeStyle='#ffd166';ctx.lineWidth=1.2;ctx.beginPath();for(let k=0;k<=60;k++){const v=rabi({omega:params.omega,phi:params.phi,t:pose.p*RABI_WINDOW*k/60}).bloch,[x,y]=proj(v);k?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();
    const [ex,ey]=proj(r.bloch);ctx.strokeStyle='#9be15d';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(ex,ey);ctx.stroke();ctx.fillStyle='#9be15d';ctx.beginPath();ctx.arc(ex,ey,4,0,7);ctx.fill();
    const X=w*.7;txt(`P(|1⟩) = ${fmt(r.p1*100,1)}%`,X,40,'#9be15d');txt(tr(`拉比 {0} MHz`, fmt(params.omega,0)),X,62,'#8a9a96');txt(tr(`失谐 {0} MHz`, fmt(r.delta,1)),X,80,'#8a9a96');txt(tr(`π 脉冲 {0} ns`, fmt(r.piNs,1)),X,98,'#8a9a96');txt(`f₀₁ ${fmt(r.f,3)} GHz`,X,116,'#8a9a96');
    return tr('布洛赫球：箭头朝上是 |0⟩，朝下是 |1⟩（旋转坐标系，本页模型）');}
  if(mode==='qec'){const Q=pose.qec,P=Q.patch,d=P.d,s=Math.min((w-30)/(d+1),(h-26)/(d+1)),ox=w/2-(d-1)*s/2,oy=h/2-(d-1)*s/2+4,code=surfaceCode(d);
    const at=(x,y)=>[ox+(x-code.data[0].x)*s,oy+(y-code.data[0].y)*s];
    code.stab.forEach((st,k)=>{const q=P.stab[k].q,[x,y]=at(st.x,st.y),on=Q.det.includes(q);ctx.fillStyle=on?'#ffffff':st.type==='X'?'#2f5f82':'#2f6f55';ctx.beginPath();ctx.moveTo(x,y-s*.42);ctx.lineTo(x+s*.42,y);ctx.lineTo(x,y+s*.42);ctx.lineTo(x-s*.42,y);ctx.fill();});
    // greedy pairing of detection events of the same type (what a decoder does, simplified)
    const ev=code.stab.map((st,k)=>({st,q:P.stab[k].q})).filter(e=>Q.det.includes(e.q)),used=new Set();ctx.strokeStyle='#ffd166';ctx.lineWidth=1.6;
    for(const a of ev){if(used.has(a))continue;let best=null,bd=1e9;for(const b of ev){if(b===a||used.has(b)||b.st.type!==a.st.type)continue;const dd=Math.hypot(a.st.x-b.st.x,a.st.y-b.st.y);if(dd<bd){bd=dd;best=b;}}
      const edge=Math.min(a.st.x+.5,a.st.y+.5,d-.5-a.st.x,d-.5-a.st.y)+.5;used.add(a);const [x0,y0]=at(a.st.x,a.st.y);ctx.beginPath();ctx.moveTo(x0,y0);
      if(best&&bd<=edge+.5){used.add(best);ctx.lineTo(...at(best.st.x,best.st.y));}else{const tx=a.st.x<d/2-.5?code.data[0].x-1:code.data[0].x+d;ctx.lineTo(...at(a.st.type==='X'?a.st.x:tx,a.st.type==='X'?(a.st.y<d/2-.5?code.data[0].y-1:code.data[0].y+d):a.st.y));}ctx.stroke();}
    code.data.forEach((p,k)=>{const q=P.data[k],[x,y]=at(p.x,p.y),xe=Q.xErr.includes(q),ze=Q.zErr.includes(q);ctx.fillStyle=xe?'#ff5a4f':ze?'#ff9f43':'#e9d9a6';ctx.beginPath();ctx.arc(x,y,s*.2,0,7);ctx.fill();});
    txt(tr(`第 {0} 轮 · {1} µs`, Q.cycles, fmt(Q.cycles*PUBLIC.cycleUs,1)),10,8,'#8a9a96');txt(`d = ${d}`,w-10,8,'#8a9a96','right');
    return tr(`红/橙：比特翻转/相位翻转（示意）· 白：被点亮的测量比特 · 黄线：解码配对`);}
  return '';
}

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true,logarithmicDepthBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#section,.params button,.params input').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();scene.background=new T.Color(0x13181b);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=1;env.dispose();pmrem.dispose();
  const camera=new T.PerspectiveCamera(32,1,.005,8000);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.3;controls.maxDistance=2500;
  scene.add(new T.HemisphereLight(0xeef2f6,0x3a3a40,.75));
  const sun=new T.DirectionalLight(0xfff4e6,2.2);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03;scene.add(sun);scene.add(sun.target);
  const rim=new T.DirectionalLight(0xd8e8ff,.8);rim.position.set(-60,140,-120);scene.add(rim);
  const fill=new T.DirectionalLight(0xffeedd,.55);fill.position.set(40,60,160);scene.add(fill);

  const fr=createFridge();scene.add(fr.root);
  const flow=createFlow(fr);scene.add(flow.group);
  const cmp=createCompare();scene.add(cmp.root);
  scene.fog=new T.Fog(0x13181b,520,1500);
  const floor=new T.Mesh(new T.CircleGeometry(1600,64),new T.MeshStandardMaterial({color:0x252b2e,metalness:.1,roughness:.85}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const mctx=$('micro-canvas').getContext('2d');

  let mode='exterior',p=0,playing=false,section=false,selected='wiring',speed=1,raf=0,last=0,settle=0,visible=!document.hidden,inView=true,viewHeight=250,cameraTween=null,dark=false,lastAuto=null,animTime=0;
  const params={...DEFAULT_PARAMS};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  $('geometry-count').textContent=tr(`{0} 个建模零件 · {1} 根同轴线 · {2} 个衰减器 · {3} 个量子比特`, fr.stats.parts.toLocaleString(), fr.stats.lines, fr.stats.attenuators, fr.stats.qubits);
  const labelEls=new Map();
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const h=viewHeight*Math.max(1,1.25/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*camera.position.distanceTo(controls.target))));camera.updateProjectionMatrix();request();}
  const live=()=>playing||mode==='cooldown'&&!reduced.matches;
  function frame(now){raf=0;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
    if(!reduced.matches||playing)animTime+=dt*speed;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1){if(mode==='qec'){p=0;resumeClock();}else setPlaying(false);}}
    draw(false);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=Math.exp(lerp(Math.log(cameraTween.h0),Math.log(cameraTween.h1),e));resize();if(t===1)cameraTween=null;}
    controls.update();renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||live())&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  const C=new T.Vector3(),lerpLog=(a,b,t)=>Math.exp(lerp(Math.log(a),Math.log(b),t));
  const chipFocus=pose=>fr.chipTop(new T.Vector3()).lerp(fr.chipCenter(new T.Vector3()),.5*(pose.flipOpen||0));
  function autoFrame(pose){
    const a=Math.max(1.25,camera.aspect||1.6),big=(y,h)=>({target:new T.Vector3(0,y,0),h:Math.max(h,h*1.35/a)});
    if(mode==='exterior'){const z=smooth(.72,.92,pose.p);return big(lerp(122,112,z),lerp(248,196,z));}
    if(mode==='explode'){const s=pose.stretch,b=big(118-STRETCH*2.5*s,lerp(248,262,s));if(pose.zoom<=0)return b;
      return {target:b.target.clone().lerp(chipFocus(pose),pose.zoom),h:lerpLog(b.h,lerp(12,3.6,pose.lift),pose.zoom)};}
    if(mode==='cooldown')return big(124,236);
    if(mode==='signal'){const b=big(122,248);if(pose.zoom<=0)return b;return {target:b.target.clone().lerp(chipFocus(pose),pose.zoom),h:lerpLog(b.h,3.6,pose.zoom)};}
    if(mode==='qubit'){fr.qubitWorld(TARGET_Q,C);return {target:C.clone(),h:Math.max(1.1,1.5/a)};}
    if(mode==='qec'){fr.chipCenter(C);return {target:C.clone(),h:Math.max(1.5,2.1/a)};}
    return pose.zoom<.5?{target:new T.Vector3(-22,2,-6),h:Math.max(44,66/a)}:{target:new T.Vector3(16,0,0),h:Math.max(62,92/a)};
  }
  const keyOf=a=>a.target.toArray().map(v=>v.toFixed(3)).join()+a.h.toFixed(3);
  function applyAuto(force=false){
    if(lastAuto==='manual'&&!force)return;
    const a=autoFrame(sample(mode,p,params)),key=keyOf(a);
    if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const dir=camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(a.target);camera.position.copy(a.target).addScaledVector(dir,a.h*2.2);viewHeight=a.h;resize();
  }
  function dirFor(v){
    const iso=mode==='qubit'||mode==='qec'?[.25,1.6,.9]:mode==='compare'?[.15,1.1,1.25]:(mode==='explode'||mode==='signal')&&sample(mode,p,params).zoom>.5?[.75,1.1,1.2]:[.75,.45,1.25];
    return ({iso,front:[0,.18,1.8],side:[1.8,.18,.05],top:[.01,1.8,.12],back:[-.4,.25,-1.8]})[v];
  }
  function aim(v='iso',immediate=false){
    const a=autoFrame(sample(mode,p,params)),end=a.target.clone().add(new T.Vector3(...dirFor(v)).normalize().multiplyScalar(a.h*2.2));
    lastAuto=keyOf(a);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===v));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));last=0;request();}
  function select(key){selected=key;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});fr.select(['exterior','explode'].includes(mode)?key:null);request();}
  // qubit colours: roles by default; the qubit lab and signal chain light one qubit; the QEC view shows the code patch
  let colorKey='';
  function paintQubits(pose){
    let key='roles';
    if(mode==='qubit')key='q'+pose.rabi.p1.toFixed(3);if(mode==='signal')key='s'+pose.signal.flip.toFixed(3);
    if(mode==='qec')key='e'+JSON.stringify([pose.qec.det,pose.qec.xErr,pose.qec.zErr,params.d]);
    if(key===colorKey)return;colorKey=key;const dim='#3a3f46',hot=new T.Color(),cool=new T.Color('#4d8fd6'),warm=new T.Color('#ffb24a');
    if(mode==='qubit'||mode==='signal'){const v=mode==='qubit'?pose.rabi.p1:pose.signal.flip;fr.setQubits((q,i)=>i===TARGET_Q?'#'+hot.copy(cool).lerp(warm,v).getHexString():q.role==='data'?'#8c8574':q.role==='measure'?'#4d6a7c':dim,()=>'#6b4a2a');return;}
    if(mode==='qec'){const P=pose.qec.patch,data=new Set(P.data),st=new Map(P.stab.map(s=>[s.q,s.type])),inP=i=>data.has(i)||st.has(i);
      fr.setQubits((q,i)=>pose.qec.xErr.includes(i)?'#ff5a4f':pose.qec.zErr.includes(i)?'#ff9f43':pose.qec.det.includes(i)?'#ffffff':data.has(i)?'#e9d9a6':st.has(i)?(st.get(i)==='X'?'#4f9fd8':'#45c08a'):dim,([a,b])=>inP(a)&&inP(b)?'#b5793d':'#2c2f34');return;}
    fr.setQubits(q=>fr.ROLE[q.role],()=>'#b5793d');
  }
  let readoutKey='',chartKey='',microKey='';
  function draw(full=true){
    const pose=sample(mode,p,params),m=MODES[mode];pose.flowRate=params.flow;
    setCut(section&&['exterior','cooldown'].includes(mode));
    const fridgeOn=mode!=='compare';fr.root.visible=flow.group.visible=fridgeOn;cmp.root.visible=!fridgeOn;floor.visible=fridgeOn;
    fr.update(pose,mode==='cooldown'?pose.cool.temps:null);flow.update({mode,pose,time:animTime,temps:pose.cool?.temps});paintQubits(pose);
    // lighting: the whole fridge, or a tight box around the chip when zoomed in
    const chipZoom=['qubit','qec'].includes(mode)||pose.zoom>.5&&mode!=='compare';
    if(chipZoom){fr.chipCenter(C);sun.position.set(C.x+6,C.y+14,C.z+8);sun.target.position.copy(C);Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.5,far:60});}
    else if(mode==='compare'){sun.position.set(40,90,60);sun.target.position.set(0,0,0);Object.assign(sun.shadow.camera,{left:-90,right:90,top:60,bottom:-60,near:1,far:400});}
    else{sun.position.set(120,320,200);sun.target.position.set(0,110,0);Object.assign(sun.shadow.camera,{left:-170,right:170,top:170,bottom:-170,near:10,far:900});}
    sun.shadow.camera.updateProjectionMatrix();
    // text
    const phase=m.phases[pose.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit_='',note='',rows=null,title='',foot='',chart=null;
    if(mode==='exterior'){label=tr('最低一级温度');value=PUBLIC.baseMK;unit_='mK';note=tr('约 −273.14 °C · 比宇宙背景冷 270 倍');
      if(pose.phase===2){title=tr('六个温区（典型值）');rows=STAGES.map(s=>[s.name,fmtT(s.T)]);foot=tr('温度为大型稀释制冷机的典型值；“约 10 mK”出自 Google 实验室报道');}
      else{title=tr('Willow 量子计算机');rows=[[tr('量子比特'),tr(`{0} 个`, PUBLIC.qubits)],[tr('平均连通度'),`${PUBLIC.connectivity}`],[tr('同轴线（推算）'),tr(`约 {0} 根`, LC.total)],[tr('最低温度'),tr(`约 {0} mK`, PUBLIC.baseMK)],[tr('制冷机功耗'),tr(`约 {0} kW（Sycamore）`, PUBLIC.sycamore.fridgeKW)],[tr('整套系统'),tr(`约 {0} kW（Sycamore）`, PUBLIC.sycamore.totalKW)]];foot=tr('比特数与连通度出自 Willow 规格表；功耗出自 Sycamore 论文补充材料');}}
    if(mode==='explode'){label=tr('拆解进度');unit_='%';value=Math.round(Math.max(pose.stretch,pose.flipOpen)*100);note=tr('9 个系统 · 六个温区拉开');
      if(pose.phase>=2){title=tr('芯片封装');rows=[[tr('磁屏蔽'),tr(`μ 金属 + 超导铝罩`)],[tr('封装接头'),tr(`{0} 个（示意）`, 4*24)],[tr('芯片'),tr(`两片倒装 · 铟凸点`)],[tr('量子比特'),tr(`{0} 个 transmon`, PUBLIC.qubits)],[tr('可调耦合器'),tr(`{0} 个`, fr.stats.couplers)]];foot=tr('结构出自 Sycamore 论文补充材料；数量为本页推算或示意');}}
    if(mode==='cooldown'){const c=pose.cool;label=tr('混合室温度');value=fmtT(c.temps[5]).split(' ')[0];unit_=fmtT(c.temps[5]).split(' ')[1];note=tr(`第 {0} 小时 · {1}`, fmt(pose.hours,1), c.circulating?tr('³He 循环中'):tr('脉管预冷'));
      title=tr(`降温第 {0} 小时`, fmt(pose.hours,1));rows=[...STAGES.slice(1).map((s,i)=>[s.name,fmtT(c.temps[i+1])]),[tr('最低温（稳态）'),fmtT(baseTemp(params.load,params.flow))],[tr('20 mK 制冷量'),`${fmt(coolPower(.02,params.flow)*1e6,1)} µW`]];
      foot=tr('Q̇ = 84 ṅ T²（Pobell）；ṅ 默认值对齐 Bluefors XLD450 规格；降温曲线形状为示意');chart='cool';}
    if(mode==='signal'){const ch=pose.signal.chain;label=tr('芯片端热光子');value=fmtN(ch.n);unit_=tr('个');note=tr(`等效 {0} mK · 总衰减 {1} dB`, fmt(ch.tEff*1000,0), ch.total);
      title=pose.phase<3?tr('驱动线：XY 微波'):tr('读出链');rows=pose.phase<3?[[tr('室温热光子'),tr(`{0} 个`, fmt(ch.steps[0].n,0))],[tr('4 K 之后'),tr(`{0} 个`, fmtN(ch.steps[2].n))],[tr('冷盘之后'),tr(`{0} 个`, fmtN(ch.steps[4].n))],[tr('到达芯片'),tr(`{0} 个`, fmtN(ch.n))],[tr('等效温度'),`${fmt(ch.tEff*1000,0)} mK`],[tr('π 脉冲'),tr(`{0} ns（Sycamore）`, PUBLIC.sycamore.gate1Ns)]]
        :[[tr('IMPA 增益'),tr(`{0} dB（混合室）`, 20)],[tr('HEMT 增益'),tr(`{0} dB（4 K）`, 40)],[tr('系统噪声 · 有 IMPA'),`${fmt(RO.tSys*1000,0)} mK`],[tr('系统噪声 · 无 IMPA'),`${fmt(RO0.tSys,2)} K`],[tr('同样信噪比所需时间'),tr(`约 1/{0}`, fmt(RO0.tSys/RO.tSys,0))],[tr('每条读出线'),tr(`{0} 个比特`, PUBLIC.sycamore.perRo)]];
      foot=tr('n_out = n/A + n_th(T)(1 − 1/A)；衰减与增益为典型值；读出复用方案出自 Sycamore');chart='noise';}
    if(mode==='qubit'){const r=pose.rabi;label=tr('测到 |1⟩ 的概率');value=fmt(r.p1*100,1);unit_='%';note=tr(`脉冲 {0} ns · 拉比 {1} MHz`, fmt(p*RABI_WINDOW*1000,0), params.omega);
      title=tr(`量子比特 Q{0} · transmon`, TARGET_Q);rows=[[tr('频率 f₀₁'),`${fmt(r.f,3)} GHz`],[tr('失谐'),`${fmt(r.delta,1)} MHz`],[tr('π 脉冲长度'),`${fmt(r.piNs,1)} ns`],[tr('最大翻转概率'),`${fmt(r.maxP1*100,1)}%`],[tr('T1（纠错芯片）'),`${PUBLIC.t1.qec} µs`],[tr('T1 内能做的门'),tr(`约 {0} 个`, fmt(PUBLIC.t1.qec*1000/r.piNs,0))]];
      foot=tr('T1、T2 出自 Willow 规格表与 Nature 论文；EJ、EC 为示意值（频率落在 Sycamore 的 5–7 GHz）');chart='rabi';}
    if(mode==='qec'){const Q=pose.qec,P=Q.patch;label=tr('逻辑错误 / 周期');value=fmt(Q.eps*100,3);unit_='%';note=tr(`d = {0} · Λ = {1} · {2} 个比特`, params.d, fmt(Q.lambda,2), physQubits(params.d));
      title=tr(`表面码 d = {0}`, params.d);rows=[[tr('数据 / 测量比特'),`${P.data.length} / ${P.stab.length}`],[tr('本轮被点亮'),tr(`{0} 个测量比特`, Q.det.length)],[tr('Λ（每加 2 的改善）'),tr(`{0} 倍`, fmt(Q.lambda,2))],[tr('平均撑过'),tr(`约 {0} 轮`, fmt(1/Q.eps,0))],[tr('到 10⁻⁶ 需要'),(()=>{const d=distanceFor(1e-6,params.pRel);return d===Infinity?tr('高于阈值，做不到'):tr(`d = {0} · {1} 比特`, d, physQubits(d).toLocaleString());})()],[tr('一轮'),`${PUBLIC.cycleUs} µs`]];
      foot=tr('ε_d = A(p/p_th)^((d+1)/2)，按 Λ = 2.14、d = 7 时 0.143% 标定（Nature）；单轮出错位置为示意');chart='qec';}
    if(mode==='compare'){const s=PUBLIC.sycamore;label=tr('比特数');value=`${s.qubits} → ${PUBLIC.qubits}`;unit_='';note=tr(`T1 约 {0} → {1}–{2} µs`, s.t1, PUBLIC.t1.qec, PUBLIC.t1.rcs);
      title=tr('同比例对比');rows=MACHINES.map(k=>[tr(`{0}（{1}）`, k.name, k.year),tr(`{0} 比特{1}`, k.qubits, k.e2!=null?tr(` · 双比特 {0}%`, fmt(k.e2,2)):'')]).concat([[tr('10⁻⁶ 逻辑比特'),tr(`{0} 物理比特`, physQubits(D6).toLocaleString())]]);foot=tr('Sycamore、Willow 有依据；IBM、Quantinuum 为新闻稿与媒体报道；芯片放大 12 倍');}
    $('readout').hidden=!rows;if(rows){const key=title+rows.join();if(key!==readoutKey){readoutKey=key;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit_}</small>`;$('state-note').textContent=note;
    $('chart').hidden=!chart;
    const ck=chart+JSON.stringify(params)+(chart==='cool'?pose.hours.toFixed(2):chart==='rabi'?p.toFixed(3):'');if(chart&&ck!==chartKey){chartKey=ck;$('chart').innerHTML=chart==='cool'?coolChart(params,pose.hours):chart==='noise'?noiseChart(params):chart==='rabi'?rabiChart(params,p*RABI_WINDOW):qecChart(params);}
    const pm={cooldown:['flow-wrap','load-wrap'],signal:['a4-wrap','acp-wrap','amx-wrap','f-wrap'],qubit:['omega-wrap','phi-wrap'],qec:['d-seg','prel-wrap']};
    $('params').hidden=!pm[mode];for(const ids of Object.values(pm))for(const id of ids)$(id).hidden=!pm[mode]?.includes(id);
    const microOn=['cooldown','signal','qubit','qec'].includes(mode);$('micro').hidden=!microOn;
    if(microOn){const mk=mode+p.toFixed(3)+JSON.stringify(params)+(mode==='cooldown'?Math.floor(animTime*8):'');if(mk!==microKey){microKey=mk;$('micro-cap').textContent=drawMicro(mctx,300,190,mode,pose,params);}}
    const titles={exterior:[tr('一只吊着的金属桶'),tr('屏蔽罩一层层降下'),tr('金色吊灯：越往下越冷')],explode:[tr('整座吊灯'),tr('六个温区拉开'),tr('磁屏蔽与封装打开'),tr('两片芯片，面对面')],cooldown:m.phases,signal:m.phases,qubit:m.phases,qec:m.phases,compare:m.phases};
    $('scene-title').textContent=titles[mode][pose.phase];
    if(full){applyAuto();request();}else applyAuto();
  }
  const W=(x,y,z=0)=>new T.Vector3(x,y,z);
  // a plate's rim on the side facing the camera's left, so stage labels sit beside the chandelier, not on it
  const rimAt=i=>{const r=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0);r.y=0;r.normalize();const a=fr.stageAnchor(i);return W(-r.x*STAGES[i].r,a.y,-r.z*STAGES[i].r);};
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],pose=sample(mode,p,params),narrow=box.width<700;
    if(mode==='exterior'){if(pose.p<.28){want.push({id:'ovc',text:tr('外真空罐（OVC）'),pos:W(-CANS[0].r,120,0),kind:'sel'},{id:'pt',text:tr('脉管制冷机冷头'),pos:W(9.5,226,0)},{id:'fr',text:tr('铝型材吊架'),pos:W(-52,200,52)});if(!narrow)want.push({id:'cab',text:tr(`约 {0} 根同轴线从这里进入`, LC.total),pos:W(-12,214,-20)});}
      if(pose.labels>.02)STAGES.forEach((s,i)=>{if(!narrow||i%2===1||i===5)want.push({id:'st'+i,text:`${s.name} · ${fmtT(s.T)}`,pos:rimAt(i),op:pose.labels,kind:i===5?'sel':''});});
      if(pose.labels>.02)want.push({id:'chip',text:tr('芯片在这里'),pos:W(7,57,0),op:pose.labels,kind:'sel'});}
    if(mode==='explode'&&pose.labels>.02){const near=pose.zoom>.5,keys=near?['pkg','chip','qubits']:['rt','ptr','plates','dilution','wiring','amps','pkg'];
      for(const k of keys)if(!narrow||['plates','dilution','wiring','amps','chip','qubits'].includes(k))want.push({id:k+(near?'n':''),text:SYSTEMS[k].title,pos:fr.anchor[k](),op:pose.labels,kind:k===selected?'sel':''});}
    if(mode==='cooldown')STAGES.forEach((s,i)=>{if(i&&(!narrow||i%2===1||i===5))want.push({id:'c'+i,text:`${s.name} ${fmtT(pose.cool.temps[i])}`,pos:rimAt(i),kind:i===5?'sel':''});});
    if(mode==='signal'){const ch=pose.signal.chain;if(pose.zoom<.5)[2,4,5].forEach(i=>{if(!narrow||i===5)want.push({id:'s'+i,text:tr(`{0} −{1} dB → {2} 光子`, STAGES[i].name, ch.steps[i].dB, fmtN(ch.steps[i].n)),pos:rimAt(i),kind:i===5?'sel':''});});
      if(pose.zoom<.5&&pose.p>.62&&!narrow)want.push({id:'hemt',text:tr('HEMT 放大器（4 K）'),pos:W(fr.amps.hemt[0].x,STAGES[2].y+2,fr.amps.hemt[0].z)},{id:'impa',text:tr('IMPA 参量放大器'),pos:W(fr.amps.impa[0].x,STAGES[5].y+1.5,fr.amps.impa[0].z),kind:'sel'});
      if(pose.zoom>.5)want.push({id:'q',text:tr(`Q{0} 被翻转`, TARGET_Q),pos:fr.qubitWorld(TARGET_Q,new T.Vector3()),kind:'sel'});}
    if(mode==='qubit'){want.push({id:'q',text:`Q${TARGET_Q} · ${fmt(pose.rabi.f,2)} GHz`,pos:fr.qubitWorld(TARGET_Q,new T.Vector3()),kind:'sel'});const nb=CHIP_LAYOUT.at(7,0);if(nb&&!narrow)want.push({id:'cp',text:tr('可调耦合器'),pos:fr.qubitWorld(TARGET_Q,new T.Vector3()).lerp(fr.qubitWorld(nb.i,new T.Vector3()),.5)});}
    if(mode==='qec'){const P=pose.qec.patch;want.push({id:'dq',text:tr(`数据比特 ×{0}`, P.data.length),pos:fr.qubitWorld(P.data[0],new T.Vector3()),kind:'sel'},{id:'mq',text:tr(`测量比特 ×{0}`, P.stab.length),pos:fr.qubitWorld(P.stab[P.stab.length-1].q,new T.Vector3())});}
    if(mode==='compare')cmp.anchors().forEach((a,i)=>{if((pose.zoom<.5?i<4:i===4)&&(!narrow||i%2===1||i===4))want.push({id:'k'+i,text:a.text,pos:a.pos,kind:a.kind});});
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      if(el.textContent!==w.text)el.textContent=w.text;el.dataset.kind=w.kind||'';el.style.opacity=on?(w.op??1):0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={exterior:tr('外观按 Google 实验室视频 · 尺寸为估算'),explode:tr('分离距离为示意 · 点击部件查看说明'),cooldown:tr('制冷量公式有依据 · 降温曲线为示意'),signal:tr('衰减与增益为典型值 · 粒子为示意'),qubit:tr('T1/T2 有依据 · EJ/EC 为示意值'),qec:tr('Λ 与 ε₇ 有依据 · 单轮错误为示意'),compare:tr('芯片放大 12 倍 · 排布为示意')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-kicker').textContent=MODES[key].en+' / GOOGLE WILLOW';document.querySelector('.stage-wrap').dataset.mode=key;$('scene-note').textContent=notes[key];
    $('section').disabled=!['exterior','cooldown'].includes(key);$('section').checked=section;
    colorKey='';select(selected);draw();aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){const far=['rt','ptr','plates','dilution','wiring','amps'].includes(key);if(mode!=='explode')switchMode('explode',far?.46:1);else{setPlaying(false);p=far?.46:1;draw();aim('iso');}select(key);request();}
  function setParams(next){Object.assign(params,next);
    document.querySelectorAll('[data-d]').forEach(b=>{const on=+b.dataset.d===params.d;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
    const set=(id,v,txt)=>{$(id).value=v;$(id+'-value').textContent=txt;};
    set('flow',params.flow,fmt(params.flow,2));set('load',params.load,fmt(params.load,0));set('a4',params.a4,params.a4);set('acp',params.acp,params.acp);set('amx',params.amx,params.amx);set('fghz',params.fGHz,fmt(params.fGHz,1));
    set('omega',params.omega,params.omega);set('phi',params.phi,fmt(params.phi,3));set('prel',params.pRel,fmt(params.pRel,2));colorKey='';draw();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>select(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>setParams({d:+b.dataset.d}));
  for(const [id,k] of [['flow','flow'],['load','load'],['a4','a4'],['acp','acp'],['amx','amx'],['fghz','fGHz'],['omega','omega'],['phi','phi'],['prel','pRel']])$(id).oninput=e=>setParams({[k]:+e.target.value});
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('section').onchange=e=>{section=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=new T.Raycaster(),ndc=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect();return new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1);};
  // shields: ignore the part sunk below the floor and, with the section open, the removed front half
  const keep=h=>h.object.userData.can==null||(h.point.y>0&&h.point.z<=CUT.constant+.001);
  const hits=(cx,cy)=>{ray.setFromCamera(ndc(cx,cy),camera);return ray.intersectObjects(fr.pickable.filter(vis),false).filter(keep);};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(mode==='compare'||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;const hit=hits(e.clientX,e.clientY)[0];if(hit?.object.userData.system)select(hit.object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const pose=sample(mode,p,params);return {mode,progress:p,playing,section:CUT.constant<100,selected,params:{...params},pose,camera:camera.position.toArray(),target:controls.target.toArray(),viewHeight,stats:{...fr.stats,flow:flow.counts,compare:cmp.stats},render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,
    visible:{fridge:fr.root.visible,compare:cmp.root.visible,flow:flow.group.children.filter(c=>c.visible).length,flowAll:flow.group.children.length},labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent)};}
  window.quantumWillow={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,params:setParams,section:v=>{$('section').checked=v;$('section').onchange({target:{checked:v}});},
    bounds:()=>{fr.root.updateMatrixWorld(true);const b=new T.Box3();fr.root.traverse(o=>{if(o.isMesh&&vis(o)&&o.userData.can==null)b.union(new T.Box3().setFromObject(o,true));});return {min:b.min.toArray(),max:b.max.toArray()};},
    chip:()=>({center:fr.chipCenter(new T.Vector3()).toArray(),top:fr.chipTop(new T.Vector3()).toArray(),qubit:fr.qubitWorld(TARGET_Q,new T.Vector3()).toArray()}),
    pick:(cx,cy)=>hits(cx,cy).slice(0,3).map(h=>({system:h.object.userData.system,point:h.point.toArray().map(v=>+v.toFixed(2))})),
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p;
      mode='exterior';p=1;draw();fr.select(null);labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(78,168,262);camera.lookAt(0,130,0);camera.aspect=3840/1800;camera.fov=36;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;select(selected);renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  setParams({});switchMode('exterior',.05);select('wiring');resize();request();
}
