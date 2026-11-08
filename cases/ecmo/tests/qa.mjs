import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sample,operating,oxygenator,vv,va,GAS_PRESETS,PUBLIC,RUN} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/ecmo/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.ecmo.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const pct=v=>`${fmt(v*100,0)}%`;
const shot=(page,name)=>page.locator('.stage-wrap').screenshot({path:`${dir}/${name}.png`});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',checks.length,e.stack.slice(0,700));});page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/ecmo/index.html')).href+'?lang=zh-CN',{timeout:90000});await page.waitForFunction(()=>window.ecmo,{timeout:90000});
 await page.locator('.stage-wrap').scrollIntoViewIfNeeded();await page.waitForTimeout(800);await shot(page,'bedside');await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);assert.ok(initial.render.calls<420,`draw calls ${initial.render.calls}`);
 // the console is built at its published size: 255 × 427 mm footprint (blue bars stick out ~30 mm each side)
 await page.evaluate(()=>window.ecmo.set('console',0));const cb=await page.evaluate(()=>window.ecmo.bounds('console'));const cx=cb.max[0]-cb.min[0],cz=cb.max[2]-cb.min[2];
 assert.ok(cx>.5&&cx<.62,`console length incl. module bar ${cx}`);assert.ok(cz>.28&&cz<.34,`console width incl. bars ${cz}`);checks.push(`scene built (${initial.render.calls} draw calls); console ${(cx*1000).toFixed(0)} × ${(cz*1000).toFixed(0)} mm incl. safety bar`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.ecmo.captureCover());assert.equal(c.width,3840);await writeFile('cases/ecmo/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 for(const view of ['front','side','top','rear']){await page.evaluate(v=>window.ecmo.view(v),view);await page.waitForTimeout(200);await shot(page,`view-${view}`);}
 const op=operating(RUN.rpm);
 for(const [mode,p] of [['bedside',.05],['bedside',.35],['bedside',.5],['bedside',.7],['bedside',.95],['console',0],['console',.5],['console',1],['module',0],['module',.4],['module',.7],['module',.95],['fiber',.1],['fiber',.5],['fiber',.95],
   ['circuit',.2],['circuit',.4],['circuit',.6],['circuit',.95],['cannulation',.03],['cannulation',.15],['cannulation',.3],['cannulation',.55],['cannulation',.8],['cannulation',1],['compare',.15],['compare',.5],['compare',1]]){
   await page.evaluate(([m,p])=>window.ecmo.set(m,p),[mode,p]);await page.waitForTimeout(300);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await shot(page,`${mode}-${p}`);const rows=s.readout,m=sample(mode,p);
   if(mode==='bedside'){assert.equal(s.state,`${fmt(op.Q,2)} L/min`,'flow readout = pump model');assert.equal(rows[1],`${Math.round(op.Pven)} mmHg`);assert.equal(rows[5],pct(m.pt.Sa),'arterial saturation = VV model');}
   if(mode==='console'&&p===1)assert.equal(s.labels.length,5,'five console labels');
   if(mode==='module'&&p===.7)assert.equal(s.labels.length,6,'six module labels');
   if(mode==='module'&&p===.95)assert.ok(s.labels.length>=4,'cut-view flow labels');
   if(mode==='fiber')assert.equal(rows[3],`${Math.round(m.ox.VCO2)} mL/min`,'CO2 readout = membrane model');
   if(mode==='circuit'&&m.config==='vv')assert.equal(rows[1],pct(m.pt.R),'recirculation readout = VV model');
   if(mode==='circuit'&&m.config==='va'){assert.equal(rows[5],m.pt.where,'watershed = VA model');assert.ok(s.labels.some(l=>l.includes('右手')));}
   if(mode==='cannulation')assert.equal(s.state,`${fmt(m.Q,2)} L/min`,'cannulation flow = model');
   if(mode==='compare'&&p===1)assert.ok(s.labels.length>=4);}
 checks.push(`seven modes at representative stages; bedside (${fmt(op.Q,2)} L/min, ${Math.round(op.Pven)} mmHg), fibre, VV recirculation, VA watershed and cannulation readouts match the pure model`);
 // cutaways and picking in the exploded views
 await page.evaluate(()=>{window.ecmo.set('console',.6);window.ecmo.cut(true);});await page.waitForTimeout(250);assert.equal((await S(page)).cut,true);await shot(page,'console-cut');
 await page.evaluate(()=>window.ecmo.set('module',.5));await page.waitForTimeout(250);await shot(page,'module-cut');await page.evaluate(()=>window.ecmo.cut(false));
 for(const key of ['housing','display','drive','battery','board','pump','hx','fibers','shell','ports','gas']){await page.locator(`[data-system="${key}"]`).click();await page.waitForTimeout(80);const st=await S(page);assert.equal(st.selected,key);assert.equal(st.mode,['pump','hx','fibers','shell','ports','gas'].includes(key)?'module':'console');}
 await page.locator('[data-system="guard"]').click();await page.waitForTimeout(150);assert.equal((await S(page)).mode,'bedside','cart opens the bedside view');
 await page.evaluate(()=>window.ecmo.set('console',0));await page.waitForTimeout(300);
 const at=await page.evaluate(()=>window.ecmo.project(window.ecmo.consoleWorld([60,150,213])));await page.mouse.click(at[0],at[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'display','click on the control face picks the display');
 checks.push('eleven parts selectable plus the cart; focus opens the right view; half-sections; scene picking');
 await page.locator('[data-mode="cannulation"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 // pump + membrane lab
 await page.locator('#glab').scrollIntoViewIfNeeded();await page.locator('[data-gpreset="small"]').click();await page.waitForTimeout(150);
 let g=await page.evaluate(()=>window.ecmo.labs.gas());const [r,G,F,Hb,fr,cl]=GAS_PRESETS.small,o=operating(r,{drainFr:fr});assert.equal(g.op.Q,o.Q);assert.ok(g.op.suck,'thin cannula sucks down');assert.equal(await page.locator('#g-warn').getAttribute('data-kind'),'warn');
 await page.locator('#glab').screenshot({path:`${dir}/lab-gas-small.png`});await page.locator('[data-gpreset="eccor"]').click();g=await page.evaluate(()=>window.ecmo.labs.gas());
 const ec=oxygenator({Q:operating(1500).Q,G:8,Spre:.68});assert.equal(await page.locator('#g-vco2').textContent(),`${Math.round(ec.VCO2)} mL/min`,'ECCO2R preset = model');
 await page.locator('[data-gpreset="clot"]').click();g=await page.evaluate(()=>window.ecmo.labs.gas());assert.ok(g.ox.Aeff<PUBLIC.membrane*.6);await page.locator('#glab').screenshot({path:`${dir}/lab-gas-clot.png`});await page.locator('[data-gpreset="full"]').click();
 // patient lab
 await page.locator('#vlab').scrollIntoViewIfNeeded();await page.locator('[data-vpreset="vv,4.5,6,90,1"]').click();await page.waitForTimeout(150);
 let v=await page.evaluate(()=>window.ecmo.labs.patient());const close=vv({Q:4.5,CO:6,shunt:.9,d:1});assert.equal(await page.locator('#v-o2').textContent(),pct(close.R));assert.ok(v.R>.2);await page.locator('#vlab').screenshot({path:`${dir}/lab-vv-close.png`});
 await page.locator('[data-vpreset="va,4,3,62,8"]').click();v=await page.evaluate(()=>window.ecmo.labs.patient());const h=va({Q:4,COn:3,shunt:.62});assert.equal(await page.locator('#v-o1').textContent(),pct(h.right));assert.ok(v.harlequin,'North–South syndrome shown');
 await page.locator('#vlab').screenshot({path:`${dir}/lab-va-harlequin.png`});
 checks.push(`labs: 19 Fr cannula → suck-down, ECCO2R ${Math.round(ec.VCO2)} mL/min, clot shrinks the membrane; VV tips 1 cm → ${pct(close.R)} recirculation; VA heart 3 L/min → right hand ${pct(h.right)}, all from the pure model`);
 // scroll story
 const seen=[];for(let i=0;i<6;i++){await page.evaluate(i=>document.querySelectorAll('[data-step]')[i].scrollIntoView({block:'center'}),i);await page.waitForTimeout(700);const st=await page.evaluate(()=>window.ecmoStory.state());seen.push(st.mode);assert.equal(st.step,i,`story step ${i}`);if(i===1||i===4)await page.screenshot({path:`${dir}/story-${i}.png`});}
 assert.deepEqual(seen,['bedside','module','fiber','circuit','circuit','cannulation']);
 await page.locator('[data-step="2"] button').click();await page.waitForTimeout(500);assert.equal((await S(page)).mode,'fiber','story button opens the lab');checks.push('six-step scroll story; step buttons jump into the lab');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.ecmo.set('module',.7));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['bedside',.05],['console',1],['module',.95],['fiber',.7],['circuit',.9],['cannulation',.6],['compare',.5]]){await page.evaluate(([m,p])=>window.ecmo.set(m,p),[m,p]);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot(page,`mobile-${m}`);}
 await page.evaluate(()=>{window.ecmo.set('bedside',.05);scrollTo(0,0);});await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});
 await page.evaluate(()=>document.querySelectorAll('[data-step]')[2].scrollIntoView({block:'center'}));await page.waitForTimeout(600);await page.screenshot({path:`${dir}/mobile-story.png`});checks.push('390px mobile layout in all seven modes and the story, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/ecmo.html')).href+'?lang=zh-CN',{timeout:90000});await file.waitForFunction(()=>window.ecmo,{timeout:90000});assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="module"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await shot(file,'offline-reduced');checks.push('offline export; reduced motion static until the user plays');
 await file.goto(pathToFileURL(path.resolve('dist/exports/ecmo.html')).href+'?lang=en',{timeout:90000});await file.waitForFunction(()=>window.ecmo);assert.match(await file.locator('h1').textContent(),/ECMO/);
 await file.evaluate(()=>document.querySelector('.stage-wrap').scrollIntoView());await file.waitForTimeout(400);await shot(file,'english');
 assert.equal(await file.evaluate(()=>/[\u4e00-\u9fff]/.test(document.querySelector('main').innerText.replace(/简体中文/g,''))),false,'English page has no Chinese left');checks.push('English page fully translated');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="ecmo"]').click();await file.waitForFunction(()=>window.ecmo,{timeout:90000});assert.match(await file.title(),/ECMO.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForLoadState('load');assert.equal(await file.locator('.case-card').count(),cardCount);checks.push('offline portfolio → ECMO → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
