import assert from 'node:assert/strict';
import {PUBLIC,HQ,shutoff,pumpDP,pumpQ,pumpPower,operating,speedAt,circulation,circAt,maglev,divergeMs,MAGLEV,HEART_PRESETS,HQ_PRESETS,
  AX,PX,PY,PZ,LV,APEX,heartSDF,lvSDF,pumpToHeart,cannulaTip,graftPath,ANAST,AORTA,PUMP,GAP,spline,polyLen,len,sub,dot,
  HEART_IN_BODY,heartToBody,torsoFront,torsoAt,EXIT,CONTROLLER,BATTERIES,drivelinePath,powerCables,runtimeHours,
  MODES,sample,SYSTEMS,PUMP_KEYS,EXT_KEYS,DEVICES,RUN} from '../src/data.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{if(typeof o==='number')assert.ok(Number.isFinite(o),`non-finite ${path}`);else if(o&&typeof o==='object')for(const [k,v] of Object.entries(o))finite(v,path+'.'+k);};

// ---- H-Q curve: Q(ΔP) inverts ΔP(Q); calibrated points; flow rises with speed, falls with afterload; backflow when the head can't hold ----
for(let rpm=PUBLIC.rpmMin;rpm<=PUBLIC.rpmMax;rpm+=500)for(let dP=-20;dP<=200;dP+=10)near(pumpDP(rpm,pumpQ(rpm,dP)),dP,1e-9,`inverse at ${rpm}/${dP}`);
{const typ=operating(5400,{map:80,lvp:8});assert.ok(typ.Q>4.5&&typ.Q<5.3,`5,400 rpm vs 72 mmHg → ${typ.Q}`);assert.ok(typ.P>3&&typ.P<7,`typical power ${typ.P} W in 3–7 W`);
  const top=pumpQ(9000,100);assert.ok(top>9.5&&top<11.5,`9,000 rpm vs 100 mmHg → ${top} ≈ 10 L/min`);
  let last=-99;for(let r=3000;r<=9000;r+=100){const q=pumpQ(r,80);assert.ok(q>last,'more speed, more flow');last=q;}
  last=99;for(let m=50;m<=130;m++){const q=operating(5400,{map:m}).Q;assert.ok(q<last,'higher blood pressure, less flow');last=q;}
  assert.ok(operating(3000,{map:90}).back,'3,000 rpm cannot hold 82 mmHg: backflow');assert.ok(pumpQ(5400,shutoff(5400)+20)<0);near(pumpQ(5400,shutoff(5400)),0,1e-12,'zero flow at shut-off head');
  assert.ok(operating(5400,{map:110}).Q<typ.Q-1,'hypertension costs > 1 L/min');}

// ---- artificial pulse: −2,000 rpm for 0.15 s, then 2,000 above set for 0.20 s, every 2 s; off below 4,000 rpm ----
{const s=5400;near(speedAt(s,.07),s-2000,0,'drop');near(speedAt(s,.2),s+2000,0,'rise');near(speedAt(s,.4),s,0,'back');near(speedAt(s,2.1),s-2000,0,'every 2 s');
  assert.equal(speedAt(3800,.07),3800,'no pulse below 4,000 rpm');assert.equal(60/2,PUBLIC.pulsePerMin,'30 pulses per minute');assert.equal(speedAt(s,.07,false),s);}

// ---- lumped heart + pump: typical run, pulse widens pulse pressure without changing mean flow much; suction; backflow; recovery ----
{const run=circulation(),flat=circulation({pulse:false});finite(run.stats);
  assert.ok(run.stats.Q>4&&run.stats.Q<7,`run flow ${run.stats.Q}`);assert.ok(run.stats.MAP>65&&run.stats.MAP<95,`run MAP ${run.stats.MAP}`);assert.ok(run.stats.P>2.5&&run.stats.P<7,`run power ${run.stats.P}`);
  assert.ok(run.stats.pp>flat.stats.pp+3,'artificial pulse widens pulse pressure');assert.ok(Math.abs(run.stats.Q-flat.stats.Q)/flat.stats.Q<.05,'mean flow nearly unchanged by the pulse');
  assert.ok(run.stats.PI>=PUBLIC.piMin&&run.stats.PI<=PUBLIC.piMax,`PI ${run.stats.PI} in 1–10`);assert.ok(!run.stats.suck,'no suction in the typical run');
  const [r,e,p,u]=HEART_PRESETS.dry,dry=circulation({rpm:r,Emax:e,Pla:p,pulse:!!u});assert.ok(dry.stats.suck&&dry.stats.lvMin<run.stats.lvMin,'high speed + low volume sucks the LV down');
  const off=circulation({rpm:HEART_PRESETS.off[0]});assert.ok(off.stats.qmin<-.5&&off.stats.Q<run.stats.Q,'low speed: diastolic backflow');
  const rec=circulation({Emax:HEART_PRESETS.recover[1]});assert.ok(rec.stats.av>run.stats.av&&rec.stats.pp>run.stats.pp,'recovering heart ejects more through its own valve');
  assert.equal(run.t.length,401);assert.equal(circAt(run,2.5).t,run.t[250]);assert.equal(circulation(),run,'cached');}

// ---- maglev: a 5 g jolt stays inside the 0.5 mm gap and settles; without control the rotor hits the wall in ~10 ms ----
{const m=maglev(),f=maglev({control:false});assert.ok(m.peak>.05&&m.peak<GAP*.7,`peak ${m.peak} mm`);assert.ok(m.settle<40,`settles in ${m.settle} ms`);
  assert.ok(f.touch!==null&&f.touch<20,`uncontrolled contact at ${f.touch} ms`);near(divergeMs(),Math.sqrt(MAGLEV.m/MAGLEV.kneg)*1000,1e-12);near(GAP,.5,1e-9,'0.5 mm blood gap');}

// ---- pump geometry: published envelope, rotor floats inside the can, blades clear the wall ----
{near(PUMP.R*2,PUBLIC.pumpD,1e-9,'50.3 mm diameter');near(PUMP.top-PUMP.bottom,PUBLIC.pumpH,1e-9,'55.8 mm incl. inflow cannula');
  assert.ok(PUMP.rotor.ro<PUMP.can.ri&&PUMP.can.ro<PUMP.stator.ri,'rotor | gap | can | stator');assert.ok(PUMP.rotor.ri>PUMP.bore,'blood passes up through the rotor bore');
  assert.ok(PUMP.rotor.blade[1]<PUMP.top-2&&PUMP.rotor.y[0]>PUMP.housing.y[0],'rotor inside the housing');assert.ok(PUMP.port.b[0]>Math.sqrt(PUMP.R**2-PUMP.port.b[2]**2),'outflow port sticks out of the housing');}

// ---- heart frame: pump on the apex along the LV axis, cannula tip in the LV, housing outside the heart, graft on the surface to the aorta ----
{near(len(sub(APEX,AX.map(v=>v*LV.r[0]))),0,1e-9,'apex on the LV axis');for(const [a,b] of [[PX,PY],[PY,PZ],[PX,PZ]])near(dot(a,b),0,1e-9,'orthonormal pump frame');near(len(PY),1,1e-12);
  assert.ok(lvSDF(cannulaTip())<-.15,'inflow cannula tip inside the LV cavity');
  for(let a=0;a<6.28;a+=.4)for(const y of [8,16,24,32]){const p=pumpToHeart([PUMP.R*Math.cos(a),y,PUMP.R*Math.sin(a)]);assert.ok(heartSDF(...p)>0,'pump housing sits outside the heart');}
  const G=spline(graftPath().slice(1),90);for(const p of G.slice(4,-12))assert.ok(heartSDF(...p)>PUMP.graftR-1.5,'graft lies on, not in, the heart');
  near(len(sub(graftPath().at(-1),ANAST)),0,1e-12);const ao=AORTA.pts;assert.ok(ANAST[1]>ao[0][1]&&ANAST[1]<ao[2][1],'anastomosis on the ascending aorta');
  assert.ok(polyLen(G)>150&&polyLen(G)<320,`graft length ${polyLen(G)} mm`);}

// ---- body: heart and pump inside the chest, driveline under the skin to the exit, gear outside; battery maths ----
{const inside=p=>{const {w,d}=torsoAt(p[1]);return Math.abs(p[0])<w/2&&p[2]<torsoFront(p[0],p[1])&&p[2]>-d/2;};
  for(const p of [[0,0,0],APEX,pumpToHeart([0,35,0]),pumpToHeart([PUMP.R,20,0]),pumpToHeart([-PUMP.R,20,0])])assert.ok(inside(heartToBody(p)),'heart and pump inside the chest');
  near(EXIT[2],torsoFront(EXIT[0],EXIT[1]),1e-9,'exit site on the skin');assert.ok(EXIT[0]<0&&EXIT[1]>60&&EXIT[1]<250,'exit on the right upper abdomen');
  const D=drivelinePath();for(const p of D.inside.slice(0,-1))assert.ok(inside(p),'driveline tunnel under the skin');for(const p of D.outside.slice(1))assert.ok(!inside(p),'external cable outside the body');
  assert.ok(CONTROLLER.c[2]>torsoFront(CONTROLLER.c[0],CONTROLLER.c[1])+CONTROLLER.size[2]/2-2,'controller outside the belt line');
  for(const b of BATTERIES)assert.ok(Math.abs(b.c[0])>torsoAt(b.c[1]).w/2,'batteries hang at the sides');assert.equal(powerCables().length,2);
  const h=runtimeHours(circulation().stats.P);assert.ok(Math.abs(h-PUBLIC.batteryHours)<1.5,`pair runtime ${h} h ≈ 17 h`);}

// ---- systems, modes, comparison ----
assert.deepEqual(Object.keys(SYSTEMS),[...PUMP_KEYS,...EXT_KEYS]);assert.equal(DEVICES.at(-1).g,PUBLIC.pumpG);assert.ok(DEVICES.find(d=>d.id==='hvad').g<PUBLIC.pumpG&&DEVICES.find(d=>d.id==='xve').g>5*PUBLIC.pumpG);
assert.ok(PUBLIC.m3Thromb[0]<PUBLIC.m3Thromb[1]&&PUBLIC.m3Replace[0]<PUBLIC.m3Replace[1]);assert.equal(Object.keys(HQ_PRESETS).length,5);
for(const [m,def] of Object.entries(MODES)){assert.equal(def.phases.length,def.cuts.length+1,`${m} phases`);let last=0;
  for(let n=0;n<=200;n++){const p=n/200,s=sample(m,p);finite(s);assert.ok(s.phase>=last,`${m} phases advance`);last=s.phase;if(n%40===0)assert.equal(JSON.stringify(s),JSON.stringify(sample(m,p)),'deterministic');}}
{const a=sample('pulse',.27);assert.equal(a.c.rpm,RUN.rpm-2000,'pulse mode shows the drop phase');assert.equal(sample('pulse',.31).c.rpm,RUN.rpm+2000,'then the rise');
  const sy=sample('system',.6);assert.deepEqual(sy.share,[1,0],'one battery carries the load');assert.deepEqual(sample('system',.1).share,[.5,.5]);
  const mg=sample('maglev',.45);assert.ok(Math.abs(mg.x)>0&&Math.abs(mg.x)<GAP,'maglev mode shows the offset inside the gap');}
const run=circulation().stats,m=maglev();
console.log(`LVAD check passed: 5,400 rpm → ${run.Q.toFixed(1)} L/min at MAP ${run.MAP.toFixed(0)} mmHg, ${run.P.toFixed(1)} W, pulse pressure ${run.pp.toFixed(0)} vs ${circulation({pulse:false}).stats.pp.toFixed(0)} mmHg without the artificial pulse; 5 g jolt → ${m.peak.toFixed(2)} mm of a 0.5 mm gap, settles in ${m.settle.toFixed(0)} ms; pump on the apex, graft to the aorta, driveline through the skin.`);
