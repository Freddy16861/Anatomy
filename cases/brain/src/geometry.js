import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {count,decode,region,palette,nodes,edges,delay} from './data.js';
const V=(...xyz)=>new T.Vector3(...xyz);
const color=c=>new T.Color(c);
const amber=0xffbb60, teal=0x59d5c6, purple=0xae98ff;
const clamp=x=>Math.max(0,Math.min(1,x));
function mesh(parent,geometry,material){
  const m=new T.Mesh(geometry,material);parent.add(m);return m;
}
const sphere=new T.SphereGeometry(1,32,20);
function ball(parent,c,x,y,z,a,b=a,d=a){
  const m=mesh(parent,sphere,new T.MeshStandardMaterial({color:c,roughness:.45}));
  m.scale.set(a,b,d);m.position.set(x,y,z);return m;
}
function path(parent,points,r,c){
  const curve=new T.CatmullRomCurve3(points);
  mesh(parent,new T.TubeGeometry(curve,36,r,10,false),new T.MeshStandardMaterial({color:c}));
  return curve;
}
function randomSequence(){
  let seed=322;
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function pulse(parent,c=amber,r=2){
  const m=mesh(parent,sphere,new T.MeshBasicMaterial({color:0xfff9db}));
  m.scale.setScalar(r);
  const sprite=new T.Sprite(new T.SpriteMaterial({map:halo,color:c,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  sprite.scale.setScalar(11);m.add(sprite);return m;
}
const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(48,48,0,48,48,48);
grad.addColorStop(0,'white');grad.addColorStop(.24,'#ffffff70');grad.addColorStop(1,'#ffffff00');
ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
const halo=new T.CanvasTexture(canvas);

// Project an illustrative arterial tree onto the lateral envelope.
function vessels(m,side){
  const rand=randomSequence(),pieces=[];
  const ray=new T.Raycaster();
  function branch(coords,r,sub){
    const guide=new T.CatmullRomCurve3(coords.map(([y,z])=>V(side*98,z-15,-y-17)));
    const pts=[];
    const steps=Math.ceil(guide.getLength()/1.2);
    for(let j=0;j<=steps;j++){
      const p=guide.getPoint(j/steps);
      p.y+=.38*Math.sin(j*.92);p.z+=.35*Math.sin(j*.73);
      ray.set(p,V(-side,0,0));
      const hit=ray.intersectObject(m,false)[0];
      if(hit)pts.push(hit.point.add(V(side*r*.32,0,0)));
    }
    if(pts.length<3)return;
    const curve=new T.CatmullRomCurve3(pts);
    const tube=new T.TubeGeometry(curve,pts.length,r,7,false);
    const pos=tube.attributes.position;
    for(let j=0;j<=pts.length;j++){
      const p=curve.getPointAt(j/pts.length);
      for(let k=0;k<8;k++){
        const i=j*8+k,q=V().fromBufferAttribute(pos,i).lerp(p,.78*j/pts.length);
        pos.setXYZ(i,q.x,q.y,q.z);
      }
    }
    pieces.push(tube);
    if(sub)for(let j=0;j<5;j++){
      const t=.18+.15*j,p=guide.getPoint(t),d=guide.getTangent(t);
      const a=Math.atan2(d.y,-d.z)+(j%2?1:-1)*(.4+rand()*.7);
      const yy=-p.z-17,zz=p.y+15,l=11+rand()*14;
      branch([[yy,zz],[yy+Math.cos(a)*l*.55,zz+Math.sin(a)*l*.55],
        [yy+Math.cos(a+.17)*l,zz+Math.sin(a+.17)*l]],r*.44,false);
    }
  }
  for(const points of [
    [[4,-3],[-9,1],[-27,7],[-42,15],[-56,18],[-72,11]],
    [[-9,1],[-6,14],[-13,23],[-19,38],[-24,55]],
    [[-27,7],[-24,17],[-34,28],[-39,42],[-51,55]],
    [[-42,15],[-48,24],[-60,34],[-74,33]],
    [[-9,1],[4,14],[18,19],[33,33],[47,31]],
    [[4,-3],[15,6],[23,7],[39,4],[52,13]],
    [[-27,7],[-32,-4],[-43,-8],[-55,-13],[-67,-5]],
    [[-9,1],[-13,-9],[-19,-12],[-26,-26]]
  ])branch(points,.93,true);
  const obj=mesh(m,mergeGeometries(pieces),new T.MeshStandardMaterial({color:0xb52f38,roughness:.34}));
  obj.raycast=()=>{};
  return obj;
}
// Convert RAS to Three coordinates. Inflated hemispheres have independent origins.
export function cortex(group){
  const parts=decode(Uint8Array.from(atob(__BRAIN__),s=>s.charCodeAt(0)));
  const shades=palette.map(color);
  const anchors=[[-48,30,28],[-40,-43,51],[-59,-21,-14],[-28,-89,8]];
  for(const part of parts){
    const {p,side,faces,sulc,infl}=part;
    const geo=new T.BufferGeometry(), xyz=new Float32Array(3*count), smooth=xyz.slice();
    const colors=xyz.slice(),ids=[];
    for(let i=0;i<count;i++){
      const j=i*3,x=p[j]/100,y=p[j+1]/100,z=p[j+2]/100;
      xyz.set([x,z-15,-y-17],j);
      smooth.set([infl[j]/100+side*45,infl[j+2]/100,-infl[j+1]/100],j);
      ids.push(region(y,z));
    }
    geo.setIndex(new T.BufferAttribute(faces,1));
    geo.setAttribute('position',new T.BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
    geo.morphAttributes.position=[new T.BufferAttribute(smooth,3)];
    geo.computeVertexNormals();
    const temp=new T.BufferGeometry().setIndex(geo.index).setAttribute('position',geo.morphAttributes.position[0]);
    temp.computeVertexNormals();geo.morphAttributes.normal=[temp.attributes.normal];
    const m=mesh(group,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.55,side:T.DoubleSide}));
    m.userData.ids=ids;
    part.tint=(sel,tissue)=>{
      for(let i=0;i<count;i++){
        const factor=(sel===-1||sel===ids[i]?1:.18)*(.23+.82*clamp(.62-sulc[i]/160));
        (tissue?color(0xf4b99b):shades[ids[i]].clone()).multiplyScalar(factor).toArray(colors,i*3);
      }
      geo.attributes.color.needsUpdate=true;
    };
    part.m=m;
  }
  const pins=anchors.map(([x,y,z])=>{
    const a=parts[0].m.geometry,base=a.attributes.position,inf=a.morphAttributes.position[0];
    const target=V(x,z-15,-y-17);let nearest=Infinity,index;
    for(let i=0;i<count;i++){
      const d=V().fromBufferAttribute(base,i).distanceTo(target);
      if(d<nearest){nearest=d;index=i}
    }
    return [V().fromBufferAttribute(base,index),V().fromBufferAttribute(inf,index)];
  });
  let last=-2;
  return {eye:[-1,.24,-.22],size:[231,179],pins:pins.map(()=>V()),update(t,{inflate,selected,split,tissue}){
    for(const part of parts){
      const {m,tint,side}=part;
      if(tissue&&!part.tree){
        m.morphTargetInfluences[0]=0;m.position.set(0,0,0);m.scale.setScalar(1);m.rotation.z=0;
        group.rotation.y=0;m.updateWorldMatrix(true,false);
        part.tree=vessels(m,side);
      }
      if(part.tree)part.tree.visible=tissue&&inflate===0;
      m.morphTargetInfluences[0]=inflate;
      m.scale.setScalar((1-.14*inflate)*(1-.32*split));
      m.position.x=side*split*42;
      m.rotation.z=-side*split*1.04;
      if(last!==selected+10*Number(tissue))tint(selected,tissue);
    }
    last=selected+10*Number(tissue);
    parts[0].m.updateMatrix();
    pins.forEach(([a,b],i)=>this.pins[i].lerpVectors(a,b,inflate).applyMatrix4(parts[0].m.matrix));
    group.rotation.y=t*Math.PI*2;
  }};
}

// Branches are batched into one mesh for each cell.
function tree(group,seed,branches,depth,length,radius,col){
  const pieces=[],spines=[],random=randomSequence();
  function grow(start,angle,level,len,r,z){
    const dir=V(Math.cos(angle),Math.sin(angle),z).normalize();
    const end=start.clone().addScaledVector(dir,len);
    const mid=start.clone().lerp(end,.5).addScaledVector(V(-dir.y,dir.x,0),len*(seed()-.5)*.42);
    const curve=new T.CatmullRomCurve3([start,mid,end]);
    const tube=new T.TubeGeometry(curve,6,1,6,false);
    const pos=tube.attributes.position;
    for(let j=0;j<=6;j++){
      const center=curve.getPointAt(j/6);
      for(let k=0;k<7;k++){
        const i=j*7+k,p=V().fromBufferAttribute(pos,i).sub(center).multiplyScalar(r*(1-.52*j/6)).add(center);
        pos.setXYZ(i,p.x,p.y,p.z);
      }
    }
    pieces.push(tube);
    if(depth===5&&level<3){
      for(let k=0;k<3;k++){
        const p=curve.getPoint(.15+random()*.76);
        const axis=V(random()-.5,random()-.5,random()-.5).cross(dir).normalize();
        const tip=p.clone().addScaledVector(axis,r*.65+.7+random()*.65);
        pieces.push(new T.TubeGeometry(new T.LineCurve3(p,tip),1,.105,4,false));
        spines.push(tip);
      }
    }
    if(level>0)for(const sign of [-1,1])grow(end,angle+sign*(.18+seed()*.64),level-1,len*(.55+.34*seed()),r*.57,z*.45+seed()-.5);
  }
  for(let j=0;j<branches;j++)grow(V(),.52+j*5.24/(branches-1),depth,length*(.74+.4*seed()),radius,seed()-.5);
  mesh(group,mergeGeometries(pieces),new T.MeshStandardMaterial({color:col}));
  if(spines.length){
    const buds=new T.InstancedMesh(new T.IcosahedronGeometry(.28,1),new T.MeshStandardMaterial({color:0x98eddb}),spines.length);
    spines.forEach((p,i)=>buds.setMatrixAt(i,new T.Matrix4().makeTranslation(...p.toArray())));
    group.add(buds);
  }
}
export function neuron(group){
  const cell=new T.Group();group.add(cell);cell.position.x=-43;
  tree(cell,randomSequence(),10,5,21,3.3,teal);
  const body=ball(cell,teal,0,0,0,13,12,10);
  body.material.transparent=true;body.material.opacity=.56;body.material.depthWrite=false;
  ball(cell,0x287b88,-2,1,2,6,6,5.6);
  ball(cell,0x96e7dd,-1,1,6,2.2);
  const random=randomSequence();
  for(let i=0;i<28;i++){
    const a=i*2.4,p=V(9*Math.cos(a),8*Math.sin(a),random()*7-3.5);
    const mito=ball(cell,0xf1ae69,...p.toArray(),1.3,.43,.55);
    mito.rotation.z=a+Math.PI/2;
  }
  const axon=path(group,[V(-35,0,0),V(-12,-4,3),V(20,5,0),V(44,2,-2),V(69,8,0)],1.5,amber);
  for(let j=0;j<6;j++){
    const start=axon.getPointAt(.045+j*.153),end=axon.getPointAt(.17+j*.153);
    const sleeve=mesh(group,new T.CapsuleGeometry(3.8,start.distanceTo(end)-7,8,24),new T.MeshStandardMaterial({color:0xeed5ad,roughness:.34}));
    sleeve.position.lerpVectors(start,end,.5);
    sleeve.quaternion.setFromUnitVectors(V(0,1,0),end.sub(start).normalize());
    for(let k=0;k<4;k++){
      const ring=mesh(group,new T.TorusGeometry(3.78,.1,6,28),new T.MeshStandardMaterial({color:0xd59b66}));
      ring.position.copy(sleeve.position).addScaledVector(end,(k-1.5)*1.6);
      ring.quaternion.setFromUnitVectors(V(0,0,1),end);
    }
  }
  const tips=[-1,0,1].map(k=>{
    const end=V(94-Math.abs(k)*5,8+25*k,5*k);
    ball(group,amber,...end.toArray(),4,3,3);
    return path(group,[V(68,8,0),V(79,8+9*k,4*k),end],1.15,amber);
  });
  const head=pulse(group),dots=tips.map(()=>pulse(group,amber,1.4));
  return {eye:[0,.08,1],size:[229,148],pins:[V(-72,31,0),V(-43,-9,0),V(18,9,0),V(85,-21,0)],update(t){
    head.visible=t<.72;head.position.copy(axon.getPointAt(clamp(t/.72)));
    dots.forEach((d,j)=>{d.visible=t>=.72;d.position.copy(tips[j].getPointAt(clamp((t-.72)/.28)))});
  }};
}
export function synapse(group){
  const rand=randomSequence();
  // A front cut through the terminal exposes the vesicle pool.
  const shell=new T.SphereGeometry(1,64,36,Math.PI,Math.PI);
  const cap=mesh(group,shell,new T.MeshStandardMaterial({color:0x3c9399,side:T.DoubleSide}));
  cap.scale.set(68,43,34);cap.position.y=33;
  path(group,[V(0,82,-11),V(0,74,-11),V(0,66,-11)],13,teal);
  ball(group,0x6963ab,0,-59,0,102,29,41);
  // Visible profiles of the two membranes; keep the release site clear.
  for(const sign of [-1,1]){
    const edge=Array.from({length:30},(_,i)=>{
      const a=.105+i/29*2.84;
      return V(sign*68*Math.sin(a),33-43*Math.cos(a),0);
    });
    path(group,edge,1.2,0x82decf);
    path(group,edge.map(p=>V(p.x*.96,33+(p.y-33)*.94,0)),.7,teal);
  }
  path(group,Array.from({length:25},(_,i)=>{
    const a=(i-12)*.085;
    return V(102*Math.sin(a),-59+29*Math.cos(a),1);
  }),1,0xb1a6ff);
  for(let j=-4;j<=4;j++){
    const x=j*14,y=-31-5*(j/4)**2;
    for(const k of [-1,1])ball(group,0xc1adff,x+k*2.8,y,4,2.25,6,3).rotation.z=-k*.22;
  }
  function vesicle(x,y){
    const g=new T.Group();group.add(g);g.position.set(x,y,1);
    const m=ball(g,0x97eddf,0,0,0,7);m.material.transparent=true;m.material.opacity=.38;m.material.depthWrite=false;
    for(let i=0;i<6;i++)ball(g,amber,rand()*7-3.5,rand()*7-3.5,rand()*5-2,1.05);
    return g;
  }
  for(let j=0;j<2;j++)for(let k=-2;k<=2;k++)vesicle(k*19+rand()*4,24+j*19+rand()*5);
  const mover=vesicle(0,9),arrive=pulse(group,amber,2.5);
  const calcium=[],pumps=[];
  for(const sign of [-1,1]){
    for(const k of [-1,1]){
      ball(group,0x61b7ed,sign*15+k*2,-8,3,1.5,4,2);
      pumps.push(ball(group,0xa4ebc6,sign*37+k*2.6,-3,4,2,4.3,2.4));
    }
    for(let i=0;i<6;i++)calcium.push({sign,i,m:ball(group,0x69dcff,0,0,0,1)});
  }
  const particles=Array.from({length:14},(_,j)=>({dot:ball(group,amber,0,0,0,1.45),x:(j%7-3)*14,lag:rand()*.15,z:rand()*10-5}));
  return {eye:[0,0,1],size:[226,180],pins:[V(-35,58,6),V(60,-13,6),V(-41,-43,6)],update(t){
    arrive.visible=t<.21;arrive.position.set(0,76-355*t,4);
    for(const {m,i,sign} of calcium){
      const p=clamp((t-.17-i*.012)/.14);
      m.visible=p>0&&p<1;m.position.set(sign*(15-9*p*p),-19+25*p,3);
      m.material.emissive.setHex(0x2288cc);
    }
    mover.visible=t<.43;mover.position.y=9-13*clamp((t-.24)/.19);
    particles.forEach(({dot,x,lag,z})=>{
      const f=clamp((t-.43-lag*.65)/.21),back=clamp((t-.79-lag*.26)/.16);
      dot.visible=f>0&&back<1;dot.position.set(x*f+Math.sin(f*13+z)*2*(1-f),-9-18*f-3*f*(x/42)**2,z*(1-f)+4*f);
      dot.position.lerp(V(x<0?-37:37,1,4),back);
      dot.material.emissive.setHex(f===1?0xed8d1a:0);
    });
    pumps.forEach(m=>m.material.emissive.setHex(t>.83&&t<.985?0x277a50:0));
  }};
}
export function network(group){
  const rand=randomSequence(),centers=nodes.map(([x,y])=>V(x,y,rand()*13-6));
  const cells=centers.map((p,i)=>{
    const cell=new T.Group();group.add(cell);cell.position.copy(p);
    const c=i===4?purple:i>5?amber:teal;
    tree(cell,rand,8,3,8,1.5,c);
    return ball(cell,c,0,0,0,6.3);
  });
  const links=edges.map(([a,b,w],j)=>{
    const x=centers[a],y=centers[b],mid=x.clone().lerp(y,.5);
    mid.y+=a===1&&b===5?0:j%2?6:-6;mid.z+=j%2?8:-8;
    const c=w<0?purple:teal;
    return {a,curve:path(group,[x,mid,y],.66,c),dot:pulse(group,c,1.55)};
  });
  return {eye:[0,0,1],size:[238,157],pins:[V(-25,-33,0),V(17,-12,0),V(67,43,0),V(67,-43,0)],update(t,{sim}){
    const ms=t*200;
    links.forEach(({a,curve,dot})=>{
      const f=(ms-sim.spikes[a].find(time=>time<=ms&&ms<time+delay))/delay;
      dot.visible=Number.isFinite(f);
      if(dot.visible)dot.position.copy(curve.getPointAt(f));
    });
    cells.forEach((cell,i)=>cell.material.emissive.copy(cell.material.color).multiplyScalar(sim.spikes[i].some(s=>ms>=s&&ms<s+3)?2:0));
  }};
}
