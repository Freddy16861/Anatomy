import assert from 'node:assert/strict';
import {PUBLIC,FRINGE,larmor,polarization,excessPerMM3,b1For,TISSUES,signal,nullTI,SEQ_PRESETS,bloch,tissueAt,phantomImage,kspaceOf,reconstruct,fft1,snrRel,scanTime,KSPACE_N,
  MAGNET,axisField,dipole,homogeneity,unshielded,loopField,magnetField,fieldLines,MU0,AXIS_B,fieldAxial,fieldRadial,contour,pull,PROJECTILE,cylinderAt,CYL,HELIUM,heliumGasRatio,quenchGasM3,
  GRAD,gradientWires,gradPerAmp,gradBz,GRAD_I,encodeKHz,rampTime,RF,rungCurrent,GEO,ISO_Y,TABLE,TABLE_SECTION,PATIENT,headZ,SLIDE_ISO,EXPLODE,SYSTEMS,MAGNET_KEYS,BORE_KEYS,
  MODES,MODE_KEYS,sample,spinTime,DEVICES,KS_PRESETS} from '../src/data.js';
import {SPINS,spinDir} from '../src/spin.js';
const near=(a,b,eps,msg)=>assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const finite=(o,path='')=>{if(typeof o==='number')assert.ok(Number.isFinite(o),`non-finite ${path}`);else if(o&&typeof o==='object')for(const [k,v] of Object.entries(o))finite(v,path+'.'+k);};
const checks=[];

// ---- spin physics: 2.894 T → 123.2 MHz, ≈9.5 ppm excess, 5.9 µT for a 1 ms 90° pulse ----
near(larmor(),123.22,.01,'Larmor at 2.894 T');near(larmor(1.5),63.87,.01,'1.5 T');near(larmor(7),298.04,.01,'7 T');
near(polarization()*1e6,9.54,.05,'polarisation ppm');assert.ok(excessPerMM3()>6e14&&excessPerMM3()<7e14,'excess protons per mm³');near(b1For()*1e6,5.87,.01,'B1 for 90° in 1 ms');
near(polarization(5.788)/polarization(),2,.001,'polarisation ∝ B0');checks.push('Larmor 123.2 MHz, 9.5 ppm, 6.4e14 excess protons per mm³, B1 5.9 µT');

// ---- tissue contrast: T1W, T2W, FLAIR and STIR behave as on a real scanner ----
{const S=k=>Object.fromEntries(Object.entries(TISSUES).map(([n,t])=>[n,signal(t,SEQ_PRESETS[k])]));
  const t1=S('t1'),t2=S('t2'),fl=S('flair'),st=S('stir');
  assert.ok(t1.wm>t1.gm&&t1.gm>t1.csf&&t1.fat>t1.wm,'T1W: fat > WM > GM > CSF');assert.ok(t2.csf>t2.gm&&t2.gm>t2.wm,'T2W: CSF > GM > WM');
  assert.ok(fl.csf<.05*fl.gm&&fl.lesion>fl.wm*1.1,'FLAIR nulls CSF and shows the lesion');assert.ok(st.fat<.03*st.wm,'STIR nulls fat');
  near(nullTI(TISSUES.csf.t1,9000),SEQ_PRESETS.flair.TI,60,'FLAIR TI nulls CSF');near(nullTI(TISSUES.fat.t1,4000),SEQ_PRESETS.stir.TI,40,'STIR TI nulls fat');
  const b=bloch(0);near(b.mz,0,1e-12,'Mz after 90°');near(b.mxy,1,1e-12,'Mxy after 90°');near(bloch(TISSUES.wm.t1).mz,1-Math.exp(-1),1e-12,'T1 recovery');near(bloch(TISSUES.wm.t2).mxy,Math.exp(-1),1e-12,'T2 decay');
  near(scanTime({TR:4000,etl:16,N:256}),64,1e-9,'T2 TSE 256 lines = 64 s');checks.push('T1W/T2W/PD ordering, FLAIR nulls CSF at TI ≈ 2.43 s, STIR nulls fat, Bloch T1/T2');}

// ---- k-space: real FFT round trip, Parseval, dropping lines does what the lab says ----
{const N=KSPACE_N,img=phantomImage(SEQ_PRESETS.t2),k=kspaceOf(img),full=reconstruct(k).img;let e=0,eI=0,eK=0;for(let i=0;i<N*N;i++){e=Math.max(e,Math.abs(full[i]-img[i]));eI+=img[i]**2;eK+=k.re[i]**2+k.im[i]**2;}
  assert.ok(e<1e-9,`FFT round trip ${e}`);near(eK/(N*N),eI,eI*1e-9,'Parseval');
  const re=new Float64Array(8).fill(1),im=new Float64Array(8);fft1(re,im);near(re[0],8,1e-12,'DC of ones');for(let i=1;i<8;i++)near(Math.hypot(re[i],im[i]),0,1e-12,'no AC');
  const diff=a=>{let s=0;for(let i=0;i<N*N;i++)s+=Math.abs(a[i]-img[i]);return s/(N*N);};const edge=a=>{let s=0;for(let j=1;j<N;j++)for(let i=1;i<N;i++)s+=Math.abs(a[j*N+i]-a[j*N+i-1]);return s;};
  const c=reconstruct(k,{keep:'center'}),ed=reconstruct(k,{keep:'edges'}),al=reconstruct(k,{R:2}),pi=reconstruct(k,{R:2,pi:true}),mo=reconstruct(k,{motion:.5});
  assert.ok(edge(c.img)<edge(img)*.75,'centre only is blurred');assert.ok(diff(ed.img)>diff(c.img),'edges only loses the contrast');assert.equal(al.acquired,N/2,'R = 2 keeps half the lines');assert.ok(diff(al.img)>.02,'R = 2 folds');
  assert.ok(diff(pi.img)<1e-9,'parallel imaging (示意) unfolds');assert.ok(diff(mo.img)>.01,'motion ghosts');assert.equal(reconstruct(k,{rows:40}).acquired,40,'partial fill');
  assert.ok(snrRel({B:7})>snrRel({B:1.5})&&snrRel({B:.55})<.25,'SNR ∝ B0');near(snrRel(),1,1e-12,'reference SNR');assert.ok(snrRel({R:2})<snrRel()/Math.SQRT2,'R costs √R·g');
  assert.equal(tissueAt(0,0),'wm');assert.equal(tissueAt(.99,.99),'bg');assert.equal(tissueAt(.11,-.02),'csf');assert.equal(tissueAt(.31,-.26),'lesion');
  for(const P of Object.values(KS_PRESETS))assert.ok([.55,1.5,2.894,7].includes(P.B),'lab presets use the select values');
  checks.push('FFT round trip < 1e-9 and Parseval; centre = contrast, edges = detail, R = 2 folds, motion ghosts, SNR ∝ B0');}

// ---- the magnet: 2.894 T, homogeneous centre, zero net dipole; coils inside the helium vessel ----
{near(axisField(0),PUBLIC.B0,1e-9,'B(0)');assert.ok(Math.abs(dipole())<1e-3,'active shielding: zero dipole');assert.ok(homogeneity(.5)<15,`50 cm DSV ${homogeneity(.5)} ppm`);
  const main=MAGNET.coils.filter(c=>!c.shield),sh=MAGNET.coils.find(c=>c.shield);assert.ok(main.every(c=>c.NI>0)&&sh.NI<0,'main coils positive, shield reversed');
  const he=GEO.helium;for(const c of MAGNET.coils){assert.ok(c.a>he.ri+he.wall&&c.a+c.build<he.ro-he.wall,`coil radius inside the helium vessel`);assert.ok(c.z+c.width/2<he.len/2-he.wall,'coil inside the vessel ends');}
  const zs=main.map(c=>[c.z-c.width/2,c.z+c.width/2]).sort((a,b)=>a[0]-b[0]);assert.ok(zs[0][0]>0,'middle pair does not cross the midplane');for(let i=1;i<zs.length;i++)assert.ok(zs[i][0]>zs[i-1][1],'main coils do not overlap');
  assert.ok(sh.a-(GEO.former.r+.018)>.1,'shield coil clear of the main former');
  for(const z of [0,.2,.5,1.2])near(magnetField(0,z)[1],axisField(z),1e-9,`elliptic loop field on axis z=${z}`);
  near(loopField(.5,0,0,0,1)[1],MU0/(2*.5),1e-15,'loop centre μ0I/2a');
  // the far field of the shielded magnet falls much faster than the unshielded dipole
  const un=unshielded(5e-4);assert.ok(un.axial>3*contour(.5).axial&&un.radial>3*contour(.5).radial,'shield coils shrink the 0.5 mT zone');
  const far=magnetField(0,8)[1],dip=MU0*MAGNET.coils.filter(c=>!c.shield).reduce((s,c)=>s+2*c.NI*Math.PI*c.a*c.a,0)/(2*Math.PI*8**3);assert.ok(Math.abs(far)<dip*.05,'shielded far field ≪ unshielded');
  const lines=fieldLines([.2,.4],{step:.03,max:400});assert.ok(lines.length===4&&lines.every(l=>l.pts.length>10),'field lines traced');
  checks.push(`magnet: 2.894 T, ${homogeneity(.5).toFixed(0)} ppm over 50 cm (unshimmed), zero dipole; without shielding 0.5 mT at ${un.axial.toFixed(1)} m vs 4.65 m`);}

// ---- nested layers fit inside one another and inside the covers ----
{const L=GEO,r=[[L.liner.r+L.liner.t,'liner'],[L.rf.r,'rf'],[L.rf.shield,'rf shield'],[L.grad.ri,'gradient in'],[L.shim.r,'shim'],[L.grad.ro,'gradient out'],[L.vacuum.ri,'warm bore'],[L.thermal.ri,'shield in'],[L.helium.ri,'helium in'],
    [L.former.r-.012,'former'],[L.helium.ro,'helium out'],[L.thermal.ro,'shield out'],[L.vacuum.ro,'vacuum out']];
  for(let i=1;i<r.length;i++)assert.ok(r[i][0]>r[i-1][0],`${r[i][1]} outside ${r[i-1][1]}`);
  assert.ok(L.helium.len<L.thermal.len&&L.thermal.len<L.vacuum.len,'cold layers nest axially');assert.ok(L.grad.len<L.cover.len-.08,'gradient inside the covers');near(L.grad.ro*200,PUBLIC.gradOD,1e-9,'gradient OD 92 cm');
  near(L.liner.r*200,PUBLIC.bore,1e-9,'70 cm bore');near(L.cover.len*100,PUBLIC.sysLen,1e-9,'186 cm cover to cover');near(L.vacuum.len*100,PUBLIC.magnetLen,1e-9,'172 cm magnet');
  assert.ok(ISO_Y-L.vacuum.ro>0&&ISO_Y+L.vacuum.ro+.12<L.cover.h,'vessel and cold head inside the covers');assert.ok(L.cover.w*100<=PUBLIC.transport[1]&&L.cover.h*100<=PUBLIC.transport[2]+1,'covers within the transport size');
  // gradient wires lie on their cylinder and inside the coil length
  for(const ax of ['x','y','z'])for(const w of gradientWires(ax))for(const p of w.pts){near(Math.hypot(p[0],p[1]),GRAD.a,1e-9,'wire radius');assert.ok(Math.abs(p[2])<L.grad.len/2,'wire inside the coil');}
  checks.push('13 layers nest radially, cold layers axially; 70 cm bore, 92 cm gradient, 172/186 cm lengths');}

// ---- gradients: linear, independent axes, 45 mT/m; encoding numbers ----
{for(const ax of ['x','y','z']){near(gradBz(ax,[0,0,0]),0,1e-9,`${ax}: zero at the isocentre`);for(const d of [.02,.05,.1,.15]){const p=ax==='x'?[d,0,0]:ax==='y'?[0,d,0]:[0,0,d];near(gradBz(ax,p)/(GRAD.Gmax*d),1,.06,`${ax} linear at ${d} m`);}
    const o=ax==='x'?[0,.1,0]:ax==='y'?[0,0,.1]:[.1,0,0];assert.ok(Math.abs(gradBz(ax,o))<GRAD.Gmax*.1*.02,`${ax} does not leak into other axes`);assert.ok(GRAD_I[ax]>0&&Number.isFinite(GRAD_I[ax]),'current to reach Gmax');}
  near(encodeKHz(.1),191.6,.1,'10 cm at 45 mT/m');near(rampTime(),.225,1e-9,'0 → 45 mT/m at 200 T/m/s');
  for(let ph=0;ph<6;ph+=.37){let sx=0,sy=0;for(let k=0;k<RF.rungs;k++){const a=k/RF.rungs*Math.PI*2,c=rungCurrent(k,ph);sx+=c*Math.cos(a);sy+=c*Math.sin(a);}near(Math.atan2(sy,sx),Math.atan2(Math.sin(ph),Math.cos(ph)),1e-9,'birdcage rotates with the phase');}
  checks.push('gradients linear within 6 % over ±15 cm, axes independent; 192 kHz per 10 cm, 0.225 ms ramp; birdcage current pattern rotates');}

// ---- fringe field, the steel cylinder and the helium budget ----
{for(const [b,rr,za] of FRINGE){near(fieldAxial(za),b,b*1e-9,`axial ${b} mT`);near(fieldRadial(rr),b,b*1e-9,`radial ${b} mT`);const c=contour(b);near(c.radial,rr,1e-9,'contour radial');near(c.axial,za,1e-9,'contour axial');}
  for(let z=0;z<8;z+=.01)assert.ok(fieldAxial(z+.01)<=fieldAxial(z)+1e-9,'field falls with distance');near(fieldAxial(0),2890,1e-9,'plateau');
  let last=Infinity;for(let z=1;z<=4.6;z+=.01){const f=pull(z);assert.ok(f<=last+1e-6,`pull grows toward the bore at ${z}`);last=f;}
  near(pull(PROJECTILE.release),CYL.grip,1,'released where the pull beats the grip');assert.ok(PROJECTILE.release>1.3&&PROJECTILE.release<2.2,'release ≈ 1.6 m');assert.ok(PROJECTILE.impact>15&&PROJECTILE.impact<60,`impact ${PROJECTILE.impact} m/s`);
  let pz=Infinity;for(const [,z,v] of PROJECTILE.path){assert.ok(z<=pz+1e-12&&v>=0,'the cylinder only moves inward');pz=z;}near(cylinderAt(PROJECTILE.flight).z,CYL.stop,1e-9,'stops in the bore');
  near(heliumGasRatio(),751,2,'liquid → gas at 20 °C');near(quenchGasM3(),HELIUM.fill*heliumGasRatio()/1000,1e-9,'quench gas volume');assert.ok(quenchGasM3()/(PUBLIC.roomM2*PUBLIC.roomH/100)>10,'more than ten room volumes');
  checks.push(`fringe contours = planning table; pull monotonic, released at ${PROJECTILE.release.toFixed(2)} m, ${PROJECTILE.impact.toFixed(0)} m/s; 1,500 L → ${Math.round(quenchGasM3())} m³ helium`);}

// ---- table and patient: the head reaches the isocentre, nothing crosses the bore ----
{near(headZ(SLIDE_ISO),0,1e-12,'head at the isocentre');assert.ok(SLIDE_ISO<TABLE.topLen-.5,'slide within the tabletop');
  const bore=GEO.liner.r;for(const [x,y] of TABLE_SECTION)assert.ok(Math.hypot(x,TABLE.docked+y-ISO_Y)<bore,`tabletop corner (${x}, ${y}) fits the bore`);
  const coilTop=TABLE.docked+PATIENT.headR+.05+.155;assert.ok(coilTop<ISO_Y+bore,'head coil fits under the bore top');
  near(TABLE.len*100,PUBLIC.tableL,1e-9,'table 247 cm');assert.ok(TABLE.low<TABLE.docked,'table rises to dock');checks.push('tabletop and head coil fit the 70 cm bore; slide puts the head at the isocentre');}

// ---- parts and modes ----
{assert.deepEqual(Object.keys(SYSTEMS).sort(),[...MAGNET_KEYS,...BORE_KEYS].sort(),'12 systems');for(const k of Object.keys(SYSTEMS))assert.ok(EXPLODE[k],`explode offset for ${k}`);
  const zs=MAGNET_KEYS.filter(k=>k!=='cold').map(k=>EXPLODE[k][2]);for(let i=1;i<zs.length;i++)assert.ok(zs[i]>zs[i-1],'outer layers slide further back');
  const bz=['gradient','shim','rf','liner'].map(k=>EXPLODE[k][2]);for(let i=1;i<bz.length;i++)assert.ok(bz[i]>bz[i-1],'inner layers slide further forward');
  assert.ok(DEVICES.every((d,i)=>!i||d.B>DEVICES[i-1].B),'line-up sorted by field');
  for(const m of MODE_KEYS){const M=MODES[m];assert.equal(M.phases.length,M.cuts.length+1,`${m} phases`);let lastRows=-1,lastSlide=-1;
    for(let i=0;i<=1000;i++){const p=i/1000,a=sample(m,p),b=sample(m,p);finite(a,m);assert.deepEqual(a,b,'deterministic');assert.ok(a.phase>=0&&a.phase<M.phases.length);
      if(m==='scan'){assert.ok(a.rows>=lastRows&&a.slide>=lastSlide-1e-12,'scan only moves forward');lastRows=a.rows;lastSlide=a.slide;assert.ok(a.noise>=PUBLIC.noiseBasic-1e-9&&a.noise<=PUBLIC.noiseFull+1e-9,'noise within the EPD range');}
      if(m==='kspace'){assert.ok(a.rows>=lastRows);lastRows=a.rows;}
      if(m==='spin'){assert.ok(Math.hypot(a.mz,a.mxy)<=1+1e-9,'|M| ≤ M0');for(const k of [0,50,150])near(Math.hypot(...spinDir(k,a)),1,1e-9,'unit spin');}}}
  assert.equal(sample('scan',1).rows,KSPACE_N,'k-space fills');near(sample('scan',.4).slide,SLIDE_ISO,1e-9,'docked at the isocentre');assert.equal(sample('magnet',1).explode,1);
  let t=-1;for(let i=0;i<=200;i++){const v=spinTime(i/200);assert.ok(v>=t);t=v;}assert.equal(SPINS.length,7*4*7);
  checks.push('12 parts with telescoping offsets; 7 modes × 1001 samples finite, deterministic, monotonic where they should be');}
console.log(JSON.stringify({passed:true,checks},null,1));
