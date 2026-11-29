import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../src/store/memory.js';
import { seed } from '../src/seed.js';
import { createApp } from '../src/app.js';
import { config as baseConfig } from '../src/config.js';

let server, base, store;
const config = { ...baseConfig, serviceKey: 'test-key', firebase: { verify: async () => ({ uid: 'new-supervisor-uid', email: 'admin@newco.example', email_verified: true, name: 'Asha Rao' }) } };

before(async () => {
  store = memoryStore();
  await seed(store);
  const { app } = createApp({ store, config });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const asAgent = (workerId, extra = {}) => ({
  'content-type': 'application/json', 'x-service-key': 'test-key', 'x-worker-id': workerId, 'x-session-id': 'sess-test', ...extra,
});
const call = async (method, path, { headers, body } = {}) => {
  const r = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};

test('rejects requests without credentials', async () => {
  assert.equal((await call('GET', '/v1/me/context')).status, 401);
  assert.equal((await call('GET', '/v1/me/context', { headers: { 'x-service-key': 'wrong', 'x-worker-id': 'W-101' } })).status, 401);
});

test('worker context includes assigned machine and shift', async () => {
  const { status, body } = await call('GET', '/v1/me/context', { headers: asAgent('W-101') });
  assert.equal(status, 200);
  assert.equal(body.worker.name, 'Dhruv Chaturvedi');
  assert.equal(body.shift.id, 'A');
  assert.deepEqual(body.assigned_machines.map((m) => m.id), ['PKG-L2']);
});

test('resolves Hindi, Hinglish and English machine names', async () => {
  for (const q of ['Packaging Line 2', 'पैकेजिंग लाइन २', 'packing line do', 'line two']) {
    const { body } = await call('GET', `/v1/machines/resolve?q=${encodeURIComponent(q)}`, { headers: asAgent('W-101') });
    assert.equal(body.matches[0]?.machine.id, 'PKG-L2', `query: ${q}`);
  }
  const { body } = await call('GET', '/v1/machines/resolve?q=line%203', { headers: asAgent('W-101') });
  assert.equal(body.matches[0].machine.id, 'PKG-L3');
});

test('refuses to create a ticket without worker confirmation', async () => {
  const r = await call('POST', '/v1/tickets', { headers: asAgent('W-101'), body: { machine_id: 'PKG-L2', description: 'Line band ho gayi' } });
  assert.equal(r.status, 409);
  assert.equal(r.body.error, 'confirmation_required');
});

test('flagship: recurring breakdown creates MT-1042 linked to MT-1039 and notifies supervisor', async () => {
  const r = await call('POST', '/v1/tickets', {
    headers: asAgent('W-101', { 'x-language': 'hi' }),
    body: { machine_id: 'PKG-L2', description: 'Packaging Line 2 phir se band ho gayi, aaj doosri baar', still_down: true, worker_confirmed: true },
  });
  assert.equal(r.status, 201);
  const { receipt, ticket } = r.body;
  assert.equal(receipt.ticket_id, 'MT-1042');
  assert.equal(receipt.priority, 'high');
  assert.equal(receipt.recurring, true);
  assert.deepEqual(receipt.linked_ticket_ids, ['MT-1039']);
  assert.equal(receipt.supervisor_notified, true);
  assert.equal(ticket.language, 'hi');

  const sup = await call('POST', '/v1/auth/login', { headers: { 'content-type': 'application/json' }, body: { worker_id: 'S-201', pin: '2010' } });
  const notes = await call('GET', '/v1/notifications', { headers: { authorization: `Bearer ${sup.body.token}` } });
  assert.ok(notes.body.some((n) => n.ref_id === 'MT-1042' && n.severity === 'high'));
});

test('worker can check own ticket status but not another worker\'s', async () => {
  const mine = await call('GET', '/v1/tickets/mt-1042', { headers: asAgent('W-101') });
  assert.equal(mine.status, 200);
  assert.equal(mine.body.assignee_name, 'Imran Shaikh');
  const other = await call('GET', '/v1/tickets/MT-1041', { headers: asAgent('W-101') });
  assert.equal(other.status, 403);
});

test('reassignment is auto-approved when policy conditions hold', async () => {
  const r = await call('POST', '/v1/reassignments', { headers: asAgent('W-101'), body: { reason: 'Line 2 down', worker_confirmed: true } });
  assert.equal(r.status, 201);
  assert.equal(r.body.reassignment.status, 'approved');
  assert.equal(r.body.reassignment.to_machine_id, 'PKG-L3');
  assert.equal(r.body.receipt.policy_ref, 'POL-REASSIGN-01');
});

test('reassignment needs supervisor when source machine is running', async () => {
  const r = await call('POST', '/v1/reassignments', { headers: asAgent('W-102'), body: { to_machine_id: 'LBL-02', reason: 'want to move', worker_confirmed: true } });
  assert.equal(r.status, 201);
  assert.equal(r.body.reassignment.status, 'pending_supervisor');
  assert.equal(r.body.policy_checks.source_machine_down_with_ticket, false);
});

test('policy search is grounded and returns nothing for unrelated queries', async () => {
  const fire = await call('GET', `/v1/policies/search?q=${encodeURIComponent('aag lag gayi kya karu')}`, { headers: asAgent('W-101') });
  assert.equal(fire.body.found, true);
  // The fire SOP is returned (the company's emergency numbers may rank alongside it).
  assert.ok(fire.body.results.some((r) => r.doc_id === 'SOP-SAFE-01'));
  const none = await call('GET', '/v1/policies/search?q=cricket%20score%20today', { headers: asAgent('W-101') });
  assert.equal(none.body.found, false);
});

test('every action is audited, including blocked ones', async () => {
  const sup = await call('POST', '/v1/auth/login', { headers: { 'content-type': 'application/json' }, body: { worker_id: 'S-201', pin: '2010' } });
  const audit = await call('GET', '/v1/audit?session_id=sess-test', { headers: { authorization: `Bearer ${sup.body.token}` } });
  const outcomes = new Set(audit.body.map((a) => `${a.action}:${a.outcome}`));
  assert.ok(outcomes.has('create_maintenance_ticket:success'));
  assert.ok(outcomes.has('create_maintenance_ticket:needs_confirmation'));
  assert.ok(outcomes.has('get_ticket_status:denied'));
});

test('signup: pending until a supervisor approves, then the worker can sign in', async () => {
  const json = { 'content-type': 'application/json' };
  const opts = await call('GET', '/v1/auth/signup-options');
  assert.equal(opts.status, 200);
  assert.ok(opts.body.sites.some((s) => s.id === 'PUN-01'));
  assert.deepEqual(opts.body.sites.find((s) => s.id === 'PUN-01').supervisors, [{ id: 'S-201', name: 'Meena Kulkarni' }]);
  assert.ok(opts.body.departments.includes('Packaging'));

  const form = { worker_id: 'w-150', name: 'Kavita Rao', phone: '98765 43210', department: 'Packaging', site_id: 'PUN-01', shift_id: 'B', preferred_language: 'hinglish', spoken_languages: ['hinglish', 'hi', 'mr'], pin: '4321' };
  assert.equal((await call('POST', '/v1/auth/signup', { headers: json, body: { ...form, pin: '12' } })).status, 400);
  assert.equal((await call('POST', '/v1/auth/signup', { headers: json, body: { ...form, worker_id: 'W-151', spoken_languages: [] } })).status, 400);
  assert.equal((await call('POST', '/v1/auth/signup', { headers: json, body: { ...form, worker_id: 'W-151', spoken_languages: ['xx'] } })).status, 400);
  assert.equal((await call('POST', '/v1/auth/signup', { headers: json, body: { ...form, worker_id: 'W-151', spoken_languages: ['mr'] } })).status, 400);
  const r = await call('POST', '/v1/auth/signup', { headers: json, body: form });
  assert.equal(r.status, 201);
  assert.deepEqual(r.body, { worker_id: 'W-150', status: 'pending', supervisor_id: 'S-201' });
  assert.equal((await call('POST', '/v1/auth/signup', { headers: json, body: form })).status, 409);

  const pending = await call('POST', '/v1/auth/login', { headers: json, body: { worker_id: 'W-150', pin: '4321' } });
  assert.equal(pending.status, 403);
  assert.equal(pending.body.error, 'pending_approval');
  // Worker lists are never public.
  assert.ok([401, 404].includes((await call('GET', '/v1/auth/demo-profiles')).status));

  const sup = (await call('POST', '/v1/auth/login', { headers: json, body: { worker_id: 'S-201', pin: '2010' } })).body.token;
  const op = (await call('POST', '/v1/auth/login', { headers: json, body: { worker_id: 'W-101', pin: '1010' } })).body.token;
  assert.equal((await call('GET', '/v1/signups', { headers: { authorization: `Bearer ${op}` } })).status, 403);
  const list = await call('GET', '/v1/signups', { headers: { authorization: `Bearer ${sup}` } });
  assert.deepEqual(list.body.map((w) => w.id), ['W-150']);
  assert.deepEqual(list.body[0].spoken_languages, ['hinglish', 'hi', 'mr']);
  const notes = await call('GET', '/v1/notifications', { headers: { authorization: `Bearer ${sup}` } });
  assert.ok(notes.body.some((n) => n.ref_id === 'W-150'));

  const d = await call('POST', '/v1/signups/W-150/decision', { headers: { ...json, authorization: `Bearer ${sup}` }, body: { approve: true } });
  assert.equal(d.status, 200);
  assert.equal(d.body.status, 'active');
  const ok = await call('POST', '/v1/auth/login', { headers: json, body: { worker_id: 'W-150', pin: '4321' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.worker.supervisor_id, 'S-201');
  assert.equal(ok.body.worker.preferred_language, 'hinglish');
  assert.deepEqual(ok.body.worker.spoken_languages, ['hinglish', 'hi', 'mr']);

  const legacy = { ...form, worker_id: 'W-151', preferred_language: 'mr', spoken_languages: undefined };
  assert.equal((await call('POST', '/v1/auth/signup', { headers: json, body: legacy })).status, 201);
  const workers = await call('GET', '/v1/workers', { headers: { authorization: `Bearer ${sup}` } });
  assert.deepEqual(workers.body.find((w) => w.id === 'W-151').spoken_languages, ['mr']);
});

test('a Google account can create its own supervisor workspace', async () => {
  const token = `${'x'.repeat(210)}.payload.signature`;
  const response = await call('POST', '/v1/auth/supervisor-onboarding', {
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: { company_name: 'Newco Manufacturing', site_name: 'Pune Works', city: 'Pune' },
  });
  assert.equal(response.status, 201);
  assert.equal(response.body.worker.name, 'Asha Rao');
  assert.equal(response.body.worker.role, 'supervisor');
  assert.equal(response.body.worker.status, 'active');
  const options = await call('GET', '/v1/auth/signup-options');
  assert.ok(options.body.sites.some((s) => s.name === 'Pune Works' && s.supervisors.some((sup) => sup.id === response.body.worker.id)));
  assert.equal((await call('POST', '/v1/auth/supervisor-onboarding', {
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: { company_name: 'Another Company', site_name: 'Plant 2', city: 'Pune' },
  })).status, 409);
});

test('signup requests are visible and actionable only by the selected supervisor', async () => {
  await store.set('workers', 'S-202', {
    id: 'S-202', name: 'Anita Joshi', role: 'supervisor', site_id: 'PUN-01', department: 'Administration',
    shift_id: 'A', preferred_language: 'en', skills: [], supervisor_id: null, status: 'active',
  });
  const signup = await call('POST', '/v1/auth/signup', {
    headers: { 'content-type': 'application/json' },
    body: { worker_id: 'W-152', name: 'Ravi Shah', phone: '9876543210', department: 'Packaging', site_id: 'PUN-01', supervisor_id: 'S-202', shift_id: 'A', preferred_language: 'hi', spoken_languages: ['hi'], pin: '4321' },
  });
  assert.equal(signup.status, 201);
  assert.equal((await call('GET', '/v1/signups', { headers: asAgent('S-201') })).body.some((w) => w.id === 'W-152'), false);
  assert.equal((await call('GET', '/v1/signups', { headers: asAgent('S-202') })).body.some((w) => w.id === 'W-152'), true);
  assert.equal((await call('POST', '/v1/signups/W-152/decision', { headers: { ...asAgent('S-201'), 'content-type': 'application/json' }, body: { approve: true } })).status, 403);
  assert.equal((await call('POST', '/v1/signups/W-152/decision', { headers: { ...asAgent('S-202'), 'content-type': 'application/json' }, body: { approve: true } })).status, 200);
});

test('voice CRM: no CRM connected gives a clear answer; operators cannot see deals; writes need a yes', async () => {
  const sup = { 'x-service-key': 'test-key', 'x-worker-id': 'S-201', 'x-session-id': 'sess-test' };
  const s = await call('GET', '/v1/crm/search?q=Sahyadri', { headers: sup });
  assert.equal(s.status, 409);
  assert.equal(s.body.error, 'crm_not_connected');
  assert.equal((await call('GET', '/v1/crm/overview?account=Deccan', { headers: asAgent('W-101') })).status, 403);
  assert.equal((await call('GET', '/v1/crm/list?kind=pipeline', { headers: asAgent('W-101') })).status, 403);
  const w = await call('POST', '/v1/crm/records', { headers: { ...sup, 'content-type': 'application/json' }, body: { type: 'Case', fields: { Subject: 'x' } } });
  assert.equal(w.body.error, 'confirmation_required');
});
