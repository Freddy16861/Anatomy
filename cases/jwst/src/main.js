import { tr } from './i18n.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createObservatory } from './model.js';
import { MODES, sample, deployDay, SIDEREAL_YEAR } from './motion.js';
import { SYSTEMS, EVENTS, INSTRUMENTS, ALIGN_STEPS, FACTS, LAUNCH_UTC } from './data.js';
import { clamp, diffractionLimit, nyquistWavelength, instrumentFor, instrumentPixel, strehl, computePSF, PSF_N, psfPixelArcsec, layerTemperatures, shadowRange, l2Distance, coldSideShadowed } from './physics.js';
import { createRays, createThermal, createOrbit, createStars, lineMaterials } from './overlays.js';

const $ = id => document.getElementById(id);
const fmt = (n, d = 0) => n.toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
const icons = {
  deploy: '<path d="M16 3v26M9 8l7-5 7 5M4 20h24M7 20l-3 6h24l-3-6"/><path d="M12 13h8v7h-8z"/>',
  explode: '<path d="m4 10 12-6 12 6-12 6zM4 17l12 6 12-6M4 24l12 6 12-6M16 16v4M16 23v4"/>',
  optics: '<path d="M3 9h12l10 7M3 16h12l10 0M3 23h12l10-7"/><path d="M15 5c2 7 2 15 0 22M25 13v6"/>',
  thermal: '<path d="M4 25h24M6 21h20M8 17h16"/><path d="M16 3v8m-4-4 4 4 4-4"/><circle cx="16" cy="29" r="1"/>',
  align: '<path d="M10 6l6-3 6 3v6l-6 3-6-3zM4 16l6-3 6 3v6l-6 3-6-3zM16 16l6-3 6 3v6l-6 3-6-3z"/><circle cx="16" cy="16" r="1.5"/>',
  orbit: '<circle cx="8" cy="16" r="4"/><circle cx="22" cy="16" r="1.4"/><ellipse cx="25" cy="16" rx="3" ry="7"/><path d="M12 16h16"/>'
};
Object.entries(MODES).forEach(([key, item], i) => {
  const b = document.createElement('button'); b.className = 'mode-button'; b.dataset.mode = key; b.setAttribute('aria-pressed', 'false');
  b.innerHTML = `<span class="mode-icon"><svg viewBox="0 0 32 32" aria-hidden="true">${icons[key]}</svg></span><span class="mode-label"><strong>${item.title}</strong><small>${item.en}</small></span><span class="mode-number">0${i + 1}</span>`;
  $('modes').append(b);
});
Object.entries(SYSTEMS).forEach(([key, item]) => {
  const b = document.createElement('button'); b.className = 'system-button'; b.dataset.system = key; b.setAttribute('aria-pressed', 'false');
  b.innerHTML = `<span class="n">${item.n}</span><span class="name">${item.title}</span><span class="mark"></span>`; $('systems').append(b);
});
EVENTS.forEach((e, i) => {
  const b = document.createElement('button'); b.className = 'event-chip'; b.dataset.event = String(i);
  b.innerHTML = `<span>${dateLabel(e.t0, true)}</span>${e.title}`; $('events').append(b);
});
Object.entries(INSTRUMENTS).forEach(([k, v]) => { const o = document.createElement('option'); o.value = k; o.textContent = `${v.title} · ${v.lo}–${v.hi} µm`; $('instrument').append(o); });
function dateLabel(day, short = false) {
  const d = new Date(LAUNCH_UTC + day * 86400e3);
  const s = tr(`{0} 月 {1} 日`, d.getUTCMonth() + 1, d.getUTCDate());
  return short ? s : tr(`{0} 年 {1} {2}:{3}`, d.getUTCFullYear(), s, String(d.getUTCHours()).padStart(2, '0'), String(d.getUTCMinutes()).padStart(2, '0'));
}

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }); }
catch (error) {
  $('fallback').hidden = false; $('part-count').textContent = tr('WebGL 2 不可用');
  document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button').forEach(b => b.disabled = true);
}
if (renderer) init();

function init() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05070b);
  // Procedural "space studio" environment: a dark sky with a few soft panels, so the gold
  // segments read as gold without reflecting a bright photographic room.
  const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: {}, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){vec3 lo=vec3(.035,.03,.05),hi=vec3(.10,.115,.14);vec3 c=mix(lo,hi,smoothstep(-.3,.9,p.y));c+=vec3(1.,.86,.62)*.62*smoothstep(-.15,.85,p.x)*smoothstep(-.6,.2,p.y);gl_FragColor=vec4(c,1.);}' }));
  envScene.add(sky);
  const panel = (w, h, colour, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); envScene.add(m); };
  panel(30, 14, new THREE.Color(0xffe2b8).multiplyScalar(1.6), [28, 26, 18]);
  panel(22, 26, new THREE.Color(0xc8d6ea).multiplyScalar(0.55), [8, 6, 40]);
  panel(18, 30, new THREE.Color(0x9cb6d8).multiplyScalar(0.9), [-30, 12, -24]);
  panel(40, 10, new THREE.Color(0xfff0dc).multiplyScalar(0.5), [0, 40, 0]);
  panel(30, 30, new THREE.Color(0x7a4f8a).multiplyScalar(0.55), [0, -40, 6]);
  scene.environment = pmrem.fromScene(envScene, 0.035).texture; scene.environmentIntensity = 1.0; pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 600);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.1; controls.zoomToCursor = true; controls.minDistance = 3; controls.maxDistance = 140;
  scene.add(new THREE.HemisphereLight(0xe6ecf5, 0x3a2f45, 0.55));
  const key = new THREE.DirectionalLight(0xfff3e2, 2.1); key.position.set(-3, 16, -7); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 60 }); key.shadow.normalBias = 0.04; scene.add(key);
  const sunLight = new THREE.DirectionalLight(0xffe2b0, 2.2); sunLight.position.set(1, -12, 2); scene.add(sunLight); // the real Sun is below the shield
  const rim = new THREE.DirectionalLight(0xbcd2ee, 1.6); rim.position.set(-9, 5, -8); scene.add(rim);
  const front = new THREE.DirectionalLight(0xfff6e8, 0.35); front.position.set(6, 9, 14); scene.add(front);
  const stars = createStars(scene);
  const model = createObservatory(); scene.add(model.root);
  const rays = createRays(model.ote), thermal = createThermal(model.root, model.ote), orbit = createOrbit(scene, (() => { const mini = createObservatory(); mini.update(sample('deploy', 1)); mini.root.traverse(o => { o.castShadow = false; }); return mini.root; })());
  $('part-count').textContent = tr(`{0} 个零件 · 18 块镜片 · {1} 个促动器`, model.partCount, FACTS.actuators);

  let mode = 'deploy', progress = 0, playing = false, speed = 1, selected = 'mirror', inspection = null, light = false;
  let instrument = 'nircam', lambda = 2.0, layerCount = 5, story = null;
  let spinClock = 0, frame = 0, last = 0, visible = true, inView = true, cameraTween = null, viewHeight = 14, lastPsfKey = '';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let pose = sample(mode, progress);
  const viewInfo = {
    deploy: { target: [0, 2.9, 0], direction: [9, 4.2, 11], height: 15, tag: tr('DEPLOYMENT / 展开'), title: tr('折叠在火箭里，14 天后展开。') },
    explode: { target: [0, 1.2, 0], direction: [9, 3.6, 10], height: 21, tag: tr('EXPLODED / 拆解'), title: tr('八个系统，各司其职。') },
    optics: { target: [2.6, 4.1, 0], direction: [1.2, 1.4, 12], height: 9.5, tag: tr('OPTICS / 光路'), title: tr('从 6.5 m 主镜，到仪器焦面。') },
    thermal: { target: [0, 2.5, 0], direction: [3, 0.2, 12], height: 13, tag: tr('THERMAL / 热控'), title: tr('遮阳罩之上，接近绝对零度。') },
    align: { target: [-0.4, 4.25, 0], direction: [10, 1.6, 3.4], height: 8.6, tag: tr('WAVEFRONT / 共相'), title: tr('18 块镜片，像一整块镜子。') },
    orbit: { target: [0, -0.5, 0.8], direction: [0.2, 6.2, 9], height: 30, tag: tr('L2 / 轨道'), title: tr('随地球绕太阳转，守在 L2。（不按比例）') }
  };
  const focusDirs = { mirror: [9, 2, 3], secondary: [4, 3, 7], aos: [6, 2, 5], backplane: [-7, 3, 5], isim: [-7, 3, 5], sunshield: [3, 7, 9], tower: [-5, 2, 7], bus: [-4, -3, 6] };

  function resize() {
    const host = $('scene').parentElement, { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const a = width / height, h = viewHeight * Math.max(1, 1.45 / a);
    camera.aspect = a; camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / (2 * camera.position.distanceTo(controls.target))));
    camera.updateProjectionMatrix(); lineMaterials.forEach(m => m.resolution.set(width, height)); request();
  }
  const resizeObserver = new ResizeObserver(resize); resizeObserver.observe($('viewport')); resizeObserver.observe($('story-stage'));
  function aim(view = 'iso', immediate = false) {
    const info = inspection ? inspectionView() : viewInfo[mode], t = new THREE.Vector3(...info.target);
    const dirs = { iso: info.direction, top: [0.01, 9, 0.01], side: [0.01, 0.4, 9], front: [9, 0.5, 0.01], bottom: [0.01, -9, 0.01] };
    const end = t.clone().add(new THREE.Vector3(...dirs[view]).normalize().multiplyScalar(info.height * 2.2));
    cameraTween = { start: camera.position.clone(), targetStart: controls.target.clone(), end, target: t, age: 0, fromHeight: viewHeight, height: info.height };
    if (immediate || reduced.matches || !last) { camera.position.copy(end); controls.target.copy(t); viewHeight = info.height; cameraTween = null; resize(); }
    document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view)); request();
  }
  // Orbit close views follow a moving anchor: the telescope, or the Earth–L2 pair.
  let craftFollow = null;
  const FOLLOW = { craft: { offset: [1.5, 0.9, 2.6], height: 2.2 }, pair: { offset: [1.2, 6.5, 8.5], height: 7.5 } };
  function aimCraft(which) {
    craftFollow = which || null;
    document.querySelectorAll('[data-follow]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.follow === (which || 'none'))));
    if (!which) { aim(); return; }
    const c = orbit.anchors[which](), f = FOLLOW[which];
    cameraTween = { start: camera.position.clone(), targetStart: controls.target.clone(), end: new THREE.Vector3(c[0] + f.offset[0], c[1] + f.offset[1], c[2] + f.offset[2]), target: new THREE.Vector3(...c), age: 0, fromHeight: viewHeight, height: f.height };
    if (reduced.matches) { camera.position.copy(cameraTween.end); controls.target.copy(cameraTween.target); viewHeight = f.height; cameraTween = null; resize(); }
    request();
  }
  function inspectionView() {
    const box = model.focusBounds(inspection), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    return { target: c.toArray(), direction: focusDirs[inspection], height: Math.max(3.8, Math.min(16, s.length() * 0.95)) };
  }
  function clearFocus(reframe = false) {
    if (!inspection) return; inspection = null; model.setFocus(null); $('exit-focus').hidden = true;
    $('scene-tag').textContent = viewInfo[mode].tag; $('scene-title').textContent = viewInfo[mode].title; if (reframe) aim();
  }
  function select(k, inspect = false) {
    if (!inspect) clearFocus();
    selected = k; model.select(k); const item = SYSTEMS[k];
    $('detail-source').textContent = item.source; $('detail-title').textContent = `${item.title} · ${item.en}`;
    $('detail-text').textContent = item.text; $('detail-basis').textContent = item.basis;
    document.querySelectorAll('[data-system]').forEach(b => { b.classList.toggle('active', b.dataset.system === k); b.setAttribute('aria-pressed', String(b.dataset.system === k)); });
    if (inspect) {
      inspection = k; model.setFocus(k); setPlaying(false); drawState(); aim(); $('exit-focus').hidden = false;
      $('scene-tag').textContent = tr(`SYSTEM {0} / 部件聚焦`, item.n); $('scene-title').textContent = tr(`正在查看：{0}`, item.title);
      if (window.matchMedia('(max-width:760px)').matches) $('viewport').scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'center' });
    }
    request();
  }
  function setPlaying(v) {
    playing = v; $('play-icon').textContent = v ? 'Ⅱ' : '▶';
    $('play-label').textContent = v ? tr('暂停') : progress >= 1 ? tr('再次播放') : tr('播放');
    $('play').setAttribute('aria-label', v ? tr('暂停动画') : tr('播放动画')); request();
  }
  const defaultSystem = { deploy: 'sunshield', explode: 'mirror', optics: 'aos', thermal: 'sunshield', align: 'mirror', orbit: 'bus' };
  function switchMode(k, autoplay = true) {
    mode = k; progress = 0; lastPsfKey = ''; craftFollow = null;
    $('mode-detail').textContent = MODES[k].detail;
    $('scene-tag').textContent = viewInfo[k].tag; $('scene-title').textContent = viewInfo[k].title;
    document.querySelectorAll('button[data-mode]').forEach(b => { b.classList.toggle('active', b.dataset.mode === k); b.setAttribute('aria-pressed', String(b.dataset.mode === k)); });
    document.querySelectorAll('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== k; });
    select(defaultSystem[k]); aim('iso', !last);
    if (reduced.matches && autoplay) progress = 1;
    setPlaying(autoplay && !reduced.matches); drawState(); request();
  }
  function metric(i, label, value, unit = '') { $(`m${i}-label`).textContent = label; $(`m${i}`).innerHTML = `${value}<span>${unit}</span>`; }
  function drawState() {
    pose = sample(mode, progress);
    const temps = mode === 'thermal' ? layerTemperatures(5, Math.abs(pose.pitch)) : null;
    model.root.visible = mode !== 'orbit'; stars.visible = true;
    model.update(pose, { temperatures: temps, instrument: mode === 'optics' ? instrument : null, xray: mode === 'optics' });
    rays.update(pose, mode === 'optics' && $('annotate').checked, instrument);
    thermal.update({ ...pose, temperatures: temps || [0, 0, 0, 0, 0] }, mode === 'thermal' && $('annotate').checked, model);
    const followBefore = craftFollow && orbit.anchors[craftFollow]();
    orbit.update(pose, mode === 'orbit', spinClock * Math.PI * 2 / 4);
    if (craftFollow && mode === 'orbit' && !cameraTween) {
      // Keep the close view on its moving anchor.
      const d = new THREE.Vector3(...orbit.anchors[craftFollow]()).sub(new THREE.Vector3(...followBefore));
      camera.position.add(d); controls.target.add(d);
    }
    $('psf-panel').hidden = mode !== 'align'; $('heat-panel').hidden = mode !== 'thermal'; $('event-card').hidden = mode !== 'deploy'; $('orbit-labels').hidden = mode !== 'orbit';
    const phase = MODES[mode].phases[pose.phase];
    $('phase').textContent = phase; $('progress-label').textContent = phase;
    $('progress').value = String(Math.round(progress * 1000));
    $('time').textContent = `${(progress * MODES[mode].duration).toFixed(1).padStart(4, '0')} / ${MODES[mode].duration.toFixed(1)} s`;
    if (mode === 'deploy') {
      const e = EVENTS[pose.phase], done = EVENTS.filter(x => pose.day >= x.t1 - 1e-9).length;
      metric(1, tr('日期（UTC）'), dateLabel(pose.day, true)); metric(2, tr('发射后'), `L+${fmt(pose.day, 2)}`, tr('天'));
      metric(3, tr('距地球（拟合曲线）'), fmt(pose.distance / 1e4, 0), tr('万 km')); metric(4, tr('已完成步骤'), `${done}/${EVENTS.length}`);
      $('event-title').textContent = e.title; $('event-date').textContent = pose.phase === 0 ? `${dateLabel(0)} UTC` : tr(`{0} · L+{1} 天`, dateLabel(e.t0, true), fmt(e.t0, 1)); $('event-detail').textContent = e.detail;
      document.querySelectorAll('[data-event]').forEach(b => { const i = Number(b.dataset.event); b.classList.toggle('done', pose.day >= EVENTS[i].t1 - 1e-9); b.classList.toggle('active', i === pose.phase); });
    } else if (mode === 'explode') {
      metric(1, tr('展开程度'), Math.round(pose.explode * 100), '%'); metric(2, tr('系统'), 8, tr('个')); metric(3, tr('零件（建模）'), model.partCount, tr('个')); metric(4, tr('促动器'), FACTS.actuators, tr('个'));
    } else if (mode === 'optics') {
      const inst = instrumentFor(lambda, instrument) || instrument, px = instrumentPixel(inst, lambda);
      metric(1, tr('衍射极限 1.22λ/D'), fmt(diffractionLimit(lambda), 0), 'mas'); metric(2, tr(`{0} 像素`, INSTRUMENTS[inst].title), fmt(px * 1000, 0), 'mas');
      metric(3, tr('奈奎斯特采样波长'), fmt(nyquistWavelength(px), 2), 'µm'); metric(4, tr('焦比 · 有效焦距'), `f/${FACTS.fNumber}`, `· ${FACTS.efl} m`);
      $('lambda-value').textContent = `${fmt(lambda, lambda < 10 ? 2 : 1)} µm`;
      $('lambda-note').textContent = instrumentFor(lambda, instrument) === instrument ? INSTRUMENTS[instrument].note : tr(`{0} 不覆盖 {1} µm，由 {2} 观测。`, INSTRUMENTS[instrument].title, fmt(lambda, 1), inst ? INSTRUMENTS[inst].title : '—');
    } else if (mode === 'thermal') {
      const t = pose.temperatures;
      metric(1, tr('太阳俯仰角'), `${pose.pitch > 0 ? '+' : ''}${fmt(pose.pitch, 1)}`, '°'); metric(2, tr('第 1 层（朝阳）'), fmt(t[0], 0), 'K');
      metric(3, tr('第 5 层（冷侧）'), fmt(t[4], 0), 'K'); metric(4, tr('冷侧光学件'), pose.shadowed ? tr('全部在阴影中') : tr('有部件受照'));
      drawHeatPanel(t, pose);
    } else if (mode === 'align') {
      metric(4, tr('阶段日期'), ALIGN_STEPS[pose.phase].date);
      $('align-detail').textContent = ALIGN_STEPS[pose.phase].detail;
      drawPSF();
    } else if (mode === 'orbit') {
      metric(1, tr('发射后'), `L+${fmt(pose.orbitDay, 1)}`, tr('天')); metric(2, tr('距地球（示意曲线）'), fmt(pose.distance / 1e4, 0), tr('万 km'));
      metric(3, tr('L2 理论距离'), fmt(l2Distance() / 1e4, 0), tr('万 km')); metric(4, tr('随地球绕日已转'), fmt(pose.orbitDay / SIDEREAL_YEAR * 360, 0), '°');
    }
    $('viewport').dataset.mode = mode; $('viewport').dataset.progress = progress.toFixed(4);
  }
  // ---- PSF panel (real FFT of the segmented pupil) ----
  const psfCtx = $('psf').getContext('2d'), psfImage = psfCtx.createImageData(PSF_N, PSF_N);
  let lastPSF = null;
  function drawPSF() {
    const keyStr = progress.toFixed(4);
    if (keyStr === lastPsfKey && lastPSF) return;
    lastPsfKey = keyStr;
    if (!pose.align.light) { psfCtx.fillStyle = '#05070b'; psfCtx.fillRect(0, 0, PSF_N, PSF_N); metric(1, tr('波前误差（不含倾斜）'), '—'); metric(2, tr('Strehl（FFT）'), '—'); metric(3, tr('Strehl（Maréchal）'), '—'); lastPSF = null; $('psf-note').textContent = tr('镜片尚未进光：正在离开发射锁定位置'); return; }
    const r = computePSF(pose.align); lastPSF = r;
    const d = psfImage.data, peak = Math.max(r.peak, 1e-12);
    for (let i = 0; i < PSF_N * PSF_N; i++) {
      const v = clamp((Math.log10(r.image[i] / peak + 1e-6) + 3.8) / 3.8);
      const c = magma(v); d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
    }
    psfCtx.putImageData(psfImage, 0, 0);
    metric(1, tr('波前误差（不含倾斜）'), fmt(r.rmsNm, 0), 'nm RMS'); metric(2, tr('Strehl（FFT）'), fmt(r.strehlFFT, 3)); metric(3, tr('Strehl（Maréchal）'), fmt(strehl(r.rmsNm, 2), 3));
    $('psf-note').textContent = tr(`λ = 2 µm · 视场 {0}″ · 对数显示 · 衍射极限要求 Strehl ≥ 0.8`, fmt(psfPixelArcsec() * PSF_N, 1));
  }
  function magma(t) {
    const s = [[0, [4, 4, 12]], [0.3, [80, 18, 123]], [0.55, [182, 54, 121]], [0.75, [251, 136, 97]], [1, [252, 253, 191]]];
    for (let i = 1; i < s.length; i++) if (t <= s[i][0]) { const [a, ca] = s[i - 1], [b, cb] = s[i], k = (t - a) / (b - a); return ca.map((v, j) => v + (cb[j] - v) * k); }
    return s.at(-1)[1];
  }
  // ---- Thermal panel ----
  const [safeLo, safeHi] = shadowRange();
  $('safe-range').textContent = tr(`模型几何算出的安全俯仰：{0}° 到 +{1}°（NASA 规定 −45° 到 +5°）`, fmt(safeLo, 1), fmt(safeHi, 1));
  function drawHeatPanel(t5, p) {
    const custom = layerTemperatures(layerCount, Math.abs(p.pitch));
    $('heat-bars').innerHTML = custom.map((T, i) => tr(`<div class="heat-row"><span>第 {0} 层</span><i style="--w:{1}%;--c:{2}"></i><b>{3} K</b></div>`, i + 1, clamp(T / 400) * 100, '#' + heatHex(T), fmt(T, 0))).join('');
    $('heat-compare').textContent = tr(`{0} 层时冷侧 {1} K`, layerCount, fmt(custom.at(-1), 0)) + (layerCount < 5 ? tr(` · 5 层时 {0} K`, fmt(t5[4], 0)) : tr(' · 每多一层，冷侧温度都会显著下降'));
  }
  const heatHex = T => { const c = [[30, [27, 61, 143]], [70, [44, 134, 201]], [130, [89, 199, 214]], [220, [231, 225, 196]], [300, [243, 163, 71]], [400, [217, 69, 43]]]; const x = clamp(T, 30, 400); for (let i = 1; i < c.length; i++) if (x <= c[i][0]) { const k = (x - c[i - 1][0]) / (c[i][0] - c[i - 1][0]); return c[i - 1][1].map((v, j) => Math.round(v + (c[i][1][j] - v) * k).toString(16).padStart(2, '0')).join(''); } return 'd9452b'; };
  // ---- Orbit labels ----
  const labelDefs = [['sun', tr('太阳')], ['earth', tr('地球')], ['moon', tr('月球')], ['l2', tr('日地 L2')], ['craft', tr('韦伯')], ['tilt', tr('地轴倾斜 23.44°')]];
  const labelEls = labelDefs.map(([k, t]) => { const el = document.createElement('span'); el.className = 'orbit-label'; el.dataset.anchor = k; el.textContent = t; $('orbit-labels').append(el); return el; });
  function placeLabels() {
    if (mode !== 'orbit') return;
    const rect = $('scene').getBoundingClientRect();
    labelEls.forEach(el => {
      const a = orbit.anchors[el.dataset.anchor], p = new THREE.Vector3(...(typeof a === 'function' ? a() : a)).project(camera);
      el.style.transform = `translate(${(p.x + 1) / 2 * rect.width}px,${(1 - p.y) / 2 * rect.height}px)`; el.hidden = p.z > 1 || (craftFollow === 'craft' && el.dataset.anchor === 'craft') || (!craftFollow && (el.dataset.anchor === 'moon' || el.dataset.anchor === 'tilt'));
    });
  }

  function tick(now) {
    frame = 0;
    if (!visible || !inView) { last = 0; return; }
    const dt = last ? Math.min((now - last) / 1000, 0.06) : 0; last = now;
    if (playing) { progress = clamp(progress + dt * speed / MODES[mode].duration); if (progress >= 1) setPlaying(false); }
    if (cameraTween) {
      cameraTween.age += dt; const t = clamp(cameraTween.age / 0.65), e = t * t * (3 - 2 * t);
      camera.position.lerpVectors(cameraTween.start, cameraTween.end, e); controls.target.lerpVectors(cameraTween.targetStart, cameraTween.target, e);
      viewHeight = THREE.MathUtils.lerp(cameraTween.fromHeight, cameraTween.height, e); resize(); if (t === 1) cameraTween = null;
    }
    drawState(); controls.update(); renderer.render(scene, camera); placeLabels();
    if (mode === 'orbit' && !reduced.matches) spinClock += dt;
    // The orbit view keeps the Earth spinning while it is on screen.
    if (playing || cameraTween || (mode === 'orbit' && !reduced.matches)) request();
  }
  function request() { if (!frame && visible && inView) frame = requestAnimationFrame(tick); }
  controls.addEventListener('change', request);
  controls.addEventListener('start', () => { cameraTween = null; request(); });
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = 0; request(); });
  // Render only while the stage holding the canvas is near the screen. Also called when the canvas moves
  // between stages, because the observer does not fire for a stage that is already on screen.
  const syncInView = () => { inView = [$('viewport'), $('story-stage')].some(el => { const r = el.getBoundingClientRect(); return r.bottom > -120 && r.top < innerHeight + 120 && el.contains($('scene')); }); last = 0; request(); };
  const io = new IntersectionObserver(syncInView, { rootMargin: '120px' });
  io.observe($('viewport')); io.observe($('story-stage'));

  document.querySelectorAll('button[data-mode]').forEach(b => b.addEventListener('click', () => { clearFocus(); switchMode(b.dataset.mode); }));
  document.querySelectorAll('[data-system]').forEach(b => b.addEventListener('click', () => select(b.dataset.system, true)));
  $('exit-focus').addEventListener('click', () => { clearFocus(true); drawState(); request(); });
  $('system-reset').addEventListener('click', () => { clearFocus(); select(defaultSystem[mode]); aim(); drawState(); });
  document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => aim(b.dataset.view)));
  $('fit').addEventListener('click', () => aimCraft(null));
  document.querySelectorAll('[data-follow]').forEach(b => b.addEventListener('click', () => aimCraft(b.dataset.follow === 'none' ? null : b.dataset.follow)));
  $('play').addEventListener('click', () => { clearFocus(true); if (progress >= 1) progress = 0; setPlaying(!playing); });
  $('replay').addEventListener('click', () => { clearFocus(true); progress = 0; setPlaying(!reduced.matches); drawState(); });
  $('progress').addEventListener('input', () => { setPlaying(false); progress = Number($('progress').value) / 1000; drawState(); request(); });
  $('speed').addEventListener('change', () => { speed = Number($('speed').value); });
  $('annotate').addEventListener('change', () => { drawState(); request(); });
  document.querySelectorAll('[data-event]').forEach(b => b.addEventListener('click', () => {
    const e = EVENTS[Number(b.dataset.event)]; setPlaying(false);
    // Seek to the moment this event completes.
    let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; deployDay(m) < e.t1 ? lo = m : hi = m; }
    progress = hi; drawState(); request();
  }));
  const lambdaFrom = v => 0.6 * Math.pow(28.5 / 0.6, v / 1000), lambdaTo = l => Math.round(1000 * Math.log(l / 0.6) / Math.log(28.5 / 0.6));
  $('lambda').value = String(lambdaTo(lambda));
  $('lambda').addEventListener('input', () => { lambda = lambdaFrom(Number($('lambda').value)); const best = instrumentFor(lambda, instrument); if (best && best !== instrument) { instrument = best; $('instrument').value = best; } drawState(); request(); });
  $('instrument').addEventListener('change', () => { instrument = $('instrument').value; const i = INSTRUMENTS[instrument]; if (lambda < i.lo || lambda > i.hi) { lambda = Math.sqrt(i.lo * i.hi); $('lambda').value = String(lambdaTo(lambda)); } drawState(); request(); });
  document.querySelectorAll('[data-layers]').forEach(b => b.addEventListener('click', () => { layerCount = Number(b.dataset.layers); document.querySelectorAll('[data-layers]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); drawState(); request(); }));
  $('theme').addEventListener('click', () => {
    light = !light; document.body.classList.toggle('light-stage', light); document.body.classList.toggle('dark', !light);
    scene.background.setHex(light ? 0xdfe2e4 : 0x05070b); stars.visible = !light; stars.material.opacity = light ? 0 : 0.85;
    renderer.toneMappingExposure = light ? 0.9 : 0.95; request();
  });
  reduced.addEventListener('change', () => { if (reduced.matches) setPlaying(false); request(); });
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(); let down = null;
  $('scene').addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  $('scene').addEventListener('pointerup', e => {
    if (story || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || mode === 'orbit') return;
    const r = $('scene').getBoundingClientRect(); pointer.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(model.selectable, false).find(h => chain(h.object));
    if (hit) select(hit.object.userData.system, true); down = null;
  });
  const chain = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  $('viewport').addEventListener('keydown', e => {
    if (e.target !== $('viewport')) return;
    if (e.key === ' ') { e.preventDefault(); $('play').click(); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setPlaying(false); progress = clamp(progress + (e.key === 'ArrowRight' ? 0.02 : -0.02)); request(); }
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); setPlaying(false); progress = e.key === 'Home' ? 0 : 1; request(); }
    if (e.key === 'Escape') setPlaying(false);
  });
  $('scene').addEventListener('webglcontextlost', e => { e.preventDefault(); setPlaying(false); $('fallback').hidden = false; $('fallback').querySelector('p').textContent = tr('图形上下文已暂停，请重新打开页面。'); });

  // ---- Scroll narrative: the same canvas moves into the sticky story stage ----
  const STEPS = [...document.querySelectorAll('[data-step]')].map(el => ({ el, mode: el.dataset.step, p0: Number(el.dataset.p0), p1: Number(el.dataset.p1), view: el.dataset.view || 'iso' }));
  let storyStep = -1, saved = null;
  function storyScroll() {
    const sec = $('story').getBoundingClientRect(), mid = innerHeight * 0.5;
    const active = sec.top < mid && sec.bottom > mid;
    if (active && !story) {
      saved = { mode, progress }; story = true; setPlaying(false); clearFocus();
      $('story-stage').append($('scene')); storyStep = -1; resize(); syncInView();
    } else if (!active && story) {
      story = null; $('viewport').prepend($('scene'));
      mode = saved.mode; switchMode(saved.mode, false); progress = saved.progress; aim('iso', true); drawState(); resize(); syncInView();
    }
    if (!story) return;
    let idx = 0; STEPS.forEach((s, i) => { if (s.el.getBoundingClientRect().top < mid) idx = i; });
    const s = STEPS[idx], r = s.el.getBoundingClientRect(), local = clamp((mid - r.top) / Math.max(1, r.height));
    STEPS.forEach((x, i) => x.el.classList.toggle('active', i === idx));
    if (idx !== storyStep) { storyStep = idx; if (mode !== s.mode) { mode = s.mode; switchMode(s.mode, false); } aim(s.view); $('story-index').textContent = `${String(idx + 1).padStart(2, '0')} / ${String(STEPS.length).padStart(2, '0')}`; }
    progress = reduced.matches ? s.p1 : s.p0 + (s.p1 - s.p0) * local; drawState(); request();
  }
  let storyFrame = 0;
  addEventListener('scroll', () => { if (!storyFrame) storyFrame = requestAnimationFrame(() => { storyFrame = 0; storyScroll(); }); }, { passive: true });

  // ---- Inspection API for the acceptance harness (no network) ----
  window.jwst = {
    set(m, p, opts = {}) {
      if (!MODES[m]) throw new Error('Unknown mode');
      if (opts.instrument) { instrument = opts.instrument; $('instrument').value = instrument; }
      if (opts.lambda) { lambda = opts.lambda; $('lambda').value = String(lambdaTo(lambda)); }
      if (opts.layers) layerCount = opts.layers;
      if (mode !== m) switchMode(m, false);
      setPlaying(false); clearFocus(); progress = clamp(p); cameraTween = null; aim(opts.view || 'iso', true); drawState(); controls.update(); renderer.render(scene, camera); placeLabels();
    },
    view(name) { aim(name, true); drawState(); controls.update(); renderer.render(scene, camera); },
    state() {
      return { mode, progress, playing, inspection, selected, story: !!story, inView, instrument, lambda, layerCount, pose: JSON.parse(JSON.stringify({ ...pose, align: pose.align ? { step: pose.align.step, light: pose.align.light } : null })),
        psf: lastPSF ? { rms: lastPSF.rmsNm, strehl: lastPSF.strehlFFT } : null, parts: model.partCount, reduced: reduced.matches, renderer: renderer.info.render,
        visibleRays: rays.group.visible, orbitVisible: orbit.group.visible, observatoryVisible: model.root.visible, safe: [safeLo, safeHi], shadowed: coldSideShadowed(pose.pitch || 0) };
    },
    bounds() { scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(model.root); return { min: b.min.toArray(), max: b.max.toArray() }; },
    project(pt) { const p = new THREE.Vector3(...pt).project(camera), r = $('scene').getBoundingClientRect(); return [r.left + (p.x + 1) * r.width / 2, r.top + (1 - p.y) * r.height / 2]; },
    select(k) { select(k, true); },
    captureCover() {
      const width = 3840, height = 1800, ratio = renderer.getPixelRatio(), size = renderer.getSize(new THREE.Vector2());
      const prev = { mode, progress }; mode = 'deploy'; progress = 1; drawState();
      const cam = camera.clone(), target = new THREE.Vector3(0.2, 3.1, 0);
      cam.position.copy(target).add(new THREE.Vector3(10.5, 3.2, 8.5).normalize().multiplyScalar(30)); cam.lookAt(target);
      cam.aspect = width / height; cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(13.6 / 60)); cam.updateProjectionMatrix();
      lineMaterials.forEach(m => m.resolution.set(width, height));
      try { renderer.setPixelRatio(1); renderer.setSize(width, height, false); renderer.render(scene, cam); return { width, height, data: renderer.domElement.toDataURL('image/webp', 0.97) }; }
      finally { renderer.setPixelRatio(ratio); renderer.setSize(size.x, size.y, false); mode = prev.mode; progress = prev.progress; resize(); drawState(); renderer.render(scene, camera); }
    }
  };
  switchMode('deploy', false); resize(); controls.update(); request();
}
