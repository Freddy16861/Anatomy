import { tr } from './i18n.js';
import * as T from 'three';
import {PUBLIC,SITE,COMPARE,LAYOUT,clamp,smooth,lerp} from './data.js';
import {canvasTex,box,cyl,bake,rng} from './model.js';
const V=(...p)=>new T.Vector3(...p);

// Front-face texture for a simplified cabinet: door seams, handles, roof grille band and logo.
function faceTex({doors,roofShare,logo=true,plain=false}){
  return canvasTex(1024,320,(x,w,h)=>{
    x.fillStyle='#ecebe6';x.fillRect(0,0,w,h);const rh=h*roofShare;
    if(!plain){x.fillStyle='#1d2123';x.fillRect(w*.03,rh*.18,w*(logo?.83:.94),rh*.64);x.fillStyle='#3a4044';for(let y=rh*.2;y<rh*.8;y+=5)x.fillRect(w*.03,y,w*(logo?.83:.94),2);}
    if(logo){x.fillStyle='#d8262d';x.font=`600 ${rh*.36}px Arial`;x.textBaseline='middle';x.fillText('T E S L A',w*.875,rh*.52);}
    x.strokeStyle='#b9bab5';x.lineWidth=3;x.beginPath();x.moveTo(0,rh);x.lineTo(w,rh);x.stroke();
    for(let i=1;i<doors;i++){const px=i*w/doors;x.beginPath();x.moveTo(px,rh+4);x.lineTo(px,h-14);x.stroke();}
    x.fillStyle='#2a2d2f';for(let i=0;i<doors;i++){const px=(i+1)*w/doors-12;x.fillRect(px,rh+(h-rh)*.45,4,24);}
    x.fillStyle='#d4d3cd';x.fillRect(0,h-12,w,12);
  },false);
}
// A cabinet as a few boxes; the front carries the texture.
export function cabinet(M,{w,d,h,doors=10,roofShare=.15,logo=true,plain=false}){
  const g=new T.Group(),tex=faceTex({doors,roofShare,logo,plain}),front=new T.MeshStandardMaterial({map:tex,metalness:.1,roughness:.45});
  const body=new T.Mesh(new T.BoxGeometry(w,h,d),[M.shell,M.shell,M.mesh,M.shell,front,M.shell]);body.position.y=h/2;body.castShadow=body.receiveShadow=true;g.add(body);
  return g;
}
const person=(M,h=1.75)=>{const g=new T.Group(),m=new T.MeshStandardMaterial({color:0x3d4a52,roughness:.7});
  cyl(g,.16,h*.5,m,0,h*.52,0);const head=new T.Mesh(new T.SphereGeometry(.11,16,12),m);head.position.y=h*.9;g.add(head);
  cyl(g,.07,h*.48,m,-.08,h*.24,0);cyl(g,.07,h*.48,m,.08,h*.24,0);g.traverse(o=>{if(o.isMesh)o.castShadow=true;});return g;};

// ---------- 100 MW / 400 MWh site for the grid-day mode ----------
export function createSite(M){
  const root=new T.Group(),L=LAYOUT,W=L.W,D=L.D,stats={units:0,transformers:0};
  const ground=new T.Mesh(new T.PlaneGeometry(1400,1400),new T.MeshStandardMaterial({color:0x56633f,roughness:.95}));ground.rotation.x=-Math.PI/2;ground.position.y=-.02;ground.receiveShadow=true;root.add(ground);
  const gravel=canvasTex(256,256,(x,w,h)=>{const r=rng(3);x.fillStyle='#8c897f';x.fillRect(0,0,w,h);for(let i=0;i<5000;i++){const v=110+r()*80;x.fillStyle=`rgb(${v},${v-3},${v-10})`;x.fillRect(r()*w,r()*h,2,2);}});gravel.repeat.set(30,8);
  const pad=new T.Mesh(new T.PlaneGeometry(190,60),new T.MeshStandardMaterial({map:gravel,roughness:.95}));pad.rotation.x=-Math.PI/2;pad.receiveShadow=true;root.add(pad);
  // instanced Megapacks
  const unit=cabinet(M,{w:W,d:D,h:L.H}),geo=unit.children[0].geometry,mats=unit.children[0].material;
  const packs=new T.InstancedMesh(geo,mats,SITE.units);packs.castShadow=packs.receiveShadow=true;root.add(packs);
  const slab=new T.InstancedMesh(new T.BoxGeometry(W+.3,.2,D+.3),M.concrete,SITE.units);slab.receiveShadow=true;root.add(slab);
  const xfMat=new T.MeshStandardMaterial({color:0x4f7a58,metalness:.3,roughness:.5});
  const xfs=new T.InstancedMesh(new T.BoxGeometry(2.2,2,1.8),xfMat,SITE.groups);xfs.castShadow=true;root.add(xfs);
  const m4=new T.Matrix4(),q=new T.Quaternion(),flip=new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI),one=V(1,1,1);
  const perRow=[7,7,6,6],pairDepth=2*D+PUBLIC.backToBackM,aisle=6.5,groupLen=2*W+.15+.8+2.2+.8,rowsZ=[];
  let u=0,gi=0;const z0=-((4*pairDepth+3*aisle)/2)+pairDepth/2;
  const flows=new T.Group();root.add(flows);const flowMat=M.powerFlow.clone();flowMat.map=M.powerFlow.map.clone();flowMat.map.repeat.set(30,1);flowMat.map.wrapS=T.RepeatWrapping;flowMat.map.needsUpdate=true;
  for(let r=0;r<4;r++){const zc=z0+r*(pairDepth+aisle),len=perRow[r]*groupLen,x0=-len/2;rowsZ.push(zc);
    for(let k=0;k<perRow[r];k++){const gx=x0+k*groupLen;
      for(const [side,quat] of [[1,q],[-1,flip]])for(let j=0;j<2;j++){const x=gx+W/2+j*(W+.15),z=zc+side*(PUBLIC.backToBackM/2+D/2);
        m4.compose(V(x,.2,z),quat,one);packs.setMatrixAt(u,m4);m4.compose(V(x,.1,z),q,one);slab.setMatrixAt(u,m4);u++;}
      m4.compose(V(gx+2*W+.15+.8+1.1,1,zc),q,one);xfs.setMatrixAt(gi++,m4);}
    const strip=new T.Mesh(new T.BoxGeometry(len+40,.05,.25),flowMat);strip.position.set(-20,.3,zc);strip.renderOrder=4;flows.add(strip);}
  stats.units=u;stats.transformers=gi;
  // collector to the substation
  const sub=new T.Group();sub.position.set(-100,0,0);root.add(sub);
  box(sub,26,.25,22,M.concrete,0,.12,0);box(sub,7,4.5,5,xfMat,0,2.4,-3);box(sub,7,4.5,5,xfMat,0,2.4,4);
  for(const z of [-9,9])for(const x of [-10,10]){cyl(sub,.18,12,M.steel,x,6,z);}box(sub,.3,.3,18,M.steel,-10,11.8,0);box(sub,.3,.3,18,M.steel,10,11.8,0);
  box(sub,3,2.6,6,M.shell,9,1.4,0);bake(sub);
  const trunk=new T.Mesh(new T.BoxGeometry(.3,.05,rowsZ[3]-rowsZ[0]+.3),flowMat);trunk.position.set(-88,.3,(rowsZ[0]+rowsZ[3])/2);flows.add(trunk);
  // transmission line leaving the substation
  const line=new T.Group();root.add(line);const pts=[];
  for(let i=0;i<7;i++){const x=-118-i*60,tw=new T.Group();tw.position.set(x,0,0);line.add(tw);for(const s of [-1,1]){const leg=cyl(tw,.25,22,M.steel,s*2.5,11,0,'y',6,.45);leg.rotation.z=s*.1;}box(tw,9,.4,.4,M.steel,0,21,0);box(tw,6,.3,.3,M.steel,0,17,0);pts.push(x);}
  for(const z of [-4,0,4]){const curve=new T.CatmullRomCurve3(pts.flatMap((x,i)=>i?[V(x+30,19.5,z*.8),V(x,21,z*.8)]:[V(-105,9,z*.5),V(x,21,z*.8)]));const w=new T.Mesh(new T.TubeGeometry(curve,120,.05,4),M.black);line.add(w);}
  // solar field across the road
  const panel=new T.InstancedMesh(new T.BoxGeometry(4.2,.06,2.1),new T.MeshStandardMaterial({color:0x1b2a44,metalness:.6,roughness:.25}),36*14);panel.castShadow=true;root.add(panel);
  const tilt=new T.Quaternion().setFromAxisAngle(V(1,0,0),-.35);let pi=0;
  for(let i=0;i<36;i++)for(let j=0;j<14;j++){m4.compose(V(-150+i*5,1.3,-95-j*6),tilt,one);panel.setMatrixAt(pi++,m4);}
  // fence
  const posts=new T.InstancedMesh(new T.CylinderGeometry(.04,.04,2.2,6),M.steel,160);root.add(posts);let fi=0;
  for(let i=0;i<40;i++){for(const [x,z] of [[-90+i*4.6,-30],[-90+i*4.6,30]]){m4.compose(V(x,1.1,z),q,one);posts.setMatrixAt(fi++,m4);}}
  for(let i=0;i<13;i++)for(const x of [-90,94]){m4.compose(V(x,1.1,-30+i*5),q,one);posts.setMatrixAt(fi++,m4);}
  posts.count=fi;
  const people=person(M);people.position.set(-60,0,rowsZ[0]+pairDepth/2+2.5);root.add(people);
  function update(g,time){flows.visible=g.mw!==0;flowMat.map.offset.x=(g.mw>0?1:-1)*time*.8;flowMat.color.set(g.mw<0?0x7dff9a:0xffc14a);}
  function anchors(g){const out=[{pos:V(-100,13,0),text:tr('变电站 → 电网'),kind:''},{pos:V(rowsZ.length?0:0,4.5,rowsZ[0]),text:tr(`{0} 台 Megapack 2 XL`, SITE.units),kind:'sel'},{pos:V(-60,2.2,rowsZ[0]+pairDepth/2+2.5),text:tr('人 1.75 m'),kind:''},{pos:V(-60,3,-110),text:tr('光伏电站'),kind:''}];
    out.push({pos:V(-69.5+groupLen*0+2*W+1.6,3.2,rowsZ[1]),text:tr('每 4 台配 1 台变压器'),kind:''});return out;}
  return {root,update,anchors,stats,rowsZ,center:V(0,0,0)};
}

// ---------- neighbours for the safety mode (fire-test spacing: 6 in to the side and behind) ----------
export function createNeighbours(M){
  const root=new T.Group(),L=LAYOUT;
  for(const x of [-1,1]){const c=cabinet(M,{w:L.W,d:L.D,h:L.H});c.position.set(x*(L.W+PUBLIC.sideGapM),0,0);root.add(c);}
  const back=cabinet(M,{w:L.W,d:L.D,h:L.H});back.rotation.y=Math.PI;back.position.set(0,0,-(L.D+PUBLIC.backGapM));root.add(back);
  const gnd=new T.Mesh(new T.PlaneGeometry(60,40),new T.MeshStandardMaterial({color:0x8d8a80,roughness:.95}));gnd.rotation.x=-Math.PI/2;gnd.position.y=-.2;gnd.receiveShadow=true;root.add(gnd);
  return {root};
}

// ---------- size comparison ----------
export function createCompare(M){
  const root=new T.Group(),items={},gap=2.2;
  const ground=new T.Mesh(new T.PlaneGeometry(200,80),new T.MeshStandardMaterial({color:0x2a3134,roughness:.95}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;root.add(ground);
  const grid=new T.GridHelper(200,200,0x3d474a,0x323a3d);grid.position.y=.005;root.add(grid);
  const spec=Object.fromEntries(COMPARE.map(c=>[c.key,c]));
  const build={
    powerwall:c=>{const g=new T.Group();box(g,c.w,c.h,c.d,M.shell,0,c.h/2+.2,0);box(g,c.w*.9,.02,.01,M.frame,0,c.h*.75+.2,c.d/2);bake(g);return g;},
    mp1:c=>cabinet(M,{w:c.w,d:c.d,h:c.h,doors:6,roofShare:.13}),
    mp2:c=>cabinet(M,{w:c.w,d:c.d,h:c.h,doors:8,roofShare:.13}),
    mp2xl:c=>cabinet(M,{w:c.w,d:c.d,h:c.h,doors:10,roofShare:.15}),
    mp3:c=>cabinet(M,{w:c.w,d:c.d,h:c.h,doors:6,roofShare:.06,plain:true}),
    container:c=>{const g=new T.Group(),tex=canvasTex(512,128,(x,w,h)=>{x.fillStyle='#9b3b2c';x.fillRect(0,0,w,h);for(let i=0;i<w;i+=10){x.fillStyle='#7e2f23';x.fillRect(i,0,4,h);}x.fillStyle='#ddd';x.font='bold 18px monospace';x.fillText('40\' HC',20,30);},false);
      const m=new T.MeshStandardMaterial({map:tex,roughness:.6,metalness:.3}),b=new T.Mesh(new T.BoxGeometry(c.w,c.h,c.d),m);b.position.y=c.h/2;b.castShadow=true;g.add(b);return g;}
  };
  const order=['powerwall','mp1','mp2','mp2xl','mp3','container'];let x=0;
  for(const k of order){const c=spec[k],g=build[k](c);g.position.set(x+c.w/2,0,0);x+=c.w+gap;root.add(g);items[k]={g,c,x:g.position.x};}
  // Megablock: four Megapack 3 back-to-back with transformer and switchgear (arrangement schematic)
  const mb=new T.Group(),c3=spec.mp3;
  for(const [sx,sz,rot] of [[0,1,0],[1,1,0],[0,-1,Math.PI],[1,-1,Math.PI]]){const u=cabinet(M,{w:c3.w,d:c3.d,h:c3.h,doors:6,roofShare:.06,plain:true});u.position.set(sx*(c3.w+.15),0,sz*(c3.d/2+.25));u.rotation.y=rot;mb.add(u);}
  const xfm=new T.MeshStandardMaterial({color:0x4f7a58,metalness:.3,roughness:.5});box(mb,2.4,2.3,3.2,xfm,1.5*c3.w+.15+1.6,1.15,0);box(mb,1.2,2.3,3.2,M.shell,1.5*c3.w+.15+3.5,1.15,0);
  mb.position.set(items.mp3.x-c3.w/2,0,-7.5);mb.traverse(o=>{if(o.isMesh)o.castShadow=true;});root.add(mb);items.megablock={g:mb,x:items.mp3.x+c3.w/2};
  const man=person(M);man.position.set(-1.2,0,.6);root.add(man);
  // footprint tiles: 1 m² squares under each Megapack generation
  function update(pose){
    const s=pose.show;const vis=(g,v)=>{g.visible=v>.001;g.scale.set(1,Math.max(.001,v),1);};
    vis(items.powerwall.g,1);vis(man,1);
    for(const k of ['mp1','mp2','mp2xl','mp3'])vis(items[k].g,s[1]);
    vis(items.megablock.g,s[2]);vis(items.container.g,s[3]);
  }
  function anchors(pose){const s=pose.show,out=[{pos:V(items.powerwall.x,1.6,0),text:'Powerwall 3 · 13.5 kWh',kind:''}];
    if(s[1]>.5)for(const k of ['mp1','mp2','mp2xl','mp3']){const c=spec[k];out.push({pos:V(items[k].x,c.h+.5,0),text:`${c.title} · ${(c.kwh/1000).toFixed(c.kwh%1000?2:1)} MWh`,kind:k==='mp2xl'?'sel':''});}
    if(s[2]>.5)out.push({pos:V(items.megablock.x,3.4,-7.5),text:'Megablock · 4 × Megapack 3 ≈ 20 MWh',kind:''});
    if(s[3]>.5)out.push({pos:V(items.container.x,3.4,0),text:tr('40 英尺集装箱'),kind:''});
    return out;}
  const width=x-gap;
  return {root,update,anchors,items,width};
}
