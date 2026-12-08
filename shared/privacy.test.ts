/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, it, expect } from "vitest";
import {
  effectiveSharing,
  filterBookingsByVisibleHealthNotes,
  fullTranscriptAllowed,
  memberSharingSchema,
  mixedCareDetailsAllowed,
  sharingKeys,
} from "./privacy";
const all = Object.fromEntries(sharingKeys.map(key => [key, true]));
describe("member-specific parent sharing", () => {
  it("inherits explicit global choices for existing families", () =>
    expect(effectiveSharing(all)).toEqual(all));
  it("fails closed on missing parent choices", () =>
    expect(Object.values(effectiveSharing({})).every(x => !x)).toBe(true));
  for (const key of sharingKeys) {
    it(`keeps ${key} private for one member without changing another`, () => {
      expect(effectiveSharing(all, { [key]: false })[key]).toBe(false);
      expect(effectiveSharing(all)[key]).toBe(true);
    });
    it(`never lets member ${key} grant override global withdrawal`, () =>
      expect(
        effectiveSharing({ ...all, [key]: false }, { [key]: true })[key]
      ).toBe(false));
    it(`hides the unsegmented transcript when ${key} is private`, () =>
      expect(
        fullTranscriptAllowed(effectiveSharing(all, { [key]: false }))
      ).toBe(false));
  }
  it("allows a full transcript only when every scope is shared", () =>
    expect(fullTranscriptAllowed(effectiveSharing(all))).toBe(true));
  it("requires every text-content scope for unclassified alert details", () => {
    expect(mixedCareDetailsAllowed(effectiveSharing(all))).toBe(true);
    expect(mixedCareDetailsAllowed(undefined)).toBe(false);
    for (const key of [
      "medicines",
      "mood",
      "healthNotes",
      "messages",
    ] as const) {
      expect(
        mixedCareDetailsAllowed(effectiveSharing(all, { [key]: false }))
      ).toBe(false);
    }
    expect(mixedCareDetailsAllowed({ healthNotes: true })).toBe(false);
    expect(
      mixedCareDetailsAllowed(effectiveSharing(all, { recordings: false }))
    ).toBe(true);
  });
  it("omits the entire booking row when health-note sharing is withdrawn", () => {
    const bookings = [
      {
        id: "private-booking",
        seniorId: "senior-private",
        vendorId: "vendor",
        slot: "2026-12-08T10:00:00Z",
        price: "₹900",
      },
      {
        id: "visible-booking",
        seniorId: "senior-visible",
        vendorId: "vendor",
        slot: "2026-12-08T11:00:00Z",
        price: "₹900",
      },
    ];
    expect(
      filterBookingsByVisibleHealthNotes(
        bookings,
        seniorId => seniorId === "senior-visible"
      )
    ).toEqual([bookings[1]]);
  });
  it("rejects calls and unknown extra scopes in member policy", () =>
    expect(memberSharingSchema.safeParse({ ...all, calls: true }).success).toBe(
      false
    ));
});
