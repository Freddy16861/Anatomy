import * as T from 'three';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import {tr} from '../../../src/i18n/core.js';
const N=193*229*193, dims=[193,229,193], offset=[96,132,78];
const anchors=[[73,70,42],[96,101,45],[84,113,85],[71,109,64],[73,126,59],[96,127,94],[89,111,96],[83,141,88],[72,131,78],[68,111,98],[62,117,94]];
const colors=[0xe2a676,0xf6d897,0x62e1c5,0xf77e69,0xf2cd55,0xfff0bb,0x6dabfa,0xb893f2,0x5cccd4,0xd5bfa2,0xe9ae99];
const world=([x,y,z])=>new T.Vector3(x-96,z-82,114-y);
const index=([x,y,z])=>x+193*(y+229*z);
const $=s=>document.getElementById(s);
const axes=[[1,2],[0,2],[0,1]];
const directions=[[-1,0,0],[0,0,1],[0,1,0]];
const css=c=>'#'+c.toString(16).padStart(6,'0');
export function atlas(group){
 const names=[tr('小脑'),tr('脑干'),tr('丘脑'),tr('海马体'),tr('杏仁核'),tr('胼胝体'),tr('脑室'),tr('尾状核'),tr('壳核与苍白球'),tr('大脑白质'),tr('大脑外形')];
 const desc=[
 tr('小脑位于大脑后下方。它参与修正动作误差，也参与运动学习。'),
 tr('脑干向下连接脊髓，许多上行与下行通路穿过这里。'),
 tr('丘脑分布在第三脑室两侧。大多数感觉信息在到达皮层前会在这里中继。'),
 tr('海马体沿颞叶内侧弯曲，参与形成情景记忆和空间表征。对照冠状面寻找左右两侧。'),
 tr('杏仁核在海马体前方，参与学习哪些线索具有情绪意义。'),
 tr('这束弓形白质跨过中线，让两侧大脑皮层交换信息。切到正中矢状面观察。'),
 tr('脑室是充满脑脊液的相通腔隙。蓝色显示腔隙形状。'),
 tr('尾状核沿着侧脑室弯曲，是基底节的一部分，参与行动选择与学习。'),
 tr('壳核与苍白球相邻，在基底节回路中承担不同的输入与输出功能。此处合并显示。'),
 tr('白质主要由神经纤维组成。浅色模型显示分割出的组织体积，不能据此推断单根纤维的走向。'),
 tr('外形由两侧大脑皮层及白质联合重建。选择下一个皮层视图，可以比较脑沟展开前后的位置。')
 ];
 const axisNames=[tr('矢状面'),tr('冠状面'),tr('水平面')];
 const data=gunzipSync(Uint8Array.from(atob(__ATLAS__),c=>c.charCodeAt(0)));
 const image=data.subarray(0,N),seg=data.subarray(N,N*2);
 const bytes=new DataView(data.buffer,data.byteOffset,data.length);
 let cursor=N*2;
 const meshes=colors.map((c,i)=>{
   const n=bytes.getUint32(cursor,true),m=bytes.getUint32(cursor+4,true);cursor+=8;
   const pos=new Float32Array(n*3),col=pos.slice(),base=new T.Color(c);
   for(let j=0;j<n;j++){
     for(let k=0;k<3;k++)pos[3*j+k]=bytes.getInt16(cursor+2*k,true)/100;
     const ao=bytes.getInt16(cursor+6,true)/10000;
     base.clone().multiplyScalar(T.MathUtils.clamp(1.52-ao*1.9,.14,1.17)).toArray(col,3*j);
     cursor+=8;
   }
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.BufferAttribute(pos,3));
   geo.setAttribute('color',new T.BufferAttribute(col,3));
   geo.setIndex(new T.BufferAttribute(new Uint32Array(data.slice(cursor,cursor+m*4).buffer),1));cursor+=4*m;
   geo.computeVertexNormals();
   const obj=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.62,side:T.DoubleSide}));
   group.add(obj);return obj;
 });
 const plane=new T.Plane(),geo=new T.PlaneGeometry(1,1);
 const cut=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,alphaTest:.1}));
 group.add(cut);
 const canvases=axes.map(([u,v])=>{
    const el=document.createElement('canvas');el.width=dims[u];el.height=dims[v];
    const texture=new T.CanvasTexture(el);texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
    return {el,texture,ctx:el.getContext('2d')};
 });
 let coord=[96,112,82],axis=0,selected=-1,mode=0,amount=.36,overlay=true,last='',ctx;
 function slice(k){
   const {el,texture,ctx}=canvases[k],w=el.width,h=el.height;
   const pixels=ctx.createImageData(w,h),p=coord.slice(),[u,v]=axes[k];
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      p[u]=k===0?w-x-1:x;p[v]=h-y-1;
      const id=index(p),g=image[id],s=seg[id]-1,a=overlay&&s>=0&&s<10?(selected===s?.86:selected<0?.48:.12):0;
      const j=(x+y*w)*4;
      for(let b=0;b<3;b++)pixels.data[j+b]=Math.max(0,(g-55)*1.35)*(1-a)+a*((colors[s]>>(16-b*8))&255);
      pixels.data[j+3]=g?255:0;
   }
   ctx.putImageData(pixels,0,0);texture.needsUpdate=true;
   const thumb=$('slice'+k),dc=thumb.getContext('2d');
   dc.clearRect(0,0,w,h);dc.drawImage(el,0,0);
   dc.fillStyle='#bfff78b5';dc.fillRect(k===0?w-1-coord[u]:coord[u],0,1,h);dc.fillRect(0,h-1-coord[v],w,1);
 }
 function refresh(){
   const focus=world(coord);
   const key=coord.join()+':'+selected+':'+overlay;
   if(last!==key){for(let k=0;k<3;k++)slice(k);last=key}
   const normal=new T.Vector3(...directions[axis]);
   plane.setFromNormalAndCoplanarPoint(normal.clone().negate(),focus);
   cut.visible=mode===1;
   cut.material.map=canvases[axis].texture;
   cut.position.set(0,14,0);
   if(axis===0)cut.position.x=focus.x-.35;
   if(axis===1)cut.position.z=focus.z+.35;
   if(axis===2)cut.position.y=focus.y+.35;
   cut.rotation.set(axis===2?-Math.PI/2:0,axis===0?-Math.PI/2:0,0);
   cut.scale.set(dims[axes[axis][0]],dims[axes[axis][1]],1);
   const moves=[[0,-19,30],[0,-50,-3],[0,10,0],[-10,-8,15],[0,-10,-28],[0,39,0],[0,21,0],[0,10,-18],[14,0,0],[0,61,0],[0,96,0]];
   meshes.forEach((o,i)=>{
     o.visible=mode===1?i!==9:mode===0?i!==9:(i<9||i===selected);
     o.position.set(...moves[i]).multiplyScalar(mode===2?amount:0);
     const m=o.material,ghost=mode===0&&i===10;
     m.transparent=ghost;m.depthWrite=!ghost;m.opacity=ghost?.19:1;
     m.clippingPlanes=mode===1?[plane]:[];
     m.color.setScalar(selected===-1||i===selected?1:.32);
     m.emissive.setHex(colors[i]).multiplyScalar(i===selected?.27:0);
     m.needsUpdate=true;
   });
   $('atlasInfo').textContent=selected<0?tr('点选结构可定位三个切面。模板来自多人平均，颜色表示图谱分区。'):desc[selected];
   $('coord').textContent='MNI  '+coord.map((n,i)=>n-offset[i]).join('  /  ')+' mm';
   $('region').textContent=names[seg[index(coord)]-1]||'—';
   $('separation').hidden=mode!==2;
   $('orient').hidden=mode!==1;
   for(const [id,index] of [['stylePick',mode],['orient',axis],['structures',selected]]){
     [...$(id).children].forEach((b,j)=>b.setAttribute('aria-pressed',index===j));
   }
   ctx.invalidate();
 }
 function orient(flat=false){
   ctx.play(false);
   const d=directions[axis];
   ctx.look(mode===1?(flat?d:[[-1,.16,-.25],[.23,.12,1],[.1,1,.2]][axis]):mode===2?[-.9,.26,-.48]:[-1,.32,-.48],mode===2?240:215,mode===2?210:182);
 }
 function buttons(id,items,action){
   $(id).replaceChildren();
   items.forEach((s,i)=>{
     const b=document.createElement('button');b.textContent=s;
     if(id==='structures')b.style.setProperty('--tint',css(colors[i]));
     b.onclick=()=>action(i);$(id).append(b);
   });
 }
 function setMode(i){
   mode=i;group.rotation.y=0;orient();refresh();
 }
 function choose(i){
   selected=i;
   if(i>=0)coord=anchors[i].slice();
   if(mode===0&&i>=9)mode=2;
   if(mode===1)ctx.play(false);
   refresh();
 }
 const pins=[0,1,3,5].map(i=>world(anchors[i]));
 return {pins,size:[215,182],eye:[-1,.32,-.48],
 syncLabels(i){
   const b=$('pins').children[i],k=selected>=0?selected:[0,1,3,5][i];
   b.dataset.skip=mode===1||selected>=0&&i!==0?'1':'0';
   if(b.textContent!==names[k]){b.textContent=names[k];b.style.setProperty('--tint',css(colors[k]));b.onclick=()=>choose(k===selected?-1:k)}
   pins[i].copy(world(anchors[k])).add(meshes[k].position);
 },
 mount(api){
   pins.forEach(()=>{const b=document.createElement('button');b.className='pin';$('pins').append(b)});
   ctx=api;mode=0;axis=0;coord=[96,112,82];selected=-1;last='';group.rotation.y=0;
   $('options').innerHTML='<div class="segments" id="stylePick"></div><div class="segments" id="orient"></div><label id="separation">'+tr('分层距离')+'<input type="range" min="0" max="100" value="'+amount*100+'"></label><div id="structures"></div>';
   $('feedback').innerHTML='<p id="atlasInfo"></p>';
   const area=$('atlasPanel');area.hidden=false;
   area.innerHTML='<div class="row"><h2>'+tr('同一点，三个切面')+'</h2><button id="paint"></button></div><div id="scans"></div><div class="row"><output id="coord"></output><strong id="region"></strong></div><p>'+tr('点击任意切面移动十字线。选中切面后拖动上方时间轴，逐层浏览。左右以模板坐标为准。')+'</p>';
   const paint=()=>{$('paint').textContent=overlay?tr('关闭分区'):tr('显示分区')};
   paint();$('paint').onclick=()=>{overlay=!overlay;paint();refresh()};
   canvases.forEach(({el},k)=>{
     const box=document.createElement('div'),b=document.createElement('button');
     b.textContent=axisNames[k]+'   ↗';b.onclick=()=>{axis=k;setMode(1);orient(true)};
     const thumb=el.cloneNode();thumb.id='slice'+k;thumb.ariaLabel=axisNames[k];
     thumb.onclick=e=>{
       const [u,v]=axes[k],rect=thumb.getBoundingClientRect();
       const x=Math.floor((e.clientX-rect.left)/rect.width*thumb.width);
       coord[u]=T.MathUtils.clamp(k===0?thumb.width-1-x:x,0,thumb.width-1);
       coord[v]=T.MathUtils.clamp(thumb.height-1-Math.floor((e.clientY-rect.top)/rect.height*thumb.height),0,thumb.height-1);
       selected=seg[index(coord)]-1;axis=k;setMode(1);
     };
     box.append(b,thumb);$('scans').append(box);
   });
   buttons('stylePick',[tr('透视'),tr('剖切'),tr('分层')],setMode);
   buttons('orient',axisNames,i=>{axis=i;orient(true);refresh()});
   buttons('structures',names,i=>choose(i===selected?-1:i));
   $('separation').querySelector('input').oninput=e=>{amount=e.target.value/100;refresh()};
   refresh();
 },
 pick(hit){const i=meshes.indexOf(hit);if(i>=0&&!(mode===0&&i===10))choose(i)},
 objects(){return mode===1?[]:meshes.filter((o,i)=>o.visible&&!(mode===0&&i===10))},
 seek(p){
   if(mode===1){coord[axis]=Math.round(p*(dims[axis]-1));refresh()}
   else group.rotation.y=p*2*Math.PI;
 },
 progress(){return mode===1?coord[axis]/(dims[axis]-1):group.rotation.y/(2*Math.PI)},
 clock(){return mode===1?(coord[axis]-offset[axis])+' mm':Math.round(group.rotation.y*180/Math.PI)+'°'},
 update(){},reset(){setMode(mode)},preset(i){setMode(i)}
 };
}
