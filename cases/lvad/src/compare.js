import * as T from 'three';
import {V,mesh,roundedBox,cylY,tube,lathe} from './geo.js';
import {pumpMaterials} from './materials.js';
import {spline} from './data.js';

// Line-up at one scale (mm): HeartMate XVE (pulsatile), HeartMate II (axial), HeartWare HVAD (centrifugal) and the
// HeartMate 3 bench pump (placed by world.js). Older devices are simplified shapes sized from review tables (示意).
export const CMP=Object.freeze({pos:[0,1.3,0],slots:{xve:-215,hm2:-75,hvad:40,hm3:140}});
const closed=pts=>[...pts,pts[0]];
export function createCompare(){
  const M=pumpMaterials(),root=new T.Group();root.position.set(...CMP.pos);root.scale.setScalar(.001);const spin={};
  const slot=k=>{const g=new T.Group();g.position.x=CMP.slots[k];root.add(g);const s=new T.Group();g.add(s);spin[k]=s;return s;};
  // plinths and a 10 cm bar
  const plinth=new T.MeshStandardMaterial({color:0x2a3236,roughness:.7});for(const k of Object.keys(CMP.slots))mesh(cylY(52,8,48),plinth,root,{p:[CMP.slots[k],-44,0]});
  const bar=new T.MeshStandardMaterial({color:0xd9e0d7,roughness:.5});mesh(new T.BoxGeometry(100,2,2),bar,root,{p:[-215,-56,62]});for(const x of [-265,-165])mesh(new T.BoxGeometry(2,8,2),bar,root,{p:[x,-56,62]});
  // HeartMate XVE: big titanium pusher-plate housing with valved inflow/outflow conduits
  const xve=slot('xve');mesh(lathe(closed([[.01,-20],[44,-20],[56,-12],[58,0],[56,12],[44,20],[.01,20]]),64),M.ti,xve,{r:[Math.PI/2,0,0],p:[0,10,0]});
  for(const s of [-1,1]){mesh(tube([[s*18,10,22],[s*24,10,52],[s*30,22,78]],13,24,20),M.graft,xve);mesh(cylY(15,16,24),M.tiDark,xve,{p:[s*20,10,30],r:[Math.PI/2,0,0]});}
  mesh(tube(spline([[0,-12,-10],[0,-30,-40],[20,-38,-70]],20),4.5,30,10),M.cable,xve);
  // HeartMate II: axial cylinder, inflow elbow, outflow with bend relief, cut window showing the helical rotor
  const hm2=slot('hm2');mesh(lathe(closed([[.01,-34],[16,-34],[21,-26],[21,26],[16,34],[.01,34]]),48),M.ti,hm2,{r:[0,0,Math.PI/2],p:[0,0,0]});
  mesh(tube([[-34,0,0],[-50,0,0],[-62,-10,0],[-64,-34,0]],10,24,18),M.sinter,hm2);mesh(tube([[34,0,0],[52,0,0],[66,14,0],[70,40,0]],8,24,18),M.graft,hm2);
  const rot=new T.Group();rot.position.z=21.5;hm2.add(rot);mesh(new T.CylinderGeometry(6,6,44,20),M.blade,rot,{r:[0,0,Math.PI/2]});
  for(let i=0;i<24;i++){const t=i/23,a=t*Math.PI*3;mesh(new T.BoxGeometry(2.2,1.2,9),M.blade,rot,{p:[-22+t*44,Math.cos(a)*7,Math.sin(a)*7-6],r:[a,0,0]});}
  mesh(tube(spline([[0,-20,0],[0,-40,10],[10,-44,40]],20),3.2,24,10),M.cable,hm2);
  // HVAD: low puck with an integrated short inflow cannula and side outflow
  const hv=slot('hvad');mesh(lathe(closed([[.01,0],[22,0],[25,4],[25,22],[20,28],[.01,28]]),48),M.ti,hv,{p:[0,-14,0]});mesh(cylY(10.5,22,32),M.sinter,hv,{p:[0,-25,0]});
  mesh(tube([[22,4,0],[40,4,0],[56,16,4],[60,40,6]],7,24,18),M.graft,hv);mesh(tube(spline([[-18,-6,12],[-34,-20,26],[-40,-40,40]],20),3,24,10),M.cable,hv);
  function update({time=0,spin:sp=1}={}){for(const k of Object.keys(spin))if(k!=='hm3')spin[k].rotation.y=time*.35*sp;}
  const anchors={xve:[-215,70,0],hm2:[-75,52,0],hvad:[40,44,0],hm3:[140,62,0],bar:[-215,-70,62]};
  return {root,update,anchor:k=>root.localToWorld(V(...anchors[k])),spin};
}
