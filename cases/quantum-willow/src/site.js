import { tr } from './i18n.js';
import * as T from 'three';
import {CHIP,CHIP_LAYOUT,SYC_LAYOUT,MACHINES,PUBLIC,surfaceCode,toChip,distanceFor,physQubits} from './data.js';
import {canvasTex} from './model.js';
const V=(...p)=>new T.Vector3(...p);
const M=(c,metal=.4,rough=.5,extra={})=>new T.MeshStandardMaterial({color:c,metalness:metal,roughness:rough,...extra});
const box=(p,x,y,z,w,h,d,mat)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m;};
const SCALE=12;   // the two chips are shown 12× enlarged, at the same scale as each other

// Lattice of crosses on a die, from a list of {u,v} sites.
function crosses(p,sites,pitch,cx,cz,color,y){
  const g=new T.BoxGeometry(pitch*.55,.03,pitch*.16),g2=new T.BoxGeometry(pitch*.16,.03,pitch*.55),mat=M(color,.3,.4,{emissive:color,emissiveIntensity:.25});
  const n=sites.length,a=new T.InstancedMesh(g,mat,n),b=new T.InstancedMesh(g2,mat,n),o=new T.Object3D();
  const us=sites.map(s=>s.u),vs=sites.map(s=>s.v),u0=(Math.min(...us)+Math.max(...us))/2,v0=(Math.min(...vs)+Math.max(...vs))/2;
  sites.forEach((s,i)=>{o.position.set(cx+(s.u-u0)*pitch,y,cz+(s.v-v0)*pitch);o.updateMatrix();a.setMatrixAt(i,o.matrix);b.setMatrixAt(i,o.matrix);});p.add(a,b);return {a,b};
}
export function createCompare(){
  const root=new T.Group(),table=M(0xe9e7df,.05,.8),si=M(0xb7b9c4,.75,.22),die=M(0x1f232b,.55,.2),pcb=M(0xbfc4c7,.85,.3);
  box(root,8,-.5,0,170,1,80,table);
  const chips=[{key:'sycamore',x:-38,sites:SYC_LAYOUT,die:1.15,color:0x7fb6d9},{key:'willow',x:-6,sites:CHIP_LAYOUT.qubits,die:CHIP.die,color:0xe9d9a6}];
  const cols=[];
  for(const c of chips){const m=MACHINES.find(k=>k.key===c.key),s=SCALE;
    box(root,c.x,.25,0,6.4*s*.42,.5,6.4*s*.42,pcb);box(root,c.x,.55,0,CHIP.base*s,.1,CHIP.base*s,si);box(root,c.x,.65,0,c.die*s,.1,c.die*s,die);
    crosses(root,c.sites,CHIP.pitch*s,c.x,0,c.color,.72);
    const h=m.t1*.22;cols.push(box(root,c.x,h/2,-22,4,h,2,M(c.key==='willow'?0xdcae52:0x9aa3a8,.3,.5,{transparent:true,opacity:.9})));}
  // the "useful" scale: one distance-27 logical qubit (2·27² − 1 physical qubits) at the same pitch
  const d=distanceFor(1e-6),code=surfaceCode(d,0),sites=[...code.data.map(p=>({u:p.x+p.y,v:p.x-p.y})),...code.stab.map(st=>{const [u,v]=toChip(st.x-.5,st.y-.5);return {u:u+1,v};})];
  box(root,40,.1,0,52,.2,52,M(0x2a2533,.4,.5));const big=crosses(root,sites,CHIP.pitch*SCALE,40,0,0xc792ea,.24);
  const tex=canvasTex(1024,128,(x,w,h)=>{x.fillStyle='#e9e7df';x.fillRect(0,0,w,h);x.fillStyle='#3a3f3c';x.font='600 46px "Segoe UI",Arial';x.fillText(tr(`一个逻辑比特 · d = {0} · {1} 个物理比特`, d, physQubits(d).toLocaleString()),20,80);});
  const sign=new T.Mesh(new T.PlaneGeometry(36,4.5),new T.MeshBasicMaterial({map:tex}));sign.rotation.x=-Math.PI/2;sign.position.set(40,.21,29);root.add(sign);
  const anchors=()=>[{text:tr(`Sycamore 2019 · {0} 比特`, PUBLIC.sycamore.qubits),pos:V(-38,1,-8),kind:''},{text:tr(`Willow 2024 · {0} 比特`, PUBLIC.qubits),pos:V(-6,1,-8),kind:'sel'},
    {text:`T1 ≈ ${PUBLIC.sycamore.t1} µs`,pos:V(-38,PUBLIC.sycamore.t1*.22+1,-22),kind:''},{text:`T1 ≈ ${PUBLIC.t1.qec}–${PUBLIC.t1.rcs} µs`,pos:V(-6,PUBLIC.t1.qec*.22+1,-22),kind:'sel'},
    {text:tr(`码距 {0} 的逻辑比特：{1} 个`, d, physQubits(d).toLocaleString()),pos:V(40,1,-27),kind:'sel'}];
  return {root,anchors,big,stats:{bigQubits:sites.length,d}};
}
