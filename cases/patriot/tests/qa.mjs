import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sample,engage,gateShift,PUBLIC,BATTERY,SITE_KEYS,LAUNCHER_KEYS,MISSILE_KEYS,THREATS,loadCount} from '../src/data.js';
import {CLOCK_PRESETS,ENGAGE_PRESETS} from '../src/labs.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/patriot/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.patriot.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const shot=(page,name)=>page.locator('.stage-wrap').screenshot({path:`${dir}/${name}.png`});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',checks.length,e.stack.slice(0,700));});page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/patriot/index.html')).href+'?lang=zh-CN',{timeout:90000});await page.waitForFunction(()=>window.patriot,{timeout:90000});
 await page.locator('.stage-wrap').scrollIntoViewIfNeeded();await page.waitForTimeout(900);await shot(page,'battery');await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);assert.ok(initial.render.calls<900,`draw calls ${initial.render.calls}`);
 // built geometry matches the model: radar antenna at 67.5°, rack at 38°, launcher envelope
 assert.equal(initial.tilt,PUBLIC.antennaTilt,'antenna tilt');assert.equal(initial.elev,PUBLIC.launcherElev,'rack elevation');assert.equal(initial.rounds,3,'live slot holds 3 MSE');
 await page.evaluate(()=>window.patriot.set('launcher',0));await page.waitForTimeout(200);const lb=await page.evaluate(()=>window.patriot.bounds('launcher'));const span=lb.max[0]-lb.min[0];assert.ok(span>14&&span<19,`launcher + tractor length ${span}`);
 checks.push(`scene built (${initial.render.calls} draw calls); antenna ${initial.tilt}°, rack ${initial.elev}°, launcher with tractor ${span.toFixed(1)} m long`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.patriot.captureCover());assert.equal(c.width,3840);await writeFile('cases/patriot/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 await page.evaluate(()=>window.patriot.set('battery',.3));for(const view of ['front','side','top','rear']){await page.evaluate(v=>window.patriot.view(v),view);await page.waitForTimeout(250);await shot(page,`view-${view}`);}
 const sim=engage();
 for(const [mode,p] of [['battery',.05],['battery',.3],['battery',.5],['battery',.7],['battery',.9],['emplace',.05],['emplace',.3],['emplace',.5],['emplace',.66],['emplace',.9],['launcher',.1],['launcher',.45],['launcher',.7],['launcher',.9],
   ['radar',.1],['radar',.4],['radar',.65],['radar',.9],['missile',.1],['missile',.4],['missile',.65],['missile',.9],['engage',.06],['engage',.2],['engage',.34],['engage',.55],['engage',.85],['engage',.97],
   ['dhahran',.1],['dhahran',.35],['dhahran',.55],['dhahran',.7],['dhahran',.9],['compare',.5]]){
   await page.evaluate(([m,p])=>window.patriot.set(m,p),[mode,p]);await page.waitForTimeout(320);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await shot(page,`${mode}-${p}`);const rows=s.readout,m=sample(mode,p);
   if(mode==='battery')assert.equal(s.state,`${BATTERY.launchers.length} 辆`);
   if(mode==='emplace'){assert.equal(rows[1],`${fmt(m.tilt,1)}° / ${PUBLIC.antennaTilt}°`,'antenna readout = model');assert.equal(rows[2],`${fmt(m.elev,1)}° / ${PUBLIC.launcherElev}°`);if(p===.5)assert.ok(s.tilt>0&&s.tilt<PUBLIC.antennaTilt,'antenna rising in the scene');}
   if(mode==='launcher'&&p===.7)assert.ok(s.labels.length>=4,'launcher parts labelled');
   if(mode==='engage'){if(p>=.97){assert.equal(rows[0],`${fmt(sim.altKm,1)} km`,'intercept altitude = model');assert.equal(rows[5],'拦截成功');}else assert.equal(rows[0],`T+${fmt(m.t,1)} s`,'sim time = model');assert.ok(s.trace,'side-view trace shown');}
   if(mode==='dhahran'){assert.equal(rows[2],`${fmt(m.err,4)} s`,'clock error = 24-bit model');assert.ok(s.trace);}
   if(mode==='compare')assert.ok(s.labels.length>=8,'line-up labelled');}
 checks.push(`eight modes at representative stages; antenna/rack angles, kill-chain time, intercept altitude ${fmt(sim.altKm,1)} km and the Dhahran error match the pure model`);
 // parameters: threat / interceptor / load-out
 await page.evaluate(()=>window.patriot.set('engage',.97));for(const th of Object.keys(THREATS)){await page.locator(`[data-threat="${th}"]`).click();await page.evaluate(()=>window.patriot.set('engage',.97));await page.waitForTimeout(250);const s=await S(page);assert.equal(s.params.threat,th);assert.equal(s.readout[5],'拦截成功',`${th} intercepted`);await shot(page,`engage-${th}`);}
 await page.locator('[data-int="gemt"]').click();await page.evaluate(()=>window.patriot.set('engage',.55));await page.waitForTimeout(250);await shot(page,'engage-gemt');await page.locator('[data-int="mse"]').click();await page.locator('[data-threat="tbm"]').click();
 await page.evaluate(()=>window.patriot.set('launcher',.9));for(const k of ['cri','gemt','mix','mse']){await page.locator(`[data-load="${k}"]`).click();await page.waitForTimeout(200);const s=await S(page),c=loadCount(k);assert.equal(s.state,`${c.gemt+c.cri+c.mse} 枚`,`${k} count`);await shot(page,`load-${k}`);}
 checks.push('four threats intercepted from the viewport buttons; GEM-T fly-out; four load-outs counted');
 // cut and picking
 await page.evaluate(()=>{window.patriot.set('missile',.4);window.patriot.cut(true);});await page.waitForTimeout(300);assert.equal((await S(page)).cut,true);await shot(page,'missile-cut');await page.evaluate(()=>window.patriot.set('missile',.65));await page.waitForTimeout(300);await shot(page,'missile-cut-mse');await page.evaluate(()=>window.patriot.cut(false));
 for(const key of [...SITE_KEYS,...LAUNCHER_KEYS,...MISSILE_KEYS]){await page.locator(`[data-system="${key}"]`).click();await page.waitForTimeout(120);const st=await S(page);assert.equal(st.selected,key);assert.equal(st.mode,MISSILE_KEYS.includes(key)?'missile':LAUNCHER_KEYS.includes(key)?'launcher':'battery');}
 await page.evaluate(()=>window.patriot.set('battery',.3));await page.waitForTimeout(400);const at=await page.evaluate(()=>{const v=window.patriot.world.radar.anchor('face');return window.patriot.project(v.toArray());});await page.mouse.click(at[0],at[1]);await page.waitForTimeout(200);assert.equal((await S(page)).selected,'radar','click on the antenna picks the radar');
 checks.push('nine parts selectable; focus opens the right view; missile half-section; scene picking');
 await page.locator('[data-mode="engage"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(500);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.evaluate(()=>window.patriot.set('battery',.05));await page.waitForTimeout(300);const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 // engagement lab
 await page.locator('#elab').scrollIntoViewIfNeeded();await page.locator('[data-epreset="late"]').click();await page.waitForTimeout(200);
 let e=await page.evaluate(()=>window.patriot.labs.engage());const [th,it,re]=ENGAGE_PRESETS.late,ref=engage({threat:th,interceptor:it,reaction:re});assert.equal(e.altKm,ref.altKm);assert.equal(await page.locator('#e-alt').textContent(),`${fmt(ref.altKm,1)} km`);
 await page.locator('#elab').screenshot({path:`${dir}/lab-engage-late.png`});await page.locator('#e-react').fill('50');await page.locator('#e-react').dispatchEvent('input');e=await page.evaluate(()=>window.patriot.labs.engage());assert.equal(e.ok,false,'50 s reaction fails');assert.equal(await page.locator('#e-note').getAttribute('data-kind'),'warn');
 await page.locator('[data-epreset="cruise"]').click();await page.waitForTimeout(150);await page.locator('#elab').screenshot({path:`${dir}/lab-engage-cruise.png`});await page.locator('[data-epreset="tbm"]').click();await page.locator('#elab').screenshot({path:`${dir}/lab-engage-tbm.png`});
 // clock lab
 await page.locator('#klab').scrollIntoViewIfNeeded();await page.locator('[data-kpreset="dhahran"]').click();await page.waitForTimeout(150);let k=await page.evaluate(()=>window.patriot.labs.clock());const g=gateShift(CLOCK_PRESETS.dhahran[0]);
 assert.equal(await page.locator('#k-shift').textContent(),`${fmt(g.shift,0)} m`);assert.ok(k.lost);await page.locator('#klab').screenshot({path:`${dir}/lab-clock-100h.png`});
 await page.locator('[data-kpreset="israel"]').click();k=await page.evaluate(()=>window.patriot.labs.clock());assert.equal(await page.locator('#k-frac').textContent(),'20%');assert.ok(!k.lost);
 await page.locator('[data-kpreset="patched"]').click();k=await page.evaluate(()=>window.patriot.labs.clock());assert.equal(k.shift,0);assert.ok(!k.lost);await page.locator('#klab').screenshot({path:`${dir}/lab-clock-patched.png`});
 checks.push(`labs: late reaction intercepts at ${fmt(ref.altKm,1)} km, 50 s fails; Dhahran preset ${fmt(g.shift,0)} m and lost, 8 h = 20 %, patch removes the drift — all from the pure model`);
 // scroll story
 const seen=[];for(let i=0;i<6;i++){await page.evaluate(i=>document.querySelectorAll('[data-step]')[i].scrollIntoView({block:'center'}),i);await page.waitForTimeout(900);const st=await page.evaluate(()=>window.patriotStory.state());seen.push(st.mode);assert.equal(st.step,i,`story step ${i}`);if(i===0||i===4)await page.screenshot({path:`${dir}/story-${i}.png`});}
 assert.deepEqual(seen,['battery','emplace','radar','missile','engage','dhahran']);
 await page.locator('[data-step="5"] button').click();await page.waitForTimeout(600);assert.equal((await S(page)).mode,'dhahran','story button opens the lab');checks.push('six-step scroll story; step buttons jump into the lab');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.patriot.set('launcher',.45));await page.waitForTimeout(300);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['battery',.05],['emplace',.9],['launcher',.45],['radar',.4],['missile',.4],['engage',.34],['engage',.97],['dhahran',.7],['compare',.5]]){await page.evaluate(([m,p])=>window.patriot.set(m,p),[m,p]);await page.waitForTimeout(380);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot(page,`mobile-${m}-${p}`);}
 await page.evaluate(()=>{window.patriot.set('battery',.05);scrollTo(0,0);});await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all eight modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/patriot.html')).href+'?lang=zh-CN',{timeout:90000});await file.waitForFunction(()=>window.patriot,{timeout:90000});assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="engage"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await shot(file,'offline-reduced');checks.push('offline export; reduced motion static until the user plays');
 await file.goto(pathToFileURL(path.resolve('dist/exports/patriot.html')).href+'?lang=en',{timeout:90000});await file.waitForFunction(()=>window.patriot);assert.match(await file.locator('h1').textContent(),/Patriot/);
 await file.evaluate(()=>document.querySelector('.stage-wrap').scrollIntoView());await file.waitForTimeout(400);await shot(file,'english');
 for(const [m,p] of [['emplace',.9],['launcher',.7],['missile',.4],['engage',.34],['engage',.97],['dhahran',.7],['compare',.5]]){await file.evaluate(([m,p])=>window.patriot.set(m,p),[m,p]);await file.waitForTimeout(350);await shot(file,`english-${m}-${p}`);
   assert.equal(await file.evaluate(()=>/[一-鿿]/.test(document.querySelector('.stage-wrap').innerText)),false,`English ${m} view has no Chinese left`);}
 assert.equal(await file.evaluate(()=>/[一-鿿]/.test(document.querySelector('main').innerText.replace(/简体中文/g,''))),false,'English page has no Chinese left');checks.push('English page fully translated, including live labels and readouts');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="patriot"]').click();await file.waitForFunction(()=>window.patriot,{timeout:90000});assert.match(await file.title(),/爱国者.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForLoadState('load');assert.equal(await file.locator('.case-card').count(),cardCount);checks.push('offline portfolio → Patriot → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
