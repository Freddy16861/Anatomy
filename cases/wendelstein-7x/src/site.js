import { tr } from './i18n.js';
import * as T from 'three';
import {TAU,DEG,FLOOR_Y,CRYO,MACHINES,boundary,toXYZ} from './data.js';
import {canvasTex} from './model.js';
const V=(...p)=>new T.Vector3(...p);
const M=(c,metal=.4,rough=.5,extra={})=>new T.MeshStandardMaterial({color:c,metalness:metal,roughness:rough,...extra});
const box=(p,x,y,z,w,h,d,mat,ry=0)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;p.add(m);return m;};

// The torus hall: floor, an access platform ring with railings, the yellow bridge crane with its green trolley (photos),
// a few cabinets, and a 1.8 m person for scale. Layout is schematic.
export function createHall(){
  const root=new T.Group(),alu=M(0xc9cdd0,.8,.35),grate=M(0x9ea4a7,.7,.5),yellow=M(0xe2b21f,.3,.45),green=M(0x3f9a3a,.3,.5),dark=M(0x2a2f33,.4,.6),cab=M(0xd9dbd6,.2,.6);
  const floor=new T.Mesh(new T.CircleGeometry(60,72),M(0x6d716f,.05,.9));floor.rotation.x=-Math.PI/2;floor.position.y=FLOOR_Y;floor.receiveShadow=true;root.add(floor);
  const tiles=new T.Mesh(new T.RingGeometry(9.2,22,96,1),M(0x7e7d76,.05,.9));tiles.rotation.x=-Math.PI/2;tiles.position.y=FLOOR_Y+.01;tiles.receiveShadow=true;root.add(tiles);
  // platform ring (grating) at the cryostat mid-height on posts, with a handrail
  const platform=new T.Group();root.add(platform);const y=-.5,R0=8.75,R1=10.1,plat=new T.Mesh(new T.RingGeometry(R0,R1,120,1),grate);plat.rotation.x=-Math.PI/2;plat.position.y=y;plat.receiveShadow=plat.castShadow=true;platform.add(plat);
  const posts=new T.InstancedMesh(new T.CylinderGeometry(.04,.04,1,8),alu,160),o=new T.Object3D();let i=0;
  for(let k=0;k<40;k++){const a=k/40*TAU;for(const [r,y0,h] of [[R1-.05,y,1.1],[R1-.05,FLOOR_Y,y-FLOOR_Y],[R0+.15,FLOOR_Y,y-FLOOR_Y],[R0+.05,y,1.1]]){o.position.set(Math.cos(a)*r,y0+h/2,-Math.sin(a)*r);o.scale.set(1,h,1);o.updateMatrix();posts.setMatrixAt(i++,o.matrix);}}
  posts.castShadow=true;platform.add(posts);
  for(const [r,h] of [[R1-.05,1.1],[R1-.05,.55],[R0+.05,1.1]]){const t=new T.Mesh(new T.TorusGeometry(r,.035,6,160).rotateX(Math.PI/2),alu);t.position.y=y+h;platform.add(t);}
  // bridge crane
  const crane=new T.Group();root.add(crane);
  for(const s of [-1,1])box(crane,0,10.5,s*5,34,1.1,.7,yellow);
  for(const s of [-1,1])box(crane,s*17.5,10.2,0,.8,.6,40,dark);
  box(crane,3,9.5,0,2.4,1.1,11,green);box(crane,3,8.7,0,.5,1.2,.5,yellow);
  // cabinets and a diagnostic rack on the platform side
  for(let k=0;k<9;k++){const a=(70+k*9)*DEG,r=13;box(root,Math.cos(a)*r,FLOOR_Y+1.1,-Math.sin(a)*r,.8,2.2,.6,cab,a+Math.PI/2);}
  for(let k=0;k<6;k++){const a=(120+k*11)*DEG,r=11.5;box(root,Math.cos(a)*r,FLOOR_Y+.9,-Math.sin(a)*r,1.4,1.8,1.1,k%2?cab:dark,a);}
  // person for scale (1.8 m), standing on the floor in front of the machine
  const person=new T.Group(),skin=M(0x2f5f9a,.1,.7),head=M(0xe9c8a8,.05,.8),hat=M(0xf2f2f2,.1,.6);
  const leg=new T.CylinderGeometry(.09,.08,.85,10);for(const s of [-1,1]){const l=new T.Mesh(leg,skin);l.position.set(s*.11,.43,0);person.add(l);}
  const body=new T.Mesh(new T.CapsuleGeometry(.2,.45,4,10),skin);body.position.y=1.17;person.add(body);const h=new T.Mesh(new T.SphereGeometry(.12,14,10),head);h.position.y=1.66;person.add(h);
  const cap=new T.Mesh(new T.SphereGeometry(.13,14,8,0,TAU,0,Math.PI/2),hat);cap.position.y=1.68;person.add(cap);
  person.traverse(m=>{if(m.isMesh)m.castShadow=true;});const pa=-35*DEG;person.position.set(Math.cos(pa)*11.2,FLOOR_Y,-Math.sin(pa)*11.2);person.rotation.y=pa+Math.PI/2;root.add(person);
  return {root,person,platform,crane,floorY:FLOOR_Y};
}

// Four machines at one scale: the W7-X boundary, an LHD-like rotating ellipse (ℓ = 2, 10 periods) and two D-shaped tokamaks.
function shapeFn(k){
  if(k.shape==='w7x')return (th,phi)=>boundary(th,phi);
  if(k.shape==='lhd')return (th,phi)=>{const a=5*phi,u=.95*Math.cos(th),v=.36*Math.sin(th);return [k.R+u*Math.cos(a)-v*Math.sin(a),u*Math.sin(a)+v*Math.cos(a)];};
  return (th)=>[k.R+k.a*Math.cos(th+.33*Math.sin(th)),k.k*k.a*Math.sin(th)];
}
export const COMPARE_X=Object.freeze({jet:-31,lhd:-16.5,w7x:0,iter:20.5});
export function createCompare(){
  const root=new T.Group(),plinth=M(0x2c3236,.3,.6),items=[];
  box(root,0,-.25,0,78,.5,22,M(0xe6e4dc,.05,.85));
  const colors={w7x:0xff6fbf,lhd:0x7fd3ff,jet:0xffb35c,iter:0xffd166};
  for(const k of MACHINES){const f=shapeFn(k),x=COMPARE_X[k.key],nu=48,nv=k.shape==='tok'?96:360,pos=[],idx=[];
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const th=i/nu*TAU,phi=j/nv*TAU,[R,Z]=f(th,phi),p=toXYZ(R,phi,Z);pos.push(p[0]+x,p[1]+k.a*(k.k||1)+.6,p[2]);}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+nu+1;idx.push(a,b,a+1,a+1,b,b+1);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
    const m=new T.Mesh(g,M(colors[k.key],.15,.45,{emissive:colors[k.key],emissiveIntensity:.25}));m.castShadow=m.receiveShadow=true;root.add(m);
    const pl=new T.Mesh(new T.CylinderGeometry(k.R+k.a+.4,k.R+k.a+.6,.3,64),plinth);pl.position.set(x,.15,0);pl.receiveShadow=true;root.add(pl);
    items.push({k,mesh:m,top:V(x,2*k.a*(k.k||1)+.9,-(k.R)),x});}
  const tex=canvasTex(1024,128,(x,w,h)=>{x.fillStyle='#e6e4dc';x.fillRect(0,0,w,h);x.fillStyle='#3a3f3c';x.font='600 44px "Segoe UI",Arial';x.fillText(tr('同一比例 · 只画等离子体 · 外形按公开参数绘制'),20,80);});
  const sign=new T.Mesh(new T.PlaneGeometry(26,3.2),new T.MeshBasicMaterial({map:tex}));sign.rotation.x=-Math.PI/2;sign.position.set(0,.01,9.5);root.add(sign);
  // person for scale
  const man=new T.Mesh(new T.CapsuleGeometry(.22,1.35,4,10),M(0x2f5f9a,.1,.7));man.position.set(14,.9,6);root.add(man);
  const anchors=()=>items.map(it=>({text:`${it.k.name} · ${it.k.kind}`,pos:V(it.x,it.top.y+.4,0),kind:it.k.key==='w7x'?'sel':''})).concat([{text:tr('1.8 米的人'),pos:V(14,2.1,6),kind:''}]);
  return {root,items,anchors,stats:{machines:items.length}};
}
