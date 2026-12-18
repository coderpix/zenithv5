// Yıldız Tozundan 3D Anahtar & Kilit Mekanizması: kapı çerçevesiyle aynı ince ışık noktası dokusunda
// antik altın kilit rozeti, ters yönde dönen usturlap halkaları, torna milli 3D anahtar, yol sembollü başlık,
// 3/4 yakın kamera çekimi, mekanik yerleşme + 90° dönüş ve ışık kıvılcımı şok dalgası. Three.js (MIT).
import * as THREE from 'three';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const easeInOut3 = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut3 = (t) => 1 - Math.pow(1 - t, 3);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.8;

function twistEase(t) {
  if (t < 0.82) return easeInOut3(t / 0.82) * 1.045;
  return 1.045 - 0.045 * easeOut3((t - 0.82) / 0.18);
}

const YOL_IDX = { numeroloji: 0, bioenerji: 1, bilincalti: 2 };
const GOLDS = ['#e8bd6e', '#ffd99a', '#fff3d8', '#cfa35a', '#ffe7b8'];

export function createKeyLock({ door, YOL_SYMBOLS, YOL_COLORS, pointUniforms, small = false }) {
  const N = (d, m) => (small ? m : d);
  const lockCenter = new THREE.Vector3(0, 4.48, 0.12);

  /* ---------- İnce Yıldız Noktası Gölgelendiricisi (sıfır kare piksel) ---------- */
  function makeStarMat(size, twinkle = 0.5, alpha = 1.8) {
    return new THREE.ShaderMaterial({
      uniforms: {
        ...pointUniforms,
        uSize: { value: size },
        uTwinkle: { value: twinkle },
        uAlpha: { value: alpha },
        uTintColor: { value: new THREE.Color('#ffd480') },
        uTintMix: { value: 0 },
        uScatter: { value: 0 },
      },
      vertexShader: `
        uniform float uTime, uPix, uSize, uTwinkle, uScatter;
        attribute float aScale, aPhase;
        attribute vec3 aDir;
        varying vec3 vColor; varying float vTw;
        void main(){
          vec3 p = position;
          float sw = uScatter * 1.15;
          float cs = cos(sw), sn = sin(sw);
          p.xy = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);
          p += aDir * (uScatter * 0.65);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uSize * aScale * uPix * (300.0 / max(-mv.z, 1.2));
          vColor = color;
          vTw = 1.0 - uTwinkle + uTwinkle * (0.55 + 0.45 * sin(uTime * (0.8 + aPhase * 1.6) + aPhase * 6.283));
        }`,
      fragmentShader: `
        uniform float uFade, uGain, uAlpha, uTintMix;
        uniform vec3 uTintColor;
        varying vec3 vColor; varying float vTw;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float core = pow(1.0 - clamp(d * 2.0, 0.0, 1.0), 2.8);
          float a = min(1.0, core * vTw * uFade * uGain) * uAlpha;
          vec3 col = mix(vColor, mix(vColor, uTintColor, 0.68), uTintMix);
          gl_FragColor = vec4(col * a, a);
        }`,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }

  function buildCloud(pts, mat) {
    const n = pts.length;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const sc = new Float32Array(n);
    const ph = new Float32Array(n);
    const dir = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      pos.set([p.x, p.y, p.z], i * 3);
      if (p.c) c.copy(p.c);
      else c.set(GOLDS[(Math.random() * GOLDS.length) | 0]);
      col.set([c.r, c.g, c.b], i * 3);
      sc[i] = p.s ?? (0.55 + Math.pow(Math.random(), 2) * 1.45);
      ph[i] = Math.random();
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.25 + Math.random() * 0.95;
      dir.set([Math.cos(ang) * spd, Math.sin(ang) * spd, (Math.random() - 0.25) * 1.1], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aScale', new THREE.BufferAttribute(sc, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
    const m = new THREE.Points(g, mat);
    m.frustumCulled = false;
    return m;
  }

  function sampleSegments(segs, count, spread = 0.008, colorFn = null, scaleFn = null) {
    const lens = [];
    let total = 0;
    for (let i = 0; i < segs.length; i += 2) {
      const L = segs[i].distanceTo(segs[i + 1]);
      lens.push(L);
      total += L;
    }
    const out = [];
    const tmp = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      let r = Math.random() * total, j = 0;
      while (j < lens.length - 1 && r > lens[j]) { r -= lens[j]; j++; }
      tmp.copy(segs[j * 2]).lerp(segs[j * 2 + 1], Math.random());
      const sp = Math.random() < 0.86 ? spread : spread * 2.4;
      out.push({
        x: tmp.x + gauss() * sp,
        y: tmp.y + gauss() * sp,
        z: tmp.z + gauss() * sp,
        c: colorFn ? colorFn(i) : null,
        s: scaleFn ? scaleFn(i) : undefined,
      });
    }
    return out;
  }

  function sampleCurve(fn, count, spread = 0.007, scaleFn = null, colorFn = null) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const p = fn(Math.random());
      const sp = Math.random() < 0.88 ? spread : spread * 2.2;
      out.push({
        x: p[0] + gauss() * sp,
        y: p[1] + gauss() * sp,
        z: p[2] + gauss() * sp,
        c: colorFn ? colorFn(i) : null,
        s: scaleFn ? scaleFn(i) : undefined,
      });
    }
    return out;
  }

  /* ---------- Yumuşak Koyu Yuva ve İç Işık Sprite'ları ---------- */
  function makeRadialTex(inner, mid, outer) {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, inner);
    gr.addColorStop(0.45, mid);
    gr.addColorStop(1, outer);
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    return new THREE.CanvasTexture(c);
  }
  const darkTex = makeRadialTex('rgba(2,4,10,0.92)', 'rgba(3,5,14,0.55)', 'rgba(3,5,14,0)');
  const glowTex = makeRadialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0.38)', 'rgba(255,255,255,0)');

  /* ---------- 1. Yıldız Tozundan Kilit Mandalası ---------- */
  const lockGroup = new THREE.Group();
  lockGroup.position.set(0, 4.4, 0.08);
  door.g.add(lockGroup);

  const lockDepth = new THREE.Sprite(new THREE.SpriteMaterial({
    map: darkTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  }));
  lockDepth.position.set(0, 0.01, -0.02);
  lockDepth.scale.set(0.86, 1.24, 1);
  lockDepth.renderOrder = 2;

  const lockCore = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: '#ffd480',
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  lockCore.position.set(0, 0.08, 0.02);
  lockCore.scale.set(0.55, 0.55, 1);
  lockCore.renderOrder = 2;
  lockGroup.add(lockDepth, lockCore);

  const lockMat = makeStarMat(small ? 0.095 : 0.072, 0.55, 1.85);
  const brightGold = new THREE.Color('#fff4db');
  const warmGold = new THREE.Color('#e8bd6e');

  // Dış kalkan silueti (çift katmanlı Gotik/Selçuklu kemer rozeti) + kabartma inci noktalar
  const shieldPts = [];
  const shieldCurve = (s, zOff) => {
    const t = Math.random() * Math.PI * 2;
    const x = Math.sin(t) * (0.37 + 0.05 * Math.cos(2 * t)) * s;
    const y = (Math.cos(t) * 0.52 + (Math.cos(t) > 0 ? 0.06 * Math.pow(Math.cos(t), 2) : -0.04 * Math.pow(-Math.cos(t), 2))) * s;
    return [x, y, zOff];
  };
  shieldPts.push(...sampleCurve(() => shieldCurve(1.0, 0.04), N(750, 420), 0.008));
  shieldPts.push(...sampleCurve(() => shieldCurve(0.87, 0.02), N(480, 270), 0.007));
  shieldPts.push(...sampleCurve(() => shieldCurve(1.0, -0.02 + Math.random() * 0.06), N(340, 190), 0.009));

  // 12 parlak inci perçin
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const px = Math.sin(a) * 0.34, py = Math.cos(a) * 0.46;
    for (let k = 0; k < 8; k++) {
      shieldPts.push({ x: px + gauss() * 0.008, y: py + gauss() * 0.008, z: 0.05, c: brightGold, s: 1.9 });
    }
  }

  // 8 köşeli ince yıldız rozet deseni (kilit deliğini çevreler)
  const starSegs = [];
  for (let k = 0; k < 2; k++) {
    const rot = k * (Math.PI / 4);
    for (let i = 0; i < 4; i++) {
      const a0 = rot + (i / 4) * Math.PI * 2;
      const a1 = rot + ((i + 1) / 4) * Math.PI * 2;
      starSegs.push(
        new THREE.Vector3(Math.cos(a0) * 0.31, Math.sin(a0) * 0.31 + 0.06, 0.025),
        new THREE.Vector3(Math.cos(a1) * 0.31, Math.sin(a1) * 0.31 + 0.06, 0.025),
      );
    }
  }
  shieldPts.push(...sampleSegments(starSegs, N(380, 210), 0.006, () => warmGold, () => 0.55 + Math.random() * 0.8));

  // Anahtar deliği ağzı (keskin parlak iç çerçeve + derinlik katmanları)
  const hy = 0.08, hr = 0.095, sw = 0.043, bot = -0.24;
  const joinY = hy - Math.sqrt(hr * hr - sw * sw);
  const aStart = -Math.PI / 2 + Math.asin(sw / hr);
  const aSpan = Math.PI * 2 - 2 * Math.asin(sw / hr);
  const holeSegs = [
    new THREE.Vector3(-sw, joinY, 0), new THREE.Vector3(-sw, bot, 0),
    new THREE.Vector3(sw, joinY, 0), new THREE.Vector3(sw, bot, 0),
    new THREE.Vector3(-sw, bot, 0), new THREE.Vector3(sw, bot, 0),
  ];
  for (let d = 0; d < 3; d++) {
    const z = 0.055 - d * 0.032;
    const col = d === 0 ? brightGold : warmGold;
    shieldPts.push(...sampleCurve(() => {
      const a = aStart + Math.random() * aSpan;
      return [Math.cos(a) * hr, hy + Math.sin(a) * hr, z];
    }, N(160, 95), 0.004, () => 0.7 + Math.random() * 0.8, () => col));
    shieldPts.push(...sampleSegments(
      holeSegs.map((v) => new THREE.Vector3(v.x, v.y, z)),
      N(110, 65),
      0.004,
      () => col,
      () => 0.7 + Math.random() * 0.8,
    ));
  }
  const shieldMesh = buildCloud(shieldPts, lockMat);
  shieldMesh.renderOrder = 3;
  lockGroup.add(shieldMesh);

  // Döner iç silindir bileziği (anahtar dönerken aynı yönde 90° döner)
  const innerCollar = new THREE.Group();
  innerCollar.position.set(0, hy, 0.055);
  const innerPts = [
    ...sampleCurve(() => { const a = Math.random() * Math.PI * 2; return [Math.cos(a) * 0.145, Math.sin(a) * 0.145, 0.01]; }, N(420, 240), 0.005),
    ...sampleCurve(() => { const a = Math.random() * Math.PI * 2; return [Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0.005]; }, N(380, 220), 0.005),
  ];
  const notchSegs = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r0 = i % 2 === 0 ? 0.125 : 0.15, r1 = i % 2 === 0 ? 0.23 : 0.205;
    notchSegs.push(
      new THREE.Vector3(Math.cos(a) * r0, Math.sin(a) * r0, 0.015),
      new THREE.Vector3(Math.cos(a) * r1, Math.sin(a) * r1, 0.015),
    );
  }
  innerPts.push(...sampleSegments(notchSegs, N(260, 150), 0.004, () => brightGold));
  const innerCollarMesh = buildCloud(innerPts, lockMat);
  innerCollarMesh.renderOrder = 3;
  innerCollar.add(innerCollarMesh);
  lockGroup.add(innerCollar);

  // Dış usturlap halkası (anahtar dönerken TERS yönde hafifçe dönüp kilit açılma hissi verir)
  const outerCollar = new THREE.Group();
  outerCollar.position.set(0, hy, 0.045);
  const outerPts = [
    ...sampleCurve(() => { const a = Math.random() * Math.PI * 2; return [Math.cos(a) * 0.295, Math.sin(a) * 0.295, 0]; }, N(480, 270), 0.006),
  ];
  const tickSegs = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const len = i % 4 === 0 ? 0.045 : 0.022;
    tickSegs.push(
      new THREE.Vector3(Math.cos(a) * 0.275, Math.sin(a) * 0.275, 0.005),
      new THREE.Vector3(Math.cos(a) * (0.275 + len), Math.sin(a) * (0.275 + len), 0.005),
    );
  }
  outerPts.push(...sampleSegments(tickSegs, N(320, 180), 0.004, () => warmGold));
  const outerCollarMesh = buildCloud(outerPts, lockMat);
  outerCollarMesh.renderOrder = 3;
  outerCollar.add(outerCollarMesh);
  lockGroup.add(outerCollar);

  /* ---------- 2. Yıldız Tozundan 3D Süslü Anahtar ---------- */
  const keyMat = makeStarMat(small ? 0.088 : 0.066, 0.65, 2.05);
  const emblemMat = makeStarMat(small ? 0.075 : 0.056, 0.7, 2.45);
  const keyGroup = new THREE.Group();
  keyGroup.visible = false;
  door.g.add(keyGroup);

  const keyPts = [];

  // Torna edilmiş 3D mil profili (Z: -0.56..+0.58)
  const profileR = (z) => {
    if (z < -0.50) return lerp(0.015, 0.048, (z + 0.56) / 0.06);
    if (z < -0.04) return 0.046 + 0.005 * Math.sin((z + 0.5) * 28);
    if (z < 0.03) return 0.092 * Math.sin(((z + 0.04) / 0.07) * Math.PI * 0.5) + 0.045; // durma bileziği
    if (z < 0.36) return 0.052;
    if (z < 0.44) return 0.052 + 0.035 * Math.sin(((z - 0.36) / 0.08) * Math.PI);       // orta boğum
    return lerp(0.052, 0.072, (z - 0.44) / 0.14);
  };
  keyPts.push(...sampleCurve(() => {
    const z = -0.56 + Math.random() * 1.14;
    const r = profileR(z);
    const a = Math.random() * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r, z];
  }, N(1150, 680), 0.004));

  // Milin çevresine sarılan çift altın sarmal (spiral telkâri)
  for (const ph of [0, Math.PI]) {
    keyPts.push(...sampleCurve(() => {
      const z = -0.04 + Math.random() * 0.58;
      const r = profileR(z) + 0.011;
      const a = z * 16 + ph;
      return [Math.cos(a) * r, Math.sin(a) * r, z];
    }, N(170, 100), 0.003, () => 0.8 + Math.random() * 0.9, () => brightGold));
  }

  // Kilide giren oymalı gotik diş (warded bit, YZ düzleminde Z: -0.52..-0.14, Y: -0.04..-0.29)
  const bitSegs = [
    [-0.50, -0.045, -0.14, -0.045],
    [-0.14, -0.045, -0.14, -0.24],
    [-0.14, -0.24, -0.22, -0.24],
    [-0.22, -0.24, -0.22, -0.145],
    [-0.22, -0.145, -0.29, -0.145],
    [-0.29, -0.145, -0.29, -0.265],
    [-0.29, -0.265, -0.37, -0.265],
    [-0.37, -0.265, -0.37, -0.155],
    [-0.37, -0.155, -0.43, -0.155],
    [-0.43, -0.155, -0.43, -0.235],
    [-0.43, -0.235, -0.50, -0.235],
    [-0.50, -0.235, -0.50, -0.045],
    // İç oyma çerçevesi (anahtar dişine ince el işçiliği)
    [-0.46, -0.095, -0.18, -0.095],
    [-0.33, -0.095, -0.33, -0.22],
  ].map(([z0, y0, z1, y1]) => [new THREE.Vector3(0, y0, z0), new THREE.Vector3(0, y1, z1)]).flat();
  for (const xSide of [-0.016, 0.016]) {
    keyPts.push(...sampleSegments(
      bitSegs.map((v) => new THREE.Vector3(xSide, v.y, v.z)),
      N(460, 260),
      0.004,
      () => (Math.random() < 0.35 ? brightGold : warmGold),
    ));
  }

  // Süslü 3D başlık (bow, Z merkezi = 0.89, dişle aynı YZ düzleminde)
  const bowZ = 0.89;
  for (const [r, cnt, xThick] of [[0.33, N(750, 420), 0.024], [0.25, N(520, 290), 0.016], [0.19, N(380, 220), 0.01]]) {
    keyPts.push(...sampleCurve(() => {
      const a = Math.random() * Math.PI * 2;
      const wave = r === 0.33 ? 0.018 * Math.cos(8 * a) : 0;
      const rr = r + wave;
      return [(Math.random() - 0.5) * 2 * xThick, Math.sin(a) * rr, bowZ + Math.cos(a) * rr];
    }, cnt, 0.004));
  }
  // Başlıkta 8 taç ışını ve 4 kardinal elmas ucu
  const crownSegs = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    crownSegs.push(
      new THREE.Vector3(0, Math.sin(a) * 0.19, bowZ + Math.cos(a) * 0.19),
      new THREE.Vector3(0, Math.sin(a) * 0.34, bowZ + Math.cos(a) * 0.34),
    );
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const cy = Math.sin(a) * 0.37, cz = bowZ + Math.cos(a) * 0.37;
    crownSegs.push(
      new THREE.Vector3(0, cy - 0.035, cz), new THREE.Vector3(0, cy, cz + 0.035),
      new THREE.Vector3(0, cy, cz + 0.035), new THREE.Vector3(0, cy + 0.035, cz),
      new THREE.Vector3(0, cy + 0.035, cz), new THREE.Vector3(0, cy, cz - 0.035),
      new THREE.Vector3(0, cy, cz - 0.035), new THREE.Vector3(0, cy - 0.035, cz),
    );
  }
  keyPts.push(...sampleSegments(crownSegs, N(420, 240), 0.004, () => brightGold));

  const keyCloud = buildCloud(keyPts, keyMat);
  keyCloud.renderOrder = 4;
  keyGroup.add(keyCloud);

  // Yol sembolleri başlığın tam merkezinde (YZ düzleminde, yolun kendi renginde ışıldar)
  const emblemMeshes = YOL_SYMBOLS.map((sym, k) => {
    const c = new THREE.Color(YOL_COLORS[k]);
    const soft = c.clone().lerp(new THREE.Color('#ffffff'), 0.45);
    const pts3d = sym.map((p) => new THREE.Vector3(0, p.y * 0.27, bowZ + p.x * 0.27));
    const sampled = sampleSegments(pts3d, N(720, 420), 0.0035, () => (Math.random() < 0.35 ? soft : c), () => 0.7 + Math.random() * 1.1);
    const mesh = buildCloud(sampled, emblemMat);
    mesh.visible = false;
    mesh.renderOrder = 5;
    keyGroup.add(mesh);
    return mesh;
  });

  // Başlığın merkezindeki yumuşak parlama
  const bowGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: '#ffd480',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  bowGlow.position.set(0, 0, bowZ);
  bowGlow.scale.set(0.62, 0.62, 1);
  bowGlow.renderOrder = 4;
  keyGroup.add(bowGlow);

  /* ---------- 3. Anahtar Yuvası Yıldız Parlaması, Yarık Işığı & Sarmal Kıvılcımlar ---------- */
  function starGlintTex() {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), im = g.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = (x - S / 2 + 0.5) / (S / 2), dy = (y - S / 2 + 0.5) / (S / 2);
      const r = Math.hypot(dx, dy);
      const edge = Math.max(0, 1 - r);
      const rayX = Math.exp(-Math.abs(dy) * 26) * Math.exp(-Math.abs(dx) * 3.4);
      const rayY = Math.exp(-Math.abs(dx) * 26) * Math.exp(-Math.abs(dy) * 3.4);
      const core = Math.exp(-r * r * 14) * 0.9;
      const v = Math.min(1, (rayX + rayY + core) * edge * edge);
      const i = (y * S + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
      im.data[i + 3] = Math.round(v * 255);
    }
    g.putImageData(im, 0, 0);
    return new THREE.CanvasTexture(c);
  }
  function seamTex() {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), im = g.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = (x - S / 2 + 0.5) / (S / 2), dy = (y - S / 2 + 0.5) / (S / 2);
      const v = Math.exp(-dx * dx * 32) * Math.exp(-dy * dy * 2.8) * Math.max(0, 1 - Math.abs(dy));
      const i = (y * S + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
      im.data[i + 3] = Math.round(v * 255);
    }
    g.putImageData(im, 0, 0);
    return new THREE.CanvasTexture(c);
  }

  const fxGroup = new THREE.Group();
  fxGroup.position.copy(lockCenter);
  fxGroup.visible = false;
  door.g.add(fxGroup);

  const glintSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: starGlintTex(),
    color: '#ffd480',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  glintSprite.position.set(0, 0, 0.05);
  glintSprite.renderOrder = 5;

  const seamSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: seamTex(),
    color: '#ffd480',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  seamSprite.position.set(0, -0.04, 0.02);
  seamSprite.renderOrder = 4;
  fxGroup.add(glintSprite, seamSprite);

  const SPARK_N = small ? 120 : 220;
  const sparkPos = new Float32Array(SPARK_N * 3);
  const sparkVel = new Float32Array(SPARK_N * 3);
  const sparkOrb = new Float32Array(SPARK_N * 3);   // [açı, yarıçap, hız]
  const sparkSc = new Float32Array(SPARK_N);
  const sparkPh = new Float32Array(SPARK_N);
  for (let i = 0; i < SPARK_N; i++) {
    sparkSc[i] = 0.45 + Math.pow(Math.random(), 2) * 1.25;
    sparkPh[i] = Math.random();
    sparkOrb[i * 3] = Math.random() * Math.PI * 2;
    sparkOrb[i * 3 + 1] = 0.14 + Math.random() * 0.40;
    sparkOrb[i * 3 + 2] = (Math.random() < 0.7 ? 1 : -1) * (1.2 + Math.random() * 2.2);
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('aScale', new THREE.BufferAttribute(sparkSc, 1));
  sparkGeo.setAttribute('aPhase', new THREE.BufferAttribute(sparkPh, 1));
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: { ...pointUniforms, uColor: { value: new THREE.Color('#ffd480') }, uAlpha: { value: 0 } },
    vertexShader: `
      uniform float uTime, uPix;
      attribute float aScale, aPhase;
      varying float vTw;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = 0.075 * aScale * uPix * (300.0 / max(-mv.z, 1.2));
        vTw = 0.65 + 0.35 * sin(uTime * 14.0 + aPhase * 6.283);
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uAlpha, uGain;
      varying float vTw;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float core = pow(1.0 - clamp(d * 2.0, 0.0, 1.0), 2.8);
        float a = min(1.0, core * vTw * uGain) * uAlpha;
        gl_FragColor = vec4(mix(uColor, vec3(1.0), core * 0.55) * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const sparkPts = new THREE.Points(sparkGeo, sparkMat);
  sparkPts.frustumCulled = false;
  sparkPts.renderOrder = 5;
  fxGroup.add(sparkPts);

  /* ---------- 4. Koreografi ve 3/4 Kamera Yakın Çekimi ---------- */
  const _v = new THREE.Vector3(), _dir = new THREE.Vector3(), _camPos = new THREE.Vector3(), _camLook = new THREE.Vector3();
  const _dollyOff = new THREE.Vector3(1.65, 4.25, 8.6);
  const _dollyLook = new THREE.Vector3(0, 4.48, 0.25);

  let state = null;
  let fxTime = -1;

  function updateOrbitSparks(dtSec, spin) {
    for (let i = 0; i < SPARK_N; i++) {
      const a = (sparkOrb[i * 3] += sparkOrb[i * 3 + 2] * spin * dtSec);
      const r = sparkOrb[i * 3 + 1];
      sparkPos[i * 3] = Math.cos(a) * r;
      sparkPos[i * 3 + 1] = Math.sin(a) * r;
      sparkPos[i * 3 + 2] = 0.03 + Math.sin(a * 2 + sparkPh[i] * 6.28) * 0.06;
    }
    sparkGeo.attributes.position.needsUpdate = true;
  }

  function triggerFx(color) {
    fxTime = 0;
    fxGroup.visible = true;
    glintSprite.material.color.copy(color).lerp(brightGold, 0.4);
    seamSprite.material.color.copy(color).lerp(brightGold, 0.3);
    sparkMat.uniforms.uColor.value.copy(color);
    for (let i = 0; i < SPARK_N; i++) {
      const a = sparkOrb[i * 3];
      const rad = 0.55 + Math.random() * 1.45;
      const tang = 0.65 + Math.random() * 1.25;
      sparkVel[i * 3] = Math.cos(a) * rad - Math.sin(a) * tang;
      sparkVel[i * 3 + 1] = Math.sin(a) * rad + Math.cos(a) * tang + 0.25;
      sparkVel[i * 3 + 2] = 0.25 + Math.random() * 0.9;
    }
  }

  function clearDimEl() {
    if (state && state.fromEl) {
      state.fromEl.style.opacity = '';
      state.fromEl.style.transition = '';
    }
  }

  function reset() {
    clearDimEl();
    state = null;
    fxTime = -1;
    keyGroup.visible = false;
    keyGroup.scale.setScalar(1);
    keyGroup.rotation.set(0, 0, 0);
    keyMat.uniforms.uAlpha.value = 2.05;
    keyMat.uniforms.uScatter.value = 0;
    keyMat.uniforms.uTintMix.value = 0;
    emblemMat.uniforms.uAlpha.value = 2.45;
    emblemMat.uniforms.uScatter.value = 0;
    for (const em of emblemMeshes) em.visible = false;
    innerCollar.rotation.z = 0;
    outerCollar.rotation.z = 0;
    lockMat.uniforms.uTintMix.value = 0;
    lockMat.uniforms.uScatter.value = 0;
    lockCore.material.opacity = 0.08;
    glintSprite.material.opacity = 0;
    seamSprite.material.opacity = 0;
    sparkMat.uniforms.uAlpha.value = 0;
    fxGroup.visible = false;
  }

  function play({ yol, fromEl = null, camera, onUnlock, onComplete }) {
    reset();
    const idx = YOL_IDX[yol] ?? 0;
    const color = new THREE.Color(YOL_COLORS[idx] || '#ffd480');
    lockCore.material.color.copy(color);
    bowGlow.material.color.copy(color);
    keyMat.uniforms.uTintColor.value.copy(color);
    lockMat.uniforms.uTintColor.value.copy(color);
    sparkMat.uniforms.uColor.value.copy(color);
    for (let i = 0; i < SPARK_N; i++) sparkOrb[i * 3 + 1] = 0.14 + Math.random() * 0.40;
    updateOrbitSparks(0, 0);
    glintSprite.material.opacity = 0;
    seamSprite.material.opacity = 0;
    fxGroup.visible = true;
    emblemMeshes.forEach((em, k) => { em.visible = k === idx; });

    const startPos = new THREE.Vector3(1.6, 2.3, 5.4);
    if (fromEl && camera) {
      door.g.updateMatrixWorld();
      camera.updateMatrixWorld();
      const targetEl = fromEl.querySelector('.key-vis') || fromEl;
      const r = targetEl.getBoundingClientRect();
      const ndcX = ((r.left + r.width * 0.5) / innerWidth) * 2 - 1;
      const ndcY = -((r.top + r.height * 0.5) / innerHeight) * 2 + 1;
      _v.set(ndcX, ndcY, 0.5).unproject(camera);
      _dir.copy(_v).sub(camera.position).normalize();
      _v.copy(camera.position).addScaledVector(_dir, 10.5);
      door.g.worldToLocal(_v);
      startPos.copy(_v);
      fromEl.style.transition = 'opacity .35s';
      fromEl.style.opacity = '0.2';
    }

    keyGroup.position.copy(startPos);
    keyGroup.rotation.set(0.28, -0.58, -0.22);
    keyGroup.scale.setScalar(0.75);
    keyGroup.visible = true;

    state = {
      t: 0,
      startPos,
      color,
      fromEl,
      unlocked: false,
      recoil: 0,
      dollyW: 0,
      onUnlock,
      onComplete,
    };
  }

  function update(dt, t, openNow) {
    const dtSec = dt * 0.001;

    // Kapı açılırken kilit mandalası yıldız tozuna karışıp yumuşakça erir
    const lockFade = 1 - smooth(0.02, 0.22, openNow);
    lockGroup.visible = lockFade > 0.005;
    if (lockGroup.visible) {
      lockMat.uniforms.uAlpha.value = 1.85 * lockFade;
      lockMat.uniforms.uScatter.value = (1 - lockFade) * 0.45;
      lockDepth.material.opacity = 0.9 * lockFade;
    }

    // Anahtar yuvası yıldız parlaması, dikey yarık ışığı ve sarmal kıvılcımlar
    if (fxTime >= 0) {
      fxTime += dtSec;
      const gk = clamp(fxTime / 0.56);
      const gPop = Math.sin(gk * Math.PI);
      glintSprite.scale.setScalar(lerp(0.25, 1.85, easeOut3(gk)));
      glintSprite.material.rotation = gk * 0.65;
      glintSprite.material.opacity = gPop * 0.92;

      const sk = clamp(fxTime / 0.65);
      seamSprite.scale.set(0.24, lerp(0.8, 3.4, easeOut3(sk)), 1);
      seamSprite.material.opacity = Math.sin(sk * Math.PI) * 0.68;

      const k = clamp(fxTime / 0.85);
      for (let i = 0; i < SPARK_N; i++) {
        sparkPos[i * 3] += sparkVel[i * 3] * dtSec;
        sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dtSec;
        sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * dtSec;
        sparkVel[i * 3] *= 0.92;
        sparkVel[i * 3 + 1] *= 0.92;
        sparkVel[i * 3 + 2] *= 0.93;
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparkMat.uniforms.uAlpha.value = (1 - smooth(0.18, 1, k)) * 1.45;
      if (k >= 1) {
        fxTime = -1;
        glintSprite.material.opacity = 0;
        seamSprite.material.opacity = 0;
        sparkMat.uniforms.uAlpha.value = 0;
        fxGroup.visible = false;
      }
    }

    if (!state) return;
    state.t += dtSec;
    const u = state.t;

    if (u < 0.56) {
      const k = easeOut3(u / 0.56);
      keyGroup.position.lerpVectors(state.startPos, _v.set(0, 4.48, 2.35), k);
      keyGroup.position.y += Math.sin(k * Math.PI) * 0.42;
      keyGroup.rotation.set(lerp(0.28, 0, k), lerp(-0.58, 0, k), lerp(-0.22, 0, k));
      keyGroup.scale.setScalar(lerp(0.75, 1, k));
      lockCore.material.opacity = lerp(0.08, 0.24, k);
      bowGlow.material.opacity = 0.24;
      sparkMat.uniforms.uAlpha.value = smooth(0.25, 0.56, u) * 0.45;
      updateOrbitSparks(dtSec, 0.8);
      state.dollyW = smooth(0, 0.54, u);
    } else if (u < 0.94) {
      const k = easeInOut3(clamp((u - 0.60) / 0.34));
      keyGroup.position.set(0, 4.48, lerp(2.35, 0.20, k));
      keyGroup.rotation.set(0, 0, 0);
      keyGroup.scale.setScalar(1);
      lockCore.material.opacity = lerp(0.24, 0.62, k);
      lockMat.uniforms.uTintMix.value = k * 0.55;
      keyMat.uniforms.uTintMix.value = k * 0.28;
      bowGlow.material.opacity = lerp(0.24, 0.38, k);
      sparkMat.uniforms.uAlpha.value = lerp(0.45, 0.95, k);
      updateOrbitSparks(dtSec, lerp(0.8, 1.5, k));
      state.dollyW = 1;
    } else if (u < 1.42) {
      const k = twistEase(clamp((u - 0.94) / 0.44));
      const ang = -k * (Math.PI * 0.5);
      keyGroup.position.set(0, 4.48, 0.20);
      keyGroup.rotation.set(0, 0, ang);
      innerCollar.rotation.z = ang;
      outerCollar.rotation.z = -ang * 0.5;
      const clickK = smooth(1.24, 1.38, u);
      lockCore.material.opacity = 0.62 + clickK * 0.35;
      lockMat.uniforms.uTintMix.value = 0.55 + clickK * 0.45;
      keyMat.uniforms.uTintMix.value = 0.28 + clickK * 0.55;
      bowGlow.material.opacity = 0.38 + clickK * 0.3;
      if (!state.unlocked) {
        sparkMat.uniforms.uAlpha.value = 0.95 + clickK * 0.4;
        updateOrbitSparks(dtSec, 1.8 + clickK * 1.4);
      }
      if (u >= 1.35 && !state.unlocked) {
        state.unlocked = true;
        state.recoil = 1;
        triggerFx(state.color);
        clearDimEl();
        state.onUnlock?.();
      }
      state.dollyW = u > 1.35 ? 1 - smooth(1.35, 1.92, u) : 1;
    } else {
      const k = smooth(1.42, 2.02, u);
      keyGroup.position.set(0, 4.48, lerp(0.20, 0.72, k));
      keyMat.uniforms.uScatter.value = k * 0.52;
      keyMat.uniforms.uAlpha.value = 2.05 * (1 - k);
      emblemMat.uniforms.uScatter.value = k * 0.45;
      emblemMat.uniforms.uAlpha.value = 2.45 * (1 - k);
      bowGlow.material.opacity = 0.68 * (1 - k);
      lockCore.material.opacity = 0.97 * (1 - k);
      state.dollyW = 1 - smooth(1.35, 1.92, u);
      if (u >= 2.02) {
        const cb = state.onComplete;
        clearDimEl();
        state = null;
        keyGroup.visible = false;
        keyGroup.scale.setScalar(1);
        keyGroup.rotation.set(0, 0, 0);
        keyMat.uniforms.uAlpha.value = 2.05;
        keyMat.uniforms.uScatter.value = 0;
        keyMat.uniforms.uTintMix.value = 0;
        emblemMat.uniforms.uAlpha.value = 2.45;
        emblemMat.uniforms.uScatter.value = 0;
        for (const em of emblemMeshes) em.visible = false;
        innerCollar.rotation.z = 0;
        outerCollar.rotation.z = 0;
        lockMat.uniforms.uTintMix.value = 0;
        lockCore.material.opacity = 0.08;
        cb?.();
      }
    }

    if (state && state.recoil > 0) state.recoil = Math.max(0, state.recoil - dtSec * 3.5);
  }

  function getCameraPose(outPos, outLook) {
    if (!state || state.dollyW <= 0.001) return 0;
    door.g.updateMatrixWorld();
    _camPos.copy(_dollyOff).applyMatrix4(door.g.matrixWorld);
    _camLook.copy(_dollyLook).applyMatrix4(door.g.matrixWorld);
    if (state.recoil > 0) {
      const shake = Math.sin(state.recoil * Math.PI * 3) * state.recoil * 0.05;
      _camPos.x += shake;
      _camPos.y += shake * 0.6;
    }
    const w = state.dollyW;
    outPos.lerp(_camPos, w);
    outLook.lerp(_camLook, w);
    return w;
  }

  return {
    play,
    update,
    reset,
    getCameraPose,
    get busy() { return !!(state && !state.unlocked); },
    get active() { return !!state; },
    get dollyWeight() { return state ? state.dollyW : 0; },
  };
}
