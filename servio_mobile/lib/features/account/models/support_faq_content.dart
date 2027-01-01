import 'account_feature_models.dart';

/// Static domain FAQ catalog aligned with web `frontend/src/app/(public)/faq/page.tsx`.
class SupportFaqCatalog {
  const SupportFaqCatalog._();

  static List<SupportFaqItem> createFaqItems() {
    return const <SupportFaqItem>[
      SupportFaqItem(
        id: 'faq-01',
        categoryCode: 'SERVICE',
        categoryLabel: 'Layanan',
        question: 'Bagaimana alur pemesanan teknisi resmi di SERVIO?',
        answer:
            'Pilih jasa sesuai keluhanmu, tentukan lokasi dan jadwal, lalu buat pesanan. Mitra jasa akan menugaskan teknisi dan seluruh proses pengerjaan bisa dipantau langsung di aplikasi.',
      ),
      SupportFaqItem(
        id: 'faq-02',
        categoryCode: 'SERVICE',
        categoryLabel: 'Layanan',
        question:
            'Apakah teknisi langsung mengerjakan perbaikan tanpa persetujuan biaya?',
        answer:
            'Tidak. Setelah pemeriksaan fisik di lokasi, teknisi wajib mengunggah temuan diagnosa dan rincian biaya penyesuaian jika ada. Pekerjaan tambahan hanya boleh dijalankan setelah Anda menyetujuinya secara resmi melalui aplikasi.',
      ),
      SupportFaqItem(
        id: 'faq-03',
        categoryCode: 'SERVICE',
        categoryLabel: 'Layanan',
        question:
            'Apakah saya bisa menjadwalkan ulang atau membatalkan pesanan jasa?',
        answer:
            'Kamu bisa membatalkan pesanan selama teknisi belum berangkat atau menanggapi usulan jadwal baru dari mitra jasa di halaman detail pesanan.',
      ),
      SupportFaqItem(
        id: 'faq-04',
        categoryCode: 'PARTS',
        categoryLabel: 'Produk',
        question:
            'Bagaimana cara memastikan produk cocok dengan perangkat saya?',
        answer:
            'Setiap produk menampilkan spesifikasi dan informasi kecocokan dari toko. Kamu juga bisa bertanya melalui Analisis AI atau chat langsung dengan toko sebelum memesan.',
      ),
      SupportFaqItem(
        id: 'faq-05',
        categoryCode: 'PARTS',
        categoryLabel: 'Produk',
        question:
            'Bagaimana jika lokasi pengiriman berada di luar radius toko?',
        answer:
            'Sistem menghitung jarak pengiriman antara alamatmu dan toko. Jika di luar jangkauan pengiriman toko, akan muncul pemberitahuan sebelum pembayaran sehingga kamu bisa memilih toko lain.',
      ),
      SupportFaqItem(
        id: 'faq-06',
        categoryCode: 'PARTS',
        categoryLabel: 'Produk',
        question:
            'Berapa lama batas konfirmasi penerimaan barang setelah diantar?',
        answer:
            'Setelah kurir mengunggah bukti penerimaan, kamu punya waktu 72 jam untuk memeriksa barang dan mengonfirmasi diterima atau mengajukan pengembalian jika rusak atau tidak sesuai.',
      ),
      SupportFaqItem(
        id: 'faq-07',
        categoryCode: 'PAYMENT',
        categoryLabel: 'Pembayaran',
        question: 'Apa saja metode pembayaran yang didukung di SERVIO?',
        answer:
            'SERVIO mendukung pembayaran melalui QRIS serta Virtual Account bank nasional (BCA, Mandiri, BRI, BNI, dan Permata) dengan verifikasi status otomatis.',
      ),
      SupportFaqItem(
        id: 'faq-08',
        categoryCode: 'PAYMENT',
        categoryLabel: 'Pembayaran',
        question: 'Untuk apa saldo S-Pay digunakan?',
        answer:
            'S-Pay khusus menyimpan saldo pengembalian dana dari pembatalan pesanan atau klaim garansi/pengembalian yang disetujui. Saldo hanya bisa dicairkan ke rekening bank terdaftar — tidak dapat diisi ulang atau dipakai membayar pesanan.',
      ),
      SupportFaqItem(
        id: 'faq-09',
        categoryCode: 'PAYMENT',
        categoryLabel: 'Pembayaran',
        question:
            'Berapa minimum dan proses pencairan dana S-Pay ke rekening bank?',
        answer:
            'Minimum pencairan dana adalah Rp50.000 ke rekening bank terverifikasi sesuai rincian biaya transfer yang ditampilkan sebelum konfirmasi.',
      ),
      SupportFaqItem(
        id: 'faq-10',
        categoryCode: 'WARRANTY',
        categoryLabel: 'Garansi',
        question: 'Berapa lama perlindungan garansi servis dan produk SERVIO?',
        answer:
            'Setiap pesanan yang memenuhi ketentuan mendapatkan sertifikat garansi digital resmi (umumnya 30 hingga 90 hari tergantung kategori layanan atau suku cadang) lengkap dengan barcode verifikasi di Pusat Garansi.',
      ),
      SupportFaqItem(
        id: 'faq-11',
        categoryCode: 'WARRANTY',
        categoryLabel: 'Garansi',
        question:
            'Bagaimana jika kerusakan yang sama muncul kembali selama masa garansi?',
        answer:
            'Buka menu Garansi Saya di Profil, pilih sertifikat terkait, lalu ajukan klaim perbaikan ulang atau solusi lain dengan melampirkan foto atau video bukti kendala.',
      ),
      SupportFaqItem(
        id: 'faq-12',
        categoryCode: 'PARTNERS',
        categoryLabel: 'Mitra',
        question: 'Mengapa saya diminta melengkapi NIK 16 digit pada profil?',
        answer:
            'Verifikasi NIK 16 digit membantu validasi identitas pemilik akun secara permanen untuk keamanan klaim garansi digital dan pencairan dana refund ke rekening bank atas nama Anda.',
      ),
    ];
  }
}
