import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const SERVICES = [
  { id: "identity", dir: "identity-service", name: "Identity" },
  { id: "category", dir: "category-service", name: "Kategori" },
  { id: "product", dir: "product-service", name: "Produk" },
  { id: "service", dir: "service-service", name: "Jasa" },
  { id: "order-barang", dir: "order-barang-service", name: "Order Barang" },
  { id: "finance", dir: "finance-service", name: "Keuangan" },
  { id: "order-jasa", dir: "order-jasa-service", name: "Order Jasa" },
  { id: "after-sales", dir: "after-sales-service", name: "Purnajual" },
  { id: "chat", dir: "chat-service", name: "Chat" },
  { id: "notification", dir: "notification-service", name: "Notifikasi" },
];

const repoRoot = process.cwd();
const outPath = path.join(repoRoot, "frontend", "src", "lib", "devMonitor", "apiCatalog.json");

function extractFeatureGroup(routePath) {
  const cleaned = routePath
    .replace(/^\/api\/v1\//, "")
    .replace(/^\/api\//, "")
    .replace(/^\/+/, "");
  const parts = cleaned.split("/").filter(Boolean);
  if (parts.length === 0) return "umum";
  if (
    ["order-barang", "order-jasa", "finance", "after-sales", "chat", "notifications"].includes(parts[0]) &&
    parts[1] &&
    !parts[1].startsWith("{")
  ) {
    return parts[1];
  }
  return parts[0];
}

function detectAuthRequired(middlewares) {
  const mw = Array.isArray(middlewares) ? middlewares.join(" ").toLowerCase() : "";
  return /\bauth\b|\.auth|sanctum|perm|role|internal/.test(mw) && !mw.includes("optional");
}

function extractPathParams(routePath) {
  const params = [];
  const regex = /\{([^}]+)\}/g;
  let m;
  while ((m = regex.exec(routePath)) !== null) {
    const raw = m[1];
    params.push({
      name: raw.replace(/\?$/, ""),
      optional: raw.endsWith("?"),
    });
  }
  return params;
}

const catalog = {
  generatedAt: new Date().toISOString(),
  totalRoutes: 0,
  services: [],
};

for (const svc of SERVICES) {
  const svcDir = path.join(repoRoot, "backend", "services", svc.dir);
  let routes = [];

  try {
    const raw = execFileSync("php", ["artisan", "route:list", "--json", "--except-vendor"], {
      cwd: svcDir,
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const parsed = JSON.parse(raw);

    const seen = new Set();
    for (const r of parsed) {
      const uri = "/" + String(r.uri || "").replace(/^\/+/, "");
      if (!uri.startsWith("/api/") && uri !== "/up" && uri !== "/health") continue;

      const rawMethods = String(r.method || "GET")
        .split("|")
        .map((m) => m.trim().toUpperCase())
        .filter((m) => m !== "HEAD" && m !== "OPTIONS");

      for (const method of rawMethods) {
        const key = `${method}:${uri}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const actionRaw = String(r.action || "Closure");
        const shortAction = actionRaw === "Closure"
          ? "Closure"
          : actionRaw.split("\\").pop() || actionRaw;

        const middlewares = Array.isArray(r.middleware) ? r.middleware : [];
        routes.push({
          id: `${svc.id}:${method}:${uri}`,
          serviceId: svc.id,
          serviceName: svc.name,
          method,
          path: uri,
          group: extractFeatureGroup(uri),
          action: shortAction,
          authRequired: detectAuthRequired(middlewares),
          params: extractPathParams(uri),
        });
      }
    }
  } catch (err) {
    console.warn(`[WARN] route:list failed for ${svc.dir}:`, err?.message || err);
  }

  routes.sort((a, b) => {
    if (a.group !== b.group) return a.group.localeCompare(b.group);
    if (a.path !== b.path) return a.path.localeCompare(b.path);
    return a.method.localeCompare(b.method);
  });

  catalog.services.push({
    id: svc.id,
    name: svc.name,
    routeCount: routes.length,
    routes,
  });
  catalog.totalRoutes += routes.length;
  console.log(`${svc.dir}: ${routes.length} API routes`);
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(catalog, null, 2), "utf8");
console.log(`\nSaved ${catalog.totalRoutes} routes to ${outPath}`);
