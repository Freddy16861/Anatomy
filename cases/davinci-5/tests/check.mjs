import assert from 'node:assert/strict';
import {PUBLIC,OR,PORTS,CART,ARM,CAMERA_ARM,yawAxis,armChain,armIK,dockArm,orTips,rcmJoints,insLimits,WRIST,discAngles,jointAngles,cableTravel,wristPose,
  teleop,butter2,FF,retraction,tissueForce,insufflate,GAS,SITE,needleTip,needleDepth,needleForce,NEEDLE_OUT,sutureScript,SUTURE,
  MODES,sample,SYSTEMS,SYSTEM_KEYS,DEVICES,lineDist,len,sub,dot,norm,cross,DEG,TAU} from '../src/data.js';
import {surfaceY} from '../src/room.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{if(typeof o==='number')assert.ok(Number.isFinite(o),`non-finite ${path}`);else if(o&&typeof o==='object')for(const [k,v] of Object.entries(o))finite(v,path+'.'+k);};
// shortest distance between segments pq and rs
function segDist(p,q,r,s){const d1=sub(q,p),d2=sub(s,r),w=sub(p,r),a=dot(d1,d1),e=dot(d2,d2),f=dot(d2,w),c=dot(d1,w),b=dot(d1,d2),D=a*e-b*b;let sN,sD=D,tN,tD=D;
  if(D<1e-12){sN=0;sD=1;tN=f;tD=e;}else{sN=b*f-c*e;tN=a*f-b*c;if(sN<0){sN=0;tN=f;tD=e;}else if(sN>sD){sN=sD;tN=f+b;tD=e;}}
  if(tN<0){tN=0;sN=-c<0?0:-c>a?sD:-c;sD=-c<0||-c>a?sD:a;}else if(tN>tD){tN=tD;const v=-c+b;sN=v<0?0:v>a?sD:v;sD=v<0||v>a?sD:a;}
  const sc=Math.abs(sN)<1e-12?0:sN/sD,tc=Math.abs(tN)<1e-12?0:tN/tD;return len(sub(sub(w,[d2[0]*tc,d2[1]*tc,d2[2]*tc]),[-d1[0]*sc,-d1[1]*sc,-d1[2]*sc]));}

// ---- published figures ----
{assert.equal(PUBLIC.cart.kg,861);assert.equal(PUBLIC.console.kg,285);assert.equal(PUBLIC.tower.kg,460);assert.equal(PUBLIC.power.console+PUBLIC.power.cart+PUBLIC.power.tower,4120);
  assert.equal(PORTS.length,4);assert.equal(SYSTEM_KEYS.length,9);assert.equal(DEVICES.at(-1).year,2024);for(let i=1;i<DEVICES.length;i++)assert.ok(DEVICES[i].year>DEVICES[i-1].year);}

// ---- the remote centre: A, B, C, R stay a parallelogram and the instrument axis always passes through the port ----
let worstErr=0;
{const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(7);
  for(let i=0;i<4;i++)for(let n=0;n<2000;n++){const t=[OR.target[0]+(rnd()-.5)*.16,OR.target[1]+(rnd()-.5)*.1,OR.target[2]+(rnd()-.5)*.14],c=armIK(i,t);
    const e=lineDist(c.R,c.C,c.u);worstErr=Math.max(worstErr,e);assert.ok(e<1e-12,'axis through the remote centre');
    near(len(sub(c.B,c.A)),ARM.L1,1e-12,'link 1');near(len(sub(c.C,c.R)),ARM.L1,1e-12,'spar');near(len(sub(c.C,c.B)),len(sub(c.R,c.A)),1e-12,'link 2 = shoulder offset');
    near(len(cross(norm(sub(c.B,c.A)),norm(sub(c.C,c.R)))),0,1e-12,'AB ∥ RC');near(len(sub(c.tip,t)),0,1e-12,'IK reaches the target');
    assert.ok(c.theta>25*DEG&&c.theta<150*DEG,`arm ${i} parallelogram not degenerate (${(c.theta/DEG).toFixed(1)}°)`);}
  for(let k=0;k<=1000;k++){const s=sample('rcm',k/1000);assert.ok(s.err<1e-9,'rcm mode: axis error stays 0');near(len(sub(s.arm.R,PORTS[3])),0,1e-12,'rcm mode: port never moves');
    assert.ok(s.arm.ins>=insLimits()[0]-1e-12&&s.arm.ins<=insLimits()[1]+1e-12,'insertion inside the spar travel');}
  // the port itself sits in the abdominal wall drawn by the drape model
  for(const R of PORTS)near(surfaceY(R[0],R[2]),R[1]+OR.wall/2,.012,'port lies in the abdominal wall');}

// ---- arms: docked exactly on the ports, carriages on their spars, no two arms collide, tips inside the cavity ----
{const seg=c=>[[c.S,c.A],[c.A,c.B],[c.B,c.C],[c.C,c.sparLo]];let minGap=1;
  for(const [m,N] of [['or',600],['surgery',600],['cart',50]])for(let k=0;k<=N;k++){const s=sample(m,k/N);const ch=m==='surgery'?null:s.arms;if(!ch)continue;
    for(let i=0;i<3;i++)for(const a of seg(ch[i]))for(const b of seg(ch[i+1]))minGap=Math.min(minGap,segDist(a[0],a[1],b[0],b[1]));
    for(const c of ch){assert.ok(c.carriage>=ARM.spar0-1e-9&&c.carriage<=ARM.L1+1e-9,`carriage on the spar (${c.carriage})`);finite(c);}
    if(m==='or'&&s.unfold===1)ch.forEach((c,i)=>near(len(sub(c.R,PORTS[i])),0,1e-12,'docked on port'));}
  assert.ok(minGap>.07,`neighbouring arms keep ≥ 7 cm between link axes (${minGap.toFixed(3)} m)`);
  const D=OR.dome,inside=p=>((p[0]-D.c[0])/D.r[0])**2+((p[1]-D.c[1])/D.r[1])**2+((p[2]-D.c[2])/D.r[2])**2<1;
  for(let k=0;k<=200;k++){const s=sample('or',.8+.2*k/200);s.arms.forEach(c=>assert.ok(inside(c.tip),'operating tips inside the insufflated cavity'));}
  assert.ok(CART.base.c[2]-CART.base.d/2>OR.table.w/2+.1,'cart base clears the table');}

// ---- EndoWrist: discs ↔ joints round-trip, antagonistic cables pay out what they take in ----
{for(let n=0;n<500;n++){const q={roll:(n*37%540)-270,pitch:(n*13%170)-85,yaw:(n*29%160)-80,grip:n*7%60};const back=jointAngles(discAngles(q));for(const k of ['roll','pitch','yaw','grip'])near(back[k],q[k],1e-9,`round trip ${k}`);
    const c=cableTravel(q);for(const v of Object.values(c))near(v[0]+v[1],0,1e-12,'cable pair conserves length');}
  const d=discAngles({pitch:40});assert.ok(Math.abs(d.jaw1)>0&&Math.abs(d.jaw2)>0,'pitching alone pulls the jaw cables (coupling)');near(d.jaw1,-d.jaw2,1e-12,'symmetric coupling');
  near(len(wristPose({pitch:0,yaw:0,grip:0}).tip),WRIST.pitchL+WRIST.jawL,1e-9,'straight wrist length');
  for(let k=0;k<=400;k++){const s=sample('wrist',k/400);for(const [j,lim] of Object.entries(WRIST.limits))assert.ok(Math.abs(s.q[j])<=lim+1e-9,`${j} within ±${lim}°`);}}

// ---- motion scaling and tremor filtering ----
const TL=teleop(),T1=teleop({filter:false,scale:1});
{near(TL.tipTravel,20,1e-12,'60 mm hand → 20 mm tip at 3:1');assert.ok(TL.tremorUm<T1.tremorUm/5,'scaling + filter cut tip tremor more than 5×');
  assert.ok(teleop({fc:3}).tremorUm<TL.tremorUm&&teleop({fc:3}).lagMs>TL.lagMs,'lower cut-off: less tremor, more lag');
  near(teleop({amp:0}).tremorUm,0,1e-6,'no tremor in, none out');const f=butter2(6);near((f.b[0]+f.b[1]+f.b[2])/(1+f.a[0]+f.a[1]),1,1e-12,'unity DC gain');}

// ---- Force Feedback retraction reproduces the study ----
const R={};for(const l of ['Off','Low','Medium','High'])R[l]=retraction(l);
{near(R.Off.mean,PUBLIC.awadRetract.off[0],.15,'Off mean ≈ 3.25 N');near(R.Off.max,PUBLIC.awadRetract.off[1],.6,'Off max ≈ 10.57 N');
  near(R.High.mean,PUBLIC.awadRetract.high[0],.2,'High mean ≈ 1.86 N');near(R.High.max,PUBLIC.awadRetract.high[1],.7,'High max ≈ 6.77 N');
  assert.ok(R.Off.mean>R.Low.mean&&R.Low.mean>R.Medium.mean&&R.Medium.mean>R.High.mean,'more feedback, less mean force');assert.ok(R.Off.max>R.Low.max&&R.Low.max>R.High.max,'and less peak force');
  const less=1-R.High.mean/R.Off.mean;assert.ok(less>.33&&less<.45,`High vs Off reduction ${less} near the reported 43 %`);assert.equal(tissueForce(0,.1),0);}

// ---- insufflation ----
{const g5=insufflate({flow:5}),g20=insufflate({flow:20}),g40=insufflate({flow:40});assert.ok(g40.tReach<g20.tReach&&g20.tReach<g5.tReach,'more flow, faster fill');assert.ok(g40.dip<g20.dip&&g20.dip<g5.dip,'more flow, smaller dip on exchange');
  near(g40.volume,GAS.C*PUBLIC.pSet,1e-12,'volume = C·P');for(const p of g40.P)assert.ok(p<=PUBLIC.pSet+.05,'never over-pressurises');}

// ---- the stitch: the point starts on the surface, stays inside the slab, exits on the far side; forces under the ceiling ----
{near(needleDepth(0),0,1e-9,'point starts on the near surface');near(needleDepth(NEEDLE_OUT),0,1e-9,'point leaves at the far surface');
  assert.ok(needleTip(0)[2]>0&&needleTip(NEEDLE_OUT)[2]<0,'enters near side, exits far side');let maxD=0,maxF=0;
  for(let k=0;k<=2000;k++){const t=k/2000*SUTURE.dur,sc=sutureScript(t);maxD=Math.max(maxD,needleDepth(sc.phi));maxF=Math.max(maxF,needleForce(sc.phi));}
  assert.ok(maxD<SITE.slab[1]*1000,`needle stays inside the 12 mm slab (${maxD.toFixed(1)} mm)`);assert.ok(maxF<=PUBLIC.ffCeiling,'puncture force under 6.5 N');
  for(let k=0;k<=400;k++){const s=sample('surgery',k/400);assert.ok(s.force<=PUBLIC.ffCeiling);}}

// ---- every mode: finite, deterministic, phases advance ----
for(const [m,def] of Object.entries(MODES)){let last=0;for(let n=0;n<=1000;n++){const p=n/1000,s=sample(m,p);finite(s);assert.ok(s.phase>=0&&s.phase<def.phases.length,`${m} phase`);assert.ok(s.phase>=last,`${m} phases advance`);last=s.phase;
  if(n%100===0)assert.equal(JSON.stringify(s),JSON.stringify(sample(m,p)),'deterministic');}}
console.log(`da Vinci 5 check passed: remote centre exact (worst ${worstErr.toExponential(1)} m over 8,000 poses), arms ≥ 7 cm apart, wrist round-trip, tip tremor ${TL.tremorUm.toFixed(0)} µm (from ${T1.tremorUm.toFixed(0)}), retraction Off ${R.Off.mean.toFixed(2)}/${R.Off.max.toFixed(1)} N → High ${R.High.mean.toFixed(2)}/${R.High.max.toFixed(1)} N, stitch inside the slab.`);
