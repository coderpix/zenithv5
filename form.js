// Yolesca — ücretsiz analiz formu (Numeroloji sayfası).
// Önizleme: hesap sistemi henüz yok; bilgiler hiçbir yere gönderilmez ve saklanmaz.
(() => {
  const form = document.getElementById('keyForm'), err = document.getElementById('keyError');
  if (!form) return;
  const show = form.querySelector('.key-show'), submit = form.querySelector('.key-submit'), label = submit.textContent;
  show.addEventListener('click', () => {
    const pw = form.elements.sifre, open = pw.type === 'password';
    pw.type = open ? 'text' : 'password';
    show.textContent = open ? 'Gizle' : 'Göster';
    show.setAttribute('aria-label', open ? 'Şifreyi gizle' : 'Şifreyi göster');
  });
  const MESSAGES = {
    ad: 'Adını yazar mısın?', soyad: 'Soyadını yazar mısın?', dogum: 'Doğum tarihini seç.',
    eposta: 'Geçerli bir e-posta adresi yaz.', sifre: 'Şifre en az 8 karakter olmalı.', kvkk: 'Devam etmek için aydınlatma metnini onaylamalısın.',
  };
  form.addEventListener('input', (e) => e.target.classList.remove('bad'));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let first = null;
    for (const name of Object.keys(MESSAGES)) {
      const el = form.elements[name];
      if (name !== 'kvkk' && el.value.trim() === '') el.value = '';
      // Tarayıcının uzunluk kuralı yalnızca elle yazılan değerde çalışır; şifreyi ayrıca kontrol et
      const ok = name === 'sifre' ? el.value.length >= 8 : el.checkValidity();
      el.classList.toggle('bad', !ok && el.type !== 'checkbox');
      if (!ok && !first) first = el;
    }
    if (first) { err.textContent = MESSAGES[first.name]; first.focus(); return; }
    err.textContent = '';
    form.reset();                                   // girilen bilgiler sayfada da tutulmaz
    form.classList.add('sent');
    submit.textContent = 'Kapı açılıyor…';
    setTimeout(() => { location.href = 'index.html#acilis'; }, 900);
  });
  // Geri tuşuyla dönülünce düğme ilk hâline gelsin
  addEventListener('pageshow', () => { form.classList.remove('sent'); submit.textContent = label; });
})();
