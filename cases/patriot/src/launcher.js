import * as T from 'three';
import {mesh,cylY,bake,V} from './geo.js';
import {materials} from './materials.js';
import {hemtt,m860,outrigger,box,rbox,panel} from './vehicles.js';
import {createRound} from './missile.js';
import {LAUNCHER,RACK_W,LOADS,slotCells,PUBLIC,DEG} from './data.js';
// M903 launching station on an M860 semi-trailer behind an M983 HEMTT (front = +x). The rack hinges at the trailer
// rear (hinge [-4.55, 1.72]) and its four slots open at the upper end, so the rounds leave over the tractor.
const {rack:RK,trailer:TR,canisterL:CL}=LAUNCHER,RH=2*RK.slot+RK.gap+2*RK.frame;
export const SLOT_UV=[[0,0],[0,1],[1,0],[1,1]].map(([row,col])=>[RK.frame+RK.slot/2+row*(RK.slot+RK.gap),(col?1:-1)*(RK.gap/2+RK.slot/2)]); // [v, w] centre
const canGlass=new T.MeshStandardMaterial({color:0x6c744a,roughness:.6,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide});
export function createLauncher({load='mse',withTractor=true,fireable=true}={}){
  const M=materials(),root=new T.Group(),body=new T.Group();root.add(body);body.userData.system='launcher';
  m860(body,{x0:TR.x0,x1:TR.x1,deck:TR.deck,neck:2.2});
  // launcher electronics + 15 kW-class generator housing on the gooseneck (示意 split), whip antenna, cable reels
  const G=LAUNCHER.gen,gen=new T.Group();gen.userData.system='launcher';root.add(gen);
  rbox(gen,G.x0,G.x1,TR.deck+.3,G.y1,-1.15,1.15,M.camo,.05);for(const s of [1,-1]){for(let i=0;i<7;i++)box(gen,G.x0+.2,G.x0+.9,TR.deck+.6+i*.14,TR.deck+.65+i*.14,s*1.15,s*1.18,M.black);panel(gen,G.x1-.55,TR.deck+1.2,s*1.15,.6,.9,s,M.camo);}
  mesh(cylY(.06,.4,10),M.darkSteel,gen,{p:[G.x0+.4,G.y1+.2,-.6]});mesh(cylY(.012,5.5,5),M.black,gen,{p:[G.x0+.25,G.y1+2.75,.95]});
  for(const s of [1,-1])mesh(cylY(.32,.22,18),M.olive,gen,{p:[1.2,TR.deck+.35,s*.95],r:[Math.PI/2,0,0]});
  box(body,-1.6,1.9,TR.deck,TR.deck+.35,-.9,.9,M.camo);                                               // rack cradle / hydraulics box
  for(const s of [1,-1])box(body,-4.75,-4.35,TR.deck,RK.hinge[1],s*.7,s*1.05,M.darkSteel);             // hinge brackets
  // tractor
  let tractor=null;if(withTractor){const h=hemtt('tractor');tractor=h.g;tractor.position.x=TR.x1-.75-h.fifth[0];tractor.userData.system='tractor';root.add(tractor);bake(tractor);}
  // outriggers: rear pair swing back, front pair swing forward
  const legs=[outrigger(root,[-4.95,.95,1.1],1,-1,2.2),outrigger(root,[-4.95,.95,-1.1],-1,-1,2.2),outrigger(root,[1.75,.95,1.1],1,1,2.0),outrigger(root,[1.75,.95,-1.1],-1,1,2.0)];
  legs.forEach(l=>l.piv.traverse(o=>{if(o.isMesh)o.userData.system='launcher';}));
  // rack (pivot at the hinge)
  const rack=new T.Group();rack.position.set(RK.hinge[0],RK.hinge[1],0);rack.userData.dynamic=true;root.add(rack);
  const frame=new T.Group();frame.userData.system='launcher';rack.add(frame);const hw=RACK_W/2;
  for(const v of [0,RH-.1])for(const w of [-hw,hw-.1])box(frame,0,RK.L,v,v+.1,w,w+.1,M.camo);                    // longerons
  for(const u of [0,1.5,3.05,4.6,RK.L-.12]){box(frame,u,u+.12,0,.1,-hw,hw,M.camo);box(frame,u,u+.12,RH-.1,RH,-hw,hw,M.camo);for(const w of [-hw,hw-.1])box(frame,u,u+.12,0,RH,w,w+.1,M.camo);}
  box(frame,0,RK.L,RK.frame+RK.slot,RK.frame+RK.slot+RK.gap,-hw,hw,M.darkSteel);box(frame,-.1,.08,.1,RH-.1,-hw,hw,M.darkSteel);
  bake(frame);
  // hydraulic ram (barrel on the trailer, rod on the rack)
  const ramA=V(-1.25,TR.deck+.2,0),ramU=2.7,barrel=mesh(cylY(.11,1,12),M.camo,root),rod=mesh(cylY(.065,1,10),M.steel,root);barrel.userData.system=rod.userData.system='launcher';
  // packs
  let packs=[],loadKey=null,covers=[],rounds=[],shells=[],tubes=[],stills=[];
  function setLoad(k){if(k===loadKey||(!fireable&&loadKey))return;loadKey=k;for(const p of packs)rack.remove(p);packs=[];covers=[];rounds=[];shells=[];tubes=[];stills=[];
    LOADS[k].slots.forEach((kind,si)=>{const [v,w]=SLOT_UV[si],p=new T.Group();p.position.set(0,v,w);p.userData.dynamic=true;p.userData.slot=si;rack.add(p);packs.push(p);
      const s=RK.slot,shell=new T.Group();shell.userData.system='launcher';p.add(shell);
      box(shell,.08,.08+CL,-s/2,-s/2+.03,-s/2,s/2,M.can);box(shell,.08,.08+CL,s/2-.03,s/2,-s/2,s/2,M.can);box(shell,.08,.08+CL,-s/2,s/2,-s/2,-s/2+.03,M.can);box(shell,.08,.08+CL,-s/2,s/2,s/2-.03,s/2,M.can);
      for(const u of [.08,1.5,3.0,4.5,CL-.05])box(shell,u,u+.1,-s/2-.02,s/2+.02,-s/2-.02,s/2+.02,M.canEnd);
      box(shell,.08,.18,-s/2,s/2,-s/2,s/2,M.canEnd);                                                 // aft closure
      if(kind==='gemt'){const lab=new T.Mesh(new T.PlaneGeometry(1.3,.32),M.stencil);lab.position.set(2.6,0,s/2+.035);shell.add(lab);}
      bake(shell);shells.push(shell);
      const still=new T.Group();p.add(still);const live=fireable&&si===3;
      slotCells(kind).forEach((c,ci)=>{const tb=mesh(cylY(c.d/2,CL-.1,kind==='gemt'?4:20,c.d/2,true),canGlass,p,{p:[.13+CL/2,c.c[1],c.c[0]],r:[Math.PI/4,0,Math.PI/2]});tb.visible=false;tubes.push(tb);
        const r=createRound(kind),sys=kind==='gemt'?'gemt':'mse';r.root.position.set(.22+r.L/2,c.c[1],c.c[0]);r.root.traverse(o=>{if(o.isMesh)o.userData.system=sys;});
        (live?p:still).add(r.root);if(live){bake(r.root);r.root.userData.keep=true;rounds.push({g:r.root,slot:si,kind,cell:ci});}
        const cv=kind==='gemt'?mesh(new T.BoxGeometry(.03,s-.06,s-.06),M.canCover,p,{p:[.1+CL,0,0]}):mesh(cylY(c.d/2+.01,.03,18),M.canCover,p,{p:[.1+CL,c.c[1],c.c[0]],r:[0,0,Math.PI/2]});cv.userData.system='launcher';if(live)covers.push(cv);else still.add(cv);});
      still.userData.system=kind==='gemt'?'gemt':'mse';bake(still);still.children.forEach(m=>{if(m.material===M.canCover)m.userData.system='launcher';});stills.push(still);
    });}
  setLoad(load);
  bake(body);bake(gen);
  // launchers that never fire or come apart: freeze the rack into a handful of merged meshes
  if(!fireable){packs.forEach(p=>{p.userData.dynamic=false;p.traverse(o=>{if(o.userData.keep)o.userData.keep=false;});});tubes.forEach(t=>t.parent.remove(t));tubes=[];bake(rack);packs=[];shells=[];stills=[];}
  const base={tractor:tractor?.position.clone(),gen:gen.position.clone(),rack:rack.position.clone()};
  let elev=0;
  function update({elev:e=0,legs:lg=1,load:ld=loadKey,explode=0,cut=0,fired=0}={}){
    setLoad(ld);elev=e;rack.rotation.z=e*DEG;
    // explode: tractor forward, generator up, rack up and back, packs slide out of the rack
    if(tractor)tractor.position.x=base.tractor.x+explode*7.5;gen.position.y=explode*3.2;rack.position.set(RK.hinge[0]-explode*1.5,RK.hinge[1]+explode*4.2,0);
    packs.forEach((p,i)=>{p.position.x=explode*(2.4+i*.6);p.position.z=SLOT_UV[i][1]*(1+explode*.9);});
    legs.forEach(l=>l.set(lg));
    // ram between the trailer and the rack's underside
    rack.updateMatrix();const B=V(ramU,0,0).applyMatrix4(rack.matrix),A=ramA.clone(),mid=A.clone().lerp(B,.5),d=B.clone().sub(A),Lr=d.length(),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize());
    barrel.position.copy(A.clone().lerp(B,.3));barrel.scale.set(1,Lr*.6,1);barrel.quaternion.copy(q);rod.position.copy(mid.clone().lerp(B,.4));rod.scale.set(1,Lr*.55,1);rod.quaternion.copy(q);
    barrel.visible=rod.visible=explode<.05;
    // canister cut-away: shells hidden, tubes ghosted, rounds visible
    shells.forEach(s=>s.visible=cut<.5);tubes.forEach(t=>t.visible=cut>=.5);
    covers.forEach((c,i)=>c.visible=cut<.5&&i>=fired);rounds.forEach((r,i)=>r.g.visible=i>=fired);
    stills.forEach(st=>st.children.forEach(m=>{if(m.material===M.canCover)m.visible=cut<.5;}));
  }
  update({});
  const anchor=k=>{root.updateMatrixWorld(true);const w=v=>v.applyMatrix4(root.matrixWorld);
    if(k==='tractor')return tractor?w(V(tractor.position.x+2.5,3.2,0)):w(V(6,3,0));
    if(k==='gen')return w(V(3.2,gen.position.y+3.1,0));
    if(k==='rack'||k==='launcher')return V(RK.L*.6,RH+.3,0).applyMatrix4(rack.matrixWorld);
    if(k==='muzzle')return V(RK.L+.1,RH/2,0).applyMatrix4(rack.matrixWorld);
    if(k==='hinge')return w(V(RK.hinge[0],RK.hinge[1],1.4));
    if(k==='legs')return w(V(-6.2,.4,2.6));
    if(k.startsWith('pack')){const p=packs[+k.slice(4)];return V(CL*.55,RK.slot/2+.1,0).applyMatrix4(p.matrixWorld);}
    return w(V(0,4,0));};
  const pickables=()=>{const a=[];root.traverse(o=>{if(o.isMesh)a.push(o);});return a;};
  return {root,rack,packs,update,anchor,pickables,setLoad,get load(){return loadKey;},get counts(){return rounds.length;},rounds:()=>rounds,RH};
}
