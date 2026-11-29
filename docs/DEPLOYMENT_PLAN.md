# KamSathi deployment plan

## Current state verified in the repository

- `apps/dashboard` is a Vite/React static web app; there is no Firebase Hosting build target or Hosting rewrite yet.
- `services/ops-api` has a production Dockerfile and supports `STORE=firestore`, but the current local API is `STORE=memory`.
- `services/agent` has a production Dockerfile and serves Gemini Live voice over WebSocket.
- `firebase.json` currently configures Firestore rules only.
- The Ops API uses Express `cors()` without an origin allowlist. The agent uses FastAPI CORS with `allow_origins=["*"]`. These defaults must be tightened for production browser access.

## Proposed first production topology

1. **Firebase Hosting** serves the built admin dashboard and provides HTTPS/static CDN delivery.
2. **Cloud Run, Mumbai (`asia-south1`)** runs separate `ops-api` and `agent` containers. Keep the agent's WebSocket route on its Cloud Run HTTPS URL unless a Hosting proxy path is verified to preserve WebSockets.
3. **Cloud Firestore** replaces the current memory store so signups, approvals, and HR requests survive restarts and service scaling.
4. **Firebase Authentication** remains the user identity provider. Cloud Run uses dedicated service identities with least-privilege Firestore access; connector and Gemini credentials go in Secret Manager, not in images or `.env` commits.
5. The Android APK remains a separately shared artifact. Its API and voice URLs are production HTTPS endpoints configured at build time.

For the browser dashboard, a Firebase Hosting rewrite for `/v1/**` (and health/agent paths only if needed) to the Ops API can make dashboard requests same-origin and avoid browser CORS. For direct Cloud Run URLs, allow only the deployed Hosting origins and local development origins. CORS is a browser rule; native Android requests do not rely on it, but still require Firebase authentication, authorization, input validation, and abuse protection.

The voice WebSocket needs a suitable Cloud Run request timeout, client reconnect handling, and a concurrency setting measured against audio load. Cloud Run documents WebSocket requests as subject to the service timeout and session affinity as best-effort, so reconnects must work even if a new socket lands on another instance.

## Delivery sequence

1. Rotate the exposed Gemini and ServiceNow credentials; add replacement values to Secret Manager.
2. Enable billing and required APIs on the intended Google Cloud project. The hackathon page says shortlisted teams receive $100 Cloud credits; do not treat Cloud Run as unconditionally free or assume credits are already active.
3. Provision Firestore and rules; replace `memory` with `firestore`; migrate/seed only clearly marked demo data.
4. Add origin allowlists and production authentication/App Check and rate-limit checks. Keep PIN demo sign-in disabled in production.
5. Build/publish the two Cloud Run images with service-specific env/secrets and health checks; deploy the static dashboard to Firebase Hosting with the API rewrite.
6. Build an APK with HTTPS API/agent URLs, then test sign-in, persistence across restarts, leave approval, real connector writes, voice reconnects, and browser CORS from the hosted dashboard.
7. Record the hosted URL, APK checksum, deployment revision, and a short end-to-end demo for submission.

## Hackathon fit to resolve before final submission

The current [Build with Gemini page](https://hack2skill.com/event/buildwithgemini/) describes the build phase as a prototype on **Gemini Enterprise** and scores Gemini Enterprise capability at 25%+. The repository currently uses the Gemini API through the ADK agent. Confirm that this implementation meets the event's Gemini Enterprise requirement before claiming compliance; hosting on Google Cloud alone does not establish that.
