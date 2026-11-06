import * as T from 'three';
import {PUBLIC,BODY,STACK} from './data.js';
import {mesh,roundedBox,canvasTex} from './geo.js';
import {rigMaterials} from './materials.js';
// Fold test rig (示意, after the Bureau Veritas / Samsung Display test videos): a plinth, two end towers carrying the
// hinge line, clamps that hold each half, and a counter. The phone itself is posed by world.js; the clamps ride on its halves.
export function createRig(){
  const M=rigMaterials(),root=new T.Group(),Y=.62;
  mesh(roundedBox(1.25,.34,2.15,.04),M.base,root,{p:[0,.17,0]});mesh(roundedBox(1.27,.03,2.17,.012),M.dark,root,{p:[0,.345,0]});
  for(const z of [-1,1]){const t=new T.Group();t.position.set(0,0,z*.93);root.add(t);mesh(roundedBox(.2,Y-.25,.12,.02),M.alu,t,{p:[0,.35+(Y-.35)/2-.05,0]});
    const disc=new T.CylinderGeometry(.075,.075,.05,32);disc.rotateX(Math.PI/2);mesh(disc,M.dark,t,{p:[0,Y-.02,-z*.07]});
    mesh(roundedBox(.26,.16,.22,.03),M.accent,t,{p:[0,.44,z*.09]});}
  // counter panel
  let cnt=-1,days=-1;const cv=document.createElement('canvas');cv.width=512;cv.height=192;const ctx=cv.getContext('2d'),tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
  const panel=mesh(new T.PlaneGeometry(.62,.23),new T.MeshBasicMaterial({map:tex}),root,{p:[0,.19,1.077],shadow:false});
  mesh(roundedBox(.68,.27,.02,.01),M.dark,root,{p:[0,.19,1.066]});
  const led=mesh(new T.SphereGeometry(.018,12,8),M.led,root,{p:[.4,.29,1.078]});
  // clamps that follow each half (added by world.js into the half groups, in mm)
  const clamps=[];
  function attach(halves){for(const s of [-1,1]){const g=new T.Group();halves[s].add(g);clamps.push(g);const x=s*(BODY.half*.62),yb=-(PUBLIC.Topen-STACK.tD/2);
    for(const z of [-58,58]){mesh(new T.BoxGeometry(22,2.2,16),M.alu,g,{p:[x,yb-1.2-BODY.cam.h,z]});mesh(new T.BoxGeometry(22,1.2,16),M.rubber,g,{p:[x,yb-.6-BODY.cam.h*.0,z]});}
    mesh(new T.BoxGeometry(6,3,132),M.alu,g,{p:[x,yb-3.6-BODY.cam.h,0]});}}
  function draw(c,d){ctx.fillStyle='#0b1210';ctx.fillRect(0,0,512,192);ctx.fillStyle='#7cf0c0';ctx.font='600 30px monospace';ctx.fillText('FOLD CYCLES',24,44);ctx.font='700 76px monospace';ctx.fillText(c.toLocaleString('en-US').padStart(7,' '),24,128);
    ctx.font='24px monospace';ctx.fillStyle='#9fc9b7';ctx.fillText(`DAY ${d.toFixed(1)} / ${PUBLIC.foldDays}   ${PUBLIC.foldTempC} °C`,24,172);tex.needsUpdate=true;}
  function update(alpha,count,show){root.visible=true;for(const c of clamps)c.visible=true;const d=Math.min(PUBLIC.foldDays,count/(PUBLIC.folds/PUBLIC.foldDays));
    if(count!==cnt||Math.abs(d-days)>.05){cnt=count;days=d;draw(count,d);}led.material.emissiveIntensity=count>0&&count<PUBLIC.folds?1.2+Math.sin(count)*.4:.3;}
  function hide(){for(const c of clamps)c.visible=false;}
  draw(0,0);
  return {root,update,attach,hide,panel};
}
