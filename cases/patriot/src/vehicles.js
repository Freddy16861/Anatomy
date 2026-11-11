import * as T from 'three';
import {mesh,roundedBox,cylY,lathe,tube,V,bake} from './geo.js';
import {materials,textTex} from './materials.js';
import {PUBLIC} from './data.js';
// Vehicle builders. Every vehicle is a group standing on the ground (y = 0), centred, driving toward +x.
// Proportions follow the reference photos and the published HEMTT / 5-ton dimensions; small details are illustrative.
const box=(p,x0,x1,y0,y1,z0,z1,mat,o={})=>mesh(new T.BoxGeometry(x1-x0,y1-y0,z1-z0),mat,p,{p:[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],...o});
const rbox=(p,x0,x1,y0,y1,z0,z1,mat,r=.05)=>mesh(roundedBox(x1-x0,y1-y0,z1-z0,r),mat,p,{p:[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2]});
export {box,rbox};
// Tyre + rim + hub bolts, axis along z.
const TYRE={};
function tyreGeo(r,w){const k=r.toFixed(2)+w;if(!TYRE[k]){const h=w/2,pr=[[r*.62,-h],[r*.93,-h],[r*.99,-h*.7],[r,-h*.3],[r,h*.3],[r*.99,h*.7],[r*.93,h],[r*.62,h]];const g=lathe(pr,28);g.rotateX(Math.PI/2);TYRE[k]=g;}return TYRE[k];}
export function wheel(p,x,z,r=.62,w=.42,side=1){const M=materials();
  mesh(tyreGeo(r,w),M.rubber,p,{p:[x,r,z]});
  mesh(cylY(r*.6,w*.9,20),M.hub,p,{p:[x,r,z],r:[Math.PI/2,0,0]});
  mesh(cylY(r*.24,.12,14),M.darkSteel,p,{p:[x,r,z+side*w*.46],r:[Math.PI/2,0,0]});
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;mesh(cylY(.025,.06,6),M.steel,p,{p:[x+Math.cos(a)*r*.33,r+Math.sin(a)*r*.33,z+side*w*.5],r:[Math.PI/2,0,0]});}}
// Generic hinge-latched hatch / panel with a handle on a side wall.
export function panel(p,x,y,z,w,h,side,mat){const M=materials();const t=.03;mesh(new T.BoxGeometry(w,h,t),mat,p,{p:[x,y,z+side*t/2]});
  mesh(new T.BoxGeometry(.12,.03,.05),M.darkSteel,p,{p:[x+w*.35,y,z+side*(t+.02)]});}

// ---------------- HEMTT (M983 tractor, M977 cargo, M985 with crane) ----------------
// kind: 'tractor' (L 8.92 m, fifth wheel) or 'cargo' (L 10.2 m, flat bed). Returns {g, L, fifth:[x,y]}.
export function hemtt(kind='tractor'){
  const M=materials(),g=new T.Group(),L=kind==='tractor'?PUBLIC.hemtt.L:10.2,W=PUBLIC.hemtt.W,H=PUBLIC.hemtt.H,fx=L/2,r=.62;
  // axles: front pair and rear pair, pair centres 4.6 m apart (tractor) or 5.6 m (cargo)
  const fC=fx-1.85,rC=fC-(kind==='tractor'?PUBLIC.hemtt.wb:5.6),axles=[fC+.76,fC-.76,rC+.76,rC-.76];
  for(const ax of axles)for(const s of [1,-1])wheel(g,ax,s*(W/2-.23),r,.42,s);
  for(const s of [1,-1])box(g,-fx+.2,fx-.4,.78,1.06,s*.42,s*.62,M.darkSteel);                // frame rails
  for(const ax of axles)box(g,ax-.06,ax+.06,.55,.7,-.95,.95,M.darkSteel);                     // axles
  // fenders over the front pair and the rear pair
  for(const c of [fC,rC])for(const s of [1,-1]){box(g,c-1.45,c+1.45,1.3,1.36,s*(W/2-.45),s*(W/2+.01),M.camo);box(g,c-1.45,c-1.39,.95,1.3,s*(W/2-.45),s*(W/2+.01),M.camo);box(g,c+1.39,c+1.45,.95,1.3,s*(W/2-.45),s*(W/2+.01),M.camo);}
  // cab: forward control, flat face, two-piece windscreen
  const c0=fx-2.25,c1=fx-.12;rbox(g,c0,c1,1.2,H-.02,-W/2,W/2,M.camo,.09);
  box(g,c1-.02,c1+.02,2.0,2.62,-1.06,-.06,M.glass);box(g,c1-.02,c1+.02,2.0,2.62,.06,1.06,M.glass);
  for(const s of [1,-1]){box(g,c0+.6,c1-.35,1.95,2.55,s*(W/2)-.01,s*(W/2)+.01,M.glass);panel(g,c0+1.05,1.75,s*W/2,1.0,1.1,s,M.camo);
    mesh(cylY(.015,.6,6),M.darkSteel,g,{p:[c1-.1,2.45,s*(W/2+.35)],r:[Math.PI/2,0,0]});box(g,c1-.18,c1-.02,2.2,2.6,s*(W/2+.6),s*(W/2+.68),M.black);}
  box(g,fx-.15,fx+.08,.55,1.2,-1.1,1.1,M.darkSteel);                                          // bumper / grille
  for(let i=0;i<7;i++)box(g,fx+.08,fx+.1,.7+i*.07,.73+i*.07,-.7,.7,M.black);
  for(const s of [1,-1]){mesh(cylY(.1,.06,14),M.lamp,g,{p:[fx+.1,.95,s*.92],r:[0,0,Math.PI/2]});box(g,fx+.05,fx+.12,.62,.7,s*.98,s*1.1,M.red);}
  mesh(cylY(.06,.5,10),M.darkSteel,g,{p:[fx-.9,H+.1,0]});box(g,c0+.5,c0+1.2,H,H+.06,-.4,.4,M.camo);   // roof vent, hatch
  // behind the cab: air intake + exhaust stack, tool boxes, fuel tank
  box(g,c0-.75,c0-.05,1.1,2.55,-W/2+.05,-W/2+.75,M.camo);mesh(cylY(.08,1.4,12),M.darkSteel,g,{p:[c0-.35,3.1,-W/2+.35]});mesh(cylY(.1,.18,12),M.black,g,{p:[c0-.35,3.85,-W/2+.35]});
  box(g,c0-.75,c0-.05,1.1,1.9,W/2-.75,W/2-.05,M.camo);
  for(const s of [1,-1]){const tk=mesh(cylY(.3,1.2,20),M.camo,g,{p:[rC+2.0,.95,s*(W/2-.32)],r:[0,0,Math.PI/2]});tk.scale.set(1,1,.9);}
  const st=new T.Mesh(new T.PlaneGeometry(1.2,.3),M.stencil);st.position.set(c0+1.2,1.5,W/2+.02);g.add(st);
  if(kind==='tractor'){box(g,rC-1.3,c0-.8,1.06,1.14,-1.0,1.0,M.darkSteel);mesh(cylY(.62,.12,24),M.darkSteel,g,{p:[rC,1.2,0]});
    box(g,c0-1.6,c0-.8,1.14,1.9,-.5,.5,M.camo);}                                                  // fifth wheel, hose rack
  else{box(g,-fx,c0-.8,1.14,1.32,-W/2,W/2,M.camo);for(const s of [1,-1])box(g,-fx,c0-.8,1.32,1.62,s*W/2-.04*s,s*W/2,M.camo);box(g,-fx,-fx+.06,1.32,1.62,-W/2,W/2,M.camo);}
  return {g,L,fifth:[rC,1.26],bed:[-fx,c0-.8,1.32]};
}

// ---------------- 5-ton 6×6 (M927 class) for the ECS and the antenna mast ----------------
export function fiveTon(){
  const M=materials(),g=new T.Group(),L=9.0,W=2.44,fx=L/2,r=.56;
  for(const ax of [fx-1.0,-1.2,-2.6])for(const s of [1,-1])wheel(g,ax,s*(W/2-.25),r,.38,s);
  for(const s of [1,-1])box(g,-fx+.1,fx-.3,.72,.98,s*.38,s*.56,M.darkSteel);
  // long hood, cab, front fenders
  rbox(g,fx-1.75,fx-.05,1.0,1.95,-.75,.75,M.camo,.06);for(const s of [1,-1])rbox(g,fx-1.8,fx-.3,1.0,1.28,s*.75,s*1.2,M.camo,.04);
  box(g,fx-.08,fx+.02,1.05,1.85,-.6,.6,M.black);for(const s of [1,-1])mesh(cylY(.11,.06,14),M.lamp,g,{p:[fx-.1,1.4,s*.95],r:[0,0,Math.PI/2]});
  box(g,fx-.1,fx+.15,.55,.75,-1.15,1.15,M.darkSteel);
  rbox(g,fx-3.0,fx-1.7,1.05,2.75,-W/2+.05,W/2-.05,M.camo,.06);box(g,fx-1.72,fx-1.68,2.0,2.6,-1.0,1.0,M.glass);
  for(const s of [1,-1])box(g,fx-2.7,fx-1.95,1.95,2.5,s*(W/2-.05)-.01,s*(W/2-.05)+.01,M.glass);
  mesh(cylY(.07,1.2,10),M.darkSteel,g,{p:[fx-1.75,2.4,-.95]});
  box(g,-fx,fx-3.05,1.1,1.3,-W/2,W/2,M.camo);                                                   // bed
  return {g,L,bed:[-fx,fx-3.05,1.3]};
}

// ---------------- M860 semi-trailer chassis (shared by the launcher and the radar) ----------------
// front = +x side (gooseneck); for the radar the trailer is built the same way and the group is turned around.
export function m860(g,{x0,x1,deck,neck}){
  const M=materials(),W=2.44;
  for(const s of [1,-1])box(g,x0,neck,deck-.32,deck,s*.48,s*.7,M.darkSteel);
  box(g,x0,neck,deck-.06,deck,-W/2,W/2,M.camo);                                                    // deck
  // gooseneck rising over the tractor's fifth wheel
  box(g,neck-.2,x1,deck,deck+.3,-1.05,1.05,M.camo);box(g,neck-.4,neck,deck-.2,deck+.3,-1.05,1.05,M.camo);mesh(cylY(.06,.3,10),M.steel,g,{p:[x1-.75,deck-.15,0]});
  // tandem axles near the rear with dual wheels, spring hangers, mud flaps
  const ax=[x0+1.25,x0+2.55];for(const a of ax){for(const s of [1,-1]){wheel(g,a,s*.95,.52,.32,s);wheel(g,a,s*.6,.52,.3,s);}box(g,a-.06,a+.06,.46,.58,-1.0,1.0,M.darkSteel);}
  for(const s of [1,-1]){box(g,ax[0]-.75,ax[1]+.75,1.05,1.12,s*.82,s*1.22,M.camo);box(g,x0+.05,x0+.12,.35,1.0,s*.6,s*1.15,M.black);}
  box(g,x0-.06,x0+.04,.6,deck-.05,-1.1,1.1,M.darkSteel);for(const s of [1,-1]){box(g,x0-.08,x0-.04,.75,.9,s*.85,s*1.05,M.red);}
  // landing gear legs behind the gooseneck
  for(const s of [1,-1]){box(g,neck-.9,neck-.75,.12,deck-.2,s*.82,s*.95,M.darkSteel);box(g,neck-1.0,neck-.65,0,.06,s*.72,s*1.05,M.darkSteel);}
}
// Outrigger arm: pivots at (px,py,pz) on the trailer side; stowed along the side, deployed out and down to a pad.
export function outrigger(g,[px,py,pz],side,dirX,len=2.0){
  const M=materials(),piv=new T.Group();piv.position.set(px,py,pz);g.add(piv);piv.userData.dynamic=true;
  const arm=new T.Group();piv.add(arm);
  box(arm,0,len,-.07,.07,-.07,.07,M.camo);box(arm,len-.1,len+.05,-.08,.12,-.09,.09,M.darkSteel);
  bake(arm);const jack=new T.Group();jack.position.x=len-.02;jack.userData.dynamic=true;arm.add(jack);
  mesh(cylY(.05,1,10),M.steel,jack,{p:[0,-.5,0],shadow:false});const pad=mesh(cylY(.22,.05,16),M.darkSteel,jack,{p:[0,-1,0],shadow:false});
  function set(t){// t 0 stowed → 1 deployed: swing out to 62°, tip down 10°, jack screws down to the ground
    const yaw=lerp(0,62,t)*Math.PI/180*side*(dirX>0?1:-1);piv.rotation.set(0,(dirX>0?0:Math.PI)+yaw,0);
    const tilt=lerp(0,10,t)*Math.PI/180;arm.rotation.z=-tilt;jack.rotation.z=tilt;
    const ext=lerp(.25,Math.max(.25,py-len*Math.sin(tilt)),t);jack.children[0].scale.y=ext;jack.children[0].position.y=-ext/2;pad.position.y=-ext;}
  set(0);return {set,piv};
}
const lerp=(a,b,t)=>a+(b-a)*t;

// ---------------- the four battery support vehicles ----------------
export function createECS(){const M=materials(),v=fiveTon(),g=v.g,[b0,b1,by]=v.bed;
  rbox(g,b0+.1,b1-.15,by,by+2.2,-1.18,1.18,M.camo,.05);                                            // shelter
  for(const s of [1,-1]){box(g,b1-.4,b1-.15,by+1.2,by+2.0,s*.25,s*1.05,M.olive);for(let i=0;i<6;i++)box(g,b1-.16,b1-.14,by+1.25+i*.12,by+1.3+i*.12,s*.3,s*1.0,M.black);} // two external air conditioners
  panel(g,b0+.11,by+.95,0,.04,1.8,1,M.camo);box(g,b0-.6,b0+.1,by-.9,by-.84,-.45,.45,M.darkSteel);box(g,b0-.6,b0-.54,by-.9,by,-.45,.45,M.darkSteel); // door + steps
  box(g,b0+.4,b0+1.0,by+.2,by+.9,1.18,1.25,M.olive);                                                  // filter unit
  for(const [x,s] of [[b0+.5,1],[b0+.9,-1],[b1-.8,1]])mesh(cylY(.012,3.2,5),M.black,g,{p:[x,by+3.8,s*1.05]});
  for(const s of [1,-1])for(let i=0;i<3;i++)panel(g,b0+1.0+i*1.2,by+1.0,s*1.18,.9,1.3,s,M.camo);
  return {g,anchor:V(b0+1.5,by+2.4,0)};}
export function createEPP(){const M=materials(),v=hemtt('cargo'),g=v.g,[b0,b1,by]=v.bed;
  for(const [x0,x1] of [[b0+.15,b0+2.55],[b0+2.75,b1-.15]]){rbox(g,x0,x1,by,by+1.65,-1.12,1.12,M.camo,.05);
    for(const s of [1,-1]){for(let i=0;i<8;i++)box(g,x0+.25,x1-.25,by+.35+i*.14,by+.4+i*.14,s*1.12,s*1.15,M.black);}
    mesh(cylY(.07,.7,10),M.darkSteel,g,{p:[x1-.35,by+2.0,.6]});}
  for(const s of [1,-1]){const tk=mesh(cylY(.32,1.0,20),M.camo,g,{p:[b0+2.65,by+.4,s*.75],r:[0,0,Math.PI/2]});tk.scale.set(1,1,.9);}
  return {g,anchor:V(b0+1.4,by+2.0,0)};}
export function createAMG(){const M=materials(),v=fiveTon(),g=v.g,[b0,b1,by]=v.bed;
  rbox(g,b1-2.0,b1-.2,by,by+1.4,-1.1,1.1,M.camo,.05);box(g,b0+.2,b0+1.2,by,by+.6,-1.1,1.1,M.camo);
  const base=[b0+.7,by+.6,0];box(g,base[0]-.35,base[0]+.35,by+.6,by+1.0,-.35,.35,M.darkSteel);
  const mast=new T.Group();mast.position.set(...base);mast.userData.dynamic=true;g.add(mast);
  // telescoping sections (shown fully raised in the battery, retracted on the move)
  const secs=[];for(let i=0;i<5;i++){const s=mesh(cylY(.16-.022*i,6.2,12),i%2?M.olive:M.camo,mast,{p:[0,3.1,0]});secs.push(s);}
  const head=new T.Group();mast.add(head);box(head,-.06,.06,-.06,.06,-1.6,1.6,M.darkSteel);
  for(const z of [-1.3,1.3])for(const d of [1,-1]){const a=new T.Group();a.position.set(0,0,z);head.add(a);
    const dish=mesh(new T.SphereGeometry(.55,20,10,0,Math.PI*2,0,Math.PI*.32),M.green,a,{p:[d*.05,0,0],r:[0,0,d*Math.PI/2]});mesh(cylY(.03,.55,6),M.darkSteel,a,{p:[d*.3,0,0],r:[0,0,Math.PI/2]});}
  bake(head);const guy=[];for(const [x,z] of [[3,2.6],[-3.5,2.6],[3,-2.6],[-3.5,-2.6]]){const l=new T.Line(new T.BufferGeometry().setFromPoints([V(),V()]),new T.LineBasicMaterial({color:0x2a2a26}));l.userData.end=[x,z];l.userData.keep=true;g.add(l);guy.push(l);}
  function setMast(k){const top=lerp(.5,PUBLIC.amgMast-by-.6,k);const sl=Math.min(top,top/5+.4);secs.forEach((s,i)=>{const y0=i*(top-sl)/4;s.scale.y=sl/6.2;s.position.y=y0+sl/2;});head.position.y=top;
    guy.forEach(l=>{const [x,z]=l.userData.end,pos=l.geometry.attributes.position;pos.setXYZ(0,base[0],base[1]+top*.85,0);pos.setXYZ(1,base[0]+x*k*2.2,0,z*k*2.2);pos.needsUpdate=true;l.visible=k>.3;});}
  setMast(1);return {g,setMast,anchor:()=>V(base[0],base[1]+head.position.y,0)};}
