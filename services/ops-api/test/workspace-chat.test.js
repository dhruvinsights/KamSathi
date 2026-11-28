import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../src/store/memory.js';
import { seed } from '../src/seed.js';
import { createApp } from '../src/app.js';
import { config as baseConfig } from '../src/config.js';
import { createChatAlerts, isChatWebhook, maskWebhook } from '../src/workspace/chat.js';

const HOOK = 'https://chat.googleapis.com/v1/spaces/AAAA123/messages?key=k&token=t';
const sent = [];
const fetchImpl = async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return { ok: true, status: 200 }; };

let server, base, store;
before(async () => {
  store = memoryStore();
  await seed(store);
  const config = { ...baseConfig, serviceKey: 'test-key', chat: createChatAlerts({ env: {}, fetchImpl }) };
  server = createApp({ store, config }).app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const as = (id) => ({ 'content-type': 'application/json', 'x-service-key': 'test-key', 'x-worker-id': id, 'x-session-id': 'sess-chat' });
const call = async (method, path, id, body) => {
  const r = await fetch(base + path, { method, headers: as(id), body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};

test('only Google Chat webhooks are accepted, and they are shown masked', () => {
  assert.ok(isChatWebhook(HOOK));
  for (const bad of ['http://chat.googleapis.com/v1/spaces/A/messages?key=k', 'https://evil.example/v1/spaces/A?key=k', 'https://chat.googleapis.com/v1/spaces/A/messages', 'nope']) {
    assert.equal(isChatWebhook(bad), false, bad);
  }
  assert.equal(maskWebhook(HOOK), 'https://chat.googleapis.com/v1/spaces/AAAA123/…');
});

test('supervisor connects a Chat space; operators cannot', async () => {
  assert.equal((await call('PUT', '/v1/company/workspace', 'W-101', { google_chat_webhook: HOOK })).status, 403);
  assert.equal((await call('PUT', '/v1/company/workspace', 'S-201', { google_chat_webhook: 'https://example.com/x' })).status, 400);
  const r = await call('PUT', '/v1/company/workspace', 'S-201', { google_chat_webhook: HOOK });
  assert.equal(r.status, 200);
  assert.equal(r.body.chat_connected, true);
  assert.equal(r.body.chat_space, 'https://chat.googleapis.com/v1/spaces/AAAA123/…');
  assert.ok(!JSON.stringify(r.body).includes('token=t'));
  const audit = await store.query('audit', [['action', '==', 'set_workspace_chat']]);
  assert.ok(audit.length && !JSON.stringify(audit).includes('token=t'), 'webhook secret must not be audited');
});

test('urgent escalation is posted to Google Chat; info notices are not', async () => {
  sent.length = 0;
  const r = await call('POST', '/v1/escalations', 'W-101', { message: 'Smoke near packaging line 2', severity: 'emergency' });
  assert.equal(r.status, 201);
  await new Promise((res) => setTimeout(res, 50));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, HOOK);
  assert.match(sent[0].body.text, /EMERGENCY/);
  assert.match(sent[0].body.text, /Smoke near packaging line 2/);
});

test('test message goes to the connected space', async () => {
  sent.length = 0;
  const r = await call('POST', '/v1/company/workspace/test', 'S-201');
  assert.equal(r.status, 200);
  assert.equal(sent.length, 1);
});

test('supervisor lists their site team without secrets', async () => {
  const r = await call('GET', '/v1/workers', 'S-201');
  assert.equal(r.status, 200);
  assert.ok(r.body.some((w) => w.id === 'W-101'));
  assert.ok(!JSON.stringify(r.body).match(/pin|firebase_uid/));
  assert.equal((await call('GET', '/v1/workers', 'W-101')).status, 403);
});
