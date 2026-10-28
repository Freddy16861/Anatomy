import { tr } from './i18n.js';
// Wendelstein 7-X: published numbers, the real standard-configuration plasma boundary, the reconstructed machine layout
// and every pure model the page reads. Scene units are metres, y is up, and a point (R, φ, Z) sits at
// (R cos φ, Z, −R sin φ), a proper rotation of VMEC's right-handed (R, φ, Z), so the twist keeps its real handedness.

export const TAU=Math.PI*2;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const DEG=Math.PI/180;
export const MU0=4e-7*Math.PI,QE=1.602176634e-19,ME=9.1093837e-31,MP=1.67262192e-27,KB=1.380649e-23;

// ---------- published values (sources in REFERENCES.md) ----------
export const PUBLIC=Object.freeze({
  R0:5.5,a:.53,volume:30,B:2.5,Bmax:3,nfp:5,modules:5,
  npc:50,npcTypes:5,pc:20,pcTypes:2,coilH:3.5,coilKA:12.8,strands:243,turnsDesign:120,coilK:4,
  coldMass:425,mass:725,npcMass:265,outerVessel:170,diameter:16,height:4.5,ports:254,
  divertors:10,divertorArea:25,targetElements:890,qMax:10,waterIn:30,waterOut:80,tiles:6200,
  ecrhGHz:140,gyrotrons:10,gyroNow:11,heatMW:14,xCut:1.2,oCut:2.4,
  record2018:Object.freeze({tripleK:6e26,TiMK:40,n20:.8,tauE:.2}),
  turnover2023:Object.freeze({GJ:1.3,s:480}),turnover2025:Object.freeze({GJ:1.8,s:360}),
  triple2025:Object.freeze({s:43,pellets:90,peakMK:30}),
  first:Object.freeze({MK:1,s:.1,MW:1.3}),costBn:1.06,goalMin:30,plasmaMg:[5,30],betaGoal:[4,5]
});

// ---------- the plasma: VMEC boundary of the W7-X standard configuration ----------
// [n, m, RBC, ZBS]: R = Σ RBC cos(mθ − 5nφ), Z = Σ ZBS sin(mθ − 5nφ). Terms above 1.2 mm from the simsopt test input
// "input.W7-X_standard_configuration" (MIT licence); dropping the rest changes the volume by < 0.01%.
export const BOUNDARY=Object.freeze([[0,0,5.51985,0],[1,0,0.27547,-0.23306],[2,0,-0.00732,0.00324],[3,0,-0.00011,0.00218],[4,0,-0.00148,0.00187],[-4,1,-0.00149,-0.00101],[-2,1,0.00173,0.00690],[-1,1,0.02437,0.02218],[0,1,0.49536,0.63340],[1,1,-0.21509,0.21071],[2,1,-0.01692,0.01333],[3,1,0.00285,-0.00046],[4,1,0.00178,0.00044],[-2,2,0.00191,-0.00002],[-1,2,0.01135,0.00831],[0,2,0.03886,-0.00411],[1,2,0.04585,0.02036],[2,2,0.06944,-0.05164],[3,2,-0.00156,0.00314],[-1,3,0.00176,-0.00052],[0,3,-0.00260,-0.00151],[1,3,-0.01250,-0.00493],[2,3,-0.02186,0.00767],[3,3,-0.01370,0.01137],[4,3,0.00136,-0.00104],[0,4,0.00226,0.00082],[1,4,-0.00108,0.00192],[2,4,0.00894,0.00897],[3,4,0.00340,-0.00512],[4,4,0.00048,-0.00147],[1,5,0.00200,0.00024],[2,5,-0.00058,-0.00291],[3,5,-0.00124,-0.00042],[4,5,0.00106,0.00124],[1,6,-0.00158,-0.00085],[2,6,-0.00161,-0.00115],[3,6,-0.00136,-0.00098],[4,7,0.00099,0.00132]]);
// magnetic axis from the same input (RAXIS_CC, ZAXIS_CS, first four harmonics)
export const AXIS=Object.freeze({r:[5.56069,.37074,.01615,.00118],z:[0,-.30816,-.01864,-.00026]});
const LOW=BOUNDARY.filter(([n,m])=>m<=1&&Math.abs(n)<=1);   // the smooth helical ellipse the coils are wound around

export function axis(phi){let R=0,Z=0;AXIS.r.forEach((c,n)=>{R+=c*Math.cos(n*5*phi);Z-=AXIS.z[n]*Math.sin(n*5*phi);});return [R,Z];}
function series(terms,theta,phi){let R=0,Z=0;for(const [n,m,rc,zs] of terms){const a=m*theta-5*n*phi;R+=rc*Math.cos(a);Z+=zs*Math.sin(a);}return [R,Z];}
function dSeries(terms,theta,phi){let R=0,Z=0;for(const [n,m,rc,zs] of terms){const a=m*theta-5*n*phi;R-=m*rc*Math.sin(a);Z+=m*zs*Math.cos(a);}return [R,Z];}
export const boundary=(theta,phi)=>series(BOUNDARY,theta,phi);
// inner flux surfaces: straight interpolation between the axis and the boundary (schematic; the real surfaces need an equilibrium code)
export function surface(rho,theta,phi){const [Rb,Zb]=boundary(theta,phi),[Ra,Za]=axis(phi);return [Ra+rho*(Rb-Ra),Za+rho*(Zb-Za)];}
// a curve offset d metres outward (in the poloidal plane) from the boundary, or from its smooth low-order part
export function offset(theta,phi,d,smooth=false){const T=smooth?LOW:BOUNDARY,[R,Z]=series(T,theta,phi),[dR,dZ]=dSeries(T,theta,phi),l=Math.hypot(dR,dZ)||1;return [R+d*dZ/l,Z-d*dR/l];}
export const toXYZ=(R,phi,Z)=>[R*Math.cos(phi),Z,-R*Math.sin(phi)];
export const phiOf=(x,z)=>Math.atan2(-z,x);

// ---------- reconstructed layout (estimates scaled to the published 16 m × 4.5 m, 3.5 m coils) ----------
export const VESSEL=Object.freeze({d:.2,wall:.03});             // plasma vessel follows the plasma ~20 cm outside it
export const NPC=Object.freeze({d:.68,w:.2,h:.34,n:128});       // coil centreline offset, casing toroidal width × radial depth
export const PC=Object.freeze({gap:.345,w:.16,h:.26,n:96}); // planar coils: clearance outside the non-planar coil centrelines, casing
export const CRYO=Object.freeze({rc:5.47,rcMod:.08,w:2.47,h:2.3,p:5,wall:.04,shield:.1}); // superellipse cross-section
export const RING=Object.freeze({R:3.42,w:.2});                  // central support ring: radius and tube radius (schematic)
export const FLOOR_Y=-3.6;
// the five non-planar coil shapes: toroidal wiggle δ(t) = a1 sin(t + b1) + a2 sin(2t + b2) (radians, schematic)
export const NPC_TYPES=Object.freeze([[.036,.3,.014,0],[.030,.9,.016,1.1],[.024,1.6,.015,2.3],[.026,2.4,.012,.4],[.032,3.1,.010,1.7]]);
// coils crowd toward the module ends (bean-shaped section), so the field there is strongest despite the larger radius
export const NPC_BUNCH=.26;
export const npcLocal=j=>{const u=(j+.5)/5;return 36*(u-NPC_BUNCH*Math.sin(Math.PI*u)/Math.PI);};   // degrees from the module start, first half
export const npcInfo=k=>{const mod=Math.floor(k/10),j=k%10,first=j<5;return {k,mod,j,type:first?j:9-j,first,phi:(mod*72+(first?npcLocal(j):72-npcLocal(9-j)))*DEG};};
const wig=(t,[a1,b1,a2,b2])=>a1*Math.sin(t+b1)+a2*Math.sin(2*t+b2);
// centreline of non-planar coil k as [R, φ, Z] points; second-half coils are the stellarator-symmetric mirror of the first half
export function npcCurve(k,n=NPC.n){const I=npcInfo(k),T=NPC_TYPES[I.type],out=[];
  for(let i=0;i<n;i++){const t=i/n*TAU;let phi,th;
    if(I.first){phi=I.phi+wig(t,T);th=t;}else{phi=I.phi-wig(-t,T);th=t;}
    const [R,Z]=offset(th,phi,NPC.d,true);out.push([R,phi,Z]);}
  return out;}
export const pcInfo=k=>{const mod=Math.floor(k/4),j=k%4,base=[(npcLocal(0)+npcLocal(1))/2,(npcLocal(2)+npcLocal(3))/2,72-(npcLocal(2)+npcLocal(3))/2,72-(npcLocal(0)+npcLocal(1))/2][j];return {k,mod,j,type:j===0||j===3?'A':'B',phi:(mod*72+base)*DEG};};
// planar coils sit in their own φ plane, following the cage shape PC.gap metres outside the non-planar coil centrelines
export function pcCurve(k,n=PC.n){const I=pcInfo(k),out=[];for(let i=0;i<n;i++){const [R,Z]=offset(i/n*TAU,I.phi,NPC.d+PC.gap,true);out.push([R,I.phi,Z]);}return out;}
export const cryoSection=(psi,phi)=>{const c=Math.cos(psi),s=Math.sin(psi),e=2/CRYO.p,Rc=CRYO.rc+CRYO.rcMod*Math.cos(5*phi);return [Rc+CRYO.w*Math.sign(c)*Math.abs(c)**e,CRYO.h*Math.sign(s)*Math.abs(s)**e];};
export function insideCryo(R,Z,phi,margin=0){const Rc=CRYO.rc+CRYO.rcMod*Math.cos(5*phi),x=(R-Rc)/(CRYO.w-margin),y=Z/(CRYO.h-margin);return Math.abs(x)**CRYO.p+Math.abs(y)**CRYO.p<1;}

// 254 ports: 25 per half-module (mirrored by stellarator symmetry) + 4 large heating ports. Positions are schematic,
// sized and spread like the photos (big domes on top, round and oval stubs on the outboard side, a few below).
export function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}
export const PORT_KINDS=Object.freeze({dome:{r:[.32,.48],len:[.5,.9]},round:{r:[.14,.26],len:[.3,.6]},oval:{r:[.18,.3],len:[.35,.55]},small:{r:[.07,.12],len:[.2,.4]},big:{r:[.55,.6],len:[.8,.9]}});
// the big heating ports: two ECRH launchers (module 5, outboard) and two NBI boxes (module 3) — placement schematic
const HEAT_PORTS=Object.freeze([[4,30,.1],[4,44,-.1],[2,30,.05],[2,42,.05]]);
export function ports(){
  const r=rng(77),half=[],tries=6000;
  const pick=()=>{const u=r();const kind=u<.18?'dome':u<.52?'round':u<.7?'oval':'small',K=PORT_KINDS[kind];
    // ψ: angle around the cryostat cross-section (0 = outboard midplane, π/2 = top); domes sit on top
    const psi=kind==='dome'?lerp(.95,1.75,r()):lerp(-1.45,1.7,r()),phi=lerp(2.2,33.8,r())*DEG;return {kind,psi,phi,r:lerp(...K.r,r()),len:lerp(...K.len,r())};};
  const at=o=>{const [R,Z]=cryoSection(o.psi,o.phi);return toXYZ(R,o.phi,Z);};
  const far=(a,b)=>{const pa=at(a),pb=at(b);return Math.hypot(pa[0]-pb[0],pa[1]-pb[1],pa[2]-pb[2])>a.r*(a.kind==='oval'?1.6:1)+b.r*(b.kind==='oval'?1.6:1)+.12;};
  const mirror=o=>({...o,psi:-o.psi,phi:72*DEG-o.phi});
  // every half-module repeats the same 25, so a candidate must clear the others, all their mirror images and every heating port (in module-local angle)
  const heat=HEAT_PORTS.map(([,dphi,psi])=>({kind:'big',psi,phi:dphi*DEG,r:.56}));
  for(let i=0;i<tries&&half.length<25;i++){const c=pick(),blockers=[...half,...half.map(mirror),...heat];if(blockers.every(o=>far(o,c))&&far(c,mirror(c)))half.push(c);}
  const all=[];
  for(let m=0;m<5;m++)for(const h of half){all.push({...h,phi:h.phi+m*72*DEG,mod:m,half:0});const q=mirror(h);all.push({...q,phi:q.phi+m*72*DEG,mod:m,half:1});}
  for(const [m,dphi,psi] of HEAT_PORTS)all.push({kind:'big',psi,phi:(m*72+dphi)*DEG,r:.56,len:.85,mod:m,half:dphi<36?0:1,heat:true});
  return all;
}

// ten divertor units: an upper one in the first half of every module and its stellarator-symmetric lower twin in the second.
// 89 target elements each (≈ 890 in total), laid along the strip where the plasma top/bottom sits. Placement schematic.
export const DIV=Object.freeze({units:10,elements:89,span:[4,31],width:.62,gap:.06});
export function topTheta(phi,sign=1){let best=0,bz=-1e9;for(let i=0;i<180;i++){const t=i/180*TAU,[,Z]=boundary(t,phi);if(sign*Z>bz){bz=sign*Z;best=t;}}return best;}
export function divertorUnits(){const out=[];
  for(let m=0;m<5;m++)for(const up of [1,-1]){const els=[];
    for(let e=0;e<DIV.elements;e++){const f=(e+.5)/DIV.elements,local=lerp(DIV.span[0],DIV.span[1],f)*DEG,phi=up>0?m*72*DEG+local:(m+1)*72*DEG-local;els.push({phi,theta:topTheta(phi,up)});}
    out.push({mod:m,up,els});}
  return out;}

// ---------- configurations, rotational transform and islands ----------
// ι profiles are approximations to published W7-X values; the edge resonance ι = 5/m sets the island chain.
export const CONFIGS=Object.freeze({
  standard:Object.freeze({name:tr('标准位形'),iota0:.86,iotaE:.97,m:5,planar:0,note:tr('平面线圈不通电；边缘 5/5 磁岛')}),
  high:Object.freeze({name:tr('高 ι 位形'),iota0:1.0,iotaE:1.2,m:4,planar:-.22,note:tr('平面线圈反向通电；边缘 5/4 磁岛')}),
  low:Object.freeze({name:tr('低 ι 位形'),iota0:.72,iotaE:.82,m:6,planar:.2,note:tr('平面线圈同向通电；边缘 5/6 磁岛')})});
export const iota=(rho,c=CONFIGS.standard)=>c.iota0+(c.iotaE-c.iota0)*rho*rho;
export const islandRho=(c=CONFIGS.standard)=>Math.sqrt((5/c.m-c.iota0)/(c.iotaE-c.iota0));
export const ISLAND_W=.075;   // island half-width in ρ (schematic)
// a field line on surface ρ, in the straight-field-line approximation θ = θ₀ + ι φ
export function fieldLine(rho,theta0,turns=1,c=CONFIGS.standard,n=600){const q=iota(rho,c),out=[];for(let i=0;i<=n;i++){const phi=i/n*TAU*turns,[R,Z]=surface(rho,theta0+q*phi,phi);out.push([R,phi,Z]);}return out;}
// O-lines of the island chain: m islands; for 5/5 they are five separate closed lines
export function islandLines(c=CONFIGS.standard,n=720){const m=c.m,g=gcd(5,m),turns=m/g,q=5/m,rho=islandRho(c),lines=[];
  for(let k=0;k<g;k++){const th0=k*TAU/m+Math.PI/m,pts=[];for(let i=0;i<=n;i++){const phi=i/n*TAU*turns;const [R,Z]=surface(rho,th0+q*phi,phi);pts.push([R,phi,Z]);}lines.push(pts);}
  return lines;}
export const gcd=(a,b)=>b?gcd(b,a%b):a;

// ---------- particle drift: why a plain torus cannot hold a plasma ----------
// thermal-averaged ∇B + curvature drift v = 2T/(qBR) (T in eV → m/s); ions go one way, electrons the other
export const driftSpeed=(TeV,B=PUBLIC.B,R=PUBLIC.R0)=>2*TeV/(B*R);
export const driftLoss=(TeV,B=PUBLIC.B,R=PUBLIC.R0,a=PUBLIC.a)=>a/driftSpeed(TeV,B,R);
export const thermalSpeed=(TeV,m=MP)=>Math.sqrt(2*TeV*QE/m);
export const larmor=(TeV,B=PUBLIC.B,m=MP)=>m*thermalSpeed(TeV,m)/(QE*B);

// ---------- magnet: Biot–Savart over the 70 modelled coil centrelines ----------
export const fce=B=>QE*B/(TAU*ME)/1e9;                         // GHz
export const resonanceB=(f=PUBLIC.ecrhGHz,h=2)=>f/(h*fce(1));  // 140 GHz, 2nd harmonic → 2.50 T
let FIL=null;
function filaments(){if(FIL)return FIL;const segs=[];
  const push=(pts,group)=>{for(let i=0;i<pts.length;i++){const a=toXYZ(...pts[i]),b=toXYZ(...pts[(i+1)%pts.length]);segs.push(a[0],a[1],a[2],b[0],b[1],b[2],group);}};
  for(let k=0;k<PUBLIC.npc;k++)push(npcCurve(k,72),0);for(let k=0;k<PUBLIC.pc;k++)push(pcCurve(k,72),1);
  FIL=new Float64Array(segs);return FIL;}
// field (tesla) at point p for 1 A·turn in every non-planar coil and `planarRel` A·turn in every planar coil
export function bUnit(p,planarRel=0){const f=filaments(),out=[0,0,0];
  for(let i=0;i<f.length;i+=7){const I=f[i+6]?planarRel:1;if(!I)continue;
    const ax=f[i]-p[0],ay=f[i+1]-p[1],az=f[i+2]-p[2],bx=f[i+3]-p[0],by=f[i+4]-p[1],bz=f[i+5]-p[2],la=Math.hypot(ax,ay,az),lb=Math.hypot(bx,by,bz);
    // exact straight-segment formula: B = μ0 I/4π · (a×b)(|a|+|b|)/(|a||b|(|a||b|+a·b))
    const cx=ay*bz-az*by,cy=az*bx-ax*bz,cz=ax*by-ay*bx,den=la*lb*(la*lb+ax*bx+ay*by+az*bz);if(den<1e-12)continue;const k=1e-7*I*(la+lb)/den;out[0]+=k*cx;out[1]+=k*cy;out[2]+=k*cz;}
  return out;}
// the axis is linked by 50 non-planar coils, so Ampère fixes the average toroidal field: B̄ = 50 μ0 N I / L_axis
export function axisLength(n=720){let L=0,prev=null;for(let i=0;i<=n;i++){const phi=i/n*TAU,[R,Z]=axis(phi),p=toXYZ(R,phi,Z);if(prev)L+=Math.hypot(p[0]-prev[0],p[1]-prev[1],p[2]-prev[2]);prev=p;}return L;}
export const ampereTurns=(B=PUBLIC.B)=>B*axisLength()/(MU0*PUBLIC.npc);          // A·turns per coil
export const turnsFor=(B=PUBLIC.B,kA=PUBLIC.coilKA)=>ampereTurns(B)/(kA*1e3);
// Turns per coil: chosen so this page's coils give a 2.5 T line-average |B| at 12.8 kA (Ampère alone, ignoring field-line tilt,
// gives turnsFor() ≈ 114). This is the page's estimate; a 1998 design paper quotes 120 turns.
export const TURNS=110;
// |B| along the axis for coil current kA (per turn) — sampled once per configuration, then scales linearly
const AXIS_CACHE=new Map();
export function axisField(kA=PUBLIC.coilKA,cfg='standard',n=60){
  if(!AXIS_CACHE.has(cfg)){const c=CONFIGS[cfg],list=[];for(let i=0;i<n;i++){const phi=i/n*TAU/5,[R,Z]=axis(phi),p=toXYZ(R,phi,Z),q=axis(phi+1e-4),pq=toXYZ(q[0],phi+1e-4,q[1]),ds=Math.hypot(pq[0]-p[0],pq[1]-p[1],pq[2]-p[2]);list.push({phi,b:Math.hypot(...bUnit(p,c.planar)),ds});}AXIS_CACHE.set(cfg,list);}
  // the mean is taken along the axis length, so it can be checked against Ampère's law
  const s=TURNS*kA*1e3,raw=AXIS_CACHE.get(cfg),list=raw.map(o=>({phi:o.phi,B:o.b*s})),Bs=list.map(o=>o.B),max=Math.max(...Bs),min=Math.min(...Bs),W=raw.reduce((a,o)=>a+o.ds,0);
  return {list,mean:raw.reduce((a,o)=>a+o.b*s*o.ds,0)/W,max,min,mirror:(max-min)/(max+min),bean:list[0].B,triangle:list[Math.round(n/2)].B};}

// ---------- discharge: ECRH absorption + ISS04 confinement scaling ----------
// ISS04 (Yamada et al. 2005): τE = 0.134 a^2.28 R^0.64 P^−0.61 n19^0.54 B^0.84 ι(2/3)^0.41
export const iss04=({a=PUBLIC.a,R=PUBLIC.R0,P=5,n19=8,B=PUBLIC.B,iota23=.9}={})=>.134*a**2.28*R**.64*Math.max(P,.05)**-.61*n19**.54*B**.84*iota23**.41;
export const PEAK=2.5;            // central/volume-average temperature for a (1 − ρ²)^1.5 profile (schematic)
export const A_WET=.9;            // m² wetted divertor area while attached (schematic, gives ~10 MW/m² near 10 MW)
export function ecrh({P=5,n19=8,B=PUBLIC.B,mode='X2'}={}){
  const cut=(mode==='X2'?PUBLIC.xCut:PUBLIC.oCut)*10,single=mode==='X2'?.98:.7,
    Rres=PUBLIC.R0*B/resonanceB(),shift=(Rres-PUBLIC.R0)/PUBLIC.a,                 // where 2 f_ce = 140 GHz, along the midplane
    reflected=n19>=cut,inside=Math.abs(shift)<1,absorbed=reflected||!inside?0:single*(1-.55*shift*shift);
  return {cut,Rres,shift,reflected,inside,absorbed,Pabs:P*absorbed};}
export function frad(n19,P){const nd=7.5*Math.sqrt(Math.max(P,.3)/5),x=(n19/nd)**4;return clamp(.12+.83*x/(1+x));}
export function discharge({P=5,n19=8,B=PUBLIC.B,mode='X2',cfg='standard'}={}){
  const h=ecrh({P,n19,B,mode}),c=CONFIGS[cfg],iota23=iota(Math.sqrt(2/3),c),Pabs=h.Pabs;
  const tau=Pabs>0?iss04({P:Pabs,n19,B,iota23}):0,W=tau*Pabs*1e6,Tavg=Pabs>0?W/(3*n19*1e19*PUBLIC.volume)/QE:0,T0=Tavg*PEAK; // eV
  const fr=Pabs>0?frad(n19,Pabs):0,Psol=Pabs*(1-fr),detached=fr>.78,q=detached?Psol/(A_WET*4):Psol/A_WET;
  const pa=2*n19*1e19*Tavg*QE,beta=pa/(B*B/(2*MU0));
  return {...h,tau,W,Tavg,T0,TMK:T0*QE/KB/1e6,triple:n19*1e19*(T0*QE/KB)*tau,fr,Psol,detached,q,beta,mass:n19*1e19*PUBLIC.volume*MP*1e6,iota23};}
// ECRH warms water too: one divertor unit's coolant rise for its share of the exhaust
export const waterRise=(P_MW,flowKgs=4)=>P_MW*1e6/(PUBLIC.divertors*flowKgs*4186);
export const pelletAtoms=(dmm=1)=>86*(Math.PI/6*(dmm*1e-3)**3)/(2*MP);   // solid hydrogen 86 kg/m³, H₂ → 2 atoms

// ---------- comparison machines ----------
export const MACHINES=Object.freeze([
  Object.freeze({key:'w7x',short:'W7-X',name:'Wendelstein 7-X',kind:tr('仿星器'),where:tr('德国 · 2015'),R:5.5,a:.53,V:30,B:2.5,shape:'w7x'}),
  Object.freeze({key:'lhd',short:'LHD',name:tr('LHD 大型螺旋装置'),kind:tr('螺旋器'),where:tr('日本 · 1998'),R:3.9,a:.6,V:30,B:2.9,shape:'lhd'}),
  Object.freeze({key:'jet',short:'JET',name:'JET',kind:tr('托卡马克'),where:tr('英国 · 1983–2023'),R:2.96,a:1.25,k:1.7,V:90,B:3.45,shape:'tok'}),
  Object.freeze({key:'iter',short:'ITER',name:'ITER',kind:tr('托卡马克'),where:tr('法国 · 建设中'),R:6.2,a:2,k:1.85,V:830,B:5.3,shape:'tok'})]);

// ---------- systems, modes, pose ----------
export const SYSTEMS={
  cryo:{n:'01',title:tr('外真空罐与 254 个端口'),en:'OUTER VESSEL · PORTS',tag:tr('外壳'),text:tr('直径约 16 米、高约 4.5 米的环形钢罐，抽成真空后像保温瓶一样把 4 K 的线圈和室温隔开。罐上开了约 254 个端口：观测仪器、加热、抽气、冷却都从这里接进去。'),basis:tr('16 m、4.5 m、254 个端口出自 IPP 报告（Klinger）；端口位置为示意')},
  shield:{n:'02',title:tr('热屏蔽'),en:'THERMAL SHIELD',tag:tr('隔热'),text:tr('真空罐里面还有一层约 70 K 的屏蔽板，裹着多层隔热膜，挡住室温钢壁辐射来的热量。没有它，液氦会很快被热量耗光。'),basis:tr('屏蔽 70 K、真空隔热出自 Nagel 等；层厚为示意')},
  npc:{n:'03',title:tr('50 个非平面线圈'),en:'50 NON-PLANAR COILS',tag:tr('磁笼'),text:tr('W7-X 的核心：50 个扭曲的超导线圈，每个约 3.5 米高，共 5 种形状，每种 10 个。它们一起造出扭转的磁笼，不用在等离子体里通电流。'),basis:tr('50 个、5 种、3.5 m 有依据；线圈形状为本页按真实磁面推算的示意')},
  planar:{n:'04',title:tr('20 个平面线圈'),en:'20 PLANAR COILS',tag:tr('调节'),text:tr('20 个较平的超导线圈，2 种形状。标准位形下不通电；通正向或反向电流，就能把磁场的旋转变换调高或调低，改变边缘磁岛的位置。'),basis:tr('20 个、2 种有依据；电流比例与倾角为示意')},
  ring:{n:'05',title:tr('中心支撑环'),en:'CENTRAL SUPPORT RING',tag:tr('结构'),text:tr('线圈通电后互相吸引、挤压，力量以百吨计。一个五边形钢环和线圈之间的支撑把这些力接住，整个冷质量约 425 吨。'),basis:tr('冷质量 425 t 有依据；环的尺寸为示意')},
  vessel:{n:'06',title:tr('等离子体容器'),en:'PLASMA VESSEL',tag:tr('真空'),text:tr('跟着等离子体一起扭的不锈钢真空容器，由 20 段焊成。内壁挂满水冷钢板和石墨瓦，挡住等离子体的热辐射和粒子。'),basis:tr('20 段、石墨瓦与水冷壁板有依据；壁板布置为示意')},
  divertor:{n:'07',title:tr('岛偏滤器'),en:'ISLAND DIVERTOR',tag:tr('排热'),text:tr('10 组偏滤器，共约 890 个水冷靶板单元、约 25 平方米。等离子体边缘有一圈磁岛，热量和粒子顺着磁岛流到靶板上，再被冷却水和低温泵带走。'),basis:tr('10 组、890 个单元、25 m²、10 MW/m² 有依据；位置按对称性示意')},
  plasma:{n:'08',title:tr('等离子体与磁面'),en:'PLASMA · FLUX SURFACES',tag:tr('等离子体'),text:tr('约 30 立方米的氢等离子体，总质量只有几毫克。它的外形每 72° 重复一次：在一处像豆子，在另一处像三角形——这是按真实标准位形边界画的。'),basis:tr('外形用 W7-X 标准位形的 VMEC 边界系数计算；内层磁面为插值示意')},
  heating:{n:'09',title:tr('微波与中性束加热'),en:'ECRH · NBI',tag:tr('加热'),text:tr('十几台回旋管各产生约 1 MW、140 GHz 的微波，经镜面通道送进容器，在磁场正好 2.5 T 的地方被电子吸收。中性粒子束从另一组端口打进来加热离子。'),basis:tr('140 GHz、10→12 台回旋管有依据；端口位置为示意')},
  cryoplant:{n:'10',title:tr('液氦与电源母线'),en:'HELIUM · BUS BARS',tag:tr('低温'),text:tr('线圈要泡在约 4 K 的超临界氦里才能超导。氦管和电源母线从罐顶接入，每个线圈的电流约 12.8 kA。'),basis:tr('4 K、12.8 kA 有依据；管线走向为示意')}
};
export const EXPLODE_ORDER=['cryo','shield','npc','planar','ring','vessel','divertor','plasma','heating','cryoplant'];
export const MODES={
  exterior:{title:tr('外观'),en:'EXTERIOR',duration:12,phases:[tr('实验大厅：外真空罐'),tr('剖开：70 个超导线圈'),tr('线圈里面：扭曲的容器'),tr('最里面：扭着的等离子体')],text:tr('大厅里看到的是一只布满端口的灰色钢环。一层层剖开：先是外真空罐，然后是 70 个超导线圈组成的磁笼，再是跟着扭的真空容器，最里面才是那团扭着走的等离子体。')},
  explode:{title:tr('拆解'),en:'EXPLODE',duration:12,phases:[tr('整台装置'),tr('吊起外罐与热屏蔽'),tr('五个模块分开'),tr('一个模块层层拉开')],text:tr('W7-X 是分 5 个相同模块装起来的。把外真空罐和热屏蔽吊走，再把 5 个模块沿径向拉开；最后把其中一个拆成层：平面线圈、非平面线圈、支撑、容器和等离子体。')},
  field:{title:tr('磁笼'),en:'MAGNETIC CAGE',duration:12,phases:[tr('普通圆环：粒子漂出去'),tr('扭一扭：旋转变换'),tr('一层套一层的磁面'),tr('边缘磁岛')],text:tr('只用一个圆环形磁场，离子往上漂、电子往下漂，几毫秒就撞墙。让磁力线一边绕环一边绕截面转（旋转变换 ι），漂移就被平均掉了。换一种位形，看边缘磁岛怎样变成 4 个、5 个或 6 个。')},
  coils:{title:tr('线圈'),en:'SUPERCONDUCTING COILS',duration:10,phases:[tr('5 种非平面线圈'),tr('超导：4 K，12.8 kA'),tr('磁场强度（毕奥–萨伐尔）')],text:tr('50 个非平面线圈只有 5 种形状，按对称性重复 10 次。拖动电流，看本页用毕奥–萨伐尔定律从 70 个线圈算出的磁场：轴上平均场、哪里强哪里弱，以及 140 GHz 微波能不能对上共振。')},
  discharge:{title:tr('放电'),en:'PLASMA DISCHARGE',duration:14,phases:[tr('注入氢气'),tr('140 GHz 微波击穿'),tr('加热：电子吸收微波'),tr('稳态：热量流向偏滤器'),tr('冰丸加料')],text:tr('一次放电：先注入几毫克氢气，回旋管的 140 GHz 微波在 2.5 T 处被电子共振吸收，把气体变成等离子体并持续加热。调功率、密度和磁场，读数来自仿星器的经验定标律。')},
  divertor:{title:tr('偏滤器'),en:'ISLAND DIVERTOR',duration:12,phases:[tr('磁岛贴着等离子体边缘'),tr('热量沿磁岛流到靶板'),tr('提高密度：辐射冷却、脱靶'),tr('冷却水带走热量')],text:tr('走进容器，看一组偏滤器靶板。边缘磁岛像一条导流槽，把漏出来的热量和粒子引到水冷靶板上。密度够高时，热量在半路就被辐射掉，靶板只剩很小的热流——这叫“脱靶”。')},
  compare:{title:tr('对比'),en:'STELLARATOR VS TOKAMAK',duration:10,phases:[tr('同比例：四台装置'),tr('托卡马克靠电流，仿星器靠线圈'),tr('体积与磁场')],text:tr('按同一比例摆出 W7-X、日本的 LHD 和两台托卡马克 JET、ITER。托卡马克是轴对称的“甜甜圈”，要在等离子体里驱动几百万安电流；仿星器把扭转直接做进线圈，可以一直运行下去。')}
};
export const DEFAULT_PARAMS=Object.freeze({cfg:'standard',T:1,kA:PUBLIC.coilKA,P:5,n19:8,B:2.5,mode:'X2'});
export const phaseOf=(mode,p)=>{const n=MODES[mode].phases.length;return Math.min(n-1,Math.floor(clamp(p)*n));};
export const EXPLODE=Object.freeze({module:4,lift:[4.6,3.0],spread:2.2,layer:{planar:4.4,npc:2.3,ring:0,vessel:0,plasma:-2.0}});   // vertical lifts of the opened module's layers (m)
export function sample(mode,p,params=DEFAULT_PARAMS){
  p=clamp(p);const o={mode,p,phase:phaseOf(mode,p),cut:{cryo:0,coils:0,vessel:0},hide:{cryo:0,coils:0,vessel:0},lift:{cryo:0,shield:0},spread:0,layers:0,
    plasma:1,glow:0,surfaces:0,lines:0,islands:0,torus:0,drift:0,coilColor:0,bmap:0,current:0,beams:0,pellets:0,heat:0,labels:0,zoom:0,water:0,discharge:null,field:null,compare:0};
  if(mode==='exterior'){o.cut.cryo=smooth(.27,.45,p)*360;o.hide.cryo=smooth(.43,.47,p);o.cut.coils=smooth(.5,.62,p)*110;o.cut.vessel=smooth(.68,.8,p)*110;o.labels=1;o.glow=smooth(.78,.9,p);o.plasma=smooth(.6,.9,p);}
  if(mode==='explode'){o.lift.cryo=smooth(.08,.3,p);o.lift.shield=smooth(.14,.36,p);o.hide.cryo=smooth(.32,.4,p);o.spread=smooth(.42,.62,p);o.layers=smooth(.7,.92,p);o.labels=smooth(.86,.95,p)+(1-smooth(.38,.42,p))*smooth(.02,.08,p)*0;o.plasma=.8;}
  if(mode==='field'){o.hide.cryo=1;o.torus=1-smooth(.22,.3,p);o.drift=clamp(p/.25);o.hide.coils=1-.35*smooth(.25,.35,p);o.lines=smooth(.27,.35,p)*(1-smooth(.5,.56,p))+smooth(.75,.82,p)*.4;o.surfaces=smooth(.5,.58,p);o.islands=smooth(.74,.82,p);o.plasma=smooth(.27,.33,p)*(1-o.surfaces)*.7;o.cut.vessel=360;o.hide.vessel=1;o.cut.coils=0;
    o.field={cfg:CONFIGS[params.cfg],iotaE:iota(1,CONFIGS[params.cfg]),loss:driftLoss(params.T*1e3)};}
  if(mode==='coils'){o.hide.cryo=1;o.hide.vessel=1;o.hide.coils=.62*smooth(.62,.72,p);o.coilColor=smooth(.02,.12,p)*(1-smooth(.62,.7,p));o.current=smooth(.3,.4,p);o.bmap=smooth(.64,.74,p);o.plasma=0;o.zoom=1-smooth(.2,.32,p);}
  if(mode==='discharge'){o.cut.cryo=95;o.cut.coils=95;o.cut.vessel=95;const D=discharge(params);o.discharge=D;
    o.gas=smooth(.02,.15,p);o.beams=smooth(.18,.24,p)*(D.Pabs>0||D.reflected?1:.4);o.ramp=smooth(.2,.55,p);o.glow=(D.Pabs>0?1:.12)*smooth(.2,.4,p);o.heat=smooth(.55,.66,p)*(D.Pabs>0?1:0);o.pellets=smooth(.78,.82,p);o.plasma=o.glow;}
  if(mode==='divertor'){o.cut.cryo=95;o.cut.coils=95;o.cut.vessel=95;o.zoom=1;const D=discharge({...params,n19:p>.5&&p<.75?Math.max(params.n19,11):params.n19});o.discharge=D;
    o.islands=smooth(.02,.15,p)*.6;o.heat=smooth(.25,.35,p);o.detach=smooth(.5,.56,p)*(1-smooth(.74,.78,p));o.water=smooth(.75,.82,p);o.glow=.2;o.plasma=0;}
  if(mode==='compare'){o.compare=1;o.zoom=smooth(.62,.72,p);}
  return o;
}
