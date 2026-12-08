# Kaalaji 2.O

**MDN-DEMO-SW-19** · demo project by [MyDesignNexus](https://github.com/aiwithrakshi-dev)

| | |
|---|---|
| Demo number | MDN-DEMO-SW-19 |
| Live demo | https://kaalaji-jeohycdz.manus.space/ |
| Prompt | https://drive.google.com/file/d/1pM3PJjWyR7zqAtOz4J8Cr0S7_Yt9lAA8/view?usp=sharing |
| Source archive | https://drive.google.com/file/d/1emff-dVj37ehgxdKtgZU6GqAf3mclR2V/view?usp=sharing |
| Platform | manus.im |
| Developer | Rakshith |
| Licence | [MIT](LICENSE) |

---

<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Kaalaji — care, across the distance

Kaalaji is an elder-care coordination demonstration for fictional families. It combines a phone simulator for a daily check-in, medicine and dose records, consent and privacy choices, alerts, needs and vendor bookings, a family workspace, coordinator views, and platform administration. It is **not an emergency or medical service**. The simulator never places a real phone call.

This repository is a working demo and audit checkpoint, not a production deployment. The latest Vitest run records **55 passed with 1 optional database test skipped** across ten files. Focused security/profile HTTP checks record **32 passed / 0 failed**, and care flow checks **18 passed / 0 failed**. Browser flow checks record **15 passed / 0 failed**, not a complete click-every-control crawl. The UI evidence contains 560 merged route/theme/viewport records after 28 targeted rechecks, with zero flags in that automated subset; full state/language/manual acceptance remains open. The product film has not been rendered or published.

## Quick start

### Requirements

- Node.js 20 or newer.
- pnpm 10 (the repository includes a pnpm package-manager declaration).
- A provisioned Manus-managed MySQL database. Do not substitute Supabase, Firebase, MongoDB, Redis, Neon, PlanetScale, or another external database/queue.
- Chromium/Playwright only for the UI audit and film preparation/render tooling.

### Install and configure

```bash
pnpm install
# Managed hosting supplies the environment; do not commit a .env file.
```

The application reads configuration from the process environment. At minimum, configure `DATABASE_URL` for persisted data. A hosted or production-like run should also provide `SESSION_SECRET`, `MASTER_KEY`, `APP_URL`, and `DEMO_MODE`. Push configuration uses self-generated VAPID values (`VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`) when push is enabled. Keep all secrets outside Git; never paste credentials into source, screenshots, audit fixtures, or film assets.

Apply the checked-in schema and seed fictional demo data:

```bash
pnpm db:migrate
pnpm seed
```

The seed is intended to be deterministic and repeatable for demo data. It creates the Rao, Sharma, and Gowda families, fictional vendors, coordinator assignments, medicines, dose history, check-ins, alerts, bookings, and the seven accounts listed below. If `DATABASE_URL` is absent, the server can start for limited static inspection but authenticated data routes cannot work.

Start the application:

```bash
pnpm dev
# default development port is 3000; PORT may override it
```

For a production-style local check:

```bash
pnpm build:app  # compile only; does not waive acceptance
pnpm start
```

`pnpm build` is the stricter release command: typecheck, design lint, application compile and full credit guard. It currently fails deliberately on missing final-film evidence. Do not replace that guard with the compile-only command for deployment.

## Commands that exist in this checkout

| Command | Purpose |
|---|---|
| `pnpm dev` | Vite/Express development server through `server/_core/index.ts`. |
| `pnpm build` | Strict release build, including full credit evidence; currently blocked by unfinished film. |
| `pnpm build:app` | Compile Vite client and Express into `dist/`, without asserting release acceptance. |
| `pnpm start` | Serve the production bundle. |
| `pnpm check` | TypeScript no-emit check. |
| `pnpm test` | Run the Vitest suite. |
| `pnpm db:migrate` | Apply checked-in Drizzle migrations. |
| `pnpm db:push` | Generate and apply a schema change; use only for deliberate schema work. |
| `pnpm dev:static` / `pnpm build:static` | Static Vite inspection paths. |
| `pnpm lint:design` | Static token/motion design guard. |
| `pnpm check:credits:source` | Source, metadata and canonical credit checks. |
| `pnpm check:credits` | Full source, bundle, UI-presence and final film evidence guard. |
| `pnpm audit:api` / `pnpm audit:care` | Fictional-demo HTTP integration; these mutate documented fictional rows. |
| `pnpm audit:ui --quick` | Quick Playwright subset; full run uses seven widths and two themes. Exits nonzero on recorded flags. |
| `pnpm audit:click` | Limited browser flows only, **not** the required exhaustive every-control crawler. |
| `pnpm audit:queue` | Opt-in finite real-MySQL queue integration; see `docs/QUEUE_INTEGRATION.md`. |
| `pnpm fixtures:calls` | Deterministic multilingual call-engine fixture tests. |
| `pnpm film:prepare` | Measure audio and prepare timeline; no final film render. |
| `pnpm film --base-url=http://127.0.0.1:3000` | Render path only after UI/feature acceptance and narration/timeline readiness. |

Focused tools include `scripts/security-profile-audit.py`, `scripts/public-contact-audit.py`, `scripts/encryption-audit.ts` and `scripts/restart-persistence-audit.ts`. Encryption and restart capture require explicit opt-in environment flags and create retained fictional audit fixtures. No script here substitutes for real-device push verification or authorizes publication. Do not represent film preparation as a completed render.

## Architecture

The project is a single-origin React/Vite client plus an Express server. The client routes are in `client/src/App.tsx`; authenticated workspaces are composed in `client/src/pages/Workspace.tsx`, with separate auth, phone simulator, care setup, and admin modules. Shared visual tokens live in `client/src/styles/tokens.css` and `DESIGN.md`.

The server exposes JSON REST routes under `/api/v1` in `server/rest.ts`. Requests use session cookies (`kj_session`), role checks, family/caseload/vendor scoping, and Zod validation at route boundaries. The server sets `X-Built-By: mydesignnexus` on API responses. Drizzle ORM targets the Manus-provisioned MySQL database; schema and migrations are under `drizzle/`. The connection pool is lazy and retries a lost connection only for read statements.

The root declares five private workspaces: `client`, `server`, `film`, `shared`, `examples`. Unreferenced starter UI and the unmounted OAuth/tRPC server island have been removed; managed configuration, storage, speech helpers and the MySQL pool are retained. New/reset/invite passwords require 10–128 characters, a letter and a number, rejecting listed common passwords. The required fictional fixture password remains allowed. Care profiles encrypt phone/address/emergency/doctor/notes and enforce role, tenant, consent and sensitive step-up rules; the editor is currently mounted in the coordinator senior view, not the family app.

Important modules:

- `shared/callEngine.ts`: deterministic multilingual scripts, keypad choices, red-flag detection, medical-question refusal, privacy/pause recognition, and keyword extraction. It does not call an LLM.
- `server/domain/`: domain/job rules and unit-testable behavior.
- `server/care.ts`, `server/push.ts`, `server/voice.ts`: care routes and simulated/adapter boundaries.
- `scripts/seed.ts`: fictional, relative-date demo data.
- `examples/voice-replies/`: English, Hindi, and Kannada fixture replies.
- `film/`: React/GSAP scenes, audio preparation, timeline, storyboard, and render helpers. It is not a finished delivery.
- `docs/PLAN.md`, `docs/DECISIONS.md`, `docs/FEATURE_MATRIX.md`, and `docs/ACCEPTANCE.md`: project-controlled planning and acceptance sources; this README does not replace them.

## Core definitions

Use these meanings consistently:

- **Family:** one tenant: parents/seniors, members, plan, and assigned coordinator.
- **Senior:** the parent being cared for, including preferred name, language, phone/call window, area, contacts, medicines, health notes, and their own consent/privacy choices.
- **Member:** a family-app user: Family admin manages the plan and settings; Family member sees and receives only what the senior allowed.
- **Check-in:** a daily or scheduled call with status, transcript/recording when permitted, mood and reason words, sleep, food, dose outcomes, problems, needs, and a family message.
- **Medicine:** the prescription record as entered by the family/coordinator. Kaalaji records taken, missed, or unsure; it never changes a medicine.
- **Alert:** a flagged event: Urgent (possible emergency), High (a person should act today), or Watch (a pattern for the report), with acknowledgement/resolution history.
- **Need:** a requested service such as a nurse, lab, driver, physiotherapy, groceries, or appointment, which can become a booking with a verified vendor.
- **Weekly report:** a calm Sunday summary in each member’s time zone, filtered by the senior’s sharing choices.
- **Coordinator:** the trained Kaalaji person who watches assigned families, alerts, needs, bookings, and follow-up.

## Demo accounts

All seven seeded demo accounts use the password `Demo@12345`. They are fictional and intended only for local/demo use.

| Email | Role | Scope |
|---|---|---|
| `priya@raofamily.demo` | Family admin | Rao family |
| `arjun@raofamily.demo` | Family member | Rao family; Dubai time zone |
| `vikram@sharmafamily.demo` | Family admin | Sharma family; US Pacific time zone |
| `coordinator@kaalaji.demo` | Coordinator | Assigned Rao and Gowda families |
| `lead@kaalaji.demo` | Coordinator lead | All families and vendors |
| `vendor@hassannurses.demo` | Vendor | Hassan Home Nurses bookings only |
| `admin@kaalaji.demo` | Platform admin | Nonclinical admin console |

With demo data available, open `/login` and use the demo chips, or open `/phone/lakshmi` for the public fictional phone simulator. The phone route is labelled “No real phone call is made.”

## Deterministic multilingual call script

The simulator supports `en`, `hi`, and `kn` (English, Hindi, Kannada). `getCallScript()` builds the same ordered state machine for a senior, their due medicines, and family names:

1. Greeting by preferred name and an instruction that the parent may stop at any time.
2. Mood: Good/Okay/Low or a request to talk.
3. Sleep.
4. Food.
5. One question per due medicine, using the medicine name exactly as recorded.
6. Pain or another problem.
7. A need: groceries, doctor/test, driver, or other help.
8. A message for the family.
9. A warm close saying that only permitted information is passed on.

Each response step exposes deterministic keypad choices, including repeat and unsure choices. Replies are extracted with language-specific keyword rules. Missing or ambiguous answers remain `unknown`/`unsure`; they are never upgraded to a positive answer. The current engine deliberately does not call an LLM and does not claim Manus voice-service output. Browser speech synthesis and browser speech recognition are labelled fallbacks in the simulator.

For medical questions, the approved English boundary is: “I can't advise on that. I'll tell your family and coordinator, and please speak to your doctor.” Hindi and Kannada equivalents are defined beside it in `shared/callEngine.ts`. No script line diagnoses, interprets symptoms, changes medicine, or says that a symptom is fine.

## Safety, consent, and privacy

Kaalaji is not an emergency service. A red flag stops the normal script, tells the parent to call **112** or ask a neighbour, keeps the line open where possible, and alerts the family/coordinator chain. Self-harm language also includes **Tele-MANAS 14416** in the fixed response. The numbers were recorded in `docs/DECISIONS.md`; verify operational contacts again before any real deployment.

The red-flag matcher covers falls/cannot get up, chest pain, breathing difficulty, severe bleeding, sudden confusion/slurred speech, fainting, not eating for days, and suicidal/self-harm language in all three supported languages. A red flag is intended to create an Urgent alert and start the notification chain; the recorded HTTP audit measured responses of 3.481s (English), 3.337s (Hindi), and 3.651s (Kannada) after database notification insertion. Those are API timings, not a live telephony or emergency-service guarantee.

No call should run without recorded consent and no call should run during a pause. A parent may say “don't call tomorrow” while travelling or request that a scope such as mood, medicines, health notes, messages, or recordings not be shared. The server projects hidden content as an explicit privacy message rather than silently leaking or guessing. Sensitive changes use password step-up. `docs/ENCRYPTED_FIELDS_RESULTS.json` proves five non-empty persisted contact/health-note fields round-trip through authenticated encryption. It does not establish transcript/recording encryption. Current consent is per senior, not per member; first-call voice consent onboarding and managed recording-retention deletion remain incomplete. Logs and audit output must not contain clinical details or transcripts.

## Vendors, needs, and direct payment

A family or coordinator creates a need. A lead verifies a vendor, including service area and price metadata. The coordinator proposes a slot, the vendor can accept/decline and later complete the visit with a note, and the family sees the booking/reminder state. Vendor access is scoped to the vendor’s own bookings and the minimum visit details. Prices use the explicit line **“Pay the provider directly.”** There is no Stripe, Razorpay, checkout, or subscription billing in this demo; plans are demo platform settings with no billing.

## Product film generation and current status

The film workspace targets the requested 1920×1080, 30fps chapter format and includes scene code, nine WAV inputs, storyboard assets, 33 matched word anchors, `timeline.json`, `film/SYNC_REPORT.md`, and `film/QA.md`. Run `pnpm film:prepare` to measure inputs, then render only after the UI/feature acceptance gate and timing readiness. The approved dark ending is **“Far away. Never out of touch.”**, with the exact WhatsApp contact and credit retained.

The film is **not finished**: the prepared timeline is 131.704 seconds (outside the requested 100–130 seconds), route clips were not captured, no final master or guide clips exist, and WER, perceptual sync, loudness, badge/OCR, captions, and 720p readability remain pending. Do not publish or describe the prepared WAV/timeline as a finished film. There is also no live publish URL in this checkpoint.

## Delivery status and blockers

Implemented evidence is strongest around REST authentication, tenant/role isolation, deterministic scripts, multilingual simulator API and browser keypad paths, privacy/pause handling, urgent response creation, acknowledgement/resolution, single-use tokens and profile encryption. Latest API integration is 67/0, care flow 18/0. The original 546-capture matrix is complete; targeted rechecks expand it to 560 records. Zero current automated flags does not mean every state/language, overlap, focus, performance or expert-review requirement passed. UI-M01's former mobile WhatsApp overlap is fixed in a reserved header row; 84 public-contact checks passed. No invented per-screen 9/10 scores are reported. The build measures initial JS 185.36 KB gzip and lazy 3D 189.54 KB gzip; device/Core Web Vitals budgets are not thereby proven.

A controlled managed restart from generation 5 to 6 preserved sampled IDs in seven SQL tables. The restarted worker processed one harmless no-family report job after its captured due time. This proves the sampled persistence/worker slice, **not** actual scheduled parent-call resumption. See `docs/RESTART_RUNTIME_RECEIPT.json` and `docs/RESTART_PERSISTENCE_RESULTS.json`. The film renderer now fails closed before preparation when Section 15/16 pre-film acceptance is incomplete; five separate Node gate tests pass. This is not a final-film QA pass.

Outstanding release blockers include per-member privacy, complete voice consent onboarding/cached Manus call speech, managed recording retention, runtime approved admin scripts, booking reminder calls, complete per-member Sunday report page/PDF delivery, public simulator support for newly added parents, exhaustive click/state/language/manual audits, real-device PWA/push and performance verification, and the gated final film. The finite SQL queue proof is not a substitute for every scheduler wall-clock flow. See `docs/FEATURE_AUDIT_REPORT.md` and `docs/ACCEPTANCE.md` for exact next steps. This repository contains no claim of live publishing, real telephony, real WhatsApp/SMS/email delivery, or finished film delivery.

## Credits

Design & developed by mydesignnexus — https://www.mydesignnexus.in/

WhatsApp Contact: +91 8861 241984

The credit appears in source headers and UI credit components. It must never be spoken to a parent during a call or reminder. See `CREDITS.txt` for the canonical delivery copy.
