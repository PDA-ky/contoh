'use strict'
// Shared navigation, cart and icons for the three pages.
document.body.insertAdjacentHTML('afterbegin',String.raw`<a class="skip" href="/menu?v=20261229#menu">Langsung ke menu</a>
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="i-bag" viewBox="0 0 24 24"><path d="M4 7h16l1 14H3L4 7Z"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/></symbol>
<symbol id="i-arrow" viewBox="0 0 24 24"><path d="M3 12h18m-7-7 7 7-7 7"/></symbol>
<symbol id="i-book" viewBox="0 0 24 24"><path d="M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15"/></symbol>
<symbol id="i-mail" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="4"/><path d="m3 6 9 7 9-7"/></symbol>
<symbol id="i-pin" viewBox="0 0 24 24"><path d="M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/></symbol>
<symbol id="i-menu" viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18"/></symbol>
<symbol id="i-close" viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="m4 12 5 5 11-11"/></symbol>
<symbol id="i-wa" viewBox="0 0 24 24">
<path d="M3.6 17a9.8 9.8 0 1 1 3.6 3.5L2 22z"/>
<path fill="currentColor" stroke="none" d="M8.2 6.8q.8 0 1 .5l1 2.3q.1.4-.3.9l-.8.9q1.2 2.5 3.9 3.5l1.2-1.4q.3-.4.8-.2l2.3 1.1q.5.2.4.8c-.2 1.7-1.7 2.6-3.3 2.3-3.8-.8-7.4-4.3-8-7.6-.2-1.2.6-3.1 1.8-3.1Z"/>
</symbol>
<symbol id="i-instagram" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="6"/><circle cx="12" cy="12" r="4.6"/><circle cx="17.7" cy="6.4" r="1.3" fill="currentColor" stroke="none"/></symbol>
<symbol id="i-tiktok" viewBox="0 0 24 24"><path fill="currentColor" stroke="none" d="M13 2h3.5a5.6 5.6 0 0 0 5.2 5.3v3.6a9.4 9.4 0 0 1-5.2-1.6v6.2a6.65 6.65 0 1 1-5.8-6.6v3.7a3.1 3.1 0 1 0 2.3 3Z"/></symbol>
<symbol viewBox="0 0 180 150" id="cart" fill="#fff9de" stroke="#321d12" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
<path d="M30 112h125M40 116v21M41 47v40m96-40v40M28 83h123v34H28z"/>
<path d="M29 91h120v29H29z" fill="currentColor"/>
<path d="M22 42 40 13h98l19 29v8q-10 19-22 0-12 19-23 0-11 19-23 0-10 19-22 0-12 19-23 0-11 19-22 0Z"/>
<path d="M22 42 40 13h15L44 42v8q-11 19-22 0Zm45 0 5-29h17v37q-11 19-22 0Zm45 0-6-29h17l12 29v8q-12 19-23 0Z" fill="currentColor"/>
<path d="M22 42h135M52 83V70l4-6 4 6v13m7 0V70l4-6 4 6v13M101 82v-7h26v7m-20-7q7-14 14 0"/>
<circle cx="120" cy="122" r="18" fill="#321d12"/><circle cx="120" cy="122" r="10"/><path d="M45 102h34m-34 8h19"/>
</symbol>
</defs></svg>
<header class="wrap">
<a href="#beranda"><img class="brand-logo" src="/assets/logo.webp" alt="Kebab Syabab"></a>
<button class="toggle" aria-label="Buka navigasi" aria-expanded="false" aria-controls="links"><svg class="i" aria-hidden="true"><use href="#i-menu"/></svg></button>
<nav id="links" aria-label="Utama">
<a href="#beranda" aria-current="page">Beranda</a>
<a href="/menu?v=20261229">Menu</a>
<a href="tentang.html">Tentang Kami</a>
<a href="kontak.html">Kontak Kami</a>
<div class="nav-art" aria-hidden="true">
  <img class="wrap-kebab" alt="" data-food="kebab">
  <img class="stack-burger" alt="" data-food="burger">
  <img class="toast-bread" alt="" data-food="bakar">
  <img class="fold-egg" alt="" data-food="omelet">
  <img class="chili" alt="" data-food="cabai">
  <img class="leaf" alt="" data-food="daun">
  <img class="berry" alt="" data-food="stroberi">
  <i></i><i></i><i></i><i></i>
</div>
</nav>
<button class="btn open-cart"><svg class="i" aria-hidden="true"><use href="#i-bag"/></svg><span>Keranjang</span><b class="count">0</b></button>
</header>
`)
document.body.insertAdjacentHTML('beforeend',String.raw`<footer>
<div class="wrap">
  <div class="footer-grid">
    <div class="footer-brand">
      <a href="#beranda"><img src="/assets/logo.webp" class="brand-logo" alt="Kebab Syabab"></a>
      <strong>Sekali gigit, pengen lagi!</strong>
      <p>Pesan dari Gerobak Alphen atau Kuta Padang. Ambil sendiri atau minta diantar.</p>
      <div class="shortcuts" role="group" aria-label="Kontak dan media sosial" data-arrival>
        <a class="wa" href="https://wa.me/6282247878070" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp Gerobak Alphen 0822-4787-8070" title="WhatsApp Gerobak Alphen"><svg class="i" aria-hidden="true"><use href="#i-wa"/></svg><span aria-hidden="true"><b>Alphen</b>0822-4787-8070</span></a>
        <a class="ig" href="https://www.instagram.com/kebabsyabab1953/" target="_blank" rel="noopener noreferrer" aria-label="Instagram @kebabsyabab1953" title="Instagram @kebabsyabab1953"><svg class="i" aria-hidden="true"><use href="#i-instagram"/></svg><span aria-hidden="true"><b>Instagram</b>@kebabsyabab1953</span></a>
        <a class="tt" href="https://www.tiktok.com/search?q=Kebab%20Syabab%20Meulaboh" target="_blank" rel="noopener noreferrer" aria-label="Cari Kebab Syabab Meulaboh di TikTok" title="Cari di TikTok"><svg class="i" aria-hidden="true"><use href="#i-tiktok"/></svg><span aria-hidden="true"><b>TikTok</b>Cari Kebab Syabab</span></a>
      </div>
    </div>
    <div class="footer-links">
      <h2>Navigasi</h2>
      <a href="#beranda">Beranda</a>
      <a href="/menu?v=20261229">Menu</a>
      <a href="#lokasi">Pilih Gerobak</a>
      <a href="tentang.html">Tentang Kami</a>
      <a href="kontak.html">Kontak Kami</a>
    </div>
    <div class="footer-links">
      <h2>Menu Kami</h2>
      ${dishes.map(d=>'<a href="/menu?v=20261229#menu-'+d.id+'">'+d.name+'</a>').join('')}
    </div>
  </div>
  <div class="footer-bottom">
    <div class="credit"><strong>Kebab Syabab</strong>
      <p>© 2026 — Powered by <a href="https://pahamdigital.online/" target="_blank" rel="noopener noreferrer">Paham Digital Agency</a></p>
    </div>
    <a class="back-top" href="#top" aria-label="Kembali ke atas"><span>Kembali ke atas</span><svg class="i" aria-hidden="true"><use href="#i-arrow"/></svg></a>
  </div>
</div>
</footer>
<dialog id="custom" aria-labelledby="mix-title">
  <div class="mix-head">
    <h2 id="mix-title"><span id="mix-action">Racik</span> <em id="title"></em></h2>
    <button class="close" aria-label="Tutup racikan"><svg class="i" aria-hidden="true"><use href="#i-close"/></svg></button>
  </div>
  <div class="mix-preview">
    <div class="mix-tools">
      <button type="button" id="restart"><svg class="i" aria-hidden="true"><path d="M4 4v6h6M4 10a8.5 8.5 0 1 1 .5 6"/></svg>Ulangi</button>
      <button type="button" id="pack" aria-pressed="false"><svg class="i" aria-hidden="true"><path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/></svg><span>Rapatkan</span></button>
    </div>
    <div id="assembly" role="img">
      <div class="mix-plate"></div>
      <div class="stacked"></div>
      <img id="finished-dish" alt="">
      <div class="mix-rays" aria-hidden="true">
        ${[12,29,46,161,178,195].map(angle=>'<span style="rotate:'+angle+'deg"><i class="mix-ray"></i></span>').join('')}
      </div>
    </div>
    <div class="mix-caption"><span id="mix-name"></span><span id="mix-price"></span></div>
  </div>
  <div id="variants" tabindex="0" aria-label="Pilihan racikan"></div>
  <div class="mix-review" hidden>
    <button type="button" id="revise"><svg class="i" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>Ubah racikan</button>
    <h3 id="review-name"></h3>
    <p id="review-parts"></p>
    <div class="mix-amount"><strong>Jumlah <small id="unit-price"></small></strong><div id="units"></div></div>
    <label for="mix-note">Catatan racikan <span>(opsional)</span></label>
    <textarea id="mix-note" rows="2" maxlength="160"></textarea>
  </div>
  <div class="mix-dock">
    <button class="btn red" type="button" id="finish"><span>Selesai racik</span><span id="mix-total"></span><svg class="i" aria-hidden="true"><use href="#i-arrow"/></svg></button>
    <button class="btn red" type="button" id="add" hidden></button>
  </div>
  <div class="mix-live" role="status"></div>
</dialog>
<dialog id="bag" aria-labelledby="bagTitle">
<div class="bag-head">
<button class="close" type="button" aria-label="Tutup"><svg class="i" aria-hidden="true"><use href="#i-close"/></svg></button><h2 id="bagTitle">Keranjang</h2>
</div>
<div class="bag-body">
<div id="empty"><p>Keranjangmu masih kosong.</p><a href="/menu?v=20261229" class="btn red">Pilih Menu <svg class="i" aria-hidden="true"><use href="#i-arrow"/></svg></a></div>
<form id="order">
<div id="items"></div>
<p id="summary"></p>
<label>Gerobak<select id="branch" name="branch" required><option value="">Pilih gerobak</option></select></label>
<label>Layanan<select name="service"><option value="pickup">Ambil sendiri</option><option value="delivery">Diantar</option></select></label>
<label id="address" hidden>Alamat pengantaran<textarea name="address" maxlength="300" rows="2" placeholder="Jalan, nomor rumah, dan patokan"></textarea></label>
<label>Nama pemesan<input required name="name" autocomplete="name" placeholder="Nama kamu" maxlength="60" pattern=".*\S.*"></label>
<label>Nomor WhatsApp<input name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="08xxxxxxxxxx" maxlength="20" pattern="(?:\+62|62|0)8[0-9]{7,11}" title="Gunakan format 08 atau +628 diikuti 7 sampai 11 angka tanpa spasi."></label>
<label>Catatan pesanan (opsional)<textarea name="note" maxlength="240" rows="2" placeholder="Misalnya, pisahkan bungkusan tiap menu"></textarea></label>
<p id="help"></p><p id="localNotice" hidden>Mode uji coba lokal. Pesanan hanya disimpan di perangkat ini.</p>
<p role="alert" id="fail"></p>
<button class="btn red" id="send">Kirim Pesanan <svg class="i" aria-hidden="true"><use href="#i-arrow"/></svg></button>
</form>
<div id="success" hidden><h3></h3><p></p><button class="btn red" type="button">Selesai</button></div>
</div>
</dialog>
<div id="toast" role="status"></div>
`)

if(!document.querySelector('.journey')){
  for(const a of document.querySelectorAll('a[href="#beranda"],a[href="#lokasi"]')){
    a.href='index.html'+a.hash
  }
}
