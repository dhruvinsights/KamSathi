# KamSathi: Idea Submission

**Problem statement:** PS-03, Customer & Frontline Voice Agents (secondary: PS-02)

## Problem

Frontline workers in factories, warehouses, retail and field operations are often cut off from the enterprise systems that
run their work. Those systems assume someone who can stop, read English, type and navigate a portal. A machine
operator wearing gloves on a loud floor cannot. Reporting a breakdown, finding the right safety procedure, checking a
complaint or asking to move to another machine usually means finding a supervisor or filling a form later. Reports made
by word of mouth leave no record, repeat failures are not connected, and nobody can track what happened.

## Solution

KamSathi is a multilingual, voice-first workplace companion built on Gemini and the Google Cloud agent stack. A worker
taps one button and speaks naturally in Hindi, English or Hinglish. KamSathi:

1. **Understands** the intent, urgency and missing details, including code-switching, corrections and interruptions.
2. **Checks** the worker's context (site, shift, assigned machine, open tickets) and approved SOPs.
3. **Acts** through a typed, permission-checked tool gateway: it raises maintenance tickets, links recurring faults to
   earlier incidents, requests reassignment under policy and escalates to the supervisor.
4. **Closes the loop** with a spoken and visible **voice receipt** (for example MT-1042, high priority, linked to
   MT-1039), and answers later follow-ups such as "मेरी complaint का क्या हुआ?" with the live status.

## Key innovation: voice-to-resolution

KamSathi completes and tracks real workplace tasks by voice. Its memorable moment is when the worker says "it happened
yesterday too", and the agent finds the earlier incident, links it and raises the ticket as a recurring breakdown at
high priority.

## Trust by design

- Consequential actions need explicit spoken confirmation; the backend rejects unconfirmed requests.
- Action tools run in blocking mode on the Live API, so the agent cannot announce a result before the backend confirms it.
- Worker identity comes from the authenticated session, never from the model.
- Policy answers come only from retrieved documents; no invented procedures.
- Emergency speech (fire, injury, gas, shock) triggers emergency steps and an emergency alert to the supervisor.
- Every tool call and outcome, including blocked ones, is written to an audit log shown live in the control room.
- KamSathi never operates machinery.

## Technology

Gemini Live API (`gemini-3.8-live`) for real-time multilingual speech, Google Agent Development Kit for live
orchestration and tool calling, Gemini for evaluation in text mode, Google Cloud Run for deployment, Expo / React
Native for iOS and Android, Node.js operations services and a React control room.

## Expected impact

- Report a fault in under a minute without typing, in the worker's own language.
- Recurring failures become visible and linked instead of being re-reported as new.
- Supervisors get a live, auditable picture of floor issues and approvals.
- The same tool contract can connect to an existing CMMS, HRMS or ERP.

## Vision

Every frontline worker should be able to reach their workplace systems, knowledge and support simply by speaking, in
the language they are most comfortable using.
