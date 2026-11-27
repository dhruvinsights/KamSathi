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
make dev          # ops-api :8081, agent :8080, control room :5173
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
