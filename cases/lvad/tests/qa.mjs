import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sample,operating,circulation,maglev,HQ_PRESETS,HEART_PRESETS,PUBLIC,RUN,PUMP_KEYS,EXT_KEYS} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/lvad/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.lvad.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const shot=(page,name)=>page.locator('.stage-wrap').screenshot({path:`${dir}/${name}.png`});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',checks.length,e.stack.slice(0,700));});page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/lvad/index.html')).href+'?lang=zh-CN',{timeout:90000});await page.waitForFunction(()=>window.lvad,{timeout:90000});
 await page.locator('.stage-wrap').scrollIntoViewIfNeeded();await page.waitForTimeout(800);await shot(page,'implant');await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);assert.ok(initial.render.calls<600,`draw calls ${initial.render.calls}`);
 // the bench pump is built at its published envelope: 50.3 mm across, 55.8 mm tall with the inflow cannula
 await page.evaluate(()=>window.lvad.set('pump',0));await page.waitForTimeout(200);const b=await page.evaluate(()=>window.lvad.bounds('bench'));
 const h=(b.max[1]-b.min[1])*1000;assert.ok(h>PUBLIC.pumpH-1,`pump height incl. cannula ≥ ${h} mm`);checks.push(`scene built (${initial.render.calls} draw calls); bench pump ${h.toFixed(0)} mm tall incl. graft stub and driveline`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.lvad.captureCover());assert.equal(c.width,3840);await writeFile('cases/lvad/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 for(const view of ['front','side','top','rear']){await page.evaluate(v=>window.lvad.view(v),view);await page.waitForTimeout(200);await shot(page,`view-${view}`);}
 const run=circulation().stats;
 for(const [mode,p] of [['implant',.05],['implant',.2],['implant',.4],['implant',.56],['implant',.74],['implant',.95],['pump',0],['pump',.4],['pump',.75],['pump',.95],['flow',.05],['flow',.4],['flow',.6],['flow',.95],
   ['maglev',.1],['maglev',.4],['maglev',.6],['maglev',.95],['pulse',.1],['pulse',.27],['pulse',.31],['pulse',.6],['system',.1],['system',.5],['system',.95],['compare',.15],['compare',.5],['compare',1]]){
   await page.evaluate(([m,p])=>window.lvad.set(m,p),[mode,p]);await page.waitForTimeout(300);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await shot(page,`${mode}-${p}`);const rows=s.readout,m=sample(mode,p);
   if(mode==='implant'){assert.equal(s.state,`${fmt(run.Q,1)} L/min`,'flow readout = heart + pump model');assert.equal(rows[2],`${fmt(run.P,1)} W`);}
   if(mode==='pump'&&p===.75)assert.equal(s.labels.length,PUMP_KEYS.length,'eight pump labels');
   if(mode==='pump'&&p===.95)assert.ok(s.labels.length>=4,'cut-view labels');
   if(mode==='maglev'){assert.equal(rows[1],`${fmt(m.x,3)} mm`,'offset = maglev model');assert.ok(s.trace,'trace panel shown');}
   if(mode==='pulse'){assert.equal(s.state,`${Math.round(m.c.rpm).toLocaleString()} rpm`,'speed = artificial-pulse programme');assert.equal(rows[1],`${fmt(m.c.q,1)} L/min`);assert.ok(s.trace);}
   if(mode==='system')assert.equal(rows[1],m.connected[1]?'两块':'一块');
   if(mode==='compare'&&p===1)assert.ok(s.labels.length>=5);}
 checks.push(`seven modes at representative stages; flow ${fmt(run.Q,1)} L/min and ${fmt(run.P,1)} W, maglev offset, artificial-pulse speed and battery state match the pure model`);
 // cut and picking
 await page.evaluate(()=>{window.lvad.set('pump',.75);window.lvad.cut(true);});await page.waitForTimeout(250);assert.equal((await S(page)).cut,true);await shot(page,'pump-cut');await page.evaluate(()=>window.lvad.cut(false));
 for(const key of [...PUMP_KEYS,...EXT_KEYS]){await page.locator(`[data-system="${key}"]`).click();await page.waitForTimeout(80);const st=await S(page);assert.equal(st.selected,key);assert.equal(st.mode,PUMP_KEYS.includes(key)?'pump':'system');}
 await page.evaluate(()=>window.lvad.set('pump',0));await page.waitForTimeout(300);
 const at=await page.evaluate(()=>window.lvad.project(window.lvad.benchWorld([0,30,0])));await page.mouse.click(at[0],at[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'cover','click on the top picks the cover');
 checks.push('eleven parts selectable; focus opens the right view; half-section; scene picking');
 await page.locator('[data-mode="pulse"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 // H-Q lab
 await page.locator('#hlab').scrollIntoViewIfNeeded();await page.locator('[data-hpreset="hyper"]').click();await page.waitForTimeout(150);
 let hq=await page.evaluate(()=>window.lvad.labs.hq());const [r,map,lvp]=HQ_PRESETS.hyper,o=operating(r,{map,lvp});assert.equal(hq.Q,o.Q);assert.equal(await page.locator('#h-q').textContent(),`${fmt(o.Q,1)} L/min`);assert.equal(await page.locator('#h-warn').getAttribute('data-kind'),'warn');
 await page.locator('#hlab').screenshot({path:`${dir}/lab-hq-hyper.png`});await page.locator('[data-hpreset="off"]').click();hq=await page.evaluate(()=>window.lvad.labs.hq());assert.ok(hq.back,'3,000 rpm at MAP 90 flows backwards');await page.locator('[data-hpreset="typical"]').click();
 // heart + pump lab
 await page.locator('#clab').scrollIntoViewIfNeeded();await page.locator('[data-cpreset="dry"]').click();await page.waitForTimeout(200);
 let c=await page.evaluate(()=>window.lvad.labs.heart());assert.ok(c.suck,'suction shown');await page.locator('#clab').screenshot({path:`${dir}/lab-heart-suction.png`});
 await page.locator('[data-cpreset="nopulse"]').click();c=await page.evaluate(()=>window.lvad.labs.heart());const np=circulation({pulse:false}).stats;assert.equal(await page.locator('#c-pp').textContent(),`${Math.round(np.pp)} mmHg`);
 await page.locator('[data-cpreset="run"]').click();await page.locator('#clab').screenshot({path:`${dir}/lab-heart-run.png`});
 checks.push(`labs: hypertension → ${fmt(o.Q,1)} L/min, 3,000 rpm backflow; high speed + low volume → suction; pulse pressure without the pulse ${Math.round(np.pp)} mmHg, all from the pure model`);
 // scroll story
 const seen=[];for(let i=0;i<6;i++){await page.evaluate(i=>document.querySelectorAll('[data-step]')[i].scrollIntoView({block:'center'}),i);await page.waitForTimeout(700);const st=await page.evaluate(()=>window.lvadStory.state());seen.push(st.mode);assert.equal(st.step,i,`story step ${i}`);if(i===0||i===4)await page.screenshot({path:`${dir}/story-${i}.png`});}
 assert.deepEqual(seen,['implant','pump','flow','maglev','pulse','system']);
 await page.locator('[data-step="3"] button').click();await page.waitForTimeout(500);assert.equal((await S(page)).mode,'maglev','story button opens the lab');checks.push('six-step scroll story; step buttons jump into the lab');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.lvad.set('pump',.75));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['implant',.05],['pump',.75],['flow',.6],['maglev',.6],['pulse',.3],['system',.5],['compare',.5]]){await page.evaluate(([m,p])=>window.lvad.set(m,p),[m,p]);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot(page,`mobile-${m}`);}
 await page.evaluate(()=>{window.lvad.set('implant',.05);scrollTo(0,0);});await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all seven modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/lvad.html')).href+'?lang=zh-CN',{timeout:90000});await file.waitForFunction(()=>window.lvad,{timeout:90000});assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="pump"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await shot(file,'offline-reduced');checks.push('offline export; reduced motion static until the user plays');
 await file.goto(pathToFileURL(path.resolve('dist/exports/lvad.html')).href+'?lang=en',{timeout:90000});await file.waitForFunction(()=>window.lvad);assert.match(await file.locator('h1').textContent(),/LVAD/);
 await file.evaluate(()=>document.querySelector('.stage-wrap').scrollIntoView());await file.waitForTimeout(400);await shot(file,'english');
 for(const [m,p] of [['pump',.75],['pulse',.3],['system',.5],['maglev',.6]]){await file.evaluate(([m,p])=>window.lvad.set(m,p),[m,p]);await file.waitForTimeout(300);await shot(file,`english-${m}`);
   assert.equal(await file.evaluate(()=>/[一-鿿]/.test(document.querySelector('.stage-wrap').innerText)),false,`English ${m} view has no Chinese left`);}
 assert.equal(await file.evaluate(()=>/[一-鿿]/.test(document.querySelector('main').innerText.replace(/简体中文/g,''))),false,'English page has no Chinese left');checks.push('English page fully translated, including live labels and readouts');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="lvad"]').click();await file.waitForFunction(()=>window.lvad,{timeout:90000});assert.match(await file.title(),/LVAD.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForLoadState('load');assert.equal(await file.locator('.case-card').count(),cardCount);checks.push('offline portfolio → LVAD → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
