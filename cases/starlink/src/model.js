import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {SPEC,EXPLODE,WING_EXPLODE,wingAngles} from './data.js';
const V=(...p)=>new T.Vector3(...p);
const Y=V(0,1,0);

// Builds the V2 mini–style satellite in metres. -y faces Earth, +x/-x carry the solar wings.
export function createSatellite(){
  const root=new T.Group(),systems={},pickable=[],homes={},labels={};
  let seed=7;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};
  for(const k of ['bus','phased','solar','thruster','laser','gateway']){const g=new T.Group();g.userData.system=k;systems[k]=g;root.add(g);homes[k]=g.position.clone();}
  let parts=0;

  // ---- materials ----
  function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;}
  const cellTex=canvasTex(512,256,(x,w,h)=>{x.fillStyle='#0d1726';x.fillRect(0,0,w,h);const cw=w/16,ch=h/8;for(let i=0;i<16;i++)for(let j=0;j<8;j++){const v=20+rand()*14;x.fillStyle=`rgb(${v},${v+18},${v+52})`;x.fillRect(i*cw+1.5,j*ch+1.5,cw-3,ch-3);x.strokeStyle='rgba(150,170,200,.18)';x.beginPath();x.moveTo(i*cw+cw/2,j*ch+2);x.lineTo(i*cw+cw/2,j*ch+ch-2);x.stroke();}});
  const blanketTex=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#c7c3b8';x.fillRect(0,0,w,h);for(let i=0;i<900;i++){const v=150+rand()*80;x.strokeStyle=`rgba(${v},${v},${v-10},.25)`;x.beginPath();const u=rand()*w,y=rand()*h;x.moveTo(u,y);x.bezierCurveTo(u+rand()*40-20,y+rand()*40-20,u+rand()*60-30,y+rand()*60-30,u+rand()*80-40,y+rand()*80-40);x.stroke();}});
  const arrayTex=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#e9ecef';x.fillRect(0,0,w,h);const n=24,s=w/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){x.fillStyle=(i+j)%2?'#d5dade':'#dfe3e6';x.fillRect(i*s+1,j*s+1,s-2,s-2);x.fillStyle='#b8bfc5';x.beginPath();x.arc(i*s+s/2,j*s+s/2,s*.22,0,7);x.fill();}});
  const M={
    cell:new T.MeshStandardMaterial({map:cellTex,color:0xffffff,metalness:.55,roughness:.28,envMapIntensity:1.1}),
    cellBack:new T.MeshStandardMaterial({color:0xd9d6cf,metalness:.1,roughness:.7}),
    frame:new T.MeshStandardMaterial({color:0x9ba3a8,metalness:.85,roughness:.35}),
    blanket:new T.MeshStandardMaterial({map:blanketTex,color:0xffffff,metalness:.35,roughness:.55}),
    dark:new T.MeshStandardMaterial({color:0x23292d,metalness:.5,roughness:.55}),
    array:new T.MeshStandardMaterial({map:arrayTex,color:0xffffff,metalness:.05,roughness:.62}),
    alu:new T.MeshStandardMaterial({color:0xc7cdd1,metalness:.9,roughness:.25}),
    gold:new T.MeshStandardMaterial({color:0xc79a4a,metalness:.95,roughness:.3}),
    glass:new T.MeshStandardMaterial({color:0x1b3550,metalness:.2,roughness:.05,envMapIntensity:1.6}),
    ceramic:new T.MeshStandardMaterial({color:0xe8e4da,metalness:0,roughness:.8}),
    channel:new T.MeshStandardMaterial({color:0x2a2630,metalness:.6,roughness:.4,emissive:0x6a3cff,emissiveIntensity:0})
  };
  const selectable=new Set(Object.values(M));
  function add(parent,geo,mat,p=[0,0,0],sys){const m=new T.Mesh(geo,mat);m.position.set(...p);m.castShadow=m.receiveShadow=true;m.userData.system=sys||parent.userData.system||findSys(parent);parent.add(m);pickable.push(m);parts++;return m;}
  function findSys(o){while(o){if(o.userData.system)return o.userData.system;o=o.parent;}return 'bus';}
  const box=(g,s,p,mat,sys)=>add(g,new T.BoxGeometry(...s),mat,p,sys);
  const cyl=(g,r,h,p,mat,r2=r,seg=32,sys)=>add(g,new T.CylinderGeometry(r,r2,h,seg),mat,p,sys);
  function rod(g,a,b,r,mat){const s=V(...a),e=V(...b),m=cyl(g,r,s.distanceTo(e),s.clone().add(e).multiplyScalar(.5).toArray(),mat,r,10);m.quaternion.setFromUnitVectors(Y,e.sub(s).normalize());return m;}

  // ---- 01 bus: flat chassis with MLI blanket, edge frame, radiator and reaction-wheel covers ----
  const B=SPEC.bus,bus=systems.bus;
  box(bus,[B.x,B.y,B.z],[0,0,0],M.blanket);
  // edge rails
  for(const sx of [-1,1])box(bus,[.06,B.y+.04,B.z+.04],[sx*B.x/2,0,0],M.frame);
  for(const sz of [-1,1])box(bus,[B.x+.04,B.y+.04,.06],[0,0,sz*B.z/2],M.frame);
  // zenith radiator panels (top)
  for(let i=0;i<3;i++)box(bus,[B.x*.86,.025,1.05],[0,B.y/2+.013,-1.3+i*1.3],M.alu);
  // stacking fittings at corners (where satellites rest on each other in the fairing)
  for(const sx of [-1,1])for(const sz of [-1,1]){cyl(bus,.09,B.y+.18,[sx*(B.x/2-.18),0,sz*(B.z/2-.2)],M.frame,.09,16);}
  // star trackers on the +z end
  for(const sx of [-.5,.5]){const st=new T.Group();st.position.set(sx,B.y/2+.12,B.z/2-.25);st.rotation.x=-.5;bus.add(st);box(st,[.16,.16,.2],[0,0,0],M.dark);cyl(st,.06,.14,[0,0,.16],M.dark,.09,20).rotation.x=Math.PI/2;}
  // avionics boxes along the side
  for(let i=0;i<4;i++)box(bus,[.05,.22,.5],[B.x/2+.03,0,-1.4+i*.95],M.dark);

  // ---- 02 phased arrays: four Ku user-link tiles on the Earth face ----
  const ph=systems.phased,tileW=1.12,tileD=1.62;
  const elemGeo=[],backGeo=[];
  for(const [cx,cz] of [[-.66,-.92],[.66,-.92],[-.66,.92],[.66,.92]]){
    box(ph,[tileW,.07,tileD],[cx,-B.y/2-.05,cz],M.array);
    box(ph,[tileW+.06,.03,tileD+.06],[cx,-B.y/2-.02,cz],M.frame);
    // raised hexagonal radiating elements, merged for performance
    for(let i=0;i<9;i++)for(let j=0;j<13;j++){const g=new T.CylinderGeometry(.035,.035,.018,6);g.translate(cx-tileW/2+.08+i*(tileW-.16)/8,-B.y/2-.093,cz-tileD/2+.08+j*(tileD-.16)/12+(i%2)*.03);elemGeo.push(g);}
  }
  const elems=new T.Mesh(mergeGeometries(elemGeo),M.gold);elems.userData.system='phased';ph.add(elems);pickable.push(elems);parts+=elemGeo.length;

  // ---- 06 gateway backhaul: two gimballed parabolic antennas below the bus ----
  const gw=systems.gateway;
  for(const sx of [-.75,.75]){
    const g=new T.Group();g.position.set(sx,-B.y/2-.12,B.z/2-.05);gw.add(g);
    cyl(g,.05,.32,[0,-.16,0],M.frame,.05,12);
    const dish=new T.Group();dish.position.y=-.36;dish.rotation.x=-.5;g.add(dish);
    const prof=[];for(let i=0;i<=16;i++){const r=i/16*.34;prof.push(new T.Vector2(r,r*r*.9));}
    add(dish,new T.LatheGeometry(prof,40),M.ceramic,[0,-.12,0]).rotation.x=Math.PI;
    rod(dish,[0,-.12,0],[0,-.42,0],.012,M.frame);
    cyl(dish,.035,.06,[0,-.44,0],M.dark,.035,12);
  }

  // ---- 04 thruster on the -z end: annular Hall channel with ceramic walls ----
  const th=systems.thruster,thr=new T.Group();thr.position.set(0,-.02,-B.z/2-.02);th.add(thr);
  box(thr,[.62,.32,.18],[0,0,-.06],M.dark);
  const body=cyl(thr,.17,.2,[0,0,-.24],M.alu,.19,40);body.rotation.x=Math.PI/2;
  const ring=add(thr,new T.TorusGeometry(.11,.035,16,48),M.ceramic,[0,0,-.345]);
  const channel=add(thr,new T.RingGeometry(.075,.145,48),M.channel,[0,0,-.348]);channel.rotation.y=Math.PI;
  cyl(thr,.04,.03,[0,0,-.35],M.frame,.04,20).rotation.x=Math.PI/2;
  // hollow cathode beside the channel
  const cath=cyl(thr,.025,.16,[.23,0,-.3],M.frame,.025,12);cath.rotation.x=Math.PI/2;
  // argon tank (inside the bus, shown on the end)
  const tank=add(thr,new T.CapsuleGeometry(.12,.3,8,20),M.frame,[-.22,0,.02]);tank.rotation.z=Math.PI/2;
  // plume: additive cone, intensity driven from main
  const plumeMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{opacity:{value:0},color:{value:new T.Color(0x9a78ff)}},
    vertexShader:'varying vec2 vUv;varying vec3 n;varying vec3 v;void main(){vUv=uv;n=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);v=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform float opacity;uniform vec3 color;varying vec2 vUv;varying vec3 n;varying vec3 v;void main(){float along=pow(vUv.y,2.2);float edge=pow(abs(dot(normalize(n),normalize(v))),1.5);gl_FragColor=vec4(color*(1.+along),along*edge*opacity);}'});
  const plumeGeo=new T.CylinderGeometry(.13,.55,2.4,40,1,true);plumeGeo.translate(0,-1.2,0);
  const plume=new T.Mesh(plumeGeo,plumeMat);plume.rotation.x=Math.PI/2;plume.position.z=-.35;thr.add(plume);

  // ---- 05 laser terminals: three domed optical heads on the zenith face ----
  const ls=systems.laser,heads=[];
  for(const [x,z,yaw] of [[-.85,1.55,.6],[.85,1.55,-.6],[0,-1.55,Math.PI]]){
    const g=new T.Group();g.position.set(x,B.y/2,z);g.rotation.y=yaw;ls.add(g);
    cyl(g,.2,.12,[0,.06,0],M.dark,.22,28);
    const fork=new T.Group();fork.position.y=.12;g.add(fork);
    for(const s of [-1,1])box(fork,[.04,.3,.14],[s*.16,.15,0],M.alu);
    const head=new T.Group();head.position.y=.24;fork.add(head);heads.push(head);
    add(head,new T.SphereGeometry(.14,28,18),M.alu);
    const lens=cyl(head,.085,.06,[0,0,.13],M.glass,.1,28);lens.rotation.x=Math.PI/2;
    cyl(head,.012,.32,[0,0,0],M.frame,.012,8).rotation.z=Math.PI/2;
  }

  // ---- 03 solar wings: yoke + accordion panels, each wing rotates about its x axis (sun tracking) ----
  const so=systems.solar,wings=[],n=SPEC.panels,pl=SPEC.wingLength/n,pw=SPEC.wingWidth;
  const panelGeo=new T.BoxGeometry(pl-.04,.035,pw);
  for(const side of [1,-1]){
    const wing=new T.Group();wing.position.set(side*(B.x/2+.05),0,0);wing.userData.side=side;so.add(wing);
    // solar array drive + yoke
    const drive=cyl(wing,.12,.16,[side*.08,0,0],M.dark,.12,20);drive.rotation.z=Math.PI/2;
    const track=new T.Group();wing.add(track);
    rod(track,[side*.16,0,0],[side*.95,0,-.9],.03,M.frame);rod(track,[side*.16,0,0],[side*.95,0,.9],.03,M.frame);
    box(track,[.05,.05,pw*.9],[side*.95,0,0],M.frame);
    let parent=track,first=null;const chain=[];
    for(let k=0;k<n;k++){
      const hinge=new T.Group();hinge.position.set(k===0?side*.98:side*pl/2,k===0?0:(k%2?.02:-.02),0);parent.add(hinge);
      const panel=new T.Group();panel.position.x=side*pl/2;hinge.add(panel);
      const face=add(panel,panelGeo,M.cell,[0,0,0],'solar');
      const back=add(panel,new T.PlaneGeometry(pl-.06,pw-.02),M.cellBack,[0,-.019,0],'solar');back.rotation.x=Math.PI/2;
      // panel frame stiffeners
      box(panel,[pl-.04,.04,.04],[0,-.01,pw/2],M.frame,'solar');box(panel,[pl-.04,.04,.04],[0,-.01,-pw/2],M.frame,'solar');
      chain.push(hinge);parent=panel;if(!first)first=hinge;
    }
    wings.push({wing,track,chain,side});
  }

  // ---- materials for selection highlight ----
  const highlight=new Map();for(const m of selectable){const h=m.clone();h.emissive=new T.Color(0x3a5c7a);h.emissiveIntensity=(m===M.channel?0:.55);highlight.set(m,h);}
  const original=new Map();pickable.forEach(o=>original.set(o,o.material));
  let selected=null;
  function select(key){selected=key;for(const o of pickable){const base=original.get(o);o.material=(key&&o.userData.system===key&&highlight.has(base))?highlight.get(base):base;}}

  // Applies a pose from data.sample. `sunTrack` rotates wings toward the sun; `t` drives the plume shimmer.
  function update(pose,t=0,thrust=0){
    const angles=wingAngles(pose.deploy);
    for(const w of wings){w.chain.forEach((h,k)=>h.rotation.z=w.side*angles[k]);w.track.rotation.x=pose.track*.42;}
    for(const k of Object.keys(systems)){const o=EXPLODE[k];systems[k].position.set(o[0]*pose.explode,o[1]*pose.explode,o[2]*pose.explode);}
    for(const w of wings)w.wing.position.x=w.side*(B.x/2+.05+WING_EXPLODE*pose.explode*.35);
    heads.forEach((h,i)=>{h.rotation.x=-.3+.15*Math.sin(t*.6+i);});
    const glow=thrust*(.85+.15*Math.sin(t*23));plumeMat.uniforms.opacity.value=.9*glow;M.channel.emissiveIntensity=2.2*thrust;highlight.get(M.channel).emissiveIntensity=2.2*thrust;plume.visible=thrust>.01;
  }
  // world-space anchors for HTML labels
  const anchors={bus:V(B.x/2,B.y/2,0),phased:V(-.66,-B.y/2-.1,-.92),solar:V(7.5,0,0),thruster:V(0,0,-B.z/2-.35),laser:V(.85,B.y/2+.38,1.55),gateway:V(.75,-B.y/2-.6,B.z/2)};
  function anchor(key,out=new T.Vector3()){root.updateMatrixWorld(true);if(key==='solar')return wings[0].wing.localToWorld(out.set(4.5,0,0));return systems[key].localToWorld(out.copy(anchors[key]));}
  return {root,systems,pickable,update,select,anchor,stats:{parts,wings:wings.length,panels:n*wings.length,lasers:heads.length},get selected(){return selected;}};
}

// Small stylised satellite used in the constellation / signal scenes (scale set by caller).
export function createMiniSat(color=0xdfe6ea){
  const g=new T.Group(),m=new T.MeshStandardMaterial({color,metalness:.6,roughness:.35}),c=new T.MeshStandardMaterial({color:0x1c3256,metalness:.5,roughness:.3,emissive:0x0b1830});
  g.add(new T.Mesh(new T.BoxGeometry(.27,.05,.41),m));
  for(const s of [-1,1]){const w=new T.Mesh(new T.BoxGeometry(1.28,.01,.41),c);w.position.x=s*.8;g.add(w);}
  return g;
}
