// Biyoenerji ve NLP Rehberlik yolu (deneme). Numeroloji yolunda kamera yolculuk eder; burada kamera neredeyse
// durur, değişen insandır. Su altında süzülen bir figür, yedi aşama boyunca ışık zerreleriyle hâlden hâle geçer:
// oturur, arınır, uyumlanır, dengelenir, yenilenir ve sonunda ayakta, dengede durur. Three.js (MIT).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { isikPerde, kemerZaman } from './isik-perde.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = innerWidth < 860 || matchMedia('(pointer: coarse)').matches;

/* ---------- Sahne ---------- */
const canvas = $('#biyo');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const scene = new THREE.Scene();
scene.background = new THREE.Color('#020a0d');
window.__biyo = { renderer, scene, get bloom() { return bloom; }, get u() { return uniforms; }, get pair() { return [curA, curB, progNow]; }, get morphAt() { return morphAt; } };   // deneme sırasında ayar için
scene.fog = new THREE.FogExp2('#020a0d', 0.018);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
let composer = null, bloom = null;
function resize() {
  const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio, small ? 1.5 : 2);
  renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
  camera.aspect = W / H; camera.updateProjectionMatrix();
  if (typeof fitWater === 'function') fitWater();
  if (!small) {
    if (!composer) {
      composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * dpr, H * dpr, { type: THREE.HalfFloatType }));
      composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.55, 0.5, 0.3);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    }
    composer.setPixelRatio(dpr); composer.setSize(W, H);
  }
  layout();
}

/* ---------- Figür: görselden ışık zerreleri ----------
   Yedi figür görseli (süzülen, oturan, Arınma, Uyumlama, Enerji Dengesi, Yenilenme, ayakta) aynı sayıda zerreye
   çevrilir. Kaydırdıkça zerreler bir figürden ötekine akar: iki hedef (A, B) GPU'ya verilir, uMorph ile geçilir. */
const SIZE = 10;                         // figürün dünya ölçüsünde boyu
const px2w = (x, y) => new THREE.Vector2((x / 512 - 0.5) * SIZE, -(y / 512 - 0.5) * SIZE);
// Her figür: görsel, kalp yeri, boyun yeri (görselin 512'lik ölçüsünde)
const FIGS = [
  { src: 'assets/biyo/figur-suzulen.png', heart: px2w(290, 150), neck: px2w(330, 105) },
  { src: 'assets/biyo/figur.png', heart: px2w(280, 240), neck: px2w(262, 165) },
  { src: 'assets/biyo/figur-arinma-1.png', heart: px2w(285, 228), neck: px2w(258, 160) },   // Arınma 1: eller göğüste, omuzlarda toprak
  { src: 'assets/biyo/figur-uyumlama.png', heart: px2w(278, 240), neck: px2w(262, 165) },
  { src: 'assets/biyo/figur-denge.png', heart: px2w(282, 235), neck: px2w(262, 165) },
  { src: 'assets/biyo/figur-yenilenme.png', heart: px2w(278, 240), neck: px2w(262, 165) },
  { src: 'assets/biyo/figur-ayakta.png', heart: px2w(268, 175), neck: px2w(262, 108) },
  { src: 'assets/biyo/figur-serbest.png', heart: px2w(280, 240), neck: px2w(292, 150) },   // Serbestleşme: baş hafif yukarıda, avuçlar açık
  { src: 'assets/biyo/figur-arinma-2.png', heart: px2w(282, 237), neck: px2w(258, 160) },   // Arınma 2: eller açılır, toprak dökülür
  { src: 'assets/biyo/figur-arinma-3.png', heart: px2w(275, 230), neck: px2w(258, 152) },   // Arınma 3: beden temiz, baş dik
  // Aşama içi kareler (kalp yeri görselden bulunur): 10-11 Farkındalık, 12-13 Serbestleşme, 14-15 Uyumlama,
  // 16-17 Enerji Dengesi, 18-19 Yenilenme, 20-21 Bütünleşme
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
const uniforms = {
  uTime: { value: 0 }, uMorph: { value: 0 }, uFloatA: { value: 1 }, uSwirl: { value: 1 }, uBody: { value: 0 },
  uSat: { value: 0.15 }, uTension: { value: 1 }, uBreath: { value: 0 },
  uAlpha: { value: small ? 0.32 : 0.2 }, uSize: { value: small ? 1.6 : 1.35 }, uPix: { value: 1 },
  uHeart: { value: FIGS[1].heart.clone() }, uNeck: { value: FIGS[1].neck.clone() },
  uWave: { value: 0 }, uRise: { value: 0 }, uFall: { value: 0 }, uRenew: { value: 0 }, uGold: { value: 0 },
  uHand: { value: new THREE.Vector2(99, 99) }, uHandK: { value: 0 },
};
const figMat = new THREE.ShaderMaterial({
  uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `
    uniform float uTime, uMorph, uFloatA, uSwirl, uBody, uTension, uBreath, uSize, uPix, uWave, uRise, uFall, uHandK;
    uniform vec2 uHeart, uNeck, uHand;
    attribute vec3 aPosA, aPosB, aColA, aColB; attribute vec4 aSeed;
    varying vec3 vColor; varying float vA, vEarth, vY, vHand;
    void main(){
      // A'dan B'ye: her zerre biraz farklı anda yerine akar
      float g = smoothstep(aSeed.x * 0.4, aSeed.x * 0.4 + 0.6, uMorph);
      vec3 f = aPosA;
      // A süzülen figürse: suda ağırlıksız süzülüş, beden yavaşça döner, iner çıkar
      float fa = sin(uTime * 0.17) * 0.16 * uFloatA;
      f.xy = vec2(f.x * cos(fa) - f.y * sin(fa), f.x * sin(fa) + f.y * cos(fa));
      f += uFloatA * vec3(sin(uTime * 0.21) * 0.35, sin(uTime * 0.29) * 0.45, 0.0);
      float t = uTime * 0.3 + aSeed.y * 6.283;
      f += uFloatA * vec3(sin(t) * 0.05, cos(t * 0.8) * 0.05, sin(t * 0.6) * 0.08);
      vec3 p = mix(f, aPosB, g);
      float by = mix(aPosA.y, aPosB.y, g);
      // akarken hafif dağılma: zerreler suda savrulur gibi
      p += sin(g * 3.14159) * uSwirl * vec3((aSeed.y - 0.5) * 1.4, (aSeed.z - 0.5) * 0.8, (aSeed.x - 0.5) * 1.2);
      // Gerginlik: titreşen, huzursuz zerreler; serbestleştikçe durulur
      float jit = uTension * uBody * (0.04 + 0.05 * aSeed.z);
      p += jit * vec3(sin(uTime * 9.0 + aSeed.w * 40.0), cos(uTime * 8.0 + aSeed.y * 37.0), 0.0);
      // Baş: boyun hizasının üstü yavaşça eğilip kalkar
      float hw = smoothstep(uNeck.y - 0.5, uNeck.y + 0.5, by) * uBody;
      float ha = sin(uTime * 0.33) * 0.055 * hw;
      vec2 hd = p.xy - uNeck;
      p.xy = uNeck + vec2(hd.x * cos(ha) - hd.y * sin(ha), hd.x * sin(ha) + hd.y * cos(ha));
      // Nefes: göğüs genişler, üst gövde hafifçe kalkar
      vec2 d = p.xy - uHeart;
      float w = exp(-dot(d, d) / 9.0);
      p.xy = uHeart + d * (1.0 + uBreath * 0.09 * w);
      p.z += uBreath * 0.5 * w;
      p.y += uBreath * 0.14 * smoothstep(uHeart.y - 3.0, uHeart.y, by) * uBody;
      // Işık dalgası: tabandan başa yürüyen parıltı
      float wy = mod(uTime * 1.1, 17.0) - 7.0;
      float wv = exp(-pow((by - wy) / 0.7, 2.0)) * uBody * uWave;
      p.xy += normalize(p.xy - vec2(0.0, -1.0) + 0.001) * wv * 0.1;
      // Yükselen zerreler (Serbestleşme)
      float rise = step(0.965, aSeed.z) * uBody * uRise;
      float rf = fract(uTime * 0.07 + aSeed.y * 3.0);
      p.y += rise * rf * 3.5;
      p.x += rise * sin(rf * 6.0 + aSeed.x * 9.0) * 0.35;
      // Arınma: toprak renkli ağır zerreler bedenden dökülüp aşağı süzülür, söner
      float fall = step(aSeed.z, 0.22) * uFall * uBody;
      float ff = fract(uTime * 0.05 + aSeed.y * 2.0);
      p.y -= fall * ff * 4.5;
      p.x += fall * sin(ff * 5.0 + aSeed.x * 7.0) * 0.4;
      // Enerji Dengesi: el (imleç) yakınındaki zerreler hafifçe açılır ve parlar
      vec2 hv = p.xy - uHand;
      float hk = exp(-dot(hv, hv) / 2.2) * uHandK;
      p.xy += normalize(hv + 0.001) * hk * 0.35;
      p.z += hk * 0.6;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      // süzülen figürde zerreler daha ince: ayrıntı belirgin olsun
      gl_PointSize = uSize * uPix * (0.6 + aSeed.z * 0.9) * (18.0 / -mv.z) * mix(1.0, 0.6, uFloatA * (1.0 - g));
      vColor = mix(aColA, aColB, g);
      vEarth = fall;
      vY = by;
      vHand = hk;
      vA = 0.85 + 0.15 * uBody;
      vA *= 0.75 + 0.25 * sin(uTime * (0.8 + aSeed.z) + aSeed.y * 9.0);
      vA *= (1.0 + wv * 2.6) * mix(1.0, (1.0 - rf) * 1.8, rise) * mix(1.0, (1.0 - ff) * 1.4, fall) * (1.0 + hk * 2.0);
    }`,
  fragmentShader: `
    uniform float uSat, uAlpha, uBreath, uRenew, uGold, uTime; varying vec3 vColor; varying float vA, vEarth, vY, vHand;
    void main(){
      vec2 c = gl_PointCoord - 0.5; float r = dot(c, c);
      if (r > 0.25) discard;
      float a = smoothstep(0.25, 0.0, r);
      float grey = dot(vColor, vec3(0.3, 0.55, 0.15));
      vec3 earth = vec3(grey) * vec3(1.0, 0.8, 0.58);
      vec3 col = mix(earth, vColor, uSat);
      col = mix(col, earth * 1.1, vEarth);                                   // dökülen toprak
      // Yenilenme: yerden yükselen taze, yeşile çalan ışık
      float rn = uRenew * smoothstep(4.0, -5.0, vY) * (0.55 + 0.45 * sin(vY * 1.3 - uTime * 1.4));
      col = mix(col, vec3(0.55, 1.0, 0.78) * (0.6 + grey), rn * 0.55);
      // Bütünleşme: turkuaz ve altın bütün bedende harmanlanır
      col = mix(col, vec3(1.0, 0.84, 0.55) * (0.5 + grey * 1.2), uGold * 0.35);
      col = mix(col, vec3(1.0, 0.88, 0.6), vHand * 0.6);                      // elin değdiği yer
      col *= 1.0 + uBreath * 0.25;
      gl_FragColor = vec4(col * a * vA * uAlpha, a * vA * uAlpha);
    }`,
});
let figure = null, targets = null, curA = -1, curB = -1;
/* Görselden parlaklık ağırlıklı zerre örneği: her zerre için yer, renk, parlaklık */
function sampleImage(img, N, even = false) {
  const S = 512, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, S, S);
  const data = ctx.getImageData(0, 0, S, S).data;
  const cum = new Float32Array(S * S);
  // even: zerreler parlaklığa değil çizgilere göre dağılır (parlaklık − çevresinin ortalaması). Geniş hale ve
  // büyük parıltılar zerreleri yutmaz, bedenin çizgileri öne çıkar.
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
    // even: çok parlak bölgeler zerreleri kendine toplamasın, beden eşit dolsun
    sum += l > 0.1 ? (even ? Math.max(0, l - blur[i]) * 3 + 0.12 * l : Math.pow(l, 1.6)) : 0;
    cum[i] = sum;
    if (r > 150 && r > b * 1.35 && gg > b) { const w = r / 255; hx += (i % S) * w; hy += Math.floor(i / S) * w; hn += w; }   // altın kalp ışığı
  }
  const out = new Array(N);
  for (let k = 0; k < N; k++) {
    const target = Math.random() * sum;
    let lo = 0, hi = S * S - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < target) lo = m + 1; else hi = m; }
    const px = (lo % S) + Math.random(), py = Math.floor(lo / S) + Math.random();
    const r = data[lo * 4] / 255, g = data[lo * 4 + 1] / 255, b = data[lo * 4 + 2] / 255, l = Math.max(r, g, b);
    out[k] = { x: (px / S - 0.5) * SIZE, y: -(py / S - 0.5) * SIZE, z: (l - 0.5) * 0.9 + (Math.random() - 0.5) * 0.7, r, g, b, l };
  }
  // Dönüşüm düzgün aksın diye: yukarıdan aşağı sırala, her bantta soldan sağa
  out.sort((p, q) => q.y - p.y);
  const B = 240;
  for (let i = 0; i < N; i += B) {
    const part = out.slice(i, i + B).sort((p, q) => p.x - q.x);
    for (let j = 0; j < part.length; j++) out[i + j] = part[j];
  }
  out.heart = hn > 20 ? [hx / hn, hy / hn] : [278, 240];
  return out;
}
function buildFigure(imgs) {
  const N = small ? 26000 : 60000;
  targets = imgs.map((im, i) => {
    const P = sampleImage(im, N, FIGS[i] && FIGS[i].even), pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    // kalp ve boyun yeri verilmemişse görseldeki altın ışıktan bul
    if (FIGS[i] && !FIGS[i].heart) { const [x, y] = P.heart; FIGS[i].heart = px2w(x, y); FIGS[i].neck = px2w(x - 15, y - 75); }
    const sc = i === 0 ? 1.2 : 1, dy = i === 0 ? 0.6 : 0, dz = i === 0 ? 0.9 : 1;   // süzülen figür biraz büyük, daha net
    P.forEach((a, k) => {
      pos[k * 3] = a.x * sc; pos[k * 3 + 1] = a.y * sc + dy; pos[k * 3 + 2] = a.z * dz;
      const boost = 1.25 / Math.max(0.35, a.l);
      col[k * 3] = Math.min(1, a.r * boost); col[k * 3 + 1] = Math.min(1, a.g * boost); col[k * 3 + 2] = Math.min(1, a.b * boost);
    });
    return { pos, col };
  });
  const seed = new Float32Array(N * 4);
  for (let k = 0; k < N; k++) seed.set([Math.random(), Math.random(), Math.random(), 0], k * 4);
  const geo = new THREE.BufferGeometry();
  const dyn = (arr) => new THREE.BufferAttribute(arr, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('aPosA', dyn(new Float32Array(N * 3)));
  geo.setAttribute('aPosB', dyn(new Float32Array(N * 3)));
  geo.setAttribute('aColA', dyn(new Float32Array(N * 3)));
  geo.setAttribute('aColB', dyn(new Float32Array(N * 3)));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  figure = new THREE.Points(geo, figMat);
  figure.frustumCulled = false;
  holder.add(figure);
}
// Hangi iki figür arasında olduğumuz değişince zerre yerlerini GPU'ya yeniden ver
function setPair(A, B) {
  if (!figure || (A === curA && B === curB)) return;
  const g = figure.geometry;
  g.attributes.aPosA.array.set(targets[A].pos); g.attributes.aColA.array.set(targets[A].col);
  g.attributes.aPosB.array.set(targets[B].pos); g.attributes.aColB.array.set(targets[B].col);
  for (const k of ['aPosA', 'aPosB', 'aColA', 'aColB']) g.attributes[k].needsUpdate = true;
  curA = A; curB = B;
}
const holder = new THREE.Group();
scene.add(holder);

/* ---------- Kalp ışığı: nefesle büyüyüp küçülen sıcak bir hâle ---------- */
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const GT = glowTex();
// Kalp ışığı: kenarı belli olmayan sisli parıltı; iki parça üst üste hafifçe kıpırdar, tam daire görünmez
function softTex() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), im = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x - S / 2 + 0.5) / (S / 2), dy = (y - S / 2 + 0.5) / (S / 2), d2 = dx * dx + dy * dy;
    const v = Math.exp(-d2 * 7) * (1 - Math.min(1, d2));            // gauss: kenara doğru sıfıra iner
    const i = (y * S + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(v * 255);
  }
  g.putImageData(im, 0, 0);
  return new THREE.CanvasTexture(c);
}
const ST = softTex();
const heartMat = () => new THREE.SpriteMaterial({ map: ST, color: '#ffd9a0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
const heart = new THREE.Sprite(heartMat()), heart2 = new THREE.Sprite(heartMat());
holder.add(heart, heart2);
const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: GT, color: '#2aa6c8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
aura.position.set(0, -0.3, -1.5);
aura.scale.setScalar(16);
holder.add(aura);

/* ---------- Sarmal akım: figürün çevresinde aşağıdan yukarı dönen enerji (Serbestleşme'de belirir) ---------- */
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

/* ---------- Su: yukarıdan süzülen ışık huzmeleri ve derinlikle koyulaşan deniz yeşili ---------- */
const waterU = { uTime: { value: 0 }, uDepth: { value: 1 }, uAspect: { value: 1 } };
const water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
  uniforms: waterU, depthWrite: false, depthTest: false, fog: false,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform float uTime, uDepth, uAspect; varying vec2 vUv;
    void main(){
      vec2 u = vUv; float x = (u.x - 0.5) * uAspect;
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

/* ---------- Işık huzmeleri: suyun yüzeyinden süzülen güneş ışığı. Tek kaynaktan yelpaze gibi açılır;
   her huzmenin açısı, genişliği, parlaklığı farklıdır, üstten geçen dalgalarla yavaşça güçlenip zayıflar. ---------- */
const beamU = { uTime: uniforms.uTime, uPix: uniforms.uPix, uDepth: waterU.uDepth };
// Huzmenin yolu: tek kaynaktan çıkar, derine indikçe genişler, boyunca hafifçe kıvrılır (zerre ve ışık hacmi aynı yolu izler)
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
    ang += 0.06 + Math.random() * 0.1;                       // düzensiz aralıklar
    // derinlik: çoğu arkada, bazıları figürün önünden geçer (izleyen suyun içinde gibi)
    const z = i % 4 === 1 ? 2 + Math.random() * 4 : -18 + Math.random() * 14;
    beams.push({ ang, w: 0.25 + Math.pow(Math.random(), 2) * 1.1, k: 0.35 + Math.random() * 0.65, z });
  }
  const wsum = beams.reduce((s, b) => s + b.w * b.k, 0);
  const a = [], kk = [], zz = [];
  beams.forEach((b, i) => {
    const per = Math.round(total * (b.w * b.k) / wsum);
    for (let j = 0; j < per; j++) {
      const g = (Math.random() + Math.random() + Math.random() - 1.5) / 1.2;   // ışığın içinde dağınık toz, çizgi değil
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
        float t = fract(aR.z + uTime * 0.008);              // kaynaktan uzaklık (0 yüzey, 1 derin)
        vec2 xy = beamAt(aR.x, aR.w, t, aR.y, uTime);
        // toz suda kendi kendine de kıpırdar
        xy += vec2(sin(uTime * 0.4 + aZ.y * 30.0), cos(uTime * 0.33 + aZ.y * 21.0)) * 0.12;
        vec3 p = vec3(xy, aZ.x + (aZ.y - 0.5) * 2.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float h = fract(sin(aR.z * 127.1 + aR.y * 311.7 + aR.w * 74.7) * 43758.5453);
        float front = smoothstep(-2.0, 4.0, aZ.x);                          // öndeki huzmelerde toz küçük ve seyrek
        gl_PointSize = uPix * (1.2 + h * 1.8) * (30.0 / max(-mv.z, 14.0)) * (1.0 - 0.4 * front);
        // yüzey dalgaları: huzme boyunca ve zamanla yavaş güçlenip zayıflama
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
        vec3 col = mix(vec3(1.0, 0.93, 0.78), vec3(0.5, 0.9, 0.95), smoothstep(0.2, 0.55, vT));   // yüzeye yakın güneş tonu
        float a = smoothstep(0.25, 0.0, r) * vA * 2.2 * (0.45 + 0.55 * uDepth);
        gl_FragColor = vec4(col * a, a);
      }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
  // Işık hacmi: her huzmenin içini dolduran yumuşak, kenarı belli olmayan parıltı. Tozla aynı yolu izler;
  // boyunca yavaşça gezinen açık koyu dalgalar suyun yüzeyinden geçen ışık oyununu andırır.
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
          // ışık oyunu: huzme boyunca süzülen yumuşak parlak bölgeler ve kenarda titreşen şeritler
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

/* ---------- Su zerreleri: ağır ağır süzülen küçük ışık noktaları ---------- */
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

/* ---------- Ortam: suda süzülür gibi yükselen soluk ışık zerreleri (yıldız değil) ---------- */
const motes = (() => {
  const n = small ? 900 : 2200, p = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) p.set([(Math.random() - 0.5) * 60, (Math.random() - 0.5) * 40, -Math.random() * 40 + 8], k * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({ map: GT, color: '#5fd2e0', size: 0.22, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });   // yuvarlak, ışıldayan nokta
  const pts = new THREE.Points(g, m); scene.add(pts);
  return pts;
})();

/* ---------- Yerleşim: masaüstünde figür solda (yazı sağda), telefonda üstte ---------- */
let figX = 0, figY = 0;
function layout() {
  if (innerWidth >= 860) { figX = -1.6; figY = 0; } else { figX = 0; figY = 1.6; }
}

/* ---------- Kaydırma ↔ aşamalar ----------
   Yedi aşamanın kaydırma aralıkları ve her aşamada görünen figür. Figür geçişleri aşama aralarında olur. */
const STAGES = [[0.08, 0.2], [0.22, 0.33], [0.35, 0.46], [0.48, 0.59], [0.61, 0.72], [0.74, 0.85], [0.87, 1.01]];
// Her aşamanın kareleri: birden fazla kare varsa figür aşamanın içinde de kaydırdıkça hareket eder
const STAGE_FIG = [[1, 10, 11], [7, 12, 13], [2, 8, 9], [3, 14, 15], [4, 16, 17], [5, 18, 19], [6, 20, 21]];
// Geçiş pencereleri: [başla, bitir, A, B]
const GATHER_END = 0.12;
const MORPHS = [[0.03, GATHER_END, 0, 1]];
let lastFig = 1, holdFrom = GATHER_END;
const BETWEEN = 0.028;                                  // aşamalar arası geçişin yarı genişliği
STAGE_FIG.forEach((frames, i) => {
  const [, b] = STAGES[i];
  if (i > 0) {                                          // önceki aşamadan bu aşamanın ilk karesine
    const c = (STAGES[i - 1][1] + STAGES[i][0]) / 2;
    MORPHS.push([c - BETWEEN, c + BETWEEN, lastFig, frames[0]]);
    lastFig = frames[0]; holdFrom = c + BETWEEN;
  }
  // aşamanın kareleri, gelen ve giden geçiş arasında eşit sürelerle sırayla akar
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
// Bir aşamanın içinde mi: yumuşak giriş/çıkış (0..1)
const inStage = (i, p, e = 0.03) => smooth(STAGES[i][0] - e, STAGES[i][0] + e, p) * (1 - smooth(STAGES[i][1] - e, STAGES[i][1] + e, p));
const panels = [...document.querySelectorAll('.panel')];
const ring = $('#ring'), ringItems = [...ring.children], veil = $('#veil');
isikPerde(veil);   // altın perde: gerçek ışık saçılması
// "Kapıya dön": ortada kapı şeklinde ışık açılır, ekranı doldurur; ana sayfada kapıya geri çekilir
for (const a of document.querySelectorAll('a[href="index.html#kapi"]')) a.addEventListener('click', (ev) => {
  if (ev.metaKey || ev.ctrlKey || ev.shiftKey || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  ev.preventDefault();
  const v = document.createElement('div');
  v.className = 'cikis';
  document.body.appendChild(v);
  isikPerde(v, { e: kemerZaman(1300), c: [0, 0.02] });
  sessionStorage.setItem('yolGeri', '1');
  setTimeout(() => { location.href = a.href; }, 1400);
});
addEventListener('pageshow', (ev) => { if (ev.persisted) for (const v of document.querySelectorAll('.cikis')) v.remove(); });
let prog = 0, progNow = 0;
// Hikâye yalnız .track boyunca akar; ardından gelen durak bölümü normal sayfa gibi kayar
const track = $('#track'), story = $('#story'), note = document.querySelector('.note');
const storyMax = () => Math.max(1, track.offsetTop + track.offsetHeight - innerHeight);
let after = 0;                                   // durak bölümüne ne kadar girildi (0..1)
function readScroll() {
  prog = clamp(scrollY / storyMax());
  after = clamp((scrollY - storyMax()) / (innerHeight * 0.5));
  story.style.opacity = (1 - after).toFixed(3);
  story.style.visibility = after >= 1 ? 'hidden' : '';
  if (note) note.style.opacity = (1 - after).toFixed(3);
  ring.style.opacity = (1 - after).toFixed(3);
}
// Durak bölümündeki kartlar göründükçe belirir
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
addEventListener('scroll', readScroll, { passive: true });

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
  ring.classList.toggle('on', p > 0.06);
  ringItems.forEach((li, i) => { li.classList.toggle('now', i + 1 === stage); li.classList.toggle('done', i + 1 < stage); });
}

/* ---------- Farkındalık sonunda davet ve öz değerlendirme formu ----------
   Aşağı kaydırırken Farkındalık bitince bir kez açılır; kaydırma durur, seçim yapılınca sürer. Form hiçbir yere
   veri göndermez, ortalama yalnız ekranda hesaplanır. */
const DAVET_AT = 0.21;
const bdavet = $('#bdavet'), bform = $('#bform'), fcard = $('#fcard'), favg = $('#favg');
let davetDone = false, prevProg = 0, locked = false;
function show(el, on) {
  if (on) { el.hidden = false; requestAnimationFrame(() => el.classList.add('on')); }
  else { el.classList.remove('on'); setTimeout(() => { el.hidden = true; }, 500); }
}
function lock(on) { locked = on; document.documentElement.style.overflow = on ? 'hidden' : ''; }
function davetCheck() {
  if (!davetDone && prevProg < DAVET_AT && prog >= DAVET_AT) {
    davetDone = true;
    scrollTo(0, DAVET_AT * storyMax());
    lock(true); show(bdavet, true);
    setTimeout(() => $('#formOpen').focus({ preventScroll: true }), 300);
  }
  prevProg = prog;
}
addEventListener('scroll', davetCheck, { passive: true });
function goOn() { show(bdavet, false); show(bform, false); lock(false); }
$('#bdavetGo').addEventListener('click', goOn);
$('#formOpen').addEventListener('click', () => { show(bdavet, false); show(bform, true); });
$('#formClose').addEventListener('click', goOn);
fcard.addEventListener('submit', (e) => { e.preventDefault(); goOn(); });
fcard.addEventListener('input', () => {
  const r = [...fcard.querySelectorAll('input[type=range]')];
  r.forEach((x) => { x.closest('.fq').querySelector('output').textContent = x.value; });
  const avg = r.reduce((s, x) => s + +x.value, 0) / r.length;
  favg.firstChild.textContent = avg.toFixed(1).replace('.', ',') + ' ';
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && locked) goOn(); });
// Bütünleşme: formu yeniden doldur (kaynakta form başta ve sonda uygulanır)
const again = $('#formAgain');
if (again) again.addEventListener('click', () => { lock(true); show(bform, true); });

/* ---------- Figürün kendi nefesi: 4 sn al, 6 sn ver (yalnız görsel, rehber yok) ---------- */
const IN = 4000, OUT = 6000;
function breathAt(t) {
  const c = t % (IN + OUT);
  if (c < IN) return { v: 0.5 - 0.5 * Math.cos((c / IN) * Math.PI), inhale: true };
  return { v: 0.5 + 0.5 * Math.cos(((c - IN) / OUT) * Math.PI), inhale: false };
}

/* ---------- Ana döngü ---------- */
const mouse = { x: 0, y: 0, sx: 0, sy: 0, cx: -1, cy: -1 };
addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; mouse.cx = e.clientX; mouse.cy = e.clientY; });
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
let last = performance.now(), breathStart = 0, t0 = 0;   // t0: ilk kare; altın perde sahne hazır olunca söner
function frame(t) {
  const dt = Math.min(64, t - last); last = t;
  progNow = calm ? prog : progNow + (prog - progNow) * (1 - Math.exp(-dt / 180));
  const p = progNow;
  uniforms.uTime.value = t * 0.001;
  if (!t0) t0 = t;
  const vk = 1 - smooth(300, 3400, t - t0);
  veil.style.opacity = vk.toFixed(3);
  veil.style.setProperty('--k', vk.toFixed(3));   // perde sönerken büyür: kapıdan içeri girer gibi
  if (vk <= 0 && veil.style.display !== 'none') veil.style.display = 'none';

  // Hangi figürden hangisine
  const mo = morphAt(p);
  setPair(mo.A, mo.B);
  uniforms.uMorph.value = mo.m;
  uniforms.uFloatA.value = mo.A === 0 ? 1 : 0;
  uniforms.uSwirl.value = mo.A === 0 ? 1 : (STAGE_FIG.some((fr) => fr.indexOf(mo.A) > -1 && fr.indexOf(mo.B) > fr.indexOf(mo.A)) ? 0.18 : 0.55);
  const floatK = mo.A === 0 ? 1 - mo.m : 0;              // girişte suda süzülen figür
  uniforms.uBody.value = 1 - floatK;
  const hA = FIGS[mo.A], hB = FIGS[mo.B];
  uniforms.uHeart.value.lerpVectors(hA.heart, hB.heart, mo.m);
  uniforms.uNeck.value.lerpVectors(hA.neck, hB.neck, mo.m);

  // Aşamaya göre hâller
  const s = (i) => inStage(i, p);
  const free = smooth(STAGES[1][0] - 0.02, STAGES[1][0] + 0.06, p);     // Serbestleşmeden sonra durulur
  uniforms.uTension.value = lerp(1, 0.08, free) * (1 - smooth(STAGES[3][0] - 0.03, STAGES[3][0], p) * 0.9);
  uniforms.uSat.value = lerp(lerp(lerp(0.15, 0.4, s(0)), 0.8, free), 1, smooth(STAGES[2][0], STAGES[2][1], p));
  uniforms.uSat.value = lerp(uniforms.uSat.value, 0.85, floatK);
  uniforms.uAlpha.value = (small ? 0.32 : 0.2) * (1 + 0.4 * free) * (1 + 2.8 * floatK);
  uniforms.uRise.value = s(1) + s(6) * 0.5;
  uniforms.uFall.value = s(2);
  uniforms.uRenew.value = s(5);
  uniforms.uGold.value = smooth(STAGES[6][0] - 0.03, STAGES[6][0] + 0.05, p);
  if (!breathStart) breathStart = t;
  const br = breathAt(t - breathStart);
  uniforms.uBreath.value = br.v * (0.45 + 0.55 * free) * uniforms.uBody.value;
  uniforms.uWave.value = (0.45 + 0.55 * free + 1.2 * s(3)) * uniforms.uBody.value;
  flowU.uFlow.value = s(1) + s(6);

  // Enerji Dengesi: imleç ya da parmak figürün yakınında gezince zerreler tepki verir
  const handOn = s(4);
  uniforms.uHandK.value += ((mouse.cx >= 0 ? handOn : 0) - uniforms.uHandK.value) * 0.08;
  if (mouse.cx >= 0 && handOn > 0) {
    ndc.set((mouse.cx / innerWidth) * 2 - 1, -(mouse.cy / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(plane, hit)) uniforms.uHand.value.set(hit.x - holder.position.x, hit.y - holder.position.y);
  }

  // Kalp ışığı
  const hOp = (0.05 + 0.16 * uniforms.uBody.value) * (0.6 + 0.4 * uniforms.uSat.value) * (0.8 + 0.5 * uniforms.uBreath.value) * (1 + 0.6 * s(4) + 0.5 * uniforms.uGold.value);
  const hs = 1.5 + 0.5 * uniforms.uBreath.value;
  const H = uniforms.uHeart.value;
  heart.position.set(H.x, H.y, 0.6);
  heart.material.opacity = hOp;
  heart.scale.set(hs * (1 + 0.12 * Math.sin(t * 0.0007)), hs * (1.15 + 0.1 * Math.sin(t * 0.0005 + 1)), 1);
  heart.material.rotation = Math.sin(t * 0.0002) * 0.6;
  heart2.material.opacity = hOp * 0.7;
  heart2.scale.set(hs * 0.7 * (1.2 + 0.15 * Math.sin(t * 0.0009 + 2)), hs * 0.7, 1);
  heart2.position.set(H.x + Math.sin(t * 0.0006) * 0.12, H.y + Math.cos(t * 0.0005) * 0.1, 0.55);
  aura.material.opacity = 0.02 + 0.06 * free + 0.03 * uniforms.uBreath.value + 0.05 * uniforms.uGold.value;

  // Kamera: yukarıdan dibe iner; Bütünleşme'de ışığa doğru biraz yükselir
  mouse.sx += (mouse.x - mouse.sx) * 0.04; mouse.sy += (mouse.y - mouse.sy) * 0.04;
  const dive = smooth(0, 0.16, p), rise = smooth(STAGES[6][0] - 0.04, 1, p);
  const dist = lerp(30, 19, dive) + rise * 1.5;
  camera.position.set(mouse.sx * 1.6, lerp(7, 0.2, dive) + rise * 1.2 + mouse.sy * -1.0, dist);
  camera.lookAt(0, lerp(-4.5, 0, dive) + rise * 0.6, 0);
  waterU.uDepth.value = lerp(1, 0.45, dive) + rise * 0.35;
  waterU.uTime.value = t * 0.001;
  // girişte figür ışığın tam altında; toplandıkça yerine geçer
  holder.position.set(lerp(figX, small ? 1.4 : 3.6, floatK), lerp(figY, small ? 1.4 : -0.2, floatK), 0);
  if (!calm) { holder.rotation.y = mouse.sx * 0.12 + Math.sin(t * 0.0002) * 0.05; holder.rotation.z = Math.sin(t * 0.00045) * 0.018; }
  if (!calm) motes.rotation.y = t * 0.00002;

  panelsAt(p);
  if (composer) composer.render(); else renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/* ---------- Başlat ---------- */
resize();
addEventListener('resize', resize);
uniforms.uPix.value = renderer.getPixelRatio();
readScroll();
// Yedi görsel yüklenir; biri gelmezse yerine oturan figür kullanılır
Promise.all(FIGS.map((f) => new Promise((res) => {
  const im = new Image();
  im.onload = () => res(im); im.onerror = () => res(null);
  im.src = f.src;
}))).then((imgs) => {
  const seat = imgs[1];
  buildFigure(imgs.map((im) => im || seat));
  requestAnimationFrame(frame);
});
