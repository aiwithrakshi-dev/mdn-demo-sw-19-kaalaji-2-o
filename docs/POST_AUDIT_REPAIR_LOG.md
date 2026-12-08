<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->

# Post-audit repair log

**Date:** 2026-12-07
**Audit baseline:** `d46c13b22412bc05cec245779ec835d05314fced`
**Initial repair state (historical):** Worktree-only repairs, not yet committed or checkpointed at the start of this log. Later dated entries supersede that state; the actual saved version is identified by its checkpoint receipt/Version history. No deployment or publication is claimed.

## Scope and evidence qualification

The [comprehensive code audit](COMPREHENSIVE_CODE_AUDIT.md) consolidates ten scoped, read-only audit results and reports 92 distinct findings (32 High, 54 Medium, 6 Low). It is a synthesized code review, not a fresh independent source verification or Sections 15/16 acceptance result. This log records changes made after that review; it does not retroactively change its baseline or mark acceptance complete.

## Repairs made in the current worktree

1. **AUTH-01 — stale coordinator access.** Sensitive care-profile authorization now uses the current coordinator assignment on the family row, not a possibly stale `seniors.coordinatorId`. Family-state coordinator display and urgent notification recipients also use the current family assignment. Pure policy regressions cover current, stale, and absent assignment cases.
2. **AUTH-02 — public synthetic fixture exposure.** The public preview and the allowlisted public phone-simulator fixtures require the exact environment value `DEMO_MODE=true`; otherwise the API returns not-found behavior. Non-public simulator records remain limited to authenticated coordinators/leads; coordinator users are revalidated against the current family assignment under lock before call creation, while coordinator leads retain their existing lead-wide access.
3. **KAALAJI-PRIV-01 — private booking projection.** When a family viewer lacks current health-note sharing for a senior, the state API omits that senior’s booking rows entirely rather than exposing booking existence, ID, provider, need, slot, price, status, or notes.
4. **KAALAJI-PRIV-02 / RPT-01 — family aggregates in recipient reports.** Recipient state now constructs an explicit report object and does not carry over family-level answered/total/adherence/coordinator-note fields. Family PDF output uses a generic title and does not draw family-wide check-in counters; the family report detail hides those aggregate cards when structured recipient content is present.
5. **CALL-02 — call start/finalization consent race.** Call start re-reads and locks the senior before inserting a call; it rechecks active status, both call and recording consent, and pause expiry. Private coordinator simulations also recheck the current family assignment. Check-in finalization locks the call and senior and requires an eligible active call, an active senior, current consent, no active pause, and a complete script. An urgent red-flag stop is separately denied before routine extraction; the new unit and HTTP regressions verify `/finish` returns 409 without a check-in or derived need.
6. **CALL-03 — unsafe reassurance in approved custom scripts.** The shared spoken-text validator now rejects unqualified reassurance, symptom minimization, and "no need for a doctor" phrases in English, Hindi, and Kannada. Regressions exercise both script approval validation and runtime loading of stored approved versions.

These are code-level remediations, **not yet end-to-end accepted fixes**. Focused populated HTTP runs prove member-booking omission and serial pause/withdrawal guards, but no managed-MySQL concurrency run or authenticated HTTP/UI/PDF integration run has been performed for stale assignment, public-demo mode-on behavior, or report/PDF aggregates. The corresponding audit items remain open until those checks pass and their evidence is recorded.

## Validation performed

- `pnpm test`: **19 test files passed; 125 passed, 1 skipped**.
- `scripts/member-privacy-audit.py` against the current local server and managed database: **37 passed, 0 failed**, including omission of the full booking row for a restricted member and after global health-note withdrawal. It used only an owned fictional fixture, left it with all consent disabled, and made no real calls/messages. Receipt: `docs/MEMBER_PRIVACY_RESULTS.json`.
- `scripts/call-lifecycle-http-audit.py` against the current local server and managed database: **13 passed, 0 failed**, including pause-blocked start/finalization, withdrawal-blocked finalization, absence of a derived check-in, and consent/pause cleanup on the same owned fictional fixture. This is a serial HTTP run, not a concurrent transaction/race test; no real call/message was sent. Receipt: `docs/CALL_LIFECYCLE_HTTP_RESULTS.json`.
- Read-only HTTP probes with `DEMO_MODE` unset: `/api/v1/public-preview` and `/api/v1/simulator/lakshmi` both returned 404 as required. Mode-on HTTP proof remains open.
- `pnpm check`: passed as part of the full production build.
- `pnpm lint:design`: passed with **0 findings** as part of the full production build.
- Frontend and server bundle steps passed; `dist/index.js` built at 301.3 kB. Vite emitted existing non-fatal dependency-comment and large-chunk warnings.
- `pnpm build`: intentionally remains **failed at the unchanged final release credit gate**, after all preceding checks and builds passed. It reports exactly: `Final film every-second badge/OCR evidence not complete` and `Final credited product film not present`. These gates have not been weakened or bypassed.
- `git diff --check`: passed in the final worktree review.

## Still not accepted or published

Sections 15 and 16 remain incomplete in `docs/AUDIT_GATE_STATUS.json`; no film render is authorized. The film timeline remains 131.704 seconds (outside the required 100–130 seconds), and the final credited MP4, route clips, measured sync/audio/frame review, every-second badge/OCR evidence, and coverage evidence remain absent. The site has not been published, no live URL is claimed, and no call, SMS, or email has been represented as real.

The broader audit still contains unresolved privacy, call-safety, alerts, medicines, bookings, reporting/PDF, UI/role-separation, readiness, and release-pipeline defects/evidence gaps. See the detailed findings register and proposed validation in `docs/COMPREHENSIVE_CODE_AUDIT.md`.

## Exact next step

Add route-level regression coverage using isolated, self-prefixed fictional fixtures in the managed database for (a) stale coordinator denial, (b) demo-mode on preview/public simulator access, (c) concurrent call start/finalization versus consent/pause writes, and (d) family state and PDF reports with withheld fields. Serial call-lifecycle and booking privacy HTTP proofs now exist. Clean up or retain only those owned fixtures according to their test contract; do not run broad seed/reset/delete operations. Then continue unresolved High privacy/safety and delivery repairs, complete Sections 15/16 evidence, bring the film into its timing range, and satisfy every post-render release check before any publication attempt.

## Continuation — 7 December 2026, bounded safety/privacy repairs

The prior “Exact next step” is superseded for AUTH-01/AUTH-02 route proof, member booking-mutation denial, call lifecycle guards, and the new alert/finalization checks below. The comprehensive audit baseline remains the read-only report at `d46c13b22412bc05cec245779ec835d05314fced`; this continuation does not reduce its 92-findings count or certify Sections 15/16.

### Repairs and regression coverage

- **CALL-02 finalization boundary:** `/simulator/:slug/finish` serializes on the call row, locks/reloads the senior and current family assignment before returning an existing check-in, denies a stale private coordinator, and rejects an incomplete active script with HTTP 409. The phone simulator disables “Finish call” until every question is answered; the final reply path still automatically finalizes a completed script.
- **AER-01/AER-02 concurrent red flags and recipient order:** a call’s alert, urgent call state, and three stable stage jobs commit together. Urgent replays use a locking read to see the committed alert under concurrent MySQL transactions and return the same alert reference instead of a transient conflict. Initial in-app delivery is restricted to the assigned coordinator plus family admin; next member/lead remain delayed and are suppressed after acknowledgement.
- **Alert detail privacy:** mixed/unclassified care-alert text fails closed unless all relevant sharing scopes permit it. Family state now projects opaque, type-separated SHA-256 alert/notification references; these are presentation identifiers, not credentials. Acknowledge/resolve routes resolve a family reference only within the acting user’s current family scope. Staff IDs remain internal for staff workflows.
- **KAAL-API-03 booking lifecycle:** role/ownership and prior→target transition policy is enforced in the booking transaction. Family roles cannot change provider status; vendors may accept/decline requested work and complete accepted work only with a trimmed nonempty provider note; terminal bookings cannot reopen. Vendor completion UI requires a typed note rather than a canned assertion.
- **Harness reliability:** the safety audit uses a supported recent expiry timestamp, catches cleanup errors individually so a receipt is still attempted, and records only safe worker/recipient-role observations. Its first updated run exposed a test race with the resident worker claiming the initial escalation; the final run waited for durable delivery and records that the live worker claimed it.

### Current bounded evidence

- `docs/SAFETY_REPAIR_HTTP_RESULTS.json`: **37 passed / 0 failed** on new owned fictional family/users/senior/vendor/booking rows over real HTTP and managed MySQL. Includes two concurrent red-flag replies (both HTTP 200/same stable alert), one persisted alert and three jobs, correct 0/5/10-minute plan, exact initial recipient roles, acknowledgement suppression, denial of routine finalization after a red flag with no derived check-in/need, concurrent premature finish versus red flag, opaque family reference/action, complete-script finish replay idempotency, medicine-only alert/notification identifier/text masking, concurrent consent and start/pause behavior, spoken pause evidence, vendor transition policy, and fixture/session cleanup (`cleanupComplete: true`). The audit used test-provisioned sessions; it is not login, physical push, fault-injection, restart, PDF, or full acceptance evidence.
- `docs/AUTH_DEMO_HTTP_RESULTS.json`: **22/0** current-family versus stale-coordinator HTTP proof and actual REST route proof with demo mode explicitly off/on in a finite isolated app. Fixtures were new; private senior fields were null; public checks were GET-only; fixture consent stayed disabled, no call was created, sessions were cleaned up. This does not prove populated-plaintext confidentiality or exhaustive authorization.
- `docs/MEMBER_PRIVACY_RESULTS.json`: refreshed **37/0**, including HTTP 403 and no private booking fields for family status mutation; newly owned fictional senior is left consent-disabled.
- `docs/CALL_LIFECYCLE_HTTP_RESULTS.json`: refreshed serial **13/0** for pause/withdrawal call-start/finalization checks on its exact receipt-owned fixture. It is explicitly not concurrent race proof.
- `pnpm test`: **21 files passed; 163 passed, 1 skipped**. `pnpm check`, `pnpm lint:design` (0), `pnpm check:credits:source` (0), and `git diff --check` pass. A later header-only normalization was followed by TypeScript/source-credit/diff checks.
- Latest `pnpm build` passed TypeScript, design lint, Vite and server bundling, then failed only at the two unchanged strict film gates: `Final film every-second badge/OCR evidence not complete` and `Final credited product film not present`. This is not a deployment fix and no gate was bypassed.

### Still not accepted or published

`docs/AUDIT_GATE_STATUS.json` remains incomplete for Sections 15/16; there is no full feature crawler, all-role/state/language/manual UI evidence, or broad safety/delivery/restart proof. The final credited film, actual route clips, 100–130-second timing, sync/audio/OCR/readability/coverage evidence remain absent. The worktree remains uncommitted and unpublished; no live URL is claimed.

### Exact next source task

The AER-04 source task above is superseded by the continuation below. Continue the remaining High medicine schedule/occurrence, configurable red-flag, admin-role/UI, report-font, family navigation/recording, and DB-readiness findings after the full post-AER-04 verification. Keep Sections 15/16 gates incomplete until their full specified evidence passes; do not render or publish before then.

## Continuation — AER-04 durable per-subscription push evidence

`server/domain/jobs.ts`, `server/push.ts`, and `server/push-delivery.ts` now use the existing managed-MySQL `jobs` table for stable per-subscription work transactionally alongside the in-app notification; no migration or external queue was added. A known provider acceptance is persisted independently per subscription and suppresses replay. Explicit 408/425/429/5xx rejection retries under the three-attempt queue policy; permanent rejection and missing subscriptions terminate. Owned 404/410 subscriptions are removed, pending work for an acknowledged alert is cancelled, and exceptions without a provider status or recovered in-flight sends are recorded as terminal `unknown_outcome` instead of blindly duplicated.

The renamed SQL-only script `scripts/push-delivery-mysql-audit.ts` generated `docs/PUSH_DELIVERY_MYSQL_RESULTS.json`: **16 passed / 0 failed**, `providerContacted: false`, and `cleanupComplete: true` with no cleanup errors. It covers in-app/per-subscription dedupe, accepted-send replay suppression, isolated known-rejection retry, permanent/missing/ambiguous states, in-flight recovery classification and acknowledgement cancellation. An injected in-process sender was used; the retry was a managed-MySQL re-claim, **not a process restart**, and the receipt proves neither HTTP nor provider/device or wall-clock delivery. Focused checks after implementation were 24 passed / 1 optional DB test skipped and TypeScript passed; the full post-change suite/build is the next verification step.

AER-04 is a bounded source remediation, not a completed Section 16 delivery/restart acceptance item. Sections 15/16 remain incomplete and the comprehensive audit baseline is unchanged. No film render, commit, checkpoint, deployment or publication occurred.

### Full post-AER-04 local verification — 17:10Z

`docs/POST_AER04_VERIFICATION_RESULTS.json` records **22 test files passed; 168 tests passed / 1 optional database test skipped / 0 failed**. TypeScript passed; design lint found 0; source credits found 0. The production build compiled/bundled (server bundle 330.0 kB) and exited 1 only at the two unchanged strict film-credit gates: missing every-second badge/OCR evidence and missing final credited product film. Raw logs are `docs/POST_AER04_TESTS.log` and `docs/POST_AER04_BUILD.log`. This is local worktree verification, not full acceptance or deployment.

Reviewed Prettier corrections were limited to the affected documentation and new audit script; Markdown content tokens were unchanged. The comprehensive audit remained byte-identical (`sha256:80dda6ac8ea6d570765eba28343049df157861e7539b6b971767d1ff8da1acb9`). `git diff --check` passed. The six independent follow-up reviews in `docs/POST_AER04_HIGH_REVIEW.md` identify source gaps separately from evidence gaps; their results do not close acceptance.

## Continuation — readiness, lead roles, scheduling and family navigation

- **DEPLOY-08 source repair:** production startup now requires configured remote MySQL, a read-only connection probe, successful idempotent migrations and bootstrap before worker/listener startup. Unconfigured nonproduction is not-ready and starts no DB worker. `/api/live` is DB-independent; `/api/health` re-probes the DB and returns generic 503 when unavailable. Both carry the shared credit header. Ten injected readiness tests passed; local read-only liveness/readiness probes returned 200/ok. These are not production failure-mode HTTP or restart evidence, and remote-URL syntax does not attest managed-provider identity.
- **KAAL-ADM-01/02 source repair:** assignment GET and all write aliases are lead-only; vendor listing permits leads and read-only coordinators, while verification is lead-only and returns 404 for a missing vendor. Assignment clear/reassign is transactional with row locking. Assignment controls moved out of platform admin into `/console/lead`; lead vendor verification controls have pending/error states. Eleven focused helper/direct-handler tests passed with mocked DB access, not real HTTP/transaction evidence. The route manifest now lists the lead console and omits the obsolete platform-admin assignment page.
- **MED-04 bounded source repair / MED-09 validation:** intended IST slot/date/instant drives stable queued occurrence IDs, with an inclusive 15-minute catch-up limit and current call consent/pause/window checks. Medicine dispatch reloads the owned medicine, verifies its current slot and rejects malformed/future/expired occurrences. A later review fixed previous-day recovery across IST midnight and replaced the superseded same-day-only test expectation with the exact prior-date instant. The focused queue/readiness rerun is 31 passed / 1 optional DB test skipped. Strict POST/PATCH clock validation rejects invalid HH:mm. This does not prove actual process restart, wall-clock delivery or prescriptions' start/end/provenance, which remain absent (MED-05).
- **FAM-01 bounded source repair:** the family account sheet uses existing focus-managed dialog primitives and exposes Check-ins, Messages, Family/privacy, Settings and explicit About. Escape/focus behavior, demo notice dismissal and an explicit unknown-family-page state are implemented without replacing the five-item phone bar. The dismissible demo notice is derived from the server-provided fictional `.demo` account identity. This does not implement a recording index, private audio storage, playback or retention lifecycle (FAM-03 / CALL-09 remain open).

A combined intermediate suite passed 191 tests / 1 optional skip, with TypeScript/design/source credits clean, before the additional midnight regression and family navigation integration. A final combined suite/build and the separate owned-fixture lead-role HTTP plus focused navigation/lead UI receipts are pending; record their real outcomes rather than promoting this intermediate count. Sections 15 and 16 remain incomplete; no film render, commit, checkpoint, deployment or publication occurred.

### Final combined source and real lead-role HTTP evidence

`POST_HIGH_REPAIR_VERIFICATION_RESULTS.json` records **24 files, 192 tests passed / 1 optional database test skipped / 0 failed**, TypeScript/design/source credits clean, and bundling successful (server 338.6 kB). The release build still exits 1 at only the two unchanged final-film credit gates. `LEAD_ROLE_HTTP_RESULTS.json` records **61/0** over the real resident REST routes: all assignment aliases and vendor verification enforce lead-only writes, coordinator vendor view is read-only, unauthorized mutations do not change owned state, lead assign/unassign and verify/unverify reload correctly, a missing vendor returns 404, and the credit header is present. Test-provisioned sessions are not login proof. Cleanup removed all 6 sessions, 1 vendor, 1 family and 6 users, with zero owned rows remaining and no provider action.

The initial focused UI run was 174/0 across 52 captures, but screenshot review exposed an unmeasured phone-header brand/parent-selector collision. It was corrected with a two-row responsive family header; the harness now explicitly measures topbar overlap and captures the open account sheet. The current `NAVIGATION_LEAD_UI_RESULTS.json` must be read as the refreshed result when available, not assumed from the superseded 174/0 run. This correction illustrates why the quick automated subset is not full Section 15 acceptance.

### Canonical history verified before an unpublished checkpoint

A fresh `git fetch origin main` confirmed local HEAD and canonical `origin/main` both at `d46c13b22412bc05cec245779ec835d05314fced`, with 0 ahead/behind; the older `112fc3e4ed1d13f75c06e47eab5154b5fc46d886` is its parent. Current continuation wording was corrected without rewriting historical checkpoint entries. The supplied failure log remains attributed to the exact requested d46 version, and fresh platform deployment logs remain unavailable. Config revision 3 confirmed auto-publish false. A later repair checkpoint, if recorded, is an unpublished source/evidence save, not deployment or acceptance.

### Refreshed focused UI result and next step — 17:35Z

The strengthened `NAVIGATION_LEAD_UI_RESULTS.json` completed **182/0 across 60 captures** at two widths/two themes, with complete fictional login-session logout, no care/provider mutation, and explicit topbar-overlap plus open-account-sheet checks. Representative phone About/account-sheet images confirm the corrected two-row family header and visible account destinations/credit/contact; only the readable top crop of the tall lead console was visually reviewed. UI-HDR-03 is recorded fixed/rechecked for this subset in the UI report. This replaces the earlier 174/0 UI slice, not the full Section 15 baseline.

The exact next implementation work remains configurable multilingual red flags/trusted model output, prescription interval/doctor/confirmation provenance and structured OCR review, Kannada/Hindi PDF shaping, durable private recording/playback/retention and actual restart/scheduler evidence. Complete the exhaustive feature crawler and UI/manual/device/performance gates before film timing/render/post-render QA or publication. Current code/evidence is eligible only for an **unpublished** checkpoint; all acceptance statuses remain incomplete.
