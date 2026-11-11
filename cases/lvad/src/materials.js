import * as T from 'three';
import {canvasTex} from './geo.js';
const P=o=>new T.MeshPhysicalMaterial(o),S=o=>new T.MeshStandardMaterial(o);
// Glossy parts tag how much of the studio environment they reflect; world.js binds the map.
const env=(m,k)=>{m.userData.env=k;return m;};
const rng=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;

// Bead-blasted / sintered titanium: fine speckle (the inflow cannula's sintered microspheres per HeartMate literature).
function sinter(){return canvasTex(256,256,(x,w)=>{x.fillStyle='#9fa4a8';x.fillRect(0,0,w,w);const r=rng(5);for(let i=0;i<5200;i++){const v=110+r()*110|0;x.fillStyle=`rgb(${v},${v+3},${v+6})`;x.beginPath();x.arc(r()*w,r()*w,.7+r()*1.3,0,7);x.fill();}},true);}
// Woven polyester graft with circumferential crimp.
function weave(){return canvasTex(256,256,(x,w)=>{x.fillStyle='#ece6d8';x.fillRect(0,0,w,w);for(let i=0;i<w;i+=8){x.fillStyle='#d7cfbd';x.fillRect(0,i,w,3);}x.globalAlpha=.3;x.fillStyle='#fff';for(let i=0;i<w;i+=3)x.fillRect(i,0,1,w);},true);}
// Heart muscle: dark red with faint fibre streaks and fat specks.
function muscle(){return canvasTex(512,512,(x,w)=>{x.fillStyle='#8f2f2c';x.fillRect(0,0,w,w);const r=rng(17);for(let i=0;i<900;i++){x.strokeStyle=`rgba(${r()<.5?60:170},${r()<.5?14:52},${r()<.5?18:46},${.08+r()*.1})`;x.lineWidth=1+r()*2;const y=r()*w;x.beginPath();x.moveTo(r()*w,y);x.lineTo(r()*w,y+(r()-.5)*60);x.stroke();}
  for(let i=0;i<60;i++){x.fillStyle=`rgba(232,198,120,${.08+r()*.15})`;x.beginPath();x.ellipse(r()*w,r()*w,8+r()*30,4+r()*10,r()*3,0,7);x.fill();}},true);}
function velour(){return canvasTex(128,128,(x,w)=>{x.fillStyle='#e9e6df';x.fillRect(0,0,w,w);const r=rng(9);for(let i=0;i<2400;i++){x.fillStyle=`rgba(${r()<.5?255:180},${r()<.5?250:176},${r()<.5?240:168},.35)`;x.fillRect(r()*w,r()*w,1,1);}},true);}
// Rotor magnet: alternating pole bands (示意) on nickel plating.
function poles(){return canvasTex(256,64,(x,w,h)=>{for(let i=0;i<4;i++){x.fillStyle=i%2?'#5a6068':'#7d848c';x.fillRect(i*w/4,0,w/4,h);}x.fillStyle='#ffffff22';x.fillRect(0,h*.45,w,h*.1);});}
export function textTex(lines,{w=512,h=256,bg=null,color='#1b2a6b',align='left'}={}){return canvasTex(w,h,(x)=>{x.clearRect(0,0,w,h);if(bg){x.fillStyle=bg;x.fillRect(0,0,w,h);}
  for(const [text,font,px,py,c] of lines){x.fillStyle=c||color;x.font=font;x.textAlign=align;x.textBaseline='middle';x.fillText(text,px,py);}});}

export function pumpMaterials(){
  return {
    ti:env(P({color:0xc4c8cc,metalness:1,roughness:.24,clearcoat:.3}),1),
    tiDark:env(S({color:0x8c9196,metalness:1,roughness:.32}),.9),
    tiInner:S({color:0x9ea3a8,metalness:.9,roughness:.4,side:T.DoubleSide}),
    sinter:env(S({map:sinter(),color:0xffffff,metalness:.85,roughness:.62}),.6),
    felt:S({color:0xe9e7e1,roughness:.95}),
    magnet:env(S({map:poles(),color:0xffffff,metalness:.8,roughness:.3}),.8),
    blade:env(P({color:0xb9bec3,metalness:1,roughness:.22,clearcoat:.4}),1),
    iron:S({color:0x4a4f55,metalness:.8,roughness:.45}),
    copper:env(S({color:0xc27a3e,metalness:1,roughness:.3}),.8),
    sensor:S({color:0x2f6f7a,metalness:.4,roughness:.4}),
    graft:S({map:weave(),color:0xffffff,roughness:.85,transparent:true,opacity:1}),
    relief:P({color:0xe8ecee,roughness:.35,clearcoat:.6,transparent:true,opacity:.92}),
    cable:S({color:0x2a2c30,roughness:.55}),velour:S({map:velour(),roughness:1}),boot:S({color:0x3b3e44,roughness:.6}),
    gap:S({color:0x5fe0ff,emissive:0x38c8ff,emissiveIntensity:1.4,transparent:true,opacity:.0,depthWrite:false}),
    blood:S({color:0xb0141f,roughness:.35,emissive:0x400306,emissiveIntensity:.5})
  };
}
export function heartMaterials(){
  return {
    muscle:env(P({map:muscle(),color:0xffffff,roughness:.42,clearcoat:.55,clearcoatRoughness:.3,sheen:.3,sheenColor:new T.Color(0xff9a8a),transparent:true,opacity:1}),.35),
    aorta:env(P({color:0xe2c6ad,roughness:.45,clearcoat:.4,transparent:true,opacity:1}),.3),
    pa:env(P({color:0x9c6a86,roughness:.45,clearcoat:.4,transparent:true,opacity:1}),.3),
    artery:P({color:0xd23a2e,roughness:.35,clearcoat:.5,transparent:true,opacity:1}),
    vein:P({color:0x4b4f8a,roughness:.35,clearcoat:.5,transparent:true,opacity:1}),
    fat:P({color:0xe8c97c,roughness:.6,clearcoat:.2,transparent:true,opacity:1}),
    blood:S({color:0x9c1220,roughness:.35,emissive:0x300306,emissiveIntensity:.5})
  };
}
export function bodyMaterials(){
  return {
    skin:env(P({color:0xd8b49c,roughness:.55,clearcoat:.12,sheen:.35,sheenColor:new T.Color(0xffd8c2),transparent:true,opacity:1}),.25),
    bone:P({color:0xeee6d6,roughness:.55,transparent:true,opacity:.24,depthWrite:false}),
    lung:P({color:0xe4a0a3,roughness:.6,transparent:true,opacity:.22,depthWrite:false}),
    diaphragm:P({color:0xc77f74,roughness:.6,transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide}),
    belt:S({color:0x2a2724,roughness:.7}),strap:S({color:0x3b4a5a,roughness:.8}),holster:S({color:0x2f3a46,roughness:.75}),
    shirt:S({color:0x6f8ea3,roughness:.9,transparent:true,opacity:1}),
    ctrl:env(P({color:0xe9ebed,roughness:.35,clearcoat:.6}),.4),ctrlDark:S({color:0x2b2f35,roughness:.5}),
    screen:S({color:0xffffff,roughness:.2,emissive:0xffffff,emissiveIntensity:.0}),
    battery:env(P({color:0x3d434b,roughness:.4,clearcoat:.5}),.3),batteryCap:S({color:0xc9ced3,roughness:.35,metalness:.6}),
    ledOn:S({color:0x7dffa0,emissive:0x3dff6a,emissiveIntensity:1.4}),ledOff:S({color:0x2d3a33,roughness:.5}),
    cableW:S({color:0xe9e9e6,roughness:.5}),cableK:S({color:0x1e2024,roughness:.5}),cableD:S({color:0x2a2c30,roughness:.55}),
    dressing:P({color:0xf7f7f2,roughness:.7,transparent:true,opacity:.92}),anchor:S({color:0xe7e2d8,roughness:.6}),
    power:S({color:0xffd27a,emissive:0xffb43a,emissiveIntensity:1.2})
  };
}
// Saturation-free blood colour scale for particles: dark in the LV, bright in the aorta (purely visual).
const DARK=new T.Color(0x8a0f1a),BRIGHT=new T.Color(0xff3a3a);
export function bloodColor(k,out=new T.Color()){return out.copy(DARK).lerp(BRIGHT,Math.max(0,Math.min(1,k)));}
