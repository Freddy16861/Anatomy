import assert from 'node:assert/strict';
import {PUBLIC,SPEC,MODES,SYSTEMS,EXPLODE,ACTUATORS,DESIGNS,BONES,MASS,GAIT,BOX,FINGERS,CAN,HARMONIC,ROLLER,G,
  sample,fk,point,sole,soleCorners,gripPoint,centerOfMass,totalMass,legIK,armIK,standPose,walkState,walkPose,lipm,liftPose,kneeLoad,kneeLever,handleAt,footCentreZ,
  isLinear,actLength,harmonicRatio,actuatorState,rollerForce,motorTorqueFor,closeFinger,clearance,handState,handDoF,handActuators,runtimeH,canInFingerPlane} from '../src/data.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{if(typeof o==='number')assert.ok(Number.isFinite(o),`non-finite ${path}`);else if(o&&typeof o==='object')for(const [k,v] of Object.entries(o))finite(v,path+'.'+k);};
const inPoly=(pt,poly)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[2]>pt[2])!==(b[2]>pt[2])&&pt[0]<(b[0]-a[0])*(pt[2]-a[2])/(b[2]-a[2])+a[0])c=!c;}return c;};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

// ---- public figures ----
near(PUBLIC.heightM,1.7272,1e-9,'5 ft 8 in');near(PUBLIC.massKg,56.7,.01,'125 lb');near(PUBLIC.carryKg,20.41,.01,'45 lb');
near(runtimeH(PUBLIC.sitW),23,1e-9,'2.3 kWh / 100 W');near(runtimeH(PUBLIC.walkW),4.6,1e-9,'2.3 kWh / 500 W');
near(totalMass(),PUBLIC.massKg,.5,'segment masses add up to the planned mass');
assert.equal(handDoF(),PUBLIC.handDoF);assert.equal(handActuators(),PUBLIC.handActuators);

// ---- the 28 body actuators: 14 rotary + 14 linear in six designs ----
assert.equal(ACTUATORS.length,PUBLIC.bodyActuators);
assert.equal(ACTUATORS.filter(isLinear).length,14);assert.equal(ACTUATORS.filter(a=>!isLinear(a)).length,14);
assert.equal(new Set(ACTUATORS.map(a=>a.id)).size,28,'unique ids');
DESIGNS.forEach((d,i)=>{const used=ACTUATORS.filter(a=>a.d===i);assert.ok(used.length>0,`design ${d.name} used`);used.forEach(a=>assert.equal(isLinear(a),d.kind==='linear',`${a.id} kind matches design`));});
assert.deepEqual(DESIGNS.filter(d=>d.kind==='rotary').map(d=>d.rating),PUBLIC.rotaryNm);assert.deepEqual(DESIGNS.filter(d=>d.kind==='linear').map(d=>d.rating),PUBLIC.linearN);
const boneNames=new Set(BONES.map(b=>b[0]));ACTUATORS.forEach(a=>{assert.ok(boneNames.has(a.bone));if(a.child)assert.ok(boneNames.has(a.child));});
for(const s of ['L','R'])assert.equal(ACTUATORS.filter(a=>a.id.endsWith(s)).length,13,'13 per side + 2 at the waist');
assert.equal(Object.keys(SYSTEMS).length,7);for(const k of Object.keys(SYSTEMS))assert.ok(EXPLODE[k]!==undefined,`explode for ${k}`);
for(const n of Object.keys(MASS))assert.ok(boneNames.has(n));

// ---- standing pose: flat feet on the floor, height matches ----
{const F=fk(standPose());for(const s of ['L','R'])for(const c of soleCorners(F,s))near(c[1],0,1e-9,'sole corner on the floor');
  near(point(F,'head',[0,SPEC.headTop,0])[1],PUBLIC.heightM,.01,'head top at the planned height');
  const c=centerOfMass(F).c;assert.ok(c[2]>-SPEC.footBack&&c[2]<SPEC.footFront,'standing COM over the feet');}

// ---- IK round-trips ----
{let worst=0;for(let i=0;i<500;i++){const pose={root:[0,.74,0],j:{pelvis:[0,(i%7-3)*.05,0]}},t=[.1+.03*Math.sin(i),SPEC.ankleH+.05*Math.cos(i*1.3),.25*Math.sin(i*.7)],yaw=.2*Math.sin(i*.37);
  legIK(pose,'L',t,yaw);const F=fk(pose);worst=Math.max(worst,dist(point(F,'footL',[0,0,0]),t));
  const R=F.footL.R;near(R[4],1,1e-9,'sole stays level (foot y axis vertical)');near(Math.atan2(R[2],R[0]),yaw,1e-9,'foot yaw as asked');}
  assert.ok(worst<1e-9,`leg IK error ${worst}`);}
{let worst=0,n=0;for(let i=0;i<500;i++){const pose=standPose(),d=[.04+.06*Math.sin(i),-.25-.1*Math.cos(i*1.7),.1+.12*Math.sin(i*.9)];if(!armIK(pose,'L',d))continue;n++;const F=fk(pose);
  const w=point(F,'handL',[0,0,0]),sh=point(F,'torso',[SPEC.shoulderW,SPEC.torso,0]);worst=Math.max(worst,dist(w,[sh[0]+d[0],sh[1]+d[1],sh[2]+d[2]]));}
  assert.ok(n>450,`most targets reachable (${n})`);
  assert.ok(worst<1e-9,`arm IK error ${worst}`);}

// ---- walking: linear inverted pendulum ----
{const {om,Ts,S,steps}=GAIT;
  // the closed form satisfies ẍ = ω²(x − p) both ways, and the step is periodic
  for(let t=.01;t<Ts;t+=.01){const h=1e-4,a=lipm(t-h),b=lipm(t),c=lipm(t+h);
    near((a.z-2*b.z+c.z)/(h*h),om*om*b.z,1e-3,'LIPM forward dynamics');near((a.x-2*b.x+c.x)/(h*h),om*om*(b.x-GAIT.w),1e-3,'LIPM lateral dynamics');}
  near(lipm(0).z,-S/2,1e-12,'COM starts half a step behind');near(lipm(Ts).z,S/2,1e-9,'and ends half a step ahead');near(lipm(Ts).vz,lipm(0).vz,1e-9,'periodic speed');
  near(lipm(0).x,0,1e-12,'COM crosses the centre line at the step change');near(lipm(Ts).vx,-lipm(0).vx,1e-9,'lateral sway reverses symmetrically');
  let prev=null,minSwing=1;const T=steps*Ts,N=4000;
  for(let n=0;n<=N;n++){const t=n/N*T*.9999,w=walkState(t),{pose}=walkPose(t),F=fk(pose);finite(w);
    if(n%100===0)assert.deepEqual(walkPose(t),walkPose(t),'deterministic');
    const st=sole(F,w.stance);near(st[0],w.stanceAnkle[0],1e-9,'stance foot planted (x)');near(st[2],w.stanceAnkle[2],1e-9,'stance foot planted (z)');
    for(const s of ['L','R'])for(const c of soleCorners(F,s))assert.ok(c[1]>=-1e-9,'no foot goes through the floor');
    for(const c of soleCorners(F,w.stance))near(c[1],0,1e-9,'stance sole flat on the floor');
    assert.ok(inPoly(w.zmp,soleCorners(F,w.stance)),'ZMP inside the stance foot');
    for(const s of ['L','R'])assert.ok(pose.j[`shank${s}`][0]>=0,'no knee hyperextension');
    if(w.tau>.15*Ts&&w.tau<.85*Ts)minSwing=Math.min(minSwing,sole(F,w.swing)[1]);
    if(prev){near(w.com[2],prev.com[2],.002,'COM moves continuously');assert.ok(w.com[2]>=prev.com[2]-1e-12,'COM never moves backwards');}
    prev=w;}
  assert.ok(minSwing>.02,`swing foot clears the floor mid-swing (${minSwing})`);
  near(GAIT.speed,.8,1e-9,'0.44 m per 0.55 s');assert.ok(GAIT.speed*3.6<PUBLIC.topSpeedKmh,'within the planned top speed');}

// ---- squat & lift: quasi-static balance, reach, continuity, loads ----
{let prevBox=null,maxF=0,maxJump=0,prevRoot=null,maxRootJump=0;
  for(let n=0;n<=1000;n++){const p=n/1000,L=liftPose(p),k=kneeLoad(L);finite(k);
    near(L.com.c[2],footCentreZ,1e-3,`COM over the middle of the feet at p=${p}`);
    for(const s of ['L','R'])for(const c of soleCorners(L.F,s))near(c[1],0,1e-9,'feet stay flat on the floor');
    if(!L.carry)assert.deepEqual(L.box,[0,BOX.stand+BOX.h/2,BOX.z],'box rests on the stand until lifted');
    assert.ok(L.box[1]-BOX.h/2>=BOX.stand-1e-9,'box never sinks into the stand');
    if(prevBox){maxJump=Math.max(maxJump,dist(L.box,prevBox));maxRootJump=Math.max(maxRootJump,dist(L.pose.root,prevRoot));}prevBox=L.box;prevRoot=L.pose.root;
    maxF=Math.max(maxF,k.force);}
  assert.ok(maxJump<.01,`box moves continuously (max step ${maxJump})`);assert.ok(maxRootJump<.01,`pelvis moves continuously (max step ${maxRootJump})`);
  assert.ok(maxF<PUBLIC.linearN[2],`knee actuator stays below 8,000 N (max ${maxF.toFixed(0)})`);
  for(let p=.42;p<=.5;p+=.01){const L=liftPose(p);for(const s of ['L','R'])assert.ok(dist(gripPoint(L.F,s),handleAt(s))<.012,`palms on the handles while gripping (p=${p.toFixed(2)})`);}
  for(let t=0;t<=2.1;t+=.01)assert.ok(kneeLever(t).arm>.02,`knee lever never collapses (θ=${t.toFixed(2)})`);
  assert.equal(liftPose(1).carry,true);assert.ok(liftPose(1).box[1]>.8,'box ends up held at waist height');}

// ---- actuator mechanics ----
assert.equal(harmonicRatio(),HARMONIC.Zf/(HARMONIC.Zc-HARMONIC.Zf));assert.equal(harmonicRatio(),50);
for(let n=0;n<=100;n++){const a=actuatorState(n/100);finite(a);near(a.out,-a.wg/50,1e-12,'flexspline turns 1/50 of the wave generator, backwards');near(a.travel,a.motorRev*ROLLER.lead,1e-12,'one lead per screw turn');
  near(ROLLER.screwR*(a.wg-a.orbit),-ROLLER.rollerR*a.spin,1e-12,'rollers roll on the screw without slip');
  near((ROLLER.screwR+2*ROLLER.rollerR)*a.orbit,ROLLER.screwR*a.wg-ROLLER.screwR*a.orbit,1e-12,'and on the fixed nut without slip');}
near(rollerForce(motorTorqueFor(8000)),8000,1e-9,'roller-screw force formula inverts');assert.ok(PUBLIC.pianoKg*G<PUBLIC.linearN[2],'the half-tonne piano is within one 8,000 N actuator');

// ---- tendon hand ----
{for(let n=0;n<=1000;n++){const p=n/1000,h=handState(p);finite(h);
  FINGERS.forEach((f,i)=>{const c=h.fingers[i];
    assert.ok(clearance(f,c.th,canInFingerPlane(f))>=-1e-6,`${f.id} never penetrates the can (p=${p})`);
    assert.ok(c.travel<=(f.id==='thumb'?h.u*.85:h.u)+1e-12,'tendon travel never exceeds the pull');
    c.th.forEach(t=>assert.ok(t>=-1e-12,'joints only flex'));});}
  assert.equal(handState(.7).holding,5,'all five fingers wrap the can');
  for(const f of FINGERS){const c=closeFinger(f,.006,null);near(c.th[0]*f.r[0]+c.th[1]*f.r[1]+c.th[2]*f.r[2],.006,1e-9,`${f.id}: travel = Σ r·θ`);}}

// ---- every mode samples to finite, deterministic poses with a valid phase ----
for(const [m,def] of Object.entries(MODES))for(let n=0;n<=1000;n++){const p=n/1000,s=sample(m,p);finite(s.pose);assert.ok(s.phase>=0&&s.phase<def.phases.length,`${m} phase`);if(n%50===0)assert.deepEqual(s,sample(m,p),'deterministic');}

// ---- linear actuators: length changes stay within a telescoping stroke ----
for(const a of ACTUATORS.filter(isLinear)){let lo=9,hi=0;
  for(const m of ['exterior','walk','lift'])for(let n=0;n<=200;n++){const L=actLength(fk(sample(m,n/200).pose),a);lo=Math.min(lo,L);hi=Math.max(hi,L);}
  assert.ok(lo>.05,`${a.id} never collapses (${lo})`);assert.ok(hi-lo<=.75*lo,`${a.id} stroke ${(hi-lo).toFixed(3)} fits a barrel of ${lo.toFixed(3)}`);}
console.log('Optimus check passed: public figures, 28 actuators, IK, LIPM walking, squat balance, actuator mechanics, tendon hand.');
