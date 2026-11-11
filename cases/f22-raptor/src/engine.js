import * as T from 'three';
import {add,blk,rod,mats,CLIP} from './kit.js';
import {ENG,ENG_CASE,PUBLIC,STATIONS,MIL,cycle,thrust,clamp,lerp,smooth,TAU} from './data.js';
// F119-PW-100, built along the local −x axis from the fan face (u = 0) to the nozzle exit (u = 4.98 m).
// Stage counts are public (3-stage fan, 6-stage HPC, annular combustor, 1 + 1 counter-rotating turbines);
// radii follow the 0.97 m inlet and 1.22 m overall diameter, everything else is estimated.
const NOZ_U=3.62, HINGE_U=3.98, VEC_U=4.3;
export const ENGINE_GEOM=Object.freeze({NOZ_U,HINGE_U,VEC_U,exitW:.5,exitH:.28});
function lathe(p,prof,mat,seg=40){const g=new T.LatheGeometry(prof.map(([r,u])=>new T.Vector2(r,u)),seg);g.rotateZ(Math.PI/2);return add(p,g,mat);}
function stage(p,u,rh,rt,n,mat,hubMat,stagger=.6,chord=.07){
  lathe(p,[[0,u-chord*.7],[rh,u-chord*.7],[rh,u+chord*.7],[0,u+chord*.7]],hubMat,28);
  for(let k=0;k<n;k++){const a=k/n*TAU,b=add(p,new T.BoxGeometry(chord,rt-rh,.012),mat);b.geometry.translate(0,(rt+rh)/2,0);b.position.x=-u;b.rotation.set(a,stagger,0,'XYZ');}
}
// temperature (K) → colour for the flow particles
export function heat(Tk){const c=new T.Color();if(Tk<500)c.setRGB(.35+.0012*(Tk-288),.6+.0008*(Tk-288),1);else if(Tk<1100)c.lerpColors(new T.Color(.85,.85,.95),new T.Color(1,.62,.22),(Tk-500)/600);else c.lerpColors(new T.Color(1,.62,.22),new T.Color(1,.22,.08),clamp((Tk-1100)/900));return c;}
export function buildEngine(engSys,nozSys,side,stats){
  const m=mats('engine'),mn=mats('nozzle');
  const eg=new T.Group();eg.position.set(ENG.fan,ENG.y,side*ENG.z);eg.rotation.z=-ENG.tilt;engSys.add(eg);
  const ng=new T.Group();ng.position.copy(eg.position);ng.rotation.z=-ENG.tilt;nozSys.add(ng);
  // static casing, splitter, combustor, afterburner liner, flameholders
  lathe(eg,[[.5,-.05],...ENG_CASE],m.ti);
  lathe(eg,[[.36,.64],[.36,1.0],[.33,1.42],[.36,1.9],[.42,2.3]],m.steel);
  lathe(eg,[[.27,1.46],[.25,1.6],[.26,1.8],[.3,1.86],[.36,1.8],[.37,1.6],[.35,1.46]],m.copper,32);
  for(let k=0;k<20;k++){const a=k/20*TAU;rod(eg,[-1.44,.31*Math.cos(a),.31*Math.sin(a)],[-1.52,.31*Math.cos(a),.31*Math.sin(a)],.012,m.steel,5);}
  lathe(eg,[[.52,2.35],[.48,3.0],[.42,NOZ_U]],m.hot);
  for(let k=0;k<12;k++){const a=k/12*TAU;const v=add(eg,new T.BoxGeometry(.05,.36,.01),m.inconel);v.geometry.translate(0,.26,0);v.position.x=-2.55;v.rotation.x=a;}
  lathe(eg,[[.2,2.28],[.14,2.6],[.0,2.95]],m.inconel);// tail cone
  for(let k=0;k<4;k++){const a=k/4*TAU+.4;rod(eg,[-2.3,.2*Math.cos(a),.2*Math.sin(a)],[-2.3,.55*Math.cos(a),.55*Math.sin(a)],.02,m.steel,5);}// rear struts
  // gearbox and accessories under the case
  blk(eg,-1.6,-.4,-.64,-.52,-.18,.18,m.dark);
  // spools: low pressure (fan + LPT) and high pressure (HPC + HPT) rotate in opposite directions
  const lp=new T.Group(),hp=new T.Group();eg.add(lp,hp);lp.userData.keep=hp.userData.keep=true;
  [.1,.3,.5].forEach((u,i)=>stage(lp,u,.17+i*.03,.48-i*.015,[22,26,30][i],m.ti,m.steel,.65,.1));
  lathe(lp,[[0,-.12],[.1,-.1],[.17,.02]],m.steel,24);// spinner
  for(let i=0;i<6;i++){const u=.76+i*.12;stage(hp,u,.2+i*.008,.34-i*.012,30+i*4,m.steel,m.steel,.5,.06);}
  stage(hp,1.97,.24,.37,40,m.inconel,m.steel,-.6,.07);stage(lp,2.18,.26,.42,52,m.inconel,m.steel,.6,.08);
  rod(lp,[0,0,0],[-2.2,0,0],.05,m.steel,10);
  stats.fanStages=(stats.fanStages||0)+3;stats.hpcStages=(stats.hpcStages||0)+6;stats.turbines=(stats.turbines||0)+2;
  // nozzle: round-to-rectangle transition, sidewalls, convergent + divergent flaps on a vectoring frame
  const W=ENGINE_GEOM.exitW,H=ENGINE_GEOM.exitH,rows=[];
  for(let i=0;i<=8;i++){const u=lerp(NOZ_U,HINGE_U,i/8),k=i/8,r=[];for(let j=0;j<32;j++){const a=j/32*TAU,c=Math.cos(a),s=Math.sin(a),e=lerp(2,6,k),rr=lerp(.58,1,k);
    r.push([-u,(lerp(.45,H+.06,k))*Math.sign(s)*Math.abs(s)**(2/e),(lerp(.45,W+.04,k))*Math.sign(c)*Math.abs(c)**(2/e)]);}rows.push(r);}
  const pos=[],idx=[];rows.forEach(r=>r.forEach(q=>pos.push(...q)));for(let i=0;i<rows.length-1;i++)for(let j=0;j<32;j++){const a=i*32+j,b=i*32+(j+1)%32;idx.push(a,a+32,b,b,a+32,b+32);}
  const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(pos,3));tg.setIndex(idx);tg.computeVertexNormals();add(ng,tg,mn.hot);
  for(const s of [1,-1])blk(ng,-PUBLIC.engLength-.05,-HINGE_U,-H-.08,H+.08,s*(W+.02),s*(W+.07),mn.skin);
  const vec=new T.Group();vec.position.set(-VEC_U,0,0);ng.add(vec);vec.userData.keep=true;
  const flaps=[];for(const s of [1,-1]){const conv=new T.Group();conv.position.set(-HINGE_U+VEC_U,s*(H+.04),0);vec.add(conv);conv.userData.keep=true;
    blk(conv,-.42,0,s*-.04,s*.02,-W,W,mn.hot);blk(conv,-.42,0,s*.02,s*.05,-W,W,mn.skin);
    const div=new T.Group();div.position.set(-.42,0,0);conv.add(div);div.userData.keep=true;
    blk(div,-.62,0,s*-.035,s*.02,-W,W,mn.hot);blk(div,-.62,0,s*.02,s*.05,-W,W,mn.skin);
    for(let k=0;k<4;k++){const z=-W+k*W/2;add(div,new T.ConeGeometry(.13,.12,3),mn.skin,[-.68,s*.02,z+W/4]).rotation.set(Math.PI/2,0,Math.PI/2);}// sawtooth edge
    flaps.push({conv,div,s});}
  // exhaust plume (follows the vector frame)
  const plumeMat=new T.MeshBasicMaterial({color:0xffa040,transparent:true,opacity:.0,depthWrite:false,side:T.DoubleSide});
  const plume=new T.Mesh(new T.CylinderGeometry(.12,.42,6,24,1,true),plumeMat);plume.geometry.translate(0,-3,0);plume.rotation.z=-Math.PI/2;plume.position.x=-(PUBLIC.engLength-VEC_U)-.02;vec.add(plume);plume.userData.keep=true;
  const diamonds=[];for(let k=0;k<4;k++){const d=new T.Mesh(new T.SphereGeometry(.16,14,10),new T.MeshBasicMaterial({color:0xffd27a,transparent:true,opacity:0,depthWrite:false}));d.scale.set(1.8,.9,1.6);d.position.x=-(PUBLIC.engLength-VEC_U)-.5-k*.85;vec.add(d);d.userData.keep=true;diamonds.push(d);}
  const glow=new T.Mesh(new T.CircleGeometry(.5,24),new T.MeshBasicMaterial({color:0xff8030,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false}));glow.rotation.y=Math.PI/2;glow.position.x=-2.95;eg.add(glow);glow.scale.set(1,.9,1);glow.userData.keep=true;
  // gas-path particles (starboard engine only, the half that the section keeps)
  let flow=null;
  if(side>0){const N=2400,geo=new T.BufferGeometry(),p=new Float32Array(N*3),c=new Float32Array(N*3),meta=[];
    for(let i=0;i<N;i++){const by=i%4===0;meta.push({u:Math.random()*6.6-1.2,a:Math.PI+Math.random()*Math.PI,f:Math.random(),by});}
    geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('color',new T.BufferAttribute(c,3));
    const pts=new T.Points(geo,new T.PointsMaterial({size:.075,vertexColors:true,transparent:true,opacity:.95,depthWrite:false,clippingPlanes:[CLIP]}));pts.frustumCulled=false;eg.add(pts);pts.userData.keep=true;pts.visible=false;
    flow={pts,meta,geo};}
  const radius=(u,by)=>{if(u<0)return [0,.48];if(u<.62)return [.18,.48];if(u<2.3)return by?[.38,.53]:u<1.42?[lerp(.22,.25,(u-.62)/.8),lerp(.36,.3,(u-.62)/.8)]:u<1.9?[.27,.35]:[.25,.4];if(u<NOZ_U)return [lerp(.2,0,clamp((u-2.3)/.6)),lerp(.5,.4,clamp((u-2.3)/1.3))];return [0,lerp(.4,.25,clamp((u-NOZ_U)/1.3))];};
  function tempAt(u,by,C){if(u<.62)return lerp(C.Tt2,C.Tt25,clamp(u/.62));if(by&&u<2.3)return C.Tt25;if(u<1.42)return lerp(C.Tt25,C.Tt3,(u-.62)/.8);if(u<1.46)return C.Tt3;if(u<1.86)return lerp(C.Tt3,C.Tt4,(u-1.46)/.4);if(u<2.26)return lerp(C.Tt4,C.Tt5,(u-1.9)/.36);if(u<2.6)return lerp(C.Tt5,C.Tt7,smooth(2.3,2.6,u));return C.Tt7;}
  let lpA=0,hpA=0;
  function update(pose,params={}){
    const th=pose.throttle??0,dt=params.dt||0,C=cycle(th,params.mach||0,params.alt||0),ab=th>MIL?(th-MIL)/(1-MIL):0;
    // spools: N1/N2 scale with the cycle's relative speed; counter-rotating
    const run=pose.mode==='explode'||pose.mode==='section'?0:C.rpm;lpA+=dt*run*28;hpA-=dt*run*38;lp.rotation.x=lpA;hp.rotation.x=hpA;
    const delta=pose.ctrl?.noz||0;vec.rotation.z=-delta*Math.PI/180;
    const conv=lerp(.18,.06,ab),div=lerp(-.06,.12,ab);for(const f of flaps){f.conv.rotation.z=-f.s*conv;f.div.rotation.z=f.s*(div+conv);}
    const showPlume=['exterior','vector','weapons','engine'].includes(pose.mode)&&th>0;
    const T_=thrust(th),k=T_/PUBLIC.thrustAB;plume.visible=showPlume;plume.scale.set(lerp(.6,1,ab),lerp(.25,1.1,ab)+.15*k,lerp(.6,1,ab));
    plumeMat.opacity=showPlume?lerp(.0,.42,ab):0;plumeMat.color.setHex(0xff8a2a);
    const fl=.9+.1*Math.sin((params.time||0)*40);diamonds.forEach((d,i)=>{d.material.opacity=showPlume?ab*(.55-.1*i)*fl:0;d.visible=showPlume&&ab>0;});
    glow.material.opacity=pose.mode==='engine'||pose.mode==='section'?0:ab*.9;
    if(flow){flow.pts.visible=pose.mode==='engine';if(flow.pts.visible){const p=flow.geo.attributes.position.array,c=flow.geo.attributes.color.array,sp=lerp(.6,1.4,C.rpm)*(1+ab*.6);
      flow.meta.forEach((q,i)=>{const v=(q.u<1.42?1.2:q.u<2.3?2:3.2)*sp;q.u+=dt*v;if(q.u>6.4){q.u=-1.2;q.f=Math.random();}
        const [r0,r1]=radius(q.u,q.by),r=lerp(r0,r1,q.f),u=q.u;p[i*3]=-u;p[i*3+1]=r*Math.cos(q.a);p[i*3+2]=r*Math.sin(q.a);
        let Tk=tempAt(u,q.by,C);if(u>NOZ_U)Tk*=lerp(1,.8,clamp((u-NOZ_U)/2));const col=heat(Tk);c[i*3]=col.r;c[i*3+1]=col.g;c[i*3+2]=col.b;});
      flow.geo.attributes.position.needsUpdate=true;flow.geo.attributes.color.needsUpdate=true;}}
  }
  return {eg,ng,lp,hp,vec,flaps,plume,flow,update,stations:STATIONS};
}
