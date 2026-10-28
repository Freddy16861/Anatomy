import assert from 'node:assert/strict';
import {PUBLIC,GAS,THROAT,CSTAR,NOZZLES,GEOM,CYCLE,SPLIT,FIRE,MODES,SYSTEMS,EXPLODE,GENERATIONS,PRESSURES,BOOSTER,SHIP,SHIP_SKIRT_BOTTOM,G0,PA0,sample,engineState,atmosphere,exitMach,areaRatio,separationRatio,innerRadius,outerRadius,wallThickness,cycleFlows,fireState,nozzleState,altitudeAt,twr,clusterThrust} from '../src/data.js';
import {PATHS} from '../src/flow.js';
import {nozzleOuter,innerVar,chamberOuter} from '../src/model.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{for(const [k,v] of Object.entries(o)){if(typeof v==='number')assert.ok(Number.isFinite(v)||v===Infinity,`${path}${k} is a number`);else if(v&&typeof v==='object')finite(v,`${path}${k}.`);}};
const checks=[];

// ---- the nozzle model reproduces the official figures it is calibrated on, and stays plausible elsewhere ----
const sl=engineState(1),slVac=engineState(1,0),rvac=engineState(1,0,'vac');
near(sl.tf,PUBLIC.thrustSL,1e-6,'sea-level thrust at sea level = 250 tf');
near(slVac.isp,PUBLIC.isp2024,1e-6,'sea-level engine vacuum Isp = 350 s');
near(rvac.tf,PUBLIC.thrustVac,2,'RVac vacuum thrust within 2 tf of 275 tf');
assert.ok(CSTAR>1750&&CSTAR<1950,`c* ${CSTAR} m/s is plausible for methalox`);
assert.ok(sl.isp>320&&sl.isp<340,`sea-level Isp ${sl.isp}`);
assert.ok(THROAT.D>.2&&THROAT.D<.26,`throat ${THROAT.D} m`);
near(NOZZLES.sl.exitD,PUBLIC.diameterM,.08,'derived exit diameter agrees with the published 1.3 m');
near(areaRatio(exitMach(PUBLIC.epsSL)),PUBLIC.epsSL,1e-6,'exit Mach solves the area ratio');
near(sl.lox/sl.ch4,PUBLIC.ofRatio,1e-9,'mixture ratio 3.6');near(sl.lox+sl.ch4,sl.mdot,1e-9,'propellant flows add up');
near(sl.mdot*sl.isp*G0,sl.thrust,1e-3,'F = mdot · Isp · g0');
checks.push(`model: ${sl.tf.toFixed(1)} tf SL, Isp ${sl.isp.toFixed(1)}/${slVac.isp.toFixed(1)} s, RVac ${rvac.tf.toFixed(1)} tf, throat ${(THROAT.D*100).toFixed(1)} cm, exit ${NOZZLES.sl.exitD.toFixed(3)} m, ${sl.mdot.toFixed(0)} kg/s`);
// regimes and separation
assert.equal(sl.regime,'over','SL nozzle is over-expanded at sea level');
assert.equal(engineState(PUBLIC.throttleMin).separated,false,'40 % throttle at sea level stays attached');
assert.equal(engineState(.3).separated,true,'below the published minimum throttle the flow separates (model criterion)');
assert.equal(engineState(1,PA0,'vac').separated,true,'RVac separates at sea level');
assert.equal(engineState(1,0,'vac').regime,'vacuum');assert.equal(engineState(1,atmosphere(30000)).regime,'under');
for(let t=.4;t<=1;t+=.05)assert.ok(engineState(t+.05).tf>engineState(t).tf,'thrust grows with throttle');
let prev=0;for(let a=0;a<=100000;a+=2000){const e=engineState(1,atmosphere(a));assert.ok(e.isp>=prev-1e-9,'Isp grows with altitude');prev=e.isp;}
assert.ok(rvac.isp>slVac.isp,'RVac beats the SL nozzle in vacuum');assert.ok(engineState(1,PA0,'vac').tf<sl.tf,'and loses at sea level');
// atmosphere
near(atmosphere(0),101325,1e-6,'sea level');near(atmosphere(11000),22632.06,1,'tropopause');near(atmosphere(20000),5474.9,1,'20 km');assert.equal(atmosphere(100000),0);
prev=Infinity;for(let a=0;a<=100000;a+=500){const p=atmosphere(a);assert.ok(p<=prev&&p>=0,'pressure falls monotonically');prev=p;}
checks.push('regimes: SL over-expanded but attached down to 40 %, RVac separates at sea level, Isp rises with altitude; US-1976 pressures');

// ---- geometry: one continuous contour, throat at the waist, walls everywhere ----
let minR=Infinity,minY=0;for(let y=0;y<=GEOM.yInjector;y+=.001){const r=innerRadius(y);if(r<minR){minR=r;minY=y;}assert.ok(outerRadius(y)>r&&wallThickness(y)>.01,'wall thickness');}
near(minY,GEOM.yThroat,.002,'narrowest point is the throat');near(minR,THROAT.D/2,1e-9,'throat radius');near(innerRadius(0),NOZZLES.sl.exitD/2,1e-9,'exit radius');
for(let y=.001;y<GEOM.yThroat;y+=.001)assert.ok(innerRadius(y)<innerRadius(y-.001)+1e-12,'bell widens towards the exit');
for(let y=0;y<1.6;y+=.005)assert.ok(nozzleOuter(y)>innerRadius(y)+.004,`skin clears the hot wall at ${y.toFixed(3)}`);
for(let y=1.6;y<=2.1;y+=.002)assert.ok(chamberOuter(y)>innerRadius(y)+.012,`chamber jacket clears the liner at ${y.toFixed(3)}`);
near(innerVar(-1.5,NOZZLES.vac.exitD/2,-1.5),NOZZLES.vac.exitD/2,1e-9,'RVac bell ends at its exit');near(innerVar(GEOM.yThroat,NOZZLES.vac.exitD/2,-1.5),THROAT.D/2,1e-9,'RVac shares the throat');
near(GEOM.gimbal.y1,PUBLIC.heightM,1e-9,'engine height 3.1 m');
// the side column (fuel-rich preburner) and the methane pump clear the chamber
const f=GEOM.fpb;for(let y=f.y0;y<=GEOM.yInjector;y+=.01){const colR=.131+.02;assert.ok(f.x-colR>outerRadius(Math.min(y,GEOM.yInjector))+.04||y>2.08,`fuel column clears chamber at ${y}`);}
assert.ok(GEOM.ftp.x-GEOM.ftp.r-.02>GEOM.otp.r+.06,'methane pump clears the LOX pump');
// explode: every system moves, gimbal highest, nozzle lowest
assert.deepEqual(Object.keys(EXPLODE).sort(),Object.keys(SYSTEMS).sort());
const ys=Object.entries(EXPLODE).map(([k,v])=>[k,v[1]]).sort((a,b)=>b[1]-a[1]);assert.equal(ys[0][0],'gimbal');assert.equal(ys.at(-1)[0],'nozzle');
for(const v of Object.values(EXPLODE))assert.ok(Math.hypot(...v)>=.3,'each system separates visibly');
checks.push(`geometry: throat at y=${minY.toFixed(3)} m, walls positive, side column and pumps clear, explode order gimbal→nozzle`);

// ---- cycle ----
const c=cycleFlows(1);near(c.oxPb.lox+c.fuelPb.lox,c.lox,1e-9,'all LOX goes through a preburner');near(c.oxPb.ch4+c.fuelPb.ch4,c.ch4,1e-9,'all methane goes through a preburner');
near(c.oxPb.total+c.fuelPb.total,c.main,1e-9,'full flow: both preburner flows reach the chamber');assert.ok(c.oxPb.of>10&&c.fuelPb.of<.5,'one ox-rich, one fuel-rich preburner');
assert.equal(CYCLE.length,9);for(const s of CYCLE)assert.ok(s.bar>0);
for(let ph=0;ph<MODES.cycle.phases.length;ph++)assert.ok(PATHS.some(P=>P.phase===ph),`cycle phase ${ph} has a flow`);
for(const P of PATHS){for(const [x,y,z] of P.pts){assert.ok(Math.abs(x)<.8&&y>-1&&y<3.3&&Math.abs(z)<.4,`flow point ${x},${y},${z} inside the engine envelope`);}}
checks.push(`cycle: ${PATHS.length} flow paths over ${MODES.cycle.phases.length} phases, every kilogram passes a preburner`);

// ---- fire timeline ----
let peak=0;for(let i=0;i<=3000;i++){const t=FIRE.t0+(FIRE.t1-FIRE.t0)*i/3000,s=fireState(t);finite(s);peak=Math.max(peak,s.engine.tf);
  if(t<-.6||t>7.95)assert.equal(s.throttle,0,`no thrust at ${t}`);if(t>4.4&&t<6)near(s.throttle,PUBLIC.throttleMin,1e-9,'40 % hold');
  if(s.throttle>0)assert.ok(s.preburner>0,'preburners lit whenever there is thrust');assert.ok(Math.abs(s.gimbal)<=1);}
near(peak,PUBLIC.thrustSL,1e-6,'peak = 250 tf');
checks.push('ignition: zero thrust before main ignition and after cutoff, 40 % hold, peak 250 tf');

// ---- modes: deterministic, finite, valid phase ----
for(const [k,m] of Object.entries(MODES))for(let i=0;i<=1000;i++){const p=i/1000,a=sample(k,p),b=sample(k,p);assert.deepEqual(a,b,`${k} deterministic`);finite(a);assert.ok(a.phase>=0&&a.phase<m.phases.length,`${k} phase`);}
for(const nz of ['sl','vac'])for(let i=0;i<=200;i++){const n=nozzleState(i/200,{throttle:.7,nozzle:nz});finite(n);}
near(altitudeAt(1),100000,1e-9,'nozzle lab climbs to 100 km');
checks.push('six modes × 1001 samples deterministic and finite');

// ---- comparisons ----
assert.deepEqual(GENERATIONS.map(g=>g.thrust),[185,230,250]);assert.ok(twr(GENERATIONS[2])>twr(GENERATIONS[1])&&twr(GENERATIONS[1])>twr(GENERATIONS[0]),'thrust-to-weight rises each generation');
near(twr(GENERATIONS[2]),163.9,.1,'Raptor 3 T/W');assert.equal(PRESSURES[0].bar,Math.max(...PRESSURES.map(p=>p.bar)));
assert.equal(BOOSTER.rings.reduce((a,r)=>a+r.n,0),PUBLIC.booster);assert.equal(clusterThrust(),8250);
const De=NOZZLES.sl.exitD;for(const r of BOOSTER.rings)if(r.n>1)assert.ok(2*r.r*Math.sin(Math.PI/r.n)>=De-1e-3,`ring of ${r.n} at ${r.r} m: exits do not overlap`);
for(let i=1;i<BOOSTER.rings.length;i++)assert.ok(BOOSTER.rings[i].r-BOOSTER.rings[i-1].r>De,'rings do not overlap');
assert.ok(BOOSTER.skirtBottom>=GEOM.flange.y+.03&&BOOSTER.rings[2].r+GEOM.gimbal.r+.005<BOOSTER.D/2,'only the gimbal heads of the outer ring reach inside the skirt');
const Rv=NOZZLES.vac.exitD/2;assert.ok(SHIP.vac.r+Rv<SHIP.D/2,'RVac inside the ship skirt');assert.ok(Math.hypot(SHIP.vac.r-SHIP.sl.r*Math.cos(Math.PI/3),SHIP.sl.r*Math.sin(Math.PI/3))>Rv+De/2,'RVac clears the sea-level engines');
assert.ok(SHIP_SKIRT_BOTTOM< -1.5,'ship skirt covers the RVac bells');
checks.push(`comparison: T/W ${GENERATIONS.map(g=>twr(g).toFixed(0)).join(' → ')}, 33 engines (8,250 tf) without overlap, 3 + 3 on the ship`);
assert.equal(Object.keys(SYSTEMS).length,8);
console.log(JSON.stringify({passed:true,checks},null,1));
