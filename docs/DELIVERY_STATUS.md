<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Kaalaji checkpoint — 4 December 2026

## What is available

This is an **unpublished working-demo checkpoint**, not a production-ready release. View the application in Manus Preview. There is no confirmed live URL. Auto-publish is disabled. The seven fictional accounts and setup instructions are in [README](../README.md); all use the requested demo password `Demo@12345`.

| Account | Role |
|---|---|
| priya@raofamily.demo | Rao family admin |
| arjun@raofamily.demo | Rao family member, Dubai |
| vikram@sharmafamily.demo | Sharma family admin, US Pacific |
| coordinator@kaalaji.demo | Assigned Rao/Gowda families |
| lead@kaalaji.demo | Coordinator lead |
| vendor@hassannurses.demo | Hassan Home Nurses vendor |
| admin@kaalaji.demo | Nonclinical platform admin |

The React/Express/Drizzle app uses the persistent Manus-managed MySQL database. There is no external database, Redis, payment flow or real telephone/SMS/WhatsApp/email delivery. Fictional families, daily scripts, medicine/dose history, alerts, needs, bookings, reports and operational consoles are persisted. Parent privacy and medical-boundary notices remain essential; Kaalaji is not a medical or emergency service.

## Verified evidence, with limits

| Check | Result | Important boundary |
|---|---|---|
| API integration | 67 passed / 0 failed | Fictional HTTP checks, not every endpoint/state |
| Care/vendor flow | 18 passed / 0 failed | No actual visit or booking reminder call |
| Focused security/profile | 32 passed / 0 failed | Concurrent token/call finish, scoped profile and step-up paths |
| Browser flows | 15 passed / 0 failed | Three-language keypad at two widths, medicine password/save/reload; not exhaustive crawler |
| Unit suite | 55 passed / 1 optional DB test skipped | Ten Vitest files; skip is not a pass |
| Original UI route matrix | 546 captures; 560 merged records after targeted rechecks | Zero current flags in this automated subset, not all states/languages/manual review |
| Public contact/mobile menu | 84 passed / 0 failed | Six marketing routes × seven widths × two themes; fixes overlap and phone Sign in reachability |
| Persisted encryption | Five non-empty fields passed | Fictional contact/profile AES-GCM proof, not full clinical-data encryption |
| Real SQL queue and restart | Bounded checks passed | Managed generation 5→6 retained sampled IDs; harmless no-family job ran once after restart, not actual parent-call resumption |
| Red flags | 24 keyword/category fixtures passed | Three separate sampled HTTP timings; not every phrase tested through HTTP |
| Build/design/credits | Compile, typecheck, design lint, source/bundle credit checks pass | Full release credit guard correctly fails on missing final-film evidence |
| Film render guard | Five Node tests passed | Actual render refuses to start before application audit acceptance |

The [test report](TEST_REPORT.md), [feature audit](FEATURE_AUDIT_REPORT.md), [UI audit](UI_AUDIT_REPORT.md) and [independent review](FINAL_REVIEW.md) define the precise claims. Initial JS measures 185.36 KB gzip and lazy 3D 189.54 KB gzip; these do not prove Lighthouse, Core Web Vitals or real-device performance targets.

## Requested files

The source checkpoint archive contains README, DESIGN, all named committed docs, migration/schema/source/tests and the film preparation workspace. The separate evidence archive contains 759 entries: full/targeted screenshots, representative main screens, landing hero/film/contact crops, reports, a credited weekly PDF and the sample call. Its private managed storage key and SHA-256 are recorded in [ARTIFACTS.json](ARTIFACTS.json); it has not been made a public website asset.

The [sample call](SAMPLE_CALL.md) includes its recording-matched transcript and extraction. It is a short 15.6-second illustration, not a full daily call; missing answers stay unknown and no unspecified tablet is assigned to a prescription. The [red-flag language results](RED_FLAG_RESULTS_BY_LANGUAGE.json) explicitly separate deterministic fixture detection from sampled HTTP timing. The [sample weekly PDF](sample-weekly-report.pdf) is fictional and privacy-redacted.

## Not completed, why, and exact next step

| Remaining requirement | Why it is not accepted | Exact next action |
|---|---|---|
| Per-member privacy | Current sharing is per senior, not a separate member policy | Add member-specific consent records, server projection/notification/report filters and negative tests before exposing real care data |
| First-call voice consent | Coordinator-recorded consent and explicit parent commands do not prove full voice onboarding | Implement the multilingual consent-first state machine with recorded evidence and denial/pause tests |
| Cached Manus question audio | Simulator question playback uses an explicit browser fallback | Generate/cache approved-version Kannada/Hindi/English audio through Manus, wire playback and test voice/device behavior |
| Recording retention | Managed physical deletion after 30 days is not implemented/proven | Add private managed-file ownership/retention indexing and authorized deletion workflow, then verify expired objects are inaccessible and erased |
| Approved admin script runtime | CRUD exists but fixed engine does not consume approved runtime versions | Validate approved script schema, bind call snapshots to its version and test mid-call edits plus rollback |
| Booking reminder calls | Verified booking lifecycle passes, but day-before/morning reminder calls are missing | Add idempotent consent/pause-aware booking jobs and prove reminder outcomes in MySQL and the simulator |
| Sunday reports per member | A family report/PDF exists; full 19:00 member-timezone delivery does not | Persist per-member report instances, timezone/DST schedules, filtered page/PDF generation and simulated email delivery tests |
| Newly added parent simulator | Public simulator safely allowlists four seeded slugs | Add an authenticated scoped simulator entry for newly added parents, without making private parents public |
| Full UI/feature acceptance | Existing checks are subsets; manual and exhaustive coverage is unfinished | Exercise every control/state/language/role, every red-flag phrase, scheduler flow, changed-value reload/restart; complete expert, keyboard, screen-reader, older-adult, reflow and low-end-device review |
| PWA, push and performance | Actual install, device notifications and target budgets are unverified | Verify on supported physical devices and run reproducible performance/slow-network/load measurements |
| Final product film and guides | User requires application acceptance first; preparation is 131.704s, with no real route clips/master | After pre-film gates pass, revise timing to 100–130s without shortening the required close, record real actions, render, measure sync/WER/loudness/badge/OCR/readability and upload media |
| Live deployment | Unfinished release must not be published | Complete the above gates, pass final film/credits/build checks, then publish and verify live/device acceptance |

The film ending remains exactly **“Far away. Never out of touch.”**, on the specified dark outro, with the exact WhatsApp contact and mydesignnexus credit. The approval of that ending does not waive the acceptance-before-film rule.

Design & developed by mydesignnexus — https://www.mydesignnexus.in/

WhatsApp Contact: +91 8861 241984
