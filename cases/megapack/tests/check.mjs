import assert from 'node:assert/strict';
import {PUBLIC,LAYOUT,MODULES,HERO_MODULE,CONFIGS,THERMAL,SITE,DAY,SAFETY,COMPARE,MODES,SYSTEMS,EXPLODE,sample,cellsPerModule,cellCount,moduleKwh,unitKwh,cellMassShare,cellPos,kwhPerM2,workPlan,workState,thermalState,cycleEfficiency,gridState,cellTemp,safetyState,oneWay,heatKw} from '../src/data.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{for(const [k,v] of Object.entries(o)){if(typeof v==='number')assert.ok(Number.isFinite(v),`${path}${k} is finite`);else if(v&&typeof v==='object')finite(v,`${path}${k}.`);}};

// ---- public figures → derived numbers ----
assert.equal(cellsPerModule,336);assert.equal(cellCount,8064,'24 × 3 × 112 cells');
near(moduleKwh,163.0,.05,'1,036.9 V × 157.2 Ah per module');
near(unitKwh/PUBLIC.e4h,1,.002,'24 modules reproduce the 3,916 kWh datasheet figure within 0.2 %');
assert.ok(cellMassShare>.55&&cellMassShare<.7,`cells are ${cellMassShare} of the cabinet mass`);
near(kwhPerM2(),269.7,.1,'MP2XL kWh per m² of footprint');
const dens=Object.fromEntries(COMPARE.filter(c=>c.kwh).map(c=>[c.key,kwhPerM2(c.kwh,c.w,c.d)]));
assert.ok(dens.mp1<dens.mp2xl&&dens.mp2<dens.mp2xl&&dens.mp2xl<dens.mp3,'each generation stores more per footprint');

// ---- layout: ten doors, three modules per bay, everything clears the walls and doors ----
const L=LAYOUT,cols=L.cols;
assert.equal(cols.length,10);assert.deepEqual(cols.map(c=>c.kind).join(),'bay,bay,bay,bay,thermal,cib,bay,bay,bay,bay','4 bays · thermal cabinet · interface bay · 4 bays');
near(cols[9].x1-cols[0].x0,L.W-2*L.frame,1e-9,'door columns fill the front');
near(L.H,PUBLIC.height,1e-9,'height');near(L.bodyTop+L.roofH,PUBLIC.height,1e-9,'roof on top of the body');
assert.equal(MODULES.length,24);assert.equal(new Set(MODULES.map(m=>m.bay+'/'+m.row)).size,24,'one module per slot');
assert.ok(L.modW<L.bayW-.06,'module fits between the bay posts');
assert.ok(L.modY[0]-L.modH/2>L.plinth+.03,'bottom module above the floor');
assert.ok(L.modY[2]+L.modH/2+.05<L.bodyTop-.05,'top module and busbar below the bay ceiling');
for(let r=1;r<3;r++)assert.ok(L.modY[r]-L.modH/2>L.modY[r-1]+L.modH/2+.03,'rows do not touch');
const back=L.modZ-L.modD/2,front=L.modZ+L.modD/2+.035+L.invDepth; // hoses reach 8 cm in front of the inverter centre
assert.ok(back>L.manifoldZ+L.manifoldR+.005,`module back ${back} clears the coolant manifold`);
assert.ok(L.manifoldZ-L.manifoldR>-L.D/2+.036,'manifold in front of the rear liner');
assert.ok(front<L.D/2-.05,`inverter and hoses (${front}) clear the closed doors`);
// cells: 14 × 8 per tray inside the module walls, three trays inside the module height
const [ct,cw,chh]=PUBLIC.cellMm.map(v=>v/1000);
const a=cellPos(0,0,0),b=cellPos(2,L.cellsX-1,L.cellsZ-1);
assert.ok(b.x+ct/2<L.modW/2-.02&&a.x-ct/2>-L.modW/2+.02,'cells clear the side walls');
assert.ok(b.z+cw/2<L.modD/2-.02&&a.z-cw/2>-L.modD/2+.02,'cells clear front and back walls');
assert.ok(a.y-chh/2>-L.modH/2+.02&&b.y+chh/2<L.modH/2-.02,'three trays fit in the module height');
for(let t=1;t<3;t++)assert.ok(cellPos(t,0,0).y-cellPos(t-1,0,0).y>=chh+.02,'trays stacked without overlap');
assert.equal(L.cellsX*L.cellsZ,PUBLIC.cellsPerTray,'14 × 8 = 112 cells per tray');
assert.ok(MODULES[HERO_MODULE].row===1,'hero module is a middle-row module');
assert.equal(Object.keys(SYSTEMS).length,8);for(const k of Object.keys(SYSTEMS))assert.ok(EXPLODE[k],`explode offset for ${k}`);

// ---- charge / discharge ----
for(const key of ['2h','4h']){const c=CONFIGS[key],P=workPlan({config:key,ambient:25});
  near(P.charge*c.kw,c.kwh/P.eta,1e-6,`${key}: AC energy in`);near(P.discharge*c.kw,c.kwh*P.eta,1e-6,`${key}: AC energy out`);
  near((P.discharge*c.kw)/(P.charge*c.kw),c.rte,1e-9,`${key}: out / in = datasheet round-trip efficiency`);
  let prev=workState(0,{config:key,ambient:25});
  for(let i=0;i<=2000;i++){const p=i/2000,w=workState(p,{config:key,ambient:25});finite(w);assert.deepEqual(w,workState(p,{config:key,ambient:25}),'deterministic');
    assert.ok(w.soc>=0&&w.soc<=1);assert.ok(Math.abs(w.soc-prev.soc)<.01,'state of charge is continuous');assert.ok(w.hours>=prev.hours-1e-12,'time runs forward');prev=w;}
  const end=workState(1,{config:key,ambient:25});near(end.delivered,c.kwh*P.eta,1e-6,'delivered energy at the end');near(end.soc,0,1e-12,'empty at the end');
  const mid=workState(.8,{config:key,ambient:25});near(mid.amps*PUBLIC.moduleV*PUBLIC.modules/1000,c.kw/P.eta,1e-6,'module current × voltage × 24 = DC power');}
near(workState(.8,{config:'4h',ambient:25}).cRate,.25,.01,'4-hour unit discharges at about C/4');
near(workState(.8,{config:'2h',ambient:25}).cRate,.51,.01,'2-hour unit at about C/2');
near(heatKw(979,PUBLIC.rte4h),979*(1-Math.sqrt(.937)),1e-9,'heat = one-way loss');
// thermal system responds monotonically and switches modes sensibly
let lastFan=0;for(let q=1;q<=60;q++){const s=thermalState(q,10);assert.ok(s.fan>=lastFan-1e-12,'fan duty rises with heat');lastFan=s.fan;}
assert.equal(thermalState(31,40).mode,'chiller','above the coolant setpoint only the compressor can cool');
assert.equal(thermalState(0,-25).mode,'heat','idle in deep cold: heater keeps the coolant warm');
assert.equal(thermalState(31,-10).heaterKw,0,'no heating while the pack itself makes enough heat');assert.ok(thermalState(31,-25).heaterKw<thermalState(0,-25).heaterKw,'working pack needs less heater power');
assert.ok(thermalState(31,THERMAL.setpoint-20).compressorKw===0,'mild weather: fans alone');
for(const key of ['2h','4h']){let e0=1;for(let amb=-30;amb<=50;amb+=5){const e=cycleEfficiency({config:key,ambient:amb});assert.ok(e<=CONFIGS[key].rte+.015&&e>.85,'effective RTE stays near the 25 °C datasheet value');near(cycleEfficiency({config:key,ambient:25}),CONFIGS[key].rte,1e-12,'equals the datasheet at 25 °C');if(amb>=THERMAL.setpoint-10){assert.ok(e<=e0+1e-12,'hot weather costs efficiency');e0=e;}}}

// ---- grid day ----
near(DAY.chargeMw*(DAY.chargeEnd-DAY.chargeStart)*DAY.eta,SITE.mwh,1e-6,'midday charge fills the site');
near((DAY.dischargeEnd-DAY.dischargeStart)*SITE.mw,SITE.mwh*DAY.eta,1e-6,'evening discharge empties it at rated power');
assert.equal(SITE.units,104);near(SITE.mw,101.8,.1,'≈ 100 MW');near(SITE.mwh,407.3,.1,'≈ 400 MWh');
assert.ok(DAY.dischargeEnd<22,'peak is covered before 22:00');
let g0=gridState(0);for(let i=1;i<=2400;i++){const g=gridState(i/100);finite(g);assert.ok(g.soc>=0&&g.soc<=1);assert.ok(Math.abs(g.soc-g0.soc)<.01,'site SoC continuous');
  if(g.mw<0)assert.ok(g.sun>.3,'charges only while the sun is up');if(g.mw>0)assert.ok(g.hour>=17,'discharges in the evening');g0=g;}

// ---- thermal runaway timeline ----
const tVent=(PUBLIC.ventTempC-25)/PUBLIC.heatRateCPerMin;near(cellTemp(0,tVent),PUBLIC.ventTempC,1e-9,'first cell vents at 174 °C');
near(cellTemp(6,PUBLIC.seventhCellMin),PUBLIC.seventhCellC,1e-9,'seventh cell reaches 239 °C at 45 min (UL 9540A)');
let maxRun=0;for(let i=0;i<=6600;i++){const t=i/100,s=safetyState(t);finite(s);maxRun=Math.max(maxRun,s.runaway);
  assert.ok(s.runaway<=PUBLIC.forcedCells+1,'propagation stops at the seventh cell');for(let k=7;k<10;k++)assert.ok(s.cells[k]<PUBLIC.ventTempC,'cell 8+ never vents');
  assert.ok(s.pressure<=PUBLIC.ventOpenKPa+1e-9&&s.pressure<PUBLIC.enclosureKPa,'pressure never exceeds the vent setting, far below the 30 kPa cabinet');
  if(t<SAFETY.ventAt-.4)assert.equal(s.vents,0,'vents shut before ignition');assert.equal(s.doorsShut,true);
  if(i)for(let k=0;k<7;k++)assert.ok(Math.abs(cellTemp(k,t)-cellTemp(k,t-.01))<5,'temperature continuous');}
assert.equal(maxRun,7);assert.ok(safetyState(SAFETY.ventAt+1).vents>.9,'vents open after the deflagration');

// ---- modes sample cleanly ----
for(const mode of Object.keys(MODES)){const n=MODES[mode].phases.length;let lastPhase=0;
  for(let i=0;i<=1000;i++){const p=i/1000,s=sample(mode,p);finite(s);assert.ok(Number.isInteger(s.phase)&&s.phase>=0&&s.phase<n,`${mode} phase in range`);assert.ok(s.phase>=lastPhase,`${mode} phases advance`);lastPhase=s.phase;assert.deepEqual(s,sample(mode,p),'deterministic');
    if(s.doors)s.doors.forEach(d=>assert.ok(d>=0&&d<=1));}}
assert.equal(sample('exterior',0).doors.every(d=>d===0),true,'doors closed at the start');assert.equal(sample('exterior',1).doors.every(d=>d===1),true,'all ten open at the end');
console.log(`megapack check passed: ${cellCount} cells, ${unitKwh.toFixed(0)} kWh from modules vs ${PUBLIC.e4h} kWh datasheet, ${SITE.units}-unit site, runaway capped at 7 cells`);
