# KamSathi Marketing Documentation

**Reviewed:** 6 December 2026 · **Audience:** frontline operations, plant leadership, HR, EHS, and hackathon judges.

## Positioning

**Category:** voice-first workplace operations assistant.

**Primary promise:** frontline teams can report work issues and make workplace requests in their own words, while supervisors receive a reviewable record.

**Short line:** *Speak once. Get a clear next step.*

Avoid claiming that every request is already filed into every customer system. The product code supports Salesforce and ServiceNow connectors, but each deployment's credentials, chosen provider, permissions, and successful external write must be demonstrated.

## Who it is for

- **Workers:** people on a shop floor, in a warehouse, store, facility, or field role who need to report an issue without navigating a desktop workflow.
- **Supervisors:** team leads who need to triage requests, approve signups, follow repairs, and review activity.
- **Operations / IT / HR buyers:** teams evaluating whether the workflow can fit existing company policies and systems.

## The story to tell

1. **The gap:** frontline work is hands-on and multilingual; many workplace systems assume typing, reading, and time at a desk.
2. **The moment:** a worker says what happened in familiar language and answers only the follow-up questions that are needed.
3. **The trust boundary:** the system reads back the proposed action, waits for confirmation, then asks the backend to enforce policy and perform the write.
4. **The payoff:** the worker receives a reference/next step; supervisors can review the request in the portal and, when configured, in the connected system.

## Message pillars

| Pillar | Proof to show | Careful wording |
|---|---|---|
| Voice-first, multilingual interaction | A real-device conversation with captions and a selected language | “Designed for workers to speak naturally in supported languages.” Publish the exact supported-language list and quality evidence before claiming broad language coverage. |
| Actions with confirmation | Show read-back, explicit yes, API result and receipt | “The app asks for confirmation before a supported action.” Avoid “zero taps” as a universal claim; launch and permissions vary by phone and OS. |
| Supervisor follow-through | Show the same signup/request in the deployed portal | “Requests can be reviewed in the supervisor portal.” Demonstrate the deployed flow and note approval policy. |
| Existing systems | Show a current test record in the relevant customer sandbox/tenant | “Salesforce and ServiceNow connector paths are available; the company selects/configures its integration.” Do not imply both are active for every company. |
| Privacy and accountability | Explain identity handling, audit fields, retention, and anonymous complaints with code and policy | Avoid “anonymous to everyone” until a privacy/security review confirms every path, export, backup, and vendor log. |

## Website review

### What is working

- A distinctive, memorable brand: the helmeted Sathi mascot and 3D treatment make the page recognizable.
- A concise voice-work story and visible Android download, demo, admin link, and sponsor CTA.
- The 1:43 film and product screenshots make the concept concrete; FAQ, security, integrations, and rollout sections create a full product narrative.
- The public root and APK path returned HTTP 200 on 6 December 2026; the admin portal root also returned HTTP 200.
- The live “Ask Sathi” widget answered a basic “What is KamSathi?” question during review.

### Fix before broad promotion

1. **Sync deployed site and source.** The deployed JS currently contains “Rollout” and “14-day trial”; the checked-out `apps/web/src/App.tsx` has an older nav/copy structure and lacks the live visual assets. Identify the deployment commit/repository and restore reproducible source-to-deploy parity.
2. **Make capability claims match the product.** The live page describes company self-registration, plans/trial, integrations and email-domain joining. The repository shows supervisor workspace creation and worker signup approval, but no plans, billing, trial enforcement, or company-domain auto-join implementation was found. Label future flows as coming soon or make the full flow real before promotion.
3. **Prove CRM outcomes.** Validate a new voice request in KamSathi and its matching Salesforce *or* ServiceNow record; show which provider is configured. Replace or label sample IDs/screenshots.
4. **Tighten the hero composition.** The supplied desktop capture has the very large heading colliding visually with the suspended hook and mascot. Keep the dramatic scale but set tested breakpoints, clamp the headline, and ensure the hook does not obscure words or the primary action.
5. **Improve accessibility and performance checks.** Test keyboard/screen-reader navigation, meaningful alt text, contrast, reduced motion, mobile layout, font loading, video loading, and image dimensions. Keep the large 3D media lazy-loaded and provide a static fallback.
6. **Make leads measurable.** The repo's sponsor/invest flow uses a `mailto:` link, not a tracked server form. Add a proper consent-aware form and response path when lead capture is required.
7. **Expand help content.** The widget handles a basic introduction; add tested answers for eligibility, languages, supported devices, data handling, integrations, onboarding, APK installation, and support contact.

## Claim register for outward content

| Claim | Evidence/state | Publishing guidance |
|---|---|---|
| “Built on Gemini” | Agent repository uses Google ADK/Gemini; verify deployed model/config before naming a specific model | Safe at platform level; avoid model version promises. |
| “29 languages” | Appears in old deck and site copy; current signup code has its own language list, but language-level speech quality was not tested here | Publish only after an exact current list and representative evaluation. |
| “Salesforce + ServiceNow” | Provider implementations exist; deployed live writes were not tested in this review | Say “connector support” with configuration caveat; show a current record for stronger claim. |
| “Anonymous complaints” | Product code/deck describe an anonymous path; privacy guarantees were not independently audited | Describe intended flow; avoid absolute anonymity guarantee until reviewed. |
| “14-day trial / choose a plan / domain join” | Present in live page copy, absent from reviewed app/API implementation | Remove, relabel as roadmap, or implement and verify before marketing. |
| “Production ready / available for every plant” | Public endpoints respond; user reports backend is deployed; deployment source mismatch and production checks remain | Use “pilot-ready” only after a supervised pilot; do not claim general production readiness. |
| “$2.38 per worker/month” | Old deck estimate based on Nov 2026 model pricing and usage assumptions | Label as illustrative estimate, dated, with assumptions; refresh pricing before use. |

## Content tone and visual direction

Keep the site's warm, confident, human voice; show workers and real product screens, not generic AI imagery. Use a visually distinctive 3D mascot as a guide, then let live product evidence carry the technical claims. Prefer Hindi/English bilingual examples and readable captions. Every campaign asset should have one primary CTA and a clear indication whether the feature shown is live, a demo, or planned.

## Approved short copy draft

> KamSathi helps frontline teams report breakdowns, request leave, and raise workplace concerns by voice. Workers speak naturally, review what will happen, and receive a clear next step. Supervisors review requests in one portal, with company integrations configured for each deployment.

This is a draft; confirm the supported workflows and live integration behavior in the target deployment before publication.
