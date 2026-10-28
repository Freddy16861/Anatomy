import * as T from 'three';
import {canvasTex} from './geo.js';
const P=o=>new T.MeshPhysicalMaterial(o),S=o=>new T.MeshStandardMaterial(o);
// Glossy parts tag how much of the studio environment they reflect; world.js binds the map.
const env=(m,k)=>{m.userData.env=k;return m;};

// Brushed aluminium: fine horizontal streaks (Cardiohelp housing per the product photos).
function brushed(){return canvasTex(512,512,(x,w,h)=>{x.fillStyle='#c9cdd1';x.fillRect(0,0,w,h);let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<1400;i++){const y=r()*h,l=40+r()*240;x.strokeStyle=`rgba(${r()<.5?255:120},${r()<.5?255:125},${r()<.5?255:130},${.05+r()*.08})`;x.lineWidth=.6+r();x.beginPath();x.moveTo(r()*w,y);x.lineTo(r()*w+l,y);x.stroke();}},true);}
export function textTex(lines,{w=512,h=256,bg=null,color='#1b2a6b',align='left'}={}){return canvasTex(w,h,(x)=>{x.clearRect(0,0,w,h);if(bg){x.fillStyle=bg;x.fillRect(0,0,w,h);}
  for(const [text,font,px,py,c] of lines){x.fillStyle=c||color;x.font=font;x.textAlign=align;x.textBaseline='middle';x.fillText(text,px,py);}});}
function pcbTex(seed=7){return canvasTex(256,256,(x,w)=>{x.fillStyle='#16351f';x.fillRect(0,0,w,w);const r=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(seed);
  x.strokeStyle='#c7a35a';x.globalAlpha=.5;x.lineWidth=1.4;for(let i=0;i<70;i++){x.beginPath();let px=r()*w,py=r()*w;x.moveTo(px,py);for(let k=0;k<3;k++){r()<.5?px+=(r()-.5)*90:py+=(r()-.5)*90;x.lineTo(px,py);}x.stroke();}
  x.globalAlpha=1;x.fillStyle='#d4b36a';for(let i=0;i<120;i++){x.beginPath();x.arc(r()*w,r()*w,1.4,0,7);x.fill();}});}
function chipTex(label){return canvasTex(128,128,(x,w)=>{x.fillStyle='#17181b';x.fillRect(0,0,w,w);x.strokeStyle='#2c2e33';x.lineWidth=3;x.strokeRect(5,5,w-10,w-10);x.fillStyle='#8d9097';x.font='600 17px Inter,Arial';x.textAlign='center';x.fillText(label,w/2,w/2+6);});}
// Woven blanket / gown fabric.
function fabric(base,hi){return canvasTex(128,128,(x,w)=>{x.fillStyle=base;x.fillRect(0,0,w,w);x.fillStyle=hi;for(let i=0;i<w;i+=4){x.globalAlpha=.25;x.fillRect(i,0,1.5,w);x.fillRect(0,i,w,1.5);}},true);}

export function consoleMaterials(){
  const b=brushed();
  return {
    alu:env(P({map:b,color:0xffffff,metalness:.85,roughness:.34,clearcoat:.2}),.9),
    aluDark:env(S({color:0x8d9399,metalness:.9,roughness:.3}),.8),
    panel:env(P({color:0xeceef0,roughness:.45,clearcoat:.5}),.4),
    blue:env(P({color:0x24357f,roughness:.32,metalness:0,clearcoat:.7,clearcoatRoughness:.25}),.35),
    black:S({color:0x15171a,roughness:.5,metalness:.2}),
    socket:S({color:0x1d1f22,roughness:.35,metalness:.5}),
    socketRed:env(P({color:0xc8141e,roughness:.3,clearcoat:.8}),.3),
    glass:env(P({color:0x0b1220,roughness:.05,metalness:0,clearcoat:1}),.6),
    pcb:S({map:pcbTex(),roughness:.55,metalness:.25}),pcb2:S({map:pcbTex(41),roughness:.55,metalness:.25}),
    cpu:S({map:chipTex('CPU'),roughness:.35,metalness:.4}),dsp:S({map:chipTex('SAFETY'),roughness:.35,metalness:.4}),
    cell:S({color:0x2b2f35,roughness:.45,metalness:.3}),cellLabel:S({color:0x3a6a50,roughness:.5}),
    copper:S({color:0xb87333,roughness:.3,metalness:1}),steel:S({color:0xb8bec4,roughness:.25,metalness:1}),
    magnet:S({color:0x4c5157,roughness:.35,metalness:.8}),fan:S({color:0x232528,roughness:.6}),
    rubber:S({color:0x222326,roughness:.85}),
    led:S({color:0x9fe0a0,emissive:0x4cff6a,emissiveIntensity:1.2}),
    cart:env(P({color:0xd9dcdf,roughness:.35,metalness:.6,clearcoat:.3}),.6),cartDark:S({color:0x3a3e44,roughness:.5,metalness:.4}),
    heater:P({color:0xe9eaec,roughness:.45,clearcoat:.3}),flowTube:P({color:0xe6f6ff,transparent:true,opacity:.35,roughness:.05,depthWrite:false}),
    ball:S({color:0x2f9a46,roughness:.3}),gasTube:P({color:0x5fbf7a,roughness:.35,transparent:true,opacity:.85}),waterTube:P({color:0x8cc6e6,roughness:.3,transparent:true,opacity:.7}),
    logo:S({map:textTex([['MAQUET','600 64px Inter,Arial',256,64,'#25357d'],['CARDIOHELP','600 40px Inter,Arial',256,190,'#25357d']],{align:'center'}),transparent:true,depthWrite:false,roughness:.4}),
    side:S({map:textTex([['CARDIOHELP    MAQUET','500 46px Inter,Arial',30,128,'#4a5260']]),transparent:true,depthWrite:false,roughness:.4})
  };
}

export function moduleMaterials(){
  return {
    red:env(P({color:0xc90f17,roughness:.22,metalness:0,clearcoat:.9,clearcoatRoughness:.15}),.35),
    redDark:env(P({color:0x8f0a10,roughness:.3,clearcoat:.6}),.3),
    clear:env(P({color:0xeef6fb,roughness:.04,metalness:0,transparent:true,opacity:.2,clearcoat:1,depthWrite:false,side:T.DoubleSide}),.5),
    clearEdge:env(P({color:0xdfeaf2,roughness:.06,transparent:true,opacity:.42,clearcoat:1,depthWrite:false}),.4),
    fiber:S({color:0xf1eee6,roughness:.62,metalness:0}),
    hxFiber:S({color:0xdcc38c,roughness:.5,metalness:.1}),
    impeller:P({color:0xf4f3ee,roughness:.3,clearcoat:.5}),magnet:S({color:0x4c5157,roughness:.35,metalness:.8}),
    blue:P({color:0x2a8fd6,roughness:.35,clearcoat:.5}),white:P({color:0xf3f3f1,roughness:.4,clearcoat:.4}),yellow:P({color:0xf2c419,roughness:.35,clearcoat:.5}),
    probe:S({color:0x5d636a,roughness:.4,metalness:.5}),
    gasVol:S({color:0x61d68a,transparent:true,opacity:.28,depthWrite:false,roughness:.5}),waterVol:S({color:0x5aa8e6,transparent:true,opacity:.3,depthWrite:false}),
    label:S({map:textTex([['MAQUET','700 54px Inter,Arial',28,44,'#25357d'],['HLS MODULE','500 32px Inter,Arial',28,104,'#25357d'],['ADVANCED 7.0','500 32px Inter,Arial',28,144,'#25357d'],['Heart-Lung Support','500 22px Inter,Arial',28,206,'#ffffff']],{bg:'#f4f4f2'}),roughness:.4}),
    stripe:S({color:0x22408f,roughness:.4}),
    bloodV:S({color:0x4a0a14,roughness:.35,emissive:0x1a0206,emissiveIntensity:.4}),bloodA:S({color:0xc4131e,roughness:.3,emissive:0x400306,emissiveIntensity:.5})
  };
}

export function bodyMaterials(){
  return {
    skin:env(P({color:0xd9b8a0,roughness:.55,clearcoat:.12,sheen:.35,sheenColor:new T.Color(0xffd8c2),transparent:true,opacity:1}),.25),
    gown:S({map:fabric('#8fb2c2','#c9dde6'),roughness:.9,transparent:true,opacity:1}),
    blanket:S({map:fabric('#e8ecee','#ffffff'),roughness:.95,transparent:true,opacity:1}),
    hair:S({color:0x3a2c24,roughness:.9,transparent:true,opacity:1}),
    vein:P({color:0x3f4f9e,roughness:.35,clearcoat:.4,transparent:true,opacity:.85}),
    artery:P({color:0xc23a3f,roughness:.35,clearcoat:.4,transparent:true,opacity:.85}),
    heart:P({color:0xa2333b,roughness:.45,clearcoat:.4,transparent:true,opacity:.5,depthWrite:false}),
    atrium:P({color:0x55407e,roughness:.4,clearcoat:.4,transparent:true,opacity:.9}),
    lung:P({color:0xe49ea1,roughness:.6,transparent:true,opacity:.3,depthWrite:false}),
    mattress:P({color:0xdde4e7,roughness:.8}),sheet:S({map:fabric('#f3f5f6','#ffffff'),roughness:.95}),pillow:P({color:0xf5f7f8,roughness:.9}),
    frame:env(P({color:0xbfc5ca,roughness:.35,metalness:.7,clearcoat:.3}),.6),bedDark:S({color:0x40454b,roughness:.5,metalness:.3}),
    cannula:P({color:0xeef3f4,roughness:.2,transparent:true,opacity:.55,clearcoat:1,depthWrite:false}),
    coil:S({color:0xaab2b8,roughness:.3,metalness:.9}),tipBlue:P({color:0x2f6fd6,roughness:.3,clearcoat:.6}),tipRed:P({color:0xd2323a,roughness:.3,clearcoat:.6}),
    connector:P({color:0xf0f0ec,roughness:.3,clearcoat:.6}),clamp:S({color:0x2b2f33,roughness:.5,metalness:.3}),
    dressing:P({color:0xf7f7f2,roughness:.7,transparent:true,opacity:.92}),
    needle:S({color:0xdfe4e8,roughness:.15,metalness:1}),wire:S({color:0x9aa3aa,roughness:.25,metalness:1}),dilator:P({color:0xf2f2ea,roughness:.3,clearcoat:.5}),
    probe:P({color:0x2d3238,roughness:.4,clearcoat:.5}),gel:S({color:0x9fd8ff,transparent:true,opacity:.5,depthWrite:false}),
    tube:env(P({color:0xeef6f8,roughness:.05,transparent:true,opacity:.28,clearcoat:1,depthWrite:false}),.5),
    bloodV:S({color:0x4a0a14,roughness:.35,emissive:0x1a0206,emissiveIntensity:.4}),bloodA:S({color:0xc4131e,roughness:.3,emissive:0x400306,emissiveIntensity:.5})
  };
}
// Saturation → blood colour (dark venous at 60 % to bright arterial at 100 %).
const DARK=new T.Color(0x3c0610),BRIGHT=new T.Color(0xe0141f);
export function satColor(S,out=new T.Color()){return out.copy(DARK).lerp(BRIGHT,Math.max(0,Math.min(1,(S-.6)/.4)));}
