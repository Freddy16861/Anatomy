import * as T from 'three';
import {mesh,roundedBox,cylY,tube,V,bake,capsuleBetween} from './geo.js';
import {PUBLIC,clamp,lerp,mix} from './data.js';
import {between} from './cart.js';

// Surgeon console (metres; origin on the floor under the base centre, the surgeon sits on the +z side).
// Width, depth and the 1.30–2.00 m height range from the readiness guide; the open frame — rear tower, top beam,
// floating viewer head, armrest, hand controllers and pedal tray — follows Intuitive's product photos (proportions 推测).
export const CONSOLE=Object.freeze({w:PUBLIC.console.w,d:PUBLIC.console.d,viewer:[0,1.31,.26],hand:[.17,.98,.42],shoulder:[.19,1.12,.66]});
export function createConsole(M,{surgeon=true}={}){
  const root=new T.Group(),stat=new T.Group();root.add(stat);const W=CONSOLE.w,D=CONSOLE.d;
  mesh(roundedBox(W,.09,D,.035),M.white,stat,{p:[0,.075,0]});mesh(roundedBox(W+.02,.05,D+.02,.02),M.black,stat,{p:[0,.03,0]});
  mesh(roundedBox(.6,.02,.3,.01),M.blackMatte,stat,{p:[0,.125,.3]});
  [[-.2,.36],[-.12,.36],[.08,.33],[.15,.33],[.08,.42],[.15,.42]].forEach(([x,z])=>mesh(roundedBox(.06,.025,.08,.008),M.joint,stat,{p:[x,.145,z],r:[-.2,0,0]}));
  mesh(roundedBox(.52,1.42,.32,.08),M.white,stat,{p:[0,.12+.71,-.34]});
  const logo=new T.Mesh(new T.PlaneGeometry(.06,.36),M.logo);logo.position.set(.261,1.0,-.3);logo.rotation.set(0,Math.PI/2,Math.PI/2);stat.add(logo);
  mesh(roundedBox(.17,.11,.66,.05),M.white,stat,{p:[0,1.50,-.07]});mesh(roundedBox(.12,.16,.1,.04),M.white,stat,{p:[0,1.41,.2]});
  // viewer head: white shell, black forehead glass, two blue-lit eyepieces, the side dial (photo)
  const head=new T.Group();head.position.set(...CONSOLE.viewer);stat.add(head);
  mesh(roundedBox(.46,.3,.38,.11),M.white,head);mesh(roundedBox(.41,.19,.05,.05),M.glass,head,{p:[0,-.02,.18],r:[-.3,0,0]});
  for(const s of [-1,1]){mesh(new T.CircleGeometry(.018,24),M.blueLed,head,{p:[s*.032,-.01,.203],r:[-.3,0,0]});
    mesh(new T.TorusGeometry(.032,.008,10,32),M.blueLed,head,{p:[s*.231,0,.02],r:[0,Math.PI/2,0]});mesh(new T.CircleGeometry(.026,24),M.black,head,{p:[s*.232,0,.02],r:[0,s*Math.PI/2,0]});}
  mesh(roundedBox(.56,.55,.4,.06),M.white,stat,{p:[0,.4,-.06]});
  mesh(roundedBox(.84,.07,.15,.03),M.white,stat,{p:[0,.83,.33]});mesh(roundedBox(.8,.02,.12,.01),M.blackMatte,stat,{p:[0,.87,.34]});
  for(const s of [-1,1])mesh(roundedBox(.06,.2,.08,.02),M.white,stat,{p:[s*.36,.72,.24]});
  mesh(roundedBox(.16,.015,.1,.005),M.smallScreen,stat,{p:[0,.88,.3],r:[-.2,0,0]});
  bake(stat);
  // hand controllers: pivot under the viewer, two links, a white gimbal ring and a black textured grip
  const hands=[1,-1].map(s=>{const g=new T.Group();root.add(g);const mk=(geo,mat)=>{const m=mesh(geo,mat,g);m.userData.dynamic=true;return m;};
    return {s,g,l1:mk(cylY(.018,1,16),M.white),l2:mk(cylY(.015,1,16),M.white),j:mk(new T.SphereGeometry(.026,20,14),M.joint),
      ring:mk(new T.TorusGeometry(.035,.007,10,36,Math.PI*1.4),M.white),grip:mk(cylY(.011,.07,18),M.black),loops:[mk(new T.TorusGeometry(.014,.003,8,20),M.joint),mk(new T.TorusGeometry(.014,.003,8,20),M.joint)]};});
  let person=null;if(surgeon)person=createSurgeon(M);if(person)root.add(person.root);
  function update({hand=[0,0],sit=1,headIn=1,grip=1,clutch=false}={}){
    hands.forEach(h=>{const hp=[h.s*CONSOLE.hand[0]+(hand[0]||0)*.001,CONSOLE.hand[1]+(hand[1]||0)*.001,CONSOLE.hand[2]],piv=[h.s*.16,1.02,-.06],el=[h.s*.21,1.08,.18];
      between(h.l1,piv,el,[1,0,0]);between(h.l2,el,[hp[0],hp[1]+.035,hp[2]-.02],[1,0,0]);h.j.position.set(...el);
      h.ring.position.set(hp[0],hp[1]+.012,hp[2]);h.ring.rotation.set(0,0,Math.PI*.8);h.grip.position.set(...hp);h.grip.rotation.set(Math.PI/2*.85,0,0);
      h.loops.forEach((l,k)=>{l.position.set(hp[0]+(k?-.012:.012)*h.s,hp[1]+.008,hp[2]+.03);l.rotation.set(0,Math.PI/2,0);});
      h.grip.material=clutch?M.blueLed:M.black;});
    if(person)person.pose({sit,headIn,grip,hand});}
  update();
  return {root,update,hands,person};
}

// A seated surgeon in scrubs (示意): capsules for limbs, two-link arm IK to the grips, feet on the pedals.
export function createSurgeon(M){
  const root=new T.Group(),U=cylY(1,1,14),S=new T.SphereGeometry(1,20,14),mk=(g,m)=>{const x=new T.Mesh(g,m);x.castShadow=true;root.add(x);return x;};
  const stool=new T.Group();root.add(stool);mesh(cylY(.2,.06,28),M.stool,stool,{p:[0,.54,0]});mesh(cylY(.025,.42,12),M.metal,stool,{p:[0,.3,0]});for(let k=0;k<5;k++){const a=k/5*Math.PI*2;mesh(new T.BoxGeometry(.03,.025,.26),M.stool,stool,{p:[Math.sin(a)*.12,.06,Math.cos(a)*.12],r:[0,a,0]});mesh(new T.SphereGeometry(.025,10,8),M.rubber,stool,{p:[Math.sin(a)*.25,.03,Math.cos(a)*.25]});}
  const torso=mk(U,M.scrubs),pelvis=mk(S,M.scrubs),head=mk(S,M.skin),cap=mk(new T.SphereGeometry(1,20,10,0,Math.PI*2,0,Math.PI*.55),M.cap),neck=mk(U,M.skin);
  const limbs=[...Array(8)].map((_,k)=>mk(U,k<4?M.scrubs:M.scrubs)),hands=[mk(S,M.skin),mk(S,M.skin)],shoes=[mk(new T.BoxGeometry(.1,.07,.26),M.rubber),mk(new T.BoxGeometry(.1,.07,.26),M.rubber)];
  function ik2(a,b,l1,l2,bend){const d=Math.min(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l1+l2-1e-4),m=mix(a,b,.5),h=Math.sqrt(Math.max(0,l1*l1-(d/2)**2));return [m[0]+bend[0]*h,m[1]+bend[1]*h,m[2]+bend[2]*h];}
  function pose({sit=1,headIn=1,hand=[0,0]}={}){const z0=lerp(1.25,.86,sit);stool.position.set(0,0,z0);
    const hip=[0,.64,z0-.02],sh=[0,lerp(1.32,1.13,sit),lerp(z0-.04,.66,sit)],hd=[0,lerp(1.5,1.27,headIn*sit+(1-sit)*0),lerp(z0-.06,.52,headIn*sit)];
    capsuleBetween(torso,hip,sh,.16);torso.scale.x=.17;torso.scale.z=.12;pelvis.position.set(...hip);pelvis.scale.set(.17,.1,.13);
    capsuleBetween(neck,sh,hd,.045);head.position.set(...hd);head.scale.set(.085,.105,.1);cap.position.set(hd[0],hd[1]+.01,hd[2]);cap.scale.set(.092,.11,.105);
    [1,-1].forEach((s,k)=>{const S0=[s*.19,sh[1]-.02,sh[2]],H=sit>.5?[s*CONSOLE.hand[0]+(hand[0]||0)*.001,CONSOLE.hand[1]+(hand[1]||0)*.001-.005,CONSOLE.hand[2]+.04]:[s*.24,.72,z0+.05];
      const E=ik2(S0,H,.3,.29,[s*.6,-.75,.25]);capsuleBetween(limbs[k*2],S0,E,.05);capsuleBetween(limbs[k*2+1],E,H,.042);hands[k].position.set(...H);hands[k].scale.set(.04,.03,.055);
      const Hp=[s*.11,hip[1],hip[2]],F=sit>.5?[s*.12,.16,.4]:[s*.12,.1,z0+.15],K=ik2(Hp,F,.45,.46,[0,.75,-.65]);capsuleBetween(limbs[4+k*2],Hp,K,.07);capsuleBetween(limbs[5+k*2],K,F,.055);shoes[k].position.set(F[0],.05,F[2]);});}
  pose();
  return {root,pose};
}
