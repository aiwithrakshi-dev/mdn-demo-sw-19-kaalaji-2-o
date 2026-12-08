/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import { canFinalizeCall, canStartCall } from "./call-lifecycle";

const instant = new Date("2026-12-07T12:00:00.000Z");
const eligible = {
  callStatus: "active",
  seniorStatus: "active",
  callsConsent: true,
  recordingsConsent: true,
  pausedUntil: null,
  now: instant,
};

describe("call finalization eligibility", () => {
  it("allows call start only when current status, consent, and pause permit it", () => {
    const { callStatus: _callStatus, ...seniorState } = eligible;
    expect(canStartCall(seniorState)).toBe(true);
    expect(canStartCall({ ...seniorState, callsConsent: false })).toBe(false);
    expect(canStartCall({ ...seniorState, recordingsConsent: false })).toBe(false);
    expect(canStartCall({ ...seniorState, seniorStatus: "inactive" })).toBe(false);
    expect(
      canStartCall({ ...seniorState, pausedUntil: new Date(instant.getTime() + 1) })
    ).toBe(false);
  });

  it("allows only active calls while the senior is active and consented", () => {
    expect(canFinalizeCall(eligible)).toBe(true);
    expect(canFinalizeCall({ ...eligible, callStatus: "urgent" })).toBe(false);
  });

  it("blocks paused, withdrawn, inactive, or otherwise terminal calls", () => {
    expect(canFinalizeCall({ ...eligible, callStatus: "paused" })).toBe(false);
    expect(canFinalizeCall({ ...eligible, callStatus: "finished" })).toBe(false);
    expect(canFinalizeCall({ ...eligible, seniorStatus: "inactive" })).toBe(false);
    expect(canFinalizeCall({ ...eligible, callsConsent: false })).toBe(false);
    expect(canFinalizeCall({ ...eligible, recordingsConsent: false })).toBe(false);
  });

  it("blocks while a pause is active and allows an expired pause", () => {
    expect(
      canFinalizeCall({ ...eligible, pausedUntil: new Date(instant.getTime() + 1) })
    ).toBe(false);
    expect(
      canFinalizeCall({ ...eligible, pausedUntil: new Date(instant.getTime() - 1) })
    ).toBe(true);
  });
});
