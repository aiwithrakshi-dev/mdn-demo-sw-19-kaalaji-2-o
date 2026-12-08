/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import type { Express, NextFunction, Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "./db";
import { decryptSensitive, encryptSensitive, hashToken } from "./security";
import { currentMemberScope } from "./privacy";
import {
  activity,
  families,
  sessions,
  seniors,
  users,
  type User,
} from "../drizzle/schema";
import { seniorCareProfiles } from "../drizzle/care-schema";

/** `rest.ts` attaches this field before this module is registered. */
type AuthRequest = Request & { authUser?: User };

type CareRole =
  | "coordinator"
  | "coord"
  | "coordinator_lead"
  | "lead"
  | "family_admin"
  | "family_member"
  | "vendor"
  | "admin"
  | "platform_admin";

const id = () => randomUUID();
const now = () => new Date();
const SESSION_COOKIE = "kj_session";
const STEP_UP_MS = 10 * 60 * 1000;
const ROLE_VALUES = new Set<CareRole>([
  "coordinator",
  "coord",
  "coordinator_lead",
  "lead",
  "family_admin",
  "family_member",
  "vendor",
  "admin",
  "platform_admin",
]);

const falseConsent = {
  calls: false,
  recordings: false,
  mood: false,
  medicines: false,
  messages: false,
  healthNotes: false,
} as const;

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
export const careTimeSchema = z
  .string()
  .regex(timePattern, "Use HH:mm between 00:00 and 23:59");
export const careCallWindowSchema = z
  .object({ start: careTimeSchema, end: careTimeSchema })
  .strict()
  .refine((value) => value.start < value.end, {
    path: ["end"],
    message: "End time must be after start time",
  });

const boundedText = (max: number) => z.string().trim().max(max);
const optionalSensitiveText = (max: number) =>
  z.union([boundedText(max), z.null()]).optional();

export const profilePatchSchema = z
  .object({
    phone: optionalSensitiveText(80),
    address: optionalSensitiveText(2000),
    emergency: optionalSensitiveText(4000),
    doctor: optionalSensitiveText(4000),
    healthNotes: optionalSensitiveText(10000),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one profile field is required",
  });

const seniorInputSchema = z
  .object({
    familyId: z.string().trim().min(1).max(64),
    name: z.string().trim().min(2).max(160),
    age: z.coerce.number().int().min(0).max(130),
    area: z.string().trim().min(1).max(160),
    language: z.enum(["en", "hi", "kn"]).default("en"),
    callwindow: careCallWindowSchema,
    phone: boundedText(80).default(""),
    address: boundedText(2000).default(""),
    emergcontacts: boundedText(4000).default(""),
    doctor: boundedText(4000).default(""),
    healthNotes: boundedText(10000).default(""),
  })
  .strict();

export const profileFieldNames = [
  "phone",
  "address",
  "emergency",
  "doctor",
  "healthNotes",
] as const;

export function isValidCareTime(value: string): boolean {
  return timePattern.test(value);
}

export function canReadProfileForRole(
  role: string,
  healthNotesConsent: boolean,
): boolean {
  if (["vendor", "admin", "platform_admin"].includes(role)) return false;
  if (role === "family_member" || role === "family_admin")
    return healthNotesConsent;
  return ["coordinator", "coord", "coordinator_lead", "lead"].includes(role);
}

export function canEditProfileForRole(role: string): boolean {
  return [
    "family_admin",
    "coordinator",
    "coord",
    "coordinator_lead",
    "lead",
  ].includes(role);
}

export function isCurrentFamilyCoordinator(
  familyCoordinatorId: string | null | undefined,
  requestingCoordinatorId: string
): boolean {
  return Boolean(familyCoordinatorId && familyCoordinatorId === requestingCoordinatorId);
}

function roleOf(user: User): CareRole {
  const appRole = user.appRole as CareRole;
  if (ROLE_VALUES.has(appRole) && appRole !== "family_member") return appRole;
  if (ROLE_VALUES.has(user.role as CareRole) && user.role !== "user")
    return user.role as CareRole;
  return "family_member";
}

function isLead(user: User): boolean {
  return roleOf(user) === "lead" || roleOf(user) === "coordinator_lead";
}

function isCoordinator(user: User): boolean {
  return roleOf(user) === "coordinator" || roleOf(user) === "coord";
}

function isFamilyRole(user: User): boolean {
  return roleOf(user) === "family_admin" || roleOf(user) === "family_member";
}

function isForbiddenRole(user: User): boolean {
  return ["vendor", "admin", "platform_admin"].includes(roleOf(user));
}

function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.authUser) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  next();
}

class CareHttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function handle(fn: (req: AuthRequest, res: Response) => Promise<unknown>) {
  return (req: AuthRequest, res: Response) =>
    fn(req, res).catch((error) => {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: error.issues
            .map(
              (issue) => `${issue.path.join(".") || "body"}: ${issue.message}`,
            )
            .join("; "),
        });
      }
      if (error instanceof CareHttpError) {
        return res.status(error.status).json({ error: error.message });
      }
      // Never expose driver, SQL, encryption, or connection messages to clients.
      console.error("[care-profile] request failed", error);
      return res
        .status(500)
        .json({ error: "Care profile request failed. Please try again." });
    });
}

async function dbOr503(res: Response) {
  const db = await getDb();
  if (!db) {
    res.status(503).json({ error: "Care profile service unavailable" });
    return null;
  }
  return db;
}

function parseCookie(
  header: string | undefined,
  name: string,
): string | undefined {
  return header
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

async function hasStepUp(req: AuthRequest): Promise<boolean> {
  const raw = parseCookie(req.headers.cookie, SESSION_COOKIE);
  if (!raw) return false;
  const db = await getDb();
  if (!db) return false;
  const session = (
    await db
      .select({
        stepUpUntil: sessions.stepUpUntil,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .where(eq(sessions.tokenHash, hashToken(raw)))
      .limit(1)
  )[0];
  return Boolean(
    session &&
      session.expiresAt >= now() &&
      session.stepUpUntil &&
      session.stepUpUntil >= now(),
  );
}

async function scopedSenior(user: User, seniorId: string) {
  const db = await getDb();
  if (!db || isForbiddenRole(user)) return null;
  const row = (
    await db
      .select({ senior: seniors, family: families })
      .from(seniors)
      .leftJoin(families, eq(families.id, seniors.familyId))
      .where(eq(seniors.id, seniorId))
      .limit(1)
  )[0];
  if (!row) return null;

  const currentRole = roleOf(user);
  const familyMatch =
    isFamilyRole(user) && user.familyId === row.senior.familyId;
  const assignedCoordinator =
    isCoordinator(user) &&
    isCurrentFamilyCoordinator(row.family?.coordinatorId, user.openId);
  if (isLead(user) || familyMatch || assignedCoordinator) return row;
  return null;
}

function consentAllowsFamily(senior: typeof seniors.$inferSelect): boolean {
  return Boolean((senior.consent ?? {})["healthNotes"]);
}

function normalizeSensitive(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function publicSenior(row: typeof seniors.$inferSelect) {
  return {
    id: row.id,
    familyId: row.familyId,
    name: row.name,
    age: row.age,
    area: row.area,
    language: row.language,
    callWindow: row.callWindow,
    consent: row.consent,
    requiresConsentRecord: true,
  };
}

function profileResponse(
  senior: typeof seniors.$inferSelect,
  care: typeof seniorCareProfiles.$inferSelect | undefined,
) {
  return {
    seniorId: senior.id,
    phone: decryptSensitive(senior.phoneCiphertext),
    address: decryptSensitive(senior.addressCiphertext),
    emergency: decryptSensitive(care?.emergencyCiphertext),
    doctor: decryptSensitive(care?.doctorCiphertext),
    healthNotes: decryptSensitive(senior.healthNotesCiphertext),
  };
}

async function auditProfile(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  user: User,
  senior: typeof seniors.$inferSelect,
  action: "care.profile.read" | "care.profile.update",
  fields: readonly string[],
) {
  await db.insert(activity).values({
    id: id(),
    familyId: senior.familyId,
    userId: user.id,
    action,
    // Field names and the senior identifier are operational metadata, not health content.
    details: JSON.stringify({ seniorId: senior.id, fields: [...fields] }),
  });
}

async function careRow(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  seniorId: string,
) {
  return (
    await db
      .select()
      .from(seniorCareProfiles)
      .where(eq(seniorCareProfiles.seniorId, seniorId))
      .limit(1)
  )[0];
}

export function registerCareRoutes(app: Express) {
  app.post(
    "/api/v1/seniors",
    requireAuth,
    handle(async (req, res) => {
      const user = req.authUser!;
      if (
        ![
          "family_admin",
          "coordinator",
          "coord",
          "coordinator_lead",
          "lead",
        ].includes(roleOf(user))
      ) {
        throw new CareHttpError(403, "Forbidden");
      }
      const body = seniorInputSchema.parse(req.body);
      const db = await dbOr503(res);
      if (!db) return;
      const family = (
        await db
          .select()
          .from(families)
          .where(eq(families.id, body.familyId))
          .limit(1)
      )[0];
      const familyAllowed =
        (isFamilyRole(user) && user.familyId === body.familyId) ||
        isLead(user) ||
        (isCoordinator(user) && family?.coordinatorId === user.openId);
      if (!familyAllowed)
        throw new CareHttpError(403, "Family is outside your scope");

      const seniorId = id();
      await db.insert(seniors).values({
        id: seniorId,
        familyId: body.familyId,
        name: body.name,
        age: body.age,
        area: body.area,
        language: body.language,
        callWindow: body.callwindow,
        phoneCiphertext: encryptSensitive(normalizeSensitive(body.phone)),
        addressCiphertext: encryptSensitive(normalizeSensitive(body.address)),
        healthNotesCiphertext: encryptSensitive(
          normalizeSensitive(body.healthNotes),
        ),
        consent: { ...falseConsent },
      });
      await db.insert(seniorCareProfiles).values({
        id: id(),
        familyId: body.familyId,
        seniorId,
        emergencyCiphertext: encryptSensitive(
          normalizeSensitive(body.emergcontacts),
        ),
        doctorCiphertext: encryptSensitive(normalizeSensitive(body.doctor)),
      });
      const created = (
        await db.select().from(seniors).where(eq(seniors.id, seniorId)).limit(1)
      )[0];
      if (!created) throw new CareHttpError(500, "Could not create senior");
      return res.status(201).json({ senior: publicSenior(created) });
    }),
  );

  app.get(
    "/api/v1/care/seniors/:id/profile",
    requireAuth,
    handle(async (req, res) => {
      const user = req.authUser!;
      if (["platform_admin", "admin", "vendor"].includes(roleOf(user))) throw new CareHttpError(403, "Care profile access denied");
      const scoped = await scopedSenior(user, req.params.id);
      if (!scoped) throw new CareHttpError(404, "Care profile not found");
      const { senior } = scoped;
      const currentScope = await currentMemberScope(user, senior);
      if (!canReadProfileForRole(roleOf(user), currentScope.healthNotes)) {
        throw new CareHttpError(
          403,
          "This care profile is not shared with this account",
        );
      }
      const db = await dbOr503(res);
      if (!db) return;
      const care = await careRow(db, senior.id);
      await auditProfile(
        db,
        user,
        senior,
        "care.profile.read",
        profileFieldNames,
      );
      return res.json({ profile: profileResponse(senior, care) });
    }),
  );

  app.patch(
    "/api/v1/care/seniors/:id/profile",
    requireAuth,
    handle(async (req, res) => {
      const user = req.authUser!;
      if (["platform_admin", "admin", "vendor"].includes(roleOf(user))) throw new CareHttpError(403, "Care profile access denied");
      const scoped = await scopedSenior(user, req.params.id);
      if (!scoped) throw new CareHttpError(404, "Care profile not found");
      if (!canEditProfileForRole(roleOf(user))) {
        throw new CareHttpError(
          403,
          "Care profile is read-only for this account",
        );
      }
      if (!(await hasStepUp(req))) {
        return res.status(428).json({
          error: "Please confirm your password for this sensitive action.",
        });
      }
      const body = profilePatchSchema.parse(req.body);
      const db = await dbOr503(res);
      if (!db) return;
      const { senior } = scoped;
      const seniorSet: Partial<typeof seniors.$inferInsert> = {};
      if (Object.prototype.hasOwnProperty.call(body, "phone"))
        seniorSet.phoneCiphertext = encryptSensitive(
          normalizeSensitive(body.phone),
        );
      if (Object.prototype.hasOwnProperty.call(body, "address"))
        seniorSet.addressCiphertext = encryptSensitive(
          normalizeSensitive(body.address),
        );
      if (Object.prototype.hasOwnProperty.call(body, "healthNotes"))
        seniorSet.healthNotesCiphertext = encryptSensitive(
          normalizeSensitive(body.healthNotes),
        );
      if (Object.keys(seniorSet).length)
        await db
          .update(seniors)
          .set(seniorSet)
          .where(eq(seniors.id, senior.id));

      const careFields = ["emergency", "doctor"] as const;
      const careSet: Partial<typeof seniorCareProfiles.$inferInsert> = {};
      if (Object.prototype.hasOwnProperty.call(body, "emergency"))
        careSet.emergencyCiphertext = encryptSensitive(
          normalizeSensitive(body.emergency),
        );
      if (Object.prototype.hasOwnProperty.call(body, "doctor"))
        careSet.doctorCiphertext = encryptSensitive(
          normalizeSensitive(body.doctor),
        );
      const previousCare = await careRow(db, senior.id);
      if (Object.keys(careSet).length) {
        if (previousCare) {
          await db
            .update(seniorCareProfiles)
            .set(careSet)
            .where(eq(seniorCareProfiles.id, previousCare.id));
        } else {
          await db.insert(seniorCareProfiles).values({
            id: id(),
            familyId: senior.familyId,
            seniorId: senior.id,
            ...careSet,
          });
        }
      }

      const updatedSenior = (
        await db
          .select()
          .from(seniors)
          .where(eq(seniors.id, senior.id))
          .limit(1)
      )[0];
      if (!updatedSenior)
        throw new CareHttpError(500, "Could not save care profile");
      const updatedCare = await careRow(db, senior.id);
      const changedFields = Object.keys(body);
      await auditProfile(
        db,
        user,
        updatedSenior,
        "care.profile.update",
        changedFields,
      );
      const currentScope = await currentMemberScope(user, updatedSenior);
      const canRead = canReadProfileForRole(
        roleOf(user),
        currentScope.healthNotes,
      );
      return res.json({
        profile: canRead ? profileResponse(updatedSenior, updatedCare) : null,
        redacted: !canRead,
        savedFields: changedFields,
      });
    }),
  );

  app.get(
    "/api/v1/care/members",
    requireAuth,
    handle(async (req, res) => {
      const user = req.authUser!;
      if (isForbiddenRole(user)) throw new CareHttpError(403, "Forbidden");
      const familyId =
        typeof req.query.familyId === "string"
          ? req.query.familyId.trim()
          : (user.familyId ?? "");
      if (!familyId) throw new CareHttpError(400, "familyId is required");
      const db = await dbOr503(res);
      if (!db) return;
      const family = (
        await db
          .select()
          .from(families)
          .where(eq(families.id, familyId))
          .limit(1)
      )[0];
      const allowed =
        (isFamilyRole(user) && user.familyId === familyId) ||
        isLead(user) ||
        (isCoordinator(user) && family?.coordinatorId === user.openId);
      if (!allowed)
        throw new CareHttpError(403, "Family is outside your scope");
      const rows = await db
        .select({ name: users.name, email: users.email, role: users.appRole })
        .from(users)
        .where(eq(users.familyId, familyId));
      return res.json({
        members: rows.map(
          (member: {
            name: string | null;
            email: string | null;
            role: string | null;
          }) => ({
            name: member.name ?? "Family member",
            email: member.email ?? "",
            relationship: "unknown",
            role: member.role,
          }),
        ),
      });
    }),
  );
}
