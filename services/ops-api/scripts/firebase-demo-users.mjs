// Creates (or resets) Firebase Auth logins for the seeded demo workers.
// Passwords are not kept in the repository: put them in services/ops-api/.demo-users.json (git-ignored),
// e.g. { "W-101": "…", "W-102": "…", "W-103": "…", "T-301": "…", "S-201": "…" }
// usage: FIREBASE_PROJECT_ID=... node scripts/firebase-demo-users.mjs
import { existsSync, readFileSync } from 'node:fs';
import { firebaseAuth } from '../src/auth/firebase.js';
import { DEMO_EMAILS } from '../src/seed.js';

const fb = firebaseAuth(process.env.FIREBASE_PROJECT_ID);
if (!fb) { console.error('Set FIREBASE_PROJECT_ID'); process.exit(1); }
const FILE = new URL('../.demo-users.json', import.meta.url);
if (!existsSync(FILE)) { console.error('Create services/ops-api/.demo-users.json with a password per worker id'); process.exit(1); }
const PASSWORDS = JSON.parse(readFileSync(FILE, 'utf8'));

for (const [workerId, email] of Object.entries(DEMO_EMAILS)) {
  const password = PASSWORDS[workerId];
  try {
    const u = await fb.auth.getUserByEmail(email).catch(() => null);
    if (u) await fb.auth.updateUser(u.uid, { password, emailVerified: true });
    else await fb.auth.createUser({ email, password, emailVerified: true, displayName: workerId });
    console.log(`${u ? 'updated' : 'created'} ${email}`);
  } catch (e) {
    console.error(`${email}: ${e.code ?? e.message}`);
    process.exitCode = 1;
  }
}
