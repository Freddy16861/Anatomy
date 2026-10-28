import { tr } from './i18n.js';
// Pure model for the MRI case: public figures for the Siemens Healthineers MAGNETOM Vida (3 T), the magnet (six main
// coils + two shield coils solved for 2.89 T, a homogeneous centre and zero dipole moment), the gradient and RF coils
// (Biot–Savart on the same wire paths the scene draws), spins and relaxation (Bloch), tissue contrast, k-space and the
// FFT, the fringe field and a steel cylinder pulled into the bore, the helium budget, the room layout and every mode's
// sample(). No Three.js or DOM — the scene, readouts, labs and tests all call these.
export const TAU=Math.PI*2, DEG=Math.PI/180;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const frac=x=>x-Math.floor(x);
export const phaseAt=(p,cuts)=>{let i=0;while(i<cuts.length&&p>=cuts[i])i++;return i;};
export const hash=i=>frac(Math.sin(i*127.1+311.7)*43758.5453);
export const MU0=4e-7*Math.PI;

// Public figures. Each one is traced in REFERENCES.md.
export const PUBLIC=Object.freeze({
  B0nom:3, B0:2.894, gammaBar:42.577478,                    // T; Siemens "3 T" runs at ≈2.89 T (Prisma 2.8936 T, Yale); MHz/T (CODATA)
  bore:70, sysLen:186, magnetLen:172, sysKg:7350, magnetKg:7250, totalKg:10000, // cm, kg (Siemens product page, planning, tender, EPD)
  transport:[204.8,245.3,217.1], fov:[55,55,50],             // magnet transport L × W × H cm (planning); FoV cm
  gradXQ:[45,200], gradXT:[60,200], gradMW:[2.03,2.70],     // mT/m, T/m/s; amplifier MW (Siemens)
  gradKg:1030, gradOD:92, gradLen:175.2,                    // gradient coil (planning, service data)
  tableL:247, tableW:76, tableH:109, tableKg:270, tableFixedKg:250, // mobile table (planning)
  channels:[64,128], timCoils:[204,228], headCoil:20, headCoil64:64, spineCoil:32,
  powerOff:4.3, powerReady:8.4, powerScan:23.1, powerScanXT:27.4, powerOnMin:5.5, // kW, min (EPD)
  noiseBasic:62.9, noiseFull:102.9, noise8h:87.4,          // dB(A) (EPD, planning)
  heliumSaved:1300, rfCabinDb:90, rfMHz:[15,128], roomM2:31, roomH:240, roomLen:654, // L, dB, MHz, m², cm, cm
  waterKW:60, waterKWxt:75, waterLmin:100, connKVA:84,      // SEP cabinet water (planning)
  feetKg:[1800,1711,1651,2088], footCm:[26,16],             // floor load (planning)
  launch:2017, award:2018,
  // comparison line-up
  freeMax:{B:.55,bore:80,len:165,kg:3200,he:.7,grad:[26,45]}, sola:{B:1.5,bore:70,len:157,kg:4200,grad:[45,200]},
  terra:{B:7,bore:60,len:297,magnetLen:270,kg:25000,magnetKg:17000,grad:[80,200]}
});
// Fringe field from the Vida planning guide: flux density (mT) → distance from the isocentre (m) radially and axially.
export const FRINGE=Object.freeze([[40,1.54,2.02],[20,1.69,2.28],[10,1.87,2.60],[5,2.03,2.95],[3,2.16,3.24],[.9,2.50,4.10],[.5,2.65,4.65],[.05,4.80,8.10]]);

// ---------------- spin physics ----------------
export const larmor=(B=PUBLIC.B0)=>PUBLIC.gammaBar*B;           // MHz
export const GAMMA=2.6752219e8, HBAR=1.054571817e-34, KB=1.380649e-23;
export const polarization=(B=PUBLIC.B0,T=310)=>Math.tanh(GAMMA*HBAR*B/(2*KB*T));
// Protons per mm³ of water: 55.5 mol/L × 2 H × N_A.
export const protonsPerMM3=55.51*2*6.02214076e23*1e-6;
export const excessPerMM3=(B=PUBLIC.B0)=>protonsPerMM3*polarization(B);
// B1 needed to tip M by `flip` in `tau` seconds (rectangular pulse).
export const b1For=(flip=Math.PI/2,tau=1e-3)=>flip/(GAMMA*tau);

// Tissues at 3 T: T1/T2 in ms (Stanisz 2005 for WM, GM, muscle, blood; Gold 2004 for fat; CSF from literature; lesion 示意).
export const TISSUES=Object.freeze({
  bg:{pd:0,t1:1,t2:1,name:tr('空气')},bone:{pd:.05,t1:300,t2:1,name:tr('颅骨')},
  fat:{pd:.9,t1:382,t2:68,name:tr('头皮脂肪')},csf:{pd:1,t1:4163,t2:1800,name:tr('脑脊液')},
  gm:{pd:.82,t1:1820,t2:99,name:tr('灰质')},wm:{pd:.7,t1:1084,t2:69,name:tr('白质')},
  lesion:{pd:.86,t1:1500,t2:160,name:tr('白质病灶（示意）')},muscle:{pd:.7,t1:1412,t2:50,name:tr('肌肉')},blood:{pd:.85,t1:1932,t2:275,name:tr('血液')}
});
// Signal equations: spin echo, inversion recovery (|·| magnitude) and spoiled gradient echo (T2* ≈ 0.5·T2, 示意).
export function signal(t,{seq='se',TR=500,TE=10,TI=0,flip=90}={}){
  if(!t.pd)return 0;const E1=Math.exp(-TR/t.t1),E2=Math.exp(-TE/t.t2);
  if(seq==='ir')return t.pd*Math.abs(1-2*Math.exp(-TI/t.t1)+E1)*E2;
  if(seq==='gre'){const a=flip*DEG;return t.pd*Math.sin(a)*(1-E1)/(1-Math.cos(a)*E1)*Math.exp(-TE/(t.t2*.5));}
  return t.pd*(1-E1)*E2;
}
// TI that nulls a tissue in inversion recovery (with finite TR).
export const nullTI=(t1,TR)=>t1*Math.log(2/(1+Math.exp(-TR/t1)));
export const SEQ_PRESETS=Object.freeze({
  t1:{seq:'se',TR:500,TE:10,TI:0,flip:90,etl:3,name:tr('T1 加权')},
  t2:{seq:'se',TR:4000,TE:90,TI:0,flip:90,etl:16,name:tr('T2 加权')},
  pd:{seq:'se',TR:3000,TE:12,TI:0,flip:90,etl:8,name:tr('质子密度')},
  flair:{seq:'ir',TR:9000,TE:90,TI:Math.round(nullTI(4163,9000)/10)*10,flip:90,etl:16,name:'FLAIR'},
  stir:{seq:'ir',TR:4000,TE:30,TI:Math.round(nullTI(382,4000)/5)*5,flip:90,etl:12,name:'STIR'},
  gre:{seq:'gre',TR:250,TE:5,TI:0,flip:70,etl:1,name:tr('梯度回波')}
});
// Bloch relaxation after a tip by `flip` from equilibrium: M (fraction of M0) at time t (ms).
export function bloch(t,{t1=1084,t2=69,flip=90}={}){const a=flip*DEG,E1=Math.exp(-t/t1),E2=Math.exp(-t/t2);return {mz:1-(1-Math.cos(a))*E1,mxy:Math.sin(a)*E2};}

// ---------------- head phantom (axial slice through the lateral ventricles; shapes 示意) ----------------
const inEll=(x,y,cx,cy,a,b,rot=0)=>{const c=Math.cos(rot),s=Math.sin(rot),dx=x-cx,dy=y-cy,u=(dx*c+dy*s)/a,v=(-dx*s+dy*c)/b;return u*u+v*v;};
// u, v in [-1, 1] across a 24 cm field of view; v points to the front of the head.
export function tissueAt(u,v){
  const th=Math.atan2(v,u),g=1+.045*Math.sin(9*th+.6)+.03*Math.sin(15*th+2.1)+.02*Math.sin(23*th);
  const r=k=>inEll(u,v,0,.02,.7*k,.9*k);
  if(r(1)>1)return 'bg';if(r(.955)>1)return 'fat';if(r(.915)>1)return 'bone';if(r(.885)>1)return 'csf';
  if(Math.abs(u)<.012*(1+2*smooth(.5,.8,Math.abs(v)))&&Math.abs(v)>.42)return 'csf';                        // fissure
  if(r(.86*(1+.25*(g-1)))>1)return 'gm';
  for(const s of [-1,1]){if(inEll(u,v,s*.11,-.02,.07,.27,s*.22)<1)return 'csf';if(inEll(u,v,s*.24,.08,.085,.13,-s*.3)<1)return 'gm';}  // ventricles, deep grey
  if(inEll(u,v,.31,-.26,.05,.04,.4)<1)return 'lesion';
  if(r(.74*g)>1)return 'gm';
  return 'wm';
}
export const KSPACE_N=128;
// Image (N×N, row = v from front to back) for a sequence; plain arrays so Node tests can use them.
export function phantomImage(params,N=KSPACE_N){const S={};for(const [k,t] of Object.entries(TISSUES))S[k]=signal(t,params);const img=new Float64Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=(i+.5)/N*2-1,v=1-(j+.5)/N*2,k=tissueAt(u,v);img[j*N+i]=S[k];}return img;}
export function tissueMap(N=KSPACE_N){const m=[];for(let j=0;j<N;j++)for(let i=0;i<N;i++)m.push(tissueAt((i+.5)/N*2-1,1-(j+.5)/N*2));return m;}

// ---------------- FFT (radix-2, in place) ----------------
export function fft1(re,im,inv=false){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}
  for(let len=2;len<=n;len<<=1){const a=(inv?2:-2)*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let k=0;k<len/2;k++){const ur=re[i+k],ui=im[i+k],xr=re[i+k+len/2]*cr-im[i+k+len/2]*ci,xi=re[i+k+len/2]*ci+im[i+k+len/2]*cr;
    re[i+k]=ur+xr;im[i+k]=ui+xi;re[i+k+len/2]=ur-xr;im[i+k+len/2]=ui-xi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t;}}}
  if(inv)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}}
// 2D FFT with the zero frequency moved to the centre (k-space as the scanner fills it).
export function fft2(re,im,N,inv=false){const r=new Float64Array(N),c=new Float64Array(N),sh=(a,b)=>{for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,ii=(i+N/2)%N,jj=(j+N/2)%N,kk=jj*N+ii;if(k<kk){[a[k],a[kk]]=[a[kk],a[k]];[b[k],b[kk]]=[b[kk],b[k]];}}};
  if(inv)sh(re,im);
  for(let j=0;j<N;j++){for(let i=0;i<N;i++){r[i]=re[j*N+i];c[i]=im[j*N+i];}fft1(r,c,inv);for(let i=0;i<N;i++){re[j*N+i]=r[i];im[j*N+i]=c[i];}}
  for(let i=0;i<N;i++){for(let j=0;j<N;j++){r[j]=re[j*N+i];c[j]=im[j*N+i];}fft1(r,c,inv);for(let j=0;j<N;j++){re[j*N+i]=r[j];im[j*N+i]=c[j];}}
  if(!inv)sh(re,im);}
export function kspaceOf(img,N=KSPACE_N){const re=Float64Array.from(img),im=new Float64Array(N*N);fft2(re,im,N);return {re,im};}
// Deterministic Gaussian noise.
const gauss=i=>{const a=Math.max(1e-9,hash(i*2+1)),b=hash(i*2+7);return Math.sqrt(-2*Math.log(a))*Math.cos(TAU*b);};
// Reconstruct from the acquired part of k-space. Options: rows (lines acquired so far, centre-out order is not used:
// the scanner fills top to bottom), keep ('full' | 'center' | 'edges'), R (keep every R-th line → aliasing), pi (parallel
// imaging unfolds it, 示意), motion (0–1 random phase per line), noise (relative σ in image units).
export function reconstruct(k,{N=KSPACE_N,rows=N,keep='full',R=1,pi=false,motion=0,noise=0}={}){
  const re=new Float64Array(N*N),im=new Float64Array(N*N),c=N/2,acq=[];
  for(let j=0;j<N;j++){let on=j<rows;const d=Math.abs(j-c);if(keep==='center'&&d>N*.08)on=false;if(R>1&&!pi&&(j%R))on=false;acq.push(on);if(!on)continue;
    const ph=motion?motion*1.1*(hash(j*13+5)-.5)*Math.PI:0,sh=motion?motion*1.6*(hash(j*7+3)-.5):0;
    for(let i=0;i<N;i++){const di=Math.abs(i-c);if((keep==='center'&&di>N*.08)||(keep==='edges'&&di<N*.06&&d<N*.06))continue;const k0=j*N+i,a=ph+TAU*sh*(i-c)/N,cs=Math.cos(a),sn=Math.sin(a);re[k0]=k.re[k0]*cs-k.im[k0]*sn;im[k0]=k.re[k0]*sn+k.im[k0]*cs;
      if(noise){const sig=noise*N;re[k0]+=sig*gauss(k0);im[k0]+=sig*gauss(k0+N*N);}}}
  fft2(re,im,N,true);const out=new Float64Array(N*N);for(let i=0;i<N*N;i++)out[i]=Math.hypot(re[i],im[i])*(R>1&&!pi?R:1);
  return {img:out,acquired:acq.filter(Boolean).length,acq};
}
// Relative SNR against the Vida reference protocol: ∝ B0 · voxel volume · √(lines · averages / R) / g (g-factor 示意).
export function snrRel({B=PUBLIC.B0,N=KSPACE_N,R=1,nex=1}={}){const g=R>1?1+.12*(R-1):1;return (B/PUBLIC.B0)*(KSPACE_N/N)**2*Math.sqrt(N/KSPACE_N*nex/R)/g;}
// Scan time (s) for one 2D stack: TR × phase lines / (echo-train length × R) × averages.
export const scanTime=({TR=500,etl=1,N=256,R=1,nex=1}={})=>TR/1000*Math.ceil(N/R/etl)*nex;

// ---------------- the magnet: 3 main coil pairs + 1 shield pair (示意 design, solved here) ----------------
export const ISO_Y=1.06;   // bore axis height above the floor (m), from the product-photo proportions (推测)
const loopAxis=(a,z0,z)=>MU0*a*a/2/(a*a+(z-z0)**2)**1.5;
const pairAxis=(a,z0,z)=>loopAxis(a,z0,z)+loopAxis(a,-z0,z);
function solveLinear(A,b){const n=b.length,M=A.map((r,i)=>[...r,b[i]]);for(let i=0;i<n;i++){let p=i;for(let k=i+1;k<n;k++)if(Math.abs(M[k][i])>Math.abs(M[p][i]))p=k;[M[i],M[p]]=[M[p],M[i]];
  for(let k=0;k<n;k++)if(k!==i){const f=M[k][i]/M[i][i];for(let j=i;j<=n;j++)M[k][j]-=f*M[i][j];}}return M.map((r,i)=>r[n]/r[i]);}
// Coil pairs: radius a (m), centre ±z (m). Ampere-turns are solved for B(0) = 2.89 T, zero z² and z⁴ terms and zero
// net dipole moment (active shielding). Winding cross-sections follow from a 250 A/mm² engineering current density.
export const COIL_GEOM=Object.freeze([{a:.63,z:.10},{a:.63,z:.33},{a:.63,z:.65},{a:.8,z:.45,shield:true}]);
export const MAGNET=(()=>{const h=.02,co=f=>{const f0=f(0);return [f0,(f(h)-2*f0+f(-h))/(h*h)/2,(f(2*h)-4*f(h)+6*f0-4*f(-h)+f(-2*h))/h**4/24];};
  const M=COIL_GEOM.map(c=>co(z=>pairAxis(c.a,c.z,z)));
  const NI=solveLinear([M.map(m=>m[0]),M.map(m=>m[1]),M.map(m=>m[2]),COIL_GEOM.map(c=>2*Math.PI*c.a*c.a)],[PUBLIC.B0,0,0,0]);
  const J=2.5e8,build=.07,I=450;
  const coils=COIL_GEOM.map((c,i)=>({...c,NI:NI[i],turns:Math.abs(NI[i])/I,width:Math.abs(NI[i])/(J*build),build}));
  return Object.freeze({coils,I,J,build,stored:null});})();
export const axisField=(z,coils=MAGNET.coils)=>coils.reduce((s,c)=>s+c.NI*pairAxis(c.a,c.z,z),0);
export const dipole=(coils=MAGNET.coils)=>coils.reduce((s,c)=>s+2*c.NI*Math.PI*c.a*c.a,0);
export const mainDipole=()=>dipole(MAGNET.coils.filter(c=>!c.shield));
// Peak deviation from B(0) along the axis inside a sphere of diameter d (ppm).
export function homogeneity(d=.5){let m=0;for(let k=0;k<=50;k++){const z=d/2*k/50;m=Math.max(m,Math.abs(axisField(z)/axisField(0)-1));}return m*1e6;}
// Without the shield pair the far field is a dipole: distance (m) at which it falls to B (T) on the axis and at the equator.
export function unshielded(B=5e-4){const m=mainDipole();return {axial:Math.cbrt(MU0*m/(2*Math.PI*B)),radial:Math.cbrt(MU0*m/(4*Math.PI*B)),m};}

// Off-axis field of a circular loop (complete elliptic integrals by AGM); used for field lines.
function ellipKE(m){let a=1,b=Math.sqrt(1-m),c=Math.sqrt(m),sum=c*c/2,pow=.5;for(let i=0;i<20&&Math.abs(c)>1e-15;i++){const an=(a+b)/2;c=(a-b)/2;b=Math.sqrt(a*b);a=an;pow*=2;sum+=pow*c*c;}const K=Math.PI/(2*a);return {K,E:K*(1-sum)};}
export function loopField(a,z0,rho,z,NI=1){const dz=z-z0,Q=(a+rho)**2+dz*dz,m=Math.min(1-1e-12,4*a*rho/Q),{K,E}=ellipKE(m),C=MU0*NI/(2*Math.PI*Math.sqrt(Q)),D=(a-rho)**2+dz*dz;
  const Bz=C*(K+(a*a-rho*rho-dz*dz)/D*E),Br=rho<1e-9?0:C*dz/rho*(-K+(a*a+rho*rho+dz*dz)/D*E);return [Br,Bz];}
export function magnetField(rho,z){let br=0,bz=0;for(const c of MAGNET.coils)for(const s of [1,-1]){const [r1,z1]=loopField(c.a,s*c.z,rho,z,c.NI);br+=r1;bz+=z1;}return [br,bz];}
// Field lines in the (ρ, z) half-plane from seed points near the bore, traced with RK2 until they leave the box.
export function fieldLines(seeds=[.1,.2,.3,.42],{step=.02,max=900,box=[3.2,4.2]}={}){const out=[];
  for(const r0 of seeds)for(const dir of [1,-1]){let p=[r0,0];const pts=[[...p]];for(let i=0;i<max;i++){const f=(q)=>{const [a,b]=magnetField(Math.abs(q[0]),q[1]),l=Math.hypot(a,b)||1;return [a/l*dir,b/l*dir];};
      const k1=f(p),mid=[p[0]+k1[0]*step/2,p[1]+k1[1]*step/2],k2=f(mid);p=[p[0]+k2[0]*step,p[1]+k2[1]*step];pts.push([...p]);
      if(p[0]<0||p[0]>box[0]||Math.abs(p[1])>box[1])break;const inCoil=MAGNET.coils.some(c=>Math.abs(p[0]-c.a-c.build/2)<c.build/2&&Math.abs(Math.abs(p[1])-c.z)<c.width/2);if(inCoil)break;
      if(i>20&&Math.hypot(p[0]-r0,p[1])<step*1.2)break;}
    out.push({r0,dir,pts});}
  return out;}

// ---------------- the fringe field and a steel cylinder (示意 inside the cover) ----------------
// On-axis flux density (mT) vs distance from the isocentre (m): planning-guide contours from 2.02 m outward; inside the
// cover the values are 示意 (2.89 T plateau falling to ≈1.3 T at the front cover).
export const AXIS_B=Object.freeze([[0,2890],[.3,2885],[.6,2520],[.93,1300],...FRINGE.map(([b,,z])=>[z,b])]);
export const RADIAL_B=Object.freeze([[0,2890],[.5,2890],[1.05,600],...FRINGE.map(([b,r])=>[r,b])]);
function logInterp(tab,x){if(x<=tab[0][0])return tab[0][1];for(let i=1;i<tab.length;i++)if(x<=tab[i][0]){const [x0,y0]=tab[i-1],[x1,y1]=tab[i],t=(x-x0)/(x1-x0);return Math.exp(lerp(Math.log(y0),Math.log(y1),t));}
  const [x0,y0]=tab[tab.length-2],[x1,y1]=tab[tab.length-1];return y1*(x1/x)**3*(x>x1?1:Math.exp(Math.log(y0/y1)*0));}
export const fieldAxial=z=>logInterp(AXIS_B,Math.abs(z));     // mT
export const fieldRadial=r=>logInterp(RADIAL_B,Math.abs(r));   // mT
// Contour (radial, axial semi-axes, m) of a flux density level in mT, from the planning table.
export function contour(level){const f=(tab,x)=>{for(let i=1;i<tab.length;i++){const [b0,d0]=tab[i-1],[b1,d1]=tab[i];if(level<=b0&&level>=b1){const t=Math.log(level/b0)/Math.log(b1/b0);return lerp(d0,d1,t);}}return NaN;};
  return {radial:f(FRINGE.map(r=>[r[0],r[1]]),level),axial:f(FRINGE.map(r=>[r[0],r[2]]),level)};}
export const CYL=Object.freeze({kg:5,rho:7850,chi:10,Ms:1.7e6,len:.6,r:.07,grip:300,stop:.62});
export const dBdz=z=>{const h=.005;return (fieldAxial(z+h)-fieldAxial(z-h))/(2*h)*1e-3;};  // T/m (negative going outward)
// Axial pull on a soft-steel cylinder: magnetisation χB/μ0 until it saturates at Ms; F = M·V·|dB/dz| (N, toward the bore).
export function pull(z,c=CYL){const B=fieldAxial(z)*1e-3,M=Math.min(c.chi*B/MU0,c.Ms),V=c.kg/c.rho;return M*V*Math.abs(dBdz(z));}
// The person loses grip where the pull exceeds CYL.grip; the flight is integrated once with a fixed step (deterministic).
export const PROJECTILE=(()=>{let lo=1,hi=4.6;for(let i=0;i<50;i++){const m=(lo+hi)/2;pull(m)>CYL.grip?lo=m:hi=m;}const release=(lo+hi)/2;
  const dt=1e-4,path=[[0,release,0]];let z=release,v=0,t=0;while(z>CYL.stop&&t<3){const a=pull(z)/CYL.kg;v+=a*dt;z-=v*dt;t+=dt;if(Math.round(t/dt)%20===0)path.push([t,z,v]);}path.push([t,Math.max(z,CYL.stop),v]);
  return Object.freeze({release,flight:t,impact:v,path});})();
export function cylinderAt(t){const P=PROJECTILE.path;if(t<=0)return {z:PROJECTILE.release,v:0};if(t>=PROJECTILE.flight)return {z:CYL.stop,v:PROJECTILE.impact};
  let i=1;while(i<P.length-1&&P[i][0]<t)i++;const [t0,z0,v0]=P[i-1],[t1,z1,v1]=P[i],k=(t-t0)/Math.max(1e-9,t1-t0);return {z:lerp(z0,z1,k),v:lerp(v0,v1,k)};}

// ---------------- cryogenics ----------------
export const HELIUM=Object.freeze({fill:1500,liquid:125,boil:4.2,shield:40,tc:9.2,room:293.15}); // L (typical 3 T, 示意); g/L; K
export const heliumGasRatio=(T=HELIUM.room)=>HELIUM.liquid/(101325*4.0026e-3/(8.314462*T)*1000)*1000; // liquid g/L ÷ gas g/L
export const quenchGasM3=(L=HELIUM.fill)=>L*heliumGasRatio()/1000;

// ---------------- gradient coils: wire paths shared by the scene and Biot–Savart ----------------
export const GRAD=Object.freeze({a:.405,shieldA:.45,len:PUBLIC.gradLen/100,Gmax:PUBLIC.gradXQ[0]*1e-3,slew:PUBLIC.gradXQ[1]});
// Z: distributed loops (a Maxwell-like pair spread over several turns), opposite current on each side.
// X / Y: nested saddles (four 120° arcs with axial returns, Golay-style), Y = X rotated by 90°.
export function gradientWires(axis,a=GRAD.a){const W=[],arc=(r,phi0,phi1,z,n=24)=>{const p=[];for(let i=0;i<=n;i++){const f=lerp(phi0,phi1,i/n);p.push([r*Math.cos(f),r*Math.sin(f),z]);}return p;};
  if(axis==='z'){for(const [z,k] of [[.2,1],[.27,1],[.34,1],[.41,1],[.5,.8],[.6,.6]])for(const s of [1,-1]){const pts=arc(a,0,TAU,s*z,48);W.push({pts,I:-s*k});}return W;}
  const rot=axis==='y'?Math.PI/2:0;
  for(const [z1,z2,w] of [[.07,.62,1],[.11,.56,.9],[.15,.5,.8],[.19,.44,.7]])for(const side of [1,-1])for(const s of [1,-1]){const ph=side>0?0:Math.PI,half=60*DEG*(.75+.25*w);
    const a1=arc(a,rot+ph-half,rot+ph+half,s*z1),a2=arc(a,rot+ph+half,rot+ph-half,s*z2);
    W.push({pts:[...a1,...a2,a1[0]],I:side});}
  return W;}
// Biot–Savart for straight segments (per ampere); returns [Bx, By, Bz].
function segB(a,b,p){const r1=[p[0]-a[0],p[1]-a[1],p[2]-a[2]],r2=[p[0]-b[0],p[1]-b[1],p[2]-b[2]],l=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];
  const cx=r1[1]*r2[2]-r1[2]*r2[1],cy=r1[2]*r2[0]-r1[0]*r2[2],cz=r1[0]*r2[1]-r1[1]*r2[0],c2=cx*cx+cy*cy+cz*cz;if(c2<1e-14)return [0,0,0];
  const n1=Math.hypot(...r1),n2=Math.hypot(...r2),k=MU0/(4*Math.PI)/c2*((l[0]*r1[0]+l[1]*r1[1]+l[2]*r1[2])/n1-(l[0]*r2[0]+l[1]*r2[1]+l[2]*r2[2])/n2);return [cx*k,cy*k,cz*k];}
export function wireField(wires,p){let B=[0,0,0];for(const w of wires)for(let i=1;i<w.pts.length;i++){const d=segB(w.pts[i-1],w.pts[i],p);B[0]+=d[0]*w.I;B[1]+=d[1]*w.I;B[2]+=d[2]*w.I;}return B;}
const WIRES={x:gradientWires('x'),y:gradientWires('y'),z:gradientWires('z')};
// Bz gradient per ampere at the isocentre, and the current that reaches Gmax.
export const gradPerAmp=axis=>{const h=.01,P=q=>wireField(WIRES[axis],q)[2],d=axis==='x'?[h,0,0]:axis==='y'?[0,h,0]:[0,0,h];return (P(d)-P(d.map(v=>-v)))/(2*h);};
export const GRAD_I=Object.freeze(Object.fromEntries(['x','y','z'].map(k=>[k,GRAD.Gmax/Math.abs(gradPerAmp(k))])));
export const gradBz=(axis,p,G=GRAD.Gmax)=>wireField(WIRES[axis],p)[2]*Math.sign(gradPerAmp(axis))*G/Math.abs(gradPerAmp(axis));
// Ideal linear encoding (what the arrows show): offset frequency at position r along the axis (kHz).
export const encodeKHz=(x,G=GRAD.Gmax)=>PUBLIC.gammaBar*1e3*G*x;
export const rampTime=(G=GRAD.Gmax,slew=GRAD.slew)=>G/slew*1e3;   // ms
// Lorentz force per metre on a conductor carrying I in B0 (N/m).
export const lorentz=(I=GRAD_I.x,B=PUBLIC.B0)=>I*B;

// RF body coil: 16-rung birdcage (示意 size); rung currents follow cos(φ − ωt) for a circularly polarised B1.
export const RF=Object.freeze({rungs:16,r:.372,len:.62,shieldR:.392});
export const rungCurrent=(k,phase)=>Math.cos(TAU*k/RF.rungs-phase);

// ---------------- geometry (metres; bore along z, patient end +z, isocentre at (0, ISO_Y, 0)) ----------------
export const GEO=Object.freeze({
  cover:{w:2.30,h:2.17,len:PUBLIC.sysLen/100,ring:1.96,funnelF:.56,funnelR:.46},
  liner:{r:PUBLIC.bore/200,t:.008,len:1.8},
  rf:{r:RF.r,len:RF.len,shield:RF.shieldR},
  grad:{ri:.395,ro:PUBLIC.gradOD/200,len:PUBLIC.gradLen/100},
  shim:{r:.425,trays:24,len:1.45,w:.05,t:.016},
  vacuum:{ri:.47,ro:.985,len:PUBLIC.magnetLen/100,wall:.012},
  thermal:{ri:.5,ro:.94,len:1.62,wall:.006},
  helium:{ri:.53,ro:.905,len:1.54,wall:.01,level:.82},
  former:{r:.6,len:1.5},
  turret:{z:-.5,r:.13,top:1.06},
  feet:{x:.62,z:.52}
});
export const TABLE=Object.freeze({len:PUBLIC.tableL/100,topLen:2.08,topW:.5,docked:ISO_Y-.17,low:.56,z0:GEO.cover.len/2+.06,baseLen:1.55,baseW:.62});
// Outer corners of the tabletop cross-section (x, y from the top surface) as scanner.js draws it: slab, rails, mattress.
export const TABLE_SECTION=Object.freeze([[.25,-.06],[.25,-.012],[.215,-.09],[.185,-.09],[.23,.03],[.2,.03]]);
export const PATIENT=Object.freeze({height:1.75,crownMargin:.04,headR:.1});
// Patient head centre (world z) for a tabletop slide s (m): the head sits near the magnet end of the tabletop.
export const headZ=s=>TABLE.z0+PATIENT.crownMargin+PATIENT.headR+.02-s;
export const SLIDE_ISO=headZ(0);          // slide that puts the head at the isocentre
export const MICRO=Object.freeze({pos:[0,ISO_Y,-60],n:[7,4,7],pitch:.42});
export const CMP=Object.freeze({x:[-4.3,-1.6,1.25,4.3],z:-30});

// ---------------- parts ----------------
export const SYSTEMS={
  cover:{n:'01',group:'magnet',title:tr('外罩与操作面板'),tag:tr('外形 · 有依据'),en:'COVERS + SELECT&GO',text:tr('白色外罩从头到尾 186 cm，前脸是一个大圆盘和喇叭口。孔洞两侧上方各有一块 Select&GO 触摸屏，旁边是圆形的转轮：技师在病人身边就能定位、启动扫描。左下方的橙色标签写着 MAGNETOM Vida。'),basis:tr('186 cm、70 cm 孔径按 Siemens 产品页；屏幕、转轮、标签位置按官方产品照；外罩宽高按运输尺寸与照片比例估算。')},
  vacuum:{n:'02',group:'magnet',title:tr('真空容器'),tag:tr('低温恒温器 · 推测'),en:'OUTER VACUUM CHAMBER',text:tr('外罩里面是一个不锈钢的“保温瓶”：外壁在室温，里面抽成真空，挡住空气传热。磁体本身长 172 cm、装机重 7,250 kg，靠四只支脚压在地上。'),basis:tr('172 cm、7,250 kg、四只支脚与各自载荷按 Siemens 规划资料；壁厚与半径为推测。')},
  thermal:{n:'03',group:'magnet',title:tr('热屏蔽'),tag:tr('约 40 K · 推测'),en:'THERMAL SHIELD',text:tr('真空里还套着一层铝制热屏蔽，外面裹多层镀铝薄膜。冷头的第一级把它冷到约 40 K，挡住从室温壁辐射进来的热量，让里面的液氦几乎不蒸发。'),basis:tr('热屏蔽、多层隔热和两级冷头为超导 MRI 磁体的通用设计（专利与教材）；温度与尺寸为推测。')},
  helium:{n:'04',group:'magnet',title:tr('液氦容器'),tag:tr('4.2 K · 有依据'),en:'HELIUM VESSEL',text:tr('最里面的不锈钢罐泡着液氦，温度 4.2 K（−269 °C）。Vida 是“零液氦挥发”磁体：冷头把蒸发的氦气重新冷凝回去，正常使用不用补氦；Siemens 说一生能省下多达 1,300 升。'),basis:tr('零挥发与 1,300 L 按 Siemens 环境产品声明；4.2 K 为液氦沸点；罐体尺寸与液位为推测。')},
  coils:{n:'05',group:'magnet',title:tr('超导主线圈'),tag:tr('示意设计 · 本页求解'),en:'SUPERCONDUCTING COILS',text:tr('六个铌钛线圈绕在同一个骨架上，电流永远在里面转圈、不需要电源；外圈两个反向的屏蔽线圈把杂散磁场“收”回来。本页按 2.89 T、中心均匀、总磁矩为零三个条件解出每个线圈的安匝数。'),basis:tr('“6 + 2”的主线圈加屏蔽线圈、铌钛超导与持续电流为通用设计；线圈位置、半径和安匝数是本页按物理条件求解的示意，不是 Siemens 图纸。')},
  cold:{n:'06',group:'magnet',title:tr('冷头与服务塔'),tag:tr('有依据 · 位置推测'),en:'COLD HEAD + TURRET',text:tr('磁体顶部后方立着冷头，接着压缩机的两根软管：它像冰箱一样日夜工作，待机时由 EcoPower 关掉以省电。旁边的失超管通到楼外，万一失超，蒸发的氦气从这里排走。'),basis:tr('冷头、EcoPower 待机关闭、失超管按 Siemens 产品页与规划资料；位置与形状为推测。')},
  gradient:{n:'07',group:'bore',title:tr('梯度线圈'),tag:tr('有依据 · 绕组示意'),en:'GRADIENT COIL',text:tr('一个 1,030 kg 的环氧树脂圆筒，外径 92 cm、长 175 cm，里面灌着 X、Y、Z 三套铜绕组和外层的屏蔽绕组，内部通水冷却。它能在 0.23 毫秒内把磁场“拧斜”到 45 mT/m——扫描时咚咚的响声就是它在 3 T 磁场里被洛伦兹力推动。'),basis:tr('重量、外径、长度按 Siemens 规划资料；45/200 按产品页；绕组形状按马克斯韦对与 Golay 鞍形线圈示意。')},
  shim:{n:'08',group:'bore',title:tr('匀场片托盘'),tag:tr('被动匀场 · 推测'),en:'PASSIVE SHIM TRAYS',text:tr('梯度线圈里插着一圈细长托盘，装上不同数量的小铁片，抵消建筑钢筋和磁体制造误差带来的不均匀；扫描前还会用梯度线圈和匀场线圈再做一次“主动匀场”。'),basis:tr('被动 + 主动匀场按 Siemens 产品页；托盘数量与位置为推测。')},
  rf:{n:'09',group:'bore',title:tr('射频体线圈'),tag:tr('鸟笼 · 示意'),en:'RF BODY COIL',text:tr('紧贴孔洞的“鸟笼”：两个端环之间 16 根铜条，按顺序通电就产生一个以 123.2 MHz 旋转的磁场 B1，把氢原子推倒。外面一层铜屏蔽把它和梯度线圈隔开。'),basis:tr('体线圈发射为通用设计；123.2 MHz 由 2.89 T 算出；铜条数与长度为示意。')},
  liner:{n:'10',group:'bore',title:tr('孔洞内衬与照明'),tag:tr('外形 · 有依据'),en:'BORE LINER',text:tr('病人看到的只是一根 70 cm 宽的白色管子：前后两个喇叭口，顶上有灯和通风。它挡住了后面所有线圈，也挡住了它们的热。'),basis:tr('70 cm 孔径按 Siemens；内衬形状按官方产品照。')},
  table:{n:'11',group:'bore',title:tr('可移动检查床'),tag:tr('有依据'),en:'DOCKABLE TABLE',text:tr('BioMatrix 检查床可以从磁体上拔下来推走：长 247 cm、重 270 kg，底座里有电动助力 eDrive。病人在门外躺好，推进来一插就能扫描。'),basis:tr('247 cm、76 cm、109 cm、270 kg 按 Siemens 规划资料；外形按官方产品照；升降高度为推测。')},
  headcoil:{n:'12',group:'bore',title:tr('头颈线圈'),tag:tr('有依据 · 外形示意'),en:'HEAD/NECK 20',text:tr('真正“听”信号的是贴在身上的接收线圈：头颈线圈里有 20 个小天线，各自接一个通道，靠得越近信号越强；多个通道还能拿来做并行成像、缩短扫描时间。'),basis:tr('BioMatrix Head/Neck 20 与 64 通道按 Siemens 产品页；外形按产品照示意。')}
};
export const MAGNET_KEYS=['cover','vacuum','thermal','helium','coils','cold'],BORE_KEYS=['gradient','shim','rf','liner','table','headcoil'];
// Exploded-view offsets: [dx, dy, dz] at full explode (telescoping along the bore so every layer stays visible).
export const EXPLODE=Object.freeze({cover:[0,0,-1.9],vacuum:[0,0,-1.25],thermal:[0,0,-.82],helium:[0,0,-.42],coils:[0,0,-.05],cold:[0,.85,-1.25],
  gradient:[0,0,1.1],shim:[0,0,1.65],rf:[0,0,2.25],liner:[0,0,2.9],table:[-1.75,0,1.0],headcoil:[0,.45,0]});

// ---------------- modes ----------------
export const MODES={
  scan:{title:tr('一次扫描'),en:'SCAN',duration:24,cuts:[.08,.22,.36,.5,.64,.86],
    phases:[tr('MAGNETOM Vida：磁场一直开着'),tr('病人躺好，戴上头线圈'),tr('检查床把头送到磁场中心'),tr('射频脉冲：让氢原子倒下'),tr('梯度线圈敲响：给每个位置编号'),tr('回波一行行填满 k 空间'),tr('傅里叶变换：图像出来了')],
    text:tr('一次头部扫描从头到尾：病人躺上可移动检查床、戴上头线圈，检查床把头送进孔洞中心；射频线圈发出 123.2 MHz 的脉冲，梯度线圈咚咚作响，接收线圈收到的回波一行行填进 k 空间，最后一次傅里叶变换变成图像。')},
  magnet:{title:tr('拆开磁体'),en:'MAGNET',duration:16,cuts:[.1,.26,.44,.6,.78],
    phases:[tr('一台 7.35 吨的白色“甜甜圈”'),tr('外罩拆下'),tr('孔洞里：内衬、射频线圈、匀场片、梯度线圈'),tr('真空容器与热屏蔽'),tr('液氦里的超导线圈'),tr('全部部件')],
    text:tr('从外到里一层套一层：外罩、真空容器、热屏蔽、液氦容器、超导线圈；孔洞里面是梯度线圈、匀场片、射频体线圈和内衬。所有层沿着孔洞轴线拉开，点击部件看说明，或者剖开一半看截面。')},
  coils:{title:tr('三套线圈'),en:'COILS',duration:18,cuts:[.14,.3,.46,.62,.8],
    phases:[tr('主磁场 B0：处处 2.89 T'),tr('Z 梯度：脚这头强、头那头弱'),tr('X 梯度：左右不一样'),tr('Y 梯度：上下不一样'),tr('射频鸟笼：16 根铜条轮流通电'),tr('一次扫描：三组梯度轮流开关')],
    text:tr('主磁场让整个孔洞处处一样强；梯度线圈叠加一个随位置线性变化的小磁场，让每个位置的共振频率都不一样；射频体线圈产生旋转的 B1 场推倒氢原子。箭头长度是真实磁场的放大示意，由同一套线圈模型算出。')},
  spin:{title:tr('质子与共振'),en:'SPIN',duration:20,cuts:[.12,.28,.42,.6,.8],
    phases:[tr('没有磁场：每个氢核的方向都是乱的'),tr('进入 2.89 T：绕着磁场进动'),tr('射频 90° 脉冲：磁化倒下'),tr('在平面里转：线圈里感应出信号'),tr('T2：大家步调不再一致'),tr('T1：磁化重新立起来')],
    text:tr('人体里的氢原子核像一个个小磁针。在 2.89 T 里，它们以每秒 1.232 亿圈的频率绕磁场进动，顺着磁场的只比逆着的多百万分之十。射频脉冲把这一点点净磁化推倒，它在平面里旋转、在线圈里感应出电压，再按 T1、T2 两个时间常数恢复——不同组织恢复得不一样，这就是图像的对比度。')},
  kspace:{title:tr('从回波到图像'),en:'K-SPACE',duration:20,cuts:[.14,.3,.46,.82],
    phases:[tr('选一层：Z 梯度 + 射频脉冲'),tr('相位编码：Y 梯度拧一下'),tr('频率编码：X 梯度下读出回波'),tr('一行一行填满 k 空间'),tr('二维傅里叶变换：图像')],
    text:tr('一次只激发一层：射频脉冲只和这层的频率共振。每次重复先用 Y 梯度给各行一个不同的相位，再在 X 梯度下读出回波——每个回波是 k 空间的一行。中心的几行决定明暗，边上的几行决定细节；填满之后做一次二维傅里叶变换，就得到图像。')},
  safety:{title:tr('磁场与安全'),en:'SAFETY',duration:24,cuts:[.12,.28,.44,.62,.8],
    phases:[tr('磁场从不关机'),tr('等磁场线：0.5 mT 以外才算安全'),tr('如果没有屏蔽线圈'),tr('一只钢瓶慢慢靠近'),tr('飞进孔洞'),tr('冷头、液氦与失超管')],
    text:tr('超导磁体的电流不停，磁场 24 小时都在。Siemens 规划资料给出了每条等磁场线离中心多远：0.5 mT（心脏起搏器限值）沿轴向 4.65 米、径向 2.65 米。屏蔽线圈把它压得这么小；铁磁性物品一旦越过某个距离，吸力会在一米内暴涨几十倍。')},
  compare:{title:tr('同类对比'),en:'COMPARE',duration:10,cuts:[.35,.7],
    phases:[tr('同一比例：四台 MAGNETOM'),tr('场强越高，频率越高、信号越强'),tr('人站在旁边')],
    text:tr('从 0.55 T 的 Free.Max 到 7 T 的 Terra：场强翻倍，共振频率和信号都跟着翻倍，但磁体更长更重、射频加热更难控制。Vida 的 3 T 是临床高端的主力。')}
};
export const MODE_KEYS=Object.keys(MODES);
// The scan run: a T2-weighted turbo spin echo head slice (示意 protocol on published hardware).
export const RUN=Object.freeze({preset:'t2',N:KSPACE_N});

// Pulse-sequence activity at time τ within one TR (fractions): RF, slice, phase, read and the echo.
export function seqAt(u){u=frac(u);const box=(a,b)=>u>=a&&u<b?1:0,lobe=(a,b)=>u>=a&&u<b?Math.sin(Math.PI*(u-a)/(b-a)):0;
  return {rf:lobe(.02,.1)+.6*lobe(.3,.36),gz:box(.02,.1)-.5*box(.1,.14)+box(.3,.36),gy:box(.14,.2)*(1-2*hash(Math.floor(u*1e3))),gx:-.5*box(.14,.2)+box(.48,.68),echo:lobe(.5,.66)};}
// Sound level (dB(A)) during a sequence: the EPD basic and full-load values bracket the gradient duty (示意 mapping).
export const noiseDb=g=>g<=0?PUBLIC.noiseBasic:PUBLIC.noiseBasic+(PUBLIC.noiseFull-PUBLIC.noiseBasic)*Math.pow(clamp(g),.25);

// Time after the 90° pulse (ms) in the spin mode: the screen slows down unevenly so the FID, T2 and T1 all fit.
export const SPIN_T=Object.freeze([[.42,0],[.6,20],[.8,250],[1,4000]]);
export function spinTime(p){if(p<SPIN_T[0][0])return 0;for(let i=1;i<SPIN_T.length;i++)if(p<=SPIN_T[i][0]){const [a,ta]=SPIN_T[i-1],[b,tb]=SPIN_T[i];return lerp(ta,tb,(p-a)/(b-a));}return SPIN_T[SPIN_T.length-1][1];}

export function sample(mode,p){
  p=clamp(p);const m=MODES[mode],t=p*m.duration,phase=phaseAt(p,m.cuts),s={mode,p,t,phase};
  if(mode==='scan'){const lift=smooth(.1,.18,p),coil=smooth(.16,.22,p),slide=SLIDE_ISO*smooth(.24,.35,p),rf=smooth(.36,.38,p),grad=smooth(.5,.52,p),rows=Math.round(KSPACE_N*smooth(.64,.85,p)),recon=smooth(.86,.95,p);
    const run=smooth(.36,.86,p)*(1-smooth(.86,.88,p)),seqU=frac(t*1.6),sq=run>0?seqAt(seqU):{rf:0,gz:0,gy:0,gx:0,echo:0},g=p<.5?0:Math.max(Math.abs(sq.gx),Math.abs(sq.gy),Math.abs(sq.gz))*run;
    return {...s,tableY:lerp(TABLE.low,TABLE.docked,lift),coil,slide,rf:rf*run,grad:grad*run,seq:sq,rows,recon,noise:noiseDb(g*grad),power:p<.36?PUBLIC.powerReady:lerp(PUBLIC.powerReady,PUBLIC.powerScan,run),headZ:headZ(slide)};}
  if(mode==='magnet'){const cover=smooth(.1,.24,p),inner=smooth(.26,.42,p),outer=smooth(.44,.58,p),core=smooth(.6,.74,p);
    return {...s,cover,inner,outer,core,labels:smooth(.8,.92,p),explode:Math.max(cover,inner,outer,core)};}
  if(mode==='coils'){const axis=phase===1?'z':phase===2?'x':phase===3?'y':null,on=phase>=1&&phase<=3?smooth(m.cuts[phase-1]+.02,m.cuts[phase-1]+.06,p):0;
    return {...s,axis,G:on,b0:smooth(0,.06,p),rf:phase===4?smooth(.62,.66,p):0,seq:phase===5?seqAt(t*.8):null,spin:t*2.2};}
  if(mode==='spin'){const field=smooth(.12,.22,p),tip=smooth(.28,.38,p),tms=spinTime(p),b=bloch(tms,TISSUES.wm),dephase=smooth(.6,.75,p);
    const mz=p<.42?Math.cos(tip*Math.PI/2):b.mz,mxy=p<.42?Math.sin(tip*Math.PI/2):b.mxy;return {...s,field,tip,mz,mxy,tms,dephase,precess:t*.9,precessRate:.9*m.duration,signal:p>=.42?mxy:0};}
  if(mode==='kspace'){const rows=Math.round(KSPACE_N*smooth(.46,.8,p));return {...s,slice:smooth(0,.1,p),pe:smooth(.14,.22,p),ro:smooth(.3,.38,p),rows,recon:smooth(.84,.95,p),seq:seqAt(t*1.2)};}
  if(mode==='safety'){const carry=smooth(.44,.6,p),zc=lerp(4.4,PROJECTILE.release,carry),fly=smooth(.62,.7,p),ft=fly*PROJECTILE.flight,cyl=p<.62?{z:zc,v:0}:cylinderAt(ft);
    return {...s,shells:smooth(.12,.24,p),noShield:smooth(.28,.36,p)*(1-smooth(.42,.46,p)),carry,cylZ:cyl.z,cylV:cyl.v,pull:pull(cyl.z),field:fieldAxial(cyl.z),flying:p>=.62&&p<.8,show:smooth(.42,.46,p)*(1-smooth(.78,.82,p)),cryo:smooth(.8,.88,p),vent:smooth(.9,1,p)};}
  return {...s,rise:smooth(0,.25,p),bars:smooth(.35,.6,p),person:smooth(.7,.85,p)};
}

// Comparison line-up.
export const DEVICES=Object.freeze([
  {id:'freemax',name:'MAGNETOM Free.Max',B:PUBLIC.freeMax.B,bore:PUBLIC.freeMax.bore,len:PUBLIC.freeMax.len,kg:PUBLIC.freeMax.kg,he:tr('0.7 L，密封无失超管'),h:1.95,w:2.0,basis:tr('Siemens：80 cm 孔径、165 cm、< 3.2 t、0.7 L 液氦')},
  {id:'sola',name:'MAGNETOM Sola',B:PUBLIC.sola.B,bore:PUBLIC.sola.bore,len:PUBLIC.sola.len,kg:PUBLIC.sola.kg,he:tr('零挥发'),h:2.05,w:2.2,basis:tr('Siemens：1.5 T、70 cm、157 cm、4.2 t')},
  {id:'vida',name:'MAGNETOM Vida',B:PUBLIC.B0nom,bore:PUBLIC.bore,len:PUBLIC.sysLen,kg:PUBLIC.sysKg,he:tr('零挥发'),h:GEO.cover.h,w:GEO.cover.w,basis:tr('本页原型：3 T、70 cm、186 cm、7.35 t')},
  {id:'terra',name:'MAGNETOM Terra',B:PUBLIC.terra.B,bore:PUBLIC.terra.bore,len:PUBLIC.terra.len,kg:PUBLIC.terra.kg,he:tr('零挥发'),h:2.6,w:2.6,basis:tr('Siemens：7 T、60 cm、297 cm、< 25 t（磁体约 17 t）')}
]);
// Lab presets.
export const KS_PRESETS=Object.freeze({full:{keep:'full',R:1,pi:false,motion:0,N:128,B:2.894},center:{keep:'center',R:1,pi:false,motion:0,N:128,B:2.894},edges:{keep:'edges',R:1,pi:false,motion:0,N:128,B:2.894},
  alias:{keep:'full',R:2,pi:false,motion:0,N:128,B:2.894},pi:{keep:'full',R:2,pi:true,motion:0,N:128,B:2.894},motion:{keep:'full',R:1,pi:false,motion:.5,N:128,B:2.894},low:{keep:'full',R:1,pi:false,motion:0,N:128,B:.55}});
