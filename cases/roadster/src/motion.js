import { tr } from './i18n.js';
export const MODES = {
  explode: { title: tr('爆炸展示'), en: 'EXPLODED VIEW', duration: 4.5, phases: [tr('完整装配'), tr('分层展开'), tr('结构已展开')], detail: tr('把外壳、座舱、电池与动力系统分层展开，观察主要部件如何组成整车。') },
  inverted: { title: tr('倒挂行驶'), en: 'INVERTED DRIVE', duration: 10, phases: [tr('倒挂就位'), tr('沿顶面行驶'), tr('倒挂驻留')], detail: tr('青色气流从裙边间隙进入车底，再由车尾风机抽出；车底低压、车外高压，使整车压向顶面。金色箭头表示压差作用方向。') },
  wall: { title: tr('爬墙行驶'), en: 'VERTICAL ASCENT', duration: 9, phases: [tr('贴墙就位'), tr('沿墙面爬升'), tr('墙面驻留')], detail: tr('风机持续抽走墙面与车底之间的空气，裙边限制漏气。车底形成低压区，外侧空气压力把车压向墙面，轮胎获得附着后向上行驶。') },
  flight: { title: tr('腾空翻转'), en: 'FLIP & LAND', duration: 11, phases: [tr('加速准备'), tr('向前腾空'), tr('前进中翻转'), tr('前进并回正'), tr('接地滑行'), tr('降落完成')], detail: tr('Rocket 单座配置：尾喷推动前进、底部喷流辅助离地，差动喷流解释翻转力矩，回正后用向下喷流缓冲降落。车辆沿固定轨迹前进并落到另一端；喷嘴时序与轨迹为原理示意。') }
};
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;
export const REST_Y = 0.37;

// All animation, visible metrics and tests sample this same pure model.
// Lengths are diagram units, not verified vehicle dimensions or flight telemetry.
export function sample(mode, progress) {
  const p = clamp(progress);
  const out = { x: 0, y: REST_Y, pitch: 0, explode: 0, wheel: 0, suction: 0, thrust: 0, rearJet: 0, frontLift: 0, rearLift: 0, phase: 0, ground: 'floor', contact: true, suspension: 0 };
  if (mode === 'explode') {
    out.explode = smooth(0.05, 0.94, p);
    out.y += out.explode * 0.95;
    out.phase = p < 0.05 ? 0 : p < 0.94 ? 1 : 2;
  } else if (mode === 'inverted') {
    out.ground = 'ceiling'; out.pitch = Math.PI; out.y = 4.3 - REST_Y;
    // A pi rotation makes the local +x nose point toward world -x.
    out.x = 1.5 - 3 * smooth(0.06, 0.94, p);
    out.wheel = (out.x - 1.5) / REST_Y; out.suction = 1;
    out.phase = p < 0.06 ? 0 : p < 0.94 ? 1 : 2;
  } else if (mode === 'wall') {
    out.ground = 'wall'; out.pitch = Math.PI / 2; out.x = 3.2 - REST_Y;
    out.y = 2.5 + 1.7 * smooth(0.06, 0.94, p);
    out.wheel = -(out.y - 2.5) / REST_Y; out.suction = 1;
    out.phase = p < 0.06 ? 0 : p < 0.94 ? 1 : 2;
  } else if (mode === 'flight') {
    const u = clamp((p - 0.13) / 0.70);
    // Fixed world camera and runway make the entire forward displacement visible.
    const travel = 12 * smooth(0, 1, p);
    out.x = -6 + travel;
    out.y += 3.35 * Math.sin(Math.PI * u);
    out.pitch = -TAU * smooth(0.12, 0.88, u);
    out.wheel = -travel / REST_Y;
    const lift = smooth(0.06,0.13,p)*(1-smooth(0.25,0.31,p));
    const landing = smooth(0.68,0.74,p)*(1-smooth(0.83,0.86,p));
    const rotate = smooth(0.28,0.34,p)*(1-smooth(0.40,0.46,p));
    const correct = smooth(0.56,0.61,p)*(1-smooth(0.66,0.71,p));
    out.rearJet = smooth(0.03,0.09,p)*(1-smooth(0.24,0.30,p));
    out.frontLift = Math.max(lift,landing,correct*.75);
    out.rearLift = Math.max(lift,landing,rotate*.8);
    out.thrust = Math.max(out.rearJet,out.frontLift,out.rearLift);
    out.contact = p <= 0.13 || p >= 0.83;
    out.phase = p < 0.13 ? 0 : p < 0.28 ? 1 : p < 0.64 ? 2 : p < 0.83 ? 3 : p < 0.95 ? 4 : 5;
    const land = clamp((p - 0.83) / 0.17);
    out.suspension = p < 0.83 ? -0.025 * smooth(0, 0.12, p) * (1 - smooth(0.13, 0.2, p)) : -0.055 * Math.sin(land * Math.PI * 3) * Math.exp(-4 * land);
    // Wheel centres stay at REST_Y after contact; only sprung structure settles.
    if (p >= 0.83) out.y = REST_Y;
  }
  out.degrees = out.pitch * 180 / Math.PI;
  return out;
}
