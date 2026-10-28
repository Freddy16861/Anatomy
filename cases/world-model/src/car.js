import * as T from 'three';
import {CAR,WHEELS,PODS,EXPLODE,SENSORS,EARS,SYSTEM_PODS,clamp} from './data.js';
// The Waymo Ojai built from code. Body = one loft of superellipse cross-sections along x (+x forward, +z right, y up),
// following the side profile measured on the Mission Street photo and the plan shape of the depot photos.
// Paint, black glass and the black front mask are vertex colours on the same loft, as on the real car where they are one surface.

const PAINT=new T.Color(0x9fbad8),BLACK=new T.Color(0x0d1014),MASK=new T.Color(0x11151a),GRILLE=new T.Color(0x07090b);
export const MAT={
  body:new T.MeshPhysicalMaterial({vertexColors:true,metalness:0,roughness:.48,clearcoat:.55,clearcoatRoughness:.25}),
  pod:new T.MeshPhysicalMaterial({color:0x111418,metalness:.3,roughness:.28,clearcoat:.7}),
  podPaint:new T.MeshPhysicalMaterial({color:0x9fbad8,metalness:0,roughness:.48,clearcoat:.55,clearcoatRoughness:.25}),
  lens:new T.MeshPhysicalMaterial({color:0x05070a,metalness:.6,roughness:.08,clearcoat:1}),
  lensRing:new T.MeshStandardMaterial({color:0x2a3138,metalness:.8,roughness:.3}),
  band:new T.MeshStandardMaterial({color:0x7fd3f0,emissive:0x3fb6e8,emissiveIntensity:.9,roughness:.3}),
  led:new T.MeshStandardMaterial({color:0xf2f6ff,emissive:0xdfe9ff,emissiveIntensity:1.4}),
  tyre:new T.MeshStandardMaterial({color:0x17191b,roughness:.85}),
  cover:new T.MeshStandardMaterial({color:0x1d2125,metalness:.3,roughness:.55}),
  coverDark:new T.MeshStandardMaterial({color:0x0e1013,roughness:.6}),
  plate:new T.MeshStandardMaterial({color:0x14171c,roughness:.5}),
  seam:new T.MeshStandardMaterial({color:0x5d6d7c,roughness:.6}),
  wiper:new T.MeshStandardMaterial({color:0x090a0c,roughness:.5}),
  mesh:new T.MeshStandardMaterial({color:0x2b3036,metalness:.4,roughness:.6}),
  glass:new T.MeshPhysicalMaterial({color:0x0b0e12,metalness:.1,roughness:.16,clearcoat:1,clearcoatRoughness:.1,polygonOffset:true,polygonOffsetFactor:-1}),
  mask:new T.MeshPhysicalMaterial({color:0x101317,metalness:.1,roughness:.2,clearcoat:.9,polygonOffset:true,polygonOffsetFactor:-1}),
  grille:new T.MeshStandardMaterial({color:0x07090b,roughness:.7,polygonOffset:true,polygonOffsetFactor:-1})
};
const ell=(t)=>Math.sqrt(Math.max(0,1-t*t));
// Side profile: roof line and floor line along x (metres).
export function yTop(x){
  if(x<-2.2)return 1.77+.12*ell((-2.2-x)/.14);
  if(x<=.86)return CAR.roof;
  if(x<=1.98){const u=(x-.86)/1.12;return CAR.roof-(CAR.roof-1.17)*(u*u*(1.6-.6*u));}// raked windshield, a gentle curve
  return .78+.39*ell((x-1.98)/.36);   // rounded nose
}
export function yBot(x){let y=.19;if(x>2.0)y=.19+.12*(1-ell((x-2.0)/.36));if(x<-2.0)y=.19+.14*(1-ell((-2.0-x)/.36));
  for(const w of WHEELS){const d=(x-w.x)/.47;if(Math.abs(d)<1)y=Math.max(y,.4+.42*ell(d));}return y;}
// Plan shape: half width along x with rounded nose and tail.
export function halfW(x){let w=CAR.W/2;if(x>1.96)w*=ell((x-1.96)/.38)**.55;if(x<-2.14)w*=ell((-2.14-x)/.22)**.5;return Math.max(.002,w);}
const N=6,sp=(v,e)=>Math.sign(v)*Math.abs(v)**e,BELT=CAR.belt;
const tumble=(y,yt)=>1-.075*Math.max(0,(y-BELT)/Math.max(.1,yt-BELT))**1.5;
// Surface z (right side, positive) at station x and height y.
export function surfZ(x,y){const yt=yTop(x),yb=yBot(x),yc=(yt+yb)/2,hy=(yt-yb)/2,v=clamp((y-yc)/hy,-1,1);return halfW(x)*Math.pow(1-Math.abs(v)**N,1/N)*tumble(y,yt);}
const colourAt=()=>PAINT;
// A point on the loft at station x and section angle θ (θ = 0 right side, π/2 top, π left side).
function P(x,th){const yt=yTop(x),yb=yBot(x),yc=(yt+yb)/2,hy=(yt-yb)/2,y=yc+hy*sp(Math.sin(th),2/N);return [x,y,halfW(x)*sp(Math.cos(th),2/N)*tumble(y,yt)];}
// Section angle on the right side where the surface reaches height y.
function thAt(x,y){const yt=yTop(x),yb=yBot(x),yc=(yt+yb)/2,hy=(yt-yb)/2;return Math.asin(clamp(sp(clamp((y-yc)/hy,-1,1),N/2),-1,1));}
// A panel lying 3 mm proud of the body over x ∈ [x0, x1] and θ ∈ th(x) → [a, b]; its edges follow the
// panel boundary exactly, so glass, mask and grille have crisp outlines instead of blurred vertex colours.
function panel(x0,x1,th,{nx=60,nt=40,off=.003}={}){
  const pos=[],idx=[],e=1e-3;
  for(let i=0;i<=nx;i++){const x=x0+(x1-x0)*i/nx,[a,b]=th(x);for(let j=0;j<=nt;j++){const t=a+(b-a)*j/nt,p=P(x,t),px=P(Math.min(x1+.01,x+e),t),pt=P(x,t+e);
    const u=[px[0]-p[0],px[1]-p[1],px[2]-p[2]],v=[pt[0]-p[0],pt[1]-p[1],pt[2]-p[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;
    pos.push(p[0]+n[0]/l*off,p[1]+n[1]/l*off,p[2]+n[2]/l*off);}}
  for(let i=0;i<nx;i++)for(let j=0;j<nt;j++){const a=i*(nt+1)+j,b=a+nt+1;idx.push(a,b,a+1,a+1,b,b+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
const both=(f)=>[x=>f(x),x=>{const [a,b]=f(x);return [Math.PI-b,Math.PI-a];}];
export function bodyPanels(){const out=[],X1=CAR.front+.02,X0=CAR.rear-.04;
  for(const th of both(x=>[thAt(x,BELT),thAt(x,yTop(x)-.075)]))out.push(['glass',panel(-1.98,.92,th)]);           // side glass band (no B-pillar)
  out.push(['glass',panel(.92,1.97,x=>[thAt(x,1.16),Math.PI-thAt(x,1.16)],{nt:80})]);                                 // windshield, wrapping into the A-pillars
  for(const th of both(x=>[thAt(x,.83),thAt(x,1.16)]))out.push(['mask',panel(1.66,1.97,th,{nx:20,nt:20})]);          // mask beside the windshield foot
  out.push(['mask',panel(1.97,X1,x=>[thAt(x,.83),Math.PI-thAt(x,.83)],{nx:30,nt:80})]);                              // front mask and hood
  for(const th of both(x=>[thAt(x,1.14),thAt(x,yTop(x)-.06)]))out.push(['glass',panel(X0,-2.14,th,{nx:24,nt:24})]);  // rear window
  for(const th of both(x=>[thAt(x,.3),thAt(x,.52)]))out.push(['grille',panel(2.12,X1,th,{nx:20,nt:12})]);            // lower grille
  return out;}
function bodyGeometry(nx=170,nt=110){
  const pos=[],col=[],idx=[],x0=CAR.rear-.04,x1=CAR.front+.02;
  for(let i=0;i<=nx;i++){const u=i/nx,x=x0+(x1-x0)*(.5-.5*Math.cos(Math.PI*u)),yt=yTop(x),yb=yBot(x),yc=(yt+yb)/2,hy=(yt-yb)/2,hw=halfW(x);
    for(let j=0;j<=nt;j++){const th=j/nt*Math.PI*2,y=yc+hy*sp(Math.sin(th),2/N),z=hw*sp(Math.cos(th),2/N)*tumble(y,yt);
      pos.push(x,y,z);const c=colourAt(x,y,z,yt);col.push(c.r,c.g,c.b);}}
  for(let i=0;i<nx;i++)for(let j=0;j<nt;j++){const a=i*(nt+1)+j,b=a+nt+1;idx.push(a,b,a+1,a+1,b,b+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
const box=(w,h,d,m,x=0,y=0,z=0,r=0)=>{const g=r?roundBox(w,h,d,r):new T.BoxGeometry(w,h,d),o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;return o;};
export function roundBox(w,h,d,r,seg=3){const s=new T.Shape(),x=-w/2,y=-h/2;r=Math.min(r,w/2-.001,h/2-.001);
  s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
  const bv=Math.min(r*.5,d*.3),g=new T.ExtrudeGeometry(s,{depth:d-2*bv,bevelEnabled:true,bevelSize:bv,bevelThickness:bv,bevelSegments:seg,curveSegments:6});g.translate(0,0,-(d-2*bv)/2);g.computeVertexNormals();return g;}
const cyl=(r,h,m,seg=32)=>{const o=new T.Mesh(new T.CylinderGeometry(r,r,h,seg),m);o.castShadow=true;return o;};
// A camera lens: dark glass disc in a metal ring, facing local +z.
function lens(r){const g=new T.Group(),ring=cyl(r*1.25,.02,MAT.lensRing,24),gl=cyl(r,.024,MAT.lens,24);ring.rotation.x=gl.rotation.x=Math.PI/2;g.add(ring,gl);return g;}
function canvasTex(w,h,draw){if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;}
const wordTex=(text,color,size=120,w=1024,h=192,weight=500,track=28)=>canvasTex(w,h,(x,W,H)=>{x.clearRect(0,0,W,H);x.fillStyle=color;x.font=`${weight} ${size}px "Segoe UI",Arial,sans-serif`;x.textAlign='center';x.textBaseline='middle';if('letterSpacing' in x)x.letterSpacing=`${track}px`;x.fillText(text,W/2,H/2+4);});
function decal(tex,w,h){const m=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});return new T.Mesh(new T.PlaneGeometry(w,h),m);}

// ---- sensor pods ----
function roofPod(){const g=new T.Group(),R=CAR.roofMod,P=CAR.puck,len=R.x1-R.x0,h=R.y1-R.y0;
  const hat=box(len,h,R.w,MAT.pod,(R.x0+R.x1)/2,R.y0+h/2,0,.12);g.add(hat);
  // lower skirt (slightly smaller) blending into the roof
  g.add(box(len-.18,.04,R.w-.2,MAT.pod,(R.x0+R.x1)/2,R.y0-.005,0,.02));
  // front face: two big corner windows, two stereo pairs, and the WAYMO word in the middle
  for(const s of [-1,1]){const w=box(.012,.075,.15,MAT.lens,R.x1+.004,R.y0+h/2,s*.62,.02);g.add(w);
    const pair=new T.Group();for(const dz of [-.035,.035]){const l=lens(.019);l.position.set(0,0,dz);l.rotation.y=Math.PI/2;pair.add(l);}pair.position.set(R.x1+.008,R.y0+h/2,s*.24);g.add(pair);}
  const word=decal(wordTex('WAYMO','#e9eef3',110),.36,.07);word.position.set(R.x1+.012,R.y0+h/2,0);word.rotation.y=Math.PI/2;g.add(word);
  // side and rear windows
  for(const s of [-1,1]){const w=box(.16,.07,.012,MAT.lens,.3,R.y0+h/2,s*(R.w/2+.004),.02);g.add(w);const rw=box(.012,.065,.12,MAT.lens,R.x0-.004,R.y0+h/2,s*.55,.02);g.add(rw);}
  // EARs: small grilles around the module
  for(const [x,y,z] of EARS){const e=box(.07,.012,.07,MAT.mesh,x,y+.008,z,.01);g.add(e);}
  // main lidar: black drum, light-blue band at the top, darker window
  const drum=cyl(P.r,P.y1-P.y0-P.band,MAT.pod,48);drum.position.set(P.x,P.y0+(P.y1-P.y0-P.band)/2,0);g.add(drum);
  const win=cyl(P.r+.003,.11,MAT.lens,48);win.position.set(P.x,P.y0+.15,0);g.add(win);
  const band=cyl(P.r-.004,P.band,MAT.band,48);band.position.set(P.x,P.y1-P.band/2,0);g.add(band);
  const cap=cyl(P.r-.03,.012,MAT.pod,48);cap.position.set(P.x,P.y1+.004,0);g.add(cap);
  const base=cyl(P.r+.04,.03,MAT.pod,48);base.position.set(P.x,P.y0+.015,0);g.add(base);
  return g;}
function fenderPod(s){const g=new T.Group(),[x,y,z]=PODS[s<0?'fender-l':'fender-r'].pos,zz=surfZ(x,y)*s;
  const shell=box(.34,.22,.1,MAT.pod,0,0,0,.07);g.add(shell);
  [[-.09,0,.034],[.03,.02,.026],[.11,-.03,.018]].forEach(([dx,dy,r])=>{const l=lens(r);l.position.set(dx,dy,.052);g.add(l);});
  g.position.set(x,y,zz+s*.035);g.rotation.y=s<0?Math.PI:0;g.rotation.y+=s*-.18;return g;}
function mirrorPod(s){const g=new T.Group(),[x,y,z]=PODS[s<0?'mirror-l':'mirror-r'].pos;
  const housing=box(.13,.15,.24,MAT.podPaint,0,0,0,.05);g.add(housing);
  const face=box(.03,.12,.2,MAT.pod,-.06,0,0,.02);g.add(face);
  const arm=box(.24,.035,.035,MAT.pod,.06,-.13,-s*.1);arm.rotation.z=-.5;arm.rotation.y=s*.4;g.add(arm);
  const l=lens(.02);l.position.set(-.08,.02,s*.05);l.rotation.y=-Math.PI/2;g.add(l);
  g.position.set(x,y,z);return g;}
function bumperPod(){const g=new T.Group(),[x,y,z]=PODS.bumper.pos;
  const fair=box(.1,.42,.2,MAT.podPaint,-.04,.02,0,.08);g.add(fair);
  const cap=new T.Mesh(new T.CapsuleGeometry(.055,.2,8,24),MAT.pod);cap.position.set(.02,0,0);cap.castShadow=true;g.add(cap);
  const band=new T.Mesh(new T.CylinderGeometry(.057,.057,.03,24),MAT.band);band.position.set(.02,-.06,0);g.add(band);
  const l=lens(.017);l.position.set(.075,.07,0);l.rotation.y=Math.PI/2;g.add(l);
  g.position.set(x,y,z);return g;}
function rearPod(s){const g=new T.Group(),[x,y,z]=PODS[s<0?'rear-l':'rear-r'].pos;
  const shell=box(.26,.36,.16,MAT.pod,0,0,0,.07);g.add(shell);
  const win=new T.Mesh(new T.CylinderGeometry(.06,.06,.12,24),MAT.lens);win.position.set(-.06,.08,s*.04);g.add(win);
  const band=new T.Mesh(new T.CylinderGeometry(.062,.062,.02,24),MAT.band);band.position.set(-.06,.15,s*.04);g.add(band);
  const l=lens(.02);l.position.set(-.13,-.06,s*.02);l.rotation.y=-Math.PI/2;g.add(l);
  g.position.set(x,y,z);g.rotation.y=s*.25;return g;}

function wheel(){const g=new T.Group(),R=CAR.tyreD/2,W=CAR.tyreW;
  const tyre=new T.Mesh(new T.TorusGeometry(R-.085,.088,16,48),MAT.tyre);tyre.scale.set(1,1,W/.176);tyre.castShadow=true;g.add(tyre);
  const fill=cyl(R-.09,W*.92,MAT.tyre,40);fill.rotation.x=Math.PI/2;g.add(fill);
  // flat aero cover with a four-spoke cross, as on the Ojai
  const disc=cyl(R-.105,.02,MAT.cover,40);disc.rotation.x=Math.PI/2;disc.position.z=W/2-.005;g.add(disc);
  for(let k=0;k<4;k++){const sp=box(.07,R*1.1,.012,MAT.coverDark,0,0,W/2+.008);sp.rotation.z=k*Math.PI/2+Math.PI/4;sp.position.x=Math.cos(k*Math.PI/2+Math.PI/4)*.001;g.add(sp);}
  const hub=box(.1,.1,.018,MAT.coverDark,0,0,W/2+.012,.02);g.add(hub);
  return g;}

export function createCar(){
  const root=new T.Group(),body=new T.Group(),pods={},pickable=[],stats={parts:0,lenses:0};root.add(body);
  const shell=new T.Mesh(bodyGeometry(),MAT.body);shell.castShadow=shell.receiveShadow=true;shell.userData.system='body';body.add(shell);pickable.push(shell);
  for(const [k,g] of bodyPanels()){const m=new T.Mesh(g,MAT[k]);m.receiveShadow=true;m.userData.system='body';body.add(m);pickable.push(m);}
  // wheels
  for(const w of WHEELS){const m=wheel();m.position.set(w.x,w.y,w.z);if(w.z<0)m.rotation.y=Math.PI;body.add(m);}
  // headlight C strips on the black mask, lower grille slats, plate, wipers
  // C-shaped LED strip around each lamp cluster (photos: a bracket open towards the centre), seated on the nose surface
  for(const s of [-1,1]){const yz=[[1.05,.42],[1.06,.7],[1.0,.8],[.9,.8],[.86,.66]],fix=yz.map(([y,z])=>new T.Vector3(frontX(y,z)+.008,y,s*z));
    body.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(fix),32,.011,8,false),MAT.led));
    for(const z of [.52,.64]){const l=lens(.03);l.position.set(frontX(.96,z)+.006,.96,s*z);l.rotation.y=Math.PI/2;body.add(l);}}
  for(let k=0;k<6;k++){const y=.33+k*.03;body.add(box(.02,.008,1.1,MAT.mesh,frontX(y,.2)+.006,y,0));}
  const plate=box(.012,.17,.32,MAT.plate,frontX(.62,.1)+.01,.62,.12,.02);body.add(plate);
  const plateWord=decal(wordTex('WAYMO','#dfe6ee',120,512,128),.22,.05);plateWord.position.set(frontX(.62,.1)+.018,.62,.12);plateWord.rotation.y=Math.PI/2;body.add(plateWord);
  for(const z of [-.32,.3]){const wp=box(.03,.014,.56,MAT.wiper,frontX(1.19,Math.abs(z))-.06,1.2,z);wp.rotation.y=-.18;body.add(wp);}   // two wipers resting at the windshield foot
  // door seams (sliding doors meet without a B-pillar), handles, the WAYMO word on both sides
  for(const s of [-1,1]){for(const x of [-.86,.12,.9]){const pts=[];for(let i=0;i<=12;i++){const y=.3+i*(BELT-.32)/12;pts.push(new T.Vector3(x,y,s*(surfZ(x,y)+.002)));}body.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),12,.004,4,false),MAT.seam));}
    for(const x of [-.05,.24]){const hd=box(.14,.03,.012,MAT.pod,x,.96,s*(surfZ(x,.96)+.004),.008);body.add(hd);}
    const w=decal(wordTex('WAYMO','#f2f6fa',130),.82,.15);w.position.set(.42,.71,s*(surfZ(.42,.71)+.006));w.rotation.y=s>0?0:Math.PI;body.add(w);
    const rl=box(.06,.03,.02,new T.MeshStandardMaterial({color:0x8a1d1d,emissive:0x3a0505}),-2.22,.52,s*(surfZ(-2.22,.52)),.01);body.add(rl);}
  // the sensor pods, each in its own group so it can be lifted off the body
  const make={roof:roofPod,'fender-l':()=>fenderPod(-1),'fender-r':()=>fenderPod(1),'mirror-l':()=>mirrorPod(-1),'mirror-r':()=>mirrorPod(1),bumper:bumperPod,'rear-l':()=>rearPod(-1),'rear-r':()=>rearPod(1)};
  const sysOf=k=>k==='roof'?'roof':k.startsWith('fender')?'fender':k.startsWith('mirror')?'mirror':k==='bumper'?'bumper':'rear';
  for(const [k,f] of Object.entries(make)){const g=new T.Group(),inner=f();g.add(inner);root.add(g);pods[k]=g;
    inner.traverse(o=>{if(o.isMesh){o.userData.system=sysOf(k);pickable.push(o);}});}
  // sensor glow markers (shown in "sensors" mode): one small sphere per sensor at its published-count location
  const markers=new T.Group();const mk={camera:0xffb347,lidar:0x5fe0ff,radar:0xc38bff};
  for(const s of SENSORS){const m=new T.Mesh(new T.SphereGeometry(.035,12,8),new T.MeshBasicMaterial({color:mk[s.type],transparent:true,opacity:0,depthTest:false}));m.position.set(...s.pos);m.userData.pod=s.pod;m.userData.type=s.type;m.renderOrder=5;markers.add(m);}
  root.add(markers);
  root.traverse(o=>{if(o.isMesh){stats.parts++;if(o.material===MAT.lens)stats.lenses++;}});
  // selection: the chosen pods glow faintly (a tinted copy of each material, made on first use)
  let selected=null;
  const tint=m=>{const c=m.clone();if(c.emissive){c.emissive=new T.Color(0x2f8f8f);c.emissiveIntensity=.55;}return c;};
  function select(sys){selected=sys;const keys=sys==='ears'||sys==='wipers'?[]:SYSTEM_PODS[sys]||[];
    for(const [k,g] of Object.entries(pods))g.traverse(o=>{if(!o.isMesh)return;o.userData.base??=o.material;if(keys.includes(k)){o.userData.hi??=tint(o.userData.base);o.material=o.userData.hi;}else o.material=o.userData.base;});}
  // explode: each pod moves along its own outward direction; markers follow their pods
  function update(pose){const e=pose.explode||0;root.userData.explode=e;for(const [k,g] of Object.entries(pods)){const v=EXPLODE[k];g.position.set(v[0]*e,v[1]*e,v[2]*e);}
    markers.children.forEach((m,i)=>{const s=SENSORS[i],v=EXPLODE[s.pod];m.position.set(s.pos[0]+v[0]*e,s.pos[1]+v[1]*e,s.pos[2]+v[2]*e);m.material.opacity=pose.markers??0;m.visible=m.material.opacity>.01;});}
  const anchor=k=>{const p=PODS[k]?.pos||[0,1,0],v=EXPLODE[k]||[0,0,0],e=root.userData.explode||0;return new T.Vector3(p[0]+v[0]*e,p[1]+v[1]*e,p[2]+v[2]*e);};
  return {root,pods,pickable,stats,update,select,anchor,markers,selected:()=>selected};
}
// x of the front surface at height y and lateral offset z (searches the loft profile; used to seat parts on the nose)
export function frontX(y,z){let lo=1.6,hi=CAR.front+.05;for(let i=0;i<30;i++){const m=(lo+hi)/2;if(y<=yTop(m)&&y>=yBot(m)&&surfZ(m,y)>=z)lo=m;else hi=m;}return lo;}
