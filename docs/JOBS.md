<!-- Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->

# Durable jobs and schedules

`server/domain/jobs.ts` is the Kaalaji durable queue implementation. It uses the existing Drizzle `jobs` table and `getDb()`; it does not create a memory-only queue, a Redis dependency, a second worker service, or any schema tables.

## Backend integration

The backend parent owns `server/_core/index.ts`. After `migrateDatabase()` and `seedIfEmpty()` complete, start one worker in the same finite Node process:

```ts
import { startJobWorker } from "../domain/jobs";

// Inside startServer(), after migration/seed and before server.listen():
const stopJobs = startJobWorker();
server.once("close", stopJobs);
```

If the server's lifecycle does not expose `close`, retain the returned function and call it from the existing shutdown path. Do not start a second worker from a route module, test setup, or a separate service. `startJobWorker()` runs an initial cycle, a node-cron `* * * * *` schedule scan, and a small 10-second due-job drain. Its returned stop function clears both timers and destroys the cron task.

The worker is safe to run in a single process. If the deployment later has multiple application processes, each may run the worker: row locking and stable IDs prevent the same due row from being claimed twice. The backend should still prefer one worker process when operationally possible.

## Queue contract

`enqueueDurableJob(kind, payload, runAt, id)` is the generic enqueue helper. `enqueueEscalation(alertId)` is the alert-specific helper and creates three stable rows:

1. `escalation_initial`, due immediately for the assigned coordinator and family admin;
2. `escalation_stage2`, due at alert creation + 5 minutes for the next family member and coordinator lead;
3. `escalation_stage3`, due at alert creation + 10 minutes for the simulated neighbour step.

A caller may enqueue the same job repeatedly. The deterministic job id is reused and duplicate-key handling treats the existing row as success. Long identifiers are SHA-256 shortened to the schema's 64-character id limit.

`claimNextJob()` runs inside a Drizzle transaction and uses `SELECT ... FOR UPDATE SKIP LOCKED` through the MySQL builder. It claims the oldest due queued/retry row, or a stale running row whose `lockedAt` is at least two minutes old. The claim increments `attempts` while holding the row lock. A successful handler marks the row `done`; a failure schedules `retry` with a 15-minute-first backoff, then 30 minutes, and finally marks the row `failed` after three total attempts. Logs contain only job kind/attempt metadata, never payloads, names, summaries, transcripts, addresses, medicines, or other clinical text.

Unknown job kinds are treated as completed no-ops so an old row cannot block the queue. They should be removed or migrated by the owning backend code once their producer is known.

## Safety and delivery behavior

Escalation handlers re-read the alert immediately before acting. `open` is the only actionable state; `acknowledged`, `resolved`, and `closed` alerts are skipped. Every escalation writes an alert step with an ISO timestamp. Existing `notifications` rows are the only notification persistence used. Their title/body says that the delivery is in-app/simulated SMS/WhatsApp; no SMS, WhatsApp, push, telephony, or neighbour call is actually sent.

The module does not provide medical advice, diagnose, interpret symptoms, alter medicines, or call emergency services. The initial urgent notification is intentionally generic and does not copy the alert summary into logs. Stage 3 records `simulated_neighbour_call` only when the senior's existing `calls` consent is true; it is not an external call.

Calls are scheduled only when all of these are true:

- the senior is active and not paused;
- existing `seniors.consent` has both `calls: true` and `recordings: true`;
- the current IST minute equals the configured `callWindow.start`;
- the durable `calls` row does not already exist for that senior/day.

The existing `calls` row is used as the durable queued call record (`status: "queued"`, then `"simulator_pending"`). Two `call_attempt` retries are queued 15 minutes apart. The third attempt marks the call `missed` and creates a stable Watch alert. If consent is withdrawn before an attempt, the handler exits without starting a call. Calls are never scheduled outside `callWindow`; because the schema stores no senior timezone, senior call windows are interpreted as IST, as required by the source requirements.

Medicine scans schedule consent-gated reminder and low-stock refill notification rows. A critical medicine with at least two missed doses in the last 48 hours gets a stable High alert and the normal escalation chain. The reminder text says “Kaalaji reminds; your doctor decides.”

## Weekly reports

At each member's local Sunday 19:00, `scanSchedules()` enqueues one stable `weekly_report` job for the family/week. It uses actual check-ins, doses, alerts, bookings, and parent messages from the existing tables, and gates mood words, medicine adherence, and messages on the senior's current consent JSON. It writes the existing `reports` row and an in-app notification; there is no fabricated data and no new report table.

The current schema has one report row per `familyId`/week, not one row per member. Therefore the handler writes one family report containing only fields allowed by the family senior(s), rather than pretending it can create member-specific views. A member's timezone controls delivery timing, while the existing shared report row is idempotent. The report text is calm and explicitly says Kaalaji is not an emergency service.

## Tests

Run the pure and repository tests with:

```bash
pnpm test -- server/domain/jobs.test.ts
pnpm exec tsc --noEmit --pretty false
```

The database smoke test is skipped by default. To run it against an already seeded demo database, set `RUN_DB_INTEGRATION=true` and a valid existing `DATABASE_URL`; it only reads five rows from `jobs` and performs no migration, reset, delete, or destructive seed.

## Known unsupported schema capabilities

The requirements mention capabilities that the checked-in schema does not provide. This module does not silently invent them:

- There is no `job_runs` table, so attempt history is represented only by `jobs.attempts`, status, lock, and timestamps. No separate run audit is claimed.
- There is no physical recording/file-retention table or storage reference in this queue, so recording retention cleanup and consent-expiry jobs are not implemented here.
- `notifications` has no channel column; simulated SMS/WhatsApp is indicated in the notification text and alert step channel, not misrepresented as a real send.
- There is no call-job table; the existing `calls` row plus durable `call_attempt` jobs provide the queued-call record.
- `reports` has no member id, per-member consent snapshot, email-delivery field, or PDF-generation field beyond `pdfPath`. The worker saves the shared report row and in-app notification only; simulated email/PDF delivery needs an owning backend/storage implementation.
- There is no emergency-contact/neighbour table. Stage 3 can record a simulated neighbour step only; it cannot discover or call a real neighbour.
- `seniors` has no timezone column. Senior call windows use IST; member reports use each existing `users.timeZone`.

These gaps should be addressed by a schema/backend owner before presenting the unsupported integrations as live capabilities.
