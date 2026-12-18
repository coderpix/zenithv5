// Biyoenerji ve NLP Rehberlik tekil sayfası (biyo-prototip.html). Sahne ve akış biyo-world.js modülünden gelir.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { isikPerde, kemerZaman } from './isik-perde.js';
import { createBiyoWorld } from './biyo-world.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = innerWidth < 860 || matchMedia('(pointer: coarse)').matches;

const canvas = $('#biyo');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const world = createBiyoWorld({ small, calm, standalone: true });

let composer = null, bloom = null;
function resize() {
  const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio, small ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  world.resize(W, H, dpr);
  if (!small) {
    if (!composer) {
      composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * dpr, H * dpr, { type: THREE.HalfFloatType }));
      composer.addPass(new RenderPass(world.scene, world.camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(W, H), world.bloom.strength, world.bloom.radius, world.bloom.threshold);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    }
    composer.setPixelRatio(dpr);
    composer.setSize(W, H);
  }
}

addEventListener('pointermove', (e) => {
  world.setPointer(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5, e.clientX, e.clientY);
});

const veil = $('#veil');
isikPerde(veil);
for (const a of document.querySelectorAll('a[href="index.html#kapi"]')) a.addEventListener('click', (ev) => {
  if (ev.metaKey || ev.ctrlKey || ev.shiftKey || calm) return;
  ev.preventDefault();
  const v = document.createElement('div');
  v.className = 'cikis';
  document.body.appendChild(v);
  isikPerde(v, { e: kemerZaman(1300), c: [0, 0.02] });
  sessionStorage.setItem('yolGeri', '1');
  setTimeout(() => { location.href = a.href; }, 1400);
});
addEventListener('pageshow', (ev) => { if (ev.persisted) for (const v of document.querySelectorAll('.cikis')) v.remove(); });

let last = performance.now(), t0 = 0;
function frame(t) {
  const dt = Math.min(64, t - last); last = t;
  if (!t0) t0 = t;
  const vk = 1 - smooth(300, 3400, t - t0);
  veil.style.opacity = vk.toFixed(3);
  veil.style.setProperty('--k', vk.toFixed(3));
  if (vk <= 0 && veil.style.display !== 'none') veil.style.display = 'none';

  world.updateActive(t, dt);
  if (composer) composer.render(); else renderer.render(world.scene, world.camera);
  requestAnimationFrame(frame);
}

resize();
addEventListener('resize', resize);
world.preload(document.body).then(() => {
  world.enter(42);
  window.__biyo = { ...window.__biyo, renderer, get bloom() { return bloom; } };
  requestAnimationFrame(frame);
});
