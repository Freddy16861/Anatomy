import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PUBLIC,BOARD,PKG,roofline,thermal,hbmStack} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/nvidia-rubin/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.nvidiaRubin.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const dd=(page,i)=>page.locator('#readout-rows dd').nth(i).innerText();
const slide=async(page,id,v)=>{await page.locator(id).fill(String(v));await page.locator(id).dispatchEvent('input');await page.waitForTimeout(150);};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/nvidia-rubin/index.html')).href+'?lang=zh-CN',{timeout:60000});await page.waitForFunction(()=>window.nvidiaRubin,{timeout:60000});
 await page.waitForTimeout(700);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior.png`});await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page),st=initial.stats;
 assert.equal(st.dies,4,'two compute dies per GPU');assert.equal(st.ioDies,4);assert.equal(st.hbmStacks,16,'eight HBM4 stacks per GPU');assert.equal(st.hbmLayers,16*14,'base + 12 DRAM + top per stack');assert.equal(st.socamm,8);
 assert.ok(st.parts>1000,`modelled parts ${st.parts}`);assert.ok(st.bumps>10000,`bumps ${st.bumps}`);assert.ok(initial.render.calls<250,`draw calls ${initial.render.calls}`);
 const b=await page.evaluate(()=>window.nvidiaRubin.bounds()),size=[0,2].map(i=>b.max[i]-b.min[i]);
 assert.ok(Math.abs(size[0]-BOARD.w)<.05&&Math.abs(size[1]-BOARD.d)<.05,`board ${size.map(v=>v.toFixed(2))}`);
 checks.push(`board ${size[0].toFixed(1)} × ${size[1].toFixed(1)} cm; ${st.parts} parts, ${st.bumps} bumps, ${st.hbmLayers} HBM layers, ${initial.render.calls} draw calls`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.nvidiaRubin.captureCover());assert.equal(c.width,3840);await writeFile('cases/nvidia-rubin/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 for(const view of ['front','side','top','back']){await page.evaluate(v=>window.nvidiaRubin.view(v),view);await page.waitForTimeout(200);await page.locator('.stage-wrap').screenshot({path:`${dir}/view-${view}.png`});}
 // the section cut removes the front half; picks never land on the removed part
 await page.evaluate(()=>{window.nvidiaRubin.set('exterior',.5);window.nvidiaRubin.section(true);window.nvidiaRubin.view('front');});await page.waitForTimeout(250);const sc=await S(page);assert.equal(sc.section,true);
 const zc=BOARD.gpus[0][1]+PKG.die.z-PKG.hbm.dz;assert.ok(Math.abs(sc.cutZ-zc)<1e-9,'cut through the HBM row');
 const pp=await page.evaluate(([x,z])=>window.nvidiaRubin.project([x,.6,z]),[BOARD.cpu[0],BOARD.cpu[1]]),hits=await page.evaluate(([x,y])=>window.nvidiaRubin.pick(x,y),pp);assert.ok(hits.every(h=>h.point[2]<=zc+.01),'section hides the front from picking');
 await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior-section.png`});await page.evaluate(()=>window.nvidiaRubin.section(false));checks.push('four preset views; section cut and cut-aware picking');
 const stages=[['exterior',.45],['exterior',.95],['explode',.3],['explode',.6],['explode',1],['section',.1],['section',.3],['section',.6],['section',.9],['dataflow',.1],['dataflow',.3],['dataflow',.5],['dataflow',.7],['dataflow',.9],['lab',.3],['lab',.8],['thermal',.2],['thermal',.7],['rack',.1],['rack',.4],['rack',.6],['rack',.9]];
 for(const [mode,p] of stages){
   await page.evaluate(([m,p])=>window.nvidiaRubin.set(m,p),[mode,p]);await page.waitForTimeout(300);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await page.locator('.stage-wrap').screenshot({path:`${dir}/${mode}-${p}.png`});
   if(mode==='exterior'&&p===.95){assert.equal(s.visible.coldplate,false);assert.equal(s.visible.lid,false);assert.ok(s.labels.some(l=>/HBM4/.test(l))&&s.labels.some(l=>/I\/O/.test(l)),'chips labelled');assert.equal(await dd(page,0),`${fmt(PUBLIC.transistors*10,0)} 亿`);}
   if(mode==='explode'&&p===1)assert.equal(s.labels.length,9,'nine exploded labels visible');
   if(mode==='section'){assert.equal(s.section,true);assert.equal(await page.locator('#micro').isVisible(),true);if(p===.9)assert.ok(s.labels.some(l=>/HBM4/.test(l)),'cut face labelled');}
   if(mode==='dataflow'){if(p===.1)assert.equal(await dd(page,0),`${fmt(hbmStack().readAllMs,1)} ms`,'read time = model');assert.equal(s.pose.flow.stage,Math.floor(p*5));}
   if(mode==='lab'){const r=roofline(s.params);assert.equal(await dd(page,1),`${r.gpus} 颗`);assert.equal(await dd(page,4),`${fmt(r.util*100,0)}%`,'utilisation = model');}
   if(mode==='thermal'){const t=thermal(s.params.power,s.params.dT);assert.equal(await dd(page,2),`${fmt(t.lpm,2)} L/min`,'flow = model');}
   if(mode==='rack'){assert.equal(s.visible.board,false);if(p===.9){assert.equal(s.visible.compare,true);assert.ok(s.labels.some(l=>/Rubin/.test(l)));}else assert.equal(s.visible.rack,true);}
 }
 checks.push(`seven modes at ${stages.length} stages; HBM, roofline and coolant readouts match the pure model`);
 // lab and cooling controls drive the model
 await page.evaluate(()=>window.nvidiaRubin.set('lab',.5));await page.locator('[data-model="70"]').click();await page.locator('[data-prec="fp8"]').click();await slide(page,'#batch',10);
 let s=await S(page);assert.deepEqual({m:s.params.modelB,p:s.params.prec,b:s.params.batch},{m:70,p:'fp8',b:1024});const r=roofline(s.params);assert.equal(r.bound,'compute');assert.equal(await dd(page,4),`${fmt(r.util*100,0)}%`);
 await page.locator('.stage-wrap').screenshot({path:`${dir}/lab-compute-bound.png`});
 await page.evaluate(()=>window.nvidiaRubin.set('thermal',.5));await slide(page,'#power',2300);await slide(page,'#dt',6);s=await S(page);assert.equal(s.params.power,2300);const t=thermal(2300,6);assert.equal(await dd(page,2),`${fmt(t.lpm,2)} L/min`);assert.equal(await dd(page,1),`45 / 51 °C`);
 await page.locator('.stage-wrap').screenshot({path:`${dir}/thermal-2300w.png`});await page.evaluate(()=>window.nvidiaRubin.params({modelB:1000,prec:'fp4',batch:8,power:1800,dT:10}));checks.push('lab: model size, precision and batch drive the roofline; cooling: power and ΔT drive the flow');
 for(const key of ['coldplate','lid','compute','io','hbm','interposer','substrate','cpu','board']){await page.locator(`[data-system="${key}"]`).click();assert.equal((await S(page)).selected,key);}
 await page.locator('#focus').click();await page.waitForTimeout(300);const f=await S(page);assert.equal(f.mode,'explode');assert.equal(f.progress,1);checks.push('nine systems selectable; focus opens the exploded view');
 await page.evaluate(()=>{window.nvidiaRubin.set('exterior',.05);window.nvidiaRubin.view('top');});await page.waitForTimeout(250);
 await page.evaluate(()=>window.nvidiaRubin.set('exterior',.6));await page.evaluate(()=>window.nvidiaRubin.view('top'));await page.waitForTimeout(250);
 const gp=await page.evaluate(([x,z])=>window.nvidiaRubin.project([x,.4,z]),[BOARD.gpus[1][0],BOARD.gpus[1][1]]);await page.mouse.click(gp[0],gp[1]);await page.waitForTimeout(150);assert.equal((await S(page)).selected,'lid','click on the lid selects it');checks.push('scene picking');
 await page.locator('[data-mode="dataflow"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.locator('[data-mode="explode"]').click();await page.waitForTimeout(200);
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.nvidiaRubin.set('dataflow',.7));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['exterior',.05],['exterior',.95],['explode',1],['section',.6],['dataflow',.7],['lab',.5],['thermal',.5],['rack',.1],['rack',.9]]){await page.evaluate(([m,p])=>window.nvidiaRubin.set(m,p),[m,p]);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('.stage-wrap').screenshot({path:`${dir}/mobile-${m}-${p}.png`});}
 await page.evaluate(()=>window.nvidiaRubin.set('exterior',.05));await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all seven modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/nvidia-rubin.html')).href+'?lang=zh-CN');await file.waitForFunction(()=>window.nvidiaRubin);assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="dataflow"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await file.locator('.stage-wrap').screenshot({path:`${dir}/offline-reduced.png`});checks.push('offline export; reduced motion static until user plays');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="nvidia-rubin"]').click();await file.waitForFunction(()=>window.nvidiaRubin);assert.match(await file.title(),/Rubin.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForFunction(n=>document.querySelectorAll('.case-card').length===n,cardCount,{timeout:10000});checks.push('offline portfolio → Rubin → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial,errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
