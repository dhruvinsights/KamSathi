# KamSathi

**The voice-first operating companion for frontline workers.**
Every worker deserves a voice interface to their workplace, in the language they naturally speak.

KamSathi is a multilingual voice agent for factory, warehouse and plant workers. A worker taps one big button and
speaks in Hindi, English or Hinglish. KamSathi understands the problem, asks only for what is missing, checks
company records and policy, **completes the task in the real backend**, and reads back a voice receipt with a
reference number. Later the worker can ask, *"मेरी complaint का क्या हुआ?"*, and get the live status.

> This is not a chatbot that happens to speak. It is a voice-operated workplace action system.

![CI](https://github.com/dhruvinsights/KamSathi/actions/workflows/ci.yml/badge.svg)

---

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

## Demo

[![KamSathi demo: Hindi/Hinglish voice to a real maintenance ticket](docs/media/demo-poster.png)](docs/media/kamsathi-demo.mp4)

**[▶ Watch the 90-second demo with KamSathi's real voice](docs/media/kamsathi-demo.mp4)**: a Packaging Line 2 breakdown is reported, the earlier MT-1039 is found and linked, MT-1042 is raised as a recurring high-priority fault, the worker is moved to Line 3 under policy (RA-2001), and a follow-up "meri complaint ka kya hua?" gets the live status. In this recording the worker's lines are typed; KamSathi's replies are its live Gemini voice.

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
- POL-REASSIGN-01 policy engine with auto-approval or supervisor approval
- Bilingual SOP retrieval, permission checks, full audit log including blocked attempts, live event stream, metrics

**Control room**
- Live tickets with recurring flags, one-click status updates, reassignment approvals, signup approvals, notifications and KPIs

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

## License

MIT © Dhruv Chaturvedi
