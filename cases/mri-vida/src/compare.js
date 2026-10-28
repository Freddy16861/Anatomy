import * as T from 'three';
import {DEVICES,CMP,larmor} from './data.js';
import {V,mesh,roundedBox} from './geo.js';

// Four MAGNETOM systems side by side at one scale (outer sizes: length and bore from Siemens; width/height of the
// others 示意), a frequency bar beside each (height ∝ Larmor frequency) and a 1.75 m person.
const P=o=>new T.MeshPhysicalMaterial(o),S=o=>new T.MeshStandardMaterial(o);
export function createCompare(){
  const root=new T.Group();root.position.z=CMP.z;const anchors={},bars=[];
  const white=P({color:0xf1f1ef,roughness:.35,clearcoat:.5}),grey=P({color:0xd7dadc,roughness:.4,clearcoat:.3}),inner=P({color:0xf8f8f6,roughness:.3,side:T.DoubleSide}),barM=S({color:0xff8a3d,emissive:0xff5a1a,emissiveIntensity:.35,roughness:.4}),skirt=P({color:0xb9bdc0,roughness:.5});
  DEVICES.forEach((d,i)=>{const g=new T.Group();g.position.x=CMP.x[i];root.add(g);const w=d.w,h=d.h,len=d.len/100,r=d.bore/200,cy=Math.max(r+.25,h*.49);
    const s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h-.35);s.quadraticCurveTo(w/2,h,w/2-.35,h);s.lineTo(-w/2+.35,h);s.quadraticCurveTo(-w/2,h,-w/2,h-.35);s.closePath();
    const hole=new T.Path();hole.absarc(0,cy,r,0,Math.PI*2,true);s.holes.push(hole);const geo=new T.ExtrudeGeometry(s,{depth:len-.06,bevelEnabled:true,bevelThickness:.03,bevelSize:.03,bevelSegments:3,curveSegments:48});geo.translate(0,0,-len/2+.03);
    mesh(geo,d.id==='vida'?white:grey,g);const bore=new T.CylinderGeometry(r,r,len,48,1,true);bore.rotateX(Math.PI/2);mesh(bore,inner,g,{p:[0,cy,0]});
    const ring=new T.RingGeometry(r,Math.min(w,h)*.47,64);mesh(ring,d.id==='vida'?white:grey,g,{p:[0,cy,len/2+.005]});
    mesh(roundedBox(w-.04,.1,len-.02,.03),skirt,g,{p:[0,.05,0]});mesh(new T.TorusGeometry(r+.02,.025,10,64),d.id==='vida'?white:grey,g,{p:[0,cy,len/2+.01]});
    if(d.id==='vida'){mesh(new T.PlaneGeometry(.4,.1),S({color:0xec6602,roughness:.4}),g,{p:[-.6,cy-.3,len/2+.01]});}
    const f=larmor(d.B===3?2.894:d.B),bh=f/300*3.2,bar=mesh(new T.BoxGeometry(.18,1,.18),barM,g,{p:[w/2+.3,0,len/2]});bar.userData={h:bh};bars.push(bar);
    anchors[d.id]=V(CMP.x[i],h+.25,CMP.z);anchors[d.id+'-bar']=V(CMP.x[i]+w/2+.3,bh+.15,CMP.z+len/2);});
  // person 1.75 m beside the Vida
  const pm=S({color:0x7c8c99,roughness:.7}),person=new T.Group();person.position.set(CMP.x[2]-1.6,0,CMP.z+1.3);root.add(person);
  mesh(new T.CapsuleGeometry(.17,.6,6,16),pm,person,{p:[0,1.12,0]});mesh(new T.SphereGeometry(.115,20,14),pm,person,{p:[0,1.64,0]});for(const s of [-1,1]){mesh(new T.CapsuleGeometry(.075,.74,4,10),pm,person,{p:[s*.095,.44,0]});mesh(new T.CapsuleGeometry(.055,.56,4,10),pm,person,{p:[s*.23,1.14,0]});}
  anchors.person=V(CMP.x[2]-1.6,1.95,CMP.z+1.3);
  function update(s){for(const b of bars){const h=Math.max(.001,b.userData.h*s.bars);b.scale.y=h;b.position.y=h/2;b.visible=s.bars>.01;}person.visible=s.person>.01;person.scale.setScalar(Math.max(.01,s.person));}
  return {root,update,anchor:k=>anchors[k].clone()};
}
