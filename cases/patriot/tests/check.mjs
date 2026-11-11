import assert from 'node:assert/strict';
import {PUBLIC,CHOP,TICK_ERR,clockError,gateShift,GATE_LEN,GATE_V,GAO_TABLE,detectRange,horizon,RADAR,radarEye,visible,antennaFrame,RADAR_SET,
  LAUNCHER,RACK_W,rackAxis,LOADS,loadCount,slotCells,PER_SLOT,BATTERY,FOOT,muzzleWorld,FIRE_LAUNCHER,engage,THREATS,INTERCEPTORS,threatAt,threatEnd,ASSET,
  missileAt,MODES,PARAMS,sample,engageCuts,SYSTEMS,SITE_KEYS,LAUNCHER_KEYS,MISSILE_KEYS,FLEET,len,sub,dot,norm,DEG} from '../src/data.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='',seen=new Set())=>{if(typeof o==='number')assert.ok(Number.isFinite(o)||o===Infinity,`non-finite ${path}`);else if(o&&typeof o==='object'&&!seen.has(o)){seen.add(o);for(const [k,v] of Object.entries(o))if(typeof v!=='function')finite(v,path+'.'+k,seen);}};

// ---- 1991 Dhahran: 0.1 chopped in a 24-bit register reproduces GAO's table ----
near(CHOP,.0999999046325684,1e-15,'0.1 chopped to 2^-23');near(TICK_ERR,9.5367e-8,1e-11,'error per tick');
near(clockError(100),PUBLIC.dhahran.errS,1e-4,'100 h → 0.3433 s');near(gateShift(100).shift,PUBLIC.dhahran.shiftM,1,'100 h → 687 m');
for(const [h,e,m] of GAO_TABLE){if(h===0)continue;near(clockError(h),e,2e-4,`GAO row ${h} h`);near(gateShift(h).shift,m,2,`GAO shift ${h} h`);}
near(gateShift(PUBLIC.dhahran.warn20pctHours).frac,.2,.005,'8 h → 20 % (Israeli data)');near(gateShift(20).frac,.5,1e-9,'20 h → 50 %: target leaves the gate');
assert.ok(!gateShift(19).lost&&gateShift(21).lost&&gateShift(100).lost,'lost after ~20 h');near(GATE_V,2001,2,'GAO table implies ≈ 2,000 m/s');

// ---- radar: σ^¼ law, horizon, antenna geometry ----
near(detectRange(1),PUBLIC.radarAircraftKm*1000,1e-9,'1 m² at 100 km');near(detectRange(.1)/detectRange(1),Math.pow(.1,.25),1e-12,'σ^¼');
near(horizon(RADAR.faceH,THREATS.cruise.alt)/1000,34.5,.3,'radar horizon vs 40 m target');
for(const tilt of [0,30,PUBLIC.antennaTilt]){const f=antennaFrame(tilt);near(f.up[0]*f.n[0]+f.up[1]*f.n[1],0,1e-12,'panel up ⟂ normal');near(Math.hypot(...f.n),1,1e-12);}
{const f=antennaFrame(PUBLIC.antennaTilt);near(f.boresightElev,22.5,1e-9,'boresight 22.5° above the horizon');assert.ok(f.n[0]>0,'face looks toward the threat (+x)');
  const s=antennaFrame(0);near(s.top[0],RADAR_SET.antenna.hinge[0]-RADAR_SET.antenna.H,1e-9,'stowed panel lies on the roof');near(s.top[1],RADAR_SET.antenna.hinge[1],1e-9);
  assert.ok(RADAR_SET.antenna.hinge[0]-RADAR_SET.antenna.H>RADAR_SET.shelter.x0,'stowed panel fits on the shelter');
  assert.ok(RADAR_SET.main.c+RADAR_SET.main.d/2<RADAR_SET.iff.c-RADAR_SET.iff.h/2&&RADAR_SET.main.c-RADAR_SET.main.d/2>0,'main array between the bottom edge and the IFF strip');
  assert.ok(Math.hypot(RADAR_SET.tvm.c[0],RADAR_SET.tvm.c[1]-RADAR_SET.main.c)>RADAR_SET.main.d/2+RADAR_SET.tvm.d/2,'TVM array clear of the main aperture');}

// ---- launcher: rack, canisters, rounds, clearance over the tractor ----
{const RH=2*LAUNCHER.rack.slot+LAUNCHER.rack.gap+2*LAUNCHER.rack.frame;assert.ok(LAUNCHER.rack.hinge[1]+RH<4.1,`travel height ${LAUNCHER.rack.hinge[1]+RH} < 4.1 m`);assert.ok(RACK_W<2.44,'rack within the trailer width');
  assert.ok(LAUNCHER.canisterL>=PUBLIC.gemt.L+.5&&LAUNCHER.canisterL>=PUBLIC.mse.L+.5,'canisters longer than the rounds');
  const inner=LAUNCHER.rack.slot-.06;assert.ok(PUBLIC.gemt.span<inner,'GEM-T fins fit the slot');
  for(const c of slotCells('cri'))assert.ok(PUBLIC.cri.span/Math.SQRT2<c.d/2*2&&PUBLIC.cri.D<c.d,'PAC-3 (X fins) fits a quarter cell');
  for(const c of slotCells('mse'))assert.ok(PUBLIC.mse.D<c.d,'MSE body fits its cell');
  for(const k of ['cri','mse']){const cs=slotCells(k);for(let i=0;i<cs.length;i++){assert.ok(Math.abs(cs[i].c[0])+cs[i].d/2<=LAUNCHER.rack.slot/2+1e-9&&Math.abs(cs[i].c[1])+cs[i].d/2<=LAUNCHER.rack.slot/2+1e-9,`${k} cell inside the slot`);
    for(let j=0;j<i;j++)assert.ok(Math.hypot(cs[i].c[0]-cs[j].c[0],cs[i].c[1]-cs[j].c[1])>=(cs[i].d+cs[j].d)/2-1e-9,`${k} cells do not overlap`);}}
  assert.deepEqual(loadCount('mse'),{gemt:0,cri:0,mse:PUBLIC.load.mse});assert.equal(loadCount('cri').cri,PUBLIC.load.cri);assert.equal(loadCount('gemt').gemt,PUBLIC.load.gemt);assert.deepEqual(loadCount('mix'),{gemt:2,cri:0,mse:6});
  const ax=rackAxis(PUBLIC.launcherElev),tractorFront=LAUNCHER.trailer.x1-.75-(PUBLIC.hemtt.L/2-1.85-PUBLIC.hemtt.wb)+PUBLIC.hemtt.L/2;
  const yAt=x=>ax.top[1]+(x-ax.top[0])*Math.tan(PUBLIC.launcherElev*DEG);assert.ok(yAt(tractorFront)>PUBLIC.hemtt.H+2,`missiles clear the tractor cab (${yAt(tractorFront).toFixed(1)} m over ${PUBLIC.hemtt.H} m)`);
  assert.ok(ax.top[1]>LAUNCHER.gen.y1+1,'muzzles above the generator housing');}

// ---- battery layout: vehicles do not overlap, launchers within remote range and facing the threat sector ----
{const items=[['radar',BATTERY.radar],['ecs',BATTERY.ecs],['epp',BATTERY.epp],['amg',BATTERY.amg],['gmt',BATTERY.gmt],...BATTERY.launchers.map(l=>['launcher',l])];
  const corners=([k,v])=>{const [a,b]=FOOT[k],c=Math.cos(v.yaw||0),s=Math.sin(v.yaw||0);return [[a,b],[a,-b],[-a,-b],[-a,b]].map(([x,z])=>[v.p[0]+x*c+z*s,v.p[2]-x*s+z*c]);};
  const sep=(A,B)=>{for(const P of [A,B])for(let i=0;i<4;i++){const e=[P[(i+1)%4][0]-P[i][0],P[(i+1)%4][1]-P[i][1]],n=[-e[1],e[0]],pa=A.map(q=>q[0]*n[0]+q[1]*n[1]),pb=B.map(q=>q[0]*n[0]+q[1]*n[1]);if(Math.max(...pa)<Math.min(...pb)||Math.max(...pb)<Math.min(...pa))return true;}return false;};
  for(let i=0;i<items.length;i++)for(let j=0;j<i;j++)assert.ok(sep(corners(items[i]),corners(items[j])),`${items[i][0]} ${i} clear of ${items[j][0]} ${j}`);
  for(const l of BATTERY.launchers){assert.ok(Math.hypot(l.p[0],l.p[2])<=PUBLIC.remoteKm*1000,'launcher within 1 km');assert.equal(l.yaw,0,'launchers face the threat sector');}
  const m=muzzleWorld(FIRE_LAUNCHER);near(Math.atan2(m.dir[1],m.dir[0])/DEG,PUBLIC.launcherElev,1e-9,'rounds leave at the launch angle');}

// ---- engagement: kill chain order, all eight combinations intercept, hit-to-kill vs proximity, too-late fails ----
const results={};
for(const th of Object.keys(THREATS))for(const it of Object.keys(INTERCEPTORS)){const s=engage({threat:th,interceptor:it}),e=s.events;finite({miss:s.miss,alt:s.altKm});results[th+'/'+it]=s;
  assert.ok(e.tDet!==null&&e.tDet<e.tLaunch&&e.tLaunch<e.tInt&&e.tInt<=threatEnd(th),`${th}/${it} detect < launch < intercept < impact`);
  assert.ok(s.ok,`${th}/${it} intercepts`);assert.ok(s.miss<=INTERCEPTORS[it].lethal,`${th}/${it} miss ${s.miss} within lethal radius`);
  const v=visible(threatAt(th,e.tDet).p,THREATS[th].sigma);assert.ok(v.inRange&&v.aboveHorizon&&v.inSector,'first detection obeys range, horizon and sector');
  const v0=visible(threatAt(th,Math.max(0,e.tDet-.1)).p,THREATS[th].sigma);assert.ok(!(v0.inRange&&v0.aboveHorizon&&v0.inSector)||e.tDet===0,'not visible just before');
  const m=s.missiles[0],mz=muzzleWorld(FIRE_LAUNCHER).p;near(len(sub(m.path[0].slice(1,4),mz)),0,1e-9,'fly-out starts at the muzzle');
  const d=norm(sub(m.path[3].slice(1,4),m.path[0].slice(1,4)));near(Math.asin(d[1])/DEG,PUBLIC.launcherElev,2,'leaves the canister at the launch angle');
  const vmax=Math.max(...m.path.slice(1).map((q,i)=>len(sub(q.slice(1,4),m.path[i].slice(1,4)))/Math.max(1e-6,q[0]-m.path[i][0])));assert.ok(vmax<2100,`${th}/${it} peak speed ${vmax.toFixed(0)} m/s < Mach 6`);
  for(let i=1;i<m.path.length;i++)assert.ok(m.path[i][2]>=-1,'interceptor stays above ground');}
{const t=results['tbm/mse'],g=results['tbm/gemt'];assert.ok(t.miss<.6&&g.miss>1,'MSE hits, GEM-T fuses nearby');assert.ok(t.altKm>5&&t.altKm<25,`TBM intercept altitude ${t.altKm} km`);assert.ok(t.closing>2000,'closing > 2 km/s');
  assert.ok(results['cruise/mse'].detKm*1000<=horizon(RADAR.faceH,THREATS.cruise.alt)+400,'sea-skimmer appears at the radar horizon, not at the σ^¼ range');assert.ok(results['cruise/mse'].detKm*1000<detectRange(THREATS.cruise.sigma));
  assert.equal(t.missiles.length,2,'two-round salvo against a ballistic missile');assert.ok(t.missiles[1].stopped||!t.missiles[1].hit,'second round not needed');
  const late=engage({threat:'tbm',interceptor:'mse',reaction:50});assert.ok(!late.ok&&late.reason==='late','50 s reaction is too late');
  const lower=engage({threat:'tbm',interceptor:'mse',reaction:40});assert.ok(lower.ok&&lower.altKm<t.altKm,'a slower reaction intercepts lower');
  near(len(sub(threatAt('tbm',threatEnd('tbm')).p,ASSET)),0,1,'ballistic missile aimed at the defended asset');
  const mid=missileAt(t.missiles[0],(t.events.tLaunch+t.events.tInt)/2);assert.ok(mid&&mid.p[1]>1000,'missileAt interpolates mid-flight');}

// ---- modes, systems, comparison ----
for(const [m,def] of Object.entries(MODES)){if(m!=='engage')assert.equal(def.phases.length,def.cuts.length+1,`${m} phases`);let last=0;
  for(let n=0;n<=120;n++){const p=n/120,s=sample(m,p,PARAMS);finite(m==='engage'?{t:s.t,phase:s.phase}:s);assert.ok(s.phase>=last,`${m} phases advance`);last=s.phase;assert.ok(s.phase<def.phases.length,`${m} phase in range`);
    if(n%30===0&&m!=='engage')assert.equal(JSON.stringify(s),JSON.stringify(sample(m,p,PARAMS)),'deterministic');}}
{const c=engageCuts(engage());assert.equal(c.length,MODES.engage.phases.length-1);for(let i=1;i<c.length;i++)assert.ok(c[i]>c[i-1],'engage cuts ascend');
  assert.equal(sample('engage',1).boom>0,true,'engage ends after the hit');assert.equal(sample('engage',0).det,false,'engage starts before detection');
  const e=sample('emplace',.3);assert.ok(e.legs>0&&e.tilt===0&&e.elev===0,'legs first, then antenna, then rack');assert.equal(sample('emplace',.6).tilt,PUBLIC.antennaTilt);assert.equal(sample('emplace',.73).elev,PUBLIC.launcherElev);
  const d=sample('dhahran',.8);near(d.hours,100,1e-9,'Dhahran mode reaches 100 h');assert.ok(d.lost);}
assert.deepEqual(Object.keys(SYSTEMS).sort(),[...SITE_KEYS,...LAUNCHER_KEYS,...MISSILE_KEYS].sort());
for(const k of ['gemt','cri','mse']){const f=FLEET.find(x=>x.id===k);assert.equal(f.L,PUBLIC[k].L);assert.equal(f.D,PUBLIC[k].D);assert.equal(f.kg,PUBLIC[k].kg);}
const t=results['tbm/mse'];
console.log(`Patriot check passed: 100 h → ${clockError(100).toFixed(4)} s, ${gateShift(100).shift.toFixed(0)} m (GAO 0.3433 s, 687 m); MSE vs ballistic missile: detected at ${t.detKm.toFixed(0)} km, launched T+${t.events.tLaunch.toFixed(1)} s, hit at ${t.altKm.toFixed(1)} km altitude, ${t.closing.toFixed(0)} m/s closing, miss ${t.miss.toFixed(2)} m; all 8 threat/interceptor pairs intercept; battery layout, canisters and clearances consistent.`);
