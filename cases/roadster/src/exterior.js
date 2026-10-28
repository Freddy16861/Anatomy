import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSpokeGeometry } from './wheel.js';

// Photo-led reconstruction of the October 2026 prototype. Not official CAD.
// x points to the nose; y is height above the wheel axle; z is lateral.
export function createExterior(wheelSpins) {
  const root = new THREE.Group(), shell = new THREE.Group(), glass = new THREE.Group(), cabin = new THREE.Group();
  root.add(shell, glass, cabin);
  const selectable = [], removable = [], wings = [], seatGroups = [];
  let parts = 0;
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xcdd0cd, metalness: 0.42, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.055, envMapIntensity: 1.15, side: THREE.DoubleSide });
  const glazing = new THREE.MeshPhysicalMaterial({ color: 0x10191e, metalness: 0.16, roughness: 0.075, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.45, side: THREE.DoubleSide });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x131516, roughness: 0.70, metalness: 0.03 });
  const black = new THREE.MeshStandardMaterial({ color: 0x0c1012, roughness: 0.37, metalness: 0.45, side: THREE.DoubleSide });
  const alloy = new THREE.MeshStandardMaterial({ color: 0xabb4b9, roughness: 0.19, metalness: 0.96 });
  const rotor = new THREE.MeshStandardMaterial({ color: 0x3a4144, roughness: 0.56, metalness: 0.83 });
  const gold = new THREE.MeshStandardMaterial({ color: 0x94805c, roughness: 0.24, metalness: 0.92 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0xc9c9bc, roughness: 0.68, metalness: 0.02, side: THREE.DoubleSide });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x171b1e, roughness: 0.49, metalness: 0.30 });
  const led = new THREE.MeshStandardMaterial({ color: 0xe3f6ff, emissive: 0xc9e8ff, emissiveIntensity: 3.0, roughness: 0.2 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc81812, emissive: 0xf02016, emissiveIntensity: 2.6, roughness: 0.22 });
  const carbon = carbonMaterial();
  function carbonMaterial() {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#171a1c'; ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const vertical = (x + y) % 4 < 2;
      ctx.fillStyle = vertical ? '#292d2e' : '#111516'; ctx.fillRect(x * 8, y * 8, 8, 8);
      ctx.fillStyle = '#353a3b';
      if (vertical) ctx.fillRect(x * 8 + 2, y * 8, 1, 8); else ctx.fillRect(x * 8, y * 8 + 2, 8, 1);
    }
    const map = new THREE.CanvasTexture(canvas); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(22, 14); map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshPhysicalMaterial({ map, color: 0x7b8182, metalness: 0.38, roughness: 0.39, clearcoat: 0.8, clearcoatRoughness: 0.22, side: THREE.DoubleSide });
  }
  function mesh(parent, geo, mat, at = [0, 0, 0], system = 'body') {
    const o = new THREE.Mesh(geo, mat); o.position.set(...at); o.castShadow = o.receiveShadow = true; o.userData.system = system;
    parent.add(o); selectable.push(o); parts++; return o;
  }
  function rounded(parent, size, at, mat, radius = 0.025, system = 'body') {
    return mesh(parent, new RoundedBoxGeometry(...size, 3, radius), mat, at, system);
  }
  function tube(parent, points, radius, mat, system = 'body', closed = false) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed, 'centripetal');
    return mesh(parent, new THREE.TubeGeometry(curve, Math.max(16, points.length * 5), radius, 8, closed), mat, [0, 0, 0], system);
  }
  function surface(parent, fn, nu, nv, mat, flip = false) {
    const pos = [], uv = [], indices = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...fn(i / nu, j / nv)); uv.push(i / nu, j / nv); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = a + nv + 1, d = a + 1, c = b + 1;
      if (flip) indices.push(a, b, d, b, c, d); else indices.push(a, d, b, b, d, c);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices); geo.computeVertexNormals(); return mesh(parent, geo, mat);
  }
  function cylinder(parent, r, depth, at, mat, axis = 'z', r2 = r, system = 'body') {
    const o = mesh(parent, new THREE.CylinderGeometry(r, r2, depth, 64), mat, at, system);
    if (axis === 'z') o.rotation.x = Math.PI / 2; else if (axis === 'x') o.rotation.z = Math.PI / 2;
    return o;
  }
  const stations = [
    [-2.28, .79, .49, .48], [-2.10, .97, .51, .52], [-1.60, 1.055, .51, .53], [-1.12, 1.04, .54, .56],
    [-.72, .97, .48, .51], [-.05, .94, .41, .46], [.50, .97, .40, .46], [1.02, 1.025, .41, .48],
    [1.48, 1.07, .43, .51], [1.88, 1.0, .34, .40], [2.21, .87, .18, .23], [2.32, .79, .15, .17]
  ];
  function profile(x, column, knots = stations) {
    let i = 0; while (i < knots.length - 2 && x > knots[i + 1][0]) i++;
    const t = THREE.MathUtils.clamp((x - knots[i][0]) / (knots[i + 1][0] - knots[i][0]), 0, 1);
    const p0 = knots[Math.max(0, i - 1)][column], p1 = knots[i][column], p2 = knots[i + 1][column], p3 = knots[Math.min(knots.length - 1, i + 2)][column];
    return .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  }
  function lower(x) {
    let h = -.195;
    for (const axle of [-1.48, 1.48]) { const d = x - axle; if (Math.abs(d) < .425) h = Math.max(h, Math.sqrt(.425 ** 2 - d * d) - .005); }
    return h;
  }
  function sidePoint(x, t, side = 1) {
    const y = THREE.MathUtils.lerp(lower(x), profile(x, 3), t);
    const waist = .035 * Math.exp(-(((x + .05) / .9) ** 4)) * Math.sin(t * Math.PI);
    const z = side * (profile(x, 1) * (.928 + .072 * Math.sin(t * Math.PI / 2)) - waist);
    const nose = Math.max(0, (x - 1.94) / .38);
    return [x - .16 * nose * nose * (1 + .20 * Math.cos(t * Math.PI * 2)), y, z];
  }
  for (const side of [-1, 1]) {
    const flank = surface(shell, (u, v) => sidePoint(-2.28 + 4.60 * u, v, side), 220, 24, paint, side > 0);
    if (side > 0) removable.push(flank);
    // Rounded, continuous wheel openings with a recessed black wheel-well return.
    for (const axle of [-1.48, 1.48]) {
      const arch = [];
      for (let i = 0; i <= 64; i++) { const a = Math.PI * i / 64; const x = axle + .425 * Math.cos(a); arch.push([x, -.005 + .425 * Math.sin(a), side * (profile(x, 1) + .002)]); }
      tube(shell, arch, .003, paint);
      surface(shell, (u, v) => {
        const a = u * Math.PI, x = axle + .431 * Math.cos(a);
        return [x, -.008 + .431 * Math.sin(a), side * (profile(x, 1) - v * .18)];
      }, 64, 4, black, side < 0);
    }
    // Carbon sill follows the body lower edge and terminates before the arches.
    surface(shell, (u, v) => { const x = -1.015 + 2.04 * u; return [x, -.19 - .025 * Math.sin(v * Math.PI), side * (profile(x, 1) * .927 + .055 * v)]; }, 48, 6, carbon, side > 0);
    const door = [];
    const outline = [[.54,.89],[.43,.10],[-.79,.10],[-.96,.93],[.54,.89]];
    for (let k = 0; k < outline.length - 1; k++) for (let j = 0; j < 12; j++) {
      const t = j / 12, x = THREE.MathUtils.lerp(outline[k][0], outline[k + 1][0], t), f = THREE.MathUtils.lerp(outline[k][1], outline[k + 1][1], t);
      const p = sidePoint(x, f, side); p[2] += side * .003; door.push(p);
    }
    tube(shell, door, .0015, seamMat, 'body', true);
    rounded(shell, [.17, .016, .015], [-.62, .425, side * .982], black, .006);
    // Flush side camera, wing-shaped mounting blade, not a large box mirror.
    tube(shell, [[.47,.51,side*.73],[.43,.49,side*.91],[.39,.50,side*1.025]], .014, black);
    rounded(shell, [.14,.048,.065], [.37,.51,side*1.035], paint, .02);
    cylinder(shell, .015, .005, [.296,.51,side*1.035], glazing, 'x');
  }
  function deck(x0, x1, parent = shell) {
    return surface(parent, (u, v) => {
      const x = THREE.MathUtils.lerp(x0, x1, u), s = 2 * v - 1;
      const edge = profile(x, 3), center = profile(x, 2);
      return [x - .192 * Math.max(0,(x-1.94)/.38)**2 * Math.abs(s)**4, center + (edge - center) * Math.pow(Math.abs(s), 2.8) + .012 * (1 - s * s), s * profile(x, 1)];
    }, 72, 48, paint);
  }
  const hood = deck(.56, 2.32), rearDeck = deck(-2.28, -1.05); removable.push(hood, rearDeck);
  for (const side of [-1, 1]) surface(shell, (u, v) => {
    const x = -1.05 + 1.61 * u, inner = .69;
    return [x, profile(x, 2) + (profile(x, 3) - profile(x, 2)) * v, side * THREE.MathUtils.lerp(inner, profile(x, 1), v)];
  }, 64, 12, paint, side < 0);

  const canopy = [[-1.12,.53,.68],[-.94,.65,.72],[-.70,.79,.715],[-.39,.835,.70],[-.06,.82,.69],[.22,.70,.67],[.44,.54,.65],[.60,.42,.63]];
  function canopyPoint(x, s) {
    const top = profile(x, 1, canopy), w = profile(x, 2, canopy), base = profile(x, 2) + .015;
    const a = Math.abs(s);
    const section = a < .78 ? 1 - .08 * (a / .78) ** 2 : .92 * (1 - (a - .78) / .22);
    return [x, base + Math.max(0, top - base) * Math.max(0, section), w * s];
  }
  surface(glass, (u, v) => canopyPoint(-1.12 + 1.72 * u, 2 * v - 1), 92, 64, glazing);
  // Thin painted roof rails sweep out the same canopy surface as the glass.
  for (const side of [-1, 1]) {
    surface(glass, (u, v) => { const p = canopyPoint(-1.08 + 1.65 * u, side * (.765 + .035 * v)); p[1] += .003; return p; }, 88, 4, paint, side < 0);
    const seal = [];
    for (let i = 0; i <= 70; i++) seal.push(canopyPoint(-1.1 + 1.67 * i / 70, side * .997));
    tube(glass, seal, .006, seamMat);
    const divider = [];
    for (let i = 0; i <= 24; i++) divider.push(canopyPoint(-.74 + .035 * i / 24, side * (.84 + .16 * i / 24)));
    tube(glass, divider, .011, black);
  }
  // Narrow front and rear window seals create real glazing boundaries.
  for (const x of [.16, -.83]) {
    const line = []; for (let i = 0; i <= 50; i++) { const p = canopyPoint(x, -.86 + 1.72 * i / 50); p[1] += .004; line.push(p); }
    tube(glass, line, .005, seamMat);
  }

  // Front bumper: a shaped dark intake and lower carbon splitter.
  surface(shell, (u, v) => {
    const s = u * 2 - 1; return [2.324 - .192 * Math.abs(s)**4 - .035*(1-v), THREE.MathUtils.lerp(-.145, .145, v), s * THREE.MathUtils.lerp(.74,.79,v)];
  }, 36, 12, black);
  surface(shell, (u, v) => { const s = 2 * v - 1; return [2.20 + .15 * u - .20 * Math.abs(s)**4, -.16 - .012 * u, s * (.79 + .015 * u)]; }, 12, 48, carbon);
  for (const side of [-1, 1]) {
    const lens=[], light=[];
    for(let i=0;i<=24;i++) { const z=side*(.36+.38*i/24), x=2.329-.192*(Math.abs(z)/.79)**4; lens.push([x,.143,z]); light.push([x+.006,.146,z]); }
    tube(shell,lens,.012,black); tube(shell,light,.0035,led);
  }
  const bonnet=[];
  function bonnetPoint(x,s) { return [x,profile(x,2)+(profile(x,3)-profile(x,2))*Math.abs(s)**2.8+.014,profile(x,1)*s]; }
  for(let i=0;i<32;i++)bonnet.push(bonnetPoint(.59+1.49*i/32,-.59));
  for(let i=0;i<16;i++)bonnet.push(bonnetPoint(2.08,-.59+1.18*i/16));
  for(let i=0;i<32;i++)bonnet.push(bonnetPoint(2.08-1.49*i/32,.59));
  for(let i=0;i<16;i++)bonnet.push(bonnetPoint(.59,.59-1.18*i/16));
  tube(shell,bonnet,.0015,seamMat,'body',true);
  // Complete outer enclosure: never use the cabin as the back of an intake.
  // This assembly lifts with the shell and can be removed by intentional cutaway.
  const enclosure=new THREE.Group();shell.add(enclosure);removable.push(enclosure);
  surface(enclosure,(u,v)=>{
    const s=2*u-1;return [2.278-.17*Math.abs(s)**4,THREE.MathUtils.lerp(-.195,.18,v),s*THREE.MathUtils.lerp(.76,.795,v)];
  },48,20,paint);
  surface(enclosure,(u,v)=>{
    const x=-2.28+4.60*u,s=2*v-1;
    let width=profile(x,1)*.928;
    for(const axle of [-1.48,1.48]) {const d=Math.abs(x-axle);if(d<.48)width=Math.min(width,THREE.MathUtils.lerp(.75,width,THREE.MathUtils.smoothstep(d,.40,.48)));}
    return [x-.16*Math.max(0,(x-1.94)/.38)**2,-.195,width*s];
  },184,32,carbon,true);
  for(const side of [-1,1])for(const axle of [-1.48,1.48]) {
    surface(enclosure,(u,v)=>{
      const d=(u*2-1)*.44,top=Math.sqrt(Math.max(0,.44*.44-d*d));
      return [axle+d,THREE.MathUtils.lerp(-.20,top,v),side*.752];
    },56,16,black,side>0);
  }
  const rearFace=new THREE.Shape();rearFace.moveTo(-.84,-.28);rearFace.lineTo(.84,-.28);rearFace.lineTo(.79,.48);rearFace.lineTo(-.79,.48);rearFace.closePath();
  for(const z of [-.65,-.22,.22,.65]) {
    const hole=new THREE.Path();hole.absarc(z,-.105,.158,0,Math.PI*2,true);rearFace.holes.push(hole);
    const duct=mesh(enclosure,new THREE.CylinderGeometry(.157,.157,.44,48,1,true),black,[-2.08,-.105,z]);duct.rotation.z=Math.PI/2;
    cylinder(enclosure,.153,.018,[-1.85,-.105,z],black,'x');
  }
  const rearPanel=mesh(enclosure,new THREE.ExtrudeGeometry(rearFace,{depth:.025,bevelEnabled:false,curveSegments:40}),carbon,[-2.28,0,0]);rearPanel.rotation.y=-Math.PI/2;
  rounded(enclosure,[.018,.23,1.58],[-2.312,.365,0],paint,.008);
  // Recessed extraction fans sit behind a dark protective louvre grille.
  for(let i=0;i<10;i++)rounded(enclosure,[.026,.025,1.65],[-2.334,-.253+i*.031,0],black,.003);
  // Rear lighting, carbon diffuser and four metallic cold-gas nozzle mouths.
  rounded(shell, [.035,.22,1.69], [-2.297,.15,0], black, .017);
  rounded(shell, [.019,.018,1.73], [-2.321,.465,0], red, .008);
  // Tesla's published rear close-up reads RDSTR (without an E).
  const plateCanvas=document.createElement('canvas');plateCanvas.width=512;plateCanvas.height=256;
  const plateCtx=plateCanvas.getContext('2d');plateCtx.fillStyle='#343b44';plateCtx.fillRect(0,0,512,256);
  plateCtx.strokeStyle='#b5bdc5';plateCtx.lineWidth=5;plateCtx.strokeRect(9,9,494,238);
  plateCtx.fillStyle='#edf0f1';plateCtx.textAlign='center';plateCtx.textBaseline='middle';plateCtx.font='500 145px "Bahnschrift Condensed","Arial Narrow",sans-serif';plateCtx.fillText('RDSTR',256,136,445);
  const plateMap=new THREE.CanvasTexture(plateCanvas);plateMap.colorSpace=THREE.SRGBColorSpace;
  const plateMat=new THREE.MeshStandardMaterial({map:plateMap,roughness:.45,metalness:.35,side:THREE.DoubleSide});
  rounded(shell,[.025,.208,.406],[-2.316,.337,0],black,.009);
  const plate=mesh(shell,new THREE.PlaneGeometry(.39,.195),plateMat,[-2.332,.337,0]);plate.rotation.y=-Math.PI/2;
  for(const z of [-.17,.17])cylinder(shell,.004,.005,[-2.338,.418,z],alloy,'x');
  rounded(shell, [.045,.055,1.79], [-2.31,-.115,0], carbon, .012);
  for (const z of [-.56,-.19,.19,.56]) {
    cylinder(shell, .072, .10, [-2.34,.135,z], alloy, 'x');
    cylinder(shell, .060, .006, [-2.394,.135,z], gold, 'x');
    cylinder(shell, .047, .008, [-2.40,.135,z], black, 'x');
    const rim = mesh(shell, new THREE.TorusGeometry(.063,.006,10,48), gold, [-2.399,.135,z]); rim.rotation.y = Math.PI / 2;
  }
  for (const z of [-.76,-.48,0,.48,.76]) rounded(shell,[.34,.12,.012],[-2.15,-.13,z],carbon,.004);
  // A proper cambered airfoil, with two narrow pylons.
  const wing = new THREE.Group(); shell.add(wing); wings.push(wing);
  surface(wing, (u,v) => { const s = 2*v-1; return [-2.17 + .20*u + .035*s*s, .49 + .026*Math.sin(u*Math.PI) + .025*s*s, s*.96]; },16,56,carbon);
  for (const z of [-.55,.55]) rounded(wing,[.035,.13,.022],[-2.07,.435,z],black,.007);

  // Molded seat shells and a curved cockpit, visible under the lifted canopy.
  rounded(cabin,[1.66,.06,1.29],[-.20,.22,0],carbon,.05);
  for (const center of [-.33,.33]) {
    const seat=new THREE.Group(); cabin.add(seat); seatGroups.push(seat);
    surface(seat,(u,v) => { const s=v*2-1; return [-.45+.60*u,.30+.065*s*s+.02*Math.cos(u*Math.PI*2),center+s*(.21+.014*Math.sin(u*Math.PI))]; },28,24,seatMat);
    surface(seat,(u,v) => { const s=v*2-1; return [-.46-.16*u+.065*s*s,.34+.40*u,center+s*(.215-.035*u)]; },32,26,seatMat,true);
    rounded(seat,[.13,.14,.25],[-.61,.70,center],seatMat,.045);
    tube(seat,[[-.40,.36,center-.21],[-.56,.63,center-.19],[-.60,.80,center-.17]],.012,black);
    tube(seat,[[-.40,.36,center+.21],[-.56,.63,center+.19],[-.60,.80,center+.17]],.012,black);
  }
  rounded(cabin,[.24,.12,1.20],[.35,.42,0],carbon,.04);
  rounded(cabin,[.018,.15,.32],[.257,.52,.26],glazing,.012);
  const yoke = []; const yy=.53, zz=.33;
  for(const [a,b] of [[-.09,-.13],[-.12,-.08],[-.12,.09],[-.08,.13],[.06,.12],[.09,.08],[.09,-.08],[.05,-.12],[-.09,-.13]]) yoke.push([.16,yy+a,zz+b]);
  tube(cabin,yoke,.016,black,'body',true);
  rounded(cabin,[.04,.045,.14],[.16,.51,.33],alloy,.01);
  rounded(cabin,[.71,.13,.14],[-.05,.35,0],carbon,.035);

  // Replace the first version's block-like wheels with revolved shoulder profiles
  // and bevelled swept spokes, retaining the same axles and animation transforms.
  for (const spin of wheelSpins) {
    spin.clear();
    const profile = [[.245,-.145],[.30,-.145],[.347,-.132],[.367,-.10],[.372,-.06],[.374,0],[.372,.06],[.367,.10],[.347,.132],[.30,.145],[.245,.145],[.245,-.145]].map(p=>new THREE.Vector2(...p));
    const tyre = mesh(spin,new THREE.LatheGeometry(profile,96),rubber,[0,0,0],'running'); tyre.rotation.x=Math.PI/2;
    const barrel=mesh(spin,new THREE.CylinderGeometry(.239,.239,.23,64,1,true),black,[0,0,0],'running');barrel.rotation.x=Math.PI/2;
    for (const side of [-1,1]) {
      cylinder(spin,.185,.016,[0,0,side*.100],rotor,'z',.185,'running');
      const ring=mesh(spin,new THREE.TorusGeometry(.246,.009,10,80),alloy,[0,0,side*.151],'running');
      const geo=createSpokeGeometry();
      for(let i=0;i<6;i++) {
        const spoke=mesh(spin,geo,alloy,[0,0,0],'running'); spoke.rotation.z=i*Math.PI*2/6;if(side<0)spoke.rotation.y=Math.PI;
        cylinder(spin,.006,.008,[Math.cos(i*Math.PI*2/6)*.045,Math.sin(i*Math.PI*2/6)*.045,side*.133],alloy,'z',.006,'running');
      }
      cylinder(spin,.035,.022,[0,0,side*.130],black,'z',.035,'running');
      const cap=new THREE.Shape();cap.moveTo(-.50,.43);cap.quadraticCurveTo(0,.76,.50,.43);cap.lineTo(.44,.34);cap.quadraticCurveTo(0,.59,-.44,.34);cap.closePath();
      const stem=new THREE.Shape();stem.moveTo(-.36,.29);stem.quadraticCurveTo(0,.47,.36,.29);stem.lineTo(.22,.20);stem.lineTo(.10,.27);stem.lineTo(.045,-.52);stem.lineTo(-.045,-.52);stem.lineTo(-.10,.27);stem.lineTo(-.22,.20);stem.closePath();
      const badge=mesh(spin,new THREE.ShapeGeometry([cap,stem],16),alloy,[0,0,side*.142],'running');badge.scale.setScalar(.043);if(side<0)badge.rotation.y=Math.PI;
      for(let i=0;i<20;i++) {
        const a=i*Math.PI/10;
        cylinder(spin,.005,.003,[Math.cos(a)*.171,Math.sin(a)*.171,side*.1096],black,'z',.005,'running');
      }
      for (const r of [.325,.337,.35]) {
        const line=mesh(spin,new THREE.TorusGeometry(r,.0014,4,96),black,[0,0,side*.134],'running');
      }
    }
  }

  function batch(g) {
    [...g.children].filter(o=>o.isGroup).forEach(batch);
    const bins=new Map();
    for(const o of [...g.children]) {
      if(!o.isMesh||removable.includes(o))continue;
      o.updateMatrix(); const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone(); geo.applyMatrix4(o.matrix);
      const key=o.material.uuid;
      if(!bins.has(key))bins.set(key,{mat:o.material,system:o.userData.system,list:[]});
      bins.get(key).list.push(geo);g.remove(o);
    }
    for(const b of bins.values()) { const o=new THREE.Mesh(mergeGeometries(b.list),b.mat);o.castShadow=o.receiveShadow=true;o.userData.system=b.system;g.add(o); }
  }
  batch(root);wheelSpins.forEach(batch);
  const originals = new Map();
  root.traverse(o => { if (o.isMesh) originals.set(o,o.material); });
  wheelSpins.forEach(g=>g.traverse(o=>{if(o.isMesh)originals.set(o,o.material);}));
  function select(key) {
    originals.forEach((mat,o) => {
      // Use an extremely restrained selection sheen on the white body.
      if(key===o.userData.system) { if(!o.userData.highlight) { const m=mat.clone(); m.emissive=new THREE.Color(0x432617); m.emissiveIntensity=.04; o.userData.highlight=m; } o.material=o.userData.highlight; }
      else o.material=mat;
    });
  }
  function update(pose, cutaway, rocket = false, ghost = false) {
    shell.position.y=pose.explode*1.93+pose.suspension;
    glass.position.y=pose.explode*2.65+pose.suspension;
    cabin.position.y=pose.explode*.90+pose.suspension;
    for(const o of removable) o.visible=!cutaway || pose.explode>.05;
    glass.visible=!cutaway || pose.explode>.05;
    seatGroups[0].visible=!rocket;
    for(const g of [shell,glass])g.traverse(o=>{if(o.isMesh){o.material.transparent=ghost;o.material.opacity=ghost?.19:1;o.material.depthWrite=!ghost;}});
    for(const w of wings) w.position.y=-.08+pose.suction*.18+pose.thrust*.15;
  }
  return {root,selectable,update,select,parts,seats:seatGroups,carbonMaterial:carbon,assemblies:[shell,glass,cabin]};
}
