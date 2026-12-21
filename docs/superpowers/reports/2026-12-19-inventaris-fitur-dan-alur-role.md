# Inventaris fitur dan alur antar peran SERVIO

Audit statis route sepuluh backend dan pemakaian API/repository frontend, dilengkapi hasil E2E yang sudah dijalankan pada database baru. **Route tersedia bukan bukti bahwa UI dan penyimpanan MySQL berjalan penuh.**

## Peran

| Peran | Asal akses | Tanggung jawab utama |
|---|---|---|
| CUSTOMER | Registrasi akun pelanggan, OTP/KYC sesuai aturan, login | Alamat, cari produk/jasa, checkout, bayar, lacak, komplain, retur, ulasan, S-Pay |
| MERCHANT | Pengajuan bisnis dan persetujuan admin, login | Katalog dan stok produk, ongkir/radius, pesanan barang, garansi, retur, saldo usaha |
| SERVICE_PROVIDER / PROVIDER | Pengajuan bisnis dan persetujuan admin, login | Katalog jasa, area/jam, terima order, pekerja, garansi jasa, saldo usaha |
| WORKER_TECHNICIAN | Undangan provider, aktivasi, login | Ketersediaan, check-in, tugas, kunjungan, diagnosis, bukti kerja, perbaikan ulang |
| SUPPLIER | Pengajuan bisnis dan persetujuan admin, login | UI katalog, gudang, stok dan pemenuhan B2B; operasi inti saat ini masih memakai repository frontend |
| ADMIN_OPERATIONS | Akun staf dan onboarding | Tinjau pendaftaran, kategori, katalog, pesanan, sengketa, moderasi |
| CUSTOMER_SUPPORT | Akun staf dan onboarding | Antrian kasus, mediasi, komunikasi; sebagian operasi frontend masih mock |
| FINANCE_PAYMENT_OPS | Akun staf dan onboarding | Kanal pembayaran, cek status, refund, payout, rekonsiliasi; beberapa dashboard/aksi frontend masih mock |
| CEO_PRODUCT_OWNER | Akun staf dan onboarding | Tata kelola staf, kebijakan biaya, taxonomy, pendapatan; beberapa dashboard/kebijakan frontend masih mock |

## Alur lintas peran dan layanan

| Area | Alur bisnis yang dituju | Pemilik data/backend | Hasil uji saat ini |
|---|---|---|---|
| Registrasi pelanggan | Pengunjung daftar -> Identity membuat akun/role pelanggan -> verifikasi OTP/KYC/NIK bila diperlukan -> login -> pilih konteks role | Identity | Login akun seed 9 peran lulus; registrasi akun baru dan seluruh OTP/KYC belum E2E |
| Registrasi bisnis | Calon merchant/provider/supplier membuat draft -> unggah dokumen -> submit -> Admin review/setujui, tolak atau minta revisi -> organisasi dan role aktif -> login | Identity | Route tersedia; seluruh siklus pengajuan baru belum E2E |
| Undangan staf/teknisi | CEO membuat staf / provider mengundang worker -> penerima buka undangan dan aktivasi -> onboarding/KYC -> login dan otorisasi | Identity | Login akun seed lulus; undangan sampai aktivasi baru belum E2E |
| Kategori dan subkategori | Admin membuat/mengubah/menonaktifkan node PRODUK/JASA -> katalog Product/Service membaca referensi -> hapus dijaga jika sedang direferensikan | Category + Product/Service | Seed dan tes layanan tersedia; siklus lintas layanan belum E2E |
| Usulan kategori/subkategori | Merchant/provider/supplier mengirim usulan -> Admin meninjau NEW/PROCESSING/APPROVED/REJECTED/FULFILLED -> node hasil pemenuhan dapat dipakai katalog -> pemohon melihat status | Category | Route tersedia; alur lintas role dan katalog belum E2E |
| Katalog barang | Merchant membuat produk, varian, media, kategori dan stok -> aktifkan -> pelanggan mencari/melihat toko -> checkout membaca snapshot produk | Product + Category + Order Barang | Satu produk aktif dan checkout barang lulus; variasi stok/status/media/penolakan belum penuh |
| Katalog jasa | Admin/provider membuat definisi jasa atau provider mengajukan definisi -> admin review bila lewat usulan -> provider membuat offering, tarif, cakupan, kemampuan, media -> aktifkan -> pelanggan melihat dan booking | Service + Category + Identity + Order Jasa | Satu offering aktif dan booking diagnosis lulus; seluruh cabang definisi/kemampuan/cakupan belum penuh |
| Ongkir dan jangkauan toko | Merchant mengatur aktif/tidak, radius maksimal dan tier biaya per jarak -> Order Barang menghitung Haversine alamat pelanggan -> checkout menolak di luar cakupan / memakai tier yang tepat | Identity (alamat/profil), Order Barang (setting/quote) | Satu setting dan checkout dalam cakupan lulus; batas radius/tier dan perubahan saat checkout belum lengkap |
| Area dan jam provider | Provider mengatur coverage organisasi, jadwal dan cakupan offering -> booking memvalidasi area, jadwal dan ketersediaan worker | Identity + Service + Order Jasa | Route tersedia; kombinasi batas area/jadwal belum E2E |
| Pembelian barang | Pelanggan keranjang/beli langsung -> quote -> checkout dan reservasi stok -> Finance membuat tagihan -> Midtrans Sandbox PAID -> event ke Order Barang -> Merchant proses/kemas/kirim -> pelanggan terima | Product + Order Barang + Finance | Sampai pembayaran PAID dan order CONFIRMED lulus; pengemasan sampai diterima, gagal kirim dan pembatalan belum E2E |
| Pemesanan jasa | Pelanggan booking -> bayar diagnosis -> provider terima/tolak -> tunjuk worker -> worker respons, kunjungan, diagnosis -> pelanggan setujui biaya/pekerjaan -> bayar lanjutan -> eksekusi/bukti -> pelanggan selesaikan | Service + Identity + Order Jasa + Finance | Sampai diagnosis PAID dan PAID_WAITING_DISPATCH lulus; penugasan sampai selesai dan pembayaran lanjutan belum E2E nyata |
| Garansi dan retur barang | Merchant menetapkan opsi garansi -> order selesai memunculkan hak garansi -> pelanggan ajukan kasus + bukti -> merchant putuskan -> instruksi/terima/inspeksi barang balik -> ganti/perbaiki/refund -> pelanggan konfirmasi | After-Sales + Order Barang + Finance | Route dan tes unit/fitur tersedia; kasus lintas role baru sampai tuntas belum E2E |
| Garansi jasa/perbaikan ulang | Provider menetapkan garansi -> pekerjaan selesai memunculkan hak -> pelanggan klaim -> provider putuskan -> worker menerima tugas ulang, berangkat, mulai, selesai -> pelanggan konfirmasi | After-Sales + Order Jasa + Finance | Route tersedia; klaim sampai kerja ulang selesai belum E2E |
| Ulasan | Pelanggan memberi ulasan setelah order layak -> merchant/provider membalas -> Admin moderasi -> rating muncul di katalog/storefront | After-Sales + Product/Service | Route tersedia; propagasi katalog dan moderasi belum E2E |
| S-Pay | Finance mencatat akun, mutasi, dana ditahan dan hak saldo organisasi dari settlement -> pelanggan/bisnis melihat saldo -> bisnis menambah tujuan bank, meminta quote/penarikan -> Finance memantau | Finance | Jurnal settlement barang/jasa seimbang; saldo, penarikan, refund dan payout belum E2E |
| Refund/pembatalan | Pelanggan/merchant atau kasus After-Sales memicu pembatalan/refund -> Finance mencatat dan menyesuaikan ledger -> status dikirim balik ke order dan tampilan pelanggan | Order Barang/Order Jasa/After-Sales + Finance | Tes simulasi tersedia; refund Sandbox nyata dan seluruh cabang pembatalan belum E2E |
| Chat/notifikasi | Pelanggan, bisnis, worker, support membuka percakapan dan mengirim pesan; event transaksi membuat notifikasi -> penerima membaca/menandai baca | Chat + Notification + layanan sumber | Route dan tes layanan tersedia; rangkaian lintas role/realtime belum E2E |
| Pengawasan | Admin melihat akun, katalog, order dan kasus; Finance Ops memeriksa pembayaran/pencocokan; CEO mengatur biaya/staf dan memantau pendapatan | Identity + semua layanan terkait | Login/otorisasi dasar lulus; dashboard dan perubahan kebijakan belum E2E penuh |
| Supplier B2B | Supplier produk/stok/gudang -> merchant PO -> supplier fulfillment/pengiriman -> merchant terima/retur | Belum ada service supplier khusus dalam 10 backend | UI/hook operasi inti memakai `domainRepository` di memori; belum dapat dinyatakan tersimpan di MySQL |

## Temuan integrasi frontend

- `src/lib/servioApi.ts` merutekan sejumlah domain ke backend nyata, tetapi juga memiliki handler mock dan data awal. Keberadaan fungsi API tidak otomatis membuktikan seluruh halaman menggunakannya.
- `src/features/supplier/useSupplierOperations.ts` mengubah `domainRepository` untuk produk, order, gudang, stok, fulfillment, pengiriman dan retur supplier. Sepuluh backend tidak memiliki route operasi supplier sepadan.
- `src/features/finance/useFinanceOperations.ts` memutasi transaksi/refund/payout/rekonsiliasi di repository; sebagian operasi mencoba sinkronisasi API secara asinkron tanpa membatalkan perubahan UI saat gagal.
- `src/features/warranties/useWarranties.ts` memiliki jalur klaim legacy yang hanya menambah state lokal. `src/features/support/useSupportOperations.ts` memutasi kasus mediasi di repository.
- Beberapa hook `merchant`, `provider`, `worker`, `ceo` dan halaman order masih membaca atau mengubah repository mock. Audit per aksi UI diperlukan sebelum menyebut fitur tersebut persisten.
- Backend masih memiliki sejumlah pembacaan langsung tabel layanan lain melalui `UnifiedTables`; batas kepemilikan data belum sepenuhnya ditegakkan lewat API.

## Arti status verifikasi

**Terbukti pada database baru:** migrasi sepuluh layanan, login sembilan akun seed, penolakan akses lintas organisasi, katalog produk/penawaran jasa contoh, checkout dan booking, dua pembayaran VA Midtrans Sandbox hingga PAID, propagasi status order, jurnal seimbang dan outbox terkirim.

**Belum terbukti menyeluruh:** pendaftaran/aktivasi dari nol, seluruh tindakan dan transisi setiap role, alur setelah pembayaran hingga order selesai, retur/garansi/perbaikan ulang, S-Pay hingga penarikan/refund, seluruh UI frontend ke MySQL, webhook HTTPS nyata. Suite sebelumnya menjalankan 769 tes dengan 16 berkas dikecualikan; angka itu bukan jaminan E2E seluruh fitur.
