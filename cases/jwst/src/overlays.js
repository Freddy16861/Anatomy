// Explanatory layers: light rays, heat flow and the schematic orbit. Geometry comes from physics.js.
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { INSTRUMENTS, GEOM, FACTS } from './data.js';
import { opticalPath, criticalPoints, shadowed, sunDirection, clamp, shieldOutline, zmaxAt } from './physics.js';
import { orbitPosition, earthOrbitAngle, moonPhaseAngle, EARTH_TILT } from './motion.js';
import { heatColour } from './model.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const lineMaterials = [];
function line(points, colour, width = 2, opacity = 1, dashed = false) {
  const g = new LineGeometry(); g.setPositions(points.flat());
  const m = new LineMaterial({ color: colour, linewidth: width, transparent: true, opacity, depthWrite: false, dashed, dashSize: 0.25, gapSize: 0.18 });
  lineMaterials.push(m);
  const l = new Line2(g, m); l.computeLineDistances(); l.renderOrder = 5; return l;
}

// ---------- Rays ----------
export const RAY_ORIGINS = [[2.65, 0], [-2.65, 0], [1.99, 1.149], [-1.99, -1.149], [0.66, -2.298], [-0.66, 2.298], [1.33, -1.149], [-1.33, 1.149], [0, 2.3]];
export const LEG_BREAKS = [0, 0.18, 0.42, 0.62, 0.73, 0.84, 1];
export function partialPath(points, progress) {
  const out = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const a = LEG_BREAKS[i], b = LEG_BREAKS[i + 1];
    if (progress <= a) break;
    const t = clamp((progress - a) / (b - a)), p = points[i], q = points[i + 1];
    out.push(p.map((v, k) => v + (q[k] - v) * t));
    if (t < 1) break;
  }
  return out;
}
export function createRays(ote) {
  const group = new THREE.Group(); group.name = 'rays'; ote.add(group);
  const gold = new THREE.Color(0xffe2a0);
  const items = RAY_ORIGINS.map(() => { const l = line([[0, 0, 0], [0, 0, 0.001]], 0xffffff, 2.2, 0.95); l.material.vertexColors = true; group.add(l); return l; });
  const focus = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
  group.add(focus);
  let lastKey = '';
  function update(pose, visible, instrument) {
    group.visible = visible; if (!visible) return;
    const key = pose.ray.toFixed(4) + instrument; if (key === lastKey) return; lastKey = key;
    const colour = new THREE.Color(INSTRUMENTS[instrument].colour);
    RAY_ORIGINS.forEach(([y, z], i) => {
      const pts = partialPath(opticalPath(y, z, instrument).points, pose.ray);
      const l = items[i]; l.visible = pts.length > 1;
      if (pts.length < 2) return;
      l.geometry.dispose(); l.geometry = new LineGeometry(); l.geometry.setPositions(pts.flat());
      // Starlight stays warm until it leaves the fine steering mirror, then takes the instrument colour.
      l.geometry.setColors(pts.flatMap((_, k) => (k >= 6 ? colour : gold).toArray()));
      l.computeLineDistances();
    });
    const end = opticalPath(0, 0, instrument).points.at(-1);
    focus.visible = pose.ray > 0.98; focus.position.set(...end); focus.material.color.copy(colour);
  }
  return { group, update };
}

// ---------- Heat ----------
export function createThermal(root, ote) {
  const group = new THREE.Group(); group.name = 'thermal'; root.add(group);
  const marks = new THREE.Group(); ote.add(marks);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xffb24a, transparent: true, opacity: 0.85 });
  const sunArrows = [];
  for (let i = 0; i < 9; i++) {
    const a = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 8), sunMat); shaft.position.y = -1.2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 12), sunMat);
    a.add(shaft, head); group.add(a); sunArrows.push({ a, x: -5.5 + (i % 3) * 5.5 + (i > 5 ? 0 : 0), z: -4 + Math.floor(i / 3) * 4 });
  }
  // Sideways leaks between layers along the outline.
  const outline = shieldOutline(0.97), leaks = [];
  for (let k = 0; k < outline.length; k++) {
    const [x1, z1] = outline[k], [x2, z2] = outline[(k + 1) % outline.length];
    for (const t of [0.35, 0.7]) for (let gap = 0; gap < 4; gap++) {
      const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t, out = V(x, 0, z).setY(0).normalize();
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
      m.quaternion.setFromUnitVectors(V(0, 1, 0), out);
      group.add(m); leaks.push({ m, x, z, gap, out });
    }
  }
  const points = criticalPoints().map(p => {
    const local = V(p[0] - GEOM.pmVertex[0], p[1] - GEOM.pmVertex[1], p[2]);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshBasicMaterial({ color: 0x66e09a }));
    dot.position.copy(local); marks.add(dot);
    const beam = line([[0, 0, 0], [0, -1, 0]], 0xff5a3c, 3, 0.9); marks.add(beam);
    return { p, dot, beam, local };
  });
  function update(pose, visible, model) {
    group.visible = marks.visible = visible; if (!visible) return;
    const s = sunDirection(pose.pitch), toSun = V(...s), light = toSun.clone().negate();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), light);
    sunArrows.forEach(({ a, x, z }) => { a.quaternion.copy(q); a.position.set(x, 0, z).addScaledVector(toSun, 1.4).add(V(0, -1.2, 0)); });
    const T = pose.temperatures, pt = V(0, 0, 0);
    leaks.forEach(l => {
      const u = clamp(l.x / GEOM.shieldHalfWidth, -1, 1), v = clamp(l.z / zmaxAt(l.x), -1, 1);
      model.membranePoint(l.gap, u, v, pose.deploy, pt);
      const above = model.membranePoint(l.gap + 1, u, v, pose.deploy, V(0, 0, 0));
      l.m.position.set(l.x, (pt.y + above.y) / 2, l.z).addScaledVector(l.out, 0.45);
      l.m.material.color.copy(heatColour((T[l.gap] + T[l.gap + 1]) / 2));
    });
    points.forEach(c => {
      const lit = !shadowed(c.p, pose.pitch);
      c.dot.material.color.setHex(lit ? 0xff5a3c : 0x66e09a);
      c.beam.visible = lit;
      if (lit) { c.beam.geometry.dispose(); c.beam.geometry = new LineGeometry(); c.beam.geometry.setPositions([...c.local.toArray(), ...c.local.clone().addScaledVector(toSun, 9).toArray()]); }
    });
  }
  return { group, update };
}

// ---------- Orbit ----------
function glowTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, inner); r.addColorStop(0.25, inner); r.addColorStop(1, outer);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function earthTexture() {
  // Procedural, deterministic globe: value-noise continents, ice caps and a light cloud layer.
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H);
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const grid = Array.from({ length: 17 * 9 }, rnd), grid2 = Array.from({ length: 33 * 17 }, rnd);
  const noise = (u, v, arr, nx, ny) => { const x = u * (nx - 1), y = v * (ny - 1), i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const at = (a, b) => arr[(Math.min(b, ny - 1)) * nx + ((a % (nx - 1)) + (nx - 1)) % (nx - 1)];
    return (at(i, j) * (1 - sx) + at(i + 1, j) * sx) * (1 - sy) + (at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx) * sy; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, lat = Math.abs(v - 0.5) * 2;
    const h = noise(u, v, grid, 17, 9) * 0.68 + noise(u, v, grid2, 33, 17) * 0.32;
    let col = h > 0.56 ? (lat > 0.6 ? [150, 140, 105] : [72 + h * 60, 110 + h * 30, 58]) : [18, 58 + h * 50, 120 + h * 60];
    if (lat > 0.86) col = [232, 238, 242];
    const cloud = Math.max(0, noise((u * 2.3 + 0.37) % 1, v, grid2, 33, 17) - 0.62) * 2.2;
    col = col.map(k => k * (1 - cloud) + 245 * cloud);
    img.data.set([...col, 255], (y * W + x) * 4);
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Sun-centred view. The Earth (and the frame co-rotating with it) goes round the Sun; transfer arc,
// halo and observatory are drawn in that co-rotating frame, which is how L2 orbits are usually shown.
export const ORBIT_LAYOUT = { earthRadius: 12, frameScale: 0.42 };
export function createOrbit(scene, miniature) {
  const group = new THREE.Group(); group.name = 'orbit'; group.visible = false; scene.add(group);
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,236,190,1)', 'rgba(255,170,60,0)'), depthWrite: false }));
  sun.scale.set(5, 5, 1); group.add(sun);
  const sunLight = new THREE.PointLight(0xfff2dc, 4, 0, 0); group.add(sunLight);
  const R = ORBIT_LAYOUT.earthRadius, earthPath = [];
  for (let i = 0; i <= 180; i++) { const a = i / 180 * Math.PI * 2; earthPath.push([R * Math.cos(a), 0, -R * Math.sin(a)]); }
  group.add(line(earthPath, 0x5d7186, 1, 0.5, true));
  // Co-rotating frame: local +x always points from the Sun through the Earth toward L2.
  const frame = new THREE.Group(); group.add(frame);
  const earthHolder = new THREE.Group(); frame.add(earthHolder);   // cancels the frame's turn, so the tilt stays fixed in space
  const tilt = new THREE.Group(); tilt.rotation.z = -EARTH_TILT; earthHolder.add(tilt);
  const earth = new THREE.Mesh(new THREE.SphereGeometry(0.42, 48, 24), new THREE.MeshStandardMaterial({ map: earthTexture(), roughness: 0.75, metalness: 0, emissive: 0x06121f }));
  tilt.add(earth);
  // Rotation axis (north end red) against the ecliptic normal, so the 23.44° lean is easy to read.
  tilt.add(line([[0, -0.85, 0], [0, 0.42, 0]], 0xcfe0ee, 2.4, 0.95), line([[0, 0.42, 0], [0, 0.95, 0]], 0xff6a4d, 3, 1));
  earthHolder.add(line([[0, -0.9, 0], [0, 1.0, 0]], 0x8899aa, 1.2, 0.55, true));
  const arc = []; for (let i = 0; i <= 16; i++) { const a = -EARTH_TILT * i / 16; arc.push([-Math.sin(a) * 0.78, Math.cos(a) * 0.78, 0]); }
  earthHolder.add(line(arc, 0xffc768, 1.6, 0.9));
  const tiltMark = new THREE.Object3D(); tiltMark.position.set(0.32, 0.95, 0); earthHolder.add(tiltMark);
  const moonOrbit = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2; moonOrbit.push([0.95 * Math.cos(a), 0.06 * Math.sin(a), 0.95 * Math.sin(a)]); }
  frame.add(line(moonOrbit, 0x6c7f93, 1, 0.5));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 12), new THREE.MeshStandardMaterial({ color: 0xb9bcc0, roughness: 0.9 })); frame.add(moon);
  frame.add(line([[-R, 0, 0], [6.5, 0, 0]], 0x7c8c99, 1, 0.3, true)); // Sun–Earth–L2 line
  const inner = new THREE.Group(); inner.scale.setScalar(ORBIT_LAYOUT.frameScale); frame.add(inner);
  const l2 = new THREE.Group(); l2.position.set(10, 0, 0); inner.add(l2);
  const l2Mid = new THREE.Object3D(); l2Mid.position.set(5, 0, 0); inner.add(l2Mid);
  l2.add(line([[-0.4, 0, 0], [0.4, 0, 0]], 0xe8d39a, 1.5), line([[0, -0.4, 0], [0, 0.4, 0]], 0xe8d39a, 1.5), line([[0, 0, -0.4], [0, 0, 0.4]], 0xe8d39a, 1.5));
  const transfer = [], halo = [];
  for (let i = 0; i <= 120; i++) transfer.push(orbitPosition(FACTS.l2Arrival * i / 120));
  for (let i = 0; i <= 160; i++) halo.push(orbitPosition(FACTS.l2Arrival + FACTS.haloPeriod * i / 160));
  inner.add(line(transfer, 0x6fd2e6, 2, 0.85), line(halo, 0xffc768, 2, 0.85));
  // The same deployed observatory model, scaled down (not to the orbit's scale). Its sun side
  // (local -y) points at the Sun (-x); the boresight (local +x) looks perpendicular to the Sun line, here toward +z.
  const craft = new THREE.Group(); inner.add(craft);
  const basis = new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0));
  miniature.quaternion.setFromRotationMatrix(basis);
  // Rotate its environment reflections with it, so the gold reads the same as on the main model.
  const inverse = basis.clone().transpose(), seen = new Set();
  miniature.traverse(o => { if (!o.isMesh || seen.has(o.material)) return; seen.add(o.material); o.material.envMap = scene.environment; o.material.envMapRotation?.setFromRotationMatrix(inverse); o.material.needsUpdate = true; });
  miniature.position.set(-0.2, 0, 0); craft.add(miniature);
  craft.scale.setScalar(0.07); // 21 m sunshield ≈ 0.6 display units
  const trail = line([[0, 0, 0], [0, 0, 0.01]], 0xffffff, 2.5, 0.95); inner.add(trail);
  function update(pose, visible, spin = 0) {
    group.visible = visible; if (!visible) return;
    const day = pose.orbitDay, theta = earthOrbitAngle(day);
    frame.position.set(R * Math.cos(theta), 0, -R * Math.sin(theta)); frame.rotation.y = theta;
    earthHolder.rotation.y = -theta;
    earth.rotation.y = spin;
    craft.position.set(...orbitPosition(day));
    const pts = []; const n = 80;
    for (let i = 0; i <= n; i++) pts.push(orbitPosition(day * i / n));
    trail.geometry.dispose(); trail.geometry = new LineGeometry(); trail.geometry.setPositions(pts.flat());
    const m = moonPhaseAngle(day); moon.position.set(0.95 * Math.cos(m), 0, 0.95 * Math.sin(m));
  }
  const world = (o, dy = 0) => () => { group.updateMatrixWorld(true); return o.getWorldPosition(V(0, 0, 0)).add(V(0, dy, 0)).toArray(); };
  return { group, update, frame, anchors: { sun: [0, 2.2, 0], earth: world(earth, -0.55), moon: world(moon), l2: world(l2, -0.45), craft: world(craft), pair: world(l2Mid), tilt: world(tiltMark) } };
}

export function createStars(scene) {
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const n = 1800, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, rad = 160 + r() * 40, k = Math.sqrt(1 - u * u);
    pos.set([rad * k * Math.cos(a), rad * u, rad * k * Math.sin(a)], i * 3);
    const b = 0.45 + r() * 0.55, warm = r(); col.set([b, b * (0.9 + warm * 0.1), b * (1.05 - warm * 0.2)], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }));
  scene.add(points); return points;
}
