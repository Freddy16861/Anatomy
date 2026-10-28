import { tr } from './i18n.js';
import * as T from 'three';
import {createWorld} from './world.js';
import {sample,clamp,lerp,kneeLoad,GAIT} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});

// Scroll narrative: each <section data-step> maps its scroll progress onto one mode's progress range.
// It uses its own renderer and world, and renders only while the story is on screen.
export const STEPS=[
  {mode:'exterior',from:.05,to:.32,view:'iso',ghost:false,read:()=> tr('身高 1.73 m · 计划体重 57 kg')},
  {mode:'exterior',from:.3,to:.3,view:'iso',ghost:true,read:()=> tr('14 个旋转 + 14 个直线执行器')},
  {mode:'actuator',from:.05,to:.95,view:'iso',ghost:false,read:s=>tr(`电机 {0} 圈 → 法兰 {1}° · 螺母 {2} mm`, fmt(s.act.motorRev,1), fmt(Math.abs(s.act.out)*180/Math.PI,1), fmt(s.act.travel*1000,1))},
  {mode:'lift',from:.1,to:.82,view:'side',ghost:true,read:s=>{const k=kneeLoad(s.lift);return tr(`膝推杆 {0} N · 额定 8,000 N 的 {1}%`, fmt(k.force,0), Math.round(k.share*100));}},
  {mode:'walk',from:0,to:.6,view:'iso',ghost:false,read:s=>tr(`{0}脚支撑 · 重心领先支撑点 {1} cm`, s.walk.stance==='L'?tr('左'):tr('右'), fmt((s.walk.com[2]-s.walk.zmp[2])*100,0))},
  {mode:'hand',from:.1,to:.75,view:'iso',ghost:false,read:s=>tr(`{0} / 5 根手指贴合`, s.hand.holding)},
  {mode:'explode',from:.2,to:1,view:'iso',ghost:false,sel:'torso',read:()=> tr('2.3 kWh ÷ 500 W ≈ 4.6 小时快走')}
];
export function stepProgress(rect,vh){return clamp((vh*.62-rect.top)/Math.max(1,rect.height));}

export function initStory(reduced){
  const canvas=$('story-canvas');if(!canvas)return;
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){$('story-cap').lastChild.textContent=tr('当前浏览器无法启动三维图形');return;}
  const W=createWorld(renderer),camera=new T.PerspectiveCamera(30,1,.02,80),sections=[...document.querySelectorAll('[data-step]')];
  let on=false,raf=0,cur=-1,camFrom=null,camT=1,lastKey='';
  const target=new T.Vector3(),pos=new T.Vector3();
  function size(){const b=canvas.getBoundingClientRect();if(!b.width)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;}
  function want(){
    const vh=innerHeight;let i=0,best=-1;
    sections.forEach((s,k)=>{const r=s.getBoundingClientRect();if(r.top<vh*.62)i=k;});
    const r=sections[i].getBoundingClientRect(),u=reduced.matches?1:stepProgress(r,vh),st=STEPS[i];
    return {i,st,p:lerp(st.from,st.to,u)};
  }
  function frame(now){raf=0;if(!on)return;
    const {i,st,p}=want();
    if(i!==cur){cur=i;sections.forEach((s,k)=>s.classList.toggle('on',k===i));camFrom={t:target.clone(),p:pos.clone(),ok:lastKey!==''};camT=reduced.matches?1:0;}
    const s=W.apply(st.mode,p,{ghost:st.ghost,selected:st.sel||null}),f=W.frame(st.mode,s);
    const h=f.h*Math.max(1,1.05/camera.aspect),end=f.target.clone().add(new T.Vector3(...W.dirFor(st.mode,st.view)).normalize().multiplyScalar(f.h*2.25));
    camT=Math.min(1,camT+.06);const e=camT*camT*(3-2*camT);
    if(camFrom?.ok){target.lerpVectors(camFrom.t,f.target,e);pos.lerpVectors(camFrom.p,end,e);}else{target.copy(f.target);pos.copy(end);}
    lastKey='x';camera.position.copy(pos);camera.lookAt(target);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*pos.distanceTo(target))));camera.updateProjectionMatrix();
    renderer.render(W.scene,camera);$('story-read').textContent=st.read(s);$('story-cap-title').textContent=sections[i].querySelector('h3').textContent;
    if(camT<1&&!raf)raf=requestAnimationFrame(frame);
  }
  const request=()=>{if(on&&!raf)raf=requestAnimationFrame(frame);};
  addEventListener('scroll',request,{passive:true});new ResizeObserver(()=>{size();request();}).observe(canvas);
  new IntersectionObserver(([e])=>{on=e.isIntersecting;if(on){size();request();}else{cancelAnimationFrame(raf);raf=0;}}).observe($('story'));
  sections.forEach((s,i)=>s.querySelector('button')?.addEventListener('click',()=>{const st=STEPS[i];window.optimus?.set(st.mode,st.to);if(st.ghost)window.optimus?.ghost(true);document.querySelector('.lab').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});}));
  window.optimusStory={state:()=>({on,step:cur,...(cur>=0?{mode:STEPS[cur].mode}:{})}),render:()=>{size();on=true;frame(performance.now());}};
}
