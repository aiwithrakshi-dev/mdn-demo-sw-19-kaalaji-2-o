/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

import { createHash } from "node:crypto";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import {
  alerts,
  bookings,
  calls,
  checkins,
  doses,
  medicines,
  messages,
  reports,
  seniors,
  users,
} from "../drizzle/schema";
import { reportEmailOutbox, reportRecipients } from "../drizzle/report-schema";
import { seniorMemberSharing } from "../drizzle/privacy-schema";
import { effectiveSharing } from "../shared/privacy";
import {
  buildMemberReportDocument,
  isSundayAtSevenPm,
  isValidReportTimeZone,
  localWeekStart,
  memberReportDeliveryAt,
  memberReportId,
  projectLegacyReportFailClosed,
  projectMemberReportDocument,
  reportEmailOutboxId,
  reportPrivacyFromSharing,
  reportRecipientId,
  type MemberReportDocument,
  type MemberReportContentKey,
  type ReportPrivacyProjection,
  type MemberSeniorReportSource,
} from "../shared/member-reports";
import { getDb } from "./db";

const MEMBER_ROLES = ["family_admin", "family_member"] as const;
const CREDIT_FOOTER =
  "Design & developed by mydesignnexus — https://www.mydesignnexus.in/";
const SIMULATED_EMAIL_SUBJECT = "Your Kaalaji weekly care report is ready";
const SIMULATED_EMAIL_BODY = [
  "Your weekly care report is ready in Kaalaji.",
  "Open Kaalaji to review the information currently shared with you.",
  "This is simulated email metadata only; no email was sent.",
  "",
  CREDIT_FOOTER,
].join("\n");

function compatibleFamilyReportId(familyId: string, weekStart: string): string {
  const source = `weekly-report:${familyId}:${weekStart}`;
  if (source.length <= 64) return source;
  return `weekly-report-${createHash("sha256").update(source).digest("hex").slice(0, 47)}`;
}

export interface MemberReportCandidate {
  userId: number;
  familyId: string;
  timeZone: string;
  weekStart: string;
  runAt: Date;
  jobId: string;
  payload: {
    userId: number;
    familyId: string;
    weekStart: string;
    timeZone: string;
  };
}

export interface MemberReportCandidateUser {
  id: number;
  familyId: string | null;
  appRole: string;
  timeZone: string | null;
}

/** Pure candidate planner used by jobs.ts and timezone/DST tests. */
export function planMemberReportCandidate(
  user: MemberReportCandidateUser,
  now: Date
): MemberReportCandidate | null {
  if (
    !user.familyId ||
    !MEMBER_ROLES.includes(user.appRole as (typeof MEMBER_ROLES)[number])
  )
    return null;
  const timeZone = user.timeZone ?? "Asia/Kolkata";
  if (!isValidReportTimeZone(timeZone) || !isSundayAtSevenPm(now, timeZone))
    return null;
  const weekStart = localWeekStart(now, timeZone);
  return {
    userId: user.id,
    familyId: user.familyId,
    timeZone,
    weekStart,
    runAt: memberReportDeliveryAt(weekStart, timeZone),
    jobId: memberReportId(user.id, weekStart),
    payload: { userId: user.id, familyId: user.familyId, weekStart, timeZone },
  };
}

/**
 * Query member recipients and invoke the parent queue adapter for each due
 * Sunday slot. The callback must call enqueueDurableJob; this module does not
 * import jobs.ts, avoiding a queue/report module cycle.
 */
export async function enqueueMemberReportCandidates(
  enqueue: (candidate: MemberReportCandidate) => Promise<unknown>,
  now = new Date()
): Promise<MemberReportCandidate[]> {
  const db = await getDb();
  if (!db) return [];
  const memberUsers = await db
    .select({
      id: users.id,
      familyId: users.familyId,
      appRole: users.appRole,
      timeZone: users.timeZone,
    })
    .from(users)
    .where(
      and(inArray(users.appRole, [...MEMBER_ROLES]), isNotNull(users.familyId))
    );
  const candidates = memberUsers
    .map(user => planMemberReportCandidate(user, now))
    .filter((candidate): candidate is MemberReportCandidate =>
      Boolean(candidate)
    );
  for (const candidate of candidates) await enqueue(candidate);
  return candidates;
}

export interface GenerateMemberReportRequest {
  userId: number;
  familyId: string;
  weekStart: string;
  timeZone: string;
  generatedAt?: Date;
}

export interface GeneratedMemberReport {
  reportId: string;
  recipientId: string;
  emailOutboxId: string;
  content: MemberReportDocument;
  privacyBySenior: ReadonlyMap<string, ReportPrivacyProjection>;
  delivery: "simulated_not_sent";
}

function inMemberWeek(
  date: Date,
  weekStart: string,
  timeZone: string
): boolean {
  try {
    return localWeekStart(date, timeZone) === weekStart;
  } catch {
    return false;
  }
}

function toPrivacyMap(
  seniorRows: readonly (typeof seniors.$inferSelect)[],
  sharingRows: readonly (typeof seniorMemberSharing.$inferSelect)[],
  userId: number
): Map<string, ReportPrivacyProjection> {
  const sharingBySenior = new Map(
    sharingRows
      .filter(row => row.userId === userId)
      .map(row => [row.seniorId, row.scope])
  );
  const result = new Map<string, ReportPrivacyProjection>();
  for (const senior of seniorRows) {
    const effective = effectiveSharing(
      senior.consent ?? {},
      sharingBySenior.get(senior.id)
    );
    const privacy = reportPrivacyFromSharing(effective);
    if (privacy) result.set(senior.id, privacy);
  }
  return result;
}

function privacySnapshot(
  privacyBySenior: ReadonlyMap<string, ReportPrivacyProjection>
): Record<string, ReportPrivacyProjection> {
  return Object.fromEntries(privacyBySenior.entries());
}

/**
 * Generate one recipient's report directly from structured SQL rows. The
 * family-level reports row is retained as a compatibility anchor; the child
 * recipient JSON is the authoritative per-member content. All three writes
 * (anchor, recipient, simulated outbox metadata) happen in one transaction.
 */
export async function generateMemberReportForRecipient(
  request: GenerateMemberReportRequest
): Promise<GeneratedMemberReport | null> {
  if (!isValidReportTimeZone(request.timeZone)) return null;
  const db = await getDb();
  if (!db) return null;
  const generatedAt = request.generatedAt ?? new Date();
  const member = (
    await db
      .select()
      .from(users)
      .where(
        and(eq(users.id, request.userId), eq(users.familyId, request.familyId))
      )
      .limit(1)
  )[0];
  if (
    !member ||
    !MEMBER_ROLES.includes(member.appRole as (typeof MEMBER_ROLES)[number])
  )
    return null;

  return db.transaction(async tx => {
    const seniorRows = await tx
      .select()
      .from(seniors)
      .where(eq(seniors.familyId, request.familyId));
    if (!seniorRows.length) return null;
    const seniorIds = seniorRows.map(senior => senior.id);
    const sharingRows = await tx
      .select()
      .from(seniorMemberSharing)
      .where(
        and(
          eq(seniorMemberSharing.userId, request.userId),
          inArray(seniorMemberSharing.seniorId, seniorIds)
        )
      );
    const privacyBySenior = toPrivacyMap(
      seniorRows,
      sharingRows,
      request.userId
    );
    if (privacyBySenior.size !== seniorRows.length) return null;

    const [baseReport] = await tx
      .select()
      .from(reports)
      .where(
        and(
          eq(reports.familyId, request.familyId),
          eq(reports.week, request.weekStart)
        )
      )
      .limit(1);
    const reportId =
      baseReport?.id ??
      compatibleFamilyReportId(request.familyId, request.weekStart);
    if (!baseReport) {
      await tx
        .insert(reports)
        .values({
          id: reportId,
          familyId: request.familyId,
          week: request.weekStart,
          title: "Your weekly care report",
          summary:
            "Individual member report content is filtered using current sharing choices.",
          answered: 0,
          total: 0,
          adherence: 0,
          coordinatorNote: null,
          pdfPath: null,
        })
        .onDuplicateKeyUpdate({ set: { updatedAt: new Date() } });
    }

    const [callRows, checkinRows, medicineRows, alertRows, bookingRows, messageRows] =
      await Promise.all([
        tx.select().from(calls).where(inArray(calls.seniorId, seniorIds)),
        tx.select().from(checkins).where(inArray(checkins.seniorId, seniorIds)),
        tx
          .select()
          .from(medicines)
          .where(inArray(medicines.seniorId, seniorIds)),
        tx.select().from(alerts).where(inArray(alerts.seniorId, seniorIds)),
        tx.select().from(bookings).where(inArray(bookings.seniorId, seniorIds)),
        tx.select().from(messages).where(inArray(messages.seniorId, seniorIds)),
      ]);
    const medicineIds = medicineRows.map(medicine => medicine.id);
    const doseRows = medicineIds.length
      ? await tx
          .select()
          .from(doses)
          .where(inArray(doses.medicineId, medicineIds))
      : [];
    const note = baseReport?.coordinatorNote ?? null;
    const localDay = (date: Date): string =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: request.timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(date);
    const sources: MemberSeniorReportSource[] = seniorRows.map(senior => ({
      seniorId: senior.id,
      seniorLabel: senior.name,
      checkins: checkinRows
        .filter(
          row =>
            row.seniorId === senior.id &&
            inMemberWeek(row.createdAt, request.weekStart, request.timeZone)
        )
        .map(row => ({ answered: true, callId: row.callId })),
      calls: callRows
        .filter(
          row =>
            row.seniorId === senior.id &&
            inMemberWeek(row.startedAt, request.weekStart, request.timeZone)
        )
        .map(row => ({ id: row.id, status: row.status })),
      moods: checkinRows
        .filter(
          row =>
            row.seniorId === senior.id &&
            inMemberWeek(row.createdAt, request.weekStart, request.timeZone)
        )
        .map(row => ({
          day: localDay(row.createdAt),
          mood: row.mood,
          words: row.moodReason ? [row.moodReason] : [],
        })),
      medicines: medicineRows
        .filter(row => row.seniorId === senior.id)
        .map(row => ({ medicineId: row.id, name: row.name })),
      doses: doseRows
        .filter(row => {
          const medicine = medicineRows.find(
            item => item.id === row.medicineId
          );
          return Boolean(
            medicine &&
              inMemberWeek(
                row.scheduledAt,
                request.weekStart,
                request.timeZone
              ) &&
              medicine.seniorId === senior.id
          );
        })
        .map(row => ({
          medicineId: row.medicineId,
          medicineName:
            medicineRows.find(item => item.id === row.medicineId)?.name ?? "Medicine",
          status: row.status,
        })),
      alerts: alertRows
        .filter(
          row =>
            row.seniorId === senior.id &&
            inMemberWeek(row.createdAt, request.weekStart, request.timeZone)
        )
        .map(row => ({
          summary: row.summary,
          status: row.status,
          resolution: row.resolution,
        })),
      bookings: bookingRows
        .filter(
          row =>
            row.seniorId === senior.id &&
            inMemberWeek(row.createdAt, request.weekStart, request.timeZone)
        )
        .map(row => ({ service: row.service, status: row.status, slot: row.slot })),
      messages: messageRows
        .filter(
          row =>
            row.seniorId === senior.id &&
            inMemberWeek(row.createdAt, request.weekStart, request.timeZone)
        )
        .map(row => ({ body: row.body, direction: row.direction })),
      coordinatorNote: note,
    }));
    const content = buildMemberReportDocument(
      request.weekStart,
      generatedAt,
      sources,
      privacyBySenior
    );
    if (!content) return null;

    const recipientId = reportRecipientId(request.userId, request.weekStart);
    const outboxId = reportEmailOutboxId(request.userId, request.weekStart);
    const snapshot = privacySnapshot(privacyBySenior);
    await tx
      .insert(reportRecipients)
      .values({
        id: recipientId,
        reportId,
        userId: request.userId,
        familyId: request.familyId,
        timeZone: request.timeZone,
        weekStart: request.weekStart,
        contentJson: content,
        privacySnapshot: snapshot,
        delivery: "in_app_ready",
        pdfPath: null,
      })
      .onDuplicateKeyUpdate({
        set: {
          reportId,
          familyId: request.familyId,
          timeZone: request.timeZone,
          contentJson: content,
          privacySnapshot: snapshot,
          delivery: "in_app_ready",
          updatedAt: new Date(),
        },
      });
    await tx
      .insert(reportEmailOutbox)
      .values({
        id: outboxId,
        reportRecipientId: recipientId,
        reportId,
        userId: request.userId,
        familyId: request.familyId,
        weekStart: request.weekStart,
        toEmail: member.email ?? null,
        subject: SIMULATED_EMAIL_SUBJECT,
        body: SIMULATED_EMAIL_BODY,
        status: "simulated_not_sent",
        metadata: {
          simulated: true,
          channel: "email",
          reason: "No email provider is called by the weekly report worker.",
        },
      })
      .onDuplicateKeyUpdate({
        set: {
          reportRecipientId: recipientId,
          reportId,
          toEmail: member.email ?? null,
          subject: SIMULATED_EMAIL_SUBJECT,
          body: SIMULATED_EMAIL_BODY,
          status: "simulated_not_sent",
          updatedAt: new Date(),
        },
      });
    return {
      reportId,
      recipientId,
      emailOutboxId: outboxId,
      content,
      privacyBySenior,
      delivery: "simulated_not_sent",
    };
  });
}

export interface CurrentMemberReportRequest {
  userId: number;
  reportId?: string;
  recipientId?: string;
}

/**
 * REST/PDF adapter: only recipient-scoped reports can be returned. It loads
 * current global consent plus current member sharing and re-projects the
 * stored JSON, so a historical withdrawal is effective immediately.
 */
export async function currentMemberReportProjection(
  request: CurrentMemberReportRequest
): Promise<MemberReportDocument | null> {
  const db = await getDb();
  if (!db) return null;
  const recipient = (
    await db
      .select()
      .from(reportRecipients)
      .where(
        request.recipientId
          ? and(
              eq(reportRecipients.id, request.recipientId),
              eq(reportRecipients.userId, request.userId)
            )
          : and(
              eq(reportRecipients.reportId, request.reportId ?? "__none__"),
              eq(reportRecipients.userId, request.userId)
            )
      )
      .limit(1)
  )[0];
  // No child row means this is a legacy family report; fail closed.
  if (!recipient) return null;
  const member = (
    await db.select().from(users).where(eq(users.id, request.userId)).limit(1)
  )[0];
  if (!member || member.familyId !== recipient.familyId) return null;
  const seniorRows = await db
    .select()
    .from(seniors)
    .where(eq(seniors.familyId, recipient.familyId));
  const seniorIds = seniorRows.map(senior => senior.id);
  const sharingRows = seniorIds.length
    ? await db
        .select()
        .from(seniorMemberSharing)
        .where(
          and(
            eq(seniorMemberSharing.userId, request.userId),
            inArray(seniorMemberSharing.seniorId, seniorIds)
          )
        )
    : [];
  const privacyBySenior = toPrivacyMap(seniorRows, sharingRows, request.userId);
  const stored = recipient.contentJson;
  return projectMemberReportDocument(stored, privacyBySenior);
}

/** Adapter for a legacy report route: no recipient metadata is never sufficient. */
export function projectLegacyMemberReportFailClosed(
  hasRecipient: boolean,
  stored: unknown,
  privacyBySenior:
    | ReadonlyMap<string, ReportPrivacyProjection>
    | null
    | undefined
): MemberReportDocument | null {
  return projectLegacyReportFailClosed(hasRecipient, stored, privacyBySenior);
}

export type { MemberReportContentKey };
