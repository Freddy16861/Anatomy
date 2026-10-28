import * as T from 'three';
import {WG,enginePath,slatX,rowY,waveguide} from './data.js';
import {V,mesh} from './geo.js';
import {bodyMaterials} from './materials.js';

// Light-path overlay in glasses-frame millimetres: the engine ray, the expander branches, the rays into the
// pupil (brightness from the facet-chain model) and the faint forward leakage. Each tube is revealed by drawRange.
const COLORS={R:0xff5a4a,G:0x5cff8a,B:0x5aa0ff,W:0xeaf6ff};
function tubeAlong(pts,r){const c=new T.CurvePath();for(let i=1;i<pts.length;i++)c.add(new T.LineCurve3(V(...pts[i-1]),V(...pts[i])));return new T.TubeGeometry(c,Math.max(8,(pts.length-1)*6),r,8,false);}
export function createOptics(){
  const root=new T.Group(),W=waveguide(),mats=[],tubes=[];
  const mat=(op=1)=>{const m=new T.MeshBasicMaterial({color:COLORS.W,transparent:true,opacity:op,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});mats.push(m);return m;};
  const add=(pts,r,op,stage)=>{const g=tubeAlong(pts,r),m=new T.Mesh(g,mat(op));m.renderOrder=6;m.userData.stage=stage;m.userData.count=g.index.count;g.setDrawRange(0,0);root.add(m);tubes.push(m);return m;};
  const main=add(enginePath(),.42,1,'engine');
  const y0=11,yEnd=rowY(WG.rows.n-1);
  // expander: light continues toward the nose, each slat sends a share down through the output rows
  add([[slatX(0)-1.5,y0,WG.z],[slatX(WG.slats.n-1),y0,WG.z]],.36,.9,'expand');
  W.s1.forEach((v,i)=>add([[slatX(i),y0,WG.z],[slatX(i),yEnd,WG.z]],.16+v*1.6,.35+v*4,'expand'));
  // out-coupled rays to the pupil, weighted by the 2D facet grid
  const eye=WG.eye,max=Math.max(...W.grid.flat());
  W.grid.forEach((row,i)=>row.forEach((v,j)=>add([[slatX(i),rowY(j),WG.z],[eye[0]+(slatX(i)-eye[0])*.06,eye[1]+(rowY(j)-eye[1])*.06,eye[2]]],.08+.22*v/max,.15+.7*v/max,'out')));
  // ~2 % leaks forward through the push lens
  W.grid.forEach((row,i)=>row.forEach((v,j)=>{if((i+j)%2)return;add([[slatX(i),rowY(j),WG.z+.9],[slatX(i),rowY(j)-2,WG.z+18]],.06,.12,'leak');}));
  // eye: sclera, iris and pupil looking forward (+z), cornea at the pupil point
  const B=bodyMaterials(),eyeG=new T.Group();eyeG.position.set(eye[0],eye[1],eye[2]-WG.eyeR);root.add(eyeG);
  mesh(new T.SphereGeometry(WG.eyeR,40,28),B.eye,eyeG,{shadow:false});mesh(new T.CircleGeometry(5.6,32),B.iris,eyeG,{p:[0,0,WG.eyeR-.25],shadow:false});mesh(new T.CircleGeometry(WG.pupil/2,24),B.pupil,eyeG,{p:[0,0,WG.eyeR-.2],shadow:false});
  const cornea=new T.Mesh(new T.SphereGeometry(7.8,32,16,0,Math.PI*2,0,.9),new T.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.18,roughness:0,clearcoat:1,depthWrite:false}));cornea.rotation.x=Math.PI/2;cornea.position.z=WG.eyeR-6.2;eyeG.add(cornea);
  root.visible=false;
  function update(s){
    const col=COLORS[s.led]||COLORS.W;
    for(const m of tubes){const f=m.userData.stage==='engine'?s.engine:m.userData.stage==='expand'?s.expand:m.userData.stage==='out'?s.out:s.leak;
      m.geometry.setDrawRange(0,Math.floor(m.userData.count*f/3)*3);m.visible=f>0;m.material.color.setHex(col);}
    main.material.opacity=1;}
  return {root,update,eye:eyeG};
}
