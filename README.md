# Yolesca — Yolun Haritası (tek akış)

Kaydırmayla ilerleyen gerçek zamanlı 3D tanıtım sitesi: uzayda süzülen, tepesinde sekiz köşeli yıldız olan bir kapı açılır; kamera içeri girer, on ışık kapısından geçip spiral galaksinin merkezine varır (I. Durak · Fark Ediş). Ardından kamera galaksinin üstüne yükselir ve yol sayfa içinde sürer: kaydırdıkça dolan yıldız tozu bir hat, II. Durağa (Dönüşüm), III. Durağa (Tekâmül) ve IV. Durağa (Eğitim) uzanır. Durakların kapıları, noktalardan çizilmiş sembolleriyle kart olarak anlatılır.

Derleme adımı yoktur: düz HTML, CSS ve JavaScript.

- `index.html`, `style.css`, `main.js`: ana sayfa (3D yolculuk ve sayfa içi yol)
- Hizmet sayfaları: `numeroloji.html`, `bioenerji.html`, `bilincalti.html`, `rehberlik.html`, `grup.html`, `egitim.html`. Ortak stil `hizmet.css`, hafif 2D yıldız alanı `hizmet.js`; 3D yüklemezler. Giriş ekranındaki menü bu sayfalara gider.
- `form.js`: Numeroloji sayfasındaki ücretsiz analiz formu. Önizlemedir; bilgiler gönderilmez ve saklanmaz.
- `yildiz.js`: menü düğmelerindeki ve hizmet sayfalarındaki sembolleri derinliği olan, salınan yıldız parçacıklarına çevirir (tek döngü, yalnızca görünenler çizilir).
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
