/// Models for worker/technician ratings & reviews returned by `GET /after-sales/worker/reviews`.
class WorkerReviewSummary {
  const WorkerReviewSummary({
    required this.averageRating,
    required this.totalReviews,
    required this.ratingDistribution,
  });

  const WorkerReviewSummary.empty()
      : averageRating = 0.0,
        totalReviews = 0,
        ratingDistribution = const <int, int>{1: 0, 2: 0, 3: 0, 4: 0, 5: 0};

  final double averageRating;
  final int totalReviews;
  final Map<int, int> ratingDistribution;

  factory WorkerReviewSummary.fromJson(Map<String, dynamic> json) {
    final rawAvg = json['average_rating'];
    final avg = rawAvg is num
        ? rawAvg.toDouble()
        : double.tryParse(rawAvg?.toString() ?? '') ?? 0.0;
    final rawTotal = json['total_reviews'];
    final total = rawTotal is num
        ? rawTotal.toInt()
        : int.tryParse(rawTotal?.toString() ?? '') ?? 0;
    final rawDist = json['rating_distribution'];
    final dist = <int, int>{1: 0, 2: 0, 3: 0, 4: 0, 5: 0};
    if (rawDist is Map) {
      for (var s = 1; s <= 5; s++) {
        final v = rawDist['$s'] ?? rawDist[s];
        dist[s] = v is num ? v.toInt() : int.tryParse(v?.toString() ?? '') ?? 0;
      }
    }
    return WorkerReviewSummary(
      averageRating: avg,
      totalReviews: total,
      ratingDistribution: dist,
    );
  }
}

class WorkerCustomerReviewItem {
  const WorkerCustomerReviewItem({
    required this.id,
    required this.sourceOrderId,
    this.orderNo,
    this.serviceTitle,
    required this.customerDisplayName,
    required this.rating,
    this.text,
    this.submittedAt,
    this.orderedAt,
    this.replyText,
    this.repliedAt,
  });

  final String id;
  final String sourceOrderId;
  final String? orderNo;
  final String? serviceTitle;
  final String customerDisplayName;
  final int rating;
  final String? text;
  final DateTime? submittedAt;
  final DateTime? orderedAt;
  final String? replyText;
  final DateTime? repliedAt;

  String get formattedDateLabel {
    final dt = submittedAt ?? orderedAt;
    if (dt == null) return '-';
    final local = dt.toLocal();
    const days = <String>[
      'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu',
    ];
    const months = <String>[
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
    ];
    final dayName = days[(local.weekday - 1).clamp(0, 6)];
    final m = months[(local.month - 1).clamp(0, 11)];
    final hh = local.hour.toString().padLeft(2, '0');
    final mm = local.minute.toString().padLeft(2, '0');
    return '$dayName, ${local.day} $m ${local.year} · $hh:$mm';
  }

  factory WorkerCustomerReviewItem.fromJson(Map<String, dynamic> json) {
    final replyRaw = json['reply'];
    final replyMap = replyRaw is Map ? Map<String, dynamic>.from(replyRaw) : null;
    DateTime? parseDt(dynamic v) =>
        v != null && v.toString().trim().isNotEmpty
            ? DateTime.tryParse(v.toString().trim())
            : null;
    final rawRating = json['rating'];
    final parsedRating = rawRating is num
        ? rawRating.toInt()
        : int.tryParse(rawRating?.toString() ?? '') ?? 0;

    return WorkerCustomerReviewItem(
      id: (json['id'] ?? '').toString(),
      sourceOrderId: (json['source_order_id'] ?? '').toString(),
      orderNo: json['order_no']?.toString(),
      serviceTitle: json['service_title']?.toString(),
      customerDisplayName:
          (json['customer_display_name'] ?? 'Pelanggan').toString(),
      rating: parsedRating.clamp(0, 5),
      text: json['text']?.toString(),
      submittedAt: parseDt(json['submitted_at']),
      orderedAt: parseDt(json['ordered_at']),
      replyText: replyMap?['text']?.toString(),
      repliedAt: parseDt(replyMap?['replied_at']),
    );
  }
}

class WorkerReviewsPayload {
  const WorkerReviewsPayload({
    required this.summary,
    required this.reviews,
  });

  final WorkerReviewSummary summary;
  final List<WorkerCustomerReviewItem> reviews;
}
