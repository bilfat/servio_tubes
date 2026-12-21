# Verifikasi database terpadu SERVIO
Tanggal 17 Desember 2026

## Hasil
- servio_db lokal berisi 184 tabel dengan sepuluh prefix layanan.
- Migrasi seluruh layanan berhasil dan pengulangan migrasi tidak memiliki pending.
- Konfigurasi efektif sepuluh layanan menunjuk ke servio_db, dengan prefix masing-masing.
- API S2S, port, dan payload dipertahankan. Tidak ada pemindahan data dari database lama.
- Seed Identity dan Category dijalankan pada database baru. Seed Identity membuat akun demo lokal dengan kredensial bawaan seeder, sehingga jangan gunakan konfigurasi ini untuk produksi.
- Pemeriksaan sintaks 437 berkas PHP config, migrasi dan tes lulus.
- Guard koneksi lulus. Tes terarah terisolasi lulus 57 tes dan 303 assertion pada sepuluh layanan. Log berada di scratch/unified-logs.
- Health sepuluh layanan diperiksa melalui proses sementara. Login sembilan akun demo berhasil setelah menggunakan rute dan password yang sesuai seeder. Proses sementara telah dihentikan.
- Probe Finance ke Midtrans Core API Sandbox melaporkan koneksi berhasil. Mock pembayaran dinonaktifkan pada konfigurasi lokal Finance.

## Perubahan penting
- Prefix koneksi database ditambahkan di tiap layanan. prefix_indexes dinonaktifkan saat prefix dipakai untuk menghindari panjang nama indeks otomatis berlebih.
- SQL mentah migrasi yang terkait disesuaikan dengan prefix, termasuk trigger dan ALTER TABLE.
- Migrasi Category menambahkan icon_name yang dibutuhkan model dan terbukti hilang saat tes.
- Guard runner membatasi koneksi pada database baru. Tes yang mereset tabel dijalankan secara terisolasi pada schema uji baru, satu layanan setiap kali.
- Default database pengujian lama dinonaktifkan dalam .env.testing dan phpunit.xml. Gunakan scripts/test-servio-isolated.ps1 untuk tes terarah. Skrip ini mereset hanya schema uji bernama eksplisit yang dibuat pada sesi ini.

## Batas verifikasi
Suite lengkap dan seluruh alur UI/E2E belum dijalankan. Frontend belum dibangun karena manifest root tidak ditemukan. Probe sandbox dan tes HTTP palsu berhasil, tetapi pembayaran nyata end-to-end untuk barang dan jasa serta pengiriman webhook Midtrans belum dibuktikan. Dibutuhkan katalog uji, order baru, dan URL webhook HTTPS yang dapat dijangkau. Data katalog lama sengaja tidak digunakan.

## Pemulihan
Database lama tidak digunakan. Jika ada masalah, hentikan layanan baru, perbaiki konfigurasi atau skema pada schema baru, lalu ulangi tes terisolasi. Penggunaan database lama memerlukan izin terpisah.

## Peninjauan akhir
Reviewer menemukan runner tes langsung berisiko mereset tabel bersama. Runner kini menolak pemanggilan langsung dan hanya dipanggil oleh isolator per layanan. Penolakan langsung dan pengulangan sepuluh kelompok tes berhasil. Tes lain yang memuat nama database lama secara hardcoded perlu diaudit sebelum suite lengkap dijalankan.
