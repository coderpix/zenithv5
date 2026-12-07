# Zenith — Yolun Haritası (tek akış)

Kaydırmayla ilerleyen gerçek zamanlı 3D tanıtım sitesi: uzayda süzülen, tepesinde sekiz köşeli yıldız olan bir kapı açılır; kamera içeri girer, on ışık kapısından geçip spiral galaksinin merkezine varır (I. Durak · Fark Ediş). Ardından kamera galaksinin üstüne yükselir ve yol sayfa içinde sürer: kaydırdıkça dolan yıldız tozu bir hat, II. Durağa (Dönüşüm) ve III. Durağa (Tekâmül) uzanır. Her durağın üç kapısı, noktalardan çizilmiş sembolleriyle kart olarak anlatılır.

Derleme adımı yoktur: düz HTML, CSS ve JavaScript.

- `index.html`, `style.css`, `main.js`
- [Three.js](https://threejs.org) 0.170 (MIT) ve [Lenis](https://github.com/darkroomengineering/lenis) (MIT) jsDelivr üzerinden yüklenir.
- Galaksi, yıldızlar ve kapı kodla üretilir; görsel veya video dosyası yoktur.
- Telefonda parıltı efekti kapalıdır ve parçacık sayısı azaltılır. 3D yüklenemezse site 12 saniye sonra düz arka planla açılır.

## Yerelde çalıştırma

```
python -m http.server 4317
```

Ardından tarayıcıda `http://localhost:4317` adresini açın.

## Vercel

Depoyu Vercel'de içe aktarın. Framework: **Other**, Build Command ve Output Directory boş kalır.
