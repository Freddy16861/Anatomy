import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PKG,Y,BOARD,SYSTEMS,EXPLODE,HBM_SPREAD,PUBLIC,dies,ioDies,hbmStacks,hbmLayers,clamp,lerp} from './data.js';
const V=(...p)=>new T.Vector3(...p);

export function canvasTex(w,h,draw,repeat=false){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t;}
export function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}

// One clipping plane shared by every board material: the section removes everything in front of z = CLIP.constant.
export const CLIP=new T.Plane(new T.Vector3(0,0,-1),100);
const CUT_ON={value:0};
export function setCut(z){CLIP.constant=z;CUT_ON.value=z<50?1:0;}
// Faces seen through the cut are painted as a hatched section cap in the material's own colour.
function capShader(mat){
  mat.onBeforeCompile=s=>{s.uniforms.uCut=CUT_ON;s.fragmentShader='uniform float uCut;\n'+s.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>
    if(!gl_FrontFacing&&uCut>.5){float h=step(.8,fract((gl_FragCoord.x+gl_FragCoord.y)*.12));gl_FragColor.rgb=mix(diffuseColor.rgb*.62,diffuseColor.rgb*1.08+.04,h);}`);};
  mat.customProgramCacheKey=()=>'rubin-cap';return mat;
}
const BASE={
  pcb:{color:0x1b211f,metalness:.15,roughness:.62},
  sub:{color:0x30402f,metalness:.2,roughness:.55},
  si:{color:0x8d93a3,metalness:.75,roughness:.2},
  hbm:{color:0x7b7a8c,metalness:.7,roughness:.26},
  io:{color:0x95a5ab,metalness:.75,roughness:.22},
  ip:{color:0x506070,metalness:.55,roughness:.35},
  lsi:{color:0xc8873e,metalness:.6,roughness:.3},
  tim:{color:0xc4c6d4,metalness:.8,roughness:.4},
  lid:{color:0xcfd2d4,metalness:.82,roughness:.32},
  copper:{color:0xc47b4a,metalness:1,roughness:.28},
  nickel:{color:0xb9bdc0,metalness:.9,roughness:.24},
  steel:{color:0x9aa3a8,metalness:.9,roughness:.3},
  black:{color:0x141617,metalness:.2,roughness:.55},
  gold:{color:0xd8ac4c,metalness:1,roughness:.25},
  solder:{color:0xc9cdd3,metalness:.95,roughness:.2},
  cap:{color:0xb79f78,metalness:.25,roughness:.5},
  ind:{color:0x35383a,metalness:.4,roughness:.5},
  green:{color:0x1d3a29,metalness:.15,roughness:.6},
  blue:{color:0x2a6fd6,metalness:.3,roughness:.4},
  red:{color:0xd2452c,metalness:.3,roughness:.4}
};
const sysMats=new Map();
// Each system owns its own material set so selection can tint it alone.
export function mats(sys){
  if(!sysMats.has(sys)){const o={};for(const [k,v] of Object.entries(BASE))o[k]=capShader(new T.MeshStandardMaterial({...v,side:T.DoubleSide,clippingPlanes:[CLIP]}));sysMats.set(sys,o);}
  return sysMats.get(sys);
}

// ---------- primitive helpers ----------
const add=(p,geo,mat,pos=[0,0,0])=>{const m=new T.Mesh(geo,mat);m.position.set(...pos);p.add(m);return m;};
const blk=(p,x0,x1,y0,y1,z0,z1,mat)=>add(p,new T.BoxGeometry(x1-x0,y1-y0,z1-z0),mat,[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2]);
// centred box: centre x,z, size w,d, from y0 to y1
const cbox=(p,x,z,w,d,y0,y1,mat)=>blk(p,x-w/2,x+w/2,y0,y1,z-d/2,z+d/2,mat);
const cyl=(p,r,y0,y1,mat,x=0,z=0,seg=24)=>add(p,new T.CylinderGeometry(r,r,y1-y0,seg),mat,[x,(y0+y1)/2,z]);
const tube=(p,pts,r,mat,seg=64)=>add(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a)),false,'catmullrom',.05),seg,r,12,false),mat);
// Instanced boxes or cylinders from a list of [x,y,z,sx,sy,sz].
function inst(p,geo,mat,list,system){const m=new T.InstancedMesh(geo,mat,list.length),o=new T.Object3D();list.forEach((a,i)=>{o.position.set(a[0],a[1],a[2]);o.scale.set(a[3]??1,a[4]??1,a[5]??1);o.rotation.set(0,a[6]??0,0);o.updateMatrix();m.setMatrixAt(i,o.matrix);});m.userData.keep=true;m.userData.system=system;m.castShadow=m.receiveShadow=true;p.add(m);return m;}
const UNIT_BOX=new T.BoxGeometry(1,1,1),UNIT_CYL=new T.CylinderGeometry(.5,.5,1,10),UNIT_BALL=new T.SphereGeometry(.5,6,4);

// Merge static meshes per material inside a group (keeps detail, cuts draw calls).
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
function bake(group,pickable,system){
  let parts=0;group.traverse(o=>{if(o.isMesh)parts+=o.isInstancedMesh?o.count:1;});
  for(const {mat,geo} of flatten(group)){const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;m.userData.system=system;group.add(m);pickable.push(m);}
  return parts;
}

// ---------- drawn textures (no copied artwork) ----------
const lidTex=()=>canvasTex(512,600,(x,w,h)=>{x.fillStyle='#cfd2d4';x.fillRect(0,0,w,h);const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'rgba(255,255,255,.18)');g.addColorStop(1,'rgba(0,0,0,.08)');x.fillStyle=g;x.fillRect(0,0,w,h);
  x.fillStyle='#2b2f31';x.font='700 64px "Segoe UI",Arial';x.textAlign='center';x.fillText('RUBIN',w/2,h*.47);x.font='500 26px "Consolas",monospace';x.fillText('VR200  ·  288 GB HBM4',w/2,h*.47+48);x.font='400 18px monospace';x.fillStyle='#5b6164';x.fillText('2614-A1   TAIWAN',w/2,h*.47+86);
  x.strokeStyle='rgba(40,40,40,.25)';x.lineWidth=3;x.strokeRect(16,16,w-32,h-32);x.fillStyle='#2b2f31';x.beginPath();x.arc(40,40,8,0,7);x.fill();});
const cpuTex=()=>canvasTex(256,256,(x,w,h)=>{x.fillStyle='#8d93a3';x.fillRect(0,0,w,h);x.fillStyle='rgba(255,255,255,.12)';x.fillRect(0,0,w,h/2);x.strokeStyle='rgba(30,30,40,.5)';x.lineWidth=2;x.beginPath();x.moveTo(w/2,8);x.lineTo(w/2,h-8);x.stroke();x.fillStyle='#2b2f31';x.font='700 30px "Segoe UI",Arial';x.textAlign='center';x.fillText('VERA',w*.27,h*.55);});
const pcbTex=()=>canvasTex(2048,1480,(x,w,h)=>{x.fillStyle='#1b211f';x.fillRect(0,0,w,h);const r=rng(17);x.strokeStyle='rgba(120,150,130,.13)';x.lineWidth=2;
  for(let i=0;i<260;i++){let px=r()*w,py=r()*h;x.beginPath();x.moveTo(px,py);for(let k=0;k<4;k++){if(r()<.5)px+=(r()-.5)*260;else py+=(r()-.5)*260;x.lineTo(px,py);}x.stroke();}
  x.fillStyle='rgba(225,230,220,.55)';x.font='22px monospace';for(let i=0;i<60;i++)x.fillText(['C','R','L','U','Q'][i%5]+Math.floor(r()*900+100),r()*w,r()*h);
  x.font='600 30px monospace';x.fillText('VERA RUBIN SUPERCHIP · REFERENCE RECONSTRUCTION',60,h-40);});
export function dieTex(){return canvasTex(512,416,(x,w,h)=>{x.fillStyle='#0d130a';x.fillRect(0,0,w,h);
  // 112 SMs per die in 8 × 14 tiles around a central L2 strip (floorplan schematic)
  const cw=(w-40)/14,ch=(h-90)/8;for(let j=0;j<8;j++)for(let i=0;i<14;i++){const y=12+j*ch+(j>=4?50:0);x.fillStyle='rgba(118,185,0,.85)';x.fillRect(20+i*cw+2,y+2,cw-4,ch-4);x.fillStyle='rgba(10,20,5,.55)';x.fillRect(20+i*cw+cw*.25,y+ch*.3,cw*.5,ch*.4);}
  x.fillStyle='rgba(120,200,255,.85)';x.fillRect(20,12+4*ch+6,w-40,38);x.fillStyle='#0d130a';x.font='600 22px monospace';x.textAlign='center';x.fillText('L2 CACHE',w/2,12+4*ch+32);});}

// ---------- the superchip board ----------
export function createBoard(){
  const root=new T.Group(),systems={},pickable=[],homes={};
  for(const k of Object.keys(SYSTEMS)){const g=new T.Group();g.userData.system=k;root.add(g);systems[k]=g;}
  const S=systems;let parts=0,bumps=0;const keepMeshes=[];
  const hbmInst=[],dieOverlays=[],plateFins=[],floor=dieTex();

  for(const [gi,[gx,gz]] of BOARD.gpus.entries()){
    // 07 substrate: board-side BGA, substrate, decoupling capacitors around the interposer
    {const m=mats('substrate'),g=new T.Group();g.position.set(gx,0,gz);S.substrate.add(g);
      cbox(g,0,0,PKG.sub.w,PKG.sub.d,...Y.sub,m.sub);
      const balls=[];for(let i=0;i<34;i++)for(let j=0;j<40;j++){const x=-PKG.sub.w/2+.2+i*(PKG.sub.w-.4)/33,z=-PKG.sub.d/2+.2+j*(PKG.sub.d-.4)/39;balls.push([x,(Y.bga[0]+Y.bga[1])/2,z,.16,PKG.bga,.16]);}
      inst(g,UNIT_BALL,m.solder,balls,'substrate');bumps+=balls.length;
      const caps=[];for(let i=0;i<36;i++){const t=i/35;for(const s of [-1,1]){caps.push([lerp(-3.2,3.2,t),Y.sub[1]+.03,s*(PKG.ip.d/2+.22),.12,.06,.07]);}}
      for(let i=0;i<40;i++){const t=i/39;for(const s of [-1,1])caps.push([s*(PKG.ip.w/2+.22),Y.sub[1]+.03,lerp(-3.9,3.9,t),.07,.06,.12]);}
      inst(g,UNIT_BOX,m.cap,caps,'substrate');
      // fiducial and pin-1 mark
      cyl(g,.12,Y.sub[1],Y.sub[1]+.004,m.gold,-PKG.sub.w/2+.35,-PKG.sub.d/2+.35,16);}
    // 06 interposer with C4 bumps under and LSI bridges inside, micro-bumps on top
    {const m=mats('interposer'),g=new T.Group();g.position.set(gx,0,gz);S.interposer.add(g);
      cbox(g,0,0,PKG.ip.w,PKG.ip.d,...Y.ip,m.ip);
      const c4=[];for(let i=0;i<40;i++)for(let j=0;j<48;j++)c4.push([-PKG.ip.w/2+.1+i*(PKG.ip.w-.2)/39,(Y.c4[0]+Y.c4[1])/2,-PKG.ip.d/2+.1+j*(PKG.ip.d-.2)/47,.09,PKG.c4,.09]);
      inst(g,UNIT_BALL,m.solder,c4,'interposer');bumps+=c4.length;
      // bridges: die ↔ each neighbouring HBM, die ↔ die, die ↔ I/O die
      const by0=Y.ip[0]+.002,by1=Y.ip[1]-.002;
      for(const h of hbmStacks())cbox(g,Math.sign(h.x)*(PKG.die.w/2+.075),h.z,.5,.6,by0,by1,m.lsi);
      cbox(g,0,0,1.6,.5,by0,by1,m.lsi);for(const s of [-1,1])cbox(g,0,s*(PKG.io.z-PKG.io.d/2-.05),1.6,.5,by0,by1,m.lsi);
      const ub=[],push=(cx,cz,w,d,step)=>{const nx=Math.round(w/step),nz=Math.round(d/step);for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)ub.push([cx-w/2+(i+.5)*w/nx,(Y.ub[0]+Y.ub[1])/2,cz-d/2+(j+.5)*d/nz,.04,PKG.ub,.04]);};
      for(const d of dies())push(d.x,d.z,d.w,d.d,.1);for(const d of ioDies())push(d.x,d.z,d.w,d.d,.1);for(const h of hbmStacks())push(h.x,h.z,h.w,h.d,.1);
      inst(g,UNIT_BALL,m.solder,ub,'interposer');bumps+=ub.length;}
    // 03 compute dies (with a floorplan overlay used by the data-flow view) · 04 I/O dies
    {const m=mats('compute'),g=new T.Group();g.position.set(gx,0,gz);S.compute.add(g);
      for(const d of dies()){cbox(g,d.x,d.z,d.w,d.d,...Y.die,m.si);
        const ov=new T.Mesh(new T.PlaneGeometry(d.w*.96,d.d*.94),new T.MeshBasicMaterial({map:floor,transparent:true,opacity:0,depthWrite:false,clippingPlanes:[CLIP]}));ov.rotation.x=-Math.PI/2;ov.position.set(d.x,Y.die[1]+.002,d.z);ov.userData.keep=true;ov.userData.system='compute';ov.renderOrder=2;g.add(ov);dieOverlays.push(ov);}}
    {const m=mats('io'),g=new T.Group();g.position.set(gx,0,gz);S.io.add(g);for(const d of ioDies())cbox(g,d.x,d.z,d.w,d.d,...Y.die,m.io);}
    // 05 HBM4 stacks: base die + 12 DRAM + top die per stack, instanced so the layers can spread apart
    {const m=mats('hbm'),g=new T.Group();g.position.set(gx,0,gz);S.hbm.add(g);
      for(const h of hbmStacks()){const L=hbmLayers().filter(l=>l.kind!=='bond');hbmInst.push({g,h,L});}}
    // 02 lid and TIM
    {const m=mats('lid'),g=new T.Group();g.position.set(gx,0,gz);S.lid.add(g);
      cbox(g,0,0,PKG.ip.w-.1,PKG.ip.d-.2,...Y.tim,m.tim);
      const L=PKG.lid,w=L.wall;cbox(g,0,0,L.w,L.d,...Y.lid,m.lid);
      for(const s of [-1,1]){cbox(g,s*(L.w/2-w/2),0,w,L.d,Y.sub[1],Y.lid[0],m.lid);cbox(g,0,s*(L.d/2-w/2),L.w-2*w,w,Y.sub[1],Y.lid[0],m.lid);}
      const top=new T.Mesh(new T.PlaneGeometry(L.w-.3,L.d-.3),new T.MeshStandardMaterial({map:lidTex(),metalness:.6,roughness:.35,clippingPlanes:[CLIP]}));top.rotation.x=-Math.PI/2;top.position.set(0,Y.lid[1]+.003,0);top.userData.keep=true;top.userData.system='lid';top.castShadow=top.receiveShadow=true;g.add(top);keepMeshes.push(top);}
    // 01 cold plate: copper base with micro-channel fins, nickel cover, inlet/outlet fittings
    {const m=mats('coldplate'),g=new T.Group();g.position.set(gx,0,gz);S.coldplate.add(g);
      const P=PKG.plate,y0=Y.plate[0];cbox(g,0,0,P.w,P.d,y0,y0+.18,m.copper);
      const fins=[];for(let i=0;i<46;i++)fins.push([-P.w/2+.6+i*(P.w-1.2)/45,y0+.18+.25,0,.035,.5,P.d-1.4]);plateFins.push(inst(g,UNIT_BOX,m.copper,fins,'coldplate'));
      for(const s of [-1,1]){cbox(g,s*(P.w/2-.3),0,.6,P.d,y0+.18,y0+.68,m.copper);cbox(g,0,s*(P.d/2-.35),P.w-1.2,.7,y0+.18,y0+.68,m.copper);}
      cbox(g,0,0,P.w,P.d,y0+.68,Y.plate[1],m.nickel);
      for(const [sx,i] of [[-1,0],[1,1]]){cyl(g,.42,Y.plate[1],Y.plate[1]+.35,m.steel,sx*2.6,P.d/2-1.2,24);cyl(g,.3,Y.plate[1]+.35,Y.plate[1]+.75,m.steel,sx*2.6,P.d/2-1.2,24);}
      for(let i=0;i<6;i++){const a=i/6*Math.PI*2;cyl(g,.16,Y.plate[1],Y.plate[1]+.08,m.steel,Math.cos(a)*3.6*(i%3===0?1.05:1),Math.sin(a)*4.2,16);}}
  }

  // 08 Vera CPU: package, two compute halves and an I/O chiplet; SOCAMM2 modules around it
  {const m=mats('cpu'),g=S.cpu,[cx,cz]=BOARD.cpu,s=BOARD.cpuSize;
    cbox(g,cx,cz,s,s,0,.05,m.solder);cbox(g,cx,cz,s,s,.05,.25,m.sub);
    cbox(g,cx-.55,cz,3.2,3.0,.26,.34,m.si);cbox(g,cx+1.75,cz,1.0,3.0,.26,.34,m.io);
    const top=new T.Mesh(new T.PlaneGeometry(3.2,3.0),new T.MeshStandardMaterial({map:cpuTex(),metalness:.6,roughness:.25,clippingPlanes:[CLIP]}));top.rotation.x=-Math.PI/2;top.position.set(cx-.55,.342,cz);top.userData.keep=true;top.userData.system='cpu';g.add(top);keepMeshes.push(top);
    const caps=[];for(let i=0;i<24;i++){const t=i/23;caps.push([cx+lerp(-2.5,2.5,t),.28,cz-2.45,.12,.06,.07],[cx+lerp(-2.5,2.5,t),.28,cz+2.45,.12,.06,.07]);}inst(g,UNIT_BOX,m.cap,caps,'cpu');
    const [lw,ld]=BOARD.socammSize;
    for(const [x,z] of BOARD.socamm){cbox(g,x,z,lw,ld,.05,.13,m.green);for(let k=0;k<4;k++)cbox(g,x-lw/2+1.4+k*2.05,z,1.3,1.0,.13,.24,m.black);cbox(g,x+(x<0?lw/2-.3:-lw/2+.3),z,.4,1.2,.13,.18,m.cap);
      for(const sx of [-1,1])cyl(g,.09,.13,.3,m.steel,x+sx*(lw/2-.12),z,10);cbox(g,x,z,lw-.4,.1,.0,.05,m.gold);}}

  // 09 board: PCB, NVLink backplane connectors, edge connectors, VRM inductors and capacitors, standoffs
  {const m=mats('board'),g=S.board,W=BOARD.w,D=BOARD.d;
    blk(g,-W/2,W/2,-BOARD.t,0,-D/2,D/2,m.pcb);
    const skin=new T.Mesh(new T.PlaneGeometry(W,D),new T.MeshStandardMaterial({map:pcbTex(),metalness:.15,roughness:.6,clippingPlanes:[CLIP]}));skin.rotation.x=-Math.PI/2;skin.position.y=.002;skin.userData.keep=true;skin.userData.system='board';skin.receiveShadow=true;g.add(skin);keepMeshes.push(skin);
    for(const [x,z] of BOARD.nvlink){cbox(g,x,z,9,1.6,0,1.1,m.black);for(let r=0;r<3;r++)cbox(g,x,z-.5+r*.5,8.4,.08,1.1,1.14,m.gold);cbox(g,x,z+.95,9.2,.3,0,.4,m.steel);}
    for(const [x,z] of BOARD.edge){cbox(g,x,z,6,1.3,0,.9,m.black);for(let r=0;r<2;r++)cbox(g,x,z-.25+r*.5,5.4,.08,.9,.94,m.gold);}
    const ind=[],caps=[],chips=[];
    for(const [gx,gz] of BOARD.gpus)for(const sx of [-1,1]){const x=gx+sx*(PKG.sub.w/2+.75);
      for(let k=0;k<11;k++){const z=gz-4.6+k*.92;ind.push([x,.25,z,.8,.5,.8]);caps.push([x+sx*.75,.15,z,.35,.3,.6]);}}
    for(let k=0;k<10;k++)ind.push([-3.5+k*.78,.25,.4,.7,.5,.7]);
    inst(g,UNIT_BOX,m.ind,ind,'board');inst(g,UNIT_BOX,m.cap,caps,'board');
    const r=rng(9);for(let i=0;i<70;i++){const x=(r()-.5)*(W-2),z=(r()-.5)*(D-2);const clear=BOARD.gpus.every(([gx,gz])=>Math.abs(x-gx)>5.6||Math.abs(z-gz)>5.6)&&(Math.abs(x)>4.2||Math.abs(z-BOARD.cpu[1])>3.4)&&(Math.abs(Math.abs(x)-8.6)>5||z<1.8||z>9.4)&&Math.abs(z)<11&&z>-10.6;if(clear)chips.push([x,.06,z,.3+r()*.7,.12,.3+r()*.6]);}
    inst(g,UNIT_BOX,m.black,chips,'board');
    for(const [x,z] of [[-17,-12],[17,-12],[-17,12],[17,12],[0,-12],[0,1.4]]){cyl(g,.35,0,.6,m.steel,x,z,16);cyl(g,.18,.6,.68,m.gold,x,z,12);}}

  // cold-plate plumbing: supply and return manifolds between the GPUs and the CPU zone, three parallel branches (schematic)
  const PIPE=plumbing();
  {const m=mats('coldplate'),g=S.coldplate,[cx,cz]=BOARD.cpu,y0=.36,y1=y0+.9;
    cbox(g,cx-.4,cz,4.8,4.8,y0,y0+.2,m.copper);cbox(g,cx-.4,cz,4.8,4.8,y0+.2,y1,m.nickel);for(const sx of [-1,1])cyl(g,.3,y1,y1+.5,m.steel,cx-.4+sx*1.2,cz-1.8,20);
    for(const [k,pts] of Object.entries(PIPE.pipes))tube(g,pts,k.startsWith('s')?.32:.32,k.startsWith('s')?m.blue:m.red,96);
    for(const [i,[x,z]] of PIPE.qd.entries()){const y=i?PIPE.yR:PIPE.yS;cyl(g,.55,y-.9,y+.9,m.steel,x,z,24);cyl(g,.62,y-.2,y+.2,i?m.red:m.blue,x,z,24);}}

  // HBM instanced layers (one mesh per material across both GPUs)
  const hm=mats('hbm');const all=hbmInst.flatMap(({g,h,L})=>L.map(l=>({g,h,l})));
  const hbmMesh=new T.InstancedMesh(UNIT_BOX,hm.hbm,all.length),baseMesh=new T.InstancedMesh(UNIT_BOX,hm.si,hbmInst.length);
  for(const mm of [hbmMesh,baseMesh]){mm.userData.keep=true;mm.userData.system='hbm';mm.castShadow=mm.receiveShadow=true;S.hbm.add(mm);}
  const dummy=new T.Object3D();
  function layoutHBM(spread){let a=0,b=0;
    for(const {g,h,L} of hbmInst){let k=0;for(const l of L){const y0=Y.die[0]+l.y0*1e-4+k*spread*HBM_SPREAD,t=l.um*1e-4;dummy.position.set(g.position.x+h.x,y0+t/2,g.position.z+h.z);dummy.scale.set(h.w-(l.kind==='base'?0:.04),t,h.d-(l.kind==='base'?0:.04));dummy.updateMatrix();
      if(l.kind==='base')baseMesh.setMatrixAt(b++,dummy.matrix);else hbmMesh.setMatrixAt(a++,dummy.matrix);k++;}}
    hbmMesh.count=a;baseMesh.count=b;hbmMesh.instanceMatrix.needsUpdate=baseMesh.instanceMatrix.needsUpdate=true;hbmMesh.computeBoundingSphere();baseMesh.computeBoundingSphere();hbmMesh.computeBoundingBox?.();}
  layoutHBM(0);
  // HBM groups are only holders; the instanced meshes live in world space of the board
  for(const {g} of hbmInst)g.visible=true;

  // bake every system; instanced and textured meshes stay separate
  for(const [k,g] of Object.entries(systems))parts+=bake(g,pickable,k);
  root.traverse(o=>{if(o.isMesh&&!o.userData.system){let p=o;while(p&&!p.userData.system)p=p.parent;o.userData.system=p?.userData.system;}if(o.isMesh&&!pickable.includes(o)&&o.userData.system&&!o.material.transparent)pickable.push(o);});
  parts+=all.length+hbmInst.length;
  for(const [k,g] of Object.entries(systems))homes[k]=g.position.clone();

  function update(pose){
    for(const [k,g] of Object.entries(systems))g.position.copy(homes[k]).add(V(...EXPLODE[k]).multiplyScalar(pose.explode[k]||0));
    // the exterior lift: cold plate rises and fades away
    const lift=pose.plate||0,lid=pose.lid||0;
    if(lift>0)systems.coldplate.position.y+=lift*14;if(lid>0)systems.lid.position.y+=lid*9;
    systems.coldplate.visible=lift<.98;systems.lid.visible=lid<.98;
    layoutHBM(pose.hbmSpread||0);
    // cooling view: the plates and pipes turn to glass so the coolant inside can be seen
    const g=!!pose.ghost;if(g!==ghost){ghost=g;for(const mm of Object.values(mats('coldplate'))){mm.transparent=g;mm.opacity=g?.28:1;mm.depthWrite=!g;mm.needsUpdate=true;}}
  }
  let ghost=false;
  const glow=new T.Color(0x2b4a0a);
  function select(key){for(const k of Object.keys(systems)){for(const mm of Object.values(mats(k))){mm.emissive.copy(k===key?glow:new T.Color(0));mm.emissiveIntensity=k===key?.6:0;}}}
  function anchor(k,gpu=1){const b=new T.Box3();systems[k].updateMatrixWorld(true);systems[k].traverse(x=>{if(x.isMesh&&x.visible)b.expandByObject(x,true);});
    if(['coldplate','lid','compute','io','hbm','interposer','substrate'].includes(k)){const [gx,gz]=BOARD.gpus[gpu],c=b.getCenter(new T.Vector3());return V(gx,b.max.y,gz+(k==='hbm'?PKG.hbm.dz+PKG.die.z:k==='io'?PKG.io.z:0));}
    const c=b.getCenter(new T.Vector3());c.y=b.max.y;return c;}
  return {root,systems,pickable,update,select,anchor,dieOverlays,plumbing:PIPE,
    stats:{parts:parts-bumps,bumps,hbmLayers:all.length,hbmStacks:hbmInst.length,dies:BOARD.gpus.length*PUBLIC.computeDies,ioDies:BOARD.gpus.length*2,socamm:BOARD.socamm.length}};
}

// Plumbing polylines (board coordinates), shared with the coolant particles.
export function plumbing(){
  const P=PKG.plate,top=Y.plate[1]+.75,yS=top,yR=top+.9,zS=1.3,zR=2.3,qd=[[-17.2,zS],[-17.2,zR]];
  const [ax,az]=BOARD.gpus[0],[bx,bz]=BOARD.gpus[1],[cx,cz]=BOARD.cpu;
  const fit=(gx,gz,s)=>[gx+s*2.6,gz+P.d/2-1.2];
  const pipes={
    s0:[[-17.2,yS,zS],[-12,yS,zS],[0,yS,zS],[bx+2.6,yS,zS]],
    r0:[[-17.2,yR,zR],[-12,yR,zR],[0,yR,zR],[bx+2.6,yR,zR]]
  };
  // branch risers: from manifolds down into each plate's fittings
  const branches=[[ax,az],[bx,bz]].map(([gx,gz])=>({in:fit(gx,gz,-1),out:fit(gx,gz,1),gx,gz}));
  branches.forEach((b,i)=>{pipes['s'+(i+1)]=[[b.in[0],yS,zS],[b.in[0],yS,b.in[1]+.1],[b.in[0],top,b.in[1]]];pipes['r'+(i+1)]=[[b.out[0],top,b.out[1]],[b.out[0],yR,b.out[1]+.1],[b.out[0],yR,zR]];});
  const ci=[cx-1.6,cz-1.8],co=[cx+.8,cz-1.8];pipes.s3=[[ci[0],yS,zS],[ci[0],yS,zS+.6],[ci[0],1.76,ci[1]]];pipes.r3=[[co[0],1.76,co[1]],[co[0],yR,zR+.5],[co[0],yR,zR]];
  return {pipes,qd,branches,yS,yR,zS,zR,top};
}
