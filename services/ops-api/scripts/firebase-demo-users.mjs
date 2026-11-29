// Creates (or resets) Firebase Auth logins for selected seeded demo workers.
// Passwords are not kept in the repository: put selected worker IDs in
// services/ops-api/.demo-users.json (git-ignored), e.g. { "S-201": "…" }
// usage: FIREBASE_PROJECT_ID=... node scripts/firebase-demo-users.mjs
import { existsSync, readFileSync } from 'node:fs';
import { firebaseAuth } from '../src/auth/firebase.js';
import { DEMO_EMAILS } from '../src/seed.js';

const fb = firebaseAuth(process.env.FIREBASE_PROJECT_ID);
if (!fb) { console.error('Set FIREBASE_PROJECT_ID'); process.exit(1); }
const FILE = new URL('../.demo-users.json', import.meta.url);
if (!existsSync(FILE)) { console.error('Create services/ops-api/.demo-users.json with a password per worker id'); process.exit(1); }
const PASSWORDS = JSON.parse(readFileSync(FILE, 'utf8'));
const unknown = Object.keys(PASSWORDS).filter((id) => !DEMO_EMAILS[id]);
if (unknown.length) { console.error(`Unknown demo worker ID(s): ${unknown.join(', ')}`); process.exit(1); }
if (!Object.keys(PASSWORDS).length) { console.error('Add at least one worker ID and password to .demo-users.json'); process.exit(1); }
if (Object.values(PASSWORDS).some((password) => typeof password !== 'string' || password.length < 6)) {
  console.error('Every password must be a string with at least 6 characters'); process.exit(1);
}

for (const [workerId, password] of Object.entries(PASSWORDS)) {
  const email = DEMO_EMAILS[workerId];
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
