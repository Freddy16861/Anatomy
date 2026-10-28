import { tr } from './i18n.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {HARMONIC,ROLLER,FINGERS,FINGER_R,CAN,BOX,GAIT,SPEC,soleCorners,fk} from './data.js';
import {createHand,canvasTex} from './model.js';
const V=(...p)=>new T.Vector3(...p);
const cyl=(r,h,seg=32,r2=r,open=false,t0=0,tl=Math.PI*2)=>new T.CylinderGeometry(r2,r,h,seg,1,open,t0,tl);
function mesh(geo,mat,parent,p=[0,0,0],r=[0,0,0]){const m=new T.Mesh(geo,mat);m.position.set(...p);m.rotation.set(...r);m.castShadow=m.receiveShadow=true;parent.add(m);return m;}
// Ring (annulus) extruded along y, optionally only part of the circle (cutaway).
function ring(ri,ro,h,{t0=0,tl=Math.PI*2,seg=64}={}){const pts=[[ri,-h/2],[ro,-h/2],[ro,h/2],[ri,h/2],[ri,-h/2]].map(([r,y])=>new T.Vector2(r,y));const g=new T.LatheGeometry(pts,seg,t0,tl);g.computeVertexNormals();return g;}
// Threaded rod: core plus a helical ridge.
function threaded(r,h,pitch,ridge=r*.18,starts=1){const geos=[cyl(r,h,24)];for(let s=0;s<starts;s++){const turns=h/pitch,pts=[];for(let i=0;i<=turns*24;i++){const t=i/(turns*24),a=t*turns*Math.PI*2+s*Math.PI*2/starts;pts.push(V(Math.cos(a)*r,-h/2+t*h,Math.sin(a)*r));}geos.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts),Math.ceil(turns*24),ridge,6,false));}
  return mergeGeometries(geos.map(g=>{const n=g.index?g.toNonIndexed():g;for(const k of Object.keys(n.attributes))if(!['position','normal','uv'].includes(k))n.deleteAttribute(k);return n;}));}

// ---------------- props for walking and lifting ----------------
export function createProps(M){
  const root=new T.Group();
  // walking overlays
  const walk=new T.Group();root.add(walk);
  const prints=[];const printMat=new T.MeshBasicMaterial({color:0x9fb2b8,transparent:true,opacity:.22,depthWrite:false});
  const printGeo=new T.PlaneGeometry(SPEC.footW,SPEC.footBack+SPEC.footFront);printGeo.rotateX(-Math.PI/2);printGeo.translate(0,.002,(SPEC.footFront-SPEC.footBack)/2);
  for(let k=-1;k<=GAIT.steps;k++){const m=new T.Mesh(printGeo,printMat.clone());m.position.set((k%2===0?1:-1)*GAIT.w,0,k*GAIT.S);walk.add(m);prints.push({m,k});}
  const comMat=new T.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:.6,roughness:.4});
  const zmpMat=new T.MeshStandardMaterial({color:0xf1c542,emissive:0xf1c542,emissiveIntensity:.7,roughness:.4});
  const com=new T.Mesh(new T.SphereGeometry(.028,24,16),comMat),comShadow=new T.Mesh(new T.RingGeometry(.022,.032,32),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.8,depthWrite:false}));comShadow.rotation.x=-Math.PI/2;
  const zmp=new T.Mesh(new T.CylinderGeometry(.03,.03,.004,32),zmpMat);
  const rodMat=new T.MeshBasicMaterial({color:0xf1c542,transparent:true,opacity:.75});const rod=new T.Mesh(cyl(.0045,1,10),rodMat);
  const drop=new T.Mesh(cyl(.0022,1,8),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.45}));
  const polyMat=new T.LineBasicMaterial({color:0xf1c542});const poly=new T.LineLoop(new T.BufferGeometry().setFromPoints([V(),V(),V(),V()]),polyMat);
  const markers=new T.Group();markers.add(com,comShadow,zmp,rod,drop,poly);root.add(markers);
  // markers stay visible through the body (they are overlays, not geometry)
  for(const m of [com,rod,drop,zmp,comShadow,poly]){m.material.depthTest=false;m.renderOrder=10;m.castShadow=false;}
  // box and stand
  const lift=new T.Group();root.add(lift);
  const stand=new T.Group();lift.add(stand);
  mesh(new T.BoxGeometry(BOX.w+.16,.03,BOX.d+.12),M.stand,stand,[0,BOX.stand-.015,BOX.z]);
  for(const x of [-1,1])for(const z of [-1,1])mesh(new T.BoxGeometry(.035,BOX.stand-.03,.035),M.stand,stand,[x*(BOX.w/2+.05),(BOX.stand-.03)/2,BOX.z+z*(BOX.d/2+.03)]);
  const box=new T.Group();lift.add(box);
  mesh(new T.BoxGeometry(BOX.w,BOX.h,BOX.d),M.box,box);
  mesh(new T.BoxGeometry(BOX.w+.002,.05,BOX.d+.002),M.boxTape,box,[0,BOX.h/2-.04,0]);
  for(const x of [-1,1])mesh(new T.BoxGeometry(.006,.03,.09),M.black,box,[x*(BOX.w/2+.003),BOX.handleY-BOX.h/2,0]);
  function placeMarkers(c,zmpAt,support){
    com.position.set(...c);comShadow.position.set(c[0],.003,c[2]);zmp.position.set(zmpAt[0],.002,zmpAt[2]);
    const a=V(zmpAt[0],0,zmpAt[2]),b=V(...c),d=b.clone().sub(a);rod.position.copy(a).addScaledVector(d,.5);rod.scale.set(1,d.length(),1);rod.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());
    drop.position.set(c[0],c[1]/2,c[2]);drop.scale.set(1,c[1],1);
    const pos=poly.geometry.attributes.position;
    if(support.length!==pos.count)poly.geometry.setFromPoints(support.map(p=>V(p[0],.004,p[2])));else{support.forEach((p,i)=>pos.setXYZ(i,p[0],.004,p[2]));pos.needsUpdate=true;}
    poly.geometry.computeBoundingSphere();
  }
  // Convex hull (2D, x–z) for the double-support polygon.
  const hull=pts=>{const P=pts.map(p=>[p[0],p[2]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const lo=[],up=[];for(const p of P){while(lo.length>=2&&cr(lo.at(-2),lo.at(-1),p)<=0)lo.pop();lo.push(p);}for(const p of [...P].reverse()){while(up.length>=2&&cr(up.at(-2),up.at(-1),p)<=0)up.pop();up.push(p);}return [...lo.slice(0,-1),...up.slice(0,-1)].map(([x,z])=>[x,0,z]);};
  function update(s){
    walk.visible=s.mode==='walk';lift.visible=s.mode==='lift';markers.visible=s.mode==='walk'||s.mode==='lift';
    if(s.mode==='walk'){const w=s.walk,F=fk(s.pose);
      for(const {m,k} of prints){const stood=k<=w.k;m.material.opacity=k===w.k?.55:stood?.2:.06;m.material.color.set(k===w.k?0xf1c542:0x9fb2b8);}
      placeMarkers(w.com,w.zmp,soleCorners(F,w.stance));}
    if(s.mode==='lift'){const L=s.lift;box.position.set(...L.box);
      placeMarkers(L.com.c,[L.com.c[0],0,L.com.c[2]],hull([...soleCorners(L.F,'L'),...soleCorners(L.F,'R')]));}
  }
  return {root,update,box,com};
}

// ---------------- actuator cutaway lab ----------------
// Both exhibits are drawn about 5× real size with their axes horizontal (along x), cut open toward the viewer.
export const LAB_SCALE=5;
export function createActuatorLab(M){
  const root=new T.Group(),anchors={};root.position.set(0,1.05,0);
  const cut={t0:Math.PI*.5,tl:Math.PI}; // back half only (z ≤ 0 after rotation)
  // ---- rotary: frameless motor + strain-wave gear ----
  const rot=new T.Group();rot.position.set(-.4,0,0);rot.rotation.z=-Math.PI/2;root.add(rot); // local +y → world +x
  mesh(ring(.165,.18,.36,{...cut}),M.alu,rot,[0,0,0]);
  mesh(ring(.1,.15,.1,{...cut}),M.graphite,rot,[0,.09,0]);
  const coils=[];for(let i=0;i<18;i++){const a=i/18*Math.PI*2;if(Math.sin(a)>.15)continue;const g=new T.BoxGeometry(.03,.1,.022);g.translate(.125,0,0);g.rotateY(-a);coils.push(g);}
  mesh(mergeGeometries(coils),M.copper,rot,[0,.09,0]);
  const rotor=new T.Group();rotor.position.y=.09;rot.add(rotor);
  mesh(ring(.06,.07,.1),M.graphite,rotor);
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2,g=new T.BoxGeometry(.022,.1,.018);const m=mesh(g,i%2?M.magnet:M.black,rotor,[Math.cos(a)*.08,0,Math.sin(a)*.08],[0,-a,0]);}
  const enc=new T.Group();enc.position.y=.205;rot.add(enc);
  const encTex=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#2a2d31';x.fillRect(0,0,w,h);x.translate(w/2,h/2);x.fillStyle='#d9dde0';for(let i=0;i<64;i++){x.rotate(Math.PI*2/64);x.fillRect(86,-2,30,4);}x.fillStyle='#e05a3a';x.fillRect(60,-6,26,12);},false);
  mesh(cyl(.12,.008,48),new T.MeshStandardMaterial({map:encTex,metalness:.6,roughness:.4}),enc);
  mesh(cyl(.02,.42,20),M.rod,rotor,[0,-.08,0]);
  // wave generator: elliptical cam (2 lobes)
  const wg=new T.Group();wg.position.y=-.025;rot.add(wg);
  const camG=cyl(.092,.04,48);camG.scale(1.07,1,.93);mesh(camG,M.alu,wg);
  const wgMark=mesh(new T.BoxGeometry(.18,.042,.01),M.design[1],wg);
  // flexspline teeth (move) and circular spline (fixed, internal teeth)
  const toothG=new T.BoxGeometry(.012,.04,.006),r0=.106,dl=.007;
  const flex=new T.InstancedMesh(toothG,M.rod,HARMONIC.Zf);flex.castShadow=true;flex.position.y=-.025;rot.add(flex);
  const cs=new T.InstancedMesh(new T.BoxGeometry(.012,.044,.0062),M.graphite,HARMONIC.Zc);cs.position.y=-.025;rot.add(cs);
  const tmp=new T.Object3D();
  for(let i=0;i<HARMONIC.Zc;i++){const a=i/HARMONIC.Zc*Math.PI*2;tmp.position.set(Math.cos(a)*(r0+dl+.0115),0,-Math.sin(a)*(r0+dl+.0115));tmp.rotation.set(0,a,0);tmp.updateMatrix();cs.setMatrixAt(i,tmp.matrix);}
  mesh(ring(r0+dl+.017,.15,.05,{...cut}),M.graphite,rot,[0,-.025,0]);
  // flexspline cup wall and output
  mesh(ring(.096,.1,.11,{...cut}),M.alu,rot,[0,-.1,0]);
  mesh(ring(.11,.16,.03,{...cut}),M.rod,rot,[0,-.14,0]); // cross-roller bearing
  const out=new T.Group();out.position.y=-.185;rot.add(out);
  mesh(cyl(.14,.03,56),M.joint,out);for(let i=0;i<8;i++){const a=i/8*Math.PI*2;mesh(cyl(.01,.034,10),M.rod,out,[Math.cos(a)*.11,0,Math.sin(a)*.11]);}
  const outMark=mesh(new T.BoxGeometry(.13,.036,.018),M.design[2],out,[.065,0,0]);
  Object.assign(anchors,{enc:[rot,[0,.21,.08]],stator:[rot,[0,.13,.16]],rotor:[rot,[0,.06,.12]],wg:[rot,[0,-.02,.03]],flex:[rot,[0,-.04,.11]],cs:[rot,[0,-.02,.15]],out:[rot,[0,-.2,.13]]});
  // ---- linear: motor + planetary roller screw ----
  const lin=new T.Group();lin.position.set(.3,0,0);lin.rotation.z=-Math.PI/2;root.add(lin);
  mesh(ring(.115,.128,.56,{...cut}),M.alu,lin,[0,.02,0]);
  const coils2=[];for(let i=0;i<16;i++){const a=i/16*Math.PI*2;if(Math.sin(a)>.15)continue;const g=new T.BoxGeometry(.026,.12,.02);g.translate(.095,0,0);g.rotateY(-a);coils2.push(g);}
  mesh(mergeGeometries(coils2),M.copper,lin,[0,.2,0]);
  const screw=new T.Group();lin.add(screw);
  const screwM=mesh(threaded(.032,.56,.026,.006,1),M.rod,screw,[0,.02,0]);
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2;mesh(new T.BoxGeometry(.018,.12,.014),i%2?M.magnet:M.black,screw,[Math.cos(a)*.064,.2,Math.sin(a)*.064],[0,-a,0]);}
  mesh(ring(.034,.054,.12),M.graphite,screw,[0,.2,0]);
  const nut=new T.Group();lin.add(nut);
  mesh(ring(.064,.088,.12,{...cut}),M.joint,nut);
  const rollers=[];const rollerG=threaded(.011,.11,.026,.0035,1);
  const carrier=new T.Group();nut.add(carrier);
  for(let i=0;i<ROLLER.rollers;i++){const a=i/ROLLER.rollers*Math.PI*2,g=new T.Group();g.position.set(Math.cos(a)*.0475,0,Math.sin(a)*.0475);carrier.add(g);mesh(rollerG,M.alu,g);rollers.push(g);}
  const rodOut=mesh(cyl(.04,.4,32,.04,false),M.rod,nut,[0,-.26,0]);
  mesh(cyl(.05,.03,32),M.joint,nut,[0,-.46,0]);
  Object.assign(anchors,{lmotor:[lin,[0,.22,.12]],screw:[lin,[0,.0,.03]],rollers:[nut,[0,0,.06]],nut:[nut,[0,.04,.09]],rod:[nut,[0,-.4,.05]]});
  const homeNut=-.03;nut.position.y=homeNut;
  function update(a){
    rotor.rotation.y=a.wg;enc.rotation.y=a.wg;wg.rotation.y=a.wg;out.rotation.y=a.out;
    // tooth i sits at θ = its place on the flexspline + output rotation; the cam's major axis (at the
    // wave-generator angle) pushes it out to r0 + δ, the minor axis lets it fall back to r0 − δ.
    for(let i=0;i<HARMONIC.Zf;i++){const th=i/HARMONIC.Zf*Math.PI*2+a.out,R=r0+dl*Math.cos(2*(th-a.wg));
      tmp.position.set(Math.cos(th)*R,0,-Math.sin(th)*R);tmp.rotation.set(0,th,0);tmp.updateMatrix();flex.setMatrixAt(i,tmp.matrix);}
    flex.instanceMatrix.needsUpdate=true;
    screw.rotation.y=a.wg;nut.position.y=homeNut-a.travel*LAB_SCALE;carrier.rotation.y=a.orbit;rollers.forEach(r=>r.rotation.y=a.spin);
  }
  const labels={enc:tr('编码器'),stator:tr('定子绕组'),rotor:tr('转子磁钢'),wg:tr('波发生器（椭圆凸轮）'),flex:tr('柔轮外齿'),cs:tr('刚轮内齿（固定）'),out:tr('输出法兰'),lmotor:tr('空心电机'),screw:tr('丝杠'),rollers:tr('行星滚柱'),nut:tr('螺母（随推杆前进）'),rod:tr('输出推杆')};
  function anchorList(){root.updateMatrixWorld(true);return Object.entries(anchors).map(([k,[o,l]])=>({id:k,text:labels[k],pos:o.localToWorld(V(...l))}));}
  return {root,update,anchors:anchorList,parts:{rot,lin}};
}

// ---------------- tendon hand lab ----------------
export function createHandLab(M){
  const root=new T.Group();root.position.set(0,1,0);
  // hand x → world z (the can's axis points at the viewer), fingers → +x, palm faces down onto the can
  const hold=new T.Group();hold.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,0,1),V(-1,0,0),V(0,-1,0)));root.add(hold);
  const hand=createHand(M,'hands');hold.add(hand);
  // forearm stub with the six drive units at the wrist (positions schematic)
  mesh(cyl(.042,.14,32,.037),M.shell,hold,[0,.08,-.006]);
  mesh(cyl(.035,.02,28),M.joint,hold,[0,.008,0]);
  const drives=[];for(let i=0;i<6;i++){const g=new T.Group();g.position.set(-.025+i*.01,.06,-.044-(i%2)*.006);hold.add(g);mesh(cyl(.0055,.06,14),M.alu,g);mesh(cyl(.006,.01,14),M.design[3],g,[0,.03,0]);drives.push(g);}
  // the can, centred where the pure model puts it for the long fingers
  const can=new T.Group();hold.add(can);can.position.set(0,FINGERS[2].base[1]-.003,.0485);can.rotation.z=Math.PI/2;
  mesh(cyl(CAN.R,CAN.h,48),M.can,can);for(const y of [-1,1]){mesh(cyl(CAN.R*.94,.006,48),M.canTop,can,[0,y*(CAN.h/2+.003),0]);mesh(new T.TorusGeometry(CAN.R*.93,.0025,8,48),M.canTop,can,[0,y*(CAN.h/2+.006),0],[Math.PI/2,0,0]);}
  // tendons: one tube per finger, rebuilt each frame along the palm side of the joints
  const tendons=FINGERS.map((f,i)=>{const m=new T.Mesh(new T.BufferGeometry(),M.tendon);hold.add(m);return m;});
  const F=hand.userData.fingers;
  function update(h,{object=true}={}){
    can.visible=object;can.position.z=.0485+(h.approach||0);
    const th={};h.fingers.forEach(f=>th[f.id]=f.th);hand.userData.set({th,opp:h.opp});
    hold.updateMatrixWorld(true);const inv=hold.matrixWorld.clone().invert();
    FINGERS.forEach((f,i)=>{const fi=F[f.id],pts=[];const d=drives[i===0?0:i];pts.push(d.position.clone().add(V(0,.03,0)),d.position.clone().add(V(0,-.02,0)));
      pts.push(V(f.base[0]*.6,-.03,.012));
      fi.links.forEach((j,k)=>{pts.push(j.localToWorld(V(0,0,FINGER_R*.95)).applyMatrix4(inv));pts.push(j.localToWorld(V(0,-f.links[k]*.6,FINGER_R*.9)).applyMatrix4(inv));});
      const tip=fi.links[2].localToWorld(V(0,-f.links[2]*.85,FINGER_R*.6)).applyMatrix4(inv);pts.push(tip);
      tendons[i].geometry.dispose();tendons[i].geometry=new T.TubeGeometry(new T.CatmullRomCurve3(pts),48,.0012,5,false);
      drives[i].children[1].position.y=.03+Math.min(.012,(h.fingers[i].travel||0)*.4);});
  }
  function anchorList(){root.updateMatrixWorld(true);return [
    {id:'tendon',text:tr('金属腱绳'),pos:F.index.links[1].localToWorld(V(0,-.01,FINGER_R))},
    {id:'drive',text:tr('6 个驱动单元（位置示意）'),pos:drives[3].localToWorld(V(0,.02,.006))},
    {id:'thumb',text:tr('拇指：对掌 + 弯曲'),pos:F.thumb.links[1].localToWorld(V(0,-.01,0))},
    {id:'can',text:tr('罐子 Ø66 mm'),pos:can.localToWorld(V(0,CAN.h/2,0))}];}
  return {root,update,hand,anchors:anchorList};
}
