import { tr } from './i18n.js';
// Pure model for the Raptor 3 case: public figures, the reconstructed geometry, an ideal-rocket
// nozzle model, the full-flow cycle stations, the start-up timeline and the comparisons.
// No Three.js or DOM here — the page, its readouts and the tests all call these functions.
export const TAU=Math.PI*2;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const G0=9.80665,PA0=101325;

// Public figures. Sources are numbered in REFERENCES.md.
export const PUBLIC=Object.freeze({
  // SpaceX, Starship V3 update (May 2026) [1]: flight rating
  thrustSL:250, thrustVac:275, massKg:1525, massR2:1630,
  // SpaceX on X, 4 Aug 2024 [2]: first Raptor 3 performance card
  thrust2024:280, thrustVac2024:306, isp2024:350, massWithVehicleSide:1720,
  r1:{thrust:185,vac:200,isp:350,mass:2080,withVehicle:3630},
  r2:{thrust:230,vac:258,isp:347,mass:1630,withVehicle:2875},
  // Wikipedia / Musk statements [3][4]
  ofRatio:3.6, throttleMin:.4, epsSL:34.34, heightM:3.1, diameterM:1.3,
  pcTestBar:350, pcR2Bar:300,
  // Fleet [1][5]
  booster:33, ship:6, shipSL:3, shipVac:3,
  firstFire:'2016-09-25', r3Reveal:'2024-08-02', r3Flight:'2026-05-22'
});

// ---------- ideal rocket model (frozen flow, constant gamma) ----------
// Gamma and c* are model choices: gamma ≈ 1.2 for methalox products; c* is calibrated so the
// sea-level engine reproduces 350 s vacuum Isp (SpaceX) at the chosen chamber pressure.
export const GAS=Object.freeze({gamma:1.2,pcBar:330});
const g=GAS.gamma;
export const areaRatio=M=>1/M*Math.pow(2/(g+1)*(1+(g-1)/2*M*M),(g+1)/(2*(g-1)));
export function exitMach(eps){let lo=1.0001,hi=25;for(let i=0;i<90;i++){const m=(lo+hi)/2;areaRatio(m)<eps?lo=m:hi=m;}return (lo+hi)/2;}
export const pressureRatio=eps=>{const M=exitMach(eps);return Math.pow(1+(g-1)/2*M*M,-g/(g-1));}; // pe / pc
const cMomentum=eps=>Math.sqrt(2*g*g/(g-1)*Math.pow(2/(g+1),(g+1)/(g-1))*(1-Math.pow(pressureRatio(eps),(g-1)/g)));
export const thrustCoeff=(eps,pc,pa)=>cMomentum(eps)+(pressureRatio(eps)-pa/pc)*eps;
// Throat sized so the sea-level engine gives the official 250 tf at sea level, 100 % throttle.
export const THROAT=(()=>{const pc=GAS.pcBar*1e5,At=PUBLIC.thrustSL*1000*G0/(pc*thrustCoeff(PUBLIC.epsSL,pc,PA0));return {At,D:Math.sqrt(At*4/Math.PI)};})();
export const CSTAR=PUBLIC.isp2024*G0/thrustCoeff(PUBLIC.epsSL,GAS.pcBar*1e5,0);
// The RVac exit diameter is not published; 2.2 m reproduces the official 275 tf vacuum rating in this model.
export const NOZZLES=Object.freeze({
  sl:{key:'sl',title:tr('海平面型'),en:'RAPTOR 3',eps:PUBLIC.epsSL,exitD:THROAT.D*Math.sqrt(PUBLIC.epsSL)},
  vac:{key:'vac',title:tr('真空型 RVac'),en:'RAPTOR 3 VACUUM',exitD:2.2,eps:(2.2/THROAT.D)**2}
});
// Schmucker's empirical separation criterion: the jet leaves the wall once pe falls below this × pa.
export const separationRatio=eps=>Math.pow(1.88*exitMach(eps)-1,-.64);
export function engineState(throttle=1,pa=PA0,nozzle='sl'){
  const n=NOZZLES[nozzle],th=clamp(throttle,0,1),pc=GAS.pcBar*1e5*th;
  if(pc<=0)return {throttle:0,pc:0,pe:0,pa,cf:0,thrust:0,tf:0,isp:0,mdot:0,lox:0,ch4:0,ratio:0,regime:'off',separated:false,sepRatio:separationRatio(n.eps)};
  const pe=pressureRatio(n.eps)*pc,cf=thrustCoeff(n.eps,pc,pa),thrust=cf*pc*THROAT.At,mdot=pc*THROAT.At/CSTAR,ratio=pa>0?pe/pa:Infinity;
  const sepRatio=separationRatio(n.eps),separated=pa>0&&ratio<sepRatio;
  const regime=separated?'separated':pa<=0?'vacuum':ratio<.9?'over':ratio>1.1?'under':'ideal';
  return {throttle:th,pc,pe,pa,cf,thrust,tf:thrust/G0/1000,isp:thrust/(mdot*G0),mdot,lox:mdot*PUBLIC.ofRatio/(1+PUBLIC.ofRatio),ch4:mdot/(1+PUBLIC.ofRatio),ratio,regime,separated,sepRatio};
}
// U.S. Standard Atmosphere 1976, pressure only (Pa), up to 86 km; zero beyond 100 km.
const LAYERS=[[0,288.15,-.0065,101325],[11000,216.65,0,22632.06],[20000,216.65,.001,5474.889],[32000,228.65,.0028,868.0187],[47000,270.65,0,110.9063],[51000,270.65,-.0028,66.93887],[71000,214.65,-.002,3.956420]];
export function atmosphere(hm){
  if(hm>=100000)return 0;const h=Math.min(hm,86000);let L=LAYERS[0];for(const l of LAYERS)if(h>=l[0])L=l;
  const [h0,T0,lapse,p0]=L,R=287.053;let p=lapse===0?p0*Math.exp(-G0*(h-h0)/(R*T0)):p0*Math.pow(T0/(T0+lapse*(h-h0)),G0/(R*lapse));
  if(hm>86000)p*=1-(hm-86000)/14000;return Math.max(0,p);
}

// ---------- reconstructed geometry (m). Axis is y, nozzle exit at y = 0, +x is the methane side ----------
// Heights and outer diameters measured on SpaceX's Raptor 1/2/3 photo (4 Aug 2024), scaled to the
// 3.1 m engine height; see REFERENCES "实物外观参考".
export const GEOM=(()=>{
  const rt=THROAT.D/2,re=NOZZLES.sl.exitD/2,yThroat=1.74,yInjector=2.08,rc=.18;
  return Object.freeze({H:PUBLIC.heightM,rt,re,rc,yThroat,yInjector,yChamberEnd:1.92,
    // nozzle wall thickness (regen channels + jacket) tapers from throat to exit
    wallThroat:.045,wallExit:.012,
    otp:{y0:2.36,y1:2.74,r:.205},gimbal:{y0:2.78,y1:3.1,r:.15},flange:{y:2.76,r:.24},
    disc:{y0:2.1,y1:2.25,r:.5},boltRing:{y:2.29,r:.47},
    ftp:{x:.47,z:.05,y0:2.27,y1:2.62,r:.13},fpb:{x:.5,z:.05,y0:1.62,y1:2.1,r:.13},
    oxPb:{y0:2.25,y1:2.36,r:.2},
    regenTorus:{y:1.63,R:.26,r:.052},lowerTorus:{y:1.34,R:.4,r:.034},upperTorus:{y:2.04,R:.26,r:.05},
    actuators:2,injectorElements:{rings:[.035,.07,.105,.14],counts:[6,12,18,24]}
  });
})();
// Inner hot-gas contour radius at height y (chamber, throat and bell).
export function innerRadius(y){
  const G=GEOM;
  if(y>=G.yChamberEnd)return G.rc;
  if(y>=G.yThroat){const t=(y-G.yThroat)/(G.yChamberEnd-G.yThroat);return G.rt+(G.rc-G.rt)*(1-Math.cos(Math.PI*t))/2;}
  const s=clamp((G.yThroat-y)/G.yThroat);return G.rt+(G.re-G.rt)*(1-Math.pow(1-s,1.7));
}
export function wallThickness(y){const G=GEOM;if(y>=G.yThroat)return G.wallThroat;return lerp(G.wallExit,G.wallThroat,clamp(y/G.yThroat)**1.4);}
export const outerRadius=y=>innerRadius(y)+wallThickness(y);
// Area ratio at any station of the bell.
export const localAreaRatio=y=>(innerRadius(y)/GEOM.rt)**2;

// ---------- full-flow staged combustion: stations around the cycle ----------
// Pressures and temperatures are the NASASpaceFlight forum estimate for Raptor 2 (JWL, HVM 2022) —
// enthusiast numbers, shown as such. Mass flows come from this page's own model.
export const CYCLE=Object.freeze([
  {key:'loxIn',stream:'lox',title:tr('液氧入口'),en:'LOX INLET',bar:4,k:90,note:tr('来自贮箱，经万向节中心进入')},
  {key:'otpOut',stream:'lox',title:tr('液氧泵出口'),en:'LOX PUMP',bar:696,k:null,note:tr('绝大部分液氧进富氧预燃室')},
  {key:'oxPb',stream:'ox',title:tr('富氧预燃室'),en:'OX-RICH PREBURNER',bar:611,k:760,note:tr('少量甲烷 + 大量液氧，烧得很“冷”')},
  {key:'oxGas',stream:'ox',title:tr('富氧燃气（过涡轮后）'),en:'OX-RICH GAS',bar:430,k:707,note:tr('驱动液氧泵涡轮后，直接冲进主喷注器')},
  {key:'ch4In',stream:'ch4',title:tr('甲烷入口'),en:'CH4 INLET',bar:4,k:112,note:tr('从侧上方进入甲烷泵')},
  {key:'ftpOut',stream:'ch4',title:tr('甲烷泵出口'),en:'CH4 PUMP',bar:886,k:null,note:tr('先绕到喉部，钻进夹层冷却燃烧室与喷管')},
  {key:'fuelPb',stream:'fuel',title:tr('富燃预燃室'),en:'FUEL-RICH PREBURNER',bar:611,k:860,note:tr('少量液氧 + 吸了热的甲烷')},
  {key:'fuelGas',stream:'fuel',title:tr('富燃燃气（过涡轮后）'),en:'FUEL-RICH GAS',bar:342,k:808,note:tr('驱动甲烷泵涡轮后，进主喷注器')},
  {key:'chamber',stream:'hot',title:tr('主燃烧室'),en:'MAIN CHAMBER',bar:300,k:3600,note:tr('两股热燃气相遇，全部是气相燃烧')}
]);
export const TURBOPUMP_R2=Object.freeze({loxMW:31,ch4MW:37}); // same forum estimate
// Share of each propellant through each preburner (model choice, typical of FFSC studies).
export const SPLIT=Object.freeze({loxToOx:.95,ch4ToFuel:.88});
export function cycleFlows(throttle=1){
  const e=engineState(throttle,PA0,'sl'),oxPbLox=e.lox*SPLIT.loxToOx,oxPbCh4=e.ch4*(1-SPLIT.ch4ToFuel),fpCh4=e.ch4*SPLIT.ch4ToFuel,fpLox=e.lox*(1-SPLIT.loxToOx);
  return {lox:e.lox,ch4:e.ch4,oxPb:{lox:oxPbLox,ch4:oxPbCh4,of:oxPbLox/oxPbCh4,total:oxPbLox+oxPbCh4},fuelPb:{lox:fpLox,ch4:fpCh4,of:fpLox/fpCh4,total:fpLox+fpCh4},main:e.mdot,
    pumpMW:{lox:TURBOPUMP_R2.loxMW*Math.pow(clamp(throttle),1.5),ch4:TURBOPUMP_R2.ch4MW*Math.pow(clamp(throttle),1.5)}};
}

// ---------- start-up and shutdown timeline (schematic timings) ----------
export const FIRE=Object.freeze({t0:-6,t1:9,
  events:[[-6,'purge',tr('氮气吹除')],[-4.5,'chill',tr('冷却预冷：推进剂流过泵')],[-2.2,'spin',tr('起旋：高压气体吹动两根涡轮轴')],[-1.2,'preburner',tr('预燃室火炬点火')],[-.6,'main',tr('主燃烧室着火，两股燃气相遇')],[0,'ramp',tr('推力爬升')],[1.4,'full',tr('100% 满推力')],[3.6,'throttle',tr('节流到 40%，摆动万向节')],[6,'back',tr('回到满推力')],[7.4,'cutoff',tr('关机，氮气吹除')]]
});
export function fireState(t){
  const E=FIRE.events;let i=0;for(let k=0;k<E.length;k++)if(t>=E[k][0])i=k;
  let th=0;
  if(t>=-.6&&t<1.4)th=lerp(.08,1,smooth(-.6,1.4,t))*smooth(-.6,-.35,t);
  if(t>=1.4&&t<3.6)th=1;
  if(t>=3.6&&t<6)th=lerp(1,PUBLIC.throttleMin,smooth(3.6,4.4,t));
  if(t>=6&&t<7.4)th=lerp(PUBLIC.throttleMin,1,smooth(6,6.8,t));
  if(t>=7.4)th=1-smooth(7.4,7.9,t);
  const spin=t<-2.2?0:t<-1.2?.18*smooth(-2.2,-1.4,t):t<7.4?Math.max(.18,Math.sqrt(th)):Math.sqrt(th),igniter=t>=-1.2&&t<-.2?1:0,preburner=t>=-1.2&&t<7.9?Math.max(.12,th):0;
  const purge=t<-4.5?smooth(-6,-5.6,t):t>=7.4?smooth(7.4,7.8,t)*(1-smooth(8.4,9,t)):0,chill=t>=-4.5&&t<-.6?1:t>=-.6?1-smooth(-.6,1,t):0;
  const gimbal=t>=3.9&&t<5.9?Math.sin((t-3.9)/2*TAU)*smooth(3.9,4.2,t)*(1-smooth(5.6,5.9,t)):0;
  const e=engineState(th,PA0,'sl');
  return {t,phase:i,event:E[i][1],label:E[i][2],throttle:th,spin,igniter,preburner,purge,chill,gimbal,engine:e};
}

// ---------- modes ----------
export const MODES={
  exterior:{title:tr('外观'),en:'EXTERIOR',duration:10,phases:[tr('静置'),tr('万向节摆动'),tr('回中')],text:tr('SpaceX 官方把 Raptor 1、2、3 并排摆在一起：前两代挂满管线和线缆，第三代几乎只剩一具光溜溜的黑色躯干。转一圈看看——管路、传感器和冷却通道被“吞”进了 3D 打印的壳体里，所以不再需要外罩。')},
  explode:{title:tr('拆解'),en:'EXPLODE',duration:9,phases:[tr('整机'),tr('动力头与涡轮泵分离'),tr('燃烧室与喷管分离'),tr('八个系统')],text:tr('从上到下拆开：万向节与液氧入口、液氧涡轮泵、两个预燃室、甲烷涡轮泵、主喷注器与热气歧管、燃烧室、再生冷却喷管和控制部件。剖开后能看到泵的叶轮、涡轮叶片和喷注器面板。')},
  cycle:{title:tr('全流量循环'),en:'FULL-FLOW CYCLE',duration:14,phases:[tr('液氧与甲烷进泵'),tr('甲烷钻进夹层冷却喷管'),tr('两个预燃室各烧一股'),tr('两股热燃气推动涡轮'),tr('在主燃烧室相遇'),tr('从喷管喷出')],text:tr('Raptor 的循环叫“全流量分级燃烧”：两种推进剂全部先在预燃室里烧一遍，变成热燃气推动涡轮，再一起进主燃烧室。蓝色是液氧，琥珀色是甲烷，红色是富氧燃气，黄色是富燃燃气。')},
  fire:{title:tr('点火'),en:'IGNITION',duration:15,phases:FIRE.events.map(e=>e[2]),text:tr('在得州 McGregor 的试车台上走一遍点火：吹除、预冷、起旋、预燃室点火、主燃烧室着火、推力爬升，再节流到 40%、摆动万向节、关机。推力和室压来自本页的喷管模型；时间节点是示意。')},
  nozzle:{title:tr('喷管实验'),en:'NOZZLE LAB',duration:12,phases:[tr('海平面'),tr('对流层'),tr('平流层'),tr('高空'),tr('真空')],text:tr('同一个燃烧室，配两种喷管。拖动进度从地面爬到 100 km，看外界气压怎样改变推力、比冲和尾焰形状；换成真空型大喷管在海平面点火，看看会发生什么。数值来自本页的理想喷管模型。')},
  compare:{title:tr('三代对比'),en:'GENERATIONS',duration:12,phases:['Raptor 1 → 2 → 3',tr('同一张照片，同一个比例'),tr('33 台：超重型助推器'),tr('6 台：星舰上面级')],text:tr('三代并排：推力从 185 吨力涨到 250 吨力，发动机本身轻了 555 kg，加上箭体一侧的管路和隔热罩则轻了 1.9 吨。再看 33 台怎样排在超重型助推器底部，6 台怎样装在星舰上。')}
};
export const DEFAULT_PARAMS=Object.freeze({throttle:1,nozzle:'sl'});
export const ALT_MAX=100000;
export const altitudeAt=p=>ALT_MAX*Math.pow(clamp(p),1.6);
export function nozzleState(p,params=DEFAULT_PARAMS){const alt=altitudeAt(p),pa=atmosphere(alt),e=engineState(params.throttle,pa,params.nozzle);return {alt,pa,...e,phase:alt<2000?0:alt<12000?1:alt<45000?2:alt<85000?3:4};}
export function phaseOf(mode,p){const n=MODES[mode].phases.length;return Math.min(n-1,Math.floor(clamp(p)*n));}
export function sample(mode,p,params=DEFAULT_PARAMS){
  p=clamp(p);
  const base={phase:0,explode:0,labels:0,gimbal:[0,0],throttle:0,spin:0,flow:0,cut:false};
  if(mode==='exterior'){const k=smooth(.12,.25,p)*(1-smooth(.78,.92,p)),a=(p-.12)/.8*TAU*2;return {...base,phase:p<.12?0:p<.85?1:2,gimbal:[Math.sin(a)*.26*k,Math.cos(a)*.26*k]};}
  if(mode==='explode'){const e=smooth(.04,.6,p),lower=smooth(.3,.75,p),labels=smooth(.8,.96,p);return {...base,phase:p<.04?0:p<.4?1:p<.8?2:3,explode:e,lower,labels};}
  if(mode==='cycle'){const n=MODES.cycle.phases.length,reveal=MODES.cycle.phases.map((_,i)=>smooth(i/n,(i+.7)/n,p));return {...base,phase:phaseOf(mode,p),reveal,flow:1,spin:.6,throttle:1,cut:true,flows:cycleFlows(1)};}
  if(mode==='fire'){const f=fireState(lerp(FIRE.t0,FIRE.t1,p));return {...base,phase:f.phase,fire:f,throttle:f.throttle,spin:f.spin,gimbal:[f.gimbal*.26,0]};}
  if(mode==='nozzle'){const n=nozzleState(p,params);return {...base,phase:n.phase,nozzle:n,throttle:params.throttle,spin:Math.sqrt(params.throttle)};}
  const show=[smooth(0,.08,p),smooth(.25,.33,p),smooth(.5,.6,p),smooth(.75,.85,p)];
  return {...base,phase:p<.25?0:p<.5?1:p<.75?2:3,show};
}

// ---------- systems ----------
export const SYSTEMS={
  gimbal:{n:'01',title:tr('万向节与液氧入口'),en:'GIMBAL / LOX INLET',tag:tr('外形有依据 · 内部为推测'),text:tr('发动机最上面这截银色圆柱，既是挂在箭体上的承力点，也是液氧的入口。整台发动机绕它摆动来控制方向；推力从这里传给箭体。'),basis:tr('位置和外形按 SpaceX 官方照片。液氧经万向节轴心进入是 Raptor 的公开布局；轴承与密封结构为示意。摆动角度没有官方数值，本页按 ±15° 示意。')},
  otp:{n:'02',title:tr('液氧涡轮泵'),en:'LOX TURBOPUMP',tag:tr('布局有依据 · 内部为示意'),text:tr('正对轴线、在万向节下方。一根轴上一头是泵，一头是涡轮：富氧燃气吹动涡轮，带着泵把液氧从 4 bar 压到约 700 bar。'),basis:tr('“液氧泵、涡轮和富氧预燃室组成顶部总成”出自对公开示意图的分析（Construction Physics）。压力、功率为 NASASpaceFlight 论坛对 Raptor 2 的估算。叶轮级数、叶片数为示意。')},
  ftp:{n:'03',title:tr('甲烷涡轮泵'),en:'METHANE TURBOPUMP',tag:tr('布局有依据 · 内部为示意'),text:tr('挂在侧面，顶上那个戴蓝色堵盖的口就是甲烷入口。泵出口那根粗大的黑色弯管绕到喉部，把甲烷送进燃烧室和喷管的冷却夹层。'),basis:tr('侧置甲烷泵和弯管外形按官方照片。“弯管通往喉部冷却歧管”为根据外形与再生冷却原理的推测。')},
  preburner:{n:'04',title:tr('两个预燃室'),en:'PREBURNERS',tag:tr('原理有依据 · 外形为推测'),text:tr('富氧预燃室在液氧泵下方，富燃预燃室在甲烷泵下方的那根鼓起的立柱里。每个只烧一点点另一种推进剂，把全部液氧或全部甲烷变成几百度的热燃气。'),basis:tr('全流量分级燃烧、两个预燃室和火炬点火器出自 Wikipedia。富燃预燃室对应侧面立柱、靠下方弯头吃进冷却后的甲烷，为推测。')},
  injector:{n:'05',title:tr('主喷注器与热气歧管'),en:'MAIN INJECTOR',tag:tr('外形有依据 · 内部为示意'),text:tr('中间那圈又宽又扁的黑盘，是两股热燃气的汇合处。下面的喷注器面板上排着一圈圈同轴喷嘴，富氧燃气和富燃燃气在这里一对一对地混合。'),basis:tr('黑盘、螺栓圈与下方环形歧管按官方照片量取。Raptor 2 起采用同轴旋流喷注器（Wikipedia）。喷嘴数量与排布为示意。')},
  chamber:{n:'06',title:tr('燃烧室与喉部'),en:'COMBUSTION CHAMBER',tag:tr('尺寸由模型推算'),text:tr('喷注器下面那段最细的“腰”就是喉部。燃气在这里被挤到音速，然后在喷管里继续加速。内壁是铜合金，背后铣出冷却通道，甲烷在里面流过把热带走。'),basis:tr('喉部直径约 23 cm 由本页喷管模型推算：250 吨力、室压 330 bar（示意值）、面积比 34.34（Wikipedia）。外形与照片里的细腰位置一致。')},
  nozzle:{n:'07',title:tr('再生冷却喷管'),en:'REGEN NOZZLE',tag:tr('外形有依据 · 冷却走向为推测'),text:tr('黑色的钟形喷管，出口直径约 1.36 m。整段都是双层壁，甲烷从夹层里流过冷却。Raptor 3 把外露的管路都收进了结构里，所以发动机外面不再需要隔热罩。'),basis:tr('钟形轮廓按官方照片以出口直径为比例尺量取；面积比 34.34 出自 Wikipedia。“取消隔热罩、利用再生冷却”出自 SpaceX 与 Musk 的公开说明。')},
  control:{n:'08',title:tr('阀门、点火器与摆动作动器'),en:'VALVES / TVC',tag:tr('外形有依据 · 位置为近似'),text:tr('甲烷泵旁边那几块亮银色的方块是阀门和控制器，银色小管是点火器和吹除管路。两根黑色作动器把发动机推着绕万向节摆动——它们属于箭体一侧。'),basis:tr('银色阀块、U 形小管和两根作动器按官方与试车台照片。作动器为电动（Raptor 2 起），属于“箭体侧”部件，计入 1,720 kg 那一项。具体阀门功能为示意。')}
};
export const EXPLODE=Object.freeze({gimbal:[0,1.55,0],otp:[0,1.0,0],ftp:[1.25,.6,-.1],preburner:[-.85,.25,.65],injector:[0,.38,0],chamber:[0,-.3,0],nozzle:[0,-1.05,0],control:[.45,.15,1.25]});

// ---------- comparisons ----------
export const GENERATIONS=Object.freeze([
  {key:'r1',title:'Raptor 1',year:'2019',...PUBLIC.r1,nozzleColor:0x6e6a48},
  {key:'r2',title:'Raptor 2',year:'2021',...PUBLIC.r2,nozzleColor:0x7c8578},
  {key:'r3',title:'Raptor 3',year:'2024',thrust:PUBLIC.thrustSL,vac:PUBLIC.thrustVac,isp:PUBLIC.isp2024,mass:PUBLIC.massKg,withVehicle:PUBLIC.massWithVehicleSide,nozzleColor:0x1c1d1f}
]);
export const twr=gen=>gen.thrust*1000/gen.mass;
// Chamber pressure of other engines (bar), from each engine's Wikipedia article [6].
export const PRESSURES=Object.freeze([
  {key:'r3',title:tr('Raptor 3（试车纪录）'),bar:350,note:tr('Musk，2023 年 5 月'),hero:true},
  {key:'r2',title:tr('Raptor 2（估算）'),bar:300,note:tr('NSF 论坛估算')},
  {key:'rd180',title:'RD-180',bar:267,note:tr('富氧分级燃烧 · 煤油')},
  {key:'rs25',title:'RS-25',bar:206,note:tr('富燃分级燃烧 · 液氢')},
  {key:'be4',title:'BE-4',bar:134,note:tr('富氧分级燃烧 · 甲烷')},
  {key:'merlin',title:'Merlin 1D',bar:97,note:tr('燃气发生器 · 煤油')},
  {key:'f1',title:'F-1',bar:70,note:tr('燃气发生器 · 煤油')}
]);
// Super Heavy layout: 3 centre + 10 inner ring (gimballed) + 20 outer ring (fixed). Radii are schematic:
// the outer ring sits at the smallest radius where 20 exits of this nozzle do not overlap, which puts
// the bells beyond the 9 m skirt; only the gimbal heads reach inside it.
export const BOOSTER=Object.freeze({D:9,skirtBottom:2.8,rings:[{n:3,r:.95,gimbal:true},{n:10,r:2.55,gimbal:true},{n:20,r:4.34,gimbal:false}]});
export const SHIP_SKIRT_BOTTOM=-1.6;
export const SHIP=Object.freeze({D:9,sl:{n:3,r:1.1},vac:{n:3,r:3.2}});
export const clusterThrust=()=>PUBLIC.booster*PUBLIC.thrustSL;
