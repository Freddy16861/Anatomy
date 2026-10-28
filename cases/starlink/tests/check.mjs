import assert from 'node:assert/strict';
import {SPEC,MODES,ROUTES,R_EARTH,sample,periodMin,speedKmS,delayMs,slantRange,satPosition,routeStats,latencyTable,wingAngles,surfacePoint,kmToAngle} from '../src/data.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);

// Orbital physics against textbook values.
near(periodMin(SPEC.altitude),95.6,.1,'550 km period');
near(periodMin(SPEC.geoAltitude),1436.1,.2,'GEO period = one sidereal day');
near(speedKmS(SPEC.altitude),7.59,.01,'550 km orbital speed');
// Latency: overhead equals 2h/c; slant range at 90° equals altitude and grows as elevation drops.
near(delayMs(2*SPEC.altitude),3.669,.001,'overhead LEO one-way');
near(delayMs(2*SPEC.geoAltitude),238.74,.01,'overhead GEO one-way');
near(slantRange(SPEC.altitude,Math.PI/2),SPEC.altitude,1e-6,'slant at zenith');
let prev=0;for(let e=90;e>=10;e--){const d=slantRange(SPEC.altitude,e*Math.PI/180);assert.ok(d>=prev-1e-9);prev=d;}
const t=latencyTable();assert.ok(t.geoOverhead/t.leoOverhead>60,'GEO is ~65× farther');assert.ok(t.leoLowered<t.leoOverhead);

// Constellation: every satellite sits on the shell; layout and inclination are respected.
let count=0,maxLat=0;
for(let p=0;p<SPEC.planes;p++)for(let s=0;s<SPEC.perPlane;s++){const q=satPosition(p,s,37.5);near(Math.hypot(...q),R_EARTH+SPEC.altitude,1e-6,'on shell');maxLat=Math.max(maxLat,Math.asin(q[1]/Math.hypot(...q))*180/Math.PI);count++;}
assert.equal(count,1584);assert.ok(maxLat<=SPEC.inclination+1e-6&&maxLat>SPEC.inclination-3,`max latitude ${maxLat}`);
// one period later each satellite is back where it started
const a=satPosition(5,3,0),b=satPosition(5,3,periodMin(SPEC.altitude));near(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),0,1e-6,'periodicity');

// Routes: ground nodes on the surface, satellites at altitude, laser chords clear the Earth.
for(const [k,r] of Object.entries(ROUTES)){const pts=r.nodes();pts.forEach((p,i)=>{const h=Math.hypot(...p)-R_EARTH;const kind=r.kinds[i];near(h,kind==='user'||kind==='gateway'?0:kind==='geo'?SPEC.geoAltitude:SPEC.altitude,1e-6,`${k} node ${i}`);});
  r.links.forEach((l,i)=>{if(l!=='laser')return;const A=pts[i],B=pts[i+1],dx=B[0]-A[0],dy=B[1]-A[1],tt=Math.max(0,Math.min(1,-(A[0]*dx+A[1]*dy)/(dx*dx+dy*dy)));assert.ok(Math.hypot(A[0]+dx*tt,A[1]+dy*tt)>R_EARTH+100,'laser link stays above the atmosphere');});}
const laser=routeStats('laser');assert.ok(laser.ms<laser.fiberMs,'vacuum laser beats ideal fiber over 5600 km');
const bent=routeStats('bent');assert.ok(bent.ms>t.leoOverhead&&bent.ms<6,'bent pipe a little longer than overhead');
near(routeStats('geo').ms,238.9,1,'GEO route');

// Solar wing accordion: flat when deployed, folded panels nearly antiparallel when stowed.
assert.ok(wingAngles(1).every(x=>x===0||Object.is(x,-0)));assert.ok(Math.abs(Math.abs(wingAngles(0)[1])-Math.PI)<.06);
near(SPEC.bus.x+2*(1.03+SPEC.wingLength),SPEC.wingSpan,1,'model span incl. 1.03 m yoke matches reported ~30 m');
near(SPEC.wingLength*SPEC.wingWidth,SPEC.arrayArea,.1,'model wing area matches reported 52.5 m²');

// Motion: deterministic, finite, monotone where it should be.
let samples=0;
for(const mode of Object.keys(MODES)){let last=null;for(let i=0;i<=1000;i++){const p=i/1000,s=sample(mode,p);assert.deepEqual(s,sample(mode,p));for(const v of Object.values(s))assert.ok(Number.isFinite(v),`${mode} ${p}`);assert.ok(s.phase>=0&&s.phase<MODES[mode].phases.length);
  if(last){if(mode==='exterior')assert.ok(s.deploy>=last.deploy);if(mode==='explode')assert.ok(s.explode>=last.explode);if(mode==='orbit')assert.ok(s.tMin>=last.tMin&&s.zoom>=last.zoom);if(mode==='signal')assert.ok(s.frame>=last.frame-1e-12&&Math.abs(s.frame-last.frame)<.2,'camera frame continuous');}
  last=s;samples++;}}
assert.equal(sample('exterior',0).deploy,0);assert.equal(sample('exterior',1).deploy,1);assert.equal(sample('explode',1).explode,1);assert.equal(sample('signal',1).route,2);assert.equal(sample('signal',1).pulse,1);
console.log(`Starlink: ${samples} deterministic motion samples; orbital period, latency, 1584-satellite shell, route geometry and wing figures passed.`);
