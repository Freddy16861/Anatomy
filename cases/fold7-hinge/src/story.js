import { tr } from './i18n.js';
import * as T from 'three';
import {createWorld} from './world.js';
import {clamp,lerp,PUBLIC,flexState,armSlide,DEG,wingPose} from './data.js';
const $=id=>document.getElementById(id);

// Scroll narrative: each <section data-step> maps its scroll progress onto one mode's progress range.
// It uses its own renderer and world, and renders only while the story is on screen.
export const STEPS=[
  {mode:'fold',from:.02,to:.42,read:s=>tr(`开合 {0}° · 合上 8.9 mm`,Math.round(s.alpha))},
  {mode:'teardown',from:.1,to:.96,read:()=>tr(`{0} g · 展开 {1} mm`,PUBLIC.mass,PUBLIC.Topen)},
  {mode:'drop',from:.14,to:.6,read:s=>tr(`底部半径 {0} mm · 间隙 {1} mm`,Number.isFinite(s.Rmin)?s.Rmin.toFixed(2):'∞',s.gap.toFixed(2))},
  {mode:'mechanism',from:.12,to:.98,read:s=>tr(`滑块 {0} mm · 翼板 {1}°`,armSlide(s.alpha).u.toFixed(2),(wingPose(s.alpha).a/DEG).toFixed(1))},
  {mode:'hover',from:.3,to:.62,read:s=>tr(`{0}° · {1}`,Math.round(s.alpha),s.hold?tr('停住'):tr('被吸走'))},
  {mode:'life',from:.2,to:.9,read:s=>tr(`{0} 次`,s.count.toLocaleString())}
];
export function stepProgress(rect,vh){return clamp((vh*.62-rect.top)/Math.max(1,rect.height));}

export function initStory(reduced){
  const canvas=$('story-canvas');if(!canvas)return;
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){$('story-cap').lastChild.textContent=tr('当前浏览器无法启动三维图形');return;}
  const W=createWorld(renderer),camera=new T.PerspectiveCamera(30,1,.002,200),sections=[...document.querySelectorAll('[data-step]')];W.rig.attach(W.ph.halves);
  let on=false,raf=0,cur=-1,camFrom=null,camT=1;const t0=performance.now();
  const target=new T.Vector3(),pos=new T.Vector3();
  function size(){const b=canvas.getBoundingClientRect();if(!b.width)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;}
  function want(){const vh=innerHeight;let i=0;sections.forEach((s,k)=>{const r=s.getBoundingClientRect();if(r.top<vh*.62)i=k;});
    const r=sections[i].getBoundingClientRect(),u=reduced.matches?1:stepProgress(r,vh),st=STEPS[i];return {i,st,p:lerp(st.from,st.to,u)};}
  function frame(){raf=0;if(!on)return;
    const {i,st,p}=want();
    if(i!==cur){cur=i;sections.forEach((s,k)=>s.classList.toggle('on',k===i));camFrom={t:target.clone(),p:pos.clone(),ok:false};camT=1;}
    const s=W.apply(st.mode,p,{time:(performance.now()-t0)/1000}),f=W.frame(st.mode,s);
    const h=f.h*Math.max(1,1.05/camera.aspect),d0=f.dir?f.dir.clone():new T.Vector3(...W.dirFor(st.mode,'iso')).normalize(),end=f.target.clone().add(d0.multiplyScalar(f.h*2.25));
    target.copy(f.target);pos.copy(end);
    camera.position.copy(pos);camera.lookAt(target);const d=pos.distanceTo(target);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(5e-4,d/14);camera.far=d*8+8;camera.updateProjectionMatrix();
    renderer.render(W.scene,camera);$('story-read').textContent=st.read(s);$('story-cap-title').textContent=sections[i].querySelector('h3').textContent;
  }
  const request=()=>{if(on&&!raf)raf=requestAnimationFrame(frame);};
  addEventListener('scroll',request,{passive:true});new ResizeObserver(()=>{size();request();}).observe(canvas);
  new IntersectionObserver(([e])=>{on=e.isIntersecting;if(on){size();request();}else{cancelAnimationFrame(raf);raf=0;}}).observe($('story'));
  sections.forEach((s,i)=>s.querySelector('button')?.addEventListener('click',()=>{const st=STEPS[i];window.fold?.set(st.mode,st.to);document.querySelector('.lab').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});}));
  window.foldStory={state:()=>({on,step:cur,...(cur>=0?{mode:STEPS[cur].mode}:{})}),render:()=>{size();on=true;frame();}};
}
