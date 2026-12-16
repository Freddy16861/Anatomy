import * as T from 'three';
import {V,tube} from './geo.js';
import {add,puff,CUT} from './materials.js';
import {GEO,AXIS_Y,TAU,tubeR,fluxSurface,openLine,lerp,clamp,smooth,hash} from './data.js';

// Glowing plasma body: additive ellipsoid whose brightness follows the chord length through it, with drifting filaments.
export function glowMaterial(clip=false){return new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.FrontSide,clipping:clip,clippingPlanes:clip?[CUT.plane]:[],
  uniforms:{uA:{value:new T.Color(0xff5ad8)},uB:{value:new T.Color(0xffffff)},uI:{value:1},uT:{value:0},uS:{value:1}},
  vertexShader:`#include <clipping_planes_pars_vertex>
  varying vec3 vN,vV,vP;void main(){vP=position;vec4 mvPosition=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mvPosition.xyz);gl_Position=projectionMatrix*mvPosition;
  #include <clipping_planes_vertex>
  }`,
  fragmentShader:`#include <clipping_planes_pars_fragment>
  uniform vec3 uA,uB;uniform float uI,uT,uS;varying vec3 vN,vV,vP;
  float h(vec3 p){return fract(sin(dot(p,vec3(17.1,113.5,71.7)))*43758.5);}
  float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
  void main(){
  #include <clipping_planes_fragment>
  float c=clamp(abs(dot(normalize(vN),normalize(vV))),0.,1.);float a=atan(vP.z,vP.y);
  float f=n(vec3(vP.x*5.-uT*.7,a*2.5+uT*1.3,uT*.5))*.6+n(vec3(vP.x*13.+uT,a*6.-uT*2.,3.))*.4;
  float core=pow(c,2.6),body=pow(c,.9);vec3 col=mix(uA,uB,clamp(core*1.1*uS,0.,1.));
  float al=(body*.5+core*.75)*(.72+.5*f)*uI;gl_FragColor=vec4(col*al,al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`});}
const COLD=new T.Color(0xff4fc8),WARM=new T.Color(0xd66bff),HOT=new T.Color(0x8fb4ff),WHITE=new T.Color(0xffffff);
export function tempColor(T_keV,out=new T.Color()){const u=clamp(Math.log(1+T_keV*2)/Math.log(33));return u<.5?out.copy(COLD).lerp(WARM,u*2):out.copy(WARM).lerp(HOT,u*2-1);}

// Unit flux-surface lines of an FRC (separatrix radius 1, half-length 1): closed loops inside, open lines outside.
export function fluxLines({azimuths=10,levels=[.12,.4,.72,.95],open=[.35,.7,1.05],zMax=2.2}={}){
  const seg=(list)=>{const pos=[];for(const pts of list)for(let i=1;i<pts.length;i++)pos.push(...pts[i-1],...pts[i]);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));return g;};
  const spin=(pts,a)=>pts.map(([r,z])=>[z,Math.cos(a)*r,Math.sin(a)*r]);const inA=[],outA=[];
  for(let i=0;i<azimuths;i++){const a=i/azimuths*TAU;for(const c of levels){const p=fluxSurface(1,1,c,36);inA.push(spin([...p,p[0]],a));}for(const r0 of open)outA.push(spin(openLine(1,1,r0,zMax,44),a));}
  return {closed:seg(inA),open:seg(outA)};}

export function createPlasma(root){   // root: the machine group (axis at y = 0)
  const g=new T.Group();root.add(g);const sphere=new T.SphereGeometry(1,48,32);const L=fluxLines({azimuths:8,levels:[.15,.5,.85],open:[.6,1.0],zMax:1.9});
  const tex=puff();const bodies=[1,-1].map(side=>{const b=new T.Group();g.add(b);const m=new T.Mesh(sphere,glowMaterial()),halo=new T.Mesh(sphere,glowMaterial());m.renderOrder=5;halo.renderOrder=4;halo.scale.setScalar(1.25);b.add(m,halo);
    const lm=new T.LineBasicMaterial({color:0xfff0c4,transparent:true,opacity:.6,depthWrite:false,blending:T.AdditiveBlending}),om=new T.LineBasicMaterial({color:0x7fc8ff,transparent:true,opacity:.35,depthWrite:false});
    const cl=new T.LineSegments(L.closed,lm),ol=new T.LineSegments(L.open,om);cl.renderOrder=ol.renderOrder=6;b.add(cl,ol);
    const sp=new T.Sprite(new T.SpriteMaterial({map:tex,color:0xff7ae0,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));g.add(sp);
    const light=new T.PointLight(0xff7ae0,0,9,1.6);g.add(light);
    // luminous tail left on the open field lines behind the moving FRC
    const tail=new T.Mesh(new T.CylinderGeometry(1,.55,1,32,1,true).rotateZ(-Math.PI/2),add(0xff58cf,.12));g.add(tail);
    return {side,b,m,halo,lm,om,ol,cl,sp,light,tail};});
  // faint fill gas glowing along the whole tube, denser in the ends (RF pre-ionisation, then exhaust)
  const gasG=[],n=80;for(let i=0;i<=n;i++){const x=lerp(-9.3,9.3,i/n);gasG.push(new T.Vector2(Math.abs(x)>7.1?lerp(.42,.5,smooth(7.1,7.5,Math.abs(x))):tubeR(x)*.9,x));}
  const gas=new T.Mesh(new T.LatheGeometry(gasG,40).rotateZ(-Math.PI/2),add(0xff4fc8,.1));gas.renderOrder=2;g.add(gas);
  const flash=new T.Sprite(new T.SpriteMaterial({map:tex,color:0xcfe0ff,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));g.add(flash);
  // neutrons leaving the burn (straight lines, unaffected by the field)
  const N=90,dirs=Array.from({length:N},(_,i)=>{const u=2*hash(i)-1,a=hash(i+200)*TAU,r=Math.sqrt(1-u*u);return V(u,r*Math.cos(a),r*Math.sin(a));}),np=new Float32Array(N*6),nG=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(np,3));
  const neutrons=new T.LineSegments(nG,new T.LineBasicMaterial({color:0x9effc9,transparent:true,opacity:.8,blending:T.AdditiveBlending,depthWrite:false}));neutrons.frustumCulled=false;g.add(neutrons);
  const c=new T.Color();
  return {g,apply(s,time,{lines=1,flash:f=0}={}){g.visible=true;const P=s.plasma,t=s.t;tempColor(P.Ti,c);
    for(const B of bodies){const one=P.merged;const show=P.vis>.01&&(!one||B.side>0);B.b.visible=B.sp.visible=B.light.visible=show;B.tail.visible=false;if(!show)continue;
      const x=one?0:B.side*P.x;B.b.position.x=x;B.b.scale.set(P.l/2,P.rs,P.rs);const I=P.vis*lerp(.5,.8,clamp(P.Ti/13));
      for(const [o,k] of [[B.m,1],[B.halo,.3]]){const u=o.material.uniforms;u.uA.value.copy(c);u.uI.value=I*k;u.uT.value=time+B.side;u.uS.value=lerp(.5,1.2,clamp(P.Ti/13));}
      B.lm.opacity=.55*lines*P.vis*smooth(3,12,t);B.om.opacity=.32*lines*P.vis*smooth(3,12,t);
      B.sp.position.x=x;B.sp.scale.set(P.l*1.7+P.rs*2,P.rs*5.5,1);B.sp.material.color.copy(c);B.sp.material.opacity=lerp(.3,.14,clamp(P.Ti/13))*P.vis;
      B.light.position.set(x,0,.0);B.light.color.copy(c);B.light.intensity=P.vis*lerp(5,.55,clamp(P.Ti/13)**.5);
      if(!one&&P.v>20){B.tail.visible=true;const L2=P.v/447*2.2;B.tail.position.x=x+B.side*(P.l/2*.6+L2/2);B.tail.scale.set(B.side*L2,P.rs*.85,P.rs*.85);B.tail.material.color.copy(c);B.tail.material.opacity=.16*P.v/447;}}
    const pre=smooth(-5,0,t)*(1-smooth(6,30,t)),ex=s.exhaust??0;gas.material.opacity=.035+.2*pre+.2*ex;gas.visible=t>-5.5;
    flash.visible=f>.01;flash.material.opacity=f*.45;flash.scale.set(2.6,1.5,1);
    const nt=s.neutron??0;neutrons.visible=nt>0;if(nt>0){for(let i=0;i<N;i++){const u=(time*.55+hash(i+50))%1,d=dirs[i],a=.3+u*6.5,b=a+.35;np.set([d.x*a,d.y*a,d.z*a,d.x*b,d.y*b,d.z*b],i*6);}nG.attributes.position.needsUpdate=true;neutrons.material.opacity=.75*nt;}},
    hide(){g.visible=false;}};
}
