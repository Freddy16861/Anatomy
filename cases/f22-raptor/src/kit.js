import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const V=(...p)=>new T.Vector3(...p),V2=(x,y)=>new T.Vector2(x,y);

export function canvasTex(w,h,draw,repeat=false){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t;}
export function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}

// One clipping plane shared by every ship material: the section view removes everything to starboard of z = CUT_Z.
export const CUT_Z=.72; // through the starboard engine's axis
export const CLIP=new T.Plane(new T.Vector3(0,0,-1),1e4);
const CUT_ON={value:0};
export function setSection(on){CLIP.constant=on?CUT_Z:1e4;CUT_ON.value=on?1:0;}
// Back faces seen through the cut are painted as a hatched section cap. Shell materials (the hollow hull skin)
// show a darker interior paint instead.
// camo: two-tone air-dominance grey drawn in object space (illustrative pattern, not the real disruptive scheme)
function capShader(mat,shell=false,camo=false){
  const back=shell?'gl_FragColor.rgb=gl_FragColor.rgb*.55+vec3(.05,.055,.06);':'float h=step(.8,fract((gl_FragCoord.x+gl_FragCoord.y)*.1));gl_FragColor.rgb=mix(vec3(.16,.17,.19),vec3(.62,.36,.24),h);';
  mat.onBeforeCompile=s=>{s.uniforms.uCut=CUT_ON;
    if(camo){s.vertexShader='varying vec3 vObj;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n  vObj=position;');
      s.fragmentShader='varying vec3 vObj;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      { vec3 p=vObj; float a=abs(fract(p.x*.16+p.z*.27+.1)-.5),b=abs(fract(p.x*.09-p.z*.31+.37)-.5),c=abs(fract(p.x*.23+p.z*.05+.6)-.5);
        float d=step(.62,a+b+c*.6)*smoothstep(-.5,.1,p.y); diffuseColor.rgb*=mix(1.,.78,d); }`);}
    s.fragmentShader='uniform float uCut;\n'+s.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>
    if(!gl_FrontFacing&&uCut>.5){${back}}`);};
  mat.customProgramCacheKey=()=>(shell?'f22-shell':'f22-cap')+(camo?'-camo':'');return mat;
}
export const BASE={
  // F-22 "Air Dominance" two-tone grey with a slight metallic sheen (FS 36375 / 36170 approximations)
  skin:{color:0x7c838a,metalness:.3,roughness:.55,shell:true,camo:true},
  skinDark:{color:0x585e64,metalness:.28,roughness:.58,shell:true},
  edge:{color:0x55595e,metalness:.3,roughness:.6,shell:true},
  intake:{color:0x101214,metalness:.1,roughness:.9,shell:true},
  canopy:{color:0x6b5320,metalness:.85,roughness:.08,transparent:true,opacity:.55,shell:true},
  glass:{color:0x1a2a36,metalness:.6,roughness:.12,shell:true},
  black:{color:0x1b1d1f,metalness:.2,roughness:.7,shell:true},
  dark:{color:0x2f3438,metalness:.45,roughness:.5,shell:true},
  steel:{color:0xa3abb2,metalness:.9,roughness:.3,shell:true},
  ti:{color:0x8a8478,metalness:.85,roughness:.38,shell:true},
  hot:{color:0x6a5a4c,metalness:.8,roughness:.45,shell:true},
  inconel:{color:0x9a8f80,metalness:.85,roughness:.35,shell:true},
  copper:{color:0xb4683c,metalness:.85,roughness:.35,shell:true},
  white:{color:0xe9ebea,metalness:.05,roughness:.5,shell:true},
  yellow:{color:0xe0b324,metalness:.1,roughness:.55,shell:true},
  olive:{color:0x5b5f48,metalness:.2,roughness:.6,shell:true},
  radar:{color:0xb59d5b,metalness:.7,roughness:.35,shell:true},
  fuel:{color:0x4f8fb3,metalness:.1,roughness:.5,transparent:true,opacity:.55,shell:true},
  seat:{color:0x2b2f2a,metalness:.2,roughness:.75,shell:true},
  lamp:{color:0xfff2d0,metalness:0,roughness:.6,emissive:0xfff0c8,emissiveIntensity:.9}
};
const sysMats=new Map();
// Each system owns its own material set so selection can tint it alone.
export function mats(sys){
  if(!sysMats.has(sys)){const o={};for(const [k,{shell,camo,...v}] of Object.entries(BASE)){o[k]=capShader(new T.MeshStandardMaterial({...v,side:T.DoubleSide,clippingPlanes:[CLIP]}),shell,camo);o[k].userData.base={transparent:!!v.transparent,opacity:v.opacity??1};}sysMats.set(sys,o);}
  return sysMats.get(sys);
}
export function tintSystem(sys,on){const m=sysMats.get(sys);if(!m)return;for(const [k,mat] of Object.entries(m)){if(k==='lamp')continue;mat.emissive.setHex(on?0x3a6f9a:0x000000);mat.emissiveIntensity=on?.22:0;}}
// X-ray: draw a system through everything in front of it, half transparent (machinery below the deck).
export function xraySystem(sys,on){const m=sysMats.get(sys);if(!m)return;for(const mat of Object.values(m)){if(mat.depthTest===!on)continue;const b=mat.userData.base||{transparent:false,opacity:1};mat.depthTest=!on;mat.transparent=on||b.transparent;mat.opacity=on?.72*b.opacity:b.opacity;mat.depthWrite=!on&&!b.transparent;mat.needsUpdate=true;}}
export function fadeSystem(sys,op){const m=sysMats.get(sys);if(!m)return;for(const mat of Object.values(m)){const b=mat.userData.base||{transparent:false,opacity:1},t=op<.999||b.transparent;if(mat.transparent!==t){mat.transparent=t;mat.needsUpdate=true;}mat.opacity=op*b.opacity;mat.depthWrite=!t||op>.6&&!b.transparent;}}

// ---------- primitive helpers ----------
export const add=(p,geo,mat,pos=[0,0,0])=>{const m=new T.Mesh(geo,mat);m.position.set(...pos);p.add(m);return m;};
export const blk=(p,x0,x1,y0,y1,z0,z1,mat)=>add(p,new T.BoxGeometry(Math.abs(x1-x0),Math.abs(y1-y0),Math.abs(z1-z0)),mat,[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2]);
export const cyl=(p,r,y0,y1,mat,x=0,z=0,seg=24,r2=r)=>add(p,new T.CylinderGeometry(r2,r,y1-y0,seg),mat,[x,(y0+y1)/2,z]);
export function rod(p,a,b,r,mat,seg=10){const A=V(...a),B=V(...b),d=B.clone().sub(A),m=add(p,new T.CylinderGeometry(r,r,d.length(),seg),mat);m.position.copy(A).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return m;}
export const tube=(p,pts,r,mat,seg=48)=>add(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),seg,r,8,false),mat);
// Rod between two points, updated in place (for moving cables).
export function stretch(m,a,b){const A=V(...a),B=V(...b),d=B.clone().sub(A),l=d.length();m.position.copy(A).addScaledVector(d,.5);m.scale.set(1,Math.max(1e-3,l),1);if(l>1e-6)m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());}
// Vertical prism from a 2D outline (x, z), optionally tapered to a second outline at the top.
export function prism(p,bot,y0,top,y1,mat){
  const n=bot.length,pos=[],idx=[];
  bot.forEach(([x,z])=>pos.push(x,y0,z));top.forEach(([x,z])=>pos.push(x,y1,z));
  for(let i=0;i<n;i++){const j=(i+1)%n;idx.push(i,j,n+j,i,n+j,n+i);}
  for(let i=1;i<n-1;i++){idx.push(0,i+1,i);idx.push(n,n+i,n+i+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);
  const ng=g.toNonIndexed();ng.computeVertexNormals();return add(p,ng,mat);
}
// Flat polygon in the horizontal plane at height y.
export function plate(p,pts,y,mat,thick=0){
  const s=new T.Shape(pts.map(([x,z])=>V2(x,-z)));
  const g=thick?new T.ExtrudeGeometry(s,{depth:thick,bevelEnabled:false}):new T.ShapeGeometry(s);
  g.rotateX(-Math.PI/2);g.translate(0,y,0);return add(p,g,mat);
}

// Merge static meshes per material inside a group (keeps detail, cuts draw calls).
function flatten(group){
  const by=new Map(),meshes=[];group.updateMatrixWorld(true);const inv=group.matrixWorld.clone().invert();
  const walk=o=>{for(const c of [...o.children]){if(c.userData.keep)continue;if(c.isMesh&&!c.isInstancedMesh)meshes.push(c);else if(!c.isMesh)walk(c);}};walk(group);
  for(const o of meshes){const g=o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)),flat=g.index?g.toNonIndexed():g;
    for(const k of Object.keys(flat.attributes))if(!['position','normal','uv'].includes(k))flat.deleteAttribute(k);
    if(!flat.attributes.uv)flat.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(flat.attributes.position.count*2),2));
    if(!flat.attributes.normal)flat.computeVertexNormals();
    if(!by.has(o.material))by.set(o.material,[]);by.get(o.material).push(flat);o.parent.remove(o);}
  const prune=o=>{for(const c of [...o.children])if(!c.isMesh&&!c.userData.keep){prune(c);if(!c.children.length)o.remove(c);}};prune(group);
  return [...by].map(([mat,geos])=>({mat,geo:mergeGeometries(geos)}));
}
export function bake(group,pickable=[],system=group.userData.system,shadow=true){
  let parts=0;group.traverse(o=>{if(o.isMesh)parts+=o.isInstancedMesh?o.count:1;});
  for(const {mat,geo} of flatten(group)){const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=shadow;m.userData.system=system;group.add(m);pickable.push(m);}
  return parts;
}
// Merge a detached group into {geo, mat} pairs, for shared aircraft geometry.
export function mergeParts(group){return flatten(group);}
