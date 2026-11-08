// 世界模型案例的浏览器验收：线条端点、三种模式的关键姿态、明暗主题、手机布局、减少动态效果。
// 使用 Anatomy 技能自带的无头 Chrome 工具（开发工具，不打包进页面）；可用 ANATOMY_PATH 指定技能目录。
// 运行：node cases/world-model-v1/tests/qa.mjs   导出封面：加 --cover
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const ANATOMY = process.env.ANATOMY_PATH || join(homedir(), ".agents/skills/anatomy");
const PAGE_SRC = resolve("dist/cases/world-model-v1/index.html");
const SHOTS = "cases/world-model-v1/shots";
const TMP = resolve(".local-server");
mkdirSync(SHOTS, { recursive: true });
mkdirSync(TMP, { recursive: true });
assert.ok(existsSync(PAGE_SRC), "build first: npm run build");
// The page is English by default and these checks read the Chinese text, so run them on a copy that selects Chinese first.
const PAGE = join(TMP, "world-model-v1-zh.html");
writeFileSync(PAGE, readFileSync(PAGE_SRC, "utf8").replace("<head>", `<head><script>try{localStorage.setItem("fredgineer.lang","zh-CN")}catch(e){}</script>`));
assert.ok(existsSync(join(ANATOMY, "scripts/drive.mjs")), `Anatomy tools not found at ${ANATOMY}`);

function run(script, args) {
  const r = spawnSync(process.execPath, [join(ANATOMY, "scripts", script), ...args], { encoding: "utf8", timeout: 180000 });
  const out = (r.stdout || "") + (r.stderr || "");
  if (r.status !== 0) { console.error(out); throw new Error(`${script} failed`); }
  return out;
}
function drive(actions, extra = []) {
  const file = join(TMP, "wm-qa-actions.json");
  writeFileSync(file, JSON.stringify(actions));
  const out = run("drive.mjs", [PAGE, "--actions", file, ...extra]);
  assert.match(out, /console: clean/, "page console must be clean");
  return out;
}
const go = (i, phase, t, free) => ["eval", `wm.go(${i}, ${JSON.stringify(phase)}, ${t}${free ? ", " + JSON.stringify(free) : ""}); wm.state().text + " | " + wm.state().note`];

// 1. Line ends: every seam, tick and outline ends on something.
const lines = run("lines.mjs", [PAGE, "--out", `${SHOTS}/lines.png`]);
assert.match(lines, /line ends: 0 of/, "no floating line ends");
console.log(lines.split("\n").find((l) => l.startsWith("line ends")));

// 2. Every story step on desktop, and what the readout and the note say.
const poses = drive([
  ["wait", 600],
  go(0, "hold", 0), ["shot", `${SHOTS}/step1-task.png`, ".iso-plate", 1.5],
  go(1, "result", 1.2), ["shot", `${SHOTS}/step2-react.png`, ".iso-plate", 1.5],
  go(2, "result", 1.2), ["shot", `${SHOTS}/step3-memo.png`, ".iso-plate", 1.5],
  go(3, "run", 1.66), ["shot", `${SHOTS}/step4-hit.png`, ".iso-plate", 1.5],
  go(3, "result", 1.2), ["shot", `${SHOTS}/step4-miss.png`, ".iso-plate", 1.5],
  go(4, "imagine", 3.7), ["shot", `${SHOTS}/step5-imagine.png`, ".iso-plate", 1.5],
  go(4, "result", 1.2), ["shot", `${SHOTS}/step5-catch.png`, ".iso-plate", 1.5],
  go(5, "result", 1.2, { baffle: true, brain: "memo" }), ["shot", `${SHOTS}/step6-memo.png`, ".iso-plate", 1.5],
  go(5, "result", 1.2, { baffle: true, brain: "world" }),
  go(5, "result", 1.2, { baffle: false, brain: "world" }),
  go(0, "hold", 0), ["key", "ArrowRight"], ["wait", 200], ["eval", "wm.state().step"],
  go(3, "result", 1.2), ["click", "[data-action=restart]"], ["wait", 300], ["eval", "wm.state().step + ':' + wm.state().phase"], ["wait", 5200], ["eval", "'after:' + wm.state().step"],
  ["click", "#theme"], ["wait", 200], ["eval", "document.getElementById('wm-iso').dataset.theme"],
  go(4, "run", 1.5), ["shot", `${SHOTS}/desktop-light.png`, ".iso-plate", 1.5],
], ["--width", "1280"]);
for (const want of ["1 / 6 · 任务：接住球", "2 / 6 · 看到才动 · 没接住", "3 / 6 · 背答案 · 接住 ✓", "4 / 6 · 换个情况 · 没接住", "正好落进杯子 ✓", "5 / 6 · 小世界 · 接住 ✓", "背的答案只对没有挡板的那一道题", "小世界先演了一遍", "eval: 1", "\"0:enter\"", "\"after:1\"", "\"light\""]) assert.ok(poses.includes(want), `desktop poses show “${want}”`);

// 3. Phone: no sideways scroll, controls and note still there.
const phone = run("capture.mjs", [PAGE, "--out", `${SHOTS}/phone.png`, "--width", "390", "--scale", "2", "--wait", "1200"]);
assert.match(phone, /scrolls sideways: no/, "phone layout does not scroll sideways");

// 4. Reduced motion: a still, readable result with no tour running.
const still = run("capture.mjs", [PAGE, "--out", `${SHOTS}/reduced.png`, "--width", "1280", "--reduced", "--wait", "800", "--times", "1500"]);
assert.match(still, /readout "1 \/ 6 · 任务：接住球"/, "reduced motion opens on the first step");
assert.ok(!/readout over time:.*2 \/ 6/.test(still), "reduced motion does not start the tour");

// 5. The tour runs on its own when motion is allowed.
const tour = run("capture.mjs", [PAGE, "--out", `${SHOTS}/tour.png`, "--width", "1280", "--wait", "800", "--times", "5200"]);
assert.match(tour, /readout over time:.*2 \/ 6 · 看到才动/, "the idle tour moves on to step 2 by itself");

console.log("World-model browser QA passed: line ends, all 6 story steps, free play, keyboard, theme, phone, reduced motion and tour.");

// Optional: a native cover straight from the vector drawing (no upscaled screenshot).
if (process.argv.includes("--cover")) {
  const html = readFileSync(PAGE, "utf8");
  const svg = html.match(/<svg[^>]*class="iso-svg[^"]*wm-svg[\s\S]*?<\/svg>/)[0];
  const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  const cover = join(TMP, "wm-cover.html");
  writeFileSync(cover, `<!doctype html><meta charset="utf-8"><style>${css}\nhtml,body{margin:0;background:#f7f6f2}.cover{width:1280px;height:600px;overflow:hidden;position:relative}.cover svg{position:absolute;left:50%;top:50%;width:1180px;height:auto;transform:translate(-50%,-47%)}</style><body><div class="iso" data-theme="light"><div class="cover">${svg}</div></div></body>`);
  // Chrome renders the vector page at 3× device pixels: 1280 × 600 CSS px → 3840 × 1800.
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
  const chrome = process.env.CHROME_PATH || chromium.executablePath();
  const target = resolve("cases/world-model-v1/assets/cover.png");
  const r = spawnSync(chrome, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=1280,600", "--force-device-scale-factor=3", `--screenshot=${target}`, pathToFileURL(cover).href], { encoding: "utf8", timeout: 60000 });
  assert.equal(r.status, 0, r.stderr);
  const png = readFileSync(target);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [3840, 1800], "cover is 3840 × 1800");
  console.log(`Native vector cover rendered: 3840 × 1800, ${Math.round(png.length / 1024)} KB PNG.`);
}
