import * as T from 'three';
import {DEVICES,PUBLIC,N1,rng,lerp,smooth} from './data.js';
import {V,canvasTex,mesh,bake,tube,cylY,roundedBox} from './geo.js';
import {createN1} from './n1.js';

// One cutaway slab of head tissue (back half, z ≤ 0) at KC scene units per mm; cortex surface at y = 0.
export const KC=.004;
export const SLAB=Object.freeze({x:84,z:22,stations:[-64,-32,0,32,64],
  layers:[['scalp',9,14,0xc99b7f],['skull',2,9,0xe8dfcc],['dura',1,2,0xd8c1a8],['csf',0,1,0xbcd6e0],['cortex',-3.5,0,0xd8a898],['white',-9,-3.5,0xeee2d6]]});
// gaps (mm, around a station x) where a layer is cut through for a device
const GAPS={scalp:[[0,7.5]],skull:[[0,1.2],[32,4.5],[64,PUBLIC.implantD/2+.3],[-32,.5]],dura:[[64,PUBLIC.implantD/2+.3],[0,3],[32,4.5],[-32,13]]};

export function createCompare(){
  const root=new T.Group(),k=KC,S=o=>new T.MeshStandardMaterial(o),devs={},anchors={};
  const mat={};for(const [n,,,c] of SLAB.layers)mat[n]=S({color:c,roughness:n==='skull'?.7:.55,transparent:n==='csf',opacity:n==='csf'?.5:1});
  const tissue=new T.Group();root.add(tissue);
  for(const [n,y0,y1] of SLAB.layers){
    // split the layer along x around its gaps
    const gaps=(GAPS[n]||[]).map(([c,h])=>[c-h,c+h]).sort((a,b)=>a[0]-b[0]);let x=-SLAB.x;const spans=[];
    for(const [a,b] of gaps){if(a>x)spans.push([x,a]);x=Math.max(x,b);}if(x<SLAB.x)spans.push([x,SLAB.x]);
    for(const [a,b] of spans)mesh(new T.BoxGeometry((b-a)*k,(y1-y0)*k,SLAB.z*k),mat[n],tissue,{p:[(a+b)/2*k,(y0+y1)/2*k,-SLAB.z/2*k]});}
  // superior sagittal sinus at the Stentrode station (示意 size)
  const vein=S({color:0x5a3c78,roughness:.4,transparent:true,opacity:.55,depthWrite:false,side:T.DoubleSide});
  mesh(cylY(4.2*k,SLAB.z*1.9*k,32,4.2*k,true),vein,tissue,{p:[-64*k,4.6*k,0],r:[Math.PI/2,0,0]});
  // tiny cortical folds on the cut face
  const sulc=S({color:0xa77565,roughness:.7});const r=rng(8);
  for(let i=0;i<14;i++){const x=-80+i*12+r()*4;if(SLAB.stations.some(s=>Math.abs(s-x)<6))continue;mesh(new T.BoxGeometry(.6*k,2.4*k,.4*k),sulc,tissue,{p:[x*k,-1.2*k,.2*k]});}
  bake(tissue);
  const metal=S({color:0xc3c8cd,roughness:.25,metalness:1}),gold=S({color:0xe2c46c,roughness:.25,metalness:1,emissive:0x4a3510,emissiveIntensity:.3}),
    silicon=S({color:0x3d4552,roughness:.3,metalness:.6}),film=new T.MeshPhysicalMaterial({map:canvasTex(256,256,(x,w)=>{x.fillStyle='#c9b27a';x.fillRect(0,0,w,w);x.fillStyle='#6f5a2a';for(let i=0;i<32;i++)for(let j=0;j<32;j++){x.beginPath();x.arc(4+i*8,4+j*8,1.6,0,7);x.fill();}}),roughness:.3,transparent:true,opacity:.9,side:T.DoubleSide}),
    cable=S({color:0x2a2e33,roughness:.6}),ti=S({color:0x9aa1a8,roughness:.35,metalness:1});
  const dev=id=>{const g=new T.Group();g.userData.home=V(SLAB.stations[DEVICES.findIndex(d=>d.id===id)]*k,0,0);g.position.copy(g.userData.home);root.add(g);devs[id]=g;return g;};
  // 1 Stentrode: nitinol stent (~8 × 40 mm, 示意) with 16 electrodes, inside the sinus, lead toward the neck
  {const g=dev('stentrode'),R=3.6,L=34;
    for(let h=0;h<2;h++){const pts=[];for(let i=0;i<=160;i++){const t=i/160,a=t*Math.PI*14+h*Math.PI;pts.push([Math.cos(a)*R*k,(4.6+Math.sin(a)*R)*k,(t-.5)*L*k]);}mesh(tube(pts,.12*k,320,4),metal,g);}
    for(let i=0;i<16;i++){const a=i*2.3,z=(i/15-.5)*L*.85;mesh(new T.SphereGeometry(.55*k,10,8),gold,g,{p:[Math.cos(a)*R*k,(4.6+Math.sin(a)*R)*k,z*k]});}
    mesh(tube([[0,4.6*k,L/2*k],[0,4.6*k,(L/2+8)*k],[0,3*k,(L/2+18)*k]],.35*k,24,6),cable,g);anchors.stentrode=V(0,9*k,0);}
  // 2 Layer 7: 1,024-electrode thin film on the cortex, ribbon out through a sub-millimetre slit
  {const g=dev('layer7');const f=new T.PlaneGeometry(24*k,16*k);f.rotateX(-Math.PI/2);mesh(f,film,g,{p:[0,.25*k,-2*k]});
    mesh(tube([[-11*k,.3*k,4*k],[-13*k,1.4*k,4*k],[-14*k,6*k,4.5*k],[-14*k,11*k,6*k]],.25*k,24,6),cable,g);anchors.layer7=V(0,3*k,0);}
  // 3 Utah array: 4 × 4 mm silicon base, 10 × 10 shanks 1.5 mm long at 0.4 mm pitch, wire bundle to a pedestal
  {const g=dev('utah');mesh(new T.BoxGeometry(4*k,.3*k,4*k),silicon,g,{p:[0,.15*k,0]});
    const sh=new T.ConeGeometry(.08*k,1.5*k,5);sh.rotateX(Math.PI);for(let i=0;i<10;i++)for(let j=0;j<10;j++)mesh(sh,silicon,g,{p:[(i-4.5)*.4*k,-.75*k,(j-4.5)*.4*k]});
    for(let i=0;i<10;i++)for(let j=0;j<10;j++)mesh(new T.SphereGeometry(.05*k,6,4),gold,g,{p:[(i-4.5)*.4*k,-1.48*k,(j-4.5)*.4*k]});
    mesh(tube([[0,.3*k,0],[.5*k,4*k,0],[0,9*k,0],[0,13*k,0]],.5*k,24,8),cable,g);mesh(cylY(7*k,4*k,40,8*k),ti,g,{p:[0,15*k,0]});mesh(cylY(4*k,3*k,32),ti,g,{p:[0,18.5*k,0]});
    anchors.utah=V(0,21*k,0);bake(g);}
  // 4 Connexus: cortical module in the skull, dense microwire bundle into cortex (sizes 示意), lead to the chest transceiver
  {const g=dev('connexus');mesh(cylY(4.2*k,6*k,40),ti,g,{p:[0,5*k,0]});
    const w=new T.CylinderGeometry(.02*k,.02*k,1.6*k,3);for(let i=0;i<421;i++){const a=i*2.39996,rr=Math.sqrt(i/421)*3.4;mesh(w,metal,g,{p:[Math.cos(a)*rr*k,1.2*k,Math.sin(a)*rr*k],shadow:false});}
    mesh(cylY(3.6*k,.8*k,32),silicon,g,{p:[0,2.2*k,0]});
    mesh(tube([[4*k,7*k,0],[9*k,9*k,4*k],[12*k,11*k,14*k],[12*k,11*k,30*k]],.5*k,24,6),cable,g);anchors.connexus=V(0,10*k,0);bake(g);}
  // 5 N1: the same implant model, threads into cortex 3–5 mm (16 of 64 drawn)
  {const g=dev('n1');const n=createN1({threads:false,scale:k});n.root.position.y=1*k;g.add(n.root);
    const tm=S({color:0xe4e9ec,roughness:.3,metalness:.6});
    for(let i=0;i<16;i++){const x=(i/15-.5)*16,z=((i*7)%5-2)*2,d=3+((i*5)%7)/3;mesh(tube([[(N1.R+.6)*k,1.95*k,0],[(N1.R+4)*k,.9*k,z*.5*k],[x*k,.4*k,z*k],[x*k,0,z*k],[x*k,-d*k,z*k]],.06*k,48,4),tm,g,{shadow:false});}
    anchors.n1=V(0,12*k,0);}
  function update(s){DEVICES.forEach((d,i)=>{const g=devs[d.id],t=smooth(i*.08,.45+i*.08,s.rise+s.place*.6);g.position.copy(g.userData.home);g.position.y+=(1-t)*30*k;});}
  const anchor=id=>anchors[id].clone().add(devs[id].position);
  return {root,update,anchor};
}
