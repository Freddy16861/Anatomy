// Dev helper: screenshots of chosen states (not part of the acceptance run). Usage: node peek.mjs mode:p[:view] ...
import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';import path from 'node:path';import {mkdir} from 'node:fs/promises';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const out=process.env.PEEK_DIR||'cases/helion-polaris/shots/peek';await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:[...(process.env.SOFT?['--enable-unsafe-swiftshader']:['--use-angle=d3d11']),'--ignore-gpu-blocklist','--allow-file-access-from-files']});
const page=await (await browser.newContext({viewport:{width:1440,height:1000}})).newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
await page.goto(pathToFileURL(path.resolve('dist/cases/helion-polaris/index.html')).href+'?lang=zh-CN');await page.waitForFunction(()=>window.helion,{timeout:90000});
await page.locator('.stage-wrap').scrollIntoViewIfNeeded();
for(const arg of process.argv.slice(2)){const [m,p,v,extra]=arg.split(':');await page.evaluate(([m,p,v,extra])=>{window.helion.set(m,+p);if(v)window.helion.view(v);if(extra==='cut')window.helion.cut(true);if(extra&&extra!=='cut')window.helion.params(JSON.parse(extra.replace(/'/g,'"')));},[m,p,v,extra]);await page.waitForTimeout(+(process.env.WAIT||2500));
  await page.locator('#viewport').screenshot({path:`${out}/${arg.replace(/[:.]/g,'_')}.png`});}
if(errs.length)console.log('ERRORS',errs);console.log('done');await browser.close();
