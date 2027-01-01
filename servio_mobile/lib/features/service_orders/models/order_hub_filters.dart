import '../models/product_order_summary_model.dart';
import '../models/service_order_enums.dart';
import '../models/service_order_models.dart';

/// Top-level order domain toggle inside `OrdersHubTab` (`prompt.md` §3.2).
enum OrderHubDomain {
  all,
  service,
  product;

  String get labelId => switch (this) {
    all => 'Semua',
    service => 'Jasa',
    product => 'Produk',
  };
}

/// Single unified status filter for Pesanan Saya (`prompt.md` §3.2).
///
/// Note: `perluTindakan` is dynamic and can overlap with `berlangsung`. Never
/// sum overlapping buckets to show a fake total.
enum UnifiedOrderStatusFilter {
  all,
  needsAction,
  inProgress,
  completed,
  cancelled;

  String get labelId => switch (this) {
    all => 'Semua status',
    needsAction => 'Perlu tindakan',
    inProgress => 'Berlangsung',
    completed => 'Selesai',
    cancelled => 'Dibatalkan',
  };
}

/// Canonical 6 status tabs for `Pesanan Jasa` (`05B`) in `/orders` (`CUST-12`).
enum ServiceOrderHubTab {
  belumBayar,
  menungguJadwal,
  berlangsung,
  selesai,
  batal,
  penilaian;

  String get code => switch (this) {
    belumBayar => 'BELUM_BAYAR',
    menungguJadwal => 'MENUNGGU_JADWAL',
    berlangsung => 'BERLANGSUNG',
    selesai => 'SELESAI',
    batal => 'BATAL',
    penilaian => 'PENILAIAN',
  };

  String get labelId => switch (this) {
    belumBayar => 'Belum Bayar',
    menungguJadwal => 'Menunggu Jadwal',
    berlangsung => 'Berlangsung',
    selesai => 'Selesai',
    batal => 'Batal',
    penilaian => 'Penilaian',
  };

  static const List<ServiceOrderHubTab> visibleTabs = <ServiceOrderHubTab>[
    belumBayar,
    menungguJadwal,
    berlangsung,
    selesai,
    batal,
  ];

  bool matches(ServiceOrderModel order) => switch (this) {
    belumBayar =>
      order.mainStatus == ServiceOrderMainStatus.pendingPayment &&
          order.subStatus != ServiceOrderSubStatus.paymentOverdue,
    menungguJadwal => order.mainStatus == ServiceOrderMainStatus.scheduled,
    berlangsung => order.mainStatus == ServiceOrderMainStatus.inProgress,
    selesai => order.mainStatus == ServiceOrderMainStatus.completed,
    batal =>
      order.mainStatus == ServiceOrderMainStatus.cancelled ||
          order.subStatus == ServiceOrderSubStatus.paymentOverdue ||
          order.providerDecisionStatus.toUpperCase() == 'REJECTED',
    penilaian => order.mainStatus == ServiceOrderMainStatus.completed,
  };
}

/// Review status sub-filter shown when `Penilaian` tab is active (`CUST-12`).
enum OrderReviewSubFilter {
  all,
  unreviewed,
  reviewed;

  String get code => switch (this) {
    all => 'ALL',
    unreviewed => 'UNREVIEWED',
    reviewed => 'REVIEWED',
  };

  String get labelId => switch (this) {
    all => 'Semua',
    unreviewed => 'Belum Diulas',
    reviewed => 'Sudah Diulas',
  };

  bool matchesReviewed(bool isReviewed) => switch (this) {
    all => true,
    unreviewed => !isReviewed,
    reviewed => isReviewed,
  };
}

/// Visible status tabs for `Pesanan Barang` (excludes removed `Penilaian` tab).
const List<ProductOrderStatus> visibleProductOrderTabs = <ProductOrderStatus>[
  ProductOrderStatus.belumBayar,
  ProductOrderStatus.diproses,
  ProductOrderStatus.dikirim,
  ProductOrderStatus.tiba,
  ProductOrderStatus.selesai,
  ProductOrderStatus.batal,
];

/// Evaluates whether a [ProductOrderSummaryModel] belongs to [tab] (`CUST-12`).
bool matchesProductOrderTab(
  ProductOrderSummaryModel order,
  ProductOrderStatus tab,
) {
  if (tab == ProductOrderStatus.selesai ||
      tab == ProductOrderStatus.penilaian) {
    return order.status == ProductOrderStatus.selesai ||
        order.status == ProductOrderStatus.penilaian;
  }
  return order.status == tab;
}
