import { tr } from './i18n.js';
// Pure model of a Google Willow quantum computer: the dilution refrigerator ("chandelier"), its wiring,
// the 105-qubit chip, and the physics the page demonstrates. No Three.js and no DOM: the page, the
// readouts and the tests all call the same functions.
// Units: scene geometry in centimetres (y up, lab floor at y = 0); temperature in kelvin; time as noted.
export const TAU=Math.PI*2;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const HK=0.0479924;  // h/k in K per GHz

// ---- published numbers (see REFERENCES.md for every source) ----
// SPEC: Google Willow spec sheet (2024-12-09); NATURE: Acharya et al., Nature 638, 920 (2025), arXiv 2408.13687;
// SYC: Arute et al., Nature 574, 505 (2019) supplementary information; BLOG: Google blog "Meet Willow"; MEDIA: press, not confirmed by Google.
export const PUBLIC=Object.freeze({
  qubits:105,connectivity:3.47,              // SPEC
  t1:Object.freeze({qec:68,rcs:98}),         // µs mean · SPEC (chip 1 for error correction, chip 2 for random circuit sampling)
  t1Sd:Object.freeze({qec:13,rcs:32}),
  t2:89,                                     // µs T2,CPMG mean, QEC chip · NATURE
  e1q:Object.freeze({qec:.035,rcs:.036}),    // % single-qubit gate error · SPEC
  e2q:Object.freeze({qec:.33,rcs:.14}),      // % two-qubit gate error: CZ (QEC chip), iSWAP-like (RCS chip) · SPEC
  eMeas:Object.freeze({qec:.77,rcs:.67}),    // % measurement error · SPEC
  qecCyclesPerS:909000,cycleUs:1.1,          // SPEC / NATURE
  lambda:2.14,lambdaSd:.02,                  // error suppression per distance step d → d+2 · SPEC / NATURE
  eps7:.143,eps5:.269,                       // % logical error per cycle, distance 7 and 5 (neural-network decoder) · NATURE
  d7:Object.freeze({data:49,measure:48,leak:4,total:101}), // NATURE
  logicalUs:291,bestPhysUs:119,medianPhysUs:85,beyond:2.4, // µs logical lifetime vs physical · NATURE
  detect:Object.freeze({3:7.7,5:8.5,7:8.7}),// % detection probability per stabiliser per cycle · NATURE
  decodeUs:63,                               // µs real-time decoder latency at d = 5 · NATURE
  burstPerHour:1,                            // correlated error bursts ≈ once per hour (3e9 cycles) · NATURE
  rcsRepsPerS:63000,rcsMinutes:5,rcsYearsLog10:25, // SPEC / BLOG
  echoesQubits:65,echoesSpeedup:13000,       // Quantum Echoes, Nature Oct 2025 (BLOG / press)
  baseMK:10,                                 // "about 10 millikelvin" · Google lab tours / press
  sycamore:Object.freeze({qubits:54,working:53,couplers:88,roLines:9,perRo:6,t1:20,gate1Ns:25,gate2Ns:12,fridgeKW:10,chilledKW:10,electronicsKW:3,totalKW:26}), // SYC; T1 ≈ 20 µs per BLOG ("5×")
  hbarNote:'h/k = 47.99 mK per GHz'
});

// ---- the refrigerator (cm). Stage temperatures and cooling powers are typical of a large commercial dilution
// refrigerator (Bluefors XLD class); plate sizes and heights are estimated from Google's lab-tour footage. ----
export const STAGES=Object.freeze([
  {key:'rt',   name:tr('室温顶板'),  en:'300 K PLATE',     T:300,  r:45,t:3,  y:190, color:'steel'},
  {key:'k50',  name:tr('50 K 盘'),   en:'50 K STAGE',      T:45,   r:34,t:1.2,y:160, color:'gold'},
  {key:'k4',   name:tr('4 K 盘'),    en:'4 K STAGE',       T:3.5,  r:31,t:1.2,y:132, color:'gold'},
  {key:'still',name:tr('静室盘'),    en:'STILL · 0.8 K',   T:.8,   r:28,t:1,  y:108, color:'gold'},
  {key:'cp',   name:tr('冷盘'),      en:'COLD PLATE · 0.1 K',T:.1, r:26,t:1,  y:92,  color:'gold'},
  {key:'mxc',  name:tr('混合室盘'),  en:'MIXING CHAMBER',  T:.01,  r:24,t:1.2,y:72,  color:'gold'}
]); // y = top surface; each plate occupies [y − t, y]
export const STAGE_INDEX=Object.fromEntries(STAGES.map((s,i)=>[s.key,i]));
// Radiation shields ("cans"), each hanging from the rim of its plate; the outer vacuum can (OVC) hangs from the 300 K plate.
export const CANS=Object.freeze([
  {key:'ovc',  stage:'rt',   r:44.6,bottom:24,name:tr('外真空罐 OVC')},
  {key:'s50',  stage:'k50',  r:33.6,bottom:27,name:tr('50 K 屏蔽罩')},
  {key:'s4',   stage:'k4',   r:30.6,bottom:30,name:tr('4 K 屏蔽罩')},
  {key:'sst',  stage:'still',r:27.6,bottom:33,name:tr('静室屏蔽罩')},
  {key:'smx',  stage:'mxc',  r:23.6,bottom:36,name:tr('混合室屏蔽罩')}
]);
export const CAN_WALL=.3;
// aluminium-extrusion frame that holds the 300 K plate; the top "dome" above the plate carries the pulse-tube head
export const FRAME=Object.freeze({half:52,post:4.5,top:236,dome:Object.freeze({r:40,y0:193,y1:206})});
// pulse-tube cooler (two stages: 300 K → 50 K → 4 K), pumping line (still → room temperature), condensing line
export const PTR=Object.freeze({x:9.5,z:0,r1:3.2,r2:1.8,head:Object.freeze({r:6,y1:226})});
export const PUMP=Object.freeze({x:-9.5,z:0,r:3.4});
export const COND=Object.freeze({x:3.2,z:5.6,r:.22});
export const ROD_ANGLES=Object.freeze([30,90,150,210,270,330].map(a=>a*Math.PI/180));
export const rodRadius=i=>STAGES[i+1].r-1.6;   // rods between stage i and i+1 sit 1.6 cm inside the lower plate's rim
// dilution unit, centred on the axis below the still plate
export const DIL=Object.freeze({still:Object.freeze({r:4.5,y0:99.5,y1:106.8}),chx:Object.freeze({r:2.2,y0:93,y1:99,turns:7}),
  steps:Object.freeze({n:5,r:2.6,h:1.8,y0:79.6,y1:90.4}),mc:Object.freeze({r:4.6,y0:72,y1:79})});
// chip end: cold finger below the mixing-chamber plate, magnetic shield, sample package, the chip itself
export const FINGER=Object.freeze({y0:66.4,y1:70.8,r:1.2});
export const SHIELD=Object.freeze({r:7,y0:47,y1:66.4});           // mu-metal can with a superconducting Al can inside (SYC Fig. S1)
export const PKG=Object.freeze({w:6.4,t:1,y:55,lid:.3,ports:24}); // aluminium package, coax ports around the edge (24 per side, schematic)
export const CHIP=Object.freeze({base:1.9,die:1.25,t:.05,bump:.004,pitch:.075}); // two dies, indium bump-bonded (SYC); sizes are estimates

// ---- wiring: lines per function, counted from the Sycamore scheme scaled to 105 qubits (Willow wiring is not published) ----
export const ROW_PER_LINE=6; // qubits per multiplexed readout line (SYC)
export function lineCounts(q=PUBLIC.qubits,couplers=couplerCount()){const ro=Math.ceil(q/ROW_PER_LINE);return {xy:q,z:q,coupler:couplers,roIn:ro,roOut:ro,total:2*q+couplers+2*ro};}
// attenuation (dB) after each stage, top to bottom: [50 K, 4 K, still, cold plate, mixing chamber] · typical values, SYC Fig. S3 style
export const ATTEN=Object.freeze({xy:[0,20,0,20,20],z:[0,20,0,0,0],coupler:[0,20,0,0,0],roIn:[0,20,0,20,20],roOut:[0,0,0,0,0]});
export const AMP=Object.freeze({impa:Object.freeze({gain:20,stage:'mxc'}),hemt:Object.freeze({gain:40,stage:'k4',noiseK:2}),rt:Object.freeze({gain:30,noiseK:100})});
// Cable positions: six clusters (one per 60°) of three arcs each, lines dealt round-robin so the clusters fill evenly.
export const CLUSTER=Object.freeze({n:6,half:23*Math.PI/180,rings:Object.freeze([16,18.5,21]),pitch:.6});
export function cableSlots(){
  const per=[];for(let c=0;c<CLUSTER.n;c++){const a0=c*TAU/CLUSTER.n,s=[];for(const r of CLUSTER.rings){const n=Math.floor(r*2*CLUSTER.half/CLUSTER.pitch)+1;for(let k=0;k<n;k++){const a=a0-CLUSTER.half+k*2*CLUSTER.half/(n-1);s.push({x:Math.cos(a)*r,z:Math.sin(a)*r,r,a,cluster:c});}}per.push(s);}
  return per;
}
export function lines(){
  const n=lineCounts(),order=[];for(const k of ['xy','z','coupler','roIn','roOut'])for(let i=0;i<n[k];i++)order.push(k);
  const slots=cableSlots(),out=[];
  order.forEach((type,i)=>{const s=slots[i%CLUSTER.n][Math.floor(i/CLUSTER.n)];out.push({...s,type,i});});
  return out;
}
// Readout amplifiers: one HEMT per output line on the 4 K plate, one IMPA and two isolators per output line at the mixing chamber.
export function ampSites(){
  const n=lineCounts().roOut,hemt=[],impa=[],iso=[];
  // keep away from the pulse tube (angle 0) and the pumping line (angle π) on the 4 K plate
  const arc=(i,n,r,gap)=>{const span=Math.PI-2*gap,k=i%Math.ceil(n/2),side=i<Math.ceil(n/2)?1:-1,a=side*(gap+(k+.5)*span/Math.ceil(n/2));return {x:Math.cos(a)*r,z:Math.sin(a)*r,a};};
  for(let i=0;i<n;i++){hemt.push(arc(i,n,12,.42));const a=i/n*TAU+TAU/(2*n);impa.push({x:Math.cos(a)*10.5,z:Math.sin(a)*10.5,a});for(const k of [0,1]){const b=(i*2+k)/(2*n)*TAU;iso.push({x:Math.cos(b)*12.5,z:Math.sin(b)*12.5,a:b});}}
  return {hemt,impa,iso};
}

// ---- thermal photons and the attenuator chain ----
export const nth=(fGHz,T)=>T<=0?0:1/Math.expm1(HK*fGHz/T);
export const tEff=(fGHz,n)=>n<=0?0:HK*fGHz/Math.log(1+1/n);
// Noise photons on a line after each stage: an attenuator of A dB at temperature T passes n/A and adds n_th(T)(1 − 1/A).
export function noiseChain(fGHz=6,atten=ATTEN.xy){
  let n=nth(fGHz,STAGES[0].T);const steps=[{key:'rt',T:STAGES[0].T,dB:0,n}];
  for(let i=1;i<STAGES.length;i++){const s=STAGES[i],A=10**(atten[i-1]/10);n=n/A+nth(fGHz,s.T)*(1-1/A);steps.push({key:s.key,T:s.T,dB:atten[i-1],n});}
  const total=atten.reduce((a,b)=>a+b,0);return {steps,n,tEff:tEff(fGHz,n),total,qubitK:HK*fGHz};
}
// Readout chain noise (Friis): an ideal parametric amplifier adds half a photon; the HEMT dominates without it.
export function readoutChain(fGHz=4.6,useImpa=true){
  const tq=HK*fGHz/2,gI=10**(AMP.impa.gain/10),gH=10**(AMP.hemt.gain/10);
  const sys=useImpa?tq+AMP.hemt.noiseK/gI+AMP.rt.noiseK/(gI*gH):AMP.hemt.noiseK+AMP.rt.noiseK/gH;
  return {tSys:sys,tQuantum:tq,gainDb:(useImpa?AMP.impa.gain:0)+AMP.hemt.gain+AMP.rt.gain};
}

// ---- dilution refrigerator: cooling power of the mixing chamber Q = 84 ṅ T² (W, ṅ in mol/s), Pobell ----
export const DIL_K=84;
export const DEFAULT_FLOW=.54; // mmol/s → 454 µW at 100 mK and 18 µW at 20 mK (XLD450sl spec: > 450 µW, > 14 µW)
export const coolPower=(T,flowMmol=DEFAULT_FLOW)=>DIL_K*flowMmol*1e-3*T*T;               // W
export const baseTemp=(loadUW=4,flowMmol=DEFAULT_FLOW)=>Math.sqrt(loadUW*1e-6/(DIL_K*flowMmol*1e-3)); // K
// Cool-down from room temperature (hours). Pulse tube pre-cools everything; circulation starts once the
// stages sit near 4 K, then the still, cold plate and mixing chamber drop to their dilution temperatures. Curve shapes are schematic.
export const COOL=Object.freeze({hours:24,start:18,tau:Object.freeze([0,4,3.6,3.8,4.0,4.2]),dil:Object.freeze([0,0,0,.6,.75,.9])});
export function cooldown(h,params={}){
  const load=params.load??4,flow=params.flow??DEFAULT_FLOW,final=[300,STAGES[1].T,STAGES[2].T,STAGES[3].T,STAGES[4].T,baseTemp(load,flow)];
  const pre=(i,t)=>i===0?300:final[Math.min(i,2)]+(300-final[Math.min(i,2)])*Math.exp(-t/COOL.tau[i]);
  const temps=STAGES.map((s,i)=>{if(i<3||h<=COOL.start)return pre(i,h);const T0=pre(i,COOL.start),k=Math.exp(-(h-COOL.start)/COOL.dil[i]);return Math.exp(Math.log(final[i])+(Math.log(T0)-Math.log(final[i]))*k);});
  return {h,temps,circulating:h>COOL.start,ready:temps[5]<.05,final};
}

// ---- transmon qubit: tunable frequency, Rabi drive, decay ----
export const TRANSMON=Object.freeze({ej:20,ec:.22}); // GHz · schematic values giving a 5.7 GHz sweet spot inside Sycamore's 5–7 GHz band
export const f01=(phi=0,q=TRANSMON)=>Math.sqrt(8*q.ej*Math.abs(Math.cos(Math.PI*phi))*q.ec)-q.ec;
export const RABI_WINDOW=.25; // µs shown on the time axis
// Bloch vector after driving for t µs with Rabi frequency omega (MHz) at detuning delta (MHz), with T1/T2 decay.
export function rabi({omega=20,phi=0,t=0,t1=PUBLIC.t1.qec,t2=PUBLIC.t2}={}){
  const delta=(f01(phi)-f01(0))*1000,W=Math.hypot(omega,delta),th=TAU*W*t,n=W?[omega/W,0,delta/W]:[0,0,1];
  const v=[0,0,1],c=Math.cos(th),s=Math.sin(th),dot=n[0]*v[0]+n[1]*v[1]+n[2]*v[2];
  const cr=[n[1]*v[2]-n[2]*v[1],n[2]*v[0]-n[0]*v[2],n[0]*v[1]-n[1]*v[0]];
  let r=v.map((x,i)=>x*c+cr[i]*s+n[i]*dot*(1-c));
  const e2=Math.exp(-t/t2),e1=Math.exp(-t/t1);r=[r[0]*e2,r[1]*e2,1-(1-r[2])*e1];
  return {bloch:r,p1:(1-r[2])/2,delta,W,piNs:500/omega,maxP1:omega*omega/(W*W||1),f:f01(phi)};
}

// ---- the chip: surface-code layout on a square lattice (u, v) of tunable couplers ----
// A distance-d rotated surface code: data qubits at code coordinates (x, y), stabilisers at (x+½, y+½).
// Chip coordinates u = x + y (+1 for stabilisers), v = x − y put both on one square lattice where every coupler has length 1.
export const toChip=(x,y)=>[Math.round(x+y),Math.round(x-y)];
export function surfaceCode(d=7,o=(7-d)/2){
  const data=[],stab=[];
  for(let x=0;x<d;x++)for(let y=0;y<d;y++)data.push({x:x+o,y:y+o});
  for(let x=-1;x<d;x++)for(let y=-1;y<d;y++){const type=(x+o+y+o)%2===0?'X':'Z',inner=x>=0&&y>=0&&x<d-1&&y<d-1,tb=(y===-1||y===d-1)&&x>=0&&x<d-1,lr=(x===-1||x===d-1)&&y>=0&&y<d-1;
    if(inner||(tb&&type==='X')||(lr&&type==='Z')){const nb=[[0,0],[1,0],[0,1],[1,1]].map(([dx,dy])=>[x+dx,y+dy]).filter(([a,b])=>a>=0&&b>=0&&a<d&&b<d).map(([a,b])=>a*d+b);stab.push({x:x+o+.5,y:y+o+.5,type,data:nb});}}
  return {d,data,stab};
}
// The 105-qubit layout: the distance-7 code (49 data + 48 measure), 4 leakage-removal qubits and 4 spares on unused
// boundary sites and two corners. The count, the 101 used qubits and the 3.47 average connectivity match Google; the positions are schematic.
export const CHIP_LAYOUT=(()=>{
  const c7=surfaceCode(7),qs=[];const key=(u,v)=>u+','+v,at=new Map();
  const put=(u,v,role,extra={})=>{const q={u,v,role,i:qs.length,...extra};qs.push(q);at.set(key(u,v),q);return q;};
  c7.data.forEach((p,i)=>put(...toChip(p.x,p.y),'data',{k:i}));
  c7.stab.forEach((s,i)=>put(...toChip(s.x-.5,s.y-.5).map((a,j)=>j?a:a+1),'measure',{type:s.type,k:i}));
  // unused boundary plaquettes (wrong type for their side), walked around the patch
  const unused=[];for(let x=-1;x<7;x++)for(let y=-1;y<7;y++){const type=(x+y)%2===0?'X':'Z',tb=(y===-1||y===6)&&x>=0&&x<6,lr=(x===-1||x===6)&&y>=0&&y<6;if((tb&&type!=='X')||(lr&&type!=='Z'))unused.push([x+y+1,x-y]);}
  const sides=[0,1,2,3].map(s=>unused.filter(([u,v])=>s===0?v<0&&u<=6:s===1?v>0&&u<=6:s===2?v>0&&u>6:v<0&&u>6));
  sides.forEach(s=>put(...s[0],'leak'));
  put(...sides[0][2],'spare');put(...sides[2][2],'spare');put(-1,0,'spare');put(13,0,'spare');
  const edges=[];for(const q of qs)for(const [du,dv] of [[1,0],[0,1]]){const o=at.get(key(q.u+du,q.v+dv));if(o)edges.push([q.i,o.i]);}
  return {qubits:qs,edges,at:(u,v)=>at.get(key(u,v))};
})();
export function couplerCount(){return CHIP_LAYOUT.edges.length;}
export const chipXZ=q=>[(q.u-6)*CHIP.pitch,q.v*CHIP.pitch];
// Map a code patch of distance d onto chip qubit indices.
export function patch(d=7){const c=surfaceCode(d),L=CHIP_LAYOUT;
  return {d,data:c.data.map(p=>L.at(...toChip(p.x,p.y)).i),stab:c.stab.map(s=>({q:L.at(...toChip(s.x-.5,s.y-.5).map((a,j)=>j?a:a+1)).i,type:s.type,data:s.data.map(k=>L.at(...toChip(c.data[k].x,c.data[k].y)).i)}))};}

// ---- error correction: logical error per cycle ε_d = A · (p/p_th)^((d+1)/2), Λ = p_th/p ----
// Calibrated so that at Willow's error rates (pRel = 1) Λ = 2.14 and ε7 = 0.143 % (NATURE).
export const QEC_A=PUBLIC.eps7/100*PUBLIC.lambda**4;
export const lambdaAt=(pRel=1)=>PUBLIC.lambda/pRel;
export const logicalError=(d=7,pRel=1)=>Math.min(.5,QEC_A*lambdaAt(pRel)**(-(d+1)/2));
export const physQubits=d=>2*d*d-1;
export function distanceFor(target=1e-6,pRel=1){if(lambdaAt(pRel)<=1)return Infinity;for(let d=3;d<1001;d+=2)if(logicalError(d,pRel)<=target)return d;return Infinity;}
// One syndrome-extraction cycle with deterministic pseudo-random errors (for the animation; rates are schematic).
const hash=(a,b,c)=>{let h=(a*374761393+b*668265263+c*2147483647)|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
export function qecCycle(d=7,cycle=0,pRel=1){
  const P=patch(d),q=.012*pRel,qm=.006*pRel,xErr=[],zErr=[],det=[],flip=[];
  P.data.forEach((qi,k)=>{if(hash(cycle,qi,1)<q)xErr.push(qi);if(hash(cycle,qi,2)<q)zErr.push(qi);});
  P.stab.forEach((s,k)=>{const errs=s.type==='Z'?xErr:zErr,par=s.data.filter(x=>errs.includes(x)).length%2,m=hash(cycle,s.q,3)<qm;if(m)flip.push(s.q);if(par^(m?1:0))det.push(s.q);});
  return {cycle,xErr,zErr,det,flip,patch:P};
}

// ---- systems, exploded offsets, modes ----
export const SYSTEMS={
  rt:{n:'01',title:tr('室温顶板与真空罐'),en:'300 K PLATE · VACUUM CAN',tag:tr('外壳'),text:tr('整台制冷机吊在铝型材框架上。最上面是室温顶板，所有管线和上千根同轴线从这里穿进真空。外面套着桶状外真空罐（OVC），抽成高真空后，里面几层只靠辐射和支撑杆漏一点热。'),basis:tr('吊装结构与外观按 Google 实验室巡览视频；尺寸为估算')},
  ptr:{n:'02',title:tr('脉管制冷机'),en:'PULSE-TUBE COOLER',tag:tr('预冷'),text:tr('不用液氦浴：一台脉管制冷机靠压缩机把氦气来回推，两级冷头把 50 K 盘和 4 K 盘冷下来。整台机器约 10 kW 电功率大多耗在它的压缩机上。'),basis:tr('约 10 kW 出自 Sycamore 论文补充材料；两级冷头为商用制冷机通用设计')},
  plates:{n:'03',title:tr('五层金色温区盘'),en:'TEMPERATURE STAGES',tag:tr('温区'),text:tr('50 K、4 K、静室 0.8 K、冷盘 0.1 K、混合室约 10 mK。每层是一块镀金铜盘，靠细支撑杆吊在上一层下面；越往下越冷，能承受的热量越小——混合室在 20 mK 只有十几微瓦的制冷量。'),basis:tr('层级与温度为稀释制冷机通用结构；镀金外观按实拍；直径与间距为估算')},
  dilution:{n:'04',title:tr('稀释单元'),en:'DILUTION UNIT',tag:tr('制冷'),text:tr('³He 与 ⁴He 的混合液在混合室里分成两相。³He 从浓相“溶”进稀相时要吸热，这是最后把温度拉到 10 mK 的地方。静室把 ³He 蒸发抽走，热交换器让回流的液体先被预冷。'),basis:tr('原理为通用稀释制冷；部件尺寸与位置为示意')},
  wiring:{n:'05',title:tr('同轴线与衰减器'),en:'COAX · ATTENUATORS · FILTERS',tag:tr('布线'),text:tr('每个量子比特要一根微波驱动线（XY）和一根磁通线（Z），每个可调耦合器一根磁通线，每 6 个比特共用一条读出线。按 Sycamore 的方案推算，Willow 约需 430 根同轴线。每一级都加衰减器，把室温的热噪声一级级“冻”掉。'),basis:tr('线路方案出自 Sycamore 论文补充材料；Willow 的线数为本页推算；衰减分配为典型值')},
  amps:{n:'06',title:tr('读出放大链'),en:'IMPA · ISOLATORS · HEMT',tag:tr('读出'),text:tr('读出信号只有几个光子。混合室上的约瑟夫森参量放大器（IMPA）先放大，隔离器挡住反射噪声，再到 4 K 盘上的 HEMT 低噪声放大器，最后才出到室温。'),basis:tr('IMPA 在混合室、HEMT 在 3 K 级出自 Sycamore 补充材料；数量与位置为推算')},
  pkg:{n:'07',title:tr('磁屏蔽与芯片封装'),en:'SHIELD · PACKAGE',tag:tr('封装'),text:tr('芯片装在一个镀铝的封装盒里，四周一圈同轴接头。外面套一层超导铝罩和一层高磁导率的 μ 金属罩，挡住杂散磁场和红外光。'),basis:tr('μ 金属罩、超导铝盖、镀铝电路板出自 Sycamore 补充材料；外形为示意')},
  chip:{n:'08',title:tr('Willow 芯片'),en:'WILLOW · TWO DIES',tag:tr('芯片'),text:tr('两块硅片面对面用铟凸点压在一起：上面一块是量子比特，下面一块走控制和读出线路。芯片在 Google 圣塔芭芭拉自建的晶圆厂里制造。'),basis:tr('双片铟凸点键合出自 Sycamore 补充材料；官方渲染图为大方形底片加深色小芯片；尺寸为估算')},
  qubits:{n:'09',title:tr('量子比特与耦合器'),en:'105 TRANSMONS · TUNABLE COUPLERS',tag:tr('量子比特'),text:tr('105 个超导 transmon 排在方格上，相邻两个之间有一个可调耦合器，平均每个比特连 3.47 个邻居。每个比特的频率和每个耦合器的强度都能用磁通实时调节。'),basis:tr('105 个、平均连通度 3.47、可调比特与耦合器有依据（Google）；排布位置为示意')}
};
export const EXPLODE_ORDER=['rt','ptr','plates','dilution','wiring','amps','pkg','chip','qubits'];
export const STRETCH=8;    // extra cm between consecutive stages when fully exploded

export const MODES={
  exterior:{title:tr('外观'),en:'EXTERIOR',duration:10,phases:[tr('密封：外真空罐'),tr('五层屏蔽罩依次降下'),tr('金色吊灯：六个温区')],text:tr('实验室里看到的是一只吊在铝框架上的金属桶。把外真空罐和四层屏蔽罩降下来，露出“金色吊灯”：一层比一层冷的镀金盘，几百根同轴线从顶上一路垂到最底下的芯片。')},
  explode:{title:tr('拆解'),en:'EXPLODE',duration:10,phases:[tr('整座吊灯'),tr('温区拉开'),tr('封装打开'),tr('芯片：两层倒装')],text:tr('把六个温区拉开，看清脉管冷头、稀释单元、每一级的衰减器和放大器；再打开最底下的磁屏蔽和封装盒，掀起芯片：量子比特那一片倒扣在布线那一片上。')},
  cooldown:{title:tr('降温'),en:'COOL-DOWN',duration:12,phases:[tr('室温：300 K'),tr('脉管预冷到 4 K'),tr('³He 开始循环'),tr('稀释：降到约 10 mK')],text:tr('从室温到 10 mK 大约要一天。先由脉管制冷机把所有盘冷到 4 K 附近，然后 ³He/⁴He 混合气体凝成液体开始循环，混合室进入稀释制冷。可以调循环流量和热负载，看最低温度怎样变。')},
  signal:{title:tr('信号链'),en:'SIGNAL CHAIN',duration:12,phases:[tr('室温：微波脉冲出发'),tr('逐级衰减，冻掉热噪声'),tr('到达芯片：比特翻转'),tr('读出：IMPA 与 HEMT 放大'),tr('回到室温：判定 0 或 1')],text:tr('跟着一个 25 纳秒的微波脉冲往下走：每一级衰减器把它连同 300 K 的热噪声一起削弱。到了芯片，噪声只剩千分之几个光子。读出信号再反过来往上走，被逐级放大回室温。')},
  qubit:{title:tr('量子比特'),en:'QUBIT LAB',duration:8,phases:[tr('|0⟩：基态'),tr('驱动：绕 x 轴转动'),tr('π 脉冲：翻到 |1⟩'),tr('继续驱动：拉比振荡')],text:tr('镜头走到一个 transmon 量子比特上。用一束微波驱动它，布洛赫球上的箭头绕轴转动：转半圈是 π 脉冲，把 |0⟩ 翻成 |1⟩。调驱动强度和磁通（失谐），看振荡变快、变浅。')},
  qec:{title:tr('纠错'),en:'ERROR CORRECTION',duration:12,phases:[tr('数据比特与测量比特'),tr('每 1.1 µs 测一轮奇偶'),tr('错误点亮相邻测量比特'),tr('解码器配对、纠正')],text:tr('49 个数据比特存一个逻辑比特，48 个测量比特每 1.1 微秒检查一次相邻数据比特的奇偶。出错的位置会点亮两侧的测量比特，解码器把它们配对。码距每加 2，逻辑错误率降到原来的 1/2.14。')},
  compare:{title:tr('对比'),en:'SYCAMORE → WILLOW',duration:10,phases:[tr('同比例：Sycamore 与 Willow'),tr('比特数与寿命'),tr('要多少比特才“有用”')],text:tr('把 2019 年的 Sycamore 和 Willow 按同一比例并排：比特数翻倍，寿命约长 5 倍，误差低到可以让纠错“越大越好”。最后算一算，要把逻辑错误率压到百万分之一，需要多少物理比特。')}
};
export const DEFAULT_PARAMS=Object.freeze({flow:DEFAULT_FLOW,load:4,a4:20,acp:20,amx:20,fGHz:6,omega:20,phi:0,d:7,pRel:1});
export const phaseOf=(mode,p)=>{const n=MODES[mode].phases.length;return Math.min(n-1,Math.floor(clamp(p)*n));};

// ---- signal chain timeline (fractions of the signal mode) ----
export const SIGNAL=Object.freeze({drive:[0,.52],flip:[.42,.6],roDown:[.58,.74],roUp:[.74,1]});

// ---- generations and other machines (for the comparison and lineage) ----
export const MACHINES=Object.freeze([
  {key:'sycamore',name:'Sycamore',maker:'Google',year:2019,qubits:54,t1:20,e2:.62,kind:tr('超导 transmon'),basis:tr('Nature 2019；T1 按 Google “约 5 倍”换算')},
  {key:'willow',name:'Willow',maker:'Google',year:2024,qubits:105,t1:68,e2:.33,kind:tr('超导 transmon'),basis:tr('Willow 规格表（纠错芯片）')},
  {key:'nighthawk',name:'Nighthawk',maker:'IBM',year:2025,qubits:120,t1:null,e2:null,kind:tr('超导 transmon · 方格 218 个耦合器'),basis:tr('IBM 新闻稿（2025-11）')},
  {key:'helios',name:'Helios',maker:'Quantinuum',year:2025,qubits:98,t1:null,e2:.08,kind:tr('钡离子阱 · 全连通'),basis:tr('媒体报道（2025-11）')}
]);
export const SYC_LAYOUT=(()=>{const q=[];for(let r=0;r<9;r++)for(let c=0;c<6;c++)q.push({u:r+c,v:r-c});return q;})(); // 54 sites on a tilted lattice (schematic)

export function sample(mode,p,params=DEFAULT_PARAMS){
  p=clamp(p);const o={mode,p,phase:phaseOf(mode,p),cans:CANS.map(()=>0),explode:{},stretch:0,open:0,lift:0,flipOpen:0,labels:0,zoom:0,cool:null,signal:null,rabi:null,qec:null,show:0,cut:0};
  for(const k of EXPLODE_ORDER)o.explode[k]=0;
  if(mode==='exterior'){CANS.forEach((c,i)=>{o.cans[i]=smooth(.3+i*.1,.42+i*.1,p);});o.labels=smooth(.86,.95,p);}
  else o.cans=CANS.map(()=>1);
  if(mode==='explode'){o.stretch=smooth(.08,.45,p);EXPLODE_ORDER.forEach((k,i)=>{o.explode[k]=smooth(.1+i*.03,.45+i*.02,p);});o.zoom=smooth(.5,.62,p);o.open=smooth(.55,.7,p);o.lift=smooth(.68,.82,p);o.flipOpen=smooth(.8,.95,p);o.labels=smooth(.3,.42,p)*(1-smooth(.48,.52,p))+smooth(.9,.97,p);}
  if(mode==='cooldown'){const h=p*COOL.hours;o.cool=cooldown(h,params);o.hours=h;}
  if(mode==='signal'){const S=SIGNAL;o.signal={drive:clamp((p-S.drive[0])/(S.drive[1]-S.drive[0])),flip:smooth(...S.flip,p),down:clamp((p-S.roDown[0])/(S.roDown[1]-S.roDown[0])),up:clamp((p-S.roUp[0])/(S.roUp[1]-S.roUp[0])),chain:noiseChain(params.fGHz,[0,params.a4,0,params.acp,params.amx])};o.zoom=smooth(.4,.47,p)*(1-smooth(.56,.62,p));o.open=o.lift=o.flipOpen=o.zoom;}
  if(mode==='qubit'){o.open=o.lift=o.flipOpen=1;o.zoom=1;o.rabi=rabi({omega:params.omega,phi:params.phi,t:p*RABI_WINDOW});}
  if(mode==='qec'){o.open=o.lift=o.flipOpen=1;o.zoom=1;const cyc=Math.floor(p*40);o.qec={...qecCycle(params.d,cyc,params.pRel),eps:logicalError(params.d,params.pRel),lambda:lambdaAt(params.pRel),cycles:cyc,show:smooth(.2,.35,p)};}
  if(mode==='compare'){o.show=1;o.zoom=smooth(.62,.72,p);}
  return o;
}
