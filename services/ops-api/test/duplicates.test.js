import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../src/store/memory.js';
import { seed } from '../src/seed.js';
import { createApp } from '../src/app.js';
import { config as baseConfig } from '../src/config.js';

// A repeat report updates the record people are already working on; it never opens a duplicate.
let server, base;
const config = { ...baseConfig, serviceKey: 'test-key' };

before(async () => {
  const store = memoryStore();
  await seed(store);
  const { app } = createApp({ store, config });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const as = (workerId) => ({ 'content-type': 'application/json', 'x-service-key': 'test-key', 'x-worker-id': workerId, 'x-session-id': 'sess-dup' });
const call = async (method, path, workerId, body) => {
  const r = await fetch(base + path, { method, headers: as(workerId), body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
const rows = (b) => (Array.isArray(b) ? b : b.tickets);
const report = (extra = {}) => call('POST', '/v1/tickets', 'W-101', {
  machine_id: 'PKG-L2', description: 'Sealing heater garam nahi ho raha', still_down: true, worker_confirmed: true, ...extra,
});

test('the same fault reported again updates the open ticket and raises it', async () => {
  const first = await report();
  assert.equal(first.status, 201);
  const id = first.body.receipt.ticket_id;

  const again = await report({ description: 'Heater abhi bhi band hai' });
  assert.equal(again.status, 201);
  assert.equal(again.body.receipt.action, 'maintenance_ticket_followed_up');
  assert.equal(again.body.receipt.ticket_id, id, 'no new ticket number');
  assert.equal(again.body.receipt.duplicate_of_existing, true);
  assert.ok(again.body.receipt.report_count >= 2);
  assert.ok(['high', 'critical'].includes(again.body.receipt.priority));

  const list = await call('GET', '/v1/tickets', 'W-101');
  assert.equal(rows(list.body).filter((t) => t.machine_id === 'PKG-L2' && !['resolved', 'closed'].includes(t.status)).length, 1);
});

test('a different problem on the same machine still opens a new ticket', async () => {
  const open = (await report()).body.receipt.ticket_id;
  const other = await report({ description: 'Conveyor belt toot gayi', new_issue: true });
  assert.equal(other.body.receipt.action, 'maintenance_ticket_created');
  assert.notEqual(other.body.receipt.ticket_id, open);
});

test('a fault back within a day reopens the ticket that was just closed', async () => {
  const list = await call('GET', '/v1/tickets', 'W-101');
  for (const t of rows(list.body).filter((t) => t.machine_id === 'PKG-L2' && !['resolved', 'closed'].includes(t.status))) {
    const r = await call('PATCH', `/v1/tickets/${t.id}`, 'S-201', { status: 'resolved', note: 'Heater replaced' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
  }
  const back = await report({ description: 'Phir se heater band' });
  assert.equal(back.body.receipt.action, 'maintenance_ticket_reopened');
  assert.ok(['open', 'assigned'].includes(back.body.receipt.status));
});

test('the same complaint within 24 hours is added to the first one', async () => {
  const body = { category: 'facilities', details: 'Washroom mein paani nahi hai', anonymous: false, worker_confirmed: true };
  const first = await call('POST', '/v1/complaints', 'W-102', body);
  assert.equal(first.status, 201);
  const again = await call('POST', '/v1/complaints', 'W-102', { ...body, details: 'Abhi bhi paani nahi aaya' });
  assert.equal(again.body.receipt.action, 'complaint_followed_up');
  assert.equal(again.body.receipt.complaint_id, first.body.receipt.complaint_id);
  assert.equal(again.body.receipt.report_count, 2);

  const other = await call('POST', '/v1/complaints', 'W-102', { ...body, category: 'canteen', details: 'Khana thanda tha aaj' });
  assert.equal(other.body.receipt.action, 'complaint_filed', 'a different topic is a new complaint');
});

test('leave for dates already applied for is refused, not filed twice', async () => {
  const d = (n) => new Date(Date.now() + n * 86400_000).toISOString().slice(0, 10);
  const leave = { leave_type: 'casual', from_date: d(10), to_date: d(11), reason: 'Shaadi', worker_confirmed: true };
  assert.equal((await call('POST', '/v1/hr/leave', 'W-103', leave)).status, 201);
  const dup = await call('POST', '/v1/hr/leave', 'W-103', { ...leave, from_date: d(11), to_date: d(12) });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error, 'duplicate_leave');
});

test('the same HR request again within a day is a follow-up', async () => {
  const req = { type: 'payslip', details: 'October ki salary slip nahi mili', worker_confirmed: true };
  const first = await call('POST', '/v1/hr/requests', 'W-103', req);
  const again = await call('POST', '/v1/hr/requests', 'W-103', req);
  assert.equal(again.body.receipt.action, 'hr_request_followed_up');
  assert.equal(again.body.receipt.request_id, first.body.receipt.request_id);
});
