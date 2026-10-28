import assert from 'node:assert/strict';
import {PUBLIC,STAGES,CANS,CAN_WALL,FRAME,PTR,PUMP,COND,ROD_ANGLES,rodRadius,DIL,FINGER,SHIELD,PKG,CHIP,CLUSTER,ATTEN,MODES,SYSTEMS,EXPLODE_ORDER,STRETCH,DEFAULT_FLOW,COOL,
  lines,lineCounts,ampSites,nth,tEff,noiseChain,readoutChain,coolPower,baseTemp,cooldown,f01,rabi,surfaceCode,CHIP_LAYOUT,couplerCount,chipXZ,patch,
  logicalError,lambdaAt,distanceFor,physQubits,qecCycle,QEC_A,sample,SYC_LAYOUT} from '../src/data.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{for(const [k,v] of Object.entries(o||{})){if(typeof v==='number')assert.ok(Number.isFinite(v),`${path}${k} is finite`);else if(v&&typeof v==='object')finite(v,`${path}${k}.`);}};
const checks=[];

// ---- the chip: 105 qubits, 3.47 average connectivity, the distance-7 code uses 49 + 48 + 4 = 101 ----
const Q=CHIP_LAYOUT.qubits,roles={};for(const q of Q)roles[q.role]=(roles[q.role]||0)+1;
assert.equal(Q.length,PUBLIC.qubits,'105 qubits');assert.deepEqual(roles,{data:49,measure:48,leak:4,spare:4});
assert.equal(roles.data+roles.measure+roles.leak,PUBLIC.d7.total,'101 qubits in the distance-7 experiment');
assert.equal(new Set(Q.map(q=>q.u+','+q.v)).size,Q.length,'one qubit per lattice site');
const conn=2*couplerCount()/Q.length;near(conn,PUBLIC.connectivity,.005,'average connectivity');
for(const [a,b] of CHIP_LAYOUT.edges){const A=Q[a],B=Q[b];assert.equal(Math.abs(A.u-B.u)+Math.abs(A.v-B.v),1,'couplers join nearest neighbours');}
for(const q of Q){const [x,z]=chipXZ(q);assert.ok(Math.abs(x)<CHIP.die/2-.03&&Math.abs(z)<CHIP.die/2-.03,`qubit ${q.i} on the die`);}
assert.ok(CHIP.die<CHIP.base,'qubit die smaller than the wiring die');
checks.push(`chip: ${Q.length} qubits (49 data, 48 measure, 4 leakage, 4 spare), ${couplerCount()} couplers → connectivity ${conn.toFixed(3)} (Google 3.47)`);

// ---- surface code: stabiliser counts, weights, commutation, patches on the chip ----
for(const d of [3,5,7,9]){const c=surfaceCode(d,0);assert.equal(c.data.length,d*d);assert.equal(c.stab.length,d*d-1,`d=${d}: d² − 1 stabilisers`);
  assert.ok(c.stab.every(s=>s.data.length===4||s.data.length===2),'weight 4 inside, 2 on the boundary');
  for(const a of c.stab)for(const b of c.stab)if(a.type!==b.type)assert.equal(a.data.filter(x=>b.data.includes(x)).length%2,0,`X and Z stabilisers commute (d=${d})`);}
for(const d of [3,5,7]){const P=patch(d);assert.equal(P.data.length,d*d);assert.equal(P.stab.length,d*d-1);for(const s of P.stab)for(const qi of s.data)assert.ok(CHIP_LAYOUT.edges.some(([a,b])=>(a===s.q&&b===qi)||(b===s.q&&a===qi)),`d=${d}: measure qubit coupled to each of its data qubits`);}
assert.equal(physQubits(7),97);assert.equal(physQubits(27),1457);
checks.push('surface code d = 3…9: d² − 1 stabilisers, weights 4/2, X/Z commute; d = 3, 5, 7 patches sit on the chip with every check wired by a coupler');

// ---- logical error model reproduces the paper ----
near(logicalError(7)*100,PUBLIC.eps7,1e-9,'ε7 = 0.143%');near(logicalError(5)/logicalError(7),PUBLIC.lambda,1e-9,'Λ = ε5/ε7');near(logicalError(3)/logicalError(5),PUBLIC.lambda,1e-9,'Λ = ε3/ε5');
near(logicalError(5)*100,PUBLIC.eps5,.04,'ε5 within 0.04 points of the measured 0.269%');
assert.equal(distanceFor(1e-6),27);assert.equal(distanceFor(1e-6,PUBLIC.lambda),Infinity,'at threshold, no distance helps');
assert.ok(logicalError(9,.5)<logicalError(9,1),'lower physical error, lower logical error');assert.ok(lambdaAt(2.5)<1&&logicalError(9,2.5)>logicalError(7,2.5),'above threshold, bigger codes are worse');
for(const d of [3,5,7])for(let c=0;c<200;c++){const r=qecCycle(d,c,1),P=r.patch;
  assert.deepEqual(qecCycle(d,c,1),r,'deterministic');for(const q of r.det)assert.ok(P.stab.some(s=>s.q===q),'detections are measure qubits');
  // with no measurement errors, detections are exactly the stabilisers with odd overlap
  if(!r.flip.length)for(const s of P.stab){const e=s.type==='Z'?r.xErr:r.zErr;assert.equal(r.det.includes(s.q),s.data.filter(x=>e.includes(x)).length%2===1);}}
checks.push(`QEC: ε7 = ${PUBLIC.eps7}%, Λ = ${PUBLIC.lambda} reproduced, ε5 model ${(logicalError(5)*100).toFixed(3)}% vs measured ${PUBLIC.eps5}%; 10⁻⁶ needs d = 27 (1,457 qubits); 600 animated cycles consistent`);

// ---- refrigerator geometry ----
for(let i=1;i<STAGES.length;i++){assert.ok(STAGES[i].y-STAGES[i].t>STAGES[i+1]?.y||i===STAGES.length-1,`stage ${i} above the next`);assert.ok(STAGES[i].T<STAGES[i-1].T,'colder going down');assert.ok(STAGES[i].r<=STAGES[i-1].r,'plates narrow going down');}
// shields nest: each can hangs inside the plate above, outside the plates below, and below everything it encloses
CANS.forEach((c,i)=>{const si=STAGES.findIndex(s=>s.key===c.stage);assert.ok(c.r<=STAGES[si].r,`${c.key} hangs from its plate rim`);for(let j=si+1;j<STAGES.length;j++)assert.ok(STAGES[j].r<c.r-CAN_WALL,`${c.key} clears the ${STAGES[j].key} plate`);
  if(i)assert.ok(c.r<CANS[i-1].r-CAN_WALL&&c.bottom>CANS[i-1].bottom,`${c.key} nests inside ${CANS[i-1].key}`);assert.ok(c.bottom<SHIELD.y0,'cans enclose the chip shield');});
assert.ok(CANS[0].r<FRAME.half-FRAME.post/2,'vacuum can fits inside the frame');
const L=lines(),n=lineCounts();assert.equal(L.length,n.total);assert.equal(n.total,428);assert.equal(n.coupler,182);
let minGap=Infinity;for(let i=0;i<L.length;i++)for(let j=0;j<i;j++)minGap=Math.min(minGap,Math.hypot(L[i].x-L[j].x,L[i].z-L[j].z));
assert.ok(minGap>=2*.27+.03,`attenuators (r 0.27) do not touch: ${minGap.toFixed(3)}`);
const rMax=Math.max(...L.map(l=>Math.hypot(l.x,l.z)));assert.ok(rMax<STAGES.at(-1).r-2,'all lines pass inside the smallest plate');
for(const l of L){assert.ok(Math.hypot(l.x-PTR.x,l.z-PTR.z)>PTR.r1+.5,'clear of the pulse tube');assert.ok(Math.hypot(l.x-PUMP.x,l.z-PUMP.z)>PUMP.r+.5,'clear of the pumping line');
  for(let i=0;i<STAGES.length-1;i++)for(const a of ROD_ANGLES)assert.ok(Math.hypot(l.x-Math.cos(a)*rodRadius(i),l.z-Math.sin(a)*rodRadius(i))>.9,'clear of support rods');}
const perCluster=[...Array(CLUSTER.n)].map((_,c)=>L.filter(l=>l.cluster===c).length);assert.ok(Math.max(...perCluster)-Math.min(...perCluster)<=1,'clusters evenly filled');
const A=ampSites();assert.equal(A.hemt.length,n.roOut);assert.equal(A.impa.length,n.roOut);assert.equal(A.iso.length,2*n.roOut);
for(const h of A.hemt){assert.ok(Math.hypot(h.x-PTR.x,h.z-PTR.z)>PTR.r2+1.6&&Math.hypot(h.x-PUMP.x,h.z-PUMP.z)>PUMP.r+1.6,'HEMT clear of the tubes');}
for(const set of [A.hemt,A.impa,A.iso])for(let i=0;i<set.length;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot(set[i].x-set[j].x,set[i].z-set[j].z)>1.5,'amplifier boxes do not overlap');
assert.ok(Math.min(...A.impa.map(h=>Math.hypot(h.x,h.z)))-.9>DIL.mc.r,'IMPAs clear of the mixing chamber');
assert.ok(DIL.still.y1<STAGES[3].y-STAGES[3].t&&DIL.still.y0>DIL.chx.y1&&DIL.chx.y0>STAGES[4].y&&DIL.steps.y1<STAGES[4].y-STAGES[4].t&&DIL.steps.y0>DIL.mc.y1&&DIL.mc.y0>=STAGES[5].y,'dilution unit stacked between its plates');
assert.ok(FINGER.y1<=STAGES[5].y-STAGES[5].t&&SHIELD.y1<=FINGER.y0&&PKG.y-PKG.t/2>SHIELD.y0&&PKG.w/2*Math.SQRT2<SHIELD.r-.6,'package inside the shield under the mixing chamber');
assert.ok(SHIELD.y0-STRETCH*5>0,'exploded view stays above the floor');
checks.push(`fridge: 6 stages colder and narrower going down; 5 shields nest; ${L.length} lines ≥ ${(minGap*10).toFixed(1)} mm apart, clear of pulse tube, pumping line and rods; ${A.hemt.length} HEMT / ${A.impa.length} IMPA / ${A.iso.length} isolators placed without overlap`);

// ---- thermal photons and the attenuator chain ----
near(nth(6,300),1041.3,.1,'300 K at 6 GHz');assert.ok(nth(6,.01)<1e-12,'10 mK at 6 GHz');near(tEff(6,nth(6,.05)),.05,1e-9,'T_eff inverts n_th');
const ch=noiseChain(6);near(ch.total,60,0,'60 dB on a drive line');assert.ok(ch.n<.005&&ch.tEff<.06,`chip sees ${ch.n} photons (${ch.tEff} K)`);
for(let i=1;i<ch.steps.length;i++)assert.ok(ch.steps[i].n<=ch.steps[i-1].n+1e-12,'noise never grows down the chain');
assert.ok(noiseChain(6,[0,0,0,0,0]).n>1000&&noiseChain(6,[0,20,0,20,0]).n>noiseChain(6,[0,20,0,20,20]).n,'removing attenuators lets heat through');
const r1=readoutChain(),r0=readoutChain(4.6,false);assert.ok(r1.tSys<.2&&r0.tSys>1.9&&r1.tSys>=r1.tQuantum,'IMPA brings the chain near the quantum limit');
checks.push(`noise: 1,041 photons at 300 K → ${ch.n.toExponential(2)} at the chip (T_eff ${(ch.tEff*1000).toFixed(0)} mK); readout ${(r1.tSys*1000).toFixed(0)} mK with IMPA vs ${r0.tSys.toFixed(2)} K without`);

// ---- dilution refrigerator ----
near(coolPower(.1)*1e6,453.6,.1,'450 µW at 100 mK (XLD450 spec > 450)');assert.ok(coolPower(.02)*1e6>14,'> 14 µW at 20 mK');
for(const load of [1,4,20])for(const flow of [.2,.54,1]){const T=baseTemp(load,flow);near(coolPower(T,flow)*1e6,load,1e-9,'steady state: cooling = load');}
near(baseTemp()*1000,9.39,.01,'about 10 mK with 4 µW');
let prev=null;for(let k=0;k<=240;k++){const c=cooldown(k/10);finite(c);if(prev)c.temps.forEach((T,i)=>assert.ok(T<=prev.temps[i]+1e-9,`stage ${i} never warms during cool-down`));c.temps.forEach((T,i)=>{if(i)assert.ok(T<=300+1e-9)});prev=c;}
assert.ok(prev.ready&&prev.circulating&&Math.abs(prev.temps[5]-baseTemp())<.001,'reaches base temperature in 24 h');assert.equal(cooldown(COOL.start-.1).circulating,false);
checks.push(`dilution: Q = 84ṅT² gives ${(coolPower(.1)*1e6).toFixed(0)} µW @ 100 mK, ${(coolPower(.02)*1e6).toFixed(1)} µW @ 20 mK; base ${(baseTemp()*1000).toFixed(1)} mK; cool-down monotonic, base reached at 24 h`);

// ---- transmon and Rabi drive ----
near(f01(0),5.713,.001,'sweet spot');assert.ok(f01(.2)<f01(0)&&f01(0)>5&&f01(0)<7,'in the 5–7 GHz band, tunable down');
const pi=rabi({omega:20,t:.025});near(pi.p1,1,1e-3,'25 ns π pulse at 20 MHz');near(rabi({omega:20,t:.05}).p1,0,2e-3,'2π returns');
for(const om of [5,20,50])for(const phi of [0,.01,.03])for(let k=0;k<=50;k++){const r=rabi({omega:om,phi,t:k/50*.25});assert.ok(Math.hypot(...r.bloch)<=1+1e-9,'Bloch vector inside the sphere');assert.ok(r.p1<=r.maxP1+1e-3,'detuning caps the flip');}
assert.ok(rabi({omega:20,phi:.04}).delta<-20&&rabi({omega:20,phi:.04}).maxP1<.5,'> 20 MHz detuning blocks most of the flip');
checks.push(`qubit: f01 ${f01(0).toFixed(3)} GHz; 20 MHz Rabi → π pulse ${pi.piNs} ns (Sycamore 25 ns); Bloch vector bounded; detuning caps the flip`);

// ---- modes ----
for(const k of Object.keys(MODES)){let last=null;for(let i=0;i<=1000;i++){const p=i/1000,a=sample(k,p),b=sample(k,p);assert.deepEqual(a,b,`${k} deterministic`);finite(a);assert.ok(a.phase>=0&&a.phase<MODES[k].phases.length);
  if(last&&k!=='signal'){for(const s of EXPLODE_ORDER)assert.ok(a.explode[s]>=last.explode[s]-1e-12,`${k} explode never folds back`);assert.ok(a.stretch>=last.stretch-1e-12&&a.cans.every((c,j)=>c>=last.cans[j]-1e-12),`${k} cans and stretch monotonic`);}last=a;}}
assert.deepEqual(sample('exterior',0).cans,[0,0,0,0,0]);assert.deepEqual(sample('exterior',1).cans,[1,1,1,1,1]);
const e1=sample('explode',1);for(const s of EXPLODE_ORDER)near(e1.explode[s],1,1e-12,`${s} fully exploded`);assert.equal(e1.flipOpen,1);
for(const k of EXPLODE_ORDER)assert.ok(SYSTEMS[k],`${k} has a system`);assert.equal(Object.keys(SYSTEMS).length,9);
assert.equal(sample('qubit',.5).flipOpen,1);assert.equal(sample('qec',.5).open,1);assert.ok(sample('signal',.5).zoom>.9&&sample('signal',.2).zoom===0);
assert.equal(SYC_LAYOUT.length,PUBLIC.sycamore.qubits);
checks.push(`${Object.keys(MODES).length} modes × 1001 samples deterministic and finite; cans, stretch and explode monotonic`);
console.log(JSON.stringify({passed:true,checks},null,1));
