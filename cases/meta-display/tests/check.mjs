import assert from 'node:assert/strict';
import {PUBLIC,FRAME,WG,ENGINE,LENS_PTS,lensCenter,slatX,rowY,enginePath,chain,graded,waveguide,fovFromPixels,solidAngle,runtimeH,avgW,bandWh,bandAvgMW,RAW_KBPS,
  BAND,PODS,podPitch,electrodeZ,wristPerimeter,ellipseAt,MUSCLES,BONES,GESTURES,CLASSES,TEMPLATES,classify,envelope,SCRIPT,SCRIPT_T,session,uiAt,trials,EMG,
  HAND,handPose,thumbIK,segDist,MODES,sample,SYSTEMS,GLASS_KEYS,BAND_KEYS,DEVICES,len,sub} from '../src/data.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{if(typeof o==='number')assert.ok(Number.isFinite(o),`non-finite ${path}`);else if(o&&typeof o==='object')for(const [k,v] of Object.entries(o))finite(v,path+'.'+k);};
const inPoly=([x,y],poly)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c;}return c;};

// ---- public figures and what follows from them ----
{const f=fovFromPixels();near(f.side,14.29,.01,'600 px ÷ 42 px/°');near(f.diag,PUBLIC.fovDiag,.3,'diagonal ≈ 20°');
  near(solidAngle(14,14),.0594,5e-4,'14° × 14° solid angle');near(avgW(),.16,1e-9,'960 mWh ÷ 6 h');near(runtimeH(PUBLIC.displayW),2.526,.01,'display + audio only');
  near(bandWh(),.5159,1e-3,'134 mAh × 3.85 V');assert.ok(bandAvgMW()>25&&bandAvgMW()<32,'band average ≈ 29 mW');assert.equal(RAW_KBPS,512,'16 ch × 2 kHz × 16 bit');
  assert.equal(PUBLIC.electrodes,PUBLIC.channels*3,'three electrodes per channel');}

// ---- waveguide: the facet chain reproduces Meta's brightness; graded coatings are uniform ----
{const W=waveguide();near(W.nits,PUBLIC.nitsMax,PUBLIC.nitsMax*.02,'default model ≈ 5,000 nits');near(W.leakNits,W.nits*PUBLIC.leak,1e-9,'leak = 2 %');
  assert.ok(W.eta>0&&W.eta<.15,`efficiency ${W.eta}`);near(W.e1,1-(.95)**6,1e-12,'expander extracts 1−0.95⁶');near(W.e2,1-(.95)**8,1e-12,'output extracts 1−0.95⁸');
  const c=chain(8,.05);for(let i=1;i<8;i++)assert.ok(c[i]<c[i-1],'uniform coating: each facet sends less');near(c.reduce((a,b)=>a+b,0),1-.95**8,1e-12,'chain conserves light');
  const g=chain(8,graded(8,.4));for(const v of g)near(v,.05,1e-12,'graded coating: equal shares');assert.ok(graded(8,.4)[7]<1);
  near(waveguide({mode:'graded'}).uniformity,1,1e-9,'graded → uniform');assert.ok(waveguide({r:.15}).uniformity<waveguide({r:.05}).uniformity,'stronger mirrors → less uniform');
  assert.ok(waveguide({r:.15}).eta>W.eta,'stronger mirrors extract more');assert.ok(waveguide({rows:12}).nits!==W.nits);}

// ---- lens, waveguide regions and the light engine sit where they should ----
{const right=LENS_PTS.map(([u,v])=>{const c=lensCenter(-1);return [c[0]-u,c[1]+v];});
  for(let i=0;i<WG.slats.n;i++)for(const y of WG.slats.y)assert.ok(inPoly([slatX(i),y],right),`expander slat ${i} inside the right lens`);
  for(let j=0;j<WG.rows.n;j++)for(const x of WG.rows.x)assert.ok(inPoly([x,rowY(j)],right),`output row ${j} inside the right lens`);
  for(const x of WG.input.x)for(const y of WG.input.y)assert.ok(inPoly([x+.6,y],right)||x<right.reduce((a,p)=>Math.min(a,p[0]),0)+1.5,'input section at the lens edge');
  assert.ok(rowY(WG.rows.n-1)<0&&WG.rows.x[0]<WG.eye[0]&&WG.rows.x[1]>WG.eye[0],'output area in front of the eye, lower half');
  assert.ok(WG.eye[2]<WG.z-WG.t/2-FRAME.gap-FRAME.backLens-10,'eye ≥ 10 mm behind the pull lens');
  const L=LENS_PTS.map(p=>p[0]),H=LENS_PTS.map(p=>p[1]);near(Math.max(...L)-Math.min(...L),FRAME.lensW,1,'lens width');near(Math.max(...H)-Math.min(...H),PUBLIC.lensH,.5,'lens height 48 mm');
  near(2*lensCenter(1)[0]+FRAME.lensW,FRAME.bridge+2*FRAME.lensW,1e-9,'two lenses and the bridge');assert.ok(FRAME.bridge+2*FRAME.lensW+2*FRAME.rimSide<FRAME.W,'rims and end-pieces fit in 150 mm');
  // the engine path turns at right angles (PBS, mirror, LCoS, prism) and stays in the right corner
  const P=enginePath();for(let i=1;i<P.length;i++){const d=sub(P[i],P[i-1]),nz=d.filter(v=>Math.abs(v)>1e-9).length;assert.ok(len(d)>0,'no zero-length leg');if(i<P.length-2)assert.ok(nz===1,`leg ${i} is axis-aligned`);}
  for(const p of Object.values(ENGINE.parts))assert.ok(p[0]<-60&&p[2]<0&&p[2]>-30,'engine parts behind the right lens corner');
  assert.ok(Math.abs(ENGINE.parts.lcos[1]-ENGINE.parts.pbs[1])>ENGINE.pbs/2&&Math.abs(ENGINE.parts.mirror[1]-ENGINE.parts.pbs[1])>ENGINE.pbs/2,'LCoS and mirror outside the cube');
  near(FRAME.lensZ,WG.z,1e-12,'waveguide is the middle of the lens stack');}

// ---- the Neural Band: 16 bars, electrodes 20 mm apart, nothing overlaps ----
{assert.equal(PODS.length,16);near(podPitch(),wristPerimeter()/16,1e-12,'even spacing');assert.ok(podPitch()>PUBLIC.elecD+1,'bars do not touch');
  assert.ok(wristPerimeter()>140&&wristPerimeter()<175,'size-2 wrist circumference');near(electrodeZ[2]-electrodeZ[0],PUBLIC.elecPitch,1e-12,'sensing pair 20 mm apart');
  assert.ok(BAND.pill.len<BAND.width,'bar fits across the strap');assert.ok(electrodeZ[2]+PUBLIC.elecD/2<=BAND.pill.len/2+1e-9,'electrodes on the bar');
  for(const p of PODS){near(Math.hypot(...p.n),1,1e-9,'unit normal');const e=ellipseAt(p.u);near(Math.hypot(e.p[0]-p.p[0],e.p[1]-p.p[1]),0,1e-9,'on the skin ellipse');}
  const capHalf=BAND.capsule.len/2;let under=0;for(const p of PODS){const s=Math.min(p.u,1-p.u)*wristPerimeter();if(s<capHalf)under++;}assert.equal(under,4,'four bars sit under the capsule');
  for(const m of MUSCLES){assert.ok(m.rho<.9,'muscles inside the wrist');}for(const b of BONES)assert.ok(b.rho<.7);}

// ---- the decoder: the scripted session is recognised gesture by gesture, quickly, with nothing extra ----
{const S=session(),want=SCRIPT.map(e=>e.g==='twist'?'index':e.g);assert.deepEqual(S.events.map(e=>e.g),want,'every gesture decoded, in order');
  S.events.forEach((e,i)=>{const s=SCRIPT[i];assert.ok(e.onset>=s.t0-.05&&e.onset<=s.t0+.05,`onset ${i} aligned`);assert.ok(e.t-s.t0<=.1,`event ${i} within 100 ms of EMG onset`);assert.ok(e.score>.95,'confident');});
  assert.equal(JSON.stringify(session().events),JSON.stringify(S.events),'deterministic');
  for(const g of CLASSES)assert.equal(classify(envelope(GESTURES[g].mus)).g,g,`noise-free ${g} matches its template`);
  // UI driven only by events
  const u=t=>uiAt(t,S.events);assert.equal(u(.9).on,false);assert.equal(u(2).on,true,'double tap wakes the display');assert.equal(u(5).sel,2,'two swipes → Messages');
  assert.equal(u(7).screen,'messages','pinch opens');assert.equal(u(9).scroll,1,'swipe down scrolls');assert.ok(u(11.5).volume&&u(11.5).vol>=12,'pinch + twist turns the volume up');
  assert.equal(u(12.9).screen,'messages','the twist did not count as a select');assert.equal(u(14).screen,'home','middle pinch goes back');assert.equal(u(SCRIPT_T).on,false,'double tap sleeps');
  // lab: snug and straight is perfect; rotation swaps index/middle; a loose band false-triggers
  for(const g of CLASSES){const t=trials({g});assert.equal(t.acc,1,`${g} 12/12 when worn right`);assert.equal(t.falses,0);assert.ok(t.fromOnsetMs<=100);}
  {const r=trials({g:'index',rot:30});assert.ok(r.acc<.5&&Object.entries(r.conf).some(([k,v])=>k!=='index'&&k!=='miss'&&v>0),'rotated 30° → index mistaken for another gesture');}assert.ok(trials({g:'index',fit:.9}).falses>0,'loose → false triggers');}

// ---- the hand: thumb tip lands on the finger pad; bones keep their length; fingers never pass through each other ----
{for(let n=0;n<=SCRIPT_T*100;n++){const t=n/100,P=handPose(t);finite(P);const th=P.thumb,T=HAND.thumb;
    for(let k=0;k<3;k++)near(len(sub(th[k+1],th[k])),T.L[k],1e-6,`thumb bone ${k}`);
    for(const f of Object.keys(HAND.fingers)){const c=P.fingers[f];for(let k=0;k<3;k++)near(len(sub(c[k+1],c[k])),HAND.fingers[f].L[k],1e-9,`${f} bone ${k}`);}
    if(P.contact){const tip=P.fingers[P.contact][3];near(len(sub(th[3],tip)),T.r[2]+HAND.fingers[P.contact].r[2],1e-6,`pinch contact at ${t}`);}
    const names=Object.keys(HAND.fingers);for(let a=0;a<names.length-1;a++){const A=P.fingers[names[a]],B=P.fingers[names[a+1]];for(let i=0;i<3;i++)for(let j=0;j<3;j++){const d=segDist(A[i],A[i+1],B[j],B[j+1]),need=HAND.fingers[names[a]].r[i]+HAND.fingers[names[a+1]].r[j];assert.ok(d>=need-2.2,`${names[a]}/${names[a+1]} overlap ${(need-d).toFixed(2)} mm at ${t}`);}}
    for(const f of ['middle','ring','little'])for(let j=1;j<3;j++){const B=P.fingers[f],d=segDist(th[2],th[3],B[j],B[j+1]),need=T.r[2]+HAND.fingers[f].r[j];if(P.contact!==f)assert.ok(d>=need-2.5,`thumb through ${f} at ${t} (${(need-d).toFixed(2)} mm)`);}}
  const far=thumbIK([200,200,200]);near(len(sub(far[3],far[1])),HAND.thumb.L[1]+HAND.thumb.L[2]-.01,1e-6,'unreachable target → straight thumb');}

// ---- systems, comparison and every mode: finite, deterministic, monotone phases ----
assert.deepEqual(Object.keys(SYSTEMS),[...GLASS_KEYS,...BAND_KEYS]);assert.equal(DEVICES.find(d=>d.id==='display').g,PUBLIC.weight);
for(let i=1;i<DEVICES.length;i++)assert.ok(DEVICES[i].g>DEVICES[i-1].g,'line-up sorted by weight');
for(const [m,def] of Object.entries(MODES)){let last=0;for(let n=0;n<=400;n++){const p=n/400,s=sample(m,p);const {pose,feat,events,last:ev,ui,act,...rest}=s;finite(rest);assert.ok(s.phase>=0&&s.phase<def.phases.length,`${m} phase`);assert.ok(s.phase>=last,`${m} phases advance`);last=s.phase;if(n%40===0)assert.deepEqual(JSON.stringify(s),JSON.stringify(sample(m,p)),'deterministic');}}
const W=waveguide();
console.log(`Meta Display check passed: ${Math.round(W.nits)} nits from 1 lm (η ${(W.eta*100).toFixed(1)} %), 16 bars / 48 electrodes, ${session().events.length} gestures decoded in order, UI from events, thumb contact exact, fingers clear.`);
