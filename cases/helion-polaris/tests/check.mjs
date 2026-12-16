import assert from 'node:assert/strict';
import * as D from '../src/data.js';
const {PUBLIC,V_FRC,GEO,COILS,COUNT,CAP_COUNT,TIMES,MODES,SYSTEMS,MACHINE_KEYS,PLASMA_KEYS,SITE_KEYS,FLEET,V_BORE,tubeR,coilR,magPressure,fieldMJ,kinetic,mergedT,compress,reactivity,fusionYield,energyAt,
  compressionLab,energyBook,timingLab,plasmaAt,centralB,coilField,frcV,sample,chargedShare,REACTIONS,KEV_TO_MC,fluxSurface,coilX,endShift}=D;
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`),rel=(a,b,r,msg)=>assert.ok(Math.abs(a/b-1)<=r,`${msg}: ${a} vs ${b}`);
const finite=(o,path='',seen=new Set())=>{if(typeof o==='number')assert.ok(Number.isFinite(o),`non-finite ${path}`);else if(o&&typeof o==='object'&&!seen.has(o)){seen.add(o);for(const [k,v] of Object.entries(o))if(typeof v!=='function')finite(v,path+'.'+k,seen);}};

// ---- published figures ----
assert.equal(PUBLIC.length,19);assert.equal(PUBLIC.bankMJ,50);assert.equal(PUBLIC.peakT,15);assert.equal(PUBLIC.peakGW,500);assert.equal(PUBLIC.diagnostics,3800);
rel(V_FRC,1e6*1609.344/3600/1000,1e-3,'one million mph in km/s');assert.ok(CAP_COUNT<10000&&CAP_COUNT>9500,'just under 10,000 capacitors');
rel(PUBLIC.tiKeV*KEV_TO_MC,150,.02,'13 keV ≈ 150 M°C');

// ---- physics: magnetic pressure, kinetic energy, Bosch–Hale reactivities (m³/s, NRL / Bosch & Hale 1992 tables) ----
rel(magPressure(15),225/(2*4e-7*Math.PI),1e-6,'B²/2μ0');rel(magPressure(30)/magPressure(15),4,1e-9,'pressure ∝ B²');
rel(kinetic(V_FRC),.5*3.3436e-27*(V_FRC*1e3)**2/1.602177e-16,.002,'deuteron kinetic energy');assert.ok(mergedT()*.8*KEV_TO_MC>10&&mergedT()*.8*KEV_TO_MC<20,'merged ions within the quoted 10–20 M°C');
for(const [f,T,v] of [['dt',10,1.136e-22],['dt',20,4.330e-22],['d3he',10,2.126e-25],['ddn',10,6.023e-25]])rel(reactivity(f,T),v,.01,`<σv> ${f} ${T} keV`);
near(chargedShare('dt'),.2,.005,'D-T charged share');assert.ok(chargedShare('d3he')>.9&&chargedShare('dd')<.7);
for(const [k,R] of Object.entries(REACTIONS))for(const b of R.branches){const z=b.reduce((s,o)=>s+o[1],0),n=b.reduce((s,o)=>s+o[2],0);assert.equal(z,R.a[1]+R.b[1],`${k} charge conserved`);assert.equal(n,R.a[2]+R.b[2],`${k} neutrons conserved`);
  if(b.length===2){const [p,q]=b,mp=p[1]+p[2],mq=q[1]+q[2];rel(p[3]/q[3],mq/mp,.03,`${k} products share energy by momentum`);}}

// ---- compression: adiabatic scaling, pressure balance, bank limit ----
{const c=compress(15);near(c.T*.8,PUBLIC.tiKeV,.3,'reaches 13 keV at 15 T');rel(c.n*1.602177e-16*c.T,magPressure(15),.02,'n(Ti+Te) = B²/2μ0 on axis');near(c.beta,1-c.xs**2/2,.02,'<β> = 1 − x²/2');assert.ok(c.rs<tubeR(0)&&c.l<2*GEO.comp,'plasma fits the bore');
  assert.ok(fieldMJ(15)<PUBLIC.bankMJ,'15 T field fits the bank');assert.ok(compress(8).T<c.T);}

// ---- geometry: coils clear the tube, do not overlap, symmetric hourglass ----
assert.equal(COILS.length,COUNT.total);{const xs=[...COILS].sort((a,b)=>a.x-b.x);for(let i=1;i<xs.length;i++)assert.ok(xs[i].x-xs[i].w/2>=xs[i-1].x+xs[i-1].w/2-1e-9,`coil ${i} clear of its neighbour`);for(const c of COILS)assert.ok(c.r>tubeR(c.x)+GEO.wall,'coil outside the tube wall');
  near(xs.reduce((s,c)=>s+c.x,0),0,1e-9,'symmetric');assert.ok(tubeR(0)<tubeR(6),'narrow in the middle');}
rel(V_BORE,Math.PI*coilR(0)**2*2*GEO.comp,1e-6,'bore volume');
for(const c of COILS){const a=coilX(c,1);assert.ok(Math.abs(a)>=Math.abs(c.x)-1e-9,'explode moves outward');}assert.ok(endShift(1)>0);near(endShift(0),0,1e-12,'assembled');

// ---- pulse: order, continuity, speed, reversed field, energy bookkeeping ----
{let last=null,bMax=0,vMax=0;for(let t=0;t<=TIMES.end;t+=.5){const P=plasmaAt(t),e=energyAt(t,{fuel:'dt',eta:.95});finite(P,`plasma ${t}`);finite(e);bMax=Math.max(bMax,centralB(t));vMax=Math.max(vMax,frcV(t));
    near(e.bank+e.field+e.plasma+e.loss,PUBLIC.bankMJ+(e.gain??0),.6,`energy accounted for at ${t} µs`);if(last)assert.ok(Math.abs(P.x-last.x)<.35,`position continuous at ${t}`);assert.ok(P.rs<=tubeR(P.x)+1e-6,`plasma inside the tube at ${t} µs: ${P.rs}`);last=P;}
  near(bMax,15,1e-6,'15 T peak');rel(vMax,V_FRC,.01,'peak speed');assert.ok(COILS.some(c=>c.sec==='form'&&coilField(c,-1)<0),'formation coils start reversed');}
{const y=f=>fusionYield(TIMES.end,f).J;assert.ok(y('dt')>50*y('dd'),'D-T far above D-D at 13 keV');assert.ok(y('dt')<1e6,'model yield stays below a megajoule');}

// ---- labs ----
{const a=compressionLab({B:15,v:447,fuel:'dt',tau:100,equil:true}),b=compressionLab({B:15,v:447,fuel:'dt',tau:100,equil:false}),s=compressionLab({B:20,v:447,fuel:'dt',tau:100,equil:true});assert.ok(a.fusMJ<b.fusMJ,'equilibration costs yield');assert.ok(s.overBank&&!a.overBank,'20 T needs more than 50 MJ');
  const e=energyBook({eta:.95,fus:0,fuel:'d3he',hz:1});near(e.loss,2.5,1e-9,'5 % of 50 MJ');near(e.steamNeed,125,1e-9,'40 % steam plant');const q=energyBook({eta:.95,fus:e.need,fuel:'d3he',hz:1});near(q.net,0,1e-6,'break-even is break-even');
  assert.ok(energyBook({eta:.95,fus:0,fuel:'dt',hz:1}).need>3*e.need,'D-T needs far more fusion to balance');rel(energyBook({eta:.95,fus:58.2,fuel:'d3he',hz:1}).MW,50,.03,'plant preset ≈ 50 MW');
  near(timingLab({dtNs:1000,v:447}).shiftMm,223.5,.5,'1 µs → 22 cm');assert.ok(timingLab({dtNs:10,v:447}).ok&&!timingLab({dtNs:8000,v:447}).inside);}

// ---- modes, parts, flux surfaces ----
assert.equal(Object.keys(MODES).length,8);for(const [k,m] of Object.entries(MODES)){const seen=new Set();for(let i=0;i<=200;i++){const s=sample(k,i/200);finite(s,k);assert.ok(s.phase>=0&&s.phase<m.phases.length,`${k} phase`);seen.add(s.phase);}assert.equal(seen.size,m.phases.length,`${k}: every caption shown`);assert.deepEqual(JSON.stringify(sample(k,.37)),JSON.stringify(sample(k,.37)),`${k} deterministic`);}
assert.deepEqual([...MACHINE_KEYS,...PLASMA_KEYS,...SITE_KEYS].sort(),Object.keys(SYSTEMS).sort());for(const s of Object.values(SYSTEMS))for(const f of ['title','en','text','basis','tag'])assert.ok(s[f],`system ${f}`);
for(const [r,z] of fluxSurface(1,1,.5,40))assert.ok(r*r+z*z<=1+1e-6,'closed surfaces stay inside the separatrix');assert.equal(FLEET.find(f=>f.id==='polaris').L,19);
console.log(`helion-polaris check passed: ${COILS.length} coils, ${CAP_COUNT} capacitors, ${(compress(15).T*.8).toFixed(2)} keV at 15 T, ${(fusionYield(TIMES.end,'dt').J/1e3).toFixed(0)} kJ D-T in the reference pulse.`);
