import * as T from 'three';
import {PUBLIC,hash,frac,smooth,clamp,lerp} from './data.js';
import {mesh} from './geo.js';
import {satColor} from './materials.js';

// Micro view of the fibre pack (1 µm = 1 mm in the scene). Fibre size from the OXYPLUS datasheet (380/200 µm, 90 µm
// wall); fibre pitch, red cells (drawn 4× larger), gas molecules and paths are 示意.
export const MICRO=Object.freeze({pos:[0,4,3],len:2400,pitch:560,layers:[0,420,840],hxZ:-760,rbcScale:4});
const R=PUBLIC.fiberOD/2,RI=PUBLIC.fiberID/2;
// Fibres: [axis 'x'|'y', offset across, z].
export const FIBRES=(()=>{const f=[];MICRO.layers.forEach((z,i)=>{const ax=i%2?'y':'x',sh=i===2?MICRO.pitch/2:0;for(let k=-1;k<=1;k++)f.push([ax,k*MICRO.pitch+sh,z]);});return f;})();
// Push a point out of every fibre (the cell slips round it).
export function deflect(p){for(const [ax,c,z] of FIBRES){const a=ax==='x'?1:0,dy=p[a]-c,dz=p[2]-z,d=Math.hypot(dy,dz),min=R+22;if(d<min){const k=min/Math.max(d,1e-6);p[a]=c+dy*k;p[2]=z+dz*k;}}return p;}
export function rbcAt(i,t,speed=1){const x=(hash(i)-.5)*1900,y=(hash(i+300)-.5)*1900,z=-1200+frac(hash(i+600)+t*.06*speed)*2900;return deflect([x,y,z]);}
export const RBC_N=240;

export function createFibers(){
  const root=new T.Group();root.scale.setScalar(.001);root.position.set(...MICRO.pos);
  const M={pmp:new T.MeshPhysicalMaterial({color:0xf3f1ea,roughness:.55,transparent:true,opacity:.5,clearcoat:.3,side:T.DoubleSide,depthWrite:false}),
    end:new T.MeshStandardMaterial({color:0xe9e5da,roughness:.7,side:T.DoubleSide}),gas:new T.MeshStandardMaterial({color:0x7ee0a0,emissive:0x2f9a58,emissiveIntensity:.6,transparent:true,opacity:.35,depthWrite:false}),
    hx:new T.MeshPhysicalMaterial({color:0xd8bb7c,roughness:.5,transparent:true,opacity:.6,depthWrite:false,side:T.DoubleSide}),water:new T.MeshStandardMaterial({color:0x7cc4ff,emissive:0x2a6fb0,emissiveIntensity:.5,transparent:true,opacity:.45,depthWrite:false}),
    rbc:new T.MeshStandardMaterial({roughness:.45,emissive:0x200000}),o2:new T.MeshStandardMaterial({color:0x9fd4ff,emissive:0x4a9cff,emissiveIntensity:.9}),co2:new T.MeshStandardMaterial({color:0xb9bec4,emissive:0x555a60,emissiveIntensity:.4})};
  const L=MICRO.len,fib=(ax,c,z,outer,inner,lumen)=>{const g=new T.Group();g.position.set(ax==='x'?0:c,ax==='x'?c:0,z);if(ax==='x')g.rotation.z=Math.PI/2;root.add(g);
    mesh(new T.CylinderGeometry(R,R,L,48,1,true),outer,g,{shadow:false});mesh(new T.CylinderGeometry(RI,RI,L,32,1,true),outer,g,{shadow:false});mesh(new T.CylinderGeometry(RI*.98,RI*.98,L,24),lumen,g,{shadow:false});
    for(const s of [-1,1]){const r=mesh(new T.RingGeometry(RI,R,48),inner,g,{p:[0,s*L/2,0],shadow:false});r.rotation.x=Math.PI/2;}return g;};
  for(const [ax,c,z] of FIBRES)fib(ax,c,z,M.pmp,M.end,M.gas);
  const hxs=[-1,0,1].map(k=>fib('y',k*MICRO.pitch+MICRO.pitch/2,MICRO.hxZ,M.hx,M.end,M.water));
  const q=new T.Object3D(),col=new T.Color();
  const rbc=new T.InstancedMesh(new T.CylinderGeometry(4*MICRO.rbcScale,4*MICRO.rbcScale,1.8*MICRO.rbcScale,14),M.rbc,RBC_N);root.add(rbc);
  const ON=140,CN=90,o2=new T.InstancedMesh(new T.SphereGeometry(9,8,6),M.o2,ON),co2=new T.InstancedMesh(new T.SphereGeometry(10,8,6),M.co2,CN);root.add(o2,co2);
  for(const m of [rbc,o2,co2])m.frustumCulled=false;
  // gas molecules cross the wall of the oxygenation fibres: O2 out of the lumen into blood, CO2 the other way
  function mol(m,n,t,outward,show,seed){for(let i=0;i<n;i++){const f=FIBRES[Math.floor(hash(i+seed)*FIBRES.length)],[ax,c,z]=f,a=hash(i+seed+1)*Math.PI*2,s=(hash(i+seed+2)-.5)*L*.8,k=frac(hash(i+seed+3)+t*.35);
      const r=outward?lerp(RI*.6,R+140,k):lerp(R+140,RI*.6,k),py=c+Math.cos(a)*r,pz=z+Math.sin(a)*r;q.position.set(ax==='x'?s:py,ax==='x'?py:s,pz);q.scale.setScalar(show*(k<.92?1:(1-k)/.08));q.updateMatrix();m.setMatrixAt(i,q.matrix);}m.instanceMatrix.needsUpdate=true;}
  function update(s,time){const ox=s.ox,speed=(ox?.Q||4.5)/4.5;
    for(let i=0;i<RBC_N;i++){const p=rbcAt(i,time,speed),S=lerp(ox?.Spre??.66,lerp(ox?.Spre??.66,ox?.Spost??.99,s.color??1),smooth(-150,1100,p[2]));q.position.set(...p);q.rotation.set(hash(i+9)*3,hash(i+19)*3,0);q.scale.setScalar(clamp(s.blood??1));q.updateMatrix();rbc.setMatrixAt(i,q.matrix);rbc.setColorAt(i,satColor(S,col));}
    rbc.instanceMatrix.needsUpdate=true;rbc.instanceColor.needsUpdate=true;
    mol(o2,ON,time,true,s.gas??0,11);mol(co2,CN,time,false,s.gas??0,511);
    for(const g of hxs)g.visible=(s.hx??0)>.02;M.hx.opacity=.6*(s.hx??0);M.water.opacity=.45*(s.hx??0);}
  return {root,update,M};
}
