import * as T from 'three';
import {canvasTex} from './geo.js';
const P=o=>new T.MeshPhysicalMaterial(o),S=o=>new T.MeshStandardMaterial(o);

// Top of the charging coil as seen through the clear cap: black ferrite, champagne winding ring, line logo (示意).
function coilTop(){return canvasTex(512,512,(x,w)=>{const c=w/2;x.fillStyle='#0d0f12';x.fillRect(0,0,w,w);
  for(let i=0;i<14;i++){x.strokeStyle=i%2?'#a8916a':'#cdb68c';x.lineWidth=2.2;x.beginPath();x.arc(c,c,w*.47-i*2.1,0,7);x.stroke();}
  x.fillStyle='#14171b';x.beginPath();x.arc(c,c,w*.405,0,7);x.fill();
  x.strokeStyle='#c9ccd0';x.lineWidth=7;x.lineJoin='round';x.beginPath();x.moveTo(c-95,c+40);x.lineTo(c-30,c-70);x.lineTo(c-30,c+70);x.lineTo(c+40,c-40);x.lineTo(c+95,c-40);x.stroke();
  x.fillStyle='#c9ccd0';x.font='600 46px Inter,Arial';x.textAlign='center';x.fillText('N1',c+60,c+75);
  x.fillStyle='#d8c8a4';x.beginPath();x.arc(c-14,c+w*.43,7,0,7);x.arc(c+14,c+w*.43,7,0,7);x.fill();});}
function pcbTex(){return canvasTex(512,512,(x,w)=>{x.fillStyle='#2c3a2a';x.fillRect(0,0,w,w);const r=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(99);
  x.strokeStyle='#c7a35a';x.globalAlpha=.55;x.lineWidth=2;for(let i=0;i<90;i++){x.beginPath();let px=r()*w,py=r()*w;x.moveTo(px,py);for(let k=0;k<3;k++){r()<.5?px+=(r()-.5)*160:py+=(r()-.5)*160;x.lineTo(px,py);}x.stroke();}
  x.globalAlpha=1;x.fillStyle='#d4b36a';for(let i=0;i<160;i++){x.beginPath();x.arc(r()*w,r()*w,2.2,0,7);x.fill();}});}
function filmTex(){return canvasTex(256,64,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#c9a76a');g.addColorStop(.5,'#e8d3a0');g.addColorStop(1,'#c9a76a');x.fillStyle=g;x.fillRect(0,0,w,h);x.strokeStyle='#9b7a42';x.lineWidth=1;for(let i=4;i<h;i+=4){x.beginPath();x.moveTo(0,i);x.lineTo(w,i);x.stroke();}},true);}
function baseTex(){return canvasTex(256,256,(x,w)=>{x.fillStyle='#b9bec3';x.fillRect(0,0,w,w);x.fillStyle='#cfd3d6';x.fillRect(w*.2,w*.3,w*.6,w*.4);x.strokeStyle='#9aa0a6';x.lineWidth=3;x.strokeRect(w*.2,w*.3,w*.6,w*.4);});}

export function implantMaterials(){
  const coil=coilTop();
  return {
    cap:P({color:0xe7edf2,roughness:.32,metalness:0,transmission:0,transparent:true,opacity:.3,clearcoat:1,clearcoatRoughness:.25,depthWrite:false,side:T.DoubleSide}),
    capEdge:P({color:0xdfe6ec,roughness:.4,transparent:true,opacity:.62,clearcoat:.8,depthWrite:false}),
    coilTop:S({map:coil,roughness:.82,metalness:0,envMapIntensity:.15}),
    coilSide:S({color:0x15171a,roughness:.55,metalness:.15,envMapIntensity:.4}),
    ferrite:S({color:0x2a2c2f,roughness:.8,metalness:.05}),
    ring:S({color:0xc4c8cc,roughness:.22,metalness:1}),
    cell:S({color:0xd9dce0,roughness:.18,metalness:1}),
    flex:S({color:0x22324a,roughness:.5,metalness:.3}),
    copper:S({color:0xc98a4b,roughness:.3,metalness:1}),
    pcb:S({map:pcbTex(),roughness:.55,metalness:.25}),
    chip:S({color:0x1a1b1e,roughness:.35,metalness:.4}),
    die:S({color:0x9aa3ad,roughness:.15,metalness:.9}),
    cap0402:S({color:0xb79a6a,roughness:.4,metalness:.5}),
    film:S({map:filmTex(),color:0xffffff,roughness:.35,metalness:.35,transparent:true,opacity:.92,side:T.DoubleSide}),
    thread:S({color:0xd2d6da,roughness:.3,metalness:.6,side:T.DoubleSide}),
    electrode:S({color:0xe2c46c,roughness:.25,metalness:1,emissive:0x5a4310,emissiveIntensity:.2}),
    base:P({map:baseTex(),color:0xffffff,roughness:.4,transparent:true,opacity:.86,clearcoat:.6}),
    screw:S({color:0x9aa1a8,roughness:.3,metalness:1})
  };
}

export function tissueMaterials(){
  return {
    brain:P({vertexColors:true,roughness:.62,metalness:0,clearcoat:.35,clearcoatRoughness:.5,sheen:.4,sheenColor:new T.Color(0xffd8c8)}),
    cerebellum:P({vertexColors:true,roughness:.6,clearcoat:.3}),
    stem:S({color:0xd4ab95,roughness:.6}),
    skull:S({color:0xe8dfcc,roughness:.62,metalness:0,transparent:true,opacity:1,side:T.DoubleSide}),
    diploe:S({color:0xcdb58f,roughness:.9}),
    scalp:P({color:0xc99b7f,roughness:.55,metalness:0,clearcoat:.15,sheen:.5,sheenColor:new T.Color(0xffcbb0),transparent:true,opacity:1}),
    mannequin:P({color:0xb9c0c6,roughness:.45,metalness:0,clearcoat:.3,transparent:true,opacity:1}),
    dura:S({color:0xd8c1a8,roughness:.55,transparent:true,opacity:.9,side:T.DoubleSide}),
    wound:S({color:0x8a3a33,roughness:.5}),
    artery:S({color:0xb8312c,roughness:.35,metalness:.05,emissive:0x3a0605,emissiveIntensity:.3}),
    vein:S({color:0x4a3570,roughness:.35,emissive:0x0f0820,emissiveIntensity:.3}),
    target:S({color:0xff9a5c,transparent:true,opacity:.0,emissive:0xff7a3a,emissiveIntensity:1.2,depthWrite:false}),
    suture:S({color:0x2a2f38,roughness:.6})
  };
}

export function robotMaterials(){
  return {
    white:P({color:0xeef0ee,roughness:.38,metalness:0,clearcoat:.55,clearcoatRoughness:.25}),
    accent:S({color:0x2f4f8f,roughness:.35,metalness:.2}),
    mint:S({color:0xb9d6c4,roughness:.5}),
    bellows:S({color:0x15171a,roughness:.7,metalness:.1}),
    black:S({color:0x1b1d20,roughness:.45,metalness:.35}),
    steel:S({color:0xb5bbc1,roughness:.25,metalness:1}),
    chain:S({color:0x121315,roughness:.6,metalness:.2}),
    glass:P({color:0x0a1220,roughness:.05,metalness:.3,clearcoat:1,emissive:0x0c2440,emissiveIntensity:.5}),
    lamp:S({color:0xffffff,emissive:0x9fd8ff,emissiveIntensity:1.6}),
    table:S({color:0x3a4046,roughness:.5,metalness:.4}),
    pad:S({color:0x22262b,roughness:.85}),
    drape:P({color:0x6f9fc2,roughness:.85,sheen:.6,sheenColor:new T.Color(0xbcd8ee)}),
    clamp:S({color:0x8f979e,roughness:.3,metalness:.9}),
    floor:S({color:0x9ba3a6,roughness:.9}),
    logo:S({color:0x8e959b,roughness:.5})
  };
}
