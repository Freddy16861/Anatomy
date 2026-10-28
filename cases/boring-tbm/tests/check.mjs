import assert from 'node:assert/strict';
import {PUBLIC,SPEC,MODES,RING_T,ORDER,FT,LB,MILE,TAU,DEG,sample,cycleState,placed,slot,ringFace,segAngle,cylAngle,segForCyl,ringsComplete,boreFromMuck,ringWidthFromDubai,liningThickness,segmentKg,CONCRETE,area,areaRatio,muckPerMeter,targetMPerDay,speedTable,PATH,pathAt,carPose,porpoiseState,surfaceCrossings,TRAIN,SECTIONS,EXPLODE,SYSTEMS} from '../src/data.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const wrap=a=>((a%TAU)+TAU)%TAU;

// ---- public figures → derived dimensions ----
near(PUBLIC.tunnelID,3.6576,1e-9,'12 ft inner diameter');
near(boreFromMuck(),4.247,.005,'bore from 68,000 yd³ over 2.28 mi');
near(ringWidthFromDubai(),1.536,.001,'Dubai: 6.4 km / (25,000 / 6)');
assert.ok(Math.abs(SPEC.ringWidth-ringWidthFromDubai())<.05,'model ring width close to Dubai inference');
const ringKg=Math.PI*(SPEC.liningRo**2-SPEC.liningRi**2)*SPEC.ringWidth*CONCRETE;
near(ringKg/6,segmentKg,segmentKg*.01,'one segment of the model lining weighs ~3,750 lb');
assert.ok(Math.abs(ringKg/6-PUBLIC.dubaiSegmentKg)/PUBLIC.dubaiSegmentKg<.08,'and is consistent with the ~1.8 t Dubai segments');
assert.ok(SPEC.liningT>.2&&SPEC.liningT<.26,`lining thickness ${SPEC.liningT}`);
// clearances: lining inside the tail skin, tail inside the bore, cutter cuts the bore
assert.ok(SPEC.shieldR-.05>SPEC.liningRo,'tail skin inner radius clears the ring outer radius');
assert.ok(SPEC.shieldR<SPEC.bore/2,'shield smaller than the cut bore');
near(SPEC.machineLength,93.88,.01,'Prufrock-4 308 ft');near(SPEC.massT,361.5,.1,'797,000 lb');near(SPEC.thrustMN,20.9,.05,'4.7 million lbf');
near(targetMPerDay(),229.9,.1,'1 mile per week');near(RING_T,9.395,.001,'minutes per ring at target');
near(muckPerMeter(),14.19,.02,'in-place muck per metre');
near(areaRatio('road'),4.03,.05,'28 ft road tunnel ≈ 4× the cross-section (Musk\'s "factor of four")');
const sp=speedTable();near(sp[2].days,7,1e-9,'Prufrock target: a mile a week');near(sp[1].days,107.8,.1,'Godot 49 ft/day');near(sp[0].days,160.9,.1,'Eglinton 10 m/day');
assert.equal(Object.keys(SYSTEMS).length,7);for(const k of Object.keys(SYSTEMS))assert.ok(EXPLODE[k],`explode offset for ${k}`);

// ---- mine-while-building cycle ----
assert.deepEqual([...ORDER].sort(),[0,1,2,3,4,5],'every position placed once per ring');
for(let j=0;j<4;j++)for(let i=0;i<12;i++){const k=segForCyl(j,i),d=Math.abs(((cylAngle(i)-segAngle(j,k))/DEG+540)%360-180);assert.ok(d<=15+1e-9,`cylinder ${i} sits on segment ${k} of ring ${j}`);}
// cylinders not covering a segment are at least 45° from its centre (rods clear its 30° half-span)
for(let i=0;i<12;i++)for(let k=0;k<6;k++)if(segForCyl(0,i)!==k){const d=Math.abs(((cylAngle(i)-segAngle(0,k))/DEG+540)%360-180);assert.ok(d>=45-1e-9);}
let samples=0,minPush=12,lastX=-1,lastRings=0;
const T_END=6*RING_T,steps=6000;
for(let n=0;n<=steps;n++){
  const t=n/steps*T_END,st=cycleState(t);samples++;
  assert.deepEqual(st,cycleState(t),'deterministic');
  assert.ok(st.X>lastX||n===0,'the machine never stops advancing');lastX=st.X;
  assert.ok(st.ringsComplete>=lastRings&&st.ringsComplete-lastRings<=1);lastRings=st.ringsComplete;
  let pushing=0;
  st.cyl.forEach((L,i)=>{
    assert.ok(Number.isFinite(L)&&L>=SPEC.cylBarrel+.03-1e-9&&L<=SPEC.cylMin+2*SPEC.ringWidth+1e-9,`stroke ${i} ${L}`);
    // contact: shoe on the newest placed segment that covers this cylinder
    let j=Math.floor(t/RING_T)+1;while(!placed(j,segForCyl(j,i),t))j--;
    const contact=SPEC.cylBase-(ringFace(j)-st.X);
    assert.ok(L<=contact+1e-9,'shoe never pushes into a segment');
    if(Math.abs(L-contact)<1e-9)pushing++;
  });
  minPush=Math.min(minPush,pushing);
  const e=st.erector;assert.ok(e.r>=SPEC.liftR-1e-9&&e.r<=SPEC.cylR+1e-9,`erector radius ${e.r}`);
}
assert.ok(minPush>=10,`at least 10 of 12 cylinders keep pushing at all times (min ${minPush})`);
near(ringsComplete(6*RING_T),6,0,'six rings in six ring periods');
// every segment arrives exactly at its place, with the arm already swung round before reaching out
for(let j=0;j<3;j++)for(let o=0;o<6;o++){
  const k=ORDER[o],s=slot(j,o),tp=s.place-1e-7,st=cycleState(tp),e=st.erector;
  assert.deepEqual(e.carry,{j,k},'carrying the right segment just before placement');
  near(wrap(e.angle),wrap(segAngle(j,k)),1e-9,'arrives at the segment angle');near(e.r,SPEC.cylR,1e-9,'arrives at the ring radius');
  near(e.x,ringFace(j)-st.X-SPEC.ringWidth/2,1e-9,'arrives in the gap behind the ring');
  for(let u=.5;u<.8;u+=.01){const q=cycleState(s.start+u*(s.end-s.start)).erector;near(wrap(q.angle),wrap(segAngle(j,k)),1e-9,'no swinging while reaching out');}
  // the cylinders that cover this segment are retracted when it is set, so the gap is open
  for(let i=0;i<12;i++)if(segForCyl(j,i)===k){const L=st.cyl[i],shoe=SPEC.cylBase-L,face=ringFace(j)-st.X;assert.ok(shoe>=face+.05,`gap open for segment ${k}: shoe ${shoe} face ${face}`);}
  assert.ok(placed(j,k,s.place)&&!placed(j,k,tp));
}

// ---- porpoising path ----
let prev=pathAt(0),maxSlope=0,minY=0;
for(let s=.1;s<=PATH.total;s+=.1){const p=pathAt(s);near(Math.hypot(p.x-prev.x,p.y-prev.y),.1,1e-6,'unit-speed path');maxSlope=Math.max(maxSlope,Math.abs(p.ang));minY=Math.min(minY,p.y);
  assert.ok(Math.abs(p.ang-prev.ang)<=.1/SPEC.curveR+1e-9,'smooth vertical curves');prev=p;}
near(maxSlope,SPEC.slope*DEG,1e-9,'slope limit');near(minY,-SPEC.axisDepth,1e-9,'level run at axis depth');near(pathAt(PATH.total).y,pathAt(0).y,1e-9,'comes back up to the trailer height');
assert.equal(surfaceCrossings().length,2,'axis crosses the street exactly twice: in and out');
for(let s=20;s<PATH.total;s+=7){const c=carPose(s,TRAIN[1].len);near(Math.hypot(c.front.x-c.rear.x,c.front.y-c.rear.y),TRAIN[1].len,.01,'rigid car chord');}
near(TRAIN.reduce((a,c)=>a+c.len,0),SPEC.machineLength,1e-9,'train length = Prufrock-4 length');
let lastS=-1,lastPhase=0;for(let i=0;i<=1000;i++){const st=porpoiseState(i/1000);assert.ok(st.s>=lastS);assert.ok(st.phase>=lastPhase);lastS=st.s;lastPhase=st.phase;}
near(porpoiseState(1).s,PATH.total,1e-9,'drive completes');

// ---- every mode: deterministic, finite, monotone where it should be ----
for(const mode of Object.keys(MODES)){let last=null;for(let i=0;i<=1000;i++){const p=i/1000,s=sample(mode,p);assert.deepEqual(s,sample(mode,p));
  for(const [k,v] of Object.entries(s))assert.ok(Number.isFinite(v),`${mode} ${p} ${k}`);assert.ok(s.phase>=0&&s.phase<MODES[mode].phases.length,`${mode} phase`);
  if(last){if(mode==='explode')assert.ok(s.explode>=last.explode);if(mode==='cycle')assert.ok(s.tMin>last.tMin);if(mode==='compare')assert.ok(s.show3>=last.show3&&s.show1>=last.show1);}
  last=s;samples++;}}
assert.equal(sample('explode',1).explode,1);assert.equal(sample('compare',1).show3,1);assert.equal(sample('porpoise',1).phase,4);
assert.equal(SECTIONS.length,3);near(SECTIONS[2].d,28*FT,1e-12,'28 ft');
console.log(`Boring TBM: ${samples} deterministic samples; derived bore/ring/lining figures, continuous thrust (≥${minPush}/12 cylinders pushing), segment placement, porpoising path and comparisons passed.`);
