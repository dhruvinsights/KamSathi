# KamSathi — Grok / Claude Development Handoff

Updated: 2026-11-29<br>
Repository: `dhruvinsights/KamSathi`<br>
Workspace: `/Users/kunalgola/Projects/Personal/KamSathi`<br>
Branch: `main`<br>
Git author: `Gola-K <kunalgola9930@gmail.com>`

## What this handoff is for

Continue the existing KamSathi project. Do not restart it or assume that historical chat descriptions match the current runtime. Inspect the repository, Git status, and local services before changing anything. Preserve user changes and avoid committing any `.env` file or secret.

## Product objective

KamSathi is a voice-first, multilingual workplace assistant for factory and frontline workers. The Android/iOS app lets workers use Gemini voice or text to ask about workplace information and submit actions such as maintenance tickets, leave requests, or complaints. A company supervisor uses the admin portal to review workers and requests, manage teams and knowledge, and configure integrations.

The goal is a production-ready hackathon demo: a real worker app, a hosted admin portal, a durable backend, and verifiable integrations. Current seeded/local behavior must not be described as production behavior.

## Stack and architecture

- `apps/mobile`: Expo / React Native app, Firebase Authentication, Gemini voice client.
- `apps/dashboard`: React + Vite supervisor portal, Firebase Authentication, Google Workspace APIs in the browser.
- `services/ops-api`: Express API for workers, approvals, HR, tickets, company data, CRM adapters, and audit.
- `services/agent`: Google ADK/Gemini voice and tool-calling service.
- Local API is currently configured with `STORE=memory`; durable Firestore support already exists.
- Intended hosting path in `docs/DEPLOYMENT_PLAN.md`: Cloud Run for API and agent, Firestore for persistence, Firebase Hosting for the Vite dashboard with `/v1/**` routed to the API.

## Latest work in this handoff

The previous code change is commit `c7761a3` (`feat: add supervisor onboarding and signup routing`). It has been committed with the personal `Gola-K` identity, but at the time this handoff was written it was one commit ahead of `origin/main` and had not been pushed.

That change:

1. Separated Google identity login from Workspace permissions. Portal login requests only basic identity scopes. Calendar/Drive/Gmail scopes are requested only when a supervisor explicitly connects Workspace integration.
2. Added `POST /v1/auth/supervisor-onboarding`. A verified Firebase account without an existing KamSathi worker profile can create a company and plant workspace and becomes its first active supervisor. Duplicate company names and already-registered identities are rejected.
3. Changed public signup options to include company, plant, and each active supervisor. Workers select a company/plant and, if there is more than one supervisor, choose who should review the signup. Only the selected supervisor sees or can decide that signup. A plant with one supervisor assigns that supervisor automatically.
4. Changed fresh demo seed S-201 (Meena Kulkarni) to use `kunalgola019@gmail.com` as its Firebase-matching email. It does not store a password. The first Google session should link the Firebase UID by exact email.
5. Added tests for supervisor workspace onboarding and selected-supervisor request scoping; updated README and development log.

Verification after these changes: Operations API tests 40/40 pass; dashboard production build passes; mobile TypeScript check passes. `.env` files were not staged. The repo ignores `apps/dashboard/.env`, `apps/mobile/.env`, `services/agent/.env`, and `services/ops-api/.env`.

## Current Google sign-in status

- Firebase project: `kamsathi-googlu`.
- Open the portal at `http://localhost:5173/`. Firebase rejected `http://127.0.0.1:5173/` as `auth/unauthorized-domain`; use `localhost` unless someone deliberately adds `127.0.0.1` to Firebase authorized domains.
- Google OAuth opens at `localhost` and now requests only `openid`, `userinfo.email`, and `profile` scopes.
- The account chooser did not show `kunalgola019@gmail.com`. Entering that address reached Google's “Verify that it’s you” CAPTCHA. The user must complete that challenge in Edge and return; the Edge control extension reported that it needs an update, so the agent could not take over the CAPTCHA.
- Once Google sign-in succeeds, the local seeded S-201 profile should map by email and open the Chakan Industries portal. This live login and portal rendering have not yet been verified.
- The older Firebase email/password credentials for the seeded Meena account are unknown. Do not guess or reset a password on the user's behalf. Never hardcode a shared sample password into source.

## Runtime / demo data state

- The old local Ops API was already stopped when checked. It used an in-memory store, so the earlier ad-hoc Kunal test profile and HR request `HR-2003` could not be recovered after that process stopped.
- A fresh seeded API is now running at `http://localhost:8090`; `/health` reports Firebase auth enabled, `STORE=memory`, and PIN demo login enabled. Signup options verified the seeded Chakan Industries → Chakan Plant 1 → Meena Kulkarni (S-201) mapping.
- The current API process will lose its data if it stops. Do not claim that the old HR-2003 request still exists. Use only newly seeded/demo data until durable Firestore is configured.
- The dashboard Vite server was started at `http://localhost:5173/` bound to `0.0.0.0` so `localhost` works.

## CRM, Workspace, and voice integration status

- Salesforce is not configured with credentials in the repo's current local setup.
- ServiceNow configuration exists, but its credential was exposed in the historical Antigravity handoff. Rotate it before any real call. Do not print or commit its value.
- The seeded company defaults to `crm_provider: none`; therefore the app's HR/maintenance actions stay in KamSathi unless a real company CRM is configured and a successful external write is verified.
- CRM adapter tests are mocked/unit tests. They do not prove a real Salesforce Case or ServiceNow Incident was created.
- The Gemini API key was exposed in historical conversation material. Rotate it before more model/voice tests.
- A speaker echo/self-interruption loop was reported on the Nothing Phone 2. It still needs a controlled device reproduction after secrets are rotated.
- Prior phone test used the Nothing Phone 2 over USB. Google worker sign-in reached the Hindi home screen. The prior in-memory worker profile is no longer present after the API process stopped.

## Open tasks, in priority order

1. Complete the Google CAPTCHA for `kunalgola019@gmail.com`, then verify that `localhost:5173` opens the S-201 supervisor portal using the fresh local API.
2. Inspect the admin views and verify the seeded Chakan data. Confirm how many seeded HR requests exist now; the previous `HR-2003` was in the lost memory process.
3. Exercise supervisor onboarding from a verified Google account with no KamSathi profile; then verify it creates a separate company/plant and the new supervisor sees only that workspace.
4. Exercise worker signup with more than one supervisor at a plant: company/plant selection, supervisor selection, request notification, visibility isolation, approval, and worker sign-in. Add additional-supervisor management/invitation for an existing company if the product needs multiple admins in one company; the current UI creates a new company for a new supervisor.
5. Rotate the Gemini and ServiceNow credentials. Configure a Salesforce test org. Only then verify real external record creation and status updates; label test IDs clearly and do not send live HR/worker data to CRM.
6. Reproduce and fix the intermittent voice echo loop on the Nothing Phone 2.
7. Move to Firestore, audit all tenant boundaries, replace wildcard CORS with explicit deployed origins, configure production auth domains, deploy Cloud Run API/agent and Firebase Hosting dashboard, and verify APK-to-hosted-backend connectivity.
8. Recheck the hackathon's Gemini Enterprise requirement against the current ADK/Gemini API implementation before making eligibility or scoring claims.

## Git and secret handling

- Use the repository's `git personal` command before making commits; it selects `Gola-K <kunalgola9930@gmail.com>` and the personal SSH key.
- The latest feature commit above was not yet pushed when this file was drafted. Before pushing, run `git pull --rebase origin main`, inspect conflicts/status, then push. Do not force-push.
- Never stage or push `.env`. Only update `.env.example` with blank/example placeholders. Check staged filenames before committing.
- Do not include API keys, Firebase private credentials, CRM passwords, OAuth client secrets, user passwords, or OTPs in this handoff or Slack. The actual values belong only in ignored local env/secrets management and should be rotated if exposed.

## Useful project notes

- `docs/DEVELOPMENT_LOG.md` is the ongoing concise work log.
- `docs/DEPLOYMENT_PLAN.md` contains the deployment proposal and production gaps.
- `docs/UI_UX_TOOLKIT.md` records the React Native/UI skill and library research.
- Tests: `services/ops-api` → `npm test`; dashboard → `npm run build`; mobile → `npm run typecheck`; agent tests live under `services/agent`.
