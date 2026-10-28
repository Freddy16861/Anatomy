import { tr } from './i18n.js';
import * as T from 'three';
import {createWorld} from './world.js';
import {sample,clamp,lerp,PUBLIC,waveguide,GESTURES,TILES} from './data.js';
const $=id=>document.getElementById(id);

// Scroll narrative: each <section data-step> maps its scroll progress onto one mode's progress range.
// It uses its own renderer and world, and renders only while the story is on screen.
export const STEPS=[
  {mode:'wear',from:.04,to:.36,view:'iso',read:()=>tr(`{0} g · 右眼 {1}°`,PUBLIC.weight,PUBLIC.fovDiag)},
  {mode:'glasses',from:.1,to:.9,view:'iso',read:()=>tr(`右臂 AR1 + 光机 · 左臂 {0} mWh`,PUBLIC.mWh)},
  {mode:'optics',from:.05,to:.86,view:'iso',read:()=>tr(`1 流明 → 约 {0} nits`,Math.round(waveguide().nits).toLocaleString())},
  {mode:'band',from:.1,to:.92,view:'iso',read:()=>tr(`{0} 通道 · {1} 个电极 · 2 kHz`,PUBLIC.channels,PUBLIC.electrodes)},
  {mode:'emg',from:.33,to:.42,view:'iso',read:s=>s.last?tr(`识别：{0}`,GESTURES[s.last.g].title):tr('等待手势')},
  {mode:'gestures',from:.14,to:.4,view:'iso',read:s=>s.ui.on?(s.ui.screen==='home'?tr(`主屏 · {0}`,TILES[s.ui.sel].name):TILES.find(t=>t.id===s.ui.screen).name):tr('屏幕关')}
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
    const h=f.h*Math.max(1,1.05/camera.aspect),d0=f.dir?f.dir.clone():new T.Vector3(...W.dirFor(st.mode,st.view)).normalize(),end=f.target.clone().add(d0.multiplyScalar(f.h*2.25));
    camT=Math.min(1,camT+.06);const e=camT*camT*(3-2*camT);
    if(camFrom?.ok){target.lerpVectors(camFrom.t,f.target,e);pos.lerpVectors(camFrom.p,end,e);}else{target.copy(f.target);pos.copy(end);}
    lastKey='x';camera.position.copy(pos);camera.lookAt(target);const d=pos.distanceTo(target);camera.fov=T.MathUtils.radToDeg(2*Math.atan(h/(2*d)));camera.near=Math.max(1e-4,d/80);camera.far=d*40+5;camera.updateProjectionMatrix();
    if(st.mode==='gestures')W.hud.mesh.quaternion.copy(camera.quaternion);
    renderer.render(W.scene,camera);$('story-read').textContent=st.read(s);$('story-cap-title').textContent=sections[i].querySelector('h3').textContent;
    if(camT<1&&!raf)raf=requestAnimationFrame(frame);
  }
  const request=()=>{if(on&&!raf)raf=requestAnimationFrame(frame);};
  addEventListener('scroll',request,{passive:true});new ResizeObserver(()=>{size();request();}).observe(canvas);
  new IntersectionObserver(([e])=>{on=e.isIntersecting;if(on){size();request();}else{cancelAnimationFrame(raf);raf=0;}}).observe($('story'));
  sections.forEach((s,i)=>s.querySelector('button')?.addEventListener('click',()=>{const st=STEPS[i];window.metaDisplay?.set(st.mode,st.to);document.querySelector('.lab').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});}));
  window.metaDisplayStory={state:()=>({on,step:cur,...(cur>=0?{mode:STEPS[cur].mode}:{})}),render:()=>{size();on=true;frame();}};
}
