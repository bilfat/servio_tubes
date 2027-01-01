import path from "node:path";

export type ServiceId =
  | "identity"
  | "category"
  | "product"
  | "service"
  | "order-barang"
  | "finance"
  | "order-jasa"
  | "after-sales"
  | "chat"
  | "notification";

export type AuditDomain =
  | "IDENTITY"
  | "CATALOG"
  | "ORDER"
  | "FINANCE"
  | "AFTER_SALES"
  | "COMMUNICATION";

export interface MicroserviceSpec {
  id: ServiceId;
  name: string;
  shortName: string;
  domain: AuditDomain;
  port: number;
  baseUrl: string;
  healthPath: string;
  dirName: string;
  dbName: string;
  auditTable: string | null;
  outboxTable: string | null;
  inboxTable: string | null;
  failedJobsTable: string | null;
  description: string;
  dependsOn: ServiceId[];
}

const BACKEND_GATEWAY_URL = (
  process.env.NEXT_PUBLIC_BACKEND_GATEWAY_URL || ""
)
  .trim()
  .replace(/\/+$/, "");

function resolveServiceBaseUrl(
  envVarValue: string | undefined,
  serviceDirName: string,
  internalPort: number
): string {
  const custom = (envVarValue || "").trim().replace(/\/+$/, "");
  if (custom) return custom;
  if (BACKEND_GATEWAY_URL) return `${BACKEND_GATEWAY_URL}/${serviceDirName}`;
  return `http://127.0.0.1:${internalPort}`;
}

export const MICROSERVICE_REGISTRY: MicroserviceSpec[] = [
  {
    id: "identity",
    name: "Identity & Akses",
    shortName: "Identity",
    domain: "IDENTITY",
    port: 8001,
    baseUrl: resolveServiceBaseUrl(process.env.NEXT_PUBLIC_IDENTITY_SERVICE_URL, "identity-service", 8001),
    healthPath: "/up",
    dirName: "identity-service",
    dbName: "servio_db",
    auditTable: "id_audit_logs",
    outboxTable: "id_outbox_events",
    inboxTable: "id_inbox_consumptions",
    failedJobsTable: "id_failed_jobs",
    description: "Autentikasi, hak akses, profil, alamat, dan onboarding mitra",
    dependsOn: [],
  },
  {
    id: "category",
    name: "Kategori & Taksonomi",
    shortName: "Kategori",
    domain: "CATALOG",
    port: 8002,
    baseUrl: resolveServiceBaseUrl(process.env.NEXT_PUBLIC_CATEGORY_SERVICE_URL, "category-service", 8002),
    healthPath: "/api/v1/health",
    dirName: "category-service",
    dbName: "servio_db",
    auditTable: "cat_category_audit_logs",
    outboxTable: "cat_category_outbox_events",
    inboxTable: null,
    failedJobsTable: "cat_failed_jobs",
    description: "Pohon kategori produk dan jasa serta pengajuan taksonomi",
    dependsOn: ["identity"],
  },
  {
    id: "product",
    name: "Katalog Produk",
    shortName: "Produk",
    domain: "CATALOG",
    port: 8003,
    baseUrl: resolveServiceBaseUrl(process.env.NEXT_PUBLIC_PRODUCT_SERVICE_URL, "product-service", 8003),
    healthPath: "/api/v1/health",
    dirName: "product-service",
    dbName: "servio_db",
    auditTable: "prod_product_audit_logs",
    outboxTable: "prod_product_outbox_events",
    inboxTable: "prod_product_inbox_consumptions",
    failedJobsTable: null,
    description: "Katalog produk merchant, stok, varian, dan moderasi produk",
    dependsOn: ["identity", "category"],
  },
  {
    id: "service",
    name: "Layanan Jasa",
    shortName: "Jasa",
    domain: "CATALOG",
    port: 8004,
    baseUrl: resolveServiceBaseUrl(process.env.NEXT_PUBLIC_SERVICE_SERVICE_URL, "service-service", 8004),
    healthPath: "/api/v1/health",
    dirName: "service-service",
    dbName: "servio_db",
    auditTable: "svc_service_audit_logs",
    outboxTable: "svc_service_outbox_events",
    inboxTable: "svc_service_inbox_consumptions",
    failedJobsTable: null,
    description: "Master layanan jasa, penawaran provider, dan kapabilitas teknisi",
    dependsOn: ["identity", "category"],
  },
  {
    id: "order-barang",
    name: "Order Barang",
    shortName: "Order Barang",
    domain: "ORDER",
    port: 8005,
    baseUrl: resolveServiceBaseUrl(process.env.NEXT_PUBLIC_ORDER_BARANG_SERVICE_URL, "order-barang-service", 8005),
    healthPath: "/api/v1/order-barang/health",
    dirName: "order-barang-service",
    dbName: "servio_db",
    auditTable: "ob_order_audit_logs",
    outboxTable: "ob_integration_outbox_events",
    inboxTable: "ob_integration_inbox_events",
    failedJobsTable: null,
    description: "Keranjang, checkout, pesanan produk, pengiriman, dan penggantian barang",
    dependsOn: ["identity", "product", "finance"],
  },
  {
    id: "finance",
    name: "Keuangan & Escrow",
    shortName: "Keuangan",
    domain: "FINANCE",
    port: 8006,
    baseUrl: resolveServiceBaseUrl(process.env.NEXT_PUBLIC_FINANCE_SERVICE_URL, "finance-service", 8006),
    healthPath: "/api/v1/finance/health",
    dirName: "finance-service",
    dbName: "servio_db",
    auditTable: "fin_finance_audit_logs",
    outboxTable: "fin_outbox_events",
    inboxTable: "fin_inbox_events",
    failedJobsTable: null,
    description: "Pembayaran, escrow, buku besar, S-Pay, payout, dan refund",
    dependsOn: ["identity"],
  },
  {
    id: "order-jasa",
    name: "Order Jasa",
    shortName: "Order Jasa",
    domain: "ORDER",
    port: 8007,
    baseUrl: resolveServiceBaseUrl(process.env.NEXT_PUBLIC_ORDER_JASA_SERVICE_URL, "order-jasa-service", 8007),
    healthPath: "/api/v1/order-jasa/health",
    dirName: "order-jasa-service",
    dbName: "servio_db",
    auditTable: "oj_order_audit_logs",
    outboxTable: "oj_integration_outbox_events",
    inboxTable: "oj_integration_inbox_events",
    failedJobsTable: null,
    description: "Booking jasa, penugasan teknisi, diagnosis, persetujuan biaya, dan serah terima",
    dependsOn: ["identity", "service", "finance"],
  },
  {
    id: "after-sales",
    name: "Purnajual & Ulasan",
    shortName: "Purnajual",
    domain: "AFTER_SALES",
    port: 8008,
    baseUrl: resolveServiceBaseUrl(process.env.NEXT_PUBLIC_AFTER_SALES_SERVICE_URL, "after-sales-service", 8008),
    healthPath: "/api/v1/after-sales/health",
    dirName: "after-sales-service",
    dbName: "servio_db",
    auditTable: "as_case_events",
    outboxTable: "as_outbox_events",
    inboxTable: "as_inbox_events",
    failedJobsTable: null,
    description: "Garansi, klaim komplain, retur, mediasi sengketa, dan rating ulasan",
    dependsOn: ["identity", "order-barang", "order-jasa", "finance"],
  },
  {
    id: "chat",
    name: "Percakapan & Media",
    shortName: "Chat",
    domain: "COMMUNICATION",
    port: 8009,
    baseUrl: resolveServiceBaseUrl(process.env.NEXT_PUBLIC_CHAT_SERVICE_URL, "chat-service", 8009),
    healthPath: "/api/health",
    dirName: "chat-service",
    dbName: "servio_db",
    auditTable: null,
    outboxTable: null,
    inboxTable: null,
    failedJobsTable: null,
    description: "Pesan real-time antar pengguna, status mengetik, kehadiran, dan lampiran media",
    dependsOn: ["identity"],
  },
  {
    id: "notification",
    name: "Notifikasi",
    shortName: "Notifikasi",
    domain: "COMMUNICATION",
    port: 8010,
    baseUrl: resolveServiceBaseUrl(process.env.NEXT_PUBLIC_NOTIFICATION_SERVICE_URL, "notification-service", 8010),
    healthPath: "/api/health",
    dirName: "notification-service",
    dbName: "servio_db",
    auditTable: null,
    outboxTable: null,
    inboxTable: null,
    failedJobsTable: null,
    description: "Pusat pemberitahuan status pesanan, pembayaran, dan aktivitas akun",
    dependsOn: ["identity"],
  },
];

export function getServiceById(id: string): MicroserviceSpec | undefined {
  return MICROSERVICE_REGISTRY.find((s) => s.id === id);
}

export function getRepoRoot(): string {
  const cwd = process.cwd();
  return path.basename(cwd).toLowerCase() === "frontend"
    ? path.resolve(cwd, "..")
    : cwd;
}

export function getServiceLogPaths(spec: MicroserviceSpec) {
  const root = getRepoRoot();
  return {
    laravelLog: path.join(root, "backend", "services", spec.dirName, "storage", "logs", "laravel.log"),
    stdoutLog: path.join(root, "scratch", "servio-unified-runtime", `${spec.dirName}.out.log`),
    stderrLog: path.join(root, "scratch", "servio-unified-runtime", `${spec.dirName}.err.log`),
  };
}

export function getClientErrorsLogPath(): string {
  return path.join(getRepoRoot(), "scratch", "logs", "client-errors.jsonl");
}

export function sanitizeDisplayUrl(rawUrl: string | null | undefined): string {
  if (!rawUrl) return "-";
  try {
    const parsed = new URL(rawUrl);
    return parsed.pathname + parsed.search;
  } catch {
    return rawUrl.replace(/^https?:\/\/[^/]+/i, "") || rawUrl;
  }
}
