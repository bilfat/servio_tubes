import 'worker_portal_models.dart';

/// Rule summary block used in [WorkerGuideScreen].
class WorkerSopRuleSummary {
  const WorkerSopRuleSummary({required this.title, required this.detail});

  final String title;
  final String detail;
}

/// Price adjustment step descriptor inside Tab 3 of [WorkerGuideScreen].
class WorkerPriceStepInfo {
  const WorkerPriceStepInfo({
    required this.stepNumber,
    required this.title,
    required this.subtitle,
  });

  final String stepNumber;
  final String title;
  final String subtitle;
}

/// Customer presence mode descriptor inside Tab 3 of [WorkerGuideScreen].
class WorkerPresenceModeInfo {
  const WorkerPresenceModeInfo({
    required this.title,
    required this.detail,
  });

  final String title;
  final String detail;
}

/// Sparepart procurement source descriptor inside Tab 3 of [WorkerGuideScreen].
class WorkerSparepartSourceInfo {
  const WorkerSparepartSourceInfo({
    required this.badge,
    required this.title,
    required this.summary,
  });

  final String badge;
  final String title;
  final String summary;
}

/// Post-service workflow card descriptor inside Tab 4 of [WorkerGuideScreen].
class WorkerPostServiceCardInfo {
  const WorkerPostServiceCardInfo({
    required this.title,
    required this.detail,
    required this.badge,
  });

  final String title;
  final String detail;
  final String badge;
}

/// Official Worker Operational Pocket Book matching web `worker/guide/page.tsx`.
class WorkerSopGuideContent {
  const WorkerSopGuideContent._();

  static const List<String> flowNodes = <String>[
    'Pelanggan (Booking)',
    'Mitra Provider (Terima)',
    'Service Order',
    'Penugasan Teknisi',
    '8 Langkah Eksekusi Lapangan',
    'Kirim Bukti Selesai',
    'Konfirmasi Pelanggan',
    'Uang Aman & Garansi',
  ];

  static const List<WorkerSopRuleSummary> operationalFieldRules =
      <WorkerSopRuleSummary>[
        WorkerSopRuleSummary(
          title: 'Fokus Eksekusi Lapangan & Kontrak Tunggal',
          detail:
              'Seluruh tindakan teknisi—mulai dari penerimaan tugas, diagnosa fisik, penyesuaian biaya, hingga serah terima bukti—berada di bawah satu kontrak resmi Service Order.',
        ),
        WorkerSopRuleSummary(
          title: 'Batasan Wewenang Pembayaran & Penyelesaian',
          detail:
              'Teknisi hanya melakukan pencatatan diagnosa dan mengajukan bukti pengerjaan. Persetujuan biaya tambahan wajib diberikan oleh Pelanggan, dan pelepasan pembayaran diproses otomatis setelah konfirmasi pelanggan.',
        ),
      ];

  static const List<WorkerSopStepModel> sopSteps = <WorkerSopStepModel>[
    WorkerSopStepModel(
      stepNumber: 1,
      title: 'Terima Penugasan & Pelajari Konteks',
      stageCode: 'ASSIGNED_TO_WORKER',
      purpose:
          'Mempelajari seluruh rincian Service Order sebelum berangkat agar persiapan peralatan, K3, dan estimasi waktu sesuai dengan keluhan pelanggan.',
      requiredContext:
          'ID Pesanan, Nama Layanan, Alamat & Pin Lokasi, Jadwal Kunjungan, Keluhan Awal, Foto Pelanggan, dan Catatan AI.',
      exampleContext: <String, String>{
        'Order ID': '#SRV-2026-0412',
        'Layanan': 'Cuci & Perawatan AC Split 1 PK',
        'Pelanggan': 'Ibu Nadia · Kebayoran Baru',
        'Jadwal': 'Hari ini · 09:00–11:00 WIB',
      },
      realExample:
          'Pelanggan melaporkan AC menetes dan kurang dingin; siapkan tangga, plastik cover cuci AC, manifold gauge, dan multimeter.',
      absoluteRule:
          'Wajib merespons penugasan (Terima / Tolak dengan alasan jelas) sebelum batas waktu penerimaan tugas berakhir.',
      specialSopRules: <String>[
        'Periksa kecocokan kategori layanan dan kebutuhan APD sebelum menekan Terima Tugas.',
        'Jangan menerima tugas jika jadwal bentrok atau peralatan utama sedang rusak.',
      ],
      actions: <String>[
        'Buka detail tugas dan cek foto/gejala keluhan pelanggan.',
        'Tekan "Terima Penugasan" bila siap menjalankan sesuai jadwal.',
      ],
      prohibitions: <String>[
        'Dilarang mengabaikan tugas masuk hingga melewati batas waktu.',
        'Dilarang meminta pelanggan membatalkan order di luar aplikasi.',
      ],
      dashboardActionLabel: 'Terima Penugasan',
      nextStepHint: 'Check-In Shift & Persiapan K3 (Langkah 2).',
      aftermath:
          'Status berubah menjadi Diterima Teknisi dan pelanggan menerima notifikasi teknisi ditugaskan.',
      expertTip:
          'Konfirmasi akses lokasi (parkir/izin masuk cluster) lewat chat resmi sebelum berangkat.',
    ),
    WorkerSopStepModel(
      stepNumber: 2,
      title: 'Check-In Shift & Kesiapan K3 / APD',
      stageCode: 'WORKER_ACCEPTED',
      purpose:
          'Memastikan kehadiran shift tercatat dengan GPS valid serta seluruh perlengkapan keselamatan kerja (K3/APD) dan alat ukur siap pakai.',
      requiredContext:
          'Checklist K3 lengkap (Helm/Goggles, Sarung Tangan Isolator, Multimeter terkalibrasi, Toolkit, Baterai Ponsel >= 40%).',
      exampleContext: <String, String>{
        'Absensi Shift': 'Check-In Harian 08:25 WIB',
        'Status Kehadiran': 'Tepat Waktu (On-Time)',
      },
      realExample:
          'Lakukan Check-In Shift di Dashboard sebelum jam mulai operasional lalu lengkapi 6 poin checklist K3.',
      absoluteRule:
          'Teknisi dilarang bekerja pada panel listrik atau ketinggian tanpa APD isolator yang memadai.',
      specialSopRules: <String>[
        'Aktifkan izin GPS lokasi di perangkat untuk keakuratan telemetri lapangan.',
      ],
      actions: <String>[
        'Tekan "Check-In Shift Sekarang" pada panel absensi Dashboard.',
        'Verifikasi kelengkapan 6 item K3 & alat kerja.',
      ],
      prohibitions: <String>[
        'Dilarang mengabaikan standar keselamatan kelistrikan dan ketinggian.',
      ],
      dashboardActionLabel: 'Check-In Shift Sekarang',
      nextStepHint: 'Mulai Perjalanan Menuju Lokasi (Langkah 3).',
      aftermath:
          'Rekap ketepatan waktu teknisi dan kesiapan lapangan tercatat pada sistem mitra.',
      expertTip:
          'Selalu bawa kain lap bersih dan plastik pelindung area kerja untuk menjaga kebersihan rumah pelanggan.',
    ),
    WorkerSopStepModel(
      stepNumber: 3,
      title: 'Perjalanan Menuju Lokasi (OTW)',
      stageCode: 'WORKER_ON_THE_WAY',
      purpose:
          'Mengirimkan status perjalanan real-time dan estimasi waktu tiba (ETA) ke pelanggan secara transparan.',
      requiredContext:
          'Izin GPS aktif, koordinat tujuan pelanggan, dan perkiraan waktu tempuh.',
      exampleContext: <String, String>{
        'Status': 'WORKER_ON_THE_WAY',
        'ETA Awal': '25 menit menuju Kebayoran Baru',
      },
      realExample:
          'Jika terjadi kemacetan > 10 menit, segera gunakan fitur Laporkan Keterlambatan agar pelanggan dan mitra terinformasi.',
      absoluteRule:
          'Dilarang menyalakan status Berangkat jika belum benar-benar menuju lokasi pelanggan.',
      specialSopRules: <String>[
        'Gunakan fitur Laporkan Keterlambatan bila estimasi tiba mundur agar pelanggan tetap tenang.',
      ],
      actions: <String>[
        'Tekan "Mulai Berangkat (OTW)" saat memulai perjalanan.',
        'Gunakan navigasi peta menuju titik alamat pelanggan.',
      ],
      prohibitions: <String>[
        'Dilarang berkendara sambil mengoperasikan aplikasi ponsel.',
      ],
      dashboardActionLabel: 'Mulai Berangkat',
      nextStepHint: 'Konfirmasi Tiba di Lokasi (Langkah 4).',
      aftermath:
          'Pelanggan dapat memantau posisi dan ETA kedatangan teknisi pada halaman pelacakan live.',
      expertTip:
          'Kirim pesan singkat sopan lewat chat aplikasi saat sudah mendekati area pelanggan.',
    ),
    WorkerSopStepModel(
      stepNumber: 4,
      title: 'Tiba di Lokasi & Verifikasi Awal',
      stageCode: 'WORKER_ARRIVED',
      purpose:
          'Mencatat kedatangan resmi di lokasi pelanggan, memperkenalkan diri dengan sopan, dan memeriksa kondisi akses unit.',
      requiredContext:
          'Konfirmasi kehadiran pemilik/penanggung jawab unit dan verifikasi unit sesuai deskripsi order.',
      exampleContext: <String, String>{
        'Status': 'WORKER_ARRIVED',
        'Verifikasi Unit': 'AC Split Daikin 1 PK · Kamar Utama',
      },
      realExample:
          'Tunjukkan kartu identitas aplikasi SERVIO dan minta izin menyalakan/mematikan unit untuk pemeriksaan awal.',
      absoluteRule:
          'Wajib menekan "Tiba di Lokasi" sebelum memulai pembongkaran atau diagnosa.',
      specialSopRules: <String>[
        'Foto kondisi awal area sekitar unit sebelum pengerjaan dimulai sebagai dokumentasi proteksi.',
      ],
      actions: <String>[
        'Tekan "Saya Sudah Tiba" di detail tugas.',
        'Perkenalkan diri dengan ramah dan verifikasi unit yang dikeluhkan.',
      ],
      prohibitions: <String>[
        'Dilarang memasuki ruangan pribadi tanpa pendampingan atau izin penghuni.',
      ],
      dashboardActionLabel: 'Tiba di Lokasi',
      nextStepHint: 'Mulai Diagnosa Fisik & Unggah Temuan (Langkah 5).',
      aftermath:
          'Waktu kedatangan tercatat resmi di timeline Service Order.',
      expertTip:
          'Pastikan kondisi fisik sekitar unit aman dari benda elektronik/furnitur yang rentan terkena air.',
    ),
    WorkerSopStepModel(
      stepNumber: 5,
      title: 'Diagnosa Fisik & Pengajuan Biaya',
      stageCode: 'IN_DIAGNOSIS',
      purpose:
          'Mengidentifikasi akar kerusakan secara objektif menggunakan alat ukur dan mengajukan rincian biaya resmi ke aplikasi.',
      requiredContext:
          'Temuan teknis, akar penyebab, foto bukti kerusakan/multitester, daftar pekerjaan & sparepart.',
      exampleContext: <String, String>{
        'Order': '#SRV-2026-0412 · Cuci & Cek AC',
        'Temuan': 'Kapasitor kompresor lemah (12 uF -> 4 uF)',
        'Usulan': 'Penggantian Kapasitor 25 uF + Tambah Freon R32',
      },
      realExample:
          'Jelaskan hasil pengukuran multimeter kepada pelanggan, lalu kirim formulir diagnosa lewat aplikasi.',
      absoluteRule:
          'Pelanggan adalah pemegang hak persetujuan tunggal untuk setiap penyesuaian biaya tambahan.',
      specialSopRules: <String>[
        'Dilarang keras membongkar atau mengganti komponen berbayar sebelum persetujuan resmi diterima.',
        'Jika pelanggan hadir di lokasi dan setuju langsung, gunakan alur Persetujuan Di Tempat sesuai aturan.',
      ],
      actions: <String>[
        'Tekan "Mulai Diagnosa", periksa unit menyeluruh, dan dokumentasikan bukti.',
        'Isi form Diagnosa & Rincian Biaya lalu kirim ke pelanggan.',
      ],
      prohibitions: <String>[
        'Dilarang menentukan harga secara lisan tanpa tercatat di aplikasi.',
        'Dilarang melakukan pekerjaan tambahan tanpa status persetujuan resmi.',
      ],
      dashboardActionLabel: 'Kirim Hasil Diagnosa',
      nextStepHint: 'Tunggu Persetujuan Pelanggan (Langkah 6).',
      aftermath:
          'Rincian biaya dan estimasi langsung tampil di aplikasi pelanggan untuk disetujui atau dinegosiasikan.',
      expertTip:
          'Gunakan bahasa sederhana saat menjelaskan fungsi sparepart rusak agar pelanggan paham manfaat perbaikannya.',
    ),
    WorkerSopStepModel(
      stepNumber: 6,
      title: 'Persetujuan Pelanggan & Pengadaan Sparepart',
      stageCode: 'WAITING_CUSTOMER_CONSENT',
      purpose:
          'Memastikan seluruh biaya tambahan disetujui pelanggan secara sah serta ketersediaan suku cadang resmi terverifikasi sebelum eksekusi.',
      requiredContext:
          'Status persetujuan biaya dari pelanggan dan sumber material (Bengkel / Toko Mitra / Milik Pelanggan).',
      exampleContext: <String, String>{
        'Sumber Material': 'Stok Bengkel Mitra (Provider-Owned)',
        'Status Approval': 'Disetujui Pelanggan',
      },
      realExample:
          'Jika sparepart wajib belum tersedia saat kunjungan pertama, tutup kunjungan resmi dan ajukan draf jadwal lanjutan Rp 0 biaya survei.',
      absoluteRule:
          'Jika suku cadang wajib belum tersedia/disetujui, pengerjaan WAJIB DITAHAN (MANDATORY_PART_BLOCKED).',
      specialSopRules: <String>[
        'Jika pelanggan menolak biaya perbaikan, tutup kunjungan sebagai diagnosa selesai tanpa memaksa tindakan fisik.',
      ],
      actions: <String>[
        'Pastikan status persetujuan berubah menjadi Disetujui.',
        'Verifikasi sumber dan kondisi fisik suku cadang sebelum dipasang.',
      ],
      prohibitions: <String>[
        'Dilarang menekan tombol persetujuan atas nama pelanggan tanpa kehadiran & konfirmasi langsung.',
      ],
      dashboardActionLabel: 'Verifikasi Persetujuan',
      nextStepHint: 'Eksekusi Pengerjaan Servis (Langkah 7).',
      aftermath:
          'Pesanan siap dikerjakan dengan kontrak biaya yang telah disepakati bersama.',
      expertTip:
          'Tunjukkan segel kemasan sparepart baru kepada pelanggan sebelum pemasangan.',
    ),
    WorkerSopStepModel(
      stepNumber: 7,
      title: 'Eksekusi Pengerjaan & Pengujian Fungsi',
      stageCode: 'IN_EXECUTION',
      purpose:
          'Melaksanakan perbaikan atau perawatan unit sesuai checklist SOP teknis, mencatat material terpasang, dan melakukan uji fungsi akhir.',
      requiredContext:
          'Checklist pengerjaan teknis, catatan komponen terpasang, serta hasil uji running (suhu, arus ampere, tekanan).',
      exampleContext: <String, String>{
        'Parameter Uji': 'Suhu output 12.8°C · Arus 3.1 A stabil',
      },
      realExample:
          'Setelah penggantian komponen selesai, nyalakan unit minimal 10 menit untuk memastikan tidak ada kebocoran atau bunyi abnormal.',
      absoluteRule:
          'Semua langkah SOP wajib dijalankan rapi dan material sisa bengkel wajib dicatat pengembaliannya.',
      specialSopRules: <String>[
        'Setiap suku cadang terpasang wajib dicatat serial/nama komponennya pada ringkasan kerja.',
        'Jika muncul kendala keselamatan mendadak, segera laporkan via fitur Lapor Kendala.',
      ],
      actions: <String>[
        'Tekan "Mulai Pengerjaan Servis" dan selesaikan perbaikan sesuai SOP.',
        'Lakukan running test unit dan bersihkan area kerja.',
      ],
      prohibitions: <String>[
        'Dilarang meninggalkan lokasi sebelum unit diuji coba dengan baik.',
      ],
      dashboardActionLabel: 'Mulai Pengerjaan Servis',
      nextStepHint: 'Unggah Bukti Before-After & Ajukan Selesai (Langkah 8).',
      aftermath:
          'Progres pengerjaan terekam transparan pada sistem monitoring penyedia jasa dan pelanggan.',
      expertTip:
          'Selalu bersihkan tetesan air atau debu di lantai sebelum mematikan alat kerja Anda.',
    ),
    WorkerSopStepModel(
      stepNumber: 8,
      title: 'Unggah Bukti Before-After & Ajukan Selesai',
      stageCode: 'PROOF_SUBMITTED',
      purpose:
          'Menyerahkan dokumentasi resmi hasil kerja Before & After, parameter teknis akhir, dan pengajuan penyelesaian servis.',
      requiredContext:
          'Foto Before, Foto After, parameter pengukuran akhir, dan catatan perawatan untuk pelanggan.',
      exampleContext: <String, String>{
        'Bukti Before': 'Evaporator kotor & kapasitor melemah',
        'Bukti After': 'Unit bersih · Suhu hembusan 12.6°C',
      },
      realExample:
          'Ambil foto unit sesudah pengerjaan yang jelas, isi ringkasan hasil uji, lalu kirim bukti ke sistem.',
      absoluteRule:
          'Teknisi hanya mengajukan bukti selesai (PROOF_SUBMITTED); konfirmasi akhir dilakukan pelanggan atau otomatis setelah batas waktu.',
      specialSopRules: <String>[
        'Dilarang menandatangani konfirmasi serah terima atas nama pelanggan sendiri.',
        'Dilarang mengunggah foto dari pekerjaan lain.',
      ],
      actions: <String>[
        'Tekan "Unggah Bukti Pengerjaan & SOP" dan lampirkan foto Before & After.',
        'Kirim pengajuan selesai dan beri edukasi perawatan ringan ke pelanggan.',
      ],
      prohibitions: <String>[
        'Dilarang menerima pembayaran tunai langsung yang seharusnya diproses melalui aplikasi.',
      ],
      dashboardActionLabel: 'Kirim Bukti & Ajukan Selesai',
      nextStepHint: 'Pembayaran Pelanggan, Tutup Kunjungan & Garansi Aktif.',
      aftermath:
          'Lembar kerja lapangan dikunci resmi dan sertifikat garansi siap diterbitkan setelah konfirmasi pelanggan.',
      expertTip:
          'Tunjukkan hasil pembacaan termometer/multitester kepada pelanggan sebelum berpamitan dengan sopan.',
    ),
  ];

  static const List<String> workerRights = <String>[
    'Melihat tugas yang ditugaskan & rincian Service Order lengkap.',
    'Melihat detail Pelanggan & keluhan unit sesuai izin privasi.',
    'Melihat rujukan awal persiapan dari Provider & sistem AI.',
    'Mengisi hasil diagnosa fisik di lokasi & mengunggah bukti alat ukur/foto.',
    'Mencatat kebutuhan pekerjaan tambahan & merekomendasikan suku cadang.',
    'Menggunakan material bengkel mitra atau toko rekanan yang sah & disetujui.',
    'Memperbarui status operasional yang sah (Berangkat, Tiba, Diagnosa, Kerjakan, Bukti).',
    'Menjalankan checklist teknis SOP servis di lapangan.',
    'Mengunggah bukti hasil pekerjaan Before & After.',
    'Mengajukan penyelesaian pekerjaan (Submit Proof).',
  ];

  static const List<String> workerProhibitions = <String>[
    'Mengubah global Category, Subcategory, atau Master Service Provider.',
    'Mengubah harga jasa atau total tagihan invoice secara sepihak.',
    'Menyetujui penyesuaian biaya (Price Adjustment) atas nama Pelanggan.',
    'Menganggap proposal usulan biaya otomatis disetujui tanpa konfirmasi resmi.',
    'Menyetujui atau memproses status pembayaran Pelanggan secara sepihak.',
    'Mengubah invoice Pelanggan atau invoice Merchant mitra.',
    'Mengubah Affiliate Fee, Reward Policy, atau Order Policy.',
    'Membatalkan pesanan sepihak hanya karena pelacakan GPS sedang nonaktif.',
    'Mengakses data pelacakan atau lembar kerja teknisi lain.',
    'Membuat Service Order untuk dirinya sendiri tanpa alur yang sah.',
  ];

  static const List<WorkerPriceStepInfo> priceAdjustmentFlowSteps =
      <WorkerPriceStepInfo>[
        WorkerPriceStepInfo(
          stepNumber: '1',
          title: 'Diagnosa Teknisi',
          subtitle: 'Temuan kerusakan & usulan rincian biaya',
        ),
        WorkerPriceStepInfo(
          stepNumber: '2',
          title: 'Review Provider',
          subtitle: 'Otorisasi jika melampaui batas kebijakan',
        ),
        WorkerPriceStepInfo(
          stepNumber: '3',
          title: 'Persetujuan Pelanggan',
          subtitle: 'Persetujuan di tempat atau via aplikasi',
        ),
        WorkerPriceStepInfo(
          stepNumber: '4',
          title: 'Lanjut Servis',
          subtitle: 'Pengerjaan dimulai dengan aman',
        ),
      ];

  static const List<WorkerPresenceModeInfo> presenceModes =
      <WorkerPresenceModeInfo>[
        WorkerPresenceModeInfo(
          title: 'Mode Pelanggan Ada di Tempat',
          detail:
              'Tunjukkan rincian temuan dan estimasi biaya tambahan di layar aplikasi. Pelanggan dapat memberikan persetujuan langsung di tempat sesuai prosedur.',
        ),
        WorkerPresenceModeInfo(
          title: 'Mode Pelanggan Tidak Hadir (Remote)',
          detail:
              'Sistem mengirimkan notifikasi persetujuan remote ke aplikasi Pelanggan. Teknisi wajib menunggu status disetujui sebelum melanjutkan eksekusi.',
        ),
      ];

  static const String serviceBlockingRuleTitle =
      'Aturan Penahanan Servis (Service Blocking Rule)';

  static const String serviceBlockingRuleBody =
      'Jika suku cadang bersifat WAJIB (Mandatory) dan belum tersedia atau belum disetujui pelanggan, pengerjaan servis WAJIB DITAHAN (MANDATORY_PART_BLOCKED). Teknisi dilarang memaksakan pengerjaan setengah jadi atau menandai servis selesai!';

  static const List<WorkerSparepartSourceInfo> sparepartSources =
      <WorkerSparepartSourceInfo>[
        WorkerSparepartSourceInfo(
          badge: 'Sumber 1',
          title: 'Provider-Owned Material',
          summary:
              'Material fisik resmi milik bengkel mitra yang dibawa teknisi. Dicatat pada lembar kerja dan ditagihkan transparan ke invoice jasa pelanggan.',
        ),
        WorkerSparepartSourceInfo(
          badge: 'Sumber 2',
          title: 'Toko Mitra Rekanan (Partner Store)',
          summary:
              'Teknisi merekomendasikan produk toko rekanan bergaransi terdekat. Pelanggan menyetujui pesanan barang untuk dikirim dengan kurir ke lokasi.',
        ),
        WorkerSparepartSourceInfo(
          badge: 'Sumber 3',
          title: 'Suku Cadang Pelanggan (Self-Purchase)',
          summary:
              'Pelanggan sudah memiliki suku cadang atau membelinya sendiri. Teknisi wajib memverifikasi kelayakan fisik dan kecocokan model sebelum dipasang.',
        ),
      ];

  static const List<WorkerPostServiceCardInfo> postServiceCards =
      <WorkerPostServiceCardInfo>[
        WorkerPostServiceCardInfo(
          title: '1. Konfirmasi Pelanggan & Verifikasi Mutu',
          detail:
              'Pelanggan memeriksa hasil pekerjaan melalui aplikasi, memberi rating, dan mengonfirmasi selesai (atau otomatis terkonfirmasi setelah batas waktu berakhir).',
          badge: 'Konfirmasi Pelanggan',
        ),
        WorkerPostServiceCardInfo(
          title: '2. Pembayaran & Pelepasan Dana',
          detail:
              'Dana pembayaran pelanggan diteruskan otomatis ke saldo pendapatan Provider dan bagi hasil Teknisi sesuai ketentuan. Teknisi tidak perlu menagih di luar sistem.',
          badge: 'Pembayaran Resmi',
        ),
        WorkerPostServiceCardInfo(
          title: '3. Penerbitan Sertifikat Garansi Resmi',
          detail:
              'Sertifikat garansi digital SERVIO aktif otomatis di aplikasi pelanggan untuk menjamin perbaikan ulang bebas biaya selama masa garansi berlaku.',
          badge: 'Garansi 30-90 Hari',
        ),
        WorkerPostServiceCardInfo(
          title: '4. Penanganan Komplain & Perbaikan Ulang',
          detail:
              'Jika timbul kendala hasil kerja, penanganan diproses resmi oleh tim Provider & dukungan SERVIO dengan merujuk bukti foto Before-After dan catatan SOP.',
          badge: 'Dukungan Resmi',
        ),
      ];
}
