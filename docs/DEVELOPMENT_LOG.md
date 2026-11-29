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
- Integration readiness check: local Ops API is `STORE=memory`; the selected company CRM is `none`; ServiceNow is configured but its credential was exposed in the historical handoff, so do not call it until rotated. Salesforce is not configured. Gemini live voice calls remain blocked until its exposed API key is rotated.
- Current local smoke test: worker home reached after Google sign-in. Voice chat displayed a Gemini response; the local audit shows 3 voice sessions and 0 tool actions. Closed the voice chat and confirmed Android logged microphone recording stopped. Do not make more live calls until the exposed Gemini key is rotated. No CRM request/write was sent.

## Next

- Create or link a Firebase supervisor identity before browser admin portal sign-in; the seeded Meena profile has only the demo API PIN path, not usable portal credentials.
- Rotate the Gemini API key and ServiceNow integration password before live model/CRM calls; configure Salesforce credentials before testing that connector.
- Retest multi-language signup persistence against durable Firestore instead of the local in-memory demo API.
- Use small local commits with the `git personal` identity. Push only when explicitly requested.

## Commits created

- `34c5bdc` — Google sign-in and multilingual worker profiles
- `a4492db` — distributed tracing and optional semantic search
- `ffe47b5` — supervisor workflow and continuity documentation
- `905bfd4` — select an available iPhone simulator
- `830a046` — normalize Firebase auth domain for sign-in

All listed commits use the personal `Gola-K` identity and remain local; nothing was pushed.

## 2026-11-29 follow-up

- Approved the one pending test profile after the user confirmed. The Nothing Phone 2 completed Continue with Google and reached the Hindi home screen.
- Re-ran checks: Ops API 38/38, agent 11/11, mobile and dashboard typechecks pass. Dashboard config-generation dry-run and local HTTP 200 check pass.
- Pending manual tests: repeat live Gemini voice (rotate API key first); ServiceNow (rotate integration password first); Salesforce (credentials not configured); supervisor portal login (seeded Meena Firebase identity not configured).
