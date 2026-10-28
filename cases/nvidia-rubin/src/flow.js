import * as T from 'three';
import {PKG,Y,BOARD,hbmStacks,ioDies,clamp,lerp} from './data.js';
const V=(...p)=>new T.Vector3(...p);

// A polyline sampled by arc length.
export function polyline(pts){
  const P=pts.map(p=>p.isVector3?p:V(...p)),acc=[0];for(let i=1;i<P.length;i++)acc.push(acc[i-1]+P[i].distanceTo(P[i-1]));
  const len=acc.at(-1);
  return {pts:P,len,acc,at(u,out=new T.Vector3()){const s=clamp(u)*len;let i=1;while(i<acc.length-1&&acc[i]<s)i++;const k=(s-acc[i-1])/Math.max(1e-9,acc[i]-acc[i-1]);return out.lerpVectors(P[i-1],P[i],k);}};
}
const STAGE_COLORS=[0x9be15d,0x9be15d,0x6fd3ff,0xffd166,0x76b900];

// Data particles: five stages for both GPUs (board coordinates).
function dataPaths(){
  const out=[],yT=Y.die[1]+.03,yI=(Y.ip[0]+Y.ip[1])/2;
  for(const [gx,gz] of BOARD.gpus){const W=(x,y,z)=>V(gx+x,y,gz+z);
    // 0 · read: up out of each HBM stack and down its side into the interposer
    for(const h of hbmStacks()){const ex=Math.sign(h.x)*(PKG.die.w/2+.06);
      out.push({stage:0,path:polyline([W(h.x,yT+.25,h.z),W(h.x,yT,h.z),W(h.x*.9,yI,h.z),W(ex+Math.sign(h.x)*.2,yI,h.z)]),n:6,speed:1.6});
    // 1 · across the LSI bridge and up into the compute die
      out.push({stage:1,path:polyline([W(ex+Math.sign(h.x)*.2,yI,h.z),W(ex,yI,h.z),W(ex*.92,yT,h.z),W(ex*.45,yT,h.z*.96)]),n:5,speed:1.2});}
    // 2 · die ↔ die over the centre bridge (both directions)
    for(const x of [-1,-.4,.4,1])for(const s of [-1,1])out.push({stage:2,path:polyline([W(x,yT,s*1.3),W(x,yT,s*.25),W(x,yI,s*.05),W(x,yT,-s*.25),W(x,yT,-s*1.3)]),n:5,speed:1.4});
    // 3 · tensor-core work: short loops over every quarter of each die
    for(const dz of [-1,1])for(const qx of [-.8,.8])for(const qz of [-.55,.55]){const cx=qx,cz=dz*PKG.die.z+qz,r=.32;
      out.push({stage:3,path:polyline(Array.from({length:9},(_,i)=>{const a=i/8*Math.PI*2;return W(cx+Math.cos(a)*r*1.4,yT+.01,cz+Math.sin(a)*r);})),n:6,speed:.9});}
    // 4 · out through the back I/O die, down through the substrate, along the board to the NVLink connector, then off-board
    const io=ioDies()[0],nv=BOARD.nvlink.find(n=>n[0]===gx);
    for(const dx of [-1,0,1])out.push({stage:4,path:polyline([W(dx*.6,yT,-PKG.die.z),W(dx*.6,yT,io.z),W(dx*.6,Y.sub[0],io.z-.2),V(gx+dx*.6,.05,gz-PKG.sub.d/2-.3),V(nv[0]+dx*2,.05,nv[1]+1.2),V(nv[0]+dx*2,1.3,nv[1]),V(nv[0]+dx*2,1.3,nv[1]-5)]),n:9,speed:.55});}
  return out;
}

export function createFlow(plumb){
  const group=new T.Group();
  // ---- data particles ----
  const D=dataPaths(),total=D.reduce((s,d)=>s+d.n,0),geo=new T.SphereGeometry(.055,8,6);
  const dataMesh=new T.InstancedMesh(geo,new T.MeshBasicMaterial({toneMapped:false}),total);dataMesh.frustumCulled=false;group.add(dataMesh);
  const col=new T.Color();let k=0;for(const d of D)for(let i=0;i<d.n;i++)dataMesh.setColorAt(k++,col.setHex(STAGE_COLORS[d.stage]));
  // ---- coolant particles along each branch: supply manifold → riser → plate serpentine → riser → return manifold ----
  const {pipes,qd,branches,yS,yR,zS,zR,top}=plumb,yC=Y.plate[0]+.43,P=PKG.plate;
  const loops=branches.map((b,i)=>{const rows=[3.6,1.4,-.8,-3.0].map(z=>b.gz+z);const serp=[];rows.forEach((z,j)=>{const x0=b.gx-P.w/2+.8,x1=b.gx+P.w/2-.8;serp.push(V(j%2?x1:x0,yC,z),V(j%2?x0:x1,yC,z));});
    const pre=[V(qd[0][0],yS,zS),V(b.in[0],yS,zS),...pipes['s'+(i+1)].map(p=>V(...p)),V(b.in[0],yC,b.in[1])],post=[V(b.out[0],yC,b.out[1]),...pipes['r'+(i+1)].map(p=>V(...p)),V(qd[1][0],yR,zR)];
    return {pre,plate:[V(b.in[0],yC,b.in[1]),...serp,V(b.out[0],yC,b.out[1])],post};});
  const [cx,cz]=BOARD.cpu,yc=.56;
  loops.push({pre:[V(qd[0][0],yS,zS),...pipes.s3.map(p=>V(...p)),V(cx-1.6,yc,cz-1.8)],plate:[V(cx-1.6,yc,cz-1.8),V(cx-2.4,yc,cz),V(cx-1.2,yc,cz+1.8),V(cx+.4,yc,cz+1.8),V(cx+1.6,yc,cz),V(cx+.8,yc,cz-1.8)],post:[V(cx+.8,yc,cz-1.8),...pipes.r3.map(p=>V(...p)),V(qd[1][0],yR,zR)]});
  const cool=loops.map(l=>{const all=[...l.pre,...l.plate.slice(1),...l.post.slice(1)],pl=polyline(all),a=polyline(l.pre).len,b=a+polyline(l.plate).len;return {path:pl,a:a/pl.len,b:b/pl.len,n:Math.round(pl.len*2.2)};});
  const nc=cool.reduce((s,c)=>s+c.n,0),coolMesh=new T.InstancedMesh(new T.SphereGeometry(.13,8,6),new T.MeshBasicMaterial({toneMapped:false}),nc);coolMesh.frustumCulled=false;group.add(coolMesh);
  const tmp=new T.Object3D(),pos=new T.Vector3();
  // temperature → colour: 45 °C blue to inlet + 15 K red
  const tColor=(t,th)=>col.setHSL(lerp(.6,.02,clamp((t-th.inlet)/15)),.85,.55);
  function update({mode,pose,time}){
    const dataOn=mode==='dataflow'||mode==='lab',coolOn=mode==='thermal';
    dataMesh.visible=dataOn;coolMesh.visible=coolOn;
    if(dataOn){let k=0;const lit=mode==='lab'?[1,1,1,pose.lab.bound==='compute'?1:Math.max(.25,pose.lab.util),0]:pose.flow.lit,act=mode==='lab'?-1:pose.flow.stage;
      for(const d of D){const on=lit[d.stage];for(let i=0;i<d.n;i++){const u=((time*d.speed/Math.max(.5,d.path.len))+i/d.n)%1;d.path.at(u,pos);tmp.position.copy(pos);const s=on<.05?0:(d.stage===act?1.25:.8)*on;tmp.scale.setScalar(s);tmp.updateMatrix();dataMesh.setMatrixAt(k++,tmp.matrix);}}
      dataMesh.instanceMatrix.needsUpdate=true;}
    if(coolOn){const th=pose.thermal,v=.9*th.lpm/2.6;let k=0;
      for(const c of cool)for(let i=0;i<c.n;i++){const u=((time*v*6/c.path.len)+i/c.n)%1;c.path.at(u,pos);tmp.position.copy(pos);tmp.scale.setScalar(1);tmp.updateMatrix();coolMesh.setMatrixAt(k,tmp.matrix);
        const t=th.inlet+th.dT*clamp((u-c.a)/(c.b-c.a));coolMesh.setColorAt(k++,tColor(t,th));}
      coolMesh.instanceMatrix.needsUpdate=true;coolMesh.instanceColor.needsUpdate=true;}
  }
  return {group,update,counts:{data:total,coolant:nc,paths:D.length,loops:cool.length}};
}
