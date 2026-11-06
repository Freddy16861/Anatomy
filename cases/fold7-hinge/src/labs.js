import {tr} from './i18n.js';
import {flexState,makeFlex,FLEX,STACK,PUBLIC,DELTA_C,DEG,BEND_PRESETS,TORQUE_PRESETS,CAM,hingeTorque,holds,freeStopRange,edgeForce,gravityTorque,lifeYears,clamp} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const heat=k=>{const t=clamp(k*1.9);return `hsl(${Math.round(216-216*t)},85%,55%)`;};

// Lab 1: bend shape → the closed cross-section, the tightest radius, UTG strain and the gap between the screen halves.
export function bendModel({shape='drop',alpha=0,a0=FLEX.a0,delta=DELTA_C/DEG,utg=45}={}){
  const flex=makeFlex(a0,FLEX.c,FLEX.L),st=flexState(alpha,{shape,flex,delta:delta*DEG,utg:utg/1000});
  const thick=2*(st.end.x+PUBLIC.Topen-STACK.tD/2),strain=st.strain,allow=STACK.utgAllow;
  return {...st,thick,strain,allow,ok:strain<=allow,collide:st.gap<-1e-6,shape,alpha,a0,delta,utg};
}
export function initBendLab(){
  const cv=$('b-canvas');if(!cv)return null;const ctx=cv.getContext('2d');let last=null;
  function run(){const P={shape:$('b-shape').value,alpha:+$('b-alpha').value,a0:+$('b-a0').value,delta:+$('b-delta').value,utg:+$('b-utg').value};
    $('b-a0').disabled=$('b-delta').disabled=P.shape==='u';
    const m=bendModel(P);last=m;
    $('b-alpha-v').textContent=`${P.alpha}°`;$('b-a0-v').textContent=`${fmt(P.a0,1)} mm`;$('b-delta-v').textContent=`${fmt(P.delta,1)}°`;$('b-utg-v').textContent=`${P.utg} µm`;
    $('b-r').textContent=Number.isFinite(m.Rmin)?`${fmt(m.Rmin,2)} mm`:'∞';$('b-strain').textContent=`${fmt(m.strain*100,2)}%`;$('b-gap').textContent=`${fmt(m.gap,2)} mm`;$('b-thick').textContent=P.alpha<1?`${fmt(m.thick,1)} mm`:'—';
    const notes=[];
    if(!m.ok)notes.push(tr(`UTG 应变 {0}% 超过允许的 {1}%：玻璃会裂`,fmt(m.strain*100,2),fmt(m.allow*100,1)));
    if(m.collide)notes.push(tr('两半屏幕在顶端撞在一起：反向弯太大'));
    if(P.alpha<1&&!m.collide&&m.gap>1.2)notes.push(P.shape==='u'?tr(`U 形：为了不弯得太急，两半之间要留 {0} mm 的缝，合上要 {1} mm 厚`,fmt(m.gap,1),fmt(m.thick,1)):tr(`两半合不拢，留了 {0} mm 的缝`,fmt(m.gap,1)));
    if(P.shape==='drop'&&P.alpha<1&&m.ok&&!m.collide&&m.gap<=1.2)notes.push(tr(`水滴形：底部半径 {0} mm，两半几乎贴紧，合上 {1} mm`,fmt(m.Rmin,2),fmt(m.thick,1)));
    if(P.alpha>=1)notes.push(tr(`半开 {0}°：弯得越少，应变越小`,P.alpha));
    $('b-note').textContent=notes.join(' · ');draw();}
  function draw(){const m=last,w=cv.width,h=cv.height;ctx.fillStyle='#10171a';ctx.fillRect(0,0,w,h);
    const sc=Math.min(18,h/14),ox=w*.36,oy=h-46,X=x=>ox+x*sc,Y=y=>oy-y*sc;
    // spine outline
    ctx.strokeStyle='#3c4a52';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(X(-PUBLIC.Tclosed/2),Y(-.95),PUBLIC.Tclosed*sc,(2.5-.95)*sc,6);ctx.stroke();
    // halves (rigid, 30 mm shown) and the curve
    const M=m.pts.length-1;
    for(const sg of [-1,1]){const e=m.end,a=sg*e.a,ox2=sg*e.x,oy2=e.y,tx=Math.cos(a)*sg,ty=Math.sin(a)*sg,nx=-Math.sin(a),ny=Math.cos(a),L=Math.min(26,(h-60)/sc-e.y);const bot=-(PUBLIC.Topen-STACK.tD/2);
      ctx.fillStyle='#2c3a52';ctx.beginPath();const c=[[0,STACK.tD/2],[0,bot],[L,bot],[L,STACK.tD/2]].map(([u,v])=>[X(ox2+tx*u+nx*v),Y(oy2+ty*u+ny*v)]);ctx.moveTo(...c[0]);for(const q of c.slice(1))ctx.lineTo(...q);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#5a6f92';ctx.stroke();ctx.strokeStyle='#9fb9e6';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(...c[0]);ctx.lineTo(...c[3]);ctx.stroke();ctx.lineWidth=1;}
    ctx.lineWidth=4;for(let i=-M;i<M;i++){const q0=m.pts[Math.abs(i)],q1=m.pts[Math.abs(i+1)],s0=i<0?-1:1,s1=i+1<0?-1:1;ctx.strokeStyle=heat(Math.abs(q0.k));ctx.beginPath();ctx.moveTo(X(s0*q0.x),Y(q0.y));ctx.lineTo(X(s1*q1.x),Y(q1.y));ctx.stroke();}
    ctx.lineWidth=1;if(Number.isFinite(m.Rmin)&&m.Rmin<40){ctx.strokeStyle='#ffffff66';ctx.setLineDash([3,3]);ctx.beginPath();ctx.arc(X(0),Y(m.Rmin),m.Rmin*sc,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);}
    // legend
    ctx.font='11px monospace';ctx.fillStyle='#9fb2c4';const lx=w*.7;ctx.fillText(tr('截面（单位 mm）'),lx,24);
    for(let i=0;i<=10;i++){ctx.fillStyle=heat(i/10/1.9);ctx.fillRect(lx+i*12,36,12,10);}ctx.fillStyle='#9fb2c4';ctx.fillText(tr('平直'),lx,62);ctx.fillText(tr('弯得急'),lx+90,62);
    ctx.fillText(tr(`最小半径 {0}`,Number.isFinite(m.Rmin)?fmt(m.Rmin,2)+' mm':'∞'),lx,92);ctx.fillText(tr(`UTG {0} µm → {1}%`,m.utg,fmt(m.strain*100,2)),lx,112);
    const bw=120,v=clamp(m.strain/(m.allow*1.6));ctx.fillStyle='#ffffff14';ctx.fillRect(lx,122,bw,10);ctx.fillStyle=m.ok?'#5fc48c':'#ff6b4a';ctx.fillRect(lx,122,bw*v,10);ctx.fillStyle='#fff';ctx.fillRect(lx+bw/1.6,118,2,18);ctx.fillStyle='#7f909c';ctx.fillText(tr('白线 = 允许值'),lx,150);
    ctx.fillStyle='#7f909c';ctx.fillText('5 mm',X(-12),oy+30);ctx.fillRect(X(-12),oy+16,5*sc,2);}
  ['b-shape','b-alpha','b-a0','b-delta','b-utg'].forEach(id=>$(id).addEventListener('input',run));
  document.querySelectorAll('[data-bpreset]').forEach(b=>b.onclick=()=>{const P=BEND_PRESETS[b.dataset.bpreset];$('b-shape').value=P.shape;$('b-alpha').value=P.alpha;$('b-a0').value=P.a0;$('b-delta').value=P.delta;$('b-utg').value=P.utg;run();});
  run();return {state:()=>last};
}

// Lab 2: spring preload, friction and cam rise → the static torque curve, where it holds, how hard it is to open.
export function torqueModel({F0=CAM.F0,k=CAM.k,mu=CAM.mu,rise=CAM.rise,n=CAM.n}={}){const c={...CAM,F0,k,mu,rise,n};const range=freeStopRange(c),curve=[];
  for(let a=0;a<=180;a+=1){const h=holds(a,c);curve.push({a,net:h.net,friction:h.friction,hold:h.hold});}
  return {c,range,curve,edge90:edgeForce(90,c).open,edge45:edgeForce(45,c).open,snapIn:edgeForce(5,c).open};}
export function initTorqueLab(){
  const cv=$('t-canvas');if(!cv)return null;const ctx=cv.getContext('2d');let last=null;
  function run(){const P={F0:+$('t-f0').value,mu:+$('t-mu').value,rise:+$('t-rise').value,k:CAM.k,n:CAM.n},probe=+$('t-angle').value,m=torqueModel(P);last={...m,probe,probeHold:holds(probe,m.c)};
    $('t-f0-v').textContent=`${P.F0} N`;$('t-mu-v').textContent=fmt(P.mu,2);$('t-rise-v').textContent=`${fmt(P.rise,2)} mm`;$('t-angle-v').textContent=`${probe}°`;
    $('t-range').textContent=m.range?`${m.range[0]}° – ${m.range[1]}°`:tr('停不住');$('t-open').textContent=`${fmt(m.edge90,2)} N`;$('t-snap').textContent=`${fmt(m.snapIn,2)} N`;
    const ph=last.probeHold;$('t-probe').textContent=ph.hold?tr('停住'):ph.net>0?tr('弹向展平'):tr('落向合上');
    const notes=[];if(!m.range)notes.push(tr('摩擦力矩连重力都托不住：一松手就掉'));else if(m.range[1]-m.range[0]>150)notes.push(tr('几乎处处都能停，但开合的“咔哒”感变弱'));
    if(m.edge90>2.5)notes.push(tr(`在外沿要用 {0} N 才能掰开：太紧`,fmt(m.edge90,1)));if(P.rise<.02)notes.push(tr('凸轮几乎没有斜坡：合上和展平都不会被吸住'));
    if(!notes.length&&m.range)notes.push(tr(`{0}° 到 {1}° 之间松手都能停住，两头“咔”地吸住`,m.range[0],m.range[1]));
    $('t-note').textContent=notes.join(' · ');draw();}
  function draw(){const m=last,w=cv.width,h=cv.height;ctx.fillStyle='#10171a';ctx.fillRect(0,0,w,h);const x0=46,x1=w-16,y0=24,y1=h-36,mx=Math.max(160,...m.curve.map(c=>Math.abs(c.net)+5),m.c.mu*m.c.F0*m.c.rm*m.c.n*1.6);
    const X=a=>x0+(x1-x0)*a/180,Y=v=>(y0+y1)/2-v/mx*(y1-y0)/2;
    ctx.fillStyle='#5fc48c22';ctx.beginPath();m.curve.forEach((c,i)=>i?ctx.lineTo(X(c.a),Y(c.friction)):ctx.moveTo(X(c.a),Y(c.friction)));for(let i=m.curve.length-1;i>=0;i--)ctx.lineTo(X(m.curve[i].a),Y(-m.curve[i].friction));ctx.fill();
    ctx.strokeStyle='#ffffff22';ctx.beginPath();ctx.moveTo(x0,Y(0));ctx.lineTo(x1,Y(0));ctx.stroke();
    ctx.strokeStyle='#ff8a5c';ctx.lineWidth=2;ctx.beginPath();m.curve.forEach((c,i)=>i?ctx.lineTo(X(c.a),Y(-gravityTorque(c.a))):ctx.moveTo(X(c.a),Y(-gravityTorque(c.a))));ctx.stroke();
    ctx.strokeStyle='#e8eef2';ctx.beginPath();m.curve.forEach((c,i)=>i?ctx.lineTo(X(c.a),Y(c.net)):ctx.moveTo(X(c.a),Y(c.net)));ctx.stroke();ctx.lineWidth=1;
    if(m.range){ctx.fillStyle='#5fc48c';ctx.fillRect(X(m.range[0]),y1+6,X(m.range[1])-X(m.range[0]),4);}
    const px=X(m.probe);ctx.strokeStyle=m.probeHold.hold?'#5fc48c':'#ff6b4a';ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(px,y0);ctx.lineTo(px,y1);ctx.stroke();ctx.setLineDash([]);
    ctx.font='11px monospace';ctx.fillStyle='#9fb2c4';ctx.fillText(tr('力矩 N·mm（正 = 推向展平）'),x0,14);for(const a of [0,45,90,135,180])ctx.fillText(`${a}°`,X(a)-10,h-12);
    ctx.fillStyle='#e8eef2';ctx.fillText(tr('白：凸轮 + 重力'),x1-210,y0+12);ctx.fillStyle='#ff8a5c';ctx.fillText(tr('橙：重力'),x1-210,y0+28);ctx.fillStyle='#5fc48c';ctx.fillText(tr('绿带：摩擦能托住的范围'),x1-210,y0+44);}
  ['t-f0','t-mu','t-rise','t-angle'].forEach(id=>$(id).addEventListener('input',run));
  document.querySelectorAll('[data-tpreset]').forEach(b=>b.onclick=()=>{const P=TORQUE_PRESETS[b.dataset.tpreset];$('t-f0').value=P.F0;$('t-mu').value=P.mu;$('t-rise').value=P.rise;run();});
  run();return {state:()=>last};
}
// Life: folds per day → years.
export function initLife(){const el=$('life-day');if(!el)return null;const run=()=>{const d=+el.value;$('life-day-v').textContent=tr(`每天 {0} 次`,d);$('life-y7').textContent=tr(`{0} 年`,fmt(lifeYears(d),1));$('life-y6').textContent=tr(`{0} 年`,fmt(lifeYears(d,PUBLIC.fold6Folds),1));};el.addEventListener('input',run);run();return {run};}
