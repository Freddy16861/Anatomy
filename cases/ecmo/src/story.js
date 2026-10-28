import { tr } from './i18n.js';
import * as T from 'three';
import {createWorld} from './world.js';
import {sample,clamp,lerp,PUBLIC,RUN,operating} from './data.js';
const $=id=>document.getElementById(id);
const pct=v=>`${Math.round(v*100)}%`;

// Scroll narrative: each <section data-step> maps its scroll progress onto one mode's progress range.
// It uses its own renderer and world, and renders only while the story is on screen.
export const STEPS=[
  {mode:'bedside',from:.02,to:.4,read:s=>tr(`{0} L/min · 血氧 {1} → {2}`,s.op.Q.toFixed(1),pct(s.pt.Sd),pct(s.pt.Spost))},
  {mode:'module',from:.1,to:.96,read:()=>tr(`离心泵 + {0} m² 纤维 · {1} mL`,PUBLIC.membrane,PUBLIC.primeModule)},
  {mode:'fiber',from:.2,to:.92,read:s=>tr(`+{0} mL O₂ · −{1} mL CO₂ 每分钟`,Math.round(s.ox.VO2),Math.round(s.ox.VCO2))},
  {mode:'circuit',from:.04,to:.44,read:s=>s.config==='vv'?tr(`VV · 再循环 {0} · 动脉血氧 {1}`,pct(s.pt.R),pct(s.pt.Sa)):''},
  {mode:'circuit',from:.52,to:1,read:s=>s.config==='va'?tr(`VA · 右手 {0} · 腿 {1}`,pct(s.pt.right),pct(s.pt.lower)):''},
  {mode:'cannulation',from:.06,to:1,read:s=>s.Q>.05?tr(`流量 {0} L/min`,s.Q.toFixed(1)):tr('还没有流量')}
];
export function stepProgress(rect,vh){return clamp((vh*.62-rect.top)/Math.max(1,rect.height));}

export function initStory(reduced){
  const canvas=$('story-canvas');if(!canvas)return;
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){$('story-cap').lastChild.textContent=tr('当前浏览器无法启动三维图形');return;}
  const W=createWorld(renderer),camera=new T.PerspectiveCamera(30,1,.005,200),sections=[...document.querySelectorAll('[data-step]')];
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
    // the pump and the blood keep moving while the story is on screen
    if(!raf&&!reduced.matches)raf=requestAnimationFrame(frame);
  }
  const request=()=>{if(on&&!raf)raf=requestAnimationFrame(frame);};
  addEventListener('scroll',request,{passive:true});new ResizeObserver(()=>{size();request();}).observe(canvas);
  new IntersectionObserver(([e])=>{on=e.isIntersecting;if(on){size();request();}else{cancelAnimationFrame(raf);raf=0;}}).observe($('story'));
  sections.forEach((s,i)=>s.querySelector('button')?.addEventListener('click',()=>{const st=STEPS[i];window.ecmo?.set(st.mode,st.to);document.querySelector('.lab').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});}));
  window.ecmoStory={state:()=>({on,step:cur,...(cur>=0?{mode:STEPS[cur].mode}:{})}),render:()=>{size();on=true;frame();}};
}
