// Yolesca — tek akış: girişte üç yol seçilir; seçilen yolun kapısı açılır. Numeroloji yolu on adımdan geçip
// galaksinin merkezine varır, sonunda numeroloji anlatımıyla biter. Diğer iki yolun akışı hazırlanıyor.
// Yolesca V3 — "Kapı": uzayda süzülen, üzerinde yıldız olan bir kapı açılır; kamera içeri girip
// on kapılı yolculuktan galaksinin merkezine varır. Hepsi kodla üretilir (Three.js + Lenis, MIT).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isikPerde, kemerZaman, KAPI_C } from './isik-perde.js';
import { createBiyoWorld } from './biyo-world.js';
import { createKeyLock } from './key-lock.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const small = innerWidth < 860 || matchMedia('(pointer: coarse)').matches;

const COLORS = ['#ff4a4a', '#ff8f3a', '#ffd447', '#45e08f', '#3fc9f5', '#6476ff', '#b06bff', '#e8bd6e', '#f6dca6', '#ffffff'];
const NIGHT = new THREE.Color('#03040a');
const IVORY = new THREE.Color('#f3ead8');

/* ================= Açılış ekranı ================= */
const STATUS = ['Galaksi dönüyor…', 'Yıldızlar yakılıyor…', 'Kapı beliriyor…', 'Eşik hazırlanıyor…'];
const loader = $('#loader');
const t0 = performance.now();
let sceneReady = false, opened = false;
// Yol seçilene kadar giriş ekranı kaymaz. Başka sayfadan bölüm linkiyle gelindiyse (ör. #acilis) seçim yapılmış sayılır.
let gateLock = !calm && !(location.hash.length > 1 && !['#giris', '#kapi'].includes(location.hash));
root.classList.toggle('gate-lock', gateLock);
function openSite() {
  if (opened) return;
  opened = true;
  loader.classList.add('done');
  root.classList.remove('is-loading');
  if (lenis && !gateLock) lenis.start();
  // Başka sayfadan bölüm linkiyle gelindiyse (ör. Numeroloji formundan #acilis) o bölümün metnini ortala
  const sec = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (sec && sec.matches('main section')) {
    const r = (sec.querySelector('.copy') || sec).getBoundingClientRect();
    const y = r.top + scrollY + Math.min(r.height, innerHeight) / 2 - innerHeight / 2;
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y);
  }
  startReveals();
  setTimeout(() => loader.remove(), 1300);
}
function loaderTick(t) {
  if (opened) return;
  const elapsed = (t - t0) / 2600;
  const shown = sceneReady ? clamp(elapsed) : Math.min(0.85, elapsed);
  $('#loaderBar').style.transform = `scaleX(${shown.toFixed(4)})`;
  $('#loaderCount').textContent = String(Math.round(shown * 100)).padStart(3, '0');
  $('#loaderStatus').textContent = STATUS[Math.min(STATUS.length - 1, Math.floor(shown * STATUS.length))];
  if (shown >= 1) setTimeout(openSite, 250);
  else requestAnimationFrame(loaderTick);
}
$('#loaderSkip').addEventListener('click', openSite);

/* ================= Yumuşak kaydırma ================= */
const lenis = !calm && typeof window.Lenis === 'function' ? new window.Lenis({ lerp: 0.08, anchors: true }) : null;
if (lenis) { lenis.stop(); window.zenithLenis = lenis; }

/* ================= Harf harf beliren başlıklar ================= */
function split(el) {
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  let n = 0;
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const part of child.textContent.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { frag.append(' '); continue; }
          const w = document.createElement('span');
          w.className = 'w';
          w.setAttribute('aria-hidden', 'true');
          for (const ch of part) {
            const c = document.createElement('span');
            c.className = 'c';
            c.style.setProperty('--i', n++);
            c.textContent = ch;
            w.append(c);
          }
          frag.append(w);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1) walk(child);
    }
  };
  walk(el);
  el.classList.add('split');
}
$$('.split-me').forEach(split);
// Giriş: "Yolesca" harfleri uzayın farklı noktalarından, derinlikten gelip yerine oturur
root.classList.add('fx');
for (const c of $$('.hero .mega .c')) {
  c.style.backgroundImage = 'linear-gradient(180deg,#fff8e6 20%,#d9ae62 75%,#8a6118)';
  c.style.webkitBackgroundClip = 'text';
  c.style.backgroundClip = 'text';
  const a = Math.random() * Math.PI * 2, d = 0.6 + Math.random() * 0.6;
  c.style.setProperty('--dx', `${(Math.cos(a) * d * 70).toFixed(1)}vw`);
  c.style.setProperty('--dy', `${(Math.sin(a) * d * 55).toFixed(1)}vh`);
  c.style.setProperty('--rz', `${(Math.random() * 60 - 30).toFixed(1)}deg`);
}
function startReveals() {
  // Başlangıç (uzakta, görünmez) hâlini önce hesaplat; yoksa tarayıcı geçişi atlayıp yazıyı birden gösterebilir
  for (const el of $$('.hero > .eyebrow, .hero-lead, .hero-note')) void getComputedStyle(el).opacity;
  requestAnimationFrame(() => root.classList.add('hero-in'));
  const io = new IntersectionObserver((list) => {
    for (const e of list) {
      if (e.isIntersecting) e.target.classList.add('in');
      else if (e.boundingClientRect.top > 0) e.target.classList.remove('in');
    }
  }, { rootMargin: '0px 0px -15% 0px' });
  $$('.split, .foot-mega, .reveal').forEach((el) => io.observe(el));
}

/* ================= Etkileşim ================= */
for (const a of $$('[data-roll]')) a.innerHTML = `<span>${a.textContent}</span>`;
if (fine) {
  for (const card of $$('.cards li')) {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  }
}
const cursor = $('#cursor');
let cx = -100, cy = -100, tx = -100, ty = -100, mx = 0, my = 0, pmx = 0, pmy = 0;
addEventListener('pointermove', (e) => {
  tx = e.clientX; ty = e.clientY;
  mx = (e.clientX / innerWidth) * 2 - 1;
  my = (e.clientY / innerHeight) * 2 - 1;
  activeWorld?.world.setPointer(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5, e.clientX, e.clientY);
}, { passive: true });
if (fine && !calm) {
  root.classList.add('has-cursor');
  document.addEventListener('pointerover', (e) => cursor.classList.toggle('big', !!e.target.closest('a, button, .cards li')));
}

/* ================= Sahne ================= */
const canvas = $('#world');
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
} catch {
  root.classList.add('no-webgl');
}
const scene = new THREE.Scene();
scene.background = NIGHT.clone();
scene.fog = new THREE.FogExp2(NIGHT.clone(), 0.011);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 900);
if (renderer) {
  // Altın çerçevenin yansıması için yumuşak bir stüdyo ışığı ortamı
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32; // altın parlasın ama beyaza dönmesin
}

function glowTexture() {
  const c = document.createElement('canvas');
  // 512 piksel: kamera parıltıya yaklaştığında doku büyütülüp pikselleşmesin
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  for (let i = 0; i <= 12; i++) {
    const x = i / 12;
    r.addColorStop(x, `rgba(255,255,255,${(Math.pow(1 - x, 2.4)).toFixed(4)})`);
  }
  g.fillStyle = r;
  g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  return t;
}
const GLOW = glowTexture();
// Soluk, büyük parıltılar 8 bitlik ara görüntüde basamaklanıp halka halka görünür.
// Işık katkısı burada hesaplanıp üstüne bir basamaktan küçük gren eklenir; basamaklar dağılır.
// (SrcAlpha + One toplamalı karışımla aynı sonuç: renk × saydamlık eklenir.)
function ditherGlow(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(/\}\s*$/, `
      float dn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      vec3 glowC = gl_FragColor.rgb * gl_FragColor.a;
      // Parıltının olmadığı yerde gren yok: kara gökyüzü griye dönmesin
      float glowK = clamp(max(glowC.r, max(glowC.g, glowC.b)) * 255.0, 0.0, 1.0);
      gl_FragColor = vec4(glowC + (dn - 0.5) * (1.5 / 255.0) * glowK, 1.0);
    }`);
  };
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneFactor;
  return mat;
}
function glowSprite(color, scale, opacity, fog = true) {
  const s = new THREE.Sprite(ditherGlow(new THREE.SpriteMaterial({
    map: GLOW, color, transparent: true, opacity, depthWrite: false, fog,
  })));
  s.scale.setScalar(scale);
  return s;
}
// Sekiz köşeli yıldız çizgisi (kare + eşkenar dörtgen)
function starLines(size, tube, material) {
  const g = new THREE.Group();
  for (const pts of [[[-7, -7], [7, -7], [7, 7], [-7, 7]], [[0, -10], [10, 0], [0, 10], [-10, 0]]]) {
    const v = pts.map(([x, y]) => new THREE.Vector3((x * size) / 10, (y * size) / 10, 0));
    const p = new THREE.CurvePath();
    for (let i = 0; i < 4; i++) p.add(new THREE.LineCurve3(v[i], v[(i + 1) % 4]));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(p, 160, tube, 12, true), material));
  }
  return g;
}

/* ---------- Yumuşak, göz kırpan noktalar için ortak gölgelendirici ---------- */
// Telefonda parıltı efekti kapalı: noktaları daha parlak çiz ki galaksinin kolları görünsün
const pointUniforms = { uTime: { value: 0 }, uPix: { value: 1 }, uFade: { value: 1 }, uGain: { value: small ? 2.6 : 1 } };
function pointsMaterial(size, twinkle) {
  return new THREE.ShaderMaterial({
    uniforms: { ...pointUniforms, uSize: { value: size }, uTwinkle: { value: twinkle }, uAlpha: { value: 1 } },
    vertexShader: `
      uniform float uTime, uPix, uSize, uTwinkle;
      attribute float aScale; attribute float aPhase;
      varying vec3 vColor; varying float vTw;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * aScale * uPix * (300.0 / -mv.z);
        vColor = color;
        vTw = 1.0 - uTwinkle + uTwinkle * (0.55 + 0.45 * sin(uTime * (0.6 + aPhase) + aPhase * 6.28));
      }`,
    fragmentShader: `
      uniform float uFade, uGain, uAlpha;
      varying vec3 vColor; varying float vTw;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = min(1.0, pow(1.0 - clamp(d * 2.0, 0.0, 1.0), 2.6) * vTw * uFade * uGain) * uAlpha;
        gl_FragColor = vec4(vColor * a, a);
      }`,
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}
function pointCloud(positions, colors, scales, material) {
  const g = new THREE.BufferGeometry();
  const n = scales.length;
  const phase = new Float32Array(n).map(() => Math.random());
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  return new THREE.Points(g, material);
}

/* ---------- Yıldız noktalarından şekiller ---------- */
// Adresin sonuna ?stars=lines eklenirse eski, çizgili yıldızlar gösterilir (karşılaştırma ve geri dönüş için).
const PARTICLE_STARS = new URLSearchParams(location.search).get('stars') !== 'lines';
const STAR_SHAPES = [[[-7, -7], [7, -7], [7, 7], [-7, 7]], [[0, -10], [10, 0], [0, 10], [-10, 0]]];
const PALETTE = ['#fff3d8', '#ffd08a', '#ffffff', '#9d8cff', '#e8bd6e'];
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.8;
function sparkColor(base, c) {
  const r = Math.random();
  if (r < 0.45) c.copy(base);
  else if (r < 0.85) c.set(PALETTE[(Math.random() * PALETTE.length) | 0]);
  else c.set(COLORS[(Math.random() * 7) | 0]);
  return c;
}
// Sekiz köşeli yıldızın çizgilerine dizilmiş, hafifçe dağınık yıldız noktaları
function starParticles(size, base, count, material, jitter = 0.035) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), sc = new Float32Array(count);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const shape = STAR_SHAPES[i % 2], e = (Math.random() * 4) | 0, k = Math.random();
    const [ax, ay] = shape[e], [bx, by] = shape[(e + 1) % 4];
    const spread = Math.random() < 0.85 ? jitter : jitter * 4;   // çoğu çizgide, birazı etrafa saçılmış
    pos[i * 3] = ((ax + (bx - ax) * k) * size) / 10 + gauss() * spread * size;
    pos[i * 3 + 1] = ((ay + (by - ay) * k) * size) / 10 + gauss() * spread * size;
    pos[i * 3 + 2] = gauss() * spread * size * 0.6;
    sparkColor(base, c);
    col.set([c.r, c.g, c.b], i * 3);
    sc[i] = 0.5 + Math.pow(Math.random(), 2) * 1.8;
  }
  return pointCloud(pos, col, sc, material);
}
// Yıldız noktalarından halka
function ringParticles(radius, base, count, material) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), sc = new Float32Array(count);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, r = radius + gauss() * radius * 0.03;
    pos.set([Math.cos(a) * r, Math.sin(a) * r, gauss() * 0.08], i * 3);
    sparkColor(base, c);
    col.set([c.r, c.g, c.b], i * 3);
    sc[i] = 0.4 + Math.pow(Math.random(), 2) * 1.6;
  }
  return pointCloud(pos, col, sc, material);
}
// Çizgi yerine yıldız noktaları: [a, b, a, b, ...] uç çiftleri boyunca dizilir, uzunlukla orantılı sayıda
function segmentParticles(pts, base, perUnit, material, spread = 0.06, tones = null) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length; i += 2) { const L = pts[i].distanceTo(pts[i + 1]); segs.push(L); total += L; }
  const count = Math.max(1, Math.round(total * perUnit));
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), sc = new Float32Array(count);
  const c = new THREE.Color(), p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    let r = Math.random() * total, j = 0;
    while (j < segs.length - 1 && r > segs[j]) { r -= segs[j]; j++; }
    p.copy(pts[j * 2]).lerp(pts[j * 2 + 1], Math.random());
    const s = Math.random() < 0.85 ? spread : spread * 4;
    pos.set([p.x + gauss() * s, p.y + gauss() * s, p.z + gauss() * s], i * 3);
    if (tones) c.copy(tones[(Math.random() * tones.length) | 0]); else sparkColor(base, c);
    col.set([c.r, c.g, c.b], i * 3);
    sc[i] = 0.4 + Math.pow(Math.random(), 2) * 1.6;
  }
  return pointCloud(pos, col, sc, material);
}
// Eğri boyunca yıldız tozu izi. Noktalar baştan sona sıralı: setDrawRange ile iz ilerledikçe uzar
function curveParticles(curve, perUnit, base, material, spread = 0.12) {
  const count = Math.max(2, Math.round(curve.getLength() * perUnit));
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), sc = new Float32Array(count);
  const c = new THREE.Color(), p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    curve.getPointAt(clamp((i + Math.random()) / count), p);
    const s = Math.random() < 0.85 ? spread : spread * 4;
    pos.set([p.x + gauss() * s, p.y + gauss() * s, p.z + gauss() * s], i * 3);
    sparkColor(base, c);
    col.set([c.r, c.g, c.b], i * 3);
    sc[i] = 0.5 + Math.pow(Math.random(), 2) * 1.8;
  }
  const pts = pointCloud(pos, col, sc, material);
  pts.userData.count = count;
  return pts;
}

/* ---------- Yol: uzaktan kapıya, kapıdan geçip on kapıya ---------- */
const GATES = 10, GAP = 16, DOOR_Z = 26;
const DOOR_POINT = new THREE.Vector3(0, 0, DOOR_Z);
const gatePoints = [];
const pathPoints = [new THREE.Vector3(0, 3, 92), new THREE.Vector3(0, 0.8, 52), new THREE.Vector3(0, 0, 38), DOOR_POINT.clone(), new THREE.Vector3(0, 0, 12)];
for (let k = 0; k < GATES; k++) {
  const p = new THREE.Vector3(Math.sin(k * 0.85) * 4.2, Math.cos(k * 0.65) * 2.2, -(k + 1) * GAP);
  gatePoints.push(p);
  pathPoints.push(p);
}
pathPoints.push(new THREE.Vector3(0, 0, -(GATES + 1) * GAP));
const path = new THREE.CatmullRomCurve3(pathPoints);
const PATH_LEN = path.getLength();
const FINAL = new THREE.Vector3(0, 0, -(GATES + 1) * GAP - 34);
function nearestU(p) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i <= 4000; i++) {
    const d = path.getPointAt(i / 4000).distanceToSquared(p);
    if (d < bestD) { bestD = d; best = i / 4000; }
  }
  return best;
}
const doorU = nearestU(DOOR_POINT);
const gateU = gatePoints.map(nearestU);

/* ---------- Galaksi dokusu: ilk galaksinin yöntemiyle, durakların kendi biçiminde ----------
   Yıldızların çoğu kolun üstünde sıkı durur, azı dışarı saçılır (pow ile); merkezde yoğun bir çekirdek,
   kesin ve ince noktalar. Böylece üç durak aynı gerçekçi dokuda, farklı biçimlerde görünür. */
function galaxyCloud({ count, R, arms, turn, rnd = 0.32, pow = 3, bulge = 0.14, flat = 0.25, colorAt, accent = 0, plane = 'xz' }) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), sc = new Float32Array(count);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const isB = i < count * bulge;
    const r = isB ? Math.pow(Math.random(), 2) * R * 0.18 : Math.pow(Math.random(), 1.25) * R;
    const a = ((i % arms) / arms) * Math.PI * 2 + turn(r);
    const off = () => Math.pow(Math.random(), pow) * (Math.random() < 0.5 ? 1 : -1) * rnd * Math.max(r, R * 0.04);
    const x = Math.cos(a) * r + off(), h = off() * (isB ? 0.8 : flat), y = Math.sin(a) * r + off();
    if (plane === 'xz') pos.set([x, h, y], i * 3); else pos.set([x, y, h], i * 3);
    colorAt(clamp(r / R), c);
    if (!isB && accent && Math.random() < accent) c.set(COLORS[(Math.random() * 7) | 0]);
    col.set([c.r, c.g, c.b], i * 3);
    sc[i] = (isB ? 1.4 : 0.6) + Math.random() * 1.2;
  }
  return { pos, col, sc };
}

/* ---------- Galaksi: spiral kollar, yoğun merkez ---------- */
const galaxy = (() => {
  const count = small ? 18000 : 32000, R = 120, branches = 4, spin = 1.15, rnd = 0.32, pow = 3;
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), sc = new Float32Array(count);
  const inside = new THREE.Color('#ffd08a'), outside = new THREE.Color('#5a4cff'), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const bulge = i < count * 0.14;
    const r = bulge ? Math.pow(Math.random(), 2) * R * 0.18 : Math.pow(Math.random(), 1.25) * R;
    const branch = ((i % branches) / branches) * Math.PI * 2;
    const turn = (r / R) * spin * Math.PI * 2;
    const off = () => Math.pow(Math.random(), pow) * (Math.random() < 0.5 ? 1 : -1) * rnd * r;
    pos[i * 3] = Math.cos(branch + turn) * r + off();
    pos[i * 3 + 1] = off() * (bulge ? 0.8 : 0.25);
    pos[i * 3 + 2] = Math.sin(branch + turn) * r + off();
    c.copy(inside).lerp(outside, clamp(r / R * 1.1));
    if (!bulge && Math.random() < 0.06) c.set(COLORS[(Math.random() * 7) | 0]);
    col.set([c.r, c.g, c.b], i * 3);
    sc[i] = (bulge ? 1.4 : 0.6) + Math.random() * 1.2;
  }
  const pts = pointCloud(pos, col, sc, pointsMaterial(small ? 1.35 : 0.75, 0.25));
  const g = new THREE.Group();
  g.add(pts);
  g.add(glowSprite(new THREE.Color('#ffcf8a'), 46, 0.16, false));
  g.position.copy(FINAL);
  g.rotation.set(1.12, 0, 0.35);
  scene.add(g);
  return { g, pts };
})();

/* ---------- Gökyüzü: uzak, göz kırpan yıldızlar ---------- */
const sky = (() => {
  const n = small ? 1800 : 4200;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sc = new Float32Array(n);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = 380 + Math.random() * 120;
    const s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3);
    c.set(Math.random() < 0.1 ? COLORS[(Math.random() * 7) | 0] : (Math.random() < 0.6 ? '#ffffff' : '#ffe2b0'));
    col.set([c.r, c.g, c.b], i * 3);
    sc[i] = 0.4 + Math.pow(Math.random(), 3) * 2.6;
  }
  const p = pointCloud(pos, col, sc, pointsMaterial(small ? 3.2 : 2.6, 1));
  scene.add(p);
  return p;
})();

// Yol boyunca yakın yıldız tozu
const dust = (() => {
  const n = small ? 1200 : 3000;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sc = new Float32Array(n);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 5 + Math.pow(Math.random(), 1.6) * 40;
    pos.set([Math.cos(a) * r, Math.sin(a) * r * 0.7, lerp(FINAL.z, 90, Math.random())], i * 3);
    c.set(Math.random() < 0.12 ? COLORS[(Math.random() * 7) | 0] : '#fff3d8');
    col.set([c.r, c.g, c.b], i * 3);
    sc[i] = 0.3 + Math.random() * 0.9;
  }
  const p = pointCloud(pos, col, sc, pointsMaterial(small ? 0.5 : 0.4, 0.6));
  scene.add(p);
  return p;
})();

// Bulutsular: renkli, yumuşak ışık lekeleri
const NEBULAE = [['#6b3cff', [-90, 30, -140], 160], ['#1ba6c9', [110, -40, -200], 150], ['#ff4f8b', [40, 70, -260], 130], ['#ffb35c', [0, -10, -230], 120], ['#4a5bff', [-60, -60, 10], 110]];
for (const [c, p, s] of NEBULAE) {
  const n = glowSprite(new THREE.Color(c), s, 0.07, false);
  n.position.set(...p);
  scene.add(n);
}

/* ---------- Sembol çizim yardımcıları: [a, b, a, b, ...] çizgi çiftleri, sonra yıldız noktalarına dökülür ---------- */
const SYM = (() => {
  const V = (x, y) => new THREE.Vector3(x, y, 0);
  const seg = (out, ...xy) => { for (let i = 0; i + 3 < xy.length; i += 2) out.push(V(xy[i], xy[i + 1]), V(xy[i + 2], xy[i + 3])); return out; };
  const arc = (out, cx, cy, r, a0, a1, n = 28) => {
    for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0) * (i / n), b = a0 + (a1 - a0) * ((i + 1) / n);
      out.push(V(cx + Math.cos(a) * r, cy + Math.sin(a) * r), V(cx + Math.cos(b) * r, cy + Math.sin(b) * r));
    }
    return out;
  };
  const curve = (out, f, n = 40) => { for (let i = 0; i < n; i++) { const [x0, y0] = f(i / n), [x1, y1] = f((i + 1) / n); out.push(V(x0, y0), V(x1, y1)); } return out; };
  const mirror = (out) => { const n = out.length; for (let i = 0; i < n; i++) out.push(V(-out[i].x, out[i].y)); return out; };
  const scale = (out, s) => { out.forEach((p) => p.multiplyScalar(s)); return out; };
  return { V, seg, arc, curve, mirror, scale };
})();

/* ---------- On hanenin sembolleri: kapının sekiz köşeli yıldızının iç boşluğunda, küçük ---------- */
const HANE_SYMBOLS = (() => {
  const { seg, arc, curve, mirror, scale } = SYM;
  const T = Math.PI * 2;
  const s = [];
  // 01 Ruh Sayısı: çemberin ortasında tek ışık noktası (öz)
  s.push(arc(arc(arc([], 0, 0, 1.7, 0, T, 48), 0, 0, 0.22, 0, T, 10), 0, 0, 0.08, 0, T, 6));
  // 02 İletişime Geçme Şeklin: bir noktadan iki yana yayılan ses dalgaları
  const ses = arc([], 0, 0, 0.2, 0, T, 10);
  for (const r of [0.7, 1.2, 1.7]) arc(ses, 0, 0, r, -0.6, 0.6, 14);
  s.push(mirror(ses));
  // 03 İsteklerin: kalp (gönül)
  s.push(curve([], (u) => { const t = u * T; return [Math.pow(Math.sin(t), 3) * 1.6, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 10 + 0.25]; }, 64));
  // 04 Yaşam Yolun: ufka kıvrılarak giden patika, ufukta doğan güneş
  const yol = seg([], -1.2, -1.75, 0.6, -1.05, -0.35, -0.25, 0.3, 0.45, -0.1, 1.0, 0, 1.3);
  seg(yol, -1.7, 1.3, 1.7, 1.3);
  arc(yol, 0, 1.3, 0.45, 0, Math.PI, 12);
  s.push(yol);
  // 05 Yeteneklerin: topraktan çıkan filiz (sana emanet edilen tohum)
  const filiz = seg([], -1.6, -1.2, 1.6, -1.2);
  seg(filiz, 0, -1.2, 0.05, -0.3, 0, 0.65);
  seg(filiz, 0, 0.05, -0.5, 0.6, -1.05, 0.75, -0.6, 0.2, 0, 0.05);
  seg(filiz, 0, 0.55, 0.45, 1.1, 0.95, 1.3, 0.55, 0.7, 0, 0.55);
  arc(filiz, 0, -1.5, 0.22, 0, T, 10);
  s.push(filiz);
  // 06 Neden Buradasın?: anahtar (kapını açan)
  const anahtar = arc([], 0, 1.05, 0.6, 0, T, 24);
  arc(anahtar, 0, 1.05, 0.22, 0, T, 10);
  seg(anahtar, 0, 0.45, 0, -1.75);
  seg(anahtar, 0, -1.15, 0.55, -1.15, 0.55, -1.45);
  seg(anahtar, 0, -1.6, 0.42, -1.6);
  s.push(anahtar);
  // 07 Yenilenme Şeklin: hilal, her ay yeniden dolan ışık
  s.push(arc(arc([], 0, 0, 1.6, 0.876, T - 0.876, 40), 0.6, 0, 1.3, 1.238, T - 1.238, 30));
  // 08 Büyümeye Açık Alanların: yukarı çıkan basamaklar, en üstte ışık
  const basamak = seg([], -1.7, -1.5, -0.85, -1.5, -0.85, -0.7, 0, -0.7, 0, 0.1, 0.85, 0.1, 0.85, 0.9, 1.7, 0.9);
  arc(basamak, 1.3, 1.55, 0.25, 0, T, 10);
  s.push(basamak);
  // 09 Bırakılacak Kalıplar: kopan zincir: aralarında boşluk kalmış iki açık halka
  const zincir = [];
  const link = (cx, cy, rot, gap) => curve(zincir, (u) => {
    const a = gap + u * (T - 2 * gap), x = Math.cos(a) * 0.8, y = Math.sin(a) * 0.42;
    return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)];
  }, 30);
  link(-0.8, -0.45, 0.6, 0.45);
  link(0.8, 0.45, 0.6 + Math.PI, 0.45);
  s.push(zincir);
  // 10 Düşünce Yapın: kemerli pencere ve kayıtları
  const pencere = seg([], -1.2, 0.5, -1.2, -1.7, 1.2, -1.7, 1.2, 0.5);
  arc(pencere, 0, 0.5, 1.2, 0, Math.PI, 24);
  seg(pencere, 0, -1.7, 0, 1.7);
  seg(pencere, -1.2, -0.45, 1.2, -0.45);
  s.push(pencere);
  return s.map((pts) => scale(pts, 0.64));
})();

/* ---------- Üç yolun sembolleri (menüdekiyle aynı): numeroloji, biyoenerji, bilinçaltı. Kapı kanatlarında.
   Menüdeki SVG çizimlerinin noktaları; SVG'de y aşağı, burada yukarı olduğu için y ters çevrilir. ---------- */
const YOL_SYMBOLS = (() => {
  const { V, seg, arc, curve, scale } = SYM;
  const T = Math.PI * 2;
  const cubic = (out, x0, y0, x1, y1, x2, y2, x3, y3, n = 18) => curve(out, (u) => {
    const v = 1 - u;
    return [v * v * v * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * x3, -(v * v * v * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * y3)];
  }, n);
  const quad = (out, x0, y0, x1, y1, x2, y2, n = 14) => curve(out, (u) => {
    const v = 1 - u;
    return [v * v * x0 + 2 * v * u * x1 + u * u * x2, -(v * v * y0 + 2 * v * u * y1 + u * u * y2)];
  }, n);
  // Numeroloji: ortada öz, çevresinde on nokta
  const num = arc([], 0, 0, 0.45, 0, T, 16);
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 - i * T / 10; arc(num, Math.cos(a) * 1.6, Math.sin(a) * 1.6, 0.22, 0, T, 8); }
  // Biyoenerji: avuç gibi kâse ve içinde iki katlı alev
  const biyo = arc([], 0, -0.286, 1.5, Math.PI + 0.2585, T - 0.2585, 22);
  for (const m of [1, -1]) {
    cubic(biyo, 0, 0.15, 0.75 * m, -0.35, 0.6 * m, -1.25, 0, -1.9);
    cubic(biyo, 0, -0.25, 0.25 * m, -0.55, 0.22 * m, -0.95, 0, -1.2, 10);
  }
  // Bilinçaltı: ufuk çizgisinin üstünde dallanan ağaç, altında kökler (görünmeyen yarı)
  const bil = seg([], -1.9, 0, 1.9, 0);
  seg(bil, 0, -0.05, 0, 1.25);
  arc(bil, 0, 0.95, 0.95, 0, Math.PI, 18);
  seg(bil, 0, 0.55, 0.55, 1.05); seg(bil, 0.08, 0.95, 0.4, 1.45); seg(bil, 0, 0.55, -0.55, 1.05); seg(bil, -0.08, 0.95, -0.4, 1.45);
  for (const m of [1, -1]) { quad(bil, 0, 0.05, 0.45 * m, 0.55, 0.45 * m, 1.7); quad(bil, 0, 0.05, 0.8 * m, 0.35, 1.35 * m, 1.3); }
  seg(bil, 0, -0.05, 0, -1.55);
  return [num, biyo, bil].map((pts) => scale(pts, 0.32));
})();
const YOL_COLORS = ['#e8bd6e', '#3fc9f5', '#b06bff'];

/* ---------- Kapı: sivri kemer, altın çerçeve, iki kanat, tepesinde yıldız ---------- */
const door = (() => {
  const W = 3.0, H0 = 6, AH = 3.8;         // iç açıklık: yarı genişlik, düz kısım yüksekliği, kemer yüksekliği
  const OW = 3.75, OAH = 4.6, BASE = -0.45; // dış çerçeve
  const arch = (w, h0, ah, base = 0) => {
    const s = new THREE.Shape();
    s.moveTo(-w, base); s.lineTo(w, base); s.lineTo(w, h0);
    s.quadraticCurveTo(w, h0 + ah * 0.86, 0, h0 + ah);
    s.quadraticCurveTo(-w, h0 + ah * 0.86, -w, h0);
    s.closePath();
    return s;
  };
  const gold = new THREE.MeshStandardMaterial({ color: '#cfa35a', metalness: 1, roughness: 0.26, emissive: '#3a2608', emissiveIntensity: 0.35 });
  // Kanat dolgusu: yarı saydam gece mavisi cam. Altta mor, ortada safir; birleşim çizgisine ve tepeye doğru altın
  // bir sıcaklık. Arkasındaki galaksi hafifçe seçilir.
  const glass = (side) => new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uOff: { value: side * (W - 0.02) }, uH: { value: H0 + AH },
      uLow: { value: new THREE.Color('#221048') }, uMid: { value: new THREE.Color('#0d2c5e') },
      uTop: { value: new THREE.Color('#0a183c') }, uWarm: { value: new THREE.Color('#d99a45') },
    }]),
    vertexShader: `
      varying vec2 vP; uniform float uOff;
      #include <fog_pars_vertex>
      void main(){
        vP = vec2(position.x + uOff, position.y);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying vec2 vP; uniform float uH; uniform vec3 uLow, uMid, uTop, uWarm;
      #include <fog_pars_fragment>
      void main(){
        float y = clamp(vP.y / uH, 0.0, 1.0), x = abs(vP.x) / 3.0;
        vec3 col = mix(uLow, uMid, smoothstep(0.0, 0.5, y));
        col = mix(col, uTop, smoothstep(0.5, 1.0, y));
        float seam = exp(-x * x * 9.0) * smoothstep(0.0, 0.35, y) * (1.0 - 0.5 * y);
        float crown = smoothstep(0.72, 1.0, y) * (1.0 - x);
        col += uWarm * (seam * 0.10 + crown * 0.12);
        gl_FragColor = vec4(col, 0.5 + 0.22 * x * x);
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true,
  });
  const goldLine = new THREE.MeshStandardMaterial({ color: '#e8c27a', metalness: 1, roughness: 0.2, emissive: '#6b4612', emissiveIntensity: 0.6 });

  const g = new THREE.Group();
  // Çerçeve: dış kemer eksi iç kemer
  const outer = arch(OW, H0, OAH, BASE);
  outer.holes.push(arch(W, H0, AH, 0));
  const frameGeo = new THREE.ExtrudeGeometry(outer, { depth: 0.7, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2, curveSegments: 40 });
  frameGeo.translate(0, 0, -0.35);
  if (!PARTICLE_STARS) g.add(new THREE.Mesh(frameGeo, gold));

  // ---- Yıldız tozundan kapı (ince işçilik) ----
  const GOLDS = ['#e8bd6e', '#ffd99a', '#fff3d8', '#cfa35a', '#ffe7b8'];
  const dustMat = PARTICLE_STARS ? pointsMaterial(small ? 0.16 : 0.13, 0.6) : null;
  const signMat = PARTICLE_STARS ? pointsMaterial(small ? 0.12 : 0.1, 0.5) : null;   // kapıdaki on sembol: daha ince nokta
  if (signMat) signMat.uniforms.uAlpha.value = 2.8;
  if (dustMat) dustMat.uniforms.uAlpha.value = 1.6; // kapının yıldız tozu biraz daha parlak
  const tmpC = new THREE.Color(), tmpP = new THREE.Vector2();
  const goldColor = () => (Math.random() < 0.06 ? tmpC.set(COLORS[(Math.random() * 7) | 0]) : tmpC.set(GOLDS[(Math.random() * GOLDS.length) | 0]));
  // n noktalık bulut; place(i) noktanın konumunu [x, y, z] olarak döndürür
  const cloud = (n, place, scale = () => 0.5 + Math.pow(Math.random(), 2) * 1.8) => {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sc = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos.set(place(i), i * 3);
      goldColor();
      col.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
      sc[i] = scale(i);
    }
    return pointCloud(pos, col, sc, dustMat);
  };
  const N = (d, m) => (small ? m : d);
  if (PARTICLE_STARS) {
    const outerS = arch(OW, H0, OAH, BASE), innerS = arch(W, H0, AH, 0);
    // İç kemerin zemindeki çizgisi geçidin önünü kesmesin
    const innerPt = (v) => { do { innerS.getPointAt(Math.random(), v); } while (v.y < 0.05); return v; };
    const a = new THREE.Vector2(), b = new THREE.Vector2();
    g.add(cloud(N(12000, 6500), () => {
      const r = Math.random(), j = () => gauss() * 0.015;
      if (r < 0.3) { outerS.getPointAt(Math.random(), a); return [a.x + j(), a.y + j(), 0.35 + gauss() * 0.03]; }
      if (r < 0.6) { innerPt(a); return [a.x + j(), a.y + j(), 0.35 + gauss() * 0.03]; }
      if (r < 0.75) {                                  // kalınlık: kenarların yan yüzleri
        if (Math.random() < 0.5) outerS.getPointAt(Math.random(), a); else innerPt(a);
        return [a.x + j(), a.y + j(), -0.35 + Math.random() * 0.7];
      }
      const t = Math.random();                         // ön yüz: iki kenar arası seyrek doku
      outerS.getPointAt(t, a); innerS.getPointAt(t, b);
      const m = Math.random();
      return [lerp(a.x, b.x, m) + j(), lerp(a.y, b.y, m) + j(), 0.35 + gauss() * 0.02];
    }));
    // Çerçevenin ortasından geçen inci dizisi
    const midS = arch((OW + W) / 2, H0, (OAH + AH) / 2, BASE / 2);
    const pearls = midS.getSpacedPoints(N(170, 120)).filter((v) => v.y > BASE / 2 + 0.05);
    g.add(cloud(pearls.length, (i) => [pearls[i].x, pearls[i].y, 0.38], () => 2.4 + Math.random() * 0.6));
  }

  // Arkadan sızan ışık
  // Kapının içindeki ışık: ortası beyaz-altın, kenarlara doğru kehribar; düz beyaz bir yüzey değil
  const lightMat = new THREE.ShaderMaterial({
    uniforms: { uOpen: { value: 0 }, uTime: { value: 0 }, uFade: { value: 1 }, uTint: { value: 0 }, uC: { value: new THREE.Vector2(0, (H0 + AH) / 2) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uOpen, uTime, uFade, uTint; uniform vec2 uC; varying vec2 vP;
      void main(){
        vec2 d = (vP - uC) / vec2(3.0, 5.0);
        float r = length(d);
        float core = exp(-r * r * 4.0);
        vec3 amber = mix(vec3(1.0, 0.52, 0.16), vec3(1.0, 0.94, 0.8), core);
        vec3 aqua = mix(vec3(0.08, 0.58, 0.72), vec3(0.95, 0.96, 0.92), core);
        vec3 col = mix(amber, aqua, uTint);
        float shimmer = 0.9 + 0.1 * sin(uTime * 1.6 + vP.y * 1.2);
        float a = (0.07 + uOpen * 0.55) * (0.25 + 0.75 * core) * shimmer * uFade;
        gl_FragColor = vec4(col * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const lightPlane = new THREE.Mesh(new THREE.ShapeGeometry(arch(W - 0.02, H0, AH - 0.02), 40), lightMat);
  lightPlane.position.z = -0.32;
  g.add(lightPlane);

  // Canlı 3D kapı portalı: seçilen dünyanın sahnesi kemer içine ekran koordinatlarıyla çizilir
  // Kanatlar kapalıyken yarı saydam camın arkasından görünmez; yalnızca açılan aralıktan sızar
  const portalMat = new THREE.ShaderMaterial({
    uniforms: { uTex: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uOpen: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D uTex; uniform vec2 uRes; uniform float uOpen; varying vec2 vP;
      void main(){
        float theta = min(uOpen * 1.85, 1.5707963);
        float gapX = 3.25 * (1.0 - cos(theta));
        float mask = smoothstep(gapX + 0.08, gapX - 0.14, abs(vP.x)) * smoothstep(0.02, 0.14, uOpen);
        if (mask < 0.002) discard;
        vec2 uv = gl_FragCoord.xy / uRes;
        gl_FragColor = vec4(texture2D(uTex, uv).rgb, mask);
      }`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
  const portalPlane = new THREE.Mesh(new THREE.ShapeGeometry(arch(W - 0.02, H0, AH - 0.02), 40), portalMat);
  portalPlane.position.z = -0.33;
  portalPlane.renderOrder = 0;
  portalPlane.visible = false;
  g.add(portalPlane);

  // İki kanat: menteşeleri dış kenarlarda
  const leafShape = (side) => {
    const s = new THREE.Shape();
    const e = side * (W - 0.02), m = side * 0.015;
    s.moveTo(e, 0); s.lineTo(m, 0); s.lineTo(m, H0 + AH - 0.05);
    s.quadraticCurveTo(e, H0 + AH * 0.86, e, H0);
    s.closePath();
    return s;
  };
  const leaves = [-1, 1].map((side) => {
    const geo = new THREE.ExtrudeGeometry(leafShape(side), { depth: 0.18, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 32 });
    geo.translate(-side * (W - 0.02), 0, -0.2);
    const leaf = new THREE.Mesh(geo, glass(side));
    leaf.renderOrder = 1;          // arkadaki ışık ve galaksiden sonra, kendi işlemesinden önce çizilir
    const pivot = new THREE.Group();
    pivot.position.x = side * (W - 0.02);
    pivot.add(leaf);
    if (PARTICLE_STARS) {
      // Kanat işlemesi yıldız tozundan: kenar süsü, büyük yıldız, küçük yıldız deseni, halka
      const ls = leafShape(side), off = -side * (W - 0.02), v = new THREE.Vector2();
      const mid = new THREE.Vector2(side * 1.5, 4.6), dir = new THREE.Vector2();
      pivot.add(cloud(N(1100, 650), () => {
        ls.getPointAt(Math.random(), v);
        // Yarısı kenarın kendisinde, yarısı biraz içeride: çift sıra kenar süsü
        if (Math.random() < 0.5) v.add(dir.subVectors(mid, v).normalize().multiplyScalar(0.16));
        return [v.x + off + gauss() * 0.01, v.y + gauss() * 0.01, 0.03];
      }));
      const big = starParticles(0.95, new THREE.Color('#e8bd6e'), N(900, 520), dustMat, 0.012);
      big.position.set(-side * 1.48, 4.6, 0.04);
      pivot.add(big);
      const crown = starParticles(0.34, new THREE.Color('#ffd99a'), N(170, 100), dustMat, 0.02);
      crown.position.set(-side * 1.48, 7.0, 0.04);
      crown.rotation.z = Math.PI / 8;
      pivot.add(crown);
      // Tokmağın altında üç yolun sembolü (menüdekiyle aynı): üstte numeroloji ve biyoenerji, altta bilinçaltı.
      // İki kanat birbirinin aynası.
      const steps = [[0, 2.2, 2.45], [1, 0.78, 2.45], [2, 1.49, 1.15]];
      for (const [k, sx, sy] of steps) {
        const c = new THREE.Color(YOL_COLORS[k]), soft = c.clone().lerp(new THREE.Color('#ffffff'), 0.3);
        const s = segmentParticles(YOL_SYMBOLS[k].map((p) => new THREE.Vector3(p.x, p.y, 0)), c, N(260, 150), signMat, 0.006, [c, c, soft]);
        s.position.set(-side * sx, sy, 0.05);
        pivot.add(s);
      }
      const handle = ringParticles(0.17, new THREE.Color('#ffe7b8'), N(110, 70), dustMat);
      handle.position.set(-side * (W - 0.45), 3.6, 0.06);
      pivot.add(handle);
    } else {
      // Kanat işlemesi: yıldız ve iki altın şerit
      const star = starLines(0.95, 0.028, goldLine);
      star.position.set(-side * 1.48, 4.6, 0.06);
      pivot.add(star);
      for (const y of [1.3, 2.9]) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(W - 0.5, 0.05, 0.04), goldLine);
        band.position.set(-side * (W / 2), y, 0.04);
        pivot.add(band);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 24), goldLine);
      ring.position.set(-side * (W - 0.45), 3.6, 0.1);
      pivot.add(ring);
    }
    for (const o of pivot.children) if (o !== leaf) o.traverse((c) => { c.renderOrder = 2; });
    g.add(pivot);
    return { pivot, side };
  });

  // Kapının üzerindeki sekiz köşeli yıldız (dolu, kabartma)
  const starShape = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.72 : 1.55;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i) starShape.lineTo(x, y); else starShape.moveTo(x, y);
  }
  const starPts = starShape.getPoints();
  const inStar = (x, y) => {                       // nokta yıldızın içinde mi (çokgen testi)
    const pts = starPts;
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi, xj, yj] = [pts[i].x, pts[i].y, pts[j].x, pts[j].y];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  const topStar = PARTICLE_STARS
    ? cloud(N(3000, 1700), () => {
      if (Math.random() < 0.45) {                    // kenarlar yoğun
        starShape.getPointAt(Math.random(), tmpP);
        return [tmpP.x + gauss() * 0.012, tmpP.y + gauss() * 0.012, gauss() * 0.04];
      }
      let x, y;
      do { x = (Math.random() * 2 - 1) * 1.55; y = (Math.random() * 2 - 1) * 1.55; } while (!inStar(x, y));
      return [x, y, gauss() * 0.06];
    })
    : new THREE.Mesh(
      new THREE.ExtrudeGeometry(starShape, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 }),
      new THREE.MeshStandardMaterial({ color: '#f2c879', metalness: 1, roughness: 0.18, emissive: '#ffb347', emissiveIntensity: 0.55 }),
    );
  topStar.position.set(0, H0 + OAH + 2.1, -0.1);
  const topGlow = glowSprite(new THREE.Color('#ffd27a'), 11, 0.55);
  topGlow.position.copy(topStar.position);
  g.add(topStar, topGlow);

  // Kapıdan dışarı vuran ışık huzmeleri
  const rayMat = new THREE.ShaderMaterial({
    uniforms: { uOpen: { value: 0 }, uTime: { value: 0 }, uFade: { value: 1 }, uTint: { value: 0 } },
    // Kamera huzmelerin içinden geçerken levhaların kenarı ekranda keskin kesilmesin: kameraya yaklaşan ve
    // yandan (kenarından) görülen yerler yumuşakça söner
    vertexShader: `
      varying vec2 vUv; varying float vDepth, vFace;
      void main(){
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDepth = -mv.z;
        vec3 n = normalize(normalMatrix * normal);
        vFace = abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uOpen, uTime, uFade, uTint; varying vec2 vUv; varying float vDepth, vFace;
      void main(){
        float along = pow(vUv.y, 1.6) * smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y) * 0.6);
        float across = pow(1.0 - abs(vUv.x - 0.5) * 2.0, 2.0);
        float flick = 0.8 + 0.2 * sin(uTime * 2.0 + vUv.y * 6.0);
        float near = smoothstep(1.5, 9.0, vDepth);
        float face = smoothstep(0.05, 0.45, vFace);
        float a = along * across * uOpen * 0.16 * flick * near * face * uFade;
        vec3 col = mix(vec3(1.0, 0.82, 0.55), vec3(0.55, 0.92, 0.96), uTint);
        gl_FragColor = vec4(col * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const rays = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const len = 14 + Math.random() * 8;
    const geo = new THREE.PlaneGeometry(0.3 + Math.random() * 0.9, len, 1, 8);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, len / 2);
    const ray = new THREE.Mesh(geo, rayMat);
    const ox = (Math.random() * 2 - 1) * 2.2, oy = (Math.random() * 2 - 1) * 3.2;
    ray.position.set(ox, (H0 + AH) / 2 + oy, -0.3);
    ray.rotation.set(-oy * 0.035, ox * 0.05, Math.random() * Math.PI);
    rays.add(ray);
  }
  g.add(rays);

  const doorGlow = glowSprite(new THREE.Color('#fff0c8'), 12, 0.06);
  doorGlow.position.set(0, (H0 + AH) / 2, -1);
  g.add(doorGlow);

  const warm = new THREE.PointLight('#ffd9a0', 3, 0, 1.6);
  warm.position.set(0, (H0 + AH) / 2, -2.5);
  g.add(warm);

  // Kapı yolun üzerinde: geçit merkezi kameranın geçtiği yükseklikte
  const baseY = -(H0 + AH) / 2 + 0.3;
  g.position.set(0, baseY, DOOR_Z);
  scene.add(g);
  return { g, leaves, lightU: lightMat.uniforms, rayU: rayMat.uniforms, portalPlane, portalMat, doorGlow, topStar, topGlow, warm, baseY };
})();
const keyLock = renderer ? createKeyLock({ door, YOL_SYMBOLS, YOL_COLORS, pointUniforms, small }) : null;

scene.add(new THREE.AmbientLight('#8a94c8', 0.6));
const rim = new THREE.DirectionalLight('#9fb0ff', 1.4);
rim.position.set(-20, 30, 40);
scene.add(rim);
const keyLight = new THREE.DirectionalLight('#ffd9a8', 1.1);
keyLight.position.set(25, 10, 60);
scene.add(keyLight);

/* ---------- On kapı (V2'den) ---------- */
const gates = gatePoints.map((p, k) => {
  const color = new THREE.Color(COLORS[k]);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false });
  // Yıldız noktalarından kapı: halka ve sekiz köşeli yıldız, kapının rengi + galaksi renkleri
  const pmat = PARTICLE_STARS ? pointsMaterial(small ? 0.42 : 0.36, 0.7) : null;
  const g = new THREE.Group();
  const ring = PARTICLE_STARS ? ringParticles(3.4, color, small ? 520 : 900, pmat) : new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.022, 8, 180), mat);
  const star = PARTICLE_STARS ? starParticles(2.3, color, small ? 700 : 1200, pmat) : starLines(2.3, 0.03, mat);
  const halo = glowSprite(color, 9, 0.12);
  g.add(ring, star, halo);
  // Hanenin sembolü: yıldız dönerken o dik durur; kapının rengi ve beyaz tonlarda
  if (PARTICLE_STARS) {
    const tones = [color, color.clone().lerp(new THREE.Color('#ffffff'), 0.45), new THREE.Color('#fff3d8')];
    g.add(segmentParticles(HANE_SYMBOLS[k], color, small ? 120 : 190, pmat, 0.018, tones));
  }
  g.position.copy(p);
  g.lookAt(p.clone().add(path.getTangentAt(gateU[k])));
  scene.add(g);
  return { g, mat, pmat, star, ring, halo };
});

/* ---------- Galaksinin merkezindeki büyük yıldız ---------- */
const finalMat = new THREE.MeshBasicMaterial({ color: '#e8bd6e', transparent: true, opacity: 0.95 });
const finalGroup = new THREE.Group();
const finalPts = PARTICLE_STARS ? pointsMaterial(small ? 0.8 : 0.7, 0.55) : null;
const bigStar = PARTICLE_STARS ? starParticles(7, new THREE.Color('#e8bd6e'), small ? 2200 : 3600, finalPts, 0.025) : starLines(7, 0.07, finalMat);
const innerStar = PARTICLE_STARS ? starParticles(4.2, new THREE.Color('#ffe3a6'), small ? 1300 : 2200, finalPts, 0.025) : starLines(4.2, 0.05, finalMat);
innerStar.rotation.z = Math.PI / 8;
const core = glowSprite(new THREE.Color('#ffe3a6'), 17, 0.4);
finalGroup.add(bigStar, innerStar, core);
const orbiters = COLORS.slice(0, 7).map((c, i) => {
  const s = glowSprite(new THREE.Color(c), 2.4, 0.95);
  s.userData.a = (i / 7) * Math.PI * 2;
  finalGroup.add(s);
  return s;
});
finalGroup.position.copy(FINAL);
scene.add(finalGroup);

/* ---------- Yolculuk haritası (yalnızca sonda, yukarıdan bakınca görünür) ---------- */
const journey = (() => {
  // İz düz bir çizgi değil, yıldızlar gibi noktalardan bir toz şeridi
  const lineMat = pointsMaterial(small ? 1.1 : 0.95, 0.5);
  lineMat.uniforms.uAlpha.value = 0;
  // İz, kameranın durduğu yerde kesilmez: aynı akışla galaksinin tam merkezine kadar uzanır
  const trail = new THREE.CatmullRomCurve3([...pathPoints, FINAL.clone()]);
  const line = curveParticles(trail, small ? 9 : 14, new THREE.Color('#e8bd6e'), lineMat);
  const dots = [DOOR_POINT, ...gatePoints].map((p, i) => {
    const s = glowSprite(new THREE.Color(i ? COLORS[i - 1] : '#ffd27a'), i ? 8 : 12, 0, false);
    s.position.copy(p);
    return s;
  });
  const g = new THREE.Group();
  g.add(line, ...dots);
  scene.add(g);
  return { lineMat, dots };
})();

/* ---------- Görüntü işleme ---------- */
let composer = null, bloom = null, renderPass = null, portalRT = null;
const _drawSize = new THREE.Vector2();
function syncPortalRT() {
  if (!renderer || !portalRT) return;
  renderer.getDrawingBufferSize(_drawSize);
  const w = composer ? composer.renderTarget1.width : _drawSize.x;
  const h = composer ? composer.renderTarget1.height : _drawSize.y;
  if (portalRT.width !== w || portalRT.height !== h) portalRT.setSize(w, h);
  door.portalMat.uniforms.uRes.value.set(w, h);
}
function setupRenderer() {
  if (!renderer) return;
  const dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  // Tuval ekranın büyük yüksekliğinde sabit durur (CSS 100lvh): telefonda adres çubuğu açılıp kapanırken boyu değişmez
  const W = innerWidth, H = canvas.clientHeight || innerHeight;
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  pointUniforms.uPix.value = dpr * (H / 900);
  camera.aspect = W / H;
  camera.fov = W < H ? 74 : 58;
  camera.updateProjectionMatrix();
  if (!small && !calm) {
    if (!composer) {
      // Ara görüntü yarım kayan noktalı: 8 bitte koyu tonlar basamaklanır, ışımalarda halka halka çizgiler çıkardı.
      // Kenar yumuşatmalı hedef: parıltı efekti açıkken kenarlar tırtıklanmasın
      const target = new THREE.WebGLRenderTarget(W * dpr, H * dpr, { samples: 4, type: THREE.HalfFloatType });
      composer = new EffectComposer(renderer, target);
      renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);
      bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.95, 0.7, 0.12);
      // Üst üste binen ışıklar 1'i aşıp parıltıyı patlatmasın: 8 bitteki görünüm korunur, yalnızca geçişler pürüzsüzleşir
      composer.addPass(new ShaderPass({
        uniforms: { tDiffuse: { value: null } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ gl_FragColor = clamp(texture2D(tDiffuse, vUv), 0.0, 1.0); }',
      }));
      // Parıltının saydamlığı 1'i aşar; 8 bitte kendiliğinden kırpılırdı, burada elle kırpılır (yoksa sahne ağarır)
      const glowAdd = bloom.blendMaterial;
      glowAdd.fragmentShader = glowAdd.fragmentShader.replace(/\}\s*$/, 'gl_FragColor = clamp(gl_FragColor, 0.0, 1.0); }');
      composer.addPass(bloom);
      const output = new OutputPass();
      // Ekran yine 8 bit: son adımda bir tonluk, gözle seçilmeyen kum eklenir; kalan basamaklar da erir
      const fs = output.material.fragmentShader, end = fs.lastIndexOf('}');
      output.material.fragmentShader = `${fs.slice(0, end)}
        vec2 px = gl_FragCoord.xy;
        float n1 = fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
        float n2 = fract(52.9829189 * fract(dot(px + 47.0, vec2(0.00583715, 0.06711056))));
        gl_FragColor.rgb += (n1 + n2 - 1.0) / 255.0;
      }`;
      composer.addPass(output);
    }
    composer.setPixelRatio(dpr);
    composer.setSize(W, H);
  }
  syncPortalRT();
  if (typeof activeWorld !== 'undefined' && activeWorld) activeWorld.world.resize(W, H, dpr);
  if (typeof portalTrans !== 'undefined' && portalTrans) portalTrans.world.resize(W, H, dpr);
}

/* ================= Kaydırma ↔ yolculuk ================= */
const gateSections = $$('.gate:not(.mgate)');
const textGates = gateSections;
const GATE_HOLD = 0.3;   // adım yazısı ekranda bu kadar (ekran boyunun ±%30'u) kaydırma boyunca durur; style.css .gate ile aynı
const road = $('#yol'), roadFill = $('#roadFill'), roadSpark = $('#roadSpark'), dimmer = $('#dim');
gateSections.forEach((el) => el.style.setProperty('--gate', COLORS[+el.dataset.gate]));
const doorSec = $('#kapi'), openSec = $('#acilis'), intro = $('#kapilar'), arrive = $('#varis');
const stopSecs = $$('.rstop');
let anchors = [], openFrom = 0, openTo = 1, orbitFrom = 1, orbitTo = 2, roadTop = 0, roadH = 1, endS = 1;
let layoutH = innerHeight, footTop = 1e9;
function measure() {
  const vh = innerHeight;
  layoutH = vh;
  const abs = (el) => el.getBoundingClientRect().top + scrollY;
  // Adım yazısının boyu, ekranda sabit kaldığı aralığın hesabında kullanılır (style.css .gate)
  for (const el of textGates) el.style.setProperty('--h', `${el.firstElementChild.offsetHeight}px`);
  for (const el of textGates) el._mid = abs(el) + el.offsetHeight / 2;
  for (const m of marks) m.top = abs(m.el);
  const ft = $('footer');
  footTop = ft.offsetHeight ? abs(ft) : 1e9;
  const center = (el) => el.offsetTop + el.offsetHeight / 2 - vh / 2;
  const before = (d) => (doorU - d / PATH_LEN);
  openFrom = openSec.offsetTop - vh * 0.35;
  openTo = openSec.offsetTop + openSec.offsetHeight * 0.55 - vh * 0.5;
  anchors = [
    { s: 0, u: 0 },
    { s: center(doorSec), u: before(16) },
    { s: openTo, u: before(9) },
    { s: center(intro), u: doorU + 9 / PATH_LEN },
  ];
  const back = 12 / PATH_LEN;
  gateSections.forEach((el, k) => {
    const s = center(el), hold = vh * GATE_HOLD, drift = 1.4 / PATH_LEN;   // dururken çok hafif ilerler
    anchors.push({ s: s - hold, u: gateU[k] - back - drift }, { s: s + hold, u: gateU[k] - back + drift });
  });
  anchors.push({ s: center(arrive), u: 1 });
  // Varıştan sonra kamera galaksinin üstüne yükselir; sayfanın sonuna kadar sürer
  orbitFrom = center(arrive) + vh * 0.25;
  // Yükseliş numeroloji anlatımının başında tamamlanır; sonrası sayfa içi yol: galaksi arkada yavaşça döner
  orbitTo = orbitFrom + vh * 1.1;
  roadTop = abs(road); roadH = Math.max(1, road.offsetHeight);
  // Davet noktaları: adım yazısı söndükten sonra, iki adımın (ya da son adımla varışın) tam ortası
  for (const d of davetler) {
    const next = gateSections[d.k + 1] || arrive;
    d.y = (center(gateSections[d.k]) + center(next)) / 2;
  }
  endS = Math.max(orbitTo + 1, document.documentElement.scrollHeight - vh);
}
function mapU(s) {
  if (s <= anchors[0].s) return anchors[0].u;
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i - 1], b = anchors[i];
    if (s <= b.s) return lerp(a.u, b.u, ease(clamp((s - a.s) / Math.max(1, b.s - a.s))));
  }
  return 1;
}

/* ================= Alt bilgi şeridi ================= */
const marks = [
  { el: $('#giris'), num: '00', name: 'Giriş' }, { el: doorSec, num: '✦', name: 'Kapı' }, { el: openSec, num: '✦', name: 'Eşik' },
  { el: intro, num: '00', name: 'Yolculuk' },
  ...gateSections.map((el) => ({ el, num: el.querySelector('.gate-num').textContent, name: el.querySelector('h3').textContent })),
  { el: arrive, num: '∞', name: 'Varış' }, { el: stopSecs[0], num: 'I', name: 'Numeroloji analizi' },
];
// Duraklar yolun içinde: offsetTop yola göre ölçülür, sıralama sayfadaki gerçek konuma göre yapılır
const absTop = (el) => el.getBoundingClientRect().top + scrollY;
marks.sort((a, b) => absTop(a.el) - absTop(b.el));
let lastMark = null, dimNow = 0;
function hud(s) {
  const vh = innerHeight;
  let cur = marks[0];
  for (const m of marks) if (m.top - s <= layoutH * 0.5) cur = m;
  if (cur !== lastMark) {
    lastMark = cur;
    $('#hudNum').textContent = cur.num;
    $('#hudName').textContent = cur.name;
  }
  $('#top').classList.toggle('solid', s > vh * 0.6);
  $('#hud').classList.toggle('away', footTop - s < vh - 40);
  const max = document.documentElement.scrollHeight - vh;
  $('#hudBar').style.transform = `scaleX(${(s / Math.max(1, max)).toFixed(4)})`;
}

// Her karede ölçüm yapmadan: bölüm konumları measure() içinde bir kez alınır. Ölç-yaz-ölç döngüsü
// (layout thrashing) telefonda kaydırmayı takıltırdı.
function sections() {
  const vh = layoutH, y = scrollY;
  for (const el of textGates) {
    const art = el.firstElementChild;
    let d = (el._mid - y - vh * 0.5) / vh;
    d -= clamp(d, -GATE_HOLD, GATE_HOLD);          // sabit kaldığı sürece tam görünür
    art.style.opacity = clamp(1.25 - Math.abs(d) * 2.2).toFixed(3);
    if (!calm) art.style.transform = `translateY(${(d * -40).toFixed(1)}px)`;
  }
  // Sayfa içi yol: yıldız tozu hattı ekranın ortasına kadar dolar, ucunda bir kıvılcım yürür
  const p = clamp((y + vh * 0.55 - roadTop) / roadH);
  // Sıkıştırma (scaleY) noktalı deseni bozar, noktalar birleşip kaybolur; hat kırpılarak açılır
  roadFill.style.clipPath = `inset(0 -24px ${((1 - p) * 100).toFixed(2)}% -24px)`;
  roadSpark.style.transform = `translateY(${(p * roadH).toFixed(1)}px)`;
  roadSpark.style.opacity = p > 0.002 && p < 0.998 ? 1 : 0;
  // Yol okunurken galaksi biraz geri çekilir (karartma); yol bitince yeniden açılır
  const into = smooth(-vh * 0.4, vh * 0.3, y + vh - roadTop);
  const out = smooth(roadTop + roadH - vh * 0.6, roadTop + roadH + vh * 0.4, y + vh);
  const dim = (small ? 0.72 : 0.5) * into * (1 - out);
  dimNow = flight ? dimNow + (dim - dimNow) * 0.06 : dim;
  dimmer.style.opacity = dimNow.toFixed(3);
}

/* ---------- Boşluk tuşu: sayfa sayfa sıçramak yerine bir sonraki sahneye sinematik geçiş ----------
   Space (ve Page Down) bir sonraki bölüme, Shift+Space (ve Page Up) bir öncekine yavaşça kayar.
   Arka arkaya basılırsa hedef bir sonraki bölüme ilerler. */
let keyTarget = null, keyTimer = 0;
addEventListener('keydown', (e) => {
  if (!lenis || e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button' || e.target.isContentEditable) return;
  const down = (e.code === 'Space' && !e.shiftKey) || e.code === 'PageDown';
  const up = (e.code === 'Space' && e.shiftKey) || e.code === 'PageUp';
  if (!down && !up) return;
  if (openPath || gateLock || davetOpen || activeWorld || portalTrans || keyLock?.busy) return;   // yan yol açıkken boşluk tuşu paneli kaydırır; girişte önce yol seçilir
  e.preventDefault();
  const vh = innerHeight;
  const from = keyTarget ?? scrollY;
  const stops = [...new Set([0, ...marks.map((m) => Math.round(m.top + m.el.offsetHeight / 2 - vh / 2))])]
    .filter((y) => y >= 0).sort((a, b) => a - b);
  const max = document.documentElement.scrollHeight - vh;
  let to = down ? stops.find((y) => y > from + 8) ?? max : [...stops].reverse().find((y) => y < from - 8) ?? 0;
  to = clamp(to, 0, max);
  if (Math.abs(to - scrollY) < 2) return;
  keyTarget = to;
  const duration = clamp(Math.abs(to - scrollY) / vh * 1.1, 1.8, 3.4);
  lenis.scrollTo(to, { duration, easing: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2) });
  clearTimeout(keyTimer);
  keyTimer = setTimeout(() => { keyTarget = null; }, duration * 1000 + 80);
});

/* ================= Yan yol (patika) =================
   Kart tıklanınca ana hattan karta noktalı bir kol uzanır, panel açılır. Ana yol yerinde kalır:
   kaydırma durur, panel kendi içinde kayar; "Ana yola dön" (ya da Esc, geri tuşu) ile kalınan yere dönülür. */
const veil = $('#patikaVeil'), branchPath = $('#patikaBranchPath');
let openPath = null, openCard = null;
function drawBranch(card, x1) {
  const r = card.getBoundingClientRect(), rail = $('.road-rail').getBoundingClientRect();
  const x0 = rail.left + rail.width / 2, y0 = r.top + Math.min(r.height / 2, 120);
  const y1 = innerHeight * 0.32;
  const mx = (x0 + x1) / 2;
  branchPath.setAttribute('d', `M${x0.toFixed(1)} ${y0.toFixed(1)} C${mx.toFixed(1)} ${y0.toFixed(1)} ${mx.toFixed(1)} ${y1.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`);
}
function openPatika(id, card, push = true) {
  const panel = document.getElementById(id);
  if (!panel || openPath) return;
  openPath = panel; openCard = card;
  panel.setAttribute('aria-hidden', 'false');
  // Kol, panelin açık hâldeki sol kenarına uzanır (panel henüz ekran dışında olduğundan konumu hesaplanır)
  if (card) drawBranch(card, innerWidth - Math.min(640, innerWidth * 0.94));
  requestAnimationFrame(() => root.classList.add('patika-open'));
  if (lenis) lenis.stop();
  panel.querySelector('.patika-scroll').scrollTop = 0;
  patikaScroll();
  if (push) history.pushState({ patika: id }, '', `#${id}`);
  setTimeout(() => panel.querySelector('.patika-close').focus({ preventScroll: true }), 500);
}
function closePatika(fromPop = false) {
  if (!openPath) return;
  const panel = openPath, card = openCard;
  openPath = null; openCard = null;
  root.classList.remove('patika-open');
  root.classList.add('patika-closing');
  panel.setAttribute('aria-hidden', 'true');
  setTimeout(() => root.classList.remove('patika-closing'), 900);
  if (lenis) lenis.start();
  if (!fromPop && history.state && history.state.patika) history.back();
  if (card) card.querySelector('.rcard-more')?.focus({ preventScroll: true });
}
// Panel içi hat: okudukça dolar, geçilen düğümler yanar
function patikaScroll() {
  if (!openPath) return;
  const road = openPath.querySelector('.patika-road');
  const rr = road.getBoundingClientRect();
  const p = clamp((innerHeight * 0.6 - rr.top) / Math.max(1, rr.height));
  openPath.querySelector('.patika-rail b').style.clipPath = `inset(0 -20px ${((1 - p) * 100).toFixed(2)}% -20px)`;
  for (const st of openPath.querySelectorAll('.pstep')) st.classList.toggle('lit', st.getBoundingClientRect().top < innerHeight * 0.6);
}
for (const sc of $$('.patika-scroll')) sc.addEventListener('scroll', patikaScroll, { passive: true });
for (const card of $$('.rcard[data-path]')) {
  card.addEventListener('click', () => openPatika(card.dataset.path, card));
}
for (const b of $$('.patika-close, .patika-back')) b.addEventListener('click', () => closePatika());
veil.addEventListener('click', () => closePatika());
addEventListener('keydown', (e) => { if (e.key === 'Escape' && openPath) closePatika(); });
addEventListener('popstate', () => {
  if (openPath) { closePatika(true); return; }
  if (history.state && history.state.patika) { openPatika(history.state.patika, $(`.rcard[data-path="${history.state.patika}"]`), false); return; }
  const y = new URLSearchParams(location.search).get('yol');
  if (y && WORLD_FACTORY[y] && !activeWorld && !portalTrans) startPortalEnter(y, null, false);
  else if (!y && activeWorld) exitActiveWorld(doorSec, null, true);
});

/* ================= Sinematik geçiş =================
   Üst menü ve en alttaki "Kapıya dön" sayfayı hızla sarmaz: yazılar söner, kamera bulunduğu yerden hedefe
   yolun üzerinden uçar (galaksiden merkeze süzülür, kapıların içinden geçer, eşikten çıkar), varınca yazılar belirir.
   Uçuş boyunca kamerayı kaydırma değil bu zaman çizelgesi sürer. Dokunmak, kaydırmak ya da tuşa basmak hızlandırır. */
const FADE = 700;
const gentle = (x) => x * x * x * (x * (x * 6 - 15) + 10);   // başı da sonu da yumuşak
let flight = null;
// Bölümün okunacağı yer: kısa bölümde yazının ortası, uzun bölümde başı
function landY(el) {
  if (el.id === 'giris') return 0;
  const r = (el.querySelector(':scope > .copy') || el).getBoundingClientRect(), vh = innerHeight;
  const y = r.top + scrollY + (r.height <= vh ? r.height / 2 - vh / 2 : 0);
  return clamp(y, 0, document.documentElement.scrollHeight - vh);
}
// Molalar: menüyle uçarken yol üstündeki önemli yerlerde kamera bir an yavaşlar, o bölümün başlığı belirir.
// Yazılar sayfadaki bölümlerden okunur; metin değişirse burası da kendiliğinden değişir.
// Başlıklar ekranda ne kadar kalsın: bölüm, adım, (adımların ve durakların hepsi geçilen uzun uçuşta) adım, durak
const REST_MS = 2300, STEP_MS = 1450, STEP_LONG_MS = 1100, STOP_MS = 1700, STOP_GAP = 500;
const note = $('#flightNote');
function restStops(f) {
  const list = [], outward = f.to.orbit > f.from.orbit;
  const uTime = (u) => {                          // uçuş saatinde kameranın u noktasından geçtiği an
    const k = (u - f.from.u) / (f.to.u - f.from.u);
    if (!f.uMs || !(k > 0.03 && k < 0.97)) return null;
    let a = 0, b = 1;
    for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (gentle(m) < k) a = m; else b = m; }
    return f.uAt + a * f.uMs;
  };
  const add = (sec, t, ms = REST_MS) => { if (t !== null && sec !== f.el) list.push({ sec, t, ms }); };
  if (f.el !== doorSec) add(openSec, uTime(doorU - 9 / PATH_LEN));
  gateSections.forEach((el, k) => add(el, uTime(gateU[k] - 12 / PATH_LEN), f.stops.length ? STEP_LONG_MS : STEP_MS));
  if (f.uMs && f.oMs) add(arrive, outward ? f.oAt + f.lap / 2 : f.uAt + f.lap / 2);
  f.stops.forEach((el, k) => add(el, f.sAt + (k + 0.5) * STOP_GAP, STOP_MS));
  list.sort((x, y) => x.t - y.t);
  // Her molanın uçuş saatindeki yarı genişliği (w) komşusuna taşmaz; en yavaş hız (rate) süreye göre bulunur
  list.forEach((r, i) => {
    const gap = Math.min(i ? r.t - list[i - 1].t : 1e9, i < list.length - 1 ? list[i + 1].t - r.t : 1e9);
    r.w = Math.min(420, gap * 0.49);
    r.rate = clamp((2 * r.w / r.ms) ** 2, 0.001, 1);
  });
  return list;
}
function showNote(sec) {
  if (note._sec === sec) return;
  note._sec = sec;
  note.classList.toggle('on', !!sec);
  if (!sec) return;
  const step = sec.classList.contains('gate');
  const biyoStage = sec.classList.contains('stage');
  const h = sec.querySelector(step ? 'h3' : 'h2'), em = h.querySelector('em');
  const full = h.textContent.trim(), mark = em ? em.textContent.trim() : '', at = full.lastIndexOf(mark);
  const top = note.querySelector('p'), title = note.querySelector('strong');
  const lbl = sec.querySelector(step ? '.gate-num' : (biyoStage ? '.num' : '.eyebrow'));
  if (biyoStage) {
    const bEl = lbl.querySelector('b');
    const restText = [...lbl.childNodes].filter((n) => n !== bEl).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
    if (bEl) top.replaceChildren(Object.assign(document.createElement('b'), { textContent: bEl.textContent.trim() }), restText ? ` ${restText}` : '');
    else top.textContent = lbl.textContent.replace(/\s+/g, ' ').trim();
  } else {
    top.textContent = !step ? lbl.firstChild.textContent.trim() : lbl.textContent.replace(/\s+/g, ' ').trim();
  }
  title.textContent = mark ? full.slice(0, at) : full;
  if (mark) title.append(Object.assign(document.createElement('em'), { textContent: mark }), full.slice(at + mark.length));
  note.classList.toggle('step', step && !biyoStage);
  note.classList.toggle('biyo-step', biyoStage);
  note.style.setProperty('--gate', biyoStage ? '#3fc9f5' : (step ? getComputedStyle(sec).getPropertyValue('--gate') || '#d9ae62' : '#d9ae62'));
  for (const x of [top, title]) x.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'ease-out' });
}
function flyTo(el, rests = true) {
  const y = landY(el);
  const to = {
    u: mapU(y),
    orbit: ease(clamp((y - orbitFrom) / Math.max(1, orbitTo - orbitFrom))),
    tail: clamp((y - orbitTo) / Math.max(1, endS - orbitTo)),
  };
  const from = { u: uNow, orbit: orbitNow, tail: tailNow };
  const dU = Math.abs(to.u - from.u), dO = Math.abs(to.orbit - from.orbit);
  const uMs = dU > 0.002 ? 1800 + 3800 * dU : 0;
  const oMs = dO > 0.002 ? 3600 * Math.max(0.4, dO) : 0;
  const lap = uMs && oMs ? Math.min(uMs, oMs) * 0.35 : 0;      // iki hareket iç içe geçer, arada durulmaz
  // Sayfa içi yolda geçilen duraklar (I–IV): uçuşta da sırayla görünür
  const vh = innerHeight, y0 = flight && orbitNow < 0.5 ? 0 : scrollY, down = y > y0;
  const stops = !rests ? [] : stopSecs.filter((s) => {
    const top = s.getBoundingClientRect().top + scrollY;
    return top > Math.min(y, y0) + vh * 0.5 && top < Math.max(y, y0) - vh * 0.3;
  });
  if (!down) stops.reverse();
  const sMs = stops.length * STOP_GAP;
  const outward = to.orbit > from.orbit;                       // dışarı: önce yol, sonra yükseliş; içeri: tersi
  const first = sMs && (!down || (!uMs && !oMs));               // duraklar uçuşun başında mı geçiliyor
  const lead = first ? FADE : 300, move = first ? lead + sMs : lead;
  const moved = move + uMs + oMs - lap, sAt = first ? lead : moved;
  const total = Math.max(down && sMs ? sAt + sMs + 900 : moved + (uMs || oMs ? 0 : 900), 2600);
  flight = {
    el, y, from, to, uMs, oMs, total, t: 0, speed: 1, jumped: false, landed: false, lead, lap, stops, sAt, sMs,
    uAt: outward ? move : move + oMs - lap, oAt: outward ? move + uMs - lap : move,
  };
  flight.rests = rests ? restStops(flight) : [];
  showNote(null);
  if (lenis) lenis.stop();
  root.classList.add('flying');
  root.classList.toggle('long-flight', flight.rests.length > 3);
}
function stepFlight(dt) {
  const f = flight, at = (start, ms) => (ms ? gentle(clamp((f.t - start) / ms)) : 1);
  // Molaya yaklaşınca uçuş saati yavaşlar, geçince yeniden hızlanır; hızlandırılan uçuşta mola yok
  const rest = f.speed > 1 ? null : f.rests.find((r) => Math.abs(f.t - r.t) < r.w);
  const pace = rest ? lerp(1, rest.rate, Math.cos(((f.t - rest.t) / rest.w) * Math.PI / 2) ** 2) : 1;
  showNote(rest ? rest.sec : null);
  f.t += dt * f.speed * pace;
  // Yazılar söndükten sonra sayfa görünmeden hedefe alınır
  if (!f.jumped && f.t >= FADE) {
    f.jumped = true;
    if (lenis) lenis.scrollTo(f.y, { immediate: true, force: true }); else scrollTo(0, f.y);
  }
  uNow = lerp(f.from.u, f.to.u, at(f.uAt, f.uMs));
  orbitNow = lerp(f.from.orbit, f.to.orbit, at(f.oAt, f.oMs));
  tailNow = lerp(f.from.tail, f.to.tail, f.sMs ? at(f.sAt, f.sMs + (f.sAt > f.lead ? 600 : 0)) : at(f.lead, f.total - f.lead));
  // Kamera eşiğe yaklaşınca kanatlar açılır, uzaklaşınca kapanır
  const open = smooth(doorU - 15 / PATH_LEN, doorU - 9 / PATH_LEN, uNow);
  openNow += (open - openNow) * (1 - Math.exp(-dt * f.speed / 260));
  // Kendi sayfası olan yolda: kanatlar açılır açılmaz geçiş başlar ("Eşikten geç" ekranına inilmez)
  // Kamera kapıya varmadan başlamaz: ilk ekrandan seçilince de uçuş numerolojideki gibi kapıya kadar sürer
  if (f.onOpen && openNow > 0.5 && f.t >= f.total - 1100) { const go = f.onOpen; f.onOpen = null; go(); }
  if (!f.landed && !f.skipLand && f.t >= f.total - 800) { f.landed = true; landText(f.el); }
  if (f.t >= f.total) {
    flight = null;
    if (f.onOpen) { f.onOpen(); return; }
    if (f.onDone) { f.onDone(); return; }
    if (lenis && !gateLock) lenis.start();
    f.el.tabIndex = -1;
    f.el.focus({ preventScroll: true });
  }
}
// Varılan bölümün yazıları ilk açılıştaki gibi yeniden belirsin: önce geçişsiz başa al, sonra oynat
function landText(el) {
  const items = $$('.split.in, .reveal.in').filter((x) => {
    const r = x.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  });
  const hero = el.id === 'giris';
  root.classList.add('text-reset');
  if (hero) root.classList.remove('hero-in');
  for (const x of items) x.classList.remove('in');
  for (const x of $$('.hero .c, .hero-lead, .hero-note, .hero-menu')) void getComputedStyle(x).opacity;
  for (const x of items) for (const c of [x, ...x.querySelectorAll('.c')]) void getComputedStyle(c).opacity;
  root.classList.remove('text-reset', 'flying', 'long-flight');
  requestAnimationFrame(() => {
    if (hero) root.classList.add('hero-in');
    for (const x of items) x.classList.add('in');
  });
}
for (const link of $$('.top a[href^="#"], .mmenu a[href^="#"], .foot-back, a.n-back')) {
  link.addEventListener('click', (e) => {
    const el = document.getElementById(link.hash.slice(1));
    // Hareket azaltma açıksa, 3D yoksa ya da yeni sekmede açılıyorsa olağan bağlantı gibi çalışır
    const secim = el.id === 'giris' || el.id === 'kapi';   // giriş ve kapı: yol seçilecek yer
    if (!el || calm || !renderer || e.ctrlKey || e.metaKey || e.shiftKey) { if (el) chooseYol(secim ? null : 'numeroloji'); return; }
    e.preventDefault(); e.stopPropagation();      // Lenis'in hızlı kaydırması devreye girmesin
    davetClose();
    closeDrop();
    if (activeWorld) {
      exitActiveWorld(el, el.id === 'yol' ? 'numeroloji' : null);
      return;
    }
    if (portalTrans) return;
    chooseYol(secim ? null : 'numeroloji');
    if (Math.abs(landY(el) - scrollY) < 8 && !flight) return;
    flyTo(el, !link.matches('.foot-back, .n-back') && el.id !== 'giris');
  });
}

/* ---------- Giriş: üç yol & 3D Kapı Portalı ----------
   Girişteki üç düğmeden biri seçilince kamera kapıya uçar, kanatlar açılır. Numeroloji yolunda akış sürer;
   Biyoenerji gibi kalıcı dünyalarda kapının ardında hedef sahne canlı olarak belirir ve kamera eşikten geçince
   sayfa yenilenmeden o dünyaya girilir. */
const yolWait = $('#yolWait');
const biyoMount = $('#biyoMount');
const YOL_PAGE = { bioenerji: 'biyo-prototip.html' };
const WORLD_FACTORY = {
  bioenerji: () => createBiyoWorld({
    small,
    calm,
    onReturnToDoor: () => exitActiveWorld(doorSec),
    onScrollLock: (on) => {
      if (!lenis) return;
      if (on) lenis.stop(); else lenis.start();
    },
  }),
};
const worldCache = {};
let activeWorld = null, portalTrans = null, exitBusy = false;
const PORTAL_CROSS_U = doorU - 1.35 / PATH_LEN;
const PORTAL_EXIT_U = doorU - 16 / PATH_LEN;

function getWorld(yol) {
  if (!portalRT && renderer) {
    portalRT = new THREE.WebGLRenderTarget(2, 2, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
    syncPortalRT();
  }
  if (!worldCache[yol]) worldCache[yol] = WORLD_FACTORY[yol]();
  const w = worldCache[yol];
  if (renderer) w.resize(innerWidth, canvas.clientHeight || innerHeight, Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
  return w;
}

function chooseYol(yol, name = '') {
  const waiting = !!yol && yol !== 'numeroloji' && !YOL_PAGE[yol] && !WORLD_FACTORY[yol];
  gateLock = !yol || waiting;
  root.classList.toggle('gate-lock', gateLock);
  root.classList.toggle('yol-bekle', waiting);
  if (yol) root.dataset.yol = yol; else delete root.dataset.yol;
  yolWait.setAttribute('aria-hidden', String(!waiting));
  if (waiting) $('#yolWaitName').textContent = name;
  if (lenis && !gateLock && !flight && !portalTrans) lenis.start();
}

function unlockAtDoor(yol, fromKeyEl, onUnlock) {
  if (calm || !keyLock) { onUnlock(); return; }
  const runPlay = () => keyLock.play({ yol, fromEl: fromKeyEl, camera, onUnlock });
  if (fromKeyEl || Math.abs(uNow - PORTAL_EXIT_U) < 0.04) {
    runPlay();
    return;
  }
  flyTo(doorSec, false);
  if (flight) {
    flight.speed = 1.6;
    flight.skipLand = true;
    flight.onDone = runPlay;
  } else runPlay();
}

function startBiyoAnalizFlight(world) {
  if (!world || world.flying) return;
  if (lenis) lenis.stop();
  root.classList.add('flying', 'long-flight');
  world.flyToRoad({
    onNote: (el) => showNote(el),
    onDone: (targetY) => {
      showNote(null);
      root.classList.remove('flying', 'long-flight');
      if (lenis) {
        lenis.resize();
        lenis.scrollTo(targetY, { immediate: true, force: true });
        lenis.start();
      } else scrollTo(0, targetY);
      world.readScroll();
    },
  });
}

function startPortalEnter(yol, fromKeyEl = null, pushHistory = true, opts = null) {
  if (activeWorld || portalTrans || exitBusy || keyLock?.busy) return;
  const world = getWorld(yol);
  world.preload(biyoMount);
  flight = null;
  showNote(null);
  if (lenis) lenis.stop();
  chooseYol(yol);
  gateLock = true;
  root.classList.add('gate-lock', 'yol-gecis');
  const beginFlight = () => {
    const dU = Math.abs(PORTAL_CROSS_U - uNow);
    const dur = clamp(1550 + dU * 2400, 1550, 2400);
    portalTrans = {
      mode: 'enter',
      yol,
      world,
      fromU: uNow,
      toU: PORTAL_CROSS_U,
      fromOrbit: orbitNow,
      fromTail: tailNow,
      t: 0,
      dur,
      pushHistory,
      toAnaliz: !!opts?.toAnaliz,
    };
    door.portalPlane.visible = true;
    root.classList.add('flying');
  };
  unlockAtDoor(yol, fromKeyEl, beginFlight);
}

function completePortalEnter(tr) {
  activeWorld = { yol: tr.yol, world: tr.world };
  portalTrans = null;
  door.portalPlane.visible = false;
  door.lightU.uTint.value = 0;
  door.rayU.uTint.value = 0;
  dust.material.uniforms.uAlpha.value = 1;
  if (renderPass) { renderPass.scene = tr.world.scene; renderPass.camera = tr.world.camera; }
  if (tr.yol === 'bioenerji') {
    root.classList.add('in-biyo');
    biyoMount.hidden = false;
  }
  root.classList.remove('flying', 'long-flight', 'yol-gecis', 'gate-lock');
  gateLock = false;
  scrollTo(0, 0);
  if (lenis) {
    lenis.resize();
    lenis.scrollTo(0, { immediate: true, force: true });
    if (!tr.toAnaliz) lenis.start();
  }
  tr.world.enter(camera.fov);
  requestAnimationFrame(() => root.classList.add('in-biyo-ui'));
  if (tr.pushHistory) history.pushState({ yol: tr.yol }, '', `?yol=${tr.yol}`);
  if (tr.toAnaliz) startBiyoAnalizFlight(tr.world);
}

async function exitActiveWorld(targetEl = doorSec, nextYol = null, fromPop = false, nextOpts = null) {
  if (!activeWorld || exitBusy) return;
  exitBusy = true;
  const cur = activeWorld;
  showNote(null);
  note.classList.remove('biyo-step');
  cur.world.cancelFlight();
  root.classList.remove('in-biyo-ui', 'long-flight');
  if (lenis) lenis.stop();
  await cur.world.prepareExit(camera.fov);
  cur.world.leave();
  activeWorld = null;
  biyoMount.hidden = true;
  root.classList.remove('in-biyo');
  if (renderPass) { renderPass.scene = scene; renderPass.camera = camera; }
  measure();
  const doorY = landY(doorSec);
  scrollTo(0, doorY);
  if (lenis) {
    lenis.resize();
    lenis.scrollTo(doorY, { immediate: true, force: true });
  }
  chooseYol(nextYol || null);
  gateLock = true;
  keyLock?.reset();
  uNow = PORTAL_CROSS_U;
  openNow = 1;
  orbitNow = 0;
  tailNow = 0;
  door.portalPlane.visible = true;
  door.lightU.uTint.value = 1;
  door.rayU.uTint.value = 1;
  root.classList.add('flying', 'yol-gecis');
  portalTrans = {
    mode: 'exit',
    yol: cur.yol,
    world: cur.world,
    fromU: PORTAL_CROSS_U,
    toU: PORTAL_EXIT_U,
    fromOrbit: 0,
    fromTail: 0,
    t: 0,
    dur: 1700,
    nextTarget: targetEl,
    nextYol,
    nextOpts,
  };
  exitBusy = false;
  if (!fromPop && !nextYol) history.pushState({}, '', location.pathname + (targetEl === doorSec ? '#kapi' : ''));
}

for (const b of $$('[data-yol]')) {
  b.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); e.stopPropagation();
    closeDrop();
    davetClose();
    const yol = b.dataset.yol, page = YOL_PAGE[yol];
    if (WORLD_FACTORY[yol]) {
      if (activeWorld) {
        if (activeWorld.yol === yol) {
          if (lenis) lenis.scrollTo(0); else scrollTo({ top: 0, behavior: 'smooth' });
        } else exitActiveWorld(doorSec, yol);
        return;
      }
      if (calm || !renderer) { if (page) location.href = page; return; }
      startPortalEnter(yol, b.classList.contains('key') ? b : null);
      return;
    }
    if (activeWorld) {
      exitActiveWorld(doorSec, yol);
      return;
    }
    if (portalTrans || keyLock?.busy) return;
    chooseYol(yol, b.textContent.trim());
    if (page) { root.classList.add('gate-lock', 'yol-gecis'); gateLock = true; }
    if (calm || !renderer) { if (page) location.href = page; else scrollTo(0, landY(openSec)); return; }
    const done = page ? () => goPage(page) : null;
    // Seçilen yolun 3D anahtarı kapının önüne gelip kilide girer, 90° döner ve kapı açılır
    unlockAtDoor(yol, b.classList.contains('key') ? b : null, () => {
      flyTo(openSec, false);
      if (flight) { flight.speed = 1.55; flight.onOpen = done; }
    });
  });
}

// Üst/mobil menü "Analiz": seçilen yolun kapısından girip aşamaların üzerinden uçarak durak bölümüne iner
for (const b of $$('[data-analiz]')) {
  b.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); e.stopPropagation();
    closeDrop();
    davetClose();
    const yol = b.dataset.analiz;
    if (calm || !renderer) { location.href = 'biyo-prototip.html#yol'; return; }
    if (activeWorld) {
      if (activeWorld.yol === yol) { startBiyoAnalizFlight(activeWorld.world); return; }
      exitActiveWorld(doorSec, yol, false, { toAnaliz: true });
      return;
    }
    if (portalTrans || keyLock?.busy) return;
    startPortalEnter(yol, null, true, { toAnaliz: true });
  });
}
// Kapıdan geçiş: ekran kapının altın ışığıyla dolar, ardından yolun sayfası açılır (o sayfa aynı ışıkla başlar)
// Kapının iç açıklığının ekrandaki yeri ve boyu (ışık perdesinin kemeri buna oturur)
const _ka = new THREE.Vector3(), _kb = new THREE.Vector3();
function kapiEkran() {
  if (!renderer) return null;
  _ka.set(0, 4.62, 0); _kb.set(3, 4.62, 0);
  door.g.localToWorld(_ka).project(camera); door.g.localToWorld(_kb).project(camera);
  if (_ka.z > 1) return null;                               // kapı kameranın arkasında
  const asp = innerWidth / innerHeight;
  const hw = Math.abs(_kb.x - _ka.x) * 0.5 * asp;
  return [_ka.x * 0.5 * asp, _ka.y * 0.5, Math.min(14, Math.max(0.15, hw / 0.13))];
}
function goPage(page) {
  const v = document.createElement('div');
  v.className = 'yol-gec';
  document.body.appendChild(v);
  // Işık kapının yerinde, kapı şeklinde doğar ve kemer büyüyerek ekranı doldurur
  isikPerde(v, { e: kemerZaman(1500), c: KAPI_C, k: kapiEkran });
  requestAnimationFrame(() => v.classList.add('on'));
  setTimeout(() => { location.href = page; }, 1600);
}
// Geri gelindiğinde (tarayıcı önbelleğinden) altın perde kalmasın
addEventListener('pageshow', () => { for (const v of $$('.yol-gec')) v.remove(); root.classList.remove('yol-gecis'); });
/* ---------- Numeroloji yolunda üç davet ----------
   3., 6. ve 10. adımdan sonra kaydırma bir an durur, analize davet eden kısa bir not çıkar.
   "Analizime başla" analiz formuna götürür; "Yola devam et" kaydırmayı açar. Her davet bir kez çıkar.
   Menüyle uçarken ya da yukarı kaydırırken çıkmaz. */
const davet = $('#davet');
const davetler = $$('#davet template').map((t) => ({ k: +t.dataset.k, html: t.innerHTML, y: 1e9, done: false }));
let davetOpen = null, davetLast = scrollY;
function davetCheck(s) {
  const prev = davetLast;
  davetLast = s;
  if (davetOpen || flight || gateLock || openPath || calm || !lenis) return;
  const d = davetler.find((x) => !x.done && prev < x.y && s >= x.y);
  if (!d) return;
  d.done = true;
  davetOpen = d;
  lenis.stop();
  lenis.scrollTo(d.y, { immediate: true, force: true });   // ivmeyle ileri kaçtıysa davet noktasına geri al
  davetLast = d.y;
  $('#davetTitle').innerHTML = d.html;
  $('#davetStep').textContent = `${davetler.indexOf(d) + 1} / ${davetler.length}`;
  davet.setAttribute('aria-hidden', 'false');
  root.classList.add('davet-on');
  setTimeout(() => $('#davetGo').focus({ preventScroll: true }), 600);
}
function davetClose() {
  if (!davetOpen) return;
  davetOpen = null;
  davet.setAttribute('aria-hidden', 'true');
  root.classList.remove('davet-on');
  if (lenis && !gateLock) lenis.start();
}
$('#davetGo').addEventListener('click', davetClose);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && davetOpen) davetClose(); });

/* ---------- Telefon menüsü ----------
   Sağ üstteki düğme tam ekran bir katman açar; açıkken sayfa kaymaz. Yolculuk ve Analiz altında üç yol açılır.
   Bir seçenek seçilince katman kapanır, masaüstündeki gibi uçuş başlar. */
const mmenu = $('#mmenu'), menuBtn = $('#menuBtn');
let menuOpen = false;
function setMenu(open) {
  if (open === menuOpen) return;
  menuOpen = open;
  root.classList.toggle('mmenu-open', open);
  mmenu.setAttribute('aria-hidden', String(!open));
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç');
  if (open) { if (lenis) lenis.stop(); }
  else {
    for (const t of $$('.mm-toggle')) { t.setAttribute('aria-expanded', 'false'); t.parentElement.classList.remove('open'); }
    if (lenis && !gateLock && !flight && !portalTrans && !activeWorld?.world.flying && !davetOpen && !openPath) lenis.start();
  }
}
menuBtn.addEventListener('click', () => setMenu(!menuOpen));
for (const t of $$('.mm-toggle')) {
  t.addEventListener('click', () => {
    const open = !t.parentElement.classList.contains('open');
    t.parentElement.classList.toggle('open', open);
    t.setAttribute('aria-expanded', String(open));
  });
}
// Seçilen bağlantı ya da yol: katman kapanır, ardından bağlantı kendi işini yapar (uçuş başlar)
mmenu.addEventListener('click', (e) => { if (e.target.closest('a, [data-yol], [data-analiz]')) setMenu(false); }, true);   // yakalama evresinde: bağlantı olayı durdursa da kapanır
mmenu.addEventListener('click', (e) => { if (e.target === mmenu) setMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) setMenu(false); });
addEventListener('resize', () => { if (menuOpen && innerWidth > 860) setMenu(false); });

// Üst menü "Yolculuk" ve "Analiz": üç yolun listesi açılır; üzerine gelince (fare) ya da tıklayınca
const drops = $$('.nav-drop');
function setDrop(dd, open) {
  dd.classList.toggle('open', open);
  dd.querySelector('.nav-drop-btn').setAttribute('aria-expanded', String(open));
}
function closeDrop(except = null) { for (const dd of drops) if (dd !== except) setDrop(dd, false); }
for (const dd of drops) {
  dd.querySelector('.nav-drop-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    const open = !dd.classList.contains('open');
    closeDrop(dd);
    setDrop(dd, open);
  });
  if (fine) {
    let t = 0;
    dd.addEventListener('pointerenter', () => { clearTimeout(t); closeDrop(dd); setDrop(dd, true); });
    dd.addEventListener('pointerleave', () => { t = setTimeout(() => setDrop(dd, false), 260); });
  }
}
addEventListener('click', (e) => { if (!e.target.closest || !e.target.closest('.nav-drop')) closeDrop(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrop(); });

// Girişte yol seçmeden kaydırmaya çalışılırsa düğmeler kısaca parlar
let nudgeTimer = 0;
for (const type of ['wheel', 'touchmove']) {
  addEventListener(type, () => {
    if (!gateLock || flight || portalTrans || activeWorld || keyLock?.busy || !opened || root.classList.contains('yol-bekle')) return;
    root.classList.add('yol-nudge');
    clearTimeout(nudgeTimer);
    nudgeTimer = setTimeout(() => root.classList.remove('yol-nudge'), 1200);
  }, { passive: true });
}
for (const type of ['wheel', 'touchmove', 'pointerdown', 'keydown']) {
  addEventListener(type, (e) => {
    const biyoFly = activeWorld?.world.flying;
    if ((!flight && !portalTrans && !keyLock?.busy && !biyoFly) || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
    if (e.target.closest && e.target.closest('.top a, .top button, .mmenu')) return;   // uçarken menüden başka hedef seçilebilir
    if (type !== 'pointerdown') { e.preventDefault(); e.stopPropagation(); }
    if (biyoFly && activeWorld.world.speedUpFlight()) root.classList.remove('long-flight');
    if (flight && !flight.skipLand && flight.t > 900) { flight.speed = 3; root.classList.remove('long-flight'); }        // tıklamadan kalan kaydırma ivmesi uçuşu hızlandırmasın
  }, { capture: true, passive: false });
}

/* ================= Ana döngü ================= */
let uNow = 0, light = 0, openNow = 0, orbitNow = 0, tailNow = 0, last = performance.now();
const orbitPos = new THREE.Vector3();
const camPos = new THREE.Vector3(), look = new THREE.Vector3(), tmpV = new THREE.Vector3();
const goldA = new THREE.Color('#e8bd6e'), goldB = new THREE.Color('#8a6118');
function frame(t) {
  // Tarayıcı bazen önceki kareden eski zaman verir; eksi süre kamerayı yolun dışına iter
  const dt = clamp(t - last, 0, 64); last = Math.max(last, t);
  if (activeWorld) {
    const w = activeWorld.world;
    if (lenis) lenis.raf(t);
    const kk = 1 - Math.exp(-dt / 300);
    pmx += (mx - pmx) * kk; pmy += (my - pmy) * kk;
    w.updateActive(t, dt);
    if (bloom) {
      bloom.strength = w.bloom.strength;
      bloom.radius = w.bloom.radius;
      bloom.threshold = w.bloom.threshold;
    }
    if (renderer) {
      if (composer) composer.render(); else renderer.render(w.scene, w.camera);
    }
    $('#top').classList.toggle('solid', scrollY > innerHeight * 0.4);
    if (fine && !calm) {
      cx += (tx - cx) * 0.2; cy += (ty - cy) * 0.2;
      cursor.style.transform = `translate(${cx.toFixed(1)}px,${cy.toFixed(1)}px)`;
    }
    requestAnimationFrame(frame);
    return;
  }

  if (lenis) lenis.raf(t);
  const s = scrollY;
  const k = 1 - Math.exp(-dt / 160);
  if (portalTrans) {
    const waitReady = portalTrans.mode === 'enter' && portalTrans.t / portalTrans.dur > 0.85 && !portalTrans.world.isReady;
    portalTrans.t += dt * (waitReady ? 0.15 : 1);
    const p = gentle(clamp(portalTrans.t / portalTrans.dur));
    uNow = lerp(portalTrans.fromU, portalTrans.toU, p);
    orbitNow = lerp(portalTrans.fromOrbit, 0, clamp(p * 2));
    tailNow = lerp(portalTrans.fromTail, 0, clamp(p * 2));
    const openTarget = portalTrans.mode === 'enter'
      ? smooth(doorU - 15 / PATH_LEN, doorU - 5.5 / PATH_LEN, uNow)
      : smooth(doorU - 14 / PATH_LEN, doorU - 5 / PATH_LEN, uNow);
    openNow += (openTarget - openNow) * (1 - Math.exp(-dt / 190));
  } else {
    const uTarget = mapU(s);
    uNow = calm ? uTarget : uNow + (uTarget - uNow) * k;
    const O = ease(clamp((s - openFrom) / Math.max(1, openTo - openFrom)));
    openNow = calm ? O : openNow + (O - openNow) * k;
    const P = ease(clamp((s - orbitFrom) / Math.max(1, orbitTo - orbitFrom)));
    orbitNow = calm ? P : orbitNow + (P - orbitNow) * (1 - Math.exp(-dt / 220));
    // Haritadan sonra sayfa içi yol: kamera galaksinin çevresinde çok yavaş döner, yol bittikçe biraz uzaklaşır
    const T = clamp((s - orbitTo) / Math.max(1, endS - orbitTo));
    tailNow = calm ? T : tailNow + (T - tailNow) * (1 - Math.exp(-dt / 400));
    if (flight) stepFlight(dt);
  }

  if (renderer) {
    pointUniforms.uTime.value = t * 0.001;
    const kk = 1 - Math.exp(-dt / 300);
    pmx += (mx - pmx) * kk; pmy += (my - pmy) * kk;

    // Kamera
    path.getPointAt(clamp(uNow, 0, 1), camPos);
    path.getPointAt(clamp(uNow + 0.02, 0, 1), look);
    // Kapıya hafif aşağıdan bakarak yaklaş: tepedeki yıldız da kadrajda kalsın
    const far = clamp((camPos.z - 48) / 40);
    if (uNow < doorU) look.lerp(tmpV.set(0, 2.4 + 0.5 * far, DOOR_Z), 0.65 * (1 - clamp((uNow - (doorU - 6 / PATH_LEN)) / (6 / PATH_LEN))));
    if (uNow > 0.9) look.lerp(FINAL, ease((uNow - 0.9) / 0.1));
    // Varıştan sonra: galaksinin merkezinden geri çekilip yukarıdan bütün galaksiyi görecek açıya yüksel
    if (orbitNow > 0.0001) {
      // Dikey ekranda (telefon) daha yakında dur: galaksi ekranı doldursun, uzakta minik kalmasın
      const rFar = camera.aspect < 1 ? 88 : 178;
      const r = lerp(34, rFar, orbitNow) * (1 + 0.15 * tailNow);
      const th = lerp(0, camera.aspect < 1 ? 0.7 : 0.78, orbitNow) + 0.2 * tailNow;
      const ph = lerp(0, 0.6, orbitNow) + 1.6 * tailNow + (calm ? 0 : t * 0.000015 * orbitNow);
      orbitPos.set(Math.sin(ph) * Math.cos(th) * r, Math.sin(th) * r, Math.cos(ph) * Math.cos(th) * r).add(FINAL);
      // Uçuşta iki hareket iç içe geçer: süzülme bitmeden kamera kapılara doğru çekilmeye başlar
      if (flight) camPos.lerp(orbitPos, lerp(1, smooth(0, 0.3, orbitNow), clamp(flight.t / 600))); else camPos.copy(orbitPos);
      look.lerp(FINAL, clamp(orbitNow * 4));
    }
    // Kapı: süzülür, kanatlar açılır, içeriden ışık taşar; anahtar ve kilit aynı yerel uzayda döner
    door.g.position.y = door.baseY + (calm ? 0 : Math.sin(t * 0.0006) * 0.22);
    door.g.rotation.y = calm ? 0 : Math.sin(t * 0.00028) * 0.07 * (1 - openNow);
    for (const l of door.leaves) l.pivot.rotation.y = -l.side * openNow * 1.85;
    if (keyLock) keyLock.update(dt, t, openNow);

    camera.position.copy(camPos);
    const sway = 1;
    if (!calm) camera.position.add(tmpV.set(pmx * (0.8 + orbitNow * 6 * sway), -pmy * (0.5 + orbitNow * 4 * sway), 0));
    const dw = keyLock ? keyLock.getCameraPose(camera.position, look) : 0;
    camera.lookAt(look);
    sky.position.copy(camera.position);   // uzak gökyüzü kamerayla gelir: haritada uzaklaşınca kenarına varılmaz
    const dz = camera.position.z - (door.g.position.z - 0.32);
    const portalNear = portalTrans ? smooth(5.5, 1.8, dz) : 0;
    if (!calm) camera.rotateZ(Math.sin(uNow * Math.PI * 3) * 0.04 * (1 - orbitNow) * (1 - portalNear) * (1 - dw));

    door.lightU.uOpen.value = openNow;
    door.lightU.uTime.value = t * 0.001;
    door.rayU.uOpen.value = openNow;
    door.rayU.uTime.value = t * 0.001;
    door.portalMat.uniforms.uOpen.value = openNow;
    if (portalTrans) {
      const portalTint = smooth(0.02, 0.35, openNow);
      door.lightU.uTint.value = portalTint;
      door.rayU.uTint.value = portalTint;
    }
    // Kamera kapı boşluğundaki ışık yüzeyinin içinden geçer. Yüzeye yaklaştıkça ışık yavaşça
    // söner, ardındaki dünya belirir; yoksa ekran bir karede simsiyaha döner.
    const throughFade = portalTrans ? smooth(1.8, 11, dz) : smooth(1.2, 11, dz);
    door.lightU.uFade.value = throughFade;
    door.rayU.uFade.value = throughFade;
    dust.material.uniforms.uAlpha.value = portalTrans ? 1 - portalNear : 1;
    // Kapıdan geçince arkada kalan kapı söner
    const passed = clamp((uNow - doorU) / (14 / PATH_LEN));
    const leaveFade = 1 - smooth(0, 0.85, passed);
    door.doorGlow.material.opacity = (0.05 + openNow * 0.12) * throughFade;
    door.doorGlow.scale.setScalar(12 + openNow * 6);
    door.warm.intensity = (3 + openNow * 9) * leaveFade;
    door.topStar.rotation.z = calm ? 0 : t * 0.0004;
    door.topGlow.material.opacity = (0.45 + 0.25 * Math.sin(t * 0.002) + openNow * 0.2) * leaveFade;
    door.g.visible = passed < 1 || orbitNow > 0.12; // yukarıdan bakınca kapı yolun başında yine görünür

    // Yolculuk haritası: geçilen yol altın bir iz, kapı ve on kapı ışık noktaları olarak belirir
    const mapA = ease(clamp((orbitNow - 0.12) / 0.45));
    journey.lineMat.uniforms.uAlpha.value = mapA * 0.9;
    journey.dots.forEach((d) => { d.material.opacity = mapA * 0.85; });

    gates.forEach((g, i) => {
      const act = ease(clamp((uNow - (gateU[i] - 0.06)) / 0.05));
      const near = clamp((camera.position.distanceTo(g.g.position) - 3) / 9);
      const gateAlpha = (0.18 + 0.82 * act) * (0.35 + 0.65 * near);
      if (g.pmat) g.pmat.uniforms.uAlpha.value = gateAlpha; else g.mat.opacity = gateAlpha;
      g.halo.material.opacity = (0.06 + 0.24 * act) * near;
      g.g.scale.setScalar(1 + 0.2 * act);
      if (!calm) { g.star.rotation.z += 0.0015 + act * 0.008; g.ring.rotation.z -= 0.0008; }
    });

    const f = ease(clamp((uNow - 0.82) / 0.18));
    if (!calm) {
      galaxy.g.rotateY(0.00018 * dt);
      bigStar.rotation.z += 0.002;
      innerStar.rotation.z -= 0.003;
      finalGroup.rotation.y = Math.sin(t * 0.0003) * 0.25;
      orbiters.forEach((o) => {
        o.userData.a += 0.004;
        o.position.set(Math.cos(o.userData.a) * 10.5, Math.sin(o.userData.a) * 10.5, Math.sin(o.userData.a * 2) * 1.5);
      });
      dust.rotation.z += 0.0002;
    }
    // Geri çekilirken büyük yıldız ekranı çizgilerle kaplamasın: hızla söner, yerini galaksi alır
    const fadeStar = 1 - clamp(orbitNow * 3);
    finalMat.opacity = 0.95 * fadeStar;
    if (finalPts) finalPts.uniforms.uAlpha.value = fadeStar;
    core.material.opacity = (0.22 + 0.3 * f) * (1 - clamp(orbitNow * 2));
    bigStar.visible = innerStar.visible = fadeStar > 0.01;
    finalMat.color.copy(goldA).lerp(goldB, light);

    // Aydınlığa açılış
    scene.background.copy(NIGHT).lerp(IVORY, light);
    scene.fog.color.copy(scene.background);
    scene.fog.density = lerp(0.011, 0.0012, orbitNow);
    pointUniforms.uFade.value = 1 - light * 0.9;
    if (bloom) {
      // Kapının önünde parıltı eşiği yüksek (metal beyaza boğulmasın), içeride düşük (kapılar ışısın)
      // Geçiş uzun ve yumuşak tutulur; kısa mesafede değişince ekranın parlaklığı birden sıçrar
      const baseThresh = lerp(0.55, 0.12, smooth(-4 / PATH_LEN, 26 / PATH_LEN, uNow - doorU));
      const atDoor = 1 - smooth(0, 24 / PATH_LEN, uNow - doorU);
      const baseStrength = lerp(0.95, 0.8, orbitNow) * lerp(1, 0.55, openNow * atDoor);
      if (portalTrans) {
        const wb = portalTrans.world.bloom;
        bloom.threshold = lerp(baseThresh, wb.threshold, portalNear);
        bloom.strength = lerp(baseStrength, wb.strength, portalNear);
        bloom.radius = lerp(0.7, wb.radius, portalNear);
      } else {
        bloom.threshold = baseThresh;
        bloom.strength = baseStrength;
        bloom.radius = 0.7;
      }
    }

    if (portalTrans && portalRT && openNow >= 0.01) {
      const portalProg = clamp(1 - (dz - 1.35) / 14);
      portalTrans.world.updatePortal(t, dt, portalProg, camera, pmx, pmy);
      const prevRT = renderer.getRenderTarget();
      renderer.setRenderTarget(portalRT);
      renderer.clear();
      renderer.render(portalTrans.world.scene, portalTrans.world.camera);
      renderer.setRenderTarget(prevRT);
      door.portalMat.uniforms.uTex.value = portalRT.texture;
    }

    if (composer) composer.render(); else renderer.render(scene, camera);

    if (portalTrans) {
      const pDone = portalTrans.t >= portalTrans.dur;
      if (portalTrans.mode === 'enter' && pDone && portalTrans.world.isReady) {
        completePortalEnter(portalTrans);
      } else if (portalTrans.mode === 'exit' && pDone) {
        const done = portalTrans;
        portalTrans = null;
        door.portalPlane.visible = false;
        door.lightU.uTint.value = 0;
        door.rayU.uTint.value = 0;
        dust.material.uniforms.uAlpha.value = 1;
        root.classList.remove('flying', 'yol-gecis');
        if (done.nextYol) {
          if (WORLD_FACTORY[done.nextYol]) startPortalEnter(done.nextYol, null, true, done.nextOpts);
          else {
            chooseYol(done.nextYol);
            const target = done.nextTarget && done.nextTarget !== doorSec ? done.nextTarget : openSec;
            flyTo(target, target !== openSec);
          }
        } else if (done.nextTarget && done.nextTarget !== doorSec) {
          const isHero = done.nextTarget.id === 'giris';
          chooseYol(isHero ? null : 'numeroloji');
          flyTo(done.nextTarget, !isHero);
        } else {
          if (lenis && !gateLock) lenis.start();
          landText(doorSec);
          doorSec.tabIndex = -1;
          doorSec.focus({ preventScroll: true });
        }
      }
    }
  }

  document.body.classList.toggle('is-light', light > 0.5);
  if (!portalTrans) {
    sections();
    hud(s);
    davetCheck(s);
  }
  if (fine && !calm) {
    cx += (tx - cx) * 0.2; cy += (ty - cy) * 0.2;
    cursor.style.transform = `translate(${cx.toFixed(1)}px,${cy.toFixed(1)}px)`;
  }
  requestAnimationFrame(frame);
}

/* ================= Başlat ================= */
setupRenderer();
measure();
// Telefonda kaydırırken adres çubuğu açılıp kapanır ve tarayıcı bunu boyut değişimi sayar. Yalnızca yükseklik
// biraz değiştiyse hiçbir şeyi yeniden kurma: kamera noktaları kaymaz, yıldızlar boy değiştirmez, kaydırma takılmaz.
const coarse = matchMedia('(pointer: coarse)').matches;
let lastW = innerWidth, lastH = innerHeight;
addEventListener('resize', () => {
  const barOnly = coarse && innerWidth === lastW && Math.abs(innerHeight - lastH) < 160;
  if (barOnly) return;
  lastW = innerWidth; lastH = innerHeight;
  setupRenderer(); measure();
});
// Yazı tipleri yüklenince bölüm boyları değişir: kamera noktalarını yenile
document.fonts?.ready.then(measure);
addEventListener('load', measure);
if (renderer) renderer.compile(scene, camera);
requestAnimationFrame(frame);
requestAnimationFrame(() => { sceneReady = true; });
window.zenithV2 = true;
// Doğrudan patika linki (ör. #bioenerji): karta gidilir ve yan yol açılır
{
  const id = location.hash.slice(1), card = id && $(`.rcard[data-path="${id}"]`);
  if (card) {
    history.replaceState(null, '', location.pathname + location.search);
    setTimeout(() => {
      const y = card.getBoundingClientRect().top + scrollY - innerHeight * 0.3;
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y);
      setTimeout(() => openPatika(id, card), 400);
    }, calm ? 300 : 3400);
  }
}
// Doğrudan yol parametresi (?yol=bioenerji) ya da başka yoldan "Kapıya dön" dönüşü
const initYol = new URLSearchParams(location.search).get('yol');
const geri = sessionStorage.getItem('yolGeri');
if (initYol && WORLD_FACTORY[initYol] && !calm && renderer) {
  loader.style.display = 'none';
  openSite();
  const w = getWorld(initYol);
  chooseYol(initYol);
  w.preload(biyoMount).then(() => completePortalEnter({ yol: initYol, world: w, pushHistory: false }));
} else if (geri) {
  sessionStorage.removeItem('yolGeri');
  loader.style.display = 'none';
  openSite();
  if (!calm) {
    const v = document.createElement('div');
    v.className = 'yol-gec on geri';
    document.body.appendChild(v);
    isikPerde(v, { e: kemerZaman(1700, true), c: KAPI_C, k: kapiEkran });
    setTimeout(() => v.classList.remove('on'), 1500);
    setTimeout(() => v.remove(), 2400);
  }
}
else if (calm) openSite();
else requestAnimationFrame(loaderTick);
