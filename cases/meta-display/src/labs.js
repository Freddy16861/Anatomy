import {tr} from './i18n.js';
import {waveguide,trials,synth,decode,GESTURES,CLASSES,TEMPLATES,PODS,EMG,PUBLIC,WG} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const css=v=>getComputedStyle(document.body).getPropertyValue(v).trim()||'#888';

// 16 sEMG traces (µV) ending at time t; detected events as markers. Shared by the stage panel and the EMG lab.
export function drawTraces(ctx,sig,{t=sig.T,span=1.2,events=[],w=ctx.canvas.width,h=ctx.canvas.height,scale=60,bg='#10171a'}={}){
  ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);const rows=16,rh=h/rows,i1=Math.min(sig.N-1,Math.floor(t*sig.fs)),i0=Math.max(0,i1-Math.floor(span*sig.fs)),n=i1-i0;if(n<2)return;
  ctx.strokeStyle='#ffffff10';ctx.lineWidth=1;for(let r=0;r<=rows;r++){ctx.beginPath();ctx.moveTo(0,r*rh);ctx.lineTo(w,r*rh);ctx.stroke();}
  for(const e of events){const x=(e.t-(t-span))/span*w;if(x<0||x>w)continue;ctx.fillStyle='#f0b45a33';ctx.fillRect(x-1,0,2,h);ctx.fillStyle='#f0b45a';ctx.font='10px monospace';ctx.fillText(e.g,Math.min(w-48,x+3),10);}
  const step=Math.max(1,Math.floor(n/w));
  for(let c=0;c<rows;c++){const x=sig.ch[c],y0=(c+.5)*rh;ctx.strokeStyle=`hsl(${190+c*4},70%,${62+(c%2)*8}%)`;ctx.lineWidth=1;ctx.beginPath();
    for(let k=0;k<w;k++){const a=i0+Math.floor(k/w*n);let lo=Infinity,hi=-Infinity;for(let j=a;j<Math.min(i1,a+step);j++){const v=x[j];if(v<lo)lo=v;if(v>hi)hi=v;}
      const ya=y0-hi/scale*rh*.5,yb=y0-lo/scale*rh*.5;if(k)ctx.lineTo(k,ya);else ctx.moveTo(k,ya);ctx.lineTo(k,yb);}
    ctx.stroke();}
}

export function initWaveguideLab(){
  const cv=$('w-canvas');if(!cv)return null;const ctx=cv.getContext('2d');let last=null;
  function run(){const rows=+$('w-rows').value,r=+$('w-r').value/100,mode=$('w-mode').value,W=waveguide({rows,r,mode});last={rows,r,mode,...W};
    $('w-rows-v').textContent=rows;$('w-r-v').textContent=`${fmt(r*100,0)}%`;
    $('w-nits').textContent=Math.round(W.nits).toLocaleString();$('w-eta').textContent=`${fmt(W.eta*100,1)}%`;$('w-unif').textContent=`${fmt(W.uniformity*100,0)}%`;$('w-leak').textContent=`${Math.round(W.leakNits)}`;
    draw(W,rows);}
  function draw(W,rows){const w=cv.width,h=cv.height;ctx.fillStyle='#10171a';ctx.fillRect(0,0,w,h);
    // left: the lens with input, slats and rows; cell brightness from the facet grid
    const ox=24,oy=36,cw=(w*.58-ox*2)/WG.slats.n,ch=(h-oy-60)/rows,max=Math.max(...W.grid.flat());
    ctx.fillStyle='#9fb2c4';ctx.font='11px monospace';ctx.fillText(tr('出射区：亮度分布（每格 = 一面扩展镜 × 一面出射镜）'),ox,22);
    W.grid.forEach((col,i)=>col.forEach((v,j)=>{const k=v/max;ctx.fillStyle=`rgba(191,227,255,${.08+.92*k})`;ctx.fillRect(ox+i*cw+1,oy+j*ch+1,cw-2,ch-2);}));
    ctx.fillStyle='#d38b68';ctx.fillRect(ox-14,oy-12,10,10);ctx.fillStyle='#9fb2c4';ctx.fillText(tr('光从这里进'),ox,oy-4+0);
    // right: share sent out by each output row
    const bx=w*.62,bw=w*.34,bh=(h-oy-60)/rows,m2=Math.max(...W.s2);ctx.fillText(tr('每面出射镜送出的份额'),bx,22);
    W.s2.forEach((v,j)=>{ctx.fillStyle='#ffffff10';ctx.fillRect(bx,oy+j*bh+2,bw,bh-4);ctx.fillStyle='#d38b68';ctx.fillRect(bx,oy+j*bh+2,bw*v/m2,bh-4);ctx.fillStyle='#e9f3ff';ctx.fillText(`${fmt(v*100,1)}%`,bx+4,oy+j*bh+bh/2+4);});
    ctx.fillStyle='#9fb2c4';ctx.fillText(tr(`剩下 {0}% 没被取出，在波导末端损失`,fmt((1-W.e2)*100,0)),ox,h-20);}
  ['w-rows','w-r','w-mode'].forEach(id=>$(id).addEventListener('input',run));document.querySelectorAll('[data-wpreset]').forEach(b=>b.onclick=()=>{const [rows,r,mode]=b.dataset.wpreset.split(',');$('w-rows').value=rows;$('w-r').value=r;$('w-mode').value=mode;run();});
  run();return {state:()=>last};
}

export function initEmgLab(){
  const cv=$('e-canvas');if(!cv)return null;const ctx=cv.getContext('2d');let last=null;
  function run(){const g=$('e-g').value,rot=+$('e-rot').value,fit=+$('e-fit').value/100,R=trials({g,rot,fit});last=R;
    $('e-rot-v').textContent=`${rot}°`;$('e-fit-v').textContent=fit<.3?tr('贴紧'):fit<.65?tr('略松'):tr('很松');
    $('e-acc').textContent=`${Math.round(R.acc*R.n)} / ${R.n}`;$('e-lat').textContent=Number.isFinite(R.fromOnsetMs)?`${Math.round(R.fromOnsetMs)} ms`:'—';$('e-false').textContent=tr(`{0} 次`,R.falses);
    const wrong=Object.entries(R.conf).filter(([k,v])=>k!==g&&v>0).map(([k,v])=>`${k==='miss'?tr('没检测到'):GESTURES[k].title} × ${v}`);$('e-conf').textContent=wrong.length?tr(`被认成：{0}`,wrong.join(tr('，'))):tr('全部认对');
    const sc=[{g,t0:.3,d:.25}],sig=synth({script:sc,T:.9,rot,fit,seed:101}),d=decode(sig);
    const w=cv.width,h=cv.height,split=w*.62;const tmp=document.createElement('canvas');tmp.width=split;tmp.height=h;drawTraces(tmp.getContext('2d'),sig,{t:.9,span:.9,events:d.events,scale:80});
    ctx.fillStyle='#10171a';ctx.fillRect(0,0,w,h);ctx.drawImage(tmp,0,0);
    // polar: measured channel pattern (filled) vs this gesture's template (outline), 16 spokes around the wrist
    const f=d.feats[Math.min(d.feats.length-1,Math.round((.3+.12)*PUBLIC.fs/EMG.stride)-3)].f,n=Math.hypot(...f)||1,cx=split+(w-split)/2,cy=h/2,R0=Math.min(w-split,h)*.4;
    ctx.strokeStyle='#ffffff18';for(const k of [.33,.66,1]){ctx.beginPath();ctx.arc(cx,cy,R0*k,0,7);ctx.stroke();}
    const pt=(c,v)=>{const a=PODS[c].theta*Math.PI/180;return [cx+Math.sin(a)*R0*v,cy-Math.cos(a)*R0*v];};
    ctx.beginPath();TEMPLATES[g].forEach((v,c)=>{const [x,y]=pt(c,v*1.6);c?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.strokeStyle='#f0b45a';ctx.lineWidth=2;ctx.stroke();
    ctx.beginPath();f.forEach((v,c)=>{const [x,y]=pt(c,v/n*1.6);c?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.fillStyle='#8fd3ff44';ctx.fill();ctx.strokeStyle='#8fd3ff';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle='#9fb2c4';ctx.font='11px monospace';ctx.textAlign='center';ctx.fillText(tr('手背'),cx,cy-R0-8);ctx.fillText(tr('掌心'),cx,cy+R0+16);ctx.textAlign='left';ctx.fillText(tr('拇指侧'),cx+R0+4,cy+4);ctx.textAlign='left';}
  ['e-g','e-rot','e-fit'].forEach(id=>$(id).addEventListener('input',run));document.querySelectorAll('[data-epreset]').forEach(b=>b.onclick=()=>{const [rot,fit]=b.dataset.epreset.split(',');$('e-rot').value=rot;$('e-fit').value=fit;run();});
  run();return {state:()=>last};
}
