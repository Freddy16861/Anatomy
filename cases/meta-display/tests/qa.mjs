import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sample,waveguide,trials,session,uiAt,PUBLIC,GESTURES,TILES,SCRIPT_T} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/meta-display/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.metaDisplay.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const shot=(page,name)=>page.locator('.stage-wrap').screenshot({path:`${dir}/${name}.png`});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/meta-display/index.html')).href+'?lang=zh-CN',{timeout:90000});await page.waitForFunction(()=>window.metaDisplay,{timeout:90000});
 await page.waitForTimeout(800);await shot(page,'wear');await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);assert.ok(initial.render.calls<260,`draw calls ${initial.render.calls}`);
 // the glasses are built at true size: 150 mm across the front, temples ~129 mm back
 await page.evaluate(()=>window.metaDisplay.set('glasses',0));const gb=await page.evaluate(()=>window.metaDisplay.bounds('glasses'));const W=gb.max[0]-gb.min[0],D=gb.max[2]-gb.min[2];
 assert.ok(W>.148&&W<.162,`frame width ${W}`);assert.ok(D>.11&&D<.135,`depth ${D}`);checks.push(`scene built (${initial.render.calls} draw calls); glasses ${(W*1000).toFixed(0)} × ${(D*1000).toFixed(0)} mm`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.metaDisplay.captureCover());assert.equal(c.width,3840);await writeFile('cases/meta-display/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 for(const view of ['front','side','top','rear']){await page.evaluate(v=>window.metaDisplay.view(v),view);await page.waitForTimeout(200);await shot(page,`view-${view}`);}
 const wg=waveguide(),fmtNits=v=>Math.round(v).toLocaleString();
 for(const [mode,p] of [['wear',.05],['wear',.3],['wear',.5],['wear',.7],['wear',.92],['glasses',0],['glasses',.5],['glasses',1],['optics',.15],['optics',.45],['optics',.7],['optics',.95],['band',0],['band',.5],['band',1],['emg',.37],['emg',.6],['gestures',.12],['gestures',.37],['gestures',.65],['gestures',.82],['compare',.2],['compare',1]]){
   await page.evaluate(([m,p])=>window.metaDisplay.set(m,p),[mode,p]);await page.waitForTimeout(300);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await shot(page,`${mode}-${p}`);const rows=s.readout,m=sample(mode,p);
   if(mode==='wear')assert.equal(s.hud,m.display*(1-m.side)>.01&&p<.62,'wear HUD only while the display is on and seen from behind');
   if(mode==='glasses'&&p===1)assert.equal(s.labels.length,8,'eight glasses labels');
   if(mode==='band'&&p===1)assert.equal(s.labels.length,4,'four band labels');
   if(mode==='optics'){assert.equal(rows[3],`${fmt(wg.eta*100,1)}%`,'efficiency readout = model');assert.equal(rows[5],`${Math.round(wg.leakNits)} nits`,'leak readout = model');}
   if(mode==='band')assert.equal(rows[0],`${PUBLIC.channels} 根 × 3 = ${PUBLIC.electrodes} 个`);
   if(mode==='emg'&&m.last)assert.equal(rows[2],GESTURES[m.last.g].title,'recognised gesture = decoder');
   if(mode==='gestures'){const u=uiAt(p*SCRIPT_T);assert.equal(rows[0],u.on?'亮':'灭','screen state = UI model');assert.equal(rows[3],`${u.vol} / 15`,'volume = UI model');assert.equal(await page.locator('#trace-panel').isVisible(),true);
     if(u.on&&u.screen==='home')assert.equal(rows[1],`主屏 · ${TILES[u.sel].name}`);}
   if(mode==='compare'&&p===1)assert.ok(s.labels.length>=8,'four names and four weights');}
 checks.push(`seven modes at representative stages; optics (${fmtNits(wg.nits)} nits, η ${fmt(wg.eta*100,1)} %), band, EMG and gesture readouts match the pure model`);
 // cutaway and picking in the exploded views
 await page.evaluate(()=>{window.metaDisplay.set('glasses',.55);window.metaDisplay.cut(true);});await page.waitForTimeout(250);assert.equal((await S(page)).cut,true);await shot(page,'glasses-cut');
 await page.evaluate(()=>{window.metaDisplay.set('band',.3);});await page.waitForTimeout(250);assert.equal((await S(page)).cut,true);await shot(page,'band-cut');await page.evaluate(()=>window.metaDisplay.cut(false));
 for(const key of ['frame','lens','waveguide','engine','logic','battery','audio','camera','strap','capsule','pods','clasp']){await page.locator(`[data-system="${key}"]`).click();await page.waitForTimeout(80);const st=await S(page);assert.equal(st.selected,key);assert.equal(st.mode,['strap','capsule','pods','clasp'].includes(key)?'band':'glasses');}
 await page.locator('[data-system="waveguide"]').click();await page.locator('#focus').click();await page.waitForTimeout(300);const f=await S(page);assert.equal(f.mode,'glasses');assert.equal(f.progress,1);
 await page.evaluate(()=>{window.metaDisplay.set('glasses',0);window.metaDisplay.view('front');});await page.waitForTimeout(300);
 const at=await page.evaluate(()=>window.metaDisplay.project(window.metaDisplay.glassesPoint([-36,29,1])));await page.mouse.click(at[0],at[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'frame','click on the brow picks the frame');
 checks.push('twelve parts selectable across glasses and band; focus opens the right exploded view; half-sections; scene picking');
 await page.locator('[data-mode="gestures"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 // waveguide lab
 await page.locator('#wlab').scrollIntoViewIfNeeded();await page.locator('[data-wpreset="8,15,uniform"]').click();await page.waitForTimeout(150);
 let wl=await page.evaluate(()=>window.metaDisplay.labs.waveguide());const w15=waveguide({rows:8,r:.15});assert.equal(wl.nits,w15.nits);assert.equal(await page.locator('#w-unif').textContent(),`${fmt(w15.uniformity*100,0)}%`);
 await page.locator('[data-wpreset="8,5,graded"]').click();wl=await page.evaluate(()=>window.metaDisplay.labs.waveguide());assert.ok(Math.abs(wl.uniformity-1)<1e-9,'graded coating is uniform');
 await page.locator('#wlab').screenshot({path:`${dir}/lab-waveguide.png`});await page.locator('[data-wpreset="8,5,uniform"]').click();
 // EMG lab
 await page.locator('#elab').scrollIntoViewIfNeeded();await page.locator('[data-epreset="25,0"]').click();await page.waitForTimeout(200);
 let el=await page.evaluate(()=>window.metaDisplay.labs.emg());const t25=trials({g:'index',rot:25,fit:0});assert.equal(el.acc,t25.acc);assert.equal(await page.locator('#e-acc').textContent(),`${Math.round(t25.acc*12)} / 12`);
 await page.locator('#elab').screenshot({path:`${dir}/lab-emg-rotated.png`});await page.locator('[data-epreset="0,80"]').click();el=await page.evaluate(()=>window.metaDisplay.labs.emg());assert.ok(el.falses>0,'loose band false-triggers');
 await page.locator('[data-epreset="0,0"]').click();el=await page.evaluate(()=>window.metaDisplay.labs.emg());assert.equal(el.acc,1);
 checks.push(`labs: 15 % mirrors → ${fmt(w15.uniformity*100,0)} % uniform, graded → 100 %; band rotated 25° → ${Math.round(t25.acc*12)}/12, loose → false triggers, snug → 12/12, all from the pure model`);
 // scroll story
 const seen=[];for(let i=0;i<6;i++){await page.evaluate(i=>document.querySelectorAll('[data-step]')[i].scrollIntoView({block:'center'}),i);await page.waitForTimeout(600);const st=await page.evaluate(()=>window.metaDisplayStory.state());seen.push(st.mode);assert.equal(st.step,i,`story step ${i}`);if(i===2||i===4)await page.screenshot({path:`${dir}/story-${i}.png`});}
 assert.deepEqual(seen,['wear','glasses','optics','band','emg','gestures']);
 await page.locator('[data-step="3"] button').click();await page.waitForTimeout(500);assert.equal((await S(page)).mode,'band','story button opens the lab');checks.push('six-step scroll story; step buttons jump into the lab');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.metaDisplay.set('glasses',1));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['wear',.05],['glasses',1],['optics',.7],['band',1],['emg',.37],['gestures',.37],['compare',1]]){await page.evaluate(([m,p])=>window.metaDisplay.set(m,p),[m,p]);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot(page,`mobile-${m}`);}
 await page.evaluate(()=>{window.metaDisplay.set('wear',.05);scrollTo(0,0);});await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});
 await page.evaluate(()=>document.querySelectorAll('[data-step]')[2].scrollIntoView({block:'center'}));await page.waitForTimeout(600);await page.screenshot({path:`${dir}/mobile-story.png`});checks.push('390px mobile layout in all seven modes and the story, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/meta-display.html')).href+'?lang=zh-CN',{timeout:90000});await file.waitForFunction(()=>window.metaDisplay,{timeout:90000});assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="optics"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await shot(file,'offline-reduced');checks.push('offline export; reduced motion static until the user plays');
 await file.goto(pathToFileURL(path.resolve('dist/exports/meta-display.html')).href+'?lang=en',{timeout:90000});await file.waitForFunction(()=>window.metaDisplay);assert.match(await file.locator('h1').textContent(),/Neural Band/);assert.equal(await file.evaluate(()=>/[\u4e00-\u9fff]/.test(document.querySelector('main').innerText.replace(/简体中文/g,''))),false,'English page has no Chinese left');checks.push('English page fully translated');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="meta-display"]').click();await file.waitForFunction(()=>window.metaDisplay,{timeout:90000});assert.match(await file.title(),/Meta Ray-Ban Display.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForLoadState('load');assert.equal(await file.locator('.case-card').count(),cardCount);checks.push('offline portfolio → Meta Display → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
