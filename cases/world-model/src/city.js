import * as T from 'three';
import {ROAD,STATIC,EGO} from './data.js';
import {roundBox} from './car.js';
// The intersection the Ojai drives through: roads, markings, kerbs, buildings, trees, signals, a parked box truck,
// and simple models for the other road users (cars, a pedestrian, a cyclist, plus the world-model guests: an elephant and a sofa).

const M=(color,o={})=>new T.MeshStandardMaterial({color,roughness:.85,...o});
const MAT={asphalt:M(0x2a2e33,{roughness:.95}),walk:M(0x8e9396),kerb:M(0xa9adb0),line:M(0xe9ecee,{roughness:.6}),yellow:M(0xd9b44a,{roughness:.6}),
  grass:M(0x56704a),trunk:M(0x5a4636),leaf:M(0x4f7d4a),pole:M(0x3a3f45,{metalness:.5,roughness:.5}),dark:M(0x111316),
  red:new T.MeshStandardMaterial({color:0x3a0c0c,emissive:0xff2a1a,emissiveIntensity:0}),green:new T.MeshStandardMaterial({color:0x0c2a14,emissive:0x2aff6a,emissiveIntensity:0}),amber:new T.MeshStandardMaterial({color:0x3a2a0c,emissive:0xffb020,emissiveIntensity:0}),
  glass:new T.MeshPhysicalMaterial({color:0x1b2530,metalness:.4,roughness:.1,clearcoat:1}),tyre:M(0x15171a),skin:M(0xc99a7a),
  truck:M(0xe6e6e1,{roughness:.6}),cab:M(0x3c5a7a,{roughness:.45,metalness:.2})};
const add=(p,o,x=0,y=0,z=0)=>{o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o;};
const box=(w,h,d,m)=>new T.Mesh(new T.BoxGeometry(w,h,d),m);
function canvasTex(w,h,draw){if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;}
const facade=(base,win)=>canvasTex(256,256,(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);for(let r=0;r<8;r++)for(let c=0;c<6;c++){x.fillStyle=(r*7+c*3)%5===0?'#c7d3dc':win;x.fillRect(12+c*40,10+r*31,28,20);}});

export function createCity(){
  const root=new T.Group(),S=ROAD.size,H=ROAD.half,CH=ROAD.crossHalf;
  const ground=add(root,new T.Mesh(new T.PlaneGeometry(S*2.4,S*2.4),MAT.grass));ground.rotation.x=-Math.PI/2;ground.position.y=-.1;
  // asphalt: main road along x, cross street along z
  const r1=add(root,new T.Mesh(new T.PlaneGeometry(S*2.4,H*2),MAT.asphalt));r1.rotation.x=-Math.PI/2;r1.position.y=0;
  const r2=add(root,new T.Mesh(new T.PlaneGeometry(CH*2,S*2.4),MAT.asphalt));r2.rotation.x=-Math.PI/2;r2.position.y=.001;
  // sidewalks: four corner slabs, raised 15 cm
  const W=ROAD.walk;for(const sx of [-1,1])for(const sz of [-1,1]){const w=S*1.2-CH,d=S*1.2-H,cx=sx*(CH+w/2),cz=sz*(H+d/2);
    add(root,box(w,.15,d,MAT.walk),cx,.075,cz);add(root,box(w,.17,.18,MAT.kerb),cx,.085,sz*(H+.09));add(root,box(.18,.17,d,MAT.kerb),sx*(CH+.09),.085,cz);}
  void W;
  // markings: double yellow centre lines, dashed lane edges for parking, stop lines, crosswalks
  const strip=(len,wid,m,x,z,rot=0)=>{const o=add(root,new T.Mesh(new T.PlaneGeometry(len,wid),m),x,.006,z);o.rotation.x=-Math.PI/2;o.rotation.z=rot;o.castShadow=false;return o;};
  for(const sx of [-1,1]){const len=S*1.2-CH-1,c=sx*(CH+1+len/2);strip(len,.1,MAT.yellow,c,-.08);strip(len,.1,MAT.yellow,c,.08);
    for(let k=0;k<14;k++){const x=sx*(CH+9+k*3.6);for(const sz of [-1,1])strip(1.8,.1,MAT.line,x,sz*ROAD.lane);}}
  for(const sz of [-1,1]){const len=S*1.2-H-1,c=sz*(H+1+len/2);strip(.1,len,MAT.yellow,-.08,c);strip(.1,len,MAT.yellow,.08,c);}
  strip(.4,ROAD.lane,MAT.line,ROAD.stopLine,ROAD.lane/2);strip(.4,ROAD.lane,MAT.line,-ROAD.stopLine,-ROAD.lane/2);
  strip(ROAD.lane,.4,MAT.line,-ROAD.lane/2,-ROAD.stopLine-1.5);strip(ROAD.lane,.4,MAT.line,ROAD.lane/2,ROAD.stopLine+1.5);
  for(const sx of [-1,1])for(let k=0;k<11;k++)strip(2.6,.5,MAT.line,sx*ROAD.cross,-H+.5+k*1.0);
  for(const sz of [-1,1])for(let k=0;k<7;k++)strip(.5,2.6,MAT.line,-CH+.5+k*1.0,sz*(H+1.6));
  // static scene objects from the shared table (the same boxes the lidar rays hit)
  const tex=[facade('#8f8a80','#2f3c46'),facade('#b6a58f','#33424d'),facade('#6f7a84','#26313a'),facade('#c9c1b4','#3b4954')];
  STATIC.forEach(([x,z,w,d,h,kind],i)=>{
    if(kind==='bldg'){const t=tex[i%4];const mats=[0,1,2,3,4,5].map(f=>f===2||f===3?M(0x77736d):new T.MeshStandardMaterial({map:t,roughness:.8}));
      if(t){t.repeat.set(1,1);}const b=add(root,new T.Mesh(new T.BoxGeometry(w,h,d),mats),x,h/2,z);b.material.forEach(m=>{if(m.map){m.map=m.map.clone();m.map.needsUpdate=true;m.map.repeat.set(Math.max(1,Math.round(w/14)),Math.max(1,Math.round(h/10)));}});}
    if(kind==='tree'){add(root,new T.Mesh(new T.CylinderGeometry(.14,.2,2.6,10),MAT.trunk),x,1.3,z);for(const [dy,r] of [[3.4,1.6],[4.4,1.25],[5.2,.8]])add(root,new T.Mesh(new T.IcosahedronGeometry(r,1),MAT.leaf),x,dy,z);}
    if(kind==='signal')root.add(signal(x,z,i));
    if(kind==='truck')root.add(truck(x,z,w,d,h));
  });
  return {root};
}
// Traffic signals: the main road (ego) has green, the cross street has red.
const signals=[];
function signal(x,z,i){const g=new T.Group();g.position.set(x,0,z);add(g,new T.Mesh(new T.CylinderGeometry(.08,.1,5.2,10),MAT.pole),0,2.6,0);
  const arm=add(g,box(3.6,.12,.12,MAT.pole),0,5.0,0);const dirX=x<0?1:-1;arm.position.x=dirX*1.8;
  // head facing the main road (towards -x for the far signal, +x for the near one) and one facing the cross street
  const head=(px,pz,ry,green)=>{const h=new T.Group();add(h,box(.32,.95,.32,MAT.dark),0,0,0);
    [['red',.3],['amber',0],['green',-.3]].forEach(([c,dy])=>{const l=add(h,new T.Mesh(new T.CircleGeometry(.1,16),MAT[c].clone()),0,dy,.165);l.material.emissiveIntensity=(green&&c==='green')||(!green&&c==='red')?2.2:0;});
    h.position.set(px,4.6,pz);h.rotation.y=ry;g.add(h);signals.push(h);};
  head(dirX*3.2,0,x<0?Math.PI/2:-Math.PI/2,true);head(0,x<0?.3:-.3,x<0?0:Math.PI,false);void i;return g;}
function truck(x,z,w,d,h){const g=new T.Group();g.position.set(x,0,z);
  add(g,new T.Mesh(roundBox(w*.74,h*.9,d,.08),MAT.truck),-w*.13,h*.45+.25,0);
  add(g,new T.Mesh(roundBox(w*.22,h*.62,d*.96,.12),MAT.cab),w*.38,h*.31+.25,0);
  add(g,box(.05,h*.25,d*.8,MAT.glass),w*.49,h*.48+.25,0);
  for(const wx of [-w*.33,w*.36])for(const s of [-1,1]){const t=add(g,new T.Mesh(new T.CylinderGeometry(.48,.48,.3,20),MAT.tyre),wx,.48,s*d*.42);t.rotation.x=Math.PI/2;}
  return g;}

// ---- road users ----
export function carModel(a){const g=new T.Group(),[L,W,Hh]=a.size,paint=new T.MeshPhysicalMaterial({color:a.color,metalness:.4,roughness:.35,clearcoat:.8});
  add(g,new T.Mesh(roundBox(L,Hh*.5,W,.18),paint),0,.3+Hh*.25,0);
  add(g,new T.Mesh(roundBox(L*.55,Hh*.42,W*.9,.16),MAT.glass),-L*.05,.3+Hh*.5+Hh*.19,0);
  add(g,new T.Mesh(roundBox(L*.5,.04,W*.86,.02),paint),-L*.05,.3+Hh*.9,0);
  for(const wx of [-L*.32,L*.32])for(const s of [-1,1]){const t=add(g,new T.Mesh(new T.CylinderGeometry(.33,.33,.22,18),MAT.tyre),wx,.33,s*(W/2-.08));t.rotation.x=Math.PI/2;}
  for(const s of [-1,1])add(g,box(.04,.08,.3,new T.MeshStandardMaterial({color:0xfff2d6,emissive:0xfff2d6,emissiveIntensity:.6})),L/2+.01,.62,s*W*.32);
  return g;}
export function pedModel(a){const g=new T.Group(),cloth=M(a.color,{roughness:.7});
  for(const s of [-1,1]){const leg=add(g,new T.Mesh(new T.CapsuleGeometry(.07,.66,4,8),M(0x2d3138)),0,.42,s*.1);leg.userData.leg=s;}
  add(g,new T.Mesh(new T.CapsuleGeometry(.17,.42,6,12),cloth),0,1.12,0);
  add(g,new T.Mesh(new T.SphereGeometry(.12,16,12),MAT.skin),0,1.6,0);
  for(const s of [-1,1])add(g,new T.Mesh(new T.CapsuleGeometry(.05,.5,4,8),cloth),0,1.12,s*.23);
  return g;}
export function bikeModel(a){const g=new T.Group(),frame=M(0x2b2f35,{metalness:.5});
  for(const x of [-.55,.55]){const w=add(g,new T.Mesh(new T.TorusGeometry(.33,.03,8,24),MAT.tyre),x,.35,0);}
  add(g,box(1.0,.04,.04,frame),0,.55,0).rotation.z=.15;add(g,box(.04,.5,.04,frame),-.15,.62,0);
  const rider=pedModel({color:a.color});rider.scale.setScalar(.92);rider.position.set(-.1,.25,0);rider.rotation.z=-.25;g.add(rider);
  return g;}
export function elephantModel(){const g=new T.Group(),skin=M(0x8d8a86,{roughness:.95});
  const torso=add(g,new T.Mesh(new T.SphereGeometry(1,24,16),skin),0,1.9,0);torso.scale.set(1.75,1.0,.85);
  for(const [x,z] of [[-1,.45],[-1,-.45],[1,.45],[1,-.45]])add(g,new T.Mesh(new T.CylinderGeometry(.26,.3,1.2,12),skin),x*.95,.6,z);
  const head=add(g,new T.Mesh(new T.SphereGeometry(.62,20,14),skin),1.95,2.25,0);head.scale.set(.9,1,.85);
  for(const s of [-1,1]){const ear=add(g,new T.Mesh(new T.CircleGeometry(.62,20),skin),1.65,2.3,s*.52);ear.rotation.y=s*1.2;ear.material=skin;ear.material.side=T.DoubleSide;}
  const pts=[[2.4,2.1,0],[2.75,1.5,0],[2.8,.9,0],[2.65,.45,0]].map(p=>new T.Vector3(...p));add(g,new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),16,.13,8,false),skin));
  for(const s of [-1,1])add(g,new T.Mesh(new T.ConeGeometry(.06,.5,8),M(0xeee6d4)),2.45,1.75,s*.25).rotation.z=-2.2;
  return g;}
export function sofaModel(){const g=new T.Group(),fab=M(0x7b5a3c,{roughness:.95});
  add(g,new T.Mesh(roundBox(2,.42,.9,.08),fab),0,.21,0);add(g,new T.Mesh(roundBox(2,.5,.22,.08),fab),0,.62,-.34);
  for(const s of [-1,1])add(g,new T.Mesh(roundBox(.22,.32,.9,.06),fab),s*.95,.56,0);
  return g;}
export function agentModel(a){const m=a.kind==='car'?carModel(a):a.kind==='ped'?pedModel(a):a.kind==='bike'?bikeModel(a):a.kind==='elephant'?elephantModel():sofaModel();m.userData.agent=a.id;return m;}
export {EGO};
