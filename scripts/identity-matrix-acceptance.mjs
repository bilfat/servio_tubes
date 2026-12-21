import assert from "node:assert/strict";

if (!process.argv.includes("--e2e")) throw new Error("Use --e2e with the isolated services.");
const identity = "http://127.0.0.1:8001/api/v1";
const accounts = [
  ["ceo", "CEO_PRODUCT_OWNER"], ["admin", "ADMIN_OPERATIONS"],
  ["customer", "CUSTOMER"], ["provider", "SERVICE_PROVIDER"],
  ["ahmad.teknisi", "WORKER_TECHNICIAN"], ["merchant", "MERCHANT"],
  ["supplier", "SUPPLIER"], ["support", "CUSTOMER_SUPPORT"], ["finance", "FINANCE_PAYMENT_OPS"],
];
async function request(url, { token, body } = {}) {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { Accept: "application/json", "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(30000),
  });
  return { status: response.status, json: await response.json().catch(() => ({})) };
}
const sessions = new Map();
for (const [email, role] of accounts) {
  const login = await request(`${identity}/auth/login`, { body: { email: `${email}@servio.id`, password: "12345678" } });
  assert.equal(login.status, 200, `${role} login`);
  assert.equal(login.json.data?.role, role, `${role} context`);
  const token = login.json.data.token;
  assert.ok(token, `${role} token`);
  const me = await request(`${identity}/auth/me`, { token });
  assert.equal(me.status, 200, `${role} /me`);
  sessions.set(role, { token, assignment: login.json.data.activeRole?.role_assignment_id });
  console.log(`${role} login and context OK`);
}
const customer = sessions.get("CUSTOMER");
const merchant = sessions.get("MERCHANT");
const foreign = await request(`${identity}/auth/roles/switch`, {
  token: customer.token, body: { role_assignment_id: merchant.assignment },
});
assert.equal(foreign.status, 403, "Foreign role assignment must be denied");
const merchantList = await request("http://127.0.0.1:8003/api/v1/merchant/products", { token: merchant.token });
assert.equal(merchantList.status, 200, "Merchant catalog access");
const denied = await request("http://127.0.0.1:8003/api/v1/merchant/products", { token: customer.token });
assert.ok([401, 403].includes(denied.status), "Customer must not access merchant catalog");
const providerList = await request("http://127.0.0.1:8004/api/v1/provider/services", { token: sessions.get("SERVICE_PROVIDER").token });
assert.equal(providerList.status, 200, "Provider service access");
console.log("Cross-service access and foreign role denial OK");
