import * as T from 'three';
import {SENSORS,DEG,HZ,EGO,T_FUT,toWorld,lerp} from './data.js';
// Everything drawn on top of the scene: sensor fields of view, the lidar point cloud, fused object boxes and tracks,
// predicted futures, the ego plan and the CEM candidates. Geometry comes from the pure model; this file only draws it.

export const COLORS={camera:0xffb347,lidar:0x5fe0ff,radar:0xc38bff,plan:0x7fe3e3,risk:0xff6b5b,ok:0x9be15d};
const SCENE_RANGE={camera:34,lidar:24,radar:44};   // drawn ranges (scaled down from the real 300–500 m)
function fan(type,s){const r=s.main?SCENE_RANGE.lidar:type==='lidar'?9:type==='camera'?(s.range>=400?SCENE_RANGE.camera:s.range>=150?18:12):SCENE_RANGE.radar*.8;
  const g=new T.CircleGeometry(r,48,(-s.yaw-s.fov/2)*DEG,s.fov*DEG);g.rotateX(-Math.PI/2);
  const m=new T.MeshBasicMaterial({color:COLORS[type],transparent:true,opacity:.0,depthWrite:false,side:T.DoubleSide});const o=new T.Mesh(g,m);o.renderOrder=2;o.userData={type,base:type==='lidar'?.14:type==='camera'?.12:.1};return o;}
export function createViz(){
  const root=new T.Group(),fov=new T.Group(),fans=[];root.add(fov);
  for(const s of SENSORS){const f=fan(s.type,s);f.position.set(s.pos[0],.05+(s.type==='radar'?.02:s.type==='lidar'?.01:0),s.pos[2]);f.userData.sensor=s;fov.add(f);fans.push(f);}
  // the lidar cloud: one Points object refilled from the model's ray casting
  const MAXP=40000,pg=new T.BufferGeometry(),pp=new Float32Array(MAXP*3),pc=new Float32Array(MAXP*3);pg.setAttribute('position',new T.BufferAttribute(pp,3));pg.setAttribute('color',new T.BufferAttribute(pc,3));pg.setDrawRange(0,0);
  const cloud=new T.Points(pg,new T.PointsMaterial({size:.17,vertexColors:true,transparent:true,opacity:1,depthWrite:false,sizeAttenuation:true}));cloud.renderOrder=3;cloud.frustumCulled=false;root.add(cloud);
  // fused boxes, one per road user
  const boxes=new Map(),boxGroup=new T.Group();root.add(boxGroup);
  function boxFor(id){if(boxes.has(id))return boxes.get(id);const g=new T.Group(),e=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1,1,1)),new T.LineBasicMaterial({color:0x9be15d,transparent:true,depthTest:false}));
    const fill=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0x9be15d,transparent:true,opacity:.08,depthWrite:false}));g.add(e,fill);g.userData={e,fill};boxGroup.add(g);boxes.set(id,g);return g;}
  // track trails (last second), futures (ribbons whose width ∝ probability), plan and candidates
  const lines=new T.Group();root.add(lines);
  const ribbon=(pts,width,color,op=.8,y=.08)=>{if(pts.length<2)return null;const pos=[],idx=[];for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l*width/2,nz=dx/l*width/2;
      pos.push(pts[i][0]+nx,y,pts[i][1]+nz,pts[i][0]-nx,y,pts[i][1]-nz);if(i)idx.push(2*i-2,2*i-1,2*i,2*i,2*i-1,2*i+1);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);const m=new T.Mesh(g,new T.MeshBasicMaterial({color,transparent:true,opacity:op,depthWrite:false,side:T.DoubleSide}));m.renderOrder=4;return m;};
  const clear=g=>{for(const c of [...g.children]){g.remove(c);c.geometry?.dispose();c.material?.dispose?.();}};
  let lineKey='';
  function setLines(key,build){if(key===lineKey)return;lineKey=key;clear(lines);build((pts,w,c,op,y)=>{const r=ribbon(pts,w,c,op,y);if(r)lines.add(r);return r;},o=>lines.add(o));}
  return {root,fans,cloud,boxGroup,boxFor,boxes,lines,setLines,
    setFov(ego,amount,show){fov.position.set(ego.x,0,ego.z);fov.rotation.y=-ego.yaw*DEG;for(const f of fans){const t=f.userData.type;const a=(amount[t]||0)*(show[t]?1:0);f.material.opacity=f.userData.base*a;f.visible=a>.01;}},
    setCloud(scan,amount,show){const n=show.lidar?Math.min(MAXP,scan.count):0;for(let i=0;i<n;i++){pp.set([scan.points[i*3],scan.points[i*3+1],scan.points[i*3+2]],i*3);const tag=scan.tags[i],h=scan.points[i*3+1];
        const c=tag===2?[1,.55,.3]:tag===1?[.45+.1*Math.min(1,h/12),.8,1]:[.25,.55+.25*Math.min(1,h),.75];pc.set(c,i*3);}
      pg.setDrawRange(0,n);pg.attributes.position.needsUpdate=pg.attributes.color.needsUpdate=true;cloud.material.opacity=amount;cloud.visible=amount>.01&&n>0;},
    clearLines(){lineKey='';clear(lines);}};
}
// Ego footprint path points (x, z) for a speed profile from index i0.
export const egoPath=(x,i0=0,step=1)=>{const out=[];for(let i=i0;i<x.length;i+=step)out.push([x[i],EGO.lane]);return out;};
export {HZ,T_FUT,toWorld,lerp};
