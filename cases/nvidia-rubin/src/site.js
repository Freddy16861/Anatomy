import { tr } from './i18n.js';
import * as T from 'three';
import {RACK,rackLayout,TRAY_PICK,GENERATIONS,BOARD,PKG,PUBLIC,lerp} from './data.js';
import {canvasTex,rng} from './model.js';
const V=(...p)=>new T.Vector3(...p);
const M=(c,metal=.4,rough=.5,extra={})=>new T.MeshStandardMaterial({color:c,metalness:metal,roughness:rough,...extra});
const box=(p,x,y,z,w,h,d,mat)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m;};

// Front-panel textures, drawn (not copied): compute tray with network cages and LEDs, switch tray vents, power-shelf PSUs.
const frontTex=kind=>canvasTex(1024,80,(x,w,h)=>{x.fillStyle='#1a1d1f';x.fillRect(0,0,w,h);const r=rng(kind.length*7);
  if(kind==='compute'){for(let i=0;i<8;i++){x.fillStyle='#0b0c0d';x.fillRect(40+i*58,18,48,40);x.strokeStyle='#5b6164';x.strokeRect(40+i*58,18,48,40);}x.fillStyle='#2a2e30';x.fillRect(540,14,300,52);for(let i=0;i<48;i++){x.fillStyle='#0d0f10';x.fillRect(548+(i%24)*12,20+Math.floor(i/24)*22,8,16);}x.fillStyle='#76b900';x.fillRect(880,30,10,10);x.fillStyle='#d8ac4c';x.fillRect(910,22,80,36);}
  else if(kind==='switch'){for(let i=0;i<120;i++){x.fillStyle='#0b0c0d';x.beginPath();x.arc(30+(i%40)*24,22+Math.floor(i/40)*18,6,0,7);x.fill();}x.fillStyle='#76b900';x.fillRect(990,34,10,10);}
  else{for(let i=0;i<6;i++){x.fillStyle='#2b2f31';x.fillRect(14+i*168,8,156,64);x.fillStyle='#0d0f10';for(let j=0;j<10;j++)x.fillRect(24+i*168+j*14,18,8,44);x.fillStyle=r()<.9?'#3fa66b':'#e8a33a';x.fillRect(150+i*168,14,8,8);}}});

// Simplified superchip board for the tray view (the detailed one is the main model).
function trayBoard(){
  const g=new T.Group(),pcb=M(0x1b211f,.15,.6),cu=M(0xc47b4a,1,.3),ni=M(0xb9bdc0,.9,.25),gr=M(0x1d3a29,.15,.6),bk=M(0x141617,.2,.55),bl=M(0x2a6fd6,.3,.4),rd=M(0xd2452c,.3,.4);
  box(g,0,-.15,0,BOARD.w,.3,BOARD.d,pcb);
  for(const [x,z] of BOARD.gpus){box(g,x,.9,z,PKG.plate.w,1.7,PKG.plate.d,cu);box(g,x,1.8,z,PKG.plate.w,.1,PKG.plate.d,ni);}
  box(g,BOARD.cpu[0],.8,BOARD.cpu[1],4.8,1.3,4.8,cu);
  for(const [x,z] of BOARD.socamm)box(g,x,.1,z,9,.2,1.4,gr);
  for(const [x,z] of BOARD.nvlink)box(g,x,.55,z,9,1.1,1.6,bk);
  for(const [x,z] of BOARD.edge)box(g,x,.45,z,6,.9,1.3,bk);
  for(const [z,mat,y] of [[1.3,bl,2.5],[2.3,rd,3.4]]){const m=new T.Mesh(new T.CylinderGeometry(.32,.32,30,12),mat);m.rotation.z=Math.PI/2;m.position.set(-2.2,y,z);g.add(m);}
  return g;
}

export function createRack(){
  const root=new T.Group(),frame=M(0x2b3034,.6,.4),dark=M(0x1e2225,.5,.45),slots=rackLayout();
  const W=RACK.w,D=RACK.d,H=RACK.h;
  // frame: four posts, top and base, rear spine of NVLink cable cartridges, two coolant manifolds
  for(const sx of [-1,1])for(const sz of [-1,1])box(root,sx*(W/2-2),H/2,sz*(D/2-2),4,H,4,frame);
  box(root,0,H-3,0,W,6,D,frame);box(root,0,4,0,W,8,D,frame);const blank=M(0x16191b,.4,.6),st=slots[0].y1,sb=slots.at(-1).y0;box(root,0,(st+H-6)/2,D/2-7.3,W-10,H-6-st-.4,.6,blank);box(root,0,(8+sb)/2,D/2-7.3,W-10,sb-8-.4,.6,blank);
  const sw=slots.filter(s=>s.kind==='switch'),comp=slots.filter(s=>s.kind==='compute');
  box(root,0,(comp.at(-1).y0+comp[0].y1)/2,-D/2+4,W-12,comp[0].y1-comp.at(-1).y0,4,M(0xb98b4e,.85,.35));
  for(const [x,c] of [[-W/2+5,0x2a6fd6],[W/2-5,0xd2452c]]){const pm=M(c,.3,.4);const pipe=new T.Mesh(new T.CylinderGeometry(1.4,1.4,H-30,16),pm);pipe.position.set(x,H/2,-D/2+9);root.add(pipe);for(const s of comp)box(root,x*.88,(s.y0+s.y1)/2,-D/2+9,4,.8,.8,pm);}
  const tex={compute:frontTex('compute'),switch:frontTex('switch'),power:frontTex('power')};
  let pick=null,ci=0;const trays=[];
  for(const s of slots){const g=new T.Group();g.position.set(0,(s.y0+s.y1)/2,0);root.add(g);const h=s.y1-s.y0-.25;
    const face=new T.MeshStandardMaterial({map:tex[s.kind],metalness:.5,roughness:.45});
    if(s.kind==='compute'&&ci++===TRAY_PICK){pick=g;g.userData.slot=s;
      box(g,0,-h/2+.15,-2,W-10,.3,D-14,dark);for(const sx of [-1,1])box(g,sx*(W/2-5.2),0,-2,.3,h,D-14,dark);
      box(g,0,0,D/2-7.2,W-10,h,.6,face);
      for(const x of [-13.2,13.2]){const b=trayBoard();b.rotation.y=Math.PI/2;b.position.set(x,-h/2+.6,-10);g.add(b);}
      for(const x of [-14,0,14])box(g,x,-h/2+1.2,30,10,1.6,12,M(0x2b3a2f,.2,.55));
    }else{box(g,0,0,-1,W-10,h,D-12,dark);box(g,0,0,D/2-7.1,W-10,h,.4,face);}
    trays.push({g,kind:s.kind});}
  const floor=new T.Mesh(new T.CircleGeometry(400,64),M(0x252a2d,.1,.9));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;root.add(floor);
  function update(pose){if(pick){pick.position.z=pose.tray*72;}}
  const anchors=pose=>{const s=pick.userData.slot,y=(s.y0+s.y1)/2;
    return pose.zoom<.5?[{text:tr(`计算托盘 ×{0} · 每个 4 颗 GPU`, PUBLIC.rack.computeTrays),pos:V(-W/2,comp[1].y1,D/2),kind:'sel'},{text:tr(`NVLink 交换托盘 ×{0}（{1} 颗交换芯片）`, PUBLIC.rack.switchTrays, PUBLIC.rack.switchChips),pos:V(-W/2,(sw[0].y1+sw.at(-1).y0)/2,D/2),kind:''},{text:tr('电源架'),pos:V(-W/2,slots[1].y1,D/2),kind:''},{text:tr('NVLink 铜缆背板'),pos:V(0,H-20,-D/2),kind:''},{text:tr('液冷总管'),pos:V(W/2-5,60,-D/2+9),kind:''}]
      :[{text:tr('超级芯片 ×2（4 颗 Rubin + 2 颗 Vera）'),pos:V(0,y+3,pose.tray*72-10),kind:'sel'},{text:tr('ConnectX-9 / BlueField-4（示意）'),pos:V(0,y+3,pose.tray*72+30),kind:''}];};
  return {root,update,anchors,trays,stats:{compute:comp.length,switch:sw.length,power:slots.filter(s=>s.kind==='power').length},pickY:()=>(pick.userData.slot.y0+pick.userData.slot.y1)/2};
}

// Four generations at the same scale: substrate, interposer, dies, HBM, and a bandwidth column behind each.
export const COMPARE_X=[0,13,26,39];
export function createCompare(){
  const root=new T.Group(),sub=M(0x30402f,.2,.55),ip=M(0x506070,.55,.35),si=M(0x8d93a3,.75,.2),io=M(0x95a5ab,.75,.22),hb=M(0x7b7a8c,.7,.26);
  const table=new T.Mesh(new T.BoxGeometry(60,1,22),M(0xe9e7df,.05,.8));table.position.set(19.5,-.5,0);table.receiveShadow=true;root.add(table);
  const cols=[];
  GENERATIONS.forEach((g,i)=>{const x=COMPARE_X[i],L=g.layout;
    box(root,x,.1,0,L.sub[0],.2,L.sub[1],sub);box(root,x,.21,0,L.ip[0],.02,L.ip[1],ip);
    for(const [dx,dz,w,d] of L.dies)box(root,x+dx,.26,dz,w,.08,d,si);for(const [dx,dz,w,d] of L.io)box(root,x+dx,.26,dz,w,.08,d,io);for(const [dx,dz,w,d] of L.hbm)box(root,x+dx,.26,dz,w,.08,d,hb);
    const h=g.bw*.8,c=box(root,x,h/2,-7.5,3,h,1.2,M(g.key==='rubin'?0x76b900:0x9aa3a8,.2,.5,{transparent:true,opacity:.85}));cols.push(c);});
  const anchors=()=>GENERATIONS.map((g,i)=>({text:`${g.model} · ${g.gb} GB · ${g.bw} TB/s`,pos:V(COMPARE_X[i],g.bw*.8+1,-7.5),kind:g.key==='rubin'?'sel':''}));
  return {root,anchors};
}
