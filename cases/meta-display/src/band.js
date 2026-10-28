import * as T from 'three';
import {BAND,PODS,ellipseAt,wristPerimeter,PUBLIC} from './data.js';
import {V,mesh,bake,loft,roundedBox,cylY,highlighter} from './geo.js';
import {bandMaterials} from './materials.js';

// Strap centre-line offset (mm outward from the skin ellipse): it rides over the capsule at the top.
const CAP_IN=BAND.pill.proud,CAP_H=6.4;
export function strapOffset(u){const L=wristPerimeter(),s=Math.abs(((u+.5)%1)-.5)*L,half=BAND.capsule.len/2;
  const k=s<half?1:s<half+9?1-((s-half)/9)**2*(3-2*(s-half)/9):0;return CAP_IN+BAND.thick/2+k*(CAP_H);}

export function createBand({color='sand'}={}){
  const M=bandMaterials(color),root=new T.Group(),groups=[],hi=highlighter(),podMeshes=[];
  const grp=(sys,off=[0,0,0],k='explode')=>{const g=new T.Group();g.userData={system:sys,offset:V(...off),k};root.add(g);groups.push(g);return g;};
  const add=(geo,mat,g,o={})=>mesh(geo,mat,g,{...o,sys:g.userData.system});
  const at=(u,off)=>{const e=ellipseAt(u,off);return [e.p[0],e.p[1],0];};
  const normal=u=>{const e=ellipseAt(u);return [e.n[0],e.n[1],0];};

  // 09 strap: closed woven loop, plus the tail that folds back outside from the keeper (photo)
  const strap=grp('strap');
  {const n=192,path=[],ups=[];for(let i=0;i<n;i++){const u=i/n;path.push(at(u,strapOffset(u)));ups.push(normal(u));}
    add(loft(path,()=>({w:BAND.width,h:BAND.thick,p:7}),{closed:true,up:k=>ups[k],ring:36}),M.strap,strap,{keep:true});
    const a=BAND.keeper.at,b=a+BAND.tail,tp=[],tu=[];for(let i=0;i<=40;i++){const u=lerpU(a-.012,b,i/40);tp.push(at(u,strapOffset(u)+BAND.thick*.98));tu.push(normal(u));}
    add(loft(tp,(k,u)=>({w:BAND.width-.6,h:BAND.thick*.9,p:7}),{up:k=>tu[k],ring:36}),M.strap,strap,{keep:true});}
  // 10 capsule: curved module on the back of the wrist; inner face with the status light and charging pads
  const capsule=grp('capsule',[0,16,0]),half=BAND.capsule.len/2/wristPerimeter();
  {const path=[],ups=[];for(let i=0;i<=24;i++){const u=-half+2*half*i/24;path.push(at(u,CAP_IN+CAP_H/2));ups.push(normal(u));}
    add(loft(path,()=>({w:BAND.capsule.w,h:CAP_H,p:5}),{up:k=>ups[k],ring:36}),M.capsule,capsule,{keep:true});
    const ind=new T.CapsuleGeometry(.9,4.5,4,10);ind.rotateZ(Math.PI/2);add(ind,M.indicator,capsule,{p:at(0,CAP_IN-.1),keep:true});
    for(const z of [-4,4])add(cylY(1.2,.4,16),M.gold,capsule,{p:[...at(.02,CAP_IN-.05).slice(0,2),z]});}
  const inner={};
  {const g=grp('capsule',[0,30,0]);inner.pcb=g;const c=at(0,CAP_IN+1.6);add(new T.BoxGeometry(30,.8,24),M.pcb,g,{p:c});
    add(new T.BoxGeometry(6,.9,6),M.mcu,g,{p:[c[0]-6,c[1]+.8,3]});add(new T.BoxGeometry(3.2,.8,3.2),M.imu,g,{p:[c[0]+3,c[1]+.8,6]});add(new T.BoxGeometry(5,.8,5),M.afe,g,{p:[c[0]+7,c[1]+.8,-5]});
    for(let i=0;i<10;i++)add(new T.BoxGeometry(.8,.5,1.2),M.cell,g,{p:[c[0]-12+i*2.4,c[1]+.6,-9]});
    add(new T.TorusGeometry(5,.25,6,32,Math.PI*1.4),M.antenna,g,{p:[c[0]-8,c[1]+.6,-4],r:[Math.PI/2,0,0]});bake(g);}
  {const g=grp('capsule',[0,44,0]);inner.cell=g;const c=at(0,CAP_IN+4);add(roundedBox(24,3.4,16,1),M.cellWrap,g,{p:c});add(new T.BoxGeometry(5,.5,3),M.cell,g,{p:[c[0]+13,c[1],0]});bake(g);}
  {const g=grp('capsule',[0,56,0]);inner.motor=g;const c=at(0,CAP_IN+5.8);add(cylY(4,2.4,32),M.motor,g,{p:[c[0]+9,c[1],-7]});add(new T.BoxGeometry(14,.2,5),M.flex,g,{p:[c[0]-5,c[1],8]});bake(g);}
  // 11 sixteen electrode bars (each: two sensing ends 20 mm apart + a reference) and the flex that links them
  const pods=[];
  for(const P of PODS){const g=grp('pods',[-P.n[0]*7,-P.n[1]*7,0],'pods');const geo=new T.CapsuleGeometry(BAND.pill.r,BAND.pill.len-2*BAND.pill.r,8,20);geo.rotateX(Math.PI/2);
    const m=add(geo,M.pod.clone(),g,{p:at(P.u,CAP_IN),keep:true});m.scale.set(1,1,1);const ang=Math.atan2(P.n[1],P.n[0]);m.rotation.z=ang;m.scale.x=.55;m.userData.dynamic=true;
    m.geometry.attributes.uv&&remapPodUV(m.geometry);podMeshes.push(m);pods.push(g);}
  {const g=grp('pods',[0,0,0],'pods'),path=[],ups=[];for(let i=0;i<96;i++){const u=i/96;path.push(at(u,strapOffset(u)));ups.push(normal(u));}
    add(loft(path,()=>({w:5,h:.25,p:2}),{closed:true,up:k=>ups[k],ring:10}),M.flex,g,{keep:true});}
  // 12 keeper loop round both layers, and the charger puck
  const clasp=grp('clasp',[22,10,0]);
  {const u=BAND.keeper.at,c=at(u,strapOffset(u)+BAND.thick*.5),n=normal(u),a=Math.atan2(n[1],n[0]),k=BAND.keeper;
    const ring=new T.Group();ring.position.set(...c);ring.rotation.z=a;clasp.add(ring);
    for(const [x,z,w,d] of [[k.h/2,0,k.t,k.w],[-k.h/2,0,k.t,k.w],[0,k.w/2,k.h+k.t,k.t],[0,-k.w/2,k.h+k.t,k.t]])mesh(roundedBox(w,k.t*1.4,d,.8),M.keeper,ring,{p:[x,0,z],sys:'clasp'});
    const ch=grp('clasp',[0,-18,0]);inner.charger=ch;ch.visible=false;add(cylY(7,4,40),M.capsule,ch,{p:[...at(0,-2).slice(0,2),0]});}
  root.scale.setScalar(.001);
  const homes=groups.map(g=>g.position.clone());
  function update({explode=0,pods:pk=0,open=0}={}){groups.forEach((g,i)=>{const k=g.userData.k==='pods'?pk:explode;g.position.copy(homes[i]).addScaledVector(g.userData.offset,k);});
    for(const [key,f] of [['pcb',1],['cell',1],['motor',1]])inner[key].position.y=homes[groups.indexOf(inner[key])].y+inner[key].userData.offset.y*open;}
  // Per-channel glow (0–1) and the haptic buzz on the capsule.
  function glow(arr){podMeshes.forEach((m,i)=>{m.material.emissiveIntensity=(arr?.[i]||0)*1.6;});}
  function haptic(k){M.indicator.emissiveIntensity=k*2.4;M.indicator.emissive.set(k>0?0x9fe7ff:0xffffff);}
  const all=()=>{const out=[];root.traverse(o=>{if(o.isMesh&&o.userData.system)out.push(o);});return out;};
  function select(key){for(const m of all()){const base=m.userData.base||(m.userData.base=m.material);m.material=key&&m.userData.system===key?hi(base):base;}}
  const plane=new T.Plane(V(0,0,-1),0);
  function setCut(on){const mats=new Set([...Object.values(M),...podMeshes.map(m=>m.material)]);for(const m of mats){m.clippingPlanes=on?[plane]:[];m.needsUpdate=true;}placePlane();}
  function placePlane(){root.updateMatrixWorld(true);const p=root.localToWorld(V(0,0,0)),q=root.localToWorld(V(0,0,1));plane.setFromNormalAndCoplanarPoint(p.clone().sub(q).normalize(),p);}
  function anchor(key){const b=new T.Box3();root.updateMatrixWorld(true);for(const m of all())if(m.userData.system===key)b.expandByObject(m);const c=b.getCenter(V());if(key==='capsule')c.y=b.max.y;else if(key==='pods')c.y=b.min.y;else c.x=b.max.x;return c;}
  return {root,M,groups,update,glow,haptic,select,setCut,placePlane,anchor,podMeshes,inner,all};
}
const lerpU=(a,b,t)=>a+(b-a)*t;
// Capsule UVs run around the bar; map u along the bar's length so the metal/dark bands sit across it.
function remapPodUV(g){const p=g.attributes.position,uv=g.attributes.uv,L=BAND.pill.len;for(let i=0;i<p.count;i++)uv.setXY(i,(p.getZ(i)+L/2)/L,.5+Math.atan2(p.getY(i),p.getX(i))/(2*Math.PI));uv.needsUpdate=true;}
