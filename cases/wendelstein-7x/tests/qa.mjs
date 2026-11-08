import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PUBLIC,discharge,axisField,driftLoss,iota,CONFIGS,DEFAULT_PARAMS} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/wendelstein-7x/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.wendelstein.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const dd=(page,i)=>page.locator('#readout-rows dd').nth(i).innerText();
const slide=async(page,id,v)=>{await page.locator(id).fill(String(v));await page.locator(id).dispatchEvent('input');await page.waitForTimeout(150);};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/wendelstein-7x/index.html')).href+'?lang=zh-CN',{timeout:60000});await page.waitForFunction(()=>window.wendelstein,{timeout:60000});
 await page.waitForTimeout(800);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior.png`});await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page),st=initial.stats;
 assert.equal(st.npc,50);assert.equal(st.planar,20);assert.equal(st.ports,254);assert.equal(st.divertorEls,890);assert.equal(st.modules,5);
 assert.ok(st.parts>2000,`modelled parts ${st.parts}`);assert.ok(initial.render.calls<520,`draw calls ${initial.render.calls}`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.wendelstein.captureCover());assert.equal(c.width,3840);await writeFile('cases/wendelstein-7x/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 const b=await page.evaluate(()=>window.wendelstein.bounds());const D=b.max[0]-b.min[0],H=b.max[1]-b.min[1];assert.ok(D>16&&D<23,`footprint incl. ECRH ducts and NBI boxes ${D}`);assert.ok(b.min[1]>=-3.61,'machine stands on the floor');
 checks.push(`${st.parts} parts: ${st.npc} + ${st.planar} coils, ${st.ports} ports, ${st.divertorEls} target elements; ${initial.render.calls} draw calls; footprint ${D.toFixed(1)} m (with ports and ducts), ${H.toFixed(1)} m tall incl. legs and ducts`);
 for(const view of ['front','side','top','back']){await page.evaluate(v=>window.wendelstein.view(v),view);await page.waitForTimeout(200);await page.locator('.stage-wrap').screenshot({path:`${dir}/view-${view}.png`});}
 // section: the wedge opens, and picks never land on removed outer-vessel parts
 await page.evaluate(()=>{window.wendelstein.set('exterior',.05);window.wendelstein.section(true);window.wendelstein.view('iso');});await page.waitForTimeout(300);let s=await S(page);assert.equal(s.section,true);assert.ok(s.wedges.cryo>0,'section opens the outer vessel');
 const hits=await page.evaluate(()=>{const out=[];for(let i=0;i<14;i++){const p=window.wendelstein.project([Math.cos(-58*Math.PI/180)*(4+i*.3),0,-Math.sin(-58*Math.PI/180)*(4+i*.3)]);out.push(...window.wendelstein.pick(...p));}return out;});
 const inWedge=h=>{const phi=Math.atan2(-h.point[2],h.point[0])*180/Math.PI;return phi>-97&&phi<-19;};assert.ok(hits.length&&hits.filter(inWedge).every(h=>!['cryo','shield'].includes(h.system)),'section hides the front of the outer vessel from picking');
 await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior-section.png`});await page.evaluate(()=>window.wendelstein.section(false));checks.push('four preset views; outer-vessel section with cut-aware picking');
 const stages=[['exterior',.35],['exterior',.6],['exterior',1],['explode',.25],['explode',.6],['explode',1],['field',.1],['field',.4],['field',.65],['field',.9],['coils',.1],['coils',.5],['coils',.9],['discharge',.1],['discharge',.3],['discharge',.7],['discharge',.95],['divertor',.2],['divertor',.4],['divertor',.62],['divertor',.9],['compare',.2],['compare',.9]];
 for(const [mode,p] of stages){
   await page.evaluate(([m,p])=>window.wendelstein.set(m,p),[mode,p]);await page.waitForTimeout(350);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await page.locator('.stage-wrap').screenshot({path:`${dir}/${mode}-${p}.png`});
   if(mode==='exterior'&&p===1){assert.equal(s.visible.cryo,false,'outer vessel removed');assert.equal(await dd(page,4),`约 ${PUBLIC.ports} 个`);assert.ok(s.labels.some(l=>/等离子体/.test(l)));}
   if(mode==='explode'&&p===1)assert.ok(s.labels.some(l=>/非平面线圈/.test(l)),'opened module labelled');
   if(mode==='field'&&p===.1){assert.equal(s.visible.torus,true);assert.equal((await page.locator('#state-value').innerText()).split(' ')[0],fmt(driftLoss(1000)*1e3,2),'drift loss = model');}
   if(mode==='field'&&p===.9){assert.equal(s.visible.islands,true);assert.equal(await dd(page,2),'ι = 5/5 · 5 个');}
   if(mode==='coils'&&p===.9){assert.equal(s.visible.bmap,true);const af=axisField();assert.equal(await dd(page,1),`${fmt(af.bean,2)} T`,'bean |B| = Biot–Savart model');}
   if(mode==='discharge'&&p>=.3){const d=discharge(DEFAULT_PARAMS);assert.equal(s.visible.beams,true);assert.equal(await dd(page,1),`${fmt(d.tau,3)} s`,'τE = ISS04 model');}
   if(mode==='divertor')assert.equal(await page.locator('#micro').isVisible(),true);
   if(mode==='compare'){assert.equal(s.visible.machine,false);assert.equal(s.visible.compare,true);}
 }
 checks.push(`seven modes at ${stages.length} stages; drift time, island count, Biot–Savart field, ISS04 confinement and port count read from the pure model`);
 // controls drive the model
 await page.evaluate(()=>window.wendelstein.set('field',.9));await page.locator('[data-cfg="high"]').click();await page.waitForTimeout(400);s=await S(page);assert.equal(s.params.cfg,'high');assert.equal(await dd(page,2),'ι = 5/4 · 4 个');await page.locator('.stage-wrap').screenshot({path:`${dir}/field-high-iota.png`});
 await page.locator('[data-cfg="low"]').click();await page.waitForTimeout(400);assert.equal(await dd(page,1),fmt(iota(1,CONFIGS.low),2));await page.locator('.stage-wrap').screenshot({path:`${dir}/field-low-iota.png`});await page.locator('[data-cfg="standard"]').click();
 await page.evaluate(()=>window.wendelstein.set('coils',.9));await slide(page,'#ka',6.4);s=await S(page);assert.equal(s.params.kA,6.4);assert.equal((await page.locator('#state-value').innerText()).split(' ')[0],fmt(axisField(6.4).mean,2),'half current, half field');
 await page.locator('.stage-wrap').screenshot({path:`${dir}/coils-half-current.png`});await slide(page,'#ka',12.8);
 await page.evaluate(()=>window.wendelstein.set('discharge',.7));await slide(page,'#dens',13);s=await S(page);assert.equal(s.pose.discharge.reflected,true,'X2 cut-off');assert.equal((await page.locator('#state-value').innerText()).split(' ')[0],'—');
 await page.locator('.stage-wrap').screenshot({path:`${dir}/discharge-cutoff.png`});await page.locator('[data-ecmode="O2"]').click();await page.waitForTimeout(200);s=await S(page);assert.equal(s.pose.discharge.reflected,false,'O2 passes');
 await slide(page,'#bt',2.15);s=await S(page);assert.equal(s.pose.discharge.inside,false,'resonance outside the plasma');await page.locator('.stage-wrap').screenshot({path:`${dir}/discharge-off-resonance.png`});
 await page.evaluate(()=>window.wendelstein.params({cfg:'standard',T:1,kA:12.8,P:5,n19:8,B:2.5,mode:'X2'}));
 await page.evaluate(()=>window.wendelstein.set('divertor',.3));await slide(page,'#pw',12);await slide(page,'#dens',3);s=await S(page);assert.ok(s.pose.discharge.q>PUBLIC.qMax,'overloaded target');assert.equal(await dd(page,0),`${fmt(discharge({...DEFAULT_PARAMS,P:12,n19:3}).Psol,2)} MW`);
 await page.locator('.stage-wrap').screenshot({path:`${dir}/divertor-overload.png`});await page.evaluate(()=>window.wendelstein.params({P:5,n19:8}));checks.push('configuration, coil current, power, density, field and wave mode drive the model (X2 cut-off, off-resonance, divertor overload)');
 for(const key of ['cryo','shield','npc','planar','ring','vessel','divertor','plasma','heating','cryoplant']){await page.locator(`[data-system="${key}"]`).click();assert.equal((await S(page)).selected,key);}
 await page.locator('[data-system="npc"]').click();await page.locator('#focus').click();await page.waitForTimeout(300);let f=await S(page);assert.equal(f.mode,'explode');assert.equal(f.progress,1);
 await page.locator('[data-system="cryo"]').click();await page.locator('#focus').click();await page.waitForTimeout(300);f=await S(page);assert.ok(f.progress<.5,'outer systems open the lifted view');checks.push('ten systems selectable; focus opens the right stage of the exploded view');
 await page.evaluate(()=>{window.wendelstein.set('exterior',.05);window.wendelstein.view('front');});await page.waitForTimeout(300);
 const pp=await page.evaluate(()=>window.wendelstein.project([0,1.2,7.6]));await page.mouse.click(pp[0],pp[1]);await page.waitForTimeout(150);const picked=(await S(page)).selected;assert.ok(['cryo','heating','cryoplant'].includes(picked),`click on the outer vessel picks ${picked}`);checks.push('scene picking');
 await page.locator('[data-mode="discharge"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.locator('[data-mode="explode"]').click();await page.waitForTimeout(200);
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.wendelstein.set('discharge',.7));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['exterior',.05],['exterior',1],['explode',1],['field',.4],['field',.9],['coils',.9],['discharge',.7],['divertor',.4],['compare',.2]]){await page.evaluate(([m,p])=>window.wendelstein.set(m,p),[m,p]);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('.stage-wrap').screenshot({path:`${dir}/mobile-${m}-${p}.png`});}
 await page.evaluate(()=>window.wendelstein.set('exterior',.05));await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all seven modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/wendelstein-7x.html')).href+'?lang=zh-CN');await file.waitForFunction(()=>window.wendelstein);assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="discharge"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await file.locator('.stage-wrap').screenshot({path:`${dir}/offline-reduced.png`});checks.push('offline export; reduced motion static until user plays');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="wendelstein-7x"]').click();await file.waitForFunction(()=>window.wendelstein);assert.match(await file.title(),/Wendelstein.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForFunction(n=>document.querySelectorAll('.case-card').length===n,cardCount,{timeout:10000});checks.push('offline portfolio → W7-X → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial:{stats:initial.stats,render:initial.render},errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
