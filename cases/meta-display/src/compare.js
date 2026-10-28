import * as T from 'three';
import {DEVICES,WG,DEG} from './data.js';
import {V,mesh} from './geo.js';
import {createGlasses} from './glasses.js';

// Four pairs at the same scale (metres), each with a weight bar and its display field of view as a pyramid.
export const SPACING=.19;
export function createCompare(){
  const root=new T.Group(),items={};
  DEVICES.forEach((d,i)=>{const g=createGlasses({variant:d.id});const x=(i-(DEVICES.length-1)/2)*SPACING;g.root.position.set(x,0,0);g.update({});root.add(g.root);
    const bar=new T.Mesh(new T.BoxGeometry(.03,1,.012),new T.MeshStandardMaterial({color:d.id==='display'?0xd38b68:0x8c9a98,roughness:.5,metalness:.2}));bar.position.set(x,.05,-.05);root.add(bar);
    const cones=[];for(const side of d.eyes===2?[-1,1]:d.eyes===1?[-1]:[]){const half=Math.tan(d.fov/2/Math.SQRT2*DEG),L=.11,geo=new T.ConeGeometry(half*L*Math.SQRT2,L,4,1,true);geo.rotateY(Math.PI/4);geo.translate(0,-L/2,0);geo.rotateX(-Math.PI/2);
      const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:d.id==='display'?0xffb38a:0x9fd8ff,transparent:true,opacity:.18,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
      m.position.set(x+side*Math.abs(WG.eye[0])*.001,WG.eye[1]*.001,WG.eye[2]*.001);root.add(m);cones.push(m);}
    items[d.id]={glasses:g,bar,cones,x};});
  root.visible=false;
  function update(s){for(const d of DEVICES){const it=items[d.id];it.glasses.root.position.y=.012*(1-s.rise);const h=Math.max(.001,d.g/100*.12*s.weights);it.bar.scale.y=h;it.bar.position.y=.045+h/2;it.cones.forEach(c=>{c.visible=s.fov>0;c.scale.set(s.fov,s.fov,s.fov);});}}
  const anchor=id=>V(items[id].x,-.045,.01);
  const barTop=id=>V(items[id].x,.045+items[id].bar.scale.y+.008,-.05);
  return {root,items,update,anchor,barTop};
}
