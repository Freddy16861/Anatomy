import * as T from 'three';
import {STAGES,PUMP,COND,DIL,SHIELD,PKG,CHIP,FRAME,ATTEN,AMP,nth,clamp,lerp} from './data.js';
import {tempColor} from './model.js';
const V=(...p)=>new T.Vector3(...p);

// A polyline sampled by arc length.
export function polyline(pts){
  const P=pts.map(p=>p.isVector3?p:V(...p)),acc=[0];for(let i=1;i<P.length;i++)acc.push(acc[i-1]+P[i].distanceTo(P[i-1]));
  const len=acc.at(-1);
  return {pts:P,len,acc,at(u,out=new T.Vector3()){const s=clamp(u)*len;let i=1;while(i<acc.length-1&&acc[i]<s)i++;const k=(s-acc[i-1])/Math.max(1e-9,acc[i]-acc[i-1]);return out.lerpVectors(P[i-1],P[i],k);}};
}
// Temperature at a height inside the chandelier (log-interpolated between plates; above the top plate it is room temperature).
export function tempAtY(y,temps){
  if(y>=STAGES[0].y)return temps[0];const n=STAGES.length;if(y<=STAGES[n-1].y)return temps[n-1];
  for(let i=1;i<n;i++)if(y>=STAGES[i].y){const k=(y-STAGES[i].y)/(STAGES[i-1].y-STAGES[i].y);return Math.exp(lerp(Math.log(temps[i]),Math.log(temps[i-1]),k));}
  return temps[n-1];
}
// ³He circuit (unstretched coordinates): pumped out of the still → room-temperature pump → back down the
// condensing line → 4 K condenser → still heat exchanger → continuous and step exchangers → mixing chamber
// (concentrated → dilute phase, where the cooling happens) → back up to the still.
export function heliumLoop(){
  const top=FRAME.dome.y1,C=DIL.chx,P=DIL.steps,M=DIL.mc,St=DIL.still;
  const down=[[-75,top+26,10],[COND.x,top+26,COND.z],[COND.x,top,COND.z],[COND.x,STAGES[2].y-1,COND.z],[COND.x,STAGES[3].y-1,COND.z],[St.r+.3,St.y1-1,1]];
  const helix=[];for(let k=0;k<=C.turns*12;k++){const a=k/12*Math.PI*2;helix.push([Math.cos(a)*C.r,C.y1-(C.y1-C.y0)*k/(C.turns*12),Math.sin(a)*C.r]);}
  const steps=[[.9,C.y0-.5,0],[.9,P.y1,0],[.9,P.y0,0],[.9,M.y1,0],[1.6,M.y0+2,0]];
  const up=[[-1.6,M.y0+1.4,0],[-.9,M.y1,0],[-.9,P.y0,0],[0,P.y1,0],[0,C.y0,0],[0,St.y0+1,0],[0,103,0]];
  const pumped=[[-St.r,103,0],[PUMP.x,103.5,0],[PUMP.x,top+15,0],[PUMP.x-30,top+21,0],[-75,top+21,0],[-75,top+26,10]];
  return polyline([...down,...helix,...steps,...up,...pumped]);
}

// Signal routes: down one drive line to the chip, down a readout-in line, back up a readout-out line via its IMPA and HEMT.
export function signalRoutes(fridge){
  const pick=t=>fridge.lines.find(l=>l.type===t&&l.cluster===1),xy=pick('xy'),ri=pick('roIn'),ro=pick('roOut'),y5=STAGES[5].y-STAGES[5].t,chipY=PKG.y+PKG.t/2+CHIP.t;
  const down=l=>[[l.x,FRAME.top+6,l.z],[l.x,FRAME.dome.y1+7,l.z],[l.x,y5-6.5,l.z],[l.x*.5,y5-11,l.z*.5],[Math.cos(Math.atan2(l.z,l.x))*4.6,SHIELD.y1,Math.sin(Math.atan2(l.z,l.x))*4.6],[Math.cos(Math.atan2(l.z,l.x))*2.6,PKG.y+.6,Math.sin(Math.atan2(l.z,l.x))*2.6],[.2,chipY+.03,.2]];
  const h=fridge.amps.hemt[0],im=fridge.amps.impa[0];
  // back up the output line, with detours through the IMPA on the mixing-chamber plate and the HEMT on the 4 K plate
  const outPts=[...down(ro)].reverse(),mxY=STAGES[5].y,k4Y=STAGES[2].y,route=[];
  for(let i=0;i<outPts.length;i++){route.push(outPts[i]);if(outPts[i][1]<mxY&&outPts[i+1]&&outPts[i+1][1]>mxY){route.push([ro.x,mxY+.6,ro.z],[im.x,mxY+.6,im.z],[ro.x,mxY+1.4,ro.z]);}
    if(outPts[i][1]<k4Y&&outPts[i+1]&&outPts[i+1][1]>k4Y){route.push([ro.x,k4Y+.8,ro.z],[h.x,k4Y+.8,h.z],[ro.x,k4Y+1.8,ro.z]);}}
  return {drive:polyline(down(xy)),roIn:polyline(down(ri)),roOut:polyline(route),lines:{xy,ri,ro},hemtY:k4Y,impaY:mxY};
}

export function createFlow(fridge){
  const group=new T.Group();
  // helium particles
  const loop=heliumLoop(),nHe=Math.round(loop.len*.9),he=new T.InstancedMesh(new T.SphereGeometry(.7,8,6),new T.MeshBasicMaterial({toneMapped:false}),nHe);he.frustumCulled=false;group.add(he);
  // signal packets: a bright head of 5 beads, plus thermal-noise photons riding with it
  const R=signalRoutes(fridge),NB=5,NN=40;
  // drawn over the wiring (no depth test): the chosen line sits behind two outer rings of cables
  const beads=new T.InstancedMesh(new T.SphereGeometry(.5,10,8),new T.MeshBasicMaterial({toneMapped:false,depthTest:false,fog:false}),NB*2),noise=new T.InstancedMesh(new T.SphereGeometry(.22,6,5),new T.MeshBasicMaterial({color:0xff6a3d,toneMapped:false,depthTest:false,fog:false}),NN);
  for(const m of [beads,noise]){m.frustumCulled=false;m.renderOrder=5;group.add(m);}
  // the three lines in use, drawn as faint glowing tubes so the route can be followed through the wiring
  const routeMat=hex=>new T.MeshBasicMaterial({color:hex,transparent:true,opacity:.35,depthWrite:false,depthTest:false,toneMapped:false,fog:false});
  const tubes=[[R.drive,0x9be8ff],[R.roIn,0xffd166],[R.roOut,0xffd166]].map(([r,hex])=>{const t=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(r.pts,false,'catmullrom',0),Math.max(64,r.pts.length*24),.5,8,false),routeMat(hex));t.renderOrder=3;group.add(t);return t;});
  const tmp=new T.Object3D(),pos=new T.Vector3(),col=new T.Color();
  const hide=(m,n)=>{tmp.scale.setScalar(0);tmp.updateMatrix();for(let i=0;i<n;i++)m.setMatrixAt(i,tmp.matrix);m.instanceMatrix.needsUpdate=true;};
  // attenuation (dB) already passed at height y on a line of the given type, and noise photons there
  const passed=(type,y)=>{let dB=0;for(let i=1;i<STAGES.length;i++)if(y<STAGES[i].y-STAGES[i].t-2.2)dB+=ATTEN[type][i-1];return dB;};
  function noiseAt(chain,y){let n=chain.steps[0].n;for(let i=1;i<STAGES.length;i++)if(y<STAGES[i].y-STAGES[i].t-2.2)n=chain.steps[i].n;return n;}
  function update({mode,pose,time,temps}){
    const heOn=mode==='cooldown'&&pose.cool?.circulating,sigOn=mode==='signal';he.visible=!!heOn;beads.visible=noise.visible=sigOn;
    tubes.forEach((t,i)=>{t.visible=sigOn;if(sigOn){const S=pose.signal,act=i===0?S.drive>0&&S.drive<1:i===1?S.down>0&&S.down<1:S.up>0&&S.up<1;t.material.opacity=act?.7:.18;}});
    if(heOn){const speed=6*(pose.flowRate??.54)/.54;for(let i=0;i<nHe;i++){const u=((time*speed/loop.len)+i/nHe)%1;loop.at(u,pos);tmp.position.copy(pos);tmp.scale.setScalar(pos.y>STAGES[0].y?1.6:1);tmp.updateMatrix();he.setMatrixAt(i,tmp.matrix);he.setColorAt(i,tempColor(tempAtY(pos.y,temps)).multiplyScalar(2.6));}
      he.instanceMatrix.needsUpdate=true;he.instanceColor.needsUpdate=true;}
    if(sigOn){const S=pose.signal,chain=S.chain;let k=0;
      const head=(route,u,size,hex)=>{for(let b=0;b<NB;b++){route.at(clamp(u-b*.004),pos);tmp.position.copy(pos);tmp.scale.setScalar(1.6*size*(1-b*.15));tmp.updateMatrix();beads.setMatrixAt(k,tmp.matrix);beads.setColorAt(k++,col.setHex(hex));}};
      let nPh=0,center=null;
      if(S.drive>0&&S.drive<1){R.drive.at(S.drive,pos);const y=pos.y,dB=passed('xy',y);head(R.drive,S.drive,lerp(4,1.2,clamp(dB/60)),0x9be8ff);nPh=noiseAt(chain,y);center=pos.clone();}
      else if(S.down>0&&S.down<1){R.roIn.at(S.down,pos);head(R.roIn,S.down,1.4,0xffd166);center=pos.clone();nPh=noiseAt(chain,pos.y);}
      else if(S.up>0&&S.up<1){R.roOut.at(S.up,pos);const y=pos.y,g=(y>R.impaY+1?AMP.impa.gain:0)+(y>R.hemtY+1.5?AMP.hemt.gain:0);head(R.roOut,S.up,lerp(1,4.2,g/60),0xffd166);center=pos.clone();nPh=0;}
      while(k<NB*2){tmp.scale.setScalar(0);tmp.updateMatrix();beads.setMatrixAt(k++,tmp.matrix);}
      beads.instanceMatrix.needsUpdate=true;if(beads.instanceColor)beads.instanceColor.needsUpdate=true;
      // noise photons: drawn count grows with log(n); they jitter around the pulse
      const shown=center?Math.min(NN,Math.round(Math.max(0,Math.log10(1+nPh)*13))):0;
      for(let i=0;i<NN;i++){if(i<shown){const a=i*2.399+time*3,r=1.2+(i%5)*.5;tmp.position.set(center.x+Math.cos(a)*r,center.y+((i*37)%11-5)*.5,center.z+Math.sin(a)*r);tmp.scale.setScalar(1);}else tmp.scale.setScalar(0);tmp.updateMatrix();noise.setMatrixAt(i,tmp.matrix);}
      noise.instanceMatrix.needsUpdate=true;}
  }
  hide(beads,NB*2);hide(noise,NN);
  return {group,update,routes:R,loop,counts:{helium:nHe,beads:NB*2,noise:NN}};
}
