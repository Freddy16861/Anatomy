import * as T from 'three';
import {tr} from '../../../src/i18n/core.js';
const $=id=>document.getElementById(id);
const V=(x,y,z)=>new T.Vector3(x,z-4,-y-18);
const palette=[0x62e9e4,0xffbf69,0xf49bba,0xb898ff];
const css=n=>'#'+n.toString(16);
const routes=[
 // MNI coordinates are schematic waypoints, not diffusion tractography.
 [[[-22,-26,0],[-30,-45,9],[-22,-72,7],[-12,-94,3]],
 [[-12,-94,3],[-31,-79,18],[-35,-63,38],[-36,-48,51]],
 [[-12,-94,3],[-28,-76,-9],[-44,-49,-17],[-48,-21,-22]]],
 [[[0,-34,-40],[-6,-34,-27],[-5,-35,-14],[-16,-25,-6]],
 [[-16,-25,-6],[-28,-20,-4],[-37,-23,4],[-50,-20,8]],
 [[-50,-20,8],[-54,-38,4],[-55,-46,8],[-52,-46,18]]],
 [[[-39,-12,58],[-28,-14,39],[-18,-17,9],[-8,-22,-15],[0,-35,-54]],
 [[-34,-40,51],[-39,-33,58],[-40,-26,60],[-39,-12,58]],
 [[-39,-12,58],[-18,-10,37],[0,-13,26],[22,-13,39],[39,-12,58]]],
 [[[-52,-46,18],[-44,-43,31],[-39,-15,35],[-49,12,14]],
 [[-52,-46,18],[-53,-25,-8],[-47,0,-9],[-46,22,3]],
 [[-49,12,14],[-51,3,19],[-48,-6,29],[-45,-10,35]]],
 [[[-43,-44,-16],[-34,-35,-19],[-26,-23,-23],[-24,-16,-19]],
 [[-24,-16,-19],[-27,-34,-6],[-14,-31,11],[-4,-11,14],[-6,1,-8]],
 [[-24,-16,-19],[-20,-10,-18],[-16,0,-20],[-12,29,-13]]]
];
function bundle(points,c,seed){
 const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)));
 let n=seed;
 const rand=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
 const lines=[],paths=[],steps=40;
 for(let k=0;k<95;k++){
   const a=rand()*Math.PI*2,r=Math.sqrt(rand()),b=rand()*6;
   const path=[];
   for(let j=0;j<=steps;j++){
     const t=j/steps,rad=(4+8*Math.sin(Math.PI*t)+3*Math.cos(b+t*5))*r;
     const p=curve.getPoint(t).add(new T.Vector3(rad*Math.cos(a+t),rad*Math.sin(a+t),rad*Math.cos(b+t)));
     if(j>0)lines.push(path[j-1],p);
     path.push(p);
   }
   paths.push(path);
 }
 const group=new T.Group();
 const layer=new T.LineSegments(new T.BufferGeometry().setFromPoints(lines),new T.LineBasicMaterial({color:c,transparent:true,opacity:.18,depthWrite:false,blending:T.AdditiveBlending}));
 group.add(layer);
 const pulses=new T.InstancedMesh(new T.IcosahedronGeometry(.66,1),new T.MeshBasicMaterial({color:c}),paths.length);
 group.add(pulses);pulses.frustumCulled=false;
 const mat=new T.Matrix4();
 return {group,update(t){
   paths.forEach((path,j)=>{
     const f=(t+j*.067)%1*steps,i=Math.floor(f);
     const p=path[i].clone().lerp(path[i+1],f-i);
     pulses.setMatrixAt(j,mat.makeTranslation(p.x,p.y,p.z));
   });pulses.instanceMatrix.needsUpdate=true;
 }};
}
export function pathways(group,source){
 const names=[tr('看见杯子'),tr('听见铃声'),tr('伸手去拿'),tr('说出名字'),tr('记住位置')];
 const titles=[
 [tr('视觉中继'),tr('空间与动作'),tr('物体识别')],
 [tr('脑干到丘脑'),tr('听觉皮层'),tr('声音分析')],
 [tr('运动下行'),tr('感觉与运动'),tr('半球协同')],
 [tr('背侧语言通路'),tr('腹侧语言通路'),tr('发音运动')],
 [tr('内侧颞叶'),tr('穹隆方向'),tr('额颞联系')]
 ];
 const notes=[
 tr('杯子在哪里，是什么？视觉信息由丘脑到达枕叶，再由相互联系的背侧和腹侧通路分别参与空间处理与物体识别。'),
 tr('声音在脑干经过多级处理，经丘脑到达颞叶听觉皮层。图中省略了多处中继与双侧投射。'),
 tr('抓握依赖感觉反馈、两侧半球的协调与下行运动控制。图中只画出其中三组联系。'),
 tr('说出杯子的名字，需要把词义、音形和发音动作联系起来。这里展示左侧语言网络的部分联系。'),
 tr('记住杯子的位置涉及内侧颞叶和分布式网络。海马体与其他区域反复交换信息。')
 ];
 const shell=new T.Mesh(source.children[10].geometry,new T.MeshStandardMaterial({color:0x96b5c6,roughness:.5,transparent:true,opacity:.24,depthWrite:false}));
 group.add(shell);
 for(const i of [0,1]){
   group.add(new T.Mesh(source.children[i].geometry,new T.MeshStandardMaterial({color:0x89b2c3,transparent:true,opacity:.23,depthWrite:false})));
 }
 const groups=routes.map((paths,i)=>paths.map((p,j)=>{
   const item=bundle(p,palette[j],120+i*10+j);group.add(item.group);return item;
 }));
 let index=0,api;
 function choose(i){
   index=i;
   groups.forEach((arr,k)=>arr.forEach(item=>item.group.visible=i===k));
   [...$('tasks').children].forEach((b,k)=>b.setAttribute('aria-pressed',i===k));
   $('detail').textContent=notes[i];
   $('fibres').replaceChildren();
   titles[i].forEach((text,k)=>{
     const b=document.createElement('button');b.textContent=text;b.style.setProperty('--tint',css(palette[k]));
     b.setAttribute('aria-pressed',true);
     b.onclick=()=>{const o=groups[i][k].group;o.visible=!o.visible;b.setAttribute('aria-pressed',o.visible);api.invalidate()};
     $('fibres').append(b);
   });
   api.invalidate();
 }
 return {pins:[],size:[221,180],eye:[-1,.24,-.06],
 mount(a){
   api=a;
   $('options').innerHTML='<div id="tasks" class="segments"></div><div id="fibres"></div>';
   $('feedback').innerHTML='<p id="detail"></p><p class="limit">'+tr('连线为教学示意，点击色标可单独开关。位置、走向和速度不代表实测纤维追踪或脑活动。')+'</p>';
   names.forEach((name,i)=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>choose(i);$('tasks').append(b)});
   choose(0);
 },
 update(t){groups[index].forEach(obj=>obj.update(t))}};
}