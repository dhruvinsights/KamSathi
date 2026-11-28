/**
 * Firebase Authentication: verifies ID tokens from the app and control room.
 * Uses Application Default Credentials (gcloud locally, the service account on Cloud Run).
 */
import { initializeApp, getApps, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export function firebaseAuth(projectId) {
  if (!projectId) return null;
  const app = getApps().find((a) => a.name === 'kamsathi')
    ?? initializeApp({ credential: applicationDefault(), projectId }, 'kamsathi');
  const auth = getAuth(app);
  return {
    projectId,
    /** Returns { uid, email, email_verified } or throws. */
    async verify(idToken) {
      const d = await auth.verifyIdToken(idToken, true);
      return { uid: d.uid, email: d.email?.toLowerCase() ?? null, email_verified: !!d.email_verified };
    },
    auth,
  };
}

export const looksLikeJwt = (t) => typeof t === 'string' && t.split('.').length === 3 && t.length > 200;
