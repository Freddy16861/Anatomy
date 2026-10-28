import * as T from 'three';
import {GEO,ISO_Y,MAGNET,RF,GRAD,TABLE,PATIENT,EXPLODE,gradientWires,rungCurrent,lerp,hash} from './data.js';
import {V,mesh,roundedBox,tube,bake,highlighter} from './geo.js';
import {scannerMaterials} from './materials.js';

// The MAGNETOM Vida at real size (metres): bore along z, patient end +z, isocentre at (0, ISO_Y, 0). Every layer is a
// group tagged with its system so the exploded view, picking, labels and half-sections share one structure.
const Y=ISO_Y;
// Closed (r, y) outline revolved about the axis, then turned so the axis runs along z. Counter-clockwise outlines
// (outer wall going +, inner wall going −) keep the normals pointing out of the solid.
function revolve(outline,seg=96){const g=new T.LatheGeometry(outline.map(([r,y])=>new T.Vector2(Math.max(0,r),y)),seg);g.rotateX(Math.PI/2);g.computeVertexNormals();return g;}
// Hollow cylinder with rounded edges: inner radius ri, outer ro, length len, corner radius rad.
function shellGeo(ri,ro,len,rad=.02,seg=96,cs=5){const h=len/2,o=[],arc=(cx,cy,a0,a1)=>{for(let i=0;i<=cs;i++){const a=lerp(a0,a1,i/cs);o.push([cx+rad*Math.cos(a),cy+rad*Math.sin(a)]);}};
  arc(ro-rad,-h+rad,-Math.PI/2,0);arc(ro-rad,h-rad,0,Math.PI/2);arc(ri+rad,h-rad,Math.PI/2,Math.PI);arc(ri+rad,-h+rad,Math.PI,Math.PI*1.5);o.push(o[0]);return revolve(o,seg);}
// Thin-walled vessel (outer wall, inner wall, end plates) as one rounded shell of wall thickness w.
const vesselGeo=(ri,ro,len,w,rad=.05)=>{const g=[shellGeo(ri,ri+w,len,w*.45),shellGeo(ro-w,ro,len,w*.45)];for(const s of [1,-1]){const e=new T.RingGeometry(ri+w*.5,ro-w*.5,96,1);e.translate(0,0,s*(len/2-w/2));g.push(e);}return g;};
const at=(g,x=0,y=Y,z=0)=>{g.translate(x,y,z);return g;};

export function createScanner(){
  const M=scannerMaterials(),root=new T.Group(),groups={},hl=highlighter();
  const G=(key)=>{const g=new T.Group();g.userData={system:key,offset:new T.Vector3(...EXPLODE[key])};groups[key]=g;root.add(g);return g;};
  const cover=G('cover'),vacuum=G('vacuum'),thermal=G('thermal'),helium=G('helium'),coils=G('coils'),cold=G('cold'),grad=G('gradient'),shim=G('shim'),rf=G('rf'),liner=G('liner');
  const table=G('table'),headcoil=new T.Group();headcoil.userData={system:'headcoil',offset:new T.Vector3(...EXPLODE.headcoil)};groups.headcoil=headcoil;
  const sys=(g)=>g.userData.system;
  const C=GEO.cover,zf=C.len/2,zr=-C.len/2;

  // ---------- covers: boxy body with a big front disc, funnels, Select&GO displays, jog wheels, labels ----------
  const body=new T.Shape(),W=C.w/2,H=C.h,rt=.42,rb=.12,inset=.06;
  {const bv=.035,X=W-bv,y0=bv,y1=H-bv;body.moveTo(-X+rb,y0);body.lineTo(X-rb,y0);body.quadraticCurveTo(X,y0,X,y0+rb);body.lineTo(X,y1-rt);body.quadraticCurveTo(X,y1,X-rt,y1);body.lineTo(-X+rt,y1);body.quadraticCurveTo(-X,y1,-X,y1-rt);body.lineTo(-X,y0+rb);body.quadraticCurveTo(-X,y0,-X+rb,y0);}
  const hole=new T.Path();hole.absarc(0,Y,C.funnelF+.02,0,Math.PI*2,true);body.holes.push(hole);
  const bodyLen=C.len-.16,bg=new T.ExtrudeGeometry(body,{depth:bodyLen-.08,bevelEnabled:true,bevelThickness:.04,bevelSize:.035,bevelSegments:4,curveSegments:40});bg.translate(0,0,-(bodyLen-.08)/2-.04);bg.computeVertexNormals();
  mesh(bg,M.cover,cover,{sys:'cover'});
  // skirt band and side recess panels
  mesh(roundedBox(C.w-.02,.11,bodyLen+.02,.03),M.coverDark,cover,{p:[0,.065,-.01],sys:'cover'});
  for(const s of [1,-1]){mesh(roundedBox(1.05,1.15,.02,.08),M.coverSide,cover,{p:[s*(W+.012),1.2,-.05],r:[0,Math.PI/2,0],sys:'cover'});mesh(roundedBox(.012,.012,1.3,.006),M.trim,cover,{p:[s*(W+.016),.45,-.05],sys:'cover'});}
  // front disc (slightly domed ring) and rear plate
  const disc=new T.Shape();disc.absarc(0,0,C.ring/2,0,Math.PI*2,false);const dh=new T.Path();dh.absarc(0,0,C.funnelF,0,Math.PI*2,true);disc.holes.push(dh);
  const dg=new T.ExtrudeGeometry(disc,{depth:.03,bevelEnabled:true,bevelThickness:.035,bevelSize:.03,bevelSegments:6,curveSegments:96});dg.translate(0,Y,zf-.1);dg.computeVertexNormals();mesh(dg,M.cover,cover,{sys:'cover'});
  const rdisc=new T.Shape();rdisc.absarc(0,0,C.ring/2-.04,0,Math.PI*2,false);const rh=new T.Path();rh.absarc(0,0,C.funnelR,0,Math.PI*2,true);rdisc.holes.push(rh);
  const rg=new T.ExtrudeGeometry(rdisc,{depth:.02,bevelEnabled:true,bevelThickness:.02,bevelSize:.02,bevelSegments:4,curveSegments:96});rg.translate(0,Y,zr+.06);rg.computeVertexNormals();mesh(rg,M.coverSide,cover,{sys:'cover'});
  // funnels: curved trumpets from the disc to the bore liner
  const fun=(r0,z0,z1,r1)=>{const o=[];for(let i=0;i<=16;i++){const t=i/16,e=1-(1-t)*(1-t);o.push([lerp(r0,r1,e),lerp(z0,z1,t)]);}return o;};
  const ff=fun(GEO.liner.r+.012,zf-.46,zf-.02,C.funnelF);mesh(at(revolve(ff,96)),M.funnel,cover,{sys:'cover'});
  const fr=fun(GEO.liner.r+.012,zr+.4,zr+.05,C.funnelR);mesh(at(revolve(fr,96)),M.funnel,cover,{sys:'cover'});
  // bore light ring at the front funnel lip
  mesh(at(new T.TorusGeometry(C.funnelF-.005,.008,8,96),0,Y,zf-.02),M.glow,cover,{sys:'cover'});
  // Select&GO displays and jog wheels (per product photos), labels
  for(const s of [1,-1]){const g=new T.Group();g.position.set(s*.47,Y+.4,zf+.005);g.rotation.y=-s*.08;cover.add(g);
    mesh(roundedBox(.17,.24,.035,.012),M.screenFrame,g,{sys:'cover'});mesh(new T.PlaneGeometry(.135,.2),M.screen,g,{p:[0,0,.019],sys:'cover'});
    const k=new T.Group();k.position.set(s*.67,Y+.12,zf-.005);cover.add(k);
    mesh(new T.TorusGeometry(.055,.012,12,40),M.knob,k,{sys:'cover'});mesh(new T.CylinderGeometry(.046,.046,.02,40),M.knobDark,k,{r:[Math.PI/2,0,0],sys:'cover'});mesh(new T.CylinderGeometry(.03,.034,.03,40),M.knob,k,{p:[0,0,.012],r:[Math.PI/2,0,0],sys:'cover'});}
  mesh(new T.PlaneGeometry(.3,.15),M.logo,cover,{p:[.42,Y+.8,zf+.012],sys:'cover',shadow:false});
  const lab=mesh(new T.PlaneGeometry(.4,.1),M.vidaLabel,cover,{p:[-.6,Y-.3,zf+.03],sys:'cover',shadow:false});lab.rotation.y=.12;lab.rotation.z=.12;

  // ---------- magnet: vacuum vessel, thermal shield, helium vessel, coils on their former ----------
  const vv=GEO.vacuum;for(const g of vesselGeo(vv.ri,vv.ro,vv.len,vv.wall))mesh(at(g),M.steel,vacuum,{sys:'vacuum'});
  for(const sx of [1,-1])for(const sz of [1,-1]){mesh(roundedBox(.26,.08,.16,.01),M.foot,vacuum,{p:[sx*GEO.feet.x,.04,sz*GEO.feet.z],sys:'vacuum'});
    mesh(roundedBox(.12,.32,.14,.02),M.steelDark,vacuum,{p:[sx*GEO.feet.x*.86,.22,sz*GEO.feet.z],r:[0,0,sx*.55],sys:'vacuum'});}
  // service neck on top (penetrates every layer to the helium vessel)
  mesh(at(new T.CylinderGeometry(.11,.11,.08,32),0,Y+vv.ro+.03,GEO.turret.z),M.steel,vacuum,{sys:'vacuum'});
  const th=GEO.thermal;for(const g of vesselGeo(th.ri,th.ro,th.len,th.wall))mesh(at(g),M.alu,thermal,{sys:'thermal'});
  const he=GEO.helium;for(const g of vesselGeo(he.ri,he.ro,he.len,he.wall))mesh(at(g),M.heliumVessel,helium,{sys:'helium'});
  const lheMesh=mesh(at(shellGeo(he.ri+he.wall+.004,he.ro-he.wall-.004,he.len-2*he.wall-.01,.01)),M.lhe,helium,{sys:'helium',keep:true,shadow:false});lheMesh.userData.lhe=true;
  // coil former and the windings (positions and cross-sections from the solved design)
  mesh(at(shellGeo(GEO.former.r-.012,GEO.former.r+.018,GEO.former.len,.006)),M.former,coils,{sys:'coils'});
  for(const c of MAGNET.coils)for(const s of [1,-1]){const ri=c.shield?c.a:c.a,ro=ri+c.build,w=Math.max(c.width,.02);
    mesh(at(shellGeo(ri,ro,w,.008,96,3),0,Y,s*c.z),c.shield?M.windingShield:M.winding,coils,{sys:'coils'});
    if(c.shield)for(const b of [-1,1])mesh(at(shellGeo(c.a-.02,c.a+.002,.02,.006,96,2),0,Y,s*c.z+b*(w/2+.012)),M.former,coils,{sys:'coils'});}
  for(const k of [0,1,2,3,4,5])mesh(new T.BoxGeometry(.03,.25,.05),M.former,coils,{p:[Math.cos(k*Math.PI/3)*.74,Y+Math.sin(k*Math.PI/3)*.74,0],r:[0,0,k*Math.PI/3+Math.PI/2],sys:'coils'});
  // cold head, turret, compressor hoses, quench line stub (quench pipe to the roof is shown in the safety mode)
  const tz=GEO.turret.z,ty=Y+vv.ro;
  mesh(at(new T.CylinderGeometry(.17,.17,.03,40),0,ty+.035,tz),M.steelDark,cold,{sys:'cold'});mesh(at(new T.CylinderGeometry(.075,.085,.05,32),0,ty+.07,tz),M.coldHead,cold,{sys:'cold'});
  for(let i=0;i<3;i++)mesh(new T.TorusGeometry(.082,.008,8,32),M.steelDark,cold,{p:[0,ty+.075+i*.025,tz],r:[Math.PI/2,0,0],sys:'cold'});
  mesh(at(new T.CylinderGeometry(.09,.09,.08,32),.26,ty+.06,tz-.05),M.steel,cold,{sys:'cold'});
  for(const s of [-1,1])mesh(tube([[s*.05,ty+.11,tz],[s*.07,ty+.1,tz-.15],[s*.14,ty+.02,tz-.36],[s*.24,ty-.25,zr+.06]],.016,40,10),M.hose,cold,{sys:'cold'});
  mesh(at(new T.CylinderGeometry(.06,.06,.1,24),-.25,ty+.06,tz-.05),M.quench,cold,{sys:'cold'});
  const quenchPipe=mesh(at(new T.CylinderGeometry(.065,.065,1.6,24),-.25,ty+.85,tz-.05),M.quench,root,{keep:true});quenchPipe.visible=false;

  // ---------- inside the bore: gradient coil, shim trays, RF body coil, liner ----------
  const gr=GEO.grad;mesh(at(shellGeo(gr.ri,gr.ro,gr.len,.012)),M.epoxy,grad,{sys:'gradient',keep:true,shadow:false});
  for(const s of [1,-1])mesh(at(new T.RingGeometry(gr.ri,gr.ro,96),0,Y,s*(gr.len/2-.001)),M.epoxyEnd,grad,{sys:'gradient'});
  const gw={x:new T.Group(),y:new T.Group(),z:new T.Group()},wmat={x:M.copperX,y:M.copperY,z:M.copperZ};
  for(const ax of ['x','y','z']){grad.add(gw[ax]);gw[ax].userData.keep=true;for(const w of gradientWires(ax))mesh(tube(w.pts.map(p=>[p[0],p[1]+Y,p[2]]),.0055,Math.min(200,w.pts.length*3),6,false),wmat[ax],gw[ax],{sys:'gradient',shadow:false});
    for(const w of gradientWires(ax,GRAD.shieldA).filter((_,i)=>i%2===0))mesh(tube(w.pts.map(p=>[p[0],p[1]+Y,p[2]]),.004,Math.min(160,w.pts.length*2),5,false),M.copper,grad,{sys:'gradient',shadow:false});}
  for(const s of [-1])for(let k=0;k<4;k++){const a=k*Math.PI/2+.4;mesh(tube([[Math.cos(a)*.43,Y+Math.sin(a)*.43,s*(gr.len/2)],[Math.cos(a)*.5,Y+Math.sin(a)*.5,s*(gr.len/2+.03)],[Math.cos(a)*.62,Y+Math.sin(a)*.6,s*(gr.len/2+.02)]],.012,16,8),M.water,grad,{sys:'gradient'});}
  const sh=GEO.shim;for(let k=0;k<sh.trays;k++){const a=k/sh.trays*Math.PI*2,x=Math.cos(a)*sh.r,y=Math.sin(a)*sh.r;mesh(new T.BoxGeometry(sh.w,sh.t,sh.len),M.shimTray,shim,{p:[x,Y+y,0],r:[0,0,a+Math.PI/2],sys:'shim'});}
  const pockets=[];for(let k=0;k<sh.trays;k++)for(let j=0;j<16;j++){const n=Math.floor(hash(k*31+j*7)*4);if(n)pockets.push([k,j,n]);}
  const iron=new T.InstancedMesh(new T.BoxGeometry(sh.w*.7,.006,.06),M.shimIron,pockets.reduce((s,q)=>s+q[2],0));let ii=0;const mm=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler();
  for(const [k,j,n] of pockets){const a=k/sh.trays*Math.PI*2;for(let l=0;l<n;l++){const r=sh.r+sh.t/2+.003+l*.0065;e.set(0,0,a+Math.PI/2);q.setFromEuler(e);mm.compose(V(Math.cos(a)*r,Y+Math.sin(a)*r,-sh.len/2+.06+j*(sh.len-.12)/15),q,V(1,1,1));iron.setMatrixAt(ii++,mm);}}
  iron.userData.system='shim';iron.userData.keep=true;shim.add(iron);
  // RF: shield, former, 16 rungs with their own materials (current shown as glow), end rings and capacitors
  mesh(at(shellGeo(RF.shieldR,RF.shieldR+.002,1.2,.001,96,1)),M.rfShield,rf,{sys:'rf',keep:true,shadow:false});
  mesh(at(shellGeo(RF.r-.012,RF.r-.006,RF.len+.12,.002,96,1)),M.rfFormer,rf,{sys:'rf',keep:true,shadow:false});
  const rungs=[];for(let k=0;k<RF.rungs;k++){const a=k/RF.rungs*Math.PI*2,mat=M.copper.clone();mat.emissive=new T.Color(0xff6a2a);mat.emissiveIntensity=0;
    rungs.push(mesh(new T.BoxGeometry(.024,.003,RF.len),mat,rf,{p:[Math.cos(a)*RF.r,Y+Math.sin(a)*RF.r,0],r:[0,0,a+Math.PI/2],sys:'rf',keep:true}));}
  for(const s of [1,-1]){mesh(at(new T.TorusGeometry(RF.r,.006,8,96),0,Y,s*RF.len/2),M.copper,rf,{sys:'rf'});mesh(at(new T.TorusGeometry(RF.r,.006,8,96),0,Y,s*(RF.len/2-.035)),M.copper,rf,{sys:'rf'});
    for(let k=0;k<RF.rungs;k++){const a=(k+.5)/RF.rungs*Math.PI*2;mesh(new T.BoxGeometry(.016,.012,.012),M.cap,rf,{p:[Math.cos(a)*(RF.r+.004),Y+Math.sin(a)*(RF.r+.004),s*(RF.len/2-.018)],r:[0,0,a],sys:'rf'});}}
  const L=GEO.liner;mesh(at(shellGeo(L.r,L.r+L.t,L.len,.003,96,2)),M.liner,liner,{sys:'liner'});
  mesh(new T.BoxGeometry(.05,.004,1.3),M.led,liner,{p:[0,Y+L.r-.001,0],sys:'liner'});
  for(const s of [-1,1])mesh(new T.CylinderGeometry(.012,.012,.006,16),M.dark,liner,{p:[s*.12,Y+L.r-.002,-.45],sys:'liner'});

  // ---------- dockable table (per planning: 247 cm long, 76 cm wide) ----------
  const base=new T.Group(),lift=new T.Group(),top=new T.Group(),column=new T.Group();table.add(base,column,lift);lift.add(top);
  const bz0=TABLE.z0+.12,bz1=bz0+TABLE.baseLen;
  mesh(roundedBox(TABLE.baseW,.07,TABLE.baseLen,.03),M.tableGrey,base,{p:[0,.12,(bz0+bz1)/2],sys:'table'});
  mesh(roundedBox(TABLE.baseW-.08,.05,.38,.02),M.slat,base,{p:[0,.07,bz0+.22],sys:'table'});
  for(const sx of [1,-1])for(const zz of [bz0+.08,bz1-.08]){mesh(new T.CylinderGeometry(.055,.055,.035,24),M.wheel,base,{p:[sx*(TABLE.baseW/2-.03),.055,zz],r:[0,0,Math.PI/2],sys:'table'});mesh(new T.CylinderGeometry(.025,.025,.04,16),M.wheelHub,base,{p:[sx*(TABLE.baseW/2-.03),.055,zz],r:[0,0,Math.PI/2],sys:'table'});
    mesh(roundedBox(.05,.06,.07,.01),M.dark,base,{p:[sx*(TABLE.baseW/2-.03),.125,zz],sys:'table'});}
  mesh(roundedBox(.5,.04,.03,.01),M.tableGrey,base,{p:[0,.2,bz1-.05],sys:'table'});
  // stacked slats of the column (its height follows the lift)
  for(let i=0;i<7;i++)mesh(roundedBox(.5,.055,.58,.025),M.slat,column,{p:[0,.5/7*(i+.5),0],sys:'table',keep:true});column.position.set(0,.155,bz0+.62);
  // carriage under the top, red stop button, foot-end handle
  mesh(roundedBox(.5,.1,1.35,.04),M.tableGrey,lift,{p:[0,-.12,bz0+.6],sys:'table'});
  mesh(new T.CylinderGeometry(.018,.018,.012,24),M.red,lift,{p:[.252,-.1,TABLE.z0+.16],r:[0,0,Math.PI/2],sys:'table'});
  mesh(roundedBox(.1,.035,.06,.015),M.tableGrey,lift,{p:[.25,-.15,TABLE.z0+.08],sys:'table'});
  // sliding top: slab, side rails, mattress; its origin is the magnet end at the top surface
  top.position.z=TABLE.z0;
  mesh(roundedBox(TABLE.topW,.05,TABLE.topLen,.022),M.tableTop,top,{p:[0,-.035,TABLE.topLen/2],sys:'table'});
  for(const s of [1,-1])mesh(roundedBox(.03,.03,TABLE.topLen-.2,.012),M.tableGrey,top,{p:[s*(TABLE.topW/2-.05),-.075,TABLE.topLen/2+.05],sys:'table'});
  mesh(roundedBox(TABLE.topW-.04,.04,TABLE.topLen-.12,.018),M.pad,top,{p:[0,.01,TABLE.topLen/2+.04],sys:'table'});
  mesh(roundedBox(.5,.05,.18,.02),M.tableTop,top,{p:[0,.0,TABLE.topLen+.02],sys:'table'});
  // head/neck coil: lower cradle on the top, upper half with the face window lowers onto the head
  const hz=PATIENT.crownMargin+PATIENT.headR+.02,hy=PATIENT.headR+.05;top.add(headcoil);headcoil.position.set(0,0,0);
  const cradle=new T.Group(),upper=new T.Group();headcoil.add(cradle,upper);
  const half=(r0,r1,len,a0,a1)=>{const g=new T.CylinderGeometry(r1,r1,len,40,1,true,a0,a1-a0),gi=new T.CylinderGeometry(r0,r0,len,40,1,true,a0,a1-a0);g.rotateX(Math.PI/2);gi.rotateX(Math.PI/2);return [g,gi];};
  for(const g of half(.135,.155,.3,Math.PI/2,Math.PI*1.5))mesh(g,M.coilWhite,cradle,{p:[0,hy,hz],r:[0,0,0],sys:'headcoil'});
  mesh(roundedBox(.33,.05,.3,.02),M.coilWhite,cradle,{p:[0,.03,hz],sys:'headcoil'});
  mesh(new T.CylinderGeometry(.155,.155,.02,40,1,false,Math.PI/2,Math.PI),M.coilGrey,cradle,{p:[0,hy,hz-.15],r:[Math.PI/2,0,0],sys:'headcoil'});
  for(const s of [1,-1]){mesh(new T.CylinderGeometry(.155,.155,.06,40,1,true,-Math.PI/2+.05,Math.PI-.1),M.coilWhite,upper,{p:[0,0,s*.12],r:[Math.PI/2,0,0],sys:'headcoil'});}
  for(const a of [-.5,.5])mesh(new T.BoxGeometry(.03,.02,.18),M.coilWhite,upper,{p:[Math.sin(a)*.152,Math.cos(a)*.152,0],r:[0,0,-a],sys:'headcoil'});
  mesh(new T.BoxGeometry(.03,.02,.18),M.coilWhite,upper,{p:[.148,.03,0],r:[0,0,-1.38],sys:'headcoil'});mesh(new T.BoxGeometry(.03,.02,.18),M.coilWhite,upper,{p:[-.148,.03,0],r:[0,0,1.38],sys:'headcoil'});
  mesh(new T.PlaneGeometry(.1,.05),M.mirror,upper,{p:[0,.17,.06],r:[-2.2,0,0],sys:'headcoil'});
  upper.position.set(0,hy,hz);

  // ---------- bake static parts per system (keeps detail, cuts draw calls) ----------
  for(const g of [cover,vacuum,thermal,helium,coils,cold,grad,shim,rf,liner,base])bake(g);
  const meshes=[];root.traverse(o=>{if(o.isMesh){if(!o.userData.system){let p=o.parent;while(p&&!p.userData.system)p=p.parent;if(p)o.userData.system=p.userData.system;}if(o.userData.system)meshes.push(o);o.userData.base=o.material;}});
  const homes=new Map(Object.values(groups).map(g=>[g,g.position.clone()]));
  const exploded=new Set(['cover','vacuum','thermal','helium','coils','cold','gradient','shim','rf','liner','table','headcoil']);

  // Explode offsets per system at amount k (headcoil rides on the table; the table also slides back).
  function update({explode={},slide=0,tableY=TABLE.docked,coil=1,axis=null,G=0,rfPhase=null,rfAmp=0,time=0,showQuench=false,ghost=0,hide=[]}={}){
    for(const [g,h] of homes){const k=explode[g.userData.system]||0;if(g===headcoil)continue;g.position.copy(h).addScaledVector(g.userData.offset,k);}
    const hk=explode.headcoil||0;headcoil.position.set(0,EXPLODE.headcoil[1]*hk,-slide*0+0);
    top.position.z=TABLE.z0-slide;lift.position.y=tableY;column.scale.y=Math.max(.05,(tableY-.155-.17)/.5);
    upper.position.y=hy+lerp(.32,0,coil);upper.rotation.x=lerp(-.5,0,coil);
    for(const ax of ['x','y','z']){wmat[ax].emissive.set(ax==='x'?0xff7a2a:ax==='y'?0xffc030:0xff5d5d);wmat[ax].emissiveIntensity=axis===ax?.9*G:0;}
    for(let k=0;k<rungs.length;k++){const c=rfPhase==null?0:rungCurrent(k,rfPhase)*rfAmp;rungs[k].material.emissiveIntensity=Math.max(0,c)*1.6;rungs[k].material.emissive.set(c>=0?0xff6a2a:0x3a8bff);rungs[k].material.emissiveIntensity=Math.abs(c)*1.6;}
    quenchPipe.visible=showQuench;
    // ghost mode (coils mode): fade everything but the coils inside the bore
    const want=ghost?['gradient','rf']:null;for(const o of meshes){const show=(!want||want.includes(o.userData.system))&&!hide.includes(o.userData.system);o.visible=show||!!o.userData.ghostKeep;}
  }
  let sel=null;
  function select(key){if(key===sel)return;sel=key;for(const o of meshes)o.material=key&&o.userData.system===key?hl(o.userData.base):o.userData.base;}
  const clipped=new Set();root.traverse(o=>{if(o.isMesh)clipped.add(o.material);});rungs.forEach(r=>clipped.add(r.material));
  let level=new T.Plane(new T.Vector3(0,-1,0),Y+.5);
  function setClip(planes){for(const m of clipped){m.clippingPlanes=m===M.lhe?[...planes,level]:planes;m.needsUpdate=true;}}
  setClip([]);
  // label anchors (world, current pose)
  const anchorLocal={cover:[.75,Y+.85,zf],vacuum:[-.7,Y+.8,0],thermal:[-.62,Y+.72,-.3],helium:[-.55,Y+.6,.25],coils:[0,Y+.7,.6],cold:[0,Y+vv.ro+.16,GEO.turret.z],
    gradient:[-.32,Y+.32,.4],shim:[0,Y+.43,.55],rf:[.26,Y+.27,.2],liner:[0,Y+.36,.8],table:[.3,TABLE.docked,TABLE.z0+1.4],headcoil:[0,TABLE.docked+.3,TABLE.z0+.15]};
  function anchor(key){const g=groups[key],a=V(...anchorLocal[key]);if(key==='headcoil'||key==='table'){top.updateMatrixWorld(true);if(key==='headcoil')return V(0,hy+.17,hz).applyMatrix4(top.matrixWorld);return V(.3,0,1.2).applyMatrix4(top.matrixWorld);}return a.add(g.position);}
  return {root,groups,update,select,setClip,anchor,all:()=>meshes,top,M,rungs,quenchPipe,counts:{rungs:RF.rungs,trays:GEO.shim.trays,iron:iron.count,coils:MAGNET.coils.length*2}};
}
