import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServiceNowProvider, servicenowConfig } from '../src/crm/servicenow.js';

const cfg = servicenowConfig({ SERVICENOW_INSTANCE_URL: 'https://dev1.service-now.com', SERVICENOW_USERNAME: 'admin', SERVICENOW_PASSWORD: 'x' });
const ticket = { id: 'MT-1042', machine_id: 'PKG-L2', machine_name: 'Packaging Line 2', worker_id: 'W-101', description: 'Line 2 band',
  symptom: 'jam', priority: 'high', status: 'assigned', recurring: true, linked_ticket_ids: ['MT-1039'], language: 'hi' };
const fake = (handler) => { const calls = []; const f = async (url, init = {}) => { calls.push({ url, ...init }); const [s, b] = handler(url, init); return new Response(JSON.stringify(b), { status: s }); }; f.calls = calls; return f; };

test('servicenow: creates an Incident when none exists for the ticket', async () => {
  const f = fake((url, init) => init.method === 'GET' ? [200, { result: [] }] : [201, { result: { sys_id: 'abc', number: 'INC0010001', state: '1' } }]);
  const r = await createServiceNowProvider(cfg, f).upsert(ticket, null);
  assert.deepEqual(r, { external_id: 'abc', external_number: 'INC0010001', external_status: 'New' });
  assert.match(f.calls[0].url, /correlation_id=MT-1042/);
  const post = f.calls.find((c) => c.method === 'POST');
  const b = JSON.parse(post.body);
  assert.equal(b.urgency, '1'); assert.equal(b.correlation_display, 'KamSathi'); assert.match(b.description, /Recurring fault/);
  assert.match(post.headers.authorization, /^Basic /);
});

test('servicenow: a new Incident goes to the assignment group and the KamSathi technician', async () => {
  const f = fake((url, init) => {
    if (init.method !== 'GET') return [201, { result: { sys_id: 'abc', number: 'INC0010002', state: '1' } }];
    if (url.includes('sys_user_group')) return [200, { result: [{ sys_id: 'grp1' }] }];
    if (url.includes('sys_user?')) return [200, { result: [{ sys_id: 'usr1' }] }];
    return [200, { result: [] }];
  });
  await createServiceNowProvider(cfg, f).upsert({ ...ticket, assignee_name: 'Imran Shaikh' }, null);
  const b = JSON.parse(f.calls.find((c) => c.method === 'POST').body);
  assert.equal(b.assignment_group, 'grp1'); assert.equal(b.assigned_to, 'usr1');
  assert.ok(f.calls.some((c) => /name%3DPlant%20Maintenance|name=Plant%20Maintenance/.test(c.url)));
});

test('servicenow: updates the existing Incident and sends close fields when resolved', async () => {
  const f = fake(() => [200, { result: { sys_id: 'abc', number: 'INC0010001', state: '6' } }]);
  const r = await createServiceNowProvider(cfg, f).upsert({ ...ticket, status: 'resolved' }, { external_id: 'abc' });
  assert.equal(f.calls[0].method, 'PATCH');
  assert.equal(JSON.parse(f.calls[0].body).close_code, 'Resolved – Permanent Fix Applied');
  assert.equal(r.external_status, 'Resolved');
});

test('servicenow: Resolved state maps back to resolved', async () => {
  const f = fake(() => [200, { result: { sys_id: 'abc', number: 'INC0010001', state: '6' } }]);
  assert.equal((await createServiceNowProvider(cfg, f).fetchStatus({ external_id: 'abc' })).local_status, 'resolved');
});

test('servicenow: retries with an older resolution code when the instance rejects the newer one', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push(JSON.parse(init.body ?? '{}'));
    if (calls.length === 1) return { ok: false, status: 403, text: async () => JSON.stringify({ error: { message: 'Operation Failed', detail: 'Data Policy Exception: The following fields are mandatory: Resolution code' } }) };
    return { ok: true, status: 201, text: async () => JSON.stringify({ result: { sys_id: 's1', number: 'INC1', state: '6' } }) };
  };
  const { createServiceNowProvider } = await import('../src/crm/servicenow.js');
  const p = createServiceNowProvider({ instanceUrl: 'https://x.service-now.com', username: 'u', password: 'p', timeoutMs: 1000 }, fetchImpl);
  const r = await p.upsert({ id: 'MT-9', machine_name: 'Line 2', description: 'jam', status: 'resolved', priority: 'high', worker_id: 'W-1' }, { external_id: 's1' });
  assert.equal(r.external_number, 'INC1');
  assert.equal(calls[0].close_code, 'Resolved – Permanent Fix Applied');
  assert.equal(calls[1].close_code, 'Solution provided');
});
