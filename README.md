# Kebab Syabab Reborn (1953)

## Buka website

Pratinjau dengan pemesanan menggunakan Node.js 24 atau lebih baru. Proyek ini diuji dengan Node.js 26 di Windows. Dari folder proyek, jalankan `node server.cjs` dan buka [Kebab Syabab](http://127.0.0.1:1953/). Tidak perlu memasang paket untuk menjalankan website. Jika alamat sudah aktif, langsung buka tautannya.

Berkas `index.html` juga dapat dibuka langsung. Dalam mode berkas, pelanggan hanya bisa menyalin ringkasan pesanan dan membagikannya secara manual.

## Pratinjau di HP lewat Wi-Fi

Hubungkan laptop dan HP ke Wi-Fi privat yang sama. Jalankan `node server.cjs --wifi` dari folder proyek, lalu buka alamat HTTP yang tercetak di terminal lewat browser HP. Alamat dapat berubah ketika laptop berpindah jaringan. Tekan Ctrl+C di terminal tersebut untuk menghentikan pratinjau.

Mode ini hanya mendengarkan alamat IPv4 Wi-Fi privat dan menerima permintaan dari subnet tersebut. Perangkat lain di subnet yang sama juga bisa membuka pratinjau. Gunakan data uji karena koneksi ini memakai HTTP. Pesanan dan pesan uji disimpan sementara di memori sampai server dihentikan. Berkas `orders.sqlite` tidak digunakan. Pratinjau browser tidak memerlukan akun SPCK.

## Pratinjau publik melalui Tailscale Funnel

Jalankan `node server.cjs --funnel` dari folder proyek. Server mendengarkan di `127.0.0.1:1954`. Mode ini memeriksa isian dan menghitung subtotal tanpa menyimpan pesanan atau pesan. Gunakan data uji.

Di terminal lain, jalankan `tailscale funnel --bg --yes http://127.0.0.1:1954`. Saat pertama kali digunakan, ikuti petunjuk otorisasi Tailscale. Periksa cakupan izin anggota jaringan sebelum menyetujui. Perintah `tailscale funnel status` menampilkan tautan HTTPS untuk dibagikan. Siapa pun yang memiliki tautan bisa membuka situs selama laptop, Tailscale, dan server aktif.

Matikan akses publik dengan `tailscale funnel --https=443 off` sebelum menghentikan server atau memakai port 1954 untuk layanan lain. Konfigurasi Funnel dapat bertahan setelah laptop dimulai ulang. Server Node perlu dijalankan lagi secara manual.

## Halaman situs

- [Beranda](http://127.0.0.1:1953/) menampilkan animasi enam makanan, harga awal sesuai kategori, daftar menu dan pemilihan gerobak.
- [Tentang Kami](http://127.0.0.1:1953/tentang.html) memuat sejarah sejak Agustus 2022, wakaf Alphen, YaPinTar, tim, alamat dan panduan pemesanan. Tombol Pilih Menu menyimpan gerobak yang dipilih. Peta membuka pencarian berdasarkan alamat. Untuk menambahkan foto, ganti isi elemen `.portrait` pada profil masing-masing di `tentang.html`.
- [Kontak Kami](http://127.0.0.1:1953/kontak.html) menyediakan tombol WhatsApp dan Instagram, peta interaktif dan petunjuk arah. Google Maps memakai patokan Masjid Nurul Hidayah di Alphen dan Jl. Iskandar Muda di Kuta Padang. Tombol minta pin membuka WhatsApp dengan nama gerobak yang dipilih. Peta membutuhkan koneksi internet.
- Formulir kontak membutuhkan server. Pada mode lokal biasa, pesan disimpan di tabel `messages` dalam `orders.sqlite`. Jalankan `node server.cjs --messages` untuk membaca 100 pesan terbaru. Dalam pratinjau publik, formulir hanya simulasi. Pesan tidak diteruskan otomatis ke WhatsApp atau email.
- `site.js` menyediakan navigasi dan keranjang bersama. Saat situs dibuka lewat server, isi keranjang serta gerobak pilihan tersimpan di browser yang sama saat berpindah halaman. Video MP4 tetap tersedia sebagai berkas terpisah.

## Pemesanan

- Gulir halaman atau tekan salah satu dari enam kategori. Tombol Pesan Sekarang langsung menuju menu.
- Pilih jenis, ukuran atau rasa, jumlah, dan Tambah. Tekan Tambah menu untuk memasukkan produk lain. Tekan tombol minus hingga nol untuk menghapus item.
- Pilih gerobak dan layanan. Alamat diperlukan untuk pengantaran. Masukkan nama dan nomor WhatsApp yang dapat dihubungi, lalu kirim.
- Server menghitung ulang subtotal dari menu, mencatat pesanan di SQLite, lalu mengembalikan nomor pesanan. Pengiriman ulang dengan ID dan isi yang sama akan menghasilkan nomor yang sama.
- Jalankan `node server.cjs --orders` di terminal kedua untuk melihat 100 pesanan terbaru. Waktu tersimpan dalam UTC. Data ada di `orders.sqlite`. Simpan file ini secara privat dan jangan masukkan ke folder publik.
- Pesanan pratinjau hanya masuk ke komputer ini. Gunakan data uji. Belum ada notifikasi WhatsApp, sinkronisasi stok, pembayaran, tarif ongkir, atau konfirmasi otomatis. Nomor pelanggan digunakan sebagai data kontak saja.

## Racik sendiri

Saat panel dibuka, botol menuang satu saus atau susu yang sudah dipilih. Pilih saus tambahan atau seret gambarnya ke makanan untuk melihat alirannya. Tombol **Tuang lagi** memutar ulang semua saus atau susu terpilih secara berurutan tanpa mengubah harga dan jumlah. Mode kurangi gerakan menampilkan hasil akhir secara langsung.

Pilih **Racik** pada kartu makanan. Ketuk pilihan atau seret gambarnya ke pratinjau. Ketuk lagi untuk melepas bahan opsional. **Rapatkan** dan **Pisahkan** mengubah jarak antarlapisan. **Ulangi** mengembalikan resep awal. Kebab memakai timun cincang. Gambar burger utama tanpa keju. Keju tersedia sebagai tambahan dan termasuk dalam paket Komplit.

Pilih **Selesai racik** untuk melipat kebab atau omelet, atau menutup burger dan roti. Atur jumlah dan isi catatan per racikan jika perlu. Pilih **Ubah racikan** untuk kembali ke pilihan bahan atau mengedit dari keranjang. Dua porsi dengan bahan dan catatan yang sama digabungkan. Catatan berbeda membuat baris terpisah. Catatan pesanan di keranjang berlaku untuk seluruh pesanan.

Harga tambahan menu gurih adalah Rp3.000 untuk keju, Rp2.000 untuk abon dan Rp4.000 untuk telur di atas daging kebab. Pilihan telur saja menggantikan daging tanpa tambahan. Harga Burger Telur Daging Abon dan paket Komplit sudah mencakup isian bawaan. Memilih keju atau kacang pada roti memakai tarif varian tersendiri. Coklat dan keju pada roti bakar diberi mentega otomatis.

Aturan bahan dan tarif di `menu.js` dipakai bersama oleh antarmuka dan server. Perbarui server setelah mengubah aturan harga. Dua lembar ilustrasi di `assets/racik.webp` dan `assets/olesan.webp` dibuat dengan ImageGen bawaan. Lihat `.studio/racik-prompts.md` untuk prompt dan `.studio/racik.cjs` untuk uji interaksi.

## Menu dan pengaturan

- Roti Bandung punya dua lapisan. **Single** berisi satu rasa dan **Mix** berisi dua rasa di satu lapisan. Lapisan bawah mengikuti pilihan atas sampai pelanggan memilih **Racik berbeda**. Lapisan bawah juga bisa Single atau Mix. Ketuk dua panah untuk menukar posisi. Harga Rp18.000 per roti menjadi Rp23.000 jika ada keju atau kacang, berapa pun lapisan yang memakainya. Roti Biasa dan Roti Bulat tetap punya pilihan terpisah.
- `stage.js` dan `stage.css` mengatur gambar, lintasan dan warna produk yang digunakan di video serta website. `motion.js` menghubungkannya dengan posisi gulir. Mode kurangi gerakan memakai tombol kategori tanpa transisi. Pada layar yang terlalu pendek, pengunjung bisa memilih makanan lewat tombol.
- `assets` berisi logo KS dari pemilik, ilustrasi produk AI dari proyek awal, serta font lokal dan lisensinya. Verifikasi kesesuaian ilustrasi dengan produk sebenarnya sebelum publikasi.
- `video/Kebab-Syabab.mp4` merupakan film 18 detik tanpa suara. `video/film.html` adalah komposisi untuk render. `video/storyboard.jpg` menampilkan cuplikan tiap detik. `Roti-Bakar-Mix.mp4` memperlihatkan animasi isian dua tingkat dan penukaran posisi pada simulasi layar HP.
- `HOST` dan `PORT` menentukan alamat server. `KS_DB` menentukan lokasi berkas SQLite. `KS_LIVE=1` hanya mengganti teks konfirmasi server untuk penggunaan operasional. Pengaturan tersebut tidak meneruskan pesanan ke gerobak.
- Sebelum dibuka untuk umum, siapkan hosting Node dengan HTTPS dan penyimpanan permanen, pembatasan permintaan, prosedur penanganan data pribadi, serta petugas yang memantau pesanan dan mengonfirmasi ongkir. Pastikan alamat gerobak dan jalur kontak resmi sudah tersedia. Hindari mengunggah seluruh folder proyek ke hosting statis.

## Periksa dan render ulang di Windows x64

Chrome dan Node.js digunakan untuk pengujian. Dari folder proyek jalankan `npm.cmd ci --prefix .studio --ignore-scripts`. Jalankan `node .studio/test.cjs` untuk menguji halaman dengan server sementara dan basis data di memori. Jalankan `node .studio/swipe.cjs` untuk menguji gestur keranjang dan pengiriman pesanan dengan data sementara. Perintah `node .studio/render.cjs --draft` membuat gambar pemeriksaan dan `node .studio/render.cjs` merender ulang MP4.

## Gerakan di halaman utama

Bahan pendamping melayang dalam siklus 2,5 hingga 5 detik. Animasi berhenti saat dialog dibuka atau gambar meninggalkan layar. Panjang gulir lima transisi diatur di styles.css melalui --length sebesar 320svh di desktop dan 300svh di HP. Jarak ini bisa dilewati dengan Pesan Sekarang.

## Navigasi dan gerakan produk

Logo, tautan navigasi, dan tombol keranjang berada dalam satu kapsul transparan. Pada layar selebar 900 piksel atau kurang, ikon menu membuka navigasi layar penuh. Keempat tautan muncul bergiliran dengan jeda 95 ms. Gambar makanan melayang di sekitar tautan dan animasi halaman di belakangnya dijeda. Ketuk tanda silang atau tekan Escape untuk menutup menu tanpa mengubah posisi gulir. Saat menu ditutup, tautan menghilang dari bawah ke atas dengan jeda 44 ms dan makanan terbang keluar layar. Latar dan warna navbar kembali bersamaan dalam 340 ms. Ketukan pada tautan segera membuka tujuan. Pada peramban yang mendukung View Transitions antarhalaman, teks dan makanan bergerak keluar di atas halaman yang masuk. Tautan Beranda dan Menu di halaman utama langsung menempatkan bagian tujuan di balik menu yang memudar. Mode kurangi gerakan melewati animasi buka dan tutup. Saat halaman diam, makanan utama melayang dalam siklus 5,4 detik dan ukuran bayangannya ikut berubah. Pilihan kategori berpindah langsung dalam 0,86 detik, termasuk ketika melompati beberapa menu. Pengaturan kurangi gerakan mematikan efek tersebut. Animasi ini diterapkan di website dan tidak mengubah MP4.

## Animasi bagian bawah

Kartu menu masuk bergiliran dan dapat diklik di seluruh permukaannya. Sorotan mengikuti kursor pada perangkat dengan penunjuk presisi. Ilustrasi gerobak dan judul muncul saat pertama masuk layar. Halaman Tentang Kami menjawab pertanyaan tentang pilihan Mix, waktu pengambilan, dan ongkir. Buka jawaban dengan klik atau tombol Enter. Pengaturan kurangi gerakan tetap tersedia melalui sistem operasi.

## Navbar dan animasi saat diam

Navbar transparan di bagian atas berubah menjadi cokelat gelap setelah digulir lebih dari 16 piksel. Saat kembali ke atas, navbar menjadi transparan lagi pada 4 piksel terakhir agar warnanya tidak berkedip. Penanda aktif dan tombol keranjang berubah dari merah ke kuning saat latar gelap. Penanda mengikuti bagian aktif, kursor, dan fokus keyboard. Tombol keranjang dapat diakses di seluruh halaman. Tautan ke menu melewati sisa animasi makanan di beranda.

Perpindahan antarhalaman memakai View Transitions selama 360 ms dengan navbar terpisah dari konten. Jika peramban tidak mendukungnya, konten baru muncul dengan animasi masuk singkat. Pengaturan kurangi gerakan menonaktifkan kedua efek ini.

Footer memuat pintasan ke menu, gerobak, dan kontak. WhatsApp dan Instagram mengarah ke akun yang diberikan. TikTok menggunakan pencarian Kebab Syabab Meulaboh sampai akun resmi tersedia. Tautan dapat diperbarui di `site.js`. Kredit © 2026 di bawah nama Kebab Syabab membuka [Paham Digital Agency](https://pahamdigital.online/) di tab baru.

Gambar menu melayang dengan siklus 5,1–6,2 detik. Kedua gerobak bergerak perlahan bergantian setiap 5,8 detik. Animasi ini dijeda saat berada di luar layar atau saat dialog terbuka. Mode kurangi gerakan menonaktifkan animasi otomatis.

## Animasi dapur

Setelah memilih **Selesai racik**, pelanggan bisa mengatur jumlah dan menulis catatan sambil melihat animasi. Roti Bandung dan Roti Biasa dipanggang, dibalik hingga kecokelatan, lalu dipotong menjadi empat bagian. Burger dirakit dari atas dengan bahan pilihan, mengikuti urutan video gerobak. Roti Bulat memakai roti burger wijen berisi selai atau cokelat dan ditutup utuh. Pilihan keju dan kacang tetap tersedia sesuai daftar harga.

Jika **Tambah ke keranjang** ditekan saat animasi masih berjalan, makanan terbang setelah animasi selesai. Mode kurangi gerakan langsung menampilkan hasilnya. Lihat cuplikan layar HP di `Dapur-Syabab.mp4`. Jalankan `node .studio/cook-preview.cjs` untuk merekam ulang. Gunakan `node .studio/cook-preview.cjs --mix` untuk video khusus Roti Bandung.

## Animasi tambah ke keranjang

Setelah memilih **Tambah ke keranjang**, gambar berangkat dari posisi terakhir di pratinjau racikan menuju ikon tas. Angka memantul ketika gambar tiba, kemudian ringkasan keranjang terbuka. Ketukan lain atau perubahan ukuran layar dapat menghentikan penerbangan tanpa menghapus pesanan. Dengan pengaturan kurangi gerakan, keranjang langsung terbuka.

## Membuka dan menutup keranjang

Pada lebar layar hingga 900 piksel, keranjang muncul dari bawah. Ketika ikon keranjang diketuk saat navigasi layar penuh terbuka, menu memudar, latar meredup dan panel naik bersamaan selama 380 ms. Jika keranjang dibuka dari navigasi HP, menutupnya akan mengembalikan menu saat panel bergerak turun. Keranjang yang dibuka langsung kembali ke halaman semula. Pilih Menu dan Tambah menu tetap menuju daftar makanan. Geser turun dari pegangan atau judul untuk menutupnya. Jika daftar sudah di posisi paling atas, geser turun dari area daftar juga bisa menutupnya. Tarikan pendek akan mengembalikan panel. Keranjang tetap terbuka selama pengiriman pesanan. Di desktop, keranjang muncul dan menghilang di tengah layar. Tombol silang, ketukan di luar panel, dan Escape juga dapat menutup keranjang.

