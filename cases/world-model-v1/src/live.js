/*__CONST__*/
// Live code for 世界模型 · 小推接球: a six-step story, then free play.
// The model (inlined above) decides every position; this file only stages it.
const stage = document.querySelector(".iso-stage");
const svg = stage.querySelector("svg");
const root = stage.closest(".iso-plate") || document;
const $ = (sel) => svg.querySelector(sel);
const part = (name) => $(`[data-part="${name}"]`);
const bot = part("bot"), botFront = part("bot-front"), ball = part("ball"), pin = part("pin"), plateEl = part("plate");
const knob = $('[data-part="knob"] path'), button = part("button"), spokesEl = part("spokes");
const faces = Object.fromEntries([...svg.querySelectorAll("[data-face]")].map((el) => [el.dataset.face, el]));
const miniPlate = part("mini-plate"), trail = part("trail"), miniBasket = part("mini-basket"), miniBall = part("mini-ball");
const eyesOpen = part("eyes-open"), eyesShut = part("eyes-shut");
const verdicts = [...svg.querySelectorAll("[data-verdict]")];
const readout = root.querySelector("[data-readout]") || document.querySelector("[data-readout]");
const noteEl = root.querySelector("[data-note]") || document.querySelector("[data-note]");
const freeBox = root.querySelector("[data-freeplay]");
const btn = (sel) => root.querySelector(sel);
const still = matchMedia("(prefers-reduced-motion: reduce)");

const STEPS = [
  { title: tr("任务：接住球"), face: "calm", baffle: false,
    note: [tr("这是小推。球会从坡上滚下来、飞出去，它要用杯子接住。点「下一步」，看它怎么做。")] },
  { title: tr("看到才动"), face: "calm", baffle: false, run: { react: true },
    note: [tr("第一次：小推没有任何办法，只能等看见球再动。"), tr("球落地了它才看见、才开始跑——太晚了，没接住。")] },
  { title: tr("背答案"), face: "memo", baffle: false, run: { bx: MEMO_X },
    note: [tr("第二次：小推记住了上次球落在哪（屏幕上的 ✕），提前站过去。"), tr("一模一样的球，接住了！看起来，“背答案”就够了？")] },
  { title: tr("换个情况"), face: "memo", baffle: true, run: { bx: MEMO_X },
    note: [tr("现在放下一块透明挡板。小推还是按记住的 ✕ 去站……"), tr("球撞到挡板弹了回来，落空了。背的答案只对原来那一道题，情况一变就不灵。")] },
  { title: tr("小世界"), face: "sand", baffle: true, imagine: [MEMO_X, PLATE_X], run: { bx: PLATE_X },
    note: [tr("换个办法：小推脑子里有一个缩小的“小世界”，里面也有这块挡板。它闭上眼，先在里面把球一帧一帧演下去……"),
      tr("演完再去做：一次就接住。没人教过它挡板的事，它是在小世界里自己推出来的。")],
    think: [tr("站在 ✕ 那儿？演出来：球撞板弹回来，接不到 ✗　"), tr("站到挡板前面？演出来：正好落进杯子 ✓")] },
  { title: tr("自己试"), free: true, baffle: true,
    note: [tr("这就是世界模型：脑子里的小世界，懂规律，能预演。没见过的情况，也能先演一遍再动手。自己试试：放下或升起挡板，切换「背答案」和「小世界」，再放一个球。")] },
];
const ENTER = 1.1, THINK = 2.0, HOLD = 3.4;
const S = { step: 0, phase: "hold", t: 0, run: null, tour: !still.matches, botX: BOT_HOME, botFrom: BOT_HOME, ballFrom: null, plate: 1, plateFrom: 1,
  free: { baffle: true, brain: "world" }, w: { calm: 1, happy: 0, miss: 0, memo: 0, sand: 0 }, text: "", note: "" };

// ---------- screen geometry (face coordinates at rest) ----------
const n1 = (v) => Math.round(v * 10) / 10;
const sx = (x) => CX0 + (x - SCR.xc) * SCR.k, sz = (z) => -(SCR.z0 + z * SCR.k);
function cupAt(x) {
  const X = sx(x), Z = sz(RIM_Z), w = BASKET_R * SCR.k, h = 9 * SCR.k;
  return `M${n1(X - w)} ${n1(Z)}Q${n1(X - w * 0.8)} ${n1(Z + h)} ${n1(X)} ${n1(Z + h)}Q${n1(X + w * 0.8)} ${n1(Z + h)} ${n1(X + w)} ${n1(Z)}`;
}
const tickGlyph = (x, z) => `M${n1(x - 2.4)} ${n1(z)}l1.7 2l3.6 -4.2`;
const crossGlyph = (x, z) => `M${n1(x - 2)} ${n1(z - 2)}l4 4M${n1(x + 2)} ${n1(z - 2)}l-4 4`;
function trailOf(run, upTo) {
  let d = "";
  const from = LAUNCH_T * 0.7;
  if (upTo <= from) return "";
  for (let i = 0; i <= 36; i++) {
    const b = ballAt(from + (upTo - from) * i / 36, run);
    d += (i ? "L" : "M") + n1(sx(b.x)) + " " + n1(sz(b.z));
  }
  return d;
}
function spokesAt(angle) {
  let d = "";
  for (let i = 0; i < 3; i++) {
    const a = angle + i * Math.PI * 2 / 3;
    d += `M${n1(CX0 + Math.cos(a) * 3.8)} ${n1(-(WHEEL.z + Math.sin(a) * 3.8))}L${n1(CX0 + Math.cos(a) * 8.4)} ${n1(-(WHEEL.z + Math.sin(a) * 8.4))}`;
  }
  return d;
}
function knobAt(index) {
  const a = Math.PI * 0.75 + index * Math.PI * 0.25;
  return lineOnTop([-170 + Math.sin(a) * 1.8, 30 - Math.cos(a) * 1.8], [-170 + Math.sin(a) * 6.8, 30 - Math.cos(a) * 6.8], 7.2, P);
}

// ---------- what the current step wants ----------
const cur = () => STEPS[S.step];
const baffleNow = () => (cur().free ? S.free.baffle : cur().baffle);
function brainNow() {
  const st = cur();
  if (st.free) return S.free.brain;
  if (st.face === "memo") return "memo";
  if (st.face === "sand") return "world";
  return st.run && st.run.react ? "react" : "none";
}
function runFor() {
  const st = cur();
  if (st.free) return runOf({ baffle: S.free.baffle, bx: S.free.brain === "memo" ? MEMO_X : crossOf(S.free.baffle) });
  return st.run ? runOf({ baffle: st.baffle, ...st.run }) : null;
}
function restage(withRun) {
  S.botFrom = S.botX; S.plateFrom = S.plate;
  S.ballFrom = S.run ? ballAt(99, S.run) : null;
  S.run = withRun ? runFor() : null;
  S.phase = "enter"; S.t = 0;
  if (still.matches) settleStill();
  kick();
}
function begin(index, { keepTour = false } = {}) {
  if (!keepTour) S.tour = false;
  S.step = Math.max(0, Math.min(STEPS.length - 1, index));
  restage(!cur().free);
}
function drop() { if (cur().free) restage(true); else begin(S.step); }
function settleStill() {
  // Reduced motion: no animation, show where the step ends.
  S.plate = baffleNow() ? 0 : 1; S.botFrom = BOT_HOME; S.ballFrom = null;
  if (S.run) { S.phase = "result"; S.t = 1.2; } else { S.phase = "hold"; S.t = 0; }
}
const thinkTime = () => (cur().imagine ? cur().imagine.length * THINK : cur().free && S.run && S.free.brain === "world" ? THINK : 0);
function step(dt) {
  S.t += dt;
  if (S.phase === "enter" && S.t >= ENTER) { S.phase = S.run ? (thinkTime() ? "imagine" : "run") : "hold"; S.t = 0; }
  if (S.phase === "imagine" && S.t >= thinkTime()) { S.phase = "run"; S.t = 0; }
  if (S.phase === "run" && S.t >= S.run.end) { S.phase = "result"; S.t = 0; }
  if (S.tour && ((S.phase === "result" && S.t >= HOLD) || (S.phase === "hold" && S.t >= HOLD + (cur().free ? 3 : 0)))) {
    begin(S.step === STEPS.length - 1 ? 0 : S.step + 1, { keepTour: true });
  }
  return S.tour || S.phase === "enter" || S.phase === "imagine" || S.phase === "run" || (S.phase === "result" && S.t < 2);
}

// ---------- drawing ----------
const ease = (from, target, dt, sec) => (still.matches ? target : from + (target - from) * (1 - Math.exp(-dt / sec)));
function draw(dt) {
  const st = cur(), run = S.run, baffle = baffleNow(), brain = brainNow();
  let botX = BOT_HOME, b = { x: BALL0[0], z: BALL0[2] }, fade = 1, pinDown = false, press = 0;
  let face = st.free ? (brain === "memo" ? "memo" : "sand") : st.face, eyes = "open";
  let note = st.note[0], suffix = "";
  let mini = null, trailD = "", cup = null;
  const shown = [];
  const plateTarget = baffle ? 0 : 1;
  if (S.phase === "enter") {
    S.plate = S.plateFrom + (plateTarget - S.plateFrom) * smooth(0.1, 0.9, S.t / ENTER);
    botX = S.botFrom + (BOT_HOME - S.botFrom) * smooth(0, ENTER * 0.9, S.t);
    if (S.ballFrom && S.t < 0.4) { b = S.ballFrom; fade = 1 - smooth(0, 0.4, S.t); }
    else fade = S.ballFrom ? smooth(0.5, 0.95, S.t) : 1;
    pinDown = !!S.ballFrom && S.t < 0.5;
    if (st.free && S.run) note = S.free.brain === "world" ? tr("小推闭上眼，先在小世界里演一遍：球会落在哪？") : tr("小推照记住的 ✕ 去站……");
  } else S.plate = plateTarget;
  if (S.phase === "imagine") {
    face = "sand"; eyes = "shut";
    const options = st.free ? [crossOf(S.free.baffle)] : st.imagine;
    const k = Math.min(options.length - 1, Math.floor(S.t / THINK)), u = S.t - k * THINK;
    const sim = runOf({ baffle, bx: options[k] });
    const tm = LAUNCH_T * 0.7 + Math.min(1, u / (THINK * 0.75)) * (sim.end - 0.5 - LAUNCH_T * 0.7);
    mini = ballAt(tm, sim); trailD = trailOf(sim, tm); cup = options[k];
    options.forEach((x, i) => { if (i < k || (i === k && tm >= sim.tRim + 0.15)) shown.push({ i, x, ok: runOf({ baffle, bx: x }).kind === "catch" }); });
    note = st.think ? st.note[0] + st.think.slice(0, k + 1).join("") : tr("小推闭上眼，先在小世界里演一遍：球会落在哪？");
  }
  if (S.phase === "run" || S.phase === "result") {
    const t = S.phase === "run" ? S.t : run.end + S.t;
    pinDown = true; press = S.phase === "run" && S.t < 0.25 ? 1 : 0;
    const target = run.react ? BOT_HOME - 4 : botFor(run.bx);
    botX = moveAt(t, BOT_HOME, target, run.react ? run.tMat + 0.3 : 0.08);
    b = ballAt(t, run);
    const done = S.phase === "result" || b.phase === "caught" || b.phase === "stopped" || b.phase === "mat";
    if (brain === "world") {
      // the miniature runs a little ahead of the real ball: that is the prediction
      const ahead = Math.min(run.end, t + 0.35);
      mini = ballAt(ahead, run); trailD = trailOf(run, ahead); cup = run.bx;
      if (done) shown.push({ i: 1, x: run.bx, ok: run.kind === "catch" });
    }
    if (S.phase === "result" && S.t > 0.6) face = run.kind === "catch" ? "happy" : "miss";
    else if (run.react && (b.phase === "mat" || b.phase === "stopped")) face = "miss";
    if (done) {
      suffix = run.kind === "catch" ? tr(" · 接住 ✓") : tr(" · 没接住");
      if (!st.free) note = st.note[1] || st.note[0];
      else if (run.kind === "catch") note = S.free.brain === "world" ? tr("接住了 ✓　小世界先演了一遍，知道球会落在哪。") : tr("接住了 ✓　背的答案正好对上这道题（没有挡板）。");
      else note = S.free.brain === "memo" ? tr("没接住 ✗　背的答案只对没有挡板的那一道题。") : tr("没接住 ✗");
    } else if (st.free) note = S.free.brain === "world" ? tr("照小世界演出来的位置站好，放球！") : tr("照记住的 ✕ 站好，放球！");
  }
  S.botX = botX;
  const shift = translateAlong(P, [botX - CX0, 0, 0]);
  bot.setAttribute("transform", shift); botFront.setAttribute("transform", shift);
  spokesEl.querySelector("path").setAttribute("d", spokesAt(-(botX - CX0) / WHEEL.r));
  ball.setAttribute("transform", translateAlong(P, [b.x - BALL0[0], 0, b.z - BALL0[2]]));
  ball.setAttribute("opacity", fade.toFixed(3));
  pin.setAttribute("transform", translateAlong(P, [0, 0, pinDown ? -11 : 0]));
  button.setAttribute("transform", translateAlong(P, [0, 0, -1.4 * press]));
  plateEl.setAttribute("transform", translateAlong(P, [0, 0, BAFFLE.raise * S.plate]));
  knob.setAttribute("d", knobAt(brain === "memo" ? 1 : brain === "world" ? 2 : 0));
  for (const key of Object.keys(S.w)) {
    S.w[key] = ease(S.w[key], key === face ? 1 : 0, dt, 0.12);
    faces[key].setAttribute("opacity", S.w[key].toFixed(3));
  }
  eyesOpen.setAttribute("opacity", eyes === "open" ? "1" : "0");
  eyesShut.setAttribute("opacity", eyes === "shut" ? "1" : "0");
  miniPlate.setAttribute("opacity", S.plate < 0.5 ? "1" : "0");
  trail.setAttribute("d", trailD);
  miniBasket.setAttribute("d", cup === null ? "" : cupAt(cup));
  if (mini) { miniBall.setAttribute("cx", n1(sx(mini.x))); miniBall.setAttribute("cy", n1(sz(mini.z))); miniBall.setAttribute("opacity", "1"); }
  else miniBall.setAttribute("opacity", "0");
  verdicts.forEach((v) => v.setAttribute("opacity", "0"));
  shown.forEach(({ i, x, ok }) => {
    const el = verdicts[Math.min(i, verdicts.length - 1)], X = sx(x), Z = sz(RIM_Z) - 6;
    el.setAttribute("d", ok ? tickGlyph(X, Z) : crossGlyph(X, Z));
    el.setAttribute("class", ok ? "wm-glow wm-thick" : "wm-warn wm-thick");
    el.setAttribute("opacity", "1");
  });
  const text = `${S.step + 1} / ${STEPS.length} · ${st.title}${suffix}`;
  if (text !== S.text) { S.text = text; if (readout) readout.textContent = text; stage.setAttribute("aria-valuetext", text); }
  if (noteEl && note !== S.note) { S.note = note; noteEl.textContent = note; }
  root.querySelectorAll("[data-dot]").forEach((d) => d.toggleAttribute("data-on", Number(d.dataset.dot) === S.step));
  const prevBtn = btn('[data-action="prev"]'), nextBtn = btn('[data-action="next"]'), replay = btn('[data-action="replay"]');
  if (prevBtn) prevBtn.disabled = S.step === 0;
  if (nextBtn) nextBtn.disabled = S.step === STEPS.length - 1;
  if (replay) replay.hidden = !!st.free || !st.run;
  const restart = btn('[data-action="restart"]'); if (restart) restart.hidden = S.step === 0 && !S.tour;
  if (freeBox) freeBox.hidden = !st.free;
  const plateBtn = btn('[data-action="plate"]');
  if (plateBtn) { plateBtn.textContent = S.free.baffle ? tr("挡板：已放下") : tr("挡板：已升起"); plateBtn.setAttribute("aria-pressed", String(S.free.baffle)); }
  root.querySelectorAll("[data-brain]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.brain === S.free.brain)));
}

// ---------- loop ----------
let frame = 0, last = 0, visible = false;
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  const going = step(dt);
  draw(dt);
  frame = visible && going && !still.matches ? requestAnimationFrame(tick) : 0;
}
function kick() { if (still.matches) { draw(1); return; } if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } }
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) kick(); }, { rootMargin: "120px 0px" }).observe(stage);

const goNext = () => begin(S.step + 1), goPrev = () => begin(S.step - 1);
const togglePlate = () => { S.tour = false; S.free.baffle = !S.free.baffle; restage(false); };
stage.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); goNext(); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); goPrev(); }
  else if (e.key === " ") { e.preventDefault(); S.tour = false; drop(); }
  else if ((e.key === "p" || e.key === "P") && cur().free) togglePlate();
});
stage.addEventListener("click", () => { stage.focus(); S.tour = false; if (cur().free) drop(); });
const on = (sel, fn) => { const el = btn(sel); if (el) el.addEventListener("click", fn); };
on('[data-action="next"]', goNext);
on('[data-action="prev"]', goPrev);
on('[data-action="replay"]', () => begin(S.step));
// From the top: back to step 1 and let the whole story play on its own.
on('[data-action="restart"]', () => { S.tour = !still.matches; begin(0, { keepTour: true }); });
on('[data-action="drop"]', () => { S.tour = false; drop(); });
on('[data-action="plate"]', togglePlate);
root.querySelectorAll("[data-brain]").forEach((x) => x.addEventListener("click", () => { S.tour = false; S.free.brain = x.dataset.brain; draw(1); }));
still.addEventListener("change", () => { if (still.matches) { S.tour = false; settleStill(); draw(1); } else kick(); });

// A stable hook for the acceptance checks: no network, no timers.
window.wm = {
  go(index, phase = "result", t = 1.2, free) {
    S.tour = false; S.step = index; if (free) Object.assign(S.free, free);
    S.run = phase === "hold" ? null : runFor(); S.ballFrom = null; S.botFrom = BOT_HOME;
    S.plateFrom = baffleNow() ? 0 : 1; S.plate = S.plateFrom;
    S.phase = phase; S.t = t; draw(1); return this.state();
  },
  state() { return { step: S.step, phase: S.phase, t: S.t, text: S.text, note: S.note, botX: S.botX, plate: S.plate, free: { ...S.free }, kind: S.run && S.run.kind }; },
};
if (still.matches) settleStill();
draw(1);

// Wide screens: bring the whole card into view on load, so the bench, the controls and the screen are seen together.
if (document.getElementById("wm-iso") && innerWidth > 860) {
  const box = root.getBoundingClientRect();
  if (box.bottom > innerHeight && box.height < innerHeight) window.scrollTo({ top: scrollY + box.top - Math.max(8, (innerHeight - box.height) / 2), behavior: "instant" });
}

// The page's theme button switches the figure and the page together.
const themeButton = document.getElementById("theme");
const isoRoot = document.getElementById("wm-iso");
if (themeButton && isoRoot) themeButton.addEventListener("click", () => {
  const dark = isoRoot.dataset.theme !== "dark";
  isoRoot.dataset.theme = dark ? "dark" : "light";
  document.body.classList.toggle("wm-dark", dark);
  document.body.classList.toggle("dark", dark);
});
