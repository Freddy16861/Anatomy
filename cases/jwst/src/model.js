import { tr } from './i18n.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GEOM, SYSTEMS } from './data.js';
import { SEGMENTS, pmSag, pmFocal, shieldRise, clamp } from './physics.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HALF_PI = Math.PI / 2;
export const LAYERS = 5;
// Lower/upper secondary strut feet and secondary attachment points (OTE frame, metres).
export const SMSS = { hinge: [0.35, -3.1], lowerZ: 1.2, upper: [0.35, 3.45], smLower: [7.0, -0.25], smUpper: [7.0, 0.3], stowAngle: 0.883 };

export function createObservatory() {
  const root = new THREE.Group(); root.name = 'JWST';
  const selectable = [], assemblies = [], movers = {};
  let partCount = 0;
  const mats = {
    gold: new THREE.MeshStandardMaterial({ color: 0xf2b84a, metalness: 1, roughness: 0.2, envMapIntensity: 1.2 }),
    goldBack: new THREE.MeshStandardMaterial({ color: 0x8c6a2c, metalness: 0.9, roughness: 0.35 }),
    composite: new THREE.MeshStandardMaterial({ color: 0x24272b, metalness: 0.35, roughness: 0.62 }),
    black: new THREE.MeshStandardMaterial({ color: 0x111316, metalness: 0.2, roughness: 0.8 }),
    strut: new THREE.MeshStandardMaterial({ color: 0x3a3f45, metalness: 0.45, roughness: 0.5 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xc4cad0, metalness: 0.85, roughness: 0.28 }),
    mli: new THREE.MeshStandardMaterial({ color: 0xc9a46a, metalness: 0.75, roughness: 0.42 }),
    actuator: new THREE.MeshStandardMaterial({ color: 0x9aa4ad, metalness: 0.8, roughness: 0.3 }),
    solar: new THREE.MeshStandardMaterial({ color: 0x1b2a4a, metalness: 0.55, roughness: 0.3 }),
    radiator: new THREE.MeshStandardMaterial({ color: 0xdfe3e6, metalness: 0.4, roughness: 0.38 }),
    layerTop: new THREE.MeshStandardMaterial({ color: 0x5f5d72, metalness: 0.85, roughness: 0.58, side: THREE.DoubleSide, envMapIntensity: 0.35 }),
    layerSun: new THREE.MeshStandardMaterial({ color: 0x9a6fb4, metalness: 0.75, roughness: 0.34, side: THREE.DoubleSide, envMapIntensity: 0.4 })
  };
  const instrumentMats = {};

  function assembly(parent, key, offset, label, pos = [0, 0, 0]) {
    const g = new THREE.Group(); g.position.set(...pos);
    g.userData = { system: key, offset: V(...offset), label, home: g.position.clone() };
    parent.add(g); assemblies.push(g); return g;
  }
  function mesh(g, geometry, material, pos = [0, 0, 0], system = g.userData.system) {
    const o = new THREE.Mesh(geometry, material); o.position.set(...pos);
    o.castShadow = o.receiveShadow = true; o.userData.system = system; g.add(o); partCount++; return o;
  }
  const box = (g, w, h, d, pos, mat, sys) => mesh(g, new THREE.BoxGeometry(w, h, d), mat, pos, sys);
  function rodGeometry(a, b, r) {
    const av = V(...a), bv = V(...b), d = bv.clone().sub(av), geo = new THREE.CylinderGeometry(r, r, d.length(), 10);
    const m = new THREE.Matrix4().compose(av.clone().add(bv).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1));
    return geo.applyMatrix4(m);
  }
  const rods = (g, pairs, r, mat, sys) => { const o = mesh(g, mergeGeometries(pairs.map(([a, b]) => rodGeometry(a, b, r))), mat, [0, 0, 0], sys); partCount += pairs.length - 1; return o; };
  function hexShape(flat, inset = 0) {
    const R = (flat - inset) / Math.sqrt(3), s = new THREE.Shape();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, p = [R * Math.cos(a), R * Math.sin(a)]; i ? s.lineTo(...p) : s.moveTo(...p); }
    s.closePath(); return s;
  }

  // ---------------- Spacecraft bus (hot side) ----------------
  const bus = assembly(root, 'bus', [0, -4.8, 0], tr('航天器平台'));
  box(bus, 2.0, 1.3, 2.0, [-0.9, -1.1, 0], mats.mli);
  box(bus, 2.06, 0.06, 2.06, [-0.9, -0.48, 0], mats.black);
  box(bus, 2.02, 0.05, 2.02, [-0.9, -1.74, 0], mats.black);
  for (const z of [-1, 1]) for (const x of [-1.85, 0.05]) mesh(bus, new THREE.ConeGeometry(0.06, 0.14, 10), mats.silver, [x, -1.78, z * 0.9]).rotation.x = Math.PI;
  for (const z of [-0.45, 0.45]) { const t = box(bus, 0.18, 0.22, 0.18, [0.12, -1.25, z], mats.silver); t.rotation.z = -0.5; }
  // Core frame supporting the pallets, booms and tower base.
  box(bus, 5.8, 0.07, 1.8, [-0.75, -0.4, 0], mats.composite);
  // Solar array: five hinged panels, accordion-folded at launch.
  const solarRoot = new THREE.Group(); solarRoot.position.set(-1.92, -1.25, 0); bus.add(solarRoot);
  const solarPanels = []; let prev = solarRoot;
  for (let i = 0; i < 5; i++) {
    const hinge = new THREE.Group(); if (i) hinge.position.set(-1.22, 0, 0); prev.add(hinge);
    const p = mesh(hinge, new THREE.BoxGeometry(1.2, 0.035, 1.9), mats.solar, [-0.61, 0, 0], 'bus');
    box(hinge, 1.2, 0.012, 1.94, [-0.61, -0.025, 0], mats.silver, 'bus');
    void p; solarPanels.push(hinge); prev = hinge;
  }
  // High-gain antenna on a folding boom.
  const hga = new THREE.Group(); hga.position.set(0.0, -1.76, 0.75); bus.add(hga);
  rods(hga, [[[0, 0, 0], [0, -0.9, 0]]], 0.03, mats.silver, 'bus');
  const dish = mesh(hga, new THREE.SphereGeometry(0.42, 24, 8, 0, Math.PI * 2, 0, 0.62), mats.radiator, [0, -1.25, 0], 'bus');
  dish.rotation.x = Math.PI;
  movers.solarPanels = solarPanels; movers.hga = hga;

  // ---------------- Sunshield ----------------
  const shield = assembly(root, 'sunshield', [0, -1.7, 0], tr('遮阳罩'));
  const pallet = (x, len, dir) => {
    const g = new THREE.Group(); g.position.set(x, -0.35, 0); shield.add(g);
    box(g, len, 0.06, 1.7, [dir * len / 2, 0, 0], mats.composite, 'sunshield');
    rods(g, [[[0, 0.04, 0.8], [dir * len, 0.04, 0.8]], [[0, 0.04, -0.8], [dir * len, 0.04, -0.8]], [[0, 0.04, 0.8], [dir * len, 0.04, -0.8]]], 0.035, mats.strut, 'sunshield');
    const tip = new THREE.Group(); tip.position.set(dir * len, 0, 0); g.add(tip);
    return { g, tip, dir };
  };
  const fPallet = pallet(GEOM.forwardHinge, GEOM.shieldHalfWidth - GEOM.forwardHinge, 1);
  const aPallet = pallet(GEOM.aftHinge, GEOM.shieldHalfWidth + GEOM.aftHinge, -1);
  // Spreader bars at the pallet tips: span sideways with the booms, stand up to hold the layers apart.
  const spreaders = [];
  for (const p of [fPallet, aPallet]) for (const side of [-1, 1]) {
    const s = new THREE.Group(); p.tip.add(s);
    mesh(s, new THREE.CylinderGeometry(0.03, 0.03, 1, 8), mats.strut, [0, 0, 0], 'sunshield');
    spreaders.push({ group: s, side, pallet: p });
  }
  // Momentum flap on the aft pallet tip.
  const flap = new THREE.Group(); aPallet.tip.add(flap);
  box(flap, 1.3, 0.04, 1.8, [-0.65, 0, 0], mats.layerTop, 'sunshield');
  rods(flap, [[[0, 0, 0.88], [-1.3, 0, 0.88]], [[0, 0, -0.88], [-1.3, 0, -0.88]]], 0.025, mats.strut, 'sunshield');
  // Mid-booms: six nested telescoping tubes per side.
  const booms = [];
  for (const side of [-1, 1]) {
    const tubes = [];
    for (let j = 0; j < 6; j++) {
      const t = mesh(shield, new THREE.CylinderGeometry(0.075 - j * 0.008, 0.075 - j * 0.008, 1, 12), mats.silver, [0, 0, 0], 'sunshield');
      t.rotation.x = HALF_PI; tubes.push(t);
    }
    const post = mesh(shield, new THREE.CylinderGeometry(0.03, 0.03, 1, 8), mats.strut, [0, 0, 0], 'sunshield');
    booms.push({ side, tubes, post });
  }
  // Membranes: a deformable grid per layer, recomputed from the pose.
  // Each layer: a sun-facing front mesh (doped-silicon purple on layers 1-2) and an aluminium back mesh.
  const NU = 56, NV = 34, layers = [], layerBacks = [];
  for (let i = 0; i < LAYERS; i++) {
    const geo = new THREE.PlaneGeometry(1, 1, NU, NV);
    const front = (i < 2 ? mats.layerSun : mats.layerTop).clone(); front.side = THREE.FrontSide;
    const back = mats.layerTop.clone(); back.side = THREE.BackSide;
    const m = mesh(shield, geo, front, [0, 0, 0], 'sunshield'), b = mesh(shield, geo, back, [0, 0, 0], 'sunshield');
    m.castShadow = b.castShadow = i > 2; m.frustumCulled = b.frustumCulled = false; m.userData.layer = b.userData.layer = i;
    layers.push(m); layerBacks.push(b); partCount--;
  }
  movers.layers = layers;

  // ---------------- Tower ----------------
  const tower = assembly(root, 'tower', [0, 0.25, 0], tr('可伸展塔'));
  const [tx, ty] = GEOM.towerBase;
  mesh(tower, new THREE.CylinderGeometry(0.24, 0.26, 0.95, 20), mats.composite, [tx, ty + 0.475, 0]);
  const inner = mesh(tower, new THREE.CylinderGeometry(0.17, 0.17, 1.6, 20), mats.silver, [tx, 0, 0]);
  for (let k = 0; k < 4; k++) { const a = k * HALF_PI + 0.4; rods(tower, [[[tx + 0.45 * Math.cos(a), ty, 0.45 * Math.sin(a)], [tx + 0.2 * Math.cos(a), ty + 0.9, 0.2 * Math.sin(a)]]], 0.025, mats.strut); }
  movers.towerInner = inner;

  // ---------------- Optical telescope element (OTE) ----------------
  const ote = new THREE.Group(); root.add(ote); ote.name = 'OTE';
  const oteHome = V(...GEOM.pmVertex);
  const mirror = assembly(ote, 'mirror', [1.1, 0, 0], tr('主镜'));
  const backplane = assembly(ote, 'backplane', [0, 0, 0], tr('背板'));
  const wingHingeZ = 1.5 * (GEOM.segFlat + GEOM.segGap) * Math.sqrt(3) / 2, wingHingeX = -0.28;
  const wings = {};
  for (const side of [-1, 1]) {
    const m = new THREE.Group(); m.position.set(wingHingeX, 0, side * wingHingeZ); mirror.add(m);
    const b = new THREE.Group(); b.position.copy(m.position); backplane.add(b);
    wings[side] = { mirror: m, back: b };
  }
  const f = pmFocal(), faceGeo = new THREE.ExtrudeGeometry(hexShape(GEOM.segFlat), { depth: 0.05, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
  // Extruded along +z, then turned so the mirror face points +x; hexagon points lie along z, flats along y.
  faceGeo.rotateY(HALF_PI); faceGeo.translate(-0.05, 0, 0);
  const backGeo = new THREE.ExtrudeGeometry(hexShape(GEOM.segFlat, 0.08), { depth: 0.1, bevelEnabled: false });
  backGeo.rotateY(HALF_PI); backGeo.translate(-0.33, 0, 0);
  const actuatorGeo = (() => {
    const parts = [], R = 0.42;
    for (let k = 0; k < 3; k++) {
      const a = k * 2 * Math.PI / 3 + Math.PI / 6, b = a + 0.5, c = a - 0.5;
      const foot = [-0.23, R * Math.sin(a), R * Math.cos(a)];
      parts.push(rodGeometry([-0.06, R * 0.8 * Math.sin(b), R * 0.8 * Math.cos(b)], foot, 0.016), rodGeometry([-0.06, R * 0.8 * Math.sin(c), R * 0.8 * Math.cos(c)], foot, 0.016));
      parts.push(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 10).rotateZ(HALF_PI).translate(...foot));
    }
    parts.push(rodGeometry([-0.06, 0, 0], [-0.23, 0, 0], 0.03)); // radius-of-curvature actuator
    return mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g));
  })();
  const segmentGroups = [];
  for (const s of SEGMENTS) {
    const sag = pmSag(s.y * s.y + s.z * s.z), normal = V(1, -s.y / (2 * f), -s.z / (2 * f)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), normal);
    const parent = s.wing ? wings[s.wing].mirror : mirror, bParent = s.wing ? wings[s.wing].back : backplane;
    const base = V(sag, s.y, s.z); if (s.wing) base.sub(wings[s.wing].mirror.position);
    const g = new THREE.Group(); g.position.copy(base); g.quaternion.copy(q); parent.add(g);
    g.userData = { home: base.clone(), homeQ: q.clone(), seg: s };
    mesh(g, faceGeo, mats.gold, [0, 0, 0], 'mirror');
    mesh(g, actuatorGeo, mats.actuator, [0, 0, 0], 'mirror'); partCount += 6;
    const back = mesh(bParent, backGeo, mats.composite, [0, 0, 0], 'backplane');
    back.position.copy(base); back.quaternion.copy(q);
    segmentGroups.push(g);
  }
  // Backplane truss behind the centre section, and its support fixture down to the tower.
  const towerTopLocal = [tx - GEOM.pmVertex[0], 1.3 - GEOM.pmVertex[1], 0];
  const trussPairs = [];
  for (const y of [-2.3, -1, 0.4, 1.8, 3.0]) for (const z of [-1.4, 0, 1.4]) trussPairs.push([[-0.45, y, z], [-0.85, y * 0.85, z * 0.7]]);
  for (const z of [-1.4, 0, 1.4]) trussPairs.push([[-0.85, -2.0, z * 0.7], [-0.85, 2.6, z * 0.7]]);
  for (const y of [-2.0, 0.3, 2.6]) trussPairs.push([[-0.85, y, -1.0], [-0.85, y, 1.0]]);
  rods(backplane, trussPairs, 0.03, mats.strut);
  rods(backplane, [[towerTopLocal, [-0.5, -2.6, 0.9]], [towerTopLocal, [-0.5, -2.6, -0.9]], [towerTopLocal, [-1.2, -1.45, 0.8]], [towerTopLocal, [-1.2, -1.45, -0.8]], [towerTopLocal, [-0.5, -1.8, 0]]], 0.05, mats.composite);
  mesh(backplane, new THREE.CylinderGeometry(0.2, 0.24, 0.16, 16), mats.composite, [towerTopLocal[0], towerTopLocal[1] + 0.08, 0]);

  // Secondary mirror support structure: rotates about the lower strut feet.
  const secondary = assembly(ote, 'secondary', [2.4, 0, 0], tr('副镜'));
  const smssPivot = new THREE.Group(); smssPivot.position.set(SMSS.hinge[0], SMSS.hinge[1], 0); secondary.add(smssPivot);
  const rel = (x, y) => [x - SMSS.hinge[0], y - SMSS.hinge[1]];
  const [slx, sly] = rel(...SMSS.smLower);
  rods(smssPivot, [[[0, 0, SMSS.lowerZ], [slx, sly, 0.22]], [[0, 0, -SMSS.lowerZ], [slx, sly, -0.22]]], 0.045, mats.strut, 'secondary');
  mesh(smssPivot, new THREE.CylinderGeometry(0.08, 0.08, SMSS.lowerZ * 2, 12).rotateX(HALF_PI), mats.silver, [0, 0, 0], 'secondary'); // hinge line
  const smPos = rel(GEOM.pmSmDistance, 0);
  const smGeo = new THREE.CylinderGeometry(GEOM.smDiameter / 2, GEOM.smDiameter / 2, 0.06, 40); smGeo.rotateZ(HALF_PI);
  mesh(smssPivot, smGeo, mats.gold, [smPos[0], smPos[1], 0], 'secondary');
  mesh(smssPivot, new THREE.CylinderGeometry(0.42, 0.45, 0.22, 6).rotateZ(HALF_PI), mats.composite, [smPos[0] + 0.15, smPos[1], 0], 'secondary');
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; mesh(smssPivot, new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8).rotateZ(HALF_PI), mats.actuator, [smPos[0] + 0.33, smPos[1] + 0.25 * Math.sin(a), 0.25 * Math.cos(a)], 'secondary'); }
  // Upper strut: two links with a knee, solved each frame.
  const upperA = mesh(secondary, new THREE.CylinderGeometry(0.045, 0.045, 1, 10), mats.strut, [0, 0, 0], 'secondary');
  const upperB = mesh(secondary, new THREE.CylinderGeometry(0.045, 0.045, 1, 10), mats.strut, [0, 0, 0], 'secondary');
  const knee = mesh(secondary, new THREE.SphereGeometry(0.07, 12, 8), mats.silver, [0, 0, 0], 'secondary');
  // Aft optics subsystem through the centre hole.
  const aos = assembly(ote, 'aos', [1.3, 0, 0], tr('后光学组件'));
  box(aos, 1.6, 0.62, 0.74, [-0.1, 0, 0], mats.black);
  box(aos, 0.08, 0.9, 1.0, [0.72, 0, 0], mats.black);
  mesh(aos, new THREE.CylinderGeometry(0.16, 0.16, 0.03, 20).rotateZ(HALF_PI).rotateY(0.35), mats.gold, [-0.95, -0.06, 0]);
  mesh(aos, new THREE.CylinderGeometry(0.09, 0.09, 0.02, 16).rotateZ(HALF_PI).rotateY(-0.6), mats.gold, [-0.45, -0.32, 0]);
  // Integrated science instrument module behind the backplane.
  const isim = assembly(ote, 'isim', [-2.6, 0.3, 0], tr('科学仪器舱'));
  box(isim, 1.4, 2.2, 2.0, [-1.65, -0.3, 0], mats.composite);
  for (const [key, colour, pos] of [['nircam', 0x3d6f8c, [-1.65, -0.85, -0.6]], ['nirspec', 0x3f7a5f, [-1.65, -0.85, 0.6]], ['miri', 0x8c4a3a, [-1.65, 0.3, -0.6]], ['niriss', 0x8a7c3e, [-1.65, 0.3, 0.6]]]) {
    instrumentMats[key] = new THREE.MeshStandardMaterial({ color: colour, metalness: 0.4, roughness: 0.5 });
    const b = box(isim, 1.46, 0.9, 0.86, pos, instrumentMats[key]); b.userData.instrument = key;
  }
  mesh(isim, new THREE.CylinderGeometry(0.18, 0.18, 0.7, 16), mats.silver, [-1.65, 1.05, -0.5]); // MIRI cryocooler line, simplified
  const adir = new THREE.Group(); adir.position.set(-2.42, -1.35, 0); isim.add(adir);
  box(adir, 0.05, 2.44, 1.22, [0, 1.22, 0], mats.radiator, 'isim');
  rods(adir, [[[0.02, 0.2, 0.55], [0.02, 2.3, 0.55]], [[0.02, 0.2, -0.55], [0.02, 2.3, -0.55]]], 0.02, mats.silver, 'isim');
  for (const z of [-1.08, 1.08]) box(isim, 1.1, 1.5, 0.04, [-1.65, 0.0, z], mats.radiator);

  // Every mesh inherits its system for picking; collect selectable meshes.
  root.traverse(o => { if (o.isMesh && o.userData.system) selectable.push(o); });
  const homes = assemblies.map(g => g.position.clone());

  // ---------- pose application ----------
  const layerBase = (i, tension, towerUp) => GEOM.shieldBaseY * towerUp + -0.3 * (1 - towerUp) + i * (0.004 + (GEOM.layerGapCentre - 0.004) * tension);
  function membranePoint(i, u, v, d, out, spread = 0) {
    // u along x in [-1,1], v along z in [-1,1]; d = deploy state.
    const scale = 1 - i * GEOM.layerShrink, W = GEOM.shieldHalfWidth * scale, bx = GEOM.shieldBoomX;
    const boom = v < 0 ? d.boomL : d.boomR;
    const tension = d.layers[i];
    const x = u * W;
    const L = GEOM.shieldHalfLength * scale, k = GEOM.shieldCornerZ * scale;
    const zmax = x >= bx ? L + (k - L) * (x - bx) / (W - bx) : L + (k - L) * (bx - x) / (W + bx);
    const gathered = 0.45 + (k - 0.45) * 0; // folded strip half-width before the booms move
    const span = gathered + (zmax - gathered) * boom;
    const z = v * span;
    const edge = Math.max(Math.abs(u), Math.abs(v)) ** 2;
    let y = layerBase(i, tension, d.tower) + shieldRise(x) * tension + i * (GEOM.layerGapEdge - GEOM.layerGapCentre) * edge * tension;
    // Untensioned film sags and wrinkles; folded film zig-zags.
    y += i * spread * 0.32;
    y += (1 - tension) * (0.008 * Math.sin(u * 11 + i) * Math.sin(v * 8) - 0.08 * (1 - edge) * boom + 0.12 * Math.abs(Math.sin(v * 9)) * (1 - boom));
    // Pallet folding: the film beyond each hinge rides on the pallet.
    let px = x, py = y;
    const hinge = x > GEOM.forwardHinge ? [GEOM.forwardHinge, 1, d.forwardPallet] : x < GEOM.aftHinge ? [GEOM.aftHinge, -1, d.aftPallet] : null;
    if (hinge) {
      const [hx, dir, pal] = hinge, a = dir * (1 - pal) * HALF_PI, dx = x - hx, dy = y + 0.35;
      px = hx + dx * Math.cos(a) - dy * Math.sin(a); py = -0.35 + dx * Math.sin(a) + dy * Math.cos(a);
    }
    return out.set(px, py, z);
  }
  const tmp = V(0, 0, 0);
  function updateMembranes(d, spread) {
    const show = Math.max(d.forwardPallet, d.aftPallet) > 0.001;
    layers.forEach((m, i) => {
      m.visible = layerBacks[i].visible = show;
      if (!show) return;
      const pos = m.geometry.attributes.position;
      for (let iv = 0; iv <= NV; iv++) for (let iu = 0; iu <= NU; iu++) {
        const idx = iv * (NU + 1) + iu;
        membranePoint(i, iu / NU * 2 - 1, iv / NV * 2 - 1, d, tmp, spread);
        pos.setXYZ(idx, tmp.x, tmp.y, tmp.z);
      }
      pos.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere();
    });
  }
  function placeRod(o, a, b) {
    const d = b.clone().sub(a); o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); o.scale.set(1, Math.max(d.length(), 1e-4), 1);
  }
  let lastKey = '';
  function update(pose, opts = {}) {
    const d = pose.deploy, e = pose.explode;
    assemblies.forEach((g, i) => g.position.copy(homes[i]).addScaledVector(g.userData.offset, e));
    // OTE rides on the tower and moves up when exploded.
    ote.position.copy(oteHome); ote.position.y += -GEOM.towerTravel * (1 - d.tower) + 2.5 * e;
    inner.position.y = 1.3 - GEOM.towerTravel * (1 - d.tower) - 0.8 + 2.5 * e;
    inner.scale.y = 1 + 1.4 * e;
    // Solar array accordion and antenna boom.
    solarPanels.forEach((h, i) => { h.rotation.z = i === 0 ? HALF_PI - (HALF_PI - 0.33) * d.solar : (i % 2 ? -1 : 1) * Math.PI * (1 - d.solar) * 0.985; });
    hga.rotation.x = (1 - d.antenna) * -1.9; hga.rotation.z = d.antenna * -0.35;
    // Pallets, flap, spreader bars.
    fPallet.g.rotation.z = (1 - d.forwardPallet) * HALF_PI;
    aPallet.g.rotation.z = -(1 - d.aftPallet) * HALF_PI;
    flap.rotation.z = -(1 - d.flap) * Math.PI * 0.97 + d.flap * -0.35;
    flap.visible = true;
    for (const s of spreaders) {
      const boom = s.side < 0 ? d.boomL : d.boomR, span = (GEOM.shieldCornerZ - 0.45) * boom + 0.45;
      const height = 0.15 + 1.6 * Math.min(d.layers[4], 1) + 0.25;
      s.group.position.set(0, height / 2, s.side * span);
      s.group.children[0].scale.y = height;
    }
    // Mid-booms.
    for (const b of booms) {
      const ext = b.side < 0 ? d.boomL : d.boomR, start = 1.0, tip = start + (GEOM.shieldHalfLength - start) * ext;
      const seg = (tip - start) / 6 + 0.6;
      b.tubes.forEach((t, j) => {
        const a = start + (tip - start) * j / 6, c = Math.min(tip, a + seg);
        t.position.set(GEOM.shieldBoomX, layerBase(0, 0, d.tower) - 0.08, b.side * (a + c) / 2);
        t.scale.y = Math.max(0.02, c - a); t.visible = ext > 0.001 || j === 0;
      });
      const h = 0.2 + 1.3 * d.layers[4];
      b.post.position.set(GEOM.shieldBoomX, layerBase(0, 0, d.tower) - 0.08 + h / 2, b.side * tip); b.post.scale.y = h;
    }
    const key = JSON.stringify(d) + e.toFixed(5);
    if (key !== lastKey) { updateMembranes(d, e); lastKey = key; }
    // Secondary support.
    const stow = (1 - d.secondary) * SMSS.stowAngle;
    smssPivot.rotation.z = stow;
    const sAttach = V(...rel(...SMSS.smUpper), 0).applyAxisAngle(V(0, 0, 1), stow).add(V(SMSS.hinge[0], SMSS.hinge[1], 0));
    const A = V(SMSS.upper[0], SMSS.upper[1], 0), Ldep = V(...SMSS.smUpper, 0).distanceTo(A) / 2;
    const mid = A.clone().add(sAttach).multiplyScalar(0.5), half = A.distanceTo(sAttach) / 2, dir = sAttach.clone().sub(A).normalize();
    const kneeOff = Math.sqrt(Math.max(0, Ldep * Ldep - half * half)), kneeP = mid.clone().add(V(dir.y, -dir.x, 0).multiplyScalar(kneeOff)); // knee folds forward, in front of the mirror
    placeRod(upperA, A, kneeP); placeRod(upperB, kneeP, sAttach); knee.position.copy(kneeP);
    // Wings: fold backward about vertical hinges.
    wings[1].mirror.rotation.y = wings[1].back.rotation.y = -(1 - d.wingR) * HALF_PI;
    wings[-1].mirror.rotation.y = wings[-1].back.rotation.y = (1 - d.wingL) * HALF_PI;
    adir.rotation.z = -0.55 * d.radiator;
    // Mirror alignment: exaggerated piston and tilt per segment.
    segmentGroups.forEach((g, i) => {
      g.position.copy(g.userData.home); g.quaternion.copy(g.userData.homeQ);
      const a = pose.align?.segments[i];
      if (a) {
        const offset = -0.26 * (1 - a.travel) + a.piston * 0.05;
        g.translateX(offset);
        g.rotateZ(a.spot[1] * 0.035); g.rotateY(-a.spot[0] * 0.035);
      }
    });
    // Thermal false colour.
    if (opts.temperatures) {
      [...layers, ...layerBacks].forEach(m => { const c = heatColour(opts.temperatures[m.userData.layer]); const mt = originals.get(m); mt.color.copy(c); mt.emissive.copy(c).multiplyScalar(0.35); mt.metalness = 0.3; });
    } else {
      layers.forEach((m, i) => { const base = i < 2 ? mats.layerSun : mats.layerTop, mt = originals.get(m); mt.color.copy(base.color); mt.emissive.setHex(0); mt.metalness = base.metalness; });
      layerBacks.forEach(m => { const mt = originals.get(m); mt.color.copy(mats.layerTop.color); mt.emissive.setHex(0); mt.metalness = mats.layerTop.metalness; });
    }
    for (const [k, m] of Object.entries(instrumentMats)) m.emissive.setHex(opts.instrument === k ? 0x553311 : 0);
    applyFocus(); applyXray(!!opts.xray && !focusKey);
  }

  // ---------- selection & focus ----------
  const originals = new Map(); root.traverse(o => { if (o.isMesh) originals.set(o, o.material); });
  let selected = null, focusKey = null; const focusMats = new Map();
  function select(key) {
    selected = key;
    originals.forEach((mat, o) => {
      if (focusKey) return;
      if (!o.userData.highlightMat) { const h = mat.clone(); h.emissive = new THREE.Color(0x8a3a1c); h.emissiveIntensity = 0.12; o.userData.highlightMat = h; }
      o.material = key && o.userData.system === key && o.userData.layer === undefined ? o.userData.highlightMat : mat;
    });
  }
  function applyFocus() {
    if (!focusKey) return;
    originals.forEach((normal, o) => {
      if (!focusMats.has(o)) {
        const hi = normal.clone(), dim = normal.clone();
        hi.emissive = new THREE.Color(0xe7801f); hi.emissiveIntensity = 0.16;
        dim.transparent = true; dim.opacity = 0.09; dim.depthWrite = false;
        focusMats.set(o, { hi, dim });
      }
      const m = focusMats.get(o), active = o.userData.system === focusKey;
      if (o.userData.layer !== undefined) { m.hi.color.copy(normal.color); m.dim.color.copy(normal.color); }
      o.material = active ? m.hi : m.dim;
    });
  }
  // Optics mode: see the rays inside the aft optics and the instrument module.
  const xrayMats = new Map(); let xrayOn = false;
  function applyXray(on) {
    if (on === xrayOn && !on) return; xrayOn = on;
    originals.forEach((normal, o) => {
      if (o.userData.system !== 'aos' && o.userData.system !== 'isim') return;
      if (!on) { if (o.material === xrayMats.get(o)) o.material = normal; return; }
      if (!xrayMats.has(o)) { const x = normal.clone(); x.transparent = true; x.opacity = 0.2; x.depthWrite = false; xrayMats.set(o, x); }
      if (o.material === normal || o.material === o.userData.highlightMat) o.material = xrayMats.get(o);
    });
  }
  function setFocus(key) {
    focusKey = key;
    if (!key) { originals.forEach((m, o) => { o.material = m; }); select(selected); }
  }
  function focusBounds(key) {
    root.updateMatrixWorld(true); const b = new THREE.Box3();
    for (const o of selectable) if (o.userData.system === key && visibleChain(o)) b.expandByObject(o, true);
    return b;
  }
  const visibleChain = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  // Layer materials are per-layer clones, so thermal colouring also reaches focus clones via update.
  return { root, ote, selectable, assemblies, segmentGroups, layers, layerBacks, partCount, update, select, setFocus, focusBounds, mats, instrumentMats, membranePoint };
}

export function heatColour(T) {
  // 30 K deep blue -> 120 K cyan -> 220 K pale -> 300 K amber -> 400 K red.
  const stops = [[30, 0x1b3d8f], [70, 0x2c86c9], [130, 0x59c7d6], [220, 0xe7e1c4], [300, 0xf3a347], [400, 0xd9452b]];
  const t = clamp(T, stops[0][0], stops.at(-1)[0]);
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) {
    const [a, ca] = stops[i - 1], [b, cb] = stops[i];
    return new THREE.Color(ca).lerp(new THREE.Color(cb), (t - a) / (b - a));
  }
  return new THREE.Color(stops.at(-1)[1]);
}
export { SYSTEMS };
