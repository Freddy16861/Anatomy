import * as T from 'three';
import {PUBLIC,TAU,DEG,CONFIGS,ISLAND_W,VESSEL,NPC,surface,boundary,offset,axis,toXYZ,fieldLine,islandLines,iota,npcCurve,pcCurve,bUnit,TURNS,clamp,lerp,rng} from './data.js';
import {WEDGES} from './model.js';
const V=(...p)=>new T.Vector3(...p);
const P3=(R,phi,Z)=>V(...toXYZ(R,phi,Z));
const glowMat=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false});
const pointsOf=n=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(n*3),3));g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(n*3).fill(1),3));return g;};
const sprite=()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.4,'rgba(255,255,255,.6)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;};
const SPR=sprite();
const cloud=(n,size)=>new T.Points(pointsOf(n),new T.PointsMaterial({size,map:SPR,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,sizeAttenuation:true}));

// |B| colour scale: blue (weak) → yellow (strong)
export const bColor=(B,out=new T.Color())=>{const t=clamp((B-2.15)/(2.85-2.15));return out.setHSL(lerp(.62,.13,t),.85,lerp(.45,.55,t));};

export function createFlow(machine){
  const group=new T.Group(),counts={};
  // ---- plain torus with circular field lines; ions drift up, electrons down ----
  const torus=new T.Group();group.add(torus);
  torus.add(new T.Mesh(new T.TorusGeometry(PUBLIC.R0,PUBLIC.a,24,120).rotateX(Math.PI/2),new T.MeshStandardMaterial({color:0x8fb4d8,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide,metalness:.2,roughness:.6})));
  for(let k=0;k<8;k++){const th=k/8*TAU,r=PUBLIC.R0+PUBLIC.a*.7*Math.cos(th),y=PUBLIC.a*.7*Math.sin(th);torus.add(new T.Mesh(new T.TorusGeometry(r,.012,6,160).rotateX(Math.PI/2).translate(0,y,0),glowMat(0x7fd3ff,.7)));}
  const NDRIFT=120,drift=cloud(NDRIFT,.16);torus.add(drift);const dr=rng(3),seeds=[...Array(NDRIFT)].map((_,i)=>({phi:dr()*TAU,r:dr()*.35,th:dr()*TAU,ion:i%2===0,v:.7+dr()*.6}));
  counts.drift=NDRIFT;
  // ---- field lines on the last closed surface ----
  const lines=new T.Group();group.add(lines);let linesCfg='';const lineMats=[0xffd166,0x7fd3ff,0xff8fd0,0x9be15d,0xc792ea,0xffa45b].map(c=>glowMat(c,.95));
  function buildLines(cfg){if(cfg===linesCfg)return;linesCfg=cfg;lines.clear();const c=CONFIGS[cfg];
    for(let k=0;k<6;k++){const pts=fieldLine(1,k*TAU/6,1,c,720).map(p=>P3(...p));lines.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),1400,.022,6,false),lineMats[k]));}}
  // ---- nested flux surfaces, cut by their own wedge ----
  const surf=new T.Group();group.add(surf);
  [[.33,0xffe08a,1],[.66,0xffa060,.8],[1,0xff6fbf,.5]].forEach(([rho,c,op])=>{const m=new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.35,side:T.DoubleSide,transparent:op<1,opacity:op,depthWrite:op===1,metalness:.1,roughness:.6,clippingPlanes:WEDGES.flux.planes,clipIntersection:true});WEDGES.flux.mats.push(m);
    const geo=new (class extends T.BufferGeometry{})();const nu=48,nv=300,pos=[],idx=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const th=i/nu*TAU,phi=j/nv*TAU,[R,Z]=surface(rho,th,phi);pos.push(...toXYZ(R,phi,Z));}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+nu+1;idx.push(a,b,a+1,a+1,b,b+1);}geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
    surf.add(new T.Mesh(geo,m));});
  // ---- island chain O-lines ----
  const islands=new T.Group();group.add(islands);let islandCfg='';const islandMat=new T.MeshStandardMaterial({color:0x37d6c6,emissive:0x1aa898,emissiveIntensity:.8,transparent:true,opacity:.85,roughness:.4});
  function buildIslands(cfg){if(cfg===islandCfg)return;islandCfg=cfg;islands.clear();const c=CONFIGS[cfg],r=ISLAND_W*PUBLIC.a*.9;
    for(const l of islandLines(c,900))islands.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(l.map(p=>P3(...p))),Math.max(600,l.length*1.4|0),r,8,false),islandMat));counts.islandLines=islands.children.length;}
  // ---- current in the coils: beads running along every centreline ----
  const coilPaths=[...Array(50)].map((_,k)=>npcCurve(k,96).map(p=>P3(...p))),pcPaths=[...Array(20)].map((_,k)=>pcCurve(k,72).map(p=>P3(...p)));
  const NB=8,beads=cloud(50*NB+20*6,.34);group.add(beads);counts.beads=50*NB+20*6;
  // ---- |B| on the plasma surface (Biot–Savart, computed on first use per configuration) ----
  const bmapGeo=new T.BufferGeometry(),BU=36,BV=180;{const pos=[],idx=[];for(let j=0;j<=BV;j++)for(let i=0;i<=BU;i++){const th=i/BU*TAU,phi=j/BV*TAU,[R,Z]=boundary(th,phi);pos.push(...toXYZ(R,phi,Z));}
    for(let j=0;j<BV;j++)for(let i=0;i<BU;i++){const a=j*(BU+1)+i,b=a+BU+1;idx.push(a,b,a+1,a+1,b,b+1);}bmapGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3));bmapGeo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(pos.length).fill(1),3));bmapGeo.setIndex(idx);bmapGeo.computeVertexNormals();}
  const bmap=new T.Mesh(bmapGeo,new T.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.05,emissive:0x222222}));group.add(bmap);
  const unitB=new Map();let bKey='';
  function paintB(cfg,kA){if(!unitB.has(cfg)){const c=CONFIGS[cfg],pos=bmapGeo.attributes.position,arr=new Float32Array(pos.count),per=(BU+1)*(BV/5);
      // five-fold symmetry: compute one field period, copy it to the other four
      for(let i=0;i<pos.count;i++){if(i<=per+BU)arr[i]=Math.hypot(...bUnit([pos.getX(i),pos.getY(i),pos.getZ(i)],c.planar));else arr[i]=arr[i%per];}unitB.set(cfg,arr);}
    const key=cfg+kA;if(key===bKey)return;bKey=key;const arr=unitB.get(cfg),col=bmapGeo.attributes.color,C=new T.Color(),s=TURNS*kA*1e3;for(let i=0;i<arr.length;i++){bColor(arr[i]*s,C);col.setXYZ(i,C.r,C.g,C.b);}col.needsUpdate=true;}
  // ---- ECRH beams: from each launcher to the axis, a standing-wave stripe texture; reflected beams bounce back ----
  const stripe=(()=>{const c=document.createElement('canvas');c.width=16;c.height=128;const x=c.getContext('2d');for(let i=0;i<128;i++){const v=.5+.5*Math.sin(i/128*TAU*6);x.fillStyle=`rgba(255,${120+v*90|0},${60+v*40|0},${.35+.65*v})`;x.fillRect(0,i,16,1);}const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t;})();
  const beamMat=new T.MeshBasicMaterial({map:stripe,color:0xff7a4a,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
  const beams=new T.Group();group.add(beams);
  for(const l of machine.launchers.filter(l=>!l.nbi)){const [Ra,Za]=axis(l.phi),target=P3(Ra,l.phi,Za),len=l.pos.distanceTo(target),geo=new T.CylinderGeometry(.08,.34,len,20,1,true);
    const m=new T.Mesh(geo,beamMat);m.position.copy(l.pos).lerp(target,.5);m.quaternion.setFromUnitVectors(V(0,1,0),target.clone().sub(l.pos).normalize());beams.add(m);}
  counts.beams=beams.children.length;
  // ---- gas, pellets, heat to the divertor, cooling water ----
  const gas=cloud(160,.12);group.add(gas);const gr=rng(11),gasSeeds=[...Array(160)].map(()=>({th:gr()*TAU,phi:-60*DEG+gr()*40*DEG,r:gr()}));
  const pelletInj=(()=>{const phi=-22*DEG,[R,Z]=offset(0,phi,VESSEL.d+.9);return {from:P3(R,phi,Z),to:P3(...(()=>{const [r,z]=surface(.45,0,phi);return [r,phi,z];})()),phi};})();
  const pellets=cloud(12,.2);group.add(pellets);
  const units=machine.divs,heatN=320,heat=cloud(heatN,.13);group.add(heat);const hr=rng(17),heatSeeds=[...Array(heatN)].map(()=>({u:Math.floor(hr()*units.length),k:Math.floor(hr()*89),s:hr(),side:hr()<.5?-1:1}));counts.heat=heatN;
  const water=cloud(220,.09);group.add(water);const wr=rng(21),waterSeeds=[...Array(220)].map(()=>({k:wr(),off:(wr()-.5)*.4,lane:Math.floor(wr()*3)}));
  const C=new T.Color(),tmp=V();
  function setPts(cloudObj,fn,n){const pos=cloudObj.geometry.attributes.position,col=cloudObj.geometry.attributes.color;for(let i=0;i<n;i++){const r=fn(i,tmp,C);if(!r){pos.setXYZ(i,0,-999,0);continue;}pos.setXYZ(i,tmp.x,tmp.y,tmp.z);col.setXYZ(i,C.r,C.g,C.b);}pos.needsUpdate=col.needsUpdate=true;}

  function update({mode,pose,time,params}){
    const show=k=>k>.01;
    // field mode pieces
    torus.visible=mode==='field'&&show(pose.torus);
    if(torus.visible){const d=pose.drift,wall=PUBLIC.a;setPts(drift,(i,o,c)=>{const s=seeds[i],phi=s.phi+time*.25*s.v,dy=(s.ion?1:-1)*d*1.25*wall*s.v,r0=s.r*wall,y=r0*Math.sin(s.th)+dy;if(Math.abs(y)>wall*.98)return false;const R=PUBLIC.R0+r0*Math.cos(s.th);o.set(...toXYZ(R,phi,y));c.set(s.ion?0xff6a5a:0x6ab8ff);return true;},NDRIFT);}
    lines.visible=show(pose.lines);if(lines.visible){buildLines(params.cfg);lineMats.forEach(m=>m.opacity=.95*pose.lines);}
    surf.visible=show(pose.surfaces);
    islands.visible=show(pose.islands);if(islands.visible){buildIslands(params.cfg);islandMat.opacity=.85*pose.islands;}
    // coils mode
    beads.visible=mode==='coils'&&show(pose.current);
    if(beads.visible){const c=CONFIGS[params.cfg],speed=params.kA/12.8;let i=0;const pos=beads.geometry.attributes.position,col=beads.geometry.attributes.color;
      for(const path of coilPaths)for(let b=0;b<NB;b++){const u=((b/NB+time*.06*speed)%1+1)%1,k=u*path.length,i0=Math.floor(k)%path.length,p=path[i0].clone().lerp(path[(i0+1)%path.length],k-Math.floor(k));pos.setXYZ(i,p.x,p.y,p.z);col.setXYZ(i,1,.82,.35);i++;}
      for(const path of pcPaths)for(let b=0;b<6;b++){if(!c.planar){pos.setXYZ(i,0,-999,0);i++;continue;}const dir=Math.sign(c.planar),u=((b/6+dir*time*.06*speed*Math.abs(c.planar)*3)%1+1)%1,k=u*path.length,i0=Math.floor(k)%path.length,p=path[i0];pos.setXYZ(i,p.x,p.y,p.z);col.setXYZ(i,1,.55,.25);i++;}
      pos.needsUpdate=col.needsUpdate=true;}
    bmap.visible=mode==='coils'&&show(pose.bmap);if(bmap.visible)paintB(params.cfg,params.kA);
    // discharge
    const D=pose.discharge;
    beams.visible=(mode==='discharge')&&show(pose.beams)&&params.P>0;if(beams.visible){stripe.offset.y=-time*1.6;beamMat.opacity=.25+.6*clamp(params.P/8)*(D?.reflected?.45:1);}
    gas.visible=mode==='discharge'&&show(pose.gas)&&!show(pose.glow*.9);
    if(gas.visible)setPts(gas,(i,o,c)=>{const s=gasSeeds[i],[R,Z]=surface(lerp(.95,.2,(s.r+time*.2)%1),s.th,s.phi);o.set(...toXYZ(R,s.phi,Z));c.setRGB(.45,.65,1).multiplyScalar(pose.gas);return true;},160);
    pellets.visible=(mode==='discharge')&&show(pose.pellets);
    if(pellets.visible)setPts(pellets,(i,o,c)=>{const t=(time*2+i/12*6)%6/6;if(t>.55)return false;const k=t/.55;o.copy(pelletInj.from).lerp(pelletInj.to,k);c.setRGB(1,1,1).multiplyScalar(1-k*.6);return true;},12);
    const hv=(mode==='discharge'||mode==='divertor')&&show(pose.heat);heat.visible=hv;
    if(hv){const q=D?D.q:0,det=pose.detach||0,on=clamp(q/6)*(1-.85*det)+(D?.detached?0:.1);
      setPts(heat,(i,o,c)=>{const s=heatSeeds[i];if(mode==='divertor'&&s.u!==8)return false;const U=units[s.u],e=U.els[s.k],t=(s.s+time*.5)%1,th=e.theta+s.side*(1-t)*.5,[R,Z]=offset(th,e.phi-U.up*(1-t)*.06,lerp(-.12,VESSEL.d-.08,t));o.set(...toXYZ(R,e.phi-U.up*(1-t)*.06,Z));
        c.setRGB(1,.55,.2).multiplyScalar(on*(.4+.6*t)+(det>.5&&t<.5?.25:0));if(det>.3&&t<.5)c.setRGB(.7,.55,1).multiplyScalar(.6*det);return true;},heatN);}
    water.visible=mode==='divertor'&&show(pose.water);
    if(water.visible){const U=units[8],dT=pose.waterRise||0;setPts(water,(i,o,c)=>{const s=waterSeeds[i],u=(s.k+time*.18)%1,k=Math.min(88,Math.floor(u*89)),e=U.els[k],[R,Z]=offset(e.theta+s.off,e.phi,VESSEL.d-.02+s.lane*.006);o.set(...toXYZ(R,e.phi,Z));const w=clamp(u*dT/50);c.setRGB(lerp(.3,1,w),lerp(.6,.5,w),lerp(1,.3,w));return true;},220);}
  }
  return {group,update,counts,torus,lines,surf,islands,bmap,beams,pelletInj};
}
