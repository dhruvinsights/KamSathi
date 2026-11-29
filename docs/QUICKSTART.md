# Run KamSathi on your Mac

You need:
- a Mac with **Homebrew** (https://brew.sh);
- the **`kamsathi-secrets.env`** file and your **login** (email and password), both sent privately by the team lead;
- for iPhone: **Xcode** from the App Store, opened once;
- for Android: a phone with **USB debugging** on (Settings → About phone → tap *Build number* 7 times → Developer options → USB debugging), or nothing at all, and an emulator is created for you.

## 1. Set up (once, about 15 minutes)

```bash
git clone https://github.com/dhruvinsights/KamSathi.git
cd KamSathi
./scripts/setup.sh --secrets ~/Downloads/kamsathi-secrets.env            # iPhone simulator
./scripts/setup.sh --secrets ~/Downloads/kamsathi-secrets.env --android  # also Android
```

Setup installs Node, Python, Watchman, CocoaPods (and Java + Android tools with `--android`), writes the four
`.env` files, and runs the tests. Existing `.env` files are kept; add `--force` to rewrite them.

## 2. Run

```bash
./scripts/run.sh ios        # backend + app in the iPhone simulator
./scripts/run.sh android    # backend + app on a USB phone (or an emulator if none is connected)
./scripts/run.sh backend    # only the backend and the admin portal
```

The first build takes 5–10 minutes; later runs take seconds. Keep the terminal open; **Ctrl+C** stops everything.
Code changes appear in the app straight away.

## 3. Use it

**Worker app**
1. Pick your language (40 to choose from), then sign in with the worker login from your team lead.
2. A five-step tour plays, read aloud by the phone's own voice. It needs no internet; tap **Skip** to jump ahead.
3. Tap the orb and speak, or type in the box at the bottom. Try:
   - *"Packaging Line 2 phir se band ho gayi hai"* (machine fault: KamSathi reads it back, you say *"haan"*)
   - *"Meri kitni chhutti bachi hai?"* (leave and salary)
   - *"Paani ki complaint karni hai, naam mat batana"* (anonymous complaint)
   - *"Canteen mein lunch kab milta hai?"* (company knowledge)
4. Tap your avatar (top left) for the menu: machine tickets, leave and salary, complaints, company info, SOS.

**Admin portal** (supervisor login from your team lead): http://127.0.0.1:5173
- Overview, tickets, approvals, HR requests, complaints, team, voice activity
- To approve a worker, sign in with a supervisor account for the same plant, open **Approvals → New signups**, verify the details, then choose **Approve** or **Reject**. A worker can sign in only after approval, using the same method used at signup.
- **Knowledge base**: drop PDFs, Markdown, text or CSV FAQs; workers can then ask about them by voice
- **Integrations**: choose the CRM (Salesforce or ServiceNow) and connect Google Workspace

On your Mac the data is in memory: it starts from the same demo plant every time and resets when you stop
`run.sh`. In the simulator the microphone is your Mac's microphone.

The demo seed names **Meena Kulkarni (S-201)** as supervisor. This is sample data, not a production login. The real supervisor must have an active supervisor profile for the worker's plant and a linked Firebase account; get that account from your team lead.

## 4. Optional: CRM and Google (team lead's setup)

These are only needed to show the real CRM and Google integrations; everything else works without them.
Values go in `services/ops-api/.env` (git-ignored). Restart `run.sh` after changing it.

| Integration | What to add | Notes |
|---|---|---|
| Salesforce | `SALESFORCE_INSTANCE_URL`, `SALESFORCE_CLIENT_ID`, `SALESFORCE_CLIENT_SECRET` | From the **KamSathi Ops API** External Client App (Setup → External Client App Manager), client-credentials flow; tokens renew themselves. `make salesforce-dev` (2-hour session token) is only a fallback |
| ServiceNow | `SERVICENOW_INSTANCE_URL`, `SERVICENOW_USERNAME`, `SERVICENOW_PASSWORD` | Use the `kamsathi.integration` user (API-only, `itil` role). `make servicenow-sample-data` loads sample Incidents |
| Google Chat alerts | a Chat space webhook | Paste it in the portal: Integrations → Google Chat alerts |
| Google sign-in on mobile | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` in `apps/mobile/.env`; iOS also needs the reversed iOS client ID as `EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME`. `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` is an optional explicit override. | Enable Google in Firebase Authentication. Register the Android package with its debug/release SHA-1 fingerprints. Rebuild the native app after adding the OAuth settings. |
| Google Calendar, Sheets, Gmail in the portal | nothing in `.env` | Enable Google in Firebase console → Authentication → Sign-in method |

For a production org, `make salesforce-production` creates the API-only integration user, the supervisor and technician users, the Plant Maintenance queue, the KamSathi reports and the **KamSathi Operations** dashboard; then set the External Client App's Run As user to `kamsathi.integration@…`. `make servicenow-production` (admin login) creates the people, the Plant Maintenance group and a **KamSathi** navigator app with lists and reports. New Cases and Incidents are routed to the technician KamSathi assigned.

Then pick the CRM in the portal under **Integrations → CRM**. To record every ticket in both CRMs, tick **Also copy every ticket to** there (or set `CRM_MIRRORS=servicenow` before seeding). The first CRM stays the one voice search and notes use; status changes in either CRM reach the other.

### Optional semantic workplace search

Operations API knowledge search uses BM25 by default. To add multilingual semantic ranking, give the Operations API a
Vertex AI service identity with model access, set `ENABLE_KNOWLEDGE_EMBEDDINGS=true`, and set `GOOGLE_CLOUD_PROJECT`
and `GOOGLE_CLOUD_LOCATION` in `services/ops-api/.env`. This indexes policy chunks and embeds each search query with
Vertex AI; BM25 remains available if embeddings are disabled or unavailable. Enabling it sends the indexed document
text and queries to Vertex AI. Keep this off until the organization approves that data flow.

## If something goes wrong

| Problem | Fix |
|---|---|
| "No iPhone simulator found" | Xcode → Settings → Components → install the iOS simulator |
| App says it cannot reach the server | Check the terminal is still running `./scripts/run.sh`; phone and Mac must be on the same Wi-Fi |
| Android phone not found | Unlock it, turn on USB debugging, tap **Allow** on the prompt |
| The app shows an old screen after a code change | Run `brew install watchman`, then stop and start `run.sh` again |
| Sign-in says "wrong email or password" | Use the login the team lead sent; demo logins are not shown in the app |
| The tour shows text but no voice | The phone has no voice for that language: Settings → Accessibility/Language → Text-to-speech → add the language |
| KamSathi is slow or silent when you talk | Gemini may be busy; wait a minute and tap the mic again. The tour works without Gemini |
| Salesforce shows "Session expired" | Run `make salesforce-dev` and restart `run.sh` |
| Anything else | Look at the logs in `.logs/` |
