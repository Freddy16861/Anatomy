import {tr} from './i18n.js';
import {operating,oxygenator,pumpHead,vv,va,BRANCHES,GAS_PRESETS,PUBLIC,ratedFlow,clamp} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const pct=(v,d=0)=>`${fmt(v*100,d)}%`;
const satCss=S=>{const k=clamp((S-.6)/.4);return `rgb(${Math.round(60+164*k)},${Math.round(6+14*k)},${Math.round(16+15*k)})`;};

// Lab 1: pump speed, sweep, FDO2, Hb, drainage cannula size and clot → operating point and gas exchange.
export function initGasLab(){
  const cv=$('g-canvas');if(!cv)return null;const ctx=cv.getContext('2d');let last=null;
  function run(){const rpm=+$('g-rpm').value,G=+$('g-sweep').value,FDO2=+$('g-fdo2').value/100,Hb=+$('g-hb').value,fr=+$('g-fr').value,clot=+$('g-clot').value/100;
    const op=operating(rpm,{drainFr:fr,clot}),ox=oxygenator({Q:op.Q,G,FDO2,Hb,Spre:.68,clot});last={rpm,G,FDO2,Hb,fr,clot,op,ox};
    $('g-rpm-v').textContent=`${rpm.toLocaleString()} rpm`;$('g-sweep-v').textContent=`${fmt(G,1)} L/min`;$('g-fdo2-v').textContent=`${Math.round(FDO2*100)}%`;$('g-hb-v').textContent=`${fmt(Hb,0)} g/dL`;$('g-fr-v').textContent=`${fr} Fr`;$('g-clot-v').textContent=`${Math.round(clot*100)}%`;
    $('g-q').textContent=`${fmt(op.Q,2)} L/min`;$('g-pven').textContent=`${Math.round(op.Pven)} mmHg`;$('g-spost').textContent=pct(ox.Spost,1);$('g-po2').textContent=`${Math.round(ox.PO2)} mmHg`;$('g-vo2').textContent=`${Math.round(ox.VO2)} mL/min`;$('g-vco2').textContent=`${Math.round(ox.VCO2)} mL/min`;$('g-pco2').textContent=`${Math.round(ox.PCO2)} mmHg`;
    const warn=[];if(op.suck)warn.push(tr('引流负压低于 −100 mmHg：管路会“抖”，血管壁可能被吸住（吸瘪）'));if(op.Q>PUBLIC.flowMax)warn.push(tr('超过 HLS 7.0 的额定 7 L/min'));if(G===0)warn.push(tr('扫气为 0：膜肺不再换气'));if(clot>.3)warn.push(tr(`膜肺有效面积只剩 {0} m²：额定流量降到 {1} L/min，压差升高——该换膜了`,fmt(ox.Aeff,2),fmt(ratedFlow(ox.Aeff),1)));if(ox.PCO2<25&&G>0)warn.push(tr('CO₂ 降得太快：临床上要慢慢调，避免脑损伤'));
    $('g-warn').textContent=warn.length?warn.join(' · '):tr('运行平稳');$('g-warn').dataset.kind=warn.length?'warn':'ok';draw();}
  function draw(){const {op,ox,rpm,fr,clot}=last,w=cv.width,h=cv.height;ctx.fillStyle='#10171a';ctx.fillRect(0,0,w,h);
    // left: pump curves for 1,000–5,000 rpm, circuit curve, operating point
    const x0=46,y0=h-40,pw=w*.56-x0,ph=h-80,X=Q=>x0+Q/8*pw,Y=P=>y0-P/900*ph;ctx.strokeStyle='#ffffff18';ctx.fillStyle='#9fb2c4';ctx.font='11px monospace';
    for(let Q=0;Q<=8;Q+=2){ctx.beginPath();ctx.moveTo(X(Q),y0);ctx.lineTo(X(Q),y0-ph);ctx.stroke();ctx.fillText(`${Q}`,X(Q)-3,y0+14);}for(let P=0;P<=900;P+=300){ctx.beginPath();ctx.moveTo(x0,Y(P));ctx.lineTo(x0+pw,Y(P));ctx.stroke();ctx.fillText(`${P}`,4,Y(P)+4);}
    ctx.fillText(tr('流量 L/min'),x0+pw-70,y0+28);ctx.fillText(tr('泵压头 mmHg'),x0,16);
    for(let r=1000;r<=5000;r+=1000){ctx.strokeStyle=r===Math.round(rpm/1000)*1000?'#7fb6ff':'#7fb6ff44';ctx.beginPath();for(let Q=0;Q<=8;Q+=.1){const P=pumpHead(r,Q);if(P<0)break;Q?ctx.lineTo(X(Q),Y(P)):ctx.moveTo(X(Q),Y(P));}ctx.stroke();}
    ctx.strokeStyle='#ffd27f';ctx.beginPath();for(let Q=0;Q<=8;Q+=.1){const c=(op.kd+op.kr+2)*Q*Q+op.ko*Q;Q?ctx.lineTo(X(Q),Y(c)):ctx.moveTo(X(Q),Y(c));}ctx.stroke();
    ctx.fillStyle='#ffd27f';ctx.beginPath();ctx.arc(X(op.Q),Y(op.head-5*op.Q*op.Q),6,0,7);ctx.fill();ctx.fillText(tr(`工作点 {0} L/min`,fmt(op.Q,1)),X(op.Q)+8,Y(op.head-5*op.Q*op.Q)-8);
    ctx.fillStyle='#7fb6ff';ctx.fillText(tr('蓝：泵曲线（每 1,000 rpm）'),x0+8,y0-ph+14);ctx.fillStyle='#ffd27f';ctx.fillText(tr(`黄：管路阻力（{0} Fr 引流）`,fr),x0+8,y0-ph+30);
    // right: blood in → out, CO2
    const bx=w*.64,bw=w*.32;ctx.fillStyle='#9fb2c4';ctx.fillText(tr('进膜肺 → 出膜肺'),bx,26);
    const bar=(y,label,a,b,ca,cb)=>{ctx.fillStyle='#9fb2c4';ctx.fillText(label,bx,y-6);ctx.fillStyle=ca;ctx.fillRect(bx,y,bw/2-4,24);ctx.fillStyle=cb;ctx.fillRect(bx+bw/2+4,y,bw/2-4,24);ctx.fillStyle='#fff';ctx.fillText(a,bx+6,y+16);ctx.fillText(b,bx+bw/2+10,y+16);};
    bar(56,tr('血氧饱和度'),pct(ox.Spre),pct(ox.Spost),satCss(ox.Spre),satCss(ox.Spost));bar(116,tr('氧分压 mmHg'),Math.round(ox.PO2pre),Math.round(ox.PO2),'#30405a','#4a7fd0');bar(176,tr('二氧化碳分压 mmHg'),Math.round(ox.PvCO2),Math.round(ox.PCO2),'#5a5a5a','#8a8a8a');
    ctx.fillStyle='#9fb2c4';ctx.fillText(tr(`氧：+{0} mL/min`,Math.round(ox.VO2)),bx,236);ctx.fillText(tr(`二氧化碳：−{0} mL/min`,Math.round(ox.VCO2)),bx,256);ctx.fillText(tr(`有效膜面积 {0} m²`,fmt(ox.Aeff,2)),bx,276);
    if(clot>0){ctx.fillStyle='#f0b45a';ctx.fillText(tr(`血栓 {0}%`,Math.round(clot*100)),bx,296);}}
  const ids=['g-rpm','g-sweep','g-fdo2','g-hb','g-fr','g-clot'];ids.forEach(id=>$(id).addEventListener('input',run));
  document.querySelectorAll('[data-gpreset]').forEach(b=>b.onclick=()=>{GAS_PRESETS[b.dataset.gpreset].forEach((v,i)=>$(ids[i]).value=v);run();});
  run();return {state:()=>last};
}

// Lab 2: the patient. VV → recirculation and arterial saturation; VA → where ECMO blood meets the heart's own.
export function initPatientLab(){
  const cv=$('v-canvas');if(!cv)return null;const ctx=cv.getContext('2d');let last=null;
  function run(){const cfg=$('v-cfg').value,Q=+$('v-q').value,co=+$('v-co').value,shunt=+$('v-shunt').value/100,d=+$('v-gap').value;
    $('v-q-v').textContent=`${fmt(Q,1)} L/min`;$('v-co-v').textContent=`${fmt(co,1)} L/min`;$('v-shunt-v').textContent=`${Math.round(shunt*100)}%`;$('v-gap-v').textContent=tr(`{0} 厘米`,d);
    $('v-co-l').textContent=cfg==='vv'?tr('病人心输出量'):tr('心脏自己射血');$('v-gap').disabled=cfg!=='vv';
    if(cfg==='vv'){const r=vv({Q,CO:co,shunt,d});last={cfg,Q,co,shunt,d,...r};
      $('v-o1l').textContent=tr('动脉血氧');$('v-o1').textContent=pct(r.Sa);$('v-o2l').textContent=tr('再循环');$('v-o2').textContent=pct(r.R);$('v-o3l').textContent=tr('有效流量');$('v-o3').textContent=`${fmt(r.Qeff,2)} L/min`;$('v-o4l').textContent=tr('氧输送 DO₂');$('v-o4').textContent=`${Math.round(r.DO2)} mL/min`;
      $('v-note').textContent=r.Sa<.85?tr('动脉血氧低于 85%：加流量、拉开管尖，或者提高血红蛋白'):tr('VV 下 85–92% 已经够用：病人自己的心脏把它送到全身');}
    else{const r=va({Q,COn:co,shunt});last={cfg,Q,co,shunt,...r};
      $('v-o1l').textContent=tr('右手指尖');$('v-o1').textContent=pct(r.right);$('v-o2l').textContent=tr('脑');$('v-o2').textContent=pct(r.brain);$('v-o3l').textContent=tr('下半身');$('v-o3').textContent=pct(r.lower);$('v-o4l').textContent=tr('交汇点');$('v-o4').textContent=r.where;
      $('v-note').textContent=r.harlequin?tr('南北综合征：下半身鲜红、上半身发紫。办法：改善肺、把回输改到腋动脉，或加一根颈静脉回输管（V-AV）'):tr('上下半身血氧接近：心脏还很弱，或者肺还能换气');}
    draw();}
  function draw(){const w=cv.width,h=cv.height,L=last;ctx.fillStyle='#10171a';ctx.fillRect(0,0,w,h);ctx.font='11px monospace';
    if(L.cfg==='vv'){// right atrium mixing: drained, recirculated, returned, venous
      const cx=w*.3,cy=h*.5;ctx.fillStyle='#9fb2c4';ctx.fillText(tr('右心房里的混合'),20,22);
      ctx.fillStyle=satCss(L.Sv);ctx.fillRect(20,cy-14,cx-60,28);ctx.fillStyle='#fff';ctx.fillText(tr(`静脉回流 {0}`,pct(L.Sv)),26,cy+4);
      ctx.fillStyle=satCss(L.Spost);ctx.fillRect(cx+40,40,w-cx-60,28);ctx.fillStyle='#fff';ctx.fillText(tr(`膜后 {0} · {1} L/min`,pct(L.Spost),fmt(L.Q,1)),cx+46,58);
      ctx.fillStyle=satCss(L.Sd);ctx.fillRect(cx+40,h-70,w-cx-60,28);ctx.fillStyle='#fff';ctx.fillText(tr(`被抽走的血 {0}`,pct(L.Sd)),cx+46,h-52);
      ctx.beginPath();ctx.fillStyle='#55407e';ctx.arc(cx,cy,48,0,7);ctx.fill();ctx.fillStyle='#fff';ctx.fillText(tr('右心房'),cx-18,cy+4);
      ctx.strokeStyle=satCss(L.Spost);ctx.lineWidth=3+10*L.R;ctx.beginPath();ctx.moveTo(cx+40,54);ctx.quadraticCurveTo(cx+90,h/2,cx+40,h-56);ctx.stroke();ctx.lineWidth=1;ctx.fillStyle='#f0b45a';ctx.fillText(tr(`再循环 {0}`,pct(L.R)),cx+96,h/2);
      ctx.fillStyle=satCss(L.Sa);ctx.fillRect(w-150,h/2-14,130,28);ctx.fillStyle='#fff';ctx.fillText(tr(`动脉 {0}`,pct(L.Sa)),w-144,h/2+4);}
    else{// the aorta as a strip from the valve to the left femoral artery; colour = where each part's blood comes from
      const x0=30,x1=w-30,y=h*.36,D=u=>u<.2?u*3.5:.7+(u-.2)*.375,X=u=>x0+(x1-x0)*D(u);ctx.fillStyle='#9fb2c4';ctx.fillText(tr('主动脉：左边是心脏，右边是股动脉回输管'),x0,22);
      const grad=ctx.createLinearGradient(x0,0,x1,0),u=L.u;grad.addColorStop(0,satCss(L.Slv));grad.addColorStop(Math.max(0,D(u)-.01),satCss(L.Slv));grad.addColorStop(Math.min(1,D(u)+.01),satCss(L.Spost));grad.addColorStop(1,satCss(L.Spost));
      ctx.fillStyle=grad;ctx.fillRect(x0,y-16,x1-x0,32);ctx.fillStyle='#f0b45a';ctx.fillRect(X(u)-1.5,y-30,3,60);ctx.fillText(tr(`交汇：{0}`,L.where),Math.min(X(u)+6,x1-120),y-34);
      ctx.fillStyle='#fff';ctx.fillText(tr('心脏 →'),x0+4,y+4);ctx.fillText(tr('← ECMO'),x1-60,y+4);
      for(const b of L.branches){const x=b.id==='desc'?X(.6):X(b.u);ctx.fillStyle=satCss(b.S);ctx.fillRect(x-12,y+22,24,56);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(pct(b.S),x,y+94);ctx.fillStyle='#9fb2c4';ctx.font='10px monospace';b.name.split(' · ').forEach((t,i)=>ctx.fillText(t,x,y+110+i*14));ctx.font='11px monospace';ctx.textAlign='left';}
      ctx.fillStyle='#9fb2c4';ctx.fillText(tr(`心脏射出 {0} L/min · ECMO {1} L/min`,fmt(L.co,1),fmt(L.Q,1)),x0,h-14);}}
  ['v-cfg','v-q','v-co','v-shunt','v-gap'].forEach(id=>$(id).addEventListener('input',run));
  document.querySelectorAll('[data-vpreset]').forEach(b=>b.onclick=()=>{const [cfg,q,co,sh,d]=b.dataset.vpreset.split(',');$('v-cfg').value=cfg;$('v-q').value=q;$('v-co').value=co;$('v-shunt').value=sh;$('v-gap').value=d;run();});
  run();return {state:()=>last};
}
