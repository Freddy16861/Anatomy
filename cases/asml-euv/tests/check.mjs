import assert from 'node:assert/strict';
import {PUBLIC,BOX,OPTICS,MIRRORS,P0,IF,COLLECTOR,collectorPoint,collectorRadius,LASER,STAGE,RETICLE_Y,WAFER_Y,DROP,DROPLET_DIR,FIELDS_NXE,FIELDS_EXE,SCAN,STEP,MODES,SYSTEMS,EXPLODE,GENERATIONS,CHUCK_HALF,K1,
  sample,lightBudget,reflections,chiefRayDeg,throughput,powerFor,cd,dof,photons,photonEV,dropTime,dropletState,scanState,chuckPositions} from '../src/data.js';
import {beamSegments} from '../src/light.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{for(const [k,v] of Object.entries(o)){if(typeof v==='number')assert.ok(Number.isFinite(v),`${path}${k} is finite`);else if(v&&typeof v==='object')finite(v,`${path}${k}.`);}};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],len=a=>Math.hypot(a[0],a[1]),unit=a=>{const l=len(a);return [a[0]/l,a[1]/l];},dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const segDist=(p,a,b)=>{const d=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),d)/dot(d,d)));return len(sub(p,[a[0]+d[0]*t,a[1]+d[1]*t]));};
const segSeg=(a,b,c,d)=>Math.min(segDist(a,c,d),segDist(b,c,d),segDist(c,a,b),segDist(d,a,b));
const checks=[];

// ---- light path: law of reflection, the 6° chief ray, clearances, and everything inside its housing ----
for(const M of MIRRORS.filter(m=>m.normal)){const i=OPTICS.indexOf(OPTICS.find(o=>o.key===M.key)),a=unit(sub(OPTICS[i-1].at,M.at)),b=unit(sub(OPTICS[i+1].at,M.at));
  near(dot(a,M.normal),dot(b,M.normal),1e-12,`${M.key}: angle in = angle out`);assert.ok(dot(a,M.normal)>0,`${M.key} faces the beam`);}
near(chiefRayDeg(),6,.15,'light reaches the reticle at about 6°');
const mask=MIRRORS.find(m=>m.key==='mask');assert.ok(mask.normal[1]<-.999,'reticle faces down');near(mask.at[1],RETICLE_Y,1e-12,'reticle plane');near(OPTICS.at(-1).at[1],WAFER_Y,1e-12,'wafer plane');
// each mirror as a chord across its face; beams must clear every mirror they do not touch, mirrors must not touch each other
const chord=M=>{const t=[-M.normal[1],M.normal[0]];return [[M.at[0]+t[0]*M.r,M.at[1]+t[1]*M.r],[M.at[0]-t[0]*M.r,M.at[1]-t[1]*M.r]];};
const faces=MIRRORS.filter(m=>m.normal);let minBeam=Infinity,minMirror=Infinity;
for(let i=0;i<OPTICS.length-1;i++)for(const M of faces){if(M.key===OPTICS[i].key||M.key===OPTICS[i+1].key)continue;const [c,d]=chord(M),g=segSeg(OPTICS[i].at,OPTICS[i+1].at,c,d);minBeam=Math.min(minBeam,g);assert.ok(g>.03,`beam ${OPTICS[i].key}→${OPTICS[i+1].key} clears ${M.key} (${g.toFixed(3)} m)`);}
for(let i=0;i<faces.length;i++)for(let j=0;j<i;j++){const g=segSeg(...chord(faces[i]),...chord(faces[j]));minMirror=Math.min(minMirror,g);assert.ok(g>.03,`${faces[i].key} and ${faces[j].key} apart (${g.toFixed(3)} m)`);}
const inBox=(p,x0,x1,y0,y1,m=0)=>p[0]>x0+m&&p[0]<x1-m&&p[1]>y0+m&&p[1]<y1-m;
for(const M of faces.filter(m=>m.sys==='illuminator'))assert.ok(inBox(M.at,.01,1.78,1.42,2.72,M.r*.5),`${M.key} inside the illuminator housing`);
for(const M of faces.filter(m=>m.sys==='pob'))assert.ok(inBox(M.at,-1.45,0,1.36,2.68,M.r*.5),`${M.key} inside the projection-optics housing`);
for(const o of [...OPTICS.map(o=>o.at),P0])assert.ok(inBox(o,BOX.x0,BOX.x1,0,o[0]>BOX.srcX?BOX.srcH:BOX.h,.1),`optic at ${o} inside the enclosure`);
assert.equal(reflections(PUBLIC.naNXE),11);assert.equal(faces.length,11);
checks.push(`light path: law of reflection at 11 surfaces, chief ray ${chiefRayDeg().toFixed(2)}° at the reticle, beams clear other mirrors by ≥ ${(minBeam*100).toFixed(1)} cm, mirrors ≥ ${(minMirror*100).toFixed(1)} cm apart`);

// ---- collector: a true ellipse with foci at the plasma and the intermediate focus ----
for(let i=0;i<=200;i++){const ph=COLLECTOR.phi0+(COLLECTOR.phi1-COLLECTOR.phi0)*i/200,X=collectorPoint(ph).xy;near(len(sub(X,P0))+len(sub(X,IF)),2*COLLECTOR.a,1e-9,'focal sum = 2a');
  // reflect the ray from the plasma about the numerical surface normal: it must head for IF
  const e=1e-5,A=collectorPoint(ph-e).xy,B=collectorPoint(ph+e).xy,t=unit(sub(B,A)),n=[-t[1],t[0]],din=unit(sub(X,P0)),k=2*dot(din,n),dout=[din[0]-k*n[0],din[1]-k*n[1]],toIF=unit(sub(IF,X));
  near(dot(dout,toIF),1,1e-6,`collector reflects to IF at φ=${ph.toFixed(2)}`);}
assert.ok(collectorRadius()>.25&&collectorRadius()<.4,`collector radius ${collectorRadius()}`);
near(len(sub(LASER.entry,P0)),.85,1e-9,'laser enters on the collector axis');near(dot(unit(sub(P0,LASER.entry)),COLLECTOR.axis),1,1e-12,'laser travels along the axis');
near(dot(DROPLET_DIR,COLLECTOR.axis),0,1e-12,'droplets cross the axis at right angles');
checks.push(`collector: ellipse a=${COLLECTOR.a.toFixed(3)} m reflects every sampled ray from the plasma into IF; Ø ${(collectorRadius()*200).toFixed(0)} cm; laser on axis through the centre hole`);

// ---- light budget and beams ----
const B=lightBudget();near(B.transmission,PUBLIC.reflect**11,1e-12,'0.7^11');near(B.wafer,PUBLIC.powerIF*PUBLIC.reflect**11,1e-9,'wafer power');assert.ok(B.wafer>4.5&&B.wafer<5.5);
for(let i=1;i<B.stations.length;i++)assert.ok(B.stations[i].power<B.stations[i-1].power,'power falls at every mirror');
const segs=beamSegments();assert.equal(segs.length,OPTICS.length+1);for(let ph=0;ph<MODES.light.phases.length;ph++)assert.ok(segs.some(s=>s.phase===ph),`light phase ${ph} has a beam`);
checks.push(`light budget: ${PUBLIC.powerIF} W at IF → ${B.wafer.toFixed(2)} W at the wafer (${(B.transmission*100).toFixed(2)}%); ${segs.length} beam segments over 6 phases`);

// ---- throughput, resolution, photons ----
assert.equal(FIELDS_NXE.length,PUBLIC.shots,'96 fields as in ASML spec conditions');assert.ok(FIELDS_EXE.length>=1.8*FIELDS_NXE.length,'half fields roughly double the count');
for(const f of FIELDS_NXE){const dx=Math.max(Math.abs(f.u)-16.5,0),dy=Math.max(Math.abs(f.v)-13,0);assert.ok(Math.hypot(dx,dy)<147,'every field touches the usable wafer');}
const th=throughput();near(th.wph,PUBLIC.wphNXE,1e-9,'calibrated to 220 wph');assert.ok(STEP>.05&&STEP<.15,`step ${STEP} s is plausible`);assert.equal(th.limited,'dose');
let prev=Infinity;for(let d=10;d<=80;d+=2){const w=throughput(250,d).wph;assert.ok(w<=prev+1e-9,'throughput falls with dose');prev=w;}
prev=0;for(let p=100;p<=800;p+=20){const w=throughput(p,30).wph;assert.ok(w>=prev-1e-9,'throughput rises with power');prev=w;}
assert.ok(throughput(5000,10).limited==='stage','a huge source hits the stage speed limit');
const exeP=powerFor(PUBLIC.wphEXE5200,PUBLIC.doseEXE5200,PUBLIC.naEXE);near(throughput(exeP,PUBLIC.doseEXE5200,PUBLIC.naEXE).wph,PUBLIC.wphEXE5200,1e-6,'powerFor round-trips');
assert.ok(exeP>=PUBLIC.powerHighNA,`High-NA needs ≥ 500 W in the model too (${exeP.toFixed(0)} W)`);
near(cd(PUBLIC.lambda,PUBLIC.naNXE),PUBLIC.cdNXE,1e-9,'13 nm at NA 0.33');near(cd(PUBLIC.lambda,PUBLIC.naEXE),PUBLIC.cdEXE,.25,'≈8 nm at NA 0.55 with the same k1');assert.ok(K1>.25&&K1<.4);
assert.ok(dof(PUBLIC.lambda,.55)<dof(PUBLIC.lambda,.33),'higher NA, shallower focus');
near(photonEV(13.5),91.8,.1,'EUV photon 92 eV');near(photonEV(13.5)/photonEV(193),193/13.5,1e-9,'photon energy ∝ 1/λ');
const ph=photons(30,13.5,.33);near(ph.perNm2,20.39,.01,'photons per nm² at 30 mJ/cm²');near(ph.noise,1/Math.sqrt(ph.n),1e-12);
checks.push(`throughput: 96 fields, step ${(STEP*1000).toFixed(0)} ms → 220 wph; High-NA needs ${exeP.toFixed(0)} W for 175 wph; k1 ${K1.toFixed(3)} → ${cd(13.5,.55).toFixed(2)} nm; ${ph.perNm2.toFixed(1)} photons/nm²`);

// ---- droplets ----
near(DROP.spacingMM,1.4,1e-9,'70 m/s ÷ 50 kHz');near(DROP.period,20,1e-9,'20 µs per droplet');
prev=-Infinity;for(let i=0;i<=2000;i++){const t=dropTime(i/2000);assert.ok(t>prev,'droplet clock runs forward');prev=t;const d=dropletState(t);finite(d);
  if(t<DROP.mainDelay)assert.equal(d.plasma,0,'no plasma before the main pulse');if(t<0)near(d.diam,PUBLIC.dropletUm,1e-9,'round droplet before the pre-pulse');}
near(dropTime(0),-6,1e-9);near(dropTime(1),DROP.period,1e-9);
prev=0;for(let t=0;t<=DROP.mainDelay;t+=.01){const d=dropletState(t);assert.ok(d.diam>=prev-1e-9,'pancake keeps spreading');prev=d.diam;near(d.diam**2*d.thick,PUBLIC.dropletUm**3*1.5,1e-6,'tin volume conserved (×1.5 shape factor)');}
checks.push('droplets: 1.4 mm spacing, 20 µs period, no plasma before the main pulse, pancake spreads at constant volume');

// ---- scan: the slit, the 4× reticle, constant scan speed, no chuck collisions ----
const L=PUBLIC.field[1]+SCAN.slitMM;let exposedTime=0,minGap=Infinity;
for(let i=0;i<=20000;i++){const t=th.tWafer*i/20000,s=scanState(t);finite(s);
  if(s.active){const f=FIELDS_NXE[s.field];assert.ok(Math.abs(s.wafer[0]-f.u)<=L/2+1e-9||!s.scanning,'slit stays on the field while scanning');near(s.reticle,-(s.wafer[0]-f.u)*4,1e-9,'reticle = −4 × wafer offset');
    if(s.scanning){exposedTime+=th.tWafer/20000;const s2=scanState(t+1e-4);if(s2.scanning&&s2.field===s.field)near((s2.wafer[0]-s.wafer[0])/1e-4/1000,f.dir*th.vWafer,1e-6,'constant scan speed');}}
  const [a,b]=chuckPositions(s),gap=Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))-2*CHUCK_HALF;minGap=Math.min(minGap,gap);assert.ok(gap>0,`chucks never overlap (t=${t.toFixed(2)})`);}
near(exposedTime,FIELDS_NXE.length*th.tExpose,.01,'exposure time adds up');assert.equal(Math.floor(scanState(th.tWafer-1e-6).done),FIELDS_NXE.length);
checks.push(`scan: reticle moves −4× the wafer, ${th.vWafer.toFixed(2)} m/s constant during each of 96 scans; chucks pass with ≥ ${(minGap*100).toFixed(0)} cm`);

// ---- modes, systems, comparisons ----
for(const [k,m] of Object.entries(MODES))for(let i=0;i<=1000;i++){const p=i/1000,a=sample(k,p),b=sample(k,p);assert.deepEqual(a,b,`${k} deterministic`);finite(a);assert.ok(a.phase>=0&&a.phase<m.phases.length,`${k} phase`);}
for(const params of [{na:.55,dose:50,power:600},{na:.33,dose:10,power:800}])for(let i=0;i<=100;i++)finite(sample('lab',i/100,params));
assert.deepEqual(Object.keys(EXPLODE).sort(),Object.keys(SYSTEMS).sort());for(const v of Object.values(EXPLODE))assert.ok(Math.hypot(...v)>=.5,'each system separates visibly');
assert.equal(Object.keys(SYSTEMS).length,8);assert.ok(GENERATIONS[0].cd>GENERATIONS[1].cd&&GENERATIONS[1].cd>GENERATIONS[2].cd,'each generation prints finer');
checks.push('seven modes × 1001 samples deterministic and finite; eight systems explode; DUV → NXE → EXE resolution improves');
console.log(JSON.stringify({passed:true,checks},null,1));
