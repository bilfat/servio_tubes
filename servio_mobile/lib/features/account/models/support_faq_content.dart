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
            'Pilih layanan yang sesuai dengan keluhan perangkat Anda, tentukan lokasi dan jadwal kunjungan, lalu lakukan booking. Mitra penyedia jasa akan menugaskan teknisi bersertifikat dan seluruh progres pengerjaan dapat dipantau melalui aplikasi.',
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
        question: 'Apakah saya bisa menjadwalkan ulang atau membatalkan booking?',
        answer:
            'Anda dapat membatalkan pesanan selama teknisi belum berangkat (status sebelum OTW) atau merespons usulan jadwal ulang dari penyedia jasa langsung di halaman detail pesanan.',
      ),
      SupportFaqItem(
        id: 'faq-04',
        categoryCode: 'PARTS',
        categoryLabel: 'Sparepart',
        question:
            'Bagaimana cara memastikan sparepart cocok dengan perangkat saya?',
        answer:
            'Setiap produk di SERVIO menampilkan spesifikasi lengkap, kompatibilitas model, serta dukungan konsultasi melalui Smart Discovery AI atau chat langsung dengan toko merchant sebelum checkout.',
      ),
      SupportFaqItem(
        id: 'faq-05',
        categoryCode: 'PARTS',
        categoryLabel: 'Sparepart',
        question: 'Bagaimana jika lokasi pengiriman berada di luar radius toko?',
        answer:
            'Sistem secara otomatis menghitung jarak pengiriman antar alamat Anda dan merchant. Jika berada di luar jangkauan pengiriman lokal toko, sistem akan memberi peringatan sebelum checkout sehingga Anda bisa memilih merchant terdekat.',
      ),
      SupportFaqItem(
        id: 'faq-06',
        categoryCode: 'PARTS',
        categoryLabel: 'Sparepart',
        question:
            'Berapa lama batas konfirmasi penerimaan barang setelah diantar?',
        answer:
            'Setelah kurir mengunggah bukti pengiriman (POD), Anda memiliki waktu 48 jam untuk memeriksa kondisi barang dan mengonfirmasi penerimaan atau mengajukan retur jika barang rusak/tidak sesuai.',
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
        question: 'Untuk apa saldo Dompet S-Pay digunakan?',
        answer:
            'Dompet S-Pay berfungsi sebagai dompet pengembalian dana (refund) resmi atas pembatalan pesanan atau penyelesaian klaim retur/garansi. Saldo S-Pay tersedia dapat dicairkan langsung ke rekening bank terdaftar Anda.',
      ),
      SupportFaqItem(
        id: 'faq-09',
        categoryCode: 'PAYMENT',
        categoryLabel: 'Pembayaran',
        question:
            'Berapa minimum dan proses pencairan dana S-Pay ke rekening bank?',
        answer:
            'Minimum pencairan dana adalah Rp 50.000 ke rekening bank terverifikasi melalui jalur BI-FAST sesuai rincian biaya transfer yang ditampilkan sebelum konfirmasi penarikan.',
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
            'Buka menu Pusat Garansi di profil Anda, pilih sertifikat terkait, lalu ajukan klaim perbaikan ulang (rework) atau solusi garansi dengan melampirkan foto/video bukti kendala.',
      ),
      SupportFaqItem(
        id: 'faq-12',
        categoryCode: 'PARTNERS',
        categoryLabel: 'Mitra',
        question:
            'Mengapa saya diminta melengkapi NIK 16 digit pada profil?',
        answer:
            'Verifikasi NIK 16 digit membantu validasi identitas pemilik akun secara permanen untuk keamanan klaim garansi digital dan pencairan dana refund ke rekening bank atas nama Anda.',
      ),
    ];
  }
}
