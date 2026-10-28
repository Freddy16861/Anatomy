import * as T from 'three';
import {OPTICS,P0,IF,COLLECTOR,collectorPoint,DROPLET_DIR,LASER,DROP,PUBLIC,clamp,smooth,lerp} from './data.js';
const V=(...p)=>new T.Vector3(...p);
// Light layer: EUV beam segments along the reconstructed path (violet, as in ASML's own renders —
// 13.5 nm is invisible), the CO₂ beam, the plasma glow, the droplet string and a 1000× magnifier.
// Beam radii per station are schematic.
const BEAM_R={if:.008,ff:.1,pf:.08,g1:.055,g2:.034,mask:.036,m1:.05,m2:.066,m3:.05,m4:.072,m5:.058,m6:.085,wafer:.013};
const vert=`varying float vPath;uniform float uStart,uLen;void main(){vPath=uStart+uv.y*uLen;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const frag=`varying float vPath;uniform vec3 uColor;uniform float uOpacity,uTime,uFreq;void main(){float b=pow(.5+.5*sin((vPath-uTime*1.6)*uFreq),6.);gl_FragColor=vec4(uColor*(.7+1.1*b),uOpacity*(.35+.65*b));}`;
function beamMat(color,freq=9){return new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:{uColor:{value:new T.Color(color)},uOpacity:{value:0},uTime:{value:0},uStart:{value:0},uLen:{value:1},uFreq:{value:freq}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});}
function frustum(a,b,ra,rb,mat){const A=V(...a),B=V(...b),d=B.clone().sub(A),m=new T.Mesh(new T.CylinderGeometry(rb,ra,d.length(),40,1,true),mat);m.position.copy(A).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.clone().normalize());m.renderOrder=8;m.frustumCulled=false;return {mesh:m,len:d.length()};}
let dotTex=null;const dot=()=>dotTex||=new T.CanvasTexture((()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.6)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return c;})());
const glowSprite=(color,size)=>{const s=new T.Sprite(new T.SpriteMaterial({map:dot(),color,transparent:true,opacity:0,depthWrite:false,depthTest:false,blending:T.AdditiveBlending}));s.scale.setScalar(size);s.renderOrder=9;return s;};

// Beam segments with the light-path phase they belong to and the fraction of the IF power they carry.
export function beamSegments(R=PUBLIC.reflect){
  const out=[],ax=COLLECTOR.axis,rim=collectorPoint(COLLECTOR.phi1),rc=[P0[0]+ax[0]*rim.axial,P0[1]+ax[1]*rim.axial,0];
  out.push({key:'emit',phase:0,a:[...P0,0],b:rc,ra:.004,rb:rim.radial*.96,power:1/.85,freq:14});
  out.push({key:'collect',phase:1,a:rc,b:[...IF,0],ra:rim.radial*.96,rb:BEAM_R.if,power:1,freq:12});
  let pw=1;
  for(let i=0;i<OPTICS.length-1;i++){const A=OPTICS[i],B=OPTICS[i+1];if(i>0)pw*=R;
    const phase=A.key==='mask'?3:A.sys==='pob'?(B.key==='wafer'?5:4):2;out.push({key:A.key+'-'+B.key,phase,a:[...A.at,0],b:[...B.at,0],ra:BEAM_R[A.key],rb:BEAM_R[B.key],power:pw,freq:phase>=3?16:10});}
  return out;
}

export function createLight(){
  const group=new T.Group(),segs=beamSegments().map(s=>{const mat=beamMat(0x9a6bff,s.freq),f=frustum(s.a,s.b,s.ra,s.rb,mat);group.add(f.mesh);return {...s,mesh:f.mesh,mat,len:f.len};});
  let acc=0;for(const s of segs){s.mat.uniforms.uStart.value=acc;s.mat.uniforms.uLen.value=s.len;acc+=s.len;}
  // CO₂ beam inside the vessel: from the turning box through the collector hole to the plasma
  const lmat=beamMat(0xff5a36,20),laser=frustum([...LASER.entry,0],[...P0,0],.035,.003,lmat);group.add(laser.mesh);lmat.uniforms.uLen.value=laser.len;
  const lduct=beamMat(0xff5a36,6),duct=frustum([LASER.x,LASER.subfab+1.8,0],[LASER.x,LASER.entry[1],0],.03,.03,lduct);group.add(duct.mesh);lduct.uniforms.uLen.value=duct.len;
  const plasma=glowSprite(0xc9b4ff,.22),core=glowSprite(0xffffff,.06);plasma.position.set(...P0,0);core.position.set(...P0,0);group.add(plasma,core);
  const ifGlow=glowSprite(0xb08cff,.08);ifGlow.position.set(...IF,0);group.add(ifGlow);
  const slit=new T.Mesh(new T.PlaneGeometry(.026,.004),new T.MeshBasicMaterial({color:0xd8c8ff,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false}));slit.rotation.x=-Math.PI/2;slit.rotation.z=Math.PI/2;
  const w=OPTICS.at(-1).at;slit.position.set(w[0],w[1]+.001,0);slit.scale.set(1.6,4,1);group.add(slit);
  // droplet string at true scale (1.4 mm spacing) from the generator to the plasma point
  const dd=V(...DROPLET_DIR,0),n=Math.round(.33/(DROP.spacingMM/1000)),dpos=new Float32Array(n*3);
  const drops=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(dpos,3)),new T.PointsMaterial({color:0xe9edf2,size:2.2,sizeAttenuation:false,transparent:true,opacity:0,depthWrite:false}));drops.frustumCulled=false;drops.renderOrder=9;group.add(drops);
  const magnifier=createMagnifier();group.add(magnifier.group);
  return {group,segs,plasma,core,magnifier,update(o){
    const {mode,pose,time}=o;let show=0,reveal=null,laserOn=0,plasmaOn=0,dropsOn=0,beamGain=1;
    if(mode==='light'){reveal=pose.reveal;show=1;laserOn=reveal[0];plasmaOn=reveal[0];dropsOn=reveal[0];}
    if(mode==='source'){const d=pose.drop;reveal=[1,1,0,0,0,0];show=d.euv*.9+.08;laserOn=Math.max(d.main,d.pre);plasmaOn=Math.max(d.plasma,.15);dropsOn=1;}
    if(mode==='scan'||mode==='lab'){const on=pose.scan?pose.scan.scanning:o.scanning;reveal=[1,1,1,1,1,1];show=on?1:.12;laserOn=.5;plasmaOn=on?1:.3;beamGain=.8;}
    if(mode==='exterior'&&pose.subfab>.5){laserOn=pose.subfab*.6;}
    group.visible=!!reveal||laserOn>0;
    for(const s of segs){const k=reveal?clamp(reveal[s.phase]??0):0,op=k*show*beamGain*(.18+.62*Math.pow(clamp(s.power),.45));s.mat.uniforms.uOpacity.value=op;s.mat.uniforms.uTime.value=time;s.mesh.visible=op>.004;}
    lmat.uniforms.uOpacity.value=laserOn*.7;lmat.uniforms.uTime.value=time*1.5;laser.mesh.visible=laserOn>.01;
    lduct.uniforms.uOpacity.value=(mode==='exterior'?laserOn:0)*.6;lduct.uniforms.uTime.value=time*1.5;duct.mesh.visible=mode==='exterior'&&laserOn>.01;
    const fl=.85+.15*Math.sin(time*37)*Math.sin(time*23);plasma.material.opacity=plasmaOn*.95*fl;core.material.opacity=plasmaOn;plasma.scale.setScalar(.16+.12*plasmaOn);
    ifGlow.material.opacity=reveal?clamp(reveal[1])*show*.8:0;
    slit.material.opacity=reveal?clamp(reveal[5]??0)*show:0;
    drops.material.opacity=dropsOn*.9;if(dropsOn){const frac=mode==='source'?((pose.drop.t%DROP.period)+DROP.period)%DROP.period/DROP.period:(time*.6)%1;
      for(let i=0;i<n;i++){const s=(i+frac)*(DROP.spacingMM/1000);dpos.set([P0[0]-dd.x*(.33-s),P0[1]-dd.y*(.33-s),0],i*3);}drops.geometry.attributes.position.needsUpdate=true;}
    magnifier.update(mode==='source'?pose.drop:null,time);
  }};
}

// 1000× magnifier beside the source: the droplet, the pre-pulse, the pancake and the plasma.
export const MAG=Object.freeze({center:[3.1,2.08,.62],w:1.2,h:.84,scale:DROP.magnify*1e-6});
export function createMagnifier(){
  const group=new T.Group(),c=V(...MAG.center);group.position.copy(c);group.visible=false;
  const back=new T.Mesh(new T.PlaneGeometry(MAG.w,MAG.h),new T.MeshBasicMaterial({color:0x0b1022,transparent:true,opacity:.86,depthWrite:false}));back.renderOrder=7;group.add(back);
  const frame=new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(MAG.w,MAG.h)),new T.LineBasicMaterial({color:0x8b93c9}));group.add(frame);
  // leader line from the frame to the plasma point
  const lead=new T.Line(new T.BufferGeometry().setFromPoints([V(-MAG.w/2+.05,-MAG.h/2,0),V(P0[0],P0[1],0).sub(c)]),new T.LineDashedMaterial({color:0x8b93c9,dashSize:.03,gapSize:.02}));lead.computeLineDistances();group.add(lead);
  const L=V(.62,-.5,.6).normalize(),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),L);
  const tin=new T.MeshStandardMaterial({color:0xd8dde2,metalness:.55,roughness:.3,emissive:0x5c6470,emissiveIntensity:.8});
  const target=new T.Mesh(new T.SphereGeometry(1,40,24),tin);target.quaternion.copy(q);group.add(target);
  const next=new T.Mesh(new T.SphereGeometry(1,32,20),tin);group.add(next);
  const pre=beamMat(0xff6a3c,26),preBeam=frustum([L.x*.5,L.y*.5,L.z*.5],[0,0,0],.05,.02,pre);group.add(preBeam.mesh);pre.uniforms.uLen.value=preBeam.len;
  const main=beamMat(0xff4020,26),mainBeam=frustum([L.x*.5,L.y*.5,L.z*.5],[0,0,0],.2,.17,main);group.add(mainBeam.mesh);main.uniforms.uLen.value=mainBeam.len;
  const glow=glowSprite(0xffffff,.4),halo=glowSprite(0xa77bff,.9);group.add(glow,halo);
  const shell=new T.Mesh(new T.SphereGeometry(1,40,24),new T.MeshBasicMaterial({color:0x9a6bff,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,wireframe:true}));group.add(shell);
  const bar=new T.Line(new T.BufferGeometry().setFromPoints([V(-MAG.w/2+.08,-MAG.h/2+.07,0),V(-MAG.w/2+.08+100*MAG.scale,-MAG.h/2+.07,0)]),new T.LineBasicMaterial({color:0xe8eaf6}));group.add(bar);
  for(const o of group.children)o.renderOrder=Math.max(o.renderOrder,8);
  const inside=x=>Math.abs(x)<MAG.w/2-.02;
  return {group,L,update(d,time){
    group.visible=!!d;if(!d)return;const s=MAG.scale,tm=d.t-DROP.mainDelay;
    // the droplet drifts at 70 m/s; place the main-pulse point at the centre of the frame
    const x=tm*PUBLIC.dropletSpeed*s;target.position.set(x,0,0);
    const rp=d.diam/2*s,ra=Math.max(d.thick/2*s,.002);target.scale.set(rp,ra,rp);target.visible=d.target>0&&inside(x);
    const nx=(d.t-DROP.period-DROP.mainDelay)*PUBLIC.dropletSpeed*s;next.position.set(nx,0,0);next.scale.setScalar(PUBLIC.dropletUm/2*s);next.visible=inside(nx);
    preBeam.mesh.position.set(x+L.x*.25,L.y*.25,L.z*.25);
    const preShow=d.t>=0?1-smooth(0,.35,d.t):0;pre.uniforms.uOpacity.value=preShow*.9;pre.uniforms.uTime.value=time;preBeam.mesh.visible=preShow>.01;
    main.uniforms.uOpacity.value=d.main*.85;main.uniforms.uTime.value=time;mainBeam.mesh.visible=d.main>0;
    glow.material.opacity=d.plasma;glow.scale.setScalar(.12+.3*d.plasma);halo.material.opacity=d.euv*.8;halo.scale.setScalar(.3+.6*d.euv);
    const r=tm>0?Math.min(.38,tm*3.2):0;shell.scale.setScalar(Math.max(.001,r));shell.material.opacity=d.euv*.5;
  }};
}
