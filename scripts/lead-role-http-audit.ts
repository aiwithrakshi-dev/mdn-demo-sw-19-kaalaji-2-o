#!/usr/bin/env -S pnpm exec tsx
/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
/**
 * Finite resident-HTTP proof for repaired KAAL-ADM-01/02.
 * Uses only newly-created fictional users, one otherwise-empty family, and one
 * otherwise-empty vendor. Sessions are test-provisioned from hashed raw tokens;
 * they are not login evidence. No resident server/bootstrap, seed/reset,
 * consent-enabled senior, call, message, or provider send is started or created.
 * Response payloads are inspected transiently and are never logged or written.
 */
import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { and, eq, inArray } from "drizzle-orm";
import { CREDIT } from "../shared/credits";
import { families, sessions, users, vendors } from "../drizzle/schema";
import { closeDb, getDb } from "../server/db";
import { hashToken } from "../server/security";

type RoleName =
  | "coordinator_lead"
  | "coordinator"
  | "platform_admin"
  | "family_admin"
  | "family_member"
  | "vendor";
type JsonRecord = Record<string, unknown>;
type Inspector = (parsed: unknown) => boolean;
type HttpObservation = {
  status: number | null;
  inspected: boolean | null;
  builtBy: string | null;
  transportFailure: boolean;
  retryAttempted: boolean;
};
type Check = { name: string; passed: boolean; httpStatus?: number };
type OwnedSnapshot = {
  users: number;
  sessions: number;
  families: number;
  familyCoordinatorId: string | null;
  vendors: number;
  vendorVerified: boolean | null;
};
type CleanupError = {
  resource: string;
  operation: "count_before" | "delete" | "count_after";
  errorType: string;
};
type CleanupEvidence = {
  resource: string;
  attempted: boolean;
  rowsBefore: number | null;
  rowsDeleted: number | null;
  rowsRemaining: number | null;
  complete: boolean;
};

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API_ROOT = "http://127.0.0.1:3000";
const API_V1 = `${API_ROOT}/api/v1`;
const RECEIPT_PATH = resolve(ROOT, "docs/LEAD_ROLE_HTTP_RESULTS.json");
const FIXTURE_TAG = randomUUID().replaceAll("-", "").slice(0, 20);
const FIXTURE_PREFIX = `kaalaji-lead-role-http-${FIXTURE_TAG}`;
const OWN_FAMILY_ID = `${FIXTURE_PREFIX}-family`;
const OWN_VENDOR_ID = `${FIXTURE_PREFIX}-vendor`;
const MISSING_VENDOR_ID = `${FIXTURE_PREFIX}-missing-vendor`;
const ROLE_NAMES: readonly RoleName[] = [
  "coordinator_lead",
  "coordinator",
  "platform_admin",
  "family_admin",
  "family_member",
  "vendor",
];
const NON_LEAD_ROLES: readonly RoleName[] = [
  "coordinator",
  "platform_admin",
  "family_admin",
  "family_member",
  "vendor",
];
const ASSIGNMENT_ALIASES = [
  {
    key: "coordinator-patch",
    method: "PATCH",
    path: (openId: string) =>
      `/admin/coordinators/${encodeURIComponent(openId)}/families`,
  },
  {
    key: "coordinator-put",
    method: "PUT",
    path: (openId: string) =>
      `/admin/coordinators/${encodeURIComponent(openId)}/families`,
  },
  {
    key: "assignments-patch",
    method: "PATCH",
    path: (openId: string) =>
      `/admin/assignments/${encodeURIComponent(openId)}`,
  },
] as const;

const CHECKS: Check[] = [];
const ownedUserIds: number[] = [];
const ownedSessionIds: string[] = [];
const ownedOpenIds = new Map<RoleName, string>();
const sessionTokens = new Map<RoleName, string>();
const cleanupErrors: CleanupError[] = [];
let ownedFamilyId: string | undefined;
let ownedVendorId: string | undefined;
let dbClosed = false;
let readinessPassed = false;
let runnerErrorType: string | null = null;
let cleanupEvidence: CleanupEvidence[] = [];
let cleanupChecksAdded = false;

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function boundedErrorType(error: unknown): string {
  const name = error instanceof Error ? error.name : "UnknownError";
  if (["Error", "TypeError", "AbortError", "TimeoutError"].includes(name))
    return name;
  return "OtherError";
}

function check(
  name: string,
  passed: boolean,
  httpStatus?: number | null
): void {
  const row: Check = { name, passed: Boolean(passed) };
  if (
    typeof httpStatus === "number" &&
    Number.isInteger(httpStatus) &&
    httpStatus >= 100 &&
    httpStatus <= 599
  )
    row.httpStatus = httpStatus;
  CHECKS.push(row);
  console.log(
    `${row.passed ? "PASS" : "FAIL"} ${name}${row.httpStatus === undefined ? "" : ` (HTTP ${row.httpStatus})`}`
  );
}

function requireReady(condition: boolean, code: string): void {
  if (!condition) throw new Error(code);
}

async function exchange(
  url: string,
  method = "GET",
  body?: unknown,
  cookie?: string,
  inspector?: Inspector,
  timeoutMs = 10000
): Promise<HttpObservation> {
  const response = await fetch(url, {
    method,
    headers: {
      accept: "application/json",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie: `kj_session=${cookie}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  let inspected: boolean | null = null;
  if (inspector) {
    try {
      const text = await response.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = null;
      }
      try {
        inspected = Boolean(inspector(parsed));
      } catch {
        inspected = false;
      }
    } catch {
      inspected = false;
    }
  } else {
    try {
      await response.body?.cancel();
    } catch {
      // Status-only endpoints need no response body; discard it without retaining it.
    }
  }
  return {
    status: response.status,
    inspected,
    builtBy: response.headers.get("x-built-by"),
    transportFailure: false,
    retryAttempted: false,
  };
}

async function probeHealth(): Promise<HttpObservation | null> {
  try {
    return await exchange(
      `${API_ROOT}/api/health`,
      "GET",
      undefined,
      undefined,
      parsed => isRecord(parsed) && parsed.status === "ok",
      5000
    );
  } catch {
    return null;
  }
}

async function waitForReadiness(
  maxAttempts = 16
): Promise<HttpObservation | null> {
  let last: HttpObservation | null = null;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    last = await probeHealth();
    if (last?.status === 200 && last.inspected === true) return last;
    if (attempt + 1 < maxAttempts)
      await new Promise(resolveDelay => setTimeout(resolveDelay, 1000));
  }
  return last;
}

async function request(
  path: string,
  method = "GET",
  body?: unknown,
  cookie?: string,
  inspector?: Inspector
): Promise<HttpObservation> {
  const url = path.startsWith("http") ? path : `${API_V1}${path}`;
  try {
    return await exchange(url, method, body, cookie, inspector);
  } catch {
    // On a transport error, wait for health before exactly one bounded retry.
    const ready = await waitForReadiness(12);
    if (!ready || ready.status !== 200 || ready.inspected !== true)
      return {
        status: null,
        inspected: null,
        builtBy: null,
        transportFailure: true,
        retryAttempted: false,
      };
    try {
      const retried = await exchange(
        url,
        method,
        body,
        cookie,
        inspector,
        10000
      );
      return { ...retried, retryAttempted: true };
    } catch {
      return {
        status: null,
        inspected: null,
        builtBy: null,
        transportFailure: true,
        retryAttempted: true,
      };
    }
  }
}

function ownCoordinatorOpenId(): string {
  const openId = ownedOpenIds.get("coordinator");
  if (!openId) throw new Error("owned_coordinator_id_missing");
  return openId;
}

function cookieFor(role: RoleName): string {
  const raw = sessionTokens.get(role);
  if (!raw) throw new Error("owned_fixture_session_missing");
  return raw;
}

function assignmentInspector(expectedCoordinatorId: string | null): Inspector {
  return parsed => {
    if (!isRecord(parsed)) return false;
    const familyRows = Array.isArray(parsed.families) ? parsed.families : [];
    const userRows = Array.isArray(parsed.users) ? parsed.users : [];
    const familyPresent = familyRows.some(
      row =>
        isRecord(row) &&
        row.id === OWN_FAMILY_ID &&
        row.coordinatorId === expectedCoordinatorId
    );
    const ownCoordinatorPresent = userRows.some(
      row =>
        isRecord(row) &&
        row.openId === ownCoordinatorOpenId() &&
        row.appRole === "coordinator"
    );
    return familyPresent && ownCoordinatorPresent;
  };
}

function assignmentWriteInspector(
  expectedFamilyIds: readonly string[]
): Inspector {
  return parsed => {
    if (!isRecord(parsed) || !Array.isArray(parsed.familyIds)) return false;
    return (
      parsed.ok === true &&
      parsed.coordinatorId === ownCoordinatorOpenId() &&
      parsed.familyIds.length === expectedFamilyIds.length &&
      parsed.familyIds.every((id, index) => id === expectedFamilyIds[index])
    );
  };
}

function vendorListInspector(): Inspector {
  return parsed => {
    if (!isRecord(parsed) || !Array.isArray(parsed.vendors)) return false;
    return parsed.vendors.some(
      row => isRecord(row) && row.id === OWN_VENDOR_ID
    );
  };
}

function verifyVendorInspector(expected: boolean): Inspector {
  return parsed =>
    isRecord(parsed) &&
    parsed.ok === true &&
    parsed.vendorId === OWN_VENDOR_ID &&
    parsed.verified === expected;
}

async function exactFixtureCounts(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>
) {
  const [userRows, sessionRows, familyRows, vendorRows] = await Promise.all([
    ownedUserIds.length
      ? db
          .select({ id: users.id })
          .from(users)
          .where(inArray(users.id, ownedUserIds))
      : Promise.resolve([]),
    ownedSessionIds.length
      ? db
          .select({ id: sessions.id, tokenHash: sessions.tokenHash })
          .from(sessions)
          .where(inArray(sessions.id, ownedSessionIds))
      : Promise.resolve([]),
    ownedFamilyId
      ? db
          .select({ id: families.id, coordinatorId: families.coordinatorId })
          .from(families)
          .where(eq(families.id, ownedFamilyId))
      : Promise.resolve([]),
    ownedVendorId
      ? db
          .select({ id: vendors.id, verified: vendors.verified })
          .from(vendors)
          .where(eq(vendors.id, ownedVendorId))
      : Promise.resolve([]),
  ]);
  return { userRows, sessionRows, familyRows, vendorRows };
}

async function ownedSnapshot(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>
): Promise<OwnedSnapshot> {
  const counts = await exactFixtureCounts(db);
  return {
    users: counts.userRows.length,
    sessions: counts.sessionRows.length,
    families: counts.familyRows.length,
    familyCoordinatorId: counts.familyRows[0]?.coordinatorId ?? null,
    vendors: counts.vendorRows.length,
    vendorVerified: counts.vendorRows[0]?.verified ?? null,
  };
}

function sameSnapshot(a: OwnedSnapshot, b: OwnedSnapshot): boolean {
  return (
    a.users === b.users &&
    a.sessions === b.sessions &&
    a.families === b.families &&
    a.familyCoordinatorId === b.familyCoordinatorId &&
    a.vendors === b.vendors &&
    a.vendorVerified === b.vendorVerified
  );
}

async function assignedFamilyIds(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>
): Promise<string[]> {
  const rows = await db
    .select({ id: families.id })
    .from(families)
    .where(eq(families.coordinatorId, ownCoordinatorOpenId()));
  return rows.map(row => row.id);
}

async function requireOwnedAssignmentScope(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  label: string
): Promise<void> {
  const assigned = await assignedFamilyIds(db);
  const safe =
    assigned.length <= 1 && assigned.every(id => id === OWN_FAMILY_ID);
  check(
    `${label}: coordinator target has no non-owned assigned families`,
    safe
  );
  requireReady(safe, "foreign_assignment_scope_detected");
}

async function createOwnedFixtures(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>
): Promise<void> {
  const openIds = ROLE_NAMES.map(role => `${FIXTURE_PREFIX}-${role}-open`);
  const emails = ROLE_NAMES.map(
    role => `${FIXTURE_PREFIX}-${role}@example.com`
  );
  const existingUsers = await db
    .select({ id: users.id })
    .from(users)
    .where(inArray(users.openId, openIds));
  const existingEmails = await db
    .select({ id: users.id })
    .from(users)
    .where(inArray(users.email, emails));
  const [existingFamily] = await db
    .select({ id: families.id })
    .from(families)
    .where(eq(families.id, OWN_FAMILY_ID));
  const [existingVendor] = await db
    .select({ id: vendors.id })
    .from(vendors)
    .where(eq(vendors.id, OWN_VENDOR_ID));
  requireReady(
    !existingUsers.length &&
      !existingEmails.length &&
      !existingFamily &&
      !existingVendor,
    "fixture_collision_detected"
  );

  await db.transaction(async tx => {
    for (const role of ROLE_NAMES) {
      const openId = `${FIXTURE_PREFIX}-${role}-open`;
      const email = `${FIXTURE_PREFIX}-${role}@example.com`;
      ownedOpenIds.set(role, openId);
      const userFamilyId =
        role === "family_admin" || role === "family_member"
          ? OWN_FAMILY_ID
          : role === "vendor"
            ? OWN_VENDOR_ID
            : null;
      const [created] = await tx
        .insert(users)
        .values({
          openId,
          name: `Fictional lead-role audit ${role} ${FIXTURE_TAG}`,
          email,
          loginMethod: "audit-fixture",
          role: "user",
          appRole: role,
          familyId: userFamilyId,
        })
        .$returningId();
      const userId = Number(created.id);
      ownedUserIds.push(userId);

      const rawToken = randomBytes(32).toString("base64url");
      const sessionId = randomUUID();
      sessionTokens.set(role, rawToken);
      await tx.insert(sessions).values({
        id: sessionId,
        userId,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      });
      ownedSessionIds.push(sessionId);
    }
    await tx.insert(families).values({
      id: OWN_FAMILY_ID,
      name: `Fictional lead-role audit family ${FIXTURE_TAG}`,
      coordinatorId: null,
      plan: "demo",
    });
    await tx.insert(vendors).values({
      id: OWN_VENDOR_ID,
      name: `Fictional lead-role audit vendor ${FIXTURE_TAG}`,
      kind: "fictional-audit-service",
      areas: [`Fictional audit locality ${FIXTURE_TAG}`],
      verified: false,
      price: "fixture-only",
    });
  });
  ownedFamilyId = OWN_FAMILY_ID;
  ownedVendorId = OWN_VENDOR_ID;
}

async function main(): Promise<void> {
  const ready = await waitForReadiness();
  readinessPassed = ready?.status === 200 && ready.inspected === true;
  check(
    "Resident /api/health passes before fixture setup",
    readinessPassed,
    ready?.status
  );
  requireReady(readinessPassed, "resident_health_not_ready");

  const confirmationSet = process.env.LEAD_ROLE_AUDIT_CONFIRM === "true";
  check("Opt-in LEAD_ROLE_AUDIT_CONFIRM=true is present", confirmationSet);
  requireReady(confirmationSet, "explicit_confirmation_required");

  const db = await getDb();
  requireReady(Boolean(db), "managed_database_unavailable");
  const database = db!;

  await createOwnedFixtures(database);

  const counts = await exactFixtureCounts(database);
  const completeFixtureSet =
    counts.userRows.length === ROLE_NAMES.length &&
    counts.sessionRows.length === ROLE_NAMES.length &&
    counts.familyRows.length === 1 &&
    counts.vendorRows.length === 1;
  const sessionHashesValid =
    counts.sessionRows.length === ROLE_NAMES.length &&
    counts.sessionRows.every(row => /^[a-f0-9]{64}$/.test(row.tokenHash));
  check(
    "Only six new fictional users, six test-provisioned sessions, one empty family, and one empty vendor exist in owned fixture scope",
    completeFixtureSet
  );
  check(
    "Test-provisioned session rows use hashed raw tokens and are not login evidence",
    sessionHashesValid
  );
  requireReady(
    completeFixtureSet && sessionHashesValid,
    "fixture_setup_incomplete"
  );

  const leadCookie = cookieFor("coordinator_lead");
  const coordinatorOpenId = ownCoordinatorOpenId();
  await requireOwnedAssignmentScope(database, "Initial owned scope guard");

  const baseline = await ownedSnapshot(database);
  const leadAssignments = await request(
    "/admin/coordinators",
    "GET",
    undefined,
    leadCookie,
    assignmentInspector(null)
  );
  check(
    "Lead can GET coordinator assignments and sees the owned unassigned family and coordinator",
    leadAssignments.status === 200 && leadAssignments.inspected === true,
    leadAssignments.status
  );
  check(
    "Resident REST API includes the required X-Built-By credit header",
    leadAssignments.builtBy === CREDIT.name,
    leadAssignments.status
  );
  const afterLeadGet = await ownedSnapshot(database);
  check(
    "Lead coordinator-assignment GET is read-only for owned fixture state",
    sameSnapshot(baseline, afterLeadGet),
    leadAssignments.status
  );

  for (const role of NON_LEAD_ROLES) {
    const before = await ownedSnapshot(database);
    const response = await request(
      "/admin/coordinators",
      "GET",
      undefined,
      cookieFor(role)
    );
    const after = await ownedSnapshot(database);
    check(
      `Non-lead ${role} is denied coordinator-assignment GET without owned-state change`,
      response.status === 403 && sameSnapshot(before, after),
      response.status
    );
  }

  for (const role of NON_LEAD_ROLES) {
    for (const alias of ASSIGNMENT_ALIASES) {
      const before = await ownedSnapshot(database);
      const response = await request(
        alias.path(coordinatorOpenId),
        alias.method,
        { familyIds: [OWN_FAMILY_ID] },
        cookieFor(role)
      );
      const after = await ownedSnapshot(database);
      check(
        `Non-lead ${role} is denied ${alias.method} ${alias.key} without owned-state change`,
        response.status === 403 && sameSnapshot(before, after),
        response.status
      );
    }
  }

  await requireOwnedAssignmentScope(database, "Before lead assignment");
  const assignResponse = await request(
    ASSIGNMENT_ALIASES[0].path(coordinatorOpenId),
    ASSIGNMENT_ALIASES[0].method,
    { familyIds: [OWN_FAMILY_ID] },
    leadCookie,
    assignmentWriteInspector([OWN_FAMILY_ID])
  );
  const assignedSnapshot = await ownedSnapshot(database);
  check(
    "Lead assigns the owned family successfully via coordinator PATCH alias",
    assignResponse.status === 200 &&
      assignResponse.inspected === true &&
      assignedSnapshot.familyCoordinatorId === coordinatorOpenId,
    assignResponse.status
  );
  const assignedReload = await request(
    "/admin/coordinators",
    "GET",
    undefined,
    leadCookie,
    assignmentInspector(coordinatorOpenId)
  );
  check(
    "Lead assignment reload/read-back shows the owned family assigned to the owned coordinator",
    assignedReload.status === 200 && assignedReload.inspected === true,
    assignedReload.status
  );

  await requireOwnedAssignmentScope(database, "Before lead PUT alias repeat");
  const repeatResponse = await request(
    ASSIGNMENT_ALIASES[1].path(coordinatorOpenId),
    ASSIGNMENT_ALIASES[1].method,
    { familyIds: [OWN_FAMILY_ID] },
    leadCookie,
    assignmentWriteInspector([OWN_FAMILY_ID])
  );
  check(
    "Lead assignment succeeds through the coordinator PUT alias",
    repeatResponse.status === 200 && repeatResponse.inspected === true,
    repeatResponse.status
  );
  const putReload = await request(
    "/admin/coordinators",
    "GET",
    undefined,
    leadCookie,
    assignmentInspector(coordinatorOpenId)
  );
  check(
    "Coordinator PUT alias reload/read-back confirms the owned assignment",
    putReload.status === 200 && putReload.inspected === true,
    putReload.status
  );

  await requireOwnedAssignmentScope(database, "Before lead unassignment");
  const unassignResponse = await request(
    ASSIGNMENT_ALIASES[2].path(coordinatorOpenId),
    ASSIGNMENT_ALIASES[2].method,
    { familyIds: [] },
    leadCookie,
    assignmentWriteInspector([])
  );
  const unassignedSnapshot = await ownedSnapshot(database);
  check(
    "Lead unassigns the owned family successfully via assignments PATCH alias",
    unassignResponse.status === 200 &&
      unassignResponse.inspected === true &&
      unassignedSnapshot.familyCoordinatorId === null,
    unassignResponse.status
  );
  const unassignedReload = await request(
    "/admin/coordinators",
    "GET",
    undefined,
    leadCookie,
    assignmentInspector(null)
  );
  check(
    "Lead unassignment reload/read-back confirms the owned family is unassigned",
    unassignedReload.status === 200 && unassignedReload.inspected === true,
    unassignedReload.status
  );

  for (const role of ["coordinator_lead", "coordinator"] as const) {
    const before = await ownedSnapshot(database);
    const response = await request(
      "/admin/vendors",
      "GET",
      undefined,
      cookieFor(role),
      vendorListInspector()
    );
    const after = await ownedSnapshot(database);
    check(
      `${role} can GET vendor list containing the owned vendor without state change`,
      response.status === 200 &&
        response.inspected === true &&
        sameSnapshot(before, after),
      response.status
    );
  }

  for (const role of [
    "platform_admin",
    "family_admin",
    "family_member",
    "vendor",
  ] as const) {
    const before = await ownedSnapshot(database);
    const response = await request(
      "/admin/vendors",
      "GET",
      undefined,
      cookieFor(role)
    );
    const after = await ownedSnapshot(database);
    check(
      `Non-viewer ${role} is denied vendor GET without owned-state change`,
      response.status === 403 && sameSnapshot(before, after),
      response.status
    );
  }

  for (const role of NON_LEAD_ROLES) {
    const before = await ownedSnapshot(database);
    const response = await request(
      `/admin/vendors/${encodeURIComponent(OWN_VENDOR_ID)}/verify`,
      "PATCH",
      { verified: true },
      cookieFor(role)
    );
    const after = await ownedSnapshot(database);
    check(
      `Non-lead ${role} cannot verify the owned vendor and owned state is unchanged`,
      response.status === 403 &&
        before.vendorVerified === false &&
        sameSnapshot(before, after),
      response.status
    );
  }

  const verifyResponse = await request(
    `/admin/vendors/${encodeURIComponent(OWN_VENDOR_ID)}/verify`,
    "PATCH",
    { verified: true },
    leadCookie,
    verifyVendorInspector(true)
  );
  const verifiedSnapshot = await ownedSnapshot(database);
  check(
    "Lead verifies the owned vendor successfully",
    verifyResponse.status === 200 &&
      verifyResponse.inspected === true &&
      verifiedSnapshot.vendorVerified === true,
    verifyResponse.status
  );

  for (const role of NON_LEAD_ROLES) {
    const before = await ownedSnapshot(database);
    const response = await request(
      `/admin/vendors/${encodeURIComponent(OWN_VENDOR_ID)}/verify`,
      "PATCH",
      { verified: false },
      cookieFor(role)
    );
    const after = await ownedSnapshot(database);
    check(
      `Non-lead ${role} cannot unverify the owned vendor and owned state is unchanged`,
      response.status === 403 &&
        before.vendorVerified === true &&
        sameSnapshot(before, after),
      response.status
    );
  }

  const unverifyResponse = await request(
    `/admin/vendors/${encodeURIComponent(OWN_VENDOR_ID)}/verify`,
    "PATCH",
    { verified: false },
    leadCookie,
    verifyVendorInspector(false)
  );
  const unverifiedSnapshot = await ownedSnapshot(database);
  check(
    "Lead unverifies the owned vendor successfully",
    unverifyResponse.status === 200 &&
      unverifyResponse.inspected === true &&
      unverifiedSnapshot.vendorVerified === false,
    unverifyResponse.status
  );

  const beforeMissingVendor = await ownedSnapshot(database);
  const missingVendorResponse = await request(
    `/admin/vendors/${encodeURIComponent(MISSING_VENDOR_ID)}/verify`,
    "PATCH",
    { verified: true },
    leadCookie
  );
  const afterMissingVendor = await ownedSnapshot(database);
  check(
    "Lead vendor verification returns 404 for a nonexistent owned-prefix vendor ID without state change",
    missingVendorResponse.status === 404 &&
      sameSnapshot(beforeMissingVendor, afterMissingVendor),
    missingVendorResponse.status
  );
}

async function cleanupOne(
  resource: string,
  ids: readonly (number | string)[],
  countRows: () => Promise<number>,
  deleteRows: () => Promise<void>
): Promise<CleanupEvidence> {
  if (!ids.length) {
    return {
      resource,
      attempted: false,
      rowsBefore: 0,
      rowsDeleted: 0,
      rowsRemaining: 0,
      complete: true,
    };
  }

  let rowsBefore: number | null = null;
  let rowsRemaining: number | null = null;
  let deleteSucceeded = false;
  try {
    rowsBefore = await countRows();
  } catch (error) {
    cleanupErrors.push({
      resource,
      operation: "count_before",
      errorType: boundedErrorType(error),
    });
  }
  try {
    await deleteRows();
    deleteSucceeded = true;
  } catch (error) {
    cleanupErrors.push({
      resource,
      operation: "delete",
      errorType: boundedErrorType(error),
    });
  }
  try {
    rowsRemaining = await countRows();
  } catch (error) {
    cleanupErrors.push({
      resource,
      operation: "count_after",
      errorType: boundedErrorType(error),
    });
  }
  const rowsDeleted =
    rowsBefore === null || rowsRemaining === null
      ? null
      : Math.max(0, rowsBefore - rowsRemaining);
  return {
    resource,
    attempted: true,
    rowsBefore,
    rowsDeleted,
    rowsRemaining,
    complete: deleteSucceeded && rowsRemaining === 0,
  };
}

async function finalize(): Promise<Record<string, unknown>> {
  let database: Awaited<ReturnType<typeof getDb>> = null;
  try {
    database = await getDb();
  } catch (error) {
    cleanupErrors.push({
      resource: "managed_database",
      operation: "count_before",
      errorType: boundedErrorType(error),
    });
  }

  if (database) {
    cleanupEvidence = [
      await cleanupOne(
        "sessions",
        ownedSessionIds,
        async () =>
          (
            await database!
              .select({ id: sessions.id })
              .from(sessions)
              .where(inArray(sessions.id, ownedSessionIds))
          ).length,
        async () => {
          await database!
            .delete(sessions)
            .where(inArray(sessions.id, ownedSessionIds));
        }
      ),
      await cleanupOne(
        "vendors",
        ownedVendorId ? [ownedVendorId] : [],
        async () =>
          (
            await database!
              .select({ id: vendors.id })
              .from(vendors)
              .where(eq(vendors.id, OWN_VENDOR_ID))
          ).length,
        async () => {
          await database!.delete(vendors).where(eq(vendors.id, OWN_VENDOR_ID));
        }
      ),
      await cleanupOne(
        "families",
        ownedFamilyId ? [ownedFamilyId] : [],
        async () =>
          (
            await database!
              .select({ id: families.id })
              .from(families)
              .where(eq(families.id, OWN_FAMILY_ID))
          ).length,
        async () => {
          await database!
            .delete(families)
            .where(eq(families.id, OWN_FAMILY_ID));
        }
      ),
      await cleanupOne(
        "users",
        ownedUserIds,
        async () =>
          (
            await database!
              .select({ id: users.id })
              .from(users)
              .where(inArray(users.id, ownedUserIds))
          ).length,
        async () => {
          await database!.delete(users).where(inArray(users.id, ownedUserIds));
        }
      ),
    ];
  } else {
    for (const [resource, ids] of [
      ["sessions", ownedSessionIds],
      ["vendors", ownedVendorId ? [ownedVendorId] : []],
      ["families", ownedFamilyId ? [ownedFamilyId] : []],
      ["users", ownedUserIds],
    ] as const) {
      if (ids.length) {
        cleanupEvidence.push({
          resource,
          attempted: false,
          rowsBefore: null,
          rowsDeleted: null,
          rowsRemaining: null,
          complete: false,
        });
        cleanupErrors.push({
          resource,
          operation: "delete",
          errorType: "DatabaseUnavailable",
        });
      } else {
        cleanupEvidence.push({
          resource,
          attempted: false,
          rowsBefore: 0,
          rowsDeleted: 0,
          rowsRemaining: 0,
          complete: true,
        });
      }
    }
  }

  if (!cleanupChecksAdded) {
    for (const item of cleanupEvidence) {
      check(
        `Cleanup ${item.resource} removes every owned row`,
        item.complete && item.rowsRemaining === 0
      );
    }
    cleanupChecksAdded = true;
  }

  try {
    await closeDb();
    dbClosed = true;
  } catch (error) {
    dbClosed = false;
    cleanupErrors.push({
      resource: "managed_database",
      operation: "delete",
      errorType: boundedErrorType(error),
    });
  }
  check("Managed database pool closes after owned-row cleanup", dbClosed);

  const passed = CHECKS.filter(row => row.passed).length;
  const failed = CHECKS.length - passed;
  const receipt = {
    credit: { name: CREDIT.name, url: CREDIT.url, line: CREDIT.line },
    generatedAt: new Date().toISOString(),
    audit: {
      scope:
        "Finite resident HTTP verification for repaired KAAL-ADM-01/02 only.",
      residentBase: API_ROOT,
      readinessHealthPassedBeforeFixtureSetup: readinessPassed,
      optInConfirmationRequired: true,
      optInConfirmationWasSet: process.env.LEAD_ROLE_AUDIT_CONFIRM === "true",
      actualResidentRestAdminHandlersUsed: true,
      isolatedHelperRouteUsed: false,
      residentServerRestarted: false,
      bootstrapStarted: false,
      broadSeedOrResetRun: false,
      schemaChanged: false,
      nonFixtureFamiliesOrVendorsTargeted: false,
      sensitiveOrProviderActions: false,
      noSeniorConsentEnabled: true,
      noCallsOrMessagesCreated: true,
      noProviderSends: true,
    },
    authentication: {
      testProvisionedSessionRows: ownedSessionIds.length,
      rawTokensHashedBeforeStorage: true,
      rawTokensPersistedInReceipt: false,
      loginEvidence: false,
      note: "Sessions were directly test-provisioned using the production hashToken function; this is not login evidence.",
    },
    ownedFixtureCounts: {
      usersCreated: ownedUserIds.length,
      familyCreated: ownedFamilyId ? 1 : 0,
      vendorCreated: ownedVendorId ? 1 : 0,
    },
    cleanup: {
      resources: cleanupEvidence,
      errors: cleanupErrors,
      allOwnedRowsRemoved: cleanupEvidence.every(
        item => item.complete && item.rowsRemaining === 0
      ),
    },
    passed,
    failed,
    errorType: runnerErrorType,
    checks: CHECKS,
    dbPoolClosed: dbClosed,
  };
  await writeFile(
    RECEIPT_PATH,
    `${JSON.stringify(receipt, null, 2)}\n`,
    "utf8"
  );
  return receipt;
}

async function run(): Promise<void> {
  try {
    await main();
  } catch (error) {
    runnerErrorType = boundedErrorType(error);
    check("Audit runner completed without an unexpected exception", false);
    console.log(`Runner error type: ${runnerErrorType}`);
  } finally {
    try {
      const receipt = await finalize();
      console.log(
        JSON.stringify({
          passed: receipt.passed,
          failed: receipt.failed,
          receipt: RECEIPT_PATH,
          cleanupComplete: (receipt.cleanup as { allOwnedRowsRemoved: boolean })
            .allOwnedRowsRemoved,
        })
      );
      process.exitCode = Number(receipt.failed) > 0 ? 1 : 0;
    } catch (error) {
      const errorType = boundedErrorType(error);
      console.log(`Receipt finalization error type: ${errorType}`);
      process.exitCode = 1;
    }
  }
}

void run();
