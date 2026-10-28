import { tr } from './i18n.js';
// Pure model for the Boring Company Prufrock case: public figures, derived dimensions,
// the mine-while-building cycle, the porpoising path and the size comparison.
// No Three.js or DOM here — the page, readouts and tests all call the same functions.
export const TAU=Math.PI*2;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const DEG=Math.PI/180;

// Unit conversions (exact).
export const FT=.3048, MILE=1609.344, LB=.45359237, YD3=.764554857984;

// Public figures. Each `basis` tag is explained in REFERENCES.md.
export const PUBLIC=Object.freeze({
  tunnelID:12*FT,              // 12 ft inner diameter — official (Tunnel Vision page, Music City Loop, Dubai Loop)
  segmentsPerRing:6,           // official X post, Aug 2026: "Six concrete segments"
  segmentLb:3750,              // ~3,750 lb each — official X post
  dubaiSegments:25000, dubaiKm:6.4, dubaiSegmentKg:1800, // Dubai Loop phase 1 — company post via press
  targetMilesPerWeek:1,        // official Prufrock page target
  p4LengthFt:308, p4WeightLb:797000, p4ThrustLb:4.7e6, // Prufrock-4, Teslarati Sep 2024 citing TBC
  p2SectionLb:465000, monsterLb:140000, // official X post on transporting Prufrock-2
  p2DriveMiles:2.28, p2MuckYd3:68000, p2BeltMiles:4.8, p2BeltHp:825, // Teslarati Mar 2026 citing TBC
  mbThrustLb:1.5e6, mbGripLb:4e6, // Prufrock-MB (hard rock), official
  launchHours:24,              // "launches into the ground within 24 hours" — official
  stopEveryFt:5,               // "soft-soil TBMs mine ~5 feet, stop, erect the liner" — official
  lvccMiles:1.7, lvccCostM:47, lvccStations:3, lvccDepthFt:40, // LVCC Loop — official page & Wikipedia
  godotFtPerDay:49,            // LVCC first tunnel, ~49 ft/day (Wikipedia, Nov 2019)
  eglintonD:6.5, eglintonMPerDay:10, // conventional subway TBM reference (Metrolinx Eglinton)
  roadTunnelFt:28,             // single-lane road tunnel per Musk (TED 2017)
  diggingShare:.5              // soft-soil TBMs dig about half the time (TBC FAQ, as reported)
});

// Derived dimensions. These are calculations from public figures, not published specs.
export const area=d=>Math.PI*d*d/4;
export const boreFromMuck=(yd3=PUBLIC.p2MuckYd3,miles=PUBLIC.p2DriveMiles)=>Math.sqrt(4*yd3*YD3/(miles*MILE)/Math.PI);
export const ringWidthFromDubai=()=>PUBLIC.dubaiKm*1000/(PUBLIC.dubaiSegments/PUBLIC.segmentsPerRing);
export const segmentKg=PUBLIC.segmentLb*LB;
export const CONCRETE=2400; // kg/m³, typical precast concrete
// Lining thickness that makes one ring of the derived width weigh 6 × ~1.7 t.
export function liningThickness(width,ri=PUBLIC.tunnelID/2,kg=segmentKg*PUBLIC.segmentsPerRing){const a=kg/CONCRETE/width/Math.PI;return Math.sqrt(ri*ri+a)-ri;}

export const SPEC=(()=>{
  const W=1.5,ri=PUBLIC.tunnelID/2,t=+liningThickness(W).toFixed(3),bore=+boreFromMuck().toFixed(2);
  return Object.freeze({
    ringWidth:W,                 // m, ≈ 5 ft — inferred (Dubai segment count, "~5 feet" stop interval)
    liningRi:ri, liningT:t, liningRo:ri+t, // m — inner official, thickness inferred from segment mass
    bore,                        // m — inferred from muck volume of the 2.28 mile drive
    shieldR:bore/2-.012,         // m — schematic clearance
    shieldLength:9.3,            // m — schematic
    machineLength:PUBLIC.p4LengthFt*FT, // m — Prufrock-4 incl. trailing gear (public)
    massT:PUBLIC.p4WeightLb*LB/1000,
    thrustMN:PUBLIC.p4ThrustLb*LB*9.80665/1e6,
    rate:PUBLIC.targetMilesPerWeek*MILE/(7*24*60), // m/min at the official target
    cylinders:12, cylBase:-4, cylMin:1.45, cylBarrel:1.3, cylClear:.1, cylR:1.945, // schematic
    erectorX:-8.6, pickX:-9.7, pickR:1.4, liftR:1.15,   // schematic
    axisDepth:12, slope:8, curveR:150, levelLength:50,  // porpoise path — schematic
    rpm:3                                               // cutterhead speed — schematic typical value
  });
})();
export const RING_T=SPEC.ringWidth/SPEC.rate;          // minutes per ring at the target speed
export const muckPerMeter=()=>area(SPEC.bore);          // m³ of in-place ground per metre
export const daysPerMile=mPerDay=>MILE/mPerDay;
export const targetMPerDay=()=>SPEC.rate*1440;

// ---------- mine-while-building cycle ----------
// Placement order: invert first, then alternate sides, crown last. Index k = position around the ring.
export const ORDER=[0,1,5,2,4,3];
const SLOT0=.05,SLOT=.12;                                // fractions of a ring period
export const segAngle=(j,k)=>(270+k*60+(j%2?30:0))*DEG;  // segment centre angle, staggered joints
export const cylAngle=i=>(15+i*30)*DEG;
export const ringFace=j=>j*SPEC.ringWidth-5.45;          // world x of ring j's front face (cutter starts at 0)
export function slot(j,o){const s=(j+SLOT0+o*SLOT)*RING_T;return {start:s,end:s+SLOT*RING_T,place:s+.8*SLOT*RING_T};}
export const advance=tMin=>SPEC.rate*Math.max(0,tMin);
// Segment (j,k) is in its final place at time t.
export function placed(j,k,tMin){if(j<0)return true;const o=ORDER.indexOf(k);return tMin>=slot(j,o).place;}
// Which segment position covers cylinder i in ring j (angles staggered by ring).
export function segForCyl(j,i){const a=((cylAngle(i)/DEG-270-(j%2?30:0))%360+360)%360;return Math.floor((a+30)/60)%6;}
export function ringsComplete(tMin){let j=0;while(placed(j,ORDER[5],tMin))j++;return j;}

// Shortest rotation from angle a to b, returned as an unwrapped target near a.
export const unwrap=(a,b)=>{let d=(b-a)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return a+d;};
// Full state of the cycle at simulated time tMin (machine frame: cutter face at x=0).
export function cycleState(tMin){
  const X=advance(tMin),W=SPEC.ringWidth,base=SPEC.cylBase,c=SPEC.cylClear;
  const jNow=Math.floor(tMin/RING_T);
  // cylinders
  const cyl=[];
  for(let i=0;i<SPEC.cylinders;i++){
    let L=null;
    for(const j of [jNow,jNow+1]){
      const k=segForCyl(j,i),o=ORDER.indexOf(k),s=slot(j,o),u=(tMin-s.start)/(s.end-s.start);
      const prev=base-(ringFace(j-1)-X),next=base-(ringFace(j)-X);
      if(tMin<s.start){L=prev;break;}
      if(tMin<=s.end){L=prev-smooth(0,.25,u)*(W+c)+smooth(.8,1,u)*c;break;}
      L=next;
    }
    cyl.push(L);
  }
  // erector
  let er={angle:270*DEG,r:SPEC.pickR,x:SPEC.pickX,carry:null,active:false};
  const pick={angle:270*DEG,r:SPEC.pickR,x:SPEC.pickX};
  for(const j of [jNow-1,jNow,jNow+1])for(let o=0;o<6;o++){
    const s=slot(j,o);if(tMin<s.start||tMin>s.end)continue;
    const u=(tMin-s.start)/(s.end-s.start),k=ORDER[o],target={angle:segAngle(j,k),r:SPEC.cylR,x:ringFace(j)-X-W/2};
    // previous segment's release pose (the arm starts each slot where the last one let go)
    const prevPose=o===0?pick:{angle:segAngle(j,ORDER[o-1]),r:SPEC.cylR-.2,x:ringFace(j)-X-W/2};
    if(u<.25){const e=smooth(0,.25,u);er={angle:lerp(prevPose.angle,unwrap(prevPose.angle,pick.angle),e),r:lerp(prevPose.r,pick.r,e),x:lerp(prevPose.x,pick.x,e),carry:null,active:true};}
    else if(u<.8){const lift=smooth(.25,.33,u),swing=smooth(.3,.5,u),reach=smooth(.5,.75,u);
      er={angle:lerp(pick.angle,unwrap(pick.angle,target.angle),swing),r:u<.5?lerp(pick.r,SPEC.liftR,lift):lerp(SPEC.liftR,target.r,reach),x:lerp(pick.x,target.x,swing),carry:{j,k},active:true};}
    else{const e=smooth(.8,1,u);er={angle:target.angle,r:lerp(target.r,target.r-.2,e),x:target.x,carry:null,active:true};}
  }
  // if idle after the last slot of a ring, the arm parks at the pick pose (slots cover the ring start → .77)
  const ring=ringsComplete(tMin);
  let building=null;for(let o=0;o<6;o++){const s=slot(jNow,o);if(tMin>=s.start&&tMin<=s.end)building=o;}
  return {tMin,X,cyl,erector:er,ringsComplete:ring,building,muck:X*muckPerMeter(),muckT:X*muckPerMeter()*2.0};
}

// ---------- porpoising path (x along the street, y up, metres) ----------
export const PATH=(()=>{
  const a=SPEC.slope*DEG,R=SPEC.curveR,y0=3.1,yL=-SPEC.axisDepth;
  const arcDrop=R*(1-Math.cos(a)),straight=(y0-yL-arcDrop)/Math.sin(a);
  const pieces=[{type:'line',len:straight,ang:-a},{type:'arc',len:R*a,a0:-a,a1:0},{type:'line',len:SPEC.levelLength,ang:0},{type:'arc',len:R*a,a0:0,a1:a},{type:'line',len:straight,ang:a}];
  const total=pieces.reduce((s,p)=>s+p.len,0);
  return {x0:0,y0,pieces,total,slope:a,straight};
})();
export function pathAt(s){
  s=clamp(s,-200,PATH.total+200);let x=PATH.x0,y=PATH.y0,ang=PATH.pieces[0].ang;
  if(s<0)return {x:x+s*Math.cos(ang),y:y+s*Math.sin(ang),ang};
  for(const p of PATH.pieces){
    const d=Math.min(s,p.len);
    if(p.type==='line'){x+=d*Math.cos(p.ang);y+=d*Math.sin(p.ang);ang=p.ang;}
    else{const k=(p.a1-p.a0)/p.len,a=p.a0+k*d;x+=(Math.sin(a)-Math.sin(p.a0))/k;y+=(-Math.cos(a)+Math.cos(p.a0))/k;ang=a;}
    s-=d;if(s<=0)return {x,y,ang};
  }
  return {x:x+s*Math.cos(ang),y:y+s*Math.sin(ang),ang};
}
// A rigid car between path points s and s-len.
export function carPose(sFront,len){const f=pathAt(sFront),r=pathAt(sFront-len);return {x:(f.x+r.x)/2,y:(f.y+r.y)/2,ang:Math.atan2(f.y-r.y,f.x-r.x),front:f,rear:r};}
// Where the bore crosses the ground surface (y=0) going in and coming out.
export function surfaceCrossings(offset=0){
  const out=[];let prev=pathAt(0).y+offset;
  for(let s=.05;s<=PATH.total;s+=.05){const y=pathAt(s).y+offset;if((prev>0)!==(y>0))out.push(s);prev=y;}
  return out;
}
export const TRAIN=(()=>{const cars=[{len:SPEC.shieldLength,kind:'shield'}];const gl=(SPEC.machineLength-SPEC.shieldLength)/7;for(let i=0;i<7;i++)cars.push({len:gl,kind:'gantry'});return cars;})();

// ---------- size comparison ----------
export const SECTIONS=[
  {key:'prufrock',title:tr('Prufrock 开挖断面'),d:SPEC.bore,basis:tr('按出渣量推算')},
  {key:'subway',title:tr('常见地铁盾构'),d:PUBLIC.eglintonD,basis:tr('多伦多 Eglinton 线盾构，公开值')},
  {key:'road',title:tr('单车道公路隧道'),d:PUBLIC.roadTunnelFt*FT,basis:tr('马斯克 TED 演讲给出的约 28 英尺')}
];
export const areaRatio=key=>area(SECTIONS.find(s=>s.key===key).d)/area(SPEC.bore);

// ---------- systems ----------
export const SYSTEMS={
  cutter:{n:'01',title:tr('刀盘'),en:'CUTTERHEAD',tag:tr('结构示意 · 直径按出渣量推算'),text:tr('最前面这个会转的大圆盘。辐条上装着刮刀和滚刀，一边转一边被往前顶，把土一层层刮下来，从辐条之间的开口落进后面的土仓。'),basis:tr('开挖直径约 4.25 m 是按官方公布的“2.28 英里隧道挖出约 68,000 立方码土”反推的。辐条数量、刀具布置、转速为示意；硬岩版 Prufrock-MB 使用 15.5–17 英寸滚刀（公开）。')},
  shield:{n:'02',title:tr('盾体与主驱动'),en:'SHIELD & MAIN DRIVE',tag:tr('形态有依据 · 尺寸为示意'),text:tr('一根粗钢管，把刚挖开的洞撑住，人和设备都在它的保护下工作。前段是带隔板的前盾，隔板后面一圈电机带动刀盘；后段是盾尾，新管片就在盾尾里拼起来。'),basis:tr('整机长 308 英尺、重 797,000 磅为 Prufrock-4 公开值（含后配套）。盾体分段、电机数量与位置为示意。')},
  thrust:{n:'03',title:tr('推进油缸'),en:'THRUST CYLINDERS',tag:tr('推力有依据 · 分组方式为推测'),text:tr('一圈液压油缸，一头顶在机器上，一头蹬在刚拼好的管片上，把整台机器往前推。拼哪一块，就只收回那一块对着的两根，其余继续顶——这样推进可以不停。'),basis:tr('Prufrock-4 最大推力约 470 万磅（约 21 MN，公开报道）。油缸 12 根、两两一组、分组收放的方式为推测，参考业界连续掘进盾构的常见做法。')},
  erector:{n:'04',title:tr('管片拼装机'),en:'SEGMENT ERECTOR',tag:tr('动作有依据 · 机构为示意'),text:tr('一只会转圈的机械臂。它从下面抓起一块约 1.7 吨的混凝土管片，转到该放的位置，向外一推就位。每环 6 块，按“先底后顶”的顺序拼。'),basis:tr('每环 6 块、每块约 3,750 磅、全自动、单块不到 1 分钟就位，来自官方 2026 年 8 月的帖子。机械臂外形、拼装顺序与轨迹为示意。')},
  muck:{n:'05',title:tr('出渣系统'),en:'MUCK REMOVAL',tag:tr('皮带有依据 · 螺旋输送机为推测'),text:tr('刮下来的土要一路运出去。图中土先由螺旋输送机从土仓里拧出来，倒到皮带上，再由连续皮带一直送到地面。皮带不停，机器就不用等运土车。'),basis:tr('连续皮带有依据：Prufrock-2 的 2.28 英里掘进用了约 4.8 英里皮带、6 台电机共 825 马力。螺旋输送机是软土盾构的常见做法，官方没有公布 Prufrock 是否采用，属推测。')},
  backup:{n:'06',title:tr('后配套拖车'),en:'BACKUP GANTRIES',tag:tr('总长有依据 · 设备布置为示意'),text:tr('跟在盾体后面的一串“车厢”，装着变压器、液压泵站、注浆罐、控制柜和皮带。整台机器连同这些拖车大约 94 米长，相当于一列 5 节的地铁。'),basis:tr('Prufrock-4 含后配套总长约 308 英尺（约 94 m，公开）。拖车数量和每节上的设备为示意。官方说正常运行时隧道里没有人（ZPIT），由地面控制中心远程操作。')},
  lining:{n:'07',title:tr('管片衬砌'),en:'SEGMENT LINING',tag:tr('内径与块数有依据 · 厚度和环宽为推算'),text:tr('隧道的“墙”是一圈圈预制混凝土环。每环 6 块，拼好后内径 12 英尺（约 3.66 米），刚好让一辆特斯拉开过去。'),basis:tr('内径 12 英尺、每环 6 块为官方值。环宽约 1.5 m 由迪拜 Loop“6.4 km 约 25,000 块管片”推算；厚度约 0.23 m 由单块约 1.7 t 和环宽反推，都不是官方规格。')}
};

export const MODES={
  exterior:{title:tr('整机外观'),en:'EXTERIOR',duration:8,phases:[tr('静止待命'),tr('刀盘转动'),tr('出渣输送')],text:tr('整台 Prufrock 从刀盘到第一节后配套拖车。拖动画面可以从正面看刀盘，从后面看拼装机和皮带。勾选右侧“剖开盾体与管片”可以看到里面。')},
  explode:{title:tr('爆炸拆解'),en:'EXPLODE',duration:7,phases:[tr('完整整机'),tr('部件分离'),tr('七大系统')],text:tr('把机器拆成七个系统：刀盘、盾体与主驱动、推进油缸、管片拼装机、出渣系统、后配套拖车和管片衬砌。点击部件或右侧列表，看每一部分做什么、哪些有资料依据。')},
  cycle:{title:tr('边挖边拼'),en:'MINE & BUILD',duration:18,phases:[tr('刀盘切削 · 油缸推进'),tr('拼装管片 · 推进不停'),tr('一环完成')],text:tr('剖开盾体看循环：刀盘一直转，油缸一直推；拼装机每装一块管片，只收回对着它的两根油缸。读数按官方目标“每周 1 英里”换算，画面约加速 60 倍。')},
  porpoise:{title:tr('钻入钻出'),en:'PORPOISING',duration:20,phases:[tr('卡车运到现场'),tr('倾斜下钻'),tr('地下掘进'),tr('钻出地面'),tr('开往下一个工地')],text:tr('Prufrock 不挖始发井：卡车把它拉到路边，车斗一斜，机器直接从地面钻下去；挖完再从另一头钻出来，落到另一辆拖车 The Monster 上。坡度和埋深为示意，比例是真实的。')},
  compare:{title:tr('尺寸对比'),en:'SCALE',duration:10,phases:[tr('Prufrock 断面'),tr('对比地铁盾构'),tr('对比公路隧道'),tr('传统做法要挖的始发井')],text:tr('同样比例下，把 Prufrock 的断面和常见地铁盾构、单车道公路隧道放在一起。直径减半，要挖的土就只剩约四分之一——这是它便宜和快的第一个原因。')}
};

const PORPOISE=[.1,.18,.82,.9];
export function porpoiseState(p){
  const sEnd=PATH.total,[a,b,c,d]=PORPOISE;
  const mine=clamp((p-b)/(c-b)),s=mine*sEnd;
  const level0=PATH.pieces[0].len+PATH.pieces[1].len,level1=level0+PATH.pieces[2].len;
  const phase=p<a?0:p<b?1:p<c?(s<level0?1:s<level1?2:3):4;
  const head=pathAt(s);
  return {phase,arrive:smooth(0,a,p),tiltIn:smooth(a,b,p),s,mine,tiltOut:smooth(c,d,p),leave:smooth(d,1,p),
    depth:Math.max(0,-head.y),slopePct:Math.tan(head.ang)*100,hours:s/SPEC.rate/60,rings:Math.max(0,Math.floor((s-SPEC.shieldLength)/SPEC.ringWidth))};
}

export const CYCLE_MIN=2*RING_T; // the cycle mode shows two full rings
export const EXTERIOR_T=1.35*RING_T; // a representative moment: erector carrying the 2nd segment of ring 1
export function sample(mode,p){
  p=clamp(p);
  if(mode==='exterior'){const spin=smooth(.1,.5,p),flow=smooth(.5,.9,p);return {phase:p<.1?0:p<.5?1:2,explode:0,spin:p*8*spin,flow,tMin:EXTERIOR_T,labels:0};}
  if(mode==='explode'){const explode=smooth(.08,.82,p);return {phase:p<.08?0:p<.82?1:2,explode,labels:smooth(.55,.85,p),spin:0,flow:0,tMin:EXTERIOR_T};}
  if(mode==='cycle'){const tMin=p*CYCLE_MIN,st=cycleState(tMin),justDone=[1,2].some(j=>{const t=slot(j-1,5).place;return tMin>=t&&tMin<t+.12*RING_T;});
    return {phase:justDone?2:st.building!==null?1:0,tMin,spin:p*18*.9,flow:1,explode:0,labels:0};}
  if(mode==='porpoise'){const s=porpoiseState(p);return {...s,spin:p*40};}
  if(mode==='compare'){const k=[.08,.32,.56,.8].map(x=>smooth(x,x+.14,p));return {phase:p<.32?0:p<.56?1:p<.8?2:3,show0:k[0],show1:k[1],show2:k[2],show3:k[3]};}
  throw new Error('unknown mode '+mode);
}

// Explode offsets per system (metres, machine frame: +x forward, +y up).
export const EXPLODE={cutter:[6,0,0],shield:[0,0,0],thrust:[0,4.6,0],erector:[-1.5,-4.8,0],muck:[0,7.5,-3],backup:[-9,0,0],lining:[-5,0,0]};

// Days to dig one mile at a given rate — the speed comparison on the page.
export function speedTable(){
  return [
    {label:tr('传统地铁盾构'),sub:tr('多伦多 Eglinton 线，约 10 m/天'),days:daysPerMile(PUBLIC.eglintonMPerDay),kind:'old',basis:tr('公开实测')},
    {label:tr('Godot（二手改装机）'),sub:tr('维加斯会展中心第一条隧道，约 49 ft/天'),days:daysPerMile(PUBLIC.godotFtPerDay*FT),kind:'old',basis:tr('公开实测')},
    {label:tr('Prufrock 目标'),sub:tr('官方目标“每周 1 英里”'),days:daysPerMile(targetMPerDay()),kind:'new',basis:tr('官方目标')}
  ];
}
