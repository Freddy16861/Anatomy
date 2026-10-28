import { tr } from './i18n.js';
// Pure model for the ECMO case: public figures for the Getinge Cardiohelp + HLS Module Advanced 7.0, the centrifugal
// pump and circuit (operating point and pressures), the membrane lung (O2 uptake, CO2 removal), the patient on VV and
// VA support (recirculation, mixing, the aortic watershed), the anatomy and cannula paths, the bedside layout, and
// every mode's sample(). No Three.js or DOM — the scene, readouts, labs and tests all call these.
export const TAU=Math.PI*2, DEG=Math.PI/180;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const len=a=>Math.hypot(a[0],a[1],a[2]);
export const norm=a=>scale(a,1/len(a));
export const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
export const frac=x=>x-Math.floor(x);
export const phaseAt=(p,cuts)=>{let i=0;while(i<cuts.length&&p>=cuts[i])i++;return i;};
// Deterministic hash → [0,1) so particle layouts are repeatable.
export const hash=i=>frac(Math.sin(i*127.1+311.7)*43758.5453);

// Public figures. Each one is traced in REFERENCES.md.
export const PUBLIC=Object.freeze({
  consoleW:255, consoleH:315, consoleHOpen:455, consoleD:427, consoleKg:12, consoleKgAlt:10, // mm, kg — Getinge spec (Soma: 10 kg)
  batteryMin:90, batteries:2, battV:10.8, battmAh:9210, powerVA:140, screenIn:5.7,          // Getinge; screen size per Soma Technology
  rpmMax:5000, flowMin:.5, flowMax:7, gasMax:14,                                             // HLS Set Advanced 7.0
  membrane:1.8, hx:.4, primeModule:273, primeSet:600, tubeM:2.3, tubeIn:3/8,                 // m², m², mL, mL, m, inch
  membrane5:1.3, flowMax5:5, coatingDays:30,                                                 // HLS 5.0; BIOLINE coating
  pressures:3, temps:2, bubble:2,                                                            // sensors with HLS Set Advanced
  fiberOD:380, fiberID:200, fiberWall:90,                                                    // µm — Membrana OXYPLUS 90/200 (PMP)
  drainFr:25, drainFrBig:29, returnFr:21, vaReturnFr:17, distalFr:8,                        // ELSO 2021 VV guideline (25F, 29F); return sizes 示意
  sweepStart:2, flowStart:2, flowCap:6, actLo:300, actHi:350,                                // L/min (ELSO); ACT s (Wikipedia, ELSO)
  alveolarM2:70, barrierUm:.6,                                                               // textbook lung physiology
  hill1971:75, esperanza:1975, cesar:[63,47], eolia:[35,46], elsoRespAdult:55                // h, year, %, %
});
export const frMM=fr=>fr/3; // French gauge → outer diameter (mm)

// ---------------- pump + circuit ----------------
// Centrifugal pump head ΔP = A·N² − B·Q² (mmHg, rpm, L/min); circuit losses: cannulas and tubing ∝ Q², oxygenator ∝ Q.
// Constants are 示意, chosen so 5,000 rpm gives ≈ 7 L/min through a 25 Fr / 21 Fr femoro-jugular circuit (the 7.0 rating).
export const PUMP=Object.freeze({A:3.7e-5,B:5,kTube:1,kOxy:4,cvp:8});
export const cannulaK=(fr,base)=>base*(25/fr)**4.5;   // resistance falls with the 4.5th power of size (示意 between laminar and turbulent)
export function operating(rpm,{drainFr=PUBLIC.drainFr,returnFr=PUBLIC.returnFr,va=false,map=70,clot=0}={}){
  const {A,B,kTube,kOxy,cvp}=PUMP,kd=cannulaK(drainFr,2.6),kr=cannulaK(returnFr+4,7)*(va?1.4:1),ko=kOxy/(1-clot*.85),back=va?map-cvp:0;
  const head=A*rpm*rpm,a=B+kd+kr+2*kTube,b=ko,c=back-head;let Q=c<0?(-b+Math.sqrt(b*b-4*a*c))/(2*a):0;
  const Pven=cvp-(kd+kTube)*Q*Q,Pint=Pven+head-B*Q*Q,Part=Pint-ko*Q;
  return {rpm,Q,Pven,Pint,Part,dP:Pint-Part,head,kd,kr,ko,suck:Pven<-100};
}
// Pump curve H(Q) and circuit curve for the lab chart.
export const pumpHead=(rpm,Q)=>PUMP.A*rpm*rpm-PUMP.B*Q*Q;

// ---------------- the membrane lung ----------------
// Severinghaus O2 dissociation and its inverse.
export const sat=P=>1/(23400/(P**3+150*P)+1);
export function po2(S){let lo=1,hi=700;for(let i=0;i<60;i++){const m=(lo+hi)/2;sat(m)<S?lo=m:hi=m;}return (lo+hi)/2;}
// Saturation after the fibres: 1 − S rises exponentially with membrane area/flow. K is calibrated so the AAMI "rated
// flow" (75 % in → 95 % out) of 1.8 m² equals the set's 7 L/min (示意 calibration). CO2 leaves into the sweep gas:
// the gas side saturates with flow, the blood side is limited by the CO2 content slope (5 mL/L per mmHg).
export const OXY=Object.freeze({K:7*Math.log(5)/1.8,KC:2.75,co2Slope:5,ambient:713});
export function oxygenator({Q=4.5,G=4.5,FDO2=1,Hb=12,Spre=.68,PvCO2=48,A=PUBLIC.membrane,clot=0}={}){
  const Aeff=A*(1-clot),g=1-Math.exp(-G/.3),q=Math.max(Q,.02),k=OXY.K*Aeff*FDO2*g/q,Spost=1-(1-Spre)*Math.exp(-k);
  const P0=po2(Spre),P1=po2(Math.min(Spost,.97))+Math.max(0,FDO2*OXY.ambient*.85*g-100)*smooth(.95,.995,Spost);
  const VO2=q*10*(1.34*Hb*(Spost-Spre)+.003*(P1-P0));
  const gas=G>0?G*1000*(PvCO2/OXY.ambient)*(1-Math.exp(-OXY.KC*Aeff/G)):0,blood=q*OXY.co2Slope*Math.max(0,PvCO2-20),VCO2=Math.min(gas,blood);
  return {Q,G,FDO2,Hb,Spre,Spost,PO2pre:P0,PO2:P1,VO2,VCO2,PvCO2,PCO2:PvCO2-VCO2/(q*OXY.co2Slope),Aeff,rated:ratedFlow(Aeff)};
}
export const ratedFlow=(A=PUBLIC.membrane)=>OXY.K*A/Math.log(5);
const O2CAP=(Hb)=>1.34*Hb*10; // mL O2 per L of blood per unit saturation

// ---------------- the patient on support ----------------
// VV: drained blood is a mix of venous return and recirculated oxygenator blood; what is not recirculated joins the
// right atrium, the native lung adds what it can (shunt fraction), the body takes VO2. Solved as a fixed point.
export function recirculation(Q,CO,d){const extra=Q>CO?(Q-CO)/Q:0;return clamp(extra+(1-extra)*.55*Math.exp(-d/7)*Math.min(1,Q/CO));}
export function vv({Q=4.5,CO=6,Hb=12,VO2=250,shunt=.9,d=7.5,G=4.5,FDO2=1,clot=0,PvCO2=48}={}){
  const R=recirculation(Q,CO,d),Qeff=Q*(1-R);let Sv=.6,Spost=.95,ox=null,Sa=.9,Sd=.6;
  for(let i=0;i<120;i++){Sd=R*Spost+(1-R)*Sv;ox=oxygenator({Q,G,FDO2,Hb,Spre:Sd,PvCO2,clot});Spost=ox.Spost;
    const Spa=(Qeff*Spost+(CO-Qeff)*Sv)/CO;Sa=shunt*Spa+(1-shunt)*.98;Sv=lerp(Sv,clamp(Sa-VO2/(CO*O2CAP(Hb)),.05,1),.5);}
  return {mode:'vv',Q,CO,R,Qeff,Sa,Sv,Sd,Spost,ox,DO2:CO*O2CAP(Hb)*Sa,support:Qeff/CO};
}
// VA: the pump returns into the left femoral artery and runs up the aorta against the heart's own output.
// Aortic branches in order from the valve; each takes its share of the total systemic flow (示意 shares).
export const BRANCHES=Object.freeze([
  {id:'cor',name:tr('冠状动脉'),u:.015,f:.04},{id:'bca',name:tr('头臂干 · 右手与右脑'),u:.1,f:.1},{id:'lcca',name:tr('左颈总动脉 · 左脑'),u:.14,f:.08},
  {id:'lsa',name:tr('左锁骨下动脉 · 左手'),u:.18,f:.06},{id:'desc',name:tr('降主动脉 · 腹部与双腿'),u:1,f:.72}]);
export function watershed(fLV){let c=0,prev=0;for(const b of BRANCHES){if(fLV<=c+b.f+1e-12){const k=clamp((fLV-c)/b.f);return {u:lerp(prev,b.u,k),at:b.id};}c+=b.f;prev=b.u;}return {u:1,at:'desc'};}
export function va({Q=4,COn=1,Hb=12,VO2=250,shunt=.6,G=4.5,FDO2=1,PvCO2=48}={}){
  const F=Q+COn,fLV=COn/F;let Sv=.6,Slv=.8,ox=null,branches=[];
  for(let i=0;i<120;i++){ox=oxygenator({Q,G,FDO2,Hb,Spre:Sv,PvCO2});Slv=shunt*Sv+(1-shunt)*.98;
    const Smean=(COn*Slv+Q*ox.Spost)/F;Sv=lerp(Sv,clamp(Smean-VO2/(F*O2CAP(Hb)),.05,1),.5);}
  let c=0;branches=BRANCHES.map(b=>{const fromLV=clamp((fLV-c)/b.f);c+=b.f;return {...b,fromLV,S:lerp(ox.Spost,Slv,fromLV)};});
  const by=Object.fromEntries(branches.map(b=>[b.id,b])),w=watershed(fLV),brain=(by.bca.S*by.bca.f+by.lcca.S*by.lcca.f)/(by.bca.f+by.lcca.f);
  const where=w.u<.02?tr('主动脉根部'):w.u<.1?tr('升主动脉'):w.u<.18?tr('主动脉弓'):tr('降主动脉');
  return {mode:'va',Q,COn,F,fLV,Slv,Sv,Spost:ox.Spost,ox,branches,right:by.bca.S,brain,lower:by.desc.S,cor:by.cor.S,u:w.u,at:w.at,where,harlequin:by.desc.S-by.bca.S>.1};
}

// ---------------- anatomy (patient-local mm: x toward the head, y anterior/up, z = patient's left; pubis at 0) ----------------
// Proportions of a 180 cm adult lying supine (示意); vessel order and sides follow standard anatomy: femoral vein medial
// to the artery, IVC on the right of the aorta, SVC and right internal jugular vein on the right.
export const BODY=Object.freeze({head:[880,8,0],headR:[105,92,80],feet:-840,back:-110});
export const VESSELS=Object.freeze({
  // right femoral vein → external/common iliac vein → IVC → right atrium junction (drainage path)
  rfv:{kind:'v',r:[6.5,11],pts:[[-330,32,-64],[-160,28,-58],[-80,25,-52],[10,18,-44],[110,8,-30],[220,10,-22],[340,14,-22],[425,18,-26]]},
  lfv:{kind:'v',r:[6.5,8],pts:[[-330,32,64],[-160,28,58],[-80,25,52],[10,18,44],[110,8,-26]]},
  // SVC → right brachiocephalic → right internal jugular vein (return path for VV)
  svc:{kind:'v',r:[10,7],pts:[[430,22,-28],[520,24,-28],[600,26,-32],[680,30,-42],[760,33,-46],[880,32,-42]]},
  aorta:{kind:'a',r:[13,10],pts:[[470,42,-4],[530,58,2],[585,56,8],[612,32,14],[588,-10,16],[480,-30,12],[300,-30,8],[150,-24,4],[95,-16,0]]},
  lil:{kind:'a',r:[6,4.5],pts:[[95,-16,0],[40,-4,32],[-40,14,50],[-90,24,60],[-160,30,64],[-330,34,70]]},
  ril:{kind:'a',r:[6,4.5],pts:[[95,-16,0],[40,-4,-32],[-40,14,-50],[-90,24,-60],[-160,30,-64],[-330,34,-70]]},
  bca:{kind:'a',r:[6,4],pts:[[560,58,3],[620,54,-18],[700,44,-34],[880,36,-32]]},
  rsa:{kind:'a',r:[4.5,3.5],pts:[[680,46,-30],[700,40,-80],[690,30,-170]]},
  lcca:{kind:'a',r:[4.5,4],pts:[[585,58,8],[650,50,22],[760,42,30],[880,36,30]]},
  lsa:{kind:'a',r:[4.5,3.5],pts:[[600,52,12],[660,44,50],[700,36,100],[690,30,170]]}
});
export const RA=Object.freeze({c:[462,26,-30],r:26}),HEART=Object.freeze({c:[470,38,6],r:[62,50,56]}),LUNGS=Object.freeze([{c:[540,18,-80],r:[160,62,62]},{c:[545,18,82],r:[150,60,58]}]);
// Catmull-Rom through points, sampled densely; arc-length parameter helpers for paths.
export function spline(pts,n=64){const P=pts,out=[];const at=(i)=>P[clamp(i,0,P.length-1)];
  for(let s=0;s<P.length-1;s++)for(let k=0;k<n/(P.length-1)||k===0;k++){const t=k/Math.ceil(n/(P.length-1));if(t>=1)break;const p0=at(s-1),p1=at(s),p2=at(s+1),p3=at(s+2);
    out.push([0,1,2].map(j=>.5*((2*p1[j])+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t*t+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t*t*t)));}
  out.push([...P[P.length-1]]);return out;}
export function polyLen(P){let L=0;for(let i=1;i<P.length;i++)L+=len(sub(P[i],P[i-1]));return L;}
export function along(P,u){const L=polyLen(P)*clamp(u);let acc=0;for(let i=1;i<P.length;i++){const d=len(sub(P[i],P[i-1]));if(acc+d>=L||i===P.length-1){const k=d?clamp((L-acc)/d):0;return mix(P[i-1],P[i],k);}acc+=d;}return [...P[P.length-1]];}
// The aortic path used for the watershed: root → arch → descending → left iliac → left femoral artery cannula tip.
export const AORTA_PATH=spline([...VESSELS.aorta.pts,...VESSELS.lil.pts.slice(1,4)],160);
export const aortaPoint=u=>along(AORTA_PATH,u);

// Cannulas: skin entry, vessel puncture, then the vessel centreline to the tip. Hub = 90 mm outside the skin.
function cannulaPath(skin,vessel,from,to){const v=VESSELS[vessel].pts,a=v.findIndex(p=>p.join()===from.join()),b=v.findIndex(p=>p.join()===to.join());
  const inner=a<=b?v.slice(a,b+1):v.slice(b,a+1).reverse();return [skin,...inner];}
function withTip(path,tip){return [...path.slice(0,-1),tip];}
export const CANNULAS=Object.freeze({
  drain:{fr:PUBLIC.drainFr,kind:'v',name:tr('引流管 25 Fr · 右股静脉'),path:cannulaPath([-150,84,-60],'rfv',[-80,25,-52],[425,18,-26])},
  ret:{fr:PUBLIC.returnFr,kind:'a',name:tr('回输管 21 Fr · 右颈内静脉'),path:withTip(cannulaPath([780,92,-52],'svc',[760,33,-46],[520,24,-28]),[505,24,-28])},
  vaRet:{fr:PUBLIC.vaReturnFr,kind:'a',name:tr('动脉回输管 17 Fr · 左股动脉'),path:withTip(cannulaPath([-150,86,64],'lil',[-90,24,60],[40,-4,32]),[20,0,36])},
  distal:{fr:PUBLIC.distalFr,kind:'a',name:tr('远端灌注管 8 Fr'),path:[[-215,84,70],[-185,33,65],[-250,33,68]]}
});
export const cannulaTip=k=>CANNULAS[k].path.at(-1);
export const hubOf=k=>{const P=CANNULAS[k].path,d=norm(sub(P[0],P[1]));return add(P[0],scale(d,90));};
export const insertedLen=k=>polyLen(CANNULAS[k].path);
// Distance between the drainage and return tips along the body axis (cm) — what drives VV recirculation.
export const tipGap=(drainX=cannulaTip('drain')[0])=>(cannulaTip('ret')[0]-drainX)/10;

// ---------------- bedside layout (world metres; bed along x, head toward +x, patient's right toward −z) ----------------
export const BED=Object.freeze({L:2.05,W:.9,top:.62,mattress:.16,x:0});
export const PATIENT=Object.freeze({pos:[-.05,BED.top-BODY.back*.001,0]}); // pubis; the back rests on the mattress
export const CART=Object.freeze({pos:[.25,0,-.8],tray:.9,rotY:-Math.PI/2});
// Console frame (mm): origin at the housing's bottom centre, x across (255), y up, z toward the display (427 deep).
export const CONSOLE=Object.freeze({W:255,H:300,D:427,feet:15,moduleC:[53,150,-213.5]});
// HLS module frame (mm, docked): x to the viewer's right when facing the module, y up, z out of the console face.
export const MODULE=Object.freeze({side:164,depth:[22,96],spine:[44,250,62],pumpR:46,pumpZ:[-34,22],impR:38,fiber:{z:[40,86],hx:[40,54]},
  ports:{venIn:{p:[-112,-6,64],d:[-1,0,0]},artOut:{p:[72,-98,66],d:[.55,-.83,0]},gasIn:{p:[0,146,42],d:[0,1,0]},gasOut:{p:[0,-152,52],d:[0,-1,0]},waterIn:{p:[-16,-150,36],d:[0,-1,0]},waterOut:{p:[16,-150,36],d:[0,-1,0]}}});
const rotY=(v,a)=>[v[0]*Math.cos(a)+v[2]*Math.sin(a),v[1],-v[0]*Math.sin(a)+v[2]*Math.cos(a)];
export const patientToWorld=mm=>add(PATIENT.pos,scale(mm,.001));
export const consoleToWorld=mm=>add([CART.pos[0],CART.tray,CART.pos[2]],rotY(scale(mm,.001),CART.rotY));
// The module sits rotated 180° about y on the console's module face.
export const moduleToConsole=mm=>add(CONSOLE.moduleC,rotY(mm,Math.PI));
export const moduleToWorld=mm=>consoleToWorld(moduleToConsole(mm));
export const portWorld=k=>{const P=MODULE.ports[k];return {p:moduleToWorld(P.p),d:norm(sub(moduleToWorld(add(P.p,P.d)),moduleToWorld(P.p)))};};
// 3/8" PVC lines (2 × 2.3 m in the set; drawn shorter, 示意). Control points in world metres.
export function tubing(config='vv'){
  const vin=portWorld('venIn'),aout=portWorld('artOut'),dh=patientToWorld(hubOf('drain'));
  const drain=[dh,add(dh,[.06,.05,-.06]),[.12,.69,-.36],[.16,.66,-.5],[.2,.5,-.6],[.32,.52,-.66],add(vin.p,add(scale(vin.d,.16),[0,-.06,0])),add(vin.p,scale(vin.d,.05)),vin.p];
  const rh=config==='va'?patientToWorld(hubOf('vaRet')):patientToWorld(hubOf('ret'));
  const ret=config==='va'?[aout.p,add(aout.p,scale(aout.d,.06)),[.62,.86,-.62],[.5,.72,-.5],[.3,.7,-.42],[.1,.68,-.3],[-.02,.68,0],[-.1,.72,.04],add(rh,[.06,.04,-.03]),rh]
    :[aout.p,add(aout.p,scale(aout.d,.06)),[.64,.84,-.62],[.74,.74,-.52],[.78,.7,-.38],[.8,.74,-.2],add(rh,[-.06,.06,-.04]),rh];
  return {drain,ret};
}
// Sweep gas from the blender on the cart pole; heater–cooler water lines to the bottom nozzles.
export const BLENDER=Object.freeze([CART.pos[0]+.06,1.3,CART.pos[2]-.2]),HEATER=Object.freeze([CART.pos[0]-.02,.32,CART.pos[2]-.08]);
export function gasLine(){const g=portWorld('gasIn');return [BLENDER,add(BLENDER,[.08,.12,.1]),add(g.p,[-.02,.12,-.02]),g.p];}
export function waterLines(){return ['waterIn','waterOut'].map((k,i)=>{const w=portWorld(k);return [add(HEATER,[.1,.12,.03*i]),add(HEATER,[.25,.3,.05+.03*i]),add(w.p,[0,-.12,0]),w.p];});}

// ---------------- parts index ----------------
export const SYSTEMS={
  housing:{n:'01',group:'console',title:tr('铝制主机与护杆'),tag:tr('外形 · 有依据'),en:'HOUSING + SAFETY BAR',text:tr('一个约 12 公斤的银色铝盒：长 427 mm、宽 255 mm、高 315 mm，四周套着深蓝色的防撞护杆，顶上一根提手。护杆在装模块的一端能向上翻开，整机高度变成 455 mm。它小到能放进救护车、直升机，跟着病人转院。'),basis:tr('尺寸、重量、护杆开合高度按 Getinge 规格表；外形按官方产品照。')},
  display:{n:'02',group:'console',title:tr('触摸屏与旋钮'),tag:tr('操作面 · 有依据'),en:'TOUCHSCREEN + KNOB',text:tr('一端是彩色触摸屏、四个按键和一个大旋钮：旋钮直接调转速，屏幕同时显示流量、三个压力、两个温度、静脉血氧饱和度和血红蛋白。下面是电源开关和传感器插口。'),basis:tr('按键与旋钮布局按官方产品照；屏幕 5.7 英寸按 Soma Technology 规格单；界面内容为示意。')},
  drive:{n:'03',group:'console',title:tr('驱动单元'),tag:tr('磁耦合 · 推测'),en:'DRIVE UNIT',text:tr('电机不碰血：它转动一圈磁铁，隔着塑料外壳带动模块里的叶轮，最高每分钟 5,000 转。模块一拔就走，电机留在主机里，血路始终是一次性的密闭腔体。'),basis:tr('0–5,000 rpm 按 Getinge；磁耦合为离心血泵的通用做法，电机与磁铁尺寸为推测。')},
  battery:{n:'04',group:'console',title:tr('两块锂电池与电源'),tag:tr('续航 · 有依据'),en:'BATTERIES + POWER',text:tr('两块 10.8 V 锂离子电池包，充满后至少能跑 90 分钟——足够从一家医院转到另一家。插上市电时功耗约 140 VA。'),basis:tr('电池规格、续航与功耗按 Getinge 规格表；电池在机内的位置为推测。')},
  board:{n:'05',group:'console',title:tr('主控与传感器接口'),tag:tr('监测 · 有依据'),en:'CONTROL + SENSOR BOARD',text:tr('模块那一端的面板上排着一排传感器插座：两个压力、两个温度、两个气泡探头、一个流量探头，还有一个读静脉血 Hb、Hct、SvO₂ 的光学探头。主板据此算出压差、报警，必要时自动降速。'),basis:tr('传感器数量按 Getinge 规格表；电路板形状与位置为推测。')},
  guard:{n:'06',group:'console',title:tr('推车、气体与水路'),tag:tr('床旁配套 · 示意'),en:'CART, GAS + WATER',text:tr('主机坐在推车上。立柱上的空氧混合器把“扫气”送进模块顶部；地上的变温水箱让温水流过模块里的换热纤维，给血加温。'),basis:tr('推车形态参考 Getinge Sprinter Cart；空氧混合器、水箱为示意造型。')},
  pump:{n:'07',group:'module',title:tr('离心泵'),tag:tr('有依据 · 内部示意'),en:'CENTRIFUGAL PUMP',text:tr('静脉血从中心进来，被高速旋转的叶轮甩向外圈，压力升高后送进纤维包。没有滚压管路，血细胞受的挤压小；转速越高，流量越大，最高 7 L/min。'),basis:tr('“集成离心泵”、0–5,000 rpm、0.5–7 L/min 按 Getinge；叶片数量与形状为示意。')},
  hx:{n:'08',group:'module',title:tr('换热纤维层'),tag:tr('有依据 · 排布示意'),en:'HEAT EXCHANGER',text:tr('第一段纤维里混着换热纤维：里面流的是温水，血从外面流过，被加热到设定温度。换热面积 0.4 m²。'),basis:tr('两段式结构与 0.4 m² 按 Getinge 使用说明与规格；层厚为示意。')},
  fibers:{n:'09',group:'module',title:tr('PMP 中空纤维'),tag:tr('有依据'),en:'PMP HOLLOW FIBRES',text:tr('真正的“肺”：成千上万根头发粗细的聚甲基戊烯中空纤维，交叉织成垫子叠在一起，总面积 1.8 m²。气体在纤维里面走，血在外面流过；纤维壁致密，气体能透过，血浆漏不出来。'),basis:tr('PMP、1.8 m²、交叉纤维垫按 Getinge；纤维 380/200 µm 按 Membrana OXYPLUS 数据表（同类纤维）。')},
  shell:{n:'10',group:'module',title:tr('外壳与红色骨架'),tag:tr('外形 · 有依据'),en:'HOUSING',text:tr('透明的方形外壳斜 45° 装在主机上，像一颗钻石；中间一根红色骨架贯穿上下，顶上是进气口，底下伸出出气口和两根水管接头。整个模块只装 273 mL 血。'),basis:tr('外形、颜色和斜装方式按官方产品照；273 mL 按 Getinge 规格表；尺寸按照片比例估算。')},
  ports:{n:'11',group:'module',title:tr('血液进出口与传感器'),tag:tr('有依据'),en:'PORTS + SENSORS',text:tr('静脉血从带测量池的入口进来，光学探头当场读出 SvO₂、Hb 和温度；出口装着压力和温度传感器，管路上再卡一个超声流量/气泡探头。'),basis:tr('流道顺序与传感器按 HLS Set Advanced 使用说明；接头位置按照片示意。')},
  gas:{n:'12',group:'module',title:tr('扫气通路'),tag:tr('原理 · 有依据'),en:'SWEEP GAS',text:tr('扫气从顶部进、底部出，最多 14 L/min。氧浓度（FDO₂）决定血能被充多少氧，扫气流量决定能带走多少二氧化碳——两件事分开调。'),basis:tr('最大 14 L/min 按 Getinge；“氧合看流量和 FDO₂、CO₂ 看扫气”按 ELSO 2021。')}
};
export const CONSOLE_KEYS=['housing','display','drive','battery','board','guard'],MODULE_KEYS=['pump','hx','fibers','shell','ports','gas'];

// ---------------- modes ----------------
export const MODES={
  bedside:{title:tr('床旁运行'),en:'BEDSIDE',duration:18,cuts:[.16,.32,.48,.64,.82],
    phases:[tr('ICU 床旁：一台机器接管心肺'),tr('暗红的血从大腿根抽出'),tr('泵每分钟 3,200 转'),tr('膜肺把血变红'),tr('鲜红的血回到颈部'),tr('屏幕上的数字')],
    text:tr('VV ECMO 运行中的样子：一根 25 Fr 的管子从右侧大腿根插进股静脉，尖端一直伸到心脏入口；血被抽到床边的 Cardiohelp，经过离心泵和膜肺，再从右颈内静脉送回。跟着一口血走一圈。')},
  console:{title:tr('拆开主机'),en:'CONSOLE',duration:12,cuts:[.1,.28,.55,.85],
    phases:[tr('一个银色的铝盒'),tr('护杆向上翻开'),tr('外壳拆开'),tr('驱动、电池和主板'),tr('全部部件')],
    text:tr('Cardiohelp 主机里没有一滴血：只有电机、电池、主板和传感器接口。所有接触血的部件都在可替换的 HLS 模块里。点击部件看说明，或者剖开一半看内部。')},
  module:{title:tr('拆开 HLS 模块'),en:'HLS MODULE',duration:14,cuts:[.12,.32,.48,.64,.8],
    phases:[tr('HLS Module Advanced 7.0'),tr('外壳与骨架分开'),tr('离心泵叶轮'),tr('两段纤维包'),tr('进出口与传感器'),tr('剖开：血在里面怎么走')],
    text:tr('一块比手掌大一点的“人工心肺”：后面是离心泵，前面是两段中空纤维包，红色骨架里走气、走水。剖开后能看到血从中心进、被甩向外圈、穿过纤维后从角上流出。')},
  fiber:{title:tr('一根纤维的交换'),en:'FIBRE',duration:16,cuts:[.15,.36,.58,.8],
    phases:[tr('放大 200 倍：纤维垫'),tr('血在纤维外面流'),tr('氧气进，二氧化碳出'),tr('红细胞由暗变红'),tr('先加温，再交换')],
    text:tr('把纤维包放大：每根纤维外径 380 µm、壁厚 90 µm，里面走扫气，外面流过血。氧气顺着分压差钻过纤维壁进入血浆、被红细胞抓住；二氧化碳反方向出来，被扫气带走。')},
  circuit:{title:tr('VV 与 VA'),en:'VV / VA',duration:20,cuts:[.14,.3,.48,.64,.82],
    phases:[tr('VV：从股静脉抽血'),tr('从颈静脉送回，经过自己的肺'),tr('两根管尖靠太近：再循环'),tr('VA：送进股动脉，替代心脏'),tr('逆行的血和心脏射出的血相遇'),tr('右手测到的是心脏的血')],
    text:tr('VV 只替代肺：氧合后的血回到静脉，仍靠病人自己的心脏泵出去。VA 同时替代心和肺：血直接打进动脉。VA 时如果心脏恢复、肺还很差，上半身拿到的是心脏射出的缺氧血——“南北综合征”。')},
  cannulation:{title:tr('上机'),en:'CANNULATION',duration:18,cuts:[.08,.2,.34,.48,.68,.86],
    phases:[tr('超声找到右股静脉'),tr('穿刺针，送入导丝'),tr('逐级扩张'),tr('插入 25 Fr 引流管'),tr('尖端到达下腔静脉–右房交界'),tr('松开管钳，流量慢慢升起'),tr('打开扫气：2 L/min')],
    text:tr('经皮 Seldinger 法：针 → 导丝 → 一根比一根粗的扩张器 → 套管顺着导丝滑进去。肝素化后接上预充好的管路，从 2 L/min 起步，一边看压力一边慢慢加。')},
  compare:{title:tr('同类对比'),en:'COMPARE',duration:10,cuts:[.3,.62],
    phases:[tr('人的肺 vs 膜肺'),tr('70 m² 对 1.8 m²'),tr('手术室的体外循环机 vs Cardiohelp')],
    text:tr('人肺的气血交换面积约 70 m²，屏障只有 0.6 µm；膜肺只有 1.8 m²，壁厚 90 µm——靠更高的氧分压和更快的血流补回来。和手术室里的体外循环机比，Cardiohelp 小到能装进救护车。')}
};
export const MODE_KEYS=Object.keys(MODES);
// The bedside run: typical adult VV settings (ELSO-style; 示意 patient).
export const RUN=Object.freeze({rpm:3200,G:4.5,FDO2:1,Hb:12,CO:6,VO2:250,shunt:.9});

export function sample(mode,p){
  p=clamp(p);const m=MODES[mode],t=p*m.duration,phase=phaseAt(p,m.cuts),s={mode,p,t,phase};
  if(mode==='bedside'){const op=operating(RUN.rpm),pt=vv({Q:op.Q,CO:RUN.CO,shunt:RUN.shunt,G:RUN.G,FDO2:RUN.FDO2,Hb:RUN.Hb,VO2:RUN.VO2});
    return {...s,rpm:RUN.rpm,op,pt,flow:1,skin:1,config:'vv',screen:smooth(.82,.88,p),highlight:phase};}
  if(mode==='console')return {...s,explode:smooth(.28,.85,p),guard:smooth(.1,.26,p),labels:smooth(.86,.96,p)};
  if(mode==='module'){const op=operating(RUN.rpm);return {...s,undock:smooth(.02,.12,p),explode:smooth(.12,.62,p)*(1-smooth(.82,.92,p)),cut:smooth(.82,.92,p),labels:smooth(.66,.76,p)*(1-smooth(.8,.84,p)),rpm:RUN.rpm,op,flow:smooth(.84,.95,p)};}
  if(mode==='fiber'){const ox=oxygenator({Q:operating(RUN.rpm).Q,G:RUN.G,Spre:.66});return {...s,zoom:smooth(0,.15,p),blood:smooth(.15,.3,p),gas:smooth(.36,.5,p),color:smooth(.58,.7,p),hx:smooth(.8,.9,p),ox};}
  if(mode==='circuit'){const isVA=p>=.48,k=smooth(.3,.42,p)*(1-smooth(.44,.48,p)),drainX=lerp(cannulaTip('drain')[0],485,k),Q=operating(RUN.rpm,{va:isVA}).Q;
    if(!isVA){const pt=vv({Q,CO:RUN.CO,shunt:RUN.shunt,d:tipGap(drainX)});return {...s,config:'vv',drainX,Q,pt,recirc:k,skin:.18,flow:1};}
    const COn=lerp(.4,3.6,smooth(.6,.92,p)),pt=va({Q:4,COn,shunt:.62});return {...s,config:'va',drainX:cannulaTip('drain')[0],Q:4,COn,pt,skin:.18,flow:1};}
  if(mode==='cannulation'){const ramp=smooth(.7,.84,p),rpm=RUN.rpm*ramp,op=operating(rpm),G=PUBLIC.sweepStart*smooth(.87,.95,p),Q=Math.min(op.Q,lerp(0,PUBLIC.flowStart+2.6,ramp));
    return {...s,probe:smooth(0,.06,p)*(1-smooth(.18,.22,p)),needle:smooth(.08,.14,p)*(1-smooth(.2,.24,p)),wire:smooth(.12,.2,p)*(1-smooth(.62,.68,p)),
      dilator:p<.2||p>=.48?0:1+Math.min(2,Math.floor((p-.2)/.093)),dil:smooth(.2,.24,p)*(1-smooth(.44,.48,p)),insert:smooth(.48,.66,p),clamp:1-smooth(.68,.71,p),rpm,Q,G,
      pt:Q>.05?vv({Q,CO:RUN.CO,shunt:RUN.shunt,G:Math.max(G,.001)}):null,skin:.22,flow:smooth(.7,.74,p)};}
  return {...s,rise:smooth(0,.25,p),area:smooth(.28,.55,p),devices:smooth(.6,.8,p)};
}

// Comparison line-up (some entries are 示意 sizes; see README).
export const DEVICES=Object.freeze([
  {id:'lung',name:tr('人的肺'),kind:tr('天然'),area:PUBLIC.alveolarM2,barrier:PUBLIC.barrierUm,prime:'—',kg:'≈ 1',basis:tr('教科书生理学：50–100 m²，屏障约 0.6 µm')},
  {id:'hls',name:tr('HLS 7.0 膜肺'),kind:tr('ECMO'),area:PUBLIC.membrane,barrier:PUBLIC.fiberWall,prime:`${PUBLIC.primeModule} mL`,kg:`${PUBLIC.consoleKg}`,basis:tr('Getinge 规格；纤维壁厚按同类 PMP 纤维')},
  {id:'cpb',name:tr('手术室体外循环机'),kind:tr('心脏手术'),area:2.5,barrier:50,prime:'1.5–2 L',kg:'> 200',basis:tr('示意：滚压泵 + 独立膜肺，数值为同类典型量级')}
]);
// Lab presets (gas lab: rpm, sweep, FDO2 %, Hb, drain Fr, clot %).
export const GAS_PRESETS=Object.freeze({start:[1800,2,100,12,25,0],full:[3200,4.5,100,12,25,0],eccor:[1500,8,100,12,25,0],clot:[3200,4.5,100,12,25,45],small:[4200,4.5,100,12,19,0]});
