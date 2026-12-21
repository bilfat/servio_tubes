# SDD ledger — plan: docs/superpowers/plans/2026-12-17-unified-database.md
Ruling: Workspace tidak memiliki .git — gunakan ledger lokal dan perubahan langsung pada workspace — tidak tersedia rollback Git.
Task 1: guard unit test red lalu green; wrapper dan verifikasi konfigurasi efektif masih perlu dibuat.

Task 1: guard unit test lulus; runner konfigurasi dan schema uji baru dibuat.
Task 2: prefix, foreign key dan ledger terpisah lulus pada MariaDB.
Task 3: SQL mentah migrasi diperiksa dan disesuaikan. Inventaris 184 tabel aktual tersimpan di docs/superpowers/specs/2026-12-17-servio-table-map.md; matriks riwayat lengkap belum dibuat.
Task 4: konfigurasi prefix sepuluh layanan lulus pemeriksaan efektif.
Task 5: seluruh migrasi berhasil pada schema uji dan servio_db; pengulangan tidak memiliki pending.
Task 6: seed Identity dan Category, 57 tes terarah dan login sembilan peran berhasil. E2E seluruh fitur masih belum selesai.
Task 7: seluruh .env lokal dialihkan ke servio_db dan health diperiksa. Proses sementara dihentikan.
Task 8: 4 tes Midtrans dengan HTTP palsu dan probe sandbox berhasil. Transaksi sandbox end-to-end dan webhook asli belum diverifikasi.
Task 9: 437 berkas PHP lolos sintaks, 10 status migrasi lulus. Build frontend dan suite penuh belum dijalankan.
Ruling: Tes yang mereset tabel tidak boleh dijalankan pada schema gabungan bersama — gunakan reset schema uji baru per layanan — isolasi lebih lambat tetapi mencegah hilangnya tabel pengujian lain.

## Pembaruan 18 Desember 2026

Task 6: Lulus dalam cakupan lokal. Akun, kategori, definisi, produk demo dan penawaran jasa aktif berhasil diverifikasi. Seed melalui API dapat diulang. Login sembilan peran dan penolakan lintas organisasi lulus.

Task 7: Lulus. Konfigurasi, health, scheduler, Reverb, dan API lintas layanan diverifikasi. Referensi schema lama pada kode runtime dialihkan ke tabel berprefix di schema aktif.

Task 8: Sebagian. Pembuatan pembayaran Midtrans Sandbox nyata berhasil untuk barang dan jasa. Regresi Finance dan kedua Order serta matriks webhook HTTP palsu lulus. Webhook HTTPS nyata dan settlement belum diverifikasi.

Task 9: Suite terisolasi mencatat 769 tes, dua dilewati dan 16 berkas dikecualikan. Tes webhook tambahan 49 assertion lulus. Migrasi ulang menunjukkan nol pending, 184 tabel, build frontend dan lint PHP berhasil. Rincian dan risiko akses schema lama tercatat di docs/superpowers/reports/2026-12-18-unified-database-tasks-6-9.md.

## Pembaruan 19 Desember 2026

Task 8: Penyelesaian dua pembayaran VA BCA Midtrans Sandbox nyata berhasil melalui simulator resmi. Finance membaca status resmi via Get Status API dan mencatat PAID; Order Barang dan Order Jasa menerima event, memperbarui status, dan jurnal tetap seimbang setelah sinkronisasi diulang. Webhook HTTPS yang benar-benar dikirim Midtrans masih belum diuji karena localhost tidak tersedia sebagai endpoint publik. Rincian ada di docs/superpowers/reports/2026-12-19-sandbox-settlement-e2e.md.

Task 6/7: Verifikasi ulang login sembilan peran dan konfigurasi sepuluh layanan lulus pada database baru terisolasi port 3307. Instance XAMPP port 3306 terkunci oleh proses lain; database lama tidak digunakan pada uji ini. Pembacaan tabel lintas layanan langsung yang tersisa tercatat sebagai batas arsitektur.
