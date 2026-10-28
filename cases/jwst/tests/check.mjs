// Node checks for the JWST case: the pose model, published facts, physics and geometry.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MODES, sample, deployDay, deployState, orbitPosition, DEPLOYED } from '../src/motion.js';
import { EVENTS, GEOM, FACTS, INSTRUMENTS, LAUNCH_UTC } from '../src/data.js';
import * as P from '../src/physics.js';
import { createObservatory } from '../src/model.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
let samples = 0;

// ---- Pose model: finite, in range, deterministic ----
for (const mode of Object.keys(MODES)) {
  for (let i = 0; i <= 1000; i++) {
    const p = i / 1000, s = sample(mode, p);
    assert.ok(s.phase >= 0 && s.phase < MODES[mode].phases.length, `${mode} phase at ${p}`);
    for (const k of ['explode', 'day', 'ray', 'pitch', 'orbitDay']) assert.ok(Number.isFinite(s[k]), `${mode} ${k} at ${p}`);
    for (const [k, v] of Object.entries(s.deploy)) for (const x of [v].flat()) assert.ok(x >= 0 && x <= 1, `${mode} deploy.${k}`);
    samples++;
  }
  assert.deepEqual(sample(mode, 0.37), sample(mode, 0.37), `${mode} deterministic seek`);
}

// ---- Deployment timeline follows the published order and dates ----
let prevDay = -1;
for (let i = 0; i <= 2000; i++) { const d = deployDay(i / 2000); assert.ok(d >= prevDay - 1e-12, 'deployment time never runs backwards'); prevDay = d; }
const stowed = sample('deploy', 0).deploy, open = sample('deploy', 1).deploy;
for (const [k, v] of Object.entries(stowed)) for (const x of [v].flat()) assert.equal(x, 0, `${k} stowed at launch`);
for (const [k, v] of Object.entries(open)) for (const x of [v].flat()) assert.equal(x, 1, `${k} deployed at the end`);
assert.deepEqual(open, DEPLOYED);
for (let i = 1; i < EVENTS.length; i++) assert.ok(EVENTS[i].t0 >= EVENTS[i - 1].t1, `${EVENTS[i].key} starts after ${EVENTS[i - 1].key} ends`);
const utcDate = t => { const d = new Date(LAUNCH_UTC + t * 86400e3); return `${d.getUTCMonth() + 1}-${d.getUTCDate()}`; };
const published = { forwardPallet: '12-28', aftPallet: '12-28', tower: '12-29', flap: '12-30', boomL: '12-31', boomR: '12-31', layer1: '1-3', layer23: '1-3', layer45: '1-4', secondary: '1-5', radiator: '1-6', wingL: '1-7', wingR: '1-8' };
for (const [k, date] of Object.entries(published)) assert.equal(utcDate(EVENTS.find(e => e.key === k).t0), date, `${k} date`);
near(EVENTS.find(e => e.key === 'solar').t0 * 1440, 31, 0.5, 'solar array at L+31 min');
// The tower raises the telescope before the booms spread the film; layers tension only after both booms.
for (let t = 0; t < 15; t += 0.01) {
  const d = deployState(t);
  if (d.boomL > 0 || d.boomR > 0) assert.equal(d.tower, 1, 'tower up before booms');
  if (d.layers[0] > 0) assert.ok(d.boomL === 1 && d.boomR === 1, 'booms out before tensioning');
  if (d.wingL > 0) assert.equal(d.secondary, 1, 'secondary locked before wings');
}

// ---- Published facts the page prints ----
assert.equal(P.SEGMENTS.length, 18); assert.equal(P.SEGMENTS.filter(s => s.wing).length, 6);
assert.equal(P.SEGMENTS.filter(s => s.wing === 1).length, 3);
const hexArea = 3 * Math.sqrt(3) / 2 * (GEOM.segFlat / Math.sqrt(3)) ** 2;
// Full hexagons give 27.2 m²; the published 25.4 m² clear area excludes edge margins and obscuration.
assert.ok(18 * hexArea > FACTS.area && FACTS.area / (18 * hexArea) > 0.9, 'geometric area slightly exceeds the published clear area');
for (let i = 0; i < 18; i++) for (let j = i + 1; j < 18; j++) {
  const a = P.SEGMENTS[i], b = P.SEGMENTS[j];
  assert.ok(Math.hypot(a.y - b.y, a.z - b.z) >= GEOM.segFlat + GEOM.segGap - 1e-9, `segments ${i}/${j} do not overlap`);
}
const span = Math.max(...P.SEGMENTS.map(s => Math.hypot(s.y, s.z))) * 2 + GEOM.segFlat;
near(span, 6.6, 0.25, 'mirror spans about 6.5 m');
assert.equal(GEOM.shieldHalfLength * 2, 21.197); assert.equal(GEOM.shieldHalfWidth * 2, 14.162);
assert.equal(FACTS.actuators, 18 * 7 + 6, '132 actuators = 7 per segment + 6 on the secondary');

// ---- Optics ----
near(P.pmFocal(), 7.94, 0.01, 'primary focal length');
for (const [y, z] of [[2.65, 0], [-3.3, 0], [2.0, 2.3], [-1.33, -2.3], [0.66, 1.15]]) {
  const r = P.opticalPath(y, z).secondaryRadius;
  assert.ok(r <= GEOM.smDiameter / 2, `beam from (${y}, ${z}) lands on the 0.74 m secondary (r = ${r.toFixed(3)} m)`);
}
near(P.diffractionLimit(2), 77.4, 0.5, '1.22 λ/D at 2 µm');
near(P.nyquistWavelength(INSTRUMENTS.nircam.pixel), 1.95, 0.02, 'NIRCam short-wave Nyquist wavelength');
// 131.4 m focal length -> 1.57"/mm; an 18 µm detector pixel then spans ~0.028", close to NIRCam's 0.031".
near(P.plateScale(FACTS.efl) * 18e-6, INSTRUMENTS.nircam.pixel, 0.004, 'plate scale x pixel pitch');
assert.equal(P.instrumentFor(15, 'nircam'), 'miri'); assert.equal(P.instrumentFor(2, 'nirspec'), 'nirspec');
assert.equal(P.instrumentPixel('nircam', 3.5), INSTRUMENTS.nircam.pixelLW);

// ---- Sunshield thermal network ----
const t5 = P.layerTemperatures(5);
near(t5[0], FACTS.sunshieldHot, 0.5, 'sun-side layer calibrated to 383 K');
near(t5[4], FACTS.sunshieldCold, 0.5, 'cold-side layer calibrated to 36 K');
for (let i = 1; i < 5; i++) assert.ok(t5[i] < t5[i - 1], 'temperature falls layer by layer');
let prevCold = Infinity;
for (let n = 1; n <= 5; n++) { const c = P.layerTemperatures(n).at(-1); assert.ok(c < prevCold, `${n} layers colder than ${n - 1}`); prevCold = c; }
assert.ok(P.layerTemperatures(5, 40)[0] < t5[0], 'oblique sunlight heats layer 1 less');
const noLeak = P.layerTemperatures(5, 0, 1e-6)[4];
assert.ok(noLeak > t5[4] * 2, 'without sideways escape the cold side would be much warmer');
const [lo, hi] = P.shadowRange();
assert.ok(lo <= -45 && hi >= 5, `model shadow range ${lo}..${hi} covers NASA's -45..+5`);
assert.ok(lo > -70 && hi < 20, 'shadow range is finite: steep angles expose the optics');
assert.equal(P.coldSideShadowed(0), true); assert.equal(P.coldSideShadowed(-70), false); assert.equal(P.coldSideShadowed(25), false);

// ---- Orbit ----
near(P.l2Distance(), 1.5e6, 0.015e6, 'L2 distance from the Hill approximation');
near(P.distanceFromEarth(10), 0.8e6, 1, 'distance fit passes 0.8 million km at L+10 d');
near(P.distanceFromEarth(29.5), 1.5e6, 1, 'distance fit reaches L2 at L+29.5 d');
for (let d = 0.5; d < 29.5; d += 0.5) assert.ok(P.distanceFromEarth(d) > P.distanceFromEarth(d - 0.5), 'outbound distance grows');
const a = orbitPosition(FACTS.l2Arrival - 1e-6), b = orbitPosition(FACTS.l2Arrival + 1e-6);
near(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), 0, 1e-3, 'transfer joins the halo continuously');

// ---- Wavefront: real FFT of the segmented pupil ----
const strehls = [];
for (const p of [0.15, 0.5, 0.65, 0.8, 1]) {
  const s = sample('align', p), r = P.computePSF(s.align);
  let energy = 0; for (const v of r.image) energy += v;
  const pupilPixels = Math.sqrt(r.peak / r.strehlFFT);
  near(energy / (P.PSF_N * P.PSF_N * pupilPixels), 1, 1e-6, `Parseval energy conservation at ${p}`);
  if (r.strehlFFT > 0.5) near(r.strehlFFT, P.strehl(r.rmsNm, 2), 0.03, `FFT Strehl matches Maréchal at ${p}`);
  strehls.push(r.strehlFFT);
}
for (let i = 1; i < strehls.length; i++) assert.ok(strehls[i] > strehls[i - 1], 'image quality improves step by step');
assert.ok(strehls[0] < 0.05, 'separate segment images at identification');
assert.ok(strehls.at(-1) > 0.8, 'diffraction-limited at 2 µm after alignment (Strehl > 0.8)');
assert.equal(sample('align', 0.05).align.light, false); assert.equal(sample('align', 0.2).align.light, true);

// ---- Built geometry: clearances through the whole deployment ----
const model = createObservatory();
const groupBox = key => { const b = new THREE.Box3(); model.root.traverse(o => { if (o.isMesh && o.userData.system === key && o.visible) { let v = true; for (let q = o; q; q = q.parent) if (!q.visible) v = false; if (v) b.expandByObject(o); } }); return b; };
for (let i = 0; i <= 200; i++) {
  const s = sample('deploy', i / 200); model.update(s); model.root.updateMatrixWorld(true);
  const mirror = groupBox('mirror'), bus = groupBox('bus');
  assert.ok(mirror.min.y > bus.max.y - 1e-6 || mirror.max.x < bus.min.x, `mirror clears the bus at ${i / 200}`);
  // Film never touches the primary once the telescope is raised.
  if (s.deploy.tower === 1 && model.layers[4].visible) {
    const pos = model.layers[4].geometry.attributes.position; let top = -Infinity;
    for (let k = 0; k < pos.count; k++) { const x = pos.getX(k), z = pos.getZ(k); if (Math.abs(z) < 3.3 && x > -1.2 && x < 0.2) top = Math.max(top, pos.getY(k)); }
    assert.ok(top < mirror.min.y, `top layer stays below the primary at ${i / 200}`);
  }
}
model.update(sample('deploy', 1)); model.root.updateMatrixWorld(true);
const sm = new THREE.Vector3(); model.ote.localToWorld(sm.set(GEOM.pmSmDistance, 0, 0));
const smMesh = []; model.root.traverse(o => { if (o.isMesh && o.userData.system === 'secondary' && o.geometry.type === 'CylinderGeometry' && o.geometry.parameters.radiusTop === GEOM.smDiameter / 2) smMesh.push(o); });
const smWorld = smMesh[0].getWorldPosition(new THREE.Vector3());
near(smWorld.distanceTo(sm), 0, 1e-6, 'deployed secondary sits on the optical axis 7.17 m in front of the primary');
for (const g of model.segmentGroups) { const w = g.getWorldPosition(new THREE.Vector3()), l = model.ote.worldToLocal(w.clone()); near(l.y, g.userData.seg.y, 1e-6, 'deployed segment height'); near(l.z, g.userData.seg.z, 1e-6, 'deployed segment span'); }
model.update(sample('deploy', 0)); model.root.updateMatrixWorld(true);
for (const g of model.segmentGroups.filter(g => g.userData.seg.wing)) { const l = model.ote.worldToLocal(g.getWorldPosition(new THREE.Vector3())); assert.ok(l.x < -0.2, 'stowed wing segments fold behind the primary'); }

console.log(`JWST checks passed: ${samples} pose samples, ${EVENTS.length} dated events, ${Object.keys(published).length} published dates, thermal calibration ${t5.map(t => t.toFixed(0)).join('/')} K, shadow range ${lo}°..+${hi}°, L2 ${(P.l2Distance() / 1e6).toFixed(3)} million km, Strehl ${strehls.map(s => s.toFixed(3)).join(' → ')}, 201 clearance poses.`);
