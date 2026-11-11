import {tr} from './i18n.js';
import {operating,pumpDP,circulation,HQ_PRESETS,HEART_PRESETS,PUBLIC} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});

// Lab 1: the H-Q curve. Speed, mean arterial pressure and LV pressure → operating point, power, alarms.
export function initHQLab(){
  const cv=$('h-canvas');if(!cv)return null;const ctx=cv.getContext('2d');let last=null;const ids=['h-rpm','h-map','h-lvp'];
  function run(){const rpm=+$('h-rpm').value,map=+$('h-map').value,lvp=+$('h-lvp').value,o=operating(rpm,{map,lvp});last={rpm,map,lvp,...o};
    $('h-rpm-v').textContent=`${rpm.toLocaleString()} rpm`;$('h-map-v').textContent=`${map} mmHg`;$('h-lvp-v').textContent=`${lvp} mmHg`;
    $('h-q').textContent=`${fmt(o.Q,1)} L/min`;$('h-dp').textContent=`${Math.round(o.dP)} mmHg`;$('h-head').textContent=`${Math.round(o.head)} mmHg`;$('h-p').textContent=`${fmt(o.P,1)} W`;
    const warn=[];if(o.back)warn.push(tr('压头顶不住主动脉压：血从主动脉倒流回心室'));else if(o.low)warn.push(tr(`流量低于 {0} L/min：控制器报“低流量”`,PUBLIC.lowFlow));
    if(map>90)warn.push(tr('血压高，同一转速流量就少：LVAD 病人要把血压控制住'));if(o.Q>PUBLIC.flowMax)warn.push(tr('超过 10 L/min：真实心室供不上这么多血，会被吸瘪'));if(o.P>=PUBLIC.powerReport)warn.push(tr('功率 ≥ 10 W：按 Abbott 的说法应当上报'));
    $('h-warn').textContent=warn.length?warn.join(' · '):tr('工作点正常');$('h-warn').dataset.kind=warn.length?'warn':'ok';draw();}
  function draw(){const {rpm,dP,Q}=last,w=cv.width,h=cv.height;ctx.fillStyle='#10171a';ctx.fillRect(0,0,w,h);
    const x0=46,y0=h-36,pw=w-x0-20,ph=h-64,X=q=>x0+q/12*pw,Y=P=>y0-P/400*ph;ctx.strokeStyle='#ffffff18';ctx.fillStyle='#9fb2c4';ctx.font='11px monospace';
    for(let q=0;q<=12;q+=2){ctx.beginPath();ctx.moveTo(X(q),y0);ctx.lineTo(X(q),y0-ph);ctx.stroke();ctx.fillText(`${q}`,X(q)-3,y0+14);}for(let P=0;P<=400;P+=100){ctx.beginPath();ctx.moveTo(x0,Y(P));ctx.lineTo(x0+pw,Y(P));ctx.stroke();ctx.fillText(`${P}`,6,Y(P)+4);}
    ctx.fillText(tr('流量 L/min'),x0+pw-70,y0+28);ctx.fillText(tr('压差 mmHg'),x0,16);
    for(let r=3000;r<=9000;r+=1000){ctx.strokeStyle=r===Math.round(rpm/1000)*1000?'#7fb6ff':'#7fb6ff44';ctx.beginPath();let first=true;for(let q=0;q<=12;q+=.1){const P=pumpDP(r,q);if(P<0)break;first?ctx.moveTo(X(q),Y(P)):ctx.lineTo(X(q),Y(P));first=false;}ctx.stroke();ctx.fillStyle='#7fb6ff88';ctx.fillText(`${r/1000}k`,X(0)+3,Y(pumpDP(r,0))-3);}
    ctx.strokeStyle='#ffd27f';ctx.beginPath();ctx.moveTo(x0,Y(dP));ctx.lineTo(x0+pw,Y(dP));ctx.stroke();ctx.fillStyle='#ffd27f';ctx.fillText(tr(`压差 = 主动脉压 − 左心室压 = {0} mmHg`,Math.round(dP)),x0+pw-300,Y(dP)-6);
    if(Q>0){ctx.beginPath();ctx.arc(X(Q),Y(dP),6,0,7);ctx.fill();ctx.fillText(tr(`工作点 {0} L/min`,fmt(Q,1)),X(Q)+8,Y(dP)+16);}
    ctx.fillStyle='#ff6a5a33';ctx.fillRect(x0,y0-ph,X(PUBLIC.lowFlow)-x0,ph);ctx.fillStyle='#ff8a7a';ctx.fillText(tr('低流量'),x0+4,y0-6);}
  ids.forEach(id=>$(id).addEventListener('input',run));
  document.querySelectorAll('[data-hpreset]').forEach(b=>b.onclick=()=>{HQ_PRESETS[b.dataset.hpreset].forEach((v,i)=>$(ids[i]).value=v);run();});
  run();return {state:()=>last};
}

// Lab 2: the failing heart with the pump — 4 s of LV and aortic pressure, pump flow and speed.
export function initHeartLab(){
  const cv=$('c-canvas');if(!cv)return null;const ctx=cv.getContext('2d');let last=null;const ids=['c-rpm','c-emax','c-pla'];
  function run(){const rpm=+$('c-rpm').value,Emax=+$('c-emax').value,Pla=+$('c-pla').value,pulse=$('c-pulse').checked,sim=circulation({rpm,Emax,Pla,pulse}),st=sim.stats;last={rpm,Emax,Pla,pulse,...st};
    $('c-rpm-v').textContent=`${rpm.toLocaleString()} rpm`;$('c-emax-v').textContent=Emax<.8?tr(`{0} · 衰竭`,fmt(Emax,2)):Emax<1.6?tr(`{0} · 好转`,fmt(Emax,2)):tr(`{0} · 接近正常`,fmt(Emax,2));$('c-pla-v').textContent=`${Pla} mmHg`;
    $('c-q').textContent=`${fmt(st.Q,1)} L/min`;$('c-map').textContent=`${Math.round(st.MAP)} mmHg`;$('c-pp').textContent=`${Math.round(st.pp)} mmHg`;$('c-av').textContent=st.avBeats>0?tr(`{0} / {1} 拍`,Math.min(st.avBeats,st.beats),st.beats):tr('不打开');
    $('c-pi').textContent=fmt(Math.min(st.PI,10),1);$('c-w').textContent=`${fmt(st.P,1)} W`;
    const note=[];if(st.suck)note.push(tr('左心室被吸瘪了：转速太高或血容量不够，真实控制器会报“抽吸”并临时降速'));const base=pulse?circulation({rpm,Emax,Pla,pulse:false}).stats:st;if(base.qmin<-.5)note.push(tr(`舒张期有倒流（最低 {0} L/min）：转速太低时泵变成一个漏口`,fmt(base.qmin,1)));else if(st.qmin<-.5)note.push(tr('人工脉动降速的 0.15 秒里有一小股倒流，随后马上补回'));
    if(st.avBeats===0&&!st.suck)note.push(tr('主动脉瓣一直不开：心室全靠泵排空，瓣膜可能粘连'));if(st.avBeats>=st.beats&&!st.suck)note.push(tr('主动脉瓣每拍都打开：心脏自己还在射出一部分血'));else if(st.avBeats>0&&!st.suck)note.push(tr('心室被卸载，主动脉瓣间断打开：这是常见的理想状态'));
    $('c-note').textContent=note.join(' · ');draw(sim);}
  function draw(sim){const w=cv.width,h=cv.height;ctx.fillStyle='#10171a';ctx.fillRect(0,0,w,h);ctx.font='11px monospace';const X=t=>40+t/4*(w-56);
    const plot=(arr,y0,y1,lo,hi,col)=>{ctx.strokeStyle=col;ctx.lineWidth=1.6;ctx.beginPath();arr.forEach((v,i)=>{const x=X(sim.t[i]),y=y1-(Math.max(lo,Math.min(hi,v))-lo)/(hi-lo)*(y1-y0);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();};
    const axis=(y0,y1,lo,hi,label)=>{ctx.strokeStyle='#ffffff18';ctx.beginPath();ctx.moveTo(40,y1);ctx.lineTo(w-16,y1);ctx.moveTo(40,y0);ctx.lineTo(40,y1);ctx.stroke();ctx.fillStyle='#9fb2c4';ctx.fillText(`${hi}`,8,y0+8);ctx.fillText(`${lo}`,8,y1);ctx.fillText(label,46,y0+10);};
    axis(14,150,0,140,tr('压力 mmHg · 黄：主动脉 · 紫：左心室'));plot(sim.pao,14,150,0,140,'#ffd27f');plot(sim.plv,14,150,0,140,'#c58cff');
    axis(170,250,-4,12,tr('泵流量 L/min'));ctx.strokeStyle='#ffffff30';const z=250-(0+4)/16*80;ctx.beginPath();ctx.moveTo(40,z);ctx.lineTo(w-16,z);ctx.stroke();plot(sim.q,170,250,-4,12,'#ff6a5a');
    axis(268,316,2000,9000,tr('转速 rpm'));plot(sim.rpm,268,316,2000,9000,'#7fb6ff');ctx.fillStyle='#9fb2c4';for(let t=0;t<=4;t++)ctx.fillText(`${t} s`,X(t)-8,h-4);}
  ids.forEach(id=>$(id).addEventListener('input',run));$('c-pulse').addEventListener('change',run);
  document.querySelectorAll('[data-cpreset]').forEach(b=>b.onclick=()=>{const v=HEART_PRESETS[b.dataset.cpreset];ids.forEach((id,i)=>$(id).value=v[i]);$('c-pulse').checked=!!v[3];run();});
  run();return {state:()=>last};
}
