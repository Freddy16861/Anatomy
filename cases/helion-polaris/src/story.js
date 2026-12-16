import { tr } from './i18n.js';
import * as T from 'three';
import {createWorld} from './world.js';
import {clamp,lerp,PUBLIC,PARAMS,CAP_COUNT} from './data.js';
const $=id=>document.getElementById(id);
const f1=v=>v.toFixed(1);
// Scroll narrative: each <section data-step> maps its scroll progress onto one mode's progress range.
// It uses its own renderer and world, and renders only while the story is on screen.
export const STEPS=[
  {mode:'machine',from:0,to:.14,read:()=>tr('{0} 米 · 两端对称',PUBLIC.length)},
  {mode:'pulse',from:.07,to:.17,read:s=>tr('磁场 {0} T',f1(s.plasma.B))},
  {mode:'pulse',from:.17,to:.45,read:s=>s.plasma.v>20?`${Math.round(s.plasma.v)} km/s`:tr('撞在一起 · {0} keV',f1(s.plasma.Ti))},
  {mode:'pulse',from:.46,to:.75,read:s=>`${f1(s.plasma.B)} T · ${f1(s.plasma.Ti)} keV`},
  {mode:'recover',from:.4,to:1,read:s=>tr('电容 {0} MJ',f1(s.energy.bank))},
  {mode:'site',from:.02,to:.95,read:()=>tr('{0} 只电容',CAP_COUNT.toLocaleString())}
];
export function stepProgress(rect,vh){return clamp((vh*.62-rect.top)/Math.max(1,rect.height));}
export function initStory(reduced){
  const canvas=$('story-canvas');if(!canvas)return;
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){$('story-cap').lastChild.textContent=tr('当前浏览器无法启动三维图形');return;}
  let W=null;const camera=new T.PerspectiveCamera(26,1,.05,900),sections=[...document.querySelectorAll('[data-step]')];let on=false,raf=0,cur=-1;const t0=performance.now();
  function size(){const b=canvas.getBoundingClientRect();if(!b.width)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;}
  function want(){const vh=innerHeight;let i=0;sections.forEach((s,k)=>{if(s.getBoundingClientRect().top<vh*.62)i=k;});const u=reduced.matches?1:stepProgress(sections[i].getBoundingClientRect(),vh),st=STEPS[i];return {i,st,p:lerp(st.from,st.to,u)};}
  function frame(){raf=0;if(!on)return;if(!W)W=createWorld(renderer);const {i,st,p}=want();if(i!==cur){cur=i;sections.forEach((s,k)=>s.classList.toggle('on',k===i));}
    const s=W.apply(st.mode,p,{params:PARAMS,time:reduced.matches?1:(performance.now()-t0)/1000}),f=W.frame(st.mode,s);
    camera.position.copy(f.target).addScaledVector(f.dir,f.h*2.25);camera.lookAt(f.target);camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(1,1.45/camera.aspect)/4.5));const d=f.h*2.25;camera.near=Math.max(.03,d/200);camera.far=Math.max(400,d*12);camera.updateProjectionMatrix();
    renderer.render(W.scene,camera);$('story-read').textContent=st.read(s);$('story-cap-title').textContent=sections[i].querySelector('h3').textContent;
    if(!raf&&!reduced.matches)raf=requestAnimationFrame(frame);}
  const request=()=>{if(on&&!raf)raf=requestAnimationFrame(frame);};
  addEventListener('scroll',request,{passive:true});new ResizeObserver(()=>{size();request();}).observe(canvas);
  new IntersectionObserver(([e])=>{on=e.isIntersecting;if(on){size();request();}else{cancelAnimationFrame(raf);raf=0;}}).observe($('story'));
  sections.forEach((s,i)=>s.querySelector('button')?.addEventListener('click',()=>{const st=STEPS[i];window.helion?.set(st.mode,st.to);document.querySelector('.lab').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});}));
  window.helionStory={state:()=>({on,step:cur,...(cur>=0?{mode:STEPS[cur].mode}:{})}),render:()=>{size();on=true;frame();}};
}
