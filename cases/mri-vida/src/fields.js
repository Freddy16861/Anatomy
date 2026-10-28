import * as T from 'three';
import {ISO_Y,GEO,GRAD,gradBz,contour,unshielded,fieldLines,CYL,PROJECTILE,lerp,clamp,hash} from './data.js';
import {V,mesh} from './geo.js';

// Explanatory overlays that live in the same scene: field arrows (gradients computed with Biot–Savart from the wire
// paths the scanner draws), the rotating B1, sound rings, the excited slice, fringe-field shells, field lines,
// the steel cylinder and the quench vent.
const Y=ISO_Y,S=o=>new T.MeshStandardMaterial(o),B=o=>new T.MeshBasicMaterial(o);
function arrowGeo(){const s=new T.CylinderGeometry(.009,.009,.8,8);s.translate(0,.4,0);const h=new T.ConeGeometry(.026,.2,12);h.translate(0,.91,0);const g=new T.BufferGeometry();
  const a=s.toNonIndexed(),b=h.toNonIndexed(),pos=new Float32Array([...a.attributes.position.array,...b.attributes.position.array]),nor=new Float32Array([...a.attributes.normal.array,...b.attributes.normal.array]);
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));return g;}
export const ARROW_GRID=(()=>{const pts={};for(const ax of ['x','y','z']){const L=[];for(let i=0;i<5;i++)for(let k=0;k<7;k++){const a=lerp(-.22,.22,i/4),z=lerp(-.33,.33,k/6),p=ax==='y'?[0,a,z]:[a,0,z];L.push(p);}pts[ax]=L;}return pts;})();

export function createFields(){
  const root=new T.Group(),geo=arrowGeo();
  // --- B0 + gradient arrows (one InstancedMesh per plane) ---
  const amat=S({color:0xffffff,roughness:.4,emissive:0x333333}),arrows=new T.InstancedMesh(geo,amat,35);arrows.instanceColor=new T.InstancedBufferAttribute(new Float32Array(105),3);root.add(arrows);
  const cache={};const bz=(ax)=>cache[ax]||(cache[ax]=ARROW_GRID[ax].map(p=>gradBz(ax,p)));
  const m=new T.Matrix4(),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),V(0,0,1)),c=new T.Color();
  function setArrows(plane,axis,G){const pts=ARROW_GRID[plane],vals=axis?bz(axis):pts.map(()=>0);
    pts.forEach((p,i)=>{const d=clamp(vals[i]*G/(GRAD.Gmax*.33),-1,1),len=.17*(1+.7*d);m.compose(V(p[0],Y+p[1],p[2]-len/2),q,V(1,len,1));arrows.setMatrixAt(i,m);
      if(d>=0)c.setRGB(1,.86-.42*d,.72-.62*d);else c.setRGB(.72+.28*d,.86+.04*d,1);arrows.instanceColor.setXYZ(i,c.r,c.g,c.b);});
    arrows.instanceMatrix.needsUpdate=true;arrows.instanceColor.needsUpdate=true;}
  // --- rotating B1 in the transverse plane ---
  const b1=new T.Group(),b1m=mesh(geo,S({color:0xff7d3a,emissive:0xff5a1a,emissiveIntensity:.8}),b1,{s:[2.2,.3,2.2],shadow:false});b1m.rotation.z=-Math.PI/2;b1.position.set(0,Y,0);root.add(b1);
  const b1ring=mesh(new T.TorusGeometry(.3,.003,6,96),B({color:0xff9a5a,transparent:true,opacity:.5}),b1,{shadow:false});
  // --- sound rings at the bore entrance ---
  const rings=[];for(let i=0;i<4;i++){const r=mesh(new T.TorusGeometry(1,.004,6,96),B({color:0x9fd4ff,transparent:true,opacity:0,depthWrite:false}),root,{p:[0,Y,GEO.cover.len/2+.05],shadow:false});rings.push(r);}
  // --- excited slice (axial slab through the head) ---
  const slab=mesh(new T.BoxGeometry(.5,.5,.006),B({color:0x6fe3ff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}),root,{p:[0,Y,0],shadow:false});
  const slabEdge=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(.5,.5,.006)),new T.LineBasicMaterial({color:0x9ff0ff,transparent:true,opacity:0}));slab.add(slabEdge);
  // --- fringe-field shells: 40 mT, 5 mT, 0.5 mT (planning-guide distances) and the unshielded 0.5 mT ---
  const shells=[[40,0xff6a4a],[5,0xffb347],[.5,0xffe066]].map(([lv,col])=>{const k=contour(lv),g=new T.Group();g.position.set(0,Y,0);root.add(g);
    const sm=mesh(new T.SphereGeometry(1,64,32),B({color:col,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}),g,{s:[k.radial,k.radial,k.axial],shadow:false});
    const wire=new T.LineSegments(new T.WireframeGeometry(new T.SphereGeometry(1,24,12)),new T.LineBasicMaterial({color:col,transparent:true,opacity:0}));wire.scale.set(k.radial,k.radial,k.axial);g.add(wire);
    const floorRing=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:129},(_,i)=>{const a=i/128*Math.PI*2,f=Math.sqrt(Math.max(0,1-(Y/k.radial)**2));return V(Math.cos(a)*k.radial*f,-Y+.01,Math.sin(a)*k.axial*f);})),new T.LineBasicMaterial({color:col,transparent:true,opacity:0}));g.add(floorRing);
    return {lv,g,sm,wire,floorRing,k};});
  const un=unshielded(5e-4),unG=new T.Group();unG.position.set(0,Y,0);root.add(unG);
  const unWire=new T.LineSegments(new T.WireframeGeometry(new T.SphereGeometry(1,32,16)),new T.LineBasicMaterial({color:0xff5577,transparent:true,opacity:0}));unWire.scale.set(un.radial,un.radial,un.axial);unG.add(unWire);
  // --- field lines in the vertical plane through the axis (traced once from the solved coils) ---
  const fl=new T.Group();root.add(fl);const flMat=new T.LineBasicMaterial({color:0x8fd0ff,transparent:true,opacity:0});
  for(const L of fieldLines([.12,.25,.38,.5,.66],{step:.025,max:700}))for(const sy of [1,-1]){const pts=L.pts.map(([r,z])=>V(0,Y+sy*r,z));fl.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),flMat));}
  // --- steel cylinder (5 kg, 示意) and the person carrying it ---
  const cyl=new T.Group();root.add(cyl);const steel=S({color:0x6b7d70,metalness:.7,roughness:.35}),capM=S({color:0xe8e8e8,metalness:.6,roughness:.3});
  mesh(new T.CylinderGeometry(CYL.r,CYL.r,CYL.len,28),steel,cyl);mesh(new T.SphereGeometry(CYL.r,28,12,0,Math.PI*2,0,Math.PI/2),steel,cyl,{p:[0,CYL.len/2,0]});mesh(new T.CylinderGeometry(.025,.03,.08,16),capM,cyl,{p:[0,CYL.len/2+.1,0]});
  const person=new T.Group();root.add(person);const pm=S({color:0x7c8c99,roughness:.7});
  mesh(new T.CapsuleGeometry(.16,.62,6,16),pm,person,{p:[0,1.1,0]});mesh(new T.SphereGeometry(.11,20,14),pm,person,{p:[0,1.62,0]});for(const s of [-1,1]){mesh(new T.CapsuleGeometry(.07,.72,4,10),pm,person,{p:[s*.09,.42,0]});mesh(new T.CapsuleGeometry(.05,.5,4,10),pm,person,{p:[s*.21,1.12,-.08],r:[.5,0,0]});}
  // --- helium vent plume above the quench pipe ---
  const plume=new T.InstancedMesh(new T.SphereGeometry(1,10,8),B({color:0xdff3ff,transparent:true,opacity:.35,depthWrite:false}),60);plume.frustumCulled=false;root.add(plume);
  const quenchTop=V(-.25,Y+GEO.vacuum.ro+1.55,GEO.turret.z-.05);

  function update(mode,s,time){
    const coils=mode==='coils',scan=mode==='scan',ks=mode==='kspace',safe=mode==='safety';
    // arrows
    arrows.visible=coils;if(coils){const plane=s.axis==='y'?'y':'x';setArrows(plane,s.phase===5?(['x','y','z'][Math.floor(s.t*1.6)%3]):s.axis,s.phase===5?Math.abs(Math.sin(s.t*5)):s.G);}
    // B1
    const b1on=(coils&&s.rf>0)||(scan&&s.rf>.05);b1.visible=b1on;if(b1on){const amp=coils?1:Math.max(.35,s.rf);b1.rotation.z=time*3.2;b1m.scale.set(1.4,.3*amp,1.4);b1ring.material.opacity=.5*amp;}
    // sound rings
    const loud=scan?s.grad*(.4+.6*Math.abs(s.seq.gx||0)):coils&&s.phase===5?.8:0;rings.forEach((r,i)=>{const u=(time*1.4+i/4)%1;r.visible=loud>0;r.scale.setScalar(.35+u*.9);r.material.opacity=loud*(1-u)*.5;});
    // slice
    const sv=ks?s.slice:scan&&s.p>.36&&s.p<.88?.6:0;slab.visible=sv>0;slab.material.opacity=.16*sv;slabEdge.material.opacity=.8*sv;
    // fringe
    for(const sh of shells){const v=safe?s.shells*(1-.75*s.cryo)*(sh.lv===.5?1:.8):0;sh.g.visible=v>0;sh.sm.material.opacity=(sh.lv===.5?.06:.035)*v;sh.wire.material.opacity=(sh.lv===.5?.32:.18)*v;sh.floorRing.material.opacity=.9*v;}
    unG.visible=safe&&s.noShield>0;unWire.material.opacity=.35*(s.noShield||0);
    fl.visible=(safe&&s.phase<=2)||(mode==='magnet'&&s.labels>0);flMat.opacity=safe?.55*s.shells*(1-(s.noShield||0)*.5):.35*(s.labels||0);
    // cylinder and person
    const sc=safe&&s.show>0;cyl.visible=person.visible=sc;
    if(sc){const fly=s.flying||s.p>=.62,k=fly?clamp((PROJECTILE.release-s.cylZ)/(PROJECTILE.release-CYL.stop)):0;
      cyl.position.set(0,lerp(1.0,Y,clamp(k*3)),s.cylZ);cyl.rotation.x=lerp(0,Math.PI/2,clamp(k*2.5));
      person.position.set(-.05,0,(fly?PROJECTILE.release:s.cylZ)+.35);person.rotation.y=Math.PI;}
    // helium vent
    const v=safe?s.vent:0;plume.visible=v>0;if(v>0){for(let i=0;i<60;i++){const u=(time*.6+hash(i))%1,r=.06+u*.5*v;m.compose(V(quenchTop.x+(hash(i+3)-.5)*u*.8,quenchTop.y+u*1.4*v,quenchTop.z+(hash(i+7)-.5)*u*.8),new T.Quaternion(),V(r,r,r));plume.setMatrixAt(i,m);}plume.instanceMatrix.needsUpdate=true;plume.material.opacity=.3*v;}
  }
  return {root,update,arrowValues:(ax)=>bz(ax)};
}
