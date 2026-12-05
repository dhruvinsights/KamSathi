# KamSathi handoff (state as of 2026-11-28)

Read this first, then `README.md` and `docs/QUICKSTART.md`.

## What exists and works
- **Worker app** (`apps/mobile`, Expo SDK 58): voice-first home, Gemini Live voice chat, side menu panels
  (machine tickets, leave & salary, complaints with anonymous option, company info, SOS), profile with
  3D avatars, 29 languages, offline first-run tour spoken by the phone's TTS (`expo-speech`, no Gemini).
  Tested on iPhone 17 Pro simulator and a Motorola Edge 40 Neo (Android).
- **Agent** (`services/agent`, Google ADK + `gemini-3.8-live`, text `gemini-3.6-flash`): 19 BLOCKING tools
  (machines, HR, complaints, knowledge, CRM, escalation), key pool with failover, token redaction in logs.
- **Ops API** (`services/ops-api`, Node 22, Firestore): HR, complaints, knowledge base (bulk upload,
  company profile), Salesforce + ServiceNow CRM, Google Chat alerts, audit. 38 tests pass (`npm test`).
- **Admin portal** (`apps/dashboard`): overview, tickets, approvals, HR, complaints, team, knowledge base,
  voice activity, integrations (CRM choice, Google Chat, Google Calendar/Sheets/Gmail).

## Accounts and secrets (never commit)
- Logins are shared privately; none are shown in the app or docs. Passwords for the Firebase demo-user
  script live in `services/ops-api/.demo-users.json` (git-ignored). PIN login is off on the real server
  (`ALLOW_PIN_LOGIN=false`).
- Worker W-101 is now **Dhruv Chaturvedi** (email login unchanged). Supervisor S-201 Meena Kulkarni.
- `services/ops-api/.env`: Firestore, Salesforce dev token, ServiceNow integration user
  `kamsathi.integration` (API-only, `itil` + `snc_basic_auth_api_access`) on dev495656.service-now.com.
- The ServiceNow admin password was pasted in chat: ask Dhruv to change it on developer.servicenow.com.

## How to run (laptop)
- Node via nvm: `export NVM_DIR=$HOME/.nvm; . $NVM_DIR/nvm.sh; nvm use 22.23.2` (not on PATH after the macOS update).
- `./scripts/run.sh backend` (API :8090, agent :8080, portal :5173), then in `apps/mobile`:
  `npx expo start --dev-client --lan --port 8081` (do NOT use `CI=1`: it disables file watching).
- Watchman must be installed (`brew install watchman`), otherwise the app shows stale screens.
- Salesforce token expires in ~2 h: `make salesforce-dev`, restart the API.

## In progress when this was written
- **Install on the physical iPhone 18 Pro** (iOS 27.2.1, Xcode 27.2, free Personal Team `VU83MRWH2C`).
  `expo run:ios --device` fails with "No profiles"; use Xcode with provisioning updates:
  ```
  cd apps/mobile/ios
  xcodebuild -workspace KamSathiAI.xcworkspace -scheme KamSathiAI -configuration Debug \
    -destination id=00008160-00110DC430834036 -derivedDataPath build -allowProvisioningUpdates \
    DEVELOPMENT_TEAM=VU83MRWH2C CODE_SIGN_STYLE=Automatic build
  xcrun devicectl device install app --device 00008160-00110DC430834036 build/Build/Products/Debug-iphoneos/*.app
  ```
  Log: `.logs/iphone-xcodebuild.log`. If the bundle id is taken under the free team, change
  `ios.bundleIdentifier` in `apps/mobile/app.config.ts`. Then on the phone: Settings → General →
  VPN & Device Management → trust the developer profile. Free-team apps expire after 7 days.
  `pod` was not on PATH after the macOS update (existing Pods still work); reinstall CocoaPods if needed.

## Next steps (priority order)
1. Finish the iPhone install and test voice on the device.
2. Dhruv records a 2–3 min phone screen recording (script in the chat/README); extract screenshots and a
   GIF into `docs/media/` and add a demo section to the README.
3. Automatic fallback to `gemini-flash-lite-latest` when the main model returns 503/504 (Flash models
   were overloaded on 2026-11-28).
4. Enable Google sign-in in Firebase console (needed for the portal's Google Workspace features).
5. Permanent Salesforce auth (External Client App, client credentials) instead of the 2-hour token.
6. RTL layout for Urdu/Arabic; full panel translations for the 17 non-Indian languages.
7. Deploy agent + API to Cloud Run; full 30-case evaluation; populate GitHub project #6
   (needs `gh auth refresh -s project,read:project`).

## Rules from Dhruv
- No AI-assistant mentions or watermarks in code, commits or docs. Spelling: **KamSathi**.
- Flat, clean UI: glossy indigo buttons, white glass icons, no orange on Home; video only on outer screens.

## Pending (2026-12-05, late)
1. **Tour narration**: recording runs on the free Gemini keys (rate-limited). Resume or finish with
   `TOUR_ALL_KEYS=1 TOUR_CONCURRENCY=3 services/agent/.venv/bin/python -u apps/mobile/scripts/tour/make_tour.py record`,
   then `... make_tour.py index`, then `git add apps/mobile/assets/tour/audio apps/mobile/src/tour-audio.ts`.
   Clips are ~85 KB; to shrink, re-encode at 32 kbps (`-b:a 32k`) before committing.
2. **Release APK**: `cd apps/mobile/android && NODE_ENV=production ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a`,
   copy to `apps/web/public/downloads/kamsathi.apk`, `cd apps/web && npm run build`, then
   `npx firebase-tools@14 --project kamsathi-googlu deploy --only hosting:web`. Always rebuild the web before deploying.
3. Dhruv's Android phone has a **debug build** installed (for wake-word debugging); reinstall the release APK.
4. Business features (OTP login, B2B companies, plans, Razorpay, Play Store, judge account): `docs/ENTERPRISE_PLAN.md`.
   Judges' guide: `docs/JUDGES_GUIDE.md`. Email template sample: `docs/email/otp-template.html`.
