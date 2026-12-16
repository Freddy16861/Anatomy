import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {V,canvasTex,cylY,lathe,roundedBox,tube,loft} from './geo.js';
import {mat,add,CUT} from './materials.js';
import {GEO,AXIS_Y,COILS,tubeR,coilR,coilX,endShift,EXPLODE,TAU,lerp,hash,coilField,clamp} from './data.js';

export const merge=list=>mergeGeometries(list.map(g=>{const f=g.index?g.toNonIndexed():g;for(const k of Object.keys(f.attributes))if(!['position','normal','uv'].includes(k))f.deleteAttribute(k);return f;}));
// Lathe about the x axis; profile [r, x] with ascending x on the outside and a closed loop for solid rings.
// Every profile segment is its own lathe strip, so edges stay crisp and there is no shading seam.
export const ringX=(profile,seg=64,a0=0,a=TAU)=>merge(profile.slice(1).map((q,i)=>new T.LatheGeometry([new T.Vector2(...profile[i]),new T.Vector2(...q)],seg,a0,a))).rotateZ(-Math.PI/2);
const smoothX=(profile,seg=64)=>new T.LatheGeometry(profile.map(q=>new T.Vector2(...q)),seg).rotateZ(-Math.PI/2);
export const solid=(r0,r1,x0,x1,b=.0)=>[[r0,x0+b],[r0+b,x0],[r1-b,x0],[r1,x0+b],[r1,x1-b],[r1-b,x1],[r0+b,x1],[r0,x1-b],[r0,x0+b]].map(([r,x])=>[r,x]);
export const at=(g,x,y,z)=>g.translate(x,y,z);
export const around=(n,r,make,phase=0)=>{const out=[];for(let i=0;i<n;i++){const a=phase+i/n*TAU;out.push(make(i,a).translate(0,Math.cos(a)*r,Math.sin(a)*r));}return out;};
export const cylX=(r,h,seg=16,r2=r)=>cylY(r,h,seg,r2).rotateZ(-Math.PI/2);
// Ribbed stand-off insulator between coil plates, as in the photo looking down the bore.
const ribbed=(r,h)=>{const pr=[[0,-h/2]];for(let i=0;i<=10;i++){const y=-h/2+h*i/10;pr.push([r*(i%2?1:.78),y]);}pr.push([0,h/2]);return lathe(pr,10).rotateZ(-Math.PI/2);};
export function hose(points,r,n=110,ribs=70){const c=new T.CatmullRomCurve3(points.map(p=>V(...p)),false,'catmullrom',.5),ps=c.getPoints(n);return loft(ps,(k,u)=>{const d=2*r*(1+.1*Math.sin(u*ribs*TAU));return {w:d,h:d,p:2};},{ring:10,up:k=>{const a=ps[Math.max(0,k-1)],b=ps[Math.min(n,k+1)],t=b.clone().sub(a).normalize();return Math.abs(t.y)>.9?[1,0,0]:[0,1,0];}});}

// Unit coil parts per section: bore radius 1 (scaled by r in y/z) and unit pitch along x.
function coilParts(sec){const heavy=sec==='comp',tau=heavy?.72:.14,f=heavy?.8:.5,plate=1+tau+(heavy?.2:.2),P={};const w=f/2;
  P.kapton=ringX(solid(1.0,1+tau*.96,-w,w,heavy?.06:.03),72);
  P.copper=merge([ringX(solid(1.005,1+tau*.5,-w*1.03,w*1.03,.01),72,.3,.5),ringX(solid(1.005,1+tau*.5,-w*1.03,w*1.03,.01),72,Math.PI+.3,.5),
    at(new T.BoxGeometry(f*.55,.36,.16),0,1+tau+.1,.12),at(new T.BoxGeometry(f*.55,.36,.16),0,1+tau+.1,-.12),at(new T.BoxGeometry(f*.55,.36,.16),0,-1-tau-.1,.12),at(new T.BoxGeometry(f*.55,.36,.16),0,-1-tau-.1,-.12)]);
  P.pad=merge([0,1,2,3].map(i=>ringX(solid(.985,1+tau*1.03,-w*1.06,w*1.06,.01),14,i*TAU/4+.62,.26)));
  P.g10=merge([ringX(solid(1.03+tau*.25,plate,.5-.07,.5+.05),8),...around(8,plate-.09,()=>at(ribbed(.06,.78),0,0,0),TAU/16)]);
  P.steel=merge([...around(8,plate-.09,()=>at(cylX(.022,1,8),0,0,0),TAU/16),...around(8,plate-.09,()=>at(cylX(.042,.1,6),.6,0,0),TAU/16),...(heavy?[ringX(solid(1+tau*.97,1+tau+.07,-w*.9,w*.9,.02),72)]:[])]);
  return P;}

export function createMachine(){
  const root=new T.Group();root.position.y=AXIS_Y;const pick=[];const reg=(m,sys)=>{m.userData.system=sys;m.castShadow=m.receiveShadow=true;pick.push(m);return m;};
  const mesh=(g,key,sys,parent)=>{const m=reg(new T.Mesh(g,mat(key,sys)),sys);parent.add(m);return m;};
  // ---- coils: instanced per section and part ----
  const insts=[],M4=new T.Matrix4();const coilsG=new T.Group();root.add(coilsG);
  for(const sec of ['form','accel','comp']){const list=COILS.filter(c=>c.sec===sec),P=coilParts(sec);
    for(const [k,g] of Object.entries(P)){const m=reg(new T.InstancedMesh(g,mat(k==='g10'?'g10':k,sec),list.length),sec);m.frustumCulled=false;coilsG.add(m);insts.push({m,list});}}
  // additive ring that lights a coil while it carries current
  const glowG=ringX([[.965,-.34],[.965,.34]],64),glow=new T.InstancedMesh(glowG,add(0xffffff,.9,true),COILS.length);glow.frustumCulled=false;glow.instanceColor=new T.InstancedBufferAttribute(new Float32Array(COILS.length*3),3);coilsG.add(glow);
  const glowO=new T.InstancedMesh(ringX([[1.01,-.36],[1.0,.36]],64),glow.material,COILS.length);glowO.frustumCulled=false;glowO.instanceColor=glow.instanceColor;coilsG.add(glowO);
  // ---- feeds: G10 terminal block + copper bus + coax bundle, top ones go back, bottom ones go to the front tray ----
  const feedTop=new T.Group(),feedBot=new T.Group();root.add(feedTop,feedBot);const feeds=[];
  const bundle=(dir,R)=>{const out=[],n=6;for(let i=0;i<n;i++){const o=(i-(n-1)/2)*.026,j=hash(i+3)*.05,x=o*1.15;
      out.push(dir>0?tube([[x*.6,R+.33,-.05],[x,R+.52,-.16-j],[x*1.2,R+.50+j,-.62],[x*1.3,R+.05,-1.12-j],[x*1.3,-.9,-1.34-j*.8+o],[x*1.3,-1.62,-1.45+o]],.0125,26,6)
        :tube([[x*.6,-R-.33,.05],[x,-R-.5,.14+j],[x*1.2,-R-.66-j,.5],[x*1.3,-1.34,.95+j],[x*1.3,-1.62,1.25+o]],.0125,20,6));}return merge(out);};
  for(const sec of ['form','accel','comp']){const list=COILS.filter(c=>c.sec===sec),R0=sec==='comp'?coilR(0)+.17:sec==='form'?coilR(5)+.055:coilR(3.4)+.06;
    for(const [g,dir] of [[feedTop,1],[feedBot,-1]]){
      const parts=[['g10d',merge([at(roundedBox(.11,.2,.34,.012),0,dir*(R0+.2),0),at(roundedBox(.13,.05,.42,.01),0,dir*(R0+.32),0)])],
        ['copper',merge([at(new T.BoxGeometry(.03,.24,.1),-.03,dir*(R0+.24),.11),at(new T.BoxGeometry(.03,.24,.1),.03,dir*(R0+.24),-.11)])],
        ['steel',merge([-.13,-.05,.05,.13].flatMap(z=>[at(cylY(.011,.03,6),-.035,dir*(R0+.355),z),at(cylY(.011,.03,6),.035,dir*(R0+.355),z)]))],
        ['black',bundle(dir,R0)]];
      for(const [k,geo] of parts){const m=reg(new T.InstancedMesh(geo,mat(k,'feed'),list.length),'feed');m.frustumCulled=false;g.add(m);feeds.push({m,list,R0});}}}
  // ---- quartz tube ----
  const tubeG=new T.Group();root.add(tubeG);const qp=[],N=80,X1=GEO.form+.05;for(let i=0;i<=N;i++){const x=lerp(-X1,X1,i/N);qp.push([tubeR(x)+GEO.wall,x]);}for(let i=N;i>=0;i--){const x=lerp(-X1,X1,i/N);qp.push([tubeR(x),x]);}qp.push(qp[0]);
  const quartz=new T.MeshPhysicalMaterial({color:0xcfe4ea,roughness:.06,metalness:0,transparent:true,opacity:.2,side:T.DoubleSide,depthWrite:false,clearcoat:1,envMapIntensity:1.6});
  const quartzRim=new T.MeshStandardMaterial({color:0xbfe3ee,emissive:0x5fb4cc,emissiveIntensity:.25,roughness:.2,transparent:true,opacity:.85,side:T.DoubleSide});
  quartz.clippingPlanes=[CUT.plane];quartzRim.clippingPlanes=[CUT.plane];
  const q=reg(new T.Mesh(smoothX(qp,64),quartz),'tube');q.castShadow=false;q.renderOrder=3;tubeG.add(q);
  for(const x of [-X1,-GEO.accel,-GEO.comp,GEO.comp,GEO.accel,X1]){const r=tubeR(x),c=reg(new T.Mesh(ringX(solid(r-.002,r+GEO.wall+.004,x-.012,x+.012),64),quartzRim),'tube');c.castShadow=false;tubeG.add(c);}
  // edge strips that make the cut tube wall readable in the section view
  const wallEdge=new T.Group();tubeG.add(wallEdge);for(const s of [1,-1]){const sh=[];for(let i=0;i<=N;i++){const x=lerp(-X1,X1,i/N);sh.push([x,tubeR(x)]);}const pos=[],idx=[];sh.forEach(([x,r],i)=>{pos.push(x,s*r,.001,x,s*(r+GEO.wall),.001);if(i<sh.length-1){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();wallEdge.add(new T.Mesh(g,new T.MeshBasicMaterial({color:0x9fd9e8,side:T.DoubleSide})));}

  // ---- end assemblies ----
  const ends=[1,-1].map(side=>{const pivot=new T.Group(),g=new T.Group();pivot.add(g);g.rotation.y=side>0?0:Math.PI;root.add(pivot);const E=(geo,key,sys='end')=>mesh(geo,key,sys,g),R=GEO.chamberR,rt=tubeR(7)+GEO.wall;
    // adapter from the quartz tube to the steel chamber
    E(ringX([[rt+.005,7.02],[rt+.11,7.02],[rt+.11,7.09],[rt+.045,7.09],[R,7.22],[R,7.26],[R-.018,7.26],[rt+.02,7.11],[rt+.005,7.11],[rt+.005,7.02]],72),'brushed');
    E(ringX(solid(R-.018,R,7.24,9.4),72),'brushed');
    for(const x of [7.3,8.28,9.33])E(ringX(solid(R-.004,R+.075,x-.03,x+.03,.004),72),'steel');
    E(merge([7.3,8.28,9.33].flatMap(x=>around(28,R+.045,()=>at(cylX(.013,.1,6),x,0,0)))),'dark');
    // divertor: nested conical target plates and a ring baffle inside the chamber
    E(merge([0,1,2].map(i=>ringX([[.30+i*.07,7.75+i*.34],[.50+i*.02,7.95+i*.34],[.51+i*.02,7.94+i*.34],[.31+i*.07,7.74+i*.34],[.30+i*.07,7.75+i*.34]],56))),'tungsten');
    E(merge([0,1,2].flatMap(i=>around(4,.55,()=>at(cylX(.012,.16,6),7.9+i*.34,0,0),i))),'steel');
    // radial ports: pumps below, blank flanges and a gauge tree above
    const radial=(x,a,len,r,key='brushed')=>{const c=merge([at(cylY(r,len,28),0,R+len/2-.03,0),at(cylY(r+.045,.035,28),0,R+len-.04,0),at(cylY(r+.045,.035,28),0,R+len,0)]).rotateX(a).translate(x,0,0);E(c,key);E(merge(Array.from({length:12},(_,i)=>at(cylY(.009,.09,6),Math.cos(i/12*TAU)*(r+.025),R+len-.02,Math.sin(i/12*TAU)*(r+.025)))).rotateX(a).translate(x,0,0),'dark');};
    radial(7.8,Math.PI,.16,.17);radial(8.8,Math.PI,.16,.17);radial(7.8,0,.14,.12);radial(8.8,.7,.16,.14);radial(7.8,-Math.PI/2,.16,.15);radial(8.8,-Math.PI/2,.16,.12);radial(8.3+.5,Math.PI/2,.14,.12);radial(7.75,Math.PI/2,.14,.15);
    for(const x of [7.8,8.8]){E(merge([at(cylY(.16,.36,28),x,-R-.34,0),...[0,1,2,3,4].map(i=>at(cylY(.175,.012,28),x,-R-.22-i*.055,0))]),'dark','ports');E(at(cylY(.12,.14,24),x,-R-.58,0),'brushed','ports');}
    // end plate with the big window, clamp blocks and twelve small flanges (photos)
    const pr=GEO.plateR,wr=GEO.windowR;E(ringX(solid(wr+.0,pr,9.40,9.46,.006),80),'brushed');
    E(ringX(solid(wr,wr+.055,9.455,9.485,.004),64),'steel');E(merge(around(12,wr+.04,(i,a)=>new T.BoxGeometry(.035,.045,.03).rotateX(a).translate(9.49,0,0))),'black');
    E(merge([...around(32,pr-.03,()=>at(cylX(.012,.03,6),9.47,0,0))]),'dark');
    E(merge([at(cylY(.012,.34,8).rotateX(Math.PI/2),9.52,wr+.12,0),at(cylX(.01,.07,6),9.49,wr+.12,.16),at(cylX(.01,.07,6),9.49,wr+.12,-.16)]),'steel');
    const winMat=new T.MeshPhysicalMaterial({color:0xdde6ee,roughness:.05,transparent:true,opacity:.35,emissive:0xff86ff,emissiveIntensity:0,emissiveMap:canvasTex(8,256,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);for(const [o,q] of [[0,'#fff'],[.12,'#d9c2d9'],[.3,'#5c3a5c'],[.5,'#3a203a'],[.7,'#5c3a5c'],[.88,'#d9c2d9'],[1,'#fff']])g.addColorStop(o,q);c.fillStyle=g;c.fillRect(0,0,w,h);}),clippingPlanes:[CUT.plane],side:T.DoubleSide});
    const win=reg(new T.Mesh(ringX([[0,9.452],[wr+.01,9.452],[wr+.01,9.462],[0,9.462]],48),winMat),'end');win.castShadow=false;g.add(win);
    const rp=.555,st=[],ce=[],dk=[],small=[];
    for(let i=0;i<GEO.ports;i++){const a=(i+.5)/GEO.ports*TAU,y=Math.cos(a)*rp,z=Math.sin(a)*rp,k=i%4,pt=(geo)=>geo.translate(0,y,z);
      st.push(pt(at(cylX(.062,.03,24),9.475,0,0)));ce.push(pt(ringX(solid(.04,.054,9.485,9.525,.004),24)));dk.push(...Array.from({length:6},(_,q)=>pt(at(cylX(.006,.02,6),9.497,Math.cos(q*1.047)*.052,Math.sin(q*1.047)*.052))));
      if(k===1){st.push(pt(at(cylX(.026,.1,16),9.57,0,0)));for(let q=0;q<9;q++)st.push(pt(at(cylX(.038,.007,18),9.63+q*.014,0,0)));st.push(pt(at(cylX(.02,.34,12),9.92,0,0)),pt(at(cylX(.044,.03,16),9.76,0,0)));ce.push(pt(at(cylX(.05,.03,18),10.08,0,0)));}
      else if(k===3){dk.push(pt(at(roundedBox(.12,.07,.07,.008),9.6,0,0)));st.push(pt(at(cylX(.02,.07,12),9.68,0,0)));}
      else small.push(pt(at(cylX(.041,.012,24),9.515,0,0)));}
    E(merge(st),'steel','ports');E(merge(ce),'ceramic','ports');E(merge(dk),'dark','ports');
    const sm=new T.Mesh(merge(small),winMat);g.add(sm);
    // white corrugated hoses looping from the top of the plate to the floor, red signal cables around the rim
    const hg=[hose([[9.53,.52,.16],[9.8,.74,.3],[9.86,.62,.72],[9.82,-.1,.95],[9.84,-1.0,.72],[9.74,-1.12,.18],[9.55,-.62,-.14]],.032),hose([[9.53,.53,-.14],[9.78,.86,-.3],[9.7,.9,-.8],[9.5,.1,-1.0],[9.4,-1.6,-1.0]],.028)];E(merge(hg),'white','ports');
    const rc=[];for(let i=0;i<6;i++){const a=.35+i*.95,b=a+1.1;rc.push(tube([[9.5,Math.cos(a)*.56,Math.sin(a)*.56],[9.62,Math.cos(a+.2)*.68,Math.sin(a+.2)*.68],[9.56,Math.cos((a+b)/2)*.74,Math.sin((a+b)/2)*.74],[9.62,Math.cos(b-.2)*.69,Math.sin(b-.2)*.69],[9.5,Math.cos(b)*.56,Math.sin(b)*.56]],.008,30,6));}E(merge(rc),'red','ports');
    const bc=[];for(let i=0;i<4;i++){const z=.1+i*.06;bc.push(tube([[9.5,.2-i*.2,-.55],[9.7,.1-i*.2,-.75],[9.5,-.6,-.9-z*.3],[9.2,-1.65,-.95-z*.3]],.011,24,6));}E(merge(bc),'black','ports');
    return {pivot,g,side,winMat,win};});
  // ---- frame: two rails, cross beams, legs, saddles under the coils ----
  const frameG=new T.Group();root.add(frameG);{const b=[],yR=-.98,H=-AXIS_Y;
    for(const z of [-.46,.46]){b.push(at(new T.BoxGeometry(14,.02,.14),0,yR+.1,z),at(new T.BoxGeometry(14,.02,.14),0,yR-.1,z),at(new T.BoxGeometry(14,.2,.016),0,yR,z));
      for(let i=0;i<9;i++){const x=-6.8+i*1.7;b.push(at(new T.BoxGeometry(.1,-H+yR-.1,.1),x,(H+yR-.1)/2,z),at(new T.BoxGeometry(.24,.02,.24),x,H+.012,z));}}
    for(let i=0;i<9;i++){const x=-6.8+i*1.7;b.push(at(new T.BoxGeometry(.09,.09,.92),x,yR,0));if(i<8)for(const z of [-.46,.46]){const L=Math.hypot(1.6,.66);b.push(new T.BoxGeometry(L,.035,.035).rotateZ((i%2?1:-1)*Math.atan2(.66,1.6)).translate(x+.85,H+.42,z));}}
    for(const s of [1,-1])for(const x of [7.6,9.0])b.push(...[-.4,.4].map(z=>at(new T.BoxGeometry(.1,AXIS_Y-.55,.1),s*x,H+(AXIS_Y-.55)/2,z)),at(new T.BoxGeometry(.12,.08,1.0),s*x,-.62-.03,0));
    mesh(merge(b),'frame','frame',frameG);
    const sd=[],bo=[];for(const c of COILS){if(c.k%2)continue;const R=c.r*(c.sec==='comp'?1.9:1.32);for(const z of [-.46,.46]){const y0=yR+.11,y1=-Math.sqrt(Math.max(.01,R*R-.12*.12))*.72;sd.push(at(roundedBox(.07,Math.max(.1,y1-y0),.07,.006),c.x,(y0+y1)/2,z));}sd.push(at(roundedBox(.07,.06,.98,.006),c.x,-R*.74,0).translate(0,0,0));}
    mesh(merge(sd),'g10d','frame',frameG);
    const tray=[];for(const z of [-1.45,1.25]){tray.push(at(new T.BoxGeometry(14.6,.02,.42),0,H+.16,z),at(new T.BoxGeometry(14.6,.14,.015),0,H+.22,z-.21),at(new T.BoxGeometry(14.6,.14,.015),0,H+.22,z+.21));}mesh(merge(tray),'steel','frame',frameG);
    const run=[];for(const z of [-1.45,1.25])for(let i=0;i<16;i++){const o=(i-7.5)*.024;run.push(tube([[-7.2,H+.2+hash(i)*.02,z+o],[-2.4,H+.2+hash(i+9)*.04,z+o],[2.4,H+.2+hash(i+5)*.04,z+o],[7.2,H+.2,z+o]],.0125,30,6));}mesh(merge(run),'black','feed',frameG);}

  const col=new T.Color(),qI=new T.Quaternion(),pv=V(),sv=V();
  function layout(e=0,shell=e){
    for(const {m,list} of insts){list.forEach((c,i)=>{M4.compose(pv.set(coilX(c,e),0,0),qI,sv.set(c.pitch,c.r,c.r));m.setMatrixAt(i,M4);});m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();}
    COILS.forEach((c,i)=>{M4.compose(pv.set(coilX(c,e),0,0),qI,sv.set(c.pitch,c.r,c.r));glow.setMatrixAt(i,M4);M4.compose(pv,qI,sv.set(c.pitch,c.r+c.t*1.02,c.r+c.t*1.02));glowO.setMatrixAt(i,M4);});glow.instanceMatrix.needsUpdate=glowO.instanceMatrix.needsUpdate=true;
    for(const {m,list,R0} of feeds){const top=m.parent===feedTop?1:-1;list.forEach((c,i)=>{const out=c.r+(c.sec==='comp'?.17:c.r*.14);M4.compose(pv.set(coilX(c,e),top*(out-R0),0),qI,sv.set(1,1,1));m.setMatrixAt(i,M4);});m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();}
    feedTop.position.y=EXPLODE.feedUp*shell;feedBot.position.y=-EXPLODE.feedDown*shell*.35;feedBot.position.z=1.1*shell;
    tubeG.position.y=EXPLODE.tubeUp*shell;tubeG.position.z=.0;frameG.position.z=0;frameG.position.y=0;
    for(const E of ends)E.pivot.position.x=E.side*(endShift(e)+.7*shell);
    coilsG.position.y=0;}
  // Coil glow from the pulse model: blue = reverse bias, amber → white = forward field.
  function currents(t,k=1){COILS.forEach((c,i)=>{if(t===null){col.setRGB(0,0,0);}else{const B=coilField(c,t);if(B<0)col.setRGB(.1,.35,1).multiplyScalar(-B*2.2*k);else{const u=c.sec==='comp'?clamp(B/15):B*.5;col.setRGB(1,.5+.3*u,.12+.6*u*u).multiplyScalar((c.sec==='comp'?.14*Math.min(1,B)+.38*u:u*1.25)*k);}}glow.instanceColor.setXYZ(i,col.r,col.g,col.b);});glow.instanceColor.needsUpdate=true;}
  function windows(side,level,color){for(const E of ends){if(side&&E.side!==side)continue;E.winMat.emissiveIntensity=level*1.25;if(color)E.winMat.emissive.copy(color);E.winMat.opacity=.35+.6*Math.min(1,level);}}
  layout(0,0);currents(null);
  const anchors={form:()=>V(coilX({x:5.7},lastE),coilR(5.7)+.1,0),accel:()=>V(coilX({x:2.9},lastE),coilR(2.9)+.1,0),comp:()=>V(0,coilR(0)+.2,0),tube:()=>V(3.4,tubeG.position.y+.3,0),end:()=>V(8.4+ends[0].pivot.position.x,.7,0),ports:()=>V(9.6+ends[0].pivot.position.x,.55,.2),feed:()=>V(-3,feedTop.position.y+1.0,-.3),frame:()=>V(-4.2,-1.0,.5)};
  let lastE=0;
  return {root,pick,ends,coilsG,feedTop,feedBot,tubeG,frameG,wallEdge,quartz,layout:(e,s)=>{lastE=e;layout(e,s);},currents,windows,anchor:k=>root.localToWorld(anchors[k]())};
}
