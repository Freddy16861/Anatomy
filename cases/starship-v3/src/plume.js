import * as T from 'three';
// Advected emitting gas, with a finite optical density. Visual approximation, not CFD.
const fragment=`
precision highp float;
varying vec3 vLocal;
uniform vec3 uCamera;
uniform float uTime,uPower,uSeed,uRadius;
float hash(vec3 p){p=fract(p*.3183099+vec3(.11,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float field(vec3 p){return noise(p)*.64+noise(p*2.07+3.4)*.25+noise(p*4.1)*.11;}
void main(){
 vec3 ro=uCamera,rd=normalize(vLocal-ro);
 vec3 inv=1./rd,ta=(vec3(-2.6,-22.,-2.6)-ro)*inv,tb=(vec3(2.6,.06,2.6)-ro)*inv;
 vec3 nearV=min(ta,tb),farV=max(ta,tb);
 float start=max(0.,max(nearV.x,max(nearV.y,nearV.z))),end=min(farV.x,min(farV.y,farV.z));
 if(end<=start||uPower<.001)discard;
 float plumeLength=mix(5.,20.,sqrt(uPower)),stepSize=(end-start)/40.;
 vec3 sum=vec3(0.);float alpha=0.;
 for(int i=0;i<40;i++){
  float t=start+(float(i)+.5)*stepSize;vec3 p=ro+rd*t;float s=-p.y;
  float along=clamp(s/plumeLength,0.,1.);
  vec3 adv=vec3(p.x*3.7,p.y*.66+uTime*15.+uSeed,p.z*3.7);
  float n=field(adv),wide=uRadius*(.86+along*1.8);
  vec2 sway=vec2(noise(vec3(s*.5,uTime*3.,uSeed)),noise(vec3(uSeed,s*.5,uTime*3.)))-.5;
  float radial=length(p.xz-sway*along*along*2.1)/wide;
  float envelope=smoothstep(-.02,.13,s)*(1.-smoothstep(.64,1.,along));
  float shocks=pow(.5+.5*cos(s*2.4+uSeed*.07+n*.65),10.)*exp(-s*.28);
  float core=exp(-radial*radial*8.5)*(1.-along*.75);
  float gas=exp(-pow(radial,2.7)*1.7)*(.8+n*1.2+shocks*.4)*envelope;
  gas*=smoothstep(.16,.78,n+core*.18)*uPower;
  float a=1.-exp(-gas*stepSize*.58);
  vec3 violet=vec3(.37,.43,.71),blue=vec3(.66,.78,1.15),white=vec3(3.2,2.95,2.7);
  vec3 light=mix(violet,blue,core);light=mix(light,white,clamp(core*.88+shocks*.25*exp(-radial*radial),0.,1.));
  light=mix(vec3(1.25,.62,.29),light,smoothstep(.04,.32,uPower));
  sum+=(1.-alpha)*a*light;alpha+=(1.-alpha)*a;
 }
 gl_FragColor=vec4(sum,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function createPlume(seed,radius=.63){
 const uniforms={uCamera:{value:new T.Vector3()},uTime:{value:0},uPower:{value:0},uSeed:{value:seed},uRadius:{value:radius}};
 const material=new T.ShaderMaterial({uniforms,vertexShader:'varying vec3 vLocal;void main(){vLocal=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:fragment,transparent:true,premultipliedAlpha:true,depthWrite:false,side:T.BackSide});
 const geometry=new T.BoxGeometry(5.2,22.06,5.2);geometry.translate(0,-10.97,0);
 const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=4;
 mesh.onBeforeRender=(renderer,scene,camera)=>{camera.getWorldPosition(uniforms.uCamera.value);mesh.worldToLocal(uniforms.uCamera.value);};
 const light=new T.PointLight(0xb6b9ff,0,14,1.8);light.position.y=-1.5;mesh.add(light);
 return {mesh,update(power,time){mesh.visible=power>.0001;uniforms.uPower.value=power;uniforms.uTime.value=time;light.intensity=power*45;},state:()=>({power:uniforms.uPower.value,time:uniforms.uTime.value,visible:mesh.visible,cameraDistance:uniforms.uCamera.value.length()})};
}
