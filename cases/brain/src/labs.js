import * as T from 'three';
import {tr} from '../../../src/i18n/core.js';
import {hh,graph,burst,plasticity,windowMs} from './physiology.js';
const $=id=>document.getElementById(id);
const V=(...p)=>new T.Vector3(...p);
const teal=0x49dfd1,gold=0xffad54,purple=0xb594ff;
const matrix=new T.Matrix4();
function batch(group,geometry,n,color,lit=true){
 const material=lit?new T.MeshStandardMaterial({color,roughness:.4}):new T.MeshBasicMaterial({color});
 const m=new T.InstancedMesh(geometry,material,n);
 m.frustumCulled=false;group.add(m);
 return m;
}
function place(m,i,x,y,z,s=1,r=s,d=s){
 m.setMatrixAt(i,matrix.makeScale(s,r,d).setPosition(x,y,z));
}
function input(name,min,max,step,val,unit,fn){
 const label=document.createElement('label');
 label.innerHTML='<span class="row">'+name+'<output></output></span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'">';
 const el=label.querySelector('input'),out=label.querySelector('output');
 out.textContent=val+unit;
 el.oninput=()=>{out.textContent=el.value+unit;fn(+el.value)};
 $('options').append(label);
}
function plots(){
 $('options').replaceChildren();
 $('feedback').innerHTML='<small id="reading"></small><canvas id="plot" width="680" height="276"></canvas><div id="key"></div><p id="detail"></p>';
}
function graphPaper(t){
 const g=$('plot').getContext('2d');
 g.fillStyle='#071419';g.fillRect(0,0,680,276);
 g.fillStyle='#223239';
 for(let i=1;i<8;i++)g.fillRect(85*i,0,1,276);
 g.fillStyle='#edffab';g.fillRect(t*676,0,2,276);
 return g;
}
function curve(g,samples,fn,c){
 g.strokeStyle=c;g.lineWidth=3;g.beginPath();
 samples.forEach((s,i)=>g.lineTo(i*677/(samples.length-1),fn(s)));g.stroke();
}
export function membrane(group){
 const bead=new T.SphereGeometry(1,10,7);
 // Lipids are placed around the transmembrane proteins.
 const heads=batch(group,bead,4200,0x94bdc6),tails=batch(group,new T.CylinderGeometry(.49,.33,1,5),8400,0x567080);
 const proteins=batch(group,new T.CapsuleGeometry(3,20,6,12),16,0xffffff);
 const ions=batch(group,bead,160,0xffffff);
 const offsets=[-46,46];
 let count=0;
 for(let j=-6;j<=6;j++)for(let i=-24;i<=24;i++){
   const x=i*4.25+Math.sin(j),z=j*4.25;
   if(offsets.some(cx=>Math.hypot(x-cx,z)<11))continue;
   for(const sign of [-1,1]){
     const y=sign*9+Math.sin(i*.55+j)*.42;
     place(heads,count,x,y,z,1.94);
     for(let k=0;k<2;k++)place(tails,count*2+k,x+k*1.8-.9,y*.5,z,1,7.6,1);
     count++;
   }
 }
 heads.count=count;tails.count=count*2;
 const particles=Array.from({length:160},(_,i)=>{
   const ion=i%2,sign=ion?-1:1;
   ions.setColorAt(i,new T.Color(ion?gold:teal));
   return {ion,x:99*Math.sin(i*72.39),y:sign*(16+42*((i*31)%79)/79),z:29*Math.cos(i*22.22)};
 });
 let signal,amp=12,conductance=1,api,sample;
 function solve(){signal=hh(amp,conductance);api.invalidate()}
 return {eye:[0,.26,1],size:[241,155],pins:[],
 mount(a){
   api=a;plots();solve();
   input(tr('刺激电流'),0,30,1,amp,' µA/cm²',v=>{amp=v;solve()});
   input(tr('钠通道最大电导'),0,100,5,conductance*100,'%',v=>{conductance=v/100;solve()});
   $('key').innerHTML='<b>V / mV</b> · <span style="color:#47bdb3">Na⁺</span> / <span style="color:#e9943d">K⁺</span> · µA/cm²';
   $('detail').textContent=tr('白线为电位，青色和橙色分别为钠、钾电流，向下表示内流。电刺激从第 5 毫秒持续到第 35 毫秒。试着将钠电导降至 20%。');
 },
 clock(){return sample.time.toFixed(1)+' ms'},
 update(t){
   sample=signal.samples[Math.round(t*800)];
   const g=graphPaper(t);
   g.fillStyle='#a3b9bd';g.font='18px monospace';
   for(const [y,text] of [[11,'+50'],[61,'0'],[130,'−70'],[206,'0']]){
     g.fillRect(0,y,680,1);g.fillText(text,6,y>25?y-4:y+18);
   }
   curve(g,signal.samples,s=>61-s.v,'#fff');
   curve(g,signal.samples,s=>206-s.na*.06,'#49dfd1');
   curve(g,signal.samples,s=>206-s.k*.06,'#ffad54');
   $('reading').textContent=sample.v.toFixed(1)+' mV    /    '+signal.spikes.length+' '+tr('次放电');
   const openness=[Math.min(1,sample.naGate*conductance*3),Math.min(1,sample.kGate*2)];
   for(let j=0;j<16;j++){
     const c=j>>3,r=3.65+openness[c]*4,a=j*Math.PI/4;
     place(proteins,j,offsets[c]+Math.cos(a)*r,0,Math.sin(a)*r);
     proteins.setColorAt(j,new T.Color(c?gold:teal).multiplyScalar(.7+openness[c]*1.7));
   }
   particles.forEach(({ion,x,y,z},i)=>{
     const phase=(t*32+i/20)%1;
     const traveling=i<Math.abs(ion?sample.k:sample.na)*.13;
     if(traveling)place(ions,i,offsets[ion]+Math.cos(i)*1.7,(ion?1:-1)*(phase-.5)*62,Math.sin(i)*1.7,1.35);
     else place(ions,i,x+Math.cos(t*18+i)*2,y+Math.sin(t*13+i)*2,z,1.42);
   });
   proteins.instanceColor.needsUpdate=proteins.instanceMatrix.needsUpdate=ions.instanceMatrix.needsUpdate=true;
 }};
}
export function populationLab(group){
 const {cells,edges}=graph,pts=cells.map(c=>V(...c.pos));
 const wire=[],lineColors=[];
 const links=edges.map(({a,b,delay})=>{
   const mid=pts[a].clone().lerp(pts[b],.5);mid.y+=Math.sin(a+b)*6;
   const path=new T.QuadraticBezierCurve3(pts[a],mid,pts[b]);
   const col=new T.Color(cells[a].inhibitory?purple:teal);
   for(let j=0;j<4;j++){
     wire.push(path.getPoint(j/4),path.getPoint((j+1)/4));lineColors.push(...col.toArray(),...col.toArray());
   }
   return {a,delay,path,col};
 });
 const geometry=new T.BufferGeometry().setFromPoints(wire);
 geometry.setAttribute('color',new T.Float32BufferAttribute(lineColors,3));
 group.add(new T.LineSegments(geometry,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.07,depthWrite:false,blending:T.AdditiveBlending})));
 const bodies=batch(group,new T.IcosahedronGeometry(1,1),256,0xffffff);
 const signals=batch(group,new T.IcosahedronGeometry(1,0),links.length*2,0xffffff,false);
 let api,interval=32,inhibition=1,repeats=0,delta=10,result;
 function run(){
   const w=plasticity(delta,repeats);
   result=burst(interval,inhibition,w/.45);
   $('key').textContent='A → B → C → D     '+result.totals.join(' / ');
   $('reading').textContent='w = '+w.toFixed(3)+'   ·   '+graph.edges.length+' '+tr('条连接');
   api.invalidate();
 }
 return {eye:[.1,.24,1],size:[220,142],pins:[],
 mount(a){
   api=a;plots();
   input(tr('输入间隔'),16,64,2,interval,' ms',v=>{interval=v;run()});
   input(tr('抑制强度'),0,2,.1,inhibition,' ×',v=>{inhibition=v;run()});
   input(tr('后突触相对时差'),-40,40,2,delta,' ms',v=>{delta=v;run()});
   input(tr('配对次数'),0,20,1,repeats,'',v=>{repeats=v;run()});
   $('detail').textContent=tr('每行是一个细胞，每个点是一次放电。四组各 64 个细胞。时差为正时重复配对增强组间连接，负时减弱。此处统一改变组间权重，模拟配对训练。');
   run();
 },
 clock(){return Math.round(api.time()*windowMs)+' ms'},
 update(t){
   const ms=t*windowMs,g=graphPaper(t);
   result.history.forEach((list,i)=>{
     const active=list.some(s=>s<=ms&&ms-s<3);
     const c=cells[i].inhibitory?purple:teal;
     place(bodies,i,...cells[i].pos,active?2.25:1.22);
     bodies.setColorAt(i,new T.Color(active?gold:c).multiplyScalar(active?2.5:.78));
     g.fillStyle=c===teal?'#49dfd1':'#b594ff';
     for(const s of list)g.fillRect(677*s/windowMs,i+10,3,1.6);
   });
   let n=0;
   for(const {a,delay,path,col} of links){
     for(const s of result.history[a]){
       if(s>ms)break;
       if(ms>=s+delay)continue;
       const p=path.getPoint((ms-s)/delay);
       place(signals,n,p.x,p.y,p.z,.72);signals.setColorAt(n++,col);
     }
   }
   signals.count=n;signals.instanceMatrix.needsUpdate=true;
   if(signals.instanceColor)signals.instanceColor.needsUpdate=true;
   bodies.instanceColor.needsUpdate=bodies.instanceMatrix.needsUpdate=true;
 }};
}