import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

if (!process.argv.includes('--e2e')) throw new Error('Use --e2e with isolated services.');

const artifactUrl = new URL('../scratch/e2e-logs/latest-sandbox-payment.json', import.meta.url);
const artifact = JSON.parse(await readFile(artifactUrl, 'utf8'));
async function call(port, path, token, method = 'GET', body) {
  const response = await fetch(`http://127.0.0.1:${port}/api/v1/${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'Idempotency-Key': randomUUID(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(60000),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status} ${JSON.stringify(json)}`);
  return json.data;
}
const login = await call(8001, 'auth/login', undefined, 'POST', {
  email: 'customer@servio.id', password: '12345678',
});
const token = login.token;
const results = {};
for (const [kind, item] of Object.entries({ goods: artifact.goods, service: artifact.service })) {
  const payment = await call(8006, `finance/payments/${item.payment_id}/sync-status`, token, 'POST');
  assert.equal(payment.status, 'PAID', `${kind} Finance payment should be PAID after simulator settlement`);
  results[kind] = { payment_id: item.payment_id, finance_status: payment.status };
}
results.goods.order = await call(8005, `order-barang/checkouts/${artifact.goods.checkout_group_id}`, token);
results.service.order = await call(8007, `order-jasa/orders/${artifact.service.order_id}`, token);
assert.equal(results.goods.order.payment_status_projection, 'PAID');
assert.equal(results.goods.order.orchestration_status, 'PAID_CONFIRMED');
assert.ok(results.goods.order.orders?.every(order => order.payment_status_projection === 'PAID'));
assert.equal(results.service.order.status, 'PAID_WAITING_DISPATCH');
assert.ok(results.service.order.payment_obligations?.some(obligation => obligation.purpose === 'DIAGNOSIS' && obligation.state === 'PAID'));
const summary = {
  run: artifact.run,
  checked_at: new Date().toISOString(),
  goods: {
    payment_id: artifact.goods.payment_id,
    finance_status: results.goods.finance_status,
    checkout_status: results.goods.order.orchestration_status,
    payment_projection: results.goods.order.payment_status_projection,
    order_statuses: results.goods.order.orders.map(order => order.status),
  },
  service: {
    payment_id: artifact.service.payment_id,
    finance_status: results.service.finance_status,
    order_status: results.service.order.status,
    diagnosis_status: results.service.order.payment_obligations.find(obligation => obligation.purpose === 'DIAGNOSIS').state,
  },
};
const outputUrl = new URL('../scratch/e2e-logs/latest-sandbox-settlement.json', import.meta.url);
await writeFile(outputUrl, JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary));
