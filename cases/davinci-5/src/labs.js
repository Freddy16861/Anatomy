import { tr } from './i18n.js';
import {teleop,retraction,insufflate,FF,PUBLIC,GAS,SCALES} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const css=k=>getComputedStyle(document.body).getPropertyValue(k).trim()||'#888';
function ctx2d(c){const r=c.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),w=Math.max(10,Math.round(r.width)),h=Math.round(w*30/52);if(c.width!==w*d||c.height!==h*d){c.width=w*d;c.height=h*d;}const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,w,h);return {x,w,h};}

// Lab 1: the same figure-eight drawn by a trembling hand, scaled and low-pass filtered on its way to the tip.
export function initTeleopLab(){const c=$('t-canvas');if(!c)return null;let st={scale:3,amp:.3,fc:6,filter:true},res=null;
  function draw(){const {x,w,h}=ctx2d(c),ink=css('--ink'),mut=css('--muted'),acc=css('--accent'),pw=w/2-18;
    const panel=(ox,pts,ideal,span,title,sub,col)=>{x.strokeStyle=css('--line');x.strokeRect(ox,26,pw,h-50);x.fillStyle=mut;x.font='11px Inter,sans-serif';x.fillText(title,ox,16);x.fillText(sub,ox,h-8);
      const cx=ox+pw/2,cy=26+(h-50)/2,k=Math.min(pw,h-50)/span*.9;x.strokeStyle=mut+'66';x.setLineDash([3,4]);x.beginPath();ideal.forEach(([a,b],i)=>i?x.lineTo(cx+a*k,cy-b*k):x.moveTo(cx+a*k,cy-b*k));x.stroke();x.setLineDash([]);
      x.strokeStyle=col;x.lineWidth=1.3;x.beginPath();pts.forEach(([a,b],i)=>i?x.lineTo(cx+a*k,cy-b*k):x.moveTo(cx+a*k,cy-b*k));x.stroke();x.lineWidth=1;
      x.fillStyle=mut;x.fillRect(ox+10,h-34,span/6*k,2);x.fillText(`${fmt(span/6,span/6<1?2:0)} mm`,ox+14+span/6*k,h-30);};
    const ih=res.hand.map((_,i)=>[res.ideal[i][0]*res.scale,res.ideal[i][1]*res.scale]);
    panel(6,res.hand,ih,66,tr('手柄（医生的手）'),tr(`手抖 ≈ {0} 微米`,fmt(res.handUm,0)),acc);
    panel(w/2+12,res.tip,res.ideal,66/res.scale,tr(`器械尖端（缩小 {0} 倍）`,res.scale),tr(`手抖 ≈ {0} 微米 · 滞后 {1} ms`,fmt(res.tremorUm,0),fmt(res.lagMs,0)),'#3f8fd8');}
  function run(){res=teleop(st);$('t-tip').textContent=tr(`{0} 微米`,fmt(res.tremorUm,0));$('t-hand').textContent=tr(`{0} 微米`,fmt(res.handUm,0));$('t-lag').textContent=`${fmt(res.lagMs,0)} ms`;$('t-travel').textContent=`${fmt(res.tipTravel,1)} mm`;
    $('t-amp-v').textContent=`${fmt(st.amp,2)} mm`;$('t-fc-v').textContent=st.filter?`${st.fc} Hz`:tr('关');draw();}
  $('t-scale').onchange=e=>{st.scale=+e.target.value;run();};$('t-amp').oninput=e=>{st.amp=+e.target.value/100;run();};$('t-fc').oninput=e=>{st.fc=+e.target.value;run();};$('t-filter').onchange=e=>{st.filter=e.target.checked;$('t-fc').disabled=!st.filter;run();};
  document.querySelectorAll('[data-tpreset]').forEach(b=>b.onclick=()=>{const [s,a,f,on]=b.dataset.tpreset.split(',');st={scale:+s,amp:+a,fc:+f,filter:on==='1'};$('t-scale').value=s;$('t-amp').value=Math.round(+a*100);$('t-fc').value=f;$('t-filter').checked=st.filter;$('t-fc').disabled=!st.filter;run();});
  new ResizeObserver(()=>res&&draw()).observe(c);run();
  return {state:()=>({...st,tremorUm:res.tremorUm,handUm:res.handUm,lagMs:res.lagMs,tipTravel:res.tipTravel})};}

// Lab 2: five retraction trials on tissues from soft to stiff, at the chosen Force Feedback setting.
export function initForceLab(){const c=$('f-canvas');if(!c)return null;let level='Medium',res=null,off=retraction('Off');
  function draw(){const {x,w,h}=ctx2d(c),mut=css('--muted'),acc=css('--accent'),ink=css('--ink'),L=40,B=h-26,Tt=FF.T,fmax=12;
    x.strokeStyle=css('--line');x.beginPath();x.moveTo(L,10);x.lineTo(L,B);x.lineTo(w-8,B);x.stroke();x.fillStyle=mut;x.font='11px Inter,sans-serif';
    for(let f=0;f<=fmax;f+=3){const y=B-(f/fmax)*(B-14);x.fillText(`${f} N`,4,y+4);x.strokeStyle=css('--line')+'88';x.beginPath();x.moveTo(L,y);x.lineTo(w-8,y);x.stroke();}
    x.fillText(tr('时间 →'),w-60,h-6);const X=t=>L+t/Tt*(w-L-12),Y=f=>B-Math.min(f,fmax)/fmax*(B-14);
    const y65=Y(PUBLIC.ffCeiling);x.strokeStyle='#d04a3a';x.setLineDash([5,4]);x.beginPath();x.moveTo(L,y65);x.lineTo(w-8,y65);x.stroke();x.setLineDash([]);x.fillStyle='#d04a3a';x.fillText(tr('6.5 N：系统不再定量'),L+6,y65-5);
    off.trials.forEach(t=>{x.strokeStyle=mut+'77';x.beginPath();t.f.forEach((f,i)=>i?x.lineTo(X(i*t.dt),Y(f)):x.moveTo(X(0),Y(f)));x.stroke();});
    res.trials.forEach((t,k)=>{x.strokeStyle=level==='Off'?mut:acc;x.lineWidth=1.6;x.beginPath();t.f.forEach((f,i)=>i?x.lineTo(X(i*t.dt),Y(f)):x.moveTo(X(0),Y(f)));x.stroke();x.lineWidth=1;});
    x.fillStyle=mut;x.fillText(tr('灰线：力反馈关闭'),L+6,22);}
  function run(){res=retraction(level);$('f-mean').textContent=`${fmt(res.mean,2)} N`;$('f-max').textContent=`${fmt(res.max,1)} N`;$('f-less').textContent=level==='Off'?'—':`−${Math.round((1-res.mean/off.mean)*100)}%`;
    document.querySelectorAll('[data-ff]').forEach(b=>b.classList.toggle('active',b.dataset.ff===level));draw();}
  document.querySelectorAll('[data-ff]').forEach(b=>b.onclick=()=>{level=b.dataset.ff;run();});new ResizeObserver(()=>res&&draw()).observe(c);run();
  return {state:()=>({level,mean:res.mean,max:res.max})};}

// Lab 3: the integrated insufflator — set pressure, flow preset, smoke evacuation; an instrument exchange leaks.
export function initGasLab(){const c=$('g-canvas');if(!c)return null;let st={pSet:PUBLIC.pSet,flow:20,smoke:true},res=null;
  function draw(){const {x,w,h}=ctx2d(c),mut=css('--muted'),acc=css('--accent'),L=40,B=h-26,pmax=22;
    x.strokeStyle=css('--line');x.beginPath();x.moveTo(L,10);x.lineTo(L,B);x.lineTo(w-8,B);x.stroke();x.fillStyle=mut;x.font='11px Inter,sans-serif';
    const X=t=>L+t/GAS.T*(w-L-12),Y=p=>B-p/pmax*(B-14);for(let p=0;p<=20;p+=5){x.fillText(`${p}`,14,Y(p)+4);x.strokeStyle=css('--line')+'88';x.beginPath();x.moveTo(L,Y(p));x.lineTo(w-8,Y(p));x.stroke();}x.fillText('mmHg',4,10);
    for(let t=0;t<=60;t+=10)x.fillText(`${t}s`,X(t)-6,h-8);
    const band=(a,d,col,label)=>{x.fillStyle=col;x.fillRect(X(a),14,X(a+d)-X(a),B-14);x.fillStyle=mut;x.fillText(label,X(a)+2,24);};
    band(GAS.swap[0],GAS.swap[1],'#d04a3a22',tr('换器械'));if(st.smoke)GAS.smoke.forEach(([a,d],k)=>band(a,d,'#3f8fd822',k?'':tr('电凝排烟')));
    x.strokeStyle=mut;x.setLineDash([4,4]);x.beginPath();x.moveTo(L,Y(st.pSet));x.lineTo(w-8,Y(st.pSet));x.stroke();x.setLineDash([]);
    x.strokeStyle=acc;x.lineWidth=1.8;x.beginPath();res.P.forEach((p,i)=>i?x.lineTo(X(i*res.dt),Y(p)):x.moveTo(X(0),Y(p)));x.stroke();x.lineWidth=1;}
  function run(){res=insufflate(st);$('g-reach').textContent=res.tReach==null?tr('未达到'):tr(`{0} 秒`,fmt(res.tReach,1));$('g-used').textContent=tr(`{0} 升`,fmt(res.used,1));$('g-dip').textContent=`${fmt(res.dip,1)} mmHg`;$('g-vol').textContent=tr(`{0} 升`,fmt(res.volume,1));
    $('g-p-v').textContent=`${st.pSet} mmHg`;document.querySelectorAll('[data-flow]').forEach(b=>b.classList.toggle('active',+b.dataset.flow===st.flow));draw();}
  $('g-p').oninput=e=>{st.pSet=+e.target.value;run();};$('g-smoke').onchange=e=>{st.smoke=e.target.checked;run();};document.querySelectorAll('[data-flow]').forEach(b=>b.onclick=()=>{st.flow=+b.dataset.flow;run();});
  new ResizeObserver(()=>res&&draw()).observe(c);run();
  return {state:()=>({...st,tReach:res.tReach,dip:res.dip,used:res.used})};}
