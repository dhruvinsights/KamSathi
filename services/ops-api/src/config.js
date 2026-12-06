import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Cloud Run sets K_SERVICE; NODE_ENV=production covers other hosts.
const production = !!process.env.K_SERVICE || process.env.NODE_ENV === 'production';

export const config = {
  production,
  port: Number(process.env.PORT ?? 8090),
  // STORE=firestore (production, needs FIREBASE_PROJECT_ID) or STORE=memory (tests, offline demos).
  store: process.env.STORE ?? 'memory',
  firestorePrefix: process.env.FIRESTORE_PREFIX ?? '',
  policiesDir: process.env.OPS_POLICIES_DIR ?? join(root, 'data', 'policies'),
  // Shared secret the agent service uses to act on behalf of an authenticated worker.
  serviceKey: process.env.OPS_SERVICE_KEY ?? 'dev-service-key',
  recurringWindowDays: Number(process.env.RECURRING_WINDOW_DAYS ?? 7),
  /** Within this window the same report updates the existing record instead of creating a duplicate. */
  duplicateWindowHours: Number(process.env.DUPLICATE_WINDOW_HOURS ?? 24),
  defaultCrm: process.env.CRM_PROVIDER ?? 'none',
  // Extra CRMs every ticket is also copied to, comma-separated (e.g. CRM_MIRRORS=servicenow).
  defaultCrmMirrors: (process.env.CRM_MIRRORS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID ?? null,
  knowledgeEmbeddings: process.env.ENABLE_KNOWLEDGE_EMBEDDINGS === 'true',
  googleCloudProject: process.env.GOOGLE_CLOUD_PROJECT ?? process.env.FIREBASE_PROJECT_ID ?? null,
  googleCloudLocation: process.env.GOOGLE_CLOUD_LOCATION ?? 'global',
  knowledgeEmbeddingModel: process.env.KNOWLEDGE_EMBEDDING_MODEL ?? 'gemini-embedding-001',
  // The Worker ID + PIN login is kept for offline demos and tests; turn off in production.
  allowPinLogin: (process.env.ALLOW_PIN_LOGIN ?? (production ? 'false' : 'true')) !== 'false',
  // Browser origins allowed to call the API (the admin portal). Empty = any origin (development only).
  corsOrigins: (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  // One-click portal sign-in for hackathon judges (the judges' page never shows this account's password). Unset = off.
  judgePortalEmail: (process.env.JUDGE_PORTAL_EMAIL ?? '').trim().toLowerCase() || null,
  // Load the demo plant into an empty database. Turn off for a real customer deployment.
  seedDemo: (process.env.SEED_DEMO ?? 'true') !== 'false',
};
