# Laporan Implementasi Redesign Dashboard SERVIO Business Center

**Target:** Workspace **Merchant** (penjualan barang) dan **Provider Jasa** (pengelolaan pekerjaan jasa), beserta App Shell, navigasi, dan komponen bersama yang dipakai kedua role.  
**Dokumen acuan:** Master Implementation Prompt v1.0 dan `DESIGN.md` ("The Crisp Service Ledger").  
**Ruang lingkup ketat:** Hanya frontend (`frontend/src/`) untuk kedua role tersebut. Tidak ada perubahan backend, database, kontrak API, deployment produksi, ataupun mutasi data bisnis nyata.  
**Tanggal penyusunan:** 31 Desember 2026.

---

## 1. Ringkasan Eksekutif & Status Fase

| Fase | Ruang Lingkup | Status | Catatan Verifikasi |
|---|---|---|---|
| **Fase 0 — Discovery & Baseline** | Audit route, API client, `DESIGN.md`, `impeccable` context, aturan bisnis terkunci, baseline `tsc` | **Selesai** | Baseline `tsc --noEmit` keluar dengan `TSC_EXIT=2` hanya karena `.next/types/validator.ts` stale menunjuk 7 route yang belum ada. |
| **Fase 1 — App Shell, IA & Shared UI** | IA 7 grup Merchant, 8 grup Provider, sidebar tree collapsible 1 level, topbar role label Indonesia, `BusinessDomainLabels.ts`, `BusinessUi.tsx` | **Selesai (Build Terverifikasi)** | `next build` sukses (`BUILD_EXIT=0`). QA visual live belum dijalankan (lihat §9). |
| **Fase 2 — Operasional P0 (Pesanan & Pekerjaan)** | Halaman detail kanonik Merchant (M04), redesign tabel/mobile card daftar pesanan (M03, P03), 5 fase visual di atas 14 tahap `LIFECYCLE_STAGES` (P04), jadwal read-only (P06) | **Selesai (Build Terverifikasi)** | Modal detail raksasa diganti navigasi ke halaman detail kanonik. Guard penugasan dan keputusan provider dipertahankan. |
| **Fase 3 — Dasbor & Laporan/Analitik** | Dasbor operasional (M01, P01), pemisahan Analitik Bengkel (P02), Laporan Penjualan jujur (M02), perbaikan label `COMPLETED`/`Worker` di `CurrentOrderStatusPanel.tsx` | **Selesai (Build Terverifikasi)** | Fallback omzet ke saldo S-Pay dihapus dari P01 dan P02. Rating nol ulasan diganti `"Belum ada penilaian"`. |
| **Fase 4 — Katalog, Stok, Layanan, Teknisi** | Form penuh produk (M06) dan layanan (P08), sync query param stok (M07), hapus fallback data contoh di shipping-settings (M09), hapus `0.0` di teknisi (P09), hapus kode unreachable di `provider/services/page.tsx` | **Selesai (Build Terverifikasi)** | Default aman eksplisit tanpa auto-select kategori/harga/stok/garansi. Label `"Pilih Master"` diganti `"Pilih Jenis Layanan"`. |
| **Fase 5 — Shared Modules (Keuangan, Pengaturan, Ulasan, Purnajual)** | Sync `?tab=` di S-Pay (M/P), redirect `/merchant/settlement` (mock) ke `/merchant/spay?tab=WITHDRAWALS`, hapus duplikat form rekening di profil Merchant, bersihkan fallback NIK/NPWP/NIB & label raw enum di ulasan & `merchant/warranty` | **Selesai (Build Terverifikasi)** | `merchant/warranty` masih sebagian (hanya perbaikan `0.0` & label `(VISIBLE)`/`(PRODUCT)`/`(MERCHANT)`). Chat/taxonomy-request/provider warranty belum diaudit mendalam. |
| **Fase 6 — Verifikasi & Handover** | `next typegen`, `tsc --noEmit`, `npm run lint`, `npm run build`, laporan handover | **Selesai Sebagian** | `TSC_EXIT=0` & `BUILD_EXIT=0` (150/150 halaman). `npm run lint` terblokir config ESLint v9 tidak ada (pre-existing). QA visual/responsif live **belum teruji** karena server dev/backend tidak berjalan. |

---

## 2. Daftar Lengkap File Dibuat & Diubah (Dalam Scope)

### 2.1 File Baru (12 file)

| File | Alasan |
|---|---|
| `frontend/src/components/business/BusinessDomainLabels.ts` | Label bisnis bahasa Indonesia terpusat, mapping 5 fase visual layanan (`SERVICE_FIVE_PHASES`), formatter IDR/rating/tanggal WIB, status pesanan/pembayaran/pengiriman/purnajual/mutasi stok. |
| `frontend/src/components/business/BusinessUi.tsx` | Primitif UI flat sesuai `DESIGN.md`: `MetricTile`, `SectionCard`, `ActionQueueList`, `OperationalTabs`, `SearchField`. |
| `frontend/src/app/(business)/merchant/orders/[orderId]/page.tsx` | Halaman detail kanonik pesanan barang (M04): layout 2/3 + 1/3, panel tindakan berikutnya, rincian item/pengiriman/pembayaran, tautan chat & purnajual. |
| `frontend/src/app/(business)/merchant/products/new/page.tsx` | Route halaman penuh tambah produk (M06). |
| `frontend/src/app/(business)/merchant/products/[productId]/edit/page.tsx` | Route halaman penuh edit produk (M06). |
| `frontend/src/components/merchant/products/MerchantProductFormPage.tsx` | Form penuh tambah/edit produk dengan validasi, pilihan eksplisit tanpa default diam-diam, upload media, single/multi varian, garansi, dan peringatan perubahan belum tersimpan. |
| `frontend/src/app/(business)/provider/analytics/page.tsx` | Halaman terpisah Analitik Bengkel (P02) menampung 6 grafik analitik mendalam yang dipindahkan dari landing dashboard. |
| `frontend/src/app/(business)/provider/schedule/page.tsx` | Halaman agenda Jadwal Pekerjaan read-only (P06) berbasis data `useOrderJasa().orders` dengan filter tanggal/teknisi/status dan kelompok `"Belum Dijadwalkan"`. |
| `frontend/src/app/(business)/provider/services/new/page.tsx` | Route halaman penuh tambah layanan (P08). |
| `frontend/src/app/(business)/provider/services/[serviceId]/edit/page.tsx` | Route halaman penuh edit layanan (P08). |
| `frontend/src/components/provider/services/ProviderServiceFormPage.tsx` | Form penuh tambah/edit layanan berbasis kontrak `ApiProviderMasterService` & `providerServiceApi.changeStatus`, label `"Pilih Jenis Layanan"`, pilihan eksplisit harga/survei/kota/garansi. |
| `docs/servio-dashboard-redesign-report.md` | Laporan handover implementasi ini. |

### 2.2 File Diubah (30 file frontend dalam scope)

- **App Shell & Navigasi:**
  - `frontend/src/config/navigation.ts` — Konsolidasi `MERCHANT` (7 grup) & `SERVICE_PROVIDER` (8 grup); hapus hardcoded `badge: "4"`.
  - `frontend/src/components/navigation/RoleSidebar.tsx` — Sidebar tree collapsible 1 level (`SidebarTreeNav` dalam `<Suspense>`), hapus duplikasi logo SERVIO, lebar `w-60`/`w-16`, label role manusiawi, kompatibel dengan role lain.
  - `frontend/src/components/navigation/Navbar.tsx` — Label role Indonesia (`formatRoleLabel`), identitas usaha di center topbar, tombol notifikasi `rounded-lg` (`min-w-[44px] min-h-[44px]`), teks `"Belum dibaca"`.
  - `frontend/src/components/layout/AppShell.tsx` — Standarisasi padding konten dashboard `px-4 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-6`.
- **Merchant:**
  - `frontend/src/app/(business)/merchant/dashboard/page.tsx` — Dasbor operasional M01 (4 `MetricTile`, antrean `Perlu Ditangani`, 1 grafik combo, hapus hardcoded `"Toko Suku Cadang Resmi"` & ID org mentah).
  - `frontend/src/app/(business)/merchant/reports/page.tsx` — Laporan Penjualan M02 (`PageHeader`, `MetricTile`, `OperationalTabs`, status jujur `"Belum sinkron"` bila data biaya Finance belum tersedia).
  - `frontend/src/app/(business)/merchant/orders/page.tsx` — Daftar Pesanan M03 (tab ringkas, persistensi query param, tabel 5 kolom desktop + list kartu mobile, hapus popup modal besar, perbaiki bug hover tombol emerald).
  - `frontend/src/app/(business)/merchant/products/page.tsx` — Arahkan Tambah/Edit ke halaman penuh `/merchant/products/new` dan `/merchant/products/[productId]/edit`.
  - `frontend/src/app/(business)/merchant/stocks/page.tsx` — Sync query param `?stock=` & `?search=` dalam `<Suspense>`, rapikan warna badge mutasi.
  - `frontend/src/app/(business)/merchant/warranty/page.tsx` — Ganti rating `"0.0"` ketika nol ulasan menjadi `"Belum ada penilaian"`, hapus label raw `(VISIBLE)`, `(PRODUCT)`, `(MERCHANT)`.
  - `frontend/src/app/(business)/merchant/reviews/page.tsx` — Hapus label literal `` `MERCHANT` ``, badge `blue-50`, dan em dash `—`.
  - `frontend/src/app/(business)/merchant/settlement/page.tsx` — Redirect bersih dari halaman mock settlement lama ke `/merchant/spay?tab=WITHDRAWALS`.
  - `frontend/src/app/(business)/merchant/spay/page.tsx` — Bungkus `<Suspense>`, hapus wrapper `max-w-7xl mx-auto` duplikat.
  - `frontend/src/app/(business)/merchant/profile/page.tsx` — Sync `?tab=` dalam `<Suspense>`, hapus fallback sampel toko/NIK/NPWP/NIB/alamat, ganti form rekening duplikat di tab settlement dengan tautan ke `/merchant/spay?tab=BANKS`.
  - `frontend/src/app/(business)/merchant/shipping-settings/page.tsx` — Hapus fallback alamat/nama toko contoh hardcoded.
- **Provider Jasa:**
  - `frontend/src/app/(business)/provider/dashboard/page.tsx` — Dasbor operasional P01 (4 `MetricTile`, antrean `Perlu Ditangani`, Agenda Hari Ini, 1 grafik pendapatan nyata tanpa fallback saldo S-Pay, redirect `?tab=analitik` ke `/provider/analytics`).
  - `frontend/src/app/(business)/provider/orders/page.tsx` — Daftar Pesanan Jasa P03 (switcher `Pesanan Jasa`/`Jadwal Pekerjaan`, tab bisnis + mapping legacy `?tab=`, filter pencarian/tanggal/teknisi, 6 kolom desktop + mobile card list, hapus modal raksasa, pertahankan guard).
  - `frontend/src/app/(business)/provider/services/page.tsx` — Arahkan Tambah/Edit ke halaman penuh `/provider/services/new` dan `/provider/services/[serviceId]/edit`; hapus 42 baris kode unreachable setelah `return;` pada `handleOpenEditModal`.
  - `frontend/src/app/(business)/provider/workers/page.tsx` — Perbaiki tampilan rating `"0.0"` ketika `reviewCount === 0` menjadi `"Belum ada penilaian"`.
  - `frontend/src/app/(business)/provider/reviews/page.tsx` — Ganti `0.0 ★` ketika nol ulasan menjadi `"Belum ada penilaian"`.
  - `frontend/src/app/(business)/provider/spay/page.tsx` — Bungkus `<Suspense>`, hapus wrapper `max-w-7xl mx-auto` duplikat.
  - `frontend/src/app/(business)/provider/profile/page.tsx` — Hapus fallback `"Bengkel Mitra Servio"` & `"PT Servio Mandiri Teknik"`.
  - `frontend/src/components/provider/services/ProviderAddServiceModal.tsx` — Ganti label `"Pilih Master"` menjadi `"Pilih Jenis Layanan"`.
  - `frontend/src/features/order-jasa/components/common/ServiceOrderStageBanner.tsx` — Lapisan 5 fase visual (`SERVICE_FIVE_PHASES`) di atas 14 tahap internal + timeline expandable; hapus tombol `"Popup"` redundan.
  - `frontend/src/features/order-jasa/components/common/CurrentOrderStatusPanel.tsx` — Bersihkan 4 label raw `"COMPLETED"`, `"Worker"`, dan em dash dekoratif.
- **Shared S-Pay Views:**
  - `frontend/src/components/features/spay/MerchantSPayView.tsx` — Sync tab awal dari `?tab=HELD_FUNDS|MOVEMENTS|BANKS|WITHDRAWALS`.
  - `frontend/src/components/features/spay/ProviderSPayView.tsx` — Sync tab awal dari `?tab=HELD_FUNDS|MOVEMENTS|BANKS|WITHDRAWALS`.

### 2.3 File Dirty di Luar Scope (Tidak Disentuh)

Pada `git status`, terdapat perubahan pra-eksis/eksternal yang **tidak disentuh** oleh sesi ini:
- `backend/services/` (11 file konfigurasi/pembayaran/DOKU/produk)
- `frontend/src/app/(customer)/checkout/products/page.tsx`, `frontend/src/app/(customer)/payments/products/[paymentId]/page.tsx`, `frontend/src/features/checkout/useProductCheckout.ts`
- `frontend/src/lib/orderJasaApi.ts`, `frontend/src/lib/servioApi.ts`
- `servio_mobile/.firebase/hosting.YnVpbGRcd2Vi.cache`, `servio_mobile/lib/features/checkout/screens/product_checkout_screen.dart`

---

## 3. Information Architecture Final & Pemetaan Route

### 3.1 Merchant (7 Grup Utama)

```text
MERCHANT
├── Ringkasan (/merchant/dashboard)
│   ├── Dasbor → /merchant/dashboard
│   └── Laporan Penjualan → /merchant/reports
├── Pesanan → /merchant/orders
├── Produk (/merchant/products)
│   ├── Katalog Produk → /merchant/products
│   ├── Stok → /merchant/stocks
│   └── Pengajuan Kategori → /merchant/taxonomy-request
├── Pesan → /merchant/chat
├── Purnajual & Ulasan (/merchant/warranty)
│   ├── Retur & Refund → /merchant/warranty?tab=returns
│   ├── Garansi → /merchant/warranty?tab=warranties
│   └── Ulasan → /merchant/reviews
├── Keuangan (/merchant/spay)
│   ├── Ringkasan S-Pay → /merchant/spay
│   ├── Dana Tertahan → /merchant/spay?tab=HELD_FUNDS
│   ├── Mutasi Saldo → /merchant/spay?tab=MOVEMENTS
│   ├── Pencairan → /merchant/spay?tab=WITHDRAWALS
│   └── Rekening Bank → /merchant/spay?tab=BANKS
└── Pengaturan (/merchant/profile)
    ├── Profil Toko → /merchant/profile?tab=store
    ├── Alamat & Kontak → /merchant/profile?tab=address
    ├── Jam Operasional → /merchant/profile?tab=operations
    ├── Pengiriman → /merchant/shipping-settings
    └── Legalitas → /merchant/profile?tab=documents
```

**Route kontekstual & kompatibilitas Merchant:**
- `/merchant/orders/[orderId]` (baru, detail kanonik M04)
- `/merchant/products/new` (baru, M06)
- `/merchant/products/[productId]/edit` (baru, M06)
- `/merchant/settlement` (tetap ada, redirect kompatibel ke `/merchant/spay?tab=WITHDRAWALS`)
- Seluruh query `?stock=`, `?search=`, `?tab=` dipertahankan/disinkronkan.

### 3.2 Provider Jasa (8 Grup Utama)

```text
PROVIDER JASA
├── Ringkasan (/provider/dashboard)
│   ├── Dasbor → /provider/dashboard
│   └── Analitik → /provider/analytics
├── Pekerjaan (/provider/orders)
│   ├── Pesanan Jasa → /provider/orders
│   └── Jadwal Pekerjaan → /provider/schedule
├── Layanan (/provider/services)
│   ├── Katalog Layanan → /provider/services
│   ├── Performa Layanan → /provider/services?tab=performa
│   └── Pengajuan Kategori → /provider/services?tab=usulan
├── Teknisi (/provider/workers)
│   ├── Daftar Teknisi → /provider/workers
│   ├── Kehadiran → /provider/workers?tab=ATTENDANCE
│   ├── Lokasi Teknisi → /provider/workers?tab=RADAR
│   └── Rekap Pekerjaan → /provider/workers?tab=RECAP
├── Pesan → /provider/chat
├── Purnajual & Ulasan (/provider/warranty)
│   ├── Klaim & Refund → /provider/warranty?tab=klaim
│   ├── Garansi → /provider/warranty?tab=warranties
│   └── Ulasan → /provider/reviews
├── Keuangan (/provider/spay)
│   ├── Ringkasan S-Pay → /provider/spay
│   ├── Dana Tertahan → /provider/spay?tab=HELD_FUNDS
│   ├── Mutasi Saldo → /provider/spay?tab=MOVEMENTS
│   ├── Pencairan → /provider/spay?tab=WITHDRAWALS
│   └── Rekening Bank → /provider/spay?tab=BANKS
└── Pengaturan (/provider/profile)
    ├── Profil Bengkel → /provider/profile?tab=identitas
    ├── Alamat & Area Layanan → /provider/profile?tab=area
    ├── Jam Operasional & Booking → /provider/profile?tab=jadwal
    ├── Kebijakan Operasional → /provider/profile?tab=kebijakan
    └── Legalitas → /provider/profile?tab=dokumen
```

**Route kontekstual & alias kompatibilitas Provider (semua dipertahankan):**
- Baru: `/provider/analytics`, `/provider/schedule`, `/provider/services/new`, `/provider/services/[serviceId]/edit`.
- Detail kanonik existing: `/provider/orders/[orderId]`.
- Alias existing tetap ter-build: `/provider/booking-settings`, `/provider/configuration`, `/provider/hours`, `/provider/notifications`, `/provider/service-area`, `/provider/settings/operating-hours`, `/provider/settings/service-area`, `/provider/shipping-settings`, `/provider/taxonomy-request`, `/provider/warranties`, `/provider/warranty/requests`.
- Legacy query `?tab=analitik` di `/provider/dashboard` diarahkan ke `/provider/analytics`; `?tab=BOOKING_MASUK|OTORISASI|SELESAI_GARANSI|RIWAYAT` di `/provider/orders` dipetakan ke tab baru.

---

## 4. Feature Coverage Matrix

| Fitur | Role | Target Halaman | Sumber/Kontrak Existing | Status Implementasi | Pengujian |
|---|---|---|---|---|---|
| Ringkasan operasional & antrean | Merchant | `/merchant/dashboard` | `useOrderBarang`, `productsApi`, `financeServiceApi` | Redesign selesai | Build OK, live Belum teruji |
| Laporan penjualan & ekspor CSV | Merchant | `/merchant/reports` | `useOrderBarang`, `financeServiceApi` | Diperbarui (`"Belum sinkron"`) | Build OK, live Belum teruji |
| Daftar pesanan barang & filter status | Merchant | `/merchant/orders` | `useOrderBarang` | Redesign tabel + mobile card | Build OK, live Belum teruji |
| Detail pesanan barang kanonik | Merchant | `/merchant/orders/[orderId]` | `useOrderBarang`, `orderBarangApi.merchant.getOrder` | Route baru selesai | Build OK, live Belum teruji |
| Katalog produk + CRUD | Merchant | `/merchant/products`, `/new`, `/[productId]/edit` | `productsApi`, `productVariantsApi`, `productMediaApi`, `taxonomyApi` | Form halaman penuh baru | Build OK, live Belum teruji |
| Stok FIFO, batch, mutasi | Merchant | `/merchant/stocks` | Existing stock endpoints | Deep link query sync + badge bersih | Build OK, live Belum teruji |
| Pengajuan kategori produk | Merchant | `/merchant/taxonomy-request` | Existing page | Dipertahankan (belum di-redesign ulang) | Build OK |
| Chat pembeli | Merchant | `/merchant/chat` | Existing page | Dipertahankan | Build OK |
| Retur/refund, garansi, ulasan | Merchant | `/merchant/warranty`, `/merchant/reviews` | Existing pages | Perbaikan label enum & `0.0` | Build OK, live Belum teruji |
| Keuangan S-Pay & pencairan | Merchant | `/merchant/spay` (+ redirect `/settlement`) | `financeServiceApi` | Sync `?tab=`, redirect mock settlement | Build OK, live Belum teruji |
| Profil toko & pengaturan pengiriman | Merchant | `/merchant/profile`, `/merchant/shipping-settings` | Existing pages | Hapus duplikat rekening & fallback sampel | Build OK, live Belum teruji |
| Ringkasan operasional bengkel | Provider | `/provider/dashboard` | `useOrderJasa`, workers, reviews | Redesign selesai, pisah omzet vs wallet | Build OK, live Belum teruji |
| Analitik mendalam (6 grafik) | Provider | `/provider/analytics` | Komponen chart existing | Route baru selesai | Build OK, live Belum teruji |
| Pesanan jasa & penugasan | Provider | `/provider/orders`, `/provider/orders/[orderId]` | `useOrderJasa`, `ProviderAssignWorkerModal`, guard existing | Redesign daftar + 5 fase visual | Build OK, live Belum teruji |
| Jadwal pekerjaan (agenda read-only) | Provider | `/provider/schedule` | `useOrderJasa().orders` | Route baru selesai | Build OK, live Belum teruji |
| Katalog layanan, performa, kategori | Provider | `/provider/services`, `/new`, `/[serviceId]/edit` | `providerServiceApi`, `serviceDefinitionApi`, `taxonomyApi` | Form halaman penuh baru | Build OK, live Belum teruji |
| Teknisi (daftar, kehadiran, lokasi, rekap) | Provider | `/provider/workers` | Existing page | Perbaikan `0.0` rating + deep link nav | Build OK, live Belum teruji |
| Chat operasional | Provider | `/provider/chat` | Existing page | Dipertahankan | Build OK |
| Klaim/refund, garansi, ulasan | Provider | `/provider/warranty`, `/provider/reviews` | Existing pages | Perbaikan `0.0` di reviews; warranty dipertahankan | Build OK, live Belum teruji |
| Keuangan S-Pay & pencairan | Provider | `/provider/spay` | `financeServiceApi` | Sync `?tab=` | Build OK, live Belum teruji |
| Profil bengkel, area, jadwal, kebijakan, legalitas | Provider | `/provider/profile` | Existing page | Hapus fallback sampel | Build OK, live Belum teruji |

---

## 5. Matriks Status, Izin, dan 5 Fase Visual (14 Tahap Internal)

### 5.1 Merchant Order Barang (`BusinessDomainLabels.ts`)
| Enum Backend | Label UI | Nada Semantik |
|---|---|---|
| `CREATED` / `PAYMENT_PENDING` | Menunggu Pembayaran | `warning` |
| `CONFIRMED` | Pesanan Masuk | `info` |
| `PROCESSING` | Diproses / Dikemas | `info` |
| `PACKED` | Siap Dikirim | `info` |
| `DELIVERING` | Dalam Pengiriman | `info` |
| `DELIVERED` | Tiba di Tujuan | `success` |
| `COMPLETED` | Selesai | `success` |
| `CANCELLED` | Dibatalkan | `error` |
| *(tidak dikenal)* | Status belum dikenali | `neutral` |

Dimensi status dipisah: `getMerchantOrderStatusMeta`, `getPaymentStatusMeta`, `getDeliveryStatusMeta`, dan `formatCourierMethod`.

### 5.2 Provider Jasa — Pemetaan 5 Fase Visual ke 14 `LIFECYCLE_STAGES`
Mapping bersifat **presentasi murni** di `SERVICE_FIVE_PHASES` (`BusinessDomainLabels.ts`) dan dirender oleh `ServiceOrderStageBanner.tsx` dengan timeline 14 langkah yang dapat dibuka inline:

| Fase Visual | Rentang Tahap Internal (`LIFECYCLE_STAGES`) |
|---|---|
| 1. **Pemesanan** | Tahap 1 (`BOOKING_CREATED`: Booking & Survei), Tahap 2 (`PROVIDER_REVIEW`: Konfirmasi Toko) |
| 2. **Penugasan & Jadwal** | Tahap 3 (`WORKER_DISPATCH`), Tahap 4 (`WORKER_REVIEW`), Tahap 5 (`WAITING_SCHEDULE`) |
| 3. **Survei & Diagnosis** | Tahap 6 (`WORKER_OTW`), Tahap 7 (`WORKER_ARRIVED`), Tahap 8 (`DIAGNOSIS_IN_PROGRESS`), Tahap 9 (`COST_APPROVAL`) |
| 4. **Pengerjaan** | Tahap 10 (`EXECUTION_IN_PROGRESS`), Tahap 11 (`EXECUTION_FINISHED`) |
| 5. **Penyelesaian** | Tahap 12 (`PAYMENT_EXECUTION`), Tahap 13 (`VISIT_CLOSED`), Tahap 14 (`COMPLETED`) |

**Guard operasional yang dipertahankan (`provider/orders/page.tsx`):**
- Keputusan terima/tolak hanya muncul saat `isOrderAwaitingProviderDecision(order)` bernilai `true`.
- Aksi `Tugaskan Teknisi` hanya aktif saat `canAssignWorkerNow(order)` bernilai `true` (selalu `false` ketika masih menunggu keputusan provider).
- Provider tidak mengambil alih aksi lapangan teknisi, persetujuan biaya pelanggan, maupun pelunasan pembayaran.

---

## 6. Definisi Metrik, KPI, dan Rekonsiliasi Keuangan

| Metrik | Sumber | Aturan Tampilan & Integritas |
|---|---|---|
| Rating toko / produk / layanan / teknisi | Review API / summary | Apabila jumlah ulasan `0`, wajib tampil `"Belum ada penilaian"` (bukan `0.0`). |
| Pendapatan selesai (Provider P01/P02) | Order jasa berstatus selesai | Tidak pernah jatuh balik (`fallback`) ke `withdrawableBalance` S-Pay. |
| Saldo tersedia, dana tertahan, dalam pencairan | `financeServiceApi` (S-Pay) | Dipisahkan sebagai unit berbeda dari omzet pesanan dan kewajiban. |
| Biaya / potongan Finance di M02 | `financeServiceApi` | Bila belum tersedia/tersinkronisasi, tampil `"Belum sinkron"` alih-alih `Rp 0`. |
| Teknisi Aktif (P01) | Data akun teknisi organisasi | Merepresentasikan status akun aktif, bukan ketersediaan jadwal tertentu. |

### 6.1 Rekonsiliasi `/merchant/settlement` vs `/merchant/spay`
- `/merchant/settlement` sebelumnya **100% data mock lokal** (`repo.merchantSettlements`, teks hardcoded `"BCA •••• 8821"`, `"Sejuk Abadi"`, biaya `"5%"`, tanggal `"28 Sep 2026"`, toast palsu). Halaman tersebut sekarang me-redirect ke `/merchant/spay?tab=WITHDRAWALS`.
- `/merchant/spay` (`MerchantSPayView.tsx`) dan `/provider/spay` (`ProviderSPayView.tsx`) terhubung ke endpoint nyata `financeServiceApi`.

### 6.2 Temuan Kontrak API / Keamanan (Tidak Diubah Tanpa Persetujuan)
1. **Hardcoded `step_up_reference: "DEMO_STEP_UP_VERIFIED"`** ditemukan pada:
   - `frontend/src/components/features/spay/MerchantSPayView.tsx` baris **239**
   - `frontend/src/components/features/spay/ProviderSPayView.tsx` baris **242**  
   *Rekomendasi:* Ganti dengan alur verifikasi step-up autentik (OTP/PIN/re-auth server-side) sebelum produksi.
2. **Hardcoded `owner_type: "MERCHANT_ORGANIZATION"`** pada pemanggilan bank destinations/registration di `ProviderSPayView.tsx` baris **105, 177, 213** (identik dengan `MerchantSPayView.tsx` baris **107, 170, 208**).  
   *Rekomendasi:* Konfirmasi kontrak `finance-service` apakah memang sengaja menggunakan enum `MERCHANT_ORGANIZATION` untuk kedua role bisnis atau perlu enum `PROVIDER_ORGANIZATION`.

---

## 7. Matriks Acceptance Criteria (§20–21 Master Prompt)

| Kriteria | Status | Keterangan Jujur |
|---|---|---|
| IA Merchant 7 grup & Provider 8 grup | **Lulus (kode & build)** | Sesuai `frontend/src/config/navigation.ts`. |
| Satu detail kanonik per transaksi | **Lulus (kode & build)** | `/merchant/orders/[orderId]` & `/provider/orders/[orderId]`; popup detail raksasa dihapus. |
| Form tambah/edit produk & layanan menjadi halaman penuh | **Lulus (kode & build)** | `/merchant/products/new`, `/[productId]/edit`, `/provider/services/new`, `/[serviceId]/edit`. |
| Tidak ada data mock/KPI palsu di halaman yang di-redesign | **Lulus (kode yang diubah)** | Mock settlement di-redirect; fallback nama/NIK/NPWP/NIB/saldo-sebagai-omzet dihapus. |
| Tidak ada rating `0.0` saat ulasan nol | **Lulus (halaman utama)** | Diperbaiki di M01, P01, P02, `merchant/warranty`, `merchant/reviews`, `provider/reviews`, `provider/workers`. |
| Tidak ada raw enum di tampilan yang diubah | **Sebagian** | Masih ada 1 teks kecil `(COMPLETED)` di `ServiceOrderStageBanner.tsx:182`; `merchant/taxonomy-request` dan `provider/warranty` belum diaudit menyeluruh. |
| Deep link, query param, & alias route tetap bekerja | **Lulus (build)** | Seluruh route lama dan alias ter-build; sync `?tab=`/`?stock=`/`?search=` dipasang. Runtime auth belum diuji. |
| `tsc --noEmit` lulus | **Lulus** | `TSC_EXIT=0`. |
| `npm run build` lulus | **Lulus** | `BUILD_EXIT=0` (150/150 static pages). |
| `npm run lint` lulus | **Blocked (pre-existing)** | ESLint 9.39.5 tidak menemukan `eslint.config.(js|mjs|cjs)` di `frontend/`. |
| Validasi visual & responsif (390, 768, 1024, 1280, 1440 px) | **Belum teruji / Blocked** | Tidak ada dev server atau backend microservice yang aktif pada sesi ini (port `3000, 3001, 8000–8015` kosong). |
| Pengujian regresi alur autentikasi/mutasi E2E | **Belum teruji** | Membutuhkan backend microservices dan database dev/staging yang berjalan. |

---

## 8. Hasil Pemeriksaan Teknis (Baseline vs Akhir)

| Perintah (di `frontend/`) | Baseline | Akhir | Detail |
|---|---|---|---|
| `npx tsc --noEmit` | `TSC_EXIT=2` (7 error `TS2307` pada `.next/types/validator.ts` stale untuk 7 route yang saat itu belum ada; 0 error di `src/` lama) | **`TSC_EXIT=0`** | Setelah `Remove-Item .next\types`, `npx next typegen`, dan perbaikan type di `MerchantProductFormPage.tsx` & `ProviderServiceFormPage.tsx`. |
| `npm run lint` | Tidak ada config ESLint v9 | **`LINT_EXIT=2`** | Error: `ESLint couldn't find an eslint.config.(js|mjs|cjs) file.` (pre-existing, tidak diubah agar tidak melampaui scope). |
| `npm run build` | Tidak dijalankan di baseline | **`BUILD_EXIT=0`** | Next.js 16.3.5 (Turbopack): compiled 15.6s, TypeScript 34.6s, prerender **150/150** halaman tanpa error. |

---

## 9. Ringkasan Walkthrough Responsif

- **Status uji browser live:** **Belum teruji (Blocked)** — tidak ada proses listening pada port `3000, 3001, 8000–8015` selama sesi verifikasi, dan halaman Merchant/Provider membutuhkan sesi autentikasi & respons backend nyata.
- **Kesiapan responsif pada implementasi kode:**
  - App shell: sidebar `w-60` / collapse `w-16` di desktop, drawer di mobile; padding `px-4 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-6`.
  - Topbar: target sentuh tombol notifikasi `min-w-[44px] min-h-[44px]`.
  - Tabel operasional M03 & P03: `DataTable` desktop (`hidden md:block`) + list kartu mobile (`md:hidden`) agar CTA selalu terlihat tanpa scroll horizontal.
  - Form M06 & P08: input `text-base sm:text-sm` mencegah zoom otomatis iOS.
- **Langkah uji manual lokal yang disarankan:** jalankan backend microservices + `npm run dev` di `frontend/`, masuk sebagai akun uji Merchant dan Provider lokal, lalu periksa lebar `390`, `768`, `1024`, `1280`, dan `1440 px` pada `/merchant/dashboard`, `/merchant/orders`, `/merchant/orders/[id]`, `/merchant/products/new`, `/merchant/spay`, `/provider/dashboard`, `/provider/analytics`, `/provider/orders`, `/provider/orders/[id]`, `/provider/schedule`, `/provider/services/new`, dan `/provider/spay`.

---

## 10. Keputusan, Deviasi, Gap Backend, & Pertanyaan Terbuka

1. **Konsolidasi `/merchant/settlement` → `/merchant/spay?tab=WITHDRAWALS`:** Dipilih karena `/merchant/settlement` terbukti mock 100%, sedangkan `financeServiceApi` sudah berjalan di `/merchant/spay`.
2. **Jadwal Pekerjaan (P06) bersifat read-only:** Tidak ada slot engine/reschedule endpoint baru yang diasumsikan; hanya menampilkan jadwal aktual dari `useOrderJasa().orders`.
3. **Konfigurasi ESLint v9 tidak dibuat sepihak:** Agar tidak melampaui ruang lingkup refactoring konfigurasi tooling global.
4. **Pertanyaan terbuka untuk pemilik produk/backend:**
   - Apakah `step_up_reference: "DEMO_STEP_UP_VERIFIED"` pada penarikan S-Pay siap diganti dengan mekanisme OTP/PIN server-side?
   - Apakah `ProviderSPayView` memang wajib mengirim `owner_type: "MERCHANT_ORGANIZATION"` ke `finance-service`?
   - Apakah `merchant/warranty`, `provider/warranty`, `merchant/taxonomy-request`, `merchant/chat`, dan `provider/chat` ingin dijadwalkan untuk pass redesign visual mendalam berikutnya?

---

## 11. Rekomendasi Lanjutan Berprioritas

1. **Prioritas Kritis (Keamanan):** Hilangkan `DEMO_STEP_UP_VERIFIED` di `MerchantSPayView.tsx` & `ProviderSPayView.tsx` begitu endpoint step-up verification nyata tersedia di `finance-service`.
2. **Prioritas Tinggi (QA Live):** Jalankan backend lokal + Playwright / `impeccable` screenshot pass di 5 viewport (`390, 768, 1024, 1280, 1440 px`) untuk mengonfirmasi visual, kontras, fokus keyboard, dan alur mutasi penuh Merchant & Provider.
3. **Prioritas Menengah (Konsistensi Sisa Halaman):**
   - Hapus teks raw `(COMPLETED)` di `frontend/src/features/order-jasa/components/common/ServiceOrderStageBanner.tsx:182`.
   - Audit visual & label enum mendalam pada `merchant/warranty/page.tsx`, `provider/warranty/page.tsx`, `merchant/taxonomy-request/page.tsx`, `merchant/chat/page.tsx`, dan `provider/chat/page.tsx`.
   - Verifikasi apakah `owner_type` pada `ProviderSPayView.tsx` harus dipisah di backend `finance-service`.
4. **Prioritas Rendah (Tooling):** Tambahkan `frontend/eslint.config.mjs` yang kompatibel dengan ESLint v9 + Next.js 16 agar `npm run lint` kembali hijau.
