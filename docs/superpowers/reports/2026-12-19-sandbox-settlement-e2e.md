# Verifikasi pembayaran dan database terisolasi — 19 Desember 2026

## Lingkungan

- Database baru `servio_e2e_20261218_3434d609` dibuat pada MariaDB lokal terisolasi, port 3307, dengan data directory `scratch/isolated-mariadb/data`. Tidak ada database layanan lama yang dipakai atau dimigrasikan.
- MySQL bawaan XAMPP di port 3306 tidak dapat dimulai karena `ibdata1` dikunci proses lain yang tidak dapat diidentifikasi lewat lingkungan kerja ini. Karena itu, uji nyata dijalankan pada instance terisolasi dari binary MariaDB XAMPP.
- Sepuluh layanan bermigrasi pada schema yang sama dengan prefix tabel masing-masing; 184 tabel tersedia. Identity, Category, Service, dan kebijakan biaya nol lokal Finance di-seed untuk data sintetis. Kebijakan biaya nol ini hanya untuk pengujian sandbox lokal.

## Alur yang berhasil

1. Sembilan peran login dan context berhasil; akses lintas layanan dan peran organisasi asing ditolak.
2. Merchant membuat produk aktif; pelanggan membuat checkout barang dan payment intent VA BCA.
3. Provider memiliki penawaran jasa aktif; pelanggan membuat booking diagnosis jasa dan payment intent VA BCA.
4. Kedua VA dibayar melalui simulator resmi Midtrans Sandbox. Status Finance disinkronkan melalui Get Status API Midtrans, bukan status palsu atau manipulasi DB.
5. Pembayaran barang `PAID`, checkout `PAID_CONFIRMED`, proyeksi pembayaran order `PAID`, dan order `CONFIRMED`.
6. Pembayaran diagnosis jasa `PAID`, kewajiban diagnosis `PAID`, dan order `PAID_WAITING_DISPATCH`.
7. Setiap payment intent menghasilkan tepat satu jurnal dan satu outbox event `PUBLISHED`. Debit dan kredit seimbang: barang Rp114.440 per sisi, jasa Rp54.440 per sisi. Sinkronisasi status ulang tidak membuat jurnal atau event ganda.
8. Pemeriksaan konfigurasi untuk sepuluh layanan lulus setelah settlement.

Artefak transaksi ada di `scratch/e2e-logs/latest-sandbox-payment.json`; ringkasan tanpa data profil pelanggan ada di `scratch/e2e-logs/latest-sandbox-settlement.json`. Skrip verifikasi ulang: `node scripts/settle-sandbox-e2e.mjs --e2e` dengan layanan dan MariaDB terisolasi berjalan.

## Batas verifikasi yang masih ada

- Webhook Midtrans yang benar-benar dikirim ke backend lokal belum diuji, sebab localhost tidak dapat dijangkau Midtrans dan belum ada endpoint HTTPS publik. Jalur tanda tangan, event berulang, dan beberapa status kegagalan sudah diuji sebelumnya dengan HTTP palsu. Pembayaran sukses nyata pada laporan ini memakai Get Status API resmi.
- Pengujian ini membuktikan alur checkout dan pembayaran inti, bukan seluruh cabang fitur setiap peran. Suite sebelumnya menjalankan 769 tes dengan 16 berkas dikecualikan karena kebutuhan koneksi live atau concurrency. Hasilnya tidak boleh dibaca sebagai jaminan semua alur produksi.
- Beberapa jalur lama masih membaca tabel lintas layanan secara langsung melalui `UnifiedTables`. Pembayaran dan propagasi status inti memakai API/event. Pembacaan langsung yang tersisa perlu refaktor kontrak API terpisah agar seluruh komunikasi lintas layanan murni melalui API.
- Database `servio_db` pada instance XAMPP port 3306 belum menjadi target verifikasi ini karena instance tersebut terkunci. Data uji baru tersimpan hanya di schema terisolasi port 3307.
