import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sample,session,PUBLIC,THREAD,DECODE} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/neuralink/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.neuralink.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const shot=(page,name)=>page.locator('.stage-wrap').screenshot({path:`${dir}/${name}.png`});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/neuralink/index.html')).href+'?lang=zh-CN',{timeout:90000});await page.waitForFunction(()=>window.neuralink,{timeout:90000});
 await page.waitForTimeout(800);await shot(page,'exterior');await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);assert.ok(initial.render.calls<220,`draw calls ${initial.render.calls}`);
 // the implant in the head is at true size: 23 mm across the flange, ears a little wider
 const ib=await page.evaluate(()=>window.neuralink.bounds('implant')),span=Math.max(ib.max[0]-ib.min[0],ib.max[2]-ib.min[2]);assert.ok(span>.023&&span<.031,`implant span ${span}`);
 checks.push(`head scene built (${initial.render.calls} draw calls); implant spans ${(span*1000).toFixed(1)} mm with its ears`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.neuralink.captureCover());assert.equal(c.width,3840);await writeFile('cases/neuralink/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 for(const view of ['front','side','top','rear']){await page.evaluate(v=>window.neuralink.view(v),view);await page.waitForTimeout(200);await shot(page,`view-${view}`);}
 for(const [mode,p] of [['exterior',.2],['exterior',.45],['exterior',.95],['explode',0],['explode',.5],['explode',1],['surgery',.05],['surgery',.2],['surgery',.45],['surgery',.85],['surgery',1],['insert',.1],['insert',.5],['insert',.7],['insert',.95],['record',.2],['record',.7],['compare',.2],['compare',1]]){
   await page.evaluate(([m,p])=>window.neuralink.set(m,p),[mode,p]);await page.waitForTimeout(300);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await shot(page,`${mode}-${p}`);const rows=s.readout,m=sample(mode,p);
   if(mode==='explode'&&p===1)assert.equal(s.labels.length,6,'six exploded labels');
   if(mode==='surgery'){assert.equal(rows[0],`${m.inserted} / ${PUBLIC.threads} 根`,'inserted readout = model');assert.equal(rows[1],`${(m.inserted*16).toLocaleString()} 个`);}
   if(mode==='insert')assert.equal(rows[2],`${fmt(m.depth,2)} mm`,'depth readout = model');
   if(mode==='record'){assert.equal(rows[0],String(session().N));assert.equal(rows[3],`${m.hits} / ${m.miss}`,'hits readout = model');assert.equal(await page.locator('#grid-panel').isVisible(),true);}
   if(mode==='compare'&&p===1)assert.equal(s.labels.length,5,'five device labels');
 }
 checks.push('six modes at representative stages; surgery, insert and record readouts match the pure model');
 // cutaway and picking in the exploded view
 await page.evaluate(()=>{window.neuralink.set('explode',.6);window.neuralink.cut(true);});await page.waitForTimeout(250);assert.equal((await S(page)).cut,true);await shot(page,'explode-cut');await page.evaluate(()=>window.neuralink.cut(false));
 for(const key of ['cap','coil','battery','pcb','threads','base']){await page.locator(`[data-system="${key}"]`).click();assert.equal((await S(page)).selected,key);}
 await page.locator('#focus').click();await page.waitForTimeout(300);const f=await S(page);assert.equal(f.mode,'explode');assert.equal(f.progress,1);
 await page.evaluate(()=>{window.neuralink.set('explode',0);window.neuralink.view('top');});await page.waitForTimeout(250);
 const coilAt=await page.evaluate(()=>window.neuralink.project([0,.074,0]));await page.mouse.click(coilAt[0],coilAt[1]);await page.waitForTimeout(150);assert.ok(['cap','coil'].includes((await S(page)).selected),'click on the top picks the cap or coil');
 checks.push('six layers selectable; focus opens the exploded view; half-section; scene picking');
 await page.locator('[data-mode="surgery"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 // decoder lab: sliders recompute the same model
 await page.locator('#decoder').scrollIntoViewIfNeeded();await page.locator('[data-ret="85"]').click();await page.waitForTimeout(200);
 const d85=await page.evaluate(()=>window.neuralink.decoder()),m85=session({electrodes:1024,retract:.85,T:DECODE.session});assert.equal(d85.N,m85.N);assert.equal(d85.bps,m85.bps);
 await page.locator('#decoder').screenshot({path:`${dir}/decoder-85.png`});await page.locator('[data-ret="0"]').click();assert.ok((await page.evaluate(()=>window.neuralink.decoder())).bps>d85.bps);
 await page.locator('#d-elec').selectOption('3000');assert.equal((await page.evaluate(()=>window.neuralink.decoder())).N,session({electrodes:3000,retract:0,T:DECODE.session}).N);await page.locator('#d-elec').selectOption('1024');
 checks.push(`decoder lab: 85 % retraction → ${d85.bps.toFixed(1)} BPS, fresh implant → ${session().bps.toFixed(1)} BPS, both from the pure model`);
 // scroll story
 const seen=[];for(let i=0;i<6;i++){await page.evaluate(i=>document.querySelectorAll('[data-step]')[i].scrollIntoView({block:'center'}),i);await page.waitForTimeout(600);const st=await page.evaluate(()=>window.neuralinkStory.state());seen.push(st.mode);assert.equal(st.step,i,`story step ${i}`);if(i===2||i===4)await page.screenshot({path:`${dir}/story-${i}.png`});}
 assert.deepEqual(seen,['exterior','explode','surgery','insert','record','compare']);
 await page.locator('[data-step="3"] button').click();await page.waitForTimeout(500);assert.equal((await S(page)).mode,'insert','story button opens the lab');checks.push('six-step scroll story; step buttons jump into the lab');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.neuralink.set('explode',1));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['exterior',.62],['explode',1],['surgery',.45],['insert',.5],['record',.6],['compare',1]]){await page.evaluate(([m,p])=>window.neuralink.set(m,p),[m,p]);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot(page,`mobile-${m}`);}
 await page.evaluate(()=>{window.neuralink.set('exterior',.62);scrollTo(0,0);});await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});
 await page.evaluate(()=>document.querySelectorAll('[data-step]')[2].scrollIntoView({block:'center'}));await page.waitForTimeout(600);await page.screenshot({path:`${dir}/mobile-story.png`});checks.push('390px mobile layout in all six modes and the story, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/neuralink.html')).href+'?lang=zh-CN',{timeout:90000});await file.waitForFunction(()=>window.neuralink,{timeout:90000});assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="surgery"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await shot(file,'offline-reduced');checks.push('offline export; reduced motion static until the user plays');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="neuralink"]').click();await file.waitForFunction(()=>window.neuralink,{timeout:90000});assert.match(await file.title(),/Neuralink.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForLoadState('load');assert.equal(await file.locator('.case-card').count(),cardCount);checks.push('offline portfolio → Neuralink → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
