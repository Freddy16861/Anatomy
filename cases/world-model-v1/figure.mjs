// Fig 2 · 世界模型：小推接球。Drawn at build time with the vendored Anatomy kit.
// build() returns { body, css, script } for scripts/build.mjs; `node figure.mjs` writes a preview page.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../../vendor/anatomy/kit/lathe.mjs";
import { tubePieces, tubeSvg } from "../../vendor/anatomy/kit/tube.mjs";
import { kitScript } from "../../vendor/anatomy/scripts/inline-kit.mjs";
import * as M from "./src/model.mjs";
import { buildSync } from "esbuild";

const HERE = dirname(fileURLToPath(import.meta.url));
const WIDTH = 720;
const HEIGHT = 450;

// ---------- world plan ----------
const PLATE = { x: -206, y: -78, w: 384, d: 130, r: 10 };
const PLATE_H = 12, FOOT_H = 5;
const RAILS_Y = [-46, -30];
const RAIL_FROM = -12, RAIL_TO = 152;
const BOT = { y: -38, wheelR: 11, wheelZ: 15, drum: [-49, -27] };
const BODY = { y0: -51, y1: -25, z0: 26, z1: 64 };
const HEAD = { y0: -58, y1: -18, z0: 70, z1: 126, w: 64, r: 20 };
const SCREEN = { half: 25, z0: 78, z1: 118, r: 15, depth: 1.4 };
const CX0 = M.HOME_X + M.ARM_X;           // 小推's centre x at rest (home)
const BX0 = M.HOME_X;                     // basket axis x at rest
const MAT = { x: -50, y: -12, w: 136, d: 24, r: 3 };
const RULER = { x: -58, y: 16, w: 140, d: 7, r: 1 };
const GATE_X = M.START_X + M.BALL_R + 0.9;
const POSTS = [-58, -94, -120, -147, -176];

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [CX0, BOT.y, HEAD.z1 + 18], [CX0 + 40, -60, 120], [-188, 0, 128], [-188, 8, 120]],
  WIDTH, HEIGHT, { pad: 26, azimuth: 48 },
);
const V = G.viewOf(P);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const depth = (p) => G.dot3(p, V);
const planeOf = (y) => k.sideMatrix([0, y], 0, P, "left");
const flat = (x0, z0, x1, z1, r, steps = 6) => k.pathOf(k.roundedPlan({ x: x0, y: z0, w: x1 - x0, d: z1 - z0, r }, steps).map(([u, z]) => [u, -z]), true);
const yFrame = (x, y, z) => G.frameOf([x, y, z], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
const byDepth = (points) => [...points].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
const f1 = (v) => Math.round(v * 10) / 10;

// A convex rounded polygon (corner radius r) in a frame's u, v plane.
function roundedPoly(corners, r, per = 7) {
  const out = [];
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [corners[(i - 1 + n) % n], corners[i], corners[(i + 1) % n]];
    const u = unit2([a[0] - b[0], a[1] - b[1]]), w = unit2([c[0] - b[0], c[1] - b[1]]);
    const turn = Math.acos(Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1])));
    const cut = r / Math.tan(turn / 2);
    const bis = unit2([u[0] + w[0], u[1] + w[1]]);
    const centre = [b[0] + bis[0] * r / Math.sin(turn / 2), b[1] + bis[1] * r / Math.sin(turn / 2)];
    const p0 = [b[0] + u[0] * cut, b[1] + u[1] * cut], p1 = [b[0] + w[0] * cut, b[1] + w[1] * cut];
    const a0 = Math.atan2(p0[1] - centre[1], p0[0] - centre[0]);
    let da = Math.atan2(p1[1] - centre[1], p1[0] - centre[0]) - a0;
    while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let j = 0; j <= per; j++) out.push([centre[0] + r * Math.cos(a0 + da * j / per), centre[1] + r * Math.sin(a0 + da * j / per)]);
  }
  return out;
}
function unit2([x, y]) { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; }

// ---------- the bench ----------
function bench() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(PLATE, 24))) {
    out.push(S(k.cylinder(x, y, 7.5, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: "mid", inner: L(k.sideSeam(PLATE, -PLATE_H + 4, P, 8), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const screws = k.corners(PLATE, 11);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.3, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // rubber mat under the flight, and the ruler that counts from the lip
  out.push(S(k.slabOf(MAT, 0, 1, P, 3), { tone: "lo", crease: "none" }));
  out.push(L(k.planOutline(k.insetPlan(MAT, 2.5), 1, P, 3), { tone: "faint" }));
  out.push(S(k.slabOf(RULER, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const t = k.topTicks(M.LIP.x, M.LIP.x + 130, M.TICK, 2, RULER.y + 0.8, 0.6, [2, 3.8], P);
  out.push(L(t.minor, { tone: "lo" }), L(t.major, { tone: "mid" }));
  out.push(L(k.lineOnTop([M.LIP.x, RULER.y + 0.8], [M.LIP.x, RULER.y + RULER.d - 0.8], 0.6, P), { tone: "hi" }));
  out.push(D([at([RULER.x + 2, RULER.y + 3.5, 0.6]), at([RULER.x + RULER.w - 2, RULER.y + 3.5, 0.6])], { size: 0.45 }));
  // label plate with engraved rule lines
  const label = { x: 104, y: 30, w: 56, d: 14, r: 1.4 };
  out.push(S(k.slabOf(label, 0, 0.8, P, 3), { tone: "lo", crease: "none" }));
  out.push(L(k.planOutline(k.insetPlan(label, 1.6), 0.8, P, 3), { tone: "faint" }));
  out.push(L([34, 26, 18].map((w, i) => k.lineOnTop([label.x + 5, label.y + 3.6 + i * 3.2], [label.x + 5 + w, label.y + 3.6 + i * 3.2], 0.8, P)).join(""), { tone: "lo", free: true }));
  out.push(D([at([label.x + label.w - 4, label.y + 4, 0.8]), at([label.x + label.w - 4, label.y + label.d - 4, 0.8])], { size: 0.45 }));
  // mode selector: a knurled knob with three detents
  const knob = [-170, 30];
  out.push(S(k.cylinder(knob[0], knob[1], 11, 0, 1.2, P, 40), { tone: "lo" }));
  const marks = k.radialTicks(knob[0], knob[1], 12, 3, 1, 1.2, [2.2, 2.2], P, Math.PI * 1.25, Math.PI * 0.5);
  out.push(S(k.cylinder(knob[0], knob[1], 7.5, 1.2, 6, P, 40, 0.6), { tone: "mid" }));
  out.push(L(k.knurl(knob[0], knob[1], 7.5, 1.6, 6.8, 44, P), { tone: "lo" }));
  out.push(`<g data-part="knob">${L(knobPointer(0), { tone: "hi" })}</g>`);
  out.push(L(k.ring(knob[0], knob[1], 1.6, 7.2, P, 16), { tone: "mid" }));
  out.push(D([0, 1, 2].map((i) => { const a = Math.PI * 0.75 + i * Math.PI * 0.25; return at([knob[0] + Math.sin(a) * 9.6, knob[1] - Math.cos(a) * 9.6, 1.2]); }), { size: 0.55, tone: "mid" }));
  void marks;
  // run button
  const btn = [-142, 32];
  out.push(S(k.cylinder(btn[0], btn[1], 7, 0, 2, P, 32), { tone: "lo" }));
  out.push(`<g data-part="button">${S(k.cylinder(btn[0], btn[1], 5, 2, 3.2, P, 32, 0.5), { tone: "hi" })}</g>`);
  return out.join("");
}
function knobPointer(index) {
  const a = Math.PI * 0.75 + index * Math.PI * 0.25;
  return k.lineOnTop([-170 + Math.sin(a) * 1.8, 30 - Math.cos(a) * 1.8], [-170 + Math.sin(a) * 6.8, 30 - Math.cos(a) * 6.8], 7.2, P);
}

// 小推's own rails along x, behind the track
function botRails() {
  const out = [];
  for (const y of RAILS_Y) {
    out.push(S(k.slabOf({ x: RAIL_FROM, y: y - 1.5, w: RAIL_TO - RAIL_FROM, d: 3, r: 0.8 }, 0, 4, P, 3, 0.3), { tone: "mid" }));
    out.push(D([RAIL_FROM + 8, (RAIL_FROM + RAIL_TO) / 2, RAIL_TO - 8].map((x) => at([x, y, 4])), { size: 0.4 }));
  }
  for (const x of [RAIL_FROM - 6, RAIL_TO]) {
    out.push(S(k.slabOf({ x, y: -52, w: 6, d: 28, r: 1.2 }, 0, 9, P, 3, 0.5), { tone: "mid" }));
    out.push(D([at([x + 3, -48, 9]), at([x + 3, -28, 9])], { size: 0.45 }));
  }
  return out.join("");
}

// ---------- 小推 (built at home, moved with translateAlong) ----------
const cx = CX0, bx = BX0;
function botBack() {
  const out = [`<path class="iso-halo" d="${k.haloOf({ x: cx - 16, y: -52, w: 32, d: 28, r: 10 }, 0, 0.1, P)}" style="filter:blur(4px)"/>`];
  // drum wheel on both rails, fork plates and axle
  const back = G.frameOf([cx, BOT.drum[0] - 2, BOT.wheelZ], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  out.push(S(k.slabOf({ x: cx - 6, y: -53, w: 12, d: 2, r: 0.6 }, 9, BODY.z0 - 9 + 1, P, 2), { tone: "mid" }));
  out.push(S(G.disc(-0.8, 0, 3.2, back, P), { tone: "mid" }));
  const drum = G.frameOf([cx, BOT.drum[0], BOT.wheelZ], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  const width = BOT.drum[1] - BOT.drum[0];
  const ribs = G.ribsOf(drum, 0, width, BOT.wheelR, 28, P, { fade: [0.08, 0.5], seams: true });
  out.push(S(G.disc(0, width, BOT.wheelR, drum, P), { tone: "lo", inner: k.fadedSvg(ribs, { tone: "faint" }) }));
  out.push(S(G.disc(width, width + 0.6, BOT.wheelR - 1.4, drum, P), { tone: "lo" }));
  out.push(`<g transform="${planeOf(BOT.drum[1] + 0.6)}"><g data-part="spokes">${spokes(0)}</g></g>`);
  out.push(S(k.slabOf({ x: cx - 6, y: -25, w: 12, d: 2, r: 0.6 }, 9, BODY.z0 - 9 + 1, P, 2), { tone: "mid" }));
  const front = G.frameOf([cx, -23, BOT.wheelZ], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  out.push(S(G.disc(0, 1.4, 3.4, front, P), { tone: "mid" }));
  out.push(D([at([cx, -21.6, BOT.wheelZ])], { size: 0.5, tone: "hi" }));
  // guide shoes riding each rail
  for (const y of RAILS_Y) out.push(S(k.slabOf({ x: cx - 14, y: y - 2.4, w: 5, d: 4.8, r: 1 }, 4, 3, P, 2), { tone: "mid" }));
  // body: a tapered shell, two vents and a chest button
  const bodyFrame = G.frameOf([cx, BODY.y0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  const bodyPoly = roundedPoly([[-17, BODY.z0], [17, BODY.z0], [14, BODY.z1], [-14, BODY.z1]], 4.5);
  out.push(S(G.prismOf(bodyFrame, bodyPoly, 0, BODY.y1 - BODY.y0, P), { tone: "hi" }));
  const vents = [44, 49].map((z) => flat(cx - 8, z, cx + 8, z + 2.2, 1.1, 3)).join("");
  out.push(`<g transform="${planeOf(BODY.y1)}"><path class="iso-line" data-tone="faint" d="${flat(cx - 12, BODY.z0 + 4, cx + 12, BODY.z1 - 4, 3)}"/><path class="iso-line" data-tone="lo" d="${vents}"/></g>`);
  out.push(S(G.disc(0, 1.2, 2.6, G.frameOf([cx, BODY.y1, 34], [0, 1, 0], [1, 0, 0], [0, 0, 1]), P), { tone: "mid", className: "wm-accent" }));
  // neck and head
  out.push(S(k.cylinder(cx, BOT.y, 7, BODY.z1, HEAD.z0 - BODY.z1 + 1, P, 28), { tone: "mid" }));
  out.push(L(k.sideArc(cx, BOT.y, 7, BODY.z1 + 3, P, 18), { tone: "faint" }));
  // far ear first (the left one, which faces away)
  out.push(ear(-1));
  const headFrame = G.frameOf([cx, HEAD.y0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  const half = HEAD.w / 2;
  const headPoly = roundedPoly([[-half, HEAD.z0], [half, HEAD.z0], [half, HEAD.z1], [-half, HEAD.z1]], HEAD.r, 10);
  out.push(S(G.prismOf(headFrame, headPoly, 0, HEAD.y1 - HEAD.y0, P), { tone: "hi" }));
  out.push(screen());
  out.push(ear(1));
  // antenna
  out.push(S(k.cylinder(cx, BOT.y, 3, HEAD.z1 - 0.6, 2.4, P, 20), { tone: "mid" }));
  out.push(S(k.cylinder(cx, BOT.y, 0.9, HEAD.z1 + 1.8, 9, P, 12), { tone: "mid", crease: "none" }));
  out.push(S(G.sphereOf([cx, BOT.y, HEAD.z1 + 13.6], 3.2, P), { tone: "mid", className: "wm-accent" }));
  // arms: the left hangs, the right holds the basket out over the track
  out.push(arm([[cx - 15.5, BOT.y, 57], [cx - 22.5, BOT.y + 2, 53], [bx, -25, 47.5], [bx, -17.2, 42.9]], null));
  out.push(arm([[cx + 15.5, BOT.y, 57], [cx + 21, BOT.y + 1, 49], [cx + 22.5, BOT.y + 2.5, 39.5]], [cx + 22.5, BOT.y + 3, 36.6]));
  out.push(S(G.sphereOf([cx - 15.8, BOT.y, 57.6], 3.6, P), { tone: "mid" }));
  out.push(S(G.sphereOf([cx + 15.8, BOT.y, 57.6], 3.6, P), { tone: "mid" }));
  return out.join("");
}
function spokes(angle) {
  const zc = BOT.wheelZ;
  let d = "";
  for (let i = 0; i < 3; i++) {
    const a = angle + i * Math.PI * 2 / 3;
    d += `M${f1(cx + Math.cos(a) * 3.8)} ${f1(-(zc + Math.sin(a) * 3.8))}L${f1(cx + Math.cos(a) * 8.4)} ${f1(-(zc + Math.sin(a) * 8.4))}`;
  }
  return `<path class="iso-line" data-tone="mid" d="${d}"/><circle class="iso-line" data-tone="lo" cx="${f1(cx)}" cy="${f1(-zc)}" r="8.8" fill="none"/>`;
}
function ear(side) {
  const F = G.frameOf([cx + side * HEAD.w / 2 - side * 0.6, (HEAD.y0 + HEAD.y1) / 2, 100], [side, 0, 0], [0, 1, 0], [0, 0, 1]);
  return S(G.disc(0, 3.4, 7.5, F, P), { tone: "mid", inner: side > 0 ? L(G.circleOf(F, 3.4, 4, P), { tone: "faint" }) : "" });
}
function arm(points, hand) {
  const route = G.fillet(points, 6, 7, { P, tube: 2.3 });
  const pieces = tubePieces(route, 2.3, P, { maxLength: 400 });
  return pieces.map((p) => tubeSvg(p, { tone: "mid" })).join("") + (hand ? S(G.sphereOf(hand, 3.4, P), { tone: "mid" }) : "");
}

// The screen: a recess in the head's front face; everything on it lives in face coordinates.
const SCR = { k: 0.36, z0: 79, xc: -10 };     // the miniature: world → screen face, centred on the flight
const SX = (x) => cx + (x - SCR.xc) * SCR.k;  // world x → screen x (at rest)
const SZ = (z) => SCR.z0 + z * SCR.k;        // world z → screen height
const sp = (x, z) => [f1(SX(x)), f1(-SZ(z))];
function screen() {
  const y = HEAD.y1;
  const x0 = cx - SCREEN.half, x1 = cx + SCREEN.half;
  const shape = flat(x0, SCREEN.z0, x1, SCREEN.z1, SCREEN.r, 8);
  const ring = k.roundedPlan({ x: x0, y: SCREEN.z0, w: x1 - x0, d: SCREEN.z1 - SCREEN.z0, r: SCREEN.r }, 8);
  const { sinA } = k.cameraOf(P);
  const mx = (x0 + x1) / 2, mz = (SCREEN.z0 + SCREEN.z1) / 2;
  const tops = [], sides = [[], [], [], []];
  ring.forEach(([ax, az], i) => {
    const [bxx, bz] = ring[(i + 1) % ring.length];
    const len = Math.hypot(bxx - ax, bz - az) || 1;
    let [nx, nz] = [(bz - az) / len, -(bxx - ax) / len];
    if (nx * (mx - (ax + bxx) / 2) + nz * (mz - (az + bz) / 2) < 0) [nx, nz] = [-nx, -nz];
    if (nx <= 0 && nz <= 0) return;
    const quad = k.pathOf([at([ax, y, az]), at([bxx, y, bz]), at([bxx, y - SCREEN.depth, bz]), at([ax, y - SCREEN.depth, az])], true);
    if (nz >= nx) tops.push(quad); else sides[Math.min(3, Math.max(0, Math.floor(((nx * -sinA + 1) / 2) * 4)))].push(quad);
  });
  const route = M.routePath().map(([x, z]) => sp(x, z).join(" ")).join("L");
  const content = [
    `<path class="wm-glass" d="${shape}"/>`,
    // faces
    `<g data-face="calm" class="wm-face">${pill(-9)}${pill(9)}<path class="wm-glow" d="M${f1(cx - 5)} ${f1(-(SCREEN.z0 + 11))}q5 4 10 0"/></g>`,
    `<g data-face="happy" class="wm-face" opacity="0"><path class="wm-glow wm-thick" d="M${f1(cx - 13)} ${f1(-(mz + 1))}q4 -6 8 0M${f1(cx + 5)} ${f1(-(mz + 1))}q4 -6 8 0"/><path class="wm-glow" d="M${f1(cx - 7)} ${f1(-(SCREEN.z0 + 11))}q7 6 14 0"/></g>`,
    `<g data-face="miss" class="wm-face" opacity="0"><path class="wm-warn wm-thick" d="${cross(cx - 9, mz + 2, 4)}${cross(cx + 9, mz + 2, 4)}"/><path class="wm-warn" d="M${f1(cx - 8)} ${f1(-(SCREEN.z0 + 10))}l2.7 -2.4l2.7 2.4l2.7 -2.4l2.7 2.4l2.7 -2.4"/></g>`,
    // "背答案": he only remembers one spot, drawn as a cross over a ruler
    `<g data-face="memo" class="wm-face" opacity="0">`,
    `${pill(12.5, 0.42, SCREEN.z1 - 7)}${pill(17, 0.42, SCREEN.z1 - 7)}`,
    `<path class="wm-dim" d="M${sp(-190, 8).join(" ")}L${sp(100, 8).join(" ")}"/>`,
    `<path class="wm-glow" d="${Array.from({ length: 19 }, (_, i) => { const x = SX(-100 + i * 10); return `M${f1(x)} ${f1(-SZ(8))}v1.4`; }).join("")}"/>`,
    `<path class="wm-warn wm-thick" d="${cross(SX(M.MEMO_X), SZ(30), 3.4)}"/>`,
    `<text class="wm-screen-text" x="${f1(SX(M.MEMO_X))}" y="${f1(-SZ(62))}" text-anchor="middle">记住：落在这儿</text>`,
    `</g>`,
    // "小世界": a miniature of the whole bench that he plays forward, frame by frame
    `<g data-face="sand" class="wm-face" opacity="0">`,
    `<path class="wm-dim" d="M${sp(-190, M.MAT_Z).join(" ")}L${sp(100, M.MAT_Z).join(" ")}"/>`,
    `<path class="wm-glow" d="M${route}"/>`,
    `<path class="wm-glow wm-thick" data-part="mini-plate" opacity="0" d="M${sp(M.BAFFLE.x, M.BAFFLE.z0).join(" ")}L${sp(M.BAFFLE.x, M.BAFFLE.z1).join(" ")}"/>`,
    `<path class="wm-dim" data-part="trail" d=""/>`,
    `<path class="wm-glow" data-part="mini-basket" d=""/>`,
    `<g data-part="verdicts">${[0, 1].map((i) => `<path class="wm-glow wm-thick" data-verdict="${i}" d="" opacity="0"/>`).join("")}</g>`,
    `<circle class="wm-dot" data-part="mini-ball" r="1.7" cx="0" cy="0" opacity="0"/>`,
    `<g data-part="eyes-open">${pill(12.5, 0.42, SCREEN.z1 - 7)}${pill(17, 0.42, SCREEN.z1 - 7)}</g>`,
    `<path class="wm-glow" data-part="eyes-shut" opacity="0" d="M${f1(cx + 10.5)} ${f1(-(SCREEN.z1 - 6))}q2 1.5 4 0M${f1(cx + 15)} ${f1(-(SCREEN.z1 - 6))}q2 1.5 4 0"/>`,
    `</g>`,
    `<path class="wm-sheen" d="M${f1(x0 + 6)} ${f1(-(SCREEN.z1 - 7))}Q${f1(x0 + 7)} ${f1(-(SCREEN.z1 - 2))} ${f1(x0 + 16)} ${f1(-(SCREEN.z1 - 1.6))}"/>`,
  ].join("");
  return [
    `<clipPath id="wm-screen"><path transform="${planeOf(y)}" d="${shape}"/></clipPath>`,
    `<g clip-path="url(#wm-screen)">`,
    `<path class="iso-top" d="${tops.join("")}"/>`,
    ...sides.map((d, i) => (d.length ? `<path class="iso-shade" data-shade="${i}" d="${d.join("")}"/>` : "")),
    `<g transform="${planeOf(y - SCREEN.depth)}"><g id="wm-screen-content">${content}</g><path class="iso-line" data-tone="faint" d="${shape}"/></g>`,
    `</g>`,
    `<g transform="${planeOf(y)}"><path class="iso-line" data-tone="lo" d="${shape}"/><path class="iso-line" data-tone="faint" d="${flat(cx - HEAD.w / 2 + 4, HEAD.z0 + 4, cx + HEAD.w / 2 - 4, HEAD.z1 - 4, HEAD.r - 4, 10)}"/></g>`,
  ].join("");
}
function pill(dx, scale = 1, zc = (SCREEN.z0 + SCREEN.z1) / 2 + 3) {
  const w = 5.6 * scale, h = 9 * scale;
  return `<rect class="wm-fill" x="${f1(cx + dx - w / 2)}" y="${f1(-(zc + h / 2))}" width="${f1(w)}" height="${f1(h)}" rx="${f1(w / 2)}"/>`;
}
function cross(x, z, r) { return `M${f1(x - r)} ${f1(-(z + r))}L${f1(x + r)} ${f1(-(z - r))}M${f1(x + r)} ${f1(-(z + r))}L${f1(x - r)} ${f1(-(z - r))}`; }

// The basket: a turned cup with a rim band; the back wall is drawn before the ball and the
// front wall after it, through a clip of the cup's silhouette minus its opening.
const CUP = G.frameOf([bx, 0, M.RIM_Z - 9], [0, 0, 1], [1, 0, 0], [0, 1, 0]);
const CUP_PROFILE = [[0, 9.2], [1.6, 10.6, 1], [4.4, 12.1, 1], [7.2, 13.3, 1], [9, 14]];
function basketBack() {
  const cup = G.solidOf(CUP_PROFILE, CUP, P);
  const band = G.ringBand(8.4, 9.8, 13.2, 15, CUP, P);
  return [
    S(cup, { tone: "hi" }),
    S(band, { tone: "mid" }),
    S(k.slabOf({ x: bx - 3, y: -18.2, w: 6, d: 3.4, r: 0.8 }, 38.4, 4, P, 2, 0.3), { tone: "mid" }),
    D([at([bx - 1.6, -16.4, 42.4]), at([bx + 1.6, -16.4, 42.4])], { size: 0.4 }),
    `<path class="wm-cavity" d="${G.circleOf(CUP, 9.8, 13.2, P)}"/>`,
    L(G.circleOf(CUP, 2.4, 10.6, P), { tone: "faint" }),
  ].join("");
}
function basketFront() {
  const cup = G.solidOf(CUP_PROFILE, CUP, P);
  const band = G.ringBand(8.4, 9.8, 13.2, 15, CUP, P);
  const hole = G.circleOf(CUP, 9.8, 13.2, P);
  const rod = { x: bx, y: 16.4 };
  // The front wall is everything below the front half of the inner rim: the ball shows above it.
  const rim = Array.from({ length: 96 }, (_, i) => at(G.pointOf(CUP, 9.8, 13.2, (i / 96) * Math.PI * 2)));
  const li = rim.reduce((m, p, i) => (p[0] < rim[m][0] ? i : m), 0), ri = rim.reduce((m, p, i) => (p[0] > rim[m][0] ? i : m), 0);
  const chainOf = (from, to) => { const out = []; for (let i = from; ; i = (i + 1) % rim.length) { out.push(rim[i]); if (i === to) break; } return out; };
  const a1 = chainOf(li, ri), a2 = chainOf(ri, li);
  const lower = a1.reduce((s, p) => s + p[1], 0) / a1.length > a2.reduce((s, p) => s + p[1], 0) / a2.length ? a1 : [...a2].reverse();
  const L0 = lower[0], R0 = lower[lower.length - 1], bottom = Math.max(...rim.map((p) => p[1])) + 40;
  const wall = k.pathOf([[L0[0] - 9, L0[1]], ...lower, [R0[0] + 9, R0[1]], [R0[0] + 9, bottom], [L0[0] - 9, bottom]], true);
  void hole;
  return [
    `<clipPath id="wm-wall"><path d="${wall}"/></clipPath>`,
    `<g clip-path="url(#wm-wall)">${S(cup, { tone: "hi" })}${S(band, { tone: "mid" })}</g>`,
    // index rod: points at the ruler so the basket's place can be read
    S(k.slabOf({ x: rod.x - 2, y: 14.4, w: 4, d: 2.8, r: 0.6 }, 36.4, 3, P, 2), { tone: "mid" }),
    S(k.cylinder(rod.x, rod.y, 0.8, 2.2, 34.4, P, 12), { tone: "mid", crease: "none" }),
    S(k.cylinder(rod.x, rod.y, 1.6, 1.2, 1.4, P, 16), { tone: "hi" }),
  ].join("");
}

// ---------- the guard plate: a clear plate on a slider, lowered into the flight path ----------
const POST = { x: M.BAFFLE.x, y: M.BAFFLE.y1 + 4, r: 2.2, top: 128 };
function platePost() {
  return [
    S(k.cylinder(POST.x, POST.y, 5, 0, 1.8, P, 28), { tone: "lo" }),
    D(k.pointsAt([[POST.x - 3.6, POST.y + 2.6, 1.8], [POST.x + 3.6, POST.y + 2.6, 1.8]], P), { size: 0.4 }),
    S(k.cylinder(POST.x, POST.y, POST.r, 1.8, POST.top - 1.8, P, 18), { tone: "mid", crease: "none" }),
    L([30, 90].map((z) => k.sideArc(POST.x, POST.y, POST.r, z, P, 14)).join(""), { tone: "faint" }),
    S(k.cylinder(POST.x, POST.y, 3.2, POST.top, 2.4, P, 20), { tone: "mid" }),
  ].join("");
}
function plate() {
  const B = M.BAFFLE;
  const pane = { x: B.x - B.t / 2, y: B.y0, w: B.t, d: POST.y - 4 - B.y0, r: 0.6 };
  const slider = { x: POST.x - 4.5, y: POST.y - 4, w: 9, d: 8, r: 1.6 };
  const knob = G.frameOf([POST.x, slider.y + slider.d, (B.z0 + B.z1) / 2], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  return [
    S(k.slabOf(pane, B.z0, B.z1 - B.z0, P, 2, 0.3), { tone: "mid", className: "wm-acrylic" }),
    L(k.planOutline(k.insetPlan(pane, 0.4), B.z1, P, 2), { tone: "faint" }),
    S(k.slabOf({ x: pane.x - 0.4, y: pane.y + pane.d - 1, w: B.t + 0.8, d: 2.4, r: 0.4 }, B.z0 + 3, B.z1 - B.z0 - 6, P, 2), { tone: "mid" }),
    S(k.slabOf(slider, B.z0 + 4, B.z1 - B.z0 - 8, P, 3, 0.5), { tone: "mid" }),
    D(k.pointsAt([[slider.x + 2, slider.y + slider.d, B.z0 + 8], [slider.x + 2, slider.y + slider.d, B.z1 - 8]], P), { size: 0.4 }),
    S(G.disc(0, 2.6, 2.4, knob, P), { tone: "mid", inner: L(G.circleOf(knob, 2.6, 1.2, P), { tone: "faint" }) }),
  ].join("");
}

// ---------- the ramp ----------
const ROUTE2 = M.routePath();
const ROUTE3 = ROUTE2.map(([x, z]) => [x, 0, z]);
function offsetRoute(dy, drop) {
  return ROUTE2.map((p, i) => {
    const a = ROUTE2[Math.max(0, i - 1)], b = ROUTE2[Math.min(ROUTE2.length - 1, i + 1)];
    const [tx, tz] = unit2([b[0] - a[0], b[1] - a[1]]);
    let [nx, nz] = [-tz, tx]; if (nz < 0) [nx, nz] = [-nx, -nz];
    return [p[0] - nx * drop, dy, p[1] - nz * drop];
  });
}
function stations(spacing) {
  const out = [];
  let acc = spacing / 2;
  for (let i = 1; i < ROUTE2.length; i++) {
    const [a, b] = [ROUTE2[i - 1], ROUTE2[i]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (acc <= len) {
      const f = acc / len, [tx, tz] = unit2([b[0] - a[0], b[1] - a[1]]);
      let [nx, nz] = [-tz, tx]; if (nz < 0) [nx, nz] = [-nx, -nz];
      out.push({ p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], t: [tx, tz], n: [nx, nz] });
      acc += spacing;
    }
    acc -= len;
  }
  return out;
}
const TIE_TOP = M.RAIL_DROP + M.RAIL_R;     // below the ball centre, along the normal
function tieAt(st) {
  const o = [st.p[0] - st.n[0] * TIE_TOP, 0, st.p[1] - st.n[1] * TIE_TOP];
  const F = G.frameOf(o, [st.t[0], 0, st.t[1]], [0, 1, 0], [st.n[0], 0, st.n[1]]);
  return { key: depth(o), svg: S(G.prismOf(F, [[-7.5, -2.8], [7.5, -2.8], [7.5, 0], [-7.5, 0]], -1.7, 1.7, P), { tone: "mid" }), o, bottom: o[2] - 2.8 };
}
function rampBack() {
  const items = [];
  const ties = stations(10.5).map(tieAt);
  for (const x of POSTS) {
    const tie = ties.reduce((best, t) => (Math.abs(t.o[0] - x) < Math.abs(best.o[0] - x) ? t : best));
    const top = tie.bottom + 0.4;
    const px = tie.o[0];
    items.push({ key: depth([px, 0, 0]) - 0.5, svg: [
      S(k.cylinder(px, 0, 4.6, 0, 1.6, P, 24), { tone: "lo" }),
      S(k.cylinder(px, 0, 2.1, 1.6, top - 4.6, P, 18), { tone: "mid", crease: "none" }),
      L(k.sideArc(px, 0, 2.1, top * 0.55, P, 14), { tone: "faint" }),
      S(k.cylinder(px, 0, 3.2, top - 3, 3, P, 20), { tone: "mid" }),
    ].join("") });
  }
  // gate housing under the top flat
  const gate = ties.reduce((best, t) => (Math.abs(t.o[0] - GATE_X) < Math.abs(best.o[0] - GATE_X) ? t : best));
  items.push({ key: depth([GATE_X, 0, 100]) - 0.3, svg: S(k.slabOf({ x: GATE_X - 4, y: -4, w: 8, d: 8, r: 1.2 }, gate.bottom - 9, 9, P, 3, 0.4), { tone: "mid" }) + D([at([GATE_X - 2, 4, gate.bottom - 2]), at([GATE_X + 2, 4, gate.bottom - 2])], { size: 0.4 }) });
  items.sort((a, b) => a.key - b.key);
  const posts = items.splice(0).map((i) => i.svg).join("");
  for (const tie of ties) items.push(tie);
  // end block at the top
  const endZ = ROUTE2[0][1] - M.RAIL_DROP;
  items.push({ key: depth([-184, 0, endZ]), svg: S(k.slabOf({ x: -187, y: -8, w: 6, d: 16, r: 1 }, endZ - 9, 12, P, 3, 0.4), { tone: "mid" }) });
  items.sort((a, b) => a.key - b.key);
  const backRail = tubePieces(offsetRoute(-M.RAIL_Y, M.RAIL_DROP), M.RAIL_R, P, { maxLength: 400 }).map((p) => tubeSvg(p, { tone: "mid" })).join("");
  return posts + items.map((i) => i.svg).join("") + backRail;
}
function rampFront() {
  return tubePieces(offsetRoute(M.RAIL_Y, M.RAIL_DROP), M.RAIL_R, P, { maxLength: 400 }).map((p) => tubeSvg(p, { tone: "mid" })).join("");
}
function gatePin() {
  const top = M.TABLE.rows[0].z - 1;
  return `<g data-part="pin">${S(k.cylinder(GATE_X, 0, 0.9, top - 16, 16, P, 12), { tone: "mid", crease: "none" })}</g>`;
}
const BALL0 = [M.TABLE.rows[0].x, 0, M.TABLE.rows[0].z];
function balls() {
  const spares = [-161.6, -171.2].map((x) => S(G.sphereOf([x, 0, ROUTE2[0][1] - 0.02], M.BALL_R, P), { tone: "hi", className: "wm-ball" })).join("");
  return spares + `<g data-part="ball">${S(G.sphereOf(BALL0, M.BALL_R, P), { tone: "hi", lit: true, className: "wm-ball" })}</g>`;
}

// A magnified, flat view of the same screen content (a <use> of it), so the sandbox reads at any size.
function zoom() {
  const x0 = CX0 - SCREEN.half, w = SCREEN.half * 2, h = SCREEN.z1 - SCREEN.z0;
  return `<figure class="wm-zoom" aria-hidden="true"><svg viewBox="${x0} ${-SCREEN.z1} ${w} ${h}"><defs><clipPath id="wm-zoom-clip"><path d="${flat(x0, SCREEN.z0, x0 + w, SCREEN.z1, SCREEN.r, 8)}"/></clipPath></defs><g clip-path="url(#wm-zoom-clip)"><use href="#wm-screen-content"/></g><path class="wm-zoom-edge" d="${flat(x0, SCREEN.z0, x0 + w, SCREEN.z1, SCREEN.r, 8)}"/></svg><figcaption>小推的屏幕 · 放大</figcaption></figure>`;
}

// ---------- assemble ----------
export function build() {
  const svg = k.figureSvg({
    width: WIDTH, height: HEIGHT, className: "wm-svg",
    label: "一张试验台：右边是一条带两根圆轨的坡道，球从顶部的闸销处放出，滚下坡、从台口水平飞出。左后方，屏幕脸机器人小推骑在两条导轨上，右手托着一个接球杯。屏幕平时显示表情；学习和想象时屏幕变成一个小沙盘，画出它预测的球路和落点。",
    body: [
      bench(), botRails(),
      `<g data-part="bot">${botBack()}${basketBack()}</g>`,
      rampBack(), gatePin(), balls(),
      `<g data-part="bot-front">${basketFront()}</g>`,
      platePost(),
      `<g data-part="plate" transform="${k.translateAlong(P, [0, 0, M.BAFFLE.raise])}">${plate()}</g>`,
      rampFront(),
    ],
  });
  const body = k.plateHtml({
    fig: "Fig 2",
    title: "世界模型 · 小推接球",
    hint: "点「下一步」看故事 · 空格放一个球",
    readout: "1 / 6 · 任务：接住球",
    keys: [
      { mark: "lit", label: "球：每次从同一个地方放出" },
      { mark: "raised", label: "小推的屏幕：它脑子里在想什么" },
      { mark: "dashed", label: "屏幕里的小世界：缩小的试验台，一帧一帧往下演" },
    ],
    caption: "背答案只记住了一个落点，挡板一放下就不灵了；小世界懂球怎么滚、怎么飞、怎么撞板，所以没见过的情况也能先演一遍。球的运动按真实物理计算：滚动的实心球 v = √(10gh/7)，飞出后是抛体运动，撞到挡板按 0.55 的弹性系数弹回；重力和尺寸是示意比例。",
    body: `<div class="wm-layout"><div class="iso-stage" tabindex="0" role="group" aria-label="世界模型试验台。按右方向键或回车看下一步，按空格放一个球。">${svg}</div>
<aside class="wm-side">
<div class="wm-controls" role="toolbar" aria-label="讲解控制"><button type="button" data-action="prev">← 上一步</button><span class="wm-steps" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<i data-dot="${i}"></i>`).join("")}</span><button type="button" class="wm-primary" data-action="next">下一步 →</button><button type="button" data-action="replay">↺ 重演这一步</button><button type="button" data-action="restart">⏮ 从头看</button></div>
${zoom()}
<p class="wm-note" data-note aria-live="polite">这是小推。球会从坡上滚下来、飞出去，它要用杯子接住。</p>
<div class="wm-free" data-freeplay hidden role="toolbar" aria-label="自己试"><button type="button" data-action="plate" aria-pressed="false">挡板：升起</button><button type="button" data-brain="memo" aria-pressed="false">背答案</button><button type="button" data-brain="world" aria-pressed="true">小世界</button><button type="button" data-action="drop">放一个球</button></div>
</aside></div>`,
  });
  const model = readFileSync(join(HERE, "src/model.mjs"), "utf8").replace(/^export /gm, "");
  const live = readFileSync(join(HERE, "src/live.js"), "utf8")
    .replace("/*__CONST__*/", `const P = ${JSON.stringify(P)}; const CX0 = ${CX0}; const SCR = ${JSON.stringify(SCR)}; const BALL0 = ${JSON.stringify(BALL0)}; const WHEEL = { z: ${BOT.wheelZ}, r: ${BOT.wheelR} }; const SCREEN_HALF = ${SCREEN.half};`);
  // The page script is not bundled, so the i18n runtime and this case's English table are bundled separately and expose a global tr().
  const i18n = buildSync({
    stdin: { contents: `import { createTr } from "./src/i18n/core.js"; import EN from "./cases/world-model-v1/src/en.js"; globalThis.tr = createTr(EN);`, resolveDir: join(HERE, "../.."), loader: "js" },
    bundle: true, format: "iife", platform: "browser", target: ["es2020"], minify: true, write: false,
  }).outputFiles[0].text;
  return { body, css: k.ISO_CSS, script: i18n + "\n" + kitScript() + "\n" + model + "\n" + live };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { body, css, script } = build();
  const extra = readFileSync(join(HERE, "src/style.css"), "utf8");
  writeFileSync(join(HERE, "preview.html"), `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>世界模型 · 预览</title><style>${css}\n${extra}</style><body class="iso" data-theme="${process.argv.includes("--dark") ? "dark" : "light"}"><main class="wm-main">${body}</main><script type="module">${script.replace(/<\/script/gi, "<\\/script")}</script></body></html>`);
  console.log("wrote preview.html");
}
