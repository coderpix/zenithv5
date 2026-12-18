// Biyoenerji ve NLP Rehberlik dünyası: 22 yüksek sanat figür siluetinin kademeli parçacık morfu,
// yumuşak kontrollü 3B dönüşler, analitik 3D curl gürültüsü, etkileşimli basılı tut nefes alma ve 3D torus biyoalanı.
// Tek kalıcı tuval (index.html / main.js) içinde kapı portalından kesintisiz açılır; biyo-prototip.html ile
// tek başına da çalışabilir. Three.js (MIT).
import * as THREE from 'three';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const gentle = (x) => x * x * x * (x * (x * 6 - 15) + 10);

const SIZE = 10;
const px2w = (x, y) => new THREE.Vector2((x / 512 - 0.5) * SIZE, -(y / 512 - 0.5) * SIZE);

const FIGS = [
  { src: 'assets/biyo/figur-suzulen.png', heart: px2w(290, 150), neck: px2w(330, 105) },
  { src: 'assets/biyo/figur.png', heart: px2w(280, 240), neck: px2w(262, 165) },
  { src: 'assets/biyo/figur-arinma-1.png', heart: px2w(285, 228), neck: px2w(258, 160) },
  { src: 'assets/biyo/figur-uyumlama.png', heart: px2w(278, 240), neck: px2w(262, 165) },
  { src: 'assets/biyo/figur-denge.png', heart: px2w(282, 235), neck: px2w(262, 165) },
  { src: 'assets/biyo/figur-yenilenme.png', heart: px2w(278, 240), neck: px2w(262, 165) },
  { src: 'assets/biyo/figur-ayakta.png', heart: px2w(268, 175), neck: px2w(262, 108) },
  { src: 'assets/biyo/figur-serbest.png', heart: px2w(280, 240), neck: px2w(292, 150) },
  { src: 'assets/biyo/figur-arinma-2.png', heart: px2w(282, 237), neck: px2w(258, 160) },
  { src: 'assets/biyo/figur-arinma-3.png', heart: px2w(275, 230), neck: px2w(258, 152) },
  { src: 'assets/biyo/figur-s1-2.png', heart: null, neck: null },
  { src: 'assets/biyo/figur-s1-3.png', heart: null, neck: null },
  { src: 'assets/biyo/figur-s2-2.png', heart: null, neck: null, even: true },
  { src: 'assets/biyo/figur-s2-3.png', heart: null, neck: null },
  { src: 'assets/biyo/figur-s4-2.png', heart: null, neck: null },
  { src: 'assets/biyo/figur-s4-3.png', heart: null, neck: null },
  { src: 'assets/biyo/figur-s5-2.png', heart: null, neck: null, even: true },
  { src: 'assets/biyo/figur-s5-3.png', heart: null, neck: null },
  { src: 'assets/biyo/figur-s6-2.png', heart: null, neck: null },
  { src: 'assets/biyo/figur-s6-3.png', heart: null, neck: null },
  { src: 'assets/biyo/figur-s7-2.png', heart: null, neck: null },
  { src: 'assets/biyo/figur-s7-3.png', heart: null, neck: null, even: true },
];

const STAGES = [[0.08, 0.2], [0.22, 0.33], [0.35, 0.46], [0.48, 0.59], [0.61, 0.72], [0.74, 0.85], [0.87, 1.01]];
const STAGE_FIG = [[1, 10, 11], [7, 12, 13], [2, 8, 9], [3, 14, 15], [4, 16, 17], [5, 18, 19], [6, 20, 21]];
const GATHER_END = 0.12;
const MORPHS = [[0.03, GATHER_END, 0, 1]];
let lastFig = 1, holdFrom = GATHER_END;
const BETWEEN = 0.028;
STAGE_FIG.forEach((frames, i) => {
  const [, b] = STAGES[i];
  if (i > 0) {
    const c = (STAGES[i - 1][1] + STAGES[i][0]) / 2;
    MORPHS.push([c - BETWEEN, c + BETWEEN, lastFig, frames[0]]);
    lastFig = frames[0]; holdFrom = c + BETWEEN;
  }
  const holdTo = i < STAGES.length - 1 ? (b + STAGES[i + 1][0]) / 2 - BETWEEN : 1;
  const L = (holdTo - holdFrom) / frames.length;
  for (let k = 1; k < frames.length; k++) {
    const c = holdFrom + L * k, w = L * 0.32;
    MORPHS.push([c - w, c + w, lastFig, frames[k]]);
    lastFig = frames[k];
  }
});

function morphAt(p) {
  if (p <= MORPHS[0][0]) return { A: 0, B: 1, m: 0 };
  for (let i = 0; i < MORPHS.length; i++) {
    const [a, b, A, B] = MORPHS[i];
    if (p < a) return { A: MORPHS[i - 1][3], B: MORPHS[i - 1][3], m: 1 };
    if (p <= b) return { A, B, m: smooth(a, b, p) };
  }
  return { A: lastFig, B: lastFig, m: 1 };
}

// Yumuşak kontrollü 3B dönüşler (±0.16 rad)
const YAW_KEYS = [
  [0.00, -0.10], // Giriş süzülüş
  [0.09,  0.12], // 01 Farkındalık
  [0.24, -0.10], // 02 Serbestleşme
  [0.40,  0.16], // 03 Arınma
  [0.54, -0.14], // 04 Uyumlama
  [0.67,  0.00], // 05 Enerji Dengesi (tam cephe)
  [0.80,  0.14], // 06 Yenilenme
  [0.92,  0.00], // 07 Bütünleşme
  [1.00,  0.00],
];

function yawAt(p) {
  if (p <= YAW_KEYS[0][0]) return YAW_KEYS[0][1];
  for (let i = 1; i < YAW_KEYS.length; i++) {
    const [p0, y0] = YAW_KEYS[i - 1], [p1, y1] = YAW_KEYS[i];
    if (p <= p1) return lerp(y0, y1, smooth(p0, p1, p));
  }
  return YAW_KEYS[YAW_KEYS.length - 1][1];
}

const inStage = (i, p, e = 0.03) => smooth(STAGES[i][0] - e, STAGES[i][0] + e, p) * (1 - smooth(STAGES[i][1] - e, STAGES[i][1] + e, p));

const IN = 4000, OUT = 6000;
function breathAt(t) {
  const c = t % (IN + OUT);
  if (c < IN) return { v: 0.5 - 0.5 * Math.cos((c / IN) * Math.PI), inhale: true };
  return { v: 0.5 + 0.5 * Math.cos(((c - IN) / OUT) * Math.PI), inhale: false };
}

function sampleImage(img, N, even = false) {
  const S = 512, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, S, S);
  const data = ctx.getImageData(0, 0, S, S).data;
  const cum = new Float32Array(S * S);
  let blur = null;
  if (even) {
    const L = new Float32Array(S * S), I = new Float64Array((S + 1) * (S + 1)), R = 6;
    for (let i = 0; i < S * S; i++) L[i] = Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) / 255;
    for (let y = 0; y < S; y++) { let row = 0; for (let x = 0; x < S; x++) { row += L[y * S + x]; I[(y + 1) * (S + 1) + x + 1] = I[y * (S + 1) + x + 1] + row; } }
    blur = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const x0 = Math.max(0, x - R), x1 = Math.min(S, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(S, y + R + 1);
      blur[y * S + x] = (I[y1 * (S + 1) + x1] - I[y0 * (S + 1) + x1] - I[y1 * (S + 1) + x0] + I[y0 * (S + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    }
  }
  let sum = 0, hx = 0, hy = 0, hn = 0;
  for (let i = 0; i < S * S; i++) {
    const r = data[i * 4], gg = data[i * 4 + 1], b = data[i * 4 + 2];
    const l = Math.max(r, gg, b) / 255;
    sum += l > 0.1 ? (even ? Math.max(0, l - blur[i]) * 3 + 0.12 * l : Math.pow(l, 1.6)) : 0;
    cum[i] = sum;
    if (r > 150 && r > b * 1.35 && gg > b) { const w = r / 255; hx += (i % S) * w; hy += Math.floor(i / S) * w; hn += w; }
  }
  const out = new Array(N);
  for (let k = 0; k < N; k++) {
    const target = Math.random() * sum;
    let lo = 0, hi = S * S - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < target) lo = m + 1; else hi = m; }
    const px = (lo % S) + Math.random(), py = Math.floor(lo / S) + Math.random();
    const r = data[lo * 4] / 255, g = data[lo * 4 + 1] / 255, b = data[lo * 4 + 2] / 255, l = Math.max(r, g, b);
    const z = (l - 0.5) * 0.9 + (Math.random() - 0.5) * 0.7;
    out[k] = { x: (px / S - 0.5) * SIZE, y: -(py / S - 0.5) * SIZE, z, r, g, b, l };
  }
  out.sort((p, q) => q.y - p.y);
  const B = 240;
  for (let i = 0; i < N; i += B) {
    const part = out.slice(i, i + B).sort((p, q) => p.x - q.x);
    for (let j = 0; j < part.length; j++) out[i + j] = part[j];
  }
  out.heart = hn > 20 ? [hx / hn, hy / hn] : [278, 240];
  return out;
}

function buildTarget(img, i, N) {
  const P = sampleImage(img, N, FIGS[i] && FIGS[i].even);
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  if (FIGS[i] && !FIGS[i].heart) {
    const [x, y] = P.heart;
    FIGS[i].heart = px2w(x, y);
    FIGS[i].neck = px2w(x - 15, y - 75);
  }
  const sc = i === 0 ? 1.2 : 1, dy = i === 0 ? 0.6 : 0, dz = i === 0 ? 0.9 : 1;
  P.forEach((a, k) => {
    pos[k * 3] = a.x * sc; pos[k * 3 + 1] = a.y * sc + dy; pos[k * 3 + 2] = a.z * dz;
    const boost = 1.25 / Math.max(0.35, a.l);
    col[k * 3] = Math.min(1, a.r * boost);
    col[k * 3 + 1] = Math.min(1, a.g * boost);
    col[k * 3 + 2] = Math.min(1, a.b * boost);
  });
  return { pos, col };
}

function loadImg(src) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function softTex() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), im = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x - S / 2 + 0.5) / (S / 2), dy = (y - S / 2 + 0.5) / (S / 2), d2 = dx * dx + dy * dy;
    const v = Math.exp(-d2 * 7) * (1 - Math.min(1, d2));
    const i = (y * S + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(v * 255);
  }
  g.putImageData(im, 0, 0);
  return new THREE.CanvasTexture(c);
}

export function createBiyoWorld({ small = false, calm = false, standalone = false, onReturnToDoor = null, onScrollLock = null } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#020a0d');
  scene.fog = new THREE.FogExp2('#020a0d', 0.018);
  const camera = new THREE.PerspectiveCamera(42, innerWidth / Math.max(1, innerHeight), 0.1, 200);
  const holder = new THREE.Group();
  scene.add(holder);

  const uniforms = {
    uTime: { value: 0 }, uMorph: { value: 0 }, uFloatA: { value: 1 }, uSwirl: { value: 1 }, uBody: { value: 0 },
    uSat: { value: 0.15 }, uTension: { value: 1 }, uBreath: { value: 0 }, uHold: { value: 0 },
    uAlpha: { value: small ? 0.32 : 0.2 }, uSize: { value: small ? 1.6 : 1.35 }, uPix: { value: 1 },
    uHeart: { value: FIGS[1].heart.clone() }, uNeck: { value: FIGS[1].neck.clone() },
    uWave: { value: 0 }, uRise: { value: 0 }, uFall: { value: 0 }, uRenew: { value: 0 }, uGold: { value: 0 },
    uHand3: { value: new THREE.Vector3(99, 99, 0) }, uHandK: { value: 0 },
  };

  const figMat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uTime, uMorph, uFloatA, uSwirl, uBody, uTension, uBreath, uHold, uSize, uPix, uWave, uRise, uFall, uHandK;
      uniform vec2 uHeart, uNeck;
      uniform vec3 uHand3;
      attribute vec3 aPosA, aPosB, aColA, aColB; attribute vec4 aSeed;
      varying vec3 vColor; varying float vA, vEarth, vY, vHand;

      vec3 curl3(vec3 p) {
        float s1 = sin(p.y * 1.45 + 0.7) * cos(p.z * 1.35 - 0.4);
        float c1 = cos(p.y * 1.35 - 0.3) * sin(p.z * 1.55 + 0.9);
        float s2 = sin(p.z * 1.40 + 1.2) * cos(p.x * 1.50 + 0.5);
        float c2 = cos(p.z * 1.25 - 0.8) * sin(p.x * 1.45 - 0.2);
        float s3 = sin(p.x * 1.50 - 0.6) * cos(p.y * 1.30 + 1.1);
        float c3 = cos(p.x * 1.35 + 0.4) * sin(p.y * 1.45 - 0.7);
        return vec3(s1 - c2, s2 - c3, s3 - c1);
      }

      void main(){
        float g = smoothstep(aSeed.x * 0.4, aSeed.x * 0.4 + 0.6, uMorph);
        vec3 f = aPosA;
        float fa = sin(uTime * 0.17) * 0.16 * uFloatA;
        f.xy = vec2(f.x * cos(fa) - f.y * sin(fa), f.x * sin(fa) + f.y * cos(fa));
        f += uFloatA * vec3(sin(uTime * 0.21) * 0.35, sin(uTime * 0.29) * 0.45, 0.0);
        float t = uTime * 0.3 + aSeed.y * 6.283;
        f += uFloatA * vec3(sin(t) * 0.05, cos(t * 0.8) * 0.05, sin(t * 0.6) * 0.08);
        vec3 p = mix(f, aPosB, g);
        float by = mix(aPosA.y, aPosB.y, g);

        // Geçişlerde analitik 3B curl girdapları + yumuşak yayılma
        vec3 cn = curl3(p * 0.48 + vec3(0.0, -uTime * 0.22, uTime * 0.14) + aSeed.x * 1.8);
        float sw = sin(g * 3.14159) * uSwirl;
        p += sw * (vec3((aSeed.y - 0.5) * 0.9, (aSeed.z - 0.5) * 0.55, (aSeed.x - 0.5) * 0.85) + cn * 0.55);

        float jit = uTension * uBody * (0.04 + 0.05 * aSeed.z);
        p += jit * vec3(sin(uTime * 9.0 + aSeed.w * 40.0), cos(uTime * 8.0 + aSeed.y * 37.0), 0.0);

        float hw = smoothstep(uNeck.y - 0.5, uNeck.y + 0.5, by) * uBody;
        float ha = sin(uTime * 0.33) * 0.055 * hw;
        vec2 hd = p.xy - uNeck;
        p.xy = uNeck + vec2(hd.x * cos(ha) - hd.y * sin(ha), hd.x * sin(ha) + hd.y * cos(ha));

        // Göğüs nefesi + basılı tut derin nefes genişlemesi
        vec2 d = p.xy - uHeart;
        float w = exp(-dot(d, d) / 9.0);
        float brExp = uBreath * 0.09 + uHold * 0.14;
        p.xy = uHeart + d * (1.0 + brExp * w);
        p.z += (uBreath * 0.5 + uHold * 0.55) * w;
        p.y += (uBreath * 0.14 + uHold * 0.22) * smoothstep(uHeart.y - 3.0, uHeart.y, by) * uBody;

        float wy = mod(uTime * 1.1, 17.0) - 7.0;
        float wv = exp(-pow((by - wy) / 0.7, 2.0)) * uBody * uWave;
        p.xy += normalize(p.xy - vec2(0.0, -1.0) + 0.001) * wv * 0.1;

        float rise = step(0.965, aSeed.z) * uBody * uRise;
        float rf = fract(uTime * 0.07 + aSeed.y * 3.0);
        p.y += rise * rf * 3.5;
        p.x += rise * sin(rf * 6.0 + aSeed.x * 9.0) * 0.35;

        // 03 Arınma: curl gürültüsü ile 3B dökülme ve arınma
        float fall = step(aSeed.z, 0.24) * uFall * uBody;
        float ff = fract(uTime * 0.055 + aSeed.y * 2.0);
        p += fall * (vec3(sin(ff * 5.0 + aSeed.x * 7.0) * 0.28, -ff * 4.4, 0.0) + cn * ff * 1.15);

        // 05 Enerji Dengesi: imleç çevresinde 3B manyetik teğetsel girdap
        vec3 hv = p - uHand3;
        float hk = exp(-dot(hv, hv) / 2.5) * uHandK;
        vec3 tang = normalize(cross(vec3(0.0, 0.0, 1.0), hv) + vec3(0.001));
        p += (normalize(hv + 0.001) * 0.28 + tang * 0.50) * hk;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uPix * (0.6 + aSeed.z * 0.9) * (18.0 / max(1.0, -mv.z)) * mix(1.0, 0.6, uFloatA * (1.0 - g));
        vColor = mix(aColA, aColB, g);
        vEarth = fall * (1.0 - ff * 0.45);
        vY = by;
        vHand = hk;
        vA = 0.85 + 0.15 * uBody + 0.28 * uHold;
        vA *= 0.75 + 0.25 * sin(uTime * (0.8 + aSeed.z) + aSeed.y * 9.0);
        vA *= (1.0 + wv * 2.6) * mix(1.0, (1.0 - rf) * 1.8, rise) * mix(1.0, (1.0 - ff) * 1.4, fall) * (1.0 + hk * 2.0);
      }`,
    fragmentShader: `
      uniform float uSat, uAlpha, uBreath, uHold, uRenew, uGold, uTime; varying vec3 vColor; varying float vA, vEarth, vY, vHand;
      void main(){
        vec2 c = gl_PointCoord - 0.5; float r = dot(c, c);
        if (r > 0.25) discard;
        float a = smoothstep(0.25, 0.0, r);
        float grey = dot(vColor, vec3(0.3, 0.55, 0.15));
        vec3 earth = vec3(grey) * vec3(1.0, 0.8, 0.58);
        vec3 col = mix(earth, vColor, uSat);
        col = mix(col, earth * 1.1, vEarth);
        float rn = uRenew * smoothstep(4.0, -5.0, vY) * (0.55 + 0.45 * sin(vY * 1.3 - uTime * 1.4));
        col = mix(col, vec3(0.55, 1.0, 0.78) * (0.6 + grey), rn * 0.55);
        col = mix(col, vec3(1.0, 0.84, 0.55) * (0.5 + grey * 1.2), uGold * 0.35);
        col = mix(col, vec3(1.0, 0.88, 0.6), vHand * 0.65);
        col *= 1.0 + uBreath * 0.25 + uHold * 0.42;
        gl_FragColor = vec4(col * a * vA * uAlpha, a * vA * uAlpha);
      }`,
  });

  const N_PTS = small ? 26000 : 60000;
  const targets = new Array(FIGS.length).fill(null);
  let figure = null, curTargetA = null, curTargetB = null;
  let coreReady = false, domReady = standalone;

  function buildFigureMesh(t0, t1) {
    const seed = new Float32Array(N_PTS * 4);
    for (let k = 0; k < N_PTS; k++) seed.set([Math.random(), Math.random(), Math.random(), 0], k * 4);
    const geo = new THREE.BufferGeometry();
    const dyn = (arr) => new THREE.BufferAttribute(arr, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_PTS * 3), 3));
    geo.setAttribute('aPosA', dyn(new Float32Array(N_PTS * 3)));
    geo.setAttribute('aPosB', dyn(new Float32Array(N_PTS * 3)));
    geo.setAttribute('aColA', dyn(new Float32Array(N_PTS * 3)));
    geo.setAttribute('aColB', dyn(new Float32Array(N_PTS * 3)));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    figure = new THREE.Points(geo, figMat);
    figure.frustumCulled = false;
    holder.add(figure);
    targets[0] = t0;
    targets[1] = t1;
    setPair(0, 1);
  }

  const pendingQueue = [];
  for (let i = 2; i < FIGS.length; i++) pendingQueue.push(i);
  let bgLoading = false;

  function prioritizeIndex(idx) {
    if (idx < 2 || targets[idx]) return;
    const at = pendingQueue.indexOf(idx);
    if (at > 0) { pendingQueue.splice(at, 1); pendingQueue.unshift(idx); }
  }

  function pumpQueue() {
    if (bgLoading || !pendingQueue.length) return;
    bgLoading = true;
    const idx = pendingQueue.shift();
    loadImg(FIGS[idx].src).then((im) => {
      if (im) targets[idx] = buildTarget(im, idx, N_PTS);
      else targets[idx] = targets[1] || targets[0];
      bgLoading = false;
      if (pendingQueue.length) setTimeout(pumpQueue, 24);
    });
  }

  function setPair(A, B) {
    if (!figure) return;
    if (!targets[A]) prioritizeIndex(A);
    if (!targets[B]) prioritizeIndex(B);
    const tA = targets[A] || targets[1] || targets[0];
    const tB = targets[B] || targets[1] || targets[0];
    if (!tA || !tB || (tA === curTargetA && tB === curTargetB)) return;
    const g = figure.geometry;
    g.attributes.aPosA.array.set(tA.pos); g.attributes.aColA.array.set(tA.col);
    g.attributes.aPosB.array.set(tB.pos); g.attributes.aColB.array.set(tB.col);
    for (const k of ['aPosA', 'aPosB', 'aColA', 'aColB']) g.attributes[k].needsUpdate = true;
    curTargetA = tA; curTargetB = tB;
  }

  /* ---------- Kalp ışığı & 3D Torus ---------- */
  const GT = glowTex(), ST = softTex();
  const heartMat = () => new THREE.SpriteMaterial({ map: ST, color: '#ffd9a0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const heart = new THREE.Sprite(heartMat()), heart2 = new THREE.Sprite(heartMat());
  holder.add(heart, heart2);
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: GT, color: '#2aa6c8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  aura.position.set(0, -0.3, -1.5);
  aura.scale.setScalar(16);
  holder.add(aura);

  const torusU = { uTime: uniforms.uTime, uPix: uniforms.uPix, uTorus: { value: 0 }, uBreath: uniforms.uBreath, uHold: uniforms.uHold };
  (() => {
    const n = small ? 1000 : 2200;
    const a = new Float32Array(n * 4), pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) a.set([Math.random(), Math.random() * Math.PI * 2, 0.35 + Math.random() * 0.65, Math.random()], k * 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aT', new THREE.BufferAttribute(a, 4));
    const m = new THREE.ShaderMaterial({
      uniforms: torusU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime, uPix, uTorus, uBreath, uHold;
        attribute vec4 aT; varying float vA, vPhase;
        void main(){
          float u = fract(aT.x + uTime * (0.075 + 0.04 * aT.z));
          float pol = u * 6.2831853;
          float az = aT.y + uTime * 0.22 + u * 2.1;
          float R = 3.05 + (aT.w - 0.5) * 0.9 + uBreath * 0.22 + uHold * 0.36;
          float r = 2.7 + (aT.z - 0.5) * 0.75;
          float ringR = max(0.35, R + cos(pol) * r);
          vec3 p = vec3(cos(az) * ringR, 0.1 + sin(pol) * r * 1.65, sin(az) * ringR);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uPix * (1.2 + aT.z * 1.7) * (18.0 / max(1.0, -mv.z));
          vPhase = cos(pol) * 0.5 + 0.5;
          vA = uTorus * (0.35 + 0.65 * aT.z) * (0.7 + 0.3 * sin(u * 6.2831 + aT.y));
        }`,
      fragmentShader: `
        varying float vA, vPhase;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = dot(c, c);
          if (r > 0.25) discard;
          vec3 col = mix(vec3(0.45, 0.92, 1.0), vec3(1.0, 0.86, 0.56), smoothstep(0.65, 1.0, vPhase));
          float al = smoothstep(0.25, 0.0, r) * vA * 0.86;
          gl_FragColor = vec4(col * al, al);
        }`,
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false;
    holder.add(pts);
  })();

  /* ---------- Sarmal akım ---------- */
  const flowU = { uTime: uniforms.uTime, uFlow: { value: 0 }, uPix: uniforms.uPix };
  (() => {
    const n = small ? 700 : 1600, a = new Float32Array(n * 3), pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) a.set([Math.random(), 2.6 + Math.random() * 1.4, Math.random()], k * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aF', new THREE.BufferAttribute(a, 3));
    const m = new THREE.ShaderMaterial({
      uniforms: flowU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime, uPix; attribute vec3 aF; varying float vA, vF;
        void main(){
          float f = fract(aF.x + uTime * 0.045);
          float ang = aF.x * 50.0 + uTime * 0.55 + f * 11.0;
          float r = aF.y * (1.0 - 0.35 * f);
          vec3 p = vec3(cos(ang) * r, -5.2 + f * 11.0, sin(ang) * r * 0.6);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uPix * (1.6 + aF.z * 2.4) * (18.0 / -mv.z);
          vA = sin(f * 3.14159) * (0.5 + 0.5 * aF.z);
          vF = f;
        }`,
      fragmentShader: `
        uniform float uFlow; varying float vA, vF;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = dot(c, c);
          if (r > 0.25) discard;
          vec3 col = mix(vec3(0.45, 0.9, 1.0), vec3(1.0, 0.85, 0.55), smoothstep(0.55, 1.0, vF));
          float a = smoothstep(0.25, 0.0, r) * vA * uFlow * 1.1;
          gl_FragColor = vec4(col * a, a);
        }`,
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; holder.add(pts);
  })();

  /* ---------- Su ---------- */
  const waterU = { uTime: { value: 0 }, uDepth: { value: 1 }, uAspect: { value: 1 } };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: waterU, depthWrite: false, depthTest: false, fog: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime, uDepth, uAspect; varying vec2 vUv;
      void main(){
        vec2 u = vUv;
        vec3 deep = vec3(0.004, 0.022, 0.03), shallow = vec3(0.01, 0.075, 0.09);
        vec3 col = mix(deep, shallow * uDepth, pow(u.y, 1.8));
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  water.renderOrder = -10;
  water.frustumCulled = false;
  camera.add(water);
  scene.add(camera);
  function fitWater() {
    const d = 60, h = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    water.position.set(0, 0, -d);
    water.scale.set(h * camera.aspect, h, 1);
    waterU.uAspect.value = camera.aspect;
  }

  /* ---------- Işık huzmeleri ---------- */
  const beamU = { uTime: uniforms.uTime, uPix: uniforms.uPix, uDepth: waterU.uDepth };
  const BEAM_PATH = `
    vec2 beamAt(float ang, float idx, float t, float across, float uT){
      float an = ang + sin(uT * 0.07 + idx * 1.3) * 0.025;
      vec2 dir = vec2(sin(an), -cos(an)), nrm = vec2(-dir.y, dir.x);
      float bend = sin(t * 4.0 + uT * 0.18 + idx * 1.9) * 0.9 * t + sin(t * 11.0 - uT * 0.33 + idx) * 0.22 * t;
      float breathe = 1.0 + 0.3 * sin(t * 6.0 + uT * 0.25 + idx * 2.7);
      return vec2(5.0, 24.0) + dir * (40.0 * t) + nrm * (across * (0.5 + t * 3.4) * breathe + bend);
    }`;
  (() => {
    const B = 13, total = small ? 12000 : 30000;
    const beams = [];
    let ang = -0.62;
    for (let i = 0; i < B; i++) {
      ang += 0.06 + Math.random() * 0.1;
      const z = i % 4 === 1 ? 2 + Math.random() * 4 : -18 + Math.random() * 14;
      beams.push({ ang, w: 0.25 + Math.pow(Math.random(), 2) * 1.1, k: 0.35 + Math.random() * 0.65, z });
    }
    const wsum = beams.reduce((s, b) => s + b.w * b.k, 0);
    const a = [], kk = [], zz = [];
    beams.forEach((b, i) => {
      const per = Math.round(total * (b.w * b.k) / wsum);
      for (let j = 0; j < per; j++) {
        const g = (Math.random() + Math.random() + Math.random() - 1.5) / 1.2;
        a.push(b.ang, g * b.w, Math.random(), i); kk.push(b.k); zz.push(b.z, Math.random());
      }
    });
    const n = kk.length, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(a), 4));
    g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(kk), 1));
    g.setAttribute('aZ', new THREE.BufferAttribute(new Float32Array(zz), 2));
    const m = new THREE.ShaderMaterial({
      uniforms: beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime, uPix; attribute vec4 aR; attribute float aK; attribute vec2 aZ; varying float vA, vT;
        ${BEAM_PATH}
        void main(){
          float t = fract(aR.z + uTime * 0.008);
          vec2 xy = beamAt(aR.x, aR.w, t, aR.y, uTime);
          xy += vec2(sin(uTime * 0.4 + aZ.y * 30.0), cos(uTime * 0.33 + aZ.y * 21.0)) * 0.12;
          vec3 p = vec3(xy, aZ.x + (aZ.y - 0.5) * 2.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float h = fract(sin(aR.z * 127.1 + aR.y * 311.7 + aR.w * 74.7) * 43758.5453);
          float front = smoothstep(-2.0, 4.0, aZ.x);
          gl_PointSize = uPix * (1.2 + h * 1.8) * (30.0 / max(-mv.z, 14.0)) * (1.0 - 0.4 * front);
          float wave = 0.65 + 0.35 * sin(uTime * 0.35 + aR.w * 2.3) * sin(uTime * 0.21 + aR.w * 4.1 + t * 3.0);
          float tw = 0.6 + 0.4 * sin(uTime * (0.7 + h * 1.4) + h * 40.0);
          float edge = exp(-aR.y * aR.y / max(0.05, 0.7 * aK * aK + 0.2));
          vA = (1.0 - 0.6 * front) * aK * wave * tw * edge * smoothstep(0.12, 0.24, t) * (1.0 - smoothstep(0.55, 1.0, t)) * (1.0 - 0.55 * front);
          vT = t;
        }`,
      fragmentShader: `
        uniform float uDepth; varying float vA, vT;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = dot(c, c);
          if (r > 0.25) discard;
          vec3 col = mix(vec3(1.0, 0.93, 0.78), vec3(0.5, 0.9, 0.95), smoothstep(0.2, 0.55, vT));
          float a = smoothstep(0.25, 0.0, r) * vA * 2.2 * (0.45 + 0.55 * uDepth);
          gl_FragColor = vec4(col * a, a);
        }`,
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
    const shaftGeo = new THREE.PlaneGeometry(2, 1, 1, 60);
    beams.forEach((b, i) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uTime: uniforms.uTime, uDepth: waterU.uDepth, uAng: { value: b.ang }, uIdx: { value: i }, uW: { value: b.w }, uK: { value: b.k }, uFront: { value: b.z > 0 ? 1 : 0 } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: `
          uniform float uTime, uAng, uIdx, uW; varying vec2 vUv;
          ${BEAM_PATH}
          void main(){
            float t = 0.06 + (position.y + 0.5) * 0.94;
            vec2 xy = beamAt(uAng, uIdx, t, position.x * uW * 2.4, uTime);
            vUv = vec2(position.x, t);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(xy, ${b.z.toFixed(2)}, 1.0);
          }`,
        fragmentShader: `
          uniform float uTime, uIdx, uK, uDepth, uFront; varying vec2 vUv;
          void main(){
            float x = vUv.x, t = vUv.y;
            float across = exp(-x * x * 4.5) * (1.0 - smoothstep(0.75, 1.0, abs(x)));
            float along = smoothstep(0.08, 0.3, t) * (1.0 - smoothstep(0.45, 0.95, t));
            float play = 0.7 + 0.3 * sin(t * 9.0 - uTime * 0.5 + uIdx * 3.1) * sin(t * 4.0 + uTime * 0.21 + uIdx);
            float streak = 0.85 + 0.15 * sin(x * 7.0 + t * 3.0 + uTime * 0.3 + uIdx * 5.0);
            float wave = 0.65 + 0.35 * sin(uTime * 0.35 + uIdx * 2.3) * sin(uTime * 0.21 + uIdx * 4.1 + t * 3.0);
            vec3 col = mix(vec3(1.0, 0.92, 0.75), vec3(0.45, 0.85, 0.9), smoothstep(0.2, 0.6, t));
            float a = across * along * play * streak * wave * uK * 0.11 * (1.0 - 0.5 * uFront) * (0.45 + 0.55 * uDepth);
            gl_FragColor = vec4(col * a, a);
          }`,
      });
      const mesh = new THREE.Mesh(shaftGeo, mat);
      mesh.frustumCulled = false; mesh.renderOrder = -5;
      scene.add(mesh);
    });
  })();

  /* ---------- Su zerreleri ---------- */
  (() => {
    const n = small ? 500 : 1200, a = new Float32Array(n * 4), pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) a.set([(Math.random() - 0.5) * 44, (Math.random() - 0.5) * 24 - 6, 0.6 + Math.random() * 1.4, Math.random()], k * 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aB', new THREE.BufferAttribute(a, 4));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uPix: uniforms.uPix }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime, uPix; attribute vec4 aB; varying float vA;
        void main(){
          float y = mod(aB.w * 34.0 + uTime * aB.z * 0.35, 34.0) - 14.0;
          vec3 p = vec3(aB.x + sin(uTime * 1.3 + aB.w * 20.0) * 0.18, y, aB.y);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uPix * (0.9 + aB.z * 1.1) * (22.0 / -mv.z);
          vA = smoothstep(-14.0, -10.0, y) * (1.0 - smoothstep(14.0, 20.0, y));
        }`,
      fragmentShader: `
        varying float vA;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c);
          if (r > 0.5) discard;
          float a = smoothstep(0.5, 0.0, r) * vA * 0.55;
          gl_FragColor = vec4(vec3(0.55, 0.9, 0.95) * a, a);
        }`,
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
  })();

  /* ---------- Ortam tozları ---------- */
  const motes = (() => {
    const n = small ? 900 : 2200, p = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) p.set([(Math.random() - 0.5) * 60, (Math.random() - 0.5) * 40, -Math.random() * 40 + 8], k * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ map: GT, color: '#5fd2e0', size: 0.22, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(g, m); scene.add(pts);
    return pts;
  })();

  let figX = 0, figY = 0;
  function layout() {
    if (innerWidth >= 860) { figX = -1.6; figY = 0; } else { figX = 0; figY = 1.6; }
  }
  layout();

  /* ---------- DOM Denetleyicisi (mountDOM sonrasında bağlanır) ---------- */
  let rootEl = standalone ? document.body : null;
  let panels = [], ring = null, ringItems = [], track = null, story = null, note = null;
  let roadEl = null, roadFill = null, roadSpark = null;
  let bdavet = null, bform = null, fcard = null, favg = null, formOpenBtn = null;
  let prog = 0, progNow = 0, after = 0, afterNow = 0, locked = false;
  let active = false, breathStart = 0;
  let fovBlend = null, exiting = null, flight = null;
  let holdTarget = 0, holdBreath = 0;

  const storyMax = () => (track ? Math.max(1, track.offsetTop + track.offsetHeight - innerHeight) : 1);

  function setHold(on) {
    holdTarget = on ? 1 : 0;
    document.body?.classList.toggle('breathing', !!on);
  }

  function panelsAt(p) {
    for (const el of panels) {
      const a = +el.dataset.from, b = +el.dataset.to;
      const o = (a <= 0 ? 1 : smooth(a, a + 0.025, p)) * (1 - smooth(b - 0.025, b, p));
      el.style.opacity = o.toFixed(3);
      el.style.pointerEvents = o > 0.6 ? 'auto' : 'none';
      const y = (1 - o) * 24 * (p < a + 0.025 ? 1 : -1);
      el.style.translate = `0 ${y.toFixed(1)}px`;
    }
    let stage = 0;
    STAGES.forEach(([a], i) => { if (p >= a - 0.01) stage = i + 1; });
    if (ring) {
      ring.classList.toggle('on', p > 0.06);
      ringItems.forEach((li, i) => { li.classList.toggle('now', i + 1 === stage); li.classList.toggle('done', i + 1 < stage); });
    }
  }

  function show(el, on) {
    if (!el) return;
    if (on) { el.hidden = false; requestAnimationFrame(() => el.classList.add('on')); }
    else { el.classList.remove('on'); setTimeout(() => { el.hidden = true; }, 500); }
  }

  function lock(on) {
    locked = on;
    document.documentElement.style.overflow = on ? 'hidden' : '';
    onScrollLock?.(on);
    if (on) setHold(false);
  }

  function goOn() {
    show(bdavet, false);
    show(bform, false);
    lock(false);
  }

  function readScroll() {
    if (!active || !track || flight) return;
    prog = clamp(scrollY / storyMax());
    after = clamp((scrollY - storyMax()) / (innerHeight * 0.5));
    if (story) {
      story.style.opacity = (1 - after).toFixed(3);
      story.style.visibility = after >= 1 ? 'hidden' : '';
    }
    if (note) note.style.opacity = (1 - after).toFixed(3);
    if (ring) ring.style.opacity = (1 - after).toFixed(3);
    if (roadEl && roadFill && roadSpark) {
      const rr = roadEl.getBoundingClientRect();
      const rh = Math.max(1, roadEl.offsetHeight);
      const rp = clamp((innerHeight * 0.55 - rr.top) / rh);
      roadFill.style.clipPath = `inset(0 -24px ${((1 - rp) * 100).toFixed(2)}% -24px)`;
      roadSpark.style.transform = `translateY(${(rp * rh).toFixed(1)}px)`;
      roadSpark.style.opacity = rp > 0.002 && rp < 0.998 ? 1 : 0;
    }
  }

  let inputBound = false;
  function bindInteractiveBreath() {
    if (inputBound) return;
    inputBound = true;
    const isInteractive = (t) => t?.closest?.('a, button, input, textarea, label, .bform, .bdavet, .top, .mmenu, .nav-drop');
    addEventListener('pointerdown', (e) => {
      if (!active || locked || exiting || flight || afterNow > 0.3 || e.button !== 0 || isInteractive(e.target)) return;
      setHold(true);
    });
    for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, () => { if (holdTarget) setHold(false); });
    addEventListener('keydown', (e) => {
      if (e.code === 'Space' && active && !locked && !exiting && !flight && afterNow <= 0.3 && !isInteractive(e.target)) {
        e.preventDefault();
        setHold(true);
      }
    });
    addEventListener('keyup', (e) => { if (e.code === 'Space' && holdTarget) setHold(false); });
  }

  function bindDOM(container) {
    rootEl = container;
    const q = (s) => container.querySelector(s);
    const qa = (s) => [...container.querySelectorAll(s)];
    panels = qa('.panel');
    ring = q('#ring');
    ringItems = ring ? [...ring.children] : [];
    track = q('#track');
    story = q('#story');
    note = q('.note');
    roadEl = q('.road');
    roadFill = q('.road-fill');
    roadSpark = q('.road-spark');
    bdavet = q('#bdavet');
    bform = q('#bform');
    fcard = q('#fcard');
    favg = q('#favg');
    formOpenBtn = q('#formOpen');

    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.15 });
    qa('.reveal').forEach((el) => io.observe(el));

    addEventListener('scroll', readScroll, { passive: true });
    bindInteractiveBreath();

    q('#bdavetGo')?.addEventListener('click', goOn);
    formOpenBtn?.addEventListener('click', () => { show(bdavet, false); show(bform, true); });
    q('#formClose')?.addEventListener('click', goOn);
    fcard?.addEventListener('submit', (e) => { e.preventDefault(); goOn(); });
    fcard?.addEventListener('input', () => {
      const r = [...fcard.querySelectorAll('input[type=range]')];
      r.forEach((x) => { x.closest('.fq').querySelector('output').textContent = x.value; });
      const avg = r.reduce((s, x) => s + +x.value, 0) / r.length;
      if (favg) favg.firstChild.textContent = avg.toFixed(1).replace('.', ',') + ' ';
    });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && active && locked) goOn(); });
    q('#formAgain')?.addEventListener('click', () => { lock(true); show(bform, true); });

    if (!standalone && onReturnToDoor) {
      for (const a of qa('a[href="index.html#kapi"]')) {
        a.addEventListener('click', (ev) => {
          if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
          ev.preventDefault();
          onReturnToDoor();
        });
      }
    }
  }

  async function mountDOM(container) {
    if (domReady) {
      if (!ring && container) bindDOM(container);
      return;
    }
    const res = await fetch('biyo-prototip.html');
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const frag = document.createDocumentFragment();
    for (const sel of ['#ring', '#bdavet', '#bform', '#story', '#track', '#yol', '.biyo-foot', '.note']) {
      const el = doc.querySelector(sel);
      if (!el) continue;
      if (el.id === 'yol') el.id = 'biyoYol';
      frag.appendChild(document.importNode(el, true));
    }
    const fcardEl = frag.querySelector('.fcard');
    if (fcardEl) fcardEl.setAttribute('data-lenis-prevent', '');
    container.replaceChildren(frag);
    bindDOM(container);
    domReady = true;
  }

  let preloadPromise = null;
  function preload(container) {
    if (preloadPromise) return preloadPromise;
    if (standalone && !ring) bindDOM(document.body);
    preloadPromise = Promise.all([
      Promise.all([loadImg(FIGS[0].src), loadImg(FIGS[1].src)]).then(([im0, im1]) => {
        const seat = im1 || im0;
        const t0 = buildTarget(im0 || seat, 0, N_PTS);
        const t1 = buildTarget(seat, 1, N_PTS);
        buildFigureMesh(t0, t1);
        coreReady = true;
        setTimeout(pumpQueue, 30);
      }),
      standalone ? Promise.resolve() : mountDOM(container),
    ]);
    return preloadPromise;
  }

  /* ---------- Etkileşim & Kare güncellemesi ---------- */
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, cx: -1, cy: -1 };
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3(), localHit = new THREE.Vector3(), ndc = new THREE.Vector2();

  function setPointer(nx, ny, cx, cy) {
    mouse.x = nx; mouse.y = ny; mouse.cx = cx; mouse.cy = cy;
  }

  function resize(W, H, dpr) {
    camera.aspect = W / Math.max(1, H);
    camera.updateProjectionMatrix();
    fitWater();
    uniforms.uPix.value = dpr;
    layout();
  }

  function updatePortal(t, dtOrProg = 0, progress = 0, mainCam = null, swayX = 0, swayY = 0) {
    uniforms.uTime.value = t * 0.001;
    const isMainCam = !!(mainCam && typeof mainCam === 'object');
    const progVal = isMainCam ? progress : dtOrProg;
    const sx = isMainCam ? swayX : mouse.x * 0.35;
    const sy = isMainCam ? swayY : mouse.y * 0.2;
    if (isMainCam) {
      if (camera.fov !== mainCam.fov || Math.abs(camera.aspect - mainCam.aspect) > 0.0001) {
        camera.fov = mainCam.fov;
        camera.aspect = mainCam.aspect;
        camera.updateProjectionMatrix();
        fitWater();
      }
    } else if (typeof progress === 'number' && progress > 1 && Math.abs(camera.fov - progress) > 0.05) {
      camera.fov = progress;
      camera.updateProjectionMatrix();
      fitWater();
    }

    setPair(0, 1);
    uniforms.uMorph.value = 0;
    uniforms.uFloatA.value = 1;
    uniforms.uSwirl.value = 1;
    uniforms.uBody.value = 0;
    uniforms.uSat.value = 0.85;
    uniforms.uTension.value = 1;
    uniforms.uBreath.value = 0;
    uniforms.uHold.value = 0;
    uniforms.uWave.value = 0;
    uniforms.uRise.value = 0;
    uniforms.uFall.value = 0;
    uniforms.uRenew.value = 0;
    uniforms.uGold.value = 0;
    uniforms.uHandK.value = 0;
    flowU.uFlow.value = 0;
    torusU.uTorus.value = 0;
    uniforms.uAlpha.value = (small ? 0.32 : 0.2) * 3.8;

    const H = FIGS[0].heart;
    heart.position.set(H.x, H.y, 0.6);
    heart.material.opacity = 0.05;
    heart2.material.opacity = 0.035;
    aura.material.opacity = 0.02;

    const dist = lerp(36, 30, progVal);
    camera.position.set(lerp(sx * 2.2, sx * 1.6, progVal), lerp(7.6, 7.0, progVal) + sy * -1.0, dist);
    camera.lookAt(0, -4.5, 0);
    waterU.uDepth.value = 1;
    waterU.uTime.value = t * 0.001;
    holder.position.set(small ? 1.4 : 3.6, small ? 1.4 : -0.2, 0);
    if (!calm) {
      holder.rotation.x = 0;
      holder.rotation.y = yawAt(0) + sx * 0.14 + Math.sin(t * 0.0002) * 0.05;
      holder.rotation.z = Math.sin(t * 0.00045) * 0.018;
      motes.rotation.y = t * 0.00002;
    }
  }

  function enter(fromFov = 42) {
    active = true;
    exiting = null;
    prog = progNow = after = afterNow = 0;
    setHold(false);
    holdBreath = 0;
    breathStart = 0;
    fovBlend = Math.abs(fromFov - 42) > 0.1 ? { from: fromFov, to: 42, t: 0, dur: 900 } : null;
    camera.fov = fromFov;
    camera.updateProjectionMatrix();
    fitWater();
    readScroll();
    panelsAt(0);
    window.__biyo = {
      scene,
      holder,
      get u() { return uniforms; },
      get pair() { return [curTargetA, curTargetB, progNow]; },
      get morphAt() { return morphAt; },
    };
  }

  function flyToRoad({ onNote, onDone } = {}) {
    goOn();
    setHold(false);
    if (ring) ring.style.opacity = '';
    const targetY = roadEl ? roadEl.getBoundingClientRect().top + scrollY : storyMax();
    const fromP = progNow;
    const dur = clamp(2400 + (1 - fromP) * 6400, 1500, 8800);
    const stages = panels
      .filter((el) => el.classList.contains('stage'))
      .map((el) => ({ el, p: (+el.dataset.from + +el.dataset.to) / 2 }))
      .filter((s) => s.p > fromP + 0.02 && s.p < 0.98);
    const rests = stages.map((s) => {
      const kTarget = clamp((s.p - fromP) / Math.max(0.01, 1 - fromP));
      let a = 0, b = 1;
      for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (gentle(m) < kTarget) a = m; else b = m; }
      return { el: s.el, t: a * dur };
    });
    const STEP_MS = 1050;
    rests.forEach((r, i) => {
      const gap = Math.min(i ? r.t - rests[i - 1].t : r.t, i < rests.length - 1 ? rests[i + 1].t - r.t : dur - r.t);
      r.w = Math.min(380, gap * 0.48);
      r.rate = clamp((2 * r.w / STEP_MS) ** 2, 0.015, 1);
    });
    flight = { fromP, fromAfter: afterNow, targetY, t: 0, dur, speed: 1, rests, onNote, onDone, lastRest: null };
  }

  function speedUpFlight() {
    if (!flight || flight.t < 450) return false;
    flight.speed = 3;
    return true;
  }

  function cancelFlight() {
    if (!flight) return;
    const fn = flight.onNote;
    flight = null;
    fn?.(null);
  }

  function prepareExit(toFov) {
    cancelFlight();
    setHold(false);
    goOn();
    if (Math.abs(camera.fov - toFov) < 0.1 && progNow < 0.005) {
      camera.fov = toFov;
      camera.updateProjectionMatrix();
      fitWater();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = () => { if (!settled) { settled = true; resolve(); } };
      exiting = { fromFov: camera.fov, toFov, fromProg: progNow, t: 0, dur: 420, resolve: done };
      setTimeout(done, 520);
    });
  }

  function leave() {
    cancelFlight();
    setHold(false);
    active = false;
    exiting = null;
    fovBlend = null;
    goOn();
  }

  function updateActive(t, dt) {
    uniforms.uTime.value = t * 0.001;
    if (exiting) {
      exiting.t += dt;
      const k = smooth(0, 1, clamp(exiting.t / exiting.dur));
      progNow = lerp(exiting.fromProg, 0, k);
      const nextFov = lerp(exiting.fromFov, exiting.toFov, k);
      if (Math.abs(camera.fov - nextFov) > 0.01) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
        fitWater();
      }
      if (k >= 1) {
        const res = exiting.resolve;
        exiting = null;
        res();
      }
    } else if (flight) {
      const rest = flight.speed > 1 ? null : flight.rests.find((r) => Math.abs(flight.t - r.t) < r.w);
      const pace = rest ? lerp(1, rest.rate, Math.cos(((flight.t - rest.t) / rest.w) * Math.PI / 2) ** 2) : 1;
      const curNote = rest ? rest.el : null;
      if (curNote !== flight.lastRest) {
        flight.lastRest = curNote;
        flight.onNote?.(curNote);
      }
      flight.t += dt * flight.speed * pace;
      const fk = gentle(clamp(flight.t / flight.dur));
      prog = progNow = lerp(flight.fromP, 1, fk);
      after = afterNow = Math.max(flight.fromAfter, smooth(0.84, 1, fk));
      if (fovBlend) {
        fovBlend.t += dt;
        const k = smooth(0, 1, clamp(fovBlend.t / fovBlend.dur));
        camera.fov = lerp(fovBlend.from, fovBlend.to, k);
        camera.updateProjectionMatrix();
        fitWater();
        if (k >= 1) fovBlend = null;
      }
      if (flight.t >= flight.dur) {
        const done = flight;
        flight = null;
        done.onNote?.(null);
        scrollTo(0, done.targetY);
        readScroll();
        done.onDone?.(done.targetY);
      }
    } else {
      progNow = calm ? prog : progNow + (prog - progNow) * (1 - Math.exp(-dt / 180));
      if (fovBlend) {
        fovBlend.t += dt;
        const k = smooth(0, 1, clamp(fovBlend.t / fovBlend.dur));
        camera.fov = lerp(fovBlend.from, fovBlend.to, k);
        camera.updateProjectionMatrix();
        fitWater();
        if (k >= 1) fovBlend = null;
      }
    }
    afterNow = calm ? after : afterNow + (after - afterNow) * (1 - Math.exp(-dt / 240));
    holdBreath = calm ? 0 : holdBreath + (holdTarget - holdBreath) * (1 - Math.exp(-dt / (holdTarget ? 320 : 480)));

    const p = progNow;
    const mo = morphAt(p);
    setPair(mo.A, mo.B);
    uniforms.uMorph.value = mo.m;
    uniforms.uFloatA.value = mo.A === 0 ? 1 : 0;
    uniforms.uSwirl.value = mo.A === 0 ? 1 : (STAGE_FIG.some((fr) => fr.indexOf(mo.A) > -1 && fr.indexOf(mo.B) > fr.indexOf(mo.A)) ? 0.18 : 0.55);
    const floatK = mo.A === 0 ? 1 - mo.m : 0;
    uniforms.uBody.value = 1 - floatK;
    const hA = FIGS[mo.A], hB = FIGS[mo.B];
    if (hA.heart && hB.heart) uniforms.uHeart.value.lerpVectors(hA.heart, hB.heart, mo.m);
    if (hA.neck && hB.neck) uniforms.uNeck.value.lerpVectors(hA.neck, hB.neck, mo.m);

    const s = (i) => inStage(i, p);
    const free = smooth(STAGES[1][0] - 0.02, STAGES[1][0] + 0.06, p);
    uniforms.uTension.value = lerp(1, 0.08, free) * (1 - smooth(STAGES[3][0] - 0.03, STAGES[3][0], p) * 0.9);
    uniforms.uSat.value = lerp(lerp(lerp(0.15, 0.4, s(0)), 0.8, free), 1, smooth(STAGES[2][0], STAGES[2][1], p));
    uniforms.uSat.value = lerp(uniforms.uSat.value, 0.85, floatK);
    uniforms.uAlpha.value = (small ? 0.32 : 0.2) * (1 + 0.4 * free) * (1 + 2.8 * floatK) * (1 - afterNow * 0.28);
    uniforms.uRise.value = s(1) + s(6) * 0.5;
    uniforms.uFall.value = s(2);
    uniforms.uRenew.value = s(5);
    uniforms.uGold.value = smooth(STAGES[6][0] - 0.03, STAGES[6][0] + 0.05, p);

    if (!breathStart) breathStart = t;
    const br = breathAt(t - breathStart);
    uniforms.uBreath.value = br.v * (0.45 + 0.55 * free) * uniforms.uBody.value;
    uniforms.uHold.value = holdBreath * (0.35 + 0.65 * uniforms.uBody.value);
    uniforms.uWave.value = (0.45 + 0.55 * free + 1.2 * s(3)) * uniforms.uBody.value;
    flowU.uFlow.value = s(1) + s(6);
    torusU.uTorus.value = (s(5) * 0.45 + smooth(STAGES[6][0] - 0.05, STAGES[6][0] + 0.06, p) * 0.9) * (1 - afterNow * 0.4);

    // Alternatif sağ/sol kadraj & 3B kontrollü dönüş
    mouse.sx += (mouse.x - mouse.sx) * 0.04; mouse.sy += (mouse.y - mouse.sy) * 0.04;
    const dive = smooth(0, 0.16, p), rise = smooth(STAGES[6][0] - 0.04, 1, p);
    const altSide = innerWidth >= 1120 ? smooth(0.1, 0.85, s(2) + s(5)) : 0;
    const sideX = lerp(figX, 2.05, altSide) * (1 - afterNow);
    const curX = lerp(sideX, small ? 1.4 : 3.6, floatK);
    const curY = lerp(figY + afterNow * 0.3, small ? 1.4 : -0.2, floatK);
    const dist = lerp(30, 19, dive) + rise * 1.5 - holdBreath * 1.2 + afterNow * 7.5;
    camera.position.set(mouse.sx * 1.6, lerp(7, 0.2, dive) + rise * 1.2 + afterNow * 1.0 + mouse.sy * -1.0, dist);
    camera.lookAt(lerp(0, curX * 0.12, dive) * (1 - afterNow), lerp(-4.5, 0, dive) + rise * 0.6 + afterNow * 0.35, 0);
    waterU.uDepth.value = lerp(1, 0.45, dive) + rise * 0.35;
    waterU.uTime.value = t * 0.001;
    holder.position.set(curX, curY, 0);
    if (!calm) {
      holder.rotation.y = yawAt(p) + mouse.sx * 0.16 + Math.sin(t * 0.00022) * 0.05;
      holder.rotation.x = mouse.sy * 0.04;
      holder.rotation.z = Math.sin(t * 0.00045) * 0.018 * (1 - afterNow * 0.5);
      motes.rotation.y = t * 0.00002;
    }

    // 05 Enerji Dengesi: imleç konumu holder lokal 3B uzayına çevrilir
    const handOn = s(4);
    uniforms.uHandK.value += ((mouse.cx >= 0 ? handOn : 0) - uniforms.uHandK.value) * 0.08;
    if (mouse.cx >= 0 && handOn > 0.01) {
      ndc.set((mouse.cx / innerWidth) * 2 - 1, -(mouse.cy / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), holder.position);
      if (ray.ray.intersectPlane(plane, hit)) {
        localHit.copy(hit);
        holder.worldToLocal(localHit);
        uniforms.uHand3.value.copy(localHit);
      }
    }

    // Kalp ışığı
    const H = uniforms.uHeart.value;
    const hOp = (0.05 + 0.16 * uniforms.uBody.value) * (0.6 + 0.4 * uniforms.uSat.value) * (0.8 + 0.5 * uniforms.uBreath.value + 0.4 * holdBreath) * (1 + 0.6 * s(4) + 0.5 * uniforms.uGold.value);
    const hs = 1.5 + 0.5 * uniforms.uBreath.value + 0.4 * holdBreath;
    heart.position.set(H.x, H.y, 0.6);
    heart.material.opacity = hOp;
    heart.scale.set(hs * (1 + 0.12 * Math.sin(t * 0.0007)), hs * (1.15 + 0.1 * Math.sin(t * 0.0005 + 1)), 1);
    heart.material.rotation = Math.sin(t * 0.0002) * 0.6;
    heart2.material.opacity = hOp * 0.7;
    heart2.scale.set(hs * 0.7 * (1.2 + 0.15 * Math.sin(t * 0.0009 + 2)), hs * 0.7, 1);
    heart2.position.set(H.x + Math.sin(t * 0.0006) * 0.12, H.y + Math.cos(t * 0.0005) * 0.1, 0.55);
    aura.material.opacity = 0.02 + 0.06 * free + 0.03 * uniforms.uBreath.value + 0.05 * uniforms.uGold.value + 0.04 * holdBreath;

    panelsAt(p);
  }

  return {
    scene,
    camera,
    bloom: { strength: 0.55, radius: 0.5, threshold: 0.3 },
    get isReady() { return coreReady && domReady; },
    preload,
    resize,
    setPointer,
    updatePortal,
    enter,
    prepareExit,
    leave,
    flyToRoad,
    speedUpFlight,
    cancelFlight,
    get flying() { return !!flight; },
    updateActive,
    readScroll,
  };
}
