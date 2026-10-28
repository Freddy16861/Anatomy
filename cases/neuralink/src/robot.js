import * as T from 'three';
import {R1,PATIENT,lerp,smooth,clamp} from './data.js';
import {V,roundedBox,mesh,bake,extrude,tube,cylY,canvasTex} from './geo.js';
import {robotMaterials} from './materials.js';
import {createHead} from './head.js';

// Side-view profile extruded across the robot (z): rectangle with a rounded top, like the column in the photo.
function archShape(w,h){const s=new T.Shape(),r=w/2;s.moveTo(-r,0);s.lineTo(r,0);s.lineTo(r,h-r);s.absarc(0,h-r,r,0,Math.PI,false);s.lineTo(-r,0);return s;}
function capsuleShape(l,h){const s=new T.Shape(),r=h/2;s.moveTo(0,-r);s.lineTo(l-r,-r);s.absarc(l-r,0,r,-Math.PI/2,Math.PI/2,false);s.lineTo(0,r);s.lineTo(0,-r);return s;}
function logoTex(){return canvasTex(256,128,(x,w,h)=>{x.clearRect(0,0,w,h);x.strokeStyle='#7d858c';x.lineWidth=5;x.lineJoin='round';x.beginPath();x.moveTo(30,90);x.lineTo(62,30);x.lineTo(62,96);x.lineTo(96,46);x.lineTo(118,46);x.stroke();x.fillStyle='#7d858c';x.font='600 26px Inter,Arial';x.fillText('NEURALINK',128,80);});}

// R1 robot (metres; base long axis along x, the arm reaches toward −x). Stages: carriage x, arm height y, head tilt.
export function createR1(M){
  const root=new T.Group(),[bl,bh,bw]=R1.base,x0=.12,x1=x0+bl;
  const base=new T.Group();root.add(base);
  mesh(roundedBox(bl,bh-.08,bw,.05),M.white,base,{p:[(x0+x1)/2,.08+(bh-.08)/2-.04,0]});
  mesh(roundedBox(bl-.1,.07,bw-.08,.02),M.pad,base,{p:[(x0+x1)/2,.035,0]});
  mesh(roundedBox(.14,.2,bw,.04),M.white,base,{p:[x0+.07,bh-.02,0]});
  mesh(roundedBox(.14,.24,bw,.05),M.white,base,{p:[x1-.07,bh,0]});
  const lt=logoTex(),logo=new T.MeshBasicMaterial({map:lt,transparent:true});
  for(const k of [1,-1])mesh(new T.PlaneGeometry(.22,.11),logo,base,{p:[x1-.2,bh-.14,k*(bw/2+.001)],r:[0,k>0?0:Math.PI,0],shadow:false});
  mesh(new T.BoxGeometry(bl-.3,.02,bw-.14),M.black,base,{p:[(x0+x1)/2,bh-.005,0]});
  bake(base);
  // bellows either side of the carriage (unit length along x, scaled every frame)
  const bellow=()=>{const g=new T.Group();for(let i=0;i<40;i++)mesh(new T.BoxGeometry(.012,.1,.44),M.bellows,g,{p:[(i+.5)/40,.05,0]});bake(g);g.position.y=bh;root.add(g);return g;};
  const bellowA=bellow(),bellowB=bellow();
  const carriage=new T.Group();root.add(carriage);carriage.position.y=bh;
  mesh(roundedBox(.24,.13,.42,.012),M.black,carriage,{p:[0,.065,0]});
  for(const z of [-.12,.12])mesh(cylY(.012,.01,16),M.steel,carriage,{p:[.08,.135,z]});
  // column with a rounded top and a blue accent line (2023 render)
  const [cw,ch,cd]=R1.column,col=new T.Group();carriage.add(col);col.position.y=.13;
  mesh(extrude(archShape(cw,ch),cd,.02),M.white,col,{});
  mesh(new T.BoxGeometry(.008,ch-.2,.012),M.accent,col,{p:[-cw/2-.019,ch/2-.08,cd/2-.02]});
  mesh(new T.BoxGeometry(.008,ch-.2,.012),M.accent,col,{p:[-cw/2-.019,ch/2-.08,-cd/2+.02]});
  // rear housing (counter-mass and drives), rounded end, logo
  const rear=extrude(capsuleShape(.5,.36),.3,.03);rear.rotateY(Math.PI);mesh(rear,M.white,col,{p:[-.02,.3,0],r:[0,0,0]});
  mesh(new T.PlaneGeometry(.18,.09),logo,col,{p:[.33,.32,.166],shadow:false});
  bake(col);
  // vertical slide → arm → head
  const slide=new T.Group();carriage.add(slide);
  mesh(roundedBox(.12,.26,.26,.03),M.white,slide,{p:[-cw/2-.06,0,0]});
  mesh(roundedBox(.26,.11,.14,.04),M.white,slide,{p:[-cw/2-.22,.02,0]});
  const head=new T.Group();head.position.set(-cw/2-R1.reach,0,0);slide.add(head);
  const [hw,hh,hd]=R1.head;
  mesh(roundedBox(hw,hh,hd,.07),M.white,head,{p:[0,0,0]});
  mesh(roundedBox(.2,.17,.02,.03),M.mint,head,{p:[-.01,-.02,hd/2-.003]});
  mesh(roundedBox(.12,.08,.03,.02),M.black,head,{p:[-.01,-.03,hd/2]});
  // underside: optics ring around the inserter nose (cameras + light modules, 2019 paper)
  const nose=new T.Group();nose.position.set(-.02,-hh/2,0);head.add(nose);
  mesh(cylY(.055,.02,48),M.white,nose,{p:[0,-.01,0]});mesh(cylY(.03,.05,32,.022),M.steel,nose,{p:[0,-.045,0]});mesh(cylY(.006,.03,16,.0025),M.steel,nose,{p:[0,-.085,0]});
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;mesh(cylY(.008,.006,20),i%2?M.glass:M.lamp,nose,{p:[Math.cos(a)*.042,-.022,Math.sin(a)*.042]});}
  mesh(new T.SphereGeometry(.009,12,8),M.steel,head,{p:[hw/2-.02,hh/2-.08,hd/2-.01]});
  bake(head);
  // drag chains
  const chainA=mesh(tube([[-.1,.95,.13],[-.05,1.12,.18],[-.12,1.24,.17],[-.2,1.12,.13]],.018,40,10),M.chain,carriage,{});
  mesh(tube([[.05,.12,-.22],[.25,.2,-.27],[.42,.12,-.24]],.016,32,10),M.chain,carriage,{});
  // handle bar at the front
  mesh(tube([[x0+.02,bh-.12,.2],[x0-.12,bh-.08,.2],[x0-.18,bh-.07,.2]],.012,16,8),M.steel,root,{});
  mesh(new T.CapsuleGeometry(.022,.1,4,12),M.white,root,{p:[x0-.24,bh-.07,.2],r:[0,0,Math.PI/2]});
  const st={x:.55,y:1.5,tilt:0};
  // place the head's needle axis over a world point at height clearance
  function set({x,y}){const cx=x+cw/2+R1.reach+.02;carriage.position.x=cx;slide.position.y=y-bh;
    const a=x0+.14,b=x1-.14,ca=cx-.12,cb=cx+.12;bellowA.position.x=a;bellowA.scale.x=Math.max(.01,ca-a);bellowB.position.x=cb;bellowB.scale.x=Math.max(.01,b-cb);}
  set({x:-.12,y:1.5});
  return {root,set,nose:()=>nose.getWorldPosition(new T.Vector3()),head};
}

// Operating table, draped patient and head clamp, with the R1 at the head end.
export function createSurgery(){
  const M=robotMaterials(),root=new T.Group(),r1=createR1(M);root.add(r1.root);
  // semi-reclined surgical chair along +z (the patient faces +z); vertex approaches are often done this way (示意)
  const table=new T.Group();root.add(table);
  const hx=PATIENT.headX,hz=PATIENT.headZ,limb=(a,b,r,sx=1)=>{const d=V(...b).sub(V(...a)),g=new T.CapsuleGeometry(r,d.length(),8,20);g.scale(sx,1,1);const m=mesh(g,M.drape,table,{p:V(...a).add(V(...b)).multiplyScalar(.5).toArray()});m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return m;};
  const sh=[hx,.84,hz-.03],hip=[hx,.56,hz+.3],knee=[hx,.6,hz+.74],foot=[hx,.34,hz+1.16];
  limb(sh,hip,.15,1.35);limb(hip,knee,.12,1.6);limb(knee,foot,.1,1.5);
  const board=(a,b,w,off)=>{const d=V(...b).sub(V(...a)),m=mesh(roundedBox(w,d.length(),.06,.02),M.pad,table,{p:V(...a).add(V(...b)).multiplyScalar(.5).add(V(0,-off,-off*.0)).toArray()});m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());};
  board([hx,.86,hz-.2],[hx,.42,hz+.22],.56,.0);board([hx,.44,hz+.24],[hx,.46,hz+.76],.56,.0);board([hx,.46,hz+.8],[hx,.2,hz+1.2],.5,0);
  mesh(roundedBox(.3,.38,.3,.03),M.table,table,{p:[hx,.2,hz+.45]});mesh(roundedBox(.62,.04,.9,.02),M.table,table,{p:[hx,.02,hz+.45]});
  bake(table);
  // patient head, rotated so the implant site faces straight up toward the needle
  const H=createHead();root.add(H.root);
  const n=V(...H.site.n),q1=new T.Quaternion().setFromUnitVectors(n,V(0,1,0));
  const neck=V(0,-1,0).applyQuaternion(q1);neck.y=0;neck.normalize();const yaw=Math.atan2(neck.z,neck.x)-Math.atan2(0,-1);
  H.root.quaternion.copy(new T.Quaternion().setFromAxisAngle(V(0,1,0),yaw).multiply(q1));
  const siteLocal=V(...H.site.top).applyQuaternion(H.root.quaternion);
  H.root.position.set(PATIENT.headX-siteLocal.x,PATIENT.siteY-siteLocal.y,PATIENT.headZ-siteLocal.z);
  const siteWorld=()=>V(...H.site.top).applyMatrix4(H.root.matrixWorld);
  // Mayfield-style clamp around the head (示意)
  const clamp3=new T.Group();root.add(clamp3);{const s=siteWorld();
    mesh(new T.TorusGeometry(.13,.012,10,48,Math.PI*1.1),M.clamp,clamp3,{p:[s.x-.02,s.y-.1,s.z],r:[0,Math.PI/2,Math.PI*.95]});
    mesh(tube([[s.x-.02,s.y-.2,s.z-.12],[s.x-.02,s.y-.32,s.z-.2],[s.x-.02,.86,s.z-.24]],.012,16,8),M.clamp,clamp3);}
  root.updateMatrixWorld(true);
  const site=siteWorld();r1.root.position.z=site.z;
  function update(s){
    // robot: parked high and back, then over the site; lifts away while the implant is seated and closed
    const work=s.arrive*(1-smooth(.76,.82,s.p)),park={x:.1,y:1.62};
    r1.set({x:lerp(park.x,site.x,work),y:lerp(park.y,site.y+.26,work)});
    H.surgery(s);
  }
  return {root,r1,head:H,update,site:()=>site.clone()};
}
