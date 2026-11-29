/**
 * Firebase Authentication: verifies ID tokens from the app and control room.
 *
 * With Google credentials (gcloud ADC locally, the service account on Cloud Run) tokens are also
 * checked for revocation. Without credentials (a teammate's laptop) the token signature, expiry,
 * audience and issuer are still verified against Google's public keys.
 */
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { initializeApp, getApps, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export function hasGoogleCredentials(env = process.env) {
  if (env.GOOGLE_APPLICATION_CREDENTIALS) return true;
  if (env.K_SERVICE || env.GOOGLE_CLOUD_PROJECT_RUNTIME) return true; // Cloud Run / GCP runtime
  const gcloudDir = env.CLOUDSDK_CONFIG ?? join(homedir(), '.config', 'gcloud');
  return existsSync(join(gcloudDir, 'application_default_credentials.json'));
}

export function firebaseAuth(projectId) {
  if (!projectId) return null;
  const withCreds = hasGoogleCredentials();
  const name = withCreds ? 'kamsathi' : 'kamsathi-public';
  const app = getApps().find((a) => a.name === name)
    ?? initializeApp(withCreds ? { credential: applicationDefault(), projectId } : { projectId }, name);
  const auth = getAuth(app);
  return {
    projectId,
    checksRevocation: withCreds,
    /** Returns { uid, email, email_verified } or throws. */
    async verify(idToken) {
      const d = await auth.verifyIdToken(idToken, withCreds);
      return { uid: d.uid, email: d.email?.toLowerCase() ?? null, email_verified: !!d.email_verified, name: d.name ?? null };
    },
    auth,
  };
}

export const looksLikeJwt = (t) => typeof t === 'string' && t.split('.').length === 3 && t.length > 200;
