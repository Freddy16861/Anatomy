import assert from 'node:assert/strict';
import {PUBLIC,TAU,DEG,MU0,BOUNDARY,VESSEL,NPC,PC,CRYO,RING,FLOOR_Y,DIV,EXPLODE,CONFIGS,MODES,SYSTEMS,EXPLODE_ORDER,DEFAULT_PARAMS,MACHINES,TURNS,
  axis,boundary,surface,offset,toXYZ,npcCurve,npcInfo,pcCurve,pcInfo,cryoSection,insideCryo,ports,divertorUnits,iota,islandRho,islandLines,fieldLine,
  driftSpeed,driftLoss,fce,resonanceB,bUnit,axisLength,ampereTurns,turnsFor,axisField,iss04,ecrh,discharge,frad,pelletAtoms,sample,phaseOf} from '../src/data.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{for(const [k,v] of Object.entries(o||{})){if(typeof v==='number')assert.ok(Number.isFinite(v),`${path}${k} is finite`);else if(v&&typeof v==='object')finite(v,`${path}${k}.`);}};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const xyz=c=>c.map(p=>toXYZ(...p));
const checks=[];

// ---- the plasma: real boundary, volume, symmetry ----
let V=0;{const N=180,M=160;for(let i=0;i<N;i++){const phi=i/N*TAU/5;let s=0;for(let j=0;j<M;j++){const [R1,Z1]=boundary(j/M*TAU,phi),[R2,Z2]=boundary((j+1)/M*TAU,phi);s+=.5*((R1+R2)/2)**2*(Z2-Z1);}V+=s*TAU/5/N;}V=Math.abs(V)*5;}
near(V,PUBLIC.volume,2,'boundary volume close to the published 30 m³');const aEff=Math.sqrt(V/(2*Math.PI**2*BOUNDARY[0][2]));near(aEff,PUBLIC.a,.04,'effective minor radius');
for(let i=0;i<40;i++){const th=i*.37,phi=i*.11,[R,Z]=boundary(th,phi),[R2,Z2]=boundary(-th,-phi),[R3,Z3]=boundary(th,phi+TAU/5);near(R2,R,1e-9,'stellarator symmetry R');near(Z2,-Z,1e-9,'stellarator symmetry Z');near(R3,R,1e-9,'five-fold period');near(Z3,Z,1e-9,'five-fold period');}
const inPoly=(pt,poly)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>pt[1])!==(yj>pt[1])&&pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi)c=!c;}return c;};
for(let i=0;i<72;i++){const phi=i/72*TAU/5,poly=[...Array(120)].map((_,j)=>boundary(j/120*TAU,phi));assert.ok(inPoly(axis(phi),poly),`magnetic axis inside the boundary at φ = ${(phi/DEG).toFixed(1)}°`);
  for(const r of [.33,.66])assert.ok(inPoly(surface(r,.7,phi),poly),'inner surfaces inside the boundary');}
{const bean=[...Array(120)].map((_,j)=>boundary(j/120*TAU,0)),tri=[...Array(120)].map((_,j)=>boundary(j/120*TAU,36*DEG)),h=p=>Math.max(...p.map(q=>q[1]))-Math.min(...p.map(q=>q[1])),w=p=>Math.max(...p.map(q=>q[0]))-Math.min(...p.map(q=>q[0]));
  assert.ok(h(bean)/w(bean)>2&&h(tri)/w(tri)<1,'bean section tall and narrow, triangle section wide');checks.push(`plasma: VMEC boundary volume ${V.toFixed(1)} m³ (IPP 30), a_eff ${aEff.toFixed(3)} m (0.53); symmetric, 5-periodic; axis and inner surfaces inside; bean ${h(bean).toFixed(2)}×${w(bean).toFixed(2)} m, triangle ${h(tri).toFixed(2)}×${w(tri).toFixed(2)} m`);}

// ---- coils: counts, symmetry, clearances, size ----
const npcs=[...Array(PUBLIC.npc)].map((_,k)=>xyz(npcCurve(k,96))),pcs=[...Array(PUBLIC.pc)].map((_,k)=>xyz(pcCurve(k,72)));
const types={};for(let k=0;k<PUBLIC.npc;k++){const t=npcInfo(k).type;types[t]=(types[t]||0)+1;}assert.deepEqual(Object.values(types),[10,10,10,10,10],'5 non-planar types × 10');
const pTypes={};for(let k=0;k<PUBLIC.pc;k++){const t=pcInfo(k).type;pTypes[t]=(pTypes[t]||0)+1;}assert.deepEqual(pTypes,{A:10,B:10},'2 planar types × 10');
// mirror twin: coil j and 9 − j of a module are stellarator images (φ → 72° − φ, Z → −Z)
for(let j=0;j<5;j++){const a=npcCurve(j,96),b=npcCurve(9-j,96);for(let i=0;i<96;i+=8){const p=a[i],q=b[(96-i)%96];near(q[0],p[0],1e-6,'twin R');near(q[1],72*DEG-p[1],1e-6,'twin φ');near(q[2],-p[2],1e-6,'twin Z');}}
let adj=Infinity;for(let k=0;k<PUBLIC.npc;k++)for(const a of npcs[k])for(const b of npcs[(k+1)%PUBLIC.npc])adj=Math.min(adj,dist(a,b));
assert.ok(adj>NPC.w+.1,`neighbouring casings keep a gap: centrelines ${adj.toFixed(3)} m apart`);
let pn=Infinity;for(const c of pcs)for(const n of npcs)for(let i=0;i<c.length;i+=2)for(let j=0;j<n.length;j+=2)pn=Math.min(pn,dist(c[i],n[j]));
assert.ok(pn>(NPC.h+PC.h)/2,`planar coils clear the non-planar casings: ${pn.toFixed(3)} m`);
let vc=Infinity;for(let i=0;i<48;i++)for(let j=0;j<90;j++){const th=i/48*TAU,phi=j/90*TAU/5,[R,Z]=offset(th,phi,VESSEL.d),v=toXYZ(R,phi,Z);for(let k=0;k<12;k++)for(const p of npcs[(k+49)%50])vc=Math.min(vc,dist(v,p));}
assert.ok(vc>NPC.h/2+VESSEL.wall+.05,`vessel clears the coil casings: ${vc.toFixed(3)} m to centrelines`);
for(const [list,half] of [[[0,3,7].flatMap(k=>npcCurve(k)),NPC.h/2],[[0,1].flatMap(k=>pcCurve(k)),PC.h/2]])for(const c of list)assert.ok(insideCryo(c[0],c[2],c[1],half+CRYO.wall+CRYO.shield+.02),`coil inside the thermal shield at R ${c[0].toFixed(2)}, Z ${c[2].toFixed(2)}`);
const zs=npcs.flat().map(p=>p[1]),H=Math.max(...zs)-Math.min(...zs)+NPC.h;near(H,PUBLIC.coilH,.25,'non-planar coil height');
let ringGap=Infinity;for(const n of npcs)for(const p of n)ringGap=Math.min(ringGap,Math.hypot(p[0],p[2])-NPC.h/2-(RING.R+RING.w));assert.ok(ringGap>.05,'support ring inside the coils');
assert.ok(RING.R-RING.w>CRYO.rc-CRYO.rcMod-CRYO.w+CRYO.wall+CRYO.shield,'support ring inside the cryostat inner wall');
const Dmax=2*Math.max(...[...Array(72)].map((_,i)=>cryoSection(0,i/72*TAU)[0]));near(Dmax,PUBLIC.diameter,.1,'outer vessel diameter 16 m');near(2*CRYO.h,PUBLIC.height,.15,'outer vessel height');
checks.push(`coils: 50 = 5 types × 10 (mirror twins exact), 20 = A/B × 10; casings ≥ ${(adj-NPC.w).toFixed(2)} m apart, planar ${(pn-(NPC.h+PC.h)/2).toFixed(2)} m clear, vessel ${(vc-NPC.h/2).toFixed(2)} m clear; coil height ${H.toFixed(2)} m (3.5); cryostat ${Dmax.toFixed(2)} × ${(2*CRYO.h).toFixed(2)} m`);

// ---- magnetic field: Biot–Savart vs Ampère, published 2.5 T, mirror ----
{const L=axisLength(),n=360;let line=0;for(let i=0;i<n;i++){const phi=(i+.5)/n*TAU,[R,Z]=axis(phi),[R1,Z1]=axis(phi-TAU/n/2),[R2,Z2]=axis(phi+TAU/n/2),a=toXYZ(R1,phi-TAU/n/2,Z1),b=toXYZ(R2,phi+TAU/n/2,Z2),B=bUnit(toXYZ(R,phi,Z));line+=B[0]*(b[0]-a[0])+B[1]*(b[1]-a[1])+B[2]*(b[2]-a[2]);}
  near(Math.abs(line)/(MU0*PUBLIC.npc),1,.01,'Ampère: ∮B·dl = 50 μ0 (per A·turn)');
  const af=axisField();near(af.mean,PUBLIC.B,.03,'line-average |B| at 12.8 kA');assert.ok(af.bean>af.triangle,'field strongest in the bean section');assert.ok(af.mirror>.03&&af.mirror<.12,`mirror ratio ${af.mirror}`);
  const half=axisField(PUBLIC.coilKA/2);near(half.mean,af.mean/2,1e-9,'B linear in current');near(turnsFor(),ampereTurns()/12800,1e-9,'turns');assert.ok(Math.abs(TURNS-turnsFor())/turnsFor()<.06,'turns within 6% of Ampère');
  near(resonanceB(),2.5,.005,'140 GHz second harmonic at 2.50 T');near(2*fce(2.5),140,.1,'2 f_ce(2.5 T)');
  checks.push(`field: ∮B·dl/(50 μ0 NI) = ${(Math.abs(line)/(MU0*PUBLIC.npc)).toFixed(4)}; axis length ${L.toFixed(2)} m → ${(ampereTurns()/1e6).toFixed(3)} MA per coil; |B| line-average ${af.mean.toFixed(3)} T at ${TURNS} turns × 12.8 kA; bean ${af.bean.toFixed(2)} T > triangle ${af.triangle.toFixed(2)} T, mirror ${(af.mirror*100).toFixed(1)}%; ECR 2.50 T`);}

// ---- transform, islands, drift ----
for(const [k,c] of Object.entries(CONFIGS)){const r=islandRho(c);assert.ok(r>1&&r<1.2,`${k}: islands just outside the last closed surface (ρ ${r.toFixed(3)})`);near(iota(r,c),5/c.m,1e-9,`${k}: resonance ι = 5/m`);assert.ok(iota(1,c)<5/c.m===c.iotaE<5/c.m);}
assert.equal(islandLines(CONFIGS.standard).length,5,'5/5: five separate O-lines');assert.equal(islandLines(CONFIGS.high).length,1,'5/4: one O-line visiting four islands');assert.equal(islandLines(CONFIGS.low).length,1,'5/6: one O-line visiting six islands');
{const l=fieldLine(1,0,1),[R0,Z0]=boundary(0,0);near(l[0][0],R0,1e-9,'field line starts on the boundary');}
near(driftSpeed(1000),145.5,.5,'1 keV drift speed');assert.ok(driftLoss(1000)<.01&&driftLoss(1000)>.001,'ms-scale loss in a plain torus');
checks.push(`islands at ρ ${Object.values(CONFIGS).map(c=>islandRho(c).toFixed(3)).join(' / ')} for 5/5, 5/4, 5/6; plain-torus drift ${driftSpeed(1000).toFixed(0)} m/s → wall in ${(driftLoss(1000)*1e3).toFixed(2)} ms`);

// ---- discharge model ----
const D=discharge(DEFAULT_PARAMS);finite(D);
near(iss04({P:5,n19:8}),PUBLIC.record2018.tauE,.05,'ISS04 at 5 MW, 8e19 near the 2018 τE');assert.ok(D.triple>PUBLIC.record2018.tripleK/2&&D.triple<PUBLIC.record2018.tripleK*2,'triple product same order as the 2018 record');
assert.ok(discharge({...DEFAULT_PARAMS,P:8}).TMK>D.TMK,'more power, hotter');assert.ok(discharge({...DEFAULT_PARAMS,n19:4}).TMK>D.TMK,'lower density, hotter');
assert.equal(ecrh({n19:12.5,mode:'X2'}).reflected,true,'X2 cut-off at 1.2e20');assert.equal(ecrh({n19:12.5,mode:'O2'}).reflected,false,'O2 reaches 2.4e20');assert.equal(ecrh({n19:25,mode:'O2'}).reflected,true);
assert.equal(ecrh({B:2.1}).absorbed,0,'resonance outside the plasma at 2.1 T');assert.ok(ecrh({B:2.55}).absorbed<ecrh({B:2.5}).absorbed,'off-axis absorbs less');
assert.ok(discharge({...DEFAULT_PARAMS,n19:11}).q<discharge({...DEFAULT_PARAMS,n19:4}).q,'denser, cooler divertor');assert.ok(discharge({...DEFAULT_PARAMS,P:12,n19:3}).q>PUBLIC.qMax,'low density, full power overloads the target');
near(D.mass,4,.2,'plasma mass ~ mg');assert.ok(D.beta>0&&D.beta<.05,'beta in range');assert.ok(pelletAtoms()>1e19&&pelletAtoms()<3e19,'mm pellet ~ 10^19 atoms');
for(let n=1;n<15;n+=.5){const f=frad(n,5);assert.ok(f>=0&&f<=1);}
checks.push(`discharge: 5 MW, 8e19 → τE ${D.tau.toFixed(3)} s, T0 ${D.TMK.toFixed(0)} MK, nTτ ${D.triple.toExponential(1)} (2018: 6e26), ${D.mass.toFixed(1)} mg, β ${(D.beta*100).toFixed(2)}%; X2/O2 cut-offs, resonance and detachment behave`);

// ---- ports, divertor ----
const P=ports();assert.equal(P.length,PUBLIC.ports,'254 ports');
for(let m=0;m<5;m++){const L=P.filter(p=>p.mod===m).map(p=>{const [R,Z]=cryoSection(p.psi,p.phi);return {p,x:toXYZ(R,p.phi,Z)};});for(let i=0;i<L.length;i++)for(let j=0;j<i;j++){const w=o=>o.r*(o.kind==='oval'?1.6:1);assert.ok(dist(L[i].x,L[j].x)>w(L[i].p)+w(L[j].p)+.02,`module ${m}: ports do not overlap`);}}
const U=divertorUnits();assert.equal(U.length,PUBLIC.divertors);assert.equal(U.reduce((s,u)=>s+u.els.length,0),890,'≈ 890 target elements');
for(const u of U){for(let i=1;i<u.els.length;i++){const a=u.els[i-1],b=u.els[i],[R]=offset(a.theta,a.phi,VESSEL.d);assert.ok(Math.abs(b.phi-a.phi)*R>.02,'elements spaced');}
  const mid=u.els[44],[,Z]=boundary(mid.theta,mid.phi);assert.ok(u.up*Z>0,'upper units on top, lower units at the bottom');}
checks.push(`${P.length} ports without overlap; ${U.length} divertor units, ${U.reduce((s,u)=>s+u.els.length,0)} target elements, upper/lower by symmetry`);

// ---- modes and pose ----
assert.equal(Object.keys(MODES).length,7);assert.equal(EXPLODE_ORDER.length,Object.keys(SYSTEMS).length);
for(const [m,M] of Object.entries(MODES))for(let i=0;i<=40;i++){const p=i/40,s=sample(m,p,DEFAULT_PARAMS);finite(s);assert.equal(s.phase,phaseOf(m,p));}
assert.ok(-PUBLIC.a*1.7+EXPLODE.layer.plasma>FLOOR_Y,'exploded plasma stays above the floor');
assert.equal(sample('exterior',1).cut.cryo,360,'exterior ends with the outer vessel fully open');assert.equal(sample('explode',1).layers,1);
checks.push('7 modes × 41 samples finite with consistent phases; exploded layers stay above the floor');
console.log(JSON.stringify({passed:true,checks},null,2));
