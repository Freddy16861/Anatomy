import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PUBLIC,PARAMS,MIL,thrust,pitchMoments,crossover,loadMass,STORES,maxMach,rcsDb,sigma} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/f22-raptor/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.f22.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const dd=(page,i)=>page.locator('#readout-rows dd').nth(i).innerText();
const slide=async(page,id,v)=>{await page.locator(id).fill(String(v));await page.locator(id).dispatchEvent('input');await page.waitForTimeout(150);};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/f22-raptor/index.html')).href+'?lang=zh-CN',{timeout:120000});await page.waitForFunction(()=>window.f22,{timeout:120000});
 await page.waitForTimeout(800);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior.png`});await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page),st=initial.stats;
 assert.equal(st.systems,11,'eleven systems');assert.equal(st.fanStages,2*PUBLIC.fanStages,'3 fan stages per engine');assert.equal(st.hpcStages,2*PUBLIC.hpcStages,'6 HPC stages per engine');assert.equal(st.turbines,4,'1 HP + 1 LP turbine per engine');
 assert.ok(st.trModules>=PUBLIC.trModulesLow&&st.trModules<=PUBLIC.trModulesHigh,`T/R modules ${st.trModules} within the public 1500–2000`);assert.equal(st.gunBarrels,6,'M61A2 six barrels');assert.equal(st.stores,22,'every load-out modelled (6 + 4 + 10 + 2)');
 assert.ok(st.parts>3000,`modelled parts ${st.parts}`);assert.ok(initial.render.calls<700,`draw calls ${initial.render.calls}`);assert.equal(initial.sky,true,'in flight above the clouds');
 // size with gear down (explode at rest): length, span, height against the public figures
 await page.evaluate(()=>window.f22.set('explode',0));await page.waitForTimeout(200);
 const b=await page.evaluate(()=>window.f22.bounds()),size=[0,1,2].map(i=>b.max[i]-b.min[i]);
 assert.ok(Math.abs(size[0]-PUBLIC.length)<.06,`length ${size[0]}`);assert.ok(Math.abs(size[2]-PUBLIC.span)<.06,`span ${size[2]}`);assert.ok(Math.abs(size[1]-PUBLIC.height)<.08,`height ${size[1]}`);
 checks.push(`aircraft ${size[0].toFixed(2)} × ${size[2].toFixed(2)} × ${size[1].toFixed(2)} m with gear down; ${st.parts} parts, ${st.trModules} radar modules, ${initial.render.calls} draw calls`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.f22.captureCover());assert.equal(c.width,3840);await writeFile('cases/f22-raptor/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 await page.evaluate(()=>window.f22.set('exterior',.05));
 for(const view of ['front','side','top','bottom','back']){await page.evaluate(v=>window.f22.view(v),view);await page.waitForTimeout(300);await page.locator('.stage-wrap').screenshot({path:`${dir}/view-${view}.png`});}
 // section: the starboard side beyond the engine axis is removed and picking ignores it
 await page.evaluate(()=>{window.f22.set('exterior',0);window.f22.view('side');window.f22.section(true);});await page.waitForTimeout(300);assert.equal((await S(page)).section,true);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior-section.png`});
 const hp=await page.evaluate(()=>window.f22.project([-4.5,0,1.5]));const hits=await page.evaluate(([x,y])=>window.f22.pick(x,y),hp);assert.ok(hits.every(h=>h.point[2]<=.73),'section hides the starboard side from picking');
 await page.evaluate(()=>window.f22.section(false));checks.push('five preset views; engine-axis section and cut-aware picking');
 const stages=[['exterior',.5],['exterior',.9],['explode',.3],['explode',.6],['explode',1],['section',.1],['section',.3],['section',.5],['section',.75],['section',.95],['engine',.1],['engine',.4],['engine',.75],['vector',.1],['vector',.3],['vector',.45],['vector',.65],['vector',.9],['weapons',.05],['weapons',.12],['weapons',.2],['weapons',.35],['weapons',.55],['weapons',.62],['weapons',.95],['stealth',.1],['stealth',.3],['stealth',.5],['stealth',.7],['stealth',.95],['compare',.2],['compare',.5],['compare',.9]];
 for(const [mode,p] of stages){
   await page.evaluate(([m,p])=>window.f22.set(m,p),[mode,p]);await page.waitForTimeout(350);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await page.locator('.stage-wrap').screenshot({path:`${dir}/${mode}-${p}.png`});
   if(mode==='explode'&&p===1)assert.equal(s.labels.length,11,'eleven exploded labels visible');
   if(mode==='section'||mode==='engine')assert.equal(s.section,true);
   if(['section','engine','explode','stealth','compare'].includes(mode))assert.equal(s.sky,false,'studio or rig background');
   if(mode==='engine'){assert.equal(s.flow,true,'gas-path particles shown');const T=thrust(PARAMS.throttle,PARAMS.mach,PARAMS.alt);assert.equal(await page.locator('#state-value').innerText(),`${fmt(T/1000,0)} kN`,'thrust = model');assert.equal(await dd(page,6),`M ${fmt(maxMach(MIL,PARAMS.alt),2)}`,'supercruise = model');}
   if(mode==='vector'){assert.ok(Math.abs(s.nozzle[0]-s.pose.ctrl.noz)<.01&&Math.abs(s.nozzle[1]-s.pose.ctrl.noz)<.01,'both nozzles follow the model');assert.ok(Math.abs(s.pitch-s.pose.att.pitch)<.01,'pitch attitude = model');
     const P=pitchMoments(PARAMS.speed);assert.equal(await dd(page,1),`${fmt(P.tail/1000,0)} kN·m`,'tail moment = model');assert.equal(await dd(page,5),`${fmt(crossover(),0)} 节`,'crossover = model');}
   if(mode==='weapons'){assert.equal(await dd(page,1),`${fmt(loadMass('aa'),0)} kg`,'load mass = model');assert.equal(await dd(page,2),`${fmt(s.pose.bay.main*100,0)}%`,'main door = model');}
   if(mode==='stealth'){assert.equal(s.rig,true,'radar rig shown');assert.equal(await dd(page,2),`${fmt(s.pose.db,1)} dBsm`,'RCS readout = model');if(p===.95)assert.ok(s.pose.bayOpen>.99&&s.pose.db>rcsDb(s.pose.az,'f22',0),'open bays raise the RCS');}
   if(mode==='compare'){assert.equal(s.compare,true);if(p===.9)assert.ok(s.labels.some(l=>/F-35A/.test(l))&&s.labels.some(l=>/Su-57/.test(l))&&s.labels.some(l=>/歼-20/.test(l)),'comparison labelled');}
 }
 checks.push(`${stages.length} stages across eight modes; thrust, supercruise, pitch moments, nozzle angle, bay doors, load mass and RCS readouts match the pure model`);
 // controls drive the model
 await page.evaluate(()=>window.f22.set('engine',.3));await slide(page,'#throttle',100);await slide(page,'#mach',90);await slide(page,'#alt',60);
 let s=await S(page);assert.deepEqual({th:s.params.throttle,M:s.params.mach,h:s.params.alt},{th:1,M:.9,h:6000});assert.equal(await page.locator('#state-value').innerText(),`${fmt(thrust(1,.9,6000)/1000,0)} kN`,'afterburner thrust at M 0.9, 6 km = model');
 assert.match(await page.locator('#thr-value').innerText(),/加力 3 区/);await page.locator('.stage-wrap').screenshot({path:`${dir}/engine-ab.png`});
 await page.evaluate(()=>window.f22.set('vector',.4));await slide(page,'#spd',450);assert.equal(await dd(page,3),fmt(pitchMoments(450).ratio,2),'tails dominate at 450 kn');
 await page.evaluate(()=>window.f22.set('weapons',.2));await page.locator('[data-load="sdb"]').click();await page.waitForTimeout(200);s=await S(page);assert.equal(s.params.load,'sdb');assert.equal(await dd(page,1),`${fmt(loadMass('sdb'),0)} kg`);assert.equal(await dd(page,4),STORES.gbu39.title);await page.locator('.stage-wrap').screenshot({path:`${dir}/weapons-sdb.png`});
 await page.locator('[data-load="ag"]').click();await page.evaluate(()=>window.f22.set('weapons',.25));await page.waitForTimeout(200);await page.locator('.stage-wrap').screenshot({path:`${dir}/weapons-jdam.png`});
 await page.evaluate(()=>window.f22.set('stealth',.3));await page.locator('[data-rcs="f15"]').click();await page.waitForTimeout(200);s=await S(page);assert.equal(s.params.rcsType,'f15');assert.equal(await dd(page,2),`${fmt(rcsDb(s.pose.az,'f15',0),1)} dBsm`,'F-15C curve');await page.locator('.stage-wrap').screenshot({path:`${dir}/stealth-f15.png`});
 await page.locator('#bay-open').check();s=await S(page);assert.equal(s.params.bay,1);assert.ok(s.pose.bayOpen===1);
 await page.evaluate(()=>window.f22.params({...{throttle:.8,mach:1.5,alt:12200,speed:200,delta:20,load:'aa',bay:0,rcsType:'f22'}}));checks.push('throttle, Mach, altitude, airspeed, load-out, aircraft type and bay controls drive the model');
 for(const key of ['airframe','wing','tail','cockpit','radar','inlet','engine','nozzle','weapons','gear','fuel']){await page.locator(`[data-system="${key}"]`).click();assert.equal((await S(page)).selected,key);}
 await page.locator('#focus').click();await page.waitForTimeout(300);const f=await S(page);assert.equal(f.mode,'explode');assert.equal(f.progress,1);checks.push('eleven systems selectable; focus opens the exploded view');
 await page.evaluate(()=>{window.f22.set('exterior',.05);window.f22.view('side');});await page.waitForTimeout(300);
 const fp=await page.evaluate(()=>window.f22.project([-6.0,2.4,1.9]));await page.mouse.click(fp[0],fp[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'tail','click on the fin selects the tails');checks.push('scene picking');
 await page.locator('[data-mode="weapons"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.locator('[data-mode="explode"]').click();await page.waitForTimeout(200);
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.f22.set('section',.75));await page.waitForTimeout(300);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['exterior',.05],['explode',1],['section',.75],['engine',.75],['vector',.4],['weapons',.15],['stealth',.3],['compare',.9]]){await page.evaluate(([m,p])=>window.f22.set(m,p),[m,p]);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`no overflow in ${m}`);await page.locator('.stage-wrap').screenshot({path:`${dir}/mobile-${m}.png`});}
 await page.evaluate(()=>window.f22.set('exterior',.05));await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all eight modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/f22-raptor.html')).href+'?lang=zh-CN',{timeout:120000});await file.waitForFunction(()=>window.f22,{timeout:120000});assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="vector"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await file.locator('.stage-wrap').screenshot({path:`${dir}/offline-reduced.png`});checks.push('offline export; reduced motion static until user plays');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="f22-raptor"]').click();await file.waitForFunction(()=>window.f22,{timeout:120000});assert.match(await file.title(),/F-22.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForFunction(n=>document.querySelectorAll('.case-card').length===n,cardCount,{timeout:10000});checks.push('offline portfolio → F-22 → portfolio');
 // English page renders without untranslated leftovers in the main readouts
 const en=await browser.newContext({viewport:{width:1440,height:1000}}),ep=await en.newPage();ep.on('pageerror',e=>errors.push(e.message));await ep.goto(pathToFileURL(path.resolve('dist/cases/f22-raptor/index.html')).href+'?lang=en',{timeout:120000});await ep.waitForFunction(()=>window.f22,{timeout:120000});
 await ep.evaluate(()=>window.f22.set('engine',.3));await ep.waitForTimeout(300);const enText=await ep.locator('.lab').innerText();assert.ok(!/[一-鿿]/.test(enText.replace('简体中文','')),'English lab has no Chinese text');await ep.locator('.stage-wrap').screenshot({path:`${dir}/english-engine.png`});checks.push('English page: lab fully translated');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
