import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSalesforceProvider, salesforceConfig } from '../src/crm/salesforce.js';

const cfg = salesforceConfig({ SALESFORCE_INSTANCE_URL: 'https://example.my.salesforce.com', SALESFORCE_ACCESS_TOKEN: '00Dtest' });
const ticket = { id: 'MT-1042', machine_id: 'PKG-L2', machine_name: 'Packaging Line 2', worker_id: 'W-101', description: 'Line 2 band',
  symptom: 'jam', priority: 'high', status: 'assigned', recurring: true, linked_ticket_ids: ['MT-1039'], language: 'hi' };
const fake = (handler) => { const calls = []; const f = async (url, init = {}) => { calls.push({ url, ...init }); const [s, b] = handler(url, init); return new Response(b == null ? '' : JSON.stringify(b), { status: s }); }; f.calls = calls; return f; };

test('salesforce: not configured without credentials', () => {
  assert.equal(salesforceConfig({}).configured, false);
  assert.equal(cfg.configured, true);
});

test('salesforce: upserts Case by external id and maps fields', async () => {
  const f = fake((url, init) => init.method === 'PATCH' ? [201, { id: '500X' }] : [200, { CaseNumber: '00001004', Status: 'New' }]);
  const r = await createSalesforceProvider(cfg, f).upsert(ticket, null);
  assert.deepEqual(r, { external_id: '500X', external_number: '00001004', external_status: 'New' });
  const up = f.calls.find((c) => c.method === 'PATCH');
  assert.match(up.url, /\/sobjects\/Case\/KamSathi_Ticket_Id__c\/MT-1042$/);
  const b = JSON.parse(up.body);
  assert.equal(b.Priority, 'High'); assert.equal(b.Origin, 'Voice'); assert.equal(b.Linked_Tickets__c, 'MT-1039');
});

test('salesforce: a new Case is owned by the technician, else the maintenance queue; updates keep the owner', async () => {
  const owner = (records) => fake((url, init) => {
    if (init.method === 'PATCH') return [201, { id: '500X' }];
    if (url.includes('/query')) return [200, { records: records(decodeURIComponent(url)) }];
    return [200, { CaseNumber: '00001004', Status: 'New' }];
  });
  let f = owner((u) => (u.includes("Name='Imran Shaikh'") ? [{ Id: '005TECH' }] : [{ Id: '00GQUEUE' }]));
  await createSalesforceProvider(cfg, f).upsert({ ...ticket, assignee_name: 'Imran Shaikh' }, null);
  assert.equal(JSON.parse(f.calls.find((c) => c.method === 'PATCH').body).OwnerId, '005TECH');
  f = owner((u) => (u.includes('FROM Group') ? [{ Id: '00GQUEUE' }] : []));
  await createSalesforceProvider(cfg, f).upsert({ ...ticket, assignee_name: 'Nobody Here' }, null);
  assert.equal(JSON.parse(f.calls.find((c) => c.method === 'PATCH').body).OwnerId, '00GQUEUE');
  f = owner(() => [{ Id: '005TECH' }]);
  await createSalesforceProvider(cfg, f).upsert({ ...ticket, assignee_name: 'Imran Shaikh' }, { external_id: '500X' });
  assert.equal(JSON.parse(f.calls.find((c) => c.method === 'PATCH').body).OwnerId, undefined);
});

test('salesforce: Closed maps back to resolved', async () => {
  const f = fake(() => [200, { CaseNumber: '00001004', Status: 'Closed' }]);
  assert.equal((await createSalesforceProvider(cfg, f).fetchStatus({ external_id: '500X' })).local_status, 'resolved');
});

test('salesforce: a Case is still created when the owner cannot be set', async () => {
  let tries = 0;
  const f = fake((url, init) => {
    if (init.method === 'PATCH') {
      tries++;
      return JSON.parse(init.body).OwnerId ? [400, [{ message: 'insufficient access rights on cross-reference id', errorCode: 'INSUFFICIENT_ACCESS_ON_CROSS_REFERENCE_ENTITY' }]] : [201, { id: '500Y' }];
    }
    if (url.includes('/query')) return [200, { records: [{ Id: '005TECH' }] }];
    return [200, { CaseNumber: '00001020', Status: 'New' }];
  });
  const r = await createSalesforceProvider(cfg, f).upsert({ ...ticket, assignee_name: 'Imran Shaikh' }, null);
  assert.equal(tries, 2); assert.equal(r.external_number, '00001020');
});
