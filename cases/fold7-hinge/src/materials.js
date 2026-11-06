import * as T from 'three';
import {canvasTex} from './geo.js';
const P=o=>new T.MeshPhysicalMaterial(o),S=o=>new T.MeshStandardMaterial(o);
// Glossy parts tag how much of the studio environment they reflect; world.js binds the map.
const env=(m,k)=>{m.userData.env=k;return m;};
const rnd=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;

// Inner screen: a soft blue wallpaper with two app grids (one per half) and a status bar. 示意.
export function innerScreenTex(){return canvasTex(1024,1132,(x,w,h)=>{
  const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'#1b2f63');g.addColorStop(.45,'#3d6fb8');g.addColorStop(.7,'#8fb6e6');g.addColorStop(1,'#e8c9d8');x.fillStyle=g;x.fillRect(0,0,w,h);
  const r=rnd(7);for(let i=0;i<9;i++){x.globalAlpha=.16;x.fillStyle=['#ffffff','#a8d0ff','#ffd2e6'][i%3];x.beginPath();x.ellipse(r()*w,r()*h,120+r()*220,60+r()*120,r()*3,0,7);x.fill();}x.globalAlpha=1;
  x.fillStyle='#ffffffd0';x.font='600 26px Inter,Arial';x.fillText('10:08',40,48);x.textAlign='right';x.fillText('5G  ▮▮▮  82%',w-40,48);x.textAlign='left';
  x.font='300 120px Inter,Arial';x.fillStyle='#fff';x.fillText('10:08',60,250);x.font='400 30px Inter,Arial';x.fillText('Tue, 4 November',66,300);
  const cols=['#f2a65a','#5fc48c','#6aa8ff','#f06a7b','#b28cf2','#ffd25e','#4fd1d9','#ff8fc8','#9ad46b','#ff9f43','#74b9ff','#e17055'];
  for(const [ox,oy] of [[60,560],[w/2+60,420]])for(let j=0;j<4;j++)for(let i=0;i<4;i++){const c=cols[(i+j*4+ox)%cols.length];x.fillStyle=c;const X=ox+i*104,Y=oy+j*124;x.beginPath();x.roundRect(X,Y,76,76,22);x.fill();x.fillStyle='#ffffffb0';x.fillRect(X+8,Y+92,60,8);}
  x.fillStyle='#ffffff66';x.beginPath();x.roundRect(w/2-180,h-70,360,8,4);x.fill();
  // rounded outer corners (4.1 mm): cut to transparent so the strip-shaped screen matches the display outline
  x.globalCompositeOperation='destination-in';x.fillStyle='#000';x.beginPath();x.roundRect(0,0,w,h,30);x.fill();x.globalCompositeOperation='source-over';});}
// Cover screen (21:9): clock and two widgets. 示意.
export function coverScreenTex(){return canvasTex(432,1008,(x,w,h)=>{
  const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0e1c3c');g.addColorStop(1,'#3a5f9e');x.fillStyle=g;x.fillRect(0,0,w,h);
  x.fillStyle='#fff';x.font='200 120px Inter,Arial';x.textAlign='center';x.fillText('10',w/2,300);x.fillText('08',w/2,420);x.font='400 26px Inter,Arial';x.fillText('Tue 4 Nov · 18°',w/2,470);
  x.fillStyle='#ffffff22';x.beginPath();x.roundRect(30,560,w-60,150,28);x.fill();x.beginPath();x.roundRect(30,730,w-60,150,28);x.fill();
  x.fillStyle='#ffffffcc';x.font='500 24px Inter,Arial';x.fillText('♪  Now playing',w/2,640);x.fillText('☂  Rain at 4 pm',w/2,810);
  x.fillStyle='#ffffff66';x.beginPath();x.roundRect(w/2-80,h-36,160,7,4);x.fill();});}
// Titanium plate: dense staggered slits where it bends (the lattice), solid elsewhere. Alpha map: white = metal.
export function latticeAlpha(){return canvasTex(512,64,(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#000';
  for(let i=0;i<w;i+=8)for(let j=-1;j<4;j++){const y=j*18+(i/8%2?9:0);x.fillRect(i+2,y+2,2.4,14);}},true);}
function brushed(base,seed=11){return canvasTex(512,512,(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);const r=rnd(seed);
  for(let i=0;i<1400;i++){const y=r()*h,l=40+r()*260;x.strokeStyle=`rgba(${r()<.5?255:60},${r()<.5?255:70},${r()<.5?255:90},${.03+r()*.05})`;x.lineWidth=.5+r();x.beginPath();x.moveTo(r()*w,y);x.lineTo(r()*w+l,y);x.stroke();}},true);}
function matte(base,seed=3){return canvasTex(256,256,(x,w)=>{x.fillStyle=base;x.fillRect(0,0,w,w);const r=rnd(seed);for(let i=0;i<5000;i++){x.fillStyle=`rgba(255,255,255,${r()*.035})`;x.fillRect(r()*w,r()*w,1,1);}},true);}
// Board: green-black PCB with chips.
function boardTex(){return canvasTex(512,512,(x,w,h)=>{x.fillStyle='#1b2a24';x.fillRect(0,0,w,h);const r=rnd(19);x.strokeStyle='#c9a64c55';for(let i=0;i<120;i++){x.beginPath();const X=r()*w,Y=r()*h;x.moveTo(X,Y);x.lineTo(X+(r()-.5)*160,Y);x.lineTo(X+(r()-.5)*160,Y+(r()-.5)*160);x.stroke();}
  for(let i=0;i<26;i++){const s=12+r()*60;x.fillStyle=['#2b2f33','#3a3f45','#b9bcc0','#202326'][i%4];x.fillRect(r()*(w-s),r()*(h-s),s,s*(.5+r()));}},true);}
function batteryTex(){return canvasTex(256,512,(x,w,h)=>{x.fillStyle='#1d1f22';x.fillRect(0,0,w,h);x.fillStyle='#e8e8e8';x.font='600 26px Inter,Arial';x.save();x.translate(w/2,h/2);x.rotate(-Math.PI/2);x.textAlign='center';x.fillText('Li-ion Polymer',0,-10);x.font='400 18px Inter,Arial';x.fillText('3.88 V  ·  dual cell',0,24);x.restore();
  x.strokeStyle='#ffffff30';x.strokeRect(10,10,w-20,h-20);});}

export function phoneMaterials(){
  const navy=brushed('#3b4a66',5);
  return {
    frame:env(P({map:navy,color:0xffffff,metalness:.85,roughness:.32,clearcoat:.3}),.9),
    frameEdge:env(P({color:0x55658a,metalness:.9,roughness:.22,clearcoat:.5}),1),
    back:env(P({map:matte('#2a3550'),color:0xffffff,roughness:.55,clearcoat:.6,clearcoatRoughness:.5}),.5),
    glass:env(P({color:0x0b0d12,roughness:.08,metalness:.1,clearcoat:1,clearcoatRoughness:.04}),.9),
    inner:S({map:innerScreenTex(),emissive:0xffffff,emissiveMap:innerScreenTex(),emissiveIntensity:.42,roughness:.22,alphaTest:.5,side:T.DoubleSide}),
    innerOff:env(P({color:0x0d1016,roughness:.28,clearcoat:.4,side:T.DoubleSide}),.5),
    cover:S({map:coverScreenTex(),emissive:0xffffff,emissiveMap:coverScreenTex(),emissiveIntensity:.65,roughness:.15}),
    bezel:S({color:0x07080a,roughness:.4}),
    stack:S({color:0x21252c,roughness:.6,side:T.DoubleSide}),
    film:P({color:0xe8f0ff,roughness:.05,transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide}),
    titanium:env(S({color:0xa9adb0,metalness:.9,roughness:.36,side:T.DoubleSide}),.8),
    lattice:env(S({color:0xb4b8bb,metalness:.9,roughness:.36,alphaMap:latticeAlpha(),alphaTest:.5,side:T.DoubleSide}),.8),
    spine:env(P({map:navy,color:0xffffff,metalness:.85,roughness:.3,clearcoat:.4,side:T.DoubleSide}),.9),
    steel:env(S({color:0xc4c8cc,metalness:.95,roughness:.28}),1),
    steelDark:env(S({color:0x7d838a,metalness:.9,roughness:.35}),.8),
    wing:env(S({color:0xd2d5d8,metalness:.9,roughness:.3,side:T.DoubleSide}),.9),
    center:env(S({color:0xb7bcc1,metalness:.9,roughness:.32}),.9),
    arm:env(S({color:0x8fb0d6,metalness:.6,roughness:.35}),.7),
    gear:env(S({color:0xd8b25c,metalness:.95,roughness:.28}),1),
    cam:env(S({color:0xe0e3e6,metalness:.95,roughness:.22}),1),
    spring:env(S({color:0x6d8fb8,metalness:.85,roughness:.3}),.9),
    slider:env(S({color:0x4f7fb8,metalness:.5,roughness:.4}),.6),
    board:S({map:boardTex(),roughness:.6,metalness:.2}),chip:env(S({color:0x9ea3a8,metalness:.9,roughness:.3}),.7),
    battery:S({map:batteryTex(),roughness:.55}),flexCable:S({color:0xc98a3a,roughness:.5,metalness:.3}),
    lensRing:env(P({color:0x2f3a52,metalness:.9,roughness:.25,clearcoat:.6}),1),lens:env(P({color:0x05070b,roughness:.02,clearcoat:1,metalness:.3}),1),
    lensBlue:P({color:0x1a2a50,roughness:.05,clearcoat:1,transparent:true,opacity:.8}),flash:S({color:0xfff6e0,emissive:0x8a7a50,emissiveIntensity:.3,roughness:.3}),
    button:env(P({color:0x4a5878,metalness:.9,roughness:.25}),.9),port:S({color:0x050608,roughness:.5}),
    logo:S({color:0x9aa6bd,metalness:.7,roughness:.35,transparent:true,depthWrite:false})
  };
}
export function rigMaterials(){return {
  base:env(P({color:0xe6e8ea,roughness:.4,clearcoat:.3}),.4),dark:S({color:0x30353a,roughness:.55,metalness:.3}),
  alu:env(S({color:0xb8bec4,metalness:.85,roughness:.32}),.8),rubber:S({color:0x22262a,roughness:.85}),
  accent:P({color:0x2f7d6a,roughness:.4,clearcoat:.4}),led:S({color:0xffffff,emissive:0x7cf0c0,emissiveIntensity:1.2})
};}
