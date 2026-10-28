import * as T from 'three';
import {PUBLIC,CART} from './data.js';
import {V,mesh,roundedBox,cylY} from './geo.js';

// Same-scale line-up beside the Cardiohelp cart: a 1.75 m person, an operating-room heart–lung machine (示意 shape and
// size, roller-pump class) and, on the floor, squares with the gas-exchange area of the human lung and the HLS membrane.
export const CMP=Object.freeze({person:[1.05,0,-.85],cpb:[-.95,0,-.95],squares:[0,0,-5.6]});
export const side=a=>Math.sqrt(a);
export function createCompare(){
  const root=new T.Group(),S=o=>new T.MeshStandardMaterial(o),P=o=>new T.MeshPhysicalMaterial(o);
  const M={body:P({color:0xb4bcc2,roughness:.42,clearcoat:.35}),cab:P({color:0xdfe3e6,roughness:.4,clearcoat:.4}),dark:S({color:0x3a3e44,roughness:.5,metalness:.3}),
    steel:S({color:0xb8bec4,roughness:.25,metalness:1}),screen:S({color:0x0e1a2c,roughness:.2,emissive:0x0b2a4a,emissiveIntensity:.6}),tube:P({color:0xd12a33,roughness:.3,clearcoat:.6}),
    clear:P({color:0xeef6fb,roughness:.05,transparent:true,opacity:.3,depthWrite:false}),
    lung:S({color:0xe49ea1,transparent:true,opacity:.35,depthWrite:false,side:T.DoubleSide}),mem:S({color:0xc90f17,transparent:true,opacity:.75,side:T.DoubleSide}),
    edgeL:new T.LineBasicMaterial({color:0xe49ea1}),edgeM:new T.LineBasicMaterial({color:0xff5a5f})};
  // person
  const pr=new T.Group();pr.position.set(...CMP.person);root.add(pr);
  mesh(new T.SphereGeometry(.105,24,18),M.body,pr,{p:[0,1.64,0]});mesh(new T.CapsuleGeometry(.17,.5,8,16),M.body,pr,{p:[0,1.22,0],s:[1,1,.62]});
  for(const s of [-1,1]){mesh(new T.CapsuleGeometry(.065,.72,6,12),M.body,pr,{p:[0,.47,s*.1]});mesh(new T.CapsuleGeometry(.045,.6,6,12),M.body,pr,{p:[0,1.12,s*.25],r:[s*.08,0,0]});}
  // heart–lung machine: cabinet, five roller pumps on the deck, mast with monitor, reservoir + oxygenator holder
  const hlm=new T.Group();hlm.position.set(...CMP.cpb);root.add(hlm);
  mesh(roundedBox(1.05,.72,.62,.03),M.cab,hlm,{p:[0,.47,0]});for(const x of [-.45,.45])for(const z of [-.25,.25])mesh(new T.SphereGeometry(.05,12,8),M.dark,hlm,{p:[x,.05,z]});
  for(let i=0;i<5;i++){const x=-.4+i*.2;mesh(cylY(.085,.07,32),M.steel,hlm,{p:[x,.87,.05]});mesh(cylY(.03,.09,16),M.dark,hlm,{p:[x,.88,.05]});mesh(new T.TorusGeometry(.07,.008,8,24),M.tube,hlm,{p:[x,.9,.05],r:[Math.PI/2,0,0]});}
  mesh(cylY(.025,1.0,16),M.steel,hlm,{p:[.45,1.3,-.22]});mesh(roundedBox(.5,.32,.05,.02),M.dark,hlm,{p:[.2,1.68,-.22]});mesh(new T.PlaneGeometry(.46,.28),M.screen,hlm,{p:[.2,1.68,-.194]});
  mesh(cylY(.012,.8,12),M.steel,hlm,{p:[-.6,1.15,0]});mesh(cylY(.09,.3,24),M.clear,hlm,{p:[-.6,1.25,0],shadow:false});mesh(cylY(.07,.14,24),M.tube,hlm,{p:[-.6,.98,0]});
  // floor squares: 70 m² vs 1.8 m²
  const sq=new T.Group();sq.position.set(...CMP.squares);root.add(sq);const squares={};
  for(const [k,a,mat,edge,dx] of [['lung',PUBLIC.alveolarM2,M.lung,M.edgeL,0],['hls',PUBLIC.membrane,M.mem,M.edgeM,side(PUBLIC.alveolarM2)/2+1.2]]){const s=side(a),m=mesh(new T.PlaneGeometry(s,s),mat,sq,{p:[dx,.004,0],r:[-Math.PI/2,0,0],shadow:false});
    const e=new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(s,s)),edge);e.rotation.x=-Math.PI/2;e.position.set(dx,.006,0);sq.add(e);squares[k]={m,e,s,dx};}
  root.visible=false;
  function update(s){sq.scale.setScalar(Math.max(.001,s.area));for(const k in squares)squares[k].m.material.opacity=k==='lung'?.35*s.area:.75*s.area;
    hlm.position.y=-(1-s.devices)*.02;hlm.visible=pr.visible=s.devices>.02||s.phase===0;hlm.scale.setScalar(Math.max(.001,s.devices||s.rise));pr.scale.setScalar(Math.max(.001,s.rise));}
  const anchor=k=>k==='lung'?V(CMP.squares[0],.05,CMP.squares[2]-squares.lung.s/2):k==='hls'?V(CMP.squares[0]+squares.hls.dx,.05,CMP.squares[2]-squares.hls.s/2):k==='person'?V(CMP.person[0],1.85,CMP.person[2]):k==='cpb'?V(CMP.cpb[0],1.9,CMP.cpb[2]):V(CART.pos[0],1.5,CART.pos[2]);
  return {root,update,anchor,squares};
}
