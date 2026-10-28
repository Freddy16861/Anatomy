import * as T from 'three';
import {BODY,VESSELS,CANNULAS,RA,HEART,LUNGS,BED,PATIENT,spline,polyLen,along,hubOf,norm,sub,add,scale,clamp,lerp} from './data.js';
import {V,mesh,roundedBox,cylY,loft,tube,bake} from './geo.js';
import {bodyMaterials} from './materials.js';

// The patient (mm, x toward the head, y anterior, z = patient's left; pubis at the origin), the bed (metres) and
// everything that goes into the body: vessels, cannulas and the Seldinger tools. Body proportions are 示意.
const torso=[[-200,300,170],[-150,330,190],[-60,345,205],[40,318,196],[160,296,186],[290,316,200],[420,356,222],[540,388,226],[630,412,204],[690,396,176],[728,300,140]];
function section(list){return {path:list.map(([x,,hh])=>[x,BODY.back+hh/2,0]),sec:(k)=>({w:list[k][1],h:list[k][2],p:2.6})};}
function limb(a,b,ra,rb,n=8,back=true){const pts=[],sz=[];for(let i=0;i<=n;i++){const t=i/n,r=lerp(ra,rb,t),x=lerp(a[0],b[0],t),z=lerp(a[2],b[2],t),y=back?BODY.back+r:lerp(a[1],b[1],t);pts.push([x,y,z]);sz.push(r);}
  return loft(pts,(k)=>({w:sz[k]*2,h:sz[k]*1.85,p:2.05}),{up:()=>[0,1,0],ring:24});}
// Vessel with a radius that tapers from r0 to r1 along its length.
export function vessel(pts,[r0,r1],n=80){const P=spline(pts,n);return loft(P,(k,u)=>({w:2*lerp(r0,r1,u),h:2*lerp(r0,r1,u),p:2}),{ring:14,up:(k)=>{const d=sub(P[Math.min(P.length-1,k+1)],P[Math.max(0,k-1)]);return Math.abs(d[1])>Math.abs(d[2])*.9?[0,0,1]:[0,1,0];}});}

export function createPatient(){
  const M=bodyMaterials(),root=new T.Group();root.scale.setScalar(.001);root.position.set(...PATIENT.pos);
  const skin=new T.Group(),inner=new T.Group(),lines=new T.Group(),tools=new T.Group();root.add(skin,inner,lines,tools);
  // --- body: torso, neck, head, arms, legs (one skin material so it can fade) ---
  const t=section(torso);mesh(loft(t.path,(k)=>t.sec(k),{ring:40}),M.skin,skin,{sys:'body'});
  mesh(limb([700,0,0],[810,0,0],62,56,4,false),M.skin,skin,{sys:'body'}).position.y=-38;
  const head=mesh(new T.SphereGeometry(1,40,28),M.skin,skin,{p:BODY.head,sys:'body'});head.scale.set(...BODY.headR);
  mesh(new T.SphereGeometry(1,24,16),M.hair,skin,{p:[BODY.head[0]+28,BODY.head[1]-14,0],s:[86,80,82],sys:'body'});
  for(const s of [-1,1]){mesh(limb([660,0,s*228],[110,0,s*238],52,36),M.skin,skin,{sys:'body'});mesh(new T.SphereGeometry(1,20,14),M.skin,skin,{p:[60,BODY.back+30,s*240],s:[70,28,40],sys:'body'});
    mesh(limb([-100,0,s*98],[-470,0,s*92],86,54),M.skin,skin,{sys:'body'});mesh(limb([-470,0,s*92],[-800,0,s*86],54,34),M.skin,skin,{sys:'body'});
    mesh(roundedBox(70,120,60,24),M.skin,skin,{p:[BODY.feet+20,BODY.back+66,s*88],sys:'body'});}
  // gown over the chest and belly (groin left free for the cannula), blanket over the lower legs
  const g=torso.filter(r=>r[0]>=40).map(([x,w,hh])=>[x,w+14,hh+12]),gs=section(g);gs.path.forEach(p=>p[1]-=0);
  const gown=mesh(loft(gs.path.map(p=>[p[0],p[1]+2,0]),(k)=>({w:g[k][1],h:g[k][2],p:2.8}),{ring:40}),M.gown,skin,{sys:'body'});
  const blanket=mesh(roundedBox(560,150,440,60),M.blanket,skin,{p:[-590,BODY.back+60,0],sys:'body'});
  // --- inside: heart, right atrium, lungs, vessels ---
  const heart=mesh(new T.SphereGeometry(1,32,24),M.heart,inner,{p:HEART.c,s:HEART.r,sys:'heart'});heart.rotation.z=-.5;
  mesh(new T.SphereGeometry(RA.r,24,18),M.atrium,inner,{p:RA.c,sys:'heart'});
  for(const L of LUNGS)mesh(new T.SphereGeometry(1,28,20),M.lung,inner,{p:L.c,s:L.r,sys:'lung',shadow:false});
  const vmesh={};for(const [k,v] of Object.entries(VESSELS))vmesh[k]=mesh(vessel(v.pts,v.r),v.kind==='v'?M.vein:M.artery,inner,{sys:'vessel'});
  // --- cannulas (wire-reinforced clear tube, coloured tip), hubs and connectors; insertion uses the draw range ---
  const can={};for(const [k,c] of Object.entries(CANNULAS)){const P=spline([hubOf(k),...c.path],120),r=c.fr/6,geo=tube(P,r,240,16),m=mesh(geo,M.cannula,lines,{sys:'cannula',shadow:false});
    const blood=mesh(tube(P,r*.72,240,10),c.kind==='v'?M.bloodV:M.bloodA,lines,{sys:'cannula',shadow:false});
    const tip=mesh(new T.CylinderGeometry(r*1.02,r*.75,14,16),c.kind==='v'?M.tipBlue:M.tipRed,lines,{p:P.at(-1),sys:'cannula'});tip.quaternion.setFromUnitVectors(V(0,1,0),V(...norm(sub(P.at(-1),P.at(-3)))));
    const hub=mesh(cylY(r*1.9,40,20),M.connector,lines,{p:hubOf(k),sys:'cannula'});hub.quaternion.setFromUnitVectors(V(0,1,0),V(...norm(sub(P[0],P[3]))));
    const dress=mesh(new T.CylinderGeometry(34,34,2,28),M.dressing,lines,{p:add(c.path[0],[0,2,0]),sys:'cannula',shadow:false});
    can[k]={m,blood,tip,hub,dress,P,L:polyLen(P),skinAt:polyLen(P.slice(0,P.findIndex(q=>Math.hypot(...sub(q,c.path[0]))<6)+1)||[P[0]])};}
  // --- cannulation tools along the drainage route: ultrasound probe, needle, guidewire, dilators ---
  const D=CANNULAS.drain.path,dir=norm(sub(D[1],D[0])),probe=new T.Group();probe.position.set(...add(D[0],[-30,40,-12]));tools.add(probe);
  mesh(roundedBox(30,70,60,10),M.probe,probe,{p:[0,30,0],sys:'tool'});mesh(new T.BoxGeometry(34,6,62),M.gel,probe,{p:[0,-6,0],sys:'tool',shadow:false});mesh(cylY(6,60,12),M.probe,probe,{p:[0,90,0],sys:'tool'});
  const needle=mesh(new T.CylinderGeometry(.9,.9,1,10),M.needle,tools,{sys:'tool'}),syringe=mesh(new T.CylinderGeometry(1,1,1,16),M.connector,tools,{sys:'tool'});
  const wireP=spline([add(D[0],scale(dir,-160)),...D,[RA.c[0]+10,RA.c[1],RA.c[2]]],200),wire=mesh(tube(wireP,.9,400,6),M.wire,tools,{sys:'tool'});
  const dil=mesh(new T.CylinderGeometry(1,1,1,20),M.dilator,tools,{sys:'tool'});
  // bed (metres, world)
  const bed=new T.Group();const bm=(geo,mat,p)=>{const m=new T.Mesh(geo,mat);m.position.set(...p);m.castShadow=m.receiveShadow=true;bed.add(m);return m;};
  bm(roundedBox(BED.L,BED.mattress,BED.W,.05),M.mattress,[BED.x,BED.top-BED.mattress/2,0]);bm(roundedBox(BED.L+.02,.012,BED.W+.02,.006),M.sheet,[BED.x,BED.top+.001,0]);
  bm(roundedBox(.34,.09,.52,.04),M.pillow,[.85,BED.top+.04,0]);bm(new T.BoxGeometry(BED.L,.08,BED.W-.06),M.frame,[BED.x,BED.top-BED.mattress-.05,0]);
  for(const x of [-.85,.85])for(const z of [-.36,.36]){bm(new T.CylinderGeometry(.025,.025,.36,12),M.frame,[x,.22,z]);bm(new T.SphereGeometry(.045,14,10),M.bedDark,[x,.05,z]);}
  bm(roundedBox(.05,.42,BED.W,.02),M.frame,[BED.L/2+.03,BED.top+.05,0]);bm(roundedBox(.05,.34,BED.W,.02),M.frame,[-BED.L/2-.03,BED.top,0]);
  for(const x of [.2,.65])bm(new T.CylinderGeometry(.014,.014,.28,10),M.frame,[x,BED.top+.12,BED.W/2-.02]);bm(new T.BoxGeometry(.6,.024,.03),M.frame,[.42,BED.top+.26,BED.W/2-.02]);
  bake(bed);
  function setSkin(a,organs){M.skin.opacity=a;M.skin.depthWrite=a>.95;M.gown.opacity=Math.min(1,a*1.2);M.gown.depthWrite=a>.95;M.blanket.opacity=Math.min(1,a*1.1);M.blanket.depthWrite=a>.95;M.hair.opacity=a;
    inner.visible=organs;for(const m of [M.skin,M.gown,M.blanket,M.hair])m.needsUpdate=true;}
  // config: which cannulas show; insert: 0–1 for the drainage cannula; tools from sample('cannulation').
  function update(s={},config='vv'){
    const show={drain:true,ret:config==='vv',vaRet:config==='va',distal:config==='va'};
    for(const [k,c] of Object.entries(can)){const on=show[k];for(const o of [c.m,c.blood,c.tip,c.hub,c.dress])o.visible=on;}
    const c=can.drain,ins=s.insert??1,ext=c.skinAt/c.L,frac=ext+(1-ext)*ins,cut=g=>{const n=g.index.count,seg=Math.round(frac*240)*16*6;g.setDrawRange(0,Math.min(n,seg));};
    cut(c.m.geometry);c.blood.geometry.setDrawRange(0,Math.round(frac*240)*10*6*((s.flow??1)>.5?1:0));c.tip.position.set(...along(c.P,frac));c.tip.visible=ins>.02;
    for(const o of [c.m,c.hub,c.dress])o.visible=ins>.001;c.blood.visible=ins>.999;
    tools.visible=s.mode==='cannulation';if(!tools.visible)return;
    probe.visible=(s.probe||0)>.02;probe.position.y=D[0][1]+40+60*(1-(s.probe||0));
    const nd=s.needle||0;needle.visible=syringe.visible=nd>.01;const nl=lerp(10,len3(sub(D[1],D[0]))+90,nd);
    placeRod(needle,add(D[0],scale(dir,-90)),add(D[0],scale(dir,nl-90)),.9);placeRod(syringe,add(D[0],scale(dir,-150)),add(D[0],scale(dir,-90)),7);
    const w=s.wire||0;wire.visible=w>.01;wire.geometry.setDrawRange(0,Math.round(w*400)*6*6);
    const dl=s.dil||0;dil.visible=dl>.01&&s.dilator>0;if(dil.visible){const r=[0,4,6,7.5][s.dilator]||4;placeRod(dil,add(D[0],scale(dir,-110)),add(D[0],scale(dir,lerp(20,140,dl))),r);}
  }
  const len3=v=>Math.hypot(...v),mix3=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
  function placeRod(m,a,b,r){const d=sub(b,a),L=len3(d);m.position.set(...mix3(a,b,.5));m.quaternion.setFromUnitVectors(V(0,1,0),V(...norm(d)));m.scale.set(r,Math.max(.01,L),r);}
  return {root,bed,M,skin,inner,lines,tools,vmesh,can,setSkin,update};
}
