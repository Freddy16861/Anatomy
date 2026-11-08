// Records a seamless looping "teardown reel" for the FreddyLab gallery wall:
// several cases, each one assembled -> exploded -> hold -> reassembled, captured
// frame by frame through the case's own deterministic API (set(mode, progress)),
// so the result does not depend on how fast the browser renders.
//
//   node scripts/capture-explode-loop.mjs            full reel
//   node scripts/capture-explode-loop.mjs --probe    3 stills per case, for framing checks
//
// Output: video_intro/wall-loop/ (frames/, fredgineer-teardown.mp4/.webm, poster.jpg).
// Needs dist/ built and ffmpeg (FFMPEG env var or on PATH).
import {createRequire} from 'node:module';
import {mkdir,readdir,rm,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');

// [case id, window API name, mode, camera distance multiplier applied after each auto-frame (OrbitControls wheel dolly, 0.95 per 100 px)]
export const REEL=[
  ['nvidia-rubin','nvidiaRubin','explode',1.18],
  ['raptor3','raptor3','explode',1.5],
  ['fold7-hinge','fold','teardown',1],
  ['ford-carrier','fordCarrier','explode',1],
  ['neuralink','neuralink','explode',1.35],
];
const FPS=30,W=1280,H=720,SCALE=1.5;
// Per-case timeline in seconds: hold assembled, explode, hold exploded, reassemble.
const SEG=[0.6,2.2,1.6,1.4];
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function progressAt(s){
  const [a,b,c,d]=SEG;
  if(s<a)return 0;s-=a;
  if(s<b)return ease(s/b);s-=b;
  if(s<c)return 1;s-=c;
  return 1-ease(Math.min(1,s/d));
}
const segFrames=Math.round(SEG.reduce((x,y)=>x+y)*FPS);
const probe=process.argv.includes('--probe');
const only=process.argv.find(a=>a.startsWith('--only='))?.slice(7).split(',');
const out=path.resolve('video_intro/wall-loop'),framesDir=path.join(out,'frames');
await mkdir(framesDir,{recursive:true});
// Clear old reel frames (keep the folder itself: a shell or viewer may be sitting in it).
if(!probe)for(const f of await readdir(framesDir))if(/^f\d+\.png$/.test(f))await rm(path.join(framesDir,f));

const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,
  args:['--ignore-gpu-blocklist','--enable-gpu','--use-angle=d3d11','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
const reel=REEL.filter(([id])=>!only||only.includes(id));
let frame=0;
try{
  for(const [id,api,mode,zoom] of reel){
    const context=await browser.newContext({viewport:{width:W,height:H},deviceScaleFactor:SCALE});
    const page=await context.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(`dist/cases/${id}/index.html`)).href+'?lang=en',{timeout:90000});
    await page.waitForFunction(n=>window[n],api,{timeout:90000});
    // Let the 3D viewport fill the window so the canvas is exactly W x H CSS px.
    await page.addStyleTag({content:'#viewport{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;z-index:99999!important;margin:0!important;border-radius:0!important}'});
    await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
    const modes=await page.evaluate(()=>[...new Set([...document.querySelectorAll('[data-mode]')].map(b=>b.dataset.mode))]);
    if(!modes.includes(mode))throw new Error(`${id}: no "${mode}" mode (has ${modes.join(', ')})`);
    const raf=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    await page.mouse.move(W/2,H/2);
    const grab=async p=>{
      await page.evaluate(([n,m,p])=>window[n].set(m,p),[api,mode,p]);await raf();
      if(zoom!==1){await page.mouse.wheel(0,Math.log(zoom)/Math.log(1/.95)*100);await raf();}
      return page.evaluate(()=>{const c=document.querySelector('#viewport canvas');return {data:c.toDataURL('image/png'),w:c.width,h:c.height};});
    };
    const save=async(file,p)=>{const r=await grab(p);await writeFile(file,Buffer.from(r.data.split(',')[1],'base64'));return r;};
    const t0=Date.now();
    if(probe){
      for(const p of [0,.5,1]){const r=await save(path.join(framesDir,`probe-${id}-${p}.png`),p);if(p===0)console.log(id,'canvas',r.w,'x',r.h);}
    }else{
      for(let i=0;i<segFrames;i++){await save(path.join(framesDir,`f${String(frame).padStart(5,'0')}.png`),progressAt(i/FPS));frame++;}
    }
    console.log(`${id}: ${probe?3:segFrames} frames in ${((Date.now()-t0)/1000).toFixed(1)} s${errors.length?' — page errors: '+errors.join(' | '):''}`);
    await context.close();
  }
}finally{await browser.close();}

if(!probe){
  const ff=process.env.FFMPEG||'ffmpeg',input=['-framerate',String(FPS),'-i',path.join(framesDir,'f%05d.png')];
  const scale=`scale=${W}:${H}:flags=lanczos`;
  const run=args=>{const r=spawnSync(ff,['-y','-loglevel','error',...args],{stdio:'inherit'});if(r.status)throw new Error('ffmpeg failed: '+args.at(-1));};
  run([...input,'-vf',scale+',format=yuv420p','-c:v','libx264','-preset','slow','-crf','23','-movflags','+faststart','-an',path.join(out,'fredgineer-teardown.mp4')]);
  run([...input,'-vf',scale+',format=yuv420p','-c:v','libvpx-vp9','-b:v','0','-crf','36','-row-mt','1','-an',path.join(out,'fredgineer-teardown.webm')]);
  // Poster: the first case at full explosion.
  const posterFrame=Math.round((SEG[0]+SEG[1]+SEG[2]/2)*FPS);
  run(['-i',path.join(framesDir,`f${String(posterFrame).padStart(5,'0')}.png`),'-vf',scale,'-q:v','3',path.join(out,'poster.jpg')]);
  console.log(`Reel: ${frame} frames, ${(frame/FPS).toFixed(1)} s -> ${out}`);
}
