/**
 * Kaalaji queue integration evidence. Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 *
 * This is an opt-in finite check against an already migrated demo database. It
 * never resets or seeds the database, never starts a worker, and never contacts
 * devices. Every write is identified by a unique queue-itest-* prefix and is
 * removed in the finally block.
 */

import "dotenv/config";
import { randomBytes } from "node:crypto";
import { asc, eq, inArray } from "drizzle-orm";
import { alerts, jobs, notifications } from "../drizzle/schema";
import { closeDb, getDb } from "../server/db";
import {
  RETRY_DELAY_MS,
  STALE_LOCK_MS,
  claimNextJob,
  enqueueDurableJob,
  enqueueEscalation,
  failClaimedJob,
  processClaimedJob,
} from "../server/domain/jobs";

const FIXTURE = "users.demo";
const PREFIX = `queue-itest-${Date.now()}-${randomBytes(3).toString("hex")}`;
const now = new Date(Math.floor(Date.now() / 1000) * 1000);
const ids = (label: string) => `${PREFIX}-${label}`;
const ownedJobIds = new Set<string>();

function assertCheck(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`queue integration check failed: ${message}`);
}

async function insertJob(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  id: string,
  values: Partial<typeof jobs.$inferInsert> = {},
): Promise<void> {
  ownedJobIds.add(id);
  await db.insert(jobs).values({
    id,
    kind: "weekly_report",
    payload: { fixture: FIXTURE, integration: PREFIX },
    status: "queued",
    attempts: 0,
    lockedAt: null,
    runAt: now,
    createdAt: now,
    ...values,
  });
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL)
    throw new Error("DATABASE_URL is required; no database was contacted");
  if (process.env.QUEUE_INTEGRATION_CONFIRM !== "true") {
    throw new Error(
      "Refusing queue writes. Set QUEUE_INTEGRATION_CONFIRM=true for this finite fictional-fixture check.",
    );
  }
  if (
    process.env.QUEUE_INTEGRATION_FIXTURE !== undefined &&
    process.env.QUEUE_INTEGRATION_FIXTURE !== FIXTURE
  ) {
    throw new Error(`QUEUE_INTEGRATION_FIXTURE must remain ${FIXTURE}`);
  }
  if (process.env.QUEUE_INTEGRATION_PUSH !== "testskip") {
    throw new Error(
      "Refusing to run without QUEUE_INTEGRATION_PUSH=testskip; this check must not contact devices.",
    );
  }

  const db = await getDb();
  assertCheck(db, "database is available");
  let alertId: string | null = null;

  try {
    const dedupeId = ids("dedupe");
    ownedJobIds.add(dedupeId);
    const first = await enqueueDurableJob(
      "weekly_report",
      { fixture: FIXTURE, integration: PREFIX, case: "dedupe" },
      now,
      dedupeId,
    );
    const second = await enqueueDurableJob(
      "weekly_report",
      { fixture: FIXTURE, integration: PREFIX, case: "dedupe" },
      now,
      dedupeId,
    );
    const dedupeRows = await db
      .select({ id: jobs.id })
      .from(jobs)
      .where(eq(jobs.id, dedupeId));
    assertCheck(
      first === dedupeId && second === dedupeId,
      "stable enqueue id is retained",
    );
    assertCheck(dedupeRows.length === 1, "duplicate enqueue creates one row");

    const lockA = ids("lock-a");
    const lockB = ids("lock-b");
    await insertJob(db, lockA);
    await insertJob(db, lockB);
    const [claimedA, claimedB] = await Promise.all([
      claimNextJob(now, lockA),
      claimNextJob(now, lockB),
    ]);
    assertCheck(
      claimedA?.id === lockA && claimedB?.id === lockB,
      "exact scoped claims succeed concurrently",
    );
    assertCheck(
      claimedA?.attempts === 1 && claimedB?.attempts === 1,
      "claims increment attempts under lock",
    );

    const staleId = ids("stale");
    await insertJob(db, staleId, {
      status: "running",
      attempts: 1,
      lockedAt: new Date(now.getTime() - STALE_LOCK_MS - 1_000),
    });
    const staleClaim = await claimNextJob(now, staleId);
    assertCheck(
      staleClaim?.id === staleId,
      "stale running lock is recoverable",
    );
    assertCheck(
      staleClaim?.attempts === 2,
      "stale recovery increments attempts",
    );

    const retryId = ids("retry");
    await insertJob(db, retryId);
    const retryClaim1 = await claimNextJob(now, retryId);
    assertCheck(retryClaim1?.id === retryId, "retry case first claim succeeds");
    await failClaimedJob(retryClaim1, now);
    const retryRow1 = (
      await db.select().from(jobs).where(eq(jobs.id, retryId))
    )[0];
    assertCheck(retryRow1?.status === "retry", "first failure schedules retry");
    assertCheck(
      retryRow1.runAt.getTime() === now.getTime() + RETRY_DELAY_MS,
      "first retry uses the 15-minute backoff",
    );

    const retryAt2 = new Date(now.getTime() + RETRY_DELAY_MS + 1);
    const retryClaim2 = await claimNextJob(retryAt2, retryId);
    assertCheck(
      retryClaim2?.attempts === 2,
      "retry row can be claimed for attempt two",
    );
    await failClaimedJob(retryClaim2, retryAt2);
    const retryRow2 = (
      await db.select().from(jobs).where(eq(jobs.id, retryId))
    )[0];
    assertCheck(
      retryRow2?.status === "retry",
      "second failure remains retryable",
    );

    const retryAt3 = new Date(retryRow2.runAt.getTime() + 1000);
    const retryClaim3 = await claimNextJob(retryAt3, retryId);
    assertCheck(
      retryClaim3?.attempts === 3,
      "retry row can be claimed for attempt three",
    );
    await failClaimedJob(retryClaim3, retryAt3);
    const retryRow3 = (
      await db.select().from(jobs).where(eq(jobs.id, retryId))
    )[0];
    assertCheck(retryRow3?.status === "failed", "third failure is terminal");

    alertId = ids("ack-alert");
    await db.insert(alerts).values({
      id: alertId,
      seniorId: "senior-lakshmi",
      level: "high",
      summary: `Fictional queue integration alert ${PREFIX}`,
      status: "open",
      steps: [],
      resolution: null,
      createdAt: now,
    });
    const escalationIds = await enqueueEscalation(
      alertId,
      new Date(now.getTime() + 60 * 60 * 1_000),
    );
    assertCheck(
      escalationIds.length === 3,
      "escalation creates initial, five-minute, and ten-minute rows",
    );
    for (const escalationId of escalationIds) ownedJobIds.add(escalationId);
    const stage2Id = escalationIds.find((id) =>
      id.startsWith("escalation_stage2"),
    );
    const stage3Id = escalationIds.find((id) =>
      id.startsWith("escalation_stage3"),
    );
    assertCheck(Boolean(stage2Id && stage3Id), "stage ids are present");

    await db
      .update(alerts)
      .set({
        status: "acknowledged",
        resolution: "Acknowledged by fictional demo reviewer",
      })
      .where(eq(alerts.id, alertId));
    await db
      .update(jobs)
      .set({ runAt: now })
      .where(inArray(jobs.id, [stage2Id!, stage3Id!]));

    for (const stageId of [stage2Id!, stage3Id!]) {
      const stageClaim = await claimNextJob(now, stageId);
      assertCheck(
        stageClaim?.id === stageId,
        `${stageId} is claimable for cancellation check`,
      );
      assertCheck(
        (await processClaimedJob(stageClaim)) === "done",
        `${stageId} closes as a no-op after acknowledgement`,
      );
    }
    const alertAfterAck = (
      await db.select().from(alerts).where(eq(alerts.id, alertId))
    )[0];
    const alertNotifications = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(eq(notifications.alertId, alertId));
    assertCheck(
      alertAfterAck?.status === "acknowledged",
      "acknowledged alert remains closed",
    );
    assertCheck(
      (alertAfterAck?.steps ?? []).length === 0,
      "cancelled stages append no escalation step",
    );
    assertCheck(
      alertNotifications.length === 0,
      "cancelled stages create no notification or push attempt",
    );

    const remainingOwned = await db
      .select({ id: jobs.id, status: jobs.status })
      .from(jobs)
      .where(inArray(jobs.id, [...ownedJobIds]))
      .orderBy(asc(jobs.id));
    assertCheck(
      remainingOwned.length > 0,
      "owned evidence rows remain queryable before cleanup",
    );
    console.log(
      JSON.stringify(
        {
          ok: true,
          fixture: FIXTURE,
          prefix: PREFIX,
          checks: [
            "stable enqueue deduplication",
            "concurrent locked claims",
            "stale-lock recovery",
            "three-attempt retry and terminal failure",
            "five/ten-minute escalation rows cancelled after acknowledgement",
          ],
          ownedRowsBeforeCleanup: remainingOwned,
          push: "testskip",
        },
        null,
        2,
      ),
    );
  } finally {
    await db
      .delete(notifications)
      .where(eq(notifications.alertId, alertId ?? "__no_queue_alert__"));
    if (alertId) await db.delete(alerts).where(eq(alerts.id, alertId));
    if (ownedJobIds.size > 0)
      await db.delete(jobs).where(inArray(jobs.id, [...ownedJobIds]));
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Queue integration failed");
    const cause = (error as { cause?: { code?: string; sqlMessage?: string } }).cause;
    if (cause) console.error(JSON.stringify({ code: cause.code, message: cause.sqlMessage }));
    process.exitCode = 1;
  })
  .finally(() => closeDb());
