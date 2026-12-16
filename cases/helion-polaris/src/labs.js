import {tr} from './i18n.js';
import {compressionLab,energyBook,timingLab,PUBLIC,KEV_TO_MC,clamp} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const joule=MJ=>{const J=MJ*1e6;return J>=1e6?`${fmt(J/1e6,J>=1e7?1:2)} MJ`:J>=1e3?`${fmt(J/1e3,J>=1e4?0:1)} kJ`:`${fmt(J,J<10?1:0)} J`;};
const FUEL={dd:'D-D',dt:'D-T',d3he:'D-³He'};
// [field T, speed km/s, hold µs, fuel]
export const COMPRESSION_PRESETS=Object.freeze({trenta:[8,447,100,'dd'],polaris:[15,447,100,'dt'],dd:[15,447,100,'dd'],d3he:[15,447,100,'d3he'],hot:[20,1300,1000,'d3he']});
// [recovery, fusion MJ, Hz, fuel]
export const ENERGY_PRESETS=Object.freeze({zero:[.95,0,1,'d3he'],even:[.95,2.8,1,'d3he'],dt:[.95,13.2,1,'dt'],poor:[.85,8,1,'d3he'],plant:[.95,58.2,1,'d3he']});
export const TIMING_PRESETS=Object.freeze({ns:[10,447],tenth:[100,447],one:[1000,447],lost:[5000,447]});
const mark=(attr,val)=>document.querySelectorAll(`[data-${attr}]`).forEach(b=>{const on=b.dataset[attr]===val;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
const bg=(c,w,h)=>{c.fillStyle='#10171a';c.fillRect(0,0,w,h);c.font='11px monospace';c.lineWidth=1;};

// Lab 1: field, speed and hold time → temperature, density, fusion energy.
export function initCompressionLab(){const cv=$('c-canvas');if(!cv)return null;const c=cv.getContext('2d');let last=null,fuel='dt';
  const tau=()=>Math.round(10**+$('c-tau').value);
  function run(){const B=+$('c-b').value,v=+$('c-v').value,t=tau(),equil=$('c-eq').checked,r=compressionLab({B,v,fuel,tau:t,equil});last=r;mark('cfuel',fuel);
    $('c-b-v').textContent=`${fmt(B,1)} T`;$('c-v-v').textContent=`${fmt(v,0)} km/s`;$('c-tau-v').textContent=`${t} µs`;
    $('c-ti').textContent=`${fmt(r.ti0,1)} keV`;$('c-n').textContent=`${fmt(r.n/1e22,1)} × 10²²`;$('c-size').textContent=`${fmt(r.rs*100,1)} × ${fmt(r.l*100,0)} cm`;$('c-fus').textContent=joule(r.fusMJ);$('c-neu').textContent=`${fmt(r.fracN*100,0)}%`;$('c-field').textContent=`${fmt(r.fieldMJ,0)} MJ`;
    const n=[tr('离子约 {0} 百万°C',fmt(r.ti0*KEV_TO_MC,0))];if(r.overBank)n.push(tr('这样的磁场要 {0} MJ，超过 Polaris 的 50 MJ 电容组',fmt(r.fieldMJ,0)));if(equil&&t>r.tauEq*.5)n.push(tr('停留太久：离子把热传给电子，降到 {0} keV',fmt(r.ti1,1)));if(fuel==='d3he'&&r.ti0<30)n.push(tr('氘-氦-3 还太冷，几乎不反应'));if(v>700)n.push(tr('这个速度是假设，官方公布的约 447 km/s'));
    $('c-note').textContent=n.join(' · ');$('c-note').dataset.kind=r.overBank?'warn':'ok';draw(equil);}
  function draw(equil){const w=cv.width,h=cv.height,r=last;bg(c,w,h);const x0=62,y0=h-34,pw=w-84,ph=h-70,X=B=>x0+(B-4)/21*pw,Y=MJ=>y0-clamp((Math.log10(Math.max(1e-12,MJ*1e6))+1)/9)*ph;
    c.strokeStyle='#ffffff18';c.fillStyle='#9fb2c4';for(const [J,q] of [[1,'1 J'],[1e3,'1 kJ'],[1e6,'1 MJ']]){const y=Y(J/1e6);c.beginPath();c.moveTo(x0,y);c.lineTo(x0+pw,y);c.stroke();c.fillText(q,18,y+4);}for(const B of [5,10,15,20,25]){c.beginPath();c.moveTo(X(B),y0);c.lineTo(X(B),y0-ph);c.stroke();c.fillText(`${B} T`,X(B)-10,y0+16);}
    for(const [k,col] of [['dt','#ffb45c'],['dd','#7fd4ff'],['d3he','#9effc9']]){c.strokeStyle=col+(k===r.fuel?'':'66');c.lineWidth=k===r.fuel?2.6:1.2;c.beginPath();for(let i=0;i<=21;i++){const B=4+i,e=compressionLab({B,v:r.v,fuel:k,tau:r.tau,equil}).fusMJ;i?c.lineTo(X(B),Y(e)):c.moveTo(X(B),Y(e));}c.stroke();}
    c.strokeStyle='#e0745a';c.setLineDash([5,4]);c.lineWidth=1;c.beginPath();c.moveTo(x0,Y(PUBLIC.bankMJ));c.lineTo(x0+pw,Y(PUBLIC.bankMJ));c.stroke();c.setLineDash([]);c.fillStyle='#e0745a';c.fillText(tr('电容储能 50 MJ'),x0+6,Y(PUBLIC.bankMJ)-5);
    c.fillStyle='#fff';c.beginPath();c.arc(X(r.B),Y(r.fusMJ),5,0,7);c.fill();c.fillText(`${FUEL[r.fuel]} ${joule(r.fusMJ)}`,Math.min(X(r.B)+9,w-130),Y(r.fusMJ)-8);
    [['D-T','#ffb45c'],['D-D','#7fd4ff'],['D-³He','#9effc9']].forEach(([q,col],i)=>{c.fillStyle=col;c.fillText(q,x0+i*52,18);});c.fillStyle='#9fb2c4';c.textAlign='right';c.fillText(tr('单次脉冲聚变能（对数）'),w-20,18);c.textAlign='left';}
  ['c-b','c-v','c-tau'].forEach(i=>$(i).addEventListener('input',run));$('c-eq').addEventListener('change',run);document.querySelectorAll('[data-cfuel]').forEach(b=>b.onclick=()=>{fuel=b.dataset.cfuel;run();});
  document.querySelectorAll('[data-cpreset]').forEach(b=>b.onclick=()=>{const [B,v,t,f]=COMPRESSION_PRESETS[b.dataset.cpreset];$('c-b').value=B;$('c-v').value=v;$('c-tau').value=Math.log10(t);fuel=f;run();});run();return {state:()=>last};}

// Lab 2: the books of one pulse.
export function initEnergyLab(){const cv=$('b-canvas');if(!cv)return null;const c=cv.getContext('2d');let last=null,fuel='d3he';
  function run(){const eta=+$('b-eta').value/100,fus=+$('b-fus').value,hz=+$('b-hz').value,r=energyBook({eta,fus,hz,fuel});last=r;mark('bfuel',fuel);
    $('b-eta-v').textContent=`${fmt(eta*100,0)}%`;$('b-fus-v').textContent=`${fmt(fus,1)} MJ`;$('b-hz-v').textContent=tr('每秒 {0} 次',fmt(hz,1));
    $('b-loss').textContent=`${fmt(r.loss,1)} MJ`;$('b-ch').textContent=`${fmt(r.charged,1)} MJ`;$('b-back').textContent=`${fmt(r.back,1)} MJ`;$('b-net').textContent=`${r.net>=0?'+':'−'}${fmt(Math.abs(r.net),1)} MJ`;$('b-mw').textContent=`${r.MW>=0?'+':'−'}${fmt(Math.abs(r.MW),1)} MW`;$('b-need').textContent=`${fmt(r.need,1)} MJ`;
    const n=[Math.abs(r.net)<.1?tr('刚好打平：借走多少，还回多少'):r.net>=0?tr('这一拍赚了，多出来的电可以卖'):tr('这一拍亏了，要从电网补电'),tr('如果电一点也不回收、靠 40% 效率的汽轮机，光充满电容就要 {0} MJ 热',fmt(r.steamNeed,0))];if(r.neutron>r.charged)n.push(tr('大部分能量给了中子，磁场抓不住'));$('b-note').textContent=n.join(' · ');$('b-note').dataset.kind=r.net>=0?'ok':'warn';draw();}
  function draw(){const w=cv.width,h=cv.height,r=last;bg(c,w,h);const max=Math.max(60,r.back,r.bank+r.fus)*1.05,x0=40,S=(w-80)/max,bar=(y,list,t)=>{c.fillStyle='#9fb2c4';c.fillText(t,x0,y-8);let x=x0;for(const [v,col,q] of list){const L=Math.max(0,v)*S;c.fillStyle=col;c.fillRect(x,y,L,34);if(q&&L>c.measureText(q).width+10){c.fillStyle='#0f1416';c.fillText(q,x+6,y+21);}x+=L;}};
    bar(44,[[r.bank,'#5fa98a',tr('电容 {0}',fmt(r.bank,0))],[r.charged,'#ffb45c',tr('带电粒子 {0}',fmt(r.charged,1))],[r.neutron,'#9effc9',tr('中子 {0}',fmt(r.neutron,1))]],tr('放进去 + 聚变产生（MJ）'));
    bar(124,[[Math.min(r.back,r.bank),'#5fa98a',tr('收回 {0}',fmt(r.back,1))],[Math.max(0,r.net),'#ffd27f',tr('净赚 {0}',fmt(r.net,1))]],tr('回到电容'));bar(204,[[r.loss,'#c0604e',tr('回收损耗 {0}',fmt(r.loss,1))],[r.charged*(1-r.eta),'#8a5a52',''],[r.neutron,'#7fae98',tr('中子变热 {0}',fmt(r.neutron,1))]],tr('没收回来的'));
    const X=x0+r.bank*S;c.strokeStyle='#ffffffaa';c.setLineDash([4,4]);c.beginPath();c.moveTo(X,30);c.lineTo(X,170);c.stroke();c.setLineDash([]);c.fillStyle='#e8eef1';c.textAlign='right';c.fillText(tr('打平线'),X-5,174);c.textAlign='left';
    c.fillStyle='#9fb2c4';c.fillText(tr('打平还需要的 {0} 聚变能：{1} MJ',FUEL[r.fuel],fmt(r.need,1)),x0,h-40);c.fillStyle='#33403f';c.fillRect(x0,h-28,w-80,8);c.fillStyle=r.fus>=r.need?'#ffd27f':'#c0604e';c.fillRect(x0,h-28,(w-80)*clamp(r.fus/Math.max(.1,r.need)),8);}
  ['b-eta','b-fus','b-hz'].forEach(i=>$(i).addEventListener('input',run));document.querySelectorAll('[data-bfuel]').forEach(b=>b.onclick=()=>{fuel=b.dataset.bfuel;run();});
  document.querySelectorAll('[data-bpreset]').forEach(b=>b.onclick=()=>{const [e,f,hz,k]=ENERGY_PRESETS[b.dataset.bpreset];$('b-eta').value=e*100;$('b-fus').value=f;$('b-hz').value=hz;fuel=k;run();});run();return {state:()=>last};}

// Lab 3: one end fires late.
export function initTimingLab(){const cv=$('t-canvas');if(!cv)return null;const c=cv.getContext('2d');let last=null;const ns=()=>{const v=+$('t-dt').value;return v<=0?0:Math.round(10**v);};
  function run(){const r=timingLab({dtNs:ns(),v:+$('t-v').value});last=r;$('t-dt-v').textContent=r.dtNs>=1000?`${fmt(r.dtNs/1000,1)} µs`:`${r.dtNs} ns`;$('t-v-v').textContent=`${fmt(r.v,0)} km/s`;
    $('t-shift').textContent=r.shiftMm>=100?`${fmt(r.shiftMm/10,0)} cm`:`${fmt(r.shiftMm,1)} mm`;$('t-frac').textContent=`${fmt(r.frac*100,1)}%`;$('t-fly').textContent=r.v*r.dtNs*1e-3>=100?`${fmt(r.v*r.dtNs*1e-4,0)} cm`:`${fmt(r.v*r.dtNs*1e-3,1)} mm`;$('t-res').textContent=r.ok?tr('撞在正中'):r.inside?tr('偏心相撞'):tr('撞到段外');
    $('t-note').textContent=r.ok?tr('偏差小于等离子体长度的二十分之一，压缩线圈能抱住它'):r.inside?tr('两团在偏离中心处相撞，压缩时会被磁场往中间挤，也更容易失稳'):tr('还没走到压缩线圈就撞上了，这一发基本作废');$('t-note').dataset.kind=r.ok?'ok':'warn';draw();}
  function draw(){const w=cv.width,h=cv.height,r=last;bg(c,w,h);const X=x=>w/2+x/4.6*(w/2-20),cy=100,rt=x=>{const a=Math.abs(x),k=clamp((a-1.2)/3.2);return 22+k*k*(3-2*k)*26;};
    c.strokeStyle='#8fc7d6';for(const s of [1,-1]){c.beginPath();for(let i=0;i<=92;i++){const x=-4.6+i*.1,y=cy+s*rt(x);i?c.lineTo(X(x),y):c.moveTo(X(x),y);}c.stroke();}
    for(let i=0;i<12;i++){const x=-1.1+i*.2;c.fillStyle='#c8741a';c.fillRect(X(x)-4,cy-46,8,18);c.fillRect(X(x)-4,cy+28,8,18);}c.strokeStyle='#ffffff55';c.setLineDash([4,4]);c.beginPath();c.moveTo(X(0),34);c.lineTo(X(0),164);c.stroke();c.setLineDash([]);c.fillStyle='#e8eef1';c.textAlign='center';c.fillText(tr('压缩段中心'),X(0),26);
    const m=Math.min(3.4,r.shiftMm/1000);c.fillStyle='#ff5ad866';for(const s of [-1,1]){c.beginPath();c.ellipse(X(m+s*.8),cy,(w/2-20)/4.6*.8,18,0,0,7);c.fill();}c.fillStyle='#fff';c.beginPath();c.arc(X(m),cy,4,0,7);c.fill();c.fillStyle='#ff9be6';c.fillText(tr('相撞点'),X(m),cy+66);c.textAlign='left';c.fillStyle='#9fb2c4';c.fillText(tr('准时的一侧 →'),22,cy+4);c.textAlign='right';c.fillText(tr('← 晚到的一侧'),w-22,cy+4);c.textAlign='left';
    const x0=70,y0=h-28,pw=w-110,ph=h-230,XX=n=>x0+Math.log10(Math.max(1,n))/4*pw,YY=mm=>y0-clamp((Math.log10(Math.max(.1,mm))+1)/5)*ph;c.strokeStyle='#ffffff18';c.fillStyle='#9fb2c4';for(const [n,q] of [[1,'1 ns'],[10,'10 ns'],[100,'100 ns'],[1000,'1 µs'],[1e4,'10 µs']]){c.beginPath();c.moveTo(XX(n),y0);c.lineTo(XX(n),y0-ph);c.stroke();c.fillText(q,XX(n)-14,y0+16);}for(const [mm,q] of [[1,'1 mm'],[100,'10 cm']])c.fillText(q,16,YY(mm)+4);
    c.strokeStyle='#ffb45c';c.lineWidth=1.8;c.beginPath();for(let i=0;i<=40;i++){const n=10**(i/10),y=YY(timingLab({dtNs:n,v:r.v}).shiftMm);i?c.lineTo(XX(n),y):c.moveTo(XX(n),y);}c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(XX(Math.max(1,r.dtNs)),YY(r.shiftMm),5,0,7);c.fill();c.fillStyle='#ffb45c';c.fillText(tr('触发误差 → 相撞点偏移'),x0,y0-ph-6);}
  ['t-dt','t-v'].forEach(i=>$(i).addEventListener('input',run));document.querySelectorAll('[data-tpreset]').forEach(b=>b.onclick=()=>{const [n,v]=TIMING_PRESETS[b.dataset.tpreset];$('t-dt').value=Math.log10(n);$('t-v').value=v;run();});run();return {state:()=>last};}
