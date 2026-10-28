import { tr } from './i18n.js';
// Published facts and the simplified geometry they drive. Every number the page
// prints comes from here or from physics.js / motion.js. `src` keys map to REFERENCES.md.

// World axes (metres): x = V1 boresight (telescope looks toward +x), y = V3 (sun is below, -y),
// z = V2. Sizes follow published values; relative placement of parts is a simplified layout.
export const GEOM = {
  segFlat: 1.32,          // segment flat-to-flat, m [esa-mirror]
  segGap: 0.007,          // inter-segment gap, simplified
  pmROC: 15.88,           // primary radius of curvature, m (paraboloid approximation) [ote-paper]
  pmSmDistance: 7.17,     // primary vertex to secondary, m [ote-paper]
  smDiameter: 0.74,       // m [esa-mirror]
  pmVertex: [-0.6, 4.25, 0],
  towerTravel: 1.22,      // DTA extension, m [nasa-dta]
  towerBase: [-1.55, -0.45, 0],
  busTop: -0.45,
  // Sunshield outline (layer 1, deployed): 21.197 m along z (mid-booms) x 14.162 m along x (pallets) [nasa-sunshield]
  shieldHalfLength: 21.197 / 2,
  shieldHalfWidth: 14.162 / 2,
  shieldCornerZ: 3.4,     // spreader-bar corner half-span, simplified
  shieldBoomX: -0.6,
  shieldBaseY: 0.08,
  forwardHinge: 2.35, aftHinge: -3.5,
  layerGapCentre: 0.035, layerGapEdge: 0.30,  // layers open toward the edges so heat escapes sideways (spacing simplified)
  layerShrink: 0.022,     // each layer slightly smaller than the one below [wiki-sunshield]
  endRise: 0.9            // fore/aft ends rise above the core (shallow V, simplified)
};

export const SYSTEMS = {
  mirror: { n: '01', title: tr('主镜'), en: 'PRIMARY MIRROR', source: tr('公开参数 · 几何按参数重建'), text: tr('18 块六边形铍镜片，对边 1.32 m，表面镀金以反射红外，拼成等效口径 6.5 m、集光面积 25.4 m² 的凹面镜。两侧各 3 块组成可折叠镜翼，发射时向后折叠。'), basis: tr('镜片尺寸、数量、材料、面积来自 NASA/ESA。曲率用抛物面近似 R≈15.9 m，非真实离轴三反处方。') },
  secondary: { n: '02', title: tr('副镜与三脚支撑'), en: 'SECONDARY MIRROR', source: tr('公开参数 · 折叠方式示意'), text: tr('直径 0.74 m 的凸面副镜，由约 7 m 长的三根复合材料支杆托在主镜前方。2022 年 1 月 5 日展开并锁定，锁定精度约 1.5 mm，之后靠 6 个促动器微调。'), basis: tr('尺寸与日期有据；上支杆折叠关节的位置和收拢姿态为示意。') },
  aos: { n: '03', title: tr('后光学组件'), en: 'AFT OPTICS', source: tr('光路原理 · 位置示意'), text: tr('从主镜中心孔伸出的黑色箱体，内装三镜和精调镜。三镜校正像差，精调镜（FSM）以高频小角度摆动抵消指向抖动，再把光送入科学仪器舱。'), basis: tr('三反消像散（TMA）结构有据；镜面位置与光线角度为示意。') },
  backplane: { n: '04', title: tr('背板与支撑结构'), en: 'BACKPLANE', source: tr('结构功能 · 桁架简化'), text: tr('石墨复合材料背板承托 18 块镜片和仪器舱，在 40 K 左右仍须保持纳米级尺寸稳定。背板支撑框架（BSF）把整个光学部分连到伸展塔上。'), basis: tr('材料和功能有据；桁架杆件数量和布局为简化。') },
  isim: { n: '05', title: tr('科学仪器舱'), en: 'ISIM', source: tr('仪器清单有据 · 布局示意'), text: tr('NIRCam、NIRSpec、MIRI、NIRISS 与精细制导传感器 FGS 共用望远镜焦面。背后的展开式散热板（ADIR）把仪器热量排向深空；MIRI 另有低温制冷机冷却到约 6–7 K。'), basis: tr('仪器组成、波段与散热板展开日期有据；舱内仪器的相对位置为示意。') },
  sunshield: { n: '06', title: tr('五层遮阳罩'), en: 'SUNSHIELD', source: tr('尺寸与材料有据 · 折叠示意'), text: tr('5 层 Kapton E 薄膜，展开约 21.2 × 14.2 m。第 1 层厚 50 μm、其余 25 μm，两面镀铝，最外两层朝阳面加镀掺杂硅。层间留空隙，让热量从侧边辐射逃逸。'), basis: tr('尺寸、层数、厚度、镀层来自 NASA 与 DuPont；层间距、薄膜折叠方式和外形轮廓为简化。') },
  tower: { n: '07', title: tr('可伸展塔'), en: 'DEPLOYABLE TOWER', source: tr('公开参数 · 外形简化'), text: tr('电机驱动的伸缩塔在 2021 年 12 月 29 日伸长约 1.22 m，历时 6.5 小时以上，把望远镜抬离温暖的航天器平台，为遮阳罩留出展开空间并增强热隔离。'), basis: tr('伸长量和用时来自 NASA 博客；塔的截面外形为简化。') },
  bus: { n: '08', title: tr('航天器平台'), en: 'SPACECRAFT BUS', source: tr('功能有据 · 外形简化'), text: tr('位于遮阳罩的热侧，包含电源、姿态控制、通信、推进与计算机。太阳能板在发射后约 31 分钟展开；高增益天线第 2 天展开，动量配平板在第 5 天展开，用来平衡太阳光压。'), basis: tr('展开时间来自 NASA；板面数量、天线和推力器位置为示意。') }
};

// L = 2021-12-25 12:20 UTC. t in days after launch.
export const LAUNCH_UTC = Date.UTC(2021, 11, 25, 12, 20);
export const EVENTS = [
  { key: 'launch', t0: 0, t1: 0.0188, title: tr('发射与分离'), detail: tr('Ariane 5 VA256 从库鲁升空，约 27 分钟后与上面级分离。'), src: 'wiki-jwst' },
  { key: 'solar', t0: 0.0215, t1: 0.03, title: tr('太阳能板展开'), detail: tr('发射后约 31 分钟自动展开，开始供电。'), src: 'wiki-jwst' },
  { key: 'antenna', t0: 1.0, t1: 1.05, title: tr('高增益天线展开'), detail: tr('第 2 天自动展开，用于高速回传数据。'), src: 'wiki-jwst' },
  { key: 'forwardPallet', t0: 2.9, t1: 3.1, title: tr('前遮阳罩托架放下'), detail: tr('12 月 28 日，载着折叠薄膜的前托架向下展开。'), src: 'nasa-pallet' },
  { key: 'aftPallet', t0: 3.25, t1: 3.45, title: tr('后遮阳罩托架放下'), detail: tr('12 月 28 日，后托架随后放下。'), src: 'nasa-pallet' },
  { key: 'tower', t0: 4.1, t1: 4.37, title: tr('伸展塔升起 1.22 m'), detail: tr('12 月 29 日，耗时 6.5 小时以上，把望远镜推离平台。'), src: 'nasa-dta' },
  { key: 'flap', t0: 5.0, t1: 5.05, title: tr('动量配平板展开'), detail: tr('12 月 30 日，后端配平板展开，抵消太阳光压产生的力矩。'), src: 'wiki-jwst' },
  { key: 'boomL', t0: 6.0, t1: 6.14, title: tr('左侧中段伸杆'), detail: tr('12 月 31 日，伸杆用时 3 小时 19 分，把薄膜横向拉开。'), src: 'wiki-sunshield' },
  { key: 'boomR', t0: 6.4, t1: 6.55, title: tr('右侧中段伸杆'), detail: tr('同日另一侧，用时 3 小时 42 分。'), src: 'wiki-sunshield' },
  { key: 'layer1', t0: 9.2, t1: 9.35, title: tr('第 1 层张紧'), detail: tr('2022 年 1 月 3 日，最靠近太阳的第 1 层先张紧。'), src: 'wiki-sunshield' },
  { key: 'layer23', t0: 9.37, t1: 9.47, title: tr('第 2、3 层张紧'), detail: tr('1 月 3 日，用时 2 小时 25 分。'), src: 'wiki-sunshield' },
  { key: 'layer45', t0: 10.0, t1: 10.19, title: tr('第 4、5 层张紧'), detail: tr('1 月 4 日完成，五层遮阳罩全部展开。'), src: 'wiki-sunshield' },
  { key: 'secondary', t0: 10.9, t1: 11.05, title: tr('副镜支架展开锁定'), detail: tr('1 月 5 日，副镜被推到主镜前约 7 m，锁定精度约 1.5 mm。'), src: 'wiki-jwst' },
  { key: 'radiator', t0: 12.05, t1: 12.06, title: tr('仪器散热板展开'), detail: tr('1 月 6 日，ADIR 用时约 15 分钟展开。'), src: 'nasa-adir' },
  { key: 'wingL', t0: 13.0, t1: 13.15, title: tr('左舷主镜镜翼'), detail: tr('1 月 7 日，左舷 3 块镜片展开并锁定。'), src: 'wiki-jwst' },
  { key: 'wingR', t0: 14.05, t1: 14.25, title: tr('右舷主镜镜翼'), detail: tr('1 月 8 日，右舷镜翼锁定，结构展开全部完成。'), src: 'wiki-jwst' }
];

export const INSTRUMENTS = {
  nircam: { title: 'NIRCam', name: tr('近红外相机'), lo: 0.6, hi: 5.0, pixel: 0.031, pixelLW: 0.063, split: 2.35, colour: 0x4fb0e0, slot: [0.0, -0.45, -0.55], note: tr('主力成像相机，也是镜面校准时的波前传感器。短波 / 长波通道分别 0.031″ / 0.063″ 每像素。') },
  nirspec: { title: 'NIRSpec', name: tr('近红外光谱仪'), lo: 0.6, hi: 5.3, pixel: 0.10, colour: 0x62d29a, slot: [0.0, -0.45, 0.55], note: tr('微快门阵列可同时取约 100 个目标的光谱，像素约 0.10″。') },
  miri: { title: 'MIRI', name: tr('中红外仪器'), lo: 4.9, hi: 27.9, pixel: 0.11, colour: 0xf07c5a, slot: [0.0, 0.55, -0.55], note: tr('唯一覆盖中红外的仪器，探测器需由低温制冷机冷却到约 6–7 K，像素约 0.11″。') },
  niriss: { title: 'NIRISS / FGS', name: tr('近红外成像无缝光谱 / 精细制导'), lo: 0.6, hi: 5.0, pixel: 0.065, colour: 0xd8c25b, slot: [0.0, 0.55, 0.55], note: tr('FGS 锁定导星，为精调镜提供指向误差；NIRISS 共用光学平台，像素约 0.065″。') }
};

export const ALIGN_STEPS = [
  { title: tr('镜片离开发射锁'), date: tr('2022-01-12 起'), detail: tr('132 个促动器把 18 块镜片和副镜推离发射锁定位置，每台约 120 万步、共 12.5 mm，用时约 10 天。') },
  { title: tr('镜像识别'), date: '2022-02', detail: tr('NIRCam 对亮星 HD 84406 拍摄，找到 18 块镜片各自形成的模糊星像，并确认每个像来自哪块镜片。') },
  { title: tr('镜片排列'), date: tr('2022-02-18 完成'), detail: tr('倾斜各镜片，把 18 个星像排成与镜面相同的六边形阵列，并修正每块镜片的曲率（离焦）。') },
  { title: tr('星像叠加'), date: tr('2022-02-25 前后'), detail: tr('分三组把 18 个星像移到视场中心叠成一个，但此时各镜片的光还没有同相干涉。') },
  { title: tr('粗共相'), date: '2022-03', detail: tr('用色散条纹传感器测量镜片之间的高度差（piston），把误差从微米级降到几百纳米。') },
  { title: tr('精共相'), date: tr('2022-03-11 完成'), detail: tr('用离焦相位反演测量整个波前，反复迭代，使 18 块镜片如同一整块镜子。') },
  { title: tr('多视场校准与迭代'), date: '2022-04', detail: tr('在各仪器视场上检查并微调副镜，使整个焦面都达到衍射极限，之后例行监测。') }
];

export const FACTS = {
  aperture: 6.5, area: 25.4, hubbleArea: 4.0, efl: 131.4, fNumber: 20,
  bandLo: 0.6, bandHi: 28.5, mass: 6161, launchMass: 6500,
  sunshieldHot: 383, sunshieldCold: 36, telescopeTemp: 50,
  l2Distance: 1.5e6, l2Arrival: 29.5, haloMin: 250000, haloMax: 832000, haloPeriod: 182,
  actuators: 132, actuatorStep: 10, actuatorTravel: 12.5, segmentTolerance: 50,
  solarIn: 200e3, passThrough: 23e-3
};
