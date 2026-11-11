import * as T from 'three';
import {pumpToHeart,graftPath,AORTA,ANAST,LV,AX,E2,E3,PUMP,spline,polyLen,along,hash,frac,add,scale,lerp} from './data.js';
import {bloodColor} from './materials.js';

// Blood in the heart frame (mm): mitral inflow into the LV, into the inflow cannula, up through the hollow rotor,
// out along a blade, round the volute, down the graft into the ascending aorta and over the arch; plus a small
// secondary (wash) flow down the blood gap and back through the rotor bore. Paths are splines (not CFD, 示意).
const volute=t=>{const a=-1.32+t*Math.PI*1.75;return [21*Math.cos(a+Math.PI),28.6,21*Math.sin(a+Math.PI)];};
export function mainPath(i){const r=(hash(i)-.5)*12,s=(hash(i+9)-.5)*12,th=hash(i+3)*Math.PI*2,t0=hash(i+5)*.7;
  const lv0=add(add([-6,26,-14],scale(E2,(hash(i+11)-.5)*20)),scale(E3,(hash(i+13)-.5)*20)),lv1=add(add(scale(AX,18),scale(E2,r*1.4)),scale(E3,s*1.4));
  const pl=[[r*.5,-30,s*.5],[r*.55,-19,s*.55],[r*.5,0,s*.5],[r*.45,14,s*.45],[r*.4,21,s*.4],[14*Math.cos(th),26.5,14*Math.sin(th)],[19*Math.cos(th),27.5,19*Math.sin(th)]];
  const vol=[];for(let k=0;k<=6;k++)vol.push(volute(lerp(t0,1,k/6)));
  const g=graftPath().slice(2),ao=[ANAST,[-14,96,6],...AORTA.pts.slice(3)];
  return spline([lv0,lv1,...pl.map(pumpToHeart),...vol.map(pumpToHeart),pumpToHeart(PUMP.port.b),...g,...ao.map((p,k)=>k?p:p)],160);}
export function washPath(i){const th=hash(i+21)*Math.PI*2,c=Math.cos(th),s=Math.sin(th),r=PUMP.rotor.ro+.25;
  return spline([[18.6*c,25,18.6*s],[r*c,23,r*s],[r*c,17,r*s],[(r-1)*c,15.4,(r-1)*s],[12*c,15.2,12*s],[9.6*c,16,9.6*s],[6*c,20,6*s],[8*c,24,8*s],[16*c,26.5,16*s]].map(pumpToHeart),40);}
export function createFlow(){
  const root=new T.Group(),NM=170,NW=36,col=new T.Color(),q=new T.Object3D();
  const paths=Array.from({length:NM},(_,i)=>mainPath(i)),wash=Array.from({length:NW},(_,i)=>washPath(i)),L=paths.map(polyLen),LW=wash.map(polyLen);
  const mat=new T.MeshStandardMaterial({roughness:.35,emissive:0x400306,emissiveIntensity:.6});
  const dots=new T.InstancedMesh(new T.SphereGeometry(1.1,8,6),mat,NM+NW);dots.frustumCulled=false;root.add(dots);
  let dist=0,last=null;
  // Q in L/min drives the particle speed (≈ 40 mm/s per L/min, about 12× slower than real for the eye).
  function update({Q=5,time=0,on=1,secondary=0}={}){const dt=last===null?0:Math.max(0,Math.min(.1,time-last));last=time;dist+=dt*Math.max(0,Q)*8;
    for(let i=0;i<NM;i++){if(on<.01){q.scale.setScalar(0);}else{q.position.set(...along(paths[i],frac(hash(i+31)+dist/L[i]*(.9+.2*hash(i+7)))));q.scale.setScalar(on);}q.updateMatrix();dots.setMatrixAt(i,q.matrix);dots.setColorAt(i,bloodColor(.75,col));}
    for(let i=0;i<NW;i++){if(on<.01||secondary<.01){q.scale.setScalar(0);}else{q.position.set(...along(wash[i],frac(hash(i+41)+dist*.5/LW[i])));q.scale.setScalar(.8*secondary);}q.updateMatrix();dots.setMatrixAt(NM+i,q.matrix);dots.setColorAt(NM+i,col.set(0xffb347));}
    dots.instanceMatrix.needsUpdate=true;if(dots.instanceColor)dots.instanceColor.needsUpdate=true;dots.visible=on>.01;}
  return {root,update,dots,reset:()=>{dist=0;last=null;}};
}
