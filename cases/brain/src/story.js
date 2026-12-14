import {tr} from '../../../src/i18n/core.js';
const $=id=>document.getElementById(id);
export function installStory(order,tabs,show,pose){
 const captions=[
 tr('把视线移向桌上的杯子。大脑深处，丘脑是视觉通路的一站。转动模型，留意它与脑干的相对位置。'),
 tr('光进入眼睛，视觉信息却要到大脑后方的枕叶才能继续处理。紫色区域标出它的大致范围。'),
 tr('认出杯子和判断杯子在哪里，需要彼此联系的不同通路。观察两束信号如何从枕叶分开。'),
 tr('进入这张网络中的一个细胞。树突上细小的突起接收输入。放电后，信号沿轴突前往分支末端。'),
 tr('把时间放慢。青色钠离子内流推动电位升高，随后钾离子外流帮助电位恢复。对照下方电流与电位曲线。'),
 tr('信号抵达末梢，钙内流触发释放。金色递质扩散、结合，再由转运体回收。这里展示一种清除方式。'),
 tr('邻近细胞的反应取决于多个输入的总和。紫色细胞产生抑制作用，能改变两路输出。'),
 tr('回到整群细胞。每个亮点都对应一次计算出的放电。改变连接强度，沿途接力的细胞也随之变化。')
 ];
 const story=$('story'),steps=$('steps'),button=$('tour');
 let open=false,auto=false,frame=0,last=-1,progress=0,started=0;
 const update=()=>{
   button.textContent=open?tr('退出导览'):tr('八步导览');
   $('auto').textContent=auto?tr('暂停导览'):tr('自动播放');
 };
 function render(value){
   progress=Math.max(0,Math.min(7.9999,value));
   const i=Math.floor(progress);
   if(i!==last){
     last=i;show(order[i]);
     [...steps.children].forEach((el,j)=>el.classList.toggle('current',j===i));
     $('chapter').textContent='0'+(i+1)+' / 08   '+tabs[order[i]];
   }
   pose(order[i],progress-i);
 }
 function scroll(){
   if(!open||auto)return;
   render((-story.getBoundingClientRect().top+1)/(innerHeight*.9));
 }
 function tick(now){
   if(!auto)return;
   const p=(now-started)/8500;
   window.scrollTo(0,window.scrollY+story.getBoundingClientRect().top+Math.min(p,7.999)*innerHeight*.9);
   render(p);
   if(p>=8){stop();return}
   frame=requestAnimationFrame(tick);
 }
 function stop(){cancelAnimationFrame(frame);auto=false;update()}
 function exit(n){
   stop();open=false;document.body.classList.remove('touring');
   update();show(n);$('tabs').scrollIntoView({block:'start'});
 }
 order.forEach((n,i)=>{
   const el=document.createElement('article');
   el.innerHTML='<small>0'+(i+1)+' / 08</small><h2>'+tabs[n]+'</h2><p>'+captions[i]+'</p><button>'+tr('进入实验')+' ↗</button>';
   el.querySelector('button').onclick=()=>exit(n);steps.append(el);
 });
 button.onclick=()=>{
   if(open){exit(order[last]);return}
   open=true;last=-1;document.body.classList.add('touring');update();
   story.scrollIntoView({block:'start'});render(0);
 };
 $('auto').onclick=()=>{
   if(auto){stop();return}
   if(progress>7.95)progress=0;
   auto=true;started=performance.now()-progress*8500;update();frame=requestAnimationFrame(tick);
 };
 $('leave').onclick=()=>exit(order[last]);$('leave').textContent=tr('退出导览');
 window.addEventListener('scroll',scroll,{passive:true});
 for(const event of ['wheel','touchstart','keydown'])window.addEventListener(event,()=>{if(auto)stop()},{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&auto)stop()});
 update();
}
export function compare(){
 const host=$('compare');
 host.innerHTML='<small>MODEL STUDY / LIF × ReLU</small><h2>'+tr('生物神经元和人工神经元，哪里不同？')+'</h2><p>'+tr('两次相同的输入，改变它们之间的时间。漏积分模型保留一段短暂的历史，单次静态加权求和只看两个输入值。')+'</p><label>'+tr('输入间隔')+' <output></output><input type="range" min="1" max="50" value="5"></label><div class="compareGrid"><section><small>01 / LIF</small><h3></h3><canvas width="640" height="160"></canvas><p>'+tr('两个输入各使电位上升 12 mV。间隔拉长，第一次输入留下的电位会衰减。')+'</p></section><section><small>02 / ReLU</small><h3>max(0, 0.6 + 0.6 − 1) = 0.2</h3><canvas width="640" height="160"></canvas><p>'+tr('这里把两次输入都编码为 0.6，偏置为 −1。这个静态单元没有时间输入。循环网络等模型可以显式处理时间。')+'</p></section></div>';
 const slider=host.querySelector('input');
 slider.oninput=()=>{
   const gap=+slider.value,peak=12+12*Math.exp(-gap/20);
   host.querySelector('output').textContent=gap+' ms';
   host.querySelector('h3').textContent=(peak>=20?tr('触发放电'):tr('未达阈值'))+'   ·   '+(peak-70).toFixed(2)+' mV';
   host.querySelectorAll('canvas').forEach((c,i)=>{
     const g=c.getContext('2d');g.fillStyle='#08151b';g.fillRect(0,0,640,160);
     g.lineWidth=3;g.strokeStyle='#4fc6b6';g.beginPath();
     for(let k=0;k<640;k++){
       const t=k/10-4;
       const v=t<0?0:t<gap?12*Math.exp(-t/20):peak>=20&&t>gap?0:peak*Math.exp(-(t-gap)/20);
       g.lineTo(k,i?136-Math.max(0,k/400-1)*200:136-v*5);
     }
     g.stroke();g.fillStyle='#ffbe71';
     if(i)g.fillRect(475,91,10,10);else g.fillRect(0,36,640,2);
   });
 };
 slider.oninput();
}
