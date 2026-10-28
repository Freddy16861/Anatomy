import assert from 'node:assert/strict';
import {PUBLIC,PKG,Y,LAYERS,BOARD,MODES,SYSTEMS,EXPLODE,EXPLODE_ORDER,GENERATIONS,PRECISION,B300,RACK,TRAY_PICK,WATER,
  dies,ioDies,hbmStacks,hbmLayers,hbmStack,roofline,thermal,flowState,rackLayout,sample} from '../src/data.js';
import {plumbing} from '../src/model.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{for(const [k,v] of Object.entries(o||{})){if(typeof v==='number')assert.ok(Number.isFinite(v),`${path}${k} is finite`);else if(v&&typeof v==='object')finite(v,`${path}${k}.`);}};
const rect=r=>({x0:r.x-r.w/2,x1:r.x+r.w/2,z0:r.z-r.d/2,z1:r.z+r.d/2});
const gap=(a,b)=>{a=rect(a);b=rect(b);return Math.max(b.x0-a.x1,a.x0-b.x1,b.z0-a.z1,a.z0-b.z1);};
const inside=(a,b,m=0)=>{a=rect(a);b=rect(b);return a.x0>=b.x0+m-1e-9&&a.x1<=b.x1-m+1e-9&&a.z0>=b.z0+m-1e-9&&a.z1<=b.z1-m+1e-9;};
const checks=[];

// ---- the 12 chips: published count, footprints inside the interposer, no two chips touching ----
const chips=[...dies(),...ioDies(),...hbmStacks()],ip={x:0,z:0,w:PKG.ip.w,d:PKG.ip.d};
assert.equal(chips.length,PUBLIC.chips,'2 compute + 2 I/O + 8 HBM4 = 12 chips per GPU');assert.equal(hbmStacks().length,PUBLIC.hbmStacks);assert.equal(dies().length,PUBLIC.computeDies);
let minGap=Infinity;for(let i=0;i<chips.length;i++){assert.ok(inside(chips[i],ip,.1),`chip ${i} inside the interposer`);for(let j=0;j<i;j++){const g=gap(chips[i],chips[j]);minGap=Math.min(minGap,g);assert.ok(g>=.1-1e-9,`chips ${i},${j} at least 1 mm apart (${g.toFixed(3)})`);}}
const dieMM2=PKG.die.w*PKG.die.d*100;assert.ok(dieMM2<=858&&dieMM2>780,`compute die ${dieMM2} mm² is near but under the 26 × 33 mm reticle`);
assert.ok(inside(ip,{x:0,z:0,w:PKG.lid.w-2*PKG.lid.wall,d:PKG.lid.d-2*PKG.lid.wall}),'interposer fits inside the lid walls');
assert.ok(inside({x:0,z:0,w:PKG.lid.w,d:PKG.lid.d},{x:0,z:0,w:PKG.sub.w,d:PKG.sub.d}),'lid sits on the substrate');
assert.ok(PKG.plate.w>=PKG.lid.w&&PKG.plate.d>=PKG.lid.d,'cold plate covers the lid');
checks.push(`12 chips inside the interposer, ≥ ${(minGap*10).toFixed(1)} mm apart; compute die ${dieMM2.toFixed(0)} mm² (reticle 858 mm²)`);

// ---- vertical stack: contiguous layers, one table for the 3D model and the section window ----
const order=['bga','sub','c4','ip','ub','die','tim','lid','gap','plate'];for(let i=1;i<order.length;i++)near(Y[order[i]][0],Y[order[i-1]][1],1e-12,`${order[i]} sits on ${order[i-1]}`);
for(const L of LAYERS.filter(l=>l.key!=='pcb')){const t=L.key==='plate'?PKG.plate.t:L.key==='lid'?PKG.lid.t:L.key==='die'?PKG.die.t:L.key==='sub'?PKG.sub.t:L.key==='ip'?PKG.ip.t:PKG[L.key];near(L.um,t*1e4,1e-6,`${L.key} thickness in the section table`);}
assert.equal(PKG.hbm.t,PKG.die.t,'HBM stacks and compute dies are ground to the same height');
const H=hbmLayers();assert.equal(H.filter(l=>l.kind==='dram').length,PUBLIC.hbmHigh);near(H.at(-1).y1,PUBLIC.hbmMaxUm,1e-9,'HBM4 stack height = JEDEC 775 µm');assert.ok(H.every(l=>l.um>0),'every HBM layer has positive thickness');
const S=hbmStack();near(S.gb,PUBLIC.hbmGB/8,1e-12,'36 GB per stack');near(S.gb,PUBLIC.hbmHigh*PUBLIC.hbmDieGb/8,1e-12,'12 × 24 Gb = 36 GB');near(S.pinGbps,9.375,1e-9,'19.2 TB/s ÷ 8 ÷ 2048 bit');near(S.readAllMs,15,1e-9,'288 GB at 19.2 TB/s');
near(hbmStack(PUBLIC.bwPeak).pinGbps,10.74,.01,'22 TB/s → 10.7 Gb/s per pin');
checks.push(`stack of ${order.length} layers contiguous; HBM4 = base + ${PUBLIC.hbmHigh} DRAM = ${H.at(-1).y1} µm; 36 GB, ${S.pinGbps} Gb/s per pin, 288 GB read in ${S.readAllMs} ms`);

// ---- board: packages, CPU, SOCAMM, connectors inside the board and clear of each other ----
const B={x:0,z:0,w:BOARD.w,d:BOARD.d},parts=[...BOARD.gpus.map(([x,z])=>({x,z,w:PKG.sub.w,d:PKG.sub.d,k:'gpu'})),{x:BOARD.cpu[0],z:BOARD.cpu[1],w:BOARD.cpuSize,d:BOARD.cpuSize,k:'cpu'},
  ...BOARD.socamm.map(([x,z])=>({x,z,w:BOARD.socammSize[0],d:BOARD.socammSize[1],k:'socamm'})),...BOARD.nvlink.map(([x,z])=>({x,z,w:9,d:1.6,k:'nvlink'})),...BOARD.edge.map(([x,z])=>({x,z,w:6,d:1.3,k:'edge'}))];
let minBoard=Infinity;for(let i=0;i<parts.length;i++){assert.ok(inside(parts[i],B,['nvlink','edge'].includes(parts[i].k)?0:.3),`${parts[i].k} ${i} on the board`);for(let j=0;j<i;j++){const g=gap(parts[i],parts[j]);minBoard=Math.min(minBoard,g);assert.ok(g>=.15,`${parts[i].k} ${i} clear of ${parts[j].k} ${j} (${g.toFixed(2)})`);}}
assert.equal(BOARD.socamm.length,PUBLIC.superchip.socamm);assert.equal(BOARD.gpus.length,PUBLIC.superchip.gpus);assert.equal(BOARD.nvlink.length,2);assert.equal(BOARD.edge.length,3);
const PL=plumbing();assert.ok(PL.yS>=Y.plate[1]&&PL.yR>PL.yS+.6,'return manifold passes above the supply manifold');assert.ok(PL.zS>BOARD.gpus[0][1]+PKG.plate.d/2&&PL.zR<BOARD.socamm[0][1],'manifolds run between the GPUs and the CPU zone');
checks.push(`board ${BOARD.w} × ${BOARD.d} cm: 2 GPUs, Vera, 8 SOCAMM2, 2 + 3 connectors, ≥ ${(minBoard*10).toFixed(1)} mm clearance; supply/return manifolds do not cross`);

// ---- published totals agree with each other ----
const R=PUBLIC.rack;near(R.gpus*PUBLIC.hbmGB/1000,R.hbmTB,.05,'72 × 288 GB = 20.7 TB');near(R.gpus*PUBLIC.nvlink,R.nvlink,1e-9,'72 × 3 TB/s');near(R.gpus*PUBLIC.fp4Sparse,R.fp4Sparse,1e-9,'72 × 50 PF');near(R.gpus*PUBLIC.fp4,R.fp4,1e-9,'72 × 35 PF');
near(R.gpus*PUBLIC.bw,R.bw,.02*R.bw,'72 × 19.2 TB/s ≈ 1,400 TB/s');near(R.cpus*PUBLIC.vera.cores,R.cores,1e-9,'36 × 88 cores');near(PUBLIC.superchip.hbmGB,2*PUBLIC.hbmGB,1e-9,'superchip HBM');
const slots=rackLayout(),comp=slots.filter(s=>s.kind==='compute'),sw=slots.filter(s=>s.kind==='switch');assert.equal(comp.length,R.computeTrays);assert.equal(sw.length,R.switchTrays);assert.equal(comp.length*PUBLIC.tray.gpus,R.gpus,'18 trays × 4 GPUs');assert.equal(sw.length*4,R.switchChips,'9 trays × 4 switch chips');
assert.ok(slots.every(s=>s.y0>8&&s.y1<RACK.h-6),'trays inside the rack');for(let i=1;i<slots.length;i++)assert.ok(slots[i].y1<=slots[i-1].y0+1e-9,'trays do not overlap');assert.ok(TRAY_PICK<comp.length);
checks.push('rack totals = 72 × per-GPU values (HBM, NVLink, NVFP4, bandwidth within 2%); 18 × 4 GPUs, 9 × 4 switch chips; trays stacked without overlap');

// ---- roofline model ----
const r1=roofline({modelB:1000,prec:'fp4',batch:1});assert.equal(r1.bound,'memory');near(r1.weightGB,562.5,1e-9,'1T NVFP4 = 562.5 GB');assert.equal(r1.gpus,3);near(r1.tMem,562.5/(3*19200),1e-12,'read time');
let prev=0;for(const b of [1,2,4,8,16,32,64,128,256,512,1024]){const r=roofline({modelB:1000,prec:'fp4',batch:b});assert.ok(r.tokens>=prev,'throughput never falls with batch');prev=r.tokens;assert.ok(r.util<=1+1e-12);near(r.step,Math.max(r.tMem,r.tComp),1e-15,'step = max');}
for(const prec of Object.keys(PRECISION)){const P=PRECISION[prec],bStar=PUBLIC[prec==='fp4'?'fp4':prec]*1e15/(PUBLIC.bw*1e12)*P.bytes/2,lo=roofline({modelB:70,prec,batch:Math.floor(bStar*.9)}),hi=roofline({modelB:70,prec,batch:Math.ceil(bStar*1.1)});
  assert.equal(lo.bound,'memory',`${prec} below the ridge`);assert.equal(hi.bound,'compute',`${prec} above the ridge`);near(lo.ridge,P.pf*1e15/(PUBLIC.bw*1e12),1e-9,'ridge');}
assert.ok(roofline({modelB:1000,prec:'bf16',batch:1}).gpus>roofline({modelB:1000,prec:'fp4',batch:1}).gpus,'BF16 needs more GPUs than NVFP4');
const rb=roofline({modelB:70,prec:'fp4',batch:1},B300),rr=roofline({modelB:70,prec:'fp4',batch:1});near(rr.tokens/rb.tokens,PUBLIC.bw/B300.bw,1e-9,'memory-bound speed-up = bandwidth ratio');
checks.push(`roofline: 1T NVFP4 = 562.5 GB on 3 GPUs, ${r1.perUser.toFixed(0)} tokens/s per user at batch 1; ridge crossings for all precisions; memory-bound speed-up over B300 = ${(PUBLIC.bw/B300.bw).toFixed(1)}×`);

// ---- liquid cooling energy balance ----
for(const P of [1000,1800,2300])for(const dT of [4,10,20]){const t=thermal(P,dT);near(t.lpm/6e4*WATER.rho*WATER.cp*dT,P,1e-6,'Q = ṁ c ΔT');near(t.outlet,PUBLIC.inletC+dT,1e-12,'outlet');near(t.rackGPUkW,P*72/1000,1e-9,'rack heat');}
assert.ok(thermal(1800,5).lpm>thermal(1800,10).lpm,'smaller ΔT needs more water');const t0=thermal();near(t0.lpm,2.61,.01,'1800 W at ΔT 10 K');
checks.push(`cooling: Q = ṁ·c·ΔT at 9 operating points; 1800 W needs ${t0.lpm.toFixed(2)} L/min, ${t0.flux.toFixed(0)} W/cm² on the dies, ${t0.rackGPUkW.toFixed(0)} kW per rack`);

// ---- generations ----
const rub=GENERATIONS.at(-1);assert.equal(rub.trans,PUBLIC.transistors);assert.equal(rub.layout.hbm.length,8);assert.equal(rub.layout.io.length,2);
for(const g of GENERATIONS){assert.equal(g.layout.hbm.length,g.key==='h100'?6:8,`${g.model} HBM sites`);for(const d of [...g.layout.dies,...g.layout.hbm])assert.ok(Math.abs(d[0])+d[2]/2<=g.layout.ip[0]/2+1e-9&&Math.abs(d[1])+d[3]/2<=g.layout.ip[1]/2+1e-9,`${g.model} chips inside its interposer`);}
for(let i=1;i<GENERATIONS.length;i++)assert.ok(GENERATIONS[i].bw>=GENERATIONS[i-1].bw&&GENERATIONS[i].year>GENERATIONS[i-1].year,'bandwidth grows each generation');
checks.push('four generations: chips inside each interposer; bandwidth 3.35 → 8 → 8 → 19.2 TB/s');

// ---- modes: deterministic, finite, monotonic where it should be ----
for(const k of Object.keys(MODES)){let last=null;for(let i=0;i<=1000;i++){const p=i/1000,a=sample(k,p),b=sample(k,p);assert.deepEqual(a,b,`${k} deterministic at ${p}`);finite(a);assert.ok(a.phase>=0&&a.phase<MODES[k].phases.length);
  if(last){for(const s of EXPLODE_ORDER)assert.ok(a.explode[s]>=last.explode[s]-1e-12,`${k} explode never folds back`);assert.ok(a.cut>=last.cut-1e-12&&a.tray>=last.tray-1e-12);}last=a;}}
const e1=sample('explode',1);for(const s of EXPLODE_ORDER)near(e1.explode[s],1,1e-12,`${s} fully exploded`);
for(const k of EXPLODE_ORDER)assert.ok(SYSTEMS[k]&&EXPLODE[k],`${k} has a system and an offset`);
const ups=['substrate','interposer','compute','hbm','lid','coldplate'].map(k=>EXPLODE[k][1]);for(let i=1;i<ups.length;i++)assert.ok(ups[i]>ups[i-1],'exploded layers keep their stacking order');
assert.ok(EXPLODE.hbm[1]-EXPLODE.compute[1]>PKG.die.t,'HBM clears the dies when exploded');
const fs=flowState(.7);assert.equal(fs.stage,3);assert.ok(fs.lit[0]===1&&fs.lit[4]===0);assert.equal(sample('section',1).cut,1);assert.equal(sample('exterior',1).lid,1);
checks.push(`${Object.keys(MODES).length} modes × 1001 samples deterministic and finite; explode and cut monotonic; exploded layers keep stacking order`);

console.log(JSON.stringify({passed:true,checks},null,1));
