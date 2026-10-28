import { tr } from './i18n.js';
import * as T from 'three';
import {canvasTex,rng,V,blk,add} from './kit.js';
import {SHIP,LV,ISLAND,NIMITZ_LAYOUT,ELEVATORS,hbWL,TAU,clamp} from './data.js';
import {createCarrier} from './model.js';

// Open sea: a tiling wave normal map, the wake behind the stern and bow waves. Drawn, not photographic.
function waveNormals(){
  const N=256,h=new Float32Array(N*N),r=rng(11),waves=Array.from({length:14},()=>({kx:Math.round((r()-.5)*12),ky:Math.round((r()-.5)*12)||1,ph:r()*TAU,a:.3+r()}));
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let v=0;for(const w of waves)v+=w.a*Math.sin(TAU*(w.kx*x+w.ky*y)/N+w.ph);h[y*N+x]=v;}
  return canvasTex(N,N,(c)=>{const img=c.createImageData(N,N);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const dx=h[y*N+(x+1)%N]-h[y*N+(x+N-1)%N],dy=h[((y+1)%N)*N+x]-h[((y+N-1)%N)*N+x],l=Math.hypot(dx*.6,dy*.6,1),i=4*(y*N+x);
    img.data[i]=128+(-dx*.6/l)*127;img.data[i+1]=128+(-dy*.6/l)*127;img.data[i+2]=128+(1/l)*127;img.data[i+3]=255;}c.putImageData(img,0,0);},true);
}
const foamTex=()=>canvasTex(256,1024,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.25,'rgba(235,245,248,.6)');g.addColorStop(1,'rgba(220,235,240,0)');
  c.fillStyle=g;c.fillRect(0,0,w,h);c.globalCompositeOperation='destination-in';const r=rng(5);const m=c.createLinearGradient(0,0,w,0);m.addColorStop(0,'rgba(0,0,0,0)');m.addColorStop(.2,'rgba(0,0,0,1)');m.addColorStop(.5,'rgba(0,0,0,.45)');m.addColorStop(.8,'rgba(0,0,0,1)');m.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=m;c.fillRect(0,0,w,h);
  c.globalCompositeOperation='destination-out';for(let i=0;i<900;i++){c.fillStyle=`rgba(0,0,0,${r()*.6})`;c.beginPath();c.ellipse(r()*w,r()*h,2+r()*10,4+r()*30,0,0,TAU);c.fill();}});
export function createSea(){
  const root=new T.Group(),normal=waveNormals();normal.repeat.set(520,520);
  const water=new T.Mesh(new T.PlaneGeometry(9000,9000),new T.MeshStandardMaterial({color:0x18384b,roughness:.42,metalness:.1,normalMap:normal,normalScale:new T.Vector2(.2,.2),transparent:true,opacity:.93}));
  water.rotation.x=-Math.PI/2;root.add(water);
  const foam=foamTex(),fm=new T.MeshBasicMaterial({map:foam,transparent:true,depthWrite:false,opacity:.75});
  // wake: a widening strip from the stern
  const len=900,pos=[],uv=[],idx=[];for(let i=0;i<=40;i++){const k=i/40,x=SHIP.hullStern+4-k*len,w=14+k*110;pos.push(x,.06,-w,x,.06,w);uv.push(0,1-k,1,1-k);if(i)idx.push(2*i-2,2*i-1,2*i,2*i-1,2*i+1,2*i);}
  const wg=new T.BufferGeometry();wg.setAttribute('position',new T.Float32BufferAttribute(pos,3));wg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));wg.setIndex(idx);const wake=new T.Mesh(wg,fm);root.add(wake);
  // bow waves along both sides
  const bow=new T.Group();root.add(bow);for(const s of [1,-1]){const p=[],u=[],ix=[];for(let i=0;i<=30;i++){const k=i/30,x=SHIP.hullBow-6-k*190,z=s*(hbWL(x)+.2);p.push(x,.05,z,x,.05,z+s*(3+k*7));u.push(0,1-k,1,1-k);if(i)ix.push(2*i-2,2*i-1,2*i,2*i-1,2*i+1,2*i);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);bow.add(new T.Mesh(g,fm));}
  function update(time,{visible=true,underway=true}={}){root.visible=visible;wake.visible=bow.visible=underway;normal.offset.set(time*.004,time*.011);foam.offset.y=-time*.05;}
  return {root,water,update};
}
export function skyTexture(){return canvasTex(16,512,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#23313d');g.addColorStop(.55,'#5e7686');g.addColorStop(.8,'#9fb2bc');g.addColorStop(1,'#a9b9c1');c.fillStyle=g;c.fillRect(0,0,w,h);});}

// Comparison: a Nimitz-class carrier rebuilt from the same hull lines with its own island and elevator layout (schematic).
export const CMP_Z=-118;
export function createCompare(){
  const root=new T.Group(),n=createCarrier({variant:'nimitz'});n.root.position.z=CMP_Z;root.add(n.root);
  const mk=new T.MeshBasicMaterial({color:0xf2c14e,transparent:true,opacity:.9,depthTest:false}),mk2=new T.MeshBasicMaterial({color:0x7fb6d9,transparent:true,opacity:.85,depthTest:false});
  const marks=new T.Group();root.add(marks);
  const I=NIMITZ_LAYOUT.island,shift=new T.Group();marks.add(shift);
  // island shift bar on the Nimitz deck, from its island front to where Ford's island begins
  blk(shift,ISLAND.x0,I.x0,LV.flight+.6,LV.flight+1.2,CMP_Z+38,CMP_Z+39,mk).renderOrder=5;
  for(const x of [ISLAND.x0,I.x0])blk(shift,x-.5,x+.5,LV.flight+.6,LV.flight+1.2,CMP_Z+35,CMP_Z+42,mk).renderOrder=5;
  blk(shift,ISLAND.x0-.5,ISLAND.x0+.5,LV.flight+.6,LV.flight+1.2,-6,42,mk).renderOrder=5;
  const elev=new T.Group();marks.add(elev);
  const frame=(e,z0,mat)=>{const cx=(e.x0+e.x1)/2,cz=z0+(e.z0+e.z1)/2,w=e.x1-e.x0,d=e.z1-e.z0;for(const s of [-1,1]){blk(elev,cx-w/2,cx+w/2,LV.flight+.6,LV.flight+1.1,cz+s*d/2-.5,cz+s*d/2+.5,mat).renderOrder=5;blk(elev,cx+s*w/2-.5,cx+s*w/2+.5,LV.flight+.6,LV.flight+1.1,cz-d/2,cz+d/2,mat).renderOrder=5;}};
  for(const e of ELEVATORS)frame(e,0,mk2);for(const e of NIMITZ_LAYOUT.elevators)frame(e,CMP_Z,mk2);
  function update(pose){n.update({});shift.visible=pose.show[1]>.5;elev.visible=pose.show[2]>.5;}
  function anchors(pose){const out=[{text:tr('福特号 CVN-78 · 337 m · 3 部升降机'),pos:V(150,LV.flight+6,30),kind:'sel'},{text:tr('尼米兹级（示意重建）· 333 m · 4 部升降机'),pos:V(150,LV.flight+6,CMP_Z+30),kind:''}];
    if(pose.show[1]>.5)out.push({text:tr(`岛后移 {0} m`, ISLAND.nimitzShift),pos:V((ISLAND.x0+I.x0)/2,LV.flight+3,CMP_Z+44),kind:'sel'},{text:tr('福特号：更小、更高的岛'),pos:V(ISLAND.x0+6,LV.flight+24,30),kind:''});
    if(pose.show[2]>.5)out.push({text:tr('升降机 4 部'),pos:V(-62,LV.flight+3,CMP_Z+40),kind:''},{text:tr('升降机 3 部'),pos:V(15,LV.flight+3,40),kind:'sel'});
    return out;}
  return {root,nimitz:n,update,anchors};
}
