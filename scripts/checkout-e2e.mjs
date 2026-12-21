import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

if (!process.argv.includes("--e2e")) throw new Error("Use --e2e with the isolated services.");
const catalog = JSON.parse(await readFile(new URL("../backend/reference/servio-catalog.json", import.meta.url)));
const run = randomUUID().slice(0, 8);
const settlement = process.argv.includes("--settlement");
let goodsPayment = null;
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
const media = (field, value) => {
  const form = new FormData();
  form.append("file", new Blob([png], { type: "image/png" }), "e2e.png");
  form.append(field, value);
  return form;
};
async function call(port, path, { token, method = "GET", body, version, form } = {}) {
  const headers = { Accept: "application/json", "Idempotency-Key": randomUUID(),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(version ? { "If-Match": String(version) } : {}),
    ...(body ? { "Content-Type": "application/json" } : {}) };
  const res = await fetch(`http://127.0.0.1:${port}/api/v1/${path}`, {
    method, headers, body: form ?? (body ? JSON.stringify(body) : undefined), signal: AbortSignal.timeout(60000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path}: HTTP ${res.status} ${JSON.stringify(json.error ?? {code:json.code, message:json.message, data:json.data})}`);
  return json.data;
}
const login = async email => call(8001, "auth/login", { method: "POST", body: { email: `${email}@servio.id`, password: "12345678" } });
const [customer, merchant, provider] = await Promise.all([login("customer"), login("merchant"), login("provider")]);
const address = (await call(8001, "me/addresses", { token: customer.token }))[0];
assert.ok(address?.id, "Customer address");
if (!process.argv.includes("--service-only")) {
const category = catalog.categories.find(c => c.master === "PRODUK");
const product = await call(8003, "merchant/products", { token: merchant.token, method: "POST", body: {
  name: `E2E Produk ${run}`, description: "Produk sintetis pengujian", category_id: category.id,
  subcategory_id: category.subcategories[0].id,
  variants: [{ attributes: { warna: "Putih" }, price_idr: 100000, stock_qty: 5, status: "ACTIVE" }],
} });
await call(8003, `merchant/products/${product.id}/media`, { token: merchant.token, method: "POST", form: media("scope", "GENERAL") });
const detail = await call(8003, `merchant/products/${product.id}`, { token: merchant.token });
await call(8003, `merchant/products/${product.id}/status`, { token: merchant.token, method: "PATCH", version: detail.lock_version, body: { status: "ACTIVE" } });
const delivery = await call(8005, "order-barang/merchant/delivery-settings", { token: merchant.token });
await call(8005, "order-barang/merchant/delivery-settings", { token: merchant.token, method: "PUT", body: {
  is_enabled: true, maximum_distance_km: 80, expected_version: delivery.version,
  tiers: [{ from_km: 0, to_km: 80, shipping_fee_idr: 10000, position: 0 }],
} });
const variant = product.variants?.[0];
assert.ok(variant?.id, "Product variant");
const checkout = await call(8005, "order-barang/checkouts", { token: customer.token, method: "POST", body: {
  address_id: address.id, buy_now_item: { product_id: product.id, variant_id: variant.id, quantity: 1,
    merchant_org_id: merchant.activeRole.organization_id },
} });
const groupId = checkout.checkout_group_id ?? checkout.id;
assert.ok(groupId, "Goods checkout group");
const payment = await call(8005, `order-barang/checkouts/${groupId}/payment-intents`, {
  token: customer.token, method: "POST", body: { method: settlement ? "VA_BCA" : "QRIS" },
});
if (settlement) {
  const id = payment.payment_id ?? payment.id;
  assert.ok(id, "Goods finance payment id");
  const finance = await call(8006, `finance/payments/${id}`, { token: customer.token });
  assert.equal(finance.status, "PENDING");
  goodsPayment = { checkout_group_id: groupId, payment_id: id, provider_reference: finance.provider_reference,
    amount_idr: finance.amount_idr, payment_instruction: finance.payment_instruction };
}
console.log("Goods checkout and payment intent created", payment.status ?? payment.payment_status ?? "OK");
}

const definition = (await call(8004, "service-definitions")).find(d => d.code === catalog.definitions[0].code);
assert.ok(definition?.id, "Active service definition");
const existing = await call(8004, "provider/services", { token: provider.token });
const offering = existing.find(o => o.service_definition_id === definition.id) ?? await call(8004, "provider/services", { token: provider.token, method: "POST", body: {
  service_definition_id: definition.id, display_name: `E2E Jasa ${run}`, description: "Jasa sintetis pengujian",
  pricing: { model: "RANGE", min_price_idr: 150000, max_price_idr: 300000 },
  survey: { availability: "AVAILABLE", requirement: "OPTIONAL", fee_model: "PAID", fee_idr: 50000 },
  coverage_city_codes: ["JKT-SEL"],
} });
await call(8004, `provider/services/${offering.id}/media`, { token: provider.token, method: "POST", form: media("is_primary", "1") });
const offeringDetail = await call(8004, `provider/services/${offering.id}`, { token: provider.token });
await call(8004, `provider/services/${offering.id}/status`, { token: provider.token, method: "PATCH",
  version: offeringDetail.lock_version, body: { status: "ACTIVE" } });
const booking = await call(8007, "order-jasa/orders", { token: customer.token, method: "POST", body: {
  service_offering_id: offering.id, address_id: address.id, scheduled_start_at: new Date(Date.now() + 86400000).toISOString(),
  complaint_text: "Pemeriksaan AC untuk pengujian sandbox", payment_method: settlement ? "VA_BCA" : "QRIS",
} });
assert.equal(booking.status, "PENDING_DIAGNOSIS_PAYMENT");
assert.ok(booking.payment_obligations?.some(o => o.attempts?.length) || booking.payment_obligations?.some(o => o.active_finance_payment_id),
  "Service booking must have a finance payment attempt");
console.log("Service booking and finance payment attempt created", booking.status);
if (settlement) {
  const obligation = booking.payment_obligations.find(o => o.purpose === "DIAGNOSIS");
  const id = obligation?.active_finance_payment_id ?? obligation?.attempts?.[0]?.finance_payment_id;
  assert.ok(id, "Service finance payment id");
  const finance = await call(8006, `finance/payments/${id}`, { token: customer.token });
  assert.equal(finance.status, "PENDING");
  await writeFile(new URL("../scratch/e2e-logs/latest-sandbox-payment.json", import.meta.url), JSON.stringify({
    run, created_at: new Date().toISOString(), goods: goodsPayment,
    service: { order_id: booking.id, payment_id: id, provider_reference: finance.provider_reference,
      amount_idr: finance.amount_idr, payment_instruction: finance.payment_instruction },
  }, null, 2));
  console.log("Sandbox VA references saved for settlement verification.");
}
