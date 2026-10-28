import * as T from 'three';
import {canvasTex} from './geo.js';
const P=o=>new T.MeshPhysicalMaterial(o),S=o=>new T.MeshStandardMaterial(o);
// Glossy parts tag how much of the studio environment they reflect; world.js binds the map.
const env=(m,k)=>{m.userData.env=k;return m;};

// Number decal for the arm's setup link (official photo: a small dark numeral near the top of each white link).
export function numTex(n){return canvasTex(64,96,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle='#3b4045';x.font='600 54px Inter,Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(String(n),w/2,h/2);});}
function logoTex(text,color='#9aa0a6',font='500 40px Inter,Arial'){return canvasTex(512,96,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle=color;x.font=font;x.textAlign='center';x.textBaseline='middle';x.letterSpacing='10px';x.fillText(text,w/2,h/2);});}
// Tower touchscreen: insufflation and energy tiles (layout after the official tower photo; values from the model).
export function towerScreenTex(){return canvasTex(360,520,(x,w,h)=>{x.fillStyle='#0d1319';x.fillRect(0,0,w,h);x.fillStyle='#16212b';x.fillRect(14,14,w-28,60);x.fillStyle='#8fb6d8';x.font='600 22px Inter,Arial';x.fillText('Insufflation',28,52);
  const tile=(y,label,val,unit,on)=>{x.fillStyle='#16212b';x.fillRect(14,y,w-28,118);x.fillStyle='#7d93a6';x.font='16px Inter,Arial';x.fillText(label,30,y+30);x.fillStyle='#e8f1f7';x.font='600 54px Inter,Arial';x.fillText(val,30,y+92);x.fillStyle='#7d93a6';x.font='18px Inter,Arial';x.fillText(unit,150,y+92);if(on){x.fillStyle='#2f6bff';x.fillRect(w-110,y+40,74,38);x.fillStyle='#fff';x.font='600 18px Inter,Arial';x.fillText('ON',w-90,y+66);}};
  tile(88,'Pressure','15','mmHg',true);tile(216,'Flow','20','L/min',false);tile(344,'Energy','30','W',false);x.fillStyle='#2f6bff';x.fillRect(14,474,w-28,6);});}
// OR monitor: a schematic endoscope image (示意).
export function monitorTex(){return canvasTex(512,300,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,10,w/2,h/2,w*.6);g.addColorStop(0,'#d07a6a');g.addColorStop(.6,'#8a3c34');g.addColorStop(1,'#2a0d0b');x.fillStyle=g;x.fillRect(0,0,w,h);
  x.strokeStyle='#3a3e44';x.lineWidth=16;x.beginPath();x.moveTo(40,h-10);x.lineTo(w/2-30,h/2+20);x.stroke();x.beginPath();x.moveTo(w-40,h-10);x.lineTo(w/2+40,h/2+30);x.stroke();
  x.fillStyle='#ffffffcc';x.font='14px Inter,Arial';x.fillText('1.0x · 30°',w-110,22);x.fillStyle='#000a';x.fillRect(0,h-26,w,26);x.fillStyle='#cfe3ff';x.fillText('Force Feedback · Medium',12,h-8);});}
export function screenTex(){return canvasTex(256,160,(x,w,h)=>{x.fillStyle='#0c1117';x.fillRect(0,0,w,h);x.fillStyle='#1d2a36';for(let i=0;i<4;i++)x.fillRect(12+i*60,20,50,50);x.fillStyle='#2f6bff';x.fillRect(12,90,110,40);x.fillStyle='#e8f1f7';x.font='600 20px Inter,Arial';x.fillText('15',30,118);});}
function fabricTex(){return canvasTex(256,256,(x,w)=>{x.fillStyle='#e6e6e6';x.fillRect(0,0,w,w);for(let i=0;i<2400;i++){x.fillStyle=Math.random()<.5?'#f4f4f4':'#d2d2d2';x.fillRect(Math.random()*w,Math.random()*w,2,2);}},true);}
function floorTex(){return canvasTex(512,512,(x,w)=>{x.fillStyle='#c9cdcc';x.fillRect(0,0,w,w);for(let i=0;i<6000;i++){const v=180+Math.random()*40|0;x.fillStyle=`rgb(${v},${v+3},${v+2})`;x.fillRect(Math.random()*w,Math.random()*w,2,2);}x.strokeStyle='#b4b9b8';x.lineWidth=2;for(let i=0;i<=4;i++){x.beginPath();x.moveTo(i*w/4,0);x.lineTo(i*w/4,w);x.stroke();x.beginPath();x.moveTo(0,i*w/4);x.lineTo(w,i*w/4);x.stroke();}},true);}
// Moist tissue: mottled red with fine vessels (示意).
function tissueTex(seed=3,base='#b4473f'){return canvasTex(512,512,(x,w)=>{x.fillStyle=base;x.fillRect(0,0,w,w);let s=seed;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<300;i++){x.fillStyle=`rgba(${120+r()*80|0},${30+r()*30|0},${30+r()*20|0},.25)`;x.beginPath();x.arc(r()*w,r()*w,4+r()*24,0,7);x.fill();}
  x.strokeStyle='rgba(110,20,30,.55)';for(let i=0;i<40;i++){x.lineWidth=.8+r()*2;x.beginPath();let px=r()*w,py=r()*w;x.moveTo(px,py);for(let k=0;k<6;k++){px+=(r()-.5)*60;py+=(r()-.5)*60;x.lineTo(px,py);}x.stroke();}
  x.fillStyle='rgba(240,210,130,.35)';for(let i=0;i<60;i++){x.beginPath();x.arc(r()*w,r()*w,3+r()*10,0,7);x.fill();}},true);}

export function makeMaterials(){
  const fab=fabricTex();fab.repeat.set(6,6);const fl=floorTex();fl.repeat.set(17,17);const tis=tissueTex();tis.repeat.set(2,2);const tis2=tissueTex(11,'#c9786a');tis2.repeat.set(3,3);
  return {
    // product shells: warm white plastic, black column, dark grey joints (official photos)
    white:env(P({color:0xeef0ef,roughness:.34,metalness:0,clearcoat:.55,clearcoatRoughness:.3}),.5),
    whiteMatte:env(P({color:0xe2e5e4,roughness:.55,metalness:0,clearcoat:.2}),.4),
    grey:env(P({color:0xb9bec0,roughness:.4,metalness:.1,clearcoat:.3}),.4),
    joint:env(P({color:0x5b6166,roughness:.35,metalness:.4,clearcoat:.4}),.5),
    black:env(P({color:0x16181a,roughness:.3,metalness:.1,clearcoat:.8,clearcoatRoughness:.15}),.5),
    blackMatte:S({color:0x1b1d20,roughness:.75,metalness:.05}),
    rubber:S({color:0x111214,roughness:.9}),
    metal:S({color:0xc4c9cd,roughness:.22,metalness:1}),
    darkMetal:S({color:0x4a4f55,roughness:.3,metalness:.9}),
    shaft:env(P({color:0x2a2d31,roughness:.3,metalness:.5,clearcoat:.6}),.6),
    housing:env(P({color:0x30353b,roughness:.4,metalness:.2,clearcoat:.4}),.5),
    disc:S({color:0x9aa3ad,roughness:.3,metalness:.8}),
    cable:S({color:0xd8dde2,roughness:.25,metalness:1}),
    cableHot:S({color:0xffb27a,roughness:.3,metalness:.6,emissive:0xff6a1a,emissiveIntensity:.6}),
    jaw:S({color:0x8a9097,roughness:.32,metalness:1}),
    blueLed:S({color:0x9cc7ff,emissive:0x3d8bff,emissiveIntensity:1.6}),
    led:S({color:0xdfe9ff,emissive:0x6aa5ff,emissiveIntensity:1.1}),
    glass:env(P({color:0x0b0e12,roughness:.05,metalness:.2,clearcoat:1,clearcoatRoughness:.05}),.9),
    lens:env(P({color:0x0a1a2c,roughness:.02,metalness:.3,clearcoat:1,emissive:0x2c6cff,emissiveIntensity:.25}),.9),
    screen:S({map:towerScreenTex(),roughness:.3,emissive:0xffffff,emissiveMap:towerScreenTex(),emissiveIntensity:.55}),
    monitor:S({map:monitorTex(),roughness:.3,emissive:0xffffff,emissiveMap:monitorTex(),emissiveIntensity:.6}),
    smallScreen:S({map:screenTex(),roughness:.3,emissive:0xffffff,emissiveMap:screenTex(),emissiveIntensity:.5}),
    logo:S({map:logoTex('INTUITIVE'),transparent:true,depthWrite:false,roughness:.5}),
    co2:S({color:0x4f6f55,roughness:.4,metalness:.6}),
    // room and patient
    floor:S({map:fl,roughness:.6,metalness:0}),
    tablePad:S({color:0x22262b,roughness:.8}),
    tableMetal:S({color:0xa9b0b5,roughness:.3,metalness:.9}),
    drape:S({map:fab,roughness:.92,vertexColors:true,side:T.DoubleSide}),
    skin:P({color:0xc79a7c,roughness:.5,clearcoat:.2,sheen:.3}),
    scrubs:P({color:0x5a7fa4,roughness:.9,sheen:.4,sheenColor:new T.Color(0x9fc0e0)}),
    cap:P({color:0x7aa3c9,roughness:.9}),
    hair:S({color:0x3a2d24,roughness:.8}),
    stool:S({color:0x222428,roughness:.6,metalness:.3}),
    // inside the abdomen
    cavity:env(P({color:0xb7574c,map:tis2,roughness:.38,clearcoat:.85,clearcoatRoughness:.18,side:T.BackSide}),.5),
    tissue:env(P({color:0xd88a7b,map:tis,roughness:.35,clearcoat:.9,clearcoatRoughness:.15,side:T.DoubleSide}),.5),
    bowel:env(P({color:0xd59a86,map:tis2,roughness:.35,clearcoat:.8,clearcoatRoughness:.2}),.5),
    fat:env(P({color:0xc9a560,roughness:.5,clearcoat:.5}),.3),
    cutFace:S({color:0x9a2a2a,roughness:.5,side:T.DoubleSide}),
    needle:S({color:0xd6dbe0,roughness:.18,metalness:1}),
    thread:S({color:0x6a3bd8,roughness:.6}),
    // overlays
    beam:new T.MeshBasicMaterial({color:0xffa25a,transparent:true,opacity:.85,depthWrite:false,toneMapped:false}),
    axis:new T.MeshBasicMaterial({color:0xffc06a,transparent:true,opacity:.9,depthTest:false,depthWrite:false,toneMapped:false}),
    rcmDot:new T.MeshBasicMaterial({color:0xff6b3a,transparent:true,opacity:1,depthTest:false,toneMapped:false}),
    ghost:new T.MeshBasicMaterial({color:0x8fc4ff,transparent:true,opacity:.35,depthWrite:false,toneMapped:false}),
    trace:new T.LineBasicMaterial({color:0xffa25a,transparent:true,opacity:.9,toneMapped:false}),
    traceTip:new T.LineBasicMaterial({color:0x7fd4ff,transparent:true,opacity:.95,toneMapped:false}),
    force:new T.MeshBasicMaterial({color:0xff5a3a,transparent:true,opacity:.95,depthTest:false,toneMapped:false}),
    gas:new T.PointsMaterial({color:0xdff3ff,size:.004,transparent:true,opacity:.6,depthWrite:false,sizeAttenuation:true}),
    shell:env(P({color:0xeef0ef,roughness:.34,clearcoat:.55,transparent:true,opacity:.18,depthWrite:false}),.3)
  };
}
