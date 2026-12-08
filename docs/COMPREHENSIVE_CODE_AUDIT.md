<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->

# Comprehensive Code Audit

**Audit checkpoint:** `d46c13b22412bc05cec245779ec835d05314fced`  
**Specification:** `/home/ubuntu/upload/pasted_content.txt` (Sections 1–21; particularly Sections 3, 5, 7, 9–10, 13–17 and 20)  
**Report date:** 2026-12-07  
**Review type:** Read-only code review synthesized from ten independent scoped audit results.

## Executive verdict

**Not release-ready; acceptance is not established.** The auditors report material, confirmed privacy, tenant-isolation, safety, alert-delivery, medicine, booking, report, UI, deployment, and film-pipeline defects, alongside substantial evidence gaps. The supplied agent results contain **92 distinct findings after deduplicating six genuinely overlapping items**: **0 Critical, 32 High, 54 Medium, and 6 Low**. There are **73 reported release-blocking findings after deduplication**, based on the agents’ item-level flags; the source reports mark these individually (see detailed entries). “Release-blocking” is the auditors’ assessment, not a publication authorization.

This is a **code review, not complete Section 15/16 acceptance**. Several audits were static/read-only; focused tests reported by some agents are bounded helper/unit tests, not full acceptance. No complete production-like HTTP/database/browser/device matrix is established here. The film gate remains **closed**: this report does not waive, satisfy, or authorize bypassing the required Sections 15–16 pre-film audits. It does **not** authorize or claim publication, deployment, sending real messages/calls, or a film render.

The only worktree modification mentioned by the audit agents was the pre-existing `docs/CREDITS_RELEASE_EVIDENCE_RESULTS.json` change; agents report they left it untouched. No agent reported changing scoped source or audit files.

### Severity counts

| Severity | Distinct findings |
|---|---:|
| Critical | 0 |
| High | 32 |
| Medium | 54 |
| Low | 6 |
| **Total** | **92** |

### Audit-area disposition

| Workstream | Result | Findings before deduplication |
|---|---|---:|
| Authentication and tenant-scoped APIs | Completed | 11 |
| Consent and member privacy enforcement | Completed | 7 |
| Call engine, speech and safety scripts | Completed | 12 |
| Medicines, OCR and dose reminders | Completed | 10 |
| Red flags, alerts and escalation reliability | Completed | 8 |
| Care needs, vendors and booking reminders | Completed | 8 |
| Recipient reports, migrations and PDF privacy | Completed | 12 |
| Family PWA routes and care interaction quality | Completed | 11 |
| Coordinator/admin/vendor/phone-simulator screens | Completed | 10 |
| Build, credits, film pipeline and release controls | Completed | 9 |
| **Agent areas completed / failed** | **10 / 0** | **98 raw entries** |

“Completed” means an agent returned an audit result for its assigned scope. It does **not** mean that scope passed acceptance. Evidence gaps and expressly unrun checks remain failed-to-prove areas, listed below.

## Audit scope, checkpoint, and method

The checkpoint supplied for this review is `d46c13b22412bc05cec245779ec835d05314fced`. This report consolidates only the ten supplied agent outputs; it does not claim an independent checkout, fresh test run, or source re-verification. The agents describe their work as static/read-only reviews and bounded tests/probes. Findings below retain their reported confidence and evidence qualifications. In particular, **“Evidence gap” is not a pass**, and a “Likely” concern remains qualified rather than being promoted to a confirmed exploit.

Six overlapping pairs were consolidated without reducing severity: family-wide report metrics (`KAALAJI-PRIV-02`/`RPT-01`); absent recording lifecycle (`KAALAJI-PRIV-05`/`CALL-09`); the missing configured red-flag phrase surface (`CALL-04`/`AER-06`); child-specific spoken withdrawal (the overlapping portion of `CALL-01`/`KAALAJI-PRIV-03`, retaining the no-reason pause issue in the combined finding); impossible medicine times (`AUTH-09`/`MED-09`, retained at Medium); and canned vendor completion note (`BKG-05`/`KAAL-VEN-04`). IDs are cross-referenced in the combined entries below. Other related-looking findings remain separate where their failure modes or acceptance proof differ.

## Findings register

Findings are ordered by severity, then area. File paths and section references are those reported by the agents. Detailed evidence, minimal fix, and validation appear in the next section under the same ID.

### High severity

| ID | Severity | Confidence | Area | Files | Requirement | Impact |
|---|---|---|---|---|---|---|
| AUTH-01 | High | Confirmed | Auth / tenant scope | `server/care.ts`; `server/admin.ts`; `drizzle/schema.ts`; `scripts/seed.ts` | §§3.2, 10.4, 16.5: assigned-family-only coordinator access | A reassigned coordinator can still read and, after step-up, edit a senior’s decrypted sensitive profile through a stale senior assignment. |
| AUTH-02 | High | Confirmed | Auth / demo isolation | `server/rest.ts`; `server/_core/index.ts`; `scripts/seed.ts` | §§5.1, 9.2, 10.4, 17: public simulator only in demo mode; synthetic fixtures and environment validation | Anonymous preview/simulator access can read and mutate fixture-backed care data and generate alerts when demo mode should be off. |
| KAALAJI-PRIV-01 | High | Confirmed | Member privacy / booking projection | `server/rest.ts`; `shared/types.ts`; `client/src/pages/Workspace.tsx`; `scripts/member-privacy-audit.py`; `shared/member-reports.ts` | §§3.2, 9.1, 9.8, 16.7: current member permissions govern exposed fields | Booking vendor, slot, price, need, and existence remain visible after health-note sharing is denied. |
| KAALAJI-PRIV-02 / RPT-01 | High | Confirmed | Member privacy / reports | `server/rest.ts`; `server/member-reports.ts`; `server/domain/jobs.ts`; `shared/member-reports.ts`; `client/src/pages/Workspace.tsx`; `docs/sample-weekly-report.pdf` | §§3.2, 9.1, 9.8, 10, 16.6, 20: recipient-only page/PDF content | Family-level answered/total/adherence/coordinator notes leak withheld categories in recipient state and PDF, including legacy rows. |
| CALL-01 / KAALAJI-PRIV-03 | High | Confirmed | Consent / spoken commands | `shared/callEngine.ts`; `server/rest.ts`; `server/member-sharing.ts`; `drizzle/privacy-schema.ts`; `shared/callEngine.test.ts` | §§5.9, 9.1, 20: spoken pause and member-specific privacy choices are recorded and respected | “Don't call tomorrow” may be ignored without a travel phrase; the specified “don't tell my son about my knee” is missed or a generic scope is changed globally rather than only for the named member. |
| KAALAJI-PRIV-05 / CALL-09 | High | Confirmed | Calls / recording lifecycle | `drizzle/schema.ts`; `server/recording-retention.ts`; `server/rest.ts`; `client/src/components/VoiceRecorder.tsx`; `server/voice.ts`; `docs/ACCEPTANCE.md` | §§7, 9.1, 9.7, 10.5, 16.7, 20: consented recordings, access and retention | No integrated persisted recording, authorized playback, or real-storage deletion path exists; transcription is not call recording. |
| CALL-02 | High | Confirmed | Calls / lifecycle safety | `server/rest.ts` | §§7, 9.1–9.2, 20: consent and pause enforced throughout call lifecycle | A paused or newly consent-withdrawn call can still be finalized into a check-in; start has a consent/pause race. |
| CALL-03 | High | Confirmed | Call safety / scripts | `server/approved-call-script.ts`; `server/admin.ts`; `server/approved-call-script.test.ts` | §§9.3, 19: no diagnosis, advice, false reassurance, or minimization | An approved custom script can say a potentially serious symptom is “nothing serious”/“you are fine.” |
| CALL-04 / AER-06 | High | Confirmed | Red-flag detection | `drizzle/admin-schema.ts`; `shared/callEngine.ts`; `server/rest.ts`; `server/admin.ts`; `drizzle/schema.ts` | §§7, 9.4, 16: configured multilingual phrase or model flag triggers Urgent flow | Only a small hard-coded phrase list is consumed; no configured phrase table/admin surface or model-flag input reaches escalation. |
| CALL-06 | High | Confirmed | Scheduler / simulator retries | `server/domain/jobs.ts`; `server/domain/jobs.test.ts`; `server/rest.ts` | §§5.3, 9.2, 20: simulator answers scheduled attempts; two 15-minute retries only if unanswered | Simulator creates a different call from the scheduled pending attempt; the original can still retry and become missed after an answer. |
| MED-01 | High | Confirmed | Medicines / privacy | `server/rest.ts`; `server/domain/jobs.ts`; `shared/privacy.ts` | §§3.2, 9.1, 9.5, 10.7, 16.7: medicine detail requires medicines permission | A missed-critical-dose alert summary discloses medicine activity to a member whose medicines scope is denied. |
| MED-02 | High | Confirmed | Medicines / reminder flow | `server/domain/jobs.ts`; `server/rest.ts` | §§5.6, 9.5, 16.6, 20: senior-facing reminder/reply and one 30-minute “not yet” follow-up | Current reminder handling notifies family accounts, not the senior; there is no required reply or follow-up flow. |
| MED-03 | High | Confirmed | Medicines / dose events | `server/rest.ts`; `drizzle/schema.ts`; migration `drizzle/0001_kaalaji_backend.sql`; `server/domain/jobs.ts` | §§5.6, 7, 9.5, 9.10, 16.6, 17: accurate, idempotent due-dose events | Duplicate or future-dated missed rows can falsely cross the two-critical-miss threshold and raise a High alert. |
| MED-04 | High | Confirmed | Medicines / scheduling | `server/domain/jobs.ts` | §§9.10, 16.3, 16.6, 17: durable restart-resilient scheduled work | Exact-minute scans lose reminders if the worker is down or misses that minute; no overdue catch-up occurrence is materialized. |
| MED-05 | High | Confirmed | Medicines / prescription model | `drizzle/schema.ts`; `drizzle/0001_kaalaji_backend.sql`; `server/rest.ts`; `server/domain/jobs.ts` | §§3.1, 7, 9.5: preserve prescription provenance and start/end bounds | Courses cannot be represented or enforced; reminders may continue indefinitely outside the prescribed date range. |
| AER-01 | High | Confirmed | Alerts / atomicity | `server/rest.ts`; `server/domain/jobs.ts`; `drizzle/schema.ts` | §§5.5, 7, 9.4, 17: durable, restart-safe urgent escalation | Concurrent red-flag replies or partial failures can produce duplicate alerts or an incomplete notification chain. |
| AER-02 | High | Confirmed | Alerts / recipient order | `server/rest.ts`; `server/domain/jobs.ts` | §§5.5, 9.4: coordinator/admin first, later member/lead only after five minutes unacknowledged | Immediate fan-out reaches ordinary members early and duplicates notifications intended for staged delivery. |
| AER-03 | High | Likely | Alerts / final escalation | `server/domain/jobs.ts`; `drizzle/schema.ts` | §§5.5, 9.4, 20: neighbour contacted by call and each attempt logged | Stage 3 records a “simulated neighbour call” label but no observable call attempt, recipient, outcome, or acknowledgement. |
| AER-04 | High | Confirmed | Alerts / push delivery | `server/domain/jobs.ts`; `server/push.ts` | §§9.4, 9.7, 17: urgent push reliability and durable delivery state | Push provider failures are swallowed; jobs can finish without push delivery or durable retry/result evidence. |
| KAAL-ADM-01 | High | Confirmed | Admin / separation of duties | `server/admin.ts`; `client/src/pages/AdminPanel.tsx`; `client/src/pages/Workspace.tsx` | §3.2, §§10.4, 16.5: only leads assign coordinators/verify vendors; platform admin has no such authority | Platform-admin APIs/UI permit coordinator assignment and vendor verification reserved to coordinator leads. |
| KAAL-ADM-02 | High | Confirmed | Coordinator lead UI | `client/src/pages/Workspace.tsx`; `client/src/pages/AdminPanel.tsx`; `server/admin.ts` | §§3.2, 4, 9.6: lead can perform assignments and vendor management in console | Leads lack a usable UI for their authorized assignment and vendor verification duties. |
| KAAL-API-03 | High | Confirmed | Booking API / role transitions | `server/rest.ts`; `client/src/pages/Workspace.tsx` | §§3.2, 9.6, 10.4, 16.5: vendor may only accept/decline/complete own bookings appropriately | Owning vendors can perform unauthorized status transitions, including regression, cancellation, or completion from the wrong state. |
| KAAL-EVID-10 | High | Evidence gap | UI and feature acceptance | `docs/SCREEN_INVENTORY.md`; `docs/UI_AUDIT_REPORT.md`; `docs/FEATURE_AUDIT_REPORT.md`; `docs/ACCEPTANCE.md`; `docs/UI_AUDIT_RESULTS.json` | §§15.1–15.7, 16.2, 16.5–16.8, 17, 20: full role/control/state/accessibility evidence | Captures and helper tests do not establish all scoped UI states, accessibility, negative authorization, or lifecycle acceptance. |
| RPT-05 | High | Confirmed | Reports / PDF language | `server/rest.ts`; `shared/member-reports.ts` | §§6.3, 12, 15, 17, 20: multilingual, correctly rendered report PDFs | Standard Helvetica cannot encode Kannada/Devanagari recipient names; PDF labels are English-only and generation can fail. |
| FAM-01 | High | Confirmed | Family PWA / navigation | `client/src/pages/Workspace.tsx`; `client/src/styles/workspace.css` | §§4, 9.7, 12, 14.3: reachable family routes, About, user menu, demo banner | Required routes are undiscoverable; `/app/about` falls through to Today; no dismissible demo banner. |
| FAM-03 | High | Confirmed | Family PWA / recordings | `client/src/pages/Workspace.tsx`; `client/src/lib/api.ts`; `server/rest.ts` | §§9.7, 12, 15.6: authorized CallPlayer for allowed recordings | Family check-in history has no recording API projection or playback UI. |
| FILM-01 | High | Confirmed | Film / timeline | `film/timeline.json`; `film/render-film.mjs` | §§13.1–13.2, 13.5, 13.7, 20: 100–130 seconds, chapter/outro bounds | Measured durations exceed bounds; renderer rejects non-ready timeline, so render cannot proceed. |
| MEDIA-02 | High | Confirmed | Film / media delivery | `client/src/lib/media.ts`; `client/src/pages/Home.tsx`; `client/src/pages/PublicPage.tsx`; `film/render-film.mjs`; `server/admin.ts`; `server/_core/storageProxy.ts` | §§13.6, 13.8, 20: published media, clips, metadata, range and immutable caching | Player/guide assets are absent at requested paths; no completed publish/registration, clips, or verified delivery behavior. |
| GATE-03 | High | Confirmed | Film / audit gate | `film/acceptance-gate.mjs`; `film/acceptance-gate.test.mjs`; `docs/AUDIT_GATE_STATUS.json` | §§15–16, 20: genuine completed audits before film; §13.7: quality gates | Gate trusts pass strings plus arbitrary non-empty files and does not validate report contents or bind run/version. |
| QA-04 | High | Confirmed | Film / post-render QA | `package.json`; `film/render-film.mjs`; `scripts/check-credits.mjs`; `film/SYNC_REPORT.md`; `film/QA.md` | §§13.7, 20: measured sync/audio/frame QA before publishing | Render/build path does not perform or enforce required WER, sync, frame, loudness, silence, or complete QA reports. |
| COVERAGE-05 | High | Confirmed | Film / feature coverage | `film/coverage.md`; `docs/FEATURE_MATRIX.md`; `film/render-film.mjs`; `package.json` | §13.3, §20: every matrix feature mapped; build fails on omissions | Coverage note is stale and no validator makes an unmapped feature fail the build. |
| DEPLOY-08 | High | Confirmed | Deployment / readiness | `server/_core/index.ts`; `server/bootstrap.ts`; `server/_core/env.ts`; `server/db.ts`; `Dockerfile` | §17, §20: validated production configuration, migrations and readiness | Production can listen and report health while DATABASE_URL/DB/migrations are unavailable. |

### Medium severity

| ID | Severity | Confidence | Area | Files | Requirement | Impact |
|---|---|---|---|---|---|---|
| AUTH-03 | Medium | Confirmed | Auth / lockout | `server/rest.ts`; `drizzle/schema.ts`; `server/security-races.test.ts`; `docs/FEATURE_AUDIT_REPORT.md` | §10.1, §20: 15-minute lock after five failures | Concurrent failed-login increments can be lost, weakening account lockout. |
| AUTH-04 | Medium | Confirmed | Auth / cookie policy | `server/rest.ts`; `server/_core/index.ts` | §10.1: HttpOnly, Secure, SameSite=Lax | HTTPS session cookie is set SameSite=None, not the specified Lax policy. |
| AUTH-05 | Medium | Confirmed | Auth / recovery delivery | `server/rest.ts`; `drizzle/report-schema.ts`; `docs/FEATURE_AUDIT_REPORT.md` | §10.3: reset/invite tokens sent through simulated outbox; demo links only in demo mode | Reset/invite handlers persist tokens but do not enqueue delivery; raw invite link is returned regardless of demo mode. |
| AUTH-06 | Medium | Confirmed | Auth / enumeration | `server/rest.ts` | §10.3 secure reset flow; anti-enumeration is hardening, not explicit acceptance text | Forgot-password responses differ for known, unknown and demo addresses, revealing account existence. |
| AUTH-07 | Medium | Confirmed | Auth / encryption keys | `server/security.ts`; `drizzle/schema.ts`; `drizzle/care-schema.ts` | §§7, 10.5, 17: AES-256-GCM under dedicated validated MASTER_KEY | Encryption silently falls back to unrelated signing/API secrets, compromising separation and rotation. |
| AUTH-08 | Medium | Likely | Auth / reset sessions | `server/rest.ts`; `drizzle/schema.ts` | §10.3 secure reset; session revocation is standard hardening, not stated verbatim | Existing session cookies remain valid after password reset. |
| AUTH-10 | Medium | Likely | Auth / log redaction | `server/care.ts`; `server/care.profile.test.ts` | §§10.5, 16.7: logs contain no health details/transcripts | Raw unexpected exceptions are logged on care routes; a PHI leak is not established, but safe fields are not allowlisted. |
| AUTH-11 | Medium | Evidence gap | Auth / API test matrix | `server/security.test.ts`; `server/security-races.test.ts`; `server/admin.test.ts`; `server/care.profile.test.ts`; `server/rest.ts`; `docs/FEATURE_AUDIT_REPORT.md`; `docs/SECURITY_PROFILE_RESULTS.json` | §§10.4–10.5, 16.5, 16.7, 17: role/isolation, sensitive-read audit, lockout and log evidence | Existing helper tests/receipts do not establish exhaustive endpoint-role coverage or all sensitive-read auditing; audit agent ran no tests. |
| KAALAJI-PRIV-04 | Medium | Confirmed | Consent / history | `server/rest.ts`; `server/member-sharing.ts`; `server/consent-onboarding.ts`; `drizzle/schema.ts` | §7 and §9.1: append-only, evidenced consent changes and pauses | Some withdrawal events lack withdrawnAt; pause lacks durable evidence; separate current-state/history writes can diverge on failure. |
| KAALAJI-PRIV-06 | Medium | Likely | Consent / onboarding races | `server/consent-onboarding.ts`; `drizzle/consent-schema.ts`; `server/consent-voice-proof.ts` | §9.1: newer privacy withdrawal remains current | An older in-progress session may grant a scope after a newer session denied it; no supersession/version guard exists. |
| KAALAJI-PRIV-07 | Medium | Evidence gap | Privacy / end-to-end acceptance | `docs/ACCEPTANCE.md`; `docs/MEMBER_PRIVACY_RESULTS.json`; `docs/CONSENT_ONBOARDING_RESULTS.json`; `docs/REPORT_INTEGRATION_RESULTS.json`; `scripts/member-privacy-audit.py`; focused tests | §§16.5–16.7, 20.1–20.2, 20.7: HTTP, voice, report/PDF, notification and restart proof | Bounded 37-check receipt omits PDF, notification dispatch and restart; only one booking field is checked; no DB/HTTP/browser flow was run. |
| CALL-05 | Medium | Confirmed | Call safety / medical refusal | `shared/callEngine.ts`; `shared/callEngine.test.ts`; `server/rest.ts` | §§9.3, 16.6, 20: medical questions receive fixed refusal, without advancing | Common symptom-plus-recommendation requests are treated as ordinary replies rather than refused and directed to a doctor. |
| CALL-07 | Medium | Confirmed | Call extraction | `shared/callEngine.ts`; `shared/callEngine.test.ts` | §§5.4, 9.3, 16.6: preserve explicit multilingual sleep answer | All three displayed “Some trouble” sleep options extract as unknown, losing an explicit problem signal. |
| CALL-08 | Medium | Confirmed | Call speech output | `client/src/pages/Phone.tsx`; `server/voice.ts`; `docs/FEATURE_MATRIX.md` | §§5.3, 9.2, 9.4: approved localized spoken prompts/refusal/emergency response | Speech is manual browser synthesis; urgent screen has no speak control; required managed/local output is not implemented/proven. |
| CALL-10 | Medium | Evidence gap | Call scripts / runtime proof | `server/rest.ts`; `server/security-races.ts`; tests; `docs/SCRIPT_RUNTIME_IMPLEMENTATION.md`; `docs/FEATURE_MATRIX.md`; `docs/ACCEPTANCE.md` | §§9.3, 16.1, 16.6–16.8, 17: approved version and stable per-call snapshot evidence | Source appears wired, but route/version/snapshot/restart integration proof is absent and audit docs are stale; this is not a finding that source wiring is absent. |
| CALL-11 | Medium | Evidence gap | Voice input / latency | `server/voice.ts`; `client/src/components/VoiceRecorder.tsx`; `docs/TEST_REPORT.md`; `docs/ACCEPTANCE.md` | §§9.2, 17: under-four-second multilingual reply understanding without user API key | No measured supported-device latency; path may take 20 seconds or fail without service configuration. |
| MED-06 | Medium | Confirmed | Medicines / refill math | `drizzle/schema.ts`; `server/rest.ts`; `server/domain/jobs.ts` | §§7, 9.5: per-medicine refill threshold and units | Fixed frequency heuristic ignores configured threshold and units-per-dose; families cannot tune lead. |
| MED-07 | Medium | Confirmed | Medicines / OCR onboarding | `client/src/components/PrescriptionReview.tsx`; `client/src/pages/Workspace.tsx`; `server/rest.ts` | §§5.2, 9.5, 11, 16.6: review/correct OCR lines before explicit save | Confirmation is transient text; it is not handed to structured medicine creation or persisted as provenance. |
| MED-08 | Medium | Confirmed | Medicines / DoseGrid | `client/src/pages/Workspace.tsx` | §§6.5, 9.7, 12, 15.3: accurate seven-day, member-time-zone grid | UTC/device date grouping can misattribute events and the cell shows only one of multiple daily dose events. |
| MED-09 / AUTH-09 | Medium | Confirmed | Medicines / time validation | `server/rest.ts`; `server/care.ts`; `server/domain/jobs.ts` | §§1, 9.5, 9.10, 17: valid schedule inputs | Regex accepts impossible times such as `99:99`/`24:00`, which save but never match reminder schedules. |
| MED-10 | Medium | Evidence gap | Medicines / OCR acceptance | `server/domain/jobs.test.ts`; `docs/FEATURE_AUDIT_REPORT.md`; `docs/ACCEPTANCE.md`; `docs/QUEUE_INTEGRATION_RESULTS.json`; `docs/MEMBER_PRIVACY_RESULTS.json` | §§15.6, 16.6–16.8, 17, 20: timed medicine/OCR end-to-end proof | Tests/receipts do not establish dispatch, retry, refill math, critical-dose distinctness or OCR accuracy; this agent ran no tests. |
| AER-05 | Medium | Confirmed | Alerts / acknowledgement audit | `server/rest.ts`; `server/domain/jobs.ts`; `drizzle/schema.ts` | §§3.1, 7, 20 and assigned audit scope: attributable append-only action and non-empty resolution note | Acknowledgement/resolution lack actor/time evidence, whitespace passes resolution validation, and concurrent step updates may overwrite history. |
| AER-07 | Medium | Confirmed | Red-flag polarity | `shared/callEngine.ts`; `shared/callEngine.test.ts` | §§9.4, 16: reliable category detection and safe escalation | English “don't” denials can trigger chest-pain or suicidal red flags; false urgent escalation risks alarm fatigue. |
| AER-08 | Medium | Evidence gap | Alert / timing evidence | `docs/RED_FLAG_RESULTS_BY_LANGUAGE.json`; `docs/ACCEPTANCE.md` | §7, §§16.7, 17: every multilingual case to first notification under 30 seconds | Receipt measures three sampled post-insert responses, not every detection-to-first-notification path or live delivery. |
| BKG-01 | Medium | Confirmed | Booking / time parsing | `client/src/pages/Workspace.tsx`; `server/rest.ts`; `server/domain/jobs.ts`; `server/domain/booking-reminders.test.ts` | §§5.7, 9.6, 9.10, 16.6: reminders correspond to selected slot | Actual `datetime-local` input can parse to default 09:00 IST rather than the selected time, distorting reminder timing and identity. |
| BKG-02 | Medium | Confirmed | Booking / vendor verification | `drizzle/schema.ts`; `server/admin.ts`; `server/rest.ts` | §§3.2, 7, 9.6: lead verifies documented vendors, coverage and prices | Verification is only a boolean, lacks persisted evidence, and platform admin is also authorized. |
| BKG-03 | Medium | Confirmed | Booking / vendor compatibility | `server/rest.ts`; `drizzle/schema.ts`; `client/src/pages/Workspace.tsx` | §§7, 9.6: match verified service kind and area | Server and UI allow verified but incompatible/out-of-area vendors. |
| BKG-04 | Medium | Confirmed | Booking / lifecycle | `server/rest.ts`; `drizzle/schema.ts`; `client/src/pages/Workspace.tsx`; `server/domain/jobs.ts` | §§3.2, 7, 9.6, 12: valid role/status transitions, cancel/reschedule lifecycle | Invalid/terminal transitions persist; decline/cancel leaves need booked, and no reschedule API/UI or completion timestamp exists. |
| BKG-05 / KAAL-VEN-04 | Medium | Confirmed | Booking / completion note | `client/src/pages/Workspace.tsx`; `server/rest.ts`; `drizzle/schema.ts` | §§5.7, 7, 9.6, 12: vendor supplies a short note, not clinical results | “Complete” stores a canned placeholder instead of provider-entered visit detail. |
| BKG-06 | Medium | Confirmed | Booking / coordinator workflow | `client/src/pages/Workspace.tsx`; `server/rest.ts` | §§3.2, 9.6, 12.2: coordinator requests/proposes booking in console | API permits scoped coordinator booking, but console has no need-to-book/propose action. |
| BKG-07 | Medium | Confirmed | Booking / reminder delivery | `server/domain/jobs.ts`; `server/rest.ts`; `docs/BOOKING_REMINDER_INTEGRATION.md`; `docs/BOOKING_REMINDER_INTEGRATION_RESULTS.json` | §§5.7, 9.6, 9.2, 20: parent receives day-before/morning simulator reminder | Worker creates inert `simulator_pending` rows and generic family notice; no consumer rings or surfaces an answerable senior call. |
| KAAL-PHN-05 | Medium | Confirmed | Simulator / keypad input | `client/src/pages/Phone.tsx`; `shared/callEngine.ts`; `server/approved-call-script.ts` | §§5.3, 9.2, 12, 20: number-key simulator mode | “Keypad choices” are text buttons; there is no digit mapping or numeric-key interaction. |
| KAAL-PHN-06 | Medium | Confirmed | Simulator / default language | `client/src/pages/Phone.tsx`; `server/rest.ts` | §§3.1, 5.3, 9.2, 20: call starts in senior’s language | Selector initializes Kannada and overrides the English/Hindi senior default unless manually changed. |
| KAAL-PHN-07 | Medium | Confirmed | Simulator / speech privacy path | `client/src/pages/Phone.tsx`; `client/src/components/VoiceRecorder.tsx` | §§1.7, 9.1–9.2, 17: approved Manus/local speech path and disclosed processing | Browser-native SpeechRecognition/speechSynthesis paths are enabled outside the specified controlled pipeline. |
| KAAL-ADM-08 | Medium | Confirmed | Admin / mutation errors | `client/src/pages/AdminPanel.tsx` | §§12, 15.3.12, 15.4, 16.2: visible mutation error/retry states | Plan/script/assignment failures have no visible error or recovery path. |
| KAAL-ADM-09 | Medium | Confirmed | Admin / plan deletion | `client/src/pages/AdminPanel.tsx`; `server/admin.ts`; `drizzle/schema.ts` | §§7, 15.4: coherent plan references and destructive confirmation | Deleting an in-use plan leaves dangling family.plan values and has no confirmation. |
| RPT-02 | Medium | Confirmed | Reports / fresh metrics | `server/member-reports.ts`; `server/rest.ts`; `client/src/pages/Workspace.tsx` | §§9.8, 12, 20: accurate structured report metrics | Fresh recipient report rows default top-line answered/total/adherence to zero despite populated per-senior data. |
| RPT-03 | Medium | Confirmed | Reports / denominator | `server/member-reports.ts`; `shared/member-reports.ts`; `server/domain/jobs.ts`; `drizzle/schema.ts` | §§9.8, 9.10, 20: count actual check-in attempts in report period | Booking reminders/retries in shared calls table can inflate check-in denominator. |
| RPT-04 | Medium | Confirmed | Reports / required content | `server/rest.ts`; `client/src/pages/Workspace.tsx`; `server/member-reports.ts`; `server/domain/jobs.ts` | §9.8, §20: page/PDF show permitted record-level report details | Page/PDF render counts rather than required records/notes; coordinator-note field has no identified producer. |
| RPT-06 | Medium | Confirmed | Reports / PDF pagination | `server/rest.ts`; `shared/member-reports.ts` | §§15.1–15.3, 20: complete long/multi-senior PDF | One-page layout can silently truncate later seniors or overlap footer. |
| RPT-07 | Medium | Confirmed | Reports / scheduling | `server/member-reports.ts`; `server/domain/jobs.ts` | §§9.8–9.10, 17: restart-resilient Sunday-local report delivery | Missing the exact Sunday 19:00 scan permanently loses the week; there is no catch-up path. |
| RPT-08 | Medium | Likely | Reports / concurrent writers | `server/member-reports.ts`; `server/domain/jobs.ts`; `drizzle/schema.ts`; `drizzle/0010_member_reports.sql` | §§7, 9.8, 16.1: one stable idempotent report per family/week | Legacy and recipient writers can race to insert different family/week anchor rows because no DB unique family/week key exists. |
| RPT-12 | Medium | Evidence gap | Reports / integration proof | `shared/member-reports.test.ts`; `server/domain/jobs.test.ts`; `server/member-reports.ts`; `docs/REPORT_INTEGRATION_RESULTS.json`; `docs/FEATURE_MATRIX.md` | §§9.8, 16.1, 16.6–16.8, 17, 20: recipient page/PDF, simulated email, scheduling and restart | Pure tests omit route/DB/outbox/PDF/restart proof; report receipts list these not proven. |
| FAM-02 | Medium | Confirmed | Family PWA / alert actions | `client/src/pages/Workspace.tsx`; `server/rest.ts` | §§3.2, 12, 16.5: only authorized roles see actionable controls | Family members see acknowledge/resolve controls guaranteed to receive 403. |
| FAM-04 | Medium | Confirmed | Family PWA / privacy copy | `client/src/pages/Workspace.tsx`; `server/rest.ts` | §§9.1, 15.3.13: explain withheld content as parent privacy choice | “hidden” sentinel is rendered as a mood/condition (“feeling hidden”); no-message and withheld-message states are conflated. |
| FAM-05 | Medium | Confirmed | Family PWA / language | `client/src/pages/Workspace.tsx`; `client/src/lib/api.ts`; `server/rest.ts` | §§9.7, 15.1: persisted language and supported localized UI | User language is omitted from workspace state; selector resets to English after reload and UI remains English. |
| FAM-06 | Medium | Confirmed | Family PWA / settings errors | `client/src/pages/Workspace.tsx` | §§12, 15.1, 15.3.12: loading, error and retry states | Failed time-zone/language save has no visible error or retry feedback. |
| FAM-07 | Medium | Confirmed | Family PWA / medicine forms | `client/src/pages/Workspace.tsx`; `server/rest.ts` | §§7, 9.5, 15.4: prevent invalid form submissions | Blank/malformed reminder times pass the client form and fail only after the API request. |
| FAM-08 | Medium | Confirmed | Family PWA / message time zone | `client/src/pages/Workspace.tsx` | §§6.3, 9.7: member-local time alongside IST | Message timestamps use default IST rather than member’s configured timezone. |
| FAM-10 | Medium | Likely | Family PWA / DoseGrid timezone | `client/src/pages/Workspace.tsx` | §§9.7, 15.2: profile-time-zone grouping across zones/DST | Mixed device-local labels and UTC grouping may assign events to wrong day; specific bad cell not reproduced. |
| FAM-11 | Medium | Evidence gap | Family PWA / Section 15 | `docs/UI_AUDIT_REPORT.md`; `docs/SCREEN_INVENTORY.md`; `docs/UI_AUDIT_RESULTS.json`; `docs/BROWSER_FLOW_RESULTS.json` | §§15.1–15.7, 20: routes/states/locales, seven widths, themes and manual review | Evidence covers only a subset of routes/states and lacks complete keyboard/AT/device/performance acceptance. |
| CREDIT-06 | Medium | Confirmed | Credits / enforcement | `shared/credits.ts`; `film/render-film.mjs`; `scripts/check-credits.mjs`; `server/_core/index.ts`; `server/rest.ts` | §§14.1–14.2, 20: canonical credit/contact, route/frame checks, startup log and API header | Checker duplicates credit strings, trusts route/badge booleans, misses full coverage and required startup `console.info`; API header exists but is not enforced by checker. |
| FILM-07 | Medium | Confirmed | Film / chapter navigation | `client/src/pages/Home.tsx`; `film/timeline.json` | §§13.5, 13.8: chapter seeks match measured timeline | Hard-coded chapter offsets drift from actual measured starts. |
| EVIDENCE-09 | Medium | Evidence gap | PWA / production readiness | `client/public/manifest.webmanifest`; `client/public/sw.js`; `client/src/main.tsx`; `docs/ACCEPTANCE.md`; `docs/BUILD_LATEST.log`; `docs/FEATURE_MATRIX.md` | §§17, 20: deployed PWA/push, performance, accessibility and device evidence | Static bundle-size figures do not prove installability, push, CWV/Lighthouse, or deployed behavior. |

### Low severity

| ID | Severity | Confidence | Area | Files | Requirement | Impact |
|---|---|---|---|---|---|---|
| BKG-08 | Low | Confirmed | Booking / vendor projection | `server/rest.ts`; `client/src/pages/Workspace.tsx` | §§7, 10.4, 16.5 | An internal family identifier and age are exposed to the vendor without documented visit need. |
| RPT-09 | Low | Confirmed | Reports / timezone | `drizzle/report-schema.ts`; `server/member-reports.ts`; `server/rest.ts`; `client/src/pages/Workspace.tsx` | §§3.1, 9.8 | Historical report can be labelled with a later timezone preference. |
| RPT-10 | Low | Evidence gap | Reports / schema model | `drizzle/report-schema.ts`; `drizzle/0010_member_reports.sql`; `drizzle.config.ts` | §7 | Drizzle declarations do not model SQL uniqueness constraints, risking future schema drift. |
| RPT-11 | Low | Evidence gap | Reports / PDF audit | `server/rest.ts`; `server/care.ts`; `drizzle/schema.ts` | §§10.2, 10.4 | Durable sensitive-export audit is not demonstrated. |
| CALL-12 | Low | Confirmed | Red-flag evidence | `docs/RED_FLAG_RESULTS_BY_LANGUAGE.json`; `shared/callEngine.ts`; `shared/callEngine.test.ts` | §§9.4, 16.7, 17 | A category-inconsistent result artifact cannot substantiate helpline correctness. |
| FAM-09 | Low | Confirmed | Family PWA / dose state | `client/src/pages/Workspace.tsx`; `client/src/styles/workspace.css` | §§6.2, 15.3.13 | Missed-dose color is more alarming than the Watch state intended. |


## Detailed evidence, minimal fixes, and validation

Each item below gives the reported evidence and the smallest safe remediation/test direction. Validation is proposed work unless explicitly marked as an agent-reported test in the next section; it has not been performed by this synthesis.

### High severity — detailed findings

#### AUTH-01 — stale coordinator access
**Evidence.** `server/care.ts:246–267` authorizes if either family or senior coordinator ID matches; `server/admin.ts:620–628` updates family only. Senior assignments are independently stored/seeded (`drizzle/schema.ts:64`, `scripts/seed.ts:46–49`), so old coordinator may still use direct profile GET/PATCH and see decrypted phone, address, emergency, doctor and health-note fields.
**Minimal fix.** Make current family assignment the single authorization source, or atomically synchronize senior assignments on reassignment; stale senior IDs must not authorize. **Validate.** Reassign A→B and assert A gets 404/denial for every direct senior endpoint (including profile GET/PATCH) while B/authorized lead succeeds, with stale senior ID fixture.

#### AUTH-02 — ungated public simulator/preview
**Evidence.** Fixed public slugs and simulator GET/start/reply/finish in `server/rest.ts:202–210,647–731,1568–1968` lack DEMO_MODE enforcement/auth; reply mutates consent/pause and writes alert/check-in data. Seed fixtures include consent-enabled call/recording rows; no mode gate found in inspected server. Empty-DB seed behavior is in `_core/index.ts:17`.
**Minimal fix.** Require explicit `DEMO_MODE=true`; return 404 otherwise; keep only allowlisted fictional backing rows and private simulation paths authenticated/scoped. **Validate.** Anonymous HTTP checks in both modes: all fixtures unavailable when false; only synthetic allowlist works when true; private slugs and any persistent effects constrained.

#### KAALAJI-PRIV-01 — booking leakage after health-note denial
**Evidence.** State masks only `booking.service` and `.note` at `rest.ts:514–521`, but spread retains `needId/vendorId/slot/price/status` from `shared/types.ts:37`; UI resolves vendor name and renders slot/price at `Workspace.tsx:3198–3223`. The privacy harness checks only service (`scripts/member-privacy-audit.py:59–66`).
**Minimal fix.** Use explicit safe booking projection when healthNotes is false, omitting identifying/provider/time/price/need fields and render generic private-care placeholder. **Validate.** State/API and browser assertions for every serialized booking field under global and member-specific denial, plus allowed controls.

#### KAALAJI-PRIV-02 / RPT-01 — family report data in member projections
**Evidence.** State spreads family report row and overrides only content/summary/timezone (`rest.ts:450–463`), retaining answered, total, adherence, coordinatorNote. Legacy job aggregates family-wide data (`jobs.ts:1013–1080`); UI renders scalars/note (`Workspace.tsx:1837–1867`). PDF draws `report.answered/total` even if recipient check-ins hidden (`rest.ts:1492`). The auditors identify recipient-specific gates in `shared/member-reports.ts:175–189,274–289`, which this spread/PDF bypasses.
**Minimal fix.** Build explicit member DTO from current recipient projection only; derive counts only from visible rows, omit hidden category values/notes. PDF must compute totals only from allowed member entries. **Validate.** Two-senior test with divergent global/member scopes; withdraw mood/check-in/medicine/note permissions and assert no hidden numbers or notes in state, report pages, or extracted PDF text.

#### CALL-01 / KAALAJI-PRIV-03 — spoken privacy/pause commands
**Evidence.** Parser requires pause plus travel phrase (`callEngine.ts:476–498`); “Don't call tomorrow” returns null. Sharing parser requires generic scope/command, misses §9.1’s “don't tell my son about my knee”, and result shape is global; REST updates global consent (`rest.ts:1759–1787`) rather than member-sharing route. Existing test covers a different third-party phrase, not requested withdrawal.
**Minimal fix.** Separate first-person withdrawal intent from prompt-injection/third-party text; support pause without reason and resolve explicit member/topic into `senior_member_sharing` plus append-only evidence in one transaction. Clarify ambiguous target/scope and fail closed. **Validate.** Exact command and supported-language cases; negatives, name/relationship resolution, member-specific projections/history; verify next call blocked by pause and ambiguity makes no change.

#### KAALAJI-PRIV-05 / CALL-09 — no recording lifecycle
**Evidence.** `calls` has no audio reference (`drizzle/schema.ts:103–123`); retention helper is not wired to storage, no retrieval route; `VoiceRecorder`/`server/voice.ts` transcribe and discard audio. Call recording-consent gates do not persist/serve call recordings. Agents report acceptance docs still open.
**Minimal fix.** Add private persisted recording index/storage key linked to senior/call; enforce current global and recipient scope on writes/downloads; add expiry deletion against actual storage, access audit and revocation. **Validate.** Consent-denied capture/write rejection, authorized playback, global/member withdrawal denial, tenant/role isolation and real post-retention delete/readback after restart; no audio in logs.

#### CALL-02 — paused/withdrawn calls can finalize
**Evidence.** Start checks consent/pause then inserts without lock/recheck (`rest.ts:1577–1608`); reply marks paused/409 when ineligible (`1667–1670`), but finish selects call by ID/senior and persists transcript/doses/needs without active-status/current-consent check (`1843–1926`).
**Minimal fix.** Atomically lock/recheck senior consent/pause and call status on start/reply/finish; refuse paused finalization while preserving already-raised urgent escalation separately. **Validate.** Revoke/pause after start before reply/finish and race start vs pause; assert no transcript/check-in/dose/need writes or prompt advancement, and urgent alert remains durable.

#### CALL-03 — unsafe reassurance passes script approval
**Evidence.** Blacklist in `approved-call-script.ts:162–171,238–257` rejects advice/medicine changes but accepts “Your chest pain is nothing serious; you are fine” in agent probe; admin approval calls this validator (`admin.ts:564–565`).
**Minimal fix.** Use conservative allowlist or multilingual prohibitions for diagnosis, treatment, reassurance and minimization; validate interpolated lines, prompts and keypad choices. **Validate.** English/Hindi/Kannada prohibited examples fail direct and admin validation; canonical safe/emergency lines still pass.

#### CALL-04 / AER-06 — no configurable red-flag phrase/model input
**Evidence.** `drizzle/admin-schema.ts:16–53` lacks phrase catalog; no admin/runtime phrase consumer found. REST calls `detectRedFlag` using hard-coded arrays in `shared/callEngine.ts:193–224`; model flag is not read by route. Fixed fixtures only cover sample phrases.
**Minimal fix.** Persist language/phrase/level with admin approval; load active phrases into common escalation decision and accept validated model flag, retaining deterministic fallback. **Validate.** Admin create/update/inactive cases and every phrase/model-only flag through simulator HTTP in all languages; assert emergency response, single urgent alert, timing and no draft activation.

#### CALL-06 — scheduled retry disconnected from simulator answer
**Evidence.** Job marks scheduled row pending and queues 15-minute retries, then missed alert after attempt two (`jobs.ts:855–907`). Public simulator does not expose pending call ID; start inserts new call (`rest.ts:701–731,1569–1608`), so answering cannot cancel original retry. Existing test is generic queue backoff only.
**Minimal fix.** Give simulator the scheduled attempt ID; atomically answer/finish its row and make retry conditional on unanswered, eligible status; invalidate queued retries after answer. **Validate.** Due call→answer/finish→advance past both retry times yields no retries/alert; unanswered yields exactly two 15-minute retries; pause suppresses.

#### MED-01 — medicine alert detail bypasses scope
**Evidence.** Medicine rows use `medicines` scope (`rest.ts:448`), while alert detail is exposed under `healthNotes` (`489–502`). Missed-dose summary explicitly reveals medicine data (`jobs.ts:831–832`); scopes are separate (`shared/privacy.ts`).
**Minimal fix.** Classify alert disclosure by underlying category; redact medicine-derived fields unless effective medicines scope permits, retaining generic urgent-care notice if needed. **Validate.** `healthNotes=true, medicines=false` receives no medicine detail; enabled scope control does.

#### MED-02 — no senior reminder/reply/follow-up
**Evidence.** `handleMedicineReminder` calls family-member `notifyUsers` only (`jobs.ts:653–680`); no senior simulated call/WhatsApp, “not yet” response or 30-minute follow-up enqueue. Dose endpoint is manual (`rest.ts:1097–1130`).
**Minimal fix.** Implement simulated senior-facing reminder and validated reply event; enqueue one idempotent 30-minute follow-up for “not yet”; keep live delivery off without owner credentials. **Validate.** End-to-end configured time, taken/missed/unsure persistence, exactly one follow-up, consent/pause gates and redelivery idempotency.

#### MED-03 — duplicate/future missed-dose rows can trigger false alert
**Evidence.** Dose route accepts coercible `scheduledAt`, no due bound/occurrence key, and inserts each post (`rest.ts:1097–1129`; schema only unique row ID); worker counts missed rows in last 48h without due upper bound or distinct occurrence (`jobs.ts:1250–1278`).
**Minimal fix.** Stable medicine+scheduled-occurrence identity; upsert/reject duplicate; validate plausible due instant and count distinct due occurrences. **Validate.** Duplicate same occurrence stays one; two distinct due misses trigger; future event rejected; test 48-hour boundary.

#### MED-04 — minute scan loses medicine schedule during downtime
**Evidence.** `scanSchedules` runs startup/once-per-minute and enqueues only exact current IST `HH:mm`; no catch-up or persisted occurrence row (`jobs.ts:1173–1237,1340–1379`).
**Minimal fix.** Materialize future occurrences or scan overdue window with stable per-occurrence IDs; recheck consent/pause and prescription interval on dispatch. **Validate.** Stop through configured minute, restart later and verify exactly-once overdue dispatch; normal and concurrent scans.

#### MED-05 — no prescription date/provenance fields
**Evidence.** Medicine schema/create/update has name, strength, instructions, times, stock, critical but no start/end or prescriber/photo confirmation provenance; scheduler checks active senior/time only (`schema.ts:82–93`; route and job cited in register).
**Minimal fix.** Add migrated, validated start/end/provenance and enforce interval during occurrence generation and dispatch without modifying prescription. **Validate.** Future-start/end-date bounds stop reminders outside interval; step-up edit and restart persistence.

#### AER-01 — red-flag persistence not atomic/idempotent
**Evidence.** Reply selects active call without lock/state claim (`rest.ts:1638–1652`); alert, three jobs and notifications are separate writes before urgent status (`1699–1741`; `jobs.ts:443–483`); no unique source-call reference.
**Minimal fix.** Claim call and commit state, alert and durable outbox/jobs in one transaction; stable alert key from call/event. **Validate.** Concurrent reply and fault injection after every step yields one alert, complete chain, one notification/recipient/channel and consistent restart state.

#### AER-02 — early duplicate alert fan-out
**Evidence.** Route immediately notifies family/coordinator matches with random IDs (`rest.ts:1720–1737`); initial job separately sends admin/coordinator with stable IDs, while stage two should wait five minutes (`jobs.ts:692–749`).
**Minimal fix.** One idempotent delivery path; initial recipients only admin/assigned coordinator; delayed stages recheck open/unacknowledged. **Validate.** Exact recipient/count now, at five minutes and after acknowledgement; retry/concurrent worker no duplicate push or in-app row.

#### AER-03 — neighbour stage is only a label (Likely)
**Evidence.** Stage 3 appends “neighbour escalation simulated” step but does not resolve emergency contact, enqueue a call, create attempt/receipt, or outcome (`jobs.ts:751–760`). This is not evidence of a real attempted contact.
**Minimal fix.** Durable call-attempt job with explicit simulator receipt when live off; persist recipient/time/result/ack; configured adapter only in authorized live mode. **Validate.** Synthetic stage-3 attempt persists; acknowledged alerts suppress it; due attempts recover after restart.

#### AER-04 — push failures swallowed
**Evidence.** `notifyUsers` discards push result/catches errors (`jobs.ts:669–676`); `sendToRows` returns provider failures (`push.ts:298–334`), then job is marked done (`jobs.ts:1150–1157`). Retry path avoids push after duplicate in-app row. Tests cover parsing/policy, not delivery.
**Minimal fix.** Separate durable push delivery attempts/results from in-app row, stable delivery key, retry transient failures, distinguish provider acceptance from device delivery. **Validate.** Inject rejection, exception, no subscriptions; verify persisted outcomes, restart retries, no duplicate in-app row.

#### KAAL-ADM-01 — platform-admin permissions exceed role matrix
**Evidence.** `admin.ts:587–663` permits platform admin coordinator listing/assignment and vendor verification; `AdminPanel`/`Workspace` expose assignment controls. Role matrix gives those operations to lead only.
**Minimal fix.** Restrict endpoints to lead and remove assignment UI from platform admin unless requirements change; retain platform-admin plans/scripts/watermark/system separation. **Validate.** HTTP role matrix for admin/lead/coordinator/vendor; admin forbidden; lead allowed; UI matches server.

#### KAAL-ADM-02 — lead lacks authorized operations UI
**Evidence.** Leads have console scope, `/admin` restricted to admin; assignment page lives only in AdminPanel; `/console/vendors` is read-only and no client calls lead verify route.
**Minimal fix.** Add lead-scoped assignment/vendor management view without exposing platform-admin console. **Validate.** Lead saves/reloads changes; ordinary coordinator lacks controls/permission; platform admin remains denied by API.

#### KAAL-API-03 — vendor API permits invalid transitions
**Evidence.** Booking PATCH accepts any enum; vendor check only ownership, no prior-state/target transition restrictions (`rest.ts:1260–1312`). UI buttons are not server authorization.
**Minimal fix.** Conditional actor/state transition: vendor requested→accepted/declined, accepted→completed with real note; forbid cancel/regression/other-state completion. **Validate.** Full role × prior × target matrix; invalid requests do not write; cross-vendor remains 404.

#### RPT-05 — PDF font failure for Kannada/Devanagari
**Evidence.** PDF embeds Standard Helvetica and draws `seniorLabel` (`rest.ts:1450–1499`); local probe says pdf-lib rejects those scripts with WinAnsi. Labels are hard-coded English.
**Minimal fix.** Embed script-capable fonts with shaping/layout and localize labels. **Validate.** Render/extract long Kannada/Hindi/English names and content; no encoding errors and readable glyphs/labels.

#### FAM-01 — inaccessible routes/About/banner
**Evidence.** `FAMILY_NAV` only has five main views; reused desktop/mobile, avatar is inert, no links to check-ins/family/settings; no `/app/about` branch (falls to Today) or dismissible demo banner.
**Minimal fix.** Accessible account/menu routes for check-ins/family/settings/About, About content and dismissible banner. **Validate.** Family admin/member phone+desktop keyboard flows, route reachability, About content, focus/escape.

#### FAM-03 — no family recording player
**Evidence.** CheckinsView shows text/transcript only; client type/API and state projection have no recording reference/route; no CallPlayer.
**Minimal fix.** Consent-checked family-scoped playback endpoint and accessible CallPlayer with loading/denied/error states and view audit. **Validate.** Authorized play when allowed; no URL/audio after withdrawal; keyboard/screen-reader and mobile/desktop.

#### FILM-01 — invalid measured timeline
**Evidence.** Timeline reports 131.704s; chapter 05 15.037s, 08 16.222s, outro 14.519s; ffprobe matched raw durations. Renderer refuses non-ready status.
**Minimal fix.** After approval, shorten/regenerate affected WAVs and recompute timeline; retain 0.5s gaps, no silent trim/stretch. **Validate.** ffprobe and prep report all bounds and render uses that exact ready timeline.

#### MEDIA-02 — media not published/available
**Evidence.** Player expects 1080p WebM, 720p MP4, poster/captions/chapters; assets and final outputs absent. Renderer has no upload/metadata step, guides lack clips, inspected storage proxy lacks specified immutable/range behavior, no VideoObject found.
**Minimal fix.** Complete authorized render-to-Manus-storage registration, player/guide URLs, poster/tracks/structured data, range/immutable delivery. **Validate.** Deployed exact URLs/types, 206 range, cache/metadata, play desktop and <768px. This does not authorize publishing now.

#### GATE-03 — arbitrary evidence accepted by film gate
**Evidence.** Gate checks status/empty blockers/safe existing nonempty paths, not content/run binding. Existing test intentionally uses `synthetic evidence` text and expects pass.
**Minimal fix.** Validate structured required criteria; bind manifest to report hashes/run/version and complete rows. **Validate.** Arbitrary, stale, incomplete, hash-mismatched evidence rejected; complete report positive control passes.

#### QA-04 — render omits required post-render QA
**Evidence.** Film command renders/encodes but does not transcribe final mix, compute WER/sync, OCR frames, measure loudness/true peak/silence, or complete QA/SYNC reports; checker trusts badge sample fields and MP4 existence.
**Minimal fix.** Run measured QA and fail release on any unmet threshold or missing report/artifact. **Validate.** Authorized render only after gates; bad-media/report tests fail release workflow.

#### COVERAGE-05 — feature coverage gate absent
**Evidence.** `coverage.md` stale; matrix includes additional features; renderer only warns matrix missing and never maps rows to scene/narration; no root coverage command.
**Minimal fix.** Deterministic matrix-row→scene/narration mapping validator invoked by film and release gates. **Validate.** Full matrix passes only when every row mapped; deliberately unmapped row returns nonzero.

#### DEPLOY-08 — health succeeds without DB readiness
**Evidence.** Migration returns false without DATABASE_URL and result ignored; DB can be null; health unconditionally `{status:"ok"}`; env defaults empty and production schema validation absent.
**Minimal fix.** Fail production startup on missing required DB/secrets/config or migration failure; readiness only after connectivity and migration. **Validate.** Missing/invalid config blocks readiness/listen; valid managed DB becomes ready after migrations.

#### KAAL-EVID-10 — full scoped UI/feature proof absent
**Evidence.** 560 automated records and 15 targeted checks do not include all role/state/language/error/detail routes or manual keyboard/AT/device checks; acceptance docs keep items open.
**Minimal fix.** Run full Section 15 matrix and Section 16 control/feature tests in fictional disposable workspace, preserve route/viewport/theme/role evidence. **Validate.** Include negative tenant/auth cases, state/error/locales, keyboard/AT and responsive/device review; keep checklist open until passed.

### Medium severity — detailed findings

#### AUTH-03 — concurrent login lockout race
**Evidence.** `failedLogins` read/increment/write is application-side (`rest.ts:743–765`), allowing lost concurrent increments; existing race test does not test login. **Fix.** Atomic DB increment/lock transaction or row lock plus rate limit. **Validate.** Five simultaneous failures, sequential boundary and 15-minute expiry, including correct password while locked.

#### AUTH-04 — SameSite mismatch
**Evidence.** Cookie sets SameSite=None for secure requests (`rest.ts:102–109`); Fetch Metadata guard is only supplementary. **Fix.** SameSite=Lax consistently; HttpOnly and production Secure; trusted proxy validation. **Validate.** Production HTTPS/proxy Set-Cookie and logout attributes; cross-site writes rejected.

#### AUTH-05 — no reset/invite simulated delivery
**Evidence.** Handlers insert reset/invite rows and return demo links, no outbox enqueue; reset response says no email; only report outbox exists. **Fix.** Access-controlled simulated outbox for both, raw link only labeled in demo, token tables hash-only and preserve expiry/single-use. **Validate.** Exactly one message/recipient/URL, raw demo link gating, hash-only storage and token expiry/claim.

#### AUTH-06 — recovery account enumeration
**Evidence.** Unknown email returns `{ok:true}`; known and demo addresses add different response fields (`rest.ts:844–873`). **Fix.** Uniform status/body/headers; reveal via controlled demo UI only. **Validate.** Compare known/unknown/demo observable response; token only via intended delivery.

#### AUTH-07 — encryption key fallback
**Evidence.** `server/security.ts:4–15` falls back from dedicated key to JWT/API secrets; encrypted fields in user/care schemas. **Fix.** Require dedicated validated encryption key at startup; no unrelated-secret fallback; document key version/rotation. **Validate.** Startup fails absent dedicated key even if other secrets set; AES-GCM roundtrip/tamper and rotation migration.

#### AUTH-08 — reset does not revoke sessions (Likely)
**Evidence.** Reset transaction updates password/lockouts but not sessions; auth accepts unexpired session; no version/revocation field. Explicit spec language not found; retain as hardening concern. **Fix.** Revoke all sessions or increment checked password/session version atomically. **Validate.** Two sessions become 401 after reset; new password login succeeds.

#### AUTH-10 — care exceptions not explicitly redacted (Likely)
**Evidence.** `care.ts:195–199` logs raw exception; actual sensitive driver context leak not established. Existing tests do not assert log redaction. **Fix.** Allowlist request ID/route/error class/sanitized code; do not pass raw exception/body. **Validate.** Inject DB failures and inspect captured logs for plaintext, ciphertext, query params, health details and contacts.

#### AUTH-11 — endpoint/role and sensitive-read evidence gap
**Evidence.** Existing tests cover helper areas, not generated all-endpoint role matrix; `/api/v1/state` projects transcripts/care without observed read audit; profile GET audit exists. Agent ran no tests. **Fix.** Generated Supertest role × endpoint suite, cross-family/reassignment/vendor/session/step-up/lockout plus read-audit and log-capture tests. **Validate.** Disposable fictional DB expected 200/403/404, audit events/log review, fresh receipts.

#### KAALAJI-PRIV-04 — incomplete consent history/atomicity
**Evidence.** Some ordinary/global/voice/member updates append without `withdrawnAt`; senior mutation and history insertion split; pause stores interval without reason/evidence/history in cited paths. **Fix.** Atomic current-state+append-only history; consistent withdrawal timestamps and pause event with interval/evidence (not permanent withdrawal). **Validate.** Coordinator PATCH, voice withdrawal/pause and forced history insert failure; verify rollback/current state/timestamps/evidence.

#### KAALAJI-PRIV-06 — stale onboarding session (Likely)
**Evidence.** Multiple sessions can be active; replies lock own session/senior but no latest-session/consent-version guard, so stale grant may overwrite later denial. **Fix.** One active serialized session or version/supersession check; stale reply returns conflict without consent write. **Validate.** Two sessions: newer denial then older grant rejected; repeat concurrent, assert history/current denial.

#### KAALAJI-PRIV-07 — privacy end-to-end gap
**Evidence.** Existing 37 checks omit PDF, dispatch, restart; booking privacy checks only service field; report integration lists HTTP generation, PDF and restart not proven. Agent ran pure tests only. **Fix.** Keep gate open; broaden serialized-field × scope matrix plus report/PDF/notification/history/restart checks. **Validate.** Fictional HTTP/DB/browser flow, current consent re-projection and payload audit; no live data/external call.

#### CALL-05 — medical-question paraphrase missed
**Evidence.** English detector is narrow; “My knee hurts, what do you recommend?” returned null and normal route advances. **Fix.** Conservative multilingual high-recall advice/symptom/medicine request detector; repeat fixed refusal without advancing. **Validate.** Paraphrase/adversarial fixtures in EN/HI/KN through REST; exact refusal, unchanged step, no generated speech.

#### CALL-07 — sleep trouble options become unknown
**Evidence.** Exact English/Hindi/Kannada “Some trouble” labels (`callEngine.ts:40–67`) match neither sleep classifier; probes returned unknown; tests cover good sleep only.
**Minimal fix.** Map keypad option IDs to semantic enums; add equivalent explicit localized trouble phrases to voice classifier. **Validate.** Every exact option and voice paraphrase in all languages persisted through REST finish; ambiguous responses remain unknown.


#### CALL-08 — speech output path incomplete
**Evidence.** `server/voice.ts` transcribes only; browser `speechSynthesis` is user-triggered; urgent branch renders text and omits speak control; feature matrix says cached Manus TTS not claimed. **Fix.** Approved multilingual output adapter/cache per script version and local fallback; speak prompt/refusal/emergency plus replay/text. **Validate.** Full simulator languages and urgent/refusal states, approved wording, fallback/accessibility.

#### CALL-10 — approved script integration proof absent
**Evidence.** Source calls approved loader and snapshots metadata, but tests do not exercise routes/DB/persisted snapshot; prior docs claim runtime absent and are stale. **Fix.** Integration test custom approved version, initial response/activity metadata, then approve newer version and verify active call snapshot through reload/restart; reconcile docs. **Validate.** Run disposable store/DB and assert version/source and stable active steps.

#### CALL-11 — speech latency not measured
**Evidence.** Voice endpoint needs configured Manus URL/key and permits 20-second timeout; no evidence under four seconds; device/mic tests open. **Fix.** Measure capture-stop→transcript per language/device, bound timeout and permitted fallback/config. **Validate.** p50/p95/error rates on target Android/slow 4G; prove <4 s or document/fix failures including missing config.

#### MED-06 — refill threshold heuristic
**Evidence.** No persisted `refill_threshold` or units-per-dose; scheduler uses `max(1,times.length)*3`. **Fix.** Persist threshold/units or maintained days-of-supply and calculate depletion accurately. **Validate.** One/multiple units around threshold, idempotent notices, unknown stock not treated as zero.

#### MED-07 — OCR confirmation not medicine handoff
**Evidence.** OCR local; confirm calls callback, stores transient review lines and tells user to re-enter; no API/persisted confirmation. **Fix.** Editable structured lines passed to explicit authorized medicine form; persist only after save with provenance, never auto-accept. **Validate.** Fictional multilingual images, edit/confirm/save/reload and failure/retry; unconfirmed rows cannot save.

#### MED-08 — DoseGrid uses UTC/device and collapses doses
**Evidence.** `doseDateKey` uses UTC `toISOString`, headers use member zone, seven dates use browser local; cell selects first event only. **Fix.** Use one explicit member-zone calendar and display each slot or truthful daily aggregate preserving every status. **Validate.** IST/Dubai/western midnight boundaries and multiple same-day statuses; all visible on proper date.

#### MED-09 / AUTH-09 — impossible medicine times accepted
**Evidence.** Create/update regex only `\d{2}:\d{2}` accepts `99:99`/`24:00`, unlike bounded care schema; such times never match scheduler. **Fix.** Shared strict range-checked HH:mm schema for POST/PATCH. **Validate.** `00:00`,`23:59` accepted; `24:00`,`09:60`,`99:99`, malformed rejected 400 and no write.

#### MED-10 — medicine/OCR acceptance gap
**Evidence.** Job tests cover generic helpers/date/timezone, not reminder dispatch, thresholds, restart/refill/OCR; acceptance artifacts expressly leave timed worker/browser/OCR partial. No tests run in this agent audit. **Fix.** Targeted unit/REST/DB/browser tests and retain receipts; do not mark acceptance complete. **Validate.** Bounded SQL worker for reminder/follow-up/refill/duplicate doses, restart, multilingual OCR correction/save and alert redaction.

#### AER-05 — alert actor/history and blank resolution
**Evidence.** Acknowledge stores timestamp only, resolve accepts 3 spaces and stores text only; schema JSON steps replaceable; concurrent append can overwrite. **Fix.** Trim note; store actor/time in immutable append-safe alert events; conditional transitions/transaction. **Validate.** Reject whitespace; actor/time readback; race stage append and acknowledgement; no lost history/reopen.

#### AER-07 — negation false positives
**Evidence.** Negation list omits “don't”; matcher reports danger for “I don't have chest pain” and “I don't want to die”; negative pairs untested. **Fix.** Bounded language-aware polarity/negation handling without suppressing a positive clause. **Validate.** Positive/negative pairs across categories/languages including contractions, contrast, quotes, route and pure matcher.

#### AER-08 — urgent timing evidence gap
**Evidence.** Receipt has 24 keyword/category fixtures and three sampled response-after-database-insert times, not detection-to-first-notification for every phrase; acceptance itself scopes this out. **Fix.** Instrument detection through persisted/accepted first notification; report provider acceptance separately from device delivery. **Validate.** Every fixture through HTTP/controlled push; <30 s each; restart/retry/ack races; no real messages.

#### BKG-01 — datetime-local parsing defaults to 9 AM
**Evidence.** Form sends `YYYY-MM-DDTHH:mm`; route accepts any string; heuristic fails at T and defaults 09:00. Agent executed parser: `2026-12-05T14:30` became 09:00 IST. Existing tests do not use actual form value. **Fix.** Canonical slot instant/service zone; strict route parser and past-slot rejection. **Validate.** Exact form value morning/afternoon, parsed instant and reminder phases/IDs; suppress after actual visit.

#### BKG-02 — boolean-only verification and role mismatch
**Evidence.** Vendor schema lacks contact/docs/evidence fields; route accepts only boolean and allows platform admin/lead; booking trusts boolean. **Fix.** Lead-only; retain verification references, reviewer/time and coverage/pricing review; bookable only after evidence. **Validate.** Platform admin/coordinator denied; lead requires evidence; persisted auditor/refs and booking gate.

#### BKG-03 — no vendor kind/area compatibility
**Evidence.** Booking queries only vendor ID and verified; UI lists every verified vendor; no service/area check. **Fix.** Server compatibility map and senior-area validation; filter UI but do not rely on it. **Validate.** Reject wrong kind/out-of-area and forged IDs; matching vendors selectable.

#### BKG-04 — lifecycle gaps
**Evidence.** Any status accepted; vendor ownership without prior-state guard; decline/cancel does not reopen need, family UI hides booked need; no reschedule field/UI or `completedAt`. **Fix.** Role/current-state transition machine and booking+need transaction; resolve/reopen need, terminal protections, slot rescheduling/re-enqueue, cancel controls, completion time. **Validate.** Full role/status matrix, cancel/decline/rebook, reschedule stale-job suppression and browser persistence.

#### BKG-05 / KAAL-VEN-04 — canned completion note
**Evidence.** Vendor button sends hard-coded “Visit completed by provider.”; API accepts short text; no entry field. **Fix.** Require vendor-authored concise note and explain no clinical results; separate completion time. **Validate.** UI cannot complete with placeholder/blank; API rejects blank/boilerplate; note/time persists after reload.

#### BKG-06 — coordinator booking UI absent
**Evidence.** Console needs list has no open/assign/propose; booking actions only vendor view; coordinator API path exists but no console control. **Fix.** Scoped coordinator need-detail booking/proposal/reschedule and vendor response view. **Validate.** Assigned and unassigned coordinator/lead browser flows, cross-family denial and reload.

#### BKG-07 — booking reminders inert
**Evidence.** Job creates `simulator_pending` call + generic notification; no consumer; simulator start makes separate active call. Saved SQL receipt proves pending rows only, not call delivery. **Fix.** Connect to answerable parent simulator reminder; clearly label queued/simulated/delivered; no live calls by default. **Validate.** Due reminder appears/rings, can be answered once; separately prove no external call in no-send test.

#### KAAL-PHN-05 — text choices are not number-key input
**Evidence.** Approved choices are keyed 0–3, but `Phone.tsx` renders localized phrase buttons and sends phrase text; no number-key handler exists. **Fix.** Render numbered controls mapped to approved choice IDs, with accessible localized labels and optional numeric-key support. **Validate.** Digits 0–3 map correctly in EN/HI/KN at phone/desktop; invalid keys do nothing; keyboard/screen-reader controls work.

#### KAAL-PHN-06 — simulator defaults to Kannada
**Evidence.** `Phone.tsx` initializes language to `kn` before senior data; simulator start sends that explicit value and server prefers it to senior.language. **Fix.** Initialize from loaded senior language and preserve explicit user changes, or omit until changed. **Validate.** Hindi/English seniors open and start in their language without interaction; explicit change is respected.

#### KAAL-PHN-07 — uncontrolled browser-native speech paths
**Evidence.** Speak reply uses browser SpeechRecognition and read-aloud uses `speechSynthesis`, not only the explicit server recorder/approved voice path; processing destination is browser-dependent. **Fix.** Route audio through approved Manus/local pipeline; disable or explicitly approve/document browser-native paths and privacy behavior. **Validate.** Inspect network/service behavior in supported browsers; verify fallback creates no hidden external speech request.

#### KAAL-ADM-08 — admin mutation failures invisible
**Evidence.** Plan/script/assignment mutations lack `onError` and rendered mutation state; only initial query errors are shown. **Fix.** Render accessible per-view error with correction/retry, distinguish validation/conflict/service errors and clear after success. **Validate.** Mock 400, 409 and network/5xx for each mutation; visible announced recovery and success clears error.

#### KAAL-ADM-09 — unsafe plan deletion
**Evidence.** Delete invokes immediately; API removes plan from settings without checking family references while families persist plan strings. **Fix.** Block deletion while referenced or require migration/reassignment; confirm destructive action and consequences. **Validate.** In-use plan blocked or references migrated; unused plan requires confirmation and reload is consistent.

#### RPT-02 — zero top-line metrics in fresh report
**Evidence.** Recipient writer inserts answered/total/adherence zero; state spreads row while detailed recipient document has data. **Fix.** Derive visible scalar metrics from recipient document or remove duplicate metrics. **Validate.** Fresh populated report list/detail metrics agree while respecting hidden scopes.

#### RPT-03 — reminder calls inflate denominator
**Evidence.** Recipient writer selects every call for senior in week; booking reminder uses same table; denominator uses call count when check-ins exist; no purpose field. **Fix.** Add call purpose/slot and count only actual expected check-in attempts. **Validate.** Linked check-ins plus reminder/retry leaves denominator unchanged; missed scheduled attempt counts.

#### RPT-04 — missing record-level report content
**Evidence.** PDF prints counts only; UI also omits detail for alerts/bookings/messages; expected coordinator note initialized null and no writer found. **Fix.** Render permitted structured records and per-medicine counts in page/PDF; implement note producer or amend accepted contract. **Validate.** Populate each category, compare page/PDF extraction to projection under per-scope withdrawals.

#### RPT-06 — one-page PDF truncation
**Evidence.** One page, fixed y bounds and loop break below threshold; report model supports 16 seniors; four fully shared seniors can collide with footer. **Fix.** Measure wrapping/section heights and paginate, no silent break. **Validate.** Four and 16 seniors, long text/names; extracted content complete, no overlap/clipping.

#### RPT-07 — no Sunday catch-up
**Evidence.** Candidate only at Sunday 19:00 exact minute; startup/minute scan has no overdue path. **Fix.** Discover due unrepresented user/week and enqueue idempotently after missed tick. **Validate.** Downtime across Sunday 19:00 in IST/Dubai/DST zone; one report after restart, no duplicate.

#### RPT-08 — possible legacy/member anchor race (Likely)
**Evidence.** Writers use different stable IDs; no unique family/week constraint in schema/migration; concurrent no-row reads can insert duplicates. **Fix.** Canonical anchor ID + DB family/week unique upsert, or retire legacy writer after draining. **Validate.** Concurrent handlers on disposable DB produce one anchor and correct links.

#### RPT-12 — report integration acceptance gap
**Evidence.** Agents ran pure tests only; DB transactions, route projection, unique race, PDF route/outbox/restart not covered; saved integration results list them not proven. **Fix.** Bounded DB/API tests for two scopes, fail-closed legacy, idempotency, safe simulated-email receipt, restart/backfill and multilingual PDF. **Validate.** New receipt from fictional DB; no real provider.

#### FAM-02 — family member sees forbidden alert actions
**Evidence.** AlertsView lacks role and always renders actions; server authorizes only admin/coordinator/lead; member sees guaranteed 403. **Fix.** Pass permissions, hide/disable with explanation; retain server check. **Validate.** Member cannot trigger unauthorized action; admin flow succeeds/refetches without unexpected 403.

#### FAM-04 — hidden mood is rendered as condition
**Evidence.** Server sentinel `hidden` is interpolated in Today headline/Mood; withheld message conflated with absence. **Fix.** Explicit redaction state and plain parent-choice message; distinguish no data. **Validate.** Independent mood/message-denied cases in views/themes/accessibility; no private value leaks.

#### FAM-05 — language preference ineffective
**Evidence.** Settings supports EN/KN/HI, but `publicUser()` omits language; UI copy has no translation system; reload defaults English. **Fix.** Return persisted locale and localize family strings, or clearly narrow/rename preference. **Validate.** Save/reload/sign-in all locales, UI actually changes and fallback works.

#### FAM-06 — settings error invisible
**Evidence.** Mutation has success handler only; page never renders `isError`. **Fix.** Accessible error, preserved form, retry; clear stale success on new attempt. **Validate.** Force network/validation error then retry and confirm success.

#### FAM-07 — medicine time form permits invalid submit
**Evidence.** Add/edit fields lack required/time validation; empty splits to `[]`; server rejects. **Fix.** Client-side one-or-more valid HH:mm and field-level error. **Validate.** Blank/malformed issues no request; valid single/multiple persists.

#### FAM-08 — message timestamps ignore member zone
**Evidence.** `relative()` formats without timezone and defaults to IST; messages use it despite other views using user zone. **Fix.** Show member local time plus IST consistently. **Validate.** Midnight/date-boundary timestamps in IST, Dubai, US.

#### FAM-10 — DoseGrid timezone risk (Likely)
**Evidence.** Seven dates use device local; labels use profile zone; event grouping uses UTC strings. No specific wrong cell was reproduced. **Fix.** Generate date keys and buckets in the same explicit IANA zone. **Validate.** Browser/profile-zone mismatch, IST/Dubai/US/DST boundary before upgrading confidence.

#### FAM-11 — family UI acceptance gap
**Evidence.** 140 captures over ten routes omit detail routes and states/locales; 15 browser checks are scoped only; Section 15 manual/reduced-motion/AT/device remains open. **Fix.** Complete family route/state/permission capture and keyboard/AT/locale/reflow/device review. **Validate.** Retain route/state/theme/viewport/screenshot/remediation receipts.

#### CREDIT-06 — credit check not canonical or complete
**Evidence.** Film/checker duplicate credit string; checker trusts route booleans and badge receipt fields, does not compare all values with `shared/credits.ts` or full route/theme/viewport rows. Required startup info log absent; API header exists but unchecked. **Fix.** Generate/check canonical credit/contact, require complete receipts and startup/API markers. **Validate.** Deliberately change credit/contact/link, omit viewport, remove markers; every case fails.

#### FILM-07 — chapter chips use stale offsets
**Evidence.** Fixed seek positions (12,25,…90) differ from measured timeline starts (e.g. Medicines 41.389 vs 38; Family App 86.630 vs 77; Weekly Report 100.463 vs 90). **Fix.** Generate chip positions from approved measured chapter metadata. **Validate.** Every chip lands at chapter start within allowed sync tolerance desktop/mobile.

#### EVIDENCE-09 — PWA/device and performance proof absent
**Evidence.** Manifest/service worker and bundle-size figures exist, but no deployed URL or physical install/push/Lighthouse/CWV evidence. **Fix.** After authorization/deployment, collect device/browser/network and route measurements. **Validate.** Retain install, push, LCP/INP/CLS/Lighthouse, accessibility records; not claimed here.

### Low severity — detailed findings

#### RPT-09 — historical report timezone label
**Evidence.** Recipient row stores generation timezone, projection returns document only, state labels with current user timezone. **Fix.** Return/use stored zone for historical report; current zone for future jobs. **Validate.** Change zone after report; old label remains, next uses new zone.

#### RPT-10 — Drizzle uniqueness declaration drift (Evidence gap)
**Evidence.** SQL migration declares recipient/week and outbox uniqueness, Drizzle declarations do not; schema glob includes them. **Fix.** Declare indexes and align snapshot/migration history. **Validate.** Non-production diff and concurrent duplicate insert test.

#### RPT-11 — PDF export audit not demonstrated (Evidence gap)
**Evidence.** PDF route checks auth/scope/step-up but no durable audit write/test found. **Fix.** Record actor, family/report, action, time only; never report content. **Validate.** Authorized member/coordinator export produces one event, denied access none, no sensitive content in audit/log.

#### CALL-12 — contradictory red-flag results artifact
**Evidence.** Artifact says self-harm helpline is present for non-self-harm cases, while code adds Tele-MANAS only for self-harm and test asserts chest pain omits it. **Fix.** Correct assertion and regenerate case-specific evidence. **Validate.** Each reply matches `emergencyReply` kind; 112 for urgent, Tele-MANAS only for self-harm.

#### BKG-08 — vendor state excess fields
**Evidence.** Vendor branch sends familyId, age, area, language, name though view uses senior name/service/slot and own-vendor bookings. **Fix.** Explicit least-privilege vendor projection; remove internal ID and age unless justified. **Validate.** API allowlist plus cross-vendor isolation.

#### FAM-09 — missed-dose token is too alarming
**Evidence.** DoseGrid maps missed to Urgent red, although design token/status defines Watch. **Fix.** Use Watch token plus textual/icon cue and check contrast in both themes. **Validate.** Taken/missed/unsure/unlogged grid and contrast review.

## Test/build evidence claims (as reported by agents only)

This section records agents’ reported claims and does not independently validate them:

- **Authentication/tenant audit:** no tests run; static read-only review.
- **Consent/member privacy:** five focused pure Vitest files, **57 passed, 0 failed**; no DB/HTTP mutation or browser/device tests.
- **Call engine/speech/safety:** four relevant Vitest files, **37 passed**; read-only probes confirmed parser/extraction/safety-validator cases; no mutation, migration, publish, real calls/messages or edits.
- **Medicines/OCR/dose:** no tests run during this audit; saved receipts reviewed, not executed.
- **Alerts/escalation:** four files, **36 passed, 1 optional skipped**; focused non-mutating tests only, not end-to-end delivery timing.
- **Booking:** `pnpm exec vitest run server/domain/booking-reminders.test.ts`, **6/6 passed**; tests do not cover actual browser `datetime-local` serialization or delivered reminder.
- **Reports/PDF:** `shared/member-reports.test.ts`, **11 passed**; `server/domain/jobs.test.ts`, **10 passed, optional DB smoke skipped**; non-writing PDF probe rejected Kannada/Devanagari in Standard Helvetica; no report HTTP/DB/PDF route/outbox/restart test.
- **Family PWA:** no tests run; static review, with one timezone risk not reproduced.
- **Coordinator/admin/vendor/simulator:** `pnpm exec vitest run server/admin.test.ts server/approved-call-script.test.ts`, **15 tests in 2 files passed**; no UI/browser or booking-route transition integration tests.
- **Build/credits/film:** no build/test suite run; static inspection and ffprobe duration checks only.

No aggregate “all tests pass” claim is supported by those bounded reports. Findings that cite a probe or focused test do not imply that the corresponding acceptance flow passed.

## Areas explicitly not audited or not proven

The following were left unrun, unverified, or explicitly incomplete in the supplied results; these are not passes:

1. Complete Section 15 UI acceptance across every route/detail route, role, state, language, theme, seven widths, keyboard traversal, screen readers, reduced motion, 200%/320px reflow, older-adult usability, and physical devices.
2. Complete Section 16 feature acceptance or exhaustive generated endpoint × role × tenant matrix, including reassignment, vendor booking transitions, session/cookie/step-up/lockout boundaries, and every sensitive read/audit event.
3. Database-backed HTTP mutation and transaction/failure-injection tests for consent history, onboarding concurrency, recording storage, calls start/reply/finish, alert creation/delivery, medicine reminder/retry/refill, booking lifecycle, recipient reports and concurrent uniqueness.
4. Real storage recording upload/playback/revocation/retention deletion; all call audio is not proven to be recorded. No real phone call, external message, push delivery or email delivery was performed or claimed.
5. Full voice-device acceptance: managed/local output, microphone/browser behavior, multilingual under-four-second latency, low-end Android/slow network, and emergency/refusal audibility.
6. Multilingual OCR accuracy and reviewed-line-to-medicine persistence, dose job restart/catch-up, push/notification delivery behavior, report recipient PDF extraction/layout/outbox receipts and wall-clock restart recovery.
7. Full red-flag phrase/model matrix and detection-to-first-notification under-30-second measurement; current timing receipt is sampled and not end-to-end.
8. Deployed PWA install/push, production performance (LCP/INP/CLS/Lighthouse), database startup/readiness in a deployment, and deployment acceptance against a live URL.
9. Authorized final film render, final asset upload/registration, byte-range/immutable-cache verification, complete picture/audio/sync/loudness/WER/frame QA, and film player/guide clip playback.
10. No audit workstream establishes completion of all Section 15/16 acceptance or authorizes publication. Existing test/build claims above are the only execution evidence included.

## Release blockers and required gates

**Agent-marked release blockers (73 distinct after deduplication):**

- **High (32):** `AUTH-01`, `AUTH-02`, `KAALAJI-PRIV-01`, `KAALAJI-PRIV-02 / RPT-01`, `CALL-01 / KAALAJI-PRIV-03`, `KAALAJI-PRIV-05 / CALL-09`, `CALL-02`, `CALL-03`, `CALL-04 / AER-06`, `CALL-06`, `MED-01`–`MED-05`, `AER-01`–`AER-04`, `KAAL-ADM-01`, `KAAL-ADM-02`, `KAAL-API-03`, `KAAL-EVID-10`, `RPT-05`, `FAM-01`, `FAM-03`, `FILM-01`, `MEDIA-02`, `GATE-03`, `QA-04`, `COVERAGE-05`, `DEPLOY-08`.
- **Medium (41):** `AUTH-03`, `AUTH-04`, `AUTH-05`, `AUTH-07`, `AUTH-11`, `KAALAJI-PRIV-04`, `KAALAJI-PRIV-06`, `KAALAJI-PRIV-07`, `CALL-05`, `CALL-07`, `CALL-08`, `CALL-10`, `CALL-11`, `MED-06`, `MED-07`, `MED-08`, `MED-10`, `AER-05`, `AER-07`, `AER-08`, `BKG-01`–`BKG-04`, `BKG-05 / KAAL-VEN-04`, `BKG-06`, `BKG-07`, `RPT-02`, `RPT-03`, `RPT-04`, `RPT-06`, `RPT-07`, `RPT-12`, `FAM-02`, `FAM-05`, `FAM-11`, `KAAL-PHN-05`, `KAAL-PHN-07`, `CREDIT-06`, `FILM-07`, `EVIDENCE-09`.

These are the originating agents’ flags, not a release decision. Resolve all findings marked High and all explicitly release-blocking Medium findings; confirm fixes with route/DB/UI tests that exercise current permissions, persistence, retries and failure paths. A code fix without evidence does not close an evidence-gap finding.

1. Resolve all findings marked **High** and all explicitly release-blocking **Medium** findings; confirm fixes with route/DB/UI tests that exercise current permissions, persistence, retries and failure paths. A code fix without evidence does not close an evidence-gap finding.
2. Treat privacy, medical-safety, tenant isolation, red-flag delivery, reminder integrity, report export, vendor transition, and production readiness defects as release blockers until independently revalidated in a disposable fictional environment.
3. Close Sections 15 and 16 with current test receipts for every required role, route, state, locale, tenant boundary and negative authorization case; complete manual accessibility/device checks.
4. Keep the **film acceptance gate closed** until the full required audit gate is genuinely complete, evidence is structured/current/run-bound, timeline is within spec, all deliverables are present, and post-render QA passes. Never use this report to mark the manifest passed or waive the film gate.
5. Do not publish, deploy, send real calls/messages, or represent production acceptance on the basis of this review. Publication remains unauthorized by this report.

## Next safe sequence

1. Preserve the reported checkpoint and pre-existing worktree change; make no unrelated edits. Reconfirm the working tree and use only synthetic fixtures in a disposable test workspace.
2. Fix highest-risk authorization/privacy/safety issues first: stale caseload access, demo-mode routes, privacy projections/report PDFs, member-specific voice withdrawals/history, paused-call finalization, script reassurance, configurable red flags, and alert idempotency/escalation delivery.
3. Fix medicine and scheduling correctness: dose occurrence identity, catch-up queue, prescription bounds, reminder/reply flow, refill math, OCR handoff, time validation and timezone rendering. Then fix booking role transitions, compatibility, lifecycle, coordinator UI, vendor verification/completion and actual simulator reminders.
4. Repair report generation/projection/PDF: recipient-only counts and details, call purpose, localization/fonts, pagination, Sunday catch-up, unique writer behavior, stored timezone and export audit; execute DB/API/PDF/outbox restart tests.
5. Complete role-scoped application behavior and missing family/admin/vendor controls, accessible error/recovery states, language persistence, and all route/state/theme/viewport manual reviews. Produce fresh Section 15 and 16 evidence, not stale receipts.
6. Validate production environment/readiness, cookies, lockout, key handling, delivery retry and privacy-safe logs. Run full test/build/integration suites in fictional data and record exact commands/results.
7. Only after all pre-film gates pass, repair measured timeline and coverage, complete authorized rendering/storage integration and run all required post-render sync/audio/frame/media QA. Reopen publication decisions separately; this audit grants no authorization.

## Severity count integrity

The findings register contains **92 distinct findings** after the six overlap consolidations described in scope: **0 Critical, 32 High, 54 Medium, 6 Low**. The authoritative severities are those in the register rows and agent cross-references. No underlying finding was converted from an evidence gap to a pass, and no merged finding was assigned a lower severity than its most severe constituent. The originating entries mark **73 distinct findings release-blocking** after deduplication; the remaining findings retain their original non-blocking status.
