import assert from 'node:assert/strict';
import {PUBLIC,N1,STACK,SYSTEMS,EXPLODE,MODES,HEAD,LAYERS,SITES,SITES_CFG,VESSELS,THREAD,INSERT,BLOCK,MICRO_VESSELS,REC_THREADS,DECODE,DATA,DEVICES,SURG,
  sample,implantSite,ellipsoidPoint,vesselClearance,microClearance,minSiteGap,electrodeDepths,threadState,needleCycle,session,unitCount,compression,asicCount,RAW_MBPS,len,sub,dot} from '../src/data.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{if(typeof o==='number')assert.ok(Number.isFinite(o),`non-finite ${path}`);else if(o&&typeof o==='object')for(const [k,v] of Object.entries(o))finite(v,path+'.'+k);};

// ---- public figures and what is derived from them ----
assert.equal(PUBLIC.electrodes,1024);assert.equal(PUBLIC.threads,64);assert.equal(THREAD.perThread,16,'1,024 ÷ 64');
assert.equal(N1.R*2,PUBLIC.implantD);assert.equal(N1.H,PUBLIC.implantH);assert.ok(PUBLIC.implantD<PUBLIC.quarterD,'smaller than a quarter');
near(RAW_MBPS,197.632,1e-9,'1,024 × 19.3 kHz × 10 bit');assert.ok(DATA.raw>PUBLIC.bleMbps*50,'raw stream is far beyond Bluetooth');assert.ok(DATA.spikesMbps<PUBLIC.bleMbps,'spike counts fit the radio');near(compression(),DATA.raw/DATA.spikesMbps,1e-12,'compression');
assert.equal(asicCount(),4,'256 channels per ASIC');assert.ok(PUBLIC.needleTip<PUBLIC.hairUm/3,'needle tip under a third of a hair');assert.ok(PUBLIC.threadThick[1]<PUBLIC.needleTip,'thread thinner than the needle');

// ---- the N1 stack: layers nest inside the enclosure without overlap ----
const layers=[N1.base,N1.pcb,N1.battery,N1.coil].map(l=>[l.z0,l.z1]);
for(let i=1;i<layers.length;i++)assert.ok(layers[i][0]>=layers[i-1][1]-1e-9,`layer ${i} sits above layer ${i-1}`);
for(const l of [N1.pcb,N1.battery,N1.coil])assert.ok(l.r<N1.cap.skirtR-.4,'inner layers fit inside the skirt');
assert.ok(N1.coil.z1<N1.cap.z1,'coil under the cap top');assert.ok(N1.ribbon.z>N1.base.z1&&N1.ribbon.z<N1.pcb.z0,'ribbon passes between the base and the PCB');
assert.deepEqual(Object.keys(SYSTEMS),STACK,'six systems in stack order');for(const k of STACK)assert.ok(EXPLODE[k]!==undefined,`explode offset for ${k}`);
for(let i=1;i<STACK.length;i++)assert.ok(EXPLODE[STACK[i]]<EXPLODE[STACK[i-1]],'explode keeps the stack order');

// ---- implant site: flush with the skull, above the cortex, on the left hemisphere top ----
{const s=implantSite();near(len(sub(s.top,ellipsoidPoint(LAYERS.skullOut,HEAD.siteDir))),0,1e-12,'top on the outer skull');
  near(len(s.n),1,1e-12,'unit normal');assert.ok(s.top[0]>0&&s.n[1]>.8,'left hemisphere, near the vertex');
  assert.ok(s.gap>0&&s.gap<.003,`implant bottom stays above the cortex, gap ${(s.gap*1000).toFixed(2)} mm`);
  assert.ok(PUBLIC.implantH/1000>HEAD.skull,'the implant is a little thicker than the skull');}

// ---- 64 insertion sites: inside the zone, clear of vessels and of each other ----
assert.equal(SITES.length,PUBLIC.threads);
for(const p of SITES){assert.ok(Math.hypot(...p)<=SITES_CFG.zone+1e-9,'inside the insertion zone');assert.ok(vesselClearance(p)>=SITES_CFG.clear,'clear of every surface vessel');assert.ok(Math.hypot(...p)<SITES_CFG.window,'inside the craniectomy');}
assert.ok(minSiteGap()>=PUBLIC.threadGapMin,`threads at least 300 µm apart (${minSiteGap().toFixed(3)} mm)`);
assert.equal(new Set(SITES.map(p=>p.join())).size,64,'unique sites');
// the serpentine order keeps moves short: no hop longer than a few pitches
{let worst=0;for(let i=1;i<SITES.length;i++)worst=Math.max(worst,Math.hypot(SITES[i][0]-SITES[i-1][0],SITES[i][1]-SITES[i-1][1]));assert.ok(worst<4*SITES_CFG.pitch+1e-9,`longest robot hop ${worst.toFixed(2)} mm`);}

// ---- electrodes along a thread ----
{const d=electrodeDepths();assert.equal(d.length,16);d.forEach(x=>assert.ok(x>0&&x<THREAD.depth,'every electrode is below the surface'));
  for(let i=1;i<16;i++)near(d[i-1]-d[i],THREAD.pitch,1e-12,'even pitch');assert.ok(d[0]<BLOCK.layers[4][2],'deepest electrode still in grey matter');}

// ---- surgery timeline: continuous, monotone, every thread counted once ----
{let prev=0;for(let n=0;n<=4000;n++){const p=n/4000,s=sample('surgery',p);finite(s);assert.ok(s.inserted>=prev,'inserted never decreases');assert.ok(s.inserted-prev<=1,'one thread at a time');prev=s.inserted;
    if(s.current>=0){assert.ok(s.needle.y>=-THREAD.depth-1e-9,'needle never goes below target depth');assert.ok(s.needle.y<=3+1e-9);}}
  assert.equal(sample('surgery',SURG.insert[0]-1e-6).inserted,0);assert.equal(sample('surgery',SURG.insert[1]).inserted,64);assert.equal(sample('surgery',1).inserted,64);
  near(sample('surgery',1).time.old,64*PUBLIC.robotOldS,1e-9,'64 × 17 s');near(sample('surgery',1).time.next,96,1e-9,'64 × 1.5 s');
  for(let c=0;c<=1;c+=.001){const a=needleCycle(c),b=needleCycle(Math.min(1,c+.001));assert.ok(Math.abs(a.y-b.y)<.06,'needle moves continuously');}
  for(let u=0;u<1;u+=.0005){const t=threadState(u);assert.ok(t.k>=0&&t.k<64);}}

// ---- insert lab: hooked until the bottom, thread stays at depth, site clear of vessels ----
{for(let n=0;n<=1000;n++){const s=sample('insert',n/1000);finite(s);if(s.thread==='left')near(s.threadTip[1],-THREAD.depth,1e-12,'thread left at target depth');if(s.thread==='inserting')assert.ok(s.hooked,'needle holds the thread while inserting');assert.ok(s.depth<=THREAD.depth+1e-12);}
  assert.ok(microClearance([INSERT.site[0],INSERT.site[2]])>.2,'insert site keeps clear of the drawn vessels');
  for(const p of REC_THREADS){assert.ok(microClearance(p)>.15,'record threads avoid vessels');assert.ok(Math.abs(p[0])<BLOCK.x&&Math.abs(p[1])<BLOCK.z,'inside the block');}}

// ---- decoder: deterministic, more working electrodes → more information, calibrated near public scores ----
{const a=session(),b=session({T:DECODE.session});assert.equal(a.bps,b.bps,'cached session is the default');
  const fresh=JSON.stringify(session({electrodes:1024,retract:0,T:20}).frames.slice(0,200));assert.equal(fresh,JSON.stringify(session({electrodes:1024,retract:0,T:20}).frames.slice(0,200)),'deterministic');
  assert.equal(unitCount(),Math.round(1024*PUBLIC.yield2019));assert.ok(unitCount({retract:.85})<unitCount()*.4,'85 % retraction loses most units');
  const full=session(),ret=session({retract:.85}),big=session({electrodes:3000});
  assert.ok(full.bps>ret.bps,`retraction lowers BPS (${full.bps.toFixed(2)} > ${ret.bps.toFixed(2)})`);assert.ok(big.bps>=full.bps,'3,000 electrodes do at least as well');
  assert.ok(full.bps>6&&full.bps<PUBLIC.bpsRecord,`default model lands in the published range (${full.bps.toFixed(2)} BPS)`);
  near(full.bits,Math.log2(35*35-1),1e-12,'bits per selection');
  for(const f of full.frames){assert.ok(f.cur[0]>=0&&f.cur[0]<1&&f.cur[1]>=0&&f.cur[1]<1,'cursor stays on screen');assert.equal(f.spikes.length,48);}
  assert.equal(full.correct+full.wrong,full.sel.length);}

// ---- comparison ----
assert.equal(DEVICES.length,5);assert.equal(DEVICES.find(d=>d.id==='n1').electrodes,PUBLIC.electrodes);assert.equal(DEVICES.find(d=>d.id==='utah').electrodes,100);assert.equal(DEVICES.find(d=>d.id==='stentrode').electrodes,16);
assert.equal(DEVICES.find(d=>d.id==='layer7').electrodes,1024);assert.equal(DEVICES.find(d=>d.id==='connexus').electrodes,421);

// ---- every mode samples to finite, deterministic states with a valid phase ----
for(const [m,def] of Object.entries(MODES))for(let n=0;n<=1000;n++){const p=n/1000,s=sample(m,p);finite(s.frame||{});assert.ok(s.phase>=0&&s.phase<def.phases.length,`${m} phase`);if(n%50===0)assert.deepEqual(s,sample(m,p),'deterministic');}
for(const m of Object.keys(MODES)){let last=0;for(let n=0;n<=1000;n++){const ph=sample(m,n/1000).phase;assert.ok(ph>=last,`${m} phases advance`);last=ph;}}
console.log(`Neuralink check passed: N1 stack, implant site, 64 vessel-clear sites (min gap ${minSiteGap().toFixed(2)} mm), surgery timeline, needle insertion, decoder ${session().bps.toFixed(1)} BPS, comparison.`);
