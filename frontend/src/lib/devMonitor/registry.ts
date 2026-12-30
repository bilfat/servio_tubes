import path from "node:path";

export type ServiceId =
  | "identity"
  | "category"
  | "product"
  | "service"
  | "order-barang"
  | "finance"
  | "order-jasa"
  | "after-sales";

export type AuditDomain =
  | "IDENTITY"
  | "CATALOG"
  | "ORDER"
  | "FINANCE"
  | "AFTER_SALES";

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
  auditTable: string;
  outboxTable: string;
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
  localPort: number
): string {
  const custom = (envVarValue || "").trim().replace(/\/+$/, "");
  if (custom) return custom;
  if (BACKEND_GATEWAY_URL) return `${BACKEND_GATEWAY_URL}/${serviceDirName}`;
  return `http://127.0.0.1:${localPort}`;
}

export const MICROSERVICE_REGISTRY: MicroserviceSpec[] = [
  {
    id: "identity",
    name: "Identity & Access Service",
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
    description: "Autentikasi, RBAC, Profil, Alamat, Onboarding Mitra & Staf Internal",
    dependsOn: [],
  },
  {
    id: "category",
    name: "Category Taxonomy Service",
    shortName: "Category",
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
    description: "Pohon Kategori & Subkategori Produk/Jasa serta Pengajuan Taksonomi",
    dependsOn: ["identity"],
  },
  {
    id: "product",
    name: "Product Catalog Service",
    shortName: "Product",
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
    description: "Katalog Produk Merchant, Stok, Varian, dan Moderasi Produk",
    dependsOn: ["identity", "category"],
  },
  {
    id: "service",
    name: "Service Offering Service",
    shortName: "Service",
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
    description: "Master Layanan Jasa, Penawaran Provider, Kapabilitas Teknisi",
    dependsOn: ["identity", "category"],
  },
  {
    id: "order-barang",
    name: "Order Barang Service",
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
    description: "Keranjang, Checkout, Pesanan Produk, Pengiriman & Penggantian Barang",
    dependsOn: ["identity", "product", "finance"],
  },
  {
    id: "finance",
    name: "Finance & Escrow Service",
    shortName: "Finance",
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
    description: "Pembayaran, Escrow, Double-Entry Ledger, S-Pay, Payout & Refund",
    dependsOn: ["identity"],
  },
  {
    id: "order-jasa",
    name: "Order Jasa Service",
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
    description: "Booking Jasa, Dispatch Teknisi, OTW, Diagnosis, Otorisasi Biaya & Serah Terima",
    dependsOn: ["identity", "service", "finance"],
  },
  {
    id: "after-sales",
    name: "After-Sales & Review Service",
    shortName: "After-Sales",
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
    description: "Garansi, Klaim Komplain, Retur, Mediasi Dispute & Rating Ulasan",
    dependsOn: ["identity", "order-barang", "order-jasa", "finance"],
  },
];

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

