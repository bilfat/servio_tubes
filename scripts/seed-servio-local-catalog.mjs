import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

if (!process.argv.includes("--local-unified")) throw new Error("Run through seed-servio-local-catalog.ps1.");
const owned = JSON.parse(await readFile(new URL("../scratch/servio-unified-processes.json", import.meta.url)));
if (!Array.isArray(owned) || owned.length < 10) throw new Error("Unified service process state is required.");
const catalog = JSON.parse(await readFile(new URL("../backend/reference/servio-catalog.json", import.meta.url)));
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
function media(field, value) {
  const form = new FormData();
  form.append("file", new Blob([png], { type: "image/png" }), "servio-demo.png");
  form.append(field, value);
  return form;
}
async function call(port, path, { token, method = "GET", body, version, form } = {}) {
  const headers = { Accept: "application/json", "Idempotency-Key": randomUUID(),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(version ? { "If-Match": String(version) } : {}),
    ...(body ? { "Content-Type": "application/json" } : {}) };
  const res = await fetch(`http://127.0.0.1:${port}/api/v1/${path}`, {
    method, headers, body: form ?? (body ? JSON.stringify(body) : undefined), signal: AbortSignal.timeout(60000),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${method} ${path}: HTTP ${res.status} ${JSON.stringify(json.error ?? json.message)}`);
  return json.data;
}
const login = email => call(8001, "auth/login", { method: "POST", body: { email: `${email}@servio.id`, password: "12345678" } });
const [merchant, provider] = await Promise.all([login("merchant"), login("provider")]);
const category = catalog.categories.find(c => c.master === "PRODUK");
assert.ok(category);
const productName = "SERVIO Demo Produk AC";
const products = await call(8003, "merchant/products", { token: merchant.token });
let product = products.find(p => p.name === productName);
if (!product) {
  product = await call(8003, "merchant/products", { token: merchant.token, method: "POST", body: {
    name: productName, description: "Produk sintetis untuk pengujian lokal SERVIO",
    category_id: category.id, subcategory_id: category.subcategories[0].id,
    variants: [{ attributes: { warna: "Putih" }, price_idr: 100000, stock_qty: 5, status: "ACTIVE" }],
  } });
}
let productDetail = await call(8003, `merchant/products/${product.id}`, { token: merchant.token });
if (productDetail.status !== "ACTIVE") {
  if (!productDetail.media?.length) await call(8003, `merchant/products/${product.id}/media`, { token: merchant.token, method: "POST", form: media("scope", "GENERAL") });
  productDetail = await call(8003, `merchant/products/${product.id}`, { token: merchant.token });
  await call(8003, `merchant/products/${product.id}/status`, { token: merchant.token, method: "PATCH", version: productDetail.lock_version, body: { status: "ACTIVE" } });
}
const delivery = await call(8005, "order-barang/merchant/delivery-settings", { token: merchant.token });
if (!delivery.is_enabled) {
  await call(8005, "order-barang/merchant/delivery-settings", { token: merchant.token, method: "PUT", body: {
    is_enabled: true, maximum_distance_km: 80, expected_version: delivery.version,
    tiers: [{ from_km: 0, to_km: 80, shipping_fee_idr: 10000, position: 0 }],
  } });
}
const definition = (await call(8004, "service-definitions")).find(d => d.code === catalog.definitions[0].code);
assert.ok(definition);
const offerings = await call(8004, "provider/services", { token: provider.token });
let offering = offerings.find(o => o.service_definition_id === definition.id);
if (offering && offering.display_name !== "SERVIO Demo Jasa AC") {
  throw new Error("The selected definition already has a non-demo offering; refusing to modify it.");
}
if (!offering) {
  offering = await call(8004, "provider/services", { token: provider.token, method: "POST", body: {
    service_definition_id: definition.id, display_name: "SERVIO Demo Jasa AC", description: "Jasa sintetis untuk pengujian lokal SERVIO",
    pricing: { model: "RANGE", min_price_idr: 150000, max_price_idr: 300000 },
    survey: { availability: "AVAILABLE", requirement: "OPTIONAL", fee_model: "PAID", fee_idr: 50000 },
    coverage_city_codes: ["JKT-SEL"],
  } });
}
let detail = await call(8004, `provider/services/${offering.id}`, { token: provider.token });
if (detail.status !== "ACTIVE") {
  if (!detail.media?.length) await call(8004, `provider/services/${offering.id}/media`, { token: provider.token, method: "POST", form: media("is_primary", "1") });
  detail = await call(8004, `provider/services/${offering.id}`, { token: provider.token });
  await call(8004, `provider/services/${offering.id}/status`, { token: provider.token, method: "PATCH", version: detail.lock_version, body: { status: "ACTIVE" } });
}
console.log("Synthetic local product and service offering are active.");
