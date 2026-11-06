import assert from 'node:assert/strict';
import {PUBLIC,DEVICES,STACK,FLEX,LH,GAP,NECK,DELTA_C,DEG,flexState,halfCurve,makeFlex,solveDelta,uRadius,uClosed,utgStrain,PIVOT,armSlide,GEAR,gearAngles,halfTurn,wingPose,PLATE,BODY,SPINE,CAM,camLift,hingeTorque,holds,freeStopRange,edgeForce,gravityTorque,HALF,G,
  TORQUE_PRESETS,BEND_PRESETS,lifeYears,testRate,testCycleS,lifeCount,SYSTEMS,PHONE_KEYS,HINGE_KEYS,EXPLODE,MODES,MODE_KEYS,sample,foldAlpha} from '../src/data.js';
import {bendModel,torqueModel} from '../src/labs.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{if(typeof o==='number')assert.ok(!Number.isNaN(o)&&(Number.isFinite(o)||/R(min|rev)$/.test(path)),`non-finite ${path}`);else if(o&&typeof o==='object')for(const [k,v] of Object.entries(o))finite(v,path+'.'+k);};
const checks=[];

// ---- published geometry: the closed gap and thickness follow from 8.9 and 4.2 mm ----
{near(PUBLIC.Tclosed-2*PUBLIC.Topen,GAP,1e-12,'8.9 − 2 × 4.2 = 0.5 mm gap');const c=flexState(0);near(c.gap,GAP,1e-6,'closed screen gap');
  near(2*(c.end.x+PUBLIC.Topen-STACK.tD/2),PUBLIC.Tclosed,1e-6,'closed thickness at the halves = 8.9 mm');near(c.end.a,Math.PI/2,1e-6,'closed halves parallel');
  near(2*(LH+BODY.half),PUBLIC.Wopen,1e-9,'unfolded width 143.2 mm');const fw=c.end.y+BODY.half-(-2.5);near(fw,PUBLIC.Wclosed,.2,'folded width ≈ 72.8 mm');
  for(let i=1;i<DEVICES.length;i++)assert.ok(DEVICES[i].folded<DEVICES[i-1].folded,'each Fold is thinner when closed');near((1-8.9/17.1)*100,48,.5,'48 % thinner');
  checks.push(`0.5 mm gap = 8.9 − 2 × 4.2; closed halves give 8.9 mm, folded width ${fw.toFixed(2)} mm; seven generations get thinner`);}

// ---- the display keeps its length at every angle; the curve never crosses the middle ----
{let worst=0;for(let a=0;a<=180;a+=3){const st=flexState(a);let L=0;for(let i=1;i<st.pts.length;i++)L+=Math.hypot(st.pts[i].x-st.pts[i-1].x,st.pts[i].y-st.pts[i-1].y);worst=Math.max(worst,Math.abs(L-LH));
    for(const p of st.pts.slice(1))assert.ok(p.x>-1e-9,`right half stays right of the middle at ${a}°`);assert.ok(st.gap>=GAP-1e-6,`gap never below 0.5 mm at ${a}°`);finite(st,'flex');}
  assert.ok(worst<2e-4,`arc length conserved (${worst})`);const f=flexState(180);near(f.end.x,LH,1e-9,'flat: straight');near(f.end.y,0,1e-12,'flat: level');
  let lastR=Infinity;for(let a=180;a>=0;a-=5){const R=flexState(a).Rmin;assert.ok(R<=lastR+1e-9,'bends tighter as it closes');lastR=R;}
  const c=flexState(0);assert.ok(c.Rmin>1.5&&c.Rmin<2.5,`closed bottom radius ${c.Rmin}`);assert.ok(c.strain<STACK.utgAllow,'UTG strain under the allowable');near(utgStrain(1,.03),.015,1e-12,'30 µm at R = 1 mm = 1.5 %');
  assert.ok(utgStrain(c.Rmin,STACK.utg6)<c.strain,'thinner UTG strains less at the same radius');
  checks.push(`20.4 mm flex length conserved (max error ${(worst*1000).toFixed(2)} µm); closed bottom R = ${c.Rmin.toFixed(2)} mm, UTG ${(c.strain*100).toFixed(2)} % < 1.5 %`);}

// ---- waterdrop vs U ----
{const c=flexState(0),u=flexState(0,{shape:'u'});near(u.Rmin,c.Rmin,1e-6,'U uses the same minimum radius');near(uClosed(),2*(u.end.x+PUBLIC.Topen-STACK.tD/2),1e-6,'U closed thickness');
  assert.ok(uClosed()-PUBLIC.Tclosed>2,'U is > 2 mm thicker');assert.ok(c.width<2*(u.end.x)+1e-9||c.width>0,'drop width finite');
  const w=wingPose(0);assert.ok(w.a/DEG>100&&w.a/DEG<106,`wing plates turn ≈ 102° (patent): ${w.a/DEG}`);near(wingPose(180).a,0,1e-12,'flat wings');
  near(solveDelta(),DELTA_C,1e-12,'reverse bend solved for the gap');
  checks.push(`U hinge at the same radius closes at ${uClosed().toFixed(1)} mm; wing plates reach ${(w.a/DEG).toFixed(1)}°`);}

// ---- clearances when closed: the drop + wing plates sit inside the arms, the arms inside the body lips and spine ----
{const c=flexState(0),back=c.pts.map(p=>p.x+Math.sin(p.a)*(STACK.tD/2+PLATE.t));const dropOut=Math.max(...back);
  const armIn=PIVOT.x+1.2,lipIn=c.end.x+(PUBLIC.Topen-STACK.tD/2)-BODY.skin;assert.ok(dropOut<armIn,`drop back (${dropOut.toFixed(2)}) inside the arms (${armIn.toFixed(2)})`);
  assert.ok(PIVOT.x+1.6<lipIn,`arms inside the lips (${lipIn.toFixed(2)})`);assert.ok(lipIn+BODY.skin<=SPINE.w/2+1e-9,'lips within the 8.9 mm spine width');
  checks.push(`closed: drop + plates reach x = ${dropOut.toFixed(2)} mm < arms ${armIn.toFixed(2)} < lips ${lipIn.toFixed(2)} ≤ 4.45 mm`);}

// ---- swing arms: the pivot keeps the slide block on the arm; four equal gears mirror the halves ----
{let dv=0,u0=Infinity,u1=-Infinity;for(let a=0;a<=180;a+=1){const s=armSlide(a);dv=Math.max(dv,Math.abs(s.v-PIVOT.k));u0=Math.min(u0,s.u);u1=Math.max(u1,s.u);near(s.a,halfTurn(a),1e-6,'arm turns with the half');}
  assert.ok(dv<.05,`slide block stays on the arm (${(dv*1000).toFixed(1)} µm)`);assert.ok(u1-u0>.3&&u1-u0<1.5,`slide travel ${u1-u0}`);
  assert.ok(PIVOT.y<-STACK.tD/2&&PIVOT.y>-2.5,'pivot under the display, inside the spine');
  for(let i=1;i<4;i++)near(GEAR.x[i]-GEAR.x[i-1],2*GEAR.r,1e-12,'gears mesh (centres 2r apart)');near(GEAR.x[0],-PIVOT.x,1e-12,'arm gear on the pivot');
  for(const th of [0,.3,.9,Math.PI/2]){const g=gearAngles(th);for(let i=1;i<4;i++)near(g[i],-g[i-1],1e-12,'meshing gears turn opposite');near(g[3],-g[0],1e-12,'arms mirror');}
  checks.push(`pivot (±${PIVOT.x.toFixed(2)}, ${PIVOT.y.toFixed(2)}) mm keeps the slider within ${(dv*1000).toFixed(0)} µm; slide ${(u1-u0).toFixed(2)} mm; 4 gears r = ${GEAR.r.toFixed(2)} mm mirror the halves`);}

// ---- cam, friction and gravity: free stop, snaps at both ends ----
{const r=freeStopRange();assert.ok(r[0]<=PUBLIC.flexMode[0]&&r[1]>=PUBLIC.flexMode[1],`free stop ${r} covers Flex Mode 75–115°`);assert.ok(r[0]>5&&r[1]<175,'snaps near closed and flat');
  assert.ok(!holds(10).hold&&holds(10).net<0,'10°: pulled closed');assert.ok(!holds(170).hold&&holds(170).net>0,'170°: pulled flat');assert.ok(holds(90).hold,'90° holds');
  near(camLift(0),0,1e-12,'groove at flat');near(camLift(Math.PI/2),0,1e-12,'groove at closed');near(camLift(Math.PI/4),CAM.rise,1e-12,'plateau');
  near(gravityTorque(0),HALF.m*G*HALF.d,1e-12,'gravity max lying flat');near(gravityTorque(90),0,1e-12,'no gravity torque upright');
  const e=edgeForce(90).open;assert.ok(e>.3&&e<2,`opening force ${e} N`);
  const weak=torqueModel(TORQUE_PRESETS.weak),stiff=torqueModel(TORQUE_PRESETS.stiff);assert.ok(!weak.range||weak.range[1]-weak.range[0]<r[1]-r[0],'weak spring holds a smaller range');assert.ok(stiff.edge90>e,'stiff spring is harder to open');
  checks.push(`free stop ${r[0]}–${r[1]}° (⊇ Flex Mode 75–115°), snaps at both ends, ${e.toFixed(2)} N to open at 90°`);}

// ---- 500,000 folds ----
{near(testRate(),500000/13,1e-9,'folds per day');near(testCycleS(),86400*13/500000,1e-9,'seconds per fold');near(lifeYears(100),13.7,.05,'100 a day ≈ 13.7 years');near(lifeYears(100,PUBLIC.fold6Folds),5.48,.01,'Fold6 200k');
  let last=-1;for(let i=0;i<=1000;i++){const c=lifeCount(i/1000);assert.ok(c>=last,'counter only goes up');last=c;}assert.equal(lifeCount(1),PUBLIC.folds,'reaches 500,000');
  checks.push(`${Math.round(testRate())} folds/day, ${testCycleS().toFixed(2)} s each; 100 a day lasts ${lifeYears(100).toFixed(1)} years`);}

// ---- labs ----
{const f=bendModel(BEND_PRESETS.fold7),u=bendModel(BEND_PRESETS.u),t=bendModel(BEND_PRESETS.tight),n=bendModel(BEND_PRESETS.nodrop),h=bendModel(BEND_PRESETS.half);
  near(f.thick,PUBLIC.Tclosed,.02,'lab default = 8.9 mm');assert.ok(f.ok&&!f.collide,'default is safe');assert.ok(u.thick>f.thick+2,'U lab thicker');assert.ok(!t.ok,'tight bend breaks the glass');assert.ok(n.gap>1.2,'no reverse bend leaves a gap');assert.ok(h.strain<f.strain,'half open strains less');
  assert.ok(bendModel({...BEND_PRESETS.fold7,delta:30}).collide,'too much reverse bend collides');assert.ok(bendModel(BEND_PRESETS.thin).strain<t.strain,'thinner UTG survives the tight bend better');
  near(makeFlex().L,LH,1e-12,'lab keeps the flex length');checks.push('bend lab: Fold7 = 8.9 mm, U thicker, too tight breaks, no reverse bend gaps, too much collides');}

// ---- parts and modes ----
{assert.deepEqual(Object.keys(SYSTEMS).sort(),[...PHONE_KEYS,...HINGE_KEYS].sort(),'12 systems');for(const k of Object.keys(SYSTEMS))assert.ok(EXPLODE[k],`explode offset for ${k}`);
  const ys=['spine','sync','arms','wings','center'].map(k=>EXPLODE[k][1]);for(let i=1;i<ys.length;i++)assert.ok(ys[i]>ys[i-1],'hinge parts fan out downward in order');
  for(const m of MODE_KEYS){const M=MODES[m];assert.equal(M.phases.length,M.cuts.length+1,`${m} phases`);
    for(let i=0;i<=1000;i++){const p=i/1000,a=sample(m,p),b=sample(m,p);finite(a,m);assert.deepEqual(a,b,'deterministic');assert.ok(a.phase>=0&&a.phase<M.phases.length);if(a.alpha!=null)assert.ok(a.alpha>=-1e-9&&a.alpha<=180+1e-9,'angle in range');}}
  near(sample('fold',.38).alpha,90,1e-9,'fold demo stops at 90°');assert.ok(sample('fold',.38).hold,'and it holds there');near(foldAlpha(.72),180,1e-9,'opens flat');near(sample('fold',1).alpha,0,1e-9,'closes again');
  assert.equal(sample('teardown',1).explode,1);near(sample('drop',.5).alpha,0,1e-9,'section shown closed');
  checks.push('12 parts; 7 modes × 1001 samples finite, deterministic, angles in range; demo holds at 90°');}
console.log(JSON.stringify({passed:true,checks},null,1));
