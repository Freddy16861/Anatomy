// 世界模型案例的模型校验：物理、挡板碰撞、六步故事的结果，以及不穿模。运行：node cases/world-model-v1/tests/check.mjs
import assert from "node:assert/strict";
import * as M from "../src/model.mjs";

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

// 1. Physics: rolling energy, free flight, the bounce.
near(M.LAUNCH_V, Math.sqrt((10 / 7) * M.G * M.TABLE.drop + M.PUSH ** 2), 0.05, "launch speed follows v = √(10gh/7 + v0²)");
near(M.MEMO_X - M.LIP.x, M.LAUNCH_V * Math.sqrt((2 * (M.LIP.z - M.RIM_Z)) / M.G), 1e-9, "without the plate the ball crosses the rim height at v·√(2H/g)");
const hit = M.hitOf(true);
assert.ok(hit, "with the plate down the ball meets it");
assert.ok(hit.z > M.BAFFLE.z0 && hit.z < M.BAFFLE.z1, "and meets the plate's face, not its edge");
near(hit.vx, -M.BAFFLE.e * M.LAUNCH_V, 1e-9, "it bounces back with restitution e");
assert.equal(M.hitOf(false), null, "with the plate up nothing is hit");

// 2. Continuity and no pass-through for every run the story uses.
const runs = {
  react: M.runOf({ react: true }),
  memo: M.runOf({ bx: M.MEMO_X }),
  memoPlate: M.runOf({ baffle: true, bx: M.MEMO_X }),
  world: M.runOf({ baffle: true, bx: M.PLATE_X }),
  worldOpen: M.runOf({ baffle: false, bx: M.crossOf(false) }),
};
let samples = 0;
for (const [name, run] of Object.entries(runs)) {
  let prev = M.ballAt(0, run);
  for (let i = 1; i <= 4000; i++) {
    const t = i * 0.001, b = M.ballAt(t, run);
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.z), `${name}: finite at ${t}`);
    assert.ok(Math.hypot(b.x - prev.x, b.z - prev.z) < 0.6, `${name}: no jump at t=${t}`);
    assert.ok(b.z >= M.MAT_Z + M.BALL_R - 1e-9, `${name}: never sinks into the mat`);
    if (run.baffle) {
      const face = M.BAFFLE.x - M.BAFFLE.t / 2;
      const inSpan = b.z > M.BAFFLE.z0 - M.BALL_R && b.z < M.BAFFLE.z1 + M.BALL_R;
      assert.ok(!(inSpan && b.x + M.BALL_R > face + 0.01 && b.x - M.BALL_R < M.BAFFLE.x + M.BAFFLE.t / 2), `${name}: never passes through the plate (t=${t})`);
    }
    prev = b; samples++;
  }
  assert.deepEqual(M.ballAt(1.234, run), M.ballAt(1.234, run), `${name}: deterministic`);
}

// 3. The story's outcomes.
assert.equal(runs.react.kind, "miss", "② seeing-then-moving misses");
assert.ok(M.botFor(M.HOME_X) - M.ARM_X - M.BASKET_R > M.ballAt(99, runs.react).x + M.BALL_R + 1, "② the waiting basket is clear of the stopped ball");
assert.equal(runs.memo.kind, "catch", "③ the remembered spot catches the same ball");
assert.equal(runs.memoPlate.kind, "miss", "④ the remembered spot misses once the plate is down");
assert.equal(runs.world.kind, "catch", "⑤ the spot found in the small world catches");
assert.equal(runs.worldOpen.kind, "catch", "⑥ the small world also works with the plate up");
assert.ok(Math.abs(M.PLATE_X - M.MEMO_X) > 2 * M.CATCH_TOL, "the plate moves the landing far enough that memorising fails");
for (const run of [runs.memo, runs.memoPlate, runs.world]) assert.ok(M.arrivalOf(M.BOT_HOME, M.botFor(run.bx)) < run.tRim, "小推 is in place before the ball arrives");
for (const run of [runs.memo, runs.world]) {
  const end = M.ballAt(99, run);
  near(end.x, run.bx, 1e-6, "a caught ball settles on the basket axis");
  near(end.z, M.BASKET_FLOOR + M.BALL_R, 1e-6, "and rests on the basket floor");
}
// The basket never touches the lowered plate: its rim stays below the plate's bottom edge.
assert.ok(M.RIM_Z + 1 < M.BAFFLE.z0, "the basket passes under the plate");
console.log(`World-model checks passed: ${samples} ball samples over 5 runs, bounce physics, story outcomes (miss, catch, miss, catch, catch) and plate clearance.`);

// 4. The figure builds and carries every live part.
const { build } = await import("../figure.mjs");
const made = build();
for (const p of ["bot", "bot-front", "ball", "pin", "plate", "knob", "button", "spokes", "trail", "mini-basket", "mini-ball", "mini-plate", "eyes-open", "eyes-shut"]) assert.ok(made.body.includes(`data-part="${p}"`), `figure has ${p}`);
for (const face of ["calm", "happy", "miss", "memo", "sand"]) assert.ok(made.body.includes(`data-face="${face}"`), `screen has ${face}`);
assert.ok(made.body.includes("data-freeplay"), "free-play controls are present");
assert.ok(!/\bfetch\(|XMLHttpRequest|https?:\/\/(?!www\.w3\.org\/)/.test(made.script), "the live script makes no network references");
console.log("Figure build check passed.");
