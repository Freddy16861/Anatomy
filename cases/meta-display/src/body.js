import * as T from 'three';
import {HAND,BAND,MUSCLES,BONES,handPose,sub,norm,len,DEG} from './data.js';
import {V,mesh,loft,starSurface,sdEllipsoid,sdCapsule,smin,smax} from './geo.js';
import {bodyMaterials,muscleMaterial} from './materials.js';
import {createBand} from './band.js';

const UNIT_CYL=new T.CylinderGeometry(1,1,1,20,1,true),UNIT_SPH=new T.SphereGeometry(1,20,14);
function seg(m,a,b,r){const A=V(...a),B=V(...b),d=B.clone().sub(A),L=d.length();m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());m.scale.set(r,Math.max(1e-3,L),r);}
// Band-local (x across, y back-of-wrist) → hand frame (x palm, y thumb side): (X, Y) → (−Y, X).
export const toHand=(p)=>[-p[1],p[0],p[2]??0];
export const musclePos=m=>{const a=BAND.a*m.rho,b=BAND.b*m.rho,t=m.th*DEG;return toHand([a*Math.sin(t),b*Math.cos(t)]);};

// Right forearm + hand + Neural Band, in hand-frame millimetres (scaled to metres by the caller's parent).
export function createArm(){
  const M=bodyMaterials(),root=new T.Group(),rig=new T.Group();root.add(rig);root.scale.setScalar(.001);
  const skin=M.skin;
  // forearm: elliptical sections from the wrist (56 × 40 mm, the band's skin ellipse) to near the elbow
  const fa=[];for(let i=0;i<=20;i++){const u=i/20;fa.push([0,0,6-u*236]);}
  const forearm=mesh(loft(fa,(k,u)=>({w:2*lerp(BAND.a,36,u**1.4),h:2*lerp(BAND.b,27,u**1.2),p:2.3}),{up:()=>[1,0,0],ring:40}),skin,rig,{});
  // palm: wrist to knuckles, widening; thenar pad lives on the thumb metacarpal
  const pa=[];for(let i=0;i<=12;i++)pa.push([1.5,2+i/12*2,-2+i/12*66]);
  mesh(loft(pa,(k,u)=>({w:lerp(54,74,Math.min(1,u*1.3)),h:lerp(38,22,Math.min(1,u*1.6)),p:2.6,dy:0}),{up:()=>[1,0,0],ring:40}),skin,rig,{});
  const segs={},joints={};
  for(const f of [...Object.keys(HAND.fingers),'thumb']){segs[f]=[0,1,2].map(()=>mesh(UNIT_CYL,skin,rig,{}));joints[f]=[0,1,2,3].map(()=>mesh(UNIT_SPH,skin,rig,{}));}
  const nails=Object.fromEntries([...Object.keys(HAND.fingers),'thumb'].map(f=>{const g=new T.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI/2);return [f,mesh(g,M.nail,rig,{})];}));
  const band=createBand();band.root.scale.setScalar(1);band.root.position.set(0,0,HAND.band.z);band.root.rotation.z=Math.PI/2;rig.add(band.root);

  // wrist cross-section (EMG view): bones, 13 muscle bundles, fat ring and the cut face at the band's centre plane
  const section=new T.Group();section.visible=false;rig.add(section);const zc=HAND.band.z,muscles={};
  for(const m of MUSCLES){const mat=muscleMaterial(),g=new T.CylinderGeometry(m.r,m.r*1.1,46,24);g.rotateX(Math.PI/2);const p=musclePos(m);
    muscles[m.id]=mesh(g,mat,section,{p:[p[0],p[1],zc-23]});}
  for(const b of BONES){const p=musclePos(b),g=new T.CylinderGeometry(1,1,46,28);g.rotateX(Math.PI/2);g.scale(b.r[1],b.r[0],1);mesh(g,M.bone,section,{p:[p[0],p[1],zc-23.1]});const mg=new T.CircleGeometry(1,24);mg.scale(b.r[1]*.55,b.r[0]*.55,1);mesh(mg,M.marrow,section,{p:[p[0],p[1],zc+.05]});}
  {const s=new T.Shape(),h=new T.Path();for(let i=0;i<=64;i++){const t=i/64*Math.PI*2,x=BAND.b*Math.cos(t),y=BAND.a*Math.sin(t);i?s.lineTo(x,y):s.moveTo(x,y);const x2=x*.86,y2=y*.88;i?h.lineTo(x2,y2):h.moveTo(x2,y2);}
    const disk=new T.ShapeGeometry(s,1);mesh(disk,M.cut,section,{p:[0,0,zc-.4]});s.holes.push(h);mesh(new T.ShapeGeometry(s,1),M.fat,section,{p:[0,0,zc-.2]});}
  const cutPlane=new T.Plane();let cut=false;
  function setSection(on){cut=on;section.visible=on;const ghost=on;for(const o of rig.children)if(o.isMesh&&o!==forearm&&o.material===skin)o.visible=!ghost;Object.values(nails).forEach(n=>n.visible=!ghost);
    skin.clippingPlanes=on?[cutPlane]:[];skin.needsUpdate=true;placePlane();}
  function placePlane(){if(!cut)return;rig.updateMatrixWorld(true);const p=rig.localToWorld(V(0,0,HAND.band.z)),q=rig.localToWorld(V(0,0,HAND.band.z-1));cutPlane.setFromNormalAndCoplanarPoint(q.sub(p).normalize(),p);}

  function pose(t){const P=handPose(t);rig.rotation.z=-P.roll*DEG;
    for(const f of Object.keys(HAND.fingers)){const pts=P.fingers[f],r=HAND.fingers[f].r;for(let k=0;k<3;k++)seg(segs[f][k],pts[k],pts[k+1],r[k]);
      for(let k=0;k<4;k++){joints[f][k].position.set(...pts[k]);joints[f][k].scale.setScalar(r[Math.min(2,k)]*(k===3?1:1.02));}
      placeNail(nails[f],pts[2],pts[3],r[2],[-1,0,0]);}
    const th=P.thumb,r=HAND.thumb.r;for(let k=0;k<3;k++)seg(segs.thumb[k],th[k],th[k+1],r[k]*(k===0?1.12:1));for(let k=0;k<4;k++){joints.thumb[k].position.set(...th[k]);joints.thumb[k].scale.setScalar(k===0?13:r[Math.min(2,k)]);}
    placeNail(nails.thumb,th[2],th[3],r[2],HAND.thumb.pole);placePlane();return P;}
  function placeNail(n,a,b,r,dorsal){const d=norm(sub(b,a)),ds=norm(sub(dorsal,d.map(v=>v*(dorsal[0]*d[0]+dorsal[1]*d[1]+dorsal[2]*d[2]))));
    n.position.set(b[0]-d[0]*r*.75+ds[0]*r*.55,b[1]-d[1]*r*.75+ds[1]*r*.55,b[2]-d[2]*r*.75+ds[2]*r*.55);
    const m=new T.Matrix4().makeBasis(V(...norm([ds[1]*d[2]-ds[2]*d[1],ds[2]*d[0]-ds[0]*d[2],ds[0]*d[1]-ds[1]*d[0]])),V(...ds),V(...d));n.quaternion.setFromRotationMatrix(m);n.scale.set(r*.62,r*.3,r*.85);}
  function activate(act){for(const m of MUSCLES){const a=act[m.id]||0;muscles[m.id].material.emissiveIntensity=a*1.5;muscles[m.id].material.color.setHSL(.01,.5,.32+a*.12);}}
  pose(0);
  return {root,rig,band,pose,activate,setSection,placePlane,muscles,section,M};
}
const lerp=(a,b,t)=>a+(b-a)*t;

// Mannequin head and shoulders in glasses-frame millimetres (eyes behind the lenses, ears under the temple bends). 示意.
export function createBust(){
  const M=bodyMaterials(),root=new T.Group();root.scale.setScalar(.001);
  const sdf=(x,y,z)=>{let d=sdEllipsoid(x,y,z,[0,36,-100],[73,92,100]);
    d=smin(d,sdEllipsoid(x,y,z,[0,-22,-60],[60,72,56]),26);d=smin(d,sdEllipsoid(x,y,z,[0,-64,-70],[46,32,46]),22);
    d=smin(d,sdCapsule(x,y,z,[0,-1,-15],[0,-32,4],8),9);d=smin(d,sdEllipsoid(x,y,z,[0,-34,2],[12,9,10]),6);
    d=smin(d,sdCapsule(x,y,z,[-36,13,-18],[36,13,-18],8.5),10);
    for(const s of [1,-1]){d=smax(d,-sdEllipsoid(x,y,z,[s*31.5,-2,-21],[15,11,9]),7);d=smin(d,sdEllipsoid(x,y,z,[s*40,-30,-38],[20,18,18]),14);d=smin(d,sdEllipsoid(x,y,z,[s*75,-8,-106],[8,28,17]),6);}
    d=smin(d,sdCapsule(x,y,z,[0,-80,-100],[0,-200,-104],48),28);return d;};
  const param=(u,v)=>{const ph=v*Math.PI,th=u*Math.PI*2;return [Math.sin(ph)*Math.sin(th),Math.cos(ph),Math.sin(ph)*Math.cos(th)];};
  mesh(starSurface(sdf,[0,-20,-85],param,180,140,300),M.mannequin,root,{});
  for(const s of [1,-1]){mesh(new T.SphereGeometry(12,32,20),M.mannequin,root,{p:[s*31.5,-1,-29]});}
  const sh=[];for(let i=0;i<=16;i++){const u=i/16;sh.push([0,-170-u*360,-104]);}
  mesh(loft(sh,(k,u)=>({w:u<.1?lerp(96,330,u/.1):lerp(330,290,(u-.1)/.9),h:u<.1?lerp(92,190,u/.1):190,p:u<.1?2:3}),{up:()=>[0,0,1],ring:48}),M.shirt,root,{});
  const S=[-150,-215,-100],sleeve=mesh(new T.CylinderGeometry(46,40,1,28),M.shirt,root,{});
  return {root,M,shoulder:S,sleeve};
}
