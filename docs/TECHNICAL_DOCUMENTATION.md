# KamSathi Technical Documentation

**Reviewed:** 6 December 2026

**Repository:** [`dhruvinsights/KamSathi`](https://github.com/dhruvinsights/KamSathi)
**Public product site:** [kamsathi.web.app](https://kamsathi.web.app/) · **Supervisor portal:** [kamsathi-googlu-portal.web.app](https://kamsathi-googlu-portal.web.app/)

## Product and system boundary

KamSathi is a voice-first workplace assistant for frontline employees. A worker can describe a maintenance issue, HR request, complaint, or safety concern in speech. The mobile app streams a conversation to the agent; the agent uses typed tools to ask the operations API to read or change company records. The API owns identity checks, policy decisions, persistence, audit records, and connector calls. The supervisor portal uses the same API to review requests and manage the company workspace.

```mermaid
flowchart LR
  W[Expo mobile app] <-->|audio, captions, receipts\nWebSocket| A[Python voice agent\nGoogle ADK + Gemini Live]
  A -->|authenticated tool calls| O[Node.js Operations API]
  P[React supervisor portal] -->|Firebase ID token + REST| O
  O --> F[(Firestore)]
  O --> C[Salesforce / ServiceNow]
  O --> G[Google Workspace integrations]
  I[Firebase Authentication] --> W
  I --> P
```

## Components and responsibilities

| Component | Implementation in repository | Responsibility |
|---|---|---|
| Worker app | Expo + React Native, `apps/mobile` | Google and email/password sign-in, worker profile, voice UI, captions, receipts, requests and language preferences. Production service URLs are compiled from `EXPO_PUBLIC_OPS_URL` and `EXPO_PUBLIC_AGENT_URL`. |
| Voice agent | Python, FastAPI, Google ADK, `services/agent` | Live audio conversation, intent/slot handling, language and emergency detection, and blocking typed tool calls to the Ops API. |
| Operations API | Node.js, Express, `services/ops-api` | Firebase identity verification, authorization, signup approval, HR/maintenance/complaint workflows, audit trail, persistence, and external connector operations. |
| Supervisor portal | React + Vite, `apps/dashboard` | Workspace setup, team and signup approvals, tickets, HR requests, complaints, knowledge, voice activity, and integrations. Sign-in supports Google and email/password. |
| Product website | React + Vite, `apps/web` | Public explanation, demo, APK and portal links, FAQ and marketing content. It is a static site. |
| Persistence | Firestore production adapter; in-memory adapter for local/test use | Worker, workplace, request, audit, and workspace data. Production startup checks in the deployment guide require Firestore configuration. |
| Hosting | Cloud Run plus Firebase Hosting, per `docs/DEPLOY.md` and `docs/ENTERPRISE_PLAN.md` | Cloud Run serves API and agent; Firebase Hosting serves portal and product site. The repo contains the deployment script and hosting targets. |

## Authentication, onboarding, and approval

- Mobile and portal use Firebase Authentication. The checked-in portal login supports Google and email/password; mobile supports Google and email/password.
- The portal allows a Google-authenticated user without a profile to create a company and plant workspace; that user becomes its first supervisor (`apps/dashboard/src/App.tsx`, `services/ops-api/src/app.js`).
- Worker signup authenticates the person, collects profile, plant, supervisor (when there is a choice), department, shift, and one or more spoken languages, then submits a pending signup. The portal loads `/v1/signups` and exposes approve/reject actions.
- **OTP status:** no OTP implementation was found in the mobile, portal, or API source reviewed. Email/password and Google are the implemented methods. The email-OTP proposal in `docs/ENTERPRISE_PLAN.md` is a future option, not a shipped capability.
- **Verification distinction:** Firebase email verification and supervisor approval are separate. The API requires a verified Google email for creating a new supervisor workspace; worker signup approval is a supervisor decision. Do not describe this workflow as OTP verified.

## Voice request and connector flow

1. Firebase supplies the signed-in identity. The mobile app opens the agent's voice WebSocket and sends audio.
2. The agent manages the conversation, language, missing information, and confirmation; its tools carry the user's verified identity through the Ops API boundary.
3. The API checks the user, company/site relationship, role, and business rules. A write requires explicit confirmation.
4. The API persists the KamSathi record and audit result, then invokes the configured company CRM connector where applicable. The code comments specify that a CRM outage should not discard the worker's report.
5. The API returns the result/connector reference so the agent can give the worker a receipt. Supervisors review and manage records in the portal.

The API has Salesforce and ServiceNow provider implementations under `services/ops-api/src/crm/`. The portal has a company-level CRM settings/health view. This confirms integration code and configuration surfaces; it does **not**, by itself, prove that the deployed credentials are valid or that a particular request reached an external tenant. The PDF's displayed case/incident IDs are historical demo evidence and should be rechecked against the live CRM before reuse.

## Deployment and operational facts

- `docs/DEPLOY.md` describes a `gcloud` deployment for two Cloud Run services and Firebase Hosting targets for the portal and product site.
- `docs/ENTERPRISE_PLAN.md` records Cloud Run, Firestore, Firebase Authentication, and Firebase Hosting as live on 5 December 2026. The user also reports that Dhruv deployed the backend.
- On 6 December, the landing page, APK download path, and portal root each returned HTTP 200. This confirms reachability, not successful app sign-in, API health, connector writes, APK signature provenance, or a production end-to-end test.
- The public APK URL is `https://kamsathi.web.app/downloads/kamsathi.apk`. The deployed page and APK were both last modified on 5 December per response headers.
- The repository's checked-in `apps/web/src/App.tsx` and `apps/web/public` do not match the live site's newer navigation/rollout/visual assets and copy. The deployed page's JS bundle contains “Rollout” and “14-day trial”, while the checked-out source does not. Resolve which source/revision produced the public website before changing or redeploying it.
- `docs/DEPLOYMENT_PLAN.md` is stale: it still describes an unhosted dashboard, in-memory local API, wildcard CORS and proposed deployment steps. Use `docs/DEPLOY.md` and the newer enterprise status as the current repository guidance, and reconcile/remove the obsolete plan in a follow-up.

## Security and reliability principles in code/docs

- Firebase ID tokens establish user identity; role and company policy belong in the Ops API, not in model instructions.
- Model actions use blocking tools and explicit confirmation; the agent should not speak a success receipt before the API responds.
- Keep connector and model credentials in Secret Manager or local ignored environment files. Never commit `.env`; use `.env.example` with placeholders.
- Production configuration checks are described in `docs/DEPLOY.md`; the deployment guide calls for restricted CORS, PIN login disabled, Firestore and secrets.
- Remaining production checks: validate hosted API/agent health and APK service URLs, Firebase authorized domains, Firebase/Cloud Run monitoring, release signing, account deletion/privacy flows, connector health and writes, and voice interruption/echo behavior on real devices.

## Current verification gaps

| Claim or behavior | State from this review |
|---|---|
| Signup requests appear in the supervisor portal | Implemented in source (`/v1/signups` plus portal approvals); verify with a newly created account on deployed services. |
| OTP login | Not implemented in reviewed source. |
| CRM connector writes | Salesforce and ServiceNow code exists; deployed tenant credentials and a current end-to-end write were not verified. |
| Company-specific multi-tenant portal | Company workspace and company-scoped API paths exist; perform a two-company authorization isolation review before customer use. |
| Multiple spoken languages | Signup source allows selecting multiple spoken languages and one preferred start language. |
| Site and APK availability | Public URLs returned HTTP 200; operational correctness remains to be tested. |
| Live website source parity | Not in sync with the checked-out website source/assets; deployment provenance needs resolution. |

## Source map

- [Deployment guide](DEPLOY.md)
- [Enterprise plan and backlog](ENTERPRISE_PLAN.md)
- [Deployment plan (stale; reconcile)](DEPLOYMENT_PLAN.md)
- `apps/mobile/src/screens/SignupScreen.tsx`
- `apps/mobile/src/screens/LoginScreen.tsx`
- `apps/dashboard/src/App.tsx`
- `services/ops-api/src/app.js`
- `services/ops-api/src/crm/`
- `services/agent/`
