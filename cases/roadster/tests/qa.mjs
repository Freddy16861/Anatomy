import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
await mkdir('cases/roadster/shots', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
const errors = [], requests = [];
const page = await context.newPage();
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
await page.goto(pathToFileURL(path.resolve('dist/cases/roadster/index.html')).href+'?lang=zh-CN');
await page.waitForFunction(() => window.roadster);
await page.waitForTimeout(1000);
await page.screenshot({ path: 'cases/roadster/shots/desktop.png', fullPage: true });
await page.locator('.stage-wrap').screenshot({ path: 'cases/roadster/shots/overview.png' });
if(process.argv.includes('--cover')) {
  const cover=await page.evaluate(()=>window.roadster.captureCover());
  assert.equal(cover.width,3840);assert.equal(cover.height,1800);assert.ok(cover.data.startsWith('data:image/webp;base64,'));
  const decoded=await page.evaluate(async src=>{const img=new Image();img.src=src;await img.decode();return [img.naturalWidth,img.naturalHeight];},cover.data);
  assert.deepEqual(decoded,[3840,1800]);
  const bytes=Buffer.from(cover.data.split(',')[1],'base64');await writeFile('cases/roadster/assets/cover.webp',bytes);
  console.log(`Native 3D cover rendered: 3840 × 1800, ${Math.round(bytes.length/1024)} KB WebP.`);
}
if (process.argv.includes('--first')) { console.log(JSON.stringify({ errors, requests, state: await page.evaluate(() => window.roadster.state()) })); await browser.close(); process.exit(0); }
if(process.argv.includes('--wheels')) {
  for(const side of [1,-1]) {
    await page.evaluate(()=>window.roadster.view('side'));await page.waitForTimeout(150);
    const b=await page.locator('#scene').boundingBox();
    if(side<0) {
      await page.mouse.move(b.x+b.width*.4,b.y+b.height*.5);await page.mouse.down();
      await page.mouse.move(b.x+b.width*.4+b.height*.5,b.y+b.height*.5,{steps:20});await page.mouse.up();await page.waitForTimeout(500);
    }
    const p=await page.evaluate(s=>window.roadster.project([1.48,.37,s*1.10]),side);
    await page.mouse.move(...p);await page.mouse.wheel(0,-1050);await page.waitForTimeout(650);
    await page.locator('.stage-wrap').screenshot({path:`cases/roadster/shots/wheel-face-${side}.png`});
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);console.log('Wheel close-ups captured on both sides; no browser errors or network requests.');
  await browser.close();process.exit(0);
}

const results = [];
for (const [mode, p] of [['explode', 1], ['inverted', 0.5], ['wall', 0.5], ['flight', 0.48], ['flight', 1]]) {
  await page.evaluate(([m, t]) => window.roadster.set(m, t), [mode, p]);
  await page.waitForTimeout(200);
  const state = await page.evaluate(() => window.roadster.state());
  assert.equal(state.mode, mode); assert.equal(state.progress, p);
  assert.equal(await page.locator('button[data-mode="' + mode + '"]').getAttribute('aria-pressed'), 'true');
  results.push({ mode, p, state });
  await page.locator('.stage-wrap').screenshot({ path: `cases/roadster/shots/${mode}-${p}.png` });
}
// Use real UI to verify animation, pause, seeking, replay, selection and repeat switches.
await page.evaluate(()=>window.roadster.set('explode',0));
const closures=await page.evaluate(()=>[
  window.roadster.probe([5,.40,0],[-1,0,0]),
  window.roadster.probe([-5,.70,0],[1,0,0]),
  window.roadster.probe([-5,.20,0],[1,0,0]),
  window.roadster.probe([1.9,-2,0],[0,1,0]),
  window.roadster.probe([-1,-2,0],[0,1,0])
]);
assert.ok(closures[0]?.point[0]>2.2,'front fascia blocks view into cabin');
assert.ok(closures[1]?.point[0]<-2.25&&closures[2]?.point[0]<-2.25,'rear fascia closes gaps');
assert.ok(closures[3]?.point[1]<.19&&closures[4]?.point[1]<.19,'front and rear undertrays close cabin');
for(const view of ['front','rear','frontLow','rearLow']) {
  await page.evaluate(v=>window.roadster.view(v),view);await page.waitForTimeout(150);
  await page.locator('.stage-wrap').screenshot({path:`cases/roadster/shots/closed-${view}.png`});
}
await page.evaluate(()=>window.roadster.set('explode',0));
for(const key of ['body','battery','drive','aero','thrust','running']) {
  await page.locator(`[data-system="${key}"]`).click();await page.waitForTimeout(850);
  const focused=await page.evaluate(()=>window.roadster.state());
  assert.equal(focused.inspection,key);assert.equal(focused.playing,false);
  assert.equal(await page.locator('#exit-focus').isVisible(),true);
  assert.equal(await page.locator('#cutaway').isChecked(),key!=='body');
  await page.locator('.stage-wrap').screenshot({path:`cases/roadster/shots/system-${key}.png`});
}
await page.locator('#system-reset').click();await page.waitForTimeout(850);
assert.equal(await page.evaluate(()=>window.roadster.state().inspection),null);
assert.equal(await page.locator('#cutaway').isChecked(),false);
assert.equal(await page.evaluate(()=>window.roadster.state().selected),'body');
await page.evaluate(()=>window.roadster.set('inverted',.5));
await page.locator('[data-view="top"]').click();await page.waitForTimeout(900);
let surface=await page.evaluate(()=>window.roadster.state());
assert.ok(surface.camera[1]>4.3);assert.equal(surface.stage.ceiling,true);assert.ok(surface.stage.opacity>=.18&&surface.stage.opacity<.3);
await page.locator('.stage-wrap').screenshot({path:'cases/roadster/shots/ceiling-through.png'});
await page.locator('[data-view="bottom"]').click();await page.waitForTimeout(900);
surface=await page.evaluate(()=>window.roadster.state());assert.equal(surface.stage.ceiling,true);assert.ok(surface.stage.opacity>.98);
await page.evaluate(()=>window.roadster.set('wall',.5));
await page.locator('#viewport').scrollIntoViewIfNeeded();
const orbitBox=await page.locator('#viewport').boundingBox();
const orbitX=orbitBox.x+orbitBox.width*.4,orbitY=orbitBox.y+orbitBox.height*.5;
const orbitSurfaces=[];
for(let i=0;i<8;i++) {
  await page.mouse.move(orbitX,orbitY);await page.mouse.down();await page.mouse.move(orbitX+orbitBox.height*.20,orbitY,{steps:8});await page.mouse.up();await page.waitForTimeout(220);
  const s=await page.evaluate(()=>window.roadster.state());assert.equal(s.stage.wall,true);orbitSurfaces.push(s.stage.opacity);
  if(s.stage.opacity<.3)await page.locator('.stage-wrap').screenshot({path:'cases/roadster/shots/wall-through.png'});
}
assert.ok(orbitSurfaces.some(o=>o<.3)&&orbitSurfaces.some(o=>o>.98),'orbit crosses both wall sides without hiding it');
await page.evaluate(()=>window.roadster.set('explode',1));
await page.locator('#restore').click();
await page.waitForTimeout(300);
assert.ok(await page.evaluate(()=>{const s=window.roadster.state();return s.playing&&s.progress>0&&s.progress<1;}),'restore animates backwards');
await page.waitForFunction(()=>window.roadster.state().progress===0,{timeout:5000});
assert.equal(await page.evaluate(()=>window.roadster.state().playing),false);
assert.equal(await page.locator('#restore').isDisabled(),true);
await page.evaluate(()=>window.roadster.set('explode',.45));
await page.locator('.toggle').click();
await page.locator('#system-reset').click();
await page.waitForFunction(()=>window.roadster.state().progress===0,{timeout:5000});
assert.equal(await page.locator('#cutaway').isChecked(),false,'restore closes cutaway');
await page.evaluate(()=>window.roadster.set('explode',0));
await page.locator('#configuration').selectOption('thrust');
await page.locator('.toggle').click();
let packaging=await page.evaluate(()=>window.roadster.state());
assert.equal(packaging.seatCount,2);assert.equal(packaging.storage.rear,true);assert.equal(packaging.storage.auxiliary,false);
await page.locator('.stage-wrap').screenshot({path:'cases/roadster/shots/thrust-storage.png'});
await page.locator('#configuration').selectOption('rocket');
packaging=await page.evaluate(()=>window.roadster.state());
assert.equal(packaging.seatCount,1);assert.equal(packaging.storage.auxiliary,true);
await page.locator('.stage-wrap').screenshot({path:'cases/roadster/shots/rocket-storage.png'});
await page.evaluate(()=>window.roadster.set('explode',1));
await page.locator('.stage-wrap').screenshot({path:'cases/roadster/shots/rocket-exploded.png'});
await page.locator('.toggle').click();
await page.evaluate(()=>window.roadster.set('wall',.5));
assert.equal(await page.evaluate(()=>window.roadster.state().flowVisible),true);
await page.locator('#airflow').uncheck();
assert.equal(await page.evaluate(()=>window.roadster.state().flowVisible),false);
await page.locator('#airflow').check();
for(const p of [.13,.36,.78,1]) {
  await page.evaluate(p=>window.roadster.set('flight',p),p);
  await page.locator('.stage-wrap').screenshot({path:`cases/roadster/shots/flight-forward-${p}.png`});
}
assert.equal(await page.locator('#configuration').isDisabled(),true);
assert.equal(await page.evaluate(()=>window.roadster.state().seatCount),1);
await page.evaluate(()=>window.roadster.set('flight',.13));
const startPoint=await page.evaluate(()=>{const s=window.roadster.state();return window.roadster.project([s.pose.x,s.pose.y,0]);});
await page.evaluate(()=>window.roadster.set('flight',.83));
const finishPoint=await page.evaluate(()=>{const s=window.roadster.state();return window.roadster.project([s.pose.x,s.pose.y,0]);});
assert.ok(finishPoint[0]-startPoint[0]>300,'forward jump visible against fixed camera');
await page.locator('button[data-mode="wall"]').click();
assert.equal(await page.locator('#restore').isHidden(),true);
await page.waitForTimeout(600);
const live = await page.evaluate(() => window.roadster.state()); assert.equal(live.playing, true); assert.ok(live.progress > 0);
await page.locator('#play').click();
const paused = await page.evaluate(() => window.roadster.state().progress); await page.waitForTimeout(220);
assert.equal(await page.evaluate(() => window.roadster.state().progress), paused);
await page.locator('#progress').fill('730');
assert.equal(await page.evaluate(() => window.roadster.state().progress), 0.73);
await page.locator('#replay').click(); await page.waitForTimeout(120);
assert.ok(await page.evaluate(() => window.roadster.state().progress < 0.12));
for (const mode of ['inverted', 'flight', 'explode', 'wall', 'flight', 'explode']) await page.locator(`button[data-mode="${mode}"]`).click();
await page.locator('[data-system="drive"]').click();
assert.equal(await page.evaluate(() => window.roadster.state().selected), 'drive');
assert.equal(await page.locator('#detail-title').textContent(), '后双电机');
assert.equal(await page.locator('#cutaway').isChecked(),true);
await page.locator('#exit-focus').click();await page.waitForTimeout(750);
await page.locator('.toggle').click(); assert.equal(await page.locator('#cutaway').isChecked(), true);
await page.locator('.toggle').click(); assert.equal(await page.locator('#cutaway').isChecked(), false);
await page.evaluate(() => window.roadster.set('explode', 0.7));
await page.locator('#theme').click(); await page.waitForTimeout(100);
await page.locator('.stage-wrap').screenshot({ path: 'cases/roadster/shots/light.png' });
await page.locator('#theme').click();
await page.evaluate(() => window.roadster.set('explode', 1));
const drivePoint = await page.evaluate(() => window.roadster.project([-2.53, 1.98, 0.32]));
await page.mouse.click(...drivePoint);
assert.equal(await page.evaluate(() => window.roadster.state().selected), 'drive', '3D component picking');
await page.locator('[data-view="bottom"]').click(); await page.waitForTimeout(850);
await page.locator('.stage-wrap').screenshot({ path: 'cases/roadster/shots/bottom.png' });
await page.locator('[data-view="iso"]').click(); await page.waitForTimeout(850);
// Close-up with the same mouse wheel control available to the reader.
const batteryPoint = await page.evaluate(() => window.roadster.project([0.1, 0.78, 0.3]));
await page.mouse.move(...batteryPoint); await page.mouse.wheel(0, -650); await page.waitForTimeout(500);
await page.locator('.stage-wrap').screenshot({ path: 'cases/roadster/shots/detail.png' });
await page.evaluate(() => window.roadster.set('flight', 0.8));
await page.locator('#play').click();
await page.waitForFunction(() => window.roadster.state().progress === 1, { timeout: 5000 });
assert.equal(await page.evaluate(() => window.roadster.state().pose.contact), true, 'played landing');
assert.equal(await page.evaluate(() => window.roadster.state().playing), false, 'stops after landing');
// Keyboard interaction without pointer dependency.
await page.locator('#viewport').focus(); await page.keyboard.press('End');
assert.equal(await page.evaluate(() => window.roadster.state().progress), 1);
await page.keyboard.press('Home'); assert.equal(await page.evaluate(() => window.roadster.state().progress), 0);
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);

await page.setViewportSize({ width: 390, height: 844 });
await page.evaluate(() => window.roadster.set('explode', 0)); await page.waitForTimeout(200);
await page.screenshot({ path: 'cases/roadster/shots/mobile.png', fullPage: true });
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'mobile overflow');
await page.locator('button[data-mode="flight"]').click(); await page.waitForTimeout(300);
assert.equal(await page.evaluate(() => window.roadster.state().mode), 'flight');
assert.ok(await page.locator('#play').isVisible());
await page.evaluate(()=>window.roadster.set('explode',0));
await page.locator('[data-system="battery"]').click();await page.waitForTimeout(1500);
assert.equal(await page.evaluate(()=>window.roadster.state().inspection),'battery');
const mobileFocus=await page.locator('#viewport').boundingBox();assert.ok(mobileFocus.y<844&&mobileFocus.y+mobileFocus.height>0,'mobile selection reveals model');
await page.locator('.stage-wrap').screenshot({path:'cases/roadster/shots/mobile-system-battery.png'});
await page.locator('#system-reset').click();
await page.evaluate(() => window.roadster.set('wall', 0.7));
await page.locator('.stage-wrap').screenshot({ path: 'cases/roadster/shots/mobile-wall.png' });

const quiet = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', offline: true });
const qp = await quiet.newPage(); await qp.goto(pathToFileURL(path.resolve('dist/cases/roadster/index.html')).href+'?lang=zh-CN');
await qp.waitForFunction(() => window.roadster); await qp.locator('button[data-mode="flight"]').click();
assert.equal(await qp.evaluate(() => window.roadster.state().playing), false);
assert.equal(await qp.evaluate(() => window.roadster.state().reduced), true);
await qp.locator('#progress').fill('900');
assert.equal(await qp.evaluate(() => window.roadster.state().progress), 0.9);
await qp.evaluate(()=>window.roadster.set('explode',.7));
await qp.locator('#restore').click();
assert.equal(await qp.evaluate(()=>window.roadster.state().progress),0,'reduced motion instant restore');
assert.equal(requests.length, 0, 'standalone HTML makes runtime network requests');
assert.deepEqual(errors, [], 'browser errors');
const report = { passed: true, checks: ['six systems reveal highlight and focus', 'exit focus restores whole car', 'mobile focus scrolls to model', 'animated full and partial restore', 'restore closes cutaway', 'reduced-motion instant restore', 'Thrust two seats and rear vessel', 'Rocket one seat and two vessels', 'configuration switches geometry', 'flight forces Rocket', 'suction airflow visible', 'airflow toggle restores solid view', 'fixed-camera forward jump', 'four modes', 'full-turn landing', 'animation advances', 'pause stable', 'seek', 'replay', 'repeat switches', 'system selection', '3D picking', 'cutaway', 'theme', 'bottom view', 'mouse wheel zoom', 'played landing and stop', 'keyboard', '390px layout', 'mobile mode buttons', 'reduced motion', 'offline file URL', 'zero runtime requests', 'zero browser errors'], results, errors, requests };
await writeFile('cases/roadster/shots/verification.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify({ passed: true, checks: report.checks, parts: results[0].state.parts, errors, requests }));
await browser.close();
