// Yolesca — hizmet sayfaları: hafif 2D yıldız alanı, okudukça dolan yol hattı ve beliren bölümler.
const root = document.documentElement;
root.classList.add('js');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* Yıldız alanı: küçük, titreşen noktalar; arada sayfanın tonunda olanlar. Kaydırınca hafifçe kayar. */
const sky = document.getElementById('sky');
const ctx = sky.getContext('2d');
const tone = getComputedStyle(document.body).getPropertyValue('--c').trim() || '#ffe3a6';
let W = 0, H = 0, stars = [];
function setup() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  W = sky.clientWidth; H = sky.clientHeight;
  sky.width = W * dpr; sky.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const n = Math.round(W * H / (W < 700 ? 5200 : 3800));
  stars = Array.from({ length: n }, () => ({
    x: Math.random() * W, y: Math.random() * H, z: 0.2 + Math.random() * 0.8,
    r: Math.random() < 0.06 ? 1.4 + Math.random() : 0.35 + Math.random() * 0.8,
    p: Math.random() * Math.PI * 2, s: 0.4 + Math.random() * 1.6,
    c: Math.random() < 0.22 ? tone : Math.random() < 0.15 ? '#c9b6ff' : '#fff6e4',
  }));
}
function draw(t) {
  ctx.clearRect(0, 0, W, H);
  const sy = scrollY;
  for (const s of stars) {
    const a = calm ? 0.7 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 0.001 * s.s + s.p));
    const y = ((s.y - sy * 0.06 * s.z) % H + H) % H;
    ctx.globalAlpha = a * (0.4 + 0.6 * s.z);
    ctx.fillStyle = s.c;
    ctx.beginPath(); ctx.arc(s.x, y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (!calm) requestAnimationFrame(draw);
}
setup();
requestAnimationFrame(draw);
let lastW = innerWidth;
addEventListener('resize', () => { if (innerWidth !== lastW || !matchMedia('(pointer: coarse)').matches) { lastW = innerWidth; setup(); if (calm) draw(0); } });

/* Yol hattı ve düğümler */
const pending = [...document.querySelectorAll('.reveal')];
const road = document.querySelector('.road'), fill = document.querySelector('.rail b'), steps = [...document.querySelectorAll('.step')];
function onScroll() {
  if (!road) return;
  const r = road.getBoundingClientRect();
  const p = clamp((innerHeight * 0.6 - r.top) / Math.max(1, r.height));
  fill.style.clipPath = `inset(0 -20px ${((1 - p) * 100).toFixed(2)}% -20px)`;
  for (const st of steps) st.classList.toggle('lit', st.getBoundingClientRect().top < innerHeight * 0.6);
  // Hızlı kaydırmada ya da bağlantıyla aşağı atlanınca araya düşen bölümler de görünür olsun
  for (const el of pending) if (!el.classList.contains('in') && el.getBoundingClientRect().top < innerHeight) el.classList.add('in');
  if (calm) draw(0);
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* Beliriş */
const io = new IntersectionObserver((list) => {
  for (const e of list) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}, { rootMargin: '0px 0px -12% 0px' });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
