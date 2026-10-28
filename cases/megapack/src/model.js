import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {LAYOUT,MODULES,HERO_MODULE,PUBLIC,EXPLODE,cellPos,clamp,smooth,lerp} from './data.js';
const V=(...p)=>new T.Vector3(...p);

export function canvasTex(w,h,draw,repeat=true){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t;}
export function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}

// Shared materials and textures (also used by the site and comparison scenes).
export function createMaterials(){
  const rand=rng(7);
  const grille=canvasTex(256,64,(x,w,h)=>{x.fillStyle='#16191b';x.fillRect(0,0,w,h);for(let i=3;i<h;i+=6){x.fillStyle='#3a4044';x.fillRect(0,i,w,2);x.fillStyle='#0b0d0e';x.fillRect(0,i+2,w,1);}x.strokeStyle='#5c6266';x.lineWidth=3;x.strokeRect(1,1,w-2,h-2);});
  const mesh=canvasTex(128,128,(x,w,h)=>{x.fillStyle='#202427';x.fillRect(0,0,w,h);x.fillStyle='#0c0e0f';for(let i=0;i<w;i+=8)for(let j=0;j<h;j+=8)x.fillRect(i+2,j+2,4,4);});
  const white=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#ecebe6';x.fillRect(0,0,w,h);for(let i=0;i<1400;i++){const v=225+rand()*22;x.fillStyle=`rgba(${v},${v},${v-3},.25)`;x.fillRect(rand()*w,rand()*h,2,2);}});
  const logo=canvasTex(512,96,(x,w,h)=>{x.fillStyle='#e9e8e3';x.fillRect(0,0,w,h);x.fillStyle='#d8262d';x.font='600 54px "Segoe UI",Arial,sans-serif';x.textBaseline='middle';const s='TESLA';let px=40;for(const ch of s){x.fillText(ch,px,h/2+2);px+=x.measureText(ch).width+44;}},false);
  const sticker=canvasTex(64,32,(x,w,h)=>{x.fillStyle='#f4f4f0';x.fillRect(0,0,w,h);x.fillStyle='#6a6d6e';for(let i=0;i<4;i++)x.fillRect(6,6+i*6,30+((i*13)%20),2);x.fillRect(46,6,12,20);},false);
  const concrete=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#b4b1a9';x.fillRect(0,0,w,h);for(let i=0;i<2600;i++){const v=150+rand()*70;x.fillStyle=`rgba(${v},${v-2},${v-8},.35)`;x.fillRect(rand()*w,rand()*h,1+rand()*2,1+rand()*2);}});
  const flow=canvasTex(128,16,(x,w,h)=>{x.fillStyle='#000';x.fillRect(0,0,w,h);const g=x.createLinearGradient(0,0,w,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.7,'rgba(255,255,255,.95)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,h);});
  const mk=o=>new T.MeshStandardMaterial(o);
  const M={
    shell:mk({map:white,color:0xffffff,metalness:.12,roughness:.46}),
    door:mk({map:white,color:0xfbfbf8,metalness:.1,roughness:.42,transparent:true,opacity:1}),
    frame:mk({color:0xd9d9d4,metalness:.3,roughness:.5}),
    interior:mk({color:0x8d9396,metalness:.4,roughness:.55}),
    darkInterior:mk({color:0x3b4043,metalness:.4,roughness:.65}),
    grille:mk({map:grille,color:0xffffff,metalness:.5,roughness:.5}),
    mesh:mk({map:mesh,color:0xb8bcbe,metalness:.25,roughness:.85,side:T.DoubleSide}),
    logo:mk({map:logo,color:0xffffff,metalness:.1,roughness:.45}),
    sticker:mk({map:sticker,color:0xffffff,roughness:.6}),
    black:mk({color:0x151718,metalness:.2,roughness:.55}),
    rubber:mk({color:0x1c1e1f,metalness:0,roughness:.8}),
    module:mk({color:0xb9bdbf,metalness:.75,roughness:.32}),
    moduleLid:mk({color:0xc8cbcc,metalness:.7,roughness:.3,transparent:true,opacity:1}),
    orange:mk({color:0xd8692a,metalness:.25,roughness:.45}),
    inverter:mk({color:0x4a5054,metalness:.55,roughness:.4}),
    fin:mk({color:0x7d8589,metalness:.85,roughness:.3}),
    cell:mk({color:0xffffff,metalness:.35,roughness:.38}),
    tray:mk({color:0x9aa1a4,metalness:.8,roughness:.3}),
    coldPlate:mk({color:0xc6ccd0,metalness:.9,roughness:.25}),
    copper:mk({color:0xc0763f,metalness:.9,roughness:.3}),
    pump:mk({color:0x2f5d8a,metalness:.45,roughness:.4}),
    compressor:mk({color:0x26292b,metalness:.55,roughness:.4}),
    heater:mk({color:0x8c3b24,metalness:.4,roughness:.45}),
    hose:mk({color:0x2a2d2f,metalness:.1,roughness:.7}),
    steel:mk({color:0x9aa0a3,metalness:.85,roughness:.32}),
    fan:mk({color:0x2a2e31,metalness:.3,roughness:.55,side:T.DoubleSide}),
    radiator:mk({color:0x9fa7aa,metalness:.85,roughness:.35}),
    panel:mk({color:0xf2f2ee,metalness:.1,roughness:.5}),
    breaker:mk({color:0x2c3033,metalness:.3,roughness:.5}),
    yellow:mk({color:0xe7c32d,metalness:.2,roughness:.5}),
    green:mk({color:0x3c8b4a,metalness:.2,roughness:.5}),
    transformer:mk({color:0x4f7a58,metalness:.3,roughness:.5}),
    concrete:mk({map:concrete,color:0xffffff,metalness:0,roughness:.9}),
    vent:mk({color:0x6f777b,metalness:.75,roughness:.35}),
    sparker:mk({color:0xd8d2c0,emissive:0xffb347,emissiveIntensity:0,metalness:.4,roughness:.4}),
    coolFlow:new T.MeshBasicMaterial({map:flow,color:0x58c4ff,transparent:true,opacity:.9,depthWrite:false}),
    powerFlow:new T.MeshBasicMaterial({map:flow.clone(),color:0x7dff9a,transparent:true,opacity:.95,depthWrite:false})
  };
  M.powerFlow.map.wrapS=T.RepeatWrapping;M.powerFlow.map.needsUpdate=true;
  return M;
}

// Merge static child meshes that share a material into one mesh (keeps detail, cuts draw calls).
function flatten(group){
  const by=new Map(),meshes=[];group.updateMatrixWorld(true);const inv=group.matrixWorld.clone().invert();
  const walk=o=>{for(const c of [...o.children]){if(c.userData.keep)continue;if(c.isMesh&&!c.isInstancedMesh)meshes.push(c);else if(!c.isMesh)walk(c);}};walk(group);
  for(const o of meshes){const g=o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)),flat=g.index?g.toNonIndexed():g;
    for(const k of Object.keys(flat.attributes))if(!['position','normal','uv'].includes(k))flat.deleteAttribute(k);
    if(!flat.attributes.uv)flat.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(flat.attributes.position.count*2),2));
    if(!by.has(o.material))by.set(o.material,[]);by.get(o.material).push(flat);o.parent.remove(o);}
  const prune=o=>{for(const c of [...o.children])if(!c.isMesh&&!c.userData.keep){prune(c);if(!c.children.length)o.remove(c);}};prune(group);
  return [...by].map(([mat,geos])=>({mat,geo:mergeGeometries(geos)}));
}
export function bake(group,pickable=[]){
  for(const {mat,geo} of flatten(group)){const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;m.userData.system=group.userData.system;group.add(m);pickable.push(m);}
}
export const box=(p,w,h,d,mat,x=0,y=0,z=0)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);p.add(m);return m;};
export const cyl=(p,r,h,mat,x=0,y=0,z=0,axis='y',seg=20,r2=r)=>{const m=new T.Mesh(new T.CylinderGeometry(r,r2,h,seg),mat);m.position.set(x,y,z);if(axis==='x')m.rotation.z=Math.PI/2;if(axis==='z')m.rotation.x=Math.PI/2;p.add(m);return m;};
export const tube=(p,pts,r,mat,seg=48)=>{const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),seg,r,8),mat);p.add(m);return m;};
const poly=(p,pts,r,mat)=>{const path=new T.CurvePath();for(let i=1;i<pts.length;i++)path.add(new T.LineCurve3(V(...pts[i-1]),V(...pts[i])));const m=new T.Mesh(new T.TubeGeometry(path,pts.length*8,r,8),mat);p.add(m);return m;};

// One Megapack 2 XL. Local frame: x along the 8.8 m length, y up from the foundation, +z = door side.
export function createUnit(M=createMaterials()){
  const L=LAYOUT,W=L.W,D=L.D,root=new T.Group(),pickable=[],systems={};
  const sys=key=>{const g=new T.Group();g.userData={system:key,offset:V(...EXPLODE[key])};systems[key]=g;root.add(g);return g;};
  for(const k of Object.keys(EXPLODE))sys(k);
  const fz=D/2,zb=-D/2;

  // ---- foundation pad (not a system, never explodes) ----
  const pad=new T.Group();root.add(pad);box(pad,W+.6,.22,D+.7,M.concrete,0,-.11,0);bake(pad);pad.children.forEach(m=>{m.castShadow=false;});

  // ---- enclosure: plinth, side and rear walls, column posts, top deck ----
  const en=systems.enclosure;
  box(en,W,L.plinth,D,M.frame,0,L.plinth/2,0);
  for(let i=0;i<12;i++){const x=-W/2+.35+i*(W-.7)/11;box(en,.16,.05,.02,M.darkInterior,x,.045,fz-.008);} // forklift / anchor pockets seen along the base
  const bodyH=L.bodyTop-L.plinth,yc=L.plinth+bodyH/2;
  box(en,W,bodyH,.03,M.shell,0,yc,zb+.015);                 // rear wall
  box(en,.04,bodyH,D,M.shell,-W/2+.02,yc,0);box(en,.04,bodyH,D,M.shell,W/2-.02,yc,0);
  box(en,W,.05,D,M.shell,0,L.bodyTop-.025,0);                // battery-bay ceiling (vents sit in it)
  box(en,W-.1,.02,D-.1,M.darkInterior,0,L.plinth+.03,0);     // floor
  box(en,W-.08,bodyH-.06,.006,M.darkInterior,0,yc,zb+.033);   // inner rear liner
  for(const c of L.cols)box(en,.035,bodyH,.06,M.frame,c.x0,yc,fz-.03);
  box(en,.035,bodyH,.06,M.frame,L.cols[9].x1,yc,fz-.03);
  box(en,W,.05,.06,M.frame,0,L.bodyTop-.05,fz-.03);box(en,W,.05,.06,M.frame,0,L.plinth+.03,fz-.03);
  // rear ribs (the back is plain white sheet with vertical stiffeners)
  for(let i=1;i<10;i++)box(en,.05,bodyH-.1,.008,M.shell,-W/2+i*W/10,yc,zb-.004);
  // shelf rails in each bay
  for(const c of L.cols)if(c.kind==='bay')for(const y of L.modY){box(en,.03,.03,D-.2,M.steel,c.x0+.05,y-L.modH/2-.02,0);box(en,.03,.03,D-.2,M.steel,c.x1-.05,y-L.modH/2-.02,0);}
  bake(en,pickable);

  // ---- doors: ten hinged leaves on the front ----
  const doors=[];
  for(const c of L.cols){
    const hinge=new T.Group();hinge.position.set(c.x0+.02,L.plinth+bodyH/2,fz-.02);en.add(hinge);
    const leaf=new T.Group();hinge.add(leaf);const w=c.w-.04;
    const d=box(leaf,w,bodyH-.07,.024,M.door,w/2,0,0);d.castShadow=d.receiveShadow=true;d.userData.system='enclosure';pickable.push(d);
    const h=box(leaf,.025,.2,.02,M.black,w-.06,.05,.014);h.userData.system='enclosure';pickable.push(h);
    box(leaf,w-.08,.004,.004,M.frame,w/2,bodyH/2-.1,.013);box(leaf,w-.08,.004,.004,M.frame,w/2,-bodyH/2+.1,.013);
    hinge.userData={col:c,leaf};doors.push(hinge);
  }

  // ---- thermal roof: frame, front grilles, logo, fans and radiators under a mesh top ----
  const rf=systems.roof,ry=L.bodyTop,rh=L.roofH;
  box(rf,W,.06,D,M.shell,0,ry+.03,0);
  for(const [x,z] of [[-W/2+.12,fz-.12],[W/2-.12,fz-.12],[-W/2+.12,zb+.12],[W/2-.12,zb+.12]]){box(rf,.24,rh,.24,M.shell,x,ry+rh/2,z);box(rf,.12,.08,.02,M.black,x,ry+rh-.07,z+(z>0?.108:-.108));} // corner posts with lifting castings
  const grW=(W-.24-.9)/8;
  for(let i=0;i<8;i++){const x=-W/2+.24+grW*(i+.5)-(i>=4?0:0);const g=box(rf,grW-.04,rh-.12,.02,M.grille,x,ry+rh/2,fz-.01);g.material=M.grille;box(rf,grW-.04,rh-.12,.02,M.grille,x,ry+rh/2,zb+.01);}
  box(rf,.73,rh-.12,.02,M.logo,W/2-.505,ry+rh/2,fz-.01);box(rf,.73,rh-.12,.02,M.shell,W/2-.505,ry+rh/2,zb+.01);
  box(rf,W,.05,.06,M.shell,0,ry+rh-.025,fz-.03);box(rf,W,.05,.06,M.shell,0,ry+rh-.025,zb+.03);box(rf,W,.05,.06,M.shell,0,ry+.085,fz-.03);
  box(rf,.12,.06,.04,M.black,0,ry+rh-.05,fz-.02); // centre lifting point
  const roofTop=box(rf,W-.04,.012,D-.04,M.mesh,0,ry+rh-.006,0);roofTop.userData.keep=true;roofTop.userData.system='roof';pickable.push(roofTop);
  // radiators (slanted finned cores) and fans
  for(let i=0;i<8;i++){const x=-W/2+.24+grW*(i+.5);const r=box(rf,grW-.12,.03,D*.62,M.radiator,x,ry+.2,-.05);r.rotation.x=-.12;for(let k=0;k<7;k++)box(rf,.006,.05,D*.6,M.fin,x-grW/2+.12+k*(grW-.24)/6,ry+.22,-.05);}
  bake(rf,pickable);rf.add(roofTop);
  const fans=[];
  for(let i=0;i<8;i++){const x=-W/2+.24+grW*(i+.5),f=new T.Group();f.position.set(x,ry+rh-.07,-.05);rf.add(f);
    const ring=new T.Mesh(new T.TorusGeometry(.33,.02,8,40),M.fan);ring.rotation.x=Math.PI/2;f.add(ring);
    const hub=cyl(f,.07,.06,M.fan);hub.userData.system='roof';
    for(let b=0;b<7;b++){const bl=box(f,.27,.008,.1,M.fan,.17,0,0);bl.rotation.x=.45;const piv=new T.Group();piv.rotation.y=b/7*Math.PI*2;piv.add(bl);f.add(piv);}
    f.traverse(o=>{if(o.isMesh){o.userData.system='roof';o.castShadow=true;}});fans.push(f);}

  // ---- explosion control: overpressure vents in the bay ceiling, sparkers inside the bays ----
  const sf=systems.safety,vents=[];
  const bayCols=L.cols.filter(c=>c.kind==='bay');
  for(let i=0;i<PUBLIC.ventsXL;i++){const c=bayCols[i%8],k=Math.floor(i/8),zz=-.45+(k%4)*.32+(i>=24?.16:0);
    const hinge=new T.Group();hinge.position.set(c.cx-.15,L.bodyTop+.005,zz);sf.add(hinge);
    const flap=box(hinge,.3,.012,.22,M.vent,.15,.006,0);flap.userData.system='safety';pickable.push(flap);vents.push(hinge);}
  const sparkers=[];
  for(let i=0;i<PUBLIC.sparkers;i++){const c=bayCols[Math.floor(i*8/PUBLIC.sparkers)],y=[.95,1.65,2.25][i%3],s=new T.Group();s.position.set(c.x0+.06,y,-.55+(i%2)*.6);sf.add(s);
    const b=cyl(s,.018,.06,M.steel,0,0,0,'x');b.userData.system='safety';const tip=cyl(s,.008,.03,M.sparker,.04,0,0,'x');tip.userData.system='safety';pickable.push(b);sparkers.push(tip);}

  // ---- battery modules: instanced shells + inverters, one hero module built in full ----
  const mod=systems.modules,inv=systems.inverter,cel=systems.cells;
  const tmpl=new T.Group(),mw=L.modW,mh=L.modH,md=L.modD;
  box(tmpl,mw,.02,md,M.module,0,-mh/2+.01,0);box(tmpl,.02,mh,md,M.module,-mw/2+.01,0,0);box(tmpl,.02,mh,md,M.module,mw/2-.01,0,0);box(tmpl,mw,mh,.02,M.module,0,0,-md/2+.01);
  for(let t=0;t<3;t++){box(tmpl,mw-.04,.012,md-.04,M.tray,0,-mh/2+.025+t*L.trayH,0);box(tmpl,mw,.03,.02,M.module,0,-mh/2+.1+t*L.trayH,md/2-.01);}
  box(tmpl,mw-.04,.035,.04,M.orange,0,mh/2-.04,md/2-.03);           // orange busbar cover along the top front
  box(tmpl,.12,.05,.004,M.sticker,-.18,mh/2-.13,md/2);
  const lidT=new T.Group();box(lidT,mw,.02,md,M.moduleLid,0,mh/2-.01,0);for(let k=0;k<6;k++)box(lidT,mw-.06,.006,.03,M.moduleLid,0,mh/2+.003,-md/2+.2+k*.2);
  const invT=new T.Group();box(invT,mw-.08,mh*.42,.07,M.inverter,0,-mh*.12,0);for(let k=0;k<9;k++)box(invT,.008,mh*.38,.03,M.fin,-mw/2+.1+k*(mw-.2)/8,-mh*.12,.05);
  for(let k=0;k<3;k++)tube(invT,[[-.3+k*.25,mh*.12,.03],[-.33+k*.25,mh*.02,.06],[-.2+k*.25,-mh*.1,.07],[-.12+k*.25,mh*.05,.05],[-.15+k*.25,mh*.2,.03]],.01,M.hose,24);
  const instance=(group,parts,system,count)=>parts.map(({mat,geo})=>{const im=new T.InstancedMesh(geo,mat,count);im.userData.system=system;im.castShadow=im.receiveShadow=true;group.add(im);pickable.push(im);return im;});
  const shellIM=instance(mod,flatten(tmpl),'modules',24),lidIM=instance(mod,flatten(lidT),'modules',24),invIM=instance(inv,flatten(invT),'inverter',24);
  // cells: one instanced mesh for all 8,064, colour per instance (state of charge / temperature)
  const [ct,cw,chh]=PUBLIC.cellMm.map(v=>v/1000);
  const cellGeo=new T.BoxGeometry(ct,chh,cw);cellGeo.translate(0,0,0);
  const cells=new T.InstancedMesh(cellGeo,M.cell,PUBLIC.modules*336);cells.userData.system='cells';cells.castShadow=true;cel.add(cells);pickable.push(cells);
  const cellLocal=[];for(let t=0;t<3;t++)for(let iz=0;iz<L.cellsZ;iz++)for(let ix=0;ix<L.cellsX;ix++){const c=cellPos(t,ix,iz);cellLocal.push({t,ix,iz,p:V(c.x,c.y,c.z)});}
  const terminals=new T.InstancedMesh(new T.BoxGeometry(ct*.7,.012,.03),M.steel,PUBLIC.modules*336*2);terminals.userData.system='cells';cel.add(terminals);
  // cold plates between trays (part of the thermal loop)
  const plates=new T.InstancedMesh(new T.BoxGeometry(mw-.06,.008,md-.06),M.coldPlate,PUBLIC.modules*3);plates.userData.system='cells';cel.add(plates);
  // module-front busbar (AC bus) and power-flow strip
  const bus=new T.Group();inv.add(bus);
  for(const y of L.modY){box(bus,W-.2,.025,.012,M.copper,0,y+mh/2+.035,fz-.11);}
  bake(bus,pickable);

  // ---- coolant loop: manifolds behind the modules, risers in the thermal cabinet, roof header ----
  const th=systems.thermal,tc=L.cols[4],loop=new T.Group();th.add(loop);
  const pipes=[];
  const mz=L.manifoldZ;for(const y of L.modY){pipes.push(poly(loop,[[-W/2+.15,y+.12,mz],[W/2-.15,y+.12,mz]],L.manifoldR,M.steel));pipes.push(poly(loop,[[-W/2+.15,y-.12,mz],[W/2-.15,y-.12,mz]],L.manifoldR,M.steel));}
  pipes.push(poly(loop,[[tc.cx-.1,L.modY[0]-.12,mz],[tc.cx-.1,L.bodyTop+.15,mz],[tc.cx-.1,L.bodyTop+.15,.1],[-W/2+.4,L.bodyTop+.15,.1]],.03,M.steel));
  pipes.push(poly(loop,[[tc.cx+.1,L.modY[0]+.12,mz],[tc.cx+.1,L.bodyTop+.12,mz],[tc.cx+.1,L.bodyTop+.12,-.3],[W/2-.4,L.bodyTop+.12,-.3]],.03,M.steel));
  // thermal cabinet internals
  const cab=new T.Group();th.add(cab);const cx=tc.cx;
  box(cab,tc.w-.06,bodyH-.1,.02,M.darkInterior,cx,yc,zb+.08);
  cyl(cab,.09,.22,M.pump,cx-.08,.45,.2,'y');cyl(cab,.06,.12,M.steel,cx-.08,.6,.2);cyl(cab,.09,.22,M.pump,cx+.1,.45,-.25,'y');            // twin pumps
  cyl(cab,.13,.32,M.compressor,cx,1.0,0,'y');cyl(cab,.13,.02,M.steel,cx,1.17,0);                                                           // compressor
  cyl(cab,.05,.42,M.heater,cx+.12,1.55,.25,'y');cyl(cab,.055,.04,M.steel,cx+.12,1.78,.25);                                               // in-line heater
  box(cab,tc.w-.12,.36,.3,M.inverter,cx,1.95,-.2);for(let k=0;k<5;k++)box(cab,tc.w-.16,.01,.25,M.fin,cx,1.82+k*.06,-.02);             // power conversion for the thermal system
  box(cab,.2,.3,.12,M.orange,cx-.05,1.45,.35);                                                                                              // expansion tank (orange in renders)
  tube(cab,[[cx-.08,.56,.2],[cx-.1,.8,.1],[cx,.86,0]],.018,M.copper,16);tube(cab,[[cx,1.16,0],[cx+.05,1.35,.15],[cx+.12,1.34,.25]],.015,M.copper,16);
  for(let k=0;k<4;k++)tube(cab,[[cx-.15+k*.1,.3,.4],[cx-.12+k*.1,.9,.45],[cx-.18+k*.1,1.6,.42],[cx-.15+k*.1,2.2,.3]],.012,M.hose,20);
  bake(cab,pickable);bake(loop,pickable);
  // animated coolant flow (visual only): one strip over each manifold
  const coolFlow=new T.Group();th.add(coolFlow);
  for(const y of L.modY)for(const dy of [.12,-.12]){const m=box(coolFlow,W-.3,.012,.042,M.coolFlow,0,y+dy+.023,L.manifoldZ);m.renderOrder=3;}
  { const m=box(coolFlow,.042,L.bodyTop-L.modY[0]+.3,.012,M.coolFlow,tc.cx-.1,(L.modY[0]+L.bodyTop)/2+.02,L.manifoldZ+.025);m.renderOrder=3; }

  // ---- customer interface bay ----
  const cib=systems.cib,ci=L.cols[5];
  box(cib,ci.w-.08,.9,.04,M.panel,ci.cx,1.75,.45);box(cib,.22,.3,.05,M.breaker,ci.cx,1.85,.48);box(cib,.14,.08,.02,M.panel,ci.cx,1.88,.51);
  box(cib,.06,.04,.02,M.yellow,ci.cx-.25,2.1,.48);box(cib,.06,.04,.02,M.yellow,ci.cx-.25,1.4,.48);cyl(cib,.025,.03,M.black,ci.cx+.25,1.5,.48,'z');
  box(cib,ci.w-.08,1.0,.04,M.panel,ci.cx,.8,.4);for(const [dx,mat] of [[-.25,M.orange],[-.18,M.orange],[-.1,M.green],[0,M.black],[.1,M.black]])box(cib,.035,1.05,.035,mat,ci.cx+dx,.8,.3);
  box(cib,ci.w-.1,.08,.08,M.steel,ci.cx,1.25,.3);
  bake(cib,pickable);

  // ---- pad-mount transformer next to the unit (shown in the work mode) ----
  const xf=new T.Group();root.add(xf);xf.position.set(W/2+2.3,0,-.2);
  box(xf,1.7,1.6,1.4,M.transformer,0,.85,0);for(let k=0;k<6;k++)box(xf,.04,1.2,.1,M.transformer,-.8+k*.32,.9,-.85);box(xf,2.1,.12,1.8,M.concrete,0,-.05,0);
  bake(xf);
  const gridCable=new T.Group();root.add(gridCable);
  const cablePts=[[ci.cx,.2,.3],[ci.cx,-.15,.3],[W/2+1.0,-.15,.3],[W/2+1.45,.4,-.1]];poly(gridCable,cablePts,.035,M.black);
  const powerStrips=new T.Group();root.add(powerStrips);
  { const m=poly(powerStrips,cablePts.map(p=>[p[0],p[1]+.002,p[2]+.04]),.02,M.powerFlow);m.renderOrder=4; }
  for(const y of L.modY){const m=box(powerStrips,W-.2,.012,.03,M.powerFlow,0,y+L.modH/2+.06,fz-.1);m.renderOrder=4;}

  // ---- instance placement ----
  const mat4=new T.Matrix4(),q=new T.Quaternion(),one=V(1,1,1),tmp=V(),cellColor=new T.Color();
  const modulePos=MODULES.map(m=>V(m.x,m.y,0));
  const stats={parts:0,modules:PUBLIC.modules,cells:cells.count,doors:doors.length,fans:fans.length,vents:vents.length,sparkers:sparkers.length};
  root.traverse(o=>{if(o.isInstancedMesh)stats.parts+=o.count;else if(o.isMesh)stats.parts+=Math.max(1,Math.round(o.geometry.attributes.position.count/24));});
  for(const k of Object.keys(systems))systems[k].traverse(o=>{if(o.isMesh)o.userData.system??=k;});
  const homes=Object.fromEntries(Object.entries(systems).map(([k,g])=>[k,g.position.clone()]));

  const MOD_Z=L.modZ;let lastKey='';
  function layout(explode,trays,lid,cellFill,safety){
    const key=[explode,trays,lid].map(v=>v.toFixed(4)).join()+(cellFill?'f':'')+(safety?'s':'');
    for(let n=0;n<24;n++){const m=MODULES[n],hero=n===HERO_MODULE;
      const slide=explode*1.25+(hero?trays*2:0),spread=explode*(m.row-1)*.32;
      modulePos[n].set(m.x*(1+explode*.06),m.y+spread+(hero?trays*.25:0),MOD_Z+slide);
      mat4.compose(modulePos[n],q,one);shellIM.forEach(im=>im.setMatrixAt(n,mat4));
      tmp.copy(modulePos[n]);tmp.y+=(hero?lid*.6:0);mat4.compose(tmp,q,one);lidIM.forEach(im=>im.setMatrixAt(n,mat4));
      tmp.copy(modulePos[n]);tmp.z+=L.modD/2+.035+explode*.35+(hero?trays*.4:0);mat4.compose(tmp,q,one);invIM.forEach(im=>im.setMatrixAt(n,mat4));
      for(let t=0;t<3;t++){tmp.copy(modulePos[n]);tmp.y+=-L.modH/2+.07+t*L.trayH+(hero?(t-1)*trays*.32:0)-.035+L.trayH-.06;mat4.compose(tmp,q,one);plates.setMatrixAt(n*3+t,mat4);}
    }
    if(key===lastKey)return;lastKey=key;
    for(let n=0;n<24;n++){const hero=n===HERO_MODULE;
      for(let i=0;i<336;i++){const c=cellLocal[i];tmp.copy(c.p).add(modulePos[n]);if(hero)tmp.y+=(c.t-1)*trays*.32;mat4.compose(tmp,q,one);cells.setMatrixAt(n*336+i,mat4);
        tmp.y+=PUBLIC.cellMm[2]/2000+.004;for(const s of [-1,1]){tmp.z+=s*.045;mat4.compose(tmp,q,one);terminals.setMatrixAt((n*336+i)*2+(s>0?1:0),mat4);tmp.z-=s*.045;}}}
    [...shellIM,...lidIM,...invIM].forEach(im=>{im.instanceMatrix.needsUpdate=true;im.computeBoundingSphere();});
    cells.instanceMatrix.needsUpdate=terminals.instanceMatrix.needsUpdate=plates.instanceMatrix.needsUpdate=true;cells.computeBoundingSphere();terminals.computeBoundingSphere();plates.computeBoundingSphere();
  }
  const BLUE=new T.Color(0x2e5fa6),FULL=new T.Color(0x49d6a0),EMPTY=new T.Color(0x1f3b66),HOT=new T.Color(0xff5a1f),WARM=new T.Color(0xf2c14e);
  function colorCells(fn){for(let i=0;i<cells.count;i++){fn(i,cellColor);cells.setColorAt(i,cellColor);}cells.instanceColor.needsUpdate=true;}
  colorCells((i,c)=>c.copy(BLUE));
  let colorKey='';
  const tempColor=(t,c)=>{const u=clamp((t-25)/150);c.copy(BLUE).lerp(WARM,smooth(0,.6,u)).lerp(HOT,smooth(.5,1,u));if(t>174)c.lerp(new T.Color(0xffe0a0),clamp((t-174)/300)*.6);};

  let selected=null;const baseEmissive=new Map();
  function select(key){selected=key;for(const [k,g] of Object.entries(systems))g.traverse(o=>{if(!o.isMesh)return;const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats){if(!m.emissive||m===M.sparker)continue;if(!baseEmissive.has(m))baseEmissive.set(m,m.emissive.getHex());}});
    // highlight by swapping in tinted clones, created once per (material, system)
    for(const [k,g] of Object.entries(systems))g.traverse(o=>{if(!o.isMesh||!o.material.emissive||o.material===M.sparker||o.material.isMeshBasicMaterial)return;o.userData.base??=o.material;
      if(k===key){o.userData.hi??=Object.assign(o.userData.base.clone(),{emissive:new T.Color(0x3a2a10),emissiveIntensity:1});o.material=o.userData.hi;}else o.material=o.userData.base;});}

  function update(pose,opt={}){
    const e=pose.explode||0,trays=pose.trays||0,cut=!!opt.section;
    for(const [k,g] of Object.entries(systems))g.position.copy(homes[k]).addScaledVector(g.userData.offset,k==='modules'||k==='cells'||k==='inverter'?0:e);
    // doors swing open, hide in explode/cut
    doors.forEach((d,i)=>{const open=opt.doorsOpen?1:(pose.doors?.[i]??0);d.rotation.y=-open*1.85;d.visible=e<.05&&!cut;});
    const lid=Math.max(cut?1:0,trays,opt.lidsOff?1:0);
    layout(e,trays,lid,false,false);
    lidIM.forEach(im=>{im.visible=lid<.999||trays>0;im.material.opacity=1;});
    if(cut&&trays===0)lidIM.forEach(im=>im.visible=false);
    const showCells=cut||trays>.01||opt.cells;cells.visible=terminals.visible=plates.visible=showCells;
    // roof top mesh hides when cut, so fans and vents read from above
    roofTop.visible=!cut&&!opt.roofOpen;
    // fans spin with the thermal duty (time-based rotation is visual only)
    const t=opt.time||0;fans.forEach((f,i)=>{f.rotation.y=t*(.4+pose.fans*14)+i;});
    // overpressure vents and sparkers
    const ventOpen=pose.safety?.vents||0;vents.forEach((v,i)=>v.rotation.z=ventOpen*(1.1+.25*Math.sin(i*1.7)));
    M.sparker.emissiveIntensity=pose.safety?.spark?6:0;
    // cell colours: SoC in the work mode, temperature in the safety mode
    if(opt.colorMode==='soc'){const s=opt.soc??0,k='soc'+s.toFixed(3);if(k!==colorKey){colorKey=k;colorCells((i,c)=>{const tray=Math.floor((i%336)/112);c.copy(EMPTY).lerp(FULL,clamp(s*3-tray));});}}
    else if(opt.colorMode==='temp'){const s=pose.safety,k='t'+s.tMin.toFixed(2);if(k!==colorKey){colorKey=k;colorCells((i,c)=>{const n=Math.floor(i/336),j=i%336,tray=Math.floor(j/112),r=j%112;
      // front row of the middle tray (iz = 7 → r 98…111) faces the doors, so the test cells sit there
      if(n===HERO_MODULE&&tray===1&&r>=98&&r<108)tempColor(s.cells[r-98],c);else if(n===HERO_MODULE&&tray===1&&r>=84)tempColor(25+(s.cells[6]-25)*.08,c);else c.copy(BLUE);});}}
    else if(colorKey!=='base'){colorKey='base';colorCells((i,c)=>c.copy(BLUE));}
    // flows
    coolFlow.visible=!!opt.coolant;if(opt.coolant){M.coolFlow.map.offset.x=-t*.6*(.3+opt.coolant);M.coolFlow.color.setHSL(lerp(.56,.04,clamp(opt.coolHeat||0)),.9,.6);}
    powerStrips.visible=!!opt.power;if(opt.power){M.powerFlow.map.offset.x=t*.9*Math.sign(opt.power);M.powerFlow.color.set(opt.power<0?0x7dff9a:0xffc14a);}
    xf.visible=gridCable.visible=!!opt.transformer;inv.visible=!opt.hideInverters;
    select(selected);
  }
  function anchor(key){
    const g=systems[key],b=new T.Box3();
    if(key==='modules')return V(MODULES[21].x,MODULES[21].y+.4,0).add(g.position).add(V(0,0,(modulePos[21].z||0)));
    if(key==='cells'){const p=modulePos[HERO_MODULE];return V(p.x,p.y+.45,p.z+.3);}
    if(key==='inverter'){const p=modulePos[8];return V(p.x,p.y-.2,p.z+L.modD/2+.4);}
    if(key==='safety')return V(-2.5,L.bodyTop+.1,0).add(g.position);
    if(key==='roof')return V(-1.2,L.H+.05,0).add(g.position);
    if(key==='enclosure')return V(-W/2+.2,1.2,-D/2);
    g.updateMatrixWorld(true);b.setFromObject(g);return b.getCenter(V()).setY(b.max.y+.05);
  }
  function setNeighbourVisible(){}
  return {root,systems,pickable,update,select,anchor,stats,M,doors,fans,vents,sparkers,cells,modulePos,layout};
}
