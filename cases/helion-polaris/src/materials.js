import * as T from 'three';
import {canvasTex} from './geo.js';
const rng=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
// Section plane along the machine axis: the half facing the default camera (+z) is removed.
export const CUT={plane:new T.Plane(new T.Vector3(0,0,-1),1e4),on:{value:0}};
export function setCut(on,z=0){CUT.plane.constant=on?z:1e4;CUT.on.value=on?1:0;}
const BASE={
  kapton:{color:0xc8741a,roughness:.28,metalness:.35},copper:{color:0xc98352,metalness:.95,roughness:.28},
  pad:{color:0xe9e2d6,roughness:.6},g10:{color:0xa9bd9a,roughness:.55},g10d:{color:0x8fa687,roughness:.6},
  steel:{color:0xb4babd,metalness:.88,roughness:.3},brushed:{color:0xc9cdcf,metalness:.85,roughness:.36},dark:{color:0x33383b,metalness:.55,roughness:.5},
  black:{color:0x15171a,roughness:.55,metalness:.1},white:{color:0xe8e8e4,roughness:.5},frame:{color:0x5d6b74,metalness:.4,roughness:.5},
  red:{color:0xb8321f,roughness:.45},blue:{color:0x2b62b5,roughness:.45},yellow:{color:0xe3b021,roughness:.5},orange:{color:0xd8571c,roughness:.6},
  ceramic:{color:0xf0e8da,roughness:.4},tungsten:{color:0x55595d,metalness:.8,roughness:.4},graphite:{color:0x222527,roughness:.7}};
const store=new Map();
const hex=c=>{const k=new T.Color(c);return `vec3(${k.r.toFixed(3)},${k.g.toFixed(3)},${k.b.toFixed(3)})`;};
// One material per (colour, system) pair, so a selected system can glow without touching the others. Clipped, with a hatched cap.
export function mat(key,sys='',clip=true){const id=key+'|'+sys+'|'+clip;if(store.has(id))return store.get(id).m;
  const m=new T.MeshStandardMaterial({...BASE[key]});
  if(clip){m.side=T.DoubleSide;m.clippingPlanes=[CUT.plane];m.clipShadows=true;const c=hex(BASE[key].color);
    m.onBeforeCompile=s=>{s.uniforms.uCut=CUT.on;s.fragmentShader='uniform float uCut;\n'+s.fragmentShader.replace('#include <dithering_fragment>',`#include <dithering_fragment>
      if(!gl_FrontFacing&&uCut>.5){float h=step(.72,fract((gl_FragCoord.x+gl_FragCoord.y)*.11));vec3 b=${c}*.62+.12;gl_FragColor.rgb=mix(b,b*.45,h);}`);};
    m.customProgramCacheKey=()=>'hel-cap-'+key;}
  store.set(id,{m,sys});return m;}
export function highlight(sel){for(const {m,sys} of store.values()){if(!m.emissive)continue;const on=sel&&sys===sel;m.emissive.setHex(on?0xff6a30:0);m.emissiveIntensity=on?.3:1;}}
export const add=(color,opacity=1,clip=false)=>new T.MeshBasicMaterial({color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,clippingPlanes:clip?[CUT.plane]:[]});

export function puff(){return canvasTex(128,128,(c,w)=>{const g=c.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.55)');g.addColorStop(.6,'rgba(255,255,255,.12)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,w);});}
export function concrete(seed=5,base=[150,152,150]){return canvasTex(512,512,(x,w)=>{x.fillStyle=`rgb(${base})`;x.fillRect(0,0,w,w);const r=rng(seed);for(let i=0;i<5000;i++){const d=(r()-.5)*26|0;x.fillStyle=`rgba(${base[0]+d},${base[1]+d},${base[2]+d},.5)`;x.fillRect(r()*w,r()*w,1+r()*3,1+r()*3);}
  for(let i=0;i<14;i++){x.strokeStyle='rgba(90,92,92,.12)';x.lineWidth=1+r()*2;x.beginPath();x.moveTo(r()*w,r()*w);x.lineTo(r()*w,r()*w);x.stroke();}},true);}
// Dark grey shielding blocks with fine joints (seen behind the crane in the reference photo).
export function blocks(){return canvasTex(512,512,(x,w)=>{x.fillStyle='#4c5054';x.fillRect(0,0,w,w);const r=rng(9);for(let j=0;j<8;j++)for(let i=-1;i<4;i++){const v=66+r()*16|0;x.fillStyle=`rgb(${v},${v+3},${v+6})`;x.fillRect(i*128+(j%2)*64+1,j*64+1,126,62);}
  for(let i=0;i<1800;i++){x.fillStyle=`rgba(${r()>.5?110:30},${r()>.5?112:32},115,.12)`;x.fillRect(r()*w,r()*w,2,2);}},true);}
export function grating(){return canvasTex(64,64,(x,w)=>{x.clearRect(0,0,w,w);x.fillStyle='#8a8f91';for(let i=0;i<4;i++){x.fillRect(i*16,0,3,w);x.fillRect(0,i*16,w,2);}},true);}
