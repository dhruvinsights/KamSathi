# Deploy KamSathi to Google Cloud

One command deploys everything. It is safe to run again; each step creates or updates in place.

```bash
gcloud auth login                       # once
make gcp-deploy                         # = ./deploy/gcp.sh (project from .firebaserc, region asia-south1)
./deploy/gcp.sh --vertex                # Gemini on Vertex AI with the service account (no API keys)
./deploy/gcp.sh --project my-proj --region asia-south1 --skip-hosting
```

Before the first run: your local `services/agent/.env` (Gemini keys) and `services/ops-api/.env` (CRM
credentials, CRM choice) hold the values that go into Secret Manager, and `apps/dashboard/.env` holds the
Firebase web config the portal is built with. Nothing is committed.

## What gets created

| Piece | Where | Settings that matter |
|---|---|---|
| Ops API | Cloud Run `kamsathi-ops-api` | Firestore store, PIN login off, CORS limited to the portal, 1 warm instance, 60-min timeout for live updates |
| Agent (voice) | Cloud Run `kamsathi-agent` | WebSockets: session affinity, CPU always allocated, 60-min timeout, 1 warm instance, 2 vCPU / 1 GiB, 40 sessions per instance |
| Admin portal | Firebase Hosting `<project>-portal.web.app` | Built against the deployed API; security headers; long cache for assets |
| Product website | Firebase Hosting `<project>.web.app` | Static |
| Secrets | Secret Manager `kamsathi-*` | Service key (generated), Gemini keys, Salesforce / ServiceNow credentials |
| Identities | `kamsathi-ops@`, `kamsathi-agent@` | Least privilege (below) |

**Service accounts**
- `kamsathi-ops`: Firestore user, Firebase Auth viewer (token revocation checks), Vertex AI user (knowledge
  embeddings), Cloud Trace agent, secret accessor.
- `kamsathi-agent`: Vertex AI user (only used with `--vertex`), Cloud Trace agent, secret accessor. The agent
  never touches the database; it acts only through the Ops API.

## Safety checks built into the services

Both services refuse to start on Cloud Run if a production setting is wrong, instead of running open:
- the shared `OPS_SERVICE_KEY` is missing, a known default, or shorter than 24 characters;
- the Ops API is not on Firestore, has no Firebase project, has PIN login on, or has no CORS allow-list;
- the agent points at a localhost Ops API or has no Gemini key and no Vertex AI.

`.gcloudignore` files keep `.env` files, local data and tests out of the Cloud Build upload, and the
Dockerfiles copy only the code.

## Resilience
- Gemini overload: each turn tries every API key, then the fallback model
  (`KAMSATHI_TEXT_FALLBACK_MODEL`, default `gemini-flash-lite-latest`; `KAMSATHI_LIVE_FALLBACK_MODEL` for voice,
  off by default). A turn is retried only before anything happened, so an action never runs twice.
- A CRM outage never blocks a worker: the ticket is saved first and synced with a short timeout.

## After deploying
1. Firebase console → Authentication → Settings → Authorized domains: confirm `<project>-portal.web.app`.
2. Worker app pointing at the cloud: the script writes `apps/mobile/.env.production`; release builds use it:
   `cd apps/mobile && npx expo run:android --variant release` (or `npx expo run:ios --configuration Release`).
3. A real customer: deploy with `SEED_DEMO=false ./deploy/gcp.sh` so the demo plant is not loaded, then add
   people, machines and knowledge from the portal.
4. Logs and traces: `gcloud run services logs read kamsathi-agent --region asia-south1`; Cloud Trace links
   open from the portal's Voice activity page.

## Costs (rough, light use)
Two Cloud Run services with one warm instance each, Firestore and Hosting free tier, Gemini billed per use.
To stop all running cost: `gcloud run services update kamsathi-agent --min-instances 0` (same for
`kamsathi-ops-api`); the first voice session after idle then takes a few seconds longer.
