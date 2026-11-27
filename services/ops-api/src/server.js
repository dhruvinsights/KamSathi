import { config } from './config.js';
import { openDb } from './db.js';
import { seed } from './seed.js';
import { createApp } from './app.js';

const db = openDb(config.dbPath);
if (seed(db)) console.log('Seeded demo plant data');

const { app } = createApp({ db, config });
const server = app.listen(config.port, '0.0.0.0', () => {
  console.log(`KamSathi Ops API listening on :${config.port}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => server.close(() => { db.close(); process.exit(0); }));
}
