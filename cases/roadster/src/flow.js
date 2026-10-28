import { tr } from './i18n.js';
import * as THREE from 'three';

// Coloured streamlines show direction and causality, not CFD or measured flow speed.
export function createFlow(car) {
  const suction=new THREE.Group(), jets=new THREE.Group();car.add(suction,jets);
  const streams=[];
  const headGeo=new THREE.ConeGeometry(.027,.10,7);headGeo.translate(0,.05,0);
  const axis=new THREE.Vector3(0,1,0), tangent=new THREE.Vector3(), matrix=new THREE.Matrix4(), q=new THREE.Quaternion(), scale=new THREE.Vector3(1,1,1);
  function stream(parent,points,color,channel='suction') {
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const line=new THREE.Mesh(new THREE.TubeGeometry(curve,44,.007,5,false),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.36,depthWrite:false}));parent.add(line);
    const heads=new THREE.InstancedMesh(headGeo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.92,depthWrite:false}),5);heads.frustumCulled=false;parent.add(heads);
    streams.push({curve,line,heads,channel});
  }
  // Ambient air enters through skirt clearances, travels through the low-pressure
  // underfloor plenum and is extracted at the rear. Both halves rotate with the car.
  for(const side of [-1,1])for(const x of [-.9,-.25,.45,1.05]) {
    stream(suction,[[x,.04,side*1.65],[x,-.28,side*1.22],[x,-.30,side*.70],[x-.35,-.30,side*.45],[-1.35,-.28,side*.43],[-1.88,-.10,side*.43]],0x59dce9);
  }
  for(const z of [-.65,-.22,.22,.65])stream(suction,[[-1.75,-.16,z],[-2.23,-.11,z],[-2.65,-.08,z],[-3.30,.03,z*1.2]],0x739bff);
  const pressure=new THREE.Mesh(new THREE.PlaneGeometry(2.75,1.45),new THREE.MeshBasicMaterial({color:0x35c3df,transparent:true,opacity:.17,side:THREE.DoubleSide,depthWrite:false}));pressure.rotation.x=-Math.PI/2;pressure.position.y=-.29;suction.add(pressure);
  // The exposed roof/deck surfaces receive atmospheric pressure. Keep every tip
  // outside those surfaces; these moving glyphs indicate a steady force direction.
  const pressureArrows=[];
  for(const z of [-.43,.43])for(const [x,surfaceY] of [[-1.65,.59],[-.35,.90],[.90,.50],[1.65,.50]]) {
    const arrow=new THREE.ArrowHelper(new THREE.Vector3(0,-1,0),new THREE.Vector3(x,surfaceY+1.1,z),.32,0xffca67,.12,.065);
    for(const o of [arrow.line,arrow.cone]){o.material.transparent=true;o.material.depthWrite=false;}
    suction.add(arrow);pressureArrows.push({arrow,x,z,surfaceY,phase:pressureArrows.length*.137});
  }
  for(const z of [-.56,-.19,.19,.56])stream(jets,[[-2.43,.135,z],[-2.85,.13,z],[-3.5,.10,z*1.15],[-4.1,.06,z*1.35]],0x95e5ff,'rearJet');
  for(const x of [-1.92,1.80])for(const z of [-.63,.63]) {
    const channel=x<0?'rearLift':'frontLift';
    stream(jets,[[x,-.12,z],[x,-.5,z],[x+.04,-1.05,z*1.05],[x+.10,-1.55,z*1.15]],0x95e5ff,channel);
  }
  const forces=[];
  for(const x of [-1.92,1.8]) {const a=new THREE.ArrowHelper(new THREE.Vector3(0,1,0),new THREE.Vector3(x,.3,1.12),.75,0xffca67,.15,.07);jets.add(a);forces.push({arrow:a,channel:x<0?'rearLift':'frontLift'});}
  const forward=new THREE.ArrowHelper(new THREE.Vector3(1,0,0),new THREE.Vector3(0,.75,1.12),1.1,0xffca67,.18,.08);jets.add(forward);
  function update(pose,time,enabled) {
    suction.visible=enabled&&pose.suction>0;jets.visible=enabled&&pose.thrust>0;
    for(const a of pressureArrows) {
      const t=(time*.8+a.phase)%1;
      a.arrow.position.set(a.x,a.surfaceY+.32+.78*(1-t),a.z);
      const opacity=(.25+.7*Math.sin(t*Math.PI))*pose.suction;
      a.arrow.line.material.opacity=a.arrow.cone.material.opacity=opacity;
    }
    for(const s of streams) {
      const intensity=s.channel==='suction'?pose.suction:pose[s.channel];
      s.line.visible=s.heads.visible=intensity>.01;
      s.line.material.opacity=.35*intensity;s.heads.material.opacity=.95*intensity;
      for(let i=0;i<5;i++) {
        const t=(time*.65+i/5)%1, p=s.curve.getPoint(t);
        tangent.copy(s.curve.getTangent(t)).normalize();q.setFromUnitVectors(axis,tangent);
        matrix.compose(p,q,scale);s.heads.setMatrixAt(i,matrix);
      }
      s.heads.instanceMatrix.needsUpdate=true;
    }
    for(const f of forces)f.arrow.visible=pose[f.channel]>.05;
    forward.visible=pose.rearJet>.05;
  }
  return {update,suction,jets,streams,pressureArrows};
}

export function createRunway(scene,sample) {
  const root=new THREE.Group();scene.add(root);
  const curve=new THREE.CatmullRomCurve3(Array.from({length:121},(_,i)=>{const p=sample('flight',i/120);return new THREE.Vector3(p.x,p.y,0);}));
  const path=new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(240)),new THREE.LineDashedMaterial({color:0x85bcb9,dashSize:.12,gapSize:.12,transparent:true,opacity:.55}));path.computeLineDistances();root.add(path);
  for(const [x,label,color] of [[-6,tr('起飞区'),0x4a939b],[6,tr('落地区'),0xb99965]]) {
    const pad=new THREE.Mesh(new THREE.PlaneGeometry(4.8,3.3),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.18,side:THREE.DoubleSide,depthWrite:false}));pad.rotation.x=-Math.PI/2;pad.position.set(x,.006,0);root.add(pad);
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;const ctx=canvas.getContext('2d');ctx.font='30px "Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.fillStyle='#cad6d5';ctx.fillText(label,128,42);
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false}));sprite.position.set(x,.10,2.2);sprite.scale.set(1.5,.375,1);root.add(sprite);
  }
  for(let x=-9;x<=9;x++) {const dash=new THREE.Mesh(new THREE.PlaneGeometry(.45,.035),new THREE.MeshBasicMaterial({color:0x8da6a8,transparent:true,opacity:.5}));dash.rotation.x=-Math.PI/2;dash.position.set(x,.012,-1.85);root.add(dash);}
  return root;
}
