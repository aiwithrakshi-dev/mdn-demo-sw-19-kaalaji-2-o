<!-- Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->

# Queue integration evidence

This document describes the finite queue check in [`scripts/queue-integration.ts`](../scripts/queue-integration.ts) and the separately recorded restart-persistence check. Both are opt-in checks against an already migrated, fictional demo database. Their receipts pass bounded assertions; neither is a migration, seed, reset, full worker/restart certification, browser audit, device test, or production-readiness claim.

## What changed

- `medicine_reminder` IDs use the senior's IST local calendar date (`YYYY-MM-DD`) plus medicine and slot. The same medicine/slot can therefore enqueue once per local day instead of once per local week.
- Refill IDs intentionally continue to use the IST local Monday/week key. Low-stock refill notification IDs use that same week key, so refill deduplication remains weekly.
- Reminder scheduling and dispatch both require `consent.medicines === true` and not paused. A pause suppresses medicine and refill notifications even when a job was queued before the pause.
- Call dispatch retains its recorded `calls` and `recordings` consent requirement and pause check.
- Critical-dose and alert escalation are not suppressed merely because a senior is paused. Escalation re-reads the alert immediately before acting and skips `acknowledged`, `resolved`, and `closed` alerts.
- Escalation timing is unchanged: initial now, stage 2 at alert creation + 5 minutes, and stage 3 at alert creation + 10 minutes.

## Recorded finite run

The checked-in result is `docs/QUEUE_INTEGRATION_RESULTS.json`:

- `ok: true`, fixture `users.demo`, and `push: testskip`.
- Stable enqueue deduplication left one logical job.
- Two concurrent MySQL `FOR UPDATE SKIP LOCKED` claims operated independently and incremented attempts.
- A stale `running` lock was recovered and claimed.
- Retry failures at attempts 1 and 2 followed the existing backoffs; attempt 3 became terminal `failed`.
- The three-row escalation chain was created; after acknowledgement, stage 2 and stage 3 finished as no-ops without adding notifications.
- Tracked rows were cleaned up by the script. The result records owned rows before cleanup and does not imply unrelated data was touched.

## Restart persistence receipt

The separate bounded receipt `docs/RESTART_PERSISTENCE_RESULTS.json` reports `ok: true` for selected primary-key presence across the operator-controlled managed restart. The captured scope retained **5 seniors, 9 medicines, 20 dose/schedule rows, 20 checkins, 13 alerts, 4 bookings, and 20 jobs**. `docs/RESTART_RUNTIME_RECEIPT.json` records managed process generation **5→6**, a running/listening process, and `restartBeforeAuditJobDue: true`.

The isolated audit row is a harmless no-family `weekly_report` job. It completed with `status: done`, `attempts: 1`, and `handlerCompleted: true`. Its nonexistent family causes the handler to return before creating a report, finding recipients, sending notifications, making calls, or contacting devices. This proves only the bounded row/worker-resumption signal; it does **not** prove actual scheduled parent calls, report delivery, reminders, SMS/WhatsApp/email, push, or device delivery.

The current schema has no `jobRuns` table. The restart result explicitly records that absence and checks the durable `jobs` row instead of guessing a table. The script itself does not manage lifecycle; the parent operator’s runtime receipt supplies the separate process-restart evidence.

## Safe finite run

Run this only after applying the staged files to the project checkout and only against an existing migrated, fictional demo database:

```bash
QUEUE_INTEGRATION_CONFIRM=true \
QUEUE_INTEGRATION_FIXTURE=users.demo \
QUEUE_INTEGRATION_PUSH=testskip \
DATABASE_URL="$DATABASE_URL" \
pnpm exec tsx scripts/queue-integration.ts
```

The script refuses to run unless `DATABASE_URL`, `QUEUE_INTEGRATION_CONFIRM=true`, and `QUEUE_INTEGRATION_PUSH=testskip` are present. `QUEUE_INTEGRATION_FIXTURE` is fixed to `users.demo`; changing it is rejected. It does not call migration or seed code, reset tables, start `startJobWorker()`, or use browser/external data.

Every direct fixture row uses a unique `queue-itest-<timestamp>-<random>` prefix. The script records every job ID returned by the escalation helper because long stable IDs may be hashed. It only inserts into `jobs` and one fictional alert referencing seeded `senior-lakshmi`, then removes its tracked notification, alert, and job rows in `finally`. It never deletes or updates unrelated jobs, tenants, demo rows, users, medicines, doses, calls, or subscriptions.

`QUEUE_INTEGRATION_PUSH=testskip` is a hard safety gate. The acknowledgement-cancellation case processes only stage 2 and stage 3 after the synthetic alert is changed to `acknowledged`; handlers return before recipient lookup or notification/push dispatch. No real device endpoint is contacted. Run without a concurrently running worker if strict isolation from unrelated queue activity is required; exact-job claim scope prevents the script's own checks from claiming unrelated rows.

## Scope limits

This is finite real-SQL evidence, not proof of full wall-clock timing, process restart/recovery for every feature, long-running worker behavior, booking/reminder-call delivery, browser behavior, WhatsApp/SMS/email delivery, or physical-device push. The restart receipt is a separate bounded persistence/worker-resumption check and does not close those gaps. The optional `RUN_DB_INTEGRATION=true` test remains a separate read-only smoke test and is not replaced by either result.

## Unit and repository checks

The pure queue tests are safe to run without a database:

```bash
pnpm test -- server/domain/jobs.test.ts
pnpm exec tsc --noEmit --pretty false
```

The latest overall Vitest record is 55 passed with 1 optional database test skipped; that headline does not convert the skipped restart/database path into a pass. Neither command should be described as production database validation unless it was actually run and passed with its scope preserved. The separate care receipt is current at 18/0, generated 2026-12-04 10:29:20Z; it does not widen this queue evidence into booking or reminder-call proof.

## Application notes

Apply only the queue/restart review artifacts to the parent checkout:

- `server/domain/jobs.ts`
- `server/domain/jobs.test.ts`
- `scripts/queue-integration.ts`
- `scripts/restart-persistence-audit.ts`
- `docs/QUEUE_INTEGRATION.md`
- `docs/RESTART_PERSISTENCE_RESULTS.json`
- `docs/RESTART_RUNTIME_RECEIPT.json`

Do not replace the active project wholesale: it contains unrelated UI, schema, and audit work. The recorded finite result is useful evidence for deduplication, locking, retry, acknowledged escalation cancellation, bounded persistence, and the isolated worker-resumption signal; it does not close the broader restart, wall-clock, delivery, or production gates.
