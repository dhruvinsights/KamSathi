import { config } from './config.js';
import { createStore } from './store/index.js';
import { seed, seedAvatars, seedWorkplace } from './seed.js';
import { createApp } from './app.js';

const store = createStore(config);
if (await seed(store)) console.log(`Seeded demo plant data (${store.kind})`);
else if (await seedWorkplace(store)) console.log(`Added HR, complaints and company knowledge demo data (${store.kind})`);
if (await seedAvatars(store)) console.log('Added profile avatars for demo workers');

const { app } = createApp({ store, config });
const server = app.listen(config.port, '0.0.0.0', () => {
  console.log(`KamSathi Ops API listening on :${config.port} (store: ${store.kind})`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => server.close(() => process.exit(0)));
}
