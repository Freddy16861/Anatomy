import { tr } from './i18n.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createExterior } from './exterior.js';
import { createStorage } from './storage.js';

export const SYSTEMS = {
  body: { n: '01', title: tr('车身与座舱'), en: 'BODY & COCKPIT', source: tr('公开外形 · 内部几何示意'), text: tr('楔形外部轮廓、宽门槛与固定座椅。剖视移除近侧覆盖件，显露座舱和承载结构。'), basis: tr('现场外观与座舱展示；本图不复原未公开的碳纤维铺层。') },
  battery: { n: '02', title: tr('四区电池包'), en: 'BATTERY PACK', source: tr('现场剖切观察 · 阵列缩减'), text: tr('四个电芯区域位于底板中。上方可见代表性圆柱电芯阵列、汇流结构和冷却通道。'), basis: tr('按现场剖切照片分区；电芯数量、容量和精确尺寸不作推断。') },
  drive: { n: '03', title: tr('后双电机'), en: 'REAR DRIVE UNIT', source: tr('公开布局 · 壳体简化'), text: tr('后轴附近布置双电机和各自的逆变器。半轴连接左右后轮，散热鳍片与安装点可放大观察。'), basis: tr('依据后驱动单元展示；不加入未经确认的前电机。') },
  aero: { n: '04', title: tr('底部吸附系统'), en: 'SUCTION SYSTEM', source: tr('功能已展示 · 布置示意'), text: tr('裙边限制漏气，车尾风机抽走车底空气。车底低压与外侧大气压力之差把车压向墙面或顶面；青蓝气流与金色箭头显示流动和受力方向。'), basis: tr('参考车尾抽气风机与裙边展示；风道路径为原理示意，不是计算流体仿真。') },
  thrust: { n: '05', title: tr('冷气推进系统'), en: 'COLD-GAS THRUSTERS', source: tr('展示部件 · 安装示意'), text: tr('Thrust 的大气罐占据座椅后方；Rocket 增加副驾位置的第二个大气罐，只保留驾驶席。尾喷推动前进，差动底喷解释翻转与落地缓冲。'), basis: tr('大容积与座位占用参考现场采访；气罐精确尺寸、管路、喷嘴时序与轨迹为示意。') },
  running: { n: '06', title: tr('车轮与悬架'), en: 'RUNNING GEAR', source: tr('通用结构示意'), text: tr('轮胎、制动盘、轮毂、摆臂与弹簧构成运动骨架。行驶时车轮转动，落地时车身产生短暂缓冲。'), basis: tr('为解释运动搭建的简化结构，不是实车悬架几何。') }
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function createInternalCar() {
  const car = new THREE.Group(); car.name = 'Roadster schematic';
  const systems = {}, assemblies = [], wheels = [], fans = [], effects = [], selectable = [];
  const mats = {
    shell: new THREE.MeshStandardMaterial({ color: 0x9b9d9d, metalness: 0.78, roughness: 0.28 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x454d52, metalness: 0.72, roughness: 0.39 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xb8c2c7, metalness: 0.82, roughness: 0.28 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1a2025, metalness: 0.28, roughness: 0.66 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x101518, metalness: 0.03, roughness: 0.89 }),
    cell: new THREE.MeshStandardMaterial({ color: 0x8b999c, metalness: 0.75, roughness: 0.33 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xa98b68, metalness: 0.7, roughness: 0.37 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x344b53, metalness: 0.38, roughness: 0.18, transparent: true, opacity: 0.7, side: THREE.DoubleSide }),
    light: new THREE.MeshStandardMaterial({ color: 0xf2f3df, emissive: 0xf2f3df, emissiveIntensity: 0.75 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xa52f24, emissive: 0xa52f24, emissiveIntensity: 0.75 })
  };
  let partCount = 0;
  function group(key, offset, label) {
    const g = new THREE.Group(); g.userData = { system: key, offset: V(...offset), label };
    car.add(g); assemblies.push(g); (systems[key] ||= []).push(g); return g;
  }
  function mesh(g, geometry, material, pos = [0, 0, 0], edges = false) {
    const o = new THREE.Mesh(geometry, material); o.position.set(...pos); o.castShadow = true; o.receiveShadow = true;
    o.userData.system = g.userData.system; g.add(o); selectable.push(o); partCount++;
    if (edges) {
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 28), new THREE.LineBasicMaterial({ color: 0xd6e0e1, transparent: true, opacity: 0.14 }));
      o.add(l);
    }
    return o;
  }
  const box = (g, w, h, d, pos, mat = mats.frame, edge = true) => mesh(g, new THREE.BoxGeometry(w, h, d), mat, pos, edge);
  function cyl(g, r, h, pos, mat = mats.silver, axis = 'y', r2 = r, count = 32) {
    const o = mesh(g, new THREE.CylinderGeometry(r, r2, h, count), mat, pos);
    if (axis === 'z') o.rotation.x = Math.PI / 2;
    if (axis === 'x') o.rotation.z = Math.PI / 2;
    return o;
  }
  function tube(g, pts, r = 0.018, mat = mats.silver) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal');
    return mesh(g, new THREE.TubeGeometry(curve, Math.max(10, pts.length * 7), r, 7, false), mat);
  }
  function rod(g, a, b, r = 0.022, mat = mats.silver) {
    const av = V(...a), bv = V(...b), delta = bv.clone().sub(av);
    const o = cyl(g, r, delta.length(), av.add(bv).multiplyScalar(0.5).toArray(), mat);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), delta.normalize()); return o;
  }
  function panel(g, vertices, mat) {
    const geo = new THREE.BufferGeometry(); const v = [];
    for (let i = 1; i < vertices.length - 1; i++) v.push(...vertices[0], ...vertices[i], ...vertices[i + 1]);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.computeVertexNormals();
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2));
    const material = mat.clone(); material.side = THREE.DoubleSide; return mesh(g, geo, material, [0, 0, 0], true);
  }
  function bolt(g, x, y, z) { return cyl(g, 0.017, 0.016, [x, y, z], mats.silver, 'y', 0.017, 6); }

  const frame = group('body', [0, 0, 0], tr('承载骨架'));
  for (const z of [-0.77, 0.77]) {
    box(frame, 3.95, 0.16, 0.12, [0, 0.12, z], mats.dark);
    box(frame, 2.12, 0.07, 0.04, [0.0, 0.235, z - Math.sign(z) * 0.04], mats.silver);
    for (let i = 0; i < 9; i++) bolt(frame, -1.75 + i * 0.43, 0.206, z);
  }
  for (const x of [-1.63, -0.75, 0.72, 1.65]) box(frame, 0.09, 0.12, 1.5, [x, 0.11, 0], mats.frame);
  const shell = group('body', [0, 2.05, 0], tr('覆盖件'));
  const nearPanels = [], allShell = [];
  for (const side of [-1, 1]) {
    const z = side * 0.91;
    const p = panel(shell, [[-2.15, 0.12, z * 0.86], [-1.9, 0.48, z], [-0.95, 0.57, z], [0.6, 0.45, z], [1.65, 0.38, z], [2.25, 0.12, z * 0.8]], mats.shell);
    nearPanels.push(p); allShell.push(p);
    // Shoulder panels and separate skirts give the wedge body real thickness.
    allShell.push(panel(shell, [[-2.18, 0.14, z * 0.85], [-2.08, 0.29, z * 0.87], [-0.92, 0.58, z], [-0.92, 0.56, z * 0.70], [-1.92, 0.3, z * 0.66]], mats.shell));
    box(shell, 2.7, 0.065, 0.09, [-0.03, 0.09, z * 1.04], mats.dark);
    allShell.push(panel(shell, [[0.4, 0.43, z], [1.7, 0.38, z], [2.22, 0.12, z * 0.8], [1.66, 0.3, z * 0.71], [0.48, 0.42, z * 0.73]], mats.shell));
  }
  const hood = panel(shell, [[0.46, 0.43, -0.66], [0.46, 0.43, 0.66], [1.7, 0.30, 0.65], [2.25, 0.12, 0.72], [2.25, 0.12, -0.72], [1.7, 0.30, -0.65]], mats.shell);
  allShell.push(hood);
  const rearDeck = panel(shell, [[-2.18, 0.31, -0.68], [-2.18, 0.31, 0.68], [-0.88, 0.57, 0.70], [-0.88, 0.57, -0.70]], mats.shell);
  allShell.push(rearDeck);
  box(shell, 0.09, 0.09, 1.72, [2.22, 0.08, 0], mats.dark);
  box(shell, 0.10, 0.12, 1.76, [-2.18, 0.10, 0], mats.dark);
  box(shell, 0.025, 0.025, 1.58, [-2.245, 0.26, 0], mats.tail);
  for (const z of [-0.58, 0.58]) box(shell, 0.038, 0.023, 0.46, [2.255, 0.21, z], mats.light);
  for (const z of [-0.67, -0.36, 0, 0.36, 0.67]) box(shell, 0.46, 0.11, 0.025, [-2.06, -0.04, z], mats.dark);
  const wing = box(shell, 0.26, 0.045, 1.86, [-1.98, 0.57, 0], mats.dark);
  for (const z of [-0.55, 0.55]) box(shell, 0.05, 0.22, 0.025, [-1.97, 0.45, z], mats.frame);

  const cockpit = group('body', [0, 0.95, 0], tr('座舱'));
  box(cockpit, 1.55, 0.06, 1.28, [-0.12, 0.26, 0], mats.dark);
  box(cockpit, 0.09, 0.46, 1.39, [-0.88, 0.49, 0], mats.dark);
  for (const z of [-0.34, 0.34]) {
    box(cockpit, 0.53, 0.10, 0.46, [-0.18, 0.35, z], mats.dark);
    const seat = box(cockpit, 0.12, 0.48, 0.43, [-0.51, 0.57, z], mats.dark); seat.rotation.z = -0.18;
    box(cockpit, 0.13, 0.19, 0.24, [-0.56, 0.89, z], mats.dark);
    for (const side of [-1, 1]) box(cockpit, 0.50, 0.12, 0.043, [-0.17, 0.42, z + side * 0.23], mats.frame);
    // Seam strips run from seat edge to seat edge.
    for (let i = 0; i < 4; i++) box(cockpit, 0.012, 0.006, 0.38, [-0.32 + i * 0.12, 0.404, z], mats.frame, false);
  }
  box(cockpit, 0.22, 0.18, 1.20, [0.48, 0.55, 0], mats.dark);
  const display = box(cockpit, 0.022, 0.20, 0.30, [0.341, 0.62, 0], mats.glass); display.rotation.z = -0.14;
  const steering = mesh(cockpit, new THREE.TorusGeometry(0.122, 0.013, 7, 32), mats.silver, [0.25, 0.62, 0.34]); steering.rotation.y = Math.PI / 2;
  box(cockpit, 0.035, 0.033, 0.22, [0.25, 0.61, 0.34], mats.dark);
  rod(cockpit, [0.30, 0.57, 0.34], [0.48, 0.53, 0.34], 0.025, mats.frame);
  const windshield = panel(cockpit, [[0.52, 0.45, -0.65], [0.52, 0.45, 0.65], [0.08, 0.91, 0.57], [0.08, 0.91, -0.57]], mats.glass);
  for (const z of [-1, 1]) rod(cockpit, [0.52, 0.45, z * 0.66], [0.08, 0.93, z * 0.58], 0.027, mats.frame);
  rod(cockpit, [0.08, 0.93, -0.58], [0.08, 0.93, 0.58], 0.027, mats.frame);
  for (const side of [-1, 1]) tube(cockpit, [[-0.87, 0.51, side * 0.65], [-0.82, 0.91, side * 0.56], [-0.72, 1.0, side * 0.48], [-0.65, 1.0, side * 0.34]], 0.037, mats.frame);

  const battery = group('battery', [0, -0.65, 0], tr('电池包'));
  box(battery, 2.44, 0.10, 1.35, [0.02, -0.08, 0], mats.frame);
  for (const z of [-0.665, 0.665]) box(battery, 2.46, 0.11, 0.025, [0.02, 0.02, z], mats.silver);
  for (const x of [-1.20, 1.24]) box(battery, 0.025, 0.11, 1.32, [x, 0.02, 0], mats.silver);
  const cellGeo = new THREE.CylinderGeometry(0.027, 0.027, 0.105, 10);
  const matrix = new THREE.Matrix4(); const cellCount = 4 * 16 * 8;
  const cells = new THREE.InstancedMesh(cellGeo, mats.cell, cellCount); cells.castShadow = true; cells.receiveShadow = true; cells.userData.system = 'battery';
  let idx = 0;
  for (const x of [-0.6, 0.64]) for (const z of [-0.33, 0.33]) {
    box(battery, 1.15, 0.025, 0.59, [x, -0.016, z], mats.dark);
    for (let row = 0; row < 16; row++) for (let col = 0; col < 8; col++) {
      matrix.makeTranslation(x - 0.51 + row * 0.068, 0.049, z - 0.24 + col * 0.068);
      cells.setMatrixAt(idx++, matrix);
    }
    for (const side of [-1, 1]) box(battery, 1.10, 0.01, 0.021, [x, 0.11, z + side * 0.265], mats.copper, false);
    // Representative cooling returns, closed within each battery region.
    tube(battery, [[x - 0.54, 0.015, z - 0.22], [x - 0.54, 0.015, z + 0.29], [x, 0.015, z + 0.29], [x + 0.54, 0.015, z + 0.29], [x + 0.54, 0.015, z - 0.22]], 0.012, mats.silver);
  }
  battery.add(cells); selectable.push(cells); partCount += cellCount;
  for (const x of [-1.13, -0.7, 0, 0.7, 1.15]) for (const z of [-0.64, 0.64]) bolt(battery, x, 0.09, z);
  const junction = box(battery, 0.14, 0.1, 0.3, [-1.27, -0.06, 0], mats.dark);
  for (const z of [-0.075, 0.075]) cyl(battery, 0.027, 0.055, [-1.35, -0.06, z], mats.copper, 'x');

  const drive = group('drive', [-1.05, 0.15, 0], tr('后动力总成'));
  box(drive, 0.60, 0.12, 1.30, [-1.46, 0.025, 0], mats.frame);
  for (const z of [-0.32, 0.32]) {
    cyl(drive, 0.18, 0.47, [-1.48, 0.23, z], mats.silver, 'z');
    for (const s of [-1, 1]) cyl(drive, 0.191, 0.027, [-1.48, 0.23, z + s * 0.24], mats.frame, 'z');
    box(drive, 0.39, 0.11, 0.37, [-1.48, 0.47, z], mats.silver);
    for (let i = 0; i < 9; i++) box(drive, 0.025, 0.037, 0.35, [-1.64 + i * 0.04, 0.542, z], mats.frame, false);
    for (const xx of [-1.60, -1.36]) for (const zz of [z - 0.135, z + 0.135]) bolt(drive, xx, 0.53, zz);
    tube(drive, [[-1.30, 0.46, z], [-1.15, 0.40, z], [-1.15, 0.2, z], [-1.28, 0.2, z]], 0.018, mats.copper);
    cyl(drive, 0.038, 0.34, [-1.48, 0, Math.sign(z) * 0.71], mats.silver, 'z');
  }
  for (const z of [-0.56, 0.56]) for (const x of [-1.68, -1.26]) box(drive, 0.12, 0.12, 0.12, [x, 0.11, z], mats.dark);

  const aero = group('aero', [0, -1.07, 0], tr('吸附风道'));
  box(aero, 2.82, 0.05, 1.67, [0, -0.175, 0], mats.dark);
  for (const z of [-0.77, 0.77]) box(aero, 2.73, 0.07, 0.045, [0, -0.225, z], mats.rubber);
  for (const x of [-1.35, 1.35]) box(aero, 0.045, 0.07, 1.50, [x, -0.225, 0], mats.rubber);
  for (const z of [-.65,-.22,.22,.65]) {
    const x=-2.04;
    // View from beneath reveals the rotors, ring, guard and four mounting ears.
    const ring = mesh(aero, new THREE.TorusGeometry(0.155, 0.017, 8, 40), mats.silver, [x, -0.105, z]); ring.rotation.y = Math.PI / 2;
    const mount = new THREE.Group();mount.position.set(x,-.105,z);mount.rotation.z=Math.PI/2;aero.add(mount);
    const fan = new THREE.Group(); mount.add(fan); fans.push(fan);
    cyl(fan, 0.055, 0.025, [0, 0, 0], mats.silver);
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      const blade = box(fan, 0.105, 0.018, 0.040, [Math.cos(a) * 0.085, 0, Math.sin(a) * 0.085], mats.frame, false);
      blade.rotation.y = -a + 0.2;
    }
    for (const a of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) rod(aero, [x-.025,-.105,z], [x-.025,-.105+Math.cos(a)*.155,z+Math.sin(a)*.155], .005, mats.silver);
  }

  const thrust = group('thrust', [-0.45, 1.37, 0], tr('压力罐与阀组'));
  const mistCanvas = document.createElement('canvas'); mistCanvas.width = mistCanvas.height = 64;
  const mistContext = mistCanvas.getContext('2d');
  const mistGradient = mistContext.createRadialGradient(32,32,0,32,32,32);
  mistGradient.addColorStop(0,'rgba(245,250,255,.8)'); mistGradient.addColorStop(.28,'rgba(230,241,249,.35)'); mistGradient.addColorStop(1,'rgba(220,235,245,0)');
  mistContext.fillStyle=mistGradient; mistContext.fillRect(0,0,64,64);
  const mistTexture=new THREE.CanvasTexture(mistCanvas);
  for (const z of [-0.63, 0.63]) for (const x of [-1.92, 1.80]) {
    cyl(thrust, 0.065, 0.11, [x, -0.10, z], mats.silver, 'y', 0.042);
    const material = new THREE.SpriteMaterial({ map: mistTexture, transparent: true, opacity: 0, depthWrite: false });
    const plume = new THREE.Sprite(material); plume.position.set(x,-.49,z); thrust.add(plume);
    effects.push(plume);
  }
  for (const z of [-0.37, 0.37]) cyl(thrust, 0.068, 0.13, [-2.22, 0.32, z], mats.silver, 'x', 0.048);

  for (const x of [-1.48, 1.48]) for (const z of [-1, 1]) {
    const wheel = group('running', [x < 0 ? -0.20 : 0.20, 0, Math.sign(z) * 0.65], tr('车轮'));
    wheel.position.set(x, 0, z * 0.94); wheel.userData.home = wheel.position.clone();
    const spin = new THREE.Group(); wheel.add(spin); wheels.push(spin);
    const tire = cyl(spin, 0.37, 0.25, [0, 0, 0], mats.rubber, 'z'); tire.userData.system = 'running';
    // Rounded shoulders, radial spokes and lug nuts remain visible from either side.
    for (const side of [-1, 1]) {
      const torus = mesh(spin, new THREE.TorusGeometry(0.30, 0.068, 8, 36), mats.rubber, [0, 0, side * 0.10]);
      cyl(spin, 0.245, 0.02, [0, 0, side * 0.128], mats.dark, 'z');
      const rim = mesh(spin, new THREE.TorusGeometry(0.25, 0.014, 7, 40), mats.silver, [0, 0, side * 0.145]);
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 2 / 5;
        const spoke = box(spin, 0.205, 0.025, 0.025, [Math.cos(a) * 0.135, Math.sin(a) * 0.135, side * 0.151], mats.silver, false); spoke.rotation.z = a;
        cyl(spin, 0.011, 0.012, [Math.cos(a) * 0.06, Math.sin(a) * 0.06, side * 0.17], mats.silver, 'z', 0.011, 6);
      }
      cyl(spin, 0.055, 0.03, [0, 0, side * 0.154], mats.frame, 'z');
      for (let i = 0; i < 24; i++) {
        const a = i * Math.PI * 2 / 24;
        const tread = box(spin, 0.015, 0.015, 0.095, [Math.cos(a) * 0.368, Math.sin(a) * 0.368, side * 0.06], mats.dark, false); tread.rotation.z = a;
      }
    }
    const hub = group('running', [0, 0, z * 0.25], tr('悬架与制动'));
    cyl(hub, 0.205, 0.028, [x, 0, z * 0.80], mats.silver, 'z');
    box(hub, 0.10, 0.16, 0.09, [x + 0.17, 0.025, z * 0.80], mats.frame);
    for (const yy of [-0.08, 0.15]) for (const dx of [-0.25, 0.25]) rod(hub, [x + dx, yy, z * 0.55], [x, yy - 0.04, z * 0.80], 0.023, mats.frame);
    rod(hub, [x - 0.1, 0.04, z * 0.68], [x - 0.2, 0.36, z * 0.53], 0.026, mats.silver);
    const helix = [];
    for (let i = 0; i <= 80; i++) { const t = i / 80, a = t * Math.PI * 2 * 6; helix.push([x - 0.12 - t * 0.07 + Math.cos(a) * 0.055, 0.09 + t * 0.22, z * (0.66 - 0.11 * t) + Math.sin(a) * 0.055]); }
    tube(hub, helix, 0.009, mats.silver);
  }
  // Assign inherited IDs to nested fan and wheel meshes as well.
  for (const [key, groups] of Object.entries(systems)) groups.forEach(g => g.traverse(o => { if (o.isMesh) o.userData.system = key; }));
  // Keep meaningful assemblies independently movable, but batch their static solids.
  // This preserves small mechanical details without one GPU draw call per bolt.
  function batch(g) {
    [...g.children].filter(o => o.isGroup).forEach(batch);
    const buckets = new Map(), outlines = [];
    for (const o of [...g.children]) {
      if (!o.isMesh || o.isInstancedMesh || effects.includes(o) || nearPanels.includes(o) || o === hood || o === rearDeck) continue;
      o.updateMatrix();
      const geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      geometry.applyMatrix4(o.matrix);
      const key = o.material.uuid;
      if (!buckets.has(key)) buckets.set(key, { material: o.material, system: o.userData.system, geometries: [] });
      buckets.get(key).geometries.push(geometry);
      o.children.filter(l => l.isLineSegments).forEach(l => outlines.push(l.geometry.clone().applyMatrix4(o.matrix)));
      g.remove(o);
    }
    for (const b of buckets.values()) {
      const combined = new THREE.Mesh(mergeGeometries(b.geometries), b.material);
      combined.castShadow = combined.receiveShadow = true; combined.userData.system = b.system; g.add(combined);
    }
    if (outlines.length) g.add(new THREE.LineSegments(mergeGeometries(outlines), new THREE.LineBasicMaterial({ color: 0xd6e0e1, transparent: true, opacity: 0.14 })));
  }
  batch(car);
  selectable.length = 0;
  car.traverse(o => { if (o.isMesh && o.userData.system) selectable.push(o); });
  const homes = assemblies.map(g => g.position.clone());
  const originals = new Map();
  car.traverse(o => { if (o.isMesh && !effects.includes(o)) originals.set(o, o.material); });
  let selected = null;
  function select(key) {
    selected = key;
    originals.forEach((mat, o) => {
      if (!o.userData.highlightMat) {
        const highlight = mat.clone(); highlight.emissive = new THREE.Color(0xb34a27); highlight.emissiveIntensity = 0.045;
        o.userData.highlightMat = highlight;
      }
      o.material = key && o.userData.system === key ? o.userData.highlightMat : mat;
    });
  }
  function update(pose, time, cutaway, showShell = true) {
    car.position.set(pose.x, pose.y, 0); car.rotation.set(0, 0, pose.pitch);
    assemblies.forEach((g, i) => {
      g.position.copy(homes[i]).addScaledVector(g.userData.offset, pose.explode);
      if (g.userData.system !== 'running') g.position.y += pose.suspension;
    });
    wheels.forEach(w => { w.rotation.z = pose.wheel; });
    fans.forEach(f => { f.rotation.y = pose.suction * time * 13; });
    nearPanels.forEach(p => { p.visible = showShell && (!cutaway || pose.explode > 0.1 || p.geometry.attributes.position.getZ(0) < 0); });
    hood.visible = rearDeck.visible = showShell && (!cutaway || pose.explode > 0.1);
    shell.visible = showShell;
    effects.forEach((o, i) => {
      o.material.opacity = (i%2===0?pose.rearLift:pose.frontLift) * 0.62;
      const pulse=0.95 + 0.05 * Math.sin(time * 11 + i);
      o.scale.set(.38*pulse,.86*pulse,1);
      o.visible = pose.thrust > 0.01;
    });
  }
  return { car, systems, assemblies, partCount, cellCount, select, update, selectable, wheels, fans, effects, mats };
}

export function createCar() {
  const internal = createInternalCar();
  const oldShell = internal.assemblies.find(g=>g.userData.label===tr('覆盖件'));
  const oldCockpit = internal.assemblies.find(g=>g.userData.label===tr('座舱'));
  const exterior = createExterior(internal.wheels);
  internal.car.add(exterior.root);
  const storage=createStorage(exterior.carbonMaterial);internal.car.add(storage.root);
  const selectable=[]; internal.car.traverse(o=>{ if(o.isMesh&&o.userData.system) selectable.push(o); });
  const oldSelect=internal.select, oldUpdate=internal.update;
  let focusKey=null;
  const inspectionMaterials=new Map();
  const contextLines=new Map();internal.car.traverse(o=>{if(o.isLineSegments)contextLines.set(o,o.material.opacity);});
  function focusBounds(key) {
    internal.car.updateMatrixWorld(true);
    const bounds=new THREE.Box3();
    for(const o of selectable) {
      if(o.userData.system!==key)continue;
      let visible=true;for(let p=o;p;p=p.parent)if(!p.visible){visible=false;break;}
      if(visible)bounds.expandByObject(o,true);
    }
    return bounds;
  }
  function applyFocus() {
    if(!focusKey)return;
    for(const [o] of contextLines)o.material.opacity=.025;
    for(const o of selectable) {
      if(!inspectionMaterials.has(o)) {
        const normal=o.material,highlight=normal.clone(),dim=normal.clone();
        highlight.color?.lerp(new THREE.Color(0xffb34d),.42);
        highlight.emissive?.setHex(0xe77a19);highlight.emissiveIntensity=.28;
        highlight.transparent=false;highlight.opacity=1;highlight.depthWrite=true;
        dim.color?.setHex(0x71818c);dim.emissive?.setHex(0);dim.transparent=true;dim.opacity=.10;dim.depthWrite=false;
        inspectionMaterials.set(o,{normal,highlight,dim});
      }
      const active=o.userData.system===focusKey,m=inspectionMaterials.get(o);o.material=active?m.highlight:m.dim;
      o.material.transparent=!active;o.material.opacity=active?1:.10;o.material.depthWrite=active;
    }
  }
  return {...internal, storage, seats:exterior.seats, assemblies:[...internal.assemblies.filter(g=>g!==oldShell&&g!==oldCockpit),...exterior.assemblies,storage.root], selectable, partCount:internal.partCount+exterior.parts,
    focusBounds,
    setFocus(key) { focusKey=key;if(!key){for(const [o,m] of inspectionMaterials)o.material=m.normal;for(const [o,opacity] of contextLines)o.material.opacity=opacity;} },
    select(key) { oldSelect(key); exterior.select(key); },
    update(pose,time,cutaway,rocket=false,explain=false) {
      oldUpdate(pose,time,cutaway,false);
      const exposed=cutaway||pose.explode>.02;
      for(const g of internal.assemblies) {
        if(g.userData.system==='body'||g.userData.system==='drive'||g.userData.system==='battery') g.visible=exposed;
        if(g.userData.system==='thrust') g.traverse(o=>{if((o.isMesh||o.isLineSegments)&&!internal.effects.includes(o))o.visible=exposed;});
        if(g.userData.system==='aero')for(const o of g.children)if(o.isMesh){o.material.transparent=explain&&pose.suction>0;o.material.opacity=o.material.transparent?.22:1;o.material.depthWrite=!o.material.transparent;}
      }
      oldShell.visible=false; oldCockpit.visible=false; exterior.update(pose,cutaway,rocket,explain&&pose.suction>0);
      storage.update(pose,exposed,rocket);
      applyFocus();
    }
  };
}
