import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PUBLIC,SHIP,LV,ISLAND,AIRCRAFT,DEFAULT_PARAMS,emalsLaunch,aagTrap,power,acMass} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/ford-carrier/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.fordCarrier.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const dd=(page,i)=>page.locator('#readout-rows dd').nth(i).innerText();
const slide=async(page,id,v)=>{await page.locator(id).fill(String(v));await page.locator(id).dispatchEvent('input');await page.waitForTimeout(150);};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/ford-carrier/index.html')).href+'?lang=zh-CN',{timeout:90000});await page.waitForFunction(()=>window.fordCarrier,{timeout:90000});
 await page.waitForTimeout(800);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior.png`});await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page),st=initial.stats;
 assert.equal(st.stators,4*46,'4 catapults × 46 stator segments');assert.equal(st.alternators,16,'4 disk alternators per catapult');assert.equal(st.wires,PUBLIC.wires);assert.equal(st.elevators,PUBLIC.elevators);assert.equal(st.awe,PUBLIC.awe);assert.equal(st.props,PUBLIC.shafts);assert.equal(st.dbr,6,'six radar arrays');
 assert.ok(st.parts>1000,`modelled parts ${st.parts}`);assert.ok(initial.render.calls<900,`draw calls ${initial.render.calls}`);assert.equal(initial.sea,true,'at sea');
 const b=await page.evaluate(()=>window.fordCarrier.bounds()),size=[0,1,2].map(i=>b.max[i]-b.min[i]);
 assert.ok(Math.abs(size[0]-PUBLIC.length)<.5,`length ${size[0]}`);assert.ok(Math.abs(size[2]-PUBLIC.beamDeck)<.8,`deck width ${size[2]}`);assert.ok(Math.abs(b.max[1]-b.min[1]-PUBLIC.height)<.5,`keel to masthead ${b.max[1]-b.min[1]}`);
 checks.push(`ship ${size[0].toFixed(1)} × ${size[2].toFixed(1)} × ${(b.max[1]-b.min[1]).toFixed(1)} m; ${st.parts} parts, ${st.aircraft+st.hangarAircraft} parked aircraft, ${initial.render.calls} draw calls`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.fordCarrier.captureCover());assert.equal(c.width,3840);await writeFile('cases/ford-carrier/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 for(const view of ['front','side','top','back']){await page.evaluate(v=>window.fordCarrier.view(v),view);await page.waitForTimeout(250);await page.locator('.stage-wrap').screenshot({path:`${dir}/view-${view}.png`});}
 // section: the starboard half is removed and picking ignores it
 await page.evaluate(()=>{window.fordCarrier.set('exterior',0);window.fordCarrier.view('side');window.fordCarrier.section(true);});await page.waitForTimeout(300);assert.equal((await S(page)).section,true);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior-section.png`});
 const hp=await page.evaluate(()=>window.fordCarrier.project([10,12,0]));const hits=await page.evaluate(([x,y])=>window.fordCarrier.pick(x,y),hp);assert.ok(hits.length&&hits.every(h=>h.point[2]<=.41),'section hides the starboard half from picking');
 await page.evaluate(()=>window.fordCarrier.section(false));checks.push('four preset views; centreline section and cut-aware picking');
 const stages=[['exterior',.5],['exterior',.9],['explode',.3],['explode',.6],['explode',1],['section',.1],['section',.3],['section',.5],['section',.7],['section',.95],['emals',.15],['emals',.25],['emals',.45],['emals',.8],['aag',.2],['aag',.45],['aag',.6],['aag',.95],['deck',.05],['deck',.2],['deck',.4],['deck',.7],['deck',.92],['power',.1],['power',.5],['power',.9],['compare',.2],['compare',.5],['compare',.9]];
 for(const [mode,p] of stages){
   await page.evaluate(([m,p])=>window.fordCarrier.set(m,p),[mode,p]);await page.waitForTimeout(350);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await page.locator('.stage-wrap').screenshot({path:`${dir}/${mode}-${p}.png`});
   if(mode==='explode'&&p===1)assert.equal(s.labels.length,10,'ten exploded labels visible');
   if(mode==='section'||mode==='power'){assert.equal(s.section,true);assert.equal(s.sea,false,'interior views hide the sea');}
   if(mode==='emals'){const L=emalsLaunch(DEFAULT_PARAMS);assert.equal(await dd(page,1),`${fmt(L.g,2)} g`,'launch g = model');assert.equal(await dd(page,4),`${fmt(L.draw,1)} MJ`,'energy drawn = model');assert.ok(s.aircraft.some(a=>a.type==='fa18e'));
     if(p===.8)assert.equal(await dd(page,5),`${fmt(s.pose.emals.rpm,0)} rpm`,'rotor rpm = model');}
   if(mode==='aag'){const A=aagTrap(DEFAULT_PARAMS);assert.equal(await dd(page,1),`${fmt(A.g,2)} g`,'trap g = model');assert.equal(await dd(page,4),`${fmt(A.ke,1)} MJ`);if(p===.95)assert.ok(s.labels.some(l=>/2 号拦阻索/.test(l)));}
   if(mode==='deck'&&p===.92)assert.equal(await dd(page,1),'8 架','all eight launched');
   if(mode==='power'){const W=power(30);assert.equal(await dd(page,0),`${fmt(W.shaft,0)} MW`,'shaft power = model');}
   if(mode==='compare'&&p===.9)assert.ok(s.labels.some(l=>/尼米兹/.test(l))&&s.labels.some(l=>/升降机 3 部/.test(l)),'comparison labelled');
 }
 checks.push(`${stages.length} stages across eight modes; launch, trap, deck-cycle and power readouts match the pure model`);
 // controls drive the model
 await page.evaluate(()=>window.fordCarrier.set('emals',.8));await page.locator('[data-ac="e2d"]').click();await slide(page,'#load',40);await slide(page,'#wod',10);
 let s=await S(page);assert.deepEqual({ac:s.params.ac,load:s.params.load,wod:s.params.wod},{ac:'e2d',load:.4,wod:10});
 let L=emalsLaunch({...DEFAULT_PARAMS,ac:'e2d',load:.4,wod:10});assert.equal(await dd(page,0),`${fmt(L.endKn,0)} kn`,'E-2D end speed = model');assert.equal(await dd(page,2),`${fmt(L.t,2)} s`);assert.ok(s.aircraft.some(a=>a.type==='e2d'),'E-2D on the catapult');
 assert.equal(await page.locator('#load-value').innerText(),fmt(acMass({ac:'e2d',load:.4})/1000,1));await page.locator('.stage-wrap').screenshot({path:`${dir}/emals-e2d.png`});
 await page.evaluate(()=>window.fordCarrier.set('aag',.95));await page.locator('[data-ac="f35c"]').click();await slide(page,'#load',100);
 const A=aagTrap({...DEFAULT_PARAMS,ac:'f35c',load:1,wod:10});assert.equal(await dd(page,0),`${fmt(A.engKn,0)} kn`,'F-35C engagement speed = model');assert.equal(await page.locator('#load-label').innerText(),'着舰重量');await page.locator('.stage-wrap').screenshot({path:`${dir}/aag-f35c.png`});
 await page.evaluate(()=>window.fordCarrier.set('power',.9));await slide(page,'#spd',15);assert.equal(await dd(page,0),`${fmt(power(15).shaft,0)} MW`,'half speed, an eighth of the power');
 await page.evaluate(()=>window.fordCarrier.params({ac:'fa18e',load:.85,wod:25,speed:30}));checks.push('aircraft, weight, wind-over-deck and speed controls drive the launch, trap and power models');
 for(const key of ['hull','deck','island','emals','aag','elevators','hangar','reactor','defense','airwing']){await page.locator(`[data-system="${key}"]`).click();assert.equal((await S(page)).selected,key);}
 await page.locator('#focus').click();await page.waitForTimeout(300);const f=await S(page);assert.equal(f.mode,'explode');assert.equal(f.progress,1);checks.push('ten systems selectable; focus opens the exploded view');
 await page.evaluate(()=>{window.fordCarrier.set('exterior',.05);window.fordCarrier.view('side');});await page.waitForTimeout(300);
 const ip=await page.evaluate(()=>window.fordCarrier.project([-72,24,35.2]));await page.mouse.click(ip[0],ip[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'island','click on the island selects it');checks.push('scene picking');
 await page.locator('[data-mode="deck"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.locator('[data-mode="explode"]').click();await page.waitForTimeout(200);
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.fordCarrier.set('section',.95));await page.waitForTimeout(300);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['exterior',.05],['explode',1],['section',.95],['emals',.3],['aag',.6],['deck',.3],['power',.9],['compare',.9]]){await page.evaluate(([m,p])=>window.fordCarrier.set(m,p),[m,p]);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`no overflow in ${m}`);await page.locator('.stage-wrap').screenshot({path:`${dir}/mobile-${m}.png`});}
 await page.evaluate(()=>window.fordCarrier.set('exterior',.05));await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all eight modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/ford-carrier.html')).href+'?lang=zh-CN',{timeout:90000});await file.waitForFunction(()=>window.fordCarrier,{timeout:90000});assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="emals"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await file.locator('.stage-wrap').screenshot({path:`${dir}/offline-reduced.png`});checks.push('offline export; reduced motion static until user plays');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="ford-carrier"]').click();await file.waitForFunction(()=>window.fordCarrier,{timeout:90000});assert.match(await file.title(),/福特号.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForFunction(n=>document.querySelectorAll('.case-card').length===n,cardCount,{timeout:10000});checks.push('offline portfolio → Ford carrier → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
