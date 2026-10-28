import { tr } from './i18n.js';
import * as T from 'three';
import {createWorld} from './world.js';
import {clamp,lerp,PUBLIC,larmor,encodeKHz,fieldAxial} from './data.js';
const $=id=>document.getElementById(id);

// Scroll narrative: each <section data-step> maps its scroll progress onto one mode's progress range.
// It uses its own renderer and world, and renders only while the story is on screen.
export const STEPS=[
  {mode:'scan',from:.02,to:.36,read:s=>tr(`检查床位移 {0} m · 头在磁场中心`,s.slide.toFixed(2))},
  {mode:'magnet',from:.1,to:.96,read:()=>tr(`{0} T · 磁体 {1} kg · 液氦 4.2 K`,PUBLIC.B0,PUBLIC.magnetKg.toLocaleString())},
  {mode:'coils',from:.12,to:.6,read:()=>tr(`45 mT/m · 10 cm 内相差 {0} kHz`,Math.round(encodeKHz(.1)))},
  {mode:'spin',from:.12,to:.98,read:s=>tr(`{0} MHz · Mz {1} · Mxy {2}`,larmor().toFixed(1),s.mz.toFixed(2),s.mxy.toFixed(2))},
  {mode:'kspace',from:.4,to:1,read:s=>tr(`k 空间 {0} / 128 行`,s.rows)},
  {mode:'safety',from:.44,to:.8,read:s=>tr(`钢瓶处 {0} mT · 吸力 {1} 倍体重`,fieldAxial(s.cylZ).toFixed(1),(s.pull/49.05).toFixed(1))}
];
export function stepProgress(rect,vh){return clamp((vh*.62-rect.top)/Math.max(1,rect.height));}

export function initStory(reduced){
  const canvas=$('story-canvas');if(!canvas)return;
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){$('story-cap').lastChild.textContent=tr('当前浏览器无法启动三维图形');return;}
  const W=createWorld(renderer),camera=new T.PerspectiveCamera(30,1,.005,400),sections=[...document.querySelectorAll('[data-step]')];
  let on=false,raf=0,cur=-1,camFrom=null,camT=1;const t0=performance.now();
  const target=new T.Vector3(),pos=new T.Vector3();
  function size(){const b=canvas.getBoundingClientRect();if(!b.width)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;}
  function want(){const vh=innerHeight;let i=0;sections.forEach((s,k)=>{const r=s.getBoundingClientRect();if(r.top<vh*.62)i=k;});
    const r=sections[i].getBoundingClientRect(),u=reduced.matches?1:stepProgress(r,vh),st=STEPS[i];return {i,st,p:lerp(st.from,st.to,u)};}
  function frame(){raf=0;if(!on)return;
    const {i,st,p}=want();
    if(i!==cur){cur=i;sections.forEach((s,k)=>s.classList.toggle('on',k===i));camFrom={t:target.clone(),p:pos.clone(),ok:i>0&&STEPS[i-1].mode===st.mode};camT=reduced.matches?1:0;}
    const s=W.apply(st.mode,p,{time:reduced.matches?0:(performance.now()-t0)/1000}),f=W.frame(st.mode,s);
    const h=f.h*Math.max(1,1.05/camera.aspect),d0=f.dir?f.dir.clone():new T.Vector3(...W.dirFor(st.mode,'iso')).normalize(),end=f.target.clone().add(d0.multiplyScalar(f.h*2.25));
    camT=Math.min(1,camT+.06);const e=camT*camT*(3-2*camT);
    if(camFrom?.ok){target.lerpVectors(camFrom.t,f.target,e);pos.lerpVectors(camFrom.p,end,e);}else{target.copy(f.target);pos.copy(end);}
    camera.position.copy(pos);camera.lookAt(target);const d=pos.distanceTo(target);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(1e-3,d/60);camera.far=d*40+20;camera.updateProjectionMatrix();
    renderer.render(W.scene,camera);$('story-read').textContent=st.read(s);$('story-cap-title').textContent=sections[i].querySelector('h3').textContent;
    // precession, RF and the sound rings keep moving while the story is on screen
    if(!raf&&!reduced.matches)raf=requestAnimationFrame(frame);
  }
  const request=()=>{if(on&&!raf)raf=requestAnimationFrame(frame);};
  addEventListener('scroll',request,{passive:true});new ResizeObserver(()=>{size();request();}).observe(canvas);
  new IntersectionObserver(([e])=>{on=e.isIntersecting;if(on){size();request();}else{cancelAnimationFrame(raf);raf=0;}}).observe($('story'));
  sections.forEach((s,i)=>s.querySelector('button')?.addEventListener('click',()=>{const st=STEPS[i];window.mri?.set(st.mode,st.to);document.querySelector('.lab').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});}));
  window.mriStory={state:()=>({on,step:cur,...(cur>=0?{mode:STEPS[cur].mode}:{})}),render:()=>{size();on=true;frame();}};
}
