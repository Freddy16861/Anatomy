import { tr } from './i18n.js';
// Pure model for the Tesla Megapack 2 XL case: public figures, derived layout, the
// charge/discharge thermal model, a grid day, the thermal-runaway safety timeline and
// the size comparison. No Three.js or DOM here — the page, readouts and tests all call these.
export const TAU=Math.PI*2;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;

// Public figures. Sources are numbered in REFERENCES.md.
export const PUBLIC=Object.freeze({
  // Megapack 2 XL datasheet rev 1.5.1 (Feb 2023) [1]
  width:8.8, depth:1.65, height:2.785, massKg:38100,
  p2h:1927, e2h:3854, p4h:979, e4h:3916,      // kW AC, kWh at 25 °C
  rte2h:.92, rte4h:.937,                      // incl. power conversion and thermal losses
  acV:480, ambientMin:-30, ambientMax:50, warrantyYears:15,
  // Fire protection engineering report (Fisher Engineering, Jan 2023) [2] and EOP (Code Red, Dec 2025) [3]
  modules:24, traysPerModule:3, cellsPerTray:112, moduleV:1036.9, cellAh:157.2, cellV:3.22,
  cellMm:[50.75,166.0,169.3], cellKg:2.991, cellModel:'CATL CB5T0',
  coolantL:400, refrigerantKg:3.0, sparkers:12, ventsXL:26, ventOpenKPa:12, enclosureKPa:30,
  ventTempC:174, heatRateCPerMin:4.65, seventhCellMin:45, seventhCellC:239, forcedCells:6,
  sideGapM:.15, backGapM:.15, frontGapM:2.44,  // fire test spacing (6 in, 6 in, 8 ft)
  // Tesla pre-PO site guide [4]
  backToBackM:.46, driveAisleM:1.96,
  // Earlier and later generations [5][6][7]
  mp1:{w:7.168,d:1.659,h:2.522,kg:25400,kwh:3000,kw:1500},
  mp2:{w:7.25,d:1.637,h:2.506,kg:30500,kwh:3100.8,modules:19},
  mp3:{w:8.1,d:1.6,h:2.8,kg:39000,kwh:5000,kw:2500},
  megablockKwh:20000, megablockPerAcreMWh:248,
  // Grid references [8]
  mossLandingUnits:256, mossLandingMWh:730, homeKwhPerDay:28.8
});

// Derived numbers (calculations from the public figures above, not published specs).
export const cellsPerModule=PUBLIC.traysPerModule*PUBLIC.cellsPerTray;           // 336, all in series
export const cellCount=PUBLIC.modules*cellsPerModule;                             // 8,064
export const moduleKwh=PUBLIC.moduleV*PUBLIC.cellAh/1000;                         // ≈ 163 kWh
export const unitKwh=moduleKwh*PUBLIC.modules;                                    // ≈ 3,912 kWh
export const cellWh=PUBLIC.cellV*PUBLIC.cellAh;
export const cellMassKg=cellCount*PUBLIC.cellKg;
export const cellMassShare=cellMassKg/PUBLIC.massKg;
export const footprint=PUBLIC.width*PUBLIC.depth;
export const kwhPerM2=(kwh=PUBLIC.e4h,w=PUBLIC.width,d=PUBLIC.depth)=>kwh/(w*d);
export const homesForADay=(kwh=PUBLIC.e4h)=>kwh/PUBLIC.homeKwhPerDay;

// ---------- geometry layout (m). x along the length, y up, +z is the door side ----------
// Door columns measured from Tesla's MP2XL front-view renders (see REFERENCES "实物外观参考").
export const LAYOUT=(()=>{
  const W=PUBLIC.width,D=PUBLIC.depth,H=PUBLIC.height,plinth=.1,roofH=.415,frame=.04,thermalW=.5,cibW=.9;
  const bayW=(W-2*frame-thermalW-cibW)/8,bodyTop=H-roofH;
  const cols=[];let x=-W/2+frame;
  for(let i=0;i<10;i++){const kind=i<4||i>5?'bay':i===4?'thermal':'cib',w=kind==='bay'?bayW:kind==='thermal'?thermalW:cibW;cols.push({i,kind,x0:x,x1:x+w,cx:x+w/2,w});x+=w;}
  const inner=bodyTop-plinth-.08,modH=.64,gap=(inner-3*modH)/4;
  const modY=[0,1,2].map(r=>plinth+.04+gap*(r+1)+modH*(r+.5));
  return Object.freeze({W,D,H,plinth,roofH,bodyTop,frame,bayW,cols,modH,modY,modW:.8,modD:1.38,modZ:-.04,trayH:.2,manifoldZ:-D/2+.068,manifoldR:.02,invDepth:.08,
    cellsX:14,cellsZ:8,fans:8});
})();
// Module slots in order: bays left→right, rows bottom→top.
export const MODULES=(()=>{const out=[];let n=0;for(const c of LAYOUT.cols)if(c.kind==='bay')for(let r=0;r<3;r++)out.push({n:n++,bay:c.i,row:r,x:c.cx,y:LAYOUT.modY[r]});return out;})();
export const HERO_MODULE=4; // bay 1, middle row: the module pulled apart in the exploded view
export function cellPos(tray,ix,iz){
  // cell centre in module-local coordinates (module centre at the origin)
  const [t,w,h]=PUBLIC.cellMm.map(v=>v/1000),pitchX=t+.002,pitchZ=w+.001;
  return {x:(ix-(LAYOUT.cellsX-1)/2)*pitchX,y:-LAYOUT.modH/2+.03+tray*LAYOUT.trayH+h/2,z:(iz-(LAYOUT.cellsZ-1)/2)*pitchZ};
}

// ---------- charge / discharge model for one Megapack ----------
export const CONFIGS={
  '2h':{key:'2h',title:tr('2 小时型'),kw:PUBLIC.p2h,kwh:PUBLIC.e2h,rte:PUBLIC.rte2h},
  '4h':{key:'4h',title:tr('4 小时型'),kw:PUBLIC.p4h,kwh:PUBLIC.e4h,rte:PUBLIC.rte4h}
};
export const DEFAULT_PARAMS=Object.freeze({config:'4h',ambient:25});
// Thermal constants — schematic values chosen to give plausible duty cycles; not Tesla data.
export const THERMAL=Object.freeze({setpoint:35,uaFull:6,uaIdle:.6,fanKw:6,cop:3,heaterKw:12,heaterBelow:5,auxBaseKw:1.2,cellsCp:1000});
export const oneWay=rte=>Math.sqrt(rte);
export const heatKw=(acKw,rte)=>Math.abs(acKw)*(1-oneWay(rte));
// Steady-state thermal response for a given heat load and ambient temperature.
export function thermalState(qKw,ambient){
  const T=THERMAL,dT=T.setpoint-ambient;
  let fan=0,compressorKw=0,heaterKw=0,mode='idle';
  if(ambient<T.heaterBelow&&qKw<T.uaIdle*(T.setpoint-ambient)){heaterKw=clamp((T.uaIdle*dT-qKw)/1,0,T.heaterKw);mode='heat';fan=0;}
  else if(dT>0&&qKw<=T.uaFull*dT){fan=clamp(qKw/(T.uaFull*dT),.08,1);mode='fans';}
  else{const free=dT>0?T.uaFull*dT:0,cop=clamp(T.cop-.05*(ambient-T.setpoint+10),1.6,T.cop);fan=1;compressorKw=(qKw-free)/cop;mode='chiller';}
  if(qKw<.01&&mode==='fans'){fan=.08;}
  const auxKw=T.auxBaseKw+T.fanKw*fan**3+compressorKw+heaterKw;
  return {fan,compressorKw,heaterKw,auxKw,mode};
}
// One full cycle: charge from empty, rest, discharge to empty. Returns real hours per phase.
export function workPlan(params=DEFAULT_PARAMS){
  const c=CONFIGS[params.config],eta=oneWay(c.rte),charge=c.kwh/(c.kw*eta),discharge=c.kwh*eta/c.kw,rest=.5;
  return {c,eta,charge,rest,discharge,total:charge+rest+discharge,bounds:[0,.44,.56,1]};
}
// p ∈ [0,1] maps to the three phases with fixed screen-time shares.
export function workState(p,params=DEFAULT_PARAMS){
  const P=workPlan(params),[,b1,b2]=P.bounds,c=P.c;
  let phase,u,acKw,soc,hours;
  if(p<b1){phase=0;u=p/b1;acKw=-c.kw;soc=u;hours=u*P.charge;}
  else if(p<b2){phase=1;u=(p-b1)/(b2-b1);acKw=0;soc=1;hours=P.charge+u*P.rest;}
  else{phase=2;u=(p-b2)/(1-b2);acKw=c.kw;soc=1-u;hours=P.charge+P.rest+u*P.discharge;}
  if(p>=1){phase=3;soc=0;acKw=0;hours=P.total;}
  const dcKw=acKw<0?acKw*P.eta:acKw/P.eta,amps=Math.abs(dcKw)*1000/PUBLIC.modules/PUBLIC.moduleV,cRate=amps/PUBLIC.cellAh;
  const q=heatKw(acKw,c.rte),th=thermalState(q,params.ambient);
  const stored=soc*c.kwh,delivered=phase>=2?(phase===3?1:(p-b2)/(1-b2))*c.kwh*P.eta:0;
  return {phase,soc,acKw,dcKw,moduleKw:dcKw/PUBLIC.modules,amps,cRate,heatKw:q,hours,stored,delivered,...th,plan:P};
}
// Effective round-trip efficiency once the thermal system's own draw at this ambient is counted.
export function cycleEfficiency(params=DEFAULT_PARAMS){
  const P=workPlan(params),c=P.c,base=thermalState(heatKw(c.kw,c.rte),25); // datasheet RTE is quoted at 25 °C
  const at=thermalState(heatKw(c.kw,c.rte),params.ambient),extra=(at.auxKw-base.auxKw)*(P.charge+P.discharge);
  return clamp(c.rte-extra/c.kwh,0,1);
}

// ---------- a grid day for a 100 MW / 400 MWh site ----------
export const SITE=(()=>{
  const perTransformer=4,groups=26,units=perTransformer*groups,c=CONFIGS['4h'];
  return Object.freeze({units,groups,perTransformer,mw:units*c.kw/1000,mwh:units*c.kwh/1000,rows:4,groupsPerRow:groups/2});
})();
export const DAY=(()=>{
  const eta=oneWay(PUBLIC.rte4h),chargeStart=9,chargeEnd=14,dischargeStart=17,dischargeH=4*eta;
  return Object.freeze({eta,chargeStart,chargeEnd,dischargeStart,dischargeEnd:dischargeStart+dischargeH,chargeMw:SITE.mwh/((chargeEnd-chargeStart)*eta)});
})();
// Schematic California-style load and solar curves (GW scale is arbitrary, shape only).
export const solarAt=h=>h<6.5||h>19.5?0:Math.max(0,Math.sin(Math.PI*(h-6.5)/13))**1.6;
const bump=(h,c,w)=>Math.exp(-(((h-c)/w)**2));
export const demandAt=h=>.62-.1*Math.cos(TAU*(h-3)/24)+.28*bump(h,19,2.3)+.06*bump(h,8,1.6);
export function gridState(hour){
  const h=clamp(hour,0,24),D=DAY;let mw=0,soc=0,phase=0;
  if(h<D.chargeStart){phase=0;soc=0;}
  else if(h<D.chargeEnd){phase=1;mw=-D.chargeMw;soc=(h-D.chargeStart)/(D.chargeEnd-D.chargeStart);}
  else if(h<D.dischargeStart){phase=2;soc=1;}
  else if(h<D.dischargeEnd){phase=3;mw=SITE.mw;soc=1-(h-D.dischargeStart)/(D.dischargeEnd-D.dischargeStart);}
  else{phase=4;soc=0;}
  const sun=solarAt(h),net=demandAt(h)-.75*sun;
  return {hour:h,phase,mw,soc,mwh:soc*SITE.mwh,sun,demand:demandAt(h),net,homes:mw>0?mw*1000/1.2:0};
}
export const clock=h=>`${String(Math.floor(h)%24).padStart(2,'0')}:${String(Math.floor((h%1)*60)).padStart(2,'0')}`;

// ---------- thermal-runaway safety timeline (one module, then the cabinet) ----------
// Minutes 0–50 follow the UL 9540A unit test narrative in [2]; the deflagration branch after it
// is the design scenario the sparkers and vents exist for (it did not happen in the test).
export const SAFETY=Object.freeze({heatEnd:45,stopAt:50,sparkAt:54,ventAt:56,end:66,ambient:25});
export function cellTemp(i,tMin){
  // i = 0..6 in the initiating tray: 0–5 are forced by heaters, 6 is the neighbour that also went
  const P=PUBLIC,S=SAFETY,vent=P.ventTempC,tVent=(vent-S.ambient)/P.heatRateCPerMin;
  if(i<P.forcedCells){const t0=i*.6;const rise=S.ambient+P.heatRateCPerMin*Math.max(0,tMin-t0);if(tMin-t0<tVent)return rise;
    const peak=520,dt=tMin-t0-tVent;return dt<4?lerp(vent,peak,smooth(0,4,dt)):Math.max(80,peak-(dt-4)*9);}
  if(i===6){const t=tMin;if(t<tVent)return S.ambient+(t/tVent)*40;if(t<P.seventhCellMin)return lerp(S.ambient+40,P.seventhCellC,(t-tVent)/(P.seventhCellMin-tVent));
    const dt=t-P.seventhCellMin;return dt<3?lerp(P.seventhCellC,480,smooth(0,3,dt)):Math.max(80,480-(dt-3)*9);}
  return S.ambient+Math.max(0,cellTemp(6,tMin)-S.ambient)*.18*Math.exp(-(i-6)*.6);
}
export function safetyState(tMin){
  const S=SAFETY,P=PUBLIC,vented=Math.max(0,...[0,1,2,3,4,5,6].map(i=>cellTemp(i,tMin)>=P.ventTempC?1:0));
  const phase=tMin<(P.ventTempC-S.ambient)/P.heatRateCPerMin?0:tMin<S.heatEnd?1:tMin<S.stopAt?2:tMin<S.ventAt?3:4;
  const gas=clamp((tMin-32)/20)*(1-smooth(S.sparkAt,S.sparkAt+2,tMin)*.85);
  const spark=tMin>=S.sparkAt&&tMin<S.sparkAt+1.2;
  const pressure=tMin<S.sparkAt?0:tMin<S.ventAt?lerp(0,P.ventOpenKPa,smooth(S.sparkAt,S.ventAt,tMin)):P.ventOpenKPa*Math.exp(-(tMin-S.ventAt)*.9);
  const vents=smooth(S.ventAt-.4,S.ventAt+.8,tMin);
  const hot=[0,1,2,3,4,5,6].filter(i=>cellTemp(i,tMin)>=P.ventTempC).length;
  return {tMin,phase,cells:Array.from({length:10},(_,i)=>cellTemp(i,tMin)),runaway:hot,vented,gas,spark,pressure,vents,doorsShut:true,neighbourC:S.ambient+(vents>0?6*vents:0)};
}

// ---------- size comparison ----------
export const COMPARE=[
  {key:'powerwall',title:'Powerwall 3',sub:tr('家用电池'),w:.609,d:.193,h:1.099,kwh:13.5,basis:tr('Tesla 官方规格')},
  {key:'mp1',title:tr('Megapack（2019）'),sub:tr('第一代'),...PUBLIC.mp1,basis:tr('尺寸、重量：Tesla 应急响应指南；电量：2019 发布博客“最多 3 MWh”')},
  {key:'mp2',title:'Megapack 2',sub:tr('19 个模组'),...PUBLIC.mp2,basis:tr('消防工程报告')},
  {key:'mp2xl',title:'Megapack 2 XL',sub:tr('本页模型 · 24 个模组'),w:PUBLIC.width,d:PUBLIC.depth,h:PUBLIC.height,kg:PUBLIC.massKg,kwh:PUBLIC.e4h,basis:tr('官方数据手册')},
  {key:'mp3',title:'Megapack 3',sub:tr('2.8 L 大电芯'),...PUBLIC.mp3,basis:tr('约 5 MWh、约 39 t 为官方说法；外形尺寸为报道值，官方未公布')},
  {key:'container',title:tr('40 英尺高柜集装箱'),sub:tr('参照物'),w:12.192,d:2.438,h:2.896,kwh:0,basis:tr('ISO 668 标准尺寸')}
];
export const homes=kwh=>kwh/PUBLIC.homeKwhPerDay;

// ---------- modes ----------
export const MODES={
  exterior:{title:tr('外观'),en:'EXTERIOR',duration:8,phases:[tr('柜门关闭'),tr('依次打开柜门'),tr('24 个模组一览')],text:tr('一个 8.8 米长的白色柜子，没有可以走进去的门：十扇门全部朝外，模组、逆变器、热管理都从外面维护。顶上那一排格栅是“热管理屋顶”，里面是风扇和散热器。')},
  explode:{title:tr('拆解'),en:'EXPLODE',duration:9,phases:[tr('整机'),tr('屋顶、柜门与模组分离'),tr('拆开一个模组：3 层托盘 × 112 颗电芯'),tr('八个系统')],text:tr('从外到里拆开：热管理屋顶、十扇柜门、24 个电池模组、中间的热管理舱和客户接口舱。再把一个模组拆开，看 336 颗方形磷酸铁锂电芯怎样排成三层。')},
  work:{title:tr('充放电'),en:'CHARGE / DISCHARGE',duration:14,phases:[tr('从电网充电'),tr('满电静置'),tr('向电网放电'),tr('放空')],text:tr('把电从电网存进来，过几个小时再送回去。逆变器在交流和直流之间来回换，每一次转换都会变成热；冷却液把热带到屋顶，风扇把它吹走。换一种配置、调一下气温，看热管理怎样应对。')},
  grid:{title:tr('电网一天'),en:'A DAY ON THE GRID',duration:16,phases:[tr('夜里待命'),tr('中午吃进多余的太阳能'),tr('满电等待'),tr('傍晚高峰放电'),tr('放空，等明天')],text:tr('104 台 Megapack 组成一座 100 MW / 400 MWh 的储能站。中午太阳能多到用不完时充电，傍晚太阳落山、用电冲上高峰时放电——这就是电网“鸭子曲线”里它干的活。')},
  safety:{title:tr('热失控防护'),en:'THERMAL RUNAWAY',duration:14,phases:[tr('加热一个托盘里的 6 颗电芯'),tr('174 °C：电芯排气'),tr('传到第 7 颗为止'),tr('设计场景：火花塞提前点燃'),tr('顶部泄压口打开，柜门保持关闭')],text:tr('按 UL 9540A 整机测试的真实过程：人为把 6 颗电芯加热到热失控，最后只多烧了 1 颗，没有起火。后半段演示为最坏情况设计的防爆系统：12 个火花塞和 26 个顶部泄压口。')},
  compare:{title:tr('对比'),en:'SCALE',duration:10,phases:[tr('家用 Powerwall'),tr('四代 Megapack'),tr('同一块地放多少电'),tr('和集装箱比一比')],text:tr('从一面墙上的 Powerwall，到一辆卡车拉不动两台的 Megapack。每一代占地差不多，装的电越来越多。')}
};
export function sample(mode,p,params=DEFAULT_PARAMS){
  p=clamp(p);const m=MODES[mode],n=m.phases.length;
  if(mode==='exterior'){
    const doors=LAYOUT.cols.map((c,i)=>smooth(.18+i*.045,.38+i*.045,p));
    return {phase:p<.18?0:p<.85?1:2,doors,fans:1,explode:0,trays:0,labels:0};
  }
  if(mode==='explode'){
    const e=smooth(.04,.5,p),trays=smooth(.48,.82,p),labels=smooth(.84,.98,p);
    return {phase:p<.04?0:p<.48?1:p<.84?2:3,doors:LAYOUT.cols.map(()=>1),fans:0,explode:e,trays,labels};
  }
  if(mode==='work'){const w=workState(p,params);return {phase:w.phase,doors:LAYOUT.cols.map(()=>0),fans:w.fan,explode:0,trays:0,labels:0,work:w};}
  if(mode==='grid'){const g=gridState(24*p);return {phase:g.phase,grid:g,fans:g.mw?.75:.1,explode:0,trays:0,labels:0,doors:LAYOUT.cols.map(()=>0)};}
  if(mode==='safety'){const s=safetyState(SAFETY.end*p);return {phase:s.phase,safety:s,fans:0,explode:0,trays:0,labels:0,doors:LAYOUT.cols.map(()=>0)};}
  const show=[0,1,2,3].map(i=>smooth(i*.25,i*.25+.18,p));
  return {phase:Math.min(n-1,Math.floor(p*4)),show,fans:0,explode:0,trays:0,labels:0,doors:LAYOUT.cols.map(()=>0)};
}

// ---------- systems ----------
export const SYSTEMS={
  enclosure:{n:'01',title:tr('外壳与柜门'),en:'IP66 ENCLOSURE',tag:tr('有依据 · 官方数据手册'),text:tr('一整个 IP66 防尘防水的钢制柜体，里面所有隔间是连通的，但塞满模组后人进不去。十扇门全部朝外，维护都在门外完成，所以按消防规范它不算“建筑物”。'),basis:tr('外形 8,800 × 1,650 × 2,785 mm、最大 38,100 kg、IP66/NEMA 3R 为官方数据手册。门的宽度按官方渲染图量取。')},
  roof:{n:'02',title:tr('热管理屋顶'),en:'THERMAL ROOF',tag:tr('有依据 · 风扇数量为示意'),text:tr('柜顶一层 IP20 的通风夹层，装着风扇和散热器，把冷却液的热量吹到空气里。前面那排格栅就是它的进出风口。'),basis:tr('“屋顶内有风扇和散热器、IP20”出自消防工程报告与数据手册。8 组风扇对应前面 8 块格栅，是按照片推断的示意。')},
  modules:{n:'03',title:tr('电池模组'),en:'BATTERY MODULES',tag:tr('有依据 · 尺寸为推算'),text:tr('24 个模组，每个隔间上下叠 3 个。每个模组有自己的电池管理系统和直流快速断开装置，相当于 24 个能单独开关的小电池。'),basis:tr('24 个模组、每模组 336 颗电芯串联、标称 1,036.9 V、157.2 Ah 出自消防报告与应急预案。模组外形 0.80 × 0.64 × 1.38 m 由隔间尺寸与电芯排布推算。')},
  cells:{n:'04',title:tr('电芯与托盘'),en:'LFP CELLS & TRAYS',tag:tr('有依据 · 托盘排布为推算'),text:tr('每个模组 3 层托盘，每层 112 颗方形磷酸铁锂电芯（CATL CB5T0），整台 8,064 颗。磷酸铁锂比车上常用的三元电池便宜、寿命长、更不容易起火。'),basis:tr('电芯 157.2 Ah、3.22 V、50.75 × 166.0 × 169.3 mm、2,991 g，每托盘 112 颗，出自消防报告与应急预案。14 × 8 的排法是按托盘尺寸推算的。')},
  inverter:{n:'05',title:tr('模组逆变器'),en:'INVERTER MODULES',tag:tr('有依据 · 外形为示意'),text:tr('每个电池模组配一台双向逆变器，把模组的直流电变成 480 V 交流电并到柜内交流母线上，也能反过来充电。坏一台只影响一个模组。'),basis:tr('“每个逆变器模块位于一个电池模组处、各有高速直流断开装置”出自消防报告与应急预案；480 V 三相为数据手册。逆变器外形与位置为示意。')},
  thermal:{n:'06',title:tr('热管理舱'),en:'THERMAL CABINET',tag:tr('有依据 · 布置为示意'),text:tr('中间那扇窄门后面：水泵推动约 400 升乙二醇冷却液流过每个模组；天冷时用加热器给冷却液升温，天热时压缩机（制冷剂 R-134a）帮风扇一起降温。'),basis:tr('水泵、压缩机、在线加热器、约 400 L 50/50 乙二醇水溶液、3.0 kg R-134a 出自消防报告与应急预案。部件在舱内的位置为示意。')},
  cib:{n:'07',title:tr('客户接口舱'),en:'CUSTOMER INTERFACE BAY',tag:tr('有依据 · 外形按渲染图'),text:tr('整台机器唯一给人操作的地方：交流主断路器、状态面板、检修用的通信接口，还有一个上锁挂牌的钥匙开关，转一下就切断交流母线。'),basis:tr('内容出自消防报告；位置在热管理舱右侧，按官方渲染图。')},
  safety:{n:'08',title:tr('防爆系统'),en:'SPARKERS & VENTS',tag:tr('有依据 · 位置为示意'),text:tr('万一电芯热失控放出可燃气，12 个火花塞会趁气体还少时就点燃它；柜顶 26 个泄压口在 12 kPa 时打开，把火焰和气体往上排，让柜门保持关闭。'),basis:tr('12 个火花塞、MP2XL 26 个泄压口、12 kPa 开启、柜体强度 30 kPa 出自消防报告与应急预案。火花塞和泄压口的具体位置为示意。')}
};
export const EXPLODE={enclosure:[0,0,0],roof:[0,1.25,0],modules:[0,0,1.6],cells:[0,0,1.6],inverter:[0,0,1.6],thermal:[0,0,2.5],cib:[0,0,2.2],safety:[0,1.25,0]};
