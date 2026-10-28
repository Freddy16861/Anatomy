import * as T from 'three';
import {V,V2,add,blk,cyl,rod,tube,prism,plate,stretch,bake,mats,canvasTex,rng,CLIP} from './kit.js';
import {DECK_PARKED,HANGAR_PARKED,LV,SHIP,DECK,ELEVATORS,ISLAND,HANGAR,CATS,LAND,AWE,PLANT,MAGAZINES,DEFENSE,NIMITZ_LAYOUT,EXPLODE,PUBLIC,
  hbTop,keelY,halfBeam,deckEdge,landPoint,catPoint,clamp,lerp,TAU} from './data.js';
import {makeAircraft} from './aircraft.js';

// ---------- hull ----------
// Hull lines lofted from the pure half-beam function in three paint bands: red antifouling, black boot-top, haze grey.
function stations(){const xs=[];for(let x=SHIP.hullStern;x<SHIP.hullBow;x+=x<-120||x>110?1.5:5)xs.push(x);xs.push(SHIP.hullBow);return xs;}
function hullBand(p,yA,yB,mat){
  const xs=stations(),K=14,pos=[],idx=[],R=2*(K+1);
  for(const x of xs){const y0=Math.max(yA,keelY(x)),y1=Math.max(yB,y0),ys=[];for(let k=0;k<=K;k++)ys.push(y0+(y1-y0)*(k/K)**1.25);
    for(let k=K;k>=0;k--)pos.push(x,ys[k],-halfBeam(x,ys[k]));for(let k=0;k<=K;k++)pos.push(x,ys[k],halfBeam(x,ys[k]));}
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<R-1;j++){const a=i*R+j,b=a+R;idx.push(a,b,a+1,a+1,b,b+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return add(p,g,mat);
}
// Closed section outline at station x (yz plane), from yA up to yB.
function sectionShape(x,yA,yB,K=16){const y0=Math.max(yA,keelY(x)),pts=[];for(let k=0;k<=K;k++){const y=y0+(yB-y0)*k/K;pts.push(V2(halfBeam(x,y),y));}for(let k=K;k>=0;k--){const y=y0+(yB-y0)*k/K;pts.push(V2(-halfBeam(x,y),y));}return new T.Shape(pts);}
function bulkhead(p,x,yA,yB,mat){const g=new T.ShapeGeometry(sectionShape(x,yA,yB));g.rotateY(-Math.PI/2);g.translate(x,0,0);return add(p,g,mat);}
// Horizontal deck plate following the hull at height y between x0 and x1.
function innerDeck(p,y,x0,x1,mat,t=.3,inset=.4){const pts=[];for(let x=x0;x<=x1;x+=4)pts.push([x,halfBeam(x,y)-inset]);for(let x=x1;x>=x0;x-=4)pts.push([x,-(halfBeam(x,y)-inset)]);return plate(p,pts.filter(q=>Math.abs(q[1])>.5||true),y-t,mat,t);}
// Vertical ribbon wall following the main-deck outline on one side, skipping door openings.
function sideWall(p,side,y0,y1,doors,mat){
  const xs=stations().filter(x=>x>=SHIP.hullStern);let run=[];
  const flush=()=>{if(run.length>1){const pos=[],idx=[];run.forEach((x,i)=>{const z=side*hbTop(x);pos.push(x,y0,z,x,y1,z);if(i)idx.push(2*i-2,2*i,2*i-1,2*i-1,2*i,2*i+1);});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();add(p,g,mat);}run=[];};
  for(const x of xs){const inDoor=doors.some(d=>x>d[0]&&x<d[1]);if(inDoor){const d=doors.find(d=>x>d[0]&&x<d[1]);run.push(d[0]);flush();}else{if(!run.length){const d=doors.find(d=>Math.abs(x-d[1])<6&&x>=d[1]);if(d)run.push(d[1]);}run.push(x);}}
  flush();
}

// ---------- flight deck markings (drawn, not copied artwork) ----------
const DW=4096,DH=1084,px=x=>(x+170)/340*DW,pz=z=>(z+45)/90*DH,PM=DW/340;
function deckTexture(layout){
  return canvasTex(DW,DH,(c,w,h)=>{
    c.fillStyle='#4a4f53';c.fillRect(0,0,w,h);const r=rng(7);
    for(let i=0;i<1400;i++){c.fillStyle=`rgba(${r()<.5?30:96},${r()<.5?33:101},${r()<.5?36:105},${.04+r()*.05})`;c.beginPath();c.ellipse(r()*w,r()*h,10+r()*40,6+r()*20,r()*3,0,TAU);c.fill();}
    for(let i=0;i<260;i++){c.fillStyle=`rgba(15,15,15,${.06+r()*.1})`;c.beginPath();c.ellipse(r()*w,r()*h,8+r()*40,3+r()*12,r()*3,0,TAU);c.fill();}
    const line=(pts,col,wd,dash=[])=>{c.strokeStyle=col;c.lineWidth=wd*PM;c.setLineDash(dash.map(d=>d*PM));c.beginPath();pts.forEach(([x,z],i)=>i?c.lineTo(px(x),pz(z)):c.moveTo(px(x),pz(z)));c.stroke();c.setLineDash([]);};
    // landing area: edge lines, dashed centreline, ramp stripes
    const L=s=>landPoint(s);line([landPoint(0,-12),landPoint(215,-12)],'#e9e9e2',.45,[6,4]);line([landPoint(0,12),landPoint(215,12)],'#e9e9e2',.45,[6,4]);
    line([L(0),L(230)],'#e9e9e2',.35,[3,3]);line([landPoint(4,-12),landPoint(4,12)],'#d8c040',.4);
    for(let i=0;i<12;i++)line([landPoint(1,-11+i*2),landPoint(1,-10+i*2)],i%2?'#c03028':'#e9e9e2',1.6);
    // foul lines
    line([landPoint(10,13.5),landPoint(210,13.5)],'#c03028',.3,[2,2]);
    // catapult tracks and IDs
    CATS.forEach((k,i)=>{line([catPoint(k,-14),catPoint(k,PUBLIC.emalsStroke+2)],'#e9e9e2',.25,[1.5,1.5]);line([catPoint(k,-2),catPoint(k,PUBLIC.emalsStroke)],'#1d2023',.6);
      c.save();const [x,z]=catPoint(k,-9);c.translate(px(x),pz(z));c.rotate(Math.PI/2-k.heading);c.fillStyle='#e9e9e2';c.font=`700 ${5*PM}px Arial`;c.textAlign='center';c.textBaseline='middle';c.fillText(String(i+1),0,0);c.restore();});
    // bow centreline, taxi lines, elevator outlines, weapons-elevator hatches
    line([[168,0],[30,0]],'#e9e9e2',.3,[4,4]);line([[40,15],[-40,15]],'#d8c040',.25);line([[-40,15],[-150,18]],'#d8c040',.25);
    for(const e of layout.elevators){c.strokeStyle='#d8c040';c.lineWidth=.35*PM;c.setLineDash([1*PM,1*PM]);c.strokeRect(px(e.x0)+2,pz(Math.min(e.z0,e.z1))+2,(e.x1-e.x0)*PM-4,Math.abs(e.z1-e.z0)*PM-4);c.setLineDash([]);}
    for(const [x,z] of layout.hatches||[]){c.fillStyle='#3a3e42';c.fillRect(px(x-1.6),pz(z-1.6),3.2*PM,3.2*PM);c.strokeStyle='#d8c040';c.lineWidth=.25*PM;c.strokeRect(px(x-1.6),pz(z-1.6),3.2*PM,3.2*PM);}
    // deck-edge line and hull numbers at both ends
    c.strokeStyle='#e9e9e2';c.lineWidth=.25*PM;c.beginPath();DECK.forEach(([x,z],i)=>i?c.lineTo(px(x),pz(z)):c.moveTo(px(x),pz(z)));c.closePath();c.stroke();
    const num=(x,z,rot,size)=>{c.save();c.translate(px(x),pz(z));c.rotate(rot);c.font=`700 ${size*PM}px "Arial Narrow",Arial`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#1d2124';c.fillText(layout.number,.5*PM,.5*PM);c.fillStyle='#ecebe4';c.fillText(layout.number,0,0);c.restore();};
    num(150,0,Math.PI/2,16);num(-150,24,-Math.PI/2,12);
  });
}
function deckTop(p,tex,mat){
  const s=new T.Shape(DECK.map(([x,z])=>V2(x,-z))),g=new T.ShapeGeometry(s);g.rotateX(-Math.PI/2);g.translate(0,LV.flight+.06,0);
  const P=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<P.count;i++)uv.setXY(i,(P.getX(i)+170)/340,1-(P.getZ(i)+45)/90);
  mat.map=tex;mat.color.setHex(0xffffff);mat.polygonOffset=true;mat.polygonOffsetFactor=-4;mat.polygonOffsetUnits=-4;mat.needsUpdate=true;return add(p,g,mat);
}
const numberTex=n=>canvasTex(512,320,(c,w,h)=>{c.clearRect(0,0,w,h);c.font='700 260px "Arial Narrow",Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#202426';c.fillText(n,w/2+10,h/2+10);c.fillStyle='#ecebe4';c.fillText(n,w/2,h/2);});

// ---------- island ----------
function island(g,m,I,ford){
  const ch=(x0,x1,z0,z1,c)=>[[x1-c,z0],[x1,z0+c],[x1,z1-c],[x1-c,z1],[x0,z1],[x0,z0]];
  const y1=LV.flight+6.5,y2=LV.flight+13,y3=I.top;
  prism(g,ch(I.x0,I.x1,I.z0,I.z1,1.6),LV.flight,ch(I.x0+.3,I.x1-.3,I.z0+.3,I.z1,1.6),y1,m.haze);
  prism(g,ch(I.x0+.8,I.x1-1.5,I.z0+.4,I.z1-.3,1.4),y1,ch(I.x0+1.2,I.x1-2,I.z0+.8,I.z1-.7,1.4),y2,m.haze);
  const xa=I.x1-2.2,xb=xa-4.5,xc=xa-12.5,zc=(I.z0+I.z1)/2;
  // windows: navigation bridge forward, primary flight control aft-port
  blk(g,I.x1-1.6,I.x1-1.3,y2-2.4,y2-.9,I.z0+2,I.z1-2,m.glass);blk(g,I.x0+1.5,I.x1-4,y2-2.4,y2-.9,I.z0+.55,I.z0+.85,m.glass);blk(g,I.x0+1.5,I.x1-4,y2-2.4,y2-.9,I.z1-.65,I.z1-.35,m.glass);
  blk(g,I.x0+.7,I.x0+1,y1-2.4,y1-.9,I.z0+1,I.z1-1,m.glass);
  let faces=[];
  if(ford){
    // upper block: a pointed-aft pentagon carrying the three Dual Band Radar faces
    const P=[[xa,I.z0+1.2],[xa,I.z1-1.0],[xb,I.z1-.6],[xc,zc],[xb,I.z0+.8]],cx=P.reduce((s,q)=>s+q[0],0)/5,cz=P.reduce((s,q)=>s+q[1],0)/5,top=P.map(([x,z])=>[lerp(x,cx,.1),lerp(z,cz,.1)]);
    prism(g,P,y2,top,y3,m.haze);blk(g,xc-.5,xa-1,y3,y3+.4,I.z0+1.5,I.z1-1.5,m.hazeDark);
    faces=[[P[0],P[1]],[P[2],P[3]],[P[3],P[4]]].map(([a,b])=>{const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);let n=[dz/l,-dx/l];if(n[0]*(mx-cx)+n[1]*(mz-cz)<0)n=[-n[0],-n[1]];return {mx,mz,t:[dx/l,dz/l],n,l};});
    for(const f of faces){const ang=Math.atan2(f.n[0],f.n[1]);
      [[-1.9,3.5,'radar'],[1.95,2.3,'radar']].forEach(([o,s],k)=>{const oct=new T.CylinderGeometry(s/2,s/2,.35,8);oct.rotateX(Math.PI/2);oct.rotateZ(Math.PI/8);
        const msh=add(g,oct,m.radar,[f.mx+f.t[0]*o+f.n[0]*.25,y2+(k?4.6:3.6),f.mz+f.t[1]*o+f.n[1]*.25]);msh.rotation.y=ang;msh.rotateX(-.2);
        const fr=add(g,new T.BoxGeometry(s*1.05,s*1.05,.15),m.hazeDark,[f.mx+f.t[0]*o+f.n[0]*.08,y2+(k?4.6:3.6),f.mz+f.t[1]*o+f.n[1]*.08]);fr.rotation.y=ang;fr.rotateX(-.2);});}
    // mast: enclosed tapered tower, platforms, pole, radomes
    const mx=xc+5.5,mz=zc;prism(g,ch(mx-1.8,mx+1.8,mz-1.6,mz+1.6,.5),y3+.4,ch(mx-1.1,mx+1.1,mz-1,mz+1,.3),y3+11,m.haze);
    for(const [y,r] of [[y3+11,2.6],[y3+15.5,1.6]])add(g,new T.CylinderGeometry(r,r,.3,8),m.hazeDark,[mx,y,mz]);
    rod(g,[mx,y3+11,mz],[mx,I.mast!==undefined?ISLAND.mast:y3+23,mz],.35,m.steel);rod(g,[mx,y3+14,mz-3.2],[mx,y3+14,mz+3.2],.12,m.steel);rod(g,[mx,y3+18,mz-2.2],[mx,y3+18,mz+2.2],.1,m.steel);
    for(const s of [-1,1]){add(g,new T.SphereGeometry(.85,16,10),m.white,[mx,y3+12.2,mz+s*1.9]);rod(g,[mx,y3+14,mz+s*3],[mx,y3+16,mz+s*3],.06,m.steel);}
    add(g,new T.SphereGeometry(.6,14,8),m.white,[mx,y3+16.4,mz]);
  }else{
    // Nimitz-style: rectangular upper block, rotating radars on a lattice mast (schematic)
    blk(g,I.x0+4,I.x1-3,y2,y3,I.z0+1.4,I.z1-1.2,m.haze);const mx=(I.x0+I.x1)/2;
    for(const y of [y3+3,y3+9])rod(g,[mx-2,y3,zc],[mx,y+4,zc],.3,m.steel);rod(g,[mx+2,y3,zc],[mx,y3+13,zc],.3,m.steel);
    blk(g,mx-3.5,mx+3.5,y3+8,y3+10.5,zc-.2,zc+.2,m.radar);blk(g,mx-2.5,mx+2.5,y3+12,y3+13.5,zc-.15,zc+.15,m.radar);blk(g,I.x0+2,I.x0+6,y3,y3+3,zc-1.5,zc+1.5,m.hazeDark);
  }
  // hull number decals and small fittings
  const tex=numberTex(ford?'78':'68'),dm=new T.MeshStandardMaterial({map:tex,transparent:true,roughness:.6,clippingPlanes:[CLIP]});
  for(const s of [1,-1]){const d=add(g,new T.PlaneGeometry(7,4.4),dm,[(I.x0+I.x1)/2-2,y1+3.4,s>0?I.z1-.28:I.z0+.38]);d.rotation.y=s>0?0:Math.PI;d.userData.keep=true;}
  const r=rng(ford?3:4);for(let i=0;i<14;i++){const x=lerp(I.x0+1,I.x1-1,r()),y=LV.flight+r()*y1*.0+r()*5.5;blk(g,x,x+.8+r()*1.4,LV.flight+r()*5,LV.flight+1+r()*5,I.z0-.25,I.z0+.05,m.hazeDark);}
  return faces;
}

// ---------- the carrier ----------
export function createCarrier({variant='ford'}={}){
  const ford=variant==='ford',root=new T.Group(),systems={},pickable=[],stats={parts:0,stators:0,alternators:0,wires:0,elevators:0,awe:0,aircraft:0,hangarAircraft:0,props:0};
  const key=k=>ford?k:'nimitz-'+k;
  const sys=k=>{const g=new T.Group();g.userData.system=key(k);g.userData.home=new T.Vector3();systems[k]=g;root.add(g);return g;};
  const layout=ford?{number:'78',elevators:ELEVATORS,hatches:AWE.upper,island:ISLAND,wires:LAND.wires}:{number:'68',elevators:NIMITZ_LAYOUT.elevators,hatches:[],island:NIMITZ_LAYOUT.island,wires:NIMITZ_LAYOUT.wires};
  const moving={};

  // hull
  {const g=sys('hull'),m=mats(key('hull'));
    hullBand(g,-20,-.6,m.shellRed);hullBand(g,-.6,1.2,m.shellBlack);hullBand(g,1.2,LV.main,m.shellHaze);
    // transom and stern wall with the fantail opening
    bulkhead(g,SHIP.hullStern+.01,-20,LV.main,m.haze);
    const ts=hbTop(SHIP.hullStern);blk(g,SHIP.hullStern-.3,SHIP.hullStern,LV.main,LV.hangarTop,-ts,-9,m.haze);blk(g,SHIP.hullStern-.3,SHIP.hullStern,LV.main,LV.hangarTop,9,ts,m.haze);blk(g,SHIP.hullStern-.3,SHIP.hullStern,13.5,LV.hangarTop,-9,9,m.haze);
    const doors=s=>layout.elevators.filter(e=>e.side===s).map(e=>[e.x0,e.x1]);
    sideWall(g,1,LV.main,LV.hangarTop,doors(1),m.shellHaze);sideWall(g,-1,LV.main,LV.hangarTop,doors(-1),m.shellHaze);
    blk(g,SHIP.hullBow-1,SHIP.hullBow,4,LV.hangarTop,-hbTop(SHIP.hullBow-1),hbTop(SHIP.hullBow-1),m.haze);
    // hull-side openings: vents, boat and replenishment doors (positions schematic), and the main-deck knuckle line
    for(const s of [1,-1])for(let x=-150;x<=140;x+=7.5){if(layout.elevators.some(e=>e.side===s&&x>e.x0-4&&x<e.x1+4))continue;const z=s*(hbTop(x)+.06),big=Math.abs(x%45)<4;
      blk(g,x-(big?3:1.1),x+(big?3:1.1),big?LV.main+1.2:LV.hangarTop-3.2,big?LV.main+5:LV.hangarTop-2,z-.05,z+.05,m.dark);}
    for(const s of [1,-1]){const pts=stations().filter(x=>x>-158&&x<160);for(let i=1;i<pts.length;i++)rod(g,[pts[i-1],LV.main,s*hbTop(pts[i-1])],[pts[i],LV.main,s*hbTop(pts[i])],.18,m.hazeDark,5);}
    // sponson braces under the deck overhang
    for(let x=-150;x<=150;x+=12)for(const s of [1,-1]){const e=deckEdge(x,s),h=hbTop(x);if(Math.abs(e)-h>4&&!layout.elevators.some(q=>q.side===s&&x>q.x0-2&&x<q.x1+2))rod(g,[x,LV.main+3,s*h],[x,LV.hangarTop-.1,e-s*1.5],.35,m.hazeDark,6);}
    if(ford){
      // internal decks and watertight bulkheads (seen in the section)
      for(const y of [2.6,-3.2])innerDeck(g,y,-150,150,m.shellDark,.25);
      for(let x=-140;x<=150;x+=20)bulkhead(g,x,-20,LV.main,m.shellDark);
      // anchors and hawse pipes
      for(const s of [1,-1]){const x=150,z=s*(halfBeam(x,4)+.2);add(g,new T.TorusGeometry(.9,.25,8,16),m.dark,[x,4,z]).rotation.y=Math.PI/2;blk(g,x-1.2,x+1.2,2.4,3.4,z-.4,z+.4,m.dark);}
      // magazines below the waterline
      const mm=mats(key('hull'));for(const M of MAGAZINES){blk(g,M.x0,M.x1,M.y0,M.y0+.3,-11,11,mm.dark);for(let x=M.x0+3;x<M.x1-2;x+=5)for(const z of [-8,-4,4,8])blk(g,x,x+3.2,M.y0+.3,M.y0+2.2,z-1.2,z+1.2,mm.yellow);}
    }
  }
  // flight deck
  {const g=sys('deck'),m=mats(key('deck'));
    plate(g,DECK,LV.hangarTop,m.haze,LV.flight-LV.hangarTop);
    m.top=m.deck.clone();m.top.onBeforeCompile=m.deck.onBeforeCompile;m.top.customProgramCacheKey=m.deck.customProgramCacheKey;deckTop(g,deckTexture(layout),m.top);
    // catwalk lips and the optical landing system on the port edge
    for(let i=0;i<DECK.length;i++){const a=DECK[i],b=DECK[(i+1)%DECK.length];if(Math.hypot(b[0]-a[0],b[1]-a[1])>3)rod(g,[a[0],LV.flight+.15,a[1]],[b[0],LV.flight+.15,b[1]],.12,m.hazeDark,6);}
    if(ford){const x=-104,z=deckEdge(x,-1)+1.5;blk(g,x-1,x+1,LV.flight,LV.flight+2.6,z-.6,z+.6,m.dark);for(let k=0;k<5;k++)blk(g,x+1,x+1.1,LV.flight+.6+k*.4,LV.flight+.9+k*.4,z-.5,z+.5,k===2?m.yellow:m.lamp);
      blk(g,x-.6,x+.6,LV.flight,LV.flight+1.4,z+1.8,z+3.2,m.white);}
  }
  // island
  const islandG=sys('island');const dbr=island(islandG,mats(key('island')),layout.island,ford);
  // elevators
  {const g=sys('elevators'),m=mats(key('elevators'));moving.elevators={};
    for(const e of layout.elevators){const pg=new T.Group();pg.userData.keep=true;g.add(pg);const w=e.x1-e.x0,d=e.z1-e.z0;
      blk(pg,-w/2,w/2,-.8,0,-d/2,d/2,m.deck);for(const s of [-1,1]){blk(pg,-w/2,w/2,-.02,.03,s*d/2-.35*s-.2,s*d/2-.35*s+.2,m.yellow);}blk(pg,-w/2,-w/2+.4,-.02,.03,-d/2,d/2,m.yellow);
      // safety stanchions along the outboard edge
      for(let x=-w/2+1;x<w/2;x+=2.5)rod(pg,[x,0,e.side*(d/2-.3)],[x,1.1,e.side*(d/2-.3)],.04,m.steel,5);
      bake(pg,pickable,key('elevators'));pg.position.set((e.x0+e.x1)/2,LV.flight,(e.z0+e.z1)/2);moving.elevators[e.key]=pg;stats.elevators++;
      // guide rails on the hull either side of the door
      for(const x of [e.x0,e.x1])blk(g,x-.4,x+.4,LV.main,LV.hangarTop,e.side*hbTop(x)-.2,e.side*hbTop(x)+e.side*.8,m.steel);}
    if(ford){moving.awe=[];moving.aweUp=[];
      for(const [x,z] of AWE.lower){for(const [dx,dz] of [[-1.6,-1.6],[1.6,-1.6],[-1.6,1.6],[1.6,1.6]])blk(g,x+dx-.12,x+dx+.12,AWE.bottom-.5,AWE.staging,z+dz-.12,z+dz+.12,m.steel);
        const car=blk(g,x-1.4,x+1.4,0,2.4,z-1.4,z+1.4,m.yellow);car.userData.keep=true;car.userData.system=key('elevators');car.geometry.translate(0,1.2,0);car.position.y=AWE.bottom;pickable.push(car);moving.awe.push(car);stats.awe++;}
      for(const [x,z] of AWE.upper){blk(g,x-1.7,x+1.7,LV.hangarTop,LV.flight-.05,z-1.7,z-1.5,m.steel);const h=blk(g,x-1.5,x+1.5,-.3,0,z-1.5,z+1.5,m.deck);h.userData.keep=true;h.userData.system=key('elevators');h.position.y=LV.flight+.04;h.userData.base=LV.flight+.04;pickable.push(h);moving.aweUp.push(h);stats.awe++;}}
  }
  // hangar
  if(ford){const g=sys('hangar'),m=mats(key('hangar'));
    const fl=[];for(let x=HANGAR.x0;x<=HANGAR.x1;x+=4)fl.push([x,hbTop(x)-.3]);for(let x=HANGAR.x1;x>=HANGAR.x0;x-=4)fl.push([x,-(hbTop(x)-.3)]);plate(g,fl,LV.main,m.hazeDark,.25);
    for(const x of [HANGAR.x0,HANGAR.x1])blk(g,x-.2,x+.2,LV.main,LV.hangarTop,-hbTop(x),hbTop(x),m.haze);
    for(const x of HANGAR.doors){const h=hbTop(x);for(const s of [1,-1]){blk(g,x-.4,x+.4,LV.main+.2,LV.hangarTop-.3,s*h,s*h*.55,m.hazeDark);blk(g,x-.6,x+.6,LV.hangarTop-.8,LV.hangarTop,s*h,s*h*.55,m.yellow);}}
    for(let x=HANGAR.x0+6;x<HANGAR.x1;x+=9)for(const z of [-12,0,12])blk(g,x-2,x+2,LV.hangarTop-.15,LV.hangarTop-.05,z-.25,z+.25,m.lamp);
    for(let x=HANGAR.x0+4;x<HANGAR.x1;x+=8)for(const s of [1,-1])blk(g,x-.2,x+.2,LV.main+.02,LV.main+.06,s*14-.1,s*14+.1,m.yellow);
    for(const [x,z,h,t] of HANGAR_PARKED){const a=makeAircraft(t,{folded:true,sys:key('hangar')});a.position.set(x,LV.main,z);a.rotation.y=h;a.userData.keep=true;g.add(a);a.traverse(o=>{if(o.isMesh)pickable.push(o);});stats.hangarAircraft++;stats.parts+=a.children.length;}
  }
  // EMALS: deck slots, shuttles, troughs with stator segments, energy-storage rooms
  {const g=sys('emals'),m=mats(key('emals'));moving.shuttles=[];moving.glow=[];moving.rotors=[];moving.jbd=[];
    const statorGeo=new T.BoxGeometry(1.8,1.1,1.3);
    for(const c of CATS){const len=PUBLIC.emalsStroke,mid=catPoint(c,len/2),ang=c.heading;
      const slot=blk(g,-len/2-2,len/2+2,LV.flight,LV.flight+.05,-.25,.25,m.dark);slot.position.set(mid[0],LV.flight+.025,mid[1]);slot.rotation.y=ang;
      const tr=add(g,new T.BoxGeometry(len+6,1.7,1.9),m.hazeDark,[mid[0],LV.flight-1.2,mid[1]]);tr.rotation.y=ang;
      if(ford){const inst=new T.InstancedMesh(statorGeo,m.coil,46),o=new T.Object3D();for(let i=0;i<46;i++){const p=catPoint(c,-2+i*2);o.position.set(p[0],LV.flight-1.25,p[1]);o.rotation.y=ang;o.updateMatrix();inst.setMatrixAt(i,o.matrix);}inst.userData.keep=true;inst.userData.system=key('emals');g.add(inst);pickable.push(inst);stats.stators+=46;}
      const sh=new T.Group();sh.userData.keep=true;g.add(sh);blk(sh,-1.2,1.2,-.05,.35,-.35,.35,m.steel);blk(sh,.6,1.6,.2,.5,-.12,.12,m.dark);sh.rotation.y=ang;bake(sh,pickable,key('emals'));moving.shuttles.push(sh);
      const glow=add(g,new T.BoxGeometry(7,1.2,1.4),new T.MeshBasicMaterial({color:0xffa040,transparent:true,opacity:.95,depthTest:false,clippingPlanes:[CLIP]}));glow.renderOrder=3;glow.rotation.y=ang;glow.visible=false;glow.userData.keep=true;moving.glow.push(glow);
      // jet blast deflector behind the start position: hinged panel, raised during launch
      const j=new T.Group();j.userData.keep=true;g.add(j);const jp=catPoint(c,-19);j.position.set(jp[0],LV.flight+.05,jp[1]);j.rotation.y=ang;
      const leaf=new T.Group();j.add(leaf);blk(leaf,-.3,0,0,4.2,-7,7,m.hazeDark);for(let k=-6;k<=6;k+=2)blk(leaf,-.35,-.3,.2,4,k-.05,k+.05,m.steel);bake(leaf,pickable,key('emals'));leaf.rotation.z=Math.PI/2;moving.jbd.push(leaf);
    }
    if(ford){// energy storage: 4 disk alternators per catapult (Wikipedia figure; grouping and rooms schematic)
      const rooms=[{x:104,y:LV.main+.3,z:9,cat:0},{x:104,y:LV.main+.3,z:-9,cat:1},{x:30,y:2.9,z:-8,cat:2},{x:44,y:2.9,z:-8,cat:3}];
      for(const R of rooms){blk(g,R.x-6,R.x+6,R.y-.3,R.y,R.z-5.5,R.z+5.5,m.hazeDark);
        for(let k=0;k<4;k++){const ax=R.x-4.5+k*3,az=R.z-2.2;cyl(g,1.25,R.y,R.y+2.6,m.steel,ax,az,24);cyl(g,1.35,R.y+2.6,R.y+2.8,m.dark,ax,az,24);
          const rot=new T.Group();rot.userData.keep=true;rot.position.set(ax,R.y+2.85,az);g.add(rot);blk(rot,-1.1,1.1,0,.12,-.18,.18,m.yellow);bake(rot,pickable,key('emals'));moving.rotors.push({mesh:rot,cat:R.cat});stats.alternators++;}
        for(let k=0;k<3;k++)blk(g,R.x-5+k*3.4,R.x-2.4+k*3.4,R.y,R.y+3,R.z+1.8,R.z+4.2,m.radar);
        const cp=catPoint(CATS[R.cat],8);tube(g,[[R.x,R.y+3,R.z+3],[R.x,LV.hangarTop-1,R.z+3],[cp[0],LV.hangarTop-1,cp[1]],[cp[0],LV.flight-2,cp[1]]],.25,m.copper,30);}
    }
  }
  // AAG: wires, sheaves, purchase cables, engines below deck
  {const g=sys('aag'),m=mats(key('aag'));moving.wires=[];moving.twisters=[];
    layout.wires.forEach((s,i)=>{const A=landPoint(s,LAND.half),B=landPoint(s,-LAND.half);
      for(const P of [A,B]){cyl(g,.55,LV.flight-.1,LV.flight+.08,m.steel,P[0],P[1],16);blk(g,P[0]-.15,P[0]+.15,LV.flight,LV.flight+.35,P[1]-.15,P[1]+.15,m.dark);}
      const a=rod(g,[0,0,0],[0,1,0],.09,m.black,6),b=rod(g,[0,0,0],[0,1,0],.09,m.black,6);for(const w of [a,b]){w.geometry.translate(0,0,0);w.userData.keep=true;w.userData.system=key('aag');pickable.push(w);}
      a.geometry=new T.CylinderGeometry(.09,.09,1,6);b.geometry=a.geometry;
      moving.wires.push({s,A:[A[0],LV.flight+.22,A[1]],B:[B[0],LV.flight+.22,B[1]],a,b});stats.wires++;
      if(ford){const ex=-127+i*7.5;
        for(const [P,zz] of [[A,4.5],[B,-4.5]])tube(g,[[P[0],LV.flight-.3,P[1]],[P[0],LV.hangarTop-1.5,P[1]],[ex,LV.hangarTop-1.5,zz],[ex,LV.main+3.4,zz*.9]],.12,m.black,24);
        blk(g,ex-2.6,ex+2.6,LV.main,LV.main+.5,-10,10,m.hazeDark);
        const drum=add(g,new T.CylinderGeometry(1.3,1.3,8,24),m.steel,[ex,LV.main+2.2,0]);drum.rotation.x=Math.PI/2;
        const tw=add(g,new T.CylinderGeometry(1.75,1.75,2.4,28),m.dark,[ex,LV.main+2.2,-6.6]);tw.rotation.x=Math.PI/2;
        const mo=add(g,new T.CylinderGeometry(1.35,1.35,2.6,24),m.copper,[ex,LV.main+2.2,6.6]);mo.rotation.x=Math.PI/2;
        for(const z of [-8,8])blk(g,ex-.6,ex+.6,LV.main+.5,LV.main+1.2,z-.6,z+.6,m.dark);
        const rot=new T.Group();rot.userData.keep=true;rot.position.set(ex,LV.main+2.2,-7.85);g.add(rot);blk(rot,-1.5,1.5,-.12,.12,-.08,.08,m.yellow);blk(rot,-.12,.12,-1.5,1.5,-.08,.08,m.yellow);bake(rot,pickable,key('aag'));moving.twisters.push(rot);
        const st=new T.Group();st.userData.keep=true;st.position.set(ex,LV.main+2.2,0);g.add(st);for(let k=0;k<6;k++){const b=blk(st,-1.32,1.32,-.08,.08,-3.8+k*1.4,-3.6+k*1.4,m.yellow);}bake(st,pickable,key('aag'));moving.twisters.push(st);
      }});
  }
  // propulsion
  if(ford){const g=sys('reactor'),m=mats(key('reactor'));moving.shafts=[];moving.props=[];moving.flow=[];
    for(const R of PLANT.reactors){const x=R.x;
      for(const [a,b] of [[[x-9,-10.8,-11],[x+9,-10.5,11]],[[x-9,3.2,-11],[x+9,3.5,11]],[[x-9,-10.8,-11],[x-8.7,3.5,11]],[[x+8.7,-10.8,-11],[x+9,3.5,11]],[[x-9,-10.8,-11],[x+9,3.5,-10.7]]])blk(g,a[0],b[0],a[1],b[1],a[2],b[2],m.hazeDark);
      add(g,new T.CapsuleGeometry(2.3,6,8,24),m.reactor,[x,-5.2,0]);cyl(g,2.6,-1.8,-1.2,m.steel,x,0,24);
      for(const z of [-6,6]){add(g,new T.CapsuleGeometry(1.6,7.5,8,20),m.steel,[x-2,-4.6,z]);tube(g,[[x,-5,Math.sign(z)*2],[x-1,-6,z*.6],[x-2,-6.4,z-Math.sign(z)*1.5]],.55,m.copper,16);}
      add(g,new T.CapsuleGeometry(.9,3.5,6,14),m.steel,[x+5,-4.5,-6]);
      for(const [dx,dz] of [[4,-3],[4,3],[-6,-3],[-6,3]])cyl(g,.7,-9.5,-7.5,m.dark,x+dx,dz,14);
      // main steam line to the machinery room
      const room=PLANT.rooms[PLANT.reactors.indexOf(R)],f=tube(g,[[x-2,.2,-6],[x-6,1.6,-6],[room.x1+2,1.6,-6],[room.x1-1,-3.5,-6]],.45,m.copper,40);f.userData.flow=true;
      const fl=tube(g,[[x-2,.25,-6.02],[x-6,1.65,-6.02],[room.x1+2,1.65,-6.02],[room.x1-1,-3.45,-6.02]],.5,new T.MeshBasicMaterial({color:0xffd9a0,transparent:true,opacity:0,clippingPlanes:[CLIP]}),40);fl.userData.keep=true;moving.flow.push(fl);
    }
    for(const room of PLANT.rooms){blk(g,room.x0,room.x1,-11,-10.7,-15,15,m.hazeDark);
      for(const z of room.shafts){const tb=add(g,new T.LatheGeometry([[0,0],[1.9,0],[2.2,3],[2.6,7],[2.6,9],[0,9]].map(([r,y])=>V2(r,y)),24),m.steel,[room.x1-1,PLANT.shaftY,z]);tb.rotation.z=Math.PI/2;
        blk(g,room.x0,room.x0+5,PLANT.shaftY-2.6,PLANT.shaftY+2.6,z-2.2,z+2.2,m.bronze);}
      for(const z of [-10,10]){const tg=add(g,new T.CylinderGeometry(1.3,1.3,7,20),m.radar,[(room.x0+room.x1)/2,-1.4,z]);tg.rotation.z=Math.PI/2;}
    }
    // shafts, struts, propellers, rudders
    PLANT.props.forEach((pr,i)=>{const room=PLANT.rooms.find(r=>r.shafts.includes(pr.z)),a=V(room.x0,PLANT.shaftY,pr.z),b=V(pr.x+1.5,PLANT.propY,pr.z),d=b.clone().sub(a);
      const sh=new T.Group();sh.userData.keep=true;sh.position.copy(a);sh.quaternion.setFromUnitVectors(V(1,0,0),d.clone().normalize());g.add(sh);
      const sm=add(sh,new T.CylinderGeometry(.45,.45,d.length(),12),m.steel);sm.rotation.z=-Math.PI/2;sm.position.x=d.length()/2;for(let k=0;k<12;k++)blk(sh,k*d.length()/12,k*d.length()/12+.6,.42,.5,-.1,.1,m.yellow);bake(sh,pickable,key('reactor'));moving.shafts.push(sh);
      const pg=new T.Group();pg.userData.keep=true;pg.position.set(pr.x,PLANT.propY,pr.z);g.add(pg);add(pg,new T.SphereGeometry(.85,16,10),m.bronze).scale.set(1.6,1,1);
      for(let k=0;k<5;k++){const s=new T.Shape();s.moveTo(0,.5);s.bezierCurveTo(1.6,.8,1.9,2.4,.5,PLANT.propR);s.bezierCurveTo(-.6,2.6,-.9,1,0,.5);const bg=new T.ExtrudeGeometry(s,{depth:.12,bevelEnabled:false});bg.rotateY(Math.PI/2);bg.rotateY(.45);const bl=add(pg,bg,m.bronze);bl.rotation.x=k/5*TAU;}
      bake(pg,pickable,key('reactor'));moving.props.push({g:pg,dir:i%2?1:-1});stats.props++;
      const sp=V(pr.x+8,PLANT.propY+.3,pr.z);rod(g,[sp.x,sp.y,sp.z],[sp.x+1,Math.max(keelY(sp.x),-12)+.5,pr.z*.7],.25,m.haze,8);});
    for(const z of PLANT.rudders){const y0=keelY(PLANT.rudderX);blk(g,PLANT.rudderX-2.6,PLANT.rudderX+2.6,-9.5,y0+.4,z-.3,z+.3,m.red);}
  }
  // self-defence
  {const g=sys('defense'),m=mats(key('defense'));
    for(const d of (ford?DEFENSE:DEFENSE.slice(0,5))){const s=Math.sign(d.z),z=deckEdge(d.x,s)+s*2.6,y=LV.flight-2.6;
      blk(g,d.x-3.2,d.x+3.2,y-.6,y,z-s*3.6,z+s*2.6,m.haze);rod(g,[d.x,y-.6,z],[d.x-s*0,LV.main+5,z-s*4],.3,m.hazeDark,6);
      if(d.kind==='essm'){cyl(g,.9,y,y+1,m.haze,d.x,z);const b=blk(g,-1.4,1.4,-.9,.9,-1.1,1.1,m.haze);b.position.set(d.x,y+2,z);b.rotation.z=.35;for(let k=0;k<4;k++)for(let j=0;j<2;j++){const c=blk(g,-.05,.05,-.3,.3,-.3,.3,m.dark);c.position.set(d.x+1.25,y+1.5+k*.36,z-.5+j*1);}}
      if(d.kind==='ram'){cyl(g,.7,y,y+.9,m.haze,d.x,z);const b=blk(g,-1,1,-.8,.8,-.8,.8,m.white);b.position.set(d.x,y+1.8,z);for(let k=0;k<21;k++){const c=add(g,new T.CylinderGeometry(.11,.11,.1,8),m.dark,[d.x+1.02,y+1.25+(k%5)*.26,z-.6+Math.floor(k/5)*.3]);c.rotation.z=Math.PI/2;}}
      if(d.kind==='ciws'){cyl(g,.95,y,y+.9,m.white,d.x,z);cyl(g,.75,y+.9,y+2.3,m.white,d.x,z);add(g,new T.SphereGeometry(.75,16,10),m.white,[d.x,y+2.3,z]);rod(g,[d.x+.4,y+1.4,z],[d.x+2.6,y+1.7,z],.13,m.dark);}}
  }
  // parked air wing on deck
  {const g=sys('airwing');const spots=[...DECK_PARKED];
    if(!ford)spots.splice(0,spots.length,...spots.filter(s=>!(s[0]>-80&&s[0]<0&&s[1]>0)));
    for(const [x,z,h,t] of spots){const a=makeAircraft(t,{folded:true,sys:key('airwing')});a.position.set(x,LV.flight,z);a.rotation.y=h;a.userData.keep=true;g.add(a);a.traverse(o=>{if(o.isMesh)pickable.push(o);});stats.aircraft++;stats.parts+=a.children.length;}
  }
  for(const [k,g] of Object.entries(systems))stats.parts+=bake(g,pickable,key(k));
  // the painted deck surface sits 2 cm above the slab: it receives shadows but casts none (avoids acne)
  systems.deck.traverse(o=>{if(o.isMesh&&o.material===mats(key('deck')).top)o.castShadow=false;});
  // anchors for labels and explode homes
  const anchors={};for(const [k,g] of Object.entries(systems)){const b=new T.Box3().setFromObject(g);anchors[k]=b.isEmpty()?V():b.getCenter(V());}
  if(ford){anchors.island.y=LV.flight+30;anchors.deck.set(110,LV.flight,-20);anchors.airwing.set(90,LV.flight+4,25);anchors.emals.set(...catPoint(CATS[0],50).slice(0,1),LV.flight,catPoint(CATS[0],50)[1]);anchors.emals.set(catPoint(CATS[0],50)[0],LV.flight-1,catPoint(CATS[0],50)[1]);
  anchors.aag.set(...[landPoint(67)[0],LV.flight,landPoint(67)[1]]);anchors.reactor.set(0,-6,0);anchors.hull.set(60,-4,20);if(anchors.hangar)anchors.hangar.set(-30,LV.main+4,0);anchors.elevators.set(15,LV.flight,30);anchors.defense.set(122,LV.flight,30);}
  stats.dbr=dbr.length*2;
  stats.tris=0;root.traverse(o=>{if(o.isMesh&&o.geometry.attributes.position)stats.tris+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);});

  function update(pose={}){
    const e=pose.explode||0;
    for(const [k,g] of Object.entries(systems)){const off=EXPLODE[k]||[0,0,0];g.position.set(off[0]*e,off[1]*e,off[2]*e);}
    for(const [k,pg] of Object.entries(moving.elevators)){const y=pose.elev?.[k]??LV.flight;pg.position.y=y;}
    if(moving.awe)moving.awe.forEach((c,i)=>c.position.y=pose.awe?.[i]??AWE.bottom);
    if(moving.aweUp)moving.aweUp.forEach((h,i)=>h.position.y=h.userData.base+(pose.aweUp?.[i]??0)*2.4);
    moving.shuttles.forEach((sh,i)=>{const s=pose.shuttles?.[i]??0,p=catPoint(CATS[i],s);sh.position.set(p[0],LV.flight,p[1]);const gl=moving.glow[i];if(gl){gl.visible=!!pose.glow?.[i];const q=catPoint(CATS[i],s+1);gl.position.set(q[0],LV.flight-1.25,q[1]);}});
    moving.jbd.forEach((l,i)=>l.rotation.z=Math.PI/2*(1-(pose.jbd?.[i]??0)*.72));
    // wires: straight unless a hook pulls one into a V
    for(const w of moving.wires){const h=pose.hook&&pose.hook.wire===w.s?pose.hook.at:null;const mid=h||[(w.A[0]+w.B[0])/2,w.A[1],(w.A[2]+w.B[2])/2];stretch(w.a,w.A,mid);stretch(w.b,mid,w.B);}
    if(moving.twisters)moving.twisters.forEach((r,i)=>{r.rotation.z=(pose.twist?.[i>>1]??0)*(i%2?.55:1);});
  }
  function spin(dt,{rpm=PUBLIC.rpmFull,shaftRpm=0,rotorRpm=null}={}){
    if(moving.rotors)for(const r of moving.rotors){const v=rotorRpm?rotorRpm[r.cat]:rpm;r.mesh.rotation.y+=v/60*TAU*dt*.02;}
    if(moving.props)for(const p of moving.props)p.g.rotation.x+=p.dir*shaftRpm/60*TAU*dt;
    if(moving.shafts)for(const s of moving.shafts)s.rotateX(shaftRpm/60*TAU*dt);
  }
  return {root,systems,pickable,stats,anchors,moving,update,spin,dbr,ford,layout};
}
