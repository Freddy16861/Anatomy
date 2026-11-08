import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PUBLIC,STAGES,noiseChain,baseTemp,coolPower,rabi,logicalError,physQubits,distanceFor} from '../src/data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});
const dir='cases/quantum-willow/shots';await mkdir(dir,{recursive:true});
const errors=[],requests=[],checks=[];
const S=page=>page.evaluate(()=>window.quantumWillow.state());
const fmt=(v,d)=>v.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const dd=(page,i)=>page.locator('#readout-rows dd').nth(i).innerText();
const slide=async(page,id,v)=>{await page.locator(id).fill(String(v));await page.locator(id).dispatchEvent('input');await page.waitForTimeout(150);};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:1}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve('dist/cases/quantum-willow/index.html')).href+'?lang=zh-CN',{timeout:60000});await page.waitForFunction(()=>window.quantumWillow,{timeout:60000});
 await page.waitForTimeout(700);await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior.png`});await page.screenshot({path:`${dir}/desktop.png`,fullPage:true});
 const initial=await S(page),st=initial.stats;
 assert.equal(st.qubits,105);assert.equal(st.couplers,182);assert.equal(st.lines,428);assert.equal(st.cans,5);assert.equal(st.hemt,18);assert.equal(st.impa,18);
 assert.ok(st.parts>5000,`modelled parts ${st.parts}`);assert.ok(st.attenuators>600,`attenuators ${st.attenuators}`);assert.ok(initial.render.calls<260,`draw calls ${initial.render.calls}`);
 if(process.argv.includes('--cover')){const c=await page.evaluate(()=>window.quantumWillow.captureCover());assert.equal(c.width,3840);await writeFile('cases/quantum-willow/assets/cover.webp',Buffer.from(c.data.split(',')[1],'base64'));console.log('Native 3840×1800 cover saved.');}
 await page.evaluate(()=>window.quantumWillow.set('exterior',1));await page.waitForTimeout(250);
 const b=await page.evaluate(()=>window.quantumWillow.bounds()),H=b.max[1]-b.min[1];assert.ok(b.min[1]>=-.01&&H>230&&H<260,`frame and chandelier height ${H}`);
 checks.push(`${st.parts} parts, ${st.lines} lines, ${st.attenuators} attenuators, ${st.qubits} qubits / ${st.couplers} couplers, ${initial.render.calls} draw calls; whole machine ${H.toFixed(0)} cm tall`);
 for(const view of ['front','side','top','back']){await page.evaluate(v=>window.quantumWillow.view(v),view);await page.waitForTimeout(200);await page.locator('.stage-wrap').screenshot({path:`${dir}/view-${view}.png`});}
 // shields cut in half; picks never land on the removed front half
 await page.evaluate(()=>{window.quantumWillow.set('exterior',.05);window.quantumWillow.section(true);window.quantumWillow.view('front');});await page.waitForTimeout(250);assert.equal((await S(page)).section,true);
 const hits=await page.evaluate(()=>{const out=[];for(let i=0;i<12;i++){const p=window.quantumWillow.project([0,60+i*10,40]);out.push(...window.quantumWillow.pick(...p));}return out;});assert.ok(hits.every(h=>h.point[2]<=.01||h.system!=='rt'),'section hides the front of the shields from picking');
 await page.locator('.stage-wrap').screenshot({path:`${dir}/exterior-section.png`});await page.evaluate(()=>window.quantumWillow.section(false));checks.push('four preset views; half-section of the shields with cut-aware picking');
 const stages=[['exterior',.35],['exterior',.6],['exterior',1],['explode',.3],['explode',.45],['explode',.65],['explode',.85],['explode',1],['cooldown',.2],['cooldown',.6],['cooldown',.8],['cooldown',1],['signal',.2],['signal',.45],['signal',.52],['signal',.68],['signal',.9],['qubit',.25],['qubit',.6],['qec',.3],['qec',.7],['compare',.2],['compare',.9]];
 for(const [mode,p] of stages){
   await page.evaluate(([m,p])=>window.quantumWillow.set(m,p),[mode,p]);await page.waitForTimeout(300);const s=await S(page);assert.equal(s.mode,mode);assert.equal(s.progress,p);
   await page.locator('.stage-wrap').screenshot({path:`${dir}/${mode}-${p}.png`});
   if(mode==='exterior'&&p===1){assert.ok(s.labels.some(l=>/混合室盘/.test(l))&&s.labels.some(l=>/50 K/.test(l)),'stages labelled');assert.equal(await dd(page,5),'10.0 mK');}
   if(mode==='explode'&&p===1){assert.ok(s.labels.some(l=>/量子比特/.test(l)),'chip end labelled');const c=await page.evaluate(()=>window.quantumWillow.chip());assert.ok(c.center[1]>0,'chip above the floor');}
   if(mode==='cooldown'&&p===1){assert.equal(await dd(page,5),`${fmt(baseTemp()*1000,1)} mK`,'steady base = model');assert.equal(await dd(page,6),`${fmt(coolPower(.02)*1e6,1)} µW`);}
   if(mode==='cooldown')assert.equal(s.visible.flow>0,p>.75,'helium particles only while circulating');
   if(mode==='signal'){assert.equal(await page.locator('#micro').isVisible(),true);if(p===.2)assert.equal(await dd(page,1),`${fmt(noiseChain(6).steps[2].n,1)} 个`,'photons after 4 K = model');}
   if(mode==='qubit'){const r=rabi({omega:20,phi:0,t:p*.25});assert.equal(await dd(page,0),`${fmt(r.f,3)} GHz`);assert.ok(s.labels.some(l=>/^Q\d+/.test(l)),'target qubit labelled');}
   if(mode==='qec'){assert.equal((await page.locator('#state-value').innerText()).split(' ')[0],fmt(logicalError(7)*100,3),'logical error = model');}
   if(mode==='compare'){assert.equal(s.visible.fridge,false);assert.equal(s.visible.compare,true);}
 }
 checks.push(`seven modes at ${stages.length} stages; base temperature, cooling power, photon counts, qubit frequency and logical error readouts match the pure model`);
 // controls drive the model
 await page.evaluate(()=>window.quantumWillow.set('cooldown',1));await slide(page,'#load',40);await slide(page,'#flow',.3);let s=await S(page);assert.deepEqual([s.params.load,s.params.flow],[40,.3]);assert.equal(await dd(page,5),`${fmt(baseTemp(40,.3)*1000,1)} mK`);
 await page.locator('.stage-wrap').screenshot({path:`${dir}/cooldown-hot.png`});
 await page.evaluate(()=>window.quantumWillow.set('signal',.2));await slide(page,'#amx',0);await slide(page,'#acp',0);s=await S(page);const ch=noiseChain(s.params.fGHz,[0,s.params.a4,0,0,0]);assert.equal(await dd(page,3),ch.n>=1?`${fmt(ch.n,1)} 个`:`${fmt(ch.n,3)} 个`,'removing attenuators lets photons through');
 await page.locator('.stage-wrap').screenshot({path:`${dir}/signal-no-atten.png`});
 await page.evaluate(()=>window.quantumWillow.set('qubit',.4));await slide(page,'#omega',10);await slide(page,'#phi',.03);s=await S(page);const r=rabi({omega:10,phi:.03,t:.1});assert.equal(await dd(page,1),`${fmt(r.delta,1)} MHz`);
 await page.locator('.stage-wrap').screenshot({path:`${dir}/qubit-detuned.png`});
 await page.evaluate(()=>window.quantumWillow.set('qec',.5));await page.locator('[data-d="3"]').click();await slide(page,'#prel',2.4);s=await S(page);assert.deepEqual([s.params.d,s.params.pRel],[3,2.4]);
 assert.equal(await dd(page,4),distanceFor(1e-6,2.4)===Infinity?'高于阈值，做不到':'?');assert.equal(s.pose.qec.patch.data.length,9);
 await page.locator('.stage-wrap').screenshot({path:`${dir}/qec-above-threshold.png`});
 await page.evaluate(()=>window.quantumWillow.params({flow:.54,load:4,a4:20,acp:20,amx:20,fGHz:6,omega:20,phi:0,d:7,pRel:1}));checks.push('cooling, attenuation, drive and code controls drive the model (above threshold reported)');
 for(const key of ['rt','ptr','plates','dilution','wiring','amps','pkg','chip','qubits']){await page.locator(`[data-system="${key}"]`).click();assert.equal((await S(page)).selected,key);}
 await page.locator('#focus').click();await page.waitForTimeout(300);let f=await S(page);assert.equal(f.mode,'explode');assert.equal(f.progress,1);
 await page.locator('[data-system="dilution"]').click();await page.locator('#focus').click();await page.waitForTimeout(300);f=await S(page);assert.ok(f.progress<.5,'far systems open the stretched view');checks.push('nine systems selectable; focus opens the right stage of the exploded view');
 await page.evaluate(()=>{window.quantumWillow.set('exterior',1);window.quantumWillow.view('front');});await page.waitForTimeout(300);
 const pp=await page.evaluate(([y,r])=>window.quantumWillow.project([0,y+.6,r-1]),[STAGES[2].y,STAGES[2].r]);await page.mouse.click(pp[0],pp[1]);await page.waitForTimeout(150);const picked=(await S(page)).selected;assert.ok(['plates','amps','wiring'].includes(picked),`click on the 4 K plate picks ${picked}`);checks.push('scene picking');
 await page.locator('[data-mode="signal"]').click();await page.locator('#progress').fill('400');await page.locator('#progress').dispatchEvent('input');assert.equal((await S(page)).progress,.4);
 await page.locator('#play').click();await page.waitForTimeout(400);assert.ok((await S(page)).progress>.4);await page.locator('#play').click();assert.equal((await S(page)).playing,false);
 await page.locator('#viewport').focus();await page.keyboard.press('End');assert.equal((await S(page)).progress,1);await page.keyboard.press('Home');assert.equal((await S(page)).progress,0);await page.keyboard.press('ArrowRight');assert.equal((await S(page)).progress,.025);checks.push('playback, pause, slider and keyboard');
 await page.locator('[data-mode="explode"]').click();await page.waitForTimeout(200);
 const box=await page.locator('#scene').boundingBox(),before=(await S(page)).camera;await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.55,{steps:15});await page.mouse.up();await page.waitForTimeout(400);assert.notDeepEqual((await S(page)).camera,before);checks.push('orbit drag');
 assert.equal(await page.locator('body').getAttribute('class'),'dark');await page.locator('#theme').click();assert.equal(await page.locator('body').getAttribute('class'),'');await page.evaluate(()=>window.quantumWillow.set('cooldown',.9));await page.waitForTimeout(250);await page.screenshot({path:`${dir}/light.png`,fullPage:true});await page.locator('#theme').click();checks.push('theme toggle');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:390,height:844});
 for(const [m,p] of [['exterior',.05],['exterior',1],['explode',.45],['explode',1],['cooldown',.9],['signal',.3],['qubit',.3],['qec',.5],['compare',.2],['compare',.9]]){await page.evaluate(([m,p])=>window.quantumWillow.set(m,p),[m,p]);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('.stage-wrap').screenshot({path:`${dir}/mobile-${m}-${p}.png`});}
 await page.evaluate(()=>window.quantumWillow.set('exterior',.05));await page.screenshot({path:`${dir}/mobile.png`,fullPage:true});checks.push('390px mobile layout in all seven modes, no horizontal overflow');
 const offline=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1200,height:900}}),file=await offline.newPage();file.on('pageerror',e=>errors.push(e.message));file.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await file.goto(pathToFileURL(path.resolve('dist/exports/quantum-willow.html')).href+'?lang=zh-CN');await file.waitForFunction(()=>window.quantumWillow);assert.equal((await S(file)).playing,false);
 await file.locator('[data-mode="cooldown"]').click();assert.equal((await S(file)).playing,false,'reduced motion: mode switch does not autoplay');
 await file.locator('#play').click();await file.waitForTimeout(300);assert.equal((await S(file)).playing,true);await file.locator('#play').click();await file.locator('.stage-wrap').screenshot({path:`${dir}/offline-reduced.png`});checks.push('offline export; reduced motion static until user plays');
 await file.goto(pathToFileURL(path.resolve('dist/index.html')).href+'?lang=zh-CN');const cardCount=await file.locator('.case-card').count();await file.locator('a.case-enter[href*="quantum-willow"]').click();await file.waitForFunction(()=>window.quantumWillow);assert.match(await file.title(),/Willow.*Fredgineer/);await file.locator('.back-portfolio').click();await file.waitForFunction(n=>document.querySelectorAll('.case-card').length===n,cardCount,{timeout:10000});checks.push('offline portfolio → Willow → portfolio');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await writeFile(`${dir}/verification.json`,JSON.stringify({passed:true,checks,initial:{stats:initial.stats,render:initial.render},errors,requests},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
