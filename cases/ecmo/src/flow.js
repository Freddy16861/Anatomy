import * as T from 'three';
import {tubing,gasLine,waterLines,spline,polyLen,along,hash,frac,CANNULAS,hubOf,VESSELS,AORTA_PATH,BRANCHES,RA,cannulaTip,clamp,lerp,sub,len} from './data.js';
import {V,mesh,tube} from './geo.js';
import {satColor} from './materials.js';

// Blood on the move: the 3/8" lines (world metres), the cannulas and the patient's own vessels (patient mm).
// Every particle position is a pure function of time and the model state; speeds are slowed ~7× for the eye (示意).
const SLOW=1/7;
// A stream = polyline + particle count; u runs 0→1 along the line in the flow direction.
function stream(P,n,{reverse=false,from=0,to=1}={}){const pts=reverse?[...P].reverse():P;return {P:pts,L:polyLen(pts),n,from,to,S:.7,v:0,on:true};}

export function createFlow(patientRoot){
  const root=new T.Group(),M={tube:new T.MeshPhysicalMaterial({color:0xeef6f8,roughness:.05,transparent:true,opacity:.3,clearcoat:1,depthWrite:false}),
    gas:new T.MeshPhysicalMaterial({color:0x5fbf7a,roughness:.35,transparent:true,opacity:.85}),water:new T.MeshPhysicalMaterial({color:0x8cc6e6,roughness:.3,transparent:true,opacity:.7}),
    clamp:new T.MeshStandardMaterial({color:0x2b2f33,roughness:.5,metalness:.3}),sensor:new T.MeshStandardMaterial({color:0x5d636a,roughness:.4,metalness:.5}),
    dot:new T.MeshStandardMaterial({roughness:.35,emissive:0x1a0000})};
  // --- lines ---
  const sets={};for(const c of ['vv','va']){const L=tubing(c),g=new T.Group();root.add(g);sets[c]={g,lines:{}};
    for(const [k,pts] of Object.entries(L)){if(c==='va'&&k==='drain'){sets.va.lines.drain=sets.vv.lines.drain;continue;}
      const P=spline(pts,160),blood=new T.MeshStandardMaterial({color:0x4a0a14,roughness:.3,emissive:0x220004,emissiveIntensity:.5});
      const par=k==='drain'?root:g;mesh(tube(P,.0071,320,14),M.tube,par,{sys:'line',shadow:false});const b=mesh(tube(P,.0047,320,10),blood,par,{sys:'line',shadow:false});
      sets[c].lines[k]={P,blood,b,L:polyLen(P)};}
    const r=sets[c].lines.ret.P,i=Math.round(r.length*.07),s=mesh(new T.BoxGeometry(.034,.03,.044),M.sensor,g,{p:r[i],sys:'line'});s.lookAt(V(...r[i+2]));}
  const dP=sets.vv.lines.drain.P,clampM=mesh(new T.BoxGeometry(.05,.012,.02),M.clamp,root,{p:dP[Math.round(dP.length*.12)],sys:'line'});
  mesh(tube(spline(gasLine(),60),.0032,80,8),M.gas,root,{sys:'line'});for(const w of waterLines())mesh(tube(spline(w,60),.0036,80,8),M.water,root,{sys:'line'});
  // --- particles: world (lines) and patient (cannulas + vessels) ---
  const WN=160,PN=520,q=new T.Object3D(),col=new T.Color();
  const wDots=new T.InstancedMesh(new T.SphereGeometry(.0034,8,6),M.dot,WN),pDots=new T.InstancedMesh(new T.SphereGeometry(5.5,8,6),M.dot.clone(),PN);
  wDots.frustumCulled=pDots.frustumCulled=false;root.add(wDots);patientRoot.add(pDots);
  const cp=k=>spline([hubOf(k),...CANNULAS[k].path],80),V_=k=>spline(VESSELS[k].pts,80);
  const S={drainLine:stream(dP,45),retVV:stream(sets.vv.lines.ret.P,45),retVA:stream(sets.va.lines.ret.P,45),
    drainCan:stream(cp('drain'),40,{reverse:true}),retCan:stream(cp('ret'),26),vaCan:stream(cp('vaRet'),26),
    ivc:stream(V_('rfv'),60),lfv:stream(V_('lfv'),26),svc:stream(V_('svc'),40,{reverse:true}),
    recirc:stream([cannulaTip('ret'),[RA.c[0]-10,RA.c[1]-6,RA.c[2]+6],cannulaTip('drain')],30),
    jet:stream([cannulaTip('ret'),RA.c],18),aUp:stream(AORTA_PATH,70),aDown:stream(AORTA_PATH,60,{reverse:true}),
    ril:stream(V_('ril'),30),bca:stream(V_('bca'),16),lcca:stream(V_('lcca'),14),lsa:stream(V_('lsa'),12)};
  const world=['drainLine','retVV','retVA'];
  let flowShown=true;
  function place(st,mesh,i0,t,speed,scale=1){let i=i0;for(let k=0;k<st.n;k++,i++){if(!st.on||speed<=0){q.scale.setScalar(0);q.updateMatrix();mesh.setMatrixAt(i,q.matrix);continue;}
      const u=lerp(st.from,st.to,frac(hash(k*7+i0)+t*speed*st.v/(st.L*Math.abs(st.to-st.from)||1)));q.position.set(...along(st.P,u));q.scale.setScalar(scale);q.updateMatrix();mesh.setMatrixAt(i,q.matrix);mesh.setColorAt(i,satColor(st.S,col));}return i;}
  // st.v: speed in its own units per second (m/s for lines, mm/s for the body).
  function update(s,time){const cfg=s.config||'vv',pt=s.pt,flow=s.flow??1,Q=s.Q??s.op?.Q??0;
    sets.vv.g.visible=cfg==='vv';sets.va.g.visible=cfg==='va';
    const v=Q/(Math.PI*.00476**2)/60000*SLOW,Sd=pt?.Sd??pt?.Sv??.66,Sp=pt?.Spost??.98;
    for(const c of ['vv','va'])for(const [k,l] of Object.entries(sets[c].lines))satColor(k==='drain'?Sd:Sp,l.blood.color);
    clampM.visible=(s.clamp??0)>.5;
    for(const k of Object.keys(S))S[k].on=false;
    S.drainLine.on=true;S.drainLine.S=Sd;S.drainLine.v=v;S[cfg==='vv'?'retVV':'retVA'].on=true;S.retVV.S=S.retVA.S=Sp;S.retVV.v=S.retVA.v=v;
    // body: speeds in mm/s, cannulas faster than veins (velocity ∝ Q / area)
    const can=Q/(Math.PI*(25/6*.72)**2)/60*1e6*SLOW*.35;
    if(s.body){S.drainCan.on=true;S.drainCan.S=Sd;S.drainCan.v=can;
      S.ivc.on=S.lfv.on=S.svc.on=true;for(const k of ['ivc','lfv','svc'])S[k].S=pt?.Sv??.62;S.ivc.v=S.lfv.v=S.svc.v=60;
      if(cfg==='vv'){S.retCan.on=S.jet.on=true;S.retCan.S=S.jet.S=Sp;S.retCan.v=can*1.4;S.jet.v=50;S.recirc.on=(pt?.R??0)>.02;S.recirc.S=Sp;S.recirc.v=40;S.recirc.n=30;
        S.aUp.on=true;S.aUp.from=0;S.aUp.to=1;S.aUp.S=pt?.Sa??.9;S.aUp.v=140;S.ril.on=true;S.ril.S=pt?.Sa??.9;S.ril.v=80;for(const b of ['bca','lcca','lsa']){S[b].on=true;S[b].S=pt?.Sa??.9;S[b].v=70;}}
      else{const u=pt.u;S.vaCan.on=true;S.vaCan.S=Sp;S.vaCan.v=can*1.6;S.aUp.on=u>.005;S.aUp.from=0;S.aUp.to=Math.max(.005,u);S.aUp.S=pt.Slv;S.aUp.v=lerp(30,140,pt.fLV*2);
        S.aDown.on=true;S.aDown.from=0;S.aDown.to=1-u;S.aDown.S=Sp;S.aDown.v=120;S.ril.on=true;S.ril.S=pt.lower;S.ril.v=70;
        const by=Object.fromEntries(pt.branches.map(b=>[b.id,b]));for(const b of ['bca','lcca','lsa']){S[b].on=true;S[b].S=by[b].S;S[b].v=60;}}}
    let i=0;for(const k of world)i=place(S[k],wDots,i,time,flow);for(;i<WN;i++){q.scale.setScalar(0);q.updateMatrix();wDots.setMatrixAt(i,q.matrix);}
    let j=0;for(const k of Object.keys(S))if(!world.includes(k))j=place(S[k],pDots,j,time,flow*(s.body?1:0));for(;j<PN;j++){q.scale.setScalar(0);q.updateMatrix();pDots.setMatrixAt(j,q.matrix);}
    for(const m of [wDots,pDots]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
    wDots.visible=flow>.01;pDots.visible=flow>.01&&!!s.body;}
  return {root,sets,update,streams:S,wDots,pDots};
}
