# KamSathi development log

This is the shared, dated record of project work and decisions. Never add account credentials, OAuth secrets, real worker contact details, or test signup identifiers here.

## 2026-11-29

- Synced `main` to Dhruv's `5014ef3` handoff; the previous Codex working tree and its recovery stash are preserved.
- Built and installed the Android debug app on the Nothing Phone 2 over USB. Cleared inherited macOS SDK/compiler variables for Android native builds.
- Confirmed Google is enabled in Firebase Authentication for project `kamsathi-googlu`; the mobile Expo config reads the configured Google web client ID. After action-time confirmation, approved the one local test signup through the seeded S-201 demo supervisor session. Google sign-in on the Nothing Phone 2 then completed and opened the Hindi home screen.
- Approval flow: a supervisor with an active profile for the same plant signs in to the admin portal, then uses **Approvals → New signups** to approve or reject. Pending workers cannot sign in. After approval, the worker uses the same sign-in method as signup.
- Demo seed supervisor: **Meena Kulkarni (S-201)**. This identifies the local sample profile; it does not provide a live supervisor login. Production access requires the team's active supervisor Firebase account linked to a supervisor profile for the worker's site.
- The phone is currently connected to the local API configured with an in-memory store. Its approved test profile and demo changes will be lost if that API process stops; do not restart it until the user is ready to recreate this local demo state.
- Signup language picker was single-select. It now stores all selected spoken languages separately while retaining one preferred language for the app's initial display and speech. Verified multi-select on the Nothing Phone 2; the approved test signup used the earlier submitted profile.
- Verification: 38 Operations API tests, 11 agent tests, and mobile/dashboard typechecks pass. The API rejects empty, unsupported, and preferred-language-not-in-spoken-list values; older signup clients default to their preferred language.
- Personal test account/contact details are intentionally omitted from this log. The approved profile contains test contact details and must not be used as production data.
- The dashboard's local Firebase `authDomain` had an `http://` prefix, producing a malformed Google popup URL. Normalized the ignored local mobile/dashboard config to the Firebase hostname form and updated `make firebase-config` to strip either URL scheme. Reloaded the local dashboard and verified its sign-in page renders; no Google OAuth flow was started because the seeded supervisor has no Firebase login configured.
- Integration readiness check: local Ops API is `STORE=memory`; the selected company CRM is `none`; ServiceNow is configured; Salesforce was not configured on this machine.
- Current local smoke test: worker home reached after Google sign-in. Voice chat displayed a Gemini response; the local audit shows 3 voice sessions and 0 tool actions. Closed the voice chat and confirmed Android logged microphone recording stopped. No CRM request/write was sent.

## Next

- Firebase already has a Meena/S-201 email-provider account. Its password is unknown. Set a new one with `services/ops-api/scripts/firebase-demo-users.mjs` and the ignored `.demo-users.json` after Google Cloud ADC is available; the user must enter and submit the password. Then complete the browser portal login and inspect HR/integration views.
- Retest multi-language signup persistence against durable Firestore instead of the local in-memory demo API.
- Use small local commits with the `git personal` identity. Push only when explicitly requested.

## Commits created

- `34c5bdc` — Google sign-in and multilingual worker profiles
- `a4492db` — distributed tracing and optional semantic search
- `ffe47b5` — supervisor workflow and continuity documentation
- `905bfd4` — select an available iPhone simulator
- `891a277` — record local commit history
- `830a046` — normalize Firebase auth domain for sign-in
- `7bbf2dd` — record phone sign-in smoke test
- `d0ead1e` — record voice session audit result

All eight commits use the personal `Gola-K` identity and were pushed to `origin/main` on 2026-11-29. Local `main` and `origin/main` matched at that point.

## 2026-11-29 follow-up

- Approved the one pending test profile after the user confirmed. The Nothing Phone 2 completed Continue with Google and reached the Hindi home screen.
- Re-ran checks: Ops API 38/38, agent 11/11, mobile and dashboard typechecks pass. Dashboard config-generation dry-run and local HTTP 200 check pass.
- Pending manual tests: repeat live Gemini voice; ServiceNow; Salesforce; supervisor portal login (Meena password reset required).

## 2026-11-29 continuation: admin access, UI toolkit, deployment

- Corrected the earlier portal-account assumption: Firebase Authentication already contains the seeded supervisor email account `meena@kamsathi.demo` using the Email provider. The matching seed profile is S-201, and the API links Firebase identities to a worker by exact email on first session. Its existing password is unknown, so no password change or login was attempted.
- Firebase Console confirms the account exists, but this Mac has no Google Cloud Application Default Credentials. The repo's `firebase-demo-users.mjs` can create/reset demo logins from the ignored `services/ops-api/.demo-users.json`; updated it to reset only the worker IDs present in that file, so a single S-201 password can be managed without touching other demo users. The file is already git-ignored. The user must choose and enter the new password themselves, then report when ready for the portal login check.
- The portal is still at `http://127.0.0.1:5173/` awaiting Meena's Firebase email/password. Once signed in, the dashboard uses the Firebase ID token to fetch `/v1/auth/session`, then loads Overview, Tickets, Approvals, HR, Complaints, Team, Knowledge, Activity, and Integrations from the local Ops API.
- Added project-local Codex skills: Anthropic `frontend-design`, Expo `expo-native-ui`, `expo-ui`, `expo-animation`, and Vercel `vercel-react-native-skills`. Security reports from the installer showed Safe / 0 Socket alerts / Low Risk for the selected packages. Added the technology fit notes to `docs/UI_UX_TOOLKIT.md`; no UI libraries were added to app dependencies.
- Added `docs/DEPLOYMENT_PLAN.md`: current Dockerfiles can run the Ops API and voice agent on Cloud Run; durable Firestore is already implemented but not used locally; Firebase Hosting can serve the Vite admin app and rewrite `/v1/**` to the API. Current API/agent CORS settings are wildcard and need production allowlists. Voice WebSockets need explicit timeout/reconnect handling.
- The hackathon page describes the build target as Gemini Enterprise and assigns Gemini Enterprise capability 25%+ of the score; current repo uses Gemini API through ADK. Verify event eligibility/interpretation before final submission claims.
- Noted the intermittent voice echo loop reported during speaker playback; it still needs a device reproduction and audio capture/playback review.
- Corrected Git continuity: the eight Gola-K commits through `d0ead1e` were pushed to `origin/main`; `main` is currently aligned with `origin/main`.

## 2026-11-29 continuation: supervisor login and signup routing

- Dashboard Google account login now requests only identity access. Calendar, Drive, and Gmail scopes are requested only when the signed-in supervisor explicitly connects Workspace integrations.
- The seeded S-201 demo supervisor profile now maps to `kunalgola019@gmail.com`; first Google sign-in links the Firebase UID by exact email. No password is stored in source or documentation. A source-controlled demo password would be a shared credential and cannot authenticate against Firebase unless separately provisioned.
- Added authenticated supervisor onboarding: a verified Firebase account can create a company and plant workspace and becomes its first supervisor. The API rejects an account that already has a KamSathi worker profile and rejects duplicate company names. Admin users can use separate workspaces; the existing site-based tenant scope remains the data boundary.
- Signup options now include active supervisors for each plant. Workers choose their plant and, when there are multiple, the supervisor who should review the request. Only that supervisor sees and can decide that signup. A single-supervisor plant is assigned automatically.
- Runtime note: when checked, the former Ops API on `:8090` was already stopped. Its in-memory Kunal test profile and HR-2003 record could not be inspected or recovered. Restarted a fresh seeded memory API using the updated seed mapping; the normal seeded demo data is back, while the prior ad-hoc records are not. Firestore records need an explicit migration because the seed does not overwrite existing data.
- Verification: Ops API 40/40 tests pass, dashboard and mobile typechecks pass. Google OAuth opens successfully at `http://localhost:5173` and requests only basic identity scopes. The browser account picker did not contain `kunalgola019@gmail.com`; entering it reached Google's CAPTCHA challenge, which remains a manual step. `127.0.0.1` is not in Firebase's authorized domains, so use `localhost` for this local portal unless that domain is deliberately added in Firebase Console.
- Live API now runs at `http://localhost:8090` with Firebase auth configured and a fresh in-memory seed. Signup options show Chakan Industries → Chakan Plant 1 → Meena Kulkarni (S-201); the fresh seed maps S-201 to the requested Google email. The real Google login, dashboard content, and supervisor onboarding remain unverified until the CAPTCHA challenge is completed.
- Created `docs/HANDOFF_TO_GROK_CLAUDE.md` with current architecture, completed changes, test evidence, runtime state, integration gaps, next steps, and explicit secret/Git handling instructions.
