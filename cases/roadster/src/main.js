import { tr } from './i18n.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { createCar, SYSTEMS } from './model.js';
import { MODES, sample, clamp } from './motion.js';
import { createFlow, createRunway } from './flow.js';

const $ = id => document.getElementById(id);
const icons = {
  explode: '<path d="m4 10 12-6 12 6-12 6zM4 17l12 6 12-6M4 24l12 6 12-6M16 16v4M16 23v4"/>',
  inverted: '<path d="M3 5h26M6 11h20l-2 8H8zM11 19l2 4h7l2-4"/><circle cx="10" cy="9" r="3"/><circle cx="23" cy="9" r="3"/><path d="M13 28h7m-2-2 2 2-2 2"/>',
  wall: '<path d="M27 3v27M19 7v18l-7-2V10zM12 12l-4 2v6l4 2"/><circle cx="22" cy="11" r="3"/><circle cx="22" cy="23" r="3"/><path d="M4 19v-9m-2 2 2-2 2 2"/>',
  flight: '<path d="M3 29h26M6 20c-5-15 18-20 21-7m-5-2 5 2 2-5"/><path d="m11 17 9-4 5 6-10 5zM13 16l1-4 5-2 3 3"/><circle cx="15" cy="23" r="2"/><circle cx="24" cy="19" r="2"/>'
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

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, alpha: false, powerPreference: 'high-performance' });
} catch (error) {
  $('fallback').hidden = false;
  document.querySelectorAll('.playback button,.playback input,.playback select,.view-tools button').forEach(b => b.disabled = true);
  $('part-count').textContent = tr('WebGL 2 不可用');
}

if (renderer) init();
function init() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x191e21);
  scene.fog = new THREE.Fog(0x191e21, 15, 35);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const bytes = Uint8Array.from(atob(__STUDIO_HDR__), c => c.charCodeAt(0));
  const hdr = new HDRLoader().parse(bytes.buffer);
  const environment = new THREE.DataTexture(hdr.data, hdr.width, hdr.height, THREE.RGBAFormat, hdr.type);
  environment.mapping = THREE.EquirectangularReflectionMapping;
  environment.colorSpace = THREE.LinearSRGBColorSpace; environment.needsUpdate = true;
  scene.environment = pmrem.fromEquirectangular(environment).texture; scene.environmentIntensity = 0.85;
  scene.environmentRotation.y = 0.7;
  environment.dispose(); pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 100);
  camera.position.set(6.2, 4.6, 6.8);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.10; controls.enablePan = true; controls.zoomToCursor = true;
  controls.minZoom = 0.52; controls.maxZoom = 3.5; controls.target.set(0, 0.45, 0);
  controls.minDistance = 1.8; controls.maxDistance = 35;
  controls.maxPolarAngle = Math.PI; controls.minPolarAngle = 0;
  const hemi = new THREE.HemisphereLight(0xf0f3ed, 0x64717b, 0.70); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff6e6, 2.8); key.position.set(3, 9, 5); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = key.shadow.camera.bottom = -8; key.shadow.camera.right = key.shadow.camera.top = 8;
  key.shadow.camera.far = 25; key.shadow.normalBias = 0.03; key.shadow.bias = -0.00015; scene.add(key);
  key.shadow.radius = 3.5;
  const rim = new THREE.DirectionalLight(0xc1d8ec, 2.5); rim.position.set(-5, 4, -4); scene.add(rim);
  const frontLight = new THREE.DirectionalLight(0xf1f1e7, 0.65); frontLight.position.set(5, 1, 7); scene.add(frontLight);
  const undersideLight = new THREE.DirectionalLight(0xc7d7de, 1.0); undersideLight.position.set(0, -6, 3); scene.add(undersideLight);

  const model = createCar(); scene.add(model.car);
  $('part-count').textContent = tr(`{0} 组装配 · {1} 枚示意电芯`, model.assemblies.length, model.cellCount);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x101416, metalness: 0.02, roughness: 1, envMapIntensity: 0.045 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(100, 0.08, 100), floorMat); floor.position.y = -0.045; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(24, 48, 0x445354, 0x303b3f); grid.position.y = 0.002; grid.material.transparent = true; grid.material.opacity = 0.035; scene.add(grid);
  const stageMaterial = new THREE.MeshStandardMaterial({ color: 0x4a5458, metalness: 0.5, roughness: 0.55, transparent: true });
  const ceiling = new THREE.Group(); scene.add(ceiling); ceiling.visible = false;
  const ceilingPlate = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.09, 3.1), stageMaterial); ceilingPlate.position.set(0, 4.345, 0); ceiling.add(ceilingPlate); ceilingPlate.receiveShadow = true;
  const ceilingEdge = new THREE.LineSegments(new THREE.EdgesGeometry(ceilingPlate.geometry), new THREE.LineBasicMaterial({ color: 0x879896, transparent: true, opacity: 0.65 })); ceilingPlate.add(ceilingEdge);
  const wall = new THREE.Group(); scene.add(wall); wall.visible = false;
  const wallPlate = new THREE.Mesh(new THREE.BoxGeometry(0.10, 7.1, 3.1), stageMaterial); wallPlate.position.set(3.25, 3.55, 0); wallPlate.receiveShadow = true; wall.add(wallPlate);
  wallPlate.add(new THREE.LineSegments(new THREE.EdgesGeometry(wallPlate.geometry), new THREE.LineBasicMaterial({ color: 0x879896, transparent: true, opacity: 0.65 })));
  const markings = new THREE.LineBasicMaterial({ color: 0x98aaa3, transparent: true, opacity: 0.25 });
  for (let i = 0; i < 20; i++) {
    const x = -3.6 + i * 0.38;
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 4.296, -1.45), new THREE.Vector3(x, 4.296, -1.25)]), markings); ceiling.add(line);
    const y = 0.2 + i * 0.34;
    wall.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(3.195, y, -1.45), new THREE.Vector3(3.195, y, i % 5 ? -1.29 : -1.15)]), markings));
  }
  const flow=createFlow(model.car), runway=createRunway(scene,sample);
  let mode = 'explode', progress = 0, playing = false, simTime = 0, speed = 1, selected = 'body', cutaway = false, light = false;
  let playbackDirection = 1;
  let inspection=null,inspectionCutaway=false;
  let frame = 0, last = 0, visible = true, inView = true, lastPhase = '', cameraTween = null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let pose = sample(mode, progress);
  const v = new THREE.Vector3();
  const viewInfo = {
    explode: { target: [0, 0.57, 0], direction: [6.2, 2.4, 7.2], height: 3.5, tag: tr('ASSEMBLY / 结构'), title: tr('从实车轮廓，进入内部。') },
    inverted: { target: [0, 3.85, 0], direction: [5.2, -2.6, 6.8], height: 5.5, tag: tr('SUCTION / 吸附'), title: tr('底部朝上，依然贴着路面。') },
    wall: { target: [2.1, 3.35, 0], direction: [-6.2, 3.1, 7], height: 8.4, tag: tr('VERTICAL / 爬升'), title: tr('当墙面，成为另一条路。') },
    flight: { target: [0, 1.6, 0], direction: [1.0, 3.4, 12.2], height: 10.6, tag: tr('THRUST / 推进'), title: tr('向前腾空，翻转后落到另一端。') }
  };
  let viewHeight = 3.5;
  let lastExplodeFocus = -1;
  function resize() {
    const { width, height } = $('viewport').getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const a = width / height;
    // Preserve whole-car framing on narrow screens instead of cropping the model.
    const h = viewHeight * Math.max(1, (mode === 'wall' ? 0.80 : a < 1.4 ? 1.72 : 1.48) / a);
    camera.aspect = a;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / (2 * camera.position.distanceTo(controls.target))));
    camera.updateProjectionMatrix(); request();
  }
  new ResizeObserver(resize).observe($('viewport'));
  function aim(view = 'iso', immediate = false) {
    lastExplodeFocus = -1;
    const info = inspection?inspectionView():viewInfo[mode], t = new THREE.Vector3(...info.target);
    const dirs = { iso: info.direction, top: [0.01, 9, 0.01], side: [0, 0.6, 9], bottom: [0.01, -9, 0.01], front:[9,.3,0],rear:[-9,.3,0],frontLow:[9,-2,0],rearLow:[-9,-2,0] };
    const end = t.clone().add(new THREE.Vector3(...dirs[view]).normalize().multiplyScalar(info.height * 2.15));
    cameraTween = { start: camera.position.clone(), targetStart: controls.target.clone(), end, target: t, age: 0, fromHeight: viewHeight, height: info.height };
    if (immediate || reduced.matches) { camera.position.copy(end); controls.target.copy(t); viewHeight = info.height; cameraTween = null; resize(); }
    camera.zoom = 1; camera.updateProjectionMatrix();
    document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    request();
  }
  function inspectionView() {
    const box=model.focusBounds(inspection),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
    const directions={body:[5,3,7],battery:[3,5.5,5],drive:[-5,3.2,5],aero:[2,-5,3],thrust:[-4,3.2,5],running:[5,2.2,7]};
    const dir=new THREE.Vector3(...directions[inspection]).applyQuaternion(model.car.quaternion);
    return {target:center.toArray(),direction:dir.toArray(),height:Math.max(1.8,size.length()*.9)};
  }
  function clearFocus(reframe=false) {
    if(!inspection)return;
    inspection=null;model.setFocus(null);cutaway=inspectionCutaway;$('cutaway').checked=cutaway;
    $('exit-focus').hidden=true;
    $('scene-tag').textContent=viewInfo[mode].tag;$('scene-title').textContent=viewInfo[mode].title;
    if(reframe)aim();
  }
  function select(key,inspect=false) {
    if(!inspect)clearFocus();
    selected = key; model.select(key);
    const item = SYSTEMS[key];
    $('detail-source').textContent = item.source; $('detail-title').textContent = item.title;
    $('detail-text').textContent = item.text; $('detail-basis').textContent = item.basis;
    document.querySelectorAll('[data-system]').forEach(b => { b.classList.toggle('active', b.dataset.system === key); b.setAttribute('aria-pressed', String(b.dataset.system === key)); });
    if(inspect) {
      if(!inspection)inspectionCutaway=cutaway;
      inspection=key;model.setFocus(key);setPlaying(false);
      cutaway=key!=='body';$('cutaway').checked=cutaway;
      drawState();aim();
      $('exit-focus').hidden=false;
      $('scene-tag').textContent=tr(`SYSTEM {0} / 部件聚焦`, item.n);$('scene-title').textContent=tr(`正在查看：{0}`, item.title);
      if(window.matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({behavior:reduced.matches?'auto':'smooth',block:'center'});
    }
    request();
  }
  function setPlaying(value) {
    playing = value; $('play-icon').textContent = value ? 'Ⅱ' : '▶';
    $('play-label').textContent = value ? tr('暂停实验') : progress >= 1 ? tr('再次播放') : tr('播放实验');
    $('play').setAttribute('aria-label', value ? tr('暂停动画') : tr('播放动画')); request();
  }
  function switchMode(key, autoplay = true) {
    mode = key; progress = 0; simTime = 0; playbackDirection = 1;
    if(mode==='flight')$('configuration').value='rocket';
    $('configuration').disabled=mode==='flight';
    ceiling.visible = mode === 'inverted'; wall.visible = mode === 'wall';
    floor.visible = grid.visible = mode !== 'inverted';
    $('mode-detail').textContent = MODES[mode].detail;
    $('scene-tag').textContent = viewInfo[mode].tag; $('scene-title').textContent = viewInfo[mode].title;
    document.querySelectorAll('button[data-mode]').forEach(b => { b.classList.toggle('active', b.dataset.mode === key); b.setAttribute('aria-pressed', String(b.dataset.mode === key)); });
    select(({ explode: 'body', inverted: 'aero', wall: 'aero', flight: 'thrust' })[mode]);
    aim('iso', !last);
    if (reduced.matches && autoplay) progress = mode === 'flight' ? 0.5 : 1;
    setPlaying(autoplay && !reduced.matches);
    drawState(); request();
  }
  function drawState() {
    pose = sample(mode, progress);
    const distance = camera.position.distanceTo(controls.target);
    scene.fog.near = distance + 8; scene.fog.far = distance + 30;
    floor.visible = grid.visible = mode !== 'inverted' && camera.position.y > 0;
    ceiling.visible = mode === 'inverted';
    wall.visible = mode === 'wall';
    // Retain the contact surface from every orbit angle. Fade its solid face
    // when looking through it toward the car; outlines and ticks remain visible.
    const surfaceSide=mode==='inverted'?4.3-camera.position.y:mode==='wall'?3.2-camera.position.x:1;
    stageMaterial.opacity=.18+.82*THREE.MathUtils.smoothstep(surfaceSide,-.5,.5);
    stageMaterial.depthWrite=stageMaterial.opacity>.98;
    if (mode === 'explode' && !inspection && !cameraTween && Math.abs(lastExplodeFocus - pose.explode) > 0.000001) {
      const targetY = 0.57 + pose.explode * 1.75;
      camera.position.y += targetY - controls.target.y;
      controls.target.y = targetY;
      const height = 3.5 + pose.explode * 3.7;
      if (Math.abs(viewHeight - height) > 0.001) { viewHeight = height; resize(); }
      lastExplodeFocus = pose.explode;
    }
    const explain=$('airflow').checked;
    model.update(pose, reduced.matches ? 0 : simTime, cutaway,$('configuration').value==='rocket',explain);
    flow.update(pose,reduced.matches?0:simTime,explain);
    runway.visible=mode==='flight';
    $('flow-key').hidden=!explain||mode==='explode';
    $('flow-key').innerHTML=pose.suction>0?tr('<span class="intake">周边进气 → 车底低压区</span><span class="exhaust">车尾风机 → 排出空气</span><span class="force">外侧压力 → 压向接触面</span>'):tr('<span class="intake">蓝色：冷气喷出方向</span><span class="force">金色：反作用力</span><span>虚线：前进与翻转轨迹</span>');
    const restoring=mode==='explode'&&playing&&playbackDirection<0;
    $('restore').hidden=mode!=='explode';
    $('restore').disabled=progress<=0||restoring;
    $('restore').textContent=restoring?tr('复原中…'):tr('复原');
    const phase = restoring?tr('正在复原'):MODES[mode].phases[pose.phase];
    if (lastPhase !== phase) { $('phase').textContent = phase; lastPhase = phase; }
    $('progress-label').textContent = phase;
    $('progress').value = String(Math.round(progress * 1000));
    $('time').textContent = `${(progress * MODES[mode].duration).toFixed(1).padStart(4, '0')} / ${MODES[mode].duration.toFixed(1).padStart(4, '0')}`;
    $('angle').innerHTML = `${Math.abs(Math.round(pose.degrees))}<span>°</span>`;
    $('metric-label').textContent = mode === 'explode' ? tr('展开程度') : mode==='flight'?tr('已前进（示意）'):tr('动画进度');
    $('metric').innerHTML = mode==='flight'?tr(`{0}<span>车长</span>`, ((pose.x+6)/4.6).toFixed(1)):`${Math.round((mode === 'explode' ? pose.explode : progress) * 100)}<span>%</span>`;
    $('contact').textContent = mode === 'explode' ? pose.explode > 0.01 ? tr('分层展开') : tr('地面') : pose.ground === 'ceiling' ? tr('顶面') : pose.ground === 'wall' ? tr('墙面') : pose.contact ? tr('地面') : tr('腾空');
    $('viewport').dataset.mode = mode; $('viewport').dataset.progress = progress.toFixed(4);
  }
  function tick(now) {
    frame = 0;
    if (!visible || !inView) { last = 0; return; }
    const dt = last ? Math.min((now - last) / 1000, 0.06) : 0; last = now;
    if (playing) {
      const advance = dt * speed; simTime += advance;
      progress = clamp(progress + playbackDirection * advance / (playbackDirection<0?2.2:MODES[mode].duration));
      if ((playbackDirection>0&&progress>=1)||(playbackDirection<0&&progress<=0)) { playbackDirection=1;setPlaying(false); }
    }
    if (cameraTween) {
      cameraTween.age += dt;
      const t = clamp(cameraTween.age / 0.65), e = t * t * (3 - 2 * t);
      camera.position.lerpVectors(cameraTween.start, cameraTween.end, e);
      controls.target.lerpVectors(cameraTween.targetStart, cameraTween.target, e);
      viewHeight = THREE.MathUtils.lerp(cameraTween.fromHeight, cameraTween.height, e); resize();
      if (t === 1) cameraTween = null;
    }
    drawState(); controls.update(); renderer.render(scene, camera);
    if (playing || cameraTween) request();
  }
  function request() { if (!frame && visible && inView) frame = requestAnimationFrame(tick); }
  controls.addEventListener('change', request);
  controls.addEventListener('start', () => { cameraTween = null; request(); });
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; last = 0; request(); });
  new IntersectionObserver(entries => { inView = entries.at(-1).isIntersecting; last = 0; request(); }, { rootMargin: '120px' }).observe($('viewport'));
  document.querySelectorAll('button[data-mode]').forEach(b => b.addEventListener('click', () => switchMode(b.dataset.mode)));
  document.querySelectorAll('[data-system]').forEach(b => b.addEventListener('click', () => select(b.dataset.system,true)));
  $('exit-focus').addEventListener('click',()=>{clearFocus(true);drawState();request();});
  $('system-reset').addEventListener('click',()=>{
    clearFocus();cutaway=false;$('cutaway').checked=false;
    select(({explode:'body',inverted:'aero',wall:'aero',flight:'thrust'})[mode]);
    if(mode==='explode'&&progress>0)$('restore').click();else aim();
    drawState();request();
    if(window.matchMedia('(max-width:760px)').matches)$('viewport').scrollIntoView({behavior:reduced.matches?'auto':'smooth',block:'center'});
  });
  document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => aim(b.dataset.view)));
  $('fit').addEventListener('click', () => aim());
  $('play').addEventListener('click', () => { clearFocus(true);if (progress >= 1 && playbackDirection>0) { progress = 0; simTime = 0; } if(progress<=0)playbackDirection=1;setPlaying(!playing); });
  $('replay').addEventListener('click', () => { clearFocus(true);progress = 0; simTime = 0; playbackDirection=1;setPlaying(!reduced.matches); drawState(); });
  $('restore').addEventListener('click',()=>{
    if(mode!=='explode'||progress<=0)return;
    clearFocus(true);
    cutaway=false;$('cutaway').checked=false;
    playbackDirection=-1;
    if(reduced.matches){progress=0;playbackDirection=1;setPlaying(false);}else setPlaying(true);
    drawState();request();
  });
  $('progress').addEventListener('input', () => { setPlaying(false);playbackDirection=1; progress = Number($('progress').value) / 1000; simTime = progress * MODES[mode].duration; drawState(); request(); });
  $('speed').addEventListener('change', () => { speed = Number($('speed').value); });
  $('cutaway').addEventListener('change', () => { cutaway = $('cutaway').checked; drawState(); request(); });
  $('airflow').addEventListener('change',()=>{drawState();request();});
  $('configuration').addEventListener('change',()=>{drawState();request();});
  $('theme').addEventListener('click', () => {
    light = !light; document.body.classList.toggle('light-stage', light); document.body.classList.toggle('dark', !light);
    scene.background.setHex(light ? 0xe4e6e1 : 0x191e21); floorMat.color.setHex(light ? 0x9da89c : 0x020405);
    scene.fog.color.setHex(light ? 0xe4e6e1 : 0x191e21);
    stageMaterial.color.setHex(light ? 0x9ca8a1 : 0x4a5458); grid.material.color.setHex(light ? 0x84958a : 0x303b3f);
    renderer.toneMappingExposure = light ? 0.85 : 0.92; request();
  });
  reduced.addEventListener('change', () => { if (reduced.matches) setPlaying(false); request(); });
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(); let down = null;
  $('scene').addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  $('scene').addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = $('scene').getBoundingClientRect(); pointer.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(model.selectable, false).find(h => h.object.visible && ancestorsVisible(h.object) && h.object.userData.system);
    if (hit) select(hit.object.userData.system,true);
    down = null;
  });
  function ancestorsVisible(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
  $('viewport').addEventListener('keydown', e => {
    if (e.target !== $('viewport')) return;
    if (e.key === ' ') { e.preventDefault(); $('play').click(); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setPlaying(false); progress = clamp(progress + (e.key === 'ArrowRight' ? 0.05 : -0.05)); simTime = progress * MODES[mode].duration; request(); }
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); setPlaying(false); progress = e.key === 'Home' ? 0 : 1; simTime = progress * MODES[mode].duration; request(); }
    if (e.key === 'Escape') setPlaying(false);
  });
  $('scene').addEventListener('webglcontextlost', e => { e.preventDefault(); setPlaying(false); $('fallback').hidden = false; $('fallback').querySelector('p').textContent = tr('图形上下文已暂停，请重新打开页面。'); });
  // Stable inspection API used by the acceptance harness. No network calls.
  window.roadster = {
    captureCover() {
      const width=3840,height=1800,ratio=renderer.getPixelRatio(),size=renderer.getSize(new THREE.Vector2());
      const coverCamera=camera.clone(),target=new THREE.Vector3(0,.48,0);
      coverCamera.position.copy(target).add(new THREE.Vector3(6.2,2.4,7.2).normalize().multiplyScalar(7.525));
      coverCamera.lookAt(target);coverCamera.aspect=width/height;coverCamera.zoom=1;
      coverCamera.fov=THREE.MathUtils.radToDeg(2*Math.atan(2.65/(2*7.525)));coverCamera.updateProjectionMatrix();
      try {
        renderer.setPixelRatio(1);renderer.setSize(width,height,false);renderer.render(scene,coverCamera);
        return {width,height,data:renderer.domElement.toDataURL('image/webp',.97)};
      } finally {
        renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false);renderer.render(scene,camera);request();
      }
    },
    view(name) { aim(name,true);drawState();controls.update();renderer.render(scene,camera); },
    probe(origin,direction) { scene.updateMatrixWorld(true);ray.set(new THREE.Vector3(...origin),new THREE.Vector3(...direction).normalize());const h=ray.intersectObjects(model.selectable,false).find(h=>h.object.visible&&ancestorsVisible(h.object));return h?{point:h.point.toArray(),system:h.object.userData.system}:null; },
    set(modeName, p) { if (!MODES[modeName]) throw new Error('Unknown mode'); if (mode !== modeName) switchMode(modeName, false); setPlaying(false);clearFocus();playbackDirection=1; progress = clamp(p); simTime = progress * MODES[mode].duration; cameraTween = null; aim('iso', true); drawState(); controls.update(); renderer.render(scene, camera); },
    state() { return { mode, progress, playing, inspection, stage:{ceiling:ceiling.visible,wall:wall.visible,opacity:stageMaterial.opacity},camera:camera.position.toArray(), pose: { ...pose }, selected, configuration:$('configuration').value, seatCount:model.seats.filter(s=>s.visible).length, airflow:$('airflow').checked, flowVisible:flow.suction.visible||flow.jets.visible, storage:{rear:model.storage.rear.visible&&model.storage.root.visible,auxiliary:model.storage.auxiliary.visible&&model.storage.root.visible}, parts: model.partCount, assemblies: model.assemblies.length, cellCount: model.cellCount, reduced: reduced.matches, renderer: renderer.info.render }; },
    bounds() { scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(model.car); return { min: b.min.toArray(), max: b.max.toArray() }; },
    project(point) { const p = new THREE.Vector3(...point).project(camera); const r = $('scene').getBoundingClientRect(); return [r.left + (p.x + 1) * r.width / 2, r.top + (1 - p.y) * r.height / 2]; }
  };
  switchMode('explode', false); resize(); controls.update(); request();
}
