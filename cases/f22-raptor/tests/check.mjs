import assert from 'node:assert/strict';
import {PUBLIC,NOSE,TAIL,WING,STAB,FIN,BOOM,GROUND,finSpan,finPoint,wingLE,wingTE,wingTEgeo,wingChord,stabLE,stabTE,bodyAt,bodyY,insideBody,INLET,inletZi,inletZo,inletLip,ENG,engAxisY,engCase,DUCT,ductAt,ductContains,fanBlockage,BAY,STORES,LOADOUTS,SIDE_STORE,
  TANKS,tankVolume,fuelVolume,wingTankVolume,JP8,GEAR,MIL,thrustSL,thrust,drag,maxMach,cycle,fuelFlow,endurance,LAPSE,pitchMoments,crossover,vectorScript,rcsDb,frontalDb,detectKm,sigma,RCS_TYPES,
  bayState,BAY_T,storeFlight,MODES,SYSTEMS,EXPLODE,PARAMS,sample,FLEET,twr,loadMass,loadCount,isa,FT,KN} from '../src/data.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{for(const [k,v] of Object.entries(o)){if(typeof v==='number')assert.ok(Number.isFinite(v),`${path}${k} is finite`);else if(v&&typeof v==='object')finite(v,`${path}${k}.`);}};
const checks=[];

// ---- planform against the public figures ----
let area=0;const n=4000;for(let i=0;i<n;i++){const z=-WING.semi+(i+.5)/n*2*WING.semi;area+=wingChord(z)*2*WING.semi/n;}
near(area,PUBLIC.wingArea,1e-3,'wing reference area');near(2*WING.semi,PUBLIC.span,1e-9,'span');near((2*WING.semi)**2/area,PUBLIC.aspect,.01,'aspect ratio');
near(Math.atan((wingLE(0)-wingLE(1))/1)*180/Math.PI,PUBLIC.leSweep,1e-9,'leading-edge sweep');near(Math.atan((wingTE(1)-wingTE(0))/1)*180/Math.PI,-PUBLIC.teSweep,1e-9,'trailing-edge sweep (forward)');
near(Math.atan((stabLE(STAB.kinkZ)-stabLE(STAB.tipZ))/(STAB.tipZ-STAB.kinkZ))*180/Math.PI,PUBLIC.leSweep,1e-9,'outboard stabilator leading edge parallel to the wing');
for(let z=STAB.rootZ;z<STAB.kinkZ;z+=.05)near(wingTEgeo(z)-stabLE(z),STAB.gap,1e-9,'inboard stabilator leading edge follows the wing trailing edge');
let aft=Infinity;for(let z=STAB.rootZ;z<=STAB.tipZ;z+=.01)aft=Math.min(aft,stabTE(z));near(aft,TAIL,1e-9,'stabilator trailing edge sets the overall length');near(stabTE(STAB.aftZ),TAIL,1e-9,'aftmost point inboard (3-view)');near(NOSE-TAIL,PUBLIC.length,1e-9,'length overall');
near(wingLE(WING.semi)-wingTEgeo(WING.semi),WING.tipChord,1e-9,'clipped tip chord');for(let z=0;z<=WING.semi;z+=.05)assert.ok(wingTEgeo(z)>=wingTE(z)-1e-9,'clipped trailing edge never behind the reference line');
assert.ok(ENG.exit-.75>TAIL,'nozzle sawtooth ends inside the overall length');
near(2*STAB.tipZ,PUBLIC.hTailSpan,1e-9,'tail span 8.84 m');
let hA=0;for(let i=0;i<n;i++){const z=STAB.rootZ+(i+.5)/n*(STAB.tipZ-STAB.rootZ);hA+=(stabLE(z)-stabTE(z))*(STAB.tipZ-STAB.rootZ)/n;}hA*=2;
near(hA/PUBLIC.hTailArea,1,.1,'horizontal tail area (exposed) vs 136 ft²');
const vA=2*finSpan*(FIN.cr+FIN.ct)/2;near(vA/PUBLIC.vTailArea,1,.12,'vertical tail area vs 178 ft²');
near(FIN.tipY-GROUND,PUBLIC.height,1e-9,'fin tip to ground = 5.08 m');near(finPoint(0,1)[1],FIN.tipY,1e-9,'fin tip height from the canted span');
checks.push(`planform: S = ${area.toFixed(2)} m², AR ${((2*WING.semi)**2/area).toFixed(3)}, root/tip chord ${WING.cr.toFixed(2)}/${WING.ct.toFixed(2)} m; length ${(NOSE-TAIL).toFixed(2)} m, height ${(FIN.tipY-GROUND).toFixed(2)} m; tails ${(hA/FT/FT).toFixed(0)} / ${(vA/FT/FT).toFixed(0)} ft²`);

// ---- fuselage, inlets, duct, engine ----
for(let x=TAIL+2;x<NOSE;x+=.1){const s=bodyAt(x);assert.ok(s.top>s.chine&&s.chine>s.bot,`section ordered at ${x}`);}
for(let u=0;u<=3.62;u+=.05)for(let a=0;a<6.28;a+=.05){const r=engCase(u);assert.ok(insideBody(ENG.fan-u,engAxisY(u)+Math.sin(a)*r,ENG.z+Math.cos(a)*r),`engine case inside the body at u=${u.toFixed(2)}`);}
near(ENG.fan-ENG.exit,PUBLIC.engLength,1e-9,'engine length 4.98 m');near(2*ENG.rFan,PUBLIC.engInlet,1e-9,'fan face 0.97 m');assert.ok(2*ENG.r<=PUBLIC.engDia+1e-9,'case within 1.22 m');
for(const [sy,sz] of [[1,1],[1,-1],[-1,1],[-1,-1]]){const d=ductAt(0),y=d.y+sy*d.hh*.95,z=d.z+sz*d.hw*.95+(y-d.y)*d.lean;assert.ok(z>=inletZi(y)-1e-9&&z<=inletZo(y)+1e-9&&y<=INLET.top&&y>=INLET.bot,`duct mouth corner inside the inlet (${y.toFixed(2)}, ${z.toFixed(2)})`);assert.ok(inletLip(y,z)>=d.x-1e-9,'duct starts behind the lip');}
const d1=ductAt(1);near(d1.z,ENG.z,1e-9,'duct ends on the engine axis');near(d1.y,ENG.y,1e-9,'duct ends at engine height');near(d1.hw,ENG.rFan,1e-9,'duct meets the fan radius');
for(let t=.3;t<=1;t+=.02){const d=ductAt(t);for(const [dy,dz] of [[d.hh,0],[-d.hh,0],[0,d.hw],[0,-d.hw]])assert.ok(insideBody(d.x,d.y+dy*.98,d.z+dz*.98+dy*.98*d.lean),`duct inside the body at t=${t.toFixed(2)}`);}
near(Math.atan((inletZo(INLET.top)-inletZo(INLET.bot))/(INLET.top-INLET.bot))*180/Math.PI,FIN.cant*180/Math.PI,3,'inlet walls lean like the fins');
for(let x=BOOM.x1+.3;x<=FIN.rootLE;x+=.2)if(x<=Math.min(FIN.rootLE,BOOM.x0))assert.ok(Math.abs(FIN.rootZ-BOOM.z)<1e-9,'fins stand on the booms');
const block=fanBlockage(40);near(d1.y,engAxisY(0),1e-9,'duct meets the tilted engine axis');assert.ok(block>=.85,`S-duct hides the fan: ${block}`);
checks.push(`engine case inside the fuselage for its whole length; duct joins inlet and fan; S-duct blocks ${(block*100).toFixed(1)}% of straight-ahead sight lines to the fan`);

// ---- bays and stores ----
const MB=BAY.main;for(const x of [MB.x0,MB.x1])for(const z of [-MB.z,MB.z])for(const y of [MB.y+.05,MB.y+MB.depth]){assert.ok(insideBody(x,y,z*.98),`main bay corner inside body ${x},${y},${z}`);}
const cyl=([type,x,y,z])=>{const S=STORES[type];return {x0:x-S.len/2,x1:x+S.len/2,y,z,r:S.dia/2,type};};
for(const [k,L] of Object.entries(LOADOUTS)){const c=L.main.map(cyl);
  for(const s of c){assert.ok(s.x1<=MB.x0+1e-9&&s.x0>=MB.x1-1e-9,`${k} ${s.type} within bay length`);assert.ok(Math.abs(s.z)+s.r<=MB.z,`${k} ${s.type} within bay width`);assert.ok(s.y-s.r>=MB.y&&s.y+s.r<=MB.y+MB.depth,`${k} ${s.type} within bay depth`);}
  for(let i=0;i<c.length;i++)for(let j=i+1;j<c.length;j++){const a=c[i],b=c[j];if(a.x1<=b.x0||b.x1<=a.x0)continue;assert.ok(Math.hypot(a.y-b.y,a.z-b.z)>=a.r+b.r+.03,`${k} stores ${i},${j} clear`);}
  assert.equal(loadCount(k),L.main.length+2);}
assert.equal(LOADOUTS.aa.main.filter(s=>s[0]==='aim120').length,PUBLIC.aim120,'six AMRAAMs in the air-to-air load');assert.equal(LOADOUTS.aa.main.length+2,PUBLIC.stations,'eight internal stations');
assert.equal(LOADOUTS.sdb.main.filter(s=>s[0]==='gbu39').length,8,'eight SDBs');assert.equal(LOADOUTS.ag.main.filter(s=>s[0]==='gbu32').length,2,'two JDAMs');
assert.ok(SIDE_STORE.x+STORES.aim9.len/2<=BAY.side.x0+1e-9&&SIDE_STORE.x-STORES.aim9.len/2>=BAY.side.x1-1e-9,'AIM-9 fits the side bay');
checks.push(`3 load-outs fit the 4.2 m main bay without overlap; air-to-air ${loadMass('aa').toFixed(0)} kg, 8 stations`);

// ---- fuel ----
for(const t of TANKS)for(const x of [t.x0,t.x1])for(const y of [t.y0,t.y1])for(const z of [t.z,-t.z])assert.ok(insideBody(x,y,z),`tank ${t.key} inside body`);
near(fuelVolume()*JP8/PUBLIC.fuelInt,1,.03,'internal tanks hold 8,200 kg of JP-8');
checks.push(`fuel: ${fuelVolume().toFixed(2)} m³ × 800 kg/m³ = ${(fuelVolume()*JP8).toFixed(0)} kg (public 8,200 kg); wing tanks ${(2*wingTankVolume()).toFixed(2)} m³`);

// ---- F119 and supercruise ----
near(thrustSL(MIL),PUBLIC.thrustDry,1e-6,'military thrust');near(thrustSL(1),PUBLIC.thrustAB,1e-6,'afterburner thrust');
let last=-1;for(let th=0;th<=1;th+=.01){const t=thrustSL(th);assert.ok(t>=last,'thrust rises with throttle');last=t;}
near(maxMach(MIL),PUBLIC.supercruise,.005,'supercruise Mach');near(maxMach(1),PUBLIC.vmax,.005,'top speed');assert.ok(LAPSE.dry>0&&LAPSE.wet>0,'ram thrust gain positive');
assert.ok(maxMach(MIL,3000)===null||maxMach(MIL,3000)<PUBLIC.supercruise,'low altitude: no better supercruise');
for(const M of [1.2,1.5,1.7])assert.ok(2*thrust(MIL,M,12200)>drag(M),`dry thrust exceeds drag at M ${M}`);for(const M of [1.8,2.0])assert.ok(2*thrust(MIL,M,12200)<drag(M),`dry thrust below drag at M ${M}`);
const C=cycle(MIL);near(C.Tt4,PUBLIC.tit,1e-9,'turbine inlet temperature at MIL');near(C.opr,PUBLIC.opr,1e-9,'overall pressure ratio');assert.ok(C.Tt2<C.Tt25&&C.Tt25<C.Tt3&&C.Tt3<C.Tt4&&C.Tt5<C.Tt4,'station temperatures ordered');
assert.ok(cycle(1).Tt7>cycle(MIL).Tt7,'afterburner heats the exhaust');assert.ok(fuelFlow(1)>3*fuelFlow(MIL),'afterburner burns > 3× fuel');
checks.push(`supercruise M ${maxMach(MIL).toFixed(3)}, top speed M ${maxMach(1).toFixed(3)} at 12.2 km (k_dry ${LAPSE.dry.toFixed(3)}, k_wet ${LAPSE.wet.toFixed(3)}); full afterburner empties internal fuel in ${(endurance(1)/60).toFixed(1)} min`);

// ---- thrust vectoring ----
near(pitchMoments(400).tail/pitchMoments(200).tail,4,1e-9,'tail moment ∝ v²');const cx=crossover();const P=pitchMoments(cx);near(P.vec/P.tail,1,.01,'crossover: vector = tail');
assert.ok(pitchMoments(150).ratio>1&&pitchMoments(450).ratio<1,'nozzles dominate slow, tails dominate fast');
for(let t=0;t<=12;t+=.01){const s=vectorScript(t);assert.ok(Math.abs(s.delta)<=PUBLIC.vectorDeg+1e-9,'vector within ±20°');assert.ok(s.theta>=-1e-9&&s.theta<=60+1e-9,'pitch 0–60°');}
checks.push(`vectoring: nozzles equal the tails at ${cx.toFixed(0)} kn (3 km); at 150 kn the nozzles give ${pitchMoments(150).ratio.toFixed(2)}× the tail moment; |δ| ≤ 20° throughout the manoeuvre`);

// ---- radar cross-section (illustrative) ----
near(frontalDb('f22'),-40,1.5,'frontal ~ −40 dBsm (0.0001 m²)');near(detectKm(0),200,1e-9,'reference radar');near(detectKm(-40),20,1e-6,'σ⁻⁴: 10,000× smaller → 10× closer');
for(const a of [PUBLIC.leSweep,-PUBLIC.leSweep])assert.ok(rcsDb(a)>rcsDb(a+8)&&rcsDb(a)>rcsDb(a-8),`leading-edge spike at ${a}°`);
for(const k of Object.keys(RCS_TYPES))for(let a=-180;a<=180;a+=5){assert.ok(rcsDb(a,k,1)>=rcsDb(a,k,0)-1e-9,'open bay never lowers RCS');near(rcsDb(a,k),rcsDb(-a,k),1e-9,'symmetric');}
const order=['f22','f35','su57','f15'].map(k=>frontalDb(k));for(let i=1;i<order.length;i++)assert.ok(order[i]>order[i-1],'stealth ranking follows the public estimates');
checks.push(`RCS: F-22 frontal ${frontalDb('f22').toFixed(1)} dBsm → ${detectKm(frontalDb('f22')).toFixed(1)} km vs ${detectKm(frontalDb('f15')).toFixed(0)} km for an F-15C; spikes at ±42°`);

// ---- weapons-bay timeline ----
for(const load of Object.keys(LOADOUTS)){let pm=-1;for(let t=0;t<=BAY_T.end;t+=.01){const b=bayState(t,load);finite(b);
    if(t<BAY_T.eject[0])assert.ok(b.store.dy===0&&b.store.dx===0,'store held until the doors are open');
    if(t>=BAY_T.eject[0]&&t<=BAY_T.close[0])assert.ok(b.main>.99||t<BAY_T.open[1]+.05,'doors fully open while the store leaves');
    if(b.aim9.fire&&b.aim9.dx<STORES.aim9.len)assert.ok(b.trap>.99,'AIM-9 leaves the rail only with the trapeze out');}
  const end=bayState(BAY_T.end,load);assert.ok(end.main<1e-9&&end.side<1e-9&&end.trap<1e-9,'everything closed at the end');}
const e=storeFlight('aim120',BAY_T.ignite-BAY_T.eject[0]);assert.ok(e.dy<=-.55,`AMRAAM ejected ${-e.dy} m below the bay before ignition`);assert.ok(!e.fire,'motor not yet lit at ejection');
assert.ok(storeFlight('aim120',1.5).dx>50,'AMRAAM accelerates away');assert.ok(storeFlight('gbu32',1).dy<-4,'JDAM falls clear');
checks.push('bay timeline for 3 load-outs: store held until doors open, ejected 0.6 m before the motor lights, AIM-9 fires only on the extended trapeze, all doors closed at the end');

// ---- modes ----
for(const [k,m] of Object.entries(MODES)){assert.ok(m.duration>0&&m.phases.length);for(let i=0;i<=1000;i++){const p=i/1000,a=sample(k,p),b=sample(k,p);assert.deepEqual(a,b,`${k} deterministic`);finite(a,`${k}.`);assert.ok(a.phase>=0&&a.phase<m.phases.length,`${k} phase ${a.phase}`);}}
for(const k of Object.keys(SYSTEMS))assert.ok(EXPLODE[k],`${k} has an explode offset`);
for(const params of [{...PARAMS,throttle:0,mach:0,alt:0,speed:80,load:'sdb',rcsType:'f15',bay:1},{...PARAMS,throttle:1,mach:2.4,alt:18000,speed:600,load:'ag',rcsType:'su57'}])for(const k of Object.keys(MODES))for(let i=0;i<=200;i++)finite(sample(k,i/200,params));
for(const f of FLEET)assert.ok(twr(f)>.7&&twr(f)<1.5,`${f.key} thrust/weight ${twr(f)}`);
checks.push(`${Object.keys(MODES).length} modes × 1001 samples deterministic and finite; ${Object.keys(SYSTEMS).length} systems with explode offsets`);
console.log(JSON.stringify({passed:true,checks},null,1));
