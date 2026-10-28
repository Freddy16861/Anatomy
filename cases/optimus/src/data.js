import { tr } from './i18n.js';
// Pure model for the Optimus humanoid case: public figures, the skeleton and its kinematics,
// six motion modes, walking (linear inverted pendulum), squat-lift statics, actuator mechanics
// and the tendon hand. No Three.js or DOM here — the page, readouts and tests all call these.
export const TAU=Math.PI*2, DEG=Math.PI/180, G=9.80665;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const LB=.45359237, FT=.3048, INCH=.0254;

// Public figures. Each one is traced in REFERENCES.md.
export const PUBLIC=Object.freeze({
  heightM:(5*12+8)*INCH,      // 5 ft 8 in — AI Day 2021 plan
  massKg:125*LB,              // 125 lb — AI Day 2021 plan
  proto2022Kg:73,             // AI Day 2022 prototype, as widely reported
  carryKg:45*LB,              // 45 lb carrying capacity — AI Day 2021 plan
  deadliftKg:150*LB,          // 150 lb deadlift — AI Day 2021 plan
  topSpeedKmh:5*1.609344,     // 5 mph — AI Day 2021 plan
  batteryKWh:2.3,             // AI Day 2022
  sitW:100, walkW:500,        // AI Day 2022: ~100 W sitting, ~500 W walking briskly
  bodyActuators:28,           // AI Day 2022: 28 structural actuators, 6 designs
  rotaryNm:[20,110,180],      // AI Day 2022 actuator designs
  linearN:[500,3900,8000],
  pianoKg:500,                // AI Day 2022: one linear actuator lifting a ~half-tonne grand piano
  handDoF:11, handActuators:6,// AI Day 2022 / Gen 2 (Dec 2023)
  gen2LighterKg:10, gen2Faster:.30, // Gen 2: 10 kg lighter, 30 % faster walking
  neckDoF:2,                  // Gen 2: 2-DoF actuated neck
  v3PatentHandDoF:22, v3PatentActuators:25 // V3 hand patent (not the shipping design per Musk)
});
export const runtimeH=w=>PUBLIC.batteryKWh*1000/w;

// ---------------- skeleton ----------------
// Robot faces +z, its left is +x, y is up, metres. Euler orders follow three.js (matrix = R1·R2·R3).
export const SPEC=Object.freeze({
  thigh:.40, shank:.40, ankleH:.075, hipW:.095, waist:.10, torso:.42, shoulderW:.205,
  neck:.47, upperArm:.27, forearm:.25, footBack:.06, footFront:.18, footW:.105, toeAt:.13,
  stanceW:.10, headTop:.235, grip:[0,-.075,0] // grip point in hand frame
});
export const BONES=[
  // name, parent, offset, euler order
  ['pelvis',null,[0,0,0],'YXZ'],
  ['torso','pelvis',[0,SPEC.waist,0],'YXZ'],      // waist yaw (outer) and pitch
  ['neck','torso',[0,SPEC.neck,0],'YXZ'],         // Gen 2: 2-DoF neck
  ['head','neck',[0,.06,0],'XYZ'],
  ...['L','R'].flatMap(s=>{const k=s==='L'?1:-1;return [
    [`upperArm${s}`,'torso',[k*SPEC.shoulderW,SPEC.torso,0],'XZY'], // shoulder pitch, roll, yaw
    [`forearm${s}`,`upperArm${s}`,[0,-SPEC.upperArm,0],'XYZ'],     // elbow
    [`hand${s}`,`forearm${s}`,[0,-SPEC.forearm,0],'YXZ'],          // wrist roll, pitch, yaw
    [`thigh${s}`,'pelvis',[k*SPEC.hipW,0,0],'YZX'],                // hip yaw, roll, pitch
    [`shank${s}`,`thigh${s}`,[0,-SPEC.thigh,0],'XYZ'],             // knee
    [`foot${s}`,`shank${s}`,[0,-SPEC.shank,0],'XZY'],              // ankle pitch, roll
    [`toe${s}`,`foot${s}`,[0,-SPEC.ankleH,SPEC.toeAt],'XYZ']];})
];
// Mass split of the planned 57 kg (schematic) and each segment's centre of mass in its own frame.
export const MASS={pelvis:[6,[0,.02,0]],torso:[20.3,[0,.25,.01]],neck:[.6,[0,.03,0]],head:[2.9,[0,.1,.01]],
  upperArmL:[2,[0,-.12,0]],forearmL:[1.6,[0,-.11,0]],handL:[.8,[0,-.07,0]],thighL:[5,[0,-.17,0]],shankL:[3,[0,-.17,-.01]],footL:[1,[0,-.05,.05]],toeL:[.2,[0,-.02,.025]],
  upperArmR:[2,[0,-.12,0]],forearmR:[1.6,[0,-.11,0]],handR:[.8,[0,-.07,0]],thighR:[5,[0,-.17,0]],shankR:[3,[0,-.17,-.01]],footR:[1,[0,-.05,.05]],toeR:[.2,[0,-.02,.025]]};
export const totalMass=()=>Object.values(MASS).reduce((a,[m])=>a+m,0);

// --- tiny rigid-transform algebra (3×3 row-major + translation) ---
const mul=(a,b)=>{const r=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)r[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j];return r;};
export const apply=(R,v)=>[R[0]*v[0]+R[1]*v[1]+R[2]*v[2],R[3]*v[0]+R[4]*v[1]+R[5]*v[2],R[6]*v[0]+R[7]*v[1]+R[8]*v[2]];
const transpose3=R=>[R[0],R[3],R[6],R[1],R[4],R[7],R[2],R[5],R[8]];
const rx=a=>{const c=Math.cos(a),s=Math.sin(a);return [1,0,0,0,c,-s,0,s,c];};
const ry=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,0,s,0,1,0,-s,0,c];};
const rz=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,-s,0,s,c,0,0,0,1];};
export function euler(e,order){const m={X:rx(e[0]),Y:ry(e[1]),Z:rz(e[2])};return mul(mul(m[order[0]],m[order[1]]),m[order[2]]);}
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k], len=a=>Math.hypot(a[0],a[1],a[2]);

// Forward kinematics: pose → world {R,t} of every bone. Bones missing from pose.j sit at zero.
export function fk(pose){
  const out={};
  for(const [n,parent,off,order] of BONES){
    const e=pose.j[n]||[0,0,0],L=euler(e,order);
    if(!parent){out[n]={R:L,t:[...pose.root]};continue;}
    const P=out[parent];out[n]={R:mul(P.R,L),t:add(P.t,apply(P.R,off))};
  }
  return out;
}
export const point=(F,bone,local)=>add(F[bone].t,apply(F[bone].R,local));
export const sole=(F,s)=>point(F,`foot${s}`,[0,-SPEC.ankleH,0]);
export const gripPoint=(F,s)=>point(F,`hand${s}`,SPEC.grip);
export function centerOfMass(F,extra=[]){let m=0,c=[0,0,0];for(const [n,[mi,l]] of Object.entries(MASS)){c=add(c,scale(point(F,n,l),mi));m+=mi;}for(const [mi,p] of extra){c=add(c,scale(p,mi));m+=mi;}return {m,c:scale(c,1/m)};}
// The four corners of a sole in world space (for support polygons and ground contact).
export function soleCorners(F,s){const f=`foot${s}`,h=-SPEC.ankleH,w=SPEC.footW/2;return [[-w,h,-SPEC.footBack],[w,h,-SPEC.footBack],[w,h,SPEC.footFront],[-w,h,SPEC.footFront]].map(l=>point(F,f,l));}

// Leg IK: place the ankle of side s at world target `ankle` with the sole flat and its yaw = footYaw.
// Pelvis must only be yawed (the generators never pitch or roll it).
export function legIK(pose,s,ankle,footYaw=0){
  const pelvisYaw=(pose.j.pelvis||[0,0,0])[1],k=s==='L'?1:-1;
  const Rp=ry(pelvisYaw),hip=add(pose.root,apply(Rp,[k*SPEC.hipW,0,0]));
  const hipYaw=footYaw-pelvisYaw,d=apply(ry(-hipYaw),apply(transpose3(Rp),sub(ankle,hip)));
  const roll=Math.atan2(d[0],-d[1]),uy=-Math.hypot(d[0],d[1]),uz=d[2],t=SPEC.thigh,sh=SPEC.shank;
  const L=Math.min(Math.hypot(uy,uz),t+sh-1e-9),gam=Math.atan2(-uz,-uy);
  const a=Math.acos(clamp((t*t+L*L-sh*sh)/(2*t*L),-1,1)),knee=Math.PI-Math.acos(clamp((t*t+sh*sh-L*L)/(2*t*sh),-1,1));
  const thighX=gam-a;
  pose.j[`thigh${s}`]=[thighX,hipYaw,roll];pose.j[`shank${s}`]=[knee,0,0];pose.j[`foot${s}`]=[-(thighX+knee),0,-roll];
  return {knee,reach:Math.hypot(uy,uz)};
}
// Arm IK: put the wrist of side s at a target expressed in the torso frame (relative to the shoulder).
export function armIK(pose,s,d){
  const u=SPEC.upperArm,f=SPEC.forearm,D=Math.min(len(d),u+f-1e-6),dd=scale(d,D/len(d));
  const e=-Math.acos(clamp((D*D-u*u-f*f)/(2*u*f),-1,1)),wy=-u-f*Math.cos(e),wz=-f*Math.sin(e);
  // Without humeral rotation the elbow plane must contain the lateral offset: reachable only if |dx| ≤ |wy|.
  const ok=D===len(d)&&Math.abs(dd[0])<=-wy,r=Math.asin(clamp(dd[0]/-wy,-1,1)),P=wy*Math.cos(r),a=Math.atan2(dd[2],dd[1])-Math.atan2(wz,P);
  pose.j[`upperArm${s}`]=[a,0,r];pose.j[`forearm${s}`]=[e,0,0];
  return ok;
}
export const shoulderLocal=s=>[s==='L'?SPEC.shoulderW:-SPEC.shoulderW,SPEC.torso,0];

// ---------------- the 28 body actuators ----------------
// Counts per design are public (14 rotary + 14 linear in six designs); the joint-by-joint mapping
// below is an inference from industry teardowns and the AI Day joint chart — marked 推测 on the page.
const R20=0,R110=1,R180=2,L500=3,L3900=4,L8000=5;
export const DESIGNS=[
  {kind:'rotary',rating:20,unit:'N·m',color:0x6fb7c9,name:tr('旋转 20 N·m')},
  {kind:'rotary',rating:110,unit:'N·m',color:0x4f7fd8,name:tr('旋转 110 N·m')},
  {kind:'rotary',rating:180,unit:'N·m',color:0x7a5bd6,name:tr('旋转 180 N·m')},
  {kind:'linear',rating:500,unit:'N',color:0xe7c35a,name:tr('直线 500 N')},
  {kind:'linear',rating:3900,unit:'N',color:0xe08c3c,name:tr('直线 3,900 N')},
  {kind:'linear',rating:8000,unit:'N',color:0xd4553a,name:tr('直线 8,000 N')}
];
// Rotary: bone, local position, axis. Linear: parent bone + mount A, child bone + mount B (local).
export const ACTUATORS=[
  {id:'waistYaw',name:tr('腰部偏转'),d:R110,bone:'pelvis',at:[0,.075,-.005],axis:'y',sys:'legs'},
  {id:'waistPitch',name:tr('腰部俯仰'),d:R180,bone:'torso',at:[0,.035,-.01],axis:'x',sys:'legs'},
  ...['L','R'].flatMap(s=>{const k=s==='L'?1:-1,side=s==='L'?tr('左'):tr('右');return [
    {id:'shPitch'+s,name:side+tr('肩俯仰'),d:R110,bone:'torso',at:[k*.16,SPEC.torso,0],axis:'x',sys:'arms'},
    {id:'shRoll'+s,name:side+tr('肩侧摆'),d:R110,bone:`upperArm${s}`,at:[k*.008,-.035,0],axis:'z',sys:'arms'},
    {id:'shYaw'+s,name:side+tr('上臂旋转'),d:R20,bone:`upperArm${s}`,at:[0,-.12,0],axis:'y',sys:'arms'},
    {id:'wristRoll'+s,name:side+tr('前臂旋转'),d:R20,bone:`forearm${s}`,at:[0,-.06,0],axis:'y',sys:'arms'},
    {id:'elbow'+s,name:side+tr('肘'),d:L3900,bone:`upperArm${s}`,a:[0,-.055,-.04],child:`forearm${s}`,b:[0,.035,-.035],sys:'arms'},
    {id:'wristA'+s,name:side+tr('腕 A'),d:L500,bone:`forearm${s}`,a:[k*.022,-.1,.02],child:`hand${s}`,b:[k*.022,-.012,.02],sys:'arms'},
    {id:'wristB'+s,name:side+tr('腕 B'),d:L500,bone:`forearm${s}`,a:[-k*.022,-.1,-.02],child:`hand${s}`,b:[-k*.022,-.012,-.02],sys:'arms'},
    {id:'hipYaw'+s,name:side+tr('髋偏转'),d:R110,bone:'pelvis',at:[k*SPEC.hipW,.055,0],axis:'y',sys:'legs'},
    {id:'hipRoll'+s,name:side+tr('髋侧摆'),d:R180,bone:`thigh${s}`,at:[k*.012,0,0],axis:'z',sys:'legs'},
    {id:'hipPitch'+s,name:side+tr('髋俯仰'),d:L8000,bone:'pelvis',a:[k*.07,.1,-.075],child:`thigh${s}`,b:[k*.01,-.15,-.06],sys:'legs'},
    {id:'knee'+s,name:side+tr('膝'),d:L8000,bone:`thigh${s}`,a:[0,-.1,.022],child:`shank${s}`,b:[0,.05,.024],sys:'legs'},
    {id:'ankleA'+s,name:side+tr('踝 A'),d:L3900,bone:`shank${s}`,a:[k*.03,-.07,-.045],child:`foot${s}`,b:[k*.03,-.035,-.055],sys:'legs'},
    {id:'ankleB'+s,name:side+tr('踝 B'),d:L3900,bone:`shank${s}`,a:[-k*.03,-.07,-.045],child:`foot${s}`,b:[-k*.03,-.035,-.055],sys:'legs'}];})
];
export const isLinear=a=>!!a.child;
// Length of a linear actuator between its two mounts, in world space.
export const actLength=(F,a)=>len(sub(point(F,a.child,a.b),point(F,a.bone,a.a)));
// Knee actuator: length and moment arm |dL/dθ| as a function of knee flexion (thigh frame).
export function kneeLever(theta,s='L'){
  const a=ACTUATORS.find(x=>x.id==='knee'+s),K=[0,-SPEC.thigh,0];
  const L=t=>len(sub(add(K,apply(rx(t),a.b)),a.a)),h=1e-5;
  return {L:L(theta),arm:Math.abs(L(theta+h)-L(theta-h))/(2*h)};
}

// ---------------- reference standing pose ----------------
const STAND_H=.862;
export function standPose(){
  const pose={root:[0,STAND_H,0],j:{}};
  for(const s of ['L','R']){const k=s==='L'?1:-1;legIK(pose,s,[k*SPEC.stanceW,SPEC.ankleH,0]);
    pose.j[`upperArm${s}`]=[-.04,0,k*.1];pose.j[`forearm${s}`]=[-.22,0,0];pose.j[`hand${s}`]=[0,0,0];}
  pose.grip={L:.15,R:.15};
  return pose;
}

// ---------------- walking: linear inverted pendulum ----------------
// The centre of mass rides at constant height zc; during single support it obeys
// ẍ = ω²(x − p), ω = √(g/zc), with p the stance ankle (the ZMP). Symmetric steps give a periodic gait.
export const GAIT=(()=>{
  const S=.44,Ts=.55,zc=.92,hip=.80,w=SPEC.stanceW,lift=.075,steps=8,om=Math.sqrt(G/zc);
  const v0=om*S/2/Math.tanh(om*Ts/2);
  return Object.freeze({S,Ts,zc,hip,w,lift,steps,om,v0,speed:S/Ts,comOff:zc-hip,slow:2});
})();
// Relative COM state during one step, measured from the stance ankle (forward z, lateral x toward the stance side).
export function lipm(tau){
  const {S,om,v0,Ts,w}=GAIT,c=Math.cosh(om*tau),s=Math.sinh(om*tau),c2=Math.cosh(om*Ts/2),ch=Math.cosh(om*(tau-Ts/2)),sh=Math.sinh(om*(tau-Ts/2));
  return {z:-S/2*c+v0/om*s,vz:-S/2*om*s+v0*c,x:w-w*ch/c2,vx:-w*om*sh/c2};
}
export function walkState(t){
  const {S,Ts,steps,hip,lift,w}=GAIT,T=steps*Ts,tt=clamp(t,0,T-1e-9),k=Math.floor(tt/Ts),tau=tt-k*Ts;
  const stance=k%2?'R':'L',swing=stance==='L'?'R':'L',side=v=>v==='L'?1:-1;
  const st=lipm(tau),stanceAnkle=[side(stance)*w,SPEC.ankleH,k*S];
  const com=[side(stance)*st.x,GAIT.zc,k*S+st.z]; // lipm.x is measured from the centre line toward the stance foot
  const u=tau/Ts,e=u*u*(3-2*u),swingAnkle=[side(swing)*w,SPEC.ankleH+lift*Math.sin(Math.PI*u)**1.4,(k-1)*S+2*S*e];
  return {k,tau,stance,swing,com,vz:st.vz,vx:side(stance)*st.vx,stanceAnkle,swingAnkle,zmp:[stanceAnkle[0],0,stanceAnkle[2]],swingU:u,pelvis:[com[0],hip,com[2]]};
}
export function walkPose(t){
  const ws=walkState(t),pose={root:ws.pelvis,j:{}},{S}=GAIT;
  const sw=ws.stance==='L'?1:-1,twist=.07*Math.cos(Math.PI*ws.swingU)*sw; // pelvis yaws with the swinging hip
  pose.j.pelvis=[0,twist,0];pose.j.torso=[.05,-twist*1.2,0];
  legIK(pose,ws.stance,ws.stanceAnkle);legIK(pose,ws.swing,ws.swingAnkle);
  for(const s of ['L','R']){const k=s==='L'?1:-1,opp=s==='L'?'R':'L',fz=(opp===ws.stance?ws.stanceAnkle:ws.swingAnkle)[2]-ws.com[2];
    pose.j[`upperArm${s}`]=[-.85*fz/S*.9,0,k*.09];pose.j[`forearm${s}`]=[-.35+(-.25*fz/S),0,0];}
  pose.j.neck=[-.04,-twist*.6,0];pose.grip={L:.2,R:.2};
  return {pose,walk:ws};
}

// ---------------- squat and lift ----------------
// The box (45 lb, the planned payload) sits on a low stand in front. Pelvis height and torso lean follow a
// schedule; the pelvis is then slid fore–aft (bisection) so the whole-body COM sits over the middle of the feet.
export const BOX=Object.freeze({w:.34,h:.26,d:.30,z:.47,stand:.30,kg:PUBLIC.carryKg,handleY:.17});
export const footCentreZ=(SPEC.footFront-SPEC.footBack)/2;
const LIFT=[.12,.42,.5,.82];
export const handleAt=s=>[(s==='L'?1:-1)*(BOX.w/2+.012),BOX.stand+BOX.handleY,BOX.z];
const holdLocal=s=>[(s==='L'?1:-1)*(BOX.w/2+.012),.08,.32];
// Wrist targets are corrected twice so the palm grip point (not the wrist) lands on the target.
function reachGrip(pose,s,world){
  let F=fk(pose),aim=world;
  for(let i=0;i<8;i++){const sh=point(F,'torso',shoulderLocal(s)),d=apply(transpose3(F.torso.R),sub(aim,sh));armIK(pose,s,d);F=fk(pose);aim=add(aim,sub(world,gripPoint(F,s)));}
  return F;
}
// Arm postures at the moment of grip (solved once from the pre-carry pose) and when holding (torso-relative).
let GRIP_ARMS=null;
const gripArms=()=>{if(!GRIP_ARMS){const P=liftPose(LIFT[2]-1e-9).pose;GRIP_ARMS={L:{ua:P.j.upperArmL,fa:P.j.forearmL},R:{ua:P.j.upperArmR,fa:P.j.forearmR}};}return GRIP_ARMS;};
function holdArms(s){const pose={root:[0,0,0],j:{}};let aim=sub(holdLocal(s),shoulderLocal(s));
  for(let i=0;i<8;i++){armIK(pose,s,aim);const F=fk(pose),g=sub(gripPoint(F,s),point(F,'torso',shoulderLocal(s)));aim=add(aim,sub(sub(holdLocal(s),shoulderLocal(s)),g));}
  return {ua:pose.j[`upperArm${s}`],fa:pose.j[`forearm${s}`]};}
export function liftPose(p){
  const [a,b,c,d]=LIFT,down=smooth(a,b,p)*(1-smooth(c+.02,d,p)),carry=p>=c;
  const hip=lerp(STAND_H,.5,down),lean=lerp(.04,.62,down);
  const reach=smooth(a+.04,b-.02,p),grip=smooth(b,c,p),rise=smooth(c,d,p),load=smooth(c,c+.1,p); // the stand hands the box's weight over as it lifts off
  const build=dz=>{
    const pose={root:[0,hip,dz],j:{torso:[lean,0,0],neck:[-lean*.55-.08*down,0,0]}};
    for(const s of ['L','R'])legIK(pose,s,[(s==='L'?1:-1)*SPEC.stanceW,SPEC.ankleH,0]);
    let F=fk(pose);
    for(const s of ['L','R']){pose.j[`hand${s}`]=[0,0,0];
      let target;
      if(carry){
        // joint-space blend from the grip posture to the hold posture: always reachable, always smooth
        const A=gripArms()[s],B=holdArms(s);
        pose.j[`upperArm${s}`]=[0,1,2].map(i=>lerp(A.ua[i],B.ua[i],rise));pose.j[`forearm${s}`]=[0,1,2].map(i=>lerp(A.fa[i],B.fa[i],rise));F=fk(pose);
      }else{const sh=point(F,'torso',shoulderLocal(s)),rest=add(sh,apply(F.torso.R,[(s==='L'?1:-1)*.03,-.5,.08]));target=[0,1,2].map(i=>lerp(rest[i],handleAt(s)[i],reach));F=reachGrip(pose,s,target);}
    }
    const mid=scale(add(gripPoint(F,'L'),gripPoint(F,'R')),.5);
    const rest=[0,BOX.stand+BOX.h/2,BOX.z],held=[mid[0],mid[1]-BOX.handleY+BOX.h/2,mid[2]],box=carry?[0,1,2].map(i=>lerp(rest[i],held[i],smooth(c,c+.05,p))):rest; // absorb the few-mm grip error as the box lifts off
    return {pose,F,box,com:centerOfMass(F,carry?[[BOX.kg*load,box]]:[])};
  };
  // bisection on the pelvis fore–aft offset so the COM is over the feet
  let lo=-.4,hi=.2,r;
  for(let i=0;i<36;i++){const m=(lo+hi)/2;r=build(m);if(r.com.c[2]>footCentreZ)hi=m;else lo=m;}
  r=build((lo+hi)/2);
  r.pose.grip={L:lerp(.15,1,grip),R:lerp(.15,1,grip)};
  return {...r,carry,down,grip,reach,rise,load};
}
// Static knee load per leg: the mass above the knees (plus box) supported at the COM projection.
export function kneeLoad(L){
  const F=L.F,above=Object.entries(MASS).filter(([n])=>!/^(shank|foot|toe)/.test(n));
  let m=0,c=[0,0,0];for(const [n,[mi,l]] of above){c=add(c,scale(point(F,n,l),mi));m+=mi;}
  if(L.carry){c=add(c,scale(L.box,BOX.kg*L.load));m+=BOX.kg*L.load;}c=scale(c,1/m);
  const knee=point(F,'shankL',[0,0,0]),torque=m*G/2*Math.abs(knee[2]-c[2]),theta=L.pose.j.shankL[0],lev=kneeLever(theta);
  return {massAbove:m,torque,theta,arm:lev.arm,force:torque/lev.arm,share:torque/lev.arm/PUBLIC.linearN[2]};
}

// ---------------- actuators: harmonic drive and planetary roller screw ----------------
// Strain-wave gear: rigid circular spline (Zc teeth) fixed, flexspline (Zf) as output, 2-lobe wave generator.
export const HARMONIC=Object.freeze({Zf:100,Zc:102,eta:.75});
export const harmonicRatio=()=>HARMONIC.Zf/(HARMONIC.Zc-HARMONIC.Zf);
export const ROLLER=Object.freeze({lead:.002,eta:.85,rollers:8,screwR:.012,rollerR:.004}); // schematic lead 2 mm/rev
export const rollerForce=motorNm=>TAU*ROLLER.eta*motorNm/ROLLER.lead;
export const motorTorqueFor=forceN=>forceN*ROLLER.lead/(TAU*ROLLER.eta);
export function actuatorState(p){
  const motorRev=lerp(0,12,smooth(.04,.96,p)),wg=motorRev*TAU;
  const out=-wg/harmonicRatio();   // flexspline turns backwards relative to the wave generator
  const travel=motorRev*ROLLER.lead; // nut travel, metres
  // Planetary roller screw kinematics (rollers roll without slip between screw and nut): carrier speed = screw · rs/(rs+rr)... with
  // effective rolling radii of screw and nut: rn = rs + 2 rr. Roller orbit = ω_s · rs / (rs + rn).
  const rs=ROLLER.screwR,rn=rs+2*ROLLER.rollerR,orbit=wg*rs/(rs+rn),spin=-(wg-orbit)*rs/ROLLER.rollerR;
  return {motorRev,wg,out,travel,orbit,spin,ratio:harmonicRatio()};
}

// ---------------- tendon hand (Gen 2: 11 DoF, 6 actuators) ----------------
// Each long finger: MCP flexion + coupled PIP/DIP (DIP = 0.8·PIP) on one tendon. Thumb: opposition actuator +
// one flexion tendon. A tendon wraps pulleys of radius r at each joint, so its travel is Σ rᵢθᵢ.
export const FINGERS=Object.freeze([
  {id:'thumb',name:tr('拇指'),base:[-.03,-.025,.012],links:[.04,.03,.026],r:[.006,.005,.004],spread:-.55},
  {id:'index',name:tr('食指'),base:[-.024,-.095,0],links:[.044,.027,.022],r:[.006,.005,.004],spread:-.06},
  {id:'middle',name:tr('中指'),base:[-.008,-.098,0],links:[.047,.029,.023],r:[.006,.005,.004],spread:0},
  {id:'ring',name:tr('无名指'),base:[.008,-.096,0],links:[.044,.027,.022],r:[.006,.005,.004],spread:.05},
  {id:'pinky',name:tr('小指'),base:[.023,-.09,0],links:[.036,.022,.019],r:[.006,.005,.004],spread:.12}
]);
export const COUPLE=.8, FINGER_R=.0085, JOINT_MAX=[1.45,1.6,1.28];
export const handDoF=()=>4*2+3;            // = 11
export const handActuators=()=>5+1;        // five flexion tendons + thumb opposition
// Finger kinematics in its flexion plane: (y down the finger, z toward the palm side). Returns joint points.
export function fingerChain(f,th){let a=0,p=[0,0],pts=[[0,0]];for(let i=0;i<3;i++){a+=th[i];p=[p[0]+f.links[i]*Math.cos(a),p[1]+f.links[i]*Math.sin(a)];pts.push(p);}return pts;}
const segDist=(p,a,b)=>{const ab=[b[0]-a[0],b[1]-a[1]],t=clamp(((p[0]-a[0])*ab[0]+(p[1]-a[1])*ab[1])/(ab[0]**2+ab[1]**2||1));return Math.hypot(a[0]+ab[0]*t-p[0],a[1]+ab[1]*t-p[1]);};
export function clearance(f,th,obj){if(!obj)return Infinity;const pts=fingerChain(f,th);let m=Infinity;for(let i=0;i<3;i++)m=Math.min(m,segDist(obj.c,pts[i],pts[i+1])-obj.R-FINGER_R);return m;}
// Underactuated closing: tendon travel u is spent on the MCP first until it touches or hits its limit, then on the
// coupled PIP/DIP. Contact is found by bisection, so the finger never penetrates the object.
export function closeFinger(f,u,obj){
  const r=f.r,th=[0,0,0];
  // sweep forward in small steps to the first contact, then refine by bisection (curling past the object is not allowed)
  const maxBy=(fn,hi)=>{let lo=0;for(let x=0;x<hi;){const nx=Math.min(hi,x+.02);if(clearance(f,fn(nx),obj)<0){let a=x,b=nx;for(let i=0;i<30;i++){const m=(a+b)/2;if(clearance(f,fn(m),obj)>=0)a=m;else b=m;}return a;}x=lo=nx;}return lo;};
  const a1=Math.min(u/r[0],JOINT_MAX[0]),t1=maxBy(x=>[x,0,0],a1);th[0]=t1;let rem=u-t1*r[0];
  const a2=Math.min(rem/(r[1]+COUPLE*r[2]),JOINT_MAX[1]),t2=maxBy(x=>[t1,x,Math.min(COUPLE*x,JOINT_MAX[2])],Math.max(0,a2));
  th[1]=t2;th[2]=Math.min(COUPLE*t2,JOINT_MAX[2]);rem-=t2*(r[1]+COUPLE*r[2]);
  // once the middle phalanx is stopped, the remaining travel curls the fingertip alone (spring-decoupled DIP)
  const a3=Math.min(th[2]+Math.max(0,rem)/r[2],JOINT_MAX[2]),t3=th[2]+maxBy(x=>[th[0],th[1],th[2]+x],Math.max(0,a3-th[2]));
  rem-=(t3-th[2])*r[2];th[2]=t3;
  const touch=clearance(f,th,obj)<1e-4;
  return {th,travel:u-Math.max(0,rem),slack:Math.max(0,rem),touch};
}
// The object held in the hand-mode close-up: a can, centred in each finger's flexion plane.
export const CAN=Object.freeze({R:.033,h:.12});
// The can's cross-section in each finger's flexion plane (relative to its base joint).
export const canInFingerPlane=f=>({c:f.id==='thumb'?[.02,.05]:[.003,.0485],R:CAN.R});
export function handState(p,withObject=true){
  const close=smooth(.18,.62,p)*(1-smooth(.84,.93,p)),u=close*.03,opp=smooth(.05,.3,p)*(1-smooth(.9,1,p));
  const fingers=FINGERS.map(f=>{const obj=withObject?canInFingerPlane(f):null;const c=closeFinger(f,f.id==='thumb'?u*.85:u,obj);
    return {...c,id:f.id,tension:c.touch?Math.min(40,c.slack*4e3):0};});
  const tension=fingers.reduce((a,f)=>a+f.tension,0);
  const approach=.09*(1-smooth(0,.17,p))+.09*smooth(.94,1,p); // the can slides in along the palm normal before the fingers close (and away at the end)
  return {close,u,opp:opp*1.05,fingers,tension,approach,holding:fingers.filter(f=>f.touch).length};
}

// ---------------- exterior idle ----------------
export function exteriorPose(p){
  const pose=standPose(),look=Math.sin(smooth(.05,.5,p)*Math.PI)*.55,wave=smooth(.55,.66,p)*(1-smooth(.9,.98,p));
  pose.j.neck=[-.03+.06*Math.sin(p*TAU),look,0];pose.j.torso=[0,look*.15,0];
  const w=Math.sin((p-.55)*TAU*5.5)*wave;
  pose.j.upperArmR=[lerp(-.04,-.25,wave),lerp(0,-Math.PI/2,wave),lerp(-.1,-1.35,wave)];pose.j.forearmR=[lerp(-.22,-1.45,wave)+.28*w,0,0]; // humeral rotation turns the elbow axis so the forearm lifts
  pose.j.handR=[0,0,.18*w];
  pose.grip={L:.15,R:lerp(.15,0,wave)};
  return pose;
}

// ---------------- systems, modes, sample ----------------
export const SYSTEMS={
  shell:{n:'01',title:tr('外壳'),en:'SHELL',tag:tr('外形有依据 · 曲面为重建'),text:tr('白色的覆盖件像衣服一样包在骨架外面：保护里面的执行器和线束，也让它看起来像个“人”。Gen 2 的外壳更薄更轻，整机比上一代轻了约 10 公斤。'),basis:tr('Gen 2 比上一代轻约 10 kg（官方视频）。配色与分块按特斯拉 We, Robot 官方图和 2025 年展厅实拍：白色胸甲与四肢正面，黑色头套、肩带、腹部和四肢背面，髋部执行器外露。曲面细节为重建，不是官方 CAD。')},
  head:{n:'02',title:tr('头部与颈部'),en:'HEAD & NECK',tag:tr('有依据 · 内部为示意'),text:tr('整颗头是黑色亮面的卵形，摄像头藏在里面，用的是和特斯拉汽车同一套视觉神经网络；脸两侧各有一道细灯带。Gen 2 加了 2 自由度的颈部，可以低头看手里的东西、转头看人。'),basis:tr('视觉沿用 Autopilot 神经网络、Gen 2 有 2 自由度驱动颈部（官方）。相机数量与位置为示意。')},
  torso:{n:'03',title:tr('躯干：电池与大脑'),en:'TORSO · BATTERY & COMPUTE',tag:tr('有依据 · 布置为示意'),text:tr('胸腔里装着 2.3 kWh 的电池包，坐着约耗 100 W、快走约 500 W。下面是一块集中式计算机，负责看、想和发出所有关节指令。'),basis:tr('2.3 kWh、坐姿约 100 W、快走约 500 W、电池在胸腔、集中式计算机在躯干（AI Day 2022）。电芯排布、计算机外形为示意。')},
  arms:{n:'04',title:tr('上肢执行器'),en:'ARM ACTUATORS',tag:tr('总数有依据 · 逐关节分配为推测'),text:tr('每条手臂 7 个执行器：肩 3 个、上臂旋转 1 个、肘 1 根直线推杆、腕 2 根推杆。旋转关节用电机 + 谐波减速器，直线关节用电机 + 行星滚柱丝杠。'),basis:tr('全身 28 个结构执行器、6 种规格、旋转用谐波减速、直线用行星滚柱丝杠（AI Day 2022）。每个关节具体用哪种规格为行业拆解推测。')},
  legs:{n:'05',title:tr('腰与下肢执行器'),en:'WAIST & LEG ACTUATORS',tag:tr('总数有依据 · 逐关节分配为推测'),text:tr('腰 2 个，每条腿 6 个：髋部两个旋转加一根大推杆，膝一根 8,000 N 推杆，踝两根并排推杆——两根一起推是抬脚尖，一推一拉是侧翻。'),basis:tr('8,000 N 直线执行器能吊起半吨重的三角钢琴（AI Day 2022 演示）。踝部双推杆、膝部连杆的布置按公开照片推测。')},
  hands:{n:'06',title:tr('灵巧手'),en:'HANDS',tag:tr('有依据 · 腱绳走线为示意'),text:tr('每只手 11 个自由度、6 个执行器：四指各一根腱绳管弯曲，拇指一根管弯曲、一个管对掌。一根腱绳拉动好几个关节，碰到东西的关节先停，其余继续收——手指会自己“贴合”物体。'),basis:tr('11 自由度、6 执行器、金属腱绳、自适应抓握（AI Day 2022 / Gen 2）。Gen 3 专利写的是 22 自由度、执行器移到前臂，马斯克称量产版不用这一方案。')},
  feet:{n:'07',title:tr('足部'),en:'FEET',tag:tr('有依据 · 结构为示意'),text:tr('脚掌里有力/力矩传感器，能感到重心压在哪里；前掌有一段可以弯的脚趾，迈步时更像人。走路时，控制器靠它确认“地面反力”的位置。'),basis:tr('足部力/力矩传感、可动脚趾、仿人足部几何（Gen 2 官方视频）。传感器位置与脚趾关节为示意。')}
};
export const EXPLODE={shell:1,head:[0,.32,0],torso:[0,.06,.42],arms:[.26,0,0],legs:[0,0,0],hands:[.2,-.12,.08],feet:[0,-.04,.16]};

export const MODES={
  exterior:{title:tr('整机外观'),en:'EXTERIOR',duration:9,phases:[tr('站立待命'),tr('转头观察'),tr('挥手')],text:tr('一台 1.73 米、按计划 57 公斤的人形机器人。拖动画面绕着它转一圈；勾选右侧“透视外壳”，能看到 28 个关节执行器按 6 种规格上色。')},
  explode:{title:tr('爆炸拆解'),en:'EXPLODE',duration:7,phases:[tr('完整整机'),tr('外壳脱开'),tr('七大系统')],text:tr('外壳向外脱开，露出骨架上的执行器、胸腔电池、头部相机和两只手。点击部件或右侧列表，看每一部分做什么、哪些有资料依据。')},
  walk:{title:tr('行走与平衡'),en:'WALKING',duration:GAIT.steps*GAIT.Ts*GAIT.slow,phases:[tr('左脚支撑'),tr('右脚支撑')],text:tr('走路其实是“一连串被接住的跌倒”。重心（白点）高高在上，像倒立的摆一样往前倒；控制器每一步把脚放到正确位置接住它。黄点是零力矩点（ZMP），它必须一直落在支撑脚掌里。')},
  lift:{title:tr('下蹲搬箱'),en:'SQUAT & LIFT',duration:10,phases:[tr('站在箱子前'),tr('下蹲伸手'),tr('抓紧'),tr('站起'),tr('抱稳')],text:tr('搬起一个 20 公斤（45 磅，官方计划载重）的箱子。下蹲时身体前倾、屁股后移，让全身重心一直压在脚掌中间；读数实时算出膝关节要出多大的力，和 8,000 N 推杆比一比。')},
  actuator:{title:tr('执行器剖视'),en:'ACTUATORS',duration:10,phases:[tr('电机转动'),tr('减速与传动'),tr('输出')],text:tr('两种关节“肌肉”剖开看：左边旋转执行器，电机带动谐波减速器，波发生器转一圈，柔轮只倒转两个齿；右边直线执行器，电机带动行星滚柱丝杠，螺母每圈前进一个导程。')},
  hand:{title:tr('腱绳灵巧手'),en:'TENDON HAND',duration:9,phases:[tr('张开'),tr('对掌'),tr('收紧腱绳'),tr('握住'),tr('松开')],text:tr('一根腱绳穿过每个关节的滑轮，拉动整根手指。碰到罐子的指节停下，后面的指节继续弯，于是五指自动贴合形状。读数实时显示腱绳行程和接触的手指数。')}
};

export function sample(mode,p){
  p=clamp(p);
  if(mode==='exterior'){const pose=exteriorPose(p);return {mode,p,phase:p<.08?0:p<.55?1:2,pose,explode:0,labels:0};}
  if(mode==='explode'){const e=smooth(.1,.75,p),pose=standPose();return {mode,p,phase:e<.02?0:e<.95?1:2,pose,explode:e,labels:smooth(.75,.95,p)};}
  if(mode==='walk'){const t=p*GAIT.steps*GAIT.Ts,{pose,walk}=walkPose(t);return {mode,p,t,phase:walk.stance==='L'?0:1,pose,walk,explode:0,labels:0};}
  if(mode==='lift'){const L=liftPose(p);return {mode,p,phase:p<LIFT[0]?0:p<LIFT[1]?1:p<(LIFT[1]+LIFT[2])/2?2:p<LIFT[3]?3:4,pose:L.pose,lift:L,box:L.box,carry:L.carry,explode:0,labels:0};}
  if(mode==='actuator'){const a=actuatorState(p);return {mode,p,phase:p<.3?0:p<.75?1:2,pose:standPose(),act:a,explode:0,labels:0};}
  if(mode==='hand'){const h=handState(p);return {mode,p,phase:p<.08?0:p<.2?1:p>=.84?4:h.holding<5?2:3,pose:standPose(),hand:h,explode:0,labels:0};}
  throw new Error('unknown mode '+mode);
}
