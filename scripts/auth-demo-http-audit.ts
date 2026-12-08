#!/usr/bin/env -S pnpm exec tsx
/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
/**
 * Finite route-level proof for AUTH-01 and AUTH-02.
 * AUTH-01 uses only new, self-owned DB/user rows and existing local HTTP routes.
 * AUTH-02 uses GET-only requests against a temporary in-process Express app that
 * registers the real REST routes; it starts no bootstrap, scheduler, or resident service.
 * No public simulator mutation is issued. The owned senior is left consent-disabled
 * and with no calls; receipts contain no credentials or response payloads.
 */
import "dotenv/config";
import express from "express";
import bcrypt from "bcryptjs";
import { randomBytes, randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { getDb, closeDb } from "../server/db";
import { registerRestRoutes } from "../server/rest";
import { calls, families, sessions, seniors, users } from "../drizzle/schema";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

type HttpResponse = { status: number; body: unknown; cookie?: string };
type Check = { name: string; passed: boolean; httpStatus?: number };
type JsonRecord = Record<string, unknown>;

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API_BASE = "http://127.0.0.1:3000/api/v1";
const REPORT_PATH = resolve(ROOT, "docs/AUTH_DEMO_HTTP_RESULTS.json");
const FIXTURE_TAG = randomUUID().replaceAll("-", "").slice(0, 18);
const FAMILY_ID = `kaalaji-auth-http-${FIXTURE_TAG}`;
const CURRENT_OPEN_ID = `kaalaji-auth-http-current-${FIXTURE_TAG}`;
const STALE_OPEN_ID = `kaalaji-auth-http-stale-${FIXTURE_TAG}`;
const CURRENT_EMAIL = `kaalaji-auth-http-current-${FIXTURE_TAG}@example.com`;
const STALE_EMAIL = `kaalaji-auth-http-stale-${FIXTURE_TAG}@example.com`;
const FIXTURE_PASSWORD = randomBytes(24).toString("base64url");
const BASELINE_DEMO_MODE = process.env.DEMO_MODE;
const ALL_FALSE_CONSENT = {
  calls: false,
  recordings: false,
  mood: false,
  medicines: false,
  messages: false,
  healthNotes: false,
};
const CHECKS: Check[] = [];
const ownedUserIds: number[] = [];
const liveServerObservations: Record<string, number | null> = {
  publicPreview: null,
  simulatorLakshmi: null,
};
const sessionsByRole: Record<string, string | undefined> = {};
let ownedSeniorId: string | undefined;
let ownedFamilyCreated = false;
let isolatedServer: Server | undefined;
let errorType: string | null = null;
let serverClosed = false;
let dbClosed = false;
let modeRestored = true;

function check(name: string, passed: boolean, httpStatus?: number): void {
  const row: Check = { name, passed: Boolean(passed) };
  if (httpStatus !== undefined) row.httpStatus = httpStatus;
  CHECKS.push(row);
  console.log(
    `${passed ? "PASS" : "FAIL"} ${name}${httpStatus === undefined ? "" : ` (HTTP ${httpStatus})`}`
  );
}

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

async function http(
  base: string,
  path: string,
  method = "GET",
  body?: unknown,
  cookie?: string
): Promise<HttpResponse> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(cookie ? { cookie } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error("http_transport_failure");
  }
  const raw = await response.text();
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  const setCookie = response.headers.get("set-cookie");
  const cookieValue = setCookie?.match(/(?:^|,\s*)kj_session=([^;,]+)/)?.[1];
  return {
    status: response.status,
    body: parsed,
    ...(cookieValue ? { cookie: `kj_session=${cookieValue}` } : {}),
  };
}

async function isolatedModeRequest(
  base: string,
  path: string,
  mode: "on" | "off"
): Promise<HttpResponse> {
  const previous = process.env.DEMO_MODE;
  if (mode === "on") process.env.DEMO_MODE = "true";
  else delete process.env.DEMO_MODE;
  try {
    // Consume the whole response while the temporary per-request environment is in force.
    return await http(base, path);
  } finally {
    if (previous === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = previous;
    modeRestored = modeRestored && process.env.DEMO_MODE === BASELINE_DEMO_MODE;
  }
}

async function listenIsolatedRouteApp(): Promise<string> {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "8mb" }));
  // Deliberately register only the actual REST routes; do not import the server
  // entrypoint, database bootstrap, or scheduler.
  registerRestRoutes(app);
  isolatedServer = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolveListen, rejectListen) => {
    isolatedServer!.once("error", rejectListen);
    isolatedServer!.once("listening", resolveListen);
  });
  const address = isolatedServer.address();
  if (!address || typeof address === "string")
    throw new Error("isolated_listener_failed");
  return `http://127.0.0.1:${(address as AddressInfo).port}/api/v1`;
}

async function closeIsolatedRouteApp(): Promise<void> {
  if (!isolatedServer || !isolatedServer.listening) {
    serverClosed = true;
    return;
  }
  await new Promise<void>(resolveClose =>
    isolatedServer!.close(() => resolveClose())
  );
  serverClosed = true;
}

function requireReady(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

async function main(): Promise<void> {
  const db = await getDb();
  requireReady(Boolean(db), "managed_db_unavailable");
  requireReady(
    liveServerObservations.publicPreview !== null &&
      liveServerObservations.simulatorLakshmi !== null,
    "existing_local_http_listener_unavailable"
  );

  const currentPasswordHash = await bcrypt.hash(FIXTURE_PASSWORD, 12);
  const stalePasswordHash = await bcrypt.hash(FIXTURE_PASSWORD, 12);
  const created = await db!.transaction(async tx => {
    const current = await tx
      .insert(users)
      .values({
        openId: CURRENT_OPEN_ID,
        name: `Fictional AUTH HTTP current coordinator ${FIXTURE_TAG}`,
        email: CURRENT_EMAIL,
        loginMethod: "password",
        role: "user",
        appRole: "coordinator",
        passwordHash: currentPasswordHash,
      })
      .$returningId();
    const stale = await tx
      .insert(users)
      .values({
        openId: STALE_OPEN_ID,
        name: `Fictional AUTH HTTP stale coordinator ${FIXTURE_TAG}`,
        email: STALE_EMAIL,
        loginMethod: "password",
        role: "user",
        appRole: "coordinator",
        passwordHash: stalePasswordHash,
      })
      .$returningId();
    await tx.insert(families).values({
      id: FAMILY_ID,
      name: `Fictional AUTH HTTP family ${FIXTURE_TAG}`,
      coordinatorId: CURRENT_OPEN_ID,
      plan: "demo",
    });
    return {
      currentUserId: Number(current[0].id),
      staleUserId: Number(stale[0].id),
    };
  });
  ownedUserIds.push(created.currentUserId, created.staleUserId);
  ownedFamilyCreated = true;

  const currentLogin = await http(API_BASE, "/auth/login", "POST", {
    email: CURRENT_EMAIL,
    password: FIXTURE_PASSWORD,
  });
  check(
    "Owned current coordinator authenticates over local HTTP",
    currentLogin.status === 200 && Boolean(currentLogin.cookie),
    currentLogin.status
  );
  requireReady(
    currentLogin.status === 200 && Boolean(currentLogin.cookie),
    "current_fixture_login_failed"
  );
  sessionsByRole.current = currentLogin.cookie;

  const staleLogin = await http(API_BASE, "/auth/login", "POST", {
    email: STALE_EMAIL,
    password: FIXTURE_PASSWORD,
  });
  check(
    "Owned stale coordinator authenticates over local HTTP",
    staleLogin.status === 200 && Boolean(staleLogin.cookie),
    staleLogin.status
  );
  requireReady(
    staleLogin.status === 200 && Boolean(staleLogin.cookie),
    "stale_fixture_login_failed"
  );
  sessionsByRole.stale = staleLogin.cookie;

  const createdSenior = await http(
    API_BASE,
    "/seniors",
    "POST",
    {
      familyId: FAMILY_ID,
      name: `Fictional AUTH HTTP stale assignment ${FIXTURE_TAG}`,
      age: 73,
      area: "Fictional audit-only area",
      language: "en",
      callwindow: { start: "09:00", end: "11:00" },
      // Null/empty sensitive fields avoid reading or depending on any encryption secret.
      phone: "",
      address: "",
      emergcontacts: "",
      doctor: "",
      healthNotes: "",
    },
    sessionsByRole.current
  );
  const createdSeniorBody = isRecord(createdSenior.body)
    ? createdSenior.body
    : {};
  const seniorPayload = isRecord(createdSeniorBody.senior)
    ? createdSeniorBody.senior
    : {};
  const seniorId = typeof seniorPayload.id === "string" ? seniorPayload.id : "";
  if (seniorId) ownedSeniorId = seniorId;
  check(
    "Owned senior created through the supported coordinator HTTP route",
    createdSenior.status === 201 && Boolean(seniorId),
    createdSenior.status
  );
  requireReady(
    createdSenior.status === 201 && Boolean(seniorId),
    "owned_senior_creation_failed"
  );
  const consentOnCreate = isRecord(seniorPayload.consent)
    ? seniorPayload.consent
    : {};
  check(
    "New owned senior starts with all consent scopes disabled",
    Object.values(consentOnCreate).every(value => value === false)
  );

  // Deliberately stale only this new senior's legacy coordinator field; the new
  // family remains assigned to the other newly-created coordinator.
  await db!
    .update(seniors)
    .set({ coordinatorId: STALE_OPEN_ID })
    .where(eq(seniors.id, seniorId));
  const assignmentRows = await db!
    .select({
      familyCoordinatorId: families.coordinatorId,
      seniorCoordinatorId: seniors.coordinatorId,
    })
    .from(seniors)
    .innerJoin(families, eq(seniors.familyId, families.id))
    .where(eq(seniors.id, seniorId))
    .limit(1);
  const assignment = assignmentRows[0];
  check(
    "Only the owned senior has a stale coordinator ID; family assignment stays current",
    assignment?.familyCoordinatorId === CURRENT_OPEN_ID &&
      assignment?.seniorCoordinatorId === STALE_OPEN_ID
  );
  requireReady(Boolean(assignment), "owned_assignment_not_verified");

  const currentState = await http(
    API_BASE,
    "/state",
    "GET",
    undefined,
    sessionsByRole.current
  );
  const currentStateBody = isRecord(currentState.body) ? currentState.body : {};
  const currentSeniors = Array.isArray(currentStateBody.seniors)
    ? currentStateBody.seniors
    : [];
  const currentProjection = currentSeniors.find(
    row => isRecord(row) && row.id === seniorId
  );
  const currentProjectionRecord = isRecord(currentProjection)
    ? currentProjection
    : {};
  const projectedCoordinator = isRecord(currentProjectionRecord.coordinator)
    ? currentProjectionRecord.coordinator
    : {};
  check(
    "Current coordinator sees owned senior state with family-row coordinator projection",
    currentState.status === 200 &&
      Boolean(currentProjection) &&
      projectedCoordinator.id === CURRENT_OPEN_ID,
    currentState.status
  );

  const staleState = await http(
    API_BASE,
    "/state",
    "GET",
    undefined,
    sessionsByRole.stale
  );
  const staleStateBody = isRecord(staleState.body) ? staleState.body : {};
  const staleSeniors = Array.isArray(staleStateBody.seniors)
    ? staleStateBody.seniors
    : [];
  check(
    "Stale coordinator cannot see the owned senior in family state",
    staleState.status === 200 &&
      !staleSeniors.some(row => isRecord(row) && row.id === seniorId),
    staleState.status
  );

  const currentProfile = await http(
    API_BASE,
    `/care/seniors/${seniorId}/profile`,
    "GET",
    undefined,
    sessionsByRole.current
  );
  const currentProfileBody = isRecord(currentProfile.body)
    ? currentProfile.body
    : {};
  const currentProfileData = isRecord(currentProfileBody.profile)
    ? currentProfileBody.profile
    : {};
  check(
    "Current family coordinator may GET the owned care-profile route",
    currentProfile.status === 200 && currentProfileData.seniorId === seniorId,
    currentProfile.status
  );

  const staleProfile = await http(
    API_BASE,
    `/care/seniors/${seniorId}/profile`,
    "GET",
    undefined,
    sessionsByRole.stale
  );
  check(
    "Stale senior.coordinatorId does not authorize care-profile GET",
    staleProfile.status === 404,
    staleProfile.status
  );

  const staleStepUp = await http(
    API_BASE,
    "/auth/step-up",
    "POST",
    { password: FIXTURE_PASSWORD },
    sessionsByRole.stale
  );
  check(
    "Stale coordinator has a valid step-up session before PATCH denial proof",
    staleStepUp.status === 200,
    staleStepUp.status
  );
  requireReady(staleStepUp.status === 200, "stale_fixture_step_up_failed");

  const stalePatch = await http(
    API_BASE,
    `/care/seniors/${seniorId}/profile`,
    "PATCH",
    { healthNotes: null },
    sessionsByRole.stale
  );
  check(
    "Stale senior.coordinatorId does not authorize care-profile PATCH after step-up",
    stalePatch.status === 404,
    stalePatch.status
  );

  const afterDeniedPatch = await http(
    API_BASE,
    `/care/seniors/${seniorId}/profile`,
    "GET",
    undefined,
    sessionsByRole.current
  );
  const afterDeniedBody = isRecord(afterDeniedPatch.body)
    ? afterDeniedPatch.body
    : {};
  const afterDeniedProfile = isRecord(afterDeniedBody.profile)
    ? afterDeniedBody.profile
    : {};
  check(
    "Denied stale PATCH leaves the owned sensitive profile unchanged",
    afterDeniedPatch.status === 200 &&
      afterDeniedProfile.seniorId === seniorId &&
      ["phone", "address", "emergency", "doctor", "healthNotes"].every(
        key => afterDeniedProfile[key] === null
      ),
    afterDeniedPatch.status
  );

  const isolatedBase = await listenIsolatedRouteApp();
  const modeOffPreview = await isolatedModeRequest(
    isolatedBase,
    "/public-preview",
    "off"
  );
  check(
    "Isolated actual REST route hides preview with DEMO_MODE unset",
    modeOffPreview.status === 404,
    modeOffPreview.status
  );
  const modeOffSimulator = await isolatedModeRequest(
    isolatedBase,
    "/simulator/lakshmi",
    "off"
  );
  check(
    "Isolated actual REST route hides allowlisted simulator with DEMO_MODE unset",
    modeOffSimulator.status === 404,
    modeOffSimulator.status
  );

  const modeOnPreview = await isolatedModeRequest(
    isolatedBase,
    "/public-preview",
    "on"
  );
  const previewBody = isRecord(modeOnPreview.body) ? modeOnPreview.body : {};
  const previewSenior = isRecord(previewBody.senior) ? previewBody.senior : {};
  const previewCheckin = isRecord(previewBody.checkin)
    ? previewBody.checkin
    : {};
  check(
    "Isolated actual REST route serves the anonymous demo preview with DEMO_MODE=true",
    modeOnPreview.status === 200 &&
      previewBody.period === "last7days" &&
      typeof previewSenior.name === "string" &&
      typeof previewCheckin.mood === "string",
    modeOnPreview.status
  );

  const modeOnSimulator = await isolatedModeRequest(
    isolatedBase,
    "/simulator/lakshmi",
    "on"
  );
  const simulatorBody = isRecord(modeOnSimulator.body)
    ? modeOnSimulator.body
    : {};
  const simulatorSenior = isRecord(simulatorBody.senior)
    ? simulatorBody.senior
    : {};
  check(
    "Isolated actual REST route serves only the allowlisted Lakshmi simulator read anonymously",
    modeOnSimulator.status === 200 &&
      simulatorSenior.id === "senior-lakshmi" &&
      Array.isArray(simulatorBody.script),
    modeOnSimulator.status
  );

  const unknownSlug = await isolatedModeRequest(
    isolatedBase,
    "/simulator/kaalaji-auth-http-unknown",
    "on"
  );
  check(
    "Unknown public simulator slug remains not found in demo mode",
    unknownSlug.status === 404,
    unknownSlug.status
  );

  const privateSlug = await isolatedModeRequest(
    isolatedBase,
    `/simulator/${seniorId}`,
    "on"
  );
  check(
    "Owned non-public simulator record remains denied to anonymous GET in demo mode",
    privateSlug.status === 404,
    privateSlug.status
  );
  check(
    "Temporary demo-mode environment is restored after each isolated request",
    modeRestored
  );

  const assignedFamilyAfter = await db!
    .select({ coordinatorId: families.coordinatorId })
    .from(families)
    .where(eq(families.id, FAMILY_ID))
    .limit(1);
  check(
    "Owned family remains assigned to the current coordinator after route checks",
    assignedFamilyAfter[0]?.coordinatorId === CURRENT_OPEN_ID
  );
}

async function finalize(): Promise<Record<string, unknown>> {
  try {
    await closeIsolatedRouteApp();
  } catch {
    serverClosed = false;
  }

  let consentDisabled = false;
  let seniorUnpaused = false;
  let callsRemaining: number | null = null;
  if (ownedSeniorId) {
    try {
      const db = await getDb();
      if (db) {
        await db
          .update(seniors)
          .set({ consent: ALL_FALSE_CONSENT, pausedUntil: null })
          .where(eq(seniors.id, ownedSeniorId));
        const rows = await db
          .select({
            consent: seniors.consent,
            pausedUntil: seniors.pausedUntil,
          })
          .from(seniors)
          .where(eq(seniors.id, ownedSeniorId))
          .limit(1);
        consentDisabled =
          Boolean(rows[0]) &&
          Object.values(rows[0].consent ?? {}).every(value => value === false);
        seniorUnpaused = Boolean(rows[0]) && rows[0].pausedUntil === null;
        const callRows = await db
          .select({ id: calls.id, status: calls.status })
          .from(calls)
          .where(eq(calls.seniorId, ownedSeniorId));
        callsRemaining = callRows.length;
        check(
          "Owned senior restored to all-consent-disabled, unpaused, with no call rows",
          consentDisabled && seniorUnpaused && callsRemaining === 0
        );
      } else {
        check("Owned senior cleanup could not reach managed DB", false);
      }
    } catch {
      check("Owned senior cleanup completed without DB error", false);
    }
  } else {
    check("No owned senior required consent/call cleanup", true);
    consentDisabled = true;
    seniorUnpaused = true;
    callsRemaining = 0;
  }

  if (ownedUserIds.length) {
    try {
      const db = await getDb();
      if (db) {
        await db.delete(sessions).where(inArray(sessions.userId, ownedUserIds));
        const remaining = await db
          .select({ id: sessions.id })
          .from(sessions)
          .where(inArray(sessions.userId, ownedUserIds));
        check(
          "No login/step-up sessions remain for owned test coordinators",
          remaining.length === 0
        );
      } else {
        check(
          "Owned coordinator session cleanup could not reach managed DB",
          false
        );
      }
    } catch {
      check(
        "Owned coordinator session cleanup completed without DB error",
        false
      );
    }
  }

  try {
    if (BASELINE_DEMO_MODE === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = BASELINE_DEMO_MODE;
    modeRestored = modeRestored && process.env.DEMO_MODE === BASELINE_DEMO_MODE;
  } catch {
    modeRestored = false;
  }

  try {
    await closeDb();
    dbClosed = true;
  } catch {
    dbClosed = false;
    check("Managed DB pool closed cleanly", false);
  }

  const passed = CHECKS.filter(row => row.passed).length;
  const failed = CHECKS.length - passed;
  const modeState =
    BASELINE_DEMO_MODE === undefined
      ? "unset"
      : BASELINE_DEMO_MODE === "true"
        ? "true"
        : "set-nontrue";
  const checkStatus = (fragment: string) =>
    CHECKS.find(row => row.name.includes(fragment))?.httpStatus ?? null;
  const receipt = {
    credit:
      "Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/",
    generatedAt: new Date().toISOString(),
    scope:
      "Bounded route-level HTTP proof for AUTH-01 current-family coordinator versus stale senior coordinator, and AUTH-02 explicit demo-mode anonymous GET allowlist/denials. Not full acceptance or concurrency proof.",
    appIsolation: {
      auth01:
        "Actual existing local HTTP listener at 127.0.0.1:3000; new owned family/users/senior only.",
      auth02:
        "Finite in-process Express app with registerRestRoutes; ephemeral 127.0.0.1 listener; per-request DEMO_MODE=true only for the test request, then restored.",
      bootstrapStarted: false,
      schedulerStarted: false,
      residentServerStarted: false,
      existingServerRestarted: false,
      runtimeConfigurationChanged: false,
      publicSimulatorMutationIssued: false,
      isolatedServerClosed: serverClosed,
      originalAuditProcessDemoMode: modeState,
      demoModeRestoredToOriginal: modeRestored,
      actualListenerEnvironmentInspected: false,
    },
    currentListenerObservations: {
      base: "http://127.0.0.1:3000",
      method: "GET only",
      publicPreviewStatus: liveServerObservations.publicPreview,
      simulatorLakshmiStatus: liveServerObservations.simulatorLakshmi,
      note: "Status-only observations; the existing listener process environment was not read or inferred from these statuses.",
    },
    modeChecks: {
      isolatedModeOff: {
        publicPreviewStatus: checkStatus("preview with DEMO_MODE unset"),
        simulatorLakshmiStatus: checkStatus("simulator with DEMO_MODE unset"),
      },
      isolatedModeOn: {
        publicPreviewStatus: checkStatus("serves the anonymous demo preview"),
        simulatorLakshmiStatus: checkStatus(
          "allowlisted Lakshmi simulator read"
        ),
        unknownSlugStatus: checkStatus("Unknown public simulator"),
        privateOwnedSlugStatus: checkStatus("Owned non-public simulator"),
      },
      allowedRequestsWereGetOnly: true,
      syntheticFixtureRowsMutated: false,
    },
    ownedFixture: {
      fixturePrefix: `kaalaji-auth-http-${FIXTURE_TAG}`,
      familyId: ownedFamilyCreated ? FAMILY_ID : null,
      seniorId: ownedSeniorId ?? null,
      currentCoordinatorOpenId: ownedFamilyCreated ? CURRENT_OPEN_ID : null,
      staleSeniorCoordinatorOpenId: ownedFamilyCreated ? STALE_OPEN_ID : null,
      familyAssignmentStayedCurrent: Boolean(
        CHECKS.find(row => row.name.includes("Owned family remains assigned"))
          ?.passed
      ),
      seniorConsentAllFalseAtEnd: consentDisabled,
      seniorUnpausedAtEnd: seniorUnpaused,
      callRowCountAtEnd: callsRemaining,
      fixtureRetainedForTraceability: Boolean(ownedSeniorId),
      sensitiveFixtureFieldsWereNull: true,
      limitation:
        "Synthetic sensitive fields were empty/null to avoid accessing or depending on encryption secrets; authorization/status behavior is proven, but populated-plaintext non-disclosure is not.",
    },
    passed,
    failed,
    errorType,
    checks: CHECKS,
    dbPoolClosed: dbClosed,
  };
  await writeFile(REPORT_PATH, `${JSON.stringify(receipt, null, 2)}\n`, "utf8");
  return receipt;
}

async function run(): Promise<void> {
  for (const [key, path] of [
    ["publicPreview", "/public-preview"],
    ["simulatorLakshmi", "/simulator/lakshmi"],
  ] as const) {
    try {
      const response = await http(API_BASE, path);
      liveServerObservations[key] = response.status;
    } catch {
      liveServerObservations[key] = null;
    }
  }

  try {
    await main();
  } catch (error) {
    errorType = error instanceof Error ? error.name : "UnknownError";
    check("Audit runner completed without an unexpected exception", false);
    console.log(`Runner error type: ${errorType}`);
  } finally {
    try {
      const receipt = await finalize();
      console.log(
        JSON.stringify({
          passed: receipt.passed,
          failed: receipt.failed,
          receipt: REPORT_PATH,
        })
      );
      process.exitCode = Number(receipt.failed) > 0 ? 1 : 0;
    } catch (error) {
      console.log(
        `Receipt finalization error type: ${error instanceof Error ? error.name : "UnknownError"}`
      );
      process.exitCode = 1;
    }
  }
}

void run();
