import { tr } from './i18n.js';
// Pure model for the LVAD case (Abbott HeartMate 3): public figures, the pump's H-Q curve and power, a lumped
// left heart + aorta that the pump unloads (with the artificial pulse), the magnetic-levitation loop of the rotor,
// the heart / pump / body geometry (heart SDF, apex, outflow graft, driveline), the external power budget and every
// mode's sample(). No Three.js or DOM — the scene, readouts, labs and tests all call these.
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
export const frac=x=>x-Math.floor(x);
export const phaseAt=(p,cuts)=>{let i=0;while(i<cuts.length&&p>=cuts[i])i++;return i;};
export const hash=i=>frac(Math.sin(i*127.1+311.7)*43758.5453);

// Public figures. Each one is traced in REFERENCES.md.
export const PUBLIC=Object.freeze({
  rpmMin:3000, rpmMax:9000, rpmTol:100,                  // Abbott HeartMate 3 pump parameters (clinician sheet)
  flowMax:10, lowFlow:2.5, piMin:1, piMax:10,            // up to 10 L/min (Abbott / reviews); low-flow alarm 2.5 L/min; PI range 1–10
  typLo:4800, typHi:6500, typFlowLo:4, typFlowHi:6,      // typical clinical settings (clinical reference tables)
  pulseFrom:4000, pulsePerMin:30, pulseDrop:2000, pulseDropS:.15, pulseRise:4000, pulseRiseS:.2, // artificial pulse (Abbott; PMC review)
  pumpD:50.3, pumpH:55.8, pumpG:200,                    // mm, mm incl. inflow cannula, g (medicaldevice-network.com)
  batteryV:14, batteryHours:17, powerReport:10,          // 14 V Li-ion pair up to 17 h (hospital emergency guides); report ≥ 10 W
  fdaBTT:2017, fdaDT:2018,                               // FDA approvals: bridge-to-transplant Aug 2017, destination therapy Oct 2018
  m3N:1028, m3Surv2y:[79,76.7], m3Thromb:[1.4,13.9], m3Replace:[2.3,11.3], // MOMENTUM 3 final report (NEJM 2019): HM3 vs HM II
  hvadStop:'2021-06-03',                                 // Medtronic stopped HVAD sales
  hm2Rpm:[6000,15000], hm2G:290, hvadRpm:[1800,4000], hvadG:160, xveG:1150 // comparison devices (review tables; HM II weight varies 280–390 g)
});

// ---------------- pump: H-Q curve and power ----------------
// ΔP = A·k² − B·Q − C·Q²  (mmHg, k = rpm/1000, Q in L/min). 示意 constants calibrated so 5,400 rpm against 80 mmHg
// gives ≈ 4.6 L/min (the typical clinical point) and 9,000 rpm against 100 mmHg ≈ 10 L/min (the published ceiling).
export const HQ=Object.freeze({A:5.2,B:4,C:2.49});
export const shutoff=rpm=>HQ.A*(rpm/1000)**2;
export const pumpDP=(rpm,Q)=>shutoff(rpm)-HQ.B*Q-HQ.C*Q*Math.abs(Q);
// Flow for a given pressure rise (outlet − inlet); negative when the head cannot hold it (backflow through the pump).
export function pumpQ(rpm,dP){const H=shutoff(rpm),{B,C}=HQ;
  if(dP<=H)return (-B+Math.sqrt(B*B+4*C*(H-dP)))/(2*C);
  return -(-B+Math.sqrt(B*B+4*C*(dP-H)))/(2*C);}
// Electrical power (W): levitation + iron losses grow with speed, hydraulic work at ~33 % efficiency (示意).
export function pumpPower(rpm,Q,dP){const k=rpm/1000,ph=Math.max(0,dP*Q/450);return 1+.04*k*k+ph/.33;}
export const hydraulicW=(Q,dP)=>dP*Q/450;
// Steady operating point against a mean pressure difference (aorta − left ventricle).
export function operating(rpm,{map=80,lvp=8}={}){const dP=map-lvp,Q=pumpQ(rpm,dP);return {rpm,dP,Q,P:pumpPower(rpm,Q,dP),head:shutoff(rpm),low:Q<PUBLIC.lowFlow,back:Q<0};}

// ---------------- artificial pulse ----------------
// Every 2 s: speed − 2,000 rpm for 0.15 s, then + 4,000 rpm (2,000 above set) for 0.20 s, then back (active ≥ 4,000 rpm).
export function speedAt(set,t,pulse=true){if(!pulse||set<PUBLIC.pulseFrom)return set;const c=t%2;
  if(c<PUBLIC.pulseDropS)return set-PUBLIC.pulseDrop;if(c<PUBLIC.pulseDropS+PUBLIC.pulseRiseS)return set-PUBLIC.pulseDrop+PUBLIC.pulseRise;return set;}

// ---------------- left heart + aorta with the pump (lumped model, 示意) ----------------
// Time-varying elastance LV, mitral inflow from a fixed left-atrial pressure, aortic valve, two-element Windkessel aorta,
// and the pump between LV and aorta. Euler at 0.5 ms; the last 4 s are returned (window starts 1 s before a pulse).
export const HEART=Object.freeze({HR:80,Emin:.05,V0:15,Rmv:.006,Rav:.004,R:.66,C:1.7,Vsuck:45});
export const RUN=Object.freeze({rpm:5400,Emax:.45,Pla:12,pulse:true});
function elastance(t,Emax,HR){const T=60/HR,tn=(t%T)/(.2+.15*T);const e=tn<1?.5*(1-Math.cos(Math.PI*tn)):tn<1.5?.5*(1+Math.cos(2*Math.PI*(tn-1))):0;return {E:HEART.Emin+(Emax-HEART.Emin)*e,e};}
const simCache=new Map();
export function circulation({rpm=RUN.rpm,Emax=RUN.Emax,Pla=RUN.Pla,pulse=RUN.pulse,HR=HEART.HR}={}){
  const key=[rpm,Emax,Pla,pulse,HR].join();if(simCache.has(key))return simCache.get(key);
  const dt=.0005,T0=7,T1=11,{Rmv,Rav,R,C,V0,Vsuck}=HEART;let V=V0+Pla/HEART.Emin,Pao=80;
  const out={t:[],plv:[],pao:[],q:[],rpm:[],v:[],qav:[],e:[]};let suck=0,avOpen=0,beats=0,lastE=0,opened=false;
  for(let i=0,n=Math.round(T1/dt);i<=n;i++){const t=i*dt,{E,e}=elastance(t,Emax,HR),Plv=E*(V-V0),N=speedAt(rpm,t,pulse);
    let q=pumpQ(N,Pao-Plv)*1000/60;const sq=V<Vsuck;if(sq)q*=clamp((V-V0)/(Vsuck-V0),0,1);           // mL/s; suction throttles inflow
    const qmv=Math.max(0,(Pla-Plv)/Rmv),qav=Math.max(0,(Plv-Pao)/Rav);
    V+=(qmv-q-qav)*dt;Pao+=(q+qav-Pao/R)*dt/C;
    if(t>=T0){if(sq)suck++;if(qav>1)opened=true;if(e>.5&&lastE<=.5){beats++;}if(e<.01&&lastE>=.01&&opened){avOpen++;opened=false;}
      if(i%20===0){out.t.push(t-T0);out.plv.push(Plv);out.pao.push(Pao);out.q.push(q*.06);out.rpm.push(N);out.v.push(V);out.qav.push(qav*.06);out.e.push(e);}}
    lastE=e;}
  const mean=a=>a.reduce((s,x)=>s+x,0)/a.length,max=a=>Math.max(...a),min=a=>Math.min(...a);
  const Q=mean(out.q),MAP=mean(out.pao),stats={Q,MAP,pp:max(out.pao)-min(out.pao),qmax:max(out.q),qmin:min(out.q),PI:(max(out.q)-min(out.q))/Math.max(.1,Q),
    av:mean(out.qav),avBeats:avOpen,beats:Math.max(1,beats),suck:suck>0,lvMin:min(out.v),lvMax:max(out.v),plvMax:max(out.plv),
    P:mean(out.q.map((q,i)=>pumpPower(out.rpm[i],q,out.pao[i]-out.plv[i])))};
  const r={...out,stats,rpmSet:rpm,Emax,Pla,pulse};simCache.set(key,r);return r;}
// Instantaneous state at time τ (s) inside the 4 s window.
export function circAt(sim,tau){const i=clamp(Math.round(tau/.01),0,sim.t.length-1);return {t:sim.t[i],plv:sim.plv[i],pao:sim.pao[i],q:sim.q[i],rpm:sim.rpm[i],v:sim.v[i],qav:sim.qav[i],e:sim.e[i]};}

// ---------------- magnetic levitation of the rotor (示意 loop) ----------------
// Passive magnets pull the rotor off-centre (negative stiffness); position sensors and the levitation coils push it
// back (PD control). A 5 g jolt for 10 ms; 60 ms recorded at 10 µs. Without control the offset grows e× every √(m/k).
export const MAGLEV=Object.freeze({m:.02,kneg:3000,Kp:9000,Kd:8,g:5,pulse:.01,gap:.5});
export function maglev({control=true,g=MAGLEV.g}={}){const {m,kneg,Kp,Kd,pulse}=MAGLEV,dt=1e-5;let x=0,v=0;const t=[],xs=[],f=[];let peak=0,settle=0,touch=null;
  for(let i=0;i<=6000;i++){const tt=i*dt,dist=tt>=.005&&tt<.005+pulse?m*g*9.81:0,ctrl=control?-(Kp*x+Kd*v):0;
    const a=(kneg*x+ctrl+dist)/m;v+=a*dt;x+=v*dt;const mm=x*1000;
    if(control&&Math.abs(mm)>peak)peak=Math.abs(mm);if(Math.abs(mm)>.02)settle=tt;if(touch===null&&Math.abs(mm)>=MAGLEV.gap)touch=tt;
    if(i%10===0){t.push(tt*1000);xs.push(Math.max(-MAGLEV.gap,Math.min(MAGLEV.gap,mm)));f.push(ctrl);}
    if(touch!==null&&!control)break;}
  return {t,x:xs,f,peak,settle:settle*1000,touch:touch===null?null:touch*1000};}
export const divergeMs=()=>Math.sqrt(MAGLEV.m/MAGLEV.kneg)*1000;

// ---------------- geometry: heart frame (mm; x = patient's left, y = up, z = anterior; origin = LV centre) ----------------
export const AX=norm([.5,-.72,.48]);                       // LV long axis, base → apex
const helper=Math.abs(AX[1])<.9?[0,1,0]:[1,0,0];
export const E2=norm(cross(AX,helper)),E3=norm(cross(AX,E2));
export const LV=Object.freeze({c:[0,0,0],r:[50,33,33]});   // dilated failing LV (示意 size)
const ell=(p,c,r,u=AX,v=E2,w=E3)=>{const d=sub(p,c),px=dot(d,u)/r[0],py=dot(d,v)/r[1],pz=dot(d,w)/r[2],k0=Math.hypot(px,py,pz),k1=Math.hypot(px/r[0],py/r[1],pz/r[2]);return k0*(k0-1)/Math.max(k1,1e-9);};
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};
export const CHAMBERS=Object.freeze({rv:{c:[-24,-4,24],r:[40,30,17]},la:{c:[-2,40,-28],r:24},ra:{c:[-42,30,-4],r:[25,28,24]}});
export function heartSDF(x,y,z){const p=[x,y,z],C=CHAMBERS;
  let d=ell(p,LV.c,LV.r);d=smin(d,ell(p,C.rv.c,C.rv.r),14);d=smin(d,len(sub(p,C.la.c))-C.la.r,12);d=smin(d,ell(p,C.ra.c,C.ra.r,[1,0,0],[0,1,0],[0,0,1]),12);return d;}
export const lvSDF=p=>ell(p,LV.c,LV.r);
export const APEX=Object.freeze(scale(AX,LV.r[0]));
export const HEART_CENTER=Object.freeze([-12,12,0]);
// Push a point out of the heart until it clears it by `gap` (used to lay the graft and coronaries on the surface).
export function projectOut(p,gap,f=heartSDF){let q=[...p];for(let i=0;i<80;i++){const d=f(...q);if(Math.abs(d-gap)<.05)break;const h=.2,g=norm([f(q[0]+h,q[1],q[2])-f(q[0]-h,q[1],q[2]),f(q[0],q[1]+h,q[2])-f(q[0],q[1]-h,q[2]),f(q[0],q[1],q[2]+h)-f(q[0],q[1],q[2]-h)]);q=add(q,scale(g,gap-d));}return q;}
// Great vessels: centrelines and radii (示意 sizes for a dilated heart).
export const AORTA=Object.freeze({r:15,pts:[[-8,36,2],[-12,62,6],[-16,90,8],[-8,112,-2],[10,116,-18],[22,98,-36],[24,60,-44],[24,0,-46]]});
export const PA=Object.freeze({r:14,pts:[[-12,30,30],[-8,54,30],[2,76,20],[18,84,4]]});
// Outflow anastomosis on the right-anterior face of the ascending aorta.
const AO_C=[-14,74,7],AO_N=norm([-.55,0,.83]);
export const ANAST=Object.freeze(add(AO_C,scale(AO_N,AORTA.r)));

// Pump frame (mm): origin on the apical cuff seat, +y along the pump axis away from the heart, outflow port toward the aorta.
export const PY=AX,PX=norm(sub(sub(ANAST,APEX),scale(AX,dot(sub(ANAST,APEX),AX)))),PZ=cross(PX,PY);
export const pumpToHeart=p=>add(APEX,add(add(scale(PX,p[0]),scale(PY,p[1])),scale(PZ,p[2])));
export const dirToHeart=d=>add(add(scale(PX,d[0]),scale(PY,d[1])),scale(PZ,d[2]));
// Pump layout (mm, 示意 internals scaled to the published 50.3 mm × 55.8 mm envelope).
export const PUMP=Object.freeze({R:PUBLIC.pumpD/2,top:35.8,bottom:-20,cannula:{ro:11,ri:9,y:[-20,2]},
  housing:{y:[2,22]},cover:{y:[22,35.8]},bore:9,rotor:{ri:10.2,ro:17.4,y:[16,24],blade:[24,30],blades:4},can:{ri:17.9,ro:18.3},stator:{ri:18.6,ro:23.5,y:[14,26],teeth:12},
  port:{a:[4,28,-20.5],b:[27,28,-20.5],r:7.5},drive:{p:[-17,7,17.5],d:norm([-.62,-.38,.68])},graftR:7});
export const GAP=Object.freeze(PUMP.can.ri-PUMP.rotor.ro);   // blood gap 0.5 mm (示意 value)
// Outflow graft: bend relief straight off the port, then up the right-anterior surface to the aorta (heart mm).
export const pushOut=(p,gap)=>heartSDF(...p)<gap?projectOut(p,gap):p;
export function graftPath(){const a=pumpToHeart(PUMP.port.b),b1=add(a,scale(PX,12));
  const g=PUMP.graftR+3,mid=[[6,-22,70],[-18,2,62],[-38,26,44],[-34,52,30]].map(p=>pushOut(p,g));
  return [pumpToHeart(PUMP.port.a),a,b1,...mid,add(ANAST,scale(AO_N,14)),ANAST];}
// Inflow cannula tip inside the LV.
export const cannulaTip=()=>pumpToHeart([0,PUMP.cannula.y[0],0]);

// ---------------- body frame (mm; same axes; origin = waist centre at navel height) ----------------
export const HEART_IN_BODY=Object.freeze([30,318,28]);
export const heartToBody=p=>add(HEART_IN_BODY,p);
export const TORSO=Object.freeze([[-70,330,222],[0,316,214],[80,322,218],[160,334,226],[240,350,236],[320,364,240],[400,380,228],[450,392,198],[485,300,150]]);
export function torsoAt(y){const T=TORSO;let i=0;while(i<T.length-2&&y>T[i+1][0])i++;const a=T[i],b=T[i+1],k=clamp((y-a[0])/(b[0]-a[0]));return {w:lerp(a[1],b[1],k),d:lerp(a[2],b[2],k)};}
export const torsoFront=(x,y,p=2.6)=>{const {w,d}=torsoAt(y),u=Math.min(1,Math.abs(2*x/w));return d/2*(1-u**p)**(1/p);};
// Driveline: pump exit → subcutaneous tunnel down the abdominal wall → skin exit (right upper quadrant) → controller on the belt.
export const EXIT=Object.freeze([-62,118,torsoFront(-62,118)]);
export const CONTROLLER=Object.freeze({c:[-96,-6,torsoFront(-96,-6)+26],size:[150,86,38],tilt:-.32}); // 示意 size
export const BATTERIES=Object.freeze([{c:[-206,296,8],side:-1},{c:[206,296,8],side:1}]);             // in shoulder holsters (示意 size)
export const BATTERY=Object.freeze({size:[70,128,34],Wh:43,ctrlW:1.3});                             // Wh per pack 推算 from 17 h
export function drivelinePath(){const s=heartToBody(pumpToHeart(PUMP.drive.p)),d=dirToHeart(PUMP.drive.d),a=add(s,scale(d,22));
  const sub1=[a[0]-30,a[1]-60,torsoFront(a[0]-30,a[1]-60)-16],sub2=[EXIT[0]+6,EXIT[1]+40,torsoFront(EXIT[0]+6,EXIT[1]+40)-12],skin=[EXIT[0],EXIT[1]+8,EXIT[2]-7];
  return {inside:[s,a,sub1,sub2,skin,EXIT],outside:[EXIT,add(EXIT,[-6,-26,22]),[-90,52,torsoFront(-90,52)+34],add(CONTROLLER.c,[18,44,6]),add(CONTROLLER.c,[18,40,0])]};}
export function powerCables(){const c=CONTROLLER.c;return BATTERIES.map(b=>{const s=b.side,bot=add(b.c,[0,-BATTERY.size[1]/2-6,0]);
  return [add(c,[s*50,40,0]),add(c,[s*66,58,4]),[s*150,10,torsoFront(s*150,10)+26],[s*186,120,60],add(bot,[0,-40,10]),bot];});}
export const runtimeHours=pumpW=>2*BATTERY.Wh/(pumpW+BATTERY.ctrlW);

// ---------------- parts index ----------------
export const SYSTEMS={
  cuff:{n:'01',title:tr('心尖缝合环'),tag:tr('有依据 · 尺寸示意'),en:'APICAL CUFF',text:tr('外科医生先在左心室心尖缝一圈带毡垫的钛环，再在中间打一个孔，把泵的流入套管插进去，用锁扣卡紧。泵就这样“坐”在心尖上，不用缝在心脏里面。'),basis:tr('心尖缝合环与锁扣式固定按 Abbott 资料与手术描述；毡垫与锁扣尺寸为示意。')},
  inflow:{n:'02',title:tr('流入套管'),tag:tr('有依据 · 尺寸示意'),en:'INFLOW CANNULA',text:tr('一根短而粗的钛管伸进左心室约 2 厘米。外表面烧结了一层钛微珠，让心肌组织长上去、减少血栓；血从这里被吸进泵里。'),basis:tr('含套管总高 55.8 mm 按公开资料；烧结钛表面按 HeartMate 系列设计文献；伸入深度为示意。')},
  housing:{n:'03',title:tr('钛合金泵壳'),tag:tr('有依据'),en:'TITANIUM HOUSING',text:tr('泵体直径 50.3 毫米、约 200 克，比一个乒乓球拍的拍头还小。下半部分装着电机，上半部分是叶轮室和蜗壳，全部是钛合金，直接放在心包里。'),basis:tr('直径 50.3 mm、高 55.8 mm（含流入套管）、200 g 按公开资料；壳体分段为示意。')},
  stator:{n:'04',title:tr('定子：驱动与悬浮线圈'),tag:tr('原理有依据 · 布局示意'),en:'STATOR + COILS',text:tr('转子外面一圈是带铜线圈的铁芯定子。同一组线圈干两件事：产生旋转磁场让转子转起来，同时实时调整电流，把转子“推”回正中——这叫无轴承电机。线圈和血之间隔着一层薄钛壁。'),basis:tr('“全磁悬浮、无轴承电机、主动磁悬浮”按 Abbott 与设计论文；齿数、线圈与传感器布局为示意。')},
  rotor:{n:'05',title:tr('磁悬浮转子'),tag:tr('有依据 · 叶片示意'),en:'MAGLEV ROTOR',text:tr('唯一的运动件：一个空心的永磁体圆环，上面四片叶片。它悬在半空，跟任何东西都不接触，每分钟转 3,000 到 9,000 转。四周留着宽宽的血流缝隙，红细胞不会被挤碎。'),basis:tr('转速范围按 Abbott 参数表；“宽血流间隙、无接触”按设计论文；叶片数、缝隙 0.5 mm 与磁极排布为示意。')},
  cover:{n:'06',title:tr('上盖与蜗壳'),tag:tr('外形有依据 · 内部示意'),en:'COVER + VOLUTE',text:tr('上盖里有一条越走越宽的螺旋通道——蜗壳。被叶片甩到外圈的血沿着它绕半圈，速度变成压力，再从侧面的出口沿切线流出去。'),basis:tr('离心泵蜗壳与切向出口按公开照片和离心泵通用设计；通道截面为示意。')},
  graft:{n:'07',title:tr('流出人工血管'),tag:tr('有依据 · 走向示意'),en:'OUTFLOW GRAFT',text:tr('一根编织涤纶人工血管，外面套着一段带关节的防弯折护套。它沿着心脏右前方往上走，侧面缝到升主动脉上——泵出来的血从这里直接进入主动脉。'),basis:tr('流出人工血管、防弯折护套和吻合到升主动脉按 Abbott 与手术资料；直径 14 mm 与走向为示意。')},
  driveline:{n:'08',title:tr('经皮导线'),tag:tr('有依据'),en:'DRIVELINE',text:tr('唯一穿过皮肤的东西：一根包着丝绒的电缆，从泵出来，在皮下穿行一段，从上腹部穿出，接到腰间的控制器。它给电机供电、传回转速和功率。出口处每天都要换药防感染。'),basis:tr('经皮导线、皮下隧道与出口护理按 Abbott 患者手册；路径与粗细为示意。')},
  controller:{n:'09',title:tr('系统控制器'),tag:tr('功能有依据 · 尺寸示意'),en:'SYSTEM CONTROLLER',text:tr('挂在腰带上的“大脑”：控制转速、产生人工脉动、显示流量、功率和脉动指数，出问题就报警。里面还有一块备用电池，换电池的时候撑一会儿。'),basis:tr('控制器功能、备用电池与报警按 Abbott 患者手册；外形尺寸为示意。')},
  battery:{n:'10',title:tr('两块电池'),tag:tr('有依据 · 尺寸示意'),en:'BATTERIES',text:tr('两块 14 V 锂离子电池装在腋下的枪套式背带里，一起供电，最长约 17 小时。睡觉时换成插墙的电源。一次只换一块，另一块不断电。'),basis:tr('14 V 锂电、两块同时供电、最长 17 h 按医院急救指南；电池尺寸与外形为示意。')},
  exit:{n:'11',title:tr('皮肤出口'),tag:tr('有依据 · 位置示意'),en:'EXIT SITE',text:tr('导线在上腹部穿出皮肤的地方，是 LVAD 病人最常见的感染源。导线在皮下的那段包着丝绒，让组织长进去，把细菌挡在外面；外面再用固定器把导线固定住，避免拉扯。'),basis:tr('丝绒段、出口感染风险与固定按 Abbott 患者手册与综述；出口位置为示意。')}
};
export const PUMP_KEYS=['cuff','inflow','housing','stator','rotor','cover','graft','driveline'],EXT_KEYS=['controller','battery','exit'];

// ---------------- modes ----------------
export const MODES={
  implant:{title:tr('装在哪里'),en:'IMPLANT',duration:18,cuts:[.14,.3,.48,.66,.82],
    phases:[tr('一个带着电池生活的人'),tr('皮肤下面：心脏和泵'),tr('泵坐在左心室心尖'),tr('人工血管接到主动脉'),tr('导线从肚子上穿出来'),tr('腰间的控制器和两块电池')],
    text:tr('HeartMate 3 不是“换掉”心脏，而是帮衰竭的左心室干活：流入套管插进左心室心尖，泵把血送进一根人工血管，接到升主动脉。只有一根导线穿出皮肤，接到腰间的控制器和两块电池。')},
  pump:{title:tr('拆开泵'),en:'PUMP',duration:14,cuts:[.1,.3,.5,.7,.86],
    phases:[tr('一颗 200 克的钛泵'),tr('缝合环和流入套管'),tr('泵壳打开：定子线圈'),tr('悬浮的转子'),tr('上盖、蜗壳与人工血管'),tr('剖开一半')],
    text:tr('从下往上：心尖缝合环、带烧结钛表面的流入套管、装电机的泵壳、定子线圈、磁悬浮转子、带蜗壳的上盖和流出人工血管，侧面伸出经皮导线。点击部件看说明，或者剖开一半。')},
  flow:{title:tr('血怎么走'),en:'BLOOD PATH',duration:16,cuts:[.14,.32,.5,.68,.84],
    phases:[tr('剖开泵和心脏'),tr('血从左心室被吸进套管'),tr('穿过空心转子'),tr('叶片把血甩向外圈'),tr('蜗壳把速度变成压力'),tr('进入主动脉，流向全身')],
    text:tr('沿中线剖开：血从左心室心尖进入流入套管，向上穿过转子中间的孔，被四片叶片甩到外圈，沿蜗壳绕半圈从出口流出，经人工血管进入升主动脉。一小股血绕到转子背后再回来，把缝隙冲干净。')},
  maglev:{title:tr('磁悬浮'),en:'MAGLEV',duration:14,cuts:[.16,.34,.5,.68,.84],
    phases:[tr('转子悬在半空'),tr('四周 0.5 毫米的血流缝隙'),tr('病人一下颠簸'),tr('传感器发现偏移，线圈把它推回'),tr('几十毫秒内回到正中'),tr('不碰壳体，就没有磨损')],
    text:tr('没有轴、没有轴承：永磁体本身会把转子往壳壁上拉，位置传感器每时每刻测它偏了多少，悬浮线圈立刻反向推回。颠一下，转子只偏零点几毫米，几十毫秒内回中。偏移放大 2 倍显示，右下角是偏移曲线。')},
  pulse:{title:tr('人工脉动'),en:'ARTIFICIAL PULSE',duration:16,cuts:[.25,.29,.34,.5,.75],
    phases:[tr('连续流：脉搏很弱'),tr('每 2 秒：先降 2,000 转'),tr('再升到比设定高 2,000 转'),tr('回到设定转速'),tr('衰竭的心脏自己还在跳'),tr('下一次人工脉动')],
    text:tr('连续流泵让病人的脉搏几乎摸不到。HeartMate 3 每 2 秒故意改一次转速：先降 2,000 转 0.15 秒，再升到比设定高 2,000 转 0.2 秒，制造一个“人工脉动”，冲刷泵内低流速区，减少血栓。慢放 4 倍。')},
  system:{title:tr('外部设备'),en:'WEARABLE SYSTEM',duration:16,cuts:[.16,.36,.56,.76],
    phases:[tr('控制器挂在腰带上'),tr('两块电池一起供电'),tr('换电池：先拔一块'),tr('另一块独自供电'),tr('插回新电池')],
    text:tr('泵的电全部来自体外：两块 14 V 电池同时供电，控制器管转速和报警。换电池时一次只拔一块——另一块继续供电，控制器里还有备用电池。功率和续航都按本页的泵模型算。')},
  compare:{title:tr('三代对比'),en:'COMPARE',duration:12,cuts:[.3,.62],
    phases:[tr('同一比例：三颗泵'),tr('轴流、离心、全磁悬浮'),tr('越来越小，血栓越来越少')],
    text:tr('HeartMate II 是轴流泵，转子靠机械轴承支撑，每分钟上万转；HeartWare HVAD 是离心泵，靠液力加磁力悬浮，2021 年因神经系统并发症停售；HeartMate 3 是全磁悬浮离心泵。MOMENTUM 3 试验里，HeartMate 3 的泵血栓从 13.9% 降到 1.4%。')}
};
export const MODE_KEYS=Object.keys(MODES);
export const PULSE_WINDOW=4,PULSE_SLOW=PULSE_WINDOW/MODES.pulse.duration;

export function sample(mode,p){
  p=clamp(p);const m=MODES[mode],t=p*m.duration,phase=phaseAt(p,m.cuts),s={mode,p,t,phase};
  if(mode==='implant'){const sim=circulation();return {...s,rpm:RUN.rpm,skin:1-.82*smooth(.12,.24,p),organs:smooth(.1,.2,p)*(1-smooth(.28,.32,p)),graftGlow:smooth(.48,.52,p)*(1-smooth(.64,.68,p)),drive:smooth(.66,.7,p),labels:1,stats:sim.stats,op:operating(RUN.rpm,{map:sim.stats.MAP})};}
  if(mode==='pump')return {...s,explode:smooth(.08,.66,p)*(1-smooth(.82,.88,p)),labels:smooth(.7,.78,p)*(1-smooth(.84,.88,p)),cut:smooth(.86,.92,p),rpm:0};
  if(mode==='flow'){const sim=circulation();return {...s,cut:1,flow:smooth(.04,.14,p),heart:.32,secondary:smooth(.84,.88,p),focus:phase,rpm:RUN.rpm,stats:sim.stats,op:operating(RUN.rpm,{map:sim.stats.MAP})};}
  if(mode==='maglev'){const ml=maglev(),ms=lerp(0,60,smooth(.34,.84,p)),i=clamp(Math.round(ms/.1),0,ml.x.length-1);
    return {...s,cut:1,zoom:smooth(.12,.32,p),gapGlow:smooth(.16,.22,p),ms,x:ml.x[i],f:ml.f[i],peak:ml.peak,settle:ml.settle,jolt:ms>=5&&ms<15?1:0,rpm:RUN.rpm};}
  if(mode==='pulse'){const sim=circulation(),tau=p*PULSE_WINDOW,c=circAt(sim,tau);return {...s,tau,c,sim:sim.stats,rpm:c.rpm,beat:c.e,slow:PULSE_SLOW};}
  if(mode==='system'){const sim=circulation(),P=sim.stats.P,pull=smooth(.36,.42,p)*(1-smooth(.76,.84,p));
    return {...s,P,pull,connected:[true,pull<.5],share:pull<.5?[.5,.5]:[1,0],runtime:runtimeHours(P),rpm:RUN.rpm,skin:.9,stats:sim.stats};}
  return {...s,spin:1,cut:smooth(.3,.42,p),numbers:smooth(.62,.7,p)};
}

// Comparison line-up. Speeds and weights from review tables; shapes are simplified (示意).
export const DEVICES=Object.freeze([
  {id:'xve',name:'HeartMate XVE',kind:tr('第一代 · 搏动'),g:PUBLIC.xveG,rpm:'—',bearing:tr('推板 + 瓣膜'),status:tr('已退役'),basis:tr('REMATCH 时代的搏动泵；重量按综述表')},
  {id:'hm2',name:'HeartMate II',kind:tr('第二代 · 轴流'),g:PUBLIC.hm2G,rpm:`${PUBLIC.hm2Rpm[0].toLocaleString()}–${PUBLIC.hm2Rpm[1].toLocaleString()}`,bearing:tr('机械轴承'),status:tr('被 HeartMate 3 取代'),basis:tr('重量各资料 280–390 g 不等；转速按综述表')},
  {id:'hvad',name:'HeartWare HVAD',kind:tr('第三代 · 离心'),g:PUBLIC.hvadG,rpm:`${PUBLIC.hvadRpm[0].toLocaleString()}–${PUBLIC.hvadRpm[1].toLocaleString()}`,bearing:tr('液力 + 磁力悬浮'),status:tr('2021 年停售'),basis:tr('Medtronic 2021-06-03 停止销售；参数按综述表')},
  {id:'hm3',name:'HeartMate 3',kind:tr('第三代 · 离心'),g:PUBLIC.pumpG,rpm:`${PUBLIC.rpmMin.toLocaleString()}–${PUBLIC.rpmMax.toLocaleString()}`,bearing:tr('全磁悬浮'),status:tr('在售'),basis:tr('Abbott 参数表；MOMENTUM 3')}
]);
// Lab presets: H-Q lab [rpm, MAP, LV mean]; heart lab [rpm, Emax, Pla, pulse].
export const HQ_PRESETS=Object.freeze({typical:[5400,80,8],hyper:[5400,110,8],slow:[4000,80,8],fast:[7500,80,8],off:[3000,90,8]});
export const HEART_PRESETS=Object.freeze({run:[5400,.45,12,1],off:[3000,.45,12,1],nopulse:[5400,.45,12,0],dry:[7500,.45,5,1],recover:[5400,1.2,12,1]});

// Catmull-Rom through points, sampled densely; arc-length helpers for paths.
export function spline(pts,n=64){const P=pts,out=[];const at=i=>P[clamp(i,0,P.length-1)],seg=Math.ceil(n/(P.length-1));
  for(let s=0;s<P.length-1;s++)for(let k=0;k<seg;k++){const t=k/seg,p0=at(s-1),p1=at(s),p2=at(s+1),p3=at(s+2);
    out.push([0,1,2].map(j=>.5*((2*p1[j])+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t*t+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t*t*t)));}
  out.push([...P[P.length-1]]);return out;}
export function polyLen(P){let L=0;for(let i=1;i<P.length;i++)L+=len(sub(P[i],P[i-1]));return L;}
export function along(P,u){const L=polyLen(P)*clamp(u);let acc=0;for(let i=1;i<P.length;i++){const d=len(sub(P[i],P[i-1]));if(acc+d>=L||i===P.length-1){const k=d?clamp((L-acc)/d):0;return mix(P[i-1],P[i],k);}acc+=d;}return [...P[P.length-1]];}
