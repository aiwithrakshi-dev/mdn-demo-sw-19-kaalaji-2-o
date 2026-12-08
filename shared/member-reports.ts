/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

import { mixedCareDetailsAllowed, type MemberSharing } from "./privacy";

export const MEMBER_REPORT_VERSION = 2 as const;
export const MEMBER_REPORT_DELIVERY_HOUR = 19 as const;
export const MEMBER_REPORT_DELIVERY_WEEKDAY = 0 as const;

export const memberReportContentKeys = [
  "checkins",
  "moodWords",
  "medsDoses",
  "alertsResolution",
  "bookings",
  "messages",
  "coordinatorNote",
] as const;

export type MemberReportContentKey = (typeof memberReportContentKeys)[number];

export interface ReportPrivacyProjection {
  checkins: boolean;
  moodWords: boolean;
  medsDoses: boolean;
  alertsResolution: boolean;
  bookings: boolean;
  messages: boolean;
  coordinatorNote: boolean;
}

export interface ReportCheckinMetric {
  answered: number;
  total: number;
  denominator: "checkins" | "calls";
}

export interface ReportMoodEntry {
  day: string;
  mood: string;
  words: string[];
}

export interface ReportDoseCounts {
  scheduled: number;
  taken: number;
  missed: number;
  unsure: number;
  adherencePercent: number;
}

export interface ReportMedicineMetric {
  medicineId: string;
  name: string;
  doseCounts: ReportDoseCounts;
}

export interface ReportAlertEntry {
  summary: string;
  status: string;
  resolution: string | null;
}

export interface ReportBookingEntry {
  service: string;
  status: string;
  slot: string;
}

export interface ReportMessageEntry {
  body: string;
}

export interface MemberSeniorReportContent {
  seniorId: string;
  seniorLabel: string;
  checkins: ReportCheckinMetric | null;
  moodWords: ReportMoodEntry[] | null;
  medsDoses: ReportMedicineMetric[] | null;
  alertsResolution: ReportAlertEntry[] | null;
  bookings: ReportBookingEntry[] | null;
  messages: ReportMessageEntry[] | null;
  coordinatorNote: string | null;
}

export interface MemberReportDocument {
  version: typeof MEMBER_REPORT_VERSION;
  weekStart: string;
  generatedAt: string;
  seniors: MemberSeniorReportContent[];
}

export interface ReportCheckinSource {
  answered?: boolean;
  callId?: string | null;
}

export interface ReportCallSource {
  id: string;
  status: string;
}

export interface ReportMoodSource {
  day: string;
  mood: string;
  words: readonly string[];
}

export interface ReportDoseSource {
  medicineId: string;
  medicineName: string;
  status: string;
}

export interface ReportAlertSource {
  summary: string;
  status: string;
  resolution?: string | null;
}

export interface ReportBookingSource {
  service: string;
  status: string;
  slot: string;
}

export interface ReportMessageSource {
  body: string;
  direction?: string;
}

export interface MemberSeniorReportSource {
  seniorId: string;
  seniorLabel: string;
  checkins: readonly ReportCheckinSource[];
  calls?: readonly ReportCallSource[];
  moods: readonly ReportMoodSource[];
  medicines: readonly { medicineId: string; name: string }[];
  doses: readonly ReportDoseSource[];
  alerts: readonly ReportAlertSource[];
  bookings: readonly ReportBookingSource[];
  messages: readonly ReportMessageSource[];
  coordinatorNote?: string | null;
}

export const REPORT_LIMITS = {
  seniors: 16,
  moods: 64,
  moodWordsPerDay: 8,
  medicines: 64,
  alerts: 64,
  bookings: 64,
  messages: 64,
  text: 2000,
} as const;

const REPORT_STATUS_RESOLVED = new Set(["resolved", "closed"]);
const SHARING_KEYS = ["mood", "medicines", "healthNotes", "messages"] as const;

function isBooleanRecord(value: unknown): value is Record<string, boolean> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).every(
    item => typeof item === "boolean"
  );
}

export function reportPrivacyFromSharing(
  sharing:
    | Pick<MemberSharing, "mood" | "medicines" | "healthNotes" | "messages">
    | null
    | undefined
): ReportPrivacyProjection | null {
  if (!isBooleanRecord(sharing)) return null;
  if (!SHARING_KEYS.every(key => typeof sharing[key] === "boolean"))
    return null;
  const allMixedContentAllowed = mixedCareDetailsAllowed(sharing);
  return {
    checkins: sharing.mood,
    moodWords: sharing.mood,
    medsDoses: sharing.medicines,
    alertsResolution: allMixedContentAllowed,
    bookings: sharing.healthNotes,
    messages: sharing.messages,
    // Coordinator notes are mixed-content free text, not health-only content.
    coordinatorNote: allMixedContentAllowed,
  };
}

function boundedText(value: string | null | undefined): string {
  return (value ?? "").trim().slice(0, REPORT_LIMITS.text);
}

function boundedCount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function doseCounts(
  doses: readonly ReportDoseSource[],
  medicineId: string
): ReportDoseCounts {
  const matching = doses.filter(dose => dose.medicineId === medicineId);
  const scheduled = matching.length;
  const taken = matching.filter(
    dose => dose.status.toLowerCase() === "taken"
  ).length;
  const missed = matching.filter(
    dose => dose.status.toLowerCase() === "missed"
  ).length;
  const unsure = matching.filter(
    dose => dose.status.toLowerCase() === "unsure"
  ).length;
  return {
    scheduled,
    taken,
    missed,
    unsure,
    adherencePercent: scheduled ? Math.round((taken / scheduled) * 100) : 0,
  };
}

function buildCheckinMetric(
  checkins: readonly ReportCheckinSource[],
  calls: readonly ReportCallSource[]
): ReportCheckinMetric {
  const answered = checkins.filter(item => item.answered !== false).length;
  // Seeded historical check-ins may not have call links. In that case, do not
  // infer missed calls from an unrelated call history: report observed check-ins.
  const hasSoundCallLinks =
    calls.length > 0 &&
    checkins.some(
      checkin =>
        typeof checkin.callId === "string" &&
        calls.some(call => call.id === checkin.callId)
    );
  return {
    answered,
    total: hasSoundCallLinks ? calls.length : checkins.length,
    denominator: hasSoundCallLinks ? "calls" : "checkins",
  };
}

function redactSeniorContent(
  source: MemberSeniorReportSource,
  privacy: ReportPrivacyProjection
): MemberSeniorReportContent {
  const medicines = source.medicines
    .slice(0, REPORT_LIMITS.medicines)
    .map(medicine => ({
      medicineId: medicine.medicineId,
      name: boundedText(medicine.name),
      doseCounts: doseCounts(source.doses, medicine.medicineId),
    }));
  const moods = source.moods.slice(0, REPORT_LIMITS.moods).map(mood => ({
    day: boundedText(mood.day),
    mood: boundedText(mood.mood),
    words: mood.words
      .map(word => boundedText(word))
      .filter(Boolean)
      .slice(0, REPORT_LIMITS.moodWordsPerDay),
  }));
  const alerts = source.alerts.slice(0, REPORT_LIMITS.alerts).map(alert => ({
    summary: boundedText(alert.summary),
    status: boundedText(alert.status),
    resolution: alert.resolution ? boundedText(alert.resolution) : null,
  }));
  const bookings = source.bookings
    .slice(0, REPORT_LIMITS.bookings)
    .map(booking => ({
      service: boundedText(booking.service),
      status: boundedText(booking.status),
      slot: boundedText(booking.slot),
    }));
  const messages = source.messages
    .filter(
      message => !message.direction || message.direction === "from_senior"
    )
    .slice(0, REPORT_LIMITS.messages)
    .map(message => ({ body: boundedText(message.body) }))
    .filter(message => Boolean(message.body));

  return {
    seniorId: boundedText(source.seniorId),
    seniorLabel: boundedText(source.seniorLabel),
    checkins: privacy.checkins
      ? buildCheckinMetric(source.checkins, source.calls ?? [])
      : null,
    moodWords: privacy.moodWords ? moods : null,
    medsDoses: privacy.medsDoses ? medicines : null,
    alertsResolution: privacy.alertsResolution ? alerts : null,
    bookings: privacy.bookings ? bookings : null,
    messages: privacy.messages ? messages : null,
    coordinatorNote: privacy.coordinatorNote
      ? source.coordinatorNote
        ? boundedText(source.coordinatorNote)
        : null
      : null,
  };
}

export function buildMemberReportDocument(
  weekStart: string,
  generatedAt: Date | string,
  sources: readonly MemberSeniorReportSource[],
  privacyBySenior: ReadonlyMap<string, ReportPrivacyProjection>
): MemberReportDocument | null {
  if (sources.length > REPORT_LIMITS.seniors) return null;
  const seniors: MemberSeniorReportContent[] = [];
  for (const source of sources) {
    const privacy = privacyBySenior.get(source.seniorId);
    if (!privacy) return null;
    seniors.push(redactSeniorContent(source, privacy));
  }
  return {
    version: MEMBER_REPORT_VERSION,
    weekStart,
    generatedAt:
      typeof generatedAt === "string" ? generatedAt : generatedAt.toISOString(),
    seniors,
  };
}

function isString(value: unknown): value is string {
  return typeof value === "string" && value.length <= REPORT_LIMITS.text;
}

function isCheckinMetric(value: unknown): value is ReportCheckinMetric {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (
    Number.isInteger(item.answered) &&
    Number.isInteger(item.total) &&
    typeof item.denominator === "string" &&
    (item.denominator === "checkins" || item.denominator === "calls")
  );
}

function isSeniorContent(value: unknown): value is MemberSeniorReportContent {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  const moods = item.moodWords;
  const medicines = item.medsDoses;
  const alerts = item.alertsResolution;
  const bookings = item.bookings;
  const messages = item.messages;
  return (
    isString(item.seniorId) &&
    isString(item.seniorLabel) &&
    (item.checkins === null || isCheckinMetric(item.checkins)) &&
    (moods === null ||
      (Array.isArray(moods) &&
        moods.length <= REPORT_LIMITS.moods &&
        moods.every(mood => {
          if (!mood || typeof mood !== "object") return false;
          const item = mood as Record<string, unknown>;
          const words = item.words;
          return (
            isString(item.day) &&
            isString(item.mood) &&
            Array.isArray(words) &&
            words.length <= REPORT_LIMITS.moodWordsPerDay &&
            words.every(isString)
          );
        }))) &&
    (medicines === null ||
      (Array.isArray(medicines) &&
        medicines.length <= REPORT_LIMITS.medicines &&
        medicines.every(
          medicine =>
            medicine &&
            typeof medicine === "object" &&
            isString((medicine as Record<string, unknown>).medicineId) &&
            isString((medicine as Record<string, unknown>).name) &&
            isDoseCounts((medicine as Record<string, unknown>).doseCounts)
        ))) &&
    (alerts === null ||
      (Array.isArray(alerts) &&
        alerts.length <= REPORT_LIMITS.alerts &&
        alerts.every(
          alert =>
            alert &&
            typeof alert === "object" &&
            isString((alert as Record<string, unknown>).summary) &&
            isString((alert as Record<string, unknown>).status) &&
            ((alert as Record<string, unknown>).resolution === null ||
              isString((alert as Record<string, unknown>).resolution))
        ))) &&
    (bookings === null ||
      (Array.isArray(bookings) &&
        bookings.length <= REPORT_LIMITS.bookings &&
        bookings.every(
          booking =>
            booking &&
            typeof booking === "object" &&
            isString((booking as Record<string, unknown>).service) &&
            isString((booking as Record<string, unknown>).status) &&
            isString((booking as Record<string, unknown>).slot)
        ))) &&
    (messages === null ||
      (Array.isArray(messages) &&
        messages.length <= REPORT_LIMITS.messages &&
        messages.every(
          message =>
            message &&
            typeof message === "object" &&
            isString((message as Record<string, unknown>).body)
        ))) &&
    (item.coordinatorNote === null || isString(item.coordinatorNote))
  );
}

function isDoseCounts(value: unknown): value is ReportDoseCounts {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).every(
    item => typeof item === "number" && Number.isFinite(item) && item >= 0
  );
}

function isReportDocument(value: unknown): value is MemberReportDocument {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (
    item.version === MEMBER_REPORT_VERSION &&
    isString(item.weekStart) &&
    isString(item.generatedAt) &&
    Array.isArray(item.seniors) &&
    item.seniors.length <= REPORT_LIMITS.seniors &&
    item.seniors.every(isSeniorContent)
  );
}

export function projectMemberReportDocument(
  stored: unknown,
  privacyBySenior: ReadonlyMap<string, ReportPrivacyProjection>
): MemberReportDocument | null {
  if (!isReportDocument(stored)) return null;
  const seniors: MemberSeniorReportContent[] = [];
  for (const source of stored.seniors) {
    const privacy = privacyBySenior.get(source.seniorId);
    if (!privacy) return null;
    // Reconstruct every field explicitly. A hidden category must not survive in
    // a nested array through an object spread or a stale historical snapshot.
    seniors.push({
      seniorId: source.seniorId,
      seniorLabel: source.seniorLabel,
      checkins:
        privacy.checkins && source.checkins ? { ...source.checkins } : null,
      moodWords:
        privacy.moodWords && source.moodWords
          ? source.moodWords.map(mood => ({
              day: mood.day,
              mood: mood.mood,
              words: mood.words.slice(0, REPORT_LIMITS.moodWordsPerDay),
            }))
          : null,
      medsDoses:
        privacy.medsDoses && source.medsDoses
          ? source.medsDoses.map(medicine => ({
              medicineId: medicine.medicineId,
              name: medicine.name,
              doseCounts: { ...medicine.doseCounts },
            }))
          : null,
      alertsResolution:
        privacy.alertsResolution && source.alertsResolution
          ? source.alertsResolution.map(alert => ({
              summary: alert.summary,
              status: alert.status,
              resolution: alert.resolution,
            }))
          : null,
      bookings:
        privacy.bookings && source.bookings
          ? source.bookings.map(booking => ({
              service: booking.service,
              status: booking.status,
              slot: booking.slot,
            }))
          : null,
      messages:
        privacy.messages && source.messages
          ? source.messages.map(message => ({ body: message.body }))
          : null,
      coordinatorNote: privacy.coordinatorNote ? source.coordinatorNote : null,
    });
  }
  return {
    version: MEMBER_REPORT_VERSION,
    weekStart: stored.weekStart,
    generatedAt: stored.generatedAt,
    seniors,
  };
}

export function projectLegacyReportFailClosed(
  hasRecipient: boolean,
  stored: unknown,
  privacyBySenior:
    | ReadonlyMap<string, ReportPrivacyProjection>
    | null
    | undefined
): MemberReportDocument | null {
  if (!hasRecipient || !privacyBySenior) return null;
  return projectMemberReportDocument(stored, privacyBySenior);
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

export function isValidReportTimeZone(
  timeZone: string | null | undefined
): timeZone is string {
  if (!timeZone) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format();
    return true;
  } catch {
    return false;
  }
}

function localDateOnly(
  date: Date,
  timeZone: string
): { year: number; month: number; day: number } {
  const parts = localParts(date, timeZone);
  return { year: parts.year, month: parts.month, day: parts.day };
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function shiftCalendarDate(
  date: { year: number; month: number; day: number },
  days: number
): { year: number; month: number; day: number } {
  const shifted = new Date(
    Date.UTC(date.year, date.month - 1, date.day + days)
  );
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

export function localWeekStart(date: Date, timeZone: string): string {
  if (!isValidReportTimeZone(timeZone))
    throw new RangeError("Invalid report timezone");
  const current = localDateOnly(date, timeZone);
  const day = new Date(
    Date.UTC(current.year, current.month - 1, current.day)
  ).getUTCDay();
  const mondayOffset = day === MEMBER_REPORT_DELIVERY_WEEKDAY ? -6 : 1 - day;
  const monday = shiftCalendarDate(current, mondayOffset);
  return isoDate(monday.year, monday.month, monday.day);
}

export function zonedLocalDateTimeToUtc(
  date: string,
  hour: number,
  minute: number,
  timeZone: string
): Date {
  if (!isValidReportTimeZone(timeZone))
    throw new RangeError("Invalid report timezone");
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new RangeError("Invalid ISO date");
  const wanted = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    hour,
    minute,
    0,
    0
  );
  const observed = localParts(new Date(wanted), timeZone);
  const observedAsUtc = Date.UTC(
    observed.year,
    observed.month - 1,
    observed.day,
    observed.hour,
    observed.minute,
    observed.second
  );
  const result = new Date(wanted - (observedAsUtc - wanted));
  const check = localParts(result, timeZone);
  if (
    check.year !== Number(match[1]) ||
    check.month !== Number(match[2]) ||
    check.day !== Number(match[3]) ||
    check.hour !== hour ||
    check.minute !== minute
  ) {
    throw new RangeError("Requested local time does not exist in timezone");
  }
  return result;
}

export function memberReportDeliveryAt(
  weekStart: string,
  timeZone: string
): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(weekStart);
  if (!match) throw new RangeError("Invalid week start");
  const sunday = shiftCalendarDate(
    { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) },
    6
  );
  return zonedLocalDateTimeToUtc(
    isoDate(sunday.year, sunday.month, sunday.day),
    MEMBER_REPORT_DELIVERY_HOUR,
    0,
    timeZone
  );
}

export function isSundayAtSevenPm(date: Date, timeZone: string): boolean {
  if (!isValidReportTimeZone(timeZone)) return false;
  const parts = localParts(date, timeZone);
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(date);
  return (
    weekday === "Sun" &&
    parts.hour === MEMBER_REPORT_DELIVERY_HOUR &&
    parts.minute === 0
  );
}

function boundedNumericUserId(userId: number | string): string {
  const value = typeof userId === "number" ? String(userId) : userId.trim();
  if (!/^\d+$/.test(value)) throw new RangeError("User id must be numeric");
  const numeric = Number(value);
  if (!Number.isSafeInteger(numeric) || numeric < 1 || numeric > 2147483647)
    throw new RangeError("User id is outside the supported range");
  return String(numeric);
}

function boundedWeekStart(weekStart: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart))
    throw new RangeError("Invalid week start");
  return weekStart;
}

function recipientIdentity(userId: number | string, weekStart: string): string {
  return `${boundedNumericUserId(userId)}-${boundedWeekStart(weekStart)}`;
}

/** Stable, bounded, unambiguous idempotency key: numeric recipient + local week. */
export function memberReportId(
  userId: number | string,
  weekStart: string
): string {
  return `member-report-${recipientIdentity(userId, weekStart)}`;
}

export function reportRecipientId(
  userId: number | string,
  weekStart: string
): string {
  return `report-recipient-${recipientIdentity(userId, weekStart)}`;
}

export function reportEmailOutboxId(
  userId: number | string,
  weekStart: string
): string {
  return `report-email-${recipientIdentity(userId, weekStart)}`;
}
