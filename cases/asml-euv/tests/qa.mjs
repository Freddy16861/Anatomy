import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {BOX,PUBLIC,OPTICS,STAGE,lightBudget,throughput,photons,cd,dropTime,dropletState,DROP} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/asml-euv/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.asmlEuv.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const dd=(page,i)=>page.locator('#readout-rows dd').nth(i).innerText();
const slide=async(page,id,v)=>{await page.locator(id).fill(String(v));await page.locator(id).dispatchEvent('input');await page.waitForTimeout(150);};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/asml-euv/index.html')).href+'?lang=zh-CN',{timeout:60000});await page.waitForFunction(()=>window.asmlEuv,{timeout:60000});
 await page.waitForTimeout(700);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior.png`});await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page),st=initial.stats;
 assert.equal(st.chucks,2,'two wafer chucks');assert.equal(st.mirrors,10,'ten mirrors besides the mask');assert.ok(st.facets>400,`facets ${st.facets}`);assert.ok(st.doors>20,`doors ${st.doors}`);
 assert.ok(st.parts>800,`modelled parts ${st.parts}`);assert.ok(initial.render.calls<400,`draw calls ${initial.render.calls}`);
 const b=await page.evaluate(()=>window.asmlEuv.bounds()),size=[0,1,2].map(i=>b.max[i]-b.min[i]);
 assert.ok(Math.abs(size[0]-(BOX.x1-BOX.x0))<.05&&Math.abs(b.max[1]-BOX.h)<.02&&Math.abs(b.min[1])<.02,`enclosure ${size.map(v=>v.toFixed(2))}`);
 checks.push(`enclosure ${size[0].toFixed(2)} × ${size[2].toFixed(2)} × ${b.max[1].toFixed(2)} m; ${st.parts} parts, ${st.facets} facets, ${initial.render.calls} draw calls`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.asmlEuv.captureCover());assert.equal(c.width,3840);await writeFile('cases/asml-euv/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 for(const view of ['front','side','top','back']){await page.evaluate(v=>window.asmlEuv.view(v),view);await page.waitForTimeout(200);await page.locator('.stage-wrap').screenshot({path:`${dir}/view-${view}.png`});}
 await page.evaluate(()=>{window.asmlEuv.set('exterior',0);window.asmlEuv.view('front');window.asmlEuv.section(true);});await page.waitForTimeout(250);assert.equal((await S(page)).section,true);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior-section.png`});
 // with the section open, a click on the projection optics selects it and never the removed front
 const po=await page.evaluate(()=>window.asmlEuv.project([-.7,2.0,0]));const hits=await page.evaluate(([x,y])=>window.asmlEuv.pick(x,y),po);assert.ok(hits.length&&hits.every(h=>h.point[2]<=.31),'section hides the front from picking');
 await page.evaluate(()=>window.asmlEuv.section(false));checks.push('four preset views; section cut and cut-aware picking');
 const stages=[['exterior',.5],['exterior',.95],['explode',.3],['explode',.7],['explode',1],['light',.1],['light',.3],['light',.45],['light',.62],['light',.8],['light',1],['source',.1],['source',.3],['source',.45],['source',.55],['source',.62],['source',.85],['scan',.1],['scan',.5],['scan',.97],['lab',.1],['lab',.35],['lab',.6],['lab',.95],['compare',.2],['compare',.5],['compare',.9]];
 for(const [mode,p] of stages){
   await page.evaluate(([m,p])=>window.asmlEuv.set(m,p),[mode,p]);await page.waitForTimeout(300);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await page.locator('.stage-wrap').screenshot({path:`${dir}/${mode}-${p}.png`});
   if(mode==='explode'&&p===1)assert.equal(s.labels.length,8,'eight exploded labels visible');
   if(mode==='light'){assert.equal(s.section,true);if(p===1){assert.equal(s.beams,OPTICS.length+1,'every beam segment lit');assert.equal(await dd(page,3),`${fmt(lightBudget().wafer,1)} W`,'wafer power = model');assert.ok(s.labels.length>=13,'stations labelled');}}
   if(mode==='source'){const d=dropletState(dropTime(p));assert.equal(s.magnifier,true,'magnifier shown');assert.equal(s.pose.drop.phase,d.phase);if(p===.62)assert.ok(s.labels.some(l=>/等离子体/.test(l)),'plasma labelled');}
   if(mode==='scan'){const th=throughput();assert.equal(await dd(page,5),`${fmt(th.wph,0)} 片`,'wph = model');assert.equal(await dd(page,0),`${fmt(th.vWafer,2)} m/s`);}
   if(mode==='lab'){assert.equal(await page.locator('#micro').isVisible(),true);assert.equal(await dd(page,0),`${fmt(cd(PUBLIC.lambda,.33),1)} nm`);}
   if(mode==='compare'&&p===.2)assert.ok(s.labels.some(l=>/EXE:5200B/.test(l)),'High-NA labelled');
 }
 checks.push(`seven modes at ${stages.length} stages; light-budget, droplet, scan and lab readouts match the pure model`);
 // lab controls drive the model
 await page.evaluate(()=>window.asmlEuv.set('lab',.95));await page.locator('[data-na=".55"]').click();await page.waitForTimeout(200);
 assert.equal(await dd(page,0),`${fmt(cd(PUBLIC.lambda,.55),1)} nm`,'High-NA resolution');await slide(page,'#dose',50);await slide(page,'#power',600);
 const lab=(await S(page)).params;assert.deepEqual(lab,{na:.55,dose:50,power:600});assert.equal(await dd(page,2),`${fmt(photons(50,PUBLIC.lambda,.55).n,0)} 个`,'photons = model');
 assert.match(await dd(page,5),new RegExp(`^${fmt(throughput(600,50,.55).wph,0)} 片`),'High-NA throughput = model');await page.locator('.stage-wrap').screenshot({path:`${dir}/lab-highna.png`});
 await page.locator('[data-na=".33"]').click();await slide(page,'#dose',30);await slide(page,'#power',250);checks.push('lab: NA, dose and power drive resolution, photon count and throughput');
 for(const key of ['source','laser','illuminator','reticle','pob','wafer','handler','frame']){await page.locator(`[data-system="${key}"]`).click();assert.equal((await S(page)).selected,key);}
 await page.locator('#focus').click();await page.waitForTimeout(300);const f=await S(page);assert.equal(f.mode,'explode');assert.equal(f.progress,1);checks.push('eight systems selectable; focus opens the exploded view');
 await page.evaluate(()=>{window.asmlEuv.set('exterior',.5);window.asmlEuv.view('front');window.asmlEuv.section(true);});await page.waitForTimeout(250);
 const sp=await page.evaluate(([x,y])=>window.asmlEuv.project([x,y,0]),[3.05,.62]);await page.mouse.click(sp[0],sp[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'source','click on the vessel selects the source');
 await page.evaluate(()=>window.asmlEuv.section(false));checks.push('scene picking');
 await page.locator('[data-mode="scan"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.locator('[data-mode="explode"]').click();await page.waitForTimeout(200);
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.asmlEuv.set('light',1));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['exterior',.05],['explode',1],['light',1],['source',.6],['scan',.4],['lab',.95],['compare',.2]]){await page.evaluate(([m,p])=>window.asmlEuv.set(m,p),[m,p]);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('.stage-wrap').screenshot({path:`${dir}/mobile-${m}.png`});}
 await page.evaluate(()=>window.asmlEuv.set('exterior',.05));await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all seven modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/asml-euv.html')).href+'?lang=zh-CN');await file.waitForFunction(()=>window.asmlEuv);assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="light"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await file.locator('.stage-wrap').screenshot({path:`${dir}/offline-reduced.png`});checks.push('offline export; reduced motion static until user plays');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="asml-euv"]').click();await file.waitForFunction(()=>window.asmlEuv);assert.match(await file.title(),/EUV.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForFunction(n=>document.querySelectorAll('.case-card').length===n,cardCount,{timeout:10000});checks.push('offline portfolio → ASML EUV → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
