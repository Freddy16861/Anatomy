import * as T from 'three';
import {heartSDF,HEART_CENTER,AORTA,PA,APEX,CHAMBERS,projectOut,spline} from './data.js';
import {V,mesh,tube,starSurface,noise3} from './geo.js';
import {heartMaterials} from './materials.js';

// A dilated failing heart (heart mm: x = patient's left, y = up, z = anterior; origin = LV centre). The muscle is one
// smooth surface marched out of the chamber SDF; great vessels and coronaries are tubes laid on it. Proportions 示意.
export function createHeart(){
  const M=heartMaterials(),root=new T.Group(),beat=new T.Group();root.add(beat);
  // beat scales about the apex so the pump seated there stays put
  beat.position.set(...APEX);const body=new T.Group();body.position.set(-APEX[0],-APEX[1],-APEX[2]);beat.add(body);
  const dir=(u,v)=>{const th=u*Math.PI*2,ph=v*Math.PI;return [Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th)];};
  const g=starSurface(heartSDF,HEART_CENTER,dir,128,84,130,{displace:geo=>{const p=geo.attributes.position,n=new T.Vector3();geo.computeVertexNormals();const nn=geo.attributes.normal;
    for(let i=0;i<p.count;i++){n.fromBufferAttribute(nn,i);const k=noise3(p.getX(i)*.06,p.getY(i)*.06,p.getZ(i)*.06)*1.1;p.setXYZ(i,p.getX(i)+n.x*k,p.getY(i)+n.y*k,p.getZ(i)+n.z*k);}}});
  const muscle=mesh(g,M.muscle,body,{sys:'heart'});
  // great vessels
  const ao=spline(AORTA.pts,90);mesh(tube(ao,AORTA.r,140,28),M.aorta,body,{sys:'aorta'});
  for(const [k,b] of [[.32,[-14,150,6]],[.4,[0,152,-6]],[.48,[14,146,-16]]].entries()){const s=ao[Math.round(b[0]*(ao.length-1))];mesh(tube([s,[s[0]+(b[1][0]-s[0])*.4,s[1]+18,s[2]+(b[1][2]-s[2])*.4],b[1]],5.5-k*.6,24,12),M.aorta,body,{sys:'aorta'});}
  mesh(tube(spline(PA.pts,40),PA.r,60,24),M.pa,body,{sys:'pa'});
  for(const s of [-1,1])mesh(tube([PA.pts.at(-1),[PA.pts.at(-1)[0]+s*16,88,-6],[PA.pts.at(-1)[0]+s*36,84,-18]],9,20,14),M.pa,body,{sys:'pa'});
  const ra=CHAMBERS.ra.c;mesh(tube([[ra[0]-4,ra[1]+18,ra[2]-6],[ra[0]-6,ra[1]+60,ra[2]-8]],11,10,16),M.vein,body,{sys:'vein'});mesh(tube([[ra[0]+2,ra[1]-20,ra[2]-8],[ra[0]+6,ra[1]-62,ra[2]-14]],12,10,16),M.vein,body,{sys:'vein'});
  const la=CHAMBERS.la.c;for(const [x,y] of [[-14,8],[-14,-8],[16,8],[16,-8]])mesh(tube([[la[0]+x*.7,la[1]+y*.7,la[2]-12],[la[0]+x*1.9,la[1]+y*1.5,la[2]-40]],5.5,8,12),M.vein,body,{sys:'vein'});
  // coronaries laid on the surface: LAD (anterior groove), circumflex, right coronary; fat in the grooves
  const lay=(pts,r,mat,gap)=>{const P=spline(pts.map(p=>projectOut(p,gap)),48).map(p=>projectOut(p,gap));mesh(tube(P,r,80,10),mat,body,{sys:'coronary'});return P;};
  lay([[-16,40,34],[-14,22,44],[-4,4,48],[8,-14,46],[18,-30,38]],2.6,M.fat,1.2);lay([[-16,40,34],[-14,22,44],[-4,4,48],[8,-14,46],[18,-30,38]],1.5,M.artery,2.6);
  lay([[-4,36,-6],[18,28,-14],[34,12,-20],[38,-6,-18]],1.4,M.artery,2);lay([[-32,30,30],[-50,16,20],[-60,-2,2],[-52,-18,-16]],1.6,M.artery,2);
  lay([[-20,32,40],[-10,14,50],[2,-6,52],[14,-24,44]],1.2,M.vein,2.2);
  const mats=[M.muscle,M.aorta,M.pa,M.artery,M.vein,M.fat];
  let alphaKey=-1;
  function update({beat:e=0,alpha=1}={}){const k=1-.045*e;beat.scale.set(k,1-.02*e,k);
    if(alpha!==alphaKey){alphaKey=alpha;for(const m of mats){m.opacity=alpha;m.depthWrite=alpha>.95;m.needsUpdate=true;}}}
  return {root,beat,body,muscle,M,update};
}
