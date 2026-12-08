/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isManagedMySqlUrl,
  prepareStartupReadiness,
  startWorkerWhenReady,
  StartupReadinessError,
} from "./startup-readiness";

const { getDbMock, migrateMock, templatesMock } = vi.hoisted(() => ({
  getDbMock: vi.fn(),
  migrateMock: vi.fn(),
  templatesMock: vi.fn(),
}));

vi.mock("./db", () => ({ getDb: getDbMock }));
vi.mock("drizzle-orm/mysql2/migrator", () => ({ migrate: migrateMock }));
vi.mock("./approved-call-script", () => ({
  ensureApprovedCallScriptTemplates: templatesMock,
}));

const managedUrl = "mysql://kaalaji:secret@mysql.example.net/kaalaji";
const fakeDatabase = { marker: "injected" };

afterEach(() => {
  vi.unstubAllEnvs();
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("startup readiness prerequisites", () => {
  it("rejects production startup when DATABASE_URL is missing", async () => {
    await expect(
      prepareStartupReadiness({
        isProduction: true,
        databaseUrl: undefined,
        getDatabase: vi.fn(),
        checkConnection: vi.fn(),
        migrate: vi.fn(),
        bootstrap: vi.fn(),
      })
    ).rejects.toMatchObject({ code: "database_url_required" });
  });

  it("keeps the DB-optional nonproduction path not-ready and worker-free", async () => {
    const getDatabase = vi.fn();
    const migrate = vi.fn();
    const startWorker = vi.fn(() => vi.fn());
    const readiness = await prepareStartupReadiness({
      isProduction: false,
      databaseUrl: undefined,
      getDatabase,
      checkConnection: vi.fn(),
      migrate,
      bootstrap: vi.fn(),
    });

    expect(readiness).toEqual({
      ready: false,
      database: null,
      reason: "database_unconfigured",
    });
    expect(startWorkerWhenReady(readiness, startWorker)).toBeNull();
    expect(startWorker).not.toHaveBeenCalled();
    expect(getDatabase).not.toHaveBeenCalled();
    expect(migrate).not.toHaveBeenCalled();
  });

  it("keeps a null nonproduction database not-ready and worker-free", async () => {
    const startWorker = vi.fn(() => vi.fn());
    const readiness = await prepareStartupReadiness({
      isProduction: false,
      databaseUrl: "mysql://dev:secret@localhost/kaalaji",
      getDatabase: vi.fn().mockResolvedValue(null),
      checkConnection: vi.fn(),
      migrate: vi.fn(),
      bootstrap: vi.fn(),
    });

    expect(readiness).toEqual({
      ready: false,
      database: null,
      reason: "database_unavailable",
    });
    expect(startWorkerWhenReady(readiness, startWorker)).toBeNull();
    expect(startWorker).not.toHaveBeenCalled();
  });

  it("requires a production URL that identifies remote MySQL", async () => {
    expect(isManagedMySqlUrl(managedUrl)).toBe(true);
    expect(isManagedMySqlUrl("mysql://dev:secret@localhost/kaalaji")).toBe(
      false
    );
    expect(isManagedMySqlUrl("mysql://dev:secret@[::1]/kaalaji")).toBe(false);
    expect(isManagedMySqlUrl("mysql://dev:secret@localhost./kaalaji")).toBe(
      false
    );
    await expect(
      prepareStartupReadiness({
        isProduction: true,
        databaseUrl: "mysql://dev:secret@localhost/kaalaji",
        getDatabase: vi.fn(),
        checkConnection: vi.fn(),
        migrate: vi.fn(),
        bootstrap: vi.fn(),
      })
    ).rejects.toMatchObject({ code: "managed_mysql_required" });
  });

  it("blocks migrations and startup when the configured DB connection fails", async () => {
    const migrate = vi.fn();
    await expect(
      prepareStartupReadiness({
        isProduction: true,
        databaseUrl: managedUrl,
        getDatabase: vi.fn().mockResolvedValue(fakeDatabase),
        checkConnection: vi
          .fn()
          .mockRejectedValue(new Error("secret-bearing driver error")),
        migrate,
        bootstrap: vi.fn(),
      })
    ).rejects.toMatchObject({ code: "database_unavailable" });
    expect(migrate).not.toHaveBeenCalled();
  });

  it("blocks startup after an incomplete migration", async () => {
    const bootstrap = vi.fn();
    await expect(
      prepareStartupReadiness({
        isProduction: true,
        databaseUrl: managedUrl,
        getDatabase: vi.fn().mockResolvedValue(fakeDatabase),
        checkConnection: vi.fn().mockResolvedValue(undefined),
        migrate: vi.fn().mockResolvedValue(false),
        bootstrap,
      })
    ).rejects.toMatchObject({ code: "migration_incomplete" });
    expect(bootstrap).not.toHaveBeenCalled();
  });

  it("blocks startup when post-migration bootstrap fails", async () => {
    await expect(
      prepareStartupReadiness({
        isProduction: true,
        databaseUrl: managedUrl,
        getDatabase: vi.fn().mockResolvedValue(fakeDatabase),
        checkConnection: vi.fn().mockResolvedValue(undefined),
        migrate: vi.fn().mockResolvedValue(true),
        bootstrap: vi
          .fn()
          .mockRejectedValue(new Error("private bootstrap detail")),
      })
    ).rejects.toMatchObject({ code: "bootstrap_failed" });
  });

  it("marks an already-completed, idempotent migration as ready and gates the worker", async () => {
    const migrate = vi.fn().mockResolvedValue(true);
    const startWorker = vi.fn(() => vi.fn());
    const options = {
      isProduction: true,
      databaseUrl: managedUrl,
      getDatabase: vi.fn().mockResolvedValue(fakeDatabase),
      checkConnection: vi.fn().mockResolvedValue(undefined),
      migrate,
      bootstrap: vi.fn().mockResolvedValue(undefined),
    };

    const firstReadiness = await prepareStartupReadiness(options);
    const idempotentReadiness = await prepareStartupReadiness(options);

    expect(firstReadiness).toEqual({ ready: true, database: fakeDatabase });
    expect(idempotentReadiness).toEqual({
      ready: true,
      database: fakeDatabase,
    });
    expect(migrate).toHaveBeenCalledTimes(2);
    expect(startWorkerWhenReady(idempotentReadiness, startWorker)).toEqual(
      expect.any(Function)
    );
    expect(startWorker).toHaveBeenCalledTimes(1);
  });

  it("returns true for repeated migrateDatabase calls after migrations complete", async () => {
    vi.stubEnv("DATABASE_URL", managedUrl);
    getDbMock.mockResolvedValue(fakeDatabase);
    migrateMock.mockResolvedValue(undefined);
    templatesMock.mockResolvedValue(undefined);
    vi.resetModules();

    const { migrateDatabase } = await import("./bootstrap");
    await expect(migrateDatabase()).resolves.toBe(true);
    await expect(migrateDatabase()).resolves.toBe(true);

    expect(getDbMock).toHaveBeenCalledTimes(1);
    expect(migrateMock).toHaveBeenCalledTimes(1);
    expect(templatesMock).toHaveBeenCalledTimes(1);
  });

  it("exposes only stable nonsecret startup error codes", async () => {
    const privateMessage = "mysql://user:password@private-host/database";
    try {
      await prepareStartupReadiness({
        isProduction: true,
        databaseUrl: managedUrl,
        getDatabase: vi.fn().mockResolvedValue(fakeDatabase),
        checkConnection: vi.fn().mockRejectedValue(new Error(privateMessage)),
        migrate: vi.fn(),
        bootstrap: vi.fn(),
      });
      throw new Error("Expected startup readiness to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(StartupReadinessError);
      expect((error as Error).message).not.toContain(privateMessage);
      expect((error as StartupReadinessError).code).toBe(
        "database_unavailable"
      );
    }
  });
});
