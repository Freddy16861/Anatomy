import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';import path from 'node:path';import assert from 'node:assert/strict';import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const errors=[],results=[];
try{
 for(const [width,reducedMotion] of [[650,'no-preference'],[390,'reduce']]){
  const context=await browser.newContext({viewport:{width,height:850},reducedMotion}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(pathToFileURL(path.resolve('dist/cases/starship-v3/index.html')).href);await page.waitForFunction(()=>window.starship);
  await page.locator('[data-mode="entry"]').click();
  if(reducedMotion==='reduce'){assert.equal(await page.evaluate(()=>window.starship.state().playing),false);await page.locator('#play').click();}
  const before=await page.evaluate(()=>window.starship.state());await page.waitForFunction(()=>window.starship.state().progress>.12);
  const after=await page.evaluate(()=>window.starship.state());assert.equal(after.inView,true);assert.ok(after.progress>before.progress);assert.notDeepEqual(after.position,before.position);assert.notDeepEqual(after.rotation,before.rotation);
  const canvas=await page.locator('#scene').boundingBox(),button=await page.locator('#play').boundingBox();assert.ok(canvas.y+canvas.height>0&&button.y<850,'scene and playback remain accessible together');
  await page.locator('.stage-wrap').screenshot({path:`cases/starship-v3/shots/playback-${width}.png`});
  if(width===650){
   await page.waitForFunction(()=>window.starship.state().progress>.77,{timeout:20000});const flip=await page.evaluate(()=>window.starship.state());assert.ok(flip.pose.pitch<after.pose.pitch);assert.ok(flip.plumes.some(j=>j.power>0&&j.cameraDistance>1));await page.locator('.stage-wrap').screenshot({path:'cases/starship-v3/shots/playback-flip.png'});
   await page.evaluate(()=>window.starship.set('propulsion',.78));await page.waitForTimeout(250);const jets=await page.evaluate(()=>window.starship.state().plumes);assert.equal(jets.filter(j=>j.visible&&j.power>0&&j.cameraDistance>1).length,3,'three live volumetric jets retain camera callbacks');await page.locator('.stage-wrap').screenshot({path:'cases/starship-v3/shots/plume-volume.png'});
  }
  results.push({width,reducedMotion,progress:after.progress,inView:after.inView,position:after.position});await context.close();
 }
 assert.deepEqual(errors,[]);await writeFile('cases/starship-v3/shots/playback-regression.json',JSON.stringify({passed:true,results,errors},null,2));console.log(JSON.stringify({passed:true,results,errors}));
}finally{await browser.close();}
