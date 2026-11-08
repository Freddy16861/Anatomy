// Browser acceptance for the Waymo world-model case: every mode and its readouts against the pure model, the controls,
// picking, playback, keyboard, orbit, theme, 390 px mobile, offline export with reduced motion, and the portfolio round trip.
// Run: node cases/world-model/tests/qa.mjs   (add --cover to export the native 3840 × 1800 cover)
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PUBLIC,SENSORS,DEFAULT_PARAMS,drive,predict} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/world-model/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.worldModel.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const dd=(page,i)=>page.locator('#readout-rows dd').nth(i).innerText();
const slide=async(page,id,v)=>{await page.locator(id).fill(String(v));await page.locator(id).dispatchEvent('input');await page.waitForTimeout(150);};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/world-model/index.html')).href+'?lang=zh-CN',{timeout:60000});await page.waitForFunction(()=>window.worldModel,{timeout:60000});
 await page.waitForTimeout(700);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior.png`});await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);assert.ok(initial.stats.parts>150,`modelled parts ${initial.stats.parts}`);assert.ok(initial.stats.lenses>=20,`lenses ${initial.stats.lenses}`);assert.ok(initial.render.calls<400,`draw calls ${initial.render.calls}`);
 checks.push(`${initial.stats.parts} parts, ${initial.stats.lenses} lenses, ${initial.render.calls} draw calls`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.worldModel.captureCover());assert.equal(c.width,3840);await writeFile('cases/world-model/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 for(const view of ['front','side','top','back']){await page.evaluate(v=>{window.worldModel.set('exterior',.05);window.worldModel.view(v);},view);await page.waitForTimeout(250);await page.locator('.stage-wrap').screenshot({path:`${dir}/view-${view}.png`});}
 checks.push('four preset views of the Ojai');
 const D0=drive(DEFAULT_PARAMS),P=predict();
 const stages=[['exterior',.4],['exterior',.95],['sensors',.3],['sensors',1],['perceive',.1],['perceive',.4],['perceive',.6],['perceive',.95],['fuse',.2],['fuse',.5],['fuse',.7],['fuse',.95],['predict',.15],['predict',.45],['predict',.7],['predict',.95],['simulate',.2],['simulate',.45],['simulate',.8]];
 for(const [mode,p] of stages){
   await page.evaluate(([m,p])=>window.worldModel.set(m,p),[mode,p]);await page.waitForTimeout(350);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await page.locator('.stage-wrap').screenshot({path:`${dir}/${mode}-${p}.png`});
   if(mode==='exterior'&&p===.95){assert.equal(await dd(page,0),`13 个 · ${PUBLIC.camMP} MP`);assert.ok(s.labels.some(l=>/车顶模组/.test(l)),'pods labelled');}
   if(mode==='sensors'&&p===1){assert.ok(s.labels.length>=5,'exploded pods labelled');assert.equal(await page.locator('#state-value').innerText(),'13 · 4 · 6');}
   if(mode==='perceive'){if(p>=.4)assert.ok(s.cloud>5000,`point cloud drawn (${s.cloud})`);assert.equal(await page.locator('#pip').isVisible(),true);if(p===.95)assert.equal(await dd(page,3),'雷达','the hidden pedestrian is seen by radar only');}
   if(mode==='fuse'&&p===.95)assert.equal(await page.locator('#readout-title').innerText(),'慢思考 · 驾驶 VLM');
   if(mode==='predict'&&p===.45){const left=P.find(q=>q.id==='car-b').futures.find(f=>f.k==='left').p;assert.equal(await page.locator('#state-value').innerText(),`${fmt(left*100,0)} %`);assert.ok(s.labels.some(l=>/左转/.test(l)),'futures labelled');}
   if(mode==='predict'&&p===.95)assert.equal(await dd(page,P.length+1),`${fmt(D0.outcome.gap,1)} m`,'real closest distance = model');
   if(mode==='simulate')assert.ok(s.ego[0]>-41,'ego drives along the plan');
 }
 checks.push(`six modes at ${stages.length} stages; point cloud, occlusion, prediction and outcome readouts match the pure model`);
 // perception toggles
 await page.evaluate(()=>window.worldModel.set('perceive',.95));await page.locator('[data-sensor="lidar"]').click();await page.waitForTimeout(200);assert.equal((await S(page)).cloud,0,'lidar off hides the cloud');await page.locator('[data-sensor="lidar"]').click();await page.waitForTimeout(200);assert.ok((await S(page)).cloud>0);
 // prediction controls
 await page.evaluate(()=>window.worldModel.set('predict',.7));await slide(page,'#samples',6);await slide(page,'#iters',10);let s=await S(page);assert.deepEqual([s.params.samples,s.params.iters],[800,10]);assert.match(await page.locator('#readout-title').innerText(),/800 条 × 10 轮/);
 await page.locator('.stage-wrap').screenshot({path:`${dir}/predict-800x10.png`});await page.evaluate(()=>window.worldModel.params({samples:96,iters:6}));
 // world-model controls: snow fails, the tuned driver passes, hold-speed collides
 await page.evaluate(()=>window.worldModel.set('simulate',.5));await page.locator('[data-weather="snow"]').click();await page.locator('[data-time="night"]').click();await page.waitForTimeout(300);
 s=await S(page);assert.ok(s.outcome.gap<0,'snow with dry-road habits collides');assert.equal(await page.locator('#state-value').innerText(),'碰撞');await page.locator('.stage-wrap').screenshot({path:`${dir}/simulate-snow-night.png`});
 await page.locator('[data-yield="tuned"]').click();await page.waitForTimeout(300);s=await S(page);assert.ok(s.outcome.gap>0,'tuned driver safe in snow');await page.locator('.stage-wrap').screenshot({path:`${dir}/simulate-snow-tuned.png`});
 await page.locator('[data-weather="sunny"]').click();await page.locator('[data-time="noon"]').click();await page.locator('[data-yield="hold"]').click();await page.locator('[data-event="elephant"]').click();await page.waitForTimeout(300);
 s=await S(page);assert.ok(s.hold.gap<0,'hold speed collides');assert.ok(s.agents.includes('ele'),'the elephant is on the road');await page.locator('.stage-wrap').screenshot({path:`${dir}/simulate-hold-elephant.png`});
 await page.locator('[data-event="furniture"]').click();await page.locator('[data-yield="plan"]').click();await page.waitForTimeout(300);assert.ok((await S(page)).agents.includes('sofa'));await page.locator('.stage-wrap').screenshot({path:`${dir}/simulate-sofa.png`});
 await page.evaluate(p=>window.worldModel.params(p),{...DEFAULT_PARAMS,show:{camera:true,lidar:true,radar:true}});
 checks.push('controls: sensor toggles, CEM samples/iterations, time, weather, layout and action drive the model (snow fails → tuned passes; hold collides)');
 for(const key of ['roof','fender','mirror','bumper','rear','ears','wipers','body']){await page.locator(`[data-system="${key}"]`).click();assert.equal((await S(page)).selected,key);}
 await page.locator('[data-system="bumper"]').click();await page.locator('#focus').click();await page.waitForTimeout(300);const f=await S(page);assert.equal(f.mode,'sensors');assert.equal(f.progress,1);checks.push('eight systems selectable; focus opens the exploded suite');
 await page.evaluate(()=>{window.worldModel.set('exterior',.05);window.worldModel.view('side');});await page.waitForTimeout(300);
 const pp=await page.evaluate(()=>window.worldModel.project([1.42,1.0,1.06]));await page.mouse.click(pp[0],pp[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'fender','click on the fender pod selects it');checks.push('scene picking');
 await page.locator('[data-mode="predict"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.locator('[data-mode="sensors"]').click();await page.waitForTimeout(200);
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.worldModel.set('perceive',.95));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['exterior',.05],['exterior',.95],['sensors',1],['perceive',.95],['fuse',.7],['predict',.7],['simulate',.5]]){await page.evaluate(([m,p])=>window.worldModel.set(m,p),[m,p]);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('.stage-wrap').screenshot({path:`${dir}/mobile-${m}-${p}.png`});}
 await page.evaluate(()=>window.worldModel.set('exterior',.05));await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all six modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/world-model.html')).href+'?lang=zh-CN');await file.waitForFunction(()=>window.worldModel);assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="predict"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await file.locator('.stage-wrap').screenshot({path:`${dir}/offline-reduced.png`});checks.push('offline export; reduced motion static until user plays');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="cases/world-model/"]').click();await file.waitForFunction(()=>window.worldModel);assert.match(await file.title(),/Waymo.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForFunction(n=>document.querySelectorAll('.case-card').length===n,cardCount,{timeout:10000});checks.push('offline portfolio → world model → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,sensors:SENSORS.length,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
