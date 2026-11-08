import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {cycleState,sample} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/boring-tbm/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.boringTbm.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/boring-tbm/index.html')).href+'?lang=zh-CN',{timeout:60000});await page.waitForFunction(()=>window.boringTbm,{timeout:60000});
 await page.waitForTimeout(700);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior.png`});await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);assert.equal(initial.stats.cylinders,12);assert.equal(initial.stats.segmentsPerRing,6);assert.equal(initial.stats.gantries,7);assert.ok(initial.render.calls<500,`draw calls ${initial.render.calls}`);
 const b=await page.evaluate(()=>window.boringTbm.bounds());const dia=b.max[1]-b.min[1];assert.ok(dia>4.2&&dia<4.27,`shield diameter ${dia}`);checks.push(`machine built: 12 cylinders, 6-segment rings, 7 gantries, shield Ø${dia.toFixed(2)} m, ${initial.render.calls} draw calls`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.boringTbm.captureCover());assert.equal(c.width,3840);await writeFile('cases/boring-tbm/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 for(const view of ['front','side','top','rear']){await page.evaluate(v=>window.boringTbm.view(v),view);await page.waitForTimeout(200);await page.locator('.stage-wrap').screenshot({path:`${dir}/view-${view}.png`});}
 await page.evaluate(()=>{window.boringTbm.set('exterior',.7);window.boringTbm.section(true);});await page.waitForTimeout(250);assert.equal((await S(page)).section,true);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior-section.png`});
 await page.evaluate(()=>window.boringTbm.view('rear'));await page.waitForTimeout(200);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior-section-rear.png`});await page.evaluate(()=>window.boringTbm.section(false));checks.push('four preset views; section toggle opens shield and lining');
 for(const [mode,p] of [['explode',.5],['explode',1],['cycle',0],['cycle',.3],['cycle',.62],['cycle',1],['porpoise',.06],['porpoise',.15],['porpoise',.3],['porpoise',.55],['porpoise',.8],['porpoise',.88],['compare',.2],['compare',.45],['compare',.7],['compare',1]]){
   await page.evaluate(([m,p])=>window.boringTbm.set(m,p),[mode,p]);await page.waitForTimeout(260);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await page.locator('.stage-wrap').screenshot({path:`${dir}/${mode}-${p}.png`});
   if(mode==='explode'&&p===1)assert.equal(s.labels.length,7,'seven exploded labels visible');
   if(mode==='cycle'){assert.equal(s.section,true,'cycle view is always cut open');const st=cycleState(sample('cycle',p).tMin);
     assert.equal(await page.locator('#readout-rows dd').first().innerText(),`${fmt(st.X,2)} m`,'distance readout = model');assert.equal(await page.locator('#readout-rows dd').nth(1).innerText(),`${st.ringsComplete} 环`);}
   if(mode==='compare'&&p===1){assert.equal(s.labels.length,5);assert.match(await page.locator('#readout-rows').innerText(),/×4\.0/);}
   if(mode==='porpoise'&&p===.55)assert.match(await page.locator('#readout-rows dd').nth(1).innerText(),/^12\.0 m$/);
 }
 checks.push('five modes at representative stages; explode labels; cycle and porpoise readouts match the pure model');
 for(const key of ['cutter','shield','thrust','erector','muck','backup','lining']){await page.locator(`[data-system="${key}"]`).click();assert.equal((await S(page)).selected,key);}
 await page.locator('#focus').click();await page.waitForTimeout(300);const f=await S(page);assert.equal(f.mode,'explode');assert.equal(f.progress,1);checks.push('seven systems selectable; focus opens exploded view');
 // click a part in the scene selects its system
 await page.evaluate(()=>{window.boringTbm.set('exterior',.7);window.boringTbm.view('front');});await page.waitForTimeout(250);
 const hub=await page.evaluate(()=>window.boringTbm.project([-.12,2.03,0]));await page.mouse.click(hub[0],hub[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'cutter','click on the cutterhead selects it');checks.push('scene picking');
 await page.locator('[data-mode="cycle"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.locator('[data-mode="explode"]').click();await page.waitForTimeout(200);
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.boringTbm.set('explode',1));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['exterior',.7],['explode',1],['cycle',.3],['porpoise',.3],['compare',1]]){await page.evaluate(([m,p])=>window.boringTbm.set(m,p),[m,p]);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('.stage-wrap').screenshot({path:`${dir}/mobile-${m}.png`});}
 await page.evaluate(()=>window.boringTbm.set('exterior',.7));await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all five modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/boring-tbm.html')).href+'?lang=zh-CN');await file.waitForFunction(()=>window.boringTbm);assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="porpoise"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await file.locator('.stage-wrap').screenshot({path:`${dir}/offline-reduced.png`});checks.push('offline export; reduced motion static until user plays');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="boring-tbm"]').click();await file.waitForFunction(()=>window.boringTbm);assert.match(await file.title(),/Prufrock.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForLoadState('load');assert.equal(await file.locator('.case-card').count(),cardCount);checks.push('offline portfolio → Prufrock → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
