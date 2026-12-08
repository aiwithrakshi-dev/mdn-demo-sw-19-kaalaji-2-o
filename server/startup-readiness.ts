/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

export type StartupReadinessFailure =
  | "database_url_required"
  | "database_url_invalid"
  | "managed_mysql_required"
  | "database_unavailable"
  | "migration_failed"
  | "migration_incomplete"
  | "bootstrap_failed";

export class StartupReadinessError extends Error {
  readonly code: StartupReadinessFailure;

  constructor(code: StartupReadinessFailure) {
    super(`Startup readiness failed: ${code}`);
    this.name = "StartupReadinessError";
    this.code = code;
  }
}

export type StartupReadiness<T> =
  | { ready: true; database: T }
  | {
      ready: false;
      database: null;
      reason: "database_unconfigured" | "database_unavailable";
    };

export type StartupReadinessOptions<T> = {
  isProduction: boolean;
  databaseUrl?: string;
  getDatabase: () => Promise<T | null>;
  checkConnection: (database: T) => Promise<void>;
  migrate: () => Promise<boolean>;
  bootstrap: (database: T) => Promise<void>;
};

function parsedMySqlUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === "mysql:" && Boolean(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

/** A production URL must identify a remote MySQL database, not a local dev DB. */
export function isManagedMySqlUrl(value: string): boolean {
  const url = parsedMySqlUrl(value);
  if (!url || !url.username || !url.pathname || url.pathname === "/")
    return false;
  const host = url.hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "");
  return (
    host !== "localhost" &&
    host !== "127.0.0.1" &&
    !/^127(?:\.\d{1,3}){3}$/.test(host) &&
    host !== "0.0.0.0" &&
    host !== "::1" &&
    !host.endsWith(".localhost")
  );
}

/**
 * Run startup prerequisites in order. The only DB-optional path is an
 * unconfigured nonproduction process; it may serve liveness but is never ready.
 */
export async function prepareStartupReadiness<T>(
  options: StartupReadinessOptions<T>
): Promise<StartupReadiness<T>> {
  const databaseUrl = options.databaseUrl?.trim();
  if (!databaseUrl) {
    if (options.isProduction)
      throw new StartupReadinessError("database_url_required");
    return { ready: false, database: null, reason: "database_unconfigured" };
  }

  if (!parsedMySqlUrl(databaseUrl))
    throw new StartupReadinessError("database_url_invalid");
  if (options.isProduction && !isManagedMySqlUrl(databaseUrl))
    throw new StartupReadinessError("managed_mysql_required");

  let database: T | null;
  try {
    database = await options.getDatabase();
  } catch {
    throw new StartupReadinessError("database_unavailable");
  }
  if (!database) {
    if (!options.isProduction)
      return { ready: false, database: null, reason: "database_unavailable" };
    throw new StartupReadinessError("database_unavailable");
  }

  try {
    await options.checkConnection(database);
  } catch {
    throw new StartupReadinessError("database_unavailable");
  }

  let migrated: boolean;
  try {
    migrated = await options.migrate();
  } catch {
    throw new StartupReadinessError("migration_failed");
  }
  if (migrated !== true)
    throw new StartupReadinessError("migration_incomplete");

  try {
    await options.bootstrap(database);
  } catch {
    throw new StartupReadinessError("bootstrap_failed");
  }

  return { ready: true, database };
}

/** Only a fully ready startup may construct the background worker. */
export function startWorkerWhenReady<T>(
  readiness: StartupReadiness<T>,
  startWorker: () => () => void
): (() => void) | null {
  return readiness.ready ? startWorker() : null;
}
