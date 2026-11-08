import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fireState,nozzleState,engineState,FIRE,PUBLIC,GEOM,PA0} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/raptor3/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.raptor3.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const dd=(page,i)=>page.locator('#readout-rows dd').nth(i).innerText();
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/raptor3/index.html')).href+'?lang=zh-CN',{timeout:60000});await page.waitForFunction(()=>window.raptor3,{timeout:60000});
 await page.waitForTimeout(700);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior.png`});await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page),st=initial.stats;
 assert.equal(st.rotors,2,'two turbopump shafts');assert.equal(st.actuators,2);assert.equal(st.elements,61);assert.deepEqual(st.cluster,{booster:33,shipSL:3,shipVac:3});
 assert.ok(st.parts>400,`modelled parts ${st.parts}`);assert.ok(initial.render.calls<400,`draw calls ${initial.render.calls}`);
 await page.evaluate(()=>window.raptor3.set('exterior',0));const b=await page.evaluate(()=>window.raptor3.bounds()),size=[0,1,2].map(i=>b.max[i]-b.min[i]);
 assert.ok(Math.abs(b.max[1]-PUBLIC.heightM)<.01&&Math.abs(b.min[1])<.01,`engine height ${b.min[1]}..${b.max[1]}`);
 assert.ok(Math.abs(size[2]-2*(GEOM.re+.007))<.03,`exit diameter ${size[2]}`);
 checks.push(`engine built ${b.min[1].toFixed(2)}–${b.max[1].toFixed(2)} m tall, ${size[2].toFixed(2)} m across the exit; ${st.parts} parts, ${initial.render.calls} draw calls`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.raptor3.captureCover());assert.equal(c.width,3840);await writeFile('cases/raptor3/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 for(const view of ['front','side','top','bottom']){await page.evaluate(v=>window.raptor3.view(v),view);await page.waitForTimeout(200);await page.locator('.stage-wrap').screenshot({path:`${dir}/view-${view}.png`});}
 await page.evaluate(()=>{window.raptor3.set('exterior',0);window.raptor3.view('front');window.raptor3.section(true);});await page.waitForTimeout(250);assert.equal((await S(page)).section,true);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior-section.png`});
 // clicking inside the cut on the LOX pump selects it; the removed half is not pickable
 const otp=await page.evaluate(()=>window.raptor3.project(window.raptor3.world([0,2.66,0])));const hits=await page.evaluate(([x,y])=>window.raptor3.pick(x,y),otp);assert.ok(hits.every(h=>h.point[2]<=.01||h.system==='control'),'section hides the front half from picking');
 await page.evaluate(()=>window.raptor3.section(false));checks.push('four preset views; section cut and cut-aware picking');
 for(const [mode,p] of [['exterior',.3],['explode',.3],['explode',.7],['explode',1],['cycle',.1],['cycle',.3],['cycle',.5],['cycle',.7],['cycle',.95],['fire',.1],['fire',.3],['fire',.4],['fire',.5],['fire',.62],['fire',.72],['fire',.93],['nozzle',0],['nozzle',.5],['nozzle',.9],['compare',.1],['compare',.4],['compare',.6],['compare',.9]]){
   await page.evaluate(([m,p])=>window.raptor3.set(m,p),[mode,p]);await page.waitForTimeout(300);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await page.locator('.stage-wrap').screenshot({path:`${dir}/${mode}-${p}.png`});
   if(mode==='explode'&&p===1)assert.equal(s.labels.length,8,'eight exploded labels visible');
   if(mode==='cycle'){assert.equal(s.section,true);if(p===.95)assert.ok(s.labels.length>=9,'cycle stations labelled');}
   if(mode==='fire'){const f=fireState(FIRE.t0+(FIRE.t1-FIRE.t0)*p);assert.equal(await dd(page,0),`${Math.round(f.throttle*100)}%`,'throttle = model');assert.equal(await dd(page,1),`${fmt(f.engine.pc/1e5,0)} bar`,'pc = model');assert.equal(s.plume,f.throttle>.002,'plume follows thrust');}
   if(mode==='nozzle'){const n=nozzleState(p,s.params);assert.equal(await dd(page,2),`${fmt(n.tf,1)} tf`,'thrust = model');assert.equal(await page.locator('#chart').isVisible(),true);}
   if(mode==='compare'&&p===.6)assert.ok(s.labels.some(l=>/外圈 20/.test(l)));
 }
 checks.push('six modes at representative stages; ignition and nozzle readouts match the pure model');
 // nozzle lab: RVac at sea level separates, 40 % throttle stays attached
 await page.evaluate(()=>window.raptor3.set('nozzle',0));await page.locator('[data-nozzle="vac"]').click();await page.waitForTimeout(200);
 assert.match(await dd(page,5),/脱离/,'RVac at sea level shows separation');assert.equal(await dd(page,2),`${fmt(engineState(1,PA0,'vac').tf,1)} tf`);await page.locator('.stage-wrap').screenshot({path:`${dir}/nozzle-rvac-sl.png`});
 await page.locator('[data-nozzle="sl"]').click();await page.locator('#throttle').fill('40');await page.locator('#throttle').dispatchEvent('input');await page.waitForTimeout(150);
 assert.deepEqual((await S(page)).params,{throttle:.4,nozzle:'sl'});assert.doesNotMatch(await dd(page,5),/脱离/,'40 % sea-level stays attached');assert.equal(await dd(page,2),`${fmt(engineState(.4).tf,1)} tf`);
 await page.locator('.stage-wrap').screenshot({path:`${dir}/nozzle-sl-40.png`});await page.locator('#throttle').fill('100');await page.locator('#throttle').dispatchEvent('input');
 checks.push('nozzle controls drive the model (RVac separates at sea level; 40 % SL stays attached)');
 for(const key of ['gimbal','otp','ftp','preburner','injector','chamber','nozzle','control']){await page.locator(`[data-system="${key}"]`).click();assert.equal((await S(page)).selected,key);}
 await page.locator('#focus').click();await page.waitForTimeout(300);const f=await S(page);assert.equal(f.mode,'explode');assert.equal(f.progress,1);checks.push('eight systems selectable; focus opens the exploded view');
 await page.evaluate(()=>{window.raptor3.set('exterior',0);window.raptor3.view('front');});await page.waitForTimeout(250);
 const np=await page.evaluate(()=>window.raptor3.project(window.raptor3.world([0,.6,.66])));await page.mouse.click(np[0],np[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'nozzle','click on the bell selects the nozzle');checks.push('scene picking');
 await page.locator('[data-mode="fire"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.locator('[data-mode="explode"]').click();await page.waitForTimeout(200);
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.raptor3.set('explode',1));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['exterior',.05],['explode',1],['cycle',.95],['fire',.62],['nozzle',.4],['compare',.6]]){await page.evaluate(([m,p])=>window.raptor3.set(m,p),[m,p]);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('.stage-wrap').screenshot({path:`${dir}/mobile-${m}.png`});}
 await page.evaluate(()=>window.raptor3.set('exterior',.05));await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all six modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/raptor3.html')).href+'?lang=zh-CN');await file.waitForFunction(()=>window.raptor3);assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="cycle"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await file.locator('.stage-wrap').screenshot({path:`${dir}/offline-reduced.png`});checks.push('offline export; reduced motion static until user plays');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="raptor3"]').click();await file.waitForFunction(()=>window.raptor3);assert.match(await file.title(),/猛禽.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForFunction(n=>document.querySelectorAll('.case-card').length===n,cardCount,{timeout:10000});checks.push('offline portfolio → Raptor 3 → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
