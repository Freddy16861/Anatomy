import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const root='cases/brain/';
const url=pathToFileURL('dist/cases/brain/index.html').href;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const errors=[];
try{
 const p=await browser.newPage({viewport:{width:1440,height:960},offline:true});
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 p.on('request',r=>{if(/^http/.test(r.url()))errors.push(r.url())});
 const load=async u=>{await p.goto(u);await p.waitForFunction(()=>!!window.brain,null,{timeout:12000})};
 await load(url+'?lang=zh-CN');
 mkdirSync(root+'shots',{recursive:true});
 const shot=async name=>{await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));await p.screenshot({path:root+'shots/'+name+'.png'})};
 await shot('desktop');
 if(process.argv.includes('--cover')){
   const data=await p.evaluate(()=>brain.cover());
   assert.match(data,/^data:image\/webp/);
   writeFileSync(root+'assets/cover.webp',Buffer.from(data.split(',')[1],'base64'));
 }
 const slider=async (i,v)=>p.locator('#options input').nth(i).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},v);
 const tab=async i=>p.click('#tabs [data-mode="'+i+'"]');
 await tab(4);
 await p.locator('#stylePick button').nth(1).click();
 await p.locator('#structures button').nth(3).click();
 assert.match(await p.innerText('#coord'),/-25\s+\/\s+-23\s+\/\s+-14/);
 for(let i=0;i<3;i++){
   await p.locator('#orient button').nth(i).click();
   await shot('slice'+i);
   await p.locator('#time').press('ArrowRight');
 }
 await p.locator('#slice0').click({position:{x:65,y:75}});
 await p.click('#paint');await p.click('#paint');
 await p.locator('#stylePick button').nth(2).click();await slider(0,.78);
 await shot('layers');
 await tab(7);
 for(let j=0;j<5;j++)await p.locator('#tasks button').nth(j).click();
 await p.locator('#fibres button').first().click();
 await tab(5);await slider(1,20);await p.waitForFunction(()=>document.querySelector('#reading').textContent.includes('0 次'));
 await slider(1,100);await p.waitForFunction(()=>document.querySelector('#reading').textContent.includes('3 次'));
 await tab(6);await slider(3,12);
 assert.match(await p.innerText('#key'),/894$/);await slider(2,-10);
 assert.match(await p.innerText('#key'),/0 \/ 0 \/ 0$/);
 await slider(2,10);await slider(3,0);
 await p.click('#tour');await p.click('#auto');await p.click('#auto');
 for(let i=0;i<8;i++){
   await p.evaluate(i=>scrollTo(0,scrollY+document.querySelector('#story').getBoundingClientRect().top+innerHeight*.9*(i+.4)),i);
   await p.waitForFunction(i=>document.querySelector('#chapter').textContent.startsWith('0'+(i+1)),i,{timeout:4000});
 }
 await p.click('#leave');await tab(0);
 await p.click('.tissue');await shot('vascular');await p.click('.tissue');
 await slider(0,1);await p.locator('.choices button').nth(2).click();await shot('inflated');
 await p.locator('.choices button').nth(2).click();await slider(0,0);await slider(1,1);
 await p.click('#toggle');assert.equal(await p.locator('#pins').isVisible(),false);await shot('split');
 await p.click('#toggle');await slider(1,0);
 await p.locator('#scene').press('Space');
 await p.waitForFunction(()=>Number(document.querySelector('#time').value)>0);
 await p.locator('#scene').press('Space');
 await p.click('#reset');await p.waitForFunction(()=>document.querySelector('#time').value==='0');
 for(const [i,t] of [[1,.4],[2,.68],[3,.34]]){
   await p.evaluate(([i,t])=>brain.set(i,t),[i,t]);
   await shot('view'+i);
 }
 await slider(1,0);assert.match(await p.innerText('#counts'),/A\s+5.*B\s+5/);
 await slider(1,2);assert.match(await p.innerText('#counts'),/A\s+0.*B\s+0/);
 await p.click('#theme');await shot('paper');
 await load(pathToFileURL('dist/exports/brain.html').href+'?lang=en');
 await p.setViewportSize({width:390,height:844});
 for(let i=0;i<8;i++){
   await tab(i);
   await p.evaluate(i=>brain.set(i,.12),i);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await shot('mobile'+i);
 }
 assert.deepEqual(await p.evaluate(()=>[...window.__i18nMissing]),[]);
 if(!process.argv.includes('--cover')){
   await p.goto(pathToFileURL('dist/index.html').href+'?lang=en#medical');
   await p.click('a.case-enter[href*="cases/brain/"]');
   await p.waitForFunction(()=>!!window.brain);
   await p.click('.back-portfolio');
   await p.waitForFunction(()=>location.hash==='#medical');
 }
 assert.deepEqual(errors,[]);console.log('PASS: 8 scenes, tour, MRI crosshairs, HH, pairing, EN/ZH, mobile, offline, light theme, circuit comparison');
}finally{await browser.close()}
