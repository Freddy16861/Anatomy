import { tr } from './i18n.js';
import * as T from 'three';
import {Line2} from 'three/addons/lines/Line2.js';
import {LineMaterial} from 'three/addons/lines/LineMaterial.js';
import {LineGeometry} from 'three/addons/lines/LineGeometry.js';
import {SPEC,R_EARTH,satPosition,ROUTES,routeKey,pathLength,dist2} from './data.js';
import {createMiniSat} from './model.js';
export const KM=1/100; // scene units per km in the Earth scene

// Very coarse continent outlines (lon, lat), hand-simplified for a stylised globe — schematic, not cartography.
const LAND=[
 [[-168,66],[-162,70],[-140,70],[-125,70],[-95,72],[-80,73],[-62,66],[-55,52],[-66,45],[-70,41],[-76,35],[-81,31],[-80,25],[-82,29],[-90,30],[-97,27],[-97,21],[-92,18],[-87,21],[-84,15],[-79,9],[-82,8],[-86,12],[-92,15],[-105,20],[-110,23],[-115,30],[-118,34],[-124,40],[-124,48],[-133,57],[-146,61],[-158,57],[-165,60]],
 [[-73,78],[-60,82],[-30,83],[-20,75],[-22,70],[-42,60],[-50,64],[-56,72],[-68,76]],
 [[-80,9],[-72,12],[-62,10],[-50,1],[-44,-2],[-35,-6],[-39,-14],[-41,-22],[-48,-26],[-54,-34],[-58,-38],[-65,-41],[-66,-47],[-69,-52],[-74,-53],[-73,-46],[-73,-37],[-71,-30],[-70,-18],[-76,-14],[-81,-5],[-80,0],[-77,4]],
 [[-10,36],[-9,43],[-2,44],[-4,48],[2,51],[8,54],[10,58],[5,62],[14,68],[25,71],[40,68],[55,70],[70,73],[80,73],[100,77],[115,74],[135,72],[160,70],[175,67],[180,65],[170,60],[160,58],[155,51],[143,53],[140,46],[132,43],[128,38],[126,35],[122,40],[118,38],[122,31],[120,25],[110,20],[108,15],[109,11],[105,9],[100,13],[100,7],[103,2],[98,8],[97,16],[92,21],[88,22],[80,15],[77,8],[73,18],[70,23],[62,25],[57,26],[54,24],[56,18],[52,16],[44,12],[38,20],[35,28],[33,31],[35,36],[27,37],[26,40],[23,36],[19,41],[13,45],[16,40],[13,38],[8,44],[3,43],[-1,37]],
 [[-17,21],[-16,13],[-10,6],[-4,5],[5,5],[9,4],[10,-2],[13,-12],[12,-18],[15,-27],[18,-34],[22,-34],[27,-33],[33,-26],[35,-20],[40,-15],[40,-5],[43,0],[51,11],[44,11],[38,18],[33,28],[32,31],[25,32],[20,31],[10,34],[10,37],[-1,36],[-6,36],[-10,30],[-14,26]],
 [[114,-22],[122,-18],[130,-12],[137,-12],[136,-16],[142,-11],[145,-15],[153,-26],[150,-37],[141,-38],[136,-35],[129,-32],[116,-35],[114,-28]],
 [[-6,50],[2,51],[0,54],[-3,59],[-6,57]],[[130,31],[136,34],[141,38],[142,44],[140,41],[136,36],[131,34]],
 [[109,1],[117,7],[119,1],[116,-4],[110,-3]],[[95,5],[106,-6],[104,-5],[98,1]],[[44,-25],[50,-15],[49,-12],[44,-17]],[[131,-1],[141,-3],[150,-10],[141,-9],[136,-4]],
 [[-180,-70],[180,-70],[180,-90],[-180,-90]]
];
function earthTexture(){
  const c=document.createElement('canvas');c.width=2048;c.height=1024;const x=c.getContext('2d'),W=2048,H=1024;
  const sea=x.createLinearGradient(0,0,0,H);sea.addColorStop(0,'#16324a');sea.addColorStop(.5,'#1b4566');sea.addColorStop(1,'#16324a');x.fillStyle=sea;x.fillRect(0,0,W,H);
  const P=([lon,lat])=>[(lon+180)/360*W,(90-lat)/180*H];
  x.fillStyle='#4f6a4a';x.strokeStyle='#6f8763';x.lineWidth=3;x.lineJoin='round';
  for(const poly of LAND){x.beginPath();poly.forEach((p,i)=>{const [u,v]=P(p);i?x.lineTo(u,v):x.moveTo(u,v);});x.closePath();x.fill();x.stroke();}
  // polar ice
  x.fillStyle='#d9e2e6';x.fillRect(0,H*(160/180),W,H);x.fillRect(0,0,W,H*(8/180));
  let s=11;const r=()=>{s=(Math.imul(s,1664525)+1013904223)|0;return (s>>>0)/4294967296;};
  for(let i=0;i<5000;i++){x.fillStyle=`rgba(${r()<.5?'35,55,30':'120,110,80'},.12)`;x.fillRect(r()*W,r()*H,2+r()*6,2+r()*6);}
  // graticule every 30°
  x.strokeStyle='rgba(180,210,230,.10)';x.lineWidth=1.2;for(let lon=-180;lon<=180;lon+=30){x.beginPath();x.moveTo(P([lon,0])[0],0);x.lineTo(P([lon,0])[0],H);x.stroke();}for(let lat=-60;lat<=60;lat+=30){x.beginPath();x.moveTo(0,P([0,lat])[1]);x.lineTo(W,P([0,lat])[1]);x.stroke();}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
}
function cloudTexture(){
  const c=document.createElement('canvas');c.width=1024;c.height=512;const x=c.getContext('2d');let s=5;const r=()=>{s=(Math.imul(s,1664525)+1013904223)|0;return (s>>>0)/4294967296;};
  for(let i=0;i<260;i++){const u=r()*1024,v=60+r()*392,w=40+r()*160,h=6+r()*16,g=x.createRadialGradient(u,v,0,u,v,w);g.addColorStop(0,'rgba(255,255,255,.2)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.save();x.translate(u,v);x.scale(1,h/w);x.beginPath();x.arc(0,0,w,0,7);x.fill();x.restore();}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
function glowSprite(color){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,color);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new T.SpriteMaterial({map:new T.CanvasTexture(c),blending:T.AdditiveBlending,depthWrite:false,transparent:true});}

export function createEarthScene(renderer){
  const root=new T.Group(),earth=new T.Group();root.add(earth);
  const R=R_EARTH*KM;
  const globe=new T.Mesh(new T.SphereGeometry(R,128,64),new T.MeshStandardMaterial({map:earthTexture(),roughness:.85,metalness:0,envMapIntensity:.2}));earth.add(globe);
  const clouds=new T.Mesh(new T.SphereGeometry(R*1.006,96,48),new T.MeshStandardMaterial({map:cloudTexture(),transparent:true,depthWrite:false,roughness:1,envMapIntensity:0}));earth.add(clouds);
  // atmosphere rim (fresnel shell)
  const atmo=new T.Mesh(new T.SphereGeometry(R*1.035,96,48),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.BackSide,uniforms:{c:{value:new T.Color(0x4aa3ff)}},
    vertexShader:'varying vec3 n;varying vec3 v;void main(){n=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);v=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform vec3 c;varying vec3 n;varying vec3 v;void main(){float f=pow(1.-abs(dot(n,v)),3.);gl_FragColor=vec4(c*f*1.4,f);}'}));earth.add(atmo);

  // ---- constellation: shell 1, 72 × 22 ----
  const N=SPEC.planes*SPEC.perPlane;
  const sats=new T.InstancedMesh(new T.OctahedronGeometry(.32,0),new T.MeshBasicMaterial({color:0xcfe9ff}),N);earth.add(sats);
  const dummy=new T.Object3D();
  function placeSats(tMin){let i=0;for(let p=0;p<SPEC.planes;p++)for(let s=0;s<SPEC.perPlane;s++){const q=satPosition(p,s,tMin);dummy.position.set(q[0]*KM,q[1]*KM,q[2]*KM);dummy.lookAt(0,0,0);dummy.updateMatrix();sats.setMatrixAt(i++,dummy.matrix);}sats.instanceMatrix.needsUpdate=true;}
  placeSats(0);
  const orbitLines=new T.Group();earth.add(orbitLines);
  const oMat=new T.LineBasicMaterial({color:0x6fb7ff,transparent:true,opacity:.16,depthWrite:false});
  for(let p=0;p<SPEC.planes;p+=4){const pts=[];for(let k=0;k<=120;k++){const q=satPosition(p,0,k/120*95.65*1.0004);pts.push(new T.Vector3(q[0]*KM,q[1]*KM,q[2]*KM));}orbitLines.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),oMat));}
  // GEO ring and three GEO satellites
  const geoR=(R_EARTH+SPEC.geoAltitude)*KM,geo=new T.Group();earth.add(geo);
  const ringPts=[];for(let k=0;k<=256;k++){const a=k/256*Math.PI*2;ringPts.push(new T.Vector3(Math.cos(a)*geoR,0,Math.sin(a)*geoR));}
  const geoMat=new T.LineBasicMaterial({color:0xffb46a,transparent:true,opacity:0});geo.add(new T.Line(new T.BufferGeometry().setFromPoints(ringPts),geoMat));
  const geoSats=[];for(const a of [.4,2.5,4.4]){const s=new T.Sprite(glowSprite('rgba(255,170,90,.9)'));s.scale.setScalar(16);s.position.set(Math.cos(a)*geoR,0,Math.sin(a)*geoR);geo.add(s);geoSats.push(s);}
  const shellMat=new T.MeshBasicMaterial({color:0x5aa8ff,transparent:true,opacity:.05,depthWrite:false,side:T.DoubleSide});
  const shell=new T.Mesh(new T.SphereGeometry((R_EARTH+SPEC.altitude)*KM,96,48),shellMat);earth.add(shell);

  // ---- signal routes: placed on a great circle through (lat 30°, lon 20°W) heading east-north-east ----
  const up0=new T.Vector3().setFromSphericalCoords(1,Math.PI/2-30*Math.PI/180,-20*Math.PI/180+Math.PI/2).normalize();
  const along0=new T.Vector3().crossVectors(new T.Vector3(.25,1,0).normalize(),up0).normalize().negate();
  const to3=([a,b])=>along0.clone().multiplyScalar(a*KM).addScaledVector(up0,b*KM);
  const signal=new T.Group();earth.add(signal);
  const colors={ku:0x63d4ff,ka:0x86e3a6,laser:0xff7b52};
  const routes={};
  function marker(kind){
    const g=new T.Group();
    if(kind==='user'){const m=new T.MeshStandardMaterial({color:0xf2f2ee,roughness:.5,metalness:.2});const dish=new T.Mesh(new T.BoxGeometry(.9,.08,.6),m);dish.position.y=.9;dish.rotation.x=.35;g.add(dish);const leg=new T.Mesh(new T.CylinderGeometry(.05,.07,.9,10),m);leg.position.y=.45;g.add(leg);}
    else if(kind==='gateway'){const m=new T.MeshStandardMaterial({color:0xe9e6dc,roughness:.6});for(const x of [-.6,0,.6]){const d=new T.Mesh(new T.SphereGeometry(.32,20,12,0,Math.PI*2,0,Math.PI/2),m);d.position.set(x,.2,0);g.add(d);const b=new T.Mesh(new T.CylinderGeometry(.3,.3,.2,20),m);b.position.set(x,.1,0);g.add(b);}}
    else if(kind==='sat'){const s=createMiniSat();s.scale.setScalar(1.3);g.add(s);}
    else {const s=createMiniSat(0xffd2a0);s.scale.setScalar(9);g.add(s);}
    return g;
  }
  for(let i=0;i<3;i++){
    const key=routeKey(i),def=ROUTES[key],pts=def.nodes(),g=new T.Group();g.visible=false;signal.add(g);
    const p3=pts.map(to3);
    p3.forEach((p,j)=>{const m=marker(def.kinds[j]);m.position.copy(p);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),p.clone().normalize());g.add(m);});
    const segs=[];let acc=0;const total=pathLength(pts);
    for(let j=0;j<pts.length-1;j++){
      const len=dist2(pts[j],pts[j+1]),a=p3[j],b=p3[j+1],col=colors[def.links[j]];
      const dim=new Line2(new LineGeometry().setPositions([...a.toArray(),...b.toArray()]),new LineMaterial({color:col,linewidth:1.5,transparent:true,opacity:.28,dashed:def.links[j]==='laser',dashSize:2,gapSize:1.2,depthWrite:false}));dim.computeLineDistances();g.add(dim);
      const lit=new Line2(new LineGeometry().setPositions([...a.toArray(),...a.toArray()]),new LineMaterial({color:col,linewidth:3.2,transparent:true,opacity:.95,depthWrite:false}));g.add(lit);
      segs.push({a,b,start:acc/total,end:(acc+len)/total,lit});acc+=len;
    }
    const pulse=new T.Sprite(glowSprite('rgba(140,220,255,.9)'));pulse.scale.setScalar(key==='geo'?14:2.4);g.add(pulse);
    routes[key]={group:g,p3,segs,pulse,mid:p3[0].clone().lerp(p3[p3.length-1],.5).add(up0.clone().multiplyScalar(key==='geo'?SPEC.geoAltitude*KM*.5:SPEC.altitude*KM*.6))};
  }
  const lineMats=[];signal.traverse(o=>{if(o.material&&o.material.isLineMaterial)lineMats.push(o.material);});

  function setResolution(w,h){for(const m of lineMats)m.resolution.set(w,h);}
  function update(mode,pose){
    const orbit=mode==='orbit';
    sats.visible=orbitLines.visible=shell.visible=orbit;signal.visible=mode==='signal';
    if(orbit){placeSats(pose.tMin);earth.rotation.y=pose.tMin/1436*Math.PI*2*0+.4;geoMat.opacity=.85*pose.geo;geoSats.forEach(s=>s.visible=pose.geo>.02);geo.visible=pose.geo>.01;clouds.rotation.y=pose.tMin*.0004;}
    else {geo.visible=false;}
    if(mode==='signal'){earth.rotation.y=0;
      Object.entries(routes).forEach(([k,r],i)=>{r.group.visible=i===pose.route;});
      const r=routes[routeKey(pose.route)];
      for(const s of r.segs){const t=Math.max(0,Math.min(1,(pose.pulse-s.start)/(s.end-s.start)));const end=s.a.clone().lerp(s.b,t);s.lit.geometry.setPositions([...s.a.toArray(),...end.toArray()]);s.lit.visible=t>0;}
      const seg=r.segs.find(s=>pose.pulse<=s.end)||r.segs[r.segs.length-1],t=Math.max(0,Math.min(1,(pose.pulse-seg.start)/(seg.end-seg.start)));r.pulse.position.copy(seg.a).lerp(seg.b,t);r.pulse.visible=pose.pulse>0&&pose.pulse<1;
    }
  }
  // camera framing for the signal demo: continuous `frame` 0..2
  function signalFrame(f){const keys=['bent','laser','geo'],i=Math.min(1,Math.floor(f)),t=f-i,a=routes[keys[i]].mid,b=routes[keys[i+1]].mid;const H=[16,64,560];return {target:a.clone().lerp(b,t).applyMatrix4(earth.matrixWorld),height:H[i]+(H[i+1]-H[i])*t,up:up0.clone()};}
  // HTML label anchors
  function anchors(mode,pose){
    const out=[];earth.updateMatrixWorld(true);
    if(mode==='signal'){const k=routeKey(pose.route),r=routes[k],def=ROUTES[k];const names={user:k==='geo'?tr('用户终端与地面站（相距 600 km）'):tr('用户终端'),sat:tr('星链卫星'),gateway:tr('地面站'),geo:tr('同步轨道卫星')};const seen=new Set();r.p3.forEach((p,j)=>{const kind=def.kinds[j];if(kind==='sat'&&seen.has('sat'))return;if(k==='geo'&&kind==='gateway')return;seen.add(kind);out.push({text:names[kind],pos:p.clone().addScaledVector(p.clone().normalize(),kind==='sat'?1.6:kind==='geo'?18:1.6).applyMatrix4(earth.matrixWorld),kind});});}
    if(mode==='orbit'){out.push({text:tr('550 km 低轨壳层'),pos:new T.Vector3(0,(R_EARTH+SPEC.altitude)*KM*1.02,0).applyMatrix4(earth.matrixWorld),kind:'leo'});if(pose.geo>.5)out.push({text:tr('35,786 km 地球同步轨道'),pos:new T.Vector3(geoR,0,0).applyAxisAngle(new T.Vector3(0,1,0),-.6).applyMatrix4(earth.matrixWorld),kind:'geo'});}
    return out;
  }
  return {root,earth,update,setResolution,signalFrame,anchors,stats:{satellites:N,routes:Object.keys(routes).length},up:up0,along:along0};
}
