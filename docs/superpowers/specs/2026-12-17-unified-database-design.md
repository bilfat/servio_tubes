# Desain penggabungan database SERVIO
Status: usulan untuk ditinjau, 17 Desember 2026. Belum diterapkan.

## Tujuan dan batas
Sepuluh backend Laravel tetap terpisah, menggunakan satu schema MariaDB baru servio_db. Semua API, port, hak akses per role, dan kontrak S2S dipertahankan. Database lama tidak dibaca, disalin, atau diubah. Sistem baru dimulai dari skema kosong dan seed yang ditinjau. Data pengguna lama tidak otomatis tersedia. Midtrans tetap dimiliki Finance.

## Alternatif
1. Satu schema dengan awalan tabel per layanan. Direkomendasikan karena memenuhi target dan menjaga kepemilikan data.
2. Satu schema dengan nama tabel asli dan penggabungan tabel yang bertabrakan. Memerlukan perubahan semantik besar dan berisiko mencampur data.
3. Satu server dengan schema terpisah. Perubahan paling sedikit, tetapi tidak memenuhi target satu schema.

## Pemetaan
Gunakan awalan id_, cat_, prod_, svc_, ob_, fin_, oj_, as_, chat_, notif_ secara konsisten. Contoh fin_payment_intents, ob_orders, id_users, as_migrations. Nama di atas ilustrasi, inventaris final mengikuti tabel aktual. Setiap layanan memiliki ledger migrasi, jobs, cache, sessions, inbox dan outbox sendiri. Identitas lintas layanan tetap berupa ID kontrak API. Tidak menambahkan foreign key lintas layanan.

## Strategi teknis
Tambahkan konfigurasi prefix koneksi Laravel per layanan dengan default eksplisit yang aman. Verifikasi perilaku grammar Laravel pada Eloquent, query builder, Schema dan ledger migrasi lewat pengujian MariaDB. Periksa model dengan nama tabel eksplisit, pivot, relasi, koneksi khusus, raw SQL, statement DB, rename/drop, index dan constraint. SQL mentah serta nama constraint diperbaiki per layanan bila prefix tidak diterapkan. Pastikan panjang identifier MariaDB dan nama constraint unik. Jangan mengubah nama field JSON atau URL API. Setiap .env lokal mengarah ke servio_db dan prefix layanan masing-masing setelah validasi. Sediakan contoh .env tanpa secret. Akun DB berizin minimum sesuai tabel bila memungkinkan.

## Tahapan
1. Inventarisasi semua migrasi berurutan, termasuk drop/rename dan dependensi, tabel model, SQL mentah, konfigurasi koneksi serta seed. Buat matriks nama lama, nama target, pemilik, constraint dan konsumen.
2. Buat pengujian prefix pada database uji baru yang disposable. Verifikasi create, alter, foreign key, index, rollback terbatas dan migrasi ulang tanpa perubahan. Tolak koneksi ke database lama dalam skrip pengujian.
3. Adaptasi satu layanan terlebih dahulu, lalu layanan lain secara bertahap. Uji migrasi bersih per layanan dan gabungan dengan urutan terkontrol. Jangan jalankan migrate:fresh atau reset pada database aktif.
4. Siapkan seed sintetis untuk role dan organisasi serta data referensi yang dibutuhkan. Jalankan migrasi servio_db setelah pengujian staging berhasil. Verifikasi ledger dan struktur.
5. Alihkan konfigurasi lokal secara terkontrol. Bersihkan cache konfigurasi, mulai layanan dengan prefix yang benar, pertahankan API dan autentikasi. Periksa scheduler, queue, outbox dan WebSocket.
6. Uji kontrak dan alur per role, lalu pembayaran sandbox. Dokumentasikan hasil dan kegagalan. Hentikan pengalihan bila regresi muncul. Kembali ke konfigurasi sebelumnya hanya dengan otorisasi penggunaan database lama, atau hentikan layanan baru untuk perbaikan terisolasi.

## Pembayaran
Finance menyimpan key sandbox di backend. Pertahankan klien Finance pada Order Barang dan Order Jasa, quote, intent, status dan event. Verifikasi webhook signature SHA-512, order ID, nominal dan status. Deduplikasi event dan cegah transisi mundur. Periksa jalur mock agar kegagalan Midtrans tidak menjadi sukses palsu. Uji pending, settlement/capture, deny, expire, cancel, refund, callback duplikat dan callback terlambat. Transaksi sandbox nyata memerlukan kredensial valid dan endpoint webhook yang dapat dijangkau Midtrans. Gunakan data uji baru.

## Kriteria penerimaan
- Semua 10 ledger terpisah dan migrasi dapat diulang tanpa duplikasi.
- Tidak ada akses ke database lama dan tidak ada benturan tabel/constraint.
- Login, sesi, otorisasi dan isolasi organisasi lulus.
- Katalog, stok, checkout barang, booking jasa, penugasan worker, eksekusi dan penyelesaian lulus.
- Finance, klaim/retur, review, chat dan notifikasi lulus sesuai role.
- Kedua order menerima status pembayaran terverifikasi tepat sekali.
- Hasil pengujian mencatat cakupan dan kegagalan aktual. Build frontend memerlukan manifest dan konfigurasi root yang saat audit belum ditemukan.

## Keputusan dan risiko terbuka
Awalan koneksi adalah pilihan desain yang perlu dibuktikan pada proyek ini. Belum ada perubahan backend. Periksa konfigurasi mock Finance, header gateway frontend, validasi parent/suborder After-Sales, serta scheduler. Root package.json dan next.config.ts perlu dikonfirmasi. Tidak ada jaminan bebas regresi tanpa pengujian runtime.

## Matriks pelaksanaan per layanan
| Layanan | Pemeriksaan utama |
|---|---|
| Identity | registrasi, login, OTP, role, organisasi, sesi dan token |
| Category | pohon kategori, permintaan dan persetujuan |
| Product | katalog, varian, stok, media dan isolasi merchant |
| Service | definisi, offering, kemampuan worker dan persetujuan |
| Order Barang | keranjang, checkout multi-merchant, reservasi stok, pengiriman |
| Finance | quote, payment intent, ledger, refund, payout dan webhook |
| Order Jasa | booking, penugasan, eksekusi, bukti dan status pembayaran |
| After-Sales | garansi, klaim, retur, review dan SLA |
| Chat | percakapan, akses peserta, pesan dan realtime |
| Notification | pengiriman, deduplikasi dan status baca |

## Pengujian dan pengamanan
- Inventaris tabel harus meliputi SQL mentah dan nama tabel yang dibuat dinamis. Prefix koneksi tidak otomatis mencakup SQL mentah. Validasi seluruh query dan foreign key pada MariaDB.
- Pengujian integrasi memakai schema baru terisolasi dengan allowlist nama. Override DB_URL dan konfigurasi cache agar tidak mengarah ke database lama. Jangan menjalankan test suite yang memakai kredensial lama.
- Pengujian tiap layanan mendahului pengujian lintas layanan. Verifikasi status HTTP, payload, otorisasi, konsistensi data dan idempotensi.
- Untuk setiap jenis order, uji pembayaran baru, pending, sukses, gagal, kedaluwarsa, pembatalan, refund, webhook duplikat dan signature salah. Matikan fallback mock pada skenario yang harus membuktikan integrasi Midtrans.
- Simulasi webhook lokal dapat menguji validasi dengan fixture. Pengujian pengiriman Midtrans asli memerlukan URL HTTPS yang dapat dijangkau dan kredensial sandbox valid.
- Catat hasil aktual dan kegagalan setiap tahap. Pengalihan endpoint lokal dilakukan setelah skema dan alur baru terverifikasi. Hindari penulisan ke schema lama.

## Hasil peninjauan desain
Prefix masih merupakan hipotesis teknis sampai lolos uji pada versi Laravel dan MariaDB proyek. Jika grammar tidak mencakup ledger atau constraint, gunakan pemetaan tabel eksplisit untuk bagian tersebut. Evaluasi nama constraint dan SQL mentah satu per satu sebelum migrasi.

Semua koneksi dan subprocess pengujian wajib memakai daftar nama schema baru yang diizinkan. Periksa DB_URL, cache konfigurasi dan koneksi alternatif sebelum membuka koneksi. Schema servio_db tetap kosong sampai tahap migrasi disetujui dan uji staging berhasil.

Finance menjadi sumber status pembayaran terverifikasi, sedangkan tiap Order memiliki status operasionalnya. Gunakan event idempoten, retry dan rekonsiliasi status ketika pengiriman gagal. Uji tanpa mock untuk membuktikan integrasi sandbox.

Database baru tidak memiliki akun, katalog atau transaksi lama. Buat data referensi dan akun uji sintetis melalui seed atau alur registrasi yang sesuai. Jika pengalihan gagal, hentikan layanan baru dan perbaiki pada schema baru. Penggunaan kembali database lama memerlukan izin terpisah.
