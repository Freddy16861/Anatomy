import { tr } from './i18n.js';
import * as T from 'three';
import {createWorld} from './world.js';
import {clamp,lerp,PUBLIC,PARAMS,BATTERY,len,sub,radarEye} from './data.js';
const $=id=>document.getElementById(id);
const f1=v=>v.toFixed(1);

// Scroll narrative: each <section data-step> maps its scroll progress onto one mode's progress range.
// It uses its own renderer and world, and renders only while the story is on screen.
export const STEPS=[
  {mode:'battery',from:.04,to:.95,read:()=>tr(`{0} 辆发射车 · 1 部雷达`,BATTERY.launchers.length)},
  {mode:'emplace',from:.36,to:.74,read:s=>tr(`天线 {0}° · 发射架 {1}°`,f1(s.tilt),f1(s.elev))},
  {mode:'radar',from:.1,to:.9,read:()=>tr(`{0}+ 个单元 · C 波段`,PUBLIC.radarElements.toLocaleString())},
  {mode:'missile',from:.2,to:.95,read:()=>tr(`{0} 个姿控发动机`,PUBLIC.cri.acm)},
  {mode:'engage',from:.02,to:1,read:s=>s.boom>0?tr(`命中 · {0} 高`,s.sim.altKm<1?`${Math.round(s.sim.altKm*1000)} m`:`${f1(s.sim.altKm)} km`):tr(`目标 {0} km`,f1(len(sub(s.target.p,radarEye()))/1000))},
  {mode:'dhahran',from:.1,to:1,read:s=>tr(`{0} 小时 → 偏 {1} m`,Math.round(s.hours),Math.round(s.shift))}
];
export function stepProgress(rect,vh){return clamp((vh*.62-rect.top)/Math.max(1,rect.height));}

export function initStory(reduced){
  const canvas=$('story-canvas');if(!canvas)return;
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',logarithmicDepthBuffer:true});}catch(e){$('story-cap').lastChild.textContent=tr('当前浏览器无法启动三维图形');return;}
  let W=null;const camera=new T.PerspectiveCamera(30,1,.05,800000),sections=[...document.querySelectorAll('[data-step]')];
  let on=false,raf=0,cur=-1,camFrom=null,camT=1;const t0=performance.now();
  const target=new T.Vector3(),pos=new T.Vector3();
  function size(){const b=canvas.getBoundingClientRect();if(!b.width)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;}
  function want(){const vh=innerHeight;let i=0;sections.forEach((s,k)=>{const r=s.getBoundingClientRect();if(r.top<vh*.62)i=k;});
    const r=sections[i].getBoundingClientRect(),u=reduced.matches?1:stepProgress(r,vh),st=STEPS[i];return {i,st,p:lerp(st.from,st.to,u)};}
  function frame(){raf=0;if(!on)return;if(!W)W=createWorld(renderer);
    const {i,st,p}=want();
    if(i!==cur){cur=i;sections.forEach((s,k)=>s.classList.toggle('on',k===i));camFrom={t:target.clone(),p:pos.clone(),ok:false};camT=1;}
    const s=W.apply(st.mode,p,{params:PARAMS,time:reduced.matches?0:(performance.now()-t0)/1000}),f=W.frame(st.mode,s);
    const h=f.h*Math.max(1,1.05/camera.aspect),d0=f.dir?f.dir.clone():new T.Vector3(...W.dirFor(st.mode,'iso')).normalize(),end=f.target.clone().add(d0.multiplyScalar(f.h*2.25));
    target.copy(f.target);pos.copy(end);
    camera.position.copy(pos);camera.lookAt(target);const d=pos.distanceTo(target);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(.02,d/400);camera.far=Math.max(5000,d*60+2500000);camera.updateProjectionMatrix();
    W.scene.fog.near=Math.max(1500,d*2);W.scene.fog.far=Math.max(45000,d*9);
    renderer.render(W.scene,camera);$('story-read').textContent=st.read(s);$('story-cap-title').textContent=sections[i].querySelector('h3').textContent;
    if(!raf&&!reduced.matches)raf=requestAnimationFrame(frame);
  }
  const request=()=>{if(on&&!raf)raf=requestAnimationFrame(frame);};
  addEventListener('scroll',request,{passive:true});new ResizeObserver(()=>{size();request();}).observe(canvas);
  new IntersectionObserver(([e])=>{on=e.isIntersecting;if(on){size();request();}else{cancelAnimationFrame(raf);raf=0;}}).observe($('story'));
  sections.forEach((s,i)=>s.querySelector('button')?.addEventListener('click',()=>{const st=STEPS[i];window.patriot?.set(st.mode,st.to);document.querySelector('.lab').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});}));
  window.patriotStory={state:()=>({on,step:cur,...(cur>=0?{mode:STEPS[cur].mode}:{})}),render:()=>{size();on=true;frame();}};
}
