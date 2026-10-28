// Model checks for the Waymo world-model case: published numbers, body geometry, sensor placement, ray-cast point cloud,
// occlusion story, road-user paths, predictions, the CEM planner and the world-model controls. Run: node cases/world-model/tests/check.mjs
import assert from 'node:assert/strict';
import {PUBLIC,CAR,WHEELS,SENSORS,PODS,EXPLODE,STATIC,ROAD,AGENTS,EGO,MODES,WEATHERS,TIMES,EVENTS,YIELDS,FAMILY,LINEAGE,HZ,T_HIST,T_FUT,T_END,PLAN,
  counts,agentPose,poseAt,allAgents,boxesAt,lidarScan,coverage,predict,predictionError,rollFrom,gapTo,cem,drive,egoPose,sample,LIDAR} from '../src/data.js';
import {yTop,yBot,halfW,surfZ} from '../src/car.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{for(const [k,v] of Object.entries(o||{})){if(typeof v==='number')assert.ok(Number.isFinite(v),`${path}${k} is finite`);else if(v&&typeof v==='object'&&!ArrayBuffer.isView(v))finite(v,`${path}${k}.`);}};
const checks=[];
const corners=(x,z,[w,d],yaw)=>{const c=Math.cos(yaw*Math.PI/180),s=Math.sin(yaw*Math.PI/180);return [[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]].map(([i,j])=>[x+i*w/2*c-j*d/2*s,z+i*w/2*s+j*d/2*c]);};

// ---- published sensor suite ----
const C=counts();assert.equal(C.camera,PUBLIC.cameras);assert.equal(C.lidar,PUBLIC.lidars);assert.equal(C.radar,PUBLIC.radars);
const g5=PUBLIC.gen5,cut=1-(C.camera+C.lidar+C.radar)/(g5.cameras+g5.lidars+g5.radars);near(cut,PUBLIC.sensorCut,.01,'sensor count down ~42% from the 5th generation');
assert.ok(SENSORS.every(s=>PODS[s.pod]&&EXPLODE[s.pod]),'every sensor sits in a known pod');assert.equal(new Set(SENSORS.map(s=>s.id)).size,SENSORS.length,'sensor ids unique');
checks.push(`sensor suite ${C.camera} cameras + ${C.lidar} lidars + ${C.radar} radars in ${Object.keys(PODS).length} pods; ${(cut*100).toFixed(1)}% fewer than the 5th generation (29 + 5 + 6)`);

// ---- body: published length and wheelbase, tyre from its size code, a closed profile ----
near(CAR.L*1000,PUBLIC.lengthMM,1e-9,'length');near(CAR.wb*1000,PUBLIC.wheelbaseMM,1e-9,'wheelbase');near(CAR.tyreD*1000,18*25.4+2*.65*235,1,'235/65 R18 diameter');
let minClear=Infinity;for(let x=CAR.rear;x<=CAR.front;x+=.01){assert.ok(yTop(x)>yBot(x)+.2,`profile open at x=${x.toFixed(2)}`);assert.ok(halfW(x)<=CAR.W/2+1e-9,'within the width');}
for(const w of WHEELS){assert.ok(w.x+CAR.tyreD/2<CAR.front&&w.x-CAR.tyreD/2>CAR.rear,'wheels inside the length');const arch=yBot(w.x);minClear=Math.min(minClear,arch-CAR.tyreD);assert.ok(arch>CAR.tyreD,'wheel arch clears the tyre top');}
near(Math.max(...Array.from({length:400},(_,i)=>yTop(CAR.rear+i*CAR.L/400))),CAR.H,1e-9,'roof height');
// pods sit on the body: within 6 cm of the surface (side pods) or on the roof
let maxGap=0;for(const [k,p] of Object.entries(PODS)){if(k==='roof'){assert.ok(p.pos[1]>=CAR.roof,'roof module on the roof');continue;}const [x,y,z]=p.pos,g=k==='bumper'?Math.abs(x-CAR.front):Math.abs(Math.abs(z)-surfZ(x,y));maxGap=Math.max(maxGap,g);assert.ok(g<.2,`${k} pod close to the body (${g.toFixed(3)} m)`);}
checks.push(`Ojai body ${CAR.L} × ${CAR.W} × ${CAR.H} m, wheelbase ${CAR.wb} m, tyre ⌀ ${(CAR.tyreD*1000).toFixed(0)} mm, arches clear tyres by ≥ ${(minClear*1000).toFixed(0)} mm; side pods within ${(maxGap*100).toFixed(0)} cm of the skin`);

// ---- the scene: buildings and trees off the roads; road users never pass through static objects ----
const onRoad=(x,z,w,d)=>Math.abs(z)-d/2<ROAD.half-.01&&Math.abs(x)<ROAD.size||Math.abs(x)-w/2<ROAD.crossHalf-.01&&Math.abs(z)<ROAD.size;
for(const [x,z,w,d,h,k] of STATIC)if(k==='bldg'||k==='tree')assert.ok(!onRoad(x,z,w,d),`${k} at ${x},${z} is off the road`);
const allP={...{show:{camera:true,lidar:true,radar:true}},samples:96,iters:6,time:'noon',weather:'sunny',event:'none',yieldMode:'plan'};
let maxStep=0;for(const ev of EVENTS.map(e=>e.k))for(const a of allAgents({...allP,event:ev})){let prev=null;for(let i=0;i<=T_END*HZ;i++){const t=i/HZ,p=poseAt(a,t);if(prev){const st=Math.hypot(p.x-prev.x,p.z-prev.z);maxStep=Math.max(maxStep,st/(a.speed||1)*HZ);assert.ok(st<=a.speed/HZ*1.05+1e-6,`${a.id} moves smoothly at t=${t}`);}prev=p;
  for(const [x,z,w,d,h,k] of STATIC){if(k==='signal')continue;for(const c of corners(p.x,p.z,a.size,p.yaw))assert.ok(!(Math.abs(c[0]-x)<w/2&&Math.abs(c[1]-z)<d/2),`${a.id} (${a.title}) clear of ${k} at t=${t}`);}}}
const b=AGENTS.find(a=>a.id==='car-b'),bEnd=agentPose(b,'left',T_END);near(bEnd.yaw,90,1e-9,'oncoming car ends the left turn heading +z');near(bEnd.x,-1.75,.05,'and in the northbound lane');
checks.push(`${STATIC.length} static objects, buildings and trees off the carriageway; ${EVENTS.length} layouts × every road user move smoothly (≤ speed × dt); left turn ends in the northbound lane`);

// ---- lidar: real ray casting ----
const ego1={x:EGO.x0+EGO.v0,z:EGO.lane,yaw:0},sc=lidarScan(ego1,T_HIST);assert.ok(sc.count>8000,'point cloud has thousands of points');
let maxR=0;for(let i=0;i<sc.count;i++){const x=sc.points[i*3],y=sc.points[i*3+1],z=sc.points[i*3+2];assert.ok(y>=-.07,'no points under the ground');maxR=Math.max(maxR,Math.hypot(x-ego1.x,z-ego1.z));}
assert.ok(maxR<=LIDAR.main.max+.5,'no point beyond the main lidar range');assert.ok(Object.keys(sc.hits).length>=2,'rays hit other road users');
const fog=lidarScan(ego1,T_HIST,{...allP,weather:'fog'});assert.ok(fog.count<sc.count*.75,'fog removes lidar returns');
checks.push(`lidar ray casting: ${sc.count.toLocaleString()} points at t = 1 s (fog: ${fog.count.toLocaleString()}), all within ${LIDAR.main.max} m and above ground; hits on ${Object.keys(sc.hits).join(', ')}`);

// ---- the occlusion story: at t = 1–2 s the truck hides the pedestrian from cameras and lidar; radar still sees it ----
const D0=drive(allP);for(const t of [1,1.5,2]){const c=coverage(egoPose(D0.plan,t),t).ped;assert.equal(c.camera.length,0,`ped hidden from cameras at ${t}s`);assert.equal(c.lidar.length,0,`and from lidar at ${t}s`);assert.ok(c.radar.length>0,`radar still sees the ped at ${t}s`);}
const c3=coverage(egoPose(D0.plan,3),3).ped;assert.ok(c3.camera.length>0&&c3.conf>.9,'by 3 s the ped steps out and every modality sees it');
const fogCov=coverage(egoPose(D0.plan,1),1,{...allP,weather:'fog'});assert.ok(Object.values(fogCov).reduce((s,c)=>s+c.camera.length,0)<Object.values(coverage(egoPose(D0.plan,1),1)).reduce((s,c)=>s+c.camera.length,0),'fog shortens camera range');
checks.push(`occlusion: pedestrian seen by radar only at 1–2 s (camera 0, lidar 0), by all three at 3 s (fused ${(c3.conf*100).toFixed(0)}%); fog removes camera detections`);

// ---- prediction: WOMD shape and probabilities ----
const P=predict();for(const pr of P){near(pr.futures.reduce((s,f)=>s+f.p,0),1,1e-9,`${pr.id} probabilities sum to 1`);for(const f of pr.futures)assert.equal(f.path.length,T_FUT*HZ+1,'8 s at 10 Hz');}
assert.equal(PUBLIC.womd.histSec+PUBLIC.womd.futSec,9);const pe=predictionError(P);assert.ok(pe.some(e=>!e.hit),'at least one road user surprises the top prediction (the left turn)');
checks.push(`prediction: ${P.length} road users × 2–3 futures, 81 samples each (1 s + 8 s at 10 Hz), probabilities sum to 1; top guess right for ${pe.filter(e=>e.hit).length}/${pe.length}`);

// ---- planning: CEM improves, respects limits, and the closed loop behaves ----
const first=D0.first;assert.ok(first.history.at(-1).best<=first.history[0].best+1e-9,'CEM best cost does not get worse');
for(const pl of [D0.plan,D0.hold]){for(let i=1;i<pl.v.length;i++){const a=(pl.v[i]-pl.v[i-1])*HZ;assert.ok(a<=EGO.amax+1e-6&&a>=EGO.bmax-1e-6,'acceleration within limits');assert.ok(pl.v[i]<=EGO.vmax+1e-9&&pl.v[i]>=0,'speed within limits');assert.ok(pl.x[i]>=pl.x[i-1]-1e-9,'never reverses');}assert.equal(pl.x.length,T_END*HZ+1);}
assert.ok(D0.outcome.gap>0,'the default plan stays clear of everyone');assert.ok(D0.holdOutcome.gap<0&&D0.holdOutcome.who==='car-b','holding speed collides with the left-turning car');
const snow=drive({...allP,weather:'snow'}),tuned=drive({...allP,weather:'snow',yieldMode:'tuned'});assert.ok(snow.outcome.gap<0,'sunny-road habits fail on snow in simulation');assert.ok(tuned.outcome.gap>0,'the tuned Driver passes the snow scenario');
for(const ev of EVENTS.map(e=>e.k))for(const w of WEATHERS.map(w=>w.k)){const d=drive({...allP,event:ev,weather:w,yieldMode:'tuned'});assert.ok(d.outcome.gap>0,`tuned driver safe with ${ev} in ${w}`);finite(d.outcome);}
checks.push(`CEM ${first.evals} rollouts per plan, re-planned every ${PLAN.replan} s: default gap ${D0.outcome.gap.toFixed(2)} m, hold-speed hits the left-turner (${D0.holdOutcome.gap.toFixed(2)} m); snow plan ${snow.outcome.gap.toFixed(2)} m → tuned ${tuned.outcome.gap.toFixed(2)} m; tuned driver safe in all ${EVENTS.length} × ${WEATHERS.length} combinations`);

// ---- modes and page tables ----
for(const [k,m] of Object.entries(MODES))for(let i=0;i<=40;i++){const s=sample(k,i/40,allP);finite(s);assert.ok(s.phase<m.phases.length);}
assert.equal(TIMES.length,6,'six times of day as in the Waymo World Model');assert.equal(WEATHERS.length,5,'five weathers');assert.equal(YIELDS.length,3);
assert.equal(FAMILY.length,5);assert.ok(LINEAGE.every((g,i)=>i===0||g.year>=LINEAGE[i-1].year),'lineage in time order');
checks.push(`${Object.keys(MODES).length} modes sample finite poses; world-model controls: ${TIMES.length} times × ${WEATHERS.length} weathers × ${EVENTS.length} layouts × ${YIELDS.length} actions`);

console.log(checks.map(c=>'✓ '+c).join('\n'));
