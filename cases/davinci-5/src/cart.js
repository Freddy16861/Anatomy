import * as T from 'three';
import {mesh,roundedBox,cylY,tube,V,bake,highlighter} from './geo.js';
import {CART,ARM,TOOLS,CAMERA_ARM,sub,add,scale,norm,cross,len,dot,SYSTEM_KEYS} from './data.js';
import {createInstrument} from './instrument.js';
import {numTex} from './materials.js';

// Orient a unit-height mesh (geometry spans y ∈ [−½, ½]) between two points; `side` fixes its roll.
const _m=new T.Matrix4();
export function between(m,p,q,side=[1,0,0],w=null){const d=sub(q,p),L=Math.max(1e-6,len(d)),y=scale(d,1/L);let x=sub(side,scale(y,dot(side,y)));if(len(x)<1e-6)x=Math.abs(y[0])<.9?[1,0,0]:[0,0,1];x=norm(sub(x,scale(y,dot(x,y))));const z=cross(x,y);
  _m.makeBasis(V(...x),V(...y),V(...z));m.quaternion.setFromRotationMatrix(_m);m.position.set((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2);m.scale.set(w??1,L,w??1);}
export function axisAt(m,p,axis){m.position.set(...p);m.quaternion.setFromUnitVectors(V(0,1,0),V(...norm(axis)));}
const unitBox=(w,d,r)=>{const g=roundedBox(w,1,d,Math.min(r,w/2.2,d/2.2),3);return g;};

// The patient cart in its dock frame (= world coordinates once docked). Static shell + four live arms.
export function createCart(M,{instruments=true,labels=true}={}){
  const root=new T.Group(),hl=highlighter(),B=CART.base,C=CART.column,P=CART.platform;
  const parts={};for(const k of SYSTEM_KEYS){parts[k]=new T.Group();parts[k].userData.system=k;}
  const body=new T.Group();root.add(body);for(const k of ['base','column','boom','platform'])body.add(parts[k]);
  // base: white tub on a black skirt, four castors, two drive wheels (shape after the official photo)
  const bx=B.c[0],bz=B.c[2];
  mesh(roundedBox(B.w,B.h-B.skirt,B.d,.06),M.white,parts.base,{p:[bx,B.skirt+(B.h-B.skirt)/2,bz],sys:'base'});
  mesh(roundedBox(B.w+.03,B.skirt,B.d+.03,.03),M.black,parts.base,{p:[bx,B.skirt/2+.032,bz],sys:'base'});
  mesh(roundedBox(B.w*.62,.05,.24,.02),M.white,parts.base,{p:[bx,B.h+.02,bz+.2],sys:'base'});
  for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]])mesh(cylY(.04,.035,20),M.rubber,parts.base,{p:[bx+x*(B.w/2-.08),.04,bz+z*(B.d/2-.1)],r:[0,0,Math.PI/2],sys:'base'});
  const innerBase=new T.Group();innerBase.userData.keep=true;parts.base.add(innerBase);
  mesh(roundedBox(.34,.12,.22,.02),M.co2,innerBase,{p:[bx,.18,bz-.12],sys:'base'});for(const s of [-1,1])mesh(cylY(.07,.06,24),M.darkMetal,innerBase,{p:[bx+s*.2,.12,bz+.15],r:[0,0,Math.PI/2],sys:'base'});
  // column: black front, white back panel, the helm (touchscreen and handle) at the back
  const colTop=CART.boomY-CART.boomH/2,colH=colTop-C.y0;
  const colShell=new T.Group();parts.column.add(colShell);
  mesh(roundedBox(C.w,colH,C.d*.62,.03),M.black,colShell,{p:[C.x,C.y0+colH/2,C.z-C.d*.19],sys:'column'});
  mesh(roundedBox(C.w*.96,colH,C.d*.42,.03),M.white,colShell,{p:[C.x,C.y0+colH/2,C.z+C.d*.27],sys:'column'});
  mesh(roundedBox(.24,.16,.03,.01),M.smallScreen,parts.column,{p:[C.x,1.12,C.z+C.d/2+.03],r:[-.25,0,0],sys:'column'});
  mesh(tube([[-.16,1.0,C.z+.12],[-.16,1.0,C.z+.2],[.16,1.0,C.z+.2],[.16,1.0,C.z+.12]],.012,24,10),M.blackMatte,parts.column,{sys:'column'});
  const innerCol=new T.Group();parts.column.add(innerCol);mesh(cylY(.025,colH-.1,16),M.metal,innerCol,{p:[C.x,C.y0+colH/2,C.z],sys:'column'});mesh(roundedBox(.1,.14,.1,.02),M.darkMetal,innerCol,{p:[C.x,C.y0+.12,C.z],sys:'column'});
  // boom from the column top out over the patient; rotating hub; orienting platform carrying the four arms
  const boomZ0=C.z+.12,boomZ1=.02,boomL=boomZ0-boomZ1;
  const boomShell=mesh(roundedBox(CART.boomW,CART.boomH,boomL,.05),M.white,parts.boom,{p:[0,CART.boomY,(boomZ0+boomZ1)/2],sys:'boom',keep:true});
  mesh(roundedBox(CART.boomW*1.02,.025,boomL*.98,.01),M.grey,parts.boom,{p:[0,CART.boomY-CART.boomH/2+.01,(boomZ0+boomZ1)/2],sys:'boom'});
  const innerBoom=new T.Group();parts.boom.add(innerBoom);for(const s of [-1,0,1])mesh(tube([[s*.03,CART.boomY,boomZ0-.05],[s*.03,CART.boomY,boomZ1+.08]],.008,8,8),M.cableHot,innerBoom,{sys:'boom'});
  mesh(cylY(.085,.05,32),M.joint,parts.platform,{p:[P.x*.5,CART.boomY-CART.boomH/2-.02,0],sys:'platform'});
  mesh(roundedBox(P.w,P.h,P.len,.03),M.white,parts.platform,{p:[P.x,P.y,0],sys:'platform'});
  mesh(roundedBox(P.w*.7,.012,P.len*.96,.005),M.grey,parts.platform,{p:[P.x,P.y-P.h/2,0],sys:'platform'});
  for(const s of [-1,1])mesh(new T.BoxGeometry(.006,.02,P.len*.7),M.blueLed,parts.platform,{p:[P.x+s*(P.w/2+.001),P.y,0],sys:'platform'});
  // four arms: every link is a unit mesh re-placed each frame from the kinematic chain
  const arms=[0,1,2,3].map(i=>{const g=new T.Group();root.add(g);const mk=(geo,mat,sys)=>{const m=mesh(geo,mat,g,{sys});m.userData.dynamic=true;m.userData.mat=mat;return m;};
    const a={i,g,
      setup:mk(unitBox(.085,.11,.03),M.white,'setup'),setupJoint:mk(cylY(.05,.05,24),M.joint,'setup'),drop:mk(unitBox(.07,.09,.025),M.white,'setup'),
      shoulder:mk(cylY(.058,.13,32),M.white,'usm'),shoulderRing:mk(cylY(.06,.018,32),M.joint,'usm'),
      link1:mk(unitBox(.072,.06,.025),M.white,'usm'),link2:mk(unitBox(.06,.05,.022),M.white,'usm'),
      jA:mk(cylY(.045,.085,28),M.joint,'usm'),jB:mk(cylY(.04,.075,28),M.joint,'usm'),jC:mk(cylY(.036,.07,28),M.joint,'usm'),
      spar:mk(unitBox(.032,.045,.012),M.white,'spar'),track:mk(unitBox(.01,.012,.004),M.darkMetal,'spar'),
      carriage:mk(roundedBox(.07,.11,.075,.015),M.grey,'spar'),sterile:mk(roundedBox(.056,.1,.012,.004),M.blueLed,'spar'),
      mount:mk(roundedBox(.04,.03,.05,.008),M.joint,'cannula'),cannula:mk(cylY(.0055,1,18),M.metal,'cannula'),band:mk(cylY(.0062,.012,18),M.blackMatte,'cannula'),
      led:mk(cylY(.061,.01,32),M.led,'usm')};
    if(labels){const d=new T.Mesh(new T.PlaneGeometry(.03,.045),new T.MeshStandardMaterial({map:numTex(i+1),transparent:true,depthWrite:false,roughness:.5}));d.userData.dynamic=true;g.add(d);a.decal=d;}
    if(instruments){const kind=TOOLS[i],ins=createInstrument(M,kind==='scope'?'scope':kind,{detail:false});ins.root.scale.setScalar(.001);g.add(ins.root);ins.root.userData.dynamic=true;a.tool=ins;}
    return a;});
  bake(parts.base);for(const g of [colShell,innerCol,innerBoom])g.userData.keep=true;bake(parts.column);bake(parts.boom);bake(parts.platform);
  // static shells are baked per material; explode offsets move the part groups
  const homes=new Map();for(const k of ['column','boom','platform'])homes.set(k,parts[k].position.clone());
  let selected=null,cut=false;
  function setMat(m,sel){if(!m.userData.mat)m.userData.mat=m.material;m.material=sel?hl(m.userData.mat):m.userData.mat;}
  function placeArm(a,c,{off=[0,0,0],spread=0,tool=1,q={}}={}){
    const sp=norm(sub(c.tip,c.M)),o=k=>add(off,scale(sp,k*spread)),O=(p,k)=>add(p,o(k));
    const n=norm(cross(c.a,c.u)),side=norm(cross(c.u,n));
    between(a.setup,O(c.M,0),O(c.S,0),[1,0,0]);axisAt(a.setupJoint,O(c.S,0),[0,1,0]);between(a.drop,O(c.S,1),O(add(c.A,scale(c.a,.05)),1),n);
    axisAt(a.shoulder,O(add(c.A,scale(c.a,.02)),1),c.a);axisAt(a.shoulderRing,O(add(c.A,scale(c.a,-.045)),1),c.a);axisAt(a.led,O(add(c.A,scale(c.a,.072)),1),c.a);
    between(a.link1,O(c.A,2),O(c.B,2),n);between(a.link2,O(c.B,3),O(c.C,3),n);
    axisAt(a.jA,O(add(c.A,scale(n,.05)),2),n);axisAt(a.jB,O(add(c.B,scale(n,.0)),3),n);axisAt(a.jC,O(add(c.C,scale(n,-.04)),3),n);
    const sOff=scale(side,-.045),sTop=add(c.C,sOff),sLo=add(c.sparLo,sOff);between(a.spar,O(sTop,4),O(sLo,4),n);between(a.track,O(add(sTop,scale(side,.016)),4),O(add(sLo,scale(side,.016)),4),n);
    const h=add(c.housing,scale(c.u,.05));axisAt(a.carriage,O(add(h,scale(side,-.03)),5),c.u);axisAt(a.sterile,O(add(h,scale(side,-.003)),5),c.u);a.carriage.quaternion.multiply(new T.Quaternion());
    axisAt(a.mount,O(add(c.sparLo,scale(side,-.02)),7),c.u);between(a.cannula,O(add(c.R,scale(c.u,.06)),7),O(add(c.R,scale(c.u,-.035)),7),n);axisAt(a.band,O(c.R,7),c.u);
    if(a.decal){const p=O(add(mixp(c.M,c.S,.25),[.045,0,0]),0);a.decal.position.set(...p);a.decal.lookAt(p[0]+1,p[1],p[2]);}
    if(a.tool){const r=a.tool.root;r.visible=tool>0;r.position.set(...O(c.tip,6));_m.makeBasis(V(...side),V(...c.u),V(...cross(side,c.u)));r.quaternion.setFromRotationMatrix(_m);a.tool.update(q);}
    a.chain=c;}
  const mixp=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t];
  // Exploded view: column, boom and platform lift in steps; the arms fan out sideways and then spread along
  // their own chains (setup → shoulder → links → spar → carriage → instrument → cannula).
  function update(chains,{explode=0,split=0,joints=0,tools=1,qs=[],only=null}={}){
    parts.column.position.y=.18*split;parts.boom.position.set(-.12*split,.5*split,0);parts.platform.position.set(-.3*split,.85*split,0);
    arms.forEach((a,i)=>{a.g.visible=only==null||only===i;placeArm(a,chains[i],{off:[-.3*split-.25*joints,.85*split+.2*joints,(i-1.5)*.36*split],spread:.11*joints,tool:tools,q:qs[i]||{}});});}
  function select(key){selected=key;root.traverse(o=>{if(o.isMesh&&o.userData.system)setMat(o,o.userData.system===key);});}
  // Cutaway: the column and boom shells turn glassy and the drive parts inside appear (推测).
  // userData.mat is the material select() highlights from, so the cutaway survives a selection.
  const shells=[boomShell];colShell.traverse(o=>{if(o.isMesh)shells.push(o);});shells.forEach(o=>o.userData.shellMat=o.material);
  function setCut(v){cut=v;shells.forEach(o=>{o.userData.mat=v?M.shell:o.userData.shellMat;o.material=o.userData.mat;});if(selected)select(selected);}
  function anchor(key){const c=arms[3].chain,c1=arms[0].chain;const w=p=>root.localToWorld(V(...p));
    if(key==='base')return parts.base.localToWorld(V(B.c[0]+B.w/2,B.h,B.c[2]+.2));if(key==='column')return parts.column.localToWorld(V(C.x+C.w/2,1.2,C.z));if(key==='boom')return parts.boom.localToWorld(V(0,CART.boomY+.07,.8));
    if(key==='platform')return parts.platform.localToWorld(V(P.x,P.y+.04,-.4));const g=arms[0].g;
    if(key==='setup')return arms[0].setup.getWorldPosition(V());if(key==='usm')return arms[0].link1.getWorldPosition(V());if(key==='spar')return arms[3].spar.getWorldPosition(V());
    if(key==='instrument')return arms[3].tool?arms[3].tool.root.localToWorld(V(0,120,0)):w(c.tip);return arms[1].cannula.getWorldPosition(V());}
  const all=()=>{const l=[];root.traverse(o=>{if(o.isMesh&&o.userData.system)l.push(o);});return l;};
  return {root,parts,arms,update,select,setCut,anchor,all,inner:[innerBase,innerCol,innerBoom]};
}
