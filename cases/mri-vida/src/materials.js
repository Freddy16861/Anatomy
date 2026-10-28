import * as T from 'three';
import {canvasTex} from './geo.js';
const P=o=>new T.MeshPhysicalMaterial(o),S=o=>new T.MeshStandardMaterial(o);
// Glossy parts tag how much of the studio environment they reflect; world.js binds the map.
const env=(m,k)=>{m.userData.env=k;return m;};
const rnd=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;

export function textTex(lines,{w=512,h=256,bg=null,color='#1b2a6b',align='left'}={}){return canvasTex(w,h,(x)=>{x.clearRect(0,0,w,h);if(bg){x.fillStyle=bg;x.fillRect(0,0,w,h);}
  for(const [text,font,px,py,c] of lines){x.fillStyle=c||color;x.font=font;x.textAlign=align;x.textBaseline='middle';x.fillText(text,px,py);}});}
// Brushed stainless steel (vacuum and helium vessels).
function brushed(base='#b9bec3',seed=11){return canvasTex(512,512,(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);const r=rnd(seed);
  for(let i=0;i<1600;i++){const y=r()*h,l=40+r()*260;x.strokeStyle=`rgba(${r()<.5?255:90},${r()<.5?255:95},${r()<.5?255:100},${.04+r()*.07})`;x.lineWidth=.5+r();x.beginPath();x.moveTo(r()*w,y);x.lineTo(r()*w+l,y);x.stroke();}},true);}
// Multi-layer insulation: crinkled aluminised film.
function mli(){return canvasTex(256,256,(x,w)=>{x.fillStyle='#c7c9c4';x.fillRect(0,0,w,w);const r=rnd(5);for(let i=0;i<500;i++){const px=r()*w,py=r()*w,s=6+r()*22;x.fillStyle=`rgba(${r()<.5?255:120},${r()<.5?250:118},${r()<.5?235:110},${.12+r()*.18})`;x.beginPath();x.moveTo(px,py);x.lineTo(px+s,py+r()*s*.4);x.lineTo(px+r()*s*.6,py+s);x.fill();}
  x.strokeStyle='rgba(80,80,70,.25)';for(let i=0;i<w;i+=32){x.beginPath();x.moveTo(0,i);x.lineTo(w,i);x.stroke();}},true);}
// Superconducting winding: copper-coloured turns with dark insulation lines.
function winding(){return canvasTex(64,256,(x,w,h)=>{x.fillStyle='#b8733b';x.fillRect(0,0,w,h);for(let i=0;i<h;i+=4){x.fillStyle=i%8?'#8d5427':'#d08a4d';x.fillRect(0,i,w,2);}},true);}
// Fibreglass (gradient epoxy, RF former).
function glass(base,hi,seed=3){return canvasTex(256,256,(x,w)=>{x.fillStyle=base;x.fillRect(0,0,w,w);const r=rnd(seed);x.strokeStyle=hi;x.globalAlpha=.18;for(let i=0;i<120;i++){x.beginPath();const y=r()*w;x.moveTo(0,y);x.bezierCurveTo(w/3,y+r()*8-4,w*2/3,y+r()*8-4,w,y);x.stroke();}},true);}
// Touch display UI (Select&GO): body outline, a list and buttons (示意).
export function displayTex(){return canvasTex(256,384,(x,w,h)=>{x.fillStyle='#0f1820';x.fillRect(0,0,w,h);x.fillStyle='#1c2a35';x.fillRect(0,0,w,34);x.fillStyle='#e6edf2';x.font='600 15px Inter,Arial';x.fillText('Patient',12,22);
  x.strokeStyle='#8fb3c9';x.lineWidth=3;x.beginPath();x.arc(64,90,16,0,7);x.stroke();x.beginPath();x.moveTo(64,106);x.lineTo(64,210);x.moveTo(40,130);x.lineTo(88,130);x.moveTo(64,210);x.lineTo(46,300);x.moveTo(64,210);x.lineTo(82,300);x.stroke();
  x.fillStyle='#f29a35';x.fillRect(44,72,40,40);x.globalAlpha=.25;x.fillRect(44,72,40,40);x.globalAlpha=1;
  for(let i=0;i<6;i++){x.fillStyle=i===1?'#2b6d93':'#203140';x.fillRect(128,52+i*44,114,36);x.fillStyle='#cfe0ea';x.font='12px Inter,Arial';x.fillText(['Head','Neck','Spine','Thorax','Abdomen','Knee'][i],138,74+i*44);}
  x.fillStyle='#2f8f5b';x.fillRect(12,h-50,w-24,38);x.fillStyle='#fff';x.font='600 16px Inter,Arial';x.fillText('GO',w/2-12,h-25);});}

export function scannerMaterials(){
  const steel=brushed();
  return {
    cover:env(P({color:0xf3f3f1,roughness:.32,metalness:0,clearcoat:.55,clearcoatRoughness:.3}),.45),
    coverSide:env(P({color:0xe4e6e6,roughness:.4,clearcoat:.4}),.35),
    coverDark:env(P({color:0xc9ccce,roughness:.5,clearcoat:.2}),.3),
    trim:env(P({color:0xd6d9db,roughness:.35,metalness:.3,clearcoat:.4}),.5),
    funnel:env(P({color:0xf7f7f5,roughness:.28,clearcoat:.6,side:T.DoubleSide}),.4),
    glow:S({color:0xffffff,emissive:0xf4f7ff,emissiveIntensity:.9,roughness:.6}),
    orange:P({color:0xec6602,roughness:.35,clearcoat:.5}),
    screen:S({map:displayTex(),emissive:0xffffff,emissiveMap:displayTex(),emissiveIntensity:.55,roughness:.2}),
    screenFrame:env(P({color:0x9aa2a8,roughness:.25,metalness:.6,clearcoat:.6}),.6),
    knob:env(P({color:0xdfe2e4,roughness:.3,metalness:.2,clearcoat:.7}),.5),
    knobDark:S({color:0x6c7378,roughness:.4,metalness:.4}),
    logo:S({map:textTex([['SIEMENS','700 72px Inter,Arial',256,74,'#009999'],['Healthineers','600 58px Inter,Arial',248,160,'#ec6602']],{align:'center'}),transparent:true,depthWrite:false,roughness:.4}),
    vidaLabel:S({map:textTex([['MAGNETOM Vida','600 60px Inter,Arial',40,96,'#ffffff'],['A BioMatrix System','400 30px Inter,Arial',40,190,'#ffffff']],{bg:'#ec6602'}),roughness:.4}),
    steel:env(P({map:steel,color:0xffffff,metalness:.9,roughness:.32,clearcoat:.15,side:T.DoubleSide}),.9),
    steelDark:env(S({color:0x8f959a,metalness:.9,roughness:.35,side:T.DoubleSide}),.8),
    alu:env(S({map:mli(),color:0xffffff,metalness:.75,roughness:.45,side:T.DoubleSide}),.8),
    heliumVessel:env(P({map:brushed('#a9b2ba',23),color:0xffffff,metalness:.9,roughness:.28,side:T.DoubleSide}),.9),
    lhe:P({color:0x7fc8ff,roughness:.05,transmission:0,transparent:true,opacity:.42,depthWrite:false,emissive:0x1d5f9a,emissiveIntensity:.35,side:T.DoubleSide}),
    former:env(S({color:0x9da7ad,metalness:.85,roughness:.38,side:T.DoubleSide}),.7),
    winding:env(S({map:winding(),color:0xffffff,metalness:.85,roughness:.32,side:T.DoubleSide}),.8),
    windingShield:env(S({map:winding(),color:0xc8d6ff,metalness:.85,roughness:.32,side:T.DoubleSide}),.8),
    epoxy:P({map:glass('#2c3a33','#9db7a6'),color:0xffffff,roughness:.55,clearcoat:.3,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide}),
    epoxyEnd:P({color:0x34423b,roughness:.5,clearcoat:.3,side:T.DoubleSide}),
    copper:env(S({color:0xc77a3f,metalness:1,roughness:.28}),.9),
    copperX:env(S({color:0xd8743a,metalness:.9,roughness:.3,emissive:0x000000}),.9),
    copperY:env(S({color:0xc9a040,metalness:.9,roughness:.3,emissive:0x000000}),.9),
    copperZ:env(S({color:0xb86a5a,metalness:.9,roughness:.3,emissive:0x000000}),.9),
    water:S({color:0x4ba3d9,roughness:.3,metalness:.3}),
    shimTray:P({color:0xe8e2cf,roughness:.5,clearcoat:.2}),shimIron:S({color:0x4d5156,metalness:.8,roughness:.45}),
    rfFormer:P({map:glass('#e8dcb8','#b39b62',9),color:0xffffff,roughness:.5,transparent:true,opacity:.55,depthWrite:false,side:T.DoubleSide}),
    rfShield:S({color:0xc98a4c,metalness:.9,roughness:.45,transparent:true,opacity:.35,depthWrite:false,side:T.DoubleSide}),
    cap:S({color:0x3a6fb0,roughness:.4}),
    liner:env(P({color:0xf6f6f4,roughness:.3,clearcoat:.4,side:T.DoubleSide}),.35),
    led:S({color:0xffffff,emissive:0xe9f2ff,emissiveIntensity:1.4}),
    rubber:S({color:0x2a2d30,roughness:.85}),dark:S({color:0x3b4045,roughness:.55,metalness:.3}),
    hose:S({color:0x30353a,roughness:.6,metalness:.2}),
    coldHead:env(S({color:0xa6acb2,metalness:.9,roughness:.3}),.8),
    quench:env(S({color:0xb8bdc2,metalness:.85,roughness:.35}),.7),
    // table
    tableTop:env(P({color:0xf1f1ee,roughness:.35,clearcoat:.5}),.4),tableGrey:env(P({color:0xd5d8da,roughness:.4,clearcoat:.3}),.35),
    pad:P({color:0xe7eaec,roughness:.75}),slat:env(P({color:0xeceeed,roughness:.38,clearcoat:.4}),.35),
    red:P({color:0xd3242c,roughness:.35,clearcoat:.6}),wheel:S({color:0x2c2f33,roughness:.6}),wheelHub:env(S({color:0xc4c8cc,metalness:.8,roughness:.3}),.7),
    coilWhite:env(P({color:0xf4f4f1,roughness:.32,clearcoat:.5,side:T.DoubleSide}),.4),coilGrey:P({color:0x9aa3a8,roughness:.5}),
    coilClear:P({color:0xeef4f7,roughness:.1,transparent:true,opacity:.3,depthWrite:false}),
    mirror:env(P({color:0xdde6ee,metalness:1,roughness:.05}),1),
    foot:S({color:0x5a6066,metalness:.6,roughness:.5})
  };
}

export function bodyMaterials(){
  const fabric=(base,hi)=>canvasTex(128,128,(x,w)=>{x.fillStyle=base;x.fillRect(0,0,w,w);x.fillStyle=hi;for(let i=0;i<w;i+=4){x.globalAlpha=.22;x.fillRect(i,0,1.5,w);x.fillRect(0,i,w,1.5);}},true);
  return {
    skin:env(P({color:0xd5ad92,roughness:.55,clearcoat:.1,sheen:.35,sheenColor:new T.Color(0xffd8c2)}),.25),
    gown:S({map:fabric('#9db8c8','#d2e2ea'),roughness:.9}),
    blanket:S({map:fabric('#e9edef','#ffffff'),roughness:.95}),
    hair:S({color:0x3b2c22,roughness:.9}),
    plug:P({color:0xf0c040,roughness:.6}),
    phones:S({color:0x40464c,roughness:.5})
  };
}
