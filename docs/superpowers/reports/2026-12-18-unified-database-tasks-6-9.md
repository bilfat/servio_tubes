# Verifikasi tugas 6–9 — 18 Desember 2026

## Status

| Tugas | Status | Bukti |
|---|---|---|
| 6 | Lulus dalam cakupan lokal | 10 akun sintetis, 9 kategori, definisi jasa, satu produk dan satu penawaran demo aktif. Seed katalog melalui API berhasil diulang. Login dan penolakan akses lintas organisasi teruji. |
| 7 | Lulus | Sepuluh konfigurasi memakai servio_db dengan prefix masing-masing. Health sepuluh layanan, scheduler, Reverb, dan API lintas layanan berhasil di lingkungan E2E terisolasi. |
| 8 | Sebagian | Midtrans Sandbox membuat payment intent nyata untuk barang dan jasa. Webhook bertanda tangan, pending, capture, settlement, deny, cancel, expire, nominal salah, replay, dan refund diuji dengan HTTP palsu. Penyelesaian pembayaran dan pengiriman webhook HTTPS nyata belum diverifikasi. |
| 9 | Lulus dalam cakupan pengujian yang dijalankan | 184 tabel, 10 ledger migrasi, tidak ada migrasi tertunda, build Next.js berhasil, lint PHP dan suite terisolasi lulus dengan pengecualian di bawah. |

## Hasil pengujian

- Suite terisolasi yang ditinjau mencatat 769 tes pada sepuluh layanan, dengan dua tes dilewati oleh PHPUnit. Enam belas berkas pengujian dikecualikan oleh runner karena akses live, concurrency, atau pola koneksi yang memerlukan isolasi tambahan. Daftar ada di scratch/unified-logs/*-suite-excluded.txt.
- Tes webhook tambahan lulus dengan 49 assertion. Regresi pembayaran Finance, Order Barang, dan Order Jasa lulus.
- E2E API menguji login sembilan peran, penolakan role asing, akses merchant/provider, checkout barang dan booking jasa. Status sandbox saat pembuatan intent PENDING dan PENDING_DIAGNOSIS_PAYMENT.
- Migrasi non-destruktif diulang pada servio_db. Status seluruh layanan menunjukkan nol pending. Guard konfigurasi dan pemeriksaan 11 tabel referensi lintas layanan lulus.
- Build frontend npm run build berhasil. Lint sintaks 42 berkas PHP yang berubah berhasil.
- Seed demo dijalankan melalui scripts/seed-servio-local-catalog.ps1. Pengulangan memeriksa data yang sudah ada. Akun demo dan pengaturan pengiriman merchant demo digunakan untuk lingkungan lokal.

## Perubahan penting

Query lama yang menyebut schema per layanan dialihkan ke tabel berprefix di schema aktif melalui UnifiedTables. Beberapa jalur lama tetap menggunakan pembacaan langsung lintas tabel. API S2S yang sudah ada tetap digunakan. Sinkronisasi ke tabel cakupan kota yang sudah dihapus oleh migrasi dihentikan karena cakupan memakai area dan radius organisasi.

Query agregasi Finance diperbaiki agar menghormati prefix tabel. Validasi parent/suborder After-Sales dan pemeriksaan ketersediaan teknisi diperketat. Konfirmasi pembayaran berulang memakai satu event konfirmasi. Kebijakan biaya nol pada servio_db dibuat khusus untuk lingkungan lokal sandbox ketika belum ada kebijakan aktif, dan perlu diganti melalui proses bisnis sebelum pemakaian produksi.

## Batas dan risiko

Sebelum koreksi terakhir, kode yang sudah ada masih memuat query ke nama schema lama dan sebagian jalur uji melewatinya. Query tersebut dapat mencoba membaca schema lama. Tidak ada perintah migrasi atau penyalinan data ke schema lama yang dijalankan oleh skrip ini. Dampak akses historis tidak dapat dipastikan tanpa log audit MySQL. Pemeriksaan referensi runtime sekarang menolak nama schema lama yang terdeteksi.

Webhook nyata memerlukan endpoint HTTPS publik yang dapat dijangkau Midtrans. Konfigurasi lokal belum menyediakan endpoint tersebut. Tidak ada tunnel publik dibuat. Status settled dan propagasi webhook nyata ke kedua jenis order tetap perlu diverifikasi sebelum menyatakan tugas 8 selesai penuh.

Proses yang dimulai untuk verifikasi telah dihentikan. Schema uji dan E2E tetap tersedia untuk pemeriksaan. Log terperinci tersimpan di scratch/unified-logs dan scratch/e2e-logs.
