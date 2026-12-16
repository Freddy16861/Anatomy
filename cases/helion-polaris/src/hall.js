import * as T from 'three';
import {V,cylY,roundedBox,tube,canvasTex} from './geo.js';
import {mat,concrete,blocks,grating,add} from './materials.js';
import {merge,at,hose,cylX} from './machine.js';
import {VAULT,RACK,AXIS_Y,TAU,hash,lerp} from './data.js';
const M=(g,m,parent,sys)=>{const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;if(sys)o.userData.system=sys;parent.add(o);return o;};
const box=(w,h,d,x,y,z)=>at(new T.BoxGeometry(w,h,d),x,y,z);
export function person(h=1.75,color=0x6f8290){const g=new T.Group(),m=new T.MeshStandardMaterial({color,roughness:.8}),k=h/1.75;M(merge([at(new T.CapsuleGeometry(.19,.5,6,14),0,1.12,0),at(new T.CapsuleGeometry(.085,.68,4,10),-.1,.43,0),at(new T.CapsuleGeometry(.085,.68,4,10),.1,.43,0),at(new T.CapsuleGeometry(.055,.5,4,8),-.27,1.1,0),at(new T.CapsuleGeometry(.055,.5,4,8),.27,1.1,0)]),m,g);M(at(new T.SphereGeometry(.125,18,14),0,1.61,0),m,g);M(at(new T.SphereGeometry(.14,18,10,0,TAU,0,1.6),0,1.63,0),new T.MeshStandardMaterial({color:0xf0f0ee,roughness:.5}),g);g.scale.setScalar(k);return g;}

// Local hall around the machine: floor, rear shield-block wall, platforms with yellow railings, ducts, crane, racks.
export function createHall(){
  const g=new T.Group(),fT=concrete(5,[122,126,127]);fT.repeat.set(40,24);const floorM=new T.MeshStandardMaterial({map:fT,roughness:.62,metalness:.05}),bT=blocks();bT.repeat.set(15,1.6);
  const floor=new T.Mesh(new T.PlaneGeometry(240,160).rotateX(-Math.PI/2),floorM);floor.receiveShadow=true;g.add(floor);
  const back=new T.Group();g.add(back);const wall=M(box(72,7,.4,0,3.5,-5.0),new T.MeshStandardMaterial({map:bT,roughness:.85}),back,'shield');wall.castShadow=false;
  const Y=mat('yellow','frame',false),gt=grating();gt.wrapS=gt.wrapT=T.RepeatWrapping;
  const rail=(x0,x1,z,y,posts=1.4)=>{const L=[],n=Math.max(1,Math.round(Math.abs(x1-x0)/posts));for(const h of [.55,1.08])L.push(box(Math.abs(x1-x0),.05,.05,(x0+x1)/2,y+h,z));L.push(box(Math.abs(x1-x0),.1,.015,(x0+x1)/2,y+.05,z));for(let i=0;i<=n;i++)L.push(box(.05,1.1,.05,lerp(x0,x1,i/n),y+.55,z));return L;};
  const railZ=(x,z0,z1,y)=>rail(z0,z1,0,y).map(q=>q.rotateY(-Math.PI/2).translate(x,0,0));
  // rear platform along the whole machine, end platforms at both plates
  const steelP=[],decks=[];const deck=(x,z,w,d,y)=>{const t=gt.clone();t.repeat.set(w*3,d*3);t.needsUpdate=true;const m=new T.MeshStandardMaterial({map:t,alphaTest:.4,metalness:.6,roughness:.5,side:T.DoubleSide});const o=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,y,z),m);o.receiveShadow=true;back.add(o);decks.push(o);
    steelP.push(box(w,.12,.06,x,y-.07,z-d/2),box(w,.12,.06,x,y-.07,z+d/2));for(const a of [-1,1])for(const b of [-1,1])steelP.push(box(.08,y,.08,x+a*(w/2-.05),y/2,z+b*(d/2-.05)));};
  deck(0,-3.1,15,1.3,1.15);M(merge([...rail(-7.5,7.5,-3.72,1.15),...rail(-7.5,-1.2,-2.47,1.15),...rail(1.2,7.5,-2.47,1.15)]),Y,back,'frame');
  for(const s of [1,-1]){deck(s*11.6,-.9,2.2,2.4,.55);M(merge([...rail(s*10.5,s*12.7,-2.1,.55),...railZ(s*12.7,-2.1,.3,.55)]),Y,back,'frame');
    for(let i=0;i<3;i++)steelP.push(box(1.0,.03,.26,s*11.6,.14+i*.16,.95-i*.26));}
  M(merge(steelP),mat('frame','frame',false),back,'frame');
  // ventilation hoses: yellow and orange spiral ducts (photo)
  M(hose([[-9.2,2.9,-1.6],[-8.2,2.3,-2.0],[-7.6,1.9,-2.2],[-6.2,2.15,-2.4],[-4.8,1.45,-2.9],[-3,1.4,-3.3]],.14,120,60),mat('yellow','frame',false),back,'frame');
  M(hose([[11.2,.75,-1.6],[10.2,.95,-2.3],[9.6,.4,-2.7],[8.2,.3,-2.5],[7.2,.6,-3.0],[6.0,1.4,-3.4]],.15,120,60),mat('orange','frame',false),back,'frame');
  // electronics racks and gas cabinet behind the platform
  const rk=[],lt=[];for(let i=0;i<9;i++){const x=-6.4+i*1.6;if(i===4)continue;rk.push(at(roundedBox(.62,2.0,.6,.02),x,1.0,-4.35));for(let j=0;j<7;j++)lt.push(box(.46,.03,.01,x,.5+j*.2,-4.04));}
  M(merge(rk),mat('dark','frame',false),back,'frame');M(merge(lt),new T.MeshBasicMaterial({color:0x3f8f78}),back);
  // fuel handling: gas bottles, getter beds, piping near the left end
  const fuel=new T.Group();back.add(fuel);const bt=[];for(let i=0;i<5;i++)bt.push(at(cylY(.115,1.25,20),-10.3-i*.3,.66,-3.9),at(new T.SphereGeometry(.115,16,10),-10.3-i*.3,1.28,-3.9),at(cylY(.03,.12,10),-10.3-i*.3,1.44,-3.9));M(merge(bt),mat('steel','fuel',false),fuel,'fuel');
  M(merge([at(roundedBox(2.0,2.1,.8,.03),-13.0,1.05,-3.9)]),mat('white','fuel',false),fuel,'fuel');const gl=[];for(let i=0;i<4;i++)gl.push(at(cylX(.07,.03,18).rotateY(Math.PI/2),-13.6+i*.4,1.2,-3.47));M(merge(gl),mat('black','fuel',false),fuel,'fuel');
  M(merge([0,1,2].map(i=>tube([[-12.0,1.7+i*.1,-3.7],[-11,1.9+i*.1,-3.6],[-9.6,2.5+i*.06,-2.6],[-9.4,2.35+i*.05,-.9],[-9.2,2.1,-.45+i*.1]],.018,60,8))),mat('steel','fuel',false),fuel,'fuel');
  // bridge crane
  const crane=new T.Group();g.add(crane);M(merge([box(.5,.75,12,3.2,6.7,-.6),box(.55,.06,12,3.2,7.1,-.6),box(.55,.06,12,3.2,6.3,-.6)]),Y,crane,'frame');M(merge([box(.9,.5,.9,3.2,6.05,-1.6)]),mat('dark','frame',false),crane);
  M(merge([at(roundedBox(.34,.42,.3,.08),3.2,4.55,-1.6),...[-.1,.1].map(z=>at(cylY(.012,1.4,6),3.2,5.3,-1.6+z))]),Y,crane);M(tube([[3.2,4.35,-1.6],[3.2,4.2,-1.6],[3.32,4.08,-1.6],[3.24,3.95,-1.6],[3.1,4.0,-1.6],[3.07,4.1,-1.6]],.035,30,10),mat('dark','frame',false),crane);
  const p1=person(1.75,0xe4e6e4);p1.position.set(-9.4,0,2.0);p1.rotation.y=2.2;g.add(p1);const p2=person(1.7,0xe4e6e4);p2.position.set(-3.1,1.15,-3.1);back.add(p2);
  return {g,back,wall,crane,fuel,floor,people:[p1,p2],anchor:k=>k==='fuel'?V(-11.4,2.0,-3.8):V(0,5,-4.8)};
}

// ---- capacitor racks ----
// rows: [{x0, z, cols, levels, face}] ; every pallet carries 2 × 3 capacitors under a translucent cover.
export function createRacks(rows){
  const g=new T.Group(),H=RACK.levelH,P=RACK.pitch,D=RACK.depth;let n=0;for(const r of rows)n+=r.cols*r.levels;
  const inst=(geo,m,c,sys='caps')=>{const o=new T.InstancedMesh(geo,m,c);o.userData.system=sys;o.castShadow=o.receiveShadow=true;o.frustumCulled=false;g.add(o);return o;};
  const coverM=new T.MeshStandardMaterial({color:0xdfe4e6,roughness:.45,transparent:false}),capM=mat('white','caps',false),ledM=new T.MeshBasicMaterial({color:0x4affa0});
  const cover=inst(roundedBox(.94,.62,.9,.02,2),coverM,n),shelf=inst(merge([box(P,.09,.05,0,0,D/2),box(P,.09,.05,0,0,-D/2),box(1.0,.1,.95,0,.09,0)]),mat('white','caps',false),n),
    caps=inst(merge([cylY(.135,.1,10),at(cylY(.035,.07,6),0,.06,0)]),capM,n*6),cable=inst(merge([tube([[-.3,.82,.3],[-.1,.98,.36],[.2,.9,.42],[.42,.7,.5],[.47,.3,.5]],.018,14,5),tube([[-.3,.82,-.1],[0,1.0,.1],[.3,.92,.3],[.46,.6,.5]],.014,12,5)]),mat('red','caps',false),n),
    led=inst(box(.5,.035,.01,0,0,0),ledM,n),side=inst(box(.2,.34,.02,0,0,0),mat('black','caps',false),n);
  const m=new T.Matrix4(),q=new T.Quaternion(),one=V(1,1,1);let i=0,c=0;const posts=[];
  for(const r of rows){const rot=r.face<0?Math.PI:0;q.setFromAxisAngle(V(0,1,0),rot);const local=(x,y,z,X,Y)=>V(x,y,z).applyQuaternion(q).add(V(X,Y,r.z));
    for(let a=0;a<=r.cols;a++)for(const d of [-D/2,D/2])posts.push(box(.08,r.levels*H+.15,.08,r.x0+(a-.5)*P,(r.levels*H+.15)/2,r.z+d));
    for(let a=0;a<r.cols;a++)for(let l=0;l<r.levels;l++){const X=r.x0+a*P,Y=l*H+.06;const set=(o,k,x,y,z)=>o.setMatrixAt(k,m.compose(local(x,y,z,X,Y),q,one));
      set(shelf,i,0,0,0);set(cover,i,0,.46,0);set(cable,i,0,0,0);set(led,i,-.1,.86,.462);set(side,i,.3,.46,.46);
      for(let u=0;u<3;u++)for(let v=0;v<2;v++)set(caps,c++,-.3+u*.3,.82,-.22+v*.44);i++;}}
  const pm=new T.Mesh(merge(posts),mat('dark','caps',false));pm.castShadow=true;pm.userData.system='caps';g.add(pm);
  return {g,pallets:n,caps:n*6,pick:[cover,shelf,caps,pm],charge(f){ledM.color.setRGB(.15+.1*f,lerp(.12,1,f),lerp(.1,.6,f));}};
}

// ---- the whole facility: outer shell, inner vault with layered walls, seven rows of racks, cable trays ----
export function createSite(){
  const g=new T.Group(),t=VAULT,fT=concrete(7,[150,153,152]);fT.repeat.set(18,10);
  const slab=M(box(54,.3,46,0,-.15,-1.5),new T.MeshStandardMaterial({map:fT,roughness:.8}),g);slab.castShadow=false;
  const rows=RACK.rows.map(z=>({x0:-(RACK.cols-1)/2*RACK.pitch,z,cols:RACK.cols,levels:RACK.levels,face:z>0?-1:1}));const racks=createRacks(rows);g.add(racks.g);
  // layered walls: inner half borated polyethylene (pale), outer half borated concrete (grey)
  const poly=new T.MeshStandardMaterial({color:0xe6e1cf,roughness:.7}),cT=concrete(3,[128,130,130]);cT.repeat.set(4,2);const conc=new T.MeshStandardMaterial({map:cT,roughness:.9}),w=t.wall/2,inner=new T.Group();g.add(inner);
  const layer=(x,z,h,y0,m)=>M(merge([box(2*x+2*w,h,w,0,y0+h/2,-(z+w/2)),box(2*x+2*w,h,w,0,y0+h/2,z+w/2),box(w,h,2*z,-(x+w/2),y0+h/2,0),box(w,h,2*z,x+w/2,y0+h/2,0)]),m,inner,'shield');
  const front=new T.Group();inner.add(front);
  const part=(x,z,m)=>{M(merge([box(2*x+2*w,t.h,w,0,t.h/2,-(z+w/2)),box(w,t.h,2*z,-(x+w/2),t.h/2,0),box(w,t.h,2*z,x+w/2,t.h/2,0)]),m,inner,'shield');M(box(2*x+2*w,1.3,w,0,.65,z+w/2),m,inner,'shield');M(box(2*x+2*w,t.h-1.3,w,0,1.3+(t.h-1.3)/2,z+w/2),m,front,'shield');};
  part(t.x,t.z,poly);part(t.x+w,t.z+w,conc);
  const roof=new T.Group();g.add(roof);const W=2*(t.x+t.wall),Dp=2*(t.z+t.wall);M(box(W,.457,Dp,0,t.h+.23,0),poly,roof,'shield');M(box(W,.254,Dp,0,t.h+.457+.127,0),conc,roof,'shield');
  // cable bridges from the rack rows over the vault wall
  const tr=[],cb=[];for(let i=0;i<9;i++){const x=-11+i*2.75;for(const s of [-1,1]){const z0=s*(t.z+t.wall),z1=s*(s<0?21.4:18.2);tr.push(box(.55,.05,Math.abs(z1-z0),x,7.45,(z0+z1)/2),box(.04,.16,Math.abs(z1-z0),x-.27,7.5,(z0+z1)/2),box(.04,.16,Math.abs(z1-z0),x+.27,7.5,(z0+z1)/2));for(let k=0;k<5;k++)cb.push(tube([[x-.2+k*.1,7.52,z1],[x-.2+k*.1,7.54,(z0+z1)/2],[x-.2+k*.1,7.5,z0],[x-.2+k*.1,6.6,s*(t.z+.1)],[x-.2+k*.1,1.0,s*(t.z-.35)]],.04,24,5));}}
  const trays=new T.Group();g.add(trays);M(merge(tr),mat('steel','feed',false),trays,'feed');M(merge(cb),mat('black','feed',false),trays,'feed');
  // building outline: low perimeter wall and a control room block
  const shell=new T.Group();g.add(shell);const sm=new T.MeshStandardMaterial({color:0xb9bfc2,roughness:.7,metalness:.3});M(merge([box(54,1.0,.3,0,.5,-24.4),box(54,.5,.3,0,.25,21.4),box(.3,.8,46,-27,.4,-1.5),box(.3,.8,46,27,.4,-1.5)]),sm,shell);
  for(let i=0;i<6;i++){const p=person(1.75,[0x3b6ea5,0xd8a12a,0x7d8890][i%3]);p.position.set(-21+i*8.5,0,i%2?9.4:-9.3);g.add(p);}
  return {g,racks,inner,front,roof,trays,anchor:k=>({caps:V(4,7.3,-14.2),shield:V(t.x+t.wall/2,t.h,2),mach:V(0,3.2,0)}[k])};
}
