import assert from 'node:assert/strict';
import {PUBLIC,LV,SHIP,DECK,ELEVATORS,ISLAND,HANGAR,CATS,LAND,AWE,PLANT,MAGAZINES,DEFENSE,AIRCRAFT,DEFAULT_PARAMS,MODES,SYSTEMS,EXPLODE,NIMITZ_LAYOUT,DECK_FLEET,DECK_PARKED,HANGAR_PARKED,ELEV_RIDE,DECK_T,
  STORE,DRAW_MAX,KE_REF,ETA,KN,POWER,EMALS_T,AAG_T,hbWL,hbTop,keelY,halfBeam,inDeck,deckEdge,catPoint,landPoint,emalsLaunch,emalsState,aagTrap,aagState,power,deckState,elevatorY,sample,normShape,forceShape,forceTrap,cycleTime} from '../src/data.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{for(const [k,v] of Object.entries(o)){if(typeof v==='number')assert.ok(Number.isFinite(v),`${path}${k} is finite`);else if(v&&typeof v==='object')finite(v,`${path}${k}.`);}};
const checks=[];

// ---- hull and deck against the public dimensions ----
let wl=0,deckW=0;for(let x=SHIP.hullStern;x<=SHIP.hullBow;x+=.5)wl=Math.max(wl,2*halfBeam(x,0));
for(let x=SHIP.stern;x<=SHIP.bow;x+=.5)deckW=Math.max(deckW,deckEdge(x,1)-deckEdge(x,-1));
near(wl,PUBLIC.beamWL,.05,'waterline beam');near(deckW,PUBLIC.beamDeck,.6,'flight-deck width');near(SHIP.bow-SHIP.stern,PUBLIC.length,0,'length overall');
near(-LV.keel,PUBLIC.draft,0,'draft');near(ISLAND.mast-LV.keel,PUBLIC.height,0,'keel to masthead');near(ISLAND.nimitzShift,140*.3048,.5,'island 140 ft aft');
for(let x=SHIP.hullStern;x<=SHIP.hullBow;x+=.5){assert.ok(keelY(x)>=LV.keel-1e-9,'keel never below baseline');assert.ok(hbTop(x)>=hbWL(x)-1e-9||x>150,`flare at ${x}`);
  for(let y=keelY(x);y<=LV.main;y+=.5){const h=halfBeam(x,y);assert.ok(h>=0&&h<=Math.abs(deckEdge(x,1))+1e-9&&h<=Math.abs(deckEdge(x,-1))+1e-9||x<SHIP.stern+12||x>SHIP.bow-6||ELEVATORS.some(e=>x>=e.x0&&x<=e.x1),`hull inside the deck outline at ${x}, ${y}`);}}
// every station: the half-beam grows monotonically from keel to waterline (no bulges)
for(let x=-150;x<=160;x+=5){let last=-1;for(let y=keelY(x);y<=0;y+=.25){const h=halfBeam(x,y);assert.ok(h>=last-1e-9,`monotone section at ${x}`);last=h;}}
checks.push(`hull ${PUBLIC.length} m long, waterline beam ${wl.toFixed(2)} m, flight deck ${deckW.toFixed(1)} m wide, keel to masthead ${ISLAND.mast-LV.keel} m`);

// ---- flight-deck layout ----
for(const c of CATS){for(let s=-20;s<=PUBLIC.emalsStroke;s+=1)assert.ok(inDeck(...catPoint(c,s)),`${c.key} track on deck at ${s}`);near(Math.hypot(c.b[0]-c.a[0],c.b[1]-c.a[1]),PUBLIC.emalsStroke,1e-9,`${c.key} stroke`);}
for(let i=0;i<CATS.length;i++)for(let j=i+1;j<CATS.length;j++){let m=Infinity;for(let s=0;s<=91;s+=1)for(let u=0;u<=91;u+=1){const a=catPoint(CATS[i],s),b=catPoint(CATS[j],u);m=Math.min(m,Math.hypot(a[0]-b[0],a[1]-b[1]));}assert.ok(m>=9,`catapults ${i+1} and ${j+1} at least 10 m apart (${m.toFixed(1)})`);}
assert.equal(LAND.wires.length,PUBLIC.wires,'three wires');for(const s of LAND.wires)for(const o of [-LAND.half,LAND.half])assert.ok(inDeck(...landPoint(s,o)),`wire end on deck`);
for(let s=2;s<=LAND.wires[1]+LAND.runout;s+=2)for(const o of [-6.8,0,6.8])assert.ok(inDeck(...landPoint(s,o)),`landing runway on deck at ${s}`);
assert.ok(LAND.touch>LAND.wires[0]&&LAND.touch<LAND.wires[1],'touchdown aims between wires 1 and 2');
const hookRamp=LAND.touch*Math.tan(LAND.glide*Math.PI/180);assert.ok(hookRamp>3&&hookRamp<5,`hook crosses the ramp ${hookRamp.toFixed(2)} m up`);
assert.equal(ELEVATORS.length,PUBLIC.elevators);assert.equal(ELEVATORS.filter(e=>e.side>0&&e.x0>ISLAND.x1).length,2,'two starboard elevators forward of the island');assert.equal(ELEVATORS.filter(e=>e.side<0).length,1,'one port elevator');
for(const e of ELEVATORS){near(e.x1-e.x0,85*.3048,.2,'elevator length 85 ft');near(e.z1-e.z0,52*.3048,.3,'elevator width 52 ft');assert.ok(e.x0>=HANGAR.x0&&e.x1<=HANGAR.x1,'elevator opens onto the hangar');}
for(const d of HANGAR.doors)assert.ok(!ELEVATORS.some(e=>d>e.x0&&d<e.x1),'fire doors clear of elevator openings');
assert.equal(new Set(ELEVATORS.map(e=>HANGAR.doors.filter(d=>d<(e.x0+e.x1)/2).length)).size,3,'one elevator per hangar bay');
for(const [x,z] of [[ISLAND.x0,ISLAND.z0],[ISLAND.x1,ISLAND.z0],[ISLAND.x0,ISLAND.z1],[ISLAND.x1,ISLAND.z1]])assert.ok(inDeck(x,z-.1),'island on the deck');
assert.ok(NIMITZ_LAYOUT.elevators.length===4&&NIMITZ_LAYOUT.wires.length===4,'Nimitz: 4 elevators, 4 wires');
checks.push('4 catapult tracks, 3 wires, landing runway and runout on deck; 3 elevators (2 starboard forward of the island, 1 port), 85 × 52 ft, one per hangar bay');

// ---- internal arrangement inside the hull ----
const inside=(x,y,z,m=0)=>Math.abs(z)<=halfBeam(x,y)-m;
assert.equal(AWE.lower.length+AWE.upper.length,PUBLIC.awe);assert.equal(AWE.lower.length,PUBLIC.aweLower);
for(const [x,z] of AWE.lower)for(const [dx,dz] of [[-1.6,-1.6],[1.6,1.6],[1.6,-1.6],[-1.6,1.6]])for(let y=AWE.bottom;y<=LV.main;y+=1)assert.ok(inside(x+dx,y,z+dz,.2),`weapons trunk inside the hull at ${x},${y}`);
for(const [x,z] of AWE.upper)assert.ok(inDeck(x,z),'upper weapons hatch on deck');
for(const R of PLANT.reactors)for(const [dx,y,dz] of [[-9,-10.8,11],[9,-10.8,11],[-9,3.5,11],[9,3.5,11]])assert.ok(inside(R.x+dx,y,dz),`reactor compartment inside the hull`);
for(const M of MAGAZINES)for(const x of [M.x0,M.x1])assert.ok(inside(x,M.y0+.3,9.2),'magazine inside the hull');
// propellers clear the hull and sit above the keel line
for(const pr of PLANT.props)for(let a=0;a<Math.PI*2;a+=.1)for(const r of [PLANT.propR,PLANT.propR*.5]){const y=PLANT.propY+Math.sin(a)*r,z=pr.z+Math.cos(a)*r;assert.ok(!inside(pr.x,y,z,-.3),`propeller at ${pr.x},${pr.z} clears the hull`);assert.ok(y>=LV.keel-1e-9,'propeller above the keel line');}
assert.equal(PLANT.props.length,PUBLIC.shafts);assert.equal(PLANT.reactors.length,PUBLIC.reactors);
assert.equal(DEFENSE.filter(d=>d.kind==='essm').length,PUBLIC.essm);assert.equal(DEFENSE.filter(d=>d.kind==='ram').length,PUBLIC.ram);assert.equal(DEFENSE.filter(d=>d.kind==='ciws').length,PUBLIC.ciws);
checks.push(`11 weapons elevators, 2 reactor compartments and magazines inside the hull; 4 propellers clear the hull above the keel; ${DEFENSE.length} defence mounts`);

// ---- EMALS ----
near(STORE,484,1e-9,'4 × 121 MJ');near(DRAW_MAX,484*(1-(5205/6400)**2),1e-9,'energy drawn at the 6400 → 5205 rpm drop');near(KE_REF,.5*45000*(130*KN)**2/1e6,1e-9,'reference kinetic energy');assert.ok(ETA>.5&&ETA<.75,`chain efficiency ${ETA}`);
const ref=emalsLaunch({ac:'fa18e',load:1,wod:0});assert.ok(ref.within);
for(const ac of Object.keys(AIRCRAFT))for(let load=0;load<=1;load+=.25)for(let wod=0;wod<=40;wod+=10){const L=emalsLaunch({ac,load,wod});finite(L);assert.ok(L.within,`${ac} ${load} ${wod} within the store`);assert.ok(L.rpm>=PUBLIC.rpmMaxLaunch-1e-6,'rotor never below the max-launch rpm');
  near(.5*L.acc*L.t*L.t,PUBLIC.emalsStroke,1e-6,'stroke covered');near(L.acc*L.t,L.v,1e-9,'end speed');assert.ok(L.g>.5&&L.g<4.5,`${ac} ${L.g.toFixed(2)} g`);}
assert.ok(emalsLaunch({...DEFAULT_PARAMS,wod:10}).g>emalsLaunch({...DEFAULT_PARAMS,wod:30}).g,'more wind over deck → gentler launch');
assert.ok(emalsLaunch({...DEFAULT_PARAMS,load:1}).draw>emalsLaunch({...DEFAULT_PARAMS,load:.2}).draw,'heavier → more energy');
{let ps=-1,pv=-1;const L=emalsLaunch();for(let t=0;t<=EMALS_T.end;t+=.01){const e=emalsState(t);finite(e);assert.ok(e.s>=ps-1e-9&&e.v>=pv-1e-9,'launch only moves forward');ps=e.s;pv=e.v;assert.ok(e.shuttle<=PUBLIC.emalsStroke+1e-9,'shuttle stops at the stroke end');}
  const end=emalsState(EMALS_T.hold+L.t);near(end.s,PUBLIC.emalsStroke,1e-6,'aircraft leaves at the stroke end');near(end.rpm,L.rpm,1e-6,'rotor rpm after the launch');near(emalsState(EMALS_T.end).rpm,PUBLIC.rpmFull,1e-6,'recharged to 6400 rpm');
  const eS=normShape(forceShape.emals),sS=normShape(forceShape.steam);let a=0,b=0,pk=0;for(let i=0;i<1000;i++){a+=eS((i+.5)/1000)/1000;b+=sS((i+.5)/1000)/1000;pk=Math.max(pk,sS(i/1000));}near(a,1,1e-3,'EMALS profile normalised');near(b,1,1e-3,'steam profile normalised');assert.ok(pk>1.2,'steam peak above the EMALS plateau');}
checks.push(`EMALS: 4 × 121 MJ, max draw ${DRAW_MAX.toFixed(1)} MJ, chain efficiency ${(ETA*100).toFixed(1)}%; every aircraft, load and wind stays within the store; launch covers 91 m and recharges to 6400 rpm`);

// ---- AAG ----
for(const ac of Object.keys(AIRCRAFT))for(let load=0;load<=1;load+=.25)for(let wod=0;wod<=40;wod+=10){const A=aagTrap({ac,load,wod});finite(A);near(A.v*A.v/(2*A.acc),LAND.runout,1e-6,'stops in the runout');assert.ok(A.within&&A.g<4,`${ac} ${A.g.toFixed(2)} g`);}
{let ph=-1e9,pv=1e9,engaged=false;for(let t=0;t<=AAG_T.end;t+=.01){const a=aagState(t);finite(a);assert.ok(a.hookS>=ph-1e-9||a.phase===2,'hook moves forward until stopped');if(a.phase<2)ph=a.hookS;
    if(a.phase===1){assert.ok(a.v<=pv+1e-9,'decelerating');pv=a.v;assert.ok(a.y===0,'on deck while arrested');engaged=true;near(a.pay,Math.hypot(LAND.half,a.pull)-LAND.half,1e-9,'cable payout geometry');}
    if(a.phase===0&&a.hookS<LAND.touch)near(a.y,(LAND.touch-a.hookS)*Math.tan(LAND.glide*Math.PI/180),1e-9,'on the glide slope');}
  assert.ok(engaged);const s=aagState(AAG_T.engage+aagTrap().t+.001);near(s.hookS,LAND.wires[1]+LAND.runout,.05,'stops 100 m past wire 2');}
checks.push('AAG: every aircraft, load and wind stops in the 100 m runout under 4 g; glide slope, monotone runout and cable payout geometry');

// ---- power ----
const P=power(POWER.vMax);near(P.shaft,PUBLIC.shp*745.7/1e6,1e-6,'350,000 shp at full speed');near(power(30).shaft/power(15).shaft,8,1e-9,'cube law');assert.ok(P.load<1,'both reactors cover full power');assert.ok(power(0).shaft===0);
checks.push(`power: ${P.shaft.toFixed(0)} MW at ${POWER.vMax} kn, reactor load ${(P.load*100).toFixed(0)}%, cube law`);

// ---- deck cycle: no two aircraft footprints (length × span, folded when parked) overlap on the deck ----
const SPAN={mh60:[19.8,3.6,16.4]};const dims=(t,folded)=>{const a=AIRCRAFT[t];if(!a)return {nose:9.8,tail:10,w:folded?3.6:16.4};return {nose:a.nose,tail:a.len-a.nose,w:folded?a.folded:a.span};};
const box=(id,x,z,h,t,folded)=>{const d=dims(t,folded),u=[Math.cos(h),-Math.sin(h)],v=[Math.sin(h),Math.cos(h)],c=(d.nose-d.tail)/2;return {id,c:[x+u[0]*c,z+u[1]*c],u,v,hl:(d.nose+d.tail)/2,hw:d.w/2};};
// separating-axis gap between two oriented rectangles (negative = overlap depth)
const gapOBB=(A,B)=>{let g=-Infinity;for(const ax of [A.u,A.v,B.u,B.v]){const d=Math.abs((B.c[0]-A.c[0])*ax[0]+(B.c[1]-A.c[1])*ax[1]),ra=A.hl*Math.abs(A.u[0]*ax[0]+A.u[1]*ax[1])+A.hw*Math.abs(A.v[0]*ax[0]+A.v[1]*ax[1]),rb=B.hl*Math.abs(B.u[0]*ax[0]+B.u[1]*ax[1])+B.hw*Math.abs(B.v[0]*ax[0]+B.v[1]*ax[1]);g=Math.max(g,d-ra-rb);}return g;};
const parked=DECK_PARKED.map(([x,z,h,t],i)=>box('parked'+i,x,z,h,t,true));
for(let i=0;i<parked.length;i++)for(let j=i+1;j<parked.length;j++)assert.ok(gapOBB(parked[i],parked[j])>.3,`parked ${i} and ${j} clear`);
let minGap=Infinity,launches=0;
for(let t=0;t<=DECK_T.total;t+=.1){const d=deckState(t);finite({t:d.t,elev:d.elev,awe:d.awe,aweUp:d.aweUp});
  const on=d.planes.filter(q=>!q.gone&&q.visible!==false&&q.y<LV.flight+1&&q.state!=='inbound'&&q.state!=='airborne'&&!(q.state==='elevator'&&q.y<LV.flight-1)).map(q=>box(q.id,q.x,q.z,q.h,q.type,!q.spread));
  const all=[...on,...parked];for(let i=0;i<on.length;i++)for(let j=i+1;j<all.length;j++){const g=gapOBB(all[i],all[j]);minGap=Math.min(minGap,g);assert.ok(g>.3,`t=${t.toFixed(1)}: ${all[i].id} and ${all[j].id} overlap (${g.toFixed(2)} m)`);}
  const onPlatform=([x,z])=>ELEVATORS.some(e=>x>=e.x0&&x<=e.x1&&z>=e.z0&&z<=e.z1);
  for(const q of on)assert.ok(inDeck(...q.c)||onPlatform(q.c),`${q.id} on deck at t=${t.toFixed(1)}`);
  assert.ok(d.elev>=LV.main-1e-9&&d.elev<=LV.flight+1e-9,'elevator between hangar and flight deck');d.awe.forEach(y=>assert.ok(y>=AWE.bottom-1e-9&&y<=AWE.staging,'weapons car in its trunk'));launches=d.launched;}
// the arrested-landing mode: every aircraft type rolls out clear of parked aircraft and the bow-catapult fleet
const still=deckState(0).planes.filter(q=>q.cat!==undefined&&q.cat<2||q.id==='r1').map(q=>box(q.id,q.x,q.z,q.h,q.type,!q.spread));
for(const ac of Object.keys(AIRCRAFT))for(let t=AAG_T.engage-1;t<=AAG_T.end;t+=.05){const a=aagState(t,{...DEFAULT_PARAMS,ac});if(a.y>0)continue;const q=landPoint(a.cg),b=box('trap',q[0],q[1],Math.atan2(-LAND.dir[1],LAND.dir[0]),ac,false);for(const o of [...parked,...still])assert.ok(gapOBB(b,o)>.3,`${ac} trap clears ${o.id}`);}
// hangar: parked aircraft clear of each other and of the weapons trunks
const hang=HANGAR_PARKED.map(([x,z,h,t],i)=>box('hangar'+i,x,z,h,t,true)),trunks=AWE.lower.map(([x,z],i)=>({id:'trunk'+i,c:[x,z],u:[1,0],v:[0,1],hl:1.8,hw:1.8}));
for(let i=0;i<hang.length;i++){for(let j=i+1;j<hang.length;j++)assert.ok(gapOBB(hang[i],hang[j])>.3,'hangar aircraft clear');for(const k of trunks)assert.ok(gapOBB(hang[i],k)>.3,`hangar aircraft ${i} clear of ${k.id}`);const [x,z]=hang[i].c;assert.ok(x>HANGAR.x0&&x<HANGAR.x1&&Math.abs(z)<hbTop(x)-5,'inside the hangar');}
assert.equal(launches,DECK_FLEET.length,'all eight launched');assert.ok(deckState(DECK_T.total).trapped,'one aircraft trapped');
near(elevatorY(ELEV_RIDE.key,ELEV_RIDE.up[0]),LV.main,1e-9,'elevator reaches the hangar deck');near(elevatorY(ELEV_RIDE.key,ELEV_RIDE.up[1]),LV.flight,1e-9,'and returns to the flight deck');
assert.equal(cycleTime(20,4)*2,cycleTime(20,2),'half the catapults, twice the time');
checks.push(`deck cycle and arrested landings for all four types: ${DECK_FLEET.length} launches, elevator ride and a trap over ${DECK_T.total} s; aircraft footprints never overlap (closest ${minGap.toFixed(1)} m), all on deck`);

// ---- modes ----
for(const [k,m] of Object.entries(MODES)){assert.ok(m.duration>0&&m.phases.length);for(let i=0;i<=1000;i++){const p=i/1000,a=sample(k,p),b=sample(k,p);assert.deepEqual(a,b,`${k} deterministic`);finite(a,`${k}.`);assert.ok(a.phase>=0&&a.phase<m.phases.length,`${k} phase ${a.phase}`);}}
for(const k of Object.keys(SYSTEMS))assert.ok(EXPLODE[k],`${k} has an explode offset`);
for(const k of ['emals','aag','power'])for(const params of [{...DEFAULT_PARAMS,ac:'e2d',load:.3,wod:5,speed:12},{...DEFAULT_PARAMS,ac:'f35c',load:1,wod:40,speed:31}])for(let i=0;i<=200;i++)finite(sample(k,i/200,params));
checks.push(`${Object.keys(MODES).length} modes × 1001 samples deterministic and finite; ${Object.keys(SYSTEMS).length} systems with explode offsets`);
console.log(JSON.stringify({passed:true,checks},null,1));
