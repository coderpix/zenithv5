// Yolesca — yıldız sembolleri: menü düğmelerindeki ve hizmet sayfalarındaki semboller, galaksideki gibi
// derinliği olan yıldız parçacıklarına dönüşür. SVG çizgileri boyunca nokta alınır, her noktaya biraz derinlik
// verilir; sembol kendi ekseninde yavaşça salınır, noktalar ayrı ayrı titreşir. Üzerine gelince bir tur döner.
// Hafif tutuldu: tek bir döngü, yalnızca ekranda görünen semboller çizilir, sekme gizliyken durur.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  const probe = document.createElement('canvas').getContext('2d');
  const hex = (c) => { probe.fillStyle = '#000'; probe.fillStyle = c.trim(); return probe.fillStyle; };
  const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;

  // Işık lekesi: ortası beyaza yakın, kenarı sembolün renginde; noktalar bununla çizilir
  const sprites = new Map();
  function sprite(color) {
    if (sprites.has(color)) return sprites.get(color);
    const s = 64, c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.16, rgba(color, 1));
    gr.addColorStop(0.4, rgba(color, 0.28));
    gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    sprites.set(color, c);
    return c;
  }

  function sample(svg, density) {
    const vb = svg.viewBox.baseVal, cx = vb.x + vb.width / 2, cy = vb.y + vb.height / 2, half = vb.width / 2;
    const pts = [];
    for (const el of svg.querySelectorAll('path, circle, ellipse, line, polyline, polygon')) {
      let L = 0;
      try { L = el.getTotalLength(); } catch { continue; }
      const n = Math.max(5, Math.round(L * density));
      const m = el.transform && el.transform.baseVal.numberOfItems ? el.transform.baseVal.consolidate().matrix : null;
      for (let i = 0; i < n; i++) {
        const p = el.getPointAtLength(((i + Math.random() * 0.7) / n) * L);
        let x = p.x, y = p.y;
        if (m) { const X = m.a * x + m.c * y + m.e; y = m.b * x + m.d * y + m.f; x = X; }
        pts.push([(x - cx) / half, (y - cy) / half]);
      }
    }
    return pts;
  }

  const items = [];
  function make(svg) {
    const host = svg.closest('a, button, .head') || svg.parentElement;
    const cs = getComputedStyle(host);
    const c = hex(cs.getPropertyValue('--c') || '#ffe3a6'), g = hex(cs.getPropertyValue('--g') || '#e8a94a');
    const canvas = document.createElement('canvas');
    canvas.className = `${svg.getAttribute('class') || ''} sym3d`.trim();
    canvas.setAttribute('aria-hidden', 'true');
    svg.after(canvas);
    const it = { svg, canvas, ctx: canvas.getContext('2d'), host, c, g, pts: [], w: 0, vis: true, rot: 0, hover: false, ph: Math.random() * TAU };
    // Hızlı tur yalnızca fare üstündeyken ya da klavyeyle (Tab) gelindiğinde. Dokunma ve tıklama
    // odağı düğmede bırakır, dokunmatikte "ayrıldı" olayı da gelmez: ikisi dönüşü hızlıda kilitlemesin.
    host.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') it.hover = true; });
    host.addEventListener('pointerleave', () => { it.hover = false; });
    host.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') it.hover = false; });
    host.addEventListener('focusin', () => { if (host.matches(':focus-visible')) it.hover = true; });
    host.addEventListener('focusout', () => { it.hover = false; });
    items.push(it);
    return it;
  }

  function size(it) {
    const cs = getComputedStyle(it.canvas);
    const w = it.canvas.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (w <= 0 || w === it.w) return;
    it.w = w;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    it.canvas.width = it.canvas.height = Math.round(w * dpr);
    it.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Nokta sıklığı boyuta göre: küçük düğmede seyrek, büyük sembolde yoğun
    if (!it.pts.length || it.big !== w > 90) {
      it.big = w > 90;
      it.svg.style.display = '';
      const line = sample(it.svg, Math.min(24, 4 + w * 0.12));
      it.svg.style.display = 'none';
      const cols = [it.c, it.c, it.c, '#fff6e4', it.g];
      it.pts = line.map(([x, y]) => ({ x, y, z: gauss() * 0.07, s: 0.6 + Math.pow(Math.random(), 2) * 0.9, f: 0.6 + Math.random() * 1.6, p: Math.random() * TAU, col: cols[(Math.random() * cols.length) | 0], a: 1 }));
      // Çevresinde seyrek toz: derinlik hissi için önde ve arkada
      const dust = Math.round(line.length * 0.28);
      for (let i = 0; i < dust; i++) {
        const a = Math.random() * TAU, r = 0.45 + Math.random() * 0.55;
        it.pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: gauss() * 0.5, s: 0.35 + Math.random() * 0.45, f: 0.5 + Math.random() * 2, p: Math.random() * TAU, col: Math.random() < 0.6 ? it.c : '#c9b6ff', a: 0.55 });
      }
    }
  }

  function draw(it, t, dt) {
    if (!it.w) return;
    const g = it.ctx, W = it.w, R = W * 0.5, base = Math.max(1.1, W * 0.018);
    // Salınım + üzerine gelince tur; bırakınca en yakın düz duruşa yavaşça döner
    if (it.hover && !calm) it.rot += dt * 0.0042;
    else { const tgt = Math.round(it.rot / TAU) * TAU; it.rot += (tgt - it.rot) * Math.min(1, dt * 0.004); }
    const ay = (calm ? 0 : Math.sin(t * 0.00055 + it.ph) * 0.5) + it.rot;
    const ax = calm ? 0 : Math.sin(t * 0.0004 + it.ph * 1.7) * 0.22;
    const ca = Math.cos(ay), sa = Math.sin(ay), cb = Math.cos(ax), sb = Math.sin(ax);
    g.clearRect(0, 0, W, W);
    g.globalCompositeOperation = 'lighter';
    for (const p of it.pts) {
      const x1 = p.x * ca + p.z * sa, z1 = -p.x * sa + p.z * ca;
      const y1 = p.y * cb - z1 * sb, z2 = p.y * sb + z1 * cb;
      const k = 3 / (3 - z2);
      const tw = calm ? 0.8 : 0.5 + 0.5 * Math.sin(t * 0.0025 * p.f + p.p);
      const r = base * p.s * k * (0.75 + 0.5 * tw);
      g.globalAlpha = p.a * (0.45 + 0.55 * tw) * Math.min(1, 0.55 + 0.45 * k);
      g.drawImage(sprite(p.col), R + x1 * k * R - r, R + y1 * k * R - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  let last = performance.now(), running = false;
  function loop(t) {
    const dt = Math.min(64, t - last); last = t;
    for (const it of items) if (it.vis) draw(it, t, dt);
    if (!calm && !document.hidden) requestAnimationFrame(loop); else running = false;
  }
  function start() { if (!running && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(loop); } }

  function init() {
    const svgs = document.querySelectorAll('.hm svg:not(.key-shaft), .head .sym');
    if (!svgs.length) return;
    const io = new IntersectionObserver((list) => {
      for (const e of list) { const it = items.find((i) => i.canvas === e.target); if (it) it.vis = e.isIntersecting; }
    });
    const ro = new ResizeObserver(() => { for (const it of items) size(it); if (calm) for (const it of items) draw(it, 0, 0); });
    for (const svg of svgs) {
      const it = make(svg);
      io.observe(it.canvas); ro.observe(it.canvas);
      size(it);
    }
    document.addEventListener('visibilitychange', start);
    // Geri tuşuyla dönülen sayfa önbellekten gelir: tıklanan düğme hızlı turda kalmasın
    addEventListener('pageshow', () => { for (const it of items) it.hover = false; start(); });
    if (calm) for (const it of items) draw(it, 0, 0); else start();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
