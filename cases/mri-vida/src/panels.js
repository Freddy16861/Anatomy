import * as T from 'three';
import {phantomImage,kspaceOf,reconstruct,SEQ_PRESETS,RUN,KSPACE_N} from './data.js';
import {mesh} from './geo.js';
import {tr} from './i18n.js';
import {textTex} from './materials.js';

// Two floating monitors (k-space and image) driven by the same phantom, FFT and reconstruction as the labs.
// Textures are rebuilt only when the number of acquired lines changes.
const N=KSPACE_N;
export function kspaceRGBA(k,rows,out=new Uint8ClampedArray(N*N*4)){let mx=0;const L=new Float64Array(N*N);for(let i=0;i<N*N;i++){L[i]=Math.log1p(Math.hypot(k.re[i],k.im[i]));mx=Math.max(mx,L[i]);}
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const o=(j*N+i)*4,v=j<rows?Math.round(255*Math.pow(L[j*N+i]/mx,1.6)):0,cur=j===rows-1;out[o]=cur?255:v*.75;out[o+1]=cur?190:v*.95;out[o+2]=cur?90:v;out[o+3]=255;}return out;}
export function imageRGBA(img,out=new Uint8ClampedArray(N*N*4),gain=1){let mx=0;for(const v of img)mx=Math.max(mx,v);for(let i=0;i<N*N;i++){const v=Math.round(255*Math.min(1,img[i]/mx*gain));out[i*4]=out[i*4+1]=out[i*4+2]=v;out[i*4+3]=255;}return out;}
function dataTex(){const t=new T.DataTexture(new Uint8Array(N*N*4),N,N,T.RGBAFormat);t.flipY=true;t.colorSpace=T.SRGBColorSpace;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;}

export function createPanels(){
  const root=new T.Group(),img=phantomImage(SEQ_PRESETS[RUN.preset]),k=kspaceOf(img),full=reconstruct(k).img;
  const kt=dataTex(),it=dataTex();
  const frame=new T.MeshStandardMaterial({color:0x1b2126,roughness:.4,metalness:.4});
  const mk=(tex,x,title)=>{const g=new T.Group();g.position.x=x;root.add(g);mesh(new T.BoxGeometry(.66,.74,.03),frame,g,{p:[0,-.03,-.02],shadow:false});
    const scr=mesh(new T.PlaneGeometry(.6,.6),new T.MeshBasicMaterial({map:tex,toneMapped:false,transparent:true}),g,{shadow:false});
    mesh(new T.PlaneGeometry(.6,.075),new T.MeshBasicMaterial({map:textTex([[title,'600 40px Inter,Arial',16,32,'#cfe3ee']],{w:512,h:64,bg:'#1b2126'}),toneMapped:false}),g,{p:[0,-.355,.001],shadow:false});return {g,scr};};
  const kp=mk(kt,-.36,tr('k 空间')),ip=mk(it,.36,tr('图像'));
  let lastRows=-1,lastRecon=-1;
  function update(rows,recon){if(rows!==lastRows){lastRows=rows;kt.image.data.set(kspaceRGBA(k,rows));kt.needsUpdate=true;}
    const rk=Math.round(recon*20);if(rk!==lastRecon){lastRecon=rk;const shown=imageRGBA(full);if(recon<1)for(let i=0;i<N*N;i++)for(let c=0;c<3;c++)shown[i*4+c]*=recon;it.image.data.set(shown);it.needsUpdate=true;}
    ip.scr.material.opacity=.15+.85*recon;}
  return {root,update,image:img,kspace:k};
}
