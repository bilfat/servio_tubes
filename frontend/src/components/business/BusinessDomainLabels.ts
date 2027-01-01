/**
 * Centralized Indonesian business labels, phase mappings, and formatters
 * for Merchant & Service Provider workspaces.
 * Never alters backend enums or transaction states — presentation layer only.
 */

export type SemanticTone = "success" | "warning" | "error" | "info" | "neutral";

export interface LabelMeta {
  label: string;
  tone: SemanticTone;
  description?: string;
}

const ROLE_LABELS: Record<string, string> = {
  CUSTOMER: "Pelanggan",
  MERCHANT: "Pengelola Toko",
  SERVICE_PROVIDER: "Pengelola Bengkel",
  WORKER_TECHNICIAN: "Teknisi",
  SUPPLIER: "Supplier B2B",
  ADMIN_OPERATIONS: "Admin Operasional",
  FINANCE_PAYMENT_OPS: "Tim Keuangan",
  CUSTOMER_SUPPORT: "Layanan Bantuan",
  CEO_PRODUCT_OWNER: "Eksekutif",
  STAFF: "Staf",
};

export function formatRoleLabel(role?: string | null): string {
  if (!role) return "Pengguna";
  const key = role.toUpperCase().trim();
  return ROLE_LABELS[key] || "Pengguna";
}

// ---------------------------------------------------------------------------
// FORMATTING HELPERS (Consistent Indonesian locale across both workspaces)
// ---------------------------------------------------------------------------

export function formatIdr(amount?: number | null): string {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
    return "Belum tersedia";
  }
  return `Rp ${Math.round(Number(amount)).toLocaleString("id-ID")}`;
}

export function formatRatingText(rating?: number | null, reviewCount?: number | null): string {
  const count = Number(reviewCount ?? 0);
  const val = Number(rating ?? 0);
  if (!Number.isFinite(count) || count <= 0 || !Number.isFinite(val) || val <= 0) {
    return "Belum ada penilaian";
  }
  return `${val.toFixed(1)} / 5,0`;
}

export function formatDateIndo(value?: string | null): string {
  if (!value) return "Belum dijadwalkan";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

export function formatDateTimeIndoWib(value?: string | null): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return (
    d.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }) + " WIB"
  );
}

export function formatTimeWib(value?: string | null): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return (
    d.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }) + " WIB"
  );
}

// ---------------------------------------------------------------------------
// MERCHANT ORDER & DELIVERY LABELS
// ---------------------------------------------------------------------------

const MERCHANT_ORDER_STATUS_MAP: Record<string, LabelMeta> = {
  CREATED: { label: "Menunggu Pembayaran", tone: "warning" },
  PAYMENT_PENDING: { label: "Menunggu Pembayaran", tone: "warning" },
  CONFIRMED: { label: "Pesanan Masuk", tone: "info" },
  PROCESSING: { label: "Diproses / Dikemas", tone: "info" },
  PACKED: { label: "Siap Dikirim", tone: "info" },
  DELIVERING: { label: "Dalam Pengiriman", tone: "info" },
  DELIVERED: { label: "Tiba di Tujuan", tone: "success" },
  COMPLETED: { label: "Selesai", tone: "success" },
  CANCELLED: { label: "Dibatalkan", tone: "error" },
};

export function getMerchantOrderStatusMeta(status?: string | null): LabelMeta {
  const key = (status || "").toUpperCase().trim();
  return MERCHANT_ORDER_STATUS_MAP[key] || { label: "Status belum dikenali", tone: "neutral" };
}

const PAYMENT_STATUS_MAP: Record<string, LabelMeta> = {
  PAID: { label: "Sudah Dibayar", tone: "success" },
  SETTLED: { label: "Lunas", tone: "success" },
  UNPAID: { label: "Belum Dibayar", tone: "warning" },
  PENDING: { label: "Menunggu Pembayaran", tone: "warning" },
  INVOICE_PENDING: { label: "Menunggu Pembayaran", tone: "warning" },
  UNBILLED: { label: "Belum Ditagihkan", tone: "neutral" },
  OVERDUE: { label: "Melewati Batas Waktu", tone: "error" },
  EXPIRED: { label: "Kedaluwarsa", tone: "error" },
  FAILED: { label: "Gagal", tone: "error" },
  CANCELLED: { label: "Dibatalkan", tone: "neutral" },
  REFUNDED: { label: "Dana Dikembalikan", tone: "info" },
  PARTIALLY_REFUNDED: { label: "Sebagian Dikembalikan", tone: "info" },
};

export function getPaymentStatusMeta(status?: string | null): LabelMeta {
  const key = (status || "").toUpperCase().trim();
  return PAYMENT_STATUS_MAP[key] || { label: "Status belum dikenali", tone: "neutral" };
}

const DELIVERY_STATUS_MAP: Record<string, LabelMeta> = {
  PENDING: { label: "Belum Diatur", tone: "neutral" },
  COURIER_ASSIGNED: { label: "Kurir Ditetapkan", tone: "info" },
  DISPATCHED: { label: "Sudah Diserahkan ke Kurir", tone: "info" },
  IN_TRANSIT: { label: "Sedang Dikirim", tone: "info" },
  DELIVERED: { label: "Tiba di Tujuan", tone: "success" },
  FAILED: { label: "Pengiriman Gagal", tone: "error" },
};

export function getDeliveryStatusMeta(status?: string | null): LabelMeta {
  const key = (status || "").toUpperCase().trim();
  return DELIVERY_STATUS_MAP[key] || { label: "Status pengiriman belum dikenali", tone: "neutral" };
}

export function formatCourierMethod(method?: string | null): string {
  const key = (method || "").toUpperCase().trim();
  if (key === "KURIR_TOKO") return "Kurir Toko";
  if (key === "GOSEND") return "Kurir Instan (GoSend)";
  if (key === "EXTERNAL_COURIER") return "Ekspedisi Pihak Ketiga";
  return "Belum dipilih";
}

// ---------------------------------------------------------------------------
// SERVICE PROVIDER 5 VISUAL PHASES (Presentation Layer over 14 Internal Steps)
// ---------------------------------------------------------------------------

export interface ServiceVisualPhase {
  index: number;
  title: string;
  shortTitle: string;
  stageIndices: number[]; // 0-indexed into LIFECYCLE_STAGES (14 steps)
  stepNumbers: string;
}

export const SERVICE_LIFECYCLE_PHASES: ServiceVisualPhase[] = [
  {
    index: 0,
    title: "Pemesanan",
    shortTitle: "Pemesanan",
    stageIndices: [0, 1],
    stepNumbers: "Tahap 1–2",
  },
  {
    index: 1,
    title: "Penugasan & Jadwal",
    shortTitle: "Penugasan",
    stageIndices: [2, 3, 4],
    stepNumbers: "Tahap 3–5",
  },
  {
    index: 2,
    title: "Diagnosis & Persetujuan",
    shortTitle: "Diagnosis & Setuju",
    stageIndices: [5, 6, 7, 8],
    stepNumbers: "Tahap 6–9",
  },
  {
    index: 3,
    title: "Pengerjaan",
    shortTitle: "Pengerjaan",
    stageIndices: [9, 10],
    stepNumbers: "Tahap 10–11",
  },
  {
    index: 4,
    title: "Pembayaran",
    shortTitle: "Pembayaran",
    stageIndices: [11],
    stepNumbers: "Tahap 12",
  },
  {
    index: 5,
    title: "Selesai & Garansi",
    shortTitle: "Selesai",
    stageIndices: [12, 13],
    stepNumbers: "Tahap 13–14",
  },
];

export const SERVICE_FIVE_PHASES = SERVICE_LIFECYCLE_PHASES;

export function resolvePhaseIndexFromStage(stageIndex: number): number {
  const found = SERVICE_LIFECYCLE_PHASES.find((phase) => phase.stageIndices.includes(stageIndex));
  return found ? found.index : 0;
}

export function formatObligationPurpose(purpose?: string | null): string {
  const key = (purpose || "").toUpperCase().trim();
  if (key === "DIAGNOSIS") return "Biaya Survei & Diagnosis";
  if (key === "SERVICE_EXECUTION") return "Biaya Pengerjaan Servis";
  return "Tagihan Layanan";
}

export function formatWorkerAssignmentStatus(status?: string | null): LabelMeta {
  const key = (status || "").toUpperCase().trim();
  if (key === "ASSIGNED" || key === "PENDING") return { label: "Menunggu Respons Teknisi", tone: "warning" };
  if (key === "ACCEPTED") return { label: "Diterima Teknisi", tone: "success" };
  if (key === "REJECTED") return { label: "Ditolak Teknisi", tone: "error" };
  if (key === "EXPIRED") return { label: "Batas Respons Berakhir", tone: "error" };
  if (key === "CANCELLED") return { label: "Penugasan Dibatalkan", tone: "neutral" };
  return { label: "Belum Ditugaskan", tone: "neutral" };
}

export function formatAfterSalesStatusLabel(status?: string | null): LabelMeta {
  const key = (status || "").toUpperCase().trim();
  switch (key) {
    case "SUBMITTED":
    case "OPEN":
    case "PENDING":
    case "WAITING_PROVIDER":
    case "AWAITING_DECISION":
      return { label: "Perlu Ditinjau", tone: "warning" };
    case "UNDER_REVIEW":
      return { label: "Sedang Ditinjau", tone: "warning" };
    case "AWAITING_RETURN":
      return { label: "Menunggu Barang Kembali", tone: "info" };
    case "IN_RESOLUTION":
    case "PROCESSING":
      return { label: "Sedang Ditangani", tone: "info" };
    case "APPROVED":
      return { label: "Disetujui", tone: "success" };
    case "COMPLETED":
    case "RESOLVED":
    case "CLOSED":
      return { label: "Selesai", tone: "success" };
    case "REJECTED":
      return { label: "Ditolak", tone: "error" };
    case "CANCELLED":
      return { label: "Dibatalkan", tone: "neutral" };
    default:
      return { label: "Status belum dikenali", tone: "neutral" };
  }
}

export function formatReasonCodeLabel(code?: string | null): string {
  const key = (code || "").toUpperCase().trim();
  const map: Record<string, string> = {
    ISSUE_RECURRED: "Kendala Muncul Kembali",
    PRODUCT_DEFECT: "Produk Cacat",
    WRONG_ITEM: "Barang Tidak Sesuai",
    DAMAGED_IN_TRANSIT: "Rusak Saat Pengiriman",
    INCOMPLETE_ITEM: "Barang Tidak Lengkap",
    WORKMANSHIP_ISSUE: "Hasil Pengerjaan Kurang Sesuai",
    OUT_OF_STOCK: "Stok Tidak Tersedia",
    PROVIDER_UNABLE: "Jadwal / Kapasitas Tidak Tersedia",
    CUSTOMER_CHANGED_MIND: "Pembeli Berubah Pikiran",
    BUYER_REQUEST: "Permintaan Pembeli",
    PAYMENT_TIMEOUT: "Batas Pembayaran Berakhir",
  };
  return map[key] || (code ? code.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()) : "-");
}

export function formatStoreOperationalStatus(status?: string | null): LabelMeta {
  switch (status) {
    case "ONLINE_ACCEPTING":
      return { label: "Buka, Menerima Pesanan", tone: "success" };
    case "BUSY_DELAYED":
      return { label: "Sibuk, Antrean Padat", tone: "warning" };
    case "TEMPORARY_CLOSED":
      return { label: "Tutup Sementara", tone: "error" };
    default:
      return { label: "Status belum diketahui", tone: "neutral" };
  }
}

export function formatStockMovementReason(reason?: string | null): LabelMeta {
  const key = (reason || "").toUpperCase().trim();
  const map: Record<string, LabelMeta> = {
    STOCK_IN_BATCH: { label: "Stok Masuk Batch", tone: "success" },
    INITIAL_STOCK: { label: "Stok Awal", tone: "info" },
    RESERVED_FOR_ORDER: { label: "Terpakai Pesanan (FIFO)", tone: "info" },
    RELEASE_RESERVED_ORDER: { label: "Pengembalian Pesanan Batal", tone: "info" },
    DAMAGED: { label: "Barang Rusak", tone: "error" },
    EXPIRED: { label: "Kedaluwarsa", tone: "error" },
    STOCK_OPNAME_LOSS: { label: "Selisih Hitung Kurang", tone: "warning" },
    STOCK_OPNAME_GAIN: { label: "Selisih Hitung Tambah", tone: "success" },
    SUPPLIER_RETURN: { label: "Retur ke Pemasok", tone: "warning" },
  };
  return map[key] || { label: "Mutasi Stok", tone: "neutral" };
}

// ---------------------------------------------------------------------------
// FINANCE / WITHDRAWAL / HELD FUND HUMAN-READABLE LABELS (V2)
// ---------------------------------------------------------------------------

export function formatHeldFundStatusMeta(status?: string | null): LabelMeta {
  const key = (status || "").toUpperCase().trim();
  if (key === "HELD") return { label: "Masih tertahan", tone: "warning" };
  if (key === "RELEASED" || key === "RELEASED_TO_SPAY") return { label: "Sudah dilepas", tone: "success" };
  if (key === "DISPUTED") return { label: "Dalam peninjauan", tone: "error" };
  return { label: "Status belum dapat ditampilkan", tone: "neutral" };
}

export function formatWithdrawalStatusMeta(status?: string | null): LabelMeta {
  const key = (status || "").toUpperCase().trim();
  if (key === "SUCCEEDED" || key === "COMPLETED" || key === "PAID") {
    return { label: "Berhasil ditransfer", tone: "success" };
  }
  if (key === "APPROVED") return { label: "Disetujui, menunggu transfer", tone: "info" };
  if (key === "PROCESSING") return { label: "Sedang diproses", tone: "info" };
  if (key === "REQUESTED" || key === "PENDING") return { label: "Menunggu pencairan", tone: "warning" };
  if (key === "FAILED") return { label: "Gagal ditransfer", tone: "error" };
  if (key === "REJECTED") return { label: "Ditolak", tone: "error" };
  return { label: "Status belum dapat ditampilkan", tone: "neutral" };
}

export function formatBankVerificationMeta(status?: string | null): LabelMeta {
  const key = (status || "").toUpperCase().trim();
  if (key === "VERIFIED") return { label: "Terverifikasi", tone: "success" };
  if (key === "REJECTED") return { label: "Perlu diperbaiki", tone: "error" };
  if (key === "PENDING" || key === "PENDING_VERIFICATION") {
    return { label: "Menunggu verifikasi", tone: "warning" };
  }
  return { label: "Status belum dapat ditampilkan", tone: "neutral" };
}

export function formatMovementTypeLabel(type?: string | null, fallbackDesc?: string | null): string {
  const key = (type || "").toUpperCase().trim();
  const map: Record<string, string> = {
    MERCHANT_RELEASE: "Pelepasan hasil transaksi",
    MERCHANT_SETTLEMENT: "Hasil penjualan masuk ke dompet",
    REFUND_CREDIT: "Pengembalian dana masuk",
    REFUND_MERCHANT_DEBIT: "Penyesuaian pengembalian dana",
    WITHDRAWAL_LOCK: "Dana ditahan untuk pencairan",
    WITHDRAWAL_UNLOCK: "Dana penarikan dikembalikan",
    WITHDRAWAL_SUCCEEDED: "Pencairan selesai ke rekening bank",
    WITHDRAWAL_SETTLEMENT: "Pencairan ke rekening bank",
    WITHDRAWAL_SETTLED: "Pencairan selesai ke rekening bank",
    WITHDRAWAL_REVERSED: "Pengembalian dana pencairan gagal",
    ADJUSTMENT: "Penyesuaian saldo",
  };
  if (map[key]) return map[key];
  if (fallbackDesc && !/^[A-Z0-9_]+$/.test(fallbackDesc.trim())) return fallbackDesc;
  return "Aktivitas saldo";
}

export function isAfterSalesCaseActionable(status?: string | null): boolean {
  const key = (status || "").toUpperCase().trim();
  return [
    "SUBMITTED",
    "OPEN",
    "PENDING",
    "WAITING_PROVIDER",
    "WAITING_RESPONSE",
    "AWAITING_DECISION",
    "UNDER_REVIEW",
    "AWAITING_RETURN",
    "IN_RESOLUTION",
    "PROCESSING",
    "RESOLUTION_ACTIVE",
  ].includes(key);
}
