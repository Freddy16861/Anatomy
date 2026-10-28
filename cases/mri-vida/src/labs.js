import {tr} from './i18n.js';
import {TISSUES,SEQ_PRESETS,KS_PRESETS,KSPACE_N,signal,tissueMap,phantomImage,kspaceOf,reconstruct,snrRel,scanTime,nullTI,PUBLIC,clamp} from './data.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
export const mmss=s=>`${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,'0')}`;
const N=KSPACE_N;
function paint(ctx,img,x0,y0,size,{gain=1,max=null}={}){const id=ctx.createImageData(N,N);let mx=max??0;if(max==null)for(const v of img)mx=Math.max(mx,v);mx=mx||1;
  for(let i=0;i<N*N;i++){const v=Math.round(255*clamp(img[i]/mx*gain));id.data[i*4]=id.data[i*4+1]=id.data[i*4+2]=v;id.data[i*4+3]=255;}
  const c=document.createElement('canvas');c.width=c.height=N;c.getContext('2d').putImageData(id,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(c,x0,y0,size,size);}

// Lab 1: sequence parameters → tissue signals → the slice, plus contrast, CSF, lesion and scan time.
export function initContrastLab(){
  const cv=$('c-canvas');if(!cv)return null;const ctx=cv.getContext('2d'),map=tissueMap();let last=null;
  const keys=['wm','gm','csf','lesion','fat'];
  function run(){const seq=$('c-seq').value,TR=+$('c-tr').value,TE=Math.min(+$('c-te').value,TR-1),TI=+$('c-ti').value,flip=+$('c-flip').value,etl=+$('c-etl').value,P={seq,TR,TE,TI,flip};
    const S=Object.fromEntries(Object.entries(TISSUES).map(([k,t])=>[k,signal(t,P)])),time=scanTime({TR,etl,N:256});last={...P,etl,S,time};
    $('c-tr-v').textContent=`${TR.toLocaleString()} ms`;$('c-te-v').textContent=`${TE} ms`;$('c-ti-v').textContent=seq==='ir'?`${TI.toLocaleString()} ms`:'—';$('c-flip-v').textContent=`${flip}°`;$('c-etl-v').textContent=`${etl}`;
    $('c-ti').disabled=seq!=='ir';$('c-flip').disabled=seq!=='gre';
    const ratio=(a,b)=>b>1e-6?fmt(a/b,2):'—';$('c-wg').textContent=ratio(S.wm,S.gm);$('c-csf').textContent=fmt(S.csf,2);$('c-les').textContent=ratio(S.lesion,S.wm);$('c-fat').textContent=fmt(S.fat,2);$('c-time').textContent=mmss(time);
    const brightest=keys.reduce((a,k)=>S[k]>S[a]?k:a,'wm'),notes=[];
    if(seq==='ir'&&Math.abs(TI-nullTI(TISSUES.csf.t1,TR))<200)notes.push(tr('脑脊液被压黑（FLAIR）：贴着脑室的病灶变得显眼'));
    if(seq==='ir'&&Math.abs(TI-nullTI(TISSUES.fat.t1,TR))<60)notes.push(tr('脂肪被压黑（STIR）'));
    if(seq!=='ir'&&S.wm>S.gm&&S.csf<S.gm)notes.push(tr('白质比灰质亮、脑脊液黑：T1 加权，看解剖结构'));
    if(seq!=='ir'&&S.csf>S.gm&&S.gm>S.wm)notes.push(tr('脑脊液最亮：T2 加权，水多的地方（水肿、病灶）发亮'));
    if(time>600)notes.push(tr('一组扫描超过 10 分钟：病人很难一直不动'));
    $('c-note').textContent=notes.length?notes.join(' · '):tr(`最亮的是{0}`,TISSUES[brightest].name);draw();}
  function draw(){const {S}=last,w=cv.width,h=cv.height,img=new Float64Array(N*N);for(let i=0;i<N*N;i++)img[i]=S[map[i]];let mx=0;for(const k of keys)mx=Math.max(mx,S[k]);
    ctx.fillStyle='#10171a';ctx.fillRect(0,0,w,h);paint(ctx,img,14,14,h-28,{max:mx||1});
    const x0=h+10,bw=w-x0-24;ctx.font='11px monospace';ctx.fillStyle='#9fb2c4';ctx.fillText(tr('各组织信号（相对最亮者）'),x0,26);
    keys.forEach((k,i)=>{const y=46+i*48,v=mx?S[k]/mx:0;ctx.fillStyle='#9fb2c4';ctx.fillText(TISSUES[k].name,x0,y);ctx.fillStyle='#ffffff14';ctx.fillRect(x0,y+6,bw,18);const g=Math.round(255*v);ctx.fillStyle=`rgb(${g},${g},${g})`;ctx.fillRect(x0,y+6,bw*v,18);
      ctx.fillStyle=v>.55?'#10171a':'#e8eef2';ctx.fillText(fmt(S[k],3),x0+6,y+19);});
    ctx.fillStyle='#7f909c';ctx.fillText(`T1 / T2 (ms): WM ${TISSUES.wm.t1}/${TISSUES.wm.t2} · GM ${TISSUES.gm.t1}/${TISSUES.gm.t2}`,x0,h-16);}
  ['c-seq','c-tr','c-te','c-ti','c-flip','c-etl'].forEach(id=>$(id).addEventListener('input',run));
  document.querySelectorAll('[data-cpreset]').forEach(b=>b.onclick=()=>{const P=SEQ_PRESETS[b.dataset.cpreset];$('c-seq').value=P.seq;$('c-tr').value=P.TR;$('c-te').value=P.TE;if(P.TI)$('c-ti').value=P.TI;$('c-flip').value=P.flip;$('c-etl').value=P.etl;run();});
  run();return {state:()=>last};
}

// Lab 2: drop parts of k-space, undersample, move the patient, change B0 and the matrix → reconstruction.
export function initKspaceLab(){
  const cv=$('k-canvas');if(!cv)return null;const ctx=cv.getContext('2d'),img=phantomImage(SEQ_PRESETS.t2),k=kspaceOf(img);let mx=0;for(const v of img)mx=Math.max(mx,v);let last=null;
  function run(){const keep=$('k-keep').value,R=+$('k-r').value,pi=$('k-pi').checked&&R>1,motion=+$('k-motion').value/100,B=+$('k-b').value,n=+$('k-n').value;
    const snr=snrRel({B,N:n,R}),noise=.012/snr,crop=n<N?n/N:1;
    const kk={re:Float64Array.from(k.re),im:Float64Array.from(k.im)};if(crop<1)for(let j=0;j<N;j++)for(let i=0;i<N;i++)if(Math.abs(i-N/2)>N*crop/2||Math.abs(j-N/2)>N*crop/2){kk.re[j*N+i]=0;kk.im[j*N+i]=0;}
    const r=reconstruct(kk,{keep,R,pi,motion,noise:noise*mx});
    const lines=Math.round(r.acquired*crop),rel=lines/N;last={keep,R,pi,motion,B,n,snr,noise,acquired:r.acquired,lines,rel,rec:r.img,acq:r.acq};
    $('k-motion-v').textContent=`${Math.round(motion*100)}%`;$('k-pi').disabled=R===1;
    $('k-res').textContent=`${fmt(240/n,2)} mm`;$('k-lines').textContent=`${lines} / ${n}`;$('k-time').textContent=`${Math.round(rel*100)}%`;$('k-snr').textContent=`${fmt(snr*100,0)}%`;
    const notes=[];if(keep==='center')notes.push(tr('只有中心：明暗对了，细节没了'));if(keep==='edges')notes.push(tr('只有边缘：只剩轮廓和细节，没有大块明暗'));
    if(R>1&&!pi)notes.push(tr(`隔 {0} 行采一行：视野变成 1/{0}，图像折叠`,R));if(R>1&&pi)notes.push(tr(`并行成像：时间省到 1/{0}，信噪比降到 {1}%`,R,Math.round(snr*100)));
    if(motion>0)notes.push(tr('病人移动：每一行的相位都不一样，沿相位编码方向拖出鬼影'));if(B<1)notes.push(tr('低场：信号弱，噪点多；但孔径更大、更安静、几乎不用液氦'));if(B>5)notes.push(tr('7 T：信噪比更高，但射频加热和图像不均匀更难控制'));
    $('k-note').textContent=notes.length?notes.join(' · '):tr('完整采集：图像与原图一致');draw();}
  function draw(){const {rec,acq}=last,w=cv.width,h=cv.height,s=h-40;ctx.fillStyle='#10171a';ctx.fillRect(0,0,w,h);ctx.font='11px monospace';ctx.fillStyle='#9fb2c4';
    // k-space: log magnitude with the dropped lines blacked out
    const L=new Float64Array(N*N);let lm=0;for(let i=0;i<N*N;i++){L[i]=Math.log1p(Math.hypot(k.re[i],k.im[i]));lm=Math.max(lm,L[i]);}
    const crop=last.n<N?last.n/N:1;for(let j=0;j<N;j++)for(let i=0;i<N;i++)if(!acq[j]||Math.abs(i-N/2)>N*crop/2||Math.abs(j-N/2)>N*crop/2)L[j*N+i]=0;
    paint(ctx,L,14,26,s,{max:lm,gain:1.15});ctx.fillText(tr('k 空间（黑行 = 没采）'),14,16);
    paint(ctx,rec,s+40,26,s,{max:mx*1.05});ctx.fillStyle='#9fb2c4';ctx.fillText(tr('重建图像'),s+40,16);
    ctx.fillStyle='#7f909c';ctx.fillText(tr('相位编码 ↕'),14,h-4);ctx.fillText(tr('频率编码 ↔'),s-60,h-4);}
  ['k-keep','k-r','k-pi','k-motion','k-b','k-n'].forEach(id=>$(id).addEventListener('input',run));
  document.querySelectorAll('[data-kpreset]').forEach(b=>b.onclick=()=>{const P=KS_PRESETS[b.dataset.kpreset];$('k-keep').value=P.keep;$('k-r').value=String(P.R);$('k-pi').checked=P.pi;$('k-motion').value=P.motion*100;$('k-b').value=String(P.B);$('k-n').value=String(P.N);run();});
  run();return {state:()=>last};
}
