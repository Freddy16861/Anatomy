import { tr } from './i18n.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {createMachine,setWedge,cutAway,CUT_CENTER,WEDGES} from './model.js';
import {createFlow,bColor} from './flow.js';
import {createHall,createCompare,COMPARE_X} from './site.js';
import {PUBLIC,SYSTEMS,MODES,CONFIGS,DEFAULT_PARAMS,MACHINES,TAU,DEG,TURNS,VESSEL,
  sample,clamp,smooth,lerp,boundary,surface,axis,offset,toXYZ,iota,islandRho,ISLAND_W,driftLoss,driftSpeed,larmor,fce,resonanceB,axisField,ampereTurns,turnsFor,
  discharge,ecrh,iss04,waterRise,pelletAtoms} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const SUP={'-':'⁻','0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'};
const sci=(n,d=1)=>{const [m,e]=n.toExponential(d).split('e');return `${m} × 10${[...String(+e)].map(c=>SUP[c]).join('')}`;};
const fmtT=s=>s<.001?`${fmt(s*1e6,0)} µs`:s<1?`${fmt(s*1e3,s<.01?2:1)} ms`:`${fmt(s,1)} s`;
for(const [k,s] of Object.entries(SYSTEMS)){const b=document.createElement('button');b.className='system';b.dataset.system=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">${s.n}</span><span>${s.title}</span><span class="dot"></span>`;$('systems').append(b);}
for(const [i,[k,s]] of Object.entries(MODES).entries()){const b=document.createElement('button');b.className='mode';b.dataset.mode=k;b.setAttribute('aria-pressed','false');b.innerHTML=`<span class="num">0${i+1}</span><strong>${s.title}</strong><small>${s.en}</small>`;$('modes').append(b);}

// Static readouts come from the same pure model as the scene.
const AF=axisField(),D0=discharge(DEFAULT_PARAMS),LOSS=driftLoss(1000);
$('f-coils').innerHTML=tr(`{0} + {1} <small>个</small>`, PUBLIC.npc, PUBLIC.pc);$('f-volume').innerHTML=`${PUBLIC.volume} <small>m³</small>`;$('f-turnover').innerHTML=`${PUBLIC.turnover2025.GJ} <small>GJ</small>`;
$('p-loss').textContent=fmtT(LOSS);$('p-drift').textContent=`${fmt(driftSpeed(1000),0)} m/s`;$('p-iota').textContent=`${fmt(iota(0),2)}–${fmt(iota(1),2)}`;
$('p-fce').textContent=`${fmt(2*fce(PUBLIC.B),1)} GHz`;$('p-bres').textContent=`${fmt(resonanceB(),2)} T`;$('p-xcut').textContent=`${sci(PUBLIC.xCut*1e20,1)} m⁻³`;
$('p-turns').textContent=tr(`约 {0}`, TURNS);$('p-ni').textContent=`${fmt(TURNS*PUBLIC.coilKA/1000,2)} MA`;$('p-bavg').textContent=`${fmt(AF.mean,2)} T`;
$('p-goal').textContent=`${fmt(PUBLIC.goalMin*60*10/1000,0)} GJ`;$('p-q').textContent=`${PUBLIC.qMax} MW/m²`;
const bar=(rows,unit,max)=>rows.map(r=>`<div class="bar ${r.hero?'hero':''}"><div class="bar-label"><strong>${r.name}</strong><span>${r.sub}</span></div><div class="bar-track"><i style="width:${Math.max(1.5,r.v/max*100)}%"></i></div><div class="bar-value">${r.label} <small>${unit}</small><em>${r.basis}</em></div></div>`).join('');
$('bars').innerHTML=bar([{name:tr('2023 · 第二阶段首轮'),sub:tr('8 分钟放电'),v:PUBLIC.turnover2023.GJ,label:'1.3',basis:'IPP',hero:false},{name:'2025 · OP2.3',sub:tr('360 秒放电'),v:PUBLIC.turnover2025.GJ,label:'1.8',hero:true,basis:'IPP'},
  {name:tr('设计目标 · 30 分钟'),sub:tr('按 10 MW 加热估算'),v:PUBLIC.goalMin*60*10/1000,label:fmt(PUBLIC.goalMin*60*10/1000,0),basis:tr('本页推算')}],'GJ',18);
$('t-bars').innerHTML=bar([{name:tr('2016 · 第一次氢等离子体'),sub:tr('4 MW 脉冲'),v:Math.log10(1)+1,label:tr('约 1 s'),basis:'Wikipedia'},{name:'2018 · OP1.2',sub:tr('石墨偏滤器'),v:Math.log10(100)+1,label:'100 s',basis:'Wikipedia'},
  {name:tr('2023 · 水冷偏滤器'),sub:tr('能量周转 1.3 GJ'),v:Math.log10(480)+1,label:'480 s',hero:true,basis:'IPP'},{name:tr('目标'),sub:tr('连续运行'),v:Math.log10(1800)+1,label:'1800 s',basis:'IPP'}],'',Math.log10(1800)+1);

// ---- charts (SVG, from the model) ----
function iotaChart(cfg){const w=320,ht=128,px=r=>26+r/1.2*(w-40),py=q=>ht-16-(q-.65)/(1.3-.65)*(ht-30);
  const line=(c,cls)=>{let d='';for(let k=0;k<=40;k++){const r=k/40*1.2;d+=`${k?'L':'M'}${px(r).toFixed(1)},${py(iota(r,c)).toFixed(1)}`;}return `<path d="${d}" class="${cls}"/>`;};
  const C=CONFIGS[cfg],rr=islandRho(C);
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">旋转变换 ι vs 半径 ρ（示意曲线）</text>{2}
  <line x1="{3}" x2="{4}" y1="16" y2="{5}" class="zero"/><text x="{6}" y="24" class="ax">最外闭合磁面</text>
  <line x1="22" x2="{7}" y1="{8}" y2="{9}" class="cursor"/><text x="30" y="{10}" class="ax left">ι = 5/{11} → {12} 个磁岛</text><circle cx="{13}" cy="{14}" r="3.5" class="pt"/>
  {15}{16}</svg>`, w, ht, Object.entries(CONFIGS).map(([k,c])=>line(c,k===cfg?'bat':'net')).join(''), px(1), px(1), ht-14, px(1)+3, w-6, py(5/C.m), py(5/C.m), py(5/C.m)-4, C.m, C.m, px(rr), py(5/C.m), [0,.4,.8,1.2].map(r=>`<text x="${px(r)}" y="${ht-4}" class="ax">ρ ${r}</text>`).join(''), [.7,.9,1.1,1.3].map(q=>`<text x="20" y="${py(q)+3}" class="ax" text-anchor="end">${q}</text>`).join(''));}
function axisChart(kA,cfg){const af=axisField(kA,cfg),w=320,ht=128,px=phi=>26+phi/(TAU/5)*(w-40),lo=Math.min(2,af.min*.95),hi=Math.max(3,af.max*1.03),py=B=>ht-16-(B-lo)/(hi-lo)*(ht-30);
  const d=af.list.map((o,i)=>`${i?'L':'M'}${px(o.phi).toFixed(1)},${py(o.B).toFixed(1)}`).join('')+`L${px(TAU/5).toFixed(1)},${py(af.list[0].B).toFixed(1)}`,br=resonanceB();
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">轴上 |B| · 一个周期（72°）· 毕奥–萨伐尔</text><path d="{2}" class="bat"/>
  {3}
  <text x="{4}" y="{5}" class="ax">0° 豆形</text><text x="{6}" y="{7}" class="ax">36° 三角形</text><text x="{8}" y="{9}" class="ax">72°</text>
  {10}</svg>`, w, ht, d, br>lo&&br<hi?tr(`<line x1="22" x2="{0}" y1="{1}" y2="{2}" class="cursor"/><text x="30" y="{3}" class="ax left">140 GHz 二次谐波共振 {4} T</text>`, w-6, py(br), py(br), py(br)-4, fmt(br,2)):'', px(0), ht-4, px(TAU/10), ht-4, px(TAU/5)-24, ht-4, [lo,(lo+hi)/2,hi].map(B=>`<text x="${w-4}" y="${py(B)+3}" class="ax" text-anchor="end">${fmt(B,1)} T</text>`).join(''));}
function shotChart(params){const w=320,ht=128,px=n=>26+(n-1)/14*(w-40),cut=ecrh(params).cut,T=n=>discharge({...params,n19:n}).TMK,max=Math.max(60,...[1,3,6,9,12].map(T)),py=v=>ht-16-v/max*(ht-30);
  let d='';for(let k=0;k<=56;k++){const n=1+k/4;d+=`${k?'L':'M'}${px(n).toFixed(1)},${py(T(n)).toFixed(1)}`;}const cur=discharge(params);
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">中心温度 vs 密度 · {2} MW · {3}</text><path d="{4}" class="bat"/>
  {5}<circle cx="{6}" cy="{7}" r="3.5" class="pt"/>
  {8}<text x="{9}" y="{10}" class="ax" text-anchor="end">×10¹⁹ m⁻³</text>{11}<text x="26" y="26" class="lg l3">百万度</text></svg>`, w, ht, fmt(params.P,1), params.mode, d, cut<15?tr(`<line x1="{0}" x2="{1}" y1="16" y2="{2}" class="zero"/><text x="{3}" y="26" class="ax" text-anchor="end">{4} 截止</text>`, px(cut), px(cut), ht-14, px(cut)-3, params.mode):'', px(params.n19), py(cur.TMK), [1,4,8,12,15].map(n=>`<text x="${px(n)}" y="${ht-4}" class="ax">${n}</text>`).join(''), w-6, ht-4, [0,max/2,max].map(v=>`<text x="22" y="${py(v)+3}" class="ax" text-anchor="end">${fmt(v,0)}</text>`).join(''));}
function divChart(params,nNow){const w=320,ht=128,px=n=>26+(n-1)/14*(w-40),q=n=>discharge({...params,n19:n}).q,py=v=>ht-16-Math.min(v,14)/14*(ht-30);
  let d='';for(let k=0;k<=56;k++){const n=1+k/4;d+=`${k?'L':'M'}${px(n).toFixed(1)},${py(q(n)).toFixed(1)}`;}
  return tr(`<svg viewBox="0 0 {0} {1}" width="100%" height="100%"><text x="10" y="11" class="ct">靶板峰值热流 vs 密度 · {2} MW（示意模型）</text><path d="{3}" class="bat"/>
  <line x1="22" x2="{4}" y1="{5}" y2="{6}" class="zero"/><text x="{7}" y="{8}" class="ax" text-anchor="end">设计上限 10 MW/m²</text><circle cx="{9}" cy="{10}" r="3.5" class="pt"/>
  {11}<text x="{12}" y="{13}" class="ax" text-anchor="end">×10¹⁹ m⁻³</text></svg>`, w, ht, fmt(params.P,1), d, w-6, py(PUBLIC.qMax), py(PUBLIC.qMax), w-8, py(PUBLIC.qMax)-3, px(nNow), py(q(nNow)), [1,4,8,12,15].map(n=>`<text x="${px(n)}" y="${ht-4}" class="ax">${n}</text>`).join(''), w-6, ht-4);}

// ---- principle window (2D canvas, drawn from the model) ----
function section(ctx,w,h,phi,opt={}){// poloidal cross-section at φ: flux surfaces, islands, vessel
  const cx=w*.42,cy=h/2+4,s=Math.min(w*.62/1.9,(h-34)/2.1),[Ra]=axis(phi),X=R=>cx+(R-Ra-.05)*s,Y=Z=>cy-Z*s;
  const curve=(f,n=120)=>{ctx.beginPath();for(let i=0;i<=n;i++){const [R,Z]=f(i/n*TAU);i?ctx.lineTo(X(R),Y(Z)):ctx.moveTo(X(R),Y(Z));}};
  if(opt.vessel){ctx.strokeStyle='#8a9a96';ctx.lineWidth=2;curve(t=>offset(t,phi,VESSEL.d));ctx.stroke();}
  for(const r of [.25,.5,.75,1]){ctx.strokeStyle=r===1?'#ff8fd0':'rgba(255,170,210,.55)';ctx.lineWidth=r===1?1.6:1;curve(t=>surface(r,t,phi));ctx.stroke();}
  if(opt.islands){const c=CONFIGS[opt.cfg],rr=islandRho(c),q=5/c.m;ctx.strokeStyle='#37d6c6';ctx.lineWidth=1.2;
    for(let k=0;k<c.m;k++){const th0=k*TAU/c.m+Math.PI/c.m+q*phi;ctx.beginPath();for(let i=0;i<=40;i++){const a=i/40*TAU,rho=rr+ISLAND_W*Math.cos(a),th=th0+Math.sin(a)*.32/c.m*2;const [R,Z]=surface(rho,th,phi);i?ctx.lineTo(X(R),Y(Z)):ctx.moveTo(X(R),Y(Z));}ctx.stroke();}}
  return {X,Y,s,cx,cy,Ra};}
function drawMicro(ctx,w,h,mode,pose,params){
  ctx.fillStyle='#0b1015';ctx.fillRect(0,0,w,h);ctx.font='10px monospace';ctx.textBaseline='middle';const txt=(t,x,y,c='#e8eaf6',a='left')=>{ctx.fillStyle=c;ctx.textAlign=a;ctx.fillText(t,x,y);};
  if(mode==='field'){
    if(pose.phase===0){// plain torus: vertical drift
      const cx=w*.36,cy=h/2+4,r=60;ctx.strokeStyle='#8a9a96';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.stroke();
      const d=pose.drift*r*1.1;ctx.fillStyle='#ff6a5a';for(let i=0;i<5;i++){const y=cy-Math.min(r-4,d+(i-2)*6);ctx.beginPath();ctx.arc(cx-20+i*10,y,3,0,TAU);ctx.fill();}ctx.fillStyle='#6ab8ff';for(let i=0;i<5;i++){const y=cy+Math.min(r-4,d+(i-2)*6);ctx.beginPath();ctx.arc(cx-20+i*10,y,3,0,TAU);ctx.fill();}
      txt(tr('⊙ B（指向环外）'),cx-r,16,'#8a9a96');txt(tr('离子 ↑'),w*.7,50,'#ff6a5a');txt(tr('电子 ↓'),w*.7,70,'#6ab8ff');txt(tr(`1 keV：{0} m/s`, fmt(driftSpeed(params.T*1e3),0)),w*.7,100);txt(tr(`{0} 撞墙`, fmtT(driftLoss(params.T*1e3))),w*.7,118,'#ffd166');
      return tr('普通圆环磁场里，磁场外弱内强，离子和电子被推向相反方向（漂移，按 v = 2T/qBR 计算）');}
    const phi=pose.phase===3?0:36*DEG*(pose.phase===2?1:0);section(ctx,w,h,phi,{islands:pose.islands>.1,cfg:params.cfg,vessel:true});
    txt(phi?tr('φ = 36° · 三角形截面'):tr('φ = 0° · 豆形截面'),10,10,'#8a9a96');txt(tr(`ι 边缘 {0}`, fmt(iota(1,CONFIGS[params.cfg]),2)),w-10,10,'#ffd166','right');
    return pose.islands>.1?tr(`粉：闭合磁面（插值示意）· 青：{0} 个边缘磁岛 · 灰：容器`, CONFIGS[params.cfg].m):tr('磁面截面按真实边界（最外层）与磁轴插值');}
  if(mode==='coils'){// cable-in-conduit conductor: 243 strands in an aluminium jacket
    const cx=w*.3,cy=h/2+6,R=62;ctx.fillStyle='#9aa3a8';ctx.fillRect(cx-R-8,cy-R-8,2*R+16,2*R+16);ctx.fillStyle='#0b1015';ctx.beginPath();ctx.arc(cx,cy,R,0,TAU);ctx.fill();
    let n=0;for(let ring=0;n<PUBLIC.strands&&ring<20;ring++){const rr=ring*4.6,k=ring?Math.floor(TAU*rr/4.8):1;for(let i=0;i<k&&n<PUBLIC.strands;i++){const a=i/k*TAU+ring*.3;ctx.fillStyle=pose.current>.3?'#ffcf6b':'#c47b4a';ctx.beginPath();ctx.arc(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr,2,0,TAU);ctx.fill();n++;}}
    txt(tr(`{0} 根 NbTi 股线`, PUBLIC.strands),w*.6,40);txt(tr('铝合金铠甲'),w*.6,58,'#9aa3a8');txt(tr('股线间流过 4 K 超临界氦'),w*.6,76,'#7fd3ff');txt(tr(`每匝 {0} kA`, fmt(params.kA,1)),w*.6,104,'#ffd166');txt(tr(`× 约 {0} 匝 = {1} MA`, TURNS, fmt(params.kA*TURNS/1000,2)),w*.6,122,'#ffd166');
    return tr('管内电缆导体（CICC）：股线数出自线圈论文；排列为示意');}
  if(mode==='discharge'){const D=pose.discharge,S=section(ctx,w,h,0,{vessel:true});
    // resonance layer where 2 f_ce = 140 GHz (|B| ∝ 1/R), the beam, the cut-off
    const xr=S.X(D.Rres-.05+S.Ra-PUBLIC.R0+.05);ctx.strokeStyle='#ffd166';ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(xr,14);ctx.lineTo(xr,h-12);ctx.stroke();ctx.setLineDash([]);
    ctx.strokeStyle=D.reflected?'#ff5a4f':'#ff8a5b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(w-8,S.cy-6);ctx.lineTo(D.reflected?S.X(S.Ra+.42):Math.max(xr,S.X(S.Ra-.4)),S.cy);ctx.stroke();if(D.reflected){ctx.beginPath();ctx.moveTo(S.X(S.Ra+.42),S.cy);ctx.lineTo(w-8,S.cy+8);ctx.stroke();}
    ctx.lineWidth=1;txt(tr('共振层 2f_ce = 140 GHz'),Math.min(xr+4,w-120),h-18,'#ffd166');txt(`${params.mode} · ${fmt(params.B,2)} T`,10,10,'#8a9a96');txt(D.reflected?tr('密度超过截止：微波被反射'):D.inside?tr(`吸收 {0}%`, fmt(D.absorbed*100,0)):tr('共振层不在等离子体里'),w-10,10,D.reflected||!D.inside?'#ff5a4f':'#9be15d','right');
    return tr('豆形截面：微波在共振层被电子吸收（|B| 近似按 1/R 变化）');}
  if(mode==='divertor'){const S=section(ctx,w,h,0,{islands:true,cfg:params.cfg,vessel:true}),D=pose.discharge;
    const th=0,top=(()=>{let best=[0,-9];for(let i=0;i<120;i++){const t=i/120*TAU,[R,Z]=offset(t,0,VESSEL.d-.06);if(Z>best[1])best=[R,Z];}return best;})();
    ctx.fillStyle='#2b2f33';ctx.fillRect(S.X(top[0])-26,S.Y(top[1])-6,52,6);
    const qmax=D.q,glow=clamp(qmax/PUBLIC.qMax);ctx.fillStyle=`rgba(255,${160-glow*100|0},60,${.3+.7*glow})`;ctx.fillRect(S.X(top[0])-14,S.Y(top[1])-2,8,4);ctx.fillRect(S.X(top[0])+6,S.Y(top[1])-2,8,4);
    if(D.detached){ctx.fillStyle='rgba(180,150,255,.5)';ctx.beginPath();ctx.arc(S.X(top[0]),S.Y(top[1])+14,10,0,TAU);ctx.fill();}
    txt(tr(`峰值 {0} MW/m²`, fmt(qmax,1)),w-10,10,qmax>PUBLIC.qMax?'#ff5a4f':'#9be15d','right');txt(D.detached?tr('已脱靶：辐射带走大部分热量'):tr('附着：热量直接打在靶板上'),10,h-10,D.detached?'#c7b8ff':'#ffb46a');
    return tr('豆形截面：磁岛（青）把热量导到上方靶板（橙为打击点）');}
  return '';
}

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true,logarithmicDepthBuffer:true});}catch(e){$('fallback').hidden=false;document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button,.mode,#focus,#section,.params button,.params input').forEach(b=>b.disabled=true);$('geometry-count').textContent=tr('WebGL 2 不可用');}
if(renderer)init();
function init(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.82;renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();scene.background=new T.Color(0x15191b);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;scene.environment=pmrem.fromEquirectangular(env).texture;scene.environmentIntensity=.95;env.dispose();pmrem.dispose();
  const camera=new T.PerspectiveCamera(32,1,.02,900);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.zoomToCursor=true;controls.minDistance=.3;controls.maxDistance=260;
  scene.add(new T.HemisphereLight(0xeef2f6,0x3a3a40,.55));
  const sun=new T.DirectionalLight(0xfff4e6,1.9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.03;scene.add(sun);scene.add(sun.target);
  const rim=new T.DirectionalLight(0xd8e8ff,.8);rim.position.set(-30,40,-50);scene.add(rim);
  const fill=new T.DirectionalLight(0xffeedd,.5);fill.position.set(20,15,60);scene.add(fill);
  const plasmaLight=new T.PointLight(0xff6fbf,0,14,1.6);scene.add(plasmaLight);
  const mc=createMachine();scene.add(mc.root);
  const flow=createFlow(mc);scene.add(flow.group);
  const hall=createHall();scene.add(hall.root);
  const cmp=createCompare();scene.add(cmp.root);
  scene.fog=new T.Fog(0x15191b,60,180);
  const mctx=$('micro-canvas').getContext('2d');

  let mode='exterior',p=0,playing=false,section_=false,selected='npc',speed=1,raf=0,last=0,settle=0,visible=!document.hidden,inView=true,viewHeight=14,cameraTween=null,dark=false,lastAuto=null,animTime=0;
  const params={...DEFAULT_PARAMS};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anchorP=0,anchorAt=0;const resumeClock=()=>{anchorP=p;anchorAt=performance.now();};
  $('geometry-count').textContent=tr(`{0} 个建模零件 · {1} 个线圈 · {2} 个端口 · {3} 块靶板`, mc.stats.parts.toLocaleString(), mc.stats.npc + mc.stats.planar, mc.stats.ports, mc.stats.divertorEls);
  const labelEls=new Map();
  function request(){settle=24;if(!raf&&visible&&inView)raf=requestAnimationFrame(frame);}
  function resize(){const b=$('viewport').getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;const h=viewHeight*Math.max(1,1.25/camera.aspect);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*camera.position.distanceTo(controls.target))));camera.updateProjectionMatrix();request();}
  const live=()=>playing||!reduced.matches&&['field','coils','discharge','divertor'].includes(mode);
  function frame(now){raf=0;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
    if(!reduced.matches||playing)animTime+=dt*speed;
    if(playing){p=clamp(anchorP+(now-anchorAt)*.001*speed/MODES[mode].duration);if(p===1)setPlaying(false);}
    draw(false);
    if(cameraTween){const t=clamp((now-cameraTween.start)/650),e=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,e);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.targetTo,e);viewHeight=Math.exp(lerp(Math.log(cameraTween.h0),Math.log(cameraTween.h1),e));resize();if(t===1)cameraTween=null;}
    controls.update();hall.crane.visible=camera.position.y<8.2;renderer.render(scene,camera);placeLabels();settle--;
    if((playing||cameraTween||settle>0||live())&&!raf&&visible&&inView)raf=requestAnimationFrame(frame);
  }
  // divertor close-up: camera on the axis at φ = −20°, looking along the vessel at the upper target of module 5
  const DF=mc.divertorFrame(8,44),DIV_EYE=(()=>{const phi=-14*DEG,[R,Z]=axis(phi);return new T.Vector3(...toXYZ(R-.05,phi,Z-.18));})();
  const MOD_C=new T.Vector3(...toXYZ(5.6,-36*DEG,0));
  function autoFrame(pose){
    const a=Math.max(1.25,camera.aspect||1.6),big=(y,h)=>({target:new T.Vector3(0,y,0),h:Math.max(h,h*1.3/a)});
    if(mode==='exterior'){const z=smooth(.6,.92,pose.p);return big(lerp(.2,-.2,z),lerp(17.5,15,z));}
    if(mode==='explode'){const b=big(lerp(.3,2.4,pose.lift.cryo)-1.6*pose.spread,lerp(15,19,Math.max(pose.lift.cryo*.6,pose.spread)));if(pose.layers<=0)return b;
      const t=new T.Vector3(...toXYZ(5.5+EX_SPREAD,-36*DEG,1.1));return {target:b.target.clone().lerp(t,pose.layers),h:lerp(b.h,10.5,pose.layers)};}
    if(mode==='field')return big(0,lerp(14.5,13,pose.surfaces));
    if(mode==='coils'){const b=big(0,13.5);if(pose.zoom<=0)return b;return {target:b.target.clone().lerp(MOD_C,pose.zoom),h:lerp(b.h,6.2,pose.zoom)};}
    if(mode==='discharge')return {target:new T.Vector3(...toXYZ(2.2,-58*DEG,-.4)),h:Math.max(10.5,13/a)};
    if(mode==='divertor')return {target:DF.at.clone(),h:1.7};
    return pose.zoom<.5?{target:new T.Vector3(-3,2.5,0),h:Math.max(30,70/a)}:{target:new T.Vector3((COMPARE_X.w7x+COMPARE_X.iter)/2,3,0),h:Math.max(15,26/a)};
  }
  const EX_SPREAD=2.2;
  const keyOf=a=>a.target.toArray().map(v=>v.toFixed(3)).join()+a.h.toFixed(3);
  function applyAuto(force=false){
    if(lastAuto==='manual'&&!force)return;
    const a=autoFrame(sample(mode,p,params)),key=keyOf(a);
    if(!force&&key===lastAuto)return;lastAuto=key;if(cameraTween)return;
    const dir=camera.position.clone().sub(controls.target).normalize();
    controls.target.copy(a.target);camera.position.copy(a.target).addScaledVector(dir,a.h*2.2);viewHeight=a.h;resize();
  }
  function dirFor(v){
    if(mode==='divertor'&&v==='iso')return DIV_EYE.clone().sub(DF.at).normalize().toArray();
    const iso=mode==='compare'?[0,1,1.1]:mode==='discharge'?[.7,.42,1.25]:mode==='explode'&&sample(mode,p,params).layers>.5?[.95,.32,.15]:mode==='coils'&&sample(mode,p,params).zoom>.5?[.95,.55,.3]:[.75,.48,1.25];
    return ({iso,front:[0,.15,1.8],side:[1.8,.15,.05],top:[.01,1.8,.12],back:[-.4,.25,-1.8]})[v]||iso;
  }
  function aim(v='iso',immediate=false){
    const a=autoFrame(sample(mode,p,params)),end=a.target.clone().add(new T.Vector3(...dirFor(v)).normalize().multiplyScalar(a.h*2.2));
    lastAuto=keyOf(a);
    cameraTween={from:camera.position.clone(),to:end,targetFrom:controls.target.clone(),targetTo:a.target,h0:viewHeight,h1:a.h,start:performance.now()};
    if(immediate||reduced.matches){camera.position.copy(end);controls.target.copy(a.target);viewHeight=a.h;cameraTween=null;resize();}
    document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===v));request();
  }
  function setPlaying(v,explicit=false){playing=v&&(explicit||!reduced.matches);resumeClock();$('play').innerHTML=(playing?'Ⅱ':'▶')+` <span>${playing?tr('暂停演示'):tr('播放演示')}</span>`;$('play').setAttribute('aria-label',playing?tr('暂停动画'):tr('播放动画'));last=0;request();}
  function select(key){selected=key;const s=SYSTEMS[key];$('detail-tag').textContent=s.tag;$('detail-title').textContent=s.title;$('detail-en').textContent=s.en;$('detail-text').textContent=s.text;$('detail-basis').textContent=s.basis;document.querySelectorAll('[data-system]').forEach(b=>{b.classList.toggle('active',b.dataset.system===key);b.setAttribute('aria-pressed',String(b.dataset.system===key));});mc.select(['exterior','explode'].includes(mode)?key:null);request();}
  let readoutKey='',chartKey='',microKey='';
  const cfgName=()=>CONFIGS[params.cfg].name;
  function draw(full=true){
    const pose=sample(mode,p,params),m=MODES[mode];
    // wedges: the pose opens them; the section toggle adds a standing cut in exterior view
    let wc=pose.cut;if(section_&&mode==='exterior'&&p<.27)wc={cryo:80,coils:80,vessel:80};
    const center=mode==='divertor'?-2*DEG:CUT_CENTER,cw=mode==='divertor'?{cryo:44,coils:44,vessel:44}:wc;
    for(const k of ['cryo','coils','vessel'])setWedge(k,cw[k],center);setWedge('flux',pose.surfaces>0?150:0,CUT_CENTER);
    const onMachine=mode!=='compare';mc.root.visible=onMachine;flow.group.visible=onMachine;hall.root.visible=onMachine&&!['divertor'].includes(mode);cmp.root.visible=!onMachine;
    if(mode==='field'||mode==='coils')hall.root.visible=false;hall.platform.visible=mode!=='explode';
    mc.update(pose);
    if(pose.discharge)pose.waterRise=waterRise(pose.discharge.Psol);
    flow.update({mode,pose,time:animTime,params});
    // plasma brightness and divertor glow follow the model
    const D=pose.discharge,tGlow=D?clamp(D.TMK/45):0;
    mc.plasmaMat.color.setHSL(lerp(.92,.85,tGlow),.9,lerp(.55,.7,tGlow));
    plasmaLight.intensity=(mode==='discharge'||mode==='exterior')?pose.glow*(D?(.3+tGlow)*7:5):0;plasmaLight.position.set(...toXYZ(5.5,-50*DEG,0));
    const qGlow=D&&pose.heat?clamp(D.q/PUBLIC.qMax)*pose.heat*(1-.8*(pose.detach||0)):0;mc.mats.cfc.emissive.setRGB(1,.35,.08);mc.mats.cfc.emissiveIntensity=qGlow*1.6;
    // lighting box
    if(mode==='divertor'){sun.position.copy(DF.at).add(new T.Vector3(3,8,5));sun.target.position.copy(DF.at);Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.5,far:30});}
    else if(mode==='compare'){sun.position.set(20,40,30);sun.target.position.set(0,0,0);Object.assign(sun.shadow.camera,{left:-45,right:45,top:20,bottom:-20,near:1,far:150});}
    else{sun.position.set(14,30,22);sun.target.position.set(0,0,0);Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:5,far:80});}
    sun.shadow.camera.updateProjectionMatrix();
    // text
    const phase=m.phases[pose.phase];$('phase').textContent=phase;$('progress-text').textContent=phase;$('progress').value=Math.round(p*1000);$('time').textContent=`${(p*m.duration).toFixed(1).padStart(4,'0')} / ${m.duration.toFixed(1).padStart(4,'0')}`;
    let label=tr('模型状态'),value='—',unit_='',note='',rows=null,title='',foot='',chart=null;
    if(mode==='exterior'){label=tr('等离子体体积');value=PUBLIC.volume;unit_='m³';note=tr(`真实边界积分 {0} m³ · 只有约 {1}–{2} 毫克`, fmt(28.6,1), PUBLIC.plasmaMg[0], PUBLIC.plasmaMg[1]);
      title='Wendelstein 7-X';rows=[[tr('大半径 / 小半径'),`${PUBLIC.R0} m / ${PUBLIC.a} m`],[tr('磁场'),tr(`{0} T（最高 {1} T）`, PUBLIC.B, PUBLIC.Bmax)],[tr('超导线圈'),tr(`{0} 非平面 + {1} 平面`, PUBLIC.npc, PUBLIC.pc)],[tr('外罐直径 × 高'),`${PUBLIC.diameter} m × ${PUBLIC.height} m`],[tr('端口'),tr(`约 {0} 个`, PUBLIC.ports)],[tr('总质量 / 冷质量'),`${PUBLIC.mass} t / ${PUBLIC.coldMass} t`]];foot=tr('IPP、Wikipedia 与 Klinger 报告；高度 4.5 m 与 5.5 m 两种说法，取 4.5 m');}
    if(mode==='explode'){label=tr('拆解进度');unit_='%';value=Math.round(Math.max(pose.lift.cryo,pose.spread,pose.layers)*100);note=tr('5 个相同模块 · 每个由两个半模块组成');
      if(pose.phase>=2){title=tr('一个模块里有');rows=[[tr('非平面线圈'),tr('10 个（5 种 × 2）')],[tr('平面线圈'),tr('4 个（2 种 × 2）')],[tr('偏滤器'),tr('上下各 1 组')],[tr('端口'),tr(`约 {0} 个`, Math.round(PUBLIC.ports/5))],[tr('重量（估算）'),tr(`约 {0} t`, Math.round(PUBLIC.mass/5))]];foot=tr('数量按 50/20/10/254 平均到 5 个模块；单模块重量为本页估算');}}
    if(mode==='field'){const c=CONFIGS[params.cfg],F=pose.field;label=pose.phase===0?tr('1 keV 离子撞墙时间'):tr('边缘旋转变换 ι');
      if(pose.phase===0){value=fmtT(F.loss).split(' ')[0];unit_=fmtT(F.loss).split(' ')[1];note=tr(`漂移 {0} m/s · 回旋半径 {1} mm`, fmt(driftSpeed(params.T*1e3),0), fmt(larmor(params.T*1e3)*1000,1));}
      else{value=fmt(F.iotaE,2);note=`${c.name} · ${c.note}`;}
      title=pose.phase===0?tr('普通圆环磁场'):cfgName();rows=pose.phase===0?[[tr('离子温度'),`${fmt(params.T,1)} keV`],[tr('漂移速度'),`${fmt(driftSpeed(params.T*1e3),0)} m/s`],[tr('撞墙时间'),fmtT(driftLoss(params.T*1e3))],[tr('W7-X 能量约束时间'),tr(`约 {0} s（2018）`, fmt(PUBLIC.record2018.tauE,1))]]
        :[[tr('中心 ι'),fmt(c.iota0,2)],[tr('边缘 ι'),fmt(c.iotaE,2)],[tr('磁岛'),tr(`ι = 5/{0} · {1} 个`, c.m, c.m)],[tr('磁岛位置'),`ρ ≈ ${fmt(islandRho(c),2)}`],[tr('平面线圈电流'),c.planar?tr(`{0}{1}%（示意）`, c.planar>0?'+':'', fmt(c.planar*100,0)):'0']];
      foot=tr('漂移 v = 2T/(qBR)；ι 曲线为接近 W7-X 公开值的示意；磁岛 ι = 5/m');chart='iota';}
    if(mode==='coils'){const af=axisField(params.kA,params.cfg);label=tr('轴上平均磁场');value=fmt(af.mean,2);unit_='T';note=tr(`{0} kA × {1} 匝 · {2}`, fmt(params.kA,1), TURNS, cfgName());
      title=tr('线圈与磁场（本页计算）');rows=[[tr('每个线圈安匝'),`${fmt(params.kA*TURNS/1000,2)} MA`],[tr('豆形截面 |B|'),`${fmt(af.bean,2)} T`],[tr('三角截面 |B|'),`${fmt(af.triangle,2)} T`],[tr('磁镜比'),`${fmt(af.mirror*100,1)}%`],[tr('140 GHz 二次谐波共振'),Math.abs(af.mean-resonanceB())<.06?tr('对上了 ✓'):tr(`需要 {0} T`, fmt(resonanceB(),2))],[tr('线圈温度'),tr(`约 {0} K（液氦）`, PUBLIC.coilK)]];
      foot=tr('毕奥–萨伐尔：70 个线圈中心线，各 72 段；线圈形状为示意，所以场强分布只是近似');chart='axis';}
    if(mode==='discharge'){label=tr('中心温度');value=D.TMK>0?fmt(D.TMK,0):'—';unit_=D.TMK>0?tr('百万度'):'';note=D.reflected?tr('密度超过截止，微波进不去'):!D.inside?tr('共振层不在等离子体里'):tr(`τE {0} s · 储能 {1} MJ`, fmt(D.tau,2), fmt(D.W/1e6,2));
      title=pose.phase<2?tr('准备放电'):tr('一次放电（ISS04 定标）');rows=[[tr('吸收功率'),`${fmt(D.Pabs,1)} / ${fmt(params.P,1)} MW`],[tr('能量约束时间'),`${fmt(D.tau,3)} s`],[tr('三乘积 nTτ'),D.triple>0?`${sci(D.triple,1)} K·s/m³`:'—'],[tr('等离子体质量'),`${fmt(D.mass,1)} mg`],['β',`${fmt(D.beta*100,2)}%`],[tr('偏滤器峰值热流'),`${fmt(D.q,1)} MW/m²${D.detached?tr(' · 脱靶'):''}`]];
      foot=tr('τE 用仿星器 ISS04 经验定标律；中心/平均温度取 2.5；2018 年纪录 6 × 10²⁶ K·s/m³');chart='shot';}
    if(mode==='divertor'){label=tr('靶板峰值热流');value=fmt(D.q,1);unit_='MW/m²';note=D.detached?tr(`已脱靶 · 辐射 {0}%`, fmt(D.fr*100,0)):tr(`附着 · 辐射 {0}%`, fmt(D.fr*100,0));
      title=tr('一组偏滤器');rows=[[tr('进入边缘的功率'),`${fmt(D.Psol,2)} MW`],[tr('辐射掉'),`${fmt(D.fr*100,0)}%`],[tr('设计上限'),`${PUBLIC.qMax} MW/m²`],[tr('冷却水温升（每组）'),`${fmt(pose.waterRise,1)} °C`],[tr('靶板单元'),tr(`{0} 个 / {1} m²`, PUBLIC.targetElements, PUBLIC.divertorArea)]];
      foot=tr('10 MW/m²、890 个单元、25 m² 有依据；湿润面积、辐射份额与水流量为示意');chart='div';}
    if(mode==='compare'){label=tr('等离子体体积');value='30 → 830';unit_='m³';note=tr('W7-X 与 ITER 大半径相近，体积差约 28 倍');
      title=tr('同比例对比');rows=MACHINES.map(k=>[k.short,`${k.kind} · ${k.V} m³ · ${k.B} T`]).concat([[tr('ITER 等离子体电流'),tr('15 MA（W7-X 不需要）')]]);foot=tr('LHD、JET、ITER 数据按官方与 Wikipedia 常用值，未逐条核对一手文献');}
    $('readout').hidden=!rows;if(rows){const key=title+rows.join();if(key!==readoutKey){readoutKey=key;$('readout-title').textContent=title;$('readout-rows').innerHTML=rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');$('readout-foot').textContent=foot;}}
    $('state-label').textContent=label;$('state-value').innerHTML=`${value} <small>${unit_}</small>`;$('state-note').textContent=note;
    $('chart').hidden=!chart;
    const ck=chart+JSON.stringify(params)+(chart==='div'?pose.phase:'');if(chart&&ck!==chartKey){chartKey=ck;$('chart').innerHTML=chart==='iota'?iotaChart(params.cfg):chart==='axis'?axisChart(params.kA,params.cfg):chart==='shot'?shotChart(params):divChart(params,D?Math.max(params.n19,p>.5&&p<.75?11:0):params.n19);}
    const pm={field:['cfg-seg','t-wrap'],coils:['cfg-seg','ka-wrap'],discharge:['p-wrap','n-wrap','b-wrap','mode-seg'],divertor:['p-wrap','n-wrap']};
    $('params').hidden=!pm[mode];for(const ids of Object.values(pm))for(const id of ids)$(id).hidden=!pm[mode]?.includes(id);
    const microOn=['field','coils','discharge','divertor'].includes(mode);$('micro').hidden=!microOn;
    if(microOn){const mk=mode+pose.phase+p.toFixed(mode==='field'&&pose.phase===0?3:2)+JSON.stringify(params);if(mk!==microKey){microKey=mk;$('micro-cap').textContent=drawMicro(mctx,300,190,mode,pose,params);}}
    const titles={exterior:m.phases,explode:m.phases,field:m.phases,coils:m.phases,discharge:m.phases,divertor:m.phases,compare:m.phases};
    $('scene-title').textContent=titles[mode][pose.phase];
    if(full){applyAuto();request();}else applyAuto();
  }
  const W=(R,phi,Z)=>new T.Vector3(...toXYZ(R,phi,Z));
  function placeLabels(){
    const box=$('viewport').getBoundingClientRect(),want=[],pose=sample(mode,p,params),narrow=box.width<700;
    if(mode==='exterior'){const ph=pose.phase;
      if(ph===0){want.push({id:'cryo',text:tr(`外真空罐 · 约 {0} 个端口`, PUBLIC.ports),pos:mc.anchor.cryo(),kind:'sel'},{id:'he',text:tr('液氦管与电源母线'),pos:mc.anchor.cryoplant()});if(!narrow)want.push({id:'ecrh',text:tr('140 GHz 微波通道'),pos:mc.anchor.heating()},{id:'man',text:tr('1.8 米'),pos:hall.person.position.clone().add(new T.Vector3(0,2.1,0))});}
      if(ph===1){want.push({id:'npc',text:tr('非平面超导线圈 ×50'),pos:mc.anchor.npc(),kind:'sel'},{id:'pc',text:tr('平面线圈 ×20'),pos:mc.anchor.planar()});}
      if(ph>=2){want.push({id:'vs',text:tr('等离子体容器'),pos:mc.anchor.vessel()},{id:'dv',text:tr('偏滤器'),pos:mc.anchor.divertor()});}
      if(ph===3)want.push({id:'pl',text:tr('等离子体 · 豆形与三角形截面'),pos:mc.anchor.plasma(),kind:'sel'});}
    if(mode==='explode'&&pose.labels>.02)for(const k of ['planar','npc','ring','vessel','divertor','plasma'])if(!narrow||['npc','vessel','plasma'].includes(k))want.push({id:'x'+k,text:SYSTEMS[k].title,pos:mc.anchor[k](),op:pose.labels,kind:k===selected?'sel':''});
    if(mode==='field'){const c=CONFIGS[params.cfg];if(pose.phase===0)want.push({id:'t',text:tr('普通圆环：磁力线不扭'),pos:W(PUBLIC.R0,-50*DEG,PUBLIC.a+.3),kind:'sel'});
      if(pose.phase===1)want.push({id:'l',text:tr(`磁力线：绕一圈转 {0} 圈`, fmt(iota(1,c),2)),pos:W(...(()=>{const [R,Z]=boundary(1.2,-48*DEG);return [R,-48*DEG,Z+.2];})()),kind:'sel'});
      if(pose.phase===2)want.push({id:'s',text:tr('嵌套磁面'),pos:W(...(()=>{const [R,Z]=boundary(1.4,-30*DEG);return [R,-30*DEG,Z];})()),kind:'sel'});
      if(pose.phase===3)want.push({id:'i',text:tr(`边缘磁岛 ×{0}`, c.m),pos:W(...(()=>{const [R,Z]=surface(islandRho(c),.6,-40*DEG);return [R,-40*DEG,Z+.15];})()),kind:'sel'});}
    if(mode==='coils'){if(pose.coilColor>.3){want.push({id:'npc',text:tr('5 种非平面线圈（颜色区分）'),pos:mc.anchor.npc(),kind:'sel'},{id:'pc',text:tr('平面线圈 A / B'),pos:mc.anchor.planar()});}
      if(pose.bmap>.3)want.push({id:'b',text:tr(`|B| 强处（豆形截面）`),pos:W(...(()=>{const [R,Z]=boundary(.3,-72*DEG);return [R,-72*DEG,Z+.3];})()),kind:'sel'},{id:'b2',text:tr('|B| 弱处（三角截面）'),pos:W(...(()=>{const [R,Z]=boundary(.3,-36*DEG);return [R,-36*DEG,Z+.3];})())});}
    if(mode==='discharge'){if(pose.beams>.1&&!narrow)want.push({id:'beam',text:tr('140 GHz 微波束'),pos:mc.launchers.find(l=>!l.nbi).pos.clone().lerp(new T.Vector3(...toXYZ(5.6,0,0)),.4)});
      if(pose.pellets>.1)want.push({id:'pel',text:tr(`冰丸（每颗约 {0} 个氢原子）`, sci(pelletAtoms(),1)),pos:flow.pelletInj.from.clone(),kind:'sel'});
      if(pose.heat>.1)want.push({id:'dv',text:tr('热量流向偏滤器'),pos:mc.anchor.divertor()});}
    if(mode==='divertor')want.push({id:'tg',text:tr(`靶板 · {0} MW/m²`, fmt(pose.discharge.q,1)),pos:DF.at.clone().addScaledVector(DF.inward,.15),kind:'sel'});
    if(mode==='compare')cmp.anchors().forEach((a,i)=>{if(!narrow||i!==4)want.push({id:'k'+i,text:a.text,pos:a.pos,kind:a.kind});});
    const ids=new Set(want.map(w=>w.id));
    for(const [id,el] of labelEls)if(!ids.has(id)){el.remove();labelEls.delete(id);}
    for(const w of want){let el=labelEls.get(w.id);if(!el){el=document.createElement('span');el.className='tag';$('labels').append(el);labelEls.set(w.id,el);}
      const v=w.pos.clone().project(camera),rawX=(v.x+1)/2*box.width,x=Math.min(rawX,box.width-(el.offsetWidth||90)-16),y=(1-v.y)/2*box.height,on=v.z<1&&rawX>-40&&rawX<box.width+40&&y>-20&&y<box.height+20;
      if(el.textContent!==w.text)el.textContent=w.text;el.dataset.kind=w.kind||'';el.style.opacity=on?(w.op??1):0;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.dataset.x=x;el.dataset.y=y;}
    const els=[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>({e,x:+e.dataset.x,y:+e.dataset.y,w:e.offsetWidth,h:e.offsetHeight})).sort((a,b)=>a.y-b.y);
    for(let i=1;i<els.length;i++)for(let j=0;j<i;j++){const a=els[j],b=els[i];if(Math.abs(a.x-b.x)<Math.max(a.w,b.w)&&b.y-a.y<a.h+4){b.y=a.y+a.h+4;b.e.style.transform=`translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;}}
  }
  const notes={exterior:tr('外形按实拍照片 · 尺寸按公开数据 · 端口位置示意'),explode:tr('分离距离为示意 · 点击部件查看说明'),field:tr('等离子体外形有依据 · 内层磁面与 ι 曲线为示意'),coils:tr('线圈数与电流有依据 · 线圈形状为示意'),discharge:tr('定标律有依据 · 温度剖面与吸收率为示意'),divertor:tr('靶板数与上限有依据 · 热流分布为示意'),compare:tr('按同一比例 · 只画等离子体')};
  function switchMode(key,progress,autoplay=false){setPlaying(false);mode=key;p=progress??0;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===key);b.setAttribute('aria-pressed',String(b.dataset.mode===key));});$('mode-text').textContent=MODES[key].text;
    $('scene-kicker').textContent=MODES[key].en+' / WENDELSTEIN 7-X';document.querySelector('.stage-wrap').dataset.mode=key;$('scene-note').textContent=notes[key];
    $('section').disabled=key!=='exterior';$('section').checked=section_;
    select(selected);draw();aim('iso',true);if(autoplay){if(matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});setPlaying(true);}}
  function focus(key){const far=['cryo','shield','heating','cryoplant'].includes(key);if(mode!=='explode')switchMode('explode',far?.3:1);else{setPlaying(false);p=far?.3:1;draw();aim('iso');}select(key);request();}
  function setParams(next){Object.assign(params,next);
    for(const [sel,k] of [['[data-cfg]','cfg'],['[data-ecmode]','mode']])document.querySelectorAll(sel).forEach(b=>{const on=b.dataset[k==='cfg'?'cfg':'ecmode']===params[k];b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
    const set=(id,v,txt)=>{$(id).value=v;$(id+'-value').textContent=txt;};
    set('temp',params.T,fmt(params.T,1));set('ka',params.kA,fmt(params.kA,1));set('pw',params.P,fmt(params.P,1));set('dens',params.n19,fmt(params.n19,1));set('bt',params.B,fmt(params.B,2));draw();}
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode,0,true));document.querySelectorAll('[data-system]').forEach(b=>b.onclick=()=>select(b.dataset.system));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>aim(b.dataset.view));
  document.querySelectorAll('[data-cfg]').forEach(b=>b.onclick=()=>setParams({cfg:b.dataset.cfg}));document.querySelectorAll('[data-ecmode]').forEach(b=>b.onclick=()=>setParams({mode:b.dataset.ecmode}));
  for(const [id,k] of [['temp','T'],['ka','kA'],['pw','P'],['dens','n19'],['bt','B']])$(id).oninput=e=>setParams({[k]:+e.target.value});
  $('play').onclick=()=>{if(p>=1){p=0;draw();}setPlaying(!playing,true);};$('reset').onclick=()=>{p=0;setPlaying(false);draw();};$('progress').oninput=e=>{setPlaying(false);p=Number(e.target.value)/1000;draw();};$('speed').onchange=e=>{resumeClock();speed=Number(e.target.value);};
  $('section').onchange=e=>{section_=e.target.checked;draw();};$('focus').onclick=()=>focus(selected);$('fit').onclick=()=>aim('iso');
  $('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);request();};
  $('viewport').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key))e.preventDefault();if(e.key===' '){if(p>=1)p=0;setPlaying(!playing,true);}if(e.key==='Escape')setPlaying(false);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){setPlaying(false);p=clamp(p+(e.key==='ArrowRight'?.025:-.025));draw();}if(e.key==='Home'||e.key==='End'){setPlaying(false);p=e.key==='Home'?0:1;draw();}};
  controls.addEventListener('change',request);controls.addEventListener('start',()=>{cameraTween=null;request();});
  const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
  const ray=new T.Raycaster(),ndc=(cx,cy)=>{const b=renderer.domElement.getBoundingClientRect();return new T.Vector2((cx-b.left)/b.width*2-1,-(cy-b.top)/b.height*2+1);};
  // picking ignores clipping, so drop hits in a removed wedge
  const wedgeOf=sys=>['cryo','shield','heating','cryoplant'].includes(sys)?'cryo':['npc','planar','ring'].includes(sys)?'coils':['vessel','divertor'].includes(sys)?'vessel':null;
  const keep=h=>{const w=wedgeOf(h.object.userData.system);return !w||!cutAway(w,h.point);};
  const hits=(cx,cy)=>{ray.setFromCamera(ndc(cx,cy),camera);return ray.intersectObjects(mc.pickable.filter(vis),false).filter(keep);};
  let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>pointerStart=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(mode==='compare'||!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;const hit=hits(e.clientX,e.clientY)[0];if(hit?.object.userData.system)select(hit.object.userData.system);});
  document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}});new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;if(!inView){cancelAnimationFrame(raf);raf=0;last=0;}else{resumeClock();request();}}).observe($('viewport'));
  reduced.addEventListener('change',()=>{if(reduced.matches)setPlaying(false);request();});new ResizeObserver(resize).observe($('viewport'));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);$('fallback').hidden=false;});
  function state(){const pose=sample(mode,p,params);return {mode,progress:p,playing,section:section_,selected,params:{...params},pose,camera:camera.position.toArray(),target:controls.target.toArray(),viewHeight,stats:{...mc.stats,flow:flow.counts,compare:cmp.stats},render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},reduced:reduced.matches,inView,
    wedges:Object.fromEntries(Object.entries(WEDGES).map(([k,w])=>[k,w.width])),
    visible:{machine:mc.root.visible,compare:cmp.root.visible,hall:hall.root.visible,beams:flow.beams.visible,islands:flow.islands.visible,bmap:flow.bmap.visible,torus:flow.torus.visible,cryo:mc.modules[0].L.cryo.visible},labels:[...labelEls.values()].filter(e=>+e.style.opacity>0).map(e=>e.textContent)};}
  window.wendelstein={set:(m,t)=>switchMode(m,t),state,view:v=>aim(v,true),select,focus,params:setParams,section:v=>{$('section').checked=v;$('section').onchange({target:{checked:v}});},
    bounds:()=>{mc.root.updateMatrixWorld(true);const b=new T.Box3();mc.root.traverse(o=>{if(o.isMesh&&vis(o))b.union(new T.Box3().setFromObject(o,true));});return {min:b.min.toArray(),max:b.max.toArray()};},
    pick:(cx,cy)=>hits(cx,cy).slice(0,3).map(h=>({system:h.object.userData.system,point:h.point.toArray().map(v=>+v.toFixed(2))})),
    project:point=>{const b=renderer.domElement.getBoundingClientRect(),v=new T.Vector3(...point).project(camera);return [b.x+(v.x+1)*b.width/2,b.y+(1-v.y)*b.height/2];},
    captureCover:()=>{const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio(),oldCam=camera.clone(),oldMode=mode,oldP=p;
      mode='discharge';p=.62;draw();mc.select(null);hall.platform.visible=false;labelEls.forEach(e=>e.style.opacity=0);
      camera.position.set(9.6,5.4,13.8);camera.lookAt(1.4,-.9,-1.4);camera.aspect=3840/1800;camera.fov=34;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);hall.crane.visible=camera.position.y<8.2;renderer.render(scene,camera);const data=renderer.domElement.toDataURL('image/webp',.97);
      camera.copy(oldCam);mode=oldMode;p=oldP;select(selected);renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);draw();resize();return {width:3840,height:1800,data};}};
  setParams({});switchMode('exterior',.05);select('npc');resize();request();
}
