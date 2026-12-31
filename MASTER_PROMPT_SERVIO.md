# MASTER PROMPT IMPLEMENTASI REDESIGN SERVIO — FLUTTER CUSTOMER

**Versi:** 1.0  
**Tanggal:** 31 Desember 2026  
**Scope:** Redesign UI/UX seluruh customer SERVIO, termasuk autentikasi dan seluruh subhalaman customer.  
**Referensi wajib:** `DESIGN.md` — SERVIO Customer Design System v1.0 (file hasil tahap 8 yang disimpan dengan nama `DESIGN(2).md`).  
**Tujuan:** Implementasi bertahap, terarah, dapat diuji, tanpa merusak fungsi dan aturan bisnis existing.  
**Status dokumen:** Instruksi untuk AI coding agent; bukan klaim bahwa repository sudah diperiksa atau perubahan sudah berhasil dijalankan.

> **Cara penggunaan:** lampirkan file prompt ini bersama file `DESIGN(2).md`, atau salin file design system tersebut ke workspace repository dengan nama yang jelas, misalnya `DESIGN.md` atau `docs/SERVIO_CUSTOMER_DESIGN.md`. Jika repository memiliki `DESIGN.md` lain, jangan menimpanya tanpa memeriksa isinya: gunakan file design system SERVIO v1.0 yang telah disepakati, catat path yang dipakai, dan selesaikan konflik secara eksplisit. Tempatkan kedua dokumen di lokasi yang dapat dibaca AI coding agent. Isi setelah garis pemisah adalah instruksi implementasi yang dapat diberikan langsung kepada agent. Mockup tahap 7 boleh dilampirkan sebagai referensi komposisi visual saja.

---

## 0. Role, mandat, dan hasil akhir

Bertindaklah sebagai **Senior System Analyst, Product UI/UX Designer, Senior Flutter Engineer, dan QA Engineer** untuk proyek SERVIO. Posisikan juga dirimu sebagai customer nonteknis yang ingin membeli barang, memesan jasa rumah tangga, mendapatkan bantuan Analisis AI, dan mengelola pesanannya. Customer tidak harus memahami struktur database, microservice, istilah engineering, atau cara aplikasi dibangun.

Lakukan audit source code dan implementasi redesign nyata pada repository Flutter existing. Jangan berhenti hanya pada analisis, konsep, saran, mockup, atau rencana. Audit dahulu, implementasikan secara bertahap, validasi tiap modul, dan lanjutkan sampai definisi selesai terpenuhi sejauh lingkungan dan otorisasi memungkinkan. Jika ada blocker nyata, lanjutkan bagian aman yang independen dan laporkan blocker dengan bukti; jangan mengklaim berhasil hanya karena UI terlihat bagus.

Target akhir adalah **Warm Modern Marketplace**: aplikasi home service dan belanja produk yang modern, minimalis tetapi tidak polos, hangat, profesional, informatif, responsif, mudah dipahami saat pertama dilihat, dan memiliki identitas SERVIO sendiri. Ambil pola usability umum marketplace (search, kategori, foto, keranjang, contextual action, status pesanan, ulasan), bukan menyalin secara persis UI proprietary aplikasi lain. Desain original SERVIO, dengan aset milik/berizin proyek.

Konsep utama produk:
- **Jasa**: customer memilih dan memesan layanan untuk menyelesaikan masalah.
- **Analisis AI**: customer menjelaskan permasalahan dan menemukan rekomendasi solusi awal.
- **Produk**: customer mencari, membandingkan, dan membeli produk atau suku cadang.
- Beranda membantu discovery; Profil merupakan pusat kendali akun, transaksi, garansi, dan bantuan.

### 0.1 Deliverables yang diharapkan

1. Audit dan inventory route/screen/feature customer existing dengan path file yang benar.
2. Design system customer terpusat sesuai dokumen wajib; reusable widget, theme, formatting, presentational mapping, feedback states.
3. Redesign seluruh screen dan overlay yang dipetakan, termasuk splash, login, register, recovery dan guest.
4. Navigation yang konsisten; seluruh fitur existing tetap tersedia dan bisa digunakan.
5. User flows dan data transaksi terhubung ke mekanisme asli; seluruh teks customer natural dalam bahasa Indonesia.
6. Widget/integration/smoke tests sesuai lingkungan, hasil analyze/build/test, review visual semua modul, dan regression check role lain.
7. Laporan akhir implementasi: perubahan, file, coverage fitur/halaman, pengujian yang dijalankan dan hasilnya, bug existing/blocker, screenshot/bukti visual bila tersedia, serta risiko yang belum terselesaikan.

## 1. Sumber kebenaran dan batasan yang tidak boleh dilanggar

**BACA `DESIGN.md` (atau path file design system SERVIO v1.0 yang terverifikasi) secara utuh sebelum mengedit UI.** File asal yang disediakan user adalah `DESIGN(2).md`. Jangan memilih dokumen desain lain hanya karena namanya sama. Pahami 10 bab, semua design tokens, component library, page templates, aturan bahasa, dan acceptance criteria. Laporkan path yang berhasil dibaca. Jika tidak ada, cari di root/docs/workspace yang diizinkan; minta file jika tetap tidak ditemukan. Jangan mengarang isi dokumen yang tidak dapat diakses.

Prioritas keputusan:
1. Keamanan, otorisasi, kontrak backend, data aktual, aturan bisnis official, dan instruksi repository/project yang sah.
2. Scope dan keputusan eksplisit user dalam master prompt ini; khususnya pemisahan Jasa/Produk, AI center, role customer, dan bahasa Indonesia natural.
3. `DESIGN.md` untuk standar visual, ukuran, warna, komponen, state, aksesibilitas, dan pola layout.
4. Mockup/wireframe tahap 7 hanya referensi komposisi; tidak menggantikan data atau aturan bisnis. Harga, foto, spesifikasi, lokasi, rating dan masa garansi pada mockup adalah ilustrasi.
5. Konvensi source code existing dan keputusan teknis yang paling kecil risikonya.

Jika ada konflik, jangan diam-diam melakukan perubahan yang mengubah business rule atau role lain. Catat konflik, buktikan lewat source, pilih representasi UI yang aman, minta persetujuan untuk perubahan fungsi/kontrak yang keluar scope. Jika dokumen menggunakan istilah teknis dalam penjelasan internal, istilah tersebut bukan copy yang akan tampil di layar; aturan bahasa pada bagian 8 prompt ini menjadi ketentuan final untuk tampilan customer.

### 1.1 Scope yang disetujui

- Aplikasi `servio_mobile` Flutter, termasuk tampilan mobile dan Flutter Web pada viewport mobile. Lokasi folder ini adalah konteks proyek sebelumnya, bukan asumsi path; cari repo sebenarnya.
- Role customer: splash/onboarding/auth, root tabs, seluruh feature/page/subpage/dialog/sheet customer existing.
- Penyesuaian presentasi, navigasi, validasi tampilan, loading/error/empty states, formatting data, responsive layout, UI accessibility, serta perbaikan defect UI yang terverifikasi.
- Komponen reusable dan theme scoped hanya untuk customer; shared component boleh ditata agar customer mempunyai variant tanpa mengubah default role lain.

### 1.2 Di luar scope, kecuali ada persetujuan eksplisit

- Redesign admin, provider/mitra, merchant/toko, worker/teknisi, role selain customer, dan aplikasi web Next.js terpisah.
- Rewrite backend, perubahan endpoint/API contract, model/domain state machine, schema database, migration baru, seed/reset produksi, business policy atau authorization.
- Migrasi/ubah konfigurasi payment gateway, webhook, key, environment atau kredensial DOKU; pertahankan integrasi existing. Jangan membuat checkout palsu atau status sukses buatan.
- Menambah fitur unsupported: top-up/pembayaran S-Pay, voucher, flash sale, coins, membership, PayLater, live video, realtime map, chat/AI/media yang belum tersedia, data rating/verified/stock palsu.
- Deploy production, push/force-push, commit perubahan orang lain, hapus/migrasi data nyata atau mengirim transaksi nyata tanpa instruksi khusus. Jangan lakukan pembayaran, pesanan, chat, klaim, pencairan, atau perubahan akun asli sebagai tes di production. Gunakan test fixture/mocks/lingkungan test resmi dan terisolasi bila tersedia.

Jangan memasukkan secret, password, token, data sensitif customer ke source, screenshot, report atau log. Jangan membaca atau mempublikasikan isi secret kecuali benar-benar dibutuhkan dan diizinkan; gunakan safe masked diagnostics. Jangan bypass session, authorization, validasi payment, eligibility, atau permission. Jangan menghapus perubahan existing atau test untuk membuat hasil tampak lulus.

---

## 2. Hasil pembahasan tahap 1–8 (konteks dan keputusan desain)

Gunakan bagian ini sebagai ringkasan hasil analisis System Analyst yang harus dipertimbangkan selama implementasi. Audit awal berasal dari inspeksi tampilan Flutter Web customer, **belum dari source code**. Temuan visual/behavior di bawah perlu ditelusuri akar masalahnya di repo dan data aktual; jangan menyimpulkan nama file, endpoint atau root cause sebelum audit. Pengujian awal tidak membuat pesanan nyata, pembayaran, klaim, atau mengirim chat.

### Tahap 1 — Existing System Audit

| Temuan audit awal | Dampak customer | Arah perbaikan / validasi |
|---|---|---|
| Splash/onboarding, login terasa kosong/kaku, variasi visual terbatas | Kesannya belum seperti marketplace modern | Brand visual ringkas, form jelas, ilustrasi/foto yang relevan; cek register/recovery yang belum diaudit detail. |
| Beranda didominasi card S-Pay refund/garansi dan informasi administratif | Customer sulit langsung menemukan barang/jasa | Marketplace-first: search, masalah yang perlu tindakan, banner, shortcut compact, kategori, rekomendasi. |
| Katalog Jasa/Produk masih tergabung, global dan domain search berulang | Membingungkan, boros ruang | Pisahkan root Jasa dan Produk, satu search per konteks. |
| Gambar placeholder/tidak proporsional dan overflow rentang harga | Kurang percaya, informasi terpotong | Foto actual + fallback, card adaptif, harga tidak terpotong; uji small viewport. |
| Detail jasa memuat estimasi, survei, coverage, mitra, SOP, garansi, ulasan dan produk terkait | Informasi cukup tetapi hirarki kurang jelas | Hero foto, decision information lebih dulu, section detail, sticky CTA. |
| Booking 4 step sudah ada | Perlu lebih fokus dan mudah lanjut/kembali | Keluhan, Lokasi, Jadwal, Ringkasan; draft aman, editable, validation, biaya transparan. |
| Lifecycle jasa banyak tahap internal, progress berulang pada card | Sulit tahu tindakan berikutnya | Mapping status customer-friendly, detail timeline aktual; tampilkan next action yang eligible. |
| Detail produk: SKU panjang, varian, stok, coverage dan spesifikasi | Detail teknis mendominasi nama produk | Image-first, nama & harga, varian/kompatibilitas, seller/detail terstruktur. |
| `Beli Sekarang` pada audit memasukkan item ke cart | Barang tak sengaja tersimpan / customer harus mencari kembali | Telusuri kontrak checkout existing; direct flow tetap berfungsi tanpa unwanted cart side effect bila aman dan supported. |
| Checkout total sempat berubah saat loading | Risiko customer melihat nominal salah | Jangan tampilkan total interim sebagai final; lock submit sampai quote canonical valid; validasi race/stale. |
| Pesanan produk berlabel seperti `Booking Baru` di salah satu tampilan | Customer tidak tahu status sebenarnya | Map status khusus produk. Pelacakan manual aktual tanpa peta/GPS palsu. |
| Chat sempat tampil kosong saat loading; send/ack perlu QA | Customer tidak yakin pesan terkirim | Skeleton/loading terpisah, status pesan berdasarkan acknowledgement nyata; verifikasi fungsi tanpa mengirim chat produksi. |
| Counter garansi home/profil/list tidak konsisten pada audit; progress sisa hari juga tidak cocok | Customer salah memahami perlindungan | Sumber data yang konsisten dan perhitungan masa berlaku yang benar; cek status/eligibility. |
| S-Pay existing untuk refund, bukan top-up | Risiko dianggap dompet pembayaran umum | Label saldo pengembalian dana, pengelolaan rekening/pencairan/mutasi; tanpa fitur dompet palsu. |
| Hard refresh pernah kembali ke guest | Risiko sesi customer kehilangan konteks | Verifikasi session persistence/auth restore secara aman; jangan bypass auth. |
| Analisis AI sebagai fitur tengah dengan input dan contoh masalah | Potensi pembeda SERVIO | Conversation-first, prompt contoh, respons terstruktur dan rekomendasi valid; tidak otomatis pesan/beli. |

Prioritas issue saat audit/QA: **P0** risiko transaksi/auth dan data (total canonical, status payment, session, counter garansi, overflow informasi penting); **P1** imagery, search, status wording, chat loading/delivery, progress garansi; **P2** empty state, consistency, transition dan microinteraction. Jika akar issue di backend, laporkan dengan bukti dan pisahkan scope; jangan mengklaim perbaikan backend tanpa perubahan/otorisasi yang sah. Jangan menggunakan angka demo sebagai konfigurasi bisnis.

### Tahap 2 — Design Reference & Benchmarking

Referensi user menampilkan marketplace, home service, tracking, profile shortcut, foto dominan, sticky action, compact kartu pesanan, chat, ulasan dan empty state. Terapkan kelebihan usability tersebut dengan desain khas SERVIO. Jangan menyalin layout kompetitor secara identik; hindari pola monetisasi/dekorasi yang tidak ada. White sebagai ruang utama, Deep Blue untuk kepercayaan, Coral terbatas, Soft Sky dan Warm Ivory untuk variasi; foto aktivitas layanan dan foto produk asli. Tampilan tidak boleh seperti dashboard admin, template card bertumpuk, atau aplikasi polos seragam.

### Tahap 3 — Feature Mapping

Preserve seluruh kemampuan yang benar-benar ada. Klasifikasikan setiap feature/screen existing: **pertahankan**, **redesign**, **pindahkan lokasi akses**, **konsolidasikan navigasi/komponen**, atau **verifikasi (belum jelas/unsupported)**. Jangan menghilangkan feature yang valid, menambah feature unsupported, atau membuat handler dummy yang hanya render UI. Setiap perubahan harus punya owner/customer goal, data/action, route canonical, state loading/error/empty, dan acceptance test. Kelompok fitur: AUTH, HOME, SEARCH, LOC, JASA/SVC, BOOK, AI, PRODUCT/PRD, CART, PAY, ORD-J, ORD-P, CHAT, NOTIF, AS, SPAY, REVIEW/REV, ACC. Daftar page mapping di bagian 7 adalah baseline yang menyeluruh; audit repo untuk feature tambahan yang masih customer scope.

### Tahap 4 — Information Architecture

Root shell setelah session resolution:

```
SERVIO Customer
├─ Beranda
├─ Jasa → Kategori / Cari → Detail Jasa / Mitra → Pesan Jasa
├─ Analisis AI → Hasil / Rekomendasi → Detail Jasa atau Produk
├─ Produk → Kategori / Cari → Detail Produk / Toko → Keranjang atau Beli
└─ Profil
   ├─ Pesanan Saya: Jasa | Produk → Detail / Penawaran / Progres / Lacak
   ├─ Garansi Saya / Komplain / Pengembalian Dana
   ├─ S-Pay: Saldo pengembalian dana / Riwayat / Rekening / Pencairan
   ├─ Aktivitas: Favorit / Penilaian / Riwayat Layanan / Rekomendasi / Notifikasi
   └─ Akun: Alamat / Edit Profil / Keamanan / Pengaturan / Bantuan / Legal
Akses bersama: Pencarian, Lokasi, Keranjang, Chat/laporan, pembayaran yang valid.
Publik/auth: Splash, Onboarding, Masuk, Daftar, Pemulihan Password, Tamu.
```

Akses dari berbagai entry point harus mengarah ke screen/route canonical yang sama (contoh: home active order, notifikasi, profile shortcut mengarah ke detail pesanan yang benar); jangan membuat duplicate screen hanya beda asal. Tidak semua fitur menjadi halaman baru: modal/sheet cukup untuk filter, varian, konfirmasi, pilih lokasi yang sederhana. Halaman kompleks boleh full screen. Data sensitif dimunculkan hanya pada konteks yang diperlukan.

### Tahap 5 — Navigation Architecture (keputusan terkunci)

**Bottom navigation: Beranda | Jasa | Analisis AI | Produk | Profil.** Jasa dan Produk harus terpisah, AI tepat di tengah dan prominent tetapi tidak terlalu besar. Label selalu terlihat, selected state jelas, white background, divider ringan, icon konsisten. Root nav hanya di lima root pages. Detail, form, payment, chat conversation, checkout dan screen dengan sticky CTA transaksi menggunakan back/full screen dan tidak menampilkan bottom navigation bersamaan. Pertahankan drawer/route existing jika diperlukan oleh role lain, tapi jangan memaksakan ke customer.

- Beranda: satu pencarian global, lokasi, keranjang/cart dan chat. Jasa/Produk: satu pencarian domain, filter, tanpa search ganda. Cart dan chat akses cepat dari header yang relevan. Notifikasi dan active orders tersedia lewat Profil/shortcut/entry point yang sesuai.
- Per-tab scroll dan filter/query, draft buku alamat/booking, varian, origin/deep link dipertahankan semaksimal mungkin menurut architecture dan keamanan. Android/web back kembali ke origin aktual. Jangan membuat user kehilangan hasil pencarian saat kembali dari detail.
- Guest bisa melihat konten publik yang existing. Aksi terlindungi diarahkan ke Masuk; restore intent dengan aman jika didukung, jangan auto checkout/order setelah login. Sesuaikan session/role guard asli.
- Back pada form dengan perubahan belum tersimpan mengikuti konfirmasi yang relevan; tidak paksa dialog pada setiap back. Keyboard dan safe area tidak boleh menutupi CTA/input.

### Tahap 6 — User Flow & Business Rules

Jasa dan barang memiliki alur/lifecycle berbeda. Tidak satukan biaya survei/booking jasa dengan cart barang. User melihat harga, tahap, status, dan tindakan selanjutnya sesuai kondisi actual. Selengkapnya bagian 6.

### Tahap 7 — Layout & Visual Page Design

Pilih layout berdasarkan fungsi: Discovery (beranda/katalog), Detail (hero + keputusan + sticky action), Task (form booking/checkout), Management (pesanan/garansi/profil/chat list), Conversation (AI dan chat), Reading (bantuan/legal), Status (payment). Minimalis berarti terarah; tidak semua informasi harus dibungkus card, tidak semua halaman putih polos. Gunakan foto asli, ilustrasi berizin dan fallback yang jujur; variasi white space, grid, list, section colored surface dan card kebutuhan. Beranda lebih hidup, transaksi lebih tenang, AI conversational, profil personal. Tidak salin foto atau angka ilustrasi mockup ke produksi.

### Tahap 8 — Design System

`DESIGN.md` adalah pedoman wajib: token warna & kontras, typography, spacing, icon, responsive, theme customer-scoped, component library, states, content contract, copy, safe area dan quality gates. Jangan mengganti design system menjadi style hardcode per halaman. Seluruh screen mengonsumsi komponen reusable/semantic theme yang sama; perubahan proporsi sesuai constraint dan aksesibilitas, bukan sekadar mempercantik satu layar saja.

---

## 3. Audit repository dan rencana eksekusi sebelum perubahan

Lakukan audit nyata, terstruktur dan berorientasi implementasi. Baca instruksi repository (README, AGENTS.md, convention, test setup) dan user changes. Periksa git status/diff tanpa menghapus perubahan yang sudah ada. Jangan asumsikan branch, path file, versi Flutter, library state management, router, endpoint, app theme, logo asset atau folder yang belum ditemukan.

### 3.1 Audit minimum

1. Temukan root repo, folder Flutter customer, `pubspec.yaml`, `main`/entry point, router, role/session guards, theme, assets, reusable widgets, screen routes dan deep links. Bedakan Flutter dengan frontend Next.js/backend Laravel.
2. Inventory seluruh customer routes termasuk subpage, sheet/dialog, empty/error states, app-level auth, on/offline, session hard refresh. Pastikan role lain diidentifikasi agar scope redesign tidak bocor.
3. Petakan feature → screen → file → existing controller/provider/bloc/state (sesuai stack) → data DTO/repository/API/handler → business eligibility. Lakukan review kode dan kontrak yang benar-benar tersedia; jangan membuka secret di output.
4. Audit screen yang sebelumnya belum inspeksi lengkap (register/reset/profile/settings/legal/address/review/after-sales subpages, dll). Pastikan feature existing tidak hilang.
5. Cek tiap issue tahap 1: overflow, image fallback, duplicate search, session, cart buy now side effect, async checkout total, status mapping, chat ack/loading, garansi count dan progress. Bedakan observed baseline dari root cause yang terverifikasi. Catat prioritas, bukti, plan correction dan dependency.
6. Cek kemampuan actual: scope search/filter, pagination, category/rating/stock, media AI/chat/ulasan, metode jasa/coverage/slot, multi-store checkout, status penawaran/payment, klaim/return/refund/pencairan, tracking. Fitur yang tidak tersedia jangan diimplementasikan dengan fake state/CTA.
7. Periksa baseline analyze/build/tests dengan command sesuai setup. Dokumentasikan kegagalan preexisting (termasuk environment/dependency), lalu lanjut pekerjaan aman. Tidak deploy/charge production. Test data hanya mock/fixture berizin.

### 3.2 Audit output singkat sebelum coding

Buat catatan kerja dengan tabel berikut (path dan status nyata, tidak mengarang):

| Feature/Page ID konsep | Route/file actual | Data/handler/eligibility | Masalah baseline | Keputusan (retain/redesign/relocate/consolidate/verify) | Test |
|---|---|---|---|---|---|
| ... | ... | ... | ... | ... | ... |

Buat coverage matrix dari page mapping bagian 7. Rincikan tiap screen sebagai `akan diredesign`, `existing shared component digunakan`, `overlay existing`, `tidak ada/unsupported — tidak diinvent`, `blocker` dengan alasan. Catat modul tenant/role yang tersentuh; jangan menganggap semua ID konseptual adalah route terpisah. Jika ada tambahan valid customer screens di repo, masukkan di mapping.

Setelah audit, bentuk urutan kerja modul (bagian 10) dan mulai implementasi. Jangan berhenti menunggu konfirmasi untuk keputusan visual kecil yang sudah diberi standar. Minta user hanya untuk konflik/approval yang nyata: missing mandatory DESIGN file, perubahan business rule/API, tindakan eksternal/production, data migration atau definisi yang tidak dapat dipastikan aman. Bila satu blocker muncul, teruskan bagian independen yang aman.

---

## 4. Standar visual dan design system (merujuk `DESIGN.md`)

### 4.1 Visual identity

Gunakan logo resmi SERVIO existing (motif human-centered/wordmark brand), bukan logo buatan atau wordmark generatif. Konsep **Warm Modern Marketplace**. Tujuan clean, professional, friendly, modern dan human-centered. Kurangi border dan shadow yang berlebihan, card bertingkat, screenshot gaya dashboard; bentuk variasi section dengan white space, photos, soft backgrounds. Headline informatif, tidak ada decorative badges/filler copy. Tampilkan data yang dibutuhkan untuk keputusan dan mengutamakan foto relevan.

### 4.2 Tokens baseline (nilai detail dan semantic aliases di design system)

| Token | Nilai |
|---|---|
| Deep Blue / primary | `#0F4C81` |
| Coral / accent | `#F43F5E` |
| Soft Sky | `#E0F2FE` |
| Warm Ivory | `#FFF8F1` |
| White | `#FFFFFF` |
| Ink | `#172033` |
| Muted brand | `#64748B` |
| Divider | `#E2E8F0` |
| Success accent | `#10B981` |
| Warning accent | `#F59E0B` |
| Error accent | `#EF4444` |
| Info accent | `#8B5CF6` |
| Soft Rose | `#FFE5EA` |

Proporsi brand 65% white, 15% deep blue, 7% coral, 8% soft sky, 5% ivory sebagai visual reference keseluruhan, bukan hard rule per screen. Coral asli aksen, bukan default CTA dengan teks putih kecil (rasio sekitar 3.67:1); jika button aksen dibutuhkan, gunakan semantic Coral gelap `#BE123C` (sekitar 6.29:1 dengan white) sesuai `DESIGN.md`. Text secondary pada pastel gunakan varian `#475569`; gunakan status semantic foreground/tint gelap yang kontras. Gradient brand `#F43F5E` → `#0F4C81` terbatas, soft `#FFE5EA` → `#E0F2FE` untuk welcome/AI, uji kontras. Jangan ubah palette brand asli. Jangan buat semua headline/button/section berwarna biru.

Font rekomendasi Plus Jakarta Sans (400–700) jika asset/license tersedia; jika existing font lebih tepat dan tidak memerlukan dependency/network, evaluasi dan laporkan keputusan. Font fallback sistem. Judul page 20–24 lp, body 14–16, caption 12, price detail 24–28, label nav 12. Spacing scale 4/8/12/16/20/24/32/40/48, margin 16 (adaptasi 12 pada narrow bila perlu), gutter grid 12, radius input/card 12–16, hero 16–20, action min 48–52, touch area 48×48. Ikon outline konsisten, filled/selected bila sesuai. Shadow low/minimal, divider halus. Target kontras teks normal 4.5:1, komponen penting dan teks besar sesuai kriteria 3:1; uji aktual sesuai section 2 DESIGN. Reduce motion, text scale, keyboard, safe area. Nilai detail token yang sudah ditetapkan ikuti file desain, tidak hardcoded berulang.

### 4.3 Technical implementation design system

Gunakan theme scoped customer (`ThemeData`, `ColorScheme`, `TextTheme`, `ThemeExtension` atau mekanisme existing yang kompatibel versi Flutter), bukan global theme seluruh role. Konsolidasikan values ke semantic tokens dan widget reusable; cek widget yang sudah ada sebelum membuat duplicate. Design system boleh di folder customer existing, tidak wajib mengikuti contoh tree. Komponen presentational menerima state/data/handlers dari stack existing; mereka tidak boleh langsung membuat transaksi/network secara liar. Mapping presentasi hanya baca enum/domain data, tidak mengubah model/backend state machine. Format Rp/locale id_ID terpusat, bukan parsing uang dari label tampilan.

Minimal reusable components/patterns (nama konseptual, sesuaikan konvensi repo):

- Shell/root navigation, customer app bar, page content scaffold, sticky action bar.
- Primary/secondary/tertiary/destructive/icon buttons dengan pressed/focus/disabled/loading, semantics.
- Text/password/address/textarea/date-time/select input, inline validation, checkbox/radio, media picker, quantity stepper (batas stok).
- Search, category chips, sort/filter bottom sheet, segmented/status tabs, booking stepper.
- Product/service cards, category tile, editorial banner, compact order/party/warranty/info tile, profile shortcuts, conversation/notification list tile.
- Gallery, price block/summary, status badge, timeline, progress, expandable section, review summary/rating input.
- Bottom sheet/dialog, skeleton/loading, empty/error/inline notice/snackbar/payment status, messaging composer/bubble/context/AI response cards.

Jangan mengganti state management/router/repo networking global hanya untuk theme; jangan menambah dependency tanpa kebutuhan/lisensi/kompatibilitas. Gunakan codebase existing dan incremental diff. Pastikan noncustomer default theme/behavior tidak berubah.

---

## 5. Navigation, layout, responsiveness dan aksesibilitas global

- Lima root tabs persis: **Beranda, Jasa, Analisis AI, Produk, Profil**. Primary selected Deep Blue, inactive secondary, AI sparkle center 44–48 lp, tidak floating over content, safe area + min height baseline 64. Icon + label, jangan symbol tanpa label. Tidak ada tab `Belanja` yang menggabungkan Jasa dan Produk. Keranjang bukan bottom tab.
- Page-specific top bar: Beranda logo/lokasi, cart/chat + search; jasa/product satu search scope; detail/back/actions; management title dan filter. Hindari dua search bar atau judul ganda, tab bar/sticky CTA ganda. Navigation origin, deep links dan state restoration.
- Discovery: margin 16/gutter 12, product grid dua kolom bila cukup ruang, featured jasa photo cards, katalog jasa default horizontal list. Responsive 320/360/390/430 lp; pada narrow/high text scale ubah layout (boleh single column jika dua tidak layak), tablet/web 600+ gunakan max content width/gutter dan grid adaptif. Form max width nyaman di wide; jangan stretch full screen secara berlebihan.
- Detail: gallery hero proporsional, info penting di atas fold sewajarnya, expandable untuk detail panjang (jangan sembunyikan biaya, compatibility atau syarat relevan). Sticky CTA di bawah, content padding bottom mengikuti bar/safe inset; tidak bottom nav transaksi.
- Task: fokus form, stepper pendek, no banner rekomendasi di tengah booking/checkout. Persistent label, helper bila berguna, validation inline dan specific next action. Input media actual, keyboard typing nyaman, hide/show password hit area. Draft tidak hilang saat back/error recoverable.
- Management: list dan compact cards, status + satu tindakan dominan, timeline hanya pada detail bila perlu. No progress bar berulang di daftar. Profile groups (pesanan, perlindungan, aktivitas, akun/bantuan).
- Conversation: message bubble, context card dan composer anchored above keyboard. AI root composer di atas nav/safe area. Chat/AI loading dan retry aman, no false send status.
- Typography hierarchy jelas; harga/nominal tidak terpotong, nama panjang wrap (card truncate judul sewajarnya, detail tetap lengkap). Jangan mengunci text scale global. Uji 1.0/1.3/2.0, focus/semantics/touch target 48; kontras warna state dan teks, screen reader label, keyboard web/desktop, reduce motion. Foto asli dengan aspect ratio/fallback, tidak stretch, jangan crop label barang penting. Bila foto belum ada, placeholder neutral yang tidak menyiratkan barang nyata.

---

## 6. User flow & business rules yang harus dipertahankan

Semua aturan berikut merupakan presentational/user-flow contract dan harus dicocokkan dengan backend yang benar. **Data asli dan eligibility backend adalah sumber kebenaran.** Jangan mengarang policy atau memaksakan status yang belum didukung. Label contoh dalam bahasa customer bukan nama enum baru.

### 6.1 Authentication & guest

Splash/session resolution → onboarding jika sesuai existing → guest/masuk/daftar → home/intent. Public content boleh dijelajahi guest sesuai aturan yang ada. Aksi protected (misalnya checkout/pesan jasa, fitur akun) memerlukan auth. Kembali dari login ke tujuan yang valid bila supported; jangan auto-submit. Pemulihan password mengikuti existing API; tidak janji reset email terkirim bila server gagal. Jika session expired saat form/checkout, tampilkan pesan dan arahkan login, pertahankan draft yang aman, lindungi data pribadi. Jangan menyimpan password mentah atau melewati authorization. Verifikasi refresh web/hard refresh menggunakan mekanisme restore yang existing.

### 6.2 Jasa — alur dua tahap pembayaran jika berlaku

Urutan customer-friendly:

```
Beranda/Jasa/AI → Detail Jasa → Pesan Jasa
  → 1. Keluhan → 2. Lokasi → 3. Jadwal → 4. Ringkasan
  → Buat pesanan → Pembayaran awal bila diwajibkan
  → DOKU (mekanisme existing) → status backend terkonfirmasi
  → Menunggu jadwal / pemeriksaan sesuai lifecycle existing
  → Hasil pemeriksaan + penawaran biaya
  → Customer lihat rincian, setujui/tolak sesuai eligibility
  → Tagihan jasa tahap berikut bila berlaku → bayar dan verifikasi
  → Pengerjaan → bukti/hasil dan tes yang tersedia
  → Customer konfirmasi penyelesaian bila eligible
  → Selesai → Garansi/Ulasan/Riwayat sesuai aturan
```

- Perlihatkan nama layanan, estimasi (bukan harga final), biaya awal/survei hanya jika dikonfigurasi, cakupan kota/lokasi, mitra, mode ke lokasi/bawa bengkel jika supported, jadwal, aturan/garansi sebelum membuat pesanan.
- Step 1: merek/tipe jika diperlukan, keluhan, media yang valid. Step 2: pilih alamat/mode/coverage, patokan dan alamat tujuan sesuai mode. Step 3: secepatnya/slot aktual sesuai rules. Step 4: review semua, edit per bagian, ungkap biaya yang harus dibayar sekarang vs perkiraan berikut, syarat checkbox jika wajib (tidak otomatis setuju). Setiap lanjut harus valid; back preserve data.
- Fee survei bisa gratis, wajib, opsional, refundable/nonrefundable, atau diperhitungkan ke biaya akhir sesuai kontrak asli; audit dan render ketentuan aktual. Jangan hardcode contoh Rp50.000 atau range Rp150.000–300.000. Jika backend menyatakan fee credited ke total, tampil tagihan yang dihitung server; jangan melakukan pengurangan sendiri. Contoh konseptual penawaran Rp200.000 termasuk fee yang sudah dibayar Rp50.000 → sisa Rp150.000 hanya bila rule benar; UI mengikuti invoice canonical, bukan asumsi contoh.
- Penawaran: diagnosis mitra, breakdown biaya jasa/suku cadang, total, sudah dibayar, sisa (jika menyangkut), konsekuensi tolak/batal/refund sesuai policy actual. Tindakan setuju/tolak dan bayar hanya eligible. Jangan menukar invoice awal/akhir; jangan menandai pengerjaan selesai atau payment paid optimistik.
- lifecycle internal banyak tahap tidak dihapus. Tampilkan current stage ke customer dengan next action ringkas; detail mempunyai timeline, bukti sebelum/sesudah, hasil test jika nyata. Jika mitra menandai pengerjaan selesai tetapi customer harus konfirmasi, label `Menunggu Konfirmasi`/`Pengerjaan selesai, konfirmasi hasilnya` sesuai status, bukan langsung `Selesai`. Kemungkinan pembatalan, perubahan jadwal, claim, review mengikuti backend.

### 6.3 Produk — alur pembelian

```
Beranda/Produk/AI/Search → Detail Produk
  → pilih varian + jumlah (jika ada)
  → Tambah ke Keranjang / Beli Sekarang
  → (Keranjang: pilih barang valid per toko)
  → Rincian Pesanan (checkout): alamat + coverage + pengiriman + note
  → Konfirmasi harga/total valid → Buat Pesanan & Bayar
  → DOKU existing → status backend terkonfirmasi
  → Diproses → Dikirim → Tiba → Konfirmasi terima jika eligible → Selesai
  → Beri Penilaian / Garansi / Beli Lagi jika didukung
```

- Varian/nama/stok/harga/kompatibilitas dari data real. Require varian yang wajib sebelum pilih. Quantity tidak melebihi stok server; unknown/unavailable bukan angka 0 palsu. Jangan membuat rekomendasi kompatibilitas sendiri.
- `Beli Sekarang` mengarah ke checkout item yang dipilih atau jalur existing equivalent; audit kemungkinan side effect cart. Jangan mengorbankan kontrak transaksi existing; bila membutuhkan perubahan backend/endpoint, laporkan dan minta approval, jangan hack cart/auto delete item lain.
- Keranjang barang dikelompokkan toko. Checkbox toko/item/semua jika didukung, delete/edit qty sesuai rule, subtotal hanya selected eligible item. Produk habis/tidak valid ditandai; cegah checkout jika tidak ada pilihan valid. Multi-store mengikuti support backend; jangan asumsikan one invoice untuk semuanya.
- Checkout review alamat/recipient, coverage, shipping actual, item per toko, note, subtotal dan fee sesuai data, total kanonik. Jangan tampilkan harga diskon, voucher, ongkir atau fee palsu. Saat alamat/qty/price/filter pengiriman berubah, state quote pending dan CTA disable sampai respons terkini valid; cegah stale response menimpa quote baru. Jika harga/stock berubah, jelaskan dan minta review ulang. Jangan hardcode zero/total lama seolah final.
- Pelacakan menggunakan status/manual tracking/event/kurir/contact sesuai data actual. Jangan peta, animasi kendaraan, ETA atau posisi live buatan. Tindakan terima barang/komplain/batal/return hanya jika eligibility backend mengizinkan.

### 6.4 Pembayaran DOKU (pertahankan integrasi existing)

- Audit existing Flutter payment service/route dan tahap invoice, jangan expose key, jangan mengubah production DOKU/webhook/config atau mengganti provider. Jika issue payment existing tidak membuka halaman/redirect, telusuri dan report root cause tanpa perubahan di luar scope. UI harus mengarahkan ke mekanisme valid user existing, bukan meniru halaman pembayaran.
- Buat pesanan/request payment hanya sekali sesuai orchestration/idempotency existing; lock tombol selama request. Jika redirect kembali, recheck status dari backend. Sukses hanya jika status pembayaran terverifikasi backend; redirect page success/return URL sendiri bukan bukti. Status `Menunggu Pembayaran`, `Pembayaran Berhasil`, `Pembayaran Gagal`, `Batas Waktu Berakhir`, `Pembayaran Sedang Diperiksa` hanya sesuai data aktual. Jika timeout jaringan, recheck invoice existing sebelum menawarkan retry agar tidak membuat invoice/pesanan ganda.
- Bedakan biaya awal jasa, tagihan jasa setelah penawaran dan invoice barang. Tampilkan nominal benar, identifier transaksi (bila perlu), status, due info/instruksi yang supported, action lanjut bayar/cek status/detail sesuai eligibility. Jangan klaim methods QRIS/VA/card yang tidak ditawarkan pada payment gateway aktual.
- Jangan mengirim request payment production saat QA; uji mock/test environment yang authorized. Konfigurasi pembayaran bukan scope redesign.

### 6.5 Status pesanan dan contextual next action

Group `Pesanan Saya`: Jasa | Produk, status tabs menurut enum existing. Jangan mencampur label Jasa/booking pada barang. State table hanya label rekomendasi, petakan *read-only* dari status asli:

| Situasi yang diketahui | Label customer | Tindakan jika diizinkan |
|---|---|---|
| Invoice belum dibayar | Belum Bayar | Bayar Sekarang |
| Jasa terjadwal | Menunggu Jadwal / Terjadwal | Lihat Jadwal |
| Penawaran perlu keputusan | Perlu Persetujuan | Lihat Penawaran → Setujui/Tolak sesuai rule |
| Tagihan jasa tersedia setelah penawaran | Menunggu Pembayaran Jasa | Bayar Jasa |
| Layanan dikerjakan | Sedang Dikerjakan | Lihat Progres |
| Pekerjaan selesai menunggu konfirmasi | Menunggu Konfirmasi | Konfirmasi Penyelesaian |
| Barang diproses | Diproses | Lihat Detail |
| Barang dikirim | Dikirim | Lacak Pesanan |
| Barang tiba dan bisa dikonfirmasi | Tiba | Pesanan Diterima |
| Selesai valid | Selesai | Beri Penilaian / Pesan Lagi / Beli Lagi bila ada |
| Batal valid | Dibatalkan | Lihat Detail jika perlu |
| Komplain berjalan | Komplain Sedang Diproses | Lihat Status Komplain |
| Tidak diketahui | Status belum tersedia | Coba Lagi / Bantuan |

Jumlah tahap internal dapat diringkas dalam status tabs, tetapi tidak mengganti enum atau menyembunyikan informasi penting. Gunakan icon + label semantic, actual event timestamps and progress. Jangan membuat UI semua tombol muncul sekaligus, jangan menampilkan action unavailable. Status dari API harus di-handle unknown dan stale safe, bukan crash atau default success.

### 6.6 Analisis AI

AI tetap center root. Customer menjelaskan masalah (text, photo/video/audio hanya kemampuan API yang terverifikasi), pilih contoh jika membantu. Responses berupa analisis awal, kemungkinan penyebab, saran aman, rekomendasi jasa dan produk real yang relevan, next action ke detail. Jika tidak ada rekomendasi valid, jangan invent barang/mitra/diagnosis; beri alternatif jelajahi katalog atau hubungi bantuan. Jangan otomatis add cart, buat order atau melakukan tindakan atas customer. Tampilkan disclaimer singkat bahwa analisis awal bukan pengganti pemeriksaan teknisi; hindari rekomendasi perbaikan berbahaya. Pertahankan history jika feature existing. Loading/error/retry dan media permission yang jelas, tidak duplicate submit.

### 6.7 Chat, notifikasi dan penilaian

Chat list / thread filter sesuai API, context order/catalog/warranty, clear recipient, media permission/type sesuai support, queue/retry sesuai kebijakan; delivery/receipt/read hanya dari ack data nyata, bukan hanya timestamp. Jangan menampilkan `Belum ada percakapan` sebelum fetch selesai. Notifikasi deep link ke route valid dengan auth/ownership; status yang tidak ditemukan mendapat feedback. Unread count konsisten. Penilaian hanya untuk transaksi eligible, isi rating/text/media sesuai aturan, submit feedback actual, tidak fake bonus coin, tidak klaim review terkirim jika gagal. Jangan log percakapan pribadi.

### 6.8 Garansi, komplain, return/refund, S-Pay

- Garansi jasa dan produk dipisah. Tampilkan masa berlaku/sertifikat, actual count, status active/claim/history, sisa hari berdasarkan tanggal canonical dan timezone/policy. Jika progress `sisa masa garansi`, denominator/remaining harus valid; jangan 21% untuk 19 dari 30 hari. Unknown tidak menampilkan persen palsu. Detail dan ringkasan pakai source yang konsisten.
- Ajukan klaim bila eligible → alasan/solusi yang tersedia → deskripsi/bukti → review ketentuan dan konsekuensi → kirim → status/tanggapan aktual. Pembatalan, perbaikan ulang, return, refund hanya sesuai aturan backend. NIK hanya jika diwajibkan flow aktual dan jelas kegunaannya; jangan broad prompt di profil jika tidak relevan. Avoid exposing data sensitif di list.
- S-Pay = **saldo pengembalian dana** (refund-only). Tampilkan saldo tersedia, pengembalian dana diproses, pencairan diproses, riwayat/mutasi, rekening bank mask, tambah/edit rekening sesuai support, pencairan nominal/review/konfirmasi/status. Tidak top-up atau pembayaran langsung jasa/barang. Jangan mengubah saldo, menetapkan approved, atau menganggap pencairan berhasil sebelum confirmation backend.

---

## 7. Page mapping lengkap dan instruksi layout per modul

Gunakan ID sebagai **desain konseptual** untuk traceability, bukan path/route baru. Cocokkan setiap ID dengan route/widget existing; sheet/dialog boleh tetap overlay. Semua screen harus mencakup tindakan utama, status loading/empty/error/disabled/permission yang relevan, navigation back, safe area, dan user copy yang natural. Tampilkan **informasi yang dibutuhkan**, tidak menambah teks dekoratif, heading ganda, angka dekoratif atau filler. Semua data berasal dari model/handler yang valid.

### 7.1 AUTH — Splash, Onboarding, Masuk, Daftar, Password

| ID | Halaman | Layout, visual dan tindakan |
|---|---|---|
| AUTH-01 | Splash & sesi | Logo resmi pada putih/soft gradient, no fake delay; route berdasarkan auth/session/role aktual. |
| AUTH-02 | Onboarding | Maksimal manfaat yang singkat per slide (jasa, produk, AI); foto/ilustrasi relevan, heading singkat, CTA `Mulai`, `Lewati` jika didukung; tidak whitespace kosong berlebih. |
| AUTH-03 | Masuk | Hero ringkas jika ukuran layar memadai, form email/kata sandi, label persisten, toggle visibility, `Lupa kata sandi?`, `Masuk`, guest `Jelajahi sebagai tamu`, `Daftar`. CTA utama dominan. No tall illustration yang menutup keyboard. |
| AUTH-04 | Daftar | Form-first, judul dan field kontrak aktual; validasi inline, syarat yang memang berlaku, `Daftar`, link `Masuk`. Jangan mengarang field atau wajib NIK. |
| AUTH-05 | Lupa kata sandi | Input/petunjuk sesuai mekanisme sistem, CTA jelas, feedback benar, kembali. |
| AUTH-06 | Reset kata sandi | Hanya jika route/flow existing, ketentuan password, konfirmasi, save, hasil actual. |

### 7.2 HOME, SEARCH, LOC — Discovery

| ID | Halaman | Layout, visual dan tindakan |
|---|---|---|
| HOME-01 | Beranda | Logo/lokasi/cart/chat ringkas → satu search global → action-required order/penawaran/tagihan **jika ada** → satu banner relevan (foto aktivitas layanan) → shortcut kompak Jasa/Produk/Garansi/Pesanan, kategori actual → jasa pilihan (photo cards/horizontal section) → produk pilihan grid → rekomendasi/mitra aktual. Bottom nav. S-Pay dan garansi tidak mendominasi. Banner punya link nyata, bukan promo fiktif. |
| SEARCH-01 | Pencarian global | Input fokus + saran/riwayat jika supported; text clear, search submit, kembali origin. |
| SEARCH-02 | Hasil global | Hasil Jasa, Produk, Mitra dikelompokkan dalam scope tabs sesuai data; `Lihat Semua` hanya bila ada hasil lain; tidak fake result. |
| SEARCH-03 | Pencarian jasa | Satu domain query, filter kategori actual, daftar jasa. |
| SEARCH-04 | Pencarian produk | Satu domain query, filter aktual, grid produk. |
| SEARCH-05 | Filter/sort | Sheet terstruktur, selected visual, `Terapkan`/`Atur Ulang`, jangan invent option/filter. Empty helpful. |
| LOC | Lokasi & cakupan | Pilih lokasi/area atau alamat dari mekanisme existing, state loading/permission/coverage, lokasi aktif real, opsi manual bila ada. Gunakan `Pilih Lokasi`, `Lokasi terjangkau`/`Lokasi belum terjangkau`. |

### 7.3 JASA — Katalog Jasa terpisah

| ID | Halaman | Layout, visual dan tindakan |
|---|---|---|
| JASA-01 | Katalog Jasa | Header Jasa, satu search, filter, kategori chips, hint AI compact, service list horizontal (thumbnail 88–112 lp) dengan nama, estimasi, cakupan/mitra seperlunya. Featured card lebar bila ada. Root nav. |
| JASA-02 | Kategori | Filter/list berdasarkan data backend, stable scroll, `Lihat Detail`. |
| JASA-03 | Detail Jasa | Hero gallery (aktivitas layanan) → nama, estimasi dan biaya awal yang jelas (ivory highlight jika berlaku) → cakupan → mitra → lingkup kerja & proses → ketentuan/garansi → ulasan → rekomendasi service/parts sesuai data. Sticky Mitra/Chat/Pesan Jasa sesuai screen size; akses Mitra dari row jika ruang terbatas. Favorite/share hanya jika ada. |
| JASA-04 | Profil Mitra | Avatar/logo real, identitas, cakupan/jadwal/rating jika tersedia, layanan aktual, CTA pilih layanan/Chat sesuai context. |
| JASA-05 | Ulasan Jasa | Rating/count real, ulasan/photo actual, list/filters supported, empty. |
| JASA-06 | Cakupan layanan | Lokasi terjangkau/not covered dan langkah ganti lokasi/back, jangan fake covered. |

Jasa tidak menggunakan product card yang terlalu sempit untuk rentang harga. Hindari SKU/kode internal/nama backend di card.

### 7.4 BOOK — Booking empat langkah

| ID | Halaman | Layout, visual dan tindakan |
|---|---|---|
| BOOK-01 | Keluhan | Header `Pesan Jasa`, stepper Keluhan/Lokasi/Jadwal/Ringkasan, summary layanan, merek/tipe, keluhan, optional/required media sesuai rule. CTA `Lanjut ke Lokasi`. |
| BOOK-02 | Lokasi | Mode teknisi datang/bawa ke bengkel jika eligible, alamat/coverage/patokan sesuai mode, edit/tambah alamat. CTA `Pilih Jadwal`. |
| BOOK-03 | Jadwal | Pilihan secepatnya / pilih jadwal jika sistem mendukung, tanggal dan jam aktual. CTA `Lihat Ringkasan`. |
| BOOK-04 | Ringkasan | Summary editable per section, biaya awal/tagihan sekarang vs estimasi lanjutan, aturan actual, consent jika wajib. CTA `Buat Pesanan` atau `Buat Pesanan & Bayar`. |

Gunakan form focus white, soft summary satu card, sticky CTA; tidak ada banner/rekomendasi mengganggu. Back preserve input.

### 7.5 AI — Analisis AI center

| ID | Halaman/state | Layout, visual dan tindakan |
|---|---|---|
| AI-01 | Welcome | Header, compact soft gradient/pastel, welcome `Ada masalah di rumahmu?`, 2–3 contoh berdasarkan domain, composer `Ceritakan masalahmu...`, root nav. |
| AI-02 | Input & attachment | Preview media hanya format supported, permission/loading/error/removal, kirim valid. |
| AI-03 | Percakapan/Hasil | Welcome mengecil/hilang, bubble chat, ringkas masalah, kemungkinan penyebab, saran aman, disclaimer analisis awal. |
| AI-04 | Rekomendasi | Card jasa dan produk nyata (pisah), alasan ringkas, arah detail valid; no auto booking/buy. |

### 7.6 PRD — Produk

| ID | Halaman | Layout, visual dan tindakan |
|---|---|---|
| PRD-01 | Katalog Produk | Header Produk, single search/filter, chips kategori actual, optional small banner punya tujuan, grid dua kolom image-first. Card image square contain, nama max 2 lines baseline, harga aktual menonjol, stok/rating/toko jika tersedia, favorite icon. Root nav. |
| PRD-02 | Kategori | Grid result actual, filter/sort, correct scope. |
| PRD-03 | Detail Produk | Hero gallery → harga, nama, rating aktual → varian, jumlah & stok → alamat/pengiriman → aturan garansi/pengembalian → toko → spesifikasi/kompatibilitas/deskripsi → ulasan → rekomendasi. Sticky Chat / Tambah ke Keranjang / Beli Sekarang; judul bukan SKU. |
| PRD-04 | Galeri | Fullscreen gallery/zoom jika existing, count aktual, kembali tanpa kehilangan scroll. |
| PRD-05 | Varian & jumlah | Bottom sheet foto, variant select, stok, qty bounds, harga server, CTA mengikuti origin. |
| PRD-06 | Profil Toko | Identitas toko valid, katalog/grid aktual, chat sesuai context; tidak badge verifikasi palsu. |
| PRD-07 | Ulasan Produk | Rating/count actual, media dan komentar, filter bila supported. |

### 7.7 CART & PAY — Keranjang, rincian, DOKU dan status

| ID | Halaman | Layout, visual dan tindakan |
|---|---|---|
| CART-01 | Keranjang Saya | Group toko, select item/toko/semua, thumbnail 72–88 lp, nama/varian/qty/stok/harga, edit/delete. Sticky selected subtotal + `Lanjutkan Pesanan (n)` (boleh label `Checkout` hanya jika copy yang disetujui dan familiar; prefer Indonesia). Empty `Keranjang masih kosong` → Jelajahi Produk. |
| PAY-01 | Rincian Pesanan (checkout) | Share header plain, alamat, per toko/item, pengiriman, catatan, breakdown biaya dan total canonical, CTA `Buat Pesanan & Bayar` bila valid. No payment during loading. |
| PAY-02 | Pembayaran | Rincian invoice tahap benar dan akses DOKU existing. Jangan render payment provider palsu. |
| PAY-03 | Menunggu Pembayaran | Invoice/status, instruksi/due jika ada, `Lanjut Bayar`, `Cek Status Pembayaran` sesuai eligibility. |
| PAY-04 | Pembayaran Berhasil | Confirmed dari backend, ringkasan dan `Lihat Pesanan`. |
| PAY-05 | Gagal/kedaluwarsa | Teks jelas, `Coba Lagi`/`Cek Status`/bantuan sesuai rule. No duplicate payment/order. |

### 7.8 ORD-J & ORD-P — Pesanan Saya

| ID | Halaman | Layout, visual dan tindakan |
|---|---|---|
| ORD-J01 | Daftar Pesanan Jasa | Segment Jasa/Produk, status tabs jasa, compact cards mitra/objek/status/nominal/next action. No long progress bar duplikat. |
| ORD-J02 | Detail Pesanan Jasa | Current status hero, actionable data, jadwal/alamat/mitra, biaya/keluhan, actual timeline. |
| ORD-J03 | Detail Penawaran | Diagnosis/perkiraan teknisi, item biaya, total dan tagihan aktual, ketentuan terkait, `Setujui Penawaran` / `Tolak` bila eligible. |
| ORD-J04 | Progres Pengerjaan | Tahapan, actual timestamps, foto/bukti/tes bila data, chat sesuai context. |
| ORD-J05 | Konfirmasi Selesai | Bukti hasil, tindakan `Konfirmasi Penyelesaian` hanya eligible, feedback, review/garansi setelah selesai valid. |
| ORD-J06 | Pembatalan Jasa | Alasan dan konsekuensi sesuai policy, confirmation, actual status. |
| ORD-P01 | Daftar Pesanan Produk | Segment Jasa/Produk, tabs khusus barang, toko/thumbnail/item/total/status/action. |
| ORD-P02 | Detail Pesanan Produk | Barang/varian/qty, alamat, total, status, kurir/activity dan actual next action. |
| ORD-P03 | Lacak Pesanan | Timeline aktual, kontak/kurir yang tersedia, tidak peta/GPS palsu. |
| ORD-P04 | Konfirmasi Terima | Ringkasan barang, `Pesanan Diterima` bila eligible, review berikutnya. |
| ORD-P05 | Pembatalan Produk | Alasan, ketentuan, konfirmasi, status aktual. |

Detail penawaran/progres/konfirmasi boleh menjadi section existing di detail order, bukan memaksa route baru. Tindakan status hanya yang diperbolehkan, lihat bagian 6.5.

### 7.9 CHAT & NOTIF — Percakapan dan aktivitas

| ID | Halaman | Layout, visual dan tindakan |
|---|---|---|
| CHAT-01 | Chat | Flat list avatars/name/last message/time/unread; filter Semua/Pesanan/Katalog/Garansi sesuai data. |
| CHAT-02 | Percakapan | Header context mitra/toko, item/order context card, security notice ringkas jika existing, bubbles, composer/media. Send/ack state benar, retry aman, keyboard-safe. |
| CHAT-03 | Pratinjau media | Viewer dan attachment preview sesuai support, close/back. |
| NOTIF-01 | Notifikasi | List event icon, judul/pesan/time/unread, direct deep link valid; state empty hanya setelah sukses fetch. |

### 7.10 AS — Garansi, komplain, pengembalian

| ID | Halaman | Layout, visual dan tindakan |
|---|---|---|
| AS-01 | Garansi Saya | Compact protection header Soft Sky, segment Jasa/Produk, active/claim/history, actual count, sisa hari dan CTA. |
| AS-02 | Detail Garansi | Sertifikat digital, objek, masa berlaku, ketentuan resmi, `Ajukan Klaim Garansi` jika eligible. |
| AS-03 | Ajukan Klaim | Form alasan, deskripsi, foto/video jika supported, solusi actual eligible, consent/ketentuan, `Kirim Klaim`. |
| AS-04 | Detail Komplain | Status actual, timeline, respon, bukti/chat akses yang valid. |
| AS-05 | Pengembalian Produk | Barang, instruksi, status actual sesuai policy, tidak janji approve. |
| AS-06 | Perbaikan Ulang | Ringkasan layanan dan tindak lanjut actual. |
| AS-07 | Pengembalian Dana | Nominal/status/timeline/refund method canonical, no false success. |
| AS-08 | Riwayat Garansi | List selesai/expired/history berbeda dari active. |

### 7.11 SPAY — Saldo pengembalian dana

| ID | Halaman | Layout, visual dan tindakan |
|---|---|---|
| SPAY-01 | S-Pay | Card biru compact saldo pengembalian dana tersedia, yang diproses dan pencairan pending; shortcut Cairkan Saldo, Rekening, Riwayat, transaksi recent actual. |
| SPAY-02 | Riwayat | List dana masuk/keluar, tanggal/nominal/status, detail riwayat sesuai feature. |
| SPAY-03 | Rekening Bank | List rekening masked, edit/seleksi sesuai rule. |
| SPAY-04 | Tambah/Edit Rekening | Form sesuai kontrak dan keamanan, validasi, actual result. |
| SPAY-05 | Pencairan Saldo | Nominal, saldo eligible, rekening tujuan, review/konfirmasi, CTA `Cairkan Saldo`. |
| SPAY-06 | Detail Pencairan | Status dan rincian canonical, next action sesuai sistem. |

### 7.12 REV — Penilaian

| ID | Halaman | Layout, visual dan tindakan |
|---|---|---|
| REV-01 | Penilaian Saya | Belum Dinilai / Ulasan Saya, group jasa/produk atau label objek, compact item dan `Beri Penilaian` bila eligible. |
| REV-02 | Nilai Produk | Foto/varian/produk, star rating jelas, teks ulasan dan media jika didukung, `Kirim Penilaian`. |
| REV-03 | Nilai Jasa | Ringkasan jasa/mitra, pengalaman pengerjaan, rating/text/media sesuai kontrak. |
| REV-04 | Detail Ulasan | Rating, isi review, foto/komentar actual, jangan invent reward/bonus. |

### 7.13 ACC — Profil, alamat, dan seluruh aktivitas/pengaturan

| ID | Halaman | Layout, visual dan tindakan |
|---|---|---|
| ACC-01 | Profil | Header Deep Blue kecil dengan soft sky/coral accents, avatar/name/Edit Profil → shortcuts Pesanan Jasa dan Produk terpisah → tile S-Pay dan Garansi → Aktivitas Saya → Akun & Bantuan. List flat, count aktual, no dashboard besar. Root nav. |
| ACC-02 | Edit Profil | Avatar/data yang dapat diedit, form concise, actual validation. |
| ACC-03 | Verifikasi Identitas | Hanya bila diperlukan dalam konteks aturan yang sah, jelaskan kebutuhan data, no arbitrary NIK prompt. |
| ACC-04 | Alamat Saya | Daftar alamat, alamat utama dan tindakan pilih/ubah/hapus sesuai handler. |
| ACC-05 | Tambah/Edit Alamat | Nama penerima/kontak/lokasi/patokan sesuai kontrak, coverage jika diperlukan. |
| ACC-06 | Favorit | Segment Jasa dan Produk, komponen katalog reusable, removal feedback. |
| ACC-07 | Riwayat Layanan (Logbook) | List/timeline perangkat dan layanan aktual, tidak kata internal `Logbook` jika membingungkan. |
| ACC-08 | Detail Riwayat Layanan | Catatan layanan, informasi perangkat, transaksi terkait sesuai actual data. |
| ACC-09 | Rekomendasi Cerdas | Katalog relevan sesuai sumber yang tersedia, tidak mengarang preference/kompatibilitas. |
| ACC-10 | Pengaturan Akun | Menu settings aktual, group yang mudah dipahami. |
| ACC-11 | Ubah Kata Sandi | Form password, validasi, actual success. |
| ACC-12 | Keamanan Akun | Sesi dan keamanan actual, actions revoke/logout sesuai handler. |
| ACC-13 | Pusat Bantuan | Panduan, kategori problem/contact channel yang tersedia, copy customer-friendly. |
| ACC-14 | Pertanyaan Umum | Accordion/search kalau didukung, jawaban yang sah dan ringkas. |
| ACC-15 | Syarat dan Ketentuan | Readable layout dari konten resmi; tidak mengarang kebijakan. |
| ACC-16 | Kebijakan Privasi | Konten resmi, readable column, jangan mengganti privacy policy. |
| ACC-LOGOUT | Keluar | Confirmation dialog singkat, clear session sesuai mekanisme existing, route auth yang benar. |

Semua subhalaman lain yang nyata pada role customer walaupun belum tercantum di tabel, inventory dan redesign menggunakan template yang tepat. Jangan menghapus page dengan alasan tidak ada mockup. Guest profile mempunyai CTA masuk/daftar dan hanya menu yang memang boleh diakses.

---

## 8. Ketentuan final bahasa Indonesia untuk customer (WAJIB)

**Ini adalah acceptance gate, bukan saran opsional.** Semua string yang terlihat oleh customer harus menggunakan bahasa Indonesia sehari-hari yang natural, jelas, singkat, konsisten dan ramah. Boleh mempertahankan nama feature/brand atau istilah umum yang pelanggan sudah kenal dan punya arti jelas (SERVIO, S-Pay, Analisis AI, AC, QRIS jika benar tersedia). Untuk istilah transaksi, utamakan Indonesia: `Keranjang`, `Rincian Pesanan`, `Lanjutkan Pesanan`, `Pembayaran`. Jangan membiarkan istilah internal, nama widget, kode API, status enum, technical/debug output, teks mockup generatif, judul admin, atau copy yang terasa seperti dokumentasi sistem muncul di customer UI.

Aturan mencakup **setiap** judul, app bar, kategori, chip, badge, label field, placeholder, CTA, bottom navigation, dialog, tooltip, snackbar, toast, error/empty/loading, notif, status, payment, garansi, AI UI copy, pesan upload, pagination, dan semantic accessibility label. Copy static/formatter/mapping UI berada pada sumber yang sesuai struktur localization existing; jangan mengganti message pribadi customer atau isi legal resmi. Konten katalog/user dari database ditampilkan apa adanya sejauh sah dan sesuai fungsi, jangan mengarang/menimpa nama barang/spesifikasi atau percakapan. Untuk error server, petakan ke pesan aman dan actionable; unknown error gunakan fallback umum, detail teknis hanya diagnostik aman developer. AI-generated content tidak bisa dijamin deterministik; pastikan fixed UI strings dan instruksi/presentasi yang dapat dikendalikan berbahasa natural, jangan mengubah makna hasil analisis teknis atau melakukan unsupported backend prompt changes.

### 8.1 Kamus presentasi (jangan mengubah identifier backend)

| Jangan tampilkan | Gunakan pada customer UI |
|---|---|
| Authentication failed / invalid credentials | Email atau kata sandi salah. (hanya jika error benar sesuai) |
| Login / register (heading internal) | Masuk / Daftar |
| Forgot password | Lupa kata sandi? |
| Provider / Merchant | Mitra Jasa / Toko |
| Service booking / Booking Baru | Pesan Jasa / Pesanan jasa baru (hanya untuk jasa) |
| Procurement / Product order lifecycle | Pembelian Produk / Status Pesanan |
| Checkout (jika terasa asing) | Rincian Pesanan / Lanjutkan Pesanan |
| Payment method | Metode Pembayaran |
| Initial fee / booking fee | Biaya Awal / Biaya Survei sesuai jenis tagihan |
| Quotation / quotation approval | Penawaran Biaya / Setujui Penawaran |
| Covered / uncovered | Lokasi terjangkau / Lokasi belum terjangkau |
| Select service mode | Pilih Cara Layanan |
| Start now / Schedule later | Secepatnya / Pilih Jadwal |
| Pending / processing / completed | Menunggu / Sedang Diproses / Selesai, per konteks aktual |
| Approve/reject/cancel | Setujui / Tolak / Batalkan, sesuai tindakan |
| Pending approval | Menunggu Persetujuan |
| Pending payment / paid / expired | Menunggu Pembayaran / Pembayaran Berhasil / Batas waktu pembayaran berakhir |
| Shipment tracking | Lacak Pesanan |
| Upload evidence / attach media | Tambahkan Bukti / Tambahkan Foto atau Video |
| Warranty claim / after sales | Ajukan Klaim Garansi / Garansi dan Komplain |
| Return / refund | Pengembalian Barang / Pengembalian Dana |
| Withdraw balance / transaction history | Cairkan Saldo / Riwayat Transaksi |
| S-Pay wallet | S-Pay — Saldo Pengembalian Dana |
| Logbook / review / favorites | Riwayat Layanan / Ulasan / Favorit |
| SKU / internal code sebagai judul | Nama Produk; kode hanya di spesifikasi bila relevan |
| Fetch data / refresh data / load data | Coba Lagi / Perbarui / Memuat... sesuai konteks |
| API error / HTTP 500 / timeout / stack trace | Terjadi kendala. Silakan coba lagi. |
| Unauthorized / token expired / 401 | Silakan masuk kembali. (hanya jika auth memang berakhir) |
| No data found / empty array | Belum ada [pesanan/percakapan/produk] sesuai halaman dan load sukses |
| Validation failed | Pesan field spesifik, misalnya `Masukkan email yang benar.` |
| Error quantity exceeded | Jumlah melebihi stok yang tersedia. |

Jangan sekadar mengganti semua pesan dengan “Terjadi kesalahan”. Gunakan pesan spesifik yang benar, action berikutnya, dan bahasa pendek. Jangan menampilkan jargon engineer seperti `controller`, `microservice`, `API`, `webhook`, `payload`, `endpoint`, `enum`, `JSON`, `database`, `null`, `undefined`, `exception`, `HTTP`, `fetch`, `DTO` di UI. Tidak berlebihan bahasa promosi (“terbaik”, “terjamin”, “100%”) jika tidak terbukti. Tidak memaksa slang atau emoji di seluruh halaman; tone ramah-profesional. Jangan menyapa dengan nama pribadi bila guest/unknown; `Selamat datang!` cukup. Jangan menyatakan detail error credential jika actual error network.

### 8.2 Contoh copy per kondisi

- Pencarian kosong: `Belum menemukan yang kamu cari? Coba kata kunci lain.`
- Beranda/AI: `Apa yang bisa kami bantu?`, `Ceritakan masalahmu...` (disclaimer perkiraan awal yang singkat).
- Jasa: `Estimasi biaya pengerjaan`, `Biaya survei`, `Cek Cakupan Layanan`, `Pesan Jasa`.
- Booking: `Apa kendala yang kamu alami?`, `Lanjut ke Lokasi`, `Pilih Jadwal`, `Lihat Ringkasan`; jangan copy technical step numbering sebagai label developer.
- Produk: `Pilih varian`, `Jumlah`, `Tambah ke Keranjang`, `Beli Sekarang`, `Stok habis` bila benar; `Cek kecocokan dengan perangkatmu` hanya jika data membantu.
- Checkout saat quote loading: `Sedang menghitung total pesanan...`; jika berubah `Harga atau biaya pengiriman berubah. Periksa kembali pesananmu.`
- Pembayaran pending: `Pembayaranmu belum dikonfirmasi. Cek status atau lanjutkan pembayaran jika masih tersedia.`; confirmed `Pembayaran berhasil`; failed `Pembayaran belum berhasil. Periksa status sebelum mencoba lagi.`
- Status pesanan: `Penawaran biaya tersedia. Tinjau sebelum menyetujui.`; `Pengerjaan selesai. Periksa hasilnya dan konfirmasi jika sudah sesuai.`; `Pesanan sedang dikirim` hanya actual data.
- Chat gagal: `Pesan belum terkirim. Coba lagi.` sesuai state, bukan pesan generic sebelum ack.
- Garansi: `Sisa garansi ... hari` hanya valid, `Ajukan Klaim Garansi`, `Pengajuan sedang ditinjau` hanya jika status aktual.
- S-Pay: `Saldo pengembalian dana tersedia`, `Cairkan Saldo`, `Pencairan sedang diproses` hanya sesuai data.
- Error jaringan: `Koneksi terputus. Periksa internet dan coba lagi.`; unavailable: `Kami belum bisa memuat pesananmu. Coba lagi.`
- Konfirmasi destructive: `Batalkan pesanan ini?` + konsekuensi aktual sesuai rule, CTA `Tetap Lanjut`/`Kembali` atau lebih jelas `Batalkan Pesanan` / `Jangan Batalkan`.

Buat UI copy inventory/diff dan lakukan pencarian string lint sederhana pada widget/l10n/customer mapper. Review juga screenshot/rendered UI termasuk error dinamis. Regex/grep hanyalah pemeriksaan bantuan (identifier internal, konten user dan legal boleh sah); jangan menghapus kode teknis yang seharusnya tetap di source. Tidak mengarang translation yang mengubah business meaning. Gunakan formatter Rupiah `Rp150.000`, locale/tanggal Indonesia, status labels jelas, zero vs null vs loading dibedakan.

---

## 9. Global state contracts, keamanan, dan kualitas interaksi

| State | Perilaku wajib |
|---|---|
| Initial/loading | Skeleton proporsional sesuai konten; tidak flash empty/zero sebagai data aktual. |
| Refresh/pagination | Keep content yang aman, no duplicate items / stale response, indikator sesuai stack, jangan reset scroll tanpa alasan. |
| Empty | Hanya setelah request sukses kosong; ilustrasi ringan, penjelasan dan CTA yang relevan. |
| Partial error | Section yang berhasil tetap tampil; error dan retry lokal. |
| Error/offline | Bahasa Indonesia natural, retry bila aman, draft/input terjaga; state cache/stale diketahui; aksi server tidak dianggap sukses offline. |
| Form validation/permission | Inline error, focus field, explain izin, alternative jika supported. Tidak membocorkan raw error. |
| Disabled/loading submit | Reason jelas apabila perlu; minimum touch, focus, tidak submit ganda, data tetap saat gagal; CTA transaksi lock saat data belum valid. |
| Success | Hanya hasil terkonfirmasi; next step jelas. |
| Pending / unknown | Tidak default success/cancel, status semantik dan pesan bantuan, recheck canonical. |
| Session expiry | Auth safe, restore intent jika mungkin, tidak bypass/auto purchase. |

Animation ringan 120–300 ms sesuai `DESIGN.md`; reduce motion. Skeleton jangan me-refresh keseluruhan screen setiap event, list/grid virtualized, gambar cache/resize sesuai izin, no excessive nested scroll/opacity/rebuild/layout intrinsic berat. Text/keyboard/focus/responsive validated. Untuk uang, klaim, session, privacy dan chat hindari data sensitif di logs. Test tidak mengubah data real.

---

## 10. Urutan implementasi (tahap 10) dan kontrol perubahan

Jalankan batch terstruktur; **lanjutkan implementasi, bukan hanya menghasilkan rencana**. Setelah tiap batch, lakukan verify minimal yang relevan, simpan catatan change scope dan temuan unresolved; lanjut berikut jika aman. Penyelesaian tidak berarti semua fitur baru dibuat, melainkan seluruh feature valid customer existing telah dipertahankan dan diredesign berdasarkan mapping.

| Batch | Pekerjaan | Quality gate sebelum lanjut |
|---|---|---|
| 0 | Audit repo, baca DESIGN, baseline routes/theme/assets/business, mapping, tests | Source paths real, scope/role boundary, baseline errors tercatat. |
| 1 | Customer-scoped theme/tokens, fonts/icons/images, reusable UI kit, formatter/status mapper, shells/states | No role leakage; reusable, visual tokens benar dan accessible; build/analyze subset sesuai setup. |
| 2 | Auth/splash/onboarding/guest, root navigation, route/scroll preservation | Masuk/Daftar/Guest, auth/session/role guards intact, lima tabs benar, back keyboard safe. |
| 3 | Home/search/LOC/Jasa/Produk/catalog/profile toko/mitra/detail/varian/favorite discovery | Data aktual, satu search scope, foto fallback, title/price no overflow, back state preserved. |
| 4 | Analisis AI + Chat & notifikasi | Composer, proper context, recommendation links dan delivery/empty states, actual handlers. |
| 5 | Booking jasa 4 step, detail order jasa/penawaran/CTA/status | Existing rule: stage invoice, validate scope/jadwal, draft, accurate next action; no unintended business change. |
| 6 | Cart/checkout/DOKU entry/payment statuses/order produk/tracking | Canonical total/readable price, pending/error, no duplicate submit, no false payment success; test mock. |
| 7 | Garansi/after-sales/refund/S-Pay, reviews, profil/subpages (alamat, favorit, logbook, pengaturan, keamanan, legal, bantuan) | Source counter/eligibility/deep link, refund-only, every actual customer page covered. |
| 8 | Polish end-to-end: bahasa UI, responsive/contrast/focus, all states, regression, build/test/screenshot review | Definition of done + coverage matrix + report; no hidden broken UX or undisclosed blockers. |

Sesuaikan sequencing teknis jika dependency nyata mengharuskan, tetapi jaga transaksi tidak setengah rusak antara batch; buat perubahan minimal, terisolasi dan dapat diuji. Jangan memodifikasi unrelated files atau file rahasia. Gunakan existing architecture (router, state management, API adapters, dependency conventions). Hindari banyak hardcode, copy-paste screen, duplicated API clients. Gunakan presentational adapter untuk status/formatting. Jika ada data/domain logic defect, isolasi dan laporkan akar; lakukan UI-level safeguard dalam scope, perubahan backend membutuhkan approval.

---

## 11. Test plan dan acceptance criteria (WAJIB)

Berdasarkan acceptance criteria pada `DESIGN.md`, buat dan jalankan pengujian realistis sesuai tool/repo. Jika tidak dapat menjalankan command/perangkat, sebutkan dengan jelas mana yang hanya reviewed, bukan tested. Jangan klaim lulus tanpa bukti.

### 11.1 Test matrix

| ID | Skenario | Kriteria diterima |
|---|---|---|
| QA-01 | Responsive 320/360/390/430 lp, web handheld, tablet/wide jika supported | Tidak ada unintentional overflow/clip, padding/gutter adaptif, gambar tidak stretch, scroll/safe areas tepat. |
| QA-02 | Text scale 1.0/1.3/2.0, keyboard, focus, semantic label, color contrast | Label/harga/CTA jelas, tap area, form scroll, bottom bar tidak tertutup keyboard, reduced motion. |
| QA-03 | Masuk/Daftar/Lupa Password/Guest/hard refresh | Flow valid, auth guard preserved, protected action kembali origin aman; no bypass/no auto transact; error copy tepat. |
| QA-04 | Root/route/back navigation | Lima tab benar, Jasa/Produk terpisah, AI di tengah; per-tab scroll/filter preserved, deep links, no duplicate menus/sticky bar overlap. |
| QA-05 | Home & Search/Jasa/Produk | Single search scope, category/filter only supported, fallback image, long data/no unintentional overflow, real catalog, empty vs loading. |
| QA-06 | Detail Jasa & Booking 4 step | Detail estimasi/biaya awal/coverage, validation, slot, back/edit/draft, true fee rules; order creation gated. |
| QA-07 | Detail Produk, varian, favorit, cart buy-now vs add-cart | Harga, varian, stock, qty bounds, selection; no accidental cart modification; return to origin; favorite doesn't navigate incorrectly. |
| QA-08 | Checkout async totals | Loading/changed price/stock/address/failed fetch/stale response; only canonical total, prevent duplicate tap/request, selected items correct. |
| QA-09 | DOKU mock/authorized test | Correct invoice jasa tahap 1/2 vs barang, pending/confirmed/failed/expired, redirect alone no success, retry no accidental duplicate, no real charges. |
| QA-10 | Pesanan Jasa | Actual state mapping, penawaran approval/rejection and payment eligibility, work evidence, confirm when allowed, refund policy not altered. |
| QA-11 | Pesanan Produk | Status and labels actual, track actual data, receive/return/cancel eligible, no fabricated GPS. |
| QA-12 | Chat, notification & AI | Loading vs empty, context, actual ack/status and retry, deep link, media permissions; AI preliminary and real recommendations, no automatic order; use mocks/authorized. |
| QA-13 | Garansi, komplain, S-Pay & reviews | Counters consistent, expiry/sisa waktu accurate, claims actual rule/status, refund-only SPay, mask sensitive data, eligible reviews. |
| QA-14 | Profil semua subpage | Pesanan groups, shortcuts, address/favorite/review/logbook/account/help/legal reachable, no NIK out of context, logout correct. |
| QA-15 | Error/offline/unknown/empty/partial | All expected states show natural actionable copy, not raw errors or false data; draft preserved where safe. |
| QA-16 | Language audit | All customer visible labels/copy/no technical public jargon; accurate state-to-label; no untranslated enum, raw error or mockup text. |
| QA-17 | Regression noncustomer + security | Admin/provider/merchant/worker unchanged; role/session/authorization preserved, no secret/log leakage/production config changes. |
| QA-18 | Performance & visual review | No major jank/rebuild/stack nested; lazy image/list, stable loading; screenshots all major screen groups reviewed. |

Gunakan widget/unit tests untuk reusable layouts, formatter/status mapping, validation, eligibility state; integration/smoke dengan fixtures/mock server sesuai setup; golden tests jika suite sudah mendukung; `flutter analyze`, `flutter test`, build target mobile/web yang relevan jika environment mampu. Pilih commands sesuai repository dan versi tool yang ada. Jangan menambah dependency besar hanya untuk menjalankan visual test. Pengujian payment/order/chat/claim/refund **tidak menggunakan transaksi asli** tanpa explicit authorization. Capture screenshot yang tidak mengandung alamat, nomor transaksi, rekening, atau data pribadi yang nyata; buat mock fixtures berlabel untuk testing.

### 11.2 Crosscheck visual/UI/UX

- [ ] Warna brand dipertahankan, semantic tokens customer-scoped; Coral accent dengan kontras lulus; white/sky/ivory memberi variasi.
- [ ] Original SERVIO logo dan imagery valid; tidak copy exact competitor/promo palsu.
- [ ] Halaman terlihat modern, hangat, rapi, sederhana; bukan admin dashboard, tidak card bertingkat, tidak white blank berlebihan.
- [ ] Header/label/CTA informasi penting jelas; precise action labels, nav consistent; satu search per scope.
- [ ] Discovery image-first, Jasa berbeda dari Produk, hero/detail/compatibility dan harga mudah dipahami, long text/harga tidak overflow.
- [ ] Semua form/responsive states, keyboard/safe area/text scale/motion/semantics lulus pemeriksaan.
- [ ] Seluruh screen/page/subpage yang benar-benar ada di customer telah dipetakan dan dicek; fitur existing tidak hilang dan action valid.
- [ ] Cart/checkout, DOKU stage, approval/confirmation, status labels, warranty, chat, refund sesuai data canonical, no duplicate submit/fake status.
- [ ] Counter garansi, order/unread, progress aktual/unknown safe; tidak misrepresent saldo, warranty time, rating, coverage, tracking.
- [ ] Bahasa UI natural Indonesia 100% untuk fixed user-facing copy yang dikendalikan aplikasi; tidak internal enum, technical message, filler, raw code/error.
- [ ] Semua component default states dan failure states teruji/dapat diperiksa; offline/cache label bila ada, data tidak dipalsukan.
- [ ] Source code existing architecture/style respected; no unnecessary dependency/changes, no unrelated role/production integration changes.

### 11.3 Usability walkthrough (posisi sebagai customer)

Lakukan walkthrough dan bila user testing tersedia, tugas berikut tanpa memberikan petunjuk cara navigasi terlebih dahulu: mencari servis AC, mencari barang/spare part, menanyakan masalah di Analisis AI, booking, mengetahui estimasi vs biaya survei, memilih varian/beli barang, menemukan tagihan dan status order, menyetujui penawaran, lacak pengiriman, menemukan garansi, komplain/pencairan eligible, memberi ulasan. Periksa apakah customer mengenali halaman dan langkah berikutnya sekitar pandangan pertama (target ~5 detik untuk memahami konteks, bukan hasil yang sudah diukur). Catat misclick, backtracking, friksi dan perbaikan. Jangan mengklaim peningkatan kuantitatif atau user test jika belum dilakukan.

---

## 12. Definition of done — kapan implementasi boleh disebut selesai

Anggap modul selesai hanya jika:

1. Route aktual dan feature existing tercakup, user flow tetap valid, scope role customer terbukti.
2. Layout/reusable component/token sesuai `DESIGN.md`, original brand, hierarchy yang jelas, visual variatif sesuai fungsi.
3. Informasi, eligibility, pembayaran, data transaksi, status, role guard benar dari source of truth; tidak handler mati atau dummy production.
4. Seluruh user-facing copy natural Indonesia, raw system wording tidak tampil.
5. State loading/empty/error/unknown/validation/offline/disabled/success ditangani; no unintentional overflow atau inaccessible CTA; draft/navigation terjaga.
6. Pengujian relevan benar-benar dijalankan dan hasil diketahui, atau blocker dilaporkan transparan. Regression noncustomer, security dan payments checked sejauh lingkungan memungkinkan.
7. Report memberikan bukti perubahan/hasil tes dan unresolved issues. Jangan tandai feature `Selesai` jika belum terhubung API/handler atau tidak diuji sesuai definisi.

Untuk keseluruhan, lakukan final crosscheck semua ID/fitur dengan route inventory. Jangan berhenti setelah redesign Beranda/Jasa/Produk; scope mencakup auth, booking, chat, AI, transaksi, garansi, S-Pay, review, profil dan semua subpage customer. Jika tidak bisa menyelesaikan semuanya karena batas environment/akses/kontrak, beri coverage matrix yang jujur dan exact next steps. Jangan deploy/commit/push atau melakukan tindakan produksi tanpa persetujuan.

---

## 13. Format laporan akhir yang harus dikembalikan oleh AI coding agent

1. **Ringkasan:** tujuan, referensi DESIGN yang dibaca (path/version yang benar), scope actual yang dikerjakan, status hasil (berhasil/parsial/blocked).
2. **Audit baseline:** temuan dan path aktual, prioritas, existing bug vs perubahan redesign, keputusan/risiko.
3. **Change log:** modul dan file yang dibuat/diubah, reusable component/theme mappings, alasan perubahan, bahasa UI mapping. Tidak sertakan secret.
4. **Page coverage matrix:** ID & nama customer page, route/file actual, feature preservation, state coverage, visual/functional status (Done/Partial/Blocked/Unsupported + alasan), test/bukti. Semua halaman actual termasuk subpage.
5. **User flow checks:** jasa & pembayaran bertahap, produk & keranjang/checkout, DOKU, AI, order status, chat, warranty/refund/S-Pay, auth, profile. Bedakan validasi UI vs real backend verification. Tidak menyatakan feature bekerja jika hanya mock.
6. **Testing evidence:** command yang dijalankan, hasil (termasuk failure), perangkat/viewport/text scale, screenshot atau review visual jika tersedia, test fixture/sandbox scope; regression role lain; UI copy audit.
7. **Unresolved issues & assumptions:** apa yang belum diuji, bugs yang perlu backend/approval, compatibility, package/font/asset, exact steps yang diperlukan. Bagi issue P0/P1/P2 dengan bukti.
8. **Final acceptance checklist:** PASS/FAIL/NOT TESTED dan alasan; jangan default centang semua. Tunjukkan keputusan apakah siap untuk review user, bukan klaim siap production tanpa verification dan persetujuan.

Presentasikan progress kepada user pada bahasa Indonesia normal. Komunikasikan hasil yang terverifikasi, bukan filler. Penjelasan internal engineer boleh teknis bila perlu, tetapi user-facing aplikasi tidak boleh menggunakan jargon yang tidak diperlukan.

**Instruksi terakhir:** mulai dengan audit repository nyata dan baca file design system SERVIO v1.0. Lanjutkan implementasi sesuai urutan yang disepakati, jaga keberlanjutan fungsi existing, periksa kembali setiap halaman dan setiap teks customer. Hasil akhirnya harus membuat SERVIO terasa seperti marketplace profesional yang original, modern, rapi, sederhana, hangat, dan langsung mudah dimengerti oleh customer. Jangan hanya mengganti warna/font/radius pada halaman existing; fokus pada pengalaman penuh membeli barang, memesan jasa, memperoleh solusi AI, membayar, memantau pesanan, dan memanfaatkan perlindungan purnajual.

---

## Lampiran — Matriks traceability tahapan 1–8 → instruksi → verifikasi

| Tahap | Lokasi instruksi di prompt | Bukti saat implementasi |
|---|---|---|
| 1. Existing Audit | §2 Tahap 1, §3, §11 | Baseline issues, path nyata, P0/P1/P2, regression evidence |
| 2. Design Reference | §2 Tahap 2, §4, §5, §7 | Screenshot/visual review original SERVIO, bukan clone |
| 3. Feature Mapping | §2 Tahap 3, §3, §7 | Feature-to-route inventory dan coverage matrix actual |
| 4. IA | §2 Tahap 4, §7 | Route canonical dan kelompok profil/pesanan, no missing feature |
| 5. Navigation | §2 Tahap 5, §5, §11 | Bottom nav, origin/back/deep link/state testing |
| 6. User Flow & Business Rules | §6, §7, §11 | Real state mapping, payment/cart/booking/after-sales tests |
| 7. Layout & Visual | §2 Tahap 7, §4–5, §7 | Per-screen composition, responsive screenshot review |
| 8. Design System | §1, §4–5, §9–11, referensi wajib | Token/theme/component reuse, design compliance |
| 9. Final copy requirement | §8, QA-16, §12–13 | Inventory fixed UI copy, dynamic error/state mapping, review teks di tampilan |

### Catatan untuk user/developer

Dokumen tidak mengandung demo credentials dan tidak menyatakan audit source code atau build telah dilakukan pada tahap penyusunan prompt. Salin design system yang benar ke repository dan berikan akses source Flutter, lalu gunakan prompt ini untuk menjalankan tahap 10. Jika file design system tidak terbaca, hentikan keputusan visual yang membutuhkan detail dokumen sampai referensi diberikan. Jangan menimpa file lain hanya karena nama yang serupa.
