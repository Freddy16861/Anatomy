import { tr } from './i18n.js';
import * as THREE from 'three';

// Packaging illustration, not a dimensional drawing of Tesla's pressure vessels.
export function createStorage(carbon) {
  const root = new THREE.Group(), rear = new THREE.Group(), auxiliary = new THREE.Group();
  root.add(rear, auxiliary); root.userData.label = tr('大容积压力储气系统');
  const metal = new THREE.MeshStandardMaterial({color:0x8e989d,metalness:.87,roughness:.27});
  const gold = new THREE.MeshStandardMaterial({color:0x927b4c,metalness:.8,roughness:.3});
  const dark = new THREE.MeshStandardMaterial({color:0x161d22,metalness:.35,roughness:.55});
  function add(g,geo,mat,p) { const o=new THREE.Mesh(geo,mat);o.position.set(...p);o.castShadow=o.receiveShadow=true;o.userData.system='thrust';g.add(o);return o; }
  function tank(parent,r,length,position,axis) {
    const g=new THREE.Group();g.position.set(...position);parent.add(g);
    if(axis==='x')g.rotation.z=-Math.PI/2;else g.rotation.x=Math.PI/2;
    add(g,new THREE.CapsuleGeometry(r,length,12,64),carbon,[0,0,0]);
    for(const sign of [-1,1]) {
      const y=sign*(length/2+r*.91);
      add(g,new THREE.CylinderGeometry(.105,.105,.045,48),metal,[0,y,0]);
      add(g,new THREE.CylinderGeometry(.047,.047,.16,32),gold,[0,y+sign*.08,0]);
      for(let i=0;i<12;i++) {const a=i*Math.PI/6;add(g,new THREE.CylinderGeometry(.009,.009,.018,6),metal,[Math.cos(a)*.083,y+sign*.027,Math.sin(a)*.083]);}
    }
    for(const y of [-length*.34,length*.34]) {
      const ring=add(g,new THREE.TorusGeometry(r+.004,.013,8,64),metal,[0,y,0]);ring.rotation.x=Math.PI/2;
    }
    return g;
  }
  // Rear vessel fills the space behind the two front seatbacks, across the car.
  tank(rear,.32,.44,[-1.13,.45,0],'z');
  // Rocket's additional vessel replaces the passenger seat, rather than a rear seat.
  tank(auxiliary,.30,.66,[-.06,.49,-.34],'x');
  for(const z of [-.43,.43])add(rear,new THREE.BoxGeometry(.54,.075,.11),dark,[-1.13,.16,z]);
  for(const x of [-.44,.33])add(auxiliary,new THREE.BoxGeometry(.10,.07,.59),dark,[x,.17,-.34]);
  function pipe(parent,points) {const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));add(parent,new THREE.TubeGeometry(path,48,.025,10,false),metal,[0,0,0]);}
  for(const s of [-1,1])pipe(rear,[[-1.13,.45,s*.64],[-1.37,.41,s*.72],[-1.83,.27,s*.66],[-2.12,.13,s*.48]]);
  pipe(auxiliary,[[-.86,.49,-.34],[-.91,.33,-.65],[-1.12,.28,-.73]]);
  function update(pose,exposed,rocket) { root.visible=exposed;root.position.y=pose.explode*.80+pose.suspension;auxiliary.visible=rocket; }
  return {root,rear,auxiliary,update};
}
