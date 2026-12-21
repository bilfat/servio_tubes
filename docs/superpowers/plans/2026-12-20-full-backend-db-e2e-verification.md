# SERVIO Full Backend, `servio_db` & 8-Role E2E Verification Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement and verify this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Memastikan ke-10 backend service Laravel terhubung rapi ke satu schema `servio_db` (port `3306`), menghapus seluruh jalur simulasi/mock approval pembayaran di Finance & Frontend, dan memverifikasi seluruh fitur 8 role (Auth, Katalog, Order Barang & Order Jasa + Midtrans Sandbox penuh sampai selesai, After-Sales, S-Pay, Chat, Notifikasi, Ops) berjalan end-to-end dengan data UI konsisten terhadap `servio_db`.

**Architecture:** 10 microservice Laravel (`8001`–`8010`) + Reverb (`8089`) terisolasi prefix tabel (`id_`, `cat_`, `prod_`, `svc_`, `ob_`, `fin_`, `oj_`, `as_`, `chat_`, `notif_`) dalam satu schema `servio_db`. Pembayaran hanya boleh berubah status melalui Midtrans Webhook (`/webhooks/midtrans` dengan verifikasi SHA-512) atau Midtrans Get Status API (`/payments/{payment_id}/sync-status`).

**Tech Stack:** Next.js 16 (React 19, TypeScript), 10 Laravel Microservices (PHP), MariaDB/MySQL (`servio_db` port `3306`), Midtrans Core API Sandbox, Laravel Reverb.

## Global Constraints
- Fokus pada **8 role**: `CUSTOMER`, `MERCHANT`, `SERVICE_PROVIDER`, `WORKER_TECHNICIAN`, `ADMIN_OPERATIONS`, `CUSTOMER_SUPPORT`, `FINANCE_PAYMENT_OPS`, `CEO_PRODUCT_OWNER` (`SUPPLIER` dilewati sesuai arahan user).
- **Dilarang keras** ada endpoint atau fallback simulasi/acc pembayaran palsu di `finance-service` maupun frontend; status pembayaran hanya berubah dari callback/status resmi Midtrans.
- Semua pengujian dijalankan terhadap `servio_db` di `127.0.0.1:3306` (bukan port 3307 dan bukan DB lama).
- Setiap klaim lulus wajib disertai bukti verifikasi segar (output command, HTTP status, baris DB aktual, atau screenshot/DOM check).

## Review Focus
- Pembayaran barang & jasa hanya berstatus `PAID` setelah Midtrans Sandbox benar-benar settled/verified (tanpa jalur simulasi).
- Data yang diisi di form booking jasa / checkout barang harus tersimpan di `oj_*` / `ob_*` dan tampil identik di halaman order Customer, Merchant, Provider, dan Worker.
- Order Jasa harus melewati siklus penuh 2x pembayaran: bayar diagnosis -> masuk Provider -> assign Worker -> diagnosis -> setuju biaya -> bayar lanjutan -> eksekusi -> selesai.
- Order Barang harus melewati siklus penuh: checkout -> bayar Midtrans -> masuk Merchant (`CONFIRMED`) -> kemas & kirim -> diterima Customer (`COMPLETED`).
- Tidak ada aksi UI di 8 role yang diam-diam hanya mengubah state memori (`domainRepository`) saat seharusnya tersimpan ke `servio_db`.

---

### Task 1 (Fase 0): Verifikasi Migrasi `servio_db` & Jalankan Lingkungan Penuh

**Files:**
- Verify: `scripts/check-servio-unified.ps1`
- Run: `scripts/start-servio-unified.ps1`

- [ ] **Step 1:** Cek `artisan migrate:status` pada ke-10 backend service terhadap `servio_db` (port `3306`), pastikan 0 pending migrations.
- [ ] **Step 2:** Cek data seed awal di `servio_db` (akun 8 role, kategori, definisi jasa, produk/offering, fee policy, payment config Midtrans).
- [ ] **Step 3:** Jalankan 10 service + workers + Reverb (`scripts/start-servio-unified.ps1 -Workers`) dan frontend Next.js (`npm run dev`), lalu verifikasi `/up` seluruh port `8001`–`8010` dan `http://localhost:3000`.

---

### Task 2 (Fase 0/2 Prep): Hapus Total Jalur Simulasi Approval Pembayaran

**Files:**
- Modify: `backend/services/finance-service/routes/api.php`
- Modify: `backend/services/finance-service/app/Http/Controllers/DemoSimulationController.php`
- Modify: `backend/services/finance-service/app/Domain/Finance/Payments/PaymentVerificationService.php` (inspect & remove `simulatePaymentOutcome` / mock fallback)
- Modify: `backend/services/finance-service/.env` & `config/finance.php` (pastikan `FINANCE_PAYMENT_DRIVER=midtrans`, `FINANCE_MOCK_PAYMENT_ENABLED=false`)
- Modify: `src/lib/orderJasaApi.ts`, `src/lib/servioApi.ts`, dan komponen UI pemanggil `simulatePayment` (jika ada)

- [ ] **Step 1:** Audit semua referensi `simulatePayment`, `simulatePaymentOutcome`, `FINANCE_MOCK_PAYMENT_ENABLED`, dan `/demo/payments` di `finance-service` dan `src/`.
- [ ] **Step 2:** Hapus route `POST /demo/payments/{payment_id}/simulate`, method `DemoSimulationController::simulatePayment`, dan `PaymentVerificationService::simulatePaymentOutcome` (beserta test/referensi terkait yang memaksa simulasi acc pembayaran).
- [ ] **Step 3:** Hapus `simulatePayment` dari `src/lib/orderJasaApi.ts` dan `src/lib/servioApi.ts` serta pastikan UI pembayaran hanya memakai Midtrans intent + `syncStatus` / webhook callback.
- [ ] **Step 4:** Jalankan unit/feature test `finance-service` untuk memastikan webhook Midtrans (`/webhooks/midtrans`) dan `syncStatus` tetap lulus 100%, dan request ke `/demo/payments/.../simulate` mengembalikan `404`/`405`.

---

### Task 3 (Fase 1): Uji & Perbaiki Auth, Role, Katalog, Stok & Cakupan

**Files:**
- Verify/Fix: `identity-service`, `category-service`, `product-service`, `service-service`, `src/features/*`

- [ ] **Step 1:** Uji registrasi pelanggan baru, login seluruh 8 role, dan penolakan akses lintas role/organisasi; verifikasi baris di `id_users`, `id_memberships`, `id_role_assignments`, `id_auth_sessions`.
- [ ] **Step 2:** Uji pengajuan registrasi bisnis (Merchant & Provider) -> review & approve oleh `ADMIN_OPERATIONS` -> login bisnis baru; uji undangan & aktivasi `WORKER_TECHNICIAN`.
- [ ] **Step 3:** Uji CRUD Kategori & Usulan Kategori (`cat_*`), Produk + Varian + Stok Batch + Media (`prod_*`), serta Definisi Jasa + Offering + Area/Jam + Kemampuan Worker (`svc_*`).
- [ ] **Step 4:** Periksa konsistensi data antara form UI -> `servio_db` -> tampilan halaman publik (`/products`, `/services`, `/merchants`, `/providers`). Perbaiki jika ada bug atau field yang tidak tersimpan.

---

### Task 4 (Fase 2A): Uji & Perbaiki Siklus Penuh Order Barang + Midtrans Sandbox

**Files:**
- Verify/Fix: `order-barang-service`, `product-service`, `finance-service`, `src/app/(customer)/*`, `src/app/(business)/merchant/*`

- [ ] **Step 1:** Customer memilih alamat, tambah produk ke keranjang, cek ongkir Haversine (`ob_merchant_delivery_settings` / `tiers`), lalu checkout. Verifikasi `ob_orders`, `ob_order_items`, `ob_order_stock_reservations`.
- [ ] **Step 2:** Buat payment intent Midtrans Sandbox -> bayar via simulator Midtrans Sandbox -> verifikasi callback/sync status mengubah `fin_payment_intents` ke `PAID` dan `ob_orders` ke `CONFIRMED`.
- [ ] **Step 3:** Login sebagai **Merchant**, pastikan pesanan muncul di `/merchant/orders` dengan detail item, alamat, ongkir, & total yang sama persis. Jalankan proses: terima -> kemas -> kirim (input resi/kurir).
- [ ] **Step 4:** Login sebagai **Customer**, verifikasi status pengiriman di `/orders`, konfirmasi pesanan diterima (`COMPLETED`), dan cek status akhir di `ob_orders` & `fin_held_order_funds`. Perbaiki setiap ketidakkonsistenan UI/DB.

---

### Task 5 (Fase 2B): Uji & Perbaiki Siklus Penuh Order Jasa + Midtrans Sandbox (2x Bayar)

**Files:**
- Verify/Fix: `order-jasa-service`, `service-service`, `finance-service`, `src/app/(customer)/bookings/*`, `src/app/(business)/provider/*`, `src/app/(business)/worker/*`

- [ ] **Step 1:** Customer mengisi form booking jasa (alamat, jadwal, catatan keluhan) -> bayar biaya diagnosis via Midtrans Sandbox -> verifikasi status `PAID_WAITING_DISPATCH` di `oj_service_orders` & `fin_payment_intents`.
- [ ] **Step 2:** Login **Provider**, pastikan booking muncul di `/provider/orders` dengan data form yang identik -> Provider terima & tugaskan **Worker**.
- [ ] **Step 3:** Login **Worker**, terima tugas -> check-in / berangkat / kunjungan -> input temuan diagnosis & rincian biaya/part (`oj_diagnosis_versions`, `oj_service_work_items`, `oj_service_part_items`).
- [ ] **Step 4:** Login **Customer**, setujui diagnosis & biaya (`oj_customer_consents`) -> **Bayar Lanjutan via Midtrans Sandbox** -> verifikasi status terupdate.
- [ ] **Step 5:** **Worker** eksekusi pekerjaan & unggah bukti (`oj_execution_evidence`) -> **Customer** konfirmasi pekerjaan selesai -> verifikasi data akhir konsisten di Customer, Provider, Worker, dan `oj_*` / `fin_*`.

---

### Task 6 (Fase 3): Uji & Perbaiki After-Sales, S-Pay, Chat, Notifikasi & Panel Ops (8 Role)

**Files:**
- Verify/Fix: `after-sales-service`, `finance-service`, `chat-service`, `notification-service`, `src/features/*`

- [ ] **Step 1:** Uji garansi & retur barang (`as_after_sales_cases`, `as_case_return_*`), perbaikan ulang jasa (`oj_service_warranty_jobs`), serta ulasan & moderasi (`as_review_*`).
- [ ] **Step 2:** Uji S-Pay (saldo, held funds release, mutasi, tambah rekening bank, request penarikan `fin_withdrawal_requests`, refund) dan panel `FINANCE_PAYMENT_OPS` & `CEO_PRODUCT_OWNER`.
- [ ] **Step 3:** Uji Chat realtime (`chat_*` + Reverb `8089`) dan Notifikasi (`notif_*`) lintas role, serta panel `ADMIN_OPERATIONS` & `CUSTOMER_SUPPORT`.
- [ ] **Step 4:** Audit seluruh hook di `src/features/` untuk memastikan tidak ada fitur inti 8 role yang masih diam-diam menulis ke mock `domainRepository`. Susun laporan akhir hasil verifikasi end-to-end.
