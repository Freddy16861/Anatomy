import * as T from 'three';
import {mesh,cylY,lathe,V} from './geo.js';
import {materials} from './materials.js';
import {PUBLIC,TAU} from './data.js';
// Interceptors along +x (nose at +x), centred on their length. Section layout per public cut-away descriptions:
// GEM-T: radome + seeker, guidance, blast-fragmentation warhead (yellow band), solid motor (brown band), control section.
// PAC-3 MSE: Ka-band seeker, guidance, 180 attitude-control motors, lethality enhancer, two-pulse motor, control section.
// Section lengths and internals are illustrative; outer length / diameter follow REFERENCES.md.
const along=g=>{g.rotateZ(-Math.PI/2);return g;};
const ogive=(r,L,n=14,tip=.012)=>Array.from({length:n+1},(_,i)=>{const t=i/n,y=t*L;const rho=(r*r+L*L)/(2*r),rr=Math.sqrt(Math.max(0,rho*rho-y*y))+r-rho;return [Math.max(tip,rr),y];});
function fins(g,x0,root,tip,h,sweep,R,mat,th=.014,n=4,rot=Math.PI/4){
  const s=new T.Shape();s.moveTo(0,0);s.lineTo(root,0);s.lineTo(sweep+tip,h);s.lineTo(sweep,h);s.lineTo(0,0);
  const geo=new T.ExtrudeGeometry(s,{depth:th,bevelEnabled:false});geo.translate(0,0,-th/2);
  for(let i=0;i<n;i++){const a=rot+i/n*TAU,f=new T.Mesh(geo,mat);const pv=new T.Group();pv.rotation.x=a;g.add(pv);f.position.set(x0,R*.96,0);pv.add(f);f.castShadow=true;}}
export function createInterceptor(kind,{detail=true}={}){
  const M=materials(),root=new T.Group(),isG=kind==='gemt',spec=isG?PUBLIC.gemt:PUBLIC.mse,L=spec.L,R=spec.D/2,seg=detail?40:14;
  const secs={};const sec=(k,x0,x1)=>{const g=new T.Group();g.userData.x=[x0,x1];root.add(g);secs[k]=g;return g;};
  const shell=(g,x0,x1,mat,r=R)=>mesh(along(lathe([[r,x0],[r,x1]],seg)),mat,g);
  const wall=(g,x0,x1,mat,ri=R*.9)=>{if(detail)mesh(along(lathe([[ri,x1],[ri,x0]],seg)),M.case,g);};
  const L2=L/2;let cuts;
  if(isG)cuts={radome:[L-.95,L],guid:[L-1.75,L-.95],war:[L-2.45,L-1.75],motor:[.65,L-2.45],ctrl:[0,.65]};
  else cuts={radome:[L-.62,L],guid:[L-1.25,L-.62],acm:[L-1.55,L-1.25],war:[L-1.85,L-1.55],motor:[.55,L-1.85],ctrl:[0,.55]};
  // radome + seeker
  {const [a,b]=cuts.radome,g=sec('radome',a,b);mesh(along(lathe(ogive(R,b-a,detail?18:10).map(([r,y])=>[r,a+y]),seg)),M.radome,g);
    if(detail){const d=new T.Group();d.position.x=a+.18;g.add(d);mesh(new T.SphereGeometry(R*.78,24,10,0,TAU,0,Math.PI*.35),M.seeker,d,{r:[0,0,-Math.PI/2]});
      mesh(cylY(R*.3,.18,14),M.darkSteel,d,{p:[-.08,0,0],r:[0,0,Math.PI/2]});mesh(cylY(.02,.25,6),M.darkSteel,d,{p:[-.14,0,0],r:[0,0,0]});}}
  // guidance electronics
  {const [a,b]=cuts.guid,g=sec('guid',a,b);shell(g,a,b,M.msl);wall(g,a,b);
    if(detail)for(let i=0;i<5;i++){const x=a+.08+i*(b-a-.16)/4;mesh(new T.BoxGeometry(.012,R*1.4,R*1.2),M.pcb,g,{p:[x,0,0]});mesh(new T.BoxGeometry(.03,R*.2,R*.3),M.darkSteel,g,{p:[x,R*.3,0]});}
    if(!isG){mesh(along(lathe([[R+.002,b-.06],[R+.002,b-.02]],seg)),M.mslDark,g);}}
  // ACM ring (MSE): 180 small solid motors in 10 rings of 18
  if(!isG){const [a,b]=cuts.acm,g=sec('acm',a,b);shell(g,a,b,M.acm,R);wall(g,a,b);
    if(detail){const geo=cylY(.0095,.018,8),inst=new T.InstancedMesh(geo,M.mslDark,PUBLIC.cri.acm),m=new T.Matrix4(),q=new T.Quaternion(),pos=[];let k=0;
    for(let ring=0;ring<10;ring++)for(let j=0;j<18;j++){const x=a+.02+ring*(b-a-.04)/9,ang=(j+(ring%2)*.5)/18*TAU,n=V(0,Math.cos(ang),Math.sin(ang));
      q.setFromUnitVectors(V(0,1,0),n);m.compose(V(x,n.y*R,n.z*R),q,V(1,1,1));inst.setMatrixAt(k++,m);pos.push(x,n.y*(R+.01),n.z*(R+.01));}
    g.add(inst);root.userData.acm=pos;}
    if(detail)for(let i=0;i<18;i++){const ang=i/18*TAU;mesh(new T.BoxGeometry(b-a-.02,.02,.04),M.case,g,{p:[(a+b)/2,Math.cos(ang)*R*.8,Math.sin(ang)*R*.8],r:[ang,0,0]});}}
  // warhead (GEM-T) / lethality enhancer (MSE, ~24 tungsten fragments, 示意 count)
  {const [a,b]=cuts.war,g=sec('war',a,b);shell(g,a,b,M.msl);mesh(along(lathe([[R+.002,a+.05],[R+.002,a+.12]],seg)),M.band,g);wall(g,a,b);
    if(isG){for(let i=0;i<4;i++){const ang=i/4*TAU+Math.PI/4;mesh(new T.BoxGeometry(.16,.03,.06),M.radome,g,{p:[b-.12,Math.cos(ang)*(R+.012),Math.sin(ang)*(R+.012)],r:[ang,0,0]});}
      if(detail){mesh(cylY(R*.78,b-a-.12,seg),M.frag,g,{p:[(a+b)/2,0,0],r:[0,0,Math.PI/2]});mesh(cylY(R*.55,b-a-.1,seg),M.band,g,{p:[(a+b)/2,0,0],r:[0,0,Math.PI/2]});}}
    else if(detail){mesh(cylY(R*.4,b-a-.06,16),M.band,g,{p:[(a+b)/2,0,0],r:[0,0,Math.PI/2]});for(let i=0;i<24;i++){const ang=i/12*TAU,x=(a+b)/2+(i<12?-.06:.06);mesh(new T.BoxGeometry(.05,.045,.045),M.tungsten,g,{p:[x,Math.cos(ang)*R*.68,Math.sin(ang)*R*.68],r:[ang,0,0]});}}}
  // motor
  {const [a,b]=cuts.motor,g=sec('motor',a,b);shell(g,a,b,M.msl);mesh(along(lathe([[R+.002,b-.2],[R+.002,b-.12]],seg)),M.brown,g);wall(g,a,b,R*.93);
    if(detail){// propellant grain with a star bore (GEM-T) / two pulses with a bulkhead (MSE)
      const star=new T.Shape(),n=isG?7:6,ro=R*.9,ri=R*.32;for(let i=0;i<=n*2;i++){const ang=i/(n*2)*TAU,r=i%2?ri*1.5:ri;const x=Math.cos(ang)*r,y=Math.sin(ang)*r;i?star.lineTo(x,y):star.moveTo(x,y);}
      const outer=new T.Shape();outer.absarc(0,0,ro,0,TAU,false);outer.holes.push(new T.Path(star.getPoints().reverse()));
      const mk=(x0,x1)=>{const geo=new T.ExtrudeGeometry(outer,{depth:x1-x0,bevelEnabled:false,curveSegments:32});geo.rotateY(Math.PI/2);geo.translate(x0,0,0);return mesh(geo,M.grain,g);};
      if(isG)mk(a+.06,b-.06);else{const mid=a+(b-a)*.58;mk(mid+.05,b-.06);mk(a+.06,mid-.05);mesh(cylY(R*.92,.06,seg),M.darkSteel,g,{p:[mid,0,0],r:[0,0,Math.PI/2]});}}}
  // control section: fins, actuators, nozzle
  {const [a,b]=cuts.ctrl,g=sec('ctrl',a,b);shell(g,a+.08,b,M.msl);mesh(along(lathe([[R*.55,a],[R*.95,a+.08]],seg)),M.mslDark,g);
    mesh(along(lathe([[R*.5,a-.01],[R*.62,a+.06],[R*.4,a+.2]],seg)),M.darkSteel,g);
    if(isG)fins(g,a+.02,.62,.28,.22,.3,R,M.fin);else fins(g,a+.02,.5,.22,.16,.26,R,M.fin);
    if(detail)for(let i=0;i<4;i++){const ang=Math.PI/4+i/4*TAU;mesh(cylY(.025,.28,8),M.steel,g,{p:[a+.35,Math.cos(ang)*R*.55,Math.sin(ang)*R*.55],r:[0,0,Math.PI/2]});}}
  // centre on the length
  for(const g of Object.values(secs))g.position.x=-L2;
  root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
  const order=Object.keys(secs);
  function setExplode(e){order.forEach((k,i)=>{secs[k].position.x=-L2+(i-(order.length-1)/2)*-e*.55;});}
  const anchor=k=>{const [a,b]=secs[k].userData.x;return V((a+b)/2+secs[k].position.x,R+.12,0);};
  return {root,secs,order,setExplode,anchor,L,R,kind};
}
// Simplified low-poly round for canisters / far views.
export function createRound(kind){return createInterceptor(kind==='cri'?'mse':kind,{detail:false});}

// ---------------- threats (示意 shapes) ----------------
export function createThreat(kind){const M=materials(),g=new T.Group();
  if(kind==='tbm'){// Scud-class: 11 m × 0.88 m body (shown as the separating warhead + body)
    mesh(along(lathe([[.44,-5.5],[.44,3.2]],24)),M.scud,g);mesh(along(lathe(ogive(.44,2.3,12).map(([r,y])=>[r,3.2+y]),24)),M.scudNose,g);fins(g,-5.5,.9,.4,.45,.3,.44,M.scud,.03,4,0);}
  else if(kind==='cruise'){mesh(along(lathe([[.26,-3],[.26,2.4]],18)),M.grey,g);mesh(along(lathe(ogive(.26,.7,8).map(([r,y])=>[r,2.4+y]),18)),M.grey,g);
    mesh(new T.BoxGeometry(.5,.03,2.6),M.grey,g,{p:[.2,-.05,0]});fins(g,-3,.5,.25,.35,.2,.26,M.grey,.02,3,Math.PI/2);}
  else if(kind==='aircraft'){mesh(along(lathe([[.2,-8],[.75,-6],[.8,2],[.5,5],[.05,8]],20)),M.grey,g);
    const w=new T.Shape();w.moveTo(2,0);w.lineTo(-3,6.5);w.lineTo(-4.5,6.5);w.lineTo(-4.5,-6.5);w.lineTo(-3,-6.5);w.lineTo(2,0);const wg=new T.ExtrudeGeometry(w,{depth:.12,bevelEnabled:false});wg.rotateX(Math.PI/2);mesh(wg,M.grey,g);
    const f=new T.Shape();f.moveTo(0,0);f.lineTo(2.4,0);f.lineTo(3.4,2.8);f.lineTo(2.4,2.8);const fg=new T.ExtrudeGeometry(f,{depth:.1,bevelEnabled:false});mesh(fg,M.grey,g,{p:[-7.8,.6,-.05]});}
  else{// delta-wing one-way attack drone, ~3.5 m
    mesh(along(lathe([[.05,-1.7],[.25,-1.2],[.25,1.3],[.05,1.75]],14)),M.droneM,g);const w=new T.Shape();w.moveTo(1.2,0);w.lineTo(-1.4,1.25);w.lineTo(-1.6,1.25);w.lineTo(-1.6,-1.25);w.lineTo(-1.4,-1.25);w.lineTo(1.2,0);
    const wg=new T.ExtrudeGeometry(w,{depth:.05,bevelEnabled:false});wg.rotateX(Math.PI/2);mesh(wg,M.droneM,g);for(const s of [1,-1])mesh(new T.BoxGeometry(.4,.35,.03),M.droneM,g,{p:[-1.45,.17,s*1.24]});}
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;});return g;}
