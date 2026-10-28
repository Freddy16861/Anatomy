import assert from 'node:assert/strict';
import { createSpokeGeometry } from '../src/wheel.js';
import { sample, MODES, REST_Y } from '../src/motion.js';
let samples = 0;
for (const mode of Object.keys(MODES)) {
  for (let i = 0; i <= 1000; i++) {
    const p = i / 1000, a = sample(mode, p);
    for (const field of ['x', 'y', 'pitch', 'explode', 'wheel', 'suction', 'thrust', 'suspension']) assert.ok(Number.isFinite(a[field]), `${mode} ${p} ${field}`);
    assert.ok(a.phase >= 0 && a.phase < MODES[mode].phases.length);
    if (mode === 'inverted') assert.ok(Math.abs(a.y + REST_Y - 4.3) < 1e-10, 'ceiling contact');
    if (mode === 'wall') assert.ok(Math.abs(a.x + REST_Y - 3.2) < 1e-10, 'wall contact');
    if (mode === 'flight') {
      // Every tyre is a radius-R circle around its axle. Both axle centres must remain above R.
      const c = Math.cos(a.pitch), s = Math.sin(a.pitch);
      for (const wheelX of [-1.48, 1.48]) assert.ok(a.y + wheelX * s >= REST_Y - 0.00001, `wheel through floor at ${p}`);
      if (p >= 0.83) assert.equal(a.y, REST_Y);
    }
    samples++;
  }
  assert.deepEqual(sample(mode, 0.4), sample(mode, 0.4), 'deterministic seek');
}
assert.equal(sample('explode', 1).explode, 1);
assert.ok(Math.abs(sample('flight', 1).pitch + 2 * Math.PI) < 1e-10);
assert.equal(sample('flight', 1).phase, 5);
assert.equal(sample('flight', 1).contact, true);
assert.equal(sample('flight', 1).thrust, 0);
console.log(`Motion checks passed: ${samples} samples, ceiling/wall contact, wheel-floor clearance, deterministic seeking and full-turn landing.`);
const launch=sample('flight',.13), touchdown=sample('flight',.83);
assert.ok(touchdown.x-launch.x>9,'jump travels more than two car lengths');
for(let i=1;i<=1000;i++)assert.ok(sample('flight',i/1000).x>=sample('flight',(i-1)/1000).x,'forward travel must not reverse');
assert.ok(sample('flight',.1).rearJet>0,'rear jet accelerates vehicle');
assert.ok(sample('flight',.36).rearLift>sample('flight',.36).frontLift,'differential thrust explains rotation');
assert.ok(sample('flight',.78).frontLift>0&&sample('flight',.78).rearLift>0,'landing assistance after return upright');
console.log('Forward displacement, directional thrust, rotation pulse and landing assist passed.');
for(const mode of ['inverted','wall'])for(let i=1;i<1000;i++) {
  const a=sample(mode,(i-1)/1000),b=sample(mode,i/1000);
  const dx=b.x-a.x,dy=b.y-a.y;
  assert.ok(dx*Math.cos(b.pitch)+dy*Math.sin(b.pitch)>=-1e-10,`${mode}: travels nose-first`);
  // r=(0,-R) in car coordinates; the wheel's contact point must remain still.
  const localTravel=dx*Math.cos(b.pitch)+dy*Math.sin(b.pitch);
  assert.ok(Math.abs(localTravel+REST_Y*(b.wheel-a.wheel))<1e-10,`${mode}: rolling without sliding`);
}
console.log('Inverted/wall nose-first travel and no-slip wheel rotation passed.');
const spoke=createSpokeGeometry(),vertices=spoke.attributes.position;
let maxRadius=0,minFace=Infinity,maxFace=-Infinity;
for(let i=0;i<vertices.count;i++) {
  maxRadius=Math.max(maxRadius,Math.hypot(vertices.getX(i),vertices.getY(i)));
  minFace=Math.min(minFace,vertices.getZ(i));maxFace=Math.max(maxFace,vertices.getZ(i));
}
assert.ok(maxRadius<=.241&&maxRadius>=.237,'spoke joins inner rim without crossing outer lip');
assert.ok(minFace>.118&&maxFace<.150,'entire bevelled spoke stays behind rim lip and ahead of brake rotor');
spoke.dispose();console.log('Wheel spoke radius, recessed face and rotor clearance passed.');
