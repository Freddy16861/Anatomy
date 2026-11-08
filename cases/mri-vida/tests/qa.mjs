import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sample,PUBLIC,TISSUES,SEQ_PRESETS,signal,larmor,contour,KSPACE_N,MAGNET_KEYS,BORE_KEYS,GEO,ISO_Y,fieldAxial,snrRel} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/mri-vida/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.mri.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const shot=(page,name)=>page.locator('.stage-wrap').screenshot({path:`${dir}/${name}.png`});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',checks.length,e.stack.slice(0,700));});page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/mri-vida/index.html')).href+'?lang=zh-CN',{timeout:90000});await page.waitForFunction(()=>window.mri,{timeout:90000});
 await page.locator('.stage-wrap').scrollIntoViewIfNeeded();await page.waitForTimeout(800);await shot(page,'scan');await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);assert.ok(initial.render.calls<450,`draw calls ${initial.render.calls}`);
 // the magnet is built at its published size: 186 cm cover to cover, transport width 245 cm
 await page.evaluate(()=>window.mri.set('magnet',0));const cb=await page.evaluate(()=>window.mri.bounds('cover'));const len=cb.max[2]-cb.min[2],wid=cb.max[0]-cb.min[0],hgt=cb.max[1]-cb.min[1];
 assert.ok(Math.abs(len-PUBLIC.sysLen/100)<.04,`cover length ${len}`);assert.ok(wid<PUBLIC.transport[1]/100&&wid>2.2,`cover width ${wid}`);assert.ok(Math.abs(hgt-GEO.cover.h)<.05,`cover height ${hgt}`);
 const lb=await page.evaluate(()=>window.mri.bounds('liner'));near(lb.max[1]-ISO_Y,GEO.liner.r+GEO.liner.t,.01,'liner top = bore radius');
 checks.push(`scene built (${initial.render.calls} draw calls); covers ${(len*100).toFixed(0)} × ${(wid*100).toFixed(0)} × ${(hgt*100).toFixed(0)} cm, bore ${PUBLIC.bore} cm`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.mri.captureCover());assert.equal(c.width,3840);await writeFile('cases/mri-vida/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 await page.evaluate(()=>window.mri.set('scan',.04));for(const view of ['front','side','top','rear']){await page.evaluate(v=>window.mri.view(v),view);await page.waitForTimeout(200);await shot(page,`view-${view}`);}
 const f0=larmor();
 for(const [mode,p] of [['scan',.04],['scan',.2],['scan',.3],['scan',.42],['scan',.56],['scan',.75],['scan',.95],['magnet',0],['magnet',.35],['magnet',.55],['magnet',1],['coils',.05],['coils',.25],['coils',.4],['coils',.55],['coils',.7],['coils',.9],
   ['spin',.05],['spin',.2],['spin',.35],['spin',.5],['spin',.7],['spin',.95],['kspace',.08],['kspace',.2],['kspace',.36],['kspace',.6],['kspace',.95],['safety',.05],['safety',.2],['safety',.38],['safety',.55],['safety',.66],['safety',.95],['compare',.1],['compare',.5],['compare',.9]]){
   await page.evaluate(([m,p])=>window.mri.set(m,p),[mode,p]);await page.waitForTimeout(300);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await shot(page,`${mode}-${p}`);const rows=s.readout,m=sample(mode,p);
   if(mode==='scan'){assert.equal(s.state,`${fmt(m.noise,1)} dB(A)`,'noise readout = model');assert.equal(rows[1],`${fmt(f0,2)} MHz`,'Larmor readout');assert.equal(rows[2],`${fmt(m.slide,2)} m`,'table travel = model');assert.equal(rows[4],`${m.rows} / ${KSPACE_N} 行`);}
   if(mode==='magnet'&&p===1)assert.equal(s.labels.length,12,'twelve part labels');
   if(mode==='coils'&&m.axis)assert.equal(s.state,`${fmt(m.G*PUBLIC.gradXQ[0],1)} mT/m`,'gradient = model');
   if(mode==='spin'){assert.equal(rows[3],fmt(m.mz,3),'Mz = Bloch');assert.equal(rows[4],fmt(m.mxy,3),'Mxy = Bloch');}
   if(mode==='kspace')assert.equal(s.state,`${m.rows} / ${KSPACE_N}`,'k-space lines = model');
   if(mode==='safety'){assert.equal(s.state,`${fmt(fieldAxial(m.cylZ),1)} mT`,'field at the cylinder = model');const c5=contour(.5);assert.equal(rows[0],`${c5.radial} / ${c5.axial} m`);}
   if(mode==='compare'&&p===.9)assert.ok(s.labels.length>=5,'devices and the person labelled');}
 checks.push(`seven modes at 37 stages; noise, Larmor ${fmt(f0,2)} MHz, table travel, gradient, Bloch Mz/Mxy, k-space lines and fringe-field readouts match the pure model`);
 // cutaway and picking in the exploded view
 await page.evaluate(()=>{window.mri.set('magnet',1);window.mri.cut(true);});await page.waitForTimeout(250);assert.equal((await S(page)).cut,true);await shot(page,'magnet-cut');await page.evaluate(()=>window.mri.cut(false));
 for(const key of [...MAGNET_KEYS,...BORE_KEYS]){await page.locator(`[data-system="${key}"]`).click();await page.waitForTimeout(80);const st=await S(page);assert.equal(st.selected,key);assert.equal(st.mode,'magnet');}
 await page.evaluate(()=>window.mri.set('magnet',1));await page.waitForTimeout(300);
 const at=await page.evaluate(()=>window.mri.project([.6,1.06+.6,.45]));await page.mouse.click(at[0],at[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'coils','click on the shield coil picks the coils');
 checks.push('twelve parts selectable; focus opens the exploded view; half-section; scene picking');
 await page.locator('[data-mode="kspace"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 // contrast lab
 await page.locator('#clab').scrollIntoViewIfNeeded();
 for(const k of ['t1','t2','flair','stir']){await page.locator(`[data-cpreset="${k}"]`).click();await page.waitForTimeout(120);const c=await page.evaluate(()=>window.mri.labs.contrast());const P=SEQ_PRESETS[k];
   assert.equal(c.TR,P.TR);assert.equal(c.TI,P.TI||c.TI);const want=signal(TISSUES.csf,{...P});assert.ok(Math.abs(c.S.csf-want)<1e-12,`${k}: CSF signal = model`);await page.locator('#clab').screenshot({path:`${dir}/lab-contrast-${k}.png`});}
 assert.match(await page.locator('#c-note').textContent(),/STIR/);await page.locator('[data-cpreset="flair"]').click();assert.match(await page.locator('#c-note').textContent(),/FLAIR/);
 checks.push('contrast lab: T1/T2/FLAIR/STIR presets give the model signals; FLAIR and STIR notes appear');
 // k-space lab
 await page.locator('#klab').scrollIntoViewIfNeeded();
 await page.locator('[data-kpreset="alias"]').click();await page.waitForTimeout(150);let k=await page.evaluate(()=>window.mri.labs.kspace());assert.equal(k.acquired,KSPACE_N/2);assert.equal(await page.locator('#k-time').textContent(),'50%');await page.locator('#klab').screenshot({path:`${dir}/lab-k-alias.png`});
 await page.locator('[data-kpreset="pi"]').click();k=await page.evaluate(()=>window.mri.labs.kspace());assert.equal(await page.locator('#k-snr').textContent(),`${fmt(snrRel({R:2})*100,0)}%`,'SNR = model');
 await page.locator('[data-kpreset="center"]').click();await page.locator('#klab').screenshot({path:`${dir}/lab-k-center.png`});await page.locator('[data-kpreset="motion"]').click();await page.locator('#klab').screenshot({path:`${dir}/lab-k-motion.png`});
 await page.locator('[data-kpreset="low"]').click();k=await page.evaluate(()=>window.mri.labs.kspace());assert.ok(k.snr<.25,'0.55 T is noisy');await page.locator('#klab').screenshot({path:`${dir}/lab-k-low.png`});await page.locator('[data-kpreset="full"]').click();
 checks.push(`k-space lab: R = 2 keeps 64 lines and 50 % time, parallel imaging SNR ${fmt(snrRel({R:2})*100,0)} %, centre/motion/0.55 T views`);
 // scroll story
 const seen=[];for(let i=0;i<6;i++){await page.evaluate(i=>document.querySelectorAll('[data-step]')[i].scrollIntoView({block:'center'}),i);await page.waitForTimeout(700);const st=await page.evaluate(()=>window.mriStory.state());seen.push(st.mode);assert.equal(st.step,i,`story step ${i}`);if(i===1||i===4)await page.screenshot({path:`${dir}/story-${i}.png`});}
 assert.deepEqual(seen,['scan','magnet','coils','spin','kspace','safety']);
 await page.locator('[data-step="3"] button').click();await page.waitForTimeout(500);assert.equal((await S(page)).mode,'spin','story button opens the lab');checks.push('six-step scroll story; step buttons jump into the lab');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.mri.set('magnet',1));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 const wide=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,5).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)));assert.deepEqual(wide,[],'no horizontal overflow');
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['scan',.3],['magnet',1],['coils',.25],['spin',.5],['kspace',.95],['safety',.55],['compare',.5]]){await page.evaluate(([m,p])=>window.mri.set(m,p),[m,p]);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot(page,`mobile-${m}`);}
 await page.evaluate(()=>{window.mri.set('scan',.04);scrollTo(0,0);});await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});
 await page.evaluate(()=>document.querySelectorAll('[data-step]')[2].scrollIntoView({block:'center'}));await page.waitForTimeout(600);await page.screenshot({path:`${dir}/mobile-story.png`});checks.push('390px mobile layout in all seven modes and the story, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/mri-vida.html')).href+'?lang=zh-CN',{timeout:90000});await file.waitForFunction(()=>window.mri,{timeout:90000});assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="magnet"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await shot(file,'offline-reduced');checks.push('offline export; reduced motion static until the user plays');
 await file.goto(pathToFileURL(path.resolve('dist/exports/mri-vida.html')).href+'?lang=en',{timeout:90000});await file.waitForFunction(()=>window.mri);assert.match(await file.locator('h1').textContent(),/MRI/);
 await file.evaluate(()=>document.querySelector('.stage-wrap').scrollIntoView());await file.waitForTimeout(400);await shot(file,'english');
 const leftover=await file.evaluate(()=>{const t=document.querySelector('main').innerText.replace(/简体中文/g,'');return (t.match(/[^\n]*[\u4e00-\u9fff][^\n]*/g)||[]).slice(0,5);});assert.deepEqual(leftover,[],'English page has no Chinese left');checks.push('English page fully translated');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="mri-vida"]').click();await file.waitForFunction(()=>window.mri,{timeout:90000});assert.match(await file.title(),/MRI.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForLoadState('load');assert.equal(await file.locator('.case-card').count(),cardCount);checks.push('offline portfolio → MRI → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
function near(a,b,eps,msg){assert.ok(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);}
