import * as T from 'three';
import {mesh,roundedBox,cylY,tube,V} from './geo.js';
import {WRIST,DEG} from './data.js';

// EndoWrist instrument in millimetres: pitch axis at the origin, shaft along +y, housing on top, jaws along −y.
// The same builder makes the big instrument of the wrist view and the four small ones on the arms.
// kind: 'needle' | 'cadiere' | 'bipolar' | 'scope'.
const DISC_POS=[[-10,378],[10,378],[-10,404],[10,404]];
export function createInstrument(M,kind='needle',{detail=true,sys='instrument'}={}){
  const W=WRIST,root=new T.Group(),roll=new T.Group(),house=new T.Group();root.add(roll,house);root.userData.system=sys;
  const shaftMat=M.shaft.clone();shaftMat.transparent=true;
  const shaft=mesh(cylY(W.shaftR,W.shaftL-4,detail?28:14),shaftMat,roll,{p:[0,W.shaftL/2+2,0],sys});
  mesh(cylY(W.shaftR+.15,6,24),M.darkMetal,roll,{p:[0,W.shaftL-3,0],sys});
  // housing: shell, release buttons, four input discs on the back (−z) face, capstans inside
  const shell=mesh(roundedBox(46,82,36,5),M.housing.clone(),house,{p:[0,W.shaftL+41,0],sys,keep:true});shell.material.transparent=true;
  mesh(roundedBox(30,10,4,1.5),M.grey,house,{p:[0,W.shaftL+70,18.5],sys});for(const s of [-1,1])mesh(roundedBox(4,22,10,1.5),M.grey,house,{p:[s*23.5,W.shaftL+48,0],sys});
  const discs=[],caps=[],cables=[],beads=[];
  // the small instruments on the arms skip the hidden discs and capstans (they sit against the carriage)
  if(kind!=='scope'&&detail)DISC_POS.forEach(([x,y],k)=>{const d=new T.Group();d.position.set(x,y,-18.6);house.add(d);mesh(cylY(6.5,2,28),M.disc,d,{r:[Math.PI/2,0,0],sys});mesh(new T.BoxGeometry(2,1,3),M.darkMetal,d,{p:[3.5,0,-1.4],sys});mesh(new T.BoxGeometry(2,1,3),M.darkMetal,d,{p:[-3.5,0,-1.4],sys});discs.push(d);
    const c=new T.Group();c.position.set(x,y,0);house.add(c);mesh(cylY(W.rCap,14,24),M.metal,c,{r:[Math.PI/2,0,0],sys});mesh(cylY(W.rCap+1,1,24),M.darkMetal,c,{p:[0,0,7],r:[Math.PI/2,0,0],sys});caps.push(c);});
  if(kind==='scope'){mesh(cylY(3,40,16),M.blackMatte,house,{p:[0,W.shaftL+100,0],sys});}
  // cables: three antagonistic pairs from the capstans down the shaft to the wrist pulleys
  if(kind!=='scope'&&detail){const ang=[0,1,2,3,4,5].map(i=>i*Math.PI/3+.3);
    ['pitch','jaw1','jaw2'].forEach((c,ci)=>[0,1].forEach(side=>{const a=ang[ci*2+side],x=2.5*Math.cos(a),z=2.5*Math.sin(a),cap=DISC_POS[ci+1];
      const g=tube([[cap[0]+(side?W.rCap:-W.rCap)*.9,cap[1]-6,0],[x*1.6,W.shaftL+8,z*1.6],[x,W.shaftL-10,z],[x,10,z],[x*.6,3,z*.6]],.28,40,6);
      const m=mesh(g,M.cable,roll,{sys});cables.push(m);const b=mesh(new T.SphereGeometry(.7,10,8),M.cableHot,roll,{p:[x,30,z],sys});b.userData.base=[x,30,z];b.userData.cable=c;b.userData.sign=side?1:-1;beads.push(b);}));}
  // wrist: clevis on the shaft, pitch link, two jaws on a common yaw axis
  const pitch=new T.Group(),yaw=new T.Group();roll.add(pitch);pitch.add(yaw);yaw.position.set(0,-W.pitchL,0);
  const jaws=[new T.Group(),new T.Group()];
  if(kind==='scope'){mesh(cylY(W.shaftR,4,28),M.darkMetal,roll,{p:[0,0,0],sys});mesh(new T.CircleGeometry(1.5,20),M.lens,roll,{p:[-1.5,-2.05,0],r:[Math.PI/2,0,0],sys});mesh(new T.CircleGeometry(1.5,20),M.lens,roll,{p:[1.5,-2.05,0],r:[Math.PI/2,0,0],sys});
    mesh(new T.CircleGeometry(.9,16),M.blueLed,roll,{p:[0,-2.06,2.4],r:[Math.PI/2,0,0],sys});}
  else{for(const s of [-1,1])mesh(new T.BoxGeometry(1.2,8,6.4),M.jaw,roll,{p:[s*3,2,0],sys});
    mesh(cylY(W.rPitch,5,24),M.metal,pitch,{r:[Math.PI/2,0,0],sys});for(const s of [-1,1])mesh(cylY(W.rIdler,1.2,18),M.darkMetal,pitch,{p:[0,0,s*3],r:[Math.PI/2,0,0],sys});
    mesh(new T.BoxGeometry(5.4,W.pitchL,3.4),M.jaw,pitch,{p:[0,-W.pitchL/2,0],sys});
    for(const s of [-1,1])mesh(new T.BoxGeometry(1,5,6.6),M.jaw,yaw,{p:[s*2.8,0,0],sys});
    jaws.forEach((j,k)=>{yaw.add(j);j.position.x=k?-.85:.85;mesh(cylY(W.rJaw,1.4,18),M.metal,j,{r:[0,0,Math.PI/2],sys});
      const L=kind==='cadiere'?W.jawL*1.15:kind==='needle'?W.jawL*.85:W.jawL,shape=new T.Shape();shape.moveTo(-1.6,0);shape.lineTo(1.6,0);shape.lineTo(kind==='needle'?1.2:.7,-L);shape.lineTo(kind==='needle'?-1.2:-.7,-L);shape.closePath();
      if(kind==='cadiere'){const h=new T.Path();h.moveTo(-.7,-3);h.lineTo(.7,-3);h.lineTo(.4,-L+3);h.lineTo(-.4,-L+3);h.closePath();shape.holes.push(h);}
      const g=new T.ExtrudeGeometry(shape,{depth:1.5,bevelEnabled:false});g.translate(0,0,-.75);g.rotateY(Math.PI/2);if(kind==='bipolar'){const pa=g.attributes.position;for(let i=0;i<pa.count;i++){const y=pa.getY(i);pa.setZ(i,pa.getZ(i)+.05*y*y*.08);}g.computeVertexNormals();}
      mesh(g,M.jaw,j,{sys});});}
  root.traverse(o=>{if(o.isMesh)o.userData.system=sys;});
  let explode=0;
  function update(q={},{explode:e=0,cables:cv=0,travel=null}={}){explode=e;
    roll.rotation.y=(q.roll||0)*DEG;pitch.rotation.z=(q.pitch||0)*DEG;const y=(q.yaw||0)*DEG,g=(q.grip||0)*DEG/2;jaws[0].rotation.x=-(y+g);jaws[1].rotation.x=-(y-g);
    shell.position.z=e*46;shell.material.opacity=1-.75*Math.min(1,e*1.5);discs.forEach((d,k)=>{d.position.z=-18.6-e*16;});
    const dq=q.discs;if(dq){const ks=['roll','pitch','jaw1','jaw2'];discs.forEach((d,k)=>{d.rotation.z=dq[ks[k]]*DEG;caps[k].rotation.z=dq[ks[k]]*DEG;});}
    shaftMat.opacity=1-.78*cv;shaftMat.depthWrite=cv<.05;cables.forEach(c=>c.visible=cv>.01);beads.forEach(b=>{b.visible=cv>.01;if(travel){const t=travel[b.userData.cable][0]*b.userData.sign;b.position.set(b.userData.base[0],b.userData.base[1]+t,b.userData.base[2]);}});}
  update();
  return {root,roll,pitch,yaw,jaws,house,shell,discs,caps,update,kind};
}
