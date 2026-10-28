// World model bench: the single source of truth for motion, readouts and tests.
// No imports, so the build can inline this file into the page as plain script.
// Units: world units of the drawing (x along the bench, z up), seconds, a diagram
// gravity. The physics is real (a solid ball rolling without slipping, then free
// flight); the scale and the gravity value are chosen for a watchable pace.

export const G = 300;               // diagram gravity, units/s²
export const BALL_R = 4.5;
export const RAIL_R = 1.2;
export const RAIL_Y = 3.6;          // rail centrelines at y = ±RAIL_Y
export const RAIL_DROP = Math.sqrt((BALL_R + RAIL_R) ** 2 - RAIL_Y ** 2); // ball centre above rail centre
export const DIR = 1;               // the ball runs toward +x after the lip
export const ROUTE = [[-180, 120], [-150, 120], [-80, 60], [-54, 60]];    // ball-centre control points (x, z)
export const BEND = 18;
export const START_X = -152;        // ball rests against the gate pin here
export const PUSH = 6;              // speed the gate gives the ball, units/s
export const LIP = { x: -54, z: 60 };
export const RIM_Z = 40;            // basket rim; the catch happens where the ball centre crosses it
export const MAT_Z = 1;             // rubber mat top
export const MAT_DECEL = 700;       // the mat stops a missed ball quickly
export const BASKET_R = 14;         // rim radius
export const BASKET_FLOOR = 35.5;
export const CATCH_TOL = BASKET_R - BALL_R;   // centre may be this far from the basket axis
export const HOME_X = 86;          // basket x when 小推 waits
export const SPEED = 100;           // 小推's top speed along his rails
export const ARM_X = 24;            // basket axis sits this far toward the ramp from 小推's centre
export const TICK = 5;              // one ruler division in world units (the readout counts these)
// A clear guard plate that can be lowered into the flight path; the ball bounces back off it.
export const BAFFLE = { x: -6, t: 3, z0: 46, z1: 72, y0: -9, y1: 27, raise: 50, e: 0.55 };
export const H_DROP = ROUTE[0][1] - LIP.z;

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Ball-centre path with circular bends at every inner corner.
export function routePath(points = ROUTE, radius = BEND, perArc = 14) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const u = norm([a[0] - b[0], a[1] - b[1]]), w = norm([c[0] - b[0], c[1] - b[1]]);
    const turn = Math.acos(clamp(u[0] * w[0] + u[1] * w[1], -1, 1));
    const cut = radius / Math.tan(turn / 2);
    const p0 = [b[0] + u[0] * cut, b[1] + u[1] * cut], p1 = [b[0] + w[0] * cut, b[1] + w[1] * cut];
    const bis = norm([u[0] + w[0], u[1] + w[1]]);
    const centre = [b[0] + bis[0] * radius / Math.sin(turn / 2), b[1] + bis[1] * radius / Math.sin(turn / 2)];
    const a0 = Math.atan2(p0[1] - centre[1], p0[0] - centre[0]), a1 = Math.atan2(p1[1] - centre[1], p1[0] - centre[0]);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= perArc; k++) out.push([centre[0] + radius * Math.cos(a0 + da * k / perArc), centre[1] + radius * Math.sin(a0 + da * k / perArc)]);
  }
  out.push(points[points.length - 1]);
  return out;
}
function norm([x, y]) { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; }

// Arc-length table of the rolling part: energy conservation for a solid ball rolling
// without slipping, (7/10) v² = g Δz + (7/10) v0², so v = √(10/7 · g · Δz + v0²).
export function rollTable(path = routePath(), startX = START_X, v0 = PUSH) {
  const pts = [];
  let started = false;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    if (!started) {
      if ((b[0] - startX) * DIR < 0) continue;
      const t = (startX - a[0]) / (b[0] - a[0] || 1);
      pts.push([startX, a[1] + (b[1] - a[1]) * t]); started = true;
    }
    pts.push(b);
  }
  const z0 = pts[0][1];
  const speed = (z) => Math.sqrt((10 / 7) * G * (z0 - z) + v0 * v0);
  const rows = [{ t: 0, s: 0, x: pts[0][0], z: z0, v: v0 }];
  let t = 0, s = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const ds = Math.hypot(b[0] - a[0], b[1] - a[1]), n = 8;
    for (let k = 1; k <= n; k++) {
      const za = a[1] + (b[1] - a[1]) * (k - 1) / n, zb = a[1] + (b[1] - a[1]) * k / n;
      t += (ds / n) * 2 / (speed(za) + speed(zb));
      s += ds / n;
      rows.push({ t, s, x: a[0] + (b[0] - a[0]) * k / n, z: zb, v: speed(zb) });
    }
  }
  return { rows, launch: rows[rows.length - 1], drop: z0 - LIP.z };
}

export const TABLE = rollTable();
export const LAUNCH_T = TABLE.launch.t;
export const LAUNCH_V = TABLE.launch.v;
// Free flight from the lip: x = LIP.x + v·τ, z = LIP.z − g τ² / 2.
export const fallTime = (z) => Math.sqrt(2 * (LIP.z - z) / G);
// With the plate down, the ball meets its near face, keeps its downward speed and bounces back
// with restitution e.
export function hitOf(baffle) {
  if (!baffle) return null;
  const xFace = BAFFLE.x - BAFFLE.t / 2 - BALL_R;
  const tau = (xFace - LIP.x) / LAUNCH_V, z = LIP.z - 0.5 * G * tau * tau;
  if (z < BAFFLE.z0 || z > BAFFLE.z1) return null;
  return { tau, x: xFace, z, vz: -G * tau, vx: -BAFFLE.e * LAUNCH_V };
}
export function flightAt(tau, baffle) {
  const hit = hitOf(baffle);
  if (!hit || tau < hit.tau) return { x: LIP.x + LAUNCH_V * tau, z: LIP.z - 0.5 * G * tau * tau, vx: LAUNCH_V, bounced: false };
  const u = tau - hit.tau;
  return { x: hit.x + hit.vx * u, z: hit.z + hit.vz * u - 0.5 * G * u * u, vx: hit.vx, bounced: true };
}
// First time the ball centre comes down through height z.
export function timeDownTo(z, baffle) {
  const hit = hitOf(baffle);
  if (!hit || hit.z < z) return fallTime(z);
  const a = 0.5 * G, b = -hit.vz, c = z - hit.z;            // a u² + b u + c = 0, u > 0
  return hit.tau + (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
}
export const crossOf = (baffle) => flightAt(timeDownTo(RIM_Z, baffle), baffle).x;
export const MEMO_X = crossOf(false);     // where the ball crosses the rim height with no plate: the "remembered" spot
export const PLATE_X = crossOf(true);     // the same with the plate down

export function outcomeOf(basketX, baffle) {
  const err = basketX - crossOf(baffle);
  return { kind: Math.abs(err) <= CATCH_TOL ? "catch" : "miss", err };
}

// The whole run: where the ball is at time t for a basket at bx.
export function runOf({ baffle = false, bx = HOME_X, react = false } = {}) {
  const o = react ? { kind: "miss", err: Infinity } : outcomeOf(bx, baffle);
  const tRim = LAUNCH_T + timeDownTo(RIM_Z, baffle);
  const tMat = LAUNCH_T + timeDownTo(MAT_Z + BALL_R, baffle);
  const land = flightAt(tMat - LAUNCH_T, baffle);
  const tStop = tMat + Math.abs(land.vx) / MAT_DECEL;
  return { baffle, bx, react, kind: o.kind, err: o.err, cross: crossOf(baffle), tRim, tMat, tStop, end: o.kind === "catch" ? tRim + 0.9 : tStop + 0.7 };
}
export function ballAt(t, run) {
  if (t <= 0) return { x: TABLE.rows[0].x, z: TABLE.rows[0].z, phase: "rest" };
  if (t < LAUNCH_T) {
    const rows = TABLE.rows;
    let lo = 0, hi = rows.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (rows[mid].t < t) lo = mid; else hi = mid; }
    const a = rows[lo], b = rows[hi], f = (t - a.t) / (b.t - a.t || 1);
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, phase: "roll" };
  }
  if (run.kind === "catch" && t >= run.tRim) {
    // Inside the basket: keep falling at the speed it came in with, slide to the axis, rest on the floor.
    const u = t - run.tRim, tau = run.tRim - LAUNCH_T, at = flightAt(tau, run.baffle), hit = hitOf(run.baffle);
    const vIn = hit && tau >= hit.tau ? -hit.vz + G * (tau - hit.tau) : G * tau;
    const z = Math.max(BASKET_FLOOR + BALL_R, RIM_Z - vIn * u - 0.5 * G * u * u);
    return { x: at.x + (run.bx - at.x) * smooth(0, 0.42, u), z, phase: u > 0.42 ? "caught" : "drop" };
  }
  if (t < run.tMat) { const f = flightAt(t - LAUNCH_T, run.baffle); return { x: f.x, z: f.z, phase: f.bounced ? "bounce" : "fly" }; }
  const land = flightAt(run.tMat - LAUNCH_T, run.baffle);
  const u = t - run.tMat, stop = Math.abs(land.vx) / MAT_DECEL, w = Math.min(u, stop);
  const slide = Math.abs(land.vx) * w - 0.5 * MAT_DECEL * w * w;
  return { x: land.x + Math.sign(land.vx) * slide, z: MAT_Z + BALL_R, phase: u >= stop ? "stopped" : "mat" };
}

// 小推's centre x over time: ease from home to target, speed-limited, starting at `from`.
export function moveAt(t, home, target, from = 0.08) {
  const span = Math.abs(target - home) / SPEED + 0.2;
  return home + (target - home) * smooth(from, from + span, t);
}
export const arrivalOf = (home, target, from = 0.08) => from + Math.abs(target - home) / SPEED + 0.2;
export const BOT_HOME = HOME_X + ARM_X;                  // 小推's centre when the basket waits at HOME_X
export const botFor = (bx) => bx + ARM_X;
