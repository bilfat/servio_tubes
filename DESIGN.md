# SERVIO — Customer Design System

**Version:** 1.0 (rancangan untuk persetujuan)  
**Tanggal:** 31 Desember 2026  
**Platform:** Flutter mobile dan Flutter Web dalam viewport mobile  
**Scope:** Role customer, termasuk autentikasi dan seluruh subhalaman customer  
**Design direction:** Warm Modern Marketplace  
**Status:** Spesifikasi desain, belum menjadi implementasi atau hasil pengujian aplikasi.

> Dokumen ini adalah standar UI/UX SERVIO untuk developer dan AI coding agent. Gunakan sebagai sumber utama pengambilan keputusan visual ketika membangun ulang UI customer. Tahap 1–7 (audit, referensi, fitur, IA, navigasi, user flow/business rules, dan layout) menjadi dasar. Jika ada konflik dengan aturan bisnis, data, otorisasi, atau kontrak backend yang telah berlaku, jangan mengubahnya secara sepihak. Identifikasi konflik, verifikasi implementasi aktual, dan minta persetujuan bila perubahan fungsional diperlukan.

## Daftar isi

1. Tujuan, ruang lingkup, dan prinsip
2. Design tokens: warna, tipografi, spacing, bentuk, elevasi, motion
3. Layout, responsivitas, dan sistem navigasi
4. Ikonografi, fotografi, dan brand
5. Component library: standar dan behavior
6. Page templates dan spesifikasi seluruh modul
7. Bahasa UI, format data, dan status
8. Global states, aksesibilitas, dan performa
9. Arsitektur design system Flutter dan aturan implementasi
10. Quality gates, acceptance criteria, dan definisi selesai

---

## 1. Tujuan, ruang lingkup, dan prinsip

### 1.1 Tujuan produk

SERVIO adalah marketplace kebutuhan rumah yang menghubungkan tiga tujuan customer: **memesan jasa**, **membeli produk atau suku cadang**, dan **menemukan solusi melalui Analisis AI**. Ketiganya harus saling melengkapi, tetapi tidak dicampur menjadi alur transaksi yang membingungkan.

Target pengalaman: customer mengenali konteks halaman, informasi penting, dan tindakan utama dalam sekali lihat; dapat menyelesaikan tugas dengan arahan yang jelas; serta merasa aman terhadap harga, status pesanan, dan layanan purnajual.

### 1.2 Ruang lingkup

- Splash, onboarding, login, register, pemulihan password, guest dan session handling.
- Beranda, pencarian, pilihan lokasi, Jasa, Produk, Analisis AI, Profil.
- Detail jasa/mitra, booking, detail produk/toko, varian, keranjang, checkout, pembayaran.
- Daftar dan detail pesanan jasa/produk, penawaran, progres, pelacakan, konfirmasi, pembatalan sesuai eligibility.
- Chat, notifikasi, favorit, ulasan, logbook, rekomendasi, garansi, komplain, refund, S-Pay, alamat, keamanan/pengaturan akun, bantuan dan legal.
- Semua loading, empty, error, offline, permission, disabled, success, dan transaksi pending.

**Di luar scope:** redesign role admin, mitra/provider, merchant, worker; perubahan kontrak API, skema database, integrasi pembayaran, state machine, kebijakan, pricing, aturan otorisasi, atau pengembangan fitur yang belum disetujui. Desain boleh memindah dan menyederhanakan representasi UI, tidak menghilangkan fungsi valid yang sudah tersedia.

### 1.3 Prinsip desain

| Prinsip | Penerapan |
|---|---|
| Clear first | Satu judul jelas, informasi pokok di awal, satu tindakan utama per konteks; CTA tidak tersembunyi. |
| Human & trustworthy | Foto nyata, bahasa Indonesia natural, harga dan status transparan; tidak ada klaim atau badge palsu. |
| Calm but lively | White sebagai ruang utama, Deep Blue sebagai identitas, Coral sebagai aksen, pastel untuk pembeda section. |
| Purposeful density | Informasi relevan mudah dipindai; hindari card bertingkat, ruang kosong terlalu banyak, dan dekorasi tanpa fungsi. |
| Familiar interaction | Pola marketplace yang familier, desain original SERVIO; bukan tiruan visual Shopee atau aplikasi lain. |
| Context preservation | Pertahankan origin, scroll, filter, draft dan pilihan saat navigasi kembali sejauh aman dan didukung. |
| Honest state | Backend sumber kebenaran transaksi, ketersediaan, jumlah, saldo, status, garansi, ulasan. |
| Accessible by default | Kontras, teks yang dapat membesar, target sentuh, semantics, keyboard, fokus dan feedback yang jelas. |

### 1.4 Hierarki perhatian

1. **Identitas halaman dan objek**: judul, foto/nama jasa/produk/pesanan.
2. **Informasi keputusan**: biaya, status, cakupan, jadwal, varian, stok, ketentuan penting.
3. **Tindakan berikutnya**: primary CTA yang relevan dan diizinkan.
4. **Informasi pendukung**: profil toko/mitra, deskripsi, spesifikasi, ulasan, bantuan.
5. **Discovery tambahan**: rekomendasi atau produk/jasa terkait hanya jika relevan dan tersedia.

Gunakan progressive disclosure untuk rincian panjang. Jangan menyembunyikan biaya, batasan, eligibility atau konsekuensi transaksi di balik expandable section yang tidak jelas.

---

## 2. Design tokens

Gunakan token semantik, bukan hex, ukuran, atau shadow yang disalin secara manual ke setiap screen. Nilai di bawah adalah baseline. Satuan geometri Flutter adalah logical pixels, bukan device pixels. Ukuran teks mengikuti text scaling sistem.

### 2.1 Brand primitives — warna asli tetap dipertahankan

| Token | Hex | Fungsi |
|---|---|---|
| `brand.deepBlue` | `#0F4C81` | Identitas utama, CTA dan navigasi aktif |
| `brand.coral` | `#F43F5E` | Aksen energi dan visual, dense highlight terbatas |
| `brand.softSky` | `#E0F2FE` | Section pastel, selected surface dan bantuan |
| `brand.warmIvory` | `#FFF8F1` | Surface editorial, visual hangat, informasi ringan |
| `brand.white` | `#FFFFFF` | Surface utama |
| `brand.ink` | `#172033` | Teks utama |
| `brand.muted` | `#64748B` | Teks sekunder pada white |
| `brand.line` | `#E2E8F0` | Divider dekoratif / border halus |
| `brand.success` | `#10B981` | Aksen sukses |
| `brand.warning` | `#F59E0B` | Aksen peringatan |
| `brand.error` | `#EF4444` | Aksen kesalahan |
| `brand.info` | `#8B5CF6` | Aksen informasi |
| `brand.softRose` | `#FFE5EA` | Surface pastel merah muda |

Referensi proporsi brand: white 65%, Deep Blue 15%, Coral 7%, Soft Sky 8%, Warm Ivory 5%. Ini arah keseluruhan, bukan rumus wajib di setiap screen. Layar transaksi cenderung lebih netral dan beranda lebih hidup.

### 2.2 Semantic color tokens

| Token | Hex | Penggunaan |
|---|---|---|
| `surface.page` | `#F7F9FC` | Latar halaman management atau grup section |
| `surface.default` | `#FFFFFF` | Card, form, detail, dialog, app bar |
| `surface.subtle` | `#F1F5F9` | Field pasif, foto placeholder, group selected neutral |
| `surface.sky` | `#E0F2FE` | Highlight informatif, AI, selected surface |
| `surface.ivory` | `#FFF8F1` | Editorial, hint biaya survei yang tidak bersifat alert |
| `surface.rose` | `#FFE5EA` | Aksen lembut, favorit |
| `text.primary` | `#172033` | Judul, isi utama, nominal total |
| `text.secondary` | `#475569` | Body sekunder di white dan surface pastel |
| `text.muted` | `#64748B` | Metadata kecil pada white; uji kontras jika di atas warna lain |
| `text.inverse` | `#FFFFFF` | Teks pada Deep Blue/dark semantic backgrounds |
| `text.link` | `#0F4C81` | Link dan tindakan tekstual |
| `text.accent` | `#BE123C` | Teks Coral yang membutuhkan kontras tinggi |
| `action.primary` | `#0F4C81` | Primary CTA, filled active control |
| `action.primaryPressed` | `#0B3A63` | State tekan / hover utama |
| `action.secondary` | `#FFFFFF` | Outlined button dengan teks dan border Deep Blue |
| `action.attention` | `#BE123C` | CTA Coral bila benar-benar perlu, teks putih; bukan default CTA |
| `action.attentionPressed` | `#9F1239` | State tekan varian Coral |
| `action.destructive` | `#B91C1C` | Konfirmasi destructive yang eksplisit |
| `action.disabledBg` | `#E2E8F0` | Control tidak aktif |
| `action.disabledFg` | `#64748B` | Label disabled; sampaikan state via semantics |
| `line.subtle` | `#E2E8F0` | Divider decoratif, card outline ringan |
| `line.control` | `#64748B` | Batas input/control bila diperlukan agar terlihat |
| `line.focus` | `#0F4C81` | Fokus 2 lp, jangan hanya bergantung pada warna |
| `overlay.scrim` | `#172033` dengan alpha 0.45 | Modal/backdrop |

`text.secondary`, `text.accent`, warna status gelap dan warna pressed adalah turunan fungsional yang diusulkan, bukan perubahan identitas warna brand. Gunakan warna Deep Blue untuk harga utama; Coral boleh menjadi aksen harga khusus hanya bila memiliki fungsi nyata dan kontrasnya lulus. Jangan menciptakan harga coret/diskon bila backend tidak menyediakan.

### 2.3 Status colors

| Token | Accent/dot | Foreground teks | Background lembut | Penggunaan |
|---|---|---|---|---|
| `status.success` | `#10B981` | `#065F46` | `#D1FAE5` | Selesai, pembayaran terkonfirmasi, garansi aktif jika data sah |
| `status.warning` | `#F59E0B` | `#92400E` | `#FEF3C7` | Perlu tindakan, menunggu persetujuan/perhatian |
| `status.error` | `#EF4444` | `#B91C1C` | `#FEE2E2` | Gagal, error, penolakan yang relevan |
| `status.info` | `#8B5CF6` | `#5B21B6` | `#EDE9FE` | Informasi, penjelasan khusus |
| `status.inProgress` | `#0F4C81` | `#0F4C81` | `#E0F2FE` | Diproses, dijadwalkan, dikirim |
| `status.neutral` | `#64748B` | `#475569` | `#F1F5F9` | Belum tersedia, riwayat, batal normal |

Warna hanya memperkuat makna. Semua chip status memiliki label aktual; status dengan konsekuensi penting juga menggunakan ikon. Hindari menampilkan pembatalan normal selalu merah; bedakan error dari transaksi yang memang dibatalkan. Jangan menganggap warna sukses berarti pembayaran berhasil tanpa konfirmasi backend.

### 2.4 Kontras dan gradient

Target desain: rasio teks normal minimal 4.5:1; teks besar yang memenuhi kriteria ukuran dan komponen visual penting minimal 3:1. Untuk keterbacaan, utamakan 4.5:1 pada seluruh teks aktif; fokus dan batas kontrol penting juga harus terlihat pada surface aktual. Ini target verifikasi desain, bukan klaim kesesuaian aksesibilitas aplikasi secara menyeluruh.

| Pasangan | Rasio perkiraan | Keputusan |
|---|---:|---|
| White `#FFFFFF` pada Deep Blue `#0F4C81` | 8.86:1 | Gunakan pada CTA utama |
| White pada Coral asli `#F43F5E` | 3.67:1 | Jangan untuk teks normal/tombol standar |
| Ink `#172033` pada Coral asli | 4.43:1 | Hindari untuk teks normal |
| White pada Coral gelap `#BE123C` | 6.29:1 | Alternatif CTA aksen yang terbaca |
| Muted `#64748B` pada white | 4.76:1 | Metadata pada white |
| Muted pada Soft Sky | 4.15:1 | Jangan; gunakan `text.secondary` |
| Secondary `#475569` pada Soft Sky | 6.60:1 | Gunakan untuk deskripsi pastel |
| Deep Blue pada Warm Ivory | 8.41:1 | Layak untuk teks/aksi |
| Ink pada white | 16.27:1 | Teks utama |

Accent success/warning/error/info asli tidak otomatis cocok sebagai teks kecil atau foreground di white; gunakan token teks status gelap. Jangan mengandalkan border `line.subtle` sendirian untuk mengidentifikasi input atau fokus.

| Gradient | Stops | Aturan |
|---|---|---|
| `gradient.brand` | `#F43F5E` → `#0F4C81` | Brand moment/ilustrasi terbatas; hindari sebagai latar label kecil bila kontras tidak terjamin |
| `gradient.soft` | `#FFE5EA` → `#E0F2FE` | Onboarding, AI welcome, dekorasi header ringkas, teks gelap |

Jangan menerapkan gradien pada setiap button, card atau header. Gunakan overlay yang terukur atau area warna solid jika teks berada di atas foto/gradient. Verifikasi kontras titik terburuk, bukan hanya warna ujung.

### 2.5 Typography

**Rekomendasi keluarga font: Plus Jakarta Sans** (regular 400, medium 500, semibold 600, bold 700). Prioritas adalah keterbacaan; gunakan font yang sudah dibundel proyek bila font tersebut konsisten/lisensinya jelas. Evaluasi lisensi dan ketersediaan asset sebelum mengganti font; jangan bergantung pada font yang diunduh di runtime. Fallback ke sans-serif sistem apabila asset gagal. Jangan mengganti logo brand dengan tulisan font UI.

| Token | Size | Weight | Line height (baseline) | Contoh |
|---|---:|---:|---:|---|
| `type.display` | 32 | 700 | 40 | Splash/welcome, momen khusus |
| `type.heading1` | 24 | 700 | 32 | Judul besar detail atau welcome |
| `type.heading2` | 20 | 600 | 28 | Judul halaman/app bar |
| `type.heading3` | 18 | 600 | 26 | Judul section |
| `type.title` | 16 | 600 | 24 | Nama jasa/produk utama, card |
| `type.bodyLarge` | 16 | 400 | 24 | Form, pesan, isi penting |
| `type.body` | 14 | 400 | 21 | Deskripsi, list, metadata penting |
| `type.bodyMedium` | 14 | 500 | 21 | Label, informasi ringkas |
| `type.caption` | 12 | 400 | 18 | Metadata sekunder/label kecil |
| `type.button` | 14–16 | 600 | 20–24 | CTA |
| `type.priceDetail` | 28 | 700 | 36 | Harga/rentang harga utama, saldo |
| `type.priceCard` | 16 | 700 | 24 | Harga item katalog |
| `type.navLabel` | 12 | 500 | 16 | Bottom navigation |

Gunakan weight 400–700; tidak perlu banyak variasi. Hindari all-caps untuk label panjang. Gunakan line height proporsional saat pemformatan Flutter (line height multiplier), bukan angka pixel langsung di `TextStyle.height`. Harga menggunakan tabular numerals bila font menyediakan. Judul katalog maksimal dua baris pada text scale normal; nama lengkap selalu terlihat pada halaman detail atau aksesibilitas. Hindari ellipsis untuk nominal, biaya, ketentuan, atau input/error penting. Semua ukuran harus dapat membesar melalui text scaling; tinggi konten bertambah daripada dipotong. Tidak global-clamp text scale.

### 2.6 Spacing, layout grid, radius

Gunakan base unit 4 lp:

| Token | Nilai | Penggunaan |
|---|---:|---|
| `space.0` | 0 | Edge/flush pada foto yang disengaja |
| `space.1` | 4 | Icon–text rapat, metadata |
| `space.2` | 8 | Gap komponen kecil, chip, dalam card |
| `space.3` | 12 | Gap antarbaris/group kecil, thumbnail ke isi |
| `space.4` | 16 | Page horizontal margin, card padding, antar-group |
| `space.5` | 20 | Padding banner/detail khusus |
| `space.6` | 24 | Section spacing, judul ke area utama |
| `space.8` | 32 | Pemisah area besar, onboarding |
| `space.10` | 40 | Welcome/onboarding bila diperlukan |
| `space.12` | 48 | Ruang besar yang memiliki tujuan |

Katalog 2 kolom: gutter 12, page padding 16 (pada layar sempit 12 bila diperlukan). Section horizontal scroll menggunakan padding kiri dan kanan yang selaras dengan konten utama. Default konten: 16 inset, section internal 8–12, jarak antarseksi 24. Jangan memakai spacer besar agar konten tampak penuh; min-height hanya berdasarkan kebutuhan UX.

| Token | Nilai | Penggunaan |
|---|---:|---|
| `radius.xs` | 4 | Badge kecil, kontrol presisi |
| `radius.sm` | 8 | Chip, thumbnail kecil, inner panel |
| `radius.md` | 12 | Input/button, product/service card kecil |
| `radius.lg` | 16 | Card utama, section tile |
| `radius.xl` | 20 | Banner, modal sheet sudut atas |
| `radius.full` | 999 | Avatar, icon circle, chip pendek |

Jangan menggabungkan lebih dari dua radius visual yang berbeda dalam satu komponen; hindari ketergantungan pada bentuk kapsul untuk semua elemen.

### 2.7 Elevation dan stroke

| Token | Nilai usulan | Penggunaan |
|---|---|---|
| `elevation.none` | Tidak ada shadow | List, section, sebagian besar card |
| `elevation.low` | Ink alpha 0.06, blur 12, offset (0,4) | Card editorial/hero tertentu |
| `elevation.overlay` | Ink alpha 0.12, blur 20, offset (0,8) | Floating sheet/dialog |
| `border.subtle` | 1 lp `line.subtle` | Pemisah card opsional |
| `border.control` | 1 lp `line.control` | Input/selection jika perlu affordance |
| `border.focus` | 2 lp `line.focus` | Keyboard/focus state |

Pilih salah satu: whitespace, surface contrast, border, atau shadow untuk memisahkan konten; tidak semuanya secara bersamaan. Hindari nested card dan shadow tebal. Bottom bar bisa menggunakan divider atas halus, bukan bayangan berat.

### 2.8 Icon, ukuran kontrol, motion

| Token | Ukuran baseline | Catatan |
|---|---:|---|
| `icon.inline` | 16 | Ikon metadata/status kecil |
| `icon.default` | 20 | List, field, compact action |
| `icon.action` | 24 | App bar, navigation, CTA |
| `icon.feature` | 28–32 | Shortcut kategori/fitur |
| `icon.illustrative` | 48–80 | Empty state sederhana jika tidak memakai foto |
| `touch.min` | 48 × 48 | Hit area, terlepas dari ukuran ikon |
| `control.height` | min 48 | Input, secondary CTA, qty control dengan hit area memadai |
| `control.primaryHeight` | min 52 | Primary CTA; boleh bertambah jika label wrap |
| `avatar.sm/md/lg` | 32 / 48 / 64 | Chat, profil mitra/toko/customer |
| `nav.baseHeight` | min 64 + bottom inset | Label terlihat dan AI tidak menutupi konten |

Motion: 120 ms press/focus, 180–220 ms perubahan state, 240–300 ms transisi/sheet, skeleton lembut dengan penghormatan reduce motion. Arah animasi natural, gunakan interpolasi sederhana ease-out untuk entrance/ease-in untuk exit. Hindari animasi panjang pada pembayaran/submit, loop mencolok, parallax, dan animasi palsu yang menyiratkan progres nyata. Tidak memaksa animasi pada perangkat dengan reduce motion.

---

## 3. Layout, responsivitas, dan navigasi

### 3.1 Page templates

| Template | Layout | Dipakai pada |
|---|---|---|
| Discovery | Search → (banner jika membantu) → kategori → hasil/rekomendasi → root nav | Beranda, Jasa, Produk |
| Detail | Header minimal → hero foto → info keputusan → supporting sections → sticky CTA | Detail jasa, detail produk |
| Task | Header → progress jika multi-step → form fokus → sticky CTA | Booking, checkout, klaim, register |
| Management | Header → status/segment → list ringkas → contextual action | Pesanan, garansi, chat, profil, notifikasi |
| Conversation | Header → percakapan → composer anchored | AI, chat |
| Reading | Header → text hierarchy → readable column | FAQ, bantuan, legal |
| Status | Ikon/label valid → ringkasan → langkah lanjut | Pembayaran, konfirmasi, error khusus |

Jangan memaksakan card sebagai wrapper semua section. Gunakan area putih terbuka, list dengan divider halus, tile atau card hanya sesuai fungsi.

### 3.2 Responsive Flutter baseline

- Uji minimal lebar 320, 360, 390, 430 lp; tablet/web 600–1024+ juga harus dapat digunakan.
- 320–359: page margin 12 atau 16 sesuai ruang; item harga panjang boleh wrap; katalog bisa beralih satu kolom bila dua kolom menyebabkan overflow/teks terpotong (utamakan dua bila cukup ruang).
- 360–599: 2 kolom produk dengan gutter 12; katalog jasa default compact horizontal list, section unggulan dapat memakai card lebar. Gunakan constraint aktual untuk jumlah kolom, bukan device model.
- >=600: content shell yang nyaman, max-width acuan 720–900 lp untuk discovery bila perlu; grid dapat 3+ kolom berdasarkan minimum tile width sekitar 150–180 lp. Form panjang atau checkout center max-width 520–600 lp. Jangan meregangkan foto, field, bottom bar atau typography ke lebar desktop tanpa batas.
- Gunakan `LayoutBuilder`, `Flexible`/`Expanded`, `Wrap`, responsive grid, dan scrollable yang sesuai arsitektur. Hindari koordinat tetap, `double.infinity` di unbounded axis, nested scroll tanpa keperluan, tinggi card yang mengasumsikan semua judul satu baris.
- Respect `SafeArea`, keyboard `viewInsets`, dan system navigation inset. Sticky CTA berjarak 12–16 dari content, tidak tertutup keyboard; content scroll punya padding bawah sebesar bar aktual.
- Orientation, web back/refresh, keyboard tab traversal dan text scale harus diuji. State per tab dipertahankan sesuai arsitektur sekarang. Jangan memaksa rotasi atau mengunci screen ketika tidak dibutuhkan.

### 3.3 Bottom navigation — keputusan terkunci

**Beranda | Jasa | Analisis AI | Produk | Profil.** Jasa dan Produk terpisah; Analisis AI center prominent. Ikon 24, label 12 baseline; active Deep Blue dengan filled variant atau marker kecil yang konsisten, inactive `text.secondary`. AI memiliki circle 44–48, icon sparkle, tetap dalam safe area; tidak overlap konten. Base height min 64 + safe area; adaptasi untuk text scale besar. Latar putih, top divider tipis. Tapping tab aktif tidak menghapus draft tanpa alasan; per-tab state, posisi scroll, pencarian/filter dipertahankan jika didukung. Jangan membuat bottom navigation ganda pada nested view.

Bottom navigation ada pada root lima tab; detail, checkout, booking, payment, conversation detail, klaim, form, dan halaman dengan sticky transaction action tidak memakai bottom nav bersamaan. Untuk root AI, composer berada di atas nav/keyboard; bila dibuka dari deep link, gunakan konteks navigasi dan tombol kembali yang tepat. Android back/web back kembali ke origin aktual, bukan selalu beranda. Konfirmasi hanya untuk unsaved changes atau konsekuensi nyata. Guest login untuk protected action kembali ke tujuan asal jika didukung; jangan otomatis membeli/membuat pesanan setelah login.

### 3.4 Headers & search

- Beranda: logo resmi, lokasi aktif, satu search field global, akses cart/chat; bila data lokasi belum siap tampilkan `Pilih lokasi` atau placeholder loading, bukan lokasi palsu.
- Jasa/Produk: satu domain search, title, filter dan ikon akses relevan. Jangan menampilkan global search dan domain search bersamaan.
- Detail: back, title/konteks, favorite/share/cart sesuai kebutuhan, hero foto. Header saat scroll tetap ringkas; jangan menutupi foto atau CTA.
- Pesanan, profil, pengaturan, chat, garansi: title jelas, hanya action yang relevan. Badge count diambil dari data aktual, capped visual `99+` hanya bila jumlah aktual >99; semantics tetap informatif.
- Search query/filter/scroll dipertahankan ketika back. Filter sheet punya Terapkan dan Reset, state terpilih jelas, jumlah hasil hanya bila tersedia.

---

## 4. Brand, iconography, dan imagery

### 4.1 Logo

Gunakan logo resmi SERVIO yang sudah tersedia pada proyek: motif human-centered dan wordmark asli. Jangan menggambar ulang logo dengan icon house/sparkle, menyalin visual generatif, mengubah warna atau distorsi. Gunakan varian logo yang disetujui untuk white/blue surface, area clear space yang cukup, rasio aspek asli. Jangan menempel logo SERVIO pada produk/seragam vendor yang bukan milik brand. Slogan asli dapat dipakai di onboarding, bukan di semua halaman.

### 4.2 Iconography

Pilih satu keluarga ikon outline/filled yang tersedia dan berlisensi dalam proyek; baseline visual outline dengan filled selected state bila konsisten. Gunakan 20/24 lp default dan stroke optik seragam. Jangan campur style emoji, 3D, filled, outline tanpa alasan. Ikon kategori dapat berwarna pastel dalam tile; ikon fungsi dominan Deep Blue/text secondary. Ikon yang hanya visual pendamping bukan satu-satunya petunjuk; icon-only button punya tooltip/semantic label.

| Fungsi | Metafora ikon |
|---|---|
| Beranda | House |
| Jasa | Wrench / tools |
| Analisis AI | Sparkles |
| Produk | Shopping bag / package |
| Profil | Person |
| Keranjang | Cart |
| Chat | Message bubble |
| Lokasi | Pin |
| Garansi | Shield check |
| S-Pay | Wallet |
| Pesanan | Clipboard/package |
| Filter | Sliders |
| Jadwal | Calendar |
| Penilaian | Star |

Gunakan ikon ekuivalen dari library yang dipilih; jangan menambah package tanpa cek proyek.

### 4.3 Photography & assets

- Discovery: foto lifestyle teknisi/aktivitas nyata dan produk asli; warm natural lighting, background bersih. Jangan menampilkan ilustrasi AI sebagai bukti pekerja nyata atau barang aktual.
- Product: media asli dari katalog/backend; square 1:1, gunakan `contain` pada surface netral agar barang tidak terpotong. Jangan crop label/kompatibilitas, jangan stretching atau fake packaging.
- Jasa: foto activity/layanan aktual. Card list 88–112 lp thumbnail (1:1), featured 4:3 atau 16:10; detail hero 4:3 atau 16:10 adaptif dengan gallery indicator bila ada beberapa gambar. `cover` dengan crop yang aman.
- Banner: 16:7–16:9 sesuai constraint, copy singkat + CTA nyata, foto editorial. Teks di atas area warna stabil atau scrim yang lulus kontras. Tidak membuat diskon, voucher, live, coins, PayLater, merchant certification palsu.
- Avatar: 40–48 lp list/chat, 56–64 profil; fallback inisial/ikon netral dengan semantic label. Semua foto harus berasal dari data/asset yang diizinkan; jika tidak ada, gunakan placeholder yang jelas dan tidak misleading.
- Empty state: satu ilustrasi ringkas (sekitar 88–120 lp) atau icon, judul, satu pesan bantuan dan CTA. Hindari masking error sebagai empty. Asset optimasi: ukuran sesuai viewport, cache sesuai stack yang sudah digunakan, placeholder dan fallback, lazy loading dan gambar tidak menggeser layout.
- Mockup tahap 7 adalah referensi komposisi saja. Jangan gunakan harga, nama kategori, jaminan garansi, lokasi, foto barang, detail kompatibilitas atau klaim di dalam gambar sebagai data produksi.

---

## 5. Component library

Semua komponen punya variant, state, content contract, accessibility props dan aturan penggunaan. Nama komponen di bawah adalah usulan implementasi; konsolidasikan widget existing sebelum menambah widget baru. Jangan membuat salinan khusus halaman jika komponen dapat dipakai lintas screen.

### 5.1 Buttons & actions

| Komponen | Visual dan ukuran | Behavior |
|---|---|---|
| `ServioPrimaryButton` | Deep Blue, white label 14–16/600, radius 12, min height 52, padding 16 | Satu primary CTA per konteks; full width pada form, fleksibel pada sticky bar; loading mempertahankan lebar dan cegah tap berulang |
| `ServioSecondaryButton` | White/transparent, border Deep Blue, label Deep Blue, min 48 | Tindakan kedua: Chat, Keranjang, Ubah, Kembali; label jelas |
| `ServioTertiaryButton` | Text Deep Blue, no fill, hit target 48 | Lihat semua, edit, lupa password; bukan CTA finansial utama |
| `ServioIconButton` | Visual 20/24 dalam hit target 48 | Favorite, cart, chat, back; semantics label/tooltip; badge hanya data aktual |
| `ServioDestructiveButton` | `action.destructive`, text white; optional outlined | Hapus/batalkan yang memiliki konsekuensi; dialog alasan/konfirmasi sesuai bisnis, tidak dominan di halaman normal |
| `ServioStickyActionBar` | White, 12–16 padding, divider atas, safe area | Satu CTA dominan + max 2 tindakan ringkas; jangan menutup scroll atau keyboard; hide bottom nav di flow transaksi |

Varian state: enabled, pressed, focused, hovered (web/desktop), disabled, loading, success/error feedback. Focus ring terlihat. Disabled bukan hanya perubahan warna; semantic disabled, penjelasan alasan jika perlu. Loading mempertahankan label atau spinner plus label status, lock submit; jangan menganggap success sebelum backend. Jangan menggunakan CTA palsu/dekoratif. Minimum spacing antaraksi dan hit area tidak bertumpuk.

Label action harus konkret: `Pesan Jasa`, `Tambah ke Keranjang`, `Beli Sekarang`, `Lanjut ke Lokasi`, `Pilih Jadwal`, `Lihat Ringkasan`, `Buat Pesanan & Bayar`, `Lihat Penawaran`. Label mengikuti eligibility dan biaya; booking gratis tidak harus menyebut bayar.

### 5.2 Inputs & forms

| Komponen | Standard |
|---|---|
| `ServioTextField` | Persistent label di luar input (12–14/500), contoh placeholder seperlunya, min 48–52, radius 12, padding 12–16; visual focus 2 lp; helper/error di bawah. |
| `ServioPasswordField` | Mask default; visibility toggle hit area 48, semantic label; dukung autofill sesuai platform dan existing security. |
| `ServioTextArea` | Grow/min 3 lines, label persist, counter hanya jika limit nyata; support scroll keyboard, draft. |
| `ServioSelector` | Clear current value + chevron; sheet untuk pilihan sederhana, page untuk pilihan panjang/kompleks. |
| `ServioCheckbox`/`Radio` | Control + label tap area ≥48, whole-row selectable; jangan pisah affordance secara ambigu. |
| `ServioDateTimeSelection` | Pilihan berbasis jadwal aktual; disabled slot tidak tersedia; selected date/time jelas, locale Indonesia. |
| `ServioMediaPicker` | Tile + preview + remove/retry, progress/upload state; izin dan ukuran/type sesuai backend; tidak janji support video/audio jika belum ada. |
| `ServioQuantityStepper` | Minus/value/plus, min hit 48 per aksi, min/max stock server, tampil disabled batas; jangan input angka negatif atau melebihi kapasitas. |

Form: visible labels, error inline spesifik, optional marker bila perlu, gunakan keyboard type/input action/autofill tepat, `Next`/`Done`, keyboard dismiss hanya bila sesuai, data tersimpan per langkah. Validasi sebelum lanjut, jangan clear form akibat API gagal. Redirect dari guest hanya untuk tindakan terlindungi. Gunakan field yang ada pada kontrak API; tidak menambahkan identitas sensitif atau persyaratan baru. Password, NIK, alamat, rekening, chat tidak pernah dicetak ke log analytics.

### 5.3 Search, filter, chips, tabs, stepper

| Komponen | Visual | Interaksi |
|---|---|---|
| `ServioSearchField` | 48–52, radius 12, lead search icon, clear saat terisi | Single search per context; submit dan saran hanya bila didukung; debounce wajar (sekitar 300 ms bila pencarian live sesuai API), cancel stale response |
| `ServioFilterChip` | Selected blue text on sky atau solid blue + white, unselected white + visible outline; min touch 48 | Pilihan terpilih diberi state/text; scroll horizontal atau wrap, reset jelas |
| `ServioSegmentedTabs` | Background subtle, dua/tiga choice, active fill/marker yang jelas | Jasa/Produk, warranty type, review grouping; selection semantics, keep state |
| `ServioStatusTabs` | Scrollable text tabs, active underline, badge hanya counts valid | Filter daftar status tanpa tab terpotong permanen; scroll selected into view |
| `ServioBookingStepper` | Empat step: Keluhan, Lokasi, Jadwal, Ringkasan; numbered/completed + label | Current, completed, upcoming. Back ke langkah valid; tidak lompat ke step yang belum valid; tampil ringkas saat narrow/high text scale |
| `ServioSortSheet` | Header, pilihan, status selected, footer Terapkan/Reset bila diperlukan | Gunakan hanya pilihan yang API mendukung; apply eksplisit, state disimpan; cancel tidak menerapkan perubahan |

### 5.4 Cards & lists

| Komponen | Content contract dan visual |
|---|---|
| `ServioProductCard` | Foto 1:1 contain, favorite overlay hit area, nama 2 baris baseline, harga aktual, rating/stok/toko bila ada. Grid 2 kolom; height fleksibel, alignment harga konsisten. No SKU panjang atau discount palsu. Entire card membuka detail, favorite tidak ikut memicu navigation. |
| `ServioServiceCard` | Thumbnail 88–112 lp 1:1 untuk list; nama, label estimasi/rentang atau harga yang valid, cakupan/mitra seperlunya. Featured variant foto lebar; jangan mengklaim layanan tersedia tanpa data. |
| `ServioCategoryTile` | Icon/foto sederhana pada pastel square 48–56, label pendek 12–14. Visual category asli, 4–5 item sesuai ruang atau scroll; seluruh tile tap. |
| `ServioEditorialBanner` | 16:7–16:9 adaptif; foto nyata, max 1 headline + supporting line + CTA jika perlu; gradient tipis atau split image. Tidak filler atau promo tanpa data. |
| `ServioOrderCard` | Nama toko/mitra, status aktual, thumbnail, nama objek, nominal relevan, 1 CTA dominan dan optional secondary; card content tanpa progress bar panjang berulang. |
| `ServioPartyRow` | Avatar/logo 40–48, nama toko/mitra, metadata valid, link profile/context action. Badge verified hanya dari API. |
| `ServioWarrantyCard` | Objek, status, sisa/berlaku sampai, ringkasan progress yang benar, CTA klaim/sertifikat bila diizinkan. |
| `ServioCompactInfoTile` | S-Pay/garansi/active order, label dan data ringkas, pastel; jangan memenuhi hero area. |
| `ServioListTile` | Icon 20–24, label, optional value/subtitle, chevron bila navigable; min 48/tinggi adaptif, divider ringan. |
| `ServioConversationTile` | Avatar 44–48, nama, preview 1–2 baris, time dan unread actual; tap area seluruh row. |
| `ServioNotificationTile` | Event icon, title, snippet, time, unread style; navigasi langsung hanya ke route yang valid. |

Card response: skeleton dengan rasio yang sama, image fallback, nullable data `—`/label sesuai konteks tanpa mengarang angka, failure retry bila berlaku. Tidak render placeholder sebagai produk/jasa nyata. Card border tipis ATAU shadow low. Jangan membungkus seluruh row dalam beberapa card bertingkat.

### 5.5 Detail, price, timeline, review

| Komponen | Standard |
|---|---|
| `ServioImageGallery` | Hero aspect ratio sesuai tipe; swipe/pagination actual, tap full viewer, fallback; aksesibilitas label foto dan count aktual. |
| `ServioPriceBlock` | Harga utama Deep Blue/ink, 24–28/700 detail atau 16/700 card, label `Estimasi`/`Mulai dari` hanya jika sesuai sumber. Biaya initial/sisa/total dipisah. |
| `ServioPriceSummary` | Label–value aligned, currency formatter, subtotal/ongkir/fee/discount jika valid; total menonjol di akhir. Pending total tidak dianggap final. Harga berubah → info + review ulang. |
| `ServioExpandableSection` | Heading dan ringkasan, `Selengkapnya`/`Ringkas`, keyboard/semantics. Jangan sembunyikan ketentuan biaya/eligibility penting. |
| `ServioStatusBadge` | Status semantic color + teks, optionally icon; label wrap jika perlu. Tidak semua status warna sama atau hanya dot. |
| `ServioTimeline` | Vertikal, current node jelas, actual progress/event/time; pending berbeda dari completed; tidak fabrikasi GPS/time/status. |
| `ServioProgressIndicator` | Determinate hanya bila denominator akurat; loading unknown indeterminate, label makna progress. Untuk warranty: pilih satu makna `sisa waktu` = remaining/total, clamp 0–1, gunakan tanggal backend; jika invalid/unknown jangan tampil persen. |
| `ServioReviewSummary` | Rating dan count aktual; `Belum ada ulasan` jika memang kosong; galeri foto aktual, filter hanya didukung. |
| `ServioRatingInput` | Bintang 1–5 yang dapat diubah, label jumlah untuk screen reader, selected state jelas; default `belum dipilih` kecuali user mengedit nilai ada. |

### 5.6 Overlays and feedback

| Komponen | Kapan dipakai |
|---|---|
| `ServioBottomSheet` | Varian/qty, sort/filter, pilihan lokasi, pilihan singkat. Radius top 20, safe area, drag handle jika dismissible, title dan close, scroll saat konten panjang, sticky footer; cancel tidak commit. |
| `ServioDialog` | Konfirmasi konsekuensi nyata: hapus, batalkan, keluar dari draft; judul dan dampak jelas, Cancel sebagai pilihan aman. Tidak menampilkan dialog untuk setiap aksi rutin. |
| `ServioInlineNotice` | Info biaya, ketentuan, connectivity, validasi; semantic tint/foreground, ikon dan teks, action bila relevan. |
| `ServioSnackbar` | Feedback singkat untuk aksi reversible/nonblocking; undo hanya jika benar tersedia; jangan satu-satunya feedback untuk transaksi/field error. |
| `ServioSkeleton` | Shimmer lembut opsional, bentuk konten aktual; reduce motion, jangan menampilkan empty saat loading, ukuran stabil. |
| `ServioEmptyState` | Icon/ilustrasi ringkas, judul, pesan bantu, CTA relevan. Empty berarti load sukses tanpa data. |
| `ServioErrorState` | Pesan manusiawi dan Retry jika aman; jangan expose stack trace/token; partial error localized. |
| `ServioPaymentStatus` | Pending/success/failed/expired sesuai konfirmasi backend; invoice/retry/status check yang tepat; jangan spoof success dari redirect. |

Modal focus/trap dan keyboard dismissal sesuai platform; back/dismiss mempertahankan draft safe. Untuk confirmation irreversible, modal jangan dismiss tanpa menyimpan keadaan yang benar; route hanya setelah operasi terkonfirmasi. Untuk retry pembayaran/verifikasi status, hindari membuat invoice/pesanan baru tanpa aturan bisnis.

### 5.7 Composer & messaging

`ServioMessageBubble`: visual customer Soft Sky dengan teks ink, pihak lain white/subtle, gap 4–8, max width relatif sekitar 75–80% (bisa adaptasi); wrap teks dan link, waktu & delivery state aktual. `ServioComposer`: text input grow terbatas, attachment sesuai izin/fitur, send enabled hanya saat input valid, anchored di atas keyboard. `ServioContextCard`: ringkasan jasa/produk/pesanan dengan nama, thumbnail, harga valid bila relevan, link detail. `ServioAiResponse`: summary, kemungkinan penyebab, tindakan aman, rekomendasi valid, preliminary guidance; tidak mengklaim diagnosis pasti, tidak automatic booking/buy. Tampilkan loading/error/stream progress hanya bila perilaku API mendukung; retry tidak menduplikasi pesan tanpa kontrol.

---

## 6. Page templates — standar seluruh role customer

ID di bawah adalah **identifier desain konseptual**, bukan route/path yang diasumsikan ada. Verifikasi route, data, eligibility dan widget existing sebelum implementasi. Overlays tidak perlu dipaksakan menjadi route terpisah. Semua page memiliki header/context, status states, dan tindakan valid. Nama modul mengikuti pemetaan tahap sebelumnya.

### 6.1 Auth (AUTH)

| ID | Screen | Layout / Visual / CTA |
|---|---|---|
| AUTH-01 | Splash/session | White/soft gradient, logo resmi, cepat; sesi existing divalidasi sebelum route; tidak fake delay. |
| AUTH-02 | Onboarding | 1 benefit per slide: jasa, produk, AI; gambar/ilustrasi berizin, copy singkat, skip jika didukung, Mulai. |
| AUTH-03 | Login | Hero compact visual jika viewport cukup; email/password persistent labels, lupa password, Masuk primary, guest secondary, Daftar text. |
| AUTH-04 | Register | Form-first, logo kecil/header, field aktual, validasi dan password toggle; Daftar primary, Login secondary. |
| AUTH-05/06 | Lupa/reset password | Form fokus, instruksi sesuai mekanisme aktual, validasi dan status; link kembali. |

Jika session hard refresh berakhir/berubah guest, verifikasi existing auth dan persistence dengan aman sebagai issue fungsional terpisah. Jangan simpan credential mentah atau membuat bypass.

### 6.2 Root Discover (HOME, SEARCH, JASA, PRODUCT)

| ID | Screen | Layout / Visual / CTA |
|---|---|---|
| HOME-01 | Beranda | Logo/lokasi/cart/chat → single search → actionable order/penawaran penting (jika ada) → satu banner relevan → shortcut kompak → kategori → jasa unggulan (photo card) → produk unggulan (grid) → rekomendasi valid. S-Pay/garansi compact, tidak mendominasi; root nav. |
| SEARCH-01/02 | Global search/result | Search fokus, history/suggestion jika didukung; jasa, produk, mitra dikelompokkan; tab filter scope. Back mempertahankan keyword. |
| SEARCH-03/04/05 | Domain search & filter | Satu search sesuai domain, chips, sort/filter sheet, result count hanya data valid, helpful empty. |
| JASA-01/02 | Katalog/kategori jasa | Header + search/filter → category chips → AI hint compact jika relevan → compact horizontal list; featured bisa card lebar. Foto layanan, nama, estimasi, cakupan. |
| JASA-03 | Detail jasa | Hero gallery → nama/estimasi/biaya awal → coverage → mitra → cakupan kerja → ketentuan & garansi → ulasan → rekomendasi. Sticky Mitra/Chat/Pesan Jasa sesuai ruang dan behavior existing. |
| JASA-04/05/06 | Profil mitra, ulasan, cakupan | Profil ringkas dan katalog nyata; rating aktual, detail ulasan; alamat/lokasi dengan coverage result, no fake verified badge. |
| PRD-01/02 | Katalog/kategori produk | Header/search/filter, category chips, banner hanya jika punya tujuan; grid 2 kolom image-first, actual stock/price. |
| PRD-03 | Detail produk | Hero 1:1 adaptif → price/name/rating → varian/stok → shipping coverage → toko → kompatibilitas/spesifikasi/deskripsi → garansi/return → ulasan → rekomendasi terkait. Sticky Chat/Keranjang/Beli; akses toko dari row. |
| PRD-04/05 | Galeri & varian | Fullscreen gallery; bottom sheet photo/varian/stok/qty/CTA sesuai origin. Tidak tambah ke keranjang tak disengaja saat Beli Sekarang; jika implementasi existing bergantung cart, verifikasi dan pertahankan kebutuhan transaksi tanpa membuat unwanted cart item. |
| PRD-06/07 | Profil toko & ulasan | Identitas toko actual, katalog/grid, metadata valid; review summary & list dengan foto user yang tersedia. |

Gunakan fitur favorit/share hanya bila ada handler. Jangan menampilkan produk sebagai jasa atau sebaliknya. Tampilkan kompatibilitas berdasarkan data produk, tidak menebak spesifikasi. Verifikasi cover kota/layanan dan pada saat booking/checkout.

### 6.3 Booking jasa (BOOK)

| ID | Step | Layout / CTA |
|---|---|---|
| BOOK-01 | Keluhan | Stepper, compact service summary, merek/tipe dan keluhan sesuai field aktual, attachment; `Lanjut ke Lokasi`. |
| BOOK-02 | Lokasi | Mode kunjungan/bengkel jika tersedia, alamat/coverage/geo/patokan sesuai flow existing, edit/add alamat; `Pilih Jadwal`. |
| BOOK-03 | Jadwal | Secepatnya/pilih jadwal jika supported, slot valid, summary; `Lihat Ringkasan`. |
| BOOK-04 | Ringkasan | Service/keluhan/alamat/jadwal editable, rincian initial fee, estimasi berikutnya, ketentuan/refund yang berlaku; `Buat Pesanan` atau `Buat Pesanan & Bayar` sesuaikan rule. |

Form multi-step mempertahankan draft dan validasi. Fee survei tidak otomatis selalu wajib/gratis/offset; semua ketentuan mengikuti jasa dan backend. Customer menyetujui jika diwajibkan, bukan checkbox default dicentang. Proses jasa: biaya awal jika berlaku → konfirmasi backend → pemeriksaan → penawaran dan keputusan customer → pembayaran tahap berikut bila berlaku → pengerjaan dan bukti → konfirmasi selesai. Jangan mengganti enum/backend flow dengan mockup UI.

### 6.4 Analisis AI (AI)

| ID | State/Screen | Layout |
|---|---|---|
| AI-01 | Welcome | Header AI, soft gradient/pastel compact hero, 2–3 contoh masalah sesuai domain, composer utama, root nav. |
| AI-02 | Input | Text dan media dari kemampuan API, preview/remove, permission/error, submit valid. |
| AI-03/04 | Conversation/result | Welcome mengecil/hilang saat active, message bubbles, structured response, recommendation card actual, direct link detail jika valid. |

Analisis merupakan perkiraan awal. Jangan otomatis memesan atau menyatakan diagnosis pasti, jangan mengarang rekomendasi katalog atau kompatibilitas. Jangan menampilkan mic/video jika belum didukung. Jika input mengandung masalah berbahaya, jangan memberi arahan teknis berisiko; sarankan bantuan teknisi sesuai konteks. Empty, loading, error dan retry yang aman.

### 6.5 Cart, Checkout, Payment (CART, PAY)

| ID | Screen | Layout / behavior |
|---|---|---|
| CART-01 | Keranjang | Group toko aktual, select item/toko/semua bila supported, thumbnail 72–88, nama/varian/qty/stock/price, ubah/delete dengan feedback; sticky selected subtotal dan Checkout(n). Tidak gabungkan jasa. |
| PAY-01 | Checkout produk | Alamat penerima/edit, item per toko, pengiriman & note bila supported, price summary, atomic total, CTA submit; white + subtle summary; loading disables payment. |
| PAY-02 | Payment launch | Invoice/jenis tagihan benar, nominal dan akses DOKU yang sudah ada. Pertahankan integrasi payment existing, tidak membuat tampilan pembayaran palsu. |
| PAY-03 | Pending | Status menunggu, invoice dan due info jika tersedia, lanjut bayar/cek status bila allowed. |
| PAY-04 | Success | Setelah backend confirmation: status, ringkasan dan Lihat Pesanan. Tidak success hanya dari redirect. |
| PAY-05 | Failed/expired | Status aktual dan tindakan retry/cek status/pembatalan bila eligible; tidak duplicate invoice/pesanan. |

Selection cart source of truth. Hanya selected eligible items masuk checkout. Jika harga, stok, alamat, ongkir berubah, tampilkan feedback dan minta review sebelum bayar. Jika total refresh/loading, lock CTA; jangan tampil angka fallback sebagai total final. Pembayaran jasa tahap 1 dan tahap 2 diberi label yang berbeda, tidak tercampur dengan invoice produk. Tidak memasukkan kredensial/payment secret ke UI atau log.

### 6.6 Orders jasa dan produk (ORD-J, ORD-P)

| ID | Screen | Layout |
|---|---|---|
| ORD-J01 | Daftar pesanan jasa | Pesanan Saya → segmented Jasa/Produk → status tabs aktual → compact card dan context CTA; badge/text jelas. |
| ORD-J02/03 | Detail jasa/penawaran | Current status hero, biaya tindakan berikutnya, penawaran/diagnosis & rincian, alamat/jadwal/mitra, actual timeline. Prioritaskan action yang valid. |
| ORD-J04/05/06 | Progres, penyelesaian, batal | Bukti/progres nyata; before-after/test jika data tersedia; customer confirmation only when eligible; alasan dan dampak pembatalan. |
| ORD-P01 | Daftar pesanan produk | Status produk terpisah, card toko/barang/total/status/action. Jangan label produk `Booking Baru`. |
| ORD-P02/03 | Detail & pelacakan | Ringkasan, alamat, item, total, status timeline, kurir/kontak/event aktual; no fabricated map/real time GPS. |
| ORD-P04/05 | Terima & batal | Konfirmasi hanya eligible; aturan ketentuan dan efek jelas; review tersedia setelah transaksi selesai sesuai sistem. |

Mapping visual status hanya adapter presentasi dari enum/backend existing. Status jasa internal yang banyak dapat disederhanakan menjadi tahap customer-friendly tanpa menghilangkan informasi penting. Contoh label, bukan enum baru: `Belum Bayar`, `Menunggu Jadwal`, `Perlu Persetujuan`, `Berlangsung`, `Menunggu Konfirmasi`, `Selesai`, `Dibatalkan`; produk: `Belum Bayar`, `Diproses`, `Dikirim`, `Tiba`, `Selesai`, `Dibatalkan`. Detail tetap memperlihatkan status lebih spesifik yang diketahui. CTA harga/status harus sesuai backend: Pay, View quote, Approve/reject, View progress, Confirm completion, Track, Receive, Review, Reorder only if eligible. Jika unknown status, tampilkan label netral seperti `Status belum tersedia`, refresh/help, jangan memilih status palsu.

### 6.7 Chat dan notifikasi (CHAT, NOTIF)

| ID | Screen | Layout |
|---|---|---|
| CHAT-01 | List | Tabs Semua/Pesanan/Katalog/Garansi sesuai data, avatar, latest message/time, actual unread; list flat, no nested cards. |
| CHAT-02/03 | Thread/media | Header name/context, optional security notice ringkas, product/service/order context card, message bubble, media preview, composer. State pengiriman akurat, retry aman. |
| NOTIF-01 | Notification | List per event dengan icon semantic, time, unread tint, deep link actual ke order/claim/account. Empty setelah load sukses. |

Jangan tampilkan read/delivered/sent berdasarkan waktu semata. Verifikasi chat send/receive dan server acknowledgements sebagai masalah fungsional bila tidak bekerja. Jangan menampilkan pesan pribadi di analytics/debug. Unread counter menggunakan sumber yang konsisten.

### 6.8 Garansi, komplain, refund, S-Pay (AS, SPAY)

| ID | Screen | Layout |
|---|---|---|
| AS-01/02 | Garansi saya & detail | Segment Jasa/Produk, active/claim/history, compact card, accurate time remaining, sertifikat dan ketentuan. |
| AS-03/04 | Ajukan klaim & detail | Form terstruktur (alasan, keluhan, bukti, solusi yang eligible), submit, timeline aktual dan context chat. |
| AS-05/06/07/08 | Return, ulang perbaikan, refund, riwayat | Rincian tuntutan dan proses, status aktual, instruksi sesuai backend; tidak janji approval/refund. |
| SPAY-01 | S-Pay | Deep Blue balance card (refund tersedia, refund/pencairan diproses), shortcuts rekening/pencairan/riwayat, recent list. |
| SPAY-02/03/04 | Mutasi, rekening, tambah rekening | List amount/status/time, rekening dimask sesuai keamanan, input actual, verifikasi sesuai backend. |
| SPAY-05/06 | Pencairan & detail | Nominal dan rekening tujuan, validasi eligibility, review/konfirmasi, status akhir berdasarkan sistem. |

S-Pay hanya saldo refund, bukan top-up/alat pembayaran. Jangan mengambil NIK di home/profile tanpa kebutuhan; tampilkan hanya pada flow yang sah dan dijelaskan. Garansi counter dan detail menggunakan sumber yang konsisten (audit sebelumnya menemukan perbedaan count); progress remaining benar, masa berlaku aktual. Klaim tidak langsung dianggap approved. Refund/pencairan tidak dianggap sukses dari request submit saja.

### 6.9 Profil, ulasan, akun, alamat (ACC, REV)

| ID | Screen | Layout |
|---|---|---|
| ACC-01 | Profil | Header biru compact (optional soft wave accents), avatar/name/edit, shortcuts pesanan jasa dan produk terpisah, S-Pay dan Garansi tile, activity list, account/help. Root nav. |
| ACC-02/03 | Edit/verifikasi identitas | Form minimal, data existing dan data sensitif hanya sesuai rule; no broad NIK prompt tanpa konteks. |
| ACC-04/05 | Alamat / tambah edit alamat | List alamat terpilih, default marker, edit sesuai kemampuan; form penerima/lokasi, coverage sesuai flow. |
| ACC-06 | Favorit | Segment Jasa/Produk, use katalog card yang sama, removal feedback. |
| ACC-07/08 | Logbook detail | List/timeline layanan/perangkat actual; detail riwayat sesuai data. |
| ACC-09 | Rekomendasi cerdas | Card referensi katalog valid; jangan mengarang preferensi/data pribadi. |
| ACC-10/11/12 | Pengaturan, password, keamanan | Flat list dan form sesuai kebutuhan; status sesi aktual; tindakan logout/change dengan konfirmasi seperlunya. |
| ACC-13/14/15/16 | Bantuan, FAQ, syarat, privasi | Search/accordion jika supported, readable column dan konten legal resmi; jangan menulis ulang kebijakan bisnis. |
| REV-01 | Penilaian Saya | `Belum Dinilai` / `Ulasan Saya`, group jasa/produk sesuai data, action hanya eligible. |
| REV-02/03/04 | Nilai produk/jasa dan detail ulasan | Transaction summary, rating, text/media sesuai aturan yang ada; label aman dan jelas; submit success actual. |

Logout dialog, bukan page tak perlu. Empty account/guest tampil alternatif login yang jelas. Item shortcut profile mengarah ke filter/route canonical, bukan duplicate order copy. Counter aktual, tidak invent badge/bonus coin.

---

## 7. UI copy, data formatting, dan status

### 7.1 Bahasa UI — Indonesia natural

- Gunakan kata kerja tindakan: `Pesan Jasa`, `Lihat Penawaran`, `Pilih Alamat`, `Bayar Sekarang`, `Lacak Pesanan`, `Ajukan Klaim`.
- Gunakan customer-facing terms yang konsisten: `Mitra Jasa` (bukan provider), `Toko` (bukan merchant), `Produk` (bukan procurement), `Checkout`, `Perbarui`, `Cakupan layanan`, `Pesanan Saya`, `Analisis AI`.
- Gunakan nada ramah tanpa berlebihan, kalimat pendek dan jelas. Hindari kode error internal, jargon teknis, singkatan ambigu, all-caps dan copy filler.
- Status/tindakan harus menunjukkan konsekuensi. `Menunggu pembayaran` bukan `Gagal` jika memang pending. `Pesanan dibuat` berbeda dari `Pembayaran berhasil`.
- Error: beritahu apa yang terjadi dan cara memperbaikinya: `Alamat ini belum terjangkau. Pilih alamat lain.` `Kami belum bisa memuat pesananmu. Coba lagi.` Untuk error field spesifik tampil di lokasi field; error proses tampil inline/notice.
- `Belum ada pesanan` hanya setelah fetch sukses dan kosong. `Memuat pesanan...` atau skeleton saat fetch. `Status belum tersedia` bila status tidak diketahui. Jangan mengubah unknown menjadi canceled/success.
- No fake urgency, countdown, discount, social proof, testimonial, verified badge atau legal guarantees.

### 7.2 Format

| Data | Format / aturan |
|---|---|
| Rupiah | `Rp150.000`, tanpa pecahan yang tidak relevan; gunakan formatter locale id_ID dan presisi sesuai kontrak; jangan parsing manual dari label tampilan untuk perhitungan. |
| Estimasi jasa | `Estimasi Rp150.000–Rp300.000` (boleh wrap secara natural); jelas bukan tagihan final. |
| Tagihan | `Biaya survei`, `Bayar sekarang`, `Total penawaran`, `Sudah dibayar`, `Sisa tagihan` hanya menurut invoice/backend dan aturan fee yang berlaku. |
| Tanggal/waktu | Bahasa Indonesia, contoh `31 Des 2026`, `14.30`; zona waktu sesuai lokasi transaksi/kontrak, bukan default perangkat jika sistem memberi zona lain. |
| Stok | Gunakan jumlah/status yang benar; unknown bukan `0`, tidak boleh memilih melebihi stok. |
| Rating, ulasan | Nilai dan count dari sumber; jika tidak ada, `Belum ada ulasan`; jangan fake 0 atau 5.0. |
| Nomor invoice/SKU | Secondary metadata, copy bila supported; nomor lengkap tetap dapat diakses; jangan dijadikan nama produk. |
| Lokasi/alamat | Ringkas pada header, lengkap dalam detail, jangan tampilkan alamat orang lain tanpa otorisasi. |
| Unread/garansi | Count actual/matching source, loading terpisah dari nol; update sesuai hasil backend. |
| Privacy | Masking rekening, identitas sensitif sesuai alur, never expose secret. |

UI tidak menghitung ulang aturan bisnis, saldo, diskon, fee, shipping, refund, coverage, garansi, atau status secara independen. Derived display yang aman (misalnya formatting/ringkasan progress sesuai tanggal aktual) hanya memakai data canonical dan menangani invalid/unknown.

---

## 8. Global states, aksesibilitas, performa

### 8.1 State contract

| State | UI / behavior |
|---|---|
| Initial | Stable layout placeholder; jangan flash empty atau default zero yang misleading |
| Loading | Skeleton sesuai struktur; CTA locking jika data transaksi belum valid |
| Refresh | Pertahankan konten terakhir yang aman, indikator refresh; hindari mengembalikan scroll tanpa alasan |
| Empty | Hanya setelah request sukses tanpa data; explanation + CTA relevan |
| Partial | Konten lain tetap terlihat, error lokal + retry untuk bagian gagal |
| Error | Pesan singkat, retry jika aman, tidak expose data sensitif/technical stack |
| Offline | Notice, simpan draft in-memory/authorized persistence; disable action yang membutuhkan server; label cached/stale bila perlu |
| Validation | Inline error di field, aksesibilitas announce, scroll/focus field bermasalah |
| Permission denied | Jelaskan manfaat izin, opsi alternatif jika didukung, jangan blocking tanpa alasan |
| Disabled | Visual dim, alasan relevan, semantic disabled; jangan dapat di-submit |
| Submitting | Satu request aktif, idempotency existing, prevent duplicate tap dan accidental navigation; input tetap bila gagal |
| Success | Feedback sesuai hasil confirmed dan next action; bukan optimistik untuk payment/refund |
| Session expired | Login sesuai auth, safely restore intent tanpa auto purchase; no credential leakage |
| Unknown/stale status | Label netral, refresh atau bantuan; status canonical pada reload, tidak default sukses |

Semua state diuji pada halaman utama dan alur transaksi. Jangan menampilkan transaksi snapshot stale sebagai informasi terkini tanpa konteks. Refresh chat/garansi/status pembayaran setelah response canonical; tidak membuat false optimistic badge/count. Booking/edit/claim draft tidak hilang karena error yang recoverable; jika perlu keluar, konfirmasi berdasarkan perubahan yang benar-benar belum disimpan.

### 8.2 Accessibility baseline

- 48×48 lp touch targets dengan jarak memadai; icon-only punya label/tooltip. Action dapat dicapai keyboard dan screen reader di web/desktop.
- Kontras target pada section 2.4. Jangan hanya mengandalkan warna untuk success/error/selected/focus.
- Semantics: header hierarchy, button label, selected/disabled/current status, image alt yang relevan, jumlah rating, count dan progress yang bermakna. Gambar dekoratif tidak menjadi penghalang navigasi screen reader.
- Text scale diuji di 1.0, 1.3 dan 2.0 atau setting sistem sesuai platform; jangan disable scaling global. Card, app bar, nav dan sticky footer bisa adaptasi tinggi, wrap, scroll, atau layout breakpoint.
- Keyboard focus visible, logical traversal, escape/back pada sheet/dialog sesuai platform, focus masuk/recovery ke origin setelah dismiss. Jangan membuat hidden control fokusable/tappable.
- Keyboard form: `resizeToAvoidBottomInset` sesuai screen, scroll focused control, composer tahan inset, CTA tidak menutupi input; error announcement tidak berulang.
- Reduce motion: animasi opsional disederhanakan; skeleton statis jika diperlukan. Tidak flashing, tidak autoplay yang mengganggu.
- Jangan mengunci orientation tanpa alasan; hindari time limit interaksi yang tidak diperlukan; expiry pembayaran tetap mengikuti aturan backend, jelaskan bila ada.

Target ini harus diuji, bukan dinyatakan lulus sebelum pemeriksaan perangkat. Aksesibilitas UI yang ditampilkan juga dipengaruhi konten aktual, opacity, gambar, custom control dan state.

### 8.3 Performance & reliability

- Reuse widget, const constructor ketika sesuai, builder/list virtualization untuk long list/grid, lazy loading gambar yang berukuran sesuai.
- Stabilkan ukuran placeholder, hindari layout jump saat gambar/data datang; cache hanya sesuai privasi/stack existing.
- Hindari banyak nested scroll, custom animation berat, layout intrinsic berlebihan, rebuild seluruh screen untuk satu state kecil; gunakan existing state management.
- Maintain correct scroll restoration & query debounce/cancel stale results. State async harus handle mounted/dispose sesuai implementasi.
- Jangan menambahkan package berat atau network font tanpa memeriksa dependency dan kebutuhan. Jangan mengganti API/state management hanya untuk visual.
- Jangan menyalin mockup statis untuk menggantikan data live; seluruh price/order/chat/warranty state tetap terhubung sumber yang sah.

---

## 9. Arsitektur design system Flutter

### 9.1 Struktur usulan (bukan path existing)

Sesuaikan dengan tree dan convention project `servio_mobile` yang sebenarnya; audit sebelum membuat file. Jangan memindahkan folder, mengganti router, networking, atau melakukan refactor global yang tidak diperlukan hanya karena contoh struktur ini.

```
lib/
  customer_ui/                    # atau folder customer/design system existing
    theme/
      customer_theme.dart         # theme scoped pada customer
      customer_color_tokens.dart  # semantic aliases, status fills, surfaces
      customer_type_tokens.dart
      customer_dimensions.dart    # spacing, radius, sizes, elevations
      customer_motion_tokens.dart
    components/
      buttons/
      fields/
      navigation/
      cards/
      feedback/
      overlays/
      messaging/
      commerce/
    patterns/                     # page shells, sticky bar, state wrapper
    formatters/                   # pure formatter / presentational mapper
    tokens/                       # optional ThemeExtension location
  ...                             # existing features, models, repos, routes stay intact
```

### 9.2 Integration contract

1. Audit source code Flutter: route tree per role, screens, layout/widgets, model/DTO, app theme, assets/font, state management, payment/chat/warranty handlers, and existing tests. Catat feature-to-screen mapping dan baseline behavior. Jangan asumsikan file/path/jenis state management.
2. Centralize customer tokens. Gunakan `ThemeData`, `ColorScheme`, `TextTheme`, dan `ThemeExtension` untuk semantic surface/status/spacing yang diperlukan, sesuai versi Flutter yang benar-benar dipakai. Bila project shared theme lintas role, scope theme pada customer subtree/route shell sehingga noncustomer role tidak berubah. Jangan mengubah global `ThemeData` semua role tanpa audit.
3. Implement core components secara reusable; map input/output ke existing callbacks/data. Komponen presentational harus menerima state/props/handlers, bukan melakukan networking atau membuat transaksi tanpa orchestration existing.
4. Buat presentational mapping yang **read-only** untuk label status/metadata; preserve enum, DTO, API contract dan state machine. Unknown state punya safe fallback. Jangan mengganti nilai backend agar cocok dengan label UI.
5. Build screen module-by-module, preserving navigation/deep links/back, validation, session, authorization dan data flow. Jangan membuat handler dummy atau static placeholder untuk fungsi nyata. Overlay gunakan route existing jika sesuai.
6. Pastikan payment DOKU canonical flow, chat send/ack, garansi count, checkout total, sesi, dan data real diperiksa sebagai bagian QA. Jika menemukan bug existing yang membutuhkan backend, pisahkan laporan dan perubahan dari redesign; koordinasikan koreksi, jangan rewrite payment/microservice.
7. Gunakan `flutter analyze` dan test yang tersedia pada proyek; tambah widget/golden/smoke tests sesuai suite. Jalankan build mobile/web yang relevan, verifikasi screenshot target. Cek diff tidak mengubah role lain atau secrets.

### 9.3 Token API reference konseptual

```dart
// Ilustrasi nama dan nilai token, bukan patch source code siap pasang.
// Sesuaikan versi Flutter dan convention existing sebelum implementasi.
abstract final class ServioCustomerColors {
  static const deepBlue = Color(0xFF0F4C81);
  static const coral = Color(0xFFF43F5E);
  static const softSky = Color(0xFFE0F2FE);
  static const warmIvory = Color(0xFFFFF8F1);
  static const ink = Color(0xFF172033);
  static const surface = Color(0xFFFFFFFF);
  static const page = Color(0xFFF7F9FC);
  static const secondaryText = Color(0xFF475569);
  static const mutedText = Color(0xFF64748B);
  static const line = Color(0xFFE2E8F0);
  static const accentText = Color(0xFFBE123C);
}

// Semantic aliases expose intent. Use ThemeData/ThemeExtension as appropriate.
// UI screens consume customer tokens or theme context, not scattered Color literals.
```

Contoh di atas merepresentasikan token, belum memeriksa package imports/version dan bukan perintah untuk mengganti keseluruhan app theme. Jangan menambahkan dependency atau mengubah shared assets tanpa audit; gunakan logo dan media yang sah.

### 9.4 Guardrails

- NO role changes di luar customer; NO global redesign admin/provider/merchant/worker.
- NO DB reset, schema/route enum/API changes, payment migration, production credentials, data seed/replacement atau fake data untuk membuat tampilan terlihat selesai.
- NO menghapus halaman/fungsi valid hanya demi minimalisme; pindahkan ke kelompok yang lebih jelas, gunakan progressive disclosure.
- NO transaksi otomatis di testing live. Gunakan mock/fixtures yang diberi label di lingkungan test yang berizin. Jangan submit order, bayar, chat, klaim, refund/pencairan nyata tanpa otorisasi khusus.
- NO copy tampilan marketplace proprietary; gunakan pola umum dengan branding/original visual SERVIO.
- Jika fitur belum didukung, hide/disable secara informatif sesuai eligibility. Tandai usulan baru sebagai backlog di luar redesign sampai disetujui.
- Dokumentasikan perubahan, asumsi, bug existing dan risiko. Jangan klaim selesai jika build/test atau API behavior belum diperiksa.

---

## 10. Quality gates & acceptance criteria

### 10.1 UI acceptance checklist

- [ ] Logo resmi, palette asli, token semantik; warna Coral dipakai dengan kontras yang tepat.
- [ ] Root nav lima tab tepat (Beranda, Jasa, Analisis AI, Produk, Profil), Jasa/Produk terpisah, AI center; no double nav/sticky bar.
- [ ] Setiap screen punya konteks jelas, tindakan utama, label terarah, susunan visual yang mengikuti template.
- [ ] Beranda marketplace-first, search tunggal, active order ringkas, tidak dashboard statistik/refund besar.
- [ ] Card jasa/produk dibedakan; foto produk, price, varian, coverage dan status data actual. Long title dan nominal tidak overflow.
- [ ] Semua form login/register/booking/address/claim/review/settings responsif, keyboard safe, validation inline, data tidak hilang saat recoverable error.
- [ ] Keranjang, checkout, quote, payment, order state punya CTA sesuai eligibility. Total final confirmed, pending lock, no duplicate submit.
- [ ] Payment success/garansi/refund/chat status akurat; tidak data placeholder sebagai transaksi produksi.
- [ ] Empty, loading, partial error, retry, no internet, unknown, success, disabled, session expiry ditangani dengan benar.
- [ ] Aset fallback, genuine product/merchant/mitra data; tidak fake price, rating, tracking, promo, badge, diskon.
- [ ] Semua subhalaman customer tetap tersedia dan terjangkau, tidak mengganti business rules, role lain tidak berubah.
- [ ] No hardcoded repeated design values di screen; komponen umum reusable dan menggunakan semantic theme.
- [ ] Focus/semantic labels, sentuh 48 lp, contrast, text scaling, scroll, safe area dan back navigation diuji.

### 10.2 Test matrix

| Scenario | Acceptance |
|---|---|
| 320/360/390/430 lp & tablet/web | Tidak overflow horizontal/vertical yang tidak sengaja; grid, card, title, CTA adaptif; safe area benar. |
| Text scale 1.0/1.3/2.0 | Label penting terbaca, layout tumbuh/reflow, tidak clip, CTA dapat dicapai. |
| Guest → action protected → login | Login kembali ke intent yang valid bila didukung; tidak otomatis membuat order. |
| Katalog → detail → back | Query, filter, scroll kembali sesuai konteks; favorite tap tidak trigger detail. |
| Booking 4 steps | Edit/back preserve input, coverage/jadwal rules valid, summary price jelas; eligibility CTA checked. |
| Barang → varian → Keranjang | Qty/stock valid, cart selection and totals; tidak barang tak disengaja dari Beli Sekarang. |
| Checkout async quote | Pending, change, failure dan success states; total canonical, prevent duplicate submit. |
| Payment DOKU | Pending/confirmed/failed/expiry dari backend, correct invoice dan stage; mock/sandbox authorized; no real charge. |
| Pesanan jasa | Penawaran/rincian biaya, approval/rejection, payment stage berikutnya, progress, completion dan garansi sesuai state. |
| Pesanan produk | Status dan action valid; tracking actual tanpa peta/GPS palsu; product labels benar. |
| Chat & notification | Loading bukan empty, unread accurate, actual send/ack status, retry dan route actual; gunakan test mock/authorized. |
| Garansi & S-Pay | Count konsisten, sisa waktu sesuai backend, klaim/refund/pencairan state akurat, S-Pay refund-only. |
| Screen reader/keyboard | Logical traversal, label, focus, dialog/back/reduced motion; color-independent state. |
| No network / server error | Error/partial/cache label, retry aman, draft tersimpan, no false success. |
| Regression noncustomer | Visual, routes, permission, auth, data dan behavior role lain tidak berubah. |

### 10.3 Uji usability (target, bukan hasil yang sudah diuji)

Gunakan task-based walkthrough, tanpa menjelaskan navigasi terlebih dahulu. Minta customer melakukan: mencari jasa AC, mencari barang, menyampaikan masalah melalui AI, booking, menemukan biaya awal, membeli produk, membuka pesanan aktif, cek status/penawaran, menemukan garansi, ajukan klaim. Ukur apakah user dapat mengenali di mana ia berada, apa yang harus dilakukan, dan langkah lanjut pada pandangan awal (~5 detik sebagai target discovery); catat backtrack, salah tap, hambatan, dan keberhasilan task. Tidak klaim tingkat peningkatan sebelum user test nyata.

### 10.4 Definition of done per modul

1. Screen inventory dan behavior existing terverifikasi; layout sesuai template.
2. Komponen/token reusable, data live benar, state lengkap dan tidak mengubah business rules.
3. Review visual di 320/360/390/430 serta web/tablet yang relevan, keyboard/text scale, dan screenshot comparison dengan rancangan secara wajar.
4. Analyze/build/test yang tersedia lulus atau kegagalan dilaporkan dengan bukti; regression role lain diperiksa.
5. Perubahan, asumsi, checklist serta risiko tercatat; tidak ada CTA mati, placeholder palsu, overflow/clip tak disengaja, data sensitif di log.

### 10.5 Open decisions / verifikasi sebelum master prompt dan implementasi

- Font Plus Jakarta Sans, varian turunan Coral, neutral surface tokens, default horizontal service list dan responsive breakpoints merupakan rekomendasi desain yang dapat disetujui/diubah. Palet asli dan navigasi lima tab tetap keputusan yang sudah disepakati.
- Audit repo aktual diperlukan untuk field auth/register/reset, route, asset logo/font, versi Flutter, stack state management, mapping status order, API filter and sort, media uploads, review, verified flags, coverage, dan payment flow. Jangan menganggap daftar page ID sama dengan jumlah route existing.
- Verifikasi audit previous issues: auth/session refresh, checkout total async/pending, garansi counter dan progress, overflow harga/card, chat loading dan send/ack, gambar fallback. Bedakan UI defect dari bug backend/integrasi. Catat bila membutuhkan tambahan scope dan persetujuan.
- Jenis fee jasa, eligibility pembayaran/refund/pembatalan, masa garansi, identitas yang diperlukan, status delivery dan data toko/mitra mengikuti kontrak nyata. Semua data pada mockup tahap 7 hanyalah ilustrasi; jangan dipakai untuk seed atau mengubah kebijakan.
- Belum ada source-code changes atau hasil test yang dinyatakan lulus di dokumen ini. Tahap 9 menggabungkan tahap 1–8 ke Master Prompt, tahap 10 implementasi bertahap + testing/QA. Pastikan master prompt menunjuk dokumen ini sebagai visual reference dan mengharuskan audit sebelum edit.

---

**Final direction:** SERVIO harus terasa seperti satu marketplace profesional yang hangat, ringkas, dapat dipercaya dan mudah dipahami: Jasa untuk menyelesaikan masalah, Analisis AI untuk menemukan solusi, Produk untuk memenuhi kebutuhan barang. Variasi layout mendukung fungsi halaman, sementara semantic tokens dan reusable components menjaga konsistensi. Minimalis berarti terarah, bukan menghilangkan informasi yang customer perlukan.
