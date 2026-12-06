# KamSathi Go-to-Market Strategy

**Version:** 0.1 · **Date:** 6 December 2026 · **Stage:** hackathon build moving toward a first design-partner pilot.

## GTM objective

Use the hackathon submission to recruit one small, measurable frontline pilot—not to imply broad commercial readiness. The first pilot should establish whether workers can complete a useful action by voice, whether supervisors can process it, and whether the configured backend/CRM path is reliable.

## Initial market wedge

Start with one plant or warehouse where a supervisor can sponsor the test and a maintenance or HR workflow is easy to observe. Recommended first workflow: **machine breakdown intake and supervisor triage**. It is frequent, has a clear record and owner, and can be tested without promising payroll integrations. Add leave/HR after company policy, data access, and approval rules are agreed.

### Ideal first design partner

- 50–500 frontline workers at one site.
- A supervisor and operations/IT contact willing to participate in a two-week evaluation.
- Android devices available to test, including the target network/noise conditions.
- One CRM/CMMS tenant or a clearly labeled KamSathi-only test path.
- Permission to measure completion, correction, time-to-triage, and worker/supervisor feedback.

## Pilot offer and success criteria

**Offer:** assisted setup for one site, one workflow, a small set of workers, and weekly review. Provide the APK through a controlled distribution channel; supervisors use the hosted portal. Keep test and customer data distinct. Agree in writing what data may be captured and who can access it.

| Measure | Pilot target to validate (not a current product claim) |
|---|---|
| Successful request capture | At least 90% of scripted breakdown reports create a reviewable record. |
| Correctness | At least 95% of required fields match the worker's confirmed intent after any clarification. |
| Time | Median time from opening the app to a confirmed request under 90 seconds. |
| Supervisor follow-through | At least 90% of pilot requests receive a disposition within the agreed site SLA. |
| Integration reliability | Every test write is either confirmed in the external system or clearly marked pending/failed; no silent success. |
| Adoption and usability | At least 70% of invited pilot workers complete two or more test requests; gather language-specific feedback. |
| Safety | Zero unconfirmed writes; all simulated emergency paths reviewed by the site safety owner before use. |

Set baseline and denominators with the design partner before calling any target achieved. Do not report two scripted successes as production accuracy.

## Acquisition and conversion path

1. **Awareness:** hackathon demo, project website, founder LinkedIn posts, targeted introductions to plant/warehouse operators, and a short technical/product blog.
2. **Interest:** landing page with one CTA (“Request a pilot”), 1:43 demo, clear APK/admin portal links for evaluators, and a capability/limitations FAQ.
3. **Qualification:** 30-minute discovery covering site, workflow, languages, devices, network, CRM/HR stack, security contact, and pilot sponsor.
4. **Readiness:** technical workshop; verify API reachability, tenant sandbox, role mapping, data retention, incident/escalation path, and support responsibilities.
5. **Pilot:** one site, one workflow, limited users, baseline, weekly review, and written exit criteria.
6. **Decision:** expand, iterate, or stop based on agreed metrics. A second site is the first scale test.

## Packaging and business model hypotheses

Treat these as hypotheses to interview and validate, not published prices:

- **Paid site pilot:** fixed setup/pilot fee that covers configuration, training, and support.
- **Per active worker subscription:** monthly fee with a minimum site commitment; separate AI/voice usage allowance and overage guardrail.
- **Enterprise tier:** multiple sites, SSO/identity controls, customer-managed connector configuration, audit/export controls, SLA and support.
- **Implementation services:** one-time connector, policy, and data mapping when a customer needs work beyond standard configuration.

The old deck's roughly $2.38 per-worker monthly figure is an AI/hosting estimate based on specific usage assumptions, not a validated cost of service or customer price. Recalculate current Gemini, Cloud Run, support, onboarding, and connector costs before offering a price. Avoid “no per-seat licence” until a commercial model is chosen.

## Distribution and trust prerequisites

- **APK:** distribute a versioned, release-signed artifact with checksum, minimum Android version, permissions, install steps, privacy policy and support contact. A 200 response from the APK URL is not a signature/security review.
- **Portal:** invite supervisors through an explicit onboarding process; explain company ownership and who receives worker signup approvals. Do not market a 14-day trial or self-serve plan flow until implemented.
- **Identity:** Google and email/password are present in source; OTP is not. Confirm customer identity policy before promising OTP.
- **Data:** publish accurate collection, retention, deletion, processor and access details. Complete a privacy/security review of voice data, complaint anonymity, audit logs, and external model processing.
- **Integrations:** configure one customer-approved connector at a time, use least-privilege credentials, and demonstrate a test record before enabling live writes.
- **Support:** publish a support channel, incident owner, business-hours expectation, and escalation route before inviting external users.

## Hackathon and launch assets

Priority sequence:

1. Technical documentation, marketing documentation, and this GTM plan.
2. Fix the live website/source mismatch and remove or qualify unsupported rollout/trial claims.
3. Record an end-to-end demo with a current build: worker confirmation → API receipt → portal approval/status → CRM record if actually configured.
4. Update the slide deck around verified outcomes, architecture, measured evaluation, limitations, roadmap, and team contribution. Replace all stale “production ready” assertions and old counts.
5. Publish a LinkedIn launch post and one technical blog, each linking to the demo and pilot CTA.
6. Verify APK signing, install journey, OTP decision, signup approval, privacy/support pages, and help widget before broad distribution.

## 30/60/90-day execution outline

| Window | Outcome | Evidence to retain |
|---|---|---|
| Days 0–30 | Reconcile website deploy source; validate signup approval, real device sign-in, one request flow, one connector sandbox; recruit design partner | Deployment SHA, APK checksum, screen recording, test cases/results, integration receipts, partner notes |
| Days 31–60 | Run controlled site pilot; collect baseline and worker/supervisor feedback; fix the top workflow failures | Weekly metrics, issue log, privacy approvals, reliability and language findings |
| Days 61–90 | Make expand/iterate/stop decision; harden onboarding, support, costs, and repeatable deployment | Pilot report, validated pricing assumptions, deployment runbook, customer-approved case study if allowed |

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Website says trial/domain joining features that do not exist in current code | Reconcile source/deploy and make copy reflect implemented paths. |
| CRM credentials or target instance are not actually healthy | Use sandbox first, run a traceable test write, display provider health, and do not say “filed” without API evidence. |
| Voice self-interruption/echo on the phone | Test in realistic environments with headphones/speaker settings; capture reproducible logs and fix before pilot. |
| Workers cannot understand or trust language output | Use native speakers in evaluation, read back critical fields, allow correction, disclose supported languages. |
| Signup request is not routed to the expected supervisor | Verify selected site/supervisor mapping with multiple test accounts and portal state. |
| Costs or support exceed a low per-worker estimate | Meter model/audio and Cloud costs by site; set use limits and price from total service cost. |
| “Anonymous” complaint promise leaks identity in another surface | Conduct a data-flow and logging audit; scope promises until verified. |

## Decision gates

- **Gate A – demoable:** reproducible live site, signed APK, and an end-to-end scenario with recorded evidence.
- **Gate B – pilot-safe:** approved data handling, identified customer owner, working support/escalation, tested access controls and one verified connector path.
- **Gate C – repeatable:** onboarding and deployment can be repeated at a second site with measured costs and no customer-specific code fork.

Do not move to a wider launch based only on a polished landing page or a successful seeded demo.
