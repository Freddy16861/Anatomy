import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ParametricGeometry} from 'three/addons/geometries/ParametricGeometry.js';
import {PUBLIC,TAU,DEG,VESSEL,NPC,PC,CRYO,RING,FLOOR_Y,PORT_KINDS,DIV,EXPLODE,
  axis,boundary,surface,offset,toXYZ,npcCurve,npcInfo,pcCurve,pcInfo,cryoSection,ports,divertorUnits,clamp,lerp,rng} from './data.js';
const V=(...p)=>new T.Vector3(...p);
const P3=(R,phi,Z)=>V(...toXYZ(R,phi,Z));

export function canvasTex(w,h,draw,repeat=false){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t;}

// ---------- wedge cut-aways: one pair of vertical planes per layer, opened around the camera-facing angle ----------
// A wedge ≤ 180° is the intersection of the two half-spaces, a wider one their union, so materials flip clipIntersection.
const mkWedge=()=>({planes:[new T.Plane(V(0,0,1),1e4),new T.Plane(V(0,0,1),1e4)],mats:[],union:false,width:0});
export const WEDGES={cryo:mkWedge(),coils:mkWedge(),vessel:mkWedge(),flux:mkWedge()};
export let CUT_CENTER=-58*DEG;
export function setWedge(key,widthDeg,center=CUT_CENTER){const W=WEDGES[key],[A,B]=W.planes;W.width=widthDeg;
  if(widthDeg<=.01){A.normal.set(0,0,1);A.constant=1e4;B.normal.set(0,0,1);B.constant=1e4;}
  else if(widthDeg>=359.9){A.normal.set(0,0,1);A.constant=-1e4;B.normal.set(0,0,1);B.constant=-1e4;}
  else{const a=center-widthDeg/2*DEG,b=center+widthDeg/2*DEG;A.normal.set(Math.sin(a),0,Math.cos(a));A.constant=0;B.normal.set(-Math.sin(b),0,-Math.cos(b));B.constant=0;}
  const union=widthDeg>180&&widthDeg<359.9;if(union!==W.union){W.union=union;for(const m of W.mats){m.clipIntersection=!union;m.needsUpdate=true;}}}
// a point is removed by the wedge (used by picking, which ignores clipping)
export function cutAway(key,p){const W=WEDGES[key],[A,B]=W.planes,da=A.distanceToPoint(p),db=B.distanceToPoint(p);return W.union?(da<0||db<0):(da<0&&db<0);}

const BASE={
  cryo:{color:0x97a29b,metalness:.45,roughness:.6},
  flange:{color:0x8d9591,metalness:.75,roughness:.35},
  steel:{color:0xa7adb0,metalness:.85,roughness:.32},
  dark:{color:0x3a3f43,metalness:.5,roughness:.5},
  shield:{color:0xc8c0ac,metalness:.8,roughness:.38},
  npc:{color:0x5d6266,metalness:.75,roughness:.5},
  planar:{color:0x7a6e64,metalness:.75,roughness:.45},
  casingPad:{color:0xc7cbcc,metalness:.85,roughness:.3},
  ring:{color:0x4f565b,metalness:.7,roughness:.5},
  vessel:{color:0xc3c6c6,metalness:.85,roughness:.3},
  cfc:{color:0x1d1f21,metalness:.2,roughness:.75},
  copper:{color:0xc47b4a,metalness:.95,roughness:.3},
  alu:{color:0xc8ccce,metalness:.8,roughness:.35},
  yellow:{color:0xe0b123,metalness:.3,roughness:.5},
  black:{color:0x17191b,metalness:.3,roughness:.6},
  helium:{color:0xd8dcde,metalness:.9,roughness:.25}
};
const registry=new Map();
const own=(sys,m)=>{m.userData.system=sys;if(!registry.has(sys))registry.set(sys,[]);registry.get(sys).push(m);return m;};
function mat(sys,key,extra={},wedge=null){const m=own(sys,new T.MeshStandardMaterial({...BASE[key],...extra}));if(wedge){m.clippingPlanes=WEDGES[wedge].planes;m.clipIntersection=true;WEDGES[wedge].mats.push(m);}return m;}

// ---------- geometry helpers ----------
const UNIT_BOX=new T.BoxGeometry(1,1,1),UNIT_CYL=new T.CylinderGeometry(.5,.5,1,20),UNIT_CYL_LO=new T.CylinderGeometry(.5,.5,1,12),UNIT_DOME=new T.SphereGeometry(.5,20,10,0,TAU,0,Math.PI/2);
// Rectangular casing swept along a closed centreline: h along `out` (radial), w across it.
function sweep(pts,outs,w,h){const n=pts.length,pos=[],nor=[],idx=[],Tn=V(),N=V(),B=V();
  const corners=[[1,1],[1,-1],[-1,-1],[-1,1]];const ring=[];
  for(let i=0;i<n;i++){Tn.subVectors(pts[(i+1)%n],pts[(i-1+n)%n]).normalize();N.copy(outs[i]).addScaledVector(Tn,-outs[i].dot(Tn)).normalize();B.crossVectors(Tn,N);
    ring.push({p:pts[i].clone(),N:N.clone(),B:B.clone()});}
  // four flat faces, each with its own normals
  for(let f=0;f<4;f++){const [a,b]=[corners[f],corners[(f+1)%4]],base=pos.length/3;
    for(let i=0;i<=n;i++){const r=ring[i%n],fn=V().addScaledVector(r.N,(a[0]+b[0])/2).addScaledVector(r.B,(a[1]+b[1])/2).normalize();
      for(const c of [a,b]){const q=r.p.clone().addScaledVector(r.N,c[0]*h/2).addScaledVector(r.B,c[1]*w/2);pos.push(q.x,q.y,q.z);nor.push(fn.x,fn.y,fn.z);}}
    for(let i=0;i<n;i++){const k=base+i*2;idx.push(k,k+2,k+1,k+1,k+2,k+3);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.setIndex(idx);return g;}
const param=(fn,nu,nv)=>new ParametricGeometry((u,v,t)=>t.set(...fn(u,v)),nu,nv);
function tubeAlong(pts,r,closed=false,seg=null){return new T.TubeGeometry(new T.CatmullRomCurve3(pts,closed,'catmullrom',.2),seg||pts.length*4,r,10,closed);}
// instanced mesh from {pos, quat, scale}
function inst(geo,m,list){const im=new T.InstancedMesh(geo,m,list.length),M=new T.Matrix4();list.forEach((o,i)=>{M.compose(o.pos,o.quat||new T.Quaternion(),o.scale||V(1,1,1));im.setMatrixAt(i,M);});im.userData.system=m.userData.system;im.castShadow=im.receiveShadow=true;return im;}
const qFromY=dir=>new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.clone().normalize());
const add=(g,geo,m,shadow=true)=>{const o=new T.Mesh(geo,m);o.castShadow=o.receiveShadow=shadow;o.userData.system=m.userData.system;g.add(o);return o;};
const merged=(g,geos,m)=>geos.length?add(g,mergeGeometries(geos),m):null;

// ---------- drawn textures ----------
function vesselTex(){return canvasTex(1024,512,(x,w,h)=>{const r=rng(9);x.fillStyle='#b9bdbd';x.fillRect(0,0,w,h);
  // stainless wall panels (u = poloidal angle, v = toroidal)
  for(let i=0;i<24;i++)for(let j=0;j<8;j++){const v=150+r()*40;x.fillStyle=`rgb(${v},${v+3},${v+3})`;x.fillRect(i*w/24+1,j*h/8+1,w/24-2,h/8-2);}
  // the inboard heat shield: copper-coloured tiles around θ = π (photo: IPP interior)
  for(let i=0;i<70;i++)for(let j=0;j<40;j++){const u=.36+i/70*.28;const c=150+r()*60;x.fillStyle=`rgb(${c},${c*.55|0},${c*.32|0})`;x.fillRect(u*w,j*h/40+1,w*.28/70-1.5,h/40-2);}
  x.strokeStyle='rgba(60,60,60,.35)';x.lineWidth=2;for(let j=0;j<=8;j++){x.beginPath();x.moveTo(0,j*h/8);x.lineTo(w,j*h/8);x.stroke();}
  for(let k=0;k<26;k++){x.fillStyle='rgba(40,40,40,.6)';x.beginPath();x.arc(r()*w,r()*h,3+r()*6,0,TAU);x.fill();}});}
function plasmaTex(){return canvasTex(512,256,(x,w,h)=>{const g=x.createLinearGradient(0,0,w,0);for(let i=0;i<=8;i++)g.addColorStop(i/8,i%2?'#ff7ac3':'#ffb3dd');x.fillStyle=g;x.fillRect(0,0,w,h);
  x.globalAlpha=.18;x.strokeStyle='#ffffff';for(let i=-40;i<40;i++){x.beginPath();x.moveTo(i*24,0);x.lineTo(i*24+h*.9,h);x.stroke();}},true);}

// ---------- the machine ----------
export function createMachine(){
  const root=new T.Group(),modules=[],layerNames=['cryo','shield','ports','npc','planar','ring','vessel','divertor','plasma','heating','cryoplant'];
  const M={cryo:mat('cryo','cryo',{side:T.DoubleSide},'cryo'),flange:mat('cryo','flange',{},'cryo'),portDark:mat('cryo','dark',{},'cryo'),
    shield:mat('shield','shield',{side:T.DoubleSide},'cryo'),
    npc:[0,1,2,3,4].map(()=>mat('npc','npc',{},'coils')),pad:mat('npc','casingPad',{},'coils'),
    planar:['A','B'].map(()=>mat('planar','planar',{},'coils')),ring:mat('ring','ring',{},'coils'),
    vessel:mat('vessel','vessel',{side:T.DoubleSide,map:vesselTex()},'vessel'),vesselPort:mat('vessel','steel',{},'vessel'),cfc:mat('divertor','cfc',{},'vessel'),divBack:mat('divertor','copper',{},'vessel'),
    heat:mat('heating','alu',{},null),heatDark:mat('heating','dark',{},null),duct:mat('heating','helium',{},null),
    he:mat('cryoplant','helium',{},'cryo'),bus:mat('cryoplant','dark',{},'cryo'),legs:mat('cryo','dark',{},null)};
  const plasmaMat=own('plasma',new T.MeshBasicMaterial({map:plasmaTex(),color:0xff6fbf,transparent:true,opacity:.45,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
  const counts={npc:0,planar:0,ports:0,divertorEls:0,pads:0,tiles:0};let parts=0;
  const PORTS=ports(),DIVS=divertorUnits();

  for(let m=0;m<5;m++){const g=new T.Group();g.userData.mod=m;root.add(g);const L={};for(const k of layerNames){L[k]=new T.Group();g.add(L[k]);}
    const p0=m*72*DEG,p1=(m+1)*72*DEG,ph=u=>lerp(p0,p1,u);
    // ---- 01 outer vessel: superellipse shell per module, flanges at the module joints, legs to the floor ----
    add(L.cryo,param((u,v)=>{const phi=ph(v),[R,Z]=cryoSection(u*TAU,phi);return toXYZ(R,phi,Z);},96,48),M.cryo);parts++;
    {const pts=[];for(let i=0;i<96;i++){const [R,Z]=cryoSection(i/96*TAU,p0);pts.push(P3(R*1.004,p0,Z*1.01));}add(L.cryo,tubeAlong(pts,.07,true,192),M.flange);parts++;}
    {const pts=[];for(let i=0;i<96;i++){const [R,Z]=cryoSection(i/96*TAU,ph(.5));pts.push(P3(R*1.003,ph(.5),Z*1.008));}add(L.cryo,tubeAlong(pts,.045,true,192),M.flange);parts++;}
    for(const u of [.25,.75]){const phi=ph(u),[R]=cryoSection(0,phi),[Ri]=cryoSection(Math.PI,phi);
      for(const RR of [R-.6,Ri+.6]){const legs=[];legs.push({pos:P3(RR,phi,(FLOOR_Y-CRYO.h+.15)/2),scale:V(.34,-CRYO.h+.15-FLOOR_Y,.34)});add(L.cryo,UNIT_BOX.clone().applyMatrix4(new T.Matrix4().compose(legs[0].pos,new T.Quaternion().setFromAxisAngle(V(0,1,0),phi),legs[0].scale)),M.legs);parts++;}}
    // ---- 02 thermal shield: a thinner shell just inside ----
    add(L.shield,param((u,v)=>{const phi=ph(v),[R,Z]=cryoSection(u*TAU,phi),Rc=CRYO.rc+CRYO.rcMod*Math.cos(5*phi),k=1-(CRYO.wall+CRYO.shield/2)/CRYO.h;return toXYZ(Rc+(R-Rc)*(1-(CRYO.wall+CRYO.shield/2)/CRYO.w),phi,Z*k);},72,40),M.shield);parts++;
    // ---- ports: neck, flange, cap; oriented along the shell normal ----
    {const necks=[],flanges=[],caps=[],lids=[];
      for(const pt of PORTS.filter(q=>q.mod===m&&!q.heat)){const e=1e-3,[R,Z]=cryoSection(pt.psi,pt.phi),[R2,Z2]=cryoSection(pt.psi+e,pt.phi),tR=R2-R,tZ=Z2-Z,l=Math.hypot(tR,tZ),nR=tZ/l,nZ=-tR/l;
        const base=P3(R,pt.phi,Z),tip=P3(R+nR*pt.len,pt.phi,Z+nZ*pt.len),dir=tip.clone().sub(base).normalize(),q=qFromY(dir),mid=base.clone().lerp(tip,.5);
        const sx=pt.kind==='oval'?1.6:1;
        necks.push({pos:mid,quat:q,scale:V(2*pt.r*sx,pt.len,2*pt.r)});flanges.push({pos:tip.clone().addScaledVector(dir,-.03),quat:q,scale:V(2*(pt.r+.07)*sx,.08,2*(pt.r+.07))});
        if(pt.kind==='dome')caps.push({pos:tip.clone(),quat:q,scale:V(2*pt.r,pt.r*1.1,2*pt.r)});else lids.push({pos:tip.clone().addScaledVector(dir,.015),quat:q,scale:V(2*pt.r*sx*.9,.03,2*pt.r*.9)});counts.ports++;}
      for(const [geo,mm,list] of [[UNIT_CYL,M.cryo,necks],[UNIT_CYL,M.flange,flanges],[UNIT_DOME,M.cryo,caps],[UNIT_CYL_LO,M.portDark,lids]])if(list.length){L.ports.add(inst(geo,mm,list));parts+=list.length;}}
    // ---- 03 non-planar coils: casing swept along each centreline, support pads on the casing ----
    {const byType=[[],[],[],[],[]],pads=[];
      for(let j=0;j<10;j++){const k=m*10+j,I=npcInfo(k),c=npcCurve(k),pts=c.map(p=>P3(...p)),outs=c.map(([,phi],i)=>{const [Ra,Za]=axis(phi);return pts[i].clone().sub(P3(Ra,phi,Za));});
        byType[I.type].push(sweep(pts,outs,NPC.w,NPC.h));counts.npc++;
        for(let s=0;s<6;s++){const i=Math.round((s+.25)/6*c.length)%c.length,o=outs[i].clone().normalize(),pos=pts[i].clone().addScaledVector(o,NPC.h/2+.04);pads.push({pos,quat:qFromY(o),scale:V(.3,.08,.3)});}}
      byType.forEach((geos,t)=>{if(geos.length)merged(L.npc,geos,M.npc[t]);});L.npc.add(inst(UNIT_BOX,M.pad,pads));counts.pads+=pads.length;parts+=10+pads.length;}
    // ---- 04 planar coils ----
    for(let j=0;j<4;j++){const k=m*4+j,I=pcInfo(k),c=pcCurve(k),pts=c.map(p=>P3(...p)),[Ra,Za]=axis(I.phi),ctr=P3(Ra,I.phi,Za),outs=pts.map(p=>p.clone().sub(ctr));add(L.planar,sweep(pts,outs,PC.w,PC.h),M.planar[I.type==='A'?0:1]);counts.planar++;parts++;}
    // ---- 05 central support ring: an arc per module (the real ring is a pentagon; drawn as an arc here) + arms to every coil ----
    {add(L.ring,new T.TorusGeometry(RING.R,RING.w,8,48,72*DEG).rotateX(-Math.PI/2).rotateY(p0),M.ring);parts++;
      const arms=[];for(let j=0;j<10;j++){const c=npcCurve(m*10+j,64);let best=c[0];for(const p of c)if(p[0]<best[0]&&Math.abs(p[2])<.5)best=p;
        const tip=P3(best[0]-NPC.h/2,best[1],best[2]),foot=P3(RING.R+RING.w*.8,best[1],0),d=tip.clone().sub(foot);if(d.length()<.05)continue;arms.push({pos:foot.clone().lerp(tip,.5),quat:qFromY(d),scale:V(.14,d.length(),.14)});}
      L.ring.add(inst(UNIT_CYL_LO,M.ring,arms));parts+=arms.length;}
    // ---- 06 plasma vessel: the plasma surface pushed 20 cm out, port stubs between coils ----
    add(L.vessel,param((u,v)=>{const phi=ph(v),[R,Z]=offset(u*TAU,phi,VESSEL.d);return toXYZ(R,phi,Z);},96,120),M.vessel);parts++;
    {const stubs=[];for(let s=0;s<8;s++){const phi=ph((s+.5)/8),th=[0,.9,-.9,2.4,-2.4,1.6,-1.6,0][s],[R,Z]=offset(th,phi,VESSEL.d),[R2,Z2]=offset(th,phi,VESSEL.d+.32),a=P3(R,phi,Z),b=P3(R2,phi,Z2),d=b.clone().sub(a);
        stubs.push({pos:a.clone().lerp(b,.5),quat:qFromY(d),scale:V(.16,d.length(),.16)});}
      L.vessel.add(inst(UNIT_CYL_LO,M.vesselPort,stubs));parts+=stubs.length;}
    // ---- 07 divertor: two units per module, 89 CFC target elements each on a copper-alloy back plate ----
    {const els=[],backs=[];
      for(const U of DIVS.filter(d=>d.mod===m)){
        const plate=param((u,v)=>{const e=U.els[Math.min(U.els.length-1,Math.floor(v*U.els.length))],phi=lerp(U.els[0].phi,U.els.at(-1).phi,v),th=e.theta+(u-.5)*.62,[R,Z]=offset(th,phi,VESSEL.d-.025);return toXYZ(R,phi,Z);},8,60);backs.push(plate);
        for(const e of U.els){const [R,Z]=offset(e.theta,e.phi,VESSEL.d-.06),c=P3(R,e.phi,Z),[Ra,Za]=offset(e.theta+.01,e.phi,VESSEL.d-.06),[Rb,Zb]=offset(e.theta,e.phi+.003,VESSEL.d-.06),tu=P3(Ra,e.phi,Za).sub(c).normalize(),tv=P3(Rb,e.phi+.003,Zb).sub(c).normalize(),nn=V().crossVectors(tu,tv).normalize();
          const basis=new T.Matrix4().makeBasis(tu,nn,tv);els.push({pos:c,quat:new T.Quaternion().setFromRotationMatrix(basis),scale:V(.56,.035,(DIV.span[1]-DIV.span[0])*DEG*R/DIV.elements*.86)});counts.divertorEls++;}}
      merged(L.divertor,backs,M.divBack);const im=inst(UNIT_BOX,M.cfc,els);L.divertor.add(im);parts+=els.length+2;}
    // ---- 08 plasma: the real boundary ----
    const plasma=add(L.plasma,param((u,v)=>{const phi=ph(v),[R,Z]=boundary(u*TAU,phi);return toXYZ(R,phi,Z);},72,90),plasmaMat,false);plasma.renderOrder=5;parts++;
    // ---- 10 cryoplant: helium supply ring on top, drops into the domes, bus bars ----
    {const top=CRYO.h+.55,pts=[];for(let i=0;i<=24;i++){const phi=ph(i/24);pts.push(P3(5.9,phi,top));}add(L.cryoplant,tubeAlong(pts,.09),M.he);
      const pts2=pts.map(p=>p.clone().multiplyScalar(.93).setY(top+.12));add(L.cryoplant,tubeAlong(pts2,.06),M.bus);
      for(const u of [.2,.5,.8]){const phi=ph(u),a=P3(5.9,phi,top),b=P3(5.9,phi,CRYO.h*.92);add(L.cryoplant,new T.CylinderGeometry(.07,.07,a.distanceTo(b),10).translate(0,0,0).applyMatrix4(new T.Matrix4().compose(a.clone().lerp(b,.5),new T.Quaternion(),V(1,1,1))),M.he);}
      parts+=5;}
    modules.push({g,L,center:(m*72+36)*DEG,plasma});
  }
  // ---- 09 heating: ECRH launch ports with quasi-optical ducts toward the gyrotron hall, two NBI injector boxes ----
  const heatG=new T.Group();root.add(heatG);const launchers=[];
  for(const pt of PORTS.filter(q=>q.heat)){const [R,Z]=cryoSection(pt.psi,pt.phi),base=P3(R,pt.phi,Z),dir=V(Math.cos(pt.phi),0,-Math.sin(pt.phi)),tip=base.clone().addScaledVector(dir,pt.len),q=qFromY(dir);
    const L=modules[pt.mod].L.heating;add(L,UNIT_CYL.clone().applyMatrix4(new T.Matrix4().compose(base.clone().lerp(tip,.5),q,V(2*pt.r,pt.len,2*pt.r))),M.heat);
    add(L,UNIT_CYL.clone().applyMatrix4(new T.Matrix4().compose(tip,q,V(2*pt.r+.16,.12,2*pt.r+.16))),M.heatDark);counts.ports++;
    const isEcrh=pt.mod===4;
    if(isEcrh){// beam duct: straight out, then up and away (silver ducts in the hall photos)
      const up=tip.clone().addScaledVector(dir,.9),pts=[tip.clone(),up.clone(),up.clone().setY(2.6),up.clone().setY(4.4).addScaledVector(dir,-.6),V(0,5.1,0).lerp(up,.35).setY(5.1),V(0,5.2,0).addScaledVector(dir,-9).setY(5.2)];
      add(heatG,tubeAlong(pts,.32,false,80),M.duct);launchers.push({pos:base.clone().addScaledVector(dir,-.2),dir:dir.clone().negate(),phi:pt.phi});}
    else{// NBI box (schematic proportions)
      const box=UNIT_BOX.clone().applyMatrix4(new T.Matrix4().compose(tip.clone().addScaledVector(dir,1.9).setY(.4),new T.Quaternion().setFromAxisAngle(V(0,1,0),pt.phi),V(3.4,2.6,1.9)));add(L,box,M.heat);
      launchers.push({pos:base.clone(),dir:dir.clone().negate(),phi:pt.phi,nbi:true});}}
  let pcount=0;root.traverse(o=>{if(o.isMesh)pcount+=o.isInstancedMesh?o.count:1;});
  const pickable=[];root.traverse(o=>{if(o.isMesh&&o.userData.system)pickable.push(o);});

  // ---- per-frame pose ----
  const npcTarget=[[.18,.3,.85],[.27,.47,.95],[.42,.6,.95],[.6,.42,.92],[.7,.32,.86]].map(c=>new T.Color().setRGB(...c)),planarTarget=[new T.Color(.86,.45,.2),new T.Color(.95,.6,.3)];
  const base={npc:new T.Color(BASE.npc.color),planar:new T.Color(BASE.planar.color)};
  function update(pose){
    const sp=pose.spread||0,ly=pose.layers||0;
    modules.forEach((md,i)=>{const d=V(Math.cos(md.center),0,-Math.sin(md.center));md.g.position.copy(d).multiplyScalar(EXPLODE.spread*sp);
      const L=md.L,lift=EXPLODE.lift;L.cryo.position.y=L.ports.position.y=L.cryoplant.position.y=L.heating.position.y=lift[0]*(pose.lift?.cryo||0);L.shield.position.y=lift[1]*(pose.lift?.shield||0);
      const k=i===EXPLODE.module?ly:0;for(const key of ['planar','npc','ring','vessel','plasma'])L[key].position.set(0,EXPLODE.layer[key]*k,0);L.divertor.position.copy(L.vessel.position);
      const hideCryo=(pose.hide?.cryo||0)>.5;L.cryo.visible=L.ports.visible=L.shield.visible=L.cryoplant.visible=!hideCryo;L.heating.visible=!hideCryo&&!pose.discharge;
      L.npc.visible=L.planar.visible=L.ring.visible=(pose.hide?.coils||0)<.99;L.vessel.visible=L.divertor.visible=(pose.hide?.vessel||0)<.5;
      L.plasma.visible=(pose.plasma??1)>.005;});
    heatG.visible=!((pose.hide?.cryo||0)>.5)&&(pose.lift?.cryo||0)<.01&&!sp&&!pose.discharge;
    plasmaMat.opacity=.06+.42*(pose.plasma??1);
    const cc=pose.coilColor||0;M.npc.forEach((mm,t)=>mm.color.copy(base.npc).lerp(npcTarget[t],cc));M.planar.forEach((mm,t)=>mm.color.copy(base.planar).lerp(planarTarget[t],cc));
    const ghost=pose.hide?.coils||0;for(const mm of [...M.npc,...M.planar,M.ring,M.pad]){const tr=ghost>.01&&ghost<.99;if(mm.transparent!==tr){mm.transparent=tr;mm.needsUpdate=true;}mm.opacity=1-ghost;mm.depthWrite=!tr;}
  }
  const glow=new T.Color(0x3a3410);
  function select(key){for(const [k,list] of registry)for(const mm of list){if(!mm.emissive)continue;mm.emissive.copy(k===key?glow:new T.Color(0));mm.emissiveIntensity=k===key?.9:0;}}
  // world anchors for labels
  const modOf=phi=>((Math.floor((phi/DEG%360+360)%360/72))%5);
  const W=(layer,R,phi,Z)=>{const md=modules[modOf(phi)];return P3(R,phi,Z).add(md.g.position).add(md.L[layer].position);};
  const at=(f,curve,i)=>{const c=curve[i];return W(f,c[0],c[1],c[2]);};
  const anchor={
    cryo:()=>{const phi=-30*DEG,[R,Z]=cryoSection(.75,phi);return W('cryo',R,phi,Z);},
    shield:()=>{const phi=-75*DEG,[R,Z]=cryoSection(.5,phi);return W('shield',R-.2,phi,Z);},
    npc:()=>at('npc',npcCurve(45,32),3),
    planar:()=>at('planar',pcCurve(18,32),5),
    ring:()=>W('ring',RING.R,-40*DEG,RING.w),
    vessel:()=>{const [R,Z]=offset(.4,-50*DEG,VESSEL.d);return W('vessel',R,-50*DEG,Z);},
    divertor:()=>{const e=DIVS[0].els[60],[R,Z]=offset(e.theta,e.phi,VESSEL.d);return W('divertor',R,e.phi,Z);},
    plasma:()=>{const [R,Z]=boundary(.3,-45*DEG);return W('plasma',R,-45*DEG,Z);},
    heating:()=>launchers.find(l=>!l.nbi).pos.clone().add(V(0,.9,0)),
    cryoplant:()=>W('cryoplant',5.9,-40*DEG,CRYO.h+.6)};
  const divertorFrame=(unit=0,k=44)=>{const e=DIVS[unit].els[k],[R,Z]=offset(e.theta,e.phi,VESSEL.d-.06),[R2,Z2]=offset(e.theta,e.phi,VESSEL.d-1.1);return {at:P3(R,e.phi,Z),inward:P3(R2,e.phi,Z2).sub(P3(R,e.phi,Z)).normalize(),phi:e.phi,theta:e.theta};};
  return {root,modules,heatG,launchers,pickable,update,select,anchor,divertorFrame,divs:DIVS,ports:PORTS,mats:M,plasmaMat,
    stats:{parts:pcount,...counts,modules:5}};
}
