import * as T from 'three';
import {innerRadius,GEOM} from './data.js';
// Exhaust plume: a ray-marched emitting gas inside a box under the nozzle exit. Its width follows
// pe/pa from the nozzle model (necking and shock diamonds when over-expanded, a wide fan in vacuum,
// a ragged detached jet when the flow separates). A visual approximation, not CFD.
const fragment=`
precision highp float;
varying vec3 vLocal;
uniform vec3 uCamera;
uniform float uTime,uPower,uRadius,uRatio,uSep,uLen,uHalf;
float hash(vec3 p){p=fract(p*.3183099+vec3(.11,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
 vec3 ro=uCamera,rd=normalize(vLocal-ro);
 vec3 inv=1./rd,ta=(vec3(-uHalf,-uLen,-uHalf)-ro)*inv,tb=(vec3(uHalf,.02,uHalf)-ro)*inv;
 vec3 nv=min(ta,tb),fv=max(ta,tb);
 float start=max(0.,max(nv.x,max(nv.y,nv.z))),end=min(fv.x,min(fv.y,fv.z));
 if(end<=start||uPower<.001)discard;
 float steps=56.,dt=(end-start)/steps;vec3 sum=vec3(0.);float alpha=0.;
 float ratio=clamp(uRatio,.05,200.),under=max(0.,log(ratio)),over=max(0.,-log(ratio));
 float lambda=uRadius*(1.6+1.4*sqrt(min(ratio,4.)));
 for(int i=0;i<56;i++){
  float t=start+(float(i)+.5)*dt;vec3 p=ro+rd*t;float s=max(0.,-p.y);
  float n=noise(vec3(p.x*3.,p.y*.9+uTime*14.,p.z*3.));
  float fan=1.+min(under,6.)*.45*smoothstep(0.,uRadius*3.,s)+s/uRadius*(.06+under*.05);
  float neck=1.-.32*min(over,1.2)*sin(3.14159*clamp(s/lambda,0.,1.))*smoothstep(0.,.3,s);
  float w=uRadius*fan*neck*(1.+.08*sin(s/lambda*6.2832)*min(over,1.));
  float sep=uSep*(.35+.3*noise(vec3(p.x*2.,s*.8-uTime*9.,p.z*2.)));
  w*=1.-sep*.5;
  vec2 off=uSep*vec2(noise(vec3(s*.6,uTime*5.,1.))-.5,noise(vec3(2.,s*.6,uTime*5.))-.5)*.5;
  float rad=length(p.xz-off*s*.4)/w;
  float len=uLen*mix(.55,1.,uPower);
  float env=smoothstep(-.01,.08,s)*(1.-smoothstep(len*.5,len,s));
  float shocks=pow(.5+.5*cos(s/lambda*6.2832),9.)*exp(-s/(lambda*4.))*exp(-under*.8);
  float core=exp(-rad*rad*6.)*exp(-s/(uRadius*(9.+under*6.)));
  float gas=exp(-pow(rad,2.4)*1.6)*(.45+n*.8)*env/(fan*fan);
  gas+=shocks*exp(-rad*rad*7.)*4.5*env+core*.5*env;
  gas*=uPower;
  float a=1.-exp(-gas*dt*.26/uRadius);
  vec3 violet=vec3(.3,.27,.78),blue=vec3(.5,.56,1.05),white=vec3(1.7,1.55,1.7),pink=vec3(2.6,1.5,2.1);
  vec3 c=mix(violet,blue,core);c=mix(c,white,clamp(core*.8,0.,1.));c=mix(c,pink,clamp(shocks*exp(-rad*rad*6.),0.,1.));
  c=mix(vec3(1.4,.62,.25),c,smoothstep(.05,.35,uPower));
  c=mix(c,vec3(1.3,.7,.4),uSep*.45);
  sum+=(1.-alpha)*a*c;alpha+=(1.-alpha)*a;
 }
 gl_FragColor=vec4(sum,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function createPlume(){
  const uniforms={uCamera:{value:new T.Vector3()},uTime:{value:0},uPower:{value:0},uRadius:{value:GEOM.re},uRatio:{value:1},uSep:{value:0},uLen:{value:14},uHalf:{value:4}};
  const material=new T.ShaderMaterial({uniforms,vertexShader:'varying vec3 vLocal;void main(){vLocal=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:fragment,transparent:true,premultipliedAlpha:true,depthWrite:false,side:T.BackSide});
  const mesh=new T.Mesh(new T.BoxGeometry(1,1,1),material);mesh.frustumCulled=false;mesh.renderOrder=4;
  const resize=()=>{const h=uniforms.uHalf.value,l=uniforms.uLen.value;mesh.geometry.dispose();const g=new T.BoxGeometry(2*h,l+.02,2*h);g.translate(0,-l/2+.01,0);mesh.geometry=g;};resize();
  mesh.onBeforeRender=(r,s,camera)=>{camera.getWorldPosition(uniforms.uCamera.value);mesh.worldToLocal(uniforms.uCamera.value);};
  const light=new T.PointLight(0xb8b4ff,0,16,1.6);light.position.y=-1.2;mesh.add(light);
  let shape='';
  return {mesh,uniforms,update({power=0,ratio=1,separated=false,radius=GEOM.re,exitY=0,time=0}){
    mesh.visible=power>.002;mesh.position.y=exitY;
    const under=Math.max(0,Math.log(Math.max(ratio,.05))),half=radius*(3+Math.min(under,6)*1.2),len=Math.min(26,radius*16+under*3);
    const key=half.toFixed(1)+'/'+len.toFixed(1);if(key!==shape){shape=key;uniforms.uHalf.value=half;uniforms.uLen.value=len;resize();}
    Object.assign(uniforms.uPower,{value:power});uniforms.uRadius.value=radius;uniforms.uRatio.value=Number.isFinite(ratio)?ratio:200;uniforms.uSep.value=separated?1:0;uniforms.uTime.value=time;
    light.intensity=power*40;}};
}
// Glow inside the chamber and bell, seen through the section cut while the engine runs.
export function createChamberGlow(innerFn=innerRadius,yExit=0){
  const pts=[];for(let i=0;i<=60;i++){const y=yExit+(GEOM.yInjector-.01-yExit)*i/60;pts.push(new T.Vector2(innerFn(y)*.96,y));}
  const tex=(()=>{const c=document.createElement('canvas');c.width=4;c.height=128;const x=c.getContext('2d'),gr=x.createLinearGradient(0,128,0,0);gr.addColorStop(0,'rgba(120,110,255,.15)');gr.addColorStop(.62,'rgba(255,190,140,.9)');gr.addColorStop(.85,'rgba(255,240,220,1)');gr.addColorStop(1,'rgba(255,170,90,.8)');x.fillStyle=gr;x.fillRect(0,0,4,128);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;})();
  const m=new T.Mesh(new T.LatheGeometry(pts,64),new T.MeshBasicMaterial({map:tex,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,side:T.BackSide}));
  m.renderOrder=3;return {mesh:m,update(power){m.visible=power>.003;m.material.opacity=Math.min(1,power*1.2);}};
}
