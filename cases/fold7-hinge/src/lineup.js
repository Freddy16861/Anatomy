import * as T from 'three';
import {DEVICES,smooth} from './data.js';
import {mesh} from './geo.js';
// Seven Galaxy Fold generations, closed, seen end-on at one scale: two halves (unfolded thickness each), the spine at the
// bottom, and for the U-hinge phones a wedge gap that opens toward the hinge (thickness at hinge − 2 × half). Real
// thicknesses per Samsung; widths per spec sheets; section shapes 示意.
export const LINE={sc:.0055,dx:.22};
const P=o=>new T.MeshPhysicalMaterial(o),S=o=>new T.MeshStandardMaterial(o);
export function createLineup(){
  const root=new T.Group(),anchors={},items=[];
  const grey=P({color:0xb9bec4,metalness:.7,roughness:.35,clearcoat:.3}),navy=P({color:0x3b4a66,metalness:.8,roughness:.3,clearcoat:.4}),scr=S({color:0x1a2030,roughness:.3}),gapM=S({color:0xff6b4a,emissive:0xff3b1a,emissiveIntensity:.5,transparent:true,opacity:.85}),dropM=S({color:0x7fd6ff,emissive:0x2a8fd0,emissiveIntensity:.6});
  const n=DEVICES.length;
  DEVICES.forEach((d,i)=>{const g=new T.Group();g.position.x=(i-(n-1)/2)*LINE.dx;root.add(g);g.scale.setScalar(LINE.sc*1000/100*0.1);   // mm → world (×0.0042 per mm)
    g.scale.setScalar(LINE.sc);const t=d.open,gap=Math.max(0,d.folded-2*t),W=d.W,hinge=new T.Group();g.add(hinge);const depth=22;
    const mat=d.id==='fold7'?navy:grey;
    // halves: rectangles W tall, t thick; for U hinges the gap closes at the top (outer edge), opens at the bottom (hinge)
    for(const s of [-1,1]){const h=new T.Group();hinge.add(h);const ang=d.hinge==='u'?s*Math.atan2(gap/2,W):0,off=d.hinge==='u'?0:gap/2;
      h.position.set(s*(off+t/2)+(d.hinge==='u'?s*gap/2:0),0,0);h.rotation.z=-ang;mesh(new T.BoxGeometry(t,W,depth),mat,h,{p:[0,W/2,0]});
      mesh(new T.BoxGeometry(.4,W-4,depth+.2),scr,h,{p:[-s*(t/2-.2),W/2,0]});}
    // spine: a rounded cap as wide as the folded thickness
    const sp=new T.Mesh(new T.CylinderGeometry(d.folded/2,d.folded/2,depth,32,1,false,Math.PI/2,Math.PI),mat);sp.rotation.x=Math.PI/2;sp.rotation.y=0;sp.scale.set(1,1,.45);sp.castShadow=true;g.add(sp);sp.position.y=0;
    // the gap: a red wedge (U hinge) or the blue water drop (drop hinge) inside the spine
    let gm;if(d.hinge==='u'){const sh=new T.Shape();sh.moveTo(-gap/2,0);sh.lineTo(gap/2,0);sh.lineTo(0,W*.98);sh.closePath();gm=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:depth+.6,bevelEnabled:false}),gapM);}
    else{const sh=new T.Shape();sh.absellipse(0,2.6,Math.max(1.6,gap*1.6+.8),2.6,0,Math.PI*2);gm=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:depth+.6,bevelEnabled:false}),dropM);}
    gm.geometry.translate(0,0,-(depth+.6)/2);g.add(gm);
    g.position.y=d.folded/2*LINE.sc;
    anchors[d.id]=new T.Vector3(g.position.x,(W+d.folded/2+10)*LINE.sc,0);anchors[d.id+'-gap']=new T.Vector3(g.position.x,(d.folded/2-6)*LINE.sc,depth/2*LINE.sc);
    items.push({g,gm,d});});
  function update(s){items.forEach(({g,gm,d},i)=>{const k=smooth(i*.03,i*.03+.25,s.rise*1.0+.0001);g.scale.setScalar(LINE.sc*Math.max(.001,k));gm.visible=d.hinge==='u'?s.p>=.3:s.p>=.62;});}
  return {root,update,anchor:k=>anchors[k].clone()};
}
