import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { createSalesforce, salesforceConfig } from '../src/salesforce.js';

const cfg = { ...salesforceConfig({ SALESFORCE_INSTANCE_URL: 'https://example.my.salesforce.com', SALESFORCE_ACCESS_TOKEN: '00Dtest' }) };
const ticket = { id: 'MT-1042', machine_id: 'PKG-L2', worker_id: 'W-101', description: 'Line 2 band', symptom: 'jam',
  priority: 'high', status: 'assigned', recurring: true, linked_ticket_ids: ['MT-1039'], language: 'hi' };

function fakeFetch(handler) {
  const calls = [];
  const f = async (url, init = {}) => { calls.push({ url, ...init }); const [status, body] = handler(url, init); return new Response(body == null ? '' : JSON.stringify(body), { status }); };
  f.calls = calls;
  return f;
}

test('disabled without configuration', () => {
  assert.equal(salesforceConfig({}).enabled, false);
  assert.equal(cfg.enabled, true);
});

test('upserts the case by external id and maps fields', async () => {
  const f = fakeFetch((url, init) => init.method === 'PATCH' ? [201, { id: '500X', success: true }] : [200, { CaseNumber: '00001004', Status: 'New' }]);
  const sf = createSalesforce(openDb(':memory:'), cfg, f);
  const r = await sf.syncTicket(ticket, { machineName: 'Packaging Line 2' });
  assert.deepEqual(r, { case_id: '500X', case_number: '00001004', case_status: 'New' });
  assert.match(f.calls[0].url, /\/sobjects\/Case\/KamSathi_Ticket_Id__c\/MT-1042$/);
  const body = JSON.parse(f.calls[0].body);
  assert.equal(body.Priority, 'High');
  assert.equal(body.Origin, 'Voice');
  assert.equal(body.Recurring_Fault__c, true);
  assert.equal(body.Linked_Tickets__c, 'MT-1039');
  assert.equal(f.calls[0].headers.authorization, 'Bearer 00Dtest');
});

test('maps a Closed case back to resolved', async () => {
  const f = fakeFetch((url, init) => init.method === 'PATCH' ? [201, { id: '500X' }] : [200, { CaseNumber: '00001004', Status: 'Closed' }]);
  const sf = createSalesforce(openDb(':memory:'), cfg, f);
  await sf.syncTicket(ticket);
  assert.equal((await sf.pullStatus('MT-1042')).local_status, 'resolved');
});

test('a Salesforce outage never throws', async () => {
  const f = async () => { throw new Error('network down'); };
  const sf = createSalesforce(openDb(':memory:'), cfg, f);
  assert.equal(await sf.syncTicket(ticket), null);
  assert.match(sf.link('MT-1042').last_error, /network down/);
});
