import { tr } from './i18n.js';
// Pure model for the Intuitive da Vinci 5 case: published figures, the operating-room layout, the patient cart and
// its remote-centre arms, the EndoWrist cable coupling, master–slave motion scaling with tremor filtering, the
// Force Feedback retraction model, the integrated insufflator, the suturing script and every mode's sample().
// No Three.js or DOM — the page, readouts and tests all call these. Lengths are metres unless named *Mm.
export const TAU=Math.PI*2, DEG=Math.PI/180;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const len=a=>Math.hypot(a[0],a[1],a[2]);
export const norm=a=>scale(a,1/len(a));
export const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
export const phaseAt=(p,cuts)=>{let i=0;while(i<cuts.length&&p>=cuts[i])i++;return i;};
// Rotate v about unit axis k by angle t (Rodrigues).
export const rotate=(v,k,t)=>{const c=Math.cos(t),s=Math.sin(t),kv=cross(k,v),kd=dot(k,v);return [v[0]*c+kv[0]*s+k[0]*kd*(1-c),v[1]*c+kv[1]*s+k[1]*kd*(1-c),v[2]*c+kv[2]*s+k[2]*kd*(1-c)];};
// Distance from point p to the infinite line through a with direction d (unit).
export const lineDist=(p,a,d)=>{const w=sub(p,a);return len(sub(w,scale(d,dot(w,d))));};

// Published figures. Each one is traced in REFERENCES.md.
export const PUBLIC=Object.freeze({
  model:'IS5000', fda:'2024-03-14', ce:'2025-07-02', enhancements:150, consoleEnh:70, compute:10000, pixelDensity:2,
  // Readiness guide (U.S., MAT01175): system dimensions, stowed for transport — metres and kilograms
  console:{hMin:1.30,hMax:2.00,w:.87,d:1.03,kg:285}, cart:{hMin:1.82,hMax:2.50,w:1.04,d:1.52,kg:861}, tower:{hMin:2.05,hMax:2.33,w:.86,d:.98,kg:460},
  cartDeployed:[1.94,2.45], cartMaxH:2.47, clearance:.032, door:[2.06,1.05], elevatorKg:953, ceilingRule:1.20,
  power:{console:1000,cart:1200,tower:1920}, cartBackupMin:5, co2Hose:7.5, co2Central:3.4, videoOut:4,
  // Force Feedback: sensors near the tips measure push/pull in x, y, z (no grip force); four settings; 6.5 N ceiling
  ffLevels:['Off','Low','Medium','High'], ffCeiling:6.5, ffLess:.43,
  awadRetract:{off:[3.25,10.57],high:[1.86,6.77]},            // Awad 2024, porcine abdominal wall: mean, max (N)
  awadSuture:{off:1.53,low:1.15,medium:1.12,high:1.04},       // interrupted suturing, mean (N)
  thoracic:{off:1.79,low:1.67,medium:1.45,high:1.32},         // 444 clinical cases, median tip force (N)
  // Integrated insufflator (official console/tower UI images): flow presets and a typical set pressure
  flows:[5,20,40], pSet:15,
  instrumentMm:8, dof:7, articulation:90, roll:540,           // EndoWrist (Intuitive; articulation/roll per training material)
  tremorHz:[8,12],                                            // physiological hand tremor band (literature)
  installed:11710, dv5Installed:1500, dv5Surgeons:13000, q2Placed:[246,468], procedures:17e6
});

// ---------------- the operating room (metres; x toward the patient's head, y up, z toward the cart side) ----------------
export const OR=Object.freeze({
  table:{x:[-1.0,1.0],w:.52,top:.78,pillar:[.36,.30]},
  wall:.03,                                   // abdominal wall thickness at the ports (示意)
  target:[-.08,.83,0],                        // the pelvis: where the instruments work (示意)
  dome:{c:[.02,.80,0],r:[.22,.19,.17]}        // insufflated cavity, ellipsoid (示意)
});
// Four 8 mm ports in a transverse line above the umbilicus, 7 cm apart (Intuitive guidance: 6–10 cm; 示意).
export const PORT_SPACING=.07;
export const PORTS=Object.freeze([0,1,2,3].map(i=>Object.freeze([.12,.985,.105-i*PORT_SPACING])));
export const CAMERA_ARM=2;                    // arm 3 holds the endoscope (any arm can, 示意)
export const TOOLS=Object.freeze(['cadiere','bipolar','scope','needle']);

// ---------------- the patient cart (dock frame = world when docked) ----------------
// Overall size from the readiness guide; base, column and boom proportions measured off Intuitive's product
// photo with the 1.82 m stowed height as the scale bar (推测).
export const CART=Object.freeze({
  base:{c:[0,0,.92],w:.78,d:.92,h:.30,skirt:.08}, column:{x:0,z:1.22,w:.26,d:.20,y0:.30},
  boomY:1.95, boomH:.13, boomW:.20, platform:{x:-.08,y:1.90,len:.86,w:.16,h:.07},
  mounts:[.33,.11,-.11,-.33],                 // arm mounts along the orienting platform (z)
  drive:1.6                                    // how far the cart starts from the table (m)
});
export const ARM=Object.freeze({L1:.40,AR:.62,spar0:.05,shaft:.36,housing:[.05,.10,.06],lean:[-.35,.94]});
// Shoulder axis of arm i: the yaw axis runs from the port up to the shoulder, leaning toward the feet and fanning
// out toward the arm's mount, so the four arms converge on four ports from a platform 66 cm wide.
export function yawAxis(i){const R=PORTS[i],kz=(CART.mounts[i]-R[2])*.78/ARM.AR;return norm([ARM.lean[0],ARM.lean[1],kz]);}
// Mechanical remote centre: A (shoulder), B, C and the port R are a parallelogram, so the instrument axis C→R
// stays parallel to link A→B and always passes through R whatever the pitch (θ) and yaw (φ).
// u = unit vector from the tip up through the port; ins = how far the tip is below the remote centre.
export function armChain(i,u,ins,R=PORTS[i]){
  const a=yawAxis(i),A=add(R,scale(a,ARM.AR)),B=add(A,scale(u,ARM.L1)),C=add(R,scale(u,ARM.L1));
  const theta=Math.acos(clamp(dot(a,u),-1,1)),ref=norm(cross(a,[0,0,1])),n=norm(cross(a,u)),phi=Math.atan2(dot(cross(ref,n),a),dot(ref,n));
  const tip=sub(R,scale(u,ins)),housing=add(R,scale(u,ARM.shaft-ins)),sparLo=add(R,scale(u,ARM.spar0));
  const M=[CART.platform.x,CART.platform.y,CART.mounts[i]],S=[A[0],A[1]+.16,A[2]];
  return {i,R,a,A,B,C,u,ins,theta,phi,tip,housing,sparLo,M,S,carriage:ARM.shaft-ins};
}
// Inverse kinematics: point the instrument from port i at a tip target.
export function armIK(i,tip,R=PORTS[i]){const d=sub(R,tip);return armChain(i,norm(d),len(d),R);}
export const insLimits=()=>[ARM.shaft-ARM.L1+.03,ARM.shaft-ARM.spar0-.015];

// ---------------- EndoWrist (millimetres) ----------------
// 8 mm shaft, a pitch clevis and two jaws on a shared yaw axis; each joint is pulled by a pair of steel cables wound
// on capstans driven by the input discs of the housing. Jaw cables run over idler pulleys on the pitch axis, so
// pitching the wrist also pulls the jaw cables — the controller adds that coupling back in (radii 示意).
export const WRIST=Object.freeze({shaftR:4,shaftL:360,pitchL:9.5,jawL:12,rPitch:3,rJaw:2.2,rIdler:1.6,rCap:4.5,
  limits:{pitch:85,yaw:80,grip:60,roll:270},discs:['roll','pitch','jaw1','jaw2']});
// Joint angles (deg) → input-disc angles (deg). yaw = mean jaw angle, grip = jaw opening.
export function discAngles({roll=0,pitch=0,yaw=0,grip=0}){const W=WRIST,j1=yaw+grip/2,j2=yaw-grip/2;
  return {roll,pitch:pitch*W.rPitch/W.rCap,jaw1:(j1*W.rJaw+pitch*W.rIdler)/W.rCap,jaw2:(j2*W.rJaw-pitch*W.rIdler)/W.rCap};}
export function jointAngles(d){const W=WRIST,pitch=d.pitch*W.rCap/W.rPitch,j1=(d.jaw1*W.rCap-pitch*W.rIdler)/W.rJaw,j2=(d.jaw2*W.rCap+pitch*W.rIdler)/W.rJaw;
  return {roll:d.roll,pitch,yaw:(j1+j2)/2,grip:j1-j2};}
// Cable travel (mm) for each antagonistic pair: one side pays out exactly what the other takes in.
export function cableTravel(q){const d=discAngles(q),W=WRIST,k=DEG*W.rCap;return Object.fromEntries(['pitch','jaw1','jaw2'].map(c=>[c,[d[c]*k,-d[c]*k]]));}
// Pose of the wrist in the instrument frame (mm): shaft along −y ending at the pitch axis (origin).
export function wristPose(q){const p=q.pitch*DEG,y=q.yaw*DEG,g=q.grip*DEG/2,W=WRIST;
  const pitchDir=[Math.sin(p),-Math.cos(p),0],yawC=scale(pitchDir,W.pitchL);
  return {pitchDir,yawC,jaw1:yawDirs(p,y+g),jaw2:yawDirs(p,y-g),tip:add(yawC,scale(yawDirs(p,y),W.jawL))};}
function yawDirs(p,a){const base=[Math.sin(p),-Math.cos(p),0],side=[0,0,1];return norm(add(scale(base,Math.cos(a)),scale(side,Math.sin(a))));}

// ---------------- master–slave: motion scaling and tremor filtering ----------------
export const SCALES=Object.freeze([1,1.5,2,3]);
// Second-order Butterworth low-pass by the bilinear transform (fs Hz, fc Hz).
export function butter2(fc,fs=1000){const K=Math.tan(Math.PI*fc/fs),q=Math.SQRT2,n=1/(1+q*K+K*K);return {b:[K*K*n,2*K*K*n,K*K*n],a:[2*(K*K-1)*n,(1-q*K+K*K)*n]};}
export function filterSeries(x,f){const y=new Array(x.length);let x1=x[0],x2=x[0],y1=x[0],y2=x[0];for(let i=0;i<x.length;i++){const v=f.b[0]*x[i]+f.b[1]*x1+f.b[2]*x2-f.a[0]*y1-f.a[1]*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v;}return y;}
// The surgeon's intended hand path (a 30 mm figure-eight in 4 s) plus physiological tremor (mm).
export const intended=t=>{const w=TAU*t/4;return [30*Math.sin(w),15*Math.sin(2*w)];};
export const tremor=(t,amp)=>[amp*Math.sin(TAU*10*t)+.4*amp*Math.sin(TAU*8.3*t+1.1),amp*Math.sin(TAU*9.1*t+.6)+.35*amp*Math.sin(TAU*11.7*t+2)];
export function teleop({scale:s=3,amp=.3,fc=6,filter=true,T=4,fs=1000}={}){
  const n=Math.round(T*fs),t=[...Array(n)].map((_,i)=>i/fs),hx=[],hy=[];
  for(const ti of t){const a=intended(ti),b=tremor(ti,amp);hx.push(a[0]+b[0]);hy.push(a[1]+b[1]);}
  const f=butter2(fc,fs),tx=filter?filterSeries(hx,f):hx.slice(),ty=filter?filterSeries(hy,f):hy.slice(),ix=t.map(ti=>intended(ti)[0]),iy=t.map(ti=>intended(ti)[1]);
  const fx=filter?filterSeries(ix,f):ix,fy=filter?filterSeries(iy,f):iy;
  // tremor that reaches the tip = tip − (filtered intended path), in micrometres at the tip; skip the start-up
  let e2=0,h2=0,m=0;for(let i=Math.round(.5*fs);i<n;i++){e2+=((tx[i]-fx[i])**2+(ty[i]-fy[i])**2)/(s*s);h2+=(hx[i]-ix[i])**2+(hy[i]-iy[i])**2;m++;}
  const lag=filter?1000*Math.SQRT2/(TAU*fc):0;
  const pick=k=>[...Array(240)].map((_,j)=>{const i=Math.min(n-1,Math.round(j*(n-1)/239));return k(i);});
  return {scale:s,amp,fc,filter,tremorUm:Math.sqrt(e2/m)*1000,handUm:Math.sqrt(h2/m)*1000,lagMs:lag,
    handTravel:60,tipTravel:60/s,hand:pick(i=>[hx[i],hy[i]]),tip:pick(i=>[tx[i]/s,ty[i]/s]),ideal:pick(i=>[ix[i]/s,iy[i]/s])};
}
export const tipRmsNoFilter=amp=>teleop({amp,filter:false,scale:1}).tremorUm;

// ---------------- Force Feedback: retracting tissue ----------------
// A surgeon pulls tissue toward a visual goal. Sight of the tissue arrives late (τv), so the hand overshoots; with
// Force Feedback the hand controller pushes back at once (scaled by the setting), which adds to the "enough" cue and,
// once holding, lets the surgeon ease off toward a light comfortable load. Tissue is a stiffening spring. Constants are
// 示意, fitted so Off and High land on Awad et al. 2024 (porcine abdominal wall, mean 3.25 → 1.86 N, max 10.57 → 6.77 N);
// Low and Medium are what the same model predicts.
export const FF=Object.freeze({gain:{Off:0,Low:.3,Medium:.6,High:1},tauV:.35,tauH:.03,v0:6,goal:20,cue:1,comfort:.8,ease:8,x0:14,dt:.005,T:4,
  tissues:[.02,.06,.10,.14,.18]});
export const tissueForce=(x,k)=>x<=0?0:k*x*(1+x/FF.x0);
export function retractTrial(k,level='Off'){const g=FF.gain[level],F=FF,n=Math.round(F.T/F.dt),xs=new Float64Array(n+1),fs=new Float64Array(n+1);let x=0,stopped=false;
  const dv=Math.round(F.tauV/F.dt),dh=Math.round(F.tauH/F.dt);
  for(let i=1;i<=n;i++){const felt=fs[Math.max(0,i-1-dh)],cue=xs[Math.max(0,i-1-dv)]+g*F.cue*felt;let v=0;
    if(!stopped&&cue<F.goal)v=F.v0;else stopped=true;
    if(stopped)v=-F.ease*g*Math.max(0,felt-F.comfort);
    x=Math.max(0,x+v*F.dt);xs[i]=x;fs[i]=tissueForce(x,k);}
  return {k,level,x:Array.from(xs),f:Array.from(fs),max:Math.max(...fs),final:fs[n],dt:F.dt};}
// Like the study: mean of every sample ≥ 0.5 N pooled over the trials, and the largest force seen.
export function retraction(level='Off',tissues=FF.tissues){const r=tissues.map(k=>retractTrial(k,level));let s=0,m=0,max=0;
  for(const t of r)for(const v of t.f){if(v>=.5){s+=v;m++;}max=Math.max(max,v);}
  return {level,mean:m?s/m:0,max,trials:r};}

// ---------------- integrated insufflator ----------------
// Cavity volume above the collapsed state grows linearly with pressure (compliance C, 示意: ≈ 2.7 L at 15 mmHg).
// The insufflator delivers up to its flow preset; port leaks scale with √P; smoke evacuation and an instrument
// exchange add extraction. Euler steps of 0.05 s.
export const GAS=Object.freeze({C:.18,kp:20,leak:.6,swap:[40,3],smoke:[[47,5],[54,4]],smokeQ:8,T:60,dt:.05});
export function insufflate({pSet=PUBLIC.pSet,flow=20,smoke=true,swap=true}={}){const G=GAS,n=Math.round(G.T/G.dt),P=[0],Q=[0];let p=0,used=0,tReach=null,dip=0,after=false;
  for(let i=1;i<=n;i++){const t=i*G.dt,qIn=clamp(G.kp*(pSet-p),0,flow);let out=G.leak*Math.sqrt(Math.max(p,0)/12);
    if(swap&&t>=G.swap[0]&&t<G.swap[0]+G.swap[1])out+=25;
    if(smoke)for(const [a,d] of G.smoke)if(t>=a&&t<a+d)out+=G.smokeQ;
    p=Math.max(0,p+(qIn-out)/60*G.dt/G.C);used+=qIn/60*G.dt;P.push(p);Q.push(qIn);
    if(tReach==null&&p>=pSet-.3)tReach=t;if(tReach!=null&&t>=G.swap[0]-1){after=true;dip=Math.max(dip,pSet-p);}}
  return {pSet,flow,P,Q,dt:G.dt,tReach,used,dip:after?dip:0,volume:G.C*pSet};}

// ---------------- the suturing script (inside the abdomen) ----------------
// Arm 4 drives a curved needle through a 3 cm incision; arm 2 lifts the far edge; arm 1 holds tissue aside; arm 3
// is the endoscope. The needle (26 mm, half circle) turns about its own centre, driven by wrist roll.
export const SITE=Object.freeze({c:[-.08,.83,0],slab:[.07,.012,.055],cut:.03,needleR:.0083});
export const SUTURE=Object.freeze({dur:16,cuts:[.12,.24,.4,.62,.8]});
export const needleCentre=()=>[SITE.c[0],SITE.c[1]+SITE.slab[1]/2+.0015,SITE.c[2]];
// The needle is a half circle in the y–z plane (the incision runs along x). φ = 0: point resting on the near edge;
// the point leads round the centre, crosses the 3 mm gap under the surface and comes out of the far edge.
const A0=Math.asin(-1.5/8.3);
export const needleAngle=phi=>A0-phi;
export function needlePoint(a){const c=needleCentre(),r=SITE.needleR;return [c[0],c[1]+r*Math.sin(a),c[2]+r*Math.cos(a)];}
export const needleTip=phi=>needlePoint(needleAngle(phi));
export const needleTail=phi=>needlePoint(needleAngle(phi)+Math.PI);
export const NEEDLE_OUT=Math.PI-2*Math.abs(A0);                    // φ at which the point leaves the far edge
export function needleDepth(phi){const tip=needleTip(phi),top=SITE.c[1]+SITE.slab[1]/2;return Math.max(0,(top-tip[1])*1000);}
// Puncture model (示意, inside the measured 0.5–6.5 N range): force climbs while the point dents a surface, the
// surface gives at 1.6 N, then only friction drags; the far cut face is a second puncture.
export const GAP=1.5;                                              // half-width of the incision gap (mm)
export function needleForce(phi){if(phi<=0)return 0;const tip=needleTip(phi),z=tip[2]*1000,d=needleDepth(phi);
  if(d<=0)return phi>NEEDLE_OUT&&phi<TAU-.36?.3:0;
  if(z>GAP){const e=d;return e<1.2?1.6*e/1.2:.5;}
  if(z>-GAP)return .25;
  const e=-GAP-z;return e<1.2?1.4*e/1.2:.55;}
export function sutureScript(t){const T=SUTURE.dur,u=t/T,c=SUTURE.cuts,phase=phaseAt(u,c);
  // left grasper lifts the far edge (mm), needle angle, thread pull
  const lift=6*smooth(.14,.24,u)*(1-smooth(.6,.7,u))+2*smooth(.8,.9,u);
  const phi=NEEDLE_OUT*(.55*smooth(.25,.4,u)+.45*smooth(.42,.6,u))+(TAU-.3-NEEDLE_OUT)*smooth(.62,.8,u);
  const pull=smooth(.66,.95,u);
  return {phase,lift,phi,pull,regrip:u>.4&&u<.42};}

// ---------------- systems (patient cart parts) ----------------
export const SYSTEMS=Object.freeze({
  base:{n:'01',title:tr('底座与驱动'),en:'BASE · POWERED DRIVE',tag:tr('861 kg · 有依据'),text:tr('推车自重 861 kg，底盘里有电动驱动轮和一组备用电池：断电时还能坚持 5 分钟，让医生把器械安全退出来。离地只有 32 mm，推进手术室要过 2.06 × 1.05 m 的门。'),basis:tr('重量、离地间隙、门洞与 5 分钟备用电源按 Intuitive 准备指南；电机和电池位置为推测。')},
  column:{n:'02',title:tr('升降立柱'),en:'TELESCOPING COLUMN',tag:tr('高 1.82–2.50 m · 有依据'),text:tr('黑色立柱可以伸缩，把整组机械臂举到合适高度：收起时整车高 1.82 m，最高 2.50 m。手术台放低一点，立柱就能降一点，离天花板上的吊塔更远。'),basis:tr('最低、最高高度和“降低手术台可降低推车高度”按准备指南；立柱截面按产品照比例量出（推测）。')},
  boom:{n:'03',title:tr('吊臂'),en:'OVERHEAD BOOM',tag:tr('从 Xi 继承 · 有依据'),text:tr('一根横梁从立柱顶部伸到病人上方，四条机械臂全挂在它下面，这样推车可以从病人侧面或头脚方向开进来，机械臂能伸到腹腔的四个象限。'),basis:tr('吊臂与四臂挂在吊臂下的布局按 Intuitive 产品照与 Xi 资料；长度按照片比例（推测）。')},
  platform:{n:'04',title:tr('定向平台'),en:'ORIENTING PLATFORM',tag:tr('可旋转 · 有依据'),text:tr('吊臂末端可以旋转的平台，四条臂的根部排成一排。对接时先让平台转到和戳卡连线平行，再分别调每条臂。'),basis:tr('平台旋转对接的流程按 Xi/5 公开培训资料；挂点间距为推测。')},
  setup:{n:'05',title:tr('摆位关节'),en:'SETUP JOINTS',tag:tr('对接时调，手术中锁住 · 推测'),text:tr('从平台垂下来的白色臂段，标着 1 到 4 号。它们只在对接时移动，把每条臂的“肩膀”送到戳卡斜上方，手术中保持不动。'),basis:tr('臂号与白色垂直臂段按产品照；关节数量和长度为推测。')},
  usm:{n:'06',title:tr('平行四边形机械臂'),en:'REMOTE-CENTRE MANIPULATOR',tag:tr('远心点 · 原理有依据'),text:tr('两节连杆加导轨组成一个平行四边形：不管怎么俯仰、偏航，器械轴线永远穿过同一个点，也就是腹壁上的戳卡。器械在身体里大幅摆动，切口却不会被撕扯。'),basis:tr('机械远心点是 da Vinci 的公开原理（dVRK 文档与论文）；本页连杆长度为推测，测试保证轴线始终过远心点。')},
  spar:{n:'07',title:tr('器械导轨与托架'),en:'INSTRUMENT SPAR · CARRIAGE',tag:tr('插入轴 · 推测'),text:tr('机械臂最末端的直导轨。器械尾部的驱动盒卡在托架上，托架沿导轨滑动，就是“插入”这个自由度；托架里的电机隔着无菌适配器转动器械的四个驱动盘。'),basis:tr('导轨、托架与无菌适配器按产品照与 Intuitive 资料；电机数量与布局为推测。')},
  instrument:{n:'08',title:tr('EndoWrist 器械'),en:'ENDOWRIST INSTRUMENT',tag:tr('8 mm · 7 个自由度'),text:tr('直径 8 mm 的长杆，末端是一个会弯的“手腕”和一对夹爪，全靠杆里的细钢缆拉动。力反馈版的器械在靠近尖端的地方装了力传感器，测推和拉，不测夹紧力。'),basis:tr('8 mm、7 自由度按 Intuitive；“传感器靠近尖端、测 x/y/z 推拉、不测夹持”按 Awad 2024；滑轮半径为推测。')},
  cannula:{n:'09',title:tr('套管与戳卡'),en:'CANNULA · PORT',tag:tr('远心点就在这里 · 有依据'),text:tr('套管穿过腹壁固定在机械臂上，上面有一条粗黑线：对接时把它放在腹壁里，机械臂的远心点就和它重合。'),basis:tr('远心点标记按 Intuitive 培训资料；套管尺寸为推测。')}
});
export const SYSTEM_KEYS=Object.keys(SYSTEMS);

// ---------------- generations ----------------
export const DEVICES=Object.freeze([
  {id:'si',name:'da Vinci Si',year:2009,arms:'3 + 1',port:tr('多孔'),instr:'8 / 5 mm',note:tr('机械臂挂在中央立柱上；双控制台'),basis:tr('有依据 · Intuitive')},
  {id:'xi',name:'da Vinci Xi',year:2014,arms:'4',port:tr('多孔'),instr:'8 mm',note:tr('改成吊臂，镜头可放任意一条臂'),basis:tr('有依据 · Intuitive')},
  {id:'sp',name:'da Vinci SP',year:2018,arms:'1 × 4',port:tr('单孔 2.5 cm'),instr:'6 mm',note:tr('一根套管里伸出三把器械和一个镜头'),basis:tr('有依据 · Intuitive')},
  {id:'dv5',name:'da Vinci 5',year:2024,arms:'4',port:tr('多孔'),instr:'8 mm',note:tr('力反馈、内置气腹机、算力为 Xi 的 1 万倍'),basis:tr('有依据 · FDA 2024.03')}
]);

// ---------------- modes ----------------
export const MODES=Object.freeze({
  or:{title:tr('走进手术室'),en:'OPERATING ROOM',duration:16,cuts:[.18,.38,.56,.72],phases:[tr('三台设备，各就各位'),tr('推车开到床边'),tr('四条臂展开、对准戳卡'),tr('器械插入'),tr('主刀在控制台接管')],
    text:tr('一台 da Vinci 5 是三台设备：病人旁边的推车、角落里的医生控制台和护士旁边的视觉塔。推车开到床边，四条机械臂对准腹壁上四个 8 mm 的小孔，主刀坐在几米外操作。')},
  cart:{title:tr('拆开推车'),en:'PATIENT CART',duration:10,cuts:[.25,.55,.8],phases:[tr('完整的患者推车'),tr('吊臂与四条臂分开'),tr('每条臂拆成关节'),tr('器械与套管')],
    text:tr('从底座、立柱、吊臂、定向平台，到每条臂的摆位关节、平行四边形、导轨和器械。点击部件看说明，或者剖开立柱和吊臂看里面的走线。')},
  rcm:{title:tr('远心点'),en:'REMOTE CENTRE',duration:14,cuts:[.16,.4,.62,.8],phases:[tr('只有一个点不动'),tr('俯仰：平行四边形'),tr('偏航：绕着穿过戳卡的轴转'),tr('插入：托架沿导轨滑'),tr('随便怎么动，戳卡都不受力')],
    text:tr('机械臂的连杆组成一个平行四边形，器械轴线永远穿过腹壁上的同一个点。读数里的“轴线偏离”由模型逐帧计算：始终是 0。')},
  wrist:{title:tr('会拐弯的手腕'),en:'ENDOWRIST',duration:14,cuts:[.16,.32,.48,.64,.8],phases:[tr('一把 8 mm 的器械'),tr('拆开：四个驱动盘'),tr('钢缆一路拉到手腕'),tr('俯仰：手腕上下弯'),tr('偏航与夹持：两片夹爪各管各'),tr('旋转：整根杆转')],
    text:tr('器械尾部的四个驱动盘各缠着钢缆，钢缆穿过 8 mm 的杆拉动手腕。俯仰时夹爪的钢缆也被带着走，控制器把这份耦合补回去。')},
  console:{title:tr('医生控制台'),en:'SURGEON CONSOLE',duration:14,cuts:[.16,.36,.6,.8],phases:[tr('坐下，头靠进观察窗'),tr('握住手柄：手到哪，器械到哪'),tr('缩放 3:1：手走 3 cm，器械走 1 cm'),tr('离合：手回到中间，器械不动'),tr('震颤被滤掉')],
    text:tr('观察窗里是左右两路高清图像合成的 3D 画面。手柄的动作先按比例缩小，再滤掉每秒 8–12 次的手抖，才送到器械尖端。')},
  surgery:{title:tr('腹腔里的缝合'),en:'INSIDE · SUTURING',duration:SUTURE.dur,cuts:SUTURE.cuts,phases:[tr('二氧化碳把腹腔撑起来'),tr('左手提起组织：力反馈'),tr('右手进针'),tr('转腕出针'),tr('拉线'),tr('收紧')],
    text:tr('腹腔先被二氧化碳撑到设定压力。镜头从 3 号臂看进去，2 号臂提起切口边缘，4 号臂转动手腕带着弯针穿过组织；器械尖端测到的力实时显示，也推回到医生手上。')},
  compare:{title:tr('四代对比'),en:'GENERATIONS',duration:8,cuts:[.25,.5,.75],phases:[tr('Si：机械臂挂在立柱上'),tr('Xi：改成吊臂'),tr('SP：一根套管'),tr('da Vinci 5：会“感觉”的 Xi')],
    text:tr('同一比例放在一起。Xi 把四条臂挂到吊臂上，SP 把所有器械塞进一个孔，da Vinci 5 保留 Xi 的骨架，换了控制台、视觉和算力，并加上力反馈。')}
});

// Arm tip targets in OR mode (operating phase): small, slow movements around the target.
const scopeTip=()=>add(PORTS[CAMERA_ARM],scale(norm(sub(OR.target,PORTS[CAMERA_ARM])),.17));
export function orTips(time){const T=OR.target,w=TAU*time/6;
  return [add(T,[.015+.006*Math.sin(w),.025,.035]),add(T,[.01+.01*Math.sin(w*1.3),.01+.006*Math.cos(w),.012]),scopeTip(),add(T,[.012*Math.cos(w*.9),.012+.005*Math.sin(w*1.7),-.025])];}
// Stowed arm: remote centre tucked under the platform, link folded; dock blends to the working pose.
export function stowR(i){const M=CART.mounts[i];return [-.02,1.33,M*.85+.02];}
export const stowU=i=>norm(rotate(yawAxis(i),norm(cross(yawAxis(i),[1,0,0])),-38*DEG));
function slerpDir(a,b,t){const c=clamp(dot(a,b),-1,1),w=Math.acos(c);if(w<1e-6)return a;const s=Math.sin(w);return add(scale(a,Math.sin((1-t)*w)/s),scale(b,Math.sin(t*w)/s));}
export function dockArm(i,k,tip,insert=1){const Rd=PORTS[i],R=mix(stowR(i),Rd,k),ik=armIK(i,tip),u=slerpDir(stowU(i),ik.u,k),ins=lerp(insLimits()[0],ik.ins,insert);return armChain(i,u,ins,R);}

// RCM-mode script for arm 4: yaw, pitch and insertion sweeps around a working pose.
export function rcmJoints(p){const base=armIK(3,OR.target),a=base.a;
  const pitch=18*DEG*Math.sin(TAU*smooth(.16,.4,p))*(p<.4?1:0),yaw=24*DEG*Math.sin(TAU*smooth(.4,.62,p))*(p>=.4&&p<.62?1:0);
  const insD=(p>=.62&&p<.8?-.07*Math.sin(Math.PI*smooth(.62,.8,p)):0);
  const w=TAU*smooth(.8,1,p)*2,free=p>=.8?[12*DEG*Math.sin(w),16*DEG*Math.sin(w*.5),-.04*Math.sin(w*.75)]:[0,0,0];
  let u=base.u;const n=norm(cross(a,u));u=rotate(u,n,pitch+free[0]);u=rotate(u,a,yaw+free[1]);
  return armChain(3,norm(u),clamp(base.ins+insD+free[2],insLimits()[0],insLimits()[1]));}

export function sample(mode,p){p=clamp(p);const M=MODES[mode],phase=phaseAt(p,M.cuts),t=p*M.duration,s={p,phase,t};
  if(mode==='or'){s.drive=1-smooth(.18,.38,p);s.unfold=smooth(.38,.56,p);s.insert=smooth(.56,.72,p);s.operate=smooth(.72,.78,p);s.surgeon=smooth(.6,.75,p);s.time=Math.max(0,t-.72*M.duration);
    const tips=orTips(s.time),rest=orTips(0);s.arms=[0,1,2,3].map(i=>dockArm(i,s.unfold,i===CAMERA_ARM?tips[i]:mix(rest[i],tips[i],s.operate),s.insert));s.labels=p<.18?1:0;}
  if(mode==='cart'){s.explode=smooth(.12,.8,p);s.split=smooth(.25,.55,p);s.joints=smooth(.55,.8,p);s.tools=smooth(.8,.95,p);s.labels=smooth(.86,1,p);s.arms=[0,1,2,3].map(i=>dockArm(i,1,orTips(0)[i],1));}
  if(mode==='rcm'){const c=rcmJoints(p);s.arm=c;s.err=lineDist(c.R,c.C,c.u)*1000;s.theta=c.theta/DEG;s.phi=c.phi/DEG;s.ins=c.ins*1000;s.trace=smooth(.16,.2,p);}
  if(mode==='wrist'){s.explode=smooth(.16,.3,p)*(1-smooth(.82,.95,p)*0);s.zoom=smooth(.32,.46,p);s.cables=smooth(.3,.42,p);
    const w=x=>Math.sin(TAU*x);s.q={pitch:WRIST.limits.pitch*.9*w(smooth(.48,.64,p))*(p<.64?1:0)+(p>=.64?30:0)*smooth(.64,.68,p),
      yaw:p>=.64&&p<.8?60*w(smooth(.66,.8,p)):0,grip:p>=.64&&p<.8?30+30*Math.sin(TAU*2*smooth(.64,.8,p)):p>=.8?20:30*smooth(.4,.48,p),roll:p>=.8?WRIST.limits.roll*Math.sin(Math.PI*smooth(.8,1,p)):0};
    if(p>=.68)s.q.pitch=30*(1-smooth(.8,.9,p));s.discs=discAngles(s.q);s.travel=cableTravel(s.q);}
  if(mode==='console'){s.sit=smooth(0,.14,p);s.grip=smooth(.16,.22,p);s.headIn=smooth(.08,.16,p);
    const scaleV=p<.36?1:3,a=TAU*smooth(.2,.6,p);s.scale=p>=.36?3:1;
    s.clutch=p>=.6&&p<.8;const hand=p<.6?[60*Math.sin(a)*.5,30*Math.sin(2*a)*.4]:p<.8?mix([0,0,0],[-40,0,0],smooth(.62,.76,p)).slice(0,2):[ -40+50*smooth(.8,.95,p),12*Math.sin(TAU*smooth(.8,1,p))];
    s.hand=hand;const tipBase=p<.6?scale([...hand,0],1/scaleV):[0,0,0];s.tip=p<.6?tipBase.slice(0,2):p<.8?[0,0]:[(hand[0]+40)/3,hand[1]/3];
    s.tremor=p>=.8?1:0;s.filtered=smooth(.84,.9,p);}
  if(mode==='surgery'){const sc=sutureScript(t);Object.assign(s,sc);s.gas=smooth(0,.1,p);s.pressure=PUBLIC.pSet*smooth(0,.1,p);
    const g=FF.gain.Medium;s.liftForce=tissueForce(sc.lift,.1)*(1-.3*g*smooth(.16,.24,p));s.needleForce=needleForce(sc.phi);s.force=Math.max(s.liftForce,s.needleForce);s.ffLevel='Medium';
    s.pullForce=.6*sc.pull*(1-smooth(.92,1,p))+.3*smooth(.92,1,p);}
  if(mode==='compare'){s.reveal=[0,1,2,3].map(i=>smooth(i*.22,i*.22+.14,p));s.focus=phase;}
  return s;}
