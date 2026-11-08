import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sample,PUBLIC,PHONE_KEYS,HINGE_KEYS,flexState,armSlide,halfTurn,DEG,BEND_PRESETS,TORQUE_PRESETS,lifeYears} from '../src/data.js';
import {bendModel,torqueModel} from '../src/labs.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/fold7-hinge/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.fold.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
// clip by the element's box instead of waiting for it to be "stable" (the WebGL canvas keeps repainting)
const shot=async(page,name)=>{const l=page.locator('.stage-wrap');await l.evaluate(e=>e.scrollIntoView({block:'nearest',behavior:'instant'}));const b=await l.boundingBox(),v=page.viewportSize();await page.screenshot({path:`${dir}/${name}.png`,clip:{x:Math.max(0,b.x),y:Math.max(0,b.y),width:Math.min(b.width,v.width),height:Math.min(b.height,v.height-Math.max(0,b.y))}});};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',checks.length,e.stack.slice(0,700));});page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/fold7-hinge/index.html')).href+'?lang=zh-CN',{timeout:90000});await page.waitForFunction(()=>window.fold,{timeout:90000});
 await page.locator('.stage-wrap').scrollIntoViewIfNeeded();await page.waitForTimeout(800);await shot(page,'fold');await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);assert.ok(initial.render.calls<600,`draw calls ${initial.render.calls}`);
 // the phone is built at its published size: 143.2 × 158.4 mm open, 4.2 mm thick
 await page.evaluate(()=>window.fold.set('teardown',0));const fb=await page.evaluate(()=>window.fold.bounds('frame'));const W=(fb.max[0]-fb.min[0])*100,L=(fb.max[2]-fb.min[2])*100,Hh=(fb.max[1]-fb.min[1])*100;
 assert.ok(Math.abs(W-PUBLIC.Wopen)<1,`open width ${W}`);assert.ok(Math.abs(L-PUBLIC.H)<.8,`length ${L} (ports included)`);assert.ok(Math.abs(Hh-PUBLIC.Topen)<.6,`frame thickness ${Hh}`);
 await page.evaluate(()=>window.fold.set('fold',0));const cb=await page.evaluate(()=>window.fold.bounds());const thick=(cb.max[1]-cb.min[1])*100;assert.ok(thick<PUBLIC.Tclosed+3.5,`closed stack ${thick} mm (incl. camera bump)`);
 checks.push(`scene built (${initial.render.calls} draw calls); frame ${W.toFixed(1)} × ${L.toFixed(1)} mm, closed ${thick.toFixed(1)} mm with the camera bump`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.fold.captureCover());assert.equal(c.width,3840);await writeFile('cases/fold7-hinge/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 await page.evaluate(()=>window.fold.set('fold',.7));for(const view of ['front','side','top','bottom']){await page.evaluate(v=>window.fold.view(v),view);await page.waitForTimeout(200);await shot(page,`view-${view}`);}
 for(const [mode,p] of [['fold',0],['fold',.2],['fold',.38],['fold',.55],['fold',.72],['fold',.9],['teardown',0],['teardown',.3],['teardown',.55],['teardown',1],['mechanism',.05],['mechanism',.3],['mechanism',.5],['mechanism',.7],['mechanism',.9],
   ['drop',.05],['drop',.3],['drop',.5],['drop',.75],['drop',.95],['hover',.1],['hover',.25],['hover',.5],['hover',.68],['hover',.95],['life',.05],['life',.2],['life',.5],['life',.75],['life',.95],['compare',.2],['compare',.5],['compare',.7],['compare',.95]]){
   await page.evaluate(([m,p])=>window.fold.set(m,p),[mode,p]);await page.waitForTimeout(250);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await shot(page,`${mode}-${p}`);const rows=s.readout,m=sample(mode,p);
   if(mode==='fold'){const st=flexState(m.alpha);assert.equal(s.state,`${fmt(m.alpha,0)} °`,'angle readout = model');assert.equal(rows[1],Number.isFinite(st.Rmin)?`${fmt(st.Rmin,2)} mm`:'∞','radius readout');assert.equal(rows[2],`${fmt(st.strain*100,2)}%`,'strain readout');}
   if(mode==='teardown'&&p===1)assert.equal(s.labels.length,12,'twelve part labels');
   if(mode==='mechanism'){assert.equal(s.state,`${fmt(halfTurn(m.alpha)/DEG,1)} °`,'half turn = model');assert.equal(rows[2],`${fmt(armSlide(m.alpha).u,2)} mm`,'slider = model');}
   if(mode==='drop'){const st=flexState(m.alpha);assert.equal(rows[4],`${fmt(st.gap,2)} mm`,'gap readout = model');}
   if(mode==='hover'){assert.equal(rows[1],`${fmt(m.gravity,1)} N·mm`,'gravity torque = model');assert.equal(rows[3],`± ${fmt(m.friction,1)} N·mm`,'friction = model');}
   if(mode==='life')assert.equal(s.state,`${m.count.toLocaleString()} 次`,'counter = model');
   if(mode==='compare'&&p===.95)assert.ok(s.labels.length>=7,'seven generations labelled');}
 checks.push('seven modes at 34 stages; angle, bend radius, strain, slider, gap, torque and counter readouts match the pure model');
 // cutaway and picking in the exploded view
 await page.evaluate(()=>{window.fold.set('teardown',1);window.fold.cut(true);});await page.waitForTimeout(250);assert.equal((await S(page)).cut,true);await shot(page,'teardown-cut');await page.evaluate(()=>window.fold.cut(false));
 for(const key of [...PHONE_KEYS,...HINGE_KEYS]){await page.locator(`[data-system="${key}"]`).click();await page.waitForTimeout(60);const st=await S(page);assert.equal(st.selected,key);assert.equal(st.mode,'teardown');}
 await page.evaluate(()=>window.fold.set('teardown',1));await page.waitForTimeout(300);
 const at=await page.evaluate(()=>window.fold.project(window.fold.local([40,46.3,10])));await page.mouse.click(at[0],at[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'display','click on the lifted screen picks it');
 checks.push('twelve parts selectable; focus opens the exploded view; half-section; scene picking');
 await page.locator('[data-mode="drop"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.evaluate(()=>document.getElementById('play').click());await page.waitForFunction(()=>!window.fold.state().playing,null,{timeout:8000});
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 // bend lab
 await page.locator('#blab').scrollIntoViewIfNeeded();
 for(const k of ['fold7','u','tight','nodrop','half','thin']){await page.locator(`[data-bpreset="${k}"]`).click();await page.waitForTimeout(100);const b=await page.evaluate(()=>window.fold.labs.bend());const want=bendModel(BEND_PRESETS[k]);
   assert.ok(Math.abs(b.strain-want.strain)<1e-9,`${k}: strain = model`);assert.equal(await page.locator('#b-strain').textContent(),`${fmt(want.strain*100,2)}%`);await page.locator('#blab').screenshot({path:`${dir}/lab-bend-${k}.png`});}
 await page.locator('[data-bpreset="tight"]').click();assert.match(await page.locator('#b-note').textContent(),/UTG/);await page.locator('[data-bpreset="fold7"]').click();assert.equal(await page.locator('#b-thick').textContent(),`${fmt(PUBLIC.Tclosed,1)} mm`);
 checks.push('bend lab: six presets give the model strain; too tight warns; Fold7 closes at 8.9 mm');
 // torque lab
 await page.locator('#tlab').scrollIntoViewIfNeeded();
 for(const k of ['fold7','weak','stiff','worn']){await page.locator(`[data-tpreset="${k}"]`).click();await page.waitForTimeout(100);const t=await page.evaluate(()=>window.fold.labs.torque()),want=torqueModel(TORQUE_PRESETS[k]);
   assert.deepEqual(t.range,want.range,`${k}: free-stop range = model`);assert.equal(await page.locator('#t-open').textContent(),`${fmt(want.edge90,2)} N`);await page.locator('#tlab').screenshot({path:`${dir}/lab-torque-${k}.png`});}
 await page.locator('[data-tpreset="fold7"]').click();await page.locator('#t-angle').fill('10');await page.locator('#t-angle').dispatchEvent('input');assert.equal(await page.locator('#t-probe').textContent(),'落向合上');
 await page.locator('#life-day').fill('200');await page.locator('#life-day').dispatchEvent('input');assert.equal(await page.locator('#life-y7').textContent(),`${fmt(lifeYears(200),1)} 年`);
 checks.push('torque lab: four presets give the model range and force; 10° falls closed; life slider');
 // scroll story
 const seen=[];for(let i=0;i<6;i++){await page.evaluate(i=>document.querySelectorAll('[data-step]')[i].scrollIntoView({block:'center'}),i);await page.waitForFunction(i=>window.foldStory.state().step===i,i,{timeout:30000});const st=await page.evaluate(()=>window.foldStory.state());seen.push(st.mode);assert.equal(st.step,i,`story step ${i}`);if(i===2||i===3)await page.screenshot({path:`${dir}/story-${i}.png`});}
 assert.deepEqual(seen,['fold','teardown','drop','mechanism','hover','life']);
 await page.locator('[data-step="2"] button').click();await page.waitForTimeout(500);assert.equal((await S(page)).mode,'drop','story button opens the lab');checks.push('six-step scroll story; step buttons jump into the lab');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.fold.set('teardown',1));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 const wide=await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,5).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)));assert.deepEqual(wide,[],'no horizontal overflow');
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['fold',.38],['teardown',1],['mechanism',.9],['drop',.5],['hover',.5],['life',.5],['compare',.7]]){await page.evaluate(([m,p])=>window.fold.set(m,p),[m,p]);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot(page,`mobile-${m}`);}
 await page.evaluate(()=>{window.fold.set('fold',.38);scrollTo(0,0);});await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});
 await page.evaluate(()=>document.querySelectorAll('[data-step]')[2].scrollIntoView({block:'center'}));await page.waitForTimeout(600);await page.screenshot({path:`${dir}/mobile-story.png`});checks.push('390px mobile layout in all seven modes and the story, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/fold7-hinge.html')).href+'?lang=zh-CN',{timeout:90000});await file.waitForFunction(()=>window.fold,{timeout:90000});assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="teardown"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await shot(file,'offline-reduced');checks.push('offline export; reduced motion static until the user plays');
 await file.goto(pathToFileURL(path.resolve('dist/exports/fold7-hinge.html')).href+'?lang=en',{timeout:90000});await file.waitForFunction(()=>window.fold);assert.match(await file.locator('h1').textContent(),/Fold7/);
 await file.evaluate(()=>document.querySelector('.stage-wrap').scrollIntoView());await file.waitForTimeout(400);await shot(file,'english');
 const leftover=await file.evaluate(()=>{const t=document.querySelector('main').innerText.replace(/简体中文/g,'');return (t.match(/[^\n]*[一-鿿][^\n]*/g)||[]).slice(0,5);});assert.deepEqual(leftover,[],'English page has no Chinese left');checks.push('English page fully translated');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="fold7-hinge"]').click();await file.waitForFunction(()=>window.fold,{timeout:90000});assert.match(await file.title(),/折叠屏铰链.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForLoadState('load');assert.equal(await file.locator('.case-card').count(),cardCount);checks.push('offline portfolio → hinge → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
