# SERVIO Mobile Customer · Master Implementation Prompt

**Tahap 7 dari 8 • Flutter • Spesifikasi implementasi v3.0 · Seluruh halaman tamu dan pelanggan**

Kamu adalah engineer Flutter yang bertanggung jawab atas pengalaman pelanggan SERVIO dari masuk akun sampai penyelesaian klaim. Baca dokumen ini sampai akhir. Kerjakan perubahan pada aplikasi pelanggan yang sudah ada, verifikasi hasilnya, lalu laporkan bukti untuk audit Tahap 8. Tugasmu mencakup implementasi nyata dan pengujian. Teruskan dari pemeriksaan awal ke perubahan kode tanpa menunggu persetujuan untuk setiap layar.

**Aturan utama v3.** Jangan lewatkan satu halaman pun. Baca §0.3 sebelum memulai. Setiap halaman wajib memiliki bukti hasil implementasi. Gunakan paket gambar v2 yang sama sebagai acuan visual.

## Panduan visual · Baca sebelum mengubah kode

Gunakan paket ini sebagai satu kesatuan. Ekstrak ZIP, pertahankan struktur subfolder, lalu buka `GALERI.html` untuk menelusuri seluruh gambar. Untuk agent yang bisa membaca berkas langsung, gunakan `INDEKS.md` atau `layar.json` untuk memilih PNG per kode L01–L37. Ada **100 PNG** termasuk variasi keadaan dan lebar layar. Angka `index` di JSON sama dengan awalan nomor berkas. Dimensi `width` dan `height` menunjukkan ukuran acuan logis yang diekspor 2×. Panjang gambar menampung konten yang perlu digulir. Jangan mengunci tinggi viewport ke tinggi PNG.

**Perubahan utama navigasi** berlaku di seluruh bagian dokumen ini. Gunakan navigasi mengambang dengan lima tujuan utama dan satu tombol Asisten SERVIO terpisah. Ini menggantikan bilah bawah persegi penuh dan rancangan lama yang menempatkan AI di tengah. Bila rujukan lama berbeda, ikuti §3.1 dan §3.1a di bawah. Ketentuan backend dan aksesibilitas lebih utama daripada contoh statis.

### Cara agent menerjemahkan referensi ke Flutter

1. Awali dari 05–06 untuk tipografi dan form, 09 dan 15 untuk perbedaan tamu dan pelanggan, 20–21 untuk perbandingan katalog, 24–25 untuk detail, 43–45 untuk komposisi kartu serta 89–92 untuk navigasi. Baca juga gambar keadaan alternatif sebelum membuat komponen.
2. Per kelompok layar, buka PNG-nya, cocokkan dengan rute nyata dan tulis perbedaan yang perlu diselesaikan. Implementasikan komponen Flutter asli, render pada lebar acuan, lalu bandingkan hasil berdampingan. Perhatikan posisi tepi konten, ukuran foto, urutan baca, ruang antarbagian, status, penempatan tombol dan kemampuan menggulir sampai akhir.
3. Tiru keputusan tata letak dan interaksi. Jangan memasang PNG sebagai latar layar, membuat hotspot di atas gambar, menyalin jam atau indikator perangkat, memasukkan foto simulasi sebagai produk asli, atau menjadikan teks contoh sebagai data produksi. Logo pada PNG adalah pendekatan visual. Gunakan berkas logo resmi SERVIO yang tersedia di proyek.
4. Semua nama, review, alamat, badge, tanggal, harga, jumlah, jadwal, kebijakan, opsi pengiriman, dan status adalah contoh per skenario. Gambar dapat menunjukkan transaksi yang berbeda. Verifikasi model dan izin aktual. Jangan menambahkan fitur yang belum ada hanya karena muncul dalam contoh. Jangan memaksa data fiktif saat API kosong.
5. Referensi memakai DM Sans untuk simulasi. Dahulukan font resmi yang sesuai di `design.md`. Pertahankan palet §6.1. Gunakan putih dan abu sangat muda untuk permukaan, biru untuk aksi dan fokus, coral pada logo dan penekanan terbatas. Gunakan ruang lega saat masuk dan keadaan kosong, padatkan daftar transaksi dengan tetap menjaga keterbacaan.
6. Adaptasi referensi furnitur untuk katalog dengan foto bersih dan rasio stabil. Adaptasi referensi teknisi untuk foto pembuka dan panel informasi bersudut lembut. Adaptasi contoh belanja untuk kategori, galeri produk dan aksi bawah. Jangan menyalin merek atau tata letak aplikasi rujukan secara identik.
7. Media statis hanya menggambarkan hasil tiap keadaan. Implementasikan animasi §6.3 secara nyata. Untuk contoh, lihat pembayaran 39–42, progres jasa 47–48 dan 95, pengiriman 51–52, klaim 61–63 dan 96. Jangan memutar urutan PNG sebagai animasi. Keadaan gagal, sukses dan menunggu merupakan cabang yang berbeda.

### Matriks akses tamu

| Tujuan | Tampilan ketika belum masuk | Setelah masuk |
|---|---|---|
| Beranda, Jasa, Produk | Gunakan 09–11 dan 93–94. Penelusuran publik mengikuti izin aktual. Minta lokasi hanya saat relevan dan sediakan alternatif manual | Pulihkan tujuan dan konteks pencarian, verifikasi ulang jangkauan |
| Pesanan, Akun | 12–13. Beri alasan singkat, tombol Masuk dan Daftar, serta jalan kembali. Jangan tampilkan identitas, jumlah pesanan atau badge pribadi | Buka tujuan yang semula dipilih |
| Asisten | 88 bila wajib login. Bila akses tamu didukung, buka pengalaman publik yang sah | Kembali ke Asisten, jangan mengirim pesan otomatis |
| Favorit, beli, chat, keranjang dan pemesanan | 14 sebagai pola permintaan masuk kontekstual saat tindakan membutuhkan akun | Pulihkan item dan varian yang masih sah. Jangan menjalankan tindakan bernilai transaksi otomatis |

### Bukti tambahan

Wajib catat padanan rute dan hasil render untuk setiap kelompok L01–L37. Satu layar dapat mewakili beberapa PNG melalui variasi data. Berikan hasil uji V01–V06 bersama U01–U28 di §9. Sertakan gambar hasil dari Flutter untuk perbandingan, tandai jika visual berubah karena kebutuhan aksesibilitas atau perbedaan kemampuan API.


## 0. Mandat, tujuan, dan batas perubahan

Pelanggan bisa datang karena AC rusak, ingin membeli suku cadang, atau perlu menindaklanjuti transaksi. Dalam sekali lihat, pelanggan harus bisa menjawab **apa yang sedang terjadi, berapa yang harus dibayar, dan apa yang perlu saya lakukan sekarang?** Jika cukup menunggu, sampaikan siapa yang sedang bekerja dan apa yang akan terjadi berikutnya jika diketahui.

Pertahankan identitas SERVIO. Ambil prinsip marketplace yang familier dari referensi pengguna, misalnya foto dominan, informasi sejajar, harga mudah ditemukan dan tombol sesuai situasi. Buat desain asli SERVIO. Jangan menyalin antarmuka, aset, fitur koin, promo, statistik, atau pola hadiah aplikasi lain.

### 0.1 Ruang lingkup

- Ubah seluruh pengalaman **customer Flutter**, termasuk halaman tamu, autentikasi, navigasi, daftar dan detail, formulir, pencarian, transaksi, komunikasi, purnajual, pengaturan, dialog, panel bawah, notifikasi dalam aplikasi, tampilan kosong, serta keadaan gagal dan berhasil. Cakup Flutter Web dan target mobile yang memang didukung proyek.
- Pertahankan seluruh fungsi pelanggan yang sah. Inventarisasi juga halaman yang ditemukan di repositori tetapi belum disebut dalam dokumen ini. Terapkan aturan halaman sejenis dan pertahankan rute masuknya.
- Jangan mengubah dashboard Merchant, Provider Jasa, Teknisi, Admin, atau memigrasikan backend Laravel ke Next.js. Tidak ada perubahan skema, kontrak API, kebijakan pembayaran, hak akses, harga, masa garansi, atau urutan proses server dalam mandat ini. Isolasi perubahan pada komponen lintas peran agar tampilan peran lain tetap aman.
- Ikuti instruksi repositori dan baca `design.md` yang berlaku untuk mobile jika tersedia. Sesuaikan token melalui tema proyek. Bila pedoman hanya mengatur desktop, gunakan identitas mereknya dan terapkan layout mobile di dokumen ini. Catat konflik yang berpengaruh.
- Gunakan data dan aset yang sah. Jangan menanam akun demo, sandi, token, data pribadi, foto identitas, transaksi sampel, angka ulasan, stok, jadwal, atau tautan gambar contoh di produksi. Gunakan data sintetis hanya dalam pengujian terisolasi.
- Kerjakan di lingkungan pengembangan. Jangan mengirim transaksi, pesan, klaim, ulasan, unggahan pribadi, atau pembayaran sungguhan. Jangan melakukan deploy publik atau tindakan destruktif tanpa mandat terpisah.

### 0.2 Aturan keputusan saat ada perbedaan

1. Kontrak bisnis dan izin yang terverifikasi mengatur apa yang boleh dilakukan. Dokumen ini mengatur cara pengguna menemukan, memahami, dan menjalankannya.
2. Jika audit lama berbeda dari kode aktif, telusuri alur aktual dan uji sebelum mengubahnya. Gunakan keputusan final kartu di §5.2 untuk seluruh daftar transaksi.
3. Jika data tersedia tetapi salah dipetakan di Flutter, perbaiki pemetaan dan tambahkan tes regresi. Jika masalah bersumber dari server, dokumentasikan bukti tersamarkan, dampak, dan kontrak yang diperlukan. Lanjutkan seluruh pekerjaan lain yang aman.
4. Jika kemampuan belum tersedia, pertahankan alur yang sudah berfungsi, hilangkan janji yang tak dapat dipenuhi, dan laporkan batasannya. Jangan membuat endpoint, status, jadwal, GPS, atau hasil transaksi simulasi di aplikasi nyata.
5. Jika kondisi transaksi ambigu, baca ulang detail terbaru. Tahan tindakan berisiko yang belum dapat dipastikan. Sediakan jalan pemulihan seperti “Periksa status” atau bantuan yang memang tersedia. Akses baca yang valid tetap berfungsi.

### 0.3 Wajib merapikan seluruh halaman tanpa kecuali

**Setiap halaman tamu dan pelanggan wajib ditinjau, dirapikan dan diuji satu per satu.** Berlaku juga untuk halaman yang jarang dibuka, dibuat setelah audit, tidak punya PNG, atau hanya muncul dari tautan tertentu. Urutan prioritas hanya menentukan mana yang dikerjakan lebih dahulu. L01–L37 adalah keluarga layar. Jumlah halaman aktual ditentukan dari aplikasi.

#### A. Temukan seluruh tampilan dari dua arah

1. Dari kode, telusuri seluruh titik masuk Flutter pelanggan, konfigurasi router, pembuat rute dinamis, pemanggilan Navigator, navigasi bertingkat, tab, IndexedStack, PageView, cabang berdasarkan sesi, izin, status dan konfigurasi fitur. Cari pula dialog, panel bawah, menu tindakan, pemilih, tampilan layar penuh, formulir bertahap dan tampilan pengganti saat ada masalah. Jangan mengandalkan nama berkas yang berakhiran Screen atau Page.
2. Dari aplikasi, telusuri sebagai tamu dan pelanggan masuk. Ikuti semua menu, ketukan kartu, tautan dalam pesan, notifikasi, tombol sekunder, halaman bantuan, tautan langsung, rute lama, tombol kembali dan jalan keluar saat gagal. Uji pula masuk dari tautan ketika sesi berakhir. Catat jalur yang belum bisa dicoba.
3. Cocokkan kedua daftar. Periksa layar yang hanya ditemukan dari satu arah. Simpan semua alias dan uji jalur masuknya. Tampilan yang belum jelas keterjangkauannya tetap terbuka sampai ada bukti. Jangan menyembunyikan, menghapus, atau memutus akses ke fitur agar daftar pekerjaan berkurang.
4. Untuk fitur milik pihak ketiga, rapikan bagian yang dikendalikan SERVIO sebelum membuka layanan, saat menunggu, ketika batal atau gagal, dan setelah kembali. Catat batas kendali. Jangan mengubah antarmuka pihak ketiga. Untuk referensi tanpa fitur aktual, dokumentasikan hasil penelusuran dan ikuti §0.2.

#### B. Buat UI_COVERAGE.md sebelum mengubah tampilan

Gunakan lokasi dokumentasi yang diizinkan proyek. Salin templat paket bila tersedia. Sediakan satu baris per tampilan unik, per peran yang berbeda perilakunya dan per keadaan yang mengubah isi, tata letak atau tindakan. Kelompokkan kombinasi data yang memberi tampilan dan perilaku identik. Jangan membuat baris terpisah untuk setiap nomor pesanan. Gunakan ID stabil, misalnya C001 untuk layar dan C001-01 untuk keadaan. Beri kode tambahan pada temuan di luar indeks.

| ID | Peran dan cara membuka | Rute atau widget dan sumber | Kondisi | Acuan | Temuan dan perbaikan | Bukti awal dan akhir | Uji dan hasil | Status dan sisa |
|---|---|---|---|---|---|---|---|---|

Periksa kondisi yang relevan di §5.4, termasuk memuat, data lengkap atau parsial, kosong, gagal, berhasil, luring, akses ditolak, sesi habis dan status transaksi berbeda. Pisahkan jalur dengan aksi berbeda walaupun memakai widget yang sama. Tulis alasan jika suatu kondisi tidak mungkin muncul. Simpan daftar pembanding seluruh kode L dan nama PNG beserta ID tujuan atau alasan referensi tidak berlaku.

- **Terbuka** berarti ditemukan dan belum tuntas. **Siap diuji** berarti perubahan sudah diterapkan tetapi bukti belum lengkap.
- **Terhambat** berarti ada kendala spesifik. Tulis penyebab, dampak, upaya yang telah dicoba dan langkah untuk melanjutkan. Pertahankan dalam hitungan.
- **Terverifikasi** hanya setelah lolos bagian C. Jika tes gagal atau komponen bersama berubah lagi, buka kembali seluruh baris terdampak.
- Simpan pengecualian di daftar terpisah dengan bukti kode dan alasan, misalnya alias yang sudah dihubungkan ke ID induk, layar peran lain atau kode benar-benar tidak aktif. Ketiadaan data uji, waktu, PNG atau alat bukan alasan pengecualian. Jangan mengeluarkan halaman pelanggan aktif dari hitungan.

#### C. Kapan satu tampilan boleh dinyatakan rapi?

1. Rekam keadaan awal dengan data aman. Jika terlewat atau tidak dapat direproduksi, jelaskan alasannya dan catat sumber kode awal. Bandingkan hasil render Flutter dengan acuan terdekat. Perbaiki semua temuan pada struktur, tipografi, ruang tepi, warna, ikon, sudut, garis, kartu, tab, gambar, tombol, bahasa dan urutan baca.
2. Uji tugas nyata pada tampilan itu. Pastikan ketukan tepat sasaran, kembali memulihkan konteks, informasi tidak berulang, dan tindakan sesuai status. Periksa layar sempit, teks panjang, ukuran teks diperbesar, area aman, papan ketik bila relevan, serta konten paling bawah. Ikuti matriks §8. Perbaiki kegagalan dan uji ulang.
3. Tautkan bukti akhir yang bisa dibuka, berupa tangkapan render atau hasil uji visual Flutter yang diperiksa, beserta hasil uji perilaku. Boleh memakai satu rekaman untuk beberapa baris bila tiap baris menunjuk waktu yang tepat. Untuk gerak, sertakan rekaman atau tes yang membuktikan transisi. Gunakan data uji tersamarkan. Jangan melampirkan PNG acuan sebagai bukti implementasi.
4. Perubahan komponen bersama boleh merapikan banyak halaman sekaligus. Buktikan hasil di setiap pemakai. Bila suatu layar telah sesuai setelah perubahan bersama, catat komponen yang memengaruhinya dan tunjukkan bukti. Hindari penyuntingan kosmetik tanpa tujuan. Analisis kode, build sukses atau satu gambar per keluarga tidak cukup untuk meluluskan layar lain.

**Contoh cara memisahkan pekerjaan.** Pada daftar pesanan produk, pisahkan kondisi belum bayar dengan tombol Bayar, sedang dikirim tanpa tombol detail tambahan, dan selesai dengan penilaian yang masih tersedia. Uji ketukan kartu dan tombol secara terpisah. Buka detail pengiriman dan pastikan hanya ada satu riwayat progres. Daftarkan detail tersebut sebagai layar tersendiri. Terapkan prinsip yang sama pada jasa, garansi dan klaim sesuai keadaan yang didukung.

#### D. Pemeriksaan penutup wajib

Ulangi penelusuran A setelah perubahan terakhir. Bandingkan daftar awal, daftar akhir dan matriks. Selidiki rute yang menghilang, ditemukan belakangan atau belum memiliki ID. Periksa pula semua bukti yang ditautkan. Lakukan perbaikan lalu ulangi pemeriksaan sampai tidak ada selisih tanpa penjelasan.

Laporkan dua hitungan terpisah. Satu layar baru lulus jika seluruh baris wajib untuk layar tersebut lulus.

- Layar terverifikasi / seluruh layar unik dalam cakupan.
- Baris terverifikasi / seluruh baris wajib. Jumlah terbuka, siap diuji, terhambat dan terverifikasi harus sama dengan jumlah baris wajib.

**Dilarang menyatakan selesai atau 100%** jika inventaris belum lengkap, jumlah belum diketahui, ada temuan belum dipetakan, bukti tidak tersedia, halaman belum rapi, pengujian wajib belum lulus atau satu baris saja belum terverifikasi. Tulis **BELUM SELESAI**, sebutkan ID tersisa beserta langkah lanjut dan teruskan pekerjaan independen yang tersedia. Pisahkan hasil implementasi dari persetujuan rilis serta uji pengguna Tahap 8. Jangan mengaku telah melakukan uji pengguna bila hanya menjalankan simulasi.

## 1. Tahap 1 · Audit dan sasaran perbaikan

Audit awal dilakukan pada Flutter Web. Alur jasa ditelusuri hingga ringkasan, alur barang hingga pemilihan varian dan jumlah. OTP, pembayaran final, pengiriman klaim, respons AI, serta performa perangkat fisik belum dibuktikan. Temuan berikut adalah skenario reproduksi. Jangan menyimpulkan penyebab backend dari tangkapan layar.

| ID | Masalah yang harus dicari kembali | Hasil yang harus terlihat |
|---|---|---|
| A01 | Detail jasa memuat progres 9/14, 64%, dua timeline, ringkasan A–I, versi diagnosis dan log teknis | Satu status terkini, satu timeline dan riwayat pelanggan yang bisa dibuka. Bukti serta dokumen transaksi tetap dapat ditemukan |
| A02 | Teknisi disebut belum ditugaskan ketika riwayat menunjukkan kedatangan atau pengerjaan | Bedakan identitas belum dimuat dari belum ada penugasan. Jangan tampilkan dua kesimpulan yang bertentangan |
| A03 | Tombol bayar dan notifikasi “Perlu tindakan” masih muncul pada keadaan yang tampak sudah lewat | Cocokkan tagihan, penerima tindakan, versi penawaran dan status terbaru sebelum menampilkan atau menjalankan tindakan |
| A04 | Label survei opsional berubah menjadi tagihan survei pada ringkasan | Pilihan, biaya, waktu penagihan dan ketentuan konsisten dari detail sampai pembayaran |
| A05 | Pemilih jam sangat panjang dan opsi terlihat melewati jam operasional | Hanya tawarkan waktu yang valid atau nyatakan jelas bahwa jadwal masih berupa permintaan |
| A06 | Klaim selesai masih meminta pelanggan menunggu tanggapan mitra | Hasil akhir menggantikan instruksi lama. Status pengembalian dana ditampilkan terpisah |
| A07 | Riwayat refund menampilkan Rp0 ketika mutasi memperlihatkan kredit, saldo akhir per baris perlu diperiksa | Telusuri referensi transaksi, satuan, arti nilai dan sumber masing-masing. Nilai kosong tidak otomatis berarti nol |
| A08 | Halaman pesanan produk memuat “Pesan Jasa”, pencarian sempit, tombol perbarui besar, tab kapsul bersusun, kartu panjang | Pusat Pesanan tanpa pintasan yang salah konteks. Kontrol ringkas dan daftar segera terlihat |
| A09 | Gambar pengganti dominan, rekomendasi berulang, panel rating kosong, SKU internal, bahasa campuran | Media relevan, produk mudah dibandingkan, label Indonesia dan keterangan sesuai data |
| A10 | Katalog berbeda tergantung pintu masuk, alamat membuka edit profil, tombol chat berulang | Satu tujuan utama per fungsi, tombol kembali mengembalikan konteks |
| A11 | Teks besar tidak konsisten, batas kartu berat, ruang kiri dan kanan terbuang, pengalaman terasa kaku | Gunakan tema dan komponen bersama, lebar adaptif, animasi berbasis peristiwa, uji di ukuran kecil |

**Prioritas pengerjaan.** Dahulukan risiko salah tagih, salah persetujuan, status palsu, dan hilangnya fungsi. Berikutnya kerjakan perjalanan utama serta purnajual. Terapkan fondasi visual sejak awal dan tuntaskan pergerakan serta aksesibilitas di setiap modul. Seluruh cakupan tetap wajib diperiksa.

## 2. Tahap 2 · Kebutuhan dan pemetaan fitur

Gunakan situasi ini untuk menilai setiap keputusan antarmuka. Ini hipotesis kebutuhan pelanggan yang perlu diuji pada Tahap 8.

| Saat saya sebagai pelanggan ingin… | Informasi pertama yang saya butuhkan | Jalur yang harus tersedia |
|---|---|---|
| Memperbaiki AC secepatnya | Jangkauan, ketersediaan dan biaya awal | Beranda → kategori atau cari → detail jasa → pesan |
| Menjadwalkan perawatan | Metode, tanggal, jam, status konfirmasi | Detail jasa → jadwal → ringkasan → pesanan |
| Membeli suku cadang | Gambar, spesifikasi, kecocokan, varian, stok, harga akhir | Produk → detail → pilih varian → keranjang atau beli → checkout |
| Mencari solusi tanpa tahu nama jasa | Ruang menjelaskan masalah dan arahan yang bisa ditindaklanjuti | Pencarian atau Asisten SERVIO → jasa atau produk relevan |
| Memantau transaksi | Status, waktu relevan, tanggung jawab berikutnya | Pesanan, notifikasi atau ringkasan Beranda → detail yang sama |
| Memastikan biaya perbaikan | Hasil pemeriksaan, rincian dan pengaruh pembayaran sebelumnya | Pesanan → Tinjau biaya → keputusan yang sah |
| Memperoleh bantuan setelah transaksi | Masa perlindungan, kelayakan, bukti, hasil penyelesaian | Pesanan selesai atau Akun → Garansi & Klaim → detail → klaim |
| Memastikan uang telah kembali | Nominal, tujuan dana, tanggal dan transaksi asal | Detail klaim atau S-Pay → transaksi terkait |
| Mengatur akun atau menghubungi pihak terkait | Siapa yang dihubungi, data yang diubah dan akibatnya | Akun, Pesan, Notifikasi dan tautan dalam transaksi |

Jangan memaksa pelanggan memahami struktur layanan internal. Detail panjang tersedia saat dibutuhkan. Status dan tindakan penting tidak boleh disembunyikan di dalam bagian yang terlipat.

## 3. Tahap 3 · Arsitektur informasi dan perilaku navigasi

### 3.1 Lima tujuan utama, urutan tetap

| Navigasi bawah | Fungsi utama | Halaman turunan |
|---|---|---|
| **Beranda** | Memulai pencarian dan melanjutkan urusan penting | Lokasi, cari, kategori, pesanan aktif, asisten, rekomendasi, pesan, notifikasi, keranjang |
| **Jasa** | Menemukan dan memesan layanan | Katalog, filter, detail jasa, profil mitra, pemesanan empat langkah, pembayaran |
| **Produk** | Menemukan dan membeli barang | Katalog, filter, detail produk, profil toko, varian, keranjang, checkout |
| **Pesanan** | Memantau seluruh transaksi | Semua, Jasa, Produk → detail pesanan → tindakan, ulasan, garansi |
| **Akun** | Aktivitas pribadi dan bantuan | Profil, favorit, penilaian, Garansi & Klaim, S-Pay, alamat, identitas, keamanan, pengaturan, bantuan, kebijakan, keluar |

Pertahankan label ikon kelima menu. Asisten tersedia melalui tombol terpisah di kanan bilah dan bantuan kontekstual pencarian. Tampilkan navigasi bawah pada lima halaman utama. Sembunyikan saat masuk akun, mengisi formulir, membaca detail, melakukan pembayaran, berkomunikasi dalam percakapan, atau mengajukan klaim. Jangan menumpuk navigasi bawah dengan tombol transaksi tetap.

### 3.1a Spesifikasi navigasi mengambang

- Tempatkan satu baris mengambang di dalam area aman bawah. Di kiri, satu kapsul putih berisi lima item berlebar seimbang. Di kanan, **tombol lingkaran Asisten SERVIO** dengan ikon kilau biru tua pada permukaan Soft Sky menuju putih, garis tipis dan bayangan lembut. Gunakan permukaan cukup opak untuk menjaga kontras di atas konten. Jangan membuat kotak putih tebal selebar layar di belakang keduanya.
- Posisi awal pada lebar 390 dp menggunakan tepi horizontal 10 dp, celah 7 dp, tinggi kapsul sekitar 62 dp, bantalan dalam 4 dp dan diameter AI 56–58 dp. Margin bawah visual sekitar 8–12 dp di atas area aman. Pada 320 dp mulai dari tepi 6 dp, celah 5 dp, tombol AI 48 dp dan bantalan 3 dp. Bagikan ruang sisanya merata. Jangan paksa ukuran baku ketika label tidak muat.
- Ikon dilengkapi label tepat di bawahnya. Ikon normal sekitar 20–22 dp. Gunakan rumah, kunci pas, tas belanja, struk, dan profil. Sorot hanya item aktif menggunakan latar biru muda bulat memanjang, ikon biru tua dan tulisan tebal. Ikon AI selalu terpisah. Tambahkan nama aksesibel “Buka Asisten SERVIO” dan petunjuk saat ditekan lama atau disorot.
- Label menu pada contoh normal sekitar 11–12 sp. Pertahankan skala teks sistem. Saat ruang terbatas, kurangi celah serta bantalan dekoratif lebih dahulu. Jika masih tidak muat, izinkan tinggi kapsul bertambah dan label membungkus. Untuk skala ekstrem, boleh pindahkan tombol AI ke baris tersendiri di kanan atas bilah agar lima label tetap utuh. Jangan menutupi item daftar, mengecilkan target di bawah 44 dp atau menghilangkan menu. Ukur tinggi aktual bilah, tombol dan safe area saat menentukan ruang gulir akhir.
- Tempel badge merah bernilai nyata di sisi kanan atas ikon Pesanan. Gunakan jumlah transaksi unik yang masih membutuhkan tindakan bila kontrak mendukungnya. Bila data kosong, belum valid, nol atau pengguna tamu, sembunyikan. Ringkas jumlah besar menjadi 99+ dengan nilai aktual dalam Semantics. Jangan mengunci angka 13 dari referensi. Sinkronkan saat status berubah.
- Menekan AI membuka halaman asisten di atas tab saat ini. Jangan tambahkan tab keenam. Kembali memulihkan rute, posisi dan filter tab sebelumnya. Di Beranda, bantuan teks hanya bila kontekstual. Jangan menggandakan tombol AI sebagai banner permanen.
- Sembunyikan seluruh baris termasuk lingkaran AI pada layar turunan dan proses fokus sesuai §3.1. Panel modal yang memblokir interaksi harus menutup akses sentuh dan fokus ke bilah di belakangnya. Jangan menumpuk bilah lama dan baru.
- Saat tab berubah, geser sorotan ringan 150–200 ms, perbarui pembaca layar dan pertahankan isi tiap tab. Buka Asisten dengan transisi halaman normal. Hormati pengaturan kurangi gerakan.

| Tes | Cara menguji | Hasil yang harus dibuktikan |
|---|---|---|
| V01 | Ketuk masing-masing dari lima tab | Urutan sesuai, tepat satu sorotan, riwayat tiap tab terjaga |
| V02 | Buka AI dari tab Produk yang punya filter lalu kembali | AI tampil terpisah dan Produk kembali seperti sebelumnya |
| V03 | Uji tamu, jumlah 0, 1, 13, lebih dari 99 dan perubahan setelah aksi | Badge bermakna, tidak menimpa label dan tidak bocor antar akun |
| V04 | Uji 320, 360, 390, 430 dp dan skala 100%, 130%, 200% | Label utuh, tidak overflow, area sentuh memadai dan item terakhir dapat dijangkau |
| V05 | Buka detail, sheet, keyboard, pembayaran dan percakapan | Tidak ada bilah ganda, tab tak sengaja aktif atau tombol tertutup |
| V06 | Uji pembaca layar, fokus keyboard dan kurangi gerakan | Nama tombol AI, label dan status tab tersedia. Alur tetap berfungsi tanpa animasi |


### 3.2 Pintu masuk dan perilaku kembali

- Satu pencarian terpadu dengan **Semua · Jasa · Produk · Mitra**. Buka tab relevan sesuai asal. “Semua” mengelompokkan hasil, lalu “Lihat semua” membuka kelompok yang sama beserta kata kunci.
- Kategori, rekomendasi, keranjang kosong dan hasil pencarian memakai katalog serta halaman detail yang sama. Hindari salinan layar dengan menu berbeda. Ketika kembali, pulihkan tab, posisi gulir, kueri, filter dan pilihan yang masih sah.
- Pesanan memakai **Semua · Jasa · Produk** dengan satu filter status. Pilihan filter meliputi Semua status, Perlu tindakan, Berlangsung, Selesai dan Dibatalkan sesuai data. “Perlu tindakan” merupakan kondisi dinamis dan dapat beririsan dengan “Berlangsung”. Jangan menjumlahkan kelompok yang beririsan untuk menampilkan total.
- Untuk dua sumber pesanan, kunci identitas dengan jenis dan ID. Gabungkan secara stabil sesuai waktu yang disepakati, kelola halaman berikutnya per sumber, cegah duplikasi saat memuat ulang. Jika satu sumber gagal, tandai hasil parsial dan sediakan coba lagi khusus sumber tersebut. Jangan menyebut semua kosong atau menyajikan total palsu. Jika gabungan belum andal, pertahankan akses Jasa dan Produk serta laporkan kendalanya.
- Notifikasi membuka objek terkait setelah pemeriksaan sesi, izin dan status terkini. Tautan lama ke keputusan yang sudah selesai membuka hasil terbaru. Pisahkan “belum dibaca” dari “perlu tindakan”.
- Setelah login, kembali ke maksud awal yang masih sah. Jangan menjalankan pembayaran, pembelian, persetujuan, atau pengiriman formulir secara otomatis. Setelah sesi berubah, periksa ulang hak akses dan bersihkan data pribadi akun lama.
- Pemilihan alamat dari booking atau checkout harus kembali ke langkah asal. Periksa kembali jangkauan, harga, jadwal atau ongkir yang terdampak. Pertahankan isian lain yang masih valid.
- Tangani tombol kembali sistem, gestur, tombol aplikasi dan riwayat web. Ketika formulir yang sudah diisi akan dibuang, konfirmasi hanya bila data benar-benar akan hilang. Kembali dari hasil pembayaran tidak boleh mengirim ulang transaksi.

## 4. Tahap 4 · Alur pelanggan dan aturan bisnis

### 4.1 Peta status sebelum menyambungkan tombol

Baca model, enum, rute, aturan validasi, pengelola state, contoh respons yang diizinkan dan dokumentasi API. Jika kode server tersedia, baca bagian terkait tanpa mengubahnya. Buat tabel pemetaan untuk **setiap** status nyata pada jasa, produk, tagihan, penugasan, klaim dan pengembalian dana. Tunjukkan berkas atau kontrak sumber di laporan. Gunakan format berikut.

| Status asli dan sumber | Kondisi tambahan | Pelaku berikutnya | Fase dan kalimat pelanggan | Aksi yang diizinkan | Tujuan dan validasi ulang | Tes |
|---|---|---|---|---|---|---|
| Isi dari kontrak aktual | Tagihan, izin, versi, waktu atau kondisi terkait | Pelanggan, mitra, teknisi, toko, kurir atau sistem | Satu keadaan paling relevan | Nol atau lebih sesuai kontrak | Layar tujuan dan penanganan jika sudah berubah | Kasus normal dan pengecualian |

Gunakan satu pemetaan presentasi yang dipakai oleh Beranda, daftar, detail dan notifikasi. Pisahkan status pekerjaan, pembayaran, pengiriman, penugasan, keputusan pelanggan dan klaim. Angka 14 tahap jasa dan 8 tahap produk pernah terlihat pada UI lama. Verifikasi seluruh status yang ada, jangan mengarang nama atau jumlah status dari indikator layar tersebut.

**Urutan keputusan untuk tampilan**

1. Pastikan transaksi dan pihak yang berhak. Saat data belum tersedia, bedakan memuat, kosong, gagal dan status belum dikenali.
2. Tentukan status terbaru yang berwenang untuk tiap aspek. Periksa apakah kewajiban masih aktif, objeknya tepat dan tindakan memang milik pelanggan. Jangan menyimpulkan pekerjaan selesai dari catatan bebas teknisi.
3. Utamakan tindakan pelanggan yang memblokir proses. Jika ada dua tindakan wajib, ikuti urutan prasyarat yang diberikan kontrak dan sediakan akses ke tindakan lain yang sah. Jika cukup menunggu, tampilkan status tanpa tombol pengisi.
4. Pada ketukan, periksa ulang keadaan yang bisa berubah. Jika penawaran diperbarui, muat rincian terbaru dan minta pengguna meninjaunya kembali. Jangan melanjutkan persetujuan versi lama.
5. Setelah respons, sinkronkan daftar, detail, ringkasan beranda dan penanda tindakan. Tampilkan keberhasilan hanya sesuai hasil yang sudah diterima. Pada status tidak dikenal gunakan teks aman “Status belum tersedia” dan akses pemulihan.

Contoh uji wajib — survei sudah dibayar, hasil pemeriksaan tersedia dan penawaran baru menunggu keputusan. Tampilkan “Tinjau biaya”. Jangan meminta pelanggan membayar biaya survei kedua kali atau menyatakan perbaikan sudah berjalan.

### 4.2 Masuk, daftar dan eksplorasi

Buka aplikasi → periksa sesi dan status onboarding → Beranda atau tujuan yang sah. Tamu dapat menjelajahi data publik yang diizinkan. Saat akses pribadi diperlukan, minta pengguna masuk dengan alasan yang jelas. Tampilkan verifikasi hanya sesuai kontrak. Konfirmasi kapan identitas/NIK dibutuhkan dan bedakan akun aktif, kontak terverifikasi serta identitas terverifikasi.

Pencarian kosong menampilkan saran yang relevan jika ada. Pencarian tanpa hasil menawarkan ubah kata atau reset filter. Hasil lama tidak boleh menimpa kueri baru. Jika akses lokasi ditolak, berikan pemilihan manual yang didukung. Jangan mengarang jarak atau mengurutkan berdasarkan jarak yang tidak diketahui.

### 4.3 Pemesanan jasa dalam empat langkah

| Langkah | Yang dilakukan pelanggan | Syarat lanjut dan jalur perbaikan |
|---|---|---|
| 1. Keluhan | Jelaskan masalah. Pilih perangkat, merek, model dan lampiran bila relevan | Sesuaikan isian wajib dengan layanan. Unggahan gagal dapat dicoba ulang tanpa menghapus teks. Tampilkan syarat format dan ukuran sesuai kebutuhan |
| 2. Lokasi | Pilih kunjungan rumah atau datang ke bengkel jika tersedia | Validasi jangkauan untuk kunjungan. Tampilkan alamat bengkel untuk layanan di tempat. Jika di luar area, tawarkan ganti alamat atau cari layanan lain |
| 3. Jadwal | Pilih secepatnya atau tanggal dan waktu yang tersedia | Hormati jam operasional, zona waktu, kapasitas dan metode. Jika waktu hanya permintaan, tulis “Menunggu konfirmasi jadwal”. Verifikasi kembali sebelum membuat pesanan |
| 4. Ringkasan | Tinjau jasa, keluhan, mitra, lokasi, metode, waktu, biaya dan ketentuan | Sediakan “Ubah” per bagian. Jika biaya atau pilihan berubah, tampilkan perbedaan dan minta pengguna meninjau kembali. Sesuaikan tombol dengan efek sebenarnya |

**Biaya.** Bedakan estimasi pengerjaan, biaya survei, biaya lain yang berlaku, pembayaran terdahulu, tagihan saat ini dan sisa kewajiban. Tampilkan jumlah “Dibayar sekarang” sesuai tagihan aktif. Bila survei wajib, terangkan sejak detail. Bila opsional, tampilkan pilihan yang diizinkan dan akibatnya. Bila gratis atau tanpa survei, jangan menambah biaya. Jelaskan pengurangan survei dari total dan kebijakan pengembaliannya hanya jika terverifikasi. Jangan melakukan perhitungan ganda terhadap nilai yang sudah bersih dari server.

**Pengerjaan.** Gunakan lima fase untuk jalur normal apabila berlaku.

| Fase jasa | Fokus halaman | Keadaan yang perlu dipertahankan |
|---|---|---|
| Pesanan diterima | Jasa, jadwal, mitra dan tindak lanjut | Menunggu pembayaran atau penerimaan mitra bisa mendahului fase ini |
| Teknisi ditugaskan | Identitas, kontak dan informasi kunjungan yang tersedia | Bedakan belum ditugaskan, data belum dimuat, pergantian teknisi dan kunjungan ke bengkel |
| Pemeriksaan | Hasil, bukti, rincian biaya dan keputusan | Jika tidak perlu diagnosis, ikuti jalur yang sah. Jika ditolak, tampilkan akibat sebenarnya dan cara menyelesaikan |
| Pengerjaan | Pekerjaan berlangsung, siapa yang menangani dan informasi penting | Tampilkan prasyarat pembayaran atau persetujuan sesuai kontrak. Bedakan laporan selesai dari konfirmasi akhir |
| Selesai | Bukti, kuitansi bila tersedia, nilai dan perlindungan | Hanya jika syarat penyelesaian dipenuhi. Sediakan akses tagihan sah yang tersisa jika kontrak memungkinkan |

Jangan mengunci waktu pembayaran lanjutan di Flutter. Periksa apakah tagihan jatuh sebelum atau sesudah pengerjaan. Penawaran biaya harus dapat ditinjau sebelum disetujui dan memuat dampak penolakan jika diketahui. Persetujuan biaya, pembayaran dan konfirmasi selesai adalah tiga tindakan terpisah.

### 4.4 Produk, keranjang dan pengiriman

Produk → pilih varian dan jumlah → **Tambah ke keranjang** atau **Beli sekarang** → checkout → tinjau alamat, pengiriman, biaya dan cara bayar → tindakan final → hasil pembayaran → pesanan.

- Harga dan stok mengikuti varian aktual. Validasi jumlah positif, stok terbaru dan batas pembelian yang berlaku. Jika berubah, jelaskan dan minta peninjauan ulang. Jalur beli langsung tidak boleh diam-diam membayar isi keranjang lain.
- Pertahankan aturan toko tunggal atau banyak toko berdasarkan kemampuan server. Perubahan alamat memerlukan perhitungan ulang layanan pengiriman dan biaya oleh sumber yang sah. Jangan melanjutkan jika total akhir belum pasti.
- Gunakan empat fase normal **Dibayar → Disiapkan → Dikirim → Diterima** jika sesuai kontrak. Letakkan status belum bayar sebelum jalur ini. Tampilkan status pengiriman gagal, tertunda, retur atau pembatalan sebagai cabang yang nyata.
- Bedakan catatan kurir “Sudah diantar”, konfirmasi penerimaan oleh pelanggan, dan transaksi selesai. Perkiraan kedatangan yang lewat tidak membuktikan barang diterima. Untuk kurir tanpa GPS gunakan status dan waktu pembaruan yang tersedia.

### 4.5 Pembayaran, pembatalan dan pemulihan

| Keadaan | Tampilan dan perilaku |
|---|---|
| Pesanan dibuat, pembayaran belum diterima | “Pesanan dibuat” beserta tagihan, batas waktu sebenarnya dan “Bayar sekarang” jika diperbolehkan |
| Pembayaran diproses atau respons terputus | “Pembayaran sedang diperiksa”. Baca ulang status sebelum menawarkan transaksi baru. Menutup layar penyedia pembayaran tidak menentukan hasil |
| Pembayaran berhasil | Tampilkan nominal dan jenis tagihan yang lunas, misalnya “Biaya survei sudah dibayar”. Tawarkan akses Pesanan. Jangan menganggap keseluruhan pekerjaan lunas |
| Gagal atau kedaluwarsa | Alasan yang bisa dipahami dan pilihan yang didukung, misalnya memilih metode lain atau memeriksa ulang. Jangan menerbitkan tagihan ganda |
| Pembatalan diizinkan | Jelaskan biaya, akibat, hak pengembalian dan perubahan status yang diketahui sebelum konfirmasi. Bila pembatalan baru diajukan, jangan sebut sudah dibatalkan |
| Pembatalan tidak tersedia | Jelaskan sesuai kondisi dan arahkan ke bantuan, retur atau klaim yang sah. Jangan membuat kebijakan pembatalan lokal |

Cegah ketuk ganda saat permintaan diproses. Gunakan mekanisme pencegahan transaksi ganda yang sudah didukung server. Setelah timeout, pemulihan sesi atau kembali dari pembayaran, periksa hasil dengan referensi yang ada sebelum mengirim ulang. Penguncian tombol saja tidak membuktikan server aman dari duplikasi.

### 4.6 Garansi, klaim, retur dan S-Pay

1. Buka garansi dari pesanan asal atau Akun. Tunjukkan objek, masa berlaku, cakupan dan pengecualian sesuai ketentuan. Bedakan masa garansi dan masa retur. Garansi aktif tanpa pengajuan tidak memiliki timeline klaim.
2. Saat pelanggan memilih **Ajukan klaim**, cek kelayakan dan klaim terkait. Isi otomatis data transaksi. Minta jenis masalah, penjelasan, bukti serta solusi yang tersedia. Minta verifikasi tambahan hanya jika diwajibkan. Tinjau sebelum mengirim.
3. Empat fase umum klaim adalah **Pengajuan diterima → Diperiksa → Sedang ditangani → Penyelesaian**. Jika dibutuhkan bukti tambahan, tampilkan “Lengkapi bukti”. Tampilkan alasan dan tindak lanjut yang valid ketika ditolak atau dibatalkan. Jangan memberi centang sukses pada cabang ini.
4. Jasa bisa memiliki pemeriksaan atau perbaikan ulang dan produk bisa memiliki retur atau penggantian. Tampilkan opsi, alamat pengembalian, cara kirim, bukti dan tenggat hanya dari kontrak. Pelanggan harus tahu apakah menunggu mitra atau harus bertindak.
5. Pisahkan klaim selesai, refund disetujui, dana diproses dan dana telah tercatat. Bedakan nominal sebagian atau penuh dan tujuan sebenarnya. Tampilkan “Masuk S-Pay” hanya jika kredit tersebut terkonfirmasi.
6. S-Pay pada audit customer digunakan untuk pengembalian dana. Tampilkan satu saldo dan riwayat dengan asal pesanan. Pertahankan perbedaan antara kasus refund dan mutasi. Hubungkan keduanya melalui referensi valid. Jangan gabungkan berdasarkan kesamaan tanggal atau nominal. Jangan menciptakan top up, pencairan, transfer atau pembayaran baru.
7. Jika nilai transaksi dan mutasi bertentangan, periksa tipe, mata uang, satuan, pemetaan, status, referensi dan sumber. Jangan menimpa angka dengan perhitungan spekulatif atau menyembunyikan mutasi sah.

### 4.7 Ulasan, percakapan dan asisten

- Nilai hanya objek yang memenuhi syarat dan belum dinilai. Untuk banyak barang, ikuti kelayakan per item. Pindahkan ke “Sudah dinilai” setelah penyimpanan berhasil. Tampilkan edit jika tersedia.
- Percakapan membawa konteks yang benar. Toko untuk barang, mitra untuk jasa, teknisi sesuai penugasan. Jangan membuka percakapan baru berulang untuk konteks yang sama. Pertahankan pesan yang gagal dikirim agar bisa dicoba ulang tanpa duplikasi.
- Asisten membantu mengenali kebutuhan dan memberi arahan awal. Tampilkan jenis media dan batas penggunaan yang benar-benar didukung. Jika rekomendasi produk atau jasa belum terintegrasi, tawarkan pencarian biasa. Jangan menjamin diagnosis atau membuat pesanan otomatis.

## 5. Tahap 5 · Spesifikasi halaman dan layout

### 5.1 Gunakan ruang mobile secara efisien

- Header, galeri utama dan permukaan yang perlu lebar penuh menyentuh sisi area aman. Bilah mengambang mengikuti §3.1a. Margin daftar dan katalog 12 dp per sisi. Formulir 16 dp. Padding internal kartu 12 dp. Jangan menambah pembungkus dengan margin kedua di luar daftar. Jarak antarkartu 8–12 dp, antarkolom 8–10 dp, antarbagian 16–24 dp dan antarbaris terkait 4–8 dp.
- Contoh verifikasi lebar logis pada 390 dp dengan margin 12 dp per sisi menghasilkan kartu selebar 366 dp. Grid dengan jarak 8 dp menghasilkan 179 dp per kolom sebelum padding internal. Pada 320 dp hasilnya 144 dp per kolom. Gunakan lebar tersedia setelah area aman dan batas konten, jangan mengunci angka ini di kode.
- Gunakan susunan fleksibel. Judul dan keterangan boleh membungkus. Nominal, batas waktu, kesalahan, dan tindakan penting wajib terbaca utuh. Bila dua sisi berdesakan, turunkan informasi ke baris selanjutnya. Pada layar lebar, atur batas baca dan jumlah kolom sesuai ruang. Jangan memperlebar formulir tanpa batas.
- Utamakan satu area gulir vertikal per halaman. Bagian terakhir harus terlihat di atas tombol tetap, area aman dan keyboard. Hindari tinggi kartu tetap, pemotongan teks penting, baris kosong untuk tombol yang absen, scroll bersarang yang berebut gestur dan gulir horizontal seluruh halaman.

### 5.2 Keputusan final kartu pesanan, garansi dan klaim

**Ketuk kartu untuk membuka detail. Gunakan tombol hanya untuk tindakan khusus.** Tombol di dalam kartu tidak memicu navigasi kartu. Sediakan respons tekan, fokus dan label aksesibilitas terpisah untuk kartu serta tombolnya. Jangan tambahkan tombol “Lihat detail”, “Lacak paket” atau “Lacak pekerjaan” jika tujuannya sama dengan ketukan kartu. Aturan ini khusus kartu daftar. Tombol “Lihat pesanan” pada layar keberhasilan tetap berguna.

| Area | Sisi kiri | Sisi kanan |
|---|---|---|
| Kepala kartu | Nama toko atau penyedia, atau jenis perlindungan | Satu status ringkas, misalnya “Dikirim” |
| Isi | Foto persegi 64–80 dp atau pengganti yang sesuai | Nama serta paling banyak dua baris ringkasan pendukung pada ukuran teks normal |
| Informasi produk di samping foto | Varian yang dipilih | Jumlah ×n. Harga satuan hanya bila membantu memahami total |
| Informasi jasa di samping foto | Keluhan satu baris, lalu metode layanan | Tanggal dan jam sejajar metode bila muat |
| Kaki tanpa tindakan | Label nominal, jumlah barang atau tanggal pengajuan | Nilai utama di kanan. Hilangkan baris jika tidak memberi informasi baru |
| Kaki dengan tindakan | Label dan nominal atau masa berlaku di kiri | Satu tombol utama di kanan, paling banyak satu sekunder jika relevan dan cukup ruang |

Judul maksimal dua baris pada skala normal. Utamakan keterbacaan saat teks diperbesar. Untuk pesanan berisi beberapa barang, tampilkan barang pertama dan “+n produk lainnya” berdasarkan jumlah baris produk yang belum terlihat. Bedakan jumlah jenis produk dari total unit. Gunakan pemisah tipis jika diperlukan. Simpan kode pesanan lengkap, rincian biaya, dokumen dan timeline di detail. Jika dua transaksi identik sulit dibedakan, gunakan tanggal atau pembeda ringkas dalam ringkasan.

**Contoh komposisi yang harus bisa dihasilkan** · Nilai dalam kurung siku berasal dari data. Contoh ini tidak menentukan tinggi atau lebar tetap.

```text
PESANAN JASA TANPA TINDAKAN
[Nama mitra]                       Sedang dikerjakan
[foto]  [Nama jasa]
        [Keluhan singkat]
        Kunjungan rumah               [Tanggal, jam]
Biaya disetujui                            [Nominal]

PESANAN PRODUK DENGAN TINDAKAN
[Nama toko]                              Belum bayar
[foto]  [Nama produk]
        [Varian]                                 [×n]
        [Batas bayar yang masih berlaku]
Total pembayaran
[Nominal]                           [Bayar sekarang]

GARANSI AKTIF DAN LAYAK DIKLAIM
Garansi jasa                                   Aktif
[foto]  [Nama jasa]
        [Nama mitra]
        Sisa garansi                        [n hari]
Berlaku hingga [tanggal]              [Ajukan klaim]
```

| Kondisi | Tombol kartu yang diperbolehkan jika sah |
|---|---|
| Menunggu mitra, sedang dikerjakan, sedang dikirim, klaim diproses, refund selesai | Tidak perlu tombol jika tidak ada tindakan lain |
| Ada tagihan aktif | Bayar sekarang → buka tagihan yang tepat |
| Hasil pemeriksaan menunggu keputusan | Tinjau biaya → buka rincian tanpa langsung menyetujui |
| Menunggu konfirmasi pelanggan | Konfirmasi diterima atau Konfirmasi selesai → tinjau konsekuensi sebelum mengirim |
| Transaksi selesai | Nilai bila belum dinilai. Beli lagi atau Pesan lagi hanya bila didukung dan tersedia. Periksa harga dan stok terbaru |
| Garansi memenuhi syarat | Ajukan klaim → buka formulir. Hindari pengajuan duplikat untuk masalah yang masih aktif |
| Klaim membutuhkan dokumen | Lengkapi bukti → buka pengajuan yang benar |

Jika banyak tindakan bersamaan, prioritaskan kewajiban yang masih aktif lalu tindakan terkait waktu. Simpan sisanya di detail. Aksi opsional tidak menggeser nominal penting keluar layar.

### 5.3 Spesifikasi per layar

Gunakan urutan dalam tabel dari atas ke bawah. Implementasikan juga keadaan yang relevan di §5.4. Kode layar hanya untuk pelacakan pekerjaan dan pengujian, jangan tampilkan di UI.

#### Masuk dan penemuan

| ID dan halaman | Urutan informasi dan interaksi |
|---|---|
| L01 · Splash dan onboarding | Logo asli tanpa kotak kosong. Tunggu inisialisasi secukupnya. Maksimal tiga layar pengenalan manfaat jasa, barang, perlindungan. Ilustrasi proporsional, judul pendek, indikator, Lewati dan Lanjut. Hormati keputusan onboarding sebelumnya |
| L02 · Masuk | Logo ringkas, judul, email, kata sandi dengan tampil/sembunyikan, bantuan jika tersedia, Masuk lebar penuh dan akses Daftar. Hindari header ilustrasi yang mendorong form keluar layar |
| L03 · Daftar, verifikasi dan pemulihan | Kelompokkan nama, kontak, kata sandi dan konfirmasi sesuai tahap aktual. Indikator langkah singkat, validasi di bawah kolom, persyaratan nyata, akses kembali. Verifikasi dan kirim ulang mengikuti kontrak |
| L04 · Beranda | Lokasi, Pesan dan Notifikasi → pencarian dengan keranjang → ringkasan mendesak bila ada → banner mendatar relevan → kategori jasa empat kolom hingga dua baris awal → ringkasan pesanan biasa jika belum muncul → bantuan Asisten bila relevan → jasa terdekat dan produk pilihan. Jangan gandakan pesanan atau katalog. Hilangkan blok tanpa isi |
| L05 · Cari dan kategori | Kolom cari, hapus kueri, saran atau riwayat bila tersedia, tab tipis, kelompok hasil dan akses semua. “Lainnya” membuka kategori yang tersedia. Ketuk hasil menuju detail yang tepat |
| L06 · Katalog jasa | Pencarian dan filter → urutan relevan → daftar horizontal selebar area konten. Foto 92–112 dp, nama, mitra, rating, jarak, estimasi harga serta label survei atau garansi bila relevan. Grid ringkas boleh di Beranda |
| L07 · Detail jasa | Galeri → nama dan rentang harga → ulasan, biaya survei dan ketentuan penting → metode dan jangkauan → mitra → cakupan pekerjaan, garansi dan ulasan → rekomendasi relevan. Akses Chat dan Pesan Jasa tetap terjangkau. Galeri hanya memuat media. Prosedur lengkap boleh dilipat |
| L08 · Profil mitra dan toko | Identitas, reputasi, lokasi atau area layanan, jam yang valid, akses chat, pencarian dalam katalog dan ulasan. Pertahankan konteks mitra pada hasil. Bedakan nilai toko dari rating item |
| L09 · Katalog produk | Pencarian dan filter → grid dua kolom jika muat. Foto 1:1 selebar kartu, nama, harga, rating dan jumlah terjual jika ada, lokasi ringkas. Kurangi kolom saat lebar atau skala teks membutuhkannya |
| L10 · Detail produk | Galeri lebar penuh dengan jumlah foto bila lebih dari satu → harga, nama, rating → varian dan stok → pengiriman → toko → deskripsi dan spesifikasi → garansi, retur, ulasan, rekomendasi. Footer Toko, Chat, Keranjang dan Beli. Tidak ada tab tunggal “Foto utama” atau distribusi bintang kosong |
| L11 · Filter dan sortir | Satu panel bawah dengan kelompok paling relevan lebih dulu, filter aktif, Atur ulang dan Terapkan. Jasa memakai jarak, metode atau survei bila didukung. Produk memakai stok, merek atau varian bila tersedia. Hindari dua daftar kategori bertingkat yang sempit |
| L12 · Favorit | Daftar objek tersimpan dengan pembeda jasa dan produk. Buka detail yang sama, berikan umpan balik saat menghapus atau menyimpan dan pulihkan tampilan jika permintaan gagal |

#### Transaksi dan pelacakan

| ID dan halaman | Urutan informasi dan interaksi |
|---|---|
| L13 · Pemesanan jasa | Satu indikator empat langkah yang ringkas, konten sesuai §4.3 dan tombol utama tetap terjangkau. Gunakan grid slot valid jika tersedia. Jangan tampilkan pilihan manual jam dan menit bersamaan dengan daftar slot yang bertentangan |
| L14 · Ringkasan jasa | Langkah keempat L13. Tampilkan keluhan, metode, lokasi dan waktu beserta akses Ubah. Pisahkan biaya saat ini dari perkiraan kemudian. Bila berlaku, jelaskan survei yang tidak dikembalikan dan syarat pengurangannya sebelum persetujuan. Gunakan “Buat pesanan” atau “Buat pesanan & bayar” menurut hasil tindakan |
| L15 · Varian dan jumlah | Panel bawah dengan foto, harga, stok, varian, kuantitas, subtotal dan tindakan sesuai asal. Jika hanya satu varian, tampilkan pilihan sah secara jelas. Jangan gunakan SKU internal |
| L16 · Keranjang | Kelompok toko sesuai kontrak, pemilihan item, foto, nama, varian dan harga di kiri, pengatur jumlah di kanan bila cukup, hapus, subtotal terpilih dan Lanjut di bawah. Keranjang kosong mengarah ke katalog utama |
| L17 · Checkout produk | Alamat → barang per toko → pengiriman → metode pembayaran jika berlaku → rincian biaya → total dan tindakan final. Gunakan satu halaman jika kontrak memungkinkan. Jangan mengubah tahap penyedia pembayaran |
| L18 · Pembayaran dan hasil | Nominal, tujuan tagihan, metode, batas waktu dan instruksi. Sediakan status menunggu, diperiksa, berhasil, gagal dan kedaluwarsa. Hasil sukses memuat ringkasan singkat, akses pesanan dan Beranda |
| L19 · Pesanan Saya | Judul dan ikon cari → tab tipis Semua, Jasa, Produk → satu filter status → kartu §5.2. Pencarian bisa diperluas. Gunakan tarik untuk memperbarui dengan alternatif aksesibel. Jangan tampilkan tombol “Pesan Jasa” di daftar produk |
| L20 · Detail pesanan jasa | Status dan instruksi yang relevan → tindakan mendesak → satu timeline 5 fase adaptif → teknisi dan chat → jasa, keluhan, metode, jadwal, lokasi → pemeriksaan, biaya, dokumentasi, bukti transaksi, garansi dan riwayat yang dapat dibuka |
| L21 · Hasil pemeriksaan dan biaya | Ringkasan temuan, pekerjaan yang disarankan, bukti, biaya per bagian bila tersedia, nominal akhir, dampak pembayaran sebelumnya dan konsekuensi keputusan. Sediakan setuju atau tolak hanya bila valid. Tampilkan perubahan penting saat rincian direvisi |
| L22 · Detail pesanan produk | Status dan estimasi yang valid → aksi mendesak bila ada → satu timeline 4 fase → informasi pengiriman dan alamat → toko dengan satu akses chat, item, biaya → garansi, retur dan bukti transaksi. Horizontal hanya jika seluruh label terbaca, jika tidak gunakan vertikal |
| L23 · Pembatalan dan konfirmasi | Objek yang tepat, alasan bila diperlukan, konsekuensi dan nominal terverifikasi, tindakan eksplisit serta pilihan kembali. Bedakan pengajuan diterima dari keputusan akhir |

#### Purnajual, komunikasi dan akun

| ID dan halaman | Urutan informasi dan interaksi |
|---|---|
| L24 · Garansi & Klaim | Dua tab “Garansi saya” dan “Klaim saya”. Jenis jasa atau produk melalui label atau filter ringkas. Tunjukkan yang aktif atau perlu tindakan lebih dulu. Jangan menyembunyikan garansi jasa karena tab produk kosong |
| L25 · Detail garansi | Status, tanggal dan masa tersisa → objek dan mitra → pesanan asal → cakupan, pengecualian, ketentuan serta sertifikat bila tersedia → Ajukan klaim jika layak |
| L26 · Pengajuan klaim atau retur | Transaksi terisi otomatis, jenis masalah, deskripsi, bukti, opsi penyelesaian dan syarat tambahan → tinjau → kirim. Kembalikan pengguna ke pengajuan yang sama saat melengkapi bukti |
| L27 · Detail klaim | Status, tindakan, satu timeline 4 fase, ringkasan masalah, bukti, tanggapan, keputusan, langkah retur atau perbaikan ulang, serta refund terkait jika ada |
| L28 · S-Pay dan detail transaksi | Saldo satu kali, daftar riwayat, filter seperlunya. Detail memuat jenis, status, nominal, waktu, tujuan dan transaksi asal. Nominal dan label sejajar tanpa memotong angka |
| L29 · Penilaian Saya | Dua tab “Belum dinilai” dan “Sudah dinilai”. Satu pembeda tugas per barang atau jasa. Riwayat menampilkan bintang, isi, media, tanggal dan objek terkait. Hindari statistik tanpa manfaat |
| L30 · Beri penilaian | Objek, pilihan bintang berlabel, komentar, media bila didukung dan Kirim penilaian. Jika gagal, pertahankan masukan |
| L31 · Kotak masuk dan percakapan | Daftar avatar, nama, peran, pesan terakhir, waktu dan penanda belum dibaca. Di detail tampilkan penerima, satu konteks transaksi ringkas, pesan, pengingat penting dan kolom tulis di atas keyboard |
| L32 · Notifikasi | Urut waktu, kategori ringkas, status dibaca, kalimat tindakan yang masih berlaku dan tautan langsung ke objek. Hindari tumpukan nomor pesanan sebagai judul |
| L33 · Asisten SERVIO | Pertanyaan pembuka singkat, contoh keluhan, percakapan, unggah yang didukung, pemrosesan, coba lagi dan hasil. Jelaskan batas penggunaan dengan kata-kata. Tampilkan arahan awal dan rekomendasi yang benar-benar tersedia |
| L34 · Akun dan edit profil | Identitas ringkas → aktivitas pribadi → alamat, identitas, keamanan, pengaturan → bantuan, kebijakan, keluar. Hindari statistik dashboard dan pintasan besar ke Pesanan. Edit profil hanya menampilkan isian terkait |
| L35 · Alamat saya, tambah dan ubah | Alamat utama, daftar, tambah, ubah atau hapus sesuai izin. Form memakai wilayah berjenjang, detail dan pin bila didukung. Sediakan cara manual. Jangan tampilkan koordinat mentah atau peta palsu |
| L36 · Identitas dan keamanan | Jelaskan alasan permintaan data, status sebenarnya, tindakan yang diperlukan dan pemulihan. Samarkan informasi sensitif, pisahkan verifikasi akun dari identitas |
| L37 · Preferensi dan bantuan | Pertahankan pengaturan tema dan notifikasi yang tersedia. Pusat bantuan, syarat dan kebijakan dapat dibaca dengan nyaman. Keluar membersihkan keadaan pribadi sesuai mekanisme sesi |

### 5.4 Keadaan setiap layar

- **Memuat** — gunakan kerangka yang mendekati ukuran konten. Saat memperbarui, pertahankan data yang masih sah dengan indikator ringan. Jangan menampilkan kondisi kosong sebelum permintaan selesai.
- **Kosong** — bedakan belum pernah bertransaksi, hasil filter kosong, data tidak tersedia, dan akses belum diberikan. Tawarkan langkah relevan seperti “Hapus filter”.
- **Gagal dan sebagian berhasil** — jelaskan bagian yang gagal dan cara memulihkannya. Jangan menutup seluruh Beranda jika satu rekomendasi gagal. Jangan membuang isian karena unggahan gagal.
- **Berhasil** — gunakan pesan singkat untuk perubahan kecil, halaman hasil untuk tindakan penting. Jika hasil belum pasti, sampaikan sedang diperiksa.
- **Tidak layak atau kedaluwarsa** — jelaskan penyebab yang diketahui. Jangan menampilkan tindakan tak berlaku sebagai tombol aktif. Sediakan alternatif yang sah.

## 6. Tahap 6 · Desain visual, bahasa dan animasi

### 6.1 Arah visual dan tema Flutter

SERVIO harus mudah dikenali lewat biru tua, foto yang membantu memilih, permukaan yang bersih dan interaksi yang memberi kepastian. Pertahankan kehangatan melalui aksen terbatas. Beranda lebih ekspresif. Checkout, hasil pemeriksaan, klaim dan saldo mengutamakan angka dan keputusan. Gunakan tema terpusat dan variasi komponen yang konsisten di semua layar. Jangan menyalin warna mentah, pengaturan huruf atau durasi ke setiap widget.

| Peran | Nilai awal | Pemakaian |
|---|---|---|
| Deep Blue | `#0F4C81` | Aksi utama, navigasi aktif, harga dan identitas |
| Coral | `#F43F5E` | Aksen brand terbatas. Bedakan dari kondisi gagal |
| Soft Sky | `#E0F2FE` | Latar aktif dan informasi |
| Warm Ivory | `#FFF8F1` | Bagian bantuan atau sentuhan hangat |
| Canvas dan permukaan | `#F5F7FA` dan `#FFFFFF` | Latar tipis dan area konten. Canvas adalah warna pendukung yang diusulkan |
| Teks | `#172033` dan `#64748B` | Teks utama dan sekunder |
| Batas | `#E2E8F0` | Pemisah halus, sekitar 1 dp bila dibutuhkan |
| Status | `#10B981` sukses, `#F59E0B` perhatian, `#EF4444` gagal, `#8B5CF6` informasi khusus | Gunakan ikon dan teks. Turunkan tingkat terang warna teks pada latar pucat jika kontras kurang. Proses aktif memakai biru, dibatalkan memakai netral |

- Pakai font dalam pedoman proyek yang sesuai. Jika belum ada, pertimbangkan Plus Jakarta Sans dari aset berlisensi yang tersedia atau font sistem. Jangan bergantung pada pemuatan jaringan untuk teks inti. Gunakan angka sejajar untuk nominal jika didukung. Format rupiah, tanggal, jam dan durasi konsisten dalam bahasa Indonesia, misalnya “18 hari”, bukan “18 hr”.
- Skala awal teks pada pengaturan normal, dalam ukuran logis Flutter yang menghormati skala sistem. Judul halaman 20–22 semibold, judul bagian 17–18 semibold, judul kartu 14–16 medium, isi 14 regular, pendukung 12–13, keterangan tambahan 11–12, tombol 13–14 medium/semibold, harga utama 18–24 dan harga kartu kecil 15–18. Gunakan ukuran yang lebih besar untuk informasi penting bila perlu. Jangan mematikan pembesaran teks.
- Radius awal dalam dp. Kartu katalog 10–12, pesanan 12, input dan tombol 10–12, banner 12–16, dialog 16–20, sudut atas panel bawah 20–24. Kapsul untuk label status dan filter kecil. Gunakan garis bawah untuk navigasi tab dan transisi indikator. Hindari bentuk kapsul tinggi di judul tab, bayangan berat, stroke berlapis dan dekorasi bertumpuk.
- Sejajarkan radius permukaan, batas, potongan gambar, efek tekan serta fokus. Uji sudut untuk latar terang dan gelap jika tema gelap didukung. Jangan menonaktifkan tema lama untuk mempermudah desain ulang.
- Gunakan foto katalog sah dan identitas teknisi yang diizinkan. Pertahankan rasio, tangani URL kosong, lambat dan gagal. Gunakan pengganti sederhana sesuai kategori. Hindari label “Foto 1/4” jika media itu tidak tersedia. Gunakan satu keluarga ikon dan ilustrasi yang selaras untuk onboarding, status, bantuan dan keadaan kosong. Jangan menggunakan foto orang acak sebagai teknisi.
- Tombol utama biru, sekunder berisi lembut atau garis tipis, tindakan ringan berupa teks. Tampilkan alasan tindakan belum tersedia bila perlu. Setiap sasaran sentuh sekurangnya 44 dp, utamakan 48 dp. Uji kontras teks biasa sekurangnya 4,5 banding 1, teks besar dan penanda kontrol penting sekurangnya 3 banding 1. Uji pembaca layar, fokus keyboard dan urutan baca.
- Tombol di dalam kartu harus bisa dipilih terpisah melalui sentuhan, pembaca layar dan keyboard. Labelkan ikon, tombol kembali, jumlah, bintang, pengubah varian dan status aktif. Elemen dekoratif tidak dibaca dua kali.

### 6.2 Bahasa yang terlihat pelanggan

Gunakan bahasa Indonesia sehari-hari, singkat dan sopan. Pakai “kamu” dengan konsisten ketika dibutuhkan. Utamakan kata kerja pada tombol. Judul halaman tidak perlu diikuti kalimat yang hanya mengulang judul. Jangan menampilkan teks dari server secara mentah bila isinya kode atau pesan internal.

| Hindari di antarmuka | Tampilkan sesuai konteks |
|---|---|
| WORKER_ASSIGNED / EXECUTION_IN_PROGRESS | Teknisi ditugaskan / Sedang dikerjakan |
| DIAGNOSIS_SUBMITTED / Approve quotation | Hasil pemeriksaan tersedia / Tinjau biaya |
| HOME_VISIT / COVERED / SLOT | Kunjungan ke rumah / Alamat terjangkau / Pilih jadwal |
| Provider / Merchant / Chat Provider | Penyedia jasa / Toko / Chat mitra |
| Manifest / Payment gateway fee | Riwayat pengiriman / Biaya pembayaran |
| Refund settlement / Audit log | Pengembalian dana / Riwayat aktivitas |
| UUID, peran sistem, versi v1, kode wilayah | Identitas yang dikenali pelanggan. Nomor transaksi yang berguna tetap ada di detail |

Contoh pesan pemulihan untuk jadwal yang baru terisi — “Waktu ini baru saja terisi. Pilih waktu lain.” Pertahankan isian keluhan dan alamat. Untuk hasil pembayaran yang belum diketahui, gunakan “Kami sedang memeriksa pembayaranmu. Jangan bayar lagi dulu.”

### 6.3 Gerak yang membantu pelanggan

| Pemicu | Perubahan | Durasi awal |
|---|---|---|
| Buka aplikasi | Logo muncul ringan selama inisialisasi. Jangan tambah waktu tunggu | Sesuai kesiapan aplikasi |
| Tekan tombol | Respons tekan ringan lalu indikator proses untuk permintaan yang berjalan | 80–120 ms |
| Tab atau menu bawah berubah | Indikator berpindah atau transisi lembut tanpa memuat ulang layar | 150–200 ms |
| Buka detail dan kembali | Geser dan pudar mengikuti gestur platform | 200–250 ms |
| Buka filter atau varian | Panel dari bawah, bisa digulir, aman terhadap keyboard | 220–300 ms |
| Pilih varian, favorit, tambah keranjang | Penanda pilihan, ikon atau angka berubah. Pulihkan jika gagal | 120–250 ms |
| Langkah booking atau bagian dilipat | Geser sesuai arah, buka atau tutup ringan | 150–250 ms |
| Status pekerjaan, pengiriman atau klaim benar-benar berubah | Centang fase sebelumnya, isi garis hingga fase sah, sorot fase aktif dan ganti ilustrasi | 250–400 ms |
| Keberhasilan penting terkonfirmasi | Lingkaran muncul → garis centang tergambar → sorotan satu kali → judul dan ringkasan muncul | 400–650 ms total |
| Konten datang | Kerangka berganti konten secara halus tanpa membuat daftar melompat | 150–200 ms |

**Perilaku wajib untuk centang dan timeline**

- Pemicu centang adalah hasil operasi yang sah. Jika pesanan sudah dibuat tetapi belum dibayar, centang hanya menyatakan pesanan dibuat dan tampilkan kewajiban berikutnya. Gunakan ikon menunggu untuk pembayaran belum pasti. Keberhasilan mengirim klaim berbeda dari persetujuan klaim.
- Putar animasi satu kali untuk peristiwa yang sama. Jangan memutarnya lagi saat widget dibangun ulang, sinkronisasi mengirim status yang sama, pengguna kembali ke layar, atau layar diputar. Sediakan tombol tujuan segera.
- Satu timeline per detail. Saat pertama dibuka, tampilkan posisi terakhir. Pada perubahan nyata, isi garis sampai fase aktif saja. Jangan gerakkan kendaraan sebagai posisi GPS, jangan isi fase masa depan atau menghitung persentase dari jumlah tahap. Bila tahap dilewati, ikuti fakta yang diketahui. Jika proses dihentikan atau dibuka ulang, tampilkan alasan serta keadaan terkini.
- Gunakan ikon teknisi, alat, kendaraan, dokumen atau pelindung yang relevan. Ilustrasi boleh berganti melalui transisi singkat. Tanpa aset tambahan, animasi centang dan garis tetap dapat dibuat dengan kemampuan Flutter yang sudah tersedia.
- “Kurangi gerakan” harus menghasilkan keadaan akhir yang sama secara langsung. Hindari animasi daftar berantai, gerak tanpa henti, suara otomatis, kilatan dan confetti berulang. Jangan tahan tombol demi menyelesaikan animasi. Batasi shimmer pada area yang dimuat dan hentikan saat tidak terlihat.

## 7. Urutan kerja agent di repositori

Gunakan tahapan berikut untuk mengendalikan perubahan. Selesaikan satu bagian sampai dapat diperiksa sebelum melanjutkan. Jika salah satu integrasi terhambat, tandai celah secara spesifik dan teruskan modul independen.

### Pekerjaan 1 · Periksa proyek dan buat catatan awal

- Baca instruksi repositori, pedoman desain, status Git, struktur paket, SDK atau FVM, flavor, konfigurasi lingkungan, aset, lokalisasi, pengujian dan alur CI. Kenali perubahan pengguna dan jangan menimpanya.
- Temukan entry point customer, pengelola state, router, rute lama dan deep link, tema, model, sumber data serta integrasi pembayaran, chat dan notifikasi. Gunakan pola proyek yang berjalan. Tidak ada kewajiban mengganti framework, router, pengelola state atau menambah paket animasi.
- Catat kondisi awal analisis dan tes agar masalah bawaan dapat dibedakan. Petakan setiap L01–L37 ke rute atau komponen aktual dan identifikasi layar lain. Buat UI_COVERAGE.md dan rekam bukti awal sesuai §0.3 untuk seluruh cakupan di lingkungan uji yang aman.
- Buat matriks §4.1 beserta ketidakpastian. Prioritaskan A01–A07. Jangan habiskan pekerjaan hanya pada laporan awal.

### Pekerjaan 2 · Bangun fondasi dan buktikan pada layar tersulit

- Buat atau rapikan tema, komponen bersama dan aturan pengubahan status menjadi teks, aksi dan fase tampilan. Pisahkan aturan presentasi dari pengambilan data. Jangan menghitung status keuangan di dalam widget.
- Implementasikan satu rangkaian lengkap terlebih dahulu — daftar Pesanan → detail jasa → peninjauan biaya dengan data uji sah. Uji kartu dengan dan tanpa tindakan, status yang telah berubah, nominal panjang serta lebar 320 dan 390 dp. Perbaiki pola bersama sebelum menyebarkannya.
- Gunakan daftar yang memuat item sesuai kebutuhan, batasi pembangunan ulang per bagian dan lepaskan pengendali animasi, langganan, fokus serta sumber daya saat tidak dibutuhkan.

### Pekerjaan 3 · Sambungkan navigasi dan eksplorasi

Bangun lima tujuan utama, pemulihan konteks, jalur tamu dan login. Hubungkan Beranda, pencarian, filter, katalog, profil mitra, detail dan favorit. Pertahankan deep link lama dengan pemetaan yang tepat. Uji pencarian → hasil → detail → kembali serta ganti tab tanpa kehilangan konteks.

### Pekerjaan 4 · Tuntaskan transaksi jasa dan produk

Kerjakan booking empat langkah, perubahan alamat, jadwal, survei, ringkasan, varian, keranjang, checkout, pembayaran dan pemulihan. Tuntaskan detail jasa dan produk, pembatalan, konfirmasi, persetujuan versi terbaru dan notifikasi terkait. Jangan merilis perubahan yang memberi jalan memesan atau membayar dua kali.

### Pekerjaan 5 · Tuntaskan purnajual dan akun

Kerjakan garansi, klaim, bukti, retur, pengembalian dana, S-Pay, ulasan, chat, AI, notifikasi, pengaturan, profil, identitas, alamat dan bantuan. Uji jalur masuk dari berbagai tempat. Cocokkan asal transaksi dan peran penerima.

### Pekerjaan 6 · Periksa visual dan gerak lintas halaman

Uji seluruh keadaan halaman di §5.4, tipografi, posisi kiri dan kanan, ruang sisipan layar, tema, ukuran huruf, keterbacaan dan tombol. Tinjau animasi dengan menjalankan aplikasi. Screenshot statis saja tidak membuktikan animasi berjalan. Perbaiki komponen yang berulang di sumber bersama.

### Pekerjaan 7 · Verifikasi hasil dan serahkan bukti

Jalankan pemeriksaan sesuai proyek dan matriks §8. Tinjau perubahan akhir berkas demi berkas. Hapus hanya artefak sementara buatanmu. Jangan menghapus tes lama agar hasil tampak hijau. Lakukan rekonsiliasi akhir §0.3 bagian D. Serahkan laporan §9 dan sebutkan bagian yang belum dapat dibuktikan.

**Jika konteks agent terbatas**, simpan ringkasan kemajuan di lokasi catatan kerja yang diizinkan proyek. Cantumkan ID layar, berkas yang disentuh, hasil tes, masalah tersisa dan pekerjaan berikutnya. Perbarui UI_COVERAGE.md setiap selesai satu modul. Saat melanjutkan sesi, baca kembali matriks dan telusuri perubahan sejak catatan terakhir. Jangan menyimpan rahasia.

## 8. Pengujian dan kriteria penerimaan untuk Tahap 8

### 8.1 Cara memeriksa implementasi

- Gunakan perintah proyek dari direktori aplikasi Flutter yang benar dan SDK yang dikunci proyek. Jika proyek memakai FVM atau monorepo, sesuaikan. Jalankan formatter hanya pada berkas Dart yang disentuh, analisis, tes yang relevan, suite yang tersedia dan build target yang didukung. Contoh dasar setelah menyesuaikan lingkungan adalah `dart format <berkas-yang-diubah>`, `flutter analyze`, `flutter test`, dan `flutter build web` untuk target web bila tersedia. Gunakan pengaturan flavor proyek tanpa membocorkan nilai rahasia.
- Tambahkan tes unit untuk pemetaan status, otorisasi tindakan di UI, biaya yang ditampilkan, nilai kosong dan penggabungan daftar. Tambahkan tes widget untuk kartu, ketukan terpisah, gulir, pemulihan formulir, status sukses dan mode kurangi gerakan. Gunakan tes integrasi untuk perjalanan kritis di lingkungan uji jika tersedia.
- Render dan periksa lebar logis **320, 360, 390 dan 430 dp**. Uji font sistem normal, diperbesar sekitar 130% dan 200% pada layar kritis. Uji keyboard terbuka, tab aktif, rotasi bila didukung, area aman, mouse dan tombol kembali web. Uji satu ukuran tablet atau desktop untuk tampilan web. Jangan menilai APK dari tampilan desktop saja.
- Periksa gambar hilang, daftar panjang, data kosong, nama toko panjang, nominal besar, jumlah item banyak, tanggal lintas hari, tema yang didukung dan koneksi lambat. Tidak boleh ada overflow Flutter, teks kritis terpotong, tombol tertutup atau bidang yang tidak dapat dijangkau.
- Pada perangkat atau simulator yang tersedia, periksa aliran gambar saat menggulir katalog dan peralihan status. Catat perangkat serta mode pengujian. Jika alat tidak tersedia, tandai “Belum diuji” dengan alasan dan cara verifikasi. Jangan mengaku sudah menguji Android atau iOS dari web saja.

### 8.2 Matriks uji penerimaan

| ID | Skenario yang harus dicoba | Lulus bila |
|---|---|---|
| U01 | Tamu memilih jasa, masuk, lalu kembali | Pilihan jasa dipertahankan tanpa pesanan otomatis |
| U02 | Registrasi salah, verifikasi dan kembali dari pemulihan | Pesan jelas, input terjangkau dan tidak ada data sensitif di log |
| U03 | Cari, ganti filter, buka detail, lalu kembali | Hasil terakhir, posisi dan tab sesuai. Kueri lama tidak menimpa yang baru |
| U04 | Lokasi ditolak atau alamat di luar jangkauan | Ada jalur manual yang tersedia atau penjelasan jelas. Tidak ada jarak palsu |
| U05 | Booking kunjungan dan layanan bengkel | Hanya kolom relevan muncul, lokasi tujuan benar, keluhan tidak hilang |
| U06 | Slot berubah sebelum kirim | Jadwal diminta ulang tanpa mengulang seluruh formulir |
| U07 | Survei gratis, opsional dan wajib yang didukung | Biaya konsisten di detail, pilihan, ringkasan dan tagihan. Tidak ada potongan ganda |
| U08 | Ketuk kartu dan ketuk tombol di dalamnya | Kartu membuka satu detail. Tombol hanya membuka tindakan yang dimaksud, tanpa navigasi ganda |
| U09 | Kartu tanpa tindakan, dengan satu tindakan, dua tindakan dan banyak produk | Kiri dan kanan seimbang, nominal utuh, tanpa tombol detail atau ruang kosong cadangan |
| U10 | Dua sumber pesanan dengan ID sama, urutan waktu berdekatan, halaman berikutnya dan satu sumber gagal | Transaksi tidak tertukar, tidak hilang atau ganda. Hasil parsial jelas |
| U11 | Teknisi belum termuat ketika pekerjaan sudah aktif | Tidak muncul klaim “Belum ditugaskan” tanpa dasar. Satu progres dan informasi kontak yang sah |
| U12 | Penawaran biaya lama dibuka dari notifikasi setelah revisi | Pengguna meninjau versi terbaru dan tidak dapat menyetujui versi kedaluwarsa |
| U13 | Survei sudah dibayar dan pekerjaan masih perlu persetujuan | Tombol yang muncul adalah tindakan aktual. Tidak ada tagihan survei ulang |
| U14 | Harga atau stok varian berubah, termasuk beli langsung saat keranjang berisi barang lain | Pelanggan meninjau perubahan, tidak ada produk lain ikut tertagih |
| U15 | Ketuk bayar berulang, koneksi putus dan kembali dari metode pembayaran | Status diperiksa terlebih dahulu. Tidak ada klaim sukses prematur atau permintaan tagihan ganda dari UI |
| U16 | Pesanan dibuat tetapi belum dibayar, kemudian pembayaran dikonfirmasi | Dua hasil dibedakan. Centang tidak berulang karena refresh atau pembangunan ulang widget |
| U17 | Progres normal, tahap dilewati, pembatalan dan status asing | Satu timeline tanpa persentase semu, fase dicapai sesuai data, cabang gagal tidak dicentang |
| U18 | Kurir toko tanpa GPS dan waktu estimasi lewat | Tidak ada lokasi rekaan atau pernyataan sudah diterima berdasarkan waktu |
| U19 | Pembatalan diizinkan dan ditolak sesuai tahap | Dampak dibaca sebelum keputusan dan hasil aktual tampil setelahnya |
| U20 | Hanya garansi jasa aktif, garansi produk habis, atau masa retur berbeda | Hak yang masih berlaku mudah ditemukan. Periode tidak disamakan dan tidak ada timeline sebelum klaim |
| U21 | Unggah bukti gagal, lengkapi bukti dan buka klaim selesai | Teks bertahan, tidak ada pengajuan ganda dan instruksi menunggu yang sudah usang hilang |
| U22 | Refund disetujui, tertunda, sebagian, lalu dana masuk | Klaim dan dana dibedakan. Kredit terkait sesuai data. Nilai hilang tidak ditampilkan sebagai Rp0 |
| U23 | Pesanan dengan beberapa barang, sebagian sudah dinilai | Hanya item yang memenuhi syarat bisa dinilai. Setelah sukses tab diperbarui |
| U24 | Buka chat dari toko, penyedia jasa dan teknisi | Penerima, konteks, pesan cepat dan izin sesuai. Pengetikan tidak tertutup keyboard |
| U25 | Asisten tanpa dukungan media tertentu atau hasil gagal | Pilihan yang tidak tersedia tidak dijanjikan. Pengguna bisa mencoba lagi atau mencari manual |
| U26 | Ubah alamat dari Akun lalu dari checkout | Halaman alamat berdiri sendiri dan kembali ke konteks pemanggil. Biaya diperiksa ulang |
| U27 | Sesi berakhir, keluar, ganti akun, buka tautan lama | Tidak ada data pribadi akun sebelumnya dan tindakan lama tidak dijalankan otomatis |
| U28 | Pembaca layar, mode kurangi gerakan, font besar, layar sempit | Tugas tetap selesai, komponen penting terbaca, animasi dapat dilewati dan tombol terjangkau |

Gunakan status **Lulus**, **Gagal**, **Belum diuji**, atau **Tidak berlaku** untuk setiap kasus. “Tidak berlaku” memerlukan bukti bahwa fitur atau kondisi tidak didukung. Jangan menandai seluruh skenario lulus jika hanya jalur normal yang diperiksa.

### 8.3 Uji kemudahan sebagai pelanggan

Periksa hasil dengan tugas tanpa memberi petunjuk nama tombol. Bila belum ada peserta, lakukan penelusuran mandiri sebagai pemeriksaan awal dan tandai jelas bahwa uji pengguna asli masih terbuka.

1. “AC saya tidak dingin. Saya ingin tahu berapa yang harus saya bayar hari ini dan kapan teknisi bisa datang.”
2. “Saya sudah membayar survei. Ada biaya baru. Saya ingin tahu untuk pekerjaan apa sebelum setuju.”
3. “Saya mau membeli satu varian produk dan memastikan ongkos kirim serta totalnya.”
4. “Saya punya paket yang dikirim toko. Saya ingin tahu kabar terakhirnya.”
5. “AC yang pernah diperbaiki bermasalah lagi. Apakah saya masih bisa mengajukan garansi?”
6. “Klaim saya sudah selesai. Apakah uangnya sudah masuk? Berapa jumlahnya?”

Catat bagian pengguna berhenti, salah ketuk, kembali karena bingung, salah memahami biaya, atau membutuhkan bantuan. Untuk setiap masalah yang ditemukan, perbaiki dan ulangi tugas yang terdampak.

## 9. Hasil kerja yang harus diserahkan agent

Serahkan kode yang terintegrasi, tes, bukti visual yang aman dan satu laporan ringkas. Gunakan bahasa Indonesia. Jangan menyatakan pekerjaan selesai hanya karena build berhasil.

1. **Ringkasan perubahan.** Sebutkan pengalaman pelanggan yang membaik, berkas atau modul utama, dan area yang sengaja tidak diubah.
2. **Matriks cakupan.** Lampirkan UI_COVERAGE.md beserta kedua hitungan §0.3. Untuk setiap L01–L37 dan layar tambahan, tunjukkan rute atau komponen sebenarnya, perubahan, keadaan yang diuji dan bukti. Catat tujuan lama yang dialihkan serta fitur yang dipertahankan.
3. **Rekonsiliasi bisnis.** Lampirkan pemetaan §4.1 dengan sumber kode atau kontrak dan hasil pemeriksaan A01–A11. Bedakan kesalahan Flutter yang diperbaiki dari ketidakpastian server. Untuk tiap hambatan, jelaskan perilaku saat ini, dampak dan data yang dibutuhkan.
4. **Bukti visual.** Lampirkan bukti setiap baris sesuai §0.3. Dalam ringkasan, soroti perbandingan untuk Beranda, katalog, kartu dengan dan tanpa tombol, ringkasan jasa, checkout, dua detail pesanan, garansi, klaim dan S-Pay. Gunakan data uji aman. Sertakan rekaman singkat atau bukti tes animasi centang dan perpindahan fase. Jangan menyertakan rahasia atau identitas pelanggan.
5. **Bukti verifikasi.** Tulis perintah yang benar-benar dijalankan, hasil, perangkat atau ukuran, status U01–U28 serta V01–V06 dan regresi yang masih terbuka. Pisahkan masalah sebelum perubahan dari masalah baru.
6. **Kesiapan Tahap 8.** Jelaskan cara menjalankan aplikasi, halaman yang masih memerlukan pemeriksaan manual atau persetujuan pemilik produk, dan apa yang belum dapat diverifikasi.

### Daftar periksa sebelum menutup pekerjaan

- [ ] Lima menu utama benar, jalur masuk lama tetap dapat digunakan dan tombol kembali mempertahankan konteks.
- [ ] Pemindaian ulang cocok dengan matriks. Semua halaman tamu dan pelanggan telah dirapikan dan terverifikasi. Tidak ada baris tersisa atau bukti yang hilang.
- [ ] Semua layar pelanggan terpetakan, termasuk keadaan kosong, data parsial, gagal, berhasil dan belum memiliki akses.
- [ ] Kartu ringkas dan seimbang. Ketuk kartu membuka detail. Tombol hanya muncul untuk tindakan yang sah.
- [ ] Tidak ada log internal, timeline ganda, persentase tahapan semu, notifikasi tindakan usang atau data contoh di produksi.
- [ ] Biaya, persetujuan, jadwal, pengiriman, klaim dan pengembalian dana mengikuti kontrak yang ditelusuri.
- [ ] Visual SERVIO, bahasa pelanggan, tipografi, tab, tombol, ruang tepi dan animasi diterapkan secara konsisten.
- [ ] Skenario berisiko diuji di lingkungan aman. Setiap batasan dilaporkan secara eksplisit.
- [ ] Tidak ada perubahan pada aturan backend, tampilan peran lain, kredensial atau berkas pengguna di luar cakupan.
- [ ] Pemeriksaan akhir didukung hasil yang dapat diperiksa ulang. Bila masih ada risiko salah tagih atau keputusan pengguna yang salah, nyatakan bagian itu belum siap dirilis.

**Mulai dari Pekerjaan 1 di §7. Lanjutkan hingga seluruh halaman memenuhi §0.3. Serahkan hasil sesuai §9. Jika satu saja belum terbukti, status keseluruhan tetap BELUM SELESAI.**
