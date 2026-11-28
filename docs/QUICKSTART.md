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
1. Pick your language (29 to choose from), then sign in with the worker login from your team lead.
2. A five-step tour plays, read aloud by the phone's own voice. It needs no internet; tap **Skip** to jump ahead.
3. Tap the orb and speak, or type in the box at the bottom. Try:
   - *"Packaging Line 2 phir se band ho gayi hai"* (machine fault: KamSathi reads it back, you say *"haan"*)
   - *"Meri kitni chhutti bachi hai?"* (leave and salary)
   - *"Paani ki complaint karni hai, naam mat batana"* (anonymous complaint)
   - *"Canteen mein lunch kab milta hai?"* (company knowledge)
4. Tap your avatar (top left) for the menu: machine tickets, leave and salary, complaints, company info, SOS.

**Admin portal** (supervisor login from your team lead): http://127.0.0.1:5173
- Overview, tickets, approvals, HR requests, complaints, team, voice activity
- **Knowledge base**: drop PDFs, Markdown, text or CSV FAQs; workers can then ask about them by voice
- **Integrations**: choose the CRM (Salesforce or ServiceNow) and connect Google Workspace

On your Mac the data is in memory: it starts from the same demo plant every time and resets when you stop
`run.sh`. In the simulator the microphone is your Mac's microphone.

## 4. Optional: CRM and Google (team lead's setup)

These are only needed to show the real CRM and Google integrations; everything else works without them.
Values go in `services/ops-api/.env` (git-ignored). Restart `run.sh` after changing it.

| Integration | What to add | Notes |
|---|---|---|
| Salesforce | `SALESFORCE_INSTANCE_URL`, `SALESFORCE_ACCESS_TOKEN` | `make salesforce-dev` fills both from the Salesforce CLI; the token lasts about 2 hours |
| ServiceNow | `SERVICENOW_INSTANCE_URL`, `SERVICENOW_USERNAME`, `SERVICENOW_PASSWORD` | Use the `kamsathi.integration` user (API-only, `itil` role). `make servicenow-sample-data` loads sample Incidents |
| Google Chat alerts | a Chat space webhook | Paste it in the portal: Integrations → Google Chat alerts |
| Google sign-in, Calendar, Sheets, Gmail | nothing in `.env` | Enable Google in Firebase console → Authentication → Sign-in method |

Then pick the CRM in the portal under **Integrations → CRM**.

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
