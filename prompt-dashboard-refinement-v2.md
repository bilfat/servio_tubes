# MASTER IMPLEMENTATION PROMPT — SERVIO BUSINESS CENTER V2

**Versi:** 2.0 — refinemen menyeluruh berdasarkan enam tahap analisis  
**Target:** Workspace Merchant (pengelola toko) dan Provider Jasa (pengelola bengkel/jasa)  
**Jenis pekerjaan:** Redesign UI/UX, Information Architecture, perbaikan alur operasional, UX writing, refactoring frontend terkontrol, dan pengujian regresi  
**Dokumen pendamping:** design.md dan instruksi repository yang berlaku; aset/panduan warna resmi SERVIO  
**Status:** Spesifikasi target untuk implementasi; kontrak backend, izin, endpoint, enum, dan komponen aktual wajib diverifikasi sebelum perubahan.  
**Bahasa antarmuka:** Bahasa Indonesia sehari-hari yang sopan, singkat, dan mudah dipahami pemilik usaha.

> INSTRUKSI UNTUK CODING AGENT: Implementasikan rancangan ini pada repository SERVIO. Jangan hanya memberi saran, membuat mockup, mengganti warna, atau berhenti di rencana. Gunakan hasil analisis sebagai kontrak implementasi, lakukan discovery, perubahan bertahap, verifikasi, dan handover. Jangan menganggap contoh layout, status ilustratif, dan angka dalam dokumen sebagai data produksi.

---

## 0. Mandat, tujuan, ruang lingkup, dan prioritas sumber kebenaran

### 0.1 Peran agent

Bertindak sebagai Senior System Analyst, Product/UX Designer, UI Engineer, dan Frontend Software Engineer. Posisikan juga diri sebagai pemilik toko spare part dan pemilik bengkel yang menggunakan aplikasi setiap hari. Pahami kebutuhan pengguna dahulu, kemudian petakan data, status, tindakan, navigasi, layout, dan visual. Pertahankan kontrak bisnis SERVIO. Bangun antarmuka task-oriented, bukan panel admin yang memamerkan isi database.

### 0.2 Tujuan akhir yang harus tercapai

Saat pengguna membuka halaman, ia segera memahami:
1. Di mana ia berada dan apa fungsi halaman tersebut.
2. Informasi apa yang penting saat ini.
3. Mana yang perlu ditangani, mana yang cukup dipantau, dan siapa yang harus bertindak.
4. Tindakan apa yang dapat dilakukan sekarang, serta akibatnya.
5. Di mana melihat rincian, tanpa seluruh kompleksitas sistem ditampilkan sekaligus.

Target pengujian pemahaman awal: dalam sekitar lima detik melihat halaman, pengguna dapat mengenali tujuan halaman dan informasi/tindakan utama. Ini target usability yang harus diuji, bukan jaminan hasil. Jangan menjejalkan seluruh konten di atas fold; prioritaskan bagian operasional yang paling mendesak.

### 0.3 Scope

**Dalam ruang lingkup:** seluruh workspace Merchant dan Provider Jasa, app shell, navigasi, landing Dasbor, daftar dan detail pesanan/pekerjaan, jadwal, katalog, stok, teknisi, form, chat, notifikasi, purnajual, ulasan, keuangan, laporan/analitik, pengaturan, UX copy, visual design, state loading/empty/error, mobile, kompatibilitas deep link, dan regresi.

**Di luar scope tanpa persetujuan:** migrasi backend Laravel/microservices ke Next.js full-stack, redesign halaman publik/pelanggan/teknisi/admin, membangun ulang payment/escrow/settlement, inventory, booking, tracking, warranty, chat, atau sistem baru; mengubah schema DB, enum, kontrak API, aturan harga/fee/pembayaran/pencairan, hak akses, constraint, atau keamanan; mengganti framework/library besar atau deploy produksi. Jangan menambah Kanban, CRM, marketing, funnel conversion, event, AI assistant, atau fitur lain hanya untuk meniru referensi. Pertahankan workflow dan stack proyek saat ini.

### 0.4 Urutan sumber kebenaran

1. Instruksi repository, keamanan, otorisasi/scope organisasi, kontrak bisnis dan backend terverifikasi.
2. Keputusan navigasi, UX, fungsi, layout dan acceptance criteria V2 dalam dokumen ini, menggantikan rancangan UI V1 (terutama jumlah menu, flat sidebar, penempatan analitik, layout Dasbor).
3. Brand guideline resmi SERVIO dan design.md aktual: gunakan aset, token, font, komponen existing; V2 mengarahkan penggunaan token dan mengusulkan token turunan untuk kebutuhan workspace bila belum ada. Jangan buat dua design system. Jika terjadi konflik visual, pertahankan identitas resmi, pilih padanan token existing dan catat penyelarasan.
4. Komponen atau pola existing yang tetap sesuai tujuan di atas.

Jika dokumen ini menyebut fitur, metrik, pilihan atau tindakan yang belum didukung, jangan mengarang. Telusuri implementasi yang sah, pertahankan kemampuan existing, hilangkan hanya elemen tambahan yang tidak mempunyai data/fungsi, dan catat gap. Jika perubahan kontrak bisnis diperlukan, minta keputusan; lanjutkan pekerjaan lain yang aman. Jangan menggunakan V1 untuk menghidupkan kembali submenu atau keputusan lama yang sudah direvisi.

### 0.5 Hard rules (non-negotiable)

- Tidak menghapus fungsi yang sudah ada demi estetika. Buat peta fitur lama → tujuan baru; pertahankan akses, validasi dan deep link sebelum menyembunyikan menu lama.
- Tidak ada angka hardcoded, foto palsu untuk record aktual, data dummy, grafik simulasi produksi, default finansial yang dikarang, fake API, tombol/filter/tab mati, pesan sukses sebelum server mengonfirmasi, atau menyamarkan error menjadi 0.
- UI membaca state sah dan izin; tidak menciptakan status/transisi baru atau memintas validasi server. Kondisi terpisah (transaksi, pembayaran, penugasan, kunjungan, pengerjaan, pengiriman, settlement, garansi) jangan disamakan.
- Auth, role guard, scope toko/bengkel, visibilitas data sensitif, session dan logout tidak boleh rusak. Jangan menyamakan akun aktif dengan kesiapan teknisi.
- Bahasa antarmuka WAJIB bahasa Indonesia biasa (lihat Bab 6). User tidak perlu mengetahui database, endpoint, raw enum, API, service/port, ledger, versi modul, kode error, atau istilah developer. Bahasa teknis boleh di kode, catatan kerja, laporan agent, bukan UI.
- Tidak menjalankan mutasi berisiko pada produksi, mengirim chat nyata, memicu refund/payout, mengubah data bisnis untuk testing, atau memasukkan kredensial/token/data pelanggan dalam kode, fixture, screenshot/laporan. Gunakan lingkungan uji dan data aman; jangan deploy tanpa permintaan.
- Jangan menyalin persis antarmuka aplikasi pihak ketiga. Adaptasi prinsip grid dan hierarki referensi; pertahankan merek SERVIO.
- Satu fungsi pengelolaan memiliki satu lokasi utama. Shortcut boleh merujuk lokasi yang sama. Tidak ada duplikasi submenu/tab/route/button yang mengelola hal identik.
- Untuk setiap record, satu tindakan utama yang sah di konteksnya; aksi tambahan sekunder, tindakan berisiko dengan tinjauan/konfirmasi. Tidak menyembunyikan tindakan penting melalui hover atau scroll horizontal.
- Lakukan perubahan minimal yang bermakna, reusable, role-aware. Jangan menimpa perubahan lokal pengguna, menghapus route/fitur karena terlihat jarang digunakan, atau merombak file lain.
- Jangan mengklaim selesai tanpa bukti build, tes, inspeksi fungsi dan UI. Jika tidak dapat diuji, tulis status dan alasannya.

---

## 1. Hasil konsolidasi audit dan enam tahap analisis

Dokumen V2 dibuat setelah penerapan awal V1 dan audit desktop ulang Merchant serta Provider. Temuan berikut adalah observasi antarmuka, bukan bukti kesalahan database atau kebocoran data. Verifikasi ulang di repo/lingkungan aman. Jangan menggunakan nama toko, angka, ID pesanan atau hasil screenshot audit sebagai fixture produksi.

| Temuan setelah implementasi awal | Dampak | Keputusan V2 |
|---|---|---|
| Sidebar anak menu dan tab lokal mengarah ke fungsi yang sama; Jadwal Provider juga tampil sebagai aksi header. | Pengguna tidak tahu navigasi mana yang perlu dipakai. | Flat sidebar, 8 menu Merchant dan 9 menu Provider; tab lokal hanya dalam konteks yang sama. Jadwal hanya tab Pekerjaan dan shortcut dari Dasbor/record. |
| Dasbor sudah punya KPI dan antrean tindakan, tetapi blok luas ditumpuk vertikal dan workspace hampir seluruhnya putih. | Banyak scroll, informasi penting saling bersaing. | Workspace F3F7FB (token turunan), surface putih, 12-col grid, pasangan blok 7/5, icon pastel, warna/status brand. Tiap blok berguna. |
| Menu dan tema/sidebar berubah antarhalaman; beberapa judul dan identitas berulang. | Pengguna kehilangan orientasi. | App shell tunggal role-aware, identity benar, active state stabil; tidak ada sidebar berbeda pada detail. |
| Merchant: default Perlu Diproses kosong meski ada pesanan siap dikirim; kembali dari detail kehilangan tab/filter. | Pekerjaan terlewat. | Queue Perlu Ditangani berdasarkan aksi sah, semua jenis kerja termasuk pengiriman; pertahankan konteks dan URL/query. |
| Katalog/stok/layanan/teknisi terlalu banyak KPI, kolom dan aksi; sebagian tombol terpotong. Form pengajuan kategori berdampingan dengan riwayat. | Aktivitas sederhana terasa rumit. | Daftar inti 5–6 kolom, aksi penting terlihat, overflow untuk aksi jarang; riwayat pengajuan sebagai default, buka form saat diminta. |
| Detail jasa: tahapan visual sudah ada, namun status pembayaran diagnosis, penugasan, penerimaan dan CTA bisa terlihat bertentangan; panel tindakan di bawah fase. | Provider tidak tahu tindakan yang sah. | Verifikasi guard, tampilkan panel tindakan pertama, pisahkan dimensi status; lima fase hanyalah presentasi, 14 tahap tetap terakses. |
| Purnajual: kasus selesai tampak membutuhkan perhatian; label raw status; Ulasan perlu jalur jelas. | Salah prioritas, istilah tidak dipahami. | Daftar kasus dengan antrean aksi benar, filter status, detail kanonik, tab Ulasan yang berfungsi. |
| Keuangan: banyak submenu/tab, badge/istilah versi teknis, dana tertahan bercampur riwayat dana dilepas; indikasi perbedaan settlement dan S-Pay. | Risiko salah memahami dana. | Satu domain Keuangan dengan subview semantik; definisi/pemetaan angka dan scope, jangan gabung saldo yang belum terbukti setara. |
| Identitas toko pada satu halaman purnajual tampak berbeda dengan identitas usaha aktif. | Risiko salah konteks organisasi. | Prioritas P0: telusuri sumber identitas dan scope. Jangan simpulkan kebocoran; bila terkonfirmasi pelanggaran, hentikan bagian berisiko dan eskalasi. |
| Pengaturan memiliki sidebar anak + tab panjang; area layanan banyak checkbox; visual form produk/jasa halaman penuh sudah lebih baik. | Kesulitan menavigasi pengaturan. | Form per topik, label singkat, pencarian wilayah, field kondisional. Pertahankan perbaikan yang sudah baik. |
| Sebagian istilah mentah seperti SERVICE_EXECUTION, ISSUE_RECURRED, IN_RESOLUTION, APPROVED, FINANCE V3, nama microservice/port; chart laporan ruang terlalu kosong. | User dihadapkan pada bahasa sistem. | Audit semua copy, label Indonesia alami; chart adaptif dengan data nyata dan periode. |

### 1.1 Tahap 1: Business & User Needs

Merchant = Commerce Operations Center. Pemilik/pengelola toko ingin mengetahui pesanan baru, barang siap dikirim, stok menipis, pertanyaan pembeli, retur, uang hasil penjualan dan performa produk. Pekerjaan hariannya adalah memenuhi pesanan dan menjaga barang tersedia, bukan membaca semua statistik.

Provider Jasa = Service & Workforce Operations Center. Pemilik/pengelola bengkel ingin mengetahui permintaan baru, pekerjaan belum ditugaskan, siapa yang siap/layak menjadi teknisi, jadwal hari ini, pekerjaan berlangsung/tertunda, klaim dan hasil pendapatan. Fokusnya koordinasi pekerjaan dan manusia, bukan semata grafik pendapatan.

| Kebutuhan nyata | Merchant | Provider | Prioritas |
|---|---|---|---|
| Apa yang harus dikerjakan? | Pesanan dan stok bermasalah | Permintaan, assignment, jadwal | Harian/utama |
| Memenuhi permintaan | Siapkan dan kirim barang | Konfirmasi, tentukan teknisi, pantau pekerjaan | Harian/utama |
| Mengelola sumber daya | Produk, stok, varian | Katalog layanan, teknisi, kehadiran, lokasi | Harian/berkala |
| Komunikasi | Pembeli | Percakapan operasional yang sah | Harian |
| Menangani masalah | Retur, refund, garansi | Klaim, garansi, refund jika berlaku | Situasional |
| Reputasi | Ulasan produk/toko | Ulasan jasa/bengkel/teknisi | Berkala |
| Dana | Hasil jual, settlement, S-Pay | Hasil jasa, kewajiban/settlement, S-Pay | Berkala |
| Evaluasi | Laporan penjualan | Analitik usaha dan layanan | Berkala |
| Konfigurasi | Toko, pengiriman, kategori | Bengkel, area, operasional, booking, pengiriman, kategori | Sesekali |

Referensi desain pemilik: ecommerce dashboard untuk informasi penjualan/stok, layout asimetris dan kartu berwarna dari Visualboard, pola task/team management dari Taskify untuk provider. Ambil prinsip komposisi dan hierarki; jangan menyalin interface, menambah ilustrasi promo, funnel, marketing, kalender/kanban baru, persentase progres atau workload tidak valid. Pola seller center dan field service management adalah inspirasi, bukan bukti fitur wajib.

### 1.2 Hasil tahap 2–6 yang dikunci

- **Tahap 2 Feature Mapping:** semua fitur tetap mempunyai rumah utama dan jalur kontekstual (Bab 2).
- **Tahap 3 IA:** 8 menu Merchant / 9 menu Provider; sidebar flat. Dasbor berbeda dari Laporan/Analitik. Performa Layanan pindah ke Analitik. Notifikasi topbar; assignment dan pengiriman transaksi di detail.
- **Tahap 4 User Flow & Business Rules:** status dan peran dipisah; antrean tindakan berdasarkan aksi sah; UI tidak mengganti state machine, inventory atau finansial.
- **Tahap 5 Page Spec:** halaman mempunyai tujuan dan tipe layout; dasbor grid operasional; daftar data tanpa statistik berlebihan; detail dengan tindakan pertama; form panjang full page; shared workspace.
- **Tahap 6 Visual:** Modern Operational Workspace, trusted/professional/human-centered, warna SERVIO resmi, sidebar terang, workspace berbeda dari card, tipografi/spacing/status konsisten, aksesibilitas.
- **Tahap 7:** dokumen implementasi ini, dilaksanakan secara bertahap dengan gerbang verifikasi dan bukti uji.

---

## 2. Information Architecture & Feature Placement (final target)

### 2.1 Aturan hierarki

Sidebar = pindah konteks bisnis; Tab = bagian fungsional dengan satu konteks; Filter = kondisi dari dataset yang sama; Detail = satu objek kanonik; Action = tindakan. Status pesanan adalah filter, bukan submenu. Tab lokal hanya jika benar-benar ada beberapa fungsi. Jangan menduplikasi tab ke sidebar. Pada detail/form, sidebar induk tetap aktif. Deep link dari dashboard, chat, notif, atau tautan yang dibagikan menuju record/filter yang benar. Kembali dari detail mempertahankan tab, filter, pencarian, pagination dan konteks (URL atau state sesuai router). Jangan membuat default Semua memaksa pengguna mencari data yang sudah dituju.

### 2.2 Merchant — 8 menu utama (urutan final)

~~~text
Dasbor
Pesanan
  Daftar Pesanan → Detail Pesanan
Produk
  Katalog Produk → Tambah/Edit
  Stok → Detail/Batch/Riwayat/Tambah Stok
  Pengajuan Kategori → Form/Detail
Pesan
Purnajual & Ulasan
  Retur | Refund | Garansi | Ulasan
Keuangan
  Ringkasan | Pendapatan & Pencairan | Dompet S-Pay | Riwayat Transaksi
Laporan Penjualan
Pengaturan
  Profil Toko | Pengiriman
~~~

Inden di atas menunjukkan halaman/tab/detail INTERNAL, bukan sidebar yang terlihat. Profil dapat memiliki bagian alamat/kontak, identitas/legalitas, jam operasional atau konfigurasi lain yang benar-benar ada; jika terlalu panjang, sediakan section/subview yang jelas di Pengaturan. Rekening dikelola satu kali di Keuangan apabila objeknya sama. Laporan Penjualan default satu halaman berfilter periode; tab Performa Produk hanya bila laporan independen memang ada dan memerlukan layar berbeda.

| Fitur Merchant asli / existing | Tujuan utama | Jenis & akses |
|---|---|---|
| Dasbor Toko | Dasbor | Landing; ringkasan dan shortcut |
| Pesanan Toko | Pesanan | Daftar, filter, detail |
| Pemenuhan dan pengiriman | Detail Pesanan | Action sah, tracking; bukan menu konfigurasi |
| Katalog Produk | Produk → Katalog Produk | Tab, CRUD/form, varian, foto, status/arsip/pulihkan |
| Manajemen Stok | Produk → Stok | Tab, stok masuk, batch, FIFO, riwayat/mutasi |
| Pengajuan Kategori | Produk → Pengajuan Kategori | Tab, form, hasil/riwayat |
| Pesan/Chat Pembeli | Pesan | Inbox, chat dari pesanan |
| Retur | Purnajual & Ulasan → Retur | Tab, detail kasus |
| Refund/pengembalian dana | Purnajual & Ulasan → Refund | Tab, detail terkait; transaksi dana terkait tetap tertaut |
| Garansi | Purnajual & Ulasan → Garansi | Paket dan Riwayat sebagai subview |
| Penilaian & Ulasan | Purnajual & Ulasan → Ulasan | Tab, rating, balasan sah |
| Pencairan & Saldo (settlement) | Keuangan → Pendapatan & Pencairan | Subview dana, rekening, pencairan, historis. Pisahkan bila mekanisme berbeda. |
| Dompet S-Pay | Keuangan → Dompet S-Pay | Tab, saldo/mutasi dan tindakan sah |
| Riwayat dana | Keuangan → Riwayat Transaksi | Tampilkan jenis dan sumber dana dengan jelas |
| Laporan Penjualan | Laporan Penjualan | Menu mandiri, filter/metrik/grafik/tabel |
| Profil Toko | Pengaturan → Profil Toko | Tab/section konfigurasi asli |
| Pengaturan Pengiriman | Pengaturan → Pengiriman | Tab, konfigurasi global |
| Notifikasi dan akun | Topbar | Global action; bukan sidebar |

### 2.3 Provider — 9 menu utama (urutan final)

~~~text
Dasbor
Pekerjaan
  Pesanan Jasa → Detail Pekerjaan → Tugaskan Teknisi (kontekstual)
  Jadwal → Detail Pekerjaan yang sama
Layanan
  Katalog Layanan → Tambah/Edit
  Pengajuan Kategori → Form/Detail
Teknisi
  Daftar Teknisi → Detail | Kehadiran | Lokasi | Rekap
Pesan
Purnajual & Ulasan
  Klaim | Garansi | Ulasan
  Refund jasa tetap terakses dari klaim, atau tab Refund bila workflow independen
Keuangan
  Ringkasan | Pendapatan & Pencairan | Dompet S-Pay | Riwayat Transaksi
Analitik
  Ringkasan | Performa Layanan
Pengaturan
  Profil Bengkel | Operasional | Area Layanan | Booking | Pengiriman
~~~

Penugasan merupakan aksi pada pekerjaan, bukan submenu. Nama Pekerjaan dipilih untuk mencakup seluruh lifecycle jasa, bukan hanya transaksi awal. Tab Performa Layanan dipindah dari Layanan ke Analitik (shortcut dari katalog/detail menuju laporan terkait boleh). Rekap individu teknisi tetap di Teknisi. Pengajuan refund jasa berdasarkan kontrak lama Klaim & Refund jangan hilang; pertahankan akses di Klaim bila satu workflow, tab Refund bila proses independen. Jika tab Pengiriman/Booking tertentu tidak ada pada role, verifikasi dan jangan membuat fungsi palsu.

| Fitur Provider asli / existing | Tujuan utama | Jenis & akses |
|---|---|---|
| Dasbor Analitik | Dasbor dan Analitik | Pisahkan operasional/analisis |
| Pesanan & Penugasan | Pekerjaan → Pesanan Jasa → Detail | Tab/record/action sah |
| Jadwal pekerjaan | Pekerjaan → Jadwal | Agenda, detail kanonik |
| Katalog Layanan | Layanan → Katalog Layanan | Tab, form/CRUD |
| Performa Layanan | Analitik → Performa Layanan | Tab analitik; kompatibilitas query lama |
| Pengajuan Kategori | Layanan → Pengajuan Kategori | Tab, taxonomy jasa asli |
| Manajemen Teknisi | Teknisi → Daftar Teknisi | Tab/detail/undang/status |
| Kehadiran, jam check-in | Teknisi → Kehadiran | Tab/config kontekstual |
| Lokasi/radar | Teknisi → Lokasi | Tab, peta jika tersedia |
| Rekap pekerjaan teknisi | Teknisi → Rekap | Tab, riwayat |
| Chat Operasional | Pesan | Inbox dan shortcut kontekstual |
| Klaim | Purnajual & Ulasan → Klaim | Tab dan detail |
| Refund jasa jika ada | Purnajual & Ulasan → Klaim/Refund | Akses bersyarat sesuai objek |
| Garansi | Purnajual & Ulasan → Garansi | Paket/Riwayat |
| Ulasan Pelanggan | Purnajual & Ulasan → Ulasan | Tab, target sah |
| Keuangan, settlement, pencairan | Keuangan → Pendapatan & Pencairan | Dana tertahan/kewajiban, bank, pencairan |
| S-Pay dan mutasi | Keuangan → Dompet S-Pay/Riwayat Transaksi | Tab, sumber dipisah |
| Profil Bengkel | Pengaturan → Profil Bengkel | Profil, kontak, legalitas |
| Jam operasional | Pengaturan → Operasional | Tab |
| Area Layanan | Pengaturan → Area Layanan | Tab |
| Booking/config pemesanan | Pengaturan → Booking | Tab konfigurasi, bukan agenda |
| Pengiriman/config | Pengaturan → Pengiriman | Tab jika didukung |
| Notifikasi dan akun | Topbar | Global action |

### 2.4 Baseline route yang pernah teramati; verifikasi di repo terbaru

Jangan memaksakan URL baru jika route lama berjalan baik. Pindahkan kepemilikan navigasi, gunakan route lama, alias/redirect kompatibel, query parameter atau subview sesuai arsitektur existing. Jangan menetapkan path berikut sebagai kontrak API. Pertahankan query seperti tab=performa dan deep link lama; apabila tujuan baru berbeda, arahkan ke halaman/tab baru yang tepat, dengan scope/auth tetap berlaku.

| Merchant existing | Tujuan V2 |
|---|---|
| /merchant/dashboard | Dasbor |
| /merchant/orders | Pesanan, detail satu record |
| /merchant/products | Produk → Katalog |
| /merchant/stocks | Produk → Stok |
| /merchant/taxonomy-request | Produk → Pengajuan Kategori |
| /merchant/chat | Pesan |
| /merchant/warranty | Purnajual & Ulasan → Retur/Refund/Garansi sesuai link |
| /merchant/reviews | Purnajual & Ulasan → Ulasan |
| /merchant/settlement | Keuangan → Pendapatan & Pencairan, jika masih berlaku |
| /merchant/spay | Keuangan → S-Pay/Subview sesuai konteks |
| /merchant/reports | Laporan Penjualan |
| /merchant/profile | Pengaturan → Profil Toko/destinasi section |
| /merchant/shipping-settings | Pengaturan → Pengiriman |

| Provider existing | Tujuan V2 |
|---|---|
| /provider/dashboard | Dasbor, analitik dipisah via route/view sah |
| /provider/orders dan detail /provider/orders/:id | Pekerjaan → Pesanan Jasa / Detail |
| /provider/services | Layanan → Katalog/Pengajuan; query Performa diarahkan ke Analitik |
| /provider/workers | Teknisi → Daftar/Kehadiran/Lokasi/Rekap |
| /provider/chat | Pesan |
| /provider/warranty | Purnajual & Ulasan → Klaim/Refund/Garansi |
| /provider/reviews | Purnajual & Ulasan → Ulasan |
| /provider/spay | Keuangan → Subview yang sesuai |
| /provider/profile | Pengaturan → tab/section sesuai konteks |
| Notifikasi | Topbar dan target record/filter |

Jika route aktual sudah berubah dari audit, inventaris yang aktual lebih berwenang. Jangan menghapus route lama hanya karena sudah tidak menjadi sidebar. Pastikan browser Back/Forward, bookmark, dan klik notifikasi tetap bekerja.

---

## 3. User Flow & Business Rules (kontrak perilaku)

### 3.1 Aktor, otorisasi, dan monitoring

| Aktor | Tanggung jawab |
|---|---|
| Pelanggan | Memesan, membayar, memberi persetujuan biaya, konfirmasi/keluhan/ulasan sesuai aturan |
| Merchant | Barang, katalog/stok, pemenuhan, pengiriman, penanganan kasus dan dana sesuai hak |
| Provider | Penawaran jasa, konfirmasi, penugasan, koordinasi jadwal, monitoring, purnajual/keuangan |
| Teknisi | Respons tugas, kunjungan, diagnosis dan pengerjaan sesuai kewenangan |
| Kurir/integrasi | Informasi pengiriman yang sah |
| Admin/Finance/sistem | Verifikasi, resolusi kasus, dana, otomatisasi berdasarkan aturan |

Monitoring bukan hak melakukan tindakan pihak lain. Tidak boleh memberi Provider tombol "Setujui biaya pelanggan", "Teknisi tiba" atau "Selesaikan servis" jika kontrak tidak memberi hak. Jangan menyediakan action pengembalian dana yang hanya dapat dilakukan Admin/Finance. Untuk setiap action verifikasi: enum/state asli → role/scope → prasyarat → mutation/API → hasil sah → keadaan setelahnya → penanganan error/stale/timeout.

### 3.2 Aturan queue, status dan data (BR-G)

- BR-G01: Queue Perlu Ditangani = record dalam scope organisasi saat ini, belum final, membutuhkan respons role tsb, dan terdapat tindakan sah untuk kondisi aktual. Bila tidak dapat menentukan dengan data kontrak, jangan tampilkan count palsu; gunakan default Semua yang jelas dan catat gap. Tindakan opsional seperti lihat detail tidak membuat semua record actionable.
- BR-G02: Menunggu pihak lain berbeda dari perlu tindakan merchant/provider. Tulis "Menunggu respons teknisi", "Menunggu pelanggan menyetujui biaya", atau "Menunggu pembayaran" sesuai data.
- BR-G03: Count KPI/queue/shortcut dan filter tujuan harus sejajar scope, periode, status, dan definisi. Kategori yang overlap jangan dijumlahkan sebagai total unik.
- BR-G04: Pisahkan status transaksi, pembayaran, pengiriman/kunjungan, teknisi/assignment, penyelesaian, dana dan garansi. Status tak terpetakan → "Status belum dapat ditampilkan", data lain yang sah tetap tampil, refresh aman; tidak menawarkan tindakan tak terverifikasi. Log teknis aman hanya internal.
- BR-G05: Action yang mengubah nilai mengikuti mutation/validasi existing. Cegah double-submit, feedback in-flight, refetch/invalidate record/list/dashboard dan sumber terkait setelah sukses. Saat stale/conflict, periksa ulang dan jelaskan perubahan. Timeout hasil tidak diketahui → verifikasi status sebelum retry; jangan retry mutasi dana secara buta.
- BR-G06: Informasi keberhasilan, resi/assignment, pengiriman/pencairan/refund hanya setelah hasil sah. Jika gagal, pertahankan input dan state terakhir; tampilkan solusi nyata.
- BR-G07: Aksi destruktif/finansial perlu review hasil dan konsekuensi sesuai kebijakan. Otorisasi server tetap berlaku walau UI menyembunyikan tombol.
- BR-G08: Bedakan angka nol yang benar, data tidak ada, sedang dimuat, dan gagal. Tidak mengisi default harga/stok/garansi/jadwal/kesiapan yang belum disetujui pengguna atau bukan aturan valid.
- BR-G09: Pertahankan auth/session, role guard, scope organisasi dan data sensitif. Identitas usaha pada header, detail, daftar, metrik dan izin harus berasal dari konteks terverifikasi. Jangan menyembunyikan mismatch dengan label hardcoded.
- BR-G10: Peran tampilan dan pesan Indonesia yang awam tidak mengubah enum backend. Definisi bisnis tetap sama.

Alur global: login → role valid → Dasbor sesuai role → queue/shortcut atau pilih konteks menu → daftar/record → cek tindakan yang sah → review → submit → server mengonfirmasi → refresh data terkait dan tampilkan hasil. Jika menunggu, pantau; jika error, pertahankan konteks dan berikan tindakan yang aman.

### 3.3 UF-M01 Pesanan produk dan pengiriman

Alur normal konseptual (bukan enum atau urutan pembayaran baru):
Pelanggan memesan → syarat transaksi/pembayaran diverifikasi → merchant tinjau barang, stok, ongkir → proses sesuai guard → siapkan/kemas → siap kirim jika status didukung → pilih pengiriman sah → dikirim → barang tiba → kewajiban penyelesaian terpenuhi → pesanan selesai → finansial/purnajual.

| Kondisi bisnis (label UI indikatif) | Tindakan pengguna | Syarat |
|---|---|---|
| Menunggu pembayaran | Pantau | Jangan tawarkan proses jika tidak sah |
| Pesanan baru memenuhi syarat | Proses Pesanan/Tinjau | Otorisasi dan guard aktual |
| Diproses/dikemas | Siapkan/Lanjutkan proses | Jangan melewati tahap wajib |
| Siap Dikirim | Atur Pengiriman | Metode, biaya, alamat, jangkauan dan status valid |
| Dalam Pengiriman | Lacak/Lihat Detail | Resi/status aktual, tidak dibuat-buat |
| Barang Tiba | Pantau/aksi valid | Penyelesaian sesuai kontrak |
| Selesai | Lihat Detail/Kasus terkait | Bukan perlu tindakan otomatis |
| Dibatalkan | Lihat Riwayat | Alasan, dampak dan status sah |

BR-M01 scope toko; BR-M02 proses mengikuti kelayakan transaksi/pembayaran; BR-M03 stok/reservasi valid; BR-M04 pengiriman hanya bila diizinkan; BR-M05 kurir/ongkir mengikuti konfigurasi sah; BR-M06 barang tiba/selesai tidak selalu dana tersedia; BR-M07 pembatalan sesuai kewenangan, alasan dan tahap yang diizinkan; BR-M08 cegah proses atau pengiriman ganda.

Alternatif: stok tidak cukup → jelaskan kendala dan pilihan sah (tolak/batal/penanganan sesuai kontrak), bukan menambah stok otomatis; kurir tidak tersedia → pilih opsi valid atau tangani kendala; salah/ubah status dari perangkat lain → refresh; timeout pengiriman → cek hasil, jangan membuat resi palsu. Tracking internal/toko dan eksternal hanya bila fitur ada. Alamat panjang/biaya detail masuk Detail Pesanan. Retur/refund terkait tautkan kasus, bukan duplikasi proses.

### 3.4 UF-M02 Katalog, UF-M03 Stok, UF-M04 Kategori, UF-M05 Pengiriman

**Katalog:** Produk → Katalog → Tambah/Edit → jenis/kategori/subkategori, nama, merek/OEM/deskripsi/atribut existing, media, harga/varian, stok awal sesuai proses, garansi → validasi → simpan/publikasikan sesuai kemampuan → kembali dengan data terbaru. Produk tunggal tidak dipaksa mempunyai varian; pengaturan kondisional. Pertahankan arsip/aktif/nonaktif/pulihkan/draf jika ada, SKU, foto utama/varian, jenis atribut. Perubahan harga tidak mengubah kontrak pesanan lama secara sepihak. Stok existing dikelola melalui jalur inventory yang sah; jangan bypass ledger.

**Stok:** Dasbor peringatan stok/Katalog → Stok terfilter produk/varian → Tambah Stok/form → kuantitas dan field batch yang wajib → validasi → catatan stok masuk → data ulang. Pertahankan FIFO, batch, riwayat, reserved/available/physical stock dan mekanisme pengurangan/pengembalian aktual. Tidak membuat stok negatif, mengurangi/mengembalikan dua kali, atau mengubah angka UI saja. Rumus, threshold menipis, kapan stok direservasi/dikurangi/dilepas harus diverifikasi, bukan diasumsikan. Pembatalan mengikuti mekanisme existing. Batch/biaya/expiry hanya sesuai field asli.

**Kategori:** Katalog/form → jika kategori valid gunakan; jika belum, Ajukan Kategori → tipe/domain, induk bila diwajibkan, nama, alasan/bukti bila diperlukan → kirim → pantau status → gunakan setelah disahkan; ditolak → alasan/opsi melanjutkan sesuai kontrak. Jangan membuat master kategori langsung atau memakai pending sebagai kategori resmi. Jaga input form yang belum disimpan sejauh aman; jangan mengklaim draft persisted bila tidak ada.

**Pengiriman:** Pengaturan → Pengiriman mengubah metode/status, asal, area/radius, tarif bertingkat, aturan/simulasi existing. Detail Pesanan → Atur Pengiriman untuk satu transaksi sesuai izin. Jangan mencampur konfigurasi global dengan tindakan satu pesanan, mengarang formula ongkir/hasil estimasi, memaksakan kurir, atau mengubah biaya transaksi yang sudah disepakati secara sepihak. Validasi km, Rp, batas interval, konflik jangkauan dan field existing.

### 3.5 UF-P01 Pekerjaan jasa — 14 tahap dalam 5 fase visual

Pertahankan seluruh state machine existing; 5 fase berikut adalah kelompok visual, bukan perubahan enum, penambahan step wajib, atau linear progress 100%. Tahapan semantik pernah teramati:
| Fase visual | Tahap detail |
|---|---|
| 1. Pemesanan | 1 Booking & Survei; 2 Konfirmasi Toko/Bengkel |
| 2. Penugasan & Jadwal | 3 Penugasan Teknisi; 4 Respons Teknisi; 5 Jadwal Servis |
| 3. Survei & Diagnosis | 6 Teknisi OTW (gunakan label "Teknisi dalam perjalanan"); 7 Teknisi Tiba; 8 Diagnosis Unit; 9 Persetujuan Biaya |
| 4. Pengerjaan | 10 Pengerjaan Servis; 11 Servis Selesai |
| 5. Penyelesaian | 12 Pelunasan Tagihan; 13 Kunjungan Ditutup; 14 Selesai & Garansi |

Verifikasi pemetaan semantik dengan enum/backend; detail 14 tahapan tetap bisa dilihat dalam timeline/expandable. Tahap yang tidak berlaku, dilewati, dibatalkan atau diulang harus ditampilkan sesuai data, bukan dianggap completed. Jenis free/paid survey, diagnosis saja, pengerjaan langsung, jam/kunjungan, pembayaran dan persetujuan dapat bercabang; jangan memaksa seluruh pekerjaan melewati urutan identik.

Alur konseptual: pelanggan booking → syarat terpenuhi? jika belum tunggu → provider tinjau dan konfirmasi jika memenuhi syarat, tolak sesuai izin → penugasan diizinkan? jika belum jelaskan → pilih teknisi → teknisi menerima/menolak/kedaluwarsa sesuai kontrak → jadwal/kunjungan → diagnosis/estimasi → persetujuan biaya dan syarat pembiayaan sesuai jenis jasa → pengerjaan atau resolusi diagnosis saja/batal → servis selesai → validasi pelunasan/penutupan → transaksi selesai → garansi/settlement sesuai kebijakan.

BR-P01 scope bengkel; BR-P02 konfirmasi sesuai booking/ketersediaan/pembayaran yang wajib; BR-P03 assignment hanya jika guard; BR-P04 kandidat eligible sesuai backend; BR-P05 tugas dikirim berbeda dari tugas diterima; BR-P06 jadwal berubah sesuai otorisasi existing; BR-P07 diagnosis/bukti berdasarkan data sah; BR-P08 persetujuan pelanggan tidak boleh diasumsikan; BR-P09 jangan melompati persetujuan/pembayaran wajib; BR-P10 servis selesai ≠ transaksi selesai; BR-P11 aktivasi garansi sesuai kontrak; BR-P12 transaksi selesai ≠ saldo otomatis dapat ditarik.

| Kondisi aktual | Aktor yang mungkin harus beraksi | Panel tindakan provider |
|---|---|---|
| Booking memenuhi syarat dan belum dikonfirmasi | Provider | Tinjau/Konfirmasi jika sah |
| Belum memenuhi persyaratan (contoh pembayaran) | Pelanggan/sistem atau role sah | Jelaskan apa yang ditunggu; action hanya jika kontrak mengizinkan |
| Perlu penugasan | Provider | Tugaskan Teknisi |
| Menunggu respons penugasan | Teknisi | Pantau respons; tindakan ulang hanya jika sah |
| Jadwal/kunjungan | Aktor sesuai hak | Tampilkan jadwal dan status; edit hanya jika didukung |
| Diagnosis sedang berjalan | Teknisi | Pantau |
| Biaya perlu disetujui | Pelanggan | Menunggu persetujuan biaya |
| Pengerjaan berjalan | Teknisi | Pantau |
| Servis selesai, belum lunas | Pelanggan/sistem | Status pengerjaan selesai, status pembayaran belum lunas; tindakan sah bila ada |
| Penyelesaian/garansi | Aktor sesuai aturan | Tampilkan hasil dan akses riwayat/kasus |
| Batal/diagnosis saja | Pihak sesuai kontrak | Informasi alasan dan kewajiban aktual; jangan paksa pengerjaan |

Kasus kritis audit: pembayaran diagnosis yang masih menunggu bersamaan dengan CTA penugasan. Buktikan guard di kode/API untuk jenis layanan terkait. Bila benar-benar diizinkan, tampilkan status pembayaran dan assignment terpisah; bila dilarang, jangan menawarkan assignment. Jangan menyimpulkan pembayaran sudah sah atau mengambil alih aturan.

Alternatif: survei gratis vs berbayar (nominal/waktu bayar/eligibility sesuai mode); pelanggan menolak estimasi (diagnosis saja, penanganan penolakan/revisi/batal jika didukung; jangan memaksa servis); teknisi menolak/timer habis (reassignment sesuai aturan); servis selesai tetapi belum lunas (dua dimensi berbeda); tidak ada kandidat (jelaskan opsi sah); pekerjaan memiliki jaminan (sesuai kelayakan). Jangan memperkenalkan auto-assignment, skor teknisi, kalender engine, persentase progress dari jumlah fase, atau state finansial baru.

### 3.6 UF-P02 Penugasan teknisi

Dasbor → filter Perlu Penugasan yang cocok → record detail → Tugaskan/Ganti Teknisi hanya bila izin → modal/drawer ringkas: ringkasan pekerjaan/jadwal/lokasi, kandidat sah, nama, kesiapan, kompetensi dan jadwal/beban relevan jika tersedia → pilih → review → konfirmasi → validasi server → pantau respons. Refresh detail, list/queue, teknisi dan jadwal yang terdampak. Aktif akun ≠ siap bertugas ≠ tersedia pada jadwal. Tampilkan alasan tidak memenuhi syarat bila diketahui; jika hanya server yang tahu, handle rejection. Tidak ada kandidat: pesan jelas, tanpa dummy. Race condition/penugasan ganda dan penolakan ditangani sesuai guard existing. Tidak memberi status "Diterima teknisi" hanya karena tugas terkirim. Aksi pada Detail Pekerjaan; data teknisi di menu Teknisi.

### 3.7 UF-P03 Monitoring, UF-P04 Jadwal, UF-P05 Teknisi, UF-P06 Layanan

**Monitoring:** Pekerjaan → detail → fase/status aktual → siapa bertanggung jawab/menunggu apa → next action jika sah atau pantau → rincian jadwal, keluhan, diagnosis, bukti, estimasi/persetujuan, pembayaran, timeline, garansi. Privasi pelanggan/lokasi dan bukti sesuai izin. Provider tidak melakukan aksi teknisi/pelanggan/Finance atas nama mereka kecuali izin existing.

**Jadwal:** Pekerjaan → Jadwal → Hari Ini/pilih tanggal → agenda berdasarkan jadwal yang ada, urut waktu → detail yang sama. Filter teknisi/status jika didukung. Tanggal/jam/timezone konsisten. Jika perubahan jadwal, slot, week view atau drag-drop tidak didukung, jangan menambah mekanisme baru. "Belum dijadwalkan" hanya jika data valid. Tidak membuat kunjungan dummy.

**Teknisi:** Daftar → undang/tambah sesuai field existing → validasi → pantau status akun; detail mengelola identitas, kompetensi, kesiapan dan penugasan terkait. Kehadiran → periode, check-in/out dan rekap; atur jam check-in secara kontekstual. Lokasi → data yang diizinkan, timestamp lokal aktual, stale state, tidak buat titik palsu. Rekap → riwayat kerja sesuai status, tautan Pekerjaan. Penangguhan/nonaktif jelaskan dampak/tugas aktif dan konfirmasi; jangan hapus riwayat. Lokasi/kehadiran tidak disalin ke merchant tanpa izin. Tidak menduplikasi fungsi assignment di manajemen teknisi.

**Layanan:** Layanan → Katalog → Tambah/Edit → pilih jenis dari master yang sah ("Pilih Jenis Layanan"), mode penawaran dan taksonomi jasa → informasi/cakupan, portofolio → tarif tetap/min-maks, survei gratis/berbayar dan nominal jika perlu → durasi/ketentuan → garansi eksplisit → validasi → simpan/aktifkan (draf jika didukung). Nama, jenis, foto, harga, rentang, durasi, garansi harus valid. Jangan mengisi jenis pertama atau tarif/garansi tanpa aturan. Product taxonomy ≠ service taxonomy jika backend membedakan. Harga/garansi transaksi lama tetap mengikuti kontrak. Performa di Analitik.

### 3.8 Shared processes (UF-S01–UF-S09)

| Flow | Alur | Aturan |
|---|---|---|
| S01 Pesan | Inbox/shortcut record → pilih percakapan → baca/balas → hasil → kembali | Reuse chat/attachment, percakapan tepat, unread state aktual, cegah double-send, input aman jika gagal. |
| S02 Purnajual | Notifikasi/queue → detail kasus → validasi/kelayakan → tinjau alasan, bukti, transaksi, tenggat → keputusan sah → resolusi/riwayat | Retur, refund, klaim, garansi mandiri statusnya. Refund berhasil tidak disimpulkan dari retur/klaim disetujui. Jangan memberi kewenangan admin/pelanggan kepada merchant/provider. |
| S03 Garansi | Tab Garansi → Paket / Riwayat → tambah/edit paket bila berhak → validasi → referensi katalog; riwayat tautkan transaksi | Paket template ≠ garansi kontrak. Perubahan paket tidak retroaktif tanpa aturan sah. |
| S04 Ulasan | Target/periode/bintang/belum dibalas bila ada → baca → balas jika berhak | Rating tanpa ulasan = "Belum ada penilaian", bukan 0,0. Pertahankan balasan dan izin. |
| S05 Keuangan | Ringkasan → sumber dana (settlement/S-Pay) → riwayat/held/pencairan/rekening → detail | Pisahkan omzet, bersih, dana tertahan, tersedia, pencairan, kewajiban dan dompet. Tidak double-count atau mengubah ledger. |
| S06 Pencairan | Dana yang memenuhi syarat → Cairkan → rekening valid → nominal → review biaya, tujuan dan hasil bersih jika ada → konfirmasi → hasil aktual → riwayat | Min/max, waktu settlement, biaya dan verifikasi rekening dari kontrak sah; jangan hardcode angka/periode atau tarik dana tertahan. Timeout cek status terlebih dulu. |
| S07 Laporan | Laporan/Analitik → periode/cakupan → metrik/grafik/tabel → detail/ekspor jika didukung | Data yang ditampilkan, filter dan ekspor harus konsisten; missing ≠ 0. |
| S08 Pengaturan | Pilih topik → ubah field → validasi → simpan → feedback | Perubahan usaha global tidak mengubah transaksi yang sudah disepakati sepihak. Unsaved changes guard, izin benar, field lengkap. |
| S09 Notifikasi | Topbar → notifikasi → target record/filter → read state | Notif informatif ≠ pekerjaan actionable. Jangan mark all read otomatis kecuali perilaku sah. |

**Finansial (wajib ekstra hati-hati):** temuan audit indikasi kebijakan settlement lama (mis. periode/fee yang mungkin berbeda) dan S-Pay. Jangan menetapkan angka fee/waktu pelepasan tanpa bukti. Jika objek terpisah, pertahankan subview/sumber dan riwayat masing-masing; jelaskan dengan bahasa sederhana. "Uang siap dicairkan" hanya saldo yang benar-benar bisa ditarik; "Dana tertahan" bukan saldo siap tarik; "Dalam pencairan" belum pasti berhasil. S-Pay bukan otomatis uang hasil transaksi yang bisa dicairkan. Kewajiban/jaminan provider jika ada dilabeli sesuai aturan. Tampilkan hubungan dana/record yang sah; tidak menjumlah lintas mekanisme yang belum setara. Verifikasi scope toko/bengkel, sumber angka, biaya, refund dan status sebelum edit finance.

---

## 4. Page Specification & Layout — standar global

### 4.1 Tipe halaman dan prioritas

| Tipe | Tujuan | Pola |
|---|---|---|
| Operational Dashboard | Apa yang terjadi dan harus dikerjakan? | KPI compact + grid action queue + ringkasan relevan |
| List Management | Menemukan dan mengelola record | Header, tab bila perlu, toolbar filter, tabel/list, pagination |
| Detail Workspace | Menyelesaikan satu record | Header, tindakan berikutnya, status/progres, konteks/detail, riwayat |
| Form Workspace | Isi/ubah data | Section jelas, field kondisional, validasi, review/simpan |
| Communication Workspace | Baca/balas | Inbox dan ruang percakapan |
| Analytics Workspace | Evaluasi periode | Filter, KPI, grafik tepat guna, tabel laporan |
| Financial Workspace | Memahami, mengelola dana | Sumber dana terpisah, status, tindakan, mutasi/history |
| Configuration Workspace | Ubah konfigurasi | Tab/section berdasarkan topik, satu form aktif |

Jangan memperlakukan semua halaman sebagai dashboard grafik/angka. Daftar operasional umumnya hanya membutuhkan data utama, toolbar dan aksi. Satu page title; subtitle hanya bila informasi yang dibutuhkan. Jangan menambah narasi yang mengulang judul, label "ADMIN", versi internal, fitur dekoratif, banner raksasa, card dalam card tanpa tujuan, nomor dekoratif, atau beberapa heading identik. Gunakan progressive disclosure untuk rincian, bukan menghilangkan fungsi. Semua label/heading pada contoh di bawah merupakan panduan copy Indonesia (lihat Bab 6).

### 4.2 App shell bersama, role-aware

~~~text
┌───────────────────┬────────────────────────────────────────────────────┐
│ Logo SERVIO       │ Identitas usaha benar / konteks      Bell  Akun     │
│ Merchant/Provider │                                                    │
├───────────────────┼────────────────────────────────────────────────────┤
│ Dasbor            │ Judul halaman                      [Aksi utama]    │
│ Pesanan/Pekerjaan │ Tab lokal (jika relevan)                            │
│ Produk/Layanan    │ Filter jika daftar/analitik                         │
│ ... menu flat     │ Konten primer                                      │
│ Pengaturan        │ Konten pendukung / detail / pagination             │
└───────────────────┴────────────────────────────────────────────────────┘
~~~

- Sidebar terang, 224–240 px, daftar satu level, icon 18–20 px, tinggi menu sekitar 44–46 px, active state soft sky+deep blue. Menu induk aktif pada detail. Tidak ada submenu, promosi, kartu performa, duplikasi navigasi di header. Nama role boleh "Toko" / "Bengkel" atau label existing yang familier; jangan tampilkan string role teknis. Logo asli aset resmi, tidak menggantinya. Collapsed + drawer sesuai lebar; label/tooltip aksesibel, fokus, tidak menyembunyikan tujuan menu pada mobile.
- Topbar tinggi 60–64 px, satu identitas toko/bengkel yang benar bila dibutuhkan, kontrol sidebar, notifikasi (count nyata), akun/profil/logout. Tidak menduplikasi identitas di beberapa zona. Search global, role switch, bantuan hanya jika sudah berfungsi. Notifikasi bukan sidebar.
- Workspace permukaan abu kebiruan F3F7FB (usulan token turunan), card putih, 24 px padding desktop/16 mobile. Grid 12 kolom, gap 16–24 px. Konten fleksibel, min-width 0 pada panel yang memerlukan shrink; tidak hardcode sidebar/content yang membuat body overflow. List/tabel cukup luas.
- Header title 24–28 px, maksimal satu aksi primer di header jika relevan; tombol lainnya sekunder. Breadcrumb/kembali hanya untuk detail, form, dan navigasi bertingkat yang bermanfaat. Jangan menumpuk judul/subjudul/badge/teks teknis. Tab singkat dan ringkas; pada ruang sempit, kontrol dapat wrap/scroll terlokalisasi tanpa menyembunyikan pilihan.
- First viewport desktop: target pada 1280/1440 lebar dengan tinggi sekitar 768–900: Dasbor judul+KPI+awal queue; daftar judul+toolbar+beberapa row/action; detail status+next action sebelum rincian; form kelompok pertama; analitik filter+KPI/awal grafik. Ini target orientasi, bukan tinggi card kaku. Jangan potong konten untuk memenuhi target.
- Di desktop grid 12: pasangan card dashboard 7/5 atau 5/7. Detail record 7/5 atau 8/4; panel next action berada SEBELUM stepper dan detail, full width compact. Jika sempit, stack sesuai prioritas. Footer/action sticky hanya jika tidak menutupi input, error, keyboard, atau pagination.

### 4.3 Standar interaksi reusable

KPI = label/nilai/unit/periode jika perlu, icon kecil dan link hanya bila destination valid. Queue = record/tindakan nyata, jangan ulang seluruh hitungan KPI sebagai kartu; preview beberapa record atau list kategori jika hanya itu data sah, beri "Lihat semua" ke filter tepat. Jika kosong, pesan ringkas; tidak perlu panel besar kosong. Semua widget klik hanya jika ada aksi/destination nyata.

Toolbar = search yang didukung, status dan periode yang diperlukan, reset dan pagination. Status adalah filter, bukan submenu; filter cepat yang dipresentasikan seperti pilihan ringkas/chips boleh. Jangan menampilkan strip status duplikat dengan select identik tanpa tujuan. Simpan filter/query saat kembali. Count per filter hanya jika valid. Ketika user memilih filter yang tidak menghasilkan data, tampilkan keadaan dan reset.

Tabel = identitas record (ID/tanggal/nama/SKU/thumbnail digabung bila masuk akal), atribut utama untuk keputusan, status, tindakan terlihat, sekitar 5–6 kolom inti; atribut tambahan di detail. Row detail lewat link yang jelas, bukan hover-only. Edit/lihat aksi rutin tetap terlihat; nonaktif/arsip/tolak administratif di overflow dengan konfirmasi. Tidak ada destructive row button menonjol pada semua record. Jika list action berisiko/harus review, arahkan ke detail, bukan mutasi cepat. Sort/filter/pagination mengikuti data/server, tidak menambah aksi bulk bila unsupported. Mobile gunakan row list responsif agar status dan aksi terlihat tanpa scroll horizontal; hanya tabel laporan yang perlu lebar boleh scroll terlokalisasi dengan identitas/aksi tetap dapat ditemukan.

Form = full page untuk katalog kompleks, label di atas input, required/field kondisional yang bermakna, inline validation, helper hanya jika membantu, review sebelum tindakan berisiko, jaga input error dan unsaved changes. Area input fisik nyaman, jangan memaksa multi-step tanpa alasan. Modal/drawer untuk tindakan singkat (assignment, restock, konfirmasi, alasan, pengajuan singkat); jangan membuat modal bersarang atau detail lengkap di modal kedua.

State/feedback = status manusiawi terpusat per domain; success hanya dari server. Skeleton dengan struktur stabil, partial failure per panel, no data vs zero, retry aman, in-flight disabled dan feedback, inline error field, toast singkat untuk sukses, error kritis persisten, expired/data hilang/akses ditolak tanpa membocorkan data. Jangan menampilkan tombol Muat Ulang merah untuk retry biasa; gunakan secondary action. (Bab 6 memerinci UX copy.)

---

## 5. Detailed Page Specification per role & shared modules

ID halaman merupakan identitas dalam spesifikasi, bukan enum/route yang perlu dipaksakan di kode. Layout skematik menunjukkan urutan, proporsi dan konten. Semua jumlah record, data grafik dan metrik wajib berasal dari backend. Tidak ada angka contoh produksi. Jika fitur di bawah tidak didukung, lanjutkan dengan pola existing yang sah dan dokumentasikan gap. Seluruh fungsi lama yang ditemukan harus dipetakan.

### 5A. MERCHANT

#### M01 — Dasbor Toko (Operational Dashboard)

Tujuan: melihat kondisi toko dan segera menemukan pekerjaan. Header "Dasbor Toko", status toko/jam operasional bila data valid, tanpa banner raksasa. Pertahankan status toko dan tindakan hanya jika diizinkan.

~~~text
Dasbor Toko                                       [status toko bila valid]
[Pesanan Baru] [Siap Dikirim] [Stok Menipis] [Saldo S-Pay]
┌────────────────────────────── 7 ──┬──────────────── 5 ──┐
│ Perlu Ditangani                   │ Peringatan Stok       │
│ Preview record: pesanan / retur   │ Nama, qty tersedia    │
│ jenis tindakan dan shortcut       │ [Kelola Stok]         │
├───────────────────────────────────┼───────────────────────┤
│ Tren Penjualan [periode]          │ Produk Terlaris       │
│ Satu chart, nilai/label waktu      │ daftar/ranked bar      │
│ [Lihat Laporan]                   │ (jika data per produk) │
└───────────────────────────────────┴───────────────────────┘
Pesanan Terakhir (tabel ringkas; link ke Pesanan)
~~~

| Blok | Data/aksi |
|---|---|
| 4 KPI kecil | Pesanan Baru (definisi jelas), Siap Dikirim (actionable shipping), Stok Menipis (threshold sah), Saldo S-Pay (saldo dompet valid; apabila sumber sebenarnya dana siap dicairkan, labeli tepat dan link ke sumber itu). Jangan menggabungkan sumber dana. |
| Queue kiri | Prioritaskan pesanan yang benar-benar perlu diproses/dikirim, retur/refund perlu tindakan jika ada. Preview record, nama/ID, kondisi, link record; count sesuai scope. Stok detail di kanan, jangan menghitung ganda. |
| Peringatan Stok kanan | Produk/varian/SKU, sisa yang valid, status menipis/habis, link terfilter/entry stok. |
| Tren kiri | 1 visual omzet/penjualan yang didefinisikan dengan periode singkat (mis. 7 hari jika didukung) dan link ke laporan. |
| Produk Terlaris kanan | Nama, unit terjual, peringkat sesuai data/periode yang sama, opsional thumbnail aktual. Jika tidak ada sumber per-produk, jangan buat data; reflow tren atau panel valid. |
| Pesanan Terakhir | Preview ringkas dan akses semua; jangan menduplikasi seluruh tabel Pesanan. |

Prioritas atas fold = header, KPI, tindakan. Jika tidak ada queue, pesan ringkas "Tidak ada pesanan yang perlu ditangani" atau "Tidak ada pekerjaan yang perlu ditangani" sesuai scope; jangan isi daftar palsu atau panel kosong besar. Jika blok sekunder data tidak tersedia, beri keadaan spesifik atau reflow komposisi tanpa menambah grafik palsu. KPI siap kirim harus mengarah filter yang sama; tidak ada angka 0 palsu saat loading.

#### M02 — Pesanan (List Management)

~~~text
Pesanan
[Perlu Ditangani] [Semua] [Baru] [Diproses] [Siap Dikirim] [Dikirim] [Selesai]
[Cari nomor pesanan/nama yang didukung] [Tanggal] [Filter lain]
Pesanan (ID+tgl) | Pembeli/Barang | Total | Status | Aksi
Pagination
~~~

Default Perlu Ditangani apabila definisi sah; termasuk siap kirim, bukan sekadar baris "baru". Semua status lain (belum bayar, barang tiba, dibatalkan dll) tersedia melalui filter/overflow sesuai kontrak. Tampilkan satu status bisnis utama dan blocker pembayaran ringkas jika perlu. Tidak semua status perlu chip di baris awal: ringkas sesuai lebar, filter tambahan lengkap. Kolom 5 (gambar kecil/nama produk pertama + jumlah item lain, pembeli; ID/tanggal; total Rp; status; aksi). Aksi "Tinjau", "Atur Pengiriman", "Lihat Detail", "Pantau" hanya sesuai record; prefer link ke detail jika butuh review. Jangan menawarkan Proses Pesanan pada status tak layak. Alamat, varian lengkap, biaya, resi detail di record. Tidak perlu KPI besar sebelum daftar. Kembali dari detail mempertahankan konteks.

#### M03 — Detail Pesanan

~~~text
← Kembali ke Pesanan
Pesanan #...              [Status]       [Hubungi Pembeli]
[Tindakan Berikutnya / Menunggu ...]   [CTA sah, jika ada]
┌────────────────────────── 7/8 ─────┬────────── 5/4 ──────┐
│ Daftar Barang (qty, varian, harga)  │ Pembeli & kontak    │
│ Pengiriman (alamat, kurir, resi)     │ Pembayaran/rincian │
│ Tracking / bukti jika ada           │ Garansi/retur link  │
│ Riwayat aktivitas                   │                     │
└────────────────────────────────────┴─────────────────────┘
~~~

Header ID/timestamp/status bisnis yang perlu. Panel tindakan compact full width tampil SEBELUM detail, memberi informasi syarat/apa ditunggu. Kolom primer barang, nama, varian, foto aktual, qty, harga, rincian total sah, tracking existing, alamat sesuai izin, metode/kurir/resi/biaya. Kolom pendukung pembeli, chat, pembayaran, potongan/ongkir/net jika valid, status dana terpisah, link klaim/retur/garansi. Riwayat waktu/aktor bila ada, alasan batal. Satu canonical detail, akses invoice/bukti existing dipertahankan. Jangan membuat tracking palsu atau "pembayaran berhasil" hanya dari status pesanan. Perangkat kecil action pertama, lalu informasi penting; tidak perlu scroll untuk CTA.

#### M04 — Produk / Katalog Produk

Header "Produk"; tab Katalog Produk | Stok | Pengajuan Kategori. Default Katalog; CTA "+ Tambah Produk" hanya pada tab itu. Toolbar search nama/SKU, kategori, status bila ada. Default cakupan berguna (aktif/produk yang dikelola) jika dapat dipetakan secara tepat; arsip/nonaktif/draf tetap terakses melalui filter dan tidak tersembunyi. Kolom inti tabel: Produk (foto kecil, nama, kategori/SKU/varian sebagai informasi sekunder); Harga/rentang; Stok tersedia/kondisi; Status publikasi; Aksi (Edit dan menu tindakan tambahan).
Aksi Edit terlihat, detail jika ada; nonaktif/aktif, arsip/pulihkan/hapus hanya sesuai izin. Jangan tampilkan semua varian/foto/atribut sebagai kolom. Link stok per produk ke Stok terfilter. Jika tidak ada foto gunakan placeholder konsisten. Tidak KPI statistik berlebihan, tidak kartu katalog seperti marketplace pelanggan. Produk tanpa data tidak diberi 0 atau status palsu.

#### M05 — Tambah/Edit Produk (Form full page)

Kembali ke Katalog mempertahankan query. Judul "Tambah Produk"/"Edit Produk". Section vertikal yang mudah dibaca:
1. Informasi Produk: nama, kategori/subkategori, merek/OEM, deskripsi, kondisi/atribut yang existing; link "Kategori belum tersedia? Ajukan kategori".
2. Foto Produk: uploader, preview, urutan/foto utama, foto varian, limit dan validasi asli.
3. Harga & Varian: single-varian sederhana; mode varian hanya jika dipilih/perlu, field SKU, atribut, harga/rentang sesuai sistem.
4. Persediaan Awal: hanya field pembuatan/batch yang sah. Edit stok existing diarahkan ke Stok; tidak mengganti total dengan bypass inventory.
5. Garansi: pilihan eksplisit, paket/ketentuan yang sah, link pengelolaan paket.
6. Batal/Kembali + Simpan Produk atau Publikasikan sesuai status; draf sekunder bila ada.

Field pendek berpasangan desktop; satu kolom mobile; deskripsi/media penuh. Inline error fokus field pertama, upload/form error tidak menghilangkan input lain; tidak otomatis memilih nominal, paket garansi atau kategori hanya untuk mempercepat. Setelah sukses, tampilkan hasil aktual dan kembali/lihat record.

#### M06 — Produk / Stok (Inventory Management)

Tab Stok. Header hanya konteks. Maksimal 0–2 KPI kecil opsional: Stok Habis dan Stok Menipis (jika count valid dan langsung membantu); tidak lima kartu. Search produk/varian, kondisi, kategori jika ada. Tabel produk/varian + SKU, stok tersedia, kondisi, reservasi/total hanya bila diperlukan dan diberi label benar, tindakan "Tambah Stok"/detail. Batch dan riwayat mutasi boleh berupa subview atau detail yang jelas dalam Stok, bukan anak sidebar; setiap dataset tetap bisa dilihat. Batch: identitas/tgl masuk, awal/sisa, atribut FIFO existing; mutasi: tgl, jenis masuk/keluar/penyesuaian sah, qty, saldo akhir kalau tersedia, referensi. Modal Tambah Stok dengan produk terpilih, stok terbaru, qty, batch/biaya/expiry bila diwajibkan, Batal/Simpan. Form lebih kompleks full page. Jaga FIFO/riwayat/reservasi; server menjadi sumber nilai akhir. Peringatan stok dari Dasbor dan link katalog harus membuka filter tepat.

#### M07 — Produk / Pengajuan Kategori

Default daftar riwayat, bukan dua kolom form panjang + history. Header CTA "Ajukan Kategori", search/filter status. Daftar nama yang diajukan, jenis/induk, tgl, status, tindakan Detail; alasan ditolak di detail. Klik CTA membuka form singkat modal/drawer atau halaman penuh jika field kompleks: tipe pengajuan/induk, nama, alasan/bukti yang diwajibkan. Validasi → Kirim Pengajuan → tampilkan status aktual dan kembali. Pertahankan draft input produk saat akses pengajuan sejauh aman. Tidak ada refresh/tombol ganda, heading panjang, kategori pending dipakai di katalog.

#### M08 — Laporan Penjualan (Analytics)

Menu terpisah, bukan tab Dasbor. Header "Laporan Penjualan" + filter periode/cakupan yang berlaku; ekspor hanya jika berjalan. Default satu halaman (tab independen Performa Produk hanya ketika laporan existing benar mendukung).
Layout: KPI kecil omzet, penjualan bersih, pesanan, unit terjual (hanya metrik sah) → tren satu chart dalam lebar proporsional, perbandingan jika tersedia → rincian laporan harian/bulanan/per-produk yang ada, search/pagination bila perlu. Periode, unit, status transaksi/refund/fee dan definisi harus konsisten; omzet ≠ saldo. Chart tidak boleh menyusun dua bar di tepi kiri dengan ruang kosong besar; scale/bucket sesuai data, legend/tooltip tanggal dan Rp, baseline nol untuk bar jika tepat. Definisi metrik compact tooltip/help, bukan dump teknis. Nilai tidak tersedia ≠ 0. Jika laporan produk ada, dapat tautkan dari Dasbor/top products, tidak duplikasi data fiktif.

#### M09 — Pengaturan / Pengiriman

Tab Pengiriman (struktur pengaturan bersama S06). Section: metode/status pengiriman existing → alamat asal/link sumber yang sah → area/radius → tabel tarif jarak/interval → aturan lain → simulasi biaya **jika didukung** → Simpan Perubahan. Gunakan km dan Rp dan helper ringan pada ketentuan yang ambigu. Validasi range/interval/konflik sesuai backend. Tidak mencampur pengiriman transaksi di sini, jangan tambah rumus atau tarif. Profil Toko dan konfigurasi tambahan tetap tersedia lewat S06.

### 5B. PROVIDER JASA

#### P01 — Dasbor Bengkel (Operational Dashboard)

~~~text
Dasbor Bengkel                                      [Kondisi operasional]
[Pesanan Baru] [Perlu Penugasan] [Berlangsung] [Teknisi Aktif]
┌────────────────────────────── 7 ──┬──────────────── 5 ──┐
│ Perlu Ditangani                   │ Agenda Hari Ini     │
│ Preview order/assignment/claim     │ Jam, layanan, tim   │
│ [Lihat Pekerjaan]                  │ [Buka Jadwal]       │
├────────────────────────────── 5 ──┴─────────────── 7 ──┤
│ Status Pekerjaan                   │ Tim Teknisi         │
│ Distribusi periode valid           │ Nama/kesiapan nyata │
│ (ringkasan/bar/donut valid)         │ [Kelola Teknisi]    │
└───────────────────────────────────┴─────────────────────┘
Pekerjaan Berlangsung (preview, status, teknisi)
~~~

Gunakan 12-column grid: row 1 empat KPI; row 2 queue 7 / agenda 5; row 3 status 5 / tim 7; row 4 preview. KPI Pesanan Baru (scope sah), Perlu Penugasan (guard sah), Berlangsung, Teknisi Aktif (status akun, bukan kesiapan untuk jam tertentu). Jika data kesiapan tersedia, tunjukkan pada Tim Teknisi terpisah. Dashboard operasional tidak didominasi grafik pendapatan; Analitik rumah utama laporan. Queue record yang membutuhkan respons (konfirmasi, assignment, tindak lanjut sah, klaim). Menunggu pelanggan/teknisi cukup pantauan. Agenda urut jam, nama jasa, teknisi/jadwal, status; empty state kecil "Belum ada jadwal hari ini." Tidak ada slot palsu. Jika distribusi status tak bisa dihitung dengan bucket eksklusif/denominator benar, gunakan daftar count terdefinisi atau hilangkan grafik; jangan paksa donut/percentage. Tim: avatar asli/initial, nama, kondisi dari data, jumlah kerja hanya jika valid; jangan workload% atau progreso tahap. Grafik pendapatan sekunder hanya jika benar bermanfaat, tidak menggantikan panel kerja; data mendalam di Analitik. Jika blok tidak ada data, layout reflow dan tidak menambah dummy. Semua link queue/KPI menuju filter sah.

#### P02 — Pekerjaan / Pesanan Jasa

Header "Pekerjaan", dua tab "Pesanan Jasa" dan "Jadwal". Tab default Pesanan Jasa. Filter cepat Perlu Ditangani, Semua, Baru/Belum Ditugaskan, Berlangsung, Menunggu, Selesai dan status lain yang valid (batal/tertunda); bukan 14 tab. Pencarian ID/layanan/pelanggan, tanggal/teknisi/fase jika tersedia. Definisi Perlu Ditangani berbasis guard dan pihak penanggung jawab. Kolom inti 6: ID/tgl, layanan/pelanggan/area ringkas, jadwal valid atau "Belum dijadwalkan", teknisi/nama/Belum ditugaskan, status utama + blocker pembayaran bila relevan, aksi ("Tinjau", "Tugaskan Teknisi", "Lihat Detail"/"Pantau"). Assignment yang perlu review selalu melalui Detail. Pertahankan status detail/tahapan melalui filter/timeline, jangan raw enum. Mobile daftar record ringkas memperlihatkan status dan aksi. Header tidak menduplikasi link Jadwal. Kembali dari record kembalikan konteks.

#### P03 — Detail Pekerjaan (halaman paling kritis)

~~~text
← Kembali ke Pekerjaan
Pekerjaan #...  [Layanan]         [Status bisnis]      [Hubungi pelanggan]
┌────────────────────────────────────────────────────────────────────────┐
│ Tindakan Berikutnya / Menunggu ...    Penanggung jawab & alasan         │
│ [CTA sah jika ada]                                                     │
└────────────────────────────────────────────────────────────────────────┘
Pemesanan → Penugasan & Jadwal → Survei & Diagnosis → Pengerjaan → Penyelesaian
                                       [Lihat tahapan detail]
┌────────────────────────── 7 ────────┬────────────────── 5 ─────────────┐
│ Informasi pekerjaan (keluhan/unit)  │ Jadwal & teknisi / respons tugas │
│ Diagnosis & bukti (sesuai fase)    │ Pelanggan & lokasi yang sah      │
│ Estimasi, persetujuan & pembayaran │ Garansi/kasus terkait             │
│ Riwayat aktivitas/timeline         │                                   │
└────────────────────────────────────┴───────────────────────────────────┘
~~~

Panel tindakan FULL-WIDTH compact sebelum progres (bukan di bawah 14 tahap). Sebut pihak yang harus bertindak, apa yang ditunggu, satu CTA sah. Contoh: "Tentukan teknisi untuk pekerjaan ini" + Tugaskan Teknisi jika allowed; "Menunggu teknisi menerima tugas"; "Menunggu pelanggan menyetujui biaya"; "Pekerjaan telah selesai, menunggu pelunasan". Jangan tampilkan CTA tugas bila tidak berhak. Action sekunder jika dibutuhkan dan tidak bersaing.

Header: nomor, nama layanan, tanggal, status, chat, kembali. Stepper 5 fase visual sesuai Bab 3; 14 detail di timeline/expandable; sorot fase aktual berdasar mapping, tahap tidak berlaku/diulang sesuai data. Jangan membuat percentage progress dari fase. Jika status tidak dikenal, tampilkan pesan dan tidak memaksa stepper.

| Bagian | Isi / lokasi |
|---|---|
| Jadwal & teknisi (kolom pendukung) | Waktu kunjungan, zona, teknisi, respons, pilihan assignment via modal jika sah; status akun/kesiapan/assignment beda. |
| Informasi pekerjaan (primer) | Jasa, tipe/mode, keluhan, unit/objek, booking, metode, catatan/lokasi hanya yang relevan dan berizin. |
| Diagnosis & pengerjaan | Hasil pemeriksaan, bukti media aktual, estimasi, persetujuan biaya, catatan pekerjaan; muncul kontekstual. Belum diagnosis: label singkat, bukan "Diagnosis selesai" tanpa data. |
| Pembayaran | Status biaya survei/diagnosis dan biaya pengerjaan/pelunasan terpisah, rincian sah, refund/dana jika relevan. Nominal belum ditetapkan tidak berarti gratis. |
| Pelanggan/lokasi | Identitas sesuai izin, alamat, chat, tracking/GPS jika tersedia dan sah. |
| Riwayat & purnajual | Timeline event/tgl/aktor jika ada, alasan batal, garansi/kasus/kontrak terkait. |

Mobile: action, status/progres ringkas kemudian jadwal dan data relevan; rincian 14 fase bisa dibuka vertikal. Tidak membuat pop-up detail di dalam detail, tidak menumpuk seluruh badge status atau rincian kosong panjang. Periksa case audit kontradiksi "menunggu pembayaran diagnosis" dan CTA penugasan terhadap guard aktual; verifikasi semua state/payment branch.

#### P04 — Penugasan Teknisi (modal/drawer kontekstual)

Pemicu P03. Judul "Tugaskan Teknisi" atau "Ganti Teknisi". Ringkasan ID, layanan, jadwal/area. Search kandidat bila perlu, list nama/foto asli atau initial, kesiapan dan kompetensi/jadwal relevan jika tersedia, status/penyebab tidak eligible jika diketahui, satu pilihan atau mode sesuai backend. Utamakan kandidat eligible berdasar data, tidak buat scoring atau kandidat dummy. Review tugas/waktu, Batal + Konfirmasi Penugasan. Cegah double-submit, refresh pasca hasil server, status "Menunggu respons teknisi" jika dikirim tapi belum diterima. Empty "Tidak ada teknisi yang dapat dipilih untuk saat ini.", sediakan opsi yang memang ada. Jangan menambahkan menu penugasan terpisah. Link ke manajemen teknisi hanya untuk mengelola data akun, bukan tempat menyelesaikan assignment.

#### P05 — Pekerjaan / Jadwal

Tampilan default agenda harian, header tab Pekerjaan, toolbar Hari Ini, sebelumnya/berikutnya, pemilih tanggal, filter teknisi/status jika didukung. List urut jam, nama jasa, pelanggan/area sesuai izin, teknisi, kondisi dan link Detail Pekerjaan yang SAMA. View minggu bila existing membantu, bukan calendar engine baru. Belum dijadwalkan dapat tampil sebagai kelompok terpisah hanya jika data valid. Agenda kosong ringkas. Tidak drag-drop atau perubahan jadwal palsu, tidak mengatur konfigurasi booking di agenda.

#### P06 — Layanan / Katalog & Pengajuan Kategori

Header "Layanan", dua tab Katalog Layanan dan Pengajuan Kategori. Default katalog + Tambah Layanan; search, filter kategori/status. Kolom nama/foto kecil/jenis, tarif atau rentang, biaya survei (Gratis/Berbayar/ketentuan yang sah), durasi bila ada, status, Edit/overflow. Jika ruang sempit gabungkan atribut pendukung ke identitas; jangan hide aksi. Jika belum ada tarif, "Belum ditetapkan", bukan Rp0 kecuali gratis valid. Pertahankan aktif/nonaktif/arsip/pulihkan, link garansi. Pengajuan gunakan pola M07 dengan domain/taxonomy jasa; field dan hak sesuai data. Tab Performa tidak lagi di Layanan; link menuju Analitik > Performa Layanan bila perlu.

#### P07 — Tambah/Edit Layanan

Full page, kembali ke katalog.
1. Jenis Layanan: mode penawaran existing; jenis/master sah ("Pilih Jenis Layanan"); kategori/subkategori; link pengajuan.
2. Informasi Layanan: nama, deskripsi, cakupan/objek dan field existing.
3. Foto/Portofolio: upload, preview, utama, validasi.
4. Tarif & Biaya Survei: tetap/min-maks sesuai mode, label estimasi vs final; gratis/berbayar, nominal kondisional sesuai syarat.
5. Durasi & Ketentuan: durasi, metode jasa, booking/field lain yang benar-benar tersedia.
6. Garansi: pilih eksplisit paket yang sah; link Paket Garansi.
7. Batal + Simpan/Aktifkan sesuai kontrak, Simpan Draf jika supported.
Field kondisional menyederhanakan form; validasi harga, rentang, tarif survei, durasi, media, paket garansi, jenis, status publikasi. Jangan mengubah kontrak pesanan lama. Tidak set jenis pertama/nominal/garansi diam-diam. Jaga input yang sudah diisi.

#### P08 — Teknisi (Workforce Management)

| Tab | Layout dan data | Aksi |
|---|---|---|
| Daftar Teknisi | Default; nama/foto atau initial/kompetensi, status akun dan kesiapan terpisah, penugasan/jumlah jika sah; search/filter status | "+ Undang Teknisi" bila fungsi ada, Detail/Edit terlihat; nonaktif/penangguhan overflow/detail dengan konfirmasi |
| Kehadiran | Periode/tanggal, teknisi, tabel check-in/out, jam/status, catatan dan rekap asli | Atur jam check-in kontekstual di sini; jangan menaruh tombol konfig pada daftar umum. Tidak ada data ≠ mangkir/terlambat. |
| Lokasi | Daftar teknisi, status, timestamp terakhir; desktop list sekitar 4/12 dan peta 8/12 jika tersedia | Pilih teknisi; hanya GPS berizin/aktual, beri tanda data lama/tidak tersedia. Jangan membuat marker palsu; list masih berguna tanpa peta. |
| Rekap | Filter teknisi/periode, ringkasan valid dan tabel aktivitas/pekerjaan | Link Detail Pekerjaan. Jumlah tugas diterima/selesai berbeda. |

Detail teknisi: identitas, kompetensi, status akun, kesiapan, penugasan/riwayat sah, aksi administratif. Undangan via komponen existing yang valid; status pendaftaran. Tangguhkan/Nonaktifkan harus jelaskan dampak pada tugas aktif dan mengikuti aturan; hindari tombol merah dominan per row. Tidak ada 4 dashboard statistik sebelum daftar. Assignment pesanan tetap di P03/P04, bukan di sini.

#### P09 — Analitik

Header "Analitik", filter periode/cakupan; tab "Ringkasan" | "Performa Layanan".
Ringkasan: KPI pendapatan dan pekerjaan yang terdefinisi (mis. jumlah pekerjaan selesai bila valid); tren pendapatan/pekerjaan, distribusi status hanya bila bucket valid, tabel rincian existing. Layout 12-grid (chart 7 + distribusi 5 bila berguna; bila data kecil gunakan satu chart proporsional), tidak maksa semua grafik. Performa Layanan: filter periode/layanan, tabel jumlah permintaan/selesai, pendapatan, rating sesuai data existing; bar/rank hanya bila memberi perbandingan valid. Ekspor jika didukung. Link katalog bila perlu. Rekap per teknisi tetap Teknisi. Jangan fabrikasi rasio konversi, tingkat keberhasilan perbaikan, persen produktivitas, waktu rata-rata atau rating; data tanpa penilaian bukan angka nol. Performa layanan dari query lama diarahkan ke subview ini.

#### P10 — Pengaturan Provider

Pola S06 dengan tab Profil Bengkel, Operasional, Area Layanan, Booking (label antarmuka "Pemesanan" atau "Pengaturan Pemesanan" bila lebih awam dan tetap jelas), Pengiriman jika tersedia. Jangan mencampur konfigurasi jadwal umum/booking dengan jadwal pesanan. Area harus nyaman: tampilkan pencarian wilayah, daftar wilayah terpilih dan opsi valid yang dapat dipilih; tidak membuat puluhan checkbox tanpa pengelompokan atau kehilangan pilihan lama. Simpan per topik dan validasi existing.

### 5C. SHARED PAGE SPECIFICATION

S01–S07 menggunakan komponen bersama untuk layout serta state, adapter role-aware untuk objek dan izin. Tidak menyatukan model jual barang dan jasa secara paksa.

#### S01 — Pesan (Chat Workspace)

Header "Pesan". Desktop dua panel: inbox 4/12 (pencarian, semua/belum dibaca jika didukung, nama/avatar, preview terakhir, waktu, unread count) dan chat 8/12 (header identitas, link transaksi jika ada, riwayat, composer, attachment/retry sesuai kontrak). Panel konteks tambahan hanya jika membantu dan tidak mengorbankan ruang. Mobile inbox → chat → kembali mempertahankan selection/search; keyboard tidak menutupi composer. Empty inbox "Belum ada percakapan"; belum pilih "Pilih percakapan untuk membalas pesan." Link dari pesanan/klaim menuju thread yang tepat; tidak membuat thread ganda, mengirim dua kali atau memperkenalkan polling/subscription ganda. Jika gagal, jaga pesan belum dikirim dan opsi retry aman.

#### S02 — Purnajual & Ulasan / Retur, Refund dan Klaim

Merchant tab Retur | Refund | Garansi | Ulasan; Provider Klaim | Garansi | Ulasan dan akses Refund jasa sesuai domain. Label antarmuka usulan yang lebih awam: "Pengembalian Barang" untuk Retur bila istilah sesuai, "Pengembalian Dana" untuk Refund; label sidebar "Purnajual & Ulasan" sesuai IA disetujui (boleh menjelaskan dalam tab/empty state bila perlu). Default list kasus terkait, bukan Ringkasan perantara. Filter Perlu Ditangani/semua/kondisi aktif/selesai sesuai rule; cari ID kasus/pesanan. Tabel: kasus/tgl, record terkait, alasan/jenis, status, tenggat sah jika ada, Tinjau (hanya kasus membutuhkan tindakan) atau Lihat Detail. Kasus selesai tidak counted actionable. Rincian:
- Header ID/jenis, status kasus dan transaksi terpisah.
- Panel Tindakan Berikutnya/Menunggu siapa & mengapa, tenggat sah.
- Produk/jasa, pelanggan dan link order/pekerjaan kanonik.
- Alasan, bukti/attachment, kontrak retur/garansi, nominal pengembalian dana jika valid, riwayat komunikasi.
- CTA keputusan yang diizinkan, review/konfirmasi dan alasan jika perlu; jangan mengasumsikan role bisa setujui transfer dana.
- Timeline pengajuan, penanganan, keputusan/penyelesaian, status refund/garansi terpisah.
Retur dan refund berhubungan jika transaksi sama; link, jangan menduplikasi persetujuan. Klaim jasa dan refund tetap dapat dijangkau; jika berbeda workflow, subview terpisah. Jangan mengubah SLA, tenggat atau eligibility.

#### S03 — Garansi

Di Purnajual & Ulasan → Garansi, dua subview "Paket Garansi" dan "Riwayat Garansi" (compact secondary switch, bukan sidebar). Paket: judul + Tambah Paket bila berwenang, nama, cakupan/jenis, durasi dan satuan, status, tindakan. Form validasi sesuai jenis, jelaskan konsekuensi nonaktif pada katalog. Riwayat: cari referensi, filter status/tanggal, ID garansi/transaksi, produk/jasa terkait, periode berlaku, status, detail dengan ketentuan kontrak. Link paket dari katalog, kelola paket di sini, hindari form paket duplikat. Tidak aktifkan garansi manual tanpa izin atau mengubah kontrak lama retroaktif.

#### S04 — Ulasan

Tab Ulasan pada domain Purnajual. Ringkasan rating dan jumlah ulasan ringkas; distribusi bintang hanya jika data membantu. Filter target, bintang, belum dibalas, tanggal jika didukung. List (bukan tabel komentar panjang): pengguna berizin, tanggal, bintang, objek (produk/toko atau jasa/bengkel/teknisi sesuai data), komentar/media, balasan, Balas bila diizinkan. "Belum ada penilaian" jika benar-benar tanpa ulasan. Tidak membuat rating 0 atau testimoni palsu. Link transaksi bila berizin. Error balasan pertahankan input.

#### S05 — Keuangan (Financial Workspace)

Header "Keuangan"; tab Ringkasan | Pendapatan & Pencairan | Dompet S-Pay | Riwayat Transaksi. Tidak FINANCE V3, label microservice atau enum. Hubungan settlement dan wallet harus dipastikan sebelum menyatukan data.

~~~text
Keuangan
[Ringkasan] [Pendapatan & Pencairan] [Dompet S-Pay] [Riwayat Transaksi]
[Dana Siap Dicairkan] [Dana Tertahan] [Dalam Pencairan] (hanya metrik valid)
Saldo Dompet S-Pay (terpisah)                    [Buka Dompet]
Aktivitas Keuangan (preview + jenis/sumber dan status)
~~~

| Tab | Data & tindakan |
|---|---|
| Ringkasan | Ringkasan dana terkait settlement dan dompet TERPISAH, link yang bekerja, tidak satu "total" tanpa definisi. Jika salah satu sumber belum ada, jelaskan/reflow. Tampilkan kewajiban/jaminan provider terpisah hanya bila valid. |
| Pendapatan & Pencairan | Settlement/dana tertahan/keluar, pencairan dan rekening. Jika mechanism settlement dan S-Pay payout berbeda, pertahankan bagian/cara masuk yang jelas untuk masing-masing, beri label awam sesuai arti. |
| Dompet S-Pay | Saldo dan tindakan dompet yang benar-benar didukung. Tidak menyamakan saldo dompet dengan dana settlement. |
| Riwayat Transaksi | Filter periode/jenis/sumber, ID/tgl, keterangan awam, masuk/keluar nominal, status, saldo akhir hanya jika sumber sah; detail dan link record. Jika sumber berbeda, cakupan/filter/subview sumber jelas; jangan paksa agregasi lintas ledger. |

Dana tertahan: record sumber, alasan, nilai, tanggal penahanan, estimasi pelepasan jika sah (bukan janji), kondisi; bedakan "masih tertahan" dari "sudah dilepas". Histori yang released boleh terakses tetapi jangan ikut count tertahan. Pencairan: daftar tgl, nominal diajukan/biaya/diterima jika ada, rekening masked, status, tgl hasil. CTA Cairkan jika syarat; modal ringkas/review saldo, nominal, biaya, tujuan dan nilai akhir yang valid; jangan retry buta. Rekening bank: daftar masked, verifikasi, tambah/edit/pilih default jika berhak; canonical pengelolaan rekening di sini, profil tautkan bila objek sama. Label "Menunggu pencairan" atau "Sedang diproses" mengikuti definisi. Gunakan penjelasan mudah, hindari "settlement ledger/hold balance/payout/refund service" di UI. Verifikasi semua metrik → sumber → scope → definisi → periode/status dan contoh perhitungan yang sah sebelum menampilkan. Jika nilai/data identitas atau scope inkonsisten, telusuri dan jangan manipulasi UI agar kelihatan sukses.

#### S06 — Pengaturan (Configuration Workspace)

Header "Pengaturan"; tab sesuai role dari Bab 2; gunakan section jika panjang (satu topik per tampilan, tidak membanjiri pengguna). Nama tab "Profil Toko"/"Profil Bengkel", "Operasional", "Area Layanan", "Pemesanan"/"Booking" sesuai fungsi yang sudah ada, "Pengiriman". Profil: identitas usaha, deskripsi/logo, kontak/alamat/administratif, legalitas/status unggah, field bisnis existing. Jam operasional: hari buka/tutup, jam/range, slot/kapasitas konfigurasi booking yang didukung; validasi. Area: cari wilayah + daftar pilihan yang sah, tidak menghilangkan area yang telah disimpan, unit radius sesuai implementasi. Booking: aturan/kapasitas/jam booking yang ada, bukan jadwal transaksi. Pengiriman sesuai M09/P10. Rekening yang sama link Keuangan. Profil akun pribadi di menu akun, bukan disamakan dengan organisasi. Jangan menyembunyikan field mandatory atau mengubah legalitas/kebijakan. Mask data sensitif bila perlu; simpan per bagian, feedback sukses hanya setelah server; identitas header/dash refetch. Unsaved changes: berikan pilihan sebelum meninggalkan form jika dirty.

#### S07 — Notifikasi + menu akun (global, topbar)

Bell + jumlah belum dibaca jika nyata; popover/drawer dengan daftar event, waktu, kondisi baca, ringkasan bahasa awam, perbedaan informatif vs perlu tindakan. Klik → record/filter terkait yang sah; jika hilang/tidak berizin, pesan aman. Aksi Tandai dibaca/semua hanya jika didukung dan sinkron. Jangan auto mark read tanpa aturan. Mobile overlay dan keyboard/focus berfungsi. Menu akun: profil akun pribadi, keluar dan fungsi existing; tidak menduplikasi Profil Usaha. Pertahankan session/auth/role redirect. Tidak ada item sidebar Notifikasi.

---

## 6. UX Writing — aturan WAJIB Bahasa Indonesia awam di SEMUA halaman

Instruksi ini berlaku untuk semua teks yang terlihat oleh pengguna: sidebar, judul, breadcrumb, tab, filter, placeholder, tabel, KPI, tooltip, legend chart, nama tag/status, form, empty/loading/error, modal, konfirmasi, toast, notifikasi, detail timeline, teks tombol, eksport user-facing, serta accessibility label. Istilah teknis boleh dalam kode, dokumen internal, debug log aman, dan laporan agent saja.

### 6.1 Tone dan prinsip

- Gunakan bahasa Indonesia biasa, sopan, lugas, konsisten; persilakan pengguna melakukan tindakan dengan kata kerja yang jelas (Tambah, Simpan, Tinjau, Kirim, Atur, Lihat, Balas, Cairkan). Tidak perlu kalimat formal berbelit, jargon enterprise, penjelasan panjang, atau campuran English yang tidak perlu.
- Gunakan nama objek familiar: "Toko", "Bengkel", "Barang", "Produk", "Layanan", "Pekerjaan", "Teknisi", "Pelanggan", "Pesanan". Branding SERVIO, S-Pay, nama layanan/merek asli, SKU bila memang dipahami, boleh dipertahankan. Nomor referensi yang diperlukan untuk melacak pesanan boleh terlihat; ID internal organisasi/database tidak.
- Sidebar sesuai IA yang telah dirancang; purnajual = pengurusan masalah setelah transaksi; tab gunakan bahasa mudah ("Pengembalian Barang", "Pengembalian Dana", "Garansi", "Ulasan", "Klaim" jika tepat). "Laporan Penjualan"/"Analitik" sebagai nama navigasi yang disepakati; di isi Analitik gunakan istilah "Ringkasan pendapatan", "Jumlah pekerjaan", "Layanan paling banyak dipesan", bukan metrik teknis. Jika kata "Booking" ambigu, label "Pemesanan" atau "Pengaturan Pemesanan" untuk konfigurasi. Catat padanan, jangan mengubah fungsi.
- Jangan memberi heading/label tambahan hanya untuk menjelaskan apa yang sudah jelas ("Operational Workspace", "Management Center", "Overview KPI", "Action Required", "System Status", "Task Queue"). Judul "Pesanan", "Produk", "Perlu Ditangani" cukup.
- Satu label konsisten per makna/status/domain. Jangan menerjemahkan status secara buta; cek enum dan guard aktual. Jika status berarti berbeda, gunakan istilah berbeda. Hindari kapital semua kecuali singkatan sah, raw enum, JSON, kode debug, nama port, nama layanan backend, versi modul.
- Error memberi informasi apa yang terjadi dan apa yang dapat dilakukan; jangan menampilkan stack trace, network/SQL, HTTP status, request body, internal code, atau nama endpoint kepada pengguna. Catat ke log aman untuk developer. Jangan mengganti alasan bisnis penting dengan pesan generik yang membuat user tidak tahu langkahnya.
- Format rupiah/tanggal/jumlah konsisten untuk Indonesia: Rp125.000, 31 Des 2026, 09.00, 3 unit, 2 pekerjaan, km, jam/hari; gunakan format locale/timezone sesuai data. Jangan menggunakan contoh angka/tanggal dokumen sebagai data aplikasi. Angka ringkas "Rp850 rb" hanya bila perlu ruang dan nilai penuh mudah ditemukan. Jika status tak dikenal, jangan tulis kode mentah; “Status belum dapat ditampilkan. Coba muat ulang.” bila refresh aman.
- Hilangkan teks dekoratif, berulang, badge versi/backend, judul "Selamat datang" raksasa atau petunjuk tidak diperlukan. Deskripsi satu kalimat hanya ketika membantu pekerjaan. Negative action dan error tetap sopan, tidak menyalahkan pengguna.

### 6.2 Kamus padanan (contoh, verifikasi setiap arti)

| Istilah teknis atau campuran yang JANGAN tampil | Copy usulan yang awam |
|---|---|
| SERVICE_EXECUTION | Pengerjaan Jasa / Sedang dikerjakan, sesuai field |
| PENDING_ASSIGNMENT | Belum ditugaskan |
| ASSIGNED / ACCEPTED | Menunggu respons teknisi / Tugas diterima, sesuai data berbeda |
| IN_RESOLUTION | Dalam penanganan |
| COMPLETED | Selesai |
| ISSUE_RECURRED | Masalah terulang |
| APPROVED | Disetujui |
| FAILED | Gagal |
| PACKED | Siap dikirim (jika benar-benar maknanya) |
| OTW | Teknisi dalam perjalanan |
| Order ID | Nomor pesanan |
| Order Management | Pesanan / Pekerjaan |
| Assignment | Penugasan / Tugaskan Teknisi |
| Master Service | Jenis Layanan |
| Eligibility | Memenuhi syarat / Belum dapat dipilih |
| SKU (jika bukan target familiar) | Kode produk (SKU) |
| Inventory Ledger / Stock Mutation | Riwayat stok / Perubahan stok |
| Reserved Stock | Stok yang dipesan / Stok dialokasikan |
| Stock on Hand | Stok tercatat/fisik, sesuai definisi |
| Low Stock / Out of Stock | Stok menipis / Stok habis |
| FIFO | Barang dari stok masuk lebih awal jika perlu dijelaskan; cara kerja tetap internal |
| Checkout (kehadiran) | Jam pulang / Check-out bila sudah familier dan perlu |
| Service radius | Jangkauan layanan |
| Taxonomy Request | Pengajuan Kategori |
| Refund | Pengembalian Dana |
| Return | Pengembalian Barang / Retur |
| Warranty claim | Klaim garansi |
| Review moderation | Ulasan / Tanggapan, sesuai tindakan |
| Settlement | Pendapatan & Pencairan / Dana hasil transaksi sedang diproses, sesuai makna |
| Payout | Pencairan |
| Hold balance | Dana tertahan |
| Released | Dana sudah dilepas |
| Available balance | Saldo tersedia / Dana siap dicairkan, sesuai sumber |
| Net revenue | Pendapatan bersih |
| Ledger / transaction mutation | Riwayat transaksi / Mutasi saldo |
| Payment Gateway | Pembayaran (nama metode resmi boleh) |
| API unavailable / Internal Server Error | Data belum berhasil dimuat. Coba lagi. |
| Timeout (mutasi) | Hasil belum dapat dipastikan. Periksa status terlebih dahulu. |
| Unauthorized / Forbidden | Kamu tidak memiliki akses ke halaman ini. |
| Session expired | Sesi masuk berakhir. Silakan masuk kembali. |
| FINANCE V3 / Local Sandbox Zero Fees | Hapus versi/label lingkungan; jika biaya sah nol, label "Biaya Rp0" dengan nilai terverifikasi. |
| Microservice port / SQL / endpoint / database | Jangan tampilkan. |
| Dashboard/Overview (label navigasi) | Dasbor / Ringkasan |
| Refresh / Reload | Muat Ulang / Coba Lagi sesuai konteks |
| Submit | Kirim Pengajuan / Simpan / Konfirmasi sesuai tindakan |

**Penting:** jangan mengganti label mentah menggunakan pencarian string tanpa memeriksa domain. Misalnya "Selesai" pekerjaan berbeda dari pencairan berhasil; "Aktif" akun teknisi tidak menjamin siap bertugas. FINANCE V3 bukan informasi yang perlu dipertahankan di UI; makna bisnis di balik data tetap utuh.

### 6.3 Contoh copy siap digunakan (pilih jika relevan)

| Kondisi | Teks utama | Aksi / bantuan |
|---|---|---|
| Pesanan siap kirim | Barang sudah disiapkan. Atur pengiriman untuk melanjutkan. | Atur Pengiriman |
| Pesanan menunggu bayar | Menunggu pembayaran pelanggan. | Lihat Detail |
| Provider perlu assign | Pilih teknisi untuk menangani pekerjaan ini. | Tugaskan Teknisi |
| Teknisi belum menerima | Menunggu teknisi menerima tugas. | Pantau / tindakan ulang jika sah |
| Diagnosis belum ada | Diagnosis belum dilakukan. | Informasi, tidak ada CTA palsu |
| Biaya menunggu | Menunggu pelanggan menyetujui biaya. | Pantau |
| Servis selesai belum lunas | Pekerjaan selesai. Pembayaran masih menunggu pelunasan. | Lihat pembayaran |
| Tidak ada kandidat teknisi | Tidak ada teknisi yang dapat dipilih untuk pekerjaan ini. | Opsi sah / kembali |
| Stok menipis | Stok tersisa 2 unit. (angka dari data) | Tambah Stok |
| Belum ada jadwal | Belum ada jadwal pekerjaan hari ini. | Lihat Pekerjaan / Pilih Tanggal |
| Queue kosong | Tidak ada pekerjaan yang perlu ditangani saat ini. | Lihat Semua jika berguna |
| Tidak ada produk | Belum ada produk yang ditambahkan. | Tambah Produk |
| Filter kosong | Tidak ada hasil yang sesuai dengan filter. | Reset Filter |
| Belum ada ulasan | Belum ada penilaian. | — |
| Gagal fetch | Data belum berhasil dimuat. Coba lagi. | Coba Lagi |
| Gagal simpan | Perubahan belum tersimpan. Periksa data dan coba lagi. | Pertahankan input |
| Stale record | Status sudah berubah. Lihat informasi terbaru sebelum melanjutkan. | Muat Ulang |
| Sukses | Produk berhasil disimpan. (SETELAH respons sah) | Kembali / lanjut |
| Timeout dana | Hasil pengajuan belum dapat dipastikan. Periksa riwayat pencairan sebelum mencoba lagi. | Lihat Riwayat, bukan retry buta |
| Dana tertahan | Dana ini masih diproses dan belum dapat dicairkan. | Lihat Rincian jika sah |
| Aksi berisiko | Nonaktifkan teknisi ini? Tinjau dampaknya pada pekerjaan aktif. | Batal / Nonaktifkan sesuai izin dan aturan |
| Input invalid | Masukkan jumlah stok yang valid. (sesuaikan syarat nyata) | Fokus field terkait |
| Tidak ada akses | Kamu tidak memiliki akses ke halaman ini. | Kembali ke Dasbor |
| Perubahan belum tersimpan | Perubahan belum disimpan. Tinggalkan halaman? | Lanjut Mengedit / Tinggalkan |

Jika brand voice existing menggunakan "Anda" alih-alih "kamu", konsistenkan sapaan yang sudah tersedia; hindari berganti-ganti. Copy pada tabel merupakan template, bukan klaim bahwa record aktual memiliki kondisi tersebut. Jangan menampilkan pesan yang menyebut nominal, kemampuan, durasi atau jaminan yang tidak diketahui.

### 6.4 Audit bahasa (wajib sebelum DONE)

Cari raw enum, status, string English yang tidak perlu, label service/port/version, error, tooltip, chart legend, placeholder, notification renderer, empty/loading, dialog, ringkasan dan export label yang terlihat. Review lexical mapping per domain, fallback yang aman, serta jalankan inspeksi screen manual semua 17 menu utama dan tab penting. Tes aksesibilitas label icon-only yang berbahasa awam. Dokumen/teknis yang tidak user-facing tidak perlu diterjemahkan. Jangan menghapus informasi bisnis penting hanya karena istilahnya teknis; parafrase dengan arti yang tepat.

### 6.5 Label final yang digunakan pada antarmuka

Agar agent tidak membuat beberapa versi label dan pengguna nonteknis tidak bingung, tabel ini mengunci padanan UI yang lebih awam. Nama domain dalam sitemap, tabel route dan Page Spec yang memakai istilah teknis/bisnis singkat adalah nama konseptual; label tampilannya mengikuti tabel berikut. Tidak ada penambahan jumlah menu akibat perubahan nama.

| Domain | Label UI final |
|---|---|
| Merchant / Provider role badge (bila perlu) | Pengelola Toko / Pengelola Bengkel |
| Ringkasan operasional | Dasbor (judul: Dasbor Toko / Dasbor Bengkel) |
| Order barang | Pesanan |
| Order jasa | Pekerjaan (tab Pesanan Jasa, Jadwal) |
| Analitik provider (menu ke-8) | Laporan Kinerja (fungsi Analitik yang sama; tab Ringkasan, Performa Layanan) |
| Laporan merchant | Laporan Penjualan |
| Produk, Layanan, Teknisi, Pesan, Keuangan, Pengaturan | Nama Indonesia yang sama |
| Purnajual & Ulasan | Purnajual & Ulasan (label domain yang telah disepakati); tab di bawah menjelaskan pekerjaannya |
| Retur | Pengembalian Barang |
| Refund | Pengembalian Dana |
| Klaim provider | Klaim (judul detail: Klaim Garansi/Keluhan sesuai objek sebenarnya) |
| Warranty/review | Garansi, Ulasan |
| Booking konfigurasi provider | Pemesanan (judul section: Pengaturan Pemesanan) |
| Settlement subview | Pendapatan & Pencairan (bagian terpisah jika aturan dana berbeda) |
| Wallet | Dompet S-Pay |
| Queue | Perlu Ditangani |

Nama "Laporan Kinerja" adalah penyempurnaan copy untuk menu Analitik yang sudah dirancang, bukan menu tambahan. Purnajual digunakan sebagai istilah bisnis yang disepakati, bukan label teknis internal; gunakan tab konkret yang mudah dimengerti. Jangan mengganti label berdasarkan selera sendiri atau memakai dua label campuran pada sidebar/status yang sama.

---

## 7. Visual Design Specification — Modern Operational Workspace

### 7.1 Brand & arah visual

Kesan TRUSTED / HUMAN / ORGANIZED / EFFICIENT: modern, profesional, hangat, mudah dipindai. Referensi desain pengguna memperlihatkan KPI ringkas, grafis proporsional, grid 2–3 panel, sidebar sederhana, status/ikon berwarna secukupnya; adopsi prinsipnya, bukan menyalin template. Visual hidup berasal dari hierarki, variasi komposisi, aksen warna, data bermakna, bukan gradient/banner/promosi/ilustrasi dekoratif.

**Warna resmi brand guideline yang diberikan pengguna:**
| Peran | Hex | Fungsi |
|---|---|---|
| Deep Blue | #0F4C81 | Primary, CTA utama, nav aktif, tautan, chart utama |
| Coral | #F43F5E | Brand accent, highlight terpilih (bukan semantic error) |
| Soft Sky | #E0F2FE | Soft surface, icon tint, navigasi aktif |
| Warm Ivory | #FFF8F1 | Supporting surface hangat, sorotan ringan |
| Text Primary | #172033 | Heading/body utama |
| Text Secondary | #64748B | Deskripsi sekunder pada surface yang cocok |
| Border | #E2E8F0 | Batas/pemisah ringan |
| Background | #FFFFFF | Card/sidebar/topbar, surface |
| Success | #10B981 | Berhasil/selesai |
| Warning | #F59E0B | Menunggu/perhatian |
| Error | #EF4444 | Gagal/masalah/destructive |
| Information | #8B5CF6 | Insight/informasi khusus |

Gradient utama #F43F5E → #0F4C81 dan soft gradient #FFE5EA → #E0F2FE boleh terbatas pada identitas brand/highlight yang bermanfaat, bukan seluruh tombol, KPI atau panel. Proporsi referensi background 65%, primary 15%, coral 7%, soft sky 8%, ivory 5% adalah arah moodboard, bukan persentase kaku. Putih tetap dominan tetapi WORKSPACE dibedakan dari kartu. Jangan pakai background putih untuk semua lapisan.

### 7.2 Token peran fungsional dan derivatif usulan (selaraskan dengan design.md)

Dokumen ini memberikan token SEMANTIK, bukan mewajibkan nama variabel CSS tertentu. Baca design.md/token/theme actual; reuse, tambah hanya token workspace/kontras/interaksi yang perlu sebagai turunan, jangan buat salinan style system. Warna brand tidak diganti. Jika design.md tidak ditemukan, cari style, aset, config existing; gunakan brand guideline tabel sebagai acuan yang jelas, laporkan file yang tidak ditemukan dan keputusan. Jangan membuat tema pribadi atau mengubah design.md tanpa persetujuan.

| Token konsep | Nilai target | Pemakaian |
|---|---|---|
| brand.primary | #0F4C81 | CTA, active links |
| brand.secondary | #F43F5E | Aksen brand terbatas |
| brand.soft | #E0F2FE | Accent tint |
| brand.warm | #FFF8F1 | Warm surface |
| surface.workspace | #F3F7FB (turunan usulan) | Area kerja, pembeda dari card |
| surface.card / nav | #FFFFFF | Panel, tabel, sidebar, topbar |
| text.primary | #172033 | Isi utama |
| text.secondary | #64748B | Caption pada putih yang lulus kontras |
| text.muted-strong | #526276 (turunan) | Caption di workspace/soft surface |
| border.subtle | #E2E8F0 | Divider/border dekoratif |
| border.control | #7C8A9D (turunan) | Batas input yang perlu terlihat |
| action.primary-hover | #0B3B65 (turunan) | Hover/pressed sesuai tokens |
| focus.ring | #0F4C81 | Focus indicator, lapisan kontras bila perlu |
| tint.success / text | #D1FAE5 / #047857 | Badge hijau dengan teks gelap |
| tint.warning / text | #FEF3C7 / #92400E | Badge amber menunggu/perhatian |
| tint.error / text | #FEE2E2 / #B91C1C | Badge merah/aksi berisiko |
| tint.info / text | #EDE9FE / #6D28D9 | Insight ungu |
| tint.process / text | #E0F2FE / #0F4C81 | Baru/berlangsung/informasi operasional |
| tint.neutral / text | #F1F5F9 / #526276 | Netral/nonaktif |
| tint.coral / text | #FFE5EA / #BE123C | Aksen hangat terpilih; bukan error default |

Perhitungan kontras sebelum implementasi: putih pada Deep Blue 8,86:1; Deep Blue pada Soft Sky 7,72:1; putih pada Coral sekitar 3,67:1 (jangan tombol kecil white-on-coral); text secondary asli pada putih 4,76:1 namun pada workspace usulan sekitar 4,42:1, gunakan muted-strong di permukaan tersebut; success text/tint 4,84:1; warning 6,37:1; error 5,30:1; info 5,98:1. Target minimum internal teks normal ≥4,5:1, indikator fokus/kontrol penting ≥3:1 bila relevan; jangan bergantung pada warna. Verifikasi semua pasangan akhir, termasuk hover/disabled/focus, bukan mengklaim compliance hanya dari satu tabel.

### 7.3 Typography & spacing

Pertahankan font resmi design.md atau font proyek yang sudah konsisten (jika tidak ada, Inter/system sans yang tersedia; jangan menambah dependency font tanpa alasan). Font weight 400–700, judul sederhana. Angka tabular jika didukung. Size usulan desktop: page title 26 px / 600–700, section 16–18/600, card title 14–16/500–600, KPI 26–30/600, body 14/400, table 13–14/400–500, label input 14/500, caption 12–13/400. Line-height nyaman (body sekitar 1.4–1.5), teks tidak terpotong pada label/status. Jangan gunakan heading besar pada tiap kartu; tidak dekoratif uppercase. Hierarki terbaca dengan ukuran, weight, warna dan jarak, bukan ukuran saja.

Spacing scale 4/8/12/16/20/24/32 px, gunakan token existing. Header-to-content sekitar 16–24; card padding 16–20; gap internal 8–12; grid 16–24; gap section 20–24; form fields 16–24; label-to-input 6–8. Radius card/table 10–12, button/input 8, modal 12–16, icon container 8–10, badges pill. Border halus 1px bila diperlukan; shadow sangat ringan, overlay/dropdown sedikit lebih kuat bila perlu; hindari card nesting, giant whitespace dan shadow gelap. Jangan kunci tinggi panel sehingga clipping; gunakan grid alignment yang rapi.

### 7.4 Navigation & icon system

Pola sidebar/topbar/halaman mengikuti Bab 4. Icon library satu (reuse yang ada; Lucide sebagai contoh jika belum ada), stroke/style konsisten, 18–20 px nav, 16–18 px inline action, 18–22 px KPI icon dalam container 32–40 px. Icon untuk mengenali konteks, bukan label tunggal tindakan kritis. Icon-only action mempunyai accessible label dan target sentuh. Active nav background Soft Sky, teks/icon Deep Blue; active state pada detail dan tab. Hover ringan, focus ring nyata. Count badge hanya unread/actionable yang valid; deep links dan filter konsisten. Tidak sidebar dark pada detail sementara landing light. Gunakan logo asli yang sudah tersedia; thumbnail produk/layanan/foto teknisi dari data; placeholder netral saat tidak ada. Tidak menambah ilustrasi besar, event promo, background image dekoratif atau gambar pihak ketiga.

### 7.5 Library komponen, UI states dan interaction tokens

| Komponen | Visual/behavior |
|---|---|
| KPI card | Compact, putih, border halus, icon pastel dalam 32–40, label ringkas, nilai jelas, periode/definisi bila perlu, satu shortcut valid. Empat kolom jika cukup lebar, dua ketika sempit. |
| Primary button | Deep Blue + teks putih, hover lebih gelap, disabled jelas, tinggi 40–44 px, padding konsisten. Satu tindakan utama per konteks; label kata kerja. |
| Secondary button | Surface/outline dengan teks Deep Blue, border yang terlihat; soft action bisa Soft Sky. Tidak jadikan semua tombol primary. |
| Destructive | Warna error yang cukup kontras, konfirmasi/review dengan akibat dan nominal jika relevan; tidak default focus destructive. |
| Status badge | Teks sederhana + semantic tint, padding 4–6 x 8–12, radius pill; jangan gunakan full saturated background + white text yang rendah kontras. Mapping terpusat per domain; nonaktif netral, belum berarti gagal. |
| Action panel | Full-width di atas detail, surface Soft Sky/neutral; amber/error tint hanya bila tepat, judul "Tindakan Berikutnya"/"Menunggu …", pihak/alasan ringkas, CTA jelas. Jangan membuat banner raksasa. |
| Tabs | Underline Deep Blue/active state jelas; bukan row double navigation. Status filter chips/segmented dengan satu state aktif, reset; scope tetap. |
| Table | White surface + subtle divider, header secondary/medium, row 56–64 px adaptif, hover soft, focus row link jelas, align nominal kanan jika relevan, action tetap terlihat. Tidak menyembunyikan next action di overflow. |
| Form | Label di atas, input/select sekitar 40–44 px, border/focus jelas, helper hanya bila dibutuhkan, inline validation, disabled state dan error tidak mengandalkan warna. Textarea/media wajar, field groups. |
| Modal/drawer | Title/close, konteks ringkas, form/review, footer Batal + Konfirmasi; scroll isi terlokalisasi bila perlu, focus trap/restore, escape sesuai izin, mobile tidak menutup field. |
| Empty/loading/error | Skeleton stabil, empty spesifik compact, filter kosong menawarkan reset, partial error pada panel, retry aman secondary, bukan tombol merah besar. |
| Toast/notification | Ringkas dan relevan; success setelah server, error kritis tidak hanya hilang dalam toast; accessible live region. |
| Microinteractions | Hover/focus/pressed ringan, transisi 120–200ms bila membantu; animasi tidak memperlambat aksi, reduced motion, tidak carousel KPI/animasi berulang. |

### 7.6 Grafik dan visualisasi data

Line chart untuk tren periode; bar chart untuk membandingkan produk/layanan/omzet vs bersih bila definisi sama-sama sah; donut/pie hanya untuk kategori eksklusif dan denominator jelas; ranked bar list untuk top products/layanan. Jangan buat chart hanya dekorasi. Data minimal gunakan tabel/list. Series utama Deep Blue, pembanding biru/teal turunan yang cukup kontras (mis. #2674A8 atau #087F8C bila perlu dan sesuai style); kategori status memakai semantic color + label. Coral tidak default series pada setiap chart. Grid garis netral, legend ringkas, tooltip dengan nilai/format, unit waktu/Rp/pekerjaan, periode yang tampak. Grafik tidak mengandalkan warna saja. Bar baseline 0 bila tepat; sumbu adaptif dan tidak clipping, jangan meregangkan dua record ke lebar kosong. Tinggi sekitar 240–280 px untuk grafik analitik desktop dan 160–200 px untuk compact jika label terbaca. Tooltip/legend mobile tetap dapat dipahami; no data state dan opsi tabel bila diperlukan. Tidak persentase progres layanan/teknisi, conversion, MRR, abandoned cart, atau metrik baru tanpa data. Jangan menambahkan chart library jika library existing mampu.

### 7.7 Responsivitas dan aksesibilitas

Uji viewport 390, 768, 1024, 1280, 1440 px; uji fungsi inti juga ~320 px apabila target mobile. Desktop sidebar full/grid 12; medium collapse/drawer sesuai ruang, grid 2–4 sesuai lebar; mobile sidebar drawer, konten single column, KPI 2 kolom hanya jika label dan nilai terbaca. Queue/action di atas analitik, detail mobile action pertama, stepper ringkas + expandable. Chat mobile composer tidak terpotong keyboard, kembali ke inbox dengan konteks. Tabel operasional tidak menuntut horizontal scroll untuk action; laporan yang membutuhkan banyak kolom boleh scroll terlokalisasi. Sidebar/title/toolbar tidak mendorong body overflow. Target sentuh ~44px, focus-visible, keyboard/tab sequence, accessible label icon-only, status bukan hanya warna/hover, tekstual alt gambar bermakna, label input, error terkait field, modal focus trap/restore. Perhatikan zoom/pembesaran teks, reduced motion, kontras aktual. Jangan klaim accessibility compliance penuh hanya karena checklist; laporkan uji yang dilakukan.

### 7.8 Visual anti-patterns

Tidak semua halaman berisi KPI/graph, tidak semua permukaan putih, tidak semua tombol primary, tidak banyak gradient, badge versi/marketing, statistik tanpa data, dekorasi nomor/emoji, hero ilustrasi promo, avatar/GPS palsu, card dalam card berlebihan, heading/subheading berulang, tabel 8–12 kolom berdasar database, text terlalu kecil, aksen merah untuk semua tugas, chart 100% progress tanpa dasar, tombol hover-only, dua menu sama, layout detail berbeda tema, warna role baru untuk setiap workspace. Merchant dan Provider punya **satu** komponen/brand, komposisi dashboard berbeda sesuai bisnis (merchant barang/stok/penjualan, provider pekerjaan/agenda/tim). Variasi bukan berarti desain terpisah.

---

## 8. Preflight engineering — wajib SEBELUM edit

Lakukan discovery cepat dan berdasar bukti. Catatan kerja internal boleh ringkas, tidak perlu memperbanyak dokumentasi kosong; gunakan untuk memverifikasi keputusan. Jangan mengedit sebelum mengetahui route, hook, auth, API, bisnis dan design system yang dipakai.

1. Baca AGENTS.md/instruksi repository dan design.md (lokasi sebenarnya atau padanan design system), brand assets, theme/token, font, styling, komponen, breakpoint. Baca prompt V2 penuh.
2. Cek git status, branch, uncommitted work, stack, folder, router, layout, shared component, state/query management, auth/session/tenant/role guard, service client, cache, scripts lint/typecheck/test/build. Jangan reset/overwrite pekerjaan lain.
3. Inventaris semua route aktual, modals, query params, link notifikasi/chat/claim/purnajual, deep link, fungsi dan existing mutation/endpoint serta hak akses. Cocokkan Bab 2; verifikasi akses untuk setiap fitur sebelum menghapus sidebar anak.
4. Inventaris enum dan state transition yang berlaku, pembayaran survei/diagnosis free/paid, assignment, reschedule, estimasi/persetujuan, diagnosis-only, penutupan, garansi, retur/refund, perkiraan/syarat settlement, stok FIFO/batch/reservasi, ongkir, bank/kewajiban, role. Buat status/action matrix berdasarkan kontrak, jangan asal dari dokumentasi UI.
5. Verifikasi sumber identitas usaha, scope record, count, status dan dana. Secara khusus telusuri mismatch toko pada purnajual dan perbedaan mekanisme settlement vs S-Pay, filter Perlu Ditangani dan label contradictory pada Pekerjaan. Bedakan observasi dari defect yang terbukti. Jika masalah keamanan/keuangan di luar scope, hentikan bagian berisiko, jangan expose data, catat bukti aman dan minta keputusan.
6. Lakukan baseline (lint, typecheck, tests, build sesuai script dan kemampuan environment) serta inspeksi desktop/mobile pada environment dev/staging yang aman; catat error yang sudah ada. Jika tidak tersedia data/test env, jangan memutasi produksi. Gunakan unit/fixture test yang isolated dan aman bila diizinkan. Hasil tak teruji dilaporkan.

### 8.1 Artefak kontrol internal minimum

Buat/update dalam catatan implementasi atau handover, bukan UI:
- Route compatibility matrix: route lama | tujuan/tab/filter V2 | alias/query/redirect | test.
- Feature coverage: fitur | role | page ID | route/komponen/endpoint existing | status (implemented/reused/blocked/not supported) | bukti. Jangan centang hanya karena menu tampil.
- Status/action matrix: enum/domain | label awam | fase/category | actor | precondition/guard | mutation | outcome/error | queue? | test. Termasuk status tak dikenal.
- Metric dictionary: nama UI | definisi/unit | source query/endpoint | scope/filter/periode | status/denominator | zero/null/error | link tujuan.
- UX copy audit per halaman dan status; raw string yang ditemukan → copy; field yang tidak boleh diubah semantiknya.
- Baseline/regression/UX test matrix, screenshot aman sebelum-sesudah jika tersedia, changelog, risiko/keputusan dan known gaps. Jangan simpan customer data/secret/PII dalam artefak.

Jika design.md belum ditemukan, jangan membatalkan seluruh pekerjaan. Cari tema existing dan gunakan brand resmi/padanan; laporkan penyesuaian dan keputusan. Jika kontrak backend tidak memenuhi usulan, pertahankan mekanisme, ubah presentasi secara aman, jangan menambah sistem transaksi baru. Jika masalah tidak dapat diselesaikan tanpa keputusan bisnis, eskalasi terarah (bukti, pilihan, dampak, default aman), lanjutkan bagian yang tidak terblokir.

---

## 9. Rencana pelaksanaan agent (urutan terarah)

Kerjakan secara bertahap per batch yang dapat diuji. Jangan merombak semua halaman sekaligus atau mengganti semua route sebelum data/guard diketahui. Prioritaskan fungsi dan UX harian terlebih dahulu. Implementasi harus menangani semua menu yang tercantum, tetapi jangan mengorbankan integritas untuk mengejar waktu. Jika tenggat singkat (mis. target empat hari proyek), prioritaskan P0/P1, gunakan reusable components dan pertahankan fitur lama yang belum sempat disusun ulang dengan akses kompatibel; laporkan cakupan tersisa, jangan klaim selesai. Tidak ada keharusan bekerja tanpa istirahat atau mengubah backend.

| Fase | Pekerjaan | Gerbang kelulusan sebelum lanjut |
|---|---|---|
| 0 Discovery (P0) | Bab 8: baseline, inventory, role/scope, mapping route, state, action/metric, UX copy, design.md | Peta fitur lengkap, bukti guard finance/assignment yang relevan; tidak ada asumsi risiko tinggi. |
| 1 Foundation + IA (P1) | App shell tunggal role-aware, flat sidebar 8/9, topbar, tab/query/state, token/surface, komponen dasar, route kompatibel | Login/redirect/role guard, seluruh destinasi terakses, deep link/back, active state, tidak duplicate submenu; layout desktop/mobile. |
| 2 Modul operasional inti (P0/P1) | M02/M03 dan P02/P03/P04/P05: queue, detail + next action, filter, assignment, pengiriman, jadwal, scope/status/guard dan copy | Regresi transaksi aman; tindakan ada hanya saat sah; filter/dashboard-target sejalan; no raw status; tak ada mutasi ganda; kasus pending, cancel, error. |
| 3 Dasbor (P1) | M01/P01: KPI compact, grid 7/5, action queue/agenda/stock, dashboard links, data nyata/no-data | Prioritas terlihat awal tanpa scroll panjang; semua count dan link valid, no dummy; empty tidak monoton/kosong besar. |
| 4 Resource management (P1) | M04–M07, P06–P08: daftar sederhana, form penuh, stok/batch, taxonomy, Layanan, Teknisi | CRUD/field/varian/garansi/batch/FIFO/undangan/kesiapan/rekap/lokasi existing tetap sah; aksi tidak terpotong; input aman. |
| 5 Shared + evaluasi (P1/P2) | S01–S07, M08/M09, P09/P10: pesan, klaim/retur/refund/ulasan/garansi, finance, laporan, pengaturan, notif | Source/role/settlement tidak tercampur, kasus selesai tidak actionable, laporan benar, konfigurasi tersimpan, no label sistem. |
| 6 Integrasi & polish (P2) | Responsivitas, visual hierarchy, accessibility, UX copy menyeluruh, lint/type/build/test, E2E aman, handover | Acceptance checklist Bab 10; perbaiki cacat yang ditemukan; blokir hanya yang membutuhkan bukti/izin. |

Perbaikan P0 (scope identitas, kontradiksi status/guard, dana/kewenangan) harus ditangani sejak discovery, sebelum rendering/tindakan baru yang berisiko. Jika butuh perubahan backend, jangan mengubah transaksi secara sepihak. Jangan mendefinisikan ulang fungsi tanpa pemilik keputusan.

**Praktik engineering:**
- Reuse query/mutation/hook/cache/API dan data type existing; role/domain adapter untuk reusable shell, card/KPI, queue, list toolbar, tab, badge/status, action panel, empty/error, pagination, form section, chat, finance layout. Tidak menyatukan lifecycle yang berbeda demi reuse.
- Status mapping terpusat per domain, label awam dan kondisi tindakan; backend tetap authoritative. Hindari duplikasi derived state dan race/disconnected count.
- Maintain state query/URL untuk tab/filter/search/paging sesuai router. Link pengguna harus sampai ke filter/record yang benar, termasuk alias lama. Jangan redirect pengguna ke default kosong tanpa konteks.
- Gunakan query, pagination, debounce, cache, invalidation yang sudah sesuai kontrak. Hindari fetch besar untuk seluruh data di dashboard hanya karena ingin chart; limit daftar preview. Partial failure tidak mematikan panel yang sah, tidak pulih dengan dummy.
- Gunakan form state terpusat dan validasi existing, tidak menetapkan default baru secara diam-diam. Update parsial jangan reset field yang tidak disentuh. Retain media, link, action existing.
- Perubahan visual sebaiknya lokal ke workspace merchant/provider dan shared components yang aman; uji role lain bila komponen bersama terdampak. Tidak memaksakan library baru.
- Setelah setiap batch, inspeksi UI nyata jika aman, uji build/lint sesuai script, dan review diff. Perbaiki masalah sebelum melanjutkan. Jangan berhenti pada screen pertama yang tampak bagus, jangan memakai screenshot mockup sebagai bukti fungsi.

---

## 10. Acceptance Criteria & Verification Plan (wajib)

Gunakan checklist sebagai kriteria lulus, bukan janji otomatis. Uji dalam lingkungan aman. Jangan mengklaim E2E sukses hanya dari UI statis, mock, atau build. Jika lingkungan/akun uji tidak tersedia, sebutkan test yang dijalankan dan mana yang belum. Data uji harus terisolasi, tidak melibatkan transaksi atau pelanggan nyata. Untuk finansial gunakan fixture atau sandbox yang sah, jangan memicu transfer sungguhan.

### 10.1 Kriteria IA dan coverage

- [ ] Merchant tepat 8 menu utama sesuai urutan Bab 2; Provider tepat 9. Nama display "Laporan Kinerja" adalah domain Analitik Provider, bukan menu ke-10.
- [ ] Semua menu flat, tidak ada anak sidebar yang menduplikasi tab/filter/action. Notifikasi global di topbar.
- [ ] Dasbor berbeda dari Laporan Penjualan/Laporan Kinerja; Performa Layanan hanya satu tujuan utama di Laporan Kinerja.
- [ ] Seluruh fitur asal dan aksi legal aktual terpetakan dan terakses. Fitur yang tidak didukung tidak dibuat palsu. Akses retur/refund/garansi/ulasan, stok batch/FIFO, status/arsip, kategori, profil/legalitas, metode/tarif pengiriman, bank, finance, teknisi/kehadiran/lokasi/rekap tetap tersedia sesuai kontrak. Refund jasa tidak terlewat.
- [ ] Assign/Ganti Teknisi dari Detail Pekerjaan saat guard sah; jadwal hanya tab dengan shortcut menuju tab; pengiriman transaksi dari Detail Pesanan, kebijakan dari Pengaturan.
- [ ] Semua route/bookmark/query lama yang relevan kompatibel, chat/notifikasi/record links membuka objek yang tepat dengan auth. Tab/filter/search/page tetap saat kembali. Active state induk benar pada detail/form/alias.
- [ ] Header identitas usaha konsisten dengan akun/scope yang sah; menu akun pribadi berbeda dari profil usaha. Tidak ada data organisasi/role lain.

### 10.2 Kriteria UI/UX dan bahasa

- [ ] Desktop Dasbor Merchant: 4 KPI compact, queue 7/5 dengan stok, tren+produk jika ada, preview pesanan; Provider: 4 KPI, queue/jadwal 7/5, status/tim 5/7, preview pekerjaan. Grid reflow saat no-data, tidak layout single column panjang pada desktop normal.
- [ ] Queue/header bagian awal terlihat di viewport pertama sesuai target, bukan banner/angka/grafik dekoratif; count dan daftar tujuan sinkron. KPI dan panel tidak mengulang seluruh dataset.
- [ ] Pada daftar operasional transaksi, tabel inti terbaca dan action terlihat tanpa body overflow desktop; tidak menambah 4–5 kartu statistik tak dibutuhkan. Row mobile mudah digunakan.
- [ ] Detail Pesanan/Pekerjaan punya action panel sebelum progres/rincian. Satu CTA sah atau pesan menunggu yang jelas. Fase pekerjaan 5 kelompok dan akses 14 tahap/detail aktual. Tidak ada penugasan palsu atau state kontradiktif tanpa penjelasan.
- [ ] Katalog produk/jasa form panjang full page, field kondisional, input dipertahankan ketika error/unsaved guard, kategori menunggu persetujuan tidak dianggap tersedia. Pengajuan kategori daftar default + CTA.
- [ ] Pengaturan per topik, area layanan mudah ditelusuri, tarif/jadwal sesuai data, tidak kehilangan field.
- [ ] Pesan berfungsi desktop dan mobile; inbox/chat/context, status kirim, composer, tidak thread/polling ganda.
- [ ] Purnajual actionable hanya kasus yang memerlukan respons, kasus selesai riwayat, Refund terkait tidak memaksa persetujuan ulang. Paket dan riwayat garansi terpisah. Nol ulasan "Belum ada penilaian".
- [ ] Keuangan jenis dana, dompet, settlement, pencairan, riwayat dan bank terpisah sesuai kontrak; dana yang sudah dilepas tidak dihitung tertahan. Tidak double-count atau dummy.
- [ ] Report filter konsisten, grafik proporsional dan data nyata, zero/null/error dibedakan; export hanya bila berfungsi.
- [ ] Tidak ada raw enum, versi/port/backend/English error atau istilah developer yang terlihat, termasuk tooltip, notifikasi, tabel, dialog, form, chart, state, accessibility label. Bahasa Indonesia biasa dipakai. Label S-Pay/brand dan nomor referensi yang berguna tetap.
- [ ] Workspace berbeda dari card (usulan #F3F7FB + putih), brand resmi #0F4C81 dan #F43F5E; warna turunan konsisten. Satu app shell, icon, tipografi, spacing, button, status, table, form. Tidak gradient/kartu/dekorasi berlebihan.
- [ ] Semua CTA, filter, tab dan link benar berfungsi; loading/empty/filter tanpa hasil/error/partial failure jelas; retry aman; konfirmasi berisiko dan feedback sah.
- [ ] Responsif dan aksesibilitas: 390/768/1024/1280/1440 (dan 320 jika relevan), label terbaca, no body clipping, keyboard/focus/modal, target sentuh, contrast, reduced motion. Tidak hanya screenshot satu ukuran.

### 10.3 Kriteria integritas bisnis dan regresi

- [ ] Semua tindakan yang valid menggunakan mutation existing; role/scope/guard, status/transisi, payload, pengecekan pembayaran, persetujuan dan otorisasi tetap. Tidak enum/status baru untuk sekadar tampilan, tidak API/DB migrasi.
- [ ] Perlu Ditangani default dan KPI/shortcut mencakup semua tindakan sebenarnya termasuk siap kirim; pekerjaan menunggu pihak lain bukan perlu tindakan jika provider tidak berhak.
- [ ] Label berbeda untuk pembayaran, fulfillment, penugasan, pengerjaan/kunjungan, pelunasan, settlement, garansi; tak ada inferensi salah.
- [ ] Perubahan stok sah, FIFO/batch/riwayat dan reservasi tetap; input tidak valid, stale, cancel dan duplicate tidak menyalahi mekanisme.
- [ ] Biaya survei gratis/berbayar, booking, assignment dan respons teknisi, approval biaya, diagnosis-only, servis selesai belum lunas, pembatalan, garansi, reassign/konflik sesuai aturan. Active akun ≠ ready.
- [ ] Pencairan/refund/settlement memakai sumber sah; tidak mengubah komisi, biaya, jangka waktu, kewajiban, ledger atau transaksi lama; zero/error dibedakan. Timeout finansial tidak blind retry.
- [ ] Tidak menimpa perubahan sah dari aktor lain; konflik/stale state di-refresh dengan pesan. In-flight disabled, payload/retry aman. Cache/record/list/dashboard konsisten.
- [ ] Tidak memicu transaksi produksi atau membocorkan data/kredensial; test menggunakan data/akses sah.
- [ ] Lint/typecheck/unit/integration/build dijalankan sesuai script yang tersedia dan preflight; hasil failure existing/regression dibedakan. Jalankan E2E/smoke browser jika environment uji tersedia. Build pass saja bukan bukti UX.
- [ ] Dokumen kontrol, keputusan, daftar gap dan bukti pengujian ringkas lengkap; pekerjaan belum teruji ditandai jujur.

### 10.4 Skenario tes end-to-end (minimum; pilih objek uji aman)

| Test ID | Given / When | Expected |
|---|---|---|
| M-T01 | Masuk Merchant, ada pesanan baru dan PACKED yang perlu dikirim | Dasbor dan Perlu Ditangani menemukan record yang tepat; count/filter konsisten. |
| M-T02 | Klik KPI siap kirim, buka detail, lalu kembali | Filter siap kirim, pencarian dan halaman kembali sesuai konteks. |
| M-T03 | Pesanan belum memenuhi syarat bayar/proses | Tidak menawarkan mutation yang dilarang, status menunggu dan pihak yang tepat. |
| M-T04 | Pesanan memenuhi syarat kirim; pilih metode existing | Aksi valid di detail, review alamat/biaya, hasil aktual dari server, resi hanya jika sah. |
| M-T05 | Stok tidak cukup/kurir tidak ada/request gagal | Pesan mudah dipahami; tidak pesanan/resi ganda; tindakan lanjutan yang sah. |
| M-T06 | Buat/edit produk tunggal dan varian dengan foto/garansi | Semua informasi/form/field asli berfungsi, tidak default salah, input error dipertahankan, daftar refresh. |
| M-T07 | Katalog aktif/nonaktif/arsip/pulihkan jika ada | Filter menemukan semua status, histori tetap, action sesuai izin. |
| M-T08 | Tambah stok produk/varian dengan batch yang valid | Data terbaru, batch/mutasi/reserved/FIFO sah; nilai salah ditolak, no double increment. |
| M-T09 | Pengajuan kategori disetujui/ditolak/pending | Riwayat, status/alasan benar; pending bukan master; input produk terjaga bila aman. |
| M-T10 | Ubah konfigurasi pengiriman/radius/tarif yang didukung | Validasi range/interval benar, feedback nyata; bukan update pesanan lama secara sepihak. |
| M-T11 | Pengajuan retur/Refund terkait satu transaksi | Detail kasus asli, status dan keputusan sesuai izin; tidak menyamakan refund berhasil dengan retur disetujui. |
| P-T01 | Masuk Provider, pesanan baru + perlu penugasan + agenda | KPI/queue/preview menunjukkan data valid, klik menuju filter/tab tepat, tidak chart fiktif. |
| P-T02 | Pekerjaan menunggu biaya diagnosis | Panel status dan action sesuai guard actual, bukan kontradiksi; jika assignment boleh, status bayar tetap terpisah. |
| P-T03 | Pekerjaan memenuhi syarat assignment | Pilih kandidat valid, konfirmasi, server update; respons tugas belum diterima tidak disebut diterima. |
| P-T04 | Kandidat tidak eligible/teknisi menolak/terjadi race | Tidak membuat assignment ganda; pesan dan opsi sah, state diperbarui. |
| P-T05 | Klik agenda Pekerjaan → Jadwal | Tanggal/waktu/teknisi aktual, detail kanonik, tidak kehilangan konteks saat kembali. |
| P-T06 | Menunggu pelanggan menyetujui estimasi | Status penanggung jawab benar; Provider tidak menggantikan persetujuan. |
| P-T07 | Cabang survei gratis/berbayar, diagnosis tanpa pengerjaan, tolak biaya | Tampilan sesuai contract branch, tidak paksa 14 step atau pembayaran sama. |
| P-T08 | Servis selesai tetapi belum lunas | Status pengerjaan dan tagihan beda; transaksi tidak otomatis diselesaikan. |
| P-T09 | Pekerjaan selesai/garansi, kasus batal atau klaim | Timeline sah, alasan, status garansi, link kasus; tindakan final benar. |
| P-T10 | Tambah/Edit Layanan dengan tarif/jenis/survei/durasi/garansi | Field kondisional dan validasi, tidak ubah kontrak pesanan lama; Performa Layanan di Laporan Kinerja. |
| P-T11 | Daftar, detail, undang, status/penangguhan teknisi | Akses benar, dampak pada tugas aktif dipertimbangkan, no destructive action dominan; status akun dan kesiapan beda. |
| P-T12 | Kehadiran/Lokasi/Rekap | Periode, check-in setting, peta sah dengan timestamp/stale/no data; jumlah selesai tidak disamakan dengan tugas. |
| P-T13 | Ubah profil, jam, area, konfigurasi pemesanan/pengiriman | Field asli tersedia, save/validation benar, tidak mengubah pesanan lama, unsaved guard. |
| S-T01 | Buka dari notifikasi/Chat/Retur/Garansi | Record/thread/role/scope tepat, back/forward menjaga konteks. |
| S-T02 | Chat gagal atau timeout | Input tidak hilang, pesan tidak ganda, feedback sah. |
| S-T03 | Case selesai dan case aktif | Perlu Ditangani hanya record yang membutuhkan aksi dan sah. |
| S-T04 | Ubah Paket Garansi (uji aman) / lihat riwayat | Paket berbeda dari kontrak; periode garansi lama tidak berubah tanpa aturan. |
| S-T05 | Belum ada review, kemudian data review valid | "Belum ada penilaian", bukan 0,0; target/balasan benar. |
| S-T06 | Dana tertahan, dilepas, siap dicairkan, S-Pay, pencairan | Scope, definisi dan riwayat/sumber jelas; released tidak counted held; saldo tidak double-count. |
| S-T07 | Simulasi pencairan dengan rekening/nominal valid dan error/timeout | Review fee/tujuan sesuai data; status aktual; cek riwayat sebelum retry; tidak transfer nyata. |
| S-T08 | Laporan / Laporan Kinerja ganti periode | KPI, grafik, tabel, ekspor yang ada konsisten; tidak ambil data periode berbeda tanpa label. |
| S-T09 | Filter tanpa hasil, no-data, partial error, reload | Pesan spesifik, reset/filter tetap, retry aman, tidak nol/dummy. |
| S-T10 | Status tidak dikenal dari fixture | Label aman, action dilarang sampai valid, tidak raw enum. |
| S-T11 | Record berubah dari perangkat lain | Refetch, tidak menimpa perubahan, tombol berubah sesuai state. |
| S-T12 | Uji session/role/scope berbeda dengan metode aman (fixture/guard tests) | Akses ditolak sesuai kontrak; identitas dan data tidak tertukar; tidak expose record. |
| S-T13 | Uji ukuran desktop/mobile, zoom, keyboard | Nav/tab, tabel, modal, form, chart, CTA dan composer dapat dipakai tanpa clipping; focus dan label terlihat. |
| S-T14 | Audit copy seluruh role/subview | Semua pesan awam, status manusiawi, tidak service/port/version/enum/code; tidak mengorbankan arti bisnis. |
| S-T15 | Route, query tab lama (termasuk performa), back/forward/bookmark | Tujuan baru tepat, kompatibel, tidak 404 atau kehilangan data. |

### 10.5 Uji tugas pengguna (target, bukan klaim)

Lakukan first-impression / 5-second scan, lalu task test pada tampilan yang benar-benar berjalan jika memungkinkan. Jika belum ada partisipan pengguna nyata, tandai sebagai uji heuristik oleh agent, bukan penelitian pengguna. Catat titik kebingungan, jumlah langkah yang tidak perlu, scroll, salah klik, keberhasilan tugas dan masalah yang ditemukan. Tidak menuntut jumlah klik kaku jika review/konfirmasi bisnis dibutuhkan.

| Role | Pertanyaan/tugas | Jalur yang diharapkan |
|---|---|---|
| Merchant | "Pesanan mana yang harus aku tangani sekarang?" | Dasbor → queue atau KPI → Pesanan terfilter → Detail → aksi sah |
| Merchant | "Bagaimana aku mengirim barang?" | Detail pesanan → Atur Pengiriman jika diizinkan |
| Merchant | "Barang apa yang hampir habis?" | Dasbor → Peringatan Stok → Stok terfilter → Tambah Stok jika sah |
| Merchant | "Aku mau mengubah harga barang." | Produk → Katalog → Edit |
| Merchant | "Ada barang yang dikembalikan." | Purnajual & Ulasan → Pengembalian Barang → detail kasus |
| Merchant | "Di mana hasil penjualanku?" | Laporan Penjualan (evaluasi); Keuangan (dana) |
| Provider | "Pekerjaan mana yang belum punya teknisi?" | Dasbor → Perlu Penugasan → Detail → Tugaskan Teknisi |
| Provider | "Apa jadwal hari ini?" | Dasbor Agenda / Pekerjaan → Jadwal |
| Provider | "Sedang menunggu apa?" | Detail Pekerjaan → Tindakan Berikutnya/Menunggu dan status |
| Provider | "Aku perlu mengatur kehadiran teknisi." | Teknisi → Kehadiran |
| Provider | "Layanan mana yang banyak dipesan?" | Laporan Kinerja → Performa Layanan, jika data tersedia |
| Keduanya | "Berapa yang bisa dicairkan, dan apa saldo S-Pay?" | Keuangan → Ringkasan / Pendapatan & Pencairan / Dompet S-Pay |
| Keduanya | "Kenapa proses tidak berhasil?" | Error awam, solusi nyata dan data/input sebelumnya aman |

Perbaiki temuan yang menyulitkan pengguna. Jangan menutup gap bisnis dengan elemen visual saja.

---

## 11. Change control, deliverables, dan Definition of Done

### 11.1 Keputusan yang wajib dicatat
- Perubahan dari layout, mapping, atau label V2 karena bukti dari repository; jelaskan tradeoff, fitur yang dipertahankan, tujuan user, dan dampak. Jangan lakukan scope creep diam-diam.
- Route lama vs baru, alias/filter, status/action/metric yang valid, fitur yang tidak didukung, serta status testing.
- Jika aturan bisnis tidak jelas, periksa source code/API contract dan ajukan pertanyaan spesifik. Jangan berasumsi dana/kategori/label sudah benar, jangan menyembunyikan masalah dengan label hardcoded. Kesalahan akses atau finansial diprioritaskan; pilih default aman tanpa membuka data, dokumentasikan dan minta keputusan sebelum perubahan backend.
- Usulan workspace #F3F7FB, token turunan, dan label awam (Laporan Kinerja, Pengembalian Barang/Dana, Pemesanan) adalah keputusan desain/copy V2. Selaraskan dengan design.md, brand resmi dan kontrak yang nyata. Jika istilah bisnis existing punya arti lain, cari padanan yang tepat dan catat, jangan mengubah aturan.
- Peta fitur lama: jika benar-benar menemukan fitur tambahan yang tidak tercantum dalam dokumen, pertahankan dan tempatkan pada konteks yang paling tepat; jangan membuat menu/fitur baru tanpa justifikasi. Jika tidak dapat menemukan jalur akses yang aman, catat gap dan jangan menghapus fungsi.

### 11.2 Hasil akhir yang wajib disampaikan ke pemilik

1. Ringkasan perubahan nyata per role dan fase, termasuk halaman yang selesai dan belum.
2. Peta navigasi akhir (8/9 menu, tab/destinasi aktual) dan feature coverage matrix; fitur pindahan dan kompatibilitas route.
3. File/component yang diubah, alasan ringkas dan ketergantungan penting; tidak mencampur perubahan unrelated.
4. Ringkasan mapping status/action/metric dan bagaimana P0 (scope identitas, pembayaran-penugasan, settlement/S-Pay) ditangani/diverifikasi; tidak bocorkan data sensitif.
5. Hasil audit UX writing (contoh sebelum/sesudah label teknis), konsistensi visual dan responsive.
6. Bukti uji lint/typecheck/test/build plus smoke/E2E aman; viewport dan skenario diuji, status pass/fail/not run dan alasan. Jika ada screenshot aman dari lingkungan uji, tampilkan representative desktop/mobile tanpa PII atau data produksi.
7. Known limitations, blocker, fitur unsupported, risiko, keputusan yang masih harus dikonfirmasi, serta langkah perbaikan berikutnya. Jangan mengklaim 100% lulus bila belum diuji.
8. Pastikan tidak ada credential/secret/data pelanggan pada source, fixture, output atau screenshot. Tidak deploy/commit/push destructive tanpa izin/instruksi pemilik.

### 11.3 Definition of Done

**Done hanya apabila:** rancangan IA V2 terpenuhi berdasarkan fitur aktual, masing-masing halaman target dapat diakses dan bekerja menggunakan data/guard sah, bahasa Indonesia awam konsisten, visual brand dan layout sesuai Bab 4/5/7, fungsi lama/role/data terjaga, tes relevan dijalankan dan hasil dicatat. Setiap gap atau bagian yang tak dapat diuji dinyatakan eksplisit. Perubahan kode selesai dengan review diff, tidak menyembunyikan bug existing, tidak terjadi scope creep/backend rewrite. Jika waktu terbatas, laporkan fase yang benar-benar selesai dan sisanya dengan akses lama tetap aman.

### 11.4 Instruksi penutup untuk agent

Mulai dari Fase 0. Baca dokumen ini sampai akhir dan gunakan sebagai single implementation contract untuk redesign V2. Jangan melakukan desain hanya demi screenshot; setiap elemen harus menjawab kebutuhan merchant/provider yang telah dipetakan. Terjemahkan kompleksitas sistem menjadi bahasa dan alur yang mudah dipahami **tanpa mengubah aturan bisnis yang sah**. Setelah discovery, implementasi Fase 1–6 secara terkontrol; buktikan setiap batch bekerja dan perbaiki regresi. Jika ada masalah di luar scope atau memerlukan keputusan, ajukan secara spesifik dan lanjutkan bagian aman. Jangan berhenti setelah menghasilkan rencana.

Tujuan akhir: pengguna membuka SERVIO pada pagi hari, melihat kondisi usaha, menemukan tugas terpenting, membuka record terkait, melakukan tindakan yang benar, dan mendapatkan hasil yang jelas — tanpa harus memahami arsitektur backend atau mempelajari menu yang rumit.

---

## Lampiran A — Cross-check traceability rancangan V2 (untuk agent)

| Keputusan yang telah dirancang | Lokasi spesifikasi | Uji / gerbang |
|---|---|---|
| Mental model merchant = barang/pesanan/stok/dana; provider = pekerjaan/jadwal/teknisi/dana | Bab 1, 2, 5 | Uji tugas 10.5 |
| Semua fitur asli tetap terakses | Bab 2 dan 5 | Feature coverage 8.1, 10.1 |
| Flat sidebar, 8 dan 9 menu, tanpa duplikasi tab | Bab 2, 4, 7 | Fase 1, 10.1 |
| Notifikasi topbar, akun, identitas benar | Bab 2, 4, S07 | P0/Fase 1, S-T01/S-T12 |
| Dasbor dan laporan dipisah; Performa Layanan ke Laporan Kinerja | Bab 2, M01/M08/P01/P09 | Fase 3/5, S-T08/S-T15 |
| Queue action sah, filter default tepat termasuk siap kirim | Bab 3, M01/M02/P01/P02 | M-T01/M-T02/P-T01 |
| Tindakan sebelum detail/progres, 14 tahap dalam 5 fase | Bab 3, M03/P03/P04 | P-T02–09, 10.2 |
| Stok/fase/finance tidak diubah | Bab 3, M06/S05 | M-T08, P-T07/P-T08, S-T06/S-T07 |
| Pengajuan kategori, katalog form full page | M04–M07/P06–P07 | M-T06/M-T09/P-T10 |
| Jadwal dan teknisi terpisah konteks | P02–P05/P08 | P-T03–05/P-T11/P-T12 |
| Purnajual, refund jasa, garansi/ulasan tidak hilang | Bab 2, S02–04 | M-T11/P-T09/S-T03–05 |
| Pencairan & S-Pay tidak dicampur | Bab 3/S05 | S-T06/S-T07, P0 |
| Pengaturan sederhana, area/search, shipping terpisah | M09/P10/S06 | M-T10/P-T13 |
| Bahasa Indonesia biasa seluruh layar | Bab 6 (khususnya 6.5) | S-T14, 10.2 |
| Brand warna/deep blue/coral/soft sky/ivory, workspace/card berbeda | Bab 7, M01/P01 | Fase 1/3/6, 10.2 |
| Tidak membuat fitur/metrik/dummy baru, mempertahankan backend | Bab 0, 3, 8, 9 | Fase 0–6, 10.3 |
| Responsivitas, state, aksesibilitas, UX test | Bab 4/7/10 | S-T09–15, 10.5 |
| Implementasi bertahap, bukti, handover jujur | Bab 8–11 | Definition of Done |

**Akhir dokumen.**
