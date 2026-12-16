import { tr } from './i18n.js';
// Pure model for the Helion Polaris case: public figures, machine geometry, the pulse (two FRCs → merge → adiabatic
// compression → fusion → expansion), Bosch–Hale reactivities, the energy book and every mode's sample().
// No Three.js or DOM — scene, readouts, labs and tests all call these.
// Frame: metres, y up, machine axis along x at height AXIS_Y, centre at x = 0. Pulse time in microseconds.
export const TAU=Math.PI*2, DEG=Math.PI/180, MU0=4e-7*Math.PI, QE=1.602176634e-19, KEV=1.602176634e-16, MD=3.3435838e-27;
export const KEV_TO_MC=11.604518;                        // 1 keV = 11.60 million K
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const phaseAt=(p,cuts)=>{let i=0;while(i<cuts.length&&p>=cuts[i])i++;return i;};
export const hash=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};

// ---------------- public figures (each traced in REFERENCES.md) ----------------
export const PUBLIC=Object.freeze({
  generation:7, length:19, bankMJ:50, capacitors:10000, peakGW:500, peakT:15, diagnostics:3800,
  tiKeV:13, tiMC:150, speedMph:1e6, recoveryGoal:.95, recoveryKirtley:.85,
  mergedMC:[10,20], d3heMC:[200,600],
  shield:{floor:.9144,wall:1.524,roof:.7112}, buildingM2:2787,
  trenta:{L:15,B:8,MJ:10,MC:100,diag:1100,pulses:10000,n:3e22},
  orion:{MW:50,first:2028}
});
export const V_FRC=PUBLIC.speedMph*1609.344/3600/1000;   // km/s, 447

// ---------------- machine geometry (lengths add up to the public 19 m; radii and coil counts are 示意) ----------------
export const AXIS_Y=1.9;
export const GEO=Object.freeze({half:9.5,comp:1.2,accel:4.4,form:7.0,tubeC:.19,tubeF:.42,wall:.02,gap:.03,
  chamberR:.62,plateR:.72,windowR:.285,ports:12,x0:5.7});
// Inner radius of the quartz tube: wide formation ends, narrow waist (the "hourglass").
export function tubeR(x){const a=Math.abs(x);return a<=GEO.comp?GEO.tubeC:a>=GEO.accel?GEO.tubeF:lerp(GEO.tubeC,GEO.tubeF,smooth(GEO.comp,GEO.accel,a));}
export const coilR=x=>tubeR(x)+GEO.wall+GEO.gap;         // coil bore radius
export const COILS=Object.freeze((()=>{const out=[];
  const run=(sec,n,a,b,thick,fill)=>{const pitch=(b-a)/n;for(const side of sec==='comp'?[0]:[-1,1])for(let i=0;i<n;i++){const xx=a+pitch*(i+.5),x=side?side*xx:xx;out.push({sec,side:side||Math.sign(x),i,x,pitch,r:coilR(x),w:pitch*fill,t:thick});}};
  run('form',10,GEO.accel,GEO.form,.055,.5);run('accel',12,GEO.comp,GEO.accel,.065,.52);run('comp',12,-GEO.comp,GEO.comp,.17,.8);
  return out.sort((p,q)=>p.x-q.x).map((c,k)=>Object.freeze({...c,k}));})());
export const COUNT=Object.freeze({form:20,accel:24,comp:12,total:COILS.length});

// ---------------- plasma physics ----------------
export const magPressure=B=>B*B/(2*MU0);                 // Pa = J/m³
export const V_BORE=Math.PI*coilR(0)**2*2*GEO.comp;      // m³ filled by the compression coils
export const fieldMJ=B=>magPressure(B)*V_BORE/1e6;
export const thermal=v=>MD*(v*1000)**2/3/KEV;            // Ti+Te (keV) if a deuteron's ½mv² becomes 3/2(Ti+Te)
export const kinetic=v=>.5*MD*(v*1000)**2/KEV;           // keV per deuteron
export const T_FORM=.32;                                 // keV, Ti+Te right after formation (示意)
export const RATIO0=4;                                   // Ti/Te kept through the reference pulse (示意; Trenta: Ti > 8, Te > 1 keV)
export const mergedT=(v=V_FRC)=>T_FORM+thermal(v);
// Spencer, Tuszewski & Linford adiabatic scaling, γ = 5/3, flux-profile index ε = 0.25 (arXiv 2406.07076, table 1).
export const EPS=.25, B0=1, XS0=.75, L0=2.2;
export const betaOf=xs=>1-xs*xs/2;
export function compress(B,T0=mergedT()){const q=Math.max(1e-6,B/B0),r=Math.pow(q,-1/(3+EPS)),xs=XS0*r,b=betaOf(xs),bq=b/betaOf(XS0);
  const T=T0*Math.pow(r,-4*(3+EPS)/5)*Math.pow(bq,2*(1-EPS)/5),l=L0*Math.pow(r,2*(4+3*EPS)/5)*Math.pow(bq,-(3+2*EPS)/5);
  const n0=magPressure(B0)/(T0*KEV),n=n0*Math.pow(r,-6*(3+EPS)/5)*Math.pow(bq,-2*(1-EPS)/5),rs=xs*coilR(0);
  return {B,xs,beta:b,T,n,l,rs,V:2/3*Math.PI*rs*rs*l};}  // T = Ti+Te in keV, n = peak ions/m³, V = ellipsoid
// Bosch & Hale 1992 thermal reactivity, m³/s, T in keV.
const BH={
  dt:{bg:34.3827,m:1124656,c:[1.17302e-9,1.51361e-2,7.51886e-2,4.60643e-3,1.35e-2,-1.0675e-4,1.366e-5]},
  d3he:{bg:68.7508,m:1124572,c:[5.51036e-10,6.41918e-3,-2.02896e-3,-1.9108e-5,1.35776e-4,0,0]},
  ddn:{bg:31.397,m:937814,c:[5.4336e-12,5.85778e-3,7.68222e-3,0,-2.964e-6,0,0]},
  ddp:{bg:31.397,m:937814,c:[5.65718e-12,3.41267e-3,1.99167e-3,0,1.0506e-5,0,0]}};
export function reactivity(k,T){if(T<=.15)return 0;const {bg,m,c}=BH[k],[c1,c2,c3,c4,c5,c6,c7]=c;
  const th=T/(1-T*(c2+T*(c4+T*c6))/(1+T*(c3+T*(c5+T*c7)))),xi=Math.cbrt(bg*bg/(4*th));
  return c1*th*Math.sqrt(xi/(m*T**3))*Math.exp(-3*xi)*1e-6;}
export const E_MEV=Object.freeze({dt:17.59,dtn:14.1,dta:3.5,ddn:3.27,ddnn:2.45,ddp:4.03,d3he:18.35,d3hep:14.7,d3hea:3.6});
export const FUELS=Object.freeze({
  dd:{title:'D-D',ze:1,zeff:1}, dt:{title:'D-T',ze:1,zeff:1}, d3he:{title:'D-³He',ze:1.5,zeff:5/3}});
// Fusion power density (W/m³) and the part carried by neutrons, for ion density ni (50:50 mixes) and Ti in keV.
export function fusionPower(fuel,ni,Ti){const MeV=QE*1e6,dd=(nd)=>{const rn=.5*nd*nd*reactivity('ddn',Ti),rp=.5*nd*nd*reactivity('ddp',Ti);return {p:(rn*E_MEV.ddn+rp*E_MEV.ddp)*MeV,n:rn*E_MEV.ddnn*MeV,rate:rn};};
  if(fuel==='dd'){const a=dd(ni);return {total:a.p,neutron:a.n,nRate:a.rate};}
  const side=dd(ni/2),k=fuel==='dt'?'dt':'d3he',r=ni*ni/4*reactivity(k,Ti);
  return fuel==='dt'?{total:r*E_MEV.dt*MeV+side.p,neutron:r*E_MEV.dtn*MeV+side.n,nRate:r+side.rate}
    :{total:r*E_MEV.d3he*MeV+side.p,neutron:side.n,nRate:side.rate};}
// Ion–electron temperature equilibration rate (NRL formulary, deuterium ions), 1/s; T in keV, ni in m⁻³.
export function equilibration(ni,Ti,Te,ze=1){const mi=MD*1000,me=9.10938e-28,lnL=15;return 1.8e-19*Math.sqrt(mi*me)*ze*ze*ni*1e-6*lnL/Math.pow(mi*Te*1000+me*Ti*1000,1.5);}
export const bremsstrahlung=(ne,Te,zeff)=>5.35e-37*ne*ne*zeff*Math.sqrt(Math.max(0,Te)); // W/m³, Te in keV

// ---------------- laboratory 1: compression and fusion ----------------
// Pressure balance n_i T_i + n_e T_e = B²/2μ₀; hold for `tau` µs while ions pass heat to the electrons.
export function compressionLab({B=15,v=V_FRC,ratio=RATIO0,fuel='dd',tau=100,equil=true}={}){
  const T0=mergedT(v),c=compress(B,T0),F=FUELS[fuel],p=magPressure(B),sum=c.T;           // sum = Ti + Te
  let Ti=sum*ratio/(1+ratio),Te=sum/(1+ratio);const ti0=Ti,te0=Te;
  const dens=(a,b)=>p/((a+F.ze*b)*KEV);const N=400,dt=tau*1e-6/N,av=c.beta;let fus=0,neu=0,nN=0,brem=0;const trace=[[0,Ti,Te]];
  for(let i=0;i<N;i++){const ni=dens(Ti,Te)*av,f=fusionPower(fuel,ni,Ti);fus+=f.total*dt;neu+=f.neutron*dt;nN+=f.nRate*dt;brem+=bremsstrahlung(ni*F.ze,Te,F.zeff)*dt;
    if(equil){const nu=equilibration(ni,Ti,Te,F.ze),avg=(Ti+F.ze*Te)/(1+F.ze),d=(Ti-avg)*Math.exp(-nu*(1+1/F.ze)*dt);Ti=avg+d;Te=avg-d/F.ze;}
    if(i%20===19)trace.push([(i+1)*tau/N,Ti,Te]);}
  return {B,v,ratio,fuel,tau,T0,ti0,te0,ti1:Ti,te1:Te,n:dens(ti0,te0),V:c.V,rs:c.rs,l:c.l,xs:c.xs,beta:c.beta,fusMJ:fus*c.V/1e6,neutMJ:neu*c.V/1e6,bremMJ:brem*c.V/1e6,
    neutrons:nN*c.V,fracN:fus?neu/fus:0,fieldMJ:fieldMJ(B),plasmaMJ:1.5*p*av*c.V/1e6,overBank:fieldMJ(B)>PUBLIC.bankMJ,tauEq:1e6/equilibration(dens(ti0,te0)*av,ti0,te0,F.ze),trace};}

// ---------------- laboratory 2: the energy book of one pulse ----------------
// Everything not recovered is lost; charged fusion products push on the field and are recovered with the same efficiency.
export const CHARGED=Object.freeze({dt:.2,dd:.66,d3he:.95});
export const NEED=Object.freeze({steam:.4});
export function energyBook({bank=PUBLIC.bankMJ,eta=PUBLIC.recoveryGoal,fus=0,fuel='d3he',hz=1}={}){
  const ch=CHARGED[fuel],loss=bank*(1-eta),gain=fus*ch*eta,back=bank*eta+gain,net=back-bank;
  const need=loss/(ch*eta),steamNeed=bank/NEED.steam;   // without recovery the whole bank must be remade from heat at 40 %
  return {bank,eta,fus,fuel,hz,charged:fus*ch,neutron:fus*(1-ch),loss,back,net,need,steamNeed,MW:net*hz};}

// ---------------- laboratory 3: trigger timing ----------------
// The side that fires `dt` ns late arrives late; the two FRCs then meet off-centre by v·dt/2.
export function timingLab({dtNs=0,v=V_FRC}={}){const shift=v*1000*dtNs*1e-9/2,frac=shift/GEO.comp;return {dtNs,v,shiftMm:shift*1000,frac,ok:Math.abs(shift)<L0/20,inside:Math.abs(shift)<GEO.comp-L0/4};}

// ---------------- the reference pulse (µs; event times 示意, speed and field public) ----------------
export const FORM_L=1.6,FORM_R=.3,ACC_D=3.4;
export const TIMES=Object.freeze((()=>{const form=14,acc=2*ACC_D/(V_FRC*1e-3),coast=(GEO.x0-FORM_L/2-ACC_D)/(V_FRC*1e-3),meet=form+acc+coast,merged=meet+10,peak=merged+150,hold=peak+100,back=hold+150;
  return {form,accEnd:form+acc,meet,merged,peak,hold,back,end:back+40};})());
// Distance of each FRC centre from the midplane.
export function frcX(t){const T=TIMES,a=V_FRC*1e-3/(T.accEnd-T.form);if(t<=T.form)return GEO.x0;if(t<=T.accEnd)return GEO.x0-.5*a*(t-T.form)**2;
  if(t<=T.meet)return GEO.x0-ACC_D-V_FRC*1e-3*(t-T.accEnd);return (FORM_L/2)*(1-smooth(T.meet,T.merged,t));}
export function frcV(t){const T=TIMES;if(t<=T.form||t>=T.merged)return 0;if(t<=T.accEnd)return V_FRC*(t-T.form)/(T.accEnd-T.form);if(t<=T.meet)return V_FRC;return V_FRC*(1-smooth(T.meet,T.merged,t));}
export function centralB(t){const T=TIMES;if(t<T.accEnd)return B0*smooth(T.form,T.accEnd,t);if(t<T.merged)return B0;
  if(t<T.peak)return B0+(PUBLIC.peakT-B0)*Math.sin(Math.PI/2*(t-T.merged)/(T.peak-T.merged));if(t<T.hold)return PUBLIC.peakT;
  if(t<T.back)return B0+(PUBLIC.peakT-B0)*Math.cos(Math.PI/2*(t-T.hold)/(T.back-T.hold));return B0*(1-smooth(T.back,T.end,t));}
export function coilField(c,t){const T=TIMES;if(c.sec==='comp')return centralB(t);
  if(c.sec==='form'){if(t<0)return -.3*smooth(-4,-1,t);if(t<5)return lerp(-.3,1,smooth(1,5,t));return 1-smooth(T.form+4,T.accEnd,t);}
  // travelling wave: an accelerator coil fires as the FRC's tail passes it
  const pass=passTime(Math.abs(c.x)-.5);return .9*smooth(pass-2.5,pass,t)*(1-smooth(pass+1,pass+9,t))+.25*smooth(0,5,t)*(1-smooth(T.merged,T.merged+30,t));}
function passTime(x){let a=TIMES.form,b=TIMES.merged;for(let i=0;i<30;i++){const m=(a+b)/2;if(frcX(m)>x)a=m;else b=m;}return (a+b)/2;}
const sideMJ=t=>COILS.reduce((s,c)=>c.sec==='comp'?s:s+magPressure(coilField(c,t))*Math.PI*c.r*c.r*c.pitch,0)/1e6;

export function plasmaAt(t){const T=TIMES;
  if(t<1)return {stage:0,merged:false,x:GEO.x0,v:0,rs:FORM_R,l:FORM_L,T:.005,Ti:.004,Te:.001,n:0,vis:smooth(-3,1,t)*.35,B:centralB(t),V:0};
  if(t<T.merged){const x=frcX(t),u=smooth(1,T.form,t),k=smooth(T.meet,T.merged,t),m=compress(B0);
    const rs=lerp(Math.min(FORM_R*lerp(1.25,1,u),tubeR(x)*.88),m.rs,k),l=lerp(FORM_L*lerp(1.2,1,u),m.l,k);
    const T0=lerp(.02,T_FORM,u),Ts=lerp(T0,m.T,k),Ti=Ts*lerp(.5,.8,k);
    return {stage:t<T.form?1:t<T.meet?2:3,merged:false,x,v:frcV(t),rs,l,T:Ts,Ti,Te:Ts-Ti,n:m.n*lerp(u,1,k),vis:lerp(.35,1,u),B:centralB(t),V:m.V};}
  const c=compress(Math.max(.2,centralB(t))),Ti=c.T*RATIO0/(1+RATIO0),vis=1-smooth(T.back,T.end,t);
  return {stage:t<T.peak?4:t<T.hold?5:t<T.back?6:7,merged:true,x:0,v:0,rs:Math.min(c.rs,tubeR(0)*.96),l:c.l,T:c.T,Ti,Te:c.T-Ti,n:c.n,vis,B:centralB(t),V:c.V,beta:c.beta,xs:c.xs};}

// Cumulative fusion yield of the reference pulse, tabulated once per fuel.
const yieldTab=new Map();
function yieldTable(fuel){if(!yieldTab.has(fuel)){const T=TIMES,N=800,h=(T.back-T.merged)/N,a=[0],nn=[0];for(let i=0;i<N;i++){const s=plasmaAt(T.merged+(i+.5)*h),ni=s.n*s.beta,f=fusionPower(fuel,ni,s.Ti);a.push(a[i]+f.total*s.V*h*1e-6);nn.push(nn[i]+f.nRate*s.V*h*1e-6);}yieldTab.set(fuel,{a,nn,h});}return yieldTab.get(fuel);}
export function fusionYield(t,fuel='dt'){const {a,nn,h}=yieldTable(fuel),q=clamp((t-TIMES.merged)/h,0,a.length-1),i=Math.min(a.length-2,Math.floor(q)),u=q-i;return {J:lerp(a[i],a[i+1],u),n:lerp(nn[i],nn[i+1],u)};}

// Where the 50 MJ is at time t. `eta` is the assumed round-trip efficiency (Helion's >95 % goal; no measured value published).
export function energyAt(t,{eta=PUBLIC.recoveryGoal,fuel='dt'}={}){const T=TIMES,s=plasmaAt(t),field=fieldMJ(centralB(t))+sideMJ(t);
  const plasma=s.merged?1.5*magPressure(s.B)*s.beta*s.V/1e6*s.vis:smooth(1,T.merged,t)*.09;
  const loss=PUBLIC.bankMJ*(1-eta)*(.15*smooth(0,T.meet,t)+.45*smooth(T.merged,T.hold,t)+.4*smooth(T.hold,T.end,t));
  const gain=fusionYield(t,fuel).J/1e6*CHARGED[fuel]*eta*smooth(T.hold,T.end,t);
  return {field,plasma,loss,gain,bank:PUBLIC.bankMJ+gain-field-plasma-loss};}
export const coilAmpTurns=B=>B/MU0*2*GEO.comp;           // A·turns of the compression section

// ---------------- FRC equilibrium picture (Solov'ev / Hill's-vortex form) ----------------
// ψ = ½B r²(1 − r²/a² − z²/b²) inside; contour ψ/ψmax = c traced analytically. O-point at r = a/√2.
export function fluxSurface(a,b,c,n=64){const u1=.5-Math.sqrt(.25-c/4),u2=.5+Math.sqrt(.25-c/4),pts=[];const z=u=>b*Math.sqrt(Math.max(0,1-u-c/(4*u)));
  for(let i=0;i<=n;i++){const u=lerp(u1,u2,.5-.5*Math.cos(Math.PI*i/n));pts.push([a*Math.sqrt(u),z(u)]);}for(let i=n-1;i>0;i--)pts.push([pts[i][0],-pts[i][1]]);return pts;}
// Open field line just outside the separatrix: ψ_out = ½B r²(1 − ρ⁻³), ρ² = r²/a² + z²/b²; r0 = radius far away.
export function openLine(a,b,r0,zMax,n=60){const out=[];for(let i=0;i<=n;i++){const z=lerp(-zMax,zMax,i/n);let lo=0,hi=a*3+r0;for(let k=0;k<40;k++){const r=(lo+hi)/2,q=Math.hypot(r/a,z/b),psi=q<=1?0:r*r*(1-q**-3);if(psi<r0*r0)lo=r;else hi=r;}out.push([(lo+hi)/2,z]);}return out;}

// ---------------- facility (inner vault walls public, plan layout 示意) ----------------
export const VAULT=Object.freeze({x:12.5,z:6.2,h:7.2,wall:PUBLIC.shield.wall,roof:PUBLIC.shield.roof,floor:PUBLIC.shield.floor});
export const RACK=Object.freeze({cols:39,levels:6,per:6,pitch:1.18,levelH:1.18,depth:1.15,
  rows:[-20.6,-17.4,-14.2,-11,11,14.2,17.4]});
export const CAP_COUNT=RACK.rows.length*RACK.cols*RACK.levels*RACK.per;

// ---------------- same-scale comparison (metres; outlines simplified) ----------------
export const FLEET=Object.freeze([
  {id:'trenta',name:'Trenta',kind:'linear',L:15,H:3,who:'Helion · 2020',how:tr('磁压缩 FRC'),num:'9 keV · 8 T',note:tr('第六代，1 万多次脉冲')},
  {id:'polaris',name:'Polaris',kind:'linear',L:19,H:3.8,who:'Helion · 2024',how:tr('磁压缩 FRC'),num:'13 keV · 15 T',note:tr('第七代，首个用 D-T 的私营机器')},
  {id:'w7x',name:'Wendelstein 7-X',kind:'stell',L:16,H:5,who:'IPP · 2015',how:tr('仿星器，稳态'),num:'≈ 3 T · 43 s',note:tr('超导线圈，长时间约束')},
  {id:'jet',name:'JET',kind:'tok',L:15,H:12,who:'UKAEA · 1983–2023',how:tr('托卡马克'),num:'69 MJ · 3.45 T',note:tr('单次聚变能量纪录')},
  {id:'iter',name:'ITER',kind:'tok',L:29,H:29,who:tr('国际合作 · 在建'),how:tr('托卡马克'),num:'500 MW · 5.3 T',note:tr('目标 Q = 10')}]);
export const CMP_X=Object.freeze({trenta:0,polaris:0,w7x:21,jet:40,iter:66});

// ---------------- system index ----------------
const PUB=tr('有依据'),EST=tr('示意'),MIX=tr('部分有依据');
export const SYSTEMS=Object.freeze({
  form:{n:'01',title:tr('生成段线圈'),en:'Formation coils',tag:MIX,text:tr('机器两端各一组。先在气体里留一点反向磁场，再用几微秒把磁场猛地翻转过来。磁力线在等离子体里首尾相接，包成一个自己抱住自己的“烟圈”，这就是 FRC。'),basis:tr('两端生成、对射的流程有依据；每端 10 个线圈、直径与时刻为示意。')},
  accel:{n:'02',title:tr('加速段线圈'),en:'Acceleration coils',tag:MIX,text:tr('一个接一个点火，磁场像波浪一样追在等离子体尾巴后面推。几米之内，它从静止加速到约 447 公里每秒。管子同时收细，等离子体先被挤了一下。'),basis:tr('百万英里时速与“线圈依次触发”有依据；锥形收细按“沙漏形”描述，线圈数为示意。')},
  comp:{n:'03',title:tr('压缩段线圈'),en:'Compression coils',tag:MIX,text:tr('正中间最厚的一组铜环，把合并后的等离子体压到 15 特斯拉以上。磁压力相当于约 900 个大气压，线圈自己也在承受几百万磅的向外撑开的力。'),basis:tr('15 T 与数百万磅受力有依据；0.24 m 内半径由 50 MJ 能填满多大体积反推，线圈数为示意。')},
  tube:{n:'04',title:tr('石英管'),en:'Quartz first wall',tag:MIX,text:tr('等离子体和线圈之间只隔着一根石英管。它不导电，微秒级的磁场才能穿过去；如果是金属，感应电流会把磁场挡在外面。Helion 说以后要换成碳化硅。'),basis:tr('大直径石英管与碳化硅计划有依据；管径、壁厚、分段为示意。')},
  end:{n:'05',title:tr('端室与分流器'),en:'End chambers and divertors',tag:MIX,text:tr('两端的不锈钢真空室。脉冲结束后，废气、氦灰和剩余燃料沿着开放的磁力线流到这里被抽走。照片里最亮的大圆窗就在端板正中。'),basis:tr('两端分流器、圆窗与小法兰口按文字与实拍；内部结构为示意。')},
  ports:{n:'06',title:tr('诊断与加气口'),en:'Diagnostics and gas valves',tag:MIX,text:tr('3,800 个诊断通道：磁探针、光谱、干涉仪、中子探测器。小法兰口上还接着快速加气阀、射频预电离和真空管路。'),basis:tr('3,800 通道有依据；端板外圈约 12 个小口按照片；每个口的用途为示意。')},
  feed:{n:'07',title:tr('馈电板与同轴电缆'),en:'Feed plates and coax',tag:PUB,text:tr('每个线圈接着几百只电容。成捆的黑色同轴缆从上下两侧接进浅绿色绝缘板，长度精确相等，触发信号才能在纳秒级对齐。'),basis:tr('每线圈数百只电容、同轴缆、纳秒触发有依据；外观按实拍；缆束数量为示意。')},
  frame:{n:'08',title:tr('支架与平台'),en:'Frame and platforms',tag:EST,text:tr('每次脉冲，线圈之间会互相猛拉。下方的钢支架、拉杆和绝缘垫块把整列线圈锁在一条直线上；两侧的黄色护栏是检修平台。'),basis:tr('黄色护栏、软管与垫块按实拍；支架结构为示意。')},
  frc:{n:'09',title:tr('FRC 等离子体'),en:'Field-reversed configuration',tag:MIX,text:tr('一团自带磁场的等离子体。绕圈流动的电流产生反向磁场，和外面的磁场接成闭合的壳。磁压几乎全部用来压燃料（β 约 95%），托卡马克通常只有百分之几。'),basis:tr('β 与结构有依据；磁面用教科书的 Hill 涡旋解画出，尺寸为示意。')},
  caps:{n:'10',title:tr('电容组'),en:'Capacitor bank',tag:PUB,text:tr('将近一万只自产油浸电容，存 50 兆焦，相当于约 14 度电。能量不多，但要在不到一毫秒里放完，瞬间功率超过 500 吉瓦。脉冲结束后，它又是接收电能的“钱包”。'),basis:tr('数量、能量、峰值功率有依据；货架外观按实拍；7 排 × 39 列 × 6 层为示意。')},
  shield:{n:'11',title:tr('屏蔽内室'),en:'Inner vault',tag:PUB,text:tr('墙厚 1.5 米，一半含硼聚乙烯，一半含硼混凝土。聚乙烯里的氢把中子撞慢，硼再把它吃掉。放电时里面没有人。'),basis:tr('墙、顶、地的厚度与材料有依据；内室长宽高为示意。')},
  fuel:{n:'12',title:tr('燃料回收'),en:'Fuel and tritium handling',tag:MIX,text:tr('氘-氘反应会产生氦-3 和氚，氚放几年也会变成氦-3。把它们从废气里分离出来再装回机器，是 Helion 燃料路线的关键。'),basis:tr('同位素分离、加氚模块、尾气净化有依据；设备外形与位置为示意。')}
});
export const MACHINE_KEYS=['form','accel','comp','tube','end','ports','feed','frame'];
export const PLASMA_KEYS=['frc'];
export const SITE_KEYS=['caps','shield','fuel'];

// ---------------- explode: offsets in metres for e = 1 ----------------
export const EXPLODE=Object.freeze({spread:1.55,compSpread:2.0,end:5.0,tubeUp:2.6,feedUp:1.7,feedDown:1.1,lift:1.0});
export function coilX(c,e){const s=Math.sign(c.x)||1,a=Math.abs(c.x),k=1+(EXPLODE.compSpread-1)*e,k2=1+(EXPLODE.spread-1)*e;
  if(a<=GEO.comp)return c.x*k;return s*(GEO.comp*k+.35*e+(a-GEO.comp)*k2+(a>GEO.accel?.5*e:0));}
export const endShift=e=>Math.abs(coilX({x:GEO.form},e))-GEO.form+.8*e;

// ---------------- modes ----------------
const M=(title,en,duration,cuts,phases,text)=>({title,en,duration,cuts,phases,text});
const T_=TIMES;
// The pulse plays in slow motion; each stage gets its own share of the timeline.
export const PULSE_MAP=Object.freeze([[0,-6],[.07,0],[.17,T_.form],[.36,T_.meet],[.46,T_.merged],[.64,T_.peak],[.76,T_.hold],[.92,T_.back],[1,T_.end]]);
export function pulseTime(p){let i=0;while(i<PULSE_MAP.length-2&&p>PULSE_MAP[i+1][0])i++;const [a,ta]=PULSE_MAP[i],[b,tb]=PULSE_MAP[i+1];return lerp(ta,tb,clamp((p-a)/(b-a)));}
export const MODES=Object.freeze({
  machine:M(tr('整机'),'WHOLE MACHINE',20,[.2,.4,.6,.8],[tr('19 米长，两头粗、中间细'),tr('生成段：两端各造一团等离子体'),tr('加速段：推到百万英里时速'),tr('压缩段：15 特斯拉'),tr('端室：照片里发亮的那扇圆窗')],tr('Polaris 是 Helion 的第七代样机，全长 19 米。两端各造一团等离子体，对着射向中间，撞在一起，再用磁场猛地压缩。从左到右看一遍它的五个部分。')),
  explode:M(tr('拆解'),'EXPLODED VIEW',16,[.12,.4,.72],[tr('合拢'),tr('线圈沿轴线散开'),tr('石英管、馈电板、端室分离'),tr('各部件就位')],tr('线圈、石英管、端室、馈电板逐层分开。点任意部件看说明。')),
  pulse:M(tr('一次脉冲'),'ONE PULSE, SLOWED DOWN',40,PULSE_MAP.slice(1,-1).map(a=>a[0]),[tr('充好电，等触发'),tr('生成：磁场翻转，包出两团 FRC'),tr('加速：线圈依次点火'),tr('对撞：动能变成热'),tr('压缩：1 → 15 特斯拉'),tr('聚变：在峰值停留'),tr('膨胀：等离子体把磁场顶回去'),tr('排气，准备下一次')],tr('整个过程不到半毫秒，这里放慢到 40 秒。右侧曲线和读数都来自同一个模型：速度、磁场、温度用公开数，各阶段时刻为示意。')),
  frc:M(tr('FRC 等离子体'),'FIELD-REVERSED CONFIGURATION',26,[.22,.48,.68,.84],[tr('闭合的磁力线壳'),tr('绕圈的电流撑起反向磁场'),tr('β 接近 1：磁压都用来压燃料'),tr('翻滚失稳（n = 1）'),tr('旋转失稳（n = 2）')],tr('为什么不用甜甜圈形的托卡马克？因为 FRC 自己就能产生约束磁场，机器可以做成一根直管。代价是它很不安分。这里放大约 12 倍显示。')),
  fuel:M(tr('三种燃料'),'FUEL REACTIONS',24,[.34,.67],[tr('氘 + 氚：最容易点着，八成能量给了中子'),tr('氘 + 氘：燃料便宜，顺便造出氦-3'),tr('氘 + 氦-3：主反应不产生中子')],tr('带电粒子会被磁场抓住，推着磁场做功；中子不带电，直接穿出线圈，只能变成热。Helion 想用氘-氦-3，就是为了让更多能量留在带电粒子里。')),
  recover:M(tr('能量回收'),'DIRECT ELECTRICITY RECOVERY',26,[.2,.45,.62,.88],[tr('电容充满：50 兆焦'),tr('放电：能量搬进磁场'),tr('峰值：磁场抱紧等离子体'),tr('膨胀：磁通变化在线圈里感应出电流'),tr('回到电容，看账面差多少')],tr('机器像一个弹簧：电容把能量借给磁场，等离子体膨胀时再顶回来。不烧水，不用汽轮机。图中按 95% 的目标效率演示，Helion 还没有公布实测值。')),
  site:M(tr('厂房'),'FACILITY',22,[.24,.5,.76],[tr('约 2,800 平方米的厂房'),tr('外室：近一万只电容'),tr('内室：1.5 米厚的屏蔽墙'),tr('中子在墙里被减速、吃掉')],tr('机器只占中间一小块。周围一排排货架全是电容，19 米长的聚变机，大部分体积其实是电源。')),
  compare:M(tr('同比例对比'),'SAME SCALE',14,[.5],[tr('同一比例，和其他聚变装置站在一起'),tr('小，是因为磁场强、而且只撑一瞬间')],tr('从 Trenta 到 Polaris，再到仿星器和托卡马克。注意：尺寸小不等于更先进，这些装置解决的问题不同。'))
});
export const PARAMS=Object.freeze({fuel:'dt',eta:PUBLIC.recoveryGoal});

export function sample(mode,p,params=PARAMS){p=clamp(p);const m=MODES[mode],phase=phaseAt(p,m.cuts),q={...PARAMS,...params};
  if(mode==='machine'){const stops=[[0,0],[-5.7,1],[-2.8,1],[0,1],[9.2,1]];let x=0,z=0;const w=.05;
    const cuts=[0,...m.cuts];x=stops[0][0];z=0;for(let i=1;i<5;i++){const k=smooth(cuts[i]-w,cuts[i]+w,p);x=lerp(x,stops[i][0],k);z=lerp(z,stops[i][1],k);}
    return {p,phase,focusX:x,zoom:z,idle:true};}
  if(mode==='explode'){const e=smooth(.12,.72,p);return {p,phase,e,coils:smooth(.12,.5,p),shells:smooth(.36,.78,p)};}
  if(mode==='pulse'||mode==='recover'){let t;if(mode==='pulse')t=pulseTime(p);
    else{const R=[[0,-6],[.2,0],[.45,T_.peak],[.62,T_.hold],[.88,T_.end-12],[1,T_.end]];let i=0;while(i<R.length-2&&p>R[i+1][0])i++;t=lerp(R[i][1],R[i+1][1],clamp((p-R[i][0])/(R[i+1][0]-R[i][0])));}
    const s=plasmaAt(t),en=energyAt(t,q),y=fusionYield(t,q.fuel);
    const pw=(energyAt(t-.5,q).bank-energyAt(t+.5,q).bank)*1e6/1e-6/1e9;   // GW leaving the bank
    return {p,phase,t,plasma:s,energy:en,power:pw,yield:y,fuel:q.fuel,eta:q.eta,exhaust:smooth(T_.back-30,T_.end,t),neutron:smooth(T_.peak-40,T_.peak,t)*(1-smooth(T_.hold,T_.hold+60,t)),flash:smooth(T_.peak-25,T_.peak,t)*(1-smooth(T_.hold,T_.hold+60,t))};}
  if(mode==='frc'){const tilt=smooth(.7,.82,p)*(1-smooth(.84,.87,p))*.62,n2=smooth(.87,.98,p);return {p,phase,lines:smooth(.02,.16,p),current:smooth(.22,.32,p),beta:smooth(.48,.56,p)*(1-smooth(.66,.7,p)),tilt,n2,spin:p*10};}
  if(mode==='fuel'){const cuts=[0,...m.cuts,1],k=phase,u=clamp((p-cuts[k])/(cuts[k+1]-cuts[k]));return {p,phase,kind:['dt','dd','d3he'][k],u,approach:smooth(0,.3,u),out:clamp((u-.32)/.6),flash:smooth(.28,.32,u)*(1-smooth(.34,.5,u))};}
  if(mode==='site'){return {p,phase,roof:smooth(.02,.2,p),bank:smooth(.22,.34,p)*(1-smooth(.5,.6,p)),inner:smooth(.48,.6,p),neutron:clamp((p-.74)/.24)};}
  return {p,phase,rise:smooth(0,.3,p)};
}
// The three reactions for the fuel mode: products with energy (MeV) and whether the field holds them.
export const REACTIONS=Object.freeze({
  dt:{a:['D',1,1],b:['T',1,2],branches:[[['⁴He',2,2,E_MEV.dta,true],['n',0,1,E_MEV.dtn,false]]],total:E_MEV.dt},
  dd:{a:['D',1,1],b:['D',1,1],branches:[[['³He',2,1,.82,true],['n',0,1,E_MEV.ddnn,false]],[['T',1,2,1.01,true],['p',1,0,3.02,true]]],total:(E_MEV.ddn+E_MEV.ddp)/2},
  d3he:{a:['D',1,1],b:['³He',2,1],branches:[[['⁴He',2,2,E_MEV.d3hea,true],['p',1,0,E_MEV.d3hep,true]]],total:E_MEV.d3he}});
export const chargedShare=k=>{const all=REACTIONS[k].branches.flat();const s=all.reduce((q,x)=>q+x[3],0);return all.filter(x=>x[4]).reduce((q,x)=>q+x[3],0)/s;};
