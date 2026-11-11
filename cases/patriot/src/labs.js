import {tr} from './i18n.js';
import {gateShift,GATE_LEN,GATE_V,clockError,GAO_TABLE,engage,THREATS,INTERCEPTORS,detectRange,horizon,PUBLIC,REACTION} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
export const CLOCK_PRESETS=Object.freeze({fresh:[1,2000,false],israel:[8,2000,false],twenty:[20,2000,false],dhahran:[100,2000,false],patched:[100,2000,true]});
export const ENGAGE_PRESETS=Object.freeze({tbm:['tbm','mse',6],gemt:['tbm','gemt',6],late:['tbm','mse',42],cruise:['cruise','mse',6],drone:['drone','gemt',6]});

// Lab 1: the 24-bit clock. Run time and closing speed → time error, range-gate shift, tracked or lost.
export function initClockLab(){
  const cv=$('k-canvas');if(!cv)return null;const ctx=cv.getContext('2d');let last=null;
  function run(){const hours=+$('k-hours').value,v=+$('k-v').value,patched=$('k-patch').checked,g=gateShift(hours,v),err=patched?0:g.err,shift=patched?0:g.shift,frac=shift/GATE_LEN,lost=frac>=.5;
    last={hours,v,patched,err,shift,frac,lost};
    $('k-hours-v').textContent=tr(`{0} 小时`,hours);$('k-v-v').textContent=`${v.toLocaleString()} m/s`;
    $('k-err').textContent=`${fmt(err,4)} s`;$('k-shift').textContent=`${fmt(shift,0)} m`;$('k-frac').textContent=`${fmt(frac*100,0)}%`;$('k-res').textContent=lost?tr('跟丢'):tr('跟住');
    const n=[];if(patched)n.push(tr('补丁版软件在两处都用同一种换算，误差互相抵消：窗口不再漂移'));else if(lost)n.push(tr('偏移超过窗口一半：系统认为这不是真目标，不会发射'));else if(frac>.15)n.push(tr('窗口已经偏了不少，命中窗口的概率在下降'));else n.push(tr('刚开机不久，误差还很小'));
    if(hours>=100&&!patched)n.push(tr('1991-02-25 达兰：Alpha 连已经连续运行约 100 小时'));if(hours>=8&&hours<20&&!patched)n.push(tr('以色列方面 2 月 11 日的数据：8 小时后窗口偏了约 20%'));
    $('k-note').textContent=n.join(' · ');$('k-note').dataset.kind=lost?'warn':'ok';draw();}
  function draw(){const {shift,frac,lost,hours,err}=last,w=cv.width,h=cv.height;ctx.fillStyle='#10171a';ctx.fillRect(0,0,w,h);ctx.font='11px monospace';
    // top: range axis with the true target, the correct gate and the shifted gate
    const y=70,X=m=>w/2+m/1000*(w-80)/2.4;ctx.strokeStyle='#ffffff22';ctx.beginPath();ctx.moveTo(30,y);ctx.lineTo(w-30,y);ctx.stroke();
    for(let m=-1000;m<=1000;m+=250){ctx.fillStyle='#9fb2c4';ctx.fillText(`${m}`,X(m)-12,y+30);}
    ctx.fillStyle='#7fd4ff33';ctx.fillRect(X(-GATE_LEN/2),y-20,X(GATE_LEN/2)-X(-GATE_LEN/2),40);ctx.strokeStyle='#7fd4ff';ctx.strokeRect(X(-GATE_LEN/2),y-20,X(GATE_LEN/2)-X(-GATE_LEN/2),40);
    ctx.fillStyle=lost?'#ff706044':'#ffd27f33';ctx.strokeStyle=lost?'#ff8a7a':'#ffd27f';ctx.fillRect(X(-shift-GATE_LEN/2),y-14,X(GATE_LEN/2)-X(-GATE_LEN/2),28);ctx.strokeRect(X(-shift-GATE_LEN/2),y-14,X(GATE_LEN/2)-X(-GATE_LEN/2),28);
    ctx.fillStyle='#ff5a46';ctx.beginPath();ctx.arc(X(0),y,5,0,7);ctx.fill();ctx.fillStyle='#e8eef1';ctx.fillText(tr('目标真实位置'),X(0)+10,y-26);ctx.fillStyle=lost?'#ff8a7a':'#ffd27f';ctx.fillText(tr(`系统去看的窗口（偏 {0} m）`,fmt(shift,0)),Math.max(34,X(-shift-GATE_LEN/2)),y-26);
    ctx.fillStyle='#9fb2c4';ctx.fillText(tr('沿目标航迹的距离 · 米'),w-170,y+46);
    // bottom: error grows linearly with run time; GAO's table points
    const x0=50,y0=h-28,pw=w-80,ph=h-150,XX=hh=>x0+hh/120*pw,YY=e=>y0-e/.42*ph;
    ctx.strokeStyle='#ffffff18';for(let hh=0;hh<=120;hh+=20){ctx.beginPath();ctx.moveTo(XX(hh),y0);ctx.lineTo(XX(hh),y0-ph);ctx.stroke();ctx.fillStyle='#9fb2c4';ctx.fillText(`${hh} h`,XX(hh)-10,y0+16);}
    for(const e of [0,.1,.2,.3,.4]){ctx.fillStyle='#9fb2c4';ctx.fillText(`${e.toFixed(1)} s`,8,YY(e)+4);}
    ctx.strokeStyle='#ff8a7a';ctx.lineWidth=1.6;ctx.beginPath();for(let hh=0;hh<=120;hh++){const yy=YY(clockError(hh));hh?ctx.lineTo(XX(hh),yy):ctx.moveTo(XX(hh),yy);}ctx.stroke();ctx.lineWidth=1;
    ctx.fillStyle='#ffd27f';for(const [hh,e] of GAO_TABLE){ctx.beginPath();ctx.arc(XX(hh),YY(e),3,0,7);ctx.fill();}
    ctx.strokeStyle='#ffffffaa';ctx.beginPath();ctx.moveTo(XX(hours),y0);ctx.lineTo(XX(hours),y0-ph);ctx.stroke();
    ctx.fillStyle='#e8eef1';ctx.fillText(tr(`{0} 小时 → {1} 秒`,hours,fmt(err,4)),Math.min(XX(hours)+6,w-150),y0-ph+12);ctx.fillStyle='#ffd27f';ctx.fillText(tr('点：GAO 报告附录 II'),x0+pw-150,y0-12);}
  ['k-hours','k-v'].forEach(id=>$(id).addEventListener('input',run));$('k-patch').addEventListener('change',run);
  document.querySelectorAll('[data-kpreset]').forEach(b=>b.onclick=()=>{const [hh,v,pa]=CLOCK_PRESETS[b.dataset.kpreset];$('k-hours').value=hh;$('k-v').value=v;$('k-patch').checked=pa;run();});
  run();return {state:()=>last};
}

// Lab 2: the engagement. Threat, interceptor and reaction time → detection range, launch, intercept point, result.
export function initEngageLab(){
  const cv=$('e-canvas');if(!cv)return null;const ctx=cv.getContext('2d');let last=null,th='tbm',it='mse';
  const seg=(attr,get,set)=>document.querySelectorAll(`[data-${attr}]`).forEach(b=>b.onclick=()=>{set(b.dataset[attr]);run();});
  function run(){const reaction=+$('e-react').value,sim=engage({threat:th,interceptor:it,reaction});last={threat:th,interceptor:it,reaction,ok:sim.ok,miss:sim.miss,altKm:sim.altKm,rangeKm:sim.rangeKm,detKm:sim.detKm,tDet:sim.events.tDet,tLaunch:sim.events.tLaunch,tInt:sim.events.tInt,reason:sim.reason};
    document.querySelectorAll('[data-eth]').forEach(b=>{b.classList.toggle('active',b.dataset.eth===th);b.setAttribute('aria-pressed',String(b.dataset.eth===th));});
    document.querySelectorAll('[data-eint]').forEach(b=>{b.classList.toggle('active',b.dataset.eint===it);b.setAttribute('aria-pressed',String(b.dataset.eint===it));});
    $('e-react-v').textContent=tr(`{0} 秒`,reaction);
    $('e-det').textContent=sim.detKm?`${fmt(sim.detKm,0)} km`:'—';$('e-fly').textContent=sim.events.tLaunch!==null?`${fmt(sim.events.tInt-sim.events.tLaunch,1)} s`:'—';
    $('e-alt').textContent=sim.point?(sim.altKm<1?`${Math.round(sim.altKm*1000)} m`:`${fmt(sim.altKm,1)} km`):'—';$('e-rng').textContent=sim.point?`${fmt(sim.rangeKm,1)} km`:'—';$('e-miss').textContent=Number.isFinite(sim.miss)?`${fmt(sim.miss,sim.miss<10?2:0)} m`:'—';$('e-res').textContent=sim.ok?tr('拦截'):tr('失败');
    const n=[];if(!sim.ok)n.push(sim.reason==='late'?tr('反应太慢：目标已经落地或飞出射程'):tr('导弹没能追上目标'));
    if(sim.ok&&th==='tbm'&&sim.altKm<8)n.push(tr('拦截高度低于 8 km：碎片和弹头残骸仍可能落在保卫目标附近'));
    if(th==='cruise')n.push(tr(`贴地飞行：雷达地平线只有约 {0} km，比雷达能看到的距离近得多`,fmt(horizon(4.2,THREATS.cruise.alt)/1000,0)));
    if(th==='drone')n.push(tr('一枚拦截弹约 400 万美元，打一架几万美元的无人机：经济上很不划算'));
    if(it==='gemt'&&sim.ok)n.push(tr(`近炸：在目标 {0} m 内引爆破片战斗部`,fmt(sim.miss,0)));if(it==='mse'&&sim.ok)n.push(tr('直接碰撞：最后不到一秒，姿控发动机把弹体推到目标上'));
    $('e-note').textContent=n.join(' · ');$('e-note').dataset.kind=sim.ok?'ok':'warn';draw(sim);}
  function draw(sim){const w=cv.width,h=cv.height;ctx.fillStyle='#10171a';ctx.fillRect(0,0,w,h);ctx.font='11px monospace';
    const all=[...sim.target.map(q=>[Math.hypot(q[1],q[3]),q[2]]),...sim.missiles.flatMap(m=>m.path.map(q=>[Math.hypot(q[1],q[3]),q[2]]))];
    const maxR=Math.max(20000,...all.map(a=>a[0]))*1.05,maxH=Math.max(2000,...all.map(a=>a[1]))*1.12,x0=46,y0=h-30,pw=w-70,ph=h-60,X=r=>x0+r/maxR*pw,Y=a=>y0-a/maxH*ph;
    ctx.strokeStyle='#ffffff18';for(let i=0;i<=5;i++){const r=maxR*i/5;ctx.beginPath();ctx.moveTo(X(r),y0);ctx.lineTo(X(r),y0-ph);ctx.stroke();ctx.fillStyle='#9fb2c4';ctx.fillText(`${fmt(r/1000,0)} km`,X(r)-14,y0+16);}
    for(let i=1;i<=4;i++){const a=maxH*i/4;ctx.fillStyle='#9fb2c4';ctx.fillText(`${fmt(a/1000,a<10000?1:0)}`,6,Y(a)+4);}
    ctx.fillText(tr('高度 km'),6,16);
    // detection envelope (σ^¼) and radar horizon for this target
    const Rd=detectRange(THREATS[th].sigma);ctx.strokeStyle='#7fd4ff66';ctx.setLineDash([4,4]);ctx.beginPath();for(let a=0;a<=90;a+=2){const r=Rd*Math.cos(a*Math.PI/180),y=Rd*Math.sin(a*Math.PI/180);a?ctx.lineTo(X(r),Y(y)):ctx.moveTo(X(r),Y(y));}ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#7fd4ff';ctx.fillText(tr(`雷达能看到 {0}（σ = {1} m²，示意）`,`${fmt(Rd/1000,0)} km`,THREATS[th].sigma),Math.min(X(Rd*.55),w-260),Math.max(Y(Rd*.8),28));
    const line=(arr,col,wd=1.6)=>{ctx.strokeStyle=col;ctx.lineWidth=wd;ctx.beginPath();arr.forEach((q,i)=>{const x=X(Math.hypot(q[1],q[3])),y=Y(q[2]);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();ctx.lineWidth=1;};
    line(sim.target,'#ff7a5a');sim.missiles.forEach(m=>line(m.path,'#f4f1e6'));
    if(sim.point){ctx.fillStyle=sim.ok?'#ffd27f':'#ff8a7a';ctx.beginPath();ctx.arc(X(Math.hypot(sim.point[0],sim.point[2])),Y(sim.point[1]),6,0,7);ctx.fill();ctx.fillText(sim.ok?tr('拦截点'):tr('最近点'),X(Math.hypot(sim.point[0],sim.point[2]))+8,Y(sim.point[1])-8);}
    if(sim.events.tDet!==null){const tp=sim.target.find(q=>q[0]>=sim.events.tDet);if(tp){ctx.fillStyle='#7fd4ff';ctx.beginPath();ctx.arc(X(Math.hypot(tp[1],tp[3])),Y(tp[2]),4,0,7);ctx.fill();ctx.fillText(tr('发现'),X(Math.hypot(tp[1],tp[3]))+6,Y(tp[2])+14);}}
    ctx.fillStyle='#7fd4ff';ctx.fillRect(X(0)-3,y0-6,6,6);ctx.fillText(tr('雷达'),X(0)-8,y0-10);}
  seg('eth',()=>th,v=>th=v);seg('eint',()=>it,v=>it=v);$('e-react').addEventListener('input',run);
  document.querySelectorAll('[data-epreset]').forEach(b=>b.onclick=()=>{const [a,c,r]=ENGAGE_PRESETS[b.dataset.epreset];th=a;it=c;$('e-react').value=r;run();});
  run();return {state:()=>last};
}
