/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

export type BookingLifecycleStatus =
  | "requested"
  | "accepted"
  | "declined"
  | "completed"
  | "cancelled";

export type BookingLifecycleActor =
  | { role: "vendor"; vendorId: string | null | undefined }
  | {
      role: "coordinator" | "coordinator_lead";
      inCareScope: boolean;
    }
  | { role: "family_admin" | "family_member" | "platform_admin" };

export type BookingLifecycleDenialCode =
  | "missing_target_status"
  | "unauthorized_role"
  | "booking_not_owned"
  | "outside_care_scope"
  | "invalid_current_status"
  | "invalid_target_status"
  | "cancellation_not_supported"
  | "terminal_state"
  | "status_unchanged"
  | "invalid_transition"
  | "completion_note_required"
  | "provider_note_required"
  | "note_not_allowed";

export type BookingLifecycleDecision =
  | {
      status: "allowed";
      code: "transition_allowed";
      reason: string;
      targetStatus: BookingLifecycleStatus;
    }
  | {
      status: "denied";
      code: BookingLifecycleDenialCode;
      reason: string;
    };

export interface BookingLifecycleInput {
  actor: BookingLifecycleActor;
  bookingVendorId: string;
  currentStatus: string;
  targetStatus?: string;
  /** A completion note, when supplied. It is never copied into a decision/reason. */
  note?: string | null;
  /** True only when a coordinator is acting on a note known to have come from the vendor. */
  providerSuppliedNote?: boolean;
}

const bookingStatuses = new Set<BookingLifecycleStatus>([
  "requested",
  "accepted",
  "declined",
  "completed",
  "cancelled",
]);
const terminalStatuses = new Set<BookingLifecycleStatus>([
  "declined",
  "completed",
  "cancelled",
]);

function isBookingStatus(value: string): value is BookingLifecycleStatus {
  return bookingStatuses.has(value as BookingLifecycleStatus);
}

function deny(
  code: BookingLifecycleDenialCode,
  reason: string
): BookingLifecycleDecision {
  return { status: "denied", code, reason };
}

/**
 * Pure booking status policy. Callers must first load the booking and establish
 * its tenant/senior scope; this function independently enforces actor scope and
 * vendor ownership, and returns only static, non-PHI explanations.
 */
export function decideBookingLifecycleTransition(
  input: BookingLifecycleInput
): BookingLifecycleDecision {
  if (!input.targetStatus) {
    return deny(
      "missing_target_status",
      "A booking status transition is required."
    );
  }

  const { actor } = input;
  if (actor.role === "vendor") {
    if (!actor.vendorId || actor.vendorId !== input.bookingVendorId) {
      return deny("booking_not_owned", "The vendor does not own this booking.");
    }
  } else if (
    actor.role === "coordinator" ||
    actor.role === "coordinator_lead"
  ) {
    if (!actor.inCareScope) {
      return deny(
        "outside_care_scope",
        "The booking is outside your care scope."
      );
    }
  } else {
    return deny("unauthorized_role", "This role cannot change booking status.");
  }

  if (!isBookingStatus(input.currentStatus)) {
    return deny(
      "invalid_current_status",
      "The booking has an unknown current status."
    );
  }
  if (!isBookingStatus(input.targetStatus)) {
    return deny(
      "invalid_target_status",
      "The requested booking status is invalid."
    );
  }

  const currentStatus = input.currentStatus;
  const targetStatus = input.targetStatus;

  if (targetStatus === "cancelled") {
    return deny(
      "cancellation_not_supported",
      "Booking cancellation is not supported by this lifecycle policy."
    );
  }
  if (terminalStatuses.has(currentStatus)) {
    return deny(
      "terminal_state",
      "A terminal booking cannot be reopened or changed."
    );
  }
  if (currentStatus === targetStatus) {
    return deny("status_unchanged", "The booking already has that status.");
  }

  if (targetStatus === "completed") {
    if (currentStatus !== "accepted") {
      return deny(
        "invalid_transition",
        "Only an accepted booking can be completed."
      );
    }
    if (typeof input.note !== "string" || input.note.trim().length === 0) {
      return deny(
        "completion_note_required",
        "Completion requires a non-empty visit note."
      );
    }
    if (actor.role !== "vendor" && input.providerSuppliedNote !== true) {
      return deny(
        "provider_note_required",
        "A coordinator may record completion only with a vendor-supplied note."
      );
    }
    return {
      status: "allowed",
      code: "transition_allowed",
      reason:
        "An accepted booking may be completed with a vendor-supplied note.",
      targetStatus,
    };
  }

  if (input.note !== undefined && input.note !== null) {
    return deny(
      "note_not_allowed",
      "A visit note may only accompany a valid completion."
    );
  }

  if (
    currentStatus === "requested" &&
    (targetStatus === "accepted" || targetStatus === "declined")
  ) {
    return {
      status: "allowed",
      code: "transition_allowed",
      reason: "A requested booking may be accepted or declined.",
      targetStatus,
    };
  }

  return deny(
    "invalid_transition",
    "The requested booking status transition is not allowed."
  );
}
