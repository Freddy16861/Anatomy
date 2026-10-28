import * as T from 'three';
import {CONSOLE,CART,BLENDER,HEATER,PUBLIC,smooth,lerp} from './data.js';
import {V,mesh,roundedBox,cylY,tube,lathe,canvasTex,bake,highlighter} from './geo.js';
import {consoleMaterials} from './materials.js';

// Cardiohelp console (mm, origin at the housing's bottom centre; x across 255, y up, z toward the display end).
// Exterior from the official product photos; interior layout (drive, batteries, boards) is 推测.
const {W,H,D}=CONSOLE,hw=W/2,hd=D/2;
// Rounded-rectangle loop in the y–z plane at a given x (safety bar side rails).
function loopPath(x,z0,z1,y0,y1,r){const pts=[],arc=(cz,cy,a0)=>{for(let i=0;i<=6;i++){const a=a0+i/6*Math.PI/2;pts.push([x,cy+Math.sin(a)*r,cz+Math.cos(a)*r]);}};
  arc(z1-r,y1-r,0);arc(z0+r,y1-r,Math.PI/2);arc(z0+r,y0+r,Math.PI);arc(z1-r,y0+r,Math.PI*1.5);return pts;}

export function createConsole(){
  const M=consoleMaterials(),root=new T.Group(),hl=highlighter();root.scale.setScalar(.001);
  const groups={},sys=(k,off=[0,0,0])=>{const g=new T.Group();g.userData={system:k,offset:V(...off)};root.add(g);(groups[k]||=[]).push(g);return g;};
  // --- housing: base tray, two side skins, top with handle, safety bar ---
  const base=sys('housing'),left=sys('housing',[-190,0,0]),right=sys('housing',[190,0,0]),top=sys('housing',[0,230,0]);
  mesh(roundedBox(W,34,D,8),M.alu,base,{p:[0,17,0],sys:'housing'});for(const x of [-1,1])for(const z of [-1,1])mesh(cylY(9,CONSOLE.feet,16),M.rubber,base,{p:[x*95,-CONSOLE.feet/2,z*170],sys:'housing'});
  for(const [g,s] of [[left,-1],[right,1]]){mesh(roundedBox(7,H-40,D-6,3),M.alu,g,{p:[s*(hw-3.5),H/2+3,0],sys:'housing'});
    for(let i=0;i<5;i++)mesh(new T.BoxGeometry(2,8,60),M.black,g,{p:[s*(hw+.4),120+i*16,-120],sys:'housing'});
    if(s>0)mesh(new T.PlaneGeometry(260,50),M.side,g,{p:[hw+1.2,70,40],r:[0,Math.PI/2,0],sys:'housing',shadow:false});}
  mesh(roundedBox(W,16,D,7),M.alu,top,{p:[0,H-8,0],sys:'housing'});
  const handle=[[ -78,H,150],[-78,H+44,150],[-62,H+60,150],[62,H+60,150],[78,H+44,150],[78,H,150]];mesh(tube(handle,9,48,12),M.alu,top,{sys:'housing'});
  mesh(cylY(11,52,20),M.alu,top,{p:[-82,H+26,-120],sys:'housing'});mesh(cylY(14,8,20),M.aluDark,top,{p:[-82,H+56,-120],sys:'housing'});
  // safety bar: two blue side loops that wrap the module end, plus a hinged cross-bar over the module
  const bars=sys('housing',[0,90,0]);for(const s of [-1,1]){mesh(tube(loopPath(s*(hw+22),-340,hd+22,-14,H+8,70),13,140,14,true),M.blue,bars,{sys:'housing'});
    for(const z of [-150,170])mesh(new T.CylinderGeometry(8,8,24,12),M.aluDark,bars,{p:[s*(hw+10),H*.5,z],r:[0,0,Math.PI/2],sys:'housing'});}
  const pivot=new T.Group();pivot.position.set(0,H+8,-200);bars.add(pivot);
  const guard=[[-(hw+22),0,0],[-(hw+22),10,-60],[-(hw+5),18,-130],[0,22,-140],[hw+5,18,-130],[hw+22,10,-60],[hw+22,0,0]];
  const gm=mesh(tube(guard,13,80,14),M.blue,pivot,{sys:'housing'});gm.userData.dynamic=true;
  // --- display end: touchscreen, four keys, the speed knob, sockets ---
  const disp=sys('display',[0,0,190]),dz=hd-4;
  mesh(roundedBox(W-14,H-36,8,3),M.panel,disp,{p:[0,H/2+2,dz],sys:'display'});
  const screen=document.createElement('canvas');screen.width=480;screen.height=360;const screenTex=new T.CanvasTexture(screen);screenTex.colorSpace=T.SRGBColorSpace;
  const scr=mesh(new T.PlaneGeometry(118,88),new T.MeshBasicMaterial({map:screenTex,toneMapped:false}),disp,{p:[-30,200,dz+5.2],sys:'display',shadow:false});scr.userData.keep=true;
  mesh(roundedBox(130,100,4,3),M.black,disp,{p:[-30,200,dz+2.5],sys:'display'});
  mesh(new T.PlaneGeometry(84,32),M.logo,disp,{p:[-30,262,dz+4.2],sys:'display',shadow:false});
  for(const [x,y] of [[62,236],[92,236],[62,208],[92,208]]){mesh(new T.CylinderGeometry(10,10,4,24),M.panel,disp,{p:[x,y,dz+5],r:[Math.PI/2,0,0],sys:'display'});mesh(new T.TorusGeometry(10,1.1,8,24),M.aluDark,disp,{p:[x,y,dz+7],sys:'display'});}
  mesh(lathe([[0,0],[22,0],[23,4],[22,14],[18,18],[0,19]],40),M.alu,disp,{p:[78,166,dz+4],r:[Math.PI/2,0,0],sys:'display'});
  mesh(roundedBox(W-30,64,6,3),M.black,disp,{p:[0,72,dz+3],sys:'display'});
  mesh(new T.BoxGeometry(26,30,6),M.socket,disp,{p:[-90,74,dz+7],sys:'display'});mesh(new T.BoxGeometry(10,14,4),M.led,disp,{p:[-90,74,dz+10.5],sys:'display'});
  for(const [x,mat] of [[-50,M.aluDark],[-20,M.socket],[8,M.socket],[34,M.socket],[66,M.socketRed]]){mesh(new T.CylinderGeometry(x===66?14:8,x===66?14:8,10,24),mat,disp,{p:[x,72,dz+8],r:[Math.PI/2,0,0],sys:'display'});}
  mesh(new T.CircleGeometry(9,24),M.panel,disp,{p:[-108,128,dz+4.3],sys:'display'});
  // --- module end: sensor socket panel and the drive coupling recess ---
  const plate=sys('board',[0,0,-210]),mz=-hd+4;
  mesh(roundedBox(W-14,H-36,8,3),M.alu,plate,{p:[0,H/2+2,mz],sys:'board'});
  for(let c=0;c<3;c++)for(let r=0;r<5;r++){const x=-38-c*28,y=258-r*40;mesh(new T.CylinderGeometry(9,9,12,20),r===4&&c===0?M.socketRed:M.socket,plate,{p:[x,y,mz-8],r:[Math.PI/2,0,0],sys:'board'});mesh(new T.TorusGeometry(10.5,1.2,8,24),M.aluDark,plate,{p:[x,y,mz-4.5],sys:'board'});}
  const [mx,my]=CONSOLE.moduleC;mesh(new T.TorusGeometry(54,5,12,48),M.aluDark,plate,{p:[mx,my,mz-4],sys:'board'});mesh(new T.CircleGeometry(50,48),M.black,plate,{p:[mx,my,mz-4.4],r:[0,Math.PI,0],sys:'board'});
  // --- interior (推测): drive behind the recess, batteries on the floor, boards along the sides ---
  const drive=sys('drive',[0,140,-120]);
  mesh(cylY(40,96,40),M.aluDark,drive,{p:[mx,my,-hd+70],r:[Math.PI/2,0,0],sys:'drive'});mesh(cylY(35,70,32,35,true),M.copper,drive,{p:[mx,my,-hd+70],r:[Math.PI/2,0,0],sys:'drive'});
  const coupling=new T.Group();coupling.position.set(mx,my,-hd+16);drive.add(coupling);coupling.userData.dynamic=true;
  mesh(cylY(46,8,48),M.steel,coupling,{r:[Math.PI/2,0,0],sys:'drive'});for(let i=0;i<8;i++){const a=i/8*Math.PI*2;mesh(new T.BoxGeometry(14,20,6),M.magnet,coupling,{p:[Math.cos(a)*32,Math.sin(a)*32,-5],r:[0,0,a],sys:'drive'});}
  mesh(new T.BoxGeometry(110,110,8),M.aluDark,drive,{p:[mx,my,-hd+128],sys:'drive'});
  const batt=sys('battery',[150,-60,60]);for(const x of [-40,40]){mesh(roundedBox(70,24,170,4),M.cell,batt,{p:[x+20,52,40],sys:'battery'});mesh(new T.BoxGeometry(50,25,30),M.cellLabel,batt,{p:[x+20,52.5,90],sys:'battery'});}
  mesh(roundedBox(92,52,110,3),M.aluDark,batt,{p:[-60,96,130],sys:'battery'});for(let i=0;i<9;i++)mesh(new T.BoxGeometry(94,2,2),M.black,batt,{p:[-60,74+i*5,186],sys:'battery'});
  const fan=new T.Group();fan.position.set(60,110,170);batt.add(fan);mesh(new T.BoxGeometry(70,70,22),M.fan,fan,{sys:'battery'});mesh(new T.TorusGeometry(30,3,8,28),M.aluDark,fan,{p:[0,0,12],sys:'battery'});
  const board=sys('board',[-150,90,0]);mesh(new T.BoxGeometry(2.4,210,330),M.pcb,board,{p:[-hw+22,170,10],sys:'board'});
  mesh(new T.BoxGeometry(4,26,26),M.cpu,board,{p:[-hw+25,200,40],sys:'board'});mesh(new T.BoxGeometry(4,20,20),M.dsp,board,{p:[-hw+25,150,-40],sys:'board'});
  for(let i=0;i<10;i++)mesh(new T.BoxGeometry(4,6+i%3*4,10),M.black,board,{p:[-hw+25,110+(i%5)*24,90+Math.floor(i/5)*40],sys:'board'});
  mesh(new T.BoxGeometry(170,200,2.4),M.pcb2,plate,{p:[-40,165,mz+24],sys:'board'});
  mesh(roundedBox(150,110,16,3),M.black,disp,{p:[-30,200,dz-16],sys:'display'});mesh(new T.BoxGeometry(150,96,2.4),M.pcb2,disp,{p:[-20,200,dz-28],sys:'display'});
  for(const k of Object.keys(groups))for(const g of groups[k]){g.userData.home=g.position.clone();bake(g);}
  const meshes=[];root.traverse(o=>{if(o.isMesh&&o.userData.system){o.userData.base=o.material;meshes.push(o);}});
  // --- cart (metres, world-aligned): base, pole, tray, blender, heater–cooler ---
  const cart=new T.Group();cart.position.set(...CART.pos);
  const cm=(geo,mat,p,r=[0,0,0])=>{const m=new T.Mesh(geo,mat);m.position.set(...p);m.rotation.set(...r);m.castShadow=m.receiveShadow=true;m.userData.system='guard';cart.add(m);return m;};
  cm(new T.BoxGeometry(.5,.025,.36),M.cart,[0,CART.tray-.0125,0]);cm(new T.BoxGeometry(.52,.035,.04),M.cartDark,[0,CART.tray-.03,.17]);
  const pz=BLENDER[2]-CART.pos[2],px=BLENDER[0]-CART.pos[0]-.06;cm(new T.CylinderGeometry(.018,.018,1.5,16),M.cart,[px,.8,pz]);cm(new T.BoxGeometry(.06,.04,.24),M.cartDark,[px,CART.tray-.03,pz+.1]);
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2+.3,c=Math.cos(a),s=Math.sin(a);cm(new T.BoxGeometry(.34,.03,.04),M.cartDark,[px+c*.17,.08,pz+s*.17],[0,-a,0]);cm(new T.SphereGeometry(.03,12,8),M.cartDark,[px+c*.33,.03,pz+s*.33]);}
  cm(new T.BoxGeometry(.11,.13,.08),M.heater,[BLENDER[0]-CART.pos[0],BLENDER[1]-CART.pos[1],pz]);cm(new T.CylinderGeometry(.012,.012,.12,16),M.flowTube,[BLENDER[0]-CART.pos[0]+.07,BLENDER[1],pz]);
  cm(new T.SphereGeometry(.008,10,8),M.ball,[BLENDER[0]-CART.pos[0]+.07,BLENDER[1]-.01,pz]);cm(new T.CylinderGeometry(.022,.022,.04,20),M.aluDark,[BLENDER[0]-CART.pos[0],BLENDER[1]+.03,pz+.045],[Math.PI/2,0,0]);
  cm(roundedBox(.3,.28,.28,.02),M.heater,[HEATER[0]-CART.pos[0],.2,HEATER[2]-CART.pos[2]]);cm(new T.BoxGeometry(.12,.05,.01),M.black,[HEATER[0]-CART.pos[0]-.05,.27,HEATER[2]-CART.pos[2]+.141]);
  cm(new T.BoxGeometry(.03,.012,.005),M.led,[HEATER[0]-CART.pos[0]+.08,.27,HEATER[2]-CART.pos[2]+.142]);
  root.position.set(CART.pos[0],CART.tray,CART.pos[2]);root.rotation.y=CART.rotY;

  let sel=null,lastScreen='';
  function drawScreen(v){const key=JSON.stringify(v);if(key===lastScreen)return;lastScreen=key;const x=screen.getContext('2d'),w=480,h=360;
    x.fillStyle='#0d1626';x.fillRect(0,0,w,h);if(!v){const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'#1d3e86');g.addColorStop(1,'#0c1b45');x.fillStyle=g;x.fillRect(0,0,w,h);x.fillStyle='#fff';x.font='600 46px Inter,Arial';x.textAlign='center';x.fillText('GETINGE ✱',w/2,h/2+16);screenTex.needsUpdate=true;return;}
    x.fillStyle='#16233a';x.fillRect(0,0,w,40);x.fillStyle='#9fb3cc';x.font='600 18px Inter,Arial';x.textAlign='left';x.fillText('CARDIOHELP  ·  ECLS',14,27);x.textAlign='right';x.fillText(v.run?'RUN':'STOP',w-14,27);
    const tile=(tx,ty,tw,label,val,unit,col)=>{x.fillStyle='#132036';x.fillRect(tx,ty,tw,86);x.fillStyle='#7f93ad';x.font='500 15px Inter,Arial';x.textAlign='left';x.fillText(label,tx+10,ty+22);x.fillStyle=col;x.font='700 38px Inter,Arial';x.fillText(val,tx+10,ty+66);x.fillStyle='#7f93ad';x.font='500 15px Inter,Arial';x.textAlign='right';x.fillText(unit,tx+tw-10,ty+66);};
    tile(10,50,225,'FLOW',v.Q,'l/min','#6fe28b');tile(245,50,225,'SPEED',v.rpm,'rpm','#e8eef7');tile(10,146,148,'P ven',v.pv,'mmHg','#7fb6ff');tile(166,146,148,'P int',v.pi,'mmHg','#ffd27f');tile(322,146,148,'P art',v.pa,'mmHg','#ff8f8f');
    tile(10,242,148,'SvO₂',v.sv,'%','#c7a5ff');tile(166,242,148,'Hb',v.hb,'g/dl','#e8eef7');tile(322,242,148,'T art',v.t,'°C','#e8eef7');screenTex.needsUpdate=true;}
  drawScreen(null);
  function update(s={},time=0){const e=s.explode||0;for(const k of Object.keys(groups))for(const g of groups[k])g.position.copy(g.userData.home).addScaledVector(g.userData.offset,e);
    pivot.rotation.x=-1.25*(s.guard||0);coupling.rotation.z=time*(s.rpm||0)/60*Math.PI*2/40;}
  let clipNow=[];const clipMat=mat=>{if(mat.clippingPlanes!==clipNow){mat.clippingPlanes=clipNow;mat.needsUpdate=true;}return mat;};
  function select(k){if(k===sel)return;sel=k;for(const m of meshes)m.material=clipMat(k&&m.userData.system===k&&m.userData.base.isMeshStandardMaterial?hl(m.userData.base):m.userData.base);}
  function setClip(planes){clipNow=planes;for(const m of meshes){clipMat(m.material);clipMat(m.userData.base);}}
  const anchors={housing:[0,H+70,150],display:[-30,262,hd],drive:[mx,my+50,-hd+70],battery:[20,70,40],board:[-hw,230,10],guard:[0,-40,0]};
  function anchor(k){const g=groups[k]?.[0];if(k==='guard')return new T.Vector3(...BLENDER).add(new T.Vector3(0,.1,0));const p=new T.Vector3(...anchors[k]);if(g)p.addScaledVector(g.userData.offset,g.position.distanceTo(g.userData.home)/Math.max(1e-6,g.userData.offset.length()));return root.localToWorld(p);}
  return {root,cart,M,update,select,setClip,drawScreen,anchor,all:()=>meshes,coupling,pivot,bars};
}
