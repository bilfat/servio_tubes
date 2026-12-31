import '../../../features/after_sales/controllers/after_sales_controller.dart';
import '../../../features/after_sales/models/after_sales_models.dart';

/// Single canonical source for warranty counts displayed across Beranda, Profil,
/// and Garansi Saya — resolving the Stage 1 audit counter inconsistency (P0-1).
abstract final class CustomerWarrantyMetrics {
  /// Warranties currently active and eligible for claim (excludes expired,
  /// pending activation, and claimed cards).
  static List<WarrantyCardModel> activeWarranties(
    AfterSalesController? controller,
  ) => controller?.activeWarranties ?? const <WarrantyCardModel>[];

  static int activeCount(AfterSalesController? controller) =>
      activeWarranties(controller).length;

  /// Active claims/returns currently in progress (distinct from active warranties).
  static int activeClaimCount(AfterSalesController? controller) =>
      controller?.activeSubmissions.length ?? 0;

  /// Combined active protection count for top-level shortcuts (`aktif + klaim berjalan`).
  static int activeCountForCategory(
    AfterSalesController? controller,
    AfterSalesCategory category,
  ) {
    if (controller == null) return 0;
    return controller.activeWarranties
        .where((w) => w.category == category)
        .length;
  }

  /// Active claims needing customer attention.
  static int needsActionCount(AfterSalesController? controller) =>
      controller?.needsActionCount ?? 0;
}
