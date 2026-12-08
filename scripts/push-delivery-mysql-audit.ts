#!/usr/bin/env -S npx tsx
/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
/**
 * Finite owned-fixture check for durable push-delivery job state. Every provider
 * call is replaced by an injected in-process sender; no push provider or device
 * is contacted. Future-dated fixture jobs are claimed only by this script.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { eq, inArray } from "drizzle-orm";
import { alerts, jobs, notifications, users } from "../drizzle/schema";
import { pushSubscriptions } from "../drizzle/push-schema";
import { closeDb, getDb } from "../server/db";
import { endpointHash, type PushProviderSender } from "../server/push";
import {
  MAX_ATTEMPTS,
  STALE_LOCK_MS,
  claimNextJob,
  notifyUsers,
  processClaimedJob,
  pushDeliveryJobId,
  stableJobId,
} from "../server/domain/jobs";

const prefix = `push-delivery-${randomUUID().slice(0, 8)}`;
const runAt = new Date("2037-12-30T00:00:00.000Z");
const checks: Array<{ name: string; passed: boolean }> = [];
const userIds: number[] = [];
const subscriptionIds: string[] = [];
const notificationIds = new Set<string>();
const ownedJobIds = new Set<string>();
const ownedAlertIds = new Set<string>();
let cleanupErrors: string[] = [];
let errorType: string | null = null;
let db: NonNullable<Awaited<ReturnType<typeof getDb>>> | null = null;

const receiptPath = new URL(
  "../docs/PUSH_DELIVERY_MYSQL_RESULTS.json",
  import.meta.url
);

function check(name: string, condition: unknown): void {
  const passed = Boolean(condition);
  checks.push({ name, passed });
  console.log(`${passed ? "PASS" : "FAIL"} ${name}`);
  if (!passed) throw new Error(name);
}

function requireValue<T>(value: T | undefined | null, label: string): T {
  if (value == null) throw new Error(label);
  return value;
}

async function createUser(label: string): Promise<number> {
  const database = requireValue(db, "Managed database unavailable");
  const [created] = await database
    .insert(users)
    .values({
      openId: `${prefix}-${label}`,
      name: `Fictional push audit ${label}`,
      email: `${prefix}-${label}@fictional.demo`,
      appRole: "family_admin",
      role: "user",
      familyId: null,
      language: "en",
    })
    .$returningId();
  userIds.push(created.id);
  return created.id;
}

async function claimAndProcess(
  jobId: string,
  pushSender: PushProviderSender
): Promise<"done" | "retry" | "failed"> {
  const claim = await claimNextJob(runAt, jobId);
  if (!claim) throw new Error(`Could not claim owned push job ${jobId}`);
  return processClaimedJob(claim, { pushSender });
}

async function inspectJob(jobId: string) {
  const database = requireValue(db, "Managed database unavailable");
  return (
    await database.select().from(jobs).where(eq(jobs.id, jobId)).limit(1)
  )[0];
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL)
    throw new Error("DATABASE_URL is required; no database was contacted");
  if (process.env.PUSH_DELIVERY_AUDIT_CONFIRM !== "true")
    throw new Error(
      "Owned fictional fixture writes require PUSH_DELIVERY_AUDIT_CONFIRM=true"
    );
  if (process.env.PUSH_DELIVERY_AUDIT_PUSH !== "testskip")
    throw new Error(
      "Refusing to run without PUSH_DELIVERY_AUDIT_PUSH=testskip; this audit must not contact devices"
    );

  db = requireValue(await getDb(), "Managed database unavailable");
  try {
    const database = requireValue(db, "Managed database unavailable");
    const recipientUserId = await createUser("recipient");
    const noSubscriptionUserId = await createUser("no-subscription");
    const alertId = `${prefix}-alert`;
    ownedAlertIds.add(alertId);
    await database.insert(alerts).values({
      id: alertId,
      seniorId: `${prefix}-senior`,
      level: "urgent",
      summary: `Fictional push delivery audit ${prefix}`,
      status: "open",
      steps: [],
      resolution: null,
      createdAt: new Date(),
    });

    const subscriptionLabels = ["accepted", "retry", "permanent", "exception"];
    for (const label of subscriptionLabels) {
      const id = `${prefix}-${label}`;
      const endpoint = `https://fcm.googleapis.com/fcm/send/${prefix}-${label}`;
      subscriptionIds.push(id);
      await database.insert(pushSubscriptions).values({
        id,
        userId: recipientUserId,
        endpoint,
        endpointHash: endpointHash(endpoint),
        subscriptionJSON: {
          endpoint,
          expirationTime: null,
          keys: { p256dh: "abc_DEF-123", auth: "auth_123" },
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    const alertKey = `push-audit:${prefix}`;
    const alertNotificationId = stableJobId(
      "notification",
      alertKey,
      recipientUserId
    );
    notificationIds.add(alertNotificationId);
    await notifyUsers(
      [recipientUserId],
      alertId,
      "Fictional urgent push",
      "Fixture only; no provider will be contacted.",
      alertKey,
      { runAt }
    );
    await notifyUsers(
      [recipientUserId],
      alertId,
      "Fictional urgent push duplicate",
      "Fixture only; no provider will be contacted.",
      alertKey,
      { runAt }
    );

    const deliveryJobIds = subscriptionIds.map(subscriptionId =>
      pushDeliveryJobId(alertNotificationId, subscriptionId)
    );
    deliveryJobIds.forEach(id => ownedJobIds.add(id));
    const [inAppRows, deliveryJobs] = await Promise.all([
      database
        .select({ id: notifications.id })
        .from(notifications)
        .where(eq(notifications.id, alertNotificationId)),
      database.select().from(jobs).where(inArray(jobs.id, deliveryJobIds)),
    ]);
    check(
      "Repeated urgent notification enqueue keeps one in-app row and one durable job per subscription",
      inAppRows.length === 1 &&
        deliveryJobs.length === subscriptionIds.length &&
        deliveryJobs.every(row => row.kind === "push_delivery")
    );

    const noSubKey = `push-audit-no-sub:${prefix}`;
    const noSubNotificationId = stableJobId(
      "notification",
      noSubKey,
      noSubscriptionUserId
    );
    notificationIds.add(noSubNotificationId);
    await notifyUsers(
      [noSubscriptionUserId],
      null,
      "No-subscription fixture",
      "Fixture only.",
      noSubKey,
      { runAt }
    );
    const noSubNotifications = await database
      .select({ id: notifications.id })
      .from(notifications)
      .where(eq(notifications.id, noSubNotificationId));
    const noSubJobs = await database
      .select({ payload: jobs.payload })
      .from(jobs)
      .where(eq(jobs.kind, "push_delivery"));
    check(
      "No-subscription recipient retains in-app notification without a push job",
      noSubNotifications.length === 1 &&
        !noSubJobs.some(
          row => row.payload.notificationId === noSubNotificationId
        )
    );

    let acceptedCalls = 0;
    const acceptedSender: PushProviderSender = async () => {
      acceptedCalls += 1;
    };
    const acceptedJobId = pushDeliveryJobId(
      alertNotificationId,
      `${prefix}-accepted`
    );
    check(
      "Provider-acceptance path completes its isolated subscription job",
      (await claimAndProcess(acceptedJobId, acceptedSender)) === "done"
    );
    const acceptedJob = await inspectJob(acceptedJobId);
    check(
      "Provider acceptance is durable evidence and not a device-delivery claim",
      acceptedCalls === 1 &&
        acceptedJob?.status === "done" &&
        (acceptedJob.payload.delivery as { state?: string }).state ===
          "accepted_by_provider"
    );

    await database
      .update(jobs)
      .set({ status: "queued", lockedAt: null, runAt })
      .where(eq(jobs.id, acceptedJobId));
    const acceptedReplay = await claimAndProcess(acceptedJobId, async () => {
      acceptedCalls += 1;
    });
    check(
      "A subscription already accepted by the provider is not sent again on replay",
      acceptedReplay === "done" &&
        acceptedCalls === 1 &&
        (await inspectJob(acceptedJobId))?.status === "done"
    );

    let retryCalls = 0;
    const transientRejection: PushProviderSender = async () => {
      retryCalls += 1;
      throw Object.assign(new Error("fictional provider response"), {
        statusCode: 503,
      });
    };
    const retryJobId = pushDeliveryJobId(
      alertNotificationId,
      `${prefix}-retry`
    );
    check(
      "Known temporary provider rejection is durably retryable",
      (await claimAndProcess(retryJobId, transientRejection)) === "retry"
    );
    const firstRetry = await inspectJob(retryJobId);
    check(
      "Retry receipt stores only bounded per-subscription failure metadata",
      firstRetry?.status === "retry" &&
        firstRetry.attempts === 1 &&
        (firstRetry.payload.delivery as { state?: string }).state ===
          "retryable_failure" &&
        !JSON.stringify(firstRetry.payload).includes("fcm.googleapis.com") &&
        !JSON.stringify(firstRetry.payload).includes(
          "fictional provider response"
        )
    );
    await database.update(jobs).set({ runAt }).where(eq(jobs.id, retryJobId));
    const retryAfterReclaim = await claimAndProcess(retryJobId, async () => {
      retryCalls += 1;
    });
    const retriedJob = await inspectJob(retryJobId);
    check(
      "Persisted retry state can be reclaimed and accepted without retrying other subscriptions",
      retryAfterReclaim === "done" &&
        retryCalls === 2 &&
        retriedJob?.status === "done" &&
        retriedJob.attempts === 2 &&
        (retriedJob.payload.delivery as { state?: string }).state ===
          "accepted_by_provider"
    );

    let permanentCalls = 0;
    const permanentSender: PushProviderSender = async () => {
      permanentCalls += 1;
      throw Object.assign(new Error("fictional expired endpoint"), {
        statusCode: 410,
      });
    };
    const permanentJobId = pushDeliveryJobId(
      alertNotificationId,
      `${prefix}-permanent`
    );
    check(
      "Permanent 410 rejection becomes a terminal failure without scheduled retry",
      (await claimAndProcess(permanentJobId, permanentSender)) === "failed"
    );
    const permanentJob = await inspectJob(permanentJobId);
    check(
      "Permanent rejection is retained as a distinct subscription outcome",
      permanentCalls === 1 &&
        permanentJob?.status === "failed" &&
        (permanentJob.payload.delivery as { state?: string }).state ===
          "permanent_failure" &&
        (
          await database
            .select({ id: pushSubscriptions.id })
            .from(pushSubscriptions)
            .where(eq(pushSubscriptions.id, `${prefix}-permanent`))
        ).length === 0
    );

    let exceptionCalls = 0;
    const exceptionSender: PushProviderSender = async () => {
      exceptionCalls += 1;
      throw new Error("fictional transport exception");
    };
    const exceptionJobId = pushDeliveryJobId(
      alertNotificationId,
      `${prefix}-exception`
    );
    check(
      "Transport exception with unknown provider outcome is not blindly resent",
      (await claimAndProcess(exceptionJobId, exceptionSender)) === "failed"
    );
    const exceptionJob = await inspectJob(exceptionJobId);
    check(
      "Ambiguous exception outcome is stored for reconciliation",
      exceptionCalls === 1 &&
        exceptionJob?.status === "failed" &&
        (exceptionJob.payload.delivery as { state?: string }).state ===
          "unknown_outcome"
    );

    const missingNotificationId = `${prefix}-missing-notification`;
    const missingSubscriptionId = `${prefix}-missing-subscription`;
    const missingJobId = pushDeliveryJobId(
      missingNotificationId,
      missingSubscriptionId
    );
    notificationIds.add(missingNotificationId);
    ownedJobIds.add(missingJobId);
    await database.insert(notifications).values({
      id: missingNotificationId,
      userId: recipientUserId,
      alertId: null,
      title: "Fictional missing subscription test",
      body: "No external send.",
      createdAt: new Date(),
    });
    await database.insert(jobs).values({
      id: missingJobId,
      kind: "push_delivery",
      payload: {
        notificationId: missingNotificationId,
        userId: recipientUserId,
        subscriptionId: missingSubscriptionId,
        pushPayload: { title: "Fictional", body: "No external send." },
        delivery: { state: "pending", attempts: [] },
      },
      status: "queued",
      attempts: 0,
      lockedAt: null,
      runAt,
      createdAt: new Date(),
    });
    let missingCalls = 0;
    const missingOutcome = await claimAndProcess(missingJobId, async () => {
      missingCalls += 1;
    });
    const missingJob = await inspectJob(missingJobId);
    check(
      "A removed subscription is terminally skipped without contacting the sender",
      missingOutcome === "failed" &&
        missingCalls === 0 &&
        missingJob?.status === "failed" &&
        (missingJob.payload.delivery as { state?: string }).state ===
          "missing_subscription"
    );

    const interruptedNotificationId = `${prefix}-interrupted-notification`;
    const interruptedSubscriptionId = `${prefix}-interrupted-subscription`;
    const interruptedJobId = pushDeliveryJobId(
      interruptedNotificationId,
      interruptedSubscriptionId
    );
    notificationIds.add(interruptedNotificationId);
    ownedJobIds.add(interruptedJobId);
    await database.insert(notifications).values({
      id: interruptedNotificationId,
      userId: recipientUserId,
      alertId: null,
      title: "Fictional interrupted send test",
      body: "No external send.",
      createdAt: new Date(),
    });
    await database.insert(jobs).values({
      id: interruptedJobId,
      kind: "push_delivery",
      payload: {
        notificationId: interruptedNotificationId,
        userId: recipientUserId,
        subscriptionId: interruptedSubscriptionId,
        pushPayload: { title: "Fictional", body: "No external send." },
        delivery: {
          state: "sending",
          attempts: [
            {
              attempt: 1,
              outcome: "sending",
              attemptedAt: new Date(runAt.getTime() - 5_000).toISOString(),
            },
          ],
        },
      },
      status: "running",
      attempts: 1,
      lockedAt: new Date(runAt.getTime() - STALE_LOCK_MS - 1_000),
      runAt,
      createdAt: new Date(),
    });
    let interruptedCalls = 0;
    const interruptedClaim = await claimNextJob(runAt, interruptedJobId);
    const claimedInterruptedJob = requireValue(
      interruptedClaim,
      "Interrupted job was not recovered"
    );
    const interruptedResult = await processClaimedJob(claimedInterruptedJob, {
      pushSender: async () => {
        interruptedCalls += 1;
      },
    });
    const interruptedJob = await inspectJob(interruptedJobId);
    check(
      "A recovered in-flight attempt becomes unknown rather than being duplicated",
      interruptedResult === "failed" &&
        interruptedCalls === 0 &&
        interruptedJob?.status === "failed" &&
        (interruptedJob.payload.delivery as { state?: string }).state ===
          "unknown_outcome"
    );

    const cancelledKey = `push-audit-cancelled:${prefix}`;
    const cancelledNotificationId = stableJobId(
      "notification",
      cancelledKey,
      recipientUserId
    );
    notificationIds.add(cancelledNotificationId);
    await notifyUsers(
      [recipientUserId],
      alertId,
      "Fictional acknowledged alert",
      "No external send.",
      cancelledKey,
      { runAt }
    );
    const cancelledJobId = pushDeliveryJobId(
      cancelledNotificationId,
      `${prefix}-accepted`
    );
    subscriptionIds
      .map(subscriptionId =>
        pushDeliveryJobId(cancelledNotificationId, subscriptionId)
      )
      .forEach(id => ownedJobIds.add(id));
    await database
      .update(alerts)
      .set({ status: "acknowledged" })
      .where(eq(alerts.id, alertId));
    let cancelledCalls = 0;
    const cancelledResult = await claimAndProcess(cancelledJobId, async () => {
      cancelledCalls += 1;
    });
    const cancelledJob = await inspectJob(cancelledJobId);
    check(
      "Acknowledged alert cancels its pending push job before provider dispatch",
      cancelledResult === "done" &&
        cancelledCalls === 0 &&
        cancelledJob?.status === "done" &&
        (cancelledJob.payload.delivery as { state?: string }).state ===
          "cancelled"
    );

    check(
      "Retry attempts remain bounded by the shared three-attempt queue policy",
      MAX_ATTEMPTS === 3
    );
  } catch (error) {
    errorType = error instanceof Error ? error.name : "UnknownError";
    console.error(error instanceof Error ? error.message : "Push audit failed");
  } finally {
    const database = db;
    if (database) {
      const cleanup = async (
        label: string,
        operation: () => Promise<unknown>
      ) => {
        try {
          await operation();
        } catch (error) {
          cleanupErrors.push(
            `${label}:${error instanceof Error ? error.name : "UnknownError"}`
          );
        }
      };
      if (notificationIds.size > 0)
        await cleanup("notifications", () =>
          database
            .delete(notifications)
            .where(inArray(notifications.id, [...notificationIds]))
        );
      if (ownedAlertIds.size > 0)
        await cleanup("alerts", () =>
          database.delete(alerts).where(inArray(alerts.id, [...ownedAlertIds]))
        );
      if (ownedJobIds.size > 0)
        await cleanup("jobs", () =>
          database.delete(jobs).where(inArray(jobs.id, [...ownedJobIds]))
        );
      if (subscriptionIds.length > 0)
        await cleanup("pushSubscriptions", () =>
          database
            .delete(pushSubscriptions)
            .where(inArray(pushSubscriptions.id, subscriptionIds))
        );
      if (userIds.length > 0)
        await cleanup("users", () =>
          database.delete(users).where(inArray(users.id, userIds))
        );
    }
    const passed = checks.filter(result => result.passed).length;
    const failed = checks.length - passed;
    writeFileSync(
      receiptPath,
      `${JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          scope:
            "Bounded managed-MySQL owned-fictional fixture using an injected sender; no provider, device, login, restart, or delivery claim",
          credit:
            "Design & developed by mydesignnexus — https://www.mydesignnexus.in/",
          fixture: {
            prefix,
            notificationCount: notificationIds.size,
            jobCount: ownedJobIds.size,
          },
          providerContacted: false,
          passed,
          failed,
          errorType,
          cleanupErrors,
          cleanupComplete: cleanupErrors.length === 0,
          checks,
        },
        null,
        2
      )}\n`
    );
    await closeDb();
  }
  if (
    checks.some(result => !result.passed) ||
    errorType ||
    cleanupErrors.length
  )
    process.exitCode = 1;
}

void main().catch(async error => {
  console.error(error instanceof Error ? error.message : "Push audit failed");
  await closeDb();
  process.exitCode = 1;
});
