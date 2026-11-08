import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {workState,gridState,safetyState,SAFETY,PUBLIC,LAYOUT,MODULES,HERO_MODULE} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/megapack/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.megapack.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const dd=(page,i)=>page.locator('#readout-rows dd').nth(i).innerText();
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/megapack/index.html')).href+'?lang=zh-CN',{timeout:60000});await page.waitForFunction(()=>window.megapack,{timeout:60000});
 await page.waitForTimeout(700);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior.png`});await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);const st=initial.stats;
 assert.equal(st.modules,24);assert.equal(st.cells,8064);assert.equal(st.doors,10);assert.equal(st.vents,26);assert.equal(st.sparkers,12);assert.equal(st.site.units,104);assert.equal(st.site.transformers,26);
 assert.ok(initial.render.calls<500,`draw calls ${initial.render.calls}`);
 await page.evaluate(()=>window.megapack.set('exterior',0));const b=await page.evaluate(()=>window.megapack.bounds()),size=[0,1,2].map(i=>b.max[i]-b.min[i]);
 assert.ok(Math.abs(size[0]-PUBLIC.width)<.02&&Math.abs(size[1]-PUBLIC.height)<.02&&Math.abs(size[2]-PUBLIC.depth)<.02,`cabinet ${size.map(v=>v.toFixed(3))}`);
 checks.push(`unit built to datasheet size ${size.map(v=>v.toFixed(2)).join(' × ')} m: 24 modules, 8,064 cells, 10 doors, 26 vents, 12 sparkers; site 104 units / 26 transformers; ${initial.render.calls} draw calls`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.megapack.captureCover());assert.equal(c.width,3840);await writeFile('cases/megapack/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 for(const view of ['front','side','top','rear']){await page.evaluate(v=>window.megapack.view(v),view);await page.waitForTimeout(200);await page.locator('.stage-wrap').screenshot({path:`${dir}/view-${view}.png`});}
 await page.evaluate(()=>{window.megapack.set('exterior',0);window.megapack.section(true);});await page.waitForTimeout(250);assert.equal((await S(page)).section,true);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior-section.png`});await page.evaluate(()=>window.megapack.section(false));
 checks.push('four preset views; section toggle opens doors and module lids');
 for(const [mode,p] of [['exterior',.5],['exterior',1],['explode',.3],['explode',.7],['explode',1],['work',.2],['work',.5],['work',.8],['grid',.1],['grid',.48],['grid',.6],['grid',.8],['grid',.95],['safety',.2],['safety',.5],['safety',.7],['safety',.81],['safety',.9],['compare',.1],['compare',.35],['compare',.6],['compare',1]]){
   await page.evaluate(([m,p])=>window.megapack.set(m,p),[mode,p]);await page.waitForTimeout(280);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await page.locator('.stage-wrap').screenshot({path:`${dir}/${mode}-${p}.png`});
   if(mode==='explode'&&p===1)assert.equal(s.labels.length,8,'eight exploded labels visible');
   if(mode==='work'){const w=workState(p,s.params);assert.equal(s.section,true);assert.equal(await dd(page,1),`${fmt(w.stored,0)} kWh`,'stored energy = model');assert.equal(await dd(page,2),`${fmt(w.amps,1)} A · ${fmt(w.cRate,2)} C`,'module current = model');}
   if(mode==='grid'){const g=gridState(24*p);assert.equal(await dd(page,1),`${fmt(g.soc*100,0)}%`,'site SoC = model');assert.equal(await page.locator('#chart').isVisible(),true);}
   if(mode==='safety'){const sf=safetyState(SAFETY.end*p);assert.equal(await dd(page,0),`${sf.runaway} / 8,064`,'runaway count = model');assert.equal(await dd(page,4),'保持关闭');}
   if(mode==='compare'&&p===1)assert.ok(s.labels.length>=6,'compare labels');
 }
 checks.push('six modes at representative stages; work, grid and safety readouts match the pure model');
 // parameters: 2-hour configuration and a hot day change the thermal response
 await page.evaluate(()=>window.megapack.set('work',.8));await page.locator('[data-config="2h"]').click();await page.locator('#ambient').fill('45');await page.locator('#ambient').dispatchEvent('input');await page.waitForTimeout(200);
 const hot=await S(page),hw=workState(.8,{config:'2h',ambient:45});assert.deepEqual(hot.params,{config:'2h',ambient:45});assert.match(await dd(page,4),/压缩机/,'hot day uses the compressor');assert.equal(await dd(page,3),`${fmt(hw.heatKw,1)} kW`);
 await page.locator('.stage-wrap').screenshot({path:`${dir}/work-2h-45C.png`});
 await page.locator('#ambient').fill('-25');await page.locator('#ambient').dispatchEvent('input');await page.evaluate(()=>window.megapack.set('work',.5));await page.waitForTimeout(150);assert.match(await dd(page,4),/加热器/,'cold idle uses the heater');
 await page.locator('[data-config="4h"]').click();await page.locator('#ambient').fill('25');await page.locator('#ambient').dispatchEvent('input');checks.push('configuration and ambient controls drive the thermal model (compressor when hot, heater when cold)');
 for(const key of ['enclosure','roof','modules','cells','inverter','thermal','cib','safety']){await page.locator(`[data-system="${key}"]`).click();assert.equal((await S(page)).selected,key);}
 await page.locator('#focus').click();await page.waitForTimeout(300);const f=await S(page);assert.equal(f.mode,'explode');assert.equal(f.progress,1);checks.push('eight systems selectable; focus opens exploded view');
 // clicking the CIB panel in the open cabinet selects the customer interface bay
 await page.evaluate(()=>{window.megapack.set('exterior',0);window.megapack.section(true);window.megapack.view('front');});await page.waitForTimeout(250);
 const ci=LAYOUT.cols[5],pt=await page.evaluate(p=>window.megapack.project(p),[ci.cx,1.85,.5]);await page.mouse.click(pt[0],pt[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'cib','click selects the interface bay');
 await page.evaluate(()=>window.megapack.section(false));checks.push('scene picking');
 await page.locator('[data-mode="work"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.locator('[data-mode="explode"]').click();await page.waitForTimeout(200);
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.megapack.set('explode',1));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['exterior',.6],['explode',1],['work',.3],['grid',.8],['safety',.88],['compare',1]]){await page.evaluate(([m,p])=>window.megapack.set(m,p),[m,p]);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('.stage-wrap').screenshot({path:`${dir}/mobile-${m}.png`});}
 await page.evaluate(()=>window.megapack.set('exterior',.6));await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all six modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/megapack.html')).href+'?lang=zh-CN');await file.waitForFunction(()=>window.megapack);assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="grid"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await file.locator('.stage-wrap').screenshot({path:`${dir}/offline-reduced.png`});checks.push('offline export; reduced motion static until user plays');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="megapack"]').click();await file.waitForFunction(()=>window.megapack);assert.match(await file.title(),/Megapack.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForLoadState('load');assert.equal(await file.locator('.case-card').count(),cardCount);checks.push('offline portfolio → Megapack → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
