import { tr } from './i18n.js';
import * as T from 'three';
import {canvasTex,rng,V,add,blk,cyl,rod} from './kit.js';
import {grid,foil,range} from './model.js';
import {FLEET,RCS_TYPES,rcsDb,lerp,clamp,TAU} from './data.js';

// ---------- sky and cloud deck (drawn, not photographic) ----------
export function skyTexture(){return canvasTex(16,512,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0e2340');g.addColorStop(.45,'#2f5d8a');g.addColorStop(.72,'#8fb4d0');g.addColorStop(.86,'#d6e2ea');g.addColorStop(1,'#e8eef1');c.fillStyle=g;c.fillRect(0,0,w,h);});}
function cloudTex(){const N=512,r=rng(7);return canvasTex(N,N,(c)=>{c.clearRect(0,0,N,N);
  for(let i=0;i<260;i++){const x=r()*N,y=r()*N,R=10+r()*60,a=.05+r()*.12;for(const [dx,dy] of [[0,0],[N,0],[-N,0],[0,N],[0,-N]]){const g=c.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,R);g.addColorStop(0,`rgba(255,255,255,${a*2})`);g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.beginPath();c.arc(x+dx,y+dy,R,0,TAU);c.fill();}}},true);}
export function createSky(){
  const root=new T.Group(),tex=cloudTex();tex.repeat.set(9,9);
  const deck=new T.Mesh(new T.PlaneGeometry(9000,9000),new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.95,depthWrite:false,color:0xf4f7fa}));deck.rotation.x=-Math.PI/2;deck.position.y=-320;root.add(deck);
  const base=new T.Mesh(new T.PlaneGeometry(9000,9000),new T.MeshBasicMaterial({color:0xb9cad6}));base.rotation.x=-Math.PI/2;base.position.y=-340;root.add(base);
  // a few streaks of air passing the aircraft, to read as motion
  const streakMat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.18,depthWrite:false}),streaks=[],r=rng(3);
  for(let i=0;i<26;i++){const s=new T.Mesh(new T.BoxGeometry(6+r()*10,.015,.015),streakMat);s.userData.seed=[r()*80-40,r()*16-8,r()*24-12];root.add(s);streaks.push(s);}
  function update(time,{visible=true,speed=1}={}){root.visible=visible;tex.offset.x=time*.02*speed;
    for(const s of streaks){const [x,y,z]=s.userData.seed,X=((x-time*90*speed)%80+120)%80-40;s.position.set(X,y,z);}}
  return {root,update};
}

// ---------- radar rig for the stealth mode ----------
export const RIG=Object.freeze({R:27,y:-3,r0:4.5,k:.24});
export const polarR=db=>RIG.r0+RIG.k*clamp(db+45,0,100);
export function createRadarRig(){
  const root=new T.Group(),mat=new T.MeshStandardMaterial({color:0x9aa3aa,metalness:.6,roughness:.4}),dark=new T.MeshStandardMaterial({color:0x30363b,metalness:.4,roughness:.6});
  const floor=new T.Mesh(new T.CircleGeometry(36,96),new T.MeshStandardMaterial({color:0x1b2226,roughness:.95}));floor.rotation.x=-Math.PI/2;floor.position.y=RIG.y-.02;root.add(floor);
  for(const db of [-40,-20,0,20]){const g=new T.RingGeometry(polarR(db)-.03,polarR(db)+.03,128);const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0x5c6c74,transparent:true,opacity:.6}));m.rotation.x=-Math.PI/2;m.position.y=RIG.y;root.add(m);}
  const curveMat=new T.LineBasicMaterial({color:0xffc14a}),curveGeo=new T.BufferGeometry().setFromPoints(Array.from({length:361},()=>V(0,0,0)));const curve=new T.LineLoop(curveGeo,curveMat);curve.position.y=RIG.y+.02;root.add(curve);
  const ghostGeo=new T.BufferGeometry().setFromPoints(Array.from({length:361},()=>V(0,0,0)));const ghost=new T.LineLoop(ghostGeo,new T.LineDashedMaterial({color:0x7fb6d9,dashSize:.4,gapSize:.3}));ghost.position.y=RIG.y+.01;root.add(ghost);
  const emitter=new T.Group();root.add(emitter);cyl(emitter,.2,RIG.y,RIG.y+3.2,dark,0,0,10);const dish=add(emitter,new T.SphereGeometry(1.4,24,12,0,TAU,0,Math.PI/3),mat,[0,RIG.y+3.6,0]);dish.rotation.z=Math.PI/2;
  const beam=new T.Mesh(new T.CylinderGeometry(.05,2.6,1,24,1,true),new T.MeshBasicMaterial({color:0x7fb6d9,transparent:true,opacity:.12,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));root.add(beam);
  const echo=new T.Mesh(new T.CylinderGeometry(.05,.6,1,16,1,true),new T.MeshBasicMaterial({color:0xffc14a,transparent:true,opacity:.0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));root.add(echo);
  const marker=new T.Mesh(new T.SphereGeometry(.28,12,8),new T.MeshBasicMaterial({color:0xffc14a}));root.add(marker);
  let key='';
  function update(pose,type){
    const bay=pose.bayOpen||0,k=type+bay.toFixed(2);
    if(k!==key){key=k;const pa=curveGeo.attributes.position;for(let i=0;i<=360;i++){const a=(i-180)*Math.PI/180,r=polarR(rcsDb(i-180,type,bay));pa.setXYZ(i%361,Math.cos(a)*r,0,Math.sin(a)*r);}pa.needsUpdate=true;
      const pg=ghostGeo.attributes.position;for(let i=0;i<=360;i++){const a=(i-180)*Math.PI/180,r=polarR(rcsDb(i-180,'f15'));pg.setXYZ(i%361,Math.cos(a)*r,0,Math.sin(a)*r);}pg.needsUpdate=true;ghost.computeLineDistances();ghost.visible=type!=='f15';}
    // radar azimuth measured from the nose (+x), positive toward starboard (+z) → world angle −az
    const a=pose.az*Math.PI/180,ex=Math.cos(a)*RIG.R,ez=Math.sin(a)*RIG.R;emitter.position.set(ex,0,ez);emitter.rotation.y=Math.PI-a;
    const from=V(ex,RIG.y+3.6,ez),to=V(0,0,0),d=to.clone().sub(from),L=d.length();
    beam.position.copy(from).addScaledVector(d,.5);beam.scale.set(1,L,1);beam.quaternion.setFromUnitVectors(V(0,-1,0),d.clone().normalize());
    const s=clamp((pose.db+42)/40);echo.position.copy(beam.position);echo.scale.set(.4+2.6*s,L,.4+2.6*s);echo.quaternion.copy(beam.quaternion);echo.material.opacity=.06+.5*s;
    const r=polarR(pose.db);marker.position.set(Math.cos(a)*r,RIG.y+.05,Math.sin(a)*r);
  }
  return {root,update,curve,emitter};
}

// ---------- comparison fleet (simplified, same scale) ----------
// Generic fighter: lofted superellipse body, trapezoid wings and tails, optional canards; only proportions matter.
function generic(spec,color){
  const g=new T.Group(),m={skin:new T.MeshStandardMaterial({color,metalness:.4,roughness:.5,side:T.DoubleSide}),dark:new T.MeshStandardMaterial({color:0x26292c,metalness:.5,roughness:.5,side:T.DoubleSide}),glass:new T.MeshStandardMaterial({color:0x6b5320,metalness:.85,roughness:.1,side:T.DoubleSide})};
  const L=spec.len,N=L/2,W=spec.body,body=x=>{const k=(N-x)/L;const w=W*Math.min(1,Math.sqrt(Math.max(0,k/.28)))*(k>.85?lerp(1,.75,(k-.85)/.15):1);return {w,top:.55*Math.min(1,Math.sqrt(Math.max(0,k/.2))),bot:-.75*Math.min(1,Math.sqrt(Math.max(0,k/.22)))};};
  const rows=range(N,-N+.6,.25).map(x=>{const b=body(x),r=[];for(let j=0;j<32;j++){const a=j/32*TAU,c=Math.cos(a),s=Math.sin(a);r.push([x,(s>=0?b.top:-b.bot)*Math.sign(s)*Math.abs(s)**(2/2.6),b.w*Math.sign(c)*Math.abs(c)**(2/2.6)]);}return r;});
  grid(g,rows,m.skin,{wrap:true});
  const can=[];for(let j=0;j<=16;j++){const a=j/16*Math.PI;can.push(a);}const cx=N-L*.2;grid(g,range(cx+1.3,cx-1.6,.2).map(x=>{const k=1-((x-(cx-.15))/1.45)**2;return can.map(a=>[x,.5+Math.max(.01,k)*.5*Math.sin(a),.42*Math.max(.05,Math.sqrt(Math.max(0,k)))*Math.cos(a)]);}),m.glass);
  const tLE=Math.tan(spec.le*Math.PI/180),tTE=Math.tan(spec.te*Math.PI/180),semi=spec.span/2;
  const trap=(apex,cr,z0,z1,y,le,te,thick,mat,side)=>foil(g,(u,v)=>{const z=lerp(z0,z1,v);const xl=apex-z*le,xt=apex-cr+z*te;return [xl-u*(xl-xt),y,side*z];},[0,1,0],(u,v)=>thick,0,1,0,1,mat,4,4);
  for(const s of [1,-1]){
    trap(spec.apex,spec.cr,W*.8,semi,0,tLE,tTE,.2,m.skin,s);
    if(spec.canard)trap(spec.canard[0],spec.canard[1],W*.85,spec.canard[2],.15,Math.tan(48*Math.PI/180),0,.06,m.skin,s);
    if(spec.stab)trap(spec.stab[0],spec.stab[1],W*.7,spec.stab[2],0,Math.tan(spec.le*Math.PI/180),0,.06,m.skin,s);
    const fz=s*spec.finZ,fc=spec.finCant*Math.PI/180,fh=spec.finH;
    foil(g,(u,v)=>{const x0=spec.finX-v*fh*.9,c=lerp(spec.finC,spec.finC*.4,v),x=x0-u*c,d=v*fh;return [x,.4+d*Math.cos(fc),fz+s*d*Math.sin(fc)];},[0,-Math.sin(fc),s*Math.cos(fc)],()=>.08,0,1,0,1,m.skin,3,3);
  }
  for(const z of spec.nozzles){const n=add(g,new T.CylinderGeometry(.5,.55,1.2,20,1,true),m.dark,[-N+.3,-.15,z]);n.rotation.z=Math.PI/2;}
  g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
  return g;
}
const SPECS={
  f35:{len:15.7,span:10.7,body:1.65,le:34,te:14,apex:2.6,cr:6.4,finZ:1.1,finCant:22,finH:2.3,finX:-3.5,finC:2.8,stab:[-5.2,2.4,3.4],nozzles:[0],color:0x5a5f66},
  j20:{len:20.4,span:13.0,body:1.65,le:48,te:0,apex:3.6,cr:9.6,finZ:1.4,finCant:30,finH:2.0,finX:-6.0,finC:2.8,canard:[5.6,2.4,3.6],nozzles:[.68,-.68],color:0x6a7178},
  su57:{len:20.1,span:14.1,body:2.15,le:42,te:10,apex:3.4,cr:9.0,finZ:1.7,finCant:26,finH:2.3,finX:-5.4,finC:3.0,stab:[-6.4,3.0,4.5],nozzles:[1.15,-1.15],color:0x7d8fa1}
};
export const CMP_GAP=17;
export function createCompare(){
  const root=new T.Group(),list=[];
  ['f35','j20','su57'].forEach((k,i)=>{const g=generic(SPECS[k],SPECS[k].color);g.position.z=-(i+1)*CMP_GAP;root.add(g);list.push({k,g});});
  function anchors(pose){const out=FLEET.map((f,i)=>({text:`${f.title} · ${f.len} m × ${f.span} m${f.est?tr('（估计）'):''}`,pos:V(f.len/2+.5,1.5,-i*CMP_GAP),kind:i===0?'sel':''}));
    if(pose.show[2]>.5)FLEET.forEach((f,i)=>out.push({text:tr(`首飞 {0} · 建造 {1}`, f.first, f.built),pos:V(-f.len/2,1.2,-i*CMP_GAP+3),kind:''}));
    return out;}
  return {root,list,anchors};
}
