import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../src/store/memory.js';
import { seed } from '../src/seed.js';
import { createApp } from '../src/app.js';
import { config as base } from '../src/config.js';

// Stand-in for Firebase Admin: tokens are "jwt.<uid>.<email>" padded to look like a JWT.
const pad = 'x'.repeat(220);
const tok = (uid, email) => `h.${Buffer.from(JSON.stringify({ uid, email })).toString('base64url')}.${pad}`;
const firebase = { verify: async (t) => { const p = JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()); if (p.uid === 'bad') throw new Error('expired'); return { ...p, email_verified: true }; } };

let server, url;
before(async () => {
  const store = memoryStore(); await seed(store);
  server = createApp({ store, config: { ...base, serviceKey: 'k', firebase, allowPinLogin: false } }).app.listen(0);
  await new Promise((r) => server.once('listening', r));
  url = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
const get = (path, token) => fetch(url + path, { headers: { authorization: `Bearer ${token}` } });

test('a seeded worker signs in with Firebase and is linked by email', async () => {
  const r = await get('/v1/auth/session', tok('uid-ramesh', 'ramesh@kamsathi.demo'));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).worker.id, 'W-101');
  const ctx = await get('/v1/me/context', tok('uid-ramesh', 'other@x.demo')); // linked by uid now
  assert.equal(ctx.status, 200);
});

test('unknown account must complete signup, then waits for approval', async () => {
  assert.equal((await (await get('/v1/auth/session', tok('uid-new', 'new@kamsathi.demo'))).json()).error, 'not_registered');
  const s = await fetch(url + '/v1/auth/signup', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${tok('uid-new', 'new@kamsathi.demo')}` },
    body: JSON.stringify({ worker_id: 'W-150', name: 'Kavita Rao', phone: '9876543210', department: 'Packaging', site_id: 'PUN-01', shift_id: 'A', preferred_language: 'hi' }) });
  assert.equal(s.status, 201);
  const again = await get('/v1/auth/session', tok('uid-new', 'new@kamsathi.demo'));
  assert.equal((await again.json()).error, 'pending_approval');
});

test('expired tokens and PIN tokens are rejected when PIN login is off', async () => {
  assert.equal((await get('/v1/me/context', tok('bad', 'x@x.demo'))).status, 401);
  assert.equal((await get('/v1/me/context', 'W-101.fakesig')).status, 401);
});
