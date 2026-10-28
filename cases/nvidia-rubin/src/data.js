import { tr } from './i18n.js';
// Pure model of the NVIDIA Rubin GPU (VR200) and the Vera Rubin superchip board.
// No Three.js and no DOM: the page, the readouts and the tests all call the same functions.
// Units: scene geometry in centimetres (y up, board top at y = 0); time in seconds unless noted.
export const TAU=Math.PI*2;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;

// ---- published numbers (see REFERENCES.md for every source) ----
// NV-PAGE: nvidia.com Vera Rubin NVL72 spec table; NV-BLOG: NVIDIA technical blog "Inside the NVIDIA Rubin platform" (CES 2026);
// MEDIA: press reports, not confirmed by NVIDIA.
export const PUBLIC=Object.freeze({
  transistors:336,          // billion · NV-BLOG
  computeDies:2,            // NV-BLOG
  chips:12,                 // "NVIDIA + HBM4 chips" per GPU · NV-PAGE → 2 compute + 2 I/O + 8 HBM4
  hbmStacks:8,              // 12 − 2 − 2 · NV-PAGE and Tom's Hardware board photo
  sms:224,                  // NV-BLOG
  hbmGB:288,                // NV-PAGE
  bw:19.2,                  // TB/s, NV-PAGE (spec condition: DSX with MaxLPS)
  bwPeak:22,                // TB/s, "up to" · NV-BLOG
  nvlink:3.0,               // TB/s bidirectional · NV-PAGE
  nvlinkBlog:3.6,           // TB/s · NV-BLOG
  c2c:1.8,                  // TB/s NVLink-C2C per superchip · NV-PAGE
  fp4Sparse:50,             // PFLOPS NVFP4 inference (sparse) · NV-PAGE
  fp4:35,                   // PFLOPS NVFP4 dense · NV-PAGE
  fp8:17.5,bf16:4,tf32:2,   // PFLOPS dense · NV-PAGE
  fp32:130,fp64:33,         // TFLOPS · NV-PAGE
  inletC:45,                // °C coolant supply · NV-PAGE / NV-BLOG
  powerMaxQ:1800,powerMaxP:2300, // W · MEDIA (NVIDIA has not published a GPU TDP)
  hbmBits:2048,             // bits per HBM4 stack · JEDEC JESD270-4
  hbmMaxUm:775,             // max HBM4 stack height · JEDEC (as reported)
  hbmHigh:12,               // DRAM dies per stack: 288 GB / 8 = 36 GB = 12 × 24 Gb (inferred)
  hbmDieGb:24,
  process:'TSMC 3 nm',      // MEDIA
  vera:Object.freeze({cores:88,threads:176,lpddrTB:1.5,l3MB:164}), // NV-BLOG / NV-PAGE
  superchip:Object.freeze({gpus:2,cpus:1,fp4Sparse:100,hbmGB:576,chips:30,socamm:8}), // NV-PAGE; SOCAMM count · Tom's Hardware
  rack:Object.freeze({gpus:72,cpus:36,computeTrays:18,switchTrays:9,switchChips:36,hbmTB:20.7,bw:1400,nvlink:216,lpddrTB:54,fp4Sparse:3600,fp4:2520,cores:3168,net:32.4}),
  tray:Object.freeze({superchips:2,gpus:4,assemblyMin:5,assemblyBlackwellMin:90}) // NV-BLOG
});

// ---- package geometry (cm, package-local: origin at the board surface under the package centre) ----
// Footprints are estimates from NVIDIA's board photos (two compute dies, 8 HBM4 stacks, I/O chiplets); not NVIDIA drawings.
export const PKG=Object.freeze({
  bga:.05,                                  // solder balls 500 µm
  sub:Object.freeze({w:8.6,d:10,t:.2}),     // organic substrate 2 mm
  c4:.008,                                  // C4 bumps 80 µm
  ip:Object.freeze({w:6.6,d:8.0,t:.012}),   // CoWoS-L interposer with LSI bridges, 120 µm
  ub:.003,                                  // micro-bumps 30 µm
  die:Object.freeze({w:3.2,d:2.6,t:.0775,z:1.35}), // compute dies at z = ±1.35, 3.2 × 2.6 cm = 832 mm² (near one reticle, 858 mm²)
  io:Object.freeze({w:3.2,d:.9,t:.0775,z:3.2}),    // I/O dies at both ends
  hbm:Object.freeze({w:1.3,d:1.1,t:.0775,x:2.4,dz:.62}), // HBM4 stacks: two each side of every compute die
  tim:.02,                                  // TIM1 200 µm
  lid:Object.freeze({w:8.0,d:9.4,t:.25,wall:.3}),
  plate:Object.freeze({w:8.4,d:9.8,t:1.1})  // micro-channel cold plate
});
// Vertical stack, derived once (y of each layer's bottom and top).
export const Y=(()=>{const y={};let h=0;const put=(k,t)=>{y[k]=[h,h+t];h+=t;};
  put('bga',PKG.bga);put('sub',PKG.sub.t);put('c4',PKG.c4);put('ip',PKG.ip.t);put('ub',PKG.ub);put('die',PKG.die.t);put('tim',PKG.tim);put('lid',PKG.lid.t);put('gap',.01);put('plate',PKG.plate.t);
  return Object.freeze(y);})();
export const dies=()=>[-1,1].map(s=>({x:0,z:s*PKG.die.z,w:PKG.die.w,d:PKG.die.d}));
export const ioDies=()=>[-1,1].map(s=>({x:0,z:s*PKG.io.z,w:PKG.io.w,d:PKG.io.d}));
export const hbmStacks=()=>{const o=[];for(const dz of [-1,1])for(const sx of [-1,1])for(const k of [-1,1])o.push({x:sx*PKG.hbm.x,z:dz*PKG.die.z+k*PKG.hbm.dz,w:PKG.hbm.w,d:PKG.hbm.d,die:dz});return o;};
// Cross-section layers along the section cut, thickness in µm (one table drives the 3D stack, the section window and the test).
export const LAYERS=Object.freeze([
  {key:'plate',name:tr('液冷冷板 · 铜微通道'),um:PKG.plate.t*1e4,basis:tr('示意')},
  {key:'lid',name:tr('均热顶盖'),um:PKG.lid.t*1e4,basis:tr('示意')},
  {key:'tim',name:tr('导热界面层 TIM1'),um:PKG.tim*1e4,basis:tr('示意')},
  {key:'die',name:tr('计算芯片 / HBM4 堆栈'),um:PKG.die.t*1e4,basis:tr('HBM4 高度上限 775 µm（JEDEC）')},
  {key:'ub',name:tr('微凸点'),um:PKG.ub*1e4,basis:tr('示意')},
  {key:'ip',name:tr('CoWoS-L 中介层（RDL + LSI 硅桥）'),um:PKG.ip.t*1e4,basis:tr('封装类型为媒体报道；厚度示意')},
  {key:'c4',name:tr('C4 凸点'),um:PKG.c4*1e4,basis:tr('示意')},
  {key:'sub',name:tr('有机封装基板'),um:PKG.sub.t*1e4,basis:tr('示意')},
  {key:'bga',name:tr('BGA 焊球'),um:PKG.bga*1e4,basis:tr('示意')},
  {key:'pcb',name:tr('主板 PCB'),um:3000,basis:tr('示意')}
]);
// HBM4 stack: logic base die + 12 DRAM dies + bond layers + a thick top die filling up to the stack height.
export function hbmLayers(n=PUBLIC.hbmHigh,total=PKG.hbm.t*1e4){
  const base=60,dram=30,bond=12,out=[{kind:'base',um:base}];
  for(let i=0;i<n;i++){out.push({kind:'dram',um:dram,i});if(i<n-1)out.push({kind:'bond',um:bond});}
  const used=out.reduce((s,l)=>s+l.um,0);out.push({kind:'top',um:total-used});
  let y=0;for(const l of out){l.y0=y;y+=l.um;l.y1=y;}return out;
}
export function hbmStack(bw=PUBLIC.bw){
  const gb=PUBLIC.hbmGB/PUBLIC.hbmStacks,tbs=bw/PUBLIC.hbmStacks;
  return {gb,dieGB:PUBLIC.hbmDieGb/8,tbs,pinGbps:tbs*1e12*8/PUBLIC.hbmBits/1e9,readAllMs:PUBLIC.hbmGB/bw};
}

// ---- superchip board (cm). Layout from the GTC 2025 / CES 2026 board photos: two GPUs, Vera CPU with SOCAMM2 modules,
// two NVLink connectors on one long edge, three on the other. Exact dimensions are estimates.
export const BOARD=Object.freeze({w:36,d:26,t:.3,
  gpus:Object.freeze([[-8.6,-4.2],[8.6,-4.2]]),cpu:Object.freeze([0,6.2]),cpuSize:5.6,
  socamm:Object.freeze([-1,1].flatMap(s=>[3.2,4.9,6.6,8.3].map(z=>[s*8.6,z]))),socammSize:[9,1.4],
  nvlink:Object.freeze([[-8.6,-12.2],[8.6,-12.2]]),edge:Object.freeze([[-9,12.2],[0,12.2],[9,12.2]])
});

// ---- systems, exploded offsets, modes ----
export const SYSTEMS={
  coldplate:{n:'01',title:tr('液冷冷板'),en:'COLD PLATE · 45 °C WATER',tag:tr('散热'),text:tr('Vera Rubin 机架 100% 液冷，没有风扇。45 °C 的温水从托盘前端进来，依次流过两颗 GPU 和 CPU 上的铜冷板，冷板底面是成排的微通道。'),basis:tr('全液冷、45 °C 进水、无风扇无软管托盘有依据（NVIDIA）；冷板形状和串联走向为示意')},
  lid:{n:'02',title:tr('均热顶盖'),en:'LID & TIM',tag:tr('散热'),text:tr('封装上面盖着一块金属顶盖，下面一层导热材料贴住所有芯片。照片里两颗 Rubin 都扣着大块矩形均热盖，大小和 Blackwell 相近。'),basis:tr('外观按 Tom’s Hardware 对展示板的描述；材料与厚度为示意')},
  compute:{n:'03',title:tr('计算芯片 ×2'),en:'COMPUTE DIES',tag:tr('算力'),text:tr('两颗接近光罩极限大小的计算芯片，合起来 224 个流式多处理器（SM），装着第三代 Transformer 引擎和张量核心。整颗 GPU 有 3360 亿个晶体管。'),basis:tr('2 颗计算芯片、224 SM、3360 亿晶体管有依据（NVIDIA）；单颗面积按“接近光罩尺寸”取 832 mm²，为估算')},
  io:{n:'04',title:tr('I/O 芯片 ×2'),en:'I/O DIES',tag:tr('连接'),text:tr('NVLink 6、PCIe 6 和连到 Vera CPU 的 NVLink-C2C 接口放在独立的 I/O 芯片上。NVIDIA 说每颗 Rubin 由 12 颗芯片组成：2 颗计算、2 颗 I/O、8 颗 HBM4。'),basis:tr('“每颗 GPU 12 颗芯片”出自 NVIDIA 规格页；I/O 芯片位置为推测')},
  hbm:{n:'05',title:tr('HBM4 显存 ×8'),en:'HBM4 STACKS',tag:tr('显存'),text:tr('8 个 HBM4 堆栈共 288 GB。每个堆栈底下是一颗逻辑基片，上面叠 12 层 DRAM，用硅通孔（TSV）上下贯通，接口宽 2048 位，是 HBM3e 的两倍。'),basis:tr('288 GB、8 堆栈有依据；2048 位为 JEDEC 标准；12 层由 36 GB ÷ 24 Gb 推算')},
  interposer:{n:'06',title:tr('CoWoS-L 中介层'),en:'INTERPOSER + LSI BRIDGES',tag:tr('封装'),text:tr('所有芯片坐在同一块中介层上。CoWoS-L 用有机重布线层加局部硅桥（LSI），只在芯片相邻的边上放硅，把计算芯片、HBM 和 I/O 芯片之间的上万根连线做得又短又密。'),basis:tr('CoWoS-L 为媒体报道；硅桥数量与位置为示意')},
  substrate:{n:'07',title:tr('封装基板'),en:'SUBSTRATE',tag:tr('封装'),text:tr('中介层下面是一大块有机封装基板，把微米级的凸点扇出到毫米级的 BGA 焊球，表面布满去耦电容，给每秒上千瓦的电流突变兜底。'),basis:tr('结构为通用 2.5D 封装；尺寸与电容数量为示意')},
  cpu:{n:'08',title:tr('Vera CPU 与 SOCAMM'),en:'VERA CPU · LPDDR5X',tag:'CPU',text:tr('板子中间是 88 核 Vera CPU，周围插着 SOCAMM2 内存条，最多 1.5 TB LPDDR5X。它和两颗 GPU 之间用 1.8 TB/s 的 NVLink-C2C 相连。'),basis:tr('88 核、1.5 TB、1.8 TB/s 有依据；内存条数量与排布按展示板照片估计')},
  board:{n:'09',title:tr('主板、供电与接口'),en:'BOARD · POWER · CONNECTORS',tag:tr('主板'),text:tr('厚厚的主板一条长边是两个 NVLink 背板连接器，通向机架里的 NVLink 交换托盘；另一边是三个接供电、PCIe 和 CXL 的连接器。GPU 四周排着供电电感。'),basis:tr('连接器数量与位置按 Tom’s Hardware 对展示板的描述；供电级数为示意')}
};
export const EXPLODE=Object.freeze({coldplate:[0,13,0],lid:[0,10,0],hbm:[0,6.6,0],compute:[0,5,0],io:[0,5,1.2],interposer:[0,3.2,0],substrate:[0,1.5,0],cpu:[0,1.6,3],board:[0,0,0]});
export const EXPLODE_ORDER=['coldplate','lid','hbm','compute','io','interposer','substrate','cpu','board'];
export const HBM_SPREAD=.09; // extra cm between DRAM layers when fully exploded

export const MODES={
  exterior:{title:tr('外观'),en:'EXTERIOR',duration:10,phases:[tr('Vera Rubin 超级芯片：两颗 GPU + 一颗 CPU'),tr('掀开冷板'),tr('一颗 Rubin：12 颗芯片')],text:tr('一块 Vera Rubin 超级芯片板：两颗 Rubin GPU、一颗 88 核 Vera CPU 和一圈 SOCAMM 内存条，盖着串联的液冷冷板。掀开冷板，再走近一颗 GPU：两颗计算芯片、两颗 I/O 芯片和 8 个 HBM4 堆栈坐在同一块中介层上。')},
  explode:{title:tr('拆解'),en:'EXPLODE',duration:9,phases:[tr('整板'),tr('冷板与顶盖升起'),tr('HBM、芯片与中介层分开'),tr('九个系统')],text:tr('从上往下拆：冷板、均热顶盖、8 个 HBM4 堆栈（12 层 DRAM 一层层散开）、两颗计算芯片和两颗 I/O 芯片、CoWoS-L 中介层、封装基板，以及板上的 Vera CPU、内存条、供电和连接器。')},
  section:{title:tr('剖视'),en:'CROSS-SECTION',duration:12,phases:[tr('沿 HBM 和计算芯片剖开'),tr('从冷板到主板：十层'),tr('HBM4：12 层 DRAM 叠起来'),tr('微凸点、硅桥与基板')],text:tr('沿一排 HBM 和计算芯片切开两颗 GPU。剖面窗按真实厚度比例画出从冷板到主板的每一层，再放大到一个 HBM4 堆栈：一颗逻辑基片加 12 层 DRAM，总高不超过 775 微米。')},
  dataflow:{title:tr('数据流'),en:'DATA FLOW',duration:12,phases:[tr('HBM4 读出权重'),tr('经硅桥进入计算芯片'),tr('两颗芯片合成一颗 GPU'),tr('张量核心做 NVFP4 乘加'),tr('结果经 NVLink 6 发出')],text:tr('大模型每生成一个词，都要把权重从 HBM 读一遍。跟着数据走一次：8 个堆栈同时读出，经中介层进入两颗计算芯片，在张量核心里做低精度乘加，再经 I/O 芯片和 NVLink 6 发给机架里的其他 71 颗 GPU。')},
  lab:{title:tr('推理实验'),en:'INFERENCE LAB',duration:8,phases:[tr('读权重'),tr('算'),tr('下一个词')],text:tr('选模型大小、精度和批量，看一颗 Rubin 生成一个词时，是被显存带宽卡住还是被算力卡住。批量小的时候，算力大多在等显存——这就是 HBM 带宽比算力更金贵的原因。')},
  thermal:{title:tr('液冷'),en:'LIQUID COOLING',duration:10,phases:[tr('45 °C 温水进入'),tr('流过微通道冷板'),tr('带着热量离开')],text:tr('一颗 Rubin 的功耗在千瓦以上。调功耗和进出水温差，看每颗 GPU 需要多少流量、芯片上的热流密度有多高，以及整个 72 卡机架要带走多少热。')},
  rack:{title:tr('机架与对比'),en:'NVL72 · GENERATIONS',duration:14,phases:[tr('NVL72 机架：72 颗 GPU'),tr('抽出一个计算托盘'),tr('托盘里：两块超级芯片'),tr('四代 GPU 同比例')],text:tr('72 颗 Rubin 装在 18 个计算托盘里，中间夹着 9 个 NVLink 交换托盘，组成一台“机架级 GPU”。最后把 H100、B200、B300 和 Rubin 的封装按同一比例摆在一起。')}
};
export const DEFAULT_PARAMS=Object.freeze({modelB:1000,prec:'fp4',batch:8,power:1800,dT:10});
export const PRECISION=Object.freeze({
  fp4:{name:'NVFP4',bytes:.5625,pf:PUBLIC.fp4,note:tr('4 位数值 + 每 16 个共用 8 位缩放因子')},
  fp8:{name:'FP8',bytes:1,pf:PUBLIC.fp8,note:tr('8 位')},
  bf16:{name:'BF16',bytes:2,pf:PUBLIC.bf16,note:tr('16 位')}
});
export const phaseOf=(mode,p)=>{const n=MODES[mode].phases.length;return Math.min(n-1,Math.floor(clamp(p)*n));};

// ---- inference roofline: one decode step reads every weight once and does 2 FLOPs per parameter per token ----
// Single-GPU memory budget keeps 10% for KV cache and activations (assumption). Larger models are split over NVLink.
export const HBM_USABLE=.9;
export function roofline({modelB=1000,prec='fp4',batch=8}={},gpu={bw:PUBLIC.bw,gb:PUBLIC.hbmGB,pf:null}){
  const P=PRECISION[prec],pf=gpu.pf?.[prec]??P.pf;
  const weightGB=modelB*P.bytes,gpus=Math.max(1,Math.ceil(weightGB/(gpu.gb*HBM_USABLE)));
  const tMem=weightGB/(gpus*gpu.bw*1000);                 // s, all GPUs read their share in parallel
  const tComp=2*modelB*1e9*batch/(gpus*pf*1e15);          // s
  const step=Math.max(tMem,tComp),tokens=batch/step;
  const intensity=2*batch/P.bytes,ridge=pf*1e15/(gpu.bw*1e12);
  return {weightGB,gpus,tMem,tComp,step,tokens,perGPU:tokens/gpus,perUser:1/step,intensity,ridge,bound:tMem>=tComp?'memory':'compute',util:tComp/step,pf,bw:gpu.bw};
}
// Blackwell Ultra (B300) for comparison, same model.
export const B300=Object.freeze({bw:8,gb:288,pf:{fp4:13.5,fp8:4.5,bf16:2.25}});

// ---- liquid cooling: steady-state energy balance, water at 45 °C ----
export const WATER=Object.freeze({rho:990,cp:4180});
export const DIE_SHARE=.8; // share of package power dissipated in the compute dies (assumption)
export function thermal(power=1800,dT=10){
  const flow=power/(WATER.rho*WATER.cp*dT);                 // m³/s
  const dieArea=2*PKG.die.w*PKG.die.d;                     // cm²
  return {power,dT,lpm:flow*6e4,inlet:PUBLIC.inletC,outlet:PUBLIC.inletC+dT,flux:power*DIE_SHARE/dieArea,dieArea,
    rackGPUkW:power*PUBLIC.rack.gpus/1000,rackLpm:flow*6e4*PUBLIC.rack.gpus};
}

// ---- data flow: five stages, each lit in turn ----
export const FLOW_STAGES=5;
export function flowState(p){const lit=Array.from({length:FLOW_STAGES},(_,i)=>smooth(i/FLOW_STAGES,i/FLOW_STAGES+.08,p));return {stage:Math.min(FLOW_STAGES-1,Math.floor(clamp(p)*FLOW_STAGES)),lit};}

// ---- NVL72 rack (cm). MGX "Oberon" rack, same frame as GB200/GB300 NVL72; outside dimensions from GB200 NVL72 documentation.
export const RACK=Object.freeze({w:60,d:107,h:224,u:4.445});
export function rackLayout(){
  // top to bottom: power shelves, 10 compute, 9 switch, 8 compute, power shelves (GB200 NVL72 arrangement, assumed unchanged)
  const order=[...Array(3).fill('power'),...Array(10).fill('compute'),...Array(9).fill('switch'),...Array(8).fill('compute'),...Array(3).fill('power')];
  const top=(RACK.h+order.length*RACK.u)/2,slots=[];let y=top;
  for(const k of order){const h=k==='power'?RACK.u:RACK.u;y-=h;slots.push({kind:k,y0:y,y1:y+h});}
  return slots;
}
export const TRAY_PICK=4; // the compute tray that slides out

// ---- generations (dense Tensor-core numbers; sparse figures divided by two) ----
export const GENERATIONS=Object.freeze([
  {key:'h100',model:'H100 SXM',arch:'Hopper',year:2022,trans:80,computeDies:1,ioDies:0,hbm:'HBM3',stacks:5,gb:80,bw:3.35,fp4:null,fp8:1.98,nvlink:.9,power:700,
    layout:{sub:[6.6,5.4],ip:[5.6,3.6],dies:[[0,0,2.6,3.1]],io:[],hbm:[-1,1].flatMap(s=>[-1.1,0,1.1].map(z=>[s*2.2,z,1.0,1.0]))}},
  {key:'b200',model:'B200',arch:'Blackwell',year:2024,trans:208,computeDies:2,ioDies:0,hbm:'HBM3e',stacks:8,gb:192,bw:8,fp4:9,fp8:4.5,nvlink:1.8,power:1000,
    layout:{sub:[8.4,7.4],ip:[7.0,5.6],dies:[[-1.65,0,3.1,2.6],[1.65,0,3.1,2.6]],io:[],hbm:[-1,1].flatMap(s=>[-2.45,-.85,.85,2.45].map(x=>[x,s*2.0,1.1,1.1]))}},
  {key:'b300',model:'B300',arch:'Blackwell Ultra',year:2025,trans:208,computeDies:2,ioDies:0,hbm:tr('HBM3e 12 层'),stacks:8,gb:288,bw:8,fp4:13.5,fp8:4.5,nvlink:1.8,power:1100,
    layout:{sub:[8.4,7.4],ip:[7.0,5.6],dies:[[-1.65,0,3.1,2.6],[1.65,0,3.1,2.6]],io:[],hbm:[-1,1].flatMap(s=>[-2.45,-.85,.85,2.45].map(x=>[x,s*2.0,1.1,1.25]))}},
  {key:'rubin',model:'Rubin',arch:'Rubin',year:2026,trans:PUBLIC.transistors,computeDies:2,ioDies:2,hbm:'HBM4',stacks:8,gb:PUBLIC.hbmGB,bw:PUBLIC.bw,fp4:PUBLIC.fp4,fp8:PUBLIC.fp8,nvlink:PUBLIC.nvlink,power:PUBLIC.powerMaxQ,
    layout:{sub:[PKG.sub.w,PKG.sub.d],ip:[PKG.ip.w,PKG.ip.d],dies:dies().map(d=>[d.x,d.z,d.w,d.d]),io:ioDies().map(d=>[d.x,d.z,d.w,d.d]),hbm:hbmStacks().map(h=>[h.x,h.z,h.w,h.d])}}
]);

export function sample(mode,p,params=DEFAULT_PARAMS){
  p=clamp(p);const o={mode,p,phase:phaseOf(mode,p),explode:{},hbmSpread:0,plate:0,lid:0,ghost:0,zoom:0,cut:0,labels:0,flow:null,lab:null,thermal:null,tray:0,show:0};
  for(const k of EXPLODE_ORDER)o.explode[k]=0;
  if(mode==='exterior'){o.plate=smooth(.34,.55,p);o.lid=smooth(.66,.8,p);o.zoom=smooth(.68,.9,p);}
  if(mode==='explode'){EXPLODE_ORDER.forEach((k,i)=>{o.explode[k]=smooth(.08+i*.05,.5+i*.04,p);});o.hbmSpread=smooth(.45,.8,p);o.labels=smooth(.82,.95,p);}
  if(mode==='section'){o.plate=1;o.cut=smooth(0,.2,p);}
  if(mode==='dataflow'){o.plate=1;o.lid=1;o.flow=flowState(p);}
  if(mode==='lab'){o.plate=1;o.lid=1;o.lab=roofline(params);o.b300=roofline(params,B300);o.step=p;}
  if(mode==='thermal'){o.ghost=1;o.thermal=thermal(params.power,params.dT);}
  if(mode==='rack'){o.tray=smooth(.27,.45,p);o.zoom=smooth(.5,.6,p);o.show=smooth(.74,.8,p);}
  return o;
}
