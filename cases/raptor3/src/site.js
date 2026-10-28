import { tr } from './i18n.js';
import * as T from 'three';
import {BOOSTER,SHIP,SHIP_SKIRT_BOTTOM,TAU,GENERATIONS,PUBLIC,NOZZLES,GEOM as GE} from './data.js';
import {createLegacy,clusterGeometry,sharedMaterials} from './model.js';
const V=(...p)=>new T.Vector3(...p);
const beam=(p,a,b,w,mat)=>{const d=new T.Vector3().subVectors(b,a),m=new T.Mesh(new T.BoxGeometry(w,d.length(),w),mat);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());m.castShadow=m.receiveShadow=true;p.add(m);return m;};

// Vertical test stand in the spirit of McGregor's tripod stands: the engine hangs nozzle-down
// from a thrust plate, the plume goes into a deflector trench. Layout is schematic.
export function createStand(M){
  const root=new T.Group(),deck=-5.2;
  const ground=new T.Mesh(new T.PlaneGeometry(80,80),M.concrete);ground.rotation.x=-Math.PI/2;ground.position.y=deck;ground.receiveShadow=true;root.add(ground);
  ground.material.map.repeat.set(16,16);
  // trench walls and the curved deflector
  for(const s of [-1,1]){const w=new T.Mesh(new T.BoxGeometry(.6,4,14),M.concrete);w.position.set(s*3.2,deck-2,4);root.add(w);}
  const def=new T.Mesh(new T.CylinderGeometry(6,6,6.4,40,1,true,Math.PI,Math.PI/2),new T.MeshStandardMaterial({color:0x6f6c66,metalness:.4,roughness:.6,side:T.DoubleSide}));def.rotation.z=Math.PI/2;def.position.set(0,deck+2,6);def.receiveShadow=true;root.add(def);
  const pit=new T.Mesh(new T.PlaneGeometry(6.4,14),new T.MeshStandardMaterial({color:0x3e3c39,roughness:.9}));pit.rotation.x=-Math.PI/2;pit.position.set(0,deck-4,4);root.add(pit);
  // four legs and the top frame carrying the thrust plate
  const top=3.27,legs=[[-3.2,-3.2],[3.2,-3.2],[3.2,3.2],[-3.2,3.2]];
  for(const [x,z] of legs){beam(root,V(x*1.35,deck,z*1.35),V(x,top+.4,z),.28,M.frame);}
  for(let i=0;i<4;i++){const [x0,z0]=legs[i],[x1,z1]=legs[(i+1)%4];beam(root,V(x0,top+.4,z0),V(x1,top+.4,z1),.3,M.frame);beam(root,V(x0*1.2,deck+3,z0*1.2),V(x1*1.2,deck+3,z1*1.2),.18,M.frame);if(Math.abs(z0-z1)>1)beam(root,V(x0*1.2,deck+3,z0*1.2),V(x1,top+.4,z1),.12,M.frame);}
  beam(root,V(-3.2,top+.45,0),V(3.2,top+.45,0),.36,M.frame);beam(root,V(0,top+.45,-3.2),V(0,top+.45,3.2),.36,M.frame);
  // a run tank and feed lines up top (schematic)
  const tank=new T.Mesh(new T.CylinderGeometry(1,1,3.4,32),new T.MeshStandardMaterial({color:0xc4c8cb,metalness:.9,roughness:.3}));tank.position.set(0,top+2.4,0);root.add(tank);
  root.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;}});
  return {root,deck};
}

// Generation lineup on white pallets (as on SpaceX's 4 Aug 2024 photo) plus the vehicle clusters.
export function createCompare(){
  const M=sharedMaterials(),root=new T.Group(),lineup=new T.Group(),booster=new T.Group(),ship=new T.Group();root.add(lineup,booster,ship);
  const pallet=(x)=>{const g=new T.Group();const top=new T.Mesh(new T.BoxGeometry(1.75,.06,1.75),M.pallet);top.position.y=-.03;g.add(top);for(const z of [-.7,0,.7]){const r=new T.Mesh(new T.BoxGeometry(1.75,.12,.18),M.pallet);r.position.set(0,-.12,z);g.add(r);}g.position.x=x;g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});return g;};
  const xs=[-1.95,0,1.95];
  const r1=createLegacy('r1',M),r2=createLegacy('r2',M);r1.position.x=xs[0];r2.position.x=xs[1];lineup.add(r1,r2);
  for(const x of xs)lineup.add(pallet(x));
  const floor=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShadowMaterial({opacity:.32}));floor.rotation.x=-Math.PI/2;floor.position.y=-.18;floor.receiveShadow=true;lineup.add(floor);
  // Super Heavy aft end: 33 engines, nozzles down; heat shield and skirt are schematic.
  const engMat=new T.MeshStandardMaterial({color:0x26282a,metalness:.55,roughness:.5,side:T.DoubleSide}),engSL=clusterGeometry(false),engVac=clusterGeometry(true);
  const rimMat=new T.MeshStandardMaterial({color:0x8a8f94,metalness:.9,roughness:.35}),rimGeo=new T.TorusGeometry(GE.re+.005,.018,8,48).rotateX(Math.PI/2),rimVac=new T.TorusGeometry(NOZZLES.vac.exitD/2+.006,.022,8,64).rotateX(Math.PI/2).translate(0,-1.5,0);
  const ring=(parent,list,geo,mat=engMat)=>{const im=new T.InstancedMesh(geo,mat,list.length),o=new T.Object3D();list.forEach(([x,z],i)=>{o.position.set(x,0,z);o.updateMatrix();im.setMatrixAt(i,o.matrix);});im.castShadow=true;parent.add(im);return im;};
  const pos=[];for(const r of BOOSTER.rings)for(let i=0;i<r.n;i++){const a=i*TAU/r.n+(r.n===20?TAU/40:0);pos.push([Math.sin(a)*r.r,Math.cos(a)*r.r]);}
  ring(booster,pos,engSL);
  const skirt=new T.Mesh(new T.CylinderGeometry(BOOSTER.D/2,BOOSTER.D/2,10,96,1,true),M.hull);skirt.position.y=BOOSTER.skirtBottom+5;booster.add(skirt);
  const shield=new T.Mesh(new T.CircleGeometry(BOOSTER.D/2,96),M.shield);shield.rotation.x=Math.PI/2;shield.position.y=BOOSTER.skirtBottom;booster.add(shield);
  ring(booster,pos,rimGeo,rimMat);
  for(let i=0;i<4;i++){const a=i*TAU/4+TAU/8,fin=new T.Mesh(new T.BoxGeometry(.25,3,1.6),M.hull);fin.position.set(Math.sin(a)*4.6,10.5,Math.cos(a)*4.6);fin.rotation.y=a;booster.add(fin);}
  booster.position.set(0,0,0);
  // Starship upper stage: 3 sea-level + 3 RVac
  const sl=[],vac=[];for(let i=0;i<3;i++){const a=i*TAU/3;sl.push([Math.sin(a)*SHIP.sl.r,Math.cos(a)*SHIP.sl.r]);const b=a+TAU/6;vac.push([Math.sin(b)*SHIP.vac.r,Math.cos(b)*SHIP.vac.r]);}
  ring(ship,sl,engSL);ring(ship,vac,engVac);
  const sk=new T.Mesh(new T.CylinderGeometry(SHIP.D/2,SHIP.D/2,10,96,1,true),M.hull);sk.position.y=SHIP_SKIRT_BOTTOM+5;ship.add(sk);
  const sh=new T.Mesh(new T.CircleGeometry(SHIP.D/2,96),M.shield);sh.rotation.x=Math.PI/2;sh.position.y=2.05;ship.add(sh);
  ring(ship,sl,rimGeo,rimMat);ring(ship,vac,rimVac,rimMat);
  root.traverse(o=>{if(o.isMesh&&o!==floor){o.castShadow=true;o.receiveShadow=true;}});
  ship.position.set(14,0,0);
  return {root,lineup,booster,ship,xs,counts:{booster:pos.length,shipSL:sl.length,shipVac:vac.length},
    update(pose){const s=pose.show;lineup.visible=s[2]<.5;booster.visible=s[2]>=.5&&s[3]<.5;ship.visible=s[3]>=.5;},
    anchors(pose){const s=pose.show,out=[];
      if(s[2]<.5)GENERATIONS.forEach((g,i)=>out.push({text:`${g.title} · ${g.thrust} tf · ${g.mass.toLocaleString()} kg`,pos:V(xs[i],3.45+(i===1?.15:0),0),kind:i===2?'sel':''}));
      if(s[1]>.5&&s[2]<.5)GENERATIONS.forEach((g,i)=>out.push({text:tr(`推重比 {0}`, Math.round(g.thrust*1000/g.mass)),pos:V(xs[i],1.2,.75),kind:''}));
      if(booster.visible){out.push({text:tr(`中心 3 台 · 可摆动`),pos:V(0,-.2,0),kind:'sel'},{text:tr('内圈 10 台 · 可摆动'),pos:V(BOOSTER.rings[1].r,-.2,0),kind:''},{text:tr('外圈 20 台 · 固定'),pos:V(-BOOSTER.rings[2].r,-.2,0),kind:''});}
      if(ship.visible){out.push({text:tr('海平面型 × 3'),pos:V(14,-.2,0),kind:'sel'},{text:tr('真空型 RVac × 3'),pos:V(14+SHIP.vac.r,-1.7,0),kind:''});}
      return out;}};
}
