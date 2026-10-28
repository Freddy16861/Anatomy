import assert from 'node:assert/strict';
import {SPEC,radiusAt,engineStations,MODES,sample} from '../src/data.js';
assert.equal(SPEC.height,52);assert.equal(SPEC.diameter,9);
assert.equal(radiusAt(0),4.5);assert.ok(radiusAt(52)<1e-8);
let last=4.5;for(let i=0;i<=1000;i++){const r=radiusAt(SPEC.noseStart+(52-SPEC.noseStart)*i/1000);assert.ok(Number.isFinite(r)&&r>=0&&r<=last+1e-10);last=r;}
const engines=engineStations();assert.equal(engines.filter(e=>e.vacuum).length,3);assert.equal(engines.filter(e=>!e.vacuum).length,3);
for(let i=0;i<engines.length;i++)for(let j=i+1;j<engines.length;j++){const a=engines[i],b=engines[j];assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>a.radius+b.radius+.06,'nozzle bell clearance');}
for(const e of engines)assert.ok(Math.hypot(e.x,e.z)+e.radius<SPEC.radius,'bell fits hull envelope');
let count=0;
for(const mode of Object.keys(MODES))for(let i=0;i<=1000;i++){const p=i/1000,s=sample(mode,p);assert.deepEqual(s,sample(mode,p));for(const v of Object.values(s))assert.ok(Number.isFinite(v));assert.ok(s.phase>=0&&s.phase<MODES[mode].phases.length);assert.ok(s.throttle>=0&&s.throttle<=1);assert.ok(s.heat>=0&&s.heat<=1);assert.ok(s.explode>=0&&s.explode<=1);count++;}
assert.equal(sample('entry',1).pitch,0);assert.equal(sample('section',1).explode,1);assert.equal(sample('propulsion',0).throttle,0);
assert.notEqual(sample('entry',.1).travelY,sample('entry',.2).travelY,'descent moves during the early phase');
assert.equal([1,2,3].filter(i=>sample('entry',.70)['engine'+i]>.01).length,3);
assert.equal([1,2,3].filter(i=>sample('entry',.85)['engine'+i]>.01).length,2);
assert.equal([1,2,3].filter(i=>sample('entry',1)['engine'+i]>.01).length,1);
for(const p of [.60,.66,.70,.90]){const a=sample('entry',p-1e-6),b=sample('entry',p+1e-6);for(const k of ['pitch','throttle','flap','heat'])assert.ok(Math.abs(a[k]-b[k])<.001,`${k} continuous at ${p}`);}
console.log(`Starship V3: ${count} deterministic motion samples; ogive continuity, 3+3 engines, nozzle clearance and transition continuity passed.`);
