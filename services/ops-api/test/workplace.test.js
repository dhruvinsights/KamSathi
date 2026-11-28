import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../src/store/memory.js';
import { seed } from '../src/seed.js';
import { createApp } from '../src/app.js';
import { config as baseConfig } from '../src/config.js';

let server, base, store;
before(async () => {
  store = memoryStore();
  await seed(store);
  server = createApp({ store, config: { ...baseConfig, serviceKey: 'test-key' } }).app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const call = async (method, path, id, body) => {
  const r = await fetch(base + path, { method, body: body && JSON.stringify(body),
    headers: { 'content-type': 'application/json', 'x-service-key': 'test-key', 'x-worker-id': id, 'x-session-id': 'sess-wp' } });
  return { status: r.status, body: await r.json() };
};
const day = (k) => new Date(Date.now() + k * 86400_000).toISOString().slice(0, 10);

test('worker sees their leave balance, payslip and holidays', async () => {
  const { status, body } = await call('GET', '/v1/me/hr', 'W-101');
  assert.equal(status, 200);
  assert.equal(body.leave_balance.casual, 5);
  assert.ok(body.latest_payslip.net > 0);
  assert.ok(body.hr_contact.includes('Kavita'));
  assert.ok(body.upcoming_holidays.length > 0);
});

test('leave needs confirmation, respects balance, and approval deducts days', async () => {
  const leave = { leave_type: 'casual', from_date: day(10), to_date: day(11), reason: 'Sister wedding' };
  assert.equal((await call('POST', '/v1/hr/leave', 'W-101', leave)).status, 409);
  const tooMany = await call('POST', '/v1/hr/leave', 'W-101', { ...leave, to_date: day(16), worker_confirmed: true });
  assert.equal(tooMany.body.error, 'insufficient_balance');
  const ok = await call('POST', '/v1/hr/leave', 'W-101', { ...leave, worker_confirmed: true });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.receipt.action, 'leave_applied');
  assert.equal(ok.body.request.days, 2);
  const id = ok.body.request.id;

  assert.equal((await call('POST', `/v1/hr/requests/${id}/decision`, 'W-101', { approve: true })).status, 403);
  const d = await call('POST', `/v1/hr/requests/${id}/decision`, 'S-201', { approve: true, note: 'Enjoy' });
  assert.equal(d.body.request.status, 'approved');
  assert.equal((await call('GET', '/v1/me/hr', 'W-101')).body.leave_balance.casual, 3);
  assert.equal((await call('POST', `/v1/hr/requests/${id}/decision`, 'S-201', { approve: false })).status, 409);
});

test('workers only see their own HR requests; supervisors see the site', async () => {
  const mine = await call('GET', '/v1/hr/requests', 'W-103');
  assert.ok(mine.body.every((r) => r.worker_id === 'W-103'));
  const all = await call('GET', '/v1/hr/requests', 'S-201');
  assert.ok(new Set(all.body.map((r) => r.worker_id)).size > 1);
});

test('anonymous complaint hides identity from supervisors and the audit log', async () => {
  const r = await call('POST', '/v1/complaints', 'W-103', { category: 'behaviour', details: 'Line leader shouts at new workers', anonymous: true, worker_confirmed: true });
  assert.equal(r.status, 201);
  const id = r.body.complaint.id;
  assert.equal(r.body.complaint.worker_id, 'W-103', 'the filer still sees their own complaint');
  const sup = (await call('GET', '/v1/complaints', 'S-201')).body.find((c) => c.id === id);
  assert.equal(sup.worker_id, null);
  assert.equal(sup.worker_name, null);
  const audit = await store.query('audit', [['action', '==', 'file_complaint']]);
  assert.ok(audit.length && audit.every((a) => a.worker_id === null && !JSON.stringify(a).includes('shouts')));
  const u = await call('PATCH', `/v1/complaints/${id}`, 'S-201', { status: 'resolved', resolution: 'Spoke with the line leader' });
  assert.equal(u.body.complaint.status, 'resolved');
  assert.equal(u.body.complaint.worker_id, null);
});

test('bulk knowledge upload is searchable for that company only, and removable', async () => {
  const up = await call('POST', '/v1/knowledge', 'S-201', { documents: [
    { title: 'Diwali gift policy', category: 'benefits', format: 'markdown', text: '## Diwali gift\nEvery worker gets a sweet box and a Rs 1500 gift voucher in the Diwali week.' },
    { title: 'Locker FAQ', category: 'faq', format: 'csv', text: 'Question,Answer\nLocker key lost,"Pay Rs 200 at the security office for a duplicate locker key."' },
  ] });
  assert.equal(up.status, 201);
  assert.equal(up.body.receipt.count, 2);
  const hit = await call('GET', `/v1/policies/search?q=${encodeURIComponent('locker key lost')}`, 'W-101');
  assert.equal(hit.body.found, true);
  assert.match(hit.body.results[0].text, /duplicate locker key/);
  const gift = await call('GET', `/v1/policies/search?q=${encodeURIComponent('diwali gift voucher')}`, 'W-102');
  assert.match(gift.body.results[0].text, /1500/);

  const audit = await store.query('audit', [['action', '==', 'add_knowledge']]);
  assert.ok(!JSON.stringify(audit).includes('sweet box'), 'document text must not be copied into the audit log');

  // Another company never sees it.
  await store.set('companies', 'COMP-02', { name: 'Other Co' });
  await store.set('sites', 'BLR-01', { name: 'Other plant', company_id: 'COMP-02' });
  await store.set('workers', 'X-1', { name: 'Other', role: 'operator', site_id: 'BLR-01', status: 'active' });
  assert.equal((await call('GET', `/v1/policies/search?q=${encodeURIComponent('locker key lost')}`, 'X-1')).body.found, false);

  assert.equal((await call('POST', '/v1/knowledge', 'W-101', { documents: [{ title: 'x', text: 'y'.repeat(40) }] })).status, 403);
  assert.equal((await call('POST', '/v1/knowledge', 'S-201', { documents: [{ title: 'Scan', text: 'abc' }] })).status, 400);
  const id = up.body.documents[1].id;
  assert.equal((await call('DELETE', `/v1/knowledge/${id}`, 'S-201')).status, 200);
  assert.equal((await call('GET', `/v1/policies/search?q=${encodeURIComponent('locker key lost')}`, 'W-101')).body.found, false);
});

test('seeded HR policy answers Hinglish questions', async () => {
  const r = await call('GET', `/v1/policies/search?q=${encodeURIComponent('tankha kab aati hai')}`, 'W-101');
  assert.equal(r.body.found, true);
  assert.match(r.body.results.map((x) => x.text).join(' '), /7th/);
});

test('company profile updates are indexed for voice questions', async () => {
  const p = await call('PUT', '/v1/company/profile', 'S-201', { canteen: 'Lunch 12:00-12:45, special thali on Fridays', holidays: [{ date: day(30), name: 'Founders Day' }] });
  assert.equal(p.status, 200);
  const r = await call('GET', `/v1/policies/search?q=${encodeURIComponent('canteen lunch thali')}`, 'W-101');
  assert.match(r.body.results.map((x) => x.text).join(' '), /special thali/);
  assert.equal((await call('GET', '/v1/me/hr', 'W-101')).body.upcoming_holidays[0].name, 'Founders Day');
});

test('workers pick a profile avatar; anything else is rejected', async () => {
  assert.equal((await call('GET', '/v1/me/context', 'W-102')).body.worker.avatar, 'female');
  const r = await call('PUT', '/v1/me/avatar', 'W-102', { avatar: 'male' });
  assert.equal(r.status, 200);
  assert.equal(r.body.avatar, 'male');
  assert.equal((await call('PUT', '/v1/me/avatar', 'W-102', { avatar: 'robot' })).status, 400);
  assert.equal((await call('PUT', '/v1/me/avatar', 'W-102', { avatar: null })).body.avatar, null);
});
