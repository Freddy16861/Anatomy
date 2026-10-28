import { tr } from './i18n.js';
import * as T from 'three';
import {innerRadius,GEOM,clamp} from './data.js';
// Particle streams for the full-flow cycle. Paths are drawn on the section plane (engine-local
// coordinates); each stream belongs to one cycle phase and fades in when that phase is reached.
// Routing of the coolant and hot-gas paths is the page's interpretation of the public layout.
export const STREAMS={lox:{color:0x58a6ff,label:tr('液氧')},ch4:{color:0xffb347,label:tr('甲烷')},ox:{color:0xff5a3c,label:tr('富氧燃气')},fuel:{color:0xffe066,label:tr('富燃燃气')},hot:{color:0xd9d0ff,label:tr('主燃烧')}};
const Z=.03;
const mirror=path=>path.map(([x,y,z])=>[-x,y,z]);
const regen=(sx,y0,y1)=>Array.from({length:14},(_,i)=>{const y=y0+(y1-y0)*i/13;return [sx*(innerRadius(y)+.02),y,Z];});
function lanes(y0,y1,extend=0){const out=[];for(const k of [-.75,-.4,0,.4,.75]){const pts=[];for(let i=0;i<=16;i++){const y=y0+(y1-y0)*i/16;pts.push([k*innerRadius(Math.max(0,y)),y,Z]);}if(extend)pts.push([k*innerRadius(0)*1.25,-extend,Z]);out.push(pts);}return out;}
export const PATHS=[
  // phase 0: propellants into the pumps
  {stream:'lox',phase:0,n:40,speed:.55,pts:[[0,3.28,Z],[0,2.74,Z],[.07,2.67,Z],[.2,2.63,Z],[.22,2.56,Z],[.13,2.5,Z]]},
  {stream:'lox',phase:0,n:40,speed:.55,pts:mirror([[0,3.28,Z],[0,2.74,Z],[.07,2.67,Z],[.2,2.63,Z],[.22,2.56,Z],[.13,2.5,Z]])},
  {stream:'ch4',phase:0,n:24,speed:.5,pts:[[.47,2.82,Z],[.47,2.55,Z],[.53,2.49,Z],[.62,2.47,Z]]},
  // phase 1: methane down the duct, into the regen manifold and through the walls
  {stream:'ch4',phase:1,n:36,speed:.6,pts:[[.62,2.47,.06],[.69,2.42,.2],[.63,2.25,.3],[.42,2.0,.32],[.3,1.8,.29],[.2,1.68,.26],[.12,1.64,.255]]},
  {stream:'ch4',phase:1,n:34,speed:.45,pts:regen(1,1.63,.03)},{stream:'ch4',phase:1,n:34,speed:.45,pts:regen(-1,1.63,.03)},
  {stream:'ch4',phase:1,n:14,speed:.4,pts:regen(1,1.63,2.05)},{stream:'ch4',phase:1,n:14,speed:.4,pts:regen(-1,1.63,2.05)},
  // phase 2: each preburner gets a little of the other propellant; warm methane feeds the fuel side
  {stream:'ch4',phase:2,n:26,speed:.5,pts:[[.3,1.47,Z],[.44,1.48,Z],[.5,1.56,Z],[.5,1.75,Z],[.5,1.95,Z]]},
  {stream:'lox',phase:2,n:16,speed:.5,pts:[[.2,2.62,Z],[.3,2.58,Z],[.38,2.42,Z],[.43,2.2,Z],[.48,2.02,Z]]},
  {stream:'ch4',phase:2,n:12,speed:.45,pts:[[.4,2.5,Z],[.3,2.52,Z],[.16,2.5,Z]]},
  // phase 3: hot gas through the turbines
  {stream:'ox',phase:3,n:30,speed:.45,pts:[[.13,2.5,Z],[.16,2.42,Z],[.15,2.35,Z],[.12,2.24,Z],[.08,2.13,Z]]},
  {stream:'ox',phase:3,n:30,speed:.45,pts:mirror([[.13,2.5,Z],[.16,2.42,Z],[.15,2.35,Z],[.12,2.24,Z],[.08,2.13,Z]])},
  {stream:'fuel',phase:3,n:40,speed:.5,pts:[[.5,1.7,Z],[.5,2.05,Z],[.47,2.24,Z],[.47,2.33,Z],[.4,2.22,Z],[.25,2.17,Z],[.05,2.13,Z],[-.2,2.15,Z],[-.32,2.13,Z]]},
  // phase 4–5: the two gases meet in the chamber and leave through the nozzle
  ...lanes(2.07,GEOM.yThroat).map(pts=>({stream:'hot',phase:4,n:18,speed:.9,pts})),
  ...lanes(GEOM.yThroat,0,.9).map(pts=>({stream:'hot',phase:5,n:28,speed:1.4,pts}))
];
export function createFlows(){
  const group=new T.Group(),dot=new T.CanvasTexture((()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.4,'rgba(255,255,255,.7)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return c;})());
  const items=PATHS.map(P=>{
    const curve=new T.CatmullRomCurve3(P.pts.map(p=>new T.Vector3(...p)),false,'centripetal'),pos=new Float32Array(P.n*3);
    const mat=new T.PointsMaterial({color:STREAMS[P.stream].color,map:dot,size:P.stream==='hot'?.15:.12,transparent:true,opacity:0,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,sizeAttenuation:true});
    const pts=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(pos,3)),mat);pts.renderOrder=6;pts.frustumCulled=false;group.add(pts);
    // faint guide line under the particles
    const line=new T.Line(new T.BufferGeometry().setFromPoints(curve.getPoints(60)),new T.LineBasicMaterial({color:STREAMS[P.stream].color,transparent:true,opacity:0,depthTest:false}));line.renderOrder=5;group.add(line);
    return {...P,curve,len:curve.getLength(),pos,pts,line};
  });
  const tmp=new T.Vector3();
  return {group,items,update(reveal,time,throttle=1){
    group.visible=!!reveal;if(!reveal)return;
    for(const it of items){const k=clamp(reveal[it.phase]??0);it.pts.material.opacity=k*.95;it.line.material.opacity=k*.45;it.pts.visible=it.line.visible=k>.01;if(!it.pts.visible)continue;
      const v=it.speed*(.4+.6*throttle)/it.len;
      for(let i=0;i<it.n;i++){const u=((i/it.n)+time*v)%1;it.curve.getPointAt(u,tmp);it.pos[i*3]=tmp.x;it.pos[i*3+1]=tmp.y;it.pos[i*3+2]=tmp.z;}
      it.pts.geometry.attributes.position.needsUpdate=true;}
  }};
}
