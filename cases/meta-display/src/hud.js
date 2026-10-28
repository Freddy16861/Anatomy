import * as T from 'three';
import {tr} from './i18n.js';
import {TILES} from './data.js';

// The right-eye display, drawn from the UI state (which itself comes only from decoded events).
// Additive blending: black is see-through, like light added by the waveguide.
const MSG=[['Alex',()=>tr('晚上七点，老地方见？')],['Mom',()=>tr('到家了吗？')],['Sam',()=>tr('照片收到了，太好看了！')],['Lee',()=>tr('明天的会改到十点')],['Jo',()=>tr('记得带伞')]];
function icon(x,id,cx,cy,r,col){x.save();x.strokeStyle=col;x.fillStyle=col;x.lineWidth=r*.12;x.lineCap='round';x.lineJoin='round';
  if(id==='ai'){x.beginPath();for(let i=0;i<=60;i++){const t=i/60*Math.PI*2,px=cx+Math.sin(t)*r*.55,py=cy+Math.sin(2*t)*r*.22;i?x.lineTo(px,py):x.moveTo(px,py);}x.stroke();}
  if(id==='camera'){x.strokeRect(cx-r*.5,cy-r*.32,r,r*.7);x.beginPath();x.arc(cx,cy+r*.03,r*.2,0,7);x.stroke();}
  if(id==='messages'){x.beginPath();x.moveTo(cx-r*.45,cy-r*.35);x.lineTo(cx+r*.45,cy-r*.35);x.lineTo(cx+r*.45,cy+r*.2);x.lineTo(cx-r*.1,cy+r*.2);x.lineTo(cx-r*.35,cy+r*.45);x.lineTo(cx-r*.3,cy+r*.2);x.lineTo(cx-r*.45,cy+r*.2);x.closePath();x.stroke();}
  if(id==='music'){x.beginPath();x.moveTo(cx-r*.15,cy+r*.3);x.lineTo(cx-r*.15,cy-r*.4);x.lineTo(cx+r*.35,cy-r*.5);x.lineTo(cx+r*.35,cy+r*.2);x.stroke();x.beginPath();x.arc(cx-r*.27,cy+r*.32,r*.13,0,7);x.arc(cx+r*.23,cy+r*.22,r*.13,0,7);x.fill();}
  if(id==='maps'){x.beginPath();x.moveTo(cx,cy-r*.5);x.lineTo(cx+r*.35,cy+r*.45);x.lineTo(cx,cy+r*.25);x.lineTo(cx-r*.35,cy+r*.45);x.closePath();x.stroke();}
  x.restore();}
export function drawHud(x,ui,{w=512,t=0}={}){
  x.fillStyle='#000';x.fillRect(0,0,w,w);if(!ui.on)return;
  const s=w/512,F=(n,wgt=500)=>`${wgt} ${n*s}px Inter,"Microsoft YaHei",sans-serif`;
  x.fillStyle='#e9f3ff';x.font=F(22,600);x.textAlign='left';x.fillText('10:24',28*s,46*s);x.textAlign='right';x.font=F(18);x.fillText('83%',w-28*s,46*s);
  if(ui.screen==='home'){const n=TILES.length,gap=92*s,cx0=w/2-gap*(n-1)/2;
    TILES.forEach((tl,i)=>{const on=i===ui.sel,r=(on?40:30)*s,cx=cx0+i*gap,cy=250*s;x.fillStyle=on?'#ffffff28':'#ffffff10';x.beginPath();x.arc(cx,cy,r,0,7);x.fill();if(on){x.strokeStyle='#bfe3ff';x.lineWidth=3*s;x.stroke();}icon(x,tl.id,cx,cy,r*1.1,on?'#ffffff':'#9fb2c4');});
    x.textAlign='center';x.fillStyle='#ffffff';x.font=F(28,600);x.fillText(TILES[ui.sel].name,w/2,340*s);x.fillStyle='#93a7ba';x.font=F(17);x.fillText(tr('捏食指打开 · 拇指滑动切换'),w/2,378*s);}
  else{x.textAlign='left';x.fillStyle='#ffffff';x.font=F(26,600);const title=TILES.find(tl=>tl.id===ui.screen)?.name||'';x.fillText(title,28*s,96*s);
    const rows=MSG.slice(Math.min(ui.scroll,MSG.length-3));rows.slice(0,3).forEach(([who,msg],i)=>{const y=(130+i*98)*s;x.fillStyle=i===0?'#ffffff22':'#ffffff10';roundRect(x,24*s,y,w-48*s,82*s,16*s);x.fill();
      x.fillStyle='#bfe3ff';x.font=F(19,600);x.fillText(who,44*s,y+32*s);x.fillStyle='#e9f3ff';x.font=F(20);x.fillText(msg(),44*s,y+62*s);});}
  if(ui.volume||ui.toast==='volume'){const k=ui.vol/15,y=w-70*s;x.fillStyle='#ffffff18';roundRect(x,60*s,y,w-120*s,26*s,13*s);x.fill();x.fillStyle='#bfe3ff';roundRect(x,60*s,y,(w-120*s)*Math.max(.06,k),26*s,13*s);x.fill();x.fillStyle='#fff';x.font=F(17);x.textAlign='center';x.fillText(tr(`音量 {0}`,ui.vol),w/2,y-12*s);}
}
function roundRect(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath();}
export function createHud(size=.09){
  const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d'),tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,side:T.DoubleSide});
  const mesh=new T.Mesh(new T.PlaneGeometry(size,size),mat);mesh.renderOrder=5;
  const frame=new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(size,size)),new T.LineBasicMaterial({color:0x6f8fa8,transparent:true,opacity:.35}));mesh.add(frame);
  let key='';
  function draw(ui,fade=1){const k=JSON.stringify([ui.on,ui.screen,ui.sel,ui.scroll,ui.vol,ui.volume,ui.toast==='volume']);if(k!==key){key=k;drawHud(ctx,ui);tex.needsUpdate=true;}mat.opacity=fade;frame.material.opacity=.35*fade;}
  return {mesh,draw,canvas:c};
}
