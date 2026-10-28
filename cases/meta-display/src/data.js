import { tr } from './i18n.js';
// Pure model for the Meta Ray-Ban Display + Meta Neural Band case: public figures, frame and lens stack,
// the light engine and geometric waveguide (facet chain, brightness, leakage), power budgets, the hand and
// thumb kinematics, the wrist sEMG model and its decoder, the gesture script and the UI it drives, and the
// comparison line-up. No Three.js or DOM — the page, readouts and tests all call these.
export const TAU=Math.PI*2, DEG=Math.PI/180;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const len=a=>Math.hypot(a[0],a[1],a[2]);
export const norm=a=>scale(a,1/len(a));
export const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
// Deterministic pseudo-random numbers (mulberry32) so every sample and test is repeatable.
export function rng(seed){let a=seed>>>0;return ()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
const gauss=r=>{const u=Math.max(1e-12,r()),v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(TAU*v);};
export const phaseAt=(p,cuts)=>{let i=0;while(i<cuts.length&&p>=cuts[i])i++;return i;};

// Public figures. Each one is traced in REFERENCES.md.
export const PUBLIC=Object.freeze({
  weight:69, weightLarge:70, bandWeight:42,          // g — Meta spec table / Tom's Guide
  frameW:150, lensH:48, templeL:129, templeLLarge:135, // mm — Meta spec table (via VR/AR wiki)
  res:600, ppd:42, fovDiag:20, fovH:14, fovV:14,      // px, px/deg, deg — Meta; 14° × 14° per reviews
  hz:90, nitsMax:5000, nitsMin:30, leak:.02,           // Hz, nits, outward leakage (Meta: ~2 %)
  leakGuttag:.015, projectorLm:1, facetR:.05,          // Guttag ~1.5 %; Radu Reit ~1 lm; iFixit ~5 % per mirror
  lcosPitch:3.8, lcosNative:648, lcosContrast:1000,    // µm, px (OmniVision OP03010/OP03011 family)
  mWh:960, hours:6, caseHours:30,                      // iFixit 960 mWh; Meta 6 h mixed, 30 h with case
  displayW:.38, photoW:1, videoW:1.7,                  // W — Guttag's power measurements
  cameraMP:12, zoom:3, mics:6, speakers:2, ram:2, flash:32, // Meta spec table, iFixit
  rx:[-4,4], price:799, rxPrice:999,
  bandHours:18, bandmAh:134, bandV:3.85, bandSizes:3,  // Meta 18 h; 134 mAh per Tom's Guide; 3.85 V nominal (示意)
  channels:16, electrodes:48, fs:2000, noiseUv:2.46,   // Nature 2025 sEMG-RD: 48 electrodes, 16 bipolar ch, 2 kHz, 2.46 µVrms
  elecD:6.5, elecPitch:20, hp:20, lp:850, gain:190,     // mm, mm, Hz, Hz — Nature 2025 Extended Data
  researchPeople:200000, natureWpm:20.9, personal:.16,  // Meta newsroom; Nature 2025 abstract
  gesturesPerS:.88, taps:.5                              // bioRxiv preprint final-block medians
});
export const solidAngle=(hDeg,vDeg)=>4*Math.asin(Math.sin(hDeg/2*DEG)*Math.sin(vDeg/2*DEG)); // rectangular FOV, sr

// ---------------- the frame (mm; x = wearer's left, y up, z forward; front face of the rims at z = 0) ----------------
// Overall width, lens height and temple length are published; rim and temple sections are measured off the
// official product photos with the 150 mm width as the scale bar (see REFERENCES.md).
export const FRAME=Object.freeze({
  W:PUBLIC.frameW, lensW:50, lensH:PUBLIC.lensH, bridge:22, depth:7.2,
  rimSide:7, rimTop:10, rimBottom:6, browLift:4,           // Wayfarer brow is the thickest part
  hingeX:72, templeH0:15, templeW0:7.6, templeH1:8, templeW1:5, // temple section at the hinge and at the ear
  templeL:PUBLIC.templeL, earZ:-100, tipDrop:24,
  lensZ:-3.6, frontLens:1.1, guide:1.6, backLens:1.1, gap:.12 // push lens / waveguide / pull lens stack
});
export const lensCenter=side=>[side*(FRAME.bridge/2+FRAME.lensW/2),0,0]; // side: +1 = wearer's left, −1 = right
// Wayfarer lens outline (control points, lens-local: u toward the temple, v up): straight wide top, outer edge
// slanting in, rounded bottom — traced from the official front photo; the geometry smooths it with a closed spline.
export const LENS_PTS=Object.freeze([[-23.5,21.5],[-10,23.4],[8,24],[21,24],[25.2,21.5],[25.6,12],[24,-2],[21,-14],[15.5,-21.5],[5,-24],[-8,-23.6],[-17,-20.5],[-22.4,-13],[-24.6,-1],[-24.9,11],[-24.6,18.5]]);
export function lensOutline(){return LENS_PTS.map(p=>[...p]);}

// ---------------- the right-lens display: light engine + geometric waveguide ----------------
// Layout follows iFixit's teardown description (input mirrors in the upper outer corner, expander slats,
// then output mirrors across the lens) and the reported lower-right placement; facet counts and pitches are 示意.
export const WG=Object.freeze({
  z:FRAME.lensZ, t:FRAME.guide,
  input:{x:[-61,-54],y:[7,15]},                          // input mirror section in the Wayfarer corner
  slats:{n:6,x0:-42,pitch:3.4,y:[7,15]},                 // expander: light runs toward the nose
  rows:{n:8,y0:5,pitch:2,x:[-43,-24]},                   // output mirrors: light runs down, then turns to the eye
  aperture:[17,16],                                       // output aperture (mm) for the luminance estimate
  couple:.9,                                              // input coupling and coating loss (示意, tuned to Meta's 5,000 nits)
  eye:[-31.5,-1,-17], eyeR:12, pupil:4                   // right eye: IPD 63 mm, eye relief ≈ 13.5 mm (示意)
});
export const slatX=i=>WG.slats.x0+i*WG.slats.pitch;
export const rowY=j=>WG.rows.y0-j*WG.rows.pitch;
// Light engine in the right temple corner (Guttag's teardown layout): LEDs → dichroic → fly-eye → PBS ↔ concave
// mirror ↔ LCoS → projection lens → input prism. Engine axis runs forward (+z); points in frame mm.
export const ENGINE=Object.freeze({
  c:[-68,11,-17], box:[9,11,23],
  parts:{ledRB:[-68,11,-27.5],ledG:[-68,16,-23.5],dichroic:[-68,11,-23.5],mla1:[-68,11,-20.6],mla2:[-68,11,-19.4],
    pol:[-68,11,-18.2],pbs:[-68,11,-14.5],mirror:[-68,6.6,-14.5],lcos:[-68,15.4,-14.5],lens:[-68,11,-9.6],prism:[-68,11,-5.4]},
  pbs:4.6
});
// Main ray (one pixel bundle) from the LEDs to the start of the expander, frame mm. The prism folds it from +z into the glass.
export function enginePath(){const P=ENGINE.parts;return [P.ledRB,P.dichroic,P.mla2,P.pbs,P.mirror,P.pbs,P.lcos,P.pbs,P.lens,P.prism,[-62,11,WG.z],[slatX(0)-1.5,11,WG.z]];}

// Facet chain: each mirror reflects r of what reaches it. Returns the fraction sent out by each one.
export function chain(n,r){const out=[];let left=1;for(let i=0;i<n;i++){const ri=Array.isArray(r)?r[i]:r;out.push(left*ri);left*=1-ri;}return out;}
// Graded coatings that send out equal shares while extracting `total` overall: r_i = e / (1 − i·e).
export function graded(n,total){const e=total/n;return Array.from({length:n},(_,i)=>e/(1-i*e));}
// Waveguide model: stage 1 (expander) × stage 2 (output). Luminance at the eye from the projector flux spread
// over the output aperture and the FOV solid angle: L = Φ·η / (A·Ω). Defaults reproduce Meta's ~5,000 nits.
export function waveguide({rows=WG.rows.n,slats=WG.slats.n,r=PUBLIC.facetR,mode='uniform',lumens=PUBLIC.projectorLm}={}){
  const tot=n=>1-(1-r)**n;
  const r1=mode==='graded'?graded(slats,tot(slats)):r,r2=mode==='graded'?graded(rows,tot(rows)):r;
  const s1=chain(slats,r1),s2=chain(rows,r2),e1=s1.reduce((a,b)=>a+b,0),e2=s2.reduce((a,b)=>a+b,0);
  const grid=s1.map(a=>s2.map(b=>a*b)),flat=grid.flat(),eta=e1*e2*WG.couple;
  const A=WG.aperture[0]*WG.aperture[1]*rows/WG.rows.n*1e-6,omega=solidAngle(PUBLIC.fovH,PUBLIC.fovV);
  const nits=lumens*eta/(A*omega);
  return {s1,s2,e1,e2,grid,eta,nits,uniformity:Math.min(...flat)/Math.max(...flat),leakNits:nits*PUBLIC.leak,omega,A,wasted:1-e1*e2};
}
export const pixelPitchArcmin=()=>60/PUBLIC.ppd;
// Angular size check: 600 px at 42 px/deg ≈ 14.3° per side, ≈ 20° diagonal.
export const fovFromPixels=()=>({side:PUBLIC.res/PUBLIC.ppd,diag:Math.SQRT2*PUBLIC.res/PUBLIC.ppd});

// ---------------- power ----------------
export const runtimeH=w=>PUBLIC.mWh/1000/w;
export const avgW=()=>PUBLIC.mWh/1000/PUBLIC.hours;
export const bandWh=()=>PUBLIC.bandmAh*PUBLIC.bandV/1000;
export const bandAvgMW=()=>bandWh()/PUBLIC.bandHours*1000;
// sEMG stream if it left the band raw (16-bit samples assumed, 示意) vs one gesture event (8 bytes, 示意).
export const RAW_KBPS=PUBLIC.channels*PUBLIC.fs*16/1000;
export const EVENT_BYTES=8;

// ---------------- the Neural Band (mm; band-local ring in the x–y plane, axis z, capsule at +y = back of the wrist) ----------------
export const BAND=Object.freeze({
  a:28, b:20,                       // inner (skin) half-axes: across the wrist, back-to-palm (size 2, 示意)
  width:30, thick:2.6,              // strap width fits the 20 mm electrode pairs; thickness from photos (推测)
  capsule:{len:40,w:31,inner:4.2,outer:3.4}, // top module along the band, across, bulge inward/outward (推测)
  pill:{len:27,r:PUBLIC.elecD/2,proud:1.6},  // electrode bar across the band: 3 electrodes, ends 20 mm apart
  keeper:{at:.36,w:34,h:5,t:2.2},   // metal keeper loop on the radial side (photo)
  tail:.22                          // fraction of the circumference the strap end overlaps (photo)
});
// Ellipse perimeter table for arc-length placement; θ = 0 at +y (back of the wrist), increasing toward +x (thumb side).
const ELL=(()=>{const n=2048,pts=[],acc=[0];for(let i=0;i<=n;i++){const t=i/n*TAU;pts.push([BAND.a*Math.sin(t),BAND.b*Math.cos(t)]);if(i)acc.push(acc[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));}return {n,pts,acc,L:acc[n]};})();
export const wristPerimeter=()=>ELL.L;
export function ellipseAt(u,off=0){ // u = arc-length fraction from the top; off = outward offset (mm)
  u=((u%1)+1)%1;const s=u*ELL.L;let lo=0,hi=ELL.n;while(hi-lo>1){const m=(lo+hi)>>1;ELL.acc[m]<=s?lo=m:hi=m;}
  const f=(s-ELL.acc[lo])/Math.max(1e-9,ELL.acc[hi]-ELL.acc[lo]),t=(lo+f)/ELL.n*TAU,x=BAND.a*Math.sin(t),y=BAND.b*Math.cos(t);
  const n=[Math.sin(t)/BAND.a,Math.cos(t)/BAND.b],k=Math.hypot(n[0],n[1]);return {p:[x+n[0]/k*off,y+n[1]/k*off],n:[n[0]/k,n[1]/k],angle:Math.atan2(x,y)};
}
// 16 electrode bars, evenly spaced by arc length, offset half a pitch so the capsule sits between two of them.
export const PODS=Array.from({length:PUBLIC.channels},(_,i)=>{const u=(i+.5)/PUBLIC.channels,e=ellipseAt(u);return {i,u,p:e.p,n:e.n,theta:e.angle/DEG};});
export const podPitch=()=>ELL.L/PUBLIC.channels;
// Electrodes along each bar (z across the band): two sensing ends 20 mm apart and a reference in the middle.
export const electrodeZ=[-PUBLIC.elecPitch/2,0,PUBLIC.elecPitch/2];

// ---------------- the wrist cross-section and the muscles under the band ----------------
// Angles in degrees from the back of the wrist toward the thumb; rho = depth as a fraction of the half-axes. 示意 anatomy.
export const MUSCLES=Object.freeze([
  {id:'edc',name:tr('指伸肌'),en:'EDC',th:-4,rho:.72,g:1,r:5.2},
  {id:'ecrl',name:tr('桡侧腕伸肌'),en:'ECRL/B',th:34,rho:.72,g:.85,r:4.2},
  {id:'epl',name:tr('拇长伸肌'),en:'EPL',th:56,rho:.74,g:.85,r:3.4},
  {id:'epb',name:tr('拇短伸肌'),en:'EPB',th:74,rho:.76,g:.8,r:3.2},
  {id:'apl',name:tr('拇长展肌'),en:'APL',th:90,rho:.74,g:.85,r:3.6},
  {id:'fcr',name:tr('桡侧腕屈肌'),en:'FCR',th:142,rho:.74,g:.9,r:3.6},
  {id:'fpl',name:tr('拇长屈肌'),en:'FPL',th:158,rho:.52,g:.72,r:4},
  {id:'fdsi',name:tr('指浅屈肌 · 食指'),en:'FDS-II',th:170,rho:.72,g:1,r:3.8},
  {id:'fdsm',name:tr('指浅屈肌 · 中指'),en:'FDS-III',th:194,rho:.72,g:1,r:3.8},
  {id:'fdp',name:tr('指深屈肌'),en:'FDP',th:205,rho:.48,g:.7,r:5.2},
  {id:'pq',name:tr('旋前方肌'),en:'PQ',th:180,rho:.3,g:.55,r:4.5},
  {id:'fcu',name:tr('尺侧腕屈肌'),en:'FCU',th:232,rho:.74,g:.95,r:4},
  {id:'ecu',name:tr('尺侧腕伸肌'),en:'ECU',th:-62,rho:.74,g:.9,r:3.8}
]);
export const BONES=Object.freeze([{id:'radius',th:104,rho:.5,r:[9,6]},{id:'ulna',th:-98,rho:.55,r:[6,5.5]}]);
// Which muscles each gesture recruits (0–1). Patterns are 示意, chosen from the muscles' known actions.
export const GESTURES=Object.freeze({
  index:{title:tr('拇指捏食指'),en:'INDEX PINCH',act:tr('选择'),mus:{fdsi:.85,fdp:.4,fpl:.8,apl:.3,fcr:.3,edc:.12}},
  middle:{title:tr('拇指捏中指'),en:'MIDDLE PINCH',act:tr('返回 · 双击亮灭屏'),mus:{fdsm:.9,fdp:.5,fpl:.6,fcu:.45,ecu:.18,edc:.1}},
  swipeR:{title:tr('拇指沿食指向前滑'),en:'THUMB SWIPE →',act:tr('向右'),mus:{epl:.85,epb:.65,apl:.4,ecrl:.25,edc:.1}},
  swipeD:{title:tr('拇指横过食指'),en:'THUMB SWIPE ↓',act:tr('向下'),mus:{fpl:.7,apl:.6,fcr:.55,epb:.2,fdsi:.15}},
  twist:{title:tr('捏住再转腕'),en:'PINCH + TWIST',act:tr('音量'),mus:{fdsi:.85,fdp:.4,fpl:.8,apl:.3,fcr:.3,edc:.12,pq:.75,ecu:.2}}
});
export const CLASSES=['index','middle','swipeR','swipeD'];
export const EMG=Object.freeze({sigma:30,peakUv:130,win:160,stride:40,thrUv:13,quiet:2,look:2,generic:20,doubleTap:.6,hold:.5,emd:.06});
const wrap=d=>((d+540)%360)-180;
// Expected RMS (µV) on each of the 16 channels for a set of muscle activations; rot = band rotation (deg), fit 0 = snug … 1 = loose.
export function channelGain(c,m,rot=0){const d=wrap(PODS[c].theta+rot-m.th);return m.g*Math.exp(-((d/EMG.sigma)**2))*(.45+.55*m.rho);}
export function envelope(act,rot=0,fit=0){const k=lerp(1,.42,fit);return PODS.map((_,c)=>{let s=0;for(const m of MUSCLES)if(act[m.id])s+=act[m.id]*channelGain(c,m,rot);return s*EMG.peakUv*k;});}
// Generic templates: the expected pattern averaged over band rotations within ±EMG.generic degrees.
export const TEMPLATES=Object.fromEntries(CLASSES.map(g=>{const acc=new Array(16).fill(0);for(let r=-EMG.generic;r<=EMG.generic;r+=3){const e=envelope(GESTURES[g].mus,r);e.forEach((v,i)=>acc[i]+=v);}const n=Math.hypot(...acc);return [g,acc.map(v=>v/n)];}));
export function classify(f){const n=Math.hypot(...f)||1,u=f.map(v=>v/n);let best=null,score=-1,second=-1;
  for(const g of CLASSES){const s=TEMPLATES[g].reduce((a,v,i)=>a+v*u[i],0);if(s>score){second=score;score=s;best=g;}else if(s>second)second=s;}
  return {g:best,score,margin:score-second};}

// ---------------- the gesture script (shared by the hand, the wrist cross-section and the display UI) ----------------
// t0 = EMG onset (s); the fingers touch EMG.emd later (electromechanical delay). roll = wrist rotation (deg).
export const SCRIPT=Object.freeze([
  {g:'middle',t0:1.0,d:.2},{g:'middle',t0:1.42,d:.2},
  {g:'swipeR',t0:3.2,d:.4},{g:'swipeR',t0:4.5,d:.4},
  {g:'index',t0:6.2,d:.22},
  {g:'swipeD',t0:8.0,d:.4},
  {g:'twist',t0:9.8,d:2.4,roll:32},
  {g:'middle',t0:13.2,d:.22},
  {g:'middle',t0:14.9,d:.2},{g:'middle',t0:15.32,d:.2}
]);
export const SCRIPT_T=17;
const ramp=(t,t0,d,up=.035,down=.06)=>smooth(t0,t0+up,t)*(1-smooth(t0+d,t0+d+down,t));
export function activationAt(t,script=SCRIPT){const act={};for(const e of script){const k=ramp(t,e.t0,e.d);if(k<=0)continue;for(const [m,v] of Object.entries(GESTURES[e.g].mus))act[m]=Math.max(act[m]||0,v*k);}return act;}
export function rollAt(t,script=SCRIPT){let r=0;for(const e of script)if(e.roll)r+=e.roll*smooth(e.t0+.35,e.t0+1.35,t)*(1-smooth(e.t0+e.d+.25,e.t0+e.d+.85,t));return r;}

// Synthetic surface EMG: per-channel band-limited noise carriers × the expected envelope, plus the 2.46 µVrms floor.
function carrier(len,seed){const r=rng(seed),out=new Float32Array(len);let hp=0,prev=0,l1=0,l2=0;const aH=Math.exp(-TAU*PUBLIC.hp/PUBLIC.fs),aL=Math.exp(-TAU*380/PUBLIC.fs);
  for(let i=0;i<len;i++){const w=gauss(r);hp=aH*(hp+w-prev);prev=w;l1=aL*l1+(1-aL)*hp;l2=aL*l2+(1-aL)*l1;out[i]=l2;}
  let s=0;for(let i=0;i<len;i++)s+=out[i]*out[i];const k=1/Math.sqrt(s/len||1);for(let i=0;i<len;i++)out[i]*=k;return out;}
export function synth({script=SCRIPT,T=SCRIPT_T,rot=0,fit=0,seed=1,gain=1}={}){
  const N=Math.round(T*PUBLIC.fs),ch=[],noise=PUBLIC.noiseUv*(1+5*fit),envStep=20,env=[];
  for(let k=0;k<=Math.ceil(N/envStep);k++)env.push(envelope(activationAt(k*envStep/PUBLIC.fs,script),rot,fit));
  for(let c=0;c<16;c++){const car=carrier(N,seed*977+c*131),nz=rng(seed*7919+c*17),x=new Float32Array(N);
    for(let i=0;i<N;i++){const k=i/envStep,k0=Math.floor(k),a=lerp(env[k0][c],env[Math.min(env.length-1,k0+1)][c],k-k0)*gain;x[i]=a*car[i]+noise*gauss(nz);}
    ch.push(x);}
  return {ch,N,T,fs:PUBLIC.fs,noise};
}
// Decoder: 80 ms RMS windows every 20 ms (50 Hz, like the paper's feature rate); an onset after a quiet stretch
// is classified two windows later by cosine similarity to the generic templates.
export function decode(sig){
  const {win,stride,thrUv,quiet,look}=EMG,feats=[],events=[];
  for(let s=win;s<=sig.N;s+=stride){const f=new Array(16);for(let c=0;c<16;c++){let a=0;const x=sig.ch[c];for(let i=s-win;i<s;i++)a+=x[i]*x[i];f[c]=Math.sqrt(a/win);}feats.push({t:s/sig.fs,f,peak:Math.max(...f)});}
  const floor=sig.noise*1.05;let calm=quiet;
  for(let k=0;k<feats.length;k++){const on=feats[k].peak>thrUv;
    if(on&&calm>=quiet){const j=Math.min(feats.length-1,k+look),f=feats[j].f.map(v=>Math.sqrt(Math.max(0,v*v-floor*floor))),c=classify(f);
      events.push({g:c.g,score:c.score,margin:c.margin,onset:feats[k].t-win/sig.fs/2,t:feats[j].t,end:sig.T});calm=0;}
    if(!on&&calm===0&&events.length&&events[events.length-1].end===sig.T)events[events.length-1].end=feats[k].t; // first quiet window closes the event
    calm=on?0:calm+1;}
  return {feats,events};
}
const CACHE=new Map();
export function session(opts={}){const key=JSON.stringify(opts);if(!CACHE.has(key)){const sig=synth(opts),d=decode(sig);CACHE.set(key,{sig,...d});}return CACHE.get(key);}

// Display UI driven only by decoded events (and the band's IMU roll for volume).
export const TILES=[{id:'ai',name:'Meta AI'},{id:'camera',name:tr('相机')},{id:'messages',name:tr('消息')},{id:'music',name:tr('音乐')},{id:'maps',name:tr('导航')}];
export function uiAt(t,events=session().events,script=SCRIPT){
  const s={on:false,screen:'home',sel:0,scroll:0,vol:6,volume:false,toast:null,last:null};
  const evs=events.filter(e=>e.t<=t+1e-9);let pend=null;
  const flushMiddle=at=>{if(pend&&at-pend.t>=EMG.doubleTap){if(s.on){s.screen='home';s.scroll=0;s.toast='back';s.last=pend.t+EMG.doubleTap;}pend=null;}};
  for(const e of evs){flushMiddle(e.t);
    if(e.g==='middle'){if(pend&&e.t-pend.t<EMG.doubleTap){s.on=!s.on;s.toast=s.on?'wake':'sleep';s.last=e.t;pend=null;}else pend=e;continue;}
    if(!s.on)continue;
    if(e.g==='swipeR'&&s.screen==='home'){s.sel=Math.min(TILES.length-1,s.sel+1);s.toast='right';s.last=e.t;}
    if(e.g==='swipeD'&&s.screen!=='home'){s.scroll++;s.toast='down';s.last=e.t;}
    if(e.g==='index'){const hold=e.onset+EMG.hold;
      if(e.end<=hold){if(t>=e.end){if(s.screen==='home'){s.screen=TILES[s.sel].id;s.scroll=0;}s.toast='select';s.last=e.end;}}
      else if(t>=hold){s.volume=t<e.end;s.vol=clamp(Math.round(6+rollAt(Math.min(t,e.end),script)/4.5),0,15);s.toast='volume';s.last=hold;}}}
  flushMiddle(t);
  return s;
}

// ---------------- the hand (mm; wrist at the origin, fingers +z, thumb side +y, palm faces +x) ----------------
export const HAND=Object.freeze({
  fingers:{
    index:{mcp:[3,25,66],L:[40,24,20],r:[8.6,8,7.4],rest:[18,26,14]},
    middle:{mcp:[3,7.5,70],L:[44,28,21],r:[8.8,8.2,7.6],rest:[22,32,16]},
    ring:{mcp:[2,-9.5,66],L:[41,27,21],r:[8.3,7.8,7.2],rest:[28,40,20]},
    little:{mcp:[1,-25,58],L:[33,20,19],r:[7.4,7,6.6],rest:[34,46,22]}
  },
  thumb:{cmc:[14,20,22],L:[44,32,27],r:[10,9.2,8.6],rest:[42,52,74],pole:[-.35,1,.1],d0:[.42,.5,.75]},
  band:{z:-16}
});
function fingerFK(f,ang){const pts=[f.mcp];let phi=0,p=f.mcp;for(let k=0;k<3;k++){phi+=ang[k]*DEG;p=add(p,scale([Math.sin(phi),0,Math.cos(phi)],f.L[k]));pts.push(p);}return pts;}
// Thumb: metacarpal leans from its rest direction toward the target until the 2-link chain can reach it; the
// IP joint bows toward the pole (back of the thumb). The tip lands exactly on the target.
export function thumbIK(target){
  const T=HAND.thumb,[l1,l2,l3]=T.L,C=T.cmc,d0=norm(T.d0);let k=.3,d1,M,D;
  for(let i=0;i<30;i++){d1=norm(mix(d0,norm(sub(target,C)),k));M=add(C,scale(d1,l1));D=len(sub(target,M));if(D<l2+l3-.6)break;k=Math.min(1,k+.05);}
  D=Math.max(Math.abs(l2-l3)+.5,Math.min(l2+l3-.01,D));
  const u=norm(sub(target,M)),pole=norm(T.pole),v=norm(sub(pole,scale(u,dot(pole,u)))),a=(D*D+l2*l2-l3*l3)/(2*D),h=Math.sqrt(Math.max(0,l2*l2-a*a));
  const J=add(add(M,scale(u,a)),scale(v,h)),tip=add(M,scale(u,D));
  return [C,M,J,tip];
}
const ANG={index:[30,50,24],middle:[38,58,26]};
export function contactPoint(f,pts){ // thumb-tip centre that just touches the finger tip from the thumb side
  const tip=pts[3],n=norm(sub(HAND.thumb.rest,tip));return add(tip,scale(n,HAND.thumb.r[2]+HAND.fingers[f].r[2]));}
// Hand pose at time t of the script (contact EMG.emd after onset). Returns joint chains and touch states.
export function handPose(t,script=SCRIPT){
  const F=HAND.fingers,ang={},touch={index:0,middle:0},swipe={u:0,k:0,dir:null};
  for(const k of Object.keys(F))ang[k]=[...F[k].rest];
  let thumbTarget=HAND.thumb.rest,w=0,contact=null;
  for(const e of script){const k=ramp(t,e.t0+EMG.emd-.07,e.d,.07,.09),c=k>=1-1e-12?1:0;if(k<=0)continue;
    if(e.g==='index'||e.g==='twist'||e.g==='middle'){const f=e.g==='middle'?'middle':'index';ang[f]=F[f].rest.map((v,i)=>lerp(v,ANG[f][i],k));
      const pts=fingerFK(F[f],ang[f]),cp=contactPoint(f,pts);thumbTarget=mix(HAND.thumb.rest,cp,k);w=k;if(c>=1){touch[f]=1;contact=f;}}
    if(e.g==='swipeR'||e.g==='swipeD'){const pts=fingerFK(F.index,ang.index),u=e.g==='swipeR'?lerp(.15,.95,smooth(e.t0+EMG.emd,e.t0+e.d,t)):.55,
        base=mix(pts[1],pts[2],u),side=e.g==='swipeR'?[0,1,0]:norm([Math.sin(lerp(-.2,1.1,smooth(e.t0+EMG.emd,e.t0+e.d,t))),Math.cos(lerp(-.2,1.1,smooth(e.t0+EMG.emd,e.t0+e.d,t))),0]);
      const on=add(base,scale(side,HAND.thumb.r[2]+F.index.r[1]));thumbTarget=mix(HAND.thumb.rest,on,k);swipe.u=u;swipe.k=k;swipe.dir=e.g;}}
  const fingers=Object.fromEntries(Object.keys(F).map(k=>[k,fingerFK(F[k],ang[k])]));
  return {fingers,thumb:thumbIK(thumbTarget),roll:rollAt(t,script),touch,contact,swipe,ang,w};
}
// Shortest distance between two segments (for collision checks).
export function segDist(p1,q1,p2,q2){const d1=sub(q1,p1),d2=sub(q2,p2),r=sub(p1,p2),a=dot(d1,d1),e=dot(d2,d2),f=dot(d2,r);let s,t;
  const c=dot(d1,r),b=dot(d1,d2),den=a*e-b*b;s=den>1e-12?clamp((b*f-c*e)/den,0,1):0;t=(b*s+f)/e;if(t<0){t=0;s=clamp(-c/a,0,1);}else if(t>1){t=1;s=clamp((b-c)/a,0,1);}
  return len(sub(add(p1,scale(d1,s)),add(p2,scale(d2,t))));}

// ---------------- systems (inspector) and explode offsets ----------------
export const SYSTEMS={
  frame:{n:'01',group:'glasses',title:tr('镜框与镜腿'),en:'FRAME · TEMPLES',tag:tr('外形 · 有依据'),text:tr('Wayfarer 造型的亮面镜框，比普通 Ray-Ban 明显更厚：镜框里要藏摄像头、麦克风和走线，镜腿里塞满电池和主板。总宽 150 mm，镜腿 129 mm（大号 135 mm）。'),basis:tr('总宽、镜片高、镜腿长与重量按 Meta 规格表；截面尺寸按官方产品照以 150 mm 为比例尺量出（推测）。')},
  lens:{n:'02',group:'glasses',title:tr('推拉镜片'),en:'PUSH / PULL LENSES',tag:tr('变色 · 可配度数'),text:tr('波导前后各贴一片镜片：外侧那片带 Transitions 变色，里侧那片可以做成近视或远视度数（−4 到 +4）。屏幕的光在波导里走，不受镜片度数影响。'),basis:tr('“推拉镜片胶合在波导两侧”按 iFixit 拆解；度数范围按 Meta FAQ；厚度为推测。')},
  waveguide:{n:'03',group:'glasses',title:tr('几何反射波导'),en:'GEOMETRIC WAVEGUIDE',tag:tr('Lumus · 有依据'),text:tr('一片玻璃里斜埋着两组半透半反的小镜子：上方一排把光往下分，下方一排把光转向眼睛，每面只反射约 5%。只在右眼，出光区在视野右下方。'),basis:tr('几何反射式、约 5%/面、上方扩展区加下方出射镜的布局按 iFixit；Lumus 于 2026 年 1 月确认供货；镜面数量与间距为示意。')},
  engine:{n:'04',group:'glasses',title:tr('LCoS 光机'),en:'LCOS LIGHT ENGINE',tag:tr('约 1 流明 · 有依据'),text:tr('红、绿、蓝 LED 轮流点亮，经复眼匀光、偏振分光棱镜和凹面镜，照到一块 OmniVision 的 LCoS 芯片上；芯片按像素改偏振，再从棱镜侧面射进波导。'),basis:tr('光路顺序与 OP03010 芯片按 Guttag 与 iFixit 的拆解；光机外形尺寸为推测。')},
  logic:{n:'05',group:'glasses',title:tr('右镜腿：主板'),en:'RIGHT ARM · AR1 BOARD',tag:tr('高通 AR1 · 有依据'),text:tr('右镜腿装着骁龙 AR1 Gen 1、2 GB 内存和 32 GB 存储，外侧是四向触控板，顶上是拍摄键。一根很细的排线从这里穿过铰链去到镜框。'),basis:tr('芯片、内存、存储与右臂位置按 iFixit；板子形状与元件排布为示意。')},
  battery:{n:'06',group:'glasses',title:tr('左镜腿：电池'),en:'LEFT ARM · 960 mWh',tag:tr('6 小时 · 有依据'),text:tr('960 mWh 的电池用胶粘在左镜腿里，混合使用约 6 小时，折叠充电盒再补 24 小时。只开屏幕和声音时整机约 0.38 W。'),basis:tr('960 mWh 与左臂位置按 iFixit；6 h / 30 h 按 Meta；功耗按 Guttag 实测；电芯形状为推测。')},
  audio:{n:'07',group:'glasses',title:tr('扬声器与麦克风'),en:'SPEAKERS · 6 MICS',tag:tr('开放式 · 有依据'),text:tr('两只开放式扬声器贴着耳朵上方，焊在镜腿里；六个麦克风分布在镜腿、鼻托和鼻梁，其中一个贴着鼻梁拾取骨传导的声音。'),basis:tr('扬声器数量与焊接按 iFixit；麦克风数量按 Meta 规格表，各报道布局说法不一，位置为示意。')},
  camera:{n:'08',group:'glasses',title:tr('1200 万像素摄像头'),en:'12 MP CAMERA · LED',tag:tr('取景在镜片里'),text:tr('镜框一角是 1200 万像素摄像头，另一角是拍摄指示灯。拍照时画面直接显示在右眼的屏幕上当取景器，支持 3 倍变焦。'),basis:tr('像素、变焦与取景器按 Meta；摄像头与指示灯在镜框两角按官方照片；模组尺寸为推测。')},
  strap:{n:'09',group:'band',title:tr('Vectran 编织带'),en:'VECTRAN STRAP',tag:tr('火星车气囊同款'),text:tr('腕带用 Vectran 纤维编织：拉起来像钢一样结实，又软到能贴着手腕弯。带尾穿过金属扣回折，三个尺码，必须戴紧，电极才贴得住皮肤。'),basis:tr('材料、尺码、IPX7 与 42 g 按 Meta；带宽与厚度按官方照片估计（推测）。')},
  capsule:{n:'10',group:'band',title:tr('顶部模块'),en:'CAPSULE · 134 mAh',tag:tr('处理全在腕上'),text:tr('手背一侧的硬模块里有电池、处理器、蓝牙、惯性传感器和振动马达。肌电信号在这里当场解码，只把“捏了一下”这样的事件发给眼镜；识别成功时手腕轻轻一振。'),basis:tr('18 小时续航、IMU、触觉反馈、原始数据不离开腕带按 Meta；134 mAh 按 Tom’s Guide；内部布局为推测。')},
  pods:{n:'11',group:'band',title:tr('16 组电极'),en:'16 CHANNELS · 48 ELECTRODES',tag:tr('干电极 · 有依据'),text:tr('腕带内侧一圈横向的小金属棒，每根两端是一对感应电极、中间是参考电极：16 个通道、48 个电极，每秒采样 2,000 次，不用涂导电膏。'),basis:tr('48 个电极、16 个双极通道、2 kHz、直径 6.5 mm、间距 20 mm 按 Nature 2025 论文的研究原型；消费版的通道数官方未公布，按原型推测。')},
  clasp:{n:'12',group:'band',title:tr('金属扣与充电'),en:'KEEPER · CHARGER',tag:tr('磁吸充电'),text:tr('带尾穿过一根金属扣回折，再贴回带面固定。充电用专用的磁吸线，接触点在模块底部。'),basis:tr('金属扣按官方照片；磁吸专用充电线按 Meta 配件页；触点位置为推测。')}
};
export const GLASS_KEYS=['frame','lens','waveguide','engine','logic','battery','audio','camera'];
export const BAND_KEYS=['strap','capsule','pods','clasp'];

// ---------------- comparison line-up ----------------
export const DEVICES=Object.freeze([
  {id:'wayfarer',name:'Ray-Ban Wayfarer',kind:tr('普通眼镜'),g:45,display:tr('无'),fov:0,eyes:0,battery:'—',camera:'—',input:tr('无'),basis:tr('45 g 按 UploadVR 对比')},
  {id:'gen2',name:'Ray-Ban Meta (Gen 2)',kind:tr('AI 眼镜'),g:52,display:tr('无'),fov:0,eyes:0,battery:tr('8 小时'),camera:'12 MP · 3K',input:tr('触控板 · 语音'),basis:tr('52 g 与续航按 Meta / UploadVR')},
  {id:'display',name:'Meta Ray-Ban Display',kind:tr('单眼显示 AI 眼镜'),g:69,display:'600 × 600 · 5,000 nits',fov:20,eyes:1,battery:tr('6 小时'),camera:'12 MP · 3×',input:tr('Neural Band 肌电'),basis:tr('本页主角')},
  {id:'orion',name:'Orion',kind:tr('双眼 AR 原型'),g:98,display:tr('碳化硅波导 · microLED'),fov:70,eyes:2,battery:tr('约 2 小时'),camera:tr('多摄像头'),input:tr('肌电腕带 · 眼动 · 手势'),basis:tr('98 g、70° 按 Meta Connect 2024；未上市')}
]);

// ---------------- modes ----------------
export const MODES={
  wear:{title:tr('戴上它'),en:'WEAR',duration:12,phases:[tr('看起来就是一副眼镜'),tr('双击：屏幕只在右眼亮起'),tr('从旁边看：几乎看不到光'),tr('拍照：指示灯会亮'),tr('腕上一捏，就能操作')],text:tr('外观、佩戴位置和“只有自己看得见”的屏幕。右眼的画面浮在视野右下方；从外面看，漏出去的光只有约 2%。拍照时镜框一角的指示灯会亮，提醒旁人。')},
  glasses:{title:tr('拆开眼镜'),en:'GLASSES',duration:8,phases:[tr('合拢'),tr('镜腿分开'),tr('镜片与波导分层'),tr('全部展开')],text:tr('右镜腿是光机和主板，左镜腿是电池，镜框里是摄像头和麦克风，右镜片是三层：变色外片、波导、度数内片。点任意部件看说明，或者剖开一半看镜腿里面。')},
  optics:{title:tr('光怎么进眼睛'),en:'LIGHT PATH',duration:12,phases:[tr('三色 LED 轮流点亮'),tr('匀光、分光，照到 LCoS'),tr('射进波导，横着扩展'),tr('往下扩展，转向眼睛'),tr('只漏出约 2%')],text:tr('一束约 1 流明的光，经 LCoS 变成图像，射进 1.6 mm 厚的玻璃波导。上方 6 面镜子把它横向铺开，下方 8 面把它竖着铺开并转向眼睛，每面只拿走约 5%。下方实验可以改镜面数和反射率。')},
  band:{title:tr('拆开腕带'),en:'NEURAL BAND',duration:8,phases:[tr('戴在手腕上的样子'),tr('电极向内弹出'),tr('模块打开'),tr('全部展开')],text:tr('Vectran 编织带、手背侧的处理模块、一圈 16 根电极棒和回折的金属扣。每根电极棒两端相距 20 mm，正好跨在顺着前臂走的肌肉上。')},
  emg:{title:tr('肌肉里的电'),en:'SURFACE EMG',duration:SCRIPT_T,phases:[tr('手指还没动，肌肉先放电'),tr('16 个通道各看到一部分'),tr('80 ms 一窗，比对模板'),tr('识别出手势，手腕一振')],text:tr('手指的肌肉大多在前臂，肌腱穿过手腕。肌肉收缩前，运动单位先放电，皮肤表面能测到几十微伏的信号。16 个通道围成一圈，不同手势亮起的位置不同；腕带每 20 ms 算一次，比对通用模板。')},
  gestures:{title:tr('五个手势'),en:'GESTURES',duration:SCRIPT_T,phases:[tr('双击中指：唤醒'),tr('拇指滑动：选择应用'),tr('捏食指：打开'),tr('捏住转腕：调音量'),tr('捏中指：返回，再双击熄屏')],text:tr('同一段手势脚本同时驱动手、肌电信号和右眼的界面：界面只看解码器输出的事件，不看手的动画。手可以垂在身边、插在口袋里，不需要摄像头看见。')},
  compare:{title:tr('同类对比'),en:'COMPARE',duration:8,phases:[tr('四副眼镜，同一比例'),tr('重量'),tr('显示视场')],text:tr('从普通 Ray-Ban 到双眼 AR 原型 Orion：每多一样功能，镜框就重一点。Display 只在右眼放一块 20° 的小屏，换来 69 g；Orion 双眼 70°，要 98 g，还要一个计算盒。')}
};
export const MODE_KEYS=Object.keys(MODES);

function sampleWear(p){const armT=p<.4?lerp(.7,1.95,smooth(.14,.27,p)):p>.78?lerp(5.95,6.75,smooth(.84,.97,p)):2.5;return {phase:phaseAt(p,[.2,.42,.62,.8]),armT,display:smooth(.2,.27,p)*(1-smooth(.95,1,p)),side:smooth(.44,.56,p)*(1-smooth(.62,.7,p)),led:smooth(.66,.68,p)*(1-smooth(.78,.8,p)),flash:smooth(.66,.67,p)*(1-smooth(.67,.7,p)),hand:smooth(.8,.86,p),tap:smooth(.2,.22,p)*(1-smooth(.24,.26,p))};}
function sampleGlasses(p){const e=smooth(.08,.95,p);return {phase:phaseAt(p,[.25,.5,.85]),explode:e,temples:smooth(.05,.4,p),layers:smooth(.3,.75,p),labels:smooth(.7,.9,p)};}
function sampleBand(p){return {phase:phaseAt(p,[.25,.5,.85]),explode:smooth(.1,.95,p),pods:smooth(.2,.5,p),open:smooth(.45,.8,p),labels:smooth(.7,.9,p)};}
function sampleOptics(p){
  const leds=['R','G','B'],k=Math.floor(p*180)%3;
  return {phase:phaseAt(p,[.18,.36,.58,.82]),led:leds[k],engine:smooth(.02,.36,p),expand:smooth(.36,.58,p),out:smooth(.58,.8,p),leak:smooth(.82,.9,p),ghost:smooth(0,.12,p),zoomOut:smooth(.8,.95,p)};}
function sampleScript(mode,p){
  const t=p*SCRIPT_T,S=session(),ui=uiAt(t,S.events),pose=handPose(t),act=activationAt(t),ev=S.events.filter(e=>e.t<=t),last=ev[ev.length-1]||null;
  const k=Math.min(S.feats.length-1,Math.max(0,Math.round((t-EMG.win/PUBLIC.fs)/(EMG.stride/PUBLIC.fs)))),f=S.feats[Math.max(0,k)];
  const cuts=mode==='gestures'?[3/SCRIPT_T,6/SCRIPT_T,9.6/SCRIPT_T,13/SCRIPT_T]:[1.9/SCRIPT_T,4/SCRIPT_T,7.6/SCRIPT_T];
  const haptic=last?Math.max(0,1-(t-last.t)/.12):0;
  return {phase:phaseAt(p,cuts),t,ui,pose,act,feat:f,events:ev,last,haptic,detected:ev.length};
}
function sampleCompare(p){return {phase:phaseAt(p,[.35,.7]),rise:smooth(0,.3,p),weights:smooth(.3,.6,p),fov:smooth(.65,.9,p)};}
export function sample(mode,p){
  p=clamp(p);
  const s=mode==='wear'?sampleWear(p):mode==='glasses'?sampleGlasses(p):mode==='optics'?sampleOptics(p):mode==='band'?sampleBand(p):mode==='compare'?sampleCompare(p):sampleScript(mode,p);
  return {mode,p,...s};
}

// EMG lab: repeat one gesture n times (different noise, ±15 % strength) with the band rotated by `rot` degrees
// and fitted `fit` (0 snug … 1 loose). Returns the hit rate, what it was mistaken for, and timing.
const TRIALS=new Map();
export function trials({g='index',rot=0,fit=0,n=12}={}){
  const key=[g,rot,fit,n].join();if(TRIALS.has(key))return TRIALS.get(key);
  const conf=Object.fromEntries([...CLASSES,'miss'].map(c=>[c,0]));let lat=0,early=0,hits=0,margin=0,falses=0;const runs=[];
  for(let i=0;i<n;i++){const t0=.3,sc=[{g,t0,d:.25}],sig=synth({script:sc,T:.9,rot:rot+(i%5-2)*1.5,fit,seed:101+i*37,gain:.85+.3*((i*7)%11)/10}),d=decode(sig),pre=d.events.filter(x=>x.t<t0+.02),e=d.events.find(x=>x.t>=t0+.02);falses+=pre.length;
    if(!e){conf.miss++;runs.push(null);continue;}conf[e.g]++;runs.push(e);if(e.g===g){hits++;lat+=e.t-(t0+EMG.emd);early+=e.t-t0;margin+=e.margin;}}
  const out={g,rot,fit,n,acc:hits/n,conf,falses,latencyMs:hits?lat/hits*1000:NaN,fromOnsetMs:hits?early/hits*1000:NaN,margin:hits?margin/hits:0,runs};
  TRIALS.set(key,out);return out;
}
