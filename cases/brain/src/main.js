import * as T from 'three';
import {atlas} from './atlas.js';
import {pathways} from './pathways.js';
import {installStory,compare} from './story.js';
import {membrane,populationLab} from './labs.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createTr} from '../../../src/i18n/core.js';
import en from './en.js';
import {palette,simulate,duration,rest,threshold} from './data.js';
import {cortex,neuron,synapse,network} from './geometry.js';

const tr=createTr(en);
const $=id=>document.getElementById(id);
const labels=[
 [tr('额叶'),tr('顶叶'),tr('颞叶'),tr('枕叶')],
 [tr('树突'),tr('胞体'),tr('髓鞘'),tr('轴突末梢')],
 [tr('囊泡'),tr('突触间隙'),tr('受体')],
 [tr('抑制'),tr('中继'),tr('输出 A'),tr('输出 B')]
];
const descriptions=[
 [tr('参与制定计划和控制随意运动。试着握拳，运动皮层会参与发送相应指令。'),
 tr('整合触觉和身体位置等信息。闭上眼睛，你仍能感觉到手指在哪里。'),
 tr('听觉皮层位于颞叶。听到熟悉的声音时，多个区域会共同参与识别。'),
 tr('视觉皮层在脑的后部。眼睛接收光，枕叶参与分析轮廓和方向。')],
 [tr('分叉增加了接收输入的表面积。许多突触分散在这些细小的枝条上。'),
 tr('胞体包含细胞核。来自多个位置的电位变化在向轴突起始段传播时叠加。'),
 tr('浅色的髓鞘包住轴突，段与段之间露出郎飞结。动作电位在这些节点上再生。'),
 tr('一次放电沿分支抵达多个末梢。打开突触视图，看看它怎样影响下一个细胞。')],
 [tr('动作电位抵达后，钙离子进入末梢，促使囊泡与突触前膜融合。'),
 tr('金色颗粒代表神经递质。它们扩散穿过两层膜之间的窄缝。'),
 tr('递质与受体结合，改变下一个细胞的活动。影响方向取决于受体和离子条件。')],
 [tr('紫色细胞放电时，目标细胞的电位会降低。强度设为零时，紫色脉冲仍到达，但没有影响。'),
 tr('来自不同路径的输入在此叠加。虚线是放电阈值，触线后电位复位。'),
 tr('输出 A 同时接收上方分支和中继细胞的输入。抑制通过中继间接影响它。'),
 tr('输出 B 还直接接收抑制。比较两路输出，看看同样的抑制强度为什么产生不同结果。')]
];
const tabs=[tr('大脑皮层'),tr('神经元'),tr('化学突触'),tr('神经回路')];
const headings=[tr('沟里还藏着多少皮层？'),tr('沿轴突追踪一次放电'),tr('电信号怎样跨过空隙？'),tr('让输出安静下来')];
const copy=[
 tr('拖动滑块，观察脑沟里的表面逐渐展开。深色标记原来的沟底。点选颜色，认识四个脑叶。'),
 tr('当轴突起始段的电位达到阈值，动作电位沿轴突传播。亮点表示局部电活动。'),
 tr('这里切开了上方的轴突末梢。拖动进度条，看囊泡释放递质，作用于下方细胞。'),
 tr('左侧三个输入按固定间隔放电。缩短间隔或加强紫色支路的抑制，比较右侧两路在 200 毫秒内的放电次数。')
];
$('title').innerHTML=tr('人类大脑 <i>与神经网络</i>');
$('lead').textContent=tr('从一条脑沟到一次放电。放大到两个细胞之间，看看微小的输入怎样汇成下一次信号。');
$('hint').textContent=tr('拖动旋转 · 滚轮或双指缩放 · 点选标签 · 聚焦画布后按空格播放或暂停，方向键旋转');
$('reset').textContent=tr('复位视角');
$('basis').textContent=tr('资料来源、计算方法与示意范围');
$('sources').innerHTML=[
 tr('脑内图谱采用 ICBM 152 群体平均模板和同空间分割。大脑外形与白质按 2 毫米采样重建，其他结构及切面按 1 毫米采样。表面经平滑，图谱不用于诊断。'),
 tr('皮层展开采用另一套 fsaverage5 平均表面，每侧 10,242 个顶点。颜色按坐标粗分，不能与图谱逐点对应。'),
 tr('细胞与突触采用独立尺度。递质再摄取仅代表一种清除机制。动作电位采用经典鱿鱼巨轴突方程，参数不代表人类皮层实测值。'),
 tr('群体网络用 256 个简化神经元演示信号传播。配对时差通过指数学习窗统一改变组间权重，不代表真实记忆形成过程。'),
 '<a href="https://neuronaldynamics.epfl.ch/online/Ch2.S2.html">EPFL · Hodgkin–Huxley ↗</a> &nbsp; <a href="https://neuronaldynamics.epfl.ch/online/Ch19.S5.html">EPFL · STDP ↗</a> &nbsp; <a href="https://www.ncbi.nlm.nih.gov/books/NBK10884/">NCBI · Visual pathways ↗</a>',
 tr('回路采用漏积分发放模型。静息 −70 mV，阈值 −50 mV，时间常数 20 ms，连接延迟 6 ms，步长 1 ms。输入使电位跳变，阈值处记一次放电并复位。图中竖线标记放电事件。权重和连接为教学设定。'),
 '<a href="https://nilearn.github.io/stable/modules/generated/nilearn.datasets.load_fsaverage_data.html">Nilearn · fsaverage5 ↗</a> &nbsp; <a href="https://openstax.org/books/biology/pages/35-2-how-neurons-communicate">OpenStax · Biology 35.2 ↗</a> &nbsp; <a href="https://neuronaldynamics.epfl.ch/online/Ch1.S3.html">EPFL · Neuronal Dynamics 1.3 ↗</a>'
].join('<br><br>');
$('license').textContent=__MNI_NOTICE__+'\n'+__NOTICE__;
$('sources').insertAdjacentHTML('afterbegin','<a href="https://github.com/templateflow/tpl-MNI152NLin2009cAsym">TemplateFlow · ICBM 152 NLin 2009c Asym · T1w + aparc/aseg · 1 mm ↗</a><br><br>');
const canvas=$('scene'),view=$('view');
let renderer;
try{
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
}catch(error){
 $('view').textContent=tr('无法启动三维画面。请使用支持 WebGL 2 的浏览器，启用硬件加速后重新加载。');
 document.querySelector('.transport').hidden=true;
 $('hint').textContent='';
 throw error;
}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,1,2400);
renderer.localClippingEnabled=true;
const controls=new OrbitControls(camera,canvas);
controls.enablePan=false;controls.minDistance=95;controls.maxDistance=900;
scene.add(new T.HemisphereLight(0xf1f7ff,0x785167,1.12));
for(const [c,p,power] of [[0xfff2e1,[-3,6,-2],2.25],[0x9bdcff,[2,1,3],2.2],[0xffceb8,[1,4,4],.8]]){
 const light=new T.DirectionalLight(c,power);light.position.set(...p);scene.add(light);
}
const layers=[],state={inflate:0,split:0,tissue:false,selected:-1,period:16,inhibition:.5,sim:simulate()};
const phases=[
 [tr('动作电位沿轴突传播'),tr('信号进入末梢分支')],
 [tr('电信号抵达末梢'),tr('囊泡靠近并融合'),tr('递质扩散'),tr('递质与受体结合'),tr('转运体回收递质')]
];
$('toggle').textContent=tr('隐藏标签');
$('toggle').onclick=()=>{
 $('pins').hidden=!$('pins').hidden;
 $('toggle').textContent=$('pins').hidden?tr('显示标签'):tr('隐藏标签');
};
let mode=0,t=0,playing=false,active=true,dirty=true,current,choice=0,previous=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const colors=palette.map(c=>'#'+c.toString(16));
function look(eye,width,height){
 current.eye=eye;current.size=[width,height];resize();
}
function resize(){
 const w=view.clientWidth,h=view.clientHeight;
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(w,h,false);camera.aspect=w/h;
 const [width,height]=current.size;
 const distance=Math.max(width/camera.aspect,height)/2/Math.tan(camera.fov*Math.PI/360)+16;
 camera.position.copy(new T.Vector3(...current.eye).normalize().multiplyScalar(distance));
 if(!mode&&state.split)faceSplit();
 camera.updateProjectionMatrix();controls.update();dirty=true;
}
function faceSplit(){
 const distance=camera.position.length();
 camera.position.set(-1,.24,-.22).lerp(new T.Vector3(0,1,-.18),Math.min(1,state.split*2)).normalize().multiplyScalar(distance);
 controls.update();
}
function play(on){
 playing=on;$('play').textContent=on?tr('暂停'):tr('播放');
}
function draw(){
 if(current.progress&&!playing)t=current.progress();
 current.update(t,state);renderer.render(scene,camera);
 const placed=[];
 current.pins.forEach((p,i)=>{
   if(current.syncLabels)current.syncLabels(i);
   const v=p.clone().applyMatrix4(current.group.matrixWorld).project(camera);
   const el=$('pins').children[i],x=(v.x+1)*view.clientWidth/2,y=(1-v.y)*view.clientHeight/2;
   el.hidden=el.dataset.skip==='1'||x<0||x>view.clientWidth||y<0||y>view.clientHeight||(mode===0&&camera.position.clone().normalize().dot(p.clone().applyMatrix4(current.group.matrixWorld).normalize())<.05);
   if(el.hidden||$('pins').hidden)return;
   const w=el.offsetWidth/2;
   const px=Math.max(w,Math.min(view.clientWidth-w,x)),py=Math.max(14,Math.min(view.clientHeight-14,y));
   if(placed.some(([a,b,r])=>Math.abs(a-px)<w+r+2&&Math.abs(b-py)<29)){el.hidden=true;return}
   placed.push([px,py,w]);el.style.left=px+'px';el.style.top=py+'px';
 });
 $('time').value=Math.round(t*1000);
 $('clock').textContent=mode===3?Math.floor(t*duration)+' ms':mode===0?Math.round(t*360)+'°':Math.round(t*100)+'%';
 const caption=mode===1?phases[0][+(t>=.72)]:mode===2?phases[1][t<.24?0:t<.43?1:t<.68?2:t<.79?3:4]:'';
 if($('phase').textContent!==caption)$('phase').textContent=caption;
 if(current.clock)$('clock').textContent=current.clock();
 if(mode===3)trace();
 dirty=false;
}
function trace(){
 const c=$('trace'),ctx=c.getContext('2d'),i=choice+4;
 ctx.clearRect(0,0,580,156);ctx.font='20px monospace';
 ctx.strokeStyle=ctx.fillStyle=getComputedStyle(document.body).getPropertyValue('--muted');
 const Y=v=>95-(v-rest)*3;
 for(const v of [threshold,rest]){
   ctx.fillText(v,0,Y(v)+6);ctx.setLineDash([6,6]);ctx.beginPath();ctx.moveTo(54,Y(v));ctx.lineTo(580,Y(v));ctx.stroke();
 }
 ctx.setLineDash([]);ctx.strokeStyle=getComputedStyle(document.body).getPropertyValue('--accent');ctx.lineWidth=2.5;
 ctx.beginPath();state.sim.trace[i].forEach((v,j)=>ctx.lineTo(54+j*2.6,Y(v)));ctx.stroke();
 ctx.fillStyle='#e08c50';for(const j of state.sim.spikes[i])ctx.fillRect(54+j*2.6,4,4,24);
 ctx.fillRect(54+t*520,0,2,155);
}
function select(index){
 choice=index;state.selected=mode===0?index:-1;
 [...document.querySelectorAll('.choices button')].forEach((el,i)=>el.setAttribute('aria-pressed',i===choice));
 $('detail').textContent=index<0?(state.tissue?tr('血管沿皮层表面生成，示意外侧裂附近的分支。位置与粗细不代表血管造影。'):tr('四种颜色表示脑叶的大致位置。左右半球都参与复杂任务，分区只是观察的起点。')):descriptions[mode][index];
 dirty=true;
}
function slider(name,title,max,step,min=0){
 const label=document.createElement('label');
 label.innerHTML='<span class="row">'+title+'<output></output></span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+state[name]+'">';
 const input=label.querySelector('input');
 input.oninput=()=>{
   state[name]=Number(input.value);
   label.querySelector('output').textContent=['inflate','split'].includes(name)?Math.round(state[name]*100)+'%':name==='period'?input.value+' ms':input.value+' ×';
   if(name==='split'){play(false);t=0;faceSplit()}
   if(mode===3){
     state.sim=simulate(state.period,state.inhibition);
     $('counts').textContent='A  '+state.sim.spikes[6].length+'    /    B  '+state.sim.spikes[7].length+'   ·   200 ms';
   }
   dirty=true;
 };
 $('options').append(label);input.oninput();
}
const order=[4,0,7,1,5,2,3,6];
const nextMode=n=>order[(order.indexOf(n)+1)%order.length];
tabs.push(tr('脑内图谱'));
headings.push(tr('皮层之下有什么？'));
copy.push(tr('旋转大脑，点选深部结构。切换到剖切模式，查看同一位置的 MRI。'));
tabs.push(tr('动作电位'),tr('群体网络'));
tabs.push(tr('脑区协同'));
headings.push(tr('一次放电的起落'),tr('信号能传多远？'));
copy.push(tr('左侧钠通道、右侧钾通道。经典鱿鱼巨轴突模型计算离子电流和膜电位。粒子方向与通道开度为示意。'),tr('从左侧输入，沿四组细胞传播。将配对次数增加到 12，再把时差从正值改成负值，比较末组的放电次数。'));
headings.push(tr('从看见到伸手'));
copy.push(tr('同一个杯子，五种任务。逐条开关连线，观察不同脑区怎样配合。'));
function show(n){
 mode=n;t=0;
 $('atlasPanel').hidden=true;
 if(!layers[n]){
   const group=new T.Group();scene.add(group);
   layers[n]={group,...[cortex,neuron,synapse,network,atlas,membrane,populationLab,pathways][n](group,layers[4]?.group)};
 }
 current=layers[n];layers.forEach(layer=>layer.group.visible=layer===current);
 $('toggle').hidden=!current.pins.length;
 [...$('tabs').children].forEach(b=>b.setAttribute('aria-pressed',n===Number(b.dataset.mode)));
 const num=order.indexOf(n)+1;
 $('fig').textContent='025.'+num+'   /   '+['FSAVERAGE5','AXON','SYNAPSE','LIF','MNI 152','HH','256 LIF','FIBRES'][n];
 $('scale').textContent='0'+num+'   /   '+['MACRO','CELL','JUNCTION','NETWORK','ANATOMY','ION CHANNELS','PLASTICITY','PATHWAYS'][n];
 $('headline').textContent=headings[n];$('copy').textContent=copy[n];
 $('next').textContent=tabs[nextMode(n)]+'   →';
 $('options').innerHTML='<div class="choices"></div>';
 $('feedback').innerHTML=(n===3?'<small id="counts"></small><canvas width="580" height="156" id="trace"></canvas><small>mV   /   0 – 200 ms</small>':'')+'<p id="detail"></p>';
 $('pins').replaceChildren();
 if(current.mount){
   play(n!==4&&!reduced);current.mount({play,look,time:()=>t,invalidate:()=>dirty=true});
   resize();draw();return;
 }
 labels[n].forEach((label,i)=>{
   const key=n===0?colors[i]:n===3?(i===0?'#b7a0ff':i===1?'#50d5bf':'#ffc37b'):'#91e4da';
   for(const pin of [true,false]){
     const b=document.createElement('button');b.style.setProperty('--tint',key);
     b.className=pin?'pin':'';
     b.innerHTML=(pin?'':'<i class="dot"></i>')+label;
     b.onclick=()=>{if(mode===0)play(false);select(n===0&&choice===i?-1:i)};
     (pin?$('pins'):document.querySelector('.choices')).append(b);
   }
 });
 if(!n){
   slider('inflate',tr('展开脑沟'),1,.01);slider('split',tr('分离半球'),1,.01);
   const toggle=document.createElement('button');toggle.className='tissue';
   const text=()=>{toggle.textContent=state.tissue?tr('返回脑叶分区'):tr('观察皮层血管示意')};
   toggle.onclick=()=>{
     state.tissue=!state.tissue;
     const s=$('options').querySelector('input');s.value=0;s.oninput();
     show(0);
   };
   text();$('options').append(toggle);
   if(state.tissue){
     $('options').querySelector('label').hidden=true;
     $('headline').textContent=tr('观察皮层血管示意');
     $('copy').textContent=tr('分开两侧半球或旋转至侧面，观察血管分支和脑沟的相对位置。');
   }
 }
 if(n===3){slider('period',tr('输入间隔'),48,1,8);slider('inhibition',tr('抑制强度'),2,.1)}
 select([-1,2,0,1][n]);resize();play(n!==0&&!reduced);draw();
}
order.forEach((i,j)=>{
 const b=document.createElement('button');b.dataset.mode=i;b.innerHTML='<b>0'+(j+1)+'</b>'+tabs[i];b.onclick=()=>show(i);$('tabs').append(b);
 if(i>0&&i<4){
   const guide=document.createElement('button');
   guide.innerHTML='<small>0'+i+'   ↗</small><h3>'+[tr('谁在把信号往远处送？'),tr('信号怎样换了形式？'),tr('抑制能抵消兴奋吗？')][i-1]+'</h3><p>'+[tr('跟着亮点，找出髓鞘之间的空隙。再转动细胞，观察末端分出的三条支路。'),
 tr('把进度拖到 45% 附近，观察囊泡里的金色颗粒怎样开始向下扩散。'),
 tr('把输入间隔设为 16 毫秒，抑制从 0 调到 2 倍。观察中继电位能否碰到阈值。')][i-1]+'</p>';
   guide.onclick=()=>{show(i);$('tabs').scrollIntoView({block:'start'})};$('guide').append(guide);
 }
});
$('next').onclick=()=>{show(nextMode(mode));$('tabs').scrollIntoView({block:'start'})};
$('time').oninput=e=>{play(false);t=e.target.value/1000;current.seek?.(t);dirty=true};
$('time').ariaLabel=tr('演示进度');
canvas.ariaLabel=tr('三维神经科学演示');
$('play').onclick=()=>play(!playing);
$('reset').onclick=()=>{t=0;current.reset?.();resize();if(!mode){play(false);select(-1)}};
$('theme').onclick=()=>{document.body.classList.toggle('dark');dirty=true};
controls.addEventListener('change',()=>dirty=true);
controls.addEventListener('start',()=>{if(!mode||mode===4)play(false)});
canvas.onkeydown=e=>{
 if(e.code==='Space'){e.preventDefault();play(!playing)}
 if(e.key.startsWith('Arrow')){
   e.preventDefault();const s=new T.Spherical().setFromVector3(camera.position);
   s.theta+=e.key==='ArrowLeft'?-.1:e.key==='ArrowRight'?.1:0;
   s.phi+=e.key==='ArrowUp'?-.1:e.key==='ArrowDown'?.1:0;
   camera.position.setFromSpherical(s.makeSafe());controls.update();
 }
};
let down;
canvas.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
canvas.addEventListener('pointerup',e=>{
 if((mode&&!current.pick)||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
 const ray=new T.Raycaster(),r=canvas.getBoundingClientRect();
 ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
 const hit=ray.intersectObjects(current.objects?.()||current.group.children)[0];
 if(current.pick){current.pick(hit?.object);return}
 const id=hit?.object.userData.ids[hit.face.a];select(id===choice?-1:id??-1);
});
show(4);
compare();
installStory(order,tabs,n=>{
 show(n);play(false);
 if(n===0){state.split=state.inflate=0;state.tissue=false;select(-1);resize()}
},(n,p)=>{
 t=n===4?p*.25:n===0?p*.13:n===5?.10+p*.18:p;
 current.seek?.(t);
 if(n!==0&&n!==4){
   const base=new T.Vector3(...current.eye).normalize();
   const distance=camera.position.length();
   camera.position.copy(base.applyAxisAngle(new T.Vector3(0,1,0),(p-.5)*.42)).multiplyScalar(distance);
   controls.update();
 }
 dirty=true;
});
new ResizeObserver(resize).observe(view);
new IntersectionObserver(([entry])=>active=entry.isIntersecting).observe(view);
renderer.setAnimationLoop(now=>{
 if(active&&playing){t=(t+Math.min(100,now-previous)/[24000,5700,7500,10000,18000,13000,12000,8000][mode])%1;current.seek?.(t);dirty=true}
 if(active&&dirty)draw();previous=now;
});
window.brain={
 set(n,p=0){show(n);play(false);t=p;current.seek?.(p);draw()},
 cover(){
   state.split=state.inflate=0;show(4);current.preset(1);renderer.setPixelRatio(1);renderer.setSize(3840,1800,false);
   camera.aspect=3840/1800;camera.position.set(-271,98,-168);camera.updateProjectionMatrix();controls.update();
   scene.background=new T.Color(0x0b1319);draw();const data=canvas.toDataURL('image/webp',.94);
   scene.background=null;resize();return data;
 }
};
