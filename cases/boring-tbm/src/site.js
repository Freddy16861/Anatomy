import { tr } from './i18n.js';
import * as T from 'three';
import {SPEC,PATH,TRAIN,pathAt,carPose,porpoiseState,SECTIONS,area,lerp} from './data.js';
import {canvasTex,rng,createCar} from './model.js';
const V=(...p)=>new T.Vector3(...p);
const Rb=SPEC.bore/2;

function soilMaterial(seed,scale=1/14){
  const rand=rng(seed);
  const tex=canvasTex(512,512,(x,w,h)=>{
    const bands=[['#7d6146',0],['#94765a',.14],['#86694e',.3],['#a68e6c',.46],['#8d7052',.55],['#9e8463',.72],['#8a6d50',.88]];
    bands.forEach(([c,a],i)=>{x.fillStyle=c;x.fillRect(0,a*h,w,((bands[i+1]?.[1]??1)-a)*h);});
    for(let i=0;i<9000;i++){const v=rand();x.fillStyle=v>.5?`rgba(255,240,215,${rand()*.12})`:`rgba(60,40,20,${rand()*.16})`;x.fillRect(rand()*w,rand()*h,1+rand()*2,1+rand()*2);}
    for(let i=0;i<70;i++){x.fillStyle=`rgba(225,215,195,${.12+rand()*.18})`;x.beginPath();x.ellipse(rand()*w,rand()*h,1+rand()*3,1+rand()*2,rand()*3,0,7);x.fill();}});
  tex.repeat.set(scale,1/30);
  return new T.MeshStandardMaterial({map:tex,color:0xffffff,metalness:0,roughness:.97});
}
// Planar uvs: u from x, v from y (strata follow depth).
function planarUV(g,y0=-30){const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)+p.getZ(i)*.4,p.getY(i)-y0);return g;}

// Offset line of the path (n>0 above the axis, n<0 below), sampled every ds metres.
function offsetLine(n,ds=.5){const out=[];for(let s=0;s<=PATH.total+1e-9;s+=ds){const p=pathAt(s);out.push({s,x:p.x-n*Math.sin(p.ang),y:p.y+n*Math.cos(p.ang)});}return out;}
function crossings(line){const out=[];for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i];if((a.y>0)!==(b.y>0)){const t=a.y/(a.y-b.y);out.push({i,x:a.x+(b.x-a.x)*t,s:a.s+(b.s-a.s)*t});}}return out;}

// The street-section scene for the porpoising demo: ground cut on the tunnel's centre plane (z = 0).
export function createPorpoiseScene(M){
  const root=new T.Group(),soil=soilMaterial(3),depth=18,xmin=-70,xmax=PATH.total+70,yb=-30;
  const top=offsetLine(Rb),bot=offsetLine(-Rb),cT=crossings(top),cB=crossings(bot);
  // lower ground: surface → bottom line of the bore → surface
  const lower=new T.Shape();lower.moveTo(xmin,0);lower.lineTo(cB[0].x,0);
  for(let i=cB[0].i;i<cB[1].i;i++)lower.lineTo(bot[i].x,bot[i].y);
  lower.lineTo(cB[1].x,0);lower.lineTo(xmax,0);lower.lineTo(xmax,yb);lower.lineTo(xmin,yb);lower.lineTo(xmin,0);
  // island between the bore crown and the street
  const island=new T.Shape();island.moveTo(cT[0].x,0);for(let i=cT[0].i;i<cT[1].i;i++)island.lineTo(top[i].x,top[i].y);island.lineTo(cT[1].x,0);island.lineTo(cT[0].x,0);
  for(const shape of [lower,island]){const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1});g.translate(0,0,-depth);planarUV(g,yb);const m=new T.Mesh(g,soil);m.receiveShadow=true;root.add(m);}
  // undug ground in the bore ahead of the cutter: a face ribbon trimmed with drawRange
  const plugPos=[],plugIdx=[];for(let i=0;i<top.length;i++){plugPos.push(top[i].x,Math.min(0,top[i].y),.002,bot[i].x,Math.min(0,bot[i].y),.002);if(i)plugIdx.push(2*i-2,2*i-1,2*i,2*i-1,2*i+1,2*i);}
  const plugG=new T.BufferGeometry();plugG.setAttribute('position',new T.Float32BufferAttribute(plugPos,3));plugG.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(plugPos.length/3*2),2));plugG.setIndex(plugIdx);planarUV(plugG,yb);plugG.computeVertexNormals();
  const plug=new T.Mesh(plugG,soil);root.add(plug);
  // lining: half tube (far half) along the path, with its cut edges, trimmed by drawRange
  const ringTex=canvasTex(128,64,(x,w,h)=>{x.fillStyle='#bdbab1';x.fillRect(0,0,w,h);x.fillStyle='#8f8c84';x.fillRect(w-3,0,3,h);x.fillRect(0,h/2-1,w,2);});ringTex.repeat.set(1/SPEC.ringWidth,3);
  const ringMat=new T.MeshStandardMaterial({map:ringTex,color:0xffffff,roughness:.85,side:T.DoubleSide});
  const tubePos=[],tubeUV=[],tubeIdx=[],nr=16,ri=SPEC.liningRi,ro=SPEC.liningRo,ds=.5;
  const N=Math.floor(PATH.total/ds)+1;
  for(let i=0;i<N;i++){const s=i*ds,p=pathAt(s),nx=-Math.sin(p.ang),ny=Math.cos(p.ang);
    for(let j=0;j<=nr;j++){const a=Math.PI/2+Math.PI*j/nr,yy=ri*Math.sin(a),zz=ri*Math.cos(a);tubePos.push(p.x+nx*yy,p.y+ny*yy,zz);tubeUV.push(s,j/nr);}
    for(const sg of [1,-1])for(const r of [ri,ro]){tubePos.push(p.x+nx*sg*r,p.y+ny*sg*r,0);tubeUV.push(s,0);}}
  const stride=nr+1+4;
  for(let i=1;i<N;i++){const a=(i-1)*stride,b=i*stride;for(let j=0;j<nr;j++)tubeIdx.push(a+j,b+j,a+j+1,b+j,b+j+1,a+j+1);
    for(const e of [nr+1,nr+3])tubeIdx.push(a+e,b+e,a+e+1,b+e,b+e+1,a+e+1);}
  const tubeG=new T.BufferGeometry();tubeG.setAttribute('position',new T.Float32BufferAttribute(tubePos,3));tubeG.setAttribute('uv',new T.Float32BufferAttribute(tubeUV,2));tubeG.setIndex(tubeIdx);tubeG.computeVertexNormals();
  const tube=new T.Mesh(tubeG,ringMat);tube.receiveShadow=true;root.add(tube);const perStep=(nr+2)*6;
  // street, kerb, buildings, passing cars
  const asphalt=new T.MeshStandardMaterial({color:0x3e4143,roughness:.92}),kerb=new T.MeshStandardMaterial({color:0xb9b7ae,roughness:.8});
  for(const [a,b] of [[xmin,cB[0].x],[cT[0].x,cT[1].x],[cB[1].x,xmax]]){const r=new T.Mesh(new T.BoxGeometry(b-a,.1,depth-4),asphalt);r.position.set((a+b)/2,.05,-(depth-4)/2-4);r.receiveShadow=true;root.add(r);
    const k=new T.Mesh(new T.BoxGeometry(b-a,.18,3.6),kerb);k.position.set((a+b)/2,.09,-1.8);k.receiveShadow=true;root.add(k);}
  const bmat=new T.MeshStandardMaterial({color:0x8e979b,roughness:.85}),wmat=new T.MeshStandardMaterial({color:0x6d7b85,metalness:.4,roughness:.25});
  const rand=rng(9);for(let i=0;i<9;i++){const w=14+rand()*18,h=6+rand()*16,x=xmin+30+i*(xmax-xmin-60)/8;const b=new T.Mesh(new T.BoxGeometry(w,h,7),bmat);b.position.set(x,h/2,-14.5);b.castShadow=b.receiveShadow=true;root.add(b);
    for(let f=3;f<h-2;f+=3.5){const s=new T.Mesh(new T.BoxGeometry(w*.86,1.2,.1),wmat);s.position.set(x,f,b.position.z+3.56);root.add(s);}}
  const cars=[createCar(0xc9302c),createCar(0xe8e8e6),createCar(0x2d4f7c)];cars.forEach((c,i)=>{c.position.set(0,.1,-5.5-(i%2)*2.6);c.rotation.y=i%2?Math.PI:0;root.add(c);});

  // simplified train: shield with turning cutter + backup gantries (true length ≈ 94 m)
  const steel=M.shield.clone();steel.clippingPlanes=[];steel.side=T.FrontSide;
  const shield=new T.Group();root.add(shield);
  const sg=new T.CylinderGeometry(SPEC.shieldR,SPEC.shieldR,SPEC.shieldLength,48);sg.rotateZ(-Math.PI/2);const shellMesh=new T.Mesh(sg,steel);shellMesh.position.x=-SPEC.shieldLength/2;shellMesh.castShadow=true;shield.add(shellMesh);
  const cutter=new T.Group();cutter.position.x=0;shield.add(cutter);
  const disc=new T.CylinderGeometry(Rb,Rb,.45,48);disc.rotateZ(-Math.PI/2);const dm=new T.Mesh(disc,M.cutter);dm.position.x=-.25;cutter.add(dm);
  for(let i=0;i<6;i++){const sp=new T.Mesh(new T.BoxGeometry(.2,Rb*2-.3,.3),M.tool);sp.rotation.x=i*Math.PI/6;sp.position.x=.02;cutter.add(sp);}
  const gantries=[];const gmat=new T.MeshStandardMaterial({color:0x7d8a92,metalness:.4,roughness:.5});
  for(let i=1;i<TRAIN.length;i++){const g=new T.Group(),L=TRAIN[i].len;const b=new T.Mesh(new T.BoxGeometry(L-.4,2.4,2.2),gmat);b.castShadow=true;g.add(b);
    const c=new T.Mesh(new T.BoxGeometry(L*.6,1.2,.8),M.cabinet);c.position.set(-.5,-.3,-.75);g.add(c);root.add(g);gantries.push(g);}
  // The Monster: a lowboy trailer with a tilting bed, one at each end of the drive
  function monster(dirSign){
    const g=new T.Group(),bed=new T.Group();g.add(bed);const chassis=new T.Group();g.add(chassis);
    const red=new T.MeshStandardMaterial({color:0x2b2f33,metalness:.5,roughness:.45}),yel=M.rail,tyre=new T.MeshStandardMaterial({color:0x151617,roughness:.85});
    bed.add(Object.assign(new T.Mesh(new T.BoxGeometry(12,.3,3.2),red),{castShadow:true}));bed.children[0].position.set(-dirSign*5.5,.15,0);
    for(const z of [-1.4,1.4]){const c=new T.Mesh(new T.BoxGeometry(11,.5,.25),yel);c.position.set(-dirSign*5.5,.5,z);bed.add(c);}
    const deck=new T.Mesh(new T.BoxGeometry(16,.35,3),red);deck.position.set(-dirSign*7,-.2,0);deck.castShadow=true;chassis.add(deck);
    for(let k=0;k<5;k++)for(const z of [-1.2,1.2]){const w=new T.Mesh(new T.CylinderGeometry(.5,.5,.5,20),tyre);w.rotation.x=Math.PI/2;w.position.set(-dirSign*(4+k*1.2+(k>2?5:0)),-.05-.45+.5,z);chassis.add(w);}
    const cab=new T.Mesh(new T.BoxGeometry(3.4,3,2.6),new T.MeshStandardMaterial({color:0xe9e9e4,metalness:.3,roughness:.4}));cab.position.set(-dirSign*17,1.3,0);cab.castShadow=true;chassis.add(cab);
    const glass=new T.Mesh(new T.BoxGeometry(.1,1.1,2.3),new T.MeshStandardMaterial({color:0x1b2730,roughness:.1,metalness:.3}));glass.position.set(-dirSign*(17+1.72),2.1,0);chassis.add(glass);
    for(const x of [15.8,18.2])for(const z of [-1.2,1.2]){const w=new T.Mesh(new T.CylinderGeometry(.55,.55,.5,20),tyre);w.rotation.x=Math.PI/2;w.position.set(-dirSign*x,.05,z);chassis.add(w);}
    const ram=new T.Mesh(new T.CylinderGeometry(.14,.14,1,12),M.hydraulic);chassis.add(ram);
    root.add(g);return {g,bed,chassis,ram};
  }
  const A=monster(1),B=monster(-1);
  const a=PATH.slope,bedOff=SPEC.shieldR+.3;
  // Pivot Q: low end of each bed, under the cutter end of the shield on the tilted line.
  const below=p=>V(p.x+bedOff*Math.sin(p.ang),p.y-bedOff*Math.cos(p.ang),0),qA=below(pathAt(1));
  const qB=below(pathAt(PATH.total-SPEC.shieldLength-1));
  const rot=(p,c,th)=>{const dx=p.x-c.x,dy=p.y-c.y;return V(c.x+dx*Math.cos(th)-dy*Math.sin(th),c.y+dx*Math.sin(th)+dy*Math.cos(th),p.z);};
  function placeCar(obj,pose,q,th,shiftX){const front=rot(V(pose.front.x,pose.front.y,0),q,th),rear=rot(V(pose.rear.x,pose.rear.y,0),q,th);obj.position.set(front.x+shiftX,front.y,0);obj.rotation.z=Math.atan2(front.y-rear.y,front.x-rear.x);}
  function placeBed(m,q,tilt,th,shiftX,side){const ang=tilt+th;m.g.position.set(q.x+shiftX,0,0);m.bed.position.set(0,q.y,0);m.bed.rotation.z=ang;m.chassis.position.y=.55;
    const xr=-side*9,h=q.y+Math.sin(ang)*xr/Math.cos(ang),L=Math.max(.05,h-.525);m.ram.position.set(xr,(.525+h)/2-.55,0);m.ram.scale.y=L;}
  function update(pose,p){
    const st=pose.s!=null?pose:porpoiseState(p);
    const arriveX=-45*(1-st.arrive),thA=a*(1-st.tiltIn),leaveX=45*st.leave,thB=-a*st.tiltOut;
    placeBed(A,qA,-a,thA,arriveX,1);placeBed(B,qB,a,thB,leaveX,-1);
    // shield: on bed A before mining, along the path while mining, on bed B afterwards
    const sp=carPose(st.s,SPEC.shieldLength);
    if(st.mine<=0)placeCar(shield,sp,qA,thA,arriveX);else if(st.mine>=1)placeCar(shield,sp,qB,thB,leaveX);else placeCar(shield,sp,qA,0,0);
    cutter.rotation.x=pose.spin||0;
    // gantries follow the shield once they have passed the launch portal
    let sF=st.s-SPEC.shieldLength-.4;const portal=cB[0].s+3;
    gantries.forEach((g,i)=>{const L=TRAIN[i+1].len,cp=carPose(sF,L-.4);g.position.set(cp.x,cp.y,0);g.rotation.z=cp.ang;g.visible=sF-L>portal-2;sF-=L;});
    // lining behind the tail, undug plug ahead of the cutter
    const tail=Math.min(cB[1].s-1,Math.max(0,st.s-SPEC.shieldLength)),start=cB[0].s+1,i0=Math.floor(start/ds),i1=Math.max(i0,Math.floor(tail/ds));
    tube.geometry.setDrawRange(i0*perStep,Math.max(0,(i1-i0))*perStep);
    const k=Math.min(top.length-1,Math.ceil(st.s/.5));plug.geometry.setDrawRange(k*6,Math.max(0,(top.length-1-k))*6);
    cars.forEach((c,i)=>{const span=cT[1].x-cT[0].x-20,u=((p*(1.3+i*.4)+i*.37)%1);c.position.x=cT[0].x+10+(i%2?1-u:u)*span;});
  }
  function anchors(pose){
    const st=pose,h=pathAt(st.s),list=[];
    list.push({kind:'machine',text:tr('Prufrock 盾体'),pos:V(shield.position.x-4,shield.position.y+2.6,0)});
    if(st.phase<=1)list.push({kind:'trailer',text:tr('The Monster 拖车'),pos:V(A.g.position.x-10,1.6,1.5)});
    if(st.phase>=3)list.push({kind:'trailer',text:tr('另一辆 The Monster'),pos:V(B.g.position.x+10,1.6,1.5)});
    if(st.phase>=2&&st.phase<=3)list.push({kind:'depth',text:tr(`埋深 {0} m`, st.depth.toFixed(1)),pos:V(h.x-20,h.y,0)});
    if(st.phase===2)list.push({kind:'street',text:tr('地面照常通车'),pos:V(h.x+6,1.8,-6)});
    return list;
  }
  return {root,update,anchors,shield,crossings:{top:cT,bottom:cB},stats:{gantries:gantries.length}};
}

// Size comparison: three tunnel sections drawn to the same scale, plus a conventional launch shaft.
export function createCompareScene(M){
  const root=new T.Group(),soil=soilMaterial(17,1/12);
  const slab=new T.BoxGeometry(84,22,2.5);slab.translate(14,-11,-1.6);planarUV(slab,-22);const sm=new T.Mesh(slab,soil);sm.receiveShadow=true;root.add(sm);
  const road=new T.Mesh(new T.BoxGeometry(84,.14,2.6),new T.MeshStandardMaterial({color:0x3e4143,roughness:.9}));road.position.set(14,.07,-1.6);root.add(road);
  const voidMat=new T.MeshStandardMaterial({color:0x101417,roughness:1});
  const ringMat=M.concreteFree,steel=new T.MeshStandardMaterial({color:0xa9aeb0,metalness:.6,roughness:.4});
  const items=[];
  const xs={prufrock:0,subway:8.8,road:20.5};
  for(const s of SECTIONS){
    const g=new T.Group(),r=s.d/2,t=s.key==='prufrock'?SPEC.liningT:s.key==='subway'?.3:.45,cy=-3-r;g.position.set(xs[s.key],cy,0);root.add(g);
    const ring=new T.Mesh(new T.RingGeometry(r-t,r-.04,96),ringMat);g.add(ring);
    const cut=new T.Mesh(new T.RingGeometry(r-.04,r,96),s.key==='prufrock'?M.hydraulic:steel);cut.position.z=.01;g.add(cut);
    const v=new T.Mesh(new T.CircleGeometry(r-t,96),voidMat);v.position.z=-.3;g.add(v);
    // road deck inside each section and a car for scale (seen from the front)
    const deckY=s.key==='prufrock'?-r+t+.35:-r+t+.8;const deck=new T.Mesh(new T.BoxGeometry(Math.min(2*Math.sqrt(Math.max(0,(r-t)**2-deckY**2)),s.d),.2,.4),M.dark);deck.position.set(0,deckY-.1,-.1);g.add(deck);
    const car=createCar(s.key==='prufrock'?0xd9dbdc:0x9da3a8);car.rotation.y=Math.PI/2;car.position.set(s.key==='road'?-1.4:0,deckY,-.05);g.add(car);
    if(s.key==='subway'){car.visible=false;const train=new T.Mesh(new T.BoxGeometry(3.1,3.6,.3),new T.MeshStandardMaterial({color:0xd8dcdc,metalness:.3,roughness:.4}));train.position.set(0,deckY+2.05,-.05);g.add(train);const w=new T.Mesh(new T.BoxGeometry(2.4,.9,.32),new T.MeshStandardMaterial({color:0x1b2730,roughness:.1}));w.position.set(0,deckY+2.7,-.04);g.add(w);}
    // dashed bore outline that the cutter actually cuts
    items.push({key:s.key,g,section:s,r,cy});
  }
  // launch shaft (conventional): open pit with shoring and a crawler crane
  const shaft=new T.Group();shaft.position.set(42,0,0);root.add(shaft);
  const pit=new T.Mesh(new T.BoxGeometry(12,16,.3),voidMat);pit.position.set(0,-8,-.2);shaft.add(pit);
  const wallMat=new T.MeshStandardMaterial({color:0x8c8f8c,roughness:.7});
  for(const x of [-6.2,6.2]){const w=new T.Mesh(new T.BoxGeometry(.5,16.3,2.4),wallMat);w.position.set(x,-8,-1.4);shaft.add(w);}
  for(let y=-2;y>-15;y-=4){const s=new T.Mesh(new T.BoxGeometry(12,.35,.35),M.rail);s.position.set(0,y,-.4);shaft.add(s);}
  const tbm=new T.Mesh(new T.CircleGeometry(3.25,48),M.hydraulic);tbm.position.set(0,-12.4,.05);shaft.add(tbm);
  const crane=new T.Group();crane.position.set(-10,0,-1);shaft.add(crane);
  const cab=new T.Mesh(new T.BoxGeometry(5,2.4,3),M.rail);cab.position.y=1.5;crane.add(cab);
  const boom=new T.Mesh(new T.BoxGeometry(.35,13,.35),M.rail);boom.position.set(4.6,6.5,0);boom.rotation.z=-.8;crane.add(boom);
  const cable=new T.Mesh(new T.CylinderGeometry(.03,.03,8,6),M.dark);cable.position.set(9.2,7.4,0);crane.add(cable);
  // Prufrock's own "launch": a shallow ramp line from the street (porpoising)
  const ramp=new T.Mesh(new T.BoxGeometry(14,.12,.3),M.hydraulic);ramp.position.set(-8.5,-1.8,.1);ramp.rotation.z=-.25;root.add(ramp);
  function update(pose){
    items.forEach((it,i)=>{const k=[pose.show0,pose.show1,pose.show2][i];it.g.scale.setScalar(Math.max(.001,k));it.g.visible=k>.001;});
    shaft.visible=pose.show3>.001;shaft.scale.set(1,Math.max(.001,pose.show3),1);ramp.visible=pose.show3>.001;
  }
  function anchors(pose){
    const list=[];
    items.forEach((it,i)=>{const k=[pose.show0,pose.show1,pose.show2][i];if(k<.5)return;const ratio=area(it.section.d)/area(SPEC.bore);
      list.push({kind:it.key==='prufrock'?'sel':'',text:`${it.section.title} ${it.section.d.toFixed(2)} m${it.key==='prufrock'?'':tr(` · 断面 ×{0}`, ratio.toFixed(1))}`,pos:V(it.g.position.x,it.cy+it.r+.6,0)});});
    if(pose.show3>.5){list.push({kind:'',text:tr('传统盾构：先挖始发井（示意尺寸）'),pos:V(42,1.4,0)});list.push({kind:'sel',text:tr('Prufrock：从路面斜着钻下去'),pos:V(-12,-1.2,0)});}
    return list;
  }
  return {root,update,anchors,xs};
}
