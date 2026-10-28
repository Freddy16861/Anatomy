import * as T from 'three';
import {PATIENT,lerp} from './data.js';
import {mesh,loft,roundedBox} from './geo.js';
import {bodyMaterials} from './materials.js';

// A supine patient (示意 proportions, 1.75 m) in tabletop coordinates: z runs from the crown (magnet end) to the
// feet, y up from the mattress. The group is parented to the sliding top so the body rides into the bore with it.
const BACK=.035,HZ=PATIENT.crownMargin+PATIENT.headR+.02;
const TORSO=[[.255,.1,.1],[.3,.2,.13],[.34,.37,.17],[.45,.39,.22],[.6,.34,.21],[.76,.31,.19],[.88,.35,.2],[.98,.34,.18]];
function limb(a,b,ra,rb,n=8){const pts=[],sz=[];for(let i=0;i<=n;i++){const t=i/n,r=lerp(ra,rb,t);pts.push([lerp(a[0],b[0],t),BACK+r*.92,lerp(a[2],b[2],t)]);sz.push(r);}
  return loft(pts,(k)=>({w:sz[k]*2,h:sz[k]*1.85,p:2.05}),{up:()=>[0,1,0],ring:22});}
export function createPatient(){
  const M=bodyMaterials(),root=new T.Group();
  const path=TORSO.map(([z,,h])=>[0,BACK+h/2,z]);
  mesh(loft(path,(k)=>({w:TORSO[k][1],h:TORSO[k][2],p:2.6}),{ring:36,up:()=>[0,1,0]}),M.skin,root,{sys:'patient'});
  const g=TORSO.slice(2).map(([z,w,h])=>[z,w+.012,h+.012]);
  mesh(loft(g.map(([z,,h])=>[0,BACK+h/2+.002,z]),(k)=>({w:g[k][1],h:g[k][2],p:2.8}),{ring:36,up:()=>[0,1,0]}),M.gown,root,{sys:'patient'});
  const head=mesh(new T.SphereGeometry(1,40,28),M.skin,root,{p:[0,BACK+PATIENT.headR*.95,HZ],sys:'patient'});head.scale.set(.076,.095,.105);
  mesh(new T.SphereGeometry(1,28,18),M.hair,root,{p:[0,BACK+PATIENT.headR*.82,HZ-.012],s:[.079,.085,.1],sys:'patient'});
  mesh(new T.SphereGeometry(1,16,12),M.skin,root,{p:[0,BACK+PATIENT.headR*.95+.093,HZ+.03],s:[.014,.02,.026],sys:'patient'});
  for(const s of [-1,1]){mesh(new T.SphereGeometry(.014,12,8),M.plug,root,{p:[s*.078,BACK+.09,HZ+.01],sys:'patient'});
    mesh(limb([s*.215,0,.34],[s*.235,0,.66],.047,.038),M.gown,root,{sys:'patient'});mesh(limb([s*.235,0,.66],[s*.23,0,.94],.036,.028),M.skin,root,{sys:'patient'});
    mesh(roundedBox(.05,.025,.09,.012),M.skin,root,{p:[s*.228,BACK+.03,.99],sys:'patient'});
    mesh(limb([s*.09,0,.98],[s*.085,0,1.42],.078,.055),M.skin,root,{sys:'patient'});mesh(limb([s*.085,0,1.42],[s*.08,0,1.8],.052,.035),M.skin,root,{sys:'patient'});
    mesh(roundedBox(.07,.12,.06,.025),M.skin,root,{p:[s*.08,BACK+.07,1.82],sys:'patient'});}
  mesh(roundedBox(.44,.13,.96,.06),M.blanket,root,{p:[0,BACK+.08,1.42],sys:'patient'});mesh(roundedBox(.38,.2,.12,.05),M.blanket,root,{p:[0,BACK+.1,1.84],sys:'patient'});
  return {root};
}
