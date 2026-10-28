import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {TAU,BOX,CUT_Z,P0,IF,OPTICS,MIRRORS,COLLECTOR,collectorPoint,DROPLET_DIR,LASER,STAGE,RETICLE_Y,WAFER_Y,SYSTEMS,EXPLODE,PUBLIC,clamp,lerp,smooth} from './data.js';
const V=(...p)=>new T.Vector3(...p),V2=(x,y)=>new T.Vector2(x,y);

export function canvasTex(w,h,draw,repeat=false){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t;}
export function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}

// One clipping plane shared by every machine material: the section view removes everything in front of z = CUT_Z.
export const CLIP=new T.Plane(new T.Vector3(0,0,-1),100);
const CUT_ON={value:0};
export function setSection(on){CLIP.constant=on?CUT_Z:100;CUT_ON.value=on?1:0;}
// Back faces seen through the cut are painted as a hatched section cap.
function capShader(mat){
  mat.onBeforeCompile=s=>{s.uniforms.uCut=CUT_ON;s.fragmentShader='uniform float uCut;\n'+s.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>
    if(!gl_FrontFacing&&uCut>.5){float h=step(.78,fract((gl_FragCoord.x+gl_FragCoord.y)*.11));gl_FragColor.rgb=mix(vec3(.13,.15,.2),vec3(.36,.4,.55),h);}`);};
  mat.customProgramCacheKey=()=>'asml-cap';return mat;
}
const BASE={
  white:{color:0xf1f2f0,metalness:.05,roughness:.42},
  grey:{color:0xb9bec2,metalness:.35,roughness:.5},
  vac:{color:0x8f979d,metalness:.6,roughness:.42},
  dark:{color:0x2b3036,metalness:.4,roughness:.55},
  granite:{color:0x3a3d40,metalness:.05,roughness:.85},
  steel:{color:0x9ea6ad,metalness:.9,roughness:.3},
  alu:{color:0xd2d6d9,metalness:.85,roughness:.28},
  mirror:{color:0xd6d0ec,metalness:1,roughness:.06},
  zerodur:{color:0xc8873e,metalness:.05,roughness:.28},
  blue:{color:0x1d2c8c,metalness:.2,roughness:.45},
  yellow:{color:0xf2c318,metalness:.1,roughness:.5},
  cable:{color:0x18191b,metalness:.1,roughness:.7},
  copper:{color:0xb4683c,metalness:.9,roughness:.32},
  orange:{color:0xe8662a,metalness:.1,roughness:.5}
};
const sysMats=new Map();
// Each system owns its own material set so selection can tint it alone.
export function mats(sys){
  if(!sysMats.has(sys)){const o={};for(const [k,v] of Object.entries(BASE))o[k]=capShader(new T.MeshStandardMaterial({...v,side:T.DoubleSide,clippingPlanes:[CLIP]}));sysMats.set(sys,o);}
  return sysMats.get(sys);
}

// ---------- primitive helpers ----------
const add=(p,geo,mat,pos=[0,0,0])=>{const m=new T.Mesh(geo,mat);m.position.set(...pos);p.add(m);return m;};
const lathe=(p,pts,mat,seg=64,pos=[0,0,0])=>add(p,new T.LatheGeometry(pts.map(([r,y])=>V2(r,y)),seg),mat,pos);
const cyl=(p,r,y0,y1,mat,x=0,z=0,seg=32,r2=r)=>add(p,new T.CylinderGeometry(r2,r,y1-y0,seg),mat,[x,(y0+y1)/2,z]);
const torus=(p,R,r,mat,pos,seg=48)=>add(p,new T.TorusGeometry(R,r,10,seg),mat,pos);
const tube=(p,pts,r,mat,seg=48)=>add(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),seg,r,10,false),mat);
// Axis-aligned box from min/max corners.
const blk=(p,x0,x1,y0,y1,z0,z1,mat)=>add(p,new T.BoxGeometry(x1-x0,y1-y0,z1-z0),mat,[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2]);
// Closed housing with walls of thickness t (the front wall falls to the section cut).
function housing(p,x0,x1,y0,y1,z0,z1,t,mat){blk(p,x0,x1,y0,y0+t,z0,z1,mat);blk(p,x0,x1,y1-t,y1,z0,z1,mat);blk(p,x0,x0+t,y0,y1,z0,z1,mat);blk(p,x1-t,x1,y0,y1,z0,z1,mat);blk(p,x0,x1,y0,y1,z0,z0+t,mat);blk(p,x0,x1,y0,y1,z1-t,z1,mat);}
// Cylinder between two points.
function rod(p,a,b,r,mat,seg=10){const A=V(...a),B=V(...b),d=B.clone().sub(A),m=add(p,new T.CylinderGeometry(r,r,d.length(),seg),mat);m.position.copy(A).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return m;}
const orient=(m,n)=>{m.quaternion.setFromUnitVectors(V(0,1,0),V(n[0],n[1],n[2]??0).normalize());return m;};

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
export function bake(group,pickable=[],system=group.userData.system){
  let parts=0;group.traverse(o=>{if(o.isMesh)parts+=o.isInstancedMesh?o.count:1;});
  for(const {mat,geo} of flatten(group)){const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;m.userData.system=system;group.add(m);pickable.push(m);}
  return parts;
}
// Wordmark and panel textures (drawn, not copied artwork).
const logoTex=()=>canvasTex(512,128,(x,w,h)=>{x.fillStyle='#f1f2f0';x.fillRect(0,0,w,h);x.fillStyle='#10218b';x.font='800 92px "Segoe UI",Arial';x.textAlign='center';x.textBaseline='middle';x.fillText('ASML',w/2,h/2+4);});
const screenTex=(title)=>canvasTex(256,320,(x,w,h)=>{x.fillStyle='#0d1824';x.fillRect(0,0,w,h);x.fillStyle='#1d3c66';x.fillRect(0,0,w,34);x.fillStyle='#d6e4f5';x.font='600 18px Arial';x.fillText(title,12,23);const r=rng(5);for(let i=0;i<7;i++){x.fillStyle='#253a52';x.fillRect(14,52+i*36,w-28,22);x.fillStyle=i===2?'#e8a33a':'#3fa66b';x.fillRect(14,52+i*36,(w-28)*(.3+r()*.65),22);}});
const labelTex=t=>canvasTex(256,64,(x,w,h)=>{x.fillStyle='#f1f2f0';x.fillRect(0,0,w,h);x.fillStyle='#10218b';x.font='600 30px Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(t,w/2,h/2);});
const decal=(p,tex,w,h,pos,sys)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex,roughness:.5,clippingPlanes:[CLIP]}));m.position.set(...pos);m.userData.keep=true;m.userData.system=sys;p.add(m);return m;};
// Wafer surface: dies printed as the scan proceeds (redrawn by the page).
export function waferCanvas(){const c=document.createElement('canvas');c.width=c.height=512;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return {c,t};}

// ---------- the scanner ----------
export function createScanner(){
  const root=new T.Group(),systems={},pickable=[],homes={},moving={};
  for(const k of Object.keys(SYSTEMS)){const g=new T.Group();g.userData.system=k;root.add(g);systems[k]=g;}
  const S=systems;let parts=0,facets=0;

  // 01 source: vessel along the collector axis, ellipsoidal collector, droplet generator and catcher
  const src=new T.Group();
  {const m=mats('source'),g=S.source,ax=COLLECTOR.axis;
    const loc=new T.Group();loc.position.set(P0[0],P0[1],0);loc.quaternion.setFromUnitVectors(V(0,1,0),V(ax[0],ax[1],0));g.add(loc);
    // vessel: cylinder behind and around the collector, then a cone narrowing to the intermediate focus
    const yIF=2*COLLECTOR.c,prof=[[.05,-.46],[.47,-.46],[.47,-.4],[.44,-.38],[.44,.28],[.47,.3],[.47,.36],[.42,.38],[.13,yIF-.2],[.08,yIF-.08],[.1,yIF-.07],[.1,yIF-.03]];
    const outer=prof.map(([r,y])=>[r,y]),inner=[...prof].reverse().map(([r,y])=>[Math.max(.03,r-.025),y]);
    lathe(loc,[...outer,...inner,outer[0]],m.vac,64);
    for(const y of [-.2,.05])torus(loc,.445,.012,m.steel,[0,y,0]).rotation.x=Math.PI/2;
    // collector: the true ellipse between φ0 and φ1, coated face plus a substrate behind it
    const face=[];for(let i=0;i<=40;i++){const c=collectorPoint(lerp(COLLECTOR.phi0,COLLECTOR.phi1,i/40));face.push([c.radial,c.axial]);}
    const back=face.map(([r,y])=>[r+.004,y-.03]);
    lathe(loc,face,m.mirror,96);lathe(loc,[...face.map(([r,y])=>[r,y-.002]),...back.reverse(),[face[0][0],face[0][1]-.002]],m.zerodur,96);
    const rim=collectorPoint(COLLECTOR.phi1);torus(loc,rim.radial+.012,.014,m.steel,[0,rim.axial,0],64).rotation.x=Math.PI/2;
    for(let i=0;i<6;i++){const a=i*TAU/6;rod(loc,[Math.cos(a)*(rim.radial+.01),rim.axial,Math.sin(a)*(rim.radial+.01)],[Math.cos(a)*.43,rim.axial-.05,Math.sin(a)*.43],.012,m.steel,8);}
    // laser entry cone behind the collector's centre hole
    lathe(loc,[[.03,-.255],[.06,-.3],[.06,-.46],[.03,-.46]],m.steel,32);cyl(loc,.07,-.85,-.46,m.alu,0,0,24);
    // hydrogen inlets (schematic)
    for(const a of [.6,2.3,4.1])rod(loc,[Math.cos(a)*.44,.2,Math.sin(a)*.44],[Math.cos(a)*.6,.35,Math.sin(a)*.6],.014,m.alu,8);
    // droplet generator upstream, catcher downstream, both perpendicular to the axis
    const dd=V(-DROPLET_DIR[0],-DROPLET_DIR[1],0),up=V(P0[0],P0[1],0).addScaledVector(dd,.36),dn=V(P0[0],P0[1],0).addScaledVector(dd,-.36);
    orient(cyl(g,.035,-.15,.15,m.steel,0,0,20),dd).position.copy(up.clone().addScaledVector(dd,.12));
    orient(cyl(g,.06,-.08,.08,m.alu,0,0,24),dd).position.copy(up.clone().addScaledVector(dd,.32));
    orient(cyl(g,.012,-.04,.04,m.copper,0,0,12),dd).position.copy(up.clone().addScaledVector(dd,-.04));
    orient(cyl(g,.05,-.1,.1,m.steel,0,0,20),dd).position.copy(dn.clone().addScaledVector(dd,-.06));
    // source module cart and cabinets at the right end
    blk(g,2.35,4.0,.18,.32,-.7,.7,m.grey);for(const x of [2.5,3.85])for(const z of [-.55,.55])blk(g,x-.05,x+.05,.32,.48,z-.05,z+.05,m.steel);
    blk(g,4.0,4.22,.2,2.7,-1.4,1.0,m.grey);blk(g,2.0,2.3,.2,1.0,-1.4,-.5,m.grey);
    for(let i=0;i<5;i++)blk(g,4.02,4.04,.4+i*.42,.7+i*.42,.4,.9,m.dark);
    // hoses: cooling water and gas up the back
    for(let i=0;i<4;i++)tube(g,[[3.95,.3,-.9+i*.08],[3.9,1.4,-.95+i*.08],[3.4,2.2,-1.0+i*.08],[2.6,2.35,-1.05+i*.08]],.018,i%2?m.cable:m.blue,40);}

  // 02 CO₂ drive laser in the sub-fab: seed, amplifier cabinets, beam line and the rising transport duct
  {const m=mats('laser'),g=S.laser,y0=LASER.subfab,x=LASER.x;
    blk(g,-1.6,-.5,y0,y0+1.5,-.5,.5,m.white);blk(g,-1.6,-.5,y0+1.5,y0+1.62,-.5,.5,m.blue);
    for(let i=0;i<5;i++){const x0=-.2+i*1.55;blk(g,x0,x0+1.35,y0,y0+2.05,-.62,.62,m.white);blk(g,x0,x0+1.35,y0+2.05,y0+2.12,-.62,.62,m.blue);
      for(let k=0;k<3;k++)blk(g,x0+.12+k*.4,x0+.42+k*.4,y0+.3,y0+1.6,.62,.64,m.grey);blk(g,x0+.1,x0+.4,y0+1.72,y0+1.92,.62,.645,m.dark);}
    rod(g,[-1.0,y0+1.8,0],[7.6,y0+1.8,0],.07,m.alu,16);for(let i=0;i<6;i++){const x0=-.35+i*1.55;torus(g,.085,.02,m.steel,[x0,y0+1.8,0]).rotation.y=Math.PI/2;}
    // turning box and the vertical duct up through the floor into the source
    blk(g,7.45,7.85,y0+1.6,y0+2.0,-.2,.2,m.alu);rod(g,[7.65,y0+2,0],[7.65,-1.7,0],.08,m.alu,16);blk(g,7.45,7.85,-1.9,-1.5,-.2,.2,m.alu);
    rod(g,[7.65,-1.7,0],[x,-1.7,0],.08,m.alu,16);blk(g,x-.2,x+.2,-1.9,-1.5,-.2,.2,m.alu);rod(g,[x,-1.5,0],[x,LASER.entry[1]-.12,0],.08,m.alu,16);
    blk(g,x-.14,x+.14,LASER.entry[1]-.14,LASER.entry[1]+.14,-.14,.14,m.steel);
    for(let y=y0+2.6;y<-.7;y+=.9)torus(g,.1,.02,m.steel,[x,y,0]).rotation.x=Math.PI/2;}

  // 03 illuminator: housing, field and pupil facet mirrors, two condenser mirrors
  {const m=mats('illuminator'),g=S.illuminator;
    housing(g,.01,1.78,1.42,2.72,-.42,.42,.03,m.grey);
    // entrance snout from the intermediate focus
    const d=V(OPTICS[1].at[0]-IF[0],OPTICS[1].at[1]-IF[1],0).normalize();orient(cyl(g,.05,-.13,.13,m.vac,0,0,24,.11),d).position.set(IF[0]+d.x*.15,IF[1]+d.y*.15,0);
    torus(g,.055,.012,m.steel,[IF[0]+d.x*.03,IF[1]+d.y*.03,0]).quaternion.setFromUnitVectors(V(0,0,1),d);
    for(const M of MIRRORS.filter(o=>o.sys==='illuminator')){
      const n=V(M.normal[0],M.normal[1],0),c=V(M.at[0],M.at[1],0),base=orient(cyl(g,M.r,-.035,0,m.zerodur,0,0,40),n);base.position.copy(c).addScaledVector(n,-.02);
      if(M.kind==='facet'){
        // facets as instanced tiles on the face (count schematic)
        const field=M.key==='ff',geo=field?new T.BoxGeometry(.024,.006,.0105):new T.CylinderGeometry(.0068,.0068,.006,10),cells=[];
        if(field){for(let i=-5;i<5;i++)for(let j=-11;j<11;j++){const u=(i+.5)*.027,v=(j+.5)*.0118;if(Math.hypot(u,v)<M.r-.012)cells.push([u+(j%2)*.006,v]);}}
        else{for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){const u=i*.0148+(j%2)*.0074,v=j*.0128;if(Math.hypot(u,v)<M.r-.012)cells.push([u,v]);}}
        const inst=new T.InstancedMesh(geo,m.mirror,cells.length),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),n),side=V(0,0,1),along=new T.Vector3().crossVectors(n,side),r=rng(field?7:9),mx=new T.Matrix4();
        cells.forEach(([u,v],i)=>{const tilt=new T.Quaternion().setFromEuler(new T.Euler((r()-.5)*.08,0,(r()-.5)*.08));mx.compose(c.clone().addScaledVector(along,u).addScaledVector(side,v).addScaledVector(n,.003),q.clone().multiply(tilt),V(1,1,1));inst.setMatrixAt(i,mx);});
        inst.userData.keep=true;inst.castShadow=true;g.add(inst);facets+=cells.length;
      }else{const f=orient(cyl(g,M.r,-.004,.004,m.mirror,0,0,40),n);f.position.copy(c);}
      // mount: three struts to the back wall
      for(const s of [-1,0,1]){const a=c.clone().addScaledVector(n,-.04).add(V(0,0,s*M.r*.6));rod(g,a.toArray(),[a.x-n.x*.12,a.y-n.y*.12,-.39],.007,m.steel,6);}
    }}

  // 04 reticle stage: long-stroke carriage on rails, short-stroke chuck, the reticle, masking blades, library
  const reticleMove=new T.Group();reticleMove.userData.keep=true;
  {const m=mats('reticle'),g=S.reticle;g.add(reticleMove);
    for(const z of [-.32,.32]){blk(g,-1.25,1.25,2.93,3.0,z-.05,z+.05,m.dark);blk(g,-1.25,1.25,2.9,2.93,z-.07,z+.07,m.steel);}
    blk(g,-1.3,1.3,3.0,3.08,-.5,.5,m.grey);blk(g,-1.35,-1.25,2.78,3.08,-.5,.5,m.grey);blk(g,1.25,1.35,2.78,3.08,-.5,.5,m.grey);
    // masking blades just under the reticle plane (REMA)
    for(const s of [-1,1])blk(g,s>0?.09:-.29,s>0?.29:-.09,2.69,2.7,-.12,.12,m.steel);
    // in-vacuum reticle library with six slots
    blk(g,1.4,1.75,2.78,3.12,-.3,.3,m.grey);for(let i=0;i<6;i++)blk(g,1.42,1.73,2.81+i*.05,2.815+i*.05,-.25,.25,m.dark);
    // moving part
    const mm=reticleMove;blk(mm,-.32,.32,2.86,2.92,-.42,.42,m.alu);blk(mm,-.13,.13,2.765,2.86,-.13,.13,m.dark);
    for(const z of [-.32,.32])blk(mm,-.3,.3,2.92,2.94,z-.04,z+.04,m.blue);
    const tex=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#2a2448';x.fillRect(0,0,w,h);for(let i=0;i<4;i++)for(let j=0;j<4;j++){x.fillStyle='#4b3f86';x.fillRect(18+i*56,18+j*56,48,48);const r=rng(i*4+j+1);x.strokeStyle='#a99be4';x.lineWidth=1;for(let k=0;k<9;k++){x.beginPath();x.moveTo(20+i*56,22+j*56+k*5);x.lineTo(20+i*56+20+r()*24,22+j*56+k*5);x.stroke();}}});
    const reticle=add(mm,new T.BoxGeometry(.152,.00635,.152),new T.MeshStandardMaterial({color:0x5b5280,metalness:.6,roughness:.2,clippingPlanes:[CLIP]}),[0,RETICLE_Y+.0032,0]);reticle.userData.keep=true;
    const face=add(mm,new T.PlaneGeometry(.132,.132),new T.MeshStandardMaterial({map:tex,metalness:.7,roughness:.15,side:T.DoubleSide,clippingPlanes:[CLIP]}),[0,RETICLE_Y-.0002,0]);face.rotation.x=Math.PI/2;face.userData.keep=true;}

  // 05 projection optics: housing, six mirrors on Zerodur blanks, the gas-lock nose above the wafer
  {const m=mats('pob'),g=S.pob;
    housing(g,-1.45,.0,1.36,2.68,-.45,.45,.035,m.grey);
    for(const [x,y] of [[-1.45,1.5],[-1.45,2.55],[0,1.5],[0,2.55]])for(const z of [-.45,.45])blk(g,x-.03,x+.03,y-.06,y+.06,z-.03,z+.03,m.dark);
    for(const M of MIRRORS.filter(o=>o.sys==='pob')){const n=V(M.normal[0],M.normal[1],0),c=V(M.at[0],M.at[1],0),th=M.r*.45;
      orient(cyl(g,M.r,-th,0,m.zerodur,0,0,48),n).position.copy(c).addScaledVector(n,-.003);orient(cyl(g,M.r,-.003,.002,m.mirror,0,0,48),n).position.copy(c);
      for(const s of [-1,1])rod(g,c.clone().addScaledVector(n,-th).add(V(0,0,s*M.r*.5)).toArray(),[c.x-n.x*(th+.1),c.y-n.y*(th+.1),-.42],.008,m.steel,6);}
    // nose cone with the dynamic gas lock, just above the wafer
    const w=OPTICS.at(-1).at;lathe(g,[[.03,WAFER_Y+.025],[.09,WAFER_Y+.035],[.16,1.37],[.03,1.37]].map(([r,y])=>[r,y]),m.vac,40,[w[0],0,0]);
    torus(g,.035,.006,m.steel,[w[0],WAFER_Y+.026,0]).rotation.x=Math.PI/2;
    // sensors and cooling lines on the housing
    for(let i=0;i<5;i++)blk(g,-1.35+i*.28,-1.2+i*.28,2.68,2.76,-.3,-.1,m.dark);
    for(let i=0;i<3;i++)tube(g,[[-1.5,1.6+i*.3,-.3],[-1.6,1.7+i*.3,0],[-1.5,1.8+i*.3,.3]],.012,m.blue,24);}

  // 06 wafer stages: balance mass, planar motor, metrology frame with sensors, two chucks
  const chucks=[];
  {const m=mats('wafer'),g=S.wafer;
    blk(g,-3.0,.6,.2,.98,-.85,.85,m.grey);blk(g,-3.0,.6,.98,STAGE.top,-.85,.85,m.dark);
    for(let i=0;i<4;i++){blk(g,-2.9+i*.88,-2.15+i*.88,.3,.9,.85,.86,m.white);blk(g,-2.65+i*.88,-2.5+i*.88,.75,.82,.86,.865,m.yellow);}
    // metrology frame plates around the lens nose and the measure position; sensor heads hang from them
    for(const [x0,x1] of [[-1.0,-.2],[-2.6,-1.7]]){blk(g,x0,x1,1.36,1.39,-.45,-.17,m.steel);blk(g,x0,x1,1.36,1.39,.17,.45,m.steel);}
    const ms=STAGE.measure[0];blk(g,ms-.12,ms+.12,1.39,1.75,-.12,.12,m.vac);blk(g,ms-.06,ms+.06,1.33,1.39,-.05,.05,m.dark);blk(g,ms+.14,ms+.26,1.36,1.6,-.08,.08,m.vac);
    for(const x of [-2.75,-1.6,.15])blk(g,x-.05,x+.05,1.39,2.66,-.55,-.45,m.grey);
    for(let i=0;i<2;i++){const c=new T.Group();c.userData.keep=true;g.add(c);const cm=mats('wafer');
      blk(c,-.26,.26,STAGE.top+.004,STAGE.top+.1,-.26,.26,cm.alu);blk(c,-.22,.22,STAGE.top+.1,STAGE.top+.15,-.22,.22,cm.dark);
      for(const [x,z] of [[-.25,-.25],[.25,-.25],[-.25,.25],[.25,.25]])blk(c,x-.012,x+.012,STAGE.top+.02,STAGE.top+.13,z-.012,z+.012,cm.steel);
      cyl(c,.155,STAGE.top+.15,WAFER_Y-.004,cm.steel,0,0,48);
      const tex=waferCanvas(),wafer=add(c,new T.CylinderGeometry(STAGE.waferR,STAGE.waferR,.004,64),[new T.MeshStandardMaterial({color:0x7b8794,metalness:.9,roughness:.3,clippingPlanes:[CLIP]}),new T.MeshStandardMaterial({map:tex.t,metalness:.3,roughness:.35,clippingPlanes:[CLIP]}),new T.MeshStandardMaterial({color:0x7b8794,metalness:.9,roughness:.3,clippingPlanes:[CLIP]})],[0,WAFER_Y-.002,0]);
      wafer.userData.keep=true;chucks.push({g:c,tex,wafer});}}

  // 07 wafer handler: track interface shelf in the open bay, SCARA robot, pre-aligner and load lock
  const robot=new T.Group();robot.userData.keep=true;
  {const m=mats('handler'),g=S.handler;g.add(robot);
    blk(g,-4.2,-3.1,1.84,1.9,-.9,.6,m.grey);for(const z of [-.45,.15]){cyl(g,.16,1.9,1.93,m.steel,-3.65,z,40);}
    blk(g,-4.2,-3.1,.2,1.84,-1.1,-.6,m.grey);cyl(g,.1,.2,1.15,m.steel,-3.6,0,24);cyl(g,.13,1.15,1.22,m.alu,-3.6,0,24);
    cyl(g,.06,1.22,1.42,m.dark,-3.15,.55,20);cyl(g,.15,1.42,1.45,m.steel,-3.15,.55,40);
    blk(g,-3.12,-2.98,1.1,1.6,-.4,.4,m.vac);blk(g,-3.0,-2.96,1.2,1.5,-.25,.25,m.dark);
    const r=robot;r.position.set(-3.6,0,0);blk(r,-.04,.5,1.22,1.27,-.05,.05,m.alu);cyl(r,.05,1.22,1.29,m.steel,.48,0,20);
    const fore=new T.Group();fore.position.set(.48,0,0);r.add(fore);blk(fore,-.03,.42,1.27,1.31,-.04,.04,m.alu);blk(fore,.38,.58,1.31,1.32,-.05,.05,m.steel);
    add(fore,new T.CylinderGeometry(.15,.15,.003,48),new T.MeshStandardMaterial({color:0x8d8aa8,metalness:.9,roughness:.25,clippingPlanes:[CLIP]}),[.5,1.325,0]).userData.keep=true;r.userData.fore=fore;}

  // 08 frame, vacuum and cabinets: plinth, air mounts, back wall, cable trays, pumps, top cabinets
  const shell=new T.Group(),doors=new T.Group();shell.userData.keep=doors.userData.keep=true;
  {const m=mats('frame'),g=S.frame;g.add(shell,doors);
    blk(g,-4.25,4.25,0,.2,-1.45,1.45,m.dark);
    for(const x of [-2.6,-1,.4])for(const z of [-.7,.7])cyl(g,.09,.2,.32,m.steel,x,z,20);
    blk(g,-3.0,1.85,.2,2.95,-1.35,-1.25,m.vac);for(let i=0;i<9;i++)blk(g,-2.9+i*.52,-2.86+i*.52,.2,2.95,-1.25,-1.18,m.steel);
    blk(g,-3.0,1.85,3.08,3.12,-1.3,.25,m.grey);
    for(let i=0;i<6;i++)blk(g,-2.9+i*.75,-2.25+i*.75,3.12,3.26,-1.25,-.2,i%2?m.grey:m.white);
    for(let i=0;i<3;i++)blk(g,-2.6+i*1.6,-2.3+i*1.6,3.13,3.2,-.15,.15,m.dark);
    // turbo pumps on the vacuum vessel (schematic)
    for(const [x,y] of [[-2.7,2.3],[-1.9,.9],[1.6,1.1],[1.75,2.3]]){cyl(g,.11,y-.15,y+.15,m.steel,x,-1.05,24);cyl(g,.13,y+.15,y+.19,m.alu,x,-1.05,24);}
    // cable trays and bundles across the back
    blk(g,-3.0,1.85,2.98,3.0,-1.15,-.75,m.steel);for(let i=0;i<10;i++)tube(g,[[-2.9+i*.45,2.99,-1.1+i*.03],[-2.6+i*.45,2.6,-1.14],[-2.4+i*.45,1.5,-1.14]],.012,i%3?m.cable:m.copper,24);
    // right-hand pipe column next to the illuminator, as on the cutaway
    for(let i=0;i<5;i++)rod(g,[1.86+i*.035,.25,-.7+i*.05],[1.86+i*.035,2.9,-.7+i*.05],.014,i%2?m.alu:m.blue,10);
    // enclosure: roof, back, ends (the front is a row of doors)
    const sm=m.white,{x0,x1,z0,z1,h,srcX,srcH,bayX}=BOX;
    blk(shell,x0,srcX,h-.04,h,z0,z1,sm);blk(shell,srcX,x1,srcH-.04,srcH,z0,z1,sm);blk(shell,srcX-.02,srcX+.02,srcH,h,z0,z1,sm);
    blk(shell,x0,x1,0,h,z0,z0+.03,sm);blk(shell,x0,x0+.03,0,h,z0,z1,sm);blk(shell,x1-.03,x1,0,srcH,z0,z1,sm);
    blk(shell,x0,x1,.0,.06,z0,z1,m.dark);
    // open bay at the left: frame around the window and the recessed back
    blk(shell,x0,bayX,1.8,1.84,z1-.5,z1,sm);blk(shell,x0,bayX,3.0,h-.04,z1-.5,z1,sm);
    // seams on the side panels
    for(const s of [-1,1])for(let z=z0+.55;z<z1;z+=.55)blk(shell,s<0?x0-.003:x1+.001,s<0?x0+.002:x1+.004,.06,s<0?h:srcH,z-.004,z+.004,m.grey);
    // doors: upper and lower leaves for each column, hinged on their left edge
    const cols=[];for(let x=bayX;x<x1-.1;x+=.565)cols.push(x);
    for(const xa of [x0]){const d=new T.Group();d.position.set(xa,0,z1);doors.add(d);blk(d,0,bayX-x0,.06,1.8,-.03,0,sm);d.userData.hinge=0;}
    cols.forEach((xa,i)=>{const w=Math.min(.565,x1-xa),top=xa>=srcX-.01?srcH:h,seam=xa>=srcX-.01?2.2:BOX.seam;
      for(const [y0,y1] of [[.06,seam],[seam,top-.04]]){const d=new T.Group();d.position.set(xa,0,z1);doors.add(d);blk(d,.004,w-.004,y0+.004,y1-.004,-.03,0,sm);blk(d,w-.06,w-.045,y0+.3,y0+.42,0,.012,m.grey);d.userData.hinge=i;}});
    // doors get their own fading copy of the panel material
    const doorMat=capShader(new T.MeshStandardMaterial({...BASE.white,side:T.DoubleSide,clippingPlanes:[CLIP],transparent:true}));doors.userData.mat=doorMat;
    for(const d of doors.children)d.traverse(o=>{if(o.isMesh){if(o.material===sm)o.material=doorMat;o.userData.system='frame';o.castShadow=true;}});
    // decals: wordmark, model badge, two operator screens, signal tower, EMO buttons
    decal(shell,logoTex(),.5,.125,[-1.1,2.9,z1+.006],'frame');decal(shell,labelTex('NXE:3800E'),.22,.055,[-1.1,1.74,z1+.006],'frame');
    for(const [x,t] of [[-1.1,'TWINSCAN'],[2.8,'SOURCE']]){blk(shell,x-.19,x+.19,1.16,1.66,z1,z1+.04,m.blue);decal(shell,screenTex(t),.3,.38,[x,1.41,z1+.042],'frame');blk(shell,x+.24,x+.28,1.5,1.54,z1,z1+.02,m.orange);}
    for(const [i,c] of [[0,0x3fa66b],[1,0xe8a33a],[2,0xc23a2e]])add(shell,new T.CylinderGeometry(.018,.018,.04,16),new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i===0?.8:.1,clippingPlanes:[CLIP]}),[-1.1,2.66-i*.042,z1+.02]).userData.keep=true;}

  // 1 · bake every static system; moving groups stay separate
  for(const [k,g] of Object.entries(systems))parts+=bake(g,pickable,k);
  parts+=bake(shell,pickable,'frame');
  root.traverse(o=>{if(o.isMesh&&!o.userData.system){let p=o;while(p&&!p.userData.system)p=p.parent;o.userData.system=p?.userData.system;o.castShadow=true;}if(o.isMesh&&!pickable.includes(o)&&o.userData.system)pickable.push(o);});
  for(const [k,g] of Object.entries(systems))homes[k]=g.position.clone();
  const tmp=new T.Vector3();
  function update(pose,o={}){
    const e=pose.explode||0;
    for(const [k,g] of Object.entries(systems))g.position.copy(homes[k]).add(V(...EXPLODE[k]).multiplyScalar(e));
    // doors swing out about their hinges, then vanish once fully open
    const dk=pose.doors??0;doors.visible=dk<.999&&!o.shellHidden;shell.visible=!o.shellHidden;
    doors.children.forEach(d=>{const k=clamp(dk*1.8-(d.userData.hinge%7)*.05);d.rotation.y=-smooth(0,1,k)*1.55;});
    const fade=1-smooth(.55,.9,dk);doors.userData.mat.opacity=fade;doors.userData.mat.depthWrite=fade>.99;
    // scan: chuck positions (scene metres), reticle carriage
    const st=o.stage||{};reticleMove.position.x=(st.reticle||0);
    chucks.forEach((c,i)=>{const p=st.chucks?.[i]||(i?STAGE.measure:STAGE.expose);c.g.position.set(p[0],0,p[1]);});
    robot.rotation.y=st.robot||0;if(robot.userData.fore)robot.userData.fore.rotation.y=-(st.robot||0)*1.6;
  }
  // chuck groups are built around x = 0; move them to their stations once
  chucks.forEach((c,i)=>c.g.position.set((i?STAGE.measure:STAGE.expose)[0],0,0));
  const glow=new T.Color(0x24306e);
  function select(key){for(const k of Object.keys(systems)){for(const mm of Object.values(mats(k))){mm.emissive.copy(k===key?glow:new T.Color(0));mm.emissiveIntensity=k===key?.5:0;}}}
  function anchor(k){const b=new T.Box3();systems[k].traverse(x=>{if(x.isMesh&&x.visible)b.expandByObject(x);});const c=b.getCenter(new T.Vector3());if(k==='frame')c.y=b.max.y-.2;return c;}
  return {root,systems,pickable,update,select,anchor,chucks,reticleMove,robot,doors,shell,stats:{parts,facets,mirrors:MIRRORS.filter(m=>m.normal).length-1,chucks:chucks.length,doors:doors.children.length}};
}
export {housing,blk,rod,cyl,tube,lathe,add,torus};
