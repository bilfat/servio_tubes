# SERVIO Unified Database Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or superpowers:subagent-driven-development to implement task-by-task. Track steps with checkboxes.

**Goal:** Jalankan 10 backend dengan satu schema baru servio_db sambil mempertahankan kontrak API, role, dan pembayaran Midtrans Sandbox.

**Architecture:** Setiap layanan memakai prefix tabel dan ledger migrasi sendiri pada MariaDB. Uji perilaku prefix dan SQL mentah sebelum mengalihkan konfigurasi. Finance tetap memiliki status pembayaran dan berkomunikasi dengan kedua Order melalui API dan event.

**Tech Stack:** Laravel 12, PHP 8.2+, MariaDB 10.4 lokal, Next.js 16, PHPUnit.

**Spec:** docs/superpowers/specs/2026-12-17-unified-database-design.md

## Global Constraints
- Database lama tidak boleh diakses, disalin atau diubah. Hanya schema baru yang tercantum dalam allowlist.
- servio_db awalnya kosong. Gunakan schema uji baru terpisah untuk pengujian destruktif.
- Pertahankan port, endpoint, payload, otorisasi, dan kontrak S2S.
- Jangan mengirim secret ke frontend atau log. Jangan aktifkan pembayaran produksi.
- Jangan menjalankan migrate:fresh pada servio_db. Jangan menjalankan suite sebelum guard koneksi lulus.
- Tidak ada Git yang terdeteksi sebelumnya. Simpan checkpoint perubahan per tugas; commit hanya jika repositori tersedia dan diizinkan.

## Review Focus
1. Prefix tidak diterapkan pada SQL mentah atau ledger. Tugas 2 dan 3 membuktikan pemetaan.
2. DB_URL atau config cache mengarah ke schema lama. Tugas 1 menolak koneksi.
3. Pembayaran mock dianggap sukses nyata. Tugas 8 menguji kegagalan gateway tanpa fallback.
4. Callback duplikat atau terlambat menggandakan ledger. Tugas 8 menguji deduplikasi dan transisi.
5. Login atau akses organisasi rusak pada database kosong. Tugas 6 dan 7 menguji registrasi serta isolasi.

---

### Task 1: Guard koneksi pengujian
**Files**
- Create: scripts/servio-db-guard.php
- Create: scripts/tests/servio-db-guard-test.php
- Create: scripts/servio-test.ps1

**Interfaces** — hasil validasi menerima konfigurasi koneksi efektif dan daftar schema baru; mengembalikan izin atau exception sebelum koneksi. Wrapper PowerShell menetapkan schema uji baru dan menolak URL koneksi yang tidak sesuai.

- [ ] Tulis tes dengan konfigurasi schema uji baru yang diterima, schema lama, DB_URL berbeda, koneksi alternatif dan nama kosong yang ditolak.
- [ ] Jalankan php scripts/tests/servio-db-guard-test.php. Harapkan gagal karena fungsi belum tersedia.
- [ ] Implementasikan validasi fail-closed pada scripts/servio-db-guard.php. Wrapper memeriksa konfigurasi efektif tiap layanan, termasuk cache, sebelum proses Laravel berjalan.
- [ ] Jalankan tes yang sama. Harapkan exit 0. Uji penolakan sebelum koneksi untuk setiap layanan.
- [ ] Catat nama schema uji yang dibuat dan pastikan tidak ada schema lama yang disentuh.

### Task 2: Buktikan prefix Laravel
**Files**
- Create: backend/services/identity-service/tests/Feature/UnifiedPrefixTest.php
- Modify: backend/services/identity-service/config/database.php

**Interfaces** — DB_TABLE_PREFIX=id_ untuk Identity. Prefix koneksi harus berlaku untuk Eloquent, query builder, Schema dan repository migrasi.

- [ ] Tulis tes pada schema disposable dengan prefix id_ dan cat_. Buat tabel users dan child ber-FK, baca lewat Eloquent/query builder, alter, rename, drop, lalu verifikasi dua ledger migrasi terpisah.
- [ ] Jalankan melalui wrapper Task 1 dengan php artisan test --filter=UnifiedPrefixTest dari Identity. Harapkan gagal sebelum konfigurasi prefix tersedia.
- [ ] Tambahkan prefix koneksi berbasis DB_TABLE_PREFIX dengan default kosong untuk kompatibilitas. Gunakan prefix terpisah pada koneksi uji.
- [ ] Jalankan tes. Harapkan nama fisik dan FK benar serta ledger terpisah. Jika grammar tidak mendukung operasi tertentu, catat dan implementasikan pemetaan eksplisit sebelum melanjutkan.

### Task 3: Inventaris dan konflik skema
**Files**
- Create: docs/superpowers/specs/2026-12-17-servio-table-map.md
- Create: scripts/audit-servio-schema.ps1
- Test: scripts/tests/servio-schema-map-test.ps1

**Interfaces** — matriks berisi layanan, migrasi, tabel logis, tabel fisik, operasi create/rename/drop, FK, indeks, SQL mentah dan pemilik.

- [ ] Tulis tes yang gagal bila dua pemilik menghasilkan nama fisik sama, identifier melebihi 64 karakter atau SQL mentah belum ditinjau.
- [ ] Jalankan powershell -File scripts/tests/servio-schema-map-test.ps1. Harapkan gagal sebelum matriks tersedia.
- [ ] Inventaris seluruh backend/services/*/database/migrations, app/Models, query DB:: dan config/database.php. Catat perubahan urut termasuk tabel yang dihapus. Tinjau manual SQL dinamis.
- [ ] Implementasikan pemeriksa matriks dan jalankan tes hingga lulus. Periksa nama constraint dalam lingkup schema dan panjang indeks.

### Task 4: Konfigurasi prefix seluruh layanan
**Files**
- Modify: backend/services/{identity-service,category-service,product-service,service-service,order-barang-service,finance-service,order-jasa-service,after-sales-service,chat-service,notification-service}/config/database.php
- Modify: masing-masing .env.example
- Create: scripts/tests/servio-prefix-config-test.ps1

**Interfaces** — prefix berturut-turut id_, cat_, prod_, svc_, ob_, fin_, oj_, as_, chat_, notif_.

- [ ] Tulis tes konfigurasi yang memeriksa prefix unik dan koneksi MySQL/MariaDB yang dipakai tiap layanan.
- [ ] Jalankan powershell -File scripts/tests/servio-prefix-config-test.ps1. Harapkan gagal sebelum perubahan.
- [ ] Terapkan DB_TABLE_PREFIX pada konfigurasi koneksi tiap layanan. Cantumkan nilai layanan pada .env.example tanpa secret. Pertahankan koneksi alternatif dan cache prefix Redis yang sesuai.
- [ ] Jalankan tes konfigurasi dan UnifiedPrefixTest. Harapkan lulus.

### Task 5: Adaptasi migrasi dan query per layanan
**Files**
- Modify: backend/services/*/database/migrations/*.php sesuai matriks Task 3
- Modify: backend/services/*/app/Models/*.php dan lokasi query SQL yang tercatat matriks bila diperlukan
- Create: scripts/test-servio-migrations.ps1
- Create: backend/services/{masing-masing}/tests/Feature/UnifiedSchemaTest.php

**Interfaces** — migrasi setiap layanan menghasilkan tabel fisik sesuai matriks dengan ledger miliknya.

- [ ] Tulis UnifiedSchemaTest per layanan untuk keberadaan tabel akhir, FK, unique constraint dan isolasi ledger.
- [ ] Jalankan migrasi pada schema uji baru melalui guard. Harapkan kegagalan teridentifikasi pada konflik atau SQL mentah.
- [ ] Perbaiki query mentah, rename/drop, constraint dan referensi eksplisit berdasarkan matriks. Mulai Identity, Category, Product, Service, Order Barang, Finance, Order Jasa, After-Sales, Chat, Notification.
- [ ] Jalankan migrasi tiap layanan lalu seluruh layanan pada schema uji yang sama. Jalankan migrate kedua kali dan verifikasi tidak ada migrasi tertunda atau tabel hilang.
- [ ] Jalankan UnifiedSchemaTest seluruh layanan. Catat hasil per layanan sebelum melanjutkan.

### Task 6: Data awal dan pengujian role
**Files**
- Modify: backend/services/*/database/seeders sesuai kebutuhan data referensi
- Create: scripts/seed-servio-test.ps1
- Create: scripts/test-servio-roles.ps1
- Test: scripts/identity-matrix-acceptance.mjs dan tests/e2e

**Interfaces** — seed khusus uji menghasilkan akun sintetis serta organisasi yang dapat dipakai alur registrasi dan pengujian.

- [ ] Tulis pemeriksaan bahwa akun uji, kategori, produk dan jasa terbentuk serta setiap role hanya mengakses organisasi yang sah.
- [ ] Jalankan pada schema uji baru. Harapkan gagal sebelum seed tersedia.
- [ ] Tambahkan seed idempoten untuk referensi dan akun sintetis melalui aturan domain Identity. Jangan menyalin data lama.
- [ ] Jalankan tes login, pergantian role, katalog, stok, booking, penugasan, klaim, chat dan notifikasi. Dokumentasikan setiap kegagalan.

### Task 7: Integrasi dan konfigurasi baru
**Files**
- Create: scripts/start-servio-unified.ps1
- Create: scripts/check-servio-unified.ps1
- Modify: backend/services/*/.env lokal setelah validasi
- Test: tests/e2e dan klien src/lib

**Interfaces** — skrip baru menjalankan sepuluh layanan dengan schema baru, prefix masing-masing dan port semula.

- [ ] Tulis tes pemeriksaan konfigurasi yang menolak schema selain servio_db serta prefix yang salah.
- [ ] Jalankan pemeriksaan sebelum konfigurasi dialihkan. Harapkan gagal.
- [ ] Setelah staging lulus, jalankan migrasi non-destruktif ke servio_db, seed yang disetujui, lalu ubah DB_DATABASE dan DB_TABLE_PREFIX. Pastikan DB_URL tidak mengesampingkan nilai tersebut.
- [ ] Bersihkan cache konfigurasi terkontrol dan mulai hanya proses milik SERVIO. Jalankan pemeriksaan health, API S2S, scheduler dan Reverb.
- [ ] Jalankan tes regresi tiap layanan dan role. Bila gagal, hentikan layanan baru dan perbaiki di schema baru. Jangan otomatis memakai database lama.

### Task 8: Midtrans Sandbox untuk barang dan jasa
**Files**
- Modify bila hasil tes memerlukan: backend/services/finance-service/app/Domain/Finance/Payments/PaymentVerificationService.php
- Modify bila diperlukan: backend/services/finance-service/app/Http/Controllers/MidtransWebhookController.php
- Test: backend/services/finance-service/tests/Feature/MidtransCoreApiIntegrationTest.php
- Test: backend/services/finance-service/tests/Feature/PaymentIntentAndVerificationTest.php
- Test: backend/services/order-barang-service/tests/Feature/CompletionAndFinanceIntegrationTest.php
- Test: backend/services/order-jasa-service/tests/Feature/FinanceIntegrationAndDeduplicationTest.php

**Interfaces** — Finance menerbitkan status pembayaran terverifikasi; Order mengonsumsi event secara idempoten.

- [ ] Tambahkan tes pending, settlement/capture, deny, expire, cancel, refund, nominal salah, signature salah, duplikat dan event terlambat.
- [ ] Jalankan tes terarah pada schema uji dengan gateway palsu. Pastikan kegagalan awal membuktikan regresi yang ditemukan.
- [ ] Perbaiki hanya perilaku yang gagal. Pastikan kegagalan Midtrans tidak menghasilkan sukses mock, dan ledger tidak berulang.
- [ ] Jalankan tes Finance dan kedua Order hingga lulus.
- [ ] Uji transaksi sandbox baru dengan mock dinonaktifkan pada lingkungan uji. Verifikasi webhook HTTPS yang dapat dijangkau dan status kedua Order. Bila kredensial atau akses webhook tidak tersedia, tandai pengujian nyata belum selesai.

### Task 9: Verifikasi akhir
**Files**
- Create: docs/superpowers/reports/2026-12-17-unified-database-verification.md
- Test: scripts/check-servio-unified.ps1

- [ ] Jalankan guard, migrasi ulang non-destruktif, pemeriksaan ledger dan health.
- [ ] Jalankan suite pada schema uji yang terisolasi serta E2E seluruh role.
- [ ] Verifikasi build frontend jika manifest root tersedia. Catat kekurangan bila belum tersedia.
- [ ] Catat hasil aktual, perintah, cakupan dan kegagalan. Periksa bahwa database lama tidak digunakan.
- [ ] Gunakan superpowers:verification-before-completion sebelum menyatakan selesai.

## Detail kontrak dan verifikasi tugas
- Task 1 menyediakan assertServioDatabaseAllowed(array $connections, array $allowedSchemas): void. Uji skrip PHP dengan exit nonzero untuk koneksi tidak aman dan exit 0 untuk konfigurasi baru yang valid. Wrapper juga harus memeriksa konfigurasi efektif Laravel sebelum membuka koneksi, termasuk konfigurasi yang di-cache.
- Task 2 memakai test_prefix_isolates_tables_and_migration_repositories. Jalankan php artisan test --filter=UnifiedPrefixTest hanya melalui lingkungan Task 1. Buat koneksi uji kedua dengan prefix cat_ pada schema disposable yang sama.
- Task 3 menghasilkan satu baris per tabel akhir dan riwayat perubahan. Pemeriksa menolak pemilik ganda, identifier berlebih dan entri SQL mentah tanpa keputusan.
- Task 4 menguji sepuluh pasangan layanan-prefix pada config/database.php. Default kosong menjaga kompatibilitas selama tahap pengembangan; konfigurasi unified harus menolak prefix kosong.
- Task 5 memakai test_service_schema_matches_table_map dan test_migration_ledger_is_isolated. Jalankan php artisan migrate --force dan php artisan migrate:status pada tiap layanan melalui wrapper schema baru. Pengujian ulang harus menunjukkan tidak ada migrasi tertunda.
- Task 6 memakai data uji sintetis dan kredensial lokal khusus pengujian. Uji akses lintas organisasi harus ditolak. Jalankan scripts/identity-matrix-acceptance.mjs hanya setelah meninjau target URL dan koneksinya.
- Task 7 memeriksa semua URL S2S dan endpoint health sebelum pengalihan. Sumber frontend memerlukan manifest root yang belum ditemukan. Build hanya setelah manifest yang benar tersedia.
- Task 8 menambahkan test_duplicate_gateway_event_does_not_duplicate_ledger dan test_gateway_failure_never_marks_payment_settled. Jalankan php artisan test --filter=MidtransCoreApiIntegrationTest dan pengujian terarah kedua Order pada schema uji. Webhook asli diuji hanya dengan sandbox dan endpoint HTTPS terjangkau.
- Task 9 mencatat hasil lulus, gagal dan belum dijalankan secara terpisah. Kegagalan pada guard, migrasi, otorisasi atau pembayaran menghentikan pengalihan.
