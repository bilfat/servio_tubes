# Audit lanjutan SERVIO — 17 Desember 2026

## Cakupan
Kesepuluh source Laravel tersedia. Frontend berada di src/app, src/features, src/components dan src/lib. docs/backend, docs/modeling, docs/diagrams, docs/Front end dan docs/superpowers berisi dokumentasi dan rencana. tests/e2e serta scripts berisi pengujian dan alat bantu. node_modules dan .next adalah dependensi dan artefak build. Audit ini berupa inventaris dan penelusuran statis terarah. Belum ada pengujian runtime menyeluruh.

## Peta layanan
| Layanan | Database dalam .env | Migrasi | Tanggung jawab |
|---|---|---:|---|
| Identity | servio_identity_db | 27 | Pengguna, organisasi, peran, sesi, verifikasi |
| Category | servio_category_db | 8 | Kategori, subkategori, permintaan dan referensi |
| Product | servio_product_db | 3 | Produk, varian, stok, media |
| Service | servio_service_db | 17 | Definisi jasa, offering, kemampuan pekerja |
| Order Barang | servio_order_barang_db | 24 | Keranjang, checkout, pesanan, pengiriman |
| Finance | servio_finance_db | 23 | Checkout finansial, pembayaran, ledger, refund, payout |
| Order Jasa | servio_order_jasa_db | 30 | Booking, penugasan, eksekusi, pembayaran jasa |
| After-Sales | servio_after_sales_db | 17 | Garansi, klaim, retur, review |
| Chat | servio_chat_db | 1 | Percakapan, pesan, presence |
| Notification | servio_notification_db | 1 | Notifikasi |
 
Setiap layanan memiliki app, routes, config, database/migrations dan tests. Komunikasi menggunakan API internal dan event. src/lib memuat klien API per domain, src/context mengatur konteks peran dan lokasi, src/features memisahkan fitur UI. src/app memakai kelompok rute customer, business, executive, ops, public dan dev.

## Temuan utama
- Semua config/database.php memakai tabel migrations. Mengganti DB_DATABASE saja akan mencampur riwayat migrasi.
- Pemindaian deklarasi Schema::create menemukan 176 deklarasi sebelum memperhitungkan drop/rename. Nama berulang lintas layanan mencakup cache, cache_locks, failed_jobs, jobs, job_batches, sessions, idempotency_records, inbox_events, outbox_events, integration_inbox_events, integration_outbox_events dan order_audit_logs. Bentuk tabel perlu dibandingkan sebelum menentukan strategi.
- Identity, Category, Product memiliki model User. Periksa pemetaan tabel dan relasi sebelum menjalankan migrasi gabungan. service_coverage_cities dibuat lalu dihapus oleh migrasi Service berikutnya.
- Pertahankan batas kepemilikan data serta API S2S. Pemisahan nama tabel dan ledger migrasi per layanan perlu dirancang bersama perubahan model, query SQL mentah, foreign key, dan rollback.
- Finance memiliki MidtransCoreApiClient, PaymentIntentService, PaymentVerificationService dan MidtransWebhookController. Konfigurasi lokal mencantumkan FINANCE_PAYMENT_DRIVER=midtrans dan MIDTRANS_ENV=sandbox serta variabel key sandbox terisi. Validitas key dan transaksi belum diuji. Mock juga diaktifkan dalam konfigurasi; periksa jalur fallback agar kegagalan gateway tidak dianggap pembayaran nyata.
- Order Barang dan Order Jasa memiliki klien Finance untuk quote, payment intent, status dan event. Endpoint webhook Finance memverifikasi signature. Uji propagasi status, nominal, duplikasi dan pembatalan pada kedua jenis order.
- Klien frontend menggunakan alamat layanan terpisah. src/lib/financeServiceApi.ts memuat NEXT_PUBLIC_FINANCE_GATEWAY_KEY dengan fallback lokal. Tinjau kepercayaan header dari browser dan pastikan secret produksi hanya di server.
- Temuan After-Sales sebelumnya tetap berlaku, terutama validasi parent/suborder dan scheduler.
- Root package.json dan next.config.ts tidak terlihat pada inventaris terbaru. Periksa kelengkapan root sebelum build frontend.

## Rencana aman
1. Buat matriks tabel, migrasi, pemilik dan kontrak lintas layanan. Tidak menggunakan database lama.
2. Siapkan penamaan tabel serta riwayat migrasi yang terisolasi dalam servio_db. Periksa konflik sebelum migrasi apa pun.
3. Jalankan migrasi pada database uji baru yang terpisah, lalu validasi skema dan seed yang diperlukan.
4. Sesuaikan konfigurasi koneksi seluruh layanan setelah validasi. Pertahankan port, API dan autentikasi S2S.
5. Uji regresi per peran, kontrak API, konkurensi, scheduler, chat dan notifikasi.
6. Uji transaksi sandbox baru untuk barang dan jasa, webhook terverifikasi, pending, sukses, gagal dan duplikat.
7. Alihkan ke servio_db hanya setelah hasil pengujian disetujui. Database lama tetap tidak digunakan.

## Superpowers
docs/superpowers berisi spesifikasi dan rencana terdahulu. SKILL.md Superpowers tidak ditemukan pada lokasi skill lokal yang diperiksa. Gunakan spesifikasi dan rencana bertahap sebagai pendekatan sementara. Skill dapat digunakan langsung setelah tersedia.

## Batas
Belum ada perubahan backend, .env atau database pada audit lanjutan ini. Tidak menjalankan suite yang dapat mengubah database. Kelayakan penggabungan dan pembayaran end-to-end belum terbukti.

## Verifikasi ulang dengan Superpowers
Inventaris terbaru menemukan 10 direktori layanan. Masing-masing memiliki config/database.php dengan ledger migrations yang sama. Mengarahkan semuanya ke servio_db secara langsung akan berisiko melewatkan migrasi atau benturan tabel.

Finance .env menetapkan FINANCE_PAYMENT_DRIVER=midtrans, MIDTRANS_ENV=sandbox dan FINANCE_MOCK_PAYMENT_ENABLED=true. MidtransCoreApiClient menyediakan charge dan getStatus, MidtransWebhookController memeriksa signature. Kedua layanan Order memiliki klien Finance. Validitas key, perilaku fallback, dan transaksi end-to-end belum diuji.

Frontend src/app mencakup business, customer, dev, executive, ops, public dan api. src/features memisahkan fitur domain dan src/lib menyediakan klien API. Root package.json dan next.config.ts tidak ditemukan pada pemeriksaan terbaru; build frontend belum bisa dipastikan.

Audit ini statis. Tidak menjalankan migrasi, suite pengujian, pembayaran, atau mengubah database dan konfigurasi. Tahap berikutnya adalah desain pemetaan tabel dan ledger, lalu rencana implementasi bertahap setelah pilihan desain disetujui.
