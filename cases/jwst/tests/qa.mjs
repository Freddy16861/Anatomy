// Browser acceptance for the JWST case: every mode, real UI interactions, mobile, themes,
// reduced motion, the scroll story, offline export, zero errors and zero network requests.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const SHOTS = 'cases/jwst/shots';
await mkdir(SHOTS, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const errors = [], requests = [];
function watch(page) {
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
}
const pageUrl = file => pathToFileURL(path.resolve(file)).href+'?lang=zh-CN';
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const page = await context.newPage(); watch(page);
await page.goto(pageUrl('dist/cases/jwst/index.html'));
await page.waitForFunction(() => window.jwst, null, { timeout: 30000 });
await page.waitForTimeout(800);
const state = () => page.evaluate(() => window.jwst.state());
const stage = name => page.locator('.stage-wrap').screenshot({ path: `${SHOTS}/${name}.png` });

if (process.argv.includes('--cover')) {
  const cover = await page.evaluate(() => window.jwst.captureCover());
  assert.equal(cover.width, 3840); assert.equal(cover.height, 1800); assert.ok(cover.data.startsWith('data:image/webp;base64,'));
  const bytes = Buffer.from(cover.data.split(',')[1], 'base64'); await writeFile('cases/jwst/assets/cover.webp', bytes);
  console.log(`Native 3D cover rendered: 3840 × 1800, ${Math.round(bytes.length / 1024)} KB WebP.`);
  await browser.close(); process.exit(0);
}

await page.screenshot({ path: `${SHOTS}/desktop.png`, fullPage: true });
// 1. Representative pose of every mode.
const poses = [['deploy', 0], ['deploy', 0.3], ['deploy', 0.55], ['deploy', 1], ['explode', 1], ['optics', 1], ['thermal', 0.5], ['thermal', 0.02], ['align', 0.2], ['align', 0.5], ['align', 1], ['orbit', 0.25], ['orbit', 0.8]];
for (const [m, p] of poses) {
  await page.evaluate(([m, p]) => window.jwst.set(m, p), [m, p]); await page.waitForTimeout(150);
  const s = await state(); assert.equal(s.mode, m); assert.equal(s.progress, p);
  assert.equal(await page.locator(`button[data-mode="${m}"]`).getAttribute('aria-pressed'), 'true');
  await stage(`${m}-${p}`);
}
// 2. Mode-specific visibility rules.
await page.evaluate(() => window.jwst.set('orbit', 0.5)); let s = await state();
assert.equal(s.observatoryVisible, false); assert.equal(s.orbitVisible, true);
assert.equal(await page.locator('#orbit-labels').isVisible(), true);
await page.locator('button[data-mode="orbit"]').click(); await page.locator('#progress').fill('800'); await page.locator('[data-follow="craft"]').click(); await page.waitForTimeout(900);
await stage('orbit-closeup');
await page.locator('[data-follow="pair"]').click(); await page.waitForTimeout(900);
await stage('orbit-earth-l2');
await page.locator('#progress').fill('300'); await page.waitForTimeout(300); await stage('orbit-earth-l2-transfer');
await page.locator('[data-follow="none"]').click(); await page.waitForTimeout(800);
await page.evaluate(() => window.jwst.set('optics', 1)); s = await state();
assert.equal(s.visibleRays, true); assert.equal(s.observatoryVisible, true); assert.equal(s.orbitVisible, false);
await page.locator('#annotate').uncheck(); s = await state(); assert.equal(s.visibleRays, false); await page.locator('#annotate').check();
// 3. Thermal readouts follow the model; the safe range shows NASA's bracket.
await page.evaluate(() => window.jwst.set('thermal', 0.5)); s = await state();
assert.equal(s.pose.shadowed, true); assert.ok(s.safe[0] <= -45 && s.safe[1] >= 5);
assert.match(await page.locator('#m3').textContent(), /K/);
await page.evaluate(() => window.jwst.set('thermal', 0)); s = await state(); assert.equal(s.pose.shadowed, false);
assert.match(await page.locator('#m4').textContent(), /受照/);
await page.evaluate(() => window.jwst.set('thermal', 0.5));
await page.locator('[data-layers="1"]').click(); await page.waitForTimeout(100);
assert.equal(await page.locator('.heat-row').count(), 1);
await page.locator('.stage-wrap').screenshot({ path: `${SHOTS}/thermal-one-layer.png` });
await page.locator('[data-layers="5"]').click(); assert.equal(await page.locator('.heat-row').count(), 5);
// 4. Alignment: the FFT image reaches diffraction-limited quality.
await page.evaluate(() => window.jwst.set('align', 1)); s = await state();
assert.ok(s.psf.strehl > 0.8, `final Strehl ${s.psf.strehl}`);
await page.evaluate(() => window.jwst.set('align', 0.2)); s = await state(); assert.ok(s.psf.strehl < 0.05);
await page.evaluate(() => window.jwst.set('align', 0.05)); s = await state(); assert.equal(s.psf, null);
// 5. Optics controls: wavelength picks the instrument, metrics change.
await page.locator('[data-mode="optics"]').click(); await page.waitForTimeout(200);
const before = await page.locator('#m1').textContent();
await page.locator('#lambda').fill('900'); await page.waitForTimeout(100);
s = await state(); assert.equal(s.instrument, 'miri'); assert.ok(s.lambda > 15);
assert.notEqual(await page.locator('#m1').textContent(), before);
await page.locator('#instrument').selectOption('nirspec'); s = await state(); assert.equal(s.instrument, 'nirspec'); assert.ok(s.lambda >= 0.6 && s.lambda <= 5.3);
await page.evaluate(() => window.jwst.set('optics', 1)); await stage('optics-nirspec');
// 6. Real playback: play, pause, seek, event chips, keyboard.
await page.locator('[data-mode="deploy"]').click(); await page.waitForTimeout(700); // choosing a mode autoplays it
s = await state(); assert.equal(s.playing, true); assert.ok(s.progress > 0);
await page.locator('#play').click(); const paused = (await state()).progress; await page.waitForTimeout(300);
assert.equal((await state()).progress, paused, 'pause holds the pose');
await page.locator('[data-event="5"]').click(); s = await state();
assert.ok(s.pose.deploy.tower === 1 && s.pose.deploy.boomL === 0, 'tower chip seeks to the tower step');
assert.match(await page.locator('#event-title').textContent(), /伸展塔/);
await page.locator('#progress').fill('1000'); s = await state(); assert.equal(s.progress, 1);
await page.locator('#viewport').focus(); await page.keyboard.press('Home'); await page.waitForTimeout(80);
assert.equal((await state()).progress, 0);
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80); assert.ok((await state()).progress > 0);
// 7. System focus via list and via clicking the model; reset.
await page.evaluate(() => window.jwst.set('explode', 1));
for (const k of ['mirror', 'secondary', 'aos', 'backplane', 'isim', 'sunshield', 'tower', 'bus']) {
  await page.locator(`[data-system="${k}"]`).click(); await page.waitForTimeout(750);
  s = await state(); assert.equal(s.inspection, k); assert.equal(s.playing, false);
  assert.equal(await page.locator('#exit-focus').isVisible(), true);
  await stage(`system-${k}`);
}
await page.locator('#system-reset').click(); await page.waitForTimeout(700); assert.equal((await state()).inspection, null);
await page.evaluate(() => window.jwst.set('deploy', 1, { view: 'front' }));
const pt = await page.evaluate(() => window.jwst.project([-0.25, 4.25 + 1.33, 1.15]));
await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(700);
assert.equal((await state()).inspection, 'mirror', 'clicking a gold segment focuses the primary mirror');
await page.locator('#exit-focus').click(); await page.waitForTimeout(600);
// 8. Views and theme.
for (const v of ['front', 'side', 'top', 'bottom']) { await page.evaluate(v => window.jwst.view(v), v); await page.waitForTimeout(120); await stage(`view-${v}`); }
await page.locator('#theme').click(); await page.evaluate(() => window.jwst.set('deploy', 1)); await stage('light-deploy');
await page.evaluate(() => window.jwst.set('thermal', 0.5)); await stage('light-thermal');
await page.locator('#theme').click();
// 9. Scroll story moves the canvas into the sticky stage and drives the model.
// Scrolling in small steps matters: the stage must already be on screen when the canvas moves into it.
await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300); await page.mouse.move(2, 500);
for (let i = 0; i < 400 && !(await state()).story; i++) { await page.mouse.wheel(0, 80); await page.waitForTimeout(40); }
await page.waitForTimeout(300);
s = await state(); assert.equal(s.story, true); assert.equal(s.inView, true, 'story stage keeps rendering after a gradual scroll');
await page.locator('#story').scrollIntoViewIfNeeded();
const steps = await page.locator('[data-step]').count(); assert.equal(steps, 7);
const storyModes = [];
for (let i = 0; i < steps; i++) {
  await page.locator(`[data-step]:nth-child(${i + 1})`).evaluate(el => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(450);
  s = await state(); assert.equal(s.story, true); storyModes.push(s.mode);
  assert.equal(await page.locator('#story-stage canvas').count(), 1);
  if ([0, 3, 5, 6].includes(i)) await page.locator('.story').screenshot({ path: `${SHOTS}/story-${i + 1}.png`, clip: undefined });
}
assert.deepEqual([...new Set(storyModes)], ['deploy', 'thermal', 'optics', 'align', 'orbit']);
await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(500);
s = await state(); assert.equal(s.story, false); assert.equal(await page.locator('#viewport > canvas#scene').count(), 1);
assert.ok(s.renderer.calls > 0, 'scene renders after leaving the story');

// 10. Mobile layout, dark and light.
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const mp = await mobile.newPage(); watch(mp);
await mp.goto(pageUrl('dist/cases/jwst/index.html')); await mp.waitForFunction(() => window.jwst, null, { timeout: 30000 }); await mp.waitForTimeout(600);
await mp.screenshot({ path: `${SHOTS}/mobile.png`, fullPage: false });
for (const [m, p] of [['deploy', 1], ['align', 1], ['thermal', 0.5], ['optics', 1]]) { await mp.evaluate(([m, p]) => window.jwst.set(m, p), [m, p]); await mp.waitForTimeout(150); await mp.locator('.stage-wrap').screenshot({ path: `${SHOTS}/mobile-${m}.png` }); }
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
assert.ok(overflow <= 1, `no horizontal scroll on mobile (${overflow}px)`);
await mp.locator('#theme').click(); await mp.locator('.experiment').screenshot({ path: `${SHOTS}/mobile-light-controls.png` });
await mp.locator('#story').scrollIntoViewIfNeeded(); await mp.locator('[data-step]:nth-child(2)').evaluate(el => el.scrollIntoView({ block: 'center' })); await mp.waitForTimeout(500);
await mp.screenshot({ path: `${SHOTS}/mobile-story.png` });
await mobile.close();

// 11. Reduced motion: no autoplay, representative pose.
const calm = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
const cp = await calm.newPage(); watch(cp);
await cp.goto(pageUrl('dist/cases/jwst/index.html')); await cp.waitForFunction(() => window.jwst, null, { timeout: 30000 });
await cp.locator('[data-mode="align"]').click(); await cp.waitForTimeout(300);
let c = await cp.evaluate(() => window.jwst.state()); assert.equal(c.reduced, true); assert.equal(c.playing, false); assert.equal(c.progress, 1);
await calm.close();

// 12. Offline export opens on its own.
const ex = await browser.newPage(); watch(ex);
await ex.goto(pageUrl('dist/exports/jwst.html')); await ex.waitForFunction(() => window.jwst, null, { timeout: 30000 });
assert.equal((await ex.evaluate(() => window.jwst.state())).mode, 'deploy');
await ex.close();

assert.deepEqual(errors, [], 'no browser errors'); assert.deepEqual(requests, [], 'no network requests');
console.log(`JWST browser QA passed: ${poses.length} poses, 8 system focuses, model click, optics/thermal/alignment controls, playback & keyboard, 7-step scroll story, mobile (390 px), light theme, reduced motion, offline export; 0 errors, 0 network requests.`);
await browser.close();
