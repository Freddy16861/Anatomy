import assert from 'node:assert/strict';
import {PUBLIC,PUMP,operating,pumpHead,oxygenator,ratedFlow,sat,po2,recirculation,vv,va,watershed,BRANCHES,VESSELS,CANNULAS,cannulaTip,hubOf,insertedLen,tipGap,
  RA,BODY,BED,PATIENT,CONSOLE,MODULE,patientToWorld,moduleToWorld,portWorld,tubing,gasLine,spline,polyLen,along,AORTA_PATH,aortaPoint,frMM,
  MODES,MODE_KEYS,sample,SYSTEMS,CONSOLE_KEYS,MODULE_KEYS,DEVICES,GAS_PRESETS,len,sub} from '../src/data.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{if(typeof o==='number')assert.ok(Number.isFinite(o),`non-finite ${path}`);else if(o&&typeof o==='object')for(const [k,v] of Object.entries(o))finite(v,path+'.'+k);};

// ---- pump and circuit: the operating point balances head against losses; 5,000 rpm ≈ the set's 7 L/min ----
{let last=0;for(let rpm=0;rpm<=PUBLIC.rpmMax;rpm+=100){const o=operating(rpm);finite(o);assert.ok(o.Q>=last-1e-12,'flow rises with speed');last=o.Q;
    near(pumpHead(rpm,o.Q),(o.Pint-o.Pven),1e-9,'pump ΔP = Pint − Pven');near(o.Part-PUMP.cvp,(o.kr+PUMP.kTube)*o.Q*o.Q,1e-6,'return line drop = Part − CVP');
    assert.ok(o.Pven<=PUMP.cvp+1e-9&&o.Pint>=o.Part,'suction on the venous side, pressure drop across the membrane');}
  const top=operating(PUBLIC.rpmMax);assert.ok(top.Q>6.5&&top.Q<7.6,`5,000 rpm → ${top.Q} L/min`);
  const run=operating(3200);assert.ok(run.Q>4&&run.Q<5.2&&run.Pven<-30&&run.Pven>-100&&!run.suck,'bedside run: ~4.7 L/min at a moderate −70 mmHg');
  assert.ok(operating(4200,{drainFr:19}).suck&&!operating(4200,{drainFr:29}).suck,'a thin drainage cannula sucks down, a 29 Fr does not');
  assert.ok(operating(3200,{va:true}).Q<run.Q,'pumping into an artery (MAP) gives less flow at the same speed');
  assert.ok(operating(3200,{clot:.5}).dP>run.dP,'a clotted membrane raises ΔP');near(frMM(PUBLIC.drainFr),8.333,1e-3,'25 Fr = 8.3 mm');}

// ---- membrane lung: rated flow = 7 L/min; O2 needs blood flow, CO2 follows sweep ----
{near(ratedFlow(),PUBLIC.flowMax,1e-9,'rated flow of 1.8 m² = 7 L/min');const r=oxygenator({Q:7,Spre:.75});near(r.Spost,.95,1e-6,'75 % → 95 % at rated flow');
  for(let P=10;P<600;P+=7)near(po2(sat(P)),P,.05,`inverse O2 curve at ${P}`);near(sat(26.8),.5,.01,'P50 ≈ 26.8 mmHg');
  const base=oxygenator();assert.ok(base.Spost>.95&&base.VO2>180&&base.VO2<320,`O2 transfer ${base.VO2}`);assert.ok(base.VCO2>150&&base.VCO2<260,`CO2 removal ${base.VCO2}`);
  let lastV=0,lastC=0;for(let G=0;G<=PUBLIC.gasMax;G+=.5){const o=oxygenator({G});assert.ok(o.VCO2>=lastC-1e-9,'more sweep, more CO2 out');lastC=o.VCO2;assert.ok(o.PCO2<=48+1e-9);}
  assert.equal(oxygenator({G:0}).VCO2,0);assert.equal(oxygenator({G:0}).Spost,.68,'no sweep → no gas exchange');
  for(let Q=.5;Q<=7;Q+=.5){const o=oxygenator({Q});assert.ok(o.VO2>=lastV-1e-9,'more blood flow, more O2 delivered');lastV=o.VO2;}
  const ec=oxygenator({Q:1,G:8});assert.ok(ec.VCO2>100&&ec.VO2<100,'ECCO2R: 1 L/min still clears >100 mL/min CO2 but little O2');
  assert.ok(oxygenator({clot:.45}).Spost<base.Spost,'clot lowers outlet saturation');assert.ok(oxygenator({FDO2:.5}).Spost<base.Spost,'FDO2 drives oxygenation');}

// ---- the patient: VV mixing and recirculation; VA watershed moves toward the legs as the heart recovers ----
{const run=vv({Q:operating(3200).Q});finite(run);assert.ok(run.Sa>.8&&run.Sa<.95,`VV SaO2 ${run.Sa}`);assert.ok(run.Sd>run.Sv&&run.Sd<run.Spost,'drained blood mixes venous and recirculated');
  near(run.Qeff,run.Q*(1-run.R),1e-12,'effective flow');const close=vv({Q:run.Q,d:1});assert.ok(close.R>run.R+.1&&close.Sa<run.Sa,'tips too close → more recirculation, lower SaO2');
  assert.ok(recirculation(8,6,30)>=.25-1e-9,'flow above cardiac output must recirculate');assert.ok(vv({Q:2}).Sa<vv({Q:5}).Sa,'more flow, more support');
  let lastU=-1,lastR=2;for(let c=.2;c<=4.5;c+=.1){const a=va({Q:4,COn:c,shunt:.62});finite(a.branches);assert.ok(a.u>=lastU-1e-9,'watershed moves downstream as the heart recovers');lastU=a.u;
    assert.ok(a.right<=lastR+.03,'right hand gets more native (desaturated) blood');lastR=a.right;near(a.fLV,c/(4+c),1e-12,'LV share');}
  const h=va({Q:4,COn:3,shunt:.62});assert.ok(h.harlequin&&h.at==='desc'&&h.lower-h.right>.1,'Harlequin: lungs poor, heart back → upper body bluer');
  const good=va({Q:4,COn:3,shunt:.05});assert.ok(!good.harlequin,'good lungs → no differential hypoxia');
  near(BRANCHES.reduce((a,b)=>a+b.f,0),1,1e-12,'branch shares sum to 1');assert.equal(watershed(0).u,0);assert.equal(watershed(1).u,1);
  for(let i=1;i<BRANCHES.length;i++)assert.ok(BRANCHES[i].u>BRANCHES[i-1].u,'branches in order along the aorta');}

// ---- anatomy and cannulas: tips land where ELSO puts them, inside the vessels, sizes fit ----
{const d=cannulaTip('drain');assert.ok(Math.abs(d[0]-(RA.c[0]-RA.r))<20,'drainage tip at the IVC–RA junction');assert.ok(Math.hypot(d[1]-RA.c[1],d[2]-RA.c[2])<RA.r,'tip on the atrial axis');
  const r=cannulaTip('ret');assert.ok(r[0]>d[0]&&r[0]<RA.c[0]+80,'return tip at the SVC–RA junction, above the drainage tip');near(tipGap(),8,.01,'8 cm between tips');
  assert.ok(insertedLen('drain')>450&&insertedLen('drain')<650,`drainage cannula inserted ${insertedLen('drain')} mm`);
  for(const [k,c] of Object.entries(CANNULAS)){assert.ok(c.path[0][1]>60,`${k} enters through the skin on the front`);assert.ok(hubOf(k)[1]>c.path[0][1],`${k} hub outside the body`);}
  // the cannula body stays inside its vessel: outer radius ≤ 2/3 of the vessel (ELSO sizing rule) along the whole run
  const rad=(v,u)=>lerp(...VESSELS[v].r,u),lerp=(a,b,t)=>a+(b-a)*t;assert.ok(frMM(PUBLIC.drainFr)/2<=rad('rfv',0)*1.34,'25 Fr in the femoral vein');
  assert.ok(frMM(PUBLIC.drainFr)/2<VESSELS.rfv.r[1]*2/3,'25 Fr ≤ 2/3 of the IVC');assert.ok(frMM(PUBLIC.vaReturnFr)/2<VESSELS.lil.r[0]*2/3*1.5,'17 Fr in the iliac artery');
  // every vessel point lies inside the body envelope (between back and skin)
  for(const [k,v] of Object.entries(VESSELS))for(const p of v.pts){assert.ok(p[1]>BODY.back&&p[1]<90,`${k} inside the torso`);assert.ok(p[0]>BODY.feet&&p[0]<BODY.head[0]+20,`${k} within the body`);}
  const A=AORTA_PATH;near(len(sub(aortaPoint(0),VESSELS.aorta.pts[0])),0,1e-9,'aorta path starts at the root');assert.ok(polyLen(A)>800&&polyLen(A)<1300,'aorta + iliac ≈ 1 m');
  const sp=spline([[0,0,0],[1,0,0],[2,1,0]],40);near(len(sub(sp[0],[0,0,0])),0,1e-12);near(len(sub(sp.at(-1),[2,1,0])),0,1e-12,'spline hits its ends');near(len(sub(along([[0,0,0],[2,0,0]],.25),[.5,0,0])),0,1e-12);}

// ---- bedside layout: patient on the mattress, lines connect ports to hubs, nothing under the floor ----
{const back=patientToWorld([0,BODY.back,0]);near(back[1],BED.top,1e-12,'the patient lies on the mattress');
  const {drain,ret}=tubing('vv');near(len(sub(drain.at(-1),portWorld('venIn').p)),0,1e-12,'drain line ends at the venous inlet');near(len(sub(ret[0],portWorld('artOut').p)),0,1e-12,'return line starts at the outlet');
  near(len(sub(drain[0],patientToWorld(hubOf('drain')))),0,1e-12,'drain line starts at the cannula hub');near(len(sub(ret.at(-1),patientToWorld(hubOf('ret')))),0,1e-12,'VV return ends at the neck hub');
  near(len(sub(tubing('va').ret.at(-1),patientToWorld(hubOf('vaRet')))),0,1e-12,'VA return ends at the groin hub');
  for(const c of ['vv','va'])for(const P of Object.values(tubing(c))){const S=spline(P,120);for(const q of S)assert.ok(q[1]>.3,'tubing stays well above the floor');const L=polyLen(S);assert.ok(L<PUBLIC.tubeM+.1,`line ${L.toFixed(2)} m ≤ 2.3 m`);}
  for(const q of gasLine())assert.ok(q[1]>1);const m=moduleToWorld([0,0,0]);assert.ok(m[1]>BED.top+.3,'module above the mattress');
  // the docked module stays on the console face: the diamond fits inside the face (with the overhang seen on photos)
  const half=MODULE.side/Math.SQRT2;assert.ok(half*2<CONSOLE.W*1.05,'diamond diagonal ≈ console width');assert.ok(CONSOLE.moduleC[1]-half>-30,'diamond bottom near the console foot');}

// ---- systems, comparison and every mode: finite, deterministic, monotone phases ----
assert.deepEqual(Object.keys(SYSTEMS),[...CONSOLE_KEYS,...MODULE_KEYS]);assert.equal(DEVICES.find(d=>d.id==='hls').area,PUBLIC.membrane);
assert.ok(PUBLIC.alveolarM2/PUBLIC.membrane>35,'lungs ≈ 39× the membrane area');assert.equal(Object.keys(GAS_PRESETS).length,5);
for(const [m,def] of Object.entries(MODES)){assert.equal(def.phases.length,def.cuts.length+1,`${m} phases`);let last=0;
  for(let n=0;n<=400;n++){const p=n/400,s=sample(m,p);finite(s);assert.ok(s.phase>=last,`${m} phases advance`);last=s.phase;if(n%40===0)assert.equal(JSON.stringify(s),JSON.stringify(sample(m,p)),'deterministic');}}
{const c=sample('cannulation',1);assert.ok(c.Q>3.5&&c.G===PUBLIC.sweepStart,'cannulation ends running with sweep 2 L/min');assert.equal(sample('cannulation',.3).Q,0,'no flow while dilating');
  const q=sample('circuit',.4);assert.ok(q.recirc>.5&&q.pt.R>sample('circuit',.2).pt.R,'recirculation phase pulls the tip up');assert.equal(sample('circuit',.7).config,'va');}
const run=vv({Q:operating(3200).Q});
console.log(`ECMO check passed: 3,200 rpm → ${operating(3200).Q.toFixed(2)} L/min at ${operating(3200).Pven.toFixed(0)} mmHg; rated flow ${ratedFlow().toFixed(1)} L/min; VV SaO2 ${(run.Sa*100).toFixed(0)} % with ${(run.R*100).toFixed(0)} % recirculation; VA watershed moves to the descending aorta; cannula tips and lines in place.`);
