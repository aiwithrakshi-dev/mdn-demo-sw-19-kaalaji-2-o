/**
 * Queue domain tests. Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * The integration case is read-only and opt-in: RUN_DB_INTEGRATION=true.
 */

import { describe, expect, it } from "vitest";
import { jobs } from "../../drizzle/schema";
import { getDb } from "../db";
import {
  MAX_ATTEMPTS,
  RETRY_DELAY_MS,
  backoffDelayMs,
  delayedEscalationRecipientIds,
  escalationJobRows,
  initialEscalationRecipientIds,
  intendedMinuteOccurrence,
  isAlertClosed,
  isCallConsentRecorded,
  isJobClaimable,
  isMedicineReminderDispatchable,
  isMedicineInScope,
  isPaused,
  isSeniorCallOccurrenceEligible,
  isSundayAtSevenPm,
  isValidMedicineTime,
  isWithinCallWindow,
  isWithinOccurrenceCatchupWindow,
  localDateKey,
  localWeekKey,
  parseClock,
  pushDeliveryJobId,
  pushDeliveryJobRows,
  SCHEDULE_CATCHUP_WINDOW_MS,
  scheduledMinuteOccurrence,
  shouldRetry,
  stableJobId,
} from "./jobs";

describe("jobs pure scheduling and retry rules", () => {
  it("creates the same bounded id for repeated enqueue requests", () => {
    const first = stableJobId("weekly_report", "family-rao", "2026-12-07");
    const second = stableJobId("weekly_report", "family-rao", "2026-12-07");
    expect(first).toBe(second);
    expect(first.length).toBeLessThanOrEqual(64);
  });

  it("plans a missed minute only inside the inclusive 15-minute catch-up window", () => {
    const missedAt = new Date("2026-12-07T03:37:00.000Z"); // 09:07 IST
    const occurrence = intendedMinuteOccurrence("09:00", missedAt);
    expect(occurrence).toEqual({
      slot: "09:00",
      dateKey: "2026-12-07",
      scheduledAt: new Date("2026-12-07T03:30:00.000Z"),
    });
    expect(SCHEDULE_CATCHUP_WINDOW_MS).toBe(15 * 60 * 1000);
    expect(
      isWithinOccurrenceCatchupWindow(
        occurrence!,
        new Date("2026-12-07T03:45:00.000Z")
      )
    ).toBe(true);
    expect(
      intendedMinuteOccurrence("09:00", new Date("2026-12-07T03:45:01.000Z"))
    ).toBeNull();
  });

  it("excludes future occurrences and occurrences outside the bounded window", () => {
    expect(
      intendedMinuteOccurrence("09:00", new Date("2026-12-07T03:29:59.000Z"))
    ).toBeNull();
    const occurrence = intendedMinuteOccurrence(
      "09:00",
      new Date("2026-12-07T03:30:00.000Z")
    )!;
    expect(
      isWithinOccurrenceCatchupWindow(
        occurrence,
        new Date("2026-12-07T03:45:01.000Z")
      )
    ).toBe(false);
    expect(
      scheduledMinuteOccurrence(
        "09:00",
        "2026-12-07",
        "2026-12-07T03:31:00.000Z"
      )
    ).toBeNull();
  });

  it("keeps intended occurrence dates local across midnight IST", () => {
    const afterMidnightIst = new Date("2026-12-06T18:32:00.000Z");
    expect(intendedMinuteOccurrence("23:59", afterMidnightIst)).toEqual({
      slot: "23:59",
      dateKey: "2026-12-06",
      scheduledAt: new Date("2026-12-06T18:29:00.000Z"),
    });
    expect(intendedMinuteOccurrence("00:00", afterMidnightIst)).toEqual({
      slot: "00:00",
      dateKey: "2026-12-07",
      scheduledAt: new Date("2026-12-06T18:30:00.000Z"),
    });
  });

  it("uses the existing stable medicine occurrence id on repeated scans", () => {
    const occurrence = intendedMinuteOccurrence(
      "09:00",
      new Date("2026-12-07T03:37:00.000Z")
    )!;
    const first = stableJobId(
      "medicine-reminder",
      "medicine-owned-audit",
      occurrence.dateKey,
      occurrence.slot
    );
    const repeated = stableJobId(
      "medicine-reminder",
      "medicine-owned-audit",
      occurrence.dateKey,
      occurrence.slot
    );
    expect(repeated).toBe(first);
    expect(first.length).toBeLessThanOrEqual(64);
  });

  it("recovers a previous-day occurrence across IST midnight without recovering an expired one", () => {
    const now = new Date("2026-12-07T18:35:00.000Z"); // 00:05 IST on 8 December
    const occurrence = intendedMinuteOccurrence("23:59", now);
    expect(occurrence?.dateKey).toBe("2026-12-07");
    expect(occurrence?.scheduledAt.toISOString()).toBe(
      "2026-12-07T18:29:00.000Z"
    );
    expect(intendedMinuteOccurrence("23:49", now)).toBeNull();
    expect(intendedMinuteOccurrence("00:10", now)).toBeNull();
  });

  it("requires pause, consent, and the current call window to allow enqueue or dispatch", () => {
    const now = new Date("2026-12-07T03:37:00.000Z"); // 09:07 IST
    const occurrence = intendedMinuteOccurrence("09:00", now);
    const senior = {
      status: "active",
      pausedUntil: null,
      consent: { calls: true, recordings: true },
      callWindow: { start: "09:00", end: "10:00" },
    };
    expect(isSeniorCallOccurrenceEligible(senior, occurrence, now)).toBe(true);
    expect(
      isSeniorCallOccurrenceEligible(
        { ...senior, pausedUntil: new Date("2026-12-07T03:38:00.000Z") },
        occurrence,
        now
      )
    ).toBe(false);
    expect(
      isSeniorCallOccurrenceEligible(
        { ...senior, consent: { calls: false, recordings: true } },
        occurrence,
        now
      )
    ).toBe(false);
    expect(
      isSeniorCallOccurrenceEligible(
        { ...senior, callWindow: { start: "09:05", end: "10:00" } },
        occurrence,
        now
      )
    ).toBe(false);
    expect(
      isSeniorCallOccurrenceEligible(
        { ...senior, callWindow: { start: "09:00", end: "09:05" } },
        occurrence,
        now
      )
    ).toBe(false);
  });

  it("cancels deleted, reassigned, or modified medicine reminder occurrences", () => {
    const now = new Date("2026-12-07T03:37:00.000Z");
    const expected = {
      medicineId: "medicine-owned-audit",
      seniorId: "senior-owned-audit",
      slot: "09:00",
      dateKey: "2026-12-07",
      scheduledAt: "2026-12-07T03:30:00.000Z",
    };
    const currentMedicine = {
      id: expected.medicineId,
      seniorId: expected.seniorId,
      times: ["09:00", "20:00"],
    };
    expect(isMedicineReminderDispatchable(currentMedicine, expected, now)).toBe(
      true
    );
    expect(isMedicineReminderDispatchable(null, expected, now)).toBe(false);
    expect(
      isMedicineReminderDispatchable(
        { ...currentMedicine, seniorId: "other-senior", times: ["09:00"] },
        expected,
        now
      )
    ).toBe(false);
    expect(
      isMedicineReminderDispatchable(
        { ...currentMedicine, times: ["10:00"] },
        expected,
        now
      )
    ).toBe(false);
    expect(
      isMedicineReminderDispatchable(
        currentMedicine,
        expected,
        new Date("2026-12-07T03:45:01.000Z")
      )
    ).toBe(false);
  });

  it("accepts only canonical 00:00–23:59 medicine times", () => {
    expect(isValidMedicineTime("00:00")).toBe(true);
    expect(isValidMedicineTime("23:59")).toBe(true);
    expect(isValidMedicineTime("99:99")).toBe(false);
    expect(isValidMedicineTime("24:00")).toBe(false);
    expect(isValidMedicineTime("09:60")).toBe(false);
    expect(isValidMedicineTime("9:05")).toBe(false);
  });

  it("creates one stable push job for each unique subscription without copying endpoints", () => {
    const runAt = new Date("2026-12-07T10:00:00.000Z");
    const pushPayload = {
      title: "Urgent care update",
      body: "Open Kaalaji to review the alert.",
      url: "/app/alerts",
    };
    const rows = pushDeliveryJobRows(
      "notification-owned-audit",
      7,
      ["subscription-a", "subscription-b", "subscription-a"],
      pushPayload,
      runAt
    );
    expect(rows).toHaveLength(2);
    expect(rows.map(row => row.id)).toEqual([
      pushDeliveryJobId("notification-owned-audit", "subscription-a"),
      pushDeliveryJobId("notification-owned-audit", "subscription-b"),
    ]);
    expect(rows.every(row => row.kind === "push_delivery")).toBe(true);
    expect(rows.every(row => row.runAt?.getTime() === runAt.getTime())).toBe(
      true
    );
    expect(JSON.stringify(rows)).not.toContain("endpoint");
    expect(JSON.stringify(rows)).not.toContain("p256dh");
  });

  it("bounds retry decisions at three total attempts", () => {
    expect(shouldRetry(1)).toBe(true);
    expect(shouldRetry(2)).toBe(true);
    expect(shouldRetry(MAX_ATTEMPTS)).toBe(false);
    expect(backoffDelayMs(1)).toBe(RETRY_DELAY_MS);
    expect(backoffDelayMs(2)).toBe(RETRY_DELAY_MS * 2);
    expect(backoffDelayMs(99)).toBe(RETRY_DELAY_MS * 2);
  });

  it("claims due queued rows and recovers only stale running rows", () => {
    const now = new Date("2026-12-04T00:00:00.000Z");
    expect(
      isJobClaimable({ status: "queued", runAt: now, lockedAt: null }, now)
    ).toBe(true);
    expect(
      isJobClaimable({ status: "retry", runAt: now, lockedAt: null }, now)
    ).toBe(true);
    expect(
      isJobClaimable(
        {
          status: "queued",
          runAt: new Date(now.getTime() + 1),
          lockedAt: null,
        },
        now
      )
    ).toBe(false);
    expect(
      isJobClaimable(
        {
          status: "running",
          runAt: now,
          lockedAt: new Date(now.getTime() - 121_000),
        },
        now
      )
    ).toBe(true);
    expect(
      isJobClaimable(
        {
          status: "running",
          runAt: now,
          lockedAt: new Date(now.getTime() - 119_000),
        },
        now
      )
    ).toBe(false);
  });

  it("accepts only valid clock strings", () => {
    expect(parseClock("09:05")).toBe(545);
    expect(parseClock("9:05")).toBe(545);
    expect(parseClock("24:00")).toBeNull();
    expect(parseClock("09:60")).toBeNull();
    expect(parseClock("morning")).toBeNull();
  });

  it("uses the member timezone for Sunday 19:00 reports and week keys", () => {
    const sundayAtSevenIst = new Date("2026-12-06T13:30:00.000Z");
    expect(isSundayAtSevenPm(sundayAtSevenIst, "Asia/Kolkata")).toBe(true);
    expect(localWeekKey(sundayAtSevenIst, "Asia/Kolkata")).toBe("2026-11-30");

    const sundayAtSevenDubai = new Date("2026-12-06T15:00:00.000Z");
    expect(isSundayAtSevenPm(sundayAtSevenDubai, "Asia/Dubai")).toBe(true);
  });

  it("uses the IST calendar date for daily reminders while refill remains weekly", () => {
    const beforeMidnightIst = new Date("2026-12-06T18:29:00.000Z");
    const afterMidnightIst = new Date("2026-12-06T18:30:00.000Z");
    expect(localDateKey(beforeMidnightIst, "Asia/Kolkata")).toBe("2026-12-06");
    expect(localDateKey(afterMidnightIst, "Asia/Kolkata")).toBe("2026-12-07");
    expect(localWeekKey(beforeMidnightIst, "Asia/Kolkata")).toBe("2026-11-30");
    expect(localWeekKey(afterMidnightIst, "Asia/Kolkata")).toBe("2026-12-07");
  });

  it("keeps calls inside the configured senior window", () => {
    const nineIst = new Date("2026-12-04T03:30:00.000Z");
    const elevenThirtyIst = new Date("2026-12-04T06:00:00.000Z");
    const window = { start: "09:00", end: "11:00" };
    expect(isWithinCallWindow(nineIst, "Asia/Kolkata", window)).toBe(true);
    expect(isWithinCallWindow(elevenThirtyIst, "Asia/Kolkata", window)).toBe(
      false
    );
  });

  it("requires recorded call and recording consent and respects pauses", () => {
    expect(
      isCallConsentRecorded({ consent: { calls: true, recordings: true } })
    ).toBe(true);
    expect(
      isCallConsentRecorded({ consent: { calls: true, recordings: false } })
    ).toBe(false);
    expect(
      isCallConsentRecorded({ consent: { calls: false, recordings: true } })
    ).toBe(false);
    const now = new Date("2026-12-04T00:00:00.000Z");
    expect(
      isPaused(
        { status: "active", pausedUntil: new Date("2026-12-04T00:01:00.000Z") },
        now
      )
    ).toBe(true);
    expect(isPaused({ status: "paused", pausedUntil: null }, now)).toBe(true);
    expect(isPaused({ status: "active", pausedUntil: null }, now)).toBe(false);
  });

  it("keeps doses from another family's medicine out of report scope", () => {
    const familyMedicineIds = ["medicine-rao-morning", "medicine-rao-evening"];
    expect(isMedicineInScope("medicine-rao-morning", familyMedicineIds)).toBe(
      true
    );
    expect(isMedicineInScope("medicine-other-family", familyMedicineIds)).toBe(
      false
    );
  });

  it("does not treat acknowledged or resolved alerts as open", () => {
    expect(isAlertClosed("acknowledged")).toBe(true);
    expect(isAlertClosed("resolved")).toBe(true);
    expect(isAlertClosed("open")).toBe(false);
  });

  it("keeps ordinary family members and leads out of the initial escalation stage", () => {
    const recipients = [
      { id: 1, role: "user", appRole: "family_admin", openId: "family-admin" },
      {
        id: 2,
        role: "user",
        appRole: "family_member",
        openId: "family-member",
      },
      {
        id: 3,
        role: "user",
        appRole: "coordinator",
        openId: "assigned-coordinator",
      },
      {
        id: 4,
        role: "user",
        appRole: "coordinator",
        openId: "other-coordinator",
      },
      { id: 5, role: "user", appRole: "coordinator_lead", openId: "lead" },
    ];
    expect(
      initialEscalationRecipientIds(recipients, "assigned-coordinator")
    ).toEqual([1, 3]);
    expect(delayedEscalationRecipientIds(recipients)).toEqual([2, 5]);
  });

  it("plans one stable escalation chain at now, five minutes and ten minutes", () => {
    const createdAt = new Date("2026-12-07T10:00:00.000Z");
    const rows = escalationJobRows("owned-fictional-alert", createdAt);
    expect(rows.map(row => row.kind)).toEqual([
      "escalation_initial",
      "escalation_stage2",
      "escalation_stage3",
    ]);
    expect(rows.map(row => row.runAt?.toISOString())).toEqual([
      "2026-12-07T10:00:00.000Z",
      "2026-12-07T10:05:00.000Z",
      "2026-12-07T10:10:00.000Z",
    ]);
    expect(
      escalationJobRows("owned-fictional-alert", createdAt).map(row => row.id)
    ).toEqual(rows.map(row => row.id));
    const late = new Date("2026-12-07T10:20:00.000Z");
    expect(
      escalationJobRows("owned-fictional-alert", createdAt, late).every(
        row => row.runAt?.getTime() === late.getTime()
      )
    ).toBe(true);
  });
});

describe.runIf(
  process.env.RUN_DB_INTEGRATION === "true" && Boolean(process.env.DATABASE_URL)
)("jobs database smoke test", () => {
  it("can read the existing jobs table without resetting demo data", async () => {
    const db = await getDb();
    expect(db).toBeTruthy();
    if (!db) return;
    const rows = await db
      .select({ id: jobs.id, status: jobs.status })
      .from(jobs)
      .limit(5);
    expect(
      rows.every(
        row => typeof row.id === "string" && typeof row.status === "string"
      )
    ).toBe(true);
  });
});
