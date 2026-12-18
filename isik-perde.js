// Altın ışık perdesi — kapıdan geçişte ve biyoenerji sayfasının açılışında.
// Teknik: "Volumetric Light Scattering as a Post-Process" (GPU Gems 3, bölüm 13; three.js GodRaysShader da buna dayanır).
// Işık kaynağının önünde yavaşça kayan bir pus katmanı var; her piksel ışığa doğru örneklenip zayıflayarak toplanır.
// Huzmeler, ışığın pusun boşluklarından sızdığı yerlerde kendiliğinden oluşur; eşit aralıklı, düz ışın çizilmez.
// İki sayfada da zaman aynı saatten okunur, bu yüzden geçişte pus deseni kopmadan sürer.

const small = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uT; uniform float uE; uniform vec2 uC; uniform float uS0;
#define N ${small ? 36 : 60}
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5;
  for (int i = 0; i < ${small ? 3 : 4}; i++){ s += a*n(p); p = p*2.03 + 17.1; a *= .5; } return s; }
// Pus: 1 = ışığı kapatır. İki katman farklı hızda kayar; ışığa yakın yerde incelir.
float occ(vec2 p){
  // Işığın hemen önündeki pus huzmeleri doğurur; desen ışığın çevresinde birkaç boşluk bırakacak kadar ince
  float d = fbm(p*7.5 + vec2(uT*.06, -uT*.09)) * .6 + fbm(p*16. - vec2(uT*.04, uT*.12)) * .4;
  return smoothstep(.36, .62, d) * smoothstep(.0, .05, length(p));
}
// Işık kaynağı: sıcak beyaz çekirdek ve geniş hale
float src(vec2 p){ float r2 = dot(p, p); return exp(-r2*48.)*3.4 + exp(-sqrt(r2)*6.)*.22; }
// Kapı kemeri (kapının kendi ölçüsünde): yarım genişlik .13, düz kısım -.2….07, üstte yarım daire
float kemer(vec2 q){
  float box = max(abs(q.x) - .13, max(-.2 - q.y, q.y - .07));
  float arc = length(q - vec2(0., .07)) - .13;
  return min(box, arc);
}
void main(){
  vec2 sp = (gl_FragCoord.xy - uRes*.5) / uRes.y;          // ekran ortası
  // Kemer: uE = 0'da kapının yerinde ve boyunda, uE = 1'de ekranı aşacak kadar büyük
  float ee = uE*uE*(3. - 2.*uE);
  float s = mix(uS0, 14., ee*ee);                    // uS0: kapının ekrandaki boyu
  vec2 kc = uC * (1. - ee);
  float kd = kemer((sp - kc) / s) * s;
  // Işık kemerin içinde, üst yarıda doğar; kemer büyüdükçe ekran ortasına yerleşir
  vec2 p = sp - mix(kc + vec2(0., .02), vec2(0., .05), ee);
  float r = length(p);
  // Işığa doğru ışınsal örnekleme (yoğunluk .94, zayıflama .968)
  vec2 dp = p / float(N) * .97;
  vec2 q = p - dp * h(gl_FragCoord.xy + fract(uT*7.));   // titreşimle şerit kırma
  float ill = 1., acc = 0.;
  for (int i = 0; i < N; i++){ q -= dp; acc += src(q) * (1. - occ(q)*.93) * ill; ill *= .975; }
  acc *= 2.6 / float(N);
  // Pusun kendisi de ışığı yakaladığı yerde hafifçe aydınlanır
  float o = occ(p);
  float haze = src(p) * (1. - o*.7) * .35 + o * exp(-r*3.) * .08;
  // Işık zerreleri: yalnız huzme içinde parlar (iki derinlik; yakındaki iri ve bulanık)
  float dust = 0.;
  for (int k = 0; k < 2; k++){
    float sc = k == 0 ? 34. : 13.;
    vec2 g = p*sc + vec2(0., uT*(k == 0 ? .35 : .6));
    vec2 id = floor(g), f = fract(g) - .5;
    vec2 off = vec2(h(id), h(id + 9.1)) - .5;
    float tw = .5 + .5*sin(uT*1.3 + h(id + 3.7)*6.28);
    float s = k == 0 ? .05 : .11;
    dust += smoothstep(s, 0., length(f - off*.7)) * step(.72, h(id + 1.3)) * tw * (k == 0 ? .9 : .45);
  }
  vec3 warm = vec3(1., .72, .34), hot = vec3(1., .93, .78);
  vec3 col = vec3(.20, .12, .045) * (1. - smoothstep(.0, 1.25, r))        // altın zemin
           + warm * acc * 1.25 + hot * exp(-r*r*140.) * 1.3 + warm * haze
           + hot * dust * smoothstep(.12, .7, acc) * 1.4;
  col = 1. - exp(-col * 1.05);                                         // yumuşak ton eşleme
  col = mix(vec3(.008, .04, .05), col, smoothstep(1.55, .35, r));      // kenarda sayfanın koyu rengine
  col += (h(gl_FragCoord.xy + uT) - .5) * .018;                        // ince film greni
  // Kemerin içi ışık; dışında kenardan taşan yumuşak bir hale, ötesi saydam (kapı ve yıldızlar görünür)
  float inA = smoothstep(.012, -.012, kd);
  float glow = exp(-max(kd, 0.) * 16.) * .55 * (1. - inA);
  vec3 gcol = 1. - exp(-(vec3(1., .74, .38) * glow * 1.6));
  float a = inA + glow * .85;
  gl_FragColor = vec4(col*inA + gcol*(1. - inA), clamp(a, 0., 1.));
}`;

// opt.e(): kemerin açıklığı 0…1 (verilmezse ekran tamamen ışık)
// opt.c: kapının ekrandaki merkezi (ekran yüksekliği biriminde); opt.k(): her karede [x, y, ölçek] — 3D kapıyı izler
export function isikPerde(el, opt = {}) {
  const cv = document.createElement('canvas');
  cv.className = 'isik-perde';
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: false });
  if (!gl) return;                                   // WebGL yoksa CSS degradesi kalır
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(pr, 'uRes'), uT = gl.getUniformLocation(pr, 'uT');
  const uE = gl.getUniformLocation(pr, 'uE'), uC = gl.getUniformLocation(pr, 'uC'), uS0 = gl.getUniformLocation(pr, 'uS0');
  const c = opt.c || [0, 0];
  gl.uniform2f(uC, c[0], c[1]);
  gl.uniform1f(uS0, 1);
  gl.clearColor(0, 0, 0, 0);
  el.appendChild(cv);

  const scale = small ? 0.34 : 0.5;                  // ışık yumuşak; düşük çözünürlük yeter, tarayıcı büyütürken yumuşatır
  const fit = () => {
    const w = Math.max(2, Math.round(innerWidth * scale)), hgt = Math.max(2, Math.round(innerHeight * scale));
    if (cv.width !== w || cv.height !== hgt) { cv.width = w; cv.height = hgt; gl.viewport(0, 0, w, hgt); gl.uniform2f(uRes, w, hgt); }
  };
  const clock = () => (Date.now() / 1000) % 3600;  // iki sayfada ortak saat
  const tFixed = clock();
  const frame = () => {
    if (!el.isConnected) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none') return;               // perde tamamen kalktı: döngü biter
    if (+cs.opacity > 0.004) {
      fit();
      gl.uniform1f(uT, calm ? tFixed : clock());
      gl.uniform1f(uE, opt.e ? Math.min(1, Math.max(0, opt.e())) : 1);
      if (opt.k) { const k = opt.k(); if (k) { gl.uniform2f(uC, k[0], k[1]); gl.uniform1f(uS0, k[2]); } }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    requestAnimationFrame(frame);
  };
  frame();
}

// Kapının ekrandaki yeri (ana sayfadaki anahtar ekranı): masaüstünde ortanın biraz üstü
export const KAPI_C = matchMedia('(max-width: 760px)').matches ? [0, 0.12] : [0, 0.135];
const ease = (x) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
// Süre boyunca 0→1 (ya da ters) ilerleyen kemer açıklığı
export function kemerZaman(ms, ters = false) {
  const t0 = performance.now();
  return () => { const k = ease((performance.now() - t0) / ms); return ters ? 1 - k : k; };
}
