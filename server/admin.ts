/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import type { Express, Request, Response } from "express";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { CREDIT } from "../shared/credits";
import { getCallScript as fallbackGetCallScript } from "../shared/callEngine";
import {
  appSettings,
  callScriptVersions,
  videos,
  type AdminSettingValue,
} from "../drizzle/admin-schema";
import { families, jobs, users, vendors, type User } from "../drizzle/schema";
import {
  ensureApprovedCallScriptTemplates,
  loadApprovedCallScript,
  type ApprovedScriptRow,
} from "./approved-call-script";
import { getDb } from "./db";
import { claimAffectedOne } from "./security-races";

type AuthRequest = Request & { authUser?: User };
type AdminRole = "platform_admin" | "coordinator_lead" | "coordinator";
type ScriptLanguage = "en" | "hi" | "kn";

type Plan = {
  id: string;
  label: string;
  description: string;
  billing: "none";
  active: boolean;
  familyLimit: number | null;
};

export const DEFAULT_PLANS: readonly Plan[] = [
  {
    id: "demo",
    label: "Demo plan no billing",
    description:
      "Explore the fictional care workspace without checkout or payment collection.",
    billing: "none",
    active: true,
    familyLimit: null,
  },
];

export const DEFAULT_WATERMARK_SETTING = {
  source: "shared/credits.ts",
  required: true,
  name: CREDIT.name,
  url: CREDIT.url,
  line: CREDIT.line,
  watermark: CREDIT.watermark,
  watermarkSub: CREDIT.watermarkSub,
  contact: CREDIT.contact,
};

const PLAN_SCHEMA = z.object({
  id: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9][a-z0-9_-]*$/),
  label: z.string().min(1).max(120),
  description: z.string().max(500),
  billing: z.literal("none").default("none"),
  active: z.boolean().default(true),
  familyLimit: z.number().int().positive().nullable().default(null),
});
const PLANS_SCHEMA = z.array(PLAN_SCHEMA).max(50);
const SCRIPT_SCHEMA = z.object({
  language: z.enum(["en", "hi", "kn"]),
  scriptJSON: z.record(z.string(), z.unknown()),
});
const ASSIGNMENT_SCHEMA = z.object({
  familyIds: z.array(z.string().min(1).max(64)).max(500),
});
const VERIFY_SCHEMA = z.object({ verified: z.boolean() });

class AdminRouteError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
  }
}

function roleOf(user: User | undefined): string | undefined {
  return user?.appRole || user?.role;
}

export function canAccessAdmin(
  user: Pick<User, "appRole" | "role"> | undefined,
  allowed: readonly AdminRole[]
) {
  const role = roleOf(user as User | undefined);
  return typeof role === "string" && allowed.includes(role as AdminRole);
}

function requireRole(req: AuthRequest, allowed: readonly AdminRole[]) {
  if (!req.authUser) throw new AdminRouteError("Authentication required", 401);
  if (!canAccessAdmin(req.authUser, allowed))
    throw new AdminRouteError("Forbidden", 403);
  return req.authUser;
}

async function dbOrThrow() {
  const db = await getDb();
  if (!db) throw new AdminRouteError("Database unavailable", 503);
  return db;
}

function jsonClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function isDraftCallScript(status: string): boolean {
  return status === "draft";
}

export async function validateCallScriptForApproval(
  row: ApprovedScriptRow
): Promise<void> {
  // The loader is the approval gate: it validates the stored contract and
  // renders a real medicine name, catching stale zero-medicine templates.
  await loadApprovedCallScript(
    row.language,
    "there",
    ["current medicine"],
    [],
    { rows: [{ ...row, status: "approved" }] }
  );
}

function scriptId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1)
    throw new AdminRouteError("Script not found", 404);
  return id;
}

async function preferredCallScript(language: ScriptLanguage) {
  // The parent can add server/sharedcallEngine.ts later. Avoid a static import so this
  // file remains usable now, while preferring that server adapter when it exists.
  const optionalModule = "./sharedcallEngine";
  try {
    const candidate = (await import(optionalModule)) as {
      getCallScript?: typeof fallbackGetCallScript;
    };
    if (typeof candidate.getCallScript === "function")
      return candidate.getCallScript(language, "there", [], []);
  } catch {
    // The existing deterministic shared engine remains the safe fallback.
  }
  return fallbackGetCallScript(language, "there", [], []);
}

export async function buildFallbackScript(language: ScriptLanguage) {
  return jsonClone(await preferredCallScript(language));
}

async function settingValue<T extends AdminSettingValue>(
  db: Awaited<ReturnType<typeof getDb>>,
  key: string
) {
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(appSettings)
    .where(eq(appSettings.key, key))
    .limit(1);
  return rows[0]?.valueJSON as T | undefined;
}

async function writeSetting(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  key: string,
  valueJSON: AdminSettingValue,
  description: string,
  updatedBy?: number
) {
  await db
    .insert(appSettings)
    .values({ key, valueJSON, description, updatedBy: updatedBy ?? null })
    .onDuplicateKeyUpdate({
      set: { valueJSON, description, updatedBy: updatedBy ?? null },
    });
}

async function ensurePlans(db: NonNullable<Awaited<ReturnType<typeof getDb>>>) {
  const current = await settingValue<Plan[]>(db, "plans");
  if (!current)
    await writeSetting(
      db,
      "plans",
      jsonClone(DEFAULT_PLANS) as unknown as AdminSettingValue,
      "Platform plan definitions"
    );
}

async function ensureScripts(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>
) {
  // Bootstrap owns the additive upgrade. This read path remains safe when an
  // admin route is invoked without a fresh process-start migration.
  await ensureApprovedCallScriptTemplates(db);
}

/** Called by bootstrap after migrations. Safe to call repeatedly and on admin reads. */
export async function initAdminData() {
  const db = await getDb();
  if (!db) return false;
  await ensurePlans(db);
  await ensureScripts(db);
  const watermark = await settingValue(db, "watermark");
  if (!watermark)
    await writeSetting(
      db,
      "watermark",
      DEFAULT_WATERMARK_SETTING,
      "Persistent required credit metadata"
    );
  return true;
}

function aggregateJobs(rows: Array<{ kind: string; status: string }>) {
  const byStatus: Record<string, number> = {};
  const byKind: Record<string, number> = {};
  for (const row of rows) {
    byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
    byKind[row.kind] = (byKind[row.kind] ?? 0) + 1;
  }
  return { total: rows.length, byStatus, byKind };
}

async function summaryPayload() {
  const db = await dbOrThrow();
  const [familyRows, coordinatorRows, vendorRows, jobRows] = await Promise.all([
    db.select({ value: count() }).from(families),
    db
      .select({ value: count() })
      .from(users)
      .where(inArray(users.appRole, ["coordinator", "coordinator_lead"])),
    db.select({ value: count() }).from(vendors),
    db.select({ kind: jobs.kind, status: jobs.status }).from(jobs),
  ]);
  return {
    families: Number(familyRows[0]?.value ?? 0),
    coordinators: Number(coordinatorRows[0]?.value ?? 0),
    vendors: Number(vendorRows[0]?.value ?? 0),
    queue: aggregateJobs(jobRows),
  };
}

async function plansPayload() {
  const db = await dbOrThrow();
  await ensurePlans(db);
  const plans = await settingValue<Plan[]>(db, "plans");
  return Array.isArray(plans) ? PLANS_SCHEMA.parse(plans) : [];
}

async function scriptsPayload() {
  const db = await dbOrThrow();
  await ensureScripts(db);
  return db
    .select({
      id: callScriptVersions.id,
      language: callScriptVersions.language,
      version: callScriptVersions.version,
      status: callScriptVersions.status,
      scriptJSON: callScriptVersions.scriptJSON,
      approvedAt: callScriptVersions.approvedAt,
      createdAt: callScriptVersions.createdAt,
      updatedAt: callScriptVersions.updatedAt,
    })
    .from(callScriptVersions)
    .orderBy(callScriptVersions.language, desc(callScriptVersions.version));
}

async function coordinatorPayload() {
  const db = await dbOrThrow();
  const [coordinatorRows, familyRows] = await Promise.all([
    db
      .select({
        id: users.id,
        openId: users.openId,
        name: users.name,
        email: users.email,
        appRole: users.appRole,
      })
      .from(users)
      .where(inArray(users.appRole, ["coordinator", "coordinator_lead"])),
    db
      .select({
        id: families.id,
        name: families.name,
        plan: families.plan,
        coordinatorId: families.coordinatorId,
      })
      .from(families),
  ]);
  return {
    users: coordinatorRows,
    families: familyRows,
    note: "Assignments contain family routing metadata only; no clinical records are exposed.",
  };
}

async function vendorPayload() {
  const db = await dbOrThrow();
  return db
    .select({
      id: vendors.id,
      name: vendors.name,
      kind: vendors.kind,
      areas: vendors.areas,
      verified: vendors.verified,
      price: vendors.price,
    })
    .from(vendors)
    .orderBy(vendors.name);
}

async function systemPayload() {
  const db = await dbOrThrow();
  const [jobRows, videoRows] = await Promise.all([
    db.select({ kind: jobs.kind, status: jobs.status }).from(jobs),
    db.select({ value: count() }).from(videos),
  ]);
  return {
    queue: aggregateJobs(jobRows),
    integrations: [
      {
        key: "telephony",
        label: "Telephony",
        status: "simulated",
        mode: "simulated",
        detail: "No real phone calls are placed.",
      },
      {
        key: "messaging",
        label: "SMS and WhatsApp",
        status: "simulated",
        mode: "simulated",
        detail: "Notifications stay inside the demo.",
      },
      {
        key: "object-storage",
        label: "Object storage",
        status: "simulated",
        mode: "simulated",
        detail:
          "Video records keep object-storage URLs; media delivery is not activated here.",
      },
    ],
    mediaMetadata: { videoRecords: Number(videoRows[0]?.value ?? 0) },
  };
}

function handler(fn: (req: AuthRequest, res: Response) => Promise<unknown>) {
  return (req: AuthRequest, res: Response) => {
    fn(req, res).catch(error => {
      const status =
        error instanceof AdminRouteError
          ? error.status
          : error instanceof z.ZodError
            ? 400
            : 500;
      if (status === 500)
        console.error("[Admin] Unexpected request failure", {
          name: error instanceof Error ? error.name : "UnknownError",
        });
      res.status(status).json({
        error: {
          code:
            status === 500
              ? "INTERNAL_ERROR"
              : status === 400
                ? "VALIDATION_ERROR"
                : "ACCESS_DENIED",
          message:
            error instanceof AdminRouteError
              ? error.message
              : status === 400
                ? "Please check the submitted fields."
                : "The request could not be completed. Please try again.",
        },
      });
    });
  };
}

export function registerAdminRoutes(app: Express) {
  app.get(
    "/api/v1/admin/summary",
    handler(async (req, res) => {
      requireRole(req, ["platform_admin", "coordinator_lead"]);
      return res.json(await summaryPayload());
    })
  );

  app.get(
    "/api/v1/admin/plans",
    handler(async (req, res) => {
      requireRole(req, ["platform_admin"]);
      return res.json({ plans: await plansPayload() });
    })
  );
  app.post(
    "/api/v1/admin/plans",
    handler(async (req, res) => {
      const user = requireRole(req, ["platform_admin"]);
      const plan = PLAN_SCHEMA.parse(req.body);
      const db = await dbOrThrow();
      const plans = await plansPayload();
      if (plans.some(item => item.id === plan.id))
        throw new AdminRouteError("Plan already exists", 409);
      await writeSetting(
        db,
        "plans",
        [...plans, plan],
        "Platform plan definitions",
        user.id
      );
      return res.status(201).json({ plan });
    })
  );
  app.patch(
    "/api/v1/admin/plans/:id",
    handler(async (req, res) => {
      const user = requireRole(req, ["platform_admin"]);
      const patch = PLAN_SCHEMA.partial().omit({ id: true }).parse(req.body);
      const db = await dbOrThrow();
      const plans = await plansPayload();
      const index = plans.findIndex(item => item.id === req.params.id);
      if (index < 0) throw new AdminRouteError("Plan not found", 404);
      const plan = { ...plans[index], ...patch, id: req.params.id };
      await writeSetting(
        db,
        "plans",
        plans.map((item, itemIndex) => (itemIndex === index ? plan : item)),
        "Platform plan definitions",
        user.id
      );
      return res.json({ plan });
    })
  );
  app.delete(
    "/api/v1/admin/plans/:id",
    handler(async (req, res) => {
      const user = requireRole(req, ["platform_admin"]);
      const db = await dbOrThrow();
      const plans = await plansPayload();
      if (!plans.some(item => item.id === req.params.id))
        throw new AdminRouteError("Plan not found", 404);
      const next = plans.filter(item => item.id !== req.params.id);
      await writeSetting(
        db,
        "plans",
        next,
        "Platform plan definitions",
        user.id
      );
      return res.json({ ok: true, plans: next });
    })
  );

  app.get(
    "/api/v1/admin/scripts",
    handler(async (req, res) => {
      requireRole(req, ["platform_admin"]);
      return res.json({ scripts: await scriptsPayload() });
    })
  );
  app.post(
    "/api/v1/admin/scripts",
    handler(async (req, res) => {
      const user = requireRole(req, ["platform_admin"]);
      const body = SCRIPT_SCHEMA.parse(req.body);
      const db = await dbOrThrow();
      const latest = await db
        .select({ version: callScriptVersions.version })
        .from(callScriptVersions)
        .where(eq(callScriptVersions.language, body.language))
        .orderBy(desc(callScriptVersions.version))
        .limit(1);
      const version = (latest[0]?.version ?? 0) + 1;
      const [created] = await db
        .insert(callScriptVersions)
        .values({
          language: body.language,
          version,
          scriptJSON: body.scriptJSON,
          status: "draft",
          createdBy: user.id,
        })
        .$returningId();
      return res.status(201).json({
        id: created?.id,
        language: body.language,
        version,
        status: "draft",
      });
    })
  );
  app.patch(
    "/api/v1/admin/scripts/:id",
    handler(async (req, res) => {
      const user = requireRole(req, ["platform_admin"]);
      const patch = z
        .object({ scriptJSON: z.record(z.string(), z.unknown()) })
        .parse(req.body);
      const db = await dbOrThrow();
      const id = scriptId(req.params.id);
      await db.transaction(async tx => {
        const existing = await tx
          .select({
            id: callScriptVersions.id,
            language: callScriptVersions.language,
            version: callScriptVersions.version,
            status: callScriptVersions.status,
            scriptJSON: callScriptVersions.scriptJSON,
            approvedAt: callScriptVersions.approvedAt,
            approvedBy: callScriptVersions.approvedBy,
          })
          .from(callScriptVersions)
          .where(eq(callScriptVersions.id, id))
          .for("update")
          .limit(1);
        const row = existing[0] as ApprovedScriptRow | undefined;
        if (!row) throw new AdminRouteError("Script not found", 404);
        if (!isDraftCallScript(row.status))
          throw new AdminRouteError("Approved scripts are immutable", 409);
        const result = await tx
          .update(callScriptVersions)
          .set({
            scriptJSON: patch.scriptJSON,
            updatedAt: new Date(),
            createdBy: user.id,
          })
          .where(
            and(
              eq(callScriptVersions.id, id),
              eq(callScriptVersions.status, "draft")
            )
          );
        if (!claimAffectedOne(result))
          throw new AdminRouteError(
            "Script changed before it could be updated",
            409
          );
      });
      return res.json({ ok: true });
    })
  );
  app.post(
    "/api/v1/admin/scripts/:id/approve",
    handler(async (req, res) => {
      const user = requireRole(req, ["platform_admin"]);
      const db = await dbOrThrow();
      const id = scriptId(req.params.id);
      await db.transaction(async tx => {
        const existing = await tx
          .select({
            id: callScriptVersions.id,
            language: callScriptVersions.language,
            version: callScriptVersions.version,
            status: callScriptVersions.status,
            scriptJSON: callScriptVersions.scriptJSON,
            approvedAt: callScriptVersions.approvedAt,
            approvedBy: callScriptVersions.approvedBy,
          })
          .from(callScriptVersions)
          .where(eq(callScriptVersions.id, id))
          .for("update")
          .limit(1);
        const row = existing[0] as ApprovedScriptRow | undefined;
        if (!row) throw new AdminRouteError("Script not found", 404);
        if (!isDraftCallScript(row.status))
          throw new AdminRouteError("Approved scripts are immutable", 409);
        await validateCallScriptForApproval(row);
        const approvedAt = new Date();
        const result = await tx
          .update(callScriptVersions)
          .set({
            status: "approved",
            approvedBy: user.id,
            approvedAt,
            updatedAt: approvedAt,
          })
          .where(
            and(
              eq(callScriptVersions.id, id),
              eq(callScriptVersions.status, "draft")
            )
          );
        if (!claimAffectedOne(result))
          throw new AdminRouteError("Script changed before approval", 409);
      });
      return res.json({ ok: true, status: "approved" });
    })
  );

  app.get(
    "/api/v1/admin/coordinators",
    handler(async (req, res) => {
      requireRole(req, ["coordinator_lead"]);
      return res.json(await coordinatorPayload());
    })
  );
  const assignFamilies = handler(async (req, res) => {
    const user = requireRole(req, ["coordinator_lead"]);
    const target = String(req.params.openId || req.body?.openId || "");
    if (!target) throw new AdminRouteError("Coordinator is required", 400);
    const body = ASSIGNMENT_SCHEMA.parse(req.body);
    const db = await dbOrThrow();
    await db.transaction(async tx => {
      const coordinator = await tx
        .select({ openId: users.openId })
        .from(users)
        .where(
          and(
            eq(users.openId, target),
            inArray(users.appRole, ["coordinator", "coordinator_lead"])
          )
        )
        .for("update")
        .limit(1);
      if (!coordinator.length)
        throw new AdminRouteError("Coordinator not found", 404);
      if (body.familyIds.length) {
        const valid = await tx
          .select({ id: families.id })
          .from(families)
          .where(inArray(families.id, body.familyIds))
          .for("update");
        if (valid.length !== body.familyIds.length)
          throw new AdminRouteError("One or more families not found", 404);
      }
      await tx
        .update(families)
        .set({ coordinatorId: null })
        .where(eq(families.coordinatorId, target));
      if (body.familyIds.length)
        await tx
          .update(families)
          .set({ coordinatorId: target })
          .where(inArray(families.id, body.familyIds));
    });
    return res.json({
      ok: true,
      coordinatorId: target,
      familyIds: body.familyIds,
      changedBy: user.openId,
    });
  });
  app.patch("/api/v1/admin/coordinators/:openId/families", assignFamilies);
  app.put("/api/v1/admin/coordinators/:openId/families", assignFamilies);
  app.patch("/api/v1/admin/assignments/:openId", assignFamilies);

  app.get(
    "/api/v1/admin/vendors",
    handler(async (req, res) => {
      requireRole(req, ["coordinator_lead", "coordinator"]);
      return res.json({ vendors: await vendorPayload() });
    })
  );
  app.patch(
    "/api/v1/admin/vendors/:id/verify",
    handler(async (req, res) => {
      const user = requireRole(req, ["coordinator_lead"]);
      const body = VERIFY_SCHEMA.parse(req.body);
      const db = await dbOrThrow();
      await db.transaction(async tx => {
        const existing = await tx
          .select({ id: vendors.id })
          .from(vendors)
          .where(eq(vendors.id, req.params.id))
          .for("update")
          .limit(1);
        if (!existing.length)
          throw new AdminRouteError("Vendor not found", 404);
        const result = await tx
          .update(vendors)
          .set({ verified: body.verified, updatedAt: new Date() })
          .where(eq(vendors.id, req.params.id));
        if (!claimAffectedOne(result))
          throw new AdminRouteError("Vendor not found", 404);
      });
      return res.json({
        ok: true,
        vendorId: req.params.id,
        verified: body.verified,
        changedBy: user.openId,
      });
    })
  );

  app.get(
    "/api/v1/admin/system",
    handler(async (req, res) => {
      requireRole(req, ["platform_admin"]);
      return res.json(await systemPayload());
    })
  );
  app.get(
    "/api/v1/admin/watermark",
    handler(async (req, res) => {
      requireRole(req, ["platform_admin"]);
      const db = await dbOrThrow();
      await initAdminData();
      return res.json({
        credit: CREDIT,
        settings: await settingValue(db, "watermark"),
      });
    })
  );
}

/** Latest approved stored version, with deterministic fallback for callers not yet migrated. */
export async function getAdminCallScript(language: ScriptLanguage) {
  const db = await getDb();
  if (db) {
    const rows = await db
      .select({ scriptJSON: callScriptVersions.scriptJSON })
      .from(callScriptVersions)
      .where(
        and(
          eq(callScriptVersions.language, language),
          eq(callScriptVersions.status, "approved")
        )
      )
      .orderBy(desc(callScriptVersions.version))
      .limit(1);
    if (rows[0]?.scriptJSON) return rows[0].scriptJSON;
  }
  return buildFallbackScript(language);
}
