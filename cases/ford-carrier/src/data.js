import { tr } from './i18n.js';
// Pure model for the USS Gerald R. Ford (CVN-78) case: public figures, the reconstructed hull and
// flight-deck layout, EMALS launch and AAG arrestment physics, the propulsion/power estimate, the
// deck-cycle choreography and every mode's pose. No Three.js or DOM here — page, readouts and tests share it.
export const TAU=Math.PI*2;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const lerp=(a,b,t)=>a+(b-a)*t;
export const KN=.514444, G=9.80665, FT=.3048;
const D2R=Math.PI/180;

// Public figures. Sources are numbered in REFERENCES.md.
export const PUBLIC=Object.freeze({
  // Wikipedia: USS Gerald R. Ford [1]; Ford class [2]
  length:337, beamWL:41, beamDeck:78, draft:12, height:76, displacement:100000, deckLength:333,
  speed:30, crew:4539, shipCrew:2600, aircraft:75, decks:25,
  islandAft:43, islandTaller:6.1, islandOutboard:.91,
  cost:12.998, keel:'2009-11-14', launched:'2013-10-11', commissioned:'2017-07-22',
  sortieGoal:160, sortieSurge:270, nimitzSortie:120, nimitzSurge:240,
  essm:2, ram:2, ciws:3, essmCells:8, ramCells:21,
  deploySorties:10396, deployDays:239, deployNm:83476,
  // Wikipedia: EMALS [3]
  emalsStroke:91, emalsRefMass:45000, emalsRefKn:130, alternators:4, alternatorMJ:121, rpmFull:6400, rpmMaxLaunch:5205,
  recharge:45, steamMJ:95, steamKg:610, emalsMcbomf:614,
  // Wikipedia: AAG [4]; GA-EMS [5]
  wires:3, nimitzWires:4, aagFirstTrap:'2017-07-28', recordDay:167,
  // Wikipedia: A1B [6]
  reactors:2, rxMWt:700, shp:350000, shafts:4,
  // elevators [7][8]
  elevators:3, nimitzElevators:4, elevatorFt:[85,52], elevatorLb:75000,
  awe:11, aweLower:7, aweUpper:4, aweLb:24000, aweFpm:150, oldWeaponFpm:100, oldWeaponLb:10500,
  // electrical: about three times Nimitz (sources disagree on absolute values) [2][9]
  nimitzMWe:64, elecRatio:3
});

// ---------- reconstructed layout (m) ----------
// Waterline at y = 0, bow toward +x, starboard toward +z. Levels follow public draft and height;
// the deck heights between are estimates from Nimitz-class sections.
export const LV=Object.freeze({keel:-12,wl:0,main:8.2,hangarTop:16.3,flight:20});
export const SHIP=Object.freeze({stern:-168,bow:169,hullStern:-160,hullBow:168});
// Waterline and main-deck half-beams and the keel line. Midship 20.5 m gives the public 41 m waterline beam.
export function hbWL(x){
  if(x>60)return 20.5*Math.sqrt(Math.max(0,1-((x-60)/102)**2));
  if(x<-110){const t=(-110-x)/50;return 20.5-5.5*t*t;}
  return 20.5;
}
export function hbTop(x){
  if(x>40)return 3+20*Math.sqrt(Math.max(0,1-((x-40)/128)**2));
  if(x<-120){const t=(-120-x)/40;return 23-2*t*t;}
  return 23;
}
export const keelY=x=>LV.keel+16*smooth(122,168,x)+11*smooth(-95,-160,x);
const fullness=x=>clamp(Math.min((158-x)/70,(x+160)/55));
// Half-beam of the hull at station x and height y: superellipse bilge below the waterline, flare above it.
export function halfBeam(x,y){
  const yk=keelY(x);if(y<=yk||x<SHIP.hullStern||x>SHIP.hullBow)return 0;
  const bw=hbWL(x),bt=hbTop(x);
  if(y>=0)return lerp(bw,bt,clamp(y/LV.main));
  const t=clamp((y-yk)/(0-yk)),n=lerp(1.7,5,fullness(x));return bw*Math.pow(1-Math.pow(1-t,n),1/n);
}

// Flight deck outline (x, z), starboard edge aft, stern, port edge forward. 333 m long, 78 m at the widest.
// Notches are the three deck-edge elevator wells.
export const ELEVATORS=Object.freeze([
  {key:'e1',side:1,x0:2,x1:28,z0:21.5,z1:37.5},
  {key:'e2',side:1,x0:-36,x1:-10,z0:21.5,z1:37.5},
  {key:'e3',side:-1,x0:-95,x1:-69,z0:-40.5,z1:-24.5}
]);
export const DECK=Object.freeze([
  [169,6],[160,14],[140,21],[115,27],[90,31],[60,34],[40,35],[28,35.5],[28,21.5],[2,21.5],[2,35.5],[-10,35.5],[-10,21.5],[-36,21.5],[-36,35.5],
  [-60,35.8],[-120,35.5],[-150,33],[-168,29],[-168,-21],[-150,-26],[-130,-31],[-105,-35.5],[-95,-37],[-95,-24.5],[-69,-24.5],[-69,-39],
  [-40,-42.5],[10,-42.5],[30,-41],[50,-37],[70,-29.5],[100,-25],[130,-21],[150,-17],[160,-14],[169,-7]
].map(p=>Object.freeze(p)));
export function inDeck(x,z,poly=DECK){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,zi]=poly[i],[xj,zj]=poly[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c;}return c;}
export function deckEdge(x,side){ // outermost deck z at station x on one side (ignores elevator notches)
  let best=0;for(let i=0;i<DECK.length;i++){const a=DECK[i],b=DECK[(i+1)%DECK.length];if((a[0]-x)*(b[0]-x)>0||a[0]===b[0])continue;const z=lerp(a[1],b[1],(x-a[0])/(b[0]-a[0]));if(z*side>best*side)best=z;}return best;
}
// Island: 28 m long, on the starboard edge, about 43 m aft of where a Nimitz island stands. Plan size estimated from photos.
export const ISLAND=Object.freeze({x0:-78,x1:-50,z0:26,z1:35.2,top:LV.flight+21,mast:64,nimitzShift:43});
export const HANGAR=Object.freeze({x0:-102,x1:100,doors:[-5,-62]});

// Catapults: 91 m strokes. Bow pair nearly parallel to the centreline, waist pair parallel to the 9° angled deck.
const ANG=9*D2R;
const cat=(key,a,dir,title)=>{const l=Math.hypot(...dir),d=[dir[0]/l,dir[1]/l];return Object.freeze({key,title,a:Object.freeze(a),dir:Object.freeze(d),b:Object.freeze([a[0]+d[0]*PUBLIC.emalsStroke,a[1]+d[1]*PUBLIC.emalsStroke]),heading:Math.atan2(-d[1],d[0])});};
export const CATS=Object.freeze([
  cat('c1',[58,8],[1,.02],tr('1 号（舰艏右）')),cat('c2',[58,-8],[1,-.02],tr('2 号（舰艏左）')),
  cat('c3',[-30,-4],[Math.cos(ANG),-Math.sin(ANG)],tr('3 号（舰腰）')),cat('c4',[-38,-16],[Math.cos(ANG),-Math.sin(ANG)],tr('4 号（舰腰）'))
]);
export const catPoint=(c,s)=>[c.a[0]+c.dir[0]*s,c.a[1]+c.dir[1]*s];
// Landing area: the angled-deck centreline from the stern ramp; three wires 12 m apart (spacing estimated).
export const LAND=Object.freeze({o:Object.freeze([-168,8]),dir:Object.freeze([Math.cos(ANG),-Math.sin(ANG)]),n:Object.freeze([Math.sin(ANG),Math.cos(ANG)]),half:16,wires:Object.freeze([55,67,79]),glide:3.5,touch:62,runout:100});
export const landPoint=(s,off=0)=>[LAND.o[0]+LAND.dir[0]*s+LAND.n[0]*off,LAND.o[1]+LAND.dir[1]*s+LAND.n[1]*off];
export const LAND_HEADING=Math.atan2(-LAND.dir[1],LAND.dir[0]);

// Advanced weapons elevators: 7 lower-stage trunks (magazine → staging below the flight deck), 4 upper-stage hatches. Positions are schematic.
export const AWE=Object.freeze({
  lower:Object.freeze([[66,14],[66,-14],[80,14],[80,-14],[94,0],[-112,12],[-112,-12]].map(p=>Object.freeze(p))),
  upper:Object.freeze([[34,27],[40,27],[-44,28],[-132,16]].map(p=>Object.freeze(p))),
  bottom:-9,staging:LV.hangarTop,top:LV.flight
});
// Propulsion: two reactor compartments, two machinery rooms, four shafts. Arrangement is schematic.
export const PLANT=Object.freeze({
  reactors:Object.freeze([{key:'rx1',x:24},{key:'rx2',x:-8}].map(Object.freeze)),
  rooms:Object.freeze([{x0:-50,x1:-28,shafts:[-14.5,14.5]},{x0:-84,x1:-62,shafts:[-5.5,5.5]}].map(Object.freeze)),
  props:Object.freeze([{z:-14.5,x:-140},{z:14.5,x:-140},{z:-5.5,x:-150},{z:5.5,x:-150}].map(Object.freeze)),
  propR:3.2,propY:-8.8,shaftY:-6.2,rudderX:-157,rudders:Object.freeze([-9,9])
});
export const MAGAZINES=Object.freeze([{x0:58,x1:104,y0:-10,y1:0},{x0:-128,x1:-100,y0:-6,y1:2}].map(Object.freeze));
// Self-defence: positions on the sponsons are schematic; counts are public.
export const DEFENSE=Object.freeze([
  {kind:'essm',x:122,z:25,y:16.3},{kind:'essm',x:-150,z:-25,y:16.3},
  {kind:'ram',x:108,z:-23,y:16.3},{kind:'ram',x:-156,z:27,y:16.3},
  {kind:'ciws',x:138,z:19,y:16.3},{kind:'ciws',x:-118,z:-34,y:16.3},{kind:'ciws',x:-160,z:12,y:16.3}
].map(Object.freeze));

// ---------- aircraft ----------
// Dimensions and weights from manufacturers and Wikipedia; launch/approach speeds are representative values (schematic).
export const AIRCRAFT=Object.freeze({
  fa18e:Object.freeze({gear:6.3,title:tr('F/A-18E 超级大黄蜂'),short:'F/A-18E',len:18.31,span:13.62,folded:9.32,empty:14552,maxLaunch:29937,maxTrap:19958,fly:150,app:135,hook:6.6,nose:9.4}),
  f35c:Object.freeze({gear:6.0,title:tr('F-35C 闪电 II'),short:'F-35C',len:15.7,span:13.1,folded:9.47,empty:15785,maxLaunch:31751,maxTrap:21000,fly:150,app:138,hook:5.8,nose:8.4}),
  e2d:Object.freeze({gear:7.4,title:tr('E-2D 先进鹰眼'),short:'E-2D',len:17.6,span:24.56,folded:8.94,empty:18363,maxLaunch:26083,maxTrap:21000,fly:120,app:110,hook:8.2,nose:7.2}),
  ea18g:Object.freeze({gear:6.3,title:tr('EA-18G 咆哮者'),short:'EA-18G',len:18.31,span:13.62,folded:9.32,empty:15011,maxLaunch:29964,maxTrap:20800,fly:150,app:135,hook:6.6,nose:9.4})
});
export const DEFAULT_PARAMS=Object.freeze({ac:'fa18e',load:.85,wod:25,speed:30});
export const acMass=(params,trap=false)=>{const a=AIRCRAFT[params.ac];return Math.round(lerp(a.empty,trap?a.maxTrap:a.maxLaunch,clamp(params.load)));};

// ---------- EMALS ----------
// Store: 4 disk alternators × 121 MJ. At maximum launch the rotors slow 6,400 → 5,205 rpm; that is the energy drawn for
// the reference launch (45,000 kg to 130 kn), so the chain efficiency follows from the two public figures.
export const STORE=PUBLIC.alternators*PUBLIC.alternatorMJ;
export const DRAW_MAX=STORE*(1-(PUBLIC.rpmMaxLaunch/PUBLIC.rpmFull)**2);
export const KE_REF=.5*PUBLIC.emalsRefMass*(PUBLIC.emalsRefKn*KN)**2/1e6;
export const ETA=KE_REF/DRAW_MAX;
export function emalsLaunch(params=DEFAULT_PARAMS){
  const a=AIRCRAFT[params.ac],m=acMass(params),fly=a.fly*Math.sqrt(m/a.maxLaunch),endKn=Math.max(40,fly-params.wod),v=endKn*KN,L=PUBLIC.emalsStroke;
  const acc=v*v/(2*L),t=v/acc,ke=.5*m*v*v/1e6,draw=ke/ETA,rpm=PUBLIC.rpmFull*Math.sqrt(1-draw/STORE);
  return {m,fly,endKn,v,acc,g:acc/G,t,ke,draw,rpm,force:m*acc/1e3,peakMW:m*acc*v/1e6,steamKg:PUBLIC.steamKg,within:draw<=DRAW_MAX+1e-9};
}
// Tow-force profiles over the stroke, normalised so both give the same end speed. EMALS: brief ramp then flat
// (closed-loop constant force). Steam: high at the start, falling as the cylinders expand. Shapes are schematic.
export const forceShape={emals:s=>smooth(0,.03,s)/(1-.015),steam:s=>(1.42-.78*s)/(1.42-.39)};
export function emalsState(t,params=DEFAULT_PARAMS){
  const L=emalsLaunch(params),t0=EMALS_T.hold,tl=t-t0;
  let s=0,v=0,phase=0,y=0,climb=0;
  if(tl>=0&&tl<L.t){s=.5*L.acc*tl*tl;v=L.acc*tl;phase=1;}
  else if(tl>=L.t){const td=tl-L.t;s=PUBLIC.emalsStroke+L.v*td+.5*3*td*td;v=L.v+3*td;climb=td;y=Math.max(0,td*td*1.4-td*.6);phase=t<EMALS_T.recharge?2:3;}
  const drawn=Math.min(L.draw,L.draw*clamp(s/PUBLIC.emalsStroke));
  const rech=clamp((t-EMALS_T.recharge)/(EMALS_T.end-EMALS_T.recharge)),eNow=drawn*(1-rech);
  return {t,s,v,kn:v/KN,y,climb,phase,jbd:smooth(.3,1.4,t)*(1-smooth(t0+L.t+1.2,t0+L.t+2.4,t)),shuttle:Math.min(s,PUBLIC.emalsStroke),
    rpm:PUBLIC.rpmFull*Math.sqrt(1-eNow/STORE),drawn,recharge:rech,g:phase===1?L.g:0,L};
}
export const EMALS_T=Object.freeze({hold:3,recharge:8.2,end:14});

// ---------- AAG ----------
// The engine varies its resistance so every aircraft stops in about the same runout (100 m, schematic).
export function aagTrap(params=DEFAULT_PARAMS){
  const a=AIRCRAFT[params.ac],m=acMass(params,true),app=a.app*Math.sqrt(m/a.maxTrap),engKn=Math.max(40,app-params.wod),v=engKn*KN,d=LAND.runout;
  const acc=v*v/(2*d),t=v/acc,ke=.5*m*v*v/1e6,pay=Math.hypot(LAND.half,d)-LAND.half;
  return {m,app,engKn,v,acc,g:acc/G,t,ke,force:m*acc/1e3,pay,peakMW:m*acc*v/1e6,within:m<=a.maxTrap};
}
// Normalise a profile shape so its mean over the stroke is 1 (same energy as a constant force).
export function normShape(fn,n=400){let a=0;for(let i=0;i<n;i++)a+=fn((i+.5)/n);a/=n;return s=>fn(s)/a;}
export const forceTrap={aag:s=>smooth(0,.06,s)*(1-.25*smooth(.85,1,s)),mk7:s=>smooth(0,.04,s)*(.55+1.05*Math.exp(-(((s-.28)/.2)**2)))};
export const AAG_T=Object.freeze({engage:5,end:12});
export function aagState(t,params=DEFAULT_PARAMS){
  const A=aagTrap(params),w=LAND.wires[1],a=AIRCRAFT[params.ac],te=AAG_T.engage;
  let hookS,y=0,v=A.v,phase=0,gs=0,tail=0;
  if(t<te){hookS=w-A.v*(te-t);const sd=LAND.touch-hookS;y=sd>0?sd*Math.tan(LAND.glide*D2R):0;phase=0;}
  else if(t<te+A.t){const k=t-te;hookS=w+A.v*k-.5*A.acc*k*k;v=A.v-A.acc*k;phase=1;gs=A.g;}
  else{const k=t-te-A.t;hookS=w+LAND.runout-2.5*smooth(.4,2.4,k);v=0;phase=2;tail=smooth(2.6,4,k);}
  const pull=Math.max(0,hookS-w),pay=Math.hypot(LAND.half,pull)-LAND.half;
  return {t,hookS,cg:hookS+a.hook,y,v,kn:v/KN,g:gs,phase,pull,pay,engaged:t>=te,raise:tail,A,spin:pay};
}

// ---------- propulsion and power (estimates) ----------
export const POWER=Object.freeze({shaftMW:PUBLIC.shp*745.7/1e6,vMax:31,rpmMax:180,eta:.33,baseMWe:60,elecMWe:PUBLIC.nimitzMWe*PUBLIC.elecRatio});
export function power(kn=30,launches=0){
  const v=clamp(kn,0,POWER.vMax),shaft=POWER.shaftMW*(v/POWER.vMax)**3,emals=launches*DRAW_MAX/PUBLIC.recharge,elec=POWER.baseMWe+emals;
  const thermal=(shaft+elec)/POWER.eta,cap=PUBLIC.reactors*PUBLIC.rxMWt;
  return {kn:v,shaft,rpm:POWER.rpmMax*v/POWER.vMax,elec,emals,spare:POWER.elecMWe-elec,thermal,cap,load:thermal/cap,perShaft:shaft/4};
}

// ---------- deck cycle (96 s of ship time, played in 24 s) ----------
// Four aircraft launch from the four catapults, the next four taxi up behind the jet-blast deflectors and launch one
// catapult cycle later, an aircraft rides the elevator up from the hangar, weapons elevators run, and one aircraft traps.
export const DECK_T=Object.freeze({total:96,cycle:58,first:[4,10,16,22],taxi:3});
export const DECK_FLEET=Object.freeze([
  {id:'a1',type:'fa18e',cat:0,launch:4},{id:'a2',type:'f35c',cat:1,launch:10},{id:'a3',type:'fa18e',cat:2,launch:16},{id:'a4',type:'e2d',cat:3,launch:22},
  {id:'b1',type:'ea18g',cat:0,launch:68,from:[24,12.4]},{id:'b2',type:'fa18e',cat:1,launch:62,from:[24,2]},{id:'b3',type:'f35c',cat:2,launch:74,from:[-64,1.3]},{id:'b4',type:'fa18e',cat:3,launch:80,from:[-72,-10.6]}
].map(Object.freeze));
export const ELEV_RIDE=Object.freeze({key:'e2',type:'f35c',down:[8,12],up:[12,30],taxi:[34,54],from:[-23,29.5],to:[-8,25],park:[-4,15]});
export const DECK_TRAP=Object.freeze({type:'fa18e',start:82});
const pathAt=(pts,d)=>{let acc=0;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(acc+l>=d||i===pts.length-1){const k=clamp((d-acc)/l);return {p:[lerp(a[0],b[0],k),lerp(a[1],b[1],k)],h:Math.atan2(-(b[1]-a[1]),b[0]-a[0])};}acc+=l;}return {p:pts[0],h:0};};
const pathLen=pts=>pts.slice(1).reduce((s,b,i)=>s+Math.hypot(b[0]-pts[i][0],b[1]-pts[i][1]),0);
export const elevatorY=(key,t)=>key===ELEV_RIDE.key?lerp(LV.flight,LV.main,smooth(...ELEV_RIDE.down,t))+(LV.flight-LV.main)*smooth(...ELEV_RIDE.up,t):LV.flight;
export function deckState(t){
  const P={fa18e:{wod:25,load:.8},f35c:{wod:25,load:.8},e2d:{wod:25,load:.8},ea18g:{wod:25,load:.8}};
  const planes=DECK_FLEET.map(f=>{
    const c=CATS[f.cat],params={...DEFAULT_PARAMS,ac:f.type,...P[f.type]},NG=AIRCRAFT[f.type].gear,start=catPoint(c,-NG);
    let pos=start,h=c.heading,y=LV.flight,state='hold',s=0,v=0;
    if(f.from){const pts=[f.from,start],len=pathLen(pts),dep=f.launch-EMALS_T.hold-len/DECK_T.taxi;
      if(t<dep){pos=f.from;state='wait';}else if(t<f.launch-EMALS_T.hold){const k=pathAt(pts,(t-dep)*DECK_T.taxi);pos=k.p;state='taxi';}}
    const e=emalsState(t-f.launch+EMALS_T.hold,params);
    if(t>=f.launch){s=e.s;v=e.v;pos=catPoint(c,s-NG);y=LV.flight+e.y;state=e.phase===1?'launch':'airborne';}
    return {id:f.id,type:f.type,cat:f.cat,x:pos[0],z:pos[1],y,h,state,spread:state==='launch'||state==='airborne',s,v,shuttle:t>=f.launch?e.shuttle:0,jbd:e.jbd,gone:state==='airborne'&&s>PUBLIC.emalsStroke+260};
  });
  const R=ELEV_RIDE,ey=elevatorY(R.key,t);let rp=R.from,rh=0,ry=ey;
  if(t>=R.taxi[0]){const pts=[R.from,R.to,R.park],k=pathAt(pts,pathLen(pts)*smooth(R.taxi[0],R.taxi[1],t));rp=k.p;rh=k.h;ry=LV.flight;}
  planes.push({id:'r1',type:R.type,x:rp[0],z:rp[1],y:ry,h:rh,state:t<R.up[1]?'elevator':'taxi',spread:false,s:0,v:0});
  const trap=aagState(t-DECK_TRAP.start+AAG_T.engage-4,{...DEFAULT_PARAMS,ac:DECK_TRAP.type,load:.6});
  const tp=landPoint(trap.cg);planes.push({id:'t1',type:DECK_TRAP.type,x:tp[0],z:tp[1],y:LV.flight+trap.y,h:LAND_HEADING,spread:true,state:t<DECK_TRAP.start?'inbound':trap.phase===0?'approach':'trap',hookS:trap.hookS,pull:trap.pull,visible:t>=DECK_TRAP.start-8});
  // weapons elevator cars: lower stage cycles staggered, upper stage platforms rise and fall
  const awe=AWE.lower.map((_,i)=>{const k=((t/24+i/7)%1);return lerp(AWE.bottom,AWE.staging-2.4,k<.5?smooth(0,.5,k):1-smooth(.5,1,k));});
  const aweUp=AWE.upper.map((_,i)=>{const k=((t/16+i/4)%1);return smooth(.1,.3,k)*(1-smooth(.6,.8,k));});
  const launched=planes.filter(p=>p.state==='launch'||p.state==='airborne').length;
  return {t,planes,elev:ey,awe,aweUp,launched,trapped:t>=DECK_TRAP.start+4,cats:CATS.map((c,i)=>{const fl=DECK_FLEET.filter(f=>f.cat===i);const cur=planes.find(p=>p.cat===i&&(p.state==='launch'));return {shuttle:cur?cur.shuttle:0,active:!!cur};})};
}
// Parked aircraft (wings folded): starboard bow row, starboard aft row, two on the port side; hangar bays. Schematic.
export const DECK_PARKED=Object.freeze([
  ...[42,63,85,106].map(x=>[x,deckEdge(x,1)-5.6,-.06,x===85?'e2d':x===63?'ea18g':x===106?'f35c':'fa18e']),[126,deckEdge(126,1)-3,-.1,'mh60'],
  ...[-92,-106,-120,-134,-148].map(x=>[x,deckEdge(x,1)-8.6,Math.PI*.55,x===-120?'e2d':x===-148||x===-134?'mh60':'fa18e']),
  [-116,-26.5,-Math.PI*.45,'f35c'],[-138,-22.5,-Math.PI*.45,'fa18e']
].map(Object.freeze));
export const HANGAR_PARKED=Object.freeze([[12,-11,0,'fa18e'],[30,9,.06,'f35c'],[50,-9,0,'ea18g'],[74,5,0,'fa18e'],[-25,-9,-.05,'e2d'],[-48,9,Math.PI,'mh60'],[-86,-8,0,'fa18e'],[-80,9,.1,'f35c']].map(Object.freeze));
// Sortie model: launches per cycle with n catapults and a per-catapult cycle time.
export function cycleTime(aircraft=20,cats=4,per=DECK_T.cycle){return Math.ceil(aircraft/cats)*per;}

// ---------- comparison ----------
export const NIMITZ=Object.freeze({length:333,beamDeck:76.8,elevators:4,wires:4,catapult:tr('C-13 蒸汽'),island:ISLAND.x0+ISLAND.nimitzShift,mwe:PUBLIC.nimitzMWe,sortie:PUBLIC.nimitzSortie,surge:PUBLIC.nimitzSurge,crew:3200});

// Nimitz-class layout for the comparison (schematic): island 43 m further forward and longer, four elevators, four wires.
export const NIMITZ_LAYOUT=Object.freeze({
  island:Object.freeze({x0:ISLAND.x0+ISLAND.nimitzShift,x1:-3,z0:25.5,z1:35.2,top:LV.flight+19}),
  elevators:Object.freeze([{key:'n1',side:1,x0:32,x1:58,z0:21.5,z1:37.5},{key:'n2',side:1,x0:2,x1:28,z0:21.5,z1:37.5},{key:'n3',side:1,x0:-75,x1:-49,z0:21.5,z1:37.5},{key:'n4',side:-1,x0:-95,x1:-69,z0:-40.5,z1:-24.5}].map(Object.freeze)),
  wires:Object.freeze([49,61,73,85])
});

// ---------- systems, explode and modes ----------
export const SYSTEMS=Object.freeze({
  hull:{n:'01',title:tr('舰体'),en:'HULL / 25 DECKS',tag:tr('337 米长 · 吃水 12 米'),text:tr('水线宽 41 米，满载约 10 万吨。从龙骨到桅顶 76 米，内部 25 层甲板；机库甲板以下是弹药库、反应堆舱和轴系。'),basis:tr('长度、宽度、吃水、高度有依据（Wikipedia）；线型与甲板高度按尼米兹级剖面估算')},
  deck:{n:'02',title:tr('飞行甲板'),en:'FLIGHT DECK',tag:tr('333 × 78 米 · 约 5 英亩'),text:tr('斜角甲板与舰艏各有两条弹射道，降落区在左舷后方。比尼米兹级多出约 0.5 英亩，岛后移后，舰岛前方空出一整片停机与加油区。'),basis:tr('尺寸与面积有依据；甲板标线、停机位为示意')},
  island:{n:'03',title:tr('岛式上层建筑'),en:'ISLAND + DUAL BAND RADAR',tag:tr('更小、后移 43 米、高 6 米'),text:tr('舰桥与飞行指挥塔都在这里。三面各装一大一小两块平板雷达：SPY-4（S 波段）搜远，SPY-3（X 波段）跟踪近处目标，取代以前十几副旋转天线。'),basis:tr('后移 140 英尺、高 20 英尺、外移 3 英尺有依据；岛的平面尺寸按照片估算')},
  emals:{n:'04',title:tr('电磁弹射 EMALS'),en:'ELECTROMAGNETIC LAUNCH',tag:tr('4 部 · 91 米直线电机'),text:tr('甲板下是 91 米长的直线感应电机，只给滑块附近的线圈通电。能量来自 4 台盘式交流发电机（飞轮），每台存 121 MJ，弹射后 45 秒充满。'),basis:tr('行程、储能、转速、回充时间有依据（Wikipedia）；储能间位置为示意')},
  aag:{n:'05',title:tr('先进拦阻装置 AAG'),en:'ADVANCED ARRESTING GEAR',tag:tr('3 根拦阻索'),text:tr('飞机尾钩钩住钢索，钢索从甲板两侧的滑轮放出，带动甲板下的水涡轮和感应电机吸收能量。电机实时调整阻力，重飞机和轻无人机都能拉停。'),basis:tr('3 根索、水涡轮 + 感应电机有依据（GA-EMS、Wikipedia）；索距、滑跑距离为示意')},
  elevators:{n:'06',title:tr('升降机'),en:'AIRCRAFT + WEAPONS ELEVATORS',tag:tr('3 部飞机升降机 · 11 部武器升降机'),text:tr('右舷岛前两部、左舷一部舷边升降机，平台 26 × 16 米。11 部先进武器升降机用直线电机代替钢缆，载重 24,000 磅、每分钟 150 英尺，把弹药从弹药库直接送到甲板下的备弹区。'),basis:tr('数量、尺寸、载重、速度有依据；武器升降机位置为示意')},
  hangar:{n:'07',title:tr('机库'),en:'HANGAR BAYS',tag:tr('3 个库区 · 防火隔门'),text:tr('飞行甲板下两层是机库，被两道防火隔门分成三个库区，每个库区对着一部升降机。机库上方是走廊甲板，弹射器和拦阻装置的机器都藏在这一层附近。'),basis:tr('库区数与升降机对应关系按尼米兹级；高度与长度为估算')},
  reactor:{n:'08',title:tr('A1B 反应堆与轴系'),en:'2 × A1B REACTORS / 4 SHAFTS',tag:tr('2 座压水堆 · 4 根轴'),text:tr('两座贝克特尔 A1B 压水堆产生蒸汽，推动汽轮机带 4 根螺旋桨轴，也带动汽轮发电机。发电能力约为尼米兹级的 3 倍，为电磁弹射、雷达和将来的激光武器留足余量。'),basis:tr('2 堆 4 轴、约 3 倍电力有依据；单堆功率、轴功率为 Wikipedia 估算；舱室布置为示意')},
  defense:{n:'09',title:tr('自卫武器'),en:'SELF-DEFENSE',tag:tr('ESSM × 2 · RAM × 2 · 密集阵 × 3'),text:tr('航母主要靠护航舰保护自己，舰上只留近防：两座 8 联装改进型海麻雀、两座 21 联装拉姆导弹和三座密集阵近防炮，装在甲板四角的舷台上。'),basis:tr('型号与数量有依据（Wikipedia）；舷台位置为示意')},
  airwing:{n:'10',title:tr('舰载机联队'),en:'CARRIER AIR WING',tag:tr('75 架以上'),text:tr('超级大黄蜂、F-35C、咆哮者、E-2D 鹰眼和 MH-60 直升机。甲板上停的是收起机翼的状态；机库里还停着一部分。'),basis:tr('机型与机体尺寸有依据；停放位置与数量为示意')}
});
export const EXPLODE=Object.freeze({
  airwing:[0,96,0],island:[0,80,14],deck:[0,58,0],emals:[0,38,0],aag:[0,38,0],elevators:[0,30,30],hangar:[0,16,0],defense:[0,8,0],reactor:[0,-34,0],hull:[0,0,0]
});
export const MODES=Object.freeze({
  exterior:{title:tr('外观'),en:'EXTERIOR',duration:14,phases:[tr('全舰'),tr('岛式上层建筑'),tr('飞行甲板')],text:tr('在海上的福特号：337 米长的舰体、78 米宽的飞行甲板和后移的小舰岛。拖动旋转，从舰艏、舰尾、正上方看。')},
  explode:{title:tr('拆解'),en:'EXPLODE',duration:9,phases:[tr('整舰'),tr('飞行甲板与舰岛升起'),tr('弹射器、拦阻装置与机库'),tr('十个系统')],text:tr('把舰载机、舰岛、飞行甲板、弹射与拦阻机器、升降机、机库和反应堆一层层分开。点击任一部件看说明。')},
  section:{title:tr('剖视'),en:'SECTION',duration:12,phases:[tr('飞行甲板'),tr('走廊甲板：弹射槽与拦阻机'),tr('机库'),tr('弹药库与武器升降机'),tr('反应堆与轴系')],text:tr('沿中线剖开，从上往下看一艘航母的内部：甲板下的弹射槽、三段机库、弹药库、武器升降机井、两座反应堆和四根螺旋桨轴。')},
  emals:{title:tr('电磁弹射'),en:'EMALS',duration:14,phases:[tr('张力检查'),tr('弹射'),tr('离舰'),tr('飞轮回充')],text:tr('选机型、调重量和甲板风，看直线电机把飞机在 91 米内推到起飞速度：加速度、用时、动能，以及飞轮转速掉了多少。')},
  aag:{title:tr('拦阻着舰'),en:'ARRESTED LANDING',duration:12,phases:[tr('下滑进近'),tr('钩住 2 号索'),tr('拦停'),tr('复位')],text:tr('飞机以 3.5° 下滑，尾钩钩住 2 号索。钢索从两侧放出，甲板下的水涡轮和电机按飞机重量调整阻力，在约 100 米内把它拉停。')},
  deck:{title:tr('甲板调度'),en:'FLIGHT OPS',duration:24,phases:[tr('第一波弹射'),tr('滑行就位'),tr('升降机送机'),tr('第二波弹射'),tr('回收')],text:tr('96 秒的甲板作业按 4 倍速播放：四部弹射器轮流弹射，下一架滑到偏流板后面，升降机从机库送上飞机，武器升降机上下运弹，最后一架着舰。')},
  power:{title:tr('核动力'),en:'NUCLEAR POWER',duration:10,phases:[tr('反应堆'),tr('蒸汽'),tr('汽轮机与轴'),tr('电力分配')],text:tr('两座 A1B 反应堆加热一回路水，蒸汽推动汽轮机带 4 根轴，也推动发电机。拖动航速，看轴功率按速度三次方变化。')},
  compare:{title:tr('对比'),en:'FORD vs NIMITZ',duration:8,phases:[tr('同一比例：福特号与尼米兹号'),tr('岛后移 43 米'),tr('升降机 4 → 3、拦阻索 4 → 3')],text:tr('与尼米兹级（示意重建）同比例并排：舰岛更小、后移 43 米，升降机少一部，蒸汽弹射换成电磁弹射，拦阻索从 4 根减到 3 根。')}
});
const segPhase=(p,b)=>{let i=0;while(i<b.length&&p>=b[i])i++;return i;};
export function sample(mode,p,params=DEFAULT_PARAMS){
  p=clamp(p);const m=MODES[mode],t=p*m.duration;
  if(mode==='exterior')return {mode,p,t,phase:segPhase(p,[.36,.68]),look:p,water:1};
  if(mode==='explode'){const e=smooth(.05,.75,p);return {mode,p,t,phase:segPhase(p,[.12,.4,.75]),explode:e,lift:[smooth(.05,.4,p),smooth(.3,.75,p)],labels:smooth(.78,.95,p)};}
  if(mode==='section')return {mode,p,t,phase:segPhase(p,[.18,.38,.6,.8]),depth:p,awe:AWE.lower.map((_,i)=>lerp(AWE.bottom,AWE.staging-2.4,.5-.5*Math.cos(TAU*(t/8+i/7))))};
  if(mode==='emals'){const tt=t,e=emalsState(tt,params);return {mode,p,t:tt,phase:e.phase,emals:e};}
  if(mode==='aag'){const a=aagState(t,params);return {mode,p,t,phase:Math.min(3,a.phase+(a.phase===2&&a.raise>0?1:0)),aag:a};}
  if(mode==='deck'){const st=p*DECK_T.total,d=deckState(st);return {mode,p,t:st,phase:segPhase(st,[24,34,58,80]),deck:d};}
  if(mode==='power'){const w=power(params.speed);return {mode,p,t,phase:segPhase(p,[.25,.5,.75]),power:w,flow:p};}
  return {mode,p,t,phase:segPhase(p,[.34,.67]),show:[1,smooth(.3,.45,p),smooth(.64,.8,p)]};
}
