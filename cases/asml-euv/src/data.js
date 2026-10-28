import { tr } from './i18n.js';
// Pure model for the ASML EUV case: public figures, the reconstructed layout and light path,
// the light budget, a throughput model, resolution and photon statistics, the tin-droplet
// timeline and the scan sequence. No Three.js or DOM here — page, readouts and tests share it.
export const TAU=Math.PI*2;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
const H=6.62607015e-34,C=299792458,EV=1.602176634e-19;

// Public figures. Sources are numbered in REFERENCES.md.
export const PUBLIC=Object.freeze({
  // ASML product pages and High-NA story [1][2]
  lambda:13.5, naNXE:.33, naEXE:.55, cdNXE:13, cdEXE:8, cdDUV:38, lambdaDUV:193, naDUV:1.35,
  wphNXE:220, doseNXE:30, wphEXE5000:185, wphEXE5200:175, doseEXE5200:50, wphDUV:295,
  mag:4, magEXE:[4,8], field:[26,33], fieldEXE:[26,16.5], shots:96,
  stageWaferNXE:4, stageReticleNXE:8, stageWaferEXE:8, stageReticleEXE:32,
  overlayNXE:1.1, overlayEXE:.7,
  // ASML "hot machines" [3]
  dropletRate:50000, dropletSpeed:70, plasmaK:500000, waferStageHz:20000, handlerUm:25, handlerMK:2,
  // Wikipedia: Extreme ultraviolet lithography [4]
  dropletUm:25, laserUm:10.6, ce:.055, powerIF:250, powerHighNA:500, h2Pa:[1,10], reflect:.7,
  priceNXE:200, priceEXE:380, massNXE:180, containersNXE:40, planesNXE:3, electricKW:1310,
  // Intel newsroom [5]; ZEISS [6]; TRUMPF [7]
  massEXE:150, cratesEXE:250, containersEXE:43, trucksEXE:20, zeissPOBt:12, zeissPOBparts:40000, zeissILLt:6,
  laserKW:40, laserStages:5, laserGain:10000,
  // press [8]
  parts:100000, cables:3000, hoseKm:2, suppliers:5000
});

// ---------- reconstructed layout (m) ----------
// Floor at y = 0. Scanner runs along x: wafer handler at −x, source module at +x; front is +z.
// Proportions follow ASML's NXE:3800E render and the NXE:3400B cutaway; absolute size is estimated.
export const BOX=Object.freeze({x0:-4.3,x1:4.3,z0:-1.6,z1:1.6,h:3.3,srcX:1.9,srcH:2.95,bayX:-3.05,seam:1.78});
export const CUT_Z=.3; // the section view removes everything in front of z = 0.3

// Light path in the z = 0 plane. Layout follows ASML's official cutaway: source low at the right,
// illuminator rising to the reticle at the top, a six-mirror projection zig-zag down to the wafer.
// Positions are the page's reconstruction, not Zeiss design data.
export const P0=Object.freeze([3.05,.95]);   // plasma (collector's first focus)
export const IF=Object.freeze([2.05,1.62]);  // intermediate focus (second focus)
export const RETICLE_Y=2.74, WAFER_Y=1.3;
export const OPTICS=Object.freeze([
  {key:'if',title:tr('中间焦点'),en:'INTERMEDIATE FOCUS',at:IF,r:.012,kind:'focus'},
  {key:'ff',title:tr('场分面镜'),en:'FIELD FACET MIRROR',at:[1.40,2.50],r:.16,kind:'facet',sys:'illuminator'},
  {key:'pf',title:tr('光瞳分面镜'),en:'PUPIL FACET MIRROR',at:[.80,1.72],r:.15,kind:'facet',sys:'illuminator'},
  {key:'g1',title:tr('聚光镜 1'),en:'CONDENSER 1',at:[.42,2.42],r:.1,kind:'mirror',sys:'illuminator'},
  {key:'g2',title:tr('掠入射镜'),en:'GRAZING MIRROR',at:[.06,2.17],r:.06,kind:'mirror',sys:'illuminator'},
  {key:'mask',title:tr('掩模'),en:'RETICLE',at:[0,RETICLE_Y],r:.076,kind:'mask',sys:'reticle'},
  {key:'m1',title:'M1',en:'M1',at:[-.083,1.954],r:.11,kind:'mirror',sys:'pob'},
  {key:'m2',title:'M2',en:'M2',at:[-.42,2.52],r:.14,kind:'mirror',sys:'pob'},
  {key:'m3',title:'M3',en:'M3',at:[-.78,1.92],r:.115,kind:'mirror',sys:'pob'},
  {key:'m4',title:'M4',en:'M4',at:[-1.08,2.45],r:.15,kind:'mirror',sys:'pob'},
  {key:'m5',title:'M5',en:'M5',at:[-1.02,1.50],r:.125,kind:'mirror',sys:'pob'},
  {key:'m6',title:'M6',en:'M6',at:[-.36,1.9],r:.155,kind:'mirror',sys:'pob'},
  {key:'wafer',title:tr('晶圆'),en:'WAFER',at:[-.58,WAFER_Y],r:.15,kind:'wafer',sys:'wafer'}
]);
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],len=a=>Math.hypot(a[0],a[1]),norm=a=>{const l=len(a);return [a[0]/l,a[1]/l];},dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
// Every mirror's normal bisects the directions to its neighbours: the law of reflection by construction.
export const MIRRORS=OPTICS.map((o,i)=>{
  if(i===0||i===OPTICS.length-1)return {...o,normal:null};
  const a=norm(sub(OPTICS[i-1].at,o.at)),b=norm(sub(OPTICS[i+1].at,o.at)),n=norm([a[0]+b[0],a[1]+b[1]]);
  return {...o,normal:n,incidence:Math.acos(clamp(dot(a,n),-1,1))*180/Math.PI};
});
export const reflections=na=>4+1+(na>.4?8:6); // illuminator 4 + mask + projection optics
export const chiefRayDeg=()=>MIRRORS.find(m=>m.key==='mask').incidence;

// Ellipsoidal collector: foci at the plasma and at IF. r(φ) from the plasma, φ measured from −axis.
export const COLLECTOR=(()=>{
  const d=sub(IF,P0),c=len(d)/2,back=.25,a=c+back,b=Math.sqrt(a*a-c*c);
  return Object.freeze({axis:norm(d),a,b,c,back,phi0:.16,phi1:1.22});
})();
export function collectorPoint(phi){const {a,b,c,axis}=COLLECTOR,r=b*b/(a+c*Math.cos(phi));return {r,axial:-r*Math.cos(phi),radial:r*Math.sin(phi),xy:[P0[0]-axis[0]*r*Math.cos(phi)-axis[1]*r*Math.sin(phi),P0[1]-axis[1]*r*Math.cos(phi)+axis[0]*r*Math.sin(phi)]};}
export const collectorRadius=()=>collectorPoint(COLLECTOR.phi1).radial;
// Droplets cross the plasma point perpendicular to the collector axis (schematic direction).
export const DROPLET_DIR=Object.freeze([-COLLECTOR.axis[1],COLLECTOR.axis[0]].map(v=>-v));
// The CO2 beam comes up from the sub-fab and enters through the collector's central hole.
export const LASER=Object.freeze({x:3.757,floor:-.6,subfab:-5,entry:[P0[0]-COLLECTOR.axis[0]*.85,P0[1]-COLLECTOR.axis[1]*.85]});

// Wafer stage: two chucks, one under the lens (expose), one under the alignment sensors (measure).
export const STAGE=Object.freeze({expose:[-.58,0],measure:[-2.15,0],top:1.12,chuckH:.17,waferR:.15});

// ---------- light budget ----------
export function lightBudget(powerIF=PUBLIC.powerIF,na=PUBLIC.naNXE,R=PUBLIC.reflect){
  const names=[tr('中间焦点'),tr('场分面镜'),tr('光瞳分面镜'),tr('聚光镜'),tr('掠入射镜'),tr('掩模')],n=reflections(na),out=[];let p=powerIF;
  out.push({key:'if',title:names[0],power:p});
  for(let i=1;i<=n;i++){p*=R;out.push({key:i<=5?OPTICS[i].key:'m'+(i-5),title:i<=5?names[i]:tr(`投影镜 M{0}`, i-5),power:p});}
  return {stations:out,wafer:p,transmission:p/powerIF};
}

// ---------- throughput model ----------
// One wafer = N fields, each scanned at the dose-limited speed (capped by the stage), plus a per-field
// step-and-settle time; the wafer swap mostly hides behind the other chuck (dual stage).
// Slit, speed cap and swap time are model choices; the step time is calibrated so the NXE:3800E
// reproduces ASML's 220 wafers/hour at 30 mJ/cm² with the 250 W source.
export const WAFER_MM=300, EDGE_MM=3;
export function fieldGrid(fw=PUBLIC.field[0],fl=PUBLIC.field[1]){
  // field grid centred on the wafer along the scan, offset by half a field across it; keep every field
  // that touches the usable wafer (3 mm edge exclusion) — this layout gives ASML's 96 shots
  const R=WAFER_MM/2-EDGE_MM,cells=[];
  for(let i=-10;i<=10;i++)for(let j=-8;j<=8;j++){const u=i*fl,v=(j+.5)*fw,dx=Math.max(Math.abs(u)-fl/2,0),dy=Math.max(Math.abs(v)-fw/2,0);if(Math.hypot(dx,dy)<R)cells.push({u,v,i,j});}
  // serpentine order: rows along v, alternate scan direction
  const rows=[...new Set(cells.map(c=>c.j))].sort((a,b)=>a-b),order=[];
  rows.forEach((j,k)=>{const row=cells.filter(c=>c.j===j).sort((a,b)=>a.i-b.i);if(k%2)row.reverse();row.forEach((c,n)=>order.push({...c,dir:(order.length%2)?-1:1}));});
  return order;
}
export const FIELDS_NXE=fieldGrid();
export const FIELDS_EXE=fieldGrid(PUBLIC.fieldEXE[0],PUBLIC.fieldEXE[1]);
export const SCAN=Object.freeze({slitMM:2,vMax:.8,swap:1.2});
const exposureTime=(powerIF,dose,na)=>{
  const exe=na>.4,f=exe?PUBLIC.fieldEXE:PUBLIC.field,Pw=lightBudget(powerIF,na).wafer,area=f[0]*f[1]/100; // cm²
  const tDose=dose*1e-3*area*((f[1]+SCAN.slitMM)/f[1])/Pw,tStage=(f[1]+SCAN.slitMM)/1000/SCAN.vMax;
  return {t:Math.max(tDose,tStage),limited:tDose<tStage?'stage':'dose',Pw};
};
// Calibrated per-field step time for the NXE; the EXE's 2× faster wafer stage cuts it by √2 (t ∝ 1/√a).
export const STEP=(()=>{const t=3600/PUBLIC.wphNXE,{t:te}=exposureTime(PUBLIC.powerIF,PUBLIC.doseNXE,PUBLIC.naNXE);return (t-SCAN.swap)/FIELDS_NXE.length-te;})();
export function throughput(powerIF=PUBLIC.powerIF,dose=PUBLIC.doseNXE,na=PUBLIC.naNXE){
  const exe=na>.4,N=(exe?FIELDS_EXE:FIELDS_NXE).length,e=exposureTime(powerIF,dose,na),step=exe?STEP/Math.SQRT2:STEP;
  const tField=e.t+step,tWafer=N*tField+SCAN.swap;
  return {fields:N,tExpose:e.t,tStep:step,tField,tWafer,wph:3600/tWafer,limited:e.limited,powerWafer:e.Pw,vWafer:((exe?PUBLIC.fieldEXE[1]:PUBLIC.field[1])+SCAN.slitMM)/1000/e.t};
}
// Source power the model needs to reach a target throughput (bisection).
export function powerFor(wph,dose,na){let lo=10,hi=5000;for(let i=0;i<60;i++){const m=(lo+hi)/2;throughput(m,dose,na).wph<wph?lo=m:hi=m;}return (lo+hi)/2;}

// ---------- resolution and photons ----------
// Rayleigh: CD = k1·λ/NA. k1 is calibrated on ASML's 13 nm at NA 0.33; depth of focus ≈ λ/NA² (k2 = 1, schematic).
export const K1=PUBLIC.cdNXE*PUBLIC.naNXE/PUBLIC.lambda;
export const cd=(lambda,na,k1=K1)=>k1*lambda/na;
export const dof=(lambda,na)=>lambda/(na*na);
export const photonEV=lambda=>H*C/(lambda*1e-9)/EV;
// Photons landing in one CD × CD square at a dose (mJ/cm²), and the shot-noise spread 1/√N.
export function photons(dose,lambda,na){const E=H*C/(lambda*1e-9),perNm2=dose*1e-3/1e14/E,c=cd(lambda,na),n=perNm2*c*c;return {perNm2,cd:c,n,noise:1/Math.sqrt(n)};}

// ---------- tin droplet timeline (schematic timings, public rate/speed/size) ----------
export const DROP=Object.freeze({period:1e6/PUBLIC.dropletRate,spacingMM:PUBLIC.dropletSpeed/PUBLIC.dropletRate*1000,mainDelay:2.5,pancakeUm:320,mainNs:25,euvNs:60,magnify:1000});
// p ∈ [0,1] maps to time in µs with three zoomed segments so nanoseconds and microseconds both show.
export function dropTime(p){
  p=clamp(p);
  if(p<.22)return lerp(-6,0,p/.22);
  if(p<.5)return lerp(0,DROP.mainDelay,(p-.22)/.28);
  if(p<.74)return DROP.mainDelay+lerp(0,.12,(p-.5)/.24);
  return lerp(DROP.mainDelay+.12,DROP.period,(p-.74)/.26);
}
export function dropletState(t){
  const D=DROP,tm=t-D.mainDelay;
  const pre=t>=0&&t<.015?1:0,main=tm>=0&&tm<D.mainNs/1000?1:0;
  // target shape: sphere → expanding pancake → gone into plasma
  const flat=t<0?0:smooth(0,D.mainDelay,t),diam=lerp(PUBLIC.dropletUm,D.pancakeUm,Math.pow(flat,.8)),thick=PUBLIC.dropletUm*Math.pow(PUBLIC.dropletUm/diam,2)*1.5;
  const plasma=tm<0?0:tm<.03?smooth(0,.008,tm):Math.exp(-(tm-.03)/.035);
  const euv=tm<0?0:tm<.06?smooth(0,.015,tm)*(1-smooth(.045,.08,tm)):0;
  const target=tm<.01?1:0,debris=tm<.02?0:Math.exp(-(tm-.02)/2);
  const pos=PUBLIC.dropletSpeed*t; // µm travelled since the pre-pulse (m/s × µs = µm)
  const next=Math.max(0,t-(D.period-6)); // the following droplet entering view
  const phase=t<0?0:t<.1?1:t<D.mainDelay?2:tm<.06?3:tm<.2?4:5;
  return {t,pre,main,flat,diam,thick,plasma,euv,target,debris,pos,next,phase,label:[tr('锡滴飞来'),tr('预脉冲击中'),tr('压成薄饼、摊开'),tr('主脉冲：等离子体'),tr('发出极紫外光'),tr('下一颗锡滴')][phase]};
}

// ---------- scan sequence for one wafer, in real time ----------
export function scanState(t,powerIF=PUBLIC.powerIF,dose=PUBLIC.doseNXE){
  const th=throughput(powerIF,dose,PUBLIC.naNXE),F=FIELDS_NXE,N=F.length,tExp=N*th.tField;
  if(t>=tExp){const k=smooth(tExp,th.tWafer,t);return {t,done:N,field:N-1,active:false,swap:k,wafer:[0,0],reticle:0,scanning:false,th,phase:2};}
  const idx=Math.min(N-1,Math.floor(t/th.tField)),local=t-idx*th.tField,f=F[idx];
  const L=PUBLIC.field[1]+SCAN.slitMM;let u;
  // during exposure the wafer moves at constant speed under the slit; during the step it glides to the next start
  if(local<th.tExpose){const s=local/th.tExpose;u=f.u-f.dir*(L/2)+f.dir*L*s;}
  else{const nx=F[Math.min(N-1,idx+1)],end=f.u+f.dir*L/2,start=nx.u-nx.dir*L/2,k=smooth(0,1,(local-th.tExpose)/th.tStep);u=lerp(end,start,k);}
  const vOf=idx<N-1?F[idx+1].v:f.v,v=local<th.tExpose?f.v:lerp(f.v,vOf,smooth(0,1,(local-th.tExpose)/th.tStep));
  const scanning=local<th.tExpose,slitPos=u-f.u;
  return {t,done:idx+(scanning?(local/th.tExpose):1),field:idx,active:true,swap:0,
    wafer:[u,v],          // field point under the slit, mm on the wafer
    reticle:-slitPos*PUBLIC.mag, // reticle moves 4× and opposite
    scanning,th,phase:scanning?1:0,dir:f.dir};
}

// Chuck positions [x, z] in scene metres: the exposing chuck carries the field point under the slit;
// at the swap both chucks trade places on arcs that pass each other front and back.
export function chuckPositions(s){
  const E=STAGE.expose,M=STAGE.measure,k=s.swap,arc=Math.sin(k*Math.PI);
  return [[lerp(E[0]-s.wafer[0]/1000,M[0],k),-.5*arc+(1-k)*(-s.wafer[1]/1000)],[lerp(M[0]+.06*Math.sin(s.t*2.1)*(1-k),E[0],k),.2*arc+.05*Math.cos(s.t*1.7)*(1-k)]];
}
export const CHUCK_HALF=.26;

// ---------- modes ----------
export const MODES={
  exterior:{title:tr('外观'),en:'EXTERIOR',duration:12,phases:[tr('整机：一排白色柜子'),tr('打开前面板'),tr('楼下机房：二氧化碳激光器')],text:tr('ASML 官方渲染图里的 NXE:3800E 就是一排白色立柜：左端是晶圆进出口，中间是主机，右端低一截的是光源。一切都在真空里进行，所以柜门背后是层层腔体。最大的激光器不在这层，在楼下的机房里。')},
  explode:{title:tr('拆解'),en:'EXPLODE',duration:9,phases:[tr('整机'),tr('光源与照明分开'),tr('掩模、物镜、工件台分开'),tr('八个系统')],text:tr('从右到左拆开：锡滴光源和收集镜、楼下的二氧化碳激光器、照明系统、顶部的掩模台、中间的投影物镜、底部的双工件台、左端的晶圆传输，以及把它们托住的机架、真空腔和电控柜。')},
  light:{title:tr('光的旅程'),en:'LIGHT PATH',duration:14,phases:[tr('锡等离子体发光'),tr('收集镜聚到中间焦点'),tr('照明系统把光整形'),tr('掩模把图案反射下来'),tr('六面镜子缩小 4 倍'),tr('落到晶圆上')],text:tr('跟着一束 13.5 纳米的光走一遍。它在真空里被 11 面镜子反射，每面只反射约七成。从中间焦点的 250 瓦出发，到晶圆上只剩约 5 瓦——这就是 EUV 需要那么强光源的原因。')},
  source:{title:tr('锡滴光源'),en:'TIN DROPLET SOURCE',duration:12,phases:[tr('锡滴飞来'),tr('预脉冲击中'),tr('压成薄饼、摊开'),tr('主脉冲：等离子体'),tr('发出极紫外光'),tr('下一颗锡滴')],text:tr('每秒 5 万颗直径约 25 微米的锡滴，以 70 米/秒飞过焦点。激光先打一枪把它压成薄饼，几微秒后主脉冲把薄饼加热到约 50 万开尔文，变成发出 13.5 纳米光的等离子体。画面放大 1000 倍，时间按段慢放。')},
  scan:{title:tr('扫描曝光'),en:'SCAN & STEP',duration:16.4,phases:[tr('步进到下一个场'),tr('扫描：掩模 4 倍速反向'),tr('换台：两片晶圆交换')],text:tr('一片晶圆约 96 个曝光场，每个场都是一次扫描：掩模以 4 倍速度反向移动，晶圆在一条窄缝下匀速通过。另一个工件台同时在测量下一片晶圆。这段动画按真实时间播放：一片晶圆约 16 秒，就是官方的每小时 220 片。')},
  lab:{title:tr('分辨率实验'),en:'RESOLUTION LAB',duration:10,phases:[tr('一片晶圆'),tr('一颗芯片'),tr('一块电路'),tr('最细的线')],text:tr('分辨率 = k₁ · 波长 / 数值孔径。切换 0.33 和 0.55 数值孔径，调节剂量和光源功率，看线宽、焦深、每个像素里的光子数和每小时能刻多少片晶圆怎样一起变化。')},
  compare:{title:tr('三代对比'),en:'GENERATIONS',duration:12,phases:['DUV → EUV → High-NA',tr('同一比例并排'),tr('拆成 40 个集装箱')],text:tr('ArF 浸没式 DUV、NXE:3800E 和 High-NA 的 EXE:5200B 放在同一个比例里，再看一台 EUV 拆成 40 个集装箱、用 3 架波音 747 运走是什么样子。')}
};
export const DEFAULT_PARAMS=Object.freeze({na:.33,dose:30,power:250});
export function phaseOf(mode,p){const n=MODES[mode].phases.length;return Math.min(n-1,Math.floor(clamp(p)*n));}
export function sample(mode,p,params=DEFAULT_PARAMS){
  p=clamp(p);
  const base={phase:0,explode:0,labels:0,doors:0,subfab:0,cut:false};
  if(mode==='exterior'){const doors=smooth(.3,.55,p),subfab=smooth(.7,.88,p);return {...base,phase:p<.3?0:p<.66?1:2,doors,subfab,cut:false};}
  if(mode==='explode'){const e=smooth(.04,.62,p),upper=smooth(.3,.75,p),labels=smooth(.8,.96,p);return {...base,phase:p<.04?0:p<.35?1:p<.8?2:3,explode:e,upper,labels,doors:1};}
  if(mode==='light'){const n=MODES.light.phases.length,reveal=MODES.light.phases.map((_,i)=>smooth(i/n,(i+.7)/n,p));return {...base,phase:phaseOf(mode,p),reveal,doors:1,cut:true,budget:lightBudget(params.power,PUBLIC.naNXE)};}
  if(mode==='source'){const t=dropTime(p),d=dropletState(t);return {...base,phase:d.phase,drop:d,doors:1,cut:true};}
  if(mode==='scan'){const th=throughput(params.power,params.dose,PUBLIC.naNXE),s=scanState(p*th.tWafer,params.power,params.dose);return {...base,phase:s.phase,scan:s,doors:1,cut:true};}
  if(mode==='lab'){const na=params.na,th=throughput(params.power,params.dose,na),ph=photons(params.dose,PUBLIC.lambda,na);return {...base,phase:phaseOf(mode,p),zoom:smooth(0,1,p),doors:1,cut:true,lab:{na,cd:cd(PUBLIC.lambda,na),dof:dof(PUBLIC.lambda,na),th,ph,mag:na>.4?'4× / 8×':'4×'}};}
  const show=[smooth(0,.1,p),smooth(.33,.45,p),smooth(.66,.8,p)];
  return {...base,phase:p<.33?0:p<.66?1:2,show};
}

// ---------- systems ----------
export const SYSTEMS={
  source:{n:'01',title:tr('锡滴光源与收集镜'),en:'LPP SOURCE / COLLECTOR',tag:tr('原理有依据 · 外形为推测'),text:tr('右端那个低一截的柜子里是一个充着低压氢气的真空容器。锡滴发生器每秒射出 5 万颗锡滴，激光把它们打成等离子体；背后那面直径约 65 厘米的椭球多层膜镜把光收集起来，聚到出口处的“中间焦点”。'),basis:tr('锡滴 25 µm、70 m/s、每秒 5 万次、两次脉冲、约 50 万 K 出自 ASML 与 Wikipedia。收集镜为椭球、激光从中心孔射入是 LPP 光源的通行设计（Cymer/ASML 专利）。容器外形、收集镜尺寸为推测。')},
  laser:{n:'02',title:tr('二氧化碳驱动激光'),en:'CO₂ DRIVE LASER',tag:tr('厂商资料有依据 · 布局为示意'),text:tr('真正“发力”的是楼下机房里的 TRUMPF 激光放大器：一束弱激光经过 5 级放大，功率放大一万倍以上，达到几十千瓦，再顺着光束传输管道爬上楼，从收集镜中心的小孔射向锡滴。'),basis:tr('5 级放大、增益 10,000 倍以上、最高 40 kW 出自 TRUMPF 官网。“激光器在下层机房”是 EUV 晶圆厂的公开布局；柜体数量与尺寸为示意。')},
  illuminator:{n:'03',title:tr('照明系统'),en:'ILLUMINATOR',tag:tr('原理有依据 · 镜面位置为重建'),text:tr('光从中间焦点出来后，先打在场分面镜上——几百块小镜片把光切成很多份；再到光瞳分面镜，决定光从哪些角度照向掩模。最后两面镜子把光以约 6° 的角度送上顶部的掩模。'),basis:tr('分面镜照明（FlexPupil）出自 ASML/Zeiss 的 SPIE 论文；照向掩模约 6° 出自 Wikipedia。照明系统由 ZEISS 制造，High-NA 版约 6 吨。镜子数量按 4 面计算，分面数量为示意。')},
  reticle:{n:'04',title:tr('掩模台'),en:'RETICLE STAGE',tag:tr('参数有依据 · 结构为示意'),text:tr('顶部这块 6 英寸见方的掩模不是透光的底片，而是一面刻着图案的镜子，图案朝下。曝光时它以晶圆 4 倍的速度反向扫过，加速度约 8 g；High-NA 机型达到 32 g。'),basis:tr('4 倍缩小、反射式掩模出自 ASML；NXE 掩模台约 8 g 由 ASML“High-NA 掩模台 32 g、是 NXE 的 4 倍”推出。真空内掩模库为 6 槽（ASML 2009 年资料）。导轨与电机结构为示意。')},
  pob:{n:'05',title:tr('投影物镜'),en:'PROJECTION OPTICS',tag:tr('参数有依据 · 镜面位置为重建'),text:tr('中间那个巨大的灰色箱子里是 6 面多层膜反射镜，光在里面折返成 W 形，把掩模上的图案缩小 4 倍投到晶圆上。数值孔径 0.33。镜面的起伏只有几十皮米。'),basis:tr('6 面镜、4 倍缩小、NA 0.33、最大场 26 × 33 mm 出自 ASML/Zeiss。镜面位置按 ASML 官方剖视图的 W 形重建，不是 Zeiss 设计数据。')},
  wafer:{n:'06',title:tr('双工件台'),en:'TWINSCAN STAGES',tag:tr('参数有依据 · 结构为示意'),text:tr('底部有两个工件台：一个在镜头下曝光，另一个在对准传感器下测量下一片晶圆的高度和位置，做完就交换。每秒校正 2 万次，每次曝光的位置误差约四分之一纳米。'),basis:tr('双工件台、每秒 2 万次、0.25 nm 出自 ASML。NXE 晶圆台约 4 g 由“High-NA 晶圆台 8 g、是 NXE 的两倍”推出。磁悬浮平面电机与平衡质量块为 ASML 公开的结构类型，外形为示意。')},
  handler:{n:'07',title:tr('晶圆传输'),en:'WAFER HANDLER',tag:tr('参数有依据 · 外形按官方图'),text:tr('左端的开口接着涂胶显影机。机械臂把晶圆从大气里经过真空锁送进来，定位精度 25 微米，整片晶圆的温度差控制在 2 毫开以内——热胀冷缩一点就会错位。'),basis:tr('25 µm、2 mK 出自 ASML。左端开口和窗口位置按 ASML NXE:3800E 官方渲染图。机械臂形式为示意。')},
  frame:{n:'08',title:tr('机架、真空与电控'),en:'FRAME / VACUUM / CABINETS',tag:tr('外形按官方图 · 内部为示意'),text:tr('整台机器约 180 吨，由 10 万个零件、3,000 根线缆和约 2 公里软管组成。空气会吸收 EUV，所以从光源到晶圆全程是真空；外面那一排白色面板后面是真空腔、冷却水和电控柜。'),basis:tr('约 180 吨（NXE:3600D）出自 Wikipedia；零件、线缆、软管数字出自多家媒体报道。外壳尺寸按官方渲染图比例估算：长约 8.6 m、高约 3.3 m。')}
};
export const EXPLODE=Object.freeze({source:[2.1,0,1.0],laser:[0,-.8,0],illuminator:[.8,.6,1.6],reticle:[0,1.4,.4],pob:[-.3,.3,2.3],wafer:[0,-.6,2.9],handler:[-1.9,0,1.4],frame:[0,0,-2.6]});

// ---------- comparison ----------
export const GENERATIONS=Object.freeze([
  {key:'duv',title:tr('ArF 浸没式 DUV'),model:tr('NXT 系列'),lambda:PUBLIC.lambdaDUV,na:PUBLIC.naDUV,cd:PUBLIC.cdDUV,wph:PUBLIC.wphDUV,size:[6.6,2.9,3.2],note:tr('NXT:2050i 295 片/小时')},
  {key:'nxe',title:'EUV',model:'NXE:3800E',lambda:PUBLIC.lambda,na:PUBLIC.naNXE,cd:PUBLIC.cdNXE,wph:PUBLIC.wphNXE,size:[8.6,3.3,3.2],note:tr('30 mJ/cm² 下 220 片/小时')},
  {key:'exe',title:'High-NA EUV',model:'EXE:5200B',lambda:PUBLIC.lambda,na:PUBLIC.naEXE,cd:PUBLIC.cdEXE,wph:PUBLIC.wphEXE5200,size:[11.5,4.4,3.6],note:tr('50 mJ/cm² 下 175 片/小时')}
]);
export const CONTAINER=Object.freeze({l:12.19,w:2.44,h:2.59});
