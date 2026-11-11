import * as T from 'three';
import {canvasTex} from './geo.js';
const S=o=>new T.MeshStandardMaterial(o),P=o=>new T.MeshPhysicalMaterial(o);
const rng=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
// Shared section plane: the half-cut views remove everything on the +z side of the plane (missiles, canisters).
export const CUT={plane:new T.Plane(new T.Vector3(0,0,-1),1e5),on:{value:0}};
export function setCut(z){CUT.plane.constant=z===null?1e5:z;CUT.on.value=z===null?0:1;}

// NATO three-colour camouflage (green / brown / black, as on the Dutch and US Army vehicles in the reference photos),
// drawn in world space so neighbouring panels share the pattern. Pattern shapes are illustrative.
function camo(mat,scale=.23){mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 vWp;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader='varying vec3 vWp;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  { vec3 p=vWp*${scale.toFixed(3)}; float a=sin(p.x*1.3+sin(p.y*1.7+p.z*.9)*1.6)+sin(p.z*1.1-p.y*.8+sin(p.x*.7)*1.9)+.6*sin((p.x+p.z)*2.3+p.y*1.4);
    float b=sin(p.x*2.1-p.z*1.7+sin(p.y*2.3)*1.2)+sin(p.y*1.9+p.z*2.4)*.8;
    vec3 green=vec3(.075,.092,.045),brown=vec3(.105,.075,.042),black=vec3(.026,.027,.024);
    vec3 c=green; if(a>.9)c=brown; if(b>1.15)c=black; diffuseColor.rgb*=c; }`);};
  mat.customProgramCacheKey=()=>'pat-camo';return mat;}
// A material that also shows a hatched section cap on back faces when the cut is on.
function cap(mat){const prev=mat.onBeforeCompile;mat.side=T.DoubleSide;mat.clippingPlanes=[CUT.plane];mat.onBeforeCompile=(s,r)=>{if(prev)prev(s,r);s.uniforms.uCut=CUT.on;
  s.fragmentShader='uniform float uCut;\n'+s.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\n if(!gl_FrontFacing&&uCut>.5){float h=step(.78,fract((gl_FragCoord.x+gl_FragCoord.y)*.09));gl_FragColor.rgb=mix(vec3(.17,.18,.18),vec3(.85,.46,.24),h);}');};
  const key=mat.customProgramCacheKey?.();mat.customProgramCacheKey=()=>(key||'')+'-cap';return mat;}

function grass(){return canvasTex(512,512,(x,w)=>{x.fillStyle='#5f6640';x.fillRect(0,0,w,w);const r=rng(11);
  for(let i=0;i<9000;i++){const g=70+r()*60|0;x.fillStyle=`rgba(${g-10+r()*30|0},${g+18|0},${40+r()*30|0},${.25+r()*.4})`;x.fillRect(r()*w,r()*w,1+r()*2,1+r()*3);}
  for(let i=0;i<40;i++){x.fillStyle=`rgba(120,108,80,${.12+r()*.15})`;x.beginPath();x.ellipse(r()*w,r()*w,10+r()*60,6+r()*30,r()*3,0,7);x.fill();}},true);}
function tread(){return canvasTex(64,256,(x,w,h)=>{x.fillStyle='#1b1b1a';x.fillRect(0,0,w,h);x.fillStyle='#2d2d2b';for(let i=0;i<h;i+=16){x.save();x.translate(w/2,i);x.rotate(.5);x.fillRect(-w*.6,-3,w*.55,6);x.restore();x.save();x.translate(w/2,i+8);x.rotate(-.5);x.fillRect(w*.05,-3,w*.55,6);x.restore();}},true);}
// Radar face: thousands of element dots on the main aperture (count is illustrative: one dot ≈ several elements).
function elements(){return canvasTex(1024,1024,(x,w)=>{x.fillStyle='#4a5236';x.fillRect(0,0,w,w);const n=78,c=w/2,R=w/2-6;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const px=(i+.5+(j%2)*.5)/n*w,py=(j+.5)/n*w;if(Math.hypot(px-c,py-c)>R-6)continue;x.fillStyle='#2c3121';x.beginPath();x.arc(px,py,3.2,0,7);x.fill();x.fillStyle='#69714f';x.fillRect(px-1,py-1,2,2);}
  x.strokeStyle='#2a2f20';x.lineWidth=10;x.beginPath();x.arc(c,c,R-2,0,7);x.stroke();});}
function stencil(){return canvasTex(512,128,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle='#d9d4bf';x.font='bold 54px monospace';x.fillText('U.S. ARMY',18,80);x.fillStyle='#f0c43a';x.fillRect(w-120,30,60,60);x.fillStyle='#222';x.font='bold 28px monospace';x.fillText('1.1',w-110,72);});}
function ground(){return canvasTex(256,256,(x,w)=>{x.fillStyle='#7a7356';x.fillRect(0,0,w,w);const r=rng(4);for(let i=0;i<2500;i++){const v=100+r()*50|0;x.fillStyle=`rgba(${v},${v-6},${v-30},.5)`;x.fillRect(r()*w,r()*w,2,2);}},true);}
export function textTex(lines,{w=512,h=128,bg=null,color='#1e1e1e'}={}){return canvasTex(w,h,(x)=>{x.clearRect(0,0,w,h);if(bg){x.fillStyle=bg;x.fillRect(0,0,w,h);}for(const [t,font,px,py,c] of lines){x.fillStyle=c||color;x.font=font;x.textBaseline='middle';x.fillText(t,px,py);}});}

let M=null;
export function materials(){if(M)return M;
  const camoM=camo(S({color:0xffffff,roughness:.82,metalness:.08}));
  M={
    camo:camoM,
    green:S({color:0x3a4224,roughness:.8,metalness:.1}),greenDark:S({color:0x262b18,roughness:.8,metalness:.1}),
    canvas:S({color:0x5d6036,roughness:1}),olive:S({color:0x565b37,roughness:.85}),
    steel:S({color:0x8b8f8c,roughness:.45,metalness:.8}),darkSteel:S({color:0x3a3d3c,roughness:.55,metalness:.7}),black:S({color:0x161716,roughness:.7}),
    rubber:S({map:tread(),color:0xffffff,roughness:.92}),hub:S({color:0x3d4428,roughness:.7,metalness:.3}),
    glass:P({color:0x2b3b44,roughness:.08,metalness:.2,transparent:true,opacity:.75}),lamp:S({color:0xffe6a8,emissive:0xffc860,emissiveIntensity:.4}),red:S({color:0xb0281e,roughness:.5}),
    face:S({map:elements(),roughness:.7}),faceRim:S({color:0x3f4630,roughness:.75}),tvm:S({color:0x5b6544,roughness:.6}),iff:S({color:0x434a32,roughness:.7}),
    stencil:S({map:stencil(),transparent:true,roughness:.8}),
    can:S({color:0x3d4426,roughness:.8,metalness:.1}),canEnd:S({color:0x2c311c,roughness:.85}),canCover:S({color:0x585d3a,roughness:.9}),
    // interceptors: white body, off-white radome, yellow (explosive) and brown (rocket motor) bands per US ordnance colour code
    msl:cap(S({color:0xeeebe2,roughness:.45,metalness:.05})),radome:cap(S({color:0xd9cfb6,roughness:.55})),mslDark:cap(S({color:0x3a3b3a,roughness:.5,metalness:.3})),
    band:cap(S({color:0xe0b32a,roughness:.5})),brown:cap(S({color:0x6b4a2c,roughness:.6})),
    grain:cap(S({color:0x8a7f6a,roughness:.9})),case:cap(S({color:0x9da3a6,roughness:.4,metalness:.7})),pcb:cap(S({color:0x24603a,roughness:.6})),
    copper:cap(S({color:0xc07a40,roughness:.35,metalness:.9})),frag:cap(S({color:0x5c5e60,roughness:.4,metalness:.8})),tungsten:cap(S({color:0x8d9399,roughness:.3,metalness:.95})),
    seeker:cap(S({color:0xb98c4c,roughness:.3,metalness:.85})),acm:cap(S({color:0x55595c,roughness:.4,metalness:.7})),fin:cap(S({color:0xe4e1d8,roughness:.5,metalness:.05})),
    // threats (示意 colours)
    scud:S({color:0x626b4c,roughness:.7}),scudNose:S({color:0x3d4231,roughness:.6}),grey:S({color:0x8e959b,roughness:.55,metalness:.4}),droneM:S({color:0xb7b6ae,roughness:.7}),
    grass:S({map:grass(),color:0xffffff,roughness:1}),dirt:S({map:ground(),color:0xffffff,roughness:1}),hill:S({color:0x5f6447,roughness:1,flatShading:true}),
    plinth:S({color:0x2a3033,roughness:.7}),floor:S({color:0x1d2326,roughness:.9}),person:S({color:0x5a6b78,roughness:.8}),
    // effects
    flame:new T.MeshBasicMaterial({color:0xffd27a,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}),
    smoke:new T.MeshStandardMaterial({color:0xe9e6df,roughness:1,transparent:true,opacity:.55,depthWrite:false}),
    beam:new T.MeshBasicMaterial({color:0x7fd4ff,transparent:true,opacity:.1,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}),
    gate:new T.MeshBasicMaterial({color:0x7fd4ff,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide}),
    gateBad:new T.MeshBasicMaterial({color:0xff7060,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide}),
    flash:new T.MeshBasicMaterial({color:0xfff1c2,transparent:true,opacity:1,blending:T.AdditiveBlending,depthWrite:false}),
    hl:new T.Color(0xff8a55)
  };
  // stencils / cut caps want shadows too
  return M;}
