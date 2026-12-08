/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import "dotenv/config";
import { promises as fs } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { asc, eq, inArray } from "drizzle-orm";
import {
  alerts,
  bookings,
  checkins,
  doses,
  jobs,
  medicines,
  seniors,
} from "../drizzle/schema";
import { closeDb, getDb } from "../server/db";
import { enqueueDurableJob } from "../server/domain/jobs";

const ROOT = path.resolve(import.meta.dirname, "..");
const BEFORE_FILE = path.join(ROOT, "docs", "RESTART_PERSISTENCE_BEFORE.json");
const RESULTS_FILE = path.join(
  ROOT,
  "docs",
  "RESTART_PERSISTENCE_RESULTS.json"
);
const MAX_IDS_PER_TABLE = 20;
const AUDIT_WEEK = "2026-11-30";
const AUDIT_RUN_DELAY_MS = 90_000;
const CREDIT =
  "Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/";

type TableName =
  | "seniors"
  | "medicines"
  | "schedules"
  | "checkins"
  | "alerts"
  | "bookings"
  | "jobs";
type TableIds = Record<TableName, string[]>;
type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

type CaptureFile = {
  _credit: string;
  schemaVersion: 1;
  mode: "capture";
  generatedAt: string;
  selection: {
    limitPerTable: number;
    orderBy: "id ASC";
    schedulesSourceTable: "doses";
  };
  tables: TableIds;
  auditJob: {
    id: string;
    kind: "weekly_report";
    runAt: string;
    statusAtCapture: "queued";
    payloadContract: {
      familyId: string;
      week: typeof AUDIT_WEEK;
    };
    mustBeDispatchedAfterRestart: true;
  };
};

function usage(): never {
  throw new Error(
    "Use exactly one mode: --capture or --verify. Capture requires PERSISTENCE_AUDIT_CONFIRM=true."
  );
}

function modeFromArgs(): "capture" | "verify" {
  const args = new Set(process.argv.slice(2));
  const capture = args.has("--capture");
  const verify = args.has("--verify");
  if (
    capture === verify ||
    [...args].some(arg => !["--capture", "--verify"].includes(arg))
  )
    return usage();
  return capture ? "capture" : "verify";
}

function assertDb(db: Awaited<ReturnType<typeof getDb>>): asserts db is Db {
  if (!db) throw new Error("Database is not available through getDb().");
}

function emptyTableIds(): TableIds {
  return {
    seniors: [],
    medicines: [],
    schedules: [],
    checkins: [],
    alerts: [],
    bookings: [],
    jobs: [],
  };
}

async function readSelectedIds(db: Db): Promise<TableIds> {
  const [
    seniorRows,
    medicineRows,
    scheduleRows,
    checkinRows,
    alertRows,
    bookingRows,
    jobRows,
  ] = await Promise.all([
    db
      .select({ id: seniors.id })
      .from(seniors)
      .orderBy(asc(seniors.id))
      .limit(MAX_IDS_PER_TABLE),
    db
      .select({ id: medicines.id })
      .from(medicines)
      .orderBy(asc(medicines.id))
      .limit(MAX_IDS_PER_TABLE),
    db
      .select({ id: doses.id })
      .from(doses)
      .orderBy(asc(doses.id))
      .limit(MAX_IDS_PER_TABLE),
    db
      .select({ id: checkins.id })
      .from(checkins)
      .orderBy(asc(checkins.id))
      .limit(MAX_IDS_PER_TABLE),
    db
      .select({ id: alerts.id })
      .from(alerts)
      .orderBy(asc(alerts.id))
      .limit(MAX_IDS_PER_TABLE),
    db
      .select({ id: bookings.id })
      .from(bookings)
      .orderBy(asc(bookings.id))
      .limit(MAX_IDS_PER_TABLE),
    db
      .select({ id: jobs.id })
      .from(jobs)
      .orderBy(asc(jobs.id))
      .limit(MAX_IDS_PER_TABLE),
  ]);

  return {
    seniors: seniorRows.map(row => row.id),
    medicines: medicineRows.map(row => row.id),
    schedules: scheduleRows.map(row => row.id),
    checkins: checkinRows.map(row => row.id),
    alerts: alertRows.map(row => row.id),
    bookings: bookingRows.map(row => row.id),
    jobs: jobRows.map(row => row.id),
  };
}

async function readExistingIds(db: Db, selected: TableIds): Promise<TableIds> {
  const [
    seniorRows,
    medicineRows,
    scheduleRows,
    checkinRows,
    alertRows,
    bookingRows,
    jobRows,
  ] = await Promise.all([
    selected.seniors.length
      ? db
          .select({ id: seniors.id })
          .from(seniors)
          .where(inArray(seniors.id, selected.seniors))
      : Promise.resolve([]),
    selected.medicines.length
      ? db
          .select({ id: medicines.id })
          .from(medicines)
          .where(inArray(medicines.id, selected.medicines))
      : Promise.resolve([]),
    selected.schedules.length
      ? db
          .select({ id: doses.id })
          .from(doses)
          .where(inArray(doses.id, selected.schedules))
      : Promise.resolve([]),
    selected.checkins.length
      ? db
          .select({ id: checkins.id })
          .from(checkins)
          .where(inArray(checkins.id, selected.checkins))
      : Promise.resolve([]),
    selected.alerts.length
      ? db
          .select({ id: alerts.id })
          .from(alerts)
          .where(inArray(alerts.id, selected.alerts))
      : Promise.resolve([]),
    selected.bookings.length
      ? db
          .select({ id: bookings.id })
          .from(bookings)
          .where(inArray(bookings.id, selected.bookings))
      : Promise.resolve([]),
    selected.jobs.length
      ? db
          .select({ id: jobs.id })
          .from(jobs)
          .where(inArray(jobs.id, selected.jobs))
      : Promise.resolve([]),
  ]);

  const preserveSelectionOrder = (
    wanted: string[],
    rows: Array<{ id: string }>
  ) => {
    const found = new Set(rows.map(row => row.id));
    return wanted.filter(id => found.has(id));
  };

  return {
    seniors: preserveSelectionOrder(selected.seniors, seniorRows),
    medicines: preserveSelectionOrder(selected.medicines, medicineRows),
    schedules: preserveSelectionOrder(selected.schedules, scheduleRows),
    checkins: preserveSelectionOrder(selected.checkins, checkinRows),
    alerts: preserveSelectionOrder(selected.alerts, alertRows),
    bookings: preserveSelectionOrder(selected.bookings, bookingRows),
    jobs: preserveSelectionOrder(selected.jobs, jobRows),
  };
}

function expectedAuditPayload(jobId: string): {
  familyId: string;
  week: typeof AUDIT_WEEK;
} {
  return { familyId: `audit-no-family-${jobId}`, week: AUDIT_WEEK };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExpectedPayload(value: unknown, jobId: string): boolean {
  if (!isRecord(value)) return false;
  const expected = expectedAuditPayload(jobId);
  return (
    Object.keys(value).length === 2 &&
    value.familyId === expected.familyId &&
    value.week === expected.week
  );
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await fs.writeFile(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function readCaptureFile(): Promise<CaptureFile> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await fs.readFile(BEFORE_FILE, "utf8"));
  } catch {
    throw new Error(
      `Cannot read ${path.basename(BEFORE_FILE)}; run --capture first.`
    );
  }
  if (
    !isRecord(parsed) ||
    parsed.mode !== "capture" ||
    !isRecord(parsed.tables) ||
    !isRecord(parsed.auditJob)
  )
    throw new Error("The persistence checkpoint is not a valid capture file.");
  const tables = parsed.tables as Partial<TableIds>;
  const auditJob = parsed.auditJob;
  if (
    !Object.values(tables).every(
      ids => Array.isArray(ids) && ids.every(id => typeof id === "string")
    ) ||
    typeof auditJob.id !== "string" ||
    auditJob.kind !== "weekly_report"
  )
    throw new Error(
      "The persistence checkpoint has an invalid selection or audit job."
    );
  return parsed as unknown as CaptureFile;
}

async function capture(db: Db): Promise<void> {
  if (process.env.PERSISTENCE_AUDIT_CONFIRM !== "true") {
    throw new Error(
      "Refusing capture writes. Set PERSISTENCE_AUDIT_CONFIRM=true to acknowledge one isolated fictional queued job."
    );
  }

  const tables = await readSelectedIds(db);
  const generatedAt = new Date().toISOString();
  const uniqueSuffix = `${Date.now()}-${randomUUID().slice(0, 8)}`;
  const auditJobId = `persistence-audit-${uniqueSuffix}`;
  const payloadContract = expectedAuditPayload(auditJobId);
  const runAt = new Date(Date.now() + AUDIT_RUN_DELAY_MS);
  const queuedId = await enqueueDurableJob(
    "weekly_report",
    payloadContract,
    runAt,
    auditJobId
  );
  if (queuedId !== auditJobId)
    throw new Error("The isolated audit job could not be enqueued.");

  const row = (
    await db
      .select({ id: jobs.id, kind: jobs.kind, status: jobs.status })
      .from(jobs)
      .where(eq(jobs.id, auditJobId))
      .limit(1)
  )[0];
  if (!row || row.kind !== "weekly_report" || row.status !== "queued")
    throw new Error("The isolated audit job was not observed as queued.");

  const checkpoint: CaptureFile = {
    _credit: CREDIT,
    schemaVersion: 1,
    mode: "capture",
    generatedAt,
    selection: {
      limitPerTable: MAX_IDS_PER_TABLE,
      orderBy: "id ASC",
      schedulesSourceTable: "doses",
    },
    tables,
    auditJob: {
      id: auditJobId,
      kind: "weekly_report",
      runAt: runAt.toISOString(),
      statusAtCapture: "queued",
      payloadContract,
      mustBeDispatchedAfterRestart: true,
    },
  };
  await writeJson(BEFORE_FILE, checkpoint);
  console.log(
    JSON.stringify(
      {
        ok: true,
        mode: "capture",
        checkpoint: BEFORE_FILE,
        generatedAt,
        auditJobId,
      },
      null,
      2
    )
  );
}

async function verify(db: Db): Promise<void> {
  const checkpoint = await readCaptureFile();
  const before = checkpoint.tables;
  const present = await readExistingIds(db, before);
  const tableChecks = Object.fromEntries(
    (Object.keys(before) as TableName[]).map(table => {
      const missingIds = before[table].filter(
        id => !present[table].includes(id)
      );
      return [
        table,
        {
          beforeIds: before[table],
          presentIds: present[table],
          missingIds,
          passed: missingIds.length === 0,
        },
      ];
    })
  ) as Record<
    TableName,
    {
      beforeIds: string[];
      presentIds: string[];
      missingIds: string[];
      passed: boolean;
    }
  >;

  const jobId = checkpoint.auditJob.id;
  const job = (
    await db
      .select({
        id: jobs.id,
        kind: jobs.kind,
        status: jobs.status,
        attempts: jobs.attempts,
        runAt: jobs.runAt,
        payload: jobs.payload,
      })
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1)
  )[0];
  const jobPassed = Boolean(
    job &&
      job.kind === "weekly_report" &&
      job.status === "done" &&
      job.attempts >= 1 &&
      hasExpectedPayload(job.payload, jobId)
  );
  const result = {
    _credit: CREDIT,
    schemaVersion: 1,
    mode: "verify" as const,
    generatedAt: new Date().toISOString(),
    checkpointGeneratedAt: checkpoint.generatedAt,
    selection: checkpoint.selection,
    tables: tableChecks,
    auditJob: {
      id: jobId,
      kind: job?.kind ?? null,
      status: job?.status ?? "missing",
      attempts: job?.attempts ?? null,
      runAt: job?.runAt instanceof Date ? job.runAt.toISOString() : null,
      statusDone: job?.status === "done",
      handlerCompleted: jobPassed,
      queueResumption: jobPassed
        ? "verified only if parent restarted before runAt"
        : "UNVERIFIED",
    },
    jobRuns: {
      available: false,
      reason:
        "No jobRuns table exists in the current Drizzle schema; jobs.status and attempts were checked instead.",
    },
    caveats: [
      "The script does not start, stop, restart, poll, or schedule the managed server.",
      "The parent must restart the managed server before the captured audit job runAt and invoke verify after the worker has had time to run.",
      "A harmless no-family weekly_report completion does not prove that real scheduled parent calls or device delivery occurred.",
    ],
    ok: Object.values(tableChecks).every(check => check.passed) && jobPassed,
  };
  await writeJson(RESULTS_FILE, result);
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
}

async function main(): Promise<void> {
  const mode = modeFromArgs();
  if (!process.env.DATABASE_URL)
    throw new Error("DATABASE_URL is required; no database was contacted.");
  const db = await getDb();
  assertDb(db);
  try {
    if (mode === "capture") await capture(db);
    else await verify(db);
  } finally {
    await closeDb();
  }
}

main().catch(error => {
  console.error(
    `Restart persistence audit failed (${error instanceof Error ? error.name : "UnknownError"}).`
  );
  process.exitCode = 1;
});
