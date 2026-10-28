import { tr } from './i18n.js';
import * as T from 'three';
import {createWorld} from './world.js';
import {clamp,lerp,PUBLIC,DEG} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});

// Scroll narrative: each <section data-step> maps its scroll progress onto one mode's progress range.
// It uses its own renderer and world, and renders only while the story is on screen.
export const STEPS=[
  {mode:'or',from:.2,to:.62,view:'iso',read:()=>tr(`三台设备 · 推车 {0} kg`,PUBLIC.cart.kg)},
  {mode:'cart',from:.1,to:.9,view:'iso',read:()=>tr('9 类部件 · 4 条臂')},
  {mode:'rcm',from:.16,to:.62,view:'iso',read:s=>tr(`轴线离远心点 {0} mm`,fmt(s.err,3))},
  {mode:'wrist',from:.3,to:.78,view:'iso',read:s=>tr(`俯仰 {0}° · 夹爪 {1}°`,fmt(s.q.pitch,0),fmt(s.q.grip,0))},
  {mode:'console',from:.2,to:.7,view:'iso',read:s=>tr(`缩放 {0}:1`,s.scale)},
  {mode:'surgery',from:.2,to:.6,view:'iso',read:s=>tr(`尖端力 {0} N`,fmt(s.force,2))}
];
export function stepProgress(rect,vh){return clamp((vh*.62-rect.top)/Math.max(1,rect.height));}

export function initStory(reduced){
  const canvas=$('story-canvas');if(!canvas)return;
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){$('story-cap').lastChild.textContent=tr('当前浏览器无法启动三维图形');return;}
  const W=createWorld(renderer),camera=new T.PerspectiveCamera(30,1,.001,60),sections=[...document.querySelectorAll('[data-step]')];
  let on=false,raf=0,cur=-1,camFrom=null,camT=1;
  const target=new T.Vector3(),pos=new T.Vector3();
  function size(){const b=canvas.getBoundingClientRect();if(!b.width)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;}
  function want(){const vh=innerHeight;let i=0;sections.forEach((s,k)=>{const r=s.getBoundingClientRect();if(r.top<vh*.62)i=k;});
    const r=sections[i].getBoundingClientRect(),u=reduced.matches?1:stepProgress(r,vh),st=STEPS[i];return {i,st,p:lerp(st.from,st.to,u)};}
  function frame(){raf=0;if(!on)return;
    const {i,st,p}=want();
    if(i!==cur){cur=i;sections.forEach((s,k)=>s.classList.toggle('on',k===i));camFrom=null;camT=1;}
    const s=W.apply(st.mode,p),f=W.frame(st.mode,s);
    const h=f.h*Math.max(1,1.05/camera.aspect),end=f.target.clone().add(new T.Vector3(...W.dirFor(st.mode,st.view)).normalize().multiplyScalar(f.h*2.3));
    target.copy(f.target);pos.copy(end);camera.position.copy(pos);camera.lookAt(target);const d=pos.distanceTo(target);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(1e-4,d/90);camera.far=d*40+8;camera.updateProjectionMatrix();
    renderer.render(W.scene,camera);$('story-read').textContent=st.read(s);$('story-cap-title').textContent=sections[i].querySelector('h3').textContent;}
  const request=()=>{if(on&&!raf)raf=requestAnimationFrame(frame);};
  addEventListener('scroll',request,{passive:true});new ResizeObserver(()=>{size();request();}).observe(canvas);
  new IntersectionObserver(([e])=>{on=e.isIntersecting;if(on){size();request();}else{cancelAnimationFrame(raf);raf=0;}}).observe($('story'));
  sections.forEach((s,i)=>s.querySelector('button')?.addEventListener('click',()=>{const st=STEPS[i];window.davinci5?.set(st.mode,st.to);document.querySelector('.lab').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});}));
  window.davinci5Story={state:()=>({on,step:cur,...(cur>=0?{mode:STEPS[cur].mode}:{})}),render:()=>{size();on=true;frame();}};
}
