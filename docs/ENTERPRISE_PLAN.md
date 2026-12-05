# KamSathi: enterprise and Play Store plan

Status 2026-12-05. Live: Cloud Run (API + agent), Firebase Hosting (kamsathi.web.app, portal), Firestore, Firebase Auth
(email + Google). Blaze plan is on (billing linked, ₹9,244 credit until 2027-01-04, budget alert at ₹9,000).

## 1. Sign-in that workers find easy
| Method | How | Effort | Notes |
|---|---|---|---|
| Email OTP (recommended first) | Ops API emails a 6-digit code; on the right code it returns a Firebase custom token (`createCustomToken`); the app calls `signInWithCustomToken` | Small | No SMS rules. Works with company email domains (B2B). |
| Phone OTP | Same flow, SMS via MSG91 (India) | Medium | Needs DLT registration of the sender ID and template (TRAI rule), 1 to 2 weeks. Firebase phone auth in the JS SDK needs reCAPTCHA, which does not work in React Native without the native SDK. |
| Google | Already on (web client ID in the app, SHA-1 registered) | Done | |

## 2. Branded emails (OTP, welcome, approval, receipts)
- Sender: **Resend** (simple API, free tier 3,000/month, custom domain with SPF/DKIM). Alternative: SendGrid.
- Template: `docs/email/otp-template.html` (Google-style: logo, one message, one action, no emoji). Fill `{{code}}`,
  `{{name}}`, `{{company}}`.
- Firebase's own auth emails cannot use custom HTML; send ours from the Ops API instead.

## 3. B2B model: companies, verification, plans
- **Company self-registration (web)**: admin signs up with a company email, verifies by OTP, enters company name and
  domain (e.g. `chakan.in`). Becomes `company_admin`.
- **Workers join a company** by company email on that domain (auto-matched) or by an invite code from the admin.
  Others land as "unverified" until an admin approves them (signup approval already exists in the portal).
- **Plans** (stored on `companies/{id}`): `trial` (14 days, up to 10 workers), `pro` (per worker per month), `enterprise`.
- **Usage limits** (protects the Gemini bill): count Sathi replies per worker per day in the Ops API
  (`usage/{worker}/{date}`); the agent checks before each turn and says the limit nicely when reached.

## 4. New users and the paywall (UX)
1. Install, then **tour before login** (move `TutorialScreen` into the guest flow: Welcome, then Tour, then Login).
2. Sign up: they can use KamSathi **for 3 conversations** (trial quota) to feel it.
3. Then a calm screen: "Ask your company to verify you, or start a free trial for your company" with the company code
   field. No hard error, Sathi stays friendly.

## 5. Payments
- **Razorpay** (recommended for India): Payment Links or Subscriptions API, UPI, cards, netbanking, GST invoices, a
  hosted checkout (no PCI work). Webhook to the Ops API marks the company plan active. Alternative: Cashfree.
- **Google Play rule**: sell the company subscription **on the website/portal**, not inside the app. The app shows
  "Ask your company admin", with no price or buy link. That keeps the app outside Play Billing (B2B SaaS pattern).

## 6. Play Store readiness checklist
- [ ] Own upload keystore (release builds are still signed with the debug key) and Play App Signing; build an AAB.
- [ ] Privacy policy and terms pages on kamsathi.web.app; in-app **delete my account** (Play requirement).
- [ ] Data safety form: microphone, voice processed by Google Gemini, not stored as audio; account data in Firestore.
- [ ] Microphone and speech-recognition permission texts (done in app.config.ts).
- [ ] Target the latest Android SDK, test on Android 8 to 15, low-end phone pass.
- [ ] App icon: replace the old square icon with the round Sathi art (`~/Desktop/KamSathi-Film/pieces/screenshots/sathi-logo-1024.png`).
- [ ] Crash reporting (Firebase Crashlytics) and Cloud Monitoring alerts on the two Cloud Run services.

## 7. Judges
- Create one account `judge@kamsathi.demo` with a 15-reply limit once usage limits (section 3) exist; guide in
  `docs/JUDGES_GUIDE.md`.

## 8. Gemini billing note
The Google Cloud credit does **not** pay for the Gemini Developer API: keys made in this project need prepaid credit in
AI Studio. An unused key "KamSathi Gemini (credit)" exists in the project; the agent uses the original free keys.
To move Gemini onto Google Cloud billing, use Vertex AI once `gemini-3.8-live` is offered there for this project.
