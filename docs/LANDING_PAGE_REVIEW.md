# KamSathi Landing Page Review

**Reviewed:** 6 December 2026 · **URL:** [https://kamsathi.web.app/](https://kamsathi.web.app/)

## Summary

The live site has strong visual identity and a memorable voice-first narrative. The 3D mascot, suspended industrial hook, oversized headline, and clear Android/demo actions give it a distinctive campaign feel. It reads as a real product site rather than a generic hackathon template. The page also offers practical paths to the APK, demo film, admin portal, FAQ, integrations, security information, and sponsor contact.

The primary concern is trust and reproducibility: the live site's copy and assets do not match the repository's checked-out website source. In addition, some live claims describe rollout, trial, company onboarding, and integrations that are not represented in the reviewed application/API implementation. Resolve those before using the site as the definitive description of the product.

## What was checked

- Live landing page title, metadata, top-level navigation and rendered copy.
- Live bundle markers for Rollout, 14-day trial, company email, and 29 languages.
- APK, portal, and landing-page root HTTP response status.
- Basic Ask Sathi widget response.
- Checked-out `apps/web/src/App.tsx`, public assets, and recent website commits.
- Source paths for signup options, supervisor approvals, Google/email authentication, and Salesforce/ServiceNow providers.

## Findings

### Visual and content strengths

- High brand recall from Sathi's 3D hardhat mascot.
- Strong hero concept tying speech to a completed workplace task.
- Demo film and product imagery help visitors understand the experience quickly.
- The page provides several audiences with relevant next steps: worker APK, supervisor portal, demo, FAQ, and sponsor action.
- The help widget answered a basic product question in the live review.

### Issues to resolve

| Priority | Finding | Recommended action |
|---|---|---|
| P0 | Live site bundle has newer structure and copy than checked-out `apps/web` source. Live bundle contains Rollout/trial copy absent from source; expected 3D image paths were not in checked-in `apps/web/public`. | Identify the deployed revision and source repo. Restore source-to-live parity, then record the deployed SHA and make builds reproducible. |
| P0 | Live copy describes 14-day trial, company plan selection, company email signup/domain joining, and integrations as a rollout sequence. Reviewed API/app source has company workspace creation and signup approval, but no trial, billing, or domain-based auto-join implementation was found. | Remove or label these steps as planned until the feature exists and is verified end-to-end. |
| P1 | Screenshot supplied by the user shows the desktop headline competing with the hook and mascot; the type scale is extremely large. | Keep the dramatic visual but retest desktop/tablet/mobile breakpoints and prevent decorative elements from obscuring the key message or CTA. |
| P1 | Site says requests land in Salesforce, ServiceNow and HR systems. Code has Salesforce/ServiceNow providers and internal HR workflows, but external HRMS connectors were not verified. | Name only currently configured integrations and distinguish internal request handling from external HRMS sync. |
| P1 | “29 languages”, “zero taps”, “anonymous”, “production-ready”, and cost copy are broad claims inherited from the idea deck. | Attach current evaluation evidence and precise scope; soften claims that have not been independently verified. |
| P2 | Sponsor/invest CTA in checked-out source uses `mailto:`; visitor conversion and follow-up are not measurable. | Add a consent-aware form, confirmation state, and spam controls if sponsor leads matter. |
| P2 | Help widget was only checked with one general question. | Add source-grounded answers and test install, eligibility, supported language, privacy, integration, onboarding, and contact questions. |

## Runtime checks

As reviewed on 6 December 2026, `https://kamsathi.web.app/`, `https://kamsathi.web.app/downloads/kamsathi.apk`, and `https://kamsathi-googlu-portal.web.app/` returned HTTP 200. This establishes URL reachability only. It does not confirm APK signing, backend API health, user login, request persistence, CRM writes, or that the portal's data is fresh.

## Recommended release checklist

- [ ] Identify source revision and build pipeline behind the deployed website.
- [ ] Confirm every live section, CTA, and image exists in the source repo.
- [ ] Review all statements against code and a testable deployed flow.
- [ ] Validate layout at desktop, tablet, and narrow Android widths.
- [ ] Check screen-reader labels, keyboard navigation, contrast, reduced-motion mode, image alt text, and video captions.
- [ ] Verify APK checksum, release signature, version, install instructions, privacy and support links.
- [ ] Test links for APK, portal, demo, privacy, sponsor, and help widget.
- [ ] Capture the deployed commit SHA and review date in the launch checklist.
