import { test } from 'node:test';
import assert from 'node:assert/strict';
import { productionProblems } from '../src/production.js';
import { memoryStore } from '../src/store/memory.js';
import { seed } from '../src/seed.js';
import { createApp } from '../src/app.js';
import { config as baseConfig } from '../src/config.js';

const good = { production: true, serviceKey: 'x'.repeat(32), store: 'firestore', firebaseProjectId: 'p', allowPinLogin: false, corsOrigins: ['https://p.web.app'] };

test('development has no production requirements', () => {
  assert.deepEqual(productionProblems({ ...good, production: false, serviceKey: 'dev-service-key', store: 'memory' }), []);
});

test('production refuses default secrets, memory store, PIN login and open CORS', () => {
  assert.deepEqual(productionProblems(good), []);
  const p = productionProblems({ ...good, serviceKey: 'dev-service-key', store: 'memory', firebaseProjectId: null, allowPinLogin: true, corsOrigins: [] });
  assert.equal(p.length, 5);
  assert.equal(productionProblems({ ...good, serviceKey: 'short-key' }).length, 1);
});

test('CORS allows only the listed portal origin', async () => {
  const store = memoryStore(); await seed(store);
  const server = createApp({ store, config: { ...baseConfig, serviceKey: 'k', corsOrigins: ['https://portal.example'] } }).app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const url = `http://127.0.0.1:${server.address().port}/health`;
  const ok = await fetch(url, { headers: { origin: 'https://portal.example' } });
  const bad = await fetch(url, { headers: { origin: 'https://evil.example' } });
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://portal.example');
  assert.equal(bad.headers.get('access-control-allow-origin'), null);
  server.close();
});
