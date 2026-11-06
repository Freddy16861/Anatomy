import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {sample,lerp,smooth,clamp,flexState,STACK,PUBLIC,BODY,LH,ENGINES,HALF,PHONE_KEYS,HINGE_KEYS} from './data.js';
import {createPhone,SC,SPINE_BOTTOM} from './phone.js';
import {createRig} from './rig.js';
import {createLineup} from './lineup.js';
const V=(...p)=>new T.Vector3(...p),W=a=>V(...a);
const BOT=-(PUBLIC.Topen-STACK.tD/2);

// Camera keys [p, target, direction, height] for the guided modes (world units: 1 = 100 mm).
const KEYS={
  fold:[[0,[0,.03,0],[-.55,.95,.7],1.15],[.1,[0,.03,0],[-.55,.95,.7],1.15],[.3,[-.1,.25,0],[-.15,.55,1],1.55],[.46,[-.1,.25,0],[-.15,.55,1],1.55],[.62,[-.35,.1,0],[-.2,.95,.55],1.9],[.8,[-.35,.05,0],[-.2,.95,.55],1.9],[1,[-.15,.05,0],[-.35,.9,.65],1.4]],
  mechanism:[[0,[0,.2,.62],[.6,.45,1],.2],[.14,[0,.205,.62],[.3,.2,1],.15],[.34,[0,.215,.62],[.3,.2,1],.16],[.56,[0,.21,.62],[.1,.06,1],.1],[.78,[0,.235,.62],[.35,.2,1],.17],[1,[0,.245,.62],[.5,.35,1],.2]],
  drop:[[0,[0,.3,0],[.6,.4,1],.5],[.12,[0,.29,0],[.02,.05,1],.26],[.4,[0,.29,0],[0,.02,1],.21],[.62,[0,.3,0],[0,.02,1],.24],[1,[0,.3,0],[0,.02,1],.26]],
  hover:[[0,[-.35,.25,0],[-.25,.45,1],1.5],[.14,[-.35,.25,0],[-.25,.45,1],1.5],[.58,[-.35,.35,0],[-.15,.35,1],1.65],[1,[-.3,.35,0],[-.3,.5,1],1.6]],
  life:[[0,[0,.5,.25],[.7,.45,1],1.9],[.12,[0,.5,.25],[.55,.35,1],1.8],[.32,[0,.5,.25],[.55,.35,1],1.8],[.66,[0,.52,.25],[.75,.4,.95],1.95],[1,[0,.52,.25],[.75,.4,.95],1.95]],
  compare:[[0,[.2,.27,0],[0,.16,1],1.2],[.3,[.2,.27,0],[0,.16,1],1.2],[.62,[.2,.27,0],[.1,.2,1],1.2],[1,[.2,.27,0],[0,.16,1],1.2]]
};
function keyAt(list,p){let i=0;while(i<list.length-2&&p>=list[i+1][0])i++;const a=list[i],b=list[i+1],k=smooth(a[0]+(b[0]-a[0])*.35,b[0],p);
  return {target:W(a[1]).lerp(W(b[1]),k),dir:W(a[2]).normalize().lerp(W(b[2]).normalize(),k).normalize(),h:lerp(a[3],b[3],k)};}
const heat=k=>{const t=clamp(k*1.9);return new T.Color().setHSL(.6-.6*t,.85,.55);};   // curvature (1/mm) → blue … red

export function createWorld(renderer){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.localClippingEnabled=true;
  const scene=new T.Scene();scene.background=new T.Color(0x171c20);
  const pmrem=new T.PMREMGenerator(renderer),bytes=Uint8Array.from(atob(__STUDIO_HDR__),c=>c.charCodeAt(0)),hdr=new HDRLoader().parse(bytes.buffer);
  const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type);env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;const envTex=pmrem.fromEquirectangular(env).texture;scene.environment=envTex;scene.environmentIntensity=.9;env.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xe6edf2,0x2a2624,.55));
  const sun=new T.DirectionalLight(0xfff1de,2.3);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.01;sun.shadow.bias=-.0002;scene.add(sun,sun.target);
  const rim=new T.DirectionalLight(0x9cc4ff,1.2);rim.position.set(-3,2.5,-3);scene.add(rim);
  const fill=new T.DirectionalLight(0xffe9cf,.7);fill.position.set(3,1.2,4);scene.add(fill);
  const under=new T.DirectionalLight(0xdfe8ff,.0);under.position.set(.5,-3,1);scene.add(under);

  const holder=new T.Group();scene.add(holder);const ph=createPhone();holder.add(ph.root);
  const rig=createRig();scene.add(rig.root);
  const lineup=createLineup();scene.add(lineup.root);
  scene.traverse(o=>{if(o.isMesh){const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms)if(m.userData?.env!=null){m.envMap=envTex;m.envMapIntensity=m.userData.env;}}});
  const floor=new T.Mesh(new T.CircleGeometry(30,64),new T.ShadowMaterial({opacity:.32}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const grid=new T.GridHelper(12,60,0x2a3438,0x20282b);grid.position.y=.0005;scene.add(grid);

  // ---- overlays (never clipped) ----
  const ov=new T.Group();holder.add(ov);ov.scale.setScalar(SC);
  const tubeMat=new T.MeshBasicMaterial({vertexColors:true}),ghostMat=new T.MeshBasicMaterial({color:0xffc56b,transparent:true,opacity:.85}),ghostLine=new T.LineBasicMaterial({color:0xffc56b,transparent:true,opacity:.8});
  const curveTube=new T.Mesh(new T.BufferGeometry(),tubeMat);curveTube.position.z=.4;ov.add(curveTube);
  const ghostTube=new T.Mesh(new T.BufferGeometry(),ghostMat);ghostTube.position.z=.6;ov.add(ghostTube);
  const ghostBody=new T.LineSegments(new T.BufferGeometry(),ghostLine);ghostBody.position.z=.6;ov.add(ghostBody);
  const rCircle=new T.Mesh(new T.TorusGeometry(1,.035,6,72),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7}));rCircle.position.z=.5;ov.add(rCircle);
  const armG=new T.ArrowHelper(V(0,-1,0),V(),1,0xff7a59,.18,.1),armH=new T.ArrowHelper(V(0,1,0),V(),1,0x7fd6a8,.18,.1);scene.add(armG,armH);
  let lastTube=null;
  function tube(alpha,shape){const key=alpha.toFixed(3)+shape;if(lastTube===key)return;lastTube=key;
    const st=flexState(alpha),pts=[],cols=[];const M=st.pts.length-1;for(let i=-M;i<=M;i++){const q=st.pts[Math.abs(i)],sg=i<0?-1:1;pts.push(V(sg*q.x,q.y,0));cols.push(heat(Math.abs(q.k)));}
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts),pts.length-1,.16,8,false),c=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<=pts.length-1;i++)for(let j=0;j<=8;j++){const k=i*9+j,cc=cols[Math.min(i,cols.length-1)];c[k*3]=cc.r;c[k*3+1]=cc.g;c[k*3+2]=cc.b;}
    g.setAttribute('color',new T.BufferAttribute(c,3));curveTube.geometry.dispose();curveTube.geometry=g;
    rCircle.scale.setScalar(st.Rmin<50?st.Rmin:0.001);rCircle.position.set(0,Math.min(st.Rmin,50),.5);
    const u=flexState(alpha,{shape:'u'}),up=[];for(let i=-M;i<=M;i++){const q=u.pts[Math.abs(i)],sg=i<0?-1:1;up.push(V(sg*q.x,q.y,0));}
    ghostTube.geometry.dispose();ghostTube.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(up),up.length-1,.1,6,false);
    // ghost halves of the U hinge: rectangles from the U curve ends, 25 mm long
    const seg=[];for(const sg of [-1,1]){const e=u.end,a=sg*e.a,o=V(sg*e.x,e.y,0),t=V(Math.cos(a)*sg,Math.sin(a)*sg,0),n=V(-Math.sin(a),Math.cos(a),0),L=25;
      const c0=o.clone().addScaledVector(n,STACK.tD/2),c1=o.clone().addScaledVector(n,BOT),c2=c1.clone().addScaledVector(t,L),c3=c0.clone().addScaledVector(t,L);for(const [p,q] of [[c0,c1],[c1,c2],[c2,c3],[c3,c0]])seg.push(p.x,p.y,0,q.x,q.y,0);}
    ghostBody.geometry.dispose();ghostBody.geometry=new T.BufferGeometry();ghostBody.geometry.setAttribute('position',new T.Float32BufferAttribute(seg,3));}

  // section planes: keep z ≤ 0 (a cut through the middle), a thin slab behind it, or one engine's length
  const planeCut=new T.Plane(V(0,0,-1),0),planeSlab=new T.Plane(V(0,0,1),.05),planeMechHi=new T.Plane(V(0,0,-1),.645),planeMechLo=new T.Plane(V(0,0,1),-.44);let clip=null;
  // Pose the holder so the right half lies on the floor (back down) — the way you open it on a table.
  function restRight(alpha,lift=0){const st=flexState(alpha),a=st.end.a,c=Math.cos(-a),s=Math.sin(-a),gx=c*st.end.x-s*st.end.y,gy=s*st.end.x+c*st.end.y;
    holder.rotation.set(0,0,-a);holder.position.set(-(gx+BODY.half*.5)*SC,(-(gy+BOT)+BODY.cam.h+lift)*SC,0);}
  function apply(mode,p,{cut=false,selected=null,time=0}={}){
    const s=sample(mode,p);let alpha=s.alpha??180,explode={},hide=[],ghost=[],clipWant='';
    holder.rotation.set(0,0,0);holder.position.set(0,0,0);ph.root.visible=mode!=='compare';rig.root.visible=mode==='life';lineup.root.visible=mode==='compare';
    if(mode==='fold'||mode==='hover')restRight(alpha);
    if(mode==='teardown'){holder.position.y=.75;const e={display:s.lift,plate:s.mid,frame:0,cover:s.mid,inside:s.low,back:s.low};for(const k of HINGE_KEYS)e[k]=s.hinge;explode=e;if(cut)clipWant='cut';}
    if(mode==='mechanism'){holder.position.y=(-SPINE_BOTTOM)*SC+.2;hide=['cover','back','inside'];if(s.cut>.5){clipWant='mech';ghost=['frame','display','plate'];}}
    if(mode==='drop'){holder.position.y=(-SPINE_BOTTOM)*SC+.2;if(s.cut>.3)clipWant='slab';}
    if(mode==='life'){holder.position.y=.62;rig.update(alpha,s.count,s.rig);}else rig.hide();
    if(mode==='compare')lineup.update(s);
    ph.update({alpha,explode,hide,selected,ghost});
    if(clipWant!==clip){clip=clipWant;ph.setClip(clip==='cut'?[planeCut]:clip==='slab'?[planeCut,planeSlab]:clip==='mech'?[planeMechHi,planeMechLo]:[]);}
    // overlays
    const showDrop=mode==='drop'&&s.cut>.3;curveTube.visible=showDrop&&s.heat>0;ghostTube.visible=ghostBody.visible=showDrop&&s.ghost>.05;rCircle.visible=showDrop&&s.heat>.5&&s.Rmin<20;
    if(showDrop){tube(alpha,'drop');ghostMat.opacity=ghostLine.opacity=.85*s.ghost;}
    armG.visible=armH.visible=mode==='hover'&&s.phase>=1;
    if(armG.visible){holder.updateMatrixWorld(true);const com=ph.halves[-1].localToWorld(V(-BODY.half/2,BOT/2,0));
      const g=Math.abs(s.gravity),lg=Math.max(.05,g/40*.3),lh=Math.max(.05,Math.min(.3,s.friction/40*.3));
      armG.position.copy(com);armG.setDirection(V(0,-1,0));armG.setLength(lg,.05,.035);
      armH.position.copy(com).add(V(0,.015,0));armH.setDirection(V(0,1,0));armH.setLength(lh,.05,.035);armH.setColor(s.hold?0x7fd6a8:0xff4d4d);}
    const f=frame(mode,s);sun.target.position.copy(f.target);sun.position.copy(f.target).add(V(1.4,3.2,1.8));
    const sh=Math.max(.6,Math.min(4,f.h*1.3));Object.assign(sun.shadow.camera,{left:-sh,right:sh,top:sh,bottom:-sh,near:.05,far:12});sun.shadow.camera.updateProjectionMatrix();
    under.intensity=mode==='teardown'||mode==='mechanism'?.9:0;
    return s;
  }
  // Where the camera should look and how much height must fit, per mode (optionally a direction it eases toward).
  function frame(mode,s){
    if(KEYS[mode])return keyAt(KEYS[mode],s.p);
    if(mode==='teardown')return {target:V(0,.75+lerp(0,.02,s.explode),0),h:lerp(1.75,2.25,s.explode),dir:V(.65,lerp(.75,.55,s.explode),1).normalize()};
    return {target:V(0,.5,0),h:1.8};
  }
  const base={iso:[.65,.7,1],front:[0,.15,1],side:[1,.2,.02],top:[.02,1,.12],rear:[-.3,.4,-1],bottom:[.2,-1,.3]};
  function dirFor(mode,view){
    if(mode==='drop')return ({iso:[0,.02,1],front:[0,.02,1],side:[1,.2,.3],top:[.02,1,.12],rear:[-.4,.3,-1],bottom:[.2,-1,.3]})[view];
    if(mode==='compare')return ({iso:[0,.18,1],front:[0,.05,1],side:[1,.2,.1],top:[0,1,.05],rear:[0,.3,-1],bottom:[0,-1,.2]})[view];
    return base[view];
  }
  return {scene,ph,rig,lineup,holder,apply,frame,dirFor,sun};
}
