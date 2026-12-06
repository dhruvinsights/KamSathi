<div align="center">

<img src="apps/mobile/assets/art/app-icon.png" width="104" alt="KamSathi app icon" />

# KamSathi

### The voice companion for every frontline worker
*आपकी आवाज़, आपका काम · Your voice gets the work done*

<a href="https://deepmind.google/technologies/gemini/"><img src="https://img.shields.io/badge/Powered%20by-Google%20Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Powered by Google Gemini" /></a>
<img src="https://img.shields.io/badge/Voice-Gemini%20Live-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Gemini Live" />
<img src="https://img.shields.io/badge/Languages-29-EA4335?style=for-the-badge&logo=googletranslate&logoColor=white" alt="29 languages" />

<img src="https://img.shields.io/badge/Android-7.0%2B-3DDC84?style=flat-square&logo=android&logoColor=white" alt="Android 7.0+" />
<img src="https://img.shields.io/badge/iOS-16.4%2B-000000?style=flat-square&logo=apple&logoColor=white" alt="iOS 16.4+" />
<img src="https://img.shields.io/badge/Google%20ADK-agents-34A853?style=flat-square&logo=google&logoColor=white" alt="Google ADK" />
<img src="https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-FFCA28?style=flat-square&logo=firebase&logoColor=black" alt="Firebase" />
<img src="https://img.shields.io/badge/Google%20Workspace-Chat%20·%20Calendar%20·%20Sheets%20·%20Gmail-4285F4?style=flat-square&logo=google&logoColor=white" alt="Google Workspace" />
<img src="https://img.shields.io/badge/Expo-SDK%2058-000020?style=flat-square&logo=expo&logoColor=white" alt="Expo SDK 58" />
<a href="https://github.com/dhruvinsights/KamSathi/actions/workflows/ci.yml"><img src="https://github.com/dhruvinsights/KamSathi/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>

Built by <b>Team Googlu</b> · <a href="#team-googlu">meet the team</a>

<br/>

<img src="docs/media/deck/06-just-say-it.jpg" width="860" alt="Just say it: Hey Google, open KamSathi, and KamSathi does the rest" />

<br/>

<img src="docs/media/app/04-home.png" width="200" alt="Home" />&nbsp;
<img src="docs/media/app/10-voice-complaint.png" width="200" alt="Voice chat" />&nbsp;
<img src="docs/media/app/07-leave-salary.png" width="200" alt="Leave and salary" />&nbsp;
<img src="docs/media/android/sos.png" width="200" alt="SOS on Android" />

</div>

---

## Website

<p align="center"><img src="docs/media/web/landing-hero.png" width="760" alt="KamSathi website" /></p>

The product site lives in [`apps/web`](apps/web): a React + Vite app in the app's own design (glossy 3D buttons, centred glass navbar, the real KamSathi logo, Sathi animated, official Google and partner logos). It starts with `make dev` (or `make web`) at http://127.0.0.1:4173, and `make gcp-deploy` builds and publishes it to Firebase Hosting.

---

## What is KamSathi?

Factory, warehouse and plant workers have the hardest jobs and the worst software. Forms are in English, apps assume
a desk, and a simple question ("how much leave do I have?") means finding a supervisor.

**KamSathi turns the worker's own voice into the interface.** A worker says *"Hey Google, open KamSathi"* (or taps one button) and speaks naturally, in Hindi,
Tamil, Marathi, Hinglish or any of 29 languages. KamSathi understands, asks only for what is missing, reads the details
back, **does the real work in the company's systems**, and answers with a receipt number.

| Machines | HR | Complaints | Company knowledge | Safety |
|---|---|---|---|---|
| Report a breakdown; repeat faults are linked automatically; move to another machine | Leave balance, payslip, attendance; apply for leave; advance, missed punch, letters | Water, washroom, canteen, bus, wages, harassment; **anonymous** if wanted | Canteen and bus timings, PF, holidays, policies; answers only from company documents | SOS, emergency steps, instant supervisor alert |

> Not a chatbot that happens to speak: a voice-operated workplace action system. Nothing is "done" until the backend says so.

---

## KamSathi at a glance

From the problem on the floor to the records in your systems: how KamSathi works, what it is built on and what it costs to run.

<table>
<tr>
<td width="50%"><img src="docs/media/deck/02-problem.jpg" alt="The problem" /><br/><b>The floor is locked out of its software.</b> 2.7 B deskless workers, 10.6% of India speaks English.</td>
<td width="50%"><img src="docs/media/deck/03-solution.jpg" alt="The solution" /><br/><b>Speak once, the work gets done.</b> One sentence becomes a ticket, a link to the earlier fault and an alert.</td>
</tr>
<tr>
<td><img src="docs/media/deck/07-zero-taps.jpg" alt="Zero taps" /><br/><b>Zero taps.</b> Open with "Hey Google", talk, confirm, and close with "Bye KamSathi".</td>
<td><img src="docs/media/deck/08-real-records.jpg" alt="Real CRM records" /><br/><b>Real records.</b> The same ticket in Salesforce and ServiceNow, routed to the technician.</td>
</tr>
<tr>
<td><img src="docs/media/deck/11-tech-stack.jpg" alt="Tech stack" /><br/><b>Google powers every layer.</b> Gemini Live, ADK, Firebase, Cloud Run, Workspace.</td>
<td><img src="docs/media/deck/16-launch.jpg" alt="Launch ready" /><br/><b>A real platform.</b> Website, worker app, supervisor portal and two CRMs, working together.</td>
</tr>
<tr>
<td><img src="docs/media/deck/10-architecture.jpg" alt="Architecture" /><br/><b>Gemini talks; typed services act.</b> The model never touches the database.</td>
<td><img src="docs/media/deck/14-cost.jpg" alt="Cost" /><br/><b>About $2.40 per worker per month</b> to run on Google Cloud.</td>
</tr>
</table>

---

## Powered by Gemini and Google

<table>
<tr>
<td align="center" width="16%"><img src="https://img.shields.io/badge/-Gemini%20Live-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white" /><br/><sub>Real-time voice in and out, 29 languages, barge-in, transcription</sub></td>
<td align="center" width="16%"><img src="https://img.shields.io/badge/-Gemini%20Flash-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white" /><br/><sub>Typed chat with the same agent and tools</sub></td>
<td align="center" width="16%"><img src="https://img.shields.io/badge/-Google%20ADK-34A853?style=for-the-badge&logo=google&logoColor=white" /><br/><sub>Agent runtime, 20 typed tools, live streaming</sub></td>
<td align="center" width="16%"><img src="https://img.shields.io/badge/-Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" /><br/><sub>Sign-in (email, Google) and Firestore database</sub></td>
<td align="center" width="16%"><img src="https://img.shields.io/badge/-Cloud%20Run-4285F4?style=for-the-badge&logo=googlecloud&logoColor=white" /><br/><sub>Containerised agent and API, ready to deploy</sub></td>
<td align="center" width="16%"><img src="https://img.shields.io/badge/-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white" /><br/><sub>Native app, tested on a Motorola Edge 40 Neo</sub></td>
</tr>
<tr>
<td align="center"><img src="https://img.shields.io/badge/-Google%20Chat-00AC47?style=for-the-badge&logo=googlechat&logoColor=white" /><br/><sub>Urgent alerts posted to the team space</sub></td>
<td align="center"><img src="https://img.shields.io/badge/-Calendar-4285F4?style=for-the-badge&logo=googlecalendar&logoColor=white" /><br/><sub>Schedule a repair slot, invite the technician</sub></td>
<td align="center"><img src="https://img.shields.io/badge/-Sheets-34A853?style=for-the-badge&logo=googlesheets&logoColor=white" /><br/><sub>Export tickets, team and actions</sub></td>
<td align="center"><img src="https://img.shields.io/badge/-Gmail-EA4335?style=for-the-badge&logo=gmail&logoColor=white" /><br/><sub>Email the shift report</sub></td>
<td align="center"><img src="https://img.shields.io/badge/-Google%20AI%20Studio-4285F4?style=for-the-badge&logo=google&logoColor=white" /><br/><sub>API keys with automatic key failover</sub></td>
<td align="center"><img src="https://img.shields.io/badge/-Google%20Fonts-4285F4?style=for-the-badge&logo=googlefonts&logoColor=white" /><br/><sub>DM Sans across app and portal</sub></td>
</tr>
</table>

<p align="center"><img src="docs/media/google-ecosystem.png" width="520" alt="KamSathi at the centre of the Google ecosystem: Gemini, Vertex AI, Android, Firebase, Cloud Run, Chat, Calendar, Sheets and Gmail" /></p>

**How Gemini is used**

- **Gemini Live (`gemini-3.8-live`)** streams the worker's speech in and KamSathi's voice out over one WebSocket. The worker can interrupt mid-sentence; the reply follows whatever language they switch to.
- **Function calling with `BLOCKING` tools.** Every action (ticket, leave, complaint, reassignment, CRM update) is a typed tool. The model cannot speak a result before the backend returns it, and it must read back the reference number the backend issued.
- **Grounded answers.** Company questions are answered only from retrieved passages of the company's own documents; if nothing is found, KamSathi says so instead of inventing.
- **Gemini Flash** serves the typed chat with the same agent, tools and receipts.
- **Resilience.** Several API keys run behind a key pool with cooldown and failover, so a rate-limited key never drops a conversation.

---

## The worker's journey, step by step

<table>
<tr>
<td align="center" width="25%"><img src="docs/media/app/01-language.png" width="200" /><br/><b>1. Pick a language</b><br/><sub>29 languages, Indian languages first. A five-step tour then plays in that language, spoken by the phone's own voice: instant, free and offline.</sub></td>
<td align="center" width="25%"><img src="docs/media/android/welcome.png" width="200" /><br/><b>2. Welcome</b><br/><sub>One clear action. The background animation plays only on the outer screens.</sub></td>
<td align="center" width="25%"><img src="docs/media/android/home.png" width="200" /><br/><b>3. Sign in</b><br/><sub>Firebase email sign-in with the login the company gives you; new workers sign up and a supervisor approves them.</sub></td>
<td align="center" width="25%"><img src="docs/media/app/04-home.png" width="200" /><br/><b>4. Home</b><br/><sub>Greeting, one orb to tap and talk, things to try saying, and a box to type.</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/media/app/06-voice.png" width="200" /><br/><b>5. Just speak</b><br/><sub>Live captions; older words fade back. A calm glossy mic in a soft well.</sub></td>
<td align="center"><img src="docs/media/app/10-voice-complaint.png" width="200" /><br/><b>6. KamSathi acts</b><br/><sub>"मुझे बिना नाम बताए शिकायत करनी है" → it asks what happened, reads it back, files it anonymously.</sub></td>
<td align="center"><img src="docs/media/app/05-menu.png" width="200" /><br/><b>7. Everything else, one swipe away</b><br/><sub>Side menu: tickets, leave and salary, complaints, company info, SOS.</sub></td>
<td align="center"><img src="docs/media/app/07-leave-salary.png" width="200" /><br/><b>8. Leave and salary</b><br/><sub>Balance, payslip with PF/ESI/advance, attendance, holidays. "Apply for leave" hands it to KamSathi.</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/media/app/08-complaints.png" width="200" /><br/><b>9. Complaints</b><br/><sub>Status of every complaint. Raise one, or raise it anonymously.</sub></td>
<td align="center"><img src="docs/media/android/company.png" width="200" /><br/><b>10. Company info</b><br/><sub>HR contact, emergency numbers, canteen, bus, medical room, pay day.</sub></td>
<td align="center"><img src="docs/media/android/sos.png" width="200" /><br/><b>11. SOS</b><br/><sub>Safety steps first, then one tap to alert the supervisor or call 2222.</sub></td>
<td align="center"><img src="docs/media/app/11-profile.png" width="200" /><br/><b>12. Profile</b><br/><sub>3D avatar, shift, machine and language.</sub></td>
</tr>
</table>

<details>
<summary><b>🤖 Same app on Android</b> (Motorola Edge 40 Neo)</summary>
<br/>
<p align="center">
<img src="docs/media/android/home.png" width="180" />
<img src="docs/media/android/menu.png" width="180" />
<img src="docs/media/android/hr.png" width="180" />
<img src="docs/media/android/complaints.png" width="180" />
<img src="docs/media/android/tickets.png" width="180" />
<img src="docs/media/android/profile.png" width="180" />
</p>
</details>

### Things a worker can say

| Need | They say | KamSathi does |
|---|---|---|
| Hands-free | *"Hey Google, open KamSathi"* (or *"Hey Siri, KamSathi"*) | Opens straight into a live conversation, no tap needed |
| Machine fault | *"Line 2 phir band ho gayi"* | Finds yesterday's MT-1039, reads back, creates **MT-1042** as a recurring high-priority fault, assigns the technician |
| Move machines | *"Can I work on another machine?"* | Checks policy POL-REASSIGN-01, approves **RA-2001** or sends it to the supervisor |
| Leave | *"परसों और उसके अगले दिन casual leave चाहिए"* | Turns "parso" into real dates, checks the balance, files **HR-2003** for approval |
| Salary | *"இந்த மாதம் சம்பளம் எவ்வளவு வந்தது?"* (Tamil) | Reads the payslip: gross, PF, ESI, advance, net |
| Complaint | *"Washroom mein paani nahi hai, naam mat batana"* | Files an **anonymous** complaint; the name is hidden from supervisors and the log |
| Company question | *"కాంటీన్ ఎప్పుడు తెరుస్తారు?"* (Telugu) | Answers from the company's uploaded FAQ |
| Emergency | *"Aag lag gayi!"* | Emergency steps on screen at once and an emergency alert to the supervisor and Google Chat |
| Status | *"मेरी complaint का क्या हुआ?"* | Reads the live status of the worker's own requests |
| Done | *"Bye KamSathi"* | Says goodbye, switches the mic off and closes the app (Android) |

---

## The supervisor's admin portal

<p align="center"><img src="docs/media/portal/portal-01-overview.png" width="900" alt="Admin portal overview" /></p>

| | |
|---|---|
| <img src="docs/media/portal/portal-02-tickets.png" width="440" /><br/>**Tickets**: live from voice, recurring faults flagged, schedule a repair in Google Calendar | <img src="docs/media/portal/portal-03-hr.png" width="440" /><br/>**HR requests**: approve leave (balance updates automatically) with a note to the worker |
| <img src="docs/media/portal/portal-04-complaints.png" width="440" /><br/>**Complaints**: review and resolve; anonymous stays anonymous | <img src="docs/media/portal/portal-05-knowledge.png" width="440" /><br/>**Knowledge base**: drop up to 50 PDFs, Markdown, text or CSV FAQs at once; test a question as a worker would ask |
| <img src="docs/media/portal/portal-06-team.png" width="440" /><br/>**Team**: everyone at the site, their language and status | <img src="docs/media/portal/portal-07-activity.png" width="440" /><br/>**Voice activity**: every tool step, outcome, language and latency, with receipts |

<p align="center"><img src="docs/media/portal/portal-08-integrations.png" width="900" alt="Integrations" /><br/><sub><b>Integrations</b>: choose the company CRM (Salesforce or ServiceNow), optionally copy every ticket to the other one too, connect a Google Chat space, and sign in with Google for Calendar, Sheets and Gmail.</sub></p>

### Every voice ticket lands in the company CRM

A worker says *"Line 2 ki motor kharab hai"*. KamSathi files **MT-1044**, and the same ticket appears as a Salesforce Case and a ServiceNow Incident, each tagged `[MT-1044]`. Closing it in either CRM resolves it in KamSathi and in the other CRM, and the worker hears it the next time they ask.

<p align="center"><img src="docs/media/crm/salesforce-voice-cases.png" width="900" alt="Salesforce Cases created by voice" /><br/><sub><b>Salesforce</b>: Cases created by voice, Origin "Voice", priority set by KamSathi; the newest is owned by the technician.</sub></p>
<p align="center"><img src="docs/media/crm/servicenow-voice-incidents.png" width="900" alt="ServiceNow Incidents created by voice" /><br/><sub><b>ServiceNow</b>: the same tickets as Incidents, in the Plant Maintenance group and assigned to Imran Shaikh, written by the API-only <code>kamsathi.integration</code> user.</sub></p>

---

## Who can use KamSathi

Any organisation where people work with their hands, on shifts, and away from a desk.

| Industry | Who uses it | Typical day-one use |
|---|---|---|
| 🚗 **Automotive and auto components** | Line operators, maintenance technicians | Breakdown reporting, repeat-fault linking, machine reassignment |
| 🥫 **Food, beverage and FMCG** | Packing and filling lines, quality staff | Line stoppages, hygiene SOPs, shift and canteen questions |
| 💊 **Pharma and chemicals** | Plant operators, EHS teams | Safety SOPs by voice, emergency escalation, deviation reports |
| 👕 **Textiles and garments** | Large, mostly women workforces | Anonymous complaints, leave and wage questions in their own language |
| 📦 **Warehousing, logistics and e-commerce fulfilment** | Pickers, loaders, drivers | Shift changes, equipment faults, transport and pay queries |
| 🏗️ **Construction and infrastructure** | Site workers, contractors | Safety alerts, attendance corrections, site information |
| ⚡ **Energy, utilities and mining** | Field crews, control rooms | Incident reporting, lockout-tagout procedures, SOS |
| 🏥 **Hospitals and facility services** | Housekeeping, security, support staff | Facility complaints, HR requests, roster questions |
| 🛍️ **Retail and quick-service restaurants** | Store staff | Leave, payslips, store SOPs, equipment issues |

**Who in the company benefits:** plant heads (fewer unplanned stops, faster repairs), HR (fewer walk-in queries, a clean
grievance trail), EHS (faster emergency response), IT (one tool contract over the systems they already run: Salesforce,
ServiceNow, Google Workspace, and HRMS or CMMS adapters next).

---

## Features

**Worker app (iOS and Android)**
- One-tap live voice with barge-in, live captions and receipts; type instead of speaking at any time
- Hands-free from start to finish: **"Hey Google, open KamSathi"** (Android) opens it already listening; on iPhone a Siri Shortcut that opens `kamsathi://talk` does the same (**"Hey Siri, KamSathi"**). A tap on the icon opens the home screen as usual. **"Bye KamSathi"** ends the conversation and closes the app
- "Learn KamSathi" on the home screen replays the voice tour, labelled in every app language
- 29 languages: Hindi, English, Hinglish, Marathi, Tamil, Telugu, Gujarati, Bengali, Kannada, Malayalam, Punjabi, Odia, Urdu, Arabic, Chinese, Dutch, French, German, Indonesian, Italian, Japanese, Korean, Polish, Portuguese, Russian, Spanish, Thai, Turkish, Vietnamese
- First-run tour in the chosen language, read aloud by the phone's built-in voice (no AI call, works offline); replay any time from the menu
- Machine tickets with full history; leave and salary; complaints (anonymous option); company info; SOS
- Glossy 3D controls, team-made 3D artwork and avatars, DM Sans, calm brand animation on the outer screens

**Agent (Google ADK + Gemini Live)**
- 20 typed tools across machines, HR, complaints, knowledge, CRM and escalation
- Slot filling, read-back confirmation, correction handling, today's date for spoken dates ("parso", "next Monday")
- Language and emergency detection in every supported language, running alongside the model
- Key pool with failover; text endpoint for evaluation

**Operations API**
- Recurring-fault linking, server-side priority, auto-assignment, notifications, reassignment policy engine
- HR: leave balances and approvals, payslips, attendance, requests; complaints with anonymity enforced server-side
- Company knowledge: bulk upload, chunking, Hindi/Hinglish synonym mapping, per-company search
- CRM: Salesforce Cases and ServiceNow Incidents, chosen per company (or both at once), two-way status kept in step across them
- Google Chat alerts for urgent events; full audit log (secrets and anonymous identities redacted); live event stream

**Admin portal**
- Overview, tickets, approvals, HR requests, complaints, team, knowledge base, voice activity, integrations
- Google sign-in; a new verified Google account can create a company workspace and becomes its first supervisor
- Workers select their company plant and the supervisor who should review their signup; that supervisor alone sees and decides the request
- Calendar, Sheets and Gmail from the supervisor's own account (Workspace permissions are requested only when connecting an integration; tokens are not stored on the server)

---

## Architecture

```mermaid
flowchart LR
  subgraph Phone["📱 Worker app · iOS / Android"]
    MIC[Mic 16 kHz] --> WS
    WS --> SPK[Speaker 24 kHz]
    WS --> UI[Captions · receipts · panels]
  end
  WS(["WebSocket /ws/live"]) <--> AG
  subgraph Agent["🤖 Agent service"]
    AG["Google ADK run_live"] <--> GL["Gemini Live<br/>gemini-3.8-live"]
    AG --> TG["20 typed tools<br/>BLOCKING"]
    AG --> SAFE[Language + emergency detectors]
  end
  TG -->|service key + worker id| OPS
  subgraph Ops["⚙️ Operations API"]
    OPS[Permissions · policy · audit] --> FS[(Firestore)]
    OPS --> KB[Company knowledge search]
    OPS --> CRM[Salesforce / ServiceNow]
    OPS --> GC[Google Chat alerts]
    OPS --> SSE[Live events]
  end
  SSE --> PORTAL["🧑‍💼 Admin portal"]
  PORTAL --> GW["Google Calendar · Sheets · Gmail"]
  Phone --> FB[Firebase Auth]
  PORTAL --> FB
```

**Design principle:** Gemini owns the conversation; deterministic services own identity, permissions and every write.
The model never touches the database. It calls typed tools, and the Operations API re-validates everything.

| Layer | Technology |
|---|---|
| Worker app | Expo SDK 58, React Native 0.88, `react-native-audio-api`, `expo-video` |
| Live voice | Gemini Live API (`gemini-3.8-live`), Gemini Flash for typed chat |
| Agent | Google Agent Development Kit 2.14, FastAPI, Python 3.12 |
| Operations API | Node.js 22, Express 5, Firestore (in-memory store for tests and offline demos) |
| Identity | Firebase Authentication (email and Google), verified server-side |
| Admin portal | React 19 + Vite, server-sent events, Google Identity + Workspace APIs |
| Deployment | Docker images for Google Cloud Run |

---

## Built to be trusted

- **No false completion.** Action tools are `BLOCKING`; KamSathi cannot claim success before the backend answers.
- **Confirmation before consequence.** Tickets, leave, complaints and escalations need a clear yes; the API rejects anything unconfirmed (and audits the attempt).
- **Identity is never a tool argument.** The worker comes from the verified session, so the model cannot act for anyone else.
- **Anonymous means anonymous.** Hidden from supervisors, from the portal, and from the audit log.
- **Policy decides, not the model.** Priority, recurrence, leave balance and reassignment come from records and rules.
- **Grounded or silent.** No answer is better than an invented policy, number or timing.
- **Emergencies first,** in every supported language. KamSathi never operates machinery.
- **Secrets stay secret.** Webhook keys are masked; sign-in tokens are redacted from logs; Google tokens stay in the browser.

**Tests:** 38 API tests, 11 agent tests, type-checked app and portal, plus a 30-conversation evaluation set in Hindi, English and Hinglish ([docs/EVALUATION.md](docs/EVALUATION.md)).

---

## Run it

**Teammates:** follow [docs/QUICKSTART.md](docs/QUICKSTART.md). One setup command, one run command.

**Project continuity:** see [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) for dated decisions, progress and next steps.

**Grok / Claude handoff:** see [docs/HANDOFF_TO_GROK_CLAUDE.md](docs/HANDOFF_TO_GROK_CLAUDE.md) for the current state, completed work, remaining tasks, and secret-handling rules.

**Current project documentation:** [technical documentation](docs/TECHNICAL_DOCUMENTATION.md), [marketing documentation](docs/MARKETING_DOCUMENTATION.md), [GTM strategy](docs/GTM_STRATEGY.md), and the [landing page review](docs/LANDING_PAGE_REVIEW.md).

**Design and deployment:** see [docs/UI_UX_TOOLKIT.md](docs/UI_UX_TOOLKIT.md) and [docs/DEPLOY.md](docs/DEPLOY.md). `docs/DEPLOYMENT_PLAN.md` is an older proposal and needs reconciliation with the deployed setup.

```bash
./scripts/setup.sh                # installs everything, keeps existing .env files
./scripts/run.sh ios              # backend + app in the iPhone simulator
./scripts/run.sh android          # backend + app on a USB phone or emulator
./scripts/run.sh backend          # API, agent and admin portal only (http://localhost:5173)
make test                         # all test suites
```

**Accounts:** sign in with the login your team lead shares with you. New workers can sign up in the app; a supervisor approves them in the admin portal.

---

## Coming next

| | Feature |
|---|---|
| 📷 | Point the camera at a machine or QR code; Gemini identifies it and attaches a photo to the ticket |
| 🧠 | Semantic search with Gemini embeddings and Vertex AI RAG Engine for very large document libraries |
| 🔁 | Automatic fallback to a lighter Gemini model when the main model is busy |
| 🧾 | Adapters for SAP PM, IBM Maximo, Darwinbox, Keka and other CMMS / HRMS systems behind the same tools |
| 📴 | Offline queue: speak with no network, sync when back in coverage |
| 🔊 | Shift-start voice briefings and proactive alerts ("Line 2 is down, use Line 3") |
| 🗺️ | Right-to-left layout for Urdu and Arabic, and full panel translations for every language |
| ☁️ | One-click deploy to Cloud Run with Vertex AI for enterprise data controls |
| 📊 | Plant-level analytics: downtime saved, time to repair, grievance trends |

---

## Repository

```
apps/mobile        Expo worker app (iOS + Android)
apps/dashboard     Admin portal (Vite + React)
apps/web           Product website (React + Vite)
services/agent     ADK agent, Gemini Live bridge, tools, evaluation
services/ops-api   Operations API: Firestore, HR, complaints, knowledge, CRM, Google Chat, audit
salesforce/        Salesforce metadata and sample data
docs/              Quickstart, evaluation, UI spec, screenshots
```

---

## Team Googlu

<div align="center">

<img src="docs/media/team-googlu.png" width="220" alt="Team Googlu logo" />

<table>
<tr>
<td align="center" width="220"><img src="docs/media/team-dhruv.jpg" width="140" alt="Dhruv Chaturvedi" /><br/><b>Dhruv Chaturvedi</b><br/><sub>Team Lead · Full Stack</sub></td>
<td align="center" width="220"><img src="docs/media/team-kunal.png" width="140" alt="Kunal Gola" /><br/><b>Kunal Gola</b><br/><sub>Backend &amp; Deployment</sub></td>
</tr>
</table>

</div>

## License

MIT © Dhruv Chaturvedi
