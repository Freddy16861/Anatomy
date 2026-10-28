import { tr } from './i18n.js';
// Pure model for the Starlink case: public figures, orbital physics, latency and motion.
// No Three.js or DOM here — the page, readouts and tests all call the same functions.
export const TAU=Math.PI*2;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;

// Physical constants (exact or standard values).
export const C_KM_S=299792.458;          // speed of light in vacuum, km/s
export const MU_EARTH=398600.4418;        // Earth's gravitational parameter, km^3/s^2
export const R_EARTH=6378.137;            // equatorial Earth radius (WGS-84), km
export const FIBER_INDEX=1.468;           // typical group index of single-mode fiber

// Public figures. `basis` says where each number comes from (see REFERENCES.md).
export const SPEC=Object.freeze({
  altitude:550,          // km, first-generation shell (FCC filing) — public
  altitudeLowered:480,   // km, 2026 lowering plan announced by SpaceX — public
  geoAltitude:35786,     // km, geostationary altitude — physics
  inclination:53,        // deg, shell 1 — public
  planes:72, perPlane:22,// shell 1 Walker layout — public (FCC filing)
  massKg:800,            // V2 mini launch mass, ~800 kg — public (press reports)
  wingSpan:30,           // m, two solar wings tip to tip, ~30 m — public (press reports)
  arrayArea:52.5,        // m² per wing — public (press reports)
  thrusterN:0.170,       // N, argon Hall thruster — public (SpaceX via SpaceNews)
  thrusterIsp:2500,      // s — public
  thrusterKw:4.2,        // kW — public
  laserGbps:200,         // Gbps per optical link, upper figure — public (SPIE 2024 talk)
  // Model-only proportions estimated from photos/renders — schematic.
  bus:{x:2.7,y:.42,z:4.1}, wingLength:12.8, wingWidth:4.1, panels:8
});

// ---------- orbital physics ----------
export const orbitRadius=h=>R_EARTH+h;
export const periodMin=h=>TAU*Math.sqrt(orbitRadius(h)**3/MU_EARTH)/60;
export const speedKmS=h=>Math.sqrt(MU_EARTH/orbitRadius(h));
export const delayMs=km=>km/C_KM_S*1000;

// Slant range from a ground user to a satellite at altitude h seen at elevation e (radians).
export function slantRange(h,e){const r=orbitRadius(h);return Math.sqrt(r*r-(R_EARTH*Math.cos(e))**2)-R_EARTH*Math.sin(e);}

// Walker-style shell: deterministic position of satellite (plane, slot) at time t (minutes), km, Earth-centred.
// y is the polar axis (Three.js convention).
export function satPosition(plane,slot,tMin,h=SPEC.altitude,planes=SPEC.planes,per=SPEC.perPlane,incDeg=SPEC.inclination){
  const r=orbitRadius(h),inc=incDeg*Math.PI/180,raan=plane/planes*TAU;
  const phase=1/planes*17;                 // inter-plane phasing (Walker F factor), schematic
  const u=(slot/per+plane*phase/per)*TAU+tMin/periodMin(h)*TAU;
  const xo=r*Math.cos(u),zo=r*Math.sin(u);
  // rotate by inclination about x, then RAAN about polar axis
  const y=zo*Math.sin(inc),zi=zo*Math.cos(inc);
  return [xo*Math.cos(raan)+zi*Math.sin(raan),y,-xo*Math.sin(raan)+zi*Math.cos(raan)];
}

// 2D great-circle geometry used by the signal demo. Angles are measured along the ground from the user.
export const surfacePoint=(theta,alt=0)=>{const r=R_EARTH+alt;return [r*Math.sin(theta),r*Math.cos(theta)];};
export const dist2=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const pathLength=pts=>pts.slice(1).reduce((s,p,i)=>s+dist2(pts[i],p),0);
export const kmToAngle=km=>km/R_EARTH;

// The three routes shown on the page. Ground distances are illustrative choices; geometry is computed.
export const ROUTES={
  bent:{title:tr('弯管转发'),ground:600,
    nodes:()=>[surfacePoint(0),surfacePoint(kmToAngle(250),SPEC.altitude),surfacePoint(kmToAngle(600))],
    kinds:['user','sat','gateway'],links:['ku','ka']},
  laser:{title:tr('激光中继'),ground:5600,
    nodes:()=>[surfacePoint(0),surfacePoint(kmToAngle(300),SPEC.altitude),surfacePoint(kmToAngle(2800),SPEC.altitude),surfacePoint(kmToAngle(5300),SPEC.altitude),surfacePoint(kmToAngle(5600))],
    kinds:['user','sat','sat','sat','gateway'],links:['ku','laser','laser','ka']},
  geo:{title:tr('同步轨道对比'),ground:600,
    nodes:()=>[surfacePoint(0),surfacePoint(kmToAngle(300),SPEC.geoAltitude),surfacePoint(kmToAngle(600))],
    kinds:['user','geo','gateway'],links:['ku','ka']}
};
export function routeStats(key){
  const pts=ROUTES[key].nodes(),km=pathLength(pts),ms=delayMs(km);
  const fiberKm=ROUTES[key].ground,fiberMs=delayMs(fiberKm*FIBER_INDEX);
  return {km,ms,rttMs:ms*2,fiberKm,fiberMs};
}

// Headline comparisons for the principle section.
export function latencyTable(){
  return {
    leoOverhead:delayMs(2*SPEC.altitude),
    leoLowered:delayMs(2*SPEC.altitudeLowered),
    geoOverhead:delayMs(2*SPEC.geoAltitude),
    leoEdge:delayMs(2*slantRange(SPEC.altitude,25*Math.PI/180)),
    laser:routeStats('laser'), bent:routeStats('bent'), geo:routeStats('geo')
  };
}

// ---------- systems ----------
export const SYSTEMS={
  bus:{n:'01',title:tr('平板机身'),en:'FLAT-PACK BUS',tag:tr('外形公开 · 尺寸为照片估计'),text:tr('星链卫星做成扁平的“板子”，这样一枚猎鹰 9 号能像叠煎饼一样塞进二十多颗。机身里装着电脑、电池、姿态控制的反作用轮和配电设备。'),basis:tr('扁平叠放发射的构型公开可见；V2 mini 发射质量约 800 kg（报道）。机身长宽厚、内部布局为示意。')},
  phased:{n:'02',title:tr('相控阵天线'),en:'PHASED ARRAY',tag:tr('原理有依据 · 单元排布示意'),text:tr('朝向地面的一面贴着几块平板天线，上面是成百上千个小天线单元。不用转动任何零件，只要调整每个单元发射的“节拍”，波束就能在电子层面偏转、跟住地面上的用户。'),basis:tr('星链用户链路使用相控阵（Ku 波段）公开可查；天线块数、单元数量和位置为示意。')},
  solar:{n:'03',title:tr('两片太阳能翼'),en:'SOLAR ARRAYS',tag:tr('翼展与面积有报道 · 折叠方式示意'),text:tr('两片太阳能翼展开后两端相距约 30 米，每片约 52.5 平方米。发射时折叠贴在机身旁边，入轨后展开，并跟着太阳转动，给卫星全部设备供电。'),basis:tr('约 30 m 翼展与每片 52.5 m² 来自 2023 年 V2 mini 发布报道；手风琴式折叠和展开顺序为示意。')},
  thruster:{n:'04',title:tr('氩霍尔推进器'),en:'ARGON HALL THRUSTER',tag:tr('推力与比冲为公开值'),text:tr('用电把氩气电离，再用电场把离子“甩”出去产生推力。推力只有约 0.17 牛——像手心托着一枚硬币——但能连续工作很久，用来升轨、保持轨道、躲避碎片，退役时把卫星拉回大气层烧毁。'),basis:tr('约 170 mN、4.2 kW、比冲约 2500 s 来自 SpaceX 发布信息（SpaceNews 报道）；喷口外形与位置为示意。早期卫星用氪工质。')},
  laser:{n:'05',title:tr('激光星间链路'),en:'OPTICAL INTERSATELLITE LINK',tag:tr('链路存在与速率有公开数据 · 外形示意'),text:tr('卫星之间用激光“打电话”。数据可以在太空里一颗接一颗传，跨越海洋和极地，不用每次都落地。真空里光比在光纤中跑得快约三分之一。'),basis:tr('每颗 V2 mini 约 3 个激光终端、单链最高约 200 Gbps 来自公开演讲与报道；终端外形和安装位置为示意。')},
  gateway:{n:'06',title:tr('地面站天线'),en:'GATEWAY BACKHAUL',tag:tr('功能有依据 · 外形示意'),text:tr('卫星收到你的数据后，要转发给地面站，再进入普通互联网。机身下方的回传天线专门对准地面站。'),basis:tr('卫星—地面站回传链路是星链网络的公开组成；天线形状、数量与位置为示意。')}
};

// ---------- motion ----------
export const MODES={
  exterior:{title:tr('整星外观'),en:'DEPLOY',duration:9,phases:[tr('发射时折叠'),tr('太阳能翼展开'),tr('对日定向')],text:tr('刚分离时，卫星像一块厚板，太阳能翼折叠在两侧。拖动进度看太阳能翼一节节展开，再转向太阳。拖动画面可以从任何角度观察，按“对地面”看天线一侧。')},
  explode:{title:tr('爆炸拆解'),en:'EXPLODE',duration:7,phases:[tr('完整卫星'),tr('部件分离'),tr('六大系统')],text:tr('把卫星拆成六个系统：机身、相控阵天线、太阳能翼、霍尔推进器、激光终端和地面站天线。点击部件或右侧列表看每一部分做什么。')},
  orbit:{title:tr('星座与轨道'),en:'CONSTELLATION',duration:14,phases:[tr('550 km 低轨壳层'),tr('约 95 分钟绕一圈'),tr('退到地球同步轨道')],text:tr('这里画的是第一代第一个壳层：72 个轨道面，每面 22 颗，共 1584 颗，高约 550 km、倾角 53°。播放后镜头会退到 35786 km 的地球同步轨道——同样是“通信卫星”，它比星链远了 65 倍。')},
  signal:{title:tr('信号与延迟'),en:'LATENCY',duration:15,phases:[tr('弯管转发'),tr('激光中继'),tr('同步轨道对比')],text:tr('信号从你家的“锅”出发，上到卫星，再下到地面站。跨洋时卫星之间用激光接力。最后对比地球同步轨道：仅光速往返一次就要将近半秒。读数全部按几何距离 ÷ 光速实时计算。')}
};

const ROUTE_ORDER=['bent','laser','geo'];
export function sample(mode,p){
  p=clamp(p);
  if(mode==='exterior'){
    const deploy=smooth(.12,.72,p),track=smooth(.74,.98,p);
    return {phase:p<.12?0:p<.74?1:2,deploy,track,explode:0,spin:0};
  }
  if(mode==='explode'){
    const explode=smooth(.08,.82,p);
    return {phase:p<.08?0:p<.82?1:2,deploy:1,track:1,explode,labels:smooth(.55,.85,p),spin:0};
  }
  if(mode==='orbit'){
    // simulated time: 0 → two full orbits; camera height grows to reveal GEO in the last phase
    const tMin=p*2*periodMin(SPEC.altitude),zoom=smooth(.66,.95,p);
    return {phase:p<.33?0:p<.66?1:2,tMin,zoom,geo:smooth(.62,.8,p)};
  }
  if(mode==='signal'){
    const i=Math.min(2,Math.floor(p*3)),local=p===1?1:p*3-i;
    // within each route: pulse travels 0→1 between 10% and 80% of the slot, then holds
    const pulse=smooth(.16,.82,local),frame=i===0?0:i-1+smooth(0,.14,local);
    return {phase:i,route:i,pulse,frame,hold:local>.82?1:0};
  }
  throw new Error('unknown mode '+mode);
}
export const routeKey=i=>ROUTE_ORDER[i];

// Wing accordion geometry used by the model and by the clearance test.
// Returns panel hinge angles (radians) for a deploy fraction d∈[0,1].
export function wingAngles(d,n=SPEC.panels){
  const fold=(1-clamp(d))*Math.PI*.985;
  return Array.from({length:n},(_,k)=>k===0?-fold*.5:(k%2?1:-1)*fold);
}
// Explode offsets per system (metres, model frame; -y faces Earth).
export const EXPLODE={bus:[0,0,0],phased:[0,-3.2,0],solar:[0,0,0],thruster:[0,.2,-4.2],laser:[0,3.6,0],gateway:[0,-5.6,2.4]};
export const WING_EXPLODE=6;
