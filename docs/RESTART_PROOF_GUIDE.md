<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->

# Restart persistence proof

`scripts/restart-persistence-audit.ts` is a finite, opt-in check for the already managed MySQL database. It does not start, stop, restart, poll, or schedule the managed server. The parent operator controls the restart and the wait between capture and verification.

## What it proves

Capture selects at most 20 real MySQL primary-key IDs from each of these tables, in deterministic `id ASC` order:

- `seniors`
- `medicines`
- `doses` (the repository’s schedule/dose table; there is no `schedules` table in the current schema)
- `checkins`
- `alerts`
- `bookings`
- `jobs`

Verification reads those exact IDs again and requires every captured ID to be present after the managed restart. It does not compare or print row contents, so no health notes, transcripts, phone/address data, secrets, or other sensitive fields are emitted.

Capture also inserts exactly one uniquely named, fictional `weekly_report` job. Its payload is the harmless contract `{ familyId: "audit-no-family-${id}", week: "2026-11-30" }`. Because that family does not exist, the current handler finds no family seniors and returns before creating a report, finding recipients, sending notifications, making calls, or contacting devices. The job is retained; the script never deletes it.

The current schema has no `jobRuns` table. Verification therefore checks the durable `jobs` row’s `status`, `attempts`, kind, and payload contract. A completed `done` row with at least one attempt is the worker-resumption signal. The results file explicitly marks `jobRuns` as unavailable rather than guessing a table.

## Invocation sequence

Run from `/home/ubuntu/kaalaji` with the managed database environment available:

```bash
PERSISTENCE_AUDIT_CONFIRM=true \
  pnpm exec tsx scripts/restart-persistence-audit.ts --capture
```

`--capture` is the only mode that writes to the database. It performs only the bounded ID reads and the single fictional job insert. It writes [`RESTART_PERSISTENCE_BEFORE.json`](./RESTART_PERSISTENCE_BEFORE.json). The job is scheduled approximately 90 seconds in the future. The parent must restart the managed server before that `runAt`; otherwise the worker may complete it before the restart and the queue-resumption signal is not attributable to the restart.

After the parent has completed the managed server restart and allowed the worker to run past the captured `runAt` (the worker interval is normally 10 seconds), run:

```bash
pnpm exec tsx scripts/restart-persistence-audit.ts --verify
```

`--verify` is database read-only. It writes [`RESTART_PERSISTENCE_RESULTS.json`](./RESTART_PERSISTENCE_RESULTS.json), prints the same redacted evidence, and exits non-zero if any captured ID is missing or the audit job is absent/not `done`/not attempted. It does not enqueue another job and does not mutate any existing application row.

The optional initial artifacts are intentionally marked `not-run`; the capture and verify commands replace them with live evidence. Do not run either command as part of static validation or a restart rehearsal unless the parent explicitly intends to create the one retained fictional queue row.

## Interpretation and limits

A passing table check establishes that the selected real MySQL IDs remained queryable across the operator-controlled restart. A passing audit-job check establishes that the durable worker processed the isolated no-family job, provided the parent followed the timing step above. It does **not** prove that the managed process restarted unless the parent separately records that restart, and it does not prove that real scheduled parent calls, call attempts, reminders, reports, SMS/WhatsApp, push, or device delivery occurred. In particular, the harmless job completing is not evidence that actual scheduled parent calls were made.

The audit intentionally does not manage server lifecycle, poll for completion, create families or seniors, create care data, alter existing rows, reset data, delete fixtures, or contact recipients/devices.
