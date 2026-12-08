<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Kaalaji implementation plan

Use the requested Evening verandah design and the provisioned Manus MySQL database. React, TypeScript and Vite serve a public landing page, family PWA and role-specific consoles from Express under one origin. REST endpoints live under /api/v1; Drizzle handles persisted demo families and domain records. Telephony, SMS, WhatsApp and email are explicitly simulated. No billing or external database.

## Structure
- client/src/pages: landing, authentication, family and operational views.
- client/src/components: shared logo, credit, care UI and layouts.
- client/src/styles: exact light/dark tokens; motion: GSAP timing tokens.
- server: scoped REST authentication and domain services; drizzle: schema and migrations.
- shared: credits, application name and domain types.
- film: narrated product demonstration, script and QA evidence.
- docs: decisions, feature mapping and honest verification reports.

## Phase mapping
1. [x] Read specifications and clone requested design library.
2. [ ] Establish design tokens, credits, motion and living style guide.
3. [ ] Provision schema and deterministic, relative-date fictional seed.
4. [ ] Email/password authentication, sessions and scoped role access.
5. [ ] Senior profiles, recorded consent and privacy.
6. [ ] Medicine lists, dose logging and refill information.
7. [ ] Approved multilingual scripts and voice assets.
8. [ ] Phone simulator and disabled live adapter.
9. [ ] Persisted check-in extraction and transcript.
10. [ ] Red flags, alert acknowledgement and resolution.
11. [ ] Needs, verified vendors and booking lifecycle.
12. [ ] Family app, time-zone pairs, PWA.
13. [ ] Weekly report page and PDF.
14. [ ] Coordinator, vendor and admin operational views.
15. [ ] Public landing, safety, call explanation, guides, contact.
16. [ ] Type checks, security and core behavior tests.
17. [ ] Responsive UI audit and fixes.
18. [ ] Persistence and endpoint feature audit.
19. [ ] Narrated product film and playback section.
20. [ ] Deliver checkpoint, evidence and outstanding work explicitly.

## Design direction
Gentle domestic modernism. Cream is the resting surface; deep sage is reassurance, not decoration. Asymmetric hero with a two-homes miniature scene. Figtree headings and body, Noto fallbacks. House-window mark is the signature; rounded, restrained forms, not glass or gradients. One primary action per view, quiet state transitions, no moving urgent alerts. Brand: care across the distance; kind, steady, clear. Voice: “Know they're okay, every day.” / “Your parent decides what's shared.”

## Evidence checkpoint — 4 December 2026

The open phase boxes are deliberate: working slices do not satisfy every original clause. Implemented and checked slices include persistent MySQL fixtures, seven scoped login roles, multilingual deterministic calls/keypad, urgent alerts and resolution, medicine password step-up, care/vendor HTTP lifecycle, encrypted care profiles, queue locking/retries and safe restart persistence. Latest recorded results are API 67/0, care 18/0, security/profile 32/0, browser flows 15/0 and Vitest 55 passed/1 optional DB skip. The original 546 route captures and 28 targeted rechecks form 560 merged records, not complete all-state/manual acceptance. The public contact overlap has a reserved-header-row fix with a separate 84-case check.

Five workspaces and named audit/film/seed commands are present. Unused starter UI and the unmounted OAuth/tRPC island are removed. Initial JS is 185.36 KB gzip; lazy 3D is 189.54 KB gzip. A managed generation 5→6 restart retained sampled SQL IDs and processed one harmless no-family queue job; actual scheduled parent-call resumption remains unverified.

Continue phases 16–18 by implementing the outstanding per-member privacy, voice-consent/TTS, managed retention, runtime script versions, booking reminders and per-member Sunday delivery clauses, then complete state/language/role, every-control, device, performance and manual acceptance. Do not render the product film early: the new fail-closed pre-film guard preserves that order. The exact approved ending remains “Far away. Never out of touch.”; final film and publication are still pending.
