import * as T from 'three';
import {MICRO,TISSUES,bloch,spinTime,hash,lerp,clamp,smooth,TAU} from './data.js';
import {V,mesh} from './geo.js';

// The spin micro view (示意 scale): protons as small magnets on a grid, B0 pointing up. Before the field they point
// anywhere; in the field they precess in cones (up slightly favoured — the real excess of ≈10 per million is
// exaggerated); a share of "excess" spins follows the net magnetisation M from the Bloch model through the 90° pulse,
// the FID, T2 dephasing and T1 recovery. The pickup loop's signal trace is drawn from the same model.
const S=o=>new T.MeshStandardMaterial(o),B=o=>new T.MeshBasicMaterial(o);
export const SPINS=(()=>{const [nx,ny,nz]=MICRO.n,L=[];let i=0;for(let a=0;a<nx;a++)for(let b=0;b<ny;b++)for(let c=0;c<nz;c++){const h=k=>hash(i*17+k);
  L.push({p:[(a-(nx-1)/2)*MICRO.pitch,(b-(ny-1)/2)*MICRO.pitch,(c-(nz-1)/2)*MICRO.pitch],th0:Math.acos(1-2*h(1)),ph0:h(2)*TAU,up:h(3)<.6,cone:(20+h(4)*18)*Math.PI/180,phase:h(5)*TAU,dw:h(6)-.5,excess:h(7)<.34});i++;}return L;})();
function arrowGeo(){const s=new T.CylinderGeometry(.012,.012,.2,8);s.translate(0,.1,0);const h=new T.ConeGeometry(.032,.08,12);h.translate(0,.22,0);const a=s.toNonIndexed(),b=h.toNonIndexed(),g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array([...a.attributes.position.array,...b.attributes.position.array]),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array([...a.attributes.normal.array,...b.attributes.normal.array]),3));return g;}
// Direction of spin k at state s (unit vector, B0 = +y).
export function spinDir(k,s){const sp=SPINS[k],rnd=[Math.sin(sp.th0)*Math.cos(sp.ph0),Math.cos(sp.th0),Math.sin(sp.th0)*Math.sin(sp.ph0)];
  const az=sp.phase+s.precess*TAU*(1+.004*sp.dw)+(sp.excess?sp.dw*s.dephase*TAU*1.6:0);let th;
  if(sp.excess&&s.p>=.28){const mxy=s.mxy,mz=s.mz;th=Math.atan2(mxy,mz);if(mxy<.02&&mz>.98)th=sp.cone*.6;}else th=sp.up?sp.cone:Math.PI-sp.cone;
  const al=[Math.sin(th)*Math.cos(az),Math.cos(th),Math.sin(th)*Math.sin(az)],f=s.field;const d=[lerp(rnd[0],al[0],f),lerp(rnd[1],al[1],f),lerp(rnd[2],al[2],f)],l=Math.hypot(...d)||1;return d.map(v=>v/l);}

export function createSpins(){
  const root=new T.Group();root.position.set(...MICRO.pos);const n=SPINS.length,geo=arrowGeo();
  const ball=new T.InstancedMesh(new T.SphereGeometry(.05,16,12),S({color:0xd9e3ea,roughness:.35,metalness:.1}),n),arr=new T.InstancedMesh(geo,S({color:0xffffff,roughness:.4}),n);arr.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3),3);
  root.add(ball,arr);const m=new T.Matrix4(),q=new T.Quaternion(),c=new T.Color();SPINS.forEach((sp,i)=>{m.makeTranslation(...sp.p);ball.setMatrixAt(i,m);});
  // B0 arrow, net magnetisation, pickup loop, RF coil hint, signal trace
  const big=g=>{const a=new T.Mesh(geo,g);return a;};
  const b0=big(S({color:0x6aa9ff,emissive:0x1d4c9a,emissiveIntensity:.5}));b0.scale.set(3,7,3);b0.position.set(-1.9,-1.1,0);root.add(b0);
  const M=big(S({color:0xff8a3d,emissive:0xff5a1a,emissiveIntensity:.6}));M.position.set(0,-.05,0);root.add(M);
  const cone=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:97},(_,i)=>V(Math.cos(i/96*TAU),0,Math.sin(i/96*TAU)))),new T.LineBasicMaterial({color:0xff9a5a,transparent:true,opacity:.5}));root.add(cone);
  const loop=mesh(new T.TorusGeometry(.55,.02,10,64),S({color:0xc77a3f,metalness:.9,roughness:.3,emissive:0xff6a2a,emissiveIntensity:0}),root,{p:[2.0,0,0],r:[0,Math.PI/2,0]});
  const N=240,trace=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:N},()=>V())),new T.LineBasicMaterial({color:0x7fe0ff}));trace.position.set(-1.4,1.25,-1.6);root.add(trace);
  const axis=new T.Line(new T.BufferGeometry().setFromPoints([V(0,0,0),V(2.9,0,0)]),new T.LineBasicMaterial({color:0x5b6c78}));axis.position.copy(trace.position);root.add(axis);
  const rfGlow=mesh(new T.TorusGeometry(2.3,.015,8,96),B({color:0xff8a4a,transparent:true,opacity:0}),root,{r:[Math.PI/2,0,0],shadow:false});
  function update(s){
    const up=V(0,1,0);
    for(let i=0;i<n;i++){const d=spinDir(i,s),sp=SPINS[i];q.setFromUnitVectors(up,V(...d));m.compose(V(...sp.p),q,V(1,1,1));arr.setMatrixAt(i,m);
      c.set(sp.excess&&s.p>=.28?0xff9a55:d[1]>=0?0xe8eef2:0x7b8fa0);arr.instanceColor.setXYZ(i,c.r,c.g,c.b);}
    arr.instanceMatrix.needsUpdate=true;arr.instanceColor.needsUpdate=true;
    // net magnetisation: length ∝ |M|, tilted by atan2(mxy, mz), rotating at the (slowed) precession
    const az=s.precess*TAU,mag=Math.hypot(s.mz,s.mxy)*s.field,th=Math.atan2(s.mxy,s.mz),d=V(Math.sin(th)*Math.cos(az),Math.cos(th),Math.sin(th)*Math.sin(az));
    M.visible=mag>.02;q.setFromUnitVectors(up,d.normalize());M.quaternion.copy(q);M.scale.set(3.2,6.5*Math.max(.05,mag),3.2);
    cone.visible=s.field>.5;cone.scale.setScalar(1.7*Math.sin(th)*Math.max(.05,mag));cone.position.y=-.05+1.7*Math.cos(th)*mag;
    rfGlow.material.opacity=.6*(s.tip>0&&s.tip<1?1:0);loop.material.emissiveIntensity=s.signal*1.4*Math.abs(Math.cos(az));
    // FID trace: mxy(τ) cos(slowed precession) from τ = 0 up to now
    const pts=trace.geometry.attributes.position;for(let i=0;i<N;i++){const pp=lerp(.42,Math.max(.42,s.p),i/(N-1)),tms=spinTime(pp),b=bloch(tms,TISSUES.wm),y=s.p>=.42?b.mxy*Math.cos(TAU*pp*s.precessRate):0;pts.setXYZ(i,(pp-.42)/.58*2.9,y*.5,0);}
    pts.needsUpdate=true;trace.visible=axis.visible=s.p>=.4;
  }
  return {root,update,count:n};
}
