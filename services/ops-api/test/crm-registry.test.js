import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../src/store/memory.js';
import { createCrm, storeLinkStore } from '../src/crm/index.js';

const ticket = { id: 'MT-1042', machine_id: 'PKG-L2', worker_id: 'W-101', description: 'x', priority: 'high', status: 'open', linked_ticket_ids: [] };
const fakeProvider = (name, impl = {}) => ({ name, label: name, configured: true,
  upsert: async () => ({ external_id: `${name}-1`, external_number: `${name.toUpperCase()}-001`, external_status: 'New' }),
  fetchStatus: async () => ({ external_number: `${name.toUpperCase()}-001`, external_status: 'Closed', local_status: 'resolved' }),
  health: async () => ({}), ...impl });
const providers = {
  salesforce: { label: 'Salesforce', record: 'Case', prefix: 'SALESFORCE', config: () => ({}), create: () => fakeProvider('salesforce') },
  servicenow: { label: 'ServiceNow', record: 'Incident', prefix: 'SERVICENOW', config: () => ({}), create: () => fakeProvider('servicenow') },
};

test('each company syncs to the CRM it chose', async () => {
  const crm = createCrm({ store: storeLinkStore(memoryStore()), env: {}, providers });
  assert.equal((await crm.syncTicket({ id: 'A', crm_provider: 'salesforce' }, ticket)).provider, 'salesforce');
  assert.equal((await crm.syncTicket({ id: 'B', crm_provider: 'servicenow' }, { ...ticket, id: 'MT-2001' })).provider, 'servicenow');
  assert.equal(await crm.syncTicket({ id: 'C', crm_provider: 'none' }, ticket), null);
});

test('status comes back from the CRM the ticket was synced to', async () => {
  const crm = createCrm({ store: storeLinkStore(memoryStore()), env: {}, providers });
  const co = { id: 'A', crm_provider: 'servicenow' };
  await crm.syncTicket(co, ticket);
  const r = await crm.pullStatus(co, 'MT-1042');
  assert.equal(r.provider, 'servicenow');
  assert.equal(r.local_status, 'resolved');
});

test('a CRM failure never throws and is recorded', async () => {
  const store = storeLinkStore(memoryStore());
  const broken = { ...providers, salesforce: { ...providers.salesforce, create: () => fakeProvider('salesforce', { upsert: async () => { throw new Error('down'); } }) } };
  const crm = createCrm({ store, env: {}, providers: broken });
  assert.equal(await crm.syncTicket({ id: 'A', crm_provider: 'salesforce' }, ticket), null);
  assert.match((await store.get('MT-1042', 'salesforce')).last_error, /down/);
});

test('a company with mirrors gets the ticket in every CRM', async () => {
  const links = storeLinkStore(memoryStore());
  const crm = createCrm({ store: links, env: {}, providers });
  const co = { id: 'A', crm_provider: 'salesforce', crm_mirrors: ['servicenow', 'salesforce'] };
  const r = await crm.syncTicket(co, ticket);
  assert.equal(r.provider, 'salesforce');
  assert.deepEqual(r.all.map((l) => l.provider), ['salesforce', 'servicenow']);
  assert.equal((await links.get('MT-1042', 'servicenow')).external_number, 'SERVICENOW-001');
  assert.equal((await crm.pullStatus(co, 'MT-1042')).provider, 'salesforce');
  const h = await crm.health(co);
  assert.deepEqual(h.mirrors.map((m) => m.provider), ['servicenow']);
});

test('one CRM failing does not stop the mirror', async () => {
  const links = storeLinkStore(memoryStore());
  const broken = { ...providers, salesforce: { ...providers.salesforce, create: () => fakeProvider('salesforce', { upsert: async () => { throw new Error('down'); } }) } };
  const crm = createCrm({ store: links, env: {}, providers: broken });
  const r = await crm.syncTicket({ id: 'A', crm_provider: 'salesforce', crm_mirrors: ['servicenow'] }, ticket);
  assert.equal(r.provider, 'servicenow');
  assert.match((await links.get('MT-1042', 'salesforce')).last_error, /down/);
});
