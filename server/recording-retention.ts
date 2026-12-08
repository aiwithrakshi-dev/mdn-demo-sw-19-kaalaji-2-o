/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

/**
 * Application-level retention for private recording objects.
 *
 * The managed runtime storage API currently exposes presigned PUT/GET only.
 * Therefore this module never pretends to delete object bytes: it revokes the
 * application's ability to issue private signed URLs after the retention
 * boundary. A caller may later add a separately authorized operator deletion
 * step without changing this safety boundary.
 */

export const RECORDING_RETENTION_DAYS = 30 as const;
export const RECORDING_RETENTION_MS =
  RECORDING_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export type RetentionTimestamp = Date | string | number;

export type RecordingRetentionCandidate = {
  recordingId: string;
  ownerId: string;
  storageKey: string;
  recordedAt: RetentionTimestamp;
  /** Set by the application index when private retrieval has been revoked. */
  retrievalRevokedAt?: RetentionTimestamp | null;
};

export type PrivateRetrievalRevocation = {
  recordingId: string;
  ownerId: string;
  storageKey: string;
  expiredAt: Date;
};

export type RecordingRetentionDependencies = {
  /**
   * Read only the application's recording index. The implementation should
   * query candidates at or before `recordedBefore`, and must not read bytes.
   */
  listCandidates: (input: {
    recordedBefore: Date;
  }) => Promise<ReadonlyArray<RecordingRetentionCandidate>>;
  /**
   * Atomically mark private retrieval as revoked. Implement this as an
   * idempotent update (for example, only transition a null revoked timestamp).
   * It must not delete or read object bytes through the runtime storage API.
   */
  revokePrivateRetrieval: (
    input: PrivateRetrievalRevocation
  ) => Promise<{ alreadyRevoked?: boolean } | void>;
};

export type RetentionActionStatus =
  | "expired"
  | "already_revoked"
  | "not_expired";

export type RetentionActionResult = {
  recordingId: string;
  status: RetentionActionStatus;
  expiredAt: Date;
};

export type RecordingRetentionRunResult = {
  scanned: number;
  expired: number;
  alreadyRevoked: number;
  notExpired: number;
  results: RetentionActionResult[];
};

export class RecordingRetentionError extends Error {
  readonly code:
    | "INVALID_RECORDING"
    | "INVALID_STORAGE_KEY"
    | "OWNERSHIP_MISMATCH"
    | "RETRIEVAL_EXPIRED";

  constructor(code: RecordingRetentionError["code"], message: string) {
    super(message);
    this.name = "RecordingRetentionError";
    this.code = code;
  }
}

function asDate(value: RetentionTimestamp, field: string): Date {
  const date =
    value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new RecordingRetentionError(
      "INVALID_RECORDING",
      `Recording ${field} must be a valid timestamp`
    );
  }
  return date;
}

function asNow(value: RetentionTimestamp | undefined): Date {
  return value === undefined ? new Date() : asDate(value, "retention time");
}

function validatePrivateStorageKey(storageKey: string): void {
  // The first segment must be exactly private/. Reject traversal, encoded
  // delimiters and non-ASCII values before any dependency receives the key.
  if (
    !storageKey ||
    !storageKey.startsWith("private/") ||
    !/^[\x21-\x7e]+$/.test(storageKey) ||
    storageKey.includes("\\") ||
    storageKey.includes("\0")
  ) {
    throw new RecordingRetentionError(
      "INVALID_STORAGE_KEY",
      "Recording storage key must be an ASCII private/ key"
    );
  }

  const segments = storageKey.split("/");
  if (
    segments.some(segment => !segment || segment === "." || segment === "..")
  ) {
    throw new RecordingRetentionError(
      "INVALID_STORAGE_KEY",
      "Recording storage key contains an invalid path segment"
    );
  }
}

function validateCandidate(recording: RecordingRetentionCandidate): Date {
  if (!recording || typeof recording !== "object") {
    throw new RecordingRetentionError(
      "INVALID_RECORDING",
      "Recording is required"
    );
  }
  if (!recording.recordingId || !recording.ownerId) {
    throw new RecordingRetentionError(
      "INVALID_RECORDING",
      "Recording and owner identifiers are required"
    );
  }
  validatePrivateStorageKey(recording.storageKey);
  const recordedAt = asDate(recording.recordedAt, "recordedAt");
  if (recording.retrievalRevokedAt != null) {
    asDate(recording.retrievalRevokedAt, "retrievalRevokedAt");
  }
  return recordedAt;
}

export function recordingExpiresAt(
  recording: RecordingRetentionCandidate
): Date {
  const recordedAt = validateCandidate(recording);
  return new Date(recordedAt.getTime() + RECORDING_RETENTION_MS);
}

export function isRecordingExpired(
  recording: RecordingRetentionCandidate,
  now?: RetentionTimestamp
): boolean {
  return recordingExpiresAt(recording).getTime() <= asNow(now).getTime();
}

export function assertRecordingOwnership(
  recording: RecordingRetentionCandidate,
  ownerId: string
): void {
  validateCandidate(recording);
  if (!ownerId || recording.ownerId !== ownerId) {
    throw new RecordingRetentionError(
      "OWNERSHIP_MISMATCH",
      "Recording ownership could not be verified"
    );
  }
}

/**
 * Gate every private recording download before calling storageGetSignedUrl.
 * This check is intentionally independent of storage and safe to call on every
 * request. It does not reveal the recording key or any recording contents.
 */
export function assertRecordingRetrievable(
  recording: RecordingRetentionCandidate,
  now?: RetentionTimestamp
): void {
  if (
    recording.retrievalRevokedAt != null ||
    isRecordingExpired(recording, now)
  ) {
    throw new RecordingRetentionError(
      "RETRIEVAL_EXPIRED",
      "Recording retrieval has expired"
    );
  }
}

/**
 * Apply the retention action for one private recording.
 *
 * Despite the historical `delete` wording used by retention requirements, the
 * supported runtime action is retrieval expiry only. Physical object deletion
 * must not be attempted with MANUS_API_URL/MANUS_API_KEY because that runtime
 * surface does not provide it.
 */
export async function deleteExpiredPrivateRecording(
  recording: RecordingRetentionCandidate,
  dependencies: Pick<RecordingRetentionDependencies, "revokePrivateRetrieval">,
  options: { now?: RetentionTimestamp; expectedOwnerId?: string } = {}
): Promise<RetentionActionResult> {
  const recordedAt = validateCandidate(recording);
  const now = asNow(options.now);
  const expiredAt = new Date(recordedAt.getTime() + RECORDING_RETENTION_MS);

  if (options.expectedOwnerId !== undefined) {
    assertRecordingOwnership(recording, options.expectedOwnerId);
  }

  if (expiredAt.getTime() > now.getTime()) {
    return {
      recordingId: recording.recordingId,
      status: "not_expired",
      expiredAt,
    };
  }

  if (recording.retrievalRevokedAt != null) {
    return {
      recordingId: recording.recordingId,
      status: "already_revoked",
      expiredAt,
    };
  }

  const result = await dependencies.revokePrivateRetrieval({
    recordingId: recording.recordingId,
    ownerId: recording.ownerId,
    storageKey: recording.storageKey,
    expiredAt,
  });

  return {
    recordingId: recording.recordingId,
    status: result?.alreadyRevoked ? "already_revoked" : "expired",
    expiredAt,
  };
}

/**
 * Run one finite retention pass. It does not schedule itself and it does not
 * swallow storage-index errors; callers receive failures for retry/alerting.
 */
export async function runRecordingRetention(
  dependencies: RecordingRetentionDependencies,
  options: { now?: RetentionTimestamp } = {}
): Promise<RecordingRetentionRunResult> {
  const now = asNow(options.now);
  const recordedBefore = new Date(now.getTime() - RECORDING_RETENTION_MS);
  const candidates = await dependencies.listCandidates({ recordedBefore });
  const results: RetentionActionResult[] = [];

  for (const candidate of candidates) {
    results.push(
      await deleteExpiredPrivateRecording(candidate, dependencies, { now })
    );
  }

  return {
    scanned: results.length,
    expired: results.filter(result => result.status === "expired").length,
    alreadyRevoked: results.filter(
      result => result.status === "already_revoked"
    ).length,
    notExpired: results.filter(result => result.status === "not_expired")
      .length,
    results,
  };
}

export const recordingRetentionPolicy = {
  days: RECORDING_RETENTION_DAYS,
  physicalDeletionSupportedByRuntime: false,
  retrievalExpiryRequired: true,
} as const;
