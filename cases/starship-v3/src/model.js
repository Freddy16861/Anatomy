import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {SPEC,radiusAt,engineStations,TAU} from './data.js';
import {createPlume} from './plume.js';
const V=(...p)=>new T.Vector3(...p);
const Y=V(0,1,0);
export function createShip(){
  const root=new T.Group(),body=new T.Group();body.position.y=-26;root.add(body);
  const systems={},pickable=[],flaps=[],engines=[],plumes=[],flows=[],batches=[];
  for(const k of ['skin','tiles','flaps','tanks','engines','payload']){systems[k]=new T.Group();body.add(systems[k]);}
  let partCount=0,tileCount=0,seed=39;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};
  function metalTexture(){
    const c=document.createElement('canvas');c.width=1024;c.height=1024;const x=c.getContext('2d');
    x.fillStyle='#b8b9b7';x.fillRect(0,0,1024,1024);
    for(let i=0;i<13000;i++){const v=155+Math.floor(rand()*55);x.strokeStyle=`rgba(${v},${v},${v},${.015+rand()*.045})`;const u=rand()*1024,y=rand()*1024;x.beginPath();x.moveTo(u,y);x.lineTo(u+1,y+4+rand()*40);x.stroke();}
    for(let i=0;i<80;i++){const u=rand()*1024,y=rand()*1024,r=25+rand()*100,g=x.createRadialGradient(u,y,0,u,y,r);g.addColorStop(0,'rgba(75,80,78,.025)');g.addColorStop(1,'rgba(75,80,78,0)');x.fillStyle=g;x.fillRect(u-r,y-r,r*2,r*2);}
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;return map;
  }
  const brushed=metalTexture();
  const steel=new T.MeshStandardMaterial({color:0xc5cbc9,metalness:.96,roughness:.30,map:brushed,bumpMap:brushed,bumpScale:.008,side:T.DoubleSide});
  const silver=new T.MeshStandardMaterial({color:0xaeb7ba,metalness:.92,roughness:.32,side:T.DoubleSide});
  const dark=new T.MeshStandardMaterial({color:0x20282b,metalness:.64,roughness:.5});
  const weld=new T.MeshStandardMaterial({color:0x797e80,metalness:.90,roughness:.46});
  const tileMat=new T.MeshStandardMaterial({color:0x202426,metalness:0,roughness:.98,envMapIntensity:.15});
  const nozzleMat=new T.MeshStandardMaterial({color:0x64666b,metalness:.90,roughness:.44,envMapIntensity:.85,side:T.DoubleSide});
  const copper=new T.MeshStandardMaterial({color:0x977b60,metalness:.90,roughness:.4});
  const blue=new T.MeshStandardMaterial({color:0x447a93,metalness:.4,roughness:.5,side:T.DoubleSide});
  const amber=new T.MeshStandardMaterial({color:0x9a7b4f,metalness:.5,roughness:.48,side:T.DoubleSide});
  const shellFront=new T.Group(),shellBack=new T.Group();systems.skin.add(shellBack,shellFront);
  const tileFront=new T.Group();systems.tiles.add(tileFront);
  const blanket=new T.MeshStandardMaterial({color:0x111416,roughness:1,metalness:0,envMapIntensity:.12,side:T.DoubleSide});
  const chamber=new T.Group();systems.engines.add(chamber);
  const inside=new T.Group();systems.tanks.add(inside);
  function add(parent,geo,mat,p=[0,0,0],system){const m=new T.Mesh(geo,mat);m.position.set(...p);m.castShadow=true;m.receiveShadow=true;m.userData.system=system||parent.userData.system||'skin';parent.add(m);pickable.push(m);partCount++;return m;}
  function box(g,size,p,mat=steel,sys){return add(g,new T.BoxGeometry(...size),mat,p,sys);}
  function cyl(g,r,h,p,mat=steel,r2=r,sys){return add(g,new T.CylinderGeometry(r,r2,h,40),mat,p,sys);}
  function ball(g,r,p,mat=steel,sys){return add(g,new T.SphereGeometry(r,24,16),mat,p,sys);}
  function pipe(g,pts,r,mat=silver,sys){return add(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),Math.max(16,Math.min(160,pts.length*3)),r,8,false),mat,[0,0,0],sys);}
  function rod(g,a,b,r,mat=silver,sys){const start=V(...a),end=V(...b),m=cyl(g,r,start.distanceTo(end),start.clone().add(end).multiplyScalar(.5).toArray(),mat,r,sys);m.quaternion.setFromUnitVectors(Y,end.sub(start).normalize());return m;}
  function torus(g,r,t,p,mat=silver,axis='y',sys){const o=add(g,new T.TorusGeometry(r,t,6,96),mat,p,sys);if(axis==='y')o.rotation.x=Math.PI/2;return o;}
  function batch(g){batches.push(g);}
  function mergeGroup(g){
    g.updateMatrixWorld(true);const groups=new Map();
    for(const m of [...g.children])if(m.isMesh&&!m.isInstancedMesh&&!m.material.isShaderMaterial){const geo=m.geometry.clone();geo.applyMatrix4(m.matrix);const key=m.material.uuid+'|'+m.userData.system;if(!groups.has(key))groups.set(key,{mat:m.material,sys:m.userData.system,geos:[]});groups.get(key).geos.push(geo);g.remove(m);const i=pickable.indexOf(m);if(i>=0)pickable.splice(i,1);m.geometry.dispose();}
    for(const {mat,sys,geos} of groups.values()){const merged=mergeGeometries(geos.map(g=>g.index?g.toNonIndexed():g),false);if(!merged)throw Error('Static geometry merge failed');const m=new T.Mesh(merged,mat);m.userData.system=sys;m.castShadow=m.receiveShadow=true;g.add(m);pickable.push(m);geos.forEach(g=>g.dispose());}
  }
  const profile=[new T.Vector2(4.5,2.6),new T.Vector2(4.5,SPEC.noseStart)];
  for(let i=1;i<=100;i++){const y=SPEC.noseStart+(52-SPEC.noseStart)*i/100;profile.push(new T.Vector2(radiusAt(y),y));}
  add(shellFront,new T.LatheGeometry(profile,144,-Math.PI/2,Math.PI),steel,[0,0,0],'skin');
  add(shellBack,new T.LatheGeometry(profile,144,Math.PI/2,Math.PI),steel,[0,0,0],'skin');
  // The gaps expose the dark insulation blanket, never polished steel.
  add(tileFront,new T.LatheGeometry(profile.map(p=>new T.Vector2(p.x+.027,p.y)),144,-1.50,3.0),blanket,[0,0,0],'tiles').receiveShadow=false;
  // Two physical half-shells, each with its own true weld and panel seams.
  for(const [g,start] of [[shellFront,-Math.PI/2],[shellBack,Math.PI/2]]){
    for(let y=3.8;y<50.5;y+=1.83){const r=radiusAt(y)+.012;if(r<.15)continue;const points=Array.from({length:81},(_,i)=>{const a=start+i*Math.PI/80;return [r*Math.sin(a),y,r*Math.cos(a)];});pipe(g,points,.013,weld,'skin');}
    for(let i=0;i<=6;i++){const a=start+i*Math.PI/6;pipe(g,Array.from({length:72},(_,j)=>{const y=2.7+j*48.7/71,r=radiusAt(y)+.008;return [Math.sin(a)*r,y,Math.cos(a)*r];}),.006,weld,'skin');}
    batch(g);
  }
  // Thin beveled hexagons, not a printed honeycomb texture.
  const hexShape=new T.Shape();for(let i=0;i<6;i++){const a=Math.PI/6+i*TAU/6,px=Math.cos(a)*.151,py=Math.sin(a)*.151;i?hexShape.lineTo(px,py):hexShape.moveTo(px,py);}hexShape.closePath();
  const hexGeo=new T.ExtrudeGeometry(hexShape,{depth:.028,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:1,steps:1});hexGeo.translate(0,0,-.014);
  const tilePositions=[];
  for(let row=0,y=2.8;y<51.8;row++,y+=.235){const r=radiusAt(y);if(r<.09)continue;const span=2.99*r,n=Math.floor(span/.272);for(let i=0;i<n;i++){const a=-1.495+((i+.5+(row%2)*.5)/n)*2.99;if(a>1.495)continue;const slope=(radiusAt(y+.005)-radiusAt(y-.005))/.01;tilePositions.push({x:Math.sin(a)*(r+.048),y,z:Math.cos(a)*(r+.048),normal:V(Math.sin(a),-slope,Math.cos(a)).normalize()});}}
  function instances(g,list,sys,geometry=hexGeo){
    const m=new T.InstancedMesh(geometry,tileMat,list.length),dummy=new T.Object3D(),n=V(0,0,1),c=new T.Color();
    list.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.quaternion.setFromUnitVectors(n,p.normal);dummy.scale.setScalar(.985+rand()*.015);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);const v=.68+rand()*.30;c.setRGB(v,v*.99,v*.97);m.setColorAt(i,c);});
    m.instanceMatrix.needsUpdate=true;m.userData.system=sys;m.castShadow=true;m.receiveShadow=false;g.add(m);pickable.push(m);tileCount+=list.length;return m;
  }
  instances(tileFront,tilePositions,'tiles');
  // Aft edge and visible attachment rail; no legacy Raptor-2 individual shrouds.
  for(const g of [shellBack,shellFront]){
    const start=g===shellFront?-Math.PI/2:Math.PI/2;
    add(g,new T.CylinderGeometry(4.50,4.50,.30,96,1,true,start,Math.PI),dark,[0,2.65,0],'skin');
  }
  function makeFlap(side,fore){
    const y=fore?35.2:2.7,h=fore?8.0:12.4,r=radiusAt(y),topR=radiusAt(y+h),width=fore?2.65:3.55;
    const g=new T.Group();g.position.set(side*r,y,fore?-1.0:0);systems.flaps.add(g);g.scale.x=side;g.userData.system='flaps';
    const pts=[[0,0],[width,.35],[width+.18,h*.45],[fore?1.15:.45,h-.5],[topR-r,h],[0,0]];
    const s=new T.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));
    const shape=new T.ExtrudeGeometry(s,{depth:.16,bevelEnabled:true,bevelSegments:3,bevelSize:.06,bevelThickness:.04,steps:1});shape.translate(0,0,-.08);add(g,shape,steel,[0,0,0],'flaps');
    add(g,new T.ShapeGeometry(s),blanket,[0,0,.095],'flaps').receiveShadow=false;
    function inPoly(x,y){let yes=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
    const tiles=[];for(let row=0,v=.18;v<h-.1;row++,v+=.235)for(let u=topR-r+.16+(row%2)*.136;u<width+.1;u+=.272){if([[u,v],[u+.155,v],[u-.155,v],[u,v+.155],[u,v-.155]].every(([x,y])=>inPoly(x,y)))tiles.push({x:u,y:v,z:.115,normal:V(0,0,1)});}
    instances(g,tiles,'flaps');
    // Root follows the narrowing nose rather than hovering beside it.
    const rootTop=topR-r;
    rod(g,[0,.2,-.04],[rootTop,h-.2,-.04],.13,dark,'flaps');
    for(let j=0;j<10;j++){const t=(j+.4)/10;const x=rootTop*t;const y0=.2+(h-.4)*t;const ring=cyl(g,.19,.31,[x,y0,-.04],silver,.19,'flaps');ring.rotation.z=-Math.atan2(rootTop,h);}
    for(const t of [.22,.65]){const x=rootTop*t;box(g,[.55,.46,.34],[x+.28,h*t,-.24],dark,'flaps');rod(g,[x+.2,h*t,-.45],[x+.72,h*t+.45,-.22],.075,silver,'flaps');}
    for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];rod(g,[...a,.105],[...b,.105],.031,weld,'flaps');}
    batch(g);flaps.push({g,fore,side});
  }
  for(const side of [-1,1]){makeFlap(side,false);makeFlap(side,true);}
  // Exposed flight hardware on the leeward side: quiet scale-correct details.
  const fittings=new T.Group();shellBack.add(fittings);
  for(const a of [2.15,-2.15]){
    const rail=new T.Group();rail.rotation.y=a;fittings.add(rail);
    box(rail,[.26,28,.12],[0,18,4.54],silver,'skin');
    for(let y=4.2;y<32;y+=1.8){box(rail,[.38,.06,.18],[0,y,4.57],weld,'skin');for(const x of [-.12,.12])ball(rail,.028,[x,y,4.67],silver,'skin');}
    batch(rail);
  }
  for(const y of [17.8,28.5])for(const a of [2.72,-2.72]){
    const g=new T.Group();g.position.set(Math.sin(a)*4.5,y,Math.cos(a)*4.5);g.rotation.y=a;fittings.add(g);
    box(g,[.58,.78,.12],[0,0,.08],silver,'payload');const ring=torus(g,.18,.055,[0,0,.20],dark,'z','payload');ring.scale.y=1.2;ball(g,.08,[0,0,.17],silver,'payload');batch(g);
  }
  for(const y of [10.5,29.4,33.2])for(const side of [-1,1]){
    const g=new T.Group();g.position.set(side*2.7,y,-3.64);g.rotation.y=side*2.50;fittings.add(g);
    box(g,[.5,.38,.18],[0,0,0],dark,'payload');for(const x of [-.12,.12]){const lens=cyl(g,.065,.035,[x,0,.11],silver,.065,'payload');lens.rotation.x=Math.PI/2;}batch(g);
  }
  const door=new T.Group();door.position.set(0,33.0,-4.52);door.rotation.y=Math.PI;fittings.add(door);
  box(door,[3.2,.56,.06],[0,0,0],dark,'payload');box(door,[3.08,.40,.08],[0,.03,.05],steel,'payload');
  for(const x of [-1.38,1.38])box(door,[.09,.58,.12],[x,0,.12],silver,'payload');batch(door);
  const labelCanvas=document.createElement('canvas');labelCanvas.width=512;labelCanvas.height=256;const lc=labelCanvas.getContext('2d');lc.fillStyle='#1c2426';lc.font='500 138px monospace';lc.textAlign='center';lc.fillText('S39',256,172);
  const labelTexture=new T.CanvasTexture(labelCanvas);labelTexture.colorSpace=T.SRGBColorSpace;
  const label=add(fittings,new T.CylinderGeometry(4.522,4.522,1.3,64,1,true,Math.PI-.29,.58),new T.MeshStandardMaterial({map:labelTexture,transparent:true,roughness:.5,metalness:.2,depthWrite:false}),[0,30,0],'skin');
  // Representative cutaway vessels. Their dimensions are not public V3 engineering data.
  function vessel(y0,y1,mat){
    const r=4.25,half=Math.PI,prof=[V(r,y0,0),V(r,y1,0)].map(v=>new T.Vector2(v.x,v.y));
    add(inside,new T.LatheGeometry(prof,80,Math.PI/2,Math.PI),silver,[0,0,0],'tanks');
    const fluid=add(inside,new T.CylinderGeometry(r-.08,r-.08,y1-y0-.25,80,1,false,Math.PI/2,Math.PI),mat,[0,(y0+y1)/2,0],'tanks');
    // Closed cross-section: forward cut face shows propellant without hiding rear structure.
    for(const y of [y0,y1]){const dome=add(inside,new T.SphereGeometry(r,64,24,Math.PI/2,Math.PI,0,Math.PI),silver,[0,y,0],'tanks');dome.scale.y=.28;}
    for(let y=y0+.8;y<y1-.5;y+=1.8){const pts=Array.from({length:61},(_,i)=>{const a=Math.PI/2+i*Math.PI/60;return [Math.sin(a)*4.30,y,Math.cos(a)*4.30];});pipe(inside,pts,.055,weld,'tanks');}
    return fluid;
  }
  vessel(6.2,22.2,blue);vessel(22.2,32.0,amber);
  for(const [r,y] of [[1.15,40],[.85,43]]){const s=ball(inside,r,[0,y,0],silver,'tanks');for(const x of [-1,1])rod(inside,[x*r*.6,y-.75,0],[x*(radiusAt(y-2)-.25),y-2,-.2],.07,dark,'tanks');torus(inside,r,.035,[0,y,0],weld,'y','tanks');}
  pipe(inside,[[.52,40],[.52,32],[.52,23],[.52,7],[.52,4.8]],.16,silver,'tanks');
  pipe(inside,[[-.52,43],[-.52,32],[-.52,23],[-.52,7],[-.52,4.8]],.13,silver,'tanks');
  for(let y=6;y<38;y+=2.7){rod(inside,[-.80,y,0],[.82,y,0],.04,dark,'tanks');}
  for(const [x,c] of [[.52,0x65bfd4],[-.52,0xe4ae66]]){
    const group=new T.Group();inside.add(group);const dots=new T.InstancedMesh(new T.SphereGeometry(.11,8,6),new T.MeshBasicMaterial({color:c}),18);group.add(dots);flows.push({dots,x});
  }
  batch(inside);
  const racks=new T.Group();systems.payload.add(racks);
  for(const side of [-1,1])for(const z of [-2.1,2.1])rod(racks,[side*2.1,32.5,z],[side*1.5,39.5,z*.7],.075,silver,'payload');
  for(const y of [33.5,35.2,36.9,38.6]){box(racks,[3.9,.07,3.8],[0,y,0],dark,'payload');for(let i=0;i<4;i++)box(racks,[3.2,.09,.62],[0,y+.11,-1.35+i*.9],silver,'payload');}
  batch(racks);
  // Thrust structure and six individually articulated engines.
  torus(chamber,4.22,.12,[0,4.7,0],dark,'y','engines');
  const mounts=engineStations();
  // Each brace terminates at a real engine mounting ring, not in free space.
  for(const pos of mounts){
    const a=Math.atan2(pos.x,pos.z);
    torus(chamber,.44,.065,[pos.x,4.55,pos.z],dark,'y','engines');
    for(const side of [-1,1])rod(chamber,[Math.sin(a+side*.20)*4.2,4.7,Math.cos(a+side*.20)*4.2],[pos.x+side*.33,4.55,pos.z],.085,silver,'engines');
  }
  // Representative distribution manifolds connect the downcomers to engine ports.
  torus(chamber,3.25,.095,[0,4.92,0],silver,'y','engines');
  torus(chamber,2.85,.080,[0,5.10,0],copper,'y','engines');
  pipe(chamber,[[.52,4.8,0],[.52,4.92,1.5],[0,4.92,3.25]],.13,silver,'engines');
  pipe(chamber,[[-.52,4.8,0],[-.52,5.10,1.5],[0,5.10,2.85]],.105,copper,'engines');
  for(const pos of mounts){const a=Math.atan2(pos.x,pos.z);for(const [r,y,offset,mat] of [[3.25,4.92,.37,silver],[2.85,5.10,-.37,copper]])pipe(chamber,[[Math.sin(a)*r,y,Math.cos(a)*r],[pos.x+offset,y,pos.z-.04],[pos.x+offset,4.25,pos.z-.04]],.065,mat,'engines');}
  for(const [index,pos] of mounts.entries()){
    const g=new T.Group();g.position.set(pos.x,3.4,pos.z);chamber.add(g);
    const length=pos.vacuum?2.95:1.8,bottom=-3.05+(pos.vacuum?0:.85),throat=bottom+length;
    const bell=[];for(let i=0;i<=70;i++){const t=i/70;const y=bottom+length*t;const radius=.19+(pos.radius-.19)*(1-t)**1.65;bell.push(new T.Vector2(radius,y));}
    add(g,new T.LatheGeometry(bell,96),nozzleMat,[0,0,0],'engines');
    torus(g,pos.radius,.038,[0,bottom,0],silver,'y','engines');
    for(let j=1;j<7;j++){const t=j/9,rad=.19+(pos.radius-.19)*(1-t)**1.65;torus(g,rad+.012,.010,[0,bottom+length*t,0],weld,'y','engines');}
    // Fine cooling-channel relief and small weld bands follow the bell surface.
    for(let i=0;i<40;i++){const a=i*TAU/40;pipe(g,Array.from({length:15},(_,j)=>{const t=.07+j*.86/14,rad=.19+(pos.radius-.19)*(1-t)**1.65+.008;return [Math.sin(a)*rad,bottom+length*t,Math.cos(a)*rad];}),.006,weld,'engines');}
    cyl(g,.235,.61,[0,throat+.25,0],copper,.22,'engines');
    torus(g,.29,.046,[0,throat+.55,0],silver,'y','engines');
    for(let j=0;j<12;j++){const a=j*TAU/12;cyl(g,.030,.065,[Math.sin(a)*.28,throat+.59,Math.cos(a)*.28],silver,.030,'engines');}
    // Compact integrated powerhead: no exposed Raptor-2 spaghetti or individual engine cover.
    const head=ball(g,.38,[0,throat+.97,0],silver,'engines');head.scale.set(1,1.15,.86);
    for(const side of [-1,1]){const pump=ball(g,.22,[side*.31,throat+.94,-.04],dark,'engines');pump.scale.set(1,1.2,.9);pipe(g,[[side*.46,throat+1.35,-.06],[side*.48,throat+.95,.04],[side*.26,throat+.65,.08]],.092,silver,'engines');}
    cyl(g,.12,.42,[0,throat+1.48,0],silver,.12,'engines');
    for(const side of [-1,1]){rod(g,[side*.49,.65,.08],[side*.40,-.04,.08],.045,dark,'engines');const j=ball(g,.072,[side*.40,-.04,.08],silver,'engines');}
    for(const x of [-.3,.3])rod(chamber,[pos.x+x,4.5,pos.z],[pos.x+x,3.9,pos.z],.08,silver,'engines');
    batch(g);engines.push({g,vacuum:pos.vacuum});
    if(!pos.vacuum){
      const jet=createPlume(index*7.39);g.add(jet.mesh);jet.mesh.position.y=bottom;plumes.push(jet);
    }
  }
  batch(chamber);
  for(const g of batches)mergeGroup(g);
  // Visual-only reentry tint. It never appears in the normal material study.
  const heating=new T.Mesh(new T.LatheGeometry(profile,96,-1.50,3.0),new T.MeshBasicMaterial({color:0xeb642d,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));heating.scale.set(1.018,1.0002,1.018);body.add(heating);
  function update(pose,mode,cutaway,time=0){
    root.rotation.set(pose.pitch,pose.yaw-.28,pose.roll);
    root.position.set(pose.travelX,pose.travelY,0);
    const reveal=cutaway||mode==='section'||mode==='propulsion';inside.visible=racks.visible=reveal;
    const amount=mode==='section'?pose.explode:(cutaway?1:0);
    shellFront.visible=tileFront.visible=mode!=='propulsion';
    shellFront.position.z=tileFront.position.z=amount*10;
    if(reveal&&mode!=='section')shellFront.visible=tileFront.visible=false;
    if(mode==='section'){shellFront.visible=tileFront.visible=amount<.98;shellFront.position.z=tileFront.position.z=amount*12;}
    for(const f of flaps)f.g.rotation.y=f.side*pose.flap*(f.fore?.82:1);
    for(const e of engines)if(!e.vacuum)e.g.rotation.z=mode==='entry'?.09*Math.sin(pose.p*5)*pose.throttle:0;
    plumes.forEach((j,i)=>j.update(pose['engine'+(i+1)],time));
    for(const {dots,x} of flows){dots.visible=mode==='propulsion'&&pose.flow>.001;const o=new T.Object3D();for(let i=0;i<18;i++){o.position.set(x,5+((1-(pose.p*2+i/18)%1)*27),.22);o.updateMatrix();dots.setMatrixAt(i,o.matrix);}dots.instanceMatrix.needsUpdate=true;}
    heating.visible=pose.heat>0;heating.material.opacity=pose.heat*.10;
  }
  function select(key){for(const [k,g] of Object.entries(systems))g.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&o.material.emissive){o.material.emissive.setHex(0);}});}
  function focusBounds(key){root.updateMatrixWorld(true);return new T.Box3().setFromObject(systems[key]);}
  return {root,body,systems,update,select,pickable,flaps,engines,plumes,focusBounds,stats:{parts:partCount,tiles:tileCount,engines:engines.length},materials:{steel,tileMat},mounts};
}
