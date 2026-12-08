/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import {
  decideBookingLifecycleTransition,
  type BookingLifecycleInput,
} from "./booking-lifecycle";

const vendorActor = { role: "vendor", vendorId: "vendor-1" } as const;
const bookingVendorId = "vendor-1";
const inScopeCoordinator = {
  role: "coordinator",
  inCareScope: true,
} as const;
const inScopeLead = {
  role: "coordinator_lead",
  inCareScope: true,
} as const;

function decide(overrides: Partial<BookingLifecycleInput> = {}) {
  return decideBookingLifecycleTransition({
    actor: vendorActor,
    bookingVendorId,
    currentStatus: "requested",
    targetStatus: "accepted",
    ...overrides,
  });
}

describe("booking lifecycle policy", () => {
  it.each(["accepted", "declined"] as const)(
    "allows an owning vendor to transition requested → %s",
    targetStatus => {
      expect(decide({ targetStatus })).toEqual({
        status: "allowed",
        code: "transition_allowed",
        reason: "A requested booking may be accepted or declined.",
        targetStatus,
      });
    }
  );

  it("allows an owning vendor to complete an accepted visit with a trimmed non-empty note", () => {
    const result = decide({
      currentStatus: "accepted",
      targetStatus: "completed",
      note: "  Visit completed; family informed.  ",
    });

    expect(result).toMatchObject({
      status: "allowed",
      code: "transition_allowed",
      targetStatus: "completed",
    });
    if (result.status !== "allowed")
      throw new Error("Expected an allowed transition");
    expect(result.targetStatus).toBe("completed");
    expect(result.reason).not.toContain("family informed");
  });

  it.each([undefined, null, "", "   \n\t  "])(
    "rejects completion without a trimmed non-empty note (%s)",
    note => {
      expect(
        decide({ currentStatus: "accepted", targetStatus: "completed", note })
      ).toMatchObject({
        status: "denied",
        code: "completion_note_required",
      });
    }
  );

  it("allows scoped coordinators and leads to manage documented requested states", () => {
    for (const actor of [inScopeCoordinator, inScopeLead]) {
      for (const targetStatus of ["accepted", "declined"] as const) {
        expect(
          decide({ actor, currentStatus: "requested", targetStatus })
        ).toMatchObject({ status: "allowed", targetStatus });
      }
    }
  });

  it("allows scoped care managers to record completion only with a vendor-supplied note", () => {
    expect(
      decide({
        actor: inScopeCoordinator,
        currentStatus: "accepted",
        targetStatus: "completed",
        note: "Provider reports the visit is complete.",
        providerSuppliedNote: true,
      })
    ).toMatchObject({ status: "allowed", targetStatus: "completed" });

    expect(
      decide({
        actor: inScopeLead,
        currentStatus: "accepted",
        targetStatus: "completed",
        note: "Coordinator-authored note only.",
      })
    ).toMatchObject({
      status: "denied",
      code: "provider_note_required",
    });
  });

  it("denies a vendor who does not own the booking", () => {
    expect(
      decide({ actor: { role: "vendor", vendorId: "vendor-2" } })
    ).toMatchObject({
      status: "denied",
      code: "booking_not_owned",
    });
  });

  it("denies care managers outside their assigned scope", () => {
    for (const actor of [
      { role: "coordinator", inCareScope: false } as const,
      { role: "coordinator_lead", inCareScope: false } as const,
    ]) {
      expect(decide({ actor })).toMatchObject({
        status: "denied",
        code: "outside_care_scope",
      });
    }
  });

  it.each(["family_admin", "family_member", "platform_admin"] as const)(
    "does not grant %s booking PATCH authority, including cancellation",
    role => {
      expect(
        decide({ actor: { role }, targetStatus: "accepted" })
      ).toMatchObject({ status: "denied", code: "unauthorized_role" });
      expect(
        decide({ actor: { role }, targetStatus: "cancelled" })
      ).toMatchObject({ status: "denied", code: "unauthorized_role" });
    }
  );

  it.each([
    ["requested", "cancelled"],
    ["accepted", "cancelled"],
  ] as const)("forbids cancellation from %s", (currentStatus, targetStatus) => {
    expect(decide({ currentStatus, targetStatus })).toMatchObject({
      status: "denied",
      code: "cancellation_not_supported",
    });
  });

  it.each([
    ["accepted", "requested"],
    ["accepted", "declined"],
    ["requested", "completed"],
  ] as const)(
    "rejects invalid transition %s → %s",
    (currentStatus, targetStatus) => {
      expect(decide({ currentStatus, targetStatus })).toMatchObject({
        status: "denied",
        code: "invalid_transition",
      });
    }
  );

  it.each(["declined", "completed", "cancelled"] as const)(
    "does not reopen or mutate terminal %s bookings",
    currentStatus => {
      expect(decide({ currentStatus, targetStatus: "accepted" })).toMatchObject(
        { status: "denied", code: "terminal_state" }
      );
    }
  );

  it("rejects statusless, unknown, and unchanged requests", () => {
    expect(decide({ targetStatus: undefined })).toMatchObject({
      status: "denied",
      code: "missing_target_status",
    });
    expect(decide({ targetStatus: "unknown" })).toMatchObject({
      status: "denied",
      code: "invalid_target_status",
    });
    expect(decide({ currentStatus: "unknown" })).toMatchObject({
      status: "denied",
      code: "invalid_current_status",
    });
    expect(
      decide({ currentStatus: "accepted", targetStatus: "accepted" })
    ).toMatchObject({
      status: "denied",
      code: "status_unchanged",
    });
  });

  it("does not permit a note to mutate a non-completion transition", () => {
    expect(
      decide({ targetStatus: "accepted", note: "Unrelated note" })
    ).toMatchObject({ status: "denied", code: "note_not_allowed" });
  });
});
