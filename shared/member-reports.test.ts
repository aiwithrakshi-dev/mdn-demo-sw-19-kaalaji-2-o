/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

import { describe, expect, it } from "vitest";
import {
  buildMemberReportDocument,
  isSundayAtSevenPm,
  localWeekStart,
  memberReportDeliveryAt,
  memberReportId,
  projectLegacyReportFailClosed,
  projectMemberReportDocument,
  reportEmailOutboxId,
  reportPrivacyFromSharing,
  reportRecipientId,
  type MemberSeniorReportSource,
} from "./member-reports";
import { sharingKeys, type MemberSharing } from "./privacy";

const allSharing: MemberSharing = {
  mood: true,
  medicines: true,
  healthNotes: true,
  messages: true,
  recordings: true,
};

const source: MemberSeniorReportSource = {
  seniorId: "senior-1",
  seniorLabel: "Senior 1",
  checkins: [{ answered: true }, { answered: true }],
  calls: [{ id: "call-1", status: "answered" }],
  moods: [{ day: "2026-12-01", mood: "okay", words: ["steady", "tired"] }],
  medicines: [{ medicineId: "med-1", name: "BP tablet" }],
  doses: [
    { medicineId: "med-1", medicineName: "BP tablet", status: "taken" },
    { medicineId: "med-1", medicineName: "BP tablet", status: "missed" },
    { medicineId: "med-1", medicineName: "BP tablet", status: "unsure" },
  ],
  alerts: [
    {
      summary: "A care update",
      status: "resolved",
      resolution: "Called family",
    },
  ],
  bookings: [
    { service: "Lab visit", status: "accepted", slot: "Sunday 10 am" },
  ],
  messages: [
    { body: "Please tell Priya I am well.", direction: "from_senior" },
  ],
  coordinatorNote:
    "A coordinator note that is only safe when all report scopes are shared.",
};

function fullDocument() {
  const privacy = reportPrivacyFromSharing(allSharing)!;
  return buildMemberReportDocument(
    "2026-11-30",
    "2026-12-06T13:30:00.000Z",
    [source],
    new Map([[source.seniorId, privacy]])
  )!;
}

describe("member report scheduling", () => {
  it("uses the member's local Sunday at 19:00 and stays stable across DST spring-forward", () => {
    const week = localWeekStart(
      new Date("2026-03-08T22:00:00.000Z"),
      "America/New_York"
    );
    expect(week).toBe("2026-03-02");
    const delivery = memberReportDeliveryAt(week, "America/New_York");
    expect(delivery.toISOString()).toBe("2026-03-08T23:00:00.000Z");
    expect(isSundayAtSevenPm(delivery, "America/New_York")).toBe(true);
  });

  it("uses the post-fall-back offset without changing the local week", () => {
    const week = localWeekStart(
      new Date("2026-11-01T22:00:00.000Z"),
      "America/New_York"
    );
    expect(week).toBe("2026-10-26");
    const delivery = memberReportDeliveryAt(week, "America/New_York");
    expect(delivery.toISOString()).toBe("2026-11-02T00:00:00.000Z");
    expect(isSundayAtSevenPm(delivery, "America/New_York")).toBe(true);
  });

  it("keeps report and outbox ids deterministic per recipient and local week", () => {
    expect(memberReportId(42, "2026-11-30")).toBe(
      memberReportId(42, "2026-11-30")
    );
    expect(memberReportId(42, "2026-11-30")).not.toBe(
      memberReportId(43, "2026-11-30")
    );
    expect(reportRecipientId(42, "2026-11-30")).not.toBe(
      reportRecipientId(42, "2026-12-07")
    );
    expect(reportEmailOutboxId(42, "2026-11-30")).toHaveLength(26);
  });
});

describe("member report privacy matrix", () => {
  for (const key of sharingKeys) {
    it(`never turns a withdrawn ${key} field back on`, () => {
      const sharing = { ...allSharing, [key]: false };
      const document = buildMemberReportDocument(
        "2026-11-30",
        "2026-12-06T13:30:00.000Z",
        [source],
        new Map([[source.seniorId, reportPrivacyFromSharing(sharing)!]])
      )!;
      const senior = document.seniors[0];
      expect(senior.moodWords).toEqual(
        key === "mood" ? null : expect.any(Array)
      );
      expect(senior.medsDoses).toEqual(
        key === "medicines" ? null : expect.any(Array)
      );
      expect(senior.messages).toEqual(
        key === "messages" ? null : expect.any(Array)
      );
      expect(senior.coordinatorNote).toEqual(
        key === "recordings" ? source.coordinatorNote : null
      );
      expect(senior.alertsResolution).toEqual(
        key === "recordings" ? expect.any(Array) : null
      );
    });
  }

  it("removes medicine-derived alert text from historical reports when only medicines are withheld", () => {
    const current = reportPrivacyFromSharing({
      ...allSharing,
      medicines: false,
    })!;
    const projected = projectMemberReportDocument(
      fullDocument(),
      new Map([["senior-1", current]])
    )!;
    expect(projected.seniors[0].alertsResolution).toBeNull();
    expect(projected.seniors[0].bookings).not.toBeNull();
    expect(projected.seniors[0].moodWords).not.toBeNull();
  });

  it("fails closed when current privacy is unknown", () => {
    expect(reportPrivacyFromSharing(undefined)).toBeNull();
    expect(
      projectLegacyReportFailClosed(true, fullDocument(), undefined)
    ).toBeNull();
    expect(
      projectLegacyReportFailClosed(false, fullDocument(), new Map())
    ).toBeNull();
  });

  it("filters already-stored historical content with current privacy", () => {
    const current = reportPrivacyFromSharing({
      ...allSharing,
      mood: false,
      messages: false,
    })!;
    const projected = projectMemberReportDocument(
      fullDocument(),
      new Map([["senior-1", current]])
    )!;
    expect(projected.seniors[0].moodWords).toBeNull();
    expect(projected.seniors[0].messages).toBeNull();
    expect(projected.seniors[0].medsDoses).not.toBeNull();
    expect(projected.seniors[0].coordinatorNote).toBeNull();
  });

  it("does not copy raw transcript or message fields into the structured document", () => {
    const json = JSON.stringify(fullDocument());
    expect(json).not.toContain("transcript");
    expect(json).not.toContain("moodReason");
  });
});
