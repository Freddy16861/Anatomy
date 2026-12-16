import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const V=(...p)=>new T.Vector3(...p);

export function canvasTex(w,h,draw,repeat=false){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t;}
export const cylY=(r,h,seg=32,r2=r,open=false)=>new T.CylinderGeometry(r2,r,h,seg,1,open);
// Lathe about y; profile [radius, y], ascending y keeps the normals outward.
export function lathe(profile,seg=48,phi0=0,phi=Math.PI*2){const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),seg,phi0,phi);g.computeVertexNormals();return g;}
// Outer size is exactly W×H×d: the extrude bevel grows the outline by 0.9·r, so the shape is drawn that much smaller.
export function roundedBox(W,H,d,r=.01,seg=3){const b=r*.9,w=W-2*b,h=H-2*b;r=Math.min(r,w/2-1e-4,h/2-1e-4,d/2-1e-4);const s=new T.Shape(),x=w/2-r,y=h/2-r;s.moveTo(-x,-h/2);s.lineTo(x,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-y);s.lineTo(w/2,y);s.quadraticCurveTo(w/2,h/2,x,h/2);s.lineTo(-x,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,y);s.lineTo(-w/2,-y);s.quadraticCurveTo(-w/2,-h/2,-x,-h/2);
  const g=new T.ExtrudeGeometry(s,{depth:Math.max(1e-4,d-2*r),bevelEnabled:true,bevelThickness:r,bevelSize:b,bevelSegments:seg,curveSegments:seg*2});g.translate(0,0,-Math.max(1e-4,d-2*r)/2);g.computeVertexNormals();return g;}
// A profile shape extruded along z, centred on z = 0.
export function extrude(shape,depth,bevel=0,seg=2){const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:seg,curveSegments:24});g.translate(0,0,-depth/2);g.computeVertexNormals();return g;}
export function tube(points,r,seg=64,rs=8,closed=false){return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>p.isVector3?p:V(...p)),closed,'catmullrom',.5),seg,r,rs,closed);}

export function mesh(geo,mat,parent,{p=[0,0,0],r=[0,0,0],s=null,sys,keep=false,shadow=true}={}){const m=new T.Mesh(geo,mat);m.position.set(...p);m.rotation.set(...r);if(s!=null)typeof s==='number'?m.scale.setScalar(s):m.scale.set(...s);m.castShadow=m.receiveShadow=shadow;if(sys)m.userData.system=sys;if(keep)m.userData.keep=true;parent.add(m);return m;}

// Merge a group's static child meshes per material (keeps detail, cuts draw calls).
export function bake(group){
  const by=new Map();group.updateMatrixWorld(true);const inv=group.matrixWorld.clone().invert();
  const list=[],walk=o=>{for(const c of o.children){if(c.userData.dynamic||c.userData.keep)continue;if(c.isMesh)list.push(c);else walk(c);}};walk(group);
  if(list.length<2)return;
  for(const o of list){const g=o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)),flat=g.index?g.toNonIndexed():g;
    for(const k of Object.keys(flat.attributes))if(!['position','normal','uv'].includes(k))flat.deleteAttribute(k);
    if(!flat.attributes.uv)flat.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(flat.attributes.position.count*2),2));
    const key=o.material;if(!by.has(key))by.set(key,{geos:[],sys:o.userData.system});by.get(key).geos.push(flat);o.parent.remove(o);}
  const prune=o=>{for(const c of [...o.children])if(!c.isMesh&&!c.userData.dynamic&&!c.userData.keep){prune(c);if(!c.children.length)o.remove(c);}};prune(group);
  for(const [mat,{geos,sys}] of by){const m=new T.Mesh(mergeGeometries(geos),mat);m.castShadow=m.receiveShadow=true;m.userData.system=sys??group.userData.system;group.add(m);}
}

// Star-shaped surface from a signed distance function: every direction from `c` is marched out to the zero set.
// `param(u,v)` returns a unit direction; u wraps around, v runs pole to pole.
export function starSurface(sdf,c,param,nu,nv,tmax,{closeU=true,displace=null}={}){
  const pos=[],uv=[],idx=[],cols=nu+(closeU?1:0),p=new T.Vector3();
  for(let j=0;j<=nv;j++)for(let i=0;i<cols;i++){const u=i/nu,v=j/nv,d=param(u,v);
    let lo=0,hi=tmax;const at=t=>sdf(c[0]+d[0]*t,c[1]+d[1]*t,c[2]+d[2]*t);
    // march outward to the last inside→outside crossing, then bisect
    let last=0;for(let k=1;k<=28;k++){const t=tmax*k/28;if(at(t)<0)last=t;}lo=last;hi=Math.min(tmax,last+tmax/28);
    for(let k=0;k<18;k++){const m=(lo+hi)/2;if(at(m)<0)lo=m;else hi=m;}
    p.set(c[0]+d[0]*lo,c[1]+d[1]*lo,c[2]+d[2]*lo);pos.push(p.x,p.y,p.z);uv.push(u,v);}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*cols+i,b=j*cols+(i+1)%cols,cc=(j+1)*cols+i,dd=(j+1)*cols+(i+1)%cols;idx.push(a,cc,b,b,cc,dd);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  if(displace){displace(g);g.computeVertexNormals();}
  return g;
}
// Smooth signed-distance helpers.
export const sdEllipsoid=(x,y,z,c,r)=>{const px=(x-c[0])/r[0],py=(y-c[1])/r[1],pz=(z-c[2])/r[2],k0=Math.hypot(px,py,pz),k1=Math.hypot(px/r[0],py/r[1],pz/r[2]);return k0*(k0-1)/Math.max(k1,1e-9);};
export const sdCapsule=(x,y,z,a,b,r)=>{const pa=[x-a[0],y-a[1],z-a[2]],ba=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],h=Math.max(0,Math.min(1,(pa[0]*ba[0]+pa[1]*ba[1]+pa[2]*ba[2])/(ba[0]**2+ba[1]**2+ba[2]**2)));return Math.hypot(pa[0]-ba[0]*h,pa[1]-ba[1]*h,pa[2]-ba[2]*h)-r;};
export const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};
export const smax=(a,b,k)=>-smin(-a,-b,k);

// Value noise in 3D (deterministic), smooth, roughly in [-1,1].
const PERM=(()=>{const p=[];for(let i=0;i<256;i++)p[i]=i;let s=1234567;for(let i=255;i>0;i--){s=(s*16807)%2147483647;const j=s%(i+1);[p[i],p[j]]=[p[j],p[i]];}return p.concat(p);})();
const fade=t=>t*t*t*(t*(t*6-15)+10),gl=(h,x,y,z)=>{const u=h&15,a=u<8?x:y,b=u<4?y:u===12||u===14?x:z;return ((u&1)?-a:a)+((u&2)?-b:b);};
export function noise3(x,y,z){const X=Math.floor(x)&255,Y=Math.floor(y)&255,Z=Math.floor(z)&255;x-=Math.floor(x);y-=Math.floor(y);z-=Math.floor(z);const u=fade(x),v=fade(y),w=fade(z),P=PERM;
  const A=P[X]+Y,AA=P[A]+Z,AB=P[A+1]+Z,B=P[X+1]+Y,BA=P[B]+Z,BB=P[B+1]+Z,L=(a,b,t)=>a+(b-a)*t;
  return L(L(L(gl(P[AA],x,y,z),gl(P[BA],x-1,y,z),u),L(gl(P[AB],x,y-1,z),gl(P[BB],x-1,y-1,z),u),v),L(L(gl(P[AA+1],x,y,z-1),gl(P[BA+1],x-1,y,z-1),u),L(gl(P[AB+1],x,y-1,z-1),gl(P[BB+1],x-1,y-1,z-1),u),v),w);}

// Clone a material with a little emissive for selection highlight, cached per material.
export function highlighter(){const cache=new Map();return m=>{if(!cache.has(m)){const h=m.clone();h.emissive=new T.Color(0xff8a55);h.emissiveIntensity=.32;cache.set(m,h);}return cache.get(m);};}

// Sweep a superellipse section along a path. section(k, u) → {w, h, p?, dx?, dy?} for point k (u = k/(n−1)).
// up(k) gives the section's "height" direction; closed joins the ends, otherwise both ends are capped.
export function loft(path,section,{closed=false,up=()=>[0,1,0],ring=28}={}){
  const P=path.map(p=>p.isVector3?p:V(...p)),n=P.length,pos=[],uv=[],idx=[],cols=ring+1;
  for(let k=0;k<n;k++){const a=P[closed?(k-1+n)%n:Math.max(0,k-1)],b=P[closed?(k+1)%n:Math.min(n-1,k+1)],t=b.clone().sub(a).normalize(),u0=V(...up(k)),nn=u0.sub(t.clone().multiplyScalar(u0.dot(t))).normalize(),bb=t.clone().cross(nn);
    const s=section(k,k/(n-1)),q=s.p??4;
    for(let i=0;i<=ring;i++){const ang=i/ring*Math.PI*2,c=Math.cos(ang),sn=Math.sin(ang),x=Math.sign(c)*Math.abs(c)**(2/q)*s.w/2+(s.dx||0),y=Math.sign(sn)*Math.abs(sn)**(2/q)*s.h/2+(s.dy||0);
      const v=P[k].clone().addScaledVector(bb,x).addScaledVector(nn,y);pos.push(v.x,v.y,v.z);uv.push(k/(n-1),i/ring);}}
  const rows=closed?n:n-1;
  for(let k=0;k<rows;k++){const k1=(k+1)%n;for(let i=0;i<ring;i++){const a=k*cols+i,b=k1*cols+i,c=k*cols+i+1,d=k1*cols+i+1;idx.push(a,b,c,c,b,d);}}
  if(!closed)for(const k of [0,n-1]){const c0=pos.length/3,ctr=V();for(let i=0;i<ring;i++)ctr.add(V(pos[(k*cols+i)*3],pos[(k*cols+i)*3+1],pos[(k*cols+i)*3+2]));ctr.multiplyScalar(1/ring);pos.push(ctr.x,ctr.y,ctr.z);uv.push(k?1:0,.5);
    for(let i=0;i<ring;i++){const a=k*cols+i,b=k*cols+i+1;k?idx.push(c0,a,b):idx.push(c0,b,a);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
// Smooth closed outline (Catmull-Rom through points) as a THREE.Shape.
export function smoothShape(pts,n=160,holes=[]){const c=new T.CatmullRomCurve3(pts.map(p=>V(p[0],p[1],0)),true,'centripetal');const s=new T.Shape(c.getPoints(n).map(p=>new T.Vector2(p.x,p.y)));
  for(const h of holes){const ch=new T.CatmullRomCurve3(h.map(p=>V(p[0],p[1],0)),true,'centripetal');s.holes.push(new T.Path(ch.getPoints(n).map(p=>new T.Vector2(p.x,p.y)).reverse()));}return s;}
// A capsule segment between two points (cached unit geometry is scaled per call).
export function capsuleBetween(m,a,b,r){const A=a.isVector3?a:V(...a),B=b.isVector3?b:V(...b),d=B.clone().sub(A),L=d.length();m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());m.scale.set(r,Math.max(1e-4,L),r);}
