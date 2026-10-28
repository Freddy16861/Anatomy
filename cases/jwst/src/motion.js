import { tr } from './i18n.js';
// Deterministic pose model. Every animation frame, readout and test samples sample(mode, p).
import { EVENTS, ALIGN_STEPS, FACTS } from './data.js';
import { clamp, smooth, lerp, SEGMENTS, SEGMENT_ERRORS, distanceFromEarth, layerTemperatures, coldSideShadowed } from './physics.js';

export const MODES = {
  deploy: { title: tr('展开时间线'), en: 'DEPLOYMENT', duration: 32, phases: EVENTS.map(e => e.title), detail: tr('从发射时折叠在整流罩里的形态，到 14 天后完全展开。进度条按事件分配时长，读数里的日期和距离按真实时间计算。') },
  explode: { title: tr('爆炸拆解'), en: 'EXPLODED VIEW', duration: 5, phases: [tr('完整装配'), tr('分层展开'), tr('结构已展开')], detail: tr('八个系统沿各自方向分开。点选任意系统查看参数与资料依据；遮阳罩五层的间距放大约 8 倍。') },
  optics: { title: tr('光路追踪'), en: 'LIGHT PATH', duration: 8, phases: [tr('星光入射'), tr('主镜汇聚'), tr('副镜回射'), tr('三镜与精调镜'), tr('进入仪器')], detail: tr('平行星光经主镜（抛物面近似）汇聚到副镜，穿过主镜中心孔进入后光学组件，再分给各仪器。选择波长查看衍射极限与对应仪器。') },
  thermal: { title: tr('冷热两面'), en: 'THERMAL', duration: 10, phases: [tr('冷侧受照'), tr('安全姿态'), tr('冷侧受照')], detail: tr('扫动太阳俯仰角，观察五层温度如何变化，以及超出姿态范围后阳光是否越过遮阳罩边缘照到镜面。温度来自一维辐射网络模型。') },
  align: { title: tr('镜面校准'), en: 'WAVEFRONT', duration: 18, phases: ALIGN_STEPS.map(s => s.title), detail: tr('18 个模糊星像如何变成一个衍射极限的星点。右上角的星像由瞳面实时傅里叶变换算出（λ = 2 µm），镜片位移在三维中放大显示。') },
  orbit: { title: tr('飞往 L2'), en: 'ORBIT', duration: 14, phases: [tr('转移轨道'), tr('入轨 L2'), tr('晕轨道运行')], detail: tr('约 29.5 天到达日地 L2 点附近，然后在半年一圈的晕轨道上运行。L2 跟着地球绕太阳公转，遮阳罩始终朝向太阳、地球和月球。图中距离不按比例。') }
};

// Give every event equal screen time and let the long quiet stretches pass quickly.
const KEYS = (() => {
  const k = [[0, 0]]; let u = 0;
  EVENTS.forEach((e, i) => {
    if (i) { u += 0.35; k.push([u, e.t0]); }
    u += 1; k.push([u, e.t1]);
  });
  u += 0.6; k.push([u, 14.6]);
  return k.map(([a, t]) => [a / u, t]);
})();
export function deployDay(p) {
  p = clamp(p);
  for (let i = 1; i < KEYS.length; i++) if (p <= KEYS[i][0]) { const [a, ta] = KEYS[i - 1], [b, tb] = KEYS[i]; return lerp(ta, tb, (p - a) / (b - a || 1)); }
  return KEYS.at(-1)[1];
}
const ev = (key, t) => { const e = EVENTS.find(x => x.key === key); return smooth(e.t0, e.t1, t); };
export function deployState(day) {
  const s = {
    solar: ev('solar', day), antenna: ev('antenna', day), forwardPallet: ev('forwardPallet', day), aftPallet: ev('aftPallet', day),
    tower: ev('tower', day), flap: ev('flap', day), boomL: ev('boomL', day), boomR: ev('boomR', day),
    layers: [ev('layer1', day), ev('layer23', day), ev('layer23', day), ev('layer45', day), ev('layer45', day)],
    secondary: ev('secondary', day), radiator: ev('radiator', day), wingL: ev('wingL', day), wingR: ev('wingR', day)
  };
  return s;
}
export const DEPLOYED = deployState(99);

function alignPose(p) {
  // Step boundaries in progress units: lock release, identify, align, stack, coarse, fine, multi-field.
  const b = [0, 0.1, 0.27, 0.42, 0.57, 0.71, 0.86, 1];
  let step = 0; for (let i = 1; i < ALIGN_STEPS.length; i++) if (p >= b[i]) step = i;
  const lock = smooth(b[0], b[1], p), arrange = smooth(b[2], b[3], p), stack = smooth(b[3], b[4], p);
  const coarse = smooth(b[4], b[5], p), fine = smooth(b[5], b[6], p), field = smooth(b[6], b[7], p);
  const segments = SEGMENTS.map((s, i) => {
    const e = SEGMENT_ERRORS[i], formation = [s.z * 0.75, s.y * 0.75];
    const spot = [0, 1].map(j => lerp(lerp(e.spot[j], formation[j], arrange), 0, stack));
    const defocus = lerp(lerp(e.defocus, 0.12 * Math.sign(e.fine || 1), arrange), 0.03 * Math.sign(e.fine || 1), fine);
    const piston = lerp(lerp(lerp(e.piston, e.fine * 2.2, coarse), e.fine * 0.8, fine), e.fine * 0.5, field);
    return { spot, defocus, piston, travel: lock };
  });
  return { step, segments, light: p >= b[1], lock };
}

export function sample(mode, progress) {
  const p = clamp(progress);
  const out = { mode, p, explode: 0, phase: 0, day: 14.6, deploy: DEPLOYED, ray: 0, pitch: 0, align: null, orbitDay: 0 };
  if (mode === 'deploy') {
    out.day = deployDay(p); out.deploy = deployState(out.day);
    let phase = 0; EVENTS.forEach((e, i) => { if (out.day >= e.t0 - 1e-9) phase = i; }); out.phase = phase;
    out.distance = distanceFromEarth(out.day);
  } else if (mode === 'explode') {
    out.explode = smooth(0.05, 0.94, p); out.phase = p < 0.05 ? 0 : p < 0.94 ? 1 : 2;
  } else if (mode === 'optics') {
    out.ray = smooth(0.02, 0.92, p);
    out.phase = out.ray < 0.18 ? 0 : out.ray < 0.42 ? 1 : out.ray < 0.62 ? 2 : out.ray < 0.84 ? 3 : 4;
  } else if (mode === 'thermal') {
    out.pitch = lerp(-58, 18, smooth(0.04, 0.96, p));
    out.shadowed = coldSideShadowed(out.pitch);
    out.phase = out.shadowed ? 1 : out.pitch < 0 ? 0 : 2;
    out.temperatures = layerTemperatures(5, Math.abs(out.pitch));
  } else if (mode === 'align') {
    out.align = alignPose(p); out.phase = out.align.step;
  } else if (mode === 'orbit') {
    out.orbitDay = p < 0.5 ? FACTS.l2Arrival * smooth(0, 0.5, p) : FACTS.l2Arrival + (p - 0.5) / 0.5 * FACTS.haloPeriod;
    out.phase = out.orbitDay < 29 ? 0 : out.orbitDay < 34 ? 1 : 2;
    out.distance = distanceFromEarth(out.orbitDay);
  }
  return out;
}

// Schematic orbit positions (display units, not to scale): Earth at origin, Sun toward -x.
export function orbitPosition(day) {
  const L2 = 10;
  // Halo: a tilted loop around L2, wide in the ecliptic (z), tall out of it (y), shallow along the Sun line (x).
  const halo = a => [L2 + 0.7 * Math.cos(a), 1.7 * Math.cos(a), 2.7 * Math.sin(a)];
  const a0 = Math.PI * 0.85;
  if (day <= FACTS.l2Arrival) {
    const u = clamp(day / FACTS.l2Arrival), e = 1 - (1 - u) ** 1.7, end = halo(a0);
    // Transfer arc leaves Earth and joins the halo smoothly.
    return [end[0] * e, end[1] * e + 0.6 * Math.sin(Math.PI * u), end[2] * u ** 1.3 + 1.2 * Math.sin(Math.PI * u)];
  }
  return halo(a0 + 2 * Math.PI * (day - FACTS.l2Arrival) / FACTS.haloPeriod);
}

// Earth's motion for the Sun-centred orbit view. Angle zero is an arbitrary display start.
export const EARTH_TILT = 23.44 * Math.PI / 180;
export const SIDEREAL_YEAR = 365.256, SYNODIC_MONTH = 29.53;
export const earthOrbitAngle = day => 2 * Math.PI * day / SIDEREAL_YEAR - Math.PI / 2;
// In the frame turning with the Earth, the Moon completes one lap per synodic month.
export const moonPhaseAngle = day => 2 * Math.PI * day / SYNODIC_MONTH;
