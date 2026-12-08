/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { newPasswordSchema } from "../shared/passwordPolicy";
import { registerMemberSharingRoutes } from "./member-sharing";
import { registerConsentOnboardingRoutes } from "./consent-onboarding";
import { currentMemberScope, currentMemberScopes } from "./privacy";
import { currentMemberReportProjection } from "./member-reports";
import { loadApprovedCallScript } from "./approved-call-script";
import { isDemoModeEnabled, isPublicDemoSimulatorSlug } from "./demo-mode";
import { canFinalizeCall, canStartCall } from "./call-lifecycle";
import { decideBookingLifecycleTransition } from "./booking-lifecycle";
import {
  memberAlertReference,
  memberNotificationReference,
} from "./alert-references";
import {
  filterBookingsByVisibleHealthNotes,
  mixedCareDetailsAllowed,
  URGENT_NOTIFICATION,
} from "../shared/privacy";
import { registerPushRoutes, sendUserPush } from "./push";
import {
  escalationJobRows,
  isValidMedicineTime,
  stableJobId,
} from "./domain/jobs";
import {
  detectRedFlag,
  detectMedicalQuestion,
  detectPrivacyRequest,
  emergencyReply,
  pauseCallsReply,
  extractCheckin,
} from "../shared/callEngine";
import type { Express, Request, Response, NextFunction } from "express";
import { randomUUID, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { and, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "./db";
import { hashToken, encryptSensitive } from "./security";
import {
  claimAffectedOne,
  fromCallSnapshot,
  toCallSnapshot,
} from "./security-races";
import {
  alerts,
  bookings,
  calls,
  checkins,
  doses,
  families,
  invites,
  jobs,
  medicines,
  messages,
  needs,
  notifications,
  passwordResets,
  reports,
  seniorConsents,
  seniors,
  sessions,
  users,
  vendors,
  activity,
  type User,
} from "../drizzle/schema";
import { seedDemoData } from "../scripts/seed";

export const SESSION_COOKIE = "kj_session";
const SESSION_DAYS = 30;
const consentSchema = z.object({
  calls: z.boolean().optional(),
  recordings: z.boolean().optional(),
  mood: z.boolean().optional(),
  medicines: z.boolean().optional(),
  messages: z.boolean().optional(),
  healthNotes: z.boolean().optional(),
});
const medicineTimeSchema = z
  .string()
  .refine(isValidMedicineTime, "Expected a valid 24-hour HH:mm time");
const id = () => randomUUID();
const now = () => new Date();
const parseCookie = (header: string | undefined, name: string) =>
  header
    ?.split(";")
    .map(x => x.trim())
    .find(x => x.startsWith(`${name}=`))
    ?.slice(name.length + 1);
const demoOnly = (u: User) =>
  u.familyId?.startsWith("family-") || u.email?.endsWith(".demo");

type AuthRequest = Request & { authUser?: User };
type Role =
  | "platform_admin"
  | "coordinator_lead"
  | "coordinator"
  | "family_admin"
  | "family_member"
  | "vendor";
const roles = new Set<Role>([
  "platform_admin",
  "coordinator_lead",
  "coordinator",
  "family_admin",
  "family_member",
  "vendor",
]);
const dbOr503 = async (res: Response) => {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: "Database unavailable" });
    return null;
  }
  return db;
};
const iso = (d: Date | null | undefined) => d?.toISOString() ?? null;

function cookieOptions(req: Request) {
  const secure = req.secure || req.headers["x-forwarded-proto"] === "https";
  return {
    httpOnly: true,
    path: "/",
    sameSite: secure ? ("none" as const) : ("lax" as const),
    secure,
  };
}
function publicUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.appRole,
    familyId: user.familyId,
    timeZone: user.timeZone,
  };
}
async function createSession(
  userId: number,
  req: Request,
  res: Response,
  appRole?: string
) {
  const raw = randomUUID() + randomUUID();
  const lifetime =
    appRole === "coordinator" || appRole === "coordinator_lead"
      ? 12 * 3600000
      : SESSION_DAYS * 86400000;
  const expiresAt = new Date(Date.now() + lifetime);
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db
    .insert(sessions)
    .values({ id: id(), userId, tokenHash: hashToken(raw), expiresAt });
  res.cookie(SESSION_COOKIE, raw, { ...cookieOptions(req), maxAge: lifetime });
  return raw;
}
async function authUser(req: AuthRequest) {
  const raw = parseCookie(req.headers.cookie, SESSION_COOKIE);
  if (!raw) return undefined;
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, hashToken(raw))))
    .limit(1);
  const row = rows[0];
  if (
    !row ||
    row.session.expiresAt < now() ||
    (row.user.lockedUntil && row.user.lockedUntil > now())
  )
    return undefined;
  return row.user;
}
function role(user: User): Role {
  return roles.has(user.appRole as Role)
    ? (user.appRole as Role)
    : "family_member";
}

async function visibleFamilyIds(user: User) {
  const db = await getDb();
  if (!db) return [] as string[];
  if (role(user) === "coordinator_lead")
    return (await db.select({ id: families.id }).from(families)).map(x => x.id);
  if (role(user) === "family_admin" || role(user) === "family_member")
    return user.familyId ? [user.familyId] : [];
  if (role(user) === "coordinator")
    return (
      await db
        .select({ id: families.id })
        .from(families)
        .where(eq(families.coordinatorId, user.openId))
    ).map(x => x.id);
  return [];
}
async function visibleSenior(user: User, seniorId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const ids = await visibleFamilyIds(user);
  const rows = await db
    .select()
    .from(seniors)
    .where(
      and(
        eq(seniors.id, seniorId),
        ids.length ? inArray(seniors.familyId, ids) : eq(seniors.id, "__none__")
      )
    )
    .limit(1);
  return rows[0];
}
function isFamilyRole(user: User) {
  return role(user) === "family_admin" || role(user) === "family_member";
}
async function visibleAlertForAction(user: User, reference: string) {
  const db = await getDb();
  if (!db) return undefined;
  const familyIds = await visibleFamilyIds(user);
  if (!familyIds.length) return undefined;
  const scopedSeniors = await db
    .select({ id: seniors.id })
    .from(seniors)
    .where(inArray(seniors.familyId, familyIds));
  if (!scopedSeniors.length) return undefined;
  const scopedAlerts = await db
    .select()
    .from(alerts)
    .where(
      inArray(
        alerts.seniorId,
        scopedSeniors.map(senior => senior.id)
      )
    );
  return scopedAlerts.find(
    alert =>
      alert.id === reference ||
      (isFamilyRole(user) && memberAlertReference(alert.id) === reference)
  );
}
/** Public fixtures remain allowlisted. Private parents require an assigned coordinator. */
async function simulatorSenior(req: AuthRequest, slug: string) {
  if (isPublicDemoSimulatorSlug(slug)) {
    if (!isDemoModeEnabled()) return undefined;
    const db = await getDb();
    return db
      ? (
          await db
            .select()
            .from(seniors)
            .where(eq(seniors.id, `senior-${slug}`))
            .limit(1)
        )[0]
      : undefined;
  }
  const user = req.authUser;
  if (!user || !["coordinator", "coordinator_lead"].includes(role(user)))
    return undefined;
  return visibleSenior(user, slug);
}
function ensureRole(user: User, allowed: Role[]) {
  if (!allowed.includes(role(user))) {
    const e = new Error("Forbidden");
    (e as Error & { status?: number }).status = 403;
    throw e;
  }
}

async function scriptForSenior(
  senior: typeof seniors.$inferSelect,
  language?: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const med = await db
    .select()
    .from(medicines)
    .where(eq(medicines.seniorId, senior.id));
  const members = await db
    .select()
    .from(users)
    .where(eq(users.familyId, senior.familyId));
  const loaded = await loadApprovedCallScript(
    language ?? senior.language,
    senior.name,
    med.map(m => m.name),
    members.map(m => m.name ?? "Family")
  );
  if (loaded.source !== "approved") {
    const error = new Error(
      "No approved script is available for this language."
    );
    Object.assign(error, { status: 503 });
    throw error;
  }
  return {
    steps: loaded.steps,
    med,
    scriptMetadata: loaded.metadata,
  };
}
async function state(req: AuthRequest, res: Response) {
  const db = await dbOr503(res);
  if (!db || !req.authUser) return;
  const user = req.authUser;
  if (role(user) === "vendor") {
    const vendorId = user.familyId ?? "__none__";
    const ownBookings = await db
      .select()
      .from(bookings)
      .where(eq(bookings.vendorId, vendorId));
    const ids = ownBookings.map(x => x.seniorId);
    const ownSeniors = ids.length
      ? await db.select().from(seniors).where(inArray(seniors.id, ids))
      : [];
    const ownVendor = await db
      .select()
      .from(vendors)
      .where(eq(vendors.id, vendorId));
    return res.json({
      user: publicUser(user),
      families: [],
      seniors: ownSeniors.map(x => ({
        id: x.id,
        familyId: x.familyId,
        name: x.name,
        age: x.age,
        area: x.area,
        language: x.language,
        callWindow: null,
        pausedUntil: null,
        consent: {
          calls: false,
          recordings: false,
          mood: false,
          medicines: false,
          messages: false,
          healthNotes: false,
        },
        coordinator: null,
      })),
      medicines: [],
      doses: [],
      checkins: [],
      alerts: [],
      needs: [],
      vendors: ownVendor,
      bookings: ownBookings,
      reports: [],
      messages: [],
      activity: [],
      notifications: [],
    });
  }
  const familyIds = await visibleFamilyIds(user);
  const fams = familyIds.length
    ? await db.select().from(families).where(inArray(families.id, familyIds))
    : [];
  const currentCoordinatorByFamily = new Map(
    fams.map(family => [family.id, family.coordinatorId])
  );
  const seniorRows = familyIds.length
    ? await db
        .select()
        .from(seniors)
        .where(inArray(seniors.familyId, familyIds))
    : [];
  const seniorIds = seniorRows.map(x => x.id);
  const familyMember = isFamilyRole(user);
  const [
    medRows,
    doseRows,
    checkRows,
    alertRows,
    needRows,
    bookRows,
    reportRows,
    msgRows,
    activityRows,
    notifRows,
    vendorRows,
  ] = await Promise.all([
    seniorIds.length
      ? db
          .select()
          .from(medicines)
          .where(inArray(medicines.seniorId, seniorIds))
      : [],
    seniorIds.length
      ? db
          .select({ d: doses })
          .from(doses)
          .innerJoin(medicines, eq(doses.medicineId, medicines.id))
          .where(inArray(medicines.seniorId, seniorIds))
          .then(x => x.map(r => r.d))
      : [],
    seniorIds.length
      ? db
          .select()
          .from(checkins)
          .where(inArray(checkins.seniorId, seniorIds))
          .orderBy(desc(checkins.createdAt))
          .limit(200)
      : [],
    seniorIds.length
      ? db
          .select()
          .from(alerts)
          .where(inArray(alerts.seniorId, seniorIds))
          .orderBy(desc(alerts.createdAt))
      : [],
    seniorIds.length
      ? db.select().from(needs).where(inArray(needs.seniorId, seniorIds))
      : [],
    seniorIds.length
      ? db.select().from(bookings).where(inArray(bookings.seniorId, seniorIds))
      : [],
    familyIds.length
      ? db
          .select()
          .from(reports)
          .where(inArray(reports.familyId, familyIds))
          .orderBy(desc(reports.createdAt))
      : [],
    seniorIds.length
      ? db
          .select()
          .from(messages)
          .where(inArray(messages.seniorId, seniorIds))
          .orderBy(desc(messages.createdAt))
      : [],
    familyIds.length
      ? db
          .select()
          .from(activity)
          .where(inArray(activity.familyId, familyIds))
          .orderBy(desc(activity.createdAt))
          .limit(100)
      : [],
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(100),
    role(user) === "coordinator_lead" ||
    role(user) === "coordinator" ||
    role(user) === "platform_admin"
      ? db.select().from(vendors)
      : db.select().from(vendors).where(eq(vendors.verified, true)),
  ]);
  const memberScopes = await currentMemberScopes(user, seniorRows);
  const visibleConsent = (s: (typeof seniorRows)[number]) =>
    (familyMember
      ? { ...s.consent, ...memberScopes.get(s.id) }
      : (s.consent ?? {})) as Record<string, boolean>;
  const seniorsOut = seniorRows.map(s => {
    const c = visibleConsent(s);
    const canSeeNotes = !familyMember || c.healthNotes;
    const coordinatorId = currentCoordinatorByFamily.get(s.familyId);
    return {
      id: s.id,
      familyId: s.familyId,
      name: s.name,
      age: s.age,
      area: s.area,
      language: s.language,
      callWindow: s.callWindow,
      pausedUntil: s.pausedUntil,
      consent: c,
      coordinator: coordinatorId
        ? {
            id: coordinatorId,
            name:
              coordinatorId === "u-coordinator"
                ? "Anita Coordinator"
                : "Coordinator",
          }
        : null,
      ...(canSeeNotes ? {} : {}),
    };
  });
  const allowed = (seniorId: string, key: string) => {
    const s = seniorRows.find(x => x.id === seniorId);
    return !familyMember || Boolean(s && visibleConsent(s)[key]);
  };
  const alertDetailsAllowed = (seniorId: string) =>
    !familyMember || mixedCareDetailsAllowed(memberScopes.get(seniorId));
  const checkinsOut = checkRows.map(x => ({
    ...x,
    transcript: [
      "recordings",
      "healthNotes",
      "mood",
      "medicines",
      "messages",
    ].every(key => allowed(x.seniorId, key))
      ? x.transcript
      : [],
    mood: allowed(x.seniorId, "mood") ? x.mood : "hidden",
    moodReason: allowed(x.seniorId, "mood") ? x.moodReason : null,
    message: allowed(x.seniorId, "messages") ? x.message : null,
    sleep: allowed(x.seniorId, "healthNotes") ? x.sleep : null,
    food: allowed(x.seniorId, "healthNotes") ? x.food : null,
    needs: allowed(x.seniorId, "healthNotes") ? x.needs : [],
  }));
  const medsOut = medRows.filter(x => allowed(x.seniorId, "medicines"));
  const medIds = new Set(medsOut.map(x => x.id));
  const reportOut = familyMember
    ? await Promise.all(
        reportRows.map(async report => {
          const content = await currentMemberReportProjection({
            userId: user.id,
            reportId: report.id,
          });
          return content
            ? {
                id: report.id,
                familyId: report.familyId,
                week: report.week,
                title: "Weekly care report",
                summary: "Your recipient-specific report is ready.",
                answered: 0,
                total: 0,
                adherence: null,
                coordinatorNote: null,
                content,
                timeZone: user.timeZone ?? "Asia/Kolkata",
              }
            : {
                id: report.id,
                familyId: report.familyId,
                week: report.week,
                title: "Weekly report unavailable",
                summary:
                  "This report is not available until a recipient-specific copy is generated.",
                answered: 0,
                total: 0,
                adherence: null,
                coordinatorNote: null,
                content: null,
                timeZone: user.timeZone ?? "Asia/Kolkata",
              };
        })
      )
    : reportRows;
  return res.json({
    user: publicUser(user),
    families: fams.map(x => ({
      id: x.id,
      name: x.name,
      coordinatorId: x.coordinatorId,
    })),
    seniors: seniorsOut,
    medicines: medsOut,
    doses: doseRows.filter(x => medIds.has(x.medicineId)),
    checkins: checkinsOut,
    alerts: alertRows.map(a =>
      alertDetailsAllowed(a.seniorId)
        ? { ...a, id: familyMember ? memberAlertReference(a.id) : a.id }
        : {
            ...a,
            id: memberAlertReference(a.id),
            summary:
              a.level === "urgent"
                ? "Urgent: please contact your parent and coordinator now. Call 112 if immediate help is needed. Further details are private."
                : "Your parent has chosen not to share the details of this care update.",
            resolution: null,
          }
    ),
    needs: needRows.map(n =>
      allowed(n.seniorId, "healthNotes")
        ? n
        : {
            ...n,
            kind: "Private care request",
            details: "Your parent has chosen not to share these details.",
          }
    ),
    vendors: vendorRows,
    bookings: filterBookingsByVisibleHealthNotes(
      bookRows,
      seniorId => !familyMember || allowed(seniorId, "healthNotes")
    ),
    reports: reportOut,
    messages: msgRows.filter(x => allowed(x.seniorId, "messages")),
    activity: familyMember
      ? activityRows.map(a => ({ ...a, details: null }))
      : activityRows,
    notifications: notifRows.map(n => {
      const a = alertRows.find(a => a.id === n.alertId);
      return familyMember && (!a || !alertDetailsAllowed(a.seniorId))
        ? {
            ...n,
            id: memberNotificationReference(n.id),
            alertId: n.alertId ? memberAlertReference(n.alertId) : null,
            title: a?.level === "urgent" ? "Urgent care alert" : "Care update",
            body:
              a?.level === "urgent"
                ? "Urgent: please contact your parent and coordinator now. Call 112 for immediate help."
                : "A private care update is available to your coordinator.",
          }
        : familyMember
          ? {
              ...n,
              id: memberNotificationReference(n.id),
              alertId: n.alertId ? memberAlertReference(n.alertId) : null,
            }
          : n;
    }),
  });
}

export function registerRestRoutes(app: Express) {
  app.use("/api/v1", (req: AuthRequest, res: Response, next: NextFunction) => {
    res.setHeader("X-Built-By", "mydesignnexus");
    const originalJson = res.json.bind(res);
    (res as Response & { json: (body: unknown) => Response }).json = (
      body: unknown
    ) => {
      if (
        body &&
        typeof body === "object" &&
        typeof (body as { error?: unknown }).error === "string"
      )
        return originalJson({
          error: {
            code: `HTTP_${res.statusCode}`,
            message: (body as { error: string }).error,
          },
        });
      return originalJson(body);
    };
    authUser(req)
      .then(user => {
        req.authUser = user;
        next();
      })
      .catch(next);
  });
  const requireAuth = (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.authUser)
      return res.status(401).json({ error: "Authentication required" });
    next();
  };
  const handle =
    (fn: (req: AuthRequest, res: Response) => Promise<unknown>) =>
    (req: AuthRequest, res: Response) =>
      fn(req, res).catch(error => {
        const status =
          error instanceof z.ZodError
            ? 400
            : ((error as { status?: number }).status ?? 500);
        res.status(status).json({
          error:
            error instanceof z.ZodError
              ? error.issues
                  .map(i => `${i.path.join(".")}: ${i.message}`)
                  .join("; ")
              : status < 500 && error instanceof Error
                ? error.message
                : "This request could not be saved. Please try again.",
        });
      });

  registerPushRoutes(app, {
    authMiddleware: requireAuth,
    getUser: req => (req as AuthRequest).authUser,
  });
  const sensitive = (req: AuthRequest, res: Response, next: NextFunction) => {
    const raw = parseCookie(req.headers.cookie, SESSION_COOKIE);
    getDb()
      .then(async db => {
        const session =
          db && raw
            ? (
                await db
                  .select()
                  .from(sessions)
                  .where(eq(sessions.tokenHash, hashToken(raw)))
                  .limit(1)
              )[0]
            : null;
        if (!session?.stepUpUntil || session.stepUpUntil < now())
          return res.status(428).json({
            error: "Please confirm your password for this sensitive action.",
          });
        next();
      })
      .catch(next);
  };
  registerMemberSharingRoutes(app, { requireAuth, sensitive, visibleSenior });
  registerConsentOnboardingRoutes(app, {
    requireAuth,
    sensitive,
    visibleSenior,
  });
  app.post(
    "/api/v1/auth/step-up",
    requireAuth,
    handle(async (req, res) => {
      const body = z.object({ password: z.string().min(1) }).parse(req.body);
      const db = await dbOr503(res);
      if (!db) return;
      if (
        !req.authUser?.passwordHash ||
        !(await bcrypt.compare(body.password, req.authUser.passwordHash))
      )
        return res
          .status(401)
          .json({ error: "That password did not match. Please try again." });
      const raw = parseCookie(req.headers.cookie, SESSION_COOKIE)!;
      const stepUpUntil = new Date(Date.now() + 600000);
      await db
        .update(sessions)
        .set({ stepUpUntil })
        .where(eq(sessions.tokenHash, hashToken(raw)));
      return res.json({ ok: true, validUntil: stepUpUntil.toISOString() });
    })
  );
  app.get(
    "/api/v1/public-preview",
    handle(async (_req, res) => {
      if (!isDemoModeEnabled())
        return res.status(404).json({ error: "Preview not found" });
      const db = await dbOr503(res);
      if (!db) return;
      const senior = (
        await db
          .select()
          .from(seniors)
          .where(eq(seniors.id, "senior-lakshmi"))
          .limit(1)
      )[0];
      const latest = senior
        ? (
            await db
              .select()
              .from(checkins)
              .where(eq(checkins.seniorId, senior.id))
              .orderBy(desc(checkins.createdAt))
              .limit(1)
          )[0]
        : undefined;
      const med = senior
        ? await db
            .select()
            .from(medicines)
            .where(eq(medicines.seniorId, senior.id))
        : [];
      const medIds = med.map(x => x.id);
      const cutoff = new Date(Date.now() - 7 * 86400000);
      const ds = medIds.length
        ? await db
            .select()
            .from(doses)
            .where(and(inArray(doses.medicineId, medIds)))
        : [];
      const recent = ds.filter(x => x.scheduledAt >= cutoff);
      return res.json({
        period: "last7days",
        senior: {
          name: senior?.name ?? "Lakshmi",
          area: senior?.area ?? "Hassan",
        },
        checkin: {
          mood: latest?.mood ?? "good",
          createdAt: iso(latest?.createdAt) ?? iso(now()),
          message: latest?.message ?? "Please call me this evening.",
        },
        taken: recent.filter(x => x.status === "taken").length,
        total: recent.length,
      });
    })
  );
  app.get(
    "/api/v1/simulator/:slug",
    handle(async (req, res) => {
      const db = await dbOr503(res);
      if (!db) return;
      const slug = String(req.params.slug);
      const senior = await simulatorSenior(req, slug);
      if (!senior) return res.status(404).json({ error: "Senior not found" });
      const med = await db
        .select()
        .from(medicines)
        .where(eq(medicines.seniorId, senior.id));
      return res.json({
        senior: {
          id: senior.id,
          name: senior.name,
          language: senior.language,
          area: senior.area,
          pausedUntil: iso(senior.pausedUntil),
          consent: senior.consent,
        },
        script: (await scriptForSenior(senior)).steps.map(step => ({
          ...step,
          choices: Object.values(step.choices).filter(Boolean),
        })),
        medicines: med.map(x => ({
          id: x.id,
          name: x.name,
          strength: x.strength,
          times: x.times,
        })),
      });
    })
  );

  app.post(
    "/api/v1/auth/login",
    handle(async (req, res) => {
      const body = z
        .object({ email: z.string().email(), password: z.string().min(1) })
        .parse(req.body);
      const db = await dbOr503(res);
      if (!db) return;
      const row = (
        await db
          .select()
          .from(users)
          .where(eq(users.email, body.email.toLowerCase()))
          .limit(1)
      )[0];
      if (!row)
        return res.status(401).json({ error: "Invalid email or password" });
      if (row.lockedUntil && row.lockedUntil > now())
        return res.status(423).json({ error: "Account temporarily locked" });
      const ok = row.passwordHash
        ? await bcrypt.compare(body.password, row.passwordHash)
        : false;
      if (!ok) {
        const failed = (row.failedLogins ?? 0) + 1;
        await db
          .update(users)
          .set({
            failedLogins: failed,
            lockedUntil: failed >= 5 ? new Date(Date.now() + 15 * 60000) : null,
          })
          .where(eq(users.id, row.id));
        return res.status(failed >= 5 ? 423 : 401).json({
          error:
            failed >= 5
              ? "Account temporarily locked"
              : "Invalid email or password",
        });
      }
      await db
        .update(users)
        .set({ failedLogins: 0, lockedUntil: null, lastSignedIn: now() })
        .where(eq(users.id, row.id));
      await createSession(row.id, req, res, row.appRole);
      return res.json({ user: publicUser(row) });
    })
  );
  app.get(
    "/api/v1/auth/me",
    handle(async (req, res) => {
      if (!req.authUser) return res.status(401).json({ user: null });
      return res.json({ user: publicUser(req.authUser) });
    })
  );
  app.post(
    "/api/v1/auth/logout",
    handle(async (req, res) => {
      const raw = parseCookie(req.headers.cookie, SESSION_COOKIE);
      const db = await dbOr503(res);
      if (db && raw)
        await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(raw)));
      res.clearCookie(SESSION_COOKIE, cookieOptions(req));
      return res.json({ success: true });
    })
  );
  app.post(
    "/api/v1/auth/signup",
    handle(async (req, res) => {
      const body = z
        .object({
          name: z.string().min(2).max(160),
          email: z.string().email(),
          password: newPasswordSchema,
        })
        .parse(req.body);
      const db = await dbOr503(res);
      if (!db) return;
      const exists = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, body.email.toLowerCase()))
        .limit(1);
      if (exists.length)
        return res.status(409).json({ error: "Email already registered" });
      const familyId = `family-${id()}`;
      await db
        .insert(families)
        .values({ id: familyId, name: `${body.name} family`, plan: "demo" });
      const [created] = await db
        .insert(users)
        .values({
          familyId,
          openId: `signup-${id()}`,
          name: body.name,
          email: body.email.toLowerCase(),
          passwordHash: await bcrypt.hash(body.password, 12),
          appRole: "family_admin",
          role: "user",
          loginMethod: "password",
        })
        .$returningId();
      const user = (
        await db.select().from(users).where(eq(users.id, created.id)).limit(1)
      )[0];
      if (!user)
        return res.status(500).json({ error: "Could not create account" });
      await createSession(user.id, req, res, user.appRole);
      return res.status(201).json({ user: publicUser(user) });
    })
  );
  app.post(
    "/api/v1/auth/forgot-password",
    handle(async (req, res) => {
      const body = z.object({ email: z.string().email() }).parse(req.body);
      const db = await dbOr503(res);
      if (!db) return;
      const user = (
        await db
          .select()
          .from(users)
          .where(eq(users.email, body.email.toLowerCase()))
          .limit(1)
      )[0];
      if (!user) return res.json({ ok: true });
      const raw = randomUUID() + randomUUID();
      await db.insert(passwordResets).values({
        id: id(),
        userId: user.id,
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() + 1800000),
      });
      return res.json({
        ok: true,
        message:
          "Password reset delivery is simulated in this demonstration. No email was sent.",
        ...(user.email?.endsWith(".demo")
          ? { demoLink: `/reset-password/${raw}` }
          : {}),
      });
    })
  );
  app.post(
    "/api/v1/auth/reset-password",
    handle(async (req, res) => {
      const body = z
        .object({ token: z.string().min(20), password: newPasswordSchema })
        .parse(req.body);
      const db = await dbOr503(res);
      if (!db) return;
      const tokenHash = hashToken(body.token);
      const passwordHash = await bcrypt.hash(body.password, 12);
      const resetApplied = await db.transaction(async tx => {
        // Claim and consume in one conditional write. The row lock held by this
        // update makes two concurrent requests mutually exclusive; the user
        // update is in the same transaction so a failed write rolls the claim back.
        const claimed = await tx
          .update(passwordResets)
          .set({ usedAt: now() })
          .where(
            and(
              eq(passwordResets.tokenHash, tokenHash),
              isNull(passwordResets.usedAt),
              gt(passwordResets.expiresAt, now())
            )
          );
        if (!claimAffectedOne(claimed)) return false;
        const row = (
          await tx
            .select()
            .from(passwordResets)
            .where(eq(passwordResets.tokenHash, tokenHash))
            .limit(1)
        )[0];
        if (!row) throw new Error("Password reset claim disappeared");
        await tx
          .update(users)
          .set({ passwordHash, failedLogins: 0, lockedUntil: null })
          .where(eq(users.id, row.userId));
        return true;
      });
      if (!resetApplied)
        return res
          .status(400)
          .json({ error: "Reset link is invalid or expired" });
      return res.json({ ok: true });
    })
  );
  app.post(
    "/api/v1/auth/invite",
    handle(async (req, res) => {
      const db = await dbOr503(res);
      if (!db) return;
      if (typeof req.body?.token === "string") {
        const body = z
          .object({
            token: z.string().min(20),
            name: z.string().min(2).max(160),
            password: newPasswordSchema,
          })
          .parse(req.body);
        const tokenHash = hashToken(body.token);
        const passwordHash = await bcrypt.hash(body.password, 12);
        const createdId = await db.transaction(async tx => {
          // The conditional update is the single-use gate. It is deliberately
          // inside the same transaction as user creation, so only one request
          // can accept this invite even when both read it at the same time.
          const claimed = await tx
            .update(invites)
            .set({ usedAt: now() })
            .where(
              and(
                eq(invites.tokenHash, tokenHash),
                isNull(invites.usedAt),
                gt(invites.expiresAt, now())
              )
            );
          if (!claimAffectedOne(claimed)) return null;
          const invite = (
            await tx
              .select()
              .from(invites)
              .where(eq(invites.tokenHash, tokenHash))
              .limit(1)
          )[0];
          if (!invite) throw new Error("Invite claim disappeared");
          const emailExists = await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.email, invite.email))
            .limit(1);
          if (emailExists.length) {
            const error = new Error("Email already registered") as Error & {
              status?: number;
            };
            error.status = 409;
            throw error;
          }
          const [created] = await tx
            .insert(users)
            .values({
              openId: `invite-${id()}`,
              name: body.name,
              email: invite.email,
              familyId: invite.familyId,
              appRole: invite.role,
              role: "user",
              passwordHash,
              loginMethod: "password",
            })
            .$returningId();
          return created.id;
        });
        if (createdId == null)
          return res
            .status(400)
            .json({ error: "Invite is invalid or expired" });
        const user = (
          await db.select().from(users).where(eq(users.id, createdId)).limit(1)
        )[0];
        if (!user)
          return res.status(500).json({ error: "Could not accept invite" });
        await createSession(user.id, req, res, user.appRole);
        return res.status(201).json({ user: publicUser(user) });
      }
      if (!req.authUser)
        return res.status(401).json({ error: "Authentication required" });
      const user = req.authUser;
      ensureRole(user, ["family_admin", "coordinator", "coordinator_lead"]);
      const body = z
        .object({
          email: z.string().email(),
          role: z
            .enum(["family_member", "family_admin"])
            .default("family_member"),
        })
        .parse(req.body);
      if (!user.familyId)
        return res.status(400).json({ error: "No family scope" });
      const raw = randomUUID() + randomUUID();
      await db.insert(invites).values({
        id: id(),
        familyId: user.familyId,
        email: body.email.toLowerCase(),
        role: body.role,
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() + 7 * 86400000),
      });
      return res.status(201).json({ ok: true, demoLink: `/invite/${raw}` });
    })
  );
  app.post(
    "/api/v1/auth/accept-invite",
    handle(async (req, res) => {
      req.body = { ...(req.body ?? {}) };
      return res.redirect(307, "/api/v1/auth/invite");
    })
  );
  app.get("/api/v1/state", requireAuth, handle(state));

  app.post(
    "/api/v1/medicines",
    requireAuth,
    sensitive,
    handle(async (req, res) => {
      const user = req.authUser!;
      ensureRole(user, ["family_admin", "coordinator", "coordinator_lead"]);
      const body = z
        .object({
          seniorId: z.string(),
          name: z.string().min(1),
          strength: z.string().min(1),
          instructions: z.string().min(1),
          times: z.array(medicineTimeSchema).min(1),
          stock: z.number().int().min(0).default(0),
          critical: z.boolean().default(false),
        })
        .parse(req.body);
      const senior = await visibleSenior(user, body.seniorId);
      if (
        !senior ||
        (role(user) === "family_admin" &&
          !(await currentMemberScope(user, senior)).medicines)
      )
        return res.status(404).json({ error: "Senior not found" });
      const db = await dbOr503(res);
      if (!db) return;
      const row = { id: id(), ...body };
      await db.insert(medicines).values(row);
      return res.status(201).json(row);
    })
  );
  app.patch(
    "/api/v1/medicines/:id",
    requireAuth,
    sensitive,
    handle(async (req, res) => {
      const user = req.authUser!;
      ensureRole(user, ["family_admin", "coordinator", "coordinator_lead"]);
      const db = await dbOr503(res);
      if (!db) return;
      const med = (
        await db
          .select()
          .from(medicines)
          .where(eq(medicines.id, req.params.id))
          .limit(1)
      )[0];
      const senior = med && (await visibleSenior(user, med.seniorId));
      if (
        !med ||
        !senior ||
        (role(user) === "family_admin" &&
          !(await currentMemberScope(user, senior)).medicines)
      )
        return res.status(404).json({ error: "Medicine not found" });
      const body = z
        .object({
          name: z.string().min(1).optional(),
          strength: z.string().min(1).optional(),
          instructions: z.string().min(1).optional(),
          times: z.array(medicineTimeSchema).min(1).optional(),
          stock: z.number().int().min(0).optional(),
          critical: z.boolean().optional(),
        })
        .parse(req.body);
      await db.update(medicines).set(body).where(eq(medicines.id, med.id));
      return res.json({ ...med, ...body });
    })
  );
  app.post(
    "/api/v1/doses",
    requireAuth,
    handle(async (req, res) => {
      const user = req.authUser!;
      ensureRole(user, ["family_admin", "coordinator", "coordinator_lead"]);
      const body = z
        .object({
          medicineId: z.string(),
          status: z.enum(["taken", "missed", "unsure"]),
          scheduledAt: z.coerce.date().optional(),
        })
        .parse(req.body);
      const db = await dbOr503(res);
      if (!db) return;
      const med = (
        await db
          .select()
          .from(medicines)
          .where(eq(medicines.id, body.medicineId))
          .limit(1)
      )[0];
      const senior = med && (await visibleSenior(user, med.seniorId));
      if (
        !med ||
        !senior ||
        (role(user) === "family_admin" &&
          !(await currentMemberScope(user, senior)).medicines)
      )
        return res.status(404).json({ error: "Medicine not found" });
      const row = {
        id: id(),
        medicineId: body.medicineId,
        status: body.status,
        scheduledAt: body.scheduledAt ?? now(),
      };
      await db.insert(doses).values(row);
      return res.status(201).json(row);
    })
  );
  app.post(
    "/api/v1/alerts/:id/acknowledge",
    requireAuth,
    handle(async (req, res) => {
      const user = req.authUser!;
      ensureRole(user, ["coordinator", "coordinator_lead", "family_admin"]);
      const db = await dbOr503(res);
      if (!db) return;
      const a = await visibleAlertForAction(user, String(req.params.id));
      if (!a || !(await visibleSenior(user, a.seniorId)))
        return res.status(404).json({ error: "Alert not found" });
      const steps = [...(a.steps ?? [])];
      steps[0] = {
        ...(steps[0] ?? {
          name: user.name ?? "Responder",
          channel: "in-app",
          sentAt: now().toISOString(),
        }),
        acknowledgedAt: now().toISOString(),
      };
      await db
        .update(alerts)
        .set({ status: "acknowledged", steps })
        .where(eq(alerts.id, a.id));
      return res.json({
        id: isFamilyRole(user) ? memberAlertReference(a.id) : a.id,
        status: "acknowledged",
        steps,
      });
    })
  );
  app.post(
    "/api/v1/alerts/:id/resolve",
    requireAuth,
    handle(async (req, res) => {
      const user = req.authUser!;
      ensureRole(user, ["coordinator", "coordinator_lead", "family_admin"]);
      const body = z
        .object({ note: z.string().trim().min(3).max(2000) })
        .parse(req.body);
      const db = await dbOr503(res);
      if (!db) return;
      const a = await visibleAlertForAction(user, String(req.params.id));
      if (!a || !(await visibleSenior(user, a.seniorId)))
        return res.status(404).json({ error: "Alert not found" });
      await db
        .update(alerts)
        .set({ status: "resolved", resolution: body.note })
        .where(eq(alerts.id, a.id));
      return res.json({
        id: isFamilyRole(user) ? memberAlertReference(a.id) : a.id,
        status: "resolved",
      });
    })
  );
  app.post(
    "/api/v1/needs",
    requireAuth,
    handle(async (req, res) => {
      const user = req.authUser!;
      const body = z
        .object({
          seniorId: z.string(),
          kind: z.string().min(1).max(60),
          details: z.string().min(1).max(2000),
        })
        .parse(req.body);
      if (!(await visibleSenior(user, body.seniorId)))
        return res.status(404).json({ error: "Senior not found" });
      const db = await dbOr503(res);
      if (!db) return;
      const row = { id: id(), ...body, status: "requested" };
      await db.insert(needs).values(row);
      return res.status(201).json(row);
    })
  );
  app.post(
    "/api/v1/bookings",
    requireAuth,
    handle(async (req, res) => {
      const user = req.authUser!;
      const body = z
        .object({
          needId: z.string(),
          vendorId: z.string(),
          slot: z.string().min(1),
        })
        .parse(req.body);
      const db = await dbOr503(res);
      if (!db) return;
      const need = (
        await db.select().from(needs).where(eq(needs.id, body.needId)).limit(1)
      )[0];
      const vendor = (
        await db
          .select()
          .from(vendors)
          .where(and(eq(vendors.id, body.vendorId), eq(vendors.verified, true)))
          .limit(1)
      )[0];
      if (!need || !vendor || !(await visibleSenior(user, need.seniorId)))
        return res
          .status(404)
          .json({ error: "Need or verified vendor not found" });
      const row = {
        id: id(),
        seniorId: need.seniorId,
        needId: need.id,
        vendorId: vendor.id,
        service: need.kind,
        slot: body.slot,
        status: "requested",
        price: vendor.price,
        note: "Pay the provider directly.",
      };
      await db.insert(bookings).values(row);
      await db
        .update(needs)
        .set({ status: "booked" })
        .where(eq(needs.id, need.id));
      return res.status(201).json(
        isFamilyRole(user)
          ? {
              id: row.id,
              status: row.status,
              slot: row.slot,
              vendorId: row.vendorId,
              price: row.price,
            }
          : row
      );
    })
  );
  app.patch(
    "/api/v1/bookings/:id",
    requireAuth,
    handle(async (req, res) => {
      const user = req.authUser!;
      ensureRole(user, ["vendor", "coordinator", "coordinator_lead"]);
      const body = z
        .object({
          status: z
            .enum([
              "requested",
              "accepted",
              "declined",
              "completed",
              "cancelled",
            ])
            .optional(),
          note: z.string().trim().min(1).max(2000).optional(),
        })
        .parse(req.body);
      const db = await dbOr503(res);
      if (!db) return;
      const result = await db.transaction(async tx => {
        const booking = (
          await tx
            .select()
            .from(bookings)
            .where(eq(bookings.id, req.params.id))
            .for("update")
            .limit(1)
        )[0];
        if (!booking)
          return { status: 404, payload: { error: "Booking not found" } };
        const actorRole = role(user);
        let inCareScope = false;
        let familyId: string | null = null;
        if (actorRole !== "vendor") {
          const senior = (
            await tx
              .select()
              .from(seniors)
              .where(eq(seniors.id, booking.seniorId))
              .for("update")
              .limit(1)
          )[0];
          const family =
            senior &&
            (
              await tx
                .select()
                .from(families)
                .where(eq(families.id, senior.familyId))
                .for("update")
                .limit(1)
            )[0];
          inCareScope = Boolean(
            family &&
              (actorRole === "coordinator_lead" ||
                family.coordinatorId === user.openId)
          );
          familyId = senior?.familyId ?? null;
        }
        const decision = decideBookingLifecycleTransition({
          actor:
            actorRole === "vendor"
              ? { role: "vendor", vendorId: user.familyId }
              : {
                  role: actorRole as "coordinator" | "coordinator_lead",
                  inCareScope,
                },
          bookingVendorId: booking.vendorId,
          currentStatus: booking.status,
          targetStatus: body.status,
          note: body.note,
        });
        if (decision.status === "denied") {
          const missing =
            decision.code === "booking_not_owned" ||
            decision.code === "outside_care_scope";
          const invalid = [
            "missing_target_status",
            "completion_note_required",
            "provider_note_required",
            "note_not_allowed",
          ].includes(decision.code);
          return {
            status: missing ? 404 : invalid ? 400 : 409,
            payload: { error: missing ? "Booking not found" : decision.reason },
          };
        }
        const changes = {
          status: decision.targetStatus,
          ...(body.note === undefined ? {} : { note: body.note }),
        };
        await tx
          .update(bookings)
          .set(changes)
          .where(eq(bookings.id, booking.id));
        if (decision.targetStatus === "declined") {
          const otherActive = await tx
            .select({ id: bookings.id })
            .from(bookings)
            .where(
              and(
                eq(bookings.needId, booking.needId),
                inArray(bookings.status, ["requested", "accepted", "completed"])
              )
            )
            .limit(1);
          if (!otherActive.length)
            await tx
              .update(needs)
              .set({ status: "requested" })
              .where(eq(needs.id, booking.needId));
        } else if (decision.targetStatus === "completed") {
          await tx
            .update(needs)
            .set({ status: "completed" })
            .where(eq(needs.id, booking.needId));
        }
        await tx.insert(activity).values({
          id: id(),
          familyId,
          userId: user.id,
          action: "booking.status.changed",
          details: JSON.stringify({
            bookingId: booking.id,
            from: booking.status,
            to: decision.targetStatus,
          }),
        });
        return { status: 200, payload: { ...booking, ...changes } };
      });
      return res.status(result.status).json(result.payload);
    })
  );
  app.post(
    "/api/v1/messages",
    requireAuth,
    handle(async (req, res) => {
      const user = req.authUser!;
      const body = z
        .object({ seniorId: z.string(), body: z.string().min(1).max(4000) })
        .parse(req.body);
      if (!(await visibleSenior(user, body.seniorId)))
        return res.status(404).json({ error: "Senior not found" });
      const db = await dbOr503(res);
      if (!db) return;
      const row = {
        id: id(),
        seniorId: body.seniorId,
        body: body.body,
        direction: "to_senior",
      };
      await db.insert(messages).values(row);
      return res.status(201).json(row);
    })
  );
  app.patch(
    "/api/v1/seniors/:id",
    requireAuth,
    sensitive,
    handle(async (req, res) => {
      const user = req.authUser!;
      ensureRole(user, ["family_admin", "coordinator", "coordinator_lead"]);
      const senior = await visibleSenior(user, req.params.id);
      if (!senior) return res.status(404).json({ error: "Senior not found" });
      const body = z
        .object({
          pausedUntil: z.coerce.date().nullable().optional(),
          consent: consentSchema.optional(),
          language: z.string().max(16).optional(),
          reason: z.string().min(3).max(500).optional(),
          evidence: z.string().max(255).optional(),
        })
        .parse(req.body);
      if (body.consent && role(user) === "family_admin")
        return res.status(403).json({
          error: "Only a coordinator may record consent on a senior's behalf",
        });
      if (body.consent && !body.reason)
        return res
          .status(400)
          .json({ error: "Consent changes require a reason" });
      const db = await dbOr503(res);
      if (!db) return;
      const updated = await db.transaction(async tx => {
        const current = (
          await tx
            .select()
            .from(seniors)
            .where(eq(seniors.id, senior.id))
            .for("update")
            .limit(1)
        )[0];
        if (!current) return null;
        if (role(user) === "coordinator") {
          const family = (
            await tx
              .select({ coordinatorId: families.coordinatorId })
              .from(families)
              .where(eq(families.id, current.familyId))
              .for("update")
              .limit(1)
          )[0];
          if (family?.coordinatorId !== user.openId) return null;
        }
        const nextConsent = body.consent
          ? { ...(current.consent ?? {}), ...body.consent }
          : current.consent;
        await tx
          .update(seniors)
          .set({
            pausedUntil: body.pausedUntil,
            language: body.language,
            consent: nextConsent,
          })
          .where(eq(seniors.id, current.id));
        if (body.consent) {
          const withdrawn = Object.entries(body.consent).some(
            ([key, value]) => value === false && current.consent?.[key] === true
          );
          await tx.insert(seniorConsents).values({
            id: id(),
            seniorId: current.id,
            scope: nextConsent,
            givenBy: user.openId,
            evidence: body.evidence ?? body.reason,
            withdrawnAt: withdrawn ? now() : null,
          });
        }
        if (body.pausedUntil !== undefined)
          await tx.insert(activity).values({
            id: id(),
            familyId: current.familyId,
            userId: user.id,
            action: "senior.pause.changed",
            details: JSON.stringify({
              seniorId: current.id,
              pausedUntil: body.pausedUntil?.toISOString() ?? null,
            }),
          });
        return {
          ...current,
          consent: nextConsent,
          pausedUntil:
            body.pausedUntil === undefined
              ? current.pausedUntil
              : body.pausedUntil,
          language: body.language ?? current.language,
        };
      });
      if (!updated) return res.status(404).json({ error: "Senior not found" });
      return res.json({
        id: updated.id,
        name: updated.name,
        familyId: updated.familyId,
        pausedUntil: updated.pausedUntil,
        language: updated.language,
        consent:
          role(user) === "family_admin"
            ? {
                calls: updated.consent?.calls === true,
                ...(await currentMemberScope(user, updated)),
              }
            : updated.consent,
      });
    })
  );
  app.patch(
    "/api/v1/auth/settings",
    requireAuth,
    handle(async (req, res) => {
      const body = z
        .object({
          timeZone: z.string().max(80).optional(),
          language: z.string().max(16).optional(),
        })
        .parse(req.body);
      const db = await dbOr503(res);
      if (!db) return;
      await db.update(users).set(body).where(eq(users.id, req.authUser!.id));
      return res.json({ ...publicUser(req.authUser!), ...body });
    })
  );
  app.post(
    "/api/v1/demo/reset",
    requireAuth,
    sensitive,
    handle(async (req, res) => {
      ensureRole(req.authUser!, ["platform_admin"]);
      if (!demoOnly(req.authUser!))
        return res
          .status(403)
          .json({ error: "Demo reset is only available to demo accounts" });
      return res.json(await seedDemoData());
    })
  );
  app.get(
    "/api/v1/reports/:id/pdf",
    requireAuth,
    sensitive,
    handle(async (req, res) => {
      const db = await dbOr503(res);
      if (!db) return;
      const report = (
        await db
          .select()
          .from(reports)
          .where(eq(reports.id, req.params.id))
          .limit(1)
      )[0];
      if (
        !report ||
        !(await visibleFamilyIds(req.authUser!)).includes(report.familyId)
      )
        return res.status(404).json({ error: "Report not found" });
      const memberReport = isFamilyRole(req.authUser!)
        ? await currentMemberReportProjection({
            userId: req.authUser!.id,
            reportId: report.id,
          })
        : null;
      if (isFamilyRole(req.authUser!) && !memberReport)
        return res.status(404).json({ error: "Recipient report not found" });
      const pdf = await PDFDocument.create();
      const page = pdf.addPage([595, 842]);
      const font = await pdf.embedFont(StandardFonts.Helvetica);
      const reportSeniorRows = await db
        .select()
        .from(seniors)
        .where(inArray(seniors.familyId, [report.familyId]));
      const reportScopes = await currentMemberScopes(
        req.authUser!,
        reportSeniorRows
      );
      const reportClinical =
        !isFamilyRole(req.authUser!) ||
        reportSeniorRows.every(s =>
          ["healthNotes", "medicines", "mood", "messages"].every(key =>
            Boolean(
              (reportScopes.get(s.id) as Record<string, boolean> | undefined)?.[
                key
              ]
            )
          )
        );
      const pdfSummary = memberReport
        ? "This recipient report is generated from the information currently shared by the senior."
        : reportClinical
          ? report.summary
          : "Some details are not shared by the senior.";
      const pdfAdherence = memberReport
        ? "Details are shown by shared category below."
        : reportClinical
          ? `Medicine adherence: ${report.adherence}%`
          : "Medicine details are not shared by the senior.";
      page.drawText("Kaalaji — weekly care report", {
        x: 48,
        y: 780,
        size: 20,
        font,
        color: rgb(0.24, 0.42, 0.34),
      });
      page.drawText(memberReport ? "Weekly care report" : report.title, {
        x: 48,
        y: 742,
        size: 14,
        font,
      });
      page.drawText(pdfSummary, {
        x: 48,
        y: 705,
        size: 11,
        font,
        maxWidth: 490,
        lineHeight: 18,
      });
      page.drawText(
        memberReport
          ? "Recipient-specific details follow below."
          : `Check-ins answered: ${report.answered} of ${report.total}    ${pdfAdherence}`,
        { x: 48, y: 620, size: 11, font }
      );
      if (memberReport) {
        let y = 580;
        for (const senior of memberReport.seniors) {
          if (y < 150) break;
          page.drawText(senior.seniorLabel, { x: 48, y, size: 13, font });
          y -= 22;
          if (senior.checkins) {
            page.drawText(
              `Check-ins: ${senior.checkins.answered} of ${senior.checkins.total}`,
              { x: 60, y, size: 10, font }
            );
            y -= 18;
          }
          if (senior.moodWords) {
            page.drawText(`Mood days shared: ${senior.moodWords.length}`, {
              x: 60,
              y,
              size: 10,
              font,
            });
            y -= 18;
          }
          if (senior.medsDoses) {
            page.drawText(
              `Medicine categories shared: ${senior.medsDoses.length}`,
              { x: 60, y, size: 10, font }
            );
            y -= 18;
          }
          if (senior.alertsResolution) {
            page.drawText(
              `Care updates shared: ${senior.alertsResolution.length}`,
              { x: 60, y, size: 10, font }
            );
            y -= 18;
          }
          if (senior.bookings) {
            page.drawText(`Bookings shared: ${senior.bookings.length}`, {
              x: 60,
              y,
              size: 10,
              font,
            });
            y -= 18;
          }
          if (senior.messages) {
            page.drawText(`Messages shared: ${senior.messages.length}`, {
              x: 60,
              y,
              size: 10,
              font,
            });
            y -= 18;
          }
          y -= 8;
        }
      }
      page.drawText(
        "Design & developed by mydesignnexus — https://www.mydesignnexus.in/",
        { x: 48, y: 70, size: 8, font }
      );
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename=${report.id}.pdf`);
      return res.send(Buffer.from(await pdf.save()));
    })
  );

  app.post(
    "/api/v1/calls",
    requireAuth,
    handle(async (req, res) => {
      const user = req.authUser!;
      ensureRole(user, [
        "family_admin",
        "family_member",
        "coordinator",
        "coordinator_lead",
      ]);
      const body = z.object({ seniorId: z.string() }).parse(req.body);
      const senior = await visibleSenior(user, body.seniorId);
      if (!senior) return res.status(404).json({ error: "Senior not found" });
      if (
        senior.status !== "active" ||
        !senior.consent?.calls ||
        !senior.consent?.recordings
      )
        return res
          .status(403)
          .json({ error: "The senior has not consented to recorded calls" });
      if (senior.pausedUntil && senior.pausedUntil > now())
        return res
          .status(409)
          .json({ error: "Calls are paused for this senior" });
      return res.json({
        simulator: `/phone/${senior.id.replace(/^senior-/, "")}`,
      });
    })
  );
  app.post(
    "/api/v1/simulator/:slug/start",
    handle(async (req, res) => {
      const db = await dbOr503(res);
      if (!db) return;
      const slug = String(req.params.slug);
      const senior = await simulatorSenior(req, slug);
      if (!senior) return res.status(404).json({ error: "Senior not found" });
      const { language } = z
        .object({ language: z.enum(["en", "hi", "kn"]).optional() })
        .parse(req.body ?? {});
      const result = await db.transaction(async tx => {
        const currentSenior = (
          await tx
            .select()
            .from(seniors)
            .where(eq(seniors.id, senior.id))
            .for("update")
            .limit(1)
        )[0];
        if (!currentSenior) return { kind: "missing" as const };
        if (!isPublicDemoSimulatorSlug(slug)) {
          const user = req.authUser;
          if (!user) return { kind: "missing" as const };
          const currentRole = role(user);
          if (currentRole === "coordinator") {
            const currentAssignment = (
              await tx
                .select({ coordinatorId: families.coordinatorId })
                .from(families)
                .where(eq(families.id, currentSenior.familyId))
                .for("update")
                .limit(1)
            )[0];
            if (currentAssignment?.coordinatorId !== user.openId)
              return { kind: "missing" as const };
          } else if (currentRole !== "coordinator_lead") {
            return { kind: "missing" as const };
          }
        }
        if (
          !canStartCall({
            seniorStatus: currentSenior.status,
            callsConsent: currentSenior.consent?.calls === true,
            recordingsConsent: currentSenior.consent?.recordings === true,
            pausedUntil: currentSenior.pausedUntil,
            now: now(),
          })
        )
          return { kind: "blocked" as const };
        const engine = await scriptForSenior(currentSenior, language);
        const snapshot = toCallSnapshot(engine);
        const script = engine.steps.map(step => ({
          ...step,
          choices: Object.values(step.choices).filter(Boolean),
        }));
        const call = {
          id: id(),
          seniorId: currentSenior.id,
          language: language ?? currentSenior.language,
          status: "active",
          scriptStep: 0,
          transcript: [{ speaker: "assistant", text: script[0].prompt }],
          replies: [] as string[],
          scriptSnapshot: snapshot.steps,
          medicineSnapshot: snapshot.med,
        };
        await tx.insert(calls).values(call);
        await tx.insert(activity).values({
          id: id(),
          familyId: currentSenior.familyId,
          userId: req.authUser?.id ?? null,
          action: "call.script.snapshot",
          details: JSON.stringify({
            callId: call.id,
            ...engine.scriptMetadata,
          }),
        });
        return {
          kind: "created" as const,
          senior: currentSenior,
          call,
          script,
          engine,
        };
      });
      if (result.kind === "missing")
        return res.status(404).json({ error: "Senior not found" });
      if (result.kind === "blocked")
        return res.status(409).json({
          error:
            "Calls cannot start because the senior is paused, inactive, or has not consented.",
        });
      const { call, engine, script } = result;
      return res.status(201).json({
        callId: call.id,
        scriptMetadata: engine.scriptMetadata,
        senior: {
          id: result.senior.id,
          name: result.senior.name,
          language: call.language,
          area: result.senior.area,
        },
        script,
        transcript: call.transcript,
        status: call.status,
        text: script[0].prompt,
        step: 0,
      });
    })
  );
  app.post(
    "/api/v1/simulator/:slug/reply",
    handle(async (req, res) => {
      const db = await dbOr503(res);
      if (!db) return;
      const slug = String(req.params.slug);
      const simulatorParent = await simulatorSenior(req, slug);
      if (!simulatorParent)
        return res.status(404).json({ error: "Senior not found" });
      const expectedSeniorId = simulatorParent.id;
      const body = z
        .object({ callId: z.string(), text: z.string().min(1).max(4000) })
        .parse(req.body);
      const outcome = await db.transaction(async tx => {
        const reply = (status: number, payload: Record<string, unknown>) => ({
          status,
          payload,
        });
        const call = (
          await tx
            .select()
            .from(calls)
            .where(
              and(
                eq(calls.id, body.callId),
                eq(calls.seniorId, expectedSeniorId)
              )
            )
            .for("update")
            .limit(1)
        )[0];
        if (!call) return reply(404, { error: "Active call not found" });
        const senior = (
          await tx
            .select()
            .from(seniors)
            .where(eq(seniors.id, call.seniorId))
            .for("update")
            .limit(1)
        )[0];
        if (!senior) return reply(404, { error: "Senior not found" });
        if (call.status !== "active" && call.status !== "urgent")
          return reply(409, { error: "This call is no longer active" });
        if (
          !isPublicDemoSimulatorSlug(slug) &&
          role(req.authUser!) === "coordinator"
        ) {
          const assignment = (
            await tx
              .select({ coordinatorId: families.coordinatorId })
              .from(families)
              .where(eq(families.id, senior.familyId))
              .for("update")
              .limit(1)
          )[0];
          if (assignment?.coordinatorId !== req.authUser!.openId)
            return reply(404, { error: "Senior not found" });
        }
        if (call.status === "urgent") {
          const alertId = stableJobId("call-red-flag", call.id);
          const existingAlert = (
            await tx
              .select({ id: alerts.id })
              .from(alerts)
              .where(eq(alerts.id, alertId))
              .for("update")
              .limit(1)
          )[0];
          if (!existingAlert)
            return reply(409, { error: "Urgent call already recorded" });
          return reply(200, {
            callId: call.id,
            alertId,
            transcript: call.transcript,
            status: "urgent",
            redFlag: true,
            text: emergencyReply(
              call.language,
              (call.redFlag ?? "fall/cannotgetup") as Parameters<
                typeof emergencyReply
              >[1]
            ),
            step: call.scriptStep,
          });
        }
        const flagMatch = detectRedFlag(body.text);
        const explicitUrgent =
          /need urgent help|urgent help|तुरंत मदद|आपातकालीन|ತುರ್ತು ಸಹಾಯ/i.test(
            body.text
          );
        const flag = flagMatch?.kind ?? (explicitUrgent ? "urgent help" : null);
        const serviceEligible =
          senior.status === "active" &&
          senior.consent?.calls === true &&
          senior.consent?.recordings === true &&
          !(senior.pausedUntil && senior.pausedUntil > now());
        if (!serviceEligible && !flag) {
          await tx
            .update(calls)
            .set({ status: "paused" })
            .where(eq(calls.id, call.id));
          return reply(409, {
            error:
              "This call stopped because consent was withdrawn or calls were paused.",
          });
        }
        const engine =
          fromCallSnapshot(call) ??
          (await scriptForSenior(senior, call.language));
        const script = engine.steps.map(step => ({
          ...step,
          choices: Object.values(step.choices).filter(Boolean),
        }));
        if (/^(please repeat|फिर से कहिए|ಮತ್ತೆ ಹೇಳಿ)$/i.test(body.text.trim()))
          return reply(200, {
            callId: call.id,
            script,
            step: call.scriptStep,
            status: "active",
            text: script[call.scriptStep]?.prompt,
            transcript: call.transcript,
          });
        const transcript = [
          ...(call.transcript ?? []),
          ...(serviceEligible ? [{ speaker: "senior", text: body.text }] : []),
        ];
        const replies = [
          ...(call.replies ?? []),
          ...(serviceEligible ? [body.text] : []),
        ];
        if (flag) {
          const emergency = emergencyReply(
            call.language,
            flagMatch?.kind ?? "fall/cannotgetup"
          );
          transcript.push({ speaker: "assistant", text: emergency });
          const alert = {
            id: stableJobId("call-red-flag", call.id),
            seniorId: senior.id,
            level: "urgent",
            summary: `${senior.name} reported a possible ${flag.replace("_", " ")}. Call 112 now.`,
            status: "open",
            steps: [],
            resolution: null,
          };
          await tx.insert(alerts).values(alert);
          await tx.insert(jobs).values(escalationJobRows(alert.id, now()));
          await tx
            .update(calls)
            .set({ transcript, replies, redFlag: flag, status: "urgent" })
            .where(eq(calls.id, call.id));
          return reply(200, {
            callId: call.id,
            alertId: alert.id,
            senior: {
              id: senior.id,
              name: senior.name,
              language: call.language,
              area: senior.area,
            },
            script,
            transcript,
            status: "urgent",
            redFlag: true,
            text: emergency,
            step: call.scriptStep,
          });
        }
        const privacy = detectPrivacyRequest(body.text);
        if (privacy?.kind === "pause") {
          const t = new Date();
          const ist = new Date(t.getTime() + 330 * 60000);
          const end = new Date(
            Date.UTC(
              ist.getUTCFullYear(),
              ist.getUTCMonth(),
              ist.getUTCDate() + 2
            ) -
              330 * 60000
          );
          await tx
            .update(seniors)
            .set({ pausedUntil: end })
            .where(eq(seniors.id, senior.id));
          const acknowledgement = pauseCallsReply(call.language);
          transcript.push({ speaker: "assistant", text: acknowledgement });
          await tx
            .update(calls)
            .set({ status: "paused", transcript, replies, endedAt: t })
            .where(eq(calls.id, call.id));
          await tx.insert(activity).values({
            id: id(),
            familyId: senior.familyId,
            userId: req.authUser?.id ?? null,
            action: "call.pause.recorded",
            details: JSON.stringify({
              seniorId: senior.id,
              callId: call.id,
              step: call.scriptStep,
              pausedUntil: end.toISOString(),
            }),
          });
          return reply(200, {
            callId: call.id,
            script,
            transcript,
            status: "paused",
            step: call.scriptStep,
            pausedUntil: end.toISOString(),
            text: acknowledgement,
          });
        } else if (privacy?.scope) {
          const scope = { ...senior.consent, [privacy.scope]: false };
          await tx
            .update(seniors)
            .set({ consent: scope })
            .where(eq(seniors.id, senior.id));
          await tx.insert(seniorConsents).values({
            id: id(),
            seniorId: senior.id,
            scope,
            givenBy: "senior by simulator reply",
            evidence: `call:${call.id}:step:${call.scriptStep}`,
            withdrawnAt: now(),
          });
        }
        const refusal = detectMedicalQuestion(body.text, call.language);
        if (refusal) {
          transcript.push({ speaker: "assistant", text: refusal });
          await tx
            .update(calls)
            .set({ transcript })
            .where(eq(calls.id, call.id));
          return reply(200, {
            callId: call.id,
            transcript,
            script,
            step: call.scriptStep,
            status: "active",
            text: refusal,
          });
        }
        const nextStep = call.scriptStep + 1;
        const nextText =
          nextStep < script.length
            ? script[nextStep].prompt
            : script.at(-1)!.prompt;
        transcript.push({ speaker: "assistant", text: nextText });
        await tx
          .update(calls)
          .set({ scriptStep: nextStep, transcript, replies })
          .where(eq(calls.id, call.id));
        return reply(200, {
          callId: call.id,
          senior: {
            id: senior.id,
            name: senior.name,
            language: call.language,
            area: senior.area,
          },
          script,
          transcript,
          status: "active",
          redFlag: false,
          text: nextText,
          step: nextStep,
          done: nextStep >= script.length,
        });
      });
      return res.status(outcome.status).json(outcome.payload);
    })
  );
  app.post(
    "/api/v1/simulator/:slug/finish",
    handle(async (req, res) => {
      const db = await dbOr503(res);
      if (!db) return;
      const slug = String(req.params.slug);
      const simulatorParent = await simulatorSenior(req, slug);
      if (!simulatorParent)
        return res.status(404).json({ error: "Senior not found" });
      const expectedSeniorId = simulatorParent.id;
      const body = z.object({ callId: z.string() }).parse(req.body);
      const result = await db.transaction(async tx => {
        // Serialize all finishers on the call row. This avoids the check-then-
        // insert race without relying on Redis or a new journal/index entry.
        const call = (
          await tx
            .select()
            .from(calls)
            .where(
              and(
                eq(calls.id, body.callId),
                eq(calls.seniorId, expectedSeniorId)
              )
            )
            .for("update")
            .limit(1)
        )[0];
        if (!call) return { kind: "missing" as const };
        const senior = (
          await tx
            .select()
            .from(seniors)
            .where(eq(seniors.id, call.seniorId))
            .for("update")
            .limit(1)
        )[0];
        if (!senior) return { kind: "senior-missing" as const };
        if (
          !isPublicDemoSimulatorSlug(slug) &&
          role(req.authUser!) === "coordinator"
        ) {
          const assignment = (
            await tx
              .select({ coordinatorId: families.coordinatorId })
              .from(families)
              .where(eq(families.id, senior.familyId))
              .for("update")
              .limit(1)
          )[0];
          if (assignment?.coordinatorId !== req.authUser!.openId)
            return { kind: "senior-missing" as const };
        }
        const existing = (
          await tx
            .select()
            .from(checkins)
            .where(eq(checkins.callId, call.id))
            .for("update")
            .limit(1)
        )[0];
        if (existing)
          return {
            kind: "existing" as const,
            checkinId: existing.id,
            mood: existing.mood,
          };
        if (call.status === "urgent")
          return { kind: "urgent-stopped" as const };
        if (
          !canFinalizeCall({
            callStatus: call.status,
            seniorStatus: senior.status,
            callsConsent: senior.consent?.calls === true,
            recordingsConsent: senior.consent?.recordings === true,
            pausedUntil: senior.pausedUntil,
            now: now(),
          })
        )
          return { kind: "stopped" as const };
        const engine =
          fromCallSnapshot(call) ??
          (await scriptForSenior(senior, call.language));
        if (call.status === "active" && call.scriptStep < engine.steps.length)
          return { kind: "unfinished" as const };
        const extraction = extractCheckin(call.replies ?? [], {
          steps: engine.steps,
          medicineNames: engine.med.map(m => m.name),
          language: call.language,
        });
        const needsFound = [...extraction.needs];
        const check = {
          id: createHash("sha256").update(`checkin:${call.id}`).digest("hex"),
          seniorId: senior.id,
          callId: call.id,
          mood: extraction.mood,
          moodReason: extraction.reason.join(", "),
          transcript: call.transcript ?? [],
          message: extraction.message,
          sleep: extraction.sleep,
          food: extraction.food,
          needs: needsFound,
        };
        for (const med of engine.med) {
          const status = extraction.doses[med.name];
          if (status)
            await tx
              .insert(doses)
              .values({
                id: `${call.id}-${med.id}`.slice(0, 64),
                medicineId: med.id,
                status,
                scheduledAt: now(),
              })
              .onDuplicateKeyUpdate({ set: { status } });
        }
        // Stable primary keys make every finish effect repeat-safe across workers.
        await tx
          .insert(checkins)
          .values(check)
          .onDuplicateKeyUpdate({ set: { id: check.id } });
        for (const [index, n] of needsFound.entries()) {
          const needId = createHash("sha256")
            .update(`call-need:${call.id}:${index}`)
            .digest("hex");
          await tx
            .insert(needs)
            .values({
              id: needId,
              seniorId: senior.id,
              kind: n,
              details: `Requested during a check-in: ${n}`,
              status: "requested",
            })
            .onDuplicateKeyUpdate({ set: { id: needId } });
        }
        await tx
          .update(calls)
          .set({ status: call.redFlag ? "urgent" : "finished", endedAt: now() })
          .where(eq(calls.id, call.id));
        return {
          kind: "created" as const,
          checkinId: check.id,
          senior,
          call,
          engine,
          check,
          mood: extraction.mood,
          needs: needsFound,
        };
      });
      if (result.kind === "missing")
        return res.status(404).json({ error: "Call not found" });
      if (result.kind === "senior-missing")
        return res.status(404).json({ error: "Senior not found" });
      if (result.kind === "stopped")
        return res.status(409).json({
          error:
            "This call cannot be finalized because it is paused or no longer consented.",
        });
      if (result.kind === "urgent-stopped")
        return res.status(409).json({
          error: "This call stopped after a red flag. No routine check-in was saved.",
        });
      if (result.kind === "unfinished")
        return res.status(409).json({
          error: "Answer the remaining questions before saving a check-in.",
        });
      if (result.kind === "existing")
        return res.json({
          checkinId: result.checkinId,
          status: "finished",
          mood: result.mood,
        });
      return res.json({
        checkinId: result.checkinId,
        senior: {
          id: result.senior.id,
          name: result.senior.name,
          language: result.call.language,
          area: result.senior.area,
        },
        script: result.engine.steps.map(step => ({
          ...step,
          choices: Object.values(step.choices).filter(Boolean),
        })),
        transcript: result.call.transcript,
        status: "finished",
        step: result.call.scriptStep,
        mood: result.mood,
        needs: result.needs,
        message: result.check.message,
      });
    })
  );
}
