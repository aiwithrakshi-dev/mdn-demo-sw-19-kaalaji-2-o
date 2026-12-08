/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import {
  BOOKING_DAY_BEFORE_HOUR,
  BOOKING_MORNING_HOUR,
  bookingAppointmentVersion,
  bookingReminderJobId,
  bookingReminderSchedule,
  isBookingReminderDispatchable,
  parseBookingSlotDate,
  stableJobId,
} from "./jobs";

const now = new Date("2026-12-04T03:00:00.000Z");
const consent = { calls: true, recordings: true };

const senior = {
  status: "active",
  pausedUntil: null,
  consent,
} as const;

const acceptedBooking = { status: "accepted" } as const;
const verifiedVendor = { verified: true } as const;

describe("booking reminder scheduling", () => {
  it("parses the existing Tomorrow slot in IST and rejects unknown dates", () => {
    expect(parseBookingSlotDate("Tomorrow, 8:30 am", now)?.toISOString()).toBe(
      "2026-12-05T03:00:00.000Z"
    );
    expect(parseBookingSlotDate("An upcoming visit", now)).toBeNull();
  });

  it("creates day-before and morning boundaries in the booking timezone", () => {
    const schedule = bookingReminderSchedule("Tomorrow, 8:30 am", now);
    expect(schedule).not.toBeNull();
    expect(schedule?.appointmentAt.toISOString()).toBe(
      "2026-12-05T03:00:00.000Z"
    );
    expect(schedule?.dayBeforeAt.toISOString()).toBe(
      "2026-12-04T03:30:00.000Z"
    );
    expect(schedule?.morningAt.toISOString()).toBe("2026-12-05T01:30:00.000Z");
    expect(BOOKING_DAY_BEFORE_HOUR).toBe(9);
    expect(BOOKING_MORNING_HOUR).toBe(7);
    expect(
      new Date(schedule!.dayBeforeAt.getTime() - 1) < schedule!.dayBeforeAt
    ).toBe(true);
    expect(schedule!.morningAt <= new Date("2026-12-05T01:30:00.000Z")).toBe(
      true
    );
  });

  it("uses the next matching weekday and keeps reminder IDs idempotent by phase", () => {
    const schedule = bookingReminderSchedule("Friday, 5:00 pm", now);
    expect(schedule?.appointmentAt.toISOString()).toBe(
      "2026-12-11T11:30:00.000Z"
    );
    const dayBefore = stableJobId(
      "booking-reminder",
      "booking-test",
      "day_before"
    );
    const repeated = stableJobId(
      "booking-reminder",
      "booking-test",
      "day_before"
    );
    const morning = stableJobId("booking-reminder", "booking-test", "morning");
    expect(repeated).toBe(dayBefore);
    expect(morning).not.toBe(dayBefore);
    expect(dayBefore.length).toBeLessThanOrEqual(64);
  });

  it("versions reminder ids by appointment so a reschedule cannot reuse old jobs", () => {
    const first = bookingReminderSchedule("2026-12-05 8:30 am", now)!;
    const second = bookingReminderSchedule("2026-12-06 8:30 am", now)!;
    expect(bookingAppointmentVersion(first.appointmentAt)).not.toBe(
      bookingAppointmentVersion(second.appointmentAt)
    );
    expect(
      bookingReminderJobId("booking-test", "day_before", first.appointmentAt)
    ).not.toBe(
      bookingReminderJobId("booking-test", "day_before", second.appointmentAt)
    );
    expect(
      bookingReminderJobId("booking-test", "day_before", first.appointmentAt)
    ).toBe(
      bookingReminderJobId("booking-test", "day_before", first.appointmentAt)
    );
  });
});

describe("booking reminder dispatch gates", () => {
  it("requires accepted status, a verified vendor, current call consent, and active unpaused senior", () => {
    expect(
      isBookingReminderDispatchable(
        acceptedBooking,
        verifiedVendor,
        senior,
        now
      )
    ).toBe(true);
    expect(
      isBookingReminderDispatchable(
        { status: "requested" },
        verifiedVendor,
        senior,
        now
      )
    ).toBe(false);
    expect(
      isBookingReminderDispatchable(
        acceptedBooking,
        { verified: false },
        senior,
        now
      )
    ).toBe(false);
    expect(
      isBookingReminderDispatchable(
        acceptedBooking,
        verifiedVendor,
        { ...senior, consent: { calls: false, recordings: true } },
        now
      )
    ).toBe(false);
    expect(
      isBookingReminderDispatchable(
        acceptedBooking,
        verifiedVendor,
        { ...senior, pausedUntil: new Date("2026-12-04T04:00:00.000Z") },
        now
      )
    ).toBe(false);
  });

  it("honors cancellation or decline after a job was seeded", () => {
    expect(
      isBookingReminderDispatchable(
        { status: "cancelled" },
        verifiedVendor,
        senior,
        now
      )
    ).toBe(false);
    expect(
      isBookingReminderDispatchable(
        { status: "declined" },
        verifiedVendor,
        senior,
        now
      )
    ).toBe(false);
  });
});
