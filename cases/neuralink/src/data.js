import { tr } from './i18n.js';
// Pure model for the Neuralink case: public figures, the N1 stack, the head and implant site,
// thread-site planning, the R1 surgery timeline, needle insertion, the neural decoder and Webgrid,
// the data budget and the device comparison. No Three.js or DOM — the page, readouts and tests all call these.
export const TAU=Math.PI*2, DEG=Math.PI/180;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const len=a=>Math.hypot(a[0],a[1],a[2]);
export const norm=a=>scale(a,1/len(a));
// Deterministic pseudo-random numbers (mulberry32) so every sample and test is repeatable.
export function rng(seed){let a=seed>>>0;return ()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
export const hash=(i,s=0)=>rng(i*2654435761+s*40503+7)();

// Public figures. Each one is traced in REFERENCES.md.
export const PUBLIC=Object.freeze({
  electrodes:1024, threads:64,              // Neuralink PRIME update (2024-04): 1,024 electrodes on 64 threads
  implantD:23, implantH:8,                  // mm — PRIME study materials / 2020 Link: 23 mm × 8 mm
  quarterD:24.26,                           // mm — US quarter, the official size comparison
  threadThick:[4,6], threadWidth:[5,50], threadLen:20, // µm, µm, mm — 2019 white paper
  needleStock:40, needleTip:24, pincher:50,  // µm — 2019 white paper (tungsten-rhenium needle)
  adcHz:19300, adcBits:10, ampsPerAsic:256, uWperAmp:5.2, mWperAsic:6, // 2019 white paper ASIC
  threadGapMin:.3,                          // mm between threads — 2019 white paper (>300 µm)
  yield2019:.456,                           // spiking yield, 2019 white paper (45.6 %)
  robot2019PerMin:6,                        // threads per minute, auto mode, 2019 white paper
  robotOldS:17, robotNewS:1.5,              // s per thread, earlier vs next-gen robot (company figures, via press)
  bleMbps:2,                                // Bluetooth LE 2M PHY air rate (Bluetooth 5 spec)
  bpsMouse:[8,10], bpsNoland:8, bpsNick:10, bpsRecord:11.32, // Neuralink updates 2024-04, 2026-01, 2026-10
  wpm:40,                                   // typing with ten mapped fingers, Neuralink 2026-01
  retractNoland:.85, depthNoland:[3,5], depthNext:8, // Arbaugh via Scientific American (mm)
  participants:21,                          // enrolled worldwide, Neuralink 2026-01
  nextElectrodes:3000,                      // roadmap: "from 1000 to 3000 electrodes", Neuralink 2026-01
  hairUm:75, rbcUm:8, somaUm:20             // typical sizes for the scale comparison (示意)
});
export const RAW_MBPS=PUBLIC.electrodes*PUBLIC.adcHz*PUBLIC.adcBits/1e6; // all channels digitised at full rate
export const asicCount=(ch=PUBLIC.electrodes)=>Math.ceil(ch/PUBLIC.ampsPerAsic);
export const asicPowerMW=(ch=PUBLIC.electrodes)=>asicCount(ch)*PUBLIC.mWperAsic;

// ---------------- the N1 stack (mm, z up from the bottom face) ----------------
// Layer order and appearance follow Neuralink's official exploded view; inner dimensions are inferred.
export const N1=Object.freeze({
  R:PUBLIC.implantD/2, H:PUBLIC.implantH, earR:14.2, earHole:.9,
  base:{r:11.2,z0:0,z1:.7},                 // enclosure (bottom)
  ribbon:{z:.95,w:5.2},                     // thread ribbon leaves through the side gap
  pcb:{r:8.6,z0:1.25,z1:2.05},              // signal processing electronics
  battery:{r:8.8,z0:2.2,z1:4.7},            // battery, power electronics and antenna
  coil:{r:9.3,z0:4.85,z1:7.35},             // charging coil and ferrite shield
  cap:{r:11.5,skirtR:10.4,z0:1.05,flange:5.0,z1:8}, // enclosure (top), clear polymer with four ears
  chips:[[-3.6,2.2,3.2,3.2],[2.6,2.6,3.6,3.6],[-3.2,-3.0,2.6,2.2],[2.8,-2.8,3.0,2.4],[0,-.2,1.8,1.4]] // [x,y,w,h] on the PCB (示意)
});
export const STACK=['cap','coil','battery','pcb','threads','base'];
export const SYSTEMS={
  cap:{n:'01',title:tr('上壳与耳片'),en:'ENCLOSURE · TOP',tag:tr('外壳 · 有依据'),text:tr('透明的高分子外壳把电子件整个封起来，四只带孔的耳片用骨螺钉固定在颅骨圆孔边缘。透过它能看到下面黑色线圈上的标识。'),basis:tr('外形、透明材质、四只耳片按官方实物照片与爆炸图；壁厚与耳片尺寸为推测。')},
  coil:{n:'02',title:tr('充电线圈与铁氧体'),en:'CHARGING COIL · FERRITE',tag:tr('无线充电 · 有依据'),text:tr('最上面一层是感应充电线圈，头皮外的充电器隔着皮肤给它送电；下面的铁氧体片把磁场挡住，免得干扰电路。'),basis:tr('层次与功能按官方爆炸图；线圈匝数与尺寸为示意。')},
  battery:{n:'03',title:tr('电池、电源与天线'),en:'BATTERY · POWER · ANTENNA',tag:tr('供电与通信 · 有依据'),text:tr('一枚纽扣式电池和电源管理电路围在金属环里，环上带蓝牙天线，把压缩后的神经数据发给手机或电脑。'),basis:tr('层次按官方爆炸图；电池容量官方未公布，续航说法不一（见下方）。')},
  pcb:{n:'04',title:tr('信号处理电路'),en:'SIGNAL PROCESSING',tag:tr('放大 · 数字化 · 检测尖峰'),text:tr('1,024 路信号在这里被放大、数字化，再由芯片当场挑出神经元的“尖峰”，只把尖峰计数发出去——否则蓝牙根本传不动。'),basis:tr('2019 年白皮书：每片 ASIC 256 路放大器、19.3 kHz、10 位；N1 的芯片数量与布局为推测。')},
  threads:{n:'05',title:tr('64 根电极线'),en:'64 THREADS · 1,024 ELECTRODES',tag:tr('电极 · 有依据'),text:tr('一条薄膜带子从侧面伸出，分成 64 根比头发细得多的电极线，每根上有 16 个电极，一共 1,024 个。它们柔软到手没法拿，只能让机器人一根根插。'),basis:tr('64 根、1,024 个有依据；每根 16 个由总数相除；线宽、长度按 2019 年白皮书；电极间距为示意。')},
  base:{n:'06',title:tr('下壳'),en:'ENCLOSURE · BOTTOM',tag:tr('密封 · 有依据'),text:tr('底板把电子件从下面封住，朝向大脑。整个植入体装进颅骨上取下的圆孔里，和颅骨表面齐平，头皮缝合后外面看不出来。'),basis:tr('形状按官方爆炸图；“装进颅骨圆孔、头皮缝合后看不见”按官方博客。')}
};
// Explode offsets (mm, along the stack axis) — the official exploded view spaces the six layers evenly.
export const EXPLODE={cap:34,coil:22,battery:11,pcb:0,threads:-9,base:-22};

// ---------------- head and implant site (metres; y up, face toward +z, subject's left = +x) ----------------
// Brain and skull are ellipsoids for placement; the drawn brain adds folds on top (示意).
export const HEAD=Object.freeze({
  brain:{c:[0,0,0],r:[.068,.058,.084]},     // typical adult brain ≈ 136 × 167 mm (示意)
  csf:.003, skull:.0065, scalp:.006,
  // precentral-gyrus hand knob on the left hemisphere, a little in front of the central sulcus (示意 position)
  siteDir:[.47,.88,.04]
});
export const ellipsoidPoint=(e,dir)=>{const d=norm(dir),k=1/Math.sqrt((d[0]/e.r[0])**2+(d[1]/e.r[1])**2+(d[2]/e.r[2])**2);return add(e.c,scale(d,k));};
export const ellipsoidNormal=(e,p)=>norm([(p[0]-e.c[0])/e.r[0]**2,(p[1]-e.c[1])/e.r[1]**2,(p[2]-e.c[2])/e.r[2]**2]);
export const grow=(e,d)=>({c:e.c,r:e.r.map(v=>v+d)});
export const LAYERS={brain:HEAD.brain,skullIn:grow(HEAD.brain,HEAD.csf),skullOut:grow(HEAD.brain,HEAD.csf+HEAD.skull),scalp:grow(HEAD.brain,HEAD.csf+HEAD.skull+HEAD.scalp)};
// Where the implant sits: centred on the skull's outer surface along the site direction, axis = surface normal.
export function implantSite(){
  const top=ellipsoidPoint(LAYERS.skullOut,HEAD.siteDir),n=ellipsoidNormal(LAYERS.skullOut,top);
  const cortex=ellipsoidPoint(LAYERS.brain,HEAD.siteDir);
  const bottom=sub(top,scale(n,PUBLIC.implantH/1000));
  return {top,n,cortex,bottom,gap:dot(sub(bottom,cortex),n)}; // gap: implant bottom to cortex along the axis
}

// ---------------- thread sites on the cortical surface (mm, in the plane of the craniectomy) ----------------
// Surface vessels cross the window; sites sit on a hex grid, keep clear of every vessel and of each other.
export const VESSELS=Object.freeze([
  {kind:'vein',r:.42,pts:[[-9,-3.6],[-4,-2.4],[0,-3.2],[4.5,-1.8],[9,-2.6]]},
  {kind:'artery',r:.22,pts:[[-6.5,8],[-4.2,4],[-3.4,.6],[-4.6,-3.2],[-3.6,-8]]},
  {kind:'artery',r:.18,pts:[[8,6.2],[4.6,3.6],[2.2,4.4],[-.6,2.2],[-4.2,4]]},
  {kind:'vein',r:.3,pts:[[3.4,-8],[3.1,-4.6],[4.5,-1.8]]},
  {kind:'artery',r:.14,pts:[[1.2,8],[1.6,5.6],[2.2,4.4]]}
]);
export const SITES_CFG=Object.freeze({zone:5.4,pitch:.86,clear:.15,window:PUBLIC.implantD/2});
function segDist(p,a,b){const ab=[b[0]-a[0],b[1]-a[1]],t=clamp(((p[0]-a[0])*ab[0]+(p[1]-a[1])*ab[1])/(ab[0]**2+ab[1]**2));return Math.hypot(p[0]-a[0]-ab[0]*t,p[1]-a[1]-ab[1]*t);}
// Clearance from point p (mm) to the nearest vessel wall.
export function vesselClearance(p){let best=Infinity;for(const v of VESSELS)for(let i=1;i<v.pts.length;i++)best=Math.min(best,segDist(p,v.pts[i-1],v.pts[i])-v.r);return best;}
export const SITES=(()=>{
  const {zone,pitch,clear}=SITES_CFG,cand=[];
  for(let j=-12;j<=12;j++)for(let i=-12;i<=12;i++){const p=[(i+(j&1)*.5)*pitch,j*pitch*Math.sqrt(3)/2];if(Math.hypot(...p)<=zone&&vesselClearance(p)>=clear)cand.push(p);}
  cand.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b)||a[1]-b[1]||a[0]-b[0]);
  const pick=cand.slice(0,PUBLIC.threads);
  // serpentine order by row keeps the robot's moves short
  pick.sort((a,b)=>Math.round(a[1]/pitch*1.2)-Math.round(b[1]/pitch*1.2)||(Math.round(a[1]/pitch*1.2)&1?b[0]-a[0]:a[0]-b[0]));
  return Object.freeze(pick.map(p=>Object.freeze(p)));
})();
export const minSiteGap=()=>{let m=Infinity;for(let i=0;i<SITES.length;i++)for(let j=0;j<i;j++)m=Math.min(m,Math.hypot(SITES[i][0]-SITES[j][0],SITES[i][1]-SITES[j][1]));return m;};

// ---------------- threads and electrodes (mm along the thread from its tip) ----------------
export const THREAD=Object.freeze({perThread:PUBLIC.electrodes/PUBLIC.threads,pitch:.2,first:.12,width:.024,thick:.005,loop:[.016,.05],depth:4});
export const electrodeDepths=()=>Array.from({length:THREAD.perThread},(_,i)=>THREAD.depth-THREAD.first-i*THREAD.pitch);

// ---------------- R1 robot (metres) ----------------
// Silhouette from the 2020 photo and the 2023 official render; joint layout and travel are 示意.
export const R1=Object.freeze({height:2.05,base:[.64,.92,1.06],column:[.3,.98,.32],armY:1.52,reach:.46,head:[.3,.27,.32]});
export const PATIENT=Object.freeze({siteY:1.2,headX:-.17,headZ:.06});

// ---------------- motion modes ----------------
export const MODES={
  exterior:{title:tr('头里的硬币'),en:'IN THE SKULL',duration:10,phases:[tr('从外面看不出来'),tr('透过头皮：一枚硬币大小的植入体'),tr('透过颅骨：它嵌在颅骨的圆孔里'),tr('64 根电极线伸进运动皮层'),tr('隔着头皮充电，用蓝牙发数据')],
    text:tr('植入体装在左侧头顶的颅骨里，正下方是控制右手的运动皮层。播放后头皮、颅骨依次变透明；最后充电器贴近头皮、数据从植入体发出去。')},
  explode:{title:tr('拆开 N1'),en:'N1 EXPLODED',duration:7,phases:[tr('装配状态'),tr('打开上壳'),tr('六层分离'),tr('64 根电极线展开')],
    text:tr('按官方爆炸图把 N1 拆成六层：上壳、充电线圈、电池与天线、信号处理电路、电极线、下壳。放大 10 倍显示；可以勾选“剖开一半”看内部，点部件看说明。')},
  surgery:{title:tr('R1 植入手术'),en:'R1 ROBOT SURGERY',duration:18,phases:[tr('机器人就位，相机扫描皮层'),tr('开颅：取下颅骨圆片，打开硬膜'),tr('逐根插入 64 根电极线'),tr('植入体放进圆孔，拧上骨螺钉'),tr('缝合头皮')],
    text:tr('R1 机器人按术前影像定位，取下一小块颅骨后，针一根根把电极线插进皮层，每一处都避开表面血管。插完后医生把植入体装进圆孔、缝合头皮。插线过程已加速显示。')},
  insert:{title:tr('针与线'),en:'NEEDLE & THREAD',duration:9,phases:[tr('针钩住电极线末端的小环'),tr('带着线移到目标点，避开血管'),tr('刺进皮层，到达目标深度'),tr('针抽出，电极线留在脑里'),tr('和头发丝、红细胞比一比')],
    text:tr('按真实比例放大约 100 倍的一块皮层。24 µm 的钨铼针钩住电极线末端 16 × 50 µm 的小环，刺进皮层后单独抽出，柔软的线留在神经元之间。')},
  record:{title:tr('读出意图'),en:'READ & DECODE',duration:14,phases:[tr('想动手 → 运动皮层放电'),tr('电极记下尖峰，芯片当场压缩'),tr('蓝牙发出去，解码成光标速度'),tr('光标一格格点中目标')],
    text:tr('参与者“想着”移动手，运动皮层里偏好不同方向的神经元放电快慢不一。电极记下尖峰，解码器把上千个通道合成一个光标速度，在 Webgrid 上一格格点中目标。')},
  compare:{title:tr('五种接口'),en:'FIVE INTERFACES',duration:8,phases:[tr('同一比例尺下并排'),tr('放回它们在头里的位置'),tr('从血管里、贴表面，到刺进皮层')],
    text:tr('把五种代表性的植入式脑机接口放在同一块颅骨—皮层剖面里比较：从血管里贴着记录的 Stentrode，到贴在表面的薄膜，再到刺进皮层的硬针阵列和柔性电极线。')}
};
export const MODE_KEYS=Object.keys(MODES);

// ---------------- per-mode samplers ----------------
const phaseAt=(p,cuts)=>{let i=0;while(i<cuts.length&&p>=cuts[i])i++;return i;};

function sampleExterior(p){
  return {phase:phaseAt(p,[.16,.36,.56,.78]),
    skin:1-smooth(.12,.3,p),skull:1-smooth(.34,.52,p)*.82,threads:smooth(.5,.7,p),glow:smooth(.56,.72,p)*(1-smooth(.95,1,p)*.3),
    charger:smooth(.78,.9,p),data:smooth(.86,.94,p),spin:p*.6};
}
function sampleExplode(p){
  return {phase:phaseAt(p,[.12,.35,.72]),open:smooth(.08,.32,p),explode:smooth(.25,.7,p),fan:smooth(.62,.95,p),labels:smooth(.5,.7,p)};
}
// Surgery timeline: approach, craniectomy, 64 insertions, seat the implant, close.
export const SURG=Object.freeze({approach:[0,.12],open:[.12,.26],insert:[.26,.76],seat:[.76,.9],close:[.9,1]});
export function threadState(u){
  // u in [0,1] across the insertion window → which thread, and where its needle is within one cycle
  const n=PUBLIC.threads,x=clamp(u)*n,k=Math.min(n-1,Math.floor(x)),c=x-k;
  return {k,c,done:clamp(u)>=1?n:k+(c>=.62?1:0)}; // a thread counts once the needle has pulled back out
}
// Needle tip relative to the target site during one insertion cycle (mm; y up, 0 = cortex surface).
export function needleCycle(c){
  if(c<.25){const t=smooth(0,.25,c);return {y:lerp(3,.6,t),dx:lerp(-1.6,0,t),hooked:true};}
  if(c<.45)return {y:lerp(.6,-THREAD.depth,smooth(.25,.45,c)),dx:0,hooked:true};
  if(c<.62)return {y:lerp(-THREAD.depth,.6,smooth(.45,.62,c)),dx:0,hooked:false};
  return {y:lerp(.6,3,smooth(.62,1,c)),dx:lerp(0,1.6,smooth(.62,1,c)),hooked:false};
}
function sampleSurgery(p){
  const S=SURG,u=clamp((p-S.insert[0])/(S.insert[1]-S.insert[0])),th=threadState(u);
  const inserted=p>=S.insert[1]?PUBLIC.threads:p<S.insert[0]?0:th.done;
  const site=SITES[th.k],cyc=p>S.insert[0]&&p<S.insert[1]?needleCycle(th.c):{y:6,dx:0,hooked:false};
  return {phase:phaseAt(p,[S.open[0],S.insert[0],S.seat[0],S.close[0]]),
    arrive:smooth(.0,.1,p),scan:smooth(.03,.12,p)*(1-smooth(.12,.16,p)),
    flap:smooth(.12,.16,p)*(1-smooth(.92,.99,p)),disc:smooth(.15,.21,p),dura:smooth(.2,.25,p),
    insertU:u,inserted,current:p>S.insert[0]&&p<S.insert[1]?th.k:-1,site,needle:cyc,
    headIn:smooth(.1,.14,p)*(1-smooth(.76,.8,p)),
    seat:smooth(.78,.88,p),screws:smooth(.86,.9,p),close:smooth(.91,.99,p),
    time:{old:inserted*PUBLIC.robotOldS,next:inserted*PUBLIC.robotNewS}};
}
// Insert lab: one thread, in mm (y up, cortex surface at 0). Parking point, target site, depth.
export const INSERT=Object.freeze({park:[-1.35,.9,.2],site:[.18,0,-.12],hair:[.18,0,.04]});
// The cortex block of the insert/record labs (mm): layer boundaries (depth) and its own surface vessels.
export const BLOCK=Object.freeze({x:1.7,z:1.2,bottom:4.8,layers:[['I',0,.25],['II/III',.25,1.55],['IV',1.55,1.85],['V',1.85,3.15],['VI',3.15,4.2],[tr('白质'),4.2,4.8]]});
export const MICRO_VESSELS=Object.freeze([
  {kind:'vein',r:.11,pts:[[-1.7,-.62],[-.8,-.5],[.1,-.7],[.9,-.45],[1.7,-.58]]},
  {kind:'artery',r:.06,pts:[[-.55,1.2],[-.4,.55],[-.62,-.05],[-.5,-.5]]},
  {kind:'artery',r:.045,pts:[[1.7,.62],[.95,.4],[.55,.62],[-.1,.38],[-.4,.55]]}
]);
export function microClearance(p){let best=Infinity;for(const v of MICRO_VESSELS)for(let i=1;i<v.pts.length;i++)best=Math.min(best,segDist(p,v.pts[i-1],v.pts[i])-v.r);return best;}
// Threads already in place in the record lab (x, z in mm).
export const REC_THREADS=Object.freeze([[-1.05,.35],[-.2,.05],[.55,-.15],[1.15,.15],[.2,.8]]);
function sampleInsert(p){
  const {park,site}=INSERT;let tip,hooked=true,thread='parked';
  if(p<.2){const t=smooth(0,.2,p);tip=[lerp(park[0]-.3,park[0],t),lerp(2.6,park[1],t),park[2]];hooked=t>.95;}
  else if(p<.42){const t=smooth(.2,.42,p);tip=[lerp(park[0],site[0],t),lerp(park[1],.35,t)+Math.sin(Math.PI*t)*.7,lerp(park[2],site[2],t)];thread='carried';}
  else if(p<.6){const t=smooth(.42,.6,p);tip=[site[0],lerp(.35,-THREAD.depth,t),site[2]];thread='inserting';}
  else if(p<.74){const t=smooth(.6,.74,p);tip=[site[0],lerp(-THREAD.depth,1.6,t),site[2]];hooked=false;thread='left';}
  else{const t=smooth(.74,.86,p);tip=[site[0]+t*.1,lerp(1.6,.12,t),site[2]+t*.03];hooked=false;thread='left';}
  const threadTip=thread==='left'?[site[0],-THREAD.depth,site[2]]:thread==='parked'?[park[0],park[1],park[2]]:tip;
  return {phase:phaseAt(p,[.2,.42,.6,.76]),tip,hooked,thread,threadTip,depth:Math.max(0,-threadTip[1]),compare:smooth(.76,.92,p),
    clearance:microClearance([site[0],site[2]])};
}
// ---------------- neural decoding (cosine-tuned units, population-vector decoder) ----------------
export const DECODE=Object.freeze({bin:.015,vmax:2.4,gain:9,tau:.09,grid:35,dwell:.16,react:.22,latency:.08,session:60});
export function unitCount({electrodes=PUBLIC.electrodes,retract=0}={}){
  // retracted threads keep about a quarter of their electrodes in cortex (示意)
  return Math.round(electrodes*PUBLIC.yield2019*(1-retract*.75));
}
export function units(n){
  const out=[];for(let i=0;i<n;i++){const r=rng(9001+i*31);out.push({pd:r()*TAU,base:5+r()*12,mod:8+r()*20,ch:Math.floor(r()*PUBLIC.electrodes)});}
  return out;
}
function poisson(l,r){const L=Math.exp(-l);let k=0,p=1;do{k++;p*=r();}while(p>L);return k-1;}
const CACHE=new Map();
// Closed-loop Webgrid session: the user steers toward the lit cell, the decoder turns spikes into velocity,
// a selection is made after a short dwell. Returns the trajectory, spikes for 48 shown units, and the score.
export function session(opts={}){
  const key=JSON.stringify(opts);if(CACHE.has(key))return CACHE.get(key);
  const {bin,vmax,gain,tau,grid,dwell,react,latency}=DECODE,T=opts.T??DECODE.session,N=unitCount(opts),U=units(N),r=rng(424242+N);
  const cell=1/grid,dirs=U.map(u=>[Math.cos(u.pd),Math.sin(u.pd)]);
  // optimal linear estimator: weight each unit by its modulation over its variance (≈ baseline rate)
  let a11=0,a12=0,a22=0;U.forEach((u,i)=>{const w=u.mod*u.mod/u.base;a11+=w*dirs[i][0]**2;a12+=w*dirs[i][0]*dirs[i][1];a22+=w*dirs[i][1]**2;});
  const det=a11*a22-a12*a12||1,inv=[a22/det,-a12/det,a11/det];
  const steps=Math.round(T/bin),frames=[],sel=[];let cur=[.5,.5],vd=[0,0],tgt=null,tStart=0,hold=0,correct=0,wrong=0,pending=null;
  const newTarget=t=>{const rand77=rng(77+sel.length*13);let c;do{c=[Math.floor(rand77()*grid),Math.floor(rand77()*grid)];}while(tgt&&Math.hypot(c[0]-tgt[0],c[1]-tgt[1])<6);tgt=c;tStart=t;hold=0;};
  newTarget(0);
  for(let s=0;s<steps;s++){const t=s*bin,goal=[(tgt[0]+.5)*cell,(tgt[1]+.5)*cell];
    let vi=[0,0];if(t-tStart>react){const e=[goal[0]-cur[0],goal[1]-cur[1]],m=Math.hypot(...e),sp=Math.min(vmax,gain*m);if(m>1e-9)vi=[e[0]/m*sp,e[1]/m*sp];}
    // spikes → population vector
    let ax=0,ay=0;const shown=[];
    for(let i=0;i<N;i++){const u=U[i],lam=Math.max(0,u.base+u.mod*(vi[0]*dirs[i][0]+vi[1]*dirs[i][1])/vmax),c=poisson(lam*bin,r);
      const z=(c/bin-u.base)*u.mod/u.base;ax+=z*dirs[i][0];ay+=z*dirs[i][1];if(i<48)shown.push(c);}
    const raw=N?[vmax*(inv[0]*ax+inv[1]*ay),vmax*(inv[1]*ax+inv[2]*ay)]:[0,0],a=bin/tau;vd=[vd[0]+(raw[0]-vd[0])*a,vd[1]+(raw[1]-vd[1])*a];
    cur=[clamp(cur[0]+vd[0]*bin,0,1-1e-9),clamp(cur[1]+vd[1]*bin,0,1-1e-9)];
    const near=Math.hypot(cur[0]-goal[0],cur[1]-goal[1])<cell*.42;hold=near?hold+bin:0;
    if(pending&&t>=pending.at){const c=[Math.floor(cur[0]/cell),Math.floor(cur[1]/cell)],ok=c[0]===pending.tgt[0]&&c[1]===pending.tgt[1];ok?correct++:wrong++;sel.push({t,cell:c,ok,target:pending.tgt});pending=null;newTarget(t);}
    else if(!pending&&hold>=dwell)pending={at:t+latency,tgt:[...tgt]};
    frames.push({t,cur,tgt:[...tgt],vi,vd,spikes:shown});}
  const bits=Math.log2(grid*grid-1),bps=bits*Math.max(correct-wrong,0)/T;
  const out={N,frames,sel,correct,wrong,bps,bits,T};CACHE.set(key,out);return out;
}
function sampleRecord(p){
  const S=session({T:DECODE.session}),i=Math.min(S.frames.length-1,Math.floor(p*MODES.record.duration/DECODE.bin)),f=S.frames[i];
  const t=f.t,done=S.sel.filter(s=>s.t<=t);
  return {phase:phaseAt(p,[.12,.3,.5]),frame:f,i,t,hits:done.filter(s=>s.ok).length,miss:done.filter(s=>!s.ok).length,
    chips:smooth(.12,.3,p),ble:smooth(.3,.5,p),screen:smooth(.42,.55,p),N:S.N};
}
// Data budget: why the chip must detect spikes before the radio.
export const DATA=Object.freeze({raw:RAW_MBPS,spikesMbps:PUBLIC.electrodes*(1/DECODE.bin)*8/1e6});
export const compression=()=>DATA.raw/DATA.spikesMbps;

// ---------------- comparison (mm) ----------------
// Placement depths are relative to the cortical surface (negative = into cortex, positive = above).
export const DEVICES=Object.freeze([
  {id:'stentrode',name:'Stentrode',maker:'Synchron',electrodes:16,where:tr('血管内'),route:tr('经颈静脉送进上矢状窦，不开颅'),wireless:tr('导线连到胸前单元'),first:tr('2019 首例人体'),basis:tr('16 个电极、经血管放入有依据；支架尺寸为示意')},
  {id:'layer7',name:'Layer 7',maker:'Precision Neuroscience',electrodes:1024,where:tr('皮层表面'),route:tr('从小于 1 mm 的颅骨缝滑到皮层表面'),wireless:tr('目前为临时植入（≤ 30 天）'),first:tr('2025 获 FDA 510(k)'),basis:tr('1,024 个电极、薄膜、≤ 30 天有依据；薄膜尺寸为示意')},
  {id:'utah',name:tr('Utah 阵列'),maker:'Blackrock Neurotech',electrodes:100,where:tr('刺入 1.5 mm'),route:tr('开颅，把 10 × 10 硅针一次拍进皮层'),wireless:tr('经头皮上的接口座有线连出'),first:tr('2004 起用于 BrainGate'),basis:tr('4 × 4 mm、10 × 10、针长 1.5 mm、间距 0.4 mm 有依据')},
  {id:'connexus',name:'Connexus',maker:'Paradromics',electrodes:421,where:tr('刺入皮层'),route:tr('开颅放入微丝阵列，收发器埋在胸前'),wireless:tr('全植入、无线'),first:tr('2025 首例临时植入'),basis:tr('421 个电极有依据；模块直径与针长为示意')},
  {id:'n1',name:'N1',maker:'Neuralink',electrodes:1024,where:tr('柔性线刺入 3–8 mm'),route:tr('开颅，机器人逐根插入 64 根柔性线'),wireless:tr('全植入、无线、感应充电'),first:tr('2024 首例人体'),basis:tr('1,024 个电极、64 根线、23 mm 有依据')}
]);
function sampleCompare(p){return {phase:phaseAt(p,[.35,.7]),place:smooth(.3,.7,p),rise:smooth(0,.3,p),depthCue:smooth(.7,.95,p)};}

export function sample(mode,p){
  p=clamp(p);
  const s=mode==='exterior'?sampleExterior(p):mode==='explode'?sampleExplode(p):mode==='surgery'?sampleSurgery(p):mode==='insert'?sampleInsert(p):mode==='record'?sampleRecord(p):sampleCompare(p);
  return {mode,p,...s};
}
