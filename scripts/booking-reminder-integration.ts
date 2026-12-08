/**
 * Kaalaji booking reminder integration evidence. Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 *
 * This is an opt-in finite check against an already migrated managed demo database.
 * It creates only self-prefixed fictional family/senior/need/vendor/booking rows,
 * never scans or resets shared data, claims only its own job ids, never starts a
 * worker, and never contacts devices. All owned rows are removed in finally.
 */

import "dotenv/config";
import { randomBytes } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import {
  bookings,
  calls,
  families,
  jobs,
  needs,
  seniors,
  vendors,
} from "../drizzle/schema";
import { closeDb, getDb } from "../server/db";
import {
  bookingAppointmentVersion,
  bookingReminderJobId,
  bookingReminderSchedule,
  claimNextJob,
  enqueueDurableJob,
  processClaimedJob,
  type BookingReminderPhase,
} from "../server/domain/jobs";

const FIXTURE = "booking.demo";
const PREFIX = `booking-itest-${Date.now()}-${randomBytes(3).toString("hex")}`;
const now = new Date(Math.floor(Date.now() / 1000) * 1000);
const ownedFamilyIds = new Set<string>();
const ownedSeniorIds = new Set<string>();
const ownedNeedIds = new Set<string>();
const ownedVendorIds = new Set<string>();
const ownedBookingIds = new Set<string>();
const ownedJobIds = new Set<string>();
const ownedCallIds = new Set<string>();

function id(label: string): string {
  return `${PREFIX}-${label}`;
}

function assertCheck(condition: unknown, message: string): asserts condition {
  if (!condition)
    throw new Error(`booking integration check failed: ${message}`);
}

function istCalendarDate(date: Date): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(date)
      .flatMap(part =>
        part.type === "literal" ? [] : [[part.type, part.value]]
      )
  ) as Record<string, string>;
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function fixtureSlot(daysAhead: number): string {
  const date = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
  return `${istCalendarDate(date)} 10:00 am`;
}

async function createBookingCase(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  label: string,
  slot: string,
  consent: Record<string, boolean> = { calls: true, recordings: true }
): Promise<{ seniorId: string; needId: string; bookingId: string }> {
  const seniorId = id(`senior-${label}`);
  const needId = id(`need-${label}`);
  const bookingId = id(`booking-${label}`);
  ownedSeniorIds.add(seniorId);
  ownedNeedIds.add(needId);
  ownedBookingIds.add(bookingId);
  await db.insert(seniors).values({
    id: seniorId,
    familyId: id("family"),
    name: `Fictional booking fixture ${label}`,
    age: 79,
    area: "Fictional fixture area",
    language: "en",
    phoneCiphertext: null,
    callWindow: null,
    pausedUntil: null,
    consent,
    coordinatorId: null,
    addressCiphertext: null,
    healthNotesCiphertext: null,
    status: "active",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(needs).values({
    id: needId,
    seniorId,
    kind: "Fictional home visit",
    details: "Fictional integration fixture only.",
    status: "booked",
    createdAt: now,
  });
  await db.insert(bookings).values({
    id: bookingId,
    seniorId,
    needId,
    vendorId: id("vendor"),
    service: "Fictional home visit",
    slot,
    status: "accepted",
    price: "Fixture only",
    note: "Pay the provider directly.",
    createdAt: now,
    updatedAt: now,
  });
  return { seniorId, needId, bookingId };
}

async function enqueueReminderSet(
  bookingId: string,
  slot: string
): Promise<
  Array<{
    id: string;
    phase: BookingReminderPhase;
    runAt: Date;
    appointmentAt: Date;
  }>
> {
  const schedule = bookingReminderSchedule(slot, now);
  assertCheck(schedule, `slot ${slot} parses for fixture scheduling`);
  const rows: Array<{
    id: string;
    phase: BookingReminderPhase;
    runAt: Date;
    appointmentAt: Date;
  }> = [
    {
      id: bookingReminderJobId(bookingId, "day_before", schedule.appointmentAt),
      phase: "day_before",
      runAt: schedule.dayBeforeAt,
      appointmentAt: schedule.appointmentAt,
    },
    {
      id: bookingReminderJobId(bookingId, "morning", schedule.appointmentAt),
      phase: "morning",
      runAt: schedule.morningAt,
      appointmentAt: schedule.appointmentAt,
    },
  ];
  for (const row of rows) {
    const kind =
      row.phase === "day_before"
        ? "booking_reminder_day_before"
        : "booking_reminder_morning";
    const queued = await enqueueDurableJob(
      kind,
      {
        fixture: FIXTURE,
        integration: PREFIX,
        bookingId,
        phase: row.phase,
        appointmentAt: row.appointmentAt.toISOString(),
        appointmentVersion: bookingAppointmentVersion(row.appointmentAt),
      },
      row.runAt,
      row.id
    );
    assertCheck(queued === row.id, `${row.phase} enqueue returns owned id`);
    ownedJobIds.add(row.id);
  }
  return rows;
}

async function claimAndProcess(idToClaim: string, runAt: Date): Promise<void> {
  const claimed = await claimNextJob(
    new Date(runAt.getTime() + 1_000),
    idToClaim
  );
  assertCheck(
    claimed?.id === idToClaim,
    `exact claim succeeds for ${idToClaim}`
  );
  assertCheck(
    (await processClaimedJob(claimed)) === "done",
    `owned booking job ${idToClaim} completes`
  );
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL)
    throw new Error("DATABASE_URL is required; no database was contacted");
  if (process.env.BOOKING_INTEGRATION_CONFIRM !== "true") {
    throw new Error(
      "Refusing booking writes. Set BOOKING_INTEGRATION_CONFIRM=true for this finite fictional-fixture check."
    );
  }
  if (
    process.env.BOOKING_INTEGRATION_FIXTURE !== undefined &&
    process.env.BOOKING_INTEGRATION_FIXTURE !== FIXTURE
  ) {
    throw new Error(`BOOKING_INTEGRATION_FIXTURE must remain ${FIXTURE}`);
  }
  if (process.env.BOOKING_INTEGRATION_PUSH !== "testskip") {
    throw new Error(
      "Refusing to run without BOOKING_INTEGRATION_PUSH=testskip; this check must not contact devices."
    );
  }

  const db = await getDb();
  assertCheck(db, "managed database is available through getDb()");
  const familyId = id("family");
  ownedFamilyIds.add(familyId);
  ownedVendorIds.add(id("vendor"));
  let receipt: Record<string, unknown> | null = null;

  try {
    await db.insert(families).values({
      id: familyId,
      name: "Fictional booking reminder integration family",
      coordinatorId: null,
      plan: "demo",
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(vendors).values({
      id: id("vendor"),
      name: "Fictional verified booking vendor",
      kind: "home_visit",
      areas: ["Fictional fixture area"],
      verified: true,
      price: "Fixture only",
      createdAt: now,
      updatedAt: now,
    });

    const validSlotA = fixtureSlot(5);
    const validSlotB = fixtureSlot(7);
    const valid = await createBookingCase(db, "valid", validSlotA);
    const oldJobs = await enqueueReminderSet(valid.bookingId, validSlotA);
    const rowsAfterFirstEnqueue = await db
      .select({ id: jobs.id, status: jobs.status })
      .from(jobs)
      .where(
        inArray(
          jobs.id,
          oldJobs.map(row => row.id)
        )
      );
    assertCheck(
      rowsAfterFirstEnqueue.length === 2 &&
        rowsAfterFirstEnqueue.every(row => row.status === "queued"),
      "day-before and morning jobs are pending after enqueue"
    );

    await db
      .update(bookings)
      .set({ slot: validSlotB })
      .where(eq(bookings.id, valid.bookingId));
    const newJobs = await enqueueReminderSet(valid.bookingId, validSlotB);
    await enqueueReminderSet(valid.bookingId, validSlotB);
    const dedupeRows = await db
      .select({ id: jobs.id })
      .from(jobs)
      .where(
        inArray(
          jobs.id,
          newJobs.map(row => row.id)
        )
      );
    assertCheck(
      dedupeRows.length === 2,
      "repeated enqueue of the same appointment version creates two logical phase rows"
    );
    assertCheck(
      oldJobs.every(oldJob => !newJobs.some(newJob => newJob.id === oldJob.id)),
      "rescheduled appointment receives distinct phase job ids"
    );

    for (const row of oldJobs) await claimAndProcess(row.id, row.runAt);
    const callsAfterStaleJobs = await db
      .select({ id: calls.id })
      .from(calls)
      .where(eq(calls.seniorId, valid.seniorId));
    assertCheck(
      callsAfterStaleJobs.length === 0,
      "stale pre-reschedule jobs do not create simulator call rows"
    );
    for (const row of newJobs) await claimAndProcess(row.id, row.runAt);
    const validCalls = await db
      .select({ id: calls.id, status: calls.status })
      .from(calls)
      .where(eq(calls.seniorId, valid.seniorId));
    for (const row of validCalls) ownedCallIds.add(row.id);
    assertCheck(
      validCalls.length === 2 &&
        validCalls.every(row => row.status === "simulator_pending"),
      "day-before and morning processing creates only simulator-pending call rows"
    );

    const paused = await createBookingCase(db, "paused", fixtureSlot(9));
    const pausedJobs = await enqueueReminderSet(
      paused.bookingId,
      fixtureSlot(9)
    );
    await db
      .update(seniors)
      .set({ pausedUntil: new Date(now.getTime() + 48 * 60 * 60 * 1_000) })
      .where(eq(seniors.id, paused.seniorId));
    await claimAndProcess(pausedJobs[0].id, pausedJobs[0].runAt);
    assertCheck(
      (
        await db
          .select({ id: calls.id })
          .from(calls)
          .where(eq(calls.seniorId, paused.seniorId))
      ).length === 0,
      "pause after enqueue suppresses the reminder call row"
    );

    const withdrawn = await createBookingCase(db, "withdrawn", fixtureSlot(10));
    const withdrawnJobs = await enqueueReminderSet(
      withdrawn.bookingId,
      fixtureSlot(10)
    );
    await db
      .update(seniors)
      .set({ consent: { calls: false, recordings: true } })
      .where(eq(seniors.id, withdrawn.seniorId));
    await claimAndProcess(withdrawnJobs[0].id, withdrawnJobs[0].runAt);
    assertCheck(
      (
        await db
          .select({ id: calls.id })
          .from(calls)
          .where(eq(calls.seniorId, withdrawn.seniorId))
      ).length === 0,
      "withdrawn call consent after enqueue suppresses the reminder call row"
    );

    const cancelled = await createBookingCase(db, "cancelled", fixtureSlot(11));
    const cancelledJobs = await enqueueReminderSet(
      cancelled.bookingId,
      fixtureSlot(11)
    );
    await db
      .update(bookings)
      .set({ status: "cancelled" })
      .where(eq(bookings.id, cancelled.bookingId));
    await claimAndProcess(cancelledJobs[0].id, cancelledJobs[0].runAt);
    assertCheck(
      (
        await db
          .select({ id: calls.id })
          .from(calls)
          .where(eq(calls.seniorId, cancelled.seniorId))
      ).length === 0,
      "cancellation after enqueue suppresses the reminder call row"
    );

    const ownedCallRows = await db
      .select({ id: calls.id, status: calls.status })
      .from(calls)
      .where(inArray(calls.id, [...ownedCallIds]));
    assertCheck(
      ownedCallRows.every(row => row.status === "simulator_pending"),
      "no owned booking reminder performed an actual call"
    );
    receipt = {
      ok: true,
      fixture: FIXTURE,
      prefix: PREFIX,
      checks: [
        "day-before and morning rows pending after exact enqueue",
        "same appointment-version enqueue deduplicates by stable ids",
        "reschedule gets distinct ids and stale jobs are no-ops",
        "valid processing creates two simulator-pending call rows",
        "pause after enqueue suppresses processing",
        "withdrawn call consent after enqueue suppresses processing",
        "cancelled booking after enqueue suppresses processing",
        "no actual calls or device sends",
      ],
      ownedCallRows,
      push: "testskip",
      cleanup: "owned fixture rows deleted in finally",
    };
  } finally {
    if (ownedCallIds.size > 0)
      await db.delete(calls).where(inArray(calls.id, [...ownedCallIds]));
    if (ownedJobIds.size > 0)
      await db.delete(jobs).where(inArray(jobs.id, [...ownedJobIds]));
    if (ownedBookingIds.size > 0)
      await db
        .delete(bookings)
        .where(inArray(bookings.id, [...ownedBookingIds]));
    if (ownedNeedIds.size > 0)
      await db.delete(needs).where(inArray(needs.id, [...ownedNeedIds]));
    if (ownedSeniorIds.size > 0)
      await db.delete(seniors).where(inArray(seniors.id, [...ownedSeniorIds]));
    if (ownedVendorIds.size > 0)
      await db.delete(vendors).where(inArray(vendors.id, [...ownedVendorIds]));
    if (ownedFamilyIds.size > 0)
      await db
        .delete(families)
        .where(inArray(families.id, [...ownedFamilyIds]));
  }

  if (receipt) console.log(JSON.stringify(receipt, null, 2));
}

main()
  .catch(error => {
    console.error(
      error instanceof Error ? error.message : "Booking integration failed"
    );
    const cause = (error as { cause?: { code?: string; sqlMessage?: string } })
      .cause;
    if (cause)
      console.error(
        JSON.stringify({ code: cause.code, message: cause.sqlMessage })
      );
    process.exitCode = 1;
  })
  .finally(() => closeDb());
