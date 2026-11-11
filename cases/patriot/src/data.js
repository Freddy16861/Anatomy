import { tr } from './i18n.js';
// Pure model for the Patriot case (MIM-104 Patriot fire unit, PAC-2 GEM-T + PAC-3 MSE): public figures, vehicle and
// battery geometry, the radar's detection / horizon model, the interceptor fly-out with proportional navigation, the
// 1991 Dhahran clock-drift arithmetic, and every mode's sample(). No Three.js or DOM — scene, readouts, labs and tests
// all call these. World frame: metres, y up, the battery's threat sector is +x.
export const TAU=Math.PI*2, DEG=Math.PI/180, G=9.81;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const len=a=>Math.hypot(a[0],a[1],a[2]);
export const norm=a=>{const l=len(a)||1;return scale(a,1/l);};
export const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
export const phaseAt=(p,cuts)=>{let i=0;while(i<cuts.length&&p>=cuts[i])i++;return i;};
export const hash=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};

// ---------------- public figures (each traced in REFERENCES.md) ----------------
export const PUBLIC=Object.freeze({
  designed:1969, renamed:1976, ioc:1984, pac1:1988, gem:1994, gemPlus:2002,       // Wikipedia; designation-systems.net
  usLaunchers:1106, usInService2023:480, exportLaunchers:250, operators:18, missilesBuilt:10000, // Wikipedia infobox
  batteryCostUSD:1.09e9, mseCostUSD:4e6, setupHours:1,                              // FY2022 per battery, per PAC-3 MSE; "in less than an hour"
  radarBand:'C', radarGHz:[5.25,5.925], radarElements:5000, antennaTilt:67.5,       // >5,000 elements (Wikipedia); 5.25–5.925 GHz, 67.5° (Army Recognition)
  radarAircraftKm:100, radarTracks:100,                                              // up to 100 km vs aircraft; > 100 tracks (Army Recognition)
  ltamdsArray:[2.7,4.0], ltamdsYear:2017,                                            // MPQ-65A / LTAMDS front array 9 × 13 ft; LTAMDS selected Oct 2017
  launcherAz:110, launcherSlope:10, remoteKm:1,                                      // ±110° azimuth, 10° slope, up to 1 km by fibre / VHF (Army Recognition)
  launcherElev:38,                                                                   // fixed launch elevation (commonly cited, no official source found — 示意)
  eppKW:150, eppSets:2, eppHz:400, eppFuelGal:75, eppHours:8,                        // EPP-III: 2 × 150 kW, 400 Hz, 2 × 75 gal, > 8 h per engine
  amgMast:30.76,                                                                     // OE-349 AMG max height 100 ft 11 in
  hemtt:{L:8.92,W:2.44,H:2.85,wb:4.6},                                               // M983 tractor: 351 in, 96 in, 112 in, 181 in wheelbase
  load:{gemt:4,cri:16,mse:12},                                                       // M901 4 × PAC-2; M902 16 × PAC-3; M903 12 × MSE
  gemt:{L:5.31,D:.41,span:.84,kg:900,warhead:84,mach:5,ceilingKm:24,rangeKm:160},   // MIM-104 table (designation-systems), PAC-2 warhead 84 kg; 160 km max (Wikipedia infobox)
  cri:{L:5.2,D:.25,span:.51,kg:320,acm:180},                                         // PAC-3 table (designation-systems); 180 ACMs (L3Harris / Aerojet)
  mse:{L:5.2,D:.29,kg:375},                                                          // length per Lockheed / secondary sources; Ø 29 cm and mass are secondary estimates
  speedGemPlusKmh:5630, speedPac3Kmh:6170,                                           // Wikipedia infobox
  dhahran:{date:'1991-02-25',killed:28,hours:100,errS:.3433,shiftM:687,fix:'1991-02-26',bits:24,warn20pctHours:8} // GAO/IMTEC-92-26
});

// ---------------- 1991 Dhahran: the 24-bit clock ----------------
// Time is counted in 1/10 s ticks and multiplied by 0.1 held in a 24-bit fixed-point register (23 bits after the point
// in the GAO description of the chopped value). Every tick loses ≈ 9.5×10⁻⁸ s.
export const TICK=.1;
export const CHOP=Math.floor(.1*2**23)/2**23;           // 0.0999999046...
export const TICK_ERR=TICK-CHOP;                         // 9.5367e-8 s per tick
export const clockError=hours=>hours*3600/TICK*TICK_ERR; // s
// GAO's table pairs 0.3433 s with a 687 m gate shift, i.e. ≈ 2,000 m/s closing speed (由表反推).
export const GATE_V=PUBLIC.dhahran.shiftM/PUBLIC.dhahran.errS;
// Gate length chosen so the GAO footnote "after about 20 hours the target is outside the range gate" means a 50 % shift (示意).
export const GATE_LEN=2*GATE_V*clockError(20);
export function gateShift(hours,v=GATE_V){const e=clockError(hours),m=e*v;return {err:e,shift:m,frac:m/GATE_LEN,lost:m/GATE_LEN>=.5};}
export const GAO_TABLE=Object.freeze([[0,0,0],[1,.0034,7],[8,.0275,55],[20,.0687,137],[48,.1648,330],[72,.2472,494],[100,.3433,687]]);

// ---------------- radar ----------------
// Detection range ∝ σ^¼ (radar equation), anchored at 100 km for a 1 m² aircraft (示意 reference), within the ±60°
// search sector of a fixed array, and below the 4/3-earth radar horizon.
export const RADAR=Object.freeze({pos:[0,0,0],faceH:4.2,sector:60,R1:100000});
export const detectRange=sigma=>RADAR.R1*Math.pow(sigma,.25);
export const horizon=(hr,ht)=>4120*(Math.sqrt(Math.max(0,hr))+Math.sqrt(Math.max(0,ht)));
export const radarEye=()=>[RADAR.pos[0]+1.6,RADAR.faceH,RADAR.pos[2]];
export function visible(p,sigma){const e=radarEye(),d=sub(p,e),ground=Math.hypot(d[0],d[2]),az=Math.atan2(d[2],d[0])/DEG;
  const R=len(d);return {R,az,inSector:Math.abs(az)<=RADAR.sector,inRange:R<=detectRange(sigma),aboveHorizon:ground<=horizon(e[1],p[1])};}

// ---------------- threats (示意 kinematics) ----------------
// The defended asset sits 1.5 km behind the battery.
export const ASSET=[-1500,0,400];
const tbmV=1800,tbmG=45*DEG,TBM_T0=70;
export const THREATS=Object.freeze({
  tbm:{sigma:.5,label:tr('近程弹道导弹'),en:'Short-range ballistic missile',speed:tbmV,salvo:2},
  cruise:{sigma:.1,label:tr('巡航导弹'),en:'Cruise missile',speed:250,alt:40,salvo:1},
  aircraft:{sigma:3,label:tr('战斗机'),en:'Fighter aircraft',speed:260,alt:8000,salvo:1},
  drone:{sigma:.05,label:tr('单向攻击无人机'),en:'One-way attack drone',speed:50,alt:800,salvo:1}
});
// Target state at sim time t (s): {p, v}.
export function threatAt(kind,t){
  if(kind==='tbm'){const tau=TBM_T0-t,vh=tbmV*Math.cos(tbmG),vy=-tbmV*Math.sin(tbmG);   // backwards from impact
    const p=[ASSET[0]+vh*tau,-vy*tau-.5*G*tau*tau,ASSET[2]],v=[-vh,vy+G*tau,0];return {p:[p[0],Math.max(0,p[1]),p[2]],v};}
  if(kind==='cruise'){const s=[62000,40,-6000],d=norm(sub([ASSET[0],40,ASSET[2]],s)),T=len(sub([ASSET[0],40,ASSET[2]],s))/250;
    const tt=Math.min(t,T);let p=add(s,scale(d,250*tt));if(t>T)p=[p[0],Math.max(0,40-(t-T)*80),p[2]];return {p,v:scale(d,250)};}
  if(kind==='aircraft'){const s=[150000,8000,26000],v=[-250,0,-30];return {p:add(s,scale(v,t)),v};}
  const s=[54000,800,9000],d=norm(sub([ASSET[0],800,ASSET[2]],s));return {p:add(s,scale(d,50*t)),v:scale(d,50)};
}
export const threatEnd=kind=>kind==='tbm'?TBM_T0:kind==='cruise'?len(sub([ASSET[0],40,ASSET[2]],[62000,40,-6000]))/250+.5:kind==='aircraft'?470:len(sub([ASSET[0],800,ASSET[2]],[24000,800,6000]))/50;

// ---------------- interceptors (示意 propulsion / agility, public sizes) ----------------
export const INTERCEPTORS=Object.freeze({
  gemt:{title:'PAC-2 GEM-T',burns:[[0,11,165]],cdA:5e-5,amax:25*G,acm:0,lethal:12,rLaunch:90000,kill:tr('近炸破片'),killEn:'proximity blast-fragmentation',costM:4},
  mse:{title:'PAC-3 MSE',burns:[[0,7,215],[16,22,110]],cdA:6e-5,amax:32*G,acm:55*G,lethal:.6,rLaunch:45000,kill:tr('直接碰撞'),killEn:'hit-to-kill',costM:4}
});
export const PN=4;
const rho=h=>1.225*Math.exp(-Math.max(0,h)/8500);
// Launch station positions (battery layout below); engagements fire from the centre-front launcher.
export const FIRE_LAUNCHER=2;

// ---------------- vehicles (metres) ----------------
// Launcher: M903 on an M860 semi-trailer, front (+x) toward the tractor. The 2 × 2 rack hinges at the trailer rear and
// elevates to the fixed launch angle; the missiles leave over the tractor.
export const LAUNCHER=Object.freeze({
  trailer:{x0:-5.3,x1:4.6,deck:1.35,w:2.44},rack:{hinge:[-4.55,1.72],L:6.1,slot:.98,gap:.08,frame:.12},
  gen:{x0:2.35,x1:4.15,y1:2.95},tractor:{x0:3.3},canisterL:5.95
});
export const RACK_W=2*LAUNCHER.rack.slot+LAUNCHER.rack.gap+2*LAUNCHER.rack.frame;
export function rackAxis(elev){const e=elev*DEG,[hx,hy]=LAUNCHER.rack.hinge;return {hinge:[hx,hy],dir:[Math.cos(e),Math.sin(e)],top:[hx+Math.cos(e)*LAUNCHER.rack.L,hy+Math.sin(e)*LAUNCHER.rack.L]};}
// Slot cells: GEM-T 1 per slot; PAC-3 CRI 2 × 2 per slot; MSE 3 per slot (示意 arrangement); mixed: GEM-T below, MSE above.
export const LOADS=Object.freeze({
  mse:{title:'12 × PAC-3 MSE',slots:['mse','mse','mse','mse']},
  cri:{title:'16 × PAC-3',slots:['cri','cri','cri','cri']},
  gemt:{title:'4 × PAC-2 GEM-T',slots:['gemt','gemt','gemt','gemt']},
  mix:{title:'2 × GEM-T + 6 × MSE',slots:['gemt','gemt','mse','mse']}
});
export const PER_SLOT={gemt:1,cri:4,mse:3};
export const loadCount=k=>{const c={gemt:0,cri:0,mse:0};for(const s of LOADS[k].slots)c[s]+=PER_SLOT[s];return c;};
export function slotCells(kind){const s=LAUNCHER.rack.slot;
  if(kind==='gemt')return [{c:[0,0],d:.86}];
  if(kind==='cri')return [[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>({c:[a*s/4,b*s/4],d:s/2-.03}));
  return [[-.265,-.265],[.265,-.265],[0,.265]].map(c=>({c,d:.44}));}
// Radar: AN/MPQ-65 on an M860 trailer, antenna end (+x) toward the threat, tractor at −x.
export const RADAR_SET=Object.freeze({trailer:{x0:-4.2,x1:4.4,deck:1.3},shelter:{x0:-3.0,x1:3.3,y1:3.75,w:2.4},
  antenna:{hinge:[2.95,3.75],W:2.9,H:4.0,t:.32},main:{d:2.44,c:2.15},tvm:{d:.56,c:[-.95,.62]},iff:{w:1.9,h:.34,c:3.68}});
export function antennaFrame(tilt){const a=tilt*DEG,[hx,hy]=RADAR_SET.antenna.hinge;
  // stowed (tilt 0): panel lies on the shelter roof, face up; erected: rotated about the rear-top hinge so the face looks +x and up.
  const up=[-Math.cos(a),Math.sin(a)],n=[Math.sin(a),Math.cos(a)];return {hinge:[hx,hy],up,n,top:[hx+up[0]*RADAR_SET.antenna.H,hy+up[1]*RADAR_SET.antenna.H],boresightElev:90-tilt};}

// ---------------- battery layout (distances compressed — real launchers stand up to 1 km away) ----------------
export const BATTERY=Object.freeze({
  radar:{p:[0,0,0],yaw:0},
  ecs:{p:[-58,0,30],yaw:Math.PI},epp:{p:[-78,0,48],yaw:Math.PI},amg:{p:[-70,0,-34],yaw:Math.PI},gmt:{p:[-110,0,-72],yaw:Math.PI*.85},
  launchers:[[118,-112],[150,-50],[165,15],[150,80],[115,138],[75,182]].map(([x,z])=>({p:[x,0,z],yaw:0}))
});
// Footprint rectangle half sizes for each vehicle kind (for the no-overlap check), along its own x/z.
export const FOOT=Object.freeze({launcher:[11.2,2.4],radar:[11.5,2.6],ecs:[4.8,1.4],epp:[5.2,1.4],amg:[4.8,1.4],gmt:[5.2,1.4]});
export const launcherPos=i=>BATTERY.launchers[i].p;
export function muzzleWorld(i,elev=PUBLIC.launcherElev){const {top,dir}=rackAxis(elev),p=launcherPos(i);return {p:[p[0]+top[0]+dir[0]*.05,top[1],p[2]],dir:[dir[0],dir[1],0]};}

// ---------------- engagement simulation ----------------
const simCache=new Map();
export const REACTION=6;                                 // s from first detection to launch (IFF, track, decision; 示意)
export function engage({threat='tbm',interceptor='mse',reaction=REACTION,salvo=null,launcher=FIRE_LAUNCHER}={}){
  const key=[threat,interceptor,reaction,salvo,launcher].join();if(simCache.has(key))return simCache.get(key);
  const TH=THREATS[threat],I=INTERCEPTORS[interceptor],tEnd=threatEnd(threat),n=salvo??TH.salvo;
  // first detection: inside the sector, inside the σ^¼ range and above the horizon
  let tDet=null;for(let t=0;t<=tEnd;t+=.05){const v=visible(threatAt(threat,t).p,TH.sigma);if(v.inSector&&v.inRange&&v.aboveHorizon){tDet=t;break;}}
  const out={threat,interceptor,tDet,tEnd,missiles:[],events:{},target:[],ok:false};
  if(tDet===null){out.events={tDet:null,tLaunch:null,tInt:tEnd};out.target=sampleThreat(threat,0,tEnd);simCache.set(key,out);return out;}
  // launch window: the earliest time (after the reaction time, target inside the interceptor's launch range) whose
  // fly-out reaches the target; if none does, fire at the first opportunity anyway (and miss).
  let tL0=null,first=null;
  for(let t=tDet+reaction,tries=0;t<tEnd-1&&tries<14;t+=2){if(len(sub(threatAt(threat,t).p,radarEye()))>I.rLaunch)continue;
    if(first===null)first=t;tries++;if(flyout(threat,I,t,launcher,null).hit){tL0=t;break;}}
  tL0=tL0??first??tDet+reaction;let killedAt=null,killPoint=null;
  for(let k=0;k<n;k++){const m=flyout(threat,I,tL0+k*1.6,launcher,killedAt);out.missiles.push(m);
    if(m.hit&&(killedAt===null||m.tHit<killedAt)){killedAt=m.tHit;killPoint=m.point;}}
  const tInt=killedAt??Math.min(tEnd,Math.max(...out.missiles.map(m=>m.tEnd)));
  out.ok=killedAt!==null;out.events={tDet,tLaunch:tL0,tInt,tTrack:tDet+reaction*.55};
  out.point=killPoint??out.missiles[0].cpaPoint;out.miss=Math.min(...out.missiles.map(m=>m.miss));
  out.altKm=out.point[1]/1000;out.rangeKm=Math.hypot(out.point[0],out.point[2])/1000;
  const tt=threatAt(threat,tInt).v,mm=out.missiles.find(m=>m.hit)||out.missiles[0];out.closing=len(sub(tt,mm.vAt(tInt)));
  out.target=sampleThreat(threat,0,out.ok?tInt:tEnd);out.detKm=len(sub(threatAt(threat,tDet).p,radarEye()))/1000;
  out.reason=out.ok?'hit':(tL0>=tEnd-4||out.point[1]<500)?'late':out.miss<200?'miss':'reach';
  simCache.set(key,out);return out;
}
function sampleThreat(kind,t0,t1){const pts=[];const n=Math.max(2,Math.ceil((t1-t0)/.25));for(let i=0;i<=n;i++){const t=lerp(t0,t1,i/n);pts.push([t,...threatAt(kind,t).p]);}return pts;}
// One interceptor: launch from the station's muzzle along the rack, 1.2 s straight, then true proportional navigation
// with gravity compensation, lateral acceleration limited (plus the ACM divert in the last 0.6 s for PAC-3).
function flyout(threat,I,tL,launcher,killedAt){
  const mz=muzzleWorld(launcher);let p=[...mz.p],v=scale(norm([mz.dir[0],mz.dir[1],0]),35),t=tL;
  const path=[[t,...p,0]],dtFar=.01;let miss=Infinity,cpa=null,hit=false,tHit=null,tE=t,stopped=false;
  const burnA=tt=>{const s=tt-tL;for(const [a,b,acc] of I.burns)if(s>=a&&s<b)return acc;return 0;};
  while(t<tL+90){const tg=threatAt(threat,t);if(killedAt!==null&&t>killedAt+.05){stopped=true;break;}
    const r=sub(tg.p,p),R=len(r);if(threat!=='aircraft'&&tg.p[1]<=0.5&&t>tL+1){break;}
    const dt=R<6000?.0025:dtFar;
    const vr=sub(tg.v,v),Vc=-dot(r,vr)/R,omega=scale(cross(r,vr),1/(R*R));
    let ac=[0,0,0];const sp=len(v),vh=scale(v,1/sp);
    if(t-tL>1.2){ac=scale(cross(omega,scale(r,1/R)),PN*Math.max(Vc,200));ac=add(ac,[0,G,0]);
      ac=sub(ac,scale(vh,dot(ac,vh)));const tgo=R/Math.max(Vc,1),amax=I.amax+(tgo<.6?I.acm:0);const am=len(ac);if(am>amax)ac=scale(ac,amax/am);}
    const th=burnA(t),dragA=.5*rho(p[1])*sp*sp*I.cdA;
    const a=add(add(ac,scale(vh,th-dragA)),[0,-G,0]);
    const v1=add(v,scale(a,dt)),p1=add(p,scale(add(v,v1),dt/2));
    // closest approach within the step (relative motion linear over dt)
    const tg1=threatAt(threat,t+dt),r0=sub(tg.p,p),r1=sub(tg1.p,p1),dr=sub(r1,r0),dd=dot(dr,dr),u=dd>0?clamp(-dot(r0,dr)/dd):0,cp=add(r0,scale(dr,u)),cd=len(cp);
    if(cd<miss){miss=cd;cpa=add(p,scale(sub(p1,p),u));tHit=t+u*dt;}
    p=p1;v=v1;t+=dt;if(path.length===0||t-path[path.length-1][0]>=.05)path.push([t,...p,th>0?1:0]);
    if(cd<=I.lethal){hit=true;tE=tHit;break;}
    if(miss<5000&&dot(r1,sub(tg1.v,v))>0&&R<miss+400){break;}   // passed the target and opening
    if(p[1]<0){break;}tE=t;}
  path.push([t,...p,0]);
  const vAt=tt=>{let i=path.findIndex(q=>q[0]>=tt);if(i<=0)i=Math.max(1,path.length-1);const a=path[i-1],b=path[i];return scale(sub(b.slice(1,4),a.slice(1,4)),1/Math.max(1e-6,b[0]-a[0]));};
  return {tL,path,hit,tHit:hit?tHit:null,miss,point:cpa,cpaPoint:cpa,tEnd:hit?tHit:tE,stopped,vAt,burnEnd:tL+Math.max(...I.burns.map(b=>b[1]))};
}
// Position of an interceptor at sim time t (linear between stored samples); null before launch / after its end.
export function missileAt(m,t){if(t<m.tL||t>m.path.at(-1)[0])return null;let lo=0,hi=m.path.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(m.path[mid][0]<=t)lo=mid;else hi=mid;}
  const a=m.path[lo],b=m.path[hi],u=b[0]>a[0]?(t-a[0])/(b[0]-a[0]):0;return {p:mix(a.slice(1,4),b.slice(1,4),u),v:scale(sub(b.slice(1,4),a.slice(1,4)),1/Math.max(1e-6,b[0]-a[0])),burn:a[4]>0,i:lo};}

// ---------------- systems (parts index) ----------------
export const SYSTEMS={
  radar:{n:'01',title:tr('AN/MPQ-65 雷达'),en:'Radar set',tag:tr('有依据 · 外形按实拍'),text:tr('整个火力单元的眼睛。一块竖起 67.5° 的相控阵天线，5,000 多个移相单元，不用转动就能把波束在几微秒内指向扇区里任何方向：搜索、跟踪、识别敌我，还要给飞出去的导弹发指令。'),basis:tr('C 波段、5,000 多个单元、67.5° 竖起角有依据；阵面上各子阵的位置与尺寸按照片示意。')},
  ecs:{n:'02',title:tr('交战控制站 ECS'),en:'Engagement Control Station',tag:tr('有依据 · 内部示意'),text:tr('全连唯一有人值守的车：一个装在 5 吨卡车上的方舱，里面是武器控制计算机和操作台。它决定打不打、用哪辆发射车、打几发，再通过光纤或电台把命令传给发射车。'),basis:tr('“唯一有人值守”、方舱装在 5 吨卡车上、两台外挂空调有依据；内部布置为示意。')},
  epp:{n:'03',title:tr('电源车 EPP-III'),en:'Electric Power Plant',tag:tr('有依据'),text:tr('一辆 HEMTT 上装两台 150 kW、400 Hz 的柴油发电机，给雷达和交战控制站供电。两个 75 加仑油箱，一台发动机满负荷能跑 8 小时以上。'),basis:tr('2 × 150 kW、400 Hz、2 × 75 加仑、8 小时以上按 Army Recognition 与野战手册转述；外形为示意。')},
  amg:{n:'04',title:tr('天线桅杆车 AMG'),en:'Antenna Mast Group',tag:tr('有依据 · 外形示意'),text:tr('把四面天线（两对）举到离地最高约 30.8 米，和营指挥所、相邻连队组网，交换空情和命令。'),basis:tr('四面天线、最高 100 英尺 11 英寸有依据；天线形状为示意。')},
  launcher:{n:'05',title:tr('M903 发射站'),en:'Launching Station',tag:tr('有依据 · 尺寸部分估算'),text:tr('一个能自己发电、被远程遥控的发射架，装在 M860 半挂车上。四个装填位可以装 4 枚 GEM-T、16 枚 PAC-3 或 12 枚 PAC-3 MSE，也能混装。发射时架子抬到固定角度，导弹从筒里直接点火飞出。'),basis:tr('装弹数量、±110° 方位、10° 坡度、1 km 遥控距离有依据；固定发射角 38° 为常见说法；尺寸按照片估算。')},
  tractor:{n:'06',title:tr('M983 HEMTT 牵引车'),en:'HEMTT tractor',tag:tr('有依据'),text:tr('8×8 重型越野牵引车，拖着雷达或发射车行军。到位后可以留在原地，也可以脱开开走。'),basis:tr('长 8.92 m、宽 2.44 m、高 2.85 m、轴距 4.6 m 按 Oshkosh 资料；细节为示意。')},
  gmt:{n:'07',title:tr('导弹运输车 GMT'),en:'Guided Missile Transporter',tag:tr('有依据 · 外形示意'),text:tr('一辆带吊车的 HEMTT，拉着备用的导弹筒。打空的装填位整组吊下，换上新的一组。'),basis:tr('M985 HEMTT 带 Hiab 吊车按 Wikipedia；吊装过程为示意。')},
  gemt:{n:'08',title:tr('PAC-2 GEM-T 导弹'),en:'MIM-104E GEM-T',tag:tr('有依据 · 内部示意'),text:tr('老一代的“大个子”：长 5.31 米、直径 41 厘米、约 900 公斤。靠雷达指令飞到目标附近，最后用“经导弹跟踪”（TVM）修正，近炸引信引爆 84 公斤破片战斗部。射程远，对飞机最有效。'),basis:tr('长度、直径、重量、战斗部质量按 designation-systems；GEM-T 的内部布置为示意。')},
  mse:{n:'09',title:tr('PAC-3 MSE 导弹'),en:'PAC-3 Missile Segment Enhancement',tag:tr('有依据 · 内部示意'),text:tr('细长得多的新一代：直径约 29 厘米、两段脉冲发动机。头部有 Ka 波段主动雷达导引头，后面一圈 180 个小姿控发动机，最后一刻把弹体“推”到目标身上——直接撞毁，不靠爆炸。'),basis:tr('两段脉冲、Ka 波段导引头、180 个姿控发动机、直接碰撞按 Lockheed Martin、L3Harris 与 CSIS；直径和重量为二手资料估计。')}
};
export const PART_KEYS=Object.keys(SYSTEMS);
export const LAUNCHER_KEYS=['launcher','tractor','gmt'],MISSILE_KEYS=['gemt','mse'],SITE_KEYS=['radar','ecs','epp','amg'];

// ---------------- modes ----------------
export const MODES={
  battery:{title:tr('阵地'),en:'FIRE UNIT',duration:20,phases:[tr('一个爱国者火力单元'),tr('AN/MPQ-65 雷达'),tr('交战控制站：全连唯一有人的车'),tr('电源与通信'),tr('六辆发射车')],cuts:[.2,.4,.6,.8],text:tr('一个爱国者“连”就是一个火力单元：一部雷达、一个交战控制站、一辆电源车、一辆天线桅杆车和几辆发射车，再加上运弹车。全连约 90 人，但只有交战控制站里有人值守，发射车都是遥控的。')},
  emplace:{title:tr('部署'),en:'EMPLACE',duration:22,phases:[tr('行军：牵引车拖着雷达和发射车'),tr('到位：放下支腿、调平'),tr('雷达天线竖起到 67.5°'),tr('发射架抬起，指向威胁方向'),tr('导弹运输车换上新的一组')],cuts:[.22,.4,.58,.74],text:tr('从行军到能打，一个连不到一小时。车停到位，支腿放下把拖车调平（坡度不超过 10°），雷达天线从车顶竖起来，发射架抬到发射角；打空了，运弹车用吊车整组换装。')},
  launcher:{title:tr('发射车'),en:'LAUNCHER',duration:14,phases:[tr('M903 发射站'),tr('拆开：牵引车、拖车、电源、发射架'),tr('四个装填位'),tr('导弹装在筒里')],cuts:[.22,.52,.78],text:tr('发射站本身不需要人：拖车前部的发电机和电子箱给它供电，交战控制站通过光纤或电台下命令。四个装填位可以装不同的导弹筒——切换上面的装填方式试试。')},
  radar:{title:tr('雷达'),en:'RADAR',duration:18,phases:[tr('一块不会转的天线'),tr('搜索：波束在扇区里跳'),tr('跟踪：同时盯住上百个目标'),tr('给飞出去的导弹发指令')],cuts:[.24,.5,.74],text:tr('天线不转，波束靠 5,000 多个移相器改变相位来“转”：每次只照一个方向，几微秒后换下一个。搜索、跟踪、敌我识别和导弹上行指令轮流使用同一块阵面。')},
  missile:{title:tr('导弹'),en:'INTERCEPTORS',duration:16,phases:[tr('两代拦截弹'),tr('拆开 GEM-T：靠爆炸'),tr('拆开 PAC-3 MSE：靠撞'),tr('180 个姿控发动机')],cuts:[.24,.5,.76],text:tr('GEM-T 粗而重，带 84 公斤破片战斗部，在目标附近爆炸；PAC-3 MSE 细而灵活，靠 Ka 波段导引头和头部一圈小火箭把自己直接撞上去。勾选“剖开一半”看里面。')},
  engage:{title:tr('拦截'),en:'ENGAGEMENT',duration:26,phases:[tr('目标来袭'),tr('雷达发现'),tr('识别与跟踪'),tr('发射'),tr('中段：雷达指令制导'),tr('末段：导弹自己寻的'),tr('命中')],cuts:[],text:tr('完整的杀伤链：雷达发现 → 敌我识别 → 建立跟踪 → 交战控制站选发射车 → 导弹点火出筒 → 雷达上行指令把它带到目标附近 → 导引头接手 → 命中。换一个目标或导弹，整条链重新计算。')},
  dhahran:{title:tr('1991 教训'),en:'DHAHRAN 1991',duration:20,phases:[tr('连续开机 100 小时'),tr('雷达发现一枚飞毛腿'),tr('预测下一次该往哪看'),tr('窗口偏了 687 米'),tr('目标不在窗口里：没有发射')],cuts:[.2,.4,.6,.8],text:tr('1991 年 2 月 25 日，沙特达兰的一个爱国者连已经连续开机 100 多小时。系统时钟用 24 位寄存器存 0.1 秒，每走一下少算一点点；100 小时累积 0.34 秒，雷达去错了地方找目标。飞毛腿击中美军营房，28 人死亡。')},
  compare:{title:tr('对比'),en:'COMPARE',duration:12,phases:[tr('同一比例'),tr('爱国者家族'),tr('其他拦截弹')],cuts:[.34,.67],text:tr('同一比例摆开：爱国者的两代拦截弹，和萨德、标准-6、紫菀-30、塔米尔、48N6 放在一起。')}
};
export const PARAMS=Object.freeze({threat:'tbm',interceptor:'mse',load:'mse'});

// Engagement time mapping: progress p → sim time (slow motion around launch and intercept).
export function engageKnots(sim){const e=sim.events;
  if(e.tDet===null)return [[0,0],[1,sim.tEnd]];
  const tI=e.tInt,tL=e.tLaunch;return [[0,Math.max(0,e.tDet-7)],[.14,e.tDet],[.3,tL-.6],[.44,tL+3],[.74,Math.max(tL+3.5,tI-1.6)],[.93,tI],[1,tI+2.5]];}
export function engageTime(sim,p){const k=engageKnots(sim);let i=0;while(i<k.length-2&&p>=k[i+1][0])i++;const [p0,t0]=k[i],[p1,t1]=k[i+1];return lerp(t0,t1,clamp((p-p0)/(p1-p0)));}
export function engageCuts(sim){const k=engageKnots(sim);return k.length<7?[.2,.4,.5,.6,.8,.95]:[k[1][0],(k[1][0]+k[2][0])/2,k[2][0],k[3][0],k[4][0],k[5][0]];}

// ---------------- sample(): the pose of every mode at progress p ----------------
export function sample(mode,p,params=PARAMS){
  p=clamp(p);const m=MODES[mode];
  if(mode==='engage'){const sim=engage({threat:params.threat,interceptor:params.interceptor}),cuts=engageCuts(sim),t=engageTime(sim,p);
    const tg=threatAt(params.threat,t),alive=!(sim.ok&&t>sim.events.tInt),ms=sim.missiles.map(mm=>missileAt(mm,t));
    const e=sim.events,det=e.tDet!==null&&t>=e.tDet,trk=det&&t>=e.tTrack,launched=e.tLaunch!==null&&t>=e.tLaunch;
    const seeker=launched&&ms.some(x=>x&&len(sub(tg.p,x.p))<8000);
    let phase=phaseAt(p,cuts);if(e.tDet===null)phase=0;
    return {mode,p,phase,cuts,t,sim,target:tg,alive,missiles:ms,det,trk,launched,seeker,boom:sim.ok?clamp((t-e.tInt)/2.5):0,elev:PUBLIC.launcherElev,tilt:PUBLIC.antennaTilt};}
  const phase=phaseAt(p,m.cuts);
  if(mode==='battery')return {mode,p,phase,elev:PUBLIC.launcherElev,tilt:PUBLIC.antennaTilt,mast:1};
  if(mode==='emplace'){const drive=1-smooth(.02,.22,p),legs=smooth(.24,.38,p),tilt=PUBLIC.antennaTilt*smooth(.42,.56,p),elev=PUBLIC.launcherElev*smooth(.6,.72,p),slew=0;
    const reload=smooth(.76,1,p);return {mode,p,phase,drive,legs,tilt,elev,reload,mast:smooth(.3,.6,p),slew};}
  if(mode==='launcher'){const explode=smooth(.24,.5,p)*(1-smooth(.8,.95,p)*.35);return {mode,p,phase,explode,elev:lerp(PUBLIC.launcherElev,0,smooth(.0,.2,p)*(1-smooth(.52,.78,p))),labels:smooth(.3,.45,p),cutCan:smooth(.8,.92,p)};}
  if(mode==='radar'){const t=p*m.duration;return {mode,p,phase,tilt:PUBLIC.antennaTilt,t,search:phase===1?1:0,beams:phase>=2?1:0,uplink:phase===3?1:0,
      beamAz:Math.sin(t*7.3)*55,beamEl:5+((Math.floor(t*9)%5)*7)};}
  if(mode==='missile'){return {mode,p,phase,explodeG:smooth(.26,.45,p)*(1-smooth(.5,.6,p)),explodeM:smooth(.52,.7,p)*(1-smooth(.76,.86,p)),acm:smooth(.78,.82,p)*(1-smooth(.96,1,p)),labels:1,t:p*m.duration};}
  if(mode==='dhahran'){const hours=PUBLIC.dhahran.hours*smooth(0,.18,p),g=gateShift(hours),scud=smooth(.2,.95,p);
    return {mode,p,phase,hours,err:g.err,shift:g.shift*smooth(.6,.75,p),frac:g.frac,scud,gate:smooth(.42,.5,p),lost:p>=.8,tilt:PUBLIC.antennaTilt,elev:PUBLIC.launcherElev};}
  return {mode,p,phase,spin:p};
}

// ---------------- comparison (public sizes; differing sources noted in REFERENCES) ----------------
export const FLEET=Object.freeze([
  {id:'gemt',name:'PAC-2 GEM-T',L:5.31,D:.41,kg:900,kill:tr('破片'),who:tr('美国'),est:false,color:0xe9e6dc},
  {id:'cri',name:'PAC-3 CRI',L:5.2,D:.25,kg:320,kill:tr('碰撞'),who:tr('美国'),est:false,color:0xe9e6dc},
  {id:'mse',name:'PAC-3 MSE',L:5.2,D:.29,kg:375,kill:tr('碰撞'),who:tr('美国'),est:true,color:0xe9e6dc},
  {id:'thaad',name:'THAAD',L:6.17,D:.34,kg:900,kill:tr('碰撞'),who:tr('美国'),est:false,color:0xd8d2c0},
  {id:'sm6',name:'SM-6',L:6.55,D:.53,kg:1500,kill:tr('破片'),who:tr('美国'),est:false,color:0xf0f0ee},
  {id:'aster',name:'Aster 30',L:4.9,D:.18,kg:450,kill:tr('破片'),who:tr('法 / 意'),est:false,color:0xf2f2ef},
  {id:'tamir',name:'Tamir',L:3,D:.16,kg:90,kill:tr('破片'),who:tr('以色列'),est:true,color:0xe8e8e2},
  {id:'48n6',name:'48N6',L:7.5,D:.515,kg:1800,kill:tr('破片'),who:tr('俄罗斯'),est:true,color:0xbfc7a8}
]);
export const CMP_GAP=1.6;
