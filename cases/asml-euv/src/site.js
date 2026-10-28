import { tr } from './i18n.js';
import * as T from 'three';
import {GENERATIONS,CONTAINER,LASER,PUBLIC,TAU} from './data.js';
import {canvasTex,rng} from './model.js';
const V=(...p)=>new T.Vector3(...p);
const box=(p,w,h,d,mat,pos)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(...pos);m.castShadow=m.receiveShadow=true;p.add(m);return m;};

// Clean-room floor (perforated raised-floor tiles) over a concrete slab, and the sub-fab below with
// structural columns and facility boxes. Layout is schematic; it shows why the laser lives downstairs.
export function createFab(){
  const root=new T.Group(),sub=new T.Group();root.add(sub);
  const tiles=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#c9ccca';x.fillRect(0,0,w,h);x.strokeStyle='#a7aba9';x.lineWidth=3;x.strokeRect(0,0,w,h);x.fillStyle='#b3b7b5';for(let i=0;i<14;i++)for(let j=0;j<14;j++){x.beginPath();x.arc(14+i*16.8,14+j*16.8,3.2,0,TAU);x.fill();}},true);tiles.repeat.set(60,30);
  const floorMat=new T.MeshStandardMaterial({map:tiles,roughness:.75,metalness:.1,transparent:true,opacity:1});
  const floor=new T.Mesh(new T.PlaneGeometry(60,30),floorMat);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;root.add(floor);
  const slabMat=new T.MeshStandardMaterial({color:0x8a8a86,roughness:.9,transparent:true,opacity:1});
  const slab=box(root,60,.58,30,slabMat,[0,-.3,0]);slab.castShadow=false;
  const concrete=new T.MeshStandardMaterial({color:0x77746e,roughness:.92});
  const g=new T.Mesh(new T.PlaneGeometry(36,24),concrete);g.rotation.x=-Math.PI/2;g.position.y=LASER.subfab;g.receiveShadow=true;sub.add(g);
  for(const x of [-12,-6,0,6,12])box(sub,.6,4.4,.6,concrete,[x,LASER.subfab+2.2,-6]);
  const unit=new T.MeshStandardMaterial({color:0xd9dcd8,roughness:.5,metalness:.2}),pipe=new T.MeshStandardMaterial({color:0x5b7fa6,roughness:.4,metalness:.6});
  for(const [x,z,w,h,d] of [[-6,-3.4,2,1.6,1.2],[-3.5,-3.6,1.4,1.9,1],[10.5,-2.6,1.8,1.7,1.2],[-8.5,-1.5,1.5,1.4,1.5],[1.5,-3.6,2.4,1.2,.9]])box(sub,w,h,d,unit,[x,LASER.subfab+h/2,z]);
  for(let i=0;i<4;i++){const m=new T.Mesh(new T.CylinderGeometry(.06,.06,18,12),pipe);m.rotation.z=Math.PI/2;m.position.set(0,-1.1-i*.2,-2.4-i*.16);sub.add(m);}
  return {root,sub,floor,slab,update(subfab){
    const k=subfab;floorMat.opacity=1-.82*k;slabMat.opacity=1-.85*k;floorMat.depthWrite=slabMat.depthWrite=k<.05;sub.visible=k>.02;}};
}

// Generation lineup at one scale, plus the 40 containers and three 747 freighters for one NXE.
export function createCompare(){
  const root=new T.Group(),lineup=new T.Group(),ship=new T.Group();root.add(lineup,ship);
  const white=new T.MeshStandardMaterial({color:0xf1f2f0,roughness:.42,metalness:.05}),grey=new T.MeshStandardMaterial({color:0xb9bec2,roughness:.5,metalness:.3}),blue=new T.MeshStandardMaterial({color:0x1d2c8c,roughness:.45});
  const xs={duv:-10.6,nxe:0,exe:12.8};
  // simplified cabinets for the DUV and High-NA machines (proportions schematic)
  for(const gk of ['duv','exe']){const G=GENERATIONS.find(g=>g.key===gk),[L,Hh,D]=G.size,g=new T.Group();g.position.x=xs[gk];lineup.add(g);
    box(g,L,Hh,D,white,[0,Hh/2,0]);box(g,L*.18,Hh*.45,D*.3,grey,[-L/2+L*.09,Hh*.75,D/2-D*.15+.01]);
    for(let x=-L/2+L*.2;x<L/2-.2;x+=.56)box(g,.01,Hh*.96,.02,grey,[x,Hh/2,D/2+.005]);box(g,L,.02,.02,grey,[0,Hh*.54,D/2+.006]);
    box(g,.38,.5,.04,blue,[-L/2+L*.38,1.41,D/2+.02]);
    if(gk==='exe'){box(g,L*.3,1.1,D*.9,white,[L*.32,Hh+.55,-D*.03]);box(g,3.2,Hh-.5,D,white,[L/2+1.6,(Hh-.5)/2,0]);}
    const logo=new T.Mesh(new T.PlaneGeometry(.6,.15),new T.MeshStandardMaterial({map:canvasTex(512,128,(x,w,h)=>{x.fillStyle='#f1f2f0';x.fillRect(0,0,w,h);x.fillStyle='#10218b';x.font='800 92px "Segoe UI",Arial';x.textAlign='center';x.textBaseline='middle';x.fillText('ASML',w/2,h/2+4);}),roughness:.5}));logo.position.set(-L/2+L*.38,Hh-.35,D/2+.006);g.add(logo);}
  // 40 containers (40-ft, 12.19 × 2.44 × 2.59 m) on a 10 × 4 grid behind the machines
  const cols=[0x2f5d8a,0x8a3b2f,0x3d6b4a,0xb7802b,0x6b6f74],r=rng(17),cgeo=new T.BoxGeometry(CONTAINER.l,CONTAINER.h,CONTAINER.w),inst=new T.InstancedMesh(cgeo,new T.MeshStandardMaterial({roughness:.6,metalness:.4}),PUBLIC.containersNXE),mx=new T.Matrix4(),col=new T.Color();
  for(let i=0;i<PUBLIC.containersNXE;i++){const cx=i%10,cz=Math.floor(i/10);mx.makeTranslation(-62+cx*(CONTAINER.l+1.2),CONTAINER.h/2,-14-cz*(CONTAINER.w+1.4));inst.setMatrixAt(i,mx);inst.setColorAt(i,col.setHex(cols[Math.floor(r()*cols.length)]));}
  inst.castShadow=inst.receiveShadow=true;ship.add(inst);
  // Boeing 747 freighters, low detail (70.7 m long, 64.4 m span)
  const skin=new T.MeshStandardMaterial({color:0xe9ecef,roughness:.45,metalness:.3});
  for(let k=0;k<PUBLIC.planesNXE;k++){const p=new T.Group();p.position.set(-75+k*75,3.3,-70);ship.add(p);
    const body=new T.Mesh(new T.CylinderGeometry(3.25,3.25,60,24),skin);body.rotation.x=Math.PI/2;p.add(body);
    const nose=new T.Mesh(new T.SphereGeometry(3.25,24,16,0,TAU,0,Math.PI/2),skin);nose.rotation.x=Math.PI/2;nose.position.z=30;nose.scale.set(1,1,1.7);p.add(nose);
    const hump=new T.Mesh(new T.CylinderGeometry(2.2,2.2,20,20),skin);hump.rotation.x=Math.PI/2;hump.position.set(0,2.2,20);p.add(hump);
    const tail=new T.Mesh(new T.CylinderGeometry(.6,3.25,10,24),skin);tail.rotation.x=-Math.PI/2;tail.position.z=-35;p.add(tail);
    for(const s of [-1,1]){const w=box(p,30,.5,8,skin,[s*16.5,-.6,2]);w.rotation.y=s*.55;const t=box(p,10,.3,4,skin,[s*5.5,1,-37]);t.rotation.y=s*.5;
      for(const e of [9,19]){const n=new T.Mesh(new T.CylinderGeometry(1.2,1.2,4.5,16),grey);n.rotation.x=Math.PI/2;n.position.set(s*e,-2.3,6-e*.45);p.add(n);}}
    box(p,.4,10,7,skin,[0,6,-34]);p.traverse(o=>{if(o.isMesh)o.castShadow=true;});}
  return {root,lineup,ship,xs,update(pose){const s=pose.show;lineup.visible=s[2]<.5;ship.visible=s[2]>=.5;},
    anchors(pose){const s=pose.show,out=[];
      if(s[2]<.5){for(const G of GENERATIONS)out.push({text:`${G.model} · ${G.lambda} nm · NA ${G.na}`,pos:V(xs[G.key]-G.size[0]*.3,G.size[1]+.5+(G.key==='exe'?1.1:0),0),kind:G.key==='nxe'?'sel':''});}
      else{out.push({text:tr(`{0} 个 40 英尺集装箱`, PUBLIC.containersNXE),pos:V(-62,4,-14),kind:'sel'},{text:tr(`{0} 架波音 747 货机`, PUBLIC.planesNXE),pos:V(-75,12,-70),kind:''});}
      return out;}};
}
