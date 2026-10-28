import * as T from 'three';
import {canvasTex} from './geo.js';
const P=o=>new T.MeshPhysicalMaterial(o),S=o=>new T.MeshStandardMaterial(o);
// Glossy parts tag how much of the studio environment they reflect; world.js binds the map (scene.environment ignores envMapIntensity).
const env=(m,k)=>{m.userData.env=k;return m;};

// Woven Vectran: a fine diamond twill, light and dark yarns (pattern from the official close-ups; scale 示意).
function weave(base,hi){return canvasTex(256,256,(x,w)=>{x.fillStyle=base;x.fillRect(0,0,w,w);const n=16,c=w/n;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const on=(i+j)%2===0;x.fillStyle=on?hi:base;x.beginPath();x.moveTo(i*c+c/2,j*c);x.lineTo(i*c+c,j*c+c/2);x.lineTo(i*c+c/2,j*c+c);x.lineTo(i*c,j*c+c/2);x.closePath();x.fill();
    x.fillStyle='#00000022';x.fillRect(i*c,j*c+c/2-1,c,2);}},true);}
function weaveBump(){return canvasTex(256,256,(x,w)=>{x.fillStyle='#808080';x.fillRect(0,0,w,w);const n=16,c=w/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const g=x.createRadialGradient(i*c+c/2,j*c+c/2,1,i*c+c/2,j*c+c/2,c*.7);g.addColorStop(0,'#d0d0d0');g.addColorStop(1,'#505050');x.fillStyle=g;x.fillRect(i*c,j*c,c,c);}},true);}
// Electrode bar: metal end | dark | metal centre | dark | metal end (official inner-side photo).
function podTex(){return canvasTex(256,64,(x,w,h)=>{const seg=[[0,.3,'m'],[.3,.38,'d'],[.38,.62,'m'],[.62,.7,'d'],[.7,1,'m']];
  for(const [a,b,k] of seg){const g=x.createLinearGradient(0,0,0,h);if(k==='m'){g.addColorStop(0,'#8a8f94');g.addColorStop(.45,'#e9edf0');g.addColorStop(1,'#7c8186');}else{g.addColorStop(0,'#1d1f22');g.addColorStop(.5,'#3a3d42');g.addColorStop(1,'#16181a');}x.fillStyle=g;x.fillRect(a*w,0,(b-a)*w,h);}});}
function pcbTex(seed=7){return canvasTex(256,256,(x,w)=>{x.fillStyle='#16351f';x.fillRect(0,0,w,w);const r=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(seed);
  x.strokeStyle='#c7a35a';x.globalAlpha=.5;x.lineWidth=1.4;for(let i=0;i<70;i++){x.beginPath();let px=r()*w,py=r()*w;x.moveTo(px,py);for(let k=0;k<3;k++){r()<.5?px+=(r()-.5)*90:py+=(r()-.5)*90;x.lineTo(px,py);}x.stroke();}
  x.globalAlpha=1;x.fillStyle='#d4b36a';for(let i=0;i<120;i++){x.beginPath();x.arc(r()*w,r()*w,1.4,0,7);x.fill();}});}
function chipTex(label){return canvasTex(128,128,(x,w)=>{x.fillStyle='#17181b';x.fillRect(0,0,w,w);x.strokeStyle='#2c2e33';x.lineWidth=3;x.strokeRect(5,5,w-10,w-10);x.fillStyle='#8d9097';x.font='600 17px Inter,Arial';x.textAlign='center';x.fillText(label,w/2,w/2+6);x.beginPath();x.arc(18,18,5,0,7);x.fill();});}
function logoTex(text,font='italic 600 62px Georgia,serif',color='#f4f4f4'){return canvasTex(256,96,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle=color;x.font=font;x.textAlign='center';x.textBaseline='middle';x.fillText(text,w/2,h/2);});}
function metaTex(){return canvasTex(128,64,(x,w,h)=>{x.clearRect(0,0,w,h);x.strokeStyle='#cfd3d6';x.lineWidth=7;x.lineCap='round';x.beginPath();
  for(let i=0;i<=80;i++){const t=i/80*Math.PI*2,px=w/2+Math.sin(t)*44,py=h/2+Math.sin(2*t)*14;i?x.lineTo(px,py):x.moveTo(px,py);}x.stroke();});}
function touchTex(){return canvasTex(256,64,(x,w,h)=>{x.fillStyle='#000';x.fillRect(0,0,w,h);x.globalAlpha=.08;x.fillStyle='#fff';for(let i=0;i<w;i+=6)x.fillRect(i,0,1,h);});}

export function glassesMaterials(color='black'){
  const shell=color==='sand'?0x9a9184:0x0b0c0e;
  return {
    acetate:env(P({color:shell,roughness:.38,metalness:0,clearcoat:.75,clearcoatRoughness:.28}),.16),
    acetateMatte:env(P({color:shell,roughness:.42,metalness:0,clearcoat:.4}),.28),
    touch:env(P({color:0x0c0d0f,roughness:.5,metalness:0,clearcoat:.2,map:touchTex()}),.28),
    hinge:S({color:0xb8bec4,roughness:.25,metalness:1}),
    lens:env(P({color:0x4a535c,roughness:.08,metalness:0,transparent:true,opacity:.2,clearcoat:.3,clearcoatRoughness:.1,envMapIntensity:.35,depthWrite:false,side:T.DoubleSide}),.04),
    lensBack:env(P({color:0xdfe6ea,roughness:.04,metalness:0,transparent:true,opacity:.07,clearcoat:1,depthWrite:false,side:T.DoubleSide}),.04),
    guide:env(P({color:0x9fd1d6,roughness:.03,metalness:0,transparent:true,opacity:.1,clearcoat:1,depthWrite:false,side:T.DoubleSide}),.05),
    guideEdge:S({color:0x5fa9b2,roughness:.1,metalness:.1,transparent:true,opacity:.55}),
    facet:S({color:0xcfe9ff,roughness:.05,metalness:.9,transparent:true,opacity:.42,side:T.DoubleSide,emissive:0x2a6a88,emissiveIntensity:.25,depthWrite:false}),
    inMirror:S({color:0xdfe8ef,roughness:.06,metalness:1,transparent:true,opacity:.7,side:T.DoubleSide}),
    ghostTemple:env(P({color:shell,roughness:.38,clearcoat:.75,clearcoatRoughness:.28,envMapIntensity:.32,transparent:true,opacity:1}),.28),
    pcb:S({map:pcbTex(),roughness:.55,metalness:.25}),
    pcb2:S({map:pcbTex(31),roughness:.55,metalness:.25}),
    soc:S({map:chipTex('AR1'),roughness:.35,metalness:.4}),
    ram:S({map:chipTex('LPDDR4X'),roughness:.35,metalness:.4}),
    flash:S({map:chipTex('UFS 32G'),roughness:.35,metalness:.4}),
    chip:S({color:0x1a1b1e,roughness:.35,metalness:.4}),
    shield:S({color:0xc9ced3,roughness:.3,metalness:1}),
    cell:S({color:0xb7bdc4,roughness:.3,metalness:.85}),
    cellWrap:S({color:0x2b4b7a,roughness:.5,metalness:.1}),
    flex:S({color:0xc77b2b,roughness:.45,metalness:.35}),
    copper:S({color:0xc98a4b,roughness:.3,metalness:1}),
    speaker:S({color:0x2a2c30,roughness:.6,metalness:.2}),
    mesh:S({color:0x55595f,roughness:.7,metalness:.5}),
    mic:S({color:0x9aa1a8,roughness:.3,metalness:1}),
    camGlass:P({color:0x05070b,roughness:.02,metalness:.3,clearcoat:1,clearcoatRoughness:0}),
    camRing:S({color:0x8b9196,roughness:.2,metalness:1}),
    led:S({color:0xffffff,emissive:0xffffff,emissiveIntensity:0,roughness:.3}),
    ceramic:S({color:0xe9e2d0,roughness:.6}),
    ledR:S({color:0xff3b30,emissive:0xff2a1a,emissiveIntensity:.4}),
    ledG:S({color:0x34c759,emissive:0x1fbf40,emissiveIntensity:.4}),
    ledB:S({color:0x3b7bff,emissive:0x2a5cff,emissiveIntensity:.4}),
    optic:P({color:0xd9f1ff,roughness:.02,metalness:0,transparent:true,opacity:.45,clearcoat:1,depthWrite:false}),
    pbs:P({color:0xbfe6ff,roughness:.02,transparent:true,opacity:.38,clearcoat:1,depthWrite:false,side:T.DoubleSide}),
    pbsFace:S({color:0xe2f0ff,roughness:.05,metalness:.9,transparent:true,opacity:.6,side:T.DoubleSide}),
    lcos:S({color:0x2f2350,roughness:.12,metalness:.8,emissive:0x1b1440,emissiveIntensity:.4}),
    engineBody:S({color:0x3b3f45,roughness:.45,metalness:.6,transparent:true,opacity:.35,depthWrite:false}),
    pad:P({color:0x8d9397,roughness:.35,transparent:true,opacity:.7,clearcoat:.5}),
    rayban:S({map:logoTex('Ray-Ban'),transparent:true,roughness:.3,metalness:.3,depthWrite:false}),
    meta:S({map:metaTex(),transparent:true,roughness:.3,metalness:.5,depthWrite:false}),
    glint:S({color:0x000000,emissive:0x9fdcff,emissiveIntensity:0,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide})
  };
}

export function bandMaterials(color='sand'){
  const sand=color==='sand',tex=weave(sand?'#5d594f':'#202124',sand?'#857f72':'#3d3e42');tex.repeat.set(90,36);const bump=weaveBump();bump.repeat.set(90,36);
  const t2=tex.clone();t2.repeat.set(24,36);t2.needsUpdate=true;
  return {
    strap:S({map:tex,bumpMap:bump,bumpScale:.18,roughness:.92,metalness:0,side:T.DoubleSide}),
    strapEdge:S({color:sand?0x5d594f:0x1d1e20,roughness:.9}),
    cover:S({map:t2,roughness:.9,metalness:0}),
    capsule:P({color:0x34373c,roughness:.42,metalness:.35,clearcoat:.4}),
    capsuleFace:S({color:0x5c6066,roughness:.3,metalness:.75}),
    indicator:S({color:0xd8dce0,roughness:.25,metalness:.8,emissive:0xffffff,emissiveIntensity:0}),
    pod:S({map:podTex(),roughness:.28,metalness:.85,emissive:0x2bd4ff,emissiveIntensity:0}),
    keeper:S({color:0x6a6e73,roughness:.28,metalness:1}),
    cell:S({color:0xb7bdc4,roughness:.3,metalness:.85}),
    cellWrap:S({color:0x3a6a50,roughness:.5}),
    pcb:S({map:pcbTex(53),roughness:.55,metalness:.25}),
    mcu:S({map:chipTex('MCU+BLE'),roughness:.35,metalness:.4}),
    imu:S({map:chipTex('IMU'),roughness:.35,metalness:.4}),
    afe:S({map:chipTex('AFE ×16'),roughness:.35,metalness:.4}),
    motor:S({color:0xc0c5ca,roughness:.25,metalness:1}),
    antenna:S({color:0xc98a4b,roughness:.3,metalness:1}),
    gold:S({color:0xe2c46c,roughness:.25,metalness:1}),
    flex:S({color:0xc77b2b,roughness:.45,metalness:.35}),
    shell:P({color:0x3f4348,roughness:.4,metalness:.4,transparent:true,opacity:.92})
  };
}

export function bodyMaterials(){
  return {
    skin:P({color:0xc9b7a6,roughness:.55,metalness:0,clearcoat:.15,sheen:.4,sheenColor:new T.Color(0xffe0cc),side:T.DoubleSide}),
    mannequin:P({color:0xb4bcc2,roughness:.42,metalness:0,clearcoat:.35,clearcoatRoughness:.4}),
    shirt:P({color:0x2f3a40,roughness:.85,sheen:.5,sheenColor:new T.Color(0x6a8090)}),
    nail:P({color:0xe8d7cc,roughness:.25,clearcoat:.8}),
    bone:S({color:0xeee6d2,roughness:.7}),
    marrow:S({color:0xd8c39a,roughness:.8}),
    fat:S({color:0xe8d39c,roughness:.7,transparent:true,opacity:.9}),
    cut:S({color:0xb86a5c,roughness:.6,side:T.DoubleSide}),
    eye:P({color:0xb9b6ae,roughness:.3,clearcoat:1}),
    iris:S({color:0x3d6a7a,roughness:.4}),
    pupil:S({color:0x050505,roughness:.2}),
    hud:S({color:0xffffff,transparent:true,opacity:1,depthWrite:false,side:T.DoubleSide,toneMapped:false})
  };
}
// Muscle material whose glow follows its activation.
export function muscleMaterial(){return P({color:0xa8443c,roughness:.5,clearcoat:.3,emissive:0xff6a3a,emissiveIntensity:0});}
