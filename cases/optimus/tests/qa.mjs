import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sample,kneeLoad,actuatorState,PUBLIC} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/optimus/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.optimus.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const shot=(page,name)=>page.locator('.stage-wrap').screenshot({path:`${dir}/${name}.png`});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/optimus/index.html')).href+'?lang=zh-CN',{timeout:60000});await page.waitForFunction(()=>window.optimus,{timeout:60000});
 await page.waitForTimeout(700);await shot(page,'exterior');await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);assert.equal(initial.stats.actuators,28);assert.equal(initial.stats.rotary,14);assert.equal(initial.stats.linear,14);assert.equal(initial.stats.systems,7);assert.ok(initial.render.calls<520,`draw calls ${initial.render.calls}`);
 const b=await page.evaluate(()=>window.optimus.bounds()),h=b.max[1]-b.min[1];assert.ok(Math.abs(h-PUBLIC.heightM)<.02,`robot height ${h}`);assert.ok(Math.abs(b.min[1])<.005,`feet on the floor ${b.min[1]}`);
 checks.push(`robot built: 14 rotary + 14 linear actuators, height ${h.toFixed(3)} m, ${initial.render.calls} draw calls`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.optimus.captureCover());assert.equal(c.width,3840);await writeFile('cases/optimus/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 for(const view of ['front','side','top','rear']){await page.evaluate(v=>window.optimus.view(v),view);await page.waitForTimeout(200);await shot(page,`view-${view}`);}
 await page.evaluate(()=>{window.optimus.set('exterior',.3);window.optimus.ghost(true);});await page.waitForTimeout(250);assert.equal((await S(page)).ghost,true);assert.equal(await page.locator('#legend').isVisible(),true);
 assert.equal(await page.locator('#legend-rows>div').count(),6);await shot(page,'exterior-ghost');await page.evaluate(()=>window.optimus.ghost(false));checks.push('four preset views; see-through shells with the six-design legend');
 // linear actuators follow the joints: knee rod longer when squatting than standing
 await page.evaluate(()=>window.optimus.set('lift',0));const L0=(await page.evaluate(()=>window.optimus.linearLengths())).find(l=>l.id==='kneeL').L;
 await page.evaluate(()=>window.optimus.set('lift',.45));const L1=(await page.evaluate(()=>window.optimus.linearLengths())).find(l=>l.id==='kneeL').L;assert.ok(L1>L0+.03,`knee actuator extends in the squat (${L0.toFixed(3)} → ${L1.toFixed(3)})`);
 checks.push(`knee actuator length tracks the joint: ${(L0*1000).toFixed(0)} → ${(L1*1000).toFixed(0)} mm`);
 for(const [mode,p] of [['exterior',.75],['explode',.5],['explode',1],['walk',.1],['walk',.3],['walk',.62],['lift',.3],['lift',.46],['lift',.65],['lift',1],['actuator',.2],['actuator',.6],['actuator',1],['hand',.1],['hand',.4],['hand',.7]]){
   await page.evaluate(([m,p])=>window.optimus.set(m,p),[mode,p]);await page.waitForTimeout(260);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await shot(page,`${mode}-${p}`);const rows=s.readout;
   if(mode==='explode'&&p===1)assert.equal(s.labels.length,7,'seven exploded labels visible');
   if(mode==='walk'){assert.equal(rows[0],sample('walk',p).walk.stance==='L'?'左脚':'右脚');assert.equal(rows[1],'是','ZMP inside the stance foot');assert.ok(s.labels.includes('重心')&&s.labels.includes('ZMP · 支撑点'));}
   if(mode==='lift'){const k=kneeLoad(sample('lift',p).lift);assert.equal(rows[1],`${fmt(k.torque,1)} N·m`,'knee torque readout = model');assert.equal(rows[0],`${fmt(k.force,0)} N`);}
   if(mode==='actuator'){const a=actuatorState(p);assert.equal(rows[1],`${fmt(a.travel*1000,1)} mm`,'nut travel readout = model');assert.ok(s.labels.length>=10,'cutaway labels');}
   if(mode==='hand'&&p===.7)assert.equal(rows[0],'5 / 5','all five fingers on the can');
 }
 checks.push('six modes at representative stages; walk, lift, actuator and hand readouts match the pure model');
 for(const key of ['shell','head','torso','arms','legs','hands','feet']){await page.locator(`[data-system="${key}"]`).click();assert.equal((await S(page)).selected,key);}
 await page.locator('#focus').click();await page.waitForTimeout(300);const f=await S(page);assert.equal(f.mode,'explode');assert.equal(f.progress,1);checks.push('seven systems selectable; focus opens the exploded view');
 await page.evaluate(()=>{window.optimus.set('exterior',.3);window.optimus.view('front');});await page.waitForTimeout(250);
 const headAt=await page.evaluate(()=>window.optimus.project([0,1.62,.09]));await page.mouse.click(headAt[0],headAt[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'head','click on the face selects the head');checks.push('scene picking');
 await page.locator('[data-mode="walk"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.locator('[data-mode="explode"]').click();await page.waitForTimeout(200);
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 // scroll story: each step drives its own renderer
 const seen=[];for(let i=0;i<7;i++){await page.evaluate(i=>document.querySelectorAll('[data-step]')[i].scrollIntoView({block:'center'}),i);await page.waitForTimeout(500);const st=await page.evaluate(()=>window.optimusStory.state());seen.push(st.mode);assert.equal(st.step,i,`story step ${i}`);if(i===3||i===4)await page.screenshot({path:`${dir}/story-${i}.png`});}
 assert.deepEqual(seen,['exterior','exterior','actuator','lift','walk','hand','explode']);
 await page.locator('[data-step="2"] button').click();await page.waitForTimeout(500);assert.equal((await S(page)).mode,'actuator','story button opens the lab');checks.push('seven-step scroll story; step buttons jump into the lab');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.optimus.set('explode',1));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['exterior',.3],['explode',1],['walk',.3],['lift',.46],['actuator',.6],['hand',.7]]){await page.evaluate(([m,p])=>window.optimus.set(m,p),[m,p]);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot(page,`mobile-${m}`);}
 await page.evaluate(()=>{window.optimus.set('exterior',.3);scrollTo(0,0);});await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});
 await page.evaluate(()=>document.querySelectorAll('[data-step]')[3].scrollIntoView({block:'center'}));await page.waitForTimeout(600);await page.screenshot({path:`${dir}/mobile-story.png`});checks.push('390px mobile layout in all six modes and the story, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/optimus.html')).href+'?lang=zh-CN');await file.waitForFunction(()=>window.optimus);assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="walk"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await shot(file,'offline-reduced');checks.push('offline export; reduced motion static until the user plays');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="optimus"]').click();await file.waitForFunction(()=>window.optimus);assert.match(await file.title(),/Optimus.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForLoadState('load');assert.equal(await file.locator('.case-card').count(),cardCount);checks.push('offline portfolio → Optimus → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
