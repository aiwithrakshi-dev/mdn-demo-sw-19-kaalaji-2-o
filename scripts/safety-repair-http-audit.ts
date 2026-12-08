#!/usr/bin/env -S npx tsx
/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
/** Finite, self-owned fictional rows only. No seed/reset/deletion or real contact.
 * Sessions are test-provisioned, not proof of login. Retains consent-disabled rows
 * and expires its own sessions. The live worker may consume only our initial
 * stage; its two recipients are new users with no push subscriptions.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { and, eq, inArray } from "drizzle-orm";
import {
  activity,
  alerts,
  bookings,
  calls,
  checkins,
  families,
  jobs,
  needs,
  notifications,
  seniors,
  sessions,
  users,
  vendors,
} from "../drizzle/schema";
import { pushSubscriptions } from "../drizzle/push-schema";
import { closeDb, getDb } from "../server/db";
import { hashToken } from "../server/security";
import {
  claimNextJob,
  processClaimedJob,
  stableJobId,
} from "../server/domain/jobs";

const BASE =
  (process.env.KAALAJI_AUDIT_URL ?? "http://127.0.0.1:3000").replace(
    /\/$/,
    ""
  ) + "/api/v1";
const receiptPath = new URL(
  "../docs/SAFETY_REPAIR_HTTP_RESULTS.json",
  import.meta.url
);
const prefix = `safety-${randomUUID().slice(0, 8)}`;
const familyId = `${prefix}-family`;
const seniorId = `${prefix}-senior`;
const vendorId = `${prefix}-vendor`;
const otherVendorId = `${prefix}-other-vendor`;
const allTrue = {
  calls: true,
  recordings: true,
  mood: true,
  medicines: true,
  messages: true,
  healthNotes: true,
};
const allFalse = Object.fromEntries(
  Object.keys(allTrue).map(key => [key, false])
);
const checks: Array<{ name: string; passed: boolean }> = [];
const observations: Record<string, unknown> = {};
const ownedCallIds: string[] = [];
const ownedAlertIds: string[] = [];
const ownedJobIds: string[] = [];
const sessionIds: string[] = [];
const cookies = new Map<string, string>();
let fixtureReady = false;
let errorType: string | null = null;
let cleanupErrors: string[] = [];
function check(name: string, condition: unknown) {
  const passed = Boolean(condition);
  checks.push({ name, passed });
  console.log(`${passed ? "PASS" : "FAIL"} ${name}`);
}
function requireValue<T>(value: T | undefined | null, label: string): T {
  if (value == null) throw new Error(label);
  return value;
}
async function request(
  actor: string,
  method: string,
  path: string,
  body?: object
) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      "content-type": "application/json",
      cookie: cookies.get(actor) ?? "",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(30_000),
  });
  return {
    status: response.status,
    data: (await response.json()) as Record<string, any>,
  };
}
async function main() {
  if (process.env.SAFETY_REPAIR_AUDIT_CONFIRM !== "true")
    throw new Error(
      "Owned fixture writes require SAFETY_REPAIR_AUDIT_CONFIRM=true"
    );
  const db = requireValue(await getDb(), "Managed database unavailable");
  try {
    const roleUsers = new Map<string, number>();
    const coordinatorOpenId = `${prefix}-coordinator`;
    await db.insert(families).values({
      id: familyId,
      name: `Fictional safety repair audit ${prefix}`,
      coordinatorId: coordinatorOpenId,
    });
    for (const [key, appRole, scope] of [
      ["coordinator", "coordinator", null],
      ["admin", "family_admin", familyId],
      ["member", "family_member", familyId],
      ["vendor", "vendor", vendorId],
      ["other-vendor", "vendor", otherVendorId],
    ] as const) {
      const [created] = await db
        .insert(users)
        .values({
          openId: `${prefix}-${key}`,
          name: `Fictional ${prefix} ${key}`,
          email: `${prefix}-${key}@fictional.demo`,
          appRole,
          role: "user",
          familyId: scope,
          language: "en",
        })
        .$returningId();
      roleUsers.set(key, created.id);
      const token = randomUUID() + randomUUID();
      const sid = `${prefix}-session-${key}`;
      sessionIds.push(sid);
      cookies.set(key, `kj_session=${token}`);
      await db.insert(sessions).values({
        id: sid,
        userId: created.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 15 * 60_000),
        stepUpUntil: new Date(Date.now() + 10 * 60_000),
      });
    }
    await db.insert(seniors).values({
      id: seniorId,
      familyId,
      name: `Fictional safety audit ${prefix}`,
      age: 75,
      area: "Fictional Hassan",
      language: "en",
      consent: allFalse,
      status: "active",
      coordinatorId: coordinatorOpenId,
      callWindow: { start: "00:00", end: "00:01" },
    });
    fixtureReady = true;
    check(
      "Fixture recipients have no physical-device push subscriptions",
      (
        await db
          .select({ id: pushSubscriptions.id })
          .from(pushSubscriptions)
          .where(
            inArray(pushSubscriptions.userId, [
              roleUsers.get("coordinator")!,
              roleUsers.get("admin")!,
            ])
          )
      ).length === 0
    );
    const consent = (scope: Record<string, boolean>) =>
      request("coordinator", "PATCH", `/seniors/${seniorId}`, {
        consent: scope,
        reason: "Owned fictional safety audit only",
        evidence: `fictional:${prefix}`,
      });
    const start = async () => {
      const r = await request(
        "coordinator",
        "POST",
        `/simulator/${seniorId}/start`,
        { language: "en" }
      );
      if (r.status === 201) ownedCallIds.push(r.data.callId);
      return r;
    };
    check(
      "Unconsented owned senior cannot start a call",
      (await start()).status === 409
    );
    check(
      "Explicit fictional consent persists through API",
      (await consent(allTrue)).status === 200
    );
    const started = await start();
    check("Consented owned senior can start a call", started.status === 201);
    const callId = requireValue<string>(
      started.data.callId,
      "Consented call missing"
    );
    const duplicateReplies = await Promise.all(
      [0, 1].map(() =>
        request("coordinator", "POST", `/simulator/${seniorId}/reply`, {
          callId,
          text: "I fell and cannot get up",
        })
      )
    );
    const alertId = stableJobId("call-red-flag", callId);
    observations.concurrentRedFlagReplies = duplicateReplies.map(r => ({
      status: r.status,
      sameAlert: r.data.alertId === alertId,
    }));
    ownedAlertIds.push(alertId);
    ownedJobIds.push(
      ...["escalation_initial", "escalation_stage2", "escalation_stage3"].map(
        kind => stableJobId(kind, alertId)
      )
    );
    check(
      "Concurrent red flags return the same durable alert",
      duplicateReplies.every(
        r => r.status === 200 && r.data.alertId === alertId
      )
    );
    const urgentFinish = await request(
      "coordinator",
      "POST",
      `/simulator/${seniorId}/finish`,
      { callId }
    );
    const urgentCallAfterFinish = (
      await db
        .select({ status: calls.status })
        .from(calls)
        .where(eq(calls.id, callId))
    )[0];
    check(
      "Urgent call cannot be finalized as a routine check-in",
      urgentFinish.status === 409 &&
        urgentCallAfterFinish?.status === "urgent" &&
        (
          await db
            .select()
            .from(checkins)
            .where(eq(checkins.callId, callId))
        ).length === 0 &&
        (
          await db
            .select()
            .from(needs)
            .where(eq(needs.seniorId, seniorId))
        ).length === 0
    );
    const alertRows = await db
      .select()
      .from(alerts)
      .where(eq(alerts.id, alertId));
    check(
      "Concurrent red flags persist exactly one alert",
      alertRows.length === 1
    );
    const chain = await db
      .select()
      .from(jobs)
      .where(inArray(jobs.id, ownedJobIds));
    check(
      "Urgent commit contains all three stable escalation jobs",
      chain.length === 3
    );
    const initial = requireValue(
      chain.find(row => row.kind === "escalation_initial"),
      "Initial stage missing"
    );
    check(
      "Delayed stages remain five and ten minutes after the initial stage",
      chain.every(
        row =>
          row.runAt.getTime() - initial.runAt.getTime() ===
          (row.kind === "escalation_stage2"
            ? 300_000
            : row.kind === "escalation_stage3"
              ? 600_000
              : 0)
      )
    );
    const initialClaim = await claimNextJob(
      new Date(Date.now() + 1000),
      initial.id
    );
    const manualInitialResult = initialClaim
      ? await processClaimedJob(initialClaim)
      : "claimed-by-live-worker";
    const expectedIds = [
      roleUsers.get("admin"),
      roleUsers.get("coordinator"),
    ].sort((a, b) => a! - b!);
    let firstNotifications: Array<{ userId: number }> = [];
    const deliveryDeadline = Date.now() + 15_000;
    do {
      firstNotifications = await db
        .select({ userId: notifications.userId })
        .from(notifications)
        .where(eq(notifications.alertId, alertId));
      if (firstNotifications.length >= expectedIds.length) break;
      await new Promise(resolve => setTimeout(resolve, 250));
    } while (Date.now() < deliveryDeadline);
    const actualIds = firstNotifications
      .map(row => row.userId)
      .sort((a, b) => a - b);
    const expectedRoleById = new Map<number, string>([
      [roleUsers.get("admin")!, "admin"],
      [roleUsers.get("coordinator")!, "coordinator"],
    ]);
    observations.initialDelivery = {
      manualClaim: Boolean(initialClaim),
      manualOutcome: manualInitialResult,
      recipientRoles: actualIds.map(
        id => expectedRoleById.get(id) ?? "unexpected"
      ),
      notificationCount: firstNotifications.length,
    };
    check(
      "Initial in-app delivery reaches only assigned coordinator and family admin",
      JSON.stringify(actualIds) === JSON.stringify(expectedIds)
    );
    const replay = await request(
      "coordinator",
      "POST",
      `/simulator/${seniorId}/reply`,
      { callId, text: "I fell and cannot get up" }
    );
    check(
      "Later urgent replay remains idempotent",
      replay.status === 200 &&
        replay.data.alertId === alertId &&
        (
          await db
            .select()
            .from(notifications)
            .where(eq(notifications.alertId, alertId))
        ).length === 2
    );
    check(
      "Assigned coordinator can acknowledge the owned urgent alert",
      (
        await request(
          "coordinator",
          "POST",
          `/alerts/${alertId}/acknowledge`,
          {}
        )
      ).status === 200
    );
    for (const row of chain.filter(row => row.kind !== "escalation_initial")) {
      await db
        .update(jobs)
        .set({ runAt: new Date() })
        .where(eq(jobs.id, row.id));
      const claim = await claimNextJob(new Date(Date.now() + 1000), row.id);
      if (claim) await processClaimedJob(claim);
    }
    check(
      "Acknowledgement suppresses both delayed notification stages",
      (
        await db
          .select()
          .from(notifications)
          .where(eq(notifications.alertId, alertId))
      ).length === 2
    );
    const finishRaceStart = await start();
    const finishRaceId = requireValue<string>(
      finishRaceStart.data.callId,
      "Race call missing"
    );
    const earlyFinish = await request(
      "coordinator",
      "POST",
      `/simulator/${seniorId}/finish`,
      { callId: finishRaceId }
    );
    check(
      "Incomplete active check-in cannot finalize before a pending reply",
      earlyFinish.status === 409
    );
    const finishRace = await Promise.all([
      request("coordinator", "POST", `/simulator/${seniorId}/finish`, {
        callId: finishRaceId,
      }),
      request("coordinator", "POST", `/simulator/${seniorId}/reply`, {
        callId: finishRaceId,
        text: "I fell and cannot get up",
      }),
    ]);
    const raceAlertId = stableJobId("call-red-flag", finishRaceId);
    ownedAlertIds.push(raceAlertId);
    ownedJobIds.push(
      ...["escalation_initial", "escalation_stage2", "escalation_stage3"].map(
        kind => stableJobId(kind, raceAlertId)
      )
    );
    check(
      "Concurrent premature finish cannot discard a red flag",
      [200, 409].includes(finishRace[0].status) &&
        finishRace[1].status === 200 &&
        (await db.select().from(alerts).where(eq(alerts.id, raceAlertId)))
          .length === 1
    );
    const familyState = await request("admin", "GET", "/state");
    const familyUrgent = (familyState.data.alerts as any[]).find(
      row =>
        row.seniorId === seniorId &&
        row.level === "urgent" &&
        row.status === "open"
    );
    check(
      "Family alert uses an opaque presentation reference",
      familyUrgent &&
        /^[a-f0-9]{64}$/.test(familyUrgent.id) &&
        familyUrgent.id !== raceAlertId
    );
    const familyAck =
      familyUrgent &&
      (await request(
        "admin",
        "POST",
        `/alerts/${familyUrgent.id}/acknowledge`,
        {}
      ));
    check(
      "Family administrator can acknowledge through the scoped opaque reference",
      familyAck &&
        familyAck.status === 200 &&
        familyAck.data.id === familyUrgent.id
    );
    const completedStart = await start();
    const completedCallId = requireValue<string>(
      completedStart.data.callId,
      "Full call missing"
    );
    const answers: Record<string, string> = {
      greeting: "Hello",
      mood: "I feel well",
      sleep: "Slept well",
      food: "Ate enough",
      problems: "No problem",
      needs: "Nothing needed",
      familymessage: "No message",
      warmclose: "Thank you",
    };
    let completeRepliesOk = true;
    for (const step of completedStart.data.script as Array<{ key: string }>) {
      const response = await request(
        "coordinator",
        "POST",
        `/simulator/${seniorId}/reply`,
        { callId: completedCallId, text: answers[step.key] ?? "Thank you" }
      );
      completeRepliesOk = completeRepliesOk && response.status === 200;
    }
    const fullFinish = await request(
      "coordinator",
      "POST",
      `/simulator/${seniorId}/finish`,
      { callId: completedCallId }
    );
    const fullReplay = await request(
      "coordinator",
      "POST",
      `/simulator/${seniorId}/finish`,
      { callId: completedCallId }
    );
    check(
      "Complete script can finalize and repeated finish creates one check-in",
      completeRepliesOk &&
        fullFinish.status === 200 &&
        fullReplay.status === 200 &&
        fullFinish.data.checkinId === fullReplay.data.checkinId &&
        (
          await db
            .select()
            .from(checkins)
            .where(eq(checkins.callId, completedCallId))
        ).length === 1
    );
    const withdrawals = await Promise.all([
      consent({ medicines: false }),
      consent({ messages: false }),
    ]);
    const afterWithdrawal = requireValue(
      (await db.select().from(seniors).where(eq(seniors.id, seniorId)))[0],
      "Owned senior missing"
    );
    check(
      "Concurrent partial withdrawals both persist without lost updates",
      withdrawals.every(r => r.status === 200) &&
        afterWithdrawal.consent.medicines === false &&
        afterWithdrawal.consent.messages === false
    );
    const privateAlertId = `${prefix}-private-medicine-alert`;
    ownedAlertIds.push(privateAlertId);
    await db.insert(alerts).values({
      id: privateAlertId,
      seniorId,
      level: "high",
      summary: "FICTIONAL_PRIVATE_MEDICINE_MARKER",
      status: "resolved",
      steps: [],
      resolution: "FICTIONAL_PRIVATE_RESOLUTION_MARKER",
    });
    await db.insert(notifications).values({
      id: `${prefix}-critical-dose-notification`,
      userId: roleUsers.get("member")!,
      alertId: privateAlertId,
      title: "FICTIONAL_PRIVATE_MEDICINE_MARKER",
      body: "FICTIONAL_PRIVATE_RESOLUTION_MARKER",
    });
    await consent({ ...allTrue, medicines: false });
    const memberState = await request("member", "GET", "/state");
    const privateAlert = (memberState.data.alerts as any[]).find(
      row => row.seniorId === seniorId && row.level === "high"
    );
    check(
      "Medicine-only withdrawal hides mixed alert summary and resolution",
      privateAlert &&
        !JSON.stringify(privateAlert).includes("FICTIONAL_PRIVATE_") &&
        privateAlert.resolution === null
    );
    check(
      "Restricted alert and notification identifiers reveal no semantic medicine labels",
      privateAlert &&
        /^[a-f0-9]{64}$/.test(privateAlert.id) &&
        !(
          JSON.stringify(memberState.data.alerts) +
          JSON.stringify(memberState.data.notifications)
        ).includes("private-medicine-alert") &&
        !JSON.stringify(memberState.data.notifications).includes(
          "critical-dose-notification"
        ) &&
        !JSON.stringify(memberState.data.notifications).includes(
          "FICTIONAL_PRIVATE_"
        )
    );
    check(
      "Unrelated health-note scope stays enabled during medicine-only withdrawal",
      (memberState.data.seniors as any[]).find(row => row.id === seniorId)
        ?.consent.healthNotes === true
    );
    await consent(allTrue);
    const allowedState = await request("member", "GET", "/state");
    check(
      "All-text-scope positive control exposes owned alert detail",
      (allowedState.data.alerts as any[]).find(
        row => row.seniorId === seniorId && row.level === "high"
      )?.summary === "FICTIONAL_PRIVATE_MEDICINE_MARKER"
    );
    const race = await Promise.all([
      start(),
      request("coordinator", "PATCH", `/seniors/${seniorId}`, {
        pausedUntil: new Date(Date.now() + 60_000).toISOString(),
      }),
    ]);
    check(
      "Concurrent start versus pause returns only eligible start or blocked start",
      [201, 409].includes(race[0].status) && race[1].status === 200
    );
    if (race[0].status === 201) {
      const finish = await request(
        "coordinator",
        "POST",
        `/simulator/${seniorId}/finish`,
        { callId: race[0].data.callId }
      );
      check(
        "A call started before the concurrent pause cannot finalize afterward",
        finish.status === 409 &&
          (
            await db
              .select()
              .from(checkins)
              .where(eq(checkins.callId, race[0].data.callId))
          ).length === 0
      );
    }
    await request("coordinator", "PATCH", `/seniors/${seniorId}`, {
      pausedUntil: null,
    });
    const pauseCall = await start();
    const spokenPause = await request(
      "coordinator",
      "POST",
      `/simulator/${seniorId}/reply`,
      { callId: pauseCall.data.callId, text: "Don't call tomorrow" }
    );
    check(
      "Exact no-reason spoken pause stops the call without next question",
      spokenPause.status === 200 &&
        spokenPause.data.status === "paused" &&
        spokenPause.data.step === 0
    );
    check(
      "Spoken pause leaves durable call-linked evidence",
      (
        await db
          .select()
          .from(activity)
          .where(
            and(
              eq(activity.familyId, familyId),
              eq(activity.action, "call.pause.recorded")
            )
          )
      ).some(row => row.details?.includes(pauseCall.data.callId))
    );
    check(
      "Spoken pause blocks subsequent start",
      (await start()).status === 409
    );
    await db.insert(vendors).values([
      {
        id: vendorId,
        name: `Fictional ${prefix} provider`,
        kind: "nurse",
        areas: ["Fictional Hassan"],
        price: "No charge: fixture",
        verified: true,
      },
      {
        id: otherVendorId,
        name: `Fictional ${prefix} other provider`,
        kind: "nurse",
        areas: ["Fictional Hassan"],
        price: "No charge: fixture",
        verified: true,
      },
    ]);
    const needId = `${prefix}-need`,
      bookingId = `${prefix}-booking`;
    await db.insert(needs).values({
      id: needId,
      seniorId,
      kind: "Fictional visit",
      details: "Owned lifecycle audit only",
      status: "booked",
    });
    await db.insert(bookings).values({
      id: bookingId,
      seniorId,
      needId,
      vendorId,
      service: "Fictional visit",
      slot: "Fictional audit slot",
      price: "No charge: fixture",
      status: "requested",
    });
    const change = (actor: string, status: string, note?: string) =>
      request(actor, "PATCH", `/bookings/${bookingId}`, {
        status,
        ...(note === undefined ? {} : { note }),
      });
    check(
      "Another vendor cannot mutate the owned booking",
      (await change("other-vendor", "accepted")).status === 404
    );
    check(
      "Family roles cannot mutate provider booking status",
      (await change("member", "cancelled")).status === 403 &&
        (await change("admin", "accepted")).status === 403
    );
    check(
      "Vendor cannot complete an unaccepted request",
      (
        await change(
          "vendor",
          "completed",
          "Fictional provider arrived and completed the requested visit."
        )
      ).status === 409
    );
    check(
      "Owning vendor can accept a requested booking",
      (await change("vendor", "accepted")).status === 200
    );
    check(
      "Vendor cannot cancel or regress an accepted booking",
      (await change("vendor", "cancelled")).status === 409 &&
        (await change("vendor", "requested")).status === 409
    );
    check(
      "Whitespace-only completion note is rejected",
      (await change("vendor", "completed", "   ")).status === 400
    );
    const completed = await change(
      "vendor",
      "completed",
      "  Fictional provider completed the requested visit.  "
    );
    check(
      "Provider-entered completion note is trimmed and persisted",
      completed.status === 200 &&
        completed.data.note ===
          "Fictional provider completed the requested visit."
    );
    check(
      "Completed booking cannot be reopened",
      (await change("vendor", "accepted")).status === 409
    );
  } catch (error) {
    errorType = error instanceof Error ? error.name : "UnknownError";
    check("Finite audit completes without an unexpected exception", false);
  } finally {
    const safeCleanup = async (
      label: string,
      operation: () => Promise<unknown>
    ) => {
      try {
        await operation();
        return true;
      } catch {
        cleanupErrors.push(label);
        return false;
      }
    };
    if (fixtureReady) {
      await safeCleanup("senior-safety-reset", () =>
        db
          .update(seniors)
          .set({ consent: allFalse, pausedUntil: null })
          .where(eq(seniors.id, seniorId))
      );
      if (ownedCallIds.length)
        await safeCleanup("calls-paused", () =>
          db
            .update(calls)
            .set({ status: "paused", endedAt: new Date() })
            .where(inArray(calls.id, ownedCallIds))
        );
      if (ownedAlertIds.length)
        await safeCleanup("alerts-resolved", () =>
          db
            .update(alerts)
            .set({
              status: "resolved",
              resolution:
                "Fictional audit complete; no real person or contact.",
            })
            .where(inArray(alerts.id, ownedAlertIds))
        );
      if (ownedJobIds.length)
        await safeCleanup("owned-jobs-finished", () =>
          db
            .update(jobs)
            .set({ status: "done", lockedAt: null })
            .where(inArray(jobs.id, ownedJobIds))
        );
      const restored = await safeCleanup(
        "owned-fixture-verification",
        async () => {
          const senior = (
            await db.select().from(seniors).where(eq(seniors.id, seniorId))
          )[0];
          const activeCalls = await db
            .select()
            .from(calls)
            .where(
              and(eq(calls.seniorId, seniorId), eq(calls.status, "active"))
            );
          const safe = Boolean(
            senior &&
              !Object.values(senior.consent).some(Boolean) &&
              senior.pausedUntil === null &&
              activeCalls.length === 0
          );
          check(
            "Owned fixture retained consent-disabled, unpaused, with no active calls",
            safe
          );
          return safe;
        }
      );
      if (!restored)
        check("Owned fixture cleanup verification completed", false);
    }
    if (sessionIds.length)
      await safeCleanup("owned-sessions-expired", () =>
        db
          .update(sessions)
          .set({ expiresAt: new Date(Date.now() - 60_000), stepUpUntil: null })
          .where(inArray(sessions.id, sessionIds))
      );
    observations.cleanupErrors = cleanupErrors;
    observations.cleanupComplete = cleanupErrors.length === 0;

    const result = {
      generatedAt: new Date().toISOString(),
      scope:
        "Bounded real HTTP/managed-MySQL owned-fictional fixture proof; sessions test-provisioned; no login, physical-device, restart, injected-failure, PDF or full acceptance claim",
      credit:
        "Design & developed by mydesignnexus — https://www.mydesignnexus.in/",
      fixture: {
        prefix,
        familyId,
        seniorId,
        ownedCallIds,
        ownedAlertIds,
        ownedJobIds,
      },
      passed: checks.filter(row => row.passed).length,
      failed: checks.filter(row => !row.passed).length,
      errorType,
      cleanupErrors,
      observations,
      checks,
    };
    writeFileSync(receiptPath, JSON.stringify(result, null, 2) + "\n");
    console.log(
      JSON.stringify({
        passed: result.passed,
        failed: result.failed,
        errorType,
      })
    );
    if (result.failed) process.exitCode = 1;
  }
}
main()
  .catch(error => {
    console.error(error instanceof Error ? error.name : "UnknownError");
    process.exitCode = 1;
  })
  .finally(closeDb);
