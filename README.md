<div align="center">

<img src="apps/mobile/assets/icon.png" width="96" alt="KamSathi logo" />

# KamSathi

**The voice-first operating companion for frontline workers**
*आपकी आवाज़, आपका काम · Your voice at work*

<a href="https://deepmind.google/technologies/gemini/"><img src="https://img.shields.io/badge/Powered%20by-Google%20Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Powered by Google Gemini" /></a>

<img src="https://img.shields.io/badge/Gemini%20Live%20API-gemini--3.8--live-4285F4?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini Live API" />
<img src="https://img.shields.io/badge/Google%20ADK-Agent%20Development%20Kit-34A853?style=flat-square&logo=google&logoColor=white" alt="Google ADK" />
<img src="https://img.shields.io/badge/Google%20Cloud-Cloud%20Run-4285F4?style=flat-square&logo=googlecloud&logoColor=white" alt="Google Cloud Run" />
<img src="https://img.shields.io/badge/Android-7.0%2B-3DDC84?style=flat-square&logo=android&logoColor=white" alt="Android 7.0+" />
<img src="https://img.shields.io/badge/iOS-16.4%2B-000000?style=flat-square&logo=apple&logoColor=white" alt="iOS 16.4+" />
<img src="https://img.shields.io/badge/Expo-SDK%2058-000020?style=flat-square&logo=expo&logoColor=white" alt="Expo SDK 58" />
<a href="https://github.com/dhruvinsights/KamSathi/actions/workflows/ci.yml"><img src="https://github.com/dhruvinsights/KamSathi/actions/workflows/ci.yml/badge.svg" alt="KamSathi CI" /></a>

Built by <b>Team Googlu</b> · <a href="#team-googlu">meet the team</a>

</div>

---

Every worker deserves a voice interface to their workplace, in the language they naturally speak.

KamSathi is a multilingual voice agent for factory, warehouse and plant workers. A worker taps one big button and
speaks in Hindi, English or Hinglish. KamSathi understands the problem, asks only for what is missing, checks
company records and policy, **completes the task in the real backend**, and reads back a voice receipt with a
reference number. Later the worker can ask *"मेरी complaint का क्या हुआ?"* and get the live status.

> This is not a chatbot that happens to speak. It is a voice-operated workplace action system.

## Demo

<table><tr>
<td width="260" align="center">
<a href="docs/media/kamsathi-demo.mp4"><img src="docs/media/demo-preview.gif" width="240" alt="KamSathi demo: voice to ticket MT-1042" /></a><br/>
<b><a href="docs/media/kamsathi-demo.mp4">▶ Play the full demo (MP4, with voice)</a></b><br/><sub>90 seconds · KamSathi's real Gemini voice</sub>
</td>
<td>

**What happens in the video**

1. *"Bhai, Packaging Line 2 phir se band ho gayi hai, aaj doosri baar"*: KamSathi checks the machine and incident history
2. It finds yesterday's **MT-1039** and asks before acting
3. *"Haan, bhej do"*: **MT-1042** is created as a recurring, high-priority fault, linked to MT-1039 and assigned to the technician
4. *"Can I move to another machine?"*: the reassignment policy is checked, and **RA-2001** is approved (Line 2 → Line 3)
5. *"Meri complaint ka kya hua?"*: the live status comes back

<sub>In this recording the worker's lines are typed; every KamSathi reply is its live spoken voice. Recorded on a physical Android phone.</sub>

</td>
</tr></table>

## Platforms and testing

Built once with Expo / React Native and runs natively on **both iOS and Android**.

| Platform | Minimum version | Target | Tested on | Result |
|---|---|---|---|---|
| **Android** | Android 7.0 (API 24) | Android 16 (API 36) | Motorola Edge 40 Neo, **Android 15**, physical device | ✅ Full voice flow, typing, receipts, requests, profile |
| **iOS** | iOS 16.4 | iOS 26.5 SDK | iPhone 17 Pro Simulator, **iOS 26.5** (Xcode 26.6) | ✅ App runs, all screens tested |
| **Control room** | Any modern browser | | Chrome on macOS | ✅ Live tickets, timeline, approvals, KPIs |

Backend: Ops API on Node.js 22.13+, agent on Python 3.12 with Google ADK 2.14. Both are containerised for Google Cloud Run.

## Speaks the worker's language

Gemini Live understands and replies in the language the worker speaks, and switches mid-conversation when they do. Hindi, English and Hinglish are part of our scripted evaluation set. Tamil and Telugu are supported by the same Gemini Live model and need no app changes.

| Language | Worker says | KamSathi does |
|---|---|---|
| **Hindi** | "पैकेजिंग लाइन 2 फिर से बंद हो गई है, मेंटेनेंस को बता दो।" | Finds MT-1039, confirms, raises MT-1042 |
| **English** | "Line 2 tripped again, motor overload. Please raise a ticket." | Same flow, replies in English |
| **Hinglish** | "Bhai line 2 phir ruk gayi, jaw jam hai, bhej do." | Replies in natural Hinglish |
| **Tamil** | "பேக்கேஜிங் லைன் 2 மீண்டும் நின்றுவிட்டது. மெயின்டனன்ஸுக்கு தெரிவியுங்கள்." | Replies in Tamil and raises the ticket |
| **Telugu** | "ప్యాకేజింగ్ లైన్ 2 మళ్ళీ ఆగిపోయింది. మెయింటెనెన్స్‌కు చెప్పండి." | Replies in Telugu and raises the ticket |
| **Status in any language** | "मेरी complaint का क्या हुआ?" / "What happened to my complaint?" | Reads back the live status of MT-1042 |

## Built to scale

KamSathi separates the *conversation* from the *business systems*, so each part scales on its own:

- **Stateless voice gateway.** Each live call is one WebSocket on the agent service. Instances hold no shared state, so Cloud Run scales them horizontally with traffic and down to zero overnight.
- **Gemini does the heavy lifting.** Speech recognition, reasoning and speech synthesis run in Gemini Live, so adding workers adds no ML infrastructure to operate. The same code runs on Vertex AI (`GOOGLE_GENAI_USE_VERTEXAI=TRUE`) for enterprise quotas, regions and data controls.
- **One tool contract, any backend.** The agent only knows eight typed tools. Pointing them at SAP PM, Maximo, ServiceNow, an HRMS or a CMMS is an adapter change in the Ops API, not an agent rewrite.
- **Multi-site and multi-tenant by design.** Every worker, machine, ticket and policy carries a `site_id`. Policies and SOPs are per site, so a new plant is data, not code.
- **New languages need no code.** Gemini Live handles 90+ languages; a new region only needs its SOPs added to the knowledge base.
- **Production data path.** The Ops API keeps storage behind a small repository layer. SQLite runs the prototype; Cloud SQL or Firestore and Vertex AI RAG Engine are the production swap.
- **Operable at scale.** A server-side audit log for every action, live metrics (sessions, time to ticket, blocked actions), health checks and CI on every push.

## Why KamSathi

### Deep Gemini integration
- **Gemini Live API** (`gemini-3.8-live`) for real-time, interruptible, multilingual speech in and out, with transcription, session resumption and context compression.
- **Google ADK** live runner (`Runner.run_live`) orchestrating the conversation, with an instruction provider that injects the authenticated worker's context.
- **Agentic tool use done correctly:** eight typed tools, worker identity bound from the session (never a model argument), and action tools declared `BLOCKING` so Gemini cannot announce a result before the backend confirms it.
- **Grounded answers** from retrieved SOPs with document ids; "not found" instead of invented policy.
- Vertex AI ready: one environment switch moves the same agent onto Google Cloud.

### A complete, working product
- Working **iOS and Android apps** (tested on a physical Android 15 phone and the iOS 26.5 simulator), a live **control room**, and a real backend that creates, links, routes and audits tickets.
- End-to-end demo of the complete loop, recorded live on a phone: report → recurring-fault link → ticket → reassignment → status follow-up.
- Safety rails: explicit confirmation, permission checks, honest failure messages, emergency handling. **20 automated tests** and CI on every push.

### A real problem, built for adoption
- Frontline workers are the majority of the industrial workforce, and most of them can't stop, type and navigate English portals while operating machines. KamSathi needs one tap and their own language.
- Repeat breakdowns are linked automatically, so root causes surface instead of being re-reported as new.
- Built for adoption: no training, works with gloves and noise, fits on the phones workers already carry, and plugs into the systems a plant already runs.
- Measured, not claimed: the control room tracks voice sessions, actions completed, average time to ticket and unconfirmed actions blocked.

### What's new here
- **Voice receipts:** every action ends with a spoken and visible receipt built only from the backend response.
- **Incident memory:** "it happened yesterday too" becomes a linked, recurring, high-priority ticket.
- **Live action timeline:** workers and supervisors see each agent step as it happens.
- A short, focused [demo video](docs/media/kamsathi-demo.mp4) with the real voice, plus screenshots of every screen below.

### Built in the open
- The whole build is in the open: [project tracker](https://github.com/users/dhruvinsights/projects/6), [epics and user stories](https://github.com/dhruvinsights/KamSathi/issues), commit history and this README.
- Demo video, screenshots and the 30-conversation evaluation set are in [`docs/`](docs/) and ready to share.

## The flagship moment: Speak → Resolve → Remember

> **Worker:** भाई, Packaging Line 2 फिर से बंद हो गई है। आज दूसरी बार हुआ है। Maintenance को report कर दो।
> **KamSathi:** समझ गया। क्या मशीन अभी भी बंद है?
> **Worker:** हाँ, अभी भी बंद है। कल भी यही हुआ था।
> **KamSathi:** मुझे कल की शिकायत MT-1039 मिल गई है। Packaging Line 2, recurring breakdown, maintenance को भेज दूँ?
> **Worker:** हाँ, भेज दो।
> **KamSathi:** शिकायत दर्ज हो गई। Ticket number MT-1042. पिछली शिकायत इसके साथ जोड़ दी है और सुपरवाइज़र को बता दिया है।
> **Worker:** Can I move to another machine while this is being fixed?
> **KamSathi:** Yes. Policy allows it: you're moved to Packaging Line 3, request RA-2001, approved.

What happened underneath, all visible in the app and in the control room:

```json
{
  "action": "maintenance_ticket_created",
  "ticket_id": "MT-1042",
  "worker_confirmed": true,
  "machine": "Packaging Line 2",
  "priority": "high",
  "recurring": true,
  "linked_ticket_ids": ["MT-1039"],
  "assignee": "Imran Shaikh",
  "supervisor_notified": true,
  "status": "assigned"
}
```

## Screenshots

| Onboarding | Welcome | Sign in | Sign up |
|---|---|---|---|
| ![](docs/media/01-onboarding.png) | ![](docs/media/05-welcome.png) | ![](docs/media/06-login.png) | ![](docs/media/07-signup.png) |

| Voice receipt | Recurring fault found | Policy reassignment | Status follow-up |
|---|---|---|---|
| ![](docs/media/10-receipt.png) | ![](docs/media/03-onboarding-3.png) | ![](docs/media/11-reassign.png) | ![](docs/media/12-status.png) |

| Home | My requests | Ticket history | Profile |
|---|---|---|---|
| ![](docs/media/09-home-after.png) | ![](docs/media/13-requests.png) | ![](docs/media/14-ticket-detail.png) | ![](docs/media/15-profile.png) |

**Supervisor control room**: live tickets, action timeline with receipts, approvals and impact metrics.

![Control room](docs/media/16-dashboard.png)

## Features

**Worker app (iOS + Android)**
- One-tap live voice in Hindi, English and Hinglish; the reply follows the language the worker uses
- Barge-in: interrupt KamSathi mid-sentence (platform echo cancellation on both OSes)
- Type instead of speaking, with the same agent, tools and receipts; typing starts a session with the mic paused
- Voice receipts: ticket or request id, priority, status, assignee and linked incidents, shown only from the backend response
- Live action timeline: every tool step is visible as it runs ("checked machine status", "searched earlier complaints")
- Home quick actions, recent tickets, My Requests with full ticket history, profile
- Emergency banner with steps and the plant emergency number for fire, smoke, injury, gas or shock
- Delete chat, onboarding, sign in, self-service signup (approved by a supervisor)

**Agent (Google ADK + Gemini Live)**
- Eight typed tools: worker context, SOP search, machine status, previous incidents, create ticket, ticket status, reassignment, supervisor escalation
- Slot filling, explicit read-back confirmation, correction handling, grounded policy answers
- Action tools run in blocking mode, so no result is announced before the backend confirms it
- Retries with backoff on rate limits; text endpoint for evaluation; opt-in session recording (`KAMSATHI_RECORD_DIR`) for demos and QA

**Operations API**
- Recurring-fault detection and linking, server-side priority, auto-assignment, supervisor notifications
- Two-way Salesforce CRM sync: tickets become Cases, Case status flows back
- POL-REASSIGN-01 policy engine with auto-approval or supervisor approval
- Bilingual SOP retrieval, permission checks, full audit log including blocked attempts, live event stream, metrics

**Control room**
- Live tickets with recurring flags, one-click status updates, reassignment approvals, signup approvals, notifications and KPIs

## Salesforce CRM integration

Every voice ticket is mirrored to **Salesforce as a Case**, and status flows back. When a supervisor closes the Case in Salesforce, the worker hears "resolved" the next time they ask.

| KamSathi | Salesforce Case |
|---|---|
| MT-1042 | `KamSathi_Ticket_Id__c` (external ID; upserts never duplicate) |
| Machine, worker, spoken language | `Machine__c`, `Worker_Id__c`, `Spoken_Language__c` |
| Recurring fault, linked MT-1039 | `Recurring_Fault__c`, `Linked_Tickets__c` |
| Priority, status | Priority (High/Medium/Low), Status (New/Working/Closed) |
| Reported by voice | Origin = **Voice** |

- The voice receipt and KamSathi's spoken confirmation include the Salesforce case number.
- A CRM outage never blocks a worker: the ticket is saved first, sync has a short timeout, and errors are recorded.
- Metadata (fields, Voice origin, `KamSathi Integration` permission set) lives in [`salesforce/`](salesforce/) and deploys with `make salesforce-deploy`.
- Auth: OAuth client credentials through a Salesforce External Client App in production; `make salesforce-dev` writes a session token for local development.

## Architecture

```mermaid
flowchart LR
  subgraph Phone["Worker phone (iOS / Android, Expo)"]
    MIC[Mic 16 kHz PCM] --> WS
    WS --> SPK[Speaker 24 kHz PCM]
    WS --> UI[Transcript · Action timeline · Voice receipts]
  end
  WS(["WebSocket /ws/live"]) <--> AG
  subgraph Agent["Agent service · Cloud Run"]
    AG["Google ADK Runner.run_live"] <--> GL["Gemini Live API<br/>gemini-3.8-live"]
    AG --> TG["Typed tool gateway<br/>8 approved tools"]
    AG --> SAFE[Emergency + language detectors]
  end
  TG -->|service key + worker id| OPS
  subgraph Ops["Operations API · Cloud Run"]
    OPS[Permission and policy layer] --> DB[(Workers · Machines · Tickets<br/>Reassignments · Audit)]
    OPS --> SOP[Grounded SOP search]
    OPS --> SSE[Live event stream]
  end
  SSE --> CR[Supervisor control room]
```

**Design principle:** Gemini owns the conversation and reasoning. Deterministic services own identity,
permissions and every write. The model never touches the database. It calls typed tools, and the Ops API
re-validates everything.

| Layer | Technology | Responsibility |
|---|---|---|
| Worker app | Expo SDK 58 / React Native, `react-native-audio-api` | One-tap mic, echo-cancelled streaming, barge-in, transcript, receipts |
| Live voice | Gemini Live API (`gemini-3.8-live`) | Real-time multilingual speech in and out, interruptions, transcription |
| Orchestration | Google Agent Development Kit (ADK) | Live bidi streaming, instruction, tool calling, session state |
| Action services | Node.js + Express, SQLite | Tickets, recurrence linking, reassignment policy, escalation, audit |
| Knowledge | Bilingual SOP corpus with BM25 retrieval | Grounded answers with document ids; "not found" rather than invention |
| Control room | React + Vite, server-sent events | Live tickets, action timeline, approvals, impact metrics |
| Deployment | Docker, Google Cloud Run | Agent and Ops API |

## What makes it trustworthy

- **No false completion.** Action tools are declared `BLOCKING` on the Live API, so the agent cannot say "done" before the backend answers, and it must speak the reference id the backend returned.
- **Confirmation before consequence.** Tickets, reassignments and escalations need an explicit yes; the Ops API rejects `worker_confirmed=false` with `409`. Every blocked attempt is audited.
- **Identity is not a tool argument.** The worker id comes from the authenticated session, so the model cannot act as anyone else. Workers see only their own tickets.
- **Policy decides, not the model.** Recurrence and priority are computed from records. Reassignment auto-approves only when all of POL-REASSIGN-01's conditions hold; otherwise it goes to the supervisor.
- **Grounded or silent.** Policy answers come only from retrieved SOP passages; unrelated questions return nothing to cite.
- **Emergencies first.** Fire, injury, gas or shock (in Hindi, Hinglish or English) triggers emergency steps on screen and an emergency-severity supervisor alert.
- **Never controls machinery.** KamSathi reports and routes; it does not start, stop or reset equipment.
- **Built for the floor.** Platform echo cancellation (iOS voice processing, Android `voiceCommunication`), noise-tolerant VAD, large targets, haptic confirmations, screen kept awake.

## Repository

```
apps/mobile        Expo iOS + Android worker app
apps/dashboard     Supervisor control room (Vite + React)
services/agent     ADK agent, Gemini Live bridge, tools, evaluation harness
services/ops-api   Operations API, seeded plant, SOPs, audit, metrics
docs/              Architecture, demo script, evaluation results
```

## Run it locally

**Teammates:** follow [docs/QUICKSTART.md](docs/QUICKSTART.md): one setup command, one run command, iOS simulator or Android.

Requirements: Node 22.13+, Python 3.12, and a Gemini API key from Google AI Studio (or a Vertex AI project).

```bash
make setup
cp services/agent/.env.example services/agent/.env   # add GOOGLE_API_KEY
make dev          # ops-api :8090, agent :8080, control room :5173
make test         # all suites
```

**On a phone** (same Wi-Fi as the laptop):

```bash
make android      # Android phone over USB with USB debugging on
make ios          # iPhone over USB (sign in to Xcode with your Apple ID once)
make mobile       # then start Metro; the app finds the laptop automatically
```

Demo sign-in: **Ramesh Yadav W-101 / PIN 1010** (Hindi operator on Packaging Line 2), Arjun Nair W-103 / 1030 (English),
supervisor **Meena Kulkarni S-201 / 2010** for the control room. Reset the plant with `make seed`.

## Evaluation

`services/agent/eval/cases.json` holds 30 scripted conversations: 10 Hindi, 10 English and 10 Hinglish. They cover fault
reports, follow-ups, policy questions, reassignment, emergencies, mid-sentence corrections and out-of-scope requests.
Results are in [docs/EVALUATION.md](docs/EVALUATION.md).

## Roadmap

Adapters for real CMMS / HRMS / ERP systems behind the same tool contract, Vertex AI RAG Engine for large SOP
libraries, Agent Platform Sessions and Memory Bank, more Indian languages, QR or photo machine identification.

## Team Googlu

<div align="center">

<img src="docs/media/team-googlu.png" width="220" alt="Team Googlu logo" />

<table>
<tr>
<td align="center" width="220"><img src="docs/media/team-dhruv.jpg" width="140" alt="Dhruv Chaturvedi" /><br/><b>Dhruv Chaturvedi</b><br/><sub>Team Lead</sub></td>
<td align="center" width="220"><img src="docs/media/team-kunal.png" width="140" alt="Kunal Gola" /><br/><b>Kunal Gola</b><br/><sub>Team Member</sub></td>
</tr>
</table>

</div>

## License

MIT © Dhruv Chaturvedi
