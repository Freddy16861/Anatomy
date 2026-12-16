import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sample,energyBook,timingLab,compressionLab,MACHINE_KEYS,PLASMA_KEYS,SITE_KEYS,MODES,CAP_COUNT,PUBLIC} from '../src/data.js';
import {COMPRESSION_PRESETS,ENERGY_PRESETS,TIMING_PRESETS} from '../src/labs.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
// QA_GPU=1 uses the real graphics card (much faster); the default software renderer works anywhere.
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:[...(process.env.QA_GPU?['--use-angle=d3d11']:['--enable-unsafe-swiftshader']),'--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/helion-polaris/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.helion.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const shot=(page,name)=>page.locator('.stage-wrap').screenshot({path:`${dir}/${name}.png`,timeout:90000});
const noCJK=(f,sel)=>f.evaluate(sel=>(document.querySelector(sel).innerText.replace(/简体中文/g,'').match(/.{0,12}[一-鿿].{0,12}/g)||[]),sel);
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();page.setDefaultTimeout(90000);
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',checks.length,e.stack.slice(0,700));});page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/helion-polaris/index.html')).href+'?lang=zh-CN');await page.waitForFunction(()=>window.helion);
 await page.locator('.stage-wrap').scrollIntoViewIfNeeded();await page.waitForTimeout(900);await shot(page,'machine');await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);assert.ok(initial.render.calls<900,`draw calls ${initial.render.calls}`);
 const b=await page.evaluate(()=>window.helion.bounds()),L=b.max[0]-b.min[0];assert.ok(Math.abs(L-PUBLIC.length)<1.2,`built machine length ${L}`);
 checks.push(`scene built (${initial.render.calls} draw calls); machine ${L.toFixed(1)} m long`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.helion.captureCover());assert.equal(c.width,3840);await writeFile('cases/helion-polaris/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 await page.evaluate(()=>window.helion.set('machine',.05));for(const view of ['front','side','top','rear']){await page.evaluate(v=>window.helion.view(v),view);await page.waitForTimeout(300);await shot(page,`view-${view}`);}
 for(const [mode,p] of [['machine',0],['machine',.3],['machine',.5],['machine',.7],['machine',.95],['explode',.4],['explode',1],['pulse',.05],['pulse',.12],['pulse',.28],['pulse',.42],['pulse',.55],['pulse',.7],['pulse',.85],['pulse',.97],
   ['frc',.1],['frc',.35],['frc',.55],['frc',.75],['frc',.95],['fuel',.1],['fuel',.25],['fuel',.5],['fuel',.9],['recover',.02],['recover',.3],['recover',.6],['recover',.8],['recover',1],['site',0],['site',.4],['site',.65],['site',.95],['compare',.1],['compare',.9]]){
   await page.evaluate(([m,p])=>window.helion.set(m,p),[mode,p]);await page.waitForTimeout(320);const s=await S(page),m=sample(mode,p,s.params);assert.equal(s.mode,mode);assert.equal(s.progress,p);assert.equal(s.phase,m.phase,'caption = model');
   await shot(page,`${mode}-${p}`);const rows=s.readout;
   if(mode==='pulse'){assert.equal(rows[1],`${fmt(m.plasma.B,1)} T`,'field readout = model');assert.equal(rows[2],`${fmt(m.plasma.Ti,2)} keV`);assert.ok(s.plasma&&s.trace&&s.cutZ===0,'plasma, curves and section shown');}
   if(mode==='recover'){assert.equal(rows[0],`${fmt(m.energy.bank,1)} MJ`,'bank readout = model');assert.ok(s.trace);}
   if(mode==='site')assert.ok(s.state.startsWith(CAP_COUNT.toLocaleString()));
   if(mode==='explode'&&p===1)assert.ok(s.labels.length>=6&&s.endX>2,'parts apart and labelled');
   if(mode==='compare'&&p===.1)assert.ok(s.labels.length>=4,'line-up labelled');}
 checks.push('eight modes at 35 stages; field, temperature and bank readouts match the pure model');
 await page.evaluate(()=>window.helion.set('pulse',.97));for(const f of ['dd','d3he','dt']){await page.locator(`[data-fuel="${f}"]`).click();await page.waitForTimeout(150);const s=await S(page);assert.equal(s.params.fuel,f);assert.match(s.readout[5],f==='dt'?/kJ · D-T/:/ J · D-/);}
 await page.evaluate(()=>window.helion.set('recover',1));const bank={};for(const e of ['0.85','0.99','0.95']){await page.locator(`[data-eta="${e}"]`).click();await page.waitForTimeout(150);bank[e]=parseFloat((await S(page)).readout[0]);}assert.ok(bank['0.85']<bank['0.95']&&bank['0.95']<bank['0.99'],'better recovery returns more');
 checks.push('fuel and recovery switches change yield and returned energy');
 await page.evaluate(()=>{window.helion.set('machine',.05);window.helion.cut(true);});await page.waitForTimeout(300);assert.equal((await S(page)).cutZ,0);await shot(page,'machine-cut');await page.evaluate(()=>{window.helion.set('explode',1);});await page.waitForTimeout(300);await shot(page,'explode-cut');await page.evaluate(()=>window.helion.cut(false));
 for(const key of [...MACHINE_KEYS,...PLASMA_KEYS,...SITE_KEYS]){await page.locator(`[data-system="${key}"]`).click();await page.waitForTimeout(250);const st=await S(page);assert.equal(st.selected,key);await shot(page,`part-${key}`);}
 await page.evaluate(()=>window.helion.set('machine',.05));await page.waitForTimeout(400);const at=await page.evaluate(()=>{const v=window.helion.world.machine.anchor('end');return window.helion.project(v.toArray());});const hit=await page.evaluate(([x,y])=>window.helion.pick(x,y+18),at);assert.ok(MACHINE_KEYS.includes(hit),`picking near the end chamber gives a machine part (${hit})`);
 checks.push('twelve parts selectable; section cut; scene picking');
 await page.locator('[data-mode="pulse"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(700);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);await page.keyboard.press(' ');assert.equal((await S(page)).playing,true);await page.keyboard.press('Escape');assert.equal((await S(page)).playing,false);checks.push('playback, pause, slider and keyboard');
 await page.evaluate(()=>window.helion.set('machine',.05));await page.waitForTimeout(300);const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.4,box.y+box.height*.75);await page.mouse.down();await page.mouse.move(box.x+box.width*.6,box.y+box.height*.8,{steps:12});await page.mouse.up();await page.waitForTimeout(500);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 // labs against the pure model
 const near=(a,b,m)=>assert.ok(Math.abs(a-b)<=Math.abs(b)*.02+1e-9,`${m}: ${a} vs ${b}`);
 for(const [k,[B,v,tau,fuel]] of Object.entries(COMPRESSION_PRESETS)){await page.locator(`[data-cpreset="${k}"]`).click();const s=await page.evaluate(()=>window.helion.labs.compression());near(s.fusMJ,compressionLab({B,v,tau,fuel,equil:true}).fusMJ,`compression ${k}`);if(k!=='dd')await page.locator('#clab').screenshot({path:`${dir}/lab-compression-${k}.png`});}
 for(const [k,[eta,fus,hz,fuel]] of Object.entries(ENERGY_PRESETS)){await page.locator(`[data-bpreset="${k}"]`).click();const s=await page.evaluate(()=>window.helion.labs.energy()),r=energyBook({eta,fus,hz,fuel});assert.ok(Math.abs(s.net-r.net)<.05,`energy ${k}`);await page.locator('#blab').screenshot({path:`${dir}/lab-energy-${k}.png`});}
 for(const [k,[dt,v]] of Object.entries(TIMING_PRESETS)){await page.locator(`[data-tpreset="${k}"]`).click();const s=await page.evaluate(()=>window.helion.labs.timing());near(s.shiftMm,timingLab({dtNs:dt,v}).shiftMm,`timing ${k}`);await page.locator('#tlab').screenshot({path:`${dir}/lab-timing-${k}.png`});}
 assert.equal(await page.locator('#t-note').getAttribute('data-kind'),'warn');checks.push('three labs: every preset matches the pure model');
 const seen=[];for(let i=0;i<6;i++){await page.evaluate(i=>document.querySelectorAll('[data-step]')[i].scrollIntoView({block:'center'}),i);await page.waitForFunction(i=>window.helionStory.state().step===i,i);await page.waitForTimeout(900);const st=await page.evaluate(()=>window.helionStory.state());seen.push(st.mode);await page.screenshot({path:`${dir}/story-${i}.png`});}
 assert.deepEqual(seen,['machine','pulse','pulse','pulse','recover','site']);
 await page.locator('[data-step="5"] button').click();await page.waitForTimeout(600);assert.equal((await S(page)).mode,'site');checks.push('six-step scroll story; step buttons jump into the studio');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.helion.set('machine',.05));await page.waitForTimeout(300);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['machine',.05],['explode',1],['pulse',.28],['pulse',.7],['frc',.1],['fuel',.5],['recover',.6],['site',.4],['compare',.1]]){await page.evaluate(([m,p])=>window.helion.set(m,p),[m,p]);await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${m} overflow`);await shot(page,`mobile-${m}-${p}`);}
 await page.evaluate(()=>{window.helion.set('machine',.05);scrollTo(0,0);});await page.waitForTimeout(300);await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all eight modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.setDefaultTimeout(90000);file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/helion-polaris.html')).href+'?lang=zh-CN');await file.waitForFunction(()=>window.helion);assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="pulse"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();checks.push('offline export; reduced motion static until the user plays');
 await file.goto(pathToFileURL(path.resolve('dist/exports/helion-polaris.html')).href+'?lang=en');await file.waitForFunction(()=>window.helion);assert.match(await file.locator('h1').textContent(),/Polaris/);await file.evaluate(()=>document.querySelector('.stage-wrap').scrollIntoView());
 for(const m of Object.keys(MODES))for(const p of [.08,.55,.95]){await file.evaluate(([m,p])=>window.helion.set(m,p),[m,p]);await file.waitForTimeout(300);if(p===.55)await shot(file,`english-${m}`);assert.deepEqual(await noCJK(file,'.stage-wrap'),[],`English ${m} view has no Chinese left`);}
 for(const k of Object.keys(COMPRESSION_PRESETS)){await file.locator(`[data-cpreset="${k}"]`).click();}for(const a of ['clab','blab','tlab'])await file.locator('#'+a).screenshot({path:`${dir}/english-${a}.png`});
 assert.deepEqual(await noCJK(file,'main'),[],'English page has no Chinese left');await file.screenshot({path:`${dir}/english-full.png`,fullPage:true});checks.push('English page fully translated, including live labels and readouts');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="helion-polaris"]').click();await file.waitForFunction(()=>window.helion);assert.match(await file.title(),/Helion Polaris.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForLoadState('load');assert.equal(await file.locator('.case-card').count(),cardCount);checks.push('offline portfolio → Helion → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
