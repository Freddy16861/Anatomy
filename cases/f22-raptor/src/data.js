import { tr } from './i18n.js';
// Pure model for the F-22A Raptor case: public figures, the reconstructed airframe (planform, fuselage
// sections, inlet ducts, engines, bays, tanks), the F119 engine and supercruise model, the thrust-vectoring
// pitch model, an illustrative radar-cross-section model, the weapons-bay timeline and every mode's pose.
// No Three.js or DOM here: the page, its readouts and the tests all call the same functions.
export const TAU=Math.PI*2;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const KN=.514444, G=9.80665, FT=.3048, LB=.45359237, LBF=4.4482216;
const D2R=Math.PI/180;

// Public figures. Sources are numbered in REFERENCES.md.
export const PUBLIC=Object.freeze({
  // [1] Wikipedia F-22, [2] USAF fact sheet
  length:18.92, span:13.56, height:5.08, wingArea:78.04, aspect:2.36,
  empty:19700, gross:29410, mtow:38000, fuelInt:8200, fuelExt:12000, tankGal:600,
  thrustDry:116e3, thrustAB:156e3, thrustABActual:165e3,
  vmax:2.25, vmaxSL:1.21, supercruise:1.76, ceiling:20000, gMax:9, gMin:-3,
  combatRange:460, ferryRange:1740, gunRounds:480,
  built:195, test:8, production:187, active:178,
  firstFlightYF:'1990-09-29', firstFlight:'1997-09-07', ioc:'2005-12-15', lastDelivery:'2012',
  // [3] Virginia Tech design data (Mason), from Lockheed figures
  leSweep:42, teSweep:-17, yfSweep:48, hTailArea:136*FT*FT, vTailArea:178*FT*FT, hTailSpan:8.84,
  // [4] Pratt & Whitney / Wikipedia F119
  engLength:4.978, engInlet:.97, engDia:1.22, engMax:1.27, engMass:2270, fanStages:3, hpcStages:6, hptStages:1, lptStages:1,
  bpr:.30, opr:26, tit:1922, vectorDeg:20,
  // [1] weapons: 6 × AIM-120C/D + 2 × AIM-9 internal; 8 internal stations
  aim120:6, aim9:2, stations:8,
  // [5] radar
  trModulesLow:1500, trModulesHigh:2000,
  // [6] Raptor 2.0 (2026): stealthy tanks and IRST pods; 32 Block 20 jets
  block20:32, block35:143
});

// ---------- International Standard Atmosphere ----------
export function isa(h){
  const T0=288.15,p0=101325,R=287.053;let T,p;
  if(h<=11000){T=T0-.0065*h;p=p0*(T/T0)**5.25588;}else{T=216.65;p=22632.06*Math.exp(-G*(h-11000)/(R*T));}
  const rho=p/(R*T);return {T,p,rho,sigma:rho/1.225,a:Math.sqrt(1.4*R*T)};
}

// ---------- reconstructed airframe (m) ----------
// x forward (nose +x), y up, z to starboard. y = 0 is the wing reference plane. The nose tip sits at
// x = +L/2 so the aircraft's length is centred on the origin.
export const NOSE=PUBLIC.length/2, TAIL=-PUBLIC.length/2;
// Wing: a reference trapezoid from public span, area, 42° leading-edge and −17° trailing-edge sweep.
// (Cr + Ct)·b/2 = S and Cr − Ct = b/2·(tan42° + tan17°) fix both chords. The apex position and the clipped
// trailing tip corner are measured from the USAF/Lockheed 3-view drawing (Wikimedia Commons), scaled by 18.92 m.
const semi=PUBLIC.span/2, tLE=Math.tan(PUBLIC.leSweep*D2R), tTE=Math.tan(-PUBLIC.teSweep*D2R);
const crct=PUBLIC.wingArea/semi, dc=semi*(tLE+tTE);
export const WING=Object.freeze({semi, cr:(crct+dc)/2, ct:(crct-dc)/2, apex:2.92, root:2.0, y:.08, tc:.05, clipZ:6.06, tipChord:1.17, anhedral:.055});
export const wingLE=z=>WING.apex-Math.abs(z)*tLE;
export const wingTE=z=>WING.apex-WING.cr+Math.abs(z)*tTE;
export const wingChord=z=>wingLE(z)-wingTE(z);
// Geometric trailing edge: the reference line inboard, a clipped corner from z = 6.06 m to the 1.17 m tip chord.
export function wingTEgeo(z){z=Math.abs(z);if(z<=WING.clipZ)return wingTE(z);const a=wingTE(WING.clipZ),b=wingLE(WING.semi)-WING.tipChord;return lerp(a,b,(z-WING.clipZ)/(WING.semi-WING.clipZ));}
// Horizontal tail (all-moving stabilators), from the 3-view: outboard leading edge at 42° (parallel to the wing),
// inboard leading edge parallel to the wing trailing edge just behind it, tips 8.84 m apart; the aftmost point of
// the aircraft is the stabilator trailing edge at z ≈ 2.9 m, not the tip.
export const STAB=Object.freeze({rootZ:1.75, kinkZ:3.07, tipZ:PUBLIC.hTailSpan/2, gap:.37, aftZ:2.9, rootTE:-9.1, tipTE:-8.85, y:.18, pivot:-7.9});
export const stabLE=z=>{z=Math.abs(z);const k=wingTE(STAB.kinkZ)-STAB.gap;return z<STAB.kinkZ?wingTE(z)-STAB.gap:k-(z-STAB.kinkZ)*tLE;};
export const stabTE=z=>{z=Math.abs(z);return z<STAB.aftZ?lerp(STAB.rootTE,-PUBLIC.length/2,(z-STAB.rootZ)/(STAB.aftZ-STAB.rootZ)):lerp(-PUBLIC.length/2,STAB.tipTE,(z-STAB.aftZ)/(STAB.tipZ-STAB.aftZ));};
// Vertical tails on the tail booms: 23° leading edge, canted outward 26° (both from the 3-view); height set by
// the public 5.08 m with gear down.
export const GROUND=-2.05;
export const FIN=Object.freeze({rootZ:1.75, rootY:.58, cant:26*D2R, rootLE:-3.75, cr:4.2, ct:1.25, leSweep:23*D2R, tipY:PUBLIC.height+GROUND});
export const finSpan=(FIN.tipY-FIN.rootY)/Math.cos(FIN.cant);
// a point on the fin: s = chordwise 0..1 (LE→TE), h = 0..1 root→tip
export function finPoint(s,h,side=1){const le=FIN.rootLE-h*finSpan*Math.tan(FIN.leSweep),c=lerp(FIN.cr,FIN.ct,h),x=le-s*c,d=h*finSpan;return [x,FIN.rootY+d*Math.cos(FIN.cant),side*(FIN.rootZ+d*Math.sin(FIN.cant))];}
// Tail booms beside the nozzles carry the fins and stabilators.
export const BOOM=Object.freeze({z:1.75,x0:-5.6,x1:-8.35,w:.2,top:.5,bot:-.1});

// Fuselage stations [x, half-width at the chine, top, bottom, chine y, upper exponent, lower exponent].
// Widths and the side profile are traced from the 3-view (wide, flat chined nose; V-shaped underside ahead of
// the inlets; belly sweeping up to the nozzles); the exponents shape the sections and are estimated.
export const FUSE=Object.freeze([
  [NOSE,.0,-.2,-.2,-.2,1.6,1.4],[9.31,.12,-.12,-.27,-.2,1.6,1.4],[8.87,.32,.07,-.42,-.17,1.7,1.4],[8.43,.48,.2,-.48,-.14,1.8,1.45],[7.85,.63,.33,-.59,-.11,1.9,1.5],
  [7.12,.75,.5,-.66,-.08,2,1.5],[6.38,.83,.6,-.74,-.05,2.1,1.55],[5.51,.89,.64,-.82,-.02,2.2,1.6],[4.77,.94,.68,-.85,0,2.3,1.65],[4.1,1.0,.8,-.86,.03,2.4,1.8],
  [3.4,1.3,.92,-.87,.06,2.4,2.4],[2.43,2.0,.94,-.88,.08,2.6,3.6],[1.54,2.15,.86,-.88,.1,2.8,4.4],[.5,2.22,.8,-.88,.1,3,4.8],[-1.5,2.2,.77,-.87,.1,3.2,4.8],
  [-3,2.12,.76,-.86,.1,3.4,4.6],[-4.5,2.0,.7,-.8,.08,3.4,4],[-5.2,1.92,.66,-.72,.06,3.4,3.6],[-6.2,1.8,.6,-.58,.05,3.2,3.2],[-7,1.66,.54,-.47,.04,3,3],[-7.55,1.55,.5,-.42,.04,2.8,2.8]
].map(r=>Object.freeze(r)));
export const BODY_END=-7.55;
export function bodyAt(x){
  if(x>=FUSE[0][0])return {w:0,top:FUSE[0][2],bot:FUSE[0][3],chine:FUSE[0][4],pu:2,pl:2};
  for(let i=0;i<FUSE.length-1;i++){const a=FUSE[i],b=FUSE[i+1];if(x<=a[0]&&x>=b[0]){const t=(a[0]-x)/(a[0]-b[0]),f=k=>lerp(a[k],b[k],t);return {w:f(1),top:f(2),bot:f(3),chine:f(4),pu:f(5),pl:f(6)};}}
  const l=FUSE.at(-1);return {w:l[1],top:l[2],bot:l[3],chine:l[4],pu:l[5],pl:l[6]};
}
// Upper and lower skin heights at (x, z); null outside the section.
export function bodyY(x,z){const s=bodyAt(x),r=Math.abs(z)/s.w;if(!(s.w>0)||r>1)return null;
  return {top:s.chine+(s.top-s.chine)*(1-r**s.pu)**(1/s.pu),bot:s.chine-(s.chine-s.bot)*(1-r**s.pl)**(1/s.pl)};}
export const insideBody=(x,y,z,m=0)=>{const b=bodyY(x,z);return !!b&&y<=b.top-m&&y>=b.bot+m;};

// Caret inlets: parallelogram mouths leaning outboard about 28° (front view), the top at the chine, lips starting
// 4.7 m behind the nose and swept about 45° in plan (3-view). Inner and outer wall z at height y:
export const INLET=Object.freeze({zib:.55, zob:1.42, zit:1.05, zot:1.92, top:.08, bot:-.88, lipX:4.7, plan:.95, side:.35, end:1.4});
const iy=y=>(y-INLET.bot)/(INLET.top-INLET.bot);
export const inletZi=y=>lerp(INLET.zib,INLET.zit,iy(y)), inletZo=y=>lerp(INLET.zob,INLET.zot,iy(y));
export const inletLip=(y,z)=>INLET.lipX-(INLET.top-y)*INLET.side-Math.max(0,Math.abs(z)-inletZi(y))*INLET.plan;
// Engines: F119, centrelines 0.72 m either side, 4.98 m long from fan face to nozzle exit. The nozzles sit near
// the wing plane in the side view while the fan faces sit lower, so the engine axis climbs about 3° aft (estimated).
const ENG_FAN=-3.0, ENG_TILT=3*D2R;
export const ENG=Object.freeze({z:.72, y:-.2, fan:ENG_FAN, exit:ENG_FAN-PUBLIC.engLength, r:.58, rFan:.485, tilt:ENG_TILT});
export const engAxisY=u=>ENG.y+u*Math.tan(ENG.tilt); // u = metres aft of the fan face
// engine case radius along u (matches the lathe in engine.js)
export const ENG_CASE=Object.freeze([[.53,.05],[.55,.62],[.55,1.42],[.58,1.9],[.58,2.3],[.52,3.0],[.45,3.62]]);
export function engCase(u){const P=ENG_CASE;if(u<=P[0][1])return P[0][0];for(let i=0;i<P.length-1;i++){const [a,ua]=P[i],[b,ub]=P[i+1];if(u<=ub)return lerp(a,b,(u-ua)/(ub-ua));}return P.at(-1)[0];}
// Duct centreline and section from the mouth (t = 0) to the fan face (t = 1). The section starts as the leaning
// parallelogram of the mouth and ends round; the centreline swings inboard and climbs over the fan line, an S in
// both planes, so the fan is mostly out of line of sight through the mouth.
export const DUCT=Object.freeze({x0:3.45,x1:ENG.fan,z0:(INLET.zib+INLET.zob+INLET.zit+INLET.zot)/4,y0:(INLET.top+INLET.bot)/2,rise:.24,swing:.12});
export function ductAt(t){
  const s=smooth(0,1,t),x=lerp(DUCT.x0,DUCT.x1,t);
  const z=lerp(DUCT.z0,ENG.z,s)+DUCT.swing*Math.sin(Math.PI*t);
  const y=lerp(DUCT.y0,ENG.y,s)+DUCT.rise*Math.sin(Math.PI*t)**1.5;
  const hw=lerp(.3,ENG.rFan,s),hh=lerp(.46,ENG.rFan,s),e=lerp(5,2,smooth(0,.8,t)),lean=lerp((INLET.zit-INLET.zib)/(INLET.top-INLET.bot),0,smooth(0,.6,t));
  return {x,y,z,hw,hh,e,lean};
}
export function ductContains(t,y,z){const d=ductAt(t),zz=z-d.z-(y-d.y)*d.lean;return (Math.abs(zz)/d.hw)**d.e+(Math.abs(y-d.y)/d.hh)**d.e<=1;}
// Share of straight-ahead rays from the fan face that strike the duct wall before reaching the mouth.
export function fanBlockage(n=24){
  let hit=0,tot=0;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const u=(i+.5)/n*2-1,v=(j+.5)/n*2-1;if(u*u+v*v>1)continue;const z=ENG.z+u*ENG.rFan*.95,y=ENG.y+v*ENG.rFan*.95;tot++;
    let blocked=false;for(let k=0;k<=200;k++){const t=1-k/200;if(!ductContains(t,y,z)){blocked=true;break;}}if(blocked)hit++;}
  return hit/tot;
}

// Bays: main bay on the centreline between the inlets; one side bay in each inlet's lower wall.
export const BAY=Object.freeze({main:{x0:2.35,x1:-1.85,z:.86,y:-.86,depth:.62},side:{x0:1.55,x1:-1.6,z0:1.62,z1:2.02,y:-.6,h:.36}});
// Stores: public lengths, diameters, masses [7].
export const STORES=Object.freeze({
  aim120:{len:3.66,dia:.178,span:.447,mass:161.5,title:'AIM-120C AMRAAM'},
  aim9:{len:3.02,dia:.127,span:.447,mass:85.3,title:'AIM-9X Sidewinder'},
  gbu32:{len:3.03,dia:.36,span:.64,mass:460,title:'GBU-32 JDAM (1000 lb)'},
  gbu39:{len:1.8,dia:.19,span:.19,mass:129,title:'GBU-39 SDB (250 lb)'}
});
// Main-bay stations (x centre, y centre, z) for each load-out; staggered so fins interleave (layout illustrative).
const mainX=(BAY.main.x0+BAY.main.x1)/2;
export const LOADOUTS=Object.freeze({
  aa:{title:tr('空战：6 × AIM-120 + 2 × AIM-9'),main:[-.675,-.405,-.135,.135,.405,.675].map((z,i)=>['aim120',mainX,i%2?-.62:-.42,z])},
  ag:{title:tr('对地：2 × JDAM + 2 × AIM-120 + 2 × AIM-9'),main:[['aim120',mainX,-.45,-.66],['gbu32',mainX,-.5,-.27],['gbu32',mainX,-.5,.27],['aim120',mainX,-.45,.66]]},
  sdb:{title:tr('小直径炸弹：8 × GBU-39 + 2 × AIM-120 + 2 × AIM-9'),main:[['aim120',mainX,-.45,-.66],
    ...[-.38,-.16].flatMap(z=>[['gbu39',mainX+.95,-.36,z],['gbu39',mainX+.95,-.6,z],['gbu39',mainX-.95,-.36,z],['gbu39',mainX-.95,-.6,z]]).slice(0,4),
    ...[.16,.38].flatMap(z=>[['gbu39',mainX+.95,-.36,z],['gbu39',mainX+.95,-.6,z],['gbu39',mainX-.95,-.36,z],['gbu39',mainX-.95,-.6,z]]).slice(0,4),
    ['aim120',mainX,-.45,.66]]}
});
export const SIDE_STORE=Object.freeze({x:(BAY.side.x0+BAY.side.x1)/2,y:-.42,z:1.82});
export const loadMass=k=>LOADOUTS[k].main.reduce((s,[t])=>s+STORES[t].mass,0)+2*STORES.aim9.mass;
export const loadCount=k=>LOADOUTS[k].main.length+2;

// M61A2 in the starboard wing root above the inlet; landing gear; canopy; radar.
export const GUN=Object.freeze({x0:.9,x1:-1.0,y:.3,z:1.6,muzzle:1.3});
export const GEAR=Object.freeze({nose:{x:5.75,r:.29},main:{x:-2.35,z:1.62,r:.47}});
export const CANOPY=Object.freeze({x0:6.9,x1:3.1,top:1.3,w:.5,base:.56});
export const RADAR=Object.freeze({x:6.95,ry:.36,rz:.48,tilt:22*D2R});
export const CG_X=-1.05;

// Internal fuel tanks (illustrative layout; the total matches the public 18,000 lb internal fuel).
export const JP8=800; // kg/m³
export const TANKS=Object.freeze([
  {key:'f1',x0:3.3,x1:2.0,z:.78,y0:.08,y1:.6},
  {key:'f2',x0:1.9,x1:-.2,z:.5,y0:-.18,y1:.56},
  {key:'f3',x0:-.4,x1:-3.0,z:1.25,y0:.1,y1:.52},
  {key:'f4',x0:-3.1,x1:-5.6,z:.24,y0:-.5,y1:.45}
]);
export const WING_TANK=Object.freeze({z0:2.25,z1:5.3,f0:.16,f1:.68});
export const wingThick=z=>WING.tc*wingChord(z);
export function wingTankVolume(n=200){let v=0;const dz=(WING_TANK.z1-WING_TANK.z0)/n;for(let i=0;i<n;i++){const z=WING_TANK.z0+(i+.5)*dz,c=wingChord(z);v+=(WING_TANK.f1-WING_TANK.f0)*c*wingThick(z)*.82*dz;}return v;}
export const tankVolume=t=>2*t.z*(t.x0-t.x1)*(t.y1-t.y0);
export const fuelVolume=()=>TANKS.reduce((s,t)=>s+tankVolume(t),0)+2*wingTankVolume();

// ---------- F119 engine and supercruise model ----------
// Station positions along the engine (u, m from the fan face) for the cutaway and the flow.
export const STATIONS=Object.freeze([
  {key:'fan',u0:0,u1:.62,title:tr('3 级风扇')},{key:'hpc',u0:.7,u1:1.42,title:tr('6 级高压压气机')},{key:'comb',u0:1.46,u1:1.86,title:tr('环形燃烧室')},
  {key:'hpt',u0:1.9,u1:2.04,title:tr('1 级高压涡轮')},{key:'lpt',u0:2.1,u1:2.26,title:tr('1 级低压涡轮（反转）')},{key:'ab',u0:2.35,u1:3.6,title:tr('加力燃烧室')},{key:'noz',u0:3.62,u1:PUBLIC.engLength,title:tr('二维矢量喷管')}
]);
// Throttle 0..1: 0..0.8 dry (idle → military), 0.8..1 afterburner (zones 1–3).
export const MIL=.8;
export const IDLE=.06;
export function thrustSL(th){th=clamp(th);if(th<=MIL){const k=th/MIL;return PUBLIC.thrustDry*(IDLE+(1-IDLE)*k**1.6);}return PUBLIC.thrustDry+(PUBLIC.thrustAB-PUBLIC.thrustDry)*(th-MIL)/(1-MIL);}
// Thrust lapse with altitude and Mach: T = T_SL(th)·σ^0.7·(1 + k·M), k for dry and wet set so the model
// reproduces the public supercruise (M 1.76) and top speed (M 2.25) at 12.2 km and combat weight.
export const CRUISE_H=12200;
export const DRAG=Object.freeze({K:.24});
export function cd0(M){ // zero-lift drag rise (illustrative shape)
  if(M<.85)return .0185;if(M<1.15)return .0185+.0235*smooth(.85,1.15,M);return .042-.0075*clamp((M-1.15)/1.1)**.8;
}
export function drag(M,h=CRUISE_H,mass=PUBLIC.gross){const A=isa(h),q=.5*A.rho*(M*A.a)**2,CL=mass*G/(q*PUBLIC.wingArea);return q*PUBLIC.wingArea*(cd0(M)+DRAG.K*CL*CL);}
const s07=h=>isa(h).sigma**.7;
export const LAPSE=Object.freeze({
  dry:(drag(PUBLIC.supercruise)/(2*PUBLIC.thrustDry*s07(CRUISE_H))-1)/PUBLIC.supercruise,
  wet:(drag(PUBLIC.vmax)/(2*PUBLIC.thrustAB*s07(CRUISE_H))-1)/PUBLIC.vmax
});
export function thrust(th,M=0,h=0){const T0=thrustSL(th),k=th<=MIL?LAPSE.dry:lerp(LAPSE.dry,LAPSE.wet,(th-MIL)/(1-MIL));return T0*s07(h)*(1+k*M);}
// Highest Mach where two engines at throttle th balance drag (bisection between the drag bucket and M 3).
export function maxMach(th,h=CRUISE_H,mass=PUBLIC.gross){let lo=1.15,hi=3;const f=M=>2*thrust(th,M,h)-drag(M,h,mass);if(f(lo)<0)return null;for(let i=0;i<60;i++){const m=(lo+hi)/2;if(f(m)>0)lo=m;else hi=m;}return (lo+hi)/2;}
// Fuel flow: thrust-specific fuel consumption (estimates, not published): dry ~0.75, wet ~2.0 lb/(lbf·h).
export const TSFC=Object.freeze({dry:.75,wet:2.0});
export const tsfc=th=>th<=MIL?TSFC.dry*(1+.25*(1-th/MIL)**2):lerp(TSFC.dry,TSFC.wet,(th-MIL)/(1-MIL));
export const fuelFlow=(th,M=0,h=0)=>tsfc(th)*.10197*thrust(th,M,h)/3600; // kg/s per engine
// Station temperatures (K) along the core: ram, fan, compressor (isentropic, η = 0.88), turbine inlet, turbines, AB.
export function cycle(th=MIL,M=0,h=0){
  const A=isa(h),Tt2=A.T*(1+.2*M*M),k=clamp(th/MIL),opr=1+(PUBLIC.opr-1)*(.35+.65*k),fpr=1+3.2*(.35+.65*k);
  const Tt25=Tt2*(1+(fpr**.2857-1)/.88),Tt3=Tt2*(1+(opr**.2857-1)/.88),Tt4=lerp(Tt3+380,PUBLIC.tit,k**1.3),Tt5=Tt4-(Tt3-Tt2)*1.08-(Tt25-Tt2)*.3*(1/(PUBLIC.bpr+1)),
    mix=(Tt5+PUBLIC.bpr*Tt25)/(1+PUBLIC.bpr),Tt7=th>MIL?lerp(mix,2150,(th-MIL)/(1-MIL)*.7+.3):mix;
  return {Tt2,Tt25,Tt3,Tt4,Tt5,Tt7,opr,fpr,rpm:lerp(.62,1,k**.7)};
}
// Endurance on internal fuel at a steady throttle, both engines (s).
export const endurance=(th,M=0,h=0)=>PUBLIC.fuelInt/(2*fuelFlow(th,M,h));

// ---------- thrust vectoring ----------
// Pitch moments about the centre of gravity: all-moving tails (CL_max·q·S_h·arm) against vectored thrust
// (2·T·sinδ·arm). Moment arms from the reconstructed geometry; tail CL_max and pitch inertia are estimates.
export const VEC=Object.freeze({armTail:CG_X-STAB.pivot,armNoz:CG_X-(ENG.fan-4.3),clTail:.8,Iyy:2.4e5,alt:3000});
export function pitchMoments(vKn,delta=PUBLIC.vectorDeg,th=1,h=VEC.alt){
  const A=isa(h),v=vKn*KN,q=.5*A.rho*v*v,tail=q*PUBLIC.hTailArea*VEC.clTail*VEC.armTail,T=2*thrust(th,v/A.a,h),vec=T*Math.sin(delta*D2R)*VEC.armNoz;
  return {q,tail,vec,T,ratio:vec/(tail||1e-9),total:tail+vec,accel:(tail+vec)/VEC.Iyy/D2R};
}
// Airspeed where the vectored nozzles alone equal the tails.
export function crossover(delta=PUBLIC.vectorDeg,th=1,h=VEC.alt){let lo=10,hi=800;for(let i=0;i<60;i++){const m=(lo+hi)/2,P=pitchMoments(m,delta,th,h);if(P.vec>P.tail)lo=m;else hi=m;}return (lo+hi)/2;}

// ---------- radar cross-section (illustrative) ----------
// Only the order of magnitude is public (~0.0001 m² frontal, Lockheed 2009). The shape here encodes the
// design rule, not measured data: a low frontal floor, spikes where planform edges face the radar
// (leading edges at ±42°, trailing edges at ±163°), canted-tail side lobes, and the open-bay penalty.
const lobe=(az,c,w)=>{let d=Math.abs(((az-c+540)%360)-180);return Math.exp(-((d/w)**2));};
export const RCS_TYPES=Object.freeze({
  f22:{title:'F-22A',front:-40,side:-24,rear:-30,spike:-14,edge:PUBLIC.leSweep,te:180+PUBLIC.teSweep,est:1e-4},
  f35:{title:'F-35A',front:-30,side:-20,rear:-25,spike:-12,edge:34,te:166,est:1e-3},
  su57:{title:'Su-57',front:-10,side:2,rear:-5,spike:3,edge:42,te:170,est:.1},
  f15:{title:'F-15C',front:10,side:22,rear:13,spike:20,edge:45,te:180,est:10}
});
export function rcsDb(az,type='f22',bay=0){
  const R=RCS_TYPES[type],a=Math.abs(((az+540)%360)-180);
  const base=a<90?lerp(R.front,R.side,(a/90)**2):lerp(R.side,R.rear,((a-90)/90)**.7);
  const spikes=Math.max(lobe(az,R.edge,2.2),lobe(az,-R.edge,2.2),lobe(az,R.te,2.2),lobe(az,-R.te,2.2),.7*lobe(az,90,3),.7*lobe(az,-90,3));
  const db=10*Math.log10(10**(base/10)+10**(R.spike/10)*spikes);
  return bay?10*Math.log10(10**(db/10)+10**((-6+5*(1-a/180))/10)*bay):db;
}
export const sigma=db=>10**(db/10);
// Detection range scales with σ^¼: a radar that sees a 1 m² target at REF_KM sees σ at REF_KM·σ^¼.
export const REF_KM=200;
export const detectKm=db=>REF_KM*sigma(db)**.25;
// Frontal average over ±30° (what a head-on radar sees).
export const frontalDb=(type,bay=0)=>{let s=0,n=0;for(let a=-30;a<=30;a+=.5){s+=sigma(rcsDb(a,type,bay));n++;}return 10*Math.log10(s/n);};

// ---------- comparison fleet (public figures; stealth values are open-source estimates) ----------
export const FLEET=Object.freeze([
  {key:'f22',title:'F-22A Raptor',len:18.92,span:13.56,h:5.08,mtow:38000,empty:19700,thrust:2*156,first:'1997',built:'195',engines:2},
  {key:'f35',title:'F-35A Lightning II',len:15.7,span:10.7,h:4.36,mtow:31751,empty:13290,thrust:191,first:'2006',built:tr('超过 1,100'),engines:1},
  {key:'j20',title:tr('歼-20'),len:20.4,span:13.0,h:4.45,mtow:37000,empty:17000,thrust:2*147,first:'2011',built:tr('估计 300+'),engines:2,est:true},
  {key:'su57',title:'Su-57',len:20.1,span:14.1,h:4.6,mtow:35000,empty:18000,thrust:2*147,first:'2010',built:tr('估计约 40'),engines:2}
]);
export const twr=f=>f.thrust*1000/((f.empty+(f.mtow-f.empty)*.45)*G);

// ---------- weapons-bay timeline ----------
export const BAY_T=Object.freeze({open:[0,.9],eject:[1.0,1.35],ignite:1.45,close:[2.6,3.4],sOpen:[4.4,5.0],sOut:[5.0,5.8],sFire:6.0,sIn:[6.8,7.6],sClose:[7.6,8.2],end:10});
// AVEL ejects the AMRAAM about 0.6 m clear of the bay at ~7.5 m/s (illustrative); the motor then gives
// ~20 g relative to the fighter. Bombs fall clear under gravity and drag.
export function storeFlight(type,dt){
  if(dt<=0)return {dx:0,dy:0,fire:false};
  if(type==='gbu32'||type==='gbu39')return {dx:-.6*dt*dt,dy:-.5*G*dt*dt,fire:false};
  const ej=Math.min(dt,.35),dy=-(.6*smooth(0,.35,ej)),t2=Math.max(0,dt-.45);return {dx:.5*196*t2*t2,dy:dy-.2*t2,fire:t2>0};
}
export function bayState(t,load='aa'){
  const B=BAY_T,s=(a)=>smooth(a[0],a[1],t),main=s(B.open)*(1-s(B.close)),side=s(B.sOpen)*(1-s(B.sClose)),trap=s(B.sOut)*(1-s(B.sIn));
  const L=LOADOUTS[load],fired=L.main.findIndex(([k])=>k===(load==='aa'?'aim120':load==='ag'?'gbu32':'gbu39'));
  const fireType=L.main[fired][0];
  const eject=Math.max(0,t-B.eject[0]),f=storeFlight(fireType,eject),side9=storeFlight('aim9',Math.max(0,t-B.sFire+.45));
  const avel=fireType==='aim120'?smooth(B.eject[0],B.eject[1],t)*(1-smooth(B.close[0]-.6,B.close[0],t)):0;
  return {t,main,side,trap,fired,fireType,store:{dx:f.dx,dy:f.dy,fire:f.fire,gone:eject>3.2},avel,aim9:{dx:side9.dx,dy:0,fire:t>=B.sFire,gone:t-B.sFire>3}};
}
export const BAY_PHASES=[tr('弹舱关闭'),tr('主弹舱门打开'),tr('垂直弹射'),tr('发动机点火'),tr('关门'),tr('侧弹舱：吊架伸出'),tr('响尾蛇发射'),tr('全部关闭')];
export function bayPhase(t){const B=BAY_T;return t<B.open[0]+.01?0:t<B.eject[0]?1:t<B.ignite?2:t<B.close[0]?3:t<B.sOpen[0]?4:t<B.sFire?5:t<B.sClose[1]?6:7;}

// ---------- modes ----------
export const PARAMS=Object.freeze({throttle:.8,mach:1.5,alt:CRUISE_H,speed:200,delta:20,load:'aa',bay:0,rcsType:'f22'});
export const MODES=Object.freeze({
  exterior:{title:tr('外观'),en:'EXTERIOR',duration:16,phases:[tr('全机'),tr('机头、座舱与进气口'),tr('尾部：双垂尾与矢量喷口')],
    text:tr('18.9 米长、13.6 米宽的单座双发战斗机，在云层上方以超音速巡航。机翼前缘后掠 42°、后缘前掠 17°，平尾、垂尾的边缘都与这两个角度平行，雷达波被集中反射到少数几个方向。推进到机头可以看金色镀膜的整体式座舱盖和锯齿形进气口，再到尾部看二维矢量喷口。')},
  explode:{title:tr('拆解'),en:'EXPLODE',duration:9,phases:[tr('合拢'),tr('分离'),tr('全部展开')],
    text:tr('把战斗机拆成 11 个系统：机身、机翼、尾翼、座舱、雷达、进气道、发动机、矢量喷管、弹舱与武器、起落架、机内油箱。点击任一部件或右侧列表，查看它是什么、数据从哪来。')},
  section:{title:tr('剖视'),en:'SECTION',duration:16,phases:[tr('雷达与座舱'),tr('S 形进气道'),tr('主弹舱'),tr('F119 发动机'),tr('二维喷管')],
    text:tr('沿右发动机的中线剖开，镜头从机头一路走到尾喷口：倾斜的 AESA 雷达阵面、弹射座椅、绕开风扇的 S 形进气道、腹部主弹舱、两台 F119 的风扇、压气机、燃烧室和加力段，最后是可上下偏转的二维喷管。')},
  engine:{title:tr('发动机'),en:'F119 ENGINE',duration:14,phases:[tr('进气'),tr('压缩'),tr('燃烧'),tr('涡轮'),tr('加力'),tr('喷管')],
    text:tr('一台 F119 推力约 116 千牛（不开加力）到 156 千牛（全加力）。拖动油门，看气流从风扇进入、在压气机里压缩 26 倍、在燃烧室里升到约 1650 °C、推动两级反转涡轮，再进加力段和二维喷管。调高度和马赫数，看不开加力能不能维持超音速：这就是“超音速巡航”。')},
  vector:{title:tr('推力矢量'),en:'THRUST VECTORING',duration:12,phases:[tr('平飞'),tr('喷口上偏：抬头'),tr('大迎角'),tr('喷口下偏：改出'),tr('恢复平飞')],
    text:tr('两个二维喷口能上下偏转 ±20°。速度高时平尾的力矩大得多；速度越低、空气越稀薄，平尾越使不上劲，而喷口的力矩几乎不随速度变。拖动空速，看两者谁占上风，以及低速时战斗机靠喷口把机头抬到 60° 迎角再压回来。')},
  weapons:{title:tr('弹舱'),en:'WEAPONS BAYS',duration:10,phases:BAY_PHASES,
    text:tr('为了不破坏隐身，所有武器都藏在机腹主弹舱和两个侧弹舱里。主弹舱门向外折叠打开，AVEL 弹射架把 AMRAAM 垂直推出气流层，导弹再点火；侧弹舱的吊架把响尾蛇伸到舱外，导引头先锁定再发射。可切换空战、对地两种挂载。')},
  stealth:{title:tr('隐身'),en:'STEALTH',duration:16,phases:[tr('正前方'),tr('机翼前缘方向'),tr('侧面'),tr('后方'),tr('打开弹舱')],
    text:tr('一部雷达绕着战斗机转一圈。正前方的回波面积大约只有万分之一平方米；只有当雷达正对某条被刻意对齐的边缘时，回波才出现尖峰。雷达能发现目标的距离与回波面积的四次方根成正比：面积小一万倍，距离缩到十分之一。曲线形状为示意，量级来自公开说法。')},
  compare:{title:tr('对比'),en:'COMPARE',duration:10,phases:[tr('同一比例并排'),tr('尺寸'),tr('推重比与隐身')],
    text:tr('与 F-35A、歼-20、苏-57 在同一比例下并排。F-22 不是最大的，却有最高的推重比之一和最小的公开 RCS 估计值。其他三型的外形为示意，尺寸和重量来自公开资料与估计。')}
});
export const SYSTEMS=Object.freeze({
  airframe:{n:'01',title:tr('机身'),en:'FUSELAGE',tag:tr('结构 · 钛合金与复合材料'),text:tr('机身由前、中、后三段组成，钛合金约占结构重量的 39%，复合材料约 24%。机头两侧的棱线（边条）一直延伸到进气口上唇，把侧面的雷达波反射到上下两个方向。'),basis:tr('长度 18.92 m 有依据；俯视与侧视轮廓按三视图描摹，截面形状为估算；材料比例出自 Air Force Magazine 2016（其他来源钛合金 36%–42%）')},
  wing:{n:'02',title:tr('机翼'),en:'WING',tag:tr('78 m² · 前缘 42° · 后缘 −17°'),text:tr('菱形切角三角翼，展弦比 2.36。全翼展前缘襟翼、内侧襟副翼和外侧副翼都能偏转；翼内是整体油箱。本页按公开翼展、面积和两个后掠角算出根弦与梢弦。'),basis:tr('翼展、面积、前后缘后掠角有依据；根弦 9.84 m、梢弦 1.67 m 由此推算；舵面分块为示意')},
  tail:{n:'03',title:tr('尾翼'),en:'TAILS',tag:tr('全动平尾 · 外倾双垂尾'),text:tr('两片全动平尾的前缘也是 42°，与机翼前缘平行；两片垂尾向外倾斜，避免与机身侧面形成直角反射。YF-22 改为 F-22 时垂尾面积减小了 20%。'),basis:tr('平尾面积 136 ft²、垂尾面积 178 ft²、平尾展 8.84 m 有依据；外倾 26°、前缘 23° 与尾撑位置按三视图量取')},
  cockpit:{n:'04',title:tr('座舱'),en:'COCKPIT',tag:tr('整体式座舱盖 · ACES II 座椅'),text:tr('无骨架的整体式座舱盖带金色导电镀膜，把座舱内的雷达回波挡在外面。舱内有平视显示器和六块彩色液晶屏，取消了传统的机械仪表。'),basis:tr('座舱盖无骨架与镀膜有依据；舱内布置与尺寸为示意')},
  radar:{n:'05',title:tr('雷达'),en:'AN/APG-77',tag:tr('有源相控阵 · 1500–2000 个收发单元'),text:tr('AN/APG-77 有源电扫雷达，阵面固定不转、向后上方倾斜，用电子方式改变波束指向；倾斜的阵面不会把敌方雷达波直接反射回去。'),basis:tr('阵面类型有依据；收发单元数各方说法不一（约 1500 或 2000）；尺寸与倾角为示意')},
  inlet:{n:'06',title:tr('进气道'),en:'INLETS',tag:tr('加莱特进气口 · S 形管道'),text:tr('平行四边形的进气口唇边与机翼前缘对齐；进气道在机身里先上抬再内收，弯成 S 形，从正前方看不到发动机风扇叶片。本页的 S 形管道能挡住约九成从风扇直射出去的视线。'),basis:tr('进气口位置与 S 形管道有依据；唇口后掠与外倾按三视图量取；管道走向与截面为示意；遮挡率由本页模型计算')},
  engine:{n:'07',title:tr('发动机'),en:'F119-PW-100',tag:tr('2 台 · 116 / 156 kN'),text:tr('普惠 F119 小涵道比加力涡扇发动机：3 级风扇、6 级高压压气机、环形燃烧室、单级高压与低压涡轮反向旋转。不开加力推力约 116 kN，正是它让 F-22 不开加力就能超音速飞行。'),basis:tr('级数、涵道比 0.3、压比 26、推力有依据；内部尺寸按长度与直径估算')},
  nozzle:{n:'08',title:tr('矢量喷管'),en:'2D NOZZLE',tag:tr('收敛-扩散 · 俯仰 ±20°'),text:tr('矩形二维喷管，上下两块扩散调节片可以同时偏转，最多 ±20°，只在俯仰方向工作。矩形出口的边缘也做成锯齿，并且降低了红外信号。'),basis:tr('二维、±20° 俯仰有依据；调节片尺寸与铰链位置为示意')},
  weapons:{n:'09',title:tr('弹舱与武器'),en:'WEAPONS',tag:tr('8 个内部挂点 · M61A2 机炮'),text:tr('腹部主弹舱可挂 6 枚 AIM-120，两个侧弹舱各挂 1 枚 AIM-9；右翼根上方藏着一门 20 mm M61A2 机炮，备弹 480 发，炮口有可开闭的舱门。'),basis:tr('挂载数量与机炮有依据；弹舱尺寸与挂点排列为示意')},
  gear:{n:'10',title:tr('起落架'),en:'LANDING GEAR',tag:tr('前三点式'),text:tr('前起落架向前收入座舱下方，主起落架收入进气道两侧的机身里。舱门边缘同样做成锯齿形。'),basis:tr('布局有依据；位置与尺寸为估算')},
  fuel:{n:'11',title:tr('机内油箱'),en:'FUEL',tag:tr('8,200 kg（18,000 lb）'),text:tr('机内燃油约 8.2 吨，分布在机身油箱和两翼的整体油箱里。按 JP-8 密度 0.8 计算约 10.3 立方米，本页各油箱的体积加起来与之相符。'),basis:tr('机内燃油总量有依据；各油箱的位置与形状为示意')}
});
// Explode offsets (m) per system.
export const EXPLODE=Object.freeze({airframe:[0,0,0],wing:[0,1.6,0],tail:[-3.2,2.2,0],cockpit:[1.2,3.4,0],radar:[4.2,.8,0],inlet:[1.6,-.4,0],engine:[-1.2,-2.4,0],nozzle:[-4.6,-2.2,0],weapons:[0,-4.6,0],gear:[0,-3.2,0],fuel:[0,4.6,0]});

// ---------- per-mode pose ----------
const seg=(p,edges)=>{let i=0;while(i<edges.length-1&&p>=edges[i+1])i++;return i;};
export function vectorScript(t){ // seconds 0..12: δ (deg, + = exhaust up → nose up), pitch θ (deg)
  const up=smooth(1.6,3.2,t),hold=smooth(5.2,6.2,t),back=smooth(6.4,8.6,t),settle=smooth(8.8,10.4,t);
  const delta=PUBLIC.vectorDeg*(up*(1-hold))-PUBLIC.vectorDeg*.8*(hold*(1-settle));
  const theta=60*smooth(1.8,4.6,t)*(1-back);
  return {delta,theta};
}
export function sample(mode,p,params=PARAMS){
  p=clamp(p);const m=MODES[mode],t=p*m.duration;let pose={mode,p,t,phase:0,explode:0,gear:0,cut:false,ctrl:{stab:0,flap:0,ail:0,lef:0,rud:0,noz:0},att:{pitch:0,roll:0},throttle:params.throttle,labels:0};
  if(mode==='exterior'){pose.phase=seg(p,[0,.36,.68]);pose.att.roll=6*Math.sin(t*.4);pose.att.pitch=2*Math.sin(t*.3);pose.ctrl.ail=4*Math.cos(t*.4);pose.ctrl.stab=-1.5*Math.sin(t*.3);pose.throttle=MIL;pose.ctrl.noz=pose.phase===2?8*Math.sin(t*1.2):0;}
  if(mode==='explode'){pose.explode=smooth(.12,.85,p);pose.phase=seg(p,[0,.12,.8]);pose.labels=smooth(.75,.95,p);pose.gear=1;pose.throttle=0;}
  if(mode==='section'){pose.cut=true;pose.depth=p;pose.phase=Math.min(4,Math.floor(p*5));pose.gear=0;pose.throttle=0;}
  if(mode==='engine'){pose.cut=true;pose.phase=Math.min(5,Math.floor(p*6));const C=cycle(params.throttle,params.mach,params.alt);pose.engine={...C,T:thrust(params.throttle,params.mach,params.alt),ff:fuelFlow(params.throttle,params.mach,params.alt),focus:STATIONS[Math.min(6,pose.phase+(pose.phase>=4?1:0))].key};pose.ctrl.noz=0;}
  if(mode==='vector'){const s=vectorScript(t);pose.phase=seg(t,[0,1.6,4.2,6.3,9.4]);pose.ctrl.noz=s.delta;pose.att.pitch=s.theta;pose.ctrl.stab=-25*smooth(1.6,2.6,t)*(1-smooth(5.6,6.4,t))+15*smooth(6.4,7,t)*(1-smooth(8.8,9.6,t));pose.vec=pitchMoments(params.speed,Math.abs(s.delta)||params.delta,1);pose.throttle=1;}
  if(mode==='weapons'){const b=bayState(t,params.load);pose.bay=b;pose.phase=bayPhase(t);pose.throttle=MIL;}
  if(mode==='stealth'){const az=-180+360*smooth(0,.8,p);pose.az=((az%360)+360)%360>180?az:az;pose.bayOpen=Math.max(params.bay?1:0,smooth(.82,.9,p));pose.phase=p>=.82?4:Math.abs(az)<20?0:Math.abs(az)<70?1:Math.abs(az)<120?2:3;pose.db=rcsDb(az,params.rcsType,pose.bayOpen);pose.km=detectKm(pose.db);if(params.rcsType==='f22')pose.bay={main:pose.bayOpen,side:0,trap:0,store:{dx:0,dy:0,fire:false,gone:false},aim9:{dx:0,dy:0,fire:false,gone:false},avel:0,fired:-1};}
  if(mode==='compare'){pose.phase=seg(p,[0,.33,.66]);pose.show=[1,smooth(.3,.4,p),smooth(.63,.73,p)];}
  return pose;
}
