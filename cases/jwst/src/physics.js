// Pure physics and geometry used by the page, the readouts and the tests. No Three.js, no DOM.
import { GEOM, INSTRUMENTS } from './data.js';

export const SIGMA = 5.670374e-8;
export const ARCSEC = Math.PI / 180 / 3600;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

// ---------- Primary mirror segment layout ----------
// 5 vertical columns of flat-top hexagons: 3 + 4 + 4 + 4 + 3 = 18, centre position left open.
export function segmentLayout() {
  const pitch = GEOM.segFlat + GEOM.segGap, colStep = pitch * Math.sqrt(3) / 2, out = [];
  for (let c = -2; c <= 2; c++) {
    const rows = c === 0 ? [-2, -1, 1, 2] : Math.abs(c) === 1 ? [-1.5, -0.5, 0.5, 1.5] : [-1, 0, 1];
    for (const r of rows) out.push({ id: out.length, column: c, wing: Math.abs(c) === 2 ? Math.sign(c) : 0, y: r * pitch, z: c * colStep });
  }
  return out;
}
export const SEGMENTS = segmentLayout();
export const pmSag = r2 => r2 / (2 * GEOM.pmROC);
export const pmFocal = () => GEOM.pmROC / 2;
export function hexContains(dy, dz, flat = GEOM.segFlat) {
  // flat-top hexagon in the (z, y) plane: flat edges at y = ±flat/2, points along z.
  const h = flat / 2, R = flat / Math.sqrt(3), ay = Math.abs(dy), az = Math.abs(dz);
  return ay <= h && az <= R && (az * Math.sqrt(3) / 2 + ay / 2) <= h;
}

// ---------- Optics ----------
export const diffractionLimit = (lambdaUm, D = 6.5) => 1.22 * lambdaUm * 1e-6 / D / ARCSEC * 1000; // mas
export const nyquistWavelength = (pixelArcsec, D = 6.5) => 2 * D * pixelArcsec * ARCSEC * 1e6;     // µm
export const plateScale = efl => 1 / efl / ARCSEC;                                                  // arcsec per metre
export const strehl = (rmsNm, lambdaUm) => Math.exp(-((2 * Math.PI * rmsNm * 1e-3 / lambdaUm) ** 2));
export function instrumentFor(lambdaUm, preferred) {
  const i = INSTRUMENTS[preferred];
  if (i && lambdaUm >= i.lo && lambdaUm <= i.hi) return preferred;
  return Object.keys(INSTRUMENTS).find(k => lambdaUm >= INSTRUMENTS[k].lo && lambdaUm <= INSTRUMENTS[k].hi) || null;
}
export function instrumentPixel(key, lambdaUm) {
  const i = INSTRUMENTS[key];
  return key === 'nircam' && lambdaUm > i.split ? i.pixelLW : i.pixel;
}

// Ray through the telescope. Coordinates are relative to the primary vertex (x forward).
// PM -> SM uses a true paraboloid reflection; SM onward bends toward the Cassegrain focus,
// tertiary, fine steering mirror and instrument pick-off (simplified positions).
export function opticalPath(y, z, instrument = 'nircam') {
  const f = pmFocal(), d = GEOM.pmSmDistance, r2 = y * y + z * z, sag = pmSag(r2);
  const P = [sag, y, z], F = [f, 0, 0];
  const s = (d - sag) / (f - sag); // fraction of P->F travelled at the secondary plane
  const S = [d, y + (F[1] - y) * s, z + (F[2] - z) * s];
  const C = [-0.25, -0.02 * Math.sign(y || 1), 0];
  const T = [-0.95, -0.06, 0];
  const M = [-0.45, -0.32, 0];
  const slot = INSTRUMENTS[instrument]?.slot || [0, 0, 0];
  const I = [-1.45 + slot[0], -0.75 + slot[1] * 0.6, slot[2] * 0.75];
  return { points: [[14, y, z], P, S, C, T, M, I], secondaryRadius: Math.hypot(S[1], S[2]) };
}

// ---------- Sunshield thermal network ----------
// One-dimensional radiative model: every layer exchanges heat with its neighbours through
// low-emissivity aluminium faces, and each gap leaks heat sideways to space through the open
// edges (the reason the layers are spaced apart). Two free coefficients are calibrated so the
// 5-layer result reproduces NASA's modelled extremes (383 K sun side, 36 K cold side).
export const THERMAL = { solar: 1361 / 1.01 ** 2, alphaSun: 0.62, epsFront: 0.80, epsAl: 0.03, epsBack: 0.03 };
const kGap = 1 / (2 / THERMAL.epsAl - 1);
function solveTridiagonal(a, b, c, d) {
  const n = d.length, cp = new Array(n), dp = new Array(n), x = new Array(n);
  cp[0] = c[0] / b[0]; dp[0] = d[0] / b[0];
  for (let i = 1; i < n; i++) { const m = b[i] - a[i] * cp[i - 1]; cp[i] = c[i] / m; dp[i] = (d[i] - a[i] * dp[i - 1]) / m; }
  x[n - 1] = dp[n - 1];
  for (let i = n - 2; i >= 0; i--) x[i] = dp[i] - cp[i] * x[i + 1];
  return x;
}
export function layerTemperatures(layers = 5, incidenceDeg = 0, leak = CALIBRATION.leak, absorb = CALIBRATION.absorb) {
  const n = Math.max(1, Math.round(layers)), q = absorb * THERMAL.solar * Math.max(0, Math.cos(incidenceDeg * Math.PI / 180));
  const a = [], b = [], c = [], d = [];
  for (let i = 0; i < n; i++) {
    const front = i === 0 ? THERMAL.epsFront : 0, back = i === n - 1 ? THERMAL.epsBack : 0;
    const gapsTouching = (i > 0) + (i < n - 1);
    a.push(i > 0 ? -kGap : 0); c.push(i < n - 1 ? -kGap : 0);
    b.push(front + back + gapsTouching * (kGap + leak));
    d.push(i === 0 ? q : 0);
  }
  return solveTridiagonal(a, b, c, d).map(u => Math.pow(Math.max(u, 0) / SIGMA, 0.25));
}
// Deterministic calibration (bisection) at module load.
export const CALIBRATION = (() => {
  let absorb = THERMAL.alphaSun, leak = 0.05;
  for (let pass = 0; pass < 6; pass++) {
    let lo = 1e-4, hi = 1;
    for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; layerTemperatures(5, 0, m, absorb)[4] > 36 ? lo = m : hi = m; }
    leak = (lo + hi) / 2;
    let alo = 0.05, ahi = 1;
    for (let i = 0; i < 80; i++) { const m = (alo + ahi) / 2; layerTemperatures(5, 0, leak, m)[0] < 383 ? alo = m : ahi = m; }
    absorb = (alo + ahi) / 2;
  }
  return { leak, absorb };
})();

// Sun direction for a pitch angle (degrees; + tilts the sun toward the boresight side).
export const sunDirection = pitchDeg => { const b = pitchDeg * Math.PI / 180; return [Math.sin(b), -Math.cos(b), 0]; };
// Height of the top (cold) layer above the core at planar position x (shallow V toward the ends).
export const shieldRise = x => GEOM.endRise * (Math.abs(x) / GEOM.shieldHalfWidth) ** 2;
export function shieldOutline(scale = 1, halfWidthFraction = 1) {
  const L = GEOM.shieldHalfLength * scale * halfWidthFraction + (1 - halfWidthFraction) * 0.45, W = GEOM.shieldHalfWidth * scale, k = GEOM.shieldCornerZ * scale * (0.25 + 0.75 * halfWidthFraction), bx = GEOM.shieldBoomX;
  return [[W, -k], [W, k], [bx, L], [-W, k], [-W, -k], [bx, -L]]; // (x, z)
}
// Half-span of the outline along z at planar position x (layer scale applied).
export function zmaxAt(x, scale = 1) {
  const L = GEOM.shieldHalfLength * scale, W = GEOM.shieldHalfWidth * scale, k = GEOM.shieldCornerZ * scale, bx = GEOM.shieldBoomX;
  return x >= bx ? L + (k - L) * (x - bx) / (W - bx) : L + (k - L) * (bx - x) / (W + bx);
}
export function insidePolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
// Critical cold-side points: secondary rim, top of primary, wing tips, upper strut.
export function criticalPoints() {
  const [x0, y0] = GEOM.pmVertex, top = 3 * (GEOM.segFlat + GEOM.segGap) / 2 + GEOM.segFlat / 2 + (GEOM.segFlat + GEOM.segGap) / 2;
  return [
    [x0 + GEOM.pmSmDistance + 0.1, y0 + GEOM.smDiameter / 2, 0],
    [x0 + GEOM.pmSmDistance + 0.1, y0 - GEOM.smDiameter / 2, 0],
    [x0 + pmSag(top * top), y0 + top, 0],
    [x0 + 0.3, y0 + 2, 3.1], [x0 + 0.3, y0 + 2, -3.1],
    [x0 - 1.7, y0 + 1.4, 0]
  ];
}
// Does a sun ray from point p reach the cold side without crossing the shield?
export function shadowed(point, pitchDeg) {
  const s = sunDirection(pitchDeg); // unit vector toward the sun
  const poly = shieldOutline(1); // the largest, sun-facing layer casts the shadow
  // March toward the sun until we cross the (curved) top layer surface.
  for (let t = 0; t < 40; t += 0.02) {
    const x = point[0] + s[0] * t, y = point[1] + s[1] * t, z = point[2] + s[2] * t;
    if (y <= GEOM.shieldBaseY + shieldRise(x)) return insidePolygon(x, z, poly);
  }
  return false;
}
export const coldSideShadowed = pitchDeg => criticalPoints().every(p => shadowed(p, pitchDeg));
export function shadowRange() {
  let lo = 0, hi = 0;
  while (lo > -89 && coldSideShadowed(lo - 0.25)) lo -= 0.25;
  while (hi < 89 && coldSideShadowed(hi + 0.25)) hi += 0.25;
  return [lo, hi];
}

// ---------- Orbit ----------
export const AU = 1.495978707e8;
export const MU_EARTH_MOON = (5.9722e24 + 7.342e22) / 1.98847e30;
export const l2Distance = () => AU * Math.cbrt(MU_EARTH_MOON / 3); // km, Hill-sphere approximation
// Distance curve during transfer: power-law fit through 0.8 million km at L+10 d and L2 at L+29.5 d.
export const TRANSFER_EXPONENT = Math.log(0.8e6 / 1.5e6) / Math.log(10 / 29.5);
export function distanceFromEarth(day) {
  if (day <= 0) return 0;
  if (day <= 29.5) return 1.5e6 * (day / 29.5) ** TRANSFER_EXPONENT;
  const phase = 2 * Math.PI * (day - 29.5) / 182;
  return 1.5e6 + 0.5e6 * Math.sin(phase) * 0.35; // halo excursion projected on the Earth line, illustrative
}

// ---------- Wavefront / PSF ----------
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export const SEGMENT_ERRORS = (() => {
  const r = rng(20220211);
  return SEGMENTS.map(seg => ({
    spot: [(r() - 0.5) * 4.6, (r() - 0.5) * 4.6],       // arcsec, scattered initial image positions
    defocus: 0.45 + r() * 0.6,                          // µm OPD peak, initial segment focus error
    piston: (r() - 0.5) * 6,                            // µm, initial height error
    fine: (r() - 0.5) * 0.16                            // µm, residual after coarse phasing
  }));
})();
export function fft1(re, im, n, offset, stride) {
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { const a = offset + i * stride, b = offset + j * stride; [re[a], re[b]] = [re[b], re[a]]; [im[a], im[b]] = [im[b], im[a]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = offset + (i + k) * stride, b = offset + (i + k + len / 2) * stride;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
export const PSF_N = 256, PSF_PUPIL_PX = 100, PSF_LAMBDA = 2.0;
export const pupilStep = () => 6.9 / PSF_PUPIL_PX; // metres per pupil pixel
export const psfPixelArcsec = (lambdaUm = PSF_LAMBDA) => lambdaUm * 1e-6 / (PSF_N * pupilStep()) / ARCSEC;
let pupilCache = null;
export function pupilMap() {
  if (pupilCache) return pupilCache;
  const n = PSF_N, dx = pupilStep(), seg = new Int8Array(n * n).fill(-1);
  const lower = [[-3.1, 1.2], [-3.1, -1.2]];
  for (let iy = 0; iy < n; iy++) for (let ix = 0; ix < n; ix++) {
    const y = (n / 2 - iy) * dx, z = (ix - n / 2) * dx;
    if (Math.hypot(y, z) < GEOM.smDiameter / 2 + 0.05) continue;         // secondary obscuration
    if (Math.abs(z) < 0.045 && y > 0) continue;                         // upper strut shadow
    if (lower.some(([sy, sz]) => { const L = Math.hypot(sy, sz), t = (y * sy + z * sz) / (L * L); return t > 0 && Math.abs(y * sz - z * sy) / L < 0.045; })) continue;
    for (const s of SEGMENTS) if (hexContains(y - s.y, z - s.z)) { seg[iy * n + ix] = s.id; break; }
  }
  return (pupilCache = seg);
}
// Build the complex pupil for an alignment pose and return the PSF intensity (peak-normalised
// against a perfect pupil) plus RMS wavefront error excluding segment tilts.
let perfectPeak = 0;
export function computePSF(pose, lambdaUm = PSF_LAMBDA) {
  const n = PSF_N, dx = pupilStep(), map = pupilMap(), re = new Float64Array(n * n), im = new Float64Array(n * n);
  const k = 2 * Math.PI / lambdaUm, pix = psfPixelArcsec(lambdaUm) * ARCSEC, R = GEOM.segFlat / 2;
  let sum = 0, sum2 = 0, count = 0;
  for (let iy = 0; iy < n; iy++) for (let ix = 0; ix < n; ix++) {
    const id = map[iy * n + ix]; if (id < 0) continue;
    const s = SEGMENTS[id], e = pose.segments[id], y = (n / 2 - iy) * dx - s.y, z = (ix - n / 2) * dx - s.z;
    const rho2 = (y * y + z * z) / (R * R);
    const opdFocus = e.piston + e.defocus * (rho2 - 0.5);                       // µm
    // Tilt in image arcsec -> OPD slope across the pupil (µm per metre).
    const opdTilt = (e.spot[0] * ARCSEC * ((ix - n / 2) * dx) + e.spot[1] * ARCSEC * ((n / 2 - iy) * dx)) * 1e6;
    const phase = k * (opdFocus + opdTilt);
    re[iy * n + ix] = Math.cos(phase); im[iy * n + ix] = Math.sin(phase);
    sum += opdFocus; sum2 += opdFocus * opdFocus; count++;
  }
  const mean = sum / count, rms = Math.sqrt(Math.max(0, sum2 / count - mean * mean)) * 1000;
  for (let r = 0; r < n; r++) fft1(re, im, n, r * n, 1);
  for (let c = 0; c < n; c++) fft1(re, im, n, c, n);
  const out = new Float32Array(n * n); let peak = 0;
  for (let iy = 0; iy < n; iy++) for (let ix = 0; ix < n; ix++) {
    const sy = (iy + n / 2) % n, sx = (ix + n / 2) % n, j = sy * n + sx, v = re[j] * re[j] + im[j] * im[j];
    out[iy * n + ix] = v; if (v > peak) peak = v;
  }
  if (!perfectPeak) perfectPeak = count * count; // |sum of unit phasors|^2 for a flat wavefront
  void pix;
  return { image: out, peak, strehlFFT: peak / perfectPeak, rmsNm: rms };
}
