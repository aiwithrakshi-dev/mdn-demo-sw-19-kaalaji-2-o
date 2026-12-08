/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { sendPushToSubscription } from "../push";
import type { PushPayload, PushProviderSender } from "../push";
/**
 * Kaalaji jobs domain. Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 *
 * Durable queue implementation owned by this module only. The existing `jobs` table
 * is the source of truth; no in-memory queue is used. In-app notifications and
 * per-subscription Web Push outcomes are durable. Provider acceptance is not
 * device delivery; SMS and WhatsApp channels remain simulated.
 */

import { createHash } from "node:crypto";
import cron, { type ScheduledTask } from "node-cron";
import pino from "pino";
import { and, asc, eq, inArray, isNull, lte, or, sql } from "drizzle-orm";
import {
  alerts,
  bookings,
  checkins,
  calls,
  doses,
  families,
  jobs,
  medicines,
  messages,
  notifications,
  reports,
  seniors,
  users,
  vendors,
} from "../../drizzle/schema";
import { pushSubscriptions } from "../../drizzle/push-schema";
import type {
  Alert,
  Booking,
  Medicine,
  Senior,
  Vendor,
} from "../../drizzle/schema";
import {
  classifyPushFailure,
  isTerminalPushDelivery,
  readPushDeliveryEvidence,
  recordPushDeliveryOutcome,
} from "../push-delivery";
import {
  enqueueMemberReportCandidates,
  generateMemberReportForRecipient,
} from "../member-reports";
import { getDb } from "../db";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });

export const STALE_LOCK_MS = 2 * 60 * 1000;
export const MAX_ATTEMPTS = 3;
export const RETRY_DELAY_MS = 15 * 60 * 1000;
export const WORKER_INTERVAL_MS = 10_000;

export type JobKind =
  | "escalation_initial"
  | "escalation_stage2"
  | "escalation_stage3"
  | "medicine_reminder"
  | "medicine_refill"
  | "critical_dose_alert"
  | "call_attempt"
  | "booking_reminder_day_before"
  | "booking_reminder_morning"
  | "push_delivery"
  | "weekly_report_member"
  | "weekly_report";

export type JobPayload = Record<string, unknown>;
export type AlertStep = NonNullable<Alert["steps"]>[number];

export interface ClaimedJob {
  id: string;
  kind: string;
  payload: JobPayload;
  status: string;
  attempts: number;
  lockedAt: Date | null;
  runAt: Date;
  createdAt: Date;
}

export interface WorkerOptions {
  intervalMs?: number;
  concurrency?: number;
}

const CLOSED_ALERT_STATUSES = new Set(["acknowledged", "resolved", "closed"]);
const MEMBER_ROLES = new Set(["family_admin", "family_member"]);
const COORDINATOR_ROLES = new Set(["coordinator", "coordinator_lead"]);
const BOOKING_TIME_ZONE = "Asia/Kolkata";
type EscalationRecipient = {
  id: number;
  role: string;
  appRole: string;
  openId: string;
};

export function initialEscalationRecipientIds(
  recipients: readonly EscalationRecipient[],
  assignedCoordinatorOpenId: string | null
): number[] {
  const familyAdmins = recipients.filter(
    user => user.appRole === "family_admin"
  );
  const assignedCoordinators = recipients.filter(
    user =>
      assignedCoordinatorOpenId !== null &&
      user.openId === assignedCoordinatorOpenId &&
      (COORDINATOR_ROLES.has(user.appRole) || COORDINATOR_ROLES.has(user.role))
  );
  return [
    ...new Set([...familyAdmins, ...assignedCoordinators].map(user => user.id)),
  ];
}

export function delayedEscalationRecipientIds(
  recipients: readonly EscalationRecipient[]
): number[] {
  const nextMember =
    recipients.find(user => user.appRole === "family_member") ??
    recipients.find(user => user.appRole === "family_admin");
  const lead = recipients.find(
    user =>
      user.appRole === "coordinator_lead" || user.role === "coordinator_lead"
  );
  return [
    ...new Set(
      [nextMember?.id, lead?.id].filter(
        (id): id is number => typeof id === "number"
      )
    ),
  ];
}

export const BOOKING_DAY_BEFORE_HOUR = 9;
export const BOOKING_MORNING_HOUR = 7;

export type BookingReminderPhase = "day_before" | "morning";

export interface BookingReminderSchedule {
  appointmentAt: Date;
  dayBeforeAt: Date;
  morningAt: Date;
}

/** The appointment instant is the deterministic version of a booking slot. */
export function bookingAppointmentVersion(appointmentAt: Date): string {
  return appointmentAt.toISOString();
}

/** Include the appointment version so a rescheduled booking gets new job ids. */
export function bookingReminderJobId(
  bookingId: string,
  phase: BookingReminderPhase,
  appointmentAt: Date
): string {
  return stableJobId(
    "booking-reminder",
    bookingId,
    phase,
    bookingAppointmentVersion(appointmentAt)
  );
}

/** A stable, bounded id makes enqueue safe to repeat after a request retry. */
export function stableJobId(
  kind: string,
  ...parts: Array<string | number>
): string {
  const source = `${kind}:${parts.join(":")}`;
  if (source.length <= 64) return source;
  return `${kind.slice(0, 16)}-${createHash("sha256").update(source).digest("hex").slice(0, 47)}`;
}

export function pushDeliveryJobId(
  notificationId: string,
  subscriptionId: string
): string {
  return stableJobId("push-delivery", notificationId, subscriptionId);
}

/** One durable job per owned subscription; no endpoint or key material is copied. */
export function pushDeliveryJobRows(
  notificationId: string,
  userId: number,
  subscriptionIds: readonly string[],
  pushPayload: PushPayload,
  runAt = new Date()
): Array<typeof jobs.$inferInsert> {
  const uniqueSubscriptionIds = [...new Set(subscriptionIds)];
  return uniqueSubscriptionIds.map(subscriptionId => ({
    id: pushDeliveryJobId(notificationId, subscriptionId),
    kind: "push_delivery",
    payload: {
      notificationId,
      userId,
      subscriptionId,
      pushPayload,
      delivery: { state: "pending", attempts: [] },
    },
    status: "queued",
    attempts: 0,
    lockedAt: null,
    runAt,
    createdAt: runAt,
  }));
}

/** Retry delays are deterministic and capped by the queue's three attempts. */
export function backoffDelayMs(
  attempt: number,
  baseMs = RETRY_DELAY_MS
): number {
  const boundedAttempt = Math.max(1, Math.min(attempt, MAX_ATTEMPTS - 1));
  return baseMs * boundedAttempt;
}

export function retryRunAt(now: Date, attempt: number): Date {
  return new Date(now.getTime() + backoffDelayMs(attempt));
}

export function shouldRetry(attempts: number): boolean {
  return attempts < MAX_ATTEMPTS;
}

export function isJobClaimable(
  job: Pick<ClaimedJob, "status" | "runAt" | "lockedAt">,
  now: Date,
  staleLockMs = STALE_LOCK_MS
): boolean {
  if (job.runAt > now) return false;
  if (job.status === "queued" || job.status === "retry") return true;
  return (
    job.status === "running" &&
    (!job.lockedAt || job.lockedAt.getTime() <= now.getTime() - staleLockMs)
  );
}

export function isAlertClosed(status: string): boolean {
  return CLOSED_ALERT_STATUSES.has(status.toLowerCase());
}

function localParts(date: Date, timeZone: string): Record<string, number> {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  return Object.fromEntries(
    formatter.formatToParts(date).flatMap(part => {
      if (part.type === "literal") return [];
      return [[part.type, Number(part.value)]];
    })
  ) as Record<string, number>;
}

export function localWeekKey(date: Date, timeZone: string): string {
  const parts = localParts(date, timeZone);
  const day = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day)
  ).getUTCDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day + mondayOffset)
  );
  return monday.toISOString().slice(0, 10);
}

/** Calendar date in the requested timezone; unlike localWeekKey this changes daily. */
export function localDateKey(date: Date, timeZone: string): string {
  const parts = localParts(date, timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function isSundayAtSevenPm(date: Date, timeZone: string): boolean {
  const parts = localParts(date, timeZone);
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(date);
  return weekday === "Sun" && parts.hour === 19 && parts.minute === 0;
}

export function isWithinCallWindow(
  date: Date,
  timeZone: string,
  window: { start: string; end: string }
): boolean {
  const parts = localParts(date, timeZone);
  const current = parts.hour * 60 + parts.minute;
  const start = parseClock(window.start);
  const end = parseClock(window.end);
  if (start === null || end === null) return false;
  return start <= end
    ? current >= start && current <= end
    : current >= start || current <= end;
}

export function parseClock(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour >= 0 && hour < 24 && minute >= 0 && minute < 60
    ? hour * 60 + minute
    : null;
}

/** Medicine schedules use one strict 24-hour HH:mm validator at every API boundary. */
export function isValidMedicineTime(value: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isCallConsentRecorded(
  senior: Pick<Senior, "consent">
): boolean {
  const consent = senior.consent ?? {};
  return consent.calls === true && consent.recordings === true;
}

export function isPaused(
  senior: Pick<Senior, "pausedUntil" | "status">,
  now: Date
): boolean {
  return (
    senior.status !== "active" ||
    Boolean(senior.pausedUntil && senior.pausedUntil > now)
  );
}

export const SCHEDULE_CATCHUP_WINDOW_MS = 15 * 60 * 1000;
export const SCHEDULE_TIME_ZONE = "Asia/Kolkata";

export interface ScheduledMinuteOccurrence {
  slot: string;
  dateKey: string;
  scheduledAt: Date;
}

function scheduledAtForDate(
  slot: string,
  dateKey: string,
  timeZone: string
): Date | null {
  const clock = parseClock(slot);
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (clock === null || !date) return null;
  const year = Number(date[1]);
  const month = Number(date[2]);
  const day = Number(date[3]);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() + 1 !== month ||
    calendarDate.getUTCDate() !== day
  )
    return null;
  const scheduledAt = datePartsAtLocalMidnight(
    year,
    month,
    day,
    timeZone,
    Math.floor(clock / 60),
    clock % 60
  );
  const observed = localParts(scheduledAt, timeZone);
  return observed.year === year &&
    observed.month === month &&
    observed.day === day &&
    observed.hour === Math.floor(clock / 60) &&
    observed.minute === clock % 60 &&
    observed.second === 0
    ? scheduledAt
    : null;
}

/** The payload's instant must be the exact local date/slot occurrence, not an enqueue timestamp. */
export function scheduledMinuteOccurrence(
  slot: string,
  dateKey: string,
  scheduledAt: string,
  timeZone = SCHEDULE_TIME_ZONE
): ScheduledMinuteOccurrence | null {
  const expectedAt = scheduledAtForDate(slot, dateKey, timeZone);
  if (!expectedAt) return null;
  const parsedAt = new Date(scheduledAt);
  if (
    !Number.isFinite(parsedAt.getTime()) ||
    parsedAt.toISOString() !== scheduledAt ||
    parsedAt.getTime() !== expectedAt.getTime()
  )
    return null;
  return { slot, dateKey, scheduledAt: expectedAt };
}

/** Return the intended occurrence within the catch-up window, including an IST midnight crossing. */
export function intendedMinuteOccurrence(
  slot: string,
  now: Date,
  timeZone = SCHEDULE_TIME_ZONE
): ScheduledMinuteOccurrence | null {
  if (!Number.isFinite(now.getTime())) return null;
  const candidateDates = new Set([
    localDateKey(now, timeZone),
    localDateKey(
      new Date(now.getTime() - SCHEDULE_CATCHUP_WINDOW_MS),
      timeZone
    ),
  ]);
  for (const dateKey of candidateDates) {
    const scheduledAt = scheduledAtForDate(slot, dateKey, timeZone);
    if (!scheduledAt) continue;
    const occurrence = { slot, dateKey, scheduledAt };
    if (isWithinOccurrenceCatchupWindow(occurrence, now)) return occurrence;
  }
  return null;
}

export function isWithinOccurrenceCatchupWindow(
  occurrence: ScheduledMinuteOccurrence,
  now: Date
): boolean {
  const ageMs = now.getTime() - occurrence.scheduledAt.getTime();
  return ageMs >= 0 && ageMs <= SCHEDULE_CATCHUP_WINDOW_MS;
}

/** Both schedule enqueue and first call dispatch use this current-consent/window gate. */
export function isSeniorCallOccurrenceEligible(
  senior: Pick<Senior, "consent" | "pausedUntil" | "status" | "callWindow">,
  occurrence: ScheduledMinuteOccurrence | null,
  now: Date,
  timeZone = SCHEDULE_TIME_ZONE
): boolean {
  return Boolean(
    occurrence &&
      senior.callWindow &&
      occurrence.slot === senior.callWindow.start &&
      !isPaused(senior, now) &&
      isCallConsentRecorded(senior) &&
      isWithinCallWindow(now, timeZone, senior.callWindow) &&
      isWithinOccurrenceCatchupWindow(occurrence, now)
  );
}

/** Verify a freshly loaded medicine still owns and schedules this bounded occurrence. */
export function isMedicineReminderDispatchable(
  medicine: Pick<Medicine, "id" | "seniorId" | "times"> | null,
  expected: {
    medicineId: string;
    seniorId: string;
    slot: string;
    dateKey: string;
    scheduledAt: string;
  },
  now: Date
): boolean {
  if (
    !medicine ||
    medicine.id !== expected.medicineId ||
    medicine.seniorId !== expected.seniorId ||
    !isValidMedicineTime(expected.slot) ||
    !medicine.times.includes(expected.slot)
  )
    return false;
  const occurrence = scheduledMinuteOccurrence(
    expected.slot,
    expected.dateKey,
    expected.scheduledAt
  );
  return Boolean(
    occurrence && isWithinOccurrenceCatchupWindow(occurrence, now)
  );
}

function datePartsAtLocalMidnight(
  year: number,
  month: number,
  day: number,
  timeZone: string,
  hour: number,
  minute: number
): Date {
  const wanted = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const observed = localParts(new Date(wanted), timeZone);
  const observedAsUtc = Date.UTC(
    observed.year,
    observed.month - 1,
    observed.day,
    observed.hour,
    observed.minute,
    observed.second
  );
  return new Date(wanted - (observedAsUtc - wanted));
}

function localCalendarDate(
  date: Date,
  dayOffset: number,
  timeZone: string
): { year: number; month: number; day: number } {
  const parts = localParts(date, timeZone);
  const shifted = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day + dayOffset)
  );
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

function parseBookingClock(slot: string): { hour: number; minute: number } {
  const amPm = /\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)\b/i.exec(slot);
  if (amPm) {
    let hour = Number(amPm[1]);
    const minute = Number(amPm[2] ?? 0);
    const meridiem = amPm[3].toLowerCase().replace(/\./g, "");
    if (hour < 1 || hour > 12 || minute > 59) return { hour: -1, minute: -1 };
    if (meridiem === "pm" && hour !== 12) hour += 12;
    if (meridiem === "am" && hour === 12) hour = 0;
    return { hour, minute };
  }
  const twentyFourHour = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(slot);
  if (twentyFourHour)
    return {
      hour: Number(twentyFourHour[1]),
      minute: Number(twentyFourHour[2]),
    };
  return { hour: 9, minute: 0 };
}

/** Parse an existing human-readable slot without inventing a date for unknown text. */
export function parseBookingSlotDate(
  slot: string,
  now: Date,
  timeZone = BOOKING_TIME_ZONE
): Date | null {
  const normalized = slot.trim();
  if (!normalized) return null;
  const clock = parseBookingClock(normalized);
  if (clock.hour < 0) return null;
  let date: { year: number; month: number; day: number } | null = null;
  const iso = /(20\d{2})[-/](\d{1,2})[-/](\d{1,2})/.exec(normalized);
  if (iso) {
    date = { year: Number(iso[1]), month: Number(iso[2]), day: Number(iso[3]) };
  } else if (/\btomorrow\b/i.test(normalized)) {
    date = localCalendarDate(now, 1, timeZone);
  } else {
    const weekdays = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ];
    const weekday = weekdays.findIndex(name =>
      new RegExp(`\\b${name}\\b`, "i").test(normalized)
    );
    if (weekday >= 0) {
      const current = localParts(now, timeZone);
      const currentDay = new Date(
        Date.UTC(current.year, current.month - 1, current.day)
      ).getUTCDay();
      const delta = (weekday - currentDay + 7) % 7 || 7;
      date = localCalendarDate(now, delta, timeZone);
    }
  }
  if (
    !date ||
    date.month < 1 ||
    date.month > 12 ||
    date.day < 1 ||
    date.day > 31
  )
    return null;
  const result = datePartsAtLocalMidnight(
    date.year,
    date.month,
    date.day,
    timeZone,
    clock.hour,
    clock.minute
  );
  const actual = localParts(result, timeZone);
  return actual.year === date.year &&
    actual.month === date.month &&
    actual.day === date.day &&
    actual.hour === clock.hour &&
    actual.minute === clock.minute
    ? result
    : null;
}

export function bookingReminderSchedule(
  slot: string,
  now: Date,
  timeZone = BOOKING_TIME_ZONE
): BookingReminderSchedule | null {
  const appointmentAt = parseBookingSlotDate(slot, now, timeZone);
  if (!appointmentAt) return null;
  const appointment = localParts(appointmentAt, timeZone);
  const dayBefore = localCalendarDate(appointmentAt, -1, timeZone);
  return {
    appointmentAt,
    dayBeforeAt: datePartsAtLocalMidnight(
      dayBefore.year,
      dayBefore.month,
      dayBefore.day,
      timeZone,
      BOOKING_DAY_BEFORE_HOUR,
      0
    ),
    morningAt: datePartsAtLocalMidnight(
      appointment.year,
      appointment.month,
      appointment.day,
      timeZone,
      BOOKING_MORNING_HOUR,
      0
    ),
  };
}

export function isBookingReminderDispatchable(
  booking: Pick<Booking, "status">,
  vendor: Pick<Vendor, "verified">,
  senior: Pick<Senior, "consent" | "pausedUntil" | "status">,
  now: Date
): boolean {
  return (
    booking.status === "accepted" &&
    vendor.verified &&
    senior.status === "active" &&
    isCallConsentRecorded(senior) &&
    !isPaused(senior, now)
  );
}

export function isMedicineInScope(
  medicineId: string,
  scopedMedicineIds: readonly string[]
): boolean {
  return scopedMedicineIds.includes(medicineId);
}

export function isDuplicateKey(error: unknown): boolean {
  let candidate = error as {
    code?: unknown;
    errno?: unknown;
    cause?: unknown;
  } | null;
  for (let depth = 0; candidate && depth < 5; depth++) {
    if (candidate.code === "ER_DUP_ENTRY" || candidate.errno === 1062)
      return true;
    candidate = candidate.cause as typeof candidate;
  }
  return false;
}

function isMissingDatabaseError(error: unknown): boolean {
  let candidate = error as { code?: unknown; cause?: unknown } | null;
  for (let depth = 0; candidate && depth < 5; depth++) {
    if (candidate.code === "ER_NO_SUCH_TABLE") return true;
    candidate = candidate.cause as typeof candidate;
  }
  return false;
}

async function insertIfAbsent(
  db: Awaited<ReturnType<typeof getDb>>,
  value: typeof jobs.$inferInsert
): Promise<boolean> {
  if (!db) return false;
  try {
    await db.insert(jobs).values(value);
    return true;
  } catch (error) {
    if (isDuplicateKey(error)) return false;
    throw error;
  }
}

/** Public for route handlers that need to enqueue other supported job kinds. */
export async function enqueueDurableJob(
  kind: JobKind,
  payload: JobPayload,
  runAt = new Date(),
  id = stableJobId(kind, JSON.stringify(payload))
): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;
  const inserted = await insertIfAbsent(db, {
    id,
    kind,
    payload,
    status: "queued",
    attempts: 0,
    lockedAt: null,
    runAt,
  });
  void inserted;
  return id;
}

export async function enqueueEscalation(
  alertId: string,
  now = new Date()
): Promise<string[]> {
  const db = await getDb();
  if (!db) return [];
  const alert = (
    await db
      .select({ id: alerts.id, createdAt: alerts.createdAt })
      .from(alerts)
      .where(eq(alerts.id, alertId))
      .limit(1)
  )[0];
  if (!alert) return [];
  const rows = escalationJobRows(alertId, alert.createdAt, now);
  await db.transaction(async tx => {
    for (const row of rows) {
      await tx
        .insert(jobs)
        .values(row)
        .onDuplicateKeyUpdate({ set: { id: sql`${jobs.id}` } });
    }
  });
  return rows.map(row => row.id);
}

/** Pure plan used by the call's transaction: no partial alert/job-chain commit. */
export function escalationJobRows(
  alertId: string,
  createdAt: Date,
  enqueueAt = createdAt
): Array<typeof jobs.$inferInsert> {
  return (
    [
      ["escalation_initial", 0],
      ["escalation_stage2", 5],
      ["escalation_stage3", 10],
    ] as const
  ).map(([kind, minutes]) => ({
    id: stableJobId(kind, alertId),
    kind,
    payload: { alertId },
    status: "queued",
    attempts: 0,
    lockedAt: null,
    runAt: new Date(
      Math.max(enqueueAt.getTime(), createdAt.getTime() + minutes * 60_000)
    ),
  }));
}

/** Claim exactly one row atomically. The FOR UPDATE SKIP LOCKED clause is intentional. */
export async function claimNextJob(
  now = new Date(),
  jobId?: string
): Promise<ClaimedJob | null> {
  const db = await getDb();
  if (!db) return null;
  const staleBefore = new Date(now.getTime() - STALE_LOCK_MS);
  try {
    return await db.transaction(async tx => {
      const claimable = and(
        lte(jobs.runAt, now),
        or(
          eq(jobs.status, "queued"),
          eq(jobs.status, "retry"),
          and(
            eq(jobs.status, "running"),
            or(isNull(jobs.lockedAt), lte(jobs.lockedAt, staleBefore))
          )
        )
      );
      const candidates = await tx
        .select()
        .from(jobs)
        .where(jobId ? and(eq(jobs.id, jobId), claimable) : claimable)
        .orderBy(asc(jobs.runAt), asc(jobs.createdAt))
        .limit(1)
        .for("update", { skipLocked: true });
      const row = candidates[0];
      if (!row) return null;
      const lockedAt = new Date(Math.floor(now.getTime() / 1000) * 1000);
      await tx
        .update(jobs)
        .set({
          status: "running",
          attempts: sql`${jobs.attempts} + 1`,
          lockedAt,
        })
        .where(eq(jobs.id, row.id));
      return {
        ...row,
        attempts: row.attempts + 1,
        status: "running",
        lockedAt,
      };
    });
  } catch (error) {
    if (isMissingDatabaseError(error)) return null;
    throw error;
  }
}

function claimedJobCondition(job: ClaimedJob) {
  return and(
    eq(jobs.id, job.id),
    eq(jobs.status, "running"),
    job.lockedAt ? eq(jobs.lockedAt, job.lockedAt) : isNull(jobs.lockedAt)
  );
}

async function finishJob(job: ClaimedJob): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db
    .update(jobs)
    .set({ status: "done", lockedAt: null })
    .where(claimedJobCondition(job));
}

async function failJob(job: ClaimedJob, now: Date): Promise<void> {
  const db = await getDb();
  if (!db) return;
  if (shouldRetry(job.attempts)) {
    await db
      .update(jobs)
      .set({
        status: "retry",
        lockedAt: null,
        runAt: retryRunAt(now, job.attempts),
      })
      .where(claimedJobCondition(job));
  } else {
    await db
      .update(jobs)
      .set({ status: "failed", lockedAt: null })
      .where(claimedJobCondition(job));
  }
}

/** Public finite-test hook; it applies the same retry transition as the worker. */
export async function failClaimedJob(
  job: ClaimedJob,
  now = new Date()
): Promise<void> {
  await failJob(job, now);
}

function hasAllowed(senior: Pick<Senior, "consent">, key: string): boolean {
  return senior.consent?.[key] === true;
}

async function appendAlertStep(
  alertId: string,
  step: AlertStep
): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const current = (
    await db.select().from(alerts).where(eq(alerts.id, alertId)).limit(1)
  )[0];
  if (!current || isAlertClosed(current.status)) return false;
  const steps = Array.isArray(current.steps) ? current.steps : [];
  await db
    .update(alerts)
    .set({ steps: [...steps, step] })
    .where(and(eq(alerts.id, alertId), eq(alerts.status, current.status)));
  return true;
}

async function recipientsForFamily(
  familyId: string
): Promise<EscalationRecipient[]> {
  const db = await getDb();
  if (!db) return [];
  const familyMembers = await db
    .select({
      id: users.id,
      role: users.role,
      appRole: users.appRole,
      openId: users.openId,
    })
    .from(users)
    .where(eq(users.familyId, familyId));
  const family = (
    await db
      .select({ coordinatorId: families.coordinatorId })
      .from(families)
      .where(eq(families.id, familyId))
      .limit(1)
  )[0];
  const assigned = family?.coordinatorId
    ? await db
        .select({
          id: users.id,
          role: users.role,
          appRole: users.appRole,
          openId: users.openId,
        })
        .from(users)
        .where(eq(users.openId, family.coordinatorId))
        .limit(1)
    : [];
  const leads = await db
    .select({
      id: users.id,
      role: users.role,
      appRole: users.appRole,
      openId: users.openId,
    })
    .from(users)
    .where(
      or(
        eq(users.appRole, "coordinator_lead"),
        eq(users.role, "coordinator_lead")
      )
    );
  const unique = new Map<number, EscalationRecipient>();
  for (const user of [...familyMembers, ...assigned, ...leads])
    unique.set(user.id, user);
  return [...unique.values()];
}

async function familyForSenior(
  seniorId: string
): Promise<{ senior: Senior; family: typeof families.$inferSelect } | null> {
  const db = await getDb();
  if (!db) return null;
  const row = (
    await db
      .select({ senior: seniors, family: families })
      .from(seniors)
      .innerJoin(families, eq(families.id, seniors.familyId))
      .where(eq(seniors.id, seniorId))
      .limit(1)
  )[0];
  return row ?? null;
}

export async function notifyUsers(
  userIds: number[],
  alertId: string | null,
  _title: string,
  _body: string,
  key: string,
  options: { runAt?: Date } = {}
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const title = alertId ? "Urgent care update" : "Care update available";
  const body = alertId
    ? "Urgent: contact your parent and coordinator now. Call 112 for immediate help."
    : "A care update is available. Open Kaalaji to review what your parent shares.";
  const runAt = options.runAt ?? new Date();
  for (const userId of [...new Set(userIds)]) {
    const notificationId = stableJobId("notification", key, userId);
    const pushPayload: PushPayload = {
      title,
      body,
      url: alertId ? "/app/alerts" : "/app",
    };
    await db.transaction(async tx => {
      await tx
        .insert(notifications)
        .values({ id: notificationId, userId, alertId, title, body })
        .onDuplicateKeyUpdate({ set: { id: sql`${notifications.id}` } });
      const subscriptions = await tx
        .select({ id: pushSubscriptions.id })
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.userId, userId));
      for (const row of pushDeliveryJobRows(
        notificationId,
        userId,
        subscriptions.map(subscription => subscription.id),
        pushPayload,
        runAt
      )) {
        await tx
          .insert(jobs)
          .values(row)
          .onDuplicateKeyUpdate({ set: { id: sql`${jobs.id}` } });
      }
    });
  }
}

async function loadOpenAlert(alertId: string): Promise<Alert | null> {
  const db = await getDb();
  if (!db) return null;
  const alert = (
    await db.select().from(alerts).where(eq(alerts.id, alertId)).limit(1)
  )[0];
  return alert && !isAlertClosed(alert.status) ? alert : null;
}

async function handleInitialEscalation(alertId: string): Promise<void> {
  const alert = await loadOpenAlert(alertId);
  if (!alert) return;
  const context = await familyForSenior(alert.seniorId);
  if (!context) return;
  const recipients = await recipientsForFamily(context.family.id);
  const initialRecipientIds = initialEscalationRecipientIds(
    recipients,
    context.family.coordinatorId
  );
  await notifyUsers(
    initialRecipientIds,
    alert.id,
    "Urgent alert needs acknowledgement",
    "An urgent alert needs a person. Open Kaalaji to review it. Simulated SMS/WhatsApp delivery only.",
    `initial:${alert.id}`
  );
  await appendAlertStep(alert.id, {
    name: "assigned coordinator and family admin",
    channel: "in_app+simulated_sms_whatsapp",
    sentAt: new Date().toISOString(),
  });
}

async function handleEscalationStage2(alertId: string): Promise<void> {
  const alert = await loadOpenAlert(alertId);
  if (!alert) return;
  const context = await familyForSenior(alert.seniorId);
  if (!context) return;
  const recipients = await recipientsForFamily(context.family.id);
  const ids = delayedEscalationRecipientIds(recipients);
  await notifyUsers(
    ids,
    alert.id,
    "Urgent alert is still unacknowledged",
    "Nobody has acknowledged an urgent alert yet. Please open Kaalaji now. Simulated SMS/WhatsApp delivery only.",
    `stage2:${alert.id}`
  );
  await appendAlertStep(alert.id, {
    name: "next family member and coordinator lead",
    channel: "in_app+simulated_sms_whatsapp",
    sentAt: new Date().toISOString(),
  });
}

async function handleEscalationStage3(alertId: string): Promise<void> {
  const alert = await loadOpenAlert(alertId);
  if (!alert) return;
  const context = await familyForSenior(alert.seniorId);
  if (!context || !hasAllowed(context.senior, "calls")) return;
  await appendAlertStep(alert.id, {
    name: "neighbour escalation simulated",
    channel: "simulated_neighbour_call",
    sentAt: new Date().toISOString(),
  });
}

async function handleMedicineReminder(payload: JobPayload): Promise<void> {
  const seniorId =
    typeof payload.seniorId === "string" ? payload.seniorId : null;
  const medicineId =
    typeof payload.medicineId === "string" ? payload.medicineId : null;
  const slot = typeof payload.slot === "string" ? payload.slot : null;
  const dateKey = typeof payload.dateKey === "string" ? payload.dateKey : null;
  const scheduledAt =
    typeof payload.scheduledAt === "string" ? payload.scheduledAt : null;
  if (!seniorId || !medicineId || !slot || !dateKey || !scheduledAt) return;
  const context = await familyForSenior(seniorId);
  const now = new Date();
  if (
    !context ||
    !hasAllowed(context.senior, "medicines") ||
    isPaused(context.senior, now)
  )
    return;
  const db = await getDb();
  if (!db) return;
  const medicine =
    (
      await db
        .select()
        .from(medicines)
        .where(
          and(eq(medicines.id, medicineId), eq(medicines.seniorId, seniorId))
        )
        .limit(1)
    )[0] ?? null;
  const expected = { medicineId, seniorId, slot, dateKey, scheduledAt };
  if (!isMedicineReminderDispatchable(medicine, expected, now)) return;
  const recipients = await recipientsForFamily(context.family.id);
  const dispatchAt = new Date();
  if (
    !isMedicineReminderDispatchable(medicine, expected, dispatchAt) ||
    !hasAllowed(context.senior, "medicines") ||
    isPaused(context.senior, dispatchAt)
  )
    return;
  await notifyUsers(
    recipients
      .filter(user => MEMBER_ROLES.has(user.appRole))
      .map(user => user.id),
    null,
    "Medicine reminder",
    "A medicine reminder is ready in Kaalaji. Kaalaji reminds; your doctor decides.",
    `medicine:${seniorId}:${String(payload.medicineId ?? "medicine")}:${dateKey}:${String(payload.slot ?? "now")}`
  );
}

async function handleRefillReminder(payload: JobPayload): Promise<void> {
  const seniorId =
    typeof payload.seniorId === "string" ? payload.seniorId : null;
  if (!seniorId) return;
  const context = await familyForSenior(seniorId);
  if (
    !context ||
    !hasAllowed(context.senior, "medicines") ||
    isPaused(context.senior, new Date())
  )
    return;
  const weekKey =
    typeof payload.weekKey === "string"
      ? payload.weekKey
      : localWeekKey(new Date(), "Asia/Kolkata");
  const recipients = await recipientsForFamily(context.family.id);
  await notifyUsers(
    recipients
      .filter(user => MEMBER_ROLES.has(user.appRole))
      .map(user => user.id),
    null,
    "Medicine stock reminder",
    "A medicine stock reminder is ready in Kaalaji. Please check with the prescribing team before changing anything.",
    `refill:${seniorId}:${String(payload.medicineId ?? "medicine")}:${weekKey}`
  );
}

async function createCriticalDoseAlert(
  seniorId: string,
  medicineId: string,
  dateKey: string
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const id = stableJobId("critical-dose-alert", seniorId, medicineId, dateKey);
  try {
    await db.insert(alerts).values({
      id,
      seniorId,
      level: "high",
      summary:
        "Two critical medicine doses were marked missed; a family check-in is needed.",
      status: "open",
      steps: [],
      resolution: null,
    });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
  }
  await enqueueEscalation(id);
}

async function handleCriticalDoseAlert(payload: JobPayload): Promise<void> {
  if (
    typeof payload.seniorId === "string" &&
    typeof payload.medicineId === "string"
  ) {
    await createCriticalDoseAlert(
      payload.seniorId,
      payload.medicineId,
      String(payload.dateKey ?? localWeekKey(new Date(), "Asia/Kolkata"))
    );
  }
}

async function handleCallAttempt(payload: JobPayload): Promise<void> {
  const seniorId =
    typeof payload.seniorId === "string" ? payload.seniorId : null;
  const callId = typeof payload.callId === "string" ? payload.callId : null;
  const attempt = typeof payload.attempt === "number" ? payload.attempt : 0;
  if (!seniorId || !callId) return;
  const context = await familyForSenior(seniorId);
  const now = new Date();
  if (
    !context ||
    !isCallConsentRecorded(context.senior) ||
    isPaused(context.senior, now)
  )
    return;
  const window = context.senior.callWindow;
  if (!window || !isWithinCallWindow(now, "Asia/Kolkata", window)) return;
  if (attempt === 0) {
    const slot = typeof payload.slot === "string" ? payload.slot : null;
    const dateKey =
      typeof payload.dateKey === "string" ? payload.dateKey : null;
    const scheduledAt =
      typeof payload.scheduledAt === "string" ? payload.scheduledAt : null;
    const occurrence =
      slot && dateKey && scheduledAt
        ? scheduledMinuteOccurrence(slot, dateKey, scheduledAt)
        : null;
    if (!isSeniorCallOccurrenceEligible(context.senior, occurrence, now))
      return;
  }
  const db = await getDb();
  if (!db) return;
  if (attempt >= 2) {
    await db
      .update(calls)
      .set({ status: "missed" })
      .where(eq(calls.id, callId));
    const alertId = stableJobId(
      "missed-checkin",
      seniorId,
      localWeekKey(now, "Asia/Kolkata")
    );
    try {
      await db.insert(alerts).values({
        id: alertId,
        seniorId,
        level: "watch",
        summary: "A scheduled check-in was missed after two retries.",
        status: "open",
        steps: [],
        resolution: null,
      });
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
    return;
  }
  await db
    .update(calls)
    .set({ status: "simulator_pending" })
    .where(eq(calls.id, callId));
  await enqueueDurableJob(
    "call_attempt",
    { ...payload, seniorId, callId, attempt: attempt + 1 },
    new Date(now.getTime() + RETRY_DELAY_MS),
    stableJobId("call-attempt", callId, attempt + 1)
  );
}

async function handleBookingReminder(
  payload: JobPayload,
  phase: BookingReminderPhase
): Promise<void> {
  const bookingId =
    typeof payload.bookingId === "string" ? payload.bookingId : null;
  if (!bookingId) return;
  const db = await getDb();
  if (!db) return;
  const row = (
    await db
      .select({ booking: bookings, vendor: vendors })
      .from(bookings)
      .innerJoin(vendors, eq(vendors.id, bookings.vendorId))
      .where(eq(bookings.id, bookingId))
      .limit(1)
  )[0];
  if (!row) return;
  const context = await familyForSenior(row.booking.seniorId);
  const now = new Date();
  const currentSchedule = bookingReminderSchedule(row.booking.slot, now);
  const appointmentVersion =
    typeof payload.appointmentVersion === "string"
      ? payload.appointmentVersion
      : payload.appointmentAt;
  const appointmentAt = currentSchedule?.appointmentAt ?? null;
  if (
    !context ||
    !appointmentAt ||
    typeof appointmentVersion !== "string" ||
    appointmentVersion !== bookingAppointmentVersion(appointmentAt) ||
    appointmentAt <= now ||
    !isBookingReminderDispatchable(row.booking, row.vendor, context.senior, now)
  )
    return;
  const callId = stableJobId(
    "booking-reminder-call",
    bookingId,
    phase,
    bookingAppointmentVersion(appointmentAt)
  );
  try {
    await db.insert(calls).values({
      id: callId,
      seniorId: row.booking.seniorId,
      language: context.senior.language,
      status: "simulator_pending",
      scriptStep: 0,
      transcript: [
        {
          speaker: "system",
          text: "SIMULATOR ONLY: booking reminder queued; no live call was placed.",
        },
      ],
      replies: [],
      redFlag: null,
      startedAt: now,
      endedAt: null,
    });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
  }
  const recipients = await recipientsForFamily(context.family.id);
  await notifyUsers(
    recipients
      .filter(user => MEMBER_ROLES.has(user.appRole))
      .map(user => user.id),
    null,
    "Booking reminder",
    "A booking reminder is ready.",
    `booking-reminder:${bookingId}:${phase}:${bookingAppointmentVersion(appointmentAt)}`
  );
}

async function buildWeeklyReport(
  familyId: string,
  week: string
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const familySeniors = await db
    .select()
    .from(seniors)
    .where(eq(seniors.familyId, familyId));
  if (familySeniors.length === 0) return;
  const seniorIds = familySeniors.map(senior => senior.id);
  const [
    familyUsers,
    weekCheckins,
    familyMedicines,
    familyAlerts,
    familyBookings,
    familyMessages,
  ] = await Promise.all([
    recipientsForFamily(familyId),
    db.select().from(checkins).where(inArray(checkins.seniorId, seniorIds)),
    db.select().from(medicines).where(inArray(medicines.seniorId, seniorIds)),
    db.select().from(alerts).where(inArray(alerts.seniorId, seniorIds)),
    db.select().from(bookings).where(inArray(bookings.seniorId, seniorIds)),
    db.select().from(messages).where(inArray(messages.seniorId, seniorIds)),
  ]);
  const start = new Date(`${week}T00:00:00.000Z`);
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  const inWeek = (date: Date) => date >= start && date < end;
  const allowed = (key: string) =>
    familySeniors.every(senior => hasAllowed(senior, key));
  const answered = weekCheckins.filter(checkin =>
    inWeek(checkin.createdAt)
  ).length;
  const total = 7 * familySeniors.length;
  const scopedMedicineIds = familyMedicines.map(medicine => medicine.id);
  const doseRowsSource =
    allowed("medicines") && scopedMedicineIds.length > 0
      ? await db
          .select()
          .from(doses)
          .where(inArray(doses.medicineId, scopedMedicineIds))
          .catch(() => [])
      : [];
  const doseRows = doseRowsSource.filter(dose => inWeek(dose.scheduledAt));
  const taken = doseRows.filter(dose => dose.status === "taken").length;
  const adherence =
    doseRows.length > 0 ? Math.round((taken / doseRows.length) * 100) : 0;
  const visibleAlerts =
    allowed("mood") || allowed("medicines")
      ? familyAlerts.filter(alert => inWeek(alert.createdAt)).length
      : 0;
  const resolvedAlerts = familyAlerts.filter(
    alert => inWeek(alert.createdAt) && isAlertClosed(alert.status)
  ).length;
  const visibleBookings = familyBookings.filter(booking =>
    inWeek(booking.createdAt)
  ).length;
  const visibleMessages = allowed("messages")
    ? familyMessages.filter(message => inWeek(message.createdAt)).length
    : 0;
  const moodWords = allowed("mood")
    ? [
        ...new Set(
          weekCheckins
            .filter(checkin => inWeek(checkin.createdAt))
            .map(checkin => checkin.moodReason)
            .filter((word): word is string => Boolean(word))
        ),
      ].slice(0, 3)
    : [];
  const wordsSentence =
    moodWords.length > 0
      ? ` Parent words shared this week: “${moodWords.join("”; “")}”.`
      : " No mood words were shared in this report.";
  const title = "Your weekly care report";
  const summary = `This calm summary covers ${answered} answered check-in${answered === 1 ? "" : "s"} and ${visibleAlerts} alert${visibleAlerts === 1 ? "" : "s"}; ${resolvedAlerts} ${resolvedAlerts === 1 ? "was" : "were"} marked resolved.${wordsSentence} ${allowed("medicines") ? `Medicine adherence recorded from shared data is ${adherence}%. ` : "Medicine details are not shared in this report. "}${visibleBookings} booking${visibleBookings === 1 ? "" : "s"} and ${visibleMessages} parent message${visibleMessages === 1 ? "" : "s"} were recorded. Kaalaji is not an emergency service.`;
  const id = stableJobId("weekly-report", familyId, week);
  try {
    await db.insert(reports).values({
      id,
      familyId,
      week,
      title,
      summary,
      answered,
      total,
      adherence,
      coordinatorNote: null,
      pdfPath: null,
    });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    await db
      .update(reports)
      .set({ summary, answered, total, adherence, updatedAt: new Date() })
      .where(eq(reports.id, id));
  }
  const reportRecipients = familyUsers
    .filter(user => MEMBER_ROLES.has(user.appRole))
    .map(user => user.id);
  await notifyUsers(
    reportRecipients,
    null,
    "Weekly care report ready",
    "Your weekly report is ready in Kaalaji. It uses only information the senior chose to share.",
    `report:${familyId}:${week}`
  );
}

async function handleWeeklyReport(payload: JobPayload): Promise<void> {
  if (typeof payload.familyId === "string" && typeof payload.week === "string")
    await buildWeeklyReport(payload.familyId, payload.week);
}

async function handleMemberWeeklyReport(payload: JobPayload): Promise<void> {
  const userId =
    typeof payload.userId === "number"
      ? payload.userId
      : Number(payload.userId);
  const familyId = typeof payload.familyId === "string" ? payload.familyId : "";
  const weekStart =
    typeof payload.weekStart === "string" ? payload.weekStart : "";
  const timeZone = typeof payload.timeZone === "string" ? payload.timeZone : "";
  if (
    !Number.isInteger(userId) ||
    userId < 1 ||
    !familyId ||
    !weekStart ||
    !timeZone
  )
    return;
  await generateMemberReportForRecipient({
    userId,
    familyId,
    weekStart,
    timeZone,
  });
}

async function savePushDeliveryPayload(
  job: ClaimedJob,
  payload: JobPayload
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable for push evidence");
  await db.transaction(async tx => {
    const claimed = await tx
      .select({ id: jobs.id })
      .from(jobs)
      .where(claimedJobCondition(job))
      .for("update")
      .limit(1);
    if (!claimed[0])
      throw new Error("Push delivery claim is no longer current");
    await tx.update(jobs).set({ payload }).where(claimedJobCondition(job));
  });
}

async function failClaimedJobPermanently(job: ClaimedJob): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db
    .update(jobs)
    .set({ status: "failed", lockedAt: null })
    .where(claimedJobCondition(job));
}

async function handlePushDelivery(
  job: ClaimedJob,
  sender?: PushProviderSender
): Promise<"terminal-failure" | void> {
  const evidence = readPushDeliveryEvidence(job.payload.delivery);
  let payload: JobPayload = { ...job.payload };
  const persist = async (next: typeof evidence) => {
    payload = { ...payload, delivery: next };
    await savePushDeliveryPayload(job, payload);
  };
  if (evidence.state === "accepted_by_provider") return;
  if (isTerminalPushDelivery(evidence.state)) return "terminal-failure";
  if (evidence.state === "sending") {
    const interruptedAttempt =
      evidence.attempts.at(-1)?.attempt ?? job.attempts;
    await persist(
      recordPushDeliveryOutcome(
        evidence,
        Math.max(1, interruptedAttempt),
        "unknown_outcome",
        new Date().toISOString(),
        undefined,
        "InterruptedAttempt"
      )
    );
    return "terminal-failure";
  }

  const notificationId =
    typeof job.payload.notificationId === "string"
      ? job.payload.notificationId
      : "";
  const userId = Number(job.payload.userId);
  const subscriptionId =
    typeof job.payload.subscriptionId === "string"
      ? job.payload.subscriptionId
      : "";
  const rawPushPayload = job.payload.pushPayload as Partial<PushPayload> | null;
  if (
    !notificationId ||
    !Number.isInteger(userId) ||
    userId < 1 ||
    !subscriptionId ||
    !rawPushPayload ||
    typeof rawPushPayload.title !== "string" ||
    typeof rawPushPayload.body !== "string"
  ) {
    await persist(
      recordPushDeliveryOutcome(
        evidence,
        Math.max(1, job.attempts),
        "permanent_failure",
        new Date().toISOString(),
        400,
        "InvalidJobPayload"
      )
    );
    return "terminal-failure";
  }
  const pushPayload: PushPayload = {
    title: rawPushPayload.title,
    body: rawPushPayload.body,
    ...(typeof rawPushPayload.url === "string"
      ? { url: rawPushPayload.url }
      : {}),
  };

  const db = await getDb();
  if (!db) throw new Error("Database unavailable for push delivery");
  const notification = (
    await db
      .select({ alertId: notifications.alertId })
      .from(notifications)
      .where(eq(notifications.id, notificationId))
      .limit(1)
  )[0];
  if (!notification) {
    await persist(
      recordPushDeliveryOutcome(
        evidence,
        Math.max(1, job.attempts),
        "cancelled",
        new Date().toISOString()
      )
    );
    return;
  }
  if (notification.alertId) {
    const linkedAlert = (
      await db
        .select({ status: alerts.status })
        .from(alerts)
        .where(eq(alerts.id, notification.alertId))
        .limit(1)
    )[0];
    if (!linkedAlert || isAlertClosed(linkedAlert.status)) {
      await persist(
        recordPushDeliveryOutcome(
          evidence,
          Math.max(1, job.attempts),
          "cancelled",
          new Date().toISOString()
        )
      );
      return;
    }
  }

  const attemptStartedAt = new Date().toISOString();
  const sending = recordPushDeliveryOutcome(
    evidence,
    Math.max(1, job.attempts),
    "sending",
    attemptStartedAt
  );
  await persist(sending);

  let result: Awaited<ReturnType<typeof sendPushToSubscription>>;
  try {
    result = await sendPushToSubscription(
      userId,
      subscriptionId,
      pushPayload,
      sender
    );
  } catch (error) {
    const retryable = recordPushDeliveryOutcome(
      sending,
      Math.max(1, job.attempts),
      "retryable_failure",
      new Date().toISOString(),
      undefined,
      error instanceof Error ? error.name : "Error"
    );
    await persist(retryable);
    throw new Error("Push delivery setup failed before provider dispatch");
  }

  if (result.kind === "missing_subscription") {
    await persist(
      recordPushDeliveryOutcome(
        sending,
        Math.max(1, job.attempts),
        "missing_subscription",
        new Date().toISOString()
      )
    );
    return "terminal-failure";
  }
  if (result.kind === "accepted_by_provider") {
    await persist(
      recordPushDeliveryOutcome(
        sending,
        Math.max(1, job.attempts),
        "accepted_by_provider",
        new Date().toISOString()
      )
    );
    return;
  }

  const failureState = classifyPushFailure(result.statusCode);
  await persist(
    recordPushDeliveryOutcome(
      sending,
      Math.max(1, job.attempts),
      failureState,
      new Date().toISOString(),
      result.statusCode,
      result.errorName
    )
  );
  if (
    failureState === "permanent_failure" &&
    (result.statusCode === 404 || result.statusCode === 410)
  ) {
    await db
      .delete(pushSubscriptions)
      .where(
        and(
          eq(pushSubscriptions.id, subscriptionId),
          eq(pushSubscriptions.userId, userId)
        )
      );
  }
  if (failureState === "retryable_failure")
    throw new Error("Push provider returned a retryable rejection");
  return "terminal-failure";
}

type JobProcessingDependencies = { pushSender?: PushProviderSender };

async function dispatch(
  job: ClaimedJob,
  dependencies: JobProcessingDependencies = {}
): Promise<"terminal-failure" | void> {
  const payload = job.payload;
  switch (job.kind as JobKind) {
    case "escalation_initial":
      return handleInitialEscalation(String(payload.alertId ?? ""));
    case "escalation_stage2":
      return handleEscalationStage2(String(payload.alertId ?? ""));
    case "escalation_stage3":
      return handleEscalationStage3(String(payload.alertId ?? ""));
    case "medicine_reminder":
      return handleMedicineReminder(payload);
    case "medicine_refill":
      return handleRefillReminder(payload);
    case "critical_dose_alert":
      return handleCriticalDoseAlert(payload);
    case "call_attempt":
      return handleCallAttempt(payload);
    case "booking_reminder_day_before":
      return handleBookingReminder(payload, "day_before");
    case "booking_reminder_morning":
      return handleBookingReminder(payload, "morning");
    case "push_delivery":
      return handlePushDelivery(job, dependencies.pushSender);
    case "weekly_report":
      return handleWeeklyReport(payload);
    case "weekly_report_member":
      return handleMemberWeeklyReport(payload);
    default:
      return;
  }
}

export async function runDueJobs(limit = 10): Promise<number> {
  let processed = 0;
  for (let i = 0; i < limit; i += 1) {
    const job = await claimNextJob();
    if (!job) break;
    await processClaimedJob(job);
    processed += 1;
  }
  return processed;
}

/** Process one already-claimed row, allowing finite checks to stay scoped to one known id. */
export async function processClaimedJob(
  job: ClaimedJob,
  dependencies: JobProcessingDependencies = {}
): Promise<"done" | "retry" | "failed"> {
  try {
    const outcome = await dispatch(job, dependencies);
    if (outcome === "terminal-failure") {
      await failClaimedJobPermanently(job);
      return "failed";
    }
    await finishJob(job);
    return "done";
  } catch (error) {
    logger.error(
      { kind: job.kind, attempts: job.attempts },
      "job handler failed"
    );
    await failJob(job, new Date());
    return "retry";
  }
}

export async function scanSchedules(
  now = new Date()
): Promise<{ calls: number; reminders: number; reports: number }> {
  const db = await getDb();
  if (!db) return { calls: 0, reminders: 0, reports: 0 };
  let callCount = 0;
  let reminderCount = 0;
  let reportCount = 0;
  const allSeniors = await db
    .select()
    .from(seniors)
    .where(eq(seniors.status, "active"));
  for (const senior of allSeniors) {
    const timeZone = SCHEDULE_TIME_ZONE;
    const callOccurrence = senior.callWindow
      ? intendedMinuteOccurrence(senior.callWindow.start, now, timeZone)
      : null;
    if (isSeniorCallOccurrenceEligible(senior, callOccurrence, now, timeZone)) {
      const occurrence = callOccurrence!;
      const callId = stableJobId("call", senior.id, occurrence.dateKey);
      try {
        await db.insert(calls).values({
          id: callId,
          seniorId: senior.id,
          status: "queued",
          scriptStep: 0,
          transcript: [],
          replies: [],
          redFlag: null,
          startedAt: now,
          endedAt: null,
        });
      } catch (error) {
        if (!isDuplicateKey(error)) throw error;
      }
      const queued = await enqueueDurableJob(
        "call_attempt",
        {
          seniorId: senior.id,
          callId,
          attempt: 0,
          slot: occurrence.slot,
          dateKey: occurrence.dateKey,
          scheduledAt: occurrence.scheduledAt.toISOString(),
        },
        now,
        stableJobId("call-attempt", callId, 0)
      );
      if (queued) callCount += 1;
    }
    const medicinesForSenior = await db
      .select()
      .from(medicines)
      .where(eq(medicines.seniorId, senior.id));
    for (const medicine of medicinesForSenior) {
      if (!isPaused(senior, now) && hasAllowed(senior, "medicines")) {
        const dueOccurrences = [...new Set(medicine.times)]
          .filter(isValidMedicineTime)
          .map(medicineSlot =>
            intendedMinuteOccurrence(medicineSlot, now, timeZone)
          )
          .filter(
            (occurrence): occurrence is ScheduledMinuteOccurrence =>
              occurrence !== null
          );
        for (const occurrence of dueOccurrences) {
          const queued = await enqueueDurableJob(
            "medicine_reminder",
            {
              seniorId: senior.id,
              medicineId: medicine.id,
              slot: occurrence.slot,
              dateKey: occurrence.dateKey,
              scheduledAt: occurrence.scheduledAt.toISOString(),
            },
            now,
            stableJobId(
              "medicine-reminder",
              medicine.id,
              occurrence.dateKey,
              occurrence.slot
            )
          );
          if (queued) reminderCount += 1;
        }
      }
      const dosesPerDay = Math.max(1, medicine.times.length);
      if (medicine.stock <= dosesPerDay * 3) {
        const weekKey = localWeekKey(now, timeZone);
        const queued = await enqueueDurableJob(
          "medicine_refill",
          { seniorId: senior.id, medicineId: medicine.id, weekKey },
          now,
          stableJobId("medicine-refill", medicine.id, weekKey)
        );
        if (queued) reminderCount += 1;
      }
      if (medicine.critical) {
        const missed = await db
          .select()
          .from(doses)
          .where(
            and(eq(doses.medicineId, medicine.id), eq(doses.status, "missed"))
          );
        if (
          missed.filter(
            dose =>
              dose.scheduledAt.getTime() >= now.getTime() - 48 * 60 * 60 * 1000
          ).length >= 2
        ) {
          const queued = await enqueueDurableJob(
            "critical_dose_alert",
            {
              seniorId: senior.id,
              medicineId: medicine.id,
              dateKey: localWeekKey(now, timeZone),
            },
            now,
            stableJobId(
              "critical-dose",
              medicine.id,
              localWeekKey(now, timeZone)
            )
          );
          if (queued) reminderCount += 1;
        }
      }
    }
  }
  const acceptedBookings = await db
    .select({ booking: bookings, vendor: vendors })
    .from(bookings)
    .innerJoin(vendors, eq(vendors.id, bookings.vendorId))
    .where(and(eq(bookings.status, "accepted"), eq(vendors.verified, true)));
  for (const row of acceptedBookings) {
    const schedule = bookingReminderSchedule(row.booking.slot, now);
    if (!schedule || schedule.appointmentAt <= now) continue;
    const phases: Array<{
      phase: BookingReminderPhase;
      runAt: Date;
      kind: JobKind;
    }> = [
      {
        phase: "day_before",
        runAt: schedule.dayBeforeAt,
        kind: "booking_reminder_day_before",
      },
      {
        phase: "morning",
        runAt: schedule.morningAt,
        kind: "booking_reminder_morning",
      },
    ];
    for (const reminder of phases) {
      const queued = await enqueueDurableJob(
        reminder.kind,
        {
          bookingId: row.booking.id,
          seniorId: row.booking.seniorId,
          phase: reminder.phase,
          appointmentAt: schedule.appointmentAt.toISOString(),
          appointmentVersion: bookingAppointmentVersion(schedule.appointmentAt),
        },
        reminder.runAt,
        bookingReminderJobId(
          row.booking.id,
          reminder.phase,
          schedule.appointmentAt
        )
      );
      if (queued) reminderCount += 1;
    }
  }
  const memberCandidates = await enqueueMemberReportCandidates(
    async candidate =>
      enqueueDurableJob(
        "weekly_report_member",
        candidate.payload,
        candidate.runAt,
        candidate.jobId
      ),
    now
  );
  reportCount += memberCandidates.length;
  return { calls: callCount, reminders: reminderCount, reports: reportCount };
}

/** Start a finite-process worker; the caller owns its stop function and server lifecycle. */
export function startJobWorker(options: WorkerOptions = {}): () => void {
  const intervalMs = options.intervalMs ?? WORKER_INTERVAL_MS;
  const concurrency = options.concurrency ?? 10;
  let stopped = false;
  let busy = false;
  let timer: NodeJS.Timeout | undefined;
  let minuteTask: ScheduledTask | undefined;
  const runCycle = async () => {
    if (stopped || busy) return;
    busy = true;
    try {
      await scanSchedules();
      await runDueJobs(concurrency);
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.name : "unknown" },
        "job worker cycle failed"
      );
    } finally {
      busy = false;
    }
  };
  minuteTask = cron.schedule(
    "* * * * *",
    () => {
      void runCycle();
    },
    { name: "kaalaji-jobs-minute" }
  );
  timer = setInterval(() => {
    void runDueJobs(concurrency);
  }, intervalMs);
  void runCycle();
  return () => {
    stopped = true;
    if (timer) clearInterval(timer);
    minuteTask?.stop();
    minuteTask?.destroy();
  };
}
