import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sample,teleop,retraction,insufflate,PUBLIC,DEVICES,SYSTEM_KEYS} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/davinci-5/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.davinci5.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const shot=(page,name)=>page.locator('.stage-wrap').screenshot({path:`${dir}/${name}.png`});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/davinci-5/index.html')).href+'?lang=zh-CN',{timeout:90000});await page.waitForFunction(()=>window.davinci5,{timeout:90000});
 await page.waitForTimeout(800);await shot(page,'or');await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page);assert.ok(initial.render.calls>20&&initial.render.calls<700,`draw calls ${initial.render.calls}`);
 // the patient cart is built at the readiness-guide size: about 1.04 m wide stowed, 1.82–2.50 m tall
 await page.evaluate(()=>window.davinci5.set('cart',0));const cb=await page.evaluate(()=>window.davinci5.bounds('cart'));const H=cb.max[1]-cb.min[1],Wd=cb.max[0]-cb.min[0];
 assert.ok(H>PUBLIC.cart.hMin&&H<PUBLIC.cart.hMax,`cart height ${H}`);assert.ok(Wd>.7&&Wd<1.1,`cart width ${Wd}`);
 await page.evaluate(()=>window.davinci5.set('console',0));const kb=await page.evaluate(()=>window.davinci5.bounds('console'));
 checks.push(`scene built (${initial.render.calls} draw calls); cart ${H.toFixed(2)} m tall × ${Wd.toFixed(2)} m wide`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.davinci5.captureCover());assert.equal(c.width,3840);await writeFile('cases/davinci-5/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 await page.evaluate(()=>window.davinci5.set('cart',.6));for(const view of ['front','side','top','rear']){await page.evaluate(v=>window.davinci5.view(v),view);await page.waitForTimeout(200);await shot(page,`view-${view}`);}
 const TL=teleop(),TL1=teleop({filter:false,scale:1});
 for(const [mode,p] of [['or',.05],['or',.3],['or',.5],['or',.66],['or',.9],['cart',0],['cart',.5],['cart',1],['rcm',.1],['rcm',.3],['rcm',.5],['rcm',.9],['wrist',.1],['wrist',.28],['wrist',.4],['wrist',.55],['wrist',.72],['wrist',.9],['console',.1],['console',.3],['console',.5],['console',.7],['console',.9],['surgery',.05],['surgery',.2],['surgery',.33],['surgery',.5],['surgery',.7],['surgery',.92],['compare',.2],['compare',1]]){
   await page.evaluate(([m,p])=>window.davinci5.set(m,p),[mode,p]);await page.waitForTimeout(300);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await shot(page,`${mode}-${p}`);const rows=s.readout,m=sample(mode,p);
   if(mode==='or')assert.equal(rows[0],`${PUBLIC.cart.kg} kg · 高 ${fmt(PUBLIC.cart.hMin,2)}–${fmt(PUBLIC.cart.hMax,2)} m`,'cart row = published figure');
   if(mode==='or'&&p===.05)assert.ok(s.labels.length>=3,'three units labelled');
   if(mode==='cart'&&p===1)assert.equal(s.labels.length,SYSTEM_KEYS.length,'nine part labels');
   if(mode==='rcm'){assert.equal(rows[0],`${fmt(m.err,3)} mm`);assert.equal(rows[0],'0.000 mm','axis offset reads zero');const a=await page.evaluate(()=>window.davinci5.armState(3));assert.ok(a.err<1e-9,'scene arm 4 axis through the port');}
   if(mode==='wrist')assert.equal(rows[0],`${fmt(m.q.pitch,0)}° / ${fmt(m.q.yaw,0)}°`,'wrist readout = model');
   if(mode==='console'){assert.equal(rows[3],`${fmt(TL1.tremorUm,0)} 微米`);assert.equal(rows[4],`${fmt(TL.tremorUm,0)} 微米`);assert.equal(rows[2],m.clutch?'踩下':'—','clutch readout = model');}
   if(mode==='surgery'){assert.equal(rows[1],`${fmt(m.liftForce,2)} N`);assert.equal(rows[2],`${fmt(m.needleForce,2)} N`);assert.equal(s.pip,true,'endoscope inset shown');assert.equal(await page.locator('#gauge-v').textContent(),fmt(m.force,2));}
   else assert.equal(s.pip,false);
   if(mode==='compare'&&p===1)assert.equal(s.labels.length,DEVICES.length,'four generations labelled');}
 checks.push(`seven modes at representative stages; readouts match the pure model (axis offset 0.000 mm, tip tremor ${fmt(TL.tremorUm,0)} µm, live tip force and endoscope inset)`);
 // cutaway and picking in the exploded cart
 await page.evaluate(()=>{window.davinci5.set('cart',.55);window.davinci5.cut(true);});await page.waitForTimeout(250);assert.equal((await S(page)).cut,true);await shot(page,'cart-cut');await page.evaluate(()=>window.davinci5.cut(false));
 for(const key of SYSTEM_KEYS){await page.locator(`[data-system="${key}"]`).click();await page.waitForTimeout(80);const st=await S(page);assert.equal(st.selected,key);assert.equal(st.mode,'cart');}
 await page.locator('[data-system="usm"]').click();await page.locator('#focus').click();await page.waitForTimeout(300);const f=await S(page);assert.equal(f.mode,'cart');assert.equal(f.progress,1);
 await page.evaluate(()=>{window.davinci5.set('cart',0);window.davinci5.view('front');});await page.waitForTimeout(300);
 const at=await page.evaluate(()=>{const c=window.davinci5.world.cart.arms[0].chain;return window.davinci5.project([c.B[0]+(c.C[0]-c.B[0])*.6,c.B[1]+(c.C[1]-c.B[1])*.6,c.B[2]+(c.C[2]-c.B[2])*.6]);});await page.mouse.click(at[0],at[1]);await page.waitForTimeout(150);
 assert.equal((await S(page)).selected,'usm','click on a manipulator link picks it');
 checks.push('nine parts selectable; focus opens the exploded cart; cutaway; scene picking');
 await page.locator('[data-mode="surgery"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.evaluate(()=>window.davinci5.set('or',.9));await page.waitForTimeout(300);
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 // labs
 await page.locator('#tlab').scrollIntoViewIfNeeded();await page.locator('[data-tpreset="1,0.3,6,0"]').click();await page.waitForTimeout(150);
 let tl=await page.evaluate(()=>window.davinci5.labs.teleop());near(tl.tremorUm,TL1.tremorUm,'laparoscopy preset = model');await page.locator('#tlab').screenshot({path:`${dir}/lab-teleop-raw.png`});
 await page.locator('[data-tpreset="3,0.3,6,1"]').click();tl=await page.evaluate(()=>window.davinci5.labs.teleop());near(tl.tremorUm,TL.tremorUm,'default preset = model');assert.equal(await page.locator('#t-tip').textContent(),`${fmt(TL.tremorUm,0)} 微米`);
 await page.locator('#tlab').screenshot({path:`${dir}/lab-teleop.png`});
 await page.locator('#flab').scrollIntoViewIfNeeded();for(const l of ['Off','Low','Medium','High']){await page.locator(`[data-ff="${l}"]`).click();const fl=await page.evaluate(()=>window.davinci5.labs.force()),r=retraction(l);near(fl.mean,r.mean,`${l} mean = model`);assert.equal(await page.locator('#f-mean').textContent(),`${fmt(r.mean,2)} N`);}
 await page.locator('#flab').screenshot({path:`${dir}/lab-force.png`});
 await page.locator('#glab').scrollIntoViewIfNeeded();await page.locator('[data-flow="5"]').click();let gl=await page.evaluate(()=>window.davinci5.labs.gas());const g5=insufflate({flow:5});near(gl.dip,g5.dip,'5 L/min dip = model');await page.locator('#glab').screenshot({path:`${dir}/lab-gas-5.png`});
 await page.locator('[data-flow="40"]').click();gl=await page.evaluate(()=>window.davinci5.labs.gas());assert.ok(gl.dip<g5.dip,'40 L/min dips less');await page.locator('#glab').screenshot({path:`${dir}/lab-gas-40.png`});
 checks.push(`labs: tremor ${fmt(TL1.tremorUm,0)} → ${fmt(TL.tremorUm,0)} µm, retraction Off ${fmt(retraction('Off').mean,2)} → High ${fmt(retraction('High').mean,2)} N, exchange dip ${fmt(g5.dip,1)} → ${fmt(insufflate({flow:40}).dip,1)} mmHg, all from the pure model`);
 // scroll story
 const seen=[];for(let i=0;i<6;i++){await page.evaluate(i=>document.querySelectorAll('[data-step]')[i].scrollIntoView({block:'center'}),i);await page.waitForTimeout(700);const st=await page.evaluate(()=>window.davinci5Story.state());seen.push(st.mode);assert.equal(st.step,i,`story step ${i}`);if(i===2||i===5)await page.screenshot({path:`${dir}/story-${i}.png`});}
 assert.deepEqual(seen,['or','cart','rcm','wrist','console','surgery']);
 await page.locator('[data-step="3"] button').click();await page.waitForTimeout(500);assert.equal((await S(page)).mode,'wrist','story button opens the lab');checks.push('six-step scroll story; step buttons jump into the lab');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.davinci5.set('cart',1));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['or',.9],['cart',1],['rcm',.5],['wrist',.6],['console',.5],['surgery',.4],['compare',1]]){await page.evaluate(([m,p])=>window.davinci5.set(m,p),[m,p]);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot(page,`mobile-${m}`);}
 await page.evaluate(()=>{window.davinci5.set('or',.9);scrollTo(0,0);});await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});
 await page.evaluate(()=>document.querySelectorAll('[data-step]')[2].scrollIntoView({block:'center'}));await page.waitForTimeout(600);await page.screenshot({path:`${dir}/mobile-story.png`});checks.push('390px mobile layout in all seven modes and the story, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/davinci-5.html')).href+'?lang=zh-CN',{timeout:90000});await file.waitForFunction(()=>window.davinci5,{timeout:90000});assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="rcm"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await shot(file,'offline-reduced');checks.push('offline export; reduced motion static until the user plays');
 await file.goto(pathToFileURL(path.resolve('dist/exports/davinci-5.html')).href+'?lang=en',{timeout:90000});await file.waitForFunction(()=>window.davinci5);assert.match(await file.locator('h1').textContent(),/da Vinci 5/);
 await file.evaluate(()=>window.davinci5.set('surgery',.4));await file.waitForTimeout(300);assert.equal(await file.evaluate(()=>/[\u4e00-\u9fff]/.test(document.querySelector('main').innerText.replace(/简体中文/g,''))),false,'English page has no Chinese left');await shot(file,'english-surgery');checks.push('English page fully translated');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="davinci-5"]').click();await file.waitForFunction(()=>window.davinci5,{timeout:90000});assert.match(await file.title(),/达芬奇 5.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForLoadState('load');assert.equal(await file.locator('.case-card').count(),cardCount);checks.push('offline portfolio → da Vinci 5 → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
function near(a,b,msg){assert.ok(Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b)),`${msg}: ${a} vs ${b}`);}
