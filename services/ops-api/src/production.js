/**
 * Settings that must be right before the API serves real traffic. In production a missing or
 * default secret stops the server at start-up instead of running wide open.
 */
const WEAK_KEYS = new Set(['dev-service-key', 'test-key', 'changeme', '']);

export function productionProblems(config) {
  if (!config.production) return [];
  const problems = [];
  if (WEAK_KEYS.has(config.serviceKey) || config.serviceKey.length < 24) {
    problems.push('OPS_SERVICE_KEY must be a random secret of at least 24 characters (deploy/gcp.sh creates one in Secret Manager)');
  }
  if (config.store !== 'firestore') problems.push('STORE must be firestore in production (memory loses all data on restart)');
  if (!config.firebaseProjectId) problems.push('FIREBASE_PROJECT_ID is required to verify sign-in tokens');
  if (config.allowPinLogin) problems.push('ALLOW_PIN_LOGIN must be false in production (seeded PINs are public)');
  if (!config.corsOrigins.length) problems.push('CORS_ORIGINS must list the admin portal origin(s), e.g. https://<project>.web.app');
  return problems;
}
