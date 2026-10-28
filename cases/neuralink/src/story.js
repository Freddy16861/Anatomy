import { tr } from './i18n.js';
import * as T from 'three';
import {createWorld} from './world.js';
import {sample,clamp,lerp,PUBLIC,DECODE,session} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});

// Scroll narrative: each <section data-step> maps its scroll progress onto one mode's progress range.
// It uses its own renderer and world, and renders only while the story is on screen.
export const STEPS=[
  {mode:'exterior',from:.05,to:.72,view:'iso',read:()=>tr(`直径 {0} mm · 厚 {1} mm`, PUBLIC.implantD, PUBLIC.implantH)},
  {mode:'explode',from:.1,to:.75,view:'iso',read:()=>tr(`{0} 根线 × 16 个电极 = {1}`, PUBLIC.threads, PUBLIC.electrodes.toLocaleString())},
  {mode:'surgery',from:.06,to:.7,view:'iso',read:s=>tr(`已插入 {0} / {1} 根`, s.inserted, PUBLIC.threads)},
  {mode:'insert',from:.05,to:.92,view:'iso',read:s=>tr(`电极线深度 {0} mm · 针尖 24 µm`, fmt(s.depth,2))},
  {mode:'record',from:.05,to:.9,view:'iso',read:s=>tr(`点中 {0} 格 · 本局约 {1} BPS`, s.hits, fmt(session({T:DECODE.session}).bps,1))},
  {mode:'compare',from:.1,to:1,view:'iso',read:()=>tr('16 · 100 · 421 · 1,024 · 1,024 个电极')}
];
export function stepProgress(rect,vh){return clamp((vh*.62-rect.top)/Math.max(1,rect.height));}

export function initStory(reduced){
  const canvas=$('story-canvas');if(!canvas)return;
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){$('story-cap').lastChild.textContent=tr('当前浏览器无法启动三维图形');return;}
  const W=createWorld(renderer),camera=new T.PerspectiveCamera(30,1,.001,60),sections=[...document.querySelectorAll('[data-step]')];
  let on=false,raf=0,cur=-1,camFrom=null,camT=1,lastKey='';
  const target=new T.Vector3(),pos=new T.Vector3();
  function size(){const b=canvas.getBoundingClientRect();if(!b.width)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;}
  function want(){
    const vh=innerHeight;let i=0;
    sections.forEach((s,k)=>{const r=s.getBoundingClientRect();if(r.top<vh*.62)i=k;});
    const r=sections[i].getBoundingClientRect(),u=reduced.matches?1:stepProgress(r,vh),st=STEPS[i];
    return {i,st,p:lerp(st.from,st.to,u)};
  }
  function frame(){raf=0;if(!on)return;
    const {i,st,p}=want();
    if(i!==cur){cur=i;sections.forEach((s,k)=>s.classList.toggle('on',k===i));camFrom={t:target.clone(),p:pos.clone(),ok:lastKey!==''&&STEPS[Math.max(0,i-1)].mode===st.mode};camT=reduced.matches?1:0;}
    const s=W.apply(st.mode,p),f=W.frame(st.mode,s);
    const h=f.h*Math.max(1,1.05/camera.aspect),end=f.target.clone().add(new T.Vector3(...W.dirFor(st.mode,st.view)).normalize().multiplyScalar(f.h*2.25));
    camT=Math.min(1,camT+.06);const e=camT*camT*(3-2*camT);
    if(camFrom?.ok){target.lerpVectors(camFrom.t,f.target,e);pos.lerpVectors(camFrom.p,end,e);}else{target.copy(f.target);pos.copy(end);}
    lastKey='x';camera.position.copy(pos);camera.lookAt(target);const d=pos.distanceTo(target);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(1e-4,d/80);camera.far=d*40+5;camera.updateProjectionMatrix();
    renderer.render(W.scene,camera);$('story-read').textContent=st.read(s);$('story-cap-title').textContent=sections[i].querySelector('h3').textContent;
    if(camT<1&&!raf)raf=requestAnimationFrame(frame);
  }
  const request=()=>{if(on&&!raf)raf=requestAnimationFrame(frame);};
  addEventListener('scroll',request,{passive:true});new ResizeObserver(()=>{size();request();}).observe(canvas);
  new IntersectionObserver(([e])=>{on=e.isIntersecting;if(on){size();request();}else{cancelAnimationFrame(raf);raf=0;}}).observe($('story'));
  sections.forEach((s,i)=>s.querySelector('button')?.addEventListener('click',()=>{const st=STEPS[i];window.neuralink?.set(st.mode,st.to);document.querySelector('.lab').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});}));
  window.neuralinkStory={state:()=>({on,step:cur,...(cur>=0?{mode:STEPS[cur].mode}:{})}),render:()=>{size();on=true;frame();}};
}
