import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {GEOM,TAU,NOZZLES,EXPLODE,SYSTEMS,innerRadius,outerRadius,clamp,lerp,smooth} from './data.js';
const V=(...p)=>new T.Vector3(...p),V2=(x,y)=>new T.Vector2(x,y);

export function canvasTex(w,h,draw,repeat=false){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t;}
export function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}

// One clipping plane shared by every engine material: the section view removes the half facing +z.
export const CLIP=new T.Plane(new T.Vector3(0,0,-1),100);
const CUT_ON={value:0};
export function setSection(on){CLIP.constant=on?0:100;CUT_ON.value=on?1:0;}
// Solid parts are closed lathe profiles; any back face seen through the cut is painted as a hatched section cap.
function capShader(mat){
  mat.onBeforeCompile=s=>{s.uniforms.uCut=CUT_ON;s.fragmentShader='uniform float uCut;\n'+s.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>
    if(!gl_FrontFacing&&uCut>.5){float h=step(.78,fract((gl_FragCoord.x+gl_FragCoord.y)*.11));gl_FragColor.rgb=mix(vec3(.2,.085,.05),vec3(.62,.3,.15),h);}`);};
  mat.customProgramCacheKey=()=>'raptor-cap';return mat;
}
const BASE={
  black:{color:0x232527,metalness:.45,roughness:.58},
  satin:{color:0x1b1c1e,metalness:.55,roughness:.42},
  graphite:{color:0x3b3e41,metalness:.6,roughness:.45},
  silver:{color:0xcdd0d3,metalness:1,roughness:.22},
  steel:{color:0x8e959b,metalness:.9,roughness:.35},
  copper:{color:0xb4683c,metalness:.9,roughness:.32},
  hot:{color:0x3f3632,metalness:.55,roughness:.62},
  blue:{color:0x3a77c4,metalness:.4,roughness:.35},
  bolt:{color:0x9da3a8,metalness:.95,roughness:.3},
  blade:{color:0xbfc4c8,metalness:1,roughness:.28}
};
const sysMats=new Map();
// Each system owns its own material set so selection can tint it alone.
export function mats(sys){
  if(!sysMats.has(sys)){const o={};for(const [k,v] of Object.entries(BASE)){o[k]=capShader(new T.MeshStandardMaterial({...v,side:T.DoubleSide,clippingPlanes:[CLIP]}));}sysMats.set(sys,o);}
  return sysMats.get(sys);
}
export function sharedMaterials(){
  const pallet=new T.MeshStandardMaterial({color:0xeeeeea,metalness:.1,roughness:.55});
  const concrete=new T.MeshStandardMaterial({map:canvasTex(256,256,(x,w,h)=>{const r=rng(3);x.fillStyle='#77746d';x.fillRect(0,0,w,h);for(let i=0;i<2600;i++){const v=100+r()*60;x.fillStyle=`rgba(${v},${v-2},${v-8},.35)`;x.fillRect(r()*w,r()*h,1+r()*2,1+r()*2);}},true),roughness:.92});
  const frame=new T.MeshStandardMaterial({color:0x1d2124,metalness:.6,roughness:.5});
  const hull=new T.MeshStandardMaterial({color:0xb9bfc4,metalness:.9,roughness:.32,side:T.DoubleSide});
  const shield=new T.MeshStandardMaterial({color:0x3a3d40,metalness:.3,roughness:.75,side:T.DoubleSide});
  const wire=new T.MeshStandardMaterial({map:canvasTex(64,16,(x,w,h)=>{for(let i=0;i<w;i+=16){x.fillStyle='#d8432c';x.fillRect(i,0,8,h);x.fillStyle='#f2f0ea';x.fillRect(i+8,0,8,h);}},true),metalness:.1,roughness:.6});
  const foil=new T.MeshStandardMaterial({color:0xd7d9dc,metalness:.85,roughness:.38});
  return {pallet,concrete,frame,hull,shield,wire,foil};
}

// ---------- primitive helpers ----------
const add=(p,geo,mat,pos=[0,0,0])=>{const m=new T.Mesh(geo,mat);m.position.set(...pos);p.add(m);return m;};
const lathe=(p,pts,mat,seg=96,pos=[0,0,0])=>add(p,new T.LatheGeometry(pts.map(([r,y])=>V2(r,y)),seg),mat,pos);
const cyl=(p,r,y0,y1,mat,x=0,z=0,seg=40,r2=r)=>add(p,new T.CylinderGeometry(r2,r,y1-y0,seg),mat,[x,(y0+y1)/2,z]);
const torus=(p,R,r,y,mat,x=0,z=0,seg=96)=>{const m=add(p,new T.TorusGeometry(R,r,14,seg),mat,[x,y,z]);m.rotation.x=Math.PI/2;return m;};
const tube=(p,pts,r,mat,seg=64,closed=false)=>add(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a)),closed),seg,r,12,closed),mat);
const sphere=(p,r,pos,mat)=>add(p,new T.SphereGeometry(r,24,16),mat,pos);
const box=(p,w,h,d,mat,pos)=>add(p,new T.BoxGeometry(w,h,d),mat,pos);
// Solid of revolution between an outer and an inner radius curve (closed profile → sectionable).
function shell(p,ys,outer,inner,mat,seg=96){const pts=[];for(const y of ys)pts.push([outer(y),y]);for(const y of [...ys].reverse())pts.push([Math.max(.001,inner(y)),y]);pts.push(pts[0]);return lathe(p,pts,mat,seg);}
const range=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
// Ring of bolts on a horizontal circle.
function bolts(p,R,y,n,mat,size=.012,h=.022){const g=new T.CylinderGeometry(size,size,h,6);for(let i=0;i<n;i++){const a=i*TAU/n;add(p,g,mat,[Math.sin(a)*R,y,Math.cos(a)*R]);}}
// Radial blade row for impellers and turbines.
function blades(p,n,r0,r1,y,h,mat,twist=.5,thick=.006){for(let i=0;i<n;i++){const a=i*TAU/n,m=add(p,new T.BoxGeometry(r1-r0,h,thick),mat,[Math.cos(a)*(r0+r1)/2,y,-Math.sin(a)*(r0+r1)/2]);m.rotation.set(twist,a,0,'YXZ');}}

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
  let parts=0;group.traverse(o=>{if(o.isMesh)parts++;});
  for(const {mat,geo} of flatten(group)){const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;m.userData.system=system;group.add(m);pickable.push(m);}
  group.traverse(o=>{if(o.isMesh){o.userData.system=system;o.castShadow=o.receiveShadow=true;}});
  return parts;
}

// ---------- nozzle contours ----------
// Outer skin above the bell follows the photo (collar cone and the narrow throat waist).
const chamberOuter=y=>{
  const pts=[[1.6,.218],[1.64,.192],[1.68,.168],[1.74,.15],[1.8,.165],[1.815,.235],[1.875,.24],[1.89,.214],[1.95,.214],[1.99,.226],[2.1,.226]];
  for(let i=1;i<pts.length;i++)if(y<=pts[i][0]){const [y0,r0]=pts[i-1],[y1,r1]=pts[i];return lerp(r0,r1,(y-y0)/(y1-y0));}return .226;
};
function nozzleOuter(y,re=GEOM.re,yExit=0){
  // collar cone (1.36–1.6 m) blends into the bell skin below 1.25 m
  const bell=outerVar(y,re,yExit);
  if(y>=1.58)return lerp(.218,.25,(1.6-y)/.02);
  if(y>=1.36)return lerp(.25,.425,(1.58-y)/.22);
  if(y>=1.3)return lerp(.425,.405,(1.36-y)/.06);
  if(y>=1.12)return lerp(.405,bell,smooth(1.3,1.12,y));
  return bell;
}
// Inner contour for a nozzle whose exit sits at yExit with radius re (RVac reuses the same law).
export function innerVar(y,re=GEOM.re,yExit=0){if(y>=GEOM.yThroat||(re===GEOM.re&&yExit===0))return innerRadius(y);const s=clamp((GEOM.yThroat-y)/(GEOM.yThroat-yExit));return GEOM.rt+(re-GEOM.rt)*(1-Math.pow(1-s,1.7));}
function outerVar(y,re,yExit){const s=clamp((y-yExit)/(GEOM.yThroat-yExit));return innerVar(y,re,yExit)+lerp(GEOM.wallExit,GEOM.wallThroat,s**1.4);}

// ---------- the engine ----------
export function createEngine(){
  const root=new T.Group(),mount=new T.Group(),swing=new T.Group(),systems={},pickable=[],rotors=[],homes={};
  const PIVOT=2.95;root.add(mount);root.add(swing);swing.position.y=PIVOT;
  const engine=new T.Group();engine.position.y=-PIVOT;swing.add(engine);
  for(const k of Object.keys(SYSTEMS)){const g=new T.Group();g.userData.system=k;engine.add(g);systems[k]=g;}
  const G=GEOM,S=systems;let parts=0;

  // 01 gimbal and LOX inlet
  {const m=mats('gimbal'),g=S.gimbal;
    lathe(g,[[.001,2.78],[.15,2.78],[.152,2.86],[.142,2.875],[.15,2.89],[.15,2.98],[.138,3.0],[.138,3.06],[.001,3.06]],m.silver);
    cyl(g,.136,3.06,3.1,m.blue);torus(g,.152,.006,2.83,m.steel);torus(g,.152,.006,2.94,m.steel);
    lathe(g,[[.001,2.745],[.24,2.745],[.24,2.785],[.001,2.785]],m.graphite);bolts(g,.218,2.79,24,m.bolt,.011,.03);
    for(let i=0;i<6;i++){const a=i*TAU/6+.3;cyl(g,.022,2.9,2.96,m.steel,Math.sin(a)*.155,Math.cos(a)*.155,12);}}

  // 02 LOX turbopump: pump volute on top, turbine housing below; the rotor spins inside.
  {const m=mats('otp'),g=S.otp,o=G.otp;
    {const f=y=>.2+.012*Math.sin((y-2.56)/.185*Math.PI);shell(g,range(2.56,2.745,12),f,y=>f(y)-.024,m.graphite);}
    lathe(g,[[.04,2.7],[.17,2.7],[.17,2.712],[.04,2.712],[.04,2.7]],m.graphite);
    torus(g,.205,.042,2.63,m.graphite);
    {const f=y=>.19-.02*Math.sin((y-2.25)/.19*Math.PI);shell(g,range(2.25,2.44,10),f,y=>f(y)-.024,m.graphite);}
    // round instrumentation bosses (the "eyes" on the official photo)
    for(const [a,y] of [[.35,2.68],[-.35,2.68],[.95,2.66],[-.95,2.66],[2.4,2.68],[-2.4,2.68],[Math.PI,2.66],[.2,2.36],[-.2,2.36]]){const b=add(g,new T.CylinderGeometry(.038,.042,.05,24),m.satin,[Math.sin(a)*.215,y,Math.cos(a)*.215]);b.rotation.set(Math.PI/2,0,0);b.lookAt(0,y,0);b.rotateX(Math.PI/2);const c=add(g,new T.CylinderGeometry(.022,.022,.054,20),m.silver,b.position.toArray());c.quaternion.copy(b.quaternion);}
    bolts(g,.2,2.445,20,m.bolt,.009,.02);bolts(g,.2,2.555,20,m.bolt,.009,.02);
    const rotor=new T.Group();rotor.userData.keep=true;g.add(rotor);rotors.push({g:rotor,ratio:1});
    cyl(rotor,.032,2.27,2.76,m.silver,0,0,20);
    // inducer helix + impeller + turbine wheel
    for(let i=0;i<3;i++){const h=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(range(0,1,24).map(t=>V(Math.cos(t*TAU*.9+i*TAU/3)*.06,2.73-t*.07,Math.sin(t*TAU*.9+i*TAU/3)*.06))),40,.008,6),m.blade);rotor.add(h);}
    cyl(rotor,.15,2.6,2.615,m.blade,0,0,48);blades(rotor,14,.05,.15,2.63,.03,m.blade,.4);
    cyl(rotor,.165,2.355,2.37,m.blade,0,0,48);blades(rotor,36,.12,.175,2.345,.035,m.blade,.7,.004);}

  // 04 preburners: ox-rich can between pump and turbine; fuel-rich column on the methane side.
  {const m=mats('preburner'),g=S.preburner,f=G.fpb;
    {const f=y=>.218+.008*Math.sin((y-2.44)/.12*Math.PI);shell(g,range(2.44,2.56,8),f,y=>f(y)-.03,m.satin);lathe(g,[[.04,2.535],[.19,2.535],[.19,2.55],[.04,2.55],[.04,2.535]],m.copper);}
    cyl(g,.012,2.47,2.53,m.copper,0,0,6);
    for(let i=0;i<12;i++){const a=i*TAU/12;cyl(g,.01,2.46,2.5,m.copper,Math.sin(a)*.13,Math.cos(a)*.13,8);}
    // fuel-rich column: three soft bulges, as on the photo
    const col=y=>.105+.026*Math.max(0,Math.sin((y-f.y0)/(f.y1-f.y0)*Math.PI*3))+(y>2.02?.02*(y-2.02)/.08:0);
    shell(g,range(f.y0,f.y1,30),col,y=>col(y)-.022,m.satin,64).position.set(f.x,0,f.z);
    tube(g,[[f.x,f.y0+.05,f.z],[f.x,1.56,f.z],[f.x-.04,1.5,f.z],[f.x-.14,1.47,f.z-.01],[.33,1.47,.0]],.07,m.satin,40);
    torus(g,.075,.012,1.47,m.bolt,.33,0,24).rotation.set(0,Math.PI/2,0);
    for(let i=0;i<8;i++){const a=i*TAU/8;cyl(g,.008,1.9,1.95,m.copper,f.x+Math.sin(a)*.05,f.z+Math.cos(a)*.05,6);}}

  // 03 methane turbopump on the side, with its inlet cap and the big discharge duct to the throat manifold.
  {const m=mats('ftp'),g=S.ftp,o=G.ftp;
    {const f=y=>o.r+.015*Math.sin((y-o.y0)/(o.y1-o.y0)*Math.PI);shell(g,range(o.y0,o.y1,16),f,y=>f(y)-.022,m.graphite,64).position.set(o.x,0,o.z);}
    torus(g,.145,.05,2.47,m.graphite,o.x,o.z,64);
    cyl(g,.08,o.y1,o.y1+.07,m.silver,o.x,o.z,32);cyl(g,.083,o.y1+.07,o.y1+.105,m.blue,o.x,o.z,32);bolts(g,.09,o.y1+.01,12,m.bolt,.007,.018);
    // discharge duct: out of the volute, across the front, down into the regen torus
    const duct=[[o.x+.15,2.47,o.z+.06],[o.x+.22,2.42,o.z+.2],[o.x+.16,2.25,o.z+.3],[.42,2.0,.32],[.3,1.8,.29],[.2,1.68,.26],[.12,1.64,.255]];
    tube(g,duct,.056,m.satin,96);torus(g,.07,.014,0,m.bolt).position.set(...duct[1]);
    const rotor=new T.Group();rotor.userData.keep=true;rotor.position.set(o.x,0,o.z);g.add(rotor);rotors.push({g:rotor,ratio:-1.25});
    cyl(rotor,.024,o.y0+.02,o.y1+.03,m.silver,0,0,16);cyl(rotor,.1,2.49,2.5,m.blade,0,0,40);blades(rotor,10,.035,.1,2.51,.03,m.blade,.4);
    cyl(rotor,.11,2.33,2.342,m.blade,0,0,40);blades(rotor,30,.08,.12,2.325,.03,m.blade,.7,.004);}

  // 05 main injector: the wide bolted disc, the manifold torus beneath and the coaxial element face.
  {const m=mats('injector'),g=S.injector,d=G.disc;
    // hollow manifold: bottom plate, rim, top plate with the bolted flange, and a centre duct
    lathe(g,[[.17,2.1],[.44,2.1],[.49,2.115],[.5,2.14],[.5,2.215],[.48,2.24],[.4,2.25],[.4,2.27],[.47,2.272],[.47,2.31],[.2,2.31],[.2,2.25],[.18,2.25],[.18,2.225],[.45,2.225],[.475,2.2],[.475,2.15],[.44,2.125],[.18,2.125],[.17,2.1]],m.satin);
    shell(g,range(2.1,2.25,4),()=>.12,()=>.1,m.satin,48);
    bolts(g,.445,2.32,36,m.bolt,.011,.03);
    for(let i=0;i<36;i++){const a=i*TAU/36;cyl(g,.004,2.15,2.2,m.graphite,Math.sin(a)*.502,Math.cos(a)*.502,4);}
    torus(g,.26,.05,2.045,m.satin);
    // lobe towards the methane side that carries fuel-rich gas into the disc
    shell(g,range(2.1,2.27,6),()=>.15,()=>.03,m.satin,48).position.set(.42,0,.05);
    const face=cyl(g,.176,2.072,2.09,m.copper,0,0,64);
    const el=new T.CylinderGeometry(.009,.009,.012,10);
    G.injectorElements.rings.forEach((r,i)=>{for(let j=0;j<G.injectorElements.counts[i];j++){const a=j*TAU/G.injectorElements.counts[i]+i*.2;add(g,el,m.steel,[Math.sin(a)*r,2.066,Math.cos(a)*r]);}});
    add(g,el,m.steel,[0,2.066,0]);}

  // 06 combustion chamber + throat (copper liner, regen jacket) and the regen inlet torus.
  {const m=mats('chamber'),g=S.chamber;
    shell(g,range(1.6,2.1,40),chamberOuter,y=>innerRadius(y)+.006,m.black);
    shell(g,range(1.6,2.1,40),y=>innerRadius(y)+.006,y=>innerRadius(y),m.copper);
    torus(g,G.regenTorus.R,G.regenTorus.r,G.regenTorus.y,m.satin);
    torus(g,.24,.008,1.85,m.graphite);
    // cooling channels: thin lands between the liner and the jacket, visible in the cut
    for(let i=0;i<72;i++){const a=i*TAU/72;const pts=range(1.77,2.06,8).map(y=>{const r=innerRadius(y)+.018;return [Math.sin(a)*r,y,Math.cos(a)*r];});tube(g,pts,.0035,m.copper,12);}}

  // 07 nozzle: collar cone, the lower manifold ring and the black bell (sea-level) — RVac bell built separately.
  const vacBell=new T.Group();
  {const m=mats('nozzle'),g=S.nozzle;
    shell(g,range(0,1.6,90),y=>nozzleOuter(y),y=>innerRadius(y)+.004,m.black,128);
    shell(g,range(0,1.6,90),y=>innerRadius(y)+.004,y=>innerRadius(y),m.hot,128);
    torus(g,G.lowerTorus.R+.01,G.lowerTorus.r,G.lowerTorus.y,m.satin);
    torus(g,nozzleOuter(1.2)+.002,.004,1.2,m.graphite,0,0,128);torus(g,G.re+.004,.007,.004,m.graphite,0,0,128);
    for(let i=0;i<90;i++){const a=i*TAU/90;const pts=range(.04,1.56,16).map(y=>{const r=innerRadius(y)+.007;return [Math.sin(a)*r,y,Math.cos(a)*r];});tube(g,pts,.0028,m.hot,16);}
    // RVac (schematic): same throat, 2.2 m exit, bell ends 1.5 m lower.
    const yE=-1.5,re=NOZZLES.vac.exitD/2;g.add(vacBell);vacBell.userData.keep=true;
    const ov=y=>y>=1.12?nozzleOuter(y):outerVar(y,re,yE),iv=y=>innerVar(y,re,yE);
    shell(vacBell,range(yE,1.6,110),ov,y=>iv(y)+.004,m.black,128);shell(vacBell,range(yE,1.6,110),y=>iv(y)+.004,iv,m.hot,128);
    torus(vacBell,G.lowerTorus.R+.01,G.lowerTorus.r,G.lowerTorus.y,m.satin);torus(vacBell,re+.006,.012,yE+.01,m.graphite,0,0,160);
    for(const y of [-.8,0,.6])torus(vacBell,ov(y)+.003,.006,y,m.graphite,0,0,160);
    vacBell.visible=false;}
  // decal: the white serial number on the bell, as on SN1
  {const tex=canvasTex(256,256,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle='#f3f1ea';x.font='700 150px "Segoe UI",Arial';x.textAlign='center';x.textBaseline='middle';x.fillText('1',w/2,h/2+8);});
    const pts=range(.78,1.12,10).map(y=>V2(nozzleOuter(y)+.0025,y));
    const geo=new T.LatheGeometry(pts,24,-.24,.48),mat=new T.MeshStandardMaterial({map:tex,transparent:true,roughness:.6,metalness:.1,depthWrite:false,side:T.DoubleSide,clippingPlanes:[CLIP]});
    const decal=new T.Mesh(geo,mat);decal.userData.keep=true;decal.userData.system='nozzle';S.nozzle.add(decal);}

  // 08 valves, igniters and lines (the actuators are rebuilt every frame between vehicle and engine).
  {const m=mats('control'),g=S.control;
    box(g,.12,.08,.07,m.silver,[.3,2.4,.27]);box(g,.08,.1,.06,m.silver,[.42,2.36,.3]);box(g,.07,.06,.05,m.silver,[.21,2.47,.24]);
    for(const [x,y,z] of [[.3,2.4,.31],[.44,2.36,.335],[.36,2.43,.3]]){const c=cyl(g,.032,0,.02,m.steel,0,0,20);c.position.set(x,y,z);c.rotation.x=Math.PI/2;}
    tube(g,[[.44,2.62,.16],[.4,2.75,.14],[.28,2.79,.12],[.2,2.72,.12],[.19,2.62,.14]],.012,m.silver,40);
    tube(g,[[.36,2.36,.32],[.38,2.1,.36],[.34,1.9,.3],[.36,1.6,.36],[.41,1.38,.12]],.008,m.graphite,40);
    tube(g,[[.26,2.38,.3],[.2,2.15,.33],[.14,1.95,.25],[.2,1.72,.22]],.007,m.graphite,40);
    tube(g,[[.55,1.95,.13],[.6,1.7,.18],[.48,1.45,.2],[.42,1.34,.15]],.009,m.graphite,30);
    // torch igniters on both preburners
    for(const [x,y,z,a] of [[-.24,2.5,0,Math.PI/2],[.5+.135,1.95,.05,-Math.PI/2]]){const c=cyl(g,.022,0,.07,m.silver,0,0,16);c.position.set(x,y,z);c.rotation.z=a;}
    box(g,.14,.1,.06,m.graphite,[-.27,2.35,-.12]);
    // gimbal actuator lugs on the disc
  }
  const ACT=[-Math.PI*.75,Math.PI*.75].map(a=>({a,top:V(Math.sin(a)*.62,3.42,Math.cos(a)*.62),low:V(Math.sin(a)*.5,2.18,Math.cos(a)*.5)}));
  const actMat=mats('control');
  for(const A of ACT){const lug=box(S.control,.06,.05,.05,actMat.graphite,A.low.toArray());lug.lookAt(0,2.18,0);}
  const actuators=ACT.map(A=>{const barrel=new T.Mesh(new T.CylinderGeometry(.05,.05,1,20),actMat.satin),rod=new T.Mesh(new T.CylinderGeometry(.024,.024,1,16),actMat.silver),ends=[sphere(root,.04,[0,0,0],actMat.graphite),sphere(root,.04,[0,0,0],actMat.graphite)];
    for(const o of [barrel,rod,...ends]){o.userData.system='control';o.castShadow=true;root.add(o);pickable.push(o);}return {A,barrel,rod,ends};});

  // vehicle-side mount (thrust plate) — not part of the engine
  {const mm=sharedMaterials();
    const plate=lathe(mount,[[.001,3.1],[.3,3.1],[.34,3.14],[.72,3.19],[.72,3.25],[.001,3.25]],mm.frame,8);plate.rotation.y=Math.PI/8;
    for(const A of ACT){const b=box(mount,.1,.12,.1,mm.frame,[A.top.x,3.37,A.top.z]);}}

  for(const [k,g] of Object.entries(systems))parts+=bake(g,pickable,k);
  // keep-groups (rotors, RVac bell, decal) still need tags
  engine.traverse(o=>{if(o.isMesh&&!o.userData.system){let p=o;while(p&&!p.userData.system)p=p.parent;o.userData.system=p?.userData.system;o.castShadow=true;}});
  for(const [k,g] of Object.entries(systems))homes[k]=g.position.clone();
  const tmp=new T.Vector3(),up=new T.Vector3(0,1,0);
  function placeRod(o,a,b,len){const d=tmp.subVectors(b,a),l=len??d.length();o.position.copy(a).addScaledVector(d.normalize(),l/2);o.quaternion.setFromUnitVectors(up,d);o.scale.set(1,l,1);}
  function update(pose,o={}){
    const e=pose.explode||0;
    for(const [k,g] of Object.entries(systems)){const off=EXPLODE[k];g.position.copy(homes[k]).add(V(...off).multiplyScalar(e));}
    swing.rotation.set(pose.gimbal?.[0]||0,0,pose.gimbal?.[1]||0);
    for(const r of rotors)r.g.rotation.y=(o.time||0)*r.ratio*(pose.spin||0)*14;
    vacBell.visible=o.nozzle==='vac';for(const c of systems.nozzle.children)if(c!==vacBell)c.visible=o.nozzle!=='vac';
    root.updateMatrixWorld(true);
    for(const {A,barrel,rod,ends} of actuators){
      const low=systems.control.localToWorld(A.low.clone()),top=A.top.clone().applyMatrix4(root.matrixWorld),hidden=e>.02;
      for(const x of [barrel,rod,...ends])x.visible=!hidden&&o.actuators!==false;
      // actuators live in root space
      const lw=root.worldToLocal(low),tw=root.worldToLocal(top),len=lw.distanceTo(tw);
      placeRod(barrel,tw,lw,len*.55);barrel.position.copy(tw).addScaledVector(tmp.subVectors(lw,tw).normalize(),len*.275);
      placeRod(rod,lw,tw,len*.5);rod.position.copy(lw).addScaledVector(tmp.subVectors(tw,lw).normalize(),len*.25);
      ends[0].position.copy(tw);ends[1].position.copy(lw);}
  }
  const glow=new T.Color(0x5a2410);
  function select(key){for(const [k] of Object.entries(systems)){const ms=mats(k);for(const mm of Object.values(ms)){mm.emissive.copy(k===key?glow:new T.Color(0));mm.emissiveIntensity=k===key?.32:0;}}}
  function anchor(k){const b=new T.Box3().setFromObject(systems[k]);const c=b.getCenter(new T.Vector3());if(k==='nozzle')c.y=b.min.y+(b.max.y-b.min.y)*.45;return c;}
  // world positions of model features, used for labels and the flow layer
  const world=p=>engine.localToWorld(V(...p));
  return {root,mount,engine,swing,systems,pickable,update,select,anchor,world,rotors,vacBell,stats:{parts,elements:G.injectorElements.counts.reduce((a,b)=>a+b,1),rotors:rotors.length,actuators:actuators.length}};
}

// ---------- simplified engines for the generation lineup and the clusters ----------
// Raptor 1 and 2 are drawn as a nozzle plus a seeded tangle of lines around the powerhead:
// the point is the visible clutter on SpaceX's photo, not an accurate replica.
export function createLegacy(kind,M){
  const g=new T.Group(),r=rng(kind==='r1'?11:23),noz=new T.MeshStandardMaterial({color:kind==='r1'?0x6b6440:0x76806f,metalness:.6,roughness:.62,side:T.DoubleSide});
  const dark=new T.MeshStandardMaterial({color:0x2c2e30,metalness:.6,roughness:.5}),silver=new T.MeshStandardMaterial({color:0xc9ccd0,metalness:1,roughness:.25});
  const exitR=kind==='r1'?.66:.65,top=kind==='r1'?.95:.98;
  lathe(g,range(0,1.32,40).map(y=>[.36+(exitR-.36)*(1-Math.pow(y/1.32,1.6))**.75,y]).concat([[.001,1.32]]),noz,72);
  cyl(g,.22,1.3,1.75,dark,0,0,32);cyl(g,.3,1.75,1.95,dark,0,0,32);cyl(g,.28,1.95,2.5,dark,0,0,32);
  cyl(g,.18,2.5,2.85,dark,0,0,32);cyl(g,.14,2.85,3.05,silver,0,0,24);
  if(kind==='r2'){cyl(g,.15,3.05,3.25,M.foil,0,0,24);cyl(g,.152,3.25,3.29,new T.MeshStandardMaterial({color:0xc0252d,roughness:.5}),0,0,24);}
  const n=kind==='r1'?70:46;
  for(let i=0;i<n;i++){const a0=r()*TAU,y0=1.5+r()*1.5,len=.25+r()*.9,pts=[];let a=a0,y=y0,rad=.3+r()*.25;
    for(let k=0;k<6;k++){pts.push([Math.sin(a)*rad,y,Math.cos(a)*rad]);a+=(r()-.5)*1.1;y+=(r()-.5)*len*.6;rad=clamp(rad+(r()-.5)*.15,.24,.6);y=clamp(y,1.35,3.05);}
    const wrapped=kind==='r2'&&r()<.3,foil=r()<(kind==='r1'?.25:.1);tube(g,pts,wrapped?.018:foil?.035:.008+r()*.018,wrapped?M.wire:foil?M.foil:silver,24);}
  for(let i=0;i<(kind==='r1'?18:12);i++){const a=r()*TAU,rad=.3+r()*.2;box(g,.06+r()*.12,.05+r()*.12,.05+r()*.1,r()<.5?silver:M.foil,[Math.sin(a)*rad,1.6+r()*1.3,Math.cos(a)*rad]).lookAt(0,1.6+r()*1.3,0);}
  if(kind==='r2')box(g,.18,.22,.04,new T.MeshStandardMaterial({color:0xa9ae97,roughness:.5}),[0,2.6,.36]);
  if(kind==='r1'){const plate=box(g,.9,.06,.8,silver,[0,3.1,0]);plate.rotation.y=.4;}
  g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
  return g;
}
// Low-detail Raptor 3 used 33× and 6× in the vehicle clusters.
export function clusterGeometry(vac=false){
  const yE=vac?-1.5:0,re=vac?NOZZLES.vac.exitD/2:GEOM.re;
  const bell=new T.LatheGeometry(range(yE,1.6,28).map(y=>V2(y>=1.12?nozzleOuter(y):outerVar(y,re,yE),y)),40);
  const parts=[bell,new T.CylinderGeometry(.22,.17,.48,24).translate(0,1.84,0),new T.CylinderGeometry(.5,.5,.15,32).translate(0,2.17,0),new T.CylinderGeometry(.2,.21,.5,24).translate(0,2.5,0),new T.CylinderGeometry(.15,.15,.32,20).translate(0,2.94,0),new T.CylinderGeometry(.13,.12,.45,16).translate(.47,2.35,0)];
  return mergeGeometries(parts.map(p=>p.index?p.toNonIndexed():p).map(p=>{for(const k of Object.keys(p.attributes))if(!['position','normal','uv'].includes(k))p.deleteAttribute(k);return p;}));
}
export {nozzleOuter,outerVar,chamberOuter};
