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
  assert.equal(f.calls[1].method, 'POST');
  const b = JSON.parse(f.calls[1].body);
  assert.equal(b.urgency, '1'); assert.equal(b.correlation_display, 'KamSathi'); assert.match(b.description, /Recurring fault/);
  assert.match(f.calls[1].headers.authorization, /^Basic /);
});

test('servicenow: updates the existing Incident and sends close fields when resolved', async () => {
  const f = fake(() => [200, { result: { sys_id: 'abc', number: 'INC0010001', state: '6' } }]);
  const r = await createServiceNowProvider(cfg, f).upsert({ ...ticket, status: 'resolved' }, { external_id: 'abc' });
  assert.equal(f.calls[0].method, 'PATCH');
  assert.equal(JSON.parse(f.calls[0].body).close_code, 'Solution provided');
  assert.equal(r.external_status, 'Resolved');
});

test('servicenow: Resolved state maps back to resolved', async () => {
  const f = fake(() => [200, { result: { sys_id: 'abc', number: 'INC0010001', state: '6' } }]);
  assert.equal((await createServiceNowProvider(cfg, f).fetchStatus({ external_id: 'abc' })).local_status, 'resolved');
});
