import * as T from 'three';
import {V,tube,cylY,canvasTex,starSurface} from './geo.js';
import {add,puff} from './materials.js';
import {ringX,solid,merge,at,cylX} from './machine.js';
import {glowMaterial,fluxLines} from './plasma.js';
import {person} from './hall.js';
import {TAU,REACTIONS,GEO,FLEET,CMP_X,clamp,lerp,smooth,hash,tubeR,coilR,COILS} from './data.js';
const std=(color,o={})=>new T.MeshStandardMaterial({color,roughness:.5,...o});
const line=(pts,color,opacity=1)=>new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));

// ---- large FRC on its own, axis along x; radius 1, half-length 2.1 ----
export function createFRC(){
  const g=new T.Group(),A=1,B=2.1,spin=new T.Group(),body=new T.Group();g.add(spin);spin.add(body);
  const L=fluxLines({azimuths:12,levels:[.1,.35,.65,.92],open:[.45,.8,1.15],zMax:2});
  const cm=new T.LineBasicMaterial({color:0xffd98a,transparent:true,opacity:.75,blending:T.AdditiveBlending,depthWrite:false}),om=new T.LineBasicMaterial({color:0x6fb8ff,transparent:true,opacity:.5,depthWrite:false});
  const closed=new T.LineSegments(L.closed,cm),open=new T.LineSegments(L.open,om);closed.scale.set(B,A,A);open.scale.set(B,A,A);body.add(closed);g.add(open);
  const glow=new T.Mesh(new T.SphereGeometry(1,64,40),glowMaterial());glow.scale.set(B,A,A);body.add(glow);
  // toroidal current: a ring of beads circling at the O-point radius a/√2
  const R0=A/Math.SQRT2,N=60,beads=new T.InstancedMesh(new T.SphereGeometry(.035,12,8),new T.MeshBasicMaterial({color:0x9dfff0}),N*3),m=new T.Matrix4();body.add(beads);beads.frustumCulled=false;
  const ring=new T.Mesh(new T.TorusGeometry(R0,.012,8,90).rotateY(Math.PI/2),new T.MeshBasicMaterial({color:0x58e8d2}));body.add(ring);
  const arrows=new T.Group();body.add(arrows);for(let i=0;i<6;i++){const a=i/6*TAU,c=new T.Mesh(new T.ConeGeometry(.065,.19,16),new T.MeshBasicMaterial({color:0x9dfff0}));c.position.set(0,Math.cos(a)*R0,Math.sin(a)*R0);c.quaternion.setFromUnitVectors(V(0,1,0),V(0,-Math.sin(a),Math.cos(a)));arrows.add(c);}
  // external coils (cut open towards the camera) and the glass tube
  const copper=std(0xc98352,{metalness:.9,roughness:.3}),kap=std(0xc8741a,{metalness:.35,roughness:.3});
  for(let i=0;i<8;i++){const x=-3.15+i*.9;g.add(new T.Mesh(ringX(solid(1.62,1.86,x-.2,x+.2,.03),72,1.2,Math.PI*2-2.75),kap),new T.Mesh(ringX(solid(1.6,1.72,x-.21,x+.21,.01),72,1.19,Math.PI*2-2.73),copper));}
  const glass=new T.Mesh(ringX([[1.45,-4],[1.45,4]],72),new T.MeshStandardMaterial({color:0xbfe3ee,transparent:true,opacity:.08,side:T.DoubleSide,depthWrite:false,roughness:.1}));g.add(glass);
  // β picture: inward arrows = magnetic pressure, outward = plasma pressure
  const press=new T.Group();g.add(press);const pm=new T.MeshBasicMaterial({color:0x6fb8ff,transparent:true}),pp=new T.MeshBasicMaterial({color:0xff8fdc,transparent:true});
  for(const x of [-1.1,0,1.1])for(let i=0;i<8;i++){const a=i/8*TAU+.2,r=A*Math.sqrt(1-(x/B)**2),d=V(0,Math.cos(a),Math.sin(a));for(const [k,mt] of [[1,pm],[-1,pp]]){const c=new T.Group(),sh=new T.Mesh(cylY(.016,.2,8),mt),hd=new T.Mesh(new T.ConeGeometry(.045,.12,14),mt);hd.position.y=-.15*1;hd.rotation.x=Math.PI;c.add(sh,hd);c.userData={k,r,d,x};c.quaternion.setFromUnitVectors(V(0,1,0),d.clone().multiplyScalar(k));press.add(c);}}
  return {g,apply(s,time){const tl=time;spin.rotation.z=s.tilt;spin.rotation.y=s.tilt*.25;const w=.42*s.n2;body.rotation.x=s.n2>0?s.spin*2.4:0;body.scale.set(1,1+w,1-w*.62);
      cm.opacity=.75*s.lines;om.opacity=.5*s.lines;const u=glow.material.uniforms;u.uI.value=.42;u.uT.value=tl;u.uS.value=.8;
      const show=s.current;beads.visible=ring.visible=arrows.visible=show>.01;ring.scale.setScalar(Math.max(.01,show));arrows.scale.setScalar(Math.max(.01,show));arrows.rotation.x=tl*.5;
      for(let i=0;i<N*3;i++){const j=i%3,rr=R0+(j-1)*.14,a=(i/N/3)*TAU*1+tl*(.9-.12*j),x=(hash(i)-.5)*.9;m.makeTranslation(x,Math.cos(a)*rr*show,Math.sin(a)*rr*show);beads.setMatrixAt(i,m);}beads.instanceMatrix.needsUpdate=true;
      press.visible=s.beta>.01;pm.opacity=pp.opacity=s.beta;for(const c of press.children){const {k,r,d,x}=c.userData,o=.22+.05*Math.sin(tl*3)+.25*(1-s.beta);c.position.copy(d).multiplyScalar(r+k*o);c.position.x=x;}},
    anchors:{open:V(-2.6,1.2,0),sep:V(1.3,.82,0),o:V(0,R0,.1),coil:V(2.25,1.9,0),pm:V(0,1.35,0),pp:V(1.15,.45,.2)}};
}

// ---- fuel reactions ----
const PC=0xff7a45,NC=0x9aa7b4;
function nucleus(z,n,r=.15){const g=new T.Group(),k=z+n,P=std(PC,{roughness:.35}),N=std(NC,{roughness:.35}),pos=k===1?[V()]:k===2?[V(-r*.8,0,0),V(r*.8,0,0)]:k===3?[0,1,2].map(i=>V(Math.cos(i*TAU/3)*r*.95,Math.sin(i*TAU/3)*r*.95,0)):[V(1,1,1),V(-1,-1,1),V(-1,1,-1),V(1,-1,-1)].map(v=>v.multiplyScalar(r*.68));
  const geo=new T.SphereGeometry(r,28,20);pos.forEach((p,i)=>{const m=new T.Mesh(geo,i%2===0?(i/2<z?P:N):((i-1)/2<n?N:P));g.add(m);m.position.copy(p);m.castShadow=true;});return g;}
export function createFuel(){
  const g=new T.Group(),tex=puff(),rigs={};
  const field=new T.Group();g.add(field);for(let i=0;i<9;i++){const a=i/9*TAU,r=i%3===0?.6:1.55,y=Math.cos(a)*r,z=Math.sin(a)*r;field.add(line([V(-4.6,y,z),V(4.6,y,z)],0x6fb8ff,.32));for(const x of [-3,0,3]){const c=new T.Mesh(new T.ConeGeometry(.04,.14,10).rotateZ(-Math.PI/2),new T.MeshBasicMaterial({color:0x6fb8ff,transparent:true,opacity:.55}));c.position.set(x,y,z);field.add(c);}}
  const kap=std(0xc8741a,{metalness:.35,roughness:.3}),copper=std(0xc98352,{metalness:.9,roughness:.3});
  for(let i=0;i<6;i++){const x=-3.5+i*1.4;g.add(new T.Mesh(ringX(solid(2.15,2.42,x-.26,x+.26,.03),80,1.2,Math.PI*2-2.75),kap),new T.Mesh(ringX(solid(2.12,2.24,x-.27,x+.27,.01),80,1.19,Math.PI*2-2.73),copper));}
  for(const [k,R] of Object.entries(REACTIONS)){const r=new T.Group();g.add(r);const rows=R.branches.map((list,b)=>{const y=R.branches.length>1?(b?-.95:.95):0,row=new T.Group();row.position.y=y;r.add(row);
      const a=nucleus(R.a[1],R.a[2]),c=nucleus(R.b[1],R.b[2]);row.add(a,c);const sp=new T.Sprite(new T.SpriteMaterial({map:tex,color:0xfff2c8,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));row.add(sp);
      const outs=list.map(([name,z,n,E,held],i)=>{const o=nucleus(z,n,.14);row.add(o);const s=i?1:-1,m=z+n,v=Math.sqrt(E/m)*.75,rho=held?clamp(Math.sqrt(2*m*E)/z*.055,.12,.34):0,pts=[];
        if(held)for(let q=0;q<=260;q++){const t=q/260,ph=t*TAU*6.5;pts.push(V(s*t*(2.1+v),rho*Math.sin(ph),rho*(Math.cos(ph)-1)));}
        else for(let q=0;q<=60;q++){const t=q/60;pts.push(V(t*1.5*1.3,t*(b===0?3.4:-3.4),t*.5));}
        const tr=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:held?0xffc06a:0x9effc9,transparent:true,opacity:.95}));row.add(tr);return {name,z,n,E,held,o,tr,pts};});
      return {row,a,c,sp,outs,y};});rigs[k]={g:r,rows};}
  return {g,rigs,apply(s,time){for(const [k,r] of Object.entries(rigs)){r.g.visible=k===s.kind;if(k!==s.kind)continue;for(const w of r.rows){const d=lerp(2.6,.14,s.approach*s.approach),pre=s.u<.31;w.a.visible=w.c.visible=pre;w.a.position.x=-d;w.c.position.x=d;w.a.rotation.set(time*.7,time,0);w.c.rotation.set(time,-time*.6,.4);
        w.sp.material.opacity=s.flash;w.sp.scale.setScalar(.6+2.4*s.flash);for(const o of w.outs){o.o.visible=o.tr.visible=!pre;const i=Math.min(o.pts.length-1,Math.floor(s.out*(o.pts.length-1)));o.o.position.copy(o.pts[i]);o.o.rotation.set(time*2,time,0);o.tr.geometry.setDrawRange(0,i+1);}}}},
    label(k){const r=rigs[k];return r.rows.flatMap((w,b)=>w.outs.map((o,i)=>({id:`${k}${b}${i}`,o,pos:o.o.position.clone().add(V(.1,w.y+.28,0))})));}};
}

// ---- same-scale line-up ----
const clay=(c)=>std(c,{roughness:.62,metalness:.15});
function dCoil(R,a,h,r){const pts=[];for(let i=0;i<48;i++){const t=i/48*TAU,tr=.35;pts.push(V(R+a*Math.cos(t+tr*Math.sin(t)),h*Math.sin(t),0));}return new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),64,r,8,true);}
const around=(geo,n,m,g)=>{const I=new T.InstancedMesh(geo,m,n),M=new T.Matrix4();for(let i=0;i<n;i++)I.setMatrixAt(i,M.makeRotationY(i/n*TAU));I.castShadow=I.receiveShadow=true;I.frustumCulled=false;g.add(I);return I;};
function torus(R,a,h,arc=TAU){const pts=[];for(let i=0;i<=40;i++){const t=i/40*TAU;pts.push(new T.Vector2(R+a*Math.cos(t+.35*Math.sin(t)),h*Math.sin(t)));}return new T.LatheGeometry(pts,90,0,arc);}
export function createLineup(){
  const g=new T.Group(),slots={},glow=()=>new T.MeshBasicMaterial({color:0xff6fd6,transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false});
  const mk=id=>{const s=new T.Group();s.position.x=CMP_X[id];g.add(s);slots[id]=s;return s;};
  {const s=mk('trenta');s.position.z=-7;const k=15/19,c=clay(0xc07a34),M=new T.Matrix4(),I=new T.InstancedMesh(ringX(solid(1,1.22,-.27,.27,.02),40),c,COILS.length);COILS.forEach((q,i)=>I.setMatrixAt(i,M.compose(V(q.x*k,1.6,0),new T.Quaternion(),V(q.pitch*k,q.r*k,q.r*k))));I.castShadow=true;I.frustumCulled=false;s.add(I);
    for(const d of [1,-1]){const m=new T.Mesh(cylX(.5,1.9,40),clay(0xb9bfc2));m.position.set(d*6.5,1.6,0);m.castShadow=true;s.add(m);}const b=[];for(const x of [-5,-2.5,0,2.5,5])for(const z of [-.35,.35])b.push(at(new T.BoxGeometry(.1,1.2,.1),x,.6,z));b.push(at(new T.BoxGeometry(11,.12,.1),0,1.15,.35),at(new T.BoxGeometry(11,.12,.1),0,1.15,-.35));const m=new T.Mesh(merge(b),clay(0x5d6b74));m.castShadow=true;s.add(m);}
  {const s=mk('polaris');s.position.z=2.5;}   // the detailed machine itself is moved here by the world
  {const s=mk('w7x'),cy=2.6,M=clay(0xb9c2c7),pts=[],plasma=[];const ax=u=>{const r=5.5+.35*Math.cos(5*u);return V(r*Math.cos(u),cy+.0,r*Math.sin(u));};
    for(let i=0;i<50;i++){const u=(i+.5)/50*TAU,c=ax(u),e1=V(Math.cos(u),0,Math.sin(u)),e2=V(0,1,0),tn=V(-Math.sin(u),0,Math.cos(u)),p=[];for(let j=0;j<28;j++){const t=j/28*TAU,k=1.35*(1+.16*Math.cos(2*t-5*u)+.09*Math.cos(3*t+5*u));p.push(c.clone().addScaledVector(e1,k*Math.cos(t)).addScaledVector(e2,k*Math.sin(t)).addScaledVector(tn,.16*Math.sin(3*t+5*u)));}pts.push(new T.TubeGeometry(new T.CatmullRomCurve3(p,true),48,.13,6,true));}
    const m=new T.Mesh(merge(pts),M);m.castShadow=true;s.add(m);const pos=[],idx=[],nu=150,nv=20;for(let i=0;i<=nu;i++){const u=i/nu*TAU,c=ax(u),e1=V(Math.cos(u),0,Math.sin(u));for(let j=0;j<=nv;j++){const t=j/nv*TAU,tw=2.5*u,a=.72,b=.4,x=a*Math.cos(t),y=b*Math.sin(t),q=c.clone().addScaledVector(e1,x*Math.cos(tw)-y*Math.sin(tw));q.y+=x*Math.sin(tw)+y*Math.cos(tw);pos.push(q.x,q.y,q.z);}}for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j;idx.push(a,a+1,a+nv+1,a+1,a+nv+2,a+nv+1);}const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(pos,3));pg.setIndex(idx);s.add(new T.Mesh(pg,glow()));
    const base=new T.Mesh(ringY(4.2,6.9,.0,.35),clay(0x67737a));base.receiveShadow=true;s.add(base);const lg=[];for(let i=0;i<10;i++){const a=i/10*TAU;lg.push(at(cylY(.14,1.1,10),Math.cos(a)*5.5,.8,Math.sin(a)*5.5));}s.add(new T.Mesh(merge(lg),clay(0x67737a)));}
  {const s=mk('jet'),cy=5.6;const tk=new T.Group();tk.position.y=cy;s.add(tk);around(dCoil(2.96,2.0,2.95,.2),32,clay(0xbac1c4),tk);tk.add(new T.Mesh(torus(2.96,1.2,1.9),glow()));
    const b=[];b.push(at(cylY(.95,10.4,28),0,cy-.1,0));for(let i=0;i<8;i++){const a=i/8*TAU;b.push(at(new T.BoxGeometry(6.3,1.1,1.0),3.9,cy+4.9,0).rotateY(a),at(new T.BoxGeometry(6.3,1.1,1.0),3.9,.9,0).rotateY(a),at(new T.BoxGeometry(1.1,9.6,1.0),6.6,cy-.1,0).rotateY(a));}const m=new T.Mesh(merge(b),clay(0xc8622e));m.castShadow=true;s.add(m);}
  {const s=mk('iter'),cy=14.2;const tk=new T.Group();tk.position.y=cy;s.add(tk);around(dCoil(6.2,4.1,6.3,.5),18,clay(0xaab4b9),tk);tk.add(new T.Mesh(torus(6.2,2.0,3.7),glow()));const b=[at(cylY(2.0,13,32),0,cy,0)];for(const [r,y] of [[4,7.6],[8.4,6.6],[11.9,3.2],[11.9,-2.3],[8.4,-6.8],[4.2,-7.6]])b.push(new T.TorusGeometry(r,.5,10,80).rotateX(Math.PI/2).translate(0,cy+y,0));const m=new T.Mesh(merge(b),clay(0xb8773f));m.castShadow=true;s.add(m);
    const cr=new T.Mesh(cylY(14.4,28,72),new T.MeshStandardMaterial({color:0xaec4cf,transparent:true,opacity:.13,side:T.DoubleSide,depthWrite:false,roughness:.4}));cr.position.y=14.2;s.add(cr);for(const y of [.3,14.2,28.2]){const r=new T.Mesh(new T.TorusGeometry(14.4,.08,8,96).rotateX(Math.PI/2),clay(0x9fb0b8));r.position.y=y;s.add(r);}}
  const people=[];for(const [x,z] of [[-11.5,4],[-9.5,-5.5],[12.2,4.5],[30.5,5],[50,6]]){const p=person(1.8,0xd8a12a);p.position.set(x,0,z);g.add(p);people.push(p);}
  return {g,slots,people};
}
function ringY(r0,r1,y0,y1){return new T.LatheGeometry([[r0,y0],[r1,y0],[r1,y1],[r0,y1],[r0,y0]].map(q=>new T.Vector2(...q)),90);}
