import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/starlink/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=(page)=>page.evaluate(()=>window.starlink.state());
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/starlink/index.html')).href+'?lang=zh-CN',{timeout:60000});await page.waitForFunction(()=>window.starlink,{timeout:60000});
 await page.waitForTimeout(700);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior.png`});await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);assert.equal(initial.stats.wings,2);assert.equal(initial.stats.lasers,3);assert.equal(initial.stats.satellites,1584);assert.ok(initial.render.calls<700,`draw calls ${initial.render.calls}`);
 const b=await page.evaluate(()=>window.starlink.bounds());assert.ok(b.max[0]-b.min[0]>28&&b.max[0]-b.min[0]<33,`wing span ${b.max[0]-b.min[0]}`);checks.push('satellite built: 2 wings ~30 m span, 3 laser heads, 1584-satellite shell');
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.starlink.captureCover());assert.equal(c.width,3840);await writeFile('cases/starlink/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 for(const [mode,p] of [['exterior',0],['exterior',.45],['explode',1],['orbit',.2],['orbit',1],['signal',.22],['signal',.5],['signal',.62],['signal',.95]]){
   await page.evaluate(([m,p])=>window.starlink.set(m,p),[mode,p]);await page.waitForTimeout(250);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await page.locator('.stage-wrap').screenshot({path:`${dir}/${mode}-${p}.png`});
   if(mode==='explode')assert.equal(s.labels.length,6,'six exploded labels visible');
   if(mode==='signal'&&p>=.9){assert.ok(s.readout.ms>238&&s.readout.ms<241,`geo latency ${s.readout.ms}`);assert.match(await page.locator('#r-ms').innerText(),/23\d\.\d ms/);}
   if(mode==='signal'&&p===.5)assert.ok(s.readout.ms<s.readout.fiberMs,'laser beats fiber');
 }
 checks.push('four modes at representative stages; explode labels; latency readouts match the model');
 await page.evaluate(()=>window.starlink.set('exterior',1));
 for(const view of ['nadir','side','top']){await page.evaluate(v=>window.starlink.view(v),view);await page.waitForTimeout(200);await page.locator('.stage-wrap').screenshot({path:`${dir}/view-${view}.png`});}
 await page.evaluate(()=>{window.starlink.thrust(true);});await page.waitForTimeout(900);assert.equal((await S(page)).thrust,true);await page.locator('.stage-wrap').screenshot({path:`${dir}/thruster.png`});await page.evaluate(()=>window.starlink.thrust(false));
 for(const key of ['bus','phased','solar','thruster','laser','gateway']){await page.locator(`[data-system="${key}"]`).click();assert.equal((await S(page)).selected,key);}
 await page.locator('#focus').click();await page.waitForTimeout(300);const f=await S(page);assert.equal(f.mode,'explode');assert.equal(f.progress,1);checks.push('six systems selectable; focus opens exploded view; thruster firing toggle');
 await page.locator('[data-mode="signal"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.locator('[data-mode="explode"]').click();await page.waitForTimeout(200);
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.starlink.set('explode',1));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['exterior',1],['explode',1],['orbit',.2],['signal',.62]]){await page.evaluate(([m,p])=>window.starlink.set(m,p),[m,p]);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('.stage-wrap').screenshot({path:`${dir}/mobile-${m}.png`});}
 await page.evaluate(()=>window.starlink.set('exterior',1));await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all four modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/starlink.html')).href+'?lang=zh-CN');await file.waitForFunction(()=>window.starlink);assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="orbit"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await file.locator('.stage-wrap').screenshot({path:`${dir}/offline-reduced.png`});checks.push('offline export; reduced motion static until user plays');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="starlink"]').click();await file.waitForFunction(()=>window.starlink);assert.match(await file.title(),/星链.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForLoadState('load');assert.equal(await file.locator('.case-card').count(),cardCount);checks.push('offline portfolio → 星链 → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
