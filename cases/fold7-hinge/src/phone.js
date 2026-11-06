import * as T from 'three';
import {PUBLIC,STACK,FLEX,LH,BODY,SPINE,PLATE,PIVOT,GEAR,ENGINES,RAILS,ENGINE_LEN,EXPLODE,PHONE_KEYS,HINGE_KEYS,flexState,halfPose,wingPose,armSlide,halfTurn,gearAngles,camLift} from './data.js';
import {mesh,cylY,highlighter} from './geo.js';
import {phoneMaterials} from './materials.js';
export const SC=.01;                        // scene units per mm
const H=PUBLIC.H,TD=STACK.tD,TOP=TD/2,BOT=-(PUBLIC.Topen-TD/2);   // display mid-plane at y = 0; back of the body at BOT
const DW=PUBLIC.Wopen/2-1.1,DH=H/2-1.1;     // inner display half-width / half-height (flat)
const SPINE_Y=-2.5;                         // spine bottom: folded width = closed glue height + half width − spine bottom ≈ 72.8 mm

// Rounded-outline slab on the x–z plane between y0 and y1 (mm). Outline points go counter-clockwise in (x, −z).
function slab(outline,y0,y1,bevel=0,holes=[]){const s=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)));for(const h of holes)s.holes.push(new T.Path(h.map(([x,z])=>new T.Vector2(x,-z)).reverse()));
  const d=Math.max(1e-3,y1-y0-2*bevel),g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:10});
  g.rotateX(-Math.PI/2);g.translate(0,y0+bevel,0);g.computeVertexNormals();return g;}
// Outline of a half from x0 (hinge side, square corners) to x1 (outer edge, rounded corners r), mirrored by sign s.
function halfOutline(s,x0,x1,hz,r){const pts=[],n=10;const X=v=>s*v;
  pts.push([X(x0),-hz]);for(let i=0;i<=n;i++){const a=-Math.PI/2+i/n*Math.PI/2;pts.push([X(x1-r+Math.cos(a)*r),-hz+r+Math.sin(a)*r]);}
  for(let i=0;i<=n;i++){const a=i/n*Math.PI/2;pts.push([X(x1-r+Math.cos(a)*r),hz-r+Math.sin(a)*r]);}pts.push([X(x0),hz]);return s>0?pts:pts.reverse();}
function rrect(cx,cz,w,l,r,n=8){const pts=[];const c=[[cx+w/2-r,cz-l/2+r,-Math.PI/2],[cx+w/2-r,cz+l/2-r,0],[cx-w/2+r,cz+l/2-r,Math.PI/2],[cx-w/2+r,cz-l/2+r,Math.PI]];
  for(const [x,z,a0] of c)for(let i=0;i<=n;i++){const a=a0+i/n*Math.PI/2;pts.push([x+Math.cos(a)*r,z+Math.sin(a)*r]);}return pts;}
// A C-shaped ring between two half outlines that share the hinge edge (x = 0): outer path, then the inner one backwards.
function ringOutline(outer,inner){return [...outer,...[...inner].reverse()];}
// Map UVs of a geometry onto the flat inner display (u across both halves, v along the hinge). s = side, x0 = glue offset.
function displayUV(g,s){const p=g.attributes.position,uv=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){const xf=s*(LH+Math.abs(p.getX(i)))*1;uv[i*2]=(xf+DW)/(2*DW);uv[i*2+1]=(DH-p.getZ(i))/(2*DH);}g.setAttribute('uv',new T.BufferAttribute(uv,2));return g;}

// A strip that follows the flex curve on both sides of the centre, between offsets o0..o1 from the mid-plane, z ∈ [z0, z1].
// ext > 0 continues it straight along each half for ext mm (the whole inner screen is then one seamless surface).
function makeStrip(o0,o1,z0,z1,ext=0){const NE=ext>0?12:0,N=(FLEX.N+NE)*2+1,pos=new Float32Array(N*8*3),uv=new Float32Array(N*8*2),idx=[];
  for(let i=0;i<N-1;i++){const a=i*8,b=(i+1)*8;idx.push(a,a+1,b, b,a+1,b+1);           // top (o1)
    idx.push(a+2,b+2,a+3, a+3,b+2,b+3);                                               // bottom (o0)
    idx.push(a+4,b+4,a+5, a+5,b+4,b+5);idx.push(a+6,a+7,b+6, b+6,a+7,b+7);}          // walls z0 and z1
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(idx);
  g.userData={o0,o1,z0,z1,N,NE,ext};return g;}
function poseStrip(g,st){const {o0,o1,z0,z1,N,NE,ext}=g.userData,p=g.attributes.position.array,uv=g.attributes.uv.array,pts=st.pts,M=pts.length-1,half=(N-1)/2,e=pts[M];
  for(let i=0;i<N;i++){const k=i-half,sg=k<0?-1:1,ak=Math.abs(k);let x,y,a,sArc;
    if(ak<=M){const q=pts[ak];x=sg*q.x;y=q.y;a=sg*q.a;sArc=sg*q.s;}
    else{const t=(ak-M)/NE*ext,ca=Math.cos(e.a),sa=Math.sin(e.a);x=sg*(e.x+ca*t);y=e.y+sa*t;a=sg*e.a;sArc=sg*(e.s+t);}
    const nx=-Math.sin(a),ny=Math.cos(a);
    const put=(j,o,z)=>{p[(i*8+j)*3]=x+nx*o;p[(i*8+j)*3+1]=y+ny*o;p[(i*8+j)*3+2]=z;uv[(i*8+j)*2]=(sArc+DW)/(2*DW);uv[(i*8+j)*2+1]=(DH-z)/(2*DH);};
    put(0,o1,z0);put(1,o1,z1);put(2,o0,z0);put(3,o0,z1);put(4,o1,z0);put(5,o0,z0);put(6,o1,z1);put(7,o0,z1);}
  g.attributes.position.needsUpdate=true;g.attributes.uv.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();}
// Gear: a thin toothed disc along z.
function gearGeo(r,teeth,len){const s=new T.Shape(),n=teeth*4;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,q=i%4,rr=q<2?r+.07:r-.07;const v=new T.Vector2(Math.cos(a)*rr,Math.sin(a)*rr);i?s.lineTo(v.x,v.y):s.moveTo(v.x,v.y);}
  const g=new T.ExtrudeGeometry(s,{depth:len,bevelEnabled:false,curveSegments:2});g.translate(0,0,-len/2);g.computeVertexNormals();return g;}
const zCyl=(r,len,seg=20)=>{const g=new T.CylinderGeometry(r,r,len,seg);g.rotateX(Math.PI/2);return g;};
// Arc rail: a curved bracket centred on a pivot (x–y plane), thickness along z.
function arcGeo(r0,r1,a0,a1,len){const s=new T.Shape(),n=16;for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;i?s.lineTo(Math.cos(a)*r1,Math.sin(a)*r1):s.moveTo(Math.cos(a)*r1,Math.sin(a)*r1);}
  for(let i=n;i>=0;i--){const a=a0+(a1-a0)*i/n;s.lineTo(Math.cos(a)*r0,Math.sin(a)*r0);}const g=new T.ExtrudeGeometry(s,{depth:len,bevelEnabled:false,curveSegments:16});g.translate(0,0,-len/2);g.computeVertexNormals();return g;}

export function createPhone(){
  const M=phoneMaterials(),hl=highlighter();
  const root=new T.Group();root.scale.setScalar(SC);                 // hinge frame, mm inside
  const sys={};for(const k of [...PHONE_KEYS,...HINGE_KEYS])sys[k]=[];
  const reg=(key,parent,name='')=>{const g=new T.Group();g.name=key+name;g.userData.system=key;parent.add(g);sys[key].push(g);return g;};
  const counts={gears:0,springs:0,rails:0,parts:0};
  const halves={},all=[];
  // ---------- the two halves ----------
  for(const s of [-1,1]){const half=new T.Group();half.name=s<0?'left':'right';root.add(half);halves[s]=half;
    const Wb=BODY.half,r=BODY.corner;
    // frame: the aluminium body + the thin back lip reaching under the hinge
    const fr=reg('frame',half,s);
    mesh(slab(halfOutline(s,0,Wb,H/2,r),BOT+BODY.glass,-TOP,.28),M.frame,fr,{sys:'frame'});
    const lip=slab(halfOutline(s,-BODY.lip,.6,H/2-.4,.01),BOT,BOT+BODY.skin,.18);mesh(lip,M.frame,fr,{sys:'frame'});
    // metal rail along the top edge of the frame (the polished chamfer that frames the screen)
    mesh(slab(halfOutline(s,0,Wb,H/2,r),-TOP-.25,-TOP-.02,.08),M.frameEdge,fr,{sys:'frame'});
    // display (rigid part) and its titanium plate
    const dg=reg('display',half,s),pg=reg('plate',half,s);
    mesh(slab(halfOutline(s,.05,DW-LH,DH,r-1.1),-.1,TOP-.15,0),M.stack,dg,{sys:'display'});
    mesh(slab(halfOutline(s,0,Wb-.15,H/2-.15,r-.15),-.1,TOP-.1),M.bezel,dg,{sys:'display'});
    mesh(slab(halfOutline(s,0,DW-LH,DH,r-1.1),-TOP,-.1,0),M.titanium,pg,{sys:'plate'});
    // inside: board + battery (two cells, one per half), flex cable pads
    const ig=reg('inside',half,s),yI=BOT+BODY.glass+.15;
    if(s>0){mesh(slab(rrect(Wb*.52,42,Wb*.8,58,3),yI,yI+.9),M.board,ig,{sys:'inside'});for(const [cx,cz,w,l] of [[Wb*.3,52,9,9],[Wb*.6,36,12,10],[Wb*.75,58,6,8]])mesh(slab(rrect(cx,cz,w,l,.8),yI+.9,yI+1.5),M.chip,ig,{sys:'inside'});
      mesh(slab(rrect(Wb*.5,-30,Wb*.78,82,2),yI,yI+2.6),M.battery,ig,{sys:'inside'});}
    else{mesh(slab(rrect(-Wb*.5,-8,Wb*.8,108,2),yI,yI+2.6),M.battery,ig,{sys:'inside'});mesh(slab(rrect(-Wb*.45,62,Wb*.7,18,2),yI,yI+.9),M.board,ig,{sys:'inside'});}
    mesh(slab(rrect(s*4,36,6,12,.5),yI,yI+.25),M.flexCable,ig,{sys:'inside'});
    // back: right half = back glass + camera island; left half = cover screen (in its own system)
    if(s>0){const bg=reg('back',half,s);mesh(slab(halfOutline(s,.3,Wb-.25,H/2-.25,r-.25),BOT,BOT+BODY.glass,.12),M.back,bg,{sys:'back'});
      const c={...BODY.cam,z:-BODY.cam.z},isl=slab(rrect(c.x,c.z,c.w,c.l,c.w/2),BOT-c.h,BOT,.25);mesh(isl,M.back,bg,{sys:'back'});
      for(let i=0;i<3;i++){const z=c.z+c.l/2-c.w/2-i*(c.l-c.w)/2;const ring=new T.CylinderGeometry(4.3,4.3,.6,40);mesh(ring,M.lensRing,bg,{p:[c.x,BOT-c.h-.3,z],sys:'back'});
        mesh(new T.CylinderGeometry(3.2,3.2,.62,40),M.lens,bg,{p:[c.x,BOT-c.h-.31,z],sys:'back'});mesh(new T.CircleGeometry(1.4,24),M.lensBlue,bg,{p:[c.x,BOT-c.h-.63,z],r:[Math.PI/2,0,0],sys:'back'});}
      mesh(new T.CylinderGeometry(1.5,1.5,.3,24),M.flash,bg,{p:[c.x-c.w/2-4,BOT-.15,c.z+8],sys:'back'});mesh(new T.CylinderGeometry(1,1,.3,20),M.lens,bg,{p:[c.x-c.w/2-4,BOT-.15,c.z+1],sys:'back'});
      const logo=new T.PlaneGeometry(22,3.2);mesh(logo,M.logo,bg,{p:[Wb*.5,BOT-.01,H*.3],r:[Math.PI/2,0,Math.PI/2],sys:'back'});
      // inner selfie punch hole, top-right of the inner display
      mesh(new T.CylinderGeometry(1.1,1.1,.05,24),M.port,dg,{p:[Wb-14,TOP+.02,-(H/2-8)],sys:'display'});}
    else{const cg=reg('cover',half,s);mesh(slab(halfOutline(s,.3,Wb-.25,H/2-.25,r-.25),BOT,BOT+BODY.coverGlass,.12),M.glass,cg,{sys:'cover'});
      // the cover screen faces down (−y) on the left half; seen from below with the top (−z) up, its u runs along −x
      const cw=64.9,ch=151.4,cx=-(Wb-cw/2-2.2),down=new T.Matrix4().makeBasis(new T.Vector3(-1,0,0),new T.Vector3(0,0,-1),new T.Vector3(0,-1,0));
      mesh(new T.PlaneGeometry(cw,ch).applyMatrix4(down),M.cover,cg,{p:[cx,BOT-.01,0],sys:'cover'});
      mesh(new T.CircleGeometry(1.2,24).applyMatrix4(down),M.port,cg,{p:[cx,BOT-.02,-(ch/2-6)],sys:'cover'});
      // side keys on the outer edge and the USB-C port on the bottom edge
      for(const [z,l] of [[-18,13],[-44,24]])mesh(new T.BoxGeometry(.6,1.3,l),M.button,fr,{p:[-(Wb+.25),(BOT-TOP)/2,z],sys:'frame'});
      mesh(new T.BoxGeometry(8.4,2.4,.6),M.port,fr,{p:[-Wb*.5,(BOT-TOP)/2,H/2-.25],sys:'frame'});}
    for(const zz of [-1,1])for(let i=0;i<5;i++)mesh(new T.CylinderGeometry(.35,.35,.4,10),M.port,fr,{p:[s*(Wb*.62+i*1.2),(BOT-TOP)/2,zz*(H/2-.1)],r:[Math.PI/2,0,0],sys:'frame'});
  }
  // ---------- the flex region (lives in the hinge frame) ----------
  const flexD=reg('display',root,'-flex'),flexP=reg('plate',root,'-flex'),flexI=reg('inside',root,'-flex');
  const stripTop=makeStrip(-.1,TOP,-DH,DH,DW-LH),stripPlate=makeStrip(-TOP,-.1,-DH,DH);
  const sTop=mesh(stripTop,M.inner,flexD,{sys:'display',shadow:false}),sPlate=mesh(stripPlate,M.lattice,flexP,{sys:'plate'});
  for(const m of [sTop,sPlate])m.userData.dynamic=true;
  // ---------- hinge ----------
  // spine / hinge cover: a channel 8.9 mm wide from the spine bottom up to the wing plates, with end caps
  const sp=reg('spine',root),hw=SPINE.w/2,sh=new T.Shape(),top=-.95,bot=SPINE_Y,rc=1.6;
  sh.moveTo(-hw,top);sh.lineTo(-hw,bot+rc);sh.quadraticCurveTo(-hw,bot,-hw+rc,bot);sh.lineTo(hw-rc,bot);sh.quadraticCurveTo(hw,bot,hw,bot+rc);sh.lineTo(hw,top);sh.lineTo(hw-.45,top);sh.lineTo(hw-.45,bot+.45+rc*.6);sh.quadraticCurveTo(hw-.45,bot+.45,hw-.45-rc*.6,bot+.45);sh.lineTo(-hw+.45+rc*.6,bot+.45);sh.quadraticCurveTo(-hw+.45,bot+.45,-hw+.45,bot+.45+rc*.6);sh.lineTo(-hw+.45,top);sh.closePath();
  const spg=new T.ExtrudeGeometry(sh,{depth:SPINE.len,bevelEnabled:true,bevelThickness:.25,bevelSize:.15,bevelSegments:3,curveSegments:16});spg.translate(0,0,-SPINE.len/2);spg.computeVertexNormals();mesh(spg,M.spine,sp,{sys:'spine'});
  // centre plate (notched at the engines)
  const cp=reg('center',root),segs=[[-DH+2,ENGINES[0]-ENGINE_LEN/2-.5],[ENGINES[0]+ENGINE_LEN/2+.5,ENGINES[1]-ENGINE_LEN/2-.5],[ENGINES[1]+ENGINE_LEN/2+.5,DH-2]];
  for(const [z0,z1] of segs)mesh(new T.BoxGeometry(PLATE.center*2,.28,z1-z0),M.center,cp,{p:[0,-TOP-.15,(z0+z1)/2],sys:'center'});
  // wing plates (posed each frame) with rail followers underneath
  const wg=reg('wings',root),wings={};
  for(const s of [-1,1]){const g=new T.Group();wg.add(g);wings[s]=g;mesh(new T.BoxGeometry(FLEX.Lp+.2,PLATE.t,2*DH-3),M.wing,g,{sys:'wings'});
    for(const z of RAILS){mesh(new T.BoxGeometry(1.6,.5,3),M.steel,g,{p:[-s*.2,-.35,z],sys:'wings'});counts.rails++;}}
  // arc rails on the spine (one per multi-rail station and side), centred on the swing pivot
  for(const s of [-1,1])for(const z of RAILS){const a=arcGeo(1.15,1.55,s>0?-Math.PI*.95:-Math.PI*.05,s>0?-Math.PI*.55:-Math.PI*.45,2.6);mesh(a,M.steel,wg,{p:[s*PIVOT.x,PIVOT.y,z],sys:'wings'});}
  // engines: swing arms, slide blocks, the four-gear row, cams and disc springs
  const ag=reg('arms',root),gg=reg('sync',root),cg=reg('cam',root),arms={},gears=[],cams=[],springs=[];
  for(const z0 of ENGINES){
    for(const s of [-1,1]){const arm=new T.Group();arm.position.set(s*PIVOT.x,PIVOT.y,z0);ag.add(arm);(arms[s]??=[]).push(arm);
      // arm body: from the root around the pivot out to the slider, offset outward from the display (v = −1.2..−1.6)
      const len=9.2,bar=new T.BoxGeometry(len,.4,ENGINE_LEN*.42);bar.translate(s*(len/2+.6),-1.4,0);mesh(bar,M.arm,arm,{sys:'arms'});
      const hub=arcGeo(.2,1.62,s>0?-Math.PI:-Math.PI*.0,s>0?-Math.PI*.42:-Math.PI*.58,ENGINE_LEN*.42);mesh(hub,M.arm,arm,{sys:'arms'});
      const sl=new T.Mesh(new T.BoxGeometry(2.2,.9,ENGINE_LEN*.55),M.slider);sl.castShadow=sl.receiveShadow=true;sl.userData.system='arms';arm.add(sl);sl.userData.slider=s;arm.userData.slider=sl;}
    GEAR.x.forEach((x,i)=>{const g=new T.Group();g.position.set(x,GEAR.y,z0-ENGINE_LEN/2+1.2);gg.add(g);mesh(gearGeo(GEAR.r,GEAR.teeth,1.4),M.gear,g,{sys:'sync'});mesh(zCyl(.17,ENGINE_LEN-1),M.steel,g,{p:[0,0,ENGINE_LEN/2-1.2],sys:'sync'});g.userData.i=i;gears.push(g);counts.gears++;});
    // cams on the two idler shafts, disc-spring stacks behind them, a retaining block at the end
    for(const i of [1,2]){const x=GEAR.x[i],cam=new T.Group();cam.position.set(x,GEAR.y,z0);cg.add(cam);
      const prof=new T.Shape();for(let k=0;k<=48;k++){const a=k/48*Math.PI*2,rr=.38+.05*Math.cos(a*2);k?prof.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):prof.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);}
      const cgeo=new T.ExtrudeGeometry(prof,{depth:1.2,bevelEnabled:false});cgeo.translate(0,0,-.6);mesh(cgeo,M.cam,cam,{sys:'cam'});cams.push({g:cam,i});
      const st=new T.Group();st.position.set(x,GEAR.y,z0);cg.add(st);for(let k=0;k<7;k++){const d=new T.Mesh(new T.CylinderGeometry(.41,.3,.22,24,1,true),M.spring);d.rotation.x=k%2?Math.PI/2:-Math.PI/2;d.userData.k=k;d.castShadow=true;d.userData.system='cam';st.add(d);counts.springs++;}springs.push(st);}
    mesh(new T.BoxGeometry(3.1,.9,1),M.steelDark,cg,{p:[0,GEAR.y,z0+ENGINE_LEN/2-.6],sys:'cam'});
  }
  root.traverse(o=>{if(o.isMesh)counts.parts++;});
  root.traverse(o=>{if(o.isMesh){all.push(o);o.userData.base=o.material;}});
  // anchors for labels (mm, hinge frame, flat & exploded)
  const ANCH={display:[30,TOP,-20],plate:[-25,-TOP,-30],frame:[BODY.half+LH-3,BOT/2,-50],cover:[-(BODY.half+LH)*.55,BOT,10],inside:[LH+BODY.half*.5,BOT+3,40],back:[LH+BODY.cam.x,BOT-2,-BODY.cam.z],
    spine:[0,SPINE_Y,-40],center:[0,-.3,20],wings:[-6,-.4,-20],arms:[6,-2,ENGINES[1]],sync:[0,GEAR.y,ENGINES[0]-6],cam:[1,GEAR.y,ENGINES[1]]};

  const ghostMat=new T.MeshStandardMaterial({color:0x9fb4cc,transparent:true,opacity:.16,depthWrite:false,roughness:.4,side:T.DoubleSide});
  let lastAlpha=null,lastLook='';
  function update({alpha=180,explode={},hide=[],selected=null,ghost=[]}={}){
    // pose
    if(alpha!==lastAlpha){lastAlpha=alpha;const st=flexState(alpha);
      for(const s of [-1,1]){const h=halves[s];h.position.set(s*st.end.x,st.end.y,0);h.rotation.z=s*st.end.a;}
      poseStrip(stripTop,st);poseStrip(stripPlate,st);
      const w=wingPose(alpha);for(const s of [-1,1]){wings[s].position.set(s*w.x,w.y,0);wings[s].rotation.z=s*w.a;}
      const th=halfTurn(alpha),sl=armSlide(alpha),ga=gearAngles(th);
      for(const s of [-1,1])for(const a of arms[s]){a.rotation.z=s*th;a.userData.slider.position.set(s*sl.u,sl.v-1.4+.35,0);}
      for(const g of gears)g.rotation.z=ga[g.userData.i]+(g.userData.i%2?Math.PI/GEAR.teeth:0);
      const lift=camLift(th);for(const c of cams)c.g.rotation.z=(c.i===1?1:-1)*th;
      for(const st2 of springs){const pitch=.3-lift*.6;st2.children.forEach(d=>d.position.z=.75+d.userData.k*pitch);}
    }
    // explode and visibility
    for(const [k,list] of Object.entries(sys)){const f=explode[k]||0,o=EXPLODE[k];for(const g of list){g.position.set(o[0]*f,o[1]*f,o[2]*f);g.visible=!hide.includes(k);}}
    const look=selected+'|'+ghost.join();if(look!==lastLook){lastLook=look;for(const m of all){const k=m.userData.system,b=m.userData.base;m.material=ghost.includes(k)?ghostMat:selected&&k===selected?(Array.isArray(b)?b.map(hl):hl(b)):b;}}
  }
  const v=new T.Vector3();
  return {root,M,sys,halves,wings,arms,gears,counts,update,
    all:()=>all,groups:sys,
    anchor:(k,f=1)=>{const a=ANCH[k],o=EXPLODE[k];v.set(a[0]+o[0]*f,a[1]+o[1]*f,a[2]+o[2]*f);root.updateMatrixWorld(true);return v.clone().applyMatrix4(root.matrixWorld);},
    local:(p)=>{root.updateMatrixWorld(true);return new T.Vector3(...p).applyMatrix4(root.matrixWorld);},
    setClip(planes){for(const m of all){const mats=Array.isArray(m.material)?m.material:[m.material];for(const mm of mats){mm.clippingPlanes=planes;mm.clipShadows=true;mm.needsUpdate=true;}}
      for(const mm of [...Object.values(M),ghostMat]){mm.clippingPlanes=planes;mm.needsUpdate=true;}}};
}
export const SPINE_BOTTOM=SPINE_Y;
